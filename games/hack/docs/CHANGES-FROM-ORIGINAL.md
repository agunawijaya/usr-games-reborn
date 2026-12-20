# Changes from the original

Deepwick is reborn from `hack` (Jay Fenlason, Andries Brouwer; BSD distribution, CWI licence, see
`LICENSES/`). This file lists every place where Deepwick departs from the original on purpose: names,
rules and presentation. It is a **draft at checkpoint 1** (Phase A); Phase B completes it.

## Roles

| Original              | Deepwick | Why                                                       |
| --------------------- | -------- | --------------------------------------------------------- |
| Tourist               | Tourist  | kept                                                      |
| Speleologist          | Caver    | plainer word for the same caver kit                       |
| Fighter               | Brawler  | says how they fight                                       |
| Knight                | Knight   | kept                                                      |
| Cave-man / Cave-woman | Hunter   | one name for everyone; a bow and a hood instead of a club |
| Wizard                | Mage     | our own wording                                           |

## Monsters

Generated from `src/data/names.ts` (the name table is the single source; the tests check every
original monster has an entry).

| Original        | Deepwick         | Why                                                                        |
| --------------- | ---------------- | -------------------------------------------------------------------------- |
| jackal          | tunnel hound     | friendlier all-ages animal; still the weak pack runner of the first floors |
| homunculus      | pocket sprite    | unfamiliar word for ten-year-olds; same small biting pest                  |
| nymph           | thief fairy      | all-ages; keeps the steal-and-vanish role                                  |
| piercer         | spike dropper    | tabletop-RPG flavour; our own creature with the same role                  |
| quasit          | mischief sprite  | tabletop-RPG flavour; our own creature with the same role                  |
| quivering blob  | wobbly blob      | our own wording                                                            |
| violet fungi    | violet fungus    | the original name is already a plural; ours is singular                    |
| gelatinous cube | jelly block      | tabletop-RPG flavour; our own creature with the same role                  |
| owlbear         | thornback bear   | tabletop-RPG flavour; our own creature with the same role                  |
| rust monster    | rust nibbler     | tabletop-RPG flavour; our own creature with the same role                  |
| leocrotta       | stag lion        | tabletop-RPG flavour; our own creature with the same role                  |
| umber hulk      | gloom digger     | tabletop-RPG flavour; our own creature with the same role                  |
| xorn            | wall slipper     | tabletop-RPG flavour; our own creature with the same role                  |
| xan             | sting fly        | tabletop-RPG flavour; our own creature with the same role                  |
| zruty           | ridge brute      | tabletop-RPG flavour; our own creature with the same role                  |
| ettin           | two-headed giant | tabletop-RPG flavour; our own creature with the same role                  |
| lurker above    | ceiling lurker   | tabletop-RPG flavour; our own creature with the same role                  |
| nurse           | healing fairy    | all-ages; keeps the heal-you-for-a-price role                              |
| trapper         | floor trapper    | tabletop-RPG flavour; our own creature with the same role                  |
| purple worm     | great mauve worm | tabletop-RPG flavour; our own creature with the same role                  |
| demon           | ember fiend      | all-ages wording for the dungeon bruiser                                   |
| hell hound      | ember hound      | all-ages wording; same fire-breathing guard of the Amulet                  |

## Objects

Names that differ only in capitalisation or the British spelling of _armour_ are not listed.

