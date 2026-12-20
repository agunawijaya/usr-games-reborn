# 0003 — Save format, versioning and bones

- **Status:** Proposed (things-and-creatures pass, 2026-12-09)
- **Date:** 2026-12-09

## Context

A Deepwick run is long: forty floors in Classic. Players will close the tab and come back, and the
daily and Expedition runs should survive a reload too. The engine already keeps everything a run
needs in one plain value, `GameState`, including the position in the seeded random stream, so a
save is a faithful copy of that value. Dead heroes may also leave a "bones" record for a later
game, as the original did; that record has to travel the same way.

## Decision

- **The envelope.** `saveGame(state)` returns `{ saveVersion, game }`, where `game` is a deep copy
  of the state as plain JSON (no classes, no sets, no dates). `loadGame` takes that object or its
  JSON text. The state's own `version` field stays the shape of the game; `saveVersion` is the
  shape of the envelope and is the number migrations are keyed on.
- **Versioning.** `SAVE_VERSION` starts at 1. When a later change alters what a save holds, raise
  the number and add the step that turns an old save into the next one to `MIGRATIONS` (a table
  keyed by the version it starts from). `loadGame` walks the steps one at a time, refuses a save
  from a newer version, a save with no step to bring it forward, and one whose basic shape is
  wrong. Fields that only exist from a certain version are optional in the types and read with a
  default, so a save from before them loads without a migration.
- **What a save contains.** Everything: the seed and random stream, every floor visited with its
  creatures, objects and engravings, the hero (rings, bag, wielded and worn things), the pet, the
  shuffled looks and what has been identified, and the engine's `extras` (properties gained,
  score parts, whether the hero is swallowed or held, a dig in progress, bones waiting for a
  floor). A loaded run plays on exactly as the saved one would: the round-trip test proves the
  state hash and the next thirty turns of events are identical.
- **Where saves live.** In the browser, only, through the kit's storage (`packages/kit`, save
  slots). The engine never touches storage: the app saves after each action it chooses to
  persist and loads on start. Nothing is sent anywhere.
- **Bones are local too.** `makeBones(state)` turns a dead hero's state into a `BonesRecord` (plain
  JSON, with an id, the floor's depth, the mode and the number of floors). The app keeps those
  records in its own storage key. When a new game starts it may hand a record to
  `withBones(state, record)`; the record is used only when the new game has the same number of
  floors, and then only when the hero first reaches that depth and the die says one time in three,
  as the original does. `usedBones(state)` lists the records a game has consumed so the app can
  delete them. A record that was not used stays in storage for another game.

## Consequences

- Saves grow with the number of floors visited; a Classic run past twenty floors is a few hundred
  kilobytes of JSON, well inside what the browser stores.
- The save is not hand-editable in any useful way, and nothing stops a player from editing one;
  there are no leaderboards in this game, so that is acceptable.
- Because the whole run is data, a bug report can include a save and be replayed exactly.
