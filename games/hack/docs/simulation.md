# Deepwick — Simulation and Expedition Balance

This report records the simulation harness, bot policies, before/after measurements, Expedition
tuning values (`src/engine/tuning.ts`), per-role findings (including the Caver analysis), and
locked regression tests for Deepwick (Phase B).

All Expedition tuning applies **only when `state.mode !== 'classic'`** (Expedition and Daily).
Classic keeps every original BSD Hack 1.0.3 rule and RNG stream untouched.

## 1. Bot Policies and Harness

The simulator lives in `games/hack/src/sim/` and drives the pure engine (`newGame` + `act`) with no
DOM or renderer attached.

- **`cautious`** (`bot-cautious.ts`): models a careful human player. Explores to find the down
  stairs (searching corridor dead ends and outer walls when hidden doors block progress); avoids
  seen traps unless a trap occupies the sole choke point to unexplored ground; equips the strongest
  melee weapon and armour upgrades per slot; avoids meleeing floating eyes and bare-handed
  cockatrices; uses darts and wands at range; rests (`search`) out of enemy sight when below 50%
  health; flees toward the up stairs (and ascends if safe) when critically hurt near enemies; drinks
  known healing potions when hurt and unknown potions only as a last resort; reads unknown scrolls
  when safe and healthy; eats when hungry (`nutrition < 150`); tops up the lantern once a flask fits
  without overflow; checks shop prices before picking up and always pays before leaving (never
  steals); answers vault guards; and on floor 12 retrieves the Amulet and climbs back to floor 1.
- **`reckless`** (`bot-reckless.ts`): charges every visible monster, never rests or flees, ignores
  known traps, eats only when weak (`< 60`), refills only when flickering (`< 80`), never identifies
  potions or scrolls, and descends immediately upon seeing the stairs.

### Running the CLI

```bash
npx tsx games/hack/src/sim/run.ts --runs 200 --bot cautious
npx tsx games/hack/src/sim/run.ts --runs 180 --bot both --seed-prefix base
npx tsx games/hack/src/sim/run.ts --runs 60 --bot cautious --mode classic
```

### Human-Pace Time Estimate

Each turn executed by the harness is classified into one of two pacing buckets:

| Turn category   | Examples                                                                                         | Assumed pace     | Rationale                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------ | ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| Routine turn    | Walking with no hostile visible, resting/searching out of danger                                 | **1.0 s / turn** | Click-to-auto-walk animates at ~0.2 s/tile; adding brief room glances and next-click pauses averages ~1.0 s/step. |
| Deliberate turn | Combat, moving with enemies in view, pickups, bag/scroll/potion use, equipping, shopping, stairs | **3.2 s / turn** | Blends quick melee inputs (~1.8 s) with opening the bag, reading items, and tactical pauses (~4–5 s).             |

Across a 180-seed tuned cautious batch (mean 1,402 turns), this blends to **1.53 seconds/turn**
(**35.7 minutes** per run), squarely in the 30–45 minute target band.

## 2. Before vs After Results

All primary comparisons use the same 180 fixed seeds (`base-<role>-1..30`, 30 per role across all
six roles). An unseen 60-seed validation set (`val-<role>-1..10`, 10 per role) confirms the tuning
generalizes without overfitting, and a 30-seed Classic batch verifies Classic remains unmodified.

