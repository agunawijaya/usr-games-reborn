# Prompt C2 — Consolidation: the whole collection, audited and tidied

> **READY (2026-12-20).** All 40 Hall entries are shipped, including Underfold (21), Deepwick (22) and
> Ringward (23), and no placeholders are left. Run it in Claude Code from
> `E:\Projects\usr-games-reborn` **alone**; no other session may run. Issue numbers were checked against
> KNOWN-ISSUES on 2026-12-20: #1–#66, none newer.
> **This session owns `packages/kit`, `packages/bridge`, `apps/hall`, `scripts/`, the root config, and
> the integration glue inside every game in this run.**
> Recommended: **Claude Opus 5.5, effort `xhigh`, as director**. Delegate the per-game audits and the
> mechanical fixes per CLAUDE.md "Crew and efficiency" (§8).
> Two **owner checkpoints**: after the audit (§3) and after the look fixes (§5).

## 0. Read first
1. `CLAUDE.md` (13 hard rules + "Crew and efficiency"), `AGENTS.md`,
   `.claude/skills/retro-reborn-builder/SKILL.md`, `docs/ARCHITECTURE.md`, every ADR,
   `docs/KNOWN-ISSUES.md`, `docs/PROGRESS.md`, `packages/kit/README.md`, `packages/bridge/README.md`,
   `prompts/c1-consolidation.md` (what C1 already did).
2. Run `git status` and report uncommitted work **before you change anything**. Stop and ask if
   another session's work is still uncommitted.
3. In your first message: summarise the hard rules in five lines, list the issue numbers you plan to
   close, and confirm no other session or dev server (5173, 5201–5310) is running.

## 1. Goal
The collection grew from 18 games at C1 to more than 40. Bring every game up to the same standard
and pay off the open issues. The work has three kinds:

- **Audit** every game against the collection's standards, honestly, with screenshots.
- **Fix** integration, tooling, kit and accessibility gaps. These fixes are allowed in any game's glue
  layer.
- **Look fixes** (silent games, missing light appearances). These are small additions, shown to the
  owner before they ship.

**No game redesigns. No changes to rules, AI, balance or story text.** Upstream wording kept by owner
decision stays as it is: issues #7, #15, #16, #21, #26 and #31, and battlestar's content.

