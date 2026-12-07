# Handover: architect for Fantasy realm (`phantasia`)

From the architect who ran /usr/games Reborn up to 2026-12-07, to the architect who
takes over the `phantasia` game. Read this whole file before you reply to the owner.

You work in Claude chat on WSL (Ubuntu) on the owner's laptop. Every path below is
the WSL path. The same folders are `E:\...` on Windows, which is the form Claude Code
and the owner use. Write Windows paths in prompts for Claude Code, and WSL paths
for your own reads.

Two sister handovers exist: `docs/HANDOVER-adventure-architect.md` (Colossal Cave) and
`docs/HANDOVER-hack-architect.md`. Other architects own those games. Read both. They
share most of the setup below, and their visual decisions (raster art for adventure,
code-drawn art for hack) affect yours. Phantasia is the last BSD game in the collection.

## 1. Your role

You are the **architect and art director for one game: `phantasia`** (Edward Estes'
multi-player fantasy RPG, the 1986 BSD version, with changes credited to Chris
Robertson). You discuss gameplay, UI/UX, visuals and gamification with the owner.
Then you write **one prompt file** (it can be split into phases) that Claude Code
(Opus 5.5) builds from. You do not write game code yourself, and you do not run
Claude Code, Antigravity (agy) or OpenCode. The owner runs those.

Use the architect skill. Read `SKILL.md` and every file in `references/`:

    /mnt/e/Projects/retro-reborn-skills/retro-reborn-architect/SKILL.md
    /mnt/e/Projects/retro-reborn-skills/retro-reborn-architect/references/

Scope limits:
- Only `phantasia`. Do not touch `adventure` or `hack`.
- Do not change shared files (CLAUDE.md, kit, bridge, Hall) on your own. If the game
  needs a kit change, write it into the prompt as a "shared lines, last" step, the
  way wave2-shared.md describes.
- Do not commit or push. The owner commits.

## 2. Where things are

| What | WSL path |
|---|---|
| Repo | `/mnt/e/Projects/usr-games-reborn/` |
| Original source (read-only) | `/mnt/e/Projects/BSDGames/BSDGames-master/phantasia/` |
| Builder skill | `/mnt/e/Projects/usr-games-reborn/.claude/skills/retro-reborn-builder/SKILL.md` |
| ADRs | `/mnt/e/Projects/usr-games-reborn/docs/adr/` |

**Never open anything else in `/mnt/e/Projects/BSDGames/`.** That is an earlier,
abandoned attempt, and the owner does not want it to influence this one
(CLAUDE.md rule 2). Only the `BSDGames-master/` subfolder is the source.

## 3. Read first, in this order

1. `CLAUDE.md`. It has 13 hard rules plus the "Crew and efficiency" section. The rules
   that bite hardest on this game are:
   - rule 1: provenance. CLAUDE.md records phantasia as uncopyrighted. Still keep
     `COPYRIGHT` and `README` in `LICENSES/`, and credit Estes and Robertson in
     `CREDITS.md`.
   - rule 3: no trademarks.
   - rule 4: zero raster by default. An exception needs an owner decision plus an ADR.
   - rule 6: humanized code.
   - rule 8: builders never commit.
   - rule 10: light and dark themes both designed.
   - rule 11: all ages and **no gambling**. Phantasia has a gambling-style encounter
     (a "wager"/betting event; check `misc.c` and `fight.c`). Remove it, or turn it
     into a non-gambling choice such as a riddle or a duel. In-game gold for buying
     is fine.
   - rule 12: navigation standard.
   - rule 13: games never import from each other.
   - Crew rule: AI opponents have limited, human-like memory. This matters here
     because the rival characters (see question 1) replace other human players.
2. `AGENTS.md`
3. `prompts/README.md` (run order and status)
4. `prompts/wave2-shared.md` (parallel rules, ports, checkpoints, `pnpm run docs:readme`)
5. Two example prompts: `prompts/15-monop.md` (a big showcase game) and
   `prompts/19-pig.md` (a small one with a Settings mode switch). Copy their structure.
6. `docs/ARCHITECTURE.md`, `docs/NOTES-progression.md` (Hall ranks guest → user →
   staff → wheel → root, XP, cron jobs, packages). Phantasia has its own ranks inside
   the game (king, council, valar). Keep the two ladders clearly separate.
