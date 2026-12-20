# Underfold

> A whole cave, folded into a book. Mind the dwarves.

![The Hall of Mists: a stairwell cut through the paper floor, mist rising from it, the original's words beside the picture](media/hall-of-mists-light.webp)

![By night, the dragon asleep on its Persian rug in a canyon widened to hold it](media/dragon-dark.webp)

## The hook

You stand at the end of a road with a lamp that will not burn forever. You type where you want to
go, or tap a word, or click a thing in the picture, and the cave answers in the original's own
words. Each room folds up out of the page as you arrive: walls, arches, a stream, a little brass
lamp on a shelf. Then the dark closes in, your lamp lights a room that was not there a moment
ago, and a dwarf with an axe steps out from behind a boulder.

The signature moment is the first dark room past the grate. The lamp comes on, the room unfolds
inside its beam, and for a few seconds the whole page is the cave.

## Where it comes from

Underfold is reborn from `adventure`, the cave game written in 1976 and 1977. Will Crowther wrote
the first version and Don Woods expanded it. Jim Gillogly later translated it to C and enhanced it
at The Rand Corporation, and that C version is the one the BSD games collection shipped. Its manual
page carries the University of California's licence, copyright 1991 and 1993.

On a terminal it was a conversation. A paragraph told you where you stood, and you answered in two
words: go north, take lamp, say xyzzy. You were trying to reach the cave's far rooms, carry fifteen
treasures back to a building at the surface, and score as many of the 350 points as you could,
while five dwarves and a pirate made the trip harder. Much of what later adventure games did
started in that cave.

The room descriptions and messages are Crowther and Woods' own words. We keep them as written and
credit them in `CREDITS.md`. Everything around them, from the picture to the hints, is ours.

## What is new

- **A pop-up book.** Every room is a scene of cut paper, lit by a lamp in three.js, and the
  creatures stand up on pins like card puppets.
- **Two ways to read.** Storybook is the default, with a kinder lamp, dwarves who miss more often,
  gentle hints and unlimited second chances. Classic plays the 1977 rules as they were written.
- **Three ways in.** Type with autocomplete, pick words from the chips under the command line, or
  click the picture: a thing for its verbs, the rock to examine it, a dark opening to walk through. The parser also understands phrases such as "pick up the shiny
  axe".
- **Scenery that answers.** The rocks, stalactites, walls and stream in each picture have answers
  of their own, in our words, and the answers change with the lamp and with what is in the room.
- **A pencil map.** It draws each room the first time you visit it. The maze rooms appear as foggy
  cards for you to label, as players did on paper.
- **Hints that ask first.** In Storybook a hint comes in three steps: a nudge, a clue, then the
  answer. You ask for the next step only when you want it.
- **Breath of life.** Creatures blink, glance about and breathe while you read. Water and lava
  flow across the page.
- **Signature moments.** The first light, a dwarf's thrown axe, a beanstalk that climbs out of the
  page, the troll on its bridge, the dragon folding flat onto its rug, a pirate who snatches
  treasure off the page, and the cave closing around you.
- **Sound made live.** Every sound is synthesised in the browser: drips, wind, the stream, paper
  creases and a lamp that stutters when it runs low. There are no recordings to download.
- **Light and dark.** Both appearances are designed on their own, sunlit paper by day and lamplit
  card by night.
- **Twelve packages for the Hall.** They are earned by playing, never by timers or streaks.

## At a glance

|                 |                                         |
| --------------- | --------------------------------------- |
| Directory       | `/usr/games/stories`                    |
| Players         | 1                                       |
| Session         | 20 to 60 minutes                        |
| Daily challenge | No                                      |
| Inspired by     | `adventure` (1976–77; BSD version 1991) |

## More

- [How to play](HOW-TO-PLAY.md)
- [Changes from the original](CHANGES-FROM-ORIGINAL.md)
- [Architecture](ARCHITECTURE.md)
