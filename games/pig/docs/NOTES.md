# Oinkway — notes

The lab notebook for Oinkway (`games/pig`, prompt 19): what the Berkeley `pig` filter really
does, how we checked it, the dice game's numbers, and the decisions so far. Stage 1 (engines,
cast, farm, hero frames) and stage 2 (the whole game) are written up here.

## Sources studied

Read-only, in `E:\Projects\BSDGames\BSDGames-master\pig`. Nothing from these files is in the
repository except the translation rules we ported, with credit (see `CREDITS.md`).

| File    | What we learned                                                                                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pig.c` | The whole program: `main` reads standard input a character at a time, collects letters into a 1,024-byte word buffer and hands each finished word to `pigout`; everything else is copied through. |
| `pig.6` | The manual, written in Pig Latin.                                                                                                                                                                 |

## Verified behaviour of the original

Read in the code, then confirmed by running `pig.c` compiled unchanged with Open Watcom in a
scratch folder outside the repository (stand-ins only for `sys/cdefs.h`, `err.h` and the
privilege calls).

### The hooks in the prompt

- **The manual is in Pig Latin — true.** Its name line reads "eformatray inputway asway Igpay
  Atinlay", its description is all Pig Latin, and it closes by recommending the program for
  monthly reports, also in Pig Latin (`pig.6`).
- **"ate too much!" — true.** The word buffer holds 1,024 letters; the 1,025th letter of one
  word stops the program with that message (prefixed with the program's name, on standard error,
  exit status 1) after printing everything before the word. A 1,024-letter vowel word is fine.
- **The rules — true, with one correction.**
  - A word starting with a vowel (`aeiou`, either case) keeps its letters and takes `way`.
  - Otherwise the leading letters up to the first vowel move to the end and `ay` follows.
  - `qu` travels as one unit when the `q` is among the moved letters (`squid` → `idsquay`,
    `Quiet` → `Ietquay`); a `q` with no `u` moves alone.
  - A capitalised word stays capitalised: the first letter is lowered, then the new first letter
    raised. Internal capitals travel with their letters (`McDonald` → `OnaldmcDay`).
  - An all-capitals word takes `WAY` / `AY`; a single capital letter counts as all capitals
    (`I` → `IWAY`).
  - **Correction — `y` at the start is not quite "a consonant".** The vowel test for the first
    letter leaves `y` out, as its comment intends, but the moving loop treats `y` as a vowel at
    every position, the first included, so nothing moves: `yellow` → `yelloway`, `Yes` →
    `Yesay`. Inside a word `y` does stop the move (`myth` → `ythmay`, `rhythm` → `ythmrhay`).
  - A word with no vowel and no `y` moves every letter (`Hmm` → `Hmmay`).

### Other things the C program does

- Letters are ASCII `A–Z a–z` only (C locale): apostrophes split words (`don't` → `onday'tay`),
  digits, punctuation, accented letters and emoji pass through untouched.
- **A word at the very end of the input is lost.** The loop only translates a word when a
  non-letter follows it; at end of file it exits with the word still in the buffer (`hello
