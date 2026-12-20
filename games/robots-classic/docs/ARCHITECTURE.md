# Pied Type — architecture

## Overview

Pied Type is a hosted static game: plain ES modules and `.mjs` files, no build step, with Three.js
vendored under `app/src/vendor/` (MIT). The forme is drawn in WebGL through Three.js; the classic
80 × 24 screen is plain DOM text, so the game also plays without WebGL. The engine is pure
JavaScript with no DOM; its rules follow the original's C control flow.

Standalone, it is served by `node games/robots-classic/scripts/serve.mjs` on port 5295. Inside the
Hall it runs in a frame and talks to the Hall over the bridge that `index.html` loads from
`../../bridge/bridge.js`. The manifest builds it as `hosted-static` from `games/robots-classic/app`
to `play/robots-classic/`.

## Module map

```mermaid
flowchart LR
  html["app/index.html<br/>shell, bar, footer, sheets"] --> main["src/main.js<br/>host: boot, pump, modes"]
  main --> keymap["input/keymap.js<br/>key and pointer translation"]
  main --> engine["engine/game.js<br/>advance, newGame, options"]
  main --> session["session.js<br/>the run around the game"]
  main --> screens["ui/screens.js<br/>desk, pause, results"]
  main --> panels["ui/panels.js<br/>help, settings, hints, override"]
  main --> stage["render/renderer.js<br/>Stage: 3D forme"]
  main --> classic["classic.js<br/>80 x 24 DOM screen"]
  main --> sound["audio.js<br/>Web Audio synthesis"]
  main --> hall["desk/hall.mjs<br/>bridge to the Hall"]
  main --> hints["engine/hints.js<br/>look-ahead planner"]
  main --> replay["engine/replay.js<br/>replays"]
  session --> desk["desk/*.mjs<br/>career, daily, quests, codex,<br/>packages, run, chronicle"]
  session --> scores["engine/scores.js<br/>top ten"]
  session --> store["desk/store.mjs<br/>saved progress"]
  engine --> rng["engine/rng.js<br/>glibc rand port"]
  engine --> screen["engine/screen.js<br/>the original's screen"]
  engine --> auto["engine/auto.js<br/>the auto-bot"]
  stage --> render["render/*.js<br/>textures, forme, sorts, marks,<br/>fx, press, proof, post"]
```

| Path                      | Responsibility                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `app/index.html`          | The shell: the scene canvas, the classic screen, the bar, the footer and the modal sheets          |
| `app/src/main.js`         | The host. Boots the page, owns the mode (`desk`, `play`, `over`, `replay`), pumps turns, handles keys |
| `app/src/session.js`      | Keeps the run's counts, checks job goals, writes the apprenticeship, daily, scores, replays, packages and the Hall's result |
| `app/src/engine/`         | Pure rules: `game.js` (the port), `rng.js`, `screen.js`, `auto.js`, `hints.js`, `scores.js`, `replay.js`, `constants.js` |
| `app/src/desk/`           | Pure desk rules and the Hall bridge: `career.mjs`, `daily.mjs`, `quests.mjs`, `codex.mjs`, `codex-text.mjs`, `packages.mjs`, `package-titles.mjs`, `run.mjs`, `chronicle.mjs`, `store.mjs`, `hall.mjs` |
| `app/src/render/`         | Everything drawn: the Three.js stage and its textures, forme, type, pencil, effects, press and proof |
| `app/src/ui/`             | `screens.js` (desk, pause, results, records), `panels.js` (help, settings, hints, override, the Open press), `style.css` (the chrome) |
| `app/src/input/keymap.js` | One table of every key and pointer binding, so the tests can prove there are no conflicts           |
| `app/src/classic.js`      | The classic view: the 80 × 24 screen in green phosphor                                             |
| `app/src/audio.js`        | The synthesised sounds of the composing room                                                       |
| `app/src/fonts/`          | Self-hosted fonts (Alfa Slab One, Caveat, IBM Plex Mono) with their OFL texts                      |

## State machine

The host's `mode` is one of four values. "Paused" is a flag on the host (`host.paused`) that the
pause sheet sets and resume clears, so it is drawn over `play` rather than being a mode of its own.

```mermaid
stateDiagram-v2
  [*] --> desk
  desk --> play: beginRun (apprenticeship, daily, Open press)
  play --> play: pause sets paused, resume clears it
  play --> over: finishRun (caught, delivered or quit)
  over --> play: play again (playAgain)
  play --> desk: Game menu (abandons the run after confirming)
  over --> desk: Game menu
  desk --> replay: a Records replay (playReplay)
  replay --> desk: Game menu
```

