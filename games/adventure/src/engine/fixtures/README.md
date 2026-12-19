# Differential fixtures for the engine

Copyright (c) 1991, 1993 The Regents of the University of California. All rights reserved.
The game adventure was originally written by Will Crowther and Don Woods; the C version is by
Jim Gillogly. BSD 3-Clause licence, kept in `LICENSES/BSD-3-Clause-UCB.txt`.

These files are the recorded behaviour of the original BSD `adventure` program, used to prove that
the TypeScript engine prints exactly what the original prints.

## What is here

For each script `<name>`:

- `<name>.commands.txt`: the lines typed, one per line.
- `<name>.random.txt`: every call the original made to its `ran(range)` function, as
  `range result` lines, in order.
- `<name>.expected.txt`: everything the original wrote to stdout.

`all-text.expected.txt` is every long and short room description, message, magic message, rank
text and object description, printed by the original through its own `speak` and `pspeak`.

Scripts: `lamp` (the lamp running out), `death` (three deaths, reincarnation, the
"Please answer the question." and swallowed-line behaviour of `yes()`), `hints` (a hint offered,
declined, then accepted), `dwarves` (first dwarf, axe, kill, knives, the pirate's theft),
`treasure` (treasures carried to the building, score), `full` (the whole game won with the full
350 points: all fifteen treasures deposited, the magazine left at Witt's End, the cave closed and
the endgame ended with the blast; no deaths, no hints; the first answer is "no" to the
instructions, because accepting them costs five points; the pirate steals once on the way, which
is what places his chest in the maze).

## How they were made

The original sources were built as their Makefile and `setup.c` do (setup turns the `glorkz` data
file into `data.c`), in a scratch folder outside this repository, with four small changes: the
`ran()` function appends each `range result` pair to a log file; the random generator is seeded
with a fixed number given by an environment variable instead of the clock; and the build defines
away the BSD-only `__RCSID`/`__COPYRIGHT` macros so a Linux compiler accepts it. The suspend,
latency and opening-hours code is never reached by these scripts. Each script was then run
against that binary with seed 1 (also for `full`; the seed did not make the game impossible) and its stdout and log captured. The patched code is not stored here.

The test `../differential.test.ts` feeds the Classic engine the same lines and a random source
that replays the log (failing at the first request whose range differs) and requires the output
to match character for character.
