# How to play Underfold

You need no experience with terminals or adventure games. You type or click what you want to do,
and the cave tells you what happens.

## Goal

Find the fifteen treasures hidden in the cave and carry them back to the building at the end of
the road. Each one you bring home adds to your score, out of 350. The journey ends when the cave's
closing is finished, when you quit, or, in Classic, when your third death ends it.

A good first session is about twenty minutes: go down through the grate, find the first dark room,
and bring back one treasure.

## Controls

Everything can be done with the mouse or the keyboard. Taps on a touch screen work wherever a click
does.

| Action                         | Keyboard                            | Mouse or touch                                       |
| ------------------------------ | ----------------------------------- | ---------------------------------------------------- |
| Send what you typed            | Enter                               | Enter                                                |
| Finish the grey suggestion     | Tab, or Right arrow at the end      | Not available yet                                    |
| Bring back an earlier line     | Up and Down in the command line     | Not available                                        |
| Send a word from the chips     | Tab to the word, then Enter         | Click the word; it is sent at once                   |
| Look at a thing in the picture | Type `examine` and the thing's name | Click the thing, then choose `examine`               |
| Take or drop a thing           | Type `take` or `drop` and the name  | Click the thing, then choose `take` or `drop`        |
| Look at the scenery            | Type `examine` and its name         | Click it in the picture                              |
| Go through an opening          | Type the direction (`west`, `down`) | Click the dark opening in the picture                |
| Open the map                   | M                                   | Map in the Esc menu                                  |
| Open the bag                   | B                                   | The bag in the corner of the page                    |
| Ask for a hint (Storybook)     | H                                   | The lamp button by the page, or Hint in the Esc menu |
| Pause                          | Esc                                 | Esc menu                                             |
| Skip a room's unfolding        | Any key except Enter                | Click or tap the picture                             |
| Play again (results card)      | R                                   | Play again                                           |
| Back to the Hall (results)     | H                                   | Back to the Hall                                     |

Some notes:

- **Two-word style.** Type a verb and an object, as the 1977 game expected: `take lamp`,
  `go north`, `drop bottle`. Longer phrases also work, because the game reads them and reduces
  them to the two words the original understands. `pick up the shiny axe` becomes `take axe`.
- **Unknown words.** If a word is not in the cave's vocabulary, the page says so. If the word is
  close to one it knows, it offers "Did you mean" with that word. If the word is known but nothing
  here matches it, the page says you see no such thing.
- **Clicks on the picture.** A click on an object opens a small paper tag with the verbs that make
  sense for it. Choosing a verb types the command for you. A click on the scenery (rock, a wall,
  the stream, the mist) types `examine` and its name. A click on a dark opening types the
  direction and walks you through it. Where it leads stays a surprise until you arrive. In a dark
  room, or across a gap that would need a jump, clicks do not walk you anywhere; type it if you
  mean it.
- **Magic words stay secret.** The words that move you about by magic (the ones the original hid
  from the reader) are not offered as suggestions or chips until you have typed one yourself.
- **Scenery answers.** You can look at, touch, climb or listen to most things the picture shows.
  The answers are short and in the same dry voice as the cave, and they change with the lamp and
  with what is in the room.

## Two ways to read

| Style     | What changes                                                                                                                                                                                                                                           | Who it is for                                 |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Storybook | The lamp lasts 1000 turns. Dwarves' knives hit about half as often as in the original. Reincarnation is unlimited. Hints come in steps, for free. Three save slots (see Saving).                                                                       | New players, and anyone who wants the story   |
| Classic   | The 1977 rules. The lamp lasts 330 turns, or 1000 if you say yes to the instructions at the start (as the original allowed, at a cost of 5 points). Three lives in all. The original's hints, with the original's point costs. One continuous journey. | Purists, and people who want the hard version |

Choose the style on the title screen with New journey, or change the default under Settings. The
setting applies to the next new journey; a journey already in progress keeps its style.

## Rules

Each line you type is one turn. The cave answers, the lamp burns down, and the room shows what
happened.

1. Type a command, pick a chip or click a thing. The engine decides what happens.
2. The page turns to the room you are in and the picture unfolds around you.
3. Dwarves and the pirate move about the cave between turns. A dwarf who finds you may throw a
   knife. The pirate steals treasure from you when he can.
4. Your lamp burns down a little each turn. When it is nearly out the lamp stutters. Batteries
   found in the cave add more light.
5. Bring treasures to the building. A treasure only counts once it is set down there.
6. When the last treasure is in the building, the cave begins to close. The lights dim, and the
   pages riffle towards the repository, where the story ends.

```mermaid
flowchart LR
  input["Type, chip or click"] --> engine["The cave answers"]
  engine --> page["Words on the page"]
  engine --> picture["The picture unfolds"]
  engine --> dead{"Did you die?"}
  dead -- no --> input
  dead -- yes --> smoke["The death page"]
  smoke --> again{"Reincarnate?"}
  again -- yes --> building["Wake in the building"]
  again -- no --> over["Results card"]
  building --> input
```

## Death and reincarnation

A fall, a dwarf's knife or a wrong step in the dark can kill you. There is no "game over" screen.
The page turns to a paper leaf, a cloud of orange smoke billows out of it, and the cave asks its
question: do you want to be reincarnated? Answer yes or no.

