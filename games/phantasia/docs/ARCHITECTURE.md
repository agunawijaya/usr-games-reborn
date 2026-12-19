# Ringward — architecture

Ringward is built in three layers. **Data** is the original's numbers, extracted at build time.
**Engine** is the rules: pure TypeScript, no DOM, seeded and deterministic. **Presentation** covers
the three.js painting, the figures and the interface. The renderer reads engine state and sends
actions. It never decides a rule.

```mermaid
flowchart LR
  original[(BSD phantasia, read-only, outside the repo)] -->|scripts/extract-original.ts| data[src/data: numbers + our names]
  data --> engine[src/engine: rules, pure]
  engine -->|SagaState, Happening| app[src/app: screens and flow]
  app -->|Action| engine
  app --> stage[src/stage, src/rings, src/actors: the painting]
```

## Data (`src/data/`)

`scripts/extract-original.ts` reads the read-only original at
`/mnt/e/Projects/BSDGames/BSDGames-master/phantasia/` (or `PHANTASIA_SOURCE`) and writes the
generated modules below. It stores numbers and rules only. No name or message string from the
original is written; every name the player sees comes from our own `monster-names.ts`. The
generated files carry a header naming the source and the BSD licence.

| Module                  | Contents                                                                                                                                                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `original-constants.ts` | `ORIGINAL`: `circleSize` 125, `beyondDistance`, `experimentoDistance`, `gemValue`, `taxPercent`, `ageRatio`, and `spells` (level and mana per spell, using our `SpellId`s), `cloak`, `teleport`                                                                       |
| `class-table.ts`        | `CLASS_TABLE: Record<OriginalClass, ClassStats>`, the original's `Stattable` per class: `maxBrainsPerLevel`, `maxManaPerLevel`, `weakness`, `goldTote`, `ringDuration`, and `{ base, interval, increase }` for quickness, strength, mana, energy, brains, magic level |
| `monster-stats.ts`      | `MONSTER_STATS`: 100 entries in file order: `strength`, `brains`, `speed`, `energy`, `experience`, `treasureType`, `special` (our `SpecialKind`), `flock`                                                                                                             |
| `trading-menu.ts`       | `TRADING_MENU`: the original's price list as our item ids                                                                                                                                                                                                             |
| `monster-names.ts`      | ours, hand-written: for each index our name, a body plan for the creature kit, a one-line bestiary note, or `dropped` with the reason                                                                                                                                 |

`OriginalClass` maps to our classes: magic user → `mage`, experimento → `wildcard`. The super being
stays in the table for rivals and tests only.

## Engine (`src/engine/`)

The shapes live in `types.ts`. An `Adventurer` is one hero or rival with the original's player
record renamed. `SagaState` is the whole game: realm seed, RNG state, clock, hero, place, fight,
pending dialog, log and counters. Every shape is plain JSON.

**One entry point:** `perform(state, action): Outcome` returns a new state and the happenings, in
order, for the presentation. It never mutates its input: it clones, then works on the clone.

```mermaid
stateDiagram-v2
  [*] --> Exploring
  Exploring --> Exploring: walk / cross / journey / rest
  Exploring --> Fighting: a creature notices you, a wandering one finds you, seek-fight
  Fighting --> Fighting: card (the foe acts when the turn order says)
  Fighting --> Exploring: won / slipped away / foe fled
  Fighting --> Fallen: energy reaches 0
  Exploring --> Dialog: visit a trading post / an event / a choice
  Dialog --> Exploring: choose / leave
  Fallen --> [*]
```

### Randomness and determinism

- The kit's sfc32 RNG. `state.rng` is the main stream: each action restores it, draws from it and
  stores it back. The original's `drandom()` is `rng.next()`, and `ROLL(base, interval)` is
  `Math.floor(base + interval * rng.next())` (`engine/roll.ts`).
- A fight has its own stream (`fight.order.rng`). It rolls the turn order and the foe's specials
  ahead, so the turn-order strip and the intent icon are honest predictions, not guesses.
- A scene's contents come from `createRng(`${seed}:cell:${cx},${cy}:${visit}`)`, so the renderer
  can compose the same land from the same seed without touching the game's streams.
- Tests: 20 fixed seeds give the same realm and the same first scenes. A fixed seed plus a fixed
  action list gives the same final state hash (`engine/hash.ts`).

### World and time

- The original's plane: `circle = floor(distance / 125) + 1`. The point of no return is at
  `max(|x|, |y|) ≥ 1.1e6`.
