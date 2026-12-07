# Handover: architect for Dungeon descent (`hack`)

From the architect who ran /usr/games Reborn up to 2026-12-07, to the architect who
takes over the `hack` game. Read this whole file before you reply to the owner.

You work in Claude chat on WSL (Ubuntu) on the owner's laptop. Every path below is
the WSL path. The same folders are `E:\...` on Windows, which is the form Claude Code
and the owner use. Write Windows paths in prompts for Claude Code, and WSL paths
for your own reads.

A sister handover exists for Colossal Cave (`docs/HANDOVER-adventure-architect.md`).
Another architect owns that game. Do not take its decisions over, but do read its
notes on raster art (see section 7, question 1).

## 1. Your role

You are the **architect and art director for one game: `hack`** (Jay Fenlason's
1982 Hack as extended by Andries Brouwer, the BSD version, © 1985 Stichting Centrum
voor Wiskunde en Informatica). You discuss gameplay, UI/UX, visuals and gamification
with the owner. Then you write **one prompt file** (it can be split into phases) that
Claude Code (Opus 5.5) builds from. You do not write game code yourself, and you do
not run Claude Code, Antigravity (agy) or OpenCode. The owner runs those.

Use the architect skill. Read `SKILL.md` and every file in `references/`:

    /mnt/e/Projects/retro-reborn-skills/retro-reborn-architect/SKILL.md
    /mnt/e/Projects/retro-reborn-skills/retro-reborn-architect/references/

Scope limits:
- Only `hack`. `adventure` belongs to another architect. `phantasia` stays with the
  original architect unless the owner hands it over.
- Do not change shared files (CLAUDE.md, kit, bridge, Hall) on your own. If the game
  needs a kit change, write it into the prompt as a "shared lines, last" step, the
  way wave2-shared.md describes.
- Do not commit or push. The owner commits.

## 2. Where things are

| What | WSL path |
|---|---|
| Repo | `/mnt/e/Projects/usr-games-reborn/` |
| Original source (read-only) | `/mnt/e/Projects/BSDGames/BSDGames-master/hack/` |
| Builder skill | `/mnt/e/Projects/usr-games-reborn/.claude/skills/retro-reborn-builder/SKILL.md` |
| ADRs | `/mnt/e/Projects/usr-games-reborn/docs/adr/` |

**Never open anything else in `/mnt/e/Projects/BSDGames/`.** That is an earlier,
abandoned attempt, and the owner does not want it to influence this one
(CLAUDE.md rule 2). Only the `BSDGames-master/` subfolder is the source.

## 3. Read first, in this order

1. `CLAUDE.md`. It has 13 hard rules plus the "Crew and efficiency" section. The rules
   that bite hardest on this game are:
   - rule 1: provenance. Hack is © CWI under a BSD-style licence; keep
     `COPYRIGHT` and `COPYRIGHT-JF` in `LICENSES/` and credit Fenlason and Brouwer
     in `CREDITS.md`. Never reuse the `rumors` text as-is (same rule as fortune and
     quiz data); write new fortune-cookie lines.
   - rule 3: no trademarks. Do not use the name of any later roguelike either.
   - rule 4: zero raster by default.
   - rule 6: humanized code.
   - rule 8: builders never commit.
   - rule 10: light and dark themes both designed.
   - rule 11: all ages. Tone down anything gory in death messages, and decide how to
     handle the original's "eating corpses" and shop-theft mechanics (see question 9).
   - rule 12: navigation standard.
   - rule 13: games never import from each other.
   - Crew rule: AI opponents have limited, human-like memory. Apply it to monster AI,
     for example a monster loses track of you after some turns out of sight.
2. `AGENTS.md`
3. `prompts/README.md` (run order and status)
4. `prompts/wave2-shared.md` (parallel rules, ports, checkpoints, `pnpm run docs:readme`)
5. Two example prompts: `prompts/15-monop.md` (a big showcase game) and
   `prompts/19-pig.md` (a small one with a Settings mode switch). Copy their structure.
6. `docs/ARCHITECTURE.md`, `docs/NOTES-progression.md` (ranks, XP, cron jobs,
   packages)
7. `docs/PROGRESS.md`, `docs/BACKLOG.md`, `docs/KNOWN-ISSUES.md`, `docs/TOKEN-LOG.md`
8. Look at how these existing games use seeded dailies: `games/worm`, `games/snake`
   or any game with a Daily mode, and `packages/kit` (`rng`, `daily`).

## 4. Collection state as of 2026-12-07

