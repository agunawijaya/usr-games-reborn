# Underfold: architecture

This file is for the programmer who will change Underfold next. It says where everything lives,
how a command travels from the command line to the picture, and how to change the pictures, the
sounds and the rules without breaking the proof that the engine matches the 1977 program.

## Overview

Underfold is a native game in the Hall, written in strict TypeScript. The rules are a pure engine
with no DOM: a port of the original C program, checked line by line against its output. The picture
is a pop-up book made of cut paper in three.js 0.169.0 on WebGL 2 (`ExtrudeGeometry` card, procedural
paper textures painted on canvases at start-up). Sound is synthesised live with WebAudio, so the game
ships no audio files and no raster images.

Run it with `corepack pnpm --filter @usr-games/game-adventure dev` (port 5300, strict port).

## Module map

```mermaid
flowchart LR
  index["src/index.ts<br/>GameModule"] --> app["src/app/app.ts<br/>UnderfoldApp"]
  index --> attract["src/app/attract.ts<br/>demo and poster"]
  app --> book["src/book/game.ts<br/>GameBook"]
  app --> screens["src/ui/screens/<br/>title, settings, map, hints, results"]
  app --> meta["src/meta/<br/>packages, milestones, results"]
  book --> engine["src/engine/<br/>the 1977 rules"]
  book --> parser["src/parser/<br/>phrases, chips, did you mean"]
  book --> rooms["src/rooms/<br/>recipes, assembler, scenery"]
  book --> stage["src/book/book.ts<br/>stage, pages, rooms"]
  book --> page["src/ui/page.ts<br/>the text page"]
  stage --> scenes["src/scenes/<br/>signature rooms, props"]
  stage --> paper["src/paper/<br/>cut card, hinges, palette"]
  scenes --> actors["src/actors/<br/>puppets and their idles"]
  rooms --> scenes
  book --> audio["src/audio/<br/>SoundBook, cues, regions"]
  engine --> data["src/data/<br/>generated from glorkz"]
  parser --> data
```

