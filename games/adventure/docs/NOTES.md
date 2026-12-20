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

## Full build, phase A1: hero frames (prompt 21, 2026-12-11)

The atelier (`dev/atelier.html`, `dev/showcase.ts`, `dev/plates.ts`) shows one live plate on the
full game screen: `?plate=road|mists|king|troll|cast|hoard|turn-down`, `?look=light|dark`,
`?lamp=low|off`, `?at=<seconds>` (stop the clock that far into the act), `?view=door` (another
named viewpoint), `?nowebgl` (the card a browser without WebGL gets). The review frames come
from `npx playwright test -c . --grep @hero` into `docs/review/2026-12-11-adventure/`.

### The nine fixes from the preview review, and how each is proved

1. **Openings show what is behind them.** The well house is a real box now: brick outside and
   plaster inside on all four walls, flagstone floor, a slate roof of two slopes, the door
   standing open outwards, the window without glass. Inside: the spring welling up in a ring of
   dressed stones with its channel to the culvert, and the shelf on the back wall straight through
   the door from the path, with the lamp, the food and the bottle on it and the keys on a nail.
   By night a warm light inside makes the door and window glow. Frames 01 and 02.
2. **The stream reads as water, the path as a footpath.** The stream is a muddy gully whose banks
   wander independently of the water, shallows printed with broken ripple marks, deeper water in
   separate pools (never one channel: a continuous darker line is what read as a road's centre
   line), stones on the banks and in the water, grass hanging over the edges, and lens-shaped
   glints that drift downstream and wink out. The path is trodden earth worn pale in the middle,
   printed with boot prints coming and going, ragged at the edges with grass tufts. Frame 01.
3. **Stalactites are anchored and proportional.** `RoomBuilder.hangFrom` glues every hanging piece
   to a ceiling piece's front face at the roof directly above it (`roofAbove` walks the cut
   outline), parents it to that piece so it moves with it, and records it. Dripstones are sized
   from the opening they hang in (8 to 22 per cent of its height). `src/scenes/anchoring.test.ts`
   builds every hero room in Node, stands it up and checks that each root lies inside its ceiling's
   cut outline, glued to its face, and no longer than 30 per cent of the height it hangs in: 211
   pieces over six rooms. The arches also carry teeth cut into the mouth itself, the paper-cut way.
4. **The cave fills the frame.** The nearest ring of rock is large and its wings fold towards the
   reader; mouths nest like a tunnel book. The atelier's `report().coverage` casts a ray through
   100 points round the screen's border and counts those that land on rock: every cave plate
   scores 100 of 100 (the check found two gaps on the way, at the troll bridge and the treasure
   alcove; both were fixed by lowering the mouths).
5. **Light-mode caves show paper.** `caveArch` is heavy board with a pale cut core, its two wings
   scored and folded at creases so each panel takes the lamp differently, a second sheet of umber
   glued behind so a thin band of it shows round the mouth, and strata printed seamlessly across
   the creases. Layers sit visibly apart and cast shadows on one another.
6. **Dark-mode caves are not black.** Night cave paper is charcoal (raised from near-black), the
   lamp is a calmer warm (0xffd09c) with a narrower beam (0.42 rad), a bounce light sits over the
   pool the lamp lights, and an indigo-and-umber fill (hemisphere 1.25, ambient 0.3) keeps unlit
   paper a deep readable colour. Rooms can set a haze colour paler than the cave's air, so far
   arches fade into receding layers (aerial perspective) instead of into nothing.
7. **Giant rooms feel giant.** The Hall of the Mountain King: six rings, 44 units (16 dwarfs)
   high, mouths up to 31 high, receding into haze; the camera starts low and tilts up as the
   arches rise; stalagmites taller than the dwarf; passages cut into the walls where they show;
   and one dwarf standing at a far doorway as the measure of the whole hall. Frame 04.
8. **The page turn shows cave paper.** The turning leaf has two faces: cream paper on top and the
   cave page's own printed paper (`cavePageFace`: strata, pale flecks, faint fold lines) on its
   back; the bed it turns onto is the same printed paper. Frame 08.
