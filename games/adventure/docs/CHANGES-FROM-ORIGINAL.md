# Underfold: changes from the original

Original: `adventure` from the BSD games, by Will Crowther and Don Woods (written 1976 and 1977), with the
C version by Jim Gillogly (The Rand Corporation). The BSD manual page for the C version is dated 1991
and 1993 (`adventure.6` in the originals folder, which is read-only and not copied into the repo).

This file lists every place where Underfold departs from the original on purpose, and every quirk we
found and what we did with it. Facts were taken from the original's source (`main.c`, `subr.c`,
`vocab.c`, `done.c`, `init.c`, `io.c`, `wizard.c`, `save.c` and the data file `glorkz`) and checked
against the differential tests. Our own words are used throughout; the original's room text and
messages appear only as extracted data, credited in `CREDITS.md`.

## The soul we kept

A lone explorer goes down into a cave that is bigger than anyone has mapped, works out what the
rooms and words mean, collects treasure, and brings it back to the surface before the cave shuts
for the night. The lamp runs out, the dwarves come with knives, and every word typed is a decision.
Everything below serves that loop: the rules, the vocabulary, the 350 points and the dry, exact voice of
the original's text.

## Changes

| Area                     | Original                                                                       | Underfold                                                                                                                                              | Why                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Presentation             | An 80-column terminal, a line of text at a time                                | A pop-up book in three.js: each room unfolds as a scene of cut paper, lit by the lamp                                                                  | The brief asked for a Gen-Z first game that looks like a made object, with zero raster images (CLAUDE.md rule 4) |
| Light and dark           | One look, the terminal's                                                       | Two designed appearances: sunlit paper by day, lamplit card by night                                                                                   | CLAUDE.md rule 10; both designed, neither inverted from the other                                                |
| Typing                   | A two-word parser; unknown words get the original's replies                    | Phrases are read and reduced to the original's two words: `pick up the shiny axe` becomes `take axe`                                                   | The original's parser is kept underneath; the reader does not have to know the verb list                         |
| Help with typing         | None                                                                           | Autocomplete (grey suggestion, Tab), "did you mean" by edit distance, and chips for common verbs                                                       | A first-time player can finish the game without reading a manual                                                 |
| Clicking                 | None                                                                           | A click on an object opens a paper tag with the verbs that make sense for it                                                                           | The picture is a place to act, as the brief asked                                                                |
| Things the picture shows | The original's reply that there is no such thing here                          | Scenery answers: each rock, stalactite, wall or stream has its own short answer in our words, and changes with the lamp and the room                   | "The game must look smart": a reader who asks about the rock gets an answer, not a refusal                       |
| Secret words             | The game never lists its magic words; a reader finds them by trying            | Never offered as chips or suggestions until the reader has typed one                                                                                   | The surprise is kept; the original gave nothing away either                                                      |
| Map                      | None; players drew their own on paper                                          | A pencil map that draws each room on the first visit, with fog cards for the maze rooms and labels the reader can write                                | The map was part of the 1977 experience on paper; the maze stays unmapped, as it was                             |
| Hints                    | One hint for each stuck point, asked for and charged in points                 | Classic keeps the original's hints and costs. Storybook offers the same stuck points as a three-step ladder (nudge, clue, answer), free and on request | Learning without punishment for the younger players the brief names; Classic is the honest option                |
| Lamp                     | 330 turns, or 1000 after asking for the instructions                           | Classic: the same. Storybook: 1000 always                                                                                                              | A gentler first journey. The instructions still cost 5 points in Classic, as the original charged                |
| Dwarves' knives          | Hit chance is 95 per thousand for each step of the dwarf's `dflag − 2`         | Classic: the same. Storybook: 48 per thousand (about half)                                                                                             | Storybook is for learning the cave without losing a life every few rooms                                         |
| Lives                    | Three lives; the third ends the game, with an offer of reincarnation each time | Classic: the same. Storybook: unlimited reincarnation, 10 points taken off each death                                                                  | Storybook is for playing the story; each death still costs points so it is not free                              |
| Deaths                   | A "game over" text and the question                                            | A paper leaf: an orange smoke cloud billows, then the original's question appears. A dwarf's hit is a short shake and a red pulse, never blood         | All ages (CLAUDE.md rule 11). The question and the outcome are the original's                                    |
| Saving                   | A save file written by a verb, deleted on restore                              | Autosave at every command prompt, in the browser, for one journey at a time. Storybook adds three named slots (save, load, rename, clear)              | Browser play has no files; the original's file-deleting restore has no equivalent to keep                        |
| Pauses                   | None                                                                           | The Hall's standard pause menu: Map, Bag and (Storybook) Hint                                                                                          | Navigation standard (CLAUDE.md rule 12)                                                                          |
| Pace                     | Typed input only; the next room appears at once                                | Each room unfolds in a beat; any key or click skips it to its finished state                                                                           | Movement is readable and skippable; reduced motion turns it into a crossfade                                     |
| Sound                    | None                                                                           | Synthesised live in WebAudio: regional ambience (wind, drips, echo) and eleven short cues, with no audio files                                         | Rule 4 keeps the game free of recordings; the cues mark what the engine did                                      |
| Idle life                | A still screen between commands                                                | The breath of life: creatures blink, glance and breathe; water and lava flow                                                                           | A creature should look as if it is waiting, not frozen                                                           |
| Signature moments        | None                                                                           | First light, the dwarf's thrown axe, the beanstalk, the troll bridge, the dragon, the pirate, the closing and magic words riffling the pages           | The brief's list of moments; each moment ends with the engine's state exactly, so skipping is safe               |
| Progression              | A score and a rank                                                             | The same score and rank, plus twelve packages for the Hall and XP from the score and treasures                                                         | Honest progression (CLAUDE.md rule 11): packages are things done in the cave, with no timers or streaks          |
| Daily                    | None                                                                           | None                                                                                                                                                   | The owner's decision: a story to enjoy slowly                                                                    |
| Results                  | The score, the rank title, a line at the end                                   | A results card: score out of 350, the rank title, the treasures brought home, deaths, hints, turns, lamp turns left, packages, and the Hall's XP       | Shows the reader what they did, in one place                                                                     |

