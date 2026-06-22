#version 300 es
precision highp float;

// reverse.frag — pass 1: apply the tone-reversal curve.
// The actual curve body (applyCurve) is prepended at build time from
// one of curves/sabattier.glsl, curves/per-channel.glsl, or curves/lith.glsl
// — see buildReverseProgram() in main.js. This file owns the uniforms
// and the sampling, the curve file owns the math.

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_source;
uniform float u_threshold;
uniform float u_strength;
uniform vec3 u_thresholds; // per-channel mode: t_r, t_g, t_b
uniform float u_contrast;  // lith mode reuses these for its S-curve + warmth
uniform float u_warmth;

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// __APPLY_CURVE__

void main() {
  vec4 src = texture(u_source, v_uv);
  vec3 reversed = applyCurve(src.rgb);
  outColor = vec4(clamp(reversed, 0.0, 1.0), src.a);
}
