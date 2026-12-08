# Phantasia as a living painting: notes from the style preview

Prompt 23-preview, built 2026-12-08. This folder holds a three-scene style preview, not the game. The
full build (`prompts/23-phantasia.md`) will grow from here. These notes record what was learned, so
the full build doesn't rediscover it.

## Run it

```sh
corepack pnpm --filter @usr-games/game-phantasia dev      # http://localhost:5302
npx vitest run --project phantasia                         # from the repo root: duel and cursor tests
cd games/phantasia && npx playwright test -c . --grep @smoke             # smoke test
cd games/phantasia && npx playwright test -c . --grep @capture           # review images + recording
```

URL options:

- `?scene=1|2|3` opens the Heartland, the Ember Wood or the Last Mile.
- `?look=light|dark` forces the appearance.
- `?motion=reduce` forces reduced motion.
- `?quality=balanced` starts on the lighter setting.
- `?hold` starts with the painting's clock stopped. The frame-stepped recording uses it.

Keys:

| Key                | Does                                              |
| ------------------ | ------------------------------------------------- |
| Arrows or WASD     | Move the ground cursor and show the walk preview  |
| Tab / Shift+Tab    | Cycle the scene's named places                    |
| Enter              | Walk to the previewed spot (or preview one ahead) |
| Click, click again | Preview a walk, then walk                         |
| M                  | World map                                         |
| 1–4                | Fight cards                                       |
| C / T              | Cross or Turn back at the stones                  |
| Esc                | Close what is open, else the pause menu           |
| P                  | Hide or show the preview panel                    |
| Any key or click   | Skips the travel transition                       |

## How it is put together

```mermaid
flowchart LR
  main[dev/main.ts] --> preview[preview/preview.ts]
  preview --> encounter[preview/encounter.ts: the boar and the duel on screen]
  preview --> timeline[preview/timeline.ts: choreography on the clock]
  preview --> marker[preview/marker.ts: walk preview]
  preview --> rings[rings/: heartland, ember-wood, last-mile]
  preview --> stage[stage/: renderer, painterly pass, camera rig, travel]
  preview --> ui[ui/: badge, caption, cards, map, panel]
  encounter --> duel[combat/duel.ts: seeded duel]
  rings --> world[world/: terrain, grass, trees, props, water, sky, mist, particles, wind]
  rings --> actors[actors/: figure for hero and rival, boar]
  preview --> input[input/ground-cursor.ts]
```

### The painting (`src/stage/painterly.ts`)

There are three layers, rendered every frame:

1. **Canvas layer.** The landscape is rendered at 60% of the screen size (45% on Balanced) into a
   half-float target with a depth texture.
2. **Brush pass.** A Kuwahara filter over that target. The sample grid is turned to follow the local
   luminance edges and stretched along them, so strokes run with the shapes. The plain filter makes
   blocky squares instead. Quadrants are blended softly by their variance, not picked outright, so
   there are no hard seams. Radius 4 on High, 3 on Balanced.
3. **Detail layer.** The hero, the rival, the boar, the waymarker, falling leaves and glows are
   rendered at full size. The composite tests them against the canvas depth. It paints them with a
   small 5×5 Kuwahara, which keeps the hero's face and the boar's tusks readable, and gives them a
   soft dark rim.

The composite adds dark lines where a near surface meets a farther one, a woven canvas grain, a grade
per ring and the vignette. It also carries the screen effects: travel clouds, the hit flash and the
fade into the mist. The path marker is drawn last, on its own overlay layer, without depth, fog or
brush. A player must always see where they will walk, even through tall grass.

### Wind (`src/world/wind.ts`)

One set of uniforms moves everything, so a gust visibly rolls across the meadow, through the trees
and into the cloak. Grass bends with height and parts round the hero's feet. Leaves and limbs sway by
a per-vertex `sway` weight. The cloak trails behind the stride. Moving cloud shadows cross the
Heartland by day. Each ring sets its own strength: 0.75 in the sheltered wood, 1.8 at the Last Mile.

### Light and dark

Each ring designs both appearances in `designLight()`. The two appearances differ in sun or moon
direction and colour, sky, fog, exposure and the composite grade, plus ring-specific touches:

| Ring       | Day                                    | Night                                                             |
| ---------- | -------------------------------------- | ----------------------------------------------------------------- |
| Heartland  | late-morning sun, moving cloud shadows | moon behind the viewer, fireflies over the stream                 |
| Ember Wood | golden haze, slanting light shafts     | the hero's lantern, glowing embers in the leaves with warm lights |
| Last Mile  | cold dusk, the mist bank glowing low   | dim aurora, cyan glow past the stones                             |

Night is never an inverted day.

## Things that went wrong once and how they were fixed

