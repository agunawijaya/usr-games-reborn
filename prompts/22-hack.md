# Prompt 22 — Deepwick (inspired by "hack", Jay Fenlason 1982 and Andries Brouwer, CWI Amsterdam 1985)

> Read the **Crew and efficiency** section of `CLAUDE.md` and rules 1–3, 5, 7–9 of
> `prompts/wave2-shared.md` first. Overrides: your folder is `games/hack/`, your port is **5301**
> (`--strictPort`). You make no kit, bridge or Hall changes, except your own catalog line at the very
> end and the one shared line in §16. List any kit need in your report.
> **Builder:** use **Claude Fable 5.2, effort high** if the owner has it in Claude Code; otherwise use
> **Claude Opus 5.5, effort xhigh**. The main model keeps all art, lighting, characters, monsters and
> final reviews. Delegate the mechanical work as §13 says.
> **Three phases, three owner checkpoints:** Phase A ends with hero frames and a vertical slice,
> Phase B with the full game look and content, and Phase C with release. Stop at each one and wait.
> Start only on a clean, committed tree. Do not run alongside a session that changes `pnpm-lock.yaml`
> (21-preview, 23-preview).
> Design decided with the owner on 2026-12-07 in Indonesian. The architect's decisions are binding
> unless this prompt says "builder decides".

## 0. Read first
1. `CLAUDE.md`, `AGENTS.md`, `.claude/skills/retro-reborn-builder/SKILL.md`, `docs/ARCHITECTURE.md`,
   the ADRs, `packages/kit/README.md` (rng, daily, appearance, results, share),
   `docs/NOTES-progression.md`, `docs/templates/`.
2. `games/monop/`, only for how it sets up three.js `0.169.0`, Vite, Playwright and the kit's light and
   dark appearance. Copy patterns and never import from it. Look at one shipped game with a Daily
   (`games/snake/` or `games/worm/`) for daily numbering and share.
3. Reference (read-only, outside the repo; never copy it into the repo):
   `E:\Projects\BSDGames\BSDGames-master\hack\`. **Never open anything else under `E:\Projects\BSDGames\`**
   (CLAUDE.md rule 2). About 93 files and 22 k lines of C. The parts that matter:
   - level generation: `hack.mklev.c`, `hack.mkmaze.c`, `hack.mkshop.c`, `hack.vault.c`;
   - monsters: `hack.monst.c` (the table), `hack.mon.c`, `hack.makemon.c`, `hack.mhitu.c`,
     `hack.dog.c`, `hack.worm.c`, `hack.shk.c`, `hack.steal.c`, `hack.wizard.c`;
   - items: `def.objects.h`, `hack.o_init.c` (random appearances per game), `hack.mkobj.c`,
     `hack.potion.c`, `hack.read.c`, `hack.zap.c`, `hack.wield.c`, `hack.do_wear.c`, `hack.eat.c`,
     `hack.apply.c`, `hack.engrave.c`;
   - hero: `hack.u_init.c`, `hack.fight.c`, `hack.timeout.c`, `hack.trap.c`, `hack.search.c`;
   - the end: `hack.end.c`, `hack.rip.c`, `hack.bones.c`.

   Describe behaviour in your own words. **Never reuse** the text of `rumors` (505 lines), `data`,
   `help` or `hh`, or any message string. We write all our own lines.
4. The **owner's style preview** (a concept only, not a quality bar):
   `https://claude.ai/artifact/DFpqUqUnFVFH9pSbruZPZm`. A copy may sit in the project files as
   `basement-prototipe.html`. It shows the mood that was approved: an old basement, damp brick,
   cracked concrete, rusty pipes, cobwebs, dust, junk, and light only within the lantern's reach. **The
   owner said plainly that the final game must look much better than this preview.** Treat it as the
   floor, never the ceiling.
