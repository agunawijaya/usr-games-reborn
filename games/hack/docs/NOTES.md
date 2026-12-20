# Deepwick — notes

The lab notebook for Deepwick (prompt 22, `hack`). Facts here are checked against the original
source, read-only at `E:\Projects\BSDGames\BSDGames-master\hack\`, and written in our own words.
Nothing from the original's text files (`rumors`, `data`, `help`, `hh`) or its message strings
is used anywhere in the game.

## Sources studied

| File                             | What we learned                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `hack/Original_READ_ME`          | Jay Fenlason's own setup notes and the "first semester" line (hooks below).     |
| `hack/hack.h`                    | `MAXLEVEL` is 40 (line 187).                                                    |
| `hack/hack.monst.c`              | The monster table: names, symbols, level, speed, armour class, damage dice.     |
| `hack/def.permonst.h`            | The table's fields (lines 66–71) and the named special entries (lines 74–85).   |
| `hack/def.objects.h`             | The amulet of Yendor's entry (line 74).                                         |
| `hack/hack.mon.c`                | Writing the ward word in the dust scares monsters (lines 289 and 628).          |
| `hack/hack.u_init.c`             | The six roles and their starting kits (lines 82–160, 261–311).                  |
| `hack/COPYRIGHT`, `COPYRIGHT-JF` | CWI Amsterdam 1985 and Jay Fenlason 1982, both three-clause BSD-style licences. |

## Verified hooks (prompt §1)

- **First semester.** `Original_READ_ME` line 3: Jay Fenlason calls Hack "my first semester
  programming project". Read in the file.
- **The bugs.** `Original_READ_ME` line 15: the setup list ends with step 8, "fix the bugs I
  undobtedly left in it" (spelled that way). Read in the file. A quirk the architect did not
  mention: the list jumps from step 6 to step 8; there is no step 7.
- **Forty floors.** `hack.h` line 187: `#define MAXLEVEL 40`. Read in the file.
- **The wizard and the amulet.** `hack.monst.c` line 139 defines `pm_wizard`, the "wizard of
  Yendor" (level 15, speed 12, armour class −2, damage 1d12); `def.objects.h` line 74 holds the
  "amulet of Yendor". Read in the files.
- **The ward word.** `hack.mon.c` line 289: a monster next to the hero is scared when the
  engraving under the hero reads a particular word, and line 628 keeps hostile monsters from
  stepping onto a square engraved with it. The word is Tolkien's, so Deepwick will use its own;
  the architect suggests LUMEN and the builder will confirm it in Phase A step 2.
- **Shuffled appearances** (`hack.o_init.c`): to verify with the extractor in Phase A step 2.

## Verified behaviour used by the hero frames

- **The monster table** has 57 compiled entries (`hack.monst.c` lines 73–135): 56 monsters plus
  the shopkeeper (line 134). One slot is either the long worm or, built with `NOWORM`, a wumpus
  (lines 108–112). Outside the table: the ghost (line 137), the wizard of Yendor (line 139), the
  mail daemon (`MAIL` builds only, line 142) and the giant eel (line 144). The little dog is made
  in `hack.dog.c`.
- **Floors 1–3 creatures in the frames:** "giant rat" (line 80: `r`, level 0, speed 12, 1d3),
  "bat" (line 74: `B`, level 1, speed 22, 1d4) and "jackal" (line 77: `J`, level 0, speed 12,
  1d2), our tunnel hound.
  How speed turns into extra moves is still to be traced in `hack.mon.c` (Phase A step 2).
- **Roles and kits** (`hack.u_init.c`), which the role silhouettes are built from:
  - Tourist (line 143): 10 random food items, 2 potions of extra healing, an expensive camera,
    darts (quantity 20 + 1d20, line 269); 1d1000 gold; 1 in 25 also gets a tin opener.
  - Speleologist (line 129): studded leather armour, 2 random potions, 3 food rations, a pick-axe,
    an ice box; intrinsically fast and stealthy (lines 288–289); 1 in 10 gets a tin opener.
  - Fighter (line 113): a two-handed sword and ring mail.
  - Knight (line 119): a long sword, a +2 spear, +1 ring mail, a helmet, a shield and gloves.
  - Cave-man (line 105): a +1 mace, a +1 bow and 12 + 1d9 × 1d9 arrows (line 262), leather armour.
  - Wizard (line 151): an elven cloak, 2 random wands, 2 rings, 2 potions and 3 scrolls, with
    small random changes to the counts (lines 279–281).
