# NOTES — Pied Type (robots-classic)

Working notes from prompt 16. The hero-frame checkpoint (§3 step 1) and the engineering pass (§3
step 2, engine + tests) are both recorded here; later stages add their own sections rather than
rewriting these.

## What exists so far (end of step 2)

- `app/src/engine/{constants,rng,game}.js` — the pure rules engine, plain JavaScript, no DOM.
  **Decision reversed from an earlier draft of this stage** — see "Why the engine is plain
  JavaScript, not TypeScript" below.
- `app/src/render/` — the Three.js render layer, unchanged since the hero-frame checkpoint.
- `app/src/main.js` — still a **harness**, not the game: it boots the stage on a staged board and
  exposes `window.__hero` for a screenshot script. There is still no input layer, no classic view,
  no desk (career/chronicle/codex/quests), no Hall bridge — all of that is stage 3 onward.
- `app/tests/*.test.mjs`, run with `node --test tests/*.test.mjs` from `app/` (42 tests), the same
  way `wump-classic/app/tests/wump.test.js` tests `engine.js` directly: unit tests for the rules,
  plus a **fidelity suite** that re-verifies this engine against the reference port directly (see
  below) instead of taking its faithfulness on faith.

## Why the engine is plain JavaScript, not TypeScript

An earlier draft of this stage wrote the engine in TypeScript, compiled to `.js` with a one-off
`tsc` step, reasoning from prompt 16 §4's "Pure engine in TypeScript (no DOM)" on its own. The
architect checked that against the other five adopted `-classic` games' actual files (not just
their manifests) — `atc-classic`, `blocks-classic`, `hangman-classic`, `snake-classic`,
`worm-classic`, `wump-classic` — and all six are zero-build plain `.js`/`.mjs` throughout `app/src`,
with no TypeScript and no build step. `games/robots` (the *other* robots entry, the stadium
original) is the one hosted game here with `hosted-vite` and full TypeScript, but it's a
from-scratch native build, not a `-classic` adoption — the wrong precedent for this folder, which
is adopting a zero-build vanilla-ES-module port like the other six. A one-off `tsc` build step that
nothing else in the repo has, and that isn't wired into any existing build or typecheck pipeline,
would be a real inconsistency, not a style choice. Reverted: `game.js`/`rng.js`/`constants.js` are
now the only source (no `.ts` siblings, no `tsconfig.build.json`, no `games/robots-classic/
tsconfig.json`), same logic, same 42 tests passing, now run with Node's own test runner instead of
vitest (also matching the siblings — none of them use vitest either).

## Seeding: the glibc RNG stays, the kit's RNG joins at the daily-number seam

AGENTS.md §6 asks every engine to be "seeded and deterministic with the kit RNG." This engine
instead keeps the reference port's bit-exact port of glibc's `rand()` (`app/src/engine/rng.js`).
That is deliberate, not an oversight: the entire point of this generator is that `seed: N` here is
`srand(N)` in the compiled C — the property the reference port's own golden tests depend on, and
the property the fidelity suite below depends on too. Swapping it for the kit's `createRng` (sfc32)
would silently break that identity for no gain, since nothing about robots' board generation needs
the kit RNG's own properties (splitting, save-as-JSON state, `weighted()`, …).
The kit RNG's proper home in this game is the seam prompt 16 doesn't touch yet: `daily.mjs` (stage
3+) turning the kit's `dailySeed('robots-classic')` into the *seed number* that then gets handed to
this engine's own `newGame({ seed })` — using the kit RNG to pick the day's seed, while the engine
that consumes it stays byte-for-byte faithful to `srand(seed)`. Flagging now so stage 3 doesn't
"fix" this into losing fidelity.

## Verified against the reference port — now actually re-run, not taken on faith