5. This whole prompt. §16 (shipping) overrides earlier sections where they clash.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md with file and line):**
  - Jay Fenlason wrote Hack as "my first semester programming project". The original READ_ME ends
    its setup list with "fix the bugs I undoubtedly left in it" (spelled "undobtedly" in the
    file). Andries Brouwer then rebuilt it at CWI Amsterdam.
  - `MAXLEVEL` is **40** (`hack.h`). Deep down waits the "wizard of Yendor" (`hack.monst.c`) with the
    "amulet of Yendor" (`def.objects.h`). You must carry it back up and out.
  - Every game shuffles what potions, scrolls, wands and rings *look like* (`hack.o_init.c`), so
    knowledge never carries over. Identification is the heart of the game.
  - Writing a certain word in the dust scares monsters (`hack.mon.c`, around line 289). That word is
    from Tolkien, so we use **our own ward word** (builder proposes; architect suggests "LUMEN").
- **Title:** **Deepwick**, owner-approved 2026-12-07. A quick web check found no game with that name.
  Run the full name check (app stores, Steam, itch.io, board games) and report the result.
- **Tagline:** "One lantern. Forty floors down. Bring it back alive."
- **Teaser:** "Under the old house there is a cellar, and under the cellar there is more. Light your
  lantern, call your dog, and go down where the bulbs stopped working years ago. Every bottle is a
  mystery, every shadow might move, and if you fall, you stay fallen. Reborn from the 1982 dungeon
  that started it all."
- Audience: **pre-teens, about 10–13** (owner override, §12). 1 player. Expedition runs take 30–45
  minutes; Classic runs take hours across sessions. Daily: yes.

## 2. What the original does (verify every point and record it in NOTES.md)
- Turn-based: nothing moves until the hero acts. Speed lets fast monsters act twice.
- Levels are rooms joined by corridors, with mazes deeper down, plus shops, vaults, traps, hidden
  doors and corridors found by searching.
- Six roles in `hack.u_init.c`: Tourist, Speleologist, Fighter, Knight, Cave-man/Cave-woman, Wizard,
  each with a starting kit. Verify every kit item.
- The pet is a "little dog" (`hack.dog.c`). It follows, fights, eats and can steal from shops. Record
  exactly how its loyalty works (tameness, food).
- Hunger clock, eating, corpses, rotting.
- Unknown items: random appearances, `call`/`#name` to label them.
- Shopkeepers: prices, paying, theft and the angry shopkeeper.
- Bones: a dead player's level can return in a later game with their ghost and belongings.
- Death: the tombstone (`hack.rip.c`), the score list, permadeath (the save is deleted).
- Monsters' memory of the hero: record what the original does, then apply the crew rule (§3.6).
- Suspected quirks to confirm: the camera blinding monsters (`hack.apply.c` `use_camera`), the ice box,
  the long worm's segments, the nurse's healing condition, the leprechaun's gold theft, the nymph's
  theft and teleport.

## 3. Game design (decided with the owner)
### 3.1 Modes
| Mode | What it is |
|---|---|
| **Expedition** (main, default) | 12 floors, about 30–45 minutes. Find the Amulet on floor 12 and climb back out. Tuned by simulation (§10). |
| **Daily Dungeon** | Expedition with the day's seed from the kit; the same dungeon for everyone. Share text below. |
| **Classic** | 40 floors, as in the original, saved between sessions. |
| **Relaxed** (a setting for Expedition and Classic) | A checkpoint every 5 floors. Runs in Relaxed are marked as such and never count for the Daily. |

Share example: `Deepwick #42 · floor 9/12 · 🕯️🕯️🕯️🌑 · 1 ghost met · fell to a tunnel hound`.
Builder decides the exact format with the kit's share helper.

### 3.2 Permadeath and the Explorer's Journal
- Death ends the run, and the save is deleted (except under Relaxed checkpoints).
- The **Explorer's Journal** carries over between runs. It is a **record only and gives no power**. It
  has these sections:
  - Bestiary: every monster met, shown as a 3D turntable of its model, with our own short note and how
    many times you met it, beat it or fell to it.
  - Discoveries: every item type identified, with the player's own labels.
  - Tombstones: past runs as result cards.
  - Ghosts: the bones levels you have met.

### 3.3 Characters
- All six roles, renamed and with distinct silhouettes. Names are in English UI copy; the builder
  finalises them with the architect's suggestions:
  - Tourist: camera flash blinds monsters, a signature for horror.
  - Caver (Speleologist): digs with a pick-axe and carries an ice box.
  - Brawler (Fighter).
  - Knight.
  - Hunter (Cave-man/woman, bow and arrows).
  - Mage (Wizard: random wands, rings, potions and scrolls).
