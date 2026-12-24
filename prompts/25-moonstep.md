# Prompt 25 — Slippers Ashore (a second, all-ages interpretation of "battlestar", David Riggle, 1979)

> Read the **Crew and efficiency** section of `CLAUDE.md` and rules 1–3, 5, 7–9 of
> `prompts/wave2-shared.md` first. Overrides: your folder is `games/moonstep/`, your port is **5304**
> (`--strictPort`). No kit, bridge or Hall changes, except your own catalog line and PROGRESS row at
> the very end (§14). List any kit need in your report.
> **Builder:** Claude **Opus 5.6, effort `xhigh`**, as director. It keeps all art, animation, light,
> game feel, story text and final reviews. Delegate the mechanical work as §12 says.
> **Three phases, four owner checkpoints.** Stop at each one and wait.
> **Start only after C2 (`c2-consolidation.md`) is finished and committed**, on a clean tree. Do not
> run alongside a session that changes `pnpm-lock.yaml` or shared files.
> Design decided with the owner on 2026-12-22 and 2026-12-23. The decisions are binding unless this
> prompt says "builder decides".

## 0. Read first
1. `CLAUDE.md`, `AGENTS.md`, `.claude/skills/retro-reborn-builder/SKILL.md`, `docs/ARCHITECTURE.md`,
   the ADRs, `packages/kit/README.md`, `docs/NOTES-progression.md`, `docs/templates/`.
2. **The approved mock-up:** `docs/review/2026-12-23-moonstep/mockup/index.html`. Serve the folder and
   play it: turn the island, walk to every place, wait until night, press every verb button. It is the
   **look the owner approved** ("Bagus sekali"). Read its code too: the height function, the sea
   shader, the day and night light rig, the moon stones and the travelling camera are worth keeping.
   It is a single throwaway file that loads three.js from a CDN, so never ship it: rebuild it in
   TypeScript modules with the repo's pinned three.js.
3. For patterns only, never for imports: `games/adventure/` (typed parser plus chips),
   `games/phantasia/` and `games/hack/` (three.js, quality levels, shader warm-up), and one shipped
   game with a Daily.
