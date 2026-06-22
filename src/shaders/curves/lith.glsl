// curves/lith.glsl
// Reversal, then crushed to a high-contrast warm lithograph:
// ink blacks, bone whites, a wall of contrast in between.

float sabattierCurve(float x, float t, float strength) {
  if (x < t) return x;
  float over = (x - t) / max(1.0 - t, 1e-4);
  float folded = t * (1.0 - over);
  return mix(x, folded, strength);
}

vec3 applyCurve(vec3 color) {
  float L = luma(color);
  float reversedL = sabattierCurve(L, u_threshold, u_strength);
  vec3 reversed = color * (reversedL / max(L, 1e-4));

  // S-curve crush around midpoint
  vec3 c = (reversed - 0.5) * u_contrast + 0.5;
  c = clamp(c, 0.0, 1.0);

  // warm lith shift: lift red, pull blue
  c.r = clamp(c.r + u_warmth * 0.18, 0.0, 1.0);
  c.b = clamp(c.b - u_warmth * 0.22, 0.0, 1.0);

  return c;
}
