# Prompt 23 — Ringward (inspired by "phantasia", Edward Estes 1986, with changes by Chris Robertson)

> Read the **Crew and efficiency** section of `CLAUDE.md` and rules 1–3, 5, 7–9 of
> `prompts/wave2-shared.md` first. Overrides: your folder is `games/phantasia/`, your port is **5302**
> (`--strictPort`). You make no kit, bridge or Hall changes, except your own catalog line and PROGRESS
> row at the very end (§16). List any kit need in your report.
> **Builder:** use **Claude Fable 5.2, effort high** if the owner has it in Claude Code; otherwise use
> **Claude Opus 5.5, effort xhigh**. The main model keeps all art, lighting, characters, creatures, the
> rival AI design and final reviews. Delegate the mechanical work as §13 says.
> **Three phases, three owner checkpoints:** Phase A ends with hero frames and a vertical slice,
> Phase B with the living realm and all content, Phase C with Quest, Hall and release. Stop at each
> one and wait.
> Start only on a clean, committed tree. Do not run alongside a session that changes `pnpm-lock.yaml`.
> `games/phantasia/` already holds the **style preview** (prompt 23-preview, commit `e82389d`). Grow the
> game from it: keep what works, replace its throwaway scaffolding (the preview store, the preview
> duel model and the preview panel).
> Design decided with the owner on 2026-12-07 to 2026-12-09 in Indonesian. The architect's decisions
> are binding unless this prompt says "builder decides".

## 0. Read first
1. `CLAUDE.md`, `AGENTS.md`, `.claude/skills/retro-reborn-builder/SKILL.md`, `docs/ARCHITECTURE.md`,
   the ADRs, `packages/kit/README.md` (rng, daily, appearance, results, share, progression, audio),
   `docs/NOTES-progression.md`, `docs/templates/`.
2. `games/phantasia/docs/NOTES.md`: what the preview learned (fps per quality level, shader warm-up,
   the hero's weaknesses, the boar's eyes, quality switching). Act on every "Open for the full build"
   item.
3. Review images of the approved preview: `docs/review/2026-12-08-phantasia/`. They set the mood the
   owner approved. They are the floor, not the ceiling (§6.1 lists what must get better).
4. `games/monop/` for three.js and Playwright patterns, and one shipped game with a Daily
   (`games/snake/` or `games/worm/`) for daily numbering and share. Copy patterns, never import.
