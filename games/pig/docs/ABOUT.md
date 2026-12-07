# Oinkway

> Ellohay! Can you speak pig?

![Truffle whispers a Pig Latin secret to Pip while the farmer peeks out of the barn](media/screens/eavesdrop-whisper-sunny.webp)

## The hook

Two piglets are gossiping in Pig Latin across the farmyard, and the farmer is trying hard to
listen from behind the barn door. Eavesdrop on them, answer what they said, and work out who hid
the farmer's boots. Then decode their secrets, encode your own notes, and when the gossip is
done, sit down at the feed trough for Pig, the farmyard's favourite game of pushing your luck.
Four animals play it, each with their own nerve: a hen who banks early, a goat who never quite
stops, a cow who holds at about twenty, and a fox who reads the score better than anyone.

## Where it comes from

The Berkeley `pig` filter came out of the University of California's BSD games in 1992 and 1993.
It read text from standard input and wrote it back in Pig Latin, one word at a time: the leading
consonants hopped to the end of the word and "ay" followed, and a word that began with a vowel
took "way". Its manual page was written in Pig Latin too, and a word longer than 1,024 letters
made it give up with "ate too much!" (Oinkway's Secret Notes still do). It did one small job, and
it did it exactly, which is why this game keeps its rules to the letter.

## What is new

- **Two games in one farmyard**: Pig Latin (Eavesdrop, Decode, Encode, Secret Notes and a
  Daily Gossip) and Pig, the dice game, which is our own addition and not from the BSD collection.
- **A story to listen to**: every Eavesdrop is a fresh mystery, told in five rounds that speed up,
  with clues in the hay and in the night.
- **Three dialects**: the 1993 Berkeley way exactly, plus two playground ways, `-yay` and `-hay`.
- **Dice you can feel**: wooden dice tumble into the trough, and the farm animals take their turns
  with their own judgement.
- **A Daily for each game**: one mystery for everyone, and the same dice for everyone.

## At a glance

|                 |                                                                           |
| --------------- | ------------------------------------------------------------------------- |
| Directory       | `/usr/games/words`                                                        |
| Players         | 1 to 4 seats: you, a friend at the same keyboard, and up to three animals |
| Session         | 2 to 10 minutes                                                           |
| Daily challenge | yes: the Daily Gossip and the Daily Dice                                  |
| Inspired by     | `pig` (1992–93), the Berkeley Pig Latin filter                            |

## More

- [How to play](HOW-TO-PLAY.md)
- [Changes from the original](CHANGES-FROM-ORIGINAL.md)
- [Architecture](ARCHITECTURE.md)