4. Reference, read only: `E:\Projects\BSDGames\BSDGames-master\battlestar\` (`fly.c`, `command1.c` to
   `command7.c`, `dayfile.c`, `nightfile.c`, `dayobjs.c`, `nightobjs.c`, `parse.c`, `words.c`,
   `battlestar.6`). Open nothing else under `E:\Projects\BSDGames\`.
   **Content warning:** the original has adult text (KNOWN-ISSUES #16). Read it for structure only.
   Do not quote its adult content in code, docs, reports or prompts to other agents.
5. `games/battlestar/` is the owner's earlier port, "Pajamas to Paradise". It stays in the Hall
   **exactly as it is**. Do not edit it.

## 1. The pitch
- **Title:** **Slippers Ashore** (chosen 2026-12-23; the working title was Moonstep Isle, dropped because it is close to
  "Moonstone Island", 2023). The folder, id and port stay `moonstep` and 5304. A web search found no game with this
  name; still run the full check (app stores, Steam, itch.io, board games) and report it.
- **Tagline (may be polished):** "Lost in your pajamas. Wait for the moon."
- **Teaser (may be polished):** "The youngest cadet of the last ship in the fleet wakes to an alarm, runs
  for an escape craft in striped pajamas, and falls out of a storm onto an island that is two islands:
  one by day, and another after dark. Three sisters once kept the sea in balance. One of their charms
  is missing, and the storm will not leave until it comes home."
- **Hooks (checked by the architect in the source; re-verify, record file and line in NOTES.md):**
  - The author wrote it in 1979 "to experiment with the niceties of the C Language"; the man page lists
    its bugs as "Countless."
  - **The whole world is written twice.** `dayfile.c` and `nightfile.c` hold the rooms by day and by
    night, `NUMOFROOMS` is 275, and the world flips every `CYCLE` = 100 turns (`extern.h`,
    `command1.c`). Slippers Ashore builds its whole design on this.
  - You start in bed aboard a warship under attack and have about 30 turns to get off it
    (`command1.c`).
  - `fly.c` is a **real-time flying game in a text adventure**, with torpedoes, fuel and one clock of
    120 for all flights in the game.
  - Three charms (amulet, medallion, talisman) held together make you a wizard (`command1.c`).
  - Wizards vanish by saying `su`, the Unix superuser command (`battlestar.6`).
- Audience: **all ages** (rule 11, no exception). 1 player. The story takes 45–90 minutes. Night
  Flight takes 2–6 minutes. Daily: yes (Night Flight).
- `inspiredBy: { program: "battlestar", originalTitle: "battlestar", uiTitle: "Battlestar", year: 1979 }`.
  Check how `games/battlestar/manifest.json` writes it and match it.

## 2. What must not carry over
- No sexual content, no romance with the sisters, no killing, no gore, no drugs, no cursing. **Nobody
  dies in this game.** The original's ending (shooting a goddess) is replaced by bringing her charm home.
- **Trademarks (rule 3):** the player-facing text never says "battlestar", "viper", "Cylon" or anything
  else from the television series. The ship is **the Lantern**, the last ship of the Evening Fleet. The
  craft is **the Moth**, a small rounded escape craft of our own design (as in the mock-up). The pursuers
  are **drones**: uncrewed, silly-looking, and they bump rather than shoot. The word may appear only in
  the "inspired by" credit and the docs.
- No original message strings. We write every line.

## 3. Story and structure (decided)
**The player** is the Lantern's youngest cadet: striped pajamas, red nightcap, purple slippers. The
player picks a name, skin tone, hair and pajama colour. Never tie any choice to a gender.

**The three sisters** kept the sea in balance with three charms: **Luck** (a star), **Tide** (a wave) and
**Thunder** (a bolt). Thunder's charm was lost, she went looking for it, and her worry became the storm.
She is not a villain. The builder names the sisters. The names must be our own.

| Act | Working title | What happens | About |
|---|---|---|---|
| 0 | Alarm | Wake aboard the Lantern, find the hangar, **fly the Moth** out through the debris and the storm (§5) | 4 min |
| 1 | Two islands | Crash beach, first walk, the temple, the first nightfall. The player learns that waiting changes the world | 15 min |
| 2 | Three charms | Free exploration in any order: the lighthouse, the wreck, the great tree, the hut, the peak, the lagoon. Learn what happened, wake the Luck and Tide charms, repair the Moth | 25–50 min |
| 3 | The moon path | Cross to Moon islet at night, open the shell, find the Thunder charm | 8 min |
| 4 | Bring her home | **Fly into the eye of the storm** and return the charm. The storm lifts and the Lantern finds you | 6 min |

- **Repairing the Moth** needs four things found on the island (for example the fuse, lamp oil, a sail to
  patch the wing, and a bell for the altimeter). They give Act 2 its goals.
- **Endings:** one main ending, plus small variations the player can see and collect (which friends come
  to wave goodbye, whether every place was understood by day and by night, whether the old wizard
  finishes his tea). No bad ending.
- **The mystery's shape:** every place holds one half of a clue by day and the other half by night. The
  player understands the story by comparing the two.

## 4. The island (decided look, §7) and its two faces
Use the mock-up's geography. The island is about 29 units across on a 42-unit slab, so it feels wide and
the slab's edges run off the screen.

| Place | By day | By night |
|---|---|---|
| Crash beach | the Moth, a furrow in the sand | glowing crab tracks lead inland |
| The lagoon | clear water, a turtle on patrol | living light, jellyfish, the first moon stone |
| Temple of the sisters | three columns, the third one empty | runes climb the columns and stop at the empty one |
| Old wizard's hut | nobody home, a note on the ladder | the wizard, his tea and one very short word |
| Thunder peak | the whole island in view, the waiting storm | the storm listens, and shows a face |
| The dark lighthouse | locked, salt in the hinges | the lamp burns, the beam stops at the storm |
| Wreck of the Marigold | ribs, a sea chest too heavy to lift | the crew's kind ghosts, soup, a second bell |
| The great tree | a very small shut door | the door is open, a mouse in a waistcoat |
| Moon islet | out of reach | the moon stones rise and lead to the shell |

- Add **at least four smaller finds between the places** (for example a cave behind the waterfall, a crab
  market, a hammock, a message in a bottle), so that wandering off the path pays.
- **Inside the slab:** because the island is a cut model, the player can turn it and see into the cut
  faces: roots, a buried chest, a sea cave under the lagoon with a sleeping whale. One secret can be
  solved **only** by looking at the side of the model. This is the game's own trick. Make it memorable.
- **Waiting:** "Wait until night" and "Wait until day" are always available, never cost anything and
  never lock the player out. Time does not run on its own, unless the player turns on a slow clock in
  Settings.
- **Never strand the player.** If day comes while the cadet is on Moon islet, the turtle offers a ride
  back.

## 5. Flying (decided: a mini-game)
- **Feel first:** third-person view behind the Moth, smooth banking, a soft camera, a generous hit box,
  and the wings and nightcap reacting to turns. Fun within five seconds, with no instructions read.
- **Controls:** mouse or arrows/WASD to steer, Space or click for a short **burst**, touch drag plus a
  burst button. Offer "invert up and down" in Settings.
- **Act 0, 1–2 minutes:** out of the hangar, through debris, past the bumping drones, then down into the
  storm to the crash. The player **cannot fail**. Hits only make the landing rougher, and that shows in
  how battered the Moth looks on the beach and in one line of text. The flight can be skipped.
- **Act 4, 2–3 minutes:** the same skills, now flying **into** the storm: follow lightning-lit gaps, use
  updrafts, reach the eye, hand over the charm. Retries restart at the last gap with no loss.
- **Night Flight** (separate mode on the game menu, unlocked after Act 0 or after skipping it): fly as far
  as possible around the storm, collect sparks, chain near misses, and use light charms as short powers.
  It has a score and a personal best, with one hit allowed and then a gentle splashdown.
- **Daily Night Flight:** one seed a day through the kit, with a share line such as
  `Slippers Ashore #42 · 3 410 m · 🌙🌙⚡ · 27 sparks` (builder decides the exact format).