| Path           | Responsibility                                                                                                                                                                                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts` | The Hall's contract: `mount`, `demo`, `poster`, `achievements` (the twelve packages).                                                                                                                                                                                                                                           |
| `src/app/`     | `UnderfoldApp`: title, journeys, saves, settings, pause menu, results. `attract.ts` is the Hall's showcase; `progress.ts` keeps packages and milestone memory; `saves.ts` names the saved shapes and the slot sheet's data; `welcome-back.ts` is the 45-minute aside and the wizard's word; `report.ts` builds the Hall result. |
| `src/engine/`  | A port of `main.c`, `subr.c`, `vocab.c`, `done.c` and `init.c`. No DOM. Resumable, seeded through an injected random source. Emits events.                                                                                                                                                                                      |
| `src/data/`    | Typed modules written by the extractor from the original's data file. Committed; each file carries the BSD notice.                                                                                                                                                                                                              |
| `src/parser/`  | Turns a typed or picked line into an engine line, a scenery answer, a "did you mean" or a meta action.                                                                                                                                                                                                                          |
| `src/rooms/`   | Room recipes (`recipes/`), the assembler (`assemble.ts`), dressings for signature rooms, scenery answers, Storybook hint ladders.                                                                                                                                                                                               |
| `src/scenes/`  | Hand-built signature rooms and the shared props, terrain and builder helpers they use.                                                                                                                                                                                                                                          |
| `src/actors/`  | The puppets: dwarf, pirate, bird, snake, dragon, troll, bear, axe, treasures and everyday objects, each with its idle loops.                                                                                                                                                                                                    |
| `src/paper/`   | Paper stock: palette (light and dark, designed apart), textures, printed faces, cut card, hinge motion.                                                                                                                                                                                                                         |
| `src/stage/`   | Renderer, book clock, camera framings, lighting rig, page surfaces, WebGL 2 check.                                                                                                                                                                                                                                              |
| `src/book/`    | `GameBook` (the glue), `act.ts` (the director), `travel.ts`, `moments.ts`, `ambush.ts`, `carry.ts`, `things.ts`, `places.ts`, `idles.ts`, `soundtrack.ts`, `apply-settings.ts`.                                                                                                                                                 |
| `src/story/`   | The original's text as the book sets it (`text.ts`) and the book's own world state (`world.ts`, `commands.ts`).                                                                                                                                                                                                                 |
| `src/audio/`   | `SoundBook` (synthesis), `synth.ts` (building blocks), `cues.ts` (the eleven cues), `regions.ts` (ambience per region).                                                                                                                                                                                                         |
| `src/ui/`      | The text page, the paper tag, the bag, overlays and every HTML screen (`ui/screens/`).                                                                                                                                                                                                                                          |
| `src/meta/`    | The twelve packages, the milestones that earn them, the results summary and its XP events.                                                                                                                                                                                                                                      |
| `tools/`       | The extractor (`extract-glorkz.ts`), its parser and emitter, and the parser's own test.                                                                                                                                                                                                                                         |
| `dev/`         | Workbench pages: `play.html` (a live journey with query options), `atelier.html` (plates for review), `index.html`.                                                                                                                                                                                                             |
| `e2e/`         | Playwright specs, each tagged for one review or check (see Tests).                                                                                                                                                                                                                                                              |

## The turn path

A line from the reader becomes one engine turn, and the turn becomes what the reader sees and hears.

```mermaid
flowchart LR
  input["ui/page.ts<br/>typed line, chip or scene click"] --> command["book/game.ts<br/>command()"]
  command --> gate{"A yes or no question,<br/>or not at the prompt?"}
  gate -- yes --> raw["the line as typed"]
  gate -- no --> interpret["parser/interpret.ts"]
  interpret -- engine --> play["play(): engine.input(line)"]
  interpret -- scenery --> answer["answerScenery(): our words"]
  interpret -- unknown or meta --> say["the page says why"]
  raw --> play
  play --> turn["engine/adventure.ts<br/>Turn: text, events, awaiting"]
  turn --> after["afterTurn()"]
  after --> things["book/things.ts<br/>objects follow the engine"]
  after --> moments["book/moments.ts<br/>momentsFor(facts)"]
  after --> travel["book/travel.ts<br/>page turn, riffle, glide"]
  after --> words["ui/page.ts<br/>the original's words"]
  after --> autosave["onSave when awaiting is command"]
  turn --> hook["app/app.ts afterTurn()<br/>progress, packages, finish"]
```

Step by step:

1. `ui/page.ts` submits the line (Enter, a chip, or a word from a scene click's tag).
2. `GameBook.command()` (`src/book/game.ts`) skips any unfolding still running, echoes the line,
   and sends it straight to the engine if a yes or no is awaited or the engine is not at the command
   prompt (`engine.canSave` is false). Otherwise `interpret()` decides.
3. An `engine` meaning goes to `play()`, which records magic words the reader used (for the
   suggestion list), asks the engine for a `Turn`, and counts it.
4. `afterTurn()` stocks the room with the objects the engine now has there (`book/things.ts`) when
   the turn did not move the reader, shows each event (sound and picture) and asks
   `momentsFor` whether a signature moment fits (`book/moments.ts`).
5. A move between rooms plans a travel act: the page turns, the camera glides over blank paper, or a
   magic word riffles the pages (`travel.ts`, `travelStyle`).
6. The app's `afterTurn()` (`src/app/app.ts`) updates progress and packages, and when the journey
   has ended (`game-over`) reports it to the Hall once and shows the results card.
7. If the engine is at the command prompt, `onSave` writes the journey to the kit's save slot.

Every change to the picture goes through the director (`book/act.ts`). One act plays at a time on
the book clock, acts are queued as factories so their setup never shows early, and any key or click
skips to the finished state.

## State machine

The screens and the journey, as the app sees them. Within a journey, the book's own states (reading,
unfolding a room, the dwarf's throw) are acts on the director rather than separate screens.

```mermaid
stateDiagram-v2
  [*] --> Title
  Title --> Settings: Settings
  Settings --> Title: Done
  Title --> Hall: Back to the Hall
  Title --> Reading: New journey or Continue
  Title --> Slots: Slots
  Slots --> Title: Close
  Slots --> Reading: Load a slot
  Reading --> Unfolding: a command runs
  Unfolding --> Reading: settled or skipped
  Reading --> Dying: a death
  Dying --> Reading: yes, woke in the building
  Dying --> Results: no, or the last life in Classic
  Reading --> Closing: last treasure home
  Closing --> Repository: the pages riffle
  Repository --> Results: the blast ends the game
  Reading --> Results: quit
  Results --> Reading: Play again
  Results --> Title: Game menu
  Results --> Hall: Back to the Hall
