# Either Way — architecture

## Overview

Either Way is a native game. The studio is painted on two Canvas 2D layers, and everything a player
reads or presses (the flip board, the category sign, the answer screen, the pages) is DOM on a
1920 × 1080 sheet laid over them; flags are inline SVG, and there is no raster file anywhere. The
engine (`src/engine/`) is pure TypeScript with no DOM, about 2,000 lines including the ported matcher;
the rest is the show that plays it.

## Module map

```mermaid
flowchart LR
  index["src/index.ts<br/>GameModule"] --> app["src/app/<br/>QuizApp, screens, saves"]
  index --> demo["src/play/demo.ts<br/>attract mode"]
  index --> poster["src/render/poster.ts<br/>key art"]
  app --> play["src/play/<br/>Show, Round and the five modes"]
  app --> modes["src/modes/<br/>packages, XP, share line"]
  demo --> play
  play --> engine["src/engine/<br/>pure rules, no DOM"]
  play --> ui["src/ui/<br/>board, sign, desk, bubble"]
  play --> render["src/render/<br/>studio, Ray, audience, flags"]
  play --> sound["src/play/sound.ts<br/>synth patches"]
  poster --> render
  engine --> banks["src/banks/*.txt<br/>twenty subjects"]
  engine --> kit["@usr-games/kit<br/>rng · addDays · definePackages · share"]
  app --> kit
```

| Path                     | Responsibility                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`           | `mount`, `demo`, `poster`, `achievements` (the kit contract)                                                        |
| `src/app/app.ts`         | `QuizApp`: the studio always on, the game menu and pages over it, runs a round, results, Hall calls                 |
| `src/app/screens.ts`     | The game menu, set-up pages, How to play, Settings, results card; keys that press buttons                           |
| `src/app/saves.ts`       | The five save slots and the repairing readers for each                                                              |
| `src/app/shelf.ts`       | Loads and caches the banks, builds each subject's directions, blanks flags that are not drawn                       |
| `src/engine/`            | Bank parser and validator, the matcher, the judge, directions, Classic/Learn/Blitz/Party/Daily rules                |
| `src/play/`              | `Show` (the studio in motion), `Round` (what every mode shares) and one run per mode, Ray's lines and poses, sounds |
| `src/modes/`             | The twelve packages, XP events, the Daily's share line                                                              |
| `src/render/`            | Canvas painters: set, furniture, Ray, audience, confetti, key art; `flags/` draws flags as SVG                      |
| `src/ui/`                | DOM furniture of the sheet: flip board, split-flap sign, answer screen, speech bubble; the CSS                      |
| `src/banks/`             | One text file per subject, in the format of [BANK-FORMAT.md](BANK-FORMAT.md)                                        |
| `dev/`                   | The workbench on port 5299: a stand-in Hall context, and still scenes for the hero frames                           |
| `scripts/check-banks.ts` | The bank checker run by `pnpm --filter @usr-games/game-quiz banks`                                                  |

## State machine

The app has three kinds of place: the game menu, a page (set-up, help, settings, Daily), and a round
with its results card. The Hall's pause sits on top of a round.

```mermaid
stateDiagram-v2
  [*] --> GameMenu
  GameMenu --> Page: C L B P D ? S
  GameMenu --> Playing: R, resume a saved Classic round
  Page --> Playing: Enter, start
  Page --> GameMenu: Esc, Game menu
  Playing --> Paused: Esc (the Hall)
  Paused --> Playing: Resume
  Paused --> GameMenu: Game menu
  Playing --> Results: round over
  Results --> Playing: R, Play again
  Results --> GameMenu: Esc, Game menu
  Results --> [*]: H, Back to the Hall
  GameMenu --> [*]: Esc, Back to the Hall
