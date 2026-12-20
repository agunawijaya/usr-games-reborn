# How to play Homeward

## Goal

You and your rival each have fifteen checkers, and both race them round the board in opposite
directions. Bring all fifteen into your home board, then bear them off. The first side to bear off
all fifteen wins the game.

## The board

Your checkers are the light ones, with a ring set into each face so you can always tell them apart.
Your rival's are dark. You sit at the bottom of the board and travel from point 24 down to point 1,
so your home board is points 1 to 6, bottom right. The rival's home board is points 19 to 24, top
right. The bar sits between the two halves of the board, and the tray at the right holds the
checkers that have been borne off.

The game starts with the standard set-up: two checkers on your 24-point, five on 13, three on 8 and
five on 6, mirrored for the rival.

## Rules

1. **The opening throw.** Each side throws one die. The higher die starts, and that side plays both
   of its dice at once. A tie is thrown again.
2. **Rolling.** On your turn, press Space to roll two dice. Each die moves one checker by its
   number. Doubles are played four times, so a double 3 moves four checkers, or one checker twelve
   points.
3. **Moving.** A checker can land on an empty point, on a point with your own checkers, or on a lone
   rival checker. A point holding two or more rival checkers is closed, and you cannot land there.
   Checkers only travel toward home, never back.
4. **Hitting.** Landing on a lone rival checker, called a blot, hits it: that checker goes to the
   bar.
5. **The bar.** A checker on the bar must come back in before you may move any other. It enters the
   rival's home board on the point the die shows: a 1 on their one-point, a 6 on their six-point.
   If the point is closed, that die cannot be used to enter.
6. **Using both dice.** You must play both dice when you legally can. If only one die can be played,
   it must be the larger one.
7. **Confirming.** Once you have used your dice, Confirm ends your turn. Undo takes back the last
   move of this turn, and nothing is final until you confirm.
8. **Bearing off.** You may bear off only after all fifteen of your checkers are home. A die that
   matches a checker's distance from home takes it off exactly. A larger die may take a checker off
   from your highest occupied point, but only when no checker stands higher than that.
9. **Winning a game.** The first side to bear off all fifteen wins. The game is worth 1 point.

```mermaid
flowchart LR
  roll["Roll two dice"] --> check{"Any checker on the bar?"}
  check -- yes --> enter["Enter from the bar"]
  check -- no --> move["Move one checker per die"]
  enter --> move
  move --> used{"Both dice used?"}
  used -- no --> move
  used -- yes --> confirm["Confirm the turn"]
  confirm --> home{"All fifteen off?"}
  home -- no --> rival["Rival's turn"]
  home -- yes --> won["Game over"]
```

### Gammons and backgammons

A game can be worth more than 1 point.

- **Gammon (2 points).** You win before your rival bears a single checker off.
- **Backgammon (3 points).** You win and your rival still has a checker on the bar, or in your home
  board.

The Learn lesson on gammons walks through both.

### The cube

The doubling cube raises what a game is worth. It is offered before a roll and it is only used in a
match with the cube turned on.

- **Offer.** Press D before you roll to offer the cube at double the current value. The rival
  answers Take or Pass.
- **Take.** The game is now worth double, and the side that took the cube is the only side that may
  offer it again.
- **Pass.** The game ends at its value before the offer, and the side that offered wins it.
- **Ceiling.** The cube goes up to 64, which is six doublings, the same ceiling as the original.

The cube in Homeward works as match points, not as money. It only changes how many points a game is
worth toward a match. Nothing is bought, sold, or exchanged.

### The Crawford rule

In a match, once one side is one point short of the target, the next game is the Crawford game. It
is played without the cube, so the leading side cannot be doubled out at once. The cube comes back
for the game after it. The Crawford rule does not apply in a one-point match.

## Controls

Every action, keyboard first. Press Esc at any time to pause; the pause menu also has Resign this
game, which asks you to confirm.

