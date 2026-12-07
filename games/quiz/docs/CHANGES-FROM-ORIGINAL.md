# Either Way — changes from the original

Original: `quiz` from the BSD games, by Jim R. Oldroyd at The Instruction Set (1991; the source files
and the manual carry 1991 and 1993, the manual is dated May 1993, and the manifest keeps the first
year). The verified facts, with file and line references, are in [NOTES.md](NOTES.md); this page
summarises them in our own words.

## The soul we kept

A subject is a row of categories, you may name any two of them in either order, and every answer
is a tiny pattern so that every accepted spelling counts. A wrong try keeps the question open, an
empty line gives up and shows the answer, and the score is rights over everything you spent. The
tutorial idea, that what you gave up on should come back, is kept too. Everything below serves that
loop.

## Changes

| Area            | Original                                                                                                                                    | Reborn                                                                                                                                                                                                        | Why                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Presentation    | Lines of text on a terminal                                                                                                                 | A TV quiz show: Daytime and Late Night looks, a flip board, a split-flap sign, a host named Ray, an audience, sound                                                                                           | Make the either-way idea something you can see and hear; the flip is the signature moment         |
| Controls        | A command line naming the categories, then typing at a prompt                                                                               | A game menu, set-up pages and one key per action; Enter answers, Enter on empty gives up, 1 to 4 choose, ↑ ↓ or F flip, Esc backs out                                                                         | Playable from the Hall with keyboard or mouse                                                     |
| Choosing a pair | Name two categories on the command line                                                                                                     | Pick a subject on its shelf, then "Ask with" and "Answer with"; a Flip button swaps them; in a round, flip with ↑ ↓ or F                                                                                      | Same freedom, no typing of category names                                                         |
| Round length    | No length: the quiz runs until every question of the subject is answered                                                                    | Ten, twenty or thirty questions in Classic                                                                                                                                                                    | A session of minutes                                                                              |
| Answers         | Typed only                                                                                                                                  | Typed, or four choices; some pairs (flags, glyphs, clues) are choice only; Blitz, Party and the Daily let an empty Enter swap to choices                                                                      | Faster, friendlier modes; the choices are generated from the same column and are never a giveaway |
| Forgiveness     | The pattern language and ASCII case-insensitivity only                                                                                      | The same matcher, then folding of case, accents, spacing and punctuation, then one typo on longer answers; never an answer that belongs to another question                                                   | A missing accent or a slip should not cost a point; see ADR 0002                                  |
| Rules           | One mode, `-t` for the tutorial                                                                                                             | Classic, Learn, Blitz, Party and Daily Ten                                                                                                                                                                    | Five reasons to come back                                                                         |
| Tutorial        | Weighted repetition inside one run: about four draws in five bring back an asked question not yet answered; nothing remembered between runs | Learn: the same four-in-five rhythm, plus Leitner boxes (0, 1, 2, 4, 8, 16 days) saved between sessions, and a mastery wall                                                                                   | The original forgot you the moment it exited; spaced repetition is what makes it work over days   |
| Randomness      | Seeded from the clock; no two runs alike, nothing reproducible                                                                              | A seed per round; the Daily's is the date's, so everyone gets the same ten                                                                                                                                    | A shared Daily and rounds that replay exactly in tests                                            |
| Difficulty      | None                                                                                                                                        | None to choose: typed or choice is the dial. Choice is worth less in the scoring modes                                                                                                                        | Honest scoring, no levels                                                                         |
| Content         | 32 subjects in data files                                                                                                                   | Twenty subjects on six shelves, every bank written for this game from cited sources, with a source key on every row                                                                                           | The originals' files contain third-party text; rule 1 of the project                              |
| Flags           | None                                                                                                                                        | 131 national flags drawn as SVG from their construction sheets, some sizes approximate; detailed arms, figures, buildings and non-Latin script are left out, and those countries keep their capital questions | Capitals are better with a picture; zero raster                                                   |
| Host's wit      | The manual's one admitted bug: "pretty cynical about certain subjects"                                                                      | Ray remarks after a wrong answer, from a few lines each subject carries (`@quip`), and a package for collecting twenty                                                                                        | The same wit, warmer, all ages                                                                    |
| Players         | One                                                                                                                                         | One, or two to four taking turns at the podiums in Party                                                                                                                                                      | A room game                                                                                       |