## 2. Collection audit (delegated, then reviewed by you)
For **every** Hall entry (native and hosted), check the list below and record pass / fail / n.a.
with a one-line note:
- navigation standard: Game menu / Back to the Hall, and the pause and results order;
- light **and** dark designed. Single-look games (Broadside, Pied Type's dawn/night) are noted as
  such;
- keyboard-complete entry, play and exit, with focus visible;
- touch on a 390-wide phone where the game claims it;
- Hall reduced motion, volume, mute and pause honoured, including in a hidden tab;
- AA contrast (axe on the title, play and results screens);
- 60 fps at 1920×1080 in the busiest moment;
- `poster(...)` and `demo(seed)` present and pretty;
- daily numbering and share through the kit where the manifest says `daily: true`;
- manifest validity; trademark and deny-list guards green;
- docs set present (ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES);
- licence and credit lines for every source.

Write the audit to `docs/review/<YYYY-MM-DD>-c2/AUDIT.md`: one table row per game, then per-game
notes. Take screenshots **only for failures and for §5 candidates**, into the same folder.

## 3. OWNER CHECKPOINT 1: the audit
Stop after the audit. In the report, rank the problems: what a 16-year-old would notice first,
then accessibility, then the rest. Propose which go into §4 (fix now), §5 (look fixes for the owner)
and which stay open. Wait for the owner.

## 4. Fixes (after checkpoint 1)
Known open issues to close (refresh the list from KNOWN-ISSUES first):

| Group | Issues | Fix |
|---|---|---|
| Kit progression model | #51, #54, #57–#65, plus rows for hack, adventure and phantasia | **Generate** the model's per-game rows (session minutes, daily) from the manifests at build time instead of hand-kept rows, so the model can never drift again. Re-run the progression simulations and record the numbers. |
| Trek integration | #45 (and trek's share of #6, #13, #23), #17 remainder | Trek's bridge glue: Hall reduced motion, pause and hidden tab, volume and mute; the remaining ARIA gaps. Glue only. |
| Hosted end screens | #24, #18 | Adopted games' end screens follow the results order of the navigation standard where the glue can do it. Broadside: a way to a new battle after "Look around". |
| Pause and motion | #34 (hunt), #36 (robots), #37, #43 (pom) | Honour the Hall's pause and reduced motion. |
| Keyboard and focus | #25, #41, #19 (battlestar: glue and labels only, text untouched), #33, #39 (wump-classic), #42 (sail), #49 (wump room card under the toasts) | Make focus reachable and visible; remove invisible focus stops. |
| Tooling | #30 (Hall dev watches manifests), #44 (atc dynamic import warning), #12 (rain's upstream frame-capture test: make it skip cleanly with a clear message, or vendor small fixtures if the licence allows), #66 (sail School e2e joins the normal e2e run) | No warnings on `pnpm dev` and `pnpm build`; `pnpm test` reliable. |
| Touch | #52 (blocks-classic touch controls) | Rebuild touch controls in the port's own look. |

Mark each fixed issue `fixed (C2)` in KNOWN-ISSUES. Do not delete rows.

## 5. Look fixes — OWNER CHECKPOINT 2
These are small additions, so show them before they ship:
- **Silent games get sound:** #50 Talon's Shadow (snake-classic), #53 Broken Well (blocks-classic),
  #56 Escape the Gallows (hangman-classic). Synthesised (WebAudio), quiet by default, wired to the
  Hall's volume and mute, in the spirit of each game's look. Use no samples.
- **Light appearances**, if the audit confirms they are missing (reported earlier for **pom
  (Selene), worms (Abyssal Worms) and rain (Rain on Still Water)**): design a real light appearance
  for each. It must not be an inversion. Keep the dark look exactly as it is.
- Any other item the owner moved into §5 at checkpoint 1.

For each: frames at 1920×1080 in `docs/review/<YYYY-MM-DD>-c2/`, plus a 10-second capture of each new
sound set described in words in the report. Then stop and wait for the owner.

## 6. Trademark exceptions — report only
List every row in KNOWN-ISSUES' "Temporary trademark exceptions" table with a proposed resolution for
each (rename, keep as historical scenario name, or remove), and make no change. The owner decides.

## 7. Tests and checks
- `pnpm check`, unit tests, the Hall e2e (all three styles, both appearances), and the bridge e2e
  with every hosted game.
- A keyboard-only pass through every game's entry and exit, axe on every Hall screen, and
  `pnpm build` with no warnings.
- Every game's own suite must stay green. Run the full suite once at the end; while working, test
  only what you changed.

## 8. Crew
- **Opus (you):** the audit review, the ranking, the kit model generator, every look fix's design,
  and all reviews.
- **Delegate:**
  - per-game audit rows → Sonnet 5.5 `high` or OpenCode DeepSeek v4 Pro, about five games per
    worker;
  - keyboard/ARIA glue fixes and tooling fixes → Sonnet;
  - KNOWN-ISSUES updates, docs and screenshot runs → Haiku or Agy Gemini Flash.
- At most 8 worker threads, one heavy job (build, full e2e, simulations) at a time. One
  `docs/TOKEN-LOG.md` row per task.

## 9. Shared files and finish
- `docs/PROGRESS.md` (a C2 line under Foundation), README via `pnpm run docs:readme`, KNOWN-ISSUES,
  CREDITS, ARCHITECTURE: at the very end, re-read first.
- Report:
  - each issue fixed, with its file list;
  - issues left open and why;
  - the audit's before/after pass counts;
  - progression simulation numbers;
  - bundle sizes before and after;
  - trademark proposals (§6);
  - exact commands.
- **No commits, no pushes.**