- **Yes.** You wake inside the building at the end of the road. Whatever you were carrying stays
  where you died, and any water or oil in the bottle is lost. If you were carrying the lamp, it
  goes out.
- **No.** The journey ends and the results card appears.

In Storybook you can be reincarnated as often as you like. Each death takes 10 points off the
score.

In Classic you have three lives. The third death ends the journey, and the results card appears.
Each death takes 10 points off the score in both styles.

## Saving

Underfold saves after every turn that ends at the command line. If you close the tab and come
back, choose Continue on the title screen and the book opens where you left it, with the same room,
things and lamp.

- **One journey at a time.** Starting a new journey replaces the saved one once the new one has
  taken its first turn.
- **A finished journey is forgotten.** When the journey ends, Continue is no longer offered.
- **Slots (Storybook).** Slots keeps up to three journeys apart from the one that saves itself. Open
  Slots from the title screen or from the Esc menu during a Storybook journey. Save into an empty
  slot or over an old one, give a slot a name, clear it, or load it. Loading a slot replaces the
  journey in play. Classic has no slots: one continuous journey, saved by itself.
- **Coming back soon.** If you reopen a saved journey within 45 minutes, the book says one short
  line about the old cave and its waiting. The first thing you type next gets one special reply if
  it is the wizard's word. The word is not written here.
- **Forget my data.** Settings has a Forget my data button. It asks you to confirm, then clears your
  saved journeys and slots and returns the settings to their defaults.

## Hints

Hints are part of each style, and both are optional.

- **Storybook.** At a place where players often get stuck, the lamp button by the page offers a hint.
  A hint comes in three steps: a nudge that points the way, a clue that names the thing to think
  about, and the plain answer. You ask for the next step only when you want it. Hints are free. The
  number you used appears on the results card, with no comment on it.
- **Classic.** The original's hints apply: the game asks whether you want one, and each costs points
  from the score, as it did in 1977.

## Scoring

The score is out of 350, worked out the way the original worked it out.

- **Treasures.** Each treasure is worth 2 points as soon as you find it. When it is set down in the
  building, the rest of its value is added. Five treasures are worth 12 in all, the chest 14, and the
  other nine 16.
- **Deaths.** Each death takes 10 points off. A journey with no deaths keeps the full allowance for
  lives.
- **The end.** The closing of the cave adds 25 points, and the endgame adds more.
- **Quitting.** Quitting before the end gives up a small bonus.

The results card shows your score, the rank you reached, the treasures you brought home, your
deaths, hints, turns, lamp turns left and the packages you earned.

## Ranks

Your rank rises as your score rises. The results card shows the rank's title and how many points
you need for the next one. At the top rank there is no next one.

## Packages

Packages are remembered by the Hall. Each one is earned by something you do in the cave, and none is
tied to a timer or a streak.

| Package           | How to earn it                                                               |
| ----------------- | ---------------------------------------------------------------------------- |
| First Light       | Step into the cave with the lamp already lit.                                |
| Magic Word        | Say the old word that moves you somewhere else (the first XYZZY that works). |
| Birdcatcher       | Get the little bird into its cage.                                           |
| Snake Charmer     | Get the snake to leave the way clear.                                        |
| Home Delivery     | Bring your first treasure to the building and set it down.                   |
| Turned the Tables | Meet a dwarf and get the better of it: kill it, or dodge its throw.          |
| Troll Toll        | Cross the troll's bridge.                                                    |
| Bare Hands        | Beat the dragon.                                                             |
| Bear Friend       | Win the bear over with food.                                                 |
| Twisty Escape     | Leave the maze of passages that all look alike.                              |
| Full Hoard        | Have all fifteen treasures in the building at the same time.                 |
| The Repository    | See the endgame through to the blast in the repository.                      |

The first six are core packages, the next four are extra, and the last two are rare.

## Settings

Settings is on the title screen and in the Esc menu during play. Changes take effect at once,
except the style of book, which applies to your next new journey.

| Setting                 | Options                        | Default         |
| ----------------------- | ------------------------------ | --------------- |
| Style of book           | Storybook · Classic            | Storybook       |
| Appearance              | Follow the Hall · Light · Dark | Follow the Hall |
| Text size               | Normal · Large · Largest       | Normal          |
| Pages unfolding         | Full · Quick · Off             | Full            |
| Reduce motion           | On · Off                       | Off             |
| Suggest words as I type | On · Off                       | On              |
| Show word chips         | On · Off                       | On              |
| Overall volume          | slider                         | 35 per cent     |
| Ambience                | slider                         | 50 per cent     |
| Page effects            | slider                         | 70 per cent     |
| Mute everything         | On · Off                       | Off             |
| Forget my data          | button, asks to confirm        | n/a             |

Reduce motion keeps the pages still: rooms appear standing and moves are a short crossfade. The
Hall's own appearance and reduced motion settings also apply here.

## Tips

- Read every room's text. The original put its clues in plain sight, and our scenery answers
  often point to the same things.
- Keep the map open while you explore. Label the maze rooms as you go, because the maze does not
  draw itself.
- Use the word chips to learn which verbs work. They only show verbs that could do something here.
- If you are stuck in Storybook, take the nudge first. The clue and the answer are there when you
  want them.
- A dark room is not a dead end. Your lamp is the only light there, and it shows only what it
  points at.
