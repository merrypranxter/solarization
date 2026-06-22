// curves/sabattier.glsl
// The signature non-monotonic reversal: identity below threshold,
// folds back toward zero above it. Luminance-driven, hue preserved.

float sabattierCurve(float x, float t, float strength) {
  if (x < t) return x;
  float over = (x - t) / max(1.0 - t, 1e-4); // 0 at t, 1 at x=1
  float folded = t * (1.0 - over);           // falls from t back to 0
  return mix(x, folded, strength);
}

vec3 applyCurve(vec3 color) {
  float L = luma(color);
  float reversedL = sabattierCurve(L, u_threshold, u_strength);
  return color * (reversedL / max(L, 1e-4));
}