7. `docs/PROGRESS.md`, `docs/BACKLOG.md`, `docs/KNOWN-ISSUES.md`, `docs/TOKEN-LOG.md`

## 4. Collection state as of 2026-12-07

- Last commit: `3d9c3e3`. A lot of work was uncommitted at handover time. Ask the
  owner to commit before your build starts.
- Prompts 00–20 exist. **21 / port 5300 are reserved for adventure; 22 / port 5301
  for hack.**
- **Your prompt number is `23`** → `prompts/23-phantasia.md` (use `23a`/`23b` for
  phases). **Your dev port is `5302`.** Do not take another number; two prompts
  numbered 16 already clash.
- PROGRESS row for this game: `phantasia | Fantasy realm | native | coming-soon | brief pending`.
  "Fantasy realm" is only a placeholder; the real title is question 10.

## 5. The owner: how they work

- Indonesian. **Talk to the owner in Indonesian; write prompts and repo docs in English.**
- **Discuss before you write.** The owner was annoyed once when prompts were written
  before any design discussion. Go through gameplay, UI/UX and gamification first,
  agree on them, then write the prompt.
- **Explain gameplay plainly.** The owner has not seen phantasia. Say what the player
  does, minute by minute. Metaphors that are too clever confuse them.
- Give options with a clear recommendation. The owner often answers "setuju semua",
  "C", or "dua-duanya, pilih di Settings". Offering both behind a Settings toggle is a
  pattern they like.
- Audience is Gen-Z and Gen-Alpha. Anything that looks like an old green terminal gets
  skipped. Classic looks are an *option*, never the default.
- No cloud AI during gameplay. Everything runs offline in the browser. **No server.**
  The collection has no backend.
- **Visuals.** The owner found simple procedural polygons unsatisfying for adventure
  games (battlestar). They want adventure-type games to look like an illustrated
  storybook, which may mean raster art (Nano Banana) under an ADR. Code-drawn art
  suits arcade and Monument Valley-style games. Phantasia sits between the two: it is
  an RPG with a world map. Discuss this openly (question 3).
- The owner likes seeing visuals before deciding. Offer small inline mockups.
- They always ask which model and effort to use. Put it in the prompt.
- Hero-frame checkpoint: before the full build, the builder stops and shows the owner
  hero frames. The owner approves them or asks for changes. Keep this checkpoint.

## 6. What I found in the source

These are the original architect's notes. Verify them before you quote numbers.

- About 5,000 lines of C. Files:
  - `main.c`: the game loop and the movement menu.
  - `fight.c`: combat, monster specials.
  - `interplayer.c`: meeting and battling other players, plus the king, council and
    valar powers.
  - `map.c`: the world map; Chris Robertson's map is enclosed.
  - `misc.c`: random events, shops, treasure, the trading post.
  - `io.c`, `gamesupport.c`, `setup.c`.
  - `monsters.asc`: the monster table.
  - `phantdefs.h`, `phantstruct.h`, `phantglobs.*`: constants and the character
    record.
  - `phantasia.6`: the man page, with the full rules.
- Character types (`phantdefs.h`): magic user, fighter, elf, dwarf, halfling,
  experimento (a random type), plus "super being" (a wizard type, not playable).
- The world is a huge x/y coordinate plane. Monsters get stronger the farther you go
  from the origin. Named regions are rings around the centre, and there is a "point of
  no return" (`D_BEYOND`, about 1.1 million) beyond which you cannot come back.
- Progression: experience and levels, energy and strength, mana, gold and gems,
  equipment (shields, swords, quicksilver, amulets, charms, crowns), poison, curses,
  blessings and a virgin companion (rename this for all ages; see question 7).
  A player who holds a crown at a high enough level can become **king**. Higher
  players join the **council**, and the top is **valar**. Each title has special
  powers over other players (taxing, transporting, cursing, a "holy grail" quest).
- Originally **multi-player on one Unix machine**: everyone wrote to a shared
  character file, met each other at the same coordinates, and fought. The king ruled
  the others. That is the heart of what has to be redesigned for an offline web game.

## 7. Questions for the owner

Nothing about phantasia has been discussed yet. Open with a plain explanation, then go
through these in small groups. My recommendation is marked **Rec**.

