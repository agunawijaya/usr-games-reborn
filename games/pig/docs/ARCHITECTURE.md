# Oinkway — architecture

For programmers who will change this game later. Oinkway is native to the Hall: it runs in the
Hall's page, reports to the Hall through the kit's context, and draws its farm on one Canvas 2D
sheet with DOM panels on top (see [ADR 0001](adr/0001-farm-in-canvas-2d.md)). The engines are pure
TypeScript with no DOM and no clock; the only randomness is the kit's seeded RNG.

## Overview

A native game with two modes of play under one title: Pig Latin (Eavesdrop, Decode, Encode,
Secret Notes, Daily Gossip) and the dice game Pig. Rendering is Canvas 2D on a 1920 × 1080 sheet,
with menus, pages and results as HTML scaled over it. Sounds are synthesised; no audio files,
no network requests.

## Module map

```mermaid
flowchart LR
  index["src/index.ts<br/>GameModule"] --> app["src/app/app.ts<br/>OinkwayApp"]
  index --> demo["src/play/demo.ts<br/>attract mode"]
  index --> poster["src/render/poster.ts<br/>key art"]
  app --> menus["src/app/menus.ts<br/>menus, pages, settings"]
  app --> saves["src/app/saves.ts<br/>versioned slots"]
  app --> runs["src/play/*-run.ts<br/>eavesdrop, drill, dice, notes"]
  app --> results["src/ui/results.ts<br/>results card"]
  app --> modes["src/modes/<br/>packages, records, album"]
  runs --> stage["src/play/stage.ts<br/>canvas + sheet"]
  runs --> sound["src/play/sound.ts"]
  stage --> scenes["src/render/scenes.ts<br/>every screen's yard"]
  scenes --> farm["src/render/farm.ts"]
  scenes --> props["src/render/props.ts"]
  scenes --> chars["src/render/characters/"]
  modes --> engine["src/engine/<br/>pure rules"]
  runs --> engine
  engine --> latin["src/engine/latin/<br/>pigout, decode, vocab"]
  engine --> dice["src/engine/dice/<br/>rules, game, players, optimal"]
  engine --> gossip["src/engine/gossip/<br/>mystery, cast, stories"]
  app --> kit["@usr-games/kit<br/>rng, daily, saves, packages"]
```

| Path           | Responsibility                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `src/index.ts` | The kit contract: `mount`, `demo`, `poster`, `achievements`                                                      |
| `src/app/`     | Game menu, pages, settings, the results hand-off to the Hall, saves                                              |
| `src/play/`    | The live runs: Eavesdrop, Decode and Encode, Secret Notes, Pig; the stage, sound, attract mode                   |
| `src/engine/`  | Rules and generators with no DOM: Pig Latin, the gossip mystery, the dice game and its players                   |
| `src/render/`  | Everything drawn: the farm, the characters, props, dice, words, key art, colour looks                            |
| `src/ui/`      | DOM helpers, results card, the two stylesheets                                                                   |
| `src/modes/`   | Packages, the records updaters, the album                                                                        |
| `src/data/`    | Generated data: the vocabulary pack and the optimal-play tables (`hold-table.data.ts`)                           |
| `src/lib/`     | Helpers that could move into the kit (see Kit candidates)                                                        |
| `scripts/`     | `build-vocab.ts`, `hold-table.ts`, `dice-sim.ts`; `peek.ts`, `tour.ts`, `tour2.ts` open the workbench for a look |
| `dev/`         | The workbench: the page the browser runs and the scene list for the hero frames                                  |
| `e2e/`         | The Playwright hero-frame spec and the port numbers                                                              |

## State machines

### Eavesdrop

```mermaid
stateDiagram-v2
  [*] --> Intro: round starts
  Intro --> Line: first line
  Line --> Gap: line finished
  Gap --> Line: next line
  Line --> Quiz: round's six lines done
  Quiz --> Quiz: next question
  Quiz --> React: answer chosen
  React --> Intro: next round
  React --> Finale: round five done
  Finale --> [*]: back to the results
```

Question and answer state lives in `EavesdropRun` (`src/play/eavesdrop-run.ts`). The speed of
each round is `1 + speedStep × round`, where the step is 0.4 Lively and 0.2 Gentle. Replays
(`A`) are counted per game and capped at two.

