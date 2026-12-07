# Either Way — notes

The lab notebook for Either Way (`games/quiz`), reborn from BSD `quiz`. Verified facts about the
original, the proof that our matcher behaves like it, the question banks and their checks, and the
decisions taken on the way. Dates are 2026-12-05 unless a row says otherwise.

## Sources studied

The original lives outside the repository, read-only, in
`E:\Projects\BSDGames\BSDGames-master\quiz`. Nothing from its data files was copied; they were
opened only to learn the file format and the list of subjects.

| File                     | What we learned                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| `quiz/quiz.c`            | Command line, index and data loading, the question loop, tutorial weighting, scoring.              |
| `quiz/rxp.c`             | The answer-pattern language: compiler, matcher and the "expand" that prints the canonical answer.  |
| `quiz/quiz.h`            | Buffer sizes (`LINE_SZ` 1024, `RXP_LINE_SZ` 8192) and the question record (`asked`, `answered`).   |
| `quiz/quiz.6.in`         | The manual: synopsis, the two-category idea, the pattern syntax, the `-t` tutorial, the one "bug". |
| `quiz/datfiles/index.in` | The 32 subjects and their category names (read for the list of subjects only).                     |

**Year.** Every source file carries "Copyright (c) 1991, 1993" (`quiz.c:4`, `rxp.c:4`,
`quiz.6.in:3`); the manual is dated May 31, 1993 (`quiz.6.in:35`). The manifest keeps **1991**, the
first year. Authors: Jim R. Oldroyd at The Instruction Set, with Keith Gabryelski at Commodore
Business Machines credited on `quiz.c` (`quiz.c:7-9`).

## The hooks, verified

| Hook (prompt §1)                                               | Verdict                                                                                                                                                                                                                                                                                                                                                                | Evidence                                                                                                    |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Any two categories, either direction                           | **True.** You name any two categories of one subject; questions come from the first and answers are expected from the second; swap them to reverse.                                                                                                                                                                                                                    | `quiz.6.in:72-83`; `get_cats`, `quiz.c:196-226` (both must match a category of the same subject and differ) |
| Forgiving answers via `\|`, `{}`, `[]`                         | **True, within limits.** Alternatives and optional parts are the only forgiveness, plus ASCII case-insensitivity. There is no typo tolerance and no accent folding: a missing accent or a slip is simply wrong.                                                                                                                                                        | `rxp.c:45-64` (metacharacters), `quiz.c:291-292` (`downcase` then `rxp_match`), `rxp.c:222`                 |
| A tutorial mode with spaced repetition                         | **Partly.** `-t` brings back questions you gave up on (revealed with an empty line) inside the same run, and draws them first 79 % of the time. It is weighted repetition within one session, not spaced repetition over days; nothing is remembered between runs. Either Way's Learn mode keeps the original's 79 % rhythm and adds a Leitner schedule that persists. | `quiz.c:254-259`, `quiz.c:300-303`, `quiz.6.in:61-65`                                                       |
| Gloriously eclectic subjects                                   | **True.** 32 subjects, from capitals and elements to Shakespeare's next line, flower meanings, `ed` commands, locomotives, Inca successors, Middle-earth capitals and the Uniform Commercial Code.                                                                                                                                                                     | `datfiles/index.in`                                                                                         |
| The manual's only bug: "pretty cynical about certain subjects" | **True.** It is the whole BUGS section.                                                                                                                                                                                                                                                                                                                                | `quiz.6.in:117-119`                                                                                         |

## Verified behaviour of the original

All read from the code; the matcher was also compiled and run (below).

- **The question.** The question category's first spelling (the "expansion") is printed followed by
  a question mark (`quiz.c:261-283`).
- **Answering.** The reply is lower-cased (ASCII only) and matched against the answer category's
  pattern (`quiz.c:290-292`, `quiz.c:372-381`). A right answer counts a right and retires the
  question (`quiz.c:292-297`).
