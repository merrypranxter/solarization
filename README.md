# solarization

A creative coding project exploring the **Sabattier effect** — solarization, the darkroom accident where re-exposing film mid-development creates partial tone reversal, metallic highlights, and the signature Mackie line glow at boundaries. Man Ray, Lee Miller, and the surrealists made it art.

## What Is Solarization?

Not a simple invert. A **non-monotonic tone curve**: the image rises normally, then at a threshold `t` it reverses, pulling highlights back into negative. The result is metallic, surreal, unmistakable. Add Mackie lines — thin bright/dark halos at tone boundaries where the chemistry fought itself — and you have the darkroom signature.

## Project Structure

```
src/
  js/
    main.js           — WebGL2 setup, three-pass pipeline, render loop, parameter UI
    source.js         — image upload / webcam / upstream FBO input
    color-maps.js      — tone palettes and LUT builders
  shaders/
    quad.vert          — shared fullscreen-triangle vertex shader
    curves/            — swappable tone-reversal engines
      sabattier.glsl    — the signature non-monotonic curve
      per-channel.glsl  — independent RGB thresholds
      lith.glsl         — high-contrast warm lith tone
    reverse.frag        — pass 1: apply tone-reversal curve (engine spliced in at build time)
    mackie.frag         — pass 2: sobel edge outlines at boundaries
    post-process.frag   — pass 3: palette mix, contrast, grain
```

## Running

This loads shaders with `fetch()`, so it needs to be served, not opened directly from disk (`file://` blocks local fetches in most browsers). From the repo root:

```
python3 -m http.server 8080
```

then open `http://localhost:8080`. WebGL2 required.

Drop an image onto the page, paste one, pick a file, or hit "use webcam" to develop something other than the placeholder bust.

## Current Engines

- [x] `sabattier` — the classic non-monotonic reversal curve (luminance-driven, hue preserved)
- [x] `per-channel` — independent RGB thresholds → neon false color, channels diverging against each other
- [x] `lith` — reversal + high-contrast S-curve + warm lith shift

## Aesthetic Regimes

- [x] **man_ray_classic** — luminance solarization, `t=0.6`, `strength=0.85`, subtle Mackie (`0.3`), B&W metallic
- [x] **lee_miller_glow** — softer reversal (`t=0.55`, `strength=0.6`), low Mackie (`0.15`), warm fine grain
- [x] **rgb_meltdown** — per-channel thresholds offset (`t_r=0.5, t_g=0.6, t_b=0.7`) → neon false color, acid palette mixed in
- [x] **lith_burn** — high contrast (`2.5`) + reversal + warm lith tone (`warmth=0.7`), heavy grain

Click any preset button in the panel to jump straight to a regime.

## Parameters

- `engine` — sabattier | per-channel | lith
- `threshold` — reversal point (0.0–1.0), used by sabattier and lith
- `t_r` / `t_g` / `t_b` — per-channel reversal points, used by per-channel
- `reversal_strength` — how deep the reversal goes (0.0–1.0)
- `mackie_strength` — edge halo intensity (0.0–1.0)
- `contrast` — 0.5–3.0
- `warmth` — lith warm shift (0.0–1.0)
- `grain` — analog texture (0.0–1.0)

## Pipeline

1. **reverse.frag** — apply the active curve engine's tone-reversal math to the source.
2. **mackie.frag** — sobel-detect tone boundaries, add bright/dark edge halos.
3. **post-process.frag** — optional palette mix (per-channel mode), contrast, grain, to screen.

See `docs/math-reference.md` for the curve math and `docs/visual-targets.md` for what each regime should look like.

## Ecosystem Hooks

Pure finisher. Consumes `u_source` from any upstream repo, or an upstream FBO via `Source.fromFBO()`. Pairs with `cross_processing`, `damage_aesthetics`, `symbolist_style`.

---

*The negative is a lie the darkroom tells beautifully.*
