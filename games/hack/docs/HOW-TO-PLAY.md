# How to play Deepwick

## Goal

Go down into the dungeon, learn what its unknown things are, and get back out alive. The best runs reach the Amulet of Yendor, carry it up the stairs and climb out into daylight.

## Modes

| Mode       | What changes                                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Expedition | Twelve floors and back, about forty minutes. Monsters are tuned to be learned, with extra hit points, oil and food on the first floor. |
| Classic    | Forty floors, with the balance of the 1982 original. Saved between visits.                                                             |
| Daily #N   | Today's dungeon, the same for everyone. Twelve floors. Numbered from 1 on 1 September 2026. Relaxed is not available.                  |

**Relaxed** (for Expedition and Classic only): a checkpoint every five floors. If you fall, you resume from your last checkpoint. Relaxed runs do not count towards the Daily.

## The screen

- **Messages** (top left): the newest line is the largest, with the two before it above.
- **Floor card** (top right): the floor you are on, out of how many, the mode and the turn number, and a mini-map of the places you remember. The stairs down appear once you have seen them.
- **Hero panel** (bottom left): your portrait, name, role and level.
- **Meters**: Health (hit points), Hunger (Fed, Peckish, Hungry or Weak) and Lantern oil (a percentage).
- **Bag strip**: six slots. Click one (or press its number in the bag) to open the bag on it.
- **Action bar**: up to five buttons for what you can do on this square, each with its key.

## Controls

Keys are fixed in this version.

| Action                     | Keyboard                                                              | Mouse                                     | Touch                          |
| -------------------------- | --------------------------------------------------------------------- | ----------------------------------------- | ------------------------------ |
| Move one step              | `h` `j` `k` `l` `y` `u` `b` `n`, or arrow keys, or numeric keypad 1–9 | Click a floor tile to walk there          | Tap a floor tile to walk there |
| Fight                      | Move into the monster                                                 | Click the monster beside you              | Tap the monster                |
| Wait a turn                | `.`                                                                   | —                                         | —                              |
| Pick up                    | `,` or `g`                                                            | **Pick up** on the action bar             | Tap **Pick up**                |
| Search for hidden doors    | `s`                                                                   | **Search** on the action bar              | Tap **Search**                 |
| Go down / climb up         | `>` / `<`                                                             | **Go down** on the action bar             | Tap **Go down**                |
| Pay the shopkeeper         | `p`                                                                   | **Pay** on the action bar (when you owe)  | Tap **Pay**                    |
| Open or close the bag      | `i` (Esc closes)                                                      | **Bag**, or click a slot in the bag strip | Tap **Bag** or a slot          |
| Move through the bag       | Arrow keys; `1`–`9` picks a slot                                      | Click an item                             | Tap an item                    |
| Drink, read, eat           | `q`, `r`, `e`                                                         | The action on the item's page             | Tap the action                 |
| Wield, wear, take off      | `w`, `W`, `T`                                                         | The action on the item's page             | Tap the action                 |
| Zap a wand                 | `z`, then a direction                                                 | **Zap**, then a direction                 | Tap **Zap**, then a direction  |
| Put on or remove a ring    | `P` / `R`                                                             | **Put on** / **Remove**                   | Tap the action                 |
| Use a tool                 | `a` (some tools then ask a direction)                                 | **Apply**                                 | Tap **Apply**                  |
| Throw                      | `t`, then a direction                                                 | **Throw**, then a direction               | Tap **Throw**                  |
| Write in the dust          | `E`                                                                   | **Engrave** on the item's page            | Tap **Engrave**                |
| Fill the lantern           | `f`                                                                   | **Fill the lantern**                      | Tap the action                 |
| Label an unknown item      | `#`                                                                   | **Label**                                 | Tap **Label**                  |
| Drop an item               | `d`                                                                   | **Drop**                                  | Tap **Drop**                   |
| Pause                      | Esc                                                                   | **Pause** (top right)                     | Tap **Pause**                  |
| Play again (results)       | `R`                                                                   | **Play again**                            | Tap **Play again**             |
| Back to the Hall (results) | `H`                                                                   | **Back to the Hall**                      | Tap **Back to the Hall**       |

Notes on the table:

- **Quick item keys.** Outside the bag, `q`, `r`, `e`, `f`, `z`, `P`, `R`, `a` and `t` open the bag on the first item they fit; inside it they act on the item you have chosen.
- **Directions.** When an action needs a direction, a small "Which way?" panel asks: press a movement key, click a tile in line with you, `<` or `>` for up or down where that makes sense, or Esc to change your mind.

### Action bar buttons

| Button  | Key | Shown when                                                               |
| ------- | --- | ------------------------------------------------------------------------ |
| Pick up | `,` | Something lies on your square. It is the main action there.              |
| Go down | `>` | You can go down from here. Main action when nothing is there to pick up. |
| Pay     | `p` | You owe a shopkeeper standing beside you.                                |
| Search  | `s` | Always.                                                                  |
| Bag     | `i` | Always. Reads **Close bag** while the bag is open.                       |

## Rules in brief