- **Starting hit points and strength** (lines 261–311): Cave-man 16 HP / 18 Str, Tourist 10 / 8,
  Wizard 15 / 16, Speleologist 12 / 10, Knight 12 / 10, Fighter 14 / 17.

## Art direction verdicts (hero frames, 2026-12-08)

- **Against the owner's preview** (artifact "Hack gaya 3D"): the preview's characters are
  primitive stacks (a cylinder coat, sphere head, box limbs) and its light is a single pool with no
  memory of the room. Deepwick's frames replace them with sculpted, skinned, furred bodies,
  shadow-casting lantern light hung under the oil tank, a cool memory layer for rooms seen but no
  longer lit, reflective puddles, dust that shows only in light, daylight shafts with dust in Day,
  and a designed HUD. The preview's ideas kept: the hooded explorer feel, the cut-away camera
  side of each room, the cellar junk list, Kopi.
- **Camera:** about 37° at the near zoom (height 3.7, back 4.9). Steeper hid the hero's face under
  hat brims; shallower lost the room.
- **Lantern:** held at chest height, light hung just under the oil tank. From the flame itself the
  hand holding the bail blew out to a white streak.
- **Cut-away walls:** the camera's side of a room is cut low, and any wall between the camera and
  its target is cut to a stub with a dithered edge, so a side wall never hides a monster.

## Engine rules, verified against the C (Phase A step 2, 2026-12-09)

All citations are to `hack/` in the read-only BSD sources. The engine is pure TypeScript in
`src/engine/`: `act(state, action)` returns the next state and typed events, with no English in it.
Median `act()` 0.067 ms, p99 0.41 ms over 30,000 actions on real floors.

- **Hero attack** (`hack.fight.c:390`): to-hit `luck + level + target AC + abon()`, weight term
  `−(inv_weight()+40)/20` (`:419`), hit when `tmp > rnd(20)` (`:421`). Bare hands and non-weapons
  such as the pick-axe do `rnd(2)` (`:228`, `:236`); weapons roll their die, + enchantment,
  `+ udaminc + dbon()` (`:303`). `abon`/`dbon` at `hack.c:841`/`:860`. Luck is always 0 (no field).
- **Monster attack** (`hack.mhitu.c:405`–`:439`): `tmp = u.uac`, negative AC reduces damage,
  `+ mlevel`, +4 against a helpless hero, hit when `tmp > rnd(20)`.
- **Experience** (`hack.mon.c:801`–`:855`), level threshold `10·2^(level−1)` (`hack.c:972`).
- **Speed** (`hack.mon.c:280`, `:314`); monsters' turn rule with Fast (`hack.main.c:374`).
- **Regeneration** (`hack.main.c:399`–`:406`); **spawning** `!rn2(70)` per turn (`:377`).
- **Remains** (`hack.mon.c:913`–`:921`, `hack.fight.c:146`), rot after 250 turns (`hack.pri.c:634`).
- **Waking** (`hack.mon.c:259`); **bats** move erratically (`:299`, `:401`).
- **Pet** (`hack.dog.c`): hunger clock `1000 + moves` (`:97`), followers within distance 3 (`:133`),
  won't attack two levels up or a cockatrice (`:369`), food ranks (`:165`), little dog → dog → large
  dog. The original has no tameness counter: see CHANGES-FROM-ORIGINAL.
- **Search** `rn2(7)` per hidden square (`hack.search.c:132`, `:139`).
- **Hunger** starts at 900, −1 a turn (`hack.eat.c:343`), states at `:392`.
- **Potions**: all 16 (`hack.potion.c:87`–`:237`), identified exactly where the original does.
- **Scrolls** (`hack.read.c:96`–): identify takes 1 item 4 in 5, else `rn2(5)` (0 = all) (`:409`).
- **Pick-up weight** (`hack.c:490`–`:532`): lift part of a stack or nothing; 52 kinds at most. Ported
  at checkpoint 1 after the slice's autopilot found heroes crushed under their own pick-ups.
