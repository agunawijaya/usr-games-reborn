# Prompts — run order and status

Prompts are written by the architect and run by Claude Code sessions from the repo root. Never edit a
prompt that is running or done; fixes arrive as addendum prompts (for example `00a`).

| # | Prompt | Runs | Depends on | Owner checkpoint | Status |
|---|---|---|---|---|---|
| 00 | [Foundation — repo, kit, progression, bridge, Hall](00-foundation.md) | alone | — | Hall hero frames (18) — approved | paused at checkpoint; continues via 00a |
| 00a | [Addendum — Hall styles: Console Home + Holo Collection](00a-hall-styles.md) | alone, same session as 00 | 00 Stage 1 | new hero frames (10) | ready |
| 01 | [Adopt eight finished games (hosted)](01-adopt-eight-games.md) | alone | 00 + 00a done | after pom + robots pilot | ready |
| 02 | [Skyloom — atc](02-atc.md) | wave 1 (kit owner) | 00, 00a, 01 done | hero frames (3 scenes × light/dark) | ready |
| 03 | [Hush the Wumpus — wump](03-wump.md) | wave 1 (no kit) | 00, 00a, 01 done | hero frames (3 scenes × light/dark) | ready |
| 04 | [Noodle Nine — worm](04-worm.md) | wave 1 (no kit) | 00, 00a, 01 done | hero frames (3 scenes × light/dark) | ready |
| 05 | [Full Pockets — snake](05-snake.md) | wave 1 (no kit) | 00, 00a, 01 done | hero frames (3 scenes × light/dark) | ready |

## Wave 1 (02–05) — how to run
Four parallel Claude Code sessions, one per prompt, each on its own dev port (5273–5276). Start them
together only after 00, 00a and 01 are done. Each stops at its hero-frame checkpoint; review the four
sets of frames, then let them continue. Only the atc session may change `packages/kit`.

## Planned next
- **C1 — [Consolidation](c1-consolidation.md)**: done 2026-10-02 (review in `docs/media/review/REVIEW.md`).
- **P1 — polish wave** (three parallel sessions, may run alongside wave 2; each stops at before/after
  frames): [P1-C Control Room 1986](p1-c-control-room.md) (port 5283, on-ramp order buttons that type
  for you) · [P1-L Lightkeeper](p1-l-lightkeeper.md) (port 5281) · [P1-Z Zoomies + Hall pause pill
  fix](p1-z-zoomies.md) (port 5282, only P1-Z may touch `apps/hall/`).
- **Wave 2** (four parallel sessions, may run alongside P1; rules in [wave2-shared.md](wave2-shared.md);
  nobody owns kit/bridge; `apps/hall/` belongs to P1-Z): [06 Sinkers — blocks](06-blocks.md) (5285) ·
  [07 Fivefold — gomoku](07-gomoku.md) (5286) · [08 Double Cross — dab](08-dab.md) (5287) ·
  [09 Homeward — backgammon](09-backgammon.md) (5288). Each stops at its hero frames.
- Wave 3 (cards and dice): cribbage, canfield, fish, mille, pig, monop.
  - **Ready:** [10 Thirteen Down — canfield](10-canfield.md) (port 5289, owns `packages/kit/cards`) ·
    [11 Before the Tide — hangman](11-hangman.md) (port 5290). Both follow `wave2-shared.md` with their
    own overrides, run in parallel, and stop at hero frames.
- **12, 13 and 14 are READY** (designs approved 2026-10-11; 13 is "Number Sprint" with two
  player-selectable themes, Sprint and Atom; 14 adds flag semaphore as a sixth machine by owner request).
- Wave 4 (words and numbers), three parallel sessions, all Opus 5.5 `xhigh`, each stops at hero
  frames, follow `wave2-shared.md` with their own overrides (no kit changes):
  [12 Chain Letter — letters](12-letters.md) (5291) · [13 Number Sprint — arithmetic, factor, primes,
  number](13-arithmetic.md) (5292) · [14 Dits & Daws — caesar, morse, bcd, ppt, banner](14-signal.md)
  (5293).
- **15 READY:** [15 Deeds & Dice — monop](15-monop.md) (port 5294; Opus 5.5 `xhigh`; 3D tilt-shift
  miniature with three boards — Harbour City, Ring Colony, Pop-up 1904; AI rivals with Markov
  valuation and negotiation; two owner checkpoints: hero frames, then a vertical slice).
- **16 READY:** [16 Gone Fishing — fish](16-fish.md) (port 5295; Opus 5.5 `xhigh`; uses
  `packages/kit/cards` unchanged; design approved 2026-10-12).
- **17 READY:** [17 Detour — mille](17-mille.md) (port 5296; Opus 5.5 `xhigh`; own 101-card deck;
  design approved 2026-10-12).
- **18 READY:** [18 Fifteen-Two — cribbage](18-cribbage.md) (port 5297; Opus 5.5 `xhigh`; uses
  `packages/kit/cards` unchanged; design approved 2026-10-15).
- 16, 17 and 18 can run as three parallel sessions.
- **19 and 20 READY (2026-12-05), run in parallel:** [19 Oinkway — pig](19-pig.md) (port 5298; Pig
  Latin game plus the folk dice game Pig, switchable in Settings — the old "dice" placeholder was a
  mistake: BSD `pig` is a Pig Latin filter) · [20 Either Way — quiz](20-quiz.md) (port 5299; our own
  question banks). Both follow the new **Crew and efficiency** rules in `CLAUDE.md`.
