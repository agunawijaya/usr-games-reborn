# Homeward — notes

The lab notebook for Homeward (`games/backgammon`, prompt 09): what the 1980 Berkeley
`backgammon` and `teachgammon` really do, how we checked it, and the numbers the tests lock.
Stage 1 (engine, the 1980 player, the first opponents, hero frames) is written up here; the
later stages add to it.

## Sources studied

Read-only, in `E:\Projects\BSDGames\BSDGames-master\backgammon` (NetBSD's copy). Nothing from
these files is in the repository except the logic we ported, with credit (see `CREDITS.md`).

| File                                                               | What we learned                                                                                                                                                     |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backgammon/main.c`                                                | The game loop: opening throw, who plays which colour, the cube offer before a roll, gammon and backgammon scoring, the running score, the hidden test password.     |
| `backgammon/move.c`                                                | The computer's move choice: candidate generation (`trymove`), the sorted queue (`binsert`, `bcomp`, `mvcheck`), and the pairwise comparison (`movcmp`, `movegood`). |
| `backgammon/extra.c`                                               | The cube: when the computer doubles and accepts (`dblgood`, `eval`), and two of its measures (`freemen`, `trapped`).                                                |
| `backgammon/text.c`, `backgammon.6.in`                             | The instructions and the manual: the move language, the gamekeeper role, the author.                                                                                |
| `backgammon/version.c`                                             | The update message.                                                                                                                                                 |
| `common_source/allow.c`, `one.c`, `odds.c`                         | How many dice a roll allows (`movallow`), making and taking back one move (`makmove`, `backone`), and the shot table (`odds`, `count`, `canhit`).                   |
| `common_source/table.c`, `check.c`                                 | The move language as a state machine (`atmata`) and the checks on a typed move (`movokay`).                                                                         |
| `common_source/subs.c`, `init.c`                                   | The opening set-up, turn passing (`nexturn`), rolling, quitting.                                                                                                    |
| `teachgammon/teach.c`, `tutor.c`, `data.c`, `ttext1.c`, `ttext2.c` | The tutor's chapter order and its scripted game (read for structure only; none of its text is used).                                                                |

## Verified behaviour of the original

All read in the code; the computer player's choices were also checked by running its C source
(see "The 1980 player against its own source" below).

### The hooks in the prompt

- **Its own teacher — true.** Answering yes to "rules?" hands over to `teachgammon`, which shows
  its chapters in order (the board, moving, bearing off, hitting, the end of the game and gammons,
  doubling, strategy, using the program, a last chapter) and then plays a scripted game with you
  (`teach.c`). The scripted game is 23 steps (`maxmoves` in `data.c`): the tutor plays white,
  rolls fixed dice and makes fixed moves; you get fixed rolls and must reach exactly the position
  it expects, or it tells you there is a better move, takes yours back and asks again
  (`tutor.c`, `brdeq`).
- **"Help!" if the main program is missing — true.** When the tutor ends it runs `backgammon`;
  if that fails it prints a cry for help with a terminal bell (`teach.c`, `leave`). The reverse
  also exists: `backgammon` complains, with a bell, when `teachgammon` cannot be started
  (`main.c`).
- **The computer as gamekeeper — true.** Choosing "both" (`b`, or `-b`) lets two people play
  while the program rolls, keeps score and checks every typed move against the rules, naming
  the problem (not rolled, no checker there, point closed, cannot bear off yet, moving backwards,
  a checker still on the bar, start and end the same) (`check.c`, `movokay`; `one.c`,
  `makmove`).
- **A hand-tuned score of a few ideas — true, with a twist.** The comments in `move.c` list the
  measures: the chance of being hit, the computer's open men, its protected points, its farthest
  man back, the chance to free its own men and to free yours; it also counts men on the bar, men
  in the home board and men off. But it never adds them up: `movegood` compares each candidate
  with the best so far one idea at a time, in a fixed order, and each test passes only if the
  difference beats a random threshold (`rnum(150)` for the chance of being hit, `7 + rnum(12)`
  for open men, `rnum(2)` or `rnum(4)` for the rest), with a coin toss at the end.
- **"Last updated on a Friday in October 1997" — true.** The version message gives Friday,
  10 October 1997 (`version.c`), and that date was a Friday; the code's copyright starts in 1980,
  seventeen years earlier. The NetBSD files carry later revision tags (2003–2005) for build
  fixes, not play.
- **The tiny move language — true, and slightly different from the prompt's gloss.**
  `13-8` moves from 13 to 8; `13/5` moves from 13 by a 5; `13/34` is _not_ one checker going
  13 to 6 but two checkers leaving 13, by a 3 and by a 4 (`13/3,13/4`); `13-10-6` chains a single
  checker on; a further `/` chains on from where the last move stopped; `b` is the bar and `h`
  home, or 25 and 0; moves are separated by commas or spaces and end with a newline. Each die
  must be moved separately: `13-6` with a 4-3 is refused, since no single die covers it (`table.c`, `atmata`;
  `text.c`). Positions are absolute: white counts down from 24, red counts up from 1.

### Rules and cube

- Standard set-up (`subs.c`, `init`), the opening throw repeated until the dice differ, the
  higher die's colour starting with both numbers (`main.c`).
- Bear-off: exact dice, or a larger die from the farthest occupied point; not before every man
  is home (`one.c`, `makmove`, with the off counters running 15 short until a side is all home).
- Gammon when the loser has borne nothing off; backgammon when, as well, a loser's man is on the
  bar or in the winner's home board (`main.c`).
- **Quirk: no larger-die rule.** When only one die can be played, both the program and a human
  may play either one: `trymove` tries both dice for the computer and `makmove` accepts either for
  the first move. Homeward enforces the standard rule; the Gamekeeper keeps the old player's choice
  when it is legal and otherwise picks again among the legal plays (once in 2,926 moves in our
  capture).
- The cube can be offered before a roll by the side that does not hold it, up to 64 (six
  doublings, `gvalue < 64`). The computer doubles when `dblgood` says so: a pip count adjusted for
  men off and for trapped and free men, compared with `10 + rnum(7)`. It accepts a double exactly
  when it would _not_ have doubled in the doubler's place (`extra.c`, `dble`). There is no match
  play and no Crawford rule: the program keeps a running score of points.
- Saving and restoring a game (`S`, `-s file`) exist (`save.c`).

### Quirks and bugs in the computer player (kept in the Gamekeeper)

- **Open men are counted on every point.** In `movcmp` the line meant to add up the open men's
  distances sits outside the "is this a blot?" test, so it adds all 24 points: the same 300 for
  every candidate. The open-men test therefore never decides anything.
- **Indirect shots are never counted.** `canhit` was meant to add the shots that need both dice,
  but its condition asks for a point to be the bar and not the bar at once; only direct shots
  count, each weighted by how far the blot has come plus five if the hitter is on the bar or
  stacked.
- **A stale "farthest man back" in races.** In a race, `movegood` compares each candidate's
  farthest man with `endman`, but a race move never updates `endman`: it keeps the value from the
  program's last move before the race (a C static). The port keeps this leftover as
  `OriginalMemory`.
- **Its own shot table is not out of 36.** `odds` adds a direct shot to a whole row and column of
  the 6 × 6 table (twelve cells, the double counted twice), weighted; the result is a ranking
  number, not a probability.
- The variable the code calls the player's colour holds the computer's.
- The manual's BUGS section admits the strategy needs a lot of work.
- A hidden password at the colour prompt lets a tester type the dice by hand.

## The 1980 player against its own source

The C files (`move.c`, `extra.c`, `allow.c`, `one.c`, `odds.c`) were compiled with Open Watcom
in a scratch folder outside the repository, with a small header standing in for the terminal
code and `random()` replaced by a 32-bit LCG (`state = state × 1664525 + 1013904223`,
`rnum(r) = (state >> 1) mod r`). The harness played the program against itself, with dice from a
second generator, and logged before every move the generator's state, the dice, the program's
arrays (board, men in, men off, and `endman`), and its chosen moves; before every roll it also
logged whether `dblgood` would double.

- **45 games: 2,926 moves and 2,881 cube decisions; the TypeScript port (`src/engine/ai/original.ts`)
  agrees with every one.** The first run disagreed 188 times, all in races: that is how the stale
  `endman` was found.
- Kept as the fixture `src/engine/testing/original-capture.txt`: the first 18 games' 1,299 moves
  and every third cube decision (427). `original.test.ts` replays them all, checks the arrays
  round-trip through our board, and checks the one move outside the larger-die rule.
- `movallow`'s count of usable dice (3 on 10 doubles, none on 160 rolls) matches our
  generator's on all 2,926 rolls. The one move outside the standard rules was a 4-3
  where only one die could be played: the old player moved 5-2 with the 3 instead of 5-1 with
  the 4.

## Our engine

- Legal plays: a depth-first search over both dice orders (doubles walk from the highest point
  down, which reaches every distinct result once), keeping the plays that use the most dice and,
  when only one die fits, the larger. `moves.test.ts` compares it with a brute-force search over
  every ordering on 400 random positions and rolls.
- Shot counting (`features.ts`) is over the 36 rolls, with indirect shots through open points,
  doubles of up to four steps, and the bar's entry rules.
- The Coach's notes (`coach.ts`) use those counts: "hit 13 times out of 36" means 13 of the 36
  ways two dice fall.

## Balance and the opponents (stage 1)

| Check                                                                     | Result                                                                         | Where                   |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------- |
| Strategist v Gamekeeper, 400 single games                                 | 63.0 % (252–148; gammons 136–41)                                               | quick check, 2026-12-05 |
| Strategist v Gamekeeper, 400 single games (`simulate.ts`, seed `balance`) | 58.3 % ± 4.8 (233–167; gammons 116–39)                                         | 2026-12-05              |
| Champion (network + 1-ply) v Strategist, 400 single games                 | 73.3 % ± 4.3 (293–107; gammons 111–42)                                         | 2026-12-05              |
| Champion (network + 1-ply) v Gamekeeper, 400 single games                 | 81.5 % ± 3.8 (326–74; gammons 214–22)                                          | 2026-12-05              |
| Champion's network at 0-ply during training (200 games per check)         | v Strategist 51 % at 20k games → 62–72 % from 40k; v Gamekeeper 70 % → 78–85 % | `scripts/train.ts` log  |

The Champion's network: 196 inputs (four units per point and side, the bar, the tray), 64
hidden units, three outputs (win, win a gammon, lose a gammon), trained from random weights by
TD(0) self-play for 200,000 games (seed `homeward-td-1`, learning rate 0.1 falling to 0.01,
27 minutes on this machine). `weights.json` is its output; `scripts/train.ts` rebuilds it
exactly. The 2,000-game balance runs and their locked tests come in stage 2.

## Performance

Measured in stage 2 (the hero scenes are stills).

## Decisions log

| Date       | Decision                                                                                      | Why                                                                                                           |
| ---------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 2026-12-05 | Gamekeeper plays the old player's choice, re-choosing only when it breaks the larger-die rule | Faithful to the 1980 brain while the table's rules stay standard                                              |
| 2026-12-05 | The Champion reads positions with a network we trained ourselves (TD self-play)               | A strong, honest opponent and Coach with no outside data; reproducible from a seed                            |
| 2026-12-05 | Dice are simulated rigid cubes drawn in Canvas 2D with an oblique view, not WebGL             | The board stays Canvas 2D, the dice stay light (two cubes), and the result face is relabelled after the throw |
| 2026-12-05 | The player is always the light checker with a ring; the rival the dark one                    | Ownership by colour and by marking, the same in both rooms                                                    |

## Stage 2 (prompt 09b)

### Owner checkpoint, 2026-12-12

The hero frames were approved with three changes, made before anything else and re-shot
(`docs/media/hero/`, the same six names, the old frames replaced):

1. **Moves list from the top.** The list reads top-down, newest last, scrolls itself to the
   newest line, and fades at the top only once older turns are out of sight.
2. **Filled buttons at AA.** The pale-on-salmon label was the _disabled_ Confirm at half
   opacity. Opacity is gone; every label is checked against its own fill with the kit's
   `contrastRatio`: café primary 6.33:1, café secondary 16.05:1, café disabled 6.80:1, study
   primary 9.03:1, study secondary 13.67:1, study disabled 7.33:1, coach button 5.32:1 (café)
   and 9.71:1 (study).
3. **Three button states.** Enabled buttons are solid and stand on a ledge; disabled ones are
   flat with a dashed outline and say why on hover or keyboard focus (`data-reason`, also read
   to screen readers): "Nothing moved yet", "2 dice still to play", "Strategist holds the
   cube", "No cube in the Crawford game", "Cube off for this match"; pressed ones sink onto the
   ledge. Disabled buttons stay focusable (`aria-disabled`), so the reason reaches keyboards.

### Balance: 2,000 games a pairing

Single games without the cube, seats alternating, `scripts/simulate.ts 2000 balance-2000`
(the seed of each pairing is `balance-2000:<a>-<b>`), 95 % intervals:

| Pairing                       | Win rate     | Wins      | Gammons  | Time   |
| ----------------------------- | ------------ | --------- | -------- | ------ |
| Strategist v Gamekeeper       | 60.6 % ± 2.1 | 1,211–789 | 629–190  | 47 s   |
| Champion (1-ply) v Strategist | 73.7 % ± 1.9 | 1,474–526 | 519–152  | 14 min |
| Champion (1-ply) v Gamekeeper | 84.9 % ± 1.6 | 1,697–303 | 1,101–71 | 59 min |

All three sit inside stage 1's 400-game intervals. `src/engine/ai/balance.test.ts` locks the
order with shorter seeded runs: Strategist v Gamekeeper over 400 games between 53 % and 69 %,
Champion v Strategist over 100 games between 60 % and 88 %.

### The Coach

- `analysis.ts` ranks a roll's plays three ways in turn: every play read by the network, the
  best six looked at one roll ahead (all 21 replies), and the best three of those rolled out
  144 times to a horizon of six turns, then read by the network. Every candidate gets the same
  dice in trial n (common random numbers), so differences between plays are not noise between
  dice. The opening 5-3 comes out 8-3, 6-3 (+0.064), then 13-8, 24-21 (+0.034).
- It all runs in a Web Worker (`play/coach-worker.ts`), as do the Champion's moves, so the
  table never stutters while it thinks: about 0.7 s for a hint on this machine.
- After each of your moves the coach quietly ranks the roll and either says "The coach's pick
  too" or names its own play when yours gives up 0.03 or more.

### The Daily Position

`engine/daily.ts`: a seeded game between two players taking the network's top-three choices
runs 8 to 22 turns; the dice are thrown for the player; the position is kept only with five or
more distinct plays and a best play that the rollouts (216 trials, horizon 7) put at least
0.05 ahead of the second. Same date, same puzzle (`daily.test.ts`); the answer is confirmed by
a second, longer rollout with another seed (432 trials). Generation takes 2–4 s in the worker.
Verdicts: best, close (within 0.04) or a new move learned; the share line is
`Homeward #N · found the best move · 🎲🎲`.

### Turns by hand

`engine/turn.ts` offers a step only if some way of playing the rest of the dice still ends
in one of the roll's legal plays, so the larger-die and use-both-dice rules can never strand a
player. Checked on 300 random turns: the plays reachable through offered steps are exactly the
legal plays. A combined hop (`3+5`, up to `2+2+2+2`) is offered only when every route to that
point ends in the same position.

### Performance

Measured by `e2e/fps.spec.ts` at 1920 × 1080 with full motion, headless Chromium on this
laptop, rAF frames over 2 s: the opening throw 61.3 fps (one 50 ms frame while the game warms
up), a throw at the player's roll 60.1 fps (longest frame 16.8 ms), the home celebration with
a gammon 60.5 fps (longest 16.8 ms). Under load from other sessions the same runs have dipped
to 35–43 fps, so the spec's 50 fps floor can fail on a busy machine. The board, room and
checkers are painted once per size and look and copied each frame; the Coach and the
Champion think in a worker.