- **Generator items**: `scroll of teleportation` is remapped to `scroll:teleportation`; boulders stay
  the type `boulder` and are pushed by walking into them.

Ported with the things-and-creatures pass (2026-12-09): wands (`hack.zap.c`), rings
(`hack.do_wear.c`), the camera, ice box, pick-axe and whistles (`hack.apply.c`), engraving and the
ward word (`hack.engrave.c`), leprechauns, thief and healing fairies (`hack.steal.c`, `hack.mhitu.c`),
mimics, chameleons, long worms (`hack.worm.c`), swallowing and sticking, hiding snakes and
scorpions, ghosts, dragon breath, the Wizard of Yendor (`hack.wizard.c`), the score (`hack.end.c`),
bones (`hack.bones.c`), fortune cookies and saves (ADR 0003).

Still not ported: the iron ball and chain (punishment), the giant eel and drowning, wounded legs
from the sting fly, the full-moon and midnight bonuses (they read the real clock), luck, and
telepathy's display while blind (the property is tracked, nothing draws on it yet).

### Monster memory (crew rule)

A monster sees the hero when adjacent, or within the lantern radius + 2 with a clear line; then it
chases the last seen spot for this many turns (`src/engine/memory.ts`, `MEMORY_TURNS`):

| Mind     | Turns | Monsters                                                                                                                                                                               |
| -------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Smart    | 20    | gnome, hobgoblin, kobold, leprechaun, homunculus, imp, orc, nymph, quasit, centaur, tengu, troll, stalker, vampire, ettin, demon, nurse, shopkeeper, wizard, wraith, dragon, chameleon |
| Animal   | 10    | everything not listed, including giant rat, bat and jackal                                                                                                                             |
| Mindless | 3     | acid blob, floating eye, yellow light, zombie, fog cloud, quivering blob, violet fungi, gelatinous cube, freezing sphere, mimic, xorn, piercer, lurker above, trapper, ghost           |

The pet remembers the hero indefinitely. Tests: `monsters.test.ts` (a jackal forgets after 10 turns,
a zombie after 3).

### Lantern oil (new)

`OIL_FULL = 1000`, one per turn. Radius 5 above 400, 4 above 200, 3 above 80, 2 above 0, 1 when out
(`src/engine/oil.ts`). States: full above 200, low 81–200, flickering 1–80, out. A flask adds 600
(`OIL_PER_FLASK`) and is 2 in 9 random objects, about one flask per 1.5 floors.

## Vertical slice (Phase A step 3, 2026-12-09)

Playable Expedition floors 1–3 in the Old cellar with rats, bats and tunnel hounds, the pet, the HUD,
the action bar, auto-walk (click a tile; stops when something new comes into view, an item is
underfoot, or a step fails), the full keyboard, the bag with labelling, death and the tombstone, and
an honest end card at the stairs below floor 3 ("The stairs keep going").

The workbench (`?game`) adds `&seed=`, `&role=`, `&quality=`, `&play=1`, `&auto=1` (the autopilot in
`dev/explorer.ts` plays through the real input), `&frail=1` and `&last=N`. Headless, the explorer
reaches the floor-3 stairs on 12 of 30 seeds; most others die honestly (a bare-handed Caver who
never rests).

Gameplay frame rates (autopilot playing, same GPU and method as below):

| Look  | High   | Medium | Low     |
| ----- | ------ | ------ | ------- |
| Night | 52 fps | 74 fps | 112 fps |
| Day   | 55 fps | —      | —       |

## Performance

Measured on the owner's laptop GPU (Intel UHD Graphics, Direct3D 11 through headless Windows
Chrome over CDP), 1920 × 1080, live scenes (idle animation, flicker, dust), six seconds after they
settle.

| Scene                 | Round 1 High | Round 2 High | Round 2 Medium | Round 2 Low |
| --------------------- | ------------ | ------------ | -------------- | ----------- |
| Old cellar, Night     | 17 fps       | 52 fps       | 73 fps         | 104 fps     |
| Old cellar, Day       | 15 fps       | 50 fps       | 72 fps         | —           |
| Into the light, Night | 14 fps       | 55 fps       | 83 fps         | —           |
| Unknown bottle, Night | 17 fps       | 52 fps       | —              | —           |