- **Every role can choose its look:** body type, skin tone, hair, and coat colour from a curated
  palette. The original only let the cave dweller choose.
- **Pet:** a dog by default, a cat as an option. The player names it at the start (default "Kopi").
  The pet is loyal and remembers the hero. It follows, fights, can fetch, and can be lost.

### 3.4 Identification UX
- Unknown items keep their random appearance per run, for example "smoky bottle", "scroll labelled
  VORN KEL", "bone wand", "glass ring". The appearance lists are **ours**, not the original's.
- The player can write a label on any unknown type ("maybe healing?"). Labels show in the bag and
  the Journal.
- First identification of each item type gets a small, satisfying reveal moment.

### 3.5 Shops
Shops and gold stay; gold is in-game only. Prices, haggling-free paying and selling work as in the
original. Stealing is possible, and the shopkeeper becomes hostile and gives chase. The pet can steal
too.

### 3.6 Monsters: names, memory, tone
- Use every monster in `hack.monst.c` (56 in the table, plus the little dog and the shopkeeper's
  special cases). Extract them at build time (§10).
- **Rename** these, at minimum: owlbear, umber hulk, rust monster, gelatinous cube and xorn (tabletop
  RPG flavour), and anything else that is a trademark or clearly from a later work. "Nymph" becomes a
  **thief fairy**. "Nurse" becomes a **healing fairy** with the same mechanic: she heals you while your
  weapon is put away. The "wumpus" may keep its name as a nod to `wump` in this collection (BSD, ours to
  reference).
- Record every rename in CHANGES-FROM-ORIGINAL with the reason.
- **Crew rule, limited memory:** a monster that loses sight of the hero keeps chasing the last seen
  spot, then forgets after a number of turns. Smart monsters forget after about 20 turns, animals about
  10, mindless ones about 3. Builder decides the exact values per monster in NOTES and tests them. The
  pet remembers the hero indefinitely.
- Edible remains are called **"remains"** in the UI, never "corpse". No gore on them (§12).

### 3.7 Resources
- **Hunger** as in the original.
- **Lantern oil (new, owner-approved):** the lantern burns oil. As the oil runs low, the light radius
  shrinks smoothly from full to a small circle. Oil flasks are common enough that this adds tension
  without frustration. Target: a careful player refills about once every 1.5 floors in Expedition; tune
  by simulation. Hunger and oil show as two meters.

### 3.8 Bones (ghosts)
Keep bones, **locally only**: your own past deaths, stored on the device. Your ghost haunts the room
where you fell, and your old belongings lie there, some of them cursed.

### 3.9 Gamification (CLAUDE.md rule 11, honest progression)
- XP via `reportResult` per the progression rules, from depth reached, score and identifications.
- About 12 badges: first-steps (reach floor 2), deep-5, deep-10, the-twelfth (finish Expedition),
  abyss-40, every item class identified once (potion, scroll, wand, ring, armour, weapon: one badge
  per class or a combined set; builder decides), best-friend (bring the pet home alive), the-amulet,
  out-alive (escape with it), ghost-hunter (beat your own ghost), lights-out (finish a floor with the
  lantern empty), daily-regular.
- The Daily connects to the Hall's weekly cron jobs, for example "Reach floor 8 in a Daily".

### 3.10 Writing
- All lines are our own: ~150 new fortune-cookie lines for the original's fortune cookies (spooky,
  witty, never cruel), monster notes, item appearances, shopkeeper names and level-feeling messages.
- Death line format: "Raka fell on floor 7 to a tunnel hound." The tombstone is a designed results
  card.

## 4. Interaction (all three at once)
- **Click or tap a tile** to auto-walk there by the shortest known path. Auto-walk stops when a monster
  comes into view, something is underfoot, or HP drops.
- **Keyboard:** arrows and the original `h j k l y u b n` letters for 8 directions, plus the
  original's command letters wherever they make sense (`,` pick up, `q` quaff, `r` read, `w` wield,
  `W` wear, `e` eat, `s` search, `E` engrave, `>`/`<` stairs, `i` bag). Show a controls table in
  HOW-TO-PLAY.
- **Context action bar:** buttons that change with what is possible here (Pick up, Drink, Read, Eat,
  Attack, Search, Go down). Nobody has to learn 40 letters.