9. **The blank page from Windows.** Measured in headless Windows Chrome on the laptop GPU against
   the WSL dev server: the page loads and draws (69 to 96 fps) with no errors but a missing
   favicon, also at 1536×864 with 125 per cent scaling. What it does do is sit silent: on a cold
   server the first load took **10.1 s** before anything was drawn, and the page had no content
   until all its JavaScript had run, which is the most likely blank page the owner saw (or the
   server had already stopped, since the preview's server ran only while its capture did). Now the
   HTML shows "Opening the book…" at once; a browser without WebGL 2 gets a plain card saying so
   and how to fix it (frame 10); an error during start-up replaces the opening card with one that
   suggests reloading.

### Frame rate (laptop GPU, Intel UHD, headless Windows Chrome over CDP, 1920×1080)

Vsync is uncapped in headless mode, so these are headroom numbers, measured on the finished plate
with its living motions running (mist, water, the snake, the troll's hand):

| Plate                       | Light | Dark |
| --------------------------- | ----- | ---- |
| End of the road             | 89    | 85   |
| The fissure (Hall of Mists) | 74    | 79   |
| Hall of the Mountain King   | 83    | 87   |
| Troll bridge                | 76    | 80   |
| Cast line-up                | 80    | 73   |
| Fifteen treasures           | 93    | 96   |

### Things learned

- **Tunnel-book nesting decides whether a cave reads.** Each ring's mouth must be a little smaller
  on screen than the one in front of it, or it hides entirely behind it; the first pass had wider
  inner mouths and read as one big cardboard arch.
- **Light-mode fill must be generous.** With the lamp off, the old fill left the nearest arches
  navy-black, which is the flat silhouette look the owner disliked. The fill now carries the
  colour; the lamp adds warmth and shadow.
- **Mist is vellum, not fog.** Soft-masked blobs read as smeared fog; tall sheets read as ghostly
  hills. What reads as paper is wide, low bands with a gently rolling cut top, densest under the
  edge and fading to the foot, layered at staggered depths, with no cut edge drawn.
- **Prints tiled across creases must be seamless.** The strata print is drawn with whole periods
  across the sheet and wrapped cracks, or every crease and cliff shows a seam.
- **`Object3D.lookAt` takes a world point.** The preview's snake head was turned with a local
  point; it only looked right while the snake stood unrotated. It is now oriented in its own frame.
- **The road on the page is the original's road.** Location 1 says "end of a road"; the owner asked
  that it read as a footpath, so it is drawn as trodden earth and the text keeps its word.

### From the extractor (glorkz, verified by the data tests)

140 long descriptions (location 31's is empty: its entry is only the end marker), 65 short ones,
741 travel entries, 299 vocabulary words, 53 objects with the 15 treasures as objects 50 to 64,
199 messages, 9 class ranks (limits 35, 100, 130, 200, 250, 300, 330, 349, 9999), 8 hints, 32
magic messages. Words are stored cut to five letters, because the original matches only the first
five (`plover` is `plove`). 143 lines in glorkz have their tab expanded to spaces; read literally,
`rnum` in io.c would misparse them, so the extractor cuts at column 8 as the file intends; the
differential test in A2 will show whether the original build saw the same text. The licence in
`setup.c` and `io.c` has three clauses, matching `LICENSES/BSD-3-Clause-UCB.txt`.

**One word left out.** The original's vocabulary recognises a single swear word, only so that
special reply 79 ("Watch it!") can answer it. Underfold is all ages (CLAUDE.md rule 11), so the
extractor drops that entry by its code (3079), and the word never appears in our sources: 298 words
instead of 299. To list for CHANGES-FROM-ORIGINAL.

## Phase A2: engine and vertical slice (checkpoint 2, 2026-12-11)

### How the game is put together now

```mermaid
flowchart LR
  input[command line, chips, scene clicks] --> parser[src/parser: natural phrases to two words]
  parser -->|engine line| engine[src/engine: the 1977 rules]
  parser -->|scenery| scenery[src/rooms/scenery: answers in our words]
  engine -->|Turn: text, events| book[src/book/game: GameBook]
  book --> acts[travel, page turn, nudge, fold]
  book --> things[src/book/things: objects on places]
  book --> page[src/ui/page: the original's words]
  recipes[src/rooms/recipes: 140 rooms] --> scenes[src/rooms/scenes: signature or assembled]
  scenes --> book
```

- **The engine** (`src/engine/`) is a port of `main.c`, `subr.c`, `vocab.c`, `done.c` and
  `init.c`. It is resumable (a question such as the reincarnation offer returns `awaiting:
'yes-no'`), takes an injected `ran()`, and reports what happened as events the book draws.
  `CLASSIC` and `STORYBOOK` are its two rule books (see the table below).
- **The differential test** replays five scripts (`src/engine/fixtures/`) through both the original C
  program (built outside the repo with `ran()` logged) and the engine, and compares every
  character printed: lamp, deaths, hints, dwarves and pirate, treasure. All five match. The full
  350-point game is not scripted yet; see "Open".
- **Rooms:** every one of the 140 locations has a recipe (drafts reviewed per region in pictures).
  Signature rooms (end of road, well house, grate, Hall of Mists, fissure, Hall of the Mountain
  King, troll bridge) are hand-built; the rest are assembled from the parts kit by shape, size and
  region paper. The forest rooms that loop (4, 5, 6) have three seeded variants each: the trees
  stand differently and the sun stands at another hour (`sunTurn`).
- **The well house is one model for two pictures.** Location 1 sees it closed with its door open;
  location 3 is the same model with the front cut away like a doll's house. Object places are
  anchors inside the model, and the engine's `objectsAt` drives both, so the glimpse through the
  door from the road always shows what is still inside.

- **Creatures drawn into a room** (the snake, the troll) are listed on the scene by the original's
  object number and shown only while the engine has them there: `release bird` at the Mountain
  King prints the original's line and the snake is gone from the picture. After every turn the
  room is restocked from `objectsAt`, so nothing the engine moved lingers.
- **Around the book:** a title page (a closed book with a tunnel window die-cut through the cover),
  a four-step tour for a first Storybook journey, a pencil map laid over the picture as a loose
  sheet (only visited rooms; maze rooms are foggy cards for the reader to name), the hint lamp
  (nudge, clue, answer), the bag (a button: click it or press B) and the death page (smoke, then
  the original's question). All are HTML over the canvas, in both appearances.

### Frame rate in play (laptop GPU, Intel UHD, headless Windows Chrome over CDP, 1920×1080)

| Played to                          | Look  | fps |
| ---------------------------------- | ----- | --- |
| The end of the road (location 1)   | light | 90  |
| The bird chamber (13)              | dark  | 126 |
| The Hall of Mists (15)             | light | 81  |
| The Hall of the Mountain King (19) | dark  | 90  |

### Owner fixes for checkpoint 2

4. **The doorway reaches the ground.** It is cut up from the foot of the wall (a notch, like the
   cave arches) instead of as a hole, so no courses of brick run under it; a stone threshold runs
   through the wall's thickness, level with the path.
5. **The stream comes out of the building.** A round-headed outlet framed by wedge stones and a
   keystone sits at the foot of the right-hand wall, half way back; water slides over its stone
   sill, and the stream outside runs straight out from the wall before it bends down the gully. The
   house is turned a little more towards the reader so that wall reads. Inside, a stone-lined
   channel runs from the spring to the outlet.
6. **Location 3 is a signature room.** The spring, the shelf with the lamp, food and bottle and the
   keys on their nail, all clickable (a click opens a paper tag with the sensible verbs).
7. **Every travel destination has a room** (`src/rooms/recipes.test.ts`), the special motions'
   outcomes included. **A way that leads nowhere** prints the original's message and nudges the eye
   towards it and back, with no page turn and no change of room (`src/book/travel.test.ts`).

### Re-check after checkpoint 2 (owner fixes 8 to 14)

Images and what each proves: `docs/review/2026-12-11-adventure/a2-recheck/README.md`.

- **The picture follows the engine's state, not only its places.** The things layer takes each
  object's number and state (`ThingView`): the lamp lit or not, the bottle full, empty or oily,
  the bird free or in the cage (then it sits on the cage's perch). Objects that start in the well
  house have a home (`HOMES` in `src/book/things.ts`): the keys on the floor inside the door, the
  lamp at the table's end, the food and bottle on the table. An object uses its home only until it
  first leaves it; the book remembers that in the journey (`moved`), and afterwards it lands on the
  floor like anything else. Non-floor places are homes only; nothing else is ever put on them.
- **Objects a room draws itself** are declared on its scene as `fixedObjects` (the grate, the steps
  and the staircase, the snake, the troll). The book shows each only while the engine has it there
  in a state the original describes, so `release bird` takes the snake out of the picture.
- **The object check** (`src/book/placement.test.ts`) builds every room that has objects at the
  start, stands it up, and requires each described object to be drawn by the room or hung on a
  place inside the reader's view, and anything "on the ground" to be on a floor place. Rooms
  beyond the slice whose objects come in phase B are listed in `DRAWN_IN_PHASE_B`; the list must
  be empty at the end of phase B.
- **The assembler's caves** close the back wall when nothing leads ahead (a shrunken mouth there
  read as a passage), cut side ways as short side walls with a tunnel behind them, hang flowstone
  draperies and print walls with vertical flowstone in "orange stone" rooms, and scatter stones,
  cracks and (in flowstone rooms) rimstone pools over every floor. Doorways everywhere are short
  tunnels (a rock collar, a deeper arch, then dark), never a flat black card.
- **A room can lift its own fill** (`fill` on the scene, `Lighting.setRoomFill`): the Hall of the
  Mountain King is far bigger than the lamp's pool, so its fill is raised and warmed.
- **The map** is drawn in pencil (`src/ui/screens/map-sketch.ts`): a small sketch per room chosen
  from its recipe, double-struck lines, a red-pencil loop for "you are here". Connections are
  tried shortest first; one that would cross a drawn line or pass over a room becomes two
  labelled stubs instead.
- **The death page** is a leaf of the book hinged at the spine; it turns over from the words page
  onto the picture and back again when the question is answered.
- **The 350-point game** is a sixth differential script (`full`, 321 commands, seed 1); the engine
  printed exactly what the original printed on the first run.

### Rule books (from the engine report, verified against the C)

| Rule             | Classic                                                                         | Storybook                              |
| ---------------- | ------------------------------------------------------------------------------- | -------------------------------------- |
| Lamp             | 330 turns, 1000 if the player asked for instructions (`init.c` `startup()`)     | 1000 always                            |
| Dwarf knife hits | `ran(1000) < 95 × (dflag − 2)` (`subr.c` `fdwarf`)                              | `ran(1000) < 48 × (dflag − 2)`         |
| Reincarnation    | up to `maxdie` (`init.c`)                                                       | unlimited                              |
| Each death       | −10 in `score()`                                                                | −10                                    |
| Hints            | offered and charged as `checkhints` does (costs 2, 2, 2, 4, 5, 3 for hints 4–9) | a free ladder at the same stuck points |

Batteries add 2500 turns (`main.c`, label 12000). Asking for the instructions costs 5 points
(`hinted[3]`). Only the first five letters of a word count (`weq`, `strncmp(…, 5)`). The original
deletes a save file once it is restored (`main.c`, `unlink(argv[1])`); the book's autosave replaces
that.

### Polish round after checkpoint 3 (owner fixes 19 to 25, 2026-12-19)

Images and what each proves: `docs/review/2026-12-19-adventure/c3-polish/README.md`
(`e2e/polish.spec.ts`, `--grep @polish`).

- **Late rooms are captured in play.** `Adventure.arrange` (a dev hook, `__game.arrange` on the
  play page) sets the reader down with things in hand, object states and scalar fields, then the
  spec plays one real turn, so every frame carries the original's words.
- **The fissure is the page torn in two** (`src/scenes/fissure.ts`). The hall floor is a page on a
  stack of leaves (`BANK`). The two halves follow one tear line, and the gap's cliffs are printed
  with `pageStackFace`. The eye looks down at three quarters from above.
- **The Hall of Mists has a stairwell** (`src/scenes/hall-of-mists.ts`). The hall's floor is raised
  by `FLOOR` with a hole cut in it (`planHoles` on a flap). Steps go down across the view to an
  arched passage. The hall's floor spot sits beyond the well, so nothing is set down over it.
- **One tunnel for every opening** (`passageMouth`, `src/scenes/props.ts`). It is used by arch
  doors, the assembler's back mouths and side passages, and the dressings' wall tunnels.
- **A recipe can widen its floor** (`widen` in `RoomRecipe`). The dragon's canyons (119, 120, 121)
  use 2.3 so the dragon can be drawn huge. The dragon fixture is also drawn at 120 (`alsoAt`),
  where the original lays the body after the kill.
- **Killing the dragon**: the original prints the congratulations and moves the reader to 120 in
  the same turn. The book plays the fall on 119's page with that line first, then turns the page
  (`dragonFalls` in `src/book/game.ts`). A travel act now opens its page when it starts, not when
  it is queued (`lineRevealer`).
- **Two real bugs found by playing it through.** "With what? Your bare hands?" is read with getin,
  not yes(), so the engine waits for a command while not at the command prompt. The book tried to
  autosave there and threw, and its parser rejected "yes". Now `Adventure.canSave` gates the
  autosave, and a line typed then goes to the engine as typed.
- **The beanstalk unfolds in stages** (`buildPlant` in `src/actors/curios.ts`, `beanstalkAct`).
  Pit fixtures may now grow to 2.2× the mouth height, so the gigantic plant climbs out of the
  picture.
- **The closing dims the book** (`closingAct`, `CLOSING_DIM` 0.4, `TextPage.setClosing`). The light
  stays low until the cave closes, and it is restored with a saved journey.

### Open

- **Message 130** prints without an indent in the original but the extracted data carries three
  leading spaces (a glorkz line whose tab was expanded to spaces). The engine corrects it today;
  the extractor should drop that indent instead.
- **Two guard findings need shared files** (not ours to edit in this phase): the provenance guard
  matches one room description in `src/data/long-descriptions.ts` against a fortune that quotes
  the 1977 game ("maze of little twisting passages, all different"); the line is the original's
  own text, so the extracted data needs an allow-list entry in `scripts/guards.config.json` and an
  ADR. The words guard flags "scrabble" in `src/engine/fixtures/all-text.expected.txt`, which is
  the original's message as printed (a verb, "you scrabble around"); the fixtures need an
  exclusion.
- **The screens' unit tests rarely start on this laptop.** In the one run where jsdom loaded in
  time, five map tests failed because their hand-made recipes had no `features` or `page` for the
  new room sketches; the fixtures were completed, but the file has not started since to prove it. jsdom takes about 90 seconds to load
  from `/mnt/e` (measured twice: 88 s and 95 s, almost all of it waiting on the disk), and vitest
  5 gives a worker a fixed 60 seconds to start (`START_TIMEOUT` in its pool runner). The six
  files ran green in the UI agent's earlier runs; the six screens are exercised in a real browser
  by `e2e/slice.spec.ts` (`@slice-extras`). The Hall and bridge jsdom tests share the problem
  here. They should run normally on a Linux file system or in CI.

## Phase C: the Hall and release (checkpoint 4, 2026-12-19)

### What was added

- **Hall integration.** `src/index.ts` is the game module (`mount`, `demo`, `poster`, the 12
  packages); `src/app/app.ts` runs the book through the kit's `GameContext` (saves, appearance,
  pause items Map, Bag, Slots and Hint, results, navigation, Forget my data). The workbench
  (`dev/play.html`) mounts the same module through a stand-in context (`dev/game-host.ts`).
- **Styles stay in the book.** Every rule is scoped to the book's root (`.uf-root`); the look,
  motion and text size are set on that root (`src/ui/look-root.ts`), never on the Hall's `<html>`.
  Escape typed in the empty command line is passed on from the page, because the Hall ignores
  Escape typed in a text box; with a half-typed line it clears the line.
- **Packages and results.** `src/meta/` holds the packages, the per-turn milestone check
  (`observeTurn`, from the engine's state before and after a turn) and the results summary. A
  treasure counts as home the way the original's scoring counts it (in the building, state 0); a
  broken vase never does. XP: the score's event `min(20, score / 18)` and the treasures' event
  `min(10, treasures home)`, inside the Hall's own clamps. The results card is
  `src/ui/screens/results-card.ts`.
- **Saves.** Three Storybook slots (`src/app/saves.ts`, kit key `slots`, version 1), the autosave
  with its `savedAt`, and the migration mechanism tested. The welcome-back line appears when a
  journey is continued within 45 minutes (the original's `latncy = 45`, `wizard.c` line 81), and
  the wizard's word is the original's default, `dwarf` (`wizard.c` line 80).
- **Attract and poster** (`src/app/attract.ts`): the book plays a short journey silently (the
  building, the lamp, xyzzy's riffle, the first light, the bird) and stops drawing out of sight;
  the poster is the dragon's canyon drawn once off screen at the canvas's own size.
- **Owner item 26, the breath of life.** `src/actors/idle.ts` gives every puppet two to four
  hinged loops on seeded, irregular beats (a pose depends on the clock alone, so held captures are
  stable); `src/book/idles.ts` finds them on the page twice a second and runs them, with flowing
  water faces (`flowing` in `src/paper/prints.ts`), pulsing lava glows (`PaperOptions.pulse`) and
  falling drops from about half the dripstone tips (`fallingDrop` in `src/scenes/props.ts`).
  Reduced motion rests everything. The bird's song cue is started by its own beak, so the
  soundtrack sings only for a caged bird carried out of sight. The slain dragon is stilled.
- **Owner item 27.** The pirate's snatch flies only the loot into his chest; his own treasure
  chest is never flown, and the workbench lends him the nugget, diamonds and coins.
- **Fixes found on the way.** The opening question ("Would you like instructions?") was wiped by
  the opening act's lazy page and is now queued after it; a dwarf now stands on the room's real
  floor (it was hidden under the Hall of Mists' raised floor); `GameBook.destroy()` and
  `Stage.dispose()` release the window listener and the renderer; Up and Down walk the command
  history and H asks for a Storybook hint; M, B and H no longer type their letter into the command
  line when a sheet closes.

### Frame rate with the breath of life (laptop GPU, Windows Chrome via Playwright, 1920×1080)

This run was capped at the display's 60 Hz (earlier runs were uncapped), so these show the target
met rather than the headroom:

| Room (item 26)        | Light | Dark |
| --------------------- | ----- | ---- |
| Bird chamber          | 60    | 58   |
| Dragon's canyon       | 60    | 60   |
| Troll bridge          | 60    | 60   |
| Bear's room           | 60    | 60   |
| Hall of Mists (dwarf) | 60    | 60   |
| Waterfall cavern      | 60    | 60   |
| Breath-taking view    | 60    | 60   |

### Tests

666 unit tests (1 skipped) and 14 functional browser tests (`--grep @e2e`: the Storybook start
to the snake, a keyboard-only stretch, death and reincarnation, the maze map label, save and
continue, Classic's opening question both ways, the results card and Play again at two sizes,
both exits, the slots). Capture runs: `@c4`, `@life`, `@life-recording`, `@life-fps`,
`@attract`, `@hall` (needs the Hall's dev server on 5173).

### Known gaps

- ~~Clicking scenery or a dark opening does nothing~~: closed by owner item 28, below.
- The `suspend` reply is the original's demonstration line, although the book autosaves.
- ~~Rooms are never disposed; memory not measured~~: closed by owner item 30, below.
- The differential fixtures need a scratch build of the C outside the repository, and its steps
  are not written down here.
- Six recipe signature names have no builder of their own (the assembler builds those rooms).

## After checkpoint 4: owner items 28 to 30 (2026-12-20)

Checkpoint 4 was approved by the owner with three small gaps to close.

### 28. Clicking scenery and dark openings (prompt 21 §3.5)

- A click on scenery runs `examine <it>`; a click on a dark opening runs its motion word. Both go
  through `GameBook.command`, exactly as if typed, so the line is echoed and the original's rules
  apply. Nothing names or shows the room beyond: the surprise rule holds.
- How a piece knows what it is: rooms label their pieces while building (`RoomBuilder.labelled`,
  `labelAs`, words in `scenes/click-words.ts`), and passage mouths carry their motion word
  (`markWay`). The book uses the first label word the room's own scenery answers to (by name,
  synonym or shared kind). A room with nothing to say about a piece ignores the click.
- Safety: no walking by click in a dark room (where the original can drop you into a pit), and a
  gap (the fissure's jump) is never a click target.
- Coverage, from `rooms/clicks.test.ts` (every room built and read back as a click would):
  **215 marked ways**, every one an exit the room really has; every side and back mouth of an
  assembled cave room is marked; **119 of the 137 rooms with scenery** answer a click on some
  piece of their picture. The other 18 have scenery the picture does not label yet (writing,
  signs, special features in dressings); typing still reaches it.
- The Hall of Mists marks its four ways by the original's travel table (location 15): the far
  mouth `west`, the left opening `left` (south, to the nugget room), the right opening `north`
  and the stairwell `down` (both to the Hall of the Mountain King).
- Browser proof (`@clicks`): a real mouse click on the Hall of Mists' far mouth walks to the
  fissure's east bank (location 17), and a click on the rock there examines it. The journey test
  that finds the cage by clicking now aims only at things (a click on rock would examine it, and
  one on an opening would walk away).

### 29. Name check for "Underfold" (2026-12-20)

Searched Steam, itch.io, the App Store, Google Play and BoardGameGeek, plus the general web, for
"Underfold". **No game, app or board game uses the name.** Nearest names found, none a clash:
_Unfold_ (several unrelated puzzle and photo apps, an itch.io HTML5 game, an escape-room box
series), _Outfolded_ (a 2016 mobile puzzle game), _Sunderfolk_ (a 2025 tactical RPG on Steam),
_Undergod_ (a Steam roguelike). Verdict: clear to use.

### 30. Memory over a long journey

Measured with `@memory` (`e2e/memory.spec.ts`): the whole 350-point game (`full.commands.txt`, 321
lines, with the original's dice replayed through `?replay=full`) played through the book in
Chromium. Every 20 lines it forces a garbage collection and records the JS heap (CDP
`Runtime.getHeapUsage`) and what the renderer holds (`renderer.info.memory`).

| After line | Before: heap MB | Before: geometries | Before: textures | Before: rooms | After: heap MB | After: geometries | After: textures | After: rooms |
| ---------- | --------------- | ------------------ | ---------------- | ------------- | -------------- | ----------------- | --------------- | ------------ |
| 20         | 36.4            | 1,555              | 234              | 12            | 36.7           | 1,615             | 239             | 12           |
| 80         | 67.1            | 2,877              | 416              | 28            | 47.1           | 1,610             | 183             | 12           |
| 160        | 98.1            | 5,321              | 687              | 43            | 52.6           | 1,954             | 283             | 12           |
| 240        | 125.9           | 7,186              | 879              | 61            | 62.3           | 2,439             | 400             | 12           |
| 321 (end)  | 148.9           | 9,346              | 1,100            | 68            | 65.6           | 3,098             | 408             | 12           |

- **Before**, every room ever visited stayed built: memory grew with every new room, about 2 MB of
  heap and 140 geometries each, to 149 MB at the end.
- **The fix:** the book keeps the twelve rooms used most recently and frees the rest
  (`book/free-pieces.ts`, `PaperStock.release`). It never frees the room the reader is in or the one
  the page is turning from. A room revisited is rebuilt from its seed and looks the same. A dwarf's
  pieces are also freed when it leaves; each appearance used to leave one behind.
- **After:** the heap peaks at 66 MB and the room count stays at 12. What still rises late in the
  journey is the size of the late rooms: the repository at the end is the largest page in the
  book. It is not a leak, as two probes show:
  - Into the building and out again, 100 times: heap 18.7 → 18.9 MB, geometries 495 → 496,
    textures 104 → 104.
  - Twenty rooms in a ring (more than are kept, so each round rebuilds every one), five rounds:
    heap 44.2 → 44.9 MB, geometries 1,289 → 1,295, textures 160 → 160.
- The spec holds these as budgets: at most 12 rooms, the heap under 90 MB, geometries under 4,500,
  and the two probes flat. Frame rate was not re-measured: the change touches building and freeing
  rooms, not the frame loop.
- Cost: a forgotten room, revisited, is built again like a first visit, behind its page turn.

### Tests (after items 28 to 30)

The affected unit suites (`src/rooms`, `src/scenes`, `src/book`, `src/paper`, `src/actors`,
`src/app`: 489 tests, including the 4 new click tests) and all 15 functional browser tests
(`@e2e`, now with `@clicks`) pass. `@memory` (3 tests) passes. tsc, ESLint and Prettier are clean
on every changed file.
