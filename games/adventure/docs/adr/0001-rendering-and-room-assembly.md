# 0001 — Rendering and room assembly: cut card, pop-up hinges and recipe-built rooms

- **Status:** Accepted for the build as it stands (hero frames at checkpoint 1, the vertical slice at
  checkpoint 2, the polish round at checkpoint 3, 2026-12-19). Checkpoint 3 was approved on 2026-12-19;
  checkpoint 4 (the Hall and release) follows.
- **Date:** 2026-12-19

## Context

Underfold is a pop-up book. Its look is the point of the game: the reader should feel that a paper
cave has been folded up around them. The brief (prompt 21, §6) asks for zero raster images (CLAUDE.md
rule 4), a fixed set of art principles (light and dark designed apart, openings that show what is
behind them, a stream that reads as water), 60 frames a second at 1920×1080 on the owner's laptop
(Intel UHD Graphics, through Windows Chrome), and 140 rooms of the original's cave, each with its own
features, scenery and objects. Writing 140 hand-built scenes would take far longer than the work
justifies, and most rooms are variations on a few shapes. The preview (prompt 21-preview) already
proved the card, hinge and clock approach on four scenes.

## Decision

- **Engine and renderer.** three.js 0.169.0 (`games/adventure/package.json`), WebGL 2. The book
  checks for WebGL 2 before it builds anything (`src/stage/support.ts`). Without it, the reader gets a
  plain card that says so and how to fix it. The HTML shows "Opening the book…" at once, so a slow
  start never looks like a blank page.
- **Paper, not textures on boxes.** Each piece is an `ExtrudeGeometry` card (`src/paper/cut.ts`):
  the printed face on top and a lighter core material on the cut edge, so thickness reads in the
  light. Outlines are hand-cut, each edge slightly jittered. Every paper colour is one value in
  `src/paper/palette.ts`, in two columns designed by hand for day and night. Every material is
  registered with the colour it was cut from (`src/paper/materials.ts`), so a change of appearance
  recolours the whole book in place without rebuilding a single piece.
- **Procedural grain and prints, painted once.** One grain (`src/paper/textures.ts`) and the printed
  faces (`src/paper/prints.ts`: brick, slate, bark, rock, strata, pebbles, hatching, water, lava) are
  painted on canvases at start-up. Nothing is loaded from a file.
- **Hinges.** A piece hangs on a hinge (`src/paper/hinge.ts`). Flat, it is folded away and hidden, so
  the blank page keeps its surprise. It springs up with an ease-out-back and a small settle. Dripstones
  swing down from the roof.
- **One clock.** `src/stage/stage.ts` keeps the book's clock. Every animation reads it. The capture
  script can hold the clock and step it by hand (`BookClock.hold`, `release`), so review frames and
  recordings are the same on every run.
- **Rooms from recipes.** Each location has one recipe (`src/rooms/recipes/`, see
  [ARCHITECTURE.md](../ARCHITECTURE.md)). `sceneFor` in `src/rooms/scenes.ts` draws a room in one of
  three ways: the assembler builds it from the recipe with the parts kit (`src/rooms/assemble.ts`);
  a hand-built scene draws it (nine rooms, `SIGNATURES`); or the assembler builds it and a dressing
  lays its own pieces over the shell (fifteen rooms, `DRESSINGS` in `src/rooms/dressings.ts`).
- **Hanging pieces are glued.** `RoomBuilder.hangFrom` attaches each hanging piece to the face of a
  ceiling piece directly above it and parents it there, so it moves with the ceiling. Its size is a
  share of the opening it hangs in (8 to 22 per cent of the opening's height). The anchoring test
  (`src/scenes/anchoring.test.ts`) builds every hero room in Node and checks each root lies inside its
  ceiling's outline, glued to its face, and no longer than 30 per cent of the opening.
- **Openings show what is behind them.** Every door, window, hole or passage goes through the same
  tunnel helper (`passageMouth` in `src/scenes/props.ts`): a rock collar, a deeper arch, then dark.
  Arches are notches cut from the sheet's foot, not holes (a hole touching the outline would vanish).
- **Warm-up.** `GameBook.open()` runs `warmUp()` before the first frame. It stands every room up,
  compiles every material under each lighting setup the book uses (day, night and the lamp), and
  folds the rooms away again. This removed the first-appearance stutter of the dwarf.
- **Lights.** One rig (`src/stage/lighting.ts`): sun and moon above ground; in the cave the reader's
  lamp, held a little to the side, with a narrower beam by night, a cool slate fill in the day, and
  per-room fill and haze for the giant rooms (`setRoomFill`, `setPitchDark`).

## Consequences

- The look is cheap to change in one place: a colour in `palette.ts`, a print in `prints.ts`, a
  piece in its scene file. Nothing in the rules depends on it.
- Rooms are built lazily and cached per location and variant (`GameBook.sceneAt`). A room is shown or
  hidden with its group's `visible` flag. **Nothing is disposed or pooled between rooms**, so memory
  grows with the rooms the reader visits. The Phase C walk measures it (see `NOTES.md`); a bound on the cache
  is the remedy if a whole journey ever outgrows a laptop GPU.
- Frame rates measured by the preview and the checkpoints (headless Windows Chrome, Intel UHD,
  1920×1080): 74 to 126 frames a second across the plates and rooms in NOTES.md. The figures are
  headroom numbers, because headless mode does not cap the frame rate.
- WebGL 2 is required. Some browsers, drivers and remote desktops will get the fallback card instead of
  the book; that is the cost of three.js's lighting and shadows.
- The paper method means every new piece is hand-built, not generated. That is slower to add than a
  data-only room, and it is the reason the recipes name features from a fixed list (`FeatureKind`):
  a feature needs a builder before a recipe can use it.
- Six signature names in the recipes (`below-grate`, `bird-chamber`, `dark-room`, `dragon-canyon`,
  `fissure-west`, `vending-machine`) have no builder or dressing of their own: the assembler builds them
  from their features, and their creatures and objects come as fixtures and things.
