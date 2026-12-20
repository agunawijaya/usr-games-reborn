# Homeward — architecture

Homeward is a native game in the Hall. Its board, room, checkers and dice are drawn on Canvas 2D,
its panels and menus are HTML on a 1920 × 1080 design sheet, and the Coach thinks in a Web Worker.
The rules engine is plain TypeScript with no DOM, and it is seeded, so a game, a Daily Position
or a Coach note is the same every time for the same input.

## Overview

A native game: the page loads `src/index.ts`, which exports the Hall's `GameModule` (mount, demo,
poster, achievements). The engine under `src/engine/` is pure and tested; `src/app/` and `src/play/`
run the screens and the table; `src/render/` and `src/ui/` draw and lay out everything the player
sees. Nothing is fetched at runtime, and the network weights are a JSON file bundled with the game.

## Module map

```mermaid
flowchart LR
  index["src/index.ts<br/>GameModule"] --> app["src/app/app.ts<br/>HomewardApp"]
  index --> demo["src/play/demo.ts<br/>attract mode"]
  app --> menus["src/app/menus.ts<br/>pages and menu"]
  app --> saves["src/app/saves.ts<br/>save slots"]
  app --> run["src/play/table-run.ts<br/>TableRun, LessonRun, DailyRun"]
  run --> hand["src/play/hand.ts<br/>mouse, drag, keys"]
  run --> stage["src/play/stage.ts<br/>clock, flights, celebration"]
  run --> hud["src/ui/hud.ts<br/>panels"]
  run --> engine["src/engine/<br/>rules, AI, Daily"]
  stage --> render["src/render/<br/>Canvas 2D room, board, dice"]
  run --> client["src/play/coach-client.ts"]
  client --> worker["src/play/coach-worker.ts<br/>Web Worker"]
  worker --> brain["src/play/coach-brain.ts"]
  brain --> engine
  engine --> kit["@usr-games/kit<br/>rng, saves, synth, results"]
```

| Path             | Responsibility                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------- |
| `src/index.ts`   | `mount`, `demo`, `poster`, `achievements`: the kit contract                                  |
| `src/app/`       | The game menu and its pages, the Hall's reporting, save slots, the match flow                |
| `src/play/`      | The table run, lessons, the Daily run, hands, the stage clock, Coach client, sound, the demo |
| `src/engine/`    | Board, dice, legal moves, turns, the cube, matches, notation, Daily, lessons, AI             |
| `src/engine/ai/` | The three opponents, the network, the Coach's analysis and shot counts                       |
| `src/render/`    | Canvas 2D drawing: room, board, checkers, dice, layout, looks, poster                        |
| `src/ui/`        | HTML panels, the results card, the shared DOM helper, the two stylesheets                    |
| `src/modes/`     | `packages.ts`: the twelve packages and what earns them                                       |
| `dev/`           | The workbench (`?game`, `?scene=`), the stand-in Hall, and the dev font loader               |
| `scripts/`       | `simulate.ts` (opponent match-ups), `train.ts` (the network), `peek.ts` (scene stills)       |
| `e2e/`           | `hero.spec.ts`, the Playwright hero frames, and `ports.ts`                                   |

## State machine

A game's phase lives in `src/engine/game.ts` (`Phase`). The table run in `src/play/table-run.ts`
asks each seat for its next choice at the right phase, and it leaves a checkpoint between turns.

```mermaid
stateDiagram-v2
  [*] --> opening
  opening --> move: opening throw, the higher die starts with both dice
  roll --> move: Space rolls
  roll --> offered: cube offered before a roll
  offered --> roll: Take, the taker owns the cube
  offered --> over: Pass, the offerer wins at the value before the offer
  move --> roll: turn confirmed, the other side rolls
  move --> over: all fifteen borne off
  roll --> over: resignation
  move --> over: resignation
  over --> [*]
```

The table run's loop is a plain async function. Each choice goes through one `ask` call: it
registers a waiting prompt (`pre-roll`, `answer`, `move`, `next` or `resign`), the page resolves it
from the keys, the mouse or the Notation box, and the loop continues. Because the loop is async, a
resignation from the pause menu can end the game while the loop is waiting.

