# 0002 — The original's matcher exactly, and a forgiving judge on top

- **Status:** Accepted
- **Date:** 2026-12-05

## Context

The original `quiz` wrote every answer as a small pattern: `a|b` for alternatives, `{x}` for an
optional part, `[...]` for grouping. Its matcher in `rxp.c` has two properties that matter for a
game built on it. It never backtracks: the first alternative that matches is kept even when the rest
of the pattern then fails, so `[a|ab]c` rejects `abc`. And it forgives nothing else: ASCII case is
the only leniency, so a missing accent or a slipped key is simply wrong.

Prompt 20 asks for both: the original's pattern language reproduced faithfully, and forgiveness
(case, accents, whitespace and "one-typo forgiveness on long answers, shown as accepted: did you
mean ..."). The risk is that a loose re-implementation changes which answers the original accepted,
and that blanket forgiveness makes a wrong answer count (Niger for Nigeria, Samos for Samoa).

## Decision

**1. Port the matcher literally.** `src/engine/pattern.ts` keeps the original's design: a pattern
compiles to a flat token stream in which groups and alternatives carry the index of what follows
them, and matching walks the stream with one shared cursor, so it does not backtrack. Quirks are
kept: either closing bracket closes either kind of group (only `}` adds the empty alternative), a
trailing `\` is dropped, an unescaped `:` ends the pattern, and ASCII-only lowercasing. It is not
translated into a regular expression, because that would repair the quirks.

**2. Prove it against the C.** A differential harness kept outside the repository compiled the
original `rxp.c` and a small driver, and fed it 4,200 random patterns over the alphabet
`a b c | { } [ ] \ :` and space (1,567 of them compile errors) and 44,437 pattern and input pairs
(5,766 matches), recording the expansion of every pattern that compiles. The TypeScript agrees on every
case. The recorded results are in `src/engine/testing/rxp-corpus.txt` (our own generated data) and
`pattern.test.ts` replays them on every test run.

**3. Make the banks fit the matcher.** `validateSubject` expands every spelling a cell describes and
requires the faithful matcher to accept each one, so a bank author cannot write `Congo|Congo
Republic` and silently lose "Congo Republic".

**4. Put forgiveness on top, as separate steps.** `judge` (`src/engine/judge.ts`) tries, in order:
   1. **The matcher** on what was typed. Anything the original accepted is a right.
   2. **Folding by column kind** (`fold.ts`): case, accents, spacing and punctuation are removed for
      names and verse; numbers ignore spaces and commas; sequences ignore the separator; Morse
      accepts the dot and dash look-alikes; commands ignore case and spacing only; glyphs and flags
      are compared as they are. A folded match is a right.
   3. **The other-answer check.** If what was typed is, or the matcher accepts it as, the answer to a
      different item in the same question set, the verdict is wrong, and it carries that other answer
      so Ray can say it answers a different question.
   4. **The typo allowance.** For a name, one slip (insertion, deletion, substitution or a swap of two
      neighbours) on an answer of five letters or more; for verse, one slip from five letters and two
      from twenty. Other kinds allow none. The slip is forgiven only if no other answer in the set is
      as near to what was typed as the right one is. A forgiven answer shows "accepted · did you mean
      ..." and counts as a right.

**5. Choice-only pairs.** A column of glyphs, flags or clues, or an item with more than three right
answers, is not typed at all: forgiveness is for text a person can fairly be asked to type.

## Alternatives considered

- **A regular-expression matcher.** Smaller, but it would accept answers the original rejected and
  hide the quirks the banks are validated against.
- **A forgiving matcher alone, with no faithful one beneath.** Cannot prove that everything the
  original accepted is still accepted.
- **Forgiveness by fixed edit distance for everything.** Neighbours in a set turn into each other
  (Samoa and Samos are one letter apart), and short answers collide; hence the length thresholds
  and the nearer-answer rule.

## Consequences

- Anything the original accepted is a right here; the extra leniency can only add rights, never take
  one away.
- A right answer typed with a slip is still a right and costs nothing, but its note is honest about
  it, and the package `typo-forgiven` is earned the first time it happens.
- The other-answer check means a plausible wrong answer is a wrong, however close, which is the
  point of a quiz that asks both ways round: the same word may be a question in one direction and
  an answer in the other.
- Bank authors write patterns knowing the matcher does not backtrack. The checker reports every
  spelling the matcher rejects, so the surprise is found when the bank is written and not in play.
- The typo allowance is tuned by constants in `fold.ts` (`typoAllowance`); changing a threshold is a
  one-line change, covered by `fold.test.ts` and `judge.test.ts`.
- The matcher lowercases ASCII only, as the original did, and the fold step covers the rest, so a
  typed `ZÜRICH` is a right through folding, though the matcher alone would miss it.