5. Reference (read-only, outside the repo; never copy it into the repo):
   `E:\Projects\BSDGames\BSDGames-master\phantasia\`. **Never open anything else under
   `E:\Projects\BSDGames\`** (CLAUDE.md rule 2). About 5.8 k lines of C plus `monsters.asc` (100
   monsters) and `phantasia.6` (the full rules). Files: `main.c` (loop, movement, random events),
   `fight.c` (combat, monster specials, treasure), `interplayer.c` (player battles, king, council and
   valar powers), `misc.c` (trading post, levels, titles, locations, death), `map.c`, `gamesupport.c`,
   `io.c`, `setup.c`, `phantdefs.h`, `phantstruct.h`, `phantglobs.c`. Describe behaviour in your own
   words. **Never reuse any message string.** We write every line ourselves.
6. This whole prompt. §16 (shipping) overrides earlier sections where they clash.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md with file and line):**
  - Phantasia was a game for **many people on one Unix machine**: every character lived in one shared
    file, players met at the same coordinates and fought, and the strongest could rule the rest as
    king (`interplayer.c`). Ringward keeps that soul offline with a **living realm of rival
    adventurers** who remember you.
  - The 1986 README says the author left out extra lives and pausing because "it's too easy even
    WITHOUT that stuff", and that wormholes were deleted because he "never liked them anyway".
    Paraphrase these in ABOUT; do not quote more than a few words.
  - The world is a coordinate plane where monsters grow with distance from the centre
    (`CIRCLE`, sizes per ring) and there is a **point of no return** at `D_BEYOND` (1.1 million) in
    `phantdefs.h`. Ringward turns those rings into regions you can see and walk.
  - Titles: a crown at the right level makes you king, a higher level puts you on the council, and
    the Holy Grail lifts you to the top title (`misc.c` around lines 41–61, `interplayer.c`). Verify
    the exact level thresholds.
  - The original is soaked in Tolkien names (regions in `misc.c` `descrlocation`, monsters in
    `monsters.asc`, titles, the palantir). **Every one is replaced** with our own (§3.9).
- **Title:** **Ringward**, owner-approved 2026-12-09. A quick web check found no game with that name.
  Run the full name check (app stores, Steam, itch.io, board games) and report the result.
- **Tagline (builder may polish):** "Walk outward. Take the crown. Mind the mist."
- **Teaser (builder may polish):** "At the centre of the world stands an empty throne. Around it, ring
  after ring, the land grows wilder: autumn woods, cold heights, and far out, a wall of mist that no
  one walks back from. A dozen rival adventurers want that throne as much as you do, and they
  remember who helped them. Reborn from the 1986 game a whole Unix machine played together."
- Audience: all ages (rule 11, no exception). 1 player. Saga sessions 10–20 minutes, Quest runs
  20–30 minutes. Daily: yes (Quest).

## 2. What the original does (verify every point and record it in NOTES.md)
- Character types in `phantdefs.h`: magic user, fighter, elf, dwarf, halfling, experimento, plus the
  unplayable super being. Starting stat ranges and growth rates per type (`phantasia.6` tables,
  `phantglobs.c`). The experimento may start almost anywhere (`D_EXPER`).
- Movement: compass moves of a level-dependent distance, or a jump to typed coordinates; resting
  regains energy and finds gold; calling a monster on purpose.
- Combat menu (`fight.c` around line 202): melee, skirmish, evade, spell, nick, and luckout once per
  fight. Quickness decides how many actions you get. Spells with their magic-level gates
  (`ML_*` in `phantdefs.h`): all or nothing, magic bolt, force field, transform, increase might,
  invisibility, transport, paralyze; plus cloak and teleport outside combat.
- Monsters: 100 in `monsters.asc` with strength, brains, speed, energy, experience, treasure type,
  type flags and flock percentage. Size multiplies with the ring. Special monsters and their tricks
  (stealing, transporting, sapping, scrambling stats, the boss "bane of the council"). Record each.
- Treasure types and items: gold, gems (`N_GEMVALUE`), shields, swords, quicksilver, amulets,
  charms, crowns, the ring (and the spoiled ring, `R_SPOILED`), the palantir, holy water, the virgin
  companion, blessing, poison, blindness, curses.
- Random events in `main.c` (around lines 790–880): the medic, the guru, found gold, the holy orb,
  the plague, holy water, amulets, regained sight, and one event that must never ship (§3.9).
- Trading posts: where they appear, what they sell, prices, and selling gems (`misc.c` around line
  161).
- Titles and powers: king (transport, curse, energy void, bestow, collect taxes at
  `N_TAXAMOUNT` 7%), council (heal, seek the grail with a palantir), valar (throw monster, relocate,
  bless, vaporize). Only one valar; the old one is unseated.
- Age degrades stats over time (`N_AGE`). Quitting during play kills the character (`io.c`).
- Suspected quirks to confirm: the "fart and scamper off" monster special, the medic's random
  acceptance rule, how many crowns can be carried, whether the energy void limit is real.

## 3. Game design (decided with the owner)
### 3.1 Modes
| Mode | What it is |
|---|---|
| **Saga** (main, default) | One persistent character, autosaved. Play 10–20 minutes, close, continue tomorrow. Long goals: crown, then the Circle of Sages, then the Grail and the Lightbearer title. The Lightbearer ending plays a closing scene; play may continue after it. |
| **Quest** | A 20–30 minute run with one clear goal in a seeded realm, for example "Take the throne within 30 days". The **Daily Quest** uses the kit's day seed, so everyone gets the same realm, rivals and goal. |

- Quest goal templates (builder designs 5–6, each tuned by simulation): take the throne within N days;
  reach a named ring and return; make three rivals your allies; defeat a named champion; find a lost
  crown before a rival does.
- Share example for the Daily Quest:
  `Ringward #42 · 👑 in 23 days · 🌾🍂🪨 · 2 allies · Shadow ▫▫▫`. Builder decides the exact format
  with the kit's share helper.