- **Wrong answers.** A wrong non-empty reply prints a one-word prompt and waits again on the same
  question; each such try counts an _extra guess_ (`quiz.c:284`, `quiz.c:305`). You can never
  move on with a wrong answer: only a right one or an empty line ends the question.
- **Giving up.** An empty line prints the answer's first spelling and counts a _wrong_; outside the
  tutorial the question is retired (`quiz.c:298-304`).
- **Length.** There is no round length. The quiz runs until every question of the subject has been
  answered, or until end of input (`quiz.c:241-253`, `quiz.c:285-289`).
- **The score line** shows rights, wrongs, extra guesses (only when there were any) and a
  percentage, `rights × 100 / (rights + wrongs + extra guesses)` in integer arithmetic, 0 when
  nothing was answered (`quiz.c:362-370`). Reveals count as wrongs, not as guesses.
- **Empty fields.** A row whose question or answer category is empty is skipped and retired
  without being asked (`quiz.c:266-281`); the manual says so too (`quiz.6.in:108-111`).
- **Choosing categories.** Category names are themselves patterns; the _last_ category of a
  subject that matches each name wins; the two must differ (`quiz.c:205-218`).
- **Question order is not uniform.** A random start is drawn in the remaining range and the walk
  goes forward to the next unanswered question; when the walk falls off the end, the range shrinks
  to the start point, lazily (`quiz.c:244-253`). Questions that follow a run of answered ones are
  picked more often.
- **Tutorial draw.** With `-t`, a draw of `random() % 100 > 20` (79 %) walks on to the next
  question that was asked and not yet answered; if there is none, the whole draw is retried
  (`quiz.c:254-259`). In tutorial a revealed question is never retired, so a tutorial session
  only ends when every question has been answered right (or at end of input).