- **21-preview READY (2026-12-07):** [21-preview Colossal Cave paper pop-up style
  preview — adventure](21-adventure-preview.md) (port 5300; Fable 5.2 high or Opus 5.5 `xhigh`; four
  scenes only, stops for the owner). Done and approved 2026-12-09 (commit `3e3699f`).
- **21 READY (2026-12-09):** [21 Underfold — adventure](21-adventure.md) (port 5300; Fable 5.2 high or
  Opus 5.5 `xhigh`; grows from the approved paper pop-up preview; original Crowther & Woods text,
  Storybook and Classic modes, typed parser plus chips and scene clicks, scenery that answers,
  differential test against the original C; four owner checkpoints, starting with hero frames). Do not
  run alongside another session that changes `pnpm-lock.yaml`.
- **22 READY (2026-12-07):** [22 Deepwick — hack](22-hack.md) (port 5301; Fable 5.2 high or Opus 5.5
  `xhigh`; horror cellar roguelike for pre-teens; three phases, stops at three owner checkpoints,
  starting with hero frames). Run on its own, not alongside 21-preview or 23-preview (all change
  `pnpm-lock.yaml`).
- **23-preview READY (2026-12-07):** [23-preview Phantasia living-painting style
  preview — phantasia](23-phantasia-preview.md) (port 5302; Fable 5.2 high or Opus 5.5 `xhigh`; three
  ring scenes, walk, one fight, ring travel; stops for the owner). Run after 21-preview, not alongside
  it (both change `pnpm-lock.yaml`). The full `23-phantasia.md` follows after the design talk.
- **23 DONE (shipped 2026-12-20):** [23 Ringward — phantasia](23-phantasia.md) (port 5302; Fable 5.2 high or
  Opus 5.5 `xhigh`; grows from the approved preview; living realm of 8–12 rival adventurers with
  memory, Saga + Daily Quest, eight painted rings; three phases, three owner checkpoints). Do not run
  alongside another session that changes `pnpm-lock.yaml`. Followed by the checkpoint feedback files
  `23-phantasia-*.md`, step C1 and [the ship step](23-phantasia-ship.md); all done.
- Note: `16-robots-classic.md` shares number 16 with `16-fish.md`; both are valid, different prompts.
- **09b READY (2026-12-12):** [09b Homeward, stage 2 to shipped](09b-homeward.md) (port 5288; Opus 5.5
  `xhigh`; hero frames approved with three changes: Moves list top-aligned, Roll button contrast,
  Double button states; full play screen, cube with Crawford, Coach in a worker, Learn / Match / Table /
  Daily / notation, 2,000-game balance, Hall). No new dependencies; safe alongside 21, 23 and 16b.
- **16b READY (2026-12-12):** [16b Pied Type, stages 3-8 to shipped](16b-robots-classic.md) (port
  5295; Opus 5.5 `xhigh`; dawn/night lighting approved, Alfa Slab One self-hosted without a new
  dependency; input, art pass to the reference port's polish, modes, sound, Hall). Must not change
  `pnpm-lock.yaml`; safe alongside 21, 23 and 09b.
- **24 READY (2026-12-19):** [24 Broadside: Midshipman's School](24-sail-school.md) (BL-001; port
  5303; Opus 5.5 `xhigh` director, lessons after the slice delegated; 13 lessons, a code-drawn First
  Lieutenant with four expressions, the hit-chance gauge from the real gunnery code behind golden
  battle tests, Ship's Manual, Practice range; Gunnery aid on until graduation, always off in the Daily;
  owner checkpoint after lessons 1, 4 and 8). Only `games/sail/`, no new dependencies; safe alongside
  21 and 23.
- ~~Modification prompts for the adopted battlestar, trek and robots~~: closed 2026-12-19 by the owner.
  Trek and robots were gamified on 2026-10-02 and have second interpretations (Lightkeeper; Zoomies and
  Pied Type); battlestar stays as the original. Their remaining gaps (trek's bridge glue, keyboard and
  focus, silent games, missing light appearances) move into C2.
- **C2 READY (2026-12-20; drafted 2026-12-19):** [C2 Consolidation: the whole collection](c2-consolidation.md)
  (Opus 5.5 `xhigh` director, alone; audit of every game → owner checkpoint → integration, kit,
  tooling and keyboard fixes → look fixes (sound for the three silent games, light appearances) →
  owner checkpoint). Run only after 21 and 23 are shipped and committed; the architect refreshes the
  issue numbers first.

- **25 READY, WAITS FOR C2 (2026-12-23):** [25 Slippers Ashore - second interpretation of
  battlestar](25-moonstep.md) (port 5304; Opus 5.6 `xhigh` director; all ages; an island as a cut 3D model
  with a day and a night face, direct movement plus buttons plus typing, a flying mini-game that opens
  and closes the story, Night Flight and its Daily; approved mock-up in
  `docs/review/2026-12-23-moonstep/mockup/`; three phases, four owner checkpoints). Run after C2 is
  committed. The original port in `games/battlestar/` stays untouched.

## Paste-in note for every session
"Read `CLAUDE.md` and `.claude/skills/retro-reborn-builder/SKILL.md` first, then run
`prompts/<file>.md`. Summarise the hard rules in five lines before you start. Do not commit."
