# Oinkway — changes from the original

Original: `pig` from the BSD games, copyright 1992 and 1993 the Regents of the University of
California (the manual is dated 10 June 1993). The source does not name an author; the BSD
`AUTHORS` file lists it as unknown. Facts come from reading `pig.c` and `pig.6` and from running
the compiled program outside the repository (see `NOTES.md`). Everything here is our own wording.

## The soul we kept

A line-by-line filter that turns what you type into Pig Latin, exactly, rule by rule, and gives
up loudly on a word too long for its buffer. The original is a tool for playing with words, and
it reads like a secret handshake. Oinkway keeps that exact rule set in its Berkeley dialect and
builds a farmyard around it: two gossiping piglets, a farmer who is always a step behind, and a
game of dice at the trough for when the gossip is done.

## Changes

| Area         | Original                                | Reborn                                                        | Why                                                                         |
| ------------ | --------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Presentation | Standard input and output on a terminal | A farmyard in Canvas 2D with panels, two looks (sunny, night) | A player should see the words being turned, not only read the result        |
| Controls     | Pipe text in, read text out             | Keys and mouse: Eavesdrop, Decode, Encode, Secret Notes       | Games need something to do; typing is kept where the player types an answer |
| Rules        | One dialect: the Berkeley rules         | Berkeley exactly, plus `-yay` and `-hay` playground dialects  | The two extra ways are for playing, and the Daily always uses Berkeley      |
| Gameplay     | None: a filter                          | Eavesdrop, Decode and Encode rounds, a Daily Gossip           | The rules need a reason to be learned                                       |
| Feedback     | A message on standard error             | "ate too much!" said by Pip, and a hidden package             | Keeps the original's joke, in the farmyard                                  |
| Content      | The manual, written in Pig Latin        | Our own story templates, cast and dialogue                    | Content is written from scratch                                             |
| New game     | None                                    | Pig, the folk dice game, in three variants with four animals  | An owner-approved addition; see below                                       |

**The dice game is an owner-approved addition, not from BSD.** Pig is a folk dice game with no
connection to the BSD `pig` program, and nothing in it is taken from that source. Its optimal
play is solved by value iteration after Neller and Presser's formulation; the animals are ours.

## Quirks and bugs in the original

| Quirk                                                                                                      | Kept?                               | Note                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A word that starts with `y` keeps its letters: `yellow` becomes `yelloway`                                 | yes                                 | Kept in the Berkeley dialect, and the dialect's description says so.                                                                                                      |
| A word at the very end of the input, with nothing after it, is dropped                                     | fixed by default; kept as an option | `translate` finishes the last word; `{ endOfText: 'drop' }` reproduces the original, and a test checks both. A player typing a note would otherwise lose their last word. |
| A word over 1,024 letters stops the program with "ate too much!"                                           | yes                                 | The limit is kept. Secret Notes shows the message in Pip's speech bubble.                                                                                                 |
| The moved consonants are written past the end of the word in the C buffer, so a long word could overrun it | dropped                             | We keep the 1,024-letter limit and no more; the overrun is an artefact of C buffers, not a rule.                                                                          |
| Apostrophes, digits, accents and emoji split words or pass through untouched                               | yes                                 | Letters are ASCII `A–Z` and `a–z` only, as in the C locale. `don't` becomes `onday'tay`.                                                                                  |

## Derived logic or data

The Pig Latin translator in `src/engine/latin/pigout.ts` is a port of the rules in `pig.c`. The
header comment of that file names the source and its copyright. The golden fixture
(`src/engine/testing/pig-golden.txt`) is a capture of the compiled program's output, with
words from the collection's own word list as input.

The dice game's optimal play tables are computed by our own solver. The method follows Neller and
Presser's published formulation, and the first-player figure 0.5306 for Standard to 100 is theirs,
quoted as a check. No code or data is taken from them.

The translation rules are ported from `pig.c`, so `CREDITS.md` credits the program for them, and
the Regents' notice that covers it is the collection's `LICENSES/BSD-3-Clause-UCB.txt`. No text
of `pig.c` or `pig.6` is in the repository.

## Names

- **Oinkway** is our title. The BSD name `pig` appears only in `CREDITS.md` and as `originalTitle`
  in the manifest.
- **Pig** names the folk dice game. It is a generic name for the game, not a trademark.
- **Pig Latin** is the name of the word game; the Berkeley program's dialect is called "Berkeley"
  in the game.
- The cast is ours: **Pip** and **Truffle** (the gossips), **Henrietta** the hen, **Gruff** the goat,
  **Clover** the cow, **Rusty** the fox.
