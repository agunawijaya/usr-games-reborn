# How to play Oinkway

Oinkway has two games under one title. **Pig Latin** is a set of word games and a gossip story;
**Pig, the dice game** is a push-your-luck game at the feed trough. You can switch between them
from the game menu with G.

## Goal

In Pig Latin, listen carefully, decode and encode words, and name who hid the farmer's things.
In Pig, be the first to reach the target score (50 or 100) by banking points before a 1 ends your
turn.

## Controls

| Action                        | Keyboard   | Mouse                  | Remappable |
| ----------------------------- | ---------- | ---------------------- | ---------- |
| Game menu: Eavesdrop          | E          | Click the menu item    | no         |
| Game menu: Decode             | D          | Click the menu item    | no         |
| Game menu: Encode             | N          | Click the menu item    | no         |
| Game menu: Secret Notes       | W          | Click the menu item    | no         |
| Game menu: today's Daily      | T          | Click the menu item    | no         |
| Switch between the two games  | G          | Click the game tab     | no         |
| Farm album                    | A          | Click the menu item    | no         |
| How to play                   | ?          | Click the menu item    | no         |
| Settings                      | S          | Click the menu item    | no         |
| Dice menu: Continue           | C          | Click the menu item    | no         |
| Dice menu: New game           | N          | Click the menu item    | no         |
| Dice menu: Daily Dice         | T          | Click the menu item    | no         |
| Answer, or go on to next word | Enter      | Click the answer       | no         |
| Choose an answer (Eavesdrop)  | 1 to 4     | Click the answer       | no         |
| Hear the gossip again         | A          | Click the button       | no         |
| Next line (Eavesdrop)         | Space      | Click the button       | no         |
| Roll the dice                 | Space or R | Click the roll button  | no         |
| Hold: keep the turn total     | H          | Click the hold button  | no         |
| Pause, or back from a page    | Esc        | Click the pause button | no         |
| Play again (results)          | R          | Click Play again       | no         |
| Back to the Hall (results)    | H          | Click Back to the Hall | no         |
| Share a Daily (results)       | S          | Click Share            | no         |

All of these also work with the mouse alone. Keys are not remappable.

## Pig Latin

Pig Latin is a set of rules that turn English into a playful code.

1. A word that starts with a vowel keeps its letters and takes an ending: **way** in the
   Berkeley dialect (`apple` becomes `appleway`), **yay** or **hay** in the playground dialects.
2. Otherwise the letters before the first vowel hop to the end and **ay** follows: `pig` becomes
   `igpay`, `string` becomes `ingstray`.
3. A `qu` travels together (`queen` becomes `eenquay`), and a `y` inside a word counts as a
   vowel (`rhythm` becomes `ythmrhay`).
4. Capitals stay where they belong (`Hello` becomes `Ellohay`), and a word in capitals stays in
   capitals (`PIG` becomes `IGPAY`).

Berkeley is the 1993 rules exactly, quirks included: a word that starts with `y` keeps its
letters, so `yellow` becomes `yelloway`. The Daily always uses Berkeley.

```mermaid
flowchart LR
  word["An English word"] --> vowel{"Starts with a vowel?"}
  vowel -- yes --> way["Keep it, add way, yay or hay"]
  vowel -- no --> hop["Move the letters before the first vowel to the end, add ay"]
```

## Eavesdrop

The piglets whisper a mystery: one of eight farm folk took one of four things (the farmer's
boots, hat, bucket or scarf). They whisper it in Pig Latin over five rounds of six lines.

1. Listen. Each round starts a little faster than the last.
2. After each round, answer the two questions in English by pressing 1 to 4. The last round's second
   question is always "So who hid the farmer's …?"
3. Twice a game you may hear a round again (press A).
4. Two clues help you: a trace by the hay in round three and a sound in the night in round four.
   Each one points to a single suspect.
5. Every round you catch makes the farmer lean further out of the barn door. If you name the
   culprit at the end, he points at the piglets and says who did it.

If every answer is right, the piglets blush to the ears.

## Decode and Encode

A word appears on the plank sign. In Decode it is Pig Latin and you type the English; in Encode
it is English and you type the Pig Latin.

- **Calm** is ten words with no clock. Take your time.
- **Rush** is as many words as you can manage in 90 seconds. Your best Rush is kept.

Any dictionary word that translates to the shown form is accepted, so `eat` and `weat` both
work for `eatway` in Berkeley. The tiles on the sign hop to show the rule at work. A wrong answer
shows which rule applied, and waits for Enter so you can read it. Press Enter on an empty box
to pass.

The words go from simple to hard: vowel words first, then single consonants, clusters, `qu`, `y`,
capitals, and at the top an ALL CAPS phrase.

## Secret Notes

Write a note in English and get Pig Latin back, or paste a friend's Pig Latin and get English
back (unknown words are marked). Copy sends the result to the clipboard. Any dialect works.

A word longer than 1,024 letters is too much for the 1993 filter, and Pip says so: "ate too
much!". There is a surprise package for anyone who tries it.

## Pig, the dice game