- It keeps the original's idea of fuel and one clock as a **glow meter** that sparks refill. Record the
  mapping in CHANGES-FROM-ORIGINAL.

## 6. Moving, doing, typing (decided: all three at once)
1. **Move directly (the main way).** WASD or arrows, relative to the camera; a touch joystick; or click
   or tap **any walkable point** and the cadet finds a way there. Shift or a full stick to run. Real
   collision with trees, rocks and buildings, sliding along them, no invisible walls except the deep
   water, where the cadet wades, then turns back with a shiver. A gamepad works too.
2. **Action buttons.** Near something interesting, one to three verbs appear beside it (look, open, take,
   talk, use). `E` or Enter does the first. Highlight it softly; never litter the world with markers.
3. **Typing.** `/` opens a one-line parser with completion: `open chest`, `take fuse and oil`, `wait`,
   `go lighthouse`. Keep the original's nice habit that a noun stays remembered, so `take lamp` followed
   by `drop` works. Unknown words get a kind, funny reply, never "I don't understand".
- **Magic words** (`su` and at least three more) are never shown as buttons at first. The story hints at
  them. Once spoken, each one becomes a button, so touch players never have to type it twice. `su` makes
  the cadet vanish for a few steps, once a night.
- **Everything needed to finish the story works without typing.** Typing only adds secrets.
- **Quick travel:** the place names in the whole-island view, as in the mock-up, for places already
  visited. The cadet walks there and the camera travels along. On phones use small icons, because the
  mock-up's labels overlap there.
- **Journal** (`J`): a page per place with two halves, day and night, filled in with short notes and
  little drawings made in code. It doubles as the hint system: a three-step hint (nudge, clue, answer)
  for the current goal, free of charge.
- Saving is automatic, plus three slots.

## 7. Art direction — "The model on the table" (approved in the mock-up)
### 7.1 Keep
The island as a **cut model on a walnut base with a brass plaque**, seen whole or up close; glassy sea
with visible cut faces and strata; warm afternoon light; the turquoise night with the glowing lagoon,
moon stones, fireflies, lantern, runes, pink mushrooms and the lighthouse beam; the storm standing
over one corner; toy-like, rounded, well-lit shapes. This look must stay clearly different from Deepwick
(a dark descent) and Ringward (a painting).

### 7.2 Must get clearly better than the mock-up
- **The cadet:** a proper skeletal rig with knees and elbows, blended walk, run, wade, climb, sit, wave,
  shiver, yawn, pick up and startle, a pom-pom and pajama hem with real follow-through, eyes that look at
  things, and five or more expressions. This is the character on the poster.
- **Trees:** the crowns are noisy lumps with a stretched texture. Give them layered leaf clusters, light
  through the leaves and three or four species. Trees between the camera and the cadet **fade**, because
  the mock-up's palms often hide the cadet.
