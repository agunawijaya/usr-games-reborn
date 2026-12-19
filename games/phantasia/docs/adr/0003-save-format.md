# ADR 0003: Save format

Status: accepted

## Context

Ringward keeps three things on the player's machine: the saga in progress, the Hall of Heroes and
a few preferences. They must survive updates, and a build that meets a save it does not understand
must never destroy it.

## Decision

All three live in the Hall's kit save slots (`context.save`), under the scope `ringward`. The kit
wraps each value in an envelope `{ v, savedAt, data }`.

| Slot          | Key           | Contents                                                       | Version                                      |
| ------------- | ------------- | -------------------------------------------------------------- | -------------------------------------------- |
| Saga          | `saga`        | `{ saga, ended }`: the engine's own serialised text, and the last finished tale for its results card | envelope `5`, inner text `SAVE_VERSION` (5)  |
| Hall of Heroes| `hall`        | `HallOfHeroes`: `{ version: 1, records }`, at most 50 records  | envelope `1`, inner `version` 1              |
| Preferences   | `preferences` | `{ quality, witsTimer, tutorialSeen }`                         | `1`                                          |

The saga slot and the hall slot are separate on purpose: ending, abandoning or forgetting a saga
never touches the hall, and a damaged hall never costs a saga.

### Saga save versions

The saga text carries its own `version`. `parseSaga` upgrades it one step at a time with
`MIGRATIONS[n]` (version n to n + 1) and then checks the whole shape.

| From | To | What changed and why                                                                                           |
| ---- | -- | -------------------------------------------------------------------------------------------------------------- |
| 0    | 1  | Added `stats.goldFound` and `fightCreature`; spring water was renamed from `holyWater`, so the slice's saves keep their water. |
| 1    | 2  | Added `evaded` and `gentle`, the record of slipped-away creatures and of the gentle first day's picks, so a visit never changes on reload. |
| 2    | 3  | Added the realm. Its rivals come from the saga's seed and are advanced to the saga's clock.                    |
| 3    | 4  | Realm titles: an empty throne, tax pot, voids, decrees and the Grail's first place from the seed.              |
| 4    | 5  | Added `hutDays`; dropped a waiting dialog of the three retired moral choices, whose words no longer exist.     |

The Hall of Heroes work added no version: a returning hero is the optional `returning` field in a
rival's mind, which older saves simply lack.

The kit's envelope version for the saga slot equals the engine's version, so the session gives the
kit identity migrations for every earlier version. Without them the kit would discard an older
envelope before the engine's migrations could read it. The engine's migrations decide what an old
save becomes.

### Hall save

`HallOfHeroes` is plain JSON: `{ version: 1, records: HallRecord[] }`. A record has the tale's
numbers, its ending (the fall's cause, `retired`, or `banished by the Lightbearer`), the realm seed
and a compact snapshot of the hero. A record gives no power. The hall keeps at most 50 records:
past the limit the oldest plain record goes first, and records of a Lightbearer or ruler outlast
plain ones. A record is added once, matched by its id, so reloading on the results card cannot
enter a tale twice. `parseHall` skips single damaged records rather than losing the rest.

## Rules for every save

- Saves are versioned and migrated forward only. There is no downgrade.
- A save from a version newer than this build is refused safely: the saga is read as absent, the
  title screen offers a new saga, and nothing is overwritten until the person chooses to begin
  one. The hall from a future version is held read-only for the session: the Hall of Heroes shows
  empty, and the session does not write the hall slot, so a newer build still finds its data.
- A future build changes the hall's inner `version` (the kit envelope stays at 1) so that this
  build can tell "newer" from "empty".
- Unreadable text, a wrong shape or a missing migration is treated like a newer version: ignored,
  never repaired in place.
- Migrations are pure functions of the old JSON, each tested with a hand-made old save.