1. **Moving and fighting.** Step into a creature to attack it. Creatures act after you, so every step is a choice.
2. **Searching.** `s` looks for hidden doors and corridors next to you. Searching is quicker to succeed in Expedition and Daily than in Classic. It can also find hidden traps, though more slowly.
3. **Stairs.** `>` goes down. `<` goes up. Going up from the first floor is the way out (see below).
4. **Hunger and food.** Hunger falls as you play. The meter reads Fed, Peckish, Hungry, then Weak. Eat with `e` before you reach Weak, because starving is dangerous.
5. **Lantern oil.** The lantern is your only reliable light. Its oil falls as you play, and the light shrinks as it runs low. Fill it from a flask of oil: select the flask in the bag and press `f`. An Expedition flask lasts about 220 turns; a Classic flask lasts 600.
6. **Unknown items.** A question mark in a slot's corner marks an item you have not identified. Use it to learn what it does, or label it with `#` so the next one of its kind is easier to recognise.
7. **Shops and paying.** Anything you pick up in a shop goes on your bill. Pay the shopkeeper with `p` (or **Pay**) before you leave; walk out owing and the shopkeeper will come after you. Selling works the other way: drop something in a shop and the shopkeeper offers gold for it.
8. **Traps.** Some traps are hidden until you search for them. Stepping on one hurts, so search before you walk into a quiet room.
9. **Your companion.** The dog (Kopi) or cat (Teh) follows you and can help in a fight. It walks out with you only if it is next to you when you escape.

```mermaid
flowchart LR
  you["You act<br/>move, search, use an item"] --> world["The world answers<br/>creatures move, oil burns, hunger ticks"]
  world --> check{"Still alive<br/>and still playing?"}
  check -- yes --> you
  check -- no --> results["Results card"]
```

## The Amulet and the climb home

The Amulet of Yendor lies deep in the dungeon, and it is often guarded by a fearsome hound. Pick it up with `,`. Carrying it changes how the run can end.

- To **climb out**, go `<` on the first floor. The way out is always open. You must not be carrying too much to climb: drop something heavy if the climb is refused.
- Walking out in **daylight** ends the run with the hero alive. Carrying the real Amulet out doubles the score.
- A **copy** of the Amulet is worth little. Only the real one doubles the score.

## Settings

Open Settings from the game menu or the pause menu. Changes apply at once and are saved.

| Setting                   | Options                                       | Default         |
| ------------------------- | --------------------------------------------- | --------------- |
| Appearance                | Follow the Hall · Night · Day                 | Follow the Hall |
| Quality                   | Auto · Low · Medium · High                    | Auto            |
| Motion                    | Follow the Hall · Reduced · Full              | Follow the Hall |
| Colour-blind marks        | On · Off (bottles and rings carry a shape)    | Off             |
| Scares                    | Full · Gentle (no jump scares, softer stings) | Full            |
| Walking speed             | Slow · Normal · Fast (click-to-walk)          | Normal          |
| Companion                 | Dog · Cat                                     | Dog             |
| Relaxed                   | On · Off (checkpoints; not for the Daily)     | Off             |
| Key letters on buttons    | On · Off                                      | On              |
| Master, Effects, Ambience | Sliders from 0 to 100                         | 80, 100, 70     |

Quality rebuilds the picture, so it takes effect at the next title screen.

## Scoring and badges

Your score is the sum of these parts, shown on the results card:

- **Experience**: four times the experience earned.
- **Gold**: gold gained during the run. A hero who dies keeps nine tenths of it.
- **Depth**: 50 for each floor reached, and extra for floors below the twentieth.
- **Gems, Amulet and companion**: counted only if you escape. Gems count at their value, and the companion counts for its health.
- **Doubled**: when you escape carrying the real Amulet, the whole sum is doubled.

The Journal keeps the badges you earn. There are twelve:

| Badge               | How to earn it                                                |
| ------------------- | ------------------------------------------------------------- |
| First steps         | Walk down to the second floor.                                |
| Five down           | Reach the fifth floor.                                        |
| Ten down            | Reach the tenth floor.                                        |
| The twelfth         | Reach the last floor of an Expedition.                        |
| Bottom of the world | Reach the fortieth floor in Classic.                          |
| All sorts           | Learn the true name of a potion, a scroll, a wand and a ring. |
| Best friend         | Bring your companion home safe.                               |
| The Amulet          | Pick up the Amulet of Yendor.                                 |
| Out alive           | Climb out into daylight with the Amulet.                      |
| Ghost hunter        | Lay your own ghost to rest.                                   |
| Lights out          | Leave a floor with your lantern burnt dry.                    |
| Daily regular       | Finish three Daily Dungeons, in your own time.                |

Runs also report milestones to the Hall (depth, score, identifications and escape), which the Hall turns into XP under its own rules.

## Tips

- Keep one spare flask of oil. Refill before the light dims, not after.
- Eat when the meter says Hungry, not when it says Weak.
- Walk slowly into unknown rooms and let the dog go first.
- Remember the stairs: the mini-map shows only the places you have seen.
- If the scares are too much, choose Gentle in Settings.
- Try Relaxed on your first Expedition, and turn it off when you want the full challenge.