Phase B (2026-12-09), the whole game per biome, Night, the autopilot walking, 12-second windows:

| Floor                   | High (scale 0.92) | Medium (scale 0.85) |
| ----------------------- | ----------------- | ------------------- |
| Old cellar, floor 2     | 63 fps            | 81 fps              |
| Boiler works, floor 5   | 67 fps            | 85 fps              |
| Catacomb, floor 8       | 66 fps            | 89 fps              |
| Deep hollows, floor 11  | 46 fps            | 58 fps              |
| Deep hollows, after fix | 49 fps (0.9)      | 64 to 68 fps (0.8)  |

The hollows' mazes put a wall face or top under nearly every pixel (wall height and shadow redraws were
ruled out by experiment), so the render scale came down: High 0.9, Medium 0.8.

Phase C (2026-12-10), the performance report per quality level: every biome and the sanctum,
Night, 1920 × 1080, the autopilot walking, an eight-second window after it starts. Mean frame rate,
with the 95th-percentile frame in brackets (the slow frames a player would feel):

| Floor                  | High (scale 0.9) | Medium (scale 0.8) | Low (scale 0.75) |
| ---------------------- | ---------------- | ------------------ | ---------------- |
| Old cellar, floor 2    | 58 (41) fps      | 82 (55) fps        | 103 (82) fps     |
| Boiler works, floor 5  | 70 (55) fps      | 89 (55) fps        | 120 (82) fps     |
| Catacomb, floor 8      | 70 (55) fps      | 83 (55) fps        | 109 (77) fps     |
| Deep hollows, floor 11 | 72 (55) fps      | 90 (55) fps        | 117 (78) fps     |
| The sanctum, floor 12  | 53 (41) fps      | 71 (55) fps        | 79 (55) fps      |

Targets held: High at least 45 and Medium at least 60 everywhere. The sculpted cave is cheaper than
the box walls it replaced (one mesh and one material instead of faces, caps, stubs and low caps), so
the hollows went from 49 to 72 fps on High. The sanctum is the heaviest floor: its star adds a
second light that is not the lantern, glowing runes and a moat that reflects.

What it took (round 2, 2026-12-09):

- Shadow maps are cached: redrawn only when the lantern moves more than 0.02 tiles or the game
  invalidates them after a turn. Wall faces, caps and props smaller than a hand cast no shadow; the
  bulb and the daylight grates cast none.
- Static props are merged into one mesh per material once a room is built (`world/merge.ts`).
- Only the lantern is a shadowed light. The face fill, the floor bottle's glow and the daylight
  pools are material glow or painted light, because every light costs a pass on every pixel.
- One puddle mirror per room, refreshed every other frame, with dust motes left out of it.
- FXAA instead of MSAA, and a render scale of 0.92 (High), 0.85 (Medium) or 0.75 (Low).
- Fur shells: High 6, Medium 4, Low none. Medium and Low have no mirrors.

## Phase B (2026-12-09)

### Play camera (owner fix before Phase B)

- The camera stays on the lantern's side of the hero: it leans up to 0.2 rad towards the light, and a
  camera-side fill (`withFill`, rim.ts) rises when the hero is backlit, so the face never goes black.
- `frameView` biases the framing towards lit and remembered tiles and pulls in fighting monsters, the pet
  and watchers in the glimpse ring; it draws in when less than 45% of the view is known. Measured void
  shares on the four re-rendered frames: fight 14%, eyes in the dark 18%, bag 14%, Day 0%.
- Low wall tops on the camera side carry the wall's coursing (rubble in the hollows) and a lit lip over
  open floor, so they read as low walls rather than dark slabs.

### Balance by simulation

Bots, harness and the locked tests are in `src/sim/`; method, every tuning value and its before/after
numbers are in [simulation.md](simulation.md). Expedition only; Classic is the original, bit for bit.
After the last change (Caver +5 and Tourist +4 starting strength, below), 180 seeds, cautious bot:

| Measure                    | Target              | Result                   |
| -------------------------- | ------------------- | ------------------------ |
| Median deepest floor       | 6 to 8              | 7 (mean 6.8, IQR 5 to 9) |
| Floor-3 stairs reached     | most seeds          | 87.8%                    |
| Runs won (out with Amulet) | under 10%           | 0%                       |
| Mean run length            | 30 to 45 minutes    | 33 minutes (1,297 turns) |
| Lantern refills            | about 1 per 1.5 fl. | 1 per 1.56 floors        |
| Oil out before floor 6     | rare                | 7.2%                     |
| Deaths by hunger           | under 5%            | 3.3%                     |

Caver and Mage trail the others (70% reach the floor-3 stairs, median floor 4.5 and 6): the pick-axe
hits for 1d2 and the Mage's staff is weak. Raised with the owner, not tuned.

**Carrying.** Capacity is `5 × (strength + level)` (`hack.c` weight rule). The Caver's ice box and the
Tourist's larder filled their packs to the last unit in Expedition, so neither could lift a bottle on
floor 1 (the walk-through test caught it). Expedition gives the Caver +5 and the Tourist +4 starting
strength; below 16, strength changes nothing else in a fight here.

### Places, states and the Amulet

- Shops: shelves on every free wall with goods by kind, a counter with a bell and ledger inside the door,
  a low A-frame board outside it (a hanging sign sat between camera and room), a warm lamp. The vault's
  hoard, honeycomb, morgue stones, swamp reeds and pools, zoo straw. Found traps only, eight models.
- Monster states: a disguised mimic shows the item it pretends to be; hidden creatures stay unseen;
  invisible ones need the sight for them; the long worm's tail is drawn segment by segment; the Wizard's
  doubles wear the body they pass for; ghosts wear the coat their hero died in (from the tombstone).
- The sanctum in the last maze is a two-tile chamber, so it gets a compact dais (no stone ring). The
  Amulet moment: the hero turns to the camera and lifts it, the violet light dies over two seconds, the
  camera draws in, and only the lantern is left.

### Journal, saves, sound, settings, walk-through

- `game/chronicle.ts` keeps the Journal, the run save (every 40 turns, each floor, pause and the end) and
  bones. Permadeath: a finished run clears its save; Relaxed keeps a checkpoint every five floors.
- The Journal: Bestiary with a turntable per creature met (own small renderer, every creature scaled to
  one size on the plinth), Discoveries, Tombstones (with the hero's portrait), Ghosts.
- Sound is synthesised (`src/audio/`), started on the first key press; it has been checked against a
  fake AudioContext only, not yet by ear.
- Settings: Picture, Play, Sound; every change applies at once. Camera rotation is left out (decided:
  the fixed camera keeps every view composed). Gentle scares drop the sting and the lunge.
- The walk-through (`game/tutorial.ts`) is offered once before the first run: a hand-made two-room
  cellar on the real engine, six coached steps, skippable. `tutorial.test.ts` plays it to the stairs.

### Workbench

`?game&play=1` with `depth=N`, `goto=shop|vault|amulet|ghost` (stages the hero; for `amulet` the hound
and the Wizard are removed as if beaten), `journal=sample` (a fixture Journal for review), `keep=1`.

## Phase C (2026-12-10)

### The owner's must-fix items

- **Deep hollows** (`render/world/cave.ts`, `cave-dress.ts`): the rock is a distance field built from
  the tile map (distance to open floor, a blended height per tile, crowns, strata and lumps from a
  seeded 3D noise), meshed with the creature kit's surface nets at four samples a tile and shaded
  triplanar (strata on the faces, worn grit on the crowns, wet and darker at the foot, specks of
  glowing lichen). Rock never reaches past 0.2 into an open tile. Where the camera's cut opens tall
  rock, a lid shaped like the rock's own slice closes it. The memory layer's edge is wobbled for
  rock (`withMemory(material, { ragged: true })`) so the unexplored frontier is not a ruler line.
  The dressing follows the rock, not rooms (most hollows floors are mazes with no rooms at all):
  wet stalagmites at the rock's foot and on its crowns, crystals and fungus spaced so a passage
  never goes long without a light (the two nearest known ones carry real lights), and a stream
  that crosses the floor under the rock, picked from eight meanders to avoid stairs, doors and the
  sanctum.
- **Sanctum** (`render/world/sanctum.ts`): built on the engine's plan (`SANCTUM_CENTRE`; chamber
  2 × 1, a ring of wall, the moat, the causeway door on the east). The light is a star in three
  turning rings with motes and a beam; runes are a shader script of four-stroke glyphs. `quench(t)`
  sends the runes out in a wave from the middle, gutters and shrinks the core, drops the rings flat
  round the Amulet's place, drains the beam and the moat's glow, and the light to zero. Coming back
  after the Amulet is gone, the sanctum stays dark.
