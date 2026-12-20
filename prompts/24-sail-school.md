# Prompt 24 — Broadside: Midshipman's School (BL-001)

> Run in Claude Code from `E:\Projects\usr-games-reborn`. Your folder: `games/sail/` only (a hosted,
> zero-build game: `games/sail/app`). Dev port **5303** for anything new you serve or test. Recommended:
> **Claude Opus 5.5, effort `xhigh`, as director**; delegate per CLAUDE.md "Crew and efficiency"
> (see §7). Other sessions (21 Colossal Cave, 23 phantasia) may be running at the same time: stay in
> your folder, add no dependency, and do not change `pnpm-lock.yaml`.

## 0. Read first
1. `CLAUDE.md` (13 hard rules + "Crew and efficiency"), `AGENTS.md`,
   `.claude/skills/retro-reborn-builder/SKILL.md`. Summarise the hard rules in five lines.
2. **`docs/BACKLOG.md`, section BL-001, in full.** It is this prompt's design: the 13 lessons table,
   the Ship's Manual, the hit-chance gauge, the Practice range, the four packages, the hard constraints,
   and the size and risk notes. Everything there applies unless §1 below says otherwise.
3. `games/sail/app/README.md`, `games/sail/app/UPSTREAM-AGENTS.md`, `games/sail/docs/`, and the code
   you will lean on:
   - `app/src/engine/` (above all `combat.js`, the real gunnery);
   - `app/src/career/` (`service.js`, the Sea Service; `counsel.js`, the First Lieutenant's counsel);
   - `app/src/ui/` and `app/src/main.js` (the game menu, where the fifth card goes);
   - `app/lab.html` / `lab.js` and `app/tests/`.
4. Original source for fact checks (read only): `E:\Projects\BSDGames\BSDGames-master\sail`.

## 1. Owner decisions (2026-12-19)
1. **Lesson order:** every lesson can be opened at any time. The menu shows the suggested order and
   each lesson's anchors. **Graduation (13) unlocks only after lessons 1–12 are passed.**
2. **The First Lieutenant is a character, drawn in code** (zero raster), not a text box. Give him a
   bust portrait in Broadside's look, with at least four expressions: calm, explaining, worried
   (when the player is about to make a mistake), and proud (a pass, an anchor, graduation). He speaks
   in a short speech panel beside the portrait. His highlights (a ring or glow on the screen element
   being taught, plus a dimmed backdrop) point at the real UI, never at a mock-up of it. The player can
   always hide him or ask him again (`?`).
3. **Gunnery aid in the Sea Service:**
   - **on by default until the player graduates**, then off by default, but always switchable in
     Settings;
   - **always off in the Daily Engagement**, so the shared daily stays fair;
   - the service record notes whether the aid was on, and stars and records are unaffected.
4. **Crew:** Opus builds the slice itself, then delegates (see §7).

## 2. Hard constraints (from BL-001, restated)
- **No change to battle rules, AI or Sea Service balance.** Lessons run the real engine on scripted
  starting positions. The harness may freeze the wind or fix the seed, and nothing else.
- **The gauge is computed by the real gunnery code**, never by a separate approximation.
  - If `combat.js` cannot answer "what is the chance?" without side effects, first make a small,
    pure refactor that splits the chance calculation from the dice roll.
  - Before touching anything, add **golden tests**: a fixed set of seeded battles whose full event
    logs must stay byte-identical after the refactor.
- Both input paths everywhere (buttons and typed commands). Keyboard-complete, reduced motion, AA
  contrast. Broadside keeps its single look; no light/dark redesign in this item.
- Our own words for every lesson, manual entry and line the Lieutenant says. Check facts against the
  engine and the original source. No original message strings.
- Shared files (PROGRESS, KNOWN-ISSUES, TOKEN-LOG, catalog, README) only at the very end.

## 3. Pieces to build
- **Lesson harness:** a scripted scenario format (start positions, wind and sea, sparring-ship
  behaviour, goals and pass checks, anchor rules), the step-by-step coach overlay, pass/fail, retry, and
  anchors saved through the game's existing store.
- **The 13 lessons** from BL-001's table. Each lesson:
  - opens with a short explanation;
  - runs a hands-on drill with a pass check;
  - gives up to three anchors;
  - shows **both** the button and the typed command for every order taught.
- **Hit-chance gauge** (lesson 8, the Gunnery aid, the Practice range): for each broadside that bears,
  show the range, every factor that applies (sea, range band, shot, careful load, rake, crew) and the
  chance in words and numbers.
- **The Ship's Manual** (`?` from every lesson and from battle): every number and symbol on screen,
  explained plainly, each entry linked to the lesson that teaches it. Hovering or focusing a value in
  battle shows its manual line.
- **Practice range:** a free mode after lesson 8, with one anchored hulk, adjustable wind and sea,
  unlimited shots, and a tally of hits by factor.
- **Packages:** `school-bell`, `gunnery-officer`, `passed-midshipman`, `top-of-the-class` (39 anchors).
  XP per the progression rules, capped like the Sea Service.
- **Rank:** graduating gives "Passed Midshipman" on the service record. That flips the Gunnery aid's
  default as in §1.3.
- **Menu:** Midshipman's School is the fifth card on Broadside's game menu, in the same style as the
  other four.

## 4. Staged workflow and owner checkpoint
1. Golden tests for the battle, then (if needed) the gunnery refactor with the golden tests green.
2. The harness, the Lieutenant (portrait and overlay), the gauge.
3. **Vertical slice — OWNER CHECKPOINT:** lessons **1, 4 and 8** fully playable, the Lieutenant in all
   four expressions, the gauge on the range drill.
   - Take frames at 1920×1080 into `docs/review/<YYYY-MM-DD>-sail/`. Show at least: lesson 1's
     highlight tour, lesson 4's wind rose drill, lesson 8's gauge mid-drill, and the Lieutenant proud
     at a pass.
   - Critique at least five rounds against "would a 13-year-old get this?".
   - Then **stop and wait for the owner.**
4. After approval: lessons 2–3, 5–7 and 9–13, the Manual, the Practice range, the packages, the
   Gunnery aid setting, then a critique loop (at least 3 rounds) and the full checks.

## 5. Tests
- **Golden battle logs stay identical** (the proof that nothing in the battle changed).
- The gauge matches the engine. On many seeded shots per factor combination, the predicted chance
  matches the observed hit rate within tolerance, and matches the engine's own value exactly.
- Every lesson can be passed by its scripted solution, and fails on a scripted wrong answer.
- Playwright: every lesson by buttons and by typed commands, Graduation unlocking, the Manual from
  battle, the Practice range, the Gunnery aid on/off, Daily Engagement with the aid forced off, and
  every navigation exit, at 1280×720 and 1920×1080.
- Test only what you changed while you work, and run the full sail suite once at the end.

## 6. Docs
- Update `games/sail/` docs: ABOUT, HOW-TO-PLAY (the School and the Manual), ARCHITECTURE (the harness,
  the gauge, the refactor if any), and NOTES (verified facts with file/line references, gauge
  calibration numbers). Mermaid only.
- Mark BL-001 **done** in `docs/BACKLOG.md` at the very end, with the date.

## 7. Crew
- **Opus (you):**
  - the golden tests and any gunnery refactor;
  - the harness, the Lieutenant, the gauge;
  - lessons 1, 4 and 8, which set the pattern;
  - every review.
- **After the checkpoint, delegate:**
  - the other ten lesson scripts and their pass checks → Sonnet 5.5 `high` or OpenCode DeepSeek
    v4 Pro, following the slice as the pattern;
  - Manual entries and docs drafts → Haiku or Agy Gemini Flash;
  - Playwright specs → Sonnet.
  Review every delegated lesson for facts and tone before accepting it.
- At most 8 worker threads, one heavy job at a time. Screenshots only when needed. One
  `docs/TOKEN-LOG.md` row per task.

## 8. Shipping and report
- At the very end:
  - re-read `docs/PROGRESS.md` and add "Midshipman's School (24, BL-001)" to Broadside's row,
    changing nothing else;
  - update KNOWN-ISSUES if needed;
  - run `pnpm run docs:readme`.
- Report:
  - golden-test results;
  - gauge calibration numbers;
  - deviations from this prompt and why;
  - known gaps;
  - kit changes needed (not made);
  - exact commands.
- **No commits, no pushes.**