```

Inside `Playing`, every mode is a `Round` subclass:

| Mode    | Class        | Ends when                               | Hands the app                                    |
| ------- | ------------ | --------------------------------------- | ------------------------------------------------ |
| Classic | `ClassicRun` | the chosen number of questions is spent | `ClassicSummary` (tally, flips, streak)          |
| Learn   | `LearnRun`   | fifteen questions are asked             | `LearnSummary` (known, mastery before and after) |
| Blitz   | `BlitzRun`   | sixty seconds of show time run out      | `BlitzSummary` (score, rights, reversed)         |
| Party   | `PartyRun`   | everyone has had their turns            | `PartySummary` (standings)                       |
| Daily   | `DailyRun`   | the ten questions are answered          | `DailySummary` (cells, time)                     |

### A question's life

```mermaid
stateDiagram-v2
  [*] --> Asked: Round.put
  Asked --> Typing: opens with the desk screen
  Asked --> Choosing: opens with four options
  Typing --> Choosing: Enter on empty, Blitz Party Daily
  Typing --> Judged: Enter, judge(text)
  Choosing --> Judged: 1 to 4
  Judged --> Typing: wrong and retry allowed, Classic Learn
  Judged --> Decided: right, forgiven, reveal, or wrong with no retry
  Decided --> Asked: mode.settle, next after a short delay
  Decided --> [*]: no question left