```mermaid
flowchart LR
  pre["pre-roll: roll or double"] --> move["move: a play from the hand"]
  move --> review["coach review, if on"]
  review --> next["next: continue"]
  next --> checkpoint["checkpoint between turns"]
  checkpoint --> pre
  pre -. offer .-> answer["answer: take or pass"]
  answer --> pre
  move -. resign .-> sure["resign: yes or no"]
  sure -. yes .-> over["game over"]
```

## Engine

- **Board and dice.** `board.ts` holds the position as points 0–25 (0 is home, 25 is the bar) and
  the sides' checker counts; `dice.ts` rolls two dice from a seeded stream.
- **Legal plays.** `moves.ts` has `legalPlays`, a depth-first search over both dice orders (doubles
  walk four steps), keeping the plays that use the most dice and, when only one die fits, the
  larger. `applyStep` and `stepFor` make and describe one checker movement.
- **Turns.** `turn.ts` builds a turn step by step, so Undo and the combined hop both work on a
  partly played turn. A combined hop is a `-` route that needs both dice, accepted when it has one
  route.
- **Cube and game.** `game.ts` has `offerDouble`, `takeDouble`, `passDouble`, `resign` and
  `CUBE_CEILING = 64`. The cube is only offered in the `roll` phase, and only by its owner once
  taken.
- **Match.** `match.ts` has `newMatch`, `recordGame` (points times cube value), `isCrawfordGame`,
  `cubeInPlayNext` and `matchWinner`. Crawford state is kept in the match record.
- **Notation.** `notation.ts` parses the 1980 move language into written moves and resolves them
  against a position; `parseNotation` returns the error and its place in the line.
- **Coach notes.** `coach.ts` builds one-line facts from counted shots, so every number is a count
  out of 36 rolls.
- **Daily.** `daily.ts` makes a seeded middle-game position and a roll, plays it through
  `analysis.ts`, and keeps it only when the best play leads by at least `DAILY_MARGIN` (0.05).
  `dailyShareText` writes the share line.
- **Lessons.** `lessons/lessons.ts` holds the nine lesson scripts; `types.ts` describes a lesson
  step. Lesson text is ours.
- **Randomness.** Every stream is named: the table's dice, the Coach's hints (`seed:hint:N`), the
  reviews (`seed:review:N`) and the Daily (`seed:position`). The kit's `createRng` makes them.
- **Determinism.** Same seed and inputs, same result. Tests lock the Strategist and Champion
  match-ups with seeds, not with wall-clock budgets.

## AI

`src/engine/ai/minds.ts` defines `Level` (`gamekeeper`, `strategist`, `champion`), the `Mind`
interface (`choosePlay`, `wantsToDouble`, `takes`, each given a seeded `Rng`), and the three
factories. `CubeView` is what a mind may know when the cube is turned: the position, the sides, the
cube's value and the points each side still needs.

| Opponent   | File                     | How it decides                                                                      |
| ---------- | ------------------------ | ----------------------------------------------------------------------------------- |
| Gamekeeper | `ai/original.ts`         | A line-by-line port of the 1980 program's player; see `CHANGES-FROM-ORIGINAL.md`    |
| Strategist | `ai/strategist.ts`       | One score: pips, real shot counts, points made, primes, anchors, stacking, the race |
| Champion   | `ai/net.ts` + `minds.ts` | A network (196 inputs, 64 hidden, 3 outputs), read one roll ahead (`depth: 1`)      |

- **The network.** `net.ts` reads 196 inputs (four units per point and side, the bar and the tray),
  has 64 hidden units, and gives three outputs: win, win a gammon, lose a gammon. `weights.json` is
  its trained weights; `scripts/train.ts` rebuilds them from a seed by TD(0) self-play. `loadNet`
  reads the stored file once, and `sharedNet()` in `seats.ts` shares it.
- **The Coach's judgement.** `analysis.ts` `rankPlays` reads each legal play with the network,
  looks at the best few one roll ahead, and plays the closest of those out with rollouts over a
  short horizon. The same dice are used for every candidate, and the whole thing is seeded.
- **Search size.** The Coach's and the Daily's search sizes are constants in code (the Daily uses a
  shortlist of six plays, four rolled out, 216 trials, a horizon of seven), not timers, so a
  position and seed always give the same answer.

## The Coach and its worker

The Coach runs off the page. `coach-client.ts` posts messages to `coach-worker.ts`, which calls
`coach-brain.ts`. The brain is the same code the tests run in the page, a tick later, through the
same calls.

