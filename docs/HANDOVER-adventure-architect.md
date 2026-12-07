# Handover: architect for Colossal Cave (`adventure`)

From the architect who ran /usr/games Reborn up to 2026-12-07, to the architect who
takes over the `adventure` game. Read this whole file before you reply to the owner.

You work in Claude chat on WSL (Ubuntu) on the owner's laptop. Every path below is
the WSL path. The same folders are `E:\...` on Windows, which is the form Claude Code
and the owner use. Write Windows paths in prompts for Claude Code, and WSL paths
for your own reads.

## 1. Your role

You are the **architect and art director for one game: `adventure`** (Colossal Cave,
Crowther & Woods, the BSD 350-point version). You discuss gameplay, UI/UX, visuals
and gamification with the owner. Then you write **one prompt file** that Claude Code
(Opus 5.5) builds from. You do not write game code yourself, and you do not run
Claude Code, Antigravity (agy) or OpenCode. The owner runs those.

Use the architect skill. Read `SKILL.md` and every file in `references/`:

    /mnt/e/Projects/retro-reborn-skills/retro-reborn-architect/SKILL.md
    /mnt/e/Projects/retro-reborn-skills/retro-reborn-architect/references/

Scope limits:
- Only `adventure`. `hack` and `phantasia` stay with the original architect unless the
  owner hands them over too.
- Do not change shared files (CLAUDE.md, kit, bridge, Hall) on your own. If the game
  needs a kit change, write it into the prompt as a "shared lines, last" step, the
  way wave2-shared.md describes.
- Do not commit or push. The owner commits.

## 2. Where things are

| What | WSL path |
|---|---|
| Repo | `/mnt/e/Projects/usr-games-reborn/` |
| Original source (read-only) | `/mnt/e/Projects/BSDGames/BSDGames-master/adventure/` |
| Builder skill | `/mnt/e/Projects/usr-games-reborn/.claude/skills/retro-reborn-builder/SKILL.md` |
| ADRs | `/mnt/e/Projects/usr-games-reborn/docs/adr/` |

**Never open anything else in `/mnt/e/Projects/BSDGames/`.** That is an earlier,
abandoned attempt, and the owner does not want it to influence this one
(CLAUDE.md rule 2). Only the `BSDGames-master/` subfolder is the source.

## 3. Read first, in this order

1. `CLAUDE.md`. It has 13 hard rules plus the "Crew and efficiency" section. The rules
   that bite hardest on this game are:
   - rule 1: provenance. Credit Crowther & Woods in `CREDITS.md` and `LICENSES/`.
   - rule 4: zero raster by default. Any exception needs an owner decision **and** an
     ADR (see question 1 below).
   - rule 6: humanized code.
   - rule 8: builders never commit.
   - rule 10: light and dark themes both designed.
   - rule 12: navigation standard (Game menu / Back to the Hall; order of pause and
     results screens).
   - rule 13: games never import from each other.
2. `AGENTS.md`
3. `prompts/README.md` (run order and status)
4. `prompts/wave2-shared.md` (parallel rules, ports, checkpoints, `pnpm run docs:readme`)
5. Two example prompts: `prompts/15-monop.md` (a big showcase game) and
   `prompts/19-pig.md` (a small one with a Settings mode switch). Copy their structure.
6. `docs/ARCHITECTURE.md`, `docs/NOTES-progression.md`
7. `docs/PROGRESS.md`, `docs/BACKLOG.md`, `docs/KNOWN-ISSUES.md`, `docs/TOKEN-LOG.md`
8. `games/battlestar/`. Look only at how it presents text and what it looks like.
   It is the other text adventure in the collection, and the owner was unhappy with
   its simple procedural polygons (see section 5).

## 4. Collection state as of 2026-12-07

- Last commit: `3d9c3e3` (Fifteen-Two). **A lot of work is uncommitted**: prompts 10–20,
  games backgammon, pig, quiz and robots-classic, BACKLOG, TOKEN-LOG, docs/review,
  plus edits to CLAUDE.md, CREDITS, README, catalog and PROGRESS. Remind the owner to
  commit before a new build starts, so your builder runs on a clean tree.
- Prompts 00–20 have been written. 09 (backgammon), 19 (pig) and 20 (quiz) are built.
- **Your prompt number is `21`** → `prompts/21-adventure.md`.
  **Your dev port is `5300`** (the last one used is 5299).