```

Facts behind the diagram:

- `Dying` shows the death page (`ui/screens/death-page.ts`), then the engine's question. The
  answer is given back to the engine with `answer(yes)` (`app.ts`, `onDeath`).
- `Results` is shown after a delay (`RESULTS_DELAY_MS`, 1.2 s, or 0.3 s with reduced motion) so the
  last page can be read first. The journey's save is cleared when the game reports `game-over`.
- `Closing` dims the book (`CLOSING_DIM`, 0.4) and holds the light low until the cave closes.

## Engine

`src/engine/adventure.ts` is the public face: `Adventure` is fed one line at a time with
`input(line)` and returns a `Turn` (the characters the original would print, the events the book
draws, and what the game waits for: `command`, `yes-no` or another question).

- **Ports.** `loop.ts` is `main.c`'s command loop, with one `case` per Fortran label (`labels.ts`
  names them). `actions.ts` is the verbs (`subr.c` trsay, trtake, dropper, tropen and the rest).
  `motion.ts` is movement, `dwarves.ts` the dwarves and the pirate, `hints.ts` the original's hints,
  `endgame.ts` scoring, death, reincarnation and the closing, `io.ts` the yes-or-no reads.
  `vocabulary.ts` follows `vocab.c` (only the first five letters of a word count).
- **State.** `world.ts` holds the globals of `hdr.h` and `init.c`: the places, the object
  bookkeeping (carry, drop, move, put) and every field the save writes down.
- **Rules.** Everything that differs between the two styles is one table, `rules.ts`:

| Rule                   | Classic                                      | Storybook                                                                |
| ---------------------- | -------------------------------------------- | ------------------------------------------------------------------------ |
| Lamp                   | 330 turns; 1000 after "yes" to instructions  | 1000 turns                                                               |
| Dwarf knife hit chance | 95 per thousand for each step of `dflag − 2` | 48 per thousand for each step (`STORYBOOK_KNIFE_HIT_PER_MILLE_PER_STEP`) |
| Reincarnation          | up to three lives                            | unlimited                                                                |
| Points per death       | 10                                           | 10                                                                       |
| Hints                  | asked for and charged, as `checkhints` does  | announced for free (`hint-available` event)                              |
| Points for hints       | charged                                      | not charged                                                              |

The engine asks `rules` and never checks which style it is in.

- **Randomness.** The engine takes a `RandomSource` (`ran(range)`, `world.ts`). Normal play uses the
  kit's seeded generator (`createRng`, `restoreRng`), so a journey with the same seed plays the same
  way, and the differential test replays the original's own numbers.
- **Events.** `events.ts` lists what happened (moved, took, dropped, knife, dwarf-appears,
  dwarf-killed, died, reincarnated, lamp, magic and others). The engine decides the rules; the
  book and the app only listen.
- **Save.** `engine.save()` writes a `SavedGame` (`version: 1`, the rule book's id and the named
  scalar and array fields). It may be called only at the command prompt. See
  [ADR 0003](adr/0003-save-format.md).

## Parser and scenery

- `parser/interpret.ts` first asks whether the line is empty, a meta request (help, hint), a
  scenery question or an engine line. Engine lines are reduced to the original's verb and object
  through `lexicon.ts`, which is the only place that knows the original vocabulary.
- `parser/tables.ts` holds our own wording of how people type: articles, synonyms, directions,
  "north east" folded into `ne`, abbreviations.
- `parser/distance.ts` is Damerau-Levenshtein distance. `suggest.ts` offers "did you mean" from
  the words in reach (things in the room and what the room mentions) and the curated verbs.
  Secret words join the pool only after the reader has typed them (`isRevealed`).
- `parser/complete.ts` (autocomplete) and `parser/chips.ts` (word chips, shown only when a chip
  could do something here) use the same `ParseContext`, which `GameBook.parseContext()` builds from
  the engine's view of the room.
- **Scenery answers** (`rooms/scenery.ts`) are entries in a room's recipe: a name, its synonyms and
  an answer for each verb. Shared kinds (rock, dripstone, water, mud, wall) have deterministic
  variants. `rooms/coverage.test.ts` requires every noun in the original's room text to resolve to an
  object, a scenery entry or an ignore entry with a reason (`rooms/coverage-words.ts`).
- **Clicks on the picture** (prompt 21 §3.5). While a room is built, `RoomBuilder.labelled` and
  `labelAs` tag each piece with the scenery words it answers to (`scenes/click-words.ts`, most
  specific first), and `markWay` tags each dark passage mouth with the motion word that walks
  through it. `GameBook.pick` raycasts the click and walks up from the piece hit (`clickTarget`):
  a thing's cutout opens its tag; a way runs the motion word; scenery runs `examine` on the first
  word the room's own scenery knows (`clickedSceneryName`). A click only ever types a line the
  reader could have typed, so it shows nothing of the next room. It walks nowhere in the dark, and
  gaps are never marked as ways. `rooms/clicks.test.ts` builds every room and checks the marks.

## Rooms

Each of the 140 locations has one recipe in `src/rooms/recipes/` (the drafts are split into
`part-a-*` for locations 1 to 70 and `part-b-*` for 71 to 140). `recipes/index.ts` joins them and
refuses a duplicate location.

A recipe (`rooms/recipe.ts`, `RoomRecipe`) is plain data: the original's location number, the
heading in our words, the region (one of sixteen, each with its own paper and light), the page
(`surface` or `cave`), the shape and size, widening for big rooms, the features the text mentions,
the openings for the exits, the drop spots for objects, the scenery entries, optional ignore
entries, the signature name, how many seeded variants a looping room draws, and its place on the
pencil map.

`rooms/scenes.ts` decides how each location is drawn:

1. If the recipe has no signature, or the signature has no hand-built builder, `assembleRoom` draws
   the room from the recipe with the parts kit (`rooms/assemble.ts`).
2. A signature name with a hand-built builder in `SIGNATURES` is drawn by that scene in
   `src/scenes/`. Nine rooms are hand-built: the end of the road, the well house, the well house
   interior, the grate, the fissure, the Hall of Mists, the Hall of the Mountain King, the troll
   bridge (and its far side), and the breath-taking view.
3. A signature name with an entry in `DRESSINGS` (`rooms/dressings.ts`) is assembled and then has
   its own pieces laid over it. `DRAWS_ITS_OWN` lists the features a dressing replaces.

The signature names in the recipes are 30 in all: nine hand-built, fifteen dressed, and six
(`below-grate`, `bird-chamber`, `dark-room`, `dragon-canyon`, `fissure-west`, `vending-machine`) that
only name a recipe: the assembler builds those rooms from their features like any other (the
bird chamber, the dragon's canyon and the vending machine draw their creatures and objects as
fixtures and things).

The book builds a room the first time the reader enters it and keeps the twelve used most
recently (`ROOMS_KEPT` in `book/game.ts`). An older room is taken off the page and its pieces are
freed (`book/free-pieces.ts`; `PaperStock.release` drops its own materials and textures and keeps
the shared plain papers and the grain). Coming back rebuilds it from the same seed, so it looks the
same. The things' cutouts are not freed with a room: they move with the reader.

### How to add or change a room recipe

1. Find the location's entry in `src/rooms/recipes/part-a-*.ts` or `part-b-*.ts`, or add a new
   one to the matching region file. Each location appears once.
2. Set the heading in our words, the region, page, shape and size, and the `map` position.
3. List `features` only from the kinds in `FeatureKind` (`rooms/recipe.ts`). A new kind needs a
   builder in `assemble.ts` before it is used.
4. Add `openings` for each exit the room's text mentions, and `spots` for where objects lie.
5. Add a `scenery` entry for every noun the text names that the reader could look at, with an answer
   for each verb it should handle. Use `ignore` only with a reason.
6. Run `recipes.test.ts` (every travel destination has a room) and `coverage.test.ts` (every noun
   resolves). Then `placement.test.ts` if the room has objects at the start.
7. If the room should be hand-built, add a builder under `src/scenes/` and register it in
   `SIGNATURES` in `rooms/scenes.ts`. Put its anchors and drop spots in the scene, not the recipe.

## Pieces, puppets and the breath of life

- **Card.** `paper/cut.ts` cuts a flat outline into card with a lighter core on the cut edge
  (`cut`, `ellipse`, `FOLIO`). `paper/hinge.ts` gives every piece its pop-up: `springUp`, `PopUp`
  and the easing curves. `paper/materials.ts` is the stock; every material remembers the colour it
  was cut from, so a change of appearance recolours the book without rebuilding any piece.
- **Hanging pieces.** `RoomBuilder.hangFrom` glues each dripstone to a ceiling piece's face. The
  anchoring test (`scenes/anchoring.test.ts`) checks every hero room.
- **Puppets.** Each creature builds its own card parts with pins (`actors/`). Their loops are
  given to `giveIdle` in `actors/idle.ts`: `blinking`, `swinging`, `glancing` and `breathing`
  (seeded, irregular timing). `book/idles.ts` runs them each frame for everything on the page; it
  also flows water and lava (`flowing` in `paper/prints.ts`) and pulses glows. Reduced motion calls
  `rest` and everything stands still.
- **Objects.** `book/things.ts` hangs each object's cutout on a place in the room. `HOMES` gives the
  well house's keys, lamp, food and bottle their places until they first leave them (the `moved`
  list in the save).

## Where visuals are defined

| Visual                                       | Defined in                                                       | Change it by                                                                         |
| -------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Paper colours, light and dark                | `src/paper/palette.ts` (two columns, designed apart)             | Edit the column; never derive one from the other                                     |
| Paper grain and printed faces                | `src/paper/textures.ts`, `src/paper/prints.ts`                   | Add a painter in `prints.ts`; tint comes from the material                           |
| Cut card, edges, layers                      | `src/paper/cut.ts`, `src/paper/materials.ts`                     | Thickness and core colour in `cut.ts`                                                |
| Pop-up motion                                | `src/paper/hinge.ts`                                             | Spring, easing and settle in `springUp` and `PopUp`                                  |
| Lamp, sun, moon, fill, haze                  | `src/stage/lighting.ts` (`setPitchDark`, `setRoomFill`)          | The rig per setting; `REGION` character in `audio` is separate                       |
| Camera framings and the page turn            | `src/stage/camera.ts`, `src/book/travel.ts`                      | `blendFraming`, `arcedFraming`, `placedFraming`; `TURN_ARC`                          |
| Rooms                                        | `src/rooms/recipes/`, `assemble.ts`, `scenes/`                   | See "How to add or change a room recipe"                                             |
| Shared props (trees, rocks, arches, tunnels) | `src/scenes/props.ts`                                            | `passageMouth` is the one tunnel every opening uses                                  |
| Ground and ledges                            | `src/scenes/terrain.ts`                                          | Raised floors and drops                                                              |
| Creatures and objects                        | `src/actors/*.ts`                                                | Each file builds one creature; `objects.ts`, `treasures.ts` and `curios.ts` the rest |
| Creature motion at rest                      | `src/actors/idle.ts`, `src/book/idles.ts`                        | Loops in `idle.ts`; which loops run in `idles.ts`                                    |
| Signature moments                            | `src/book/moments.ts`, `src/book/ambush.ts`, `src/book/carry.ts` | `momentsFor` chooses; each `...Act` plays it                                         |
| Text page                                    | `src/ui/page.ts`, `src/ui/styles.css`, `src/ui/screens.css`      | Markup and styles; the room's words come from `src/story/text.ts`                    |
| Map sketch                                   | `src/ui/screens/map-sketch.ts`                                   | Pencil marks per room; `map-page.ts` lays them out                                   |
| Results card                                 | `src/ui/screens/results-card.ts`                                 | The colophon leaf and its treasure tokens                                            |

The Hall's appearance is passed into `GameBook` by `app.ts` and applied to the lighting rig; both
palettes are designed by hand in `palette.ts`. Reduced motion is decided in `app.ts`
(`reducedMotion()`, from the reader's setting, the Hall and the `?motion=reduce` workbench option) and
applied by `apply-settings.ts`.

## Where sounds are defined

Every sound is synthesised in `src/audio/soundbook.ts` from `synth.ts` building blocks (oscillators,
generated noise, filters and envelopes). There are no samples.

| Sound                               | Defined in                                  | Plays when                                                                     |
| ----------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------ |
| Region ambience (wind, echo, drips) | `src/audio/regions.ts` (`REGION_CHARACTER`) | A room is reached; `ambienceFor` picks the water and drip kind from the recipe |
| Fold (a room rises)                 | `src/audio/cues.ts` `fold`                  | `Soundtrack.arrive`                                                            |
| Page turn                           | `src/audio/cues.ts` `page-turn`             | A move between rooms                                                           |
| Bag                                 | `src/audio/cues.ts` `bag`                   | An object is taken or dropped                                                  |
| Treasure glint                      | `src/audio/cues.ts` `treasure-glint`        | A treasure is taken                                                            |
| Lamp stutter                        | `src/audio/cues.ts` `lamp-low`              | The lamp reaches its low state; `follow` keeps it going                        |
| Dwarf steps                         | `src/audio/cues.ts` `dwarf-steps`           | A dwarf appears                                                                |
| Axe                                 | `src/audio/cues.ts` `axe`                   | A knife is thrown                                                              |
| Puff                                | `src/audio/cues.ts` `puff`                  | A dwarf is killed                                                              |
| Magic riffle                        | `src/audio/cues.ts` `magic-riffle`          | A magic word moves the reader                                                  |
| Bird song                           | `src/audio/cues.ts` `bird-song`             | The bird is caged; it sings while it lasts                                     |
| Rumble                              | `src/audio/cues.ts` `rumble`                | The cave closes                                                                |

`src/book/soundtrack.ts` maps engine events to these cues (`Soundtrack.event`), moments to cues
(`Soundtrack.moment`), and the lamp and the bird to the continuous sounds (`Soundtrack.follow`).
Volumes come from the Hall (`app.ts`, `apply()`): the kit's volume and mute scale the book's own
three sliders, which are overall, ambience and page effects.

## Hall integration

- **Contract.** `src/index.ts` exports `mount`, `demo`, `poster` and `achievements`
  (`UNDERFOLD_PACKAGES`). `mount` builds `UnderfoldApp`, which waits for its first screen.
- **Packages.** Twelve, in `src/meta/packages.ts`: six core, four extra, two rare. `milestones.ts`
  decides which were earned on each turn from the engine's events and a small memory
  (`MilestoneMemory`). `Progress` (`src/app/progress.ts`) keeps what was earned and calls
  `context.installPackage` once per package.
- **Results.** `src/app/report.ts` makes the Hall's `GameResult`: `win` when the cave closed or
  the repository blew, `loss` after a death with no lives left, and `quit` otherwise. The stats are
  treasures home, deaths, turns and hints. `src/meta/results.ts` builds the XP events: a score event
  of the score divided by 18 (at most 20) and a treasure event of one per treasure home (at most 10),
  with the Hall clamping the session to 30.
- **Pause menu.** Map and Bag always; Slots and Hint in Storybook only (`app.ts`, `pauseMenuItems`).
- **Settings.** `SettingsValues` in `src/ui/screens/settings.ts`, stored under the `settings` key.
- **Demo and poster.** `src/app/attract.ts` plays a short scripted journey (`DEMO_SCRIPT`) for the
  attract mode and draws the dragon poster off screen.
- **Catalog.** `games/adventure/manifest.json` is the native manifest (title, packages, emblem,
  man page); the Hall's `apps/hall/src/catalog/catalog.json` points at it, and it loads
  `src/index.ts`. `src/meta/manifest.test.ts` keeps the manifest's packages equal to the game's.

## Saves

Kit save slots, all versioned at 1 and with no migrations yet, under the game's scope (`app/app.ts`,
`app/saves.ts`):

| Key          | Holds                                                                               | Written                                                         |
| ------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `journey`    | `Journey                                                                            | null`(the whole run, with`savedAt`)                             | After each turn at the command prompt; cleared when a game ends |
| `slots`      | `SlotsSave`: three entries (name, room, score, turns, the journey and the progress) | Storybook only, when the reader saves, renames or clears a slot |
| `map-labels` | the reader's labels on the map, by location                                         | When a label is written                                         |
| `settings`   | `SettingsValues`                                                                    | When a setting changes                                          |
| `progress`   | the packages earned and milestone memory                                            | When a turn changes a package or the memory                     |

The format and its limits are in [ADR 0003](adr/0003-save-format.md).

## Dev workbench and query options

`dev/play.html` runs a live journey. Its query options are `DevOptions` in `src/app/app.ts`:
`?mode=storybook|classic` starts at once, `?fresh` starts a new journey, `?seed=` sets the seed,
`?script=a|b` plays lines and skips each, `?tour` forces the first-journey tour, `?motion=reduce`
forces reduced motion, `?replay=full` replays the original's dice for the 350-point game (so
`full.commands.txt` plays out as it did in C), and `hooks` exposes `window.__game` and
`window.__ready` for Playwright (`clickAt(x, y)` says what a click there would do; `memory()`
reports what the renderer holds and how many rooms are built).
`dev/atelier.html` shows the review plates (`?plate=road|mists|king|troll|cast|hoard|turn-down`).
Neither option is read by the Hall.

## Tests

Unit tests run under the root Vitest (the `adventure` project in `vitest.config.ts`) in Node, with a
stub canvas from `src/test/paper-canvas.ts`.

| Test                                       | Command                                                                          | What it proves                                                                                                                                     |
| ------------------------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine rules and the port                  | `corepack pnpm exec vitest run --project adventure src/engine`                   | Rule books, labels, verbs, dwarves, endgame                                                                                                        |
| Differential test against the 1977 program | same, `src/engine/differential.test.ts`                                          | Six scripted games print exactly what the original printed, character for character (`src/engine/fixtures/`)                                       |
| Every long, short and message text         | same, `src/engine/all-text.test.ts`                                              | The engine prints the data's text exactly                                                                                                          |
| Data counts                                | same, `src/data/data.test.ts`                                                    | Section counts match the source (140 long, 65 short, 741 travel entries, 298 words, 53 objects, 199 messages, 9 ranks, 8 hints, 32 magic messages) |
| Extractor parser                           | same, `tools/glorkz-parser.test.ts`                                              | The glorkz reader handles the file as the original reads it                                                                                        |
| Parser                                     | same, `src/parser/parser.test.ts`                                                | Phrases, synonyms, did you mean, unknown word against not here, secret words                                                                       |
| Recipes                                    | same, `src/rooms/recipes.test.ts`                                                | Every location has a recipe; every destination has a room                                                                                          |
| Scenery coverage                           | same, `src/rooms/coverage.test.ts`                                               | Every noun in the room text resolves                                                                                                               |
| Anchoring                                  | same, `src/scenes/anchoring.test.ts`                                             | Hanging pieces are glued to a ceiling and not too long for their opening                                                                           |
| Object placement                           | same, `src/book/placement.test.ts`                                               | Every described object is drawn or placed where the reader can see it                                                                              |
| Things and travel                          | same, `src/book/things.test.ts`, `src/book/travel.test.ts`                       | Object states and homes; a way that leads nowhere                                                                                                  |
| Moments and milestones                     | same, `src/book/moments.test.ts`, `src/meta/milestones.test.ts`                  | Which moment fits a turn; which package a turn earns                                                                                               |
| Packages, results and progress             | same, `src/meta/packages.test.ts`, `results.test.ts`, `src/app/progress.test.ts` | Package list, rank and XP formulas, memory                                                                                                         |
| Saves and slots                            | same, `src/app/saves.test.ts`, `src/engine/rules.test.ts`                        | A journey round-trips through the kit; a newer save is kept on disk; a slot loads the journey it saved                                             |
| Welcome back                               | same, `src/app/welcome-back.test.ts`                                             | The 45-minute window and the wizard's word, answered once                                                                                          |
| Idle loops and sound                       | same, `src/actors/idle.test.ts`, `src/audio/soundbook.test.ts`                   | Loops return to rest; the sound graph builds                                                                                                       |
| Clicks on the picture                      | same, `src/rooms/clicks.test.ts`                                                 | Every drawn mouth walks its own exit and never a gap; most rooms answer a click on their scenery                                                   |
| Screens                                    | same, `src/ui/screens/*.test.ts`                                                 | Settings, title, onboarding, map, hints, bag, death page                                                                                           |

Some screen tests load jsdom, which takes most of a minute to start from `/mnt/e` on this laptop (see
NOTES.md). They run normally on a Linux file system or in CI.

Playwright specs live in `e2e/`. Each is tagged for one review, and `--grep` picks the tag. Run them
one at a time: the book is GPU-heavy and the config uses one worker.

| Tag                                           | Spec              | Purpose                                              |
| --------------------------------------------- | ----------------- | ---------------------------------------------------- |
| `@smoke`                                      | `smoke.spec.ts`   | The page opens and a line is played                  |
| `@capture`                                    | `capture.spec.ts` | Review frames and a frame-stepped recording          |
| `@hero`                                       | `hero.spec.ts`    | Checkpoint 1 hero frames (both looks)                |
| `@slice`, `@slice-extras`, `@slice-recording` | `slice.spec.ts`   | Checkpoint 2 vertical slice and its screens          |
| `@recheck`                                    | `recheck.spec.ts` | Re-check after checkpoint 2                          |
| `@mustfix`                                    | `mustfix.spec.ts` | Phase B must-fix items                               |
| `@phaseb`                                     | `phaseb.spec.ts`  | Phase B review images                                |
| `@polish`                                     | `polish.spec.ts`  | Checkpoint 3 polish round, played through the engine |
| `@moments`                                    | `moments.spec.ts` | Each signature moment, frozen part-way through       |
| `@life`, `@life-recording`                    | `life.spec.ts`    | The breath of life, room by room                     |
| `@attract`                                    | `attract.spec.ts` | The Hall's attract book and the poster               |
| `@e2e`, `@clicks`                             | `clicks.spec.ts`  | A real click walks through an opening and examines   |
| `@memory`                                     | `memory.spec.ts`  | Memory over the 350-point game and two leak probes   |

The `smoke` and `capture` scripts are in `package.json`:
`corepack pnpm --filter @usr-games/game-adventure smoke` and `... capture`. The config is
`playwright.config.ts`; it starts the dev server on 5300 if it is not running.

Repository checks that cover this game: `corepack pnpm check:provenance` (every new line is ours, and
the extracted data is the only place the original's text lives), `corepack pnpm check:words`,
`corepack pnpm check:mermaid` (this file and the others in `docs/`), and `corepack pnpm check:raster`.

## Kit candidates

- `src/parser/distance.ts` (Damerau-Levenshtein distance for "did you mean") could serve any
  typed-command game.
- `src/paper/cut.ts` and `src/paper/hinge.ts` (cut card and pop-up motion) could serve other paper
  or book games.

The wave's kit owner decides whether either moves into `packages/kit`.