### Dice turn

```mermaid
stateDiagram-v2
  [*] --> Deciding: turn starts
  Deciding --> Rolling: roll (you, or an animal's choice)
  Rolling --> AfterRoll: dice land, nothing lost
  AfterRoll --> Deciding
  Rolling --> Bust: a losing roll
  Bust --> Deciding: next seat
  Deciding --> Held: hold
  Held --> Deciding: next seat
  Rolling --> Won: a hold reaches the target
  Won --> Over: results
```

Phases are in `DiceRun` (`src/play/dice-run.ts`); the rules (`src/engine/dice/rules.ts` and
`game.ts`) decide what a roll does, so the run only plays out what the engine has already
decided. Animals pause for a moment before choosing: the hen dithers, the goat barely stops, the
fox ponders.

## Engine

- **Pig Latin translator** (`src/engine/latin/pigout.ts`): a port of the Berkeley `pigout` rules.
  `translate(line, 'berkeley')` keeps the original's quirks; `{ endOfText: 'drop' }` reproduces the
  original's loss of a final word.
  Words are ASCII letters only; a word over 1,024 letters stops with "ate too much!" (the
  Secret Notes hidden package). The golden fixture is `src/engine/testing/pig-golden.txt`.
- **Decode and Encode** (`src/engine/latin/decode.ts`, `src/engine/drill/drill.ts`): a prompt is a
  word whose Pig Latin is known; `decode.ts` lists every English word that gives a shown form, and
  `wordtags.ts` tags words as vowel, single, cluster, `qu` or `y`. Calm is 10 prompts; Rush
  runs for 90 seconds.
- **Gossip** (`src/engine/gossip/`): `mystery.ts` fills the story templates from one seed (culprit,
  missing object, time, alibis, clues); `cast.ts` lists the suspects and objects; `stories.data.ts`
  holds the 25 round templates. The same seed always tells the same story.
- **Dice** (`src/engine/dice/`): `rules.ts` scores a roll for each variant; `game.ts` holds the
  turn state; `players.ts` decides for the four animals (see
  [ADR 0002](adr/0002-farm-players.md)); `optimal.ts` reads the solved tables from `src/data/`
  and gives the Coach its odds; `valueIteration.ts` is the solver that `scripts/hold-table.ts` runs.
- **Randomness**: every game takes one kit RNG; each computer seat draws from its own split stream
  (`pig-<character>-<seat>`), so who sits where never shifts another seat's dice.
- **Determinism**: a seed and a set of choices always replay identically. No wall clock in any
  engine; time limits live in the runs.

## AI