| Original                              | Deepwick                    | Why                                                          |
| ------------------------------------- | --------------------------- | ------------------------------------------------------------ |
| tripe ration (food)                   | pet ration                  | plainer word; it is mostly for pets                          |
| crysknife (weapon)                    | dusk knife                  | the original name comes from a later novel                   |
| expensive camera (tool)               | flash camera                | says what it does; the price joke is gone                    |
| ice box (tool)                        | ice chest                   | our own wording                                              |
| can opener (tool)                     | tin opener                  | matches the food it opens                                    |
| enormous rock (rock)                  | huge boulder                | our own wording                                              |
| elven cloak (armour)                  | forest cloak                | later-fantasy flavour; same quiet cloak                      |
| restore strength (potion)             | Potion of Restored Strength | our own wording                                              |
| booze (potion)                        | Potion of Fizzy Tonic       | no alcohol in an all-ages game; still confuses               |
| monster detection (potion)            | Potion of Far Sensing       | our own wording                                              |
| object detection (potion)             | Potion of Treasure Sense    | our own wording                                              |
| gain strength (potion)                | Potion of Might             | our own wording                                              |
| gain level (potion)                   | Potion of Growth            | our own wording                                              |
| extra healing (potion)                | Potion of Great Healing     | our own wording                                              |
| enchant armor (scroll)                | Scroll of Armour Charm      | our own wording                                              |
| destroy armor (scroll)                | Scroll of Armour Ruin       | our own wording                                              |
| confuse monster (scroll)              | Scroll of Muddling          | our own wording                                              |
| scare monster (scroll)                | Scroll of Fright            | our own wording                                              |
| blank paper (scroll)                  | Blank Scroll                | our own wording                                              |
| remove curse (scroll)                 | Scroll of Uncursing         | our own wording                                              |
| enchant weapon (scroll)               | Scroll of Weapon Charm      | our own wording                                              |
| damage weapon (scroll)                | Scroll of Weapon Wear       | our own wording                                              |
| create monster (scroll)               | Scroll of Summoning         | our own wording                                              |
| genocide (scroll)                     | Scroll of Banishing         | all-ages wording for wiping out one kind of monster          |
| gold detection (scroll)               | Scroll of Gold Sense        | our own wording                                              |
| food detection (scroll)               | Scroll of Food Sense        | our own wording                                              |
| magic mapping (scroll)                | Scroll of Mapping           | our own wording                                              |
| amnesia (scroll)                      | Scroll of Forgetting        | our own wording                                              |
| fire (scroll)                         | Scroll of Flame             | our own wording                                              |
| punishment (scroll)                   | Scroll of Heavy Chains      | our own wording                                              |
| secret door detection (wand)          | Wand of Hidden Doors        | our own wording                                              |
| create monster (wand)                 | Wand of Summoning           | our own wording                                              |
| slow monster (wand)                   | Wand of Slowing             | our own wording                                              |
| speed monster (wand)                  | Wand of Hurrying            | our own wording                                              |
| undead turning (wand)                 | Wand of Spirit Turning      | our own wording                                              |
| polymorph (wand)                      | Wand of Shapeshifting       | our own wording                                              |
| cancellation (wand)                   | Wand of Cancelling          | our own wording                                              |
| make invisible (wand)                 | Wand of Vanishing           | our own wording                                              |
| magic missile (wand)                  | Wand of Magic Bolts         | our own wording                                              |
| cold (wand)                           | Wand of Frost               | our own wording                                              |
| death (wand)                          | Wand of Doom                | all-ages wording; the strongest ray                          |
| adornment (ring)                      | Ring of Charm               | our own wording                                              |
| teleportation (ring)                  | Ring of Blinking            | our own wording                                              |
| regeneration (ring)                   | Ring of Mending             | our own wording                                              |
| see invisible (ring)                  | Ring of Seeing Unseen       | our own wording                                              |
| stealth (ring)                        | Ring of Quiet Steps         | our own wording                                              |
| levitation (ring)                     | Ring of Floating            | our own wording                                              |
| poison resistance (ring)              | Ring of Poison Warding      | our own wording                                              |
| aggravate monster (ring)              | Ring of Loud Presence       | our own wording                                              |
| fire resistance (ring)                | Ring of Fire Warding        | our own wording                                              |
| cold resistance (ring)                | Ring of Frost Warding       | our own wording                                              |
| protection from shape changers (ring) | Ring of True Form           | our own wording                                              |
| conflict (ring)                       | Ring of Discord             | our own wording                                              |
| gain strength (ring)                  | Ring of Might               | our own wording                                              |
| increase damage (ring)                | Ring of Sharp Blows         | our own wording                                              |
| teleport control (ring)               | Ring of Blink Control       | our own wording                                              |
| dead lizard (food)                    | dried lizard                | a lizard keeps for ever, so "dried" fits; softer than "dead" |
| dead human (food)                     | traveller's remains         | softer wording than "dead"                                   |
| dead giant ant (food)                 | giant ant remains           | softer wording than "dead"                                   |
| dead giant bat (food)                 | bat remains                 | softer wording than "dead"                                   |
| dead centaur (food)                   | centaur remains             | softer wording than "dead"                                   |
| dead dragon (food)                    | dragon remains              | softer wording than "dead"                                   |
| dead floating eye (food)              | floating eye remains        | softer wording than "dead"                                   |
| dead freezing sphere (food)           | freezing sphere remains     | softer wording than "dead"                                   |
| dead gnome (food)                     | gnome remains               | softer wording than "dead"                                   |
| dead hobgoblin (food)                 | hobgoblin remains           | softer wording than "dead"                                   |
| dead stalker (food)                   | stalker remains             | softer wording than "dead"                                   |
| dead jackal (food)                    | tunnel hound remains        | softer wording than "dead"                                   |
| dead kobold (food)                    | kobold remains              | softer wording than "dead"                                   |
| dead leprechaun (food)                | leprechaun remains          | softer wording than "dead"                                   |
| dead mimic (food)                     | mimic remains               | softer wording than "dead"                                   |
| dead nymph (food)                     | thief fairy remains         | softer wording than "dead"                                   |
| dead orc (food)                       | orc remains                 | softer wording than "dead"                                   |
| dead purple worm (food)               | great mauve worm remains    | softer wording than "dead"                                   |
| dead quasit (food)                    | mischief sprite remains     | softer wording than "dead"                                   |
| dead rust monster (food)              | rust nibbler remains        | softer wording than "dead"                                   |
| dead snake (food)                     | snake remains               | softer wording than "dead"                                   |
| dead troll (food)                     | troll remains               | softer wording than "dead"                                   |
| dead umber hulk (food)                | gloom digger remains        | softer wording than "dead"                                   |
| dead vampire (food)                   | vampire remains             | softer wording than "dead"                                   |
| dead wraith (food)                    | wraith remains              | softer wording than "dead"                                   |
| dead xorn (food)                      | wall slipper remains        | softer wording than "dead"                                   |
| dead yeti (food)                      | yeti remains                | softer wording than "dead"                                   |
| dead zombie (food)                    | zombie remains              | softer wording than "dead"                                   |
| dead acid blob (food)                 | acid blob remains           | softer wording than "dead"                                   |
| dead giant beetle (food)              | giant beetle remains        | softer wording than "dead"                                   |
| dead cockatrice (food)                | cockatrice remains          | softer wording than "dead"                                   |
| dead dog (food)                       | large dog remains           | softer wording than "dead"                                   |
| dead ettin (food)                     | two-headed giant remains    | softer wording than "dead"                                   |
| dead fog cloud (food)                 | fog cloud remains           | softer wording than "dead"                                   |
| dead gelatinous cube (food)           | jelly block remains         | softer wording than "dead"                                   |
| dead homunculus (food)                | pocket sprite remains       | softer wording than "dead"                                   |
| dead imp (food)                       | imp remains                 | softer wording than "dead"                                   |
| dead jaguar (food)                    | jaguar remains              | softer wording than "dead"                                   |
| dead killer bee (food)                | killer bee remains          | softer wording than "dead"                                   |
| dead leocrotta (food)                 | stag lion remains           | softer wording than "dead"                                   |
| dead minotaur (food)                  | minotaur remains            | softer wording than "dead"                                   |
| dead nurse (food)                     | healing fairy remains       | softer wording than "dead"                                   |
| dead owlbear (food)                   | thornback bear remains      | softer wording than "dead"                                   |
| dead piercer (food)                   | spike dropper remains       | softer wording than "dead"                                   |
| dead quivering blob (food)            | wobbly blob remains         | softer wording than "dead"                                   |
| dead giant rat (food)                 | giant rat remains           | softer wording than "dead"                                   |
| dead giant scorpion (food)            | scorpion remains            | softer wording than "dead"                                   |
| dead tengu (food)                     | tengu remains               | softer wording than "dead"                                   |
| dead unicorn (food)                   | unicorn remains             | softer wording than "dead"                                   |
| dead violet fungi (food)              | violet fungus remains       | softer wording than "dead"                                   |
| dead long worm (food)                 | long worm remains           | softer wording than "dead"                                   |
| dead xan (food)                       | sting fly remains           | softer wording than "dead"                                   |
| dead yellow light (food)              | yellow light remains        | softer wording than "dead"                                   |
| dead zruty (food)                     | ridge brute remains         | softer wording than "dead"                                   |