Leaving for the Hall goes through `toHall()` and `leaveForHall()` in `desk/hall.mjs`. Both ask
before abandoning a run in progress.

## One turn

Each key or click becomes one engine byte. `pump()` feeds the engine until it needs a key or
finishes the turn, then the session records the turn and the stage plays it.

```mermaid
flowchart LR
  key["Key, click or touch button<br/>input/keymap.js translate()"] --> pump["main.js pump()"]
  pump --> advance["engine/game.js advance(state, nextKey)<br/>one pass of play_level's loop"]
  advance --> record["session.turn(events, game)<br/>desk/run.mjs keeps the counts"]
  advance --> show["main.js showTurn()"]
  show --> stage["render/renderer.js<br/>Stage.playTurn(events)"]
  show --> classicView["classic.js<br/>redraw the character screen"]
  stage --> fx["sorts, forme, marks, fx,<br/>sound events (crash, land, turnStart)"]
  advance --> over{"status over?"}
  over -- yes --> finish["finishRun()<br/>mode becomes over"]
```

## Engine

`engine/game.js` is a function-by-function port of the original's control flow, kept in the C's
order so its quirks survive. Its header lists the C source it follows (`main.c`, `play_level.c`,
`move.c`, `move_robs.c`, `rnd_pos.c` and others). `advance(state, nextKey)` runs one pass of
`play_level`'s loop and returns what happened as events, so the stage can animate each turn.

- **Seeds.** `seed N` is `srand(N)` in the C. `rng.js` ports glibc's `rand`, so the same seed gives
  the same forme and the same robot moves.
- **Options.** `DEFAULT_OPTS` holds `seed`, `startLevel` (`-a`), `autoTeleport` (`-t`), `autoBot`
  (`-A`), `realTime` (`-r`), `jump` (`-j`, presentation only), `ai` (`classic`, `coordinated` or
  `hunter`) and `safeWait`. The engine's default `safeWait` is `false`, the original's risky `w`.
  The page starts games with `{ safeWait: true, ...opts }`, so a player gets the safe `w` unless
  they choose the original in the Open press.
- **Override flags.** `DEFAULT_CHEATS` holds `invulnerable`, `safeTeleport`, `freezeRobots` and
  `revealTurns`. Each sits behind a single guard that is inert at the defaults.