- **Unseeded.** `srandom(time(NULL))` (`quiz.c:239`): no two runs alike, nothing reproducible.
- **Continuation lines.** A data line ending in `\` is joined to the next (`quiz.c:144-145`,
  `quiz.c:335-360`).
- **The pattern language** (`rxp.c`): every pattern is anchored at both ends and wrapped in a group
  (`rxp.c:111-113`); `[...]` groups, `|` separates alternatives, `{x}` is a group with an extra
  empty alternative (`rxp.c:135-169`); `\` quotes the next character; an unescaped `:` ends the
  pattern (`rxp.c:124-125`). The "expansion" picks the first alternative of every group
  (`rxp.c:261-317`).

### Quirks and bugs

- **No backtracking.** The matcher walks the pattern once with shared cursors; the first
  alternative that matches is kept even if the rest of the pattern then fails. `[a|ab]c` rejects
  `abc`; `Congo|Congo Republic` would reject "Congo Republic" (`rxp.c:201-259`). Our banks are
  validated against this: every spelling a cell describes must be accepted by the matcher.
- **Either closer closes either group.** `}` and `]` both end a group, but only `}` adds the empty
  alternative, so `{a]` is a mandatory group and `[a}` an optional one (`rxp.c:146-168`).
- A trailing `\` is silently dropped (`rxp.c:122-133`); an unescaped `:` truncates a pattern
  without an error (`rxp.c:124`); the "too long" check counts tokens, not characters (`rxp.c:119`).
- On a failed literal at the end of the reply the matcher reads one character past the
  terminator before resetting (`rxp.c:223`), harmless in practice.
- The question is copied with `strcpy` into a 1024-byte buffer from a 4096-byte expansion buffer
  (`quiz.c:236`, `quiz.c:271`): a long enough question would overflow it.
- `get_file` never frees the list it replaces (the `XXX` comment at `quiz.c:134-138`).
- Case folding is ASCII only, so an accented capital letter typed in upper case never matches its
  lower-case pattern (`rxp.c:222`, `quiz.c:379`).

## The matcher, proved against the C

`src/engine/pattern.ts` is a literal port of `rxp.c` (token stream with jump offsets, the shared
cursor, the same recursion). It was checked by a differential harness kept **outside the repo**
(scratchpad `rxp-harness/`): the original `rxp.c` compiled with Open Watcom and a small driver, fed
4,200 random patterns over the alphabet `a b c | { } [ ] \ :` and space (1,567 of them compile
errors) and 44,437 pattern–input pairs (5,766 matches), with the expansion of every pattern that
compiles. The TypeScript agrees on **every case**. Only the generated corpus is in the repo,
`src/engine/testing/rxp-corpus.txt` (our own generated data), replayed by `pattern.test.ts`.

## The question banks

Twenty subjects, 1,167 rows, all written for Either Way from the references in [`SOURCES.md`](SOURCES.md),
in the format of [`BANK-FORMAT.md`](BANK-FORMAT.md). The prompt says "18 at launch" but lists
twenty (the five capitals banks count separately); all twenty were made.

| Subject                  | Rows | Main references (keys in SOURCES.md)                                                              | As of      |
| ------------------------ | ---: | ------------------------------------------------------------------------------------------------- | ---------- |
| Capitals of Europe       |   51 | CIA World Factbook (`wf`), UN M49 regions (`m49`), ISO 3166-1 (`iso`)                             | 2026-12-05 |
| Capitals of Africa       |   57 | as above                                                                                          | 2026-12-05 |
| Capitals of Asia         |   47 | as above                                                                                          | 2026-12-05 |
| Capitals of the Americas |   57 | as above                                                                                          | 2026-12-05 |
| Capitals of Oceania      |   34 | as above, plus Australian government sites (`au-gov`)                                             | 2026-12-05 |
| US states                |   50 | USPS Publication 28 (`usps`), state government sites (`us-gov`)                                   | 2026-12-05 |
| Elements                 |  118 | IUPAC Periodic Table of the Elements (2022)                                                       | 2026-12-05 |
| Number sequences         |   46 | OEIS, one A-number per row                                                                        | —          |
| Baby animals             |   53 | reference lists of animal names                                                                   | —          |
| Animal pairs             |   40 | reference lists of animal names                                                                   | —          |
| Flower meanings          |   77 | Kate Greenaway, _Language of Flowers_ (1884), Project Gutenberg #31591                            | —          |
| Collective nouns         |   59 | Macquarie Dictionary, collective nouns for animals                                                | —          |
| Greek alphabet           |   24 | Unicode Greek block; encyclopaedia                                                                | —          |
| Latin phrases            |   77 | dictionary entries                                                                                | —          |
| Morse code               |   49 | ITU-R Recommendation M.1677-1 (2009)                                                              | —          |
| Chinese zodiac           |   84 | Gregorian–lunar conversion tables (years 1948–2031)                                               | —          |
| Shakespeare              |   64 | MIT, _The Complete Works of William Shakespeare_ (public domain), act and scene per row           | —          |
| Classic poetry           |   61 | Project Gutenberg editions, e-text number per row                                                 | —          |
| Famous trains            |   40 | national railway museums, Guinness World Records, encyclopaedias (four rows on Wikipedia for now) | —          |
| Unix commands            |   79 | POSIX Issue 8 (IEEE Std 1003.1-2024) utility pages, man7.org                                      | —          |

Banks under 40 rows, and why: **Greek alphabet** (24 letters is the whole subject), **Capitals of
Oceania** (M49 Oceania has 14 states and a handful of territories; Australia's state capitals were
added, and padding further would mean trivia nobody asks).

**Disputed places.** Kosovo, the State of Palestine, Taiwan and Western Sahara are left out of the
capitals banks; Hong Kong and Macao are special administrative regions without a capital. Israel's
row names Jerusalem as the Factbook does, with a note in the bank. Countries with more than one
capital accept every official one (South Africa, Bolivia, Malaysia, Sri Lanka, Côte d'Ivoire,
Benin, Eswatini, the Netherlands).

**Quotations.** Shakespeare and poetry rows were copied from the cited public-domain editions, not
retyped; poets are limited to those who died before 1956, poems to those first published before
1931 (public domain in the US and the EU).

**Checks.**

- `pnpm --filter @usr-games/game-quiz banks` and `src/engine/banks.test.ts`: every bank parses,
  every row has its columns and a source key defined in SOURCES.md, every spelling is accepted by
  the faithful matcher, numbers, Morse codes, sequences and flag codes are well formed.
- **Independent spot check:** a second model (Sonnet; the banks were drafted by Haiku) checked a
  seeded random 10 % sample, 115 rows, against the references: 110 right, 1 wrong citation (`tar`
  is not a POSIX Issue 8 utility; re-cited to its manual page), 4 suggestions taken (a missing
  alternative, a clearer clue, a sources note). Estimated error rate under 3 %.

## Balance targets and simulations

The prompt sets no balance targets beyond a session length of 3–15 minutes. Timings from the
modes as built (show time at normal speed, answering promptly):

| Mode      | What sets the length                                                    | Typical session                             |
| --------- | ----------------------------------------------------------------------- | ------------------------------------------- |
| Classic   | 10 / 20 / 30 questions; 1.25 s after a right answer, 2.1 s after a miss | 20 questions ≈ 3–6 min                      |
| Learn     | 15 questions a session                                                  | ≈ 2–4 min                                   |
| Blitz     | 60 s of show time plus the round's close                                | ≈ 1.5 min a round; usually several in a row |
| Party     | 3 / 5 / 8 questions per player, 2–4 players                             | 4 players × 5 ≈ 6–9 min                     |
| Daily Ten | 10 questions                                                            | ≈ 1.5–3 min                                 |

Scoring numbers live in the engine (`blitz.ts`, `party.ts`) and are locked by its tests: typed
100, choice 60, a combo step of ×0.5 for every five in a row up to ×3 (Blitz); typed 100, choice
60, +20 asked the other way round (Party). Classic keeps the original's score exactly.

## Performance

Target 60 fps at 1920 × 1080. The studio paints its still set once into a cached layer per window
size and show; each frame copies it and draws only the bulbs, beams, Ray, the podiums, the audience
and the desk marquee. Measured with `requestAnimationFrame` counts over 3 s in headless Chromium
(GPU flags on, the laptop shared with another session): 53–58 fps in play (Classic, Blitz) and
45–54 fps on the game menu, both runs side by side (the difference is noise between runs).

The desk marquee was first a CSS animation of a masked, glowing line; it cost about 25 fps on its
own, because the mask made the browser repaint the whole line every frame. It is now painted on
the front canvas from a strip drawn once (`Show.paintTicker`), which costs nothing measurable.

## Decisions log

| Date       | Decision                                                                                                                                                                                                                                                                                                                                                                              | Why                                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-05 | The host is **Ray**, a dapper figure with a 1980s video terminal for a head and the face drawn in phosphor.                                                                                                                                                                                                                                                                           | The program ran on a terminal; a screen face makes the wry looks (one brow up, a squint, a deadpan) readable from the back row. Original design.                                                        |
| 2026-12-05 | Two shows: **Daytime Show** (light, pastel set) and **Late Night Show** (dark, neon and haze). Ray changes jacket for the late slot.                                                                                                                                                                                                                                                  | Prompt §4; each look designed on its own.                                                                                                                                                               |
| 2026-12-05 | The flip board is a real 3D panel in the live layer (CSS 3D), not canvas.                                                                                                                                                                                                                                                                                                             | Text stays sharp and readable by screen readers; the turn shows the panel's thickness.                                                                                                                  |
| 2026-12-05 | The category sign is a split-flap display; every letter clatters from old to new when the direction reverses.                                                                                                                                                                                                                                                                         | Signature moment (1), the "mechanical clatter".                                                                                                                                                         |
| 2026-12-05 | Our matcher is the faithful port; the forgiveness (accents, punctuation, spacing, one typo) is a layer on top.                                                                                                                                                                                                                                                                        | Anything the original accepted, we accept; the extras never change that.                                                                                                                                |
| 2026-12-05 | A typo is not forgiven when the reply is (or is as close to) another answer in the same column.                                                                                                                                                                                                                                                                                       | Niger is not a slip for Nigeria; Samoa is not a slip for Samos.                                                                                                                                         |
| 2026-12-05 | Columns have kinds (`text`, `verse`, `number`, `sequence`, `morse`, `command`, `glyph`, `flag`, `clue`).                                                                                                                                                                                                                                                                              | Fair comparison per kind; glyphs, flags and long clues are answered by choice only.                                                                                                                     |
| 2026-12-05 | Classic is 20 questions; the original ran through the whole subject.                                                                                                                                                                                                                                                                                                                  | A session of minutes, as the prompt asks.                                                                                                                                                               |
| 2026-12-05 | Region membership follows the UN M49 scheme.                                                                                                                                                                                                                                                                                                                                          | One neutral, citable rule for which country sits in which capitals bank.                                                                                                                                |
| 2026-12-05 | Owner approved the hero frames as they are (Ray, the two shows, the set).                                                                                                                                                                                                                                                                                                             | Checkpoint.                                                                                                                                                                                             |
| 2026-12-05 | Flags: 131 drawn from their construction sheets; 63 left undrawn (detailed coats of arms, figures, buildings, weapons, non-Latin script, a portrait-shaped flag), each with its reason in the region file's `*_SKIPPED` list. Those countries keep every capital question; their flag cell is blanked when the bank loads (`app/shelf.ts`), exactly as an empty cell in the original. | The checkpoint's recommendation, not overruled: a wrong flag is worse than no flag. Several star sizes and band widths are marked "approximate" in the recipes where no official number could be found. |
| 2026-12-05 | **The flip in Classic puts the question on the board back** (not spent, not scored) and asks a **different row** the other way round; rows already finished are finished both ways.                                                                                                                                                                                                   | Flipping the same row would show the answer to the question you were just asked (its prompt becomes the other side's prompt).                                                                           |
| 2026-12-05 | The flip key is **↑ / ↓** (the board turns on a horizontal axle), with **F** too whenever no text field has focus; the manifest's remappable action stays `flip` (KeyF).                                                                                                                                                                                                              | F types into the answer field; arrow keys never type.                                                                                                                                                   |
| 2026-12-05 | In Blitz, Party (typed) and the Daily Ten an **empty Enter offers four choices** (worth less, a yellow square), where Classic and Learn keep the original's empty Enter = show the answer.                                                                                                                                                                                            | Showing choices and a typing field at once would make typing a copy job; this way typing is worth more because it is harder.                                                                            |
| 2026-12-05 | One try a question in Blitz, Party and the Daily; Classic and Learn allow retries (extra guesses), as the original did.                                                                                                                                                                                                                                                               | Pace for the quick modes; the original's rhythm where it belongs.                                                                                                                                       |
| 2026-12-05 | Learn counts a question as known only when it is answered with no wrong try first.                                                                                                                                                                                                                                                                                                    | A card should climb a box only when it was really known.                                                                                                                                                |
| 2026-12-05 | Ray's chatter has a setting: after every answer, or big moments only (streaks, slips forgiven, wrong answers).                                                                                                                                                                                                                                                                        | Some players want the show, some want the quiz.                                                                                                                                                         |
| 2026-12-05 | Party points stay on the podiums' three-digit LEDs; Blitz shows its points in the podium caption and right answers on the LED.                                                                                                                                                                                                                                                        | A Blitz score passes 999.                                                                                                                                                                               |

## Open questions

- Flags left undrawn (63): drawing simplified emblems for some of them (Mexico, Spain, Portugal,
  Brazil, Canada, Argentina, Albania) would bring them back into flag questions; each needs care
  and a construction source, so they wait for the owner's word.
- Four famous-trains rows rest on Wikipedia because the museum sites were unreachable from the
  build machine; re-source them from the museums when possible (`docs/SOURCES.md`).