1. **Multiplayer without a server.** This is the biggest decision.
   - A: *Living realm*. About 8–12 simulated rival adventurers who level up, roam, grab
     the throne and remember you, with limited memory per the crew rule. The player
     competes with them for the crown.
   - B: *Hot-seat*. Several people take turns on one device.
   - C: *Ghost rivals*. Your own past characters return as rivals, as in hack's bones.
   - **Rec:** A as the main game, with C mixed in (past characters join the rival
     roster). Skip B unless the owner wants it.
2. **Session shape.** The original is an endless grind. **Rec:** a *Saga* mode, a
   persistent character with autosave, and a shorter *Quest* mode with a goal (take
   the crown within N days). Quest fits a **daily seed**, which ties into the Hall's
   cron jobs.
3. **Visual style.**
   - A: an illustrated fantasy map (parchment, rings of regions, fog over the
     unexplored) plus illustrated encounter cards. Raster would need an ADR.
   - B: the same layout fully code-drawn (vector map, shaded terrain, painted-look
     SVG creature cards).
   - C: a modern take on the original text layout.
   - **Rec:** B as the default. If the owner insists on painted monsters, keep the
     raster set small (one card per monster class) and write an ADR. Check what the
     adventure architect decided first, so the collection stays consistent.
4. **The map.** The real coordinates are huge. **Rec:** keep the rings and the point of
   no return. Show a zoomable map where each ring is a region with its own look. Moving
   uses tap-to-go with a distance and danger preview instead of typing coordinates.
5. **Combat.** The original is a menu of melee, skirmish, evade, spell and luckout.
   **Rec:** keep it as a short turn-based card-like duel with clear odds shown, with
   animated hits but no gore.
6. **Classes.** Keep the five playable types plus experimento as a "surprise me"
   option. Each gets a distinct silhouette.
7. **All-ages pass.** Rename or rework the "virgin" companion item (for example a loyal
   squire or a sacred spirit), remove the gambling event, and soften cursing and
   poison language. Check `monsters.asc` and `misc.c` for anything else.
8. **Titles and powers.** King, council and valar powers now act on the simulated
   rivals: taxing them, sending them away, blessing allies. **Rec:** keep them, since
   they are what makes phantasia unique.
9. **Gamification.** Hall XP comes from levels gained. Packages (achievements) for
   the first crown, joining the council, reaching valar, crossing the point of no
   return, and each class played. The results card shows the character's final
   title. Keep the Hall ranks and the in-game titles separate.
10. **Title.** A name without trademarks, in the collection's style (Skyloom, Sinkers,
    Oinkway, Fifteen-Two...). Give 4–5 options.
11. **Sound.** A procedural ambient score per ring, plus cues for encounters, treasure,
    and a coronation fanfare.

## 8. Writing the prompt

- File `prompts/23-phantasia.md` (or `23a`/`23b`), port `5302`, game folder
  `games/phantasia/`.
- Follow the skill's `references/prompt-skeleton.md` and the layout of 15-monop /
  19-pig. Include:
  - the provenance block;
  - a build-time extractor for `monsters.asc` and the constants, with a test that
    every monster appears;
  - a seeded RNG from `packages/kit` (`rng`, `daily`);
  - deterministic tests for the rival simulation (the same seed gives the same
    realm);
  - a scripted replay test;
  - the hero-frame checkpoint.
- Suggested phases: (a) the engine, map and combat, playable in plain layout; (b) the
  rival simulation and titles; (c) the full visual style, gamification and the Quest
  daily. Each phase ends with an owner checkpoint.
- Crew split (CLAUDE.md "Crew and efficiency"). Opus directs and designs the rival
  AI. Hand mechanical work (data extraction, tables, tests) to cheaper models
  (Haiku/Sonnet, DeepSeek via OpenCode, Gemini Flash via agy).
  - At most 8 worker threads and one heavy job at a time.
  - Test only what changed, and run the full suite once at the end.
  - Screenshots go to `docs/review/<YYYY-MM-DD>-phantasia/`.
  - One `docs/TOKEN-LOG.md` row per task.
- Model and effort: Opus 5.5, high effort, director; mechanical parts delegated.
- When the prompt is ready, add it to `prompts/README.md` and tell the owner which
  command to give Claude Code.

## 9. First message to the owner

In Indonesian, introduce yourself in one or two sentences and confirm you have read
this handover. Then explain phantasia in plain words: what it was in the 1980s (many
people on one computer competing to become king) and how a player spends the first ten
minutes. Then open question 1 (multiplayer without a server), because every other
decision depends on it.
