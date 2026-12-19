# ADR 0001: Rendering the living painting

Status: accepted (prompt 23; preview, Phase A, revised in Phases B and C, 2026-12-19)

## Context

The owner approved the preview's "living painting" (prompt §6): a 3D world that reads as a painted
canvas, not as a low-poly render. Everything is drawn in code (CLAUDE.md rule 4: no raster files),
light and dark are designed separately (rule 10), and the game must hold 60 fps at 1920 × 1080 on
the owner's laptop with integrated graphics.

## Decision

### three.js 0.169, WebGL2, one stage

One `Stage` (`src/stage/stage.ts`) owns the renderer, the camera, the clock (held and stepped by the
capture scripts) and the painting pipeline. Screens hand it a scene. The demo and the poster build
their own stage and dispose of it (`Stage.dispose`).

### Two layers, painted separately

- **Canvas layer** (the land, trees, props, sky): rendered at a fraction of the screen (Balanced
  45 %, High 60 %), then painted by an edge-aware brush pass (`src/stage/painterly.ts`): turned,
  stretched strokes that follow the picture's own edges, finer near the lens, held back at strong
  edges and silhouettes, then a canvas weave and a per-ring grade.
- **Detail layer** (figures, creatures, falling leaves, the path marker): rendered at full
  resolution with a light stroke of its own and laid over the painting, so faces and hands stay
  sharp. Faces write a near-opaque alpha so the stroke leaves them alone.
- **Overlay layer**: guides drawn last (the walk marker on the map).

Glows (halos, sage lights, the coronation light) use `asGlow` from `stage/layers.ts`: additive in
colour, untouched in alpha. An additive alpha makes the detail compositing un-premultiply a faint
edge into a white square.

### The painting holds in every ring

The brush is the same everywhere; what makes a ring read as painted is detail at the scale of the
brush. Large plain surfaces (snow, lava, mud) get detail finer than their vertex grid from
`Terrain.paintSurface`, a per-pixel colour (and, if wanted, emissive) function of world position:
sastrugi in the Frostwall, a branching web of glowing cracks in the Cinder Barrens, heather and
lichen in the Stonefold, ripple marks and pools in the Saltreach.

Double-sided plants (grass, flowers, leaf cards) keep one normal on both faces (`applySway` in
`world/wind.ts`). Three.js turns a back face's normal over, which lit half a field as if it faced
the soil.

### Light and dark

Each ring designs a `LightPlan` per appearance: sun, sky, fog, grade, exposure. Night is its own
palette (lanterns, moonlit snow, aurora, glowing vents), never an inversion of day. The day clock
moves the sun within the chosen appearance (`Ring.setHour`). By night the hero carries a lit
lantern at the belt.

### Quality

`QUALITY` in `stage.ts`: **Balanced** (the default) and **High**. Switching quality rebuilds no
ring; it changes the pipeline's resolution and brush radii and the particle and grass budgets for
the next scene. Shadows are redrawn every other frame.

## Consequences

- One brush, many surfaces: a new ring needs its own surface detail, or it reads as a render.
- Measured on the owner's laptop (headless Chrome caps at 60): every ring holds 60 fps on Balanced
  and High (NOTES, "Checkpoint 2 frames").
- Captures are deterministic: the clock is held and stepped, and review images are lossless.