The four animals decide from rules of thumb with a per-turn mood, never from the solved table
(except the fox's rough estimate). Difficulty is the choice of animal: the optimal yardstick is
`optimalChoice` in `players.ts`, used only for measuring mistakes. Tunables live at the top of
`players.ts`: `FOX_SCORE_MISREADING` (6 points), `FOX_TURN_TOTAL_SLIP` (2), and
`FOX_FORGETS_RIVAL_CHANCE` (0.2). Making the fox misread more is a change to those three numbers,
and it is the owner's call.

## Where visuals are defined

The farm is one 1920 × 1080 sheet (`render/view.ts`). Two looks are designed separately, in
`render/look.ts`: **Sunny Farm** (`SUNNY`) and **Barn Night** (`NIGHT`). Every colour the farm uses
is named there; the animals' night colours are chosen by hand in their own palettes.

| Visual                                               | Defined in                                 | Change it by                                                                 |
| ---------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------- |
| Sky, fields, barn, fence, path, puddle               | `src/render/farm.ts` (`paintFarm`)         | Edit the painter; still parts are painted once per size and look             |
| Clouds, stars, fireflies, vane, lanterns             | `src/render/farm.ts` (`drawFarmLife`)      | Edit the moving layer; it runs every frame unless motion is reduced          |
| Colours of both looks                                | `src/render/look.ts`                       | Edit `SUNNY` or `NIGHT`; `lookFor(dark)` picks one                           |
| Piglets Pip and Truffle                              | `src/render/characters/piglet.ts`          | Coordinates in hundredths of the piglet's height, facing right               |
| Farmer at the barn door                              | `src/render/characters/farmer.ts`          | Drawn from the doorway out; what is missing in the story is missing from him |
| The four animals                                     | `src/render/characters/animals.ts`         | Same units as the piglets; the caller mirrors for facing left                |
| Shared volumes and outline                           | `src/render/characters/toon.ts`            | Lit volume and warm outline used by every character                          |
| Feed trough, chalkboard, plank sign, boots, confetti | `src/render/props.ts`                      | Per prop; the trough is where the dice land                                  |
| Dice                                                 | `src/render/dice.ts`                       | Wooden body, burned pips, shadow per look                                    |
| Speech bubbles and hopping tiles                     | `src/render/words.ts`                      | Whispers have a dashed outline and wobble                                    |
| Each screen's composition                            | `src/render/scenes.ts`                     | Positions the owner approved in the hero frames                              |
| Key art on the Hall card                             | `src/render/poster.ts`                     | Framed to cover the poster at any shape                                      |
| Panels, menus, results card                          | `src/ui/oinkway.css`, `src/ui/screens.css` | Tokens and states; both looks are set in CSS variables                       |

Reduced motion: `stage.ts` draws the scene once per change when it is on, and each run shortens
its waits (for example the Eavesdrop intro and the bust pause). Idle motion stops.

## Where sounds are defined

Sounds are synthesised in `src/play/sound.ts` through the kit's synth (`createFarmSound`). Nothing
is loaded from disk. The Hall's volume and mute apply to all of them.

| Sound        | Patch               | Plays when                                          |
| ------------ | ------------------- | --------------------------------------------------- |
| Oink         | `oink(pitch?)`      | A piglet speaks                                     |
| Whisper      | `whisper()`         | A line is whispered in Eavesdrop                    |
| Tok, hop     | `hop()`             | A tile hops on the plank sign                       |
| Squeak       | `squeak()`          | The "ay" lands in Encode                            |
| Chime        | `right()`           | A right answer                                      |
| Low tone     | `wrong()`           | A wrong answer                                      |
| Dice clatter | `clatter(strength)` | Dice land in the trough, louder with a bigger throw |
| Splash       | `splash()`          | A 1 sends a piglet into the mud                     |
| Animal call  | `call(character)`   | An animal takes its turn                            |
| Oink chorus  | `chorus()`          | A game of Pig is won                                |
| Farmer       | `farmer()`          | The farmer points out the culprit                   |

## Hall integration

- **Results**: `reportResult` is called once per finished mode. Eavesdrop and Decode or Encode report
  `complete`; a game of Pig reports `win` or `loss`. The summaries (`DrillSummary`,
  `EavesdropSummary`, `DiceSummary`) are built in `src/modes/packages.ts`, which returns the package
  ids and the XP events.
- **Packages**: twelve, defined once in `src/modes/packages.ts`. `ate-too-much` is hidden.
- **Stats**: `decoded`, `secretsCaught`, `diceWins` (`statsFor…` in `packages.ts`).
- **Dailies**: the Daily Gossip is the kit's day seed run through `mystery.ts`; the Daily Dice is
  `dailyDiceSetup()` in `src/engine/daily.ts`. Both are numbered by the kit.
- **Share lines**: `gossipShareText` and `diceShareText` in `src/engine/daily.ts`:
  `Oinkway #42 · decoded 9/10 · 🐷 1:52` and `Oinkway Dice #42 · won 100–87`.
- **Pause and results order**: the game menu, then the Hall's pause items; results are Play
  again, Game menu, Back to the Hall, then Share on a Daily.
- **Attract mode**: `src/play/demo.ts` plays a silent Eavesdrop round on the Hall's card.

### Saves

Each slot is versioned in the kit's storage (`src/app/saves.ts`). Every reader repairs what it
loads, so an old or damaged save never stops the game.

| Key       | Holds                                                   |
| --------- | ------------------------------------------------------- |
| `prefs`   | Dialect, paces, variant, target, animals, friend, Coach |
| `records` | Lifetime counts: decoded, encoded, secrets, bests, wins |
| `album`   | One page per mystery heard; one sticker per dialect     |
| `daily`   | The Daily Gossip and Daily Dice days played (60 kept)   |
| `game`    | The dice game in progress, or nothing                   |

## Tests

| Suite                               | Command                         | What it covers                                                                                                                                                                                                      |
| ----------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All unit tests                      | `pnpm vitest run --project pig` | Every suite below                                                                                                                                                                                                   |
| `src/app/saves.test.ts`             | (in the project run)            | Defaults, field-by-field repair of prefs, records, Daily days (60 kept), saved game                                                                                                                                 |
| `src/engine/daily.test.ts`          | (in the project run)            | Gossip and dice share lines; Daily Dice set up as Standard to 100 against the cow                                                                                                                                   |
| `src/engine/dice/rules.test.ts`     | (in the project run)            | Roll scoring for Standard, Two-dice and Big Pig; outcome odds                                                                                                                                                       |
| `src/engine/dice/game.test.ts`      | (in the project run)            | Turn flow, seat wrap, busts, winning hold, Two-dice and Big Pig losses                                                                                                                                              |
| `src/engine/dice/optimal.test.ts`   | (in the project run)            | Neller and Presser landmarks (0.5306, hold from 21); shipped tables; leading-opponent score                                                                                                                         |
| `src/engine/dice/players.test.ts`   | (in the project run)            | Each animal's temperament; the ladder, fox first, with measured mistake rates                                                                                                                                       |
| `src/engine/latin/pigout.test.ts`   | (in the project run)            | Golden pairs from the compiled BSD program; quirks; end of text; word buffer                                                                                                                                        |
| `src/engine/latin/decode.test.ts`   | (in the project run)            | Every source translates back to its answer; the answer check                                                                                                                                                        |
| `src/engine/latin/vocab.test.ts`    | (in the project run)            | Packed list sizes; tags; difficulty order                                                                                                                                                                           |
| `src/engine/drill/drill.test.ts`    | (in the project run)            | Prompt determinism, the climb, phrases, Calm length, the answer check                                                                                                                                               |
| `src/engine/gossip/cast.test.ts`    | (in the project run)            | Eight suspects, four objects, six times; unique traces and sounds                                                                                                                                                   |
| `src/engine/gossip/mystery.test.ts` | (in the project run)            | Template slots, line length, same seed same story                                                                                                                                                                   |
| `src/engine/notes.test.ts`          | (in the project run)            | Secret Notes both ways; the 1,025-letter stop; short words                                                                                                                                                          |
| `src/modes/modes.test.ts`           | (in the project run)            | The twelve packages and their conditions; XP and stats                                                                                                                                                              |
| `e2e/hero.spec.ts` (`@hero`)        | `pnpm hero`                     | Hero frames in both looks for review; Playwright starts the workbench (port 5298) and the Hall (port 5328) itself                                                                                                   |
| `src/play/drill-run.test.ts`        | (in the project run)            | The sign's tiles and the rule chips for Decode and Encode                                                                                                                                                           |
| `e2e/game.spec.ts` (`@game`)        | `pnpm e2e --grep-invert @hall`  | On the workbench: Decode by keyboard, a perfect Eavesdrop, Pig by mouse, Continue, Settings, both Dailies and their share lines, Secret Notes and "ate too much!", every way out, reduced motion, axe in both looks |
| `e2e/hall.spec.ts` (`@hall`)        | `pnpm e2e --grep @hall`         | Inside the real Hall (port 5328): launch, Escape, a Decode round with the Hall's receipt, Play again, back to the Hall                                                                                              |
| `e2e/shots.spec.ts` (`@shots`)      | `pnpm shots`                    | The documentation screens into `docs/media/screens/` and the owner's review copies; `SHOT=name`, `SMALL=1` for 1280 × 720                                                                                           |

Balance numbers come from `pnpm dice-sim` and the solved tables from `pnpm hold-table`. Regenerate
the vocabulary pack with `pnpm vocab`.

## Kit candidates

- `src/lib/wordpack.ts`: front-coded, deflated word lists in hex. Any word game with a bundled list
  could use it.
- `src/render/paint.ts`: small Canvas helpers for paths, colour mixing and soft shadows.
- The dice tumble in `src/render/dice.ts` and the trough props are copies of Homeward's dice; they
  are a kit candidate the wave's kit owner decides on.