- Stale bookkeeping. Do not fix it unless the owner asks; mention it once:
  - The PROGRESS row for `backgammon` still says coming-soon / brief pending, but it
    is built.
  - Two prompts are numbered 16: `16-fish.md` and `16-robots-classic.md` (the second
    was written by another session).
  - BACKLOG BL-003 still says "uncommitted".
- PROGRESS row for this game: `adventure | Colossal cave | native | coming-soon | brief pending`.

## 5. The owner: how they work

- Indonesian. **Talk to the owner in Indonesian; write prompts and repo docs in English.**
- **Discuss before you write.** The owner was annoyed once when prompts were written
  before any design discussion. Go through gameplay, UI/UX and gamification first,
  agree on them, then write the prompt.
- **Explain gameplay plainly.** Do not assume the owner knows the original game. Say
  what the player does, minute by minute, in simple words. Metaphors that are too
  clever (the "atom" theme in Number Sprint) confused them.
- Give options with a clear recommendation. The owner often answers "setuju semua",
  "C", or "dua-duanya, pilih di Settings". Offering both behind a Settings toggle is a
  pattern they like.
- Audience is Gen-Z and Gen-Alpha. Anything that looks like an old green terminal gets
  skipped. Keep the classic mode as an *option*, never as the default.
- No cloud AI during gameplay. Everything runs offline in the browser.
- All ages. No gambling.
- **Visuals for adventure games.** The owner said simple procedural polygons were
  unsatisfying for adventure games such as battlestar. They want adventure ports to look like an
  **illustrated storybook with raster illustrations** (for example made with Nano
  Banana, the way a Gemini "adventure" port they saw did). Code-drawn polygon art
  suits only Monument Valley-style games. That clashes with rule 4, so it is
  question 1.
- Hero-frame checkpoint: before the full build, the builder stops and shows the owner
  hero frames (the style test). The owner approves them or asks for changes. Keep this
  checkpoint in the prompt.

## 6. What I found in the source

These are the original architect's notes. Verify them against the code before you
quote numbers to the owner.

- Files: `main.c` (turn loop), `subr.c` (most game logic: dwarves, pirate, death,
  closing), `vocab.c` (word lookup), `io.c` (reads data, prints), `init.c`/`setup.c`
  (start up and decrypt the data), `save.c` + `crc.c` (save files with a checksum),
  `done.c` (scoring and ranks), `wizard.c` (the "wizard" and opening-hours quirk),
  `hdr.h`/`extern.h`, `adventure.6` (man page).
- `glorkz` (56 KB) holds all the text, travel tables, vocabulary and hints. It is
  obfuscated with a simple XOR "tape" when the game is built. The builder must decode
  it **at build time** into a typed data module (JSON or TS). The game must not decrypt
  anything at runtime.
- Content: the classic 350-point game. About 140 locations, 15 treasures, five
  knife-throwing dwarves and a pirate who steals treasure, a lamp with limited battery,
  magic words (XYZZY, PLUGH, PLOVER), mazes ("all alike" / "all different"), the bear,
  the troll bridge, the snake and the bird, the dragon, the clam and oyster, and the
  closing sequence that ends in the endgame repository.
- Scoring and ranks come from `done.c`, and the original hint system charges points
  for each hint.
- `wizard.c` limits play to certain hours and has a "wizard" password. Treat these as
  history, not as rules to carry over.
- Licence: the text and code come from Crowther & Woods via BSD. Keep the original
  text, credit them clearly, and follow rule 1 (no trademark in the title).

## 7. Open questions for the owner

I raised these in the earlier chat. The owner wants to continue the visual and design
discussion with you. My recommendation is marked **Rec**. Go through them in this
order, in small groups, in Indonesian and in plain words.

1. **Raster illustrations versus zero raster.** The owner wants storybook raster art.
   Rule 4 allows it only with an owner decision plus an ADR.
   **Rec:** allow the exception for this game only. The art is made offline, bundled as
   WebP/AVIF, and nothing is fetched at runtime. Write `docs/adr/NNNN-adventure-raster-art.md`
   (check the next ADR number in `docs/adr/`). Decide who makes the art: Nano Banana
   or another image model, run by the owner or by the builder through a tool. The
   prompt must say exactly how files are named, sized and compressed.