| Metric                          | Target (Cautious)        | Before: Untuned Expedition (180 seeds) | After: Tuned Expedition (180 seeds) | After: Reckless (180 seeds) | Classic Untouched (30 seeds) |
| ------------------------------- | ------------------------ | -------------------------------------- | ----------------------------------- | --------------------------- | ---------------------------- |
| Median deepest floor            | **6–8**                  | 3.0 (mean 3.31)                        | **7.0** (mean 6.63, IQR 5–8)        | 5.0 (mean 5.44)             | 3.5 (mean 4.07)              |
| Reached floor-3 down stairs     | **>= 75%**               | 31.7%                                  | **87.2%**                           | 71.1%                       | 50.0%                        |
| Wins (escaped with Amulet)      | **< 10%**                | 0.0%                                   | **0.0%**                            | 0.0%                        | 0.0%                         |
| Escaped without Amulet          | —                        | 0.0%                                   | 0.0%                                | 0.0%                        | 0.0%                         |
| Average run length (human pace) | **30–45 min**            | 18.6 min (774 turns)                   | **35.7 min** (1,402 turns)          | 22.7 min (1,010 turns)      | 18.5 min (754 turns)         |
| Lantern refills / floor         | **~0.67** (1 / 1.5 fl)   | 0.16 (1 / 6.34 fl)                     | **0.64** (1 / 1.56 fl)              | 0.11 (1 / 8.98 fl)          | 0.13 (1 / 7.63 fl)           |
| Oil ran out before floor 6      | **Low (most never out)** | 9.4%                                   | **11.1%** (88.9% safe)              | 13.9%                       | 6.7%                         |
| Hunger share of deaths          | **< 5%**                 | 13.0% (23/177)                         | **4.4%** (8/180)                    | 17.9% (32/179)              | 6.7% (2/30)                  |
| Times hungry / weak per run     | Pressure, not killer     | 0.88 / 0.27                            | **1.77 / 0.09**                     | 1.08 / 0.35                 | 0.90 / 0.37                  |
| Potions / scrolls identified    | —                        | 0.86 / 0.67                            | **1.10 / 0.84**                     | 0.00 / 0.00                 | 1.17 / 0.87                  |
| Timeouts                        | 0%                       | 1.7%                                   | **0.0%**                            | 0.6%                        | 0.0%                         |

_Note:_ Untuned baseline minutes are converted at the same 1.0 s / 3.2 s pace model for an exact
apples-to-apples comparison (the raw untuned run logged 15.2 min under an earlier 0.8 s / 2.8 s
draft rate).

## 3. Expedition Tuning Table (`src/engine/tuning.ts`)

Every Expedition change lives in `EXPEDITION_TUNING` in `games/hack/src/engine/tuning.ts`. Classic
receives `CLASSIC_TUNING`, which preserves every original BSD Hack constant and skips all
Expedition branches. Expedition monster-cap rolls and bonus floor items draw from deterministic RNG
forks (`diceFromState`) so dungeon geometry, vaults, and shops stay identical across modes.