- **Rings by circle:**

  | Ring       | Circles                     |
  | ---------- | --------------------------- |
  | Heartland  | 1–2                         |
  | Ember Wood | 3–6                         |
  | Stonefold  | 7–14                        |
  | Saltreach  | 15–35                       |
  | Frostwall  | 36–120                      |
  | Cinder     | 121–900                     |
  | Last Mile  | beyond 900                  |
  | Beyond     | past the point of no return |

  The Saltreach holds the original's marsh, circles 20–35, where only water creatures live.

- **A scene** is a 50 × 50 cell of the plane. The throne is at (0, 0) in cell (0, 0). Trading posts
  stand where `|x| = |y| = 100·n²`, as in the original, so the Heartland has four.
- **Time:**
  - Crossing one cell takes `4 / (1 + level / 8)` hours; walking inside a cell takes its share.
  - A rest takes 6 hours and counts as three of the original's rests.
  - A journey on the map is the sum of its crossings.
  - Age is in days.
- **Encounters:**
  - Each cell crossed, and each rest, has the original's 20 % chance of a wandering creature.
    Walking inside a cell has `0.2 ×` its share.
  - A visible creature notices you if your path passes within its `notice` distance.
  - Never on the Throne Hill.
- **Which creature** follows the original's `pickmonster` by circle. The marsh draws water
  creatures only.

### Pace

The original's levels run into the thousands over weeks. `PACE.experience` multiplies every
experience award. It is **2.5 for the vertical slice**, set so a new hero reaches level 1 in about
four Heartland fights. Phase B tunes it by simulation against the targets in §3.7 and locks the
result in a test.

### Fights (`engine/combat.ts`)

The original arbitrates each round:

1. The foe's speed rises by 1, up to its maximum.
2. If `rng() · foeSpeed > rng() · heroSpeed`, the foe acts; otherwise the hero does. The blessing
   gives the hero the first action.

The engine resolves the foe's turns until it is the hero's turn, then waits for a card.

| Card           | Original | Rule                                                                                                                             | Shown on the card                          |
| -------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Strike         | melee    | `ROLL(might/2 + 5, 1.3·might)` (+ might with a ring in use); lowers the foe's strength by its share of the foe's energy          | damage range; the chance it ends the fight |
| Feint          | skirmish | `ROLL(might/3 + 3, 1.1·might)`; lowers the foe's top speed instead                                                               | damage range; slows it                     |
| Slip away      | evade    | works if `rng·speed·brains > rng·foeSpeed·foeBrains` (always against the dread and the shrieker, never against the mimic)        | the exact probability                      |
| Spell hand     | spell    | the original's spells by magic level and mana                                                                                    | spells known and mana                      |
| Graze          | nick     | `1 + sword` damage; takes `floor(foeExperience/10)` experience; the foe's experience ×0.92, its speed +2                         | damage and experience taken                |
| Battle of wits | luckout  | once a fight: a seeded puzzle; solved, the foe yields (energy 0, so experience and treasure as a win); missed, the turn is spent | once a fight                               |

- **Exact chance.** For two uniform draws, `P(a·U₁ > b·U₂)` is `1 − b/(2a)` when `a ≥ b` and
  `a/(2b)` otherwise.
- **Puzzle difficulty** grows with the foe's brains against the hero's: more items and fewer
  seconds. The timer setting lives in the UI. A timeout is sent as option `-1`.
- **The foe's turn.** Its normal hit is `rng·strength + 0.5`, which the ward absorbs first. A
  special kind does its special on one turn in five (`rng > 0.2` is a normal hit), as the original
  does.
- **A win.** Experience (×`PACE`) is awarded, then the flock chance may bring another of the same
  kind. Treasure follows when `circle > 1`, the treasure type is above 0 and
  `rng > 0.2 + 0.4^(flock/3 + circle/3)`.
- **A defeated foe** retreats or folds away; it is never killed on screen.

### Everything else

Each module ports one part of the original, renamed by §3.9 and our own words:

- `adventurer.ts`: rolling, re-rolls (three), `adjustStats`, `moveLevel`, age.
- `treasure.ts`: `awardtreasure`.
- `trading.ts`: the trading post.
- `events.ts`: `neatstuff`, plus the moral choices.
- `save.ts`: the versioned format and migrations.

### The extension point for other players

`Adventurer` plus `Controller` (`types.ts`): the person's controller answers through the UI, and a
rival's controller decides with personality and memory (Phase B). Real players later would be one
more controller kind. There is no network code.

## Presentation (`src/app/`, `src/scenes/`, `src/rings/`, `src/actors/`)

