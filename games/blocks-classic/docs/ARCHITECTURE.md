# Broken Well — architecture

## Overview

An adopted, hosted game: a static page (`app/index.html`) with a single Canvas 2D well and a
next-piece preview canvas, built on a pure, DOM-free engine (`app/src/engine.js`, ~450 lines), no
build step. The Hall serves `app/` at `play/blocks-classic/` and talks to it over the bridge.
Around the page's own script, a set of small ES modules add the career, the contracts, the
logbook and the Daily Shift; the engine's own rules are untouched.

## Module map

```mermaid
flowchart LR
  page["index.html<br/>the well, the HUD, input"] --> engine["src/engine.js<br/>WellGame, the rules"]
  page -- "BrokenWellDesk hooks" --> desk["src/desk.mjs<br/>menu, briefing, pause, report, logbook"]
  desk -- "BrokenWellPlay.begin" --> page
  desk --> career["src/career.mjs"]
  desk --> quests["src/quests.mjs"]
  desk --> daily["src/daily.mjs"]
  desk --> run["src/run.mjs"]
  desk --> chronicle["src/chronicle.mjs"]
  desk --> store["src/store.mjs"]
  desk --> hall["src/hall.mjs"]
  hall --> bridge["../../bridge/bridge.js<br/>the Hall"]
```

| Path                     | Responsibility                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| `app/index.html`         | The adopted page: the well canvas, next-piece canvas, HUD, input, the animation loop         |
| `app/src/engine.js`      | The adopted engine: wells, pieces, wall kicks, lock delay, rubble, the flood — no DOM         |
| `app/src/underground.js` | The look (`window.BrokenWellArt`): the earth, the field-stone well, the stones, the key art   |
| `app/src/desk.mjs`       | Every screen around a shift, and what the page tells it (`window.BrokenWellDesk`)            |
| `app/src/career.mjs`     | The twelve shifts, ranks, unlocking, stars                                                   |
| `app/src/quests.mjs`     | Contract kinds, their wording and their checks                                               |
| `app/src/daily.mjs`      | The Daily Shift: number, seed, well by weekday, contracts, share line                        |
| `app/src/run.mjs`        | One shift as it happens: reads the engine's own counters into a summary                      |
| `app/src/chronicle.mjs`  | The written account of a shift; the logbook                                                  |
| `app/src/store.mjs`      | Saves under `usr-games:blocks-classic:`                                                      |
| `app/src/hall.mjs`       | Bridge glue: results, packages, title screen, pause, sound, appearance, key art              |
| `app/src/desk.css`       | The desk's styles; `app/src/fonts/` the self-hosted Rajdhani and JetBrains Mono               |

## State machine

```mermaid
stateDiagram-v2
  [*] --> Menu
  Menu --> Briefing: Continue, a shift, the Daily Shift
  Menu --> Settings: Free Dig
  Menu --> Trail: The Shifts
  Menu --> Logbook: Logbook
  Trail --> Menu: Back
  Logbook --> Menu: Back
  Briefing --> Play: Begin the shift
  Settings --> Play: Start digging
  Play --> Pause: Esc or Pause
  Pause --> Play: Resume
  Pause --> Confirm: Game menu, Back to the Hall
  Confirm --> Pause: Keep digging
  Confirm --> Menu: Leave (reports a quit)
  Play --> Report: the line/flood target reached, or the stack tops out
  Report --> Play: Play again (R)
  Report --> Menu: Game menu
  Report --> [*]: Back to the Hall (H)
```

The page opens with `<body data-desk="menu">`; `desk.mjs` lays the menu over an empty well.
`BrokenWellPlay.begin(options)` replaces the game with a new `WellGame` and starts the animation
loop. `BrokenWellDesk.checkShiftEnd()` is polled once a frame while playing; the engine's own
`gameOver` flag and `run.mjs`'s `hasReachedTarget` are the only two ways a shift ends.

## How the desk follows a shift

Unlike a port whose engine only answers direct calls, this engine already counts everything a
contract needs on itself — `piecesLocked`, `hardDrops`, `tetrises`, `rubbleRowsSurvived`, and
`gameOver` as the "topped out" flag. `run.mjs`'s `summarize(run, game, cleared)` reads those
counters straight off the live `WellGame` when a shift ends, so the page never has to relay every
lock or drop as a separate event the way a hazard-driven game (one chamber, one arrow at a time)
does.

## Where visuals are defined