- **The wreck** is too skeletal and reads as sticks. Give it more hull, a figurehead, a readable name and a
  torn sail that moves.
- **The hut** needs a door, a ladder, a porch and an inside the camera can see at night.
- **People:** the wizard, the ghost crew, the mouse and the third sister are full characters at the
  cadet's level of quality. The sister in the storm is made of cloud and lightning, and is kind.
- **The flying scenes** are at the same quality as the island: volumetric-looking clouds, rain streaks,
  the Lantern as a lit, believable ship, debris with weight.
- No lazy shapes anywhere (crew rule).

### 7.3 Day, dusk, night and rule 10
Day and night are **story states** here, so the Hall's light and dark appearance changes the interface,
the menus, the journal paper and the table and room around the model: a sunny study in light, a lamplit
study in dark. Design both. Write this down as an ADR.

### 7.4 Signature moments
1. **First nightfall:** the sun slides behind the table's edge, colours drain, there is one breath of
   silence, then the lagoon lights from the centre outward, the runes climb, the lamp catches, and the
   fireflies come up. About six seconds. Later nightfalls take two.
2. **The moon stones:** each stone surfaces with its own note, so crossing plays a melody.
3. **The model opens:** the first time the player turns the slab and sees the sea cave, the cut face
   glows and the whale opens one eye.
4. **The eye of the storm:** sound falls away, the Moth hangs still in moonlight, and the charm crosses
   from a small hand to a large one.
5. **The storm lifts:** sunlight sweeps across the slab, the brass plaque shines, and the Lantern's shadow
   passes over the island.

### 7.5 Rendering and performance
Use the three.js version already pinned in the repo; add no other dependency without asking. All geometry
and textures are made in code (rule 4). Instancing with levels of detail, baked terrain, cached shadows, a
shader warm-up, and quality **High / Balanced / Low** chosen from a short measurement at first start.
**Target 60 fps at 1920×1080 on High on the owner's laptop (RTX 4060) and 30 fps on Low on a mid-range
phone.** The mock-up's frame rate was never measured on a real GPU, so measure it first and record the
number. Never compare against a software renderer.

### 7.6 Sound (synthesised; no samples)
Day: surf, birds, a light marimba-like theme. Night: the same theme slower, on glassy tones, with
crickets and the lagoon humming. Crossfade the two by the light, not by a cut. Footsteps by ground type,
moon-stone notes, bells, thunder that is deep but never startling, wind and wing sounds in flight. Quiet by
default, separate music and effects sliders.

### 7.7 Reduced motion and comfort
No camera travel (short crossfades), no lightning flashes at all (a slow glow instead), gentle flight with
no banking of the horizon. Even with full motion, lightning never flashes more than once in five seconds.

## 8. Screens
Title (the model turning slowly in the study, day passing into night), Continue / New story / Night Flight /
Daily / Journal / Settings / Back to the Hall; character choice; play; whole-island view; journal; bag;
pause (navigation standard order); ending card; Night Flight results with share.
Captions sit in a panel that never covers the cadet. The interface uses the brass-and-paper look of the
study, not the mock-up's plain blue panels.

