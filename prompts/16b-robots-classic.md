# Prompt 16b — Pied Type, stages 3–8 to shipped (robots-classic)

> Continues `prompts/16-robots-classic.md` (a different prompt from `16-fish.md`, which shares the
> number). Run in Claude Code from `E:\Projects\usr-games-reborn`. Your folder:
> `games/robots-classic/`. Port **5295** (the harness's existing default; keep it). Recommended:
> Claude Opus 5.5, effort **xhigh**, as director; delegate per CLAUDE.md "Crew and efficiency".
> Other sessions (21 Colossal Cave, 23 phantasia, 09b Homeward) may be running at the same time:
> stay in your folder.
>
> The prompt-16 exception to CLAUDE.md rule 2 still holds, and **only** for the read-only reference
> port `E:\Projects\BSDGames\bsdgames\robots\ports\procedural-web`. Open nothing else outside
> `BSDGames-master`.

## 0. Read first
1. `CLAUDE.md`, `AGENTS.md`, `.claude/skills/retro-reborn-builder/SKILL.md`.
2. `prompts/16-robots-classic.md`, the whole design. §3 steps 3–8 are this prompt's scope.
3. `games/robots-classic/docs/NOTES.md`. These decisions stand; do not undo them:
   - the engine stays **plain JavaScript, zero-build**, tested with `node --test`, like the six other
     `-classic` games. This overrides prompt 16 §4's "TypeScript" line;
   - the glibc `rand()` port stays as the board generator, and the kit's `dailySeed('robots-classic')`
     only picks the seed number;
   - the engine defaults to the original's risky `w`; the page opts into the safe `w`.
   Also read the "STAGE 4 TODO" section and do what it says.
4. The wrapper template (read only, never import): `games/wump-classic/app/src/` (career, chronicle,
   codex, daily, desk, hall, quests, run, store).

## 1. Owner decisions (2026-12-12)
1. **Light and dark:** the builder's reading of rule 10 is **approved**. "Dark" is the warm lamp-lit
   night shop; "light" is the same shop at dawn through the window: cooler and brighter key and fill,
   higher exposure. Both are real lighting rigs, not an inversion. Finish both to the same polish.
2. **Font:** **Alfa Slab One is approved** for the type-metal glyphs. Self-host it the same way IBM
   Plex Mono already is:
   - put the latin 400 `woff2` in `app/src/fonts/`, copied from the font's official OFL release
     or from a `@fontsource/alfa-slab-one` tarball unpacked in a scratch folder outside the repo;
   - **add no package dependency.** `pnpm-lock.yaml` must not change, because other sessions run in
     parallel;
   - add its OFL licence text next to it and a line in `CREDITS.md` / `LICENSES/`;
   - add no CDN, no runtime fetch and no build step.
   Keep Plex Mono for the UI. Revisit the pencil (Caveat) and colophon (Libre Caslon Text) fonts the
   same way **only** if they are OFL and the system stacks look clearly worse in the screenshots.
   Otherwise keep the system stacks.

## 2. Scope (prompt 16 §3, steps 3–8)
3. **Input:** the full keyboard table from the reference README, click-to-move with the pencil-ghost
   preview, and touch. The desk/menu shell, the classic view, and the hints panel.
4. **Art pass, both appearances.** This is where the owner's note lands: wood grain, ink texture and
   the lamp-pool mood are thinner than the reference port. Compare square by square against the
   reference's `media/02-preview.png` and `03-chain.png`, in dark, then light. Revisit `forme.js`,
   `textures.js` and the `Stage` rig in `renderer.js`, and the dropped post pass (bloom/DoF), now that
   textures read correctly. Glyphs move to Alfa Slab One. Stop only when it **matches** the
   reference's polish, not when it is "in the right direction".
5. **Modes:**
   - classic / coordinated / hunter-killer;
   - the advance / auto-teleport / real-time / auto-bot / jump flags;
   - career with ranks, chronicle, codex (our own words), quests;
   - Daily Sheet through the kit's daily and share;
   - the override/cheat layer, which stamps `CHEATED` and keeps the run out of records;
   - replay viewer and high scores.
6. **Sound** (synthesised, quiet by default), the chain-collision moment, and the Death Proof. Give
   each a reduced-motion version.
7. **Critique loop**, at least 3 rounds against "would this be the README hero image?". Re-shoot the
   three hero scenes in both themes when done.
8. **Hall integration, docs, final checks** (see §4).

## 3. Tests and performance
- Keep the 42 `node --test` tests and the fidelity suite green. Add unit tests for the wrapper
  (career, daily seed, cheat exclusion, store migration).
- Game-scoped Playwright: every mode, every navigation exit, light and dark, 1280×720 and 1920×1080.
- 60 fps at 1920×1080 on the chain collision and the Death Proof, with the post pass on. If it cannot
  hold 60, add a quality tier and record the numbers in NOTES.
- Test only what you changed while you work, and run the full game suite once at the end.

## 4. Crew and shipping
- Opus owns the art pass and the feel. Delegate:
  - the wrapper files and their tests → Sonnet or OpenCode DeepSeek v4 Pro;
  - codex entries and docs → Haiku or Agy Gemini Flash, reviewed by you.
  At most 8 worker threads, one heavy job at a time. Screenshots into
  `docs/review/<YYYY-MM-DD>-robots-classic/`. One `docs/TOKEN-LOG.md` row per task.
- Docs: ABOUT, HOW-TO-PLAY (full controls table), ARCHITECTURE, CHANGES-FROM-ORIGINAL; NOTES grows.
  Use Mermaid only.
- At the very end, re-read `docs/PROGRESS.md`, the catalog and the README generator input, and change
  only this game's row and line:
  - add `robots-classic` to the catalog;
  - set manifest `status` to `shipped`;
  - add a PROGRESS row that cites prompts 16 and 16b and the 2026-12-12 decisions.
  Then run `pnpm run docs:readme`.

## 5. Report
What you built, fidelity results, fps per quality tier, deviations and why, known gaps, kit changes
needed (not made), exact commands. **No commits, no pushes.**
