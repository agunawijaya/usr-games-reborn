# Deepwick — architecture

## Overview

Deepwick is a native game: it mounts inside the Hall through the kit's game contract (`src/index.ts`, `src/game/app.ts`), and draws the world with three.js on WebGL with a plain DOM HUD on top. The rules are a pure TypeScript engine with no DOM, so every turn can be tested and replayed without a browser.

## Module map

```mermaid
flowchart LR
  index["src/index.ts<br/>GameModule contract"] --> app["src/game/app.ts<br/>Hall-side shell"]
  app --> run["src/game/run.ts<br/>one run in play"]
  app --> meta["src/meta/<br/>journal, saves, bones, settings, badges"]
  run --> engine["src/engine/<br/>pure rules, no DOM"]
  run --> render["src/render/<br/>stage, world, creatures, hero"]
  run --> ui["src/ui/<br/>HUD, bag, menu, results"]
  run --> audio["src/audio/<br/>cues, ambience, creatures"]
  engine --> data["src/data/<br/>generated tables and names"]
  meta --> engine
  sim["src/sim/<br/>bots and balance harness"] --> engine
  kit["@usr-games/kit"] -.-> app
  kit -.-> meta
```

| Path           | Responsibility                                                                                                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts` | The kit contract (`GameModule`): mount, the attract demo, and the poster.                                                                                                                                  |
| `src/engine/`  | State, rules, levels, monsters, items, hunger, oil, scoring, daily generation. Seeded and deterministic; no DOM.                                                                                           |
| `src/data/`    | Tables. `*.generated.ts` come from `scripts/extract.ts`; `names.ts` holds every player-facing name; `writing.ts` holds fortunes, notes and shop words; `appearances.ts` and `inline-monsters.ts` are ours. |
| `src/meta/`    | What outlives a run: the Journal, saved runs and checkpoints, bones (ghosts), settings, badges.                                                                                                            |
| `src/game/`    | `app.ts` (Hall shell, menu, settings, pause), `run.ts` (input, turns, camera, results), `actors.ts`, `chronicle.ts` (listens to each action), `tutorial.ts`, `backdrop.ts`.                                |
| `src/render/`  | `stage.ts`, `camera.ts`, `quality.ts`, `post.ts`; `world/` builds the levels; `creatures/` and `hero/` build bodies; `textures/` paints surfaces in code.                                                  |
| `src/ui/`      | HUD, bag, menu, settings, journal, results cards (escape and tombstone), icons and CSS.                                                                                                                    |
| `src/audio/`   | Synth cues and sound beds: `cues.ts`, `creatures.ts`, `ambience.ts`, `soundscape.ts`, `oneShots.ts`, `graph.ts`.                                                                                           |
| `src/sim/`     | Bots (`bot-cautious.ts`, `bot-reckless.ts`), the harness, and the simulation tests.                                                                                                                        |
| `dev/`         | Dev harnesses: `autopilot.ts`, `explorer.ts`, `scenes.ts`, `cellar-scenes.ts`, `sample-journal.ts`.                                                                                                        |

## The turn loop

Input never changes the state directly. It queues an action, and `act` returns the next state with the events that happened.

```mermaid
sequenceDiagram
  participant P as Player
  participant R as run.ts
  participant E as engine act()
  participant C as chronicle.ts
  participant V as Renderer and HUD
  participant A as Audio
  P->>R: key, click or tap
  R->>R: onKey / onPointer, queue the action
  R->>E: act(state, action)
  E-->>R: { state, events }
  R->>C: each action and its events
  C->>C: badges, Journal, checkpoints, saves
  R->>V: animate events, render HUD and minimap
  R->>A: play the matching cues
