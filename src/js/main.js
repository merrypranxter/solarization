// solarization — main.js
// Entry point. WebGL2 setup, the three-pass tone-reversal pipeline,
// FBO ping-pong, parameter UI, and the render loop.

import { Source } from './source.js';
import { PALETTES, buildRamp } from './color-maps.js';

const canvas = document.createElement('canvas');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;
document.body.insertBefore(canvas, document.body.firstChild);

const gl = canvas.getContext('webgl2');
if (!gl) {
  document.body.innerHTML = '<p style="color:#fff;font-family:monospace;padding:2em">WebGL2 is required for solarization.</p>';
  throw new Error('WebGL2 not available');
}

const SHADER_BASE = 'src/shaders/';
const CURVE_FILES = {
  sabattier: 'curves/sabattier.glsl',
  'per-channel': 'curves/per-channel.glsl',
  lith: 'curves/lith.glsl',
};

async function fetchText(path) {
  const res = await fetch(SHADER_BASE + path);
  if (!res.ok) throw new Error(`failed to load shader: ${path}`);
  return res.text();
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`shader compile error:\n${info}\n${source}`);
  }
  return shader;
}

function linkProgram(gl, vertSrc, fragSrc) {
  const vert = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    throw new Error(`program link error:\n${info}`);
  }
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  return program;
}

function createFBO(gl, width, height) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  return { framebuffer, texture, width, height };
}

