# Math Reference

## Core Equations

### The Sabattier curve

The signature non-monotonic reversal. Below the threshold `t`, the curve is identity. Above it, the curve folds back toward zero as `x` approaches 1 — the highlight gets re-exposed and the tone reverses, rather than simply inverting.

```
over = (x - t) / (1 - t)        // 0 at x = t, 1 at x = 1
folded = t * (1 - over)         // falls from t back to 0
out = mix(x, folded, strength)  // strength = 0 → untouched, strength = 1 → full fold
```

For `x < t`: `out = x` (unchanged — this is the part that is *not* reversed).

This is deliberately not `out = 1 - x`. A plain invert is monotonic; this curve rises 0→t, peaks at `t`, then falls t→1. The peak-and-fall is the entire effect — it's why solarized highlights look like they're fighting the rest of the image instead of just being dark.

### Luminance mode (sabattier, lith)

The curve is applied to luminance only, and the original color is rescaled to match, preserving hue:

```
L = luma(color)              // dot(color, vec3(0.299, 0.587, 0.114))
L' = sabattierCurve(L, t, strength)
color' = color * (L' / L)
```

### Per-channel mode

The same curve is applied independently to R, G, and B with three different thresholds `t_r`, `t_g`, `t_b`. Because each channel folds at a different point, the channels diverge from each other instead of moving together — that divergence *is* the neon false color, no palette lookup required (though `color-maps.js` can mix one in on top).

```
out.r = sabattierCurve(color.r, t_r, strength)
out.g = sabattierCurve(color.g, t_g, strength)
out.b = sabattierCurve(color.b, t_b, strength)
```

### Lith tone

Reversal first (luminance mode), then a contrast S-curve around the midpoint, then a warm shift that lifts red and pulls blue:

```
reversed = applyLuminanceReversal(color, t, strength)
c = (reversed - 0.5) * contrast + 0.5
c.r += warmth * 0.18
c.b -= warmth * 0.22
```

### Mackie lines

A standard 3×3 Sobel kernel on luminance, applied in `mackie.frag`:

```
Gx = (tr + 2*mr + br) - (tl + 2*ml + bl)
Gy = (bl + 2*bc + br) - (tl + 2*tc + tr)
edge = |Gx| + |Gy|
```

The halo is split by the *sign* of `Gx + Gy`: pixels on the rising side of the gradient get a bright addition, pixels on the falling side get a dark subtraction. That asymmetry — bright on one side of an edge, dark on the other — is what makes it read as a chemical artifact rather than a generic outline filter.

## References

- The Sabattier effect (re-exposure during development) — standard darkroom technique, named for Armand Sabattier (1862).
- Mackie lines — named for Alexander Mackie, who documented the boundary-effect halos in solarized prints.
- Man Ray's *Le Violon d'Ingres* and solarized portraits; Lee Miller's collaborative darkroom work with Man Ray in Paris, late 1920s — the two are usually credited with popularizing the effect as fine art rather than accident.