- **Counted runs.** `getMove` is a resumable state machine (`s.gm`). One deliberate fix: a blocked
  counted run drops the rest of its count instead of hanging. `tests/commands.test.mjs` ("a count in
  front of a run") covers it.
- **Replays.** `engine/replay.js` stores a game as its options plus the exact bytes the engine
  consumed, so replaying reproduces every turn. Override games are not replayable.
- **High scores.** `engine/scores.js` keeps a flat top ten. Cheated games never enter it.

### AI variants

- `classic`: the original's two lines of chase.
- `coordinated`: sorts step round a heap of pie when the detour costs them nothing, so the player
  can crash them into each other instead. Not in the original.
- `hunter`: the sort farthest from the player is bound in brass and takes two steps a turn. Not in
  the original.

The automatic bot (`-A`) is `engine/auto.js`, a port of the original's `auto.c` as written. Its
quirks are kept on purpose and covered by the tests: `find_moves()` reads the screen, so the four
corner marks look like robots; `closest_robot()` scans dead robots too; and `move_between()` uses
integer division for its slope.

### Hints

`engine/hints.js` is a look-ahead planner over the engine's own rules. Robots are deterministic, so
a plan is a search over the player's moves. It never mutates the game. It returns the best next key
with a reason, the bait square and the exact forecasts for `w`, `>` and `t`.

## Where visuals are defined

| Visual                                  | Defined in                              | Change it by                                                                                  |
| --------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------- |
| Night and dawn lighting                 | `render/renderer.js` `RIGS` (`dark`, `light`) | Edit the rig's colours, intensities, positions and fog. Each rig is its own, not an inversion of the other |
| Quality tiers                           | `render/renderer.js` `QUALITY` (`high`, `low`, `lite`) | Change the ratio, shadow map size, post pass and effect strength; the page picks one in `main.js` `pickQuality()` |
| Environment (room, window, lamp)        | `render/renderer.js` `makeEnvironment()` | Change the room box, window plane and lamp sphere                                            |
| Pressure dimming as formes fill         | `render/renderer.js` `setPressure()`    | Change how far each rig dims at high pressure                                                 |
| Make-up sheet floor, laid paper, grid   | `render/textures.js` (make-up sheet), `render/forme.js` (floor) | Change the paper and the non-photo-blue grid in `textures.js` |
| Imposing stone, iron frame, wood, quoins | `render/forme.js` (stone, chase), `render/textures.js` | Change the frame and furniture in `forme.js`; the textures in `textures.js`      |
| Spilt ink on the sheet                  | `render/forme.js` (stains layer), `render/marks.js` (ink splats) | Change the splat shape or colour in `marks.js`                              |
| Robots: lead sorts with a red plus      | `render/sorts.js` (robots), `render/glyphs.js` (the glyph) | Change the metal in `textures.js`, the instance layout in `sorts.js`, the glyph in `glyphs.js` |
| You: a maple sort with a black at-sign  | `render/sorts.js` (you), `render/textures.js` (maple grain) | Change the wood grain in `textures.js`, the height and ink in `sorts.js`          |
| Brass band on the hunter               | `render/sorts.js` (elite)               | Change the band material in `sorts.js`                                                        |
| Pencil ghosts, hatching, red rings, the blue bait path | `render/marks.js` | Change the line colours, the wobble or the arrows; the palette is set by `setPalette()` (standard or colour-blind safe) |
| Wood chips, ink droplets, dust          | `render/fx.js`                          | Change the particle counts, sizes and motion                                                  |
| The proof press cylinder and its sheet  | `render/press.js`                       | Change the roll, the sheet and the timing (reduced motion gives a short fade)                  |
| The printed proof with the epitaph      | `render/proof.js`                       | Change the letterpress ink, the heaps and the epitaph's placement                             |
| Post pass (depth of field, tone, grain) | `render/post.js`                        | Change the tone mapping, vignette or grain; high quality only                                 |
| The one animation clock                 | `render/clock.js`                       | Pause or step it here; the pause sheet stops it                                              |
| The classic 80 × 24 screen              | `classic.js` with `engine/screen.js`    | Change the screen's CSS or the legend text in `engine/game.js` (the legend is the original's own) |
| Chrome: bar, desk, sheets, buttons      | `ui/style.css` tokens on `:root` and `:root[data-theme]` | Change the tokens (`--paper`, `--ink`, `--red`, `--blue`, `--focus`, `--room`, `--bar`, `--title`); the dark and light blocks are separate |
| Fonts                                   | `ui/style.css` (`--slab`, `--serif`, `--mono`, `--pencil`), `fonts/` | Swap the font files and the variable; keep them OFL or Apache and self-hosted        |

Textures are painted into canvases at load (`textures.js`, `noise.js`) from seeded noise, so every
visit looks the same. Glyphs are traced from the self-hosted Alfa Slab One font at load (`glyphs.js`),
so there are no image files anywhere in the game.

## Where sounds are defined

Every sound is synthesised in `app/src/audio.js` with Web Audio. The sound is muted by default, and
the first unmute unlocks the audio context.

| Sound                            | Defined in                      | Plays when                                                              |
| -------------------------------- | ------------------------------- | ----------------------------------------------------------------------- |
| Room bed: tone, clock, drone     | `audio.js` (bed)                | Always, under the game; the drone swells as sorts close in and as the forme fills |
| Your maple sort                  | `audio.js` (you)                | A dry wooden tock when you move                                         |
| Robots (lead sorts)              | `audio.js` (robots)             | A shower of small metallic ticks; louder the nearer the closest sort is  |
| Crashes                          | `audio.js` (crashes)            | Sort against sort: a double clack with a ringing tail, raised a pentatonic step for each crash in a chain |
| Scrap                            | `audio.js` (scrap)              | A sort walks into pie: a dull thunk and a rattle                       |
| Landing                          | `audio.js` (land)               | A stage `land` event, wired in `main.js`                               |
| Turn start                       | `audio.js` (turnStart)          | A stage `turnStart` event, wired in `main.js`                          |

The stage emits `crash`, `land` and `turnStart` events, and `main.js` connects them to `audio.js`.
Sound and mute are settings in the Hall as well as the page's own sound toggle.

## Hall integration