| Parameter                                            | Classic                       | Expedition / Daily                                                                                                                          | Engine hook                      | Reasoning & measured effect                                                                                                                                                                                                                                              |
| ---------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `startingHpBonus`                                    | `0`                           | `+12`                                                                                                                                       | `kit.ts` (`createHero`)          | Original 10–16 starting HP meant a single floor-1 trap (1d6) or hobgoblin/bat burst killed frail roles immediately. +12 HP brings early survivability from 31.7% to **87.2%** floor-3 passage without trivializing mid-dungeon fights.                                   |
| `levelUpMinHpGain`                                   | `0` (raw `1d10`, reroll `<3`) | `7`                                                                                                                                         | `hero.ts` (`applyLevelUps`)      | Prevents unlucky 1–3 HP level-up streaks from stranding players on floors 4–7; smooths HP progression toward the floor-7 median.                                                                                                                                         |
| `regenIntervalDivisor`                               | `1` (`22 - 2*level`)          | `2` (min 4 turns)                                                                                                                           | `time.ts` (`regenerate`)         | Low-level BSD regeneration takes 16–20 turns per 1 HP, so resting 10 HP burned ~180 turns of food and lantern oil. Halving the interval cuts resting starvation in half while leaving in-combat damage unchanged.                                                        |
| `monsterDepthByFloor`                                | raw `depth`                   | `[1, 1, 2, 3, 4, 5, 8, 11, 14, 17, 20, 23]`                                                                                                 | `spawn.ts` (`randomMonsterKind`) | Compresses BSD Hack's 40-floor threat ramp into 12 floors: gentle across floors 1–6, then steep across floors 7–12 so median depth lands at 7.0 and wins stay well under 10%.                                                                                            |
| `floorMonsterCaps`                                   | `null`                        | Caps on floors 1–6 (Fl 1: L1/1d4/AC>=6; Fl 2: L1/1d6/AC>=5; Fl 3: L2/1d6/AC>=5; Fl 4: L2/1d8/AC>=4; Fl 5: L3/1d8/AC>=3; Fl 6: L4/1d8/AC>=2) | `spawn.ts` (`randomMonsterKind`) | In untuned Expedition, floor 1 spawned 1d8 hobgoblins and L5 leprechauns, and floor 2 spawned AC 2 imps (10% hit chance at level 1) and orc swarms. Capping floors 1–6 gives a learnable ramp while keeping floors 7–12 uncapped and lethal.                             |
| `spawnOneInByFloor`                                  | `70`                          | `[160, 130, 115, 100, 90, 80, 70, 60, 55, 50, 45, 45]`                                                                                      | `time.ts` (`endTurn`)            | More than halves wandering spawns on floor 1 so resting and exploration aren't constantly interrupted, then tightens below floor 7 to keep late floors tense.                                                                                                            |
| `swarmMaxSize`                                       | `10`                          | `4`                                                                                                                                         | `spawn.ts` (`makeSwarm`)         | Caps random orc and killer bee packs at 1–4 instead of 1–10, preventing instant unavoidable corridor wipes on floors 4–7.                                                                                                                                                |
| `oilPerFlask`                                        | `600`                         | `220`                                                                                                                                       | `objects.ts` (`makeItem`)        | Keeps the engine's exact 1 oil/turn burn (`oil.ts` unmodified). With cautious play averaging ~210 turns/floor, 220-turn flasks produce a natural **1 refill every 1.56 floors** (0.64/floor) instead of 1 every 6.34 floors.                                             |
| `bonusOilFlaskPerFloor` + `floor1ExtraOilFlasks`     | `null` / `0`                  | `1/1` per floor (rooms and mazes) + `2` on floor 1                                                                                          | `stairs.ts`, `generate/level.ts` | Guarantees steady oil availability in non-shop, non-vault rooms and mazes without crowding out weapons, scrolls, or potions from `randomItem`. Keeps oil-out before floor 6 at **11.1%** (88.9% safe).                                                                   |
| `bonusFoodRationPerFloor` + `floor1ExtraFoodRations` | `null` / `0`                  | `1/1` per floor (rooms and mazes) + `2` on floor 1                                                                                          | `stairs.ts`, `generate/level.ts` | Gives roles that start with zero food (Knight, Hunter, Brawler, Mage) reliable early rations on floor 1 without overloading Knight's starting carrying capacity, dropping cautious hunger deaths from **13.0%** to **4.4%** while keeping `timesHungry` at **1.77/run**. |
| `searchOneIn`                                        | `7` (`rn2(7)`)                | `3` (`rn2(3)`)                                                                                                                              | `search.ts` (`searchAround`)     | Eliminates 1,000-turn hidden-door search grinds on Expedition floors, which were the primary cause of stuck-floor starvation and oil exhaustion.                                                                                                                         |

## 4. Per-Role Breakdown and Caver Analysis

### Tuned Expedition by Role (180 seeds, 30 per role)

| Role        | Cautious Med Fl | Cautious Avg Fl | Cautious Fl-3% | Cautious Min | Cautious Oil/Fl | Cautious NoOil6 | Cautious Hunger Death | Reckless Med Fl | Reckless Fl-3% |
| ----------- | --------------- | --------------- | -------------- | ------------ | --------------- | --------------- | --------------------- | --------------- | -------------- |
| `hunter`    | 8.0             | 7.93            | 100.0%         | 40.8         | 0.73            | 6.7%            | 6.7%                  | 8.0             | 83.3%          |
| `knight`    | 8.0             | 7.90            | 96.7%          | 43.1         | 0.65            | 20.0%           | 10.0%                 | 7.0             | 83.3%          |
| `brawler`   | 8.0             | 7.53            | 90.0%          | 36.0         | 0.73            | 3.3%            | 0.0%                  | 7.0             | 80.0%          |
| `mage`      | 6.0             | 5.80            | 76.7%          | 33.9         | 0.72            | 6.7%            | 10.0%                 | 5.0             | 70.0%          |
| `tourist`   | 6.0             | 5.77            | 90.0%          | 29.8         | 0.65            | 6.7%            | 0.0%                  | 3.0             | 43.3%          |
| **`caver`** | **4.5**         | **4.87**        | **70.0%**      | **30.6**     | **0.25**        | **23.3%**       | **0.0%**              | **4.0**         | **66.7%**      |

### Why Caver Is Far Weaker (Measured, Not Patched)

