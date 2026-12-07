# Prompt 16 — Pied Type (robots-classic, a faithful second interpretation of BSD `robots`)

> Run in Claude Code from `E:\Projects\usr-games-reborn`. Owner-authorized exception to CLAUDE.md
> rule 2: this prompt names the exact folder it may open outside `BSDGames-master` —
> `E:\Projects\BSDGames\bsdgames\robots\ports\procedural-web` (read-only) — the owner's own earlier,
> already-finished web port of BSD `robots(6)`, code-named "Pied Type" there. Bring it into this repo
> as a second Hall entry for the robots genre, alongside the collection's own `robots` (stadium
> original-design) and `zoomies` (native cat-vs-vacuums reborn), the same way `wump-classic` and
> `atc-classic` sit beside `wump` and `atc`: the owner's earlier faithful port, adopted and gamified.

## 0. Read first
1. `CLAUDE.md`, `AGENTS.md`, `.claude/skills/retro-reborn-builder/SKILL.md`. Summarise the hard rules
   in five lines before starting.
2. The reference port (READ-ONLY): `E:\Projects\BSDGames\bsdgames\robots\ports\procedural-web`,
   especially its `README.md`, `src/engine/`, `src/render/`, `src/input/`, `src/ui/`. It is the
   owner's own prior work (same authorship as this repo), not third-party or BSD source directly —
   you may port and adapt its code freely. The BSD-licensed rules it implements still trace back to
   Ken Arnold's `robots(6)` with Christos Zoulas's auto-bot: keep that attribution in `CREDITS.md`
   (it should already be there from the `robots` adoption; confirm, don't duplicate).
3. The template to mimic for the wrapper layer (READ-ONLY reference inside this repo):
   `games/wump-classic/app/src/` — `career.mjs`, `chronicle.mjs`, `codex.mjs`, `daily.mjs`, `desk.mjs`,
   `hall.mjs`, `quests.mjs`, `run.mjs`, `store.mjs`. Same shape, new content: a career with ranks across
   repeated runs, a daily seeded challenge, a written chronicle (ledger of past runs), a lore codex
   (trivia/quirks about the original, in our own words), quest/package goals, a desk/menu shell that
   hosts the engine, local-storage persistence. Do not import from `wump-classic`; read it, then write
   your own files for `robots-classic`.
4. `games/wump-classic/manifest.json` as the manifest template: `build.kind: "hosted-static"`,
   `kind: "hosted"`, emblem path data, `cronGoals`, `packages` (achievements) shape.

## 1. Decisions already made (owner delegated naming/gamification to the builder)
- Folder/id: `robots-classic`. Title: **"Pied Type"** (kept from the source port's own coined name —
  it is an original title, not a trademark, and already fits the Hall's voice: a print shop at night,
  type-metal robots, a proof press). Re-pitch the tagline/teaser for the Hall's tone; don't just copy
  the source README's blurb.
- `inspiredBy`: `{ program: "robots", originalTitle: "robots", uiTitle: "robots", year: 1991 }`
  (same as the `robots` manifest — both are interpretations of the same original).
- Category `arcade`, directory `/usr/games/arcade`, 1 player, sessions 3–10 min, `daily: true`.
- Keep faithful to the source port's engine behaviour (it is itself golden-tested against the BSD C):
  classic/coordinated/hunter-killer AI variants, advance/auto-teleport/real-time/auto-bot/jump flags,
  the safe `w` default with "Original w" as an opt-in, hints panel, override/cheat layer (stamps
  `CHEATED`, keeps cheated runs out of records — matches this repo's existing hidden-cheat pattern used
  in `atc-classic`/`trek`), replay viewer, high scores.
- Visual theme: carry over the "forme at night" art direction (lead type-metal robots, a maple-wood
  player sort, a compositor's ruled sheet, a proof press at death) — re-implement it to this repo's
  standards (self-hosted OFL fonts instead of a Google Fonts fallback, procedural textures, no runtime
  network requests; the source port's vendored Three.js and WebGL approach may be reused and adapted).

## 2. What changes from the source port
- Fit the kit/Hall contract: manifest with emblem + `originalTitle`/`uiTitle`, pause-menu items,
  `reportResult`, share text, daily numbering from the kit's daily system (not the port's own seed
  scheme, though the engine's `srand`-equivalent seeding can stay for board generation).
- Add the career/chronicle/codex/quests wrapper per §0.3 — the source port has high scores and replays
  but no career/chronicle/codex; that is new, owner-approved gamification, same spirit as the other
  `-classic` adoptions.
- Drop the source port's own dev scaffolding that doesn't apply here: its `scripts/oracle` (C golden
  tests — the faithfulness work is already done and verified; record the verified facts in NOTES.md
  instead of re-deriving them), its own `package.json`/test runner (this repo's own vitest/playwright
  conventions apply instead), its `docs/decisions/*` (summarise the relevant ones — tech stack, art
  direction, AI variants, wait semantics, cheat layers, source-over-spec — into this game's own ADRs
  only if a decision is actually being revisited; otherwise note them in NOTES.md).
- Self-host any web font currently pulled from Google Fonts; replace with an OFL/Apache font already
  used elsewhere in this repo, or add one under the same licensing rules.

## 3. Staged workflow
1. **Hero frames — OWNER CHECKPOINT.** Build three live scenes (not mockups) in light and dark at
   1920×1080 into `games/robots-classic/docs/media/hero/`: a) mid-game on the ruled make-up sheet with
   pencil-ghost previews and cross-hatched danger squares; b) a chain collision (several robots
   crashing in one turn); c) the Death Proof (the press rolling the forme, your last position printed).
   Critique at least five rounds against "would this be the README hero image?" Then **stop and wait
   for the owner.**
2. Port the engine (pure, testable) + the wrapper layer + NOTES.md with every verified fact and the
   simulation/balance numbers already established by the source port's own tests (re-run them here,
   don't take them on faith).
3. Wireframes with full input (keyboard table from the source README, mouse click-to-move). 4. Art
   pass, both appearances. 5. Modes (classic/coordinated/hunter-killer, advance/teleport/real-time/
   auto-bot/jump, career, daily). 6. Sound, the chain-collision moment, the Death Proof. 7. Critique
   loop (≥ 3 rounds). 8. Hall integration, docs, final checks.

## 4. Engineering and tests
Pure engine in TypeScript (no DOM), seeded with the kit RNG. Faithfulness tests ported from the source
port's `tests/golden.test.js` intent (same scenarios, re-expressed against this engine — the original
golden traces live outside the repo; don't copy them verbatim, re-verify against the read-only
reference). Override/cheat layer excluded from high scores and records, exactly like the source port.
Game-scoped Playwright: every mode, every navigation exit path, light and dark, 1280×720 and 1920×1080.

## 5. Documentation
ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES — Mermaid diagrams only, per
`docs/templates/`. Credit Ken Arnold and Christos Zoulas in `CREDITS.md` (confirm the existing `robots`
entry covers it; add a note only if this port's attribution needs differ).

## 6. When you finish (or at the hero-frame checkpoint)
Report: what you built, verified facts and simulation numbers carried over from the source port,
deviations from this prompt and why, known gaps, kit changes needed (not made), exact commands to run
and test locally. **No commits, no pushes.** Touch the Hall catalog / shared docs only at the very end,
re-reading first and editing only this game's line.