`app/tests/fidelity.test.mjs` imports the reference port's own `src/engine/game.js` directly
(read-only, by absolute path — nothing copied into the repo) and drives both engines through
identical key streams across 5 seeds × 3 AI modes × 40 turns each, asserting every field of state
matches turn by turn: position, score, every live robot, every heap, `dead`/`phase`. All pass. This
does not re-run the reference port's own oracle against the compiled C (that needs WSL + gcc, per
its README, not set up in this environment) — it re-runs *this* engine against the already-golden
reference engine, which is the re-verification prompt 16 §4 asks for ("re-run them here, don't
take them on faith") given what's actually reachable from here.

**One real divergence this caught**, worth recording because it was a genuine bug, not a fidelity
suite false positive: this port's `DEFAULT_OPTS.safeWait` was `true` — but the reference engine's
own default is `false` (the original C's risky `w`; the *page* opts into the safe `w` by passing
`{ safeWait: true, ...opts }` when it starts a game, same as `main.js` here does via
`?w=risky`). With the engine defaulting to safe, a `newGame({ seed, ai })` call with no explicit
`safeWait` — exactly what the fidelity suite does, and what a future test or tool might do — played
differently from the reference the moment a `w` landed next to an already-adjacent robot. Fixed by
matching the reference's own layering: the engine defaults to the original's risky behaviour,
and only the harness (`main.js`) opts into the safe default for a player. See `game.js`'s comment
on `DEFAULT_OPTS`.

Two things carried over verbatim and now covered by the unit tests too (not just inherited):
- `getMove`'s resumable state machine (`s.gm`: top/over/digits/query) and the "blocked run clears
  Running but not the count" fix (port ADR 007, the `count-run-hang` scenario).
- The hunter-killer elite's two-step move and the coordinated AI's sidestep (port ADR 004) — both
  exercised directly in `app/tests/game.test.mjs` and across all 40-turn runs in the fidelity
  suite.

## A naive-bot sanity figure (robots has no probabilistic balance to tune)

Unlike a dice or card game, robots(6) has nothing to simulate for balance — level sizes
(`min(level * 10, 40)`) and scoring (`+10` a robot, `+600` the advance bonus) are fixed constants
from the original, not tunable knobs. The only simulation-shaped question is "how forgiving is
blind play," so: an "always wait" bot (risky `w`, classic AI) across 30 seeds never survives past
level 1 — every run dies there, after a median of ~6 turns, scoring ~11 points (a little over one
robot) on average before a robot reaches it. That tracks with the original's own design: `w` is
a reward for a cleared-enough board, not a substitute for moving.

## STAGE 4 TODO — texture/lighting richness gap (owner-acknowledged, do not lose this)

The owner reviewed the hero frames twice and approved the direction as a starting point, but
noted — and the architect agreed — that **full texture richness is still well below the reference
port's own polish**: wood grain, the dark-mode lamp-pool mood, and ink texture all read thinner
here than in the reference port's screenshots. This was explicitly accepted as in scope for
**stage 4 (the art pass)**, not the hero-frame checkpoint — recorded here so it is not quietly
dropped. Concretely, when stage 4 runs:
- Compare dark-mode renders directly against the reference's `media/02-preview.png` and
  `03-chain.png` side by side, square by square, not just "does it look moody."
  `app/src/render/forme.js`, `textures.js` and the `Stage` lighting rig in `renderer.js` are the
  files to revisit; the hero-frame checkpoint's own NOTES (below) already traces one root cause
  (tone-mapping exposure crushing the paper texture) and the fix that followed, but stopped once
  the result was "clearly in the right direction," not "matches the reference's polish."
- The font substitution (IBM Plex Mono standing in for Alfa Slab One) is still open — see "Font
  substitution" below; this is the natural point to revisit it with the owner.
- Re-check the post pass decision (dropped for the checkpoint, see "Dropped for this checkpoint"
  below) now that real texture work is in scope — bloom/DoF may matter more once the textures
  themselves read correctly.

## What this checkpoint's own harness found (bugs in the port of the *harness*, not the engine)

- `Marks.preview(pred, …)` expects the whole `{ moves, crashes, … }` object `predictSteps()`
  returns, not just `pred.moves`. Passing the array alone threw `pred.moves is not iterable`
  inside `marks.js`.
- Vite's dev-server transform rewrites bare module specifiers (`import * as THREE from 'three'`)
  itself and does not consult the page's own `<script type="importmap">` — so the vendored
  Three.js, loaded exactly as the reference port loads it, 500'd under `vite dev`. The harness is
  served with a tiny static file server instead (`scripts/serve.mjs`, ported from the reference
  port's own `scripts/serve.mjs`), matching how the reference port serves itself.
- `<canvas>` is a replaced element: `position: absolute; inset: 0` does **not** stretch it to fill
  its container the way it would a `<div>` — a replaced element with `width`/`height` left `auto`
  sizes to its intrinsic box (300×150) even with every inset at 0. Fixed by setting `width: 100%;
  height: 100%` explicitly on `#scene` in `src/ui/style.css`.
- The manual clock (`clock.manual`, used for screenshots) only advances when something calls
  `stage.step(ms)`. `Stage.death()` and `Press.play()` resolve through chained promises (a timer
  firing, then an `await` that starts the next stage), and those continuations only run once the
  current synchronous job ends. A tight `for` loop of `stage.step(16)` calls with no yield between
  them stepped the clock straight past every deadline without ever letting the chain advance —
  `runToDeath()` hung forever. Fixed with a `pump()` helper in `main.js` that `await
  Promise.resolve()`s between steps, so the chained continuations actually get to run.

## Light and dark (hard rule 10)

Pied Type's art direction is a print shop worked after hours — a night scene by premise, not a
day/night cycle. Rather than skip the Hall's two required appearances, "light" opens up the room
as if dawn were coming through the shop window (cooler, brighter key and fill light, a higher
exposure) while "dark" keeps the reference port's own warm lamp-lit night. Both are real lighting
rigs on the same geometry, not one derived by inverting the other. Open question for the owner:
does this reading of rule 10 fit, or should "light" be a different kind of scene entirely (a
daytime proof-room, say)?

## Font substitution (see also the report's open questions)

The reference port pulls "Alfa Slab One" (glyph geometry), "Caveat" (pencil script) and "Libre
Caslon Text" (the proof's colophon) from Google Fonts. This repo forbids a font CDN. Swapped to:
- **IBM Plex Mono** (already self-hosted in this repo) for the glyph geometry and general UI —
  legible and bold enough to extrude, but a true slab serif would read closer to cast type. Not
  self-hosted yet because adding it means a new `@fontsource/alfa-slab-one` devDependency, and
  AGENTS.md §5 asks that any new dependency be cleared with the owner first while other sessions
  are running.
- **a system cursive stack** (`"Segoe Script", "Segoe Print", cursive`) for the pencil marks, and
  **a system serif stack** (`Georgia, "Times New Roman", serif`) for the proof's colophon — both
  need no files and no network request, at the cost of not matching exactly across platforms.

## Dropped for this checkpoint, not forgotten

- The bloom/depth-of-field post pass (`src/render/post.js` in the reference port). Every quality
  tier here renders straight to the canvas. `Stage.post` is `null`; every call site was already
  guarded with `if (this.post)`, so nothing else had to change.
- The `-A` auto-bot, the classic curses view, and the override/cheat layer. None of the three
  render anything for the hero frames; they come back with the engineering pass (prompt 16 §3
  step 2) and the wireframes/input pass (step 3).

## Simulation / balance numbers

None run yet — this checkpoint stages positions directly with `arrange()` rather than playing a
level out, so there is nothing to measure. The reference port's own balance numbers (level sizes,
AI variants) are inherited unchanged and will be re-verified in the stage-2 pass per prompt 16 §4.

---

# Stages 3–8 (prompt 16b, owner decisions of 2026-12-12)

The hero-frame notes above stand as a record of the checkpoint; everything below is what stages
3–8 changed or found.

## The engine is the reference engine again, in full

The checkpoint's engine was a cut-down copy (no curses screen, no auto-bot, no Override, no
skip/set level). Stages 3 and 5 need all of them, so `app/src/engine/` now carries the reference
port's `game.js`, `screen.js`, `auto.js`, `hints.js`, `replay.js` and `scores.js` unchanged in
behaviour; the only edits are the header (where it came from) and `frameOf`, which moved into
`game.js` (replay.js re-exports it) and gained the `epitaph` field the press reads. `rng.js` kept
this folder's commented version (same algorithm). The 42 tests of stage 2 still pass untouched.