On your turn, roll as often as you like, adding each roll to your turn total. Hold to keep the
turn total. Roll a 1 and the turn total is lost. The first to the target wins.

1. Roll with Space or R. Each roll adds to the turn total.
2. Hold with H to add the turn total to your score, and pass the dice.
3. A turn ends on a bust (the rules below). A busted turn adds nothing.
4. Reaching the target on a hold wins the game.

```mermaid
stateDiagram-v2
  [*] --> YourTurn
  YourTurn --> Rolling: Space or R
  Rolling --> YourTurn: total grows
  Rolling --> Busted: a losing roll
  YourTurn --> Held: H
  Held --> NextPlayer: score kept
  Held --> Won: score reaches target
  Busted --> NextPlayer: turn total lost
  NextPlayer --> YourTurn: their turn ends
```

The three variants differ only in how a single roll scores:

| Variant      | Dice | A bust                                                                  | Notes                                                    |
| ------------ | ---- | ----------------------------------------------------------------------- | -------------------------------------------------------- |
| Standard     | 1    | A 1 loses the turn total                                                | The classic game                                         |
| Two-dice Pig | 2    | A single 1 loses the turn total; double 1s lose your whole score        | Harder: double 1s cost the most                          |
| Big Pig      | 2    | A single 1 loses the turn; other doubles count double; double 1s add 25 | Doubles pay. The chance of a bust on a roll is 10 in 36. |

Targets are 50 (a quick game) or 100 (the classic game).

## Who plays

You are Pip. You can also invite a friend at the same keyboard to play Truffle, and choose one to
three farm animals from the table. Animals take their turns with their own judgement:

| Animal            | Character                                                  |
| ----------------- | ---------------------------------------------------------- |
| Henrietta the hen | Careful. Banks early and gets nervous as the target nears. |
| Gruff the goat    | Reckless. One more roll, always one more roll.             |
| Clover the cow    | Steady. Holds at about twenty, like the old advice.        |
| Rusty the fox     | Clever. Plays the score gap, and sometimes misreads it.    |

The fox plays the best game of the four. Four seats at the trough are the most: you, Truffle, and
up to two animals with Truffle, or you and up to three animals without.

## The Coach

The Coach (on by default, in Dice rules in settings) shows the chance your next roll ends your
turn, and what the best play says you should do. It is never on in the Daily Dice.

## Daily Gossip and Daily Dice

- **Daily Gossip** is one Eavesdrop mystery for everyone today, in Berkeley over five rounds.
- **Daily Dice** is the same dice for everyone today: Pig to 100 against Clover, without the Coach.

Only your first try of the day counts. Afterwards you can share the result: Oinkway #42 ·
decoded 9/10 · 🐷 1:52 for the gossip, and Oinkway Dice #42 · won 100–87 for the dice.

## Settings

| Setting           | Options                          | Default  |
| ----------------- | -------------------------------- | -------- |
| Pig Latin dialect | Berkeley · -yay · -hay           | Berkeley |
| Gossip pace       | Gentle · Lively                  | Lively   |
| Pig variant       | Standard · Two-dice · Big Pig    | Standard |
| Pig target        | 50 · 100                         | 100      |
| Who plays         | Hen · Goat · Cow · Fox, a friend | Cow      |
| The Coach         | On · Off                         | On       |

The Hall's settings for sound, motion and appearance apply here too. Gentle gossip speeds up a
little each round; Lively speeds up a lot. The farm has a sunny look by day and a barn-night look
after dark, and reduced motion stops the idle movement and shortens the animations.

## Achievements (packages)

| Package          | How to earn it                                             |
| ---------------- | ---------------------------------------------------------- |
| First oink       | Decode your first word of Pig Latin.                       |
| Qu queen         | Decode ten words whose `qu` travels as one.                |
| Y not?           | Decode ten words that turn on a `y`.                       |
| Loud and clear   | Decode a phrase written in capital letters.                |
| Dialect hopper   | Finish a round in each of the three dialects.              |
| Eavesdropper     | Answer every question in a game of Eavesdrop.              |
| Ate too much!    | Hidden. Feed a Secret Note a word too long for the filter. |
| Pig out          | Win a game of Pig.                                         |
| Hundred in one   | Bank 100 points in a single turn of Pig.                   |
| Outfoxed         | Win a game of Pig with the fox at the table.               |
| Gossip column    | Hear the Daily Gossip on seven different days.             |
| Farmyard regular | Play the Daily Dice on seven different days.               |

## XP

This game reports results to the Hall. A Decode or Encode round earns XP for the answers you get
right, and a perfect Calm round earns a bonus. An Eavesdrop game earns XP for each right answer,
for catching the secret, for a perfect game and for the Daily Gossip. A game of Pig earns XP for
a win (more with the fox at the table), for a turn of 100 or more and for the Daily Dice.

## Tips

- Listen to each whisper in full before you answer the questions after it.
- In Decode, read the tiles. The rule that hopped is the rule you are missing.
- In Pig, the hen gets nervous near the end, the goat often rolls once more, and the fox keeps
  count of the score. Turn the Coach on in settings if you want the odds shown during your turns.