## Rules

- **Lantern oil (new, owner-approved).** The lantern burns oil every turn; as it runs low the light's radius
  shrinks from 5 tiles to 1, then the lantern goes out. Flasks of oil refill it. The original has no light
  resource; its lit rooms and dark corridors are kept underneath.
- **Remains, not corpses.** Edible remains of a defeated monster are called remains and drawn as a small
  heap of dust and rags.
- **The pet** may be a dog or a cat, and the player names it (the cat uses the dog's numbers). The original
  has no tameness counter, only a hunger clock that confuses and then kills a starving dog; Deepwick adds
  tameness (10, +1 per meal up to 20, −1 per 30 turns once hungry) and a starving pet goes wild instead of
  dying. Walking into your pet swaps places with it; the original attacks it.
- **Picking up** follows the original's weight rule (`hack.c:490`): lift part of a stack if only some
  fits, otherwise nothing; an over-loaded hero collapses under the load as in `domove`.
- **Limited monster memory.** A monster that loses sight of the hero chases the last seen spot and then
  forgets after a set number of turns (smart 20, animals 10, mindless 3); the original's monsters track
  the hero exactly. A monster sees the hero when adjacent, or within the lantern's radius + 2 with a clear
  line. The table per monster is in NOTES.md.
- **Monster movement** toward a remembered spot takes the first step of a shortest path instead of the
  original's track following.
- **The vertical slice** ends at the stairs below floor 3 with a plain end card ("The stairs keep
  going"); the full Expedition goes deeper in Phase B.

## Things and creatures (2026-12-09)

- **Leaving the dungeon.** As in the original (`hack.do.c:200`), the up stairs on the first floor are
  always open; only the score differs, and carrying the real Amulet doubles it. The earlier slice
  refused to leave without the Amulet.
- **Engraving.** The ward word is LUMEN (the original's word is a Tolkien name). It is respected where
  the original respects its own: a creature beside the hero flees, and a hostile one will not step on it.
- **Pick-axe digging** is a job the interface keeps applying, one `apply` per turn, because the engine
  has no multi-turn occupation; the effort carries over, as `dig_effort` does.
- **Wishing** takes the wished object as a key from the interface (`wish`), since the engine never
  reads English; a wished Amulet is the copy, as in the original.
- **Teleport control** takes the chosen square through a free `chooseTeleport` action.
- **The Wizard's double.** In the original the call that makes it names the Wizard's own square and
  always fails; Deepwick puts the double on the nearest free square.
- **A thief fairy seducing a hero out of armour** steals at once and the hero loses the armour's
  dressing time as a pause; the original steals when the pause ends.
- **Rays fired while the hero is swallowed** kill the swallower when its hit points run out (the
  original leaves it standing with none).
- **A hole dug in the floor** stays as a trap door on the old floor.

## Floors, places and balance (Phase B, 2026-12-09)

- **Expedition and Daily** are twelve floors: mazes from floor 9 to 11, the sanctum on 12. Their balance
  is tuned in `engine/tuning.ts` by simulation (`docs/simulation.md`): more starting health, capped early
  monsters, oil and food on every floor, and Caver +5 / Tourist +4 starting strength so their full packs
  can still take a bottle. **Classic is the original**, every value and every die roll.
- **Maze floors have stairs down** (all but the last); the original's first maze ends the dungeon.
- **The sanctum has a causeway and a door** in Expedition and Daily, so a run without levitation can be
  won; Classic keeps the sealed moat.
- **Prices are fixed per item** (the original rolls a new price on every look).
- **Swamp water is a pool you cannot step into** (the original lets you walk in and drown).
- **One sanctum per game**: deeper floors in Classic are plain mazes.
- **The walk-through** is our own small cellar; the original has no tutorial.
- **Ghosts** wear the look of the hero they were; jump scares (a mimic opening, a spike dropper
  falling) can be made Gentle in Settings.

## Presentation

- Every message line is our own wording; no text from `rumors`, `data`, `help`, `hh` or the original's
  messages is used.
- The map is a 3D cellar seen from above, in Night (dark) and Day (light) looks, instead of a terminal grid.
- Unidentified items show this run's appearance and the player's own label; identifying reveals the name.
- The deepest floors are drawn as a natural cave: the maze's walls are sculpted rock, with stalagmites,
  glowing crystals and fungus, and an underground stream that is scenery only (it is walked through like
  floor). The rules are the maze's, tile for tile.
- The Amulet's chamber is drawn as a carved sanctum around the original's wall ring and moat, with a
  light of its own that dies when the Amulet is lifted. The original had no such light; it is a
  presentation of the moment, and changes nothing in play.
- Every command the original reached with a letter is reachable here with a key and with the mouse:
  the action bar, the bag's item pages and a "Which way?" panel for directions. The vault guard's
  question and the shopkeeper's bill are answered in small dialogs.
