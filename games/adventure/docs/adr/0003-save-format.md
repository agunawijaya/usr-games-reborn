# 0003 — Save format, versioning and slots

- **Status:** Accepted (in the code as version 1; slots and the welcome-back stamp added with the
  polish round, 2026-12-19).
- **Date:** 2026-12-19

## Context

A journey through the whole cave takes hours of play and hundreds of turns. Readers close the tab and
come back, and Storybook readers want to keep a few journeys apart. The game must resume exactly: the
same room, the same things in the same places, the same lamp, the same dwarves and the same random
stream, so that the next turn is the one the reader would have had. Nothing may be sent anywhere; the
Hall offers browser storage through its kit, which wraps every value in a versioned envelope.

The engine already keeps everything a journey needs in plain values. A save is a copy of those values,
plus the book's own memory of the journey (which rooms were visited, which magic words were used, the
hints taken, and which well-house objects have moved).

## Decision

- **The journey.** `Journey` (`src/book/game.ts`) is the whole run, version 1:
  `mode` (`storybook` or `classic`), `engine` (the engine's `SavedGame`), `rng` (the kit's generator
  state, restored with `restoreRng`), `visits` (visits per location), `usedMagicWords`, `hintsUsed`,
  `turns`, and two optional fields: `firstLightSeen` (so the first light is shown only once) and
  `moved` (objects that have left their home in the well house).
- **The engine's save.** `SavedGame` (`src/engine/adventure.ts`) is version 1: the rule book's id
  (`classic` or `storybook`), and the named scalar and array fields of the engine's state. It is written
  only at the command prompt (`canSave`). Loading it into an engine with other rules throws, so a
  Classic game cannot be resumed as Storybook.
- **When it is written.** After each turn that ends at the command prompt (`GameBook` calls `onSave`),
  the app writes the journey to the `journey` slot with `savedAt` (epoch milliseconds) added. A finished
  journey clears the slot.
- **Slots.** Storybook only. The `slots` slot holds three entries (`SLOT_COUNT`), each a name, a room
  title, the score, the turns, the journey, and the progress (packages and milestone memory) at the time
  of saving. A slot is loaded by writing its journey and progress back into the autosave slots and
  starting the book from it. Names are trimmed and kept to 40 characters.
- **Storage.** Every slot is a kit save slot (`context.save`), version 1, with no migration steps yet
  (`NO_MIGRATIONS` in `src/app/saves.ts`). The kit stores each value under
  `usr-games:<game scope>:<key>` in an envelope `{ v, savedAt, data }`. The keys are `journey`, `slots`,
  `map-labels`, `settings` and `progress`.
- **Reading.** The app accepts a journey only when its `version` is 1 and its mode is one of the two
  styles (`asJourney`). Anything else is treated as no save. The kit does the rest: an unreadable value
  or a newer envelope gives the defaults, and a newer one is left on disk untouched.
- **Forgetting.** The Hall's `forgetData` asks first. When the reader confirms, the Hall removes the
  saves; the app then resets the settings to their defaults and returns to the title. See the open
  question in [HOW-TO-PLAY.md](../HOW-TO-PLAY.md).
- **Welcome back.** A journey reopened within 45 minutes of its `savedAt` shows one line and arms a
  single chance to type the wizard's word (`src/app/welcome-back.ts`). The next typed line is answered
  with one reply if it matches, and is otherwise passed on as usual. The window and the word come from
  the original's latency rule, kept as an aside, not a refusal.

## Consequences

- A resumed journey is the same journey. `src/engine/rules.test.ts` saves a game in Classic, restores it
  into a second engine, and requires the view and the output of six further commands to match the
  first engine's exactly. `src/app/saves.test.ts` proves the journey round-trips through the kit, that a
  newer save is left on disk, and that an older save with no migration gives no journey.
- The save grows with the game's state, not with the number of turns. Visits, labels and the engine's
  fields are small; a whole-cave save is a few tens of kilobytes of JSON.
- **Version changes need a migration.** Raising `version` without adding a step to `migrations` makes the
  kit fail to load the old save, and `load` then returns the defaults with a console warning. The reader
  loses the journey without any message in the page. This is the rule the next format change must follow:
  add the step to the migrations map before raising the number, and add a test that loads the old shape.
- The save is not hand-editable in any useful way, and nothing stops a reader from editing one. There are
  no leaderboards in the game, so that is acceptable.
- Two version numbers exist: the envelope's `v` (the kit's) and the `version` inside each value (ours).
  They move together today; a change to one does not imply a change to the other.
- The `savedAt` time is written twice, by the kit in the envelope and by the app inside the journey. The
  welcome-back window reads the one in the journey. The duplicate can go if the kit ever gives the game its
  envelope's time.
- Saves never leave the browser. Nothing is uploaded, shared or synced.