```

`Round.put` writes the question onto the board (`present`) with one of three arrivals: `flip` turns
the board over, `swap` rattles the sign, `instant` just writes it. `Round.decide` locks the desk,
rewrites the visible face with the verdict, lets Ray react, calls the `answered` hook for records and
packages, and finally `settle`, where the mode counts and schedules what comes next.

## Engine

Everything under `src/engine/` is deterministic and has no DOM or clock.

- **The bank** (`bank.ts`, `validate.ts`, `check.ts`): `parseBank` turns a text file into a `Subject`
  (columns with a kind, rows of `Cell`s, header, quips); each cell is compiled once from the
  pattern language and its spellings expanded. `validateSubject` checks the header, source keys
  against `SOURCES.md`, and that every spelling a pattern describes is accepted by the matcher.
- **The matcher** (`pattern.ts`): `compilePattern`, `matchPattern`, `expandPattern`, `spellings`, a
  literal port of the original's `rxp.c`, quirks included. See [ADR 0002](adr/0002-faithful-matcher-forgiving-judge.md).
- **The judge** (`judge.ts`, `fold.ts`): matcher first, then folding by column kind, then the other-answer
  check, then the typo allowance. Folding never changes what the player sees, only what is compared.
- **Directions** (`directions.ts`): `directionsFor(subject)` builds every ordered pair of columns that
  has at least four items. Rows sharing a prompt become one item accepting every one of their answers.
  A direction is `typed` unless its answer column is a glyph, flag or clue or an item has more than
  three answers; it is `choice` when it has at least four distinct answers. A pair that is neither is
  dropped. `headline` marks the subject's `@pair`, `reversed` its mirror.
- **Choices** (`choices.ts`): four options with the right one among look-alikes from the same column
  (closest in length and word count, or in value for numbers), never duplicating nor giving away
  another right answer.
- **Classic** (`classic.ts`): the original's round, reproduced. State is plain data with the random
  stream inside it, so a round replays exactly from its seed, and `saveClassic`/`resumeClassic` write
  it without the large direction. `selectNext` is the original's walk through the questions.
  `flipClassic` carries progress across the flip by row and puts the question on the board back.
- **Learn** (`learn.ts`): Leitner boxes with intervals 0, 1, 2, 4, 8 and 16 days, the original
  tutorial's draw above 20 (about four in five), and `mastery` as the mean box over the top box.
- **Blitz, Party, Daily** (`blitz.ts`, `party.ts`, `daily.ts`): `blitzStream` is an endless generator
  that does not repeat a row within fifty questions; `partyQuestions` takes turns from it;
  `dailyTen` passes through the playable subjects in shuffled order so ten different subjects come up.
  Scores are `blitzProgress` and `partyPoints`.

**Randomness.** One kit `createRng(seed)` stream per round. A round's seed is random, except the Daily's
(`context.daily.seed()`, so everyone gets the same ten) and the test hook's (`window.__ew.seed`). The
Hall's attract mode seeds from its own seed and a round counter.

## The judge in one place

`judge(input, item, direction)` returns one of four verdicts:

| Verdict    | Meaning                                               | Counted by the app as   |
| ---------- | ----------------------------------------------------- | ----------------------- |
| `right`    | The matcher, or the folded text, accepts it           | a right                 |
| `forgiven` | One slip from a spelling, and nothing else is as near | a right, and a forgiven |
| `wrong`    | Anything else; may carry the other answer it was      | a wrong, or a retry     |
| `reveal`   | Nothing typed                                         | a wrong and a reveal    |

## Where visuals are defined

Every look is a `StudioLook` (`render/look.ts`, `DAYTIME` and `LATE_NIGHT`): the canvas painters read
it directly, and `ui/look-vars.ts` turns it into the `--ew-*` custom properties `ui/quiz.css` reads.
Change a colour once, in `look.ts`, and both layers follow. Layout is in sheet pixels
(`render/sheet.ts`: `SOLO_LAYOUT`, `PARTY_LAYOUT`).

| Visual                                                             | Defined in                                                                   | Change it by                                                                                                                                                    |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Back wall, sunburst, arch, bulbs, light towers, truss, floor, haze | `render/studio.ts` (`paintBackdrop` once, `paintLights` every frame)         | Edit the painter; colours in `render/look.ts`                                                                                                                   |
| Lectern, curved desk, podiums with name lights                     | `render/set-pieces.ts`                                                       | Edit `paintLectern`, `paintDesk`, `paintPodium`; positions in `render/sheet.ts`                                                                                 |
| Ray, the host                                                      | `render/host.ts` (`paintHost`); poses `play/poses.ts`                        | Shape in `host.ts`; gestures per mood in `POSES`, blended by `blendPose`                                                                                        |
| The audience                                                       | `render/audience.ts`                                                         | Seats are dressed once from a seed; edit `paintAudience`                                                                                                        |
| Confetti cannons                                                   | `render/confetti.ts`                                                         | Edit `Confetti`; fired by `Show.fireConfetti`                                                                                                                   |
| The flip board, its choices and verdicts                           | `ui/board.ts` (`FlipBoard`), `ui/quiz.css`                                   | DOM structure in `board.ts`, sizes and 3D in the CSS; prompt size in `promptSize`                                                                               |
| The split-flap category sign and flip button                       | `ui/flaps.ts` (`CategorySign`)                                               | Edit the class and its CSS                                                                                                                                      |
| The desk answer screen, Ray's speech bubble                        | `ui/panels.ts`                                                               | Edit `AnswerScreen`, `SpeechBubble`                                                                                                                             |
| Flags                                                              | `render/flags/{europe,africa,americas,asia,oceania}.ts`, helpers in `art.ts` | Add a recipe keyed by ISO code, and remove its code from the region's `*_SKIPPED` list; `flags.test.ts` makes every bank country drawn or skipped with a reason |
| Pages, menu, results card                                          | `app/screens.ts`, `ui/screens.css`                                           | Edit the builder function; Esc and letter keys are in `withKeys`                                                                                                |
| The title card on the board                                        | `app/screens.ts` (`titleCard`)                                               | Edit the function                                                                                                                                               |
| Key art for the Hall                                               | `render/poster.ts`, `render/board-canvas.ts`                                 | The one place the board is painted on a canvas                                                                                                                  |
| Chasing lights, cheer, mood timing                                 | `play/show.ts` (`chase`, `cheer`, `setMood`)                                 | Durations are the arguments modes pass                                                                                                                          |
| The desk screen's marquee between rounds                           | `play/show.ts` (`setTicker`, `paintTicker`)                                  | Painted on the front canvas from a strip drawn once (a CSS animation cost 25 fps; see NOTES)                                                                    |

How a frame is made: `Show` runs one loop. It eases Ray's pose, advances the board's turn and the
sign's flaps, and hands the `StageView` a `StageScene`. The view copies the cached backdrop, then
paints reflection, lights, desk, Ray, lectern and podiums on the back canvas, and the audience and
effects on the front canvas. The DOM sheet sits between the two. See [ADR 0001](adr/0001-studio-canvas-and-live-sheet.md).

**Light and dark.** `lookFor(dark)` picks the Daytime Show or the Late Night Show from the Hall's
appearance; `onAppearanceChange` repaints. The two are written separately, never one inverted.

**Reduced motion.** `Show` asks `reducedMotion()` before every animation. When on, the board's turn
lands at once, the sign lands on its letters, Ray moves between poses at once, and the lights, the
audience and the board's bulbs are painted at time zero, so nothing sways or chases.

**Readability.** Prompts are never smaller than 60 sheet pixels (40 px in a 1280 × 720 window);
verdicts carry a mark as well as a colour; every flag is a titled SVG.

## Where sounds are defined

Every sound is a kit synth patch in `play/sound.ts` (`createShowSound`); there are no audio files.
Volume and mute come from the Hall, and the attract mode uses `SILENT_SYNTH`.

| Sound        | Patch (`play/sound.ts`) | Plays when                                                                                                  |
| ------------ | ----------------------- | ----------------------------------------------------------------------------------------------------------- |
| Ding         | `DING`, `right`         | A right answer                                                                                              |
| Softer ding  | `FORGIVEN`, `forgiven`  | A slip of the keys is forgiven                                                                              |
| Buzzer       | `BUZZER`, `wrong`       | A wrong answer, or a wrong try in Classic and Learn                                                         |
| Falling note | `REVEAL`, `reveal`      | The answer is shown on an empty Enter                                                                       |
| Flip         | `flip`                  | The board turns over: swoosh, flap clatter, thump                                                           |
| Rattle       | `rattle`                | A new question swaps in and the sign's letters stir                                                         |
| Streak run   | `STREAK`, `streak`      | Five right in a row                                                                                         |
| Tick         | `tick`                  | Blitz, each of the last ten seconds (higher in the last three)                                              |
| Horn         | `HORN`, `horn`          | The Blitz clock reaches zero                                                                                |
| Turn chime   | `TURN`, `turn`          | Ray calls a Party player up                                                                                 |
| Applause     | `applause`              | A Classic round at 80 % or better, a Blitz of ten or more rights, a Daily of eight or more, the Party's end |
| Slow clap    | `slowClap`              | A perfect Daily Ten                                                                                         |
| Confetti     | `confetti`              | The cannons fire                                                                                            |
| Key click    | `KEY`, `key`            | Four choices replace typing                                                                                 |
| Murmur       | `MURMUR`, `murmur`      | A drone under every round; stops when paused and at the results                                             |

## Hall integration

- **`GameModule`** (`src/index.ts`): `mount` returns `unmount` and `playAgain`; `demo` is a silent
  Blitz played by the house (`play/demo.ts`); `poster` draws the key art, the board caught mid-turn
  with "Iron" going over and "Fe" coming up; `achievements` is `PACKAGES`.
- **Navigation.** The game menu is a title screen (`setOnTitleScreen`), so Esc there returns to the
  Hall; on a page, Esc is handled by the page and goes to the game menu before the Hall hears it;
  during a round, Esc is the Hall's pause (`onPause`/`onResume`, which hold the show and the Blitz
  clock). The game gives the Hall no pause items of its own. Results are the game's own card
  (`presentation: 'game'`), in the standard order: Play again (R), Game menu, Back to the Hall (H);
  the Daily's first action is Try a Blitz (R) and it ends with Share (S).
- **`reportResult`.** Called once per finished round with `outcome: 'complete'`, a score (Classic's
  percent, Blitz's points, the Daily's rights; Learn reports rights; Party reports none), `stats` of
  `rights` and `reversedRights` (and `dailies: 1` for a Daily) which feed the weekly cron goals
  `rights`, `reversedRights` and `dailies`, XP events from `modes/packages.ts`
  (`xpEventsForRound`), `daily: true` for the Daily and `durationSeconds`.
- **Packages** (`modes/packages.ts`): twelve, defined with `definePackages('quiz', …)`. Judges return
  the ids earned by the records, a Classic, Blitz, Party, Daily or Learn round; the app keeps a set
  of ids already offered and calls `installPackage` once for each. Mastery is 80 % of the top box.
- **Daily.** Number, seed and date key come from `context.daily`. The result is saved by date key;
  one go a day. `modes/share.ts` builds the `ShareInput` (the headline and a row of squares:
  typed `hit`, chosen `near`, wrong `miss`).
- **Saves** (`app/saves.ts`), five slots, every one `version: 1`, every reader repairing what it
  loads, so a damaged save never stops the game:

| Slot      | Holds                                                                                                                                 |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `prefs`   | Answer mode, Classic length, last subject and pair, Party set-up, Ray's chatter                                                       |
| `records` | Counts for packages and goals, bests, remarks heard                                                                                   |
| `learn`   | Leitner cards by direction key and item key                                                                                           |
| `daily`   | Results by date key, ten cells each                                                                                                   |
| `round`   | A Classic round left part-way, written after every answer or flip, cleared at the end; discarded if the bank's item count has changed |

There are no migrations yet. A change of shape means raising the slot's version and adding a
migration in `saves.ts`.

## Tests

| Test                   | Command                                                  | What it proves                                                                                                                                                                         |
| ---------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests             | `pnpm vitest run --project quiz`                         | Everything under `src/**/*.test.ts` and `scripts/**/*.test.ts`                                                                                                                         |
| C corpus proof         | `pnpm vitest run --project quiz pattern`                 | The matcher gives the original program's results on a recorded corpus, in `src/engine/testing/`                                                                                        |
| Banks                  | `pnpm --filter @usr-games/game-quiz banks`               | Every bank parses, cites known sources, and every spelling is accepted by the matcher                                                                                                  |
| Browser, hero frames   | `pnpm --filter @usr-games/game-quiz hero`                | Writes the hero frames for review, 1920 × 1080, light and dark (by name only)                                                                                                          |
| Browser, the game      | `npx playwright test -c .` in `games/quiz`               | `e2e/game.spec.ts` on the workbench (every mode, the flip, a forgiven slip, the Daily share, exits, reduced motion, no console errors) and `e2e/hall.spec.ts` inside a Hall of its own |
| Browser, working shots | `npx playwright test -c . --grep @look` in `games/quiz`  | Walks the screens for art review (by name only)                                                                                                                                        |
| Browser, documentation | `npx playwright test -c . --grep @shots` in `games/quiz` | Writes the pictures in `docs/media/` (by name only)                                                                                                                                    |

What the unit tests cover, by file:

| File                                                  | Covers                                                                                  |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `engine/pattern.test.ts`                              | Every metacharacter and combination, quirks kept, and the corpus below                  |
| `engine/testing/rxp-corpus.txt`                       | Recorded results (see below), replayed by the test above                                |
| `engine/fold.test.ts`, `engine/judge.test.ts`         | Folding per column kind, the typo allowance, never forgiving another question's answer  |
| `engine/bank.test.ts`, `engine/banks.test.ts`         | The parser and validator, and every shipped bank                                        |
| `engine/directions.test.ts`, `engine/choices.test.ts` | Which pairs are typed or choice, distractors that are fair                              |
| `engine/classic.test.ts`                              | The original's selection and scoring, flips, save and resume                            |
| `engine/learn.test.ts`, `engine/modes.test.ts`        | Leitner boxes and mastery; the Daily, Blitz stream and score, Party standings           |
| `app/saves.test.ts`                                   | Every reader repairing damaged data                                                     |
| `modes/packages.test.ts`, `modes/share.test.ts`       | Package judges and XP events; the share line                                            |
| `render/flags/flags.test.ts`                          | Every flag is well-formed SVG, and every bank country is drawn or skipped with a reason |
| `scripts/manifest.test.ts`                            | The manifest validates against the kit's schema                                         |

**The C corpus.** `src/engine/testing/rxp-corpus.txt` is data we generated. A harness kept outside the
repository compiled the original `rxp.c` with a small driver and ran it over 4,200 random patterns
and 44,437 pattern and input pairs; the file keeps every result, including the expansion of each
pattern that compiles, and `pattern.test.ts` replays it against `pattern.ts`. To refresh it, rerun
that harness; the numbers and the method are in [NOTES.md](NOTES.md).

**Browser runs.** `playwright.config.ts` starts the workbench on port 5299 (`pnpm --filter
@usr-games/game-quiz dev`); runs that are not for pictures also start a Hall of their own on port 5319. In development the game exposes `window.__ew` (phase, the first spelling of the right answer,
the index of the right choice, a time scale and a seed) for those runs. The workbench understands
`?appearance=dark|light`, `?reduced=1`, `?date=`, `?fresh=1`, `?sample=1` and `?mute=1`; hero scenes
use `?scene=` (see `dev/hero-scenes.ts`, including `?scene=flags`, a contact sheet of every flag),
and `?demo` and `?poster` show the attract mode and the key art as the Hall would.

## Kit candidates

There is no `src/lib/`. The engine uses the kit's `createRng`, `restoreRng`, `addDays`,
`definePackages`, `isDateKey` and the share types as they are, and nothing in the game needed a
change to the kit. `fold.ts`'s `editDistance` (optimal string alignment with an early cap) and the
split-flap `CategorySign` are the two pieces another game might want; the wave's kit owner decides.
