# Question banks — the file format

Every subject in Either Way is one plain-text file in `src/banks/<subject-id>.txt` (UTF-8, LF line
endings). The format keeps the soul of the original `quiz` data files — a row of categories
separated by colons, each category written in a tiny answer-pattern language — and adds a header,
per-row source references and a few kinds of category. Every word in every bank is ours, written
from the references listed in [`SOURCES.md`](SOURCES.md); nothing comes from the BSD data files.

`pnpm --filter @usr-games/game-quiz banks` (and the unit tests) validate every file.

## Lines

| Line starts with | Meaning                                                       |
| ---------------- | ------------------------------------------------------------- |
| `#`              | A comment for editors. Ignored by the game.                   |
| `@`              | A header directive. All directives come before the first row. |
| (blank)          | Ignored.                                                      |
| anything else    | A row.                                                        |

A line that ends with a single `\` continues on the next line (as in the original).

## Header

```text
@id capitals-europe
@title Capitals of Europe
@shelf Capitals
@categories Country : Capital : Flag
@kind Flag flag
@pair Country > Capital
@asof 2026-12-05
@quip Close. Geography is a moving target, but not that fast.
@quip The map is right there in your head. Somewhere.
```

| Directive     | Required          | What it says                                                                                              |
| ------------- | ----------------- | --------------------------------------------------------------------------------------------------------- |
| `@id`         | yes               | The subject id; equals the file name without `.txt`. Lower-case kebab-case.                               |
| `@title`      | yes               | The subject's name in the picker.                                                                         |
| `@shelf`      | yes               | The picker group: `Capitals`, `Science`, `Nature`, `Words`, `Culture` or `Computing`.                     |
| `@categories` | yes               | The display labels of the columns, in order, separated by `:` (2 to 5 columns).                           |
| `@kind`       | no                | `@kind <Label> <kind>` gives a column a kind (below). Columns without one are `text`.                     |
| `@pair`       | yes               | `@pair <Question label> > <Answer label>`: the headline direction, used by the Daily, Blitz and the demo. |
| `@asof`       | when facts change | The date the facts were checked (capitals, anything political or still being discovered).                 |
| `@quip`       | yes, 3–5          | One line the host may say after a wrong answer. Wry, never mean, all ages, our own words.                 |

## Rows

```text
Austria : Vienna|Wien : at   # wf
Belgium : Brussels|Brussel|Bruxelles : be   # wf
```

- Cells are separated by an unescaped `:`. Spaces around each cell are trimmed.
- Every row ends with its **source reference**: `#` followed by one or more source keys
  (separated by spaces or commas) defined for this subject in `SOURCES.md`. A key may carry a
  detail after a colon, such as a page, act and scene, or catalogue number: `# mit:hamlet-3.1`,
  `# oeis:A000045`. A row without a reference fails validation.
- A row has exactly as many cells as `@categories` has labels.
- An **empty cell** means "nothing to ask here": the row is skipped for any question or answer in
  that column, exactly as the original skipped empty fields.

## The answer-pattern language

Each cell is a pattern. Its **first spelling** is the one players see; every spelling it describes
is accepted as an answer.

| Write    | Means                                                    | Example            | Accepts                |
| -------- | -------------------------------------------------------- | ------------------ | ---------------------- |
| `a\|b`   | alternatives; the first is shown                         | `Vienna\|Wien`     | Vienna, Wien           |
| `{x}`    | optional part (shown, because it comes first in `[x\|]`) | `{saguaro }cactus` | saguaro cactus, cactus |
| `[a\|b]` | a group inside a cell                                    | `Sofi[a\|ya]`      | Sofia, Sofiya          |
| `\`      | the next character is literal                            | `Ratio\: 2\:3`     | Ratio: 2:3             |

Escape these characters when you mean them literally: `\:` `\|` `\{` `\}` `\[` `\]` `\#` `\\`.

Comparisons ignore letter case, accents, repeated spaces and (for `text` and `verse`) punctuation,
so never list case, accent or punctuation variants. List **genuinely different names and
spellings** (`Kyiv|Kiev`, `Myanmar|Burma`).

**The matcher does not backtrack** (faithful to the original's `rxp.c`). Once an alternative
matches, later alternatives of the same group are never tried. Put a longer alternative **before**
a shorter one that begins it:

```text
[ab|a]c            right: accepts abc and ac
[a|ab]c            wrong: abc is never accepted
Congo Republic|Congo   right
Congo|Congo Republic   wrong
```

The validator expands every spelling and fails the bank if the matcher would reject any of them.

## Kinds of column

| Kind       | Cells hold                                                                              | Compared                                                                                          | Typed answer?        |
| ---------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------- |
| `text`     | Words and names (the default).                                                          | Case, accents, punctuation and spacing ignored; one typo forgiven on answers of 5 letters or more | yes                  |
| `verse`    | A line of poetry or prose.                                                              | As `text`; up to two typos on answers of 20 letters or more                                       | yes                  |
| `number`   | Digits only (`26`, `1990`).                                                             | Exactly, digits only                                                                              | yes                  |
| `sequence` | Numbers separated by `, ` (`1, 1, 2, 3, 5, 8`).                                         | Commas and spaces interchangeable                                                                 | yes                  |
| `morse`    | Dots and dashes with `.` and `-` (`.-`).                                                | Exactly; `·` `•` `−` `–` `_` are read as `.` and `-`                                              | yes                  |
| `command`  | A shell command (`ls -l`).                                                              | Exactly, apart from spacing; shown in monospace                                                   | yes                  |
| `glyph`    | A symbol keyboards cannot type easily (`α`).                                            | —                                                                                                 | multiple choice only |
| `flag`     | An ISO 3166-1 alpha-2 code in lower case (`at`); the game draws the flag.               | —                                                                                                 | multiple choice only |
| `clue`     | A short description (`list the files in a directory`), fine to read but unfair to type. | As `text`                                                                                         | multiple choice only |

## Which directions are asked

Any two columns of a subject make a question, either way round. The game works out what is fair:

- A question value that appears in several rows (the young of many animals is a _cub_) accepts the
  answer of any of those rows.
- When one question would have too many right answers to type (a play has many lines), that
  direction is offered in multiple choice only.
- `glyph`, `flag` and `clue` columns can be the question in any mode but the answer only in
  multiple choice.

## Rules for writing banks

1. Facts from reliable references only; every row cites its source key; facts that change carry
   `@asof`.
2. Our own wording everywhere. Quotations (Shakespeare, poetry) come from public-domain texts only,
   quoted exactly from the cited edition.
3. All ages: no crime, no cruelty, no fictional worlds under copyright, no trademarks.
4. 40 to 120 rows a subject, unless the subject itself is smaller (the Greek alphabet has 24
   letters); the subject's notes in `NOTES.md` say why.