## 9. Gamification
- XP through `reportResult`: story steps (once each), finds, Night Flight results (capped).
- **12 packages:** core **Slippers ashore** (land), **First dark** (first nightfall), **Both halves** (one place
  understood by day and night), **Stepping out** (cross the moon stones), **Homeward light** (finish the
  story), **Night flyer** (finish a Night Flight); extra **Every page** (fill the journal), **Magic words** (find
  all of them), **Side of the model** (the cut-face secret), **Good soup** (befriend the crew); rare
  **Storm dancer** (a Night Flight score tuned to about the best 10% of runs by a skilled bot), **Tea
  finished** (the wizard's hidden ending).
- Cron goals come from the Daily Night Flight. No streak pressure, no guilt copy.

## 10. Writing
Short, warm, dry humour, never cruel, readable by a ten-year-old: at most two sentences per caption. The
mock-up's captions set the tone and may be reused, since they are ours. Each place has day, night and
"seen before" lines, and at least eight verb replies. The game keeps the original's playful spirit: it
answers silly commands with silly answers.

## 11. Engineering and tests
- **Pure story engine** in strict TypeScript with no DOM: places, day and night state, items, flags, verbs,
  parser, magic words, hints, endings. The renderer reads the state and never decides rules.
- **Flight engine** separate, pure and seeded with the kit RNG: same seed and inputs → same run.
- Content as typed data with a checker: every place has both faces, every verb a reply, every item a use,
  every clue two halves.
- **Reachability test:** a solver plays the story from every reachable state in the state graph (or a
  bounded search with a written argument) and proves that the ending can always be reached. **No dead
  ends.**
- **No-typing test:** a scripted run finishes the story using only movement and buttons.
- Walkability test: every place and find can be reached on foot; the click-to-walk path never crosses
  trees, rocks or deep water.
- Flight: Act 0 always ends in a landing, even with no input at all. Bots of three skill levels set the
  Night Flight difficulty curve and the package threshold. Record the numbers in NOTES.
- Content guards: the provenance scan (no original strings), the trademark list plus the words in §2, and
  an all-ages word list over all shipped text.
- Playwright (game-scoped): the opening flight, one full story by mouse, keyboard-only through the first
  nightfall, touch on a 390-wide phone through the moon crossing, the parser with `su`, saving and
  reloading, a Daily Night Flight with share, every navigation exit, both appearances.
- Versioned saves with a migration test. `demo(seed)`: the model turning from day into night with the
  cadet walking. `poster(...)`: the cadet on the third moon stone, looking back at the glowing island.

## 12. Crew
The main model keeps the art, animation, light, sound design, flight feel, story and captions, the
signature moments and every review. Delegate:

| Work | Who |
|---|---|
| Story engine, parser, saves, hint plumbing, from the main model's design | Sonnet 5.6 or DeepSeek Pro (OpenCode) |
| Solver, reachability, walkability and content checkers | Sonnet 5.6 or `codex exec` |
| Flight bots, balance runs | Agy Gemini Flash or DeepSeek Flash |
| Playwright, capture scripts, docs drafts, TOKEN-LOG rows | Haiku 5.5 |

At most 8 worker threads and one heavy job at a time. Test only what changed; run the full suite once at
the end of each phase. One `docs/TOKEN-LOG.md` row per phase, per agent.

## 13. Phases and owner checkpoints
### Phase A — the look and the feel
1. **Hero frames** (live scenes, 1920×1080): the whole island by day and by night; the cadet close up on
   the beach by day; the cadet on the moon stones; the lighthouse at dusk; the opening flight; the cut face
   with the sea cave; plus a sheet of the cadet's expressions and poses. At least five critique rounds. Each
   one must be **clearly better than the mock-up**: put them side by side.
   **STOP: checkpoint 1.**
2. **Vertical slice, playable:** the opening flight, crash beach, lagoon, temple and hut with day and
   night, all three ways to play, the first nightfall, saving. Measured fps. A recording of at most 60
   seconds. The question for the owner is **"does it feel good to move and to fly?"**
   **STOP: checkpoint 2.**
### Phase B — the whole story
Every place and find, all characters, the journal and hints, the moon path, the storm flight, the endings,
sound, the solver tests. At least three critique rounds. **STOP: checkpoint 3.**
### Phase C — Night Flight, Hall and polish
Night Flight and its Daily, packages, XP, `demo`, `poster`, docs, the full test suite, the performance
report, three critique rounds, then §14. **STOP and report: checkpoint 4.**

Review images go to `docs/review/<YYYY-MM-DD>-moonstep/`.

## 14. Docs and shipping (last)
- ABOUT, HOW-TO-PLAY (full controls table), ARCHITECTURE (with how to add a place), CHANGES-FROM-ORIGINAL
  (what was kept, what was left out and why, in neutral words), NOTES (verified facts, numbers). Mermaid only.
  ADRs: rendering, appearance versus story time, the parser's role.
- `CREDITS.md`: David Riggle and the people his man page thanks (confirm what the existing battlestar entry
  covers). `LICENSES/`: the BSD notice, if it is not there yet.
- Re-read each shared file just before you touch it and change only your own line: add `moonstep` to the
  catalog (category as `battlestar` has it), a PROGRESS row that names this as the second interpretation of
  battlestar, a `seeAlso` to `battlestar`, then `pnpm run docs:readme`.

## 15. Report at each checkpoint
What you built, the review folder, measured fps per quality level (with the GPU's name), verified facts and
hooks with verdicts, test and simulation numbers, deviations and why, known gaps, kit needs (not made), the
exact start command. **No commits, no pushes.**