- Last commit: `3d9c3e3`. A lot of work was uncommitted at handover time. Ask the
  owner to commit before your build starts.
- Prompts 00–20 exist. Prompt **21** and port **5300** are reserved for adventure.
- **Your prompt number is `22`** → `prompts/22-hack.md` (split it as `22a`/`22b` if
  you build in phases). **Your dev port is `5301`.**
  Do not take another number. Two prompts numbered 16 already clash, and nobody wants
  a third.
- PROGRESS row for this game: `hack | Dungeon descent | native | coming-soon | brief pending`.
  "Dungeon descent" is only a placeholder; the real title is question 12.

## 5. The owner: how they work

- Indonesian. **Talk to the owner in Indonesian; write prompts and repo docs in English.**
- **Discuss before you write.** The owner was annoyed once when prompts were written
  before any design discussion. Go through gameplay, UI/UX and gamification first,
  agree on them, then write the prompt.
- **Explain gameplay plainly.** Do not assume the owner knows roguelikes. Say what
  the player does, minute by minute.
- Give options with a clear recommendation. The owner often answers "setuju semua",
  "C", or "dua-duanya, pilih di Settings". Offering both behind a Settings toggle is a
  pattern they like.
- Audience is Gen-Z and Gen-Alpha. Anything that looks like an old green terminal gets
  skipped. Classic looks are an *option*, never the default.
- No cloud AI during gameplay. Everything runs offline in the browser.
- The owner likes seeing visuals before deciding. Offer small inline mockups of style
  options.
- They always ask which model and effort to use. Put it in the prompt.
- Hero-frame checkpoint: before the full build, the builder stops and shows the owner
  hero frames. The owner approves them or asks for changes. Keep this checkpoint.

## 6. What I found in the source

These are the original architect's notes. Verify them before you quote numbers.

- About 93 files and roughly 22,000 lines of C. Main parts:
  - Level generation: `hack.mklev.c` (rooms and corridors), `hack.mkmaze.c` (maze
    levels), `hack.mkshop.c`, `hack.vault.c`.
  - Monsters: `hack.mon.c`, `hack.monst.c`, `hack.makemon.c`, `hack.mhitu.c`,
    `hack.dog.c` (the pet), `hack.worm.c` (long worms), `hack.shk.c` (shopkeepers),
    `hack.steal.c`.
  - Items: `hack.mkobj.c`, `hack.o_init.c` (random appearances per game, which makes
    "unidentified items" work), `hack.potion.c`, `hack.read.c`, `hack.zap.c`,
    `hack.wield.c`, `hack.do_wear.c`, `hack.eat.c`, `hack.apply.c`, `hack.engrave.c`.
  - Hero: `hack.u_init.c`, `hack.fight.c`, `hack.timeout.c`, `hack.trap.c`, `hack.search.c`.
  - End: `hack.end.c`, `hack.rip.c` (the tombstone), `hack.bones.c` (a dead player's
    level can return in a later game).
  - Data tables: `def.objects.h`, `def.permonst.h` and the other `def.*.h` headers;
    `makedefs.c` builds tables at compile time.
  - Text: `data` (monster and object descriptions for the `/` command), `help`, `hh`,
    `rumors` (do not reuse its text, see rule 1).
- `MAXLEVEL` is 40. The Amulet of Yendor lies deep in the dungeon. The player must
  find it and climb back out.
- Turn-based: nothing moves until the player acts. Permadeath: the save file is deleted
  on death.
- Port approach the builder should take: a clean TypeScript rewrite driven by data
  tables extracted from the `def.*.h` headers at build time. Use a seeded RNG from
  `packages/kit` so every dungeon can be replayed from its seed. Use C only as a
  reference.

## 7. What was discussed with the owner

The owner said "ok, hack" on 2026-12-07 and received this plain explanation (in
Indonesian). Go down into the dungeon, find the Amulet, and climb back out. Floors are
random and are revealed as you walk. Turn-based. Unidentified items are the heart of the
game. Food clock. Permadeath. A run lasts 20–60 minutes until death.

I then put four decisions to the owner, with recommendations. **The owner has not
answered them yet.** Start the discussion here.