- **Catacomb**: the "black sticks" were roots hanging from a ceiling that is never drawn. They now
  break through the top of the north wall and trail down its face (`wallRoots`). The speckle was
  the cut's dithered edge, now a clean edge in every biome.
- **Ghost**: the hero model's contact-shadow quad took the ghost's veil and drew as a pale square;
  ghosts now float without it.
- **Shopkeeper**: the counter stood on the keeper's own post, so only a head showed. It now stands
  beside the post against the wall (low, with ledger, scales, coin dish and bell), and the shop's
  light is an oil lamp on the counter in front of the keeper. Eyes changed from pale blue (which
  glowed like goggles) to brown.
- **Eyes in the dark** (`faceTheSubject` in `game/run.ts`): standing still with a foe close by or
  eyes at the rim of the light, the hero turns to it but never further round than side-on, and
  when it is up the screen the camera swings up to 0.5 rad to that side. Under a helmet's brim a
  true profile still hid the face, hence the three-quarter cheat.

### Integration

- Daily Dungeon through the kit (`context.daily`), results to the Hall with stats, XP milestones,
  the Daily flag and a receipt line on our own results card; the Daily share (`game/daily-share.ts`):
  title, number, floor and points, and one square per floor (left behind, where it ended, where the
  Amulet was lifted, not reached).
- Achievements as the kit's packages (`meta/packages.ts`, from the 12 badges; installed the moment
  they are earned) and three cron goals in the manifest (floors walked, names learned, Dailies).
- `demo` is the attract loop (the hero walks in, the pet noses the floor, red eyes open at the rim
  of the light, the hero turns to them); `poster` renders the same room at that moment, off screen,
  once, at the canvas's own pixel size and aspect. It clears any scale the Hall left on the
  canvas's context after painting its stand-in, so the picture fills the canvas at every size and
  pixel ratio (`e2e/poster.spec.ts` checks five sizes).
- The pause item is named "Game settings": the Hall lists its own Settings beside it.

### A gap found and closed

The docs writer found that the action bar and the bag strip did not answer clicks, and that no key
or button reached zap, put on, remove, apply, throw, engrave or pay: rings and wands could not be
used and shops could not be paid. All are wired now (`game/commands.ts`, `ui/prompts.ts`): the bag's
item pages offer them, a "Which way?" panel asks for directions, Pay shows when a keeper is owed,
and the vault guard's question is a dialog that cannot be dismissed, so the run cannot lock up.

### Tests

- Unit and engine suites (vitest): see the count in the checkpoint report; run once at the end.
- Playwright (`playwright.config.ts`, `e2e/`, workbench on port 5301, one worker): the walk-through
  by mouse, a keyboard-only run, the bag and labelling, a shop purchase, a death and its results
  card, the Daily share, both exits, and the poster filling its canvas at five sizes.
- The e2e engineer found one real bug: the walk-through's first click on the floor did nothing,
  because its hand-made floor began with nothing remembered and the path-finder walks remembered
  ground only. The floor now remembers what the hero sees from the stairs.

### Kit candidates (not made)

- An off-screen poster helper (render a scene at the poster's size, copy it once, breathe it in a
  2D canvas): Deeds & Dice and Deepwick both carry the same twenty lines.
- A share-grid helper for "one cell per stage reached" runs (floors, holes, levels).

## Decisions log

