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
  scenes only, stops for the owner). The full `21-adventure.md` follows after the owner reviews it.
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
- Modification prompts for the adopted battlestar, trek and robots (owner will describe the changes).
- Consolidation + QA once most games exist.

## Paste-in note for every session
"Read `CLAUDE.md` and `.claude/skills/retro-reborn-builder/SKILL.md` first, then run
`prompts/<file>.md`. Summarise the hard rules in five lines before you start. Do not commit."