The decisions recorded above still hold: plain JavaScript and zero build, `node --test`, the glibc
`rand()` as the board generator, and the engine defaulting to the original's risky `w` while the
page opts into the safe one.

**Fidelity, re-run here.** `app/tests/fidelity.test.mjs` imports the reference engine read-only
and drives both in lock-step, comparing every field and all 24 rows of the curses screen after
every pass: whole auto-bot games (8 seeds, plus auto-bot with `-a` and with `-t`), advance games,
auto-teleport games, real-time games driven by `tick()`, counts (`5l`, `3t`, Esc inside a count),
runs, `w` with the safe flag off and on, the quit query, upper-case commands, coordinated and
hunter-killer games that reach formes 4–6, the Override flags all off (and toggled on and back
off), and a replay round-trip to the same `stateHash` for every game. **No divergence anywhere.**
The reference's own golden traces (recorded from the compiled C) were not copied into the repo;
its non-golden tests were re-expressed here (`commands`, `hints`, `keymap`, `replay`,
`scenarios`, `override`, `ai`).

## Daily Sheet: the kit picks the seed number, glibc lays out the board

`desk/daily.mjs` reproduces the kit's `dailySeed('robots-classic', key)` string and the kit's
`createRng` (cyrb128 + sfc32 + 12 warm-up draws) exactly; the first draw `>>> 1` is the engine
seed, the next draws pick the day's three marks. `tests/daily.test.mjs` pins five draws for three
dates against values taken from the real kit with `tsx`. The weekday rule: Monday classic,
Tuesday coordinated, Wednesday classic `-a`, Thursday hunter-killer, Friday classic `-t`, Saturday
coordinated `-a`, Sunday hunter-killer `-a`. One counted run a day, no hints and no Override; the
share line never carries a link.