- Hover or long-press on anything shows a short label ("smoky bottle", "tunnel hound, wounded").
- Combat feedback lands within one frame: hit flash, number pop, a small camera nudge on big hits.
- Illegal action: a gentle shake and one line of reason, never a modal.
- Camera: follows the hero; scroll zooms between two set distances; `Q`/`E` rotate in 90° steps
  (builder decides if rotation helps readability; drop it if not).

## 5. Screens
1. **Title:** a slow camera drift down a cellar stair toward a lantern, with "Deepwick", Continue, New
   run, Daily Dungeon, Journal, Settings, and "← Back to the Hall" (navigation standard).
2. **New run:** mode (Expedition, Daily, Classic), Relaxed toggle, role picker with a live 3D model of
   each role, look customiser, pet choice and name. The tutorial offer appears on the first run.
3. **Tutorial** (under 90 s, skippable): walk, open a door, pick up a bottle, label it, meet a rat,
   go down the stairs.
4. **Play:** the 3D floor, message line, HUD (portrait, HP, hunger, oil, depth, bag slots, action bar),
   and a minimap that shows only remembered tiles.
5. **Bag and item detail:** labels, use, drop, compare.
6. **Journal:** Bestiary (3D turntables), Discoveries, Tombstones, Ghosts.
7. **Pause menu** (navigation standard order): Resume, Settings, How to play, Game menu, Back to the
   Hall.
8. **Results / tombstone:** a designed card with the hero, death line, depth, turns, score, badges
   earned and the Daily share.
9. **Settings** (§7).

## 6. Art direction — "Lantern Cellar"
**The owner's first concern is how good this game looks.** This section is the bar.

### 6.1 Look and mood
- A dark, beautiful 3D basement dungeon seen from a tilted camera above. Real-time **lantern light is
  the only reliable light**. Everything beyond its reach falls into darkness.
- Tiles you have seen but no longer light up stay as a **memory layer**: desaturated, cool and dim,
  without monsters. Unseen tiles are black.
- Light pools from other sources (a broken bulb flickering, a glowing fungus, a potion's glow, a fire,
  a high grate letting in daylight) make each floor feel different and help navigation.

### 6.2 Depth biomes (each a distinct material and prop set)
| Floors (Expedition) | Biome | Materials and props |
|---|---|---|
| 1–3 | **Old cellar** | Damp brick with moss at the base, cracked concrete with stains and puddles, rusty pipes, cobwebs, junk (boxes, mattress, broken chair, paint cans, bottles, bicycle wheel, shelves of jars), a broken bulb. |
| 4–6 | **Boiler works** | Riveted iron, a cold boiler, valves, gauges, coal heaps, catwalk grates over darkness, steam leaks. |
| 7–9 | **Old catacomb** | Carved stone niches (empty or with sealed urns; no skeletons in pieces), worn mosaics, roots through the ceiling, candles long dead. |
| 10–12 | **Deep hollows** | Natural cave, wet stalagmites, glowing fungus and crystals, an underground stream, and the Wizard's sanctum on 12 with an otherworldly light. |

Classic spreads the four biomes over 40 floors, with variations in colour, decay and props, so floor
33 does not look like floor 3.

### 6.3 Characters and monsters
- **Characters and monsters are the weakest part of the preview.** Make them the strongest part of
  the game. Stylised, not realistic, but crafted: clear silhouettes at gameplay distance, readable
  faces, real materials, and secondary motion (cloth, ears, tails, the lantern swinging).
- Build a **procedural creature kit** in code: body plans (quadruped, biped, serpent, insect, blob,
  flyer, humanoid) with parameters, plus bespoke parts per monster. Every monster gets a distinct
  silhouette and an idle, move, attack, hurt and defeat animation.
- Bespoke hero models in Phase A: the hero (all six roles), the dog, the cat, and the three creatures
  of floors 1–3 (rat, bat, jackal-like hound). The rest follow in Phase B.
- Horror for pre-teens: eyes that catch the lantern, shapes that step from darkness into light, sounds
  before sightings, a few light jump scares (a mimic box, a piercer dropping from the ceiling). No
  blood or gore. A defeated monster folds into shadow and dust.

