// curves/per-channel.glsl
// Independent RGB thresholds. Each channel reverses at its own pace —
// the channels fight each other, and neon false color falls out of it.

float sabattierCurve(float x, float t, float strength) {
  if (x < t) return x;
  float over = (x - t) / max(1.0 - t, 1e-4);
  float folded = t * (1.0 - over);
  return mix(x, folded, strength);
}

vec3 applyCurve(vec3 color) {
  return vec3(
    sabattierCurve(color.r, u_thresholds.r, u_strength),
    sabattierCurve(color.g, u_thresholds.g, u_strength),
    sabattierCurve(color.b, u_thresholds.b, u_strength)
  );
}