| Date       | Decision                                                                                                                                                    | Why                                                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-08 | Creatures and the hero's body are sculpted from blended distance shapes, meshed with surface nets and skinned automatically (`src/render/sculpt/`).         | Primitive stacks read as toys; one seamless body per creature reads as alive and scales to 56 monsters by description. See ADR 0002. |
| 2026-12-08 | Fur is shell fur sampled by position (triplanar), with a per-part bare-skin mask.                                                                           | Works on any sculpt without UVs; ears, noses, paw pads and the rat's tail stay bare.                                                 |
| 2026-12-08 | The hero's face, hair and hats stay crafted rigid parts on the head bone.                                                                                   | Faces need crisp features the distance field would blur.                                                                             |
| 2026-12-08 | Memory layer drawn inside the environment materials, not as a post effect.                                                                                  | Monsters never use those materials, so nothing alive can show in memory.                                                             |
| 2026-12-08 | Pets and monsters keep their original stats; renamed for display: jackal → tunnel hound.                                                                    | Jackal is not a trademark, but "tunnel hound" fits the cellar and the pre-teen horror tone.                                          |
| 2026-12-09 | Hero bodies bind in an A-pose; skin weights blend only between bones that share a joint, near that joint.                                                   | Round 1's pale triangle between hand and lantern was flesh stretched from the hip to the raised arm.                                 |
| 2026-12-09 | The Hunter wears a hooded leather cloak and carries the bow; no feathered headband.                                                                         | The headband read as a stereotype (architect review).                                                                                |
| 2026-12-09 | Monster eyes glow a little in total darkness and carry a camera-facing halo tied to the eyeshine.                                                           | So the first read of a monster beyond the light is two eyes.                                                                         |
| 2026-12-09 | Day's grate light is a painted, barred pool under a dusty beam, not a spotlight.                                                                            | Same look for a fraction of the cost; Day now runs as fast as Night.                                                                 |
| 2026-12-09 | Never-seen tiles are discarded in play, not drawn black.                                                                                                    | Drawn black they still occluded: an unexplored tunnel wall hid the hero standing in front of it.                                     |
| 2026-12-09 | Tall wall tops are cut with the walls, and a stub lid appears at cut height exactly where a top is cut; door frames are cut too.                            | A cut wall read as a hollow shell with its lid floating over the hero; a door frame stood alone at full height.                      |
| 2026-12-09 | The way up is a ladder against the north side of its tile, not a flight on it.                                                                              | The hero always starts on that tile; a flight hid them from the camera.                                                              |
| 2026-12-09 | Moves are tweened tile to tile from the move's own origin.                                                                                                  | A body running late cut corners through walls and carried the lantern into the masonry.                                              |
| 2026-12-09 | The slice ends at the floor-3 stairs with its own card, not a tombstone and not a win.                                                                      | Honest progression: the run is complete for now, not lost and not won.                                                               |
| 2026-12-09 | The camera leans to the lantern's side and lights the hero from the camera when backlit.                                                                    | Owner: the hero went black between the camera and the light on floor 3.                                                              |
| 2026-12-09 | Expedition: Caver +5 and Tourist +4 starting strength.                                                                                                      | Their kits filled the pack; neither could pick up the walk-through's bottle.                                                         |
| 2026-12-09 | Bestiary notes describe only what the engine does.                                                                                                          | The first draft promised tricks that do not exist (riddles, polite words).                                                           |
| 2026-12-09 | No camera rotation.                                                                                                                                         | The fixed camera keeps every view composed and the cutaway predictable.                                                              |
| 2026-12-10 | The Deep hollows' rock is one sculpted mesh per floor (a distance field from the tile map, surface nets, triplanar rock), not tile walls (`world/cave.ts`). | The owner's must-fix: no box silhouettes. Rock never reaches a tile's centre, so the engine's walls and the picture agree.           |
| 2026-12-10 | The wizard's sanctum is a bespoke model on the engine's plan (`world/sanctum.ts`); the cave's rock leaves its wall ring open for it.                        | The owner's must-fix: a crafted room and an otherworldly light that visibly dies, not shapes over blocks.                            |
| 2026-12-10 | Standing still with something to face, the hero turns to it but never further than side-on, and the camera swings up to 0.5 rad to that side.               | The owner's must-fix: a threat up the screen showed only the hero's back; under a helmet's brim a true profile hid the face too.     |
| 2026-12-10 | The camera's wall cut has a clean edge, not a dithered one.                                                                                                 | The dither read as speckle noise on cut stone (owner's must-fix).                                                                    |