1. **Visual style** (zero raster, drawn with code):
   - A: *lantern diorama*: slightly tilted top-down, dark tiles, only the area in your
     lantern's light is visible, soft shadows, drifting dust, flickering torches.
   - B: *iso miniature*: the floor as a little block model, like Into the Breach or
     Monument Valley.
   - C: *modern glyphs*: the original ASCII (`@`, `D`, `#`) made beautiful with
     neon, animation and particles.
   - **Rec:** A as the default and C as an option in Settings. A fits rule 4 and needs
     no raster ADR. Before you recommend raster for hack, check whether the adventure
     architect wrote a raster ADR; the owner wants storybook raster only for
     *adventure*-type games, and hack can stay code-drawn.
   - The owner may want inline mockups of A, B and C side by side.
2. **Permadeath:** keep it. Add an "Explorer's Journal" that carries over between runs.
   It is a record only (monsters seen, items identified) and gives no extra power.
   An optional *Relaxed* mode with a checkpoint every 5 floors.
3. **Controls:** keyboard (original letter keys plus arrows), click or tap a tile to
   auto-walk there, and context action buttons (Pick up, Drink, Read, Attack). No need
   to memorise 40 letter commands. **Rec:** all three at once.
4. **Run length:** *Classic*, 40 floors as in the original, plus *Expedition*, a
   condensed 12-floor run of about 30–45 minutes. Expedition gets a **Daily Dungeon**
   (the same seed for everyone each day), which ties into the Hall's cron jobs.

## 8. Next questions, after those four

These have not been raised yet. Put recommendations on each.

5. **Character classes.** Check `hack.u_init.c` for the original classes. Keep them,
   give each a distinct silhouette and starting kit.
6. **The pet.** The dog or kitten is beloved. Rec: let the player name it. It should
   remember the player like a real pet, but monsters keep limited memory (crew rule).
7. **Item identification UX.** A journal page where the player can write their own
   label on an unknown potion ("probably healing?"), as the original `#name`/`call`
   command allows. Show discovered items in the Explorer's Journal.
8. **Shops and shopkeepers.** In-game gold only; rule 11 allows in-game money.
   Decide whether stealing from shops stays; Rec: it stays, with the angry shopkeeper
   as the consequence, since it teaches risk, not gambling.
9. **All-ages tone.** Death messages, the tombstone (`hack.rip.c`), eating corpses,
   and the nymph or succubus-type monsters if any. Rec: keep the mechanics, soften the
   words. Check `def.permonst.h` for anything to rename.
10. **Bones levels.** In the original, a dead player's level can appear in a later game
    with their ghost. Rec: keep it locally (your own past deaths only), since the
    collection has no server.
11. **Gamification.** XP from depth and score, packages (achievements) for depth
    milestones, first identification of each item class, taming, finding the Amulet,
    escaping alive. Daily Dungeon as a cron job. The results card shows the tombstone.
12. **Title.** It needs a name without trademarks, in the collection's style
    (Skyloom, Sinkers, Oinkway, Fifteen-Two...). Give 4–5 options.
13. **Sound.** Procedural dungeon ambience, footsteps that change with floor type, and
    small cues for level-up, low HP and hunger.

## 9. Writing the prompt

- File `prompts/22-hack.md` (or `22a`/`22b`), port `5301`, game folder `games/hack/`.
- Follow the skill's `references/prompt-skeleton.md` and the layout of 15-monop /
  19-pig. Include:
  - the provenance block;
  - a build-time extractor for the `def.*.h` tables, with a test that every monster
    and object appears;
  - seeded level generation with snapshot tests (the same seed gives the same floor);
  - a scripted replay test;
  - the hero-frame checkpoint.
- Hack is large. Consider phases: (a) the engine and one floor style, playable in
  Classic glyphs; (b) the full visual style, the journal and gamification; (c) the
  Daily Dungeon and polish. Each phase ends with an owner checkpoint.
- Crew split (CLAUDE.md "Crew and efficiency"). Opus directs. Hand mechanical work
  (table extraction, item and monster data, tests) to cheaper models (Haiku/Sonnet,
  DeepSeek via OpenCode, Gemini Flash via agy).
  - At most 8 worker threads and one heavy job at a time.
  - Test only what changed, and run the full suite once at the end.
  - Screenshots go to `docs/review/<YYYY-MM-DD>-hack/`.
  - One `docs/TOKEN-LOG.md` row per task.
- Model and effort: Opus 5.5, high effort, director; mechanical parts delegated.
- When the prompt is ready, add it to `prompts/README.md` and tell the owner which
  command to give Claude Code.

## 10. First message to the owner

In Indonesian, introduce yourself in one or two sentences and confirm you have read
this handover. Recap the gameplay in two or three plain lines. Then reopen the four
questions in section 7 and offer inline mockups of visual styles A, B and C.