- **Bridge.** `desk/hall.mjs` wraps the bridge. Opened on its own, the bridge is missing and every
  call does nothing. It exports `onHallPause`, `onHallSound`, `onHallMotion`, `onHallAppearance`,
  `leaveForHall`, `setOnGameMenu`, `offerPackage`, `reportResult` and `offerPoster`.
- **Result.** `session.js` builds the Hall's result from `desk/packages.mjs`: `xpEvents` (the run's
  XP events, with the marks and any promotion as details), `cronStats` (`levelsCleared` and
  `chainKills`, the two `cronGoals` in the manifest), and the packages this run earned from
  `earnedPackages`. Cheated runs send nothing.
- **Packages.** The ids are the manifest's ids, and their titles are in `desk/package-titles.mjs`.
  The host offers each package to the Hall once per visit.
- **Daily numbering.** `desk/daily.mjs` uses `DAILY_EPOCH = '2026-09-01'` as Daily #1, the same
  epoch as the kit, so the numbers agree. The seed is `robots-classic:daily:<date>`. Hosted games
  never import the kit, so `kitRng()` reimplements the kit's `createRng` reduced to what the Daily
  needs, and the tests pin it to values from the real thing.
- **Saved progress.** `desk/store.mjs` keeps everything under the `usr-games:` prefix, so the Hall's
  "Forget everything" clears the career, the day book, the specimen book and the Daily Sheet with the
  rest. Every storage call fails quietly, so the game plays on with fresh defaults if storage is
  missing or full.

## Tests

Run from the app folder:

```
cd games/robots-classic/app && node --test tests/*.test.mjs
```

| Test file                     | What it proves                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `fidelity.test.mjs`           | The engine matches the owner's earlier golden-tested port field for field, turn by turn, across five seeds, three AI modes and forty turns each. The reference is read from outside the repo and is never copied in |
| `game.test.mjs`               | Engine unit tests: the turn loop, placement, scoring, the two AI variants, and the hunter's two-step move |
| `ai.test.mjs`                 | The Coordinated and Hunter-killer variants; Classic is covered by the fidelity suite               |
| `hints.test.mjs`              | The hint planner's forecasts come true exactly when the advised key is taken                       |
| `commands.test.mjs`           | Command-level rules: field bounds, every key, crashes, waits, counts, runs, quit, and the blocked counted run |
| `keymap.test.mjs`             | No key does two jobs, and every original command is reachable from the keyboard                    |
| `scenarios.test.mjs`          | End-to-end engine scenarios: start and quit, scores, movement, crashes, levels, death, teleport, waiting, the optional modes, the score layout and replay |
| `override.test.mjs`           | Each Override flag does what it says and marks the game as cheated                                 |
| `replay.test.mjs`             | Replays reproduce every turn                                                                       |
| `rng.test.mjs`                | The glibc `rand` port                                                                              |
| `run.test.mjs`                | The counts a run keeps                                                                             |
| `quests.test.mjs`             | Each proof mark kind and its check                                                                 |
| `career.test.mjs`             | Jobs, shelves, ranks and the open-next rule                                                        |
| `daily.test.mjs`              | Daily numbers, weekday sheets, the seed and the share line                                         |
| `codex.test.mjs`              | Which specimen pages a moment finds                                                                |
| `chronicle.test.mjs`          | The day book's accounts                                                                            |
| `packages.test.mjs`           | Packages, cron stats and XP events                                                                 |
| `package-titles.test.mjs`     | The package titles match the manifest                                                              |
| `session.test.mjs`            | The run's end-to-end bookkeeping                                                                   |
| `store.test.mjs`              | Saved progress, against an in-memory stand-in for localStorage                                     |

Two comments in the source still name `tests/golden.test.js`, the earlier suite's name. The current
suite for the same job is `fidelity.test.mjs`.

Scripts live in `games/robots-classic/scripts/`. `serve.mjs` is a minimal static server for the
standalone game and the screenshot harness. `calibrate.mjs` plays each job's seed with the hint
planner as a stand-in player, so every job ships with a seed known to be winnable; run
`node ../scripts/calibrate.mjs --verify` from the app folder to re-check them. `shots.mjs` and
`snap.mjs` take screenshots through the page's capture hooks on a manual clock. Take screenshots only
when a visual check is really needed.

## Kit candidates

- `kitRng()` in `desk/daily.mjs` is a reduced copy of the kit's `createRng`. If the kit owner adds a
  hosted-safe export, the copy can go. The wave's kit owner decides.