world` with no final newline prints `ellohay ` and nothing more). Our `translate` finishes that
  word by default; `{ endOfText: 'drop' }` reproduces the original, and a test checks both.
- `pigout` appends the moved letters inside the same buffer, past the word; a long word that
  starts with many consonants could overrun the 1,024 bytes in C. We keep only the 1,024 limit.
- Copyright 1992 and 1993, the Regents of the University of California; the manual is dated
  10 June 1993 and the program shipped with 4.4BSD that year. The manifest's year is 1993, as the
  prompt has it; `CREDITS.md` gives 1992–93.

## The translator against its own source

- **Capture:** 3,604 input lines through the compiled program: 104 made by hand (qu and squ,
  y words, no-vowel words, mixed case, single letters, apostrophes, hyphens, digits, accents,
  emoji, vowel words of 1 to 1,024 letters) and 28,000 words from the collection's word list
  (20,000 lower-case, 4,000 Capitalised, 4,000 ALL-CAPS).
- **Result:** `translate(line, 'berkeley')` matched the C output on every line (about 28,300
  words, no mismatch).
- **Fixture:** `src/engine/testing/pig-golden.txt` keeps the hand cases and every third bulk line
  (1,268 lines, 233 KB); `pigout.test.ts` replays it. Two lines were dropped because a word in
  them trips the content guard.

## Vocabulary

- From `@usr-games/words` (SCOWL ∩ ENABLE) at build time (`pnpm vocab`), into
  `src/data/vocab.data.ts`: the 61,792 common words (SCOWL size ≤ 50) packed with front-coding
  and deflate, shipped 229 KB raw, 121 KB gzipped, decoded once on first use.
- Answer words: 30,079 of 3–9 letters at size ≤ 35, tagged on the fly: vowel 4,753, single
  18,222, cluster 7,001, qu 240, y 423. `difficultyOf` orders Decode rounds (length, cluster,
  `qu`, `y`, capitals).
- Decoding accepts any dictionary word whose Pig Latin is the shown form (`eat` and `weat` both
  give `eatway` in Berkeley; only the real word counts).

## The dice game (Pig, an owner-approved addition)

Rules as built: Standard (one die, a 1 loses the turn total); Two-dice (a single 1 loses the
turn total, double 1s lose the banked score too); Big Pig (two dice, a single 1 loses the turn
total, other doubles count double, double 1s add 25); target 50 or 100; the win comes on the
hold that reaches the target; Daily Dice is a fixed 4,096-face sequence from the day's seed.

### Optimal play (value iteration, two players)

| Table        | First player wins                    | Hold from at 0–0                   |
| ------------ | ------------------------------------ | ---------------------------------- |
| Standard 100 | 0.5306 (Neller and Presser's figure) | 21                                 |
| Standard 50  | 0.5462                               | 21                                 |
| Two-dice 100 | 0.5196                               | 21                                 |
| Two-dice 50  | 0.5376                               | 21                                 |
| Big Pig 100  | 0.5360                               | 27                                 |
| Big Pig 50   | 0.5493                               | never: roll until the winning hold |

Each (my score, their score) keeps two cuts, hold-from and roll-again-from, because far behind
near the end the best play is to roll on for the win; with them Standard 100 misclassifies 388
of 495,000 decisions, none costing more than 0.37 % of a win. Shipped tables: 151 KB. Big Pig's
chance of losing the turn on a roll is 10/36 (double ones pay instead of busting).

### The four farm players (Standard 100, 2,000 games a pairing, seats alternating)

| Row beats column | optimal | hen    | goat   | cow    | fox    |
| ---------------- | ------- | ------ | ------ | ------ | ------ |
| optimal          | —       | 61.7 % | 58.0 % | 54.5 % | 52.4 % |
| hen              | 38.4 %  | —      | 47.6 % | 38.1 % | 38.0 % |
| goat             | 42.0 %  | 52.4 % | —      | 46.8 % | 41.9 % |
| cow              | 45.5 %  | 61.9 % | 53.2 % | —      | 46.4 % |
| fox              | 47.6 %  | 62.1 % | 58.1 % | 53.6 % | —      |

Mistake rates (decisions that differ from optimal): hen 18.9 %, goat 16.8 %, cow 8.5 %, fox
3.8 %. The ladder is fox, cow, goat, hen; the ladder tests run 700 games a pairing with
tolerances. The fox is close to perfect; making him misread more is a one-line change
(`FOX_SCORE_MISREADING`, `FOX_FORGETS_RIVAL_CHANCE`) and is raised with the owner.

## Decisions log

| Date       | Decision                                                                                                    | Why                                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 2026-12-05 | Berkeley dialect keeps every quirk of the C program, `yelloway` included                                    | The prompt asks for exactly the original; the other two dialects are the playground ones                             |
| 2026-12-05 | A word at the end of the text is translated by default                                                      | A player typing a note would lose their last word otherwise; the original's loss is kept as an option and documented |
| 2026-12-05 | The dice are copied from Homeward's simulated dice, made wooden, thrown from the trough's end               | Games never import from each other; a kit candidate                                                                  |
| 2026-12-05 | Cast names: Pip and Truffle (the gossips), Henrietta the hen, Gruff the goat, Clover the cow, Rusty the fox | Our own characters                                                                                                   |

## Stage 2: the game around the engines

### Eavesdrop as built

- One game is one mystery ("who hid the farmer's boots / hat / bucket / scarf?") in five rounds
  of six whispered lines, then questions in English after each round: two per round, the last
  round's second always "So who hid the farmer's …?". Ten questions, so the Daily share reads
  `decoded 9/10`. The owner's hero frame showed "Round 2 of 5" and "the questions come when the
  gossip ends"; the build follows it.
- Rounds by role: the news (what and when), two alibis, a trace by the hay, a sound in the night,
  and the piglets almost saying it. The trace and the sound each point at exactly one of eight
  suspects (unique per suspect, tested). 25 templates (5 per role) by a Haiku writer, reviewed by
  the director; 5,040,000,000 distinct stories (`distinctStoryCount`, tested).
- Speed: 10 letters a second and 1.9 s on screen for a finished line in round 1, multiplied by
  1 + 0.4 × round (Lively) or 1 + 0.2 × round (Gentle). "Hear it again" replays the round twice
  per game.
- The farmer (owner's change at the checkpoint): peeks from the barn's sliding door, the right
  leaf slid open 44 px; leans from 0.1 to 0.7 as the player catches rounds; in the finale he
  points at the piglets with his hat popping up and says who did it; the piglets blush on a
  perfect game. Whatever went missing is missing from him (socks with a hole for the boots, a
  bald head for the hat).
- The Daily Gossip is the same five-round mystery for everyone, always Berkeley.

### Decode and Encode as built

- Calm: ten prompts; Rush: 90 seconds. The climb: vowel words, single consonants, clusters,
  `qu`, `y`, a capitalised word, then an ALL CAPS phrase (so "Loud and clear" is reachable in
  Calm). Decoding accepts any dictionary word with the shown Pig Latin.
- Answers are checked case-insensitively; Enter on an empty box passes. A right answer moves on
  by itself after the tiles hop; a wrong one waits for Enter so the rule chips can be read.

### The dice game as built

- Dice are 64 px, 30 % smaller than the hero frame's 92 px (owner's change), and thrown from the
  thrower's own end of the trough, never from behind the animals, so a die in flight stays below
  their faces.
- A bust sends a piglet (you as Pip, a friend as Truffle) sliding into a mud patch beside it,
  with a splash and mud spots; an animal's bust gets its own line ("Baa! Worth it.").
- Animals think for a moment before each choice: hen 1.0 s, goat 0.45 s, cow 0.75 s, fox 0.9 s,
  plus up to 0.35 s.
- Seats: you, optionally one friend (Truffle), and one to three animals, at most four in all.

### Decisions log, stage 2

| Date       | Decision                                                                                 | Why                                                                                                |
| ---------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 2026-12-05 | Eavesdrop is one mystery over five rounds; the Daily Gossip is that mystery for everyone | Matches the approved frame and the prompt's "one gossip story", and makes the share's x/10 natural |
| 2026-12-05 | The farmer stays in the doorway even in the finale (pointing, hat popping)               | A standing farmer at the yard's scale would tower over the barn door                               |
| 2026-12-05 | Manifest year 1993                                                                       | The prompt's year; the manual's date and the 4.4BSD release; the notice starts 1992                |
| 2026-12-05 | Secret Notes report no result to the Hall                                                | A toy with no score; its package is installed directly                                             |
| 2026-12-05 | The poster uses the light or dark look rather than a third "dusk" palette                | The Hall asks for posters in its appearance; a dusk palette would be a third look to design        |