- **Lights are filtered by layer.** With the camera on the detail layer only, a light left on layer 0
  lit nothing, and the hero rendered black. The ring lights and the lantern enable all layers.
- **A random value drawn per vertex tears geometry.** The standing stones' taper was drawn inside the
  vertex shaper. Shared corners split into hairline cracks, which the brush turned into light
  speckles. The taper is now drawn once per stone.
- **Flat mist sheets cut trunks into stripes.** Horizontal sheets showed as bright bands wherever they
  crossed a trunk. The mist is now soft, camera-facing banks that fade at the foot.
- **Fog thick enough for mood flattened the far trees** into stacked, cut-paper silhouettes, which the
  brief forbids. Fog was thinned to 0.019 by day and outlines now stop at about 34 m.
- **A leaf brushing the lens fills the frame.** Falling leaves within 4 m of the camera are hidden.
- **The stream hid behind its own banks** from the waymarker. The bed is shallow and wide (5 m), and
  the ribbon's winding was flipped.
- **A tall mist wall became the whole sky** at the Last Mile and washed every frame out. It is now a
  13 m bank under a dark dusk, so it glows by contrast.
- **Low back-light speckled the stones with shadow acne.** The shadow biases are larger, and the stones
  only cast shadows.
- **Opening a ring must not clear the shared timeline.** The encounter's reset did that mid-travel and
  left the preview stuck "travelling". Opening now only prepares the encounter. Replay resets it.

## The seeded duel (`src/combat/duel.ts`)

This is throwaway scaffolding, but it is honest: every card shows the exact chance its roll uses.

- **Hero:** Energy 100.
- **Boar:** strength 54. At 56–60 the preview seed needed 7 turns.
- **Strike:** hits 70%, or 85% when the boar is slowed, for 16–22 damage.
- **Feint:** hits 85% for 7–10 damage and slows the boar.
- **Ward:** holds 90%.
- **Slip away:** works 45%, or 65% when slowed.
- **Boar's moves:** charge does 10–14 damage, gore 6–9. Snort does nothing now but adds +4 to its
  next attack. A slowed boar deals 60% of its damage.
- **What the boar does next** is drawn charge 40%, gore 40%, snort 20%, never two snorts in a row.

Always choosing Strike over 500 seeds wins in 3 turns 130 times, 4: 139, 5: 116, 6: 50, 7: 42, 8: 12,
9: 5, 10: 4 and 11: 2. The median is 4 turns, with no defeats. The preview seed wins in exactly 5
turns. Both are locked in `duel.test.ts`.

## Frame rate

Measured 2026-12-08 on the owner's laptop GPU (Intel UHD Graphics, ANGLE D3D11) in headless Windows
Chrome at 1920×1080. Each figure is the median of eight one-second samples after six seconds of warm-up.
In the Ember Wood the hero is walking through the falling leaves. Headless Chrome does not cap to the
display, so these are headroom numbers.

| Scene            | High, light | High, dark | Balanced, light | Balanced, dark |
| ---------------- | ----------- | ---------- | --------------- | -------------- |
| 1 The Heartland  | 66          | 65         | 100             | 100            |
| 2 The Ember Wood | 59          | 60         | 84              | 84             |
| 3 The Last Mile  | 69          | 68         | 104             | 103            |

High holds about 60 fps everywhere. The Ember Wood sits right at the line: 59–60 with dips to 52–56.
Balanced clears 60 with room to spare. Single slow samples (37, 52 and 55 fps once each) were first
seconds of a scene. They point to shader compiles. The adventure preview fixed the same thing with a
warm-up pass, and the full build should add one. The full build should also make Balanced the default
on integrated graphics, or trim the Ember Wood's High budget (fewer crown leaf cards, litter at 0.8).
The WSL sandbox renders on llvmpipe (CPU) at 3–9 fps. Use it only for screenshots, never for timing.

## Open for the full build

- The hero is built from primitives with a painted finish. It reads, and the face survives the brush,
  but up close it is still the weakest piece of art in the frame. The full build should sculpt the
  cloak (folds, a hem band, a lining colour) and give the figure a proper rig. The class silhouettes
  must differ more than cloak colour.
- The boar's far eye can read as a third eye from a front three-quarter view. The full build should
  set the eyes deeper, under a brow ridge.
- The text, the badge, the card bar and the map are provisional layouts, as the prompt says. All
  wording is `[preview text]` in our own words.
- Sound was skipped (optional in the prompt).
- Quality switches rebuild the rings, about a second's stall. The full build should keep both grass
  densities in one field and toggle a draw range instead.
- Kit candidates: `preview/timeline.ts` (clock-driven choreography with deterministic skip) and
  `stage/clock.ts`. The same idea appears in the adventure preview as `BookClock`, so the kit could
  offer one held clock for capture scripts.
