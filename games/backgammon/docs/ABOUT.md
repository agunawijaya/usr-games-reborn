# Homeward

> Race your fifteen home. Learn every trick on the way.

![Café Table: a checker held in hand with its legal points lit, and the Coach's note beside the board](media/hero/play-cafe.webp)

## The hook

Roll two dice, move your fifteen checkers round the board into your home corner, and bear them
off before your rival does. Every game is a race with a fight in it. A lone checker can be hit and
sent back to the start, a point you hold can wall a rival in, and a doubling cube lets a game's
value double, with the rival choosing whether to take it or pass. A coach sits at your elbow the
whole time: its notes say, in plain words, what each move risks and gains, and when you are stuck,
H asks it for a hint.

The moment the game builds toward is the last checker coming home, with the home wave running round
the board.

## Where it comes from

The Berkeley `backgammon` ran on the University of California's terminals in 1980, one of the
BSD games. Two people could share a board while the program kept the rules and the score. Alone,
you could play the computer, which chose its moves by weighing a handful of ideas: the chance of
being hit, the points it had protected, the checker farthest back. It came with its own tutor, a
separate program in the same collection, which taught the rules chapter by chapter and then played
a scripted practice game with you. Its version message is dated Friday 10 October 1997, though its
code begins in 1980. Its manual names Alan Char as the author; the code is copyright the Regents of the University of California.

## What is new

- **A coach that explains**: a one-line note on every move, counted rather than guessed ("hit 13
  times out of 36"), and a hint on H. The Coach thinks in a background worker, so the board keeps
  moving while it works.
- **Nine lessons on the real board**: the same order the old tutor used, written from scratch.
- **Matches to 1, 3, 5 or 7 points**: the cube doubles a game's points, and the Crawford rule keeps
  the leader from being doubled out at once.
- **A Daily Position**: one best-move problem a day, the same for everyone, with the answer checked
  by rollouts before it is set.
- **A table for two and a notation box**: type moves in the original's 1980 language, or play the
  Classic notation challenge against the Gamekeeper.
- **Two rooms**: Café Table in daylight and Lamplit Study at night, both painted in code.

![Lamplit Study: two dice in the air over the board](media/hero/roll-study.webp)

## Three opponents

| Opponent       | Who they are                                                               |
| -------------- | -------------------------------------------------------------------------- |
| **Gamekeeper** | The 1980 program's own brain, quirks and all. Friendly.                    |
| **Strategist** | Weighs blots, points, primes and the race, all in one score. A fair fight. |
| **Champion**   | A self-taught network that looks one roll ahead. Strong.                   |

## A session

- **Quick game.** Pick Match, choose an opponent and a length of 1, 3, 5 or 7 points, and play.
  Ranked turns the coach and its hints off, and a win counts for a little more.
- **Learn first.** Nine lessons on the real board take you from the board to bearing off, the cube
  and a guided game with the teacher.
- **One problem a day.** The Daily Position is the same for everyone. Find the best move, then
  share your result.
- **Two at one keyboard.** A table for two puts Light and Dark on one board, with the gamekeeper
  checking every move.

## Coming home

![Café Table: the last checker coming home at the end of a game](media/hero/home-cafe.webp)

## At a glance

|                 |                                                                   |
| --------------- | ----------------------------------------------------------------- |
| Directory       | `/usr/games/board`                                                |
| Players         | 1 against a rival, or 2 at a table for two                        |
| Session         | 5 to 20 minutes                                                   |
| Daily challenge | yes: the Daily Position, one problem a day                        |
| Inspired by     | `backgammon` (1980), with its tutor `teachgammon`, from BSD games |

## More

- [How to play](HOW-TO-PLAY.md)
- [Changes from the original](CHANGES-FROM-ORIGINAL.md)
- [Architecture](ARCHITECTURE.md)
