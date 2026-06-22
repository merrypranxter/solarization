#version 300 es
precision highp float;

// post-process.frag — pass 3: contrast and analog grain.
// The final wash of the print: tone is set, then the paper grain
// settles in, then it's hung to dry.

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_tex;
uniform sampler2D u_palette;
uniform float u_paletteMix;
uniform float u_contrast;
uniform float u_grain;
uniform float u_time;

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec3 col = texture(u_tex, v_uv).rgb;

  if (u_paletteMix > 0.0) {
    vec3 paletteColor = texture(u_palette, vec2(luma(col), 0.5)).rgb;
    col = mix(col, paletteColor, u_paletteMix);
  }

  col = (col - 0.5) * u_contrast + 0.5;

  float n = hash(v_uv * vec2(1920.0, 1080.0) + u_time) - 0.5;
  col += n * u_grain * 0.2;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
