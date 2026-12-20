# Homeward — changes from the original

Original: `backgammon` and its tutor `teachgammon` from the BSD games, copyright the Regents of the
University of California (1980; the source's version message is dated Friday 10 October 1997). The
author is Alan Char, as its manual says (copyright the Regents of the University of California). Facts come from reading the C source, the manual and
the tutor's structure, and from running the compiled 1980 player outside the repository (see
`NOTES.md`). Everything here is in our own words.

## The soul we kept

A race of fifteen checkers each, decided by two dice and by the choices between them: when to make
a point, when to leave a blot, when to run and when to hold. The original was a program that
played a fair game with you in a terminal, and it kept its rules strict. Homeward keeps that
decision loop and its 1980 opponent's habits, and builds a coach, lessons and a room around them.

## Changes

| Area         | Original                                                       | Homeward                                                                         | Why                                                                   |
| ------------ | -------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Presentation | A text board on a terminal, with a bell for complaints         | A Canvas 2D board in two rooms, Café Table (light) and Lamplit Study (dark)      | A checker's place should be seen, not only typed                      |
| Controls     | Typed moves and single-letter prompts                          | Click, drag, double-click, keyboard cursor, and the Notation box for typed moves | Typing stays for players who want it; the board is for everyone       |
| Rules        | Either die may be played when only one can be                  | The standard larger-die rule is enforced                                         | The usual rule; the Gamekeeper keeps the 1980 choice when it is legal |
| Moves        | `13-6` on a two-die route: "Move not rolled"                   | A two-die hop is accepted when it has one route                                  | The move is legal; the error was a language gap                       |
| Match play   | A running score of points; no match                            | Matches to 1, 3, 5 or 7 points                                                   | A match gives a game a shape from start to finish                     |
| Crawford     | None                                                           | The Crawford rule in matches                                                     | The leader cannot be doubled out in the game that decides it          |
| Cube         | Offered before a roll, up to 64, as points                     | Offered before a roll, only as match points, ceiling 64 kept                     | The cube is a way to raise a match, not a score of its own            |
| Opponents    | One computer player (the 1980 brain), played as the gamekeeper | Gamekeeper (the same brain), Strategist and Champion                             | Three opponents, each with a different way of thinking                |
| Coach        | None                                                           | One-line notes on every move, counted out of 36, and a hint on H                 | A player can see why a move is good, in plain words                   |
| Teaching     | The tutor's chapters and a scripted practice game              | Nine lessons in the tutor's chapter order, in our own words, and a guided game   | The lessons teach the same ideas with our own text and board          |
| Daily        | None                                                           | A Daily Position with one clear answer, the same for everyone                    | A short puzzle a day, checked before it is set                        |
| Two players  | Two people, one terminal, the program as gamekeeper            | Table for two, with the gamekeeper checking every move and the coach available   | The same idea, with the board on screen                               |
| Notation     | The move language for typing moves                             | The same language in a Notation box, and a Classic notation challenge            | The language is kept; the challenge is ours                           |
| Save         | `S` or `-s file` to save and restore a game                    | Automatic checkpoints between turns; Continue on the title screen                | A player should not have to remember to save                          |
| Sound        | Terminal bell                                                  | Synthesised dice, checkers, cube and a cascade on the home run                   | Sound is quiet and optional; the Hall's volume applies                |
| Hidden test  | A hidden password at the colour prompt lets a tester type dice | Not kept                                                                         | It was a tester's back door, not a rule                               |
| Content      | The tutor's text and its scripted game                         | Our own lesson text, cast and coach notes                                        | Content is written from scratch                                       |

## Quirks and bugs in the original

The 1980 player is the Gamekeeper, and it keeps its quirks, because they are what makes it that
player. The table says which are kept and why.

| Quirk                                                                                                     | Kept? | Note                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open men are counted on every point, so the test adds the same 300 to every candidate and decides nothing | yes   | Kept in the Gamekeeper's port. The Strategist and Champion do not use it.                                                                          |
| Indirect shots (through open points) are never counted                                                    | yes   | The Gamekeeper counts direct shots only, as the original did. Homeward's own shot counts (`features.ts`) include indirect shots.                   |
| In a race, the farthest man back is compared with a value left over from the last move before the race    | yes   | Kept as `OriginalMemory`, so the Gamekeeper races as the original raced.                                                                           |
| Its shot table is not out of 36; the numbers rank candidates and are not probabilities                    | yes   | Kept in the Gamekeeper. The Coach's notes count the 36 rolls exactly.                                                                              |
| When only one die can be played, the original lets either die be used                                     | fixed | Homeward enforces the larger-die rule. The Gamekeeper keeps the 1980 choice when it is legal and picks again when it is not (once in 2,926 moves). |
| There is no match play and no Crawford rule                                                               | fixed | Added: matches, and the Crawford game.                                                                                                             |
| The manual's BUGS section says the strategy needs a lot of work                                           | noted | The Gamekeeper is kept as the 1980 player; the newer opponents are ours.                                                                           |
| The version message is dated 1997; the code's copyright starts in 1980                                    | noted | Trivia only. The date does not change play.                                                                                                        |

## Derived logic or data

- **The Gamekeeper's player.** `src/engine/ai/original.ts` is a port of `backgammon/move.c`,
  `backgammon/extra.c` and `common_source/{allow,one,odds}.c`, line for line in its rules and its
  order of operations. The file's header names the source and its licence (BSD-3-Clause-UCB, the
  Regents of the University of California). The notice is in `LICENSES/BSD-3-Clause-UCB.txt`, and
  the game is credited in `CREDITS.md`.
- **The 1980 capture.** `src/engine/testing/original-capture.txt` holds the compiled program's
  choices: positions, dice, the moves it chose and its cube decisions, with no program text. The
  tests replay it.
- **The move language.** `src/engine/notation.ts` follows the behaviour of the original's move
  state machine (`common_source/table.c`) and its checks (`check.c`). The code is ours; the credit is
  the same notice.
- **Not reused.** The tutor's text and its scripted game, the manual's text, the terminal messages,
  and the hidden password are not in the repository.
- **Ours.** The Strategist, the Champion and its network (trained from random weights by our own
  self-play), the Coach's notes, the Daily Position, the lessons and the packages.

## Names

- **Homeward** is our title. The BSD name `backgammon` appears only in `CREDITS.md` and as
  `originalTitle` in the manifest, and in the About page as the program's name.
- **Gamekeeper, Strategist, Champion** are our opponent names. "Gamekeeper" describes the 1980
  program's role; it is not the original's wording.
- **Café Table** and **Lamplit Study** are our two rooms.
- **Backgammon!** is a package name. It uses the generic name of the game, not a trademark.
- **Notation**, **Classic notation** and **the 1980 notation** describe the move language, which is
  the original's, named in our words.
- **Light** and **Dark** are the two sides, and **Daily Position** is our name for the puzzle.