| Visual                                   | Defined in                           | Change it by                                  |
| ----------------------------------------- | ------------------------------------- | ---------------------------------------------- |
| The well: field-stone lining, open shaft, pieces as stones, ghost | `src/underground.js` (`drawWell`, `packRubble`, `paintStone`) | `STONE_COLORS`, `LOOKS`, the rubble lattice |
| The earth round it: grass, strata, roots, worms, lantern | `src/underground.js` (`paintStatic`, `paintLiving`), drawn on `#earth-canvas` | the same file; it shares the well's stone lattice, so seams stay invisible |
| The rubble burst on a line clear          | `index.html` (`spawnClearParticles`) with `BrokenWellArt.clearParticles`; worms flinch via `startle` | particle count, colour, decay |
| The next-piece preview                    | `src/underground.js` (`drawNext`)     | the mirrored spawn-rotation shape table        |
| The Hall's key art                        | `src/underground.js` (`paintPoster`)  | `posterGame`'s staged well; keep the well right of centre |
| HUD, menu, briefing, pause, report        | `src/desk.mjs`, `src/desk.css`        | the desk                                       |
| Light and dark looks                      | `index.html`'s `:root` custom properties, `:root[data-theme='light']` | both palettes designed, not inverted |

## Where sounds are defined

`app/src/sound.mjs` holds every cue as a WebAudio recipe (oscillators, filtered noise, envelopes;
no samples, no files): move, rotate, soft drop, lock, the line-clear cascade, the flood rumble and
the shift chime. `app/src/synth.mjs` is the voice box under it: the `AudioContext` is made on the
first key, click or touch; the master gain is 0.25 at the Hall's default volume (the Hall's volume
scales it, its mute makes it 0); the Hall's pause, the player's pause menu and a hidden tab suspend
the context; a cue repeated inside its gap, or one asked for while sixteen voices still ring, is
dropped. The engine has no event hooks and its rules are untouched, so `desk.mjs`'s
`checkShiftEnd` (called every frame and after a hard drop) hands the live game to
`sounds.observe`, which compares it with the last frame (`changesBetween`) and plays what changed.
Cues are 400 ms or less except the cascade (about 0.5 s), the flood rumble (about 1 s) and the
chime (about 1 s). Tests: `app/tests/sound.test.mjs` on a fake `AudioContext`
(`tests/fake-audio.mjs`).

## Hall integration

- **Results.** Every finished shift: `outcome` `win` (the target reached), `loss` (topped out) or
  `quit` (left mid-shift). `score` is the engine's own score; `stats` holds `shiftsCleared`,
  `linesCleared`, `piecesLocked`, `tetrises`, `rubbleRowsSurvived`, `contractsMet`; `xpEvents`
  (`cleared` 10, `contracts` 3 each, `promotion` 6); `daily` for the first Daily Shift of the day.
- **Packages.** The twelve in the manifest, offered by `installEarnedPackages` in `desk.mjs`.
- **Title screen.** The game menu reports `title-screen`, so Esc there leads to the Hall; the
  pause menu's own Esc handling only fires while `data-desk="play"`.
- **Sound, appearance and pause (bridge 1.1).** `onSound` in `hall.mjs` turns the Hall's sound
  (designed 0.25 at the Hall's default volume) and hands it to `desk.mjs`'s `onHallSound`, which
  sets the synth's master gain and calls `BrokenWellPlay.setSoundLevel`. `onHallAppearance` sets `data-theme` on `<html>` from the Hall's
  `hello`/`appearance-changed` payloads (or the system preference, outside the Hall); outside the
  Hall this is the only place the look is chosen. `onHallReducedMotion` turns off the rubble burst.
  `pauseWhenHidden: true` folds a hidden tab into the same pause the Hall sends.
- **Key art.** `offerPoster` sends `BrokenWellArt.paintPoster` (the earth, the well, a stack of
  stones and a falling piece, painted off-screen) when the Hall says hello and on every change of
  look, so the Hall shows the game even before a shift is played. In the dev Hall it appears once
  the game has been opened; `pnpm build` captures it for a first visit.
- **Saves.** `usr-games:blocks-classic:` `career`, `logbook`, `daily`, each at version 1.
- **Daily.** The number from the kit's epoch (2026-09-01), the seed from the date;
  `?date=YYYY-MM-DD` stands in for today when testing.

## Tests

| Test                    | Command                                                      | What it proves                                                              |
| ----------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| The engine tests        | `pnpm run test:hosted` (or `node --test` in `app/`)             | Spawning, movement, wall kicks, lock delay, line/Tetris clears, every preset, seeded determinism, the flood |
| The desk's tests        | the same (`app/tests/*.test.mjs`)                               | Career ranks and unlocking, contract checks, the Daily Shift's determinism and share line |
| In the Hall             | `pnpm exec playwright test -c games/blocks-classic`             | Menu, a career shift to its report and the Hall's result, the Daily Shift's share line, leaving a shift, pause, every way out, no foreign requests |
| Screenshots             | `SHOTS=1 pnpm exec playwright test -c games/blocks-classic`     | `docs/media/*-1280.webp`                                                      |

## Kit candidates

None new: the desk follows the same career/contracts/logbook/store pattern as `wump-classic` and
`atc-classic`, which could move into the bridge for hosted games one day (noted in those games'
own architecture docs already).