## The apprenticeship, calibrated by a bot

Twelve jobs on three shelves; a job is delivered when its forme goal is cleared, which ends the run
as a win with a clean proof pulled and stamped PASSED. Every seed was found with
`scripts/calibrate.mjs`: the hint planner (the reference's own look-ahead, `engine/hints.js`)
plays each job with the safe `w` and must deliver it with a forme to spare. The table (seed, goal,
the bot's turns) is in `app/src/desk/career.mjs`; re-check with
`node ../scripts/calibrate.mjs --verify` from `app/` (about a minute). Job 9 is real time; a bot
that thinks between keys cannot play the clock, so its seed was calibrated in turn mode (same
layouts). Ranks follow jobs delivered: Printer's devil 0, Apprentice 2, Improver 4, Journeyman 6,
Compositor 9, Master printer 12.

## The two cheat layers and the records

The hint panel never changes the game; a run that used it keeps a ✎ in the high scores and can miss
the "never open the hint panel" mark. The Override stamps the run CHEATED (badge on screen, stamp on
the proof) and the session keeps it out of the career, the Daily, the high scores, the replays, the
tally, the packages and the Hall's result; the day book still writes it up, stamped
(`tests/session.test.mjs` proves each exclusion). The Daily allows neither layer.

## Art pass (stage 4): what actually closed the gap

Compared square by square with the reference's `media/02-preview.png` and `03-chain.png`, the
checkpoint's thin wood, grey paper and weak lamp pool had two causes, not a texture problem:
1. **The harness overrode the reference rig.** Its own `setTheme` set the hemisphere colour to a
   brown that flattened the paper and dropped the fill; the reference rig, used as is, gives back the
   cream sheet, the warm pool round you and the grain of the furniture.
2. **The post pass was dropped.** `render/post.js` (ACES, a warm lift in the shadows, vignette,
   grain, and depth of field during chain slow motion) is back on High. With both restored the dark
   frames match the reference's polish material for material, because they are the reference's
   materials and light.

`forme.js`, `textures.js` and `sorts.js` needed no change. The renderer now has two complete rigs
(`RIGS` in `render/renderer.js`) and `setAppearance()`; `setPressure()` dims each rig from its own
values as the formes fill.

**Dawn (light).** The owner approved "the same shop at dawn through the window: cooler and brighter
key and fill". First attempts blew the cream sheet to cold white: the ACES shoulder drains colour
from bright paper, and a strong cool hemisphere fill flattened the shadows. What works: a low window
sun from the right as the key (pale, still cooler than the night lamp's amber), long crisp shadows
raking across the sheet, a blue sky fill in the shade, less environment reflection on the lead so it
reads as metal, and an exposure of 0.8 so the paper keeps its tone and grain. The work lamp stays as
a small warm accent.

**Fonts.** Alfa Slab One (owner-approved) now sets the glyphs, the title and the headings. Caveat
was also self-hosted, under the owner's rule "only if the system stack looks clearly worse": on
Windows the stack finds Segoe Print, but anywhere else a generic `cursive` is Comic Sans or similar,
and the A/B of the chain count and the bonus slug was not close. Libre Caslon Text was not
self-hosted: Georgia reads well for the colophon and the UI serif.

## Other things found and fixed in these stages

- `noteTurn` (desk/run.mjs) marks the run ended at the death itself; the session's first
  "already finished" guard read that flag and never wrote the run up, so no results appeared. The
  session now keeps its own written-up marker.
- A sideways camera move to clear the game menu's column skewed the forme and thickened the fog.
  The menu (and the results sheet) now shift the lens instead (`camera.setViewOffset`), so the
  forme keeps its product-shot angle and simply sits in the free space; the fog is scaled back by
  distance.
- The repo's words guard flags "hurry" as pressure copy; the stage's skip-the-animation call is
  `skipAhead()` now.
- The classic view reprints the original's own legend text (`Directions:`, `w:  wait for end`,
  `+:  robot` …) because it is the original 80 × 24 screen, character for character, and is
  golden-checked. It is the one place the original's wording is on screen; everything else is ours.

## Performance (stage 7): 60 fps on both signature moments, every tier

Measured with `node games/robots-classic/scripts/perf.mjs` on the real clock at 1920 × 1080
(laptop RTX 4060 through ANGLE/D3D11), on a staged 26-sort chain collision and a full Death Proof:

| Tier | Chain collision | Death Proof |
| --- | --- | --- |
| High (post pass: ACES, vignette, grain, depth of field in the chain's slow motion) | 60.0 fps, p95 16.7 ms | 58.5 fps, p95 16.8 ms |
| Low (no post pass, 2048 shadows) | 60.0 fps, p95 16.7 ms | 58.8 fps, p95 16.7 ms |
| Lite (Lambert, no shadows; chosen by itself on a software GPU) | 60.0 fps, p95 16.7 ms | 58.6 fps, p95 16.7 ms |

The Death Proof's average sits just under 60 only because of the moment of capture itself (the
proof's bite map is drawn then); every frame of the roll is on time. No extra quality tier was
needed. Three stalls were found and removed on the way, all invisible in the reference port's own
numbers because they only show on the impact frames:
1. **The pencil and ink layers re-uploaded a GPU-backed 2D canvas every frame** while a chain's
   red-pencil marks animate and its drops land (a read-back stall: the chain ran at 48 fps with a
   p95 of 50 ms on every tier). Those two canvases are now CPU canvases (`willReadFrequently`),
   so an upload is a plain copy; stain uploads are also batched to every 90 ms while drops land.
2. **The press compiled two shader variants at the start of the roll** (≈ 450 ms). The start-up
   warm-up compiled for the screen, but on High the scene is drawn into the post pass's linear
   target without tone mapping, and three keys its programs on that. The warm-up now dresses the
   sheet with a stand-in proof, compiles into the post target and draws one real frame.
3. **The proof's laid paper was regenerated from noise on every death** (≈ 60 ms at the moment of
   capture). It is made once, in idle time after boot, and copied.

## Hall checks

Inside the Hall (a dev Hall on port 5316, catalog line added) a scripted walk confirmed: the game
opens on its menu with Back to the Hall, follows the Hall's light look, reports its title screen,
Escape there returns to the Hall, sound follows the Hall's level, the pause menu ends with Back to
the Hall (asks first, then leaves), and no request leaves the Hall's origin. The suite's own Hall
project (`ROBOTS_CLASSIC_HALL=1 … --project=hall`, 13 tests) fails on this machine today at the
shared `runInHall` helper's first step, waiting for the Hall's player style; wump-classic's
untouched Hall suite fails the same way against the same server, with or without this game in the
catalog, so it is recorded here rather than treated as a Pied Type fault.
