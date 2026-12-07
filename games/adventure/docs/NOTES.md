# Colossal Cave paper pop-up book: notes from the style preview

Prompt 21-preview, built 2026-12-07. This folder holds a four-scene style preview, not the game. The
full build (`prompts/21-adventure.md`) will grow from here. These notes record what was learned, so
the full build doesn't rediscover it.

## Run it

```sh
corepack pnpm --filter @usr-games/game-adventure dev     # http://localhost:5300
cd games/adventure && npx playwright test -c . --grep @smoke     # smoke test
cd games/adventure && npx playwright test -c . --grep @capture   # review images + recording
```

URL options: `?look=light|dark` forces the appearance, `?motion=reduce` forces reduced motion, and
`?hold` starts with the book's clock stopped (used by the frame-stepped recording).

## How it is put together

```mermaid
flowchart LR
  main[dev/main.ts] --> book[book/book.ts]
  book --> director[book/act.ts: Director]
  book --> travel[book/travel.ts: moves, page turn, crossfade]
  book --> ambush[book/ambush.ts: the dwarf's throw]
  book --> carry[book/carry.ts: axe, take, drop]
  book --> story[story/: world store, command parser]
  book --> stage[stage/: renderer, camera, lights, pages]
  book --> scenes[scenes/: road, grate, cave, hall]
  scenes --> paper[paper/: palette, grain, cut, prints, hinge]
  scenes --> actors[actors/: axe, dwarf, snake]
  book --> ui[ui/: text page, bag, preview panel]
```

- **Paper** (`src/paper/`): one procedural grain, painted on a canvas at start-up, tints every
  piece. Printed faces (bricks, slates, bark, rock, strata, pebbles, hatching) are also painted on
  canvases at start-up. Pieces are `ExtrudeGeometry` card: the face material plus a lighter
  "core" material on the cut edge. Outlines are hand-cut (`handCut`), meaning each edge is
  slightly jittered. Nothing is a raster file.
- **Pop-up** (`src/paper/hinge.ts`): every piece hangs on a hinge, hidden while flat. It springs up
  with an ease-out-back plus a small settle. Ground flaps unfold from folded-over. Dripstones swing
  down from the roof. The snake is a custom `PopPiece` whose ribs grow tail-first.
- **Time** (`src/stage/stage.ts`, `src/book/act.ts`): every animation reads the book's clock. The
  capture script can hold that clock and step it, which makes the stills and the recording
  identical on every run. Acts are queued as factories, so an act's setup (the dwarf placed behind
  its boulder) never shows while the act before it is still playing.

## Things that went wrong once and how they were fixed

- **Arch mouths must be notches, not holes.** A hole touching the outer outline makes three.js
  drop it, so the arch renders as a solid wall. The mouth is cut into the outline from the foot of
  the sheet (`arch()` in `scenes/props.ts`).
- **The page turn has to stay inside the view.** A leaf larger than the frame curls up through the
  camera, and the reader only sees the dark page under it. The working version turns a page-sized
  leaf over a matching dark "bed" while the cream book stays visible round it. During the turn the
  eye lifts about 22 units and a little to the left (`TURN_ARC`), so the curl never passes in
  front of it.
- **Hatching suits small pieces only.** On large pieces, hatched rock reads as stripes. Arches use
  strata bands; floors use rock without hatching.
- **Strata on flat floor patches look like wood planks.** Floor patches use plain rock.
- **Light-mode caves need a cool slate fill.** With the lamp alone, every arch in another arch's
  shadow turns near-black navy. Dark mode wants exactly that, with a narrower beam so the lamp's
  circle shows.
- **The moon must sit in front of the scene.** Lit from behind, the night road was unreadable.
- **A finished act must leave state, not just pixels.** Taking the axe hid it in the last frame of
  the act. A drop that was skipped then never showed it again. `AxeView.rest()` now always makes it
  visible.
- **Shader warm-up.** The first appearance of the dwarf cost a visible hitch. `Book.warmUp()` now
  compiles every material under each of the three light setups before the book opens.

## Frame rate

Measured 2026-12-07 on the owner's laptop GPU (Intel UHD Graphics, ANGLE D3D11) in headless Chrome
at 1920×1080. Vsync is not capped in headless mode, so these are headroom numbers:

| Scene                        | fps         |
| ---------------------------- | ----------- |
| Road (light)                 | about 110   |
| Grate                        | about 118   |
| Cave, while the ambush plays | 71–83       |
| Cave, still                  | about 83    |
| Hall, light and dark         | about 89–91 |

The one-off dips at first appearance (44 fps at the start of the ambush) came from shader compiles.
The warm-up added afterwards targets them. The WSL sandbox renders on llvmpipe (CPU) at 8–14 fps.
Use that only for screenshots, never for timing.

## Open for the full build

- Text panel layout and drop cap are provisional, as the prompt says.
- Room text is placeholder in our own words; the full build uses Crowther & Woods' text with credit.
- The snake is a sliceform of about 150 card ribs; a merged or instanced mesh would be cheaper if
  many creatures share a room.
- Sound was skipped (optional in the prompt).
