# Prompt 21 — Underfold (inspired by "adventure", Will Crowther and Don Woods 1976–77; BSD C version by Jim Gillogly)

> Read the **Crew and efficiency** section of `CLAUDE.md` and rules 1–3, 5, 7–9 of
> `prompts/wave2-shared.md` first. Overrides: your folder is `games/adventure/`, your port is **5300**
> (`--strictPort`). You make no kit, bridge or Hall changes, except your own catalog line and PROGRESS
> row at the very end (§16). List any kit need in your report.
> **Builder:** use **Claude Fable 5.2, effort high** if the owner has it in Claude Code; otherwise use
> **Claude Opus 5.5, effort xhigh**. The main model keeps all art, puppets, lighting, the room recipes'
> look, the scenery voice and final reviews. Delegate the mechanical work as §13 says.
> **Four owner checkpoints:** hero frames (A1), vertical slice (A2), the whole cave (B), release (C).
> Stop at each one and wait.
> Start only on a clean, committed tree. Do not run alongside a session that changes `pnpm-lock.yaml`.
> `games/adventure/` already holds the approved **style preview** (prompt 21-preview, commit `3e3699f`).
> Grow the game from it: keep the paper toolkit, hinge, page turn, puppets and clock; replace the
> throwaway scaffolding (the preview store, the preview parser, the preview panel, placeholder text).
> Design decided with the owner on 2026-12-07 to 2026-12-09 in Indonesian. The architect's decisions
> are binding unless this prompt says "builder decides".

## 0. Read first
1. `CLAUDE.md`, `AGENTS.md`, `.claude/skills/retro-reborn-builder/SKILL.md` (navigation standard,
   pause and results order), `docs/ARCHITECTURE.md`, the ADRs, `packages/kit/README.md` (rng,
   appearance, results, share, progression, settings and saves, audio), `docs/NOTES-progression.md`,
   `docs/templates/`.
2. `games/adventure/docs/NOTES.md`: everything the preview learned (arch notches, page-turn geometry,
   hatching, slate fill, shader warm-up, the clock). Act on every "Open for the full build" item.
3. The preview's review images: `docs/review/2026-12-07-adventure/`. They are the floor, not the
   ceiling. §6.1 lists what the owner and the architect want fixed.
4. `games/battlestar/` only to see how the collection already keeps upstream text (provenance and
   credits). Its look is **not** a reference. `games/monop/` for three.js and Playwright patterns.
   Copy patterns, never import.
