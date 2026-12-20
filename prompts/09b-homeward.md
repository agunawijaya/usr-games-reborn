# Prompt 09b — Homeward, stage 2 to shipped (backgammon)

> Continues prompt 09. Run in Claude Code from `E:\Projects\usr-games-reborn`. Your folder:
> `games/backgammon/`. Port **5288** (unchanged). Recommended: Claude Opus 5.5, effort **xhigh**, as
> director; delegate per CLAUDE.md "Crew and efficiency". Other sessions (21 Colossal Cave,
> 23 phantasia, 16b Pied Type) may be running at the same time: stay in your folder.

## 0. Read first
1. `CLAUDE.md` (13 hard rules + "Crew and efficiency"), `AGENTS.md`,
   `.claude/skills/retro-reborn-builder/SKILL.md`, `prompts/wave2-shared.md` (rules 1–9 still apply,
   except the port list and "P1-Z owns the Hall", which are over).
2. `prompts/09-backgammon.md`, the whole design. Everything in §3–§5 there that is not built yet is
   this prompt's scope.
3. `games/backgammon/docs/NOTES.md`: stage 1's verified facts, the 1980 player's capture, the three
   opponents and their first balance numbers. Add to it; do not rewrite it.
4. One recently shipped native game as the integration example: `games/pig/` (Settings, Hall bridge,
   docs set, e2e layout) or `games/cribbage/` (a board game with an AI and a coach-like hint).

## 1. Owner checkpoint result (2026-12-12)
The hero frames (`docs/media/hero/`, Café Table light and Lamplit Study dark) are **approved** with
three changes. Make them first, re-shoot the six frames, and keep the old ones out of the repo:
1. **Moves list on the Home screen** is bottom-aligned and leaves the top half empty. Align it to the
   top, newest move last, auto-scrolling. Do the same in every state.
2. **Roll button contrast in Café Table.** Pale label on salmon fails AA. Fix it to ≥ 4.5:1 for text,
   in both themes, and check every other filled button against the same bar.
3. **Double button looks disabled while it is usable.** Give buttons three clearly different
   states: enabled, disabled (with a tooltip that says why, for example "You hold the cube" or
   "Cube off in this mode"), and pressed/focused.

## 2. Scope (what is left from prompt 09)
- **The full play screen** around the approved look: drag and click moves with lit targets and the
  die that gets there, the combined hop, undo within the turn, Confirm. The Notation box with
  completion and plain error messages (reuse the 1980 move language exactly as NOTES records it,
  including `13/34` meaning two checkers).
- **The cube** as match points only (no stakes, no currency; rule 11). On/off toggle; off in Learn.
  Crawford rule in matches (the original has none; note the difference in CHANGES-FROM-ORIGINAL).
- **Coach** (on/off; forced off in Daily and in "ranked" matches): the one-line notes and "What would
  the coach do?" from `coach.ts`, using the Champion's evaluation with 1-ply plus a rollout in a
  **worker**, never on the main thread.
- **Modes:** Learn (nine lessons following teachgammon's arc, our own words, scripted positions with
  checks; none of the original tutor text), Match (1/3/5/7 vs Gamekeeper / Strategist / Champion),
  Table (two players, gamekeeper checks every move and names the problem, as the original does),
  Daily Position (a best-move problem verified by rollouts, shared through the kit's daily and share),
  Classic notation challenge.
- **Signature moment:** the bear-off "home" cascade, the board lighting from far point to home, the
  gammon wobble, and the tumbling dice. Reduced-motion versions of all of them.
- **Sound:** synthesised, quiet by default: dice on wood, checker clicks, the cube, the cascade.
- **Achievements:** the ~12 in prompt 09 §3, plus cron goals. `poster(...)` (dice mid-tumble at
  lamplight) and `demo(seed)`.
- **Hall integration**, at the very end only (see §5).

## 3. Balance and tests
- Run the 2,000-game balance matches between the three opponents (stage 1 ran 400). Record the
  numbers with ± and the seed in NOTES, and lock them with tolerance tests.
- Keep `original.test.ts` green (the 1980 player must still match every captured move).
- Vitest for the cube, the Crawford rule, match scoring, lessons and the daily generator (same date →
  same position, best move confirmed).
- Game-scoped Playwright: a full game by mouse, by keyboard (cursor over points + Enter, digits to pick
  a die), and by notation; lessons 1–9; cube offer / accept / refuse; Daily; every navigation exit; both
  themes at 1280×720 and 1920×1080. 60 fps at 1920×1080 during the dice and the cascade.
- Test only what you changed while you work, and run the full game suite once at the end.

## 4. Crew
Opus directs, owns the play screen's feel, the Coach and the art. Delegate:
- lesson scripts and their checks, the daily generator tests and the Playwright specs → Sonnet or
  OpenCode DeepSeek v4 Pro;
- docs (ABOUT, HOW-TO-PLAY with the full controls table, ARCHITECTURE, CHANGES-FROM-ORIGINAL) → Haiku
  or Agy Gemini Flash, reviewed by you;
- balance runs → one heavy job at a time, in the background.
At most 8 worker threads. Screenshots only when needed, into `docs/review/<YYYY-MM-DD>-backgammon/`.
One `docs/TOKEN-LOG.md` row per task.

## 5. Shipping
At the very end re-read `docs/PROGRESS.md`, `apps/hall/src/catalog/catalog.json` and the README
generator input. Change only Homeward's own row and line:
- the catalog moves from `"source": "placeholder"` to the game;
- delete `placeholders/backgammon.json` only if the other shipped games did the same;
- PROGRESS: `backgammon | Homeward | native | shipped | 09, 09b | hero frames approved 2026-12-12
  with three changes …`.
Then run `pnpm run docs:readme`.

## 6. Report
Verified facts added, balance numbers, fps, deviations and why, known gaps, kit changes needed (not
made), exact commands. **No commits, no pushes.**