### Storybook constants

These are in one table, `src/engine/rules.ts`. The engine asks the table and never checks the style.

| Constant                       | Classic (original)  | Storybook                                     | Source                       |
| ------------------------------ | ------------------- | --------------------------------------------- | ---------------------------- |
| `lampTurnsWithoutInstructions` | 330                 | 1000                                          | `init.c` startup             |
| `lampTurnsWithInstructions`    | 1000                | 1000                                          | `init.c` startup             |
| `knifeHitPerMillePerStep`      | 95                  | 48 (`STORYBOOK_KNIFE_HIT_PER_MILLE_PER_STEP`) | `subr.c` `fdwarf`            |
| `unlimitedReincarnation`       | false (three lives) | true                                          | `done.c` `die`; `endgame.ts` |
| `pointsPerDeath`               | 10                  | 10                                            | `done.c` `score`             |
| `hints`                        | `ask-and-charge`    | `announce-free`                               | `subr.c` `checkhints`        |
| `chargeForHints`               | true                | false                                         | `done.c` `score`             |

## Quirks and bugs in the original

| Quirk                                                                                                      | Kept?                              | Note                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Asking for the instructions gives a 1000-turn lamp, a rule nobody mentions                                 | yes (Classic)                      | `init.c` startup. Costs 5 points (`hinted[3]`). Storybook gives 1000 turns either way.                                                                                                                                |
| Spare batteries add 2500 turns                                                                             | yes                                | `main.c`, the batteries label. The engine adds them the same way.                                                                                                                                                     |
| A dwarf's chance to hit grows with each step of `dflag`                                                    | yes (Classic); halved in Storybook | `subr.c` `fdwarf`. The formula is the original's; only the constant changes.                                                                                                                                          |
| A restored save file is deleted at once, so there is no reloading after a death                            | not applicable                     | Our autosave replaces the save file. Dying in Underfold never reloads an earlier turn, which keeps the rule's spirit.                                                                                                 |
| Only the first five letters of a word count (`plover` is treated as `plove`)                               | yes                                | `vocab.c`, `strncmp` on five characters. `data/vocabulary.ts` stores words cut to five letters; `src/engine/vocabulary.ts` compares the same way.                                                                     |
| Magic words (XYZZY, PLUGH, PLOVER, FEE FIE FOE FOO) move the reader at once                                | yes                                | Their suggestions and chips appear only after the reader has used one. The riffle moment plays for the three moving words.                                                                                            |
| A single offensive word in the vocabulary, present only so that one reply could answer it                  | dropped                            | Removed by its object code in the extractor, so the word never appears in our sources (298 words, not 299). A reply the original made to it is not in the data. All ages (rule 11).                                   |
| The "wizard" latency (`wizard.c`): a save less than 45 minutes old cannot resume without the wizard's word | changed                            | Kept as an aside: a journey reopened within 45 minutes gets one line about the old wait, and the wizard's word gets one reply. The refusal itself is not copied. The hours line below is kept as the original's text. |
| The `hours` verb prints the opening hours: closed 9 to 5, Monday to Friday, except holidays                | yes                                | `main.c`, the hours case. Kept as a joke, in the original's words. Stays in the engine (see Open items).                                                                                                              |
| `suspend` (also `save` and `pause`) asks whether to suspend the game for later                             | changed                            | The port answers with the original's demonstration reply, because the browser has already saved the turn. See Open items: the reply reads oddly in a game that autosaves.                                             |
| Killing the dragon asks "With what?" and reads the next line raw, without the command parser               | yes                                | Our autosave is gated on `canSave`, so the line is handed to the engine as typed. Found and fixed in the polish round (`src/book/game.ts`, `command()`).                                                              |
| Message 130 is printed without an indent in the original                                                   | open                               | The extractor keeps three leading spaces from glorkz, because its tab was expanded to spaces. The engine corrects it today. See Open items.                                                                           |
| `yes` and `no` are read as raw answers, not as commands, when a question is open                           | yes                                | The book sends the line as typed while a yes or no is awaited (`command()`).                                                                                                                                          |
| A reincarnation drops what you carry where you died, empties the bottle and puts the lamp out              | yes                                | `endgame.ts`, the reincarnation routine. The reader wakes inside the building.                                                                                                                                        |
| Quitting prints its own question; quitting before the end forfeits a small bonus                           | yes                                | `loop.ts`, the quit verb; `endgame.ts`, the bonus for not giving up.                                                                                                                                                  |