### 6.4 Rendering (builder writes an ADR)
- three.js `0.169.0` (same as monop), WebGL2, physically based materials. Every texture is **generated
  in code** (canvas or shader noise; zero raster, rule 4; no ADR needed for that), including brick,
  concrete, iron, stone, moss, fabric and fur.
- Instanced tiles and props, shadowed point light for the lantern, cheaper lights for the rest.
- Post-processing (from `three/examples/jsm`): subtle bloom on light sources, vignette, film grain,
  colour grade per biome, optional SSAO on High. Fog matches each biome.
- **Quality setting** (Low / Medium / High, auto-picked on first run). Target **60 fps at 1920×1080
  on High** on the owner's laptop; Low must hold 60 fps on integrated graphics. Measure and report.
- `demo(seed)` for the Hall attract mode: the hero walks into a cellar room, the dog sniffs, a pair
  of eyes appears at the edge of the light. `poster(...)`: the hero's lantern in a dark cellar, two
  red eyes beyond it.

### 6.5 Light and dark (rule 10, both designed)
- **Dark appearance, "Night":** only the lantern, flickering bulbs and glowing things. Deep blacks,
  warm amber, damp green-grey.
- **Light appearance, "Day":** cold daylight falls through grates and high windows on the upper
  floors, in shafts with dust. Ambient is a little higher and fog is paler grey-blue, but corners stay
  dark and the lantern still matters. Deeper biomes use a brighter memory layer and bioluminescence.
- UI panels follow the kit appearance in both.

### 6.6 Signature moments (sensory detail; builders under-deliver on spectacle unless told)
1. **Into the light:** a monster's eyes glint at the edge of darkness first. A heartbeat later its
   shape steps into the lantern circle, its shadow swinging across the wall. A low sound sting plays.
2. **The unknown bottle:** drinking an unknown potion. The bottle tilts, a coloured light washes the
   room for a moment, the effect plays, the name reveals in the bag, and the Journal page flips.
3. **The Amulet:** on floor 12 the sanctum's otherworldly light dies as you lift the Amulet. Only your
   lantern is left, and the long climb back begins.

### 6.7 Sound (synthesised with WebAudio; no recorded samples)
Dripping water, distant creaks and knocks, footsteps that change on brick, concrete, grate, stone and
puddles, the lantern's hiss that thins as oil runs low, the pet's pants and paws, squeaks, growls,
wingbeats, a slow heartbeat at low HP, small cues for level-up, low oil and hunger. Quiet by default,
with master, effects and ambience sliders.

### 6.8 Reduced motion
No camera sway, no grain animation, instant auto-walk steps, short fades instead of the jump-scare
motion (the scare becomes a sound plus a still reveal).

## 7. Settings
Appearance (follow the Hall, light or dark), quality (Low, Medium, High), Relaxed mode, pet (dog or
cat), camera rotation on or off, auto-walk speed, sound sliders, reduced motion, colour-blind-safe item
tints, scare intensity (Full, or Gentle with no jump scares), keyboard letters shown on buttons on or
off.

## 8. Controls table
Builder writes it in HOW-TO-PLAY: mouse, keyboard (arrows, `hjklyubn`, command letters), touch, and
which action-bar button maps to which key.

## 9. Content and tone (rule 11 override, §12)
- Death lines are short and calm. The tombstone is respectful and slightly witty.
- Monster notes are spooky, curious and never cruel.
- No real-world brands, no alcohol (bottles are potions or "old bottles"), no tobacco.

## 10. Engineering and tests
- **Pure engine** in TypeScript strict with no DOM: state, turn loop, level generation, monsters,
  items, combat, hunger, oil, shops, bones, scoring. The renderer reads the state and never decides
  rules.
- **Build-time extractor** reads `def.objects.h` and `hack.monst.c` (plus `hack.u_init.c` kits) from
  the read-only source path and writes typed data modules into `games/hack/src/data/`. Store only
  numbers and rules. **Names come from our own mapping file**, never copied wholesale. Tests: every
  monster and every object in the source appears in our data with a mapped name, and none is missing.
- **Seeded RNG from the kit** everywhere. Snapshot tests: the same seed produces the same floor
  (layout, rooms, items, monsters) for 20 fixed seeds across all biomes.