## Quirks and bugs in the original

Details and evidence are in [NOTES.md](NOTES.md).

| Quirk                                                                                                               | Kept?    | Note                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| The matcher never backtracks: the first alternative that matches is kept even if the rest of the pattern then fails | yes      | Reproduced exactly; our banks are validated against it, so a spelling that the matcher would reject cannot be written by accident |
| Either closing bracket closes either kind of group; only `}` adds the empty alternative                             | yes      | Part of the faithful matcher                                                                                                      |
| A trailing `\` is dropped, an unescaped `:` ends a pattern without an error, the "too long" check counts tokens     | yes      | Same                                                                                                                              |
| Reads one character past the end of the reply on a failed literal                                                   | dropped  | A C buffer detail with no visible effect; JavaScript strings are bounds-safe                                                      |
| A long question overflows a copy buffer                                                                             | dropped  | Not reachable; our banks are short and checked                                                                                    |
| The list a subject replaces is never freed                                                                          | dropped  | A memory leak in C, irrelevant here                                                                                               |
| Case folding is ASCII only, so an accented capital never matches                                                    | extended | The matcher keeps it; the forgiving layer on top folds case and accents                                                           |
| Question order is not uniform: questions following a run of answered ones come up more often                        | yes      | Classic uses the original's selection loop, so the order has its character; Blitz and the Daily draw uniformly                    |
| A revealed question in tutorial mode is never retired                                                               | partly   | The engine keeps the rule; Learn uses its own schedule, in which a shown answer returns the card to the first box                 |
| Empty fields: a row with nothing in the asked or answered column is skipped                                         | yes      | An empty cell in a bank means "nothing to ask here"                                                                               |
| Unseeded randomness                                                                                                 | fixed    | Seeded, see above                                                                                                                 |
| Reveals count as wrongs, not as extra guesses                                                                       | yes      | The score line and the Classic results card do the same                                                                           |

## Derived logic or data

- **The answer-pattern matcher** in `src/engine/pattern.ts`, ported from the original `rxp.c`: the
  compiler's token stream with jump offsets, the shared cursor and the recursion, and the "expansion"
  that prints the first spelling. It is proved against the C program's own results (see [NOTES.md](NOTES.md)
  and [ADR 0002](adr/0002-faithful-matcher-forgiving-judge.md)).
- **The round** in `src/engine/classic.ts`, adapted from `quiz.c`: the selection loop, the tutorial draw
  (above 20 out of 100), the handling of extra guesses and reveals, and the score as rights over
  rights, wrongs and extra guesses in integer arithmetic.
- **Nothing from the data files**: they were opened only to learn the format and the list of
  subjects. Every question, quotation and quip is ours; public-domain quotations come from the
  editions cited in [SOURCES.md](SOURCES.md).

Both source files carry the "Adapted from ... BSD licence: see LICENSES/" header. The Regents of the
University of California notice that [`LICENSES/README.md`](../../../LICENSES/README.md) lists for most
games is [`LICENSES/BSD-3-Clause-UCB.txt`](../../../LICENSES/BSD-3-Clause-UCB.txt), and the game has its
row in [`CREDITS.md`](../../../CREDITS.md).

## Names

- **Either Way** is our title. The UI calls the original "the Berkeley random-knowledge quiz"; its
  program name, `quiz`, appears in the manifest as `originalTitle` and in the credits.
- **Ray** is an original character, a dapper host with a vintage terminal for a head.
- The **Daytime Show** and the **Late Night Show** are the light and dark looks.
- **Classic**, **Learn**, **Blitz**, **Party** and **Daily Ten** are our names for the modes; the
  original's `-t` tutorial is Learn.
- A subject's columns keep plain names (Country, Capital, Flag), and a **pair** is two columns in a
  chosen direction.
