# 0002 — Engine port and differential testing against the 1977 program

- **Status:** Accepted (engine and differential tests passed at checkpoint 2, 2026-12-11; the sixth
  script, the whole 350-point game, was added in the re-check after it).
- **Date:** 2026-12-19

## Context

The promise of Underfold is the original's own game: the same rooms, words, dwarves, lamp, points and
endings, with the presentation rebuilt around it. The brief (prompt 21, §10) asks for the rules to be
proved, not assumed. The original is a C program, a translation of a Fortran original, full of `goto` labels that name the next step of a command. Its text is in a data file
(`glorkz`) that is plain text; `setup.c` only obfuscates it when the C game is built.

Two things had to be true at once: the engine must print exactly what the original prints, and the
game must be able to change its style (Classic and Storybook) without the engine learning what a
"style" is.

## Decision

- **A port, not a rewrite.** `src/engine/loop.ts` is `main.c`'s command loop, with each Fortran label
  kept as a `case` (`src/engine/labels.ts` names the labels). The other files map onto the C sources:
  `actions.ts` (the verbs of `subr.c`), `motion.ts` (movement, `march` and `mback`), `dwarves.ts`
  (`fdwarf` and the pirate), `hints.ts` (`checkhints`), `endgame.ts` (`done.c` and the closing),
  `io.ts` (`getin`, `yes`), `vocabulary.ts` (`vocab.c`, five letters only) and `world.ts` (the globals
  of `hdr.h` and `init.c`). The original's names are kept so the two read side by side.
- **Resumable and pure.** `Adventure.input(line)` returns a `Turn`: the exact characters the original
  would write for that step, the events the book draws, and what the game waits for (`command`,
  `yes-no` or another question). The engine has no DOM and no clock. Randomness comes in through a
  `RandomSource` (`ran(range)`), so the same numbers replay the same game.
- **Save only at the prompt.** `save()` is allowed only when `canSave` is true, that is, at the
  ordinary command prompt. Some questions read the next line raw (the dragon's "With what?"), so they
  are not save points ([ADR 0003](0003-save-format.md)).
- **One rule table.** Every difference between the two styles is one constant in `src/engine/rules.ts`
  (`CLASSIC` and `STORYBOOK`): lamp turns, the dwarves' hit constant, unlimited reincarnation, points
  per death, and how hints work. The engine reads the table and never tests which style it is in.
  The Storybook constants are documented in [CHANGES-FROM-ORIGINAL.md](../CHANGES-FROM-ORIGINAL.md).
- **Data from the source, by a script.** `tools/extract-glorkz.ts` reads `glorkz` (from the read-only
  originals folder, never copied into the repo) and writes typed modules into `src/data/`. The output is
  deterministic, and each generated file carries the BSD notice. The parser (`tools/glorkz-parser.ts`) and
  its emitter have their own test. The counts are checked by `src/data/data.test.ts`.
- **The differential proof.** Outside the repository, a scratch build of the original was patched in four
  small ways only: `ran()` logs each `range result` pair, the random generator takes a fixed seed from an
  environment variable instead of the clock, and two BSD-only macros are defined away so a Linux
  compiler accepts the source. The suspend, latency and opening-hours code is never reached by the
  scripts. Six command scripts were played through it:
  `lamp`, `death`, `hints`, `dwarves`, `treasure` and `full` (the whole 350-point game, seed 1). The
  transcripts and the random logs are stored in `src/engine/fixtures/` with the notice. The patched C
  and the binaries are not stored.
- **The test replays, it does not regenerate.** `src/engine/differential.test.ts` feeds the Classic
  engine each script's lines and a random source that returns the logged numbers. It fails at the
  first request whose range differs, and requires the output to match character for character.
  `src/engine/all-text.test.ts` prints every description, message and rank text and compares them the
  same way.

## Consequences

- Proof of faithfulness is strong for Classic: six complete games match the original character for
  character, including a full 350-point game. Any change to the engine that alters a printed character
  fails a test that names the script.
- The differential proof covers Classic only. Storybook's rules are tested by unit tests on the rule
  table and on the engine's behaviour under those rules (`src/engine/rules.test.ts`); they are not
  compared with any original, because none exists.
- The fixtures cannot be regenerated from the repository alone. Regenerating them needs the scratch
  build outside the repo. That is deliberate (the patched C is not stored), but it means a future
  maintainer has to rebuild the reference from the BSD sources to add a script. The scratch build's
  steps are not written down in the repository yet; that is a known gap.
- Labels make the engine look unlike idiomatic TypeScript. That is the price of a line-by-line port
  that can be checked against the C. The engine's files say which label they port, and the
  differential test is what keeps the port honest.
- Known deviations, all recorded: message 130 keeps three leading spaces that the original does not
  print (the extractor reads an expanded tab), and the `hours` reply is typed into `src/engine/loop.ts`
  rather than read from the data. Both are listed in [CHANGES-FROM-ORIGINAL.md](../CHANGES-FROM-ORIGINAL.md).
- The engine exposes `objectsAt`, `objectState` and `blastBonus` for the book and the milestones, so
  the book never reads engine fields directly. Adding a field to the engine means adding it to the
  save's named fields in `adventure.ts` as well.