- **Scripted replay test:** a fixed seed plus a fixed input list produces the same final state hash.
  Use it to guard every engine change.
- **Simulations** (bot players with simple, human-like policies) to tune Expedition depth, monster
  mix, oil and food. Targets go in NOTES.md and are locked as tests: a cautious bot reaches floor 6–8
  on median; fewer than 10% of bot runs win; average Expedition length is 30–45 minutes at a human
  pace estimate.
- **Monster memory tests** (§3.6) and pet loyalty tests.
- **Content checks:** provenance scan (no original message strings, no `rumors`, `data` or `help`
  text), trademark and deny-list guards, and the rename list complete.
- **Performance check:** a scripted camera fly-through on each biome logs fps at each quality level.
- **Playwright** (game-scoped config, one pass, not per variant): a tutorial run by mouse, a short
  keyboard-only run, the bag and labelling, a shop purchase, a death and the results card, the Daily
  share, and both exits.
- Save format versioned. Classic saves survive a reload.

## 11. Documentation (Mermaid only)
ABOUT (brochure), HOW-TO-PLAY (manual with the controls table), ARCHITECTURE (engine, renderer, where
models, textures and sounds live, how to add a monster), CHANGES-FROM-ORIGINAL (every rename and every
change with its reason, including oil, Expedition, Journal and the audience), NOTES (verified facts
with file and line, simulation results, memory values). ADRs: rendering, monster kit, save format.
`LICENSES/` gets `hack-COPYRIGHT` and `hack-COPYRIGHT-JF`. `CREDITS.md` credits Jay Fenlason (with
Kenny Woodland, Mike Thome and Jon Payne) and Andries Brouwer / CWI.

## 12. Audience: the owner's override of rule 11 for this game
The owner decided on 2026-12-07: **Deepwick is not all-ages; it targets pre-teens, about 10–13.**
- Allowed: 12+-level fantasy horror, meaning frightening monsters, darkness, light jump scares, and
  combat with weight and impact.
- Still forbidden: realistic blood, gore, dismemberment, cruelty or torture, and real-world weapons
  shown in detail.
- Everything else in rule 11 still holds: no gambling, honest progression, no guilt copy, no timers
  designed to pull players back.
- A "Gentle" scare setting exists for younger or nervous players (§7).
- Add the exception line to `CLAUDE.md` in §16, at the very end.

## 13. Crew split (CLAUDE.md "Crew and efficiency")
The main model directs and keeps every design and art decision: characters, monsters, materials,
lighting, post-processing, signature moments, UI look and the critique rounds. It never delegates those.
Delegate the rest, picking the cheapest agent that does it well.

**Agents that exist on the owner's Ubuntu** (call them headless from Bash):
- `agy -p "…"` (Antigravity; Gemini Flash for logic and tests, Argon only for genuinely hard
  problems);
- `codex exec "…"`;
- `opencode run -m deepseek/deepseek-v4-pro "…"` for harder logic and `-m deepseek/deepseek-v4-flash`
  for bulk;
- Kimi at its full path `~/.kimi-code/bin/kimi -p "…"`. It cannot write files, so ask it for stdout
  text only and save that yourself.

Also Haiku and Sonnet subagents.

| Work | Who |
|---|---|
| Extractor for `def.objects.h` / `hack.monst.c` / kits, data modules, the completeness test | Sonnet subagent or `agy -p` (Flash) |
| Level generation port (rooms, corridors, mazes, shops, vaults, traps) and snapshot tests | OpenCode DeepSeek v4-pro or Sonnet |
| Monster AI, combat, items, hunger, oil, shops, bones (engine) | Sonnet or `codex exec`, reviewed by the main model |
| Simulation bots and balance runs | `agy -p` (Flash) or DeepSeek v4-flash |
| Fortune lines (~150), monster notes, item appearance lists, shop names (our own words) | Haiku or Kimi (stdout) as drafts; the main model edits once |
| Playwright config, capture scripts, docs drafts, TOKEN-LOG rows | Haiku subagent |
| All art, models, materials, lighting, UI look, signature moments, critique | **main model only** |

Do not re-check work another agent already verified. At most **8 worker threads and one heavy job**
(build, e2e, render, simulation) at a time. Test only what changed; run the full suite once at the end
of each phase. One `docs/TOKEN-LOG.md` row per phase, per agent.