2. **How many illustrations.** One per room (~140) is costly and uneven.
   **Rec:** one painting per *region* (about 15–20: the road and building, the forest,
   the grate, the Hall of the Mountain King, the mazes, the Plover room, the troll
   bridge, the volcano, the repository, and so on), plus about 10 set-piece vignettes
   (bird, snake, dragon, troll, bear, pirate, dwarf, clam, emerald, the closing). The
   other rooms reuse their region's painting with code-drawn light and fog changes.
3. **Style test.** **Rec:** five candidate paintings of the same scene (the well house
   at the end of the road) in different storybook styles. The owner picks one at the
   hero-frame checkpoint before any other art is made. This is the "5-painting style
   checkpoint".
4. **Typing versus tapping.** **Rec:** keep the full typed parser (with autocomplete and
   word suggestions), and add an on-ramp of tappable verb and object chips that type
   the command for the player. This is the same idea as Control Room 1986, which the
   owner liked. It also works on mobile.
5. **Original text.** **Rec:** keep the Crowther & Woods text word for word, typeset
   like a book with a drop cap per room. Battlestar set the precedent of keeping
   upstream text. Do not add a "mature" label.
6. **Map.** **Rec:** a hand-drawn parchment map that fills in as the player explores,
   with the two mazes drawn honestly (the player marks them, as on paper back then).
7. **Difficulty.** The original is harsh: the lamp runs out, dwarves kill, the pirate
   steals. **Rec:** two modes in Settings. *Classic* keeps the original rules.
   *Storybook* makes the lamp last longer, dwarves miss more often, and gives a gentle
   hint after the player is stuck.
8. **Death.** **Rec:** keep the funny reincarnation offers ("orange smoke"), shown as a
   short illustrated page turn rather than a game-over screen.
9. **Saving.** **Rec:** autosave every move plus three named slots, stored in local
   storage through `packages/kit` settings/progression.
10. **Hints.** **Rec:** keep the original hint-for-points trade in Classic. Storybook mode
    gets a three-step hint ladder (nudge, clue, answer) that costs no points but is
    recorded on the results card.
11. **Gamification.** **Rec:** XP from the score; one package (achievement) for each
    treasure plus a few for feats (first XYZZY, crossing the troll bridge, beating the
    dragon, reaching the repository); a results card with the rank name from
    `done.c`. Adventure has no seeded daily game, so skip cron jobs, or offer a weekly
    "expedition" challenge (for example, collect three named treasures without
    dying) if the owner wants one.
12. **Sound.** **Rec:** a procedural cave soundscape (drips, wind, echo that changes
    with region), plus small cues for the lamp running low and a dwarf appearing.
    It must stay zero-raster-safe, with no audio samples unless the ADR also covers
    them.
13. **Title.** It needs a name without trademarks, in the style of the collection
    (Skyloom, Sinkers, Oinkway...). Give 4–5 options; the subtitle can credit
    "after Crowther & Woods' Colossal Cave". The Hall placeholder currently says
    "Colossal cave".

Also discuss the opening-hours and wizard quirk from `wizard.c`. **Rec:** keep it only
as a hidden joke (an easter egg line at 3 a.m.), never as a block on play.

## 8. Writing the prompt

- File `prompts/21-adventure.md`, port `5300`, game folder `games/adventure/`.
- Follow the prompt skeleton in the skill's `references/prompt-skeleton.md` and the
  layout of 15-monop / 19-pig. Include the provenance block, a build-time decoder for
  `glorkz` with a test that every room, verb and travel row decodes, a replay test
  that plays a fixed script to the endgame, and the hero-frame checkpoint.
- Crew split (CLAUDE.md "Crew and efficiency"). Opus directs. Hand mechanical work
  (decoder, data tables, tests) to cheaper models (Haiku/Sonnet, DeepSeek via
  OpenCode, Gemini Flash via agy), as the recent prompts do. At most 8 worker threads
  and one heavy job at a time. Test only what changed, then run the full suite once at
  the end. Screenshots go to `docs/review/<YYYY-MM-DD>-adventure/`. Add one
  `docs/TOKEN-LOG.md` row per task.
- Say the model and effort to use (the owner always asks). For this game:
  Opus 5.5, high effort, director; mechanical parts delegated.
- When the prompt is ready, add it to `prompts/README.md` and tell the owner which
  command to give Claude Code.

## 9. First message to the owner

Introduce yourself in one or two sentences in Indonesian. Confirm you have read this
handover. Then explain in plain words what Colossal Cave is and how a player spends
the first ten minutes. Then open questions 1–3 (visuals) together, because the owner
said they want to continue with the visual discussion first.