```mermaid
flowchart TB
  index[src/index.ts: GameModule] --> app[app/app.ts: RingwardApp]
  app --> title[screens/title]
  app --> hero[screens/new-hero]
  app --> play[play/play.ts: PlayController]
  app --> results[screens/results]
  app --> session[app/session.ts: the saga and its save]
  play --> builder[app/scene-builder.ts]
  builder --> layouts[scenes/layouts.ts: a layout per cell]
  builder --> rings[rings: eight biomes, the Throne Hill, the clearing]
  builder --> props[world/trading-post.ts: stall, cart]
  builder --> creatures[app/creatures.ts: every monster through the creature kit]
  play --> director[play/fight-director.ts]
  play --> dialogs[play/dialogs.ts]
  play --> map[play/map-view.ts]
  play --> tutorial[play/tutorial.ts]
  play --> views[play/views.ts: state to HUD words]
  play --> rivals[play/rivals-view.ts: rivals in the scene and on the ridge]
  play --> moments[play/coronation.ts, play/circle-welcome.ts, the Grail in play.ts]
  app --> settings[screens/settings.ts]
  app --> sound[audio: a score per ring, cues]
```

**One rule for the screen: the engine first, then the picture.** When the person clicks the ground,
the play controller asks the engine for the walk. The engine decides where the hero ends up (all
the way, or where a creature noticed them) and what happened. The hero then walks there, and the
happenings play out in order. A fight, a dialog or a fall is always the engine's.

```mermaid
stateDiagram-v2
  [*] --> Walking
  Walking --> Walking: propose (path, distance, danger), confirm
  Walking --> Travelling: off an edge, or a journey from the map
  Travelling --> Walking: the new scene is built inside the cloud
  Walking --> Fighting: fight-started (the creature turns, or one steps out)
  Fighting --> Fighting: a card, the wits answer (the director plays each happening)
  Fighting --> Walking: won, slipped away, the foe left
  Walking --> Dialog: a trading post, the cart, a road event
  Dialog --> Walking: choose, leave
  Fighting --> Results: fell
```

- **Scenes:** `buildScene` turns an engine `SceneContents` into a painted scene.
  - The Throne Hill for cell (0, 0), otherwise the ring's own biome (`scenes/ring-for.ts`) built
    from its layout. A layout is the land's seed, paths, water, trees, stones and
    the clear ground kept for landmarks, creatures and the arrival point.
  - A cell is drawn as a 48 m square, north being −z. `toScene` and `toCell` convert between
    cell-local (u, v) and metres.
- **Waits:** every wait (a walk's result, a fight turn, a travel) takes a token, and only the latest
  may end it. A late callback from an old turn can never cut a journey short.
- **Input:**
  - The canvas takes pointer clicks.
  - The window takes keys in the capture phase, so the game's own panels catch Escape before the
    Hall's pause.
  - Keys: arrows/WASD move the cursor, Enter goes, Tab cycles places and creatures, M opens the
    map, R rests, C/I open the character sheet, 1–6 play cards, and H J K L or Shift+N E S W move
    one scene by compass (N and E work without Shift).
- **Creatures:** `actors/creatures/bestiary.ts` maps every monster to a form (folk, beast, wyrm,
  crawler, flier, ooze and the three slice builds); the Mirrorwarden alone takes the hero's shape.
- **Sound:** `src/audio/`, synthesised with the kit's synth. `scores.ts` holds one generative score
  per ring (quieter by night), `cues.ts` the one-shots (hits, gold, the coronation fanfare, the
  Circle's seven bells). The play controller asks for at most one cue of each kind per turn
  (`cueFor` in `play.ts`); music and effects have their own levels in Settings.
- **Settings:** `screens/settings.ts`, from the title and from the pause menu ("Ringward settings").
  Play holds still while the panel is open. Gentle start is sent to the engine as an action, so the
  saga itself carries it.
- **Moments:** the coronation (`play/coronation.ts`), the Circle of Sages' welcome
  (`play/circle-welcome.ts`, played where the hero stands once no fight or dialog is open) and the
  Grail (`playGrailMoment` in `play.ts`). Each takes the frame for its length and blocks input with
  the same wait token as a walk.
- **Hooks for tests and the recording:** `window.__ringward.debug()` offers:
  - `snapshot`, `walk`, `propose`, `send`, `card`, `map`, `rest`, `compass`, `journey`,
    `findLandmark` and `around`
  - the painting's clock (`hold`, `release`, `advance`), `fps` and `quality`
  - staging only: `grant`, `gather` (friendly rivals to a cell), `welcomeSage`, `meet`,
    `rivalPanel`, `grailSpot`

  The workbench host (`dev/game-host.ts`) stands in for the Hall.