## Derived logic or data

Derived from the BSD `adventure` sources, under the BSD 3-clause licence kept in
`LICENSES/BSD-3-Clause-UCB.txt`:

- **Logic.** The engine in `src/engine/` is a port of `main.c` (the command loop, with each Fortran label
  kept as a case), `subr.c` (dwarves, the pirate, death, closing, hints and the verbs), `vocab.c`
  (the word table, five letters), `done.c` (score, ranks and the endgame), `init.c` (the starting
  state and the rule numbers) and `io.c` (yes and no reads). The port keeps the original's names
  (`hdr.h` mnemonics) so the two read side by side.
- **Data.** Everything under `src/data/` is written by `tools/extract-glorkz.ts` from `glorkz`: 140
  long descriptions, 65 short descriptions, 741 travel entries, 298 words, 53 objects with their
  places, 199 messages, nine class ranks, eight hints and 32 magic messages. Each generated file
  carries the BSD notice at its top.
- **Transcripts.** `src/engine/fixtures/` holds six recorded games and the text of every message, made
  by running the original with its random calls logged. The notice is in the fixtures' README.
  The patched C and the binaries are not in the repository.
- **Our additions.** The room headings, the scenery answers, the Storybook hint ladders, every
  picture and every sound are ours. They are not derived from the original. `check:provenance` passes
  as of 2026-12-19: it checks 6019 repo files against 45924 distinctive lines from 919 original files.

Credit lives in `CREDITS.md` (the `adventure` row). The row currently gives the BSD manual date, 1991,
and names Crowther and Woods and Gillogly.

## Names

- **Underfold.** Ours. The title and the tagline ("A whole cave, folded into a book. Mind the dwarves.")
  are ours.
- **Colossal Cave.** The title of a 2023 commercial remake. It appears only in `CREDITS.md` and as
  `originalTitle` in the manifest (CLAUDE.md rule 3).
- **Storybook** and **Classic.** Ours for the two styles. "Classic" describes the rules, not the
  terminal look: there is no green terminal anywhere.
- **Room headings** (for example "end of a road") are ours; the original gives no headings. The room
  text itself is the original's.
- **Rank titles** are the original's own words for each class, shown on the results card. They are
  the original's text, from the data.
- **The twelve package names and their lines** are ours.

## Decided, and still open

- **The oyster's hint** in Storybook mentions that reading it costs points. That is the original's
  own rule for the oyster in the closed cave, kept by the engine; the Storybook hint ladders
  themselves stay free.
- **Two-word commands** work in both modes: the parser takes the 1977 style ("get lamp") and
  phrases ("pick up the lamp") alike, so Classic is not limited to two words.
- **Forget my data** clears Underfold's own saves only (the Hall asks first and keeps the player's
  Hall progress).
- Still open, listed in `NOTES.md` under Phase C: the `suspend` reply is the original's
  demonstration line; clicking scenery and dark openings in the picture is not wired (things in the
  picture are); message 130's indent is corrected in the engine rather than the extractor; the
  `hours` line lives in `src/engine/loop.ts`; six recipe signature names have no builder of their
  own and use the assembler.