### 3.2 Death and the Hall of Heroes
- Death ends the character in Saga and the run in Quest. Saves are deleted for that character.
- A fallen or retired Saga character enters the **Hall of Heroes** (a local record that gives no
  power) with a results card. Later, they can **return as a rival** in your next Saga (this replaces
  the original's other human players with your own history).
- No extra lives, as the original author wanted. Quitting is safe: the game autosaves, it never kills
  a character for closing the tab.

### 3.3 The living realm: rival adventurers (the heart of the game)
- **8–12 rivals** per realm, each a full character of a class with stats, level, gear, gold, a cloak
  colour, a name and a **personality**: proud, greedy, honourable, cautious, reckless, scheming (builder
  may add one or two). Past Saga characters from the Hall of Heroes may take some seats.
- Rivals live on the same day clock as the player: they travel between rings, fight monsters
  (resolved off-screen with the same rules), level up, buy gear, hunt crowns, take the throne, tax as
  king, join the Circle, seek the Grail. They can be met on the map and in scenes, seen from afar
  walking a ridge, as in the preview.
- **Memory (crew rule, limited and human-like):** each rival keeps a short list of notable
  interactions with the player (helped, taxed, hexed, sent away, gifted, fought, spared, robbed),
  each with a weight that fades over in-game days. Personality sets the fade speed and what matters
  (the greedy rival forgets a hex quickly but never a tax). Grudges lead to challenges for the throne
  or ambushes; gratitude leads to alliances and help. No rival has perfect recall. Builder decides the
  numbers in NOTES and tests them.
- **Meeting a rival:** greet, trade, ask for news (a rumour about a crown, the Grail or another
  rival, true or mistaken by personality), challenge to a duel (the same card fight as monsters,
  §3.5), or walk on. A beaten rival is not killed: they retreat and remember.
- **Future multiplayer (owner's wish):** design one `Adventurer` interface that both the player and
  the rivals use, with interchangeable controllers (human input, rival AI). Document it in
  ARCHITECTURE as the extension point for real players later. **No network code now** (no server,
  CLAUDE.md).

### 3.4 The world: rings, scenes and travel
- Keep the original's geometry inside the engine (coordinates, distance from the centre, ring size,
  the point of no return), so the rules stay faithful.
- Show it as **named rings**, each a biome with its own season, palette, creatures and music. Saga
  has about **8 rings**; builder finalises the list with this suggestion:

| Ring | Working name | Look |
|---|---|---|
| 1 | The Heartland | spring meadow, the throne hill at the centre |
| 2 | The Ember Wood | autumn forest (the preview's signature scene) |
| 3 | The Stonefold | grey-green highlands, cairns, sheep tracks, wind |
| 4 | The Saltreach | marsh and coast, reeds, tide pools, fog banks |
| 5 | The Frostwall | snow passes, blue ice, pines under snow |
| 6 | The Cinder Barrens | dark basalt, ember vents, ash fall |
| 7 | The Last Mile | ash grass, standing stones, the glowing mist wall (preview scene 3) |
| 8 | Beyond the Mist | dreamlike, inverted colours of the Heartland, no way back |

- Each ring is built from **seeded scenes**: a biome composer places terrain, props, paths and
  landmarks per seed, so two visits to the same ring differ. Hand-designed **landmark scenes**: the
  Throne Hill, trading posts, the hermit's hut, the boundary stones, the Grail's resting place.
- **Moving:** tap-to-go inside a scene with the distance and danger preview from the preview build;
  walking off a scene edge enters the next scene of the ring. The **map** (`M`) shows all rings, fog
  over the unexplored, the hero, last-seen rivals and known landmarks; picking a far point plans a
  journey with its cost in days and its danger, and plays the cloud-rise travel. Encounters can
  interrupt a journey.
- **Time:** an in-game day clock advances with travel and rest. Rivals act on day ticks. Light and
  dark appearance stay a setting (rule 10); the day clock only shifts the sun within the chosen
  appearance.

### 3.5 Combat (cards)
| Original | Card | Effect |
|---|---|---|
| melee | **Strike** | heavy hit on the foe's energy |
| skirmish | **Feint** | lighter hit that slows the foe |
| evade | **Slip away** | try to flee; odds from quickness and brains |
| spell | **Spell hand** | spell cards unlocked by magic level and paid with mana: ward, bolt, all-or-nothing, transform, might, unseen, send away, hold |
| nick | **Graze** | tiny hit that takes a slice of the foe's experience but speeds it up |
| luckout | **Battle of wits** | once per fight; a 10-second puzzle; solved = the foe flees or yields |

- Every card shows its honest chance ("Hits 70%"). A **turn-order strip** at the top shows how many
  actions you get before the foe acts (quickness). The foe's next intent shows as an icon.
- **Battle of wits:** a short puzzle drawn from a seeded pool (pattern, matching rune, word riddle in
  our own words, sequence). Never luck. The timer can be relaxed or turned off in Settings
  (accessibility). Puzzles must work by keyboard and never rely on colour alone.
- Fights happen **in the scene**, camera pushed in, no separate battle screen (as the preview proved).
  Defeated foes retreat into mist or fold away; they are never shown dying, and there is no blood.

### 3.6 Classes and characters
- **Mage** (robe, glowing staff, book at the belt), **Fighter** (pauldrons, round shield, sword),
  **Elf** (tall and slim, bow, light flowing cloak), **Dwarf** (short and broad, axe, braided beard,
  helm), **Halfling** (bare feet, big backpack, sling), **Wildcard** (the experimento: average stats,
  may start anywhere; offered as **"Surprise me"**; patchwork cloak). Stats and growth from the
  original tables.
- Look customiser for every class: cloak colour from a curated palette, skin tone, face shape, hair.
  No class is tied to a gender.
- Starting stats are rolled as in the original; the player may **re-roll three times**.

### 3.7 Titles and powers (now aimed at the rivals)
- **King or Queen** (the player picks the word): bring a crown found in the outer rings to the throne
  on the Throne Hill and defeat the sitting ruler if there is one. Powers: **collect taxes** (each
  day, from rivals; verify the 7% rule), **send away** a rival to an outer ring, **hex** a rival for a
  while, set a **void trap** on the map, **give gifts** to win allies. Every use is remembered (§3.3).
  Rivals with grudges challenge for the throne.
- **Circle of Sages:** at a high level the ruler steps down and joins. Mission: find the **Holy Grail**
  hidden somewhere in the realm with the **Farglass**, which only tells the distance ("about 40
  leagues"), a hot-and-cold hunt across rings. Rival sages search too.
- **Lightbearer:** whoever finds the Grail. Only one at a time. Powers: bless an ally, relocate a
  rival, send a monster after a rival, and **banish** a rival to the Hall of Heroes (replaces
  "vaporize"). In Saga this is the ending (closing scene, then free play).
- Keep these in-game titles fully separate from the Hall ranks (guest to root): different words,
  different place in the UI.
- **Progression scale:** the original's levels run into the thousands over weeks. Compress the curve
  so a typical Saga player becomes ruler after about **2–4 hours**, joins the Circle after about
  **8–12 hours** and can become Lightbearer after about **20–30 hours**. Quest uses its own start
  level so its goal fits 20–30 minutes. Tune by simulation (§10).

### 3.8 Events, shops and items
- Trading posts sell gear for gold (shields, swords, amulets, charms, quicksilver, Dawn Stones, spring
  water, a Farglass), buy gems, and show prices plainly.
- Random events from the original, reworked (§3.9), plus the moral-choice events that feed **Shadow**
  (§3.9). Treasure from foes by treasure type and ring.
- Gold and gems are fictional in-game currency, never bought or exchanged (rule 11).

### 3.9 All-ages pass and renames (owner-approved 2026-12-09)
1. The `main.c` event around line 817 (a sexual-violence line that rewards XP) **never ships**. Its
   slot becomes a moral-choice event: an overturned merchant's cart; help (good name, slower) or take
   the goods (gold, more Shadow). Write several such choices in our own words.
2. **Sin becomes Shadow**, a meter of dark deeds. The holy orb becomes a **Dawn Stone**, holy water
   becomes **spring water**, the guru becomes a **hermit**. Same mechanics, no religious framing
   (the Holy Grail stays: Arthurian legend, public domain).
3. The virgin companion becomes a **Wisp**, a small spirit of light you rescue. It follows the hero
   visibly and lets you subdue the monsters that the original item worked on.
4. The **medic** names a clear price; no blind offer, no random refusal.
5. Softer words: plague → fever, poison → venom, curse → hex, "killed" → "fell".
6. Monsters: drop "An Idiot" and "A Moron" (insults), replace "A Succubus". Replace **every Tolkien
   name** (Smeagol, Shelob, Smaug, Scatha, Saruman, Balrog, Nazgul, Ungoliant, Wormtongue, Morgoth,
   Crebain, Warg and any other you find) with our own. Names from folklore (Kelpie, Bogle, Nixie and so
   on) and Lewis Carroll (Jabberwock, Bandersnatch, Jubjub bird) may stay; they are public domain.
   Builder flags any other doubtful name.
7. Regions (`descrlocation`: Anorien, Gondor, Mordor, the Dead Marshes and the rest), "Valar",
   "Council of the Wise", "palantir" and "Seeing Stone" never appear. Our names: Circle of Sages,
   Lightbearer, Farglass, and the rings in §3.4.
8. The spoiled ring stays as a risk but drains energy over time instead of killing outright.
9. The monster that "farts and scampers off" stays (owner: funny, harmless). Write it gently.
- Record every rename and change in CHANGES-FROM-ORIGINAL with the reason. Add an in-game test that
  no Tolkien name from the list above appears in any shipped string.

### 3.10 Gamification (rule 11, honest progression)
- XP via `reportResult` per the progression rules: session XP, plus small clamped events for level-ups
  and taking the throne.
- **12 packages** (owner-approved): core **First steps** (win the first fight), **Mapmaker** (explore
  three rings), **Crowned** (become ruler), **Good name** (help five travellers in moral choices),
  **Sharp wits** (win three battles of wits), **Quest complete**; extra **Circle seat**, **Every road**
  (play all six classes), **Generous ruler** (three rivals made allies by gifts), **Back from the edge**
  (stand at the boundary stones and turn back); rare **Grail finder** (become Lightbearer), **Beyond
  the mist** (cross the point of no return and survive 10 days).
- The Daily Quest feeds the Hall's weekly cron jobs (for example "Finish a Daily Quest as ruler").
- **Results card:** the hero's portrait, class, highest title, farthest ring, days, Shadow, packages
  earned, and the Daily share line. No loss-framed streaks, no guilt copy.

### 3.11 Writing
All lines are ours: region and landmark descriptions, monster notes for the Bestiary, rival names and
barks per personality, rumours, moral-choice events, hermit and trading-post lines, battle-of-wits
riddles, the closing scene. Short, warm, a little witty, never cruel.

## 4. Interaction
- **Mouse/touch:** click the ground to preview a path (distance, danger), click again or Enter to go;
  click rivals, landmarks and items for a label and actions; cards by click.
- **Keyboard:** arrows or WASD move the ground cursor, Enter confirms, Tab cycles points of interest,
  `M` map, `1`–`6` cards in a fight, `I` bag, `C` character, `R` rest, `Esc` pause. Show the original's
  `N S E W` and `H J K L` as compass-move shortcuts (they jump one scene in that direction).
- Feedback within one frame; illegal actions get a gentle shake and one line of reason, never a modal.

## 5. Screens
1. **Title:** a slow camera glide from the Heartland toward the Throne Hill, the title "Ringward",
   Continue, New Saga, Daily Quest, Quest, Hall of Heroes, Settings, and "← Back to the Hall".
2. **New character:** class picker with live 3D models turning in a small clearing, look customiser,
   name, stat roll with three re-rolls. Tutorial offer on the first run.
3. **Tutorial** (under 90 s, skippable): walk to the waymarker, meet a weak creature, play Strike and
   Slip away, open the map.
4. **Play:** the painted scene, status badge (level, energy, mana, gold, title), the day clock, Map and
   Game menu buttons, caption strip, the card bar only in fights.
5. **Map** (painterly, matching the world, not flat cartoon; §6.1).
6. **Character and bag:** stats, gear, Wisp, Shadow, titles and powers (with targets to pick).
7. **Rival panel:** known rivals with portrait, class, last seen, title, and how they feel about you
   (a word, not a number).
8. **Trading post** and event dialogs.
9. **Hall of Heroes:** past characters as results cards, the Bestiary.
10. **Pause menu** (navigation standard order): Resume, Settings, How to play, Game menu, Back to the
    Hall.
11. **Results:** the card from §3.10, with share for the Daily Quest.
12. **Settings** (§7).

## 6. Art direction — "Living Painting" (approved in the preview)
### 6.1 Keep, and fix
Keep the preview's painterly pass, fog, light shafts, falling leaves, the night lantern look and the
Last Mile mood. **The owner approved the direction on the condition that these get much better:**
- **The hero** is the weakest art in the preview. Sculpt real cloak folds, a hem band and lining
  colour, a proper skeletal rig with a walk, idle, cast, strike, hurt and yield, and a readable face at
  gameplay distance. From behind the hero must never read as a flat dark blob. **The six classes must
  differ in silhouette, not only cloak colour** (§3.6).
- **Heartland props:** the waymarker gets carved detail, wear and lichen; trees get real branching
  and layered crowns, not round blobs.
- **Tree crowns** in every ring must read as volumes with depth, not flat cards.
- **Creatures:** set eyes under a brow ridge so no front three-quarter view reads as three eyes. Every
  creature has a distinct silhouette and idle, move, attack, hurt and retreat animations.
- **The map** must look painted, in the same brushwork and palettes as the world, not a flat cartoon.
- Shader warm-up pass, Balanced as the default quality on integrated graphics, and quality switching
  without rebuilding the rings (preview NOTES).

### 6.2 Creatures
- A **procedural creature kit** in code: body plans (quadruped, biped, serpent, bird, insect, blob,
  water spirit, giant, humanoid) with parameters and bespoke parts. All monsters (about 98 after the
  all-ages pass) get a model, sized by ring as in the original. Bark-and-moss boar quality from the
  preview is the minimum.
- Rivals are full characters built from the same class models with their own cloak colour and a small
  personal mark (a feather, a banner, a scar on the shield).

### 6.3 Light and dark (rule 10, both designed)
- **Light:** the day palettes per ring (fresh spring, golden autumn, wind-grey highlands, silver
  coast, blue snow, smoky barrens, cold dusk, uncanny dawn beyond the mist).
- **Dark:** night per ring, designed separately: fireflies, lantern pools, embers, moonlit snow,
  aurora, glowing vents. UI panels in a night palette. Never invert one into the other.

### 6.4 Signature moments (sensory detail; builders under-deliver on spectacle unless told)
1. **Coronation:** on the Throne Hill the camera circles once, sunlight breaks through cloud onto the
   throne, the crown settles with a soft chime, banners lift in a sudden wind, and the rivals who are
   near either kneel or turn away, by their memory of you.
2. **A rival on the ridge:** a figure appears on the skyline, stops, watches you, and walks on. Later
   in the Rival panel you see who it was and what they think of you.
3. **The Grail:** when it is found, a dawn line sweeps outward across every ring on the map, then the
   camera returns to the hero holding a quiet, steady light.
4. **Crossing the mist** (preview scene 3): the camera pushes into the glowing wall, sound drops away,
   and the world beyond fades in with inverted colours.

### 6.5 Rendering (builder writes an ADR)
three.js `0.169.0`, WebGL2, everything generated in code (zero raster, rule 4). Instanced foliage,
the painterly post-process from the preview, per-ring colour grade and fog. Quality **Balanced / High**
(add **Low** if integrated graphics need it). Target 60 fps at 1920×1080 on High on the owner's
laptop; measure and report per ring. `demo(seed)` for the Hall attract mode: a hero walks through the
Ember Wood and a rival watches from a ridge. `poster(...)`: the hero at the edge of the Ember Wood
looking toward the distant Throne Hill.

### 6.6 Sound (synthesised with WebAudio; no recorded samples)
Owner decision pending as this prompt was written; the architect's proposal: an ambient score per
ring (soft harp and birds in the Heartland, wooden flute and wind in the Ember Wood, low drones and
distant bells toward the Last Mile), quieter at night; cues for a creature about to appear, hits,
gold, level-up, and a **coronation fanfare**. Quiet by default; separate music and effects sliders.
If the owner changes this, the architect will send an addendum.

### 6.7 Reduced motion
No camera sway or circling, travel as a short crossfade, particles reduced to a still few, the
coronation and Grail moments as still frames with sound.

## 7. Settings
Appearance (follow the Hall, light or dark), quality, battle-of-wits timer (normal, relaxed, off),
ruler word (King or Queen), sound sliders (music, effects), reduced motion, keyboard letters on
buttons on or off, text size.

## 8. Controls table
Builder writes it in HOW-TO-PLAY: mouse, touch, keyboard (§4) and which card or button maps to which
key.

## 9. Content and tone
All ages, no gambling (rule 11). No real-world religion framing beyond the public-domain Grail. Rival
barks and rumours are playful, never cruel. Shadow choices tempt but never reward cruelty to people.

## 10. Engineering and tests
- **Pure engine** in TypeScript strict with no DOM: characters, rings and geometry, day clock, travel,
  encounters, combat, spells, items, trading posts, events, Shadow, titles and powers, rivals and their
  memory, Quest goals, scoring. The renderer reads the state and never decides rules.
- **Build-time extractor** reads `monsters.asc` and the constants in `phantdefs.h` (and the class
  tables) from the read-only source path and writes typed data modules into
  `games/phantasia/src/data/`. Store only numbers and rules. **Names come from our own mapping file**,
  never copied wholesale. Tests: every one of the 100 monsters is either mapped to our name or
  explicitly dropped with a reason; every constant used is present.
- **Seeded RNG from the kit** everywhere. **Realm determinism:** the same seed produces the same realm
  (scenes, landmarks, rivals, their first 30 days of actions) for 20 fixed seeds.
- **Scripted replay test:** a fixed seed plus a fixed input list produces the same final state hash.
- **Simulations** (bot players with human-like policies, and the rivals themselves) to tune:
  the progression scale (§3.7), Quest goals (a careful bot finishes a Daily Quest goal in 40–70% of
  runs within 30 minutes of estimated play), rival behaviour (the throne changes hands a few times per
  Saga week, not every day and not never), and the economy. Targets go in NOTES and are locked as
  tests.
- **Rival memory tests:** fading, personality weights, grudge leads to challenge, gift leads to help,
  no perfect recall.
- **Content checks:** provenance scan (no original message strings), the trademark and deny-list
  guards, the Tolkien-name test (§3.9), the rename list complete.
- **Performance check:** a scripted camera fly-through per ring logs fps per quality level.
- **Playwright** (game-scoped config, one pass, not per variant): new character by mouse, a short
  keyboard-only Saga session with a fight and a battle of wits, the map and a journey, a trading post,
  a rival meeting, a Daily Quest to its results and share, the Hall of Heroes, and both exits.
- Save format versioned; a Saga survives a reload and an app update with a migration test.

## 11. Documentation (Mermaid only)
ABOUT (brochure), HOW-TO-PLAY (manual with the controls table), ARCHITECTURE (engine, the
`Adventurer` interface and controllers, rival AI, renderer, creature kit, where models, scenes and
sounds live, how to add a ring or a monster), CHANGES-FROM-ORIGINAL (every rename and change with its
reason), NOTES (verified facts with file and line, simulation results, memory values). ADRs:
rendering, rival AI and memory, save format. `LICENSES/` gets `phantasia-COPYRIGHT` and
`phantasia-README` (the original files, unchanged). `CREDITS.md` credits Edward Estes and Chris
Robertson.

## 12. Audience
All ages, rule 11 in full. No exception for this game.

## 13. Crew split (CLAUDE.md "Crew and efficiency")
The main model directs and keeps every design and art decision: characters, creatures, scenes,
lighting, the painterly pass, signature moments, UI look, the rival AI design and the critique
rounds. It never delegates those. Delegate the rest to the cheapest agent that does it well.

**Agents that exist on the owner's Ubuntu** (call them headless from Bash):
- `agy -p "…"` (Antigravity; Gemini Flash for logic and tests, Argon only for genuinely hard
  problems);
- `codex exec "…"`;
- `~/.opencode/bin/opencode run -m <model> "…"` with DeepSeek Pro for harder logic and DeepSeek Flash
  for bulk (`opencode models` lists the exact ids);
- Kimi at its full path `~/.kimi-code/bin/kimi -p "…" --auto`. It cannot write files, so ask it for
  stdout text only and save that yourself.

Also Haiku and Sonnet subagents.

| Work | Who |
|---|---|
| Extractor for `monsters.asc`, constants and class tables, data modules, completeness test | Sonnet subagent or `agy -p` (Flash) |
| Engine: combat, spells, items, events, trading posts, travel, day clock | Sonnet or `codex exec`, reviewed by the main model |
| Rival AI implementation after the main model's design, memory tests | OpenCode DeepSeek Pro or Sonnet, reviewed by the main model |
| Simulation bots and balance runs | `agy -p` (Flash) or DeepSeek Flash |
| Monster names and notes, rival names and barks, rumours, moral choices, riddles (our own words) | Haiku or Kimi (stdout) drafts; the main model edits once |
| Playwright config, capture scripts, docs drafts, TOKEN-LOG rows | Haiku subagent |
| All art, models, scenes, lighting, UI look, signature moments, critique | **main model only** |

Do not re-check work another agent already verified. At most **8 worker threads and one heavy job**
(build, e2e, render, simulation) at a time. Test only what changed; run the full suite once at the end
of each phase. One `docs/TOKEN-LOG.md` row per phase, per agent.

## 14. Phases and owner checkpoints
### Phase A — the look and the first rings (ends at checkpoint 1)
1. **Hero frames first.** Live scenes, not mockups, at 1920×1080, in light and dark:
   1. the Heartland with the rebuilt hero at the carved waymarker and a rival on the ridge;
   2. the Ember Wood mid-fight, with the card bar, the turn-order strip and a battle-of-wits puzzle
      open;
   3. the Throne Hill at the coronation moment;
   4. the painted map.

   Also render a **class line-up** (all six classes side by side, front and back) and a turntable
   sheet of the hero and three creatures of the first two rings. Critique against §6 for **at least 5
   rounds**, and compare honestly with the preview images: the hero, the Heartland props and the map
   must be clearly better. Save to `docs/review/<YYYY-MM-DD>-phantasia/`.
   **STOP and wait for the owner.**
2. After approval: the extractor and data, the engine core (characters and classes, the day clock,
   rings and travel, combat with all cards and spells, the first monsters, items, a trading post),
   the realm determinism and replay tests.
3. **Vertical slice:** a playable Saga in the Heartland and the Ember Wood at final quality, with
   character creation, the tutorial, the map, fights, a trading post, one moral-choice event, saving,
   and the results card on death. Save 6 review images plus one recording (`.webm`, at most 60 s,
   light) of a real session. **STOP and wait for the owner (checkpoint 1).**

### Phase B — the living realm (ends at checkpoint 2)
All eight rings with their biome composers and landmarks, all creatures through the kit, rivals with
personalities and memory, rival meetings and duels, titles and powers (ruler, Circle, Lightbearer),
the Grail hunt with the Farglass, the Hall of Heroes and returning heroes, all events and the Wisp,
Shadow, sound, settings. Balance by simulation. Review images: one per ring in light and dark, a
rival meeting, the coronation, the Grail moment, the Rival panel. Critique for at least 3 rounds.
**STOP and wait for the owner (checkpoint 2).**

### Phase C — Quest, Hall and polish (ends at checkpoint 3)
Quest mode and the Daily Quest via the kit, goal templates, packages and XP, the cron-job hook,
`demo` and `poster`, Hall integration (§16), all docs, the full test suite once, the performance
report per quality level, and a final critique for 3 rounds. Review images: title, new character,
Daily Quest results with share, the pause menu. **STOP and report (checkpoint 3).**

## 15. Parallel session rules
Your folder only. Port 5302 with a game-scoped Playwright config. No repo-wide e2e or screenshot runs,
never stop processes you did not start, format only your files, and ask the owner before adding any
dependency beyond three.js and its examples. No commits and no pushes (rule 8).

## 16. Shipping (end of Phase C; shared lines, last)
1. Re-read each shared file just before you change it, and change only your own line.
2. Catalog: replace the placeholder `apps/hall/src/catalog/placeholders/phantasia.json` entry with the
   native manifest:
   - `title: "Ringward"`, `category: "stories"` (as the placeholder has it);
   - `inspiredBy: { program: "phantasia", originalTitle: "phantasia", uiTitle: "Phantasia", year: 1986 }`
     (verify the year against the README and man page);
   - the emblem as SVG path data (a ring of standing stones around a small crown);
   - `daily: true`;
   - your own tagline, teaser and man-page lines (the placeholder's man-page text mentions AT&T
     Information Systems; verify it before keeping it).
3. `docs/PROGRESS.md`: your row (`phantasia | Ringward | native | shipped | …`).
4. Run `pnpm run docs:readme`.

## 17. Report at each checkpoint
- Checkpoint 1: what you built, the review folder, fps measured, verified facts and hooks, open
  questions for the owner.
- Checkpoint 2: everything in checkpoint 1, plus the simulation numbers, rival behaviour summary, the
  rename list and deviations.
- Checkpoint 3: everything above, plus known gaps, kit needs (not made), the exact start command, the
  name-check result and the TOKEN-LOG rows.

No commits, no pushes.
