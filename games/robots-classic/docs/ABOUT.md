# Pied Type

> Lead sorts hunt you across the forme. Outlast the forme, or watch the press roll your epitaph.

![Pied Type in the night shop: lead sorts closing in on a maple sort across the make-up sheet](media/hero/midgame-dark.png)

## The hook

It is late, the print shop is empty, and the only light is the lamp over the stone. On the make-up
sheet in front of you, a forme of lead sorts has been set. Each one carries a red plus and wants
exactly one thing: to step onto the square where your small maple sort, marked with a black at-sign,
is standing. Every turn you move one square and every sort moves one square toward you. Two sorts
that land on the same square crash into a heap of spilt type, and a sort that walks into that heap
is ruined too. Read the pencil ghosts that show where they will step next, let them crash into each
other, and keep your feet clear. Or hold still and let the sorts come to you, and let them wreck each other on the way.

## Where it comes from

Ken Arnold wrote _robots_ for the BSD games: a single field, a crowd of robots, and a player who
must keep moving, with a teleport as the last resort. Christos Zoulas also wrote an automatic
mode that plays for you, which the original keeps as an option. On a terminal it was a screen of
plain characters, one turn at a time, and the robots tended to pile up on each other until the
field was full of junk. Pied Type
is the owner's own earlier browser port of that game, rebuilt as a print shop, and now it has a
career, a daily sheet and a codex built around it.

## What is new

- **A print shop, not a terminal.** The robots are cast lead sorts, you are a maple wood sort, and
  the field is a compositor's ruled make-up sheet locked in a forme. Everything is drawn in code.
- **An apprenticeship.** Twelve print jobs in three shelves, from a single forme of ten sorts to a
  late start with forty at once, a hunter among them and a race against the clock. Each job earns
  you a rank, from Printer's devil to Master printer.
- **Two new kinds of sort.** Coordinated sorts step round a heap of pie instead of walking into it,
  and the hunter-killer's farthest sort is bound in brass and takes two steps a turn. The original
  has neither; they appear in the Open press, in some apprenticeship jobs and on some daily sheets.
- **A daily sheet.** One forme a day, the same for everyone, with the rules changed by the weekday,
  and a share line that carries no link.
- **Hints and Override, stamped.** A hint panel that reads the sorts' certain future, and a set of
  cheats that you can use to explore. Any run touched by Override is marked CHEATED and kept out of
  the records.
- **Two appearances.** The night shop under a warm lamp, and the same shop at dawn with the window
  light coming across the sheet. These are two lighting rigs, not one colour inverted.

## At a glance

|                 |                                  |
| --------------- | -------------------------------- |
| Directory       | `/usr/games/arcade`              |
| Players         | 1                                |
| Session         | 3–10 minutes                     |
| Daily challenge | yes                              |
| Inspired by     | `robots` (BSD games, 1991)       |

## More

- [How to play](HOW-TO-PLAY.md)
- [Changes from the original](CHANGES-FROM-ORIGINAL.md)
- [Architecture](ARCHITECTURE.md)