| Key                     | What it does                                                           |
| ----------------------- | ---------------------------------------------------------------------- |
| Click or drag a checker | Pick it up; its legal places light up with the die that takes it there |
| Double-click a checker  | Move it by its biggest die                                             |
| Arrow keys              | Walk the cursor over the points                                        |
| Enter                   | Pick up or put down at the cursor; Confirm the turn                    |
| 1–6                     | Move the checker in hand by that die                                   |
| B / O                   | Pick up from the bar / bear the checker in hand off                    |
| Space                   | Roll                                                                   |
| D                       | Offer the cube (before you roll)                                       |
| T / P                   | Take or pass the cube                                                  |
| Z                       | Undo the last move of this turn                                        |
| H                       | What would the coach do?                                               |
| N                       | Type a move in the 1980 notation: 13-8, 13/5, 13/34, b, h              |
| Esc                     | Pause                                                                  |

Menu pages use letter keys too: each item shows its key, and Escape goes back one page.

## Refusals

Homeward does not ignore a move it cannot play. It says why, in plain words, for example "A checker
on the bar must come back in before any other may move." or "Checkers only travel toward home, never
back."

## Notation

Press N to open the Notation box and type moves in the 1980 language. It is the same language the
original program understood, so you can also type moves you have read elsewhere. Moves are separated
by commas or spaces, and Enter submits them.

| You type  | It means                                                                           |
| --------- | ---------------------------------------------------------------------------------- |
| `13-8`    | Move the checker on point 13 to point 8. Homeward finds the die that does it.      |
| `13/5`    | Move a checker from point 13 by a die of 5, so it lands on point 8.                |
| `13/34`   | Move two checkers from point 13: one by a die of 3, one by a die of 4.             |
| `13-10-6` | Move one checker from 13 to 10, then on to 6, using both dice.                     |
| `b`       | The bar. Used as a start point (`b-22` enters a checker from the bar on point 22). |
| `h`       | Home. Used as an end point, it bears a checker off (`6-h`, with a die of 6).       |

Read a `/` as "from this point, by this die". So `13/34` is two checkers leaving point 13, one by a
3 and one by a 4, and not one checker travelling to point 6. A `-` chain is one checker on a path,
and a further `/` carries on from where the last move stopped (`13/3/4` is one checker moved by a 3
and then a 4). Homeward also accepts a `-` hop that needs both dice when only one route exists;
the 1980 program answered "Move not rolled" to the same move.

Typed moves are checked before they are played. A line that does not parse, or a move the rules
refuse, gets a plain message in the box, and nothing is played.

## Modes

| Mode                  | What changes                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Match**             | You against one of three opponents, to 1, 3, 5 or 7 points, with the cube, the coach and Ranked as options. |
| **Learn**             | Nine short lessons on the real board, with a teacher at your elbow. The last is a guided game.              |
| **Daily Position #N** | One best-move problem, the same for everyone today. The coach has checked that there is one clear answer.   |
| **Table for two**     | Two people, one board. Light sits at the bottom, Dark at the top, and the gamekeeper checks every move.     |
| **Classic notation**  | You against the Gamekeeper, one game, typing every move in the 1980 notation. No coach, no cube.            |
| **Continue**          | Picks up a match you paused between turns. It appears on the title screen only when there is one to resume. |

### Match set-up

Match asks for four choices, then Play.

| Setting  | Options                                                          | Default    |
| -------- | ---------------------------------------------------------------- | ---------- |
| Opponent | Gamekeeper · Strategist · Champion                               | Strategist |
| Play to  | 1 point · 3 points · 5 points · 7 points                         | 3 points   |
| Cube     | On or off. Off, and unavailable, in a 1-point match              | On         |
| Coach    | On or off. Unavailable when Ranked is on                         | On         |
| Ranked   | On or off. No coach and no hints; a win counts for a little more | Off        |