Across both untuned and tuned Expedition runs, **Caver** is consistently the weakest role by a wide
margin:

- **Untuned Expedition**: Caver reached floor-3 stairs on only **10.0%** of seeds (mean floor
  **1.90**) vs **33.3–56.7%** for Brawler/Knight/Hunter.
- **Tuned Expedition**: Caver reaches floor-3 stairs on **70.0%** of seeds (median floor **4.5**,
  mean **4.87**), whereas all five other roles reach **76.7–100.0%** floor-3 survival and median
  floors **6.0–8.0**.
- **Lantern starvation signature**: Caver averages only **0.25 oil refills/floor** (nearly a third
  of the 0.65–0.73 rate of every other role) and runs out of oil before floor 6 on **23.3%** of
  seeds.

Two engine-verified structural rules cause this gap:

1. **Full carrying capacity at turn 1 (`abilities.ts:54`, `kit.ts:127`)**: Caver's starting kit
   includes an unidentified `tool:ice box` weighing **40** (`objects.generated.ts`). Together with
   studded leather (8), 3 food rations (12), 2 potions (4), and the pick-axe (5), Caver starts at
   **69 weight**; `createHero` raises strength from 10 to 13 so capacity is `5 * (13 + 1) = 70`,
   leaving **1 unit of spare weight**. Consequently:
   - Caver cannot pick up oil flasks (weight 2), food rations (4), or melee weapons (3–4) until
     consuming rations or gaining a level.
   - `combat.ts:243` applies `−Math.trunc((over + 40) / 20) = −1` to-hit penalty on every melee
     swing.
   - `stairs.ts:185` deals `1d3` falling damage on every descent while `over + 5 > 0`, and `act.ts:222`
     blocks ascending stairs while near capacity.
2. **Pick-axe does bare-handed melee damage (`tables.ts:77`, `combat.ts:171`)**: `tool:pick-axe` is
   excluded from `MELEE_WEAPON_TYPES`, so swinging it deals `1d2` damage (the same as bare hands),
   just as in BSD Hack.

### Proposed Fix for Caver (Not Applied)

Per Phase B rules, no role-specific fix was applied. Recommended Expedition-only adjustments for a
future balance pass:

1. **Identify the starting ice box (`known: true` in Expedition) and reduce its weight from 40 to 15**
   (or grant Caver `+3` starting strength bonus in Expedition), giving Caver ~25 units of spare
   carrying capacity so it can pick up oil flasks and weapons on floor 1 and avoid automatic
   stair-fall damage.
2. **Allow `tool:pick-axe` to deal `1d6` small / `1d3` large in melee** (matching NetHack's later
   evolution of the Speleologist/Archeologist pick-axe) or add a starting `+0 dagger` to Caver's
   Expedition kit so it has a viable early melee weapon while keeping its Fast + Stealth identity.

## 5. Locked Tests and Snapshot Updates

- **`games/hack/src/sim/sim.test.ts`**: locks all Expedition cautious targets over 36 fixed seeds
  (`base-<role>-1..6`, 6 per role; runs in ~18 s of test time, under 40 s), verifies reckless
  contrast over 12 seeds, and verifies `CLASSIC_TUNING` invariance (raw kits, 1 oil/turn burn,
  unmodified constants).
- **Updated existing snapshots / test**:
  - `games/hack/src/engine/__snapshots__/replay.test.ts.snap` — updated because `replay.test.ts`
    runs in Expedition mode (affected by `startingHpBonus`, `floorMonsterCaps`, `bonusFloorItems`,
    `searchOneIn`).
  - `games/hack/src/engine/__snapshots__/snapshot.test.ts.snap` — updated because `snapshot.test.ts`
    snapshots 20 Expedition floor-1 starts.
  - `games/hack/src/engine/places/__snapshots__/floors.test.ts.snap` — updated because the 15
    Expedition floor picks now include Expedition-tuned monsters and bonus floor supplies (all
    room layouts, biomes, shops, vaults, zoos, swamps, mazes, and Classic snapshots remain
    unchanged).
  - `games/hack/src/engine/survival.test.ts` — updated the kit HP check to assert raw BSD `hp: 10`
    in `mode: 'classic'` and `10 + EXPEDITION_TUNING.startingHpBonus` in `mode: 'expedition'`.
