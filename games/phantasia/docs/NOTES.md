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

---

# Ringward, prompt 23 Phase A step 1: hero frames (2026-12-11)

The preview above stays as the floor. This step built the art the full game grows from and proved it
in live hero frames (`docs/review/2026-12-11-phantasia/`, with its README). The engine, the
extractor and the vertical slice come after the owner's approval.

## Run the frames

```sh
npx vite --port 5302 --strictPort                      # from games/phantasia
# open http://localhost:5302/frames.html?frame=heartland&look=dark
FRAMES=heartland,ember-fight LOOKS=light,dark FRAMES_OUT=/some/folder \
  npx playwright test -c . --grep @frames               # VIEWPORT=1280x720 for the small check
```

Frames: `heartland`, `ember-fight`, `coronation`, `map`, `lineup?side=front|back`,
`turntable?subject=hero|thornback|shieldback|adder`, `portrait?class=<id>&pose=relaxed|ready|strike|kneel|seated`.

## What was built, and where

```mermaid
flowchart LR
  rig[actors/rig: skeleton, skin builder, sculpt, poses, reach] --> hero[actors/adventurer: classes, look, body, head, cloak, gear, figure]
  rig --> kit[actors/creatures: kit, thornback, shieldback, hedge-adder]
  world[world: waymarker, paving, banner, throne, lantern, trees] --> rings[rings: clearing, throne-hill, heartland]
  map[map/painted-map] --> frames[dev/frames: one composition per frame]
  hero --> frames
  kit --> frames
  rings --> frames
  ui[ui: play-hud, glyphs, ringward.css] --> frames
```

- **Rig.** Every bone rests unrotated, so poses are plain angles. Bodies are sculpted as sweeps and
  surface patches carrying an (along, around) parameter, which the painters use for trims, quilting
  and stitching, and which the cloak's binder uses for its weights. One skinned mesh for the body,
  one for the cloak.
- **Cloak.** Pipe folds that open towards the hem, valleys painted darker. There's a hem band with a
  motif, a rolled edge and a lining picked by the material on back faces. The front edge turns back
  to show the lining. Three chains of three bones on critically damped springs answer stride,
  turning, wind and an arm swinging back into the cloth.
- **Stances.** A two-bone reach (`rig/reach.ts`) rests each class's hands where that class would.
  Staffs and spears stay upright with their foot on the ground.
- **Fill light.** `Ring.fill` is a soft directional light on the detail layer only, aimed from over
  the viewer's shoulder (`aimFill`). It fixes the backlit dark-blob hero without touching the land.
- **Creatures.** Kit of skinned body plans: eyes are geometry set under a sculpted brow, glowing by
  night through haloes. Each creature has idle, move, attack, hurt and retreat in `animate`.

## Critique rounds, in short

1. Bell-shaped cloaks, inside-out hood, mannequin limbs: flare cut to a third, limbs thickened, the
   hood's winding fixed.
2. Boots swallowed by trousers, floating pauldrons, mirrored flagstones (faces culled): one leg
   profile shared by trousers and boots, pauldrons seated, the stone rotation made proper.
3. Same A-pose everywhere: class stances by reach; a cut-stone paving floor.
4. Creatures on stilts, a spider-like beetle, an upside-down adder: heavier boar, squat beetle, the
   adder's neck falls from a raised head.
5. Frames: the rival read blue (we saw the robe, not the cloak), the hero hid the boar, the runes
   read as M, Z and X, the sunbreak blew out the floor, map labels collided. Each was restaged or
   redrawn.
6. Small screens and night: the wits panel is pinned between the turn strip and the card bar, the
   rival's staff burns by night, and the map labels are set by hand.

## Facts gathered on the way (verify in full in step 2)

- Monster choice by circle, `fight.c` around lines 160–195: circles 1–3 draw evenly from entries
  14–38 of `monsters.asc` (`ROLL(14.0, 25.0)`), 4–8 from 14–50, 9–15 and 16–24 weighted towards the
  middle, beyond 24 any land monster; marshes draw only the first 15 (water monsters).
- `CIRCLE(X, Y)` is `floor(distance / 125 + 1)` (`macros.h`, line 9). `D_BEYOND` is 1.1e6 and
  `N_TAXAMOUNT` is 7 % (`phantdefs.h`, lines 141–144).

## Proposed names (for the rename list in step 2)

| Original                       | Ringward          | Why                                                                               |
| ------------------------------ | ----------------- | --------------------------------------------------------------------------------- |
| An Orc (entry 34, circles 1–3) | Thornback boar    | "Orc" is Tolkien's word in common use; a brutish forest guardian fits its numbers |
| A Beetle (21)                  | Shieldback beetle | Our own name for a plain one                                                      |
| A Serpent (17)                 | Hedge adder       | Our own name for a plain one                                                      |

## Open for the owner and for step 2

- The figures still read a little cleaner than the land around them: the detail brush is 5 × 5, to
  keep faces. A slightly wider brush on clothing only (not faces) would sit them deeper in the
  painting. It's my next art task unless the owner prefers them crisp.
- Kneeling cloaks fold into a box from behind; they should pool on the ground.
- The preview's own scaffolding (`preview/`, `actors/figure.ts`, `actors/boar.ts`, the panel and
  the old map) is still in place for the preview page and is replaced in step 2.
- Kit candidates: the frame harness's held clock (as the preview noted), and the two-bone `reach`.

## Round 2 of the hero frames: the owner's A1 feedback (2026-12-11)

- **Sharpness.** See `src/stage/painterly.ts`: full resolution on High, the pixel ratio honoured,
  an edge-, depth- and distance-aware brush, a separate light stroke for figures that never crosses
  their outline, and contrast-adaptive sharpening before tone mapping. Review frames are saved at
  WebP quality 96 from a lossless capture (`e2e/save.ts`).
- **Painted figures.** `src/actors/painted.ts` adds shade tinted by the ring, a soft rim and a
  grain of strokes fixed to cloth and skin to every actor material. Rings set it from their light
  plans.
- **Faces.** `src/actors/adventurer/head.ts`: a skull with a jaw, chin, cheekbones and brow; eyes
  with an iris, pupil, unlit catch-light, lids and a lash line; a wedge nose, shaped lips and ears.
  Each class has its own face and expression (`CLASS_FACES`). Hair is locks over a thin base: a
  side-parted crop, falling locks, a tied tail, coiled curls, plaits. The dwarf's beard is locks
  over a mass.
- **Bodies.** Shoulders slope into deltoid caps, there's a waist, and the dwarf has a barrel chest
  and the halfling a belly (`physique`). Limbs are muscled with narrow joints, and the cloth bunches.
  Hands have four two-jointed fingers and a thumb.
- **Boar.** It has a ridge of bark plates, a shoulder hump, a shorter wedge head, a wet glossy
  nose and glossy tusks.
- **Throne.** A stepped plinth, paw feet, a sunk panel, a border round the arched back, the device
  in gilded relief, carved leaves, orbs, and stone scrolls edged with gold.
- **Frame rates** (Intel UHD, 1920 × 1080): High 40–48, Balanced 50–59. Shadows are redrawn every
  other frame. High at full resolution misses 60 on this GPU.
- **Still weak:** the fighter stands stiffly (straight arms, square shoulders under the cowl), and
  the painted grain on figures is subtle. Kneeling cloaks drape better but still fold stiffly.

## Round 3 of the hero frames: round 2's faces, refined (owner decision, 2026-12-11)

An earlier attempt at "storybook" painted faces was undone when the owner corrected the round-3
prompt. Round 3 keeps round 2's sculpted style and raises its finish.

- **The face is its own rigid group on the head bone** (`src/actors/adventurer/face.ts`). It holds
  the skull (front-weighted sampling; the nose is relief, not a separate piece), ears, shader-drawn
  irises, lids, brows, lips and the inside of the mouth. Hair and beard stay in the body's skin
  (`head.ts`).
- **Expression:**
  - Lids are their edge swept about the axis they close on, so they cover the eye at any angle.
  - Brows pivot on their inner ends.
  - Lips blend between morph targets (rest, smile, open, frown).
  - `Face.setMood` takes neutral, hurt, win or kneel, and `AdventurerFigure` chooses the mood
    from its action and stance.
  - `AdventurerFigure.blinking` is held off in the frame harness, so stills never catch a
    half-blink.
- **Faces skip the figures' brushwork.** A face writes alpha `SHARP_ALPHA` (254/255) into the
  detail layer, and the detail stroke only smooths those pixels lightly. Without this the brush
  erased small faces.
- **`weldNormals` in `sculpt.ts`** gives coincident vertices one normal. Every sweep and blob had a
  crease at its seam (the front of heads, necks and limbs) and at its poles.