The three opponents are described on the [About page](ABOUT.md#three-opponents). The Gamekeeper
plays the 1980 program's own choices. The Strategist weighs every idea in one score. The Champion
reads the board a roll ahead with a network trained by playing itself.

### Learn

Nine short lessons on the real board, in order: the board, moving, doubles, hitting and the bar,
bearing off, gammons, the cube, strategy basics, and a guided game. Finishing all nine earns the
Graduate package.

### Daily Position

One position and one roll, the same for everyone that day. Find the best move; there are no hints.
Once you answer, the page shows how close you were, and Share gives a one-line result with the
day's number.

### Table for two and Classic notation

Table for two is one game for two people at one keyboard, with no cube: Light sits at the bottom
and Dark at the top. The gamekeeper refuses illegal moves, and the coach can still give notes.

Classic notation is the 1980 challenge: one game against the Gamekeeper, typing every move in the
Notation box, with no coach and no cube. A win in which every move was typed earns Notation native.

## Settings

| Setting              | Options                                             | Default |
| -------------------- | --------------------------------------------------- | ------- |
| Coach                | On or off                                           | On      |
| Cube in matches      | On or off; off plays every game for its plain value | On      |
| Sound, looks, motion | Opens the Hall's settings                           | -       |
| Forget data          | Clears Homeward's saved records                     | -       |

The Hall's light or dark look picks Café Table (light) or Lamplit Study (dark). Reduced motion turns
the dice, the flights and the celebrations into quick cuts.

## Scoring

A game is worth 1 point, 2 for a gammon and 3 for a backgammon. In a match, the game's points are
multiplied by the cube's value. Match points add up for each side, and the first side to reach the
target wins the match. The points shown in a match are match points, never money.

Homeward also gives XP to the Hall for:

| Event                      | XP  |
| -------------------------- | --- |
| Gammon won                 | 6   |
| Backgammon won             | 10  |
| Match won                  | 8   |
| Ranked match won           | 5   |
| Lesson finished            | 5   |
| Daily Position solved best | 10  |

## Achievements (packages)

| Package           | How to earn it                                                                         | Tier  |
| ----------------- | -------------------------------------------------------------------------------------- | ----- |
| `first-win`       | Home first: win a game against any opponent.                                           | core  |
| `gammon`          | Gammon: win before your rival bears a single checker off.                              | core  |
| `backgammon`      | Backgammon!: win a gammon with a rival checker still on the bar or in your home board. | extra |
| `graduate`        | Graduate: finish all nine lessons in Learn.                                            | core  |
| `prime-builder`   | Wall builder: hold six points in a row, a full prime.                                  | core  |
| `closeout`        | Closed shop: make all six points of your home board with a rival checker on the bar.   | extra |
| `bar-escape`      | Through the gap: come in from the bar against a home board with five points made.      | core  |
| `comeback`        | Long way home: win a game after trailing the race by 60 pips or more.                  | rare  |
| `cube-master`     | Cube master: win a doubled game in a match.                                            | extra |
| `notation-native` | Notation native: win a game moving only by typed 1980 notation.                        | extra |
| `beat-champion`   | Champion's match: win a match against the Champion.                                    | rare  |
| `daily-regular`   | Café regular: solve the Daily Position on seven different days.                        | core  |

## XP

Each finished game, lesson and Daily Position reports its result to the Hall, and the events above
earn XP. The Hall may also set weekly goals for Homeward: win 2 to 6 games, bear off 30 to 90
checkers, or finish 1 to 3 lessons.

## Tips

- Make points, not just moves. Two checkers on one point are safe, and a run of made points is a
  prime that a rival cannot jump.
- A lone checker is a blot. The coach's notes count the ways the dice can hit it, out of 36, so you
  can see the risk before you leave it.
- Use the coach's notes to learn the reasons behind a move. When you want to test yourself, turn
  the coach off in Settings, or play a Ranked match.
- Press H for a hint when you are stuck.
- If a move is refused, read the message: it names the rule that stopped it.
- Try Learn in order. The guided game at the end of the course plays through the ideas in one
  sitting.