```

Notes on the loop:

- Auto-walk (click-to-walk) is a path of ordinary `move` actions, taken one at a time through the same queue.
- The engine never reads the clock. Timing lives in `run.ts` and the renderer.
- Event names decide what the player sees and hears, so a new event needs a message in `src/ui/messages.ts` and, if it should sound, a cue.

## Run and app state machine

```mermaid
stateDiagram-v2
  [*] --> Title
  Title --> NewRun: New run / Daily / Classic
  Title --> Playing: Continue
  NewRun --> Title: Escape or Game menu
  NewRun --> Playing: Go down
  Playing --> Bag: i or q / r / e / f
  Bag --> Playing: Esc or i
  Playing --> Paused: Esc (Hall pause)
  Paused --> Playing: Back to the game
  Paused --> Title: Game menu
  Playing --> Results: hero dies or escapes
  Results --> Playing: Play again (R)
  Results --> Title: Back to the Hall (H)
```

`app.ts` owns Title, NewRun, Paused and the Settings panel. `run.ts` owns Playing, Bag and Results. Bag is an overlay on Playing, so it does not stop the turn queue by itself.

## Where things are defined

| Visual                    | Defined in                                                                                     | Change it by                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Biome look (per depth)    | `src/render/world/biomes.ts`                                                                   | `biomeLook` and the NIGHT and DAY shift tables; `BIOME_ROOMS` for walls and floors. |
| Biome walls and floors    | `src/render/textures/biomes.ts`, `cellar.ts`                                                   | Paint functions; they share the 2 × 2 unit UV contract.                             |
| Materials                 | `src/render/world/materials.ts`                                                                | Materials for walls, props and junk, separate from the creature kit.                |
| Memory layer              | `src/render/world/memory.ts`                                                                   | `createMemoryLayer` holds the per-tile mask; `withMemory` wraps a material.         |
| Cut-away walls            | `src/render/world/room.ts`                                                                     | `cutaway` uniforms, `withCutaway`, and the `WALL_*` heights.                        |
| Props by biome            | `cellar-props.ts`, `boiler-props.ts`, `catacomb-props.ts`, `hollow-props.ts`, `place-props.ts` | Each file builds its biome's objects.                                               |
| Stairs and dressing       | `src/render/world/dress.ts`                                                                    | `dressFloor`, `stairsDown`, `stairsUp`.                                             |
| Sanctum (the Amulet room) | `src/render/world/sanctum.ts`                                                                  | `sanctumChamber`.                                                                   |
| Creatures                 | `src/render/creatures/` (`bestiary.ts`, `species/`, `plans/`)                                  | See "How to add a monster".                                                         |
| Hero                      | `src/render/hero/` (`hero.ts`, `body.ts`, `look.ts`, `outfits.ts`)                             | Looks and roles in `look.ts`.                                                       |
| Lantern radius            | `src/engine/oil.ts` (rule), `src/render/hero/hero.ts` (light)                                  | `lanternRadius` decides the radius from the oil left.                               |
| Quality levels            | `src/render/quality.ts`                                                                        | Low, Medium and High; fixed at build time.                                          |
| Light and colour grade    | `src/render/post.ts`, `src/render/world/atmosphere.ts`                                         | Post passes and the wash used by drinking and fear.                                 |
| Appearance (Night, Day)   | `src/render/looks.ts`                                                                          | `NIGHT` and `DAY` look definitions, chosen by the Hall's appearance setting.        |

Light and dark appearance are both designed. Reduced motion is read from the stage (`stage.reducedMotion`) and skips sway and sudden moves.

## Where sounds are defined

Every sound is synthesised by the kit's graph in code; no audio files ship.

| Sound             | Defined in                               | Plays when                                                                                                                                       |
| ----------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Stings and chimes | `src/audio/cues.ts`                      | Story moments: `intoTheLight`, `amuletFall`, `revealChime`, `jumpScare`. Gentle scares skip the jump scare (`run.ts` returns early when gentle). |
| Creature sounds   | `src/audio/creatures.ts`                 | Creature voices; the file header describes when each plays.                                                                                      |
| Ambience beds     | `src/audio/ambience.ts`, `soundscape.ts` | Background beds, including the Ambience slider's level.                                                                                          |
| One-shot effects  | `src/audio/oneShots.ts`                  | Single short sounds triggered by events.                                                                                                         |

`graph.ts` is the shared audio graph the cues and beds connect to; the Master, Effects and Ambience sliders set its levels.

## How to add a monster

1. **Data.** Monsters from the original table live in `src/data/monsters.generated.ts`. Do not edit that file by hand: change `scripts/extract.ts` or add the creature to `src/data/inline-monsters.ts` for one the original defines inline. Fill in a `MonsterData` record as defined in `src/data/types.ts` (level, speed, armour class, damage dice and sides, and flags).
2. **Name.** Add the player-facing name to `MONSTER_NAMES` in `src/data/names.ts`. If it differs from the original, give the `renamed` reason. Every word a player reads comes from this file.
3. **Floors.** Decide where it can appear. In Expedition and Daily, `src/engine/tuning.ts` controls it through `monsterDepthByFloor`, `floorMonsterCaps` and `spawnOneInByFloor`. Classic uses the original rules.
4. **Body.** Add a spec to the right file under `src/render/creatures/species/` (`quadrupeds.ts`, `bipeds.ts` or `others.ts`), or write a builder in `cellar-monsters.ts` or `oddities.ts` for a one-off. Copy the nearest existing spec and change its numbers and head.
5. **Register.** `src/render/creatures/bestiary.ts` builds `BESTIARY` by looping over the species tables, so a spec added there is registered. A one-off builder needs its own `entries` line.
6. **Notes.** Add the Journal note to `MONSTER_NOTES` in `src/data/writing.ts`. Write it yourself; do not copy text from the original.
7. **Tests.** Run `bestiary.test.ts`, `monsters.test.ts` and `data.test.ts`. A new monster also changes the engine snapshots, so update them only after checking the diff.

## Tests

| Test                  | Command                       | What it proves                                                                                                                    |
| --------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Engine unit tests     | `pnpm vitest --project hack`  | Rules in `src/engine` and `src/meta` (vitest project `hack`, `src/**/*.test.ts`).                                                 |
| Snapshot tests        | same as above                 | `src/engine/snapshot.test.ts` and `__snapshots__/` pin generated floors and states.                                               |
| Replay tests          | same as above                 | `src/engine/replay.test.ts` replays recorded play and checks it against the engine.                                               |
| Simulations           | same as above                 | `src/sim/sim.test.ts` runs the cautious and reckless bots through the harness; the numbers are described in `docs/simulation.md`. |
| Hero Playwright tests | `pnpm hero` (in `games/hack`) | Script expects a Playwright config and specs under `e2e/`; the folder is empty today.                                             |

## Hall integration

- `src/index.ts` exports the kit's module (mount, attract, achievements).
- `app.ts` adds Settings to the Hall's pause menu and maps Night and Day to the Hall's dark and light appearances.
- Runs report results through `xpEvents` and `runStats` in `src/meta/badges.ts`: depth, score, identifications and escape. The kit turns them into XP.
- Badges (`BADGES`) are checked after each action by `badgesEarned`, before the run's tombstone is written.
- Daily numbering comes from the kit (`DAILY_EPOCH` in `packages/kit/src/daily/daily.ts`).
- Saves are versioned slots from `src/meta/saves.ts` and `slots.ts`; settings use `SETTINGS_VERSION` in `src/meta/settings.ts`. See `docs/adr/0003-save-format.md`.

## Kit candidates

None decided yet; the wave's kit owner decides.

## Decisions

| ADR                                    | Status   | Subject                                              |
| -------------------------------------- | -------- | ---------------------------------------------------- |
| [0001](adr/0001-rendering.md)          | Proposed | Three.js lantern light, memory layer, cut-away walls |
| [0002](adr/0002-sculpted-creatures.md) | Proposed | Sculpted creatures: distance shapes, skinning        |
| [0003](adr/0003-save-format.md)        | Proposed | Save format, versioning and bones                    |

Platform-wide decisions live in `../../../docs/adr/`.