## Places: traps, shops, vaults, mazes (engine/places, 2026-12-09)

Verified against `hack.mklev.c`, `hack.mkmaze.c`, `hack.mkshop.c`, `hack.shk.c`, `hack.trap.c`,
`hack.vault.c`, `hack.search.c` and `hack.do.c`. Rules ported with `file:line` comments in the code.

- **Eight traps** (`def.trap.h`): bear, arrow, dart, trap door, teleporter, pit, sleeping gas, piercer;
  the ninth number is a mimic, which is a monster here. Piercers need floor 4, mimic-traps floor 9. A
  trap found again is escaped one time in five (never a pit). Search finds an adjacent trap one in
  eight (`hack.search.c:159`), a piercer drops at once.
- **Trap doors** drop 1 floor, then 1 more each time a 1-in-4 roll succeeds, capped at floor 29
  (`hack.trap.c:160`). The cap keeps the Amulet's floor reachable only by its own stairs; shorter runs
  cap one floor short of their last. With no stairs below, or at the cap, a rock falls instead.
- **Mazes** start at floor `rn1(3, 26)` (26 to 28), rolled for every floor. They have **no down
  stairs** in the original (`xdnstair = 0`), so the dungeon ends at the first maze. `MAXLEVEL` is 40 and
  the Amulet lies on the first maze made at floor 30 or deeper (`flags.made_amulet`), a floor the
  original lets you reach only by level teleport, and `level_tele` kills below 29 without fire
  resistance (`hack.trap.c:500`). Deepwick gives every maze floor but the last stairs down, so Classic
  can be walked.
- **The sanctum**: a 6 x 5 moat ring of water, a wall ring and a 2-square chamber at the floor's
  centre, the Amulet on the first square under a sleeping hell hound, the Wizard on the second. The
  maze is carved from just outside the moat. Expedition and Daily scale the maze start to floors 9 to
  11 and the sanctum to floor 12, with a causeway and a door on the east side (our addition, so a run
  without levitation is winnable); Classic keeps the sealed moat.
- **Shops** exist on floors 2 to 19 when `rn2(depth) < 3`: the first lit room with one door and no
  stairs. Kinds by the original odds in a hundred: rings 3, wands 3, weapons 5, food 5, scroll shop 10,
  potions 10, armour 14, general 50 (a big room never takes the wand shop). The keeper has
  `1000 + 30 * rnd(100)` gold and stands just inside the door; the row or column by the door is left
  empty. Mimics replace stock with chance `depth` in a hundred.
- **Prices** are the original's per-class `rnd` rules, but fixed per item (the original rolls anew on
  every call, so one object has many prices). Selling pays half the price, a third from an angry keeper,
  nothing beyond his cash, and only for what the shop deals in (a general store takes anything).
- **Theft**: leaving the shop room with a bill (stairs, a trap door or a teleport count) makes the bill
  `robbed`; the keeper then follows 2 times in 3 (1 in 3 for a general store). In the original a
  following keeper only nags and blocks; he turns hostile when struck (`setmangry`), not for the theft.
- **Vault** (`hack.mklev.c:180`): a 2 x 2 room with no door, at most when there are 10 or fewer rooms,
  two times in three; gold `rnd(depth * 100) + 50` on each square; one time in three a hidden niche
  elsewhere holds a once-only teleporter into it. A hero inside for 50 turns is visited by a guard who
  asks a name; "Croesus" or "Kroisos" sends him away, any other makes him dig toward the nearest
  corridor and wait until the hero has dropped all gold and follows.
- **Zoo** (floor 7+, 1 in 7), **beehive** (10+, 1 in 5), **morgue** (12+, 1 in 6), **swamp** (19+,
  1 in 6; eels in the water). Entering a zoo, morgue or swamp announces it once, wakes the floor's
  sleepers (a third of them for a zoo) and ends the special room (`hack.shk.c:300`).