## 14. Phases and owner checkpoints
### Phase A — the look and the first floors (ends at checkpoint 1)
1. **Hero frames first.** Build live scenes, not mockups, at 1920×1080, in both Night (dark) and Day
   (light):
   1. an Old cellar room with the hero holding the lantern, the dog, junk, cobwebs and a puddle
      catching the light;
   2. "Into the light": a hound's eyes at the edge of darkness and its body half lit;
   3. the unknown-bottle moment, with the coloured wash and the bag panel open;
   4. the tombstone results card.

   Also render a role line-up (all six roles side by side) and a close-up turntable sheet of the hero,
   dog, cat, rat, bat and hound. Critique against §6 for **at least 5 rounds**. Compare honestly with
   the owner's preview, which must be clearly surpassed. Save to `docs/review/<YYYY-MM-DD>-hack/`.
   **STOP and wait for the owner.**
2. After approval: the extractor and data, the engine core (turns, movement, rooms and corridors,
   doors, search, stairs, hunger, oil, items with random appearances, combat, the first monsters, the
   pet), seeded snapshots and the replay test.
3. **Vertical slice:** a playable Expedition floors 1–3 in the Old cellar biome at final quality, with
   the HUD, action bar, auto-walk, keyboard, bag and labelling, and death and results. Save 6 review
   images plus one recording (`.webm`, at most 60 s, Night) of a real run to the review folder.
   **STOP and wait for the owner (checkpoint 1).**

### Phase B — the whole game (ends at checkpoint 2)
All 56+ monsters through the creature kit, all items, shops, traps, vaults, mazes, bones, all four
biomes, Classic's 40 floors, the Journal with turntables, roles and looks, the cat, sound, settings,
the tutorial and the scare setting. Balance by simulation. Review images: one per biome in Night and
Day, the Journal, a shop, a ghost, the Amulet moment. Critique for at least 3 rounds.
**STOP and wait for the owner (checkpoint 2).**

### Phase C — Daily, Hall and polish (ends at checkpoint 3)
Daily Dungeon via the kit, badges and XP, cron-job hook, `demo` and `poster`, Hall integration (§16),
all docs, the full test suite once, the performance report per quality level, and a final critique for
3 rounds. Review images: title, new run, Daily results with share, and the pause menu.
**STOP and report (checkpoint 3).**

## 15. Parallel session rules
Your folder only. Port 5301 with a game-scoped Playwright config. No repo-wide e2e or screenshot runs,
never stop processes you did not start, format only your files, and ask the owner before adding any
dependency beyond three.js and its examples. Installing three into `games/hack/` changes
`pnpm-lock.yaml`; mention it in your report. No commits and no pushes (rule 8).

## 16. Shipping (end of Phase C; shared lines, last)
1. Re-read each shared file just before you change it, and change only your own line.
2. Catalog: replace the placeholder `apps/hall/src/catalog/placeholders/hack.json` entry with the
   native manifest:
   - `title: "Deepwick"` and `category: "stories"` (as the placeholder has it);
   - `inspiredBy: { program: "hack", originalTitle: "hack", uiTitle: "Hack", year: 1982 }` (verify
     the year);
   - the emblem as SVG path data;
   - `daily: true`;
   - your own tagline, teaser and man-page lines.
3. `docs/PROGRESS.md`: your row (`hack | Deepwick | native | shipped | …`).
4. `CLAUDE.md` rule 11: add exactly one line, "Owner-approved exception: Deepwick (`hack`) targets
   pre-teens (about 10–13) with 12+-level fantasy horror (frightening monsters, light jump scares,
   impactful combat); no realistic blood, gore or cruelty; a Gentle scare setting is offered."
5. Run `pnpm run docs:readme`.

## 17. Report at each checkpoint
- Checkpoint 1: what you built, the review folder, the fps measured, verified facts and hooks, open
  questions for the owner.
- Checkpoint 2: everything in checkpoint 1, plus the simulation numbers, the rename list and
  deviations.
- Checkpoint 3: everything above, plus known gaps, kit needs (not made), the exact start command
  (`pnpm --filter hack dev` on port 5301 or whatever you set up), the name-check result and the
  TOKEN-LOG rows.

No commits, no pushes.