- **`paintedFigure` options:** `sharp` (faces), `skin` (a warm terminator and a warm shadow floor),
  and `cloth` / `cloth: 'marked'` (a fine weave; the body marks its cloth through the skin
  builder's `weave` attribute).
- **Cloak collar:** it hugs the neck, runs along the shoulder slope and rounds over the caps. The
  rows above the shoulders went from 3 to 9.
- **Frame rates** (Intel UHD, 1920 × 1080): Balanced 48–59, High 38–48. The faces cost 1–3 fps
  in scenes with several figures.

---

# Ringward, prompt 23 Phase A steps 2 and 3: the engine and the vertical slice (2026-12-11)

The owner approved checkpoint A1 (round 3). This step built the rules engine from the original's
numbers and a playable Saga in the Heartland and the Ember Wood. The original's verified facts are
in "Verified facts about the original" at the end of this file. Every rename and change, with its
reason, is in `CHANGES-FROM-ORIGINAL.md`.

## Run it

```sh
npx vite --port 5302 --strictPort                       # from games/phantasia
# http://localhost:5302/                    the game, as the Hall will run it (workbench host)
# http://localhost:5302/?class=fighter&seed=x&fresh=1   straight into play
npx tsx scripts/extract-original.ts                     # regenerate src/data from the original
npx vitest run --project phantasia                      # rules, data, content guard
npx playwright test -c . --grep @slice                  # the slice end to end
npx playwright test -c . --grep "@review slice"         # the review images
```

## What was built

- **`src/data/`**:
  - The original's numbers, extracted at build time: 100 monsters, the seven class rows, the
    constants and the trading post's price list.
  - `monster-names.ts` is ours: 98 creatures and 2 dropped insults, each with a body plan and a
    bestiary line.
- **`src/engine/`**: the rules, pure and seeded, with `perform(state, action)` as the one entry
  point (see ARCHITECTURE).
  - Rolling and levelling, derived stats, rings and age.
  - World geometry, cells and seeded scenes.
  - Travel, the clock, encounters and rest.
  - Combat with all six cards and the eight spells, every special kind, flocks, treasure and
    the battle-of-wits puzzles.
  - Items and the trading post, events and the moral choices, the versioned save.
- **`src/app/`**: the game around the painting.
  - Title, new hero (class picker, look, name, three re-rolls) and the tutorial.
  - Play: seeded scenes per cell, walking with an honest danger preview, edge crossing with the
    cloud-rise, fights in the scene, dialogs, the map with journeys, rest and the character
    sheet.
  - The results card and settings (quality, the wits timer).
- **Scenes:**
  - The Heartland and the Ember Wood rings take a layout. `FRAME_LAYOUT` keeps the approved hero
    frames pixel for pixel; `src/scenes/layouts.ts` builds one per cell from its seed.
  - New props: the trading post (stall, awning, goods, sign, a keeper) and the overturned cart
    with its carter.
- **Tests:** 300+ unit tests, among them:
  - Realm determinism over 20 seeds.
  - A stored replay hash.
  - A 4,000-action fuzz with invariants.
  - The no-forbidden-names guard over shipped source.

## Numbers chosen for the slice (Phase B tunes them by simulation)

| What                | Value                                  | Why                                                                             |
| ------------------- | -------------------------------------- | ------------------------------------------------------------------------------- |
| Experience pace     | ×2.5                                   | A new hero reaches level 1 in about four Heartland fights                       |
| Scene cell          | 50 × 50 of the original's units        | Four trading posts in the Heartland; the Ember Wood begins about five cells out |
| Crossing a cell     | 4 / (1 + level / 8) hours              | Higher levels cover ground faster, as the original's moves grow                 |
| A rest              | 6 hours, three of the original's rests | Rest is a choice with a cost in daylight                                        |
| Wandering creatures | 20 % per crossing and per rest         | The original's one in five per move                                             |
| Open rings          | circles 1–6                            | The vertical slice closes the far side of the Ember Wood                        |

## Carried into Phase B (owner, 2026-12-11)

- The kneeling poses at the coronation look stiff.
- The dwarf's eyes are too small under the helmet.

## Open for Phase B (from this step)

- **First fights can be lethal.** A level-0 hero can fall in one round to a strong Heartland
  creature, as in the original. The slice starts new heroes near a weak one; Phase B decides with
  simulation whether the pace or the first rings change.
- **Creature bodies:** creatures without a built model borrow the nearest one.
  - Fae folk and giants are hooded figures in creature colours.
  - Birds and blobs borrow the beetle.
  - Water spirits borrow the adder.
  - Phase B builds every creature through the kit.
- **Not yet built:**
  - Ring use in fights, the cloak and teleport spells outside fights, and the hermit's hut.
  - Sound, and the day clock moving the sun.
- **Still placeholders:** the demo is an interim Heartland glide, and only three packages can be
  earned so far.
- **The workbench is slow headless.** The WSL renderer draws a few frames a second, so the review
  images and the recording hold the clock and step it frame by frame.

## Verified facts about the original

Verified against the BSD source in `phantasia/` (read-only, uncopyrighted per its COPYRIGHT file). All behaviour
below is described in our own words. References are `file:line`. "Index" means a 0-based monster slot, one per row of
`monsters.asc` (row N = index N-1). Numbers are exact unless marked "approx".

Conventions used by the source: `ROLL(base, interval)` = floor(base + interval * r) with r in [0,1)
(`macros.h:7`), so `ROLL(30,6)` gives the integers 30..35. `r` itself has only 15 bits of resolution
(`misc.c:1016-1023`).

### 0. Corrections to the prompt's hooks (read first)

- "The strongest rules as king" is NOT what the code does. Kingship needs a crown item and a trip to (0,0) while the old
  king is logged out (`interplayer.c:603-655`). Level does not decide it.
- "Ex-valar" never exists at runtime: the constant is only ever read, never assigned (grep: `SC_EXVALAR` appears only in
  `phantdefs.h:74`, `misc.c:484`, `fight.c:870`, `interplayer.c:488`). Unseated and wasted top-tier holders both become council
  (`interplayer.c:473-476`, `misc.c:619`).
- Several man-page numbers disagree with the code (see section 3, last bullet).

### 1. Hooks

#### 1.1 Many players, one machine

- All characters live in one shared record file (`_PATH_PEOPLE`, `pathnames.h.in:40`, opened `main.c:293`); the man page
  says the same (`phantasia.6:51-54`). Every player-visible global (king, top-tier holder, council, scoreboard, taxes, message line,
  energy voids, the grail) is also a shared file (`pathnames.h.in:34-42`).
- Players at identical (x,y) fight: `interplayer.c:28-42`. Conditions: both status PLAYING (the other may also be
  INBATTLE), neither is the top title (SC_VALAR), you are not cloaked (cloaked status is not PLAYING). Checked once per
  turn of the main loop (`main.c:222`).
- One shared one-line message board: option 3 overwrites the file (`main.c:506-515`), read each turn
  (`misc.c:928-936`). Deaths and new kings also write it (`misc.c:661-663`, `interplayer.c:643-645`).
- A player who goes through to the throne while the king is playing is refused and nudged away
  (`interplayer.c:617-623`).

#### 1.2 README

- README:12-14: the author says he left out the "extra lives" and "pausing" additions of a contributor, judging the game
  already too easy without them. README:18: wormholes removed because he never liked them. (Paraphrase; fits the
  prompt's reading.)
- Irony worth a note: extra lives DO exist for the two top tiers (council 3, top title 5): `misc.c:59`,
  `interplayer.c:512`. The README refers to a general lives feature.
- Other README facts: version 3.3.2, 1986, author Ted Estes; taxes on all gold and gems were added (`README:32`); movement on `hjkl` (`README:28`).

#### 1.3 Plane and rings

- Plane: unbounded doubles, origin (0,0) = Lord's Chamber; coordinates are floored on every move
  (`misc.c:751`). Start positions are random in the square [-125,125] each axis (`misc.c:894-895`).
- Distance: Euclidean (`misc.c:956-965`).
- `CIRCLE(x,y) = floor(dist/125 + 1)` (`macros.h:9`). Circle n covers dist in [125(n-1), 125n). It is also the "size"
  multiplier for monsters and many treasure formulas.
- Named bands by circle (`misc.c:84-135`, map confirms in `map.c:100-111`):
  - circle 1..4: 16 regions in a 4x4 table, row = circle, column = quadrant (x>0 adds 1, y>=0 adds 2):
    `misc.c:131-133`.
  - 5..8 moors; 9..19 outer waste; 20..34 marsh (flag `Marsh`, `misc.c:759-760`); 35..54 "kennaquhair"; 55..999 the
    gate region; >=1000 ashen mountains. (Region names: see section 4.)
  - circle >= 1000 means dist >= 124 875.
- Point of no return: `D_BEYOND = 1.1e6` (`phantdefs.h:143`). Flag `Beyond` set when max(|x|,|y|) >= 1.1e6
  (`misc.c:762-763`); the label text uses strict `>` (`misc.c:85`). Man page says 1.2e6 (`phantasia.6:1090`): the code
  wins.
  - Once Beyond, a normal move that would put both |x| and |y| under 1.1e6 is "pinned": the larger new coordinate is
    replaced by the old one (at least 1.1e6 in magnitude) (`misc.c:731-741`). You can still walk along the outside.
  - Forced moves ignore it (A_FORCED): transporter treasure (`fight.c:1208`), relocation by the top title
    (`interplayer.c:464`), failing the grail test (`interplayer.c:507`).
- The grail starts and re-spawns at ROLL(-1e6, 2e6) on each axis, i.e. each coordinate in [-1e6, 1e6)
  (`main.c:313-316`, `interplayer.c:529-533`), so always short of the point of no return.
- Experimento start: any (x,y) with |x| and |y| each <= 2000 (`phantdefs.h:144`, `main.c:370`).

#### 1.4 Titles

- King (crown): a crown can only be FOUND when 10 <= level <= 1000 and crowns carried <= 3 (so at most 4 by finding)
  (`fight.c:1305-1307`). At level >= 1000 every crown turns into 5000 gold and the count becomes 0 (`misc.c:41-46`).
  A crown holder entering (0,0) becomes king if the old king is OFF (old king loses title and one crown)
  (`interplayer.c:609-640`). Anyone at (0,0) without a crown and without the title is moved away (`main.c:199-204`).
  A king keeps the title below 3000 even with no crowns (nothing removes it; at 3000 it is overwritten).
- Council: automatic at level >= 3000 if title tier < council (so it replaces king) (`misc.c:47-60`): rings removed,
  `p_lives = 3`.
- Top title (SC_VALAR, the "valar"): only by standing on the grail while council (not top, not the never-set ex tier)
  and passing a sin test (`interplayer.c:478-527`):
  - Non-council finder: sin becomes sin squared, +1000 mana, nothing else (`interplayer.c:480-485`).
  - Already top/ex: no effect (`interplayer.c:487-490`).
  - Council: fails when r/2 < sin, i.e. with probability min(1, 2*sin). On failure: strength, mana, energy, max energy,
    magic level, brains, experience and quickness all become 1, level 0, moved to (1,1) (`interplayer.c:496-508`).
    On success: tier = top, lives = 5, the previous holder is flagged to be demoted to council on their next turn
    (`interplayer.c:510-526`, `interplayer.c:473-476`).
  - Either way the grail jumps to a new random place (`interplayer.c:529-533`). The grail only fires when not cloaked
    (`interplayer.c:375-377`).
- Retirement: any non-top character above level 9999 dies of "old age" (`misc.c:61-62`); the death routine prints a
  retirement notice and skips every rescue (`misc.c:599-601`).
- Level formula (`misc.c:694-702`): `floor((exp/1000)^0.4875)` below 1.1e7 experience, otherwise
  `floor((exp/1250)^0.4865)`. Approx experience needed: L1 1 000; L2 4 145; L3 9 522; L5 27 150; L7 54 140;
  L10 112 500; L12 163 600; L20 466 400; L100 1.61e7; L1000 1.83e9; L3000 1.75e10; L9999 2.08e11.
  Quirk: at exactly 1.1e7 the formula drops from level 93 to 82, so a character gains no new level between 1.1e7 and
  about 1.4e7 experience (levels never go down: `misc.c:782`).
- Title list on entry: the king, the top-title holder, the council members and the two highest-experience
  non-council characters (`main.c:625-726`). Players list shows type tags, `*` before the tag when you hold a crown
  (`misc.c:503-507`).

### 2. Original behaviour

#### 2.1 Character types, starting stats, growth

Stattable layout (`phantstruct.h:106-124`, data `phantglobs.c:45-92`): per type
{max brains per level, max mana per level, poison weakness, gold tote, bad-ring duration} then six
{base, interval, increase-per-level} triples in the order quickness, strength, mana, energy, brains, magic level.
Starting value = ROLL(base, interval) (`main.c:905-917`), so range = base .. base+interval-1 (integers).

| Type                | Quick | Str   | Mana   | Energy | Brains | Magic |
| ------------------- | ----- | ----- | ------ | ------ | ------ | ----- |
| Magic user          | 30-35 | 10-15 | 50-100 | 30-45  | 60-85  | 5-9   |
| Fighter             | 30-35 | 40-55 | 30-50  | 45-70  | 25-45  | 3-6   |
| Elf                 | 32-38 | 35-45 | 45-90  | 30-50  | 40-65  | 4-7   |
| Dwarf               | 25-30 | 50-70 | 25-45  | 60-100 | 20-40  | 2-5   |
| Halfling            | 34    | 20-25 | 25-45  | 55-90  | 40-75  | 1-4   |
| Experimento         | 27    | 25    | 100    | 35     | 25     | 2     |
| Wizard-only "super" | 38    | 65    | 100    | 80     | 85     | 9     |

These match the man-page table (`phantasia.6:270-278`).

Growth per level gained (applied times the number of levels gained, `misc.c:31-36`): strength, mana, brains, magic
level, max energy. Quickness never grows with level.

| Type           | +Str                                                                                  | +Mana | +MaxEn | +Brains | +Magic |
| -------------- | ------------------------------------------------------------------------------------- | ----- | ------ | ------- | ------ |
| Magic user     | 2.0                                                                                   | 75    | 20     | 6       | 2.75   |
| Fighter        | 3.0                                                                                   | 40    | 30     | 3       | 1.5    |
| Elf            | 2.5                                                                                   | 65    | 25     | 4       | 2.0    |
| Dwarf          | 5.0                                                                                   | 30    | 35     | 2.5     | 1.0    |
| Halfling       | 2.0                                                                                   | 30    | 30     | 4.5     | 1.0    |
| Experimento    | rolls one of the five types above at each level-up (`misc.c:21-23`; ROLL(0,5) = 0..4) |       |        |         |        |
| Super (wizard) | 5.0                                                                                   | 75    | 35     | 6       | 2.75   |

Per-type constants (`phantglobs.c:48-90`):

| Type        | max brains / level (+200 flat) | max mana / level (+1000 flat) | poison weakness | gold tote | bad-ring base duration |
| ----------- | ------------------------------ | ----------------------------- | --------------- | --------- | ---------------------- |
| Magic user  | 15                             | 200                           | 18              | 175       | 10                     |
| Fighter     | 10                             | 110                           | 15              | 220       | 20                     |
| Elf         | 12                             | 150                           | 17              | 190       | 13                     |
| Dwarf       | 7                              | 80                            | 13              | 255       | 25                     |
| Halfling    | 11                             | 80                            | 10              | 125       | 40                     |
| Experimento | 9                              | 90                            | 16              | 160       | 20                     |
| Super       | 15                             | 200                           | 10              | 225       | 40                     |

- New character: gold 50..124, random position in +-125 square, age 0, p_degenerated = 1 so no ageing at the start
  (`misc.c:892-904`).
- Halfling special case: starts with 600..799 experience (`main.c:921-923`), still level 0. Nothing else is special.
- Experimento (and super) skip the re-roll loop (stats are fixed) and are asked for start coordinates
  (`main.c:355-374`); other types may re-roll as often as they like (`main.c:344-361`).
- Quitting while still level < 1 deletes the character instead of saving it (`misc.c:567-569`). Characters unused for
  more than 21 days are purged (`phantdefs.h:138`, `gamesupport.c:485-511`).

#### 2.2 Derived stats (every turn, `misc.c:778-866`)

- Effective speed = quickness + quicksilver - max(0, (gold + gems/2 - 1000)/goldtote - level) (`misc.c:794-797`).
  Gems weigh half a gold piece.
- Effective might = strength * f + sword, where f = 1 for no poison, else max(0.1, 1 - poison*weakness/800)
  (`misc.c:800-807`).
- Hard caps each turn: quicksilver 99; mana level*maxmana+1000; brains level*maxbrains+200; charms level+10
  (`misc.c:810-815`).
- Float workaround: gold, gems and mana are re-set to floor(x)+0.1 each turn "to avoid compare problems on some
  machines" (`misc.c:817-823`). Display uses whole numbers.
- For SC_VALAR the monster size is level/5 (`misc.c:789-791`).
- Any ring held (any kind): energy is forced to max+shield every turn (`misc.c:825-829`).
- Ageing: `p_age` goes up by 1 per command read (`io.c:87`), i.e. in the main loop AND in each fight action. Whenever
  age/500 (integer) exceeds `p_degenerated`, one decay step is applied and the counter rises by one
  (`misc.c:852-865`), so the first step is at age 1000, then every 500. Each step multiplies: quickness x0.99
  (only if above 23), strength x0.97, brains x0.95, magic level x0.97, max energy x0.95, quicksilver x0.95,
  sword x0.93, shield x0.93. Council/top-title interventions add 500 to age each (one extra step), except when run by
  the wizard (`interplayer.c:845-847`).

#### 2.3 Movement and the main loop

Order each loop (`main.c:197-250`): adjust stats; throne check; void/decree check (`checktampered`); trading post;
player battle check; random event; cloak upkeep; save if changed; then show state and read a command.

- Compass moves go the full MAXMOVE = 1 + 1.5*level along one axis (`macros.h:15`, `main.c:436-462`); y up is north.
  Move to coordinates: any point within MAXMOVE Euclidean distance; three attempts (`main.c:485-500`).
- After any move: 20% chance (r < 0.2) of a wandering monster if status is PLAYING (not cloaked) and not on the
  throne (`main.c:613-621`).
- Rest (any other key, including timeout): energy += (maxenergy+shield)/15 + level/3 + 2, capped at maxenergy+shield;
  if not cloaked mana += (circle + level)/4 and a 20% wandering-monster check (`main.c:464-479`).
- Call a monster (keys 9/C): sin += 1e-6 (tiny but nonzero), then a monster always appears. Forbidden on the throne;
  silently ignored for the top title (`main.c:583-595`).
- Top-title holder cannot move or teleport; those keys become a rest (`main.c:431-433`).
- Cloak (needs level >= 7 and magic >= 20): costs 35 mana to cast, then 3 mana at the end of every turn; when mana would
  reach 0 (<=3) the cloak drops (`main.c:225-235`, `main.c:525-539`, `phantdefs.h:121-123`). Cloaked: no mana from rest,
  no trading posts, no grail, no wandering monsters, no player battles; any monster call or the cloak key drops it.
  Cloaked players still appear in the players list but only with a region name, never coordinates
  (`interplayer.c:566-587`; the man page says question marks).
- Teleport (level >= 12 and magic >= 40): cost = (distance/75 + 1)*20 mana (`main.c:568-575`). Range limit is
  (level + magic level)*20, waived on the throne (free anywhere) (`main.c:558-566`). Code bug: the test is
  `tier <= council`, so ordinary players, kings AND council are limited; only top/ex tiers escape the limit, and the top
  tier cannot teleport at all (`main.c:560`, `main.c:431`). Comment and man page say council should be unlimited.
- Players list (`interplayer.c:541-601`): you see coordinates of others if you hold any special tier, they hold one,
  their circle <= yours, or you own the seeing-stone item; cloaked players hidden unless you are top tier with the item;
  top tier never shows. Blind players see nothing.
- Quit (key 5): saves status OFF (`misc.c:564-577`).

#### 2.4 Monster combat (fight.c)

Encounter setup (`fight.c:12-154`):

- Status MONSTER; shield 0; luckout allowed again each new monster. A blessed player gets the first action
  (`fight.c:15`).
- Who acts: the monster acts if r1*monsterSpeed > r2*playerSpeed, otherwise the player (`fight.c:86`); never for
  SM_DARKLORD, SM_SHRIEKER, or while the player still holds the first-hit; the first two get a strike only as a reply
  to a damaging action of the player (`fight.c:605-608`). Chance monster acts when m<=p: m/(2p); else 1 - p/(2m).
- Paralysed monster speed grows +1 per round up to its max (`fight.c:84`). If player speed <= 0 it is clamped to 1 and the
  gap is added to the monster (`fight.c:901-906`).
- Monster scaling by circle C in callmonster (`fight.c:886-894`): strength x(1 + C/2), brains xC, energy xC, experience
  xC; speed unchanged (plus C*1e-9, a harmless tie-breaker). Treasure type and flock unchanged. Original values are saved
  so strength/speed loss from hits is measured against them (`fight.c:908-911`).
- Death of the player ends the fight if saved (`fight.c:111-119`). A killed monster pays its (scaled) experience once;
  cancelled monsters (fled, driven off, evaded) pay 0 (`fight.c:590-596`).
- After the fight: flock chance = flock% -> the same monster index again (counter flockcnt++, no reset of shield or
  first-hit) (`fight.c:128-134`); otherwise treasure roll if circle > 1, treasure type > 0 and
  r > 0.2 + 0.4^(floor(flockcnt/3) + C/3) (`fight.c:136-144`). Probability of a drop therefore =
  0.8 - 0.4^(floor(flocks/3)+C/3): C2 about 26%, C3 40%, C5 58%, C10 75%, tends to 80%.
- Ring "in use" ends with the fight (`fight.c:149`).

Choosing the monster (`pickmonster`, `fight.c:157-194`), index ranges inclusive:

- top-title holder: 0..99. Marsh: 0..14 (the 14 water monsters plus index 14: ROLL(0,15) is off by one against the man
  page "first fourteen"). Circle > 24: 14..99. Circle 16-24: ROLL(0,50)+ROLL(14,37) = 14..99, middle-weighted.
  Circle 9-15: ROLL(0,50)+ROLL(14,26) = 14..88. Circle 4-8: 14..63. Circle 1-3: 14..38.
- Marsh test comes before circle tests; Marsh is circles 20-34 (never on the throne tile).

Player actions (`playerhits`, `fight.c:197-337`), keys 1..7 plus timeout:

1. Melee: damage = ROLL(might/2 + 5, 1.3*might) (+ might if ring in use). Monster strength is reduced by
   (totalMelee/origEnergy)*origStrength/4 (so at most about -25% from melee alone) (`fight.c:233-240`).
2. Skirmish: ROLL(might/3 + 3, 1.1*might) (+ might if ring). Reduces the monster's MAX speed likewise, by up to a quarter
   of its original (`fight.c:245-252`). The monster's current speed regrows toward the max.
3. Evade: always works against SM_DARKLORD and SM_SHRIEKER, never against SM_MIMIC, otherwise success if
   r1*playerSpeed*playerBrains > r2*monsterSpeed*monsterBrains. Success cancels the monster and moves you a few steps
   (A_NEAR: +1..5 on x, -1..5 on y) (`fight.c:255-271`, `misc.c:725-728`).
4. Spell menu (see below).
5. Nick: damage 1 + sword; gain floor(monsterExp/10) experience at once; monster experience x0.92; monster max speed +2
   and current speed +2 (set to 0 if it was negative, waking paralysis) (`fight.c:278-296`). Against SM_DARKLORD: halve
   your quickness, teleport far away (A_FAR) and cancel it (`fight.c:286-293`). Repeated nicks farm up to about
   1.25x the monster's base experience while it gets faster.
6. Luckout (once per monster; flag cleared by every new monster including flocks, transforms, scroll monsters):
   fails if (r1+0.333)*yourBrains < (r2+0.333)*monsterBrains, otherwise the monster's energy is set to 0 and it still
   pays experience and treasure (`fight.c:299-324`). Against SM_MORGOTH the same key is an "ally" attempt that succeeds
   with probability sin/100 and cancels the monster (`fight.c:304-311`).
7. Use ring: sets in-use; for ring types other than R_DLREG the duration drops by one per press
   (`fight.c:326-334`). In-use adds a full "might" to each melee/skirmish for the rest of the fight.

- Timeout: levels above 5 get 7 seconds per prompt (`io.c:191-194`, `main.c:162-164`); a timeout during a fight returns
  the "T" action and loses the turn (`fight.c:227-228`). Browser should offer an optional rather than hard timer.

Spells (`throwspell`, `fight.c:627-834`; constants `phantdefs.h:104-126`). Availability = magic level >= ML:

| #   | Spell          | Magic level            | Mana                  | Effect                                                                                                                                                                                                                   |
| --- | -------------- | ---------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | all or nothing | 0                      | 1 (if you have it)    | 25%: inflict monsterEnergy*1.01+1 (x0.9 against SM_DARKLORD, which leaves it alive). Failure: monster strength, max speed and original speed doubled, current speed doubled (min 1) (`fight.c:665-692`)                  |
| 2   | magic bolt     | 5                      | any amount you choose | damage = mana * ROLL(15, sqrt(magic/3+1)); zero against SM_DARKLORD but mana still spent (`fight.c:694-717`)                                                                                                             |
| 3   | force field    | 15                     | 30                    | shield = (maxenergy+shield)*4.2 + 45; soaks hits before energy (`fight.c:719-730`, shield use `fight.c:583-586`)                                                                                                         |
| 4   | transform      | 25                     | 50                    | restart the fight against a random monster 0..99 (`fight.c:732-744`)                                                                                                                                                     |
| 5   | increase might | 35                     | 75                    | might += (1.2*(strength+sword)+5 - might)/2 (`fight.c:746-759`)                                                                                                                                                          |
| 6   | invisibility   | 45                     | 90                    | speed += (1.2*(quickness+quicksilver)+5 - speed)/2 (`fight.c:761-774`)                                                                                                                                                   |
| 7   | transport      | 60                     | 125                   | fails if brains+magic < monsterExp/200*r: you are thrown far away and the monster is cancelled. Else monster removed with its experience paid; 30% chance it drops no treasure (man page claims 60%) (`fight.c:776-799`) |
| 8   | paralyse       | 75                     | 150                   | if magic > monsterExp/1000*r: monster speed set to -2 (it wakes at +1 per round) (`fight.c:801-816`)                                                                                                                     |
| 9   | specify        | council tier or higher | 1000                  | choose monster 0..99 (`fight.c:818-832`)                                                                                                                                                                                 |

- Only force field works against SM_MORGOTH (`fight.c:660-662`).

Monster hits (`monsthits`, `fight.c:340-587`):

- Normal hit = r*monsterStrength + 0.5, absorbed by shield first, overflow to energy (`fight.c:579-586`).
- Types other than SM_NONE, SM_DARKLORD, SM_SHRIEKER, SM_BALROG and SM_FAERIES: 80% a normal hit, 20% the special (`fight.c:386-391`).
- Specials by constant:
  - SM_DARKLORD: always hits for 1.02*(energy+shield): certain death unless saved (`fight.c:348-351`). Can be
    overpowered at the start of the loop by spending the blessing flag and one charm (`fight.c:72-82`).
  - SM_SHRIEKER: on any damaging hit it calls a new monster 70..99 and the shrieker is gone (`fight.c:353-360`).
  - SM_BALROG: every hit removes ROLL(10, strength) experience (never more than you have) instead of energy
    (`fight.c:362-369`).
  - SM_FAERIES (7 monsters): normal hit, unless you hold holy water: one is used up and the faerie dies (`fight.c:371-380`).
  - SM_LEANAN: permanently removes ROLL(1,(C-1)/2) strength (`fight.c:393-401`).
  - SM_SARUMAN: if you hold the seeing-stone item (field `p_palantir`) it is stolen; else 50% turns all gems into gold 1:1 (a big loss since a
    gem sells for 1000), 50% swaps two of strength/mana/brains/magic/energy/sin (`fight.c:403-423`, `fight.c:1356-1392`).
  - SM_THAUMATURG: throws you far away (A_FAR) and leaves (`fight.c:425-430`).
  - SM_VORTEX: drains ROLL(0, 7.5*C) mana (`fight.c:432-439`).
  - SM_NAZGUL: if you hold a ring asks to give it up; yes = ring gone and monster leaves; no or no ring = brains x0.8
    (`fight.c:441-461`).
  - SM_TIAMAT: halves gold and gems and leaves (`fight.c:463-470`).
  - SM_KOBOLD: steals 1 gold and leaves (`fight.c:472-478`).
  - SM_SHELOB: bite that SUBTRACTS 1 from poison (a bug or a joke; can push poison negative) (`fight.c:480-485`).
  - SM_LAMPREY: poison +0.25 (man page says 0.5) (`fight.c:487-491`).
  - SM_BONNACON: halves your current energy ("fumes") and leaves, paying nothing (`fight.c:493-498`).
  - SM_SMEAGOL: only if you hold a ring: 10% steals it and leaves, else nothing happens (`fight.c:500-514`).
  - SM_SUCCUBUS: drains ROLL(15, 10*C) energy straight through the shield (`fight.c:516-523`).
  - SM_CERBERUS: zeroes crowns, sword, shield and gold, then leaves (`fight.c:525-534`).
  - SM_UNGOLIANT: poison +5 and quickness -1 (`fight.c:536-542`).
  - SM_JABBERWOCK: leaves, replaced by index 55 or 77 (50/50) (`fight.c:544-552`).
  - SM_TROLL: regains half its missing energy, strength and max speed restored, melee/skirmish tallies reset
    (`fight.c:554-563`; scaled energy used, `fight.c:910`).
  - SM_WRAITH: blinds you until a random event cures it (1% per turn) (`fight.c:565-573`, `main.c:870-875`).
  - SM_MODNAR (index 23): for tiers below council, strength/brains/speed/energy/experience each x(0.5..1.5) and treasure
    type re-rolled 0..its value (`fight.c:849-859`). For council or higher it turns into SM_MORGOTH: name changed, strength
    = r*(maxenergy+shield)/1.4 + r*(maxenergy+shield)/1.5, brains = yours, energy = your might x30, speed = yours x1.1
    (doubled again for the unreachable ex tier), flock 0, no treasure, no experience, NOT scaled by circle
    (`fight.c:860-874`, `fight.c:886`). Killing it just ends the fight (`fight.c:611-612`).
  - SM_MIMIC (index 26): takes a random other monster's name; cannot be evaded; on death reveals itself unless you are
    blind (`fight.c:876-883`, `fight.c:618-621`). The shrieker check at `fight.c:91` has a stale comment ("not mimic").
  - SM_UNICORN (index 45): with the virgin flag it is subdued (flag consumed) and pays experience and a treasure roll;
    without it it runs away and pays nothing (`fight.c:50-58`).
- Special monsters by index and constant (`monsters.asc`, column 7): 10 SM_LAMPREY; 18, 22, 32, 35, 36, 43, 51
  SM_FAERIES; 23 SM_MODNAR; 26 SM_MIMIC; 27 SM_KOBOLD; 37 SM_SHRIEKER; 45 SM_UNICORN; 58 SM_TROLL; 59 SM_BONNACON;
  65 SM_SMEAGOL; 66 SM_WRAITH; 69 SM_VORTEX; 70 SM_SHELOB; 71 SM_THAUMATURG; 76 SM_TIAMAT; 84 SM_SARUMAN;
  85 SM_BALROG; 91 SM_NAZGUL; 92 SM_SUCCUBUS; 95 SM_CERBERUS; 96 SM_JABBERWOCK; 97 SM_UNGOLIANT; 98 SM_LEANAN;
  99 SM_DARKLORD. Also SM_MORGOTH is only created at runtime from SM_MODNAR.
- Types with no case in the special switch (SM_MODNAR, SM_MIMIC, SM_MORGOTH and any other unlisted constant) are in the
  "20% special" bucket too, so one hit in five from them does nothing at all (`fight.c:386-391`, `575`).
- Worth knowing: the monster at index 33 (an insulting name, see section 4) has flock 100%, so `drandom() < 1.0` always chains another one: an
  unlimited stream of low-level experience and never any treasure (`monsters.asc:34`, `fight.c:128-134`).

`monsters.asc` columns (`setup.c:140-146`): name (24 chars), strength, brains, speed, energy, experience, treasure
type, special type (SM_*), flock %. The numeric table (names withheld) is at the end of this file.

#### 2.5 Treasure (`awardtreasure`, `fight.c:915-1336`)

Each treasure roll chooses `which` = 1..3 uniformly (`fight.c:925`).

- 35% (r > 0.65): coins branch (`fight.c:932-964`). If treasure type > 7: gems = ROLL(1, (t-7)^2*(C-1)/4). Else gold =
  ROLL(10t, 10t^2*(C-1)). Player may decline. Taking it is cursed with probability t/35 + 0.04; otherwise it is taxed
  7% (see 2.8). A gem sells for 1000 gold (`phantdefs.h:140`). (Man page says type 7 may carry gems; code needs >7.)
- Otherwise: asks whether to inspect. 8% curse (except type 4 scrolls) (`fight.c:974-978`). Curse effect
  (`fight.c:1338-1353`): a charm absorbs it first (consumed), else an amulet (consumed), else energy drops to a tenth of
  max+shield and poison +0.25.
- Items by monster treasure type t:
  - 1: power booster (mana +ROLL(4C,30C)); druid (experience +ROLL(0, 2000+400C)); holy orb (sin -0.25, min 0).
  - 2: amulet; holy water; hermit (sin x0.75, mana +12C).
  - 3: shield ROLL(7, 30+C/10) (only if better than yours); virgin (accept: flag; refuse: experience +2000C, sin +1);
    healing herb (poison -1).
  - 4 (scroll, asks to read; 1..6 equal): shield for the next fight ((maxenergy + current energy)*5.5 + 50C) then a new
    monster; invisible (speed 1e6) then a new monster; might x10 then a new monster; knowledge (brains +ROLL(2,C), magic
    +ROLL(1,C/2)); pick next monster; cursed.
  - 5: dagger ROLL(C/4+5, C/2+9); armour ROLL(7.5+3C, 2C+160); tablet (brains +4.5C).
  - 6: priest (full energy, sin /2, mana +24C, brains +C); folk-hero (shield +2C, strength +C/2.5+1); axe
    ROLL(2+C/4, C/1.2+10).
  - 7: charm; wizard-sage (brains +C+5, magic +C/3+5, mana +10C); war hammer ROLL(5+C/3, C/1.5+20).
  - 8: healing potion (poison = min(-2, poison-2), i.e. a stored buffer); transporter (go to any coordinates, forced);
    sword ROLL(10+C/1.2, 3C+30).
  - 9: crown (needs level 10..1000, crowns <= 3, else becomes blessing) / blessing (flag, sin /3, full energy, mana
    +100C) / quicksilver ROLL(1, C/5+5), max 99.
  - 10-13: first a 33% special: 10 elven boots (+2 quickness permanently); 11 seeing-stone (if you have none); 12 or 13 a
    ring (only if you have none and are below council tier). 67% (or failed condition) falls through to the type-9 table.
  - Ring roll: 80% regular, 20% bad (R_BAD). Type 12 regular = R_NAZREG duration 35; type 13 regular = R_DLREG, never
    expires. Bad ring duration = 15 + type's ring constant + ROLL(0,5) (`fight.c:1250-1285`).
  - Weapon/armour only replace what you own if the new one is >= (`fight.c:1027`, `1114`, `1123`, and similar).
- Item mechanics elsewhere:
  - Gems: only use is selling at trading posts (1000 each) and paying taxes.
  - Shield raises the energy ceiling (maxenergy+shield: `main.c:465-468`, `misc.c:829`); sword adds to might; quicksilver
    adds to speed.
  - Amulet/charm: curse protection; charm also protects against the throne-holder's transport (`interplayer.c:412-415`)
    and with a blessing overpowers SM_DARKLORD; blessing also protects against the throne-holder's curse
    (`interplayer.c:428-431`) and grants first strike.
  - Holy water: kills faeries when they try to hit. Virgin: subdues the unicorn or pays experience.
  - Poison: lowers might (2.2) and drains energy on most turns (2.6). Blindness: names hidden, no players list.
  - Rings (`misc.c:825-850`, `misc.c:603-649`): while any ring is held, energy is always full. R_NAZREG removed when
    duration <= 0. R_BAD becomes R_SPOILED when duration <= 0 with new duration ROLL(10,25); R_SPOILED at duration <= 0
    kills you. Duration only drops when you press "use ring" in a fight, so unused rings never expire. A spoiled ring
    replaces your commands with a random pick of keys 0..4 (`io.c:89-97`). Rings are removed on reaching council
    (`misc.c:55-57`) and cannot be picked up at council (`fight.c:1241`). Rings do not apply in player battles (man page).
  - A good ring (R_NAZREG or R_DLREG) in use at death saves you (see 2.9).

#### 2.6 Random events (`neatstuff`, `main.c:788-887`) each turn of the main loop

Roll 0..99, each number 1%:

| Roll                                                                                                                   | Event                                                        | Effect                                                                                                                                                                                                                                                                                                                       | Ref              |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1, 2                                                                                                                   | Medic (only if poison > 0)                                   | Player types an offer. Offer < 0 or > gold: poison +1 (angered). Otherwise acceptance test: refused when r/2 > (offer+1)/max(gold,1), i.e. accepted with probability min(1, 2(offer+1)/gold); offering half your gold or more always works. On acceptance: poison -1 (min 0) and the offer is paid. A refusal costs nothing. | `main.c:794-813` |
| 3                                                                                                                      | an event that rewards experience for an assault; never ships |                                                                                                                                                                                                                                                                                                                              | `main.c:816-820` |
| 4                                                                                                                      | Found gold                                                   | ROLL(10,75) = 10..84 gold; optional pickup, taxed 7%                                                                                                                                                                                                                                                                         | `main.c:822-829` |
| 5                                                                                                                      | Holy orb                                                     | only if sin > 1: sin -0.25                                                                                                                                                                                                                                                                                                   | `main.c:831-836` |
| 6                                                                                                                      | Plague                                                       | only if poison < 1: poison +1                                                                                                                                                                                                                                                                                                | `main.c:838-843` |
| 7                                                                                                                      | Holy water                                                   | +1                                                                                                                                                                                                                                                                                                                           | `main.c:845-848` |
| 8                                                                                                                      | Guru                                                         | if r*sin > 1 he turns away (impossible while sin <= 1); else cures all poison if poisoned, else mana +50 and shield +2                                                                                                                                                                                                       | `main.c:850-863` |
| 9                                                                                                                      | Amulet                                                       | +1                                                                                                                                                                                                                                                                                                                           | `main.c:865-868` |
| 10                                                                                                                     | Sight returns                                                | only if blind                                                                                                                                                                                                                                                                                                                | `main.c:870-875` |
| 0, 11..99                                                                                                              | Poison tick                                                  | if poison > 0: energy -= poison*weakness*maxenergy/600, only while energy > maxenergy/10 and the loss + 5 < energy (poison cannot kill)                                                                                                                                                                                      | `main.c:877-885` |
| Events also fire after non-time commands such as listing players (the loop reruns); and when `Changed` is set the loop |
| `continue`s once, which rolls a second event (`main.c:243-249`).                                                       |

#### 2.7 Trading posts

- Location: any (x,y) with |x| = |y| = 100*n^2, n >= 1, in all four quadrants, and not cloaked
  (`main.c:207-221`). Examples: (100,100) circle 2; (400,400) circle 5; (900,900) circle 11; (1600,1600) circle 19;
  (2500,2500) circle 29; (3600,3600) circle 41. Man page: n up to 1000.
- Size = min(7, floor(sqrt(|x|/100)) + 1) menu items (`misc.c:163-164`), so n=1 sells 2 items, n=6 and beyond 7.
- Stock and prices (`phantglobs.c:95-103`, `misc.c:166-178`): 1 mana at 1 gold each; 2 shield at 5 per +1 (buying N sets
  your shield to N, price 5N, no better = refused); 3 book at 200; 4 sword at 500 per +1 (sets to N); 5 charm at 1000;
  6 quicksilver at 2500 per +1 (sets to N); 7 blessing at 1000*(level+5), once.
- Books: each adds floor(count)*ROLL(20,8) brains (20..27 per book) unless count != 1 and r*count > level/10, which
  divides brains by 5 ("blew your mind"). A single book is always safe (`misc.c:267-273`).
- Sell gems: 1000 gold each (`misc.c:364-375`).
- Cheating (`cheat` counter): an offer above what you can pay or negative increments it; a successful purchase or sale
  resets it. First time: a warning. Second consecutive time: the merchant is a strong caster, you are teleported far
  (A_FAR), energy halved, sin +1, and you leave (`misc.c:378-390`).
- Dishonest merchant: 2% of every purchase (man page says 5%), checked after your gold has been deducted: you get
  nothing, your position shrinks by 10% toward the origin, and you leave (`misc.c:224-228`, `misc.c:391-398`).
- Leaving ('L'): nudged a few steps away (`misc.c:199-202`). Entering sets status TRADING.

#### 2.8 Kings, council, top title, taxes

- Everyone, always, pays 7% of the value (gold + 1000*gems) of coins gained from treasure, found gold and player
  loot (`phantdefs.h:141`, `misc.c:1026-1073`). If gold is short, enough gems are sold to cover it. The tax is added to
  a shared double in the gold file whether or not there is a king.
- King (`interplayer.c:672-735`, only at (0,0), key 0; kings use no mana and age nothing):
  1. transport target far (A_FAR); a charm cancels it (`interplayer.c:410-419`).
  2. curse: a blessing cancels it; else poison +2, energy set to 10, max energy x0.95, cloak removed
     (`interplayer.c:426-438`).
  3. energy void at chosen coordinates; at most 20 active at once beyond the grail slot (`interplayer.c:689-703`,
     `allocvoid` `interplayer.c:877-889`): REAL limit. Hitting a void (cloaked players are hit too): mana /3, energy /2, gold
     /1.25 and you are nudged away; the void then vanishes (`interplayer.c:364-373`, `402-408`). All voids are erased
     when a new king takes over, the grail stays (`interplayer.c:647-652`).
  4. bestow gold on another player: paid from the king's own gold (`interplayer.c:705-716`, `843-844`).
  5. collect taxes: reads the shared counter, zeroes it, adds the whole amount to the king's gold, tax-free
     (`interplayer.c:718-731`).
     Each target can have only one pending decree (`interplayer.c:834-837`). Decree to self is refused.
- Council and above ("intervene", key 8, `interplayer.c:737-815`): each use costs 1000 mana up front, even if the
  action is then abandoned (`interplayer.c:754-758`). Options: 1 heal (target gets full energy and poison -0.25 which can
  go negative, `interplayer.c:467-471`); 2 seek the grail (needs the seeing-stone item; reports distance with +-10% error:
  actual distance plus ROLL(-d/10, d/5)) (`interplayer.c:766-778`). Top tier only: 3 throw a monster at someone (index
  0..99, `interplayer.c:780-786`, `446-450`); 4 relocate someone only outward (new circle must not be smaller than their
  current one) (`interplayer.c:788-794`, `838-841`); 5 bless (+5% max energy, full energy, +500 mana, +0.5 strength,
  brains, magic; poison capped at 0.5) (`interplayer.c:452-460`). Heal, throw, relocate and bless each age the user by
  500 (`interplayer.c:845-847`). The wizard also gets vaporize (not shipping).
- Top tier is "in the other realm": excluded from fights, players list, and not seen in the title listing as a
  roamer (`interplayer.c:36-37`, `555-580`, `misc.c:81-82`).

#### 2.9 Death (`misc.c:580-682`)

Order of checks (first match):

1. Cause "unclean exit" (arrived with status not OFF): no saves apply (`misc.c:598`, `main.c:754-773`).
2. Level above 9999 (old age): retire, no saves.
3. Lives > 0 (council 3, top 5): one life lost, energy back to max energy, fight resumes (`misc.c:603-610`).
4. Top tier with no lives: demoted to council, brains = level/25, max energy /5, sword and quicksilver 0
   (`misc.c:612-620`). Not dead.
5. A good ring (R_NAZREG or R_DLREG) in use: saved; ring gone; energy = max energy/12 + 1; one crown lost if any
   (`misc.c:622-633`).
6. Otherwise the character is deleted. If a bad or spoiled ring is held, monster slot 13 is first renamed after the
   player and saved permanently into the monster file (`misc.c:635-649`). Slot 13 is the strongest water monster; the
   comment names the insulting-name monster at index 14, an off-by-one.
7. Death writes the scoreboard (best level per login) (`gamesupport.c:514-551`), a "last to die" line
   (`misc.c:654-658`), and a one-line message to all players (`misc.c:661-663`).
   Causes seen: monster name, player-battle ("interterminal battle"), cursed ring, vaporise, "bailing out" (quitting
   mid-fight, `io.c:126-133`), unclean exit, old age.

#### 2.10 Player versus player (`interplayer.c:48-353`)

- Initiative: higher speed acts first; ties go to higher level; if both equal nothing happens. If level gap > 20 and the
  lower side is under half the higher side's level, the weaker one's speed is doubled (man page wrongly says the stronger
  is handicapped) (`interplayer.c:78-85`, `120-136`).
- Each side has a shield counter equal to its energy at start. Actions (`interplayer.c:278-353`): fight (damage
  ROLL(2, might), sin +0.5 each time), run (75% works), power blast (spend min(mana, 5*level); damage x
  ((r+0.5)*magic*0.2 + 2)), luckout (once; 10% wins at once).
- Damage is summed in the attacker's tally; the defender sees hit counts. Control passes when
  r1*mySpeed < r2*foeSpeed (`interplayer.c:343-351`). A silent opponent times out after 20 seconds, or 30 seconds before the
  fight starts (`interplayer.c:96-108`, `153-179`).
- Winner takes: all the loser's experience, crowns (only if winner level < 1000, no cap), amulets, charms, gold and
  gems (taxed), better sword, shield and quicksilver, and may rescue a virgin (accept the flag, or refuse for +8000
  experience and sin +1) (`interplayer.c:231-253`).
- Both sides are moved a few steps away at the end (`interplayer.c:263`).

#### 2.11 Quitting kills (io.c)

- Status is saved as PLAYING while you play; only a proper quit writes OFF (`main.c:170`, `misc.c:564-577`). Logging in
  with a non-OFF status offers: quit (marks hung-up, but the same offer returns next time) or continue, which kills the
  character ("unclean exit") (`main.c:754-773`).
- Interrupt key during a fight: warns that quitting kills; yes = death by "bailing out" (`io.c:126-133`). Outside fights it
  offers a normal quit (`io.c:134-140`). Window closure in the original is simply an unclean exit.
- For a browser game: closing the tab mid-fight leaving no trace could be mapped to "bailing out".

### 3. Suspected quirks: verdicts

- Bonnacon "fart and scamper off": CONFIRMED and mild: on its 20% special it halves your current energy (not
  max) and leaves with no experience or treasure (`fight.c:493-498`). A "bored with battle" gag.
- Medic random acceptance: CONFIRMED: acceptance probability = min(1, 2*(offer+1)/gold); half your gold guarantees it;
  refusal is free; only one poison is removed per success (`main.c:805-812`).
- Crowns carried: finding stops at 4 held (`fight.c:1306`), but player-battle loot is uncapped
  (`interplayer.c:236`); SM_CERBERUS zeroes them; death by ring save and dethroned king each lose one. Becoming
  king does NOT consume a crown.
- Energy void limit: REAL, 20 voids at once (slot 0 reserved for the grail) (`interplayer.c:690`).
- Poison-reducing special: CONFIRMED, SM_SHELOB subtracts 1 (`fight.c:484`). The man page says "equivalent of one
  poison" (`phantasia.6:569`), so the intent was to add, and the code subtracts.
- Floating-point workarounds: CONFIRMED: `+0.1` on gold, gems, mana (`misc.c:817-823`); 15-bit random (`misc.c:1018-1021`);
  `m_speed += Circle*1e-9` (`fight.c:891`, purpose unclear); healing code `floor` calls everywhere.
- Level formula discontinuity at 1.1e7 experience (level 93 to 82) (`misc.c:698-701`).
- Council teleport limit not waived (`main.c:560`) despite comment.
- Unused SC_EXVALAR tier (see section 0).
- Scroll "shield" uses current energy instead of shield in the formula (`fight.c:1065`).
- Grail test failure resets the council member to level 0 with stats of 1 (`interplayer.c:496-508`): a harsh reset, not a death.
- Index 33 endless flock (see 2.4).
- Marsh can roll index 14 (the insulting-name monster), so 15 monsters, not 14 (`fight.c:165`).
- Death rename uses slot 13, not 14 (see 2.9).
- Mimic comment typo at `fight.c:91` (it is the shrieker being tested).
- `distance()` argument order is (x1,x2,y1,y2) and callers pass it consistently (`misc.c:956-965`, `main.c:493`); no bug, but
  confusing for a port.
- A cursed treasure at type 9 can never be avoided on the 8% roll; scrolls curse separately at 1/6 once read.
- A new king keeps the status even after the crown is cashed in at level 1000 (nothing removes the title) but no one
  else may enter the throne while the king is playing (`interplayer.c:617-623`).
- The throne arrival check happens before the throne-room is shown but after the player-battle check (`main.c:222`,
  `258`): another crown holder arriving at (0,0) can be attacked by the king before being turned away.
- Heal spell can push poison negative; plague only fires while poison < 1, so negative poison is a buffer
  (`interplayer.c:469`, `main.c:839`).
- Doc vs code: man page "30 mana per 75" teleport vs code 20*(d/75+1); man page magic bolt "at least 10 per mana" vs
  15; lamprey 1/2 vs 0.25; merchants 5% vs 2%; point of no return 1.2e6 vs 1.1e6; transport 60% vs 30%; gold carried
  "1000 + 200 per level" vs per-type constants; gems "type 7 or higher" vs >7.

### Appendix: monster numbers (names withheld)

Columns: index | strength | brains | speed | energy | experience | treasure type | special type | flock %.
Special type values are the SM_* constants (`phantdefs.h:77-102`): 0 NONE, 1 UNICORN, 2 MODNAR, 3 MIMIC, 4 DARKLORD,
5 LEANAN, 6 SARUMAN, 7 THAUMATURG, 8 BALROG, 9 VORTEX, 10 NAZGUL, 11 TIAMAT, 12 KOBOLD, 13 SHELOB, 14 FAERIES,
15 LAMPREY, 16 SHRIEKER, 17 BONNACON, 18 SMEAGOL, 19 SUCCUBUS, 20 CERBERUS, 21 UNGOLIANT, 22 JABBERWOCK,
23 MORGOTH (runtime only), 24 TROLL, 25 WRAITH.

```
idx | str  | brn  | sp |  en   |  exp  | tr | sm | flk
 0 |   12 |   14 | 16 |    24 |    59 |  0 |  0 |  62
 1 |    4 |   19 | 29 |    30 |    66 |  0 |  0 |  73
 2 |   13 |   30 | 15 |    46 |   127 |  1 |  0 |   3
 3 |   28 |   21 | 18 |    63 |   226 |  2 |  0 |   0
 4 |   21 |   62 | 27 |    58 |   378 |  2 |  0 |  11
 5 |   22 |   58 | 28 |   108 |   604 |  3 |  0 |   6
 6 |   21 |  106 | 25 |   127 |  1002 |  3 |  0 |   0
 7 |   18 |  116 | 22 |   108 |   809 |  3 |  0 |   0
 8 |   24 |  115 | 23 |   109 |   808 |  4 |  0 |   0
 9 |   22 |  128 | 31 |    89 |   915 |  4 |  0 |  24
10 |   14 |   67 | 33 |   156 |  1562 |  4 | 15 |  37
11 |   26 |   36 | 26 |   206 |  2006 |  5 |  0 |  20
12 |   61 |   25 | 24 |   223 |  4025 |  5 |  0 |   0
13 |  114 |  104 | 19 |   898 | 10041 |  7 |  0 |   2
14 |   13 |   14 | 16 |    28 |    49 |  0 |  0 |   0
15 |    1 |    5 | 45 |   100 |    57 |  0 |  0 |  26
16 |   11 |   29 | 23 |    26 |    64 |  0 |  0 |  32
17 |   10 |   18 | 25 |    25 |    79 |  0 |  0 |  10
18 |   12 |   27 | 20 |    30 |    81 |  0 | 14 |   5
19 |   22 |   30 | 14 |    40 |    92 |  0 |  0 |   1
20 |    3 |    8 | 18 |    15 |    33 |  0 |  0 |  61
21 |    2 |   11 | 21 |    26 |    44 |  0 |  0 |  48
22 |   18 |   22 | 17 |    35 |   107 |  0 | 14 |   1
23 |   15 |   23 | 20 |    40 |   101 |  7 |  2 |  12
24 |    7 |   45 | 26 |    23 |   111 |  0 |  0 |  21
25 |    9 |   37 | 25 |    31 |   132 |  1 |  0 |  43
26 |   11 |   55 | 29 |    47 |   213 |  1 |  3 |   2
27 |   13 |   10 | 14 |    21 |   121 |  1 | 12 |  68
28 |    6 |   11 | 28 |    28 |   124 |  1 |  0 |  57
29 |   14 |   37 | 21 |    32 |    93 |  1 |  0 |   6
30 |   20 |   25 | 15 |    40 |   166 |  1 |  0 |  61
31 |   23 |   28 | 19 |    57 |   189 |  1 |  0 |  57
32 |    9 |   40 | 15 |    45 |   139 |  1 | 14 |  10
33 |    3 |    1 | 10 |    10 |    28 |  0 |  0 | 100
34 |   25 |   13 | 16 |    26 |   141 |  1 |  0 |  92
35 |   12 |   16 | 13 |    28 |   104 |  2 | 14 |   2
36 |   19 |   15 | 16 |    35 |   157 |  2 | 14 |  15
37 |    2 |   62 | 27 |     9 |   213 |  2 | 16 |   0
38 |   12 |   20 | 20 |    65 |   142 |  2 |  0 |  42
39 |   15 |   17 | 23 |    51 |   136 |  2 |  0 |  36
40 |   20 |   10 | 17 |    45 |   152 |  2 |  0 |  88
41 |    2 |    6 | 35 |    25 |   153 |  2 |  0 |  95
42 |    5 |   11 | 31 |    31 |    82 |  2 |  0 |  81
43 |   30 |   19 |  8 |    75 |   175 |  3 | 14 |  22
44 |   35 |   20 | 15 |    72 |   246 |  3 |  0 |  18
45 |   27 |   57 | 27 |    57 |   627 |  3 |  1 |   0
46 |   16 |    6 | 21 |    65 |   222 |  3 |  0 |  42
47 |   42 |   14 | 16 |   115 |   409 |  3 |  0 |  19
48 |   62 |   12 | 11 |    76 |   563 |  3 |  0 |   3
49 |   14 |   27 | 33 |    99 |   599 |  3 |  0 |  27
50 |   23 |   47 | 26 |    62 |   426 |  3 |  0 |  12
51 |   21 |   17 | 19 |    55 |   387 |  3 | 14 |   1
52 |   35 |   16 | 18 |   100 |   623 |  4 |  0 |  22
53 |   37 |   52 | 15 |    65 |   786 |  4 |  0 |   2
54 |  100 |   25 |  7 |   264 |  1257 |  4 |  0 |  13
55 |   45 |   23 | 12 |   114 |  1191 |  4 |  0 |   0
56 |   13 |   40 | 25 |    61 |   800 |  4 |  0 |   8
57 |   39 |   28 | 24 |   206 |  1438 |  4 |  0 |  38
58 |   75 |   12 | 20 |   185 |  1013 |  4 | 24 |  29
59 |   89 |   26 |  9 |   255 |  1661 |  4 | 17 |  14
60 |   22 |   21 | 29 |   200 |  1753 |  5 |  0 |   7
61 |    8 |   49 | 37 |   172 |  1929 |  5 |  0 |  20
62 |   27 |   73 | 20 |    65 |  1888 |  5 |  0 |   4
63 |   23 |    2 | 10 |   199 |   263 |  5 |  0 |  18
64 |   26 |   32 | 24 |    98 |  1300 |  5 |  0 |   2
65 |   41 |   33 | 27 |   373 |  2487 |  5 | 18 |   0
66 |   52 |  102 | 22 |   200 |  3112 |  5 | 25 |  13
67 |  143 |   19 | 26 |   525 |  4752 |  6 |  0 |   3
68 |   42 |   63 | 21 |   300 |  4125 |  5 |  0 |  12
69 |  101 |   30 | 31 |   500 |  6992 |  6 |  9 |   4
70 |  147 |   64 | 28 |   628 |  5003 |  7 | 13 |   0
71 |   35 |  200 | 23 |   400 |  7628 |  6 |  7 |   0
72 |  251 |   76 | 26 |  1022 |  9877 |  7 |  0 |   0
73 |  301 |  102 | 24 |  1222 | 10888 |  7 |  0 |   0
74 |  342 |  141 | 23 |  1299 | 11649 |  8 |  0 |   0
75 |  406 |  208 | 20 |  1790 | 11999 |  8 |  0 |   0
76 |  506 |  381 | 29 |  2000 | 13001 |  9 | 11 |   0
77 |  105 |   98 | 22 |   450 |  7981 |  6 |  0 |   3
78 |  103 |   49 | 24 |   263 |  7582 |  6 |  0 |   2
79 |  182 |   38 | 17 |   809 |  7777 |  6 |  0 |   3
80 |  201 |   45 | 19 |   813 |  8888 |  7 |  0 |   1
81 |  205 |   46 | 18 |   585 |  8333 |  6 |  0 |   2
82 |  173 |  109 | 28 |   947 | 12006 |  7 |  0 |   0
83 |  222 |   36 | 12 |  1000 |  9119 |  7 |  0 |   0
84 |   55 |  373 | 17 |  1500 | 17101 | 11 |  6 |   0
85 |  500 |  100 | 25 |   705 |  8103 |  7 |  8 |   0
86 |  201 |   87 | 14 |  1500 | 10010 |  8 |  0 |   0
87 |  302 | 1483 | 12 |  1625 | 11011 |  8 |  0 |   0
88 |  256 |   43 | 19 |  1750 | 12012 |  8 |  0 |   0
89 |  403 |  154 | 10 |  1875 | 13013 |  8 |  0 |   0
90 |  197 |  262 | 23 |  2000 | 14014 |  8 |  0 |   0
91 |  250 |  251 | 26 |  1011 |  9988 | 12 | 10 |   9
92 |  186 | 1049 | 27 |  2007 | 19984 |  9 | 19 |   0
93 |  143 |   50 | 35 |  1965 | 23456 |  9 |  0 |   0
94 |  300 |   75 | 20 |  2185 | 11111 |  8 |  0 |   0
95 |  236 |   96 | 29 |  2600 | 25862 |  9 | 20 |   0
96 |  185 |  136 | 25 |  2265 | 23256 |  9 | 22 |   0
97 |  399 | 2398 | 37 |  2784 | 27849 | 10 | 21 |   0
98 |  486 | 5432 | 46 |  3000 | 30004 |  9 |  5 |   0
99 | 9999 | 9999 | 31 | 19999 | 30005 | 13 |  4 |   0
```

### 4. Renames needed (internal rename record)

Line numbers for monsters are rows in `monsters.asc` (index = line - 1).

#### 4.1 Tolkien-derived: must rename

- Monsters: 66 Smeagol; 71 Shelob; 73 Smaug; 76 Scatha the Worm; 85 Saruman; 86 A Balrog; 92 A Nazgul; 98 Ungoliant;
  100 The Dark Lord (Sauron's epithet; also used as our top-boss concept).
- Tolkien-flavoured, rename advised: 74 A Cold-drake (term from The Hobbit); 41 A Warg; 43 A Crebain; 35 An Orc;
  67 A Wraith (generic, but ring-wraith flavoured); 45 A Hob-goblin.
- Runtime-only boss: "Morgoth" `fight.c:47`, `fight.c:612`, `fight.c:863` (name written into the monster record), constant
  SM_MORGOTH `phantdefs.h:100`, and the phrase "Bane of the Council and Valar" `fight.c:47`.
- Saruman's helper "Wormtongue" `fight.c:407`; Saruman's seeing-stone `fight.c:1236-1237` (treasure type 11).
- Item: palantir (identifier `p_palantir` `phantstruct.h:59`; texts `fight.c:407`, `fight.c:1237`, `interplayer.c:741-777`,
  `misc.c:440-444`, and in `phantasia.6` throughout).
- Item: "athelas" `fight.c:1045`.
- Titles: "Valar" (`main.c:668`, `misc.c:82`, `misc.c:465`, `fight.c:47`, `interplayer.c:448-460`, constants SC_VALAR/SC_EXVALAR
  `phantdefs.h:73-74`), "Ex-Valar" `misc.c:464`, "Valhala" (`misc.c:82`, a misspelt Norse name; fine but rename for
  consistency), "Council of the Wise" `main.c:680`, `misc.c:463` (plausibly Tolkien's White Council; rename for safety),
  "Wizard" (role name, generic).
- Ring names: R_NAZREG "regular Nazgul ring" `phantdefs.h:9`, R_DLREG "regular Dark Lord ring" `phantdefs.h:10`; the whole
  Nazgul/Dark-Lord ring-of-power structure (recast as our own cursed band).
- Region names, all Middle-earth: `misc.c:75` Anorien, Ithilien, Rohan, Lorien; `misc.c:76` Gondor, Mordor, Dunland,
  Rovanion; `misc.c:77` South Gondor, Khand, Eriador, The Iron Hills; `misc.c:78` Far Harad, Near Harad, The Northern
  Waste, Rhun.
- Other Tolkien-flavoured place names: "Morannon" `misc.c:91`; "The Ashen Mountains" `misc.c:88` (cf. the Ash Mountains of
  Mordor); "The Dead Marshes" `misc.c:97` (Tolkien's own name; generic English, rename for safety).
- Same labels again in `map.c:64-111` (not to be used).
- "Elven boots" `fight.c:1230` (generic). "Halfling" `main.c:335`, `misc.c:459` (Tolkien/D&D-adjacent; generic enough but
  flagged). Elf and Dwarf are generic.
- "Merlyn" `fight.c:1173` (Arthurian, public domain, but a deliberate odd spelling): rename anyway.

#### 4.2 Role-playing-game trademarks and brands (rename advised)

- 31 A Gnoll; 53 An Owlbear; 39 A Carrion Crawler; 38 A Shrieker; 42 A Stirge; 27 A Mimic; 16 Some Green Slime;
  75 A Red Dragon (generic phrase, flagged); 77 Tiamat (myth, but the five-headed form is D&D-coded); 12 A Kopoacinth,
  90 Begion and 68 A Snotgurgle (origin unclear: check before use; the third also sounds crude); 28 A Kobold (folk
  origin, D&D-coded).
- Brand: 55 A Jello Blob (food trademark in the name).

#### 4.3 Public-domain literature and folklore (safe to keep, listed for the record)

- Lewis Carroll: 56 A Jubjub Bird; 78 A Bandersnatch; 97 A Jabberwock (also referenced `fight.c:547-550`); 81 A Gryphon.
- Other folklore and myth: 1 Water Leaper, 3 Urisk, 4 Shellycoat, 5 Naiad, 6 Nixie, 7 Glaistig, 8 Mermaid, 9 Merman,
  10 Siren, 11 Lamprey, 13 Kelpie, 14 Aspidchelone, 17 Pixie, 18 Serpent, 19 Cluricaun, 20 Imp, 23 Fir Darrig, 25 Gnome,
  26 Sprite, 29 Spider, 30 Uldra, 32 Bogie, 33 Fachan, 36 Ghillie Dhu, 37 Bogle, 40 Trow, 44 Killmoulis, 46 Unicorn,
  47 Fenoderee, 48 Ogre, 50 Hydra, 51 Hamadryad, 52 Bwca, 54 Black Annis, 57 Wichtlein, 58 Cocodrill, 59 Troll,
  60 Bonnacon, 61 Gargoyle, 62 Chaladrius, 63 Gwyllion, 64 Cinomulgus, 65 Peridexion, 69 Phooka, 70 Vortex,
  72 Thaumaturgist, 79 Harpy, 80 Tigris, 82 Coblynau, 83 Chimaera, 84 Jack-in-Irons, 87 Argus, 88 Titan, 89 Cacus,
  91 Grendel, 94 Red Cap, 95 Nuckelavee, 96 Cerberus, 99 Leanan-Sidhe. Generic or in-joke: 2 Leech, 21 Centipede,
  22 Beetle, 24 Modnar (a word spelled backwards).
- "Robin Hood" `fight.c:1148` (a traditional hero); "druid", "hermit", "priest" generic. "Holy Grail" (legend).
- "Kennaquahair" `misc.c:94` (a coined word from Scott, public domain).

#### 4.4 Insulting names

- 15 An Idiot; 34 A Moron (the second is also the one that flocks 100% of the time).
- Possibly crude: 68 A Snotgurgle. Mild: 49 A Dodo.
- Comedic bodily gag: SM_BONNACON `fight.c:495` (flatulence text), mild.

#### 4.5 Adult-adjacent or content to rewrite for an all-ages game

- 93 A Succubus (sexual-demon folklore; its special is a safe energy drain `fight.c:516-523`); 99 Leanan-Sidhe (a
  seductive muse; mild).
- The assault-for-experience random event `main.c:816-820`: never ships.
- The "virgin" item and flag: `fight.c:1033-1043`, `fight.c:50-53`, `interplayer.c:243-250`, `p_virgin`
  `phantstruct.h:61`. Rename to a captive or maiden to rescue; keep the mechanics (consumed to subdue the unicorn, or
  refuse the rescue for experience and sin).
- Violent death lines `misc.c:588-593` (bloody wording; replace) and the "killed by" log lines.

#### 4.6 Provenance notes

- `COPYRIGHT` says the subtree is explicitly uncopyrighted and carries only a disclaimer; `main.c:6-7` names the author
  (Edward A. Estes) and the version (3.3.2, 1986). The map program's label carries a "c 1985" mark and credits a second
  person for plotting (`map.c:116-120`), the only copyright mark in the tree.
- No attribution is legally required for the logic; courteous credit is still recommended in CREDITS.md.

## First sagas (simulation)

Prompt: the owner's architect found that the slice hero died at level 1 in the Heartland after three
wins. Target: a new player's median first saga lasts at least 20 minutes, and no more than 5 % end
within 10.

### What was built

- `engine/threat.ts`: `threatOf(hero, monster, circle)` plays 96 real fights (`createFoe`,
  `startFight`, `playCard` with Strike only) from a seed made of the creature, the circle and the hero's
  rounded might, energy, shield and speed, then bands the win share: easy 0.9, even 0.6, hard 0.3,
  deadly below. Cached in a bounded map. About 2 to 3 ms uncached on this laptop. `creatureThreat(state, id)`
  is the same for a creature standing in the current scene.
- `engine/gentle.ts`: while the hero is new, a creature (in a scene or wandering) whose win share is
  below `GENTLE_MIN_WIN` is drawn again, up to eight times, keeping the best. A scene's picks are
  recorded when the visit begins (`state.gentle`, keyed by cell and visit) so `currentScene` never
  changes during a visit. Landmarks are drawn first and are never touched.
- Slip away always works in the Heartland (circles 1 and 2), the mimic included; the card says 100 %.
  The creature that was escaped is added to `state.evaded` and ignored by `walkPlan` for that visit;
  the hero may still `engage` it. Past circle 2 the original's rule is unchanged.
- Save version 2 (migration from 1 adds `evaded: []` and `gentle: {}`).
- `src/sim/`: time model, the newcomer bot, `first-saga.ts`, the CLI and `sim.test.ts`.

```sh
cd games/phantasia
flock /home/agunawijaya/.cache/usr-games-reborn-heavy.lock npx tsx src/sim/run.ts --sagas 300
```

### Numbers (300 sagas each, the same seeds, minutes of estimated play)

| Setting                 | p10  | p25  | median | p75  | ended within 10 min |
| ----------------------- | ---- | ---- | ------ | ---- | ------------------- |
| Before: every lever off | 5.3  | 8.6  | 16.2   | 29.7 | 30.0 %              |
| After: the levers below | 15.5 | 24.6 | 35.5   | 47.3 | 4.7 %               |

Before, the falls were Heartland and Ember Wood creatures at level 0 to 2 (thornback boar, bogie,
brushhowl). After, the falls are spread over circles 4 to 6 at levels 3 to 10, the way the slice should end.

### Levers, and why

The brief allowed the band thresholds, the length of the gentle period and the circles where Slip away is
certain. Moving only those did not reach the target:

- Sure Slip away in the Heartland alone: median 17.7, 26.5 % early (200 sagas). A new hero is often
  felled before the card can be played: a creature that is faster acts three or four times in a row
  from the first moment (the original's turn order), so an escape the player has not reached yet saves
  nobody. The bot also only thinks of it below 35 % energy, 60 % of the time, as specified.
- Redrawing only `deadly` (below 0.3) creatures in the Heartland's first day: no effect. Few creatures
  there are deadly; the ones that end a first saga are `even` or `hard`.
- Band thresholds pushed to easy 0.995, even 0.98, hard 0.95 (so `deadly` is anything under 0.95), first
  day and level 3, sure slip to circle 4: still 10.0 % early, median 23.3. It would also call a
  95 % win "deadly" on the preview, which is not honest.

Three changes made it work, flagged here for the architect because they go past the brief:

1. **The gentle redraw has its own line**, `GENTLE_MIN_WIN = 0.99` (in practice: the creature won no
   simulated fight), instead of the `deadly` band. The bands keep their honest 0.9 / 0.6 / 0.3.
2. **The gentle period reaches every open circle** (`GENTLE_LAST_CIRCLE = 6`), not only the Heartland. Early falls
   happened as often in the first Ember Wood circles, which a new hero reaches within minutes. With
   a 0.9 line, widening the region from circle 2 to 6 moved early falls from 17.5 % to 10 % (200
   sagas); with 0.95 it reached about 5.5 %.
3. **The gentle period lasts through day 1 and until level 6** (`GENTLE_UNTIL`). A day passes in a few
   rests, so day 1 alone covers about three minutes of play; the level is what protects a new hero.
   Levels 4 to 8 all give 4.3 to 5 % early; 6 was chosen for margin over 5 and a median near 35 minutes.

Sure Slip away stays at circles 1 and 2 (circle 4 gave 4.3 % against 4.7 %, not worth leaving the Heartland).

### What is left

About one saga in twenty still ends in the first ten minutes. Those are creatures that won no simulated
fight but still strike first, three or four times in a row, or a flock that follows a win. The rules
are the original's; the only lever left is to show creatures only when the hero has an even larger
margin, which costs variety. Phase B tunes `PACE`, which this pass did not touch.

### The bot

`sim/newcomer.ts` sees only what the interface shows (danger band, card chances, energy, gold). It
engages a creature it sees with 0.85 (easy or even), 0.4 (hard) or 0.1 (deadly); in a fight it tries a
Battle of wits once against a hard or deadly foe (solved 0.75), otherwise strikes, feints 0.15 and casts a
bolt 0.3; it slips away below 35 % energy but thinks of it 60 % of the time; rests below 50 % energy
with 0.7; visits each waymarker, trading post and cart once, buys the best affordable sword or shield, helps
at the cart 0.7; then crosses to a random open neighbour, outward 0.55. Time per action is in
`sim/time-model.ts`. The five non-wildcard classes take turns as the hero.

# Ringward, prompt 23 Phase B step B0: the checkpoint 1 fixes (2026-12-11)

The architect approved the slice and asked for eleven fixes before the living realm
(`prompts/23-phantasia-checkpoint1-feedback.md`). The re-captured frames are in
`docs/review/2026-12-11-phantasia/slice-r2/`, captured by `e2e/review.spec.ts`, which now checks that
the game shows what each frame is named for before it takes the picture.

| #   | Asked                             | Done                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The map frame showed no map       | The map was never broken: a fight on the way to the trading post swallowed the visit (fixed in the slice's last hour), then the script's Escape paused the game, and a paused game refuses the map. The script now asserts each frame's state. The map draws the way walked so far (a dotted trail through every cell seen), names the walked rings and the next one "under cloud" on the map itself, and marks a planned journey's end with a ring of cloud puffs and a label.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2   | The tutorial got stuck            | Each tip waits a set stretch of play (25 to 30 s) and then gives way; the whole tutorial never outlasts 90 s of play, counted on the painting's clock, so a held clock or an open dialog never runs it down. A fight brings the fight tips forward from wherever it is; it bows out the moment a tale ends.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 3   | The coach covered the day clock   | Status, day clock and coach are one column (`.rw-side`), stacked with a gap: they cannot overlap.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 4   | The results card                  | The play interface and the coach are hidden behind it; the painting is veiled and blurred (`--rw-veil`, warm by day, deep blue by night). The hero's portrait is painted by the game's own brush: the camera steps in front of the hero for one frame, head and shoulders in three-quarter view, with the near plane pulled in so a wall between painter and sitter is left out. The class badge sits under the oval.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 5   | "You You You You You You"         | The strip is worked out from every turn already rolled and always ends on the foe, by name ("then the bogle"), folding long runs into "…"; the label counts the moves ("3 moves before the bogle acts", "at least 9 moves…", "acts only when struck", using the engine's own `actsOnlyWhenHit`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 6   | Raw experience numbers            | A win floats "+12 % toward level 2" or "Halfway to level 2" over the hero; a thread of gold under the name shows the way to the next level. The engine's win caption no longer carries the number (the amount stays in the happening); the character sheet keeps the raw figure and the percentage.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 7   | "level 0"                         | "Novice" until the first level; the level badge appears from level 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 8   | The Heartland looked thin         | The meadow now has a country round it (`world/countryside.ts`): rolling farmed hills rising beyond the meadow, a quilt of fields (pasture, hay, young wheat in drills, fresh furrows, a yellow field in flower) bound by hedgerows, hedgerow oaks and copses, and one or two farmsteads (`world/farmstead.ts`: limewashed house under an old dark thatch with a chimney, a timber barn under clay tiles, a haystack, a yard wall; the windows glow at night). Most seeded meadows have a low rise instead of the full ridge so the country shows. The meadow's own edges are dry-stone walls with stones set on edge along the top and hawthorn hedges with may blossom (`world/boundaries.ts`), just beyond where the hero walks, with a gap where a path goes through; the northern line is only ever a wall, so it never hides the view. A small flock wheels overhead by day (`world/birds.ts`; none with reduced motion). Wild flowers grow in tighter clumps of five kinds (buttercup, ox-eye, clover, poppy, cornflower). The grass: lighter roots, blades that run blue, yellow or last year's straw, blades shortened close to the lens so the foreground reads as turf, and trodden flat underfoot so the hero's feet always show. The light Heartland's haze is thinner (fog 0.0048), so the fields keep their colours. |
| 9   | The trading post's roof           | A carved shingle roof: round-butted shingles in staggered rows, each row lifted at its butt so it throws a clean line on the row below, one weathered tone with only a breath of difference between shingles, a ridge board with a carved curl at each end and scalloped bargeboards. The keeper stands at the counter, the awning is higher and sags less, the dialog camera sits near eye height, and the hero stands at the counter's end, clear of the line to the keeper's face. Folk at a stall or a cart look up at a hero who comes close.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 10  | Flat faces on the new-hero screen | The same faces as the approved sheet were simply too small (about 35 px) and turned away from the light. The chosen hero is now framed knees up, scaled to the class's height (about 150 px for the face), and turns between the viewer and the sun, never away from it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 11  | First sagas ended too soon        | See "First sagas (simulation)" above, built by a Sonnet engineer to my brief. The path preview names the creature that will notice the hero and how it measures up ("A ghillie dhu will notice you · far too strong for you"); the bands are the engine's honest estimate from real fights.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

The replay hash changed twice in B0, both times knowingly: once for the gentle start (save version 2), once
because a win's words no longer carry the raw experience and a fall reads "an imp".

Open for the owner from B0: the gentle start reaches further than the brief (every open circle, until level 6,
see the simulation section). A **Gentle start** setting (on by default) would let a player who wants the
original's full danger from the first step turn it off.

# Ringward, prompt 23 Phase B: the open realm, items and events

The engine side of the open realm (`src/engine/`, pure). Save version 5.

## Far travel, in our words

- **Legs.** A journey is made of legs. A leg is `max(50, 1 + 1.5 × level)` plane units: the original's
  move length, never shorter than one 50-unit cell. Each leg costs one cell's walking time at the hero's
  level, so a level-1000 hero crosses thirty cells in the hours a beginner needs for one.
- **One stop at most.** Chance of a stop is `1 − 0.8^min(legs, 5)`: 20 % for one leg, 36 % for two,
  about 67 % from five on, never more. If the stop happens, the leg is drawn uniformly from all legs, the
  hero stands at that leg's point and a wandering creature meets them there. Nothing else interrupts a
  journey, and after a stop the person plans again. Both draws are always made, so the stream does not
  depend on how the dice fell.
- **The map's words.** `journeyRisk(state, toCell)` (in `saga.ts`) gives `{ distance, legUnits, legs, hours,
interruptChance }`. A cloaked hero with the mana for every leg shows a chance of 0.
- **Beyond.** From the point of no return (either coordinate at 1.1e6) a normal move that would bring
  both coordinates under it keeps the old value on the axis that was past it (`pinBeyond` in `world.ts`).
  Walks, crossings, dashes, shoves, journeys and teleports are normal; a transporter and a turned-away
  Grail touch are forced. A crossing that would go nowhere is refused: "The mist pushes you back."
- **Fog and visits.** Only the cell where a journey ends (or stops) is entered, so a trip over thousands
  of cells does not write thousands of visits. `state.seen` still gains the arrival cell.
- **Beyond's ring.** `ringOf` now says `last-mile` for the corners of the plane that are far by distance
  but short of the point of no return, as the original's flag is a square, not a circle.

## The cloak, the teleport and the hermit

- **Cloak** needs level 7 and magic 20 and 35 mana; the upkeep is 3 mana at the end of every move
  (walk, crossing, rest, and each leg of a journey). It drops when mana is 3 or less, when the hero
  seeks a fight or engages a creature, or at the player's word. While it holds: nothing notices the hero,
  no wandering creature comes, rest gives no mana, no trading post, no Grail, no ambush, no duel.
- **Teleport** needs level 12 and magic 40, costs `ceil((distance / 75 + 1) × 20)` mana, reaches
  `(level + magic) × 20` units (the Throne Hill waives the reach) and takes no time. A transporter from
  a find (`state.transporter`) makes one teleport free and forced.
- **Hermit's huts.** `hermitCell(seed, ring)` puts one hut in each ring, in a cell drawn from the saga's
  seed within the first 60 circles of the ring (the Beyond hut stands a few cells past the rim), never on
  the Throne Hill or a trading post. `hermitCells(seed)` lists them for a map. A visit is once a day per hut
  (`state.hutDays`).

## Rings

- "Put on the ring" is in the Spell hand (`SpellOption.id` is now `'ring'` too, `Action.card.spell` takes
  it). It takes the turn, adds the hero's might to every strike and feint for the rest of the fight, and
  costs a fading or bad ring one from its duration (never an unfading one).
- A ring held (any kind but spoiled) keeps energy full at the start of every round in a creature fight.
  Duels use no rings.
- A good ring in use saves the hero from a fall once: the ring is spent, a twelfth of their max energy
  returns, a crown is lost if they carry any. A bad ring never saves.
- When a fading ring's duration is spent it fades at the fight's end, and a bad one turns spoiled (the log
  says it "turns on you"). A spoiled ring saps a tenth of max energy with every settled move, never the
  last point, for 10 to 34 moves.
- The saga settles the hero's numbers after every exploring move now, not only after an event, so a ring's
  full-energy rule and the spoiled drain run every step as the original's `adjuststats` does.

## Events (the original's `neatstuff`, reworked)

One roll per move, 0 to 99. The road is quiet most of the time. Words are ours.

| Roll          | Event                | Effect                                                                                    |
| ------------- | -------------------- | ----------------------------------------------------------------------------------------- |
| 1, 2          | A healer             | Only when venomed. Names a clear price (a quarter of the purse); cures a measure.         |
| 3             | A moral choice       | One of seven (below). The Wisp's jar only if the hero has no Wisp.                        |
| 4             | Found gold           | 10 to 84 coins, taxed 7 %.                                                                |
| 5             | A Dawn Stone         | Only when Shadow is above 1: Shadow down a quarter.                                       |
| 6             | A fever              | Only when not venomed: venom up one.                                                      |
| 7             | Spring water         | One flask: faeries will not come near it.                                                 |
| 8             | A hermit on the road | Turned away when `random × Shadow > 1`; otherwise venom cured, or mana +50 and shield +2. |
| 9             | An amulet            | One more.                                                                                 |
| 10            | Sight returns        | Only when blind.                                                                          |
| 0 and 11 – 99 | The venom ache       | When venomed: a little energy, never the last tenth, never a fall.                        |

The moral choices (`events.ts`): the cart, a dropped purse, a lost lamb, a shrine's offering bowl (a coin
and an hour), a toll box at a broken bridge (three hours of mending), a pedlar asleep by his pack (the
taking is an amulet), and the lantern-seller's jar (`60 + 5 × circle` gold frees the Wisp). A kind choice
adds one to `stats.helped`; a taking pays and adds Shadow (a quarter or a half); walking on is always free.

# Ringward, prompt 23 Phase B: balance (simulation)

Run it: `flock /home/agunawijaya/.cache/usr-games-reborn-heavy.lock npx tsx src/sim/run.ts --long --sagas 24 --hours 40`
(about ten minutes). The regression tests are `src/sim/balance.test.ts` (12 sagas of 4 hours, about a minute;
the Circle check is `BALANCE_LONG=1`, 24 sagas of 40 hours).

## The bot and the time model

`sim/steady.ts` is an experienced but human player. It sees only what the screen shows and drives the engine
through `perform`. It hunts: engages creatures whose danger band is nearly certain (and fair ones now and then
when fresh), calls a wanderer when its circle has been gentle, rests below 90 % energy, counts blows and slips
away when the fight would cost more than it has (only when the escape works at least 45 % of the time), buys
sword, shield, amulets and books, sells gems (a gem is 1000 gold), moves a circle out after ten easy creatures
in a row and back after a hard one, never beyond about 0.13 circles per level. With a crown it travels to the
Throne Hill, collects taxes every four days and gives a little to rivals it knows. As a sage it buys a Farglass,
reads the Grail once at home, sizes the journey by cloak legs (3 mana each) against the most mana it can hold, and
then walks cloaked in hops, locating the Grail from its nearest readings (each is off by a tenth of its own
distance). It touches the Grail when its Shadow is low. Imperfect on purpose: skips rests, misreads puzzles,
sometimes leaves a shop early.

Time model (`time-model.ts`): seconds per action as for the newcomer (card 6 s, foe action 4 s, cross 20 s,
rest 6 s, trading post 40 s, journey 15 s plus 4 per leg), plus 5 s to call a wanderer. A steady player is
assumed to take 0.8 of those seconds (`EXPERIENCED_SHARE`). No breaks, no reading time beyond that.

## What the engine was missing

Two things made the targets unreachable by tuning numbers alone, and were fixed:

1. **Rivals never took treasure.** `awardTreasure` offered them a pile or find after every win and nothing
   answered, so rivals earned no gold, no sword and no crown. `takeSpoils` (in `rivals/tick.ts`) now answers yes
   to everything but scrolls and transporters.
2. **A crown could not be found where anyone plays.** The original's crowns drop only from the six creatures
   with treasure type 9 or more, which live past circle 15. Rivals stay within circle 6 and a hero is not there
   for many hours. `TITLES.crownChance` is one extra roll per haul (inside the original's level window, 10 to 1000,
   and its limit of four held), taken after the offer is built so the offer's own dice do not move.

## Levers and values

| Lever | Before | After | Why |
| ----- | ------ | ----- | --- |
| `PACE.experience` | 2.5 | 2.5 | Level 10 (first crown) after about an hour, level 40 after about nine. |
| `TITLES.circleLevel` | 3000 | 40 | The Circle after about nine hours of steady play. |
| `TITLES.crownChance` | none (type 9+ only) | 0.1 per haul | Hero ruler after about two hours; rivals find crowns from week one. |
| Rival start experience | Ember Wood 2.5k to 5.5k, Heartland 0 | Ember Wood 130k to 250k, Heartland 40k to 100k | Crowns need level 10 and the throne must be busy in week one. |
| `TAKE_THRONE_URGENCY` | 3 | 6 | A crown holder sets out for the hill at once. |
| `COMFORT_*` | unchanged | unchanged | Rivals neither tower over nor lag a steady hero (levels 15 to 20 at day 28, hero about 25). |

Rival ambition and personalities are unchanged. The determinism hashes were updated knowingly (rival start
numbers and the new roll); no combat rule moved. Tests that depended on the old rival roster were adjusted
(`roster.test.ts`, `hall.test.ts`, `rival-saga.test.ts`, `titles.test.ts`).

## Numbers (24 sagas of up to 40 hours, class rotates; medians among those who got there)

| Target | Before | After |
| ------ | ------ | ----- |
| Ruler (2 to 4 h) | 0 of 16 in 10 h | 19 of 24; p25 1.5, median 2.0, p75 2.4 h; level 11; purse 141 gold |
| Circle of Sages (8 to 12 h) | never (level 3000) | 17 of 24; p25 8.0, median 8.8, p75 10.4 h; level 40; purse 564 gold |
| Lightbearer (20 to 30 h) | never | 0 of 24 (see below) |
| Throne changes per in-game week, days 1 to 28 | 0 (nobody could find a crown) | median 2.8 (19 sagas that lived the 28 days) |
| First saga (newcomer, unchanged levers) | median 35.5 min, 4.7 % early | passes `sim.test.ts` |

Economy: median 115 purchases and 42 000 gold spent over a saga, the purse stays under about 6000 gold between
trips (20 000 is the test's ceiling) and the longest stretch without buying is a median 138 minutes. The long
stretches are early: before level 10 a hero has under 150 gold and nothing worth a trip; gems (1000 each) are what
pay for swords and the Farglass afterwards. A purse of 4000 for the Farglass is reached about an hour after the
Circle.

Deaths: 20 of 24 fell by 40 hours: 8 before level 10 (circles 1 to 7, the original's lethal first hours), 12 as sages
(8 of those at circles 6 to 11 while hunting for the Farglass money, 4 on the Grail trek).

## What is left

- **Lightbearer is not reached.** Four things stand in the way, none a lever the brief allowed. The Grail lies up
  to a million units away, in circles past 5000; a hero crosses that only cloaked (3 mana a leg, no mana from
  resting while cloaked), and a fighter or dwarf cannot hold the mana (200 a level for a mage, far fewer for
  the others), so it must rest in the far rings, where one wandering creature ends a sage's three lives. The
  readings are good to a tenth of their distance, so the last leagues cost many readings of 1000 mana each.
  Four heroes were still alive at 40 hours; four died on the trek. Options for the architect: make the Farglass's
  reading cheaper, let a rest under the cloak return mana, or lower the Grail's reach. Until then a Lightbearer
  in 20 to 30 hours is not met.
- Fewer early deaths would help every median; the bot dies at levels 6 to 12 in the Ember Wood roughly as often as
  the original's rules allow.
- The 20 to 30 hours Lightbearer target also assumes the hunt is long; with the cloak it is hours, not days.

# Ringward, prompt 23 Phase B: resumed and finished (2026-12-19)

The Phase B session stopped on 2026-12-11 with an I/O error while wiring sound and rewriting the
settings panel (`prompts/23-phantasia-phase-b-resume.md`). On resuming, the tree typechecked and all
568 tests passed; the game booted on 5302.

## What the interruption left half done, and the repair

- **Settings panel.** `screens/settings.ts` and the app wiring were whole, but none of the panel's
  styles had been written: no grid, no slider style, and the key-letters and text-size settings
  changed attributes that no stylesheet read. Written in `ui/screens.css` (two columns, sentence-case
  chips, `data-keys='off'` hides key letters, `data-text` grows each panel as a whole with `zoom`, the
  path label excepted because it sits on screen coordinates). The panel now also opens from the pause
  menu ("Ringward settings") and holds play still while open.
- **Sound.** The scores and cues were complete and tested, and most cues fired. Declared but never
  sent: `map-open`, `wits-solved`, `wits-missed`, `choice`. Now wired (`cueFor` and `refresh` in
  `play.ts`); a question from the road rings once when it opens, not on every refresh. A Battle of
  wits answer no longer also rings as a hit.
- Two unused imports were left in `play.ts` and `map-view.ts` (ESLint clean again).

## Architect decisions applied

- **Gentle start**, a setting, on by default. Off, the saga sends `{ kind: 'gentle-start', on: false }`:
  no creature is redrawn for a new hero, and a hero fight carries `fullDanger`, so Slip away is no
  longer sure in the Heartland. Stored on the saga (`gentleStart`, unset = on), so no save migration.
  Tested in `gentle.test.ts`.
- **A Farglass reading costs 100 mana** (`FARGLASS_READING_MANA`); the Circle's other powers keep 1000.
- **A rest under the cloak returns half the usual mana** (`CLOAKED_REST_MANA_SHARE`); the upkeep of 3 a
  move still applies. The steady bot now rests under the cloak on a Grail trek, as a player would.
- `GRAIL_REACH` (`engine/rivals/realm.ts`) names the original's 1e6 so it can be lowered: see the
  balance section below.

## Every creature through the kit

All 98 monsters kept after the all-ages pass have a form in `actors/creatures/bestiary.ts` (folk 49,
beast 17, flier 8, ooze 7, wyrm 7, crawler 6, and the boar, beetle and adder of the slice). The slice's
stand-ins (hooded figures for fae folk and giants, the three slice bodies by plan) are gone from
`app/creatures.ts`. The Mirrorwarden alone borrows a shape, the hero's own, as the architect allowed.

## The Circle of Sages' welcome

The ruler and the Lightbearer had their moments (the coronation; the Grail's dawn line). Joining the
Circle had only a line of text. It now has its own (`play/circle-welcome.ts`): wherever the hero
stands when the level comes, once no fight or dialog is open, seven pale lights rise out of the
ground in a ring round them, walk once round, gather overhead and climb away as seven stars; the
camera comes closer and lower; seven soft bells (`circle` cue). Silver by night, dawn-white by day,
never the Grail's gold. With reduced motion: one still frame of the ring and the lights. Input
waits for it like a walk.

## Round 3's carried items

- **Kneeling** (`kneel` in `rig/poses.ts`) is rebuilt. The old pose bent double from the waist (spine,
  chest and hips together about 45°), so from behind a kneeler was a cloak with no head, the hands
  hung, and short legs sank through the ground. Now: the right knee down with the shin flat and the
  toes tucked, the left foot planted with its thigh level, the back nearly upright, the head bowed
  about 30°. The planted thigh's angle is solved from the figure's own thigh, shin and ankle, so the
  foot meets the ground for a dwarf and an elf alike. Three hand placements (forearm on the knee and
  a fist on the heart; both hands on the knee; one on the knee, one loose). The cloak lifts less when
  kneeling, so it hangs and pools behind instead of standing out like a board.
- **The dwarf's eyes**: larger (`eyeSize` 1.24), lids and squint halved, the brow a little lighter.
  They read as open and bright beside the helm's nasal bar.

## Balance after the architect's decisions (long simulation, 24 sagas of up to 40 hours)

Run on Windows: `../../node_modules/.bin/tsx src/sim/run.ts --long --sagas 24 --hours 40` from the
game folder (about 25 minutes). The bot work below was done by a Sonnet engineer to my brief and
reviewed by me.

| Step | Lightbearer | Deaths |
| --- | --- | --- |
| Reading 100 mana, cloaked rest half mana | 0 of 24 | 21: most sages at circles 6 to 10, before any trek |
| + the bot sets out on a trek it can make hop by hop | 13 of 24, median 13.0 h | 11 (one sage on the trek) |
| + honest Farglass (error in units, finer words, the bot reads only the words) | **6 of 24; p25 12.5, median 13.4, p75 15.7 h** | 16 (5 sages on the hunt) |

The last row stands. Ruler 20 of 24, median 2.0 h; Circle 14 of 24, median 9.6 h; the Farglass bought
at a median 12.0 h; the throne changes hands a median 2.5 times a week.

**What was wrong with the bot, not the rules.** Sages bought the Farglass and never set out: the gate
asked for all the mana of the whole trek at once, which a fighter, dwarf or halfling can never hold,
so they hunted at circle 9 until they fell. With mana back from a cloaked rest, a trek needs only the
mana for the next hop. The agent also fixed a touch that never happened (`touchTried` was set before
the cloak came off), a search that walked in place when the aim fell in its own cell, and stale
readings; it added a small sidestep off the line to the guess (`SIDESTEP_SHARE`), untested on its own.

**What was wrong with the Farglass.** Two things a player would have hit:

1. The glass rolled its error on whole leagues (`ROLL` floors), so within ten leagues it read either
   true or a full league short. The original rolls on the plane's units; so does ours now.
2. Its words stopped at "less than a league" while the Grail needs the right 50-unit cell, so the hunt
   could not be finished from the screen; the first bot only finished by reading the hidden number.
   The words now sharpen near the end: leagues, then furlongs (1000 units), then hundreds of strides,
   then "a stone's throw" (under 75 units). `shownUnits` reads the words back, and the bot uses only
   that.

**Open for the architect: 20 to 30 hours is not met.** The one lever allowed, lowering the Grail's
reach, only makes it faster: the time goes on reaching the Circle (9.6 h) and earning the 4000-gold
Farglass (12.0 h), then a trek of one to four hours. Lightbearer comes at 12 to 16 hours for the
quarter of sagas that get there. Ways to move it, none taken: a Grail reach beyond the original's
(the agent's untested 1e7 run gave 3 of 24 at 19.3 h, with 9 sages lost far out); a dearer Farglass
or a later Circle (pace levers); or accept about 13 hours. `balance.test.ts` (long mode) locks the
present result with a comment that says so.

Early deaths at levels 6 to 12 in the Ember Wood are unchanged: the bot's caution was not loosened and
the danger preview still tells the truth.

## Checkpoint 2 frames, critique and frame rates

Frames: `docs/review/2026-12-19-phantasia/phase-b/` (README there). Staged by `e2e/review-rings.spec.ts`
and `e2e/review-phase-b.spec.ts`; the slice-era `e2e/explore.spec.ts` is removed. Review WebPs are
now lossless (`e2e/save.ts`, quality 1 → VP8L).

Fixed in the three critique rounds, beyond the moments themselves:

- The hero's belt lantern (`setLantern`, Phase A) was never lit in play; it now lights in the dark
  look. It was the difference between a readable hero and a silhouette in the Ember Wood, the Last
  Mile and Beyond.
- The Frostwall: four to seven spruce clusters, a belt of spruce up both walls of the pass, more
  boulders, and weathered timber way-poles with a cross-arm, a red rag and a snow cap in place of
  the banded sticks. The Cinder Barrens: more basalt columns, vents, snags and boulders.
- A meeting brings the rival over to stand by the hero and frames the two side-on, left of the
  dialog (`frameMeeting`); the frame holds while the meeting's own dialog is open
  (`Dialogs.hasLocal`).
- The Circle's lights are soft sprites whose falloff is painted once in code (a canvas gradient,
  no raster file).

Frame rates (`e2e/perf.spec.ts`, owner's laptop, headless Chrome, 1920 × 1080, median of eight
one-second samples after six seconds of warm-up): every ring 60 on Balanced and 60 on High, no sample
under 60. This Chrome holds to 60, so it shows the target is met, not the headroom.

Tests at the end of Phase B: typecheck and ESLint clean; `vitest --project phantasia` 36 files,
570 passed, 2 skipped (the long balance mode and one that was skipped before).

## Open at checkpoint 2

1. Lightbearer at 20 to 30 hours is not met (above): 6 of 24, median 13.4 h. The architect's call.
2. Beyond the Mist's seeded start scene puts a creature's head at the frame's right edge.
3. The Cinder Barrens is still the plainest ring.
4. The Grail's dawn line crosses the ring names on the map while it runs.
5. The kneeling dwarf reads more as crouched than kneeling from the front, because its tunic hides the
   raised knee. From the coronation's camera it reads well.

---

# Ringward, prompt 23 Phase C (2026-12-19)

Checkpoint 2 approved (`prompts/23-phantasia-checkpoint2-feedback.md`). **Lightbearer at about 13
hours is accepted**: the target now reads "12 to 16 hours, about a quarter of steady sagas", locked
by `balance.test.ts` (long mode). The Grail's reach stays the original's.

## C0: the checkpoint 2 fixes

Frames: `docs/review/2026-12-19-phantasia/phase-c0/` (every phase-b frame again, light and dark,
lossless).

| # | Asked | Done |
| --- | --- | --- |
| 1 | The painting must hold in every ring | The brush is the same everywhere (checked: same radius and grade structure in every ring); what was missing was detail at the brush's scale. `Terrain.paintSurface` paints per pixel from world position, finer than any vertex grid, and can emit light. **Frostwall:** spruces rebuilt bough by bough (single sagging sprays, snow on every upper face, a dark core so no trunk shows, a pointed leader; a lighter version for the far woods), sastrugi carved across the wind, spindrift blown along the ground (`GlowMotes` gained a wind drift), footprints behind the hero (`world/footprints.ts`), a frozen stream in about half the scenes. **Cinder Barrens:** the tiled plate seams are gone; cracks are a branching web of warped-noise contours, wide and hair-thin, hotter where the crust is fresh and by a vent, glowing by night; slag heaps, smoke from each vent, embers drifting on the wind. **Stonefold:** tussocks, heather in flower, lichen flecks. **Saltreach:** tide ripple marks, wet ground, pools holding the sky. Heat shimmer was not done (a screen distortion pass; left for a later pass). |
| 2 | Foreground spikes | Grass, flowers and leaf cards are double-sided with normals up; three.js turned a back face's normal over, lighting it as if it faced the soil, so a low camera saw half a field near-black. Both faces now keep the one normal (`applySway`), in every ring. Flower stems were a third of the grass's colour; now three quarters. |
| 3 | Coronation | The gilt ring behind the crown is gone: a sunburst is carved into the throne's own stone, and a soft glow gathers there as the cloud breaks (on `asGlow`; it showed as a white square until the throne got a `sunbreak` getter, the setter alone read back `undefined`). The queen sits calm (no grin), her eyes on the kneelers. Packs are set down while kneeling, so no bedroll fills the frame and every kneeler's head shows. |
| 4 | Grail dawn map | The dawn is a sheet laid on the map's own relief, cut at the rim, drawn with the land: a gold front with the crossed land lifted toward dawn light in each ring's own colour. Each ring's name sits on its own ring at its own bearing. |
| 5 | Beyond the Mist | The new opening camera (7) frames the start scene's creature whole. |
| 6 | Kneeling dwarf | Tunics and skirts are slit at the front from a third of the way down, so each side follows its own thigh and the cloth parts over a raised knee (robes stay closed). |
| 7 | Hero from behind | A ring's first scene opens three-quarter on the hero's face, well round to the side so the land shows past them, and settles behind after 3.2 s (`greetRing`; not with reduced motion). |

Also found and fixed: a solved battle of wits was never counted (`stats.witsWon`), which the
results card, the Hall of Heroes and the Sharp wits package all read; found by the new browser suite.

## Quest and the Daily Quest

Built by a Sonnet engineer to my brief (`engine/quest*.ts`, `sim/quest.ts`), reviewed by me. Five
goals; the Daily picks one from the kit's day seed, so everyone gets the same realm, goal, hero
dice and rivals. A quest keeps its own save slot, so it never touches a Saga. In-game days are
short: a 30-minute run covers 3 to 13 days, so deadlines are 5 to 14 days and the share line reads
"in 6 days", not the brief's example of 23.

| Goal | Words | Start level | Completed in 30 min | Won-run median |
| --- | --- | --- | --- | --- |
| `throne` | Take the throne within N days | 11–12 | 60 % | 14.0 min |
| `ring-and-back` | Walk to the Stonefold / Saltreach and come back to the Throne Hill | 12 / 19 | 62 % | 23.4 min |
| `allies` | Make 4 rivals your friends, one of them in the Ember Wood | 6–8 | 52 % | 15.8 min |
| `champion` | Beat a named rival (six levels above you) in a duel | 9–11 | 44 % | 9.8 min |
| `lost-crown` | Find the lost crown in the Stonefold before a rival does, then carry it to the Throne Hill | 12 | 47 % | 20.8 min |

`../../node_modules/.bin/tsx src/sim/run.ts --quest --sagas 100` (about 1.5 minutes); locked in
`sim/quest.test.ts` (each 33 to 77 % on 30 runs; won-run medians of at least 12 minutes for three
goals). **`champion` stays short** (about 10 minutes): strong classes are ready at once and weak
ones never in 30 minutes; making it longer would tie the Daily to the hero's class.

The HUD carries a quest line under the day clock (goal, honest progress, days left); the map pins
only what the words have told (`questMarks`). The results card names the goal, and for the Daily
shows the share line with a Share button.

## Packages, XP and the cron hook

- All twelve packages are wired (`app/package-watch.ts`, pure, tested through the app). A small
  memory across sagas keeps the classes begun, the boundary stones stood at and the day the mist
  was crossed.
- A Saga sitting is a session: leaving play reports `complete` with its length (sittings under 90
  seconds report nothing); a Quest reports `win` or `loss`, `daily` for the Daily. XP events:
  level-up 4, crowned 15, Circle 20, Lightbearer 25, quest won 20; the Hall clamps and caps them.
- Stats for the cron goals: `fightsWon`, `dailyQuestsWon`, `dailyQuestsAsRuler` (the manifest's
  three goals), plus levels gained, quests won and the usual counters.

## Hall of Heroes, demo, poster, Hall integration

- Hall of Heroes: past Saga heroes as cards, and a Bestiary of creatures met (only those met);
  built by a Sonnet engineer to my brief.
- `demo`: the Ember Wood's path, the hero walking out and back, a rival crossing among the far
  trunks who stops to watch; the Throne Hill on the skyline. `poster`: the hero in near profile on
  the path, the hill through the sunbeams. The night poster is dark (open below).
- `games/phantasia/manifest.json` (title Ringward, category stories, daily, emblem of nine standing
  stones round a crown, three cron goals, twelve packages); the catalog now reads it; PROGRESS row;
  README regenerated. `LICENSES/phantasia-COPYRIGHT` and `phantasia-README` are the original files,
  unchanged. ADR 0001 (rendering) written.

## Tests at checkpoint 3

`e2e/play.spec.ts` (`@play`, 9 tests, about a minute): new character by mouse, a keyboard-only
fight with a battle of wits, the map and a journey, a trading post, a rival meeting, a Daily Quest
to its results and share, the Hall of Heroes, both exits and the pause handshake. Written by a
Sonnet engineer; staged with debug hooks only where the UI path is impractical.

## Checkpoint 3 numbers

- Typecheck and ESLint clean; `vitest --project phantasia`: 39 files, 668 passed, 2 skipped;
  `e2e/play.spec.ts`: 9 passed (51 s).
- Frame rates after C0 and Phase C: every ring 60 fps on Balanced and on High (headless Chrome caps
  at 60, so the target is met; headroom unmeasured).
- Repository guards for Ringward: catalog, zero-raster, network, provenance and Mermaid pass. The
  words guard fails only in `games/sail` (another session's copy).
- The forbidden-names test (`content.test.ts`) passes: no name from the §3.9 list in any shipped string.

## Open at checkpoint 3

1. `champion` quests are short (won-run median about 10 minutes).
2. The night poster is dark; the light one is the stronger image.
3. Heat shimmer in the Cinder Barrens was not done.
4. The coronation's glow is faint by day against pale stone (the carved rays carry it).
5. Headroom above 60 fps is unmeasured (the capped browser).

---

# Ringward, prompt 23 step C1 (2026-12-19)

The checkpoint 3 polish round (`prompts/23-phantasia-checkpoint3-feedback.md`). Frames:
`docs/review/2026-12-19-phantasia/c1/` (README there).

| # | Asked | Done |
| --- | --- | --- |
| 1 | New-hero close-up | Waist-up framing; the hero turned a little from the sun so the light rakes across brow, nose and cheek instead of flattening them. Skin gains light passing under it (a warm red on the turning-away side, `PAINT_SKIN` in `actors/painted.ts`) and stronger cheek colour. Fingers slimmed to real proportions (they were about twice too thick, so a glove read as a mitten). Figures carry more brush: the detail stroke radius rose (High 2.4 → 3.1, Balanced 1.8 → 2.4) and the cloth and skin grain (0.12 → 0.17). The face sheet (`c1/15-face-sheet`) shows all six classes as on the new-hero screen. |
| 2 | Coronation | The plinth's heavy moss and lichen (the mint green) are now a thin line where grass meets stone. The seated pose keeps the elbows near the body and lays the forearms forward toward the armrests. The queen is the same figure as in play (the round-3 head), calm, eyes on the kneelers. |
| 3 | Painting everywhere | Boulders and stones are welded and smooth-shaded (they were flat-shaded icosahedra: the hard facets). Cinder boulders are ash-grey above and warm below, never black. Every review capture now fails unless the brush pass runs at the Ember Wood's High strength (`e2e/paint-check.ts`). Two pixel metrics were tried first (dead-flat tile share; fine over mid-scale detail energy); neither separated painted from unpainted frames on the C0 set (the Frostwall, which reads as unpainted, scored as the softest), so the hard check is on the pipeline, not on pixels. |
| 4 | Cinder Barrens | A lava channel beside the path in most scenes (a sunk bed between raised crusted banks; molten rock creeping under drifting plates of crust, glowing by night), a ruined watchtower (a broken ring of dressed blocks, tumbled blocks round it) and a smoking cone on the skyline (built like a boulder so it takes the light cleanly; a large plain cone shaded in alternating bands). The mid-ground sits where a ring's opening camera looks. Heat shimmer not done. |
| 5 | Map rim streaks | The land past the rim drops 5 units gently instead of 30 at once (stretched faces), and the mist wall's churn has the same scale round as up (it was stretched into vertical streaks). |
| 6 | Daily results text | A quest that runs out uses its days and no more: the card and the share line say "not in 8 days" for an 8-day goal (`questDaysUsed`). The card shows the goal's own count (`questTally`, e.g. "Allies 1 of 4 · One made in the Ember Wood: not yet"). Tested for every goal. |
| 7 | Night poster | Exposure lifted for the night poster (the palette stays the night's). |
| 8 | Dawn band | Wider and softer: a broad band of light, the land behind it held in warmth. |

C1 numbers: typecheck and ESLint clean; `vitest --project phantasia` 39 files, 668 passed, 2 skipped
(the quest test file gained a check per goal that a run out of days reads its own days); `e2e/play.spec.ts`
9 passed; every ring 60 fps on Balanced and High after the heavier figure brush and the new props; all 42
review captures passed the paint check.

Still open after C1: no heat shimmer in the Cinder Barrens; the lava channel shows in most Cinder scenes but
not in every opening view; the faces are the round-3 heads, lit and painted better, not new sculpts.

---

# Ringward shipped (2026-12-20)

Prompt 23 done (`prompts/23-phantasia-ship.md`). Ship frames: `docs/review/2026-12-19-phantasia/ship/`.

**The ship step's one fix: the seated ruler.** The ruler stood inside the throne: at the end of the
coronation's first beat the play controller's `afterShow` called `director.end()`, which set the
relaxed stance, so the body stood with its hips at the cushion and the legs in the seat block. The
coronation now holds the seated stance for its whole length, and `seated` in `rig/poses.ts` is a
real sit: hips on the cushion (the seat plus the sitter's depth), back to the backrest, head level,
forearms toward the armrests. The thighs tilt by just enough for the figure's own shin and ankle to
reach the floor; a knee that ends short of the seat's front edge keeps its thigh level and its
lower leg reaches out over the edge, so no leg passes through the stone. The throne gained a carved
footstool, where every class from elf to fighter sets its feet flat; the dwarf and the halfling sit
with their legs out over the edge, as short sitters do on a deep seat. The same pose serves a rest
on open ground. Side views: `ship/12-seated-three-quarter`, `ship/13-seated-side` (dwarf and elf);
`dev/frames/throne-side.ts` draws them.

**Numbers at ship.** Typecheck and ESLint clean; `vitest --project phantasia` 39 files, 668 passed,
2 skipped; `e2e/play.spec.ts` 9 passed; repository guards for Ringward pass (catalog, zero-raster,
network, provenance, Mermaid; the words guard fails only in `games/sail`); every ring 60 fps on
Balanced and High (C1 measurement); Saga: ruler about 2 h, Circle about 9.6 h, Lightbearer about
13 h for a quarter of steady sagas; Quest goals complete in 44 to 62 % of 30-minute runs.

**Accepted open items.** Close-up faces stay stylised (the round-3 heads, lit and painted better);
`champion` quests run about 10 minutes; Lightbearer at about 13 hours; no heat shimmer in the Cinder
Barrens.

**Before commit (2026-12-20): regalia and the ruler word.** A crowned hero wears royal regalia over
the class outfit for as long as they hold the throne, in every ring: a long crimson mantle
(`sculptRoyalMantle` in `cloak.ts`) with an ermine cape over the shoulders and an ermine border at
the hem and down the front, a gilt clasp at the throat and a sunburst sceptre in the right hand
(`gear.sceptre`, `gear.mantleClasp`). The travelling cloak is hidden under the mantle; in a fight
the sceptre gives way to the weapon. Seated, the mantle's sides are drawn forward and out over the
armrests into a train on the dais. Open: from some angles the train still passes through the
lower arm panels of the throne (cloth is posed, not simulated). The ruler word (King, Queen or
Ruler) left Settings: it is now the hero's own choice on the new-hero screen, nothing picked until
the player picks, and *Set out* waits for it. The coronation frame is staged as Queen Wren with
long hair and a heart-shaped face (dev URL `word=`, `hair=`, `face=`).