function resizeFBO(gl, fbo, width, height) {
  fbo.width = width;
  fbo.height = height;
  gl.bindTexture(gl.TEXTURE_2D, fbo.texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
}

async function boot() {
  const vertSrc = await fetchText('quad.vert');
  const reverseBodySrc = await fetchText('reverse.frag');
  const mackieSrc = await fetchText('mackie.frag');
  const postSrc = await fetchText('post-process.frag');
  const curveSources = {};
  for (const [name, path] of Object.entries(CURVE_FILES)) {
    curveSources[name] = await fetchText(path);
  }

  // Swappable engines: each curve file supplies applyCurve(), spliced
  // into reverse.frag's __APPLY_CURVE__ marker and recompiled.
  function buildReverseProgram(engineName) {
    const curve = curveSources[engineName];
    const fragSrc = reverseBodySrc.replace('// __APPLY_CURVE__', curve);
    return linkProgram(gl, vertSrc, fragSrc);
  }

  const reversePrograms = {};
  for (const name of Object.keys(CURVE_FILES)) {
    reversePrograms[name] = buildReverseProgram(name);
  }
  const mackieProgram = linkProgram(gl, vertSrc, mackieSrc);
  const postProgram = linkProgram(gl, vertSrc, postSrc);

  const source = new Source(gl);
  source.loadPlaceholder();

  let passA = createFBO(gl, canvas.width, canvas.height);
  let passB = createFBO(gl, canvas.width, canvas.height);

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    resizeFBO(gl, passA, canvas.width, canvas.height);
    resizeFBO(gl, passB, canvas.width, canvas.height);
  }
  window.addEventListener('resize', resize);

  const palette = buildRamp(gl, PALETTES.acid);

  const state = {
    engine: 'sabattier',
    threshold: 0.6,
    strength: 0.85,
    t_r: 0.5,
    t_g: 0.6,
    t_b: 0.7,
    mackie: 0.3,
    contrast: 1.0,
    warmth: 0.0,
    grain: 0.2,
  };

  const PRESETS = {
    man_ray_classic: { engine: 'sabattier', threshold: 0.6, strength: 0.85, mackie: 0.3, contrast: 1.1, warmth: 0.0, grain: 0.2 },
    lee_miller_glow: { engine: 'sabattier', threshold: 0.55, strength: 0.6, mackie: 0.15, contrast: 0.95, warmth: 0.1, grain: 0.1 },
    rgb_meltdown: { engine: 'per-channel', t_r: 0.5, t_g: 0.6, t_b: 0.7, strength: 0.9, mackie: 0.45, contrast: 1.0, warmth: 0.0, grain: 0.25 },
    lith_burn: { engine: 'lith', threshold: 0.5, strength: 0.9, mackie: 0.2, contrast: 2.5, warmth: 0.7, grain: 0.4 },
  };

  function applyPreset(name) {
    Object.assign(state, PRESETS[name]);
    syncUIFromState();
  }

  function render(time) {
    if (source.video) source.updateFromVideo();

    gl.viewport(0, 0, canvas.width, canvas.height);

    // pass 1 — tone reversal curve
    gl.bindFramebuffer(gl.FRAMEBUFFER, passA.framebuffer);
    const reverseProgram = reversePrograms[state.engine];
    gl.useProgram(reverseProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    setUniform1i(reverseProgram, 'u_source', 0);
    setUniform1f(reverseProgram, 'u_threshold', state.threshold);
    setUniform1f(reverseProgram, 'u_strength', state.strength);
    setUniform3f(reverseProgram, 'u_thresholds', state.t_r, state.t_g, state.t_b);
    setUniform1f(reverseProgram, 'u_contrast', state.contrast);
    setUniform1f(reverseProgram, 'u_warmth', state.warmth);
    drawFullscreenTriangle();

    // pass 2 — mackie line halos
    gl.bindFramebuffer(gl.FRAMEBUFFER, passB.framebuffer);
    gl.useProgram(mackieProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, passA.texture);
    setUniform1i(mackieProgram, 'u_tex', 0);
    setUniform2f(mackieProgram, 'u_texel', 1 / canvas.width, 1 / canvas.height);
    setUniform1f(mackieProgram, 'u_mackieStrength', state.mackie);
    drawFullscreenTriangle();

    // pass 3 — contrast + grain, to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(postProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, passB.texture);
    setUniform1i(postProgram, 'u_tex', 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, palette);
    setUniform1i(postProgram, 'u_palette', 1);
    setUniform1f(postProgram, 'u_paletteMix', state.engine === 'per-channel' ? 0.2 : 0.0);
    setUniform1f(postProgram, 'u_contrast', state.contrast);
    setUniform1f(postProgram, 'u_grain', state.grain);
    setUniform1f(postProgram, 'u_time', time * 0.001);
    drawFullscreenTriangle();

    requestAnimationFrame(render);
  }

  function drawFullscreenTriangle() {
    // quad.vert derives positions from gl_VertexID — no buffers needed.
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const uniformCache = new Map();
  function getLoc(program, name) {
    let cache = uniformCache.get(program);
    if (!cache) { cache = new Map(); uniformCache.set(program, cache); }
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name);
  }
  function setUniform1i(p, n, v) { const l = getLoc(p, n); if (l !== null) gl.uniform1i(l, v); }
  function setUniform1f(p, n, v) { const l = getLoc(p, n); if (l !== null) gl.uniform1f(l, v); }
  function setUniform2f(p, n, x, y) { const l = getLoc(p, n); if (l !== null) gl.uniform2f(l, x, y); }
  function setUniform3f(p, n, x, y, z) { const l = getLoc(p, n); if (l !== null) gl.uniform3f(l, x, y, z); }

  // ---- UI wiring ----

  const els = {
    engine: document.getElementById('engine-select'),
    threshold: document.getElementById('threshold'),
    strength: document.getElementById('strength'),
    t_r: document.getElementById('t_r'),
    t_g: document.getElementById('t_g'),
    t_b: document.getElementById('t_b'),
    mackie: document.getElementById('mackie'),
    contrast: document.getElementById('contrast'),
    warmth: document.getElementById('warmth'),
    grain: document.getElementById('grain'),
  };
  const vals = {
    threshold: document.getElementById('threshold-val'),
    strength: document.getElementById('strength-val'),
    t_r: document.getElementById('tr-val'),
    t_g: document.getElementById('tg-val'),
    t_b: document.getElementById('tb-val'),
    mackie: document.getElementById('mackie-val'),
    contrast: document.getElementById('contrast-val'),
    warmth: document.getElementById('warmth-val'),
    grain: document.getElementById('grain-val'),
  };

  function syncUIFromState() {
    els.engine.value = state.engine;
    for (const key of ['threshold', 'strength', 't_r', 't_g', 't_b', 'mackie', 'contrast', 'warmth', 'grain']) {
      els[key].value = state[key];
      vals[key].textContent = Number(state[key]).toFixed(2);
    }
  }

  els.engine.addEventListener('change', (e) => { state.engine = e.target.value; });
  for (const key of ['threshold', 'strength', 't_r', 't_g', 't_b', 'mackie', 'contrast', 'warmth', 'grain']) {
    els[key].addEventListener('input', (e) => {
      state[key] = parseFloat(e.target.value);
      vals[key].textContent = state[key].toFixed(2);
    });
  }

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
  });

  document.getElementById('file-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
      await source.fromImage(file);
      source.video = null;
    }
  });

  document.getElementById('webcam-btn').addEventListener('click', async () => {
    try {
      await source.fromWebcam();
    } catch (err) {
      console.error('webcam unavailable:', err);
    }
  });

  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      await source.fromImage(file);
      source.video = null;
    }
  });
  window.addEventListener('paste', async (e) => {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'));
    if (item) {
      await source.fromImage(item.getAsFile());
      source.video = null;
    }
  });

  syncUIFromState();
  requestAnimationFrame(render);
}

boot().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML(
    'beforeend',
    `<pre style="color:#ff2e2e;background:#000;padding:1em;position:fixed;top:0;left:0;max-width:90vw;white-space:pre-wrap">${err.message}</pre>`
  );
});
