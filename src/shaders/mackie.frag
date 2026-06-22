#version 300 es
precision highp float;

// mackie.frag — pass 2: sobel-detected Mackie line halos.
// At every tone boundary the darkroom chemistry exhausted itself on one
// side and not the other — a thin bright halo on the lit side, a thin
// dark halo on the shadow side. That asymmetry is the darkroom tell.

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform float u_mackieStrength;

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

void main() {
  vec3 center = texture(u_tex, v_uv).rgb;

  float tl = luma(texture(u_tex, v_uv + u_texel * vec2(-1.0, -1.0)).rgb);
  float tc = luma(texture(u_tex, v_uv + u_texel * vec2( 0.0, -1.0)).rgb);
  float tr = luma(texture(u_tex, v_uv + u_texel * vec2( 1.0, -1.0)).rgb);
  float ml = luma(texture(u_tex, v_uv + u_texel * vec2(-1.0,  0.0)).rgb);
  float mr = luma(texture(u_tex, v_uv + u_texel * vec2( 1.0,  0.0)).rgb);
  float bl = luma(texture(u_tex, v_uv + u_texel * vec2(-1.0,  1.0)).rgb);
  float bc = luma(texture(u_tex, v_uv + u_texel * vec2( 0.0,  1.0)).rgb);
  float br = luma(texture(u_tex, v_uv + u_texel * vec2( 1.0,  1.0)).rgb);

  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
  float gy = (bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr);
  float edge = abs(gx) + abs(gy);

  // bright halo on the side the gradient rises toward, dark on the side it falls from
  float bright = edge * u_mackieStrength * step(0.0, gx + gy);
  float dark = edge * u_mackieStrength * step(0.0, -(gx + gy));

  vec3 col = center + vec3(bright) - vec3(dark);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