```mermaid
flowchart LR
  page["Page: TableRun"] -->|ToCoach rank, choose, daily| client["CoachClient"]
  client -->|postMessage| worker["Coach worker"]
  worker --> brain["answer(message)"]
  brain -->|FromCoach ranked, steps, puzzle| worker
  worker -->|postMessage| client
  client -->|resolve by id| page
```

Message types (`src/play/wire.ts`), with positions passed as plain arrays:

| Direction | Kind     | Fields                           | Answer                       |
| --------- | -------- | -------------------------------- | ---------------------------- |
| to Coach  | `rank`   | `id`, position, side, dice, seed | `ranked` (ordered plays)     |
| to Coach  | `choose` | `id`, position, side, dice       | `steps` (the chosen play)    |
| to Coach  | `daily`  | `id`, seed                       | `puzzle` (the Daily problem) |

The client drops any answer that arrives after `cancel`, so a moved-on turn never shows a stale note.
The Champion's moves also come from the worker, so the page never waits on a long think.

## Where visuals are defined

Every drawable thing in the room and on the board, and the file that draws it. Nothing is an image
file.

| Visual                                                                 | Defined in                                  | Change it by                                                               |
| ---------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------- |
| Café Table and Lamplit Study palettes                                  | `src/render/look.ts`                        | Edit `CAFE` (light) or `STUDY` (dark); `lookFor(dark)` picks one           |
| The room: terrazzo table, window light, coffee cup, desk, lamp, pen    | `src/render/backdrop.ts`                    | Each room is a painter per look, drawn once per size                       |
| Board: frame, field, inlaid points, bar hinges, tray, engraved numbers | `src/render/board.ts`                       | Points and frame, cached as a layer                                        |
| Board geometry and point positions                                     | `src/render/layout.ts`                      | Measured in one point's width; the bar and tray placement                  |
| Checkers: rim, glaze or polish, ring, variants                         | `src/render/checkers.ts`                    | Painted once per look, copied each frame                                   |
| Dice: tumble, bounce, settle                                           | `src/render/dice.ts`                        | A fixed-step rigid simulation; the top face gets the rolled number         |
| Wood grain                                                             | `src/render/wood.ts`                        | Used by the frame, the field, the points, the bar and the desk             |
| Whole table, cube, arrows, target marks                                | `src/render/scene.ts`                       | `Scene` is the frame's data; `TableView` draws it on the 1920 × 1080 sheet |
| Key art (the Hall's poster)                                            | `src/render/poster.ts`                      | The table's own renderer, framed on the dice's half of the board           |
| Panels: rival card, Coach note, Notation box, buttons, score pad       | `src/ui/hud.ts` and `src/ui/homeward.css`   | HTML, styled in CSS on the sheet                                           |
| Menus and pages                                                        | `src/app/menus.ts` and `src/ui/screens.css` | Each page is a function returning a `Screen`                               |
| Results card                                                           | `src/ui/results.ts`                         | Title, lines, receipt, buttons                                             |

**Light and dark.** `lookFor(dark)` takes the Hall's light or dark appearance. Café Table is
designed for light, and Lamplit Study for dark; neither is derived by inverting the other. Both
are set out in `look.ts` as separate palettes.

**Motion.** Flights, the dice's throw, the home wave, the cascade and the gammon wobble are timed in
`stage.ts` (`CELEBRATION`: wave 1.5 s, cascade 0.9 s, wobble 2.2 s, the wobble starting after a
0.5 s delay). With reduced motion, `TableStage` cuts to the end state, and the celebration waits 1.2 s.

## Where sounds are defined

Every sound is synthesised by the kit's `Synth`, with no audio files. The patches are `knock` and
`chime` in `src/play/sound.ts`, and `createTableSound(synth)` names each cue.

| Sound       | Patch                                         | Plays when                                                             |
| ----------- | --------------------------------------------- | ---------------------------------------------------------------------- |
| Dice        | `diceKnock(strength)` from `knock`            | Each die lands on the wood                                             |
| Checker     | `checker(hit)` from `knock`                   | A checker is set down; a hit adds the knock of the one sent to the bar |
| Tray        | `tray()`                                      | A checker is borne off                                                 |
| Pick up     | `pickUp()`                                    | A checker is lifted                                                    |
| Cube        | `cube()`                                      | The cube is offered, taken or passed                                   |
| Refused     | `refuse()`, a soft low tock                   | A move the rules do not allow                                          |
| Cascade     | `cascade(gammon)`, clicks climbing to a chord | A side brings its last checker home                                    |
| Lesson done | `lessonDone()`                                | A lesson is finished                                                   |

The Hall's volume and mute apply to all of it.

## Hall integration

`HomewardApp` (`src/app/app.ts`) is the only place that talks to the Hall's context.

- **Results.** A finished game calls `reportResult` with the outcome, the score, the stats from
  `statsForTable`, and XP events from `xpEventsForTable`. A lesson reports `outcome: 'complete'`
  with 5 XP. A Daily Position reports its verdict, with 10 XP for a best answer.
- **Packages.** `packages.ts` decides what each finished game, match, lesson or Daily earns. The app
  installs the ids it gets; installing an id twice is a no-op in the Hall.
- **Pause menu.** During a table, the pause items are Turn the coach on or off (C, only when
  allowed) and Resign this game. During a lesson, they are Start this lesson again and All lessons.
- **Daily.** The number and the seed come from `context.daily`, and `dateKey()` marks the day in
  the saved history. Share goes through `context.share` with `dailyShareText`.
- **Saves.** Four slots, each at version 1, through `context.save`: `prefs` (opponent, length,
  cube, coach, ranked), `records` (games, matches, gammons, lessons done, Daily days, best win by
  opponent), `daily` (verdict per day) and `table` (a match paused between turns). Each load passes
  through `cleanPrefs`, `cleanRecords` or `cleanTable`, which replace anything unknown with its
  default.
- **Checkpoints.** `TableRun` calls `checkpoint` between turns with a snapshot of the match, and at
  the end of a game with the opening of the next one. The title's Continue reads the `table` slot.
  There is no save or restore command: the checkpoints are automatic.

## Tests

| Test                                       | Command                                             | What it proves                                                                               |
| ------------------------------------------ | --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Engine unit tests (`src/engine/*.test.ts`) | `node_modules/.bin/vitest run --project backgammon` | Board and moves, turns and undo, notation, match and cube rules, Daily, lessons, game phases |
| `src/engine/ai/original.test.ts`           | same                                                | The 1980 player against the captured C output: every move and cube decision in the fixture   |
| `src/engine/ai/balance.test.ts`            | same                                                | Locked seeded match-ups, with bands wide enough for their sample size                        |
| `e2e/hero.spec.ts` (`@hero`)               | `playwright test -c games/backgammon --grep @hero`  | The hero frames for the owner's checkpoint, café and study, 1920 × 1080                      |
| Full e2e run                               | `playwright test -c games/backgammon`               | Every Playwright spec in `e2e/` (the hero spec is the only spec here)                        |
| Simulations                                | `tsx scripts/simulate.ts` (see its header)          | Head-to-head numbers for NOTES.md                                                            |

The 1980 player's capture is `src/engine/testing/original-capture.txt`, an export from the C
program outside the repository. `NOTES.md` has the balance numbers and what the capture covers.

## Workbench

`pnpm --filter @usr-games/game-backgammon dev` serves the workbench on port 5288. `?game` plays the
whole game outside the Hall, and `?scene=hero-play|hero-roll|hero-home&look=cafe|study` stages one
still with the real engine (`dev/hero-scenes.ts`). `scripts/peek.ts` saves stills of those scenes.

## Kit candidates

These pieces are game-agnostic enough to move to `packages/kit` or `packages/bridge`. The wave's
kit owner decides.

- **A pausable animation clock with waiters.** `play/stage.ts` `TableStage` keeps a clock that stops
  while the Hall's pause menu is open, and a `wait(seconds)` that resolves on the clock, so
  animation and the turn loop share one notion of time. Other games with timed flights and
  celebrations could use it.
- **The workbench game host.** `dev/game-host.ts` was copied from `pig`. It mounts a game outside
  the Hall for `?game` runs, with a stand-in Hall and in-memory storage. A shared copy belongs in the
  kit, so the two games do not drift apart.
- **A coach or AI worker client.** `play/coach-client.ts` posts typed messages to a Worker, matches
  answers by id, drops answers after `cancel`, and falls back to the page for tests. It is similar to
  the one in `gomoku`; the message typing and the id matching are the shared part.