5. Reference (read-only, outside the repo; never copy it wholesale into the repo):
   `E:\Projects\BSDGames\BSDGames-master\adventure\`. **Never open anything else under
   `E:\Projects\BSDGames\`** (CLAUDE.md rule 2). Files: `main.c` (turn loop, verbs), `subr.c`
   (dwarves, pirate, death, closing, hints), `vocab.c`, `io.c` (reads `glorkz`), `init.c`, `setup.c`,
   `save.c`, `crc.c`, `done.c` (score and ranks), `wizard.c` (save latency, wizard word, `ran()`),
   `hdr.h`, `extern.h`, `adventure.6`, and **`glorkz`**: plain text in 12 numbered sections (long and
   short room descriptions, travel table, vocabulary, object descriptions, messages, object locations,
   action defaults, liquid assets, class messages, hints, magic messages). Correction to the
   architect's handover: `glorkz` itself is **not** encrypted. `setup.c` only obfuscates it into
   `data.c` when the C game is built. Parse the plain file.
6. This whole prompt. §16 (shipping) overrides earlier sections where they clash.

**Licence and provenance (rule 1).** The text and logic are BSD-licensed (The Regents of the
University of California, 1991, 1993; original by Crowther and Woods; C by Jim Gillogly). Keep the
original text **word for word** where the game shows it (owner decision), adapt the logic with
attribution, keep the notices in `LICENSES/` (`BSD-3-Clause-UCB.txt` already exists; confirm the
clause count in `setup.c`) and extend the `adventure` row in `CREDITS.md`. Every **new** line (scenery
answers, Storybook hints, UI copy, the easter egg) is ours. Rule 3: "Colossal Cave" (a 2023 commercial
remake carries that title) appears only in `CREDITS.md` and as `originalTitle`.

## 1. The pitch
- **Title:** **Underfold** (owner's choice; web check by the architect found no exact collision). Run
  the name check again on Steam, itch.io, app stores and BoardGameGeek and report it.
- **Tagline:** "A whole cave, folded into a book. Mind the dwarves."
- **Teaser:** "The very first adventure game, rebuilt as a paper pop-up book. Type or tap where to go,
  and watch each room unfold out of the dark by the light of your lamp: treasure, a sleeping dragon,
  or a dwarf with an axe. The 1977 cave of Crowther & Woods, every word of it, folded by hand."
- **Hooks (verified by the architect; re-verify and record each with file and line in NOTES.md):**
  - The lamp lasts **330** turns, but a player who answers "yes" to the opening offer of instructions
    gets **1000** ("better batteries", `init.c` ~298–300). A hidden beginner mode from 1977. Check
    whether those instructions cost points (`hinted[3]`, `done.c` ~100).
  - Spare batteries add 2500 turns (`main.c` ~211).
  - A dwarf's knife hits with chance `95 × (dflag − 2)` in 1000 (`subr.c` ~262): the cave gets more
    dangerous as the game goes on.
  - A restored save file is **deleted** at once (`main.c` ~86): no reloading after a death.
  - `wizard.c` has **no opening hours** in this version. It refuses to resume a save less than 45
    minutes old unless you know the wizard's word (`poof()`), and a comment says the date code
    overflows in 2066.
  - The game offers point-costing hints when you linger (`checkhints()`, `subr.c` ~505).
- Category `stories`, 1 player, 20–60 minute sessions, no daily.

## 2. What the original does (verify every point and record it in NOTES.md)
140 locations (`LOCSIZ` 141), 15 treasures, 350 points, five dwarves and a pirate, the lamp and
batteries, magic words (XYZZY, PLUGH, PLOVER, FEE FIE FOE FOO), two mazes ("all alike" and "all
different" with the vending machine), the bird and the snake, the clam and the oyster, the giant
beanstalk, the troll bridge, the bear, the dragon, the volcano view, the closing of the cave and the
endgame repository. Two-word parser; record how many letters of a word count. Reincarnation offers
(count `maxdie`), −10 points per death. Ranks from the class messages. Hints with point costs.
Confirm or correct every number above.

## 3. Game design (decided with the owner)
### 3.1 Modes (chosen on the title screen and in Settings; fixed for a journey)
| | **Storybook** (default for new players) | **Classic** |
|---|---|---|
| Rules | the original, with the changes in this column | the original, exactly |
| Lamp | 1000 turns (the original's own "better batteries" rule) | 330, or 1000 with the instructions as the original does |
| Dwarves | knives hit about half as often (record the constant) | original chance |
| Pirate | steals, as the original | steals |
| Death | unlimited reincarnation, −10 each | original count, then results |
| Hints | free three-step ladder (§3.4) | original offers with original costs |
| Saving | autosave plus **3 named slots** | autosave only: one continuous journey |
| Records | own table | own table |

### 3.2 Death
No "GAME OVER" screen. The book turns to a **paper page**: an orange paper smoke cloud billows, then
the original reincarnation offer appears in the original words. On yes the player wakes at the brick
building, and carried things lie where they died (as the original). A dwarf's hit is a short screen
shake and a brief red vignette, never blood. After the last allowed death in Classic, the results card.

### 3.3 Saving
Autosave after every turn (kit saves, local only, versioned format with a migration test). Storybook
adds three named slots. Settings has "Forget my data". **Easter egg (never blocks):** reopening a
journey within 45 minutes shows one small italic line in our words, for example "Back so soon? In 1977
you'd have had to wait 45 minutes, or know the wizard's word." Typing the wizard's word gets one secret
reply in our words. Play continues at once.

### 3.4 Hints
- **Classic:** the original `checkhints()` behaviour, text and costs.
- **Storybook:** at the same stuck points (and on demand via a small lamp-shaped hint button), a
  ladder: **nudge**, **clue**, **answer**, written by us, never spoiling more than the step asked for.
  Free; the count appears on the results card without judgement.

### 3.5 Parser and input (three ways in, one command)
1. **Typing** with autocomplete from the known vocabulary (`ta` → `take`, `take a` → `take axe`).
2. **Word chips** under the command line: common verbs (take, drop, open, close, light, extinguish,
   look, inventory, wave, throw, feed, fill, pour, eat, drink, score) and the objects **visible** in the
   room. Click `take` then `axe` and the command types itself (the Control Room 1986 on-ramp).
3. **Click the scene:** clicking a visible object or creature opens a small paper tag with its
   sensible verbs; clicking scenery runs `examine <it>`; clicking a dark opening walks that way.
- **The surprise is sacred:** no preview of the next room; chips and tags show only what the player has
  seen; magic words (XYZZY, PLUGH, PLOVER, FEE FIE FOE FOO, the wizard's word) are **never** chips or
  autocomplete suggestions until the player has used them once.
- **Smarter, offline parser** (no cloud AI ever): accepts natural phrases (`pick up the shiny axe`,
  `go into the building`), articles, adjectives, abbreviations (`n`, `ne`, `u`, `x`, `i`, `g`),
  synonyms; tells "I don't know that word" apart from "I see no such thing here"; offers "Did you mean
  *lantern*?" by edit distance. It reduces everything to the original verb and object, then hands it to
  the engine.

### 3.6 Scenery that answers (owner requirement: "the game must look smart")
Everything the picture shows or the room text mentions (rocks, stalactites, the stream, walls,
ceiling, trees, the building, writing on walls, mist, water) is a **scenery entry** in that room's
recipe: name, synonyms, and an answer for each common verb (take, examine, open, climb, break, eat,
drink, push, listen, smell, enter). Answers are specific, short, dry and funny in the original's spirit,
in **our own words**, and **state-aware** (dark room, lamp low, a creature present). Examples:
- `take rock` (dwarf room): "The boulder is twice your size and has been here since before the
  dwarves. It stays."
- `take stalactite`: "You reach up. It's well out of reach, and you'd rather it stayed up there anyway."
- Where the original already handles a word (for example drinking at the stream), the original wins.
Scenery answers never spoil a puzzle. **Coverage test:** every noun in every room's long and short text
resolves to an object, a scenery entry or an explicit ignore-list entry with a reason. Shared scenery
types (rock, dripstone, water, mud, wall) have 3–5 deterministic variants per verb; signature rooms get
their own lines.

### 3.7 The map
A **pencil-sketch page in the book** (key `M`) that draws each room the first time it is visited, with
paper-tab labels; unvisited rooms do not exist on it. Layout per region is stored in data (builder
lays it out, then tidies by hand). **Mazes are not auto-mapped:** each maze room appears as a blank,
foggy card the player can label and pin notes on, as players did on paper in 1977.

### 3.8 Gamification (rule 11, honest progression)
- XP via `reportResult` from the game score; small clamped events for treasures brought home.
- **12 packages** (owner-approved): core **First Light** (enter the cave with the lamp lit), **Magic
  Word** (first XYZZY), **Birdcatcher**, **Snake Charmer** (drive the snake off), **Home Delivery**
  (first treasure home), **Turned the Tables** (survive the first dwarf and throw its axe back); extra
  **Troll Toll** (cross the troll bridge), **Bare Hands** (beat the dragon), **Bear Friend** (tame the
  bear), **Twisty Escape** (leave the "all alike" maze); rare **Full Hoard** (all 15 treasures home),
  **The Repository** (finish the endgame).
- **No weekly expedition and no daily** (owner decision): a story to enjoy slowly.
- **Results card:** score out of 350 with the **original rank title**, mode, treasures (paper icons,
  x/15), deaths, hints used, turns, lamp left, packages earned. A share line is optional; no
  loss-framed streaks, no guilt copy.

## 4. Interaction
Mouse, keyboard and touch all complete. Enter submits; Up/Down walk command history; Tab accepts
autocomplete; `M` map, `B` bag, `H` hint (Storybook), `Esc` pause. Any key or click skips a room's
unfolding to its finished state. Illegal or unknown input is a one-line answer in the text page, never
a modal.

## 5. Screens
1. **Title:** the closed *Underfold* book on a desk; it opens. Continue, New journey (Storybook or
   Classic), Slots (Storybook), Settings, "← Back to the Hall".
2. **Onboarding** (Storybook, under 90 s, skippable): typing, chips, clicking the scene, the bag.
3. **The book:** stage left, text page right at 1920×1080 (stage on top on narrow screens). The text
   page holds the room heading, drop cap, original text, the command line, chips; a small top strip
   shows score, turns and a paper lamp gauge.
4. **Bag** (paper pouch drawer), **Map** page, **Hint** ladder.
5. **Death page** (§3.2). **Cave closing** and the **Repository** (§6.4).
6. **Results card**, then Game menu / Back to the Hall in the standard order.
7. **Settings** (§7), **Pause** in the standard order.

## 6. Art direction — "Paper Lantern" (approved in the preview)
The whole game is a **pop-up book made of paper, drawn in code with three.js** (zero raster, rule 4;
procedural paper textures painted on canvases at start-up as the preview does).

**Every move:** the camera slides over a **blank sheet** in the direction of travel (west = pan left,
east = pan right, north = dolly forward, south = back, NE etc. diagonal; down = the page turns down into
a darker page; up = the reverse; magic words = a fast riffle of pages in a puff of paper). Then the room
folds up: ground, walls and arches, scenery, objects, and **creatures last**, each in step with its line
of text. In the cave the room unfolds **in the dark** and the lamp lights it; the beam narrows and
flickers as the battery runs low. Whole move 1.2–1.6 s, skippable.

### 6.1 Keep, and fix (owner and architect review of the preview)
Keep: the road scene's craft, the dwarf's detail, the hinge motion, take/drop, the page turn, fps.
Fix, and prove each fix at the A1 hero frames:
1. **Openings show what is behind them.** The brick house's open door showed grass. Every open door,
   window, hole or passage shows a sensible interior or depth; no one-wall facades. The well house has
   a real interior: floor, inner walls, the spring, a shelf with keys, lamp, food and bottle.
2. **The stream must read as water, the path as a footpath.** The owner read the stream as an asphalt
   road with a centre line. Water gets ripples, rocky banks and irregular glints, never a dashed line;
   the path is trodden earth with grass edges and footprints.
3. **Stalactites are anchored and proportional.** One floated outside the arch. Every hanging piece
   attaches to a visible ceiling or arch (automated test: its root lies on a ceiling piece), sizes
   scale with the room and with the dwarf's height as the unit.
4. **The cave fills the frame.** The nearest rock layer covers every screen edge, so a room never
   reads as a cave mouth seen from outside.
5. **Light-mode caves show paper:** visible cut edges, folds, thickness and layer offsets on arches,
   not flat cardboard silhouettes.
6. **Dark-mode caves are not pure black:** a warm pool of lamplight on textured paper, falling off into
   deep but readable colour.
7. **Giant rooms feel giant:** far arches visible in receding layers, the camera tilts up, scale cues
   (a tiny dwarf, a far stalactite).
8. **The page turn into the cave** shows textured dark cave paper, not a flat grey slab.
9. **Blank page from Windows:** the owner opened `localhost:5300` in Windows Chrome while the dev
   server ran in WSL and saw an empty page. Find out why, fix it, and show a friendly message instead
   of a blank page if WebGL is unavailable.

### 6.2 Rooms: parts kit + recipes + signature rooms (owner-approved)
- **Paper parts kit:** arches, dripstones, boulders, rubble, water (streams, pools, falls), crystal,
  mud, rock steps, ladders of rock, bridges, chasms, pits, grates, writing on walls, mist sheets, plus
  above-ground trees, hills, road, building. Each drawn with full care (CLAUDE.md "Visual quality").
- **One recipe per room** (typed data): region, shape and size, features taken from its original
  text, scenery entries (§3.6), object drop spots, openings for the exits its text mentions, camera,
  light. Code assembles the room on entry. The "all alike" maze deliberately shares one recipe.
  Recipe drafts come from cheaper agents (§13); the main model reviews every region in pictures.
- **About 16 region palettes** (builder confirms from the data): above ground; the upper cave (cobble
  crawl, debris room, bird chamber); Hall of Mists and the fissure; Hall of the Mountain King and side
  chambers; the low passages (Y2, jumble); the window on the pit and dusty rock rooms; maze "all
  alike"; maze "all different"; Plover and the dark room; two-pit and Swiss cheese; the giant room and
  waterfall; Bedquilt, soft room, shell room; the secret canyons and dragon; the troll bridge and far
  side; the volcano and boulders; the repository.
- **About 25 signature rooms built by hand:** end of road and the well house interior, the grate,
  debris room, bird chamber, Hall of Mists, the fissure and crystal bridge, Hall of the Mountain King,
  Y2, Plover room, dark room, giant room, waterfall cavern, shell room, oriental room, soft room, Swiss
  cheese room, Witt's End, mirror canyon, the dragon's canyon, both ends of the troll bridge, the
  barren room, the breath-taking view, the chamber of boulders, the vending machine dead end, both ends
  of the repository. Adjust against the data and say what changed.

### 6.3 Creatures and objects (paper puppets with real detail and hinged parts)
Five dwarves (one model, small variations), the pirate and his chest, the bird, the snake (keep the
sliceform; instance it), the dragon on its rug, the troll, the bear and its chain, the clam and the
oyster, the beanstalk, the vending machine, plus every carryable object and all 15 treasures as paper
cutouts with drop spots. Taking folds the object flat into the bag; dropping folds it up on the current
room's floor. A dwarf killed by a thrown axe vanishes in a puff of black paper confetti (the original's
"greasy black smoke"), never a body.

### 6.4 Signature moments (builders under-deliver on spectacle unless told)
1. **First light:** the first dark room after the grate, lamp on, the room unfolding in the beam.
2. **The dwarf's axe** (as in the preview, choreography kept).
3. **The beanstalk:** watered, it grows in folded paper stages up through the page edge.
4. **The troll bridge:** the troll pops up demanding treasure; later the bear sends it fleeing; the
   bridge's collapse (original death) as paper planks tumbling into the chasm.
5. **Bare hands:** the dragon's defeat as the paper dragon folding flat onto its rug.
6. **The pirate:** rustling footsteps, then a grinning pop-up who snatches treasure off the page.
7. **Cave closing:** the lamp and the whole book dim, a voice line from the original, and the pages
   riffle to the **Repository**: a gallery room built from props of the whole book.
8. **XYZZY/PLUGH:** a fast riffle of pages and a puff of paper back to the building.

### 6.5 Light and dark (rule 10, both designed)
Light: the book on a sunlit desk; above ground cream, sage and brick red; caves mid-tone slate and umber
under a warm lamp with the cool slate fill the preview found. Dark: the same book at night by
lamplight; dusk blues and a paper moon outside; charcoal caves with a warm pool of lamplight. Never
invert one into the other.

### 6.6 Rendering
Keep the preview's approach (ExtrudeGeometry card with a lighter core material, procedural grain,
hinge, the book clock, shader warm-up). Builder writes the rendering ADR, including room assembly from
recipes and how pieces are pooled and disposed between rooms. Target 60 fps at 1920×1080 on the owner's
laptop GPU (Intel UHD, measured through Windows Chrome as the preview did).

### 6.7 Sound (synthesised with WebAudio; quiet by default; no samples)
Region cave ambience (drips, wind, echo that widens in big halls, rushing water near rivers); paper
sounds (folding as a room rises, page turns, a rustle into the bag); cues: a stuttering lamp hum when
low, quick small footsteps before a dwarf, a glint chime when a treasure is lit, the bird singing in the
cage.

### 6.8 Reduced motion
A 200 ms crossfade for moves; pieces appear standing; no camera shake (a short colour pulse instead);
the unfolding speed setting goes to "off".

## 7. Settings
Mode (for a new journey), appearance (follow the Hall, light, dark), unfolding speed (full, quick, off),
reduced motion, text size, autocomplete on/off, word chips on/off, sound sliders, "Forget my data".

## 8. Controls table
Builder writes it in HOW-TO-PLAY: mouse, touch and keyboard (§4), plus the two-word classic style.

## 9. Content and tone
All ages (rule 11). The original text stays as written (owner decision; battlestar is the precedent);
no "mature" label. Pictures never show blood or bodies (§3.2, §6.3). Our new lines are dry and warm,
never cruel.

## 10. Engineering and tests
- **Build-time extractor** reads `glorkz` from the read-only path and writes typed data modules into
  `games/adventure/src/data/` (committed; BSD notice at the top of each generated file). Test: section
  counts match the source (all 140 long descriptions, every travel row, vocabulary entry, object,
  message, class rank and hint), and every travel destination resolves.
- **Pure engine** in TypeScript strict, no DOM: a faithful port of the turn loop and rules of `main.c`,
  `subr.c`, `vocab.c` and `done.c` (dwarves, pirate, lamp, closing, scoring). Rule constants for the two
  modes live in one table. The renderer reads state and never decides rules.
- **RNG:** the engine takes an injected random source. Normal play uses the kit's seeded RNG.
- **Differential test against the original (the proof of faithfulness):** in a scratch folder
  **outside the repo** (for example `~/scratch/adventure-ref`), compile the original C, patched only to
  log every `ran()` result, skip the wizard and time checks and read commands from a file. Run fixed
  command scripts: (1) a full 350-point game to the end of the endgame; (2) deaths and reincarnations;
  (3) the lamp running out; (4) dwarf and pirate encounters; (5) hints. Our Classic engine, fed the
  same `ran()` stream and the same commands, must print **identical** text. Store the scripts, the
  random streams and the expected transcripts as test fixtures (they contain only BSD text; add the
  notice). Never commit the patched C or binaries.
- **Replay test:** the 350-point script also runs through the full UI command path (parser, not just
  engine) and reaches the same final state hash.
- **Storybook tests:** lamp 1000, dwarf chance constant, unlimited reincarnation, hint ladder, slots.
- **Parser tests:** natural phrases, synonyms, did-you-mean, unknown-word vs not-here, magic words
  never suggested before first use.
- **Scenery coverage test** (§3.6) and **anchoring test** (§6.1.3).
- **Content checks:** provenance scan proves every **new** line is ours (no other original strings
  outside the extracted data), trademark and deny-list guards green.
- **Performance check:** a scripted walk through one room per region logs fps.
- **Playwright** (game-scoped config, one pass): a Storybook start with onboarding, typing and chips and
  scene clicks through the grate to the bird and the snake; a keyboard-only stretch; a death and
  reincarnation; the map with a labelled maze card; save, reload, continue; a Classic start that
  answers the instructions question; results card; both exits (Game menu, Back to the Hall).

## 11. Documentation (Mermaid only)
ABOUT (brochure), HOW-TO-PLAY (manual with the controls table), ARCHITECTURE (extractor, engine,
parser and scenery layer, recipes and room assembly, parts kit, puppets, where sounds live, how to add
a room recipe), CHANGES-FROM-ORIGINAL (every change with its reason: modes, chips, scenery, map,
hints, saves, easter egg), NOTES (verified facts with file and line, differential test results, fps,
the Storybook constants). ADRs: rendering and room assembly; engine port and differential testing; save
format. `LICENSES/` and `CREDITS.md` per §0.

## 12. Audience
Gen-Z and Gen-Alpha first: Storybook and chips are the default; Classic is the honest option for
purists, never the default look (there is no green terminal anywhere).

## 13. Crew split (CLAUDE.md "Crew and efficiency")
The main model directs and keeps every design and art decision: the parts kit, signature rooms,
puppets, lighting, motion, UI look, the scenery voice (it edits every line once) and the critique
rounds. Delegate the rest to the cheapest agent that does it well.

**Agents on the owner's Ubuntu** (headless from Bash): `agy -p "…"` (Gemini Flash for logic and tests;
Argon only for genuinely hard problems); `codex exec "…"`; `~/.opencode/bin/opencode run -m <model> "…"`
(DeepSeek v4 Pro for harder logic, v4.1 Flash for bulk; `opencode models` lists ids); Kimi at
`~/.kimi-code/bin/kimi -p "…" --auto` (stdout only; save its text yourself). Also Haiku and Sonnet
subagents.

| Work | Who |
|---|---|
| `glorkz` extractor, data modules, count tests | Sonnet subagent or `agy -p` (Flash) |
| Engine port, Storybook constants | Sonnet or `codex exec`; the main model reviews |
| Scratch C build, `ran()` logging, transcripts, differential test harness | OpenCode DeepSeek Pro or Sonnet |
| Parser (phrases, synonyms, did-you-mean), autocomplete, chips logic | Sonnet or `agy -p` (Flash) |
| Room recipe drafts from the original text (region, features, scenery list, drop spots, exits) | Haiku or DeepSeek Flash; the main model reviews per region in pictures |
| Scenery answers and Storybook hint ladders (our words) | Haiku or Kimi (stdout) drafts; the main model edits once |
| Map layout data | Haiku drafts; the main model tidies |
| Playwright config, capture scripts, docs drafts, TOKEN-LOG rows | Haiku subagent |
| Parts kit, signature rooms, puppets, lighting, motion, UI look, critique | **main model only** |

Do not re-check work another agent already verified. At most **8 worker threads and one heavy job**
(build, e2e, render, C runs) at a time. Test only what changed; run the full suite once at the end of
each phase. One `docs/TOKEN-LOG.md` row per phase, per agent.

## 14. Phases and owner checkpoints
### Phase A1 — hero frames (checkpoint 1)
Live scenes, not mockups, 1920×1080, light and dark: (1) end of the road with the door open onto the
well-house interior, the stream and the footpath fixed; (2) the Hall of Mists in the lamp's beam with
the fissure; (3) the Hall of the Mountain King, giant, with the snake; (4) the troll bridge with the
troll. Plus a **puppet line-up** (dwarf, pirate, bird, snake, dragon, troll, bear) and a sheet of the
15 treasures. Prove every §6.1 fix. Critique for **at least 5 rounds**, compare honestly with the
preview images, save to `docs/review/<YYYY-MM-DD>-adventure/`. **STOP and wait for the owner.**

### Phase A2 — engine and vertical slice (checkpoint 2)
Extractor and data, the engine, the differential tests green, the parser and chips, the scenery
layer. **Vertical slice** at final quality: above ground through the grate to the Hall of the Mountain
King (about 20 rooms) with both modes, onboarding, a dwarf encounter, the bird and the snake, the bag,
the map, saving, a death page, hints. Six review images plus one recording (`.webm`, at most 60 s,
light). **STOP and wait for the owner.**

### Phase B — the whole cave (checkpoint 3)
All 140 rooms (recipes plus signature rooms), all creatures, objects and treasures, every signature
moment, the closing and the Repository, sound, settings, the Storybook hint ladders, the coverage and
anchoring tests. Review images: one room per region in light and dark plus each signature moment.
Critique for at least 3 rounds. **STOP and wait for the owner.**

### Phase C — Hall and release (checkpoint 4)
Packages and XP, the results card, `demo(seed)` (the book riffling through a few rooms with the lamp
reveal for the Hall's attract mode) and `poster(...)`, Hall integration (§16), all docs, the full test
suite once, the fps report, a final critique for 3 rounds. Review images: title, onboarding, results,
pause menu. **STOP and report.**

## 15. Parallel session rules
Your folder only. Port 5300 with a game-scoped Playwright config. No repo-wide e2e or screenshot runs,
never stop processes you did not start, format only your files, and ask the owner before adding any
dependency beyond three.js and its examples. The scratch C build lives outside the repo. No commits and
no pushes (rule 8).

## 16. Shipping (end of Phase C; shared lines, last)
1. Re-read each shared file just before you change it, and change only your own line.
2. Catalog: replace the placeholder `apps/hall/src/catalog/placeholders/adventure.json` with the native
   manifest: `title: "Underfold"`, `category: "stories"`, `daily: false`; `inspiredBy: { program:
   "adventure", originalTitle: "Colossal Cave Adventure", uiTitle: "the Crowther & Woods cave
   adventure", year: 1991 }` (the BSD manual year, matching `CREDITS.md`; mention 1976–77 in ABOUT);
   the emblem as SVG path data (an open pop-up book with a cave arch and a small lamp); your own tagline,
   teaser, man-page lines and how-to-play lines.
3. `docs/PROGRESS.md`: your row (`adventure | Underfold | native | shipped | …`).
4. Run `pnpm run docs:readme`.

## 17. Report at each checkpoint
- Checkpoint 1: what you built, the review folder, how each §6.1 fix was proved, fps measured, open
  questions for the owner.
- Checkpoint 2: the above, plus verified facts and hooks with file and line, differential test results,
  the Storybook constants.
- Checkpoint 3: the above, plus room and region counts, signature rooms added or dropped, coverage test
  numbers.
- Checkpoint 4: everything above, plus known gaps, kit needs (not made), the exact start command, the
  name-check result and the TOKEN-LOG rows.

No commits, no pushes.
