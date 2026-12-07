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
