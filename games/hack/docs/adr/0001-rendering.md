# 0001 — Rendering: three.js lantern light, memory layer and cut-away walls

- **Status:** Proposed (hero-frame checkpoint, 2026-12-08)
- **Date:** 2026-12-08

## Context

Deepwick is a turn-based dungeon seen from a tilted camera, and its whole mood is one rule: the
lantern is the only reliable light. The owner's first concern is how good it looks, on the owner's
own laptop (Intel UHD Graphics) as well as on stronger machines. Rule 4 asks for zero raster.

## Decision

- **three.js 0.169.0** (as in Deeds & Dice), WebGL2, physically based materials, ACES tone mapping.
  Every texture is painted in code (`src/render/textures/`) from seeded, tileable noise.
- **The lantern** is a shadow-casting point light hung just under the oil tank. Its reach shrinks
  with the oil (`setOil`), and its flame and glass are self-lit so the lantern never blows out.
- **The memory layer** lives inside the environment materials (`src/render/world/memory.ts`): a
  per-tile mask gives remembered surfaces a faint, cool, desaturated glow; unseen tiles stay black.
  Creatures never use those materials, so nothing alive shows in memory.
- **Cut-away walls:** walls on the camera's side of a room are built low, and a shader cuts any
  wall between the camera and its target down to a stub with a dithered edge
  (`src/render/world/room.ts`, `cutaway`).
- **Finishing passes:** half-float target with MSAA, bloom on light sources, then a display-space
  grade with vignette and film grain, and a colour wash for moments such as drinking a potion.
- **Puddles** mirror the room with three's `Reflector` and a custom water shader on High; on lower
  levels they are only glossy.
- **Quality levels** (`src/render/quality.ts`) set fur shells, reflections, shadow map sizes, extra
  shadowed lights, MSAA, bloom and the pixel-ratio cap.

```mermaid
flowchart LR
  scene[Scene: room, props, creatures] --> render[Render pass, HDR + MSAA]
  render --> bloom[Bloom]
  bloom --> output[Tone map + sRGB]
  output --> grade[Grade, vignette, grain, wash]
  grade --> screen[Canvas]
  mask[Memory mask per tile] -. sampled by .-> scene
  cut[Camera and focus] -. cut-away uniforms .-> scene
```

## Consequences

- The frames reach the look the owner asked for; the first measurement on the owner's GPU is
  15–17 fps on High, about 32 on Medium and 59 on Low at 1920 × 1080 (see `NOTES.md`). Hitting
  60 fps on High needs the optimisations listed there; this ADR is revisited with the vertical
  slice's numbers.
- Every environment material must go through `envSurface` or `withMemory`, or it will not show in
  the memory layer.
