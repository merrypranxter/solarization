# Visual Targets

## Aesthetic Regimes

### man_ray_classic
Luminance solarization, `t=0.6`, `strength=0.85`, Mackie `0.3`, grain `0.2`. Metallic silver, black and white. The highlights are ghosts — ridge-lined where the curve folds. Shadows stay deep and untouched below the threshold. A single elegant threshold, surgical, no per-channel noise. The reference: the bell of a telephone, the solarized nude, the era between wars and dreams.

### lee_miller_glow
Softer reversal, `t=0.55`, `strength=0.6`, Mackie `0.15`, grain `0.1`, slight warmth `0.1`. The highlights are not ghosts, they're memories — less fold, less edge, more glow. The image breathes instead of snapping. Softer and more human than man_ray_classic.

### rgb_meltdown
Per-channel thresholds `t_r=0.5, t_g=0.6, t_b=0.7`, `strength=0.9`, Mackie `0.45`, grain `0.25`, acid palette mixed in at low opacity. The channel divergence reads as a thermal map of a nightmare — cyan, magenta, gold fighting at every edge. Mackie lines trace the boundaries in acid. The trippiest regime; keep the thresholds offset or it collapses back to plain luminance solarization.

### lith_burn
`t=0.5`, `strength=0.9`, `contrast=2.5`, `warmth=0.7`, Mackie `0.2`, grain `0.4`. High contrast plus reversal plus warm lith tone. Blacks crush to ink, whites clip to bone, midtones are a wall of contrast on fire. Heaviest grain of the four — this one should look like an old lithograph pulled from a darkened room, not a clean digital print.

## Output Checklist

- [x] sabattier engine renders correctly (luminance fold, hue preserved)
- [x] per-channel engine renders correctly (RGB divergence, no muddy gray collapse)
- [x] lith engine renders correctly (contrast + warm shift on top of reversal)
- [x] Mackie pass applies asymmetric bright/dark halos at tone boundaries
- [x] post-process applies contrast, grain, and palette mix
- [x] all parameters are interactive in the panel
- [x] all four presets are one click away
