# How to play Either Way

## Goal

Answer as many questions as you can, in whichever direction the board asks them. A good Classic round
is mostly rights with few extra guesses; a good Blitz is a long unbroken run; a good Party is a
close finish at the podiums. Nothing here is lost by losing: points are scores and nothing else.

## Controls

Every page of the game can be used with the keyboard alone. Letters on a page press the button that
shows the same letter.

| Action                                             | Keyboard                              | Mouse                         | Remappable |
| -------------------------------------------------- | ------------------------------------- | ----------------------------- | ---------- |
| Send your typed answer                             | Enter                                 | none, type in the desk screen | no         |
| Show the answer (Classic, Learn)                   | Enter on an empty answer              | none                          | no         |
| Swap typing for four choices (Blitz, Party, Daily) | Enter on an empty answer              | none                          | no         |
| Choose an answer                                   | 1, 2, 3 or 4 (also on the number pad) | Click the option              | yes        |
| Flip the board (Classic)                           | ↑ or ↓, or F when you are not typing  | The flip button on the sign   | F: yes     |
| Flip the direction on the Classic set-up page      | F                                     | Flip it                       | no         |
| Pause during a round                               | Esc                                   | Pause button of the Hall      | no         |
| Back to the game menu from a page                  | Esc                                   | Game menu                     | no         |
| Back to the Hall from the game menu                | Esc                                   | Back to the Hall              | no         |
| Start a round from its page                        | Enter                                 | The start button              | no         |
| Play again (results)                               | R                                     | Play again                    | no         |
| Back to the Hall (results)                         | H                                     | Back to the Hall              | no         |
| Back to the game menu from a results card          | Esc                                   | Game menu                     | no         |

Keys on the game menu:

| Key | Opens                                         |
| --- | --------------------------------------------- |
| R   | Resume round (shown only when one is waiting) |
| C   | Classic                                       |
| L   | Learn                                         |
| B   | Blitz                                         |
| P   | Party                                         |
| D   | Daily Ten                                     |
| ?   | How to play                                   |
| S   | Settings                                      |

On the Daily Ten's results card the order is Try a Blitz (R), Game menu, Back to the Hall (H), and
Share (S). The flip key and the four choice keys can be remapped in the Hall's Settings (a key that types a letter flips only while you are not typing); ↑ and ↓ always flip. The other keys are fixed.

## Rules

Every subject is a table. Elements, for example, has three columns: symbol, element and atomic
number. A question takes any two columns of one subject: the board shows one, you give the other, and
a pair works both ways round (Element to Symbol, or Symbol to Element).

1. Pick a mode, and where the mode asks, a subject and the two columns.
2. The question comes up on the board, and the category sign names the column asked and the
   column wanted. Screen readers hear it too.
3. Type the answer and press Enter, or press 1 to 4 when four choices are showing.
4. The board shows the verdict and the right answer. A wrong typed answer in Classic and Learn can
   be tried again; in Blitz, Party and the Daily Ten each question gets one go.
5. The next question comes up. Some come the other way round, and then the board turns over.

```mermaid
flowchart LR
  ask["The board asks"] --> reply{"You answer"}
  reply -- "typed or chosen, right" --> right["Verdict: right"]
  reply -- "typed, a slip" --> slip["Accepted: did you mean ..."]
  reply -- "Enter on empty" --> empty["Answer shown, or four choices"]
  reply -- "wrong" --> wrong["Wrong: Ray remarks"]
  wrong -- "Classic and Learn, typed" --> reply
  right --> next["Next question"]
  slip --> next
  empty --> next
  wrong -- "choice, Blitz, Party, Daily" --> next
```

### What counts as right

- **Every spelling the bank lists.** Vienna and Wien are both right; so are Brussels, Brussel and
  Bruxelles. A country with several official capitals accepts each of them.
- **Capitals, accents, spacing and punctuation do not matter.** `zurich` is as good as `Zürich`,
  and `st. louis` as good as `St Louis`. For verse the same holds for the whole line.
- **One slip of the keys** is forgiven on an answer of five letters or more (verse: two slips on
  twenty letters or more). One letter wrong, one missing, one extra or two neighbours swapped. A
  forgiven answer shows "accepted · did you mean ...", and Ray says so.
- **Never an answer that belongs to another question.** If what you typed is, or is as near to,
  the answer to a different question in the same set, it stays wrong, and Ray tells you it is the
  right answer to something else. Niger is not a slip of Nigeria.
- **Some pairs cannot be typed fairly**, and are multiple choice only: a flag, a symbol or a clue as
  the answer, or a prompt that has too many right answers to type. The Classic page tells you when
  a pair is choice only.

### Flags

Capitals subjects show each country's flag. Flags are drawn in code from their construction sheets,
and some sizes are approximate. Flags with a detailed coat of arms, a figure, a building or
non-Latin script are left out, so those countries keep their capital questions but never come up
in a flag question.

### Flipping the board

In Classic, press ↑ or ↓ (or F when you are not typing) and the board turns over: the question
that was on it is put back, never spent, and the next one comes the other way round. The next
question is always a different row, so a flip never shows you the answer you were about to give.
The flip button sits on the category sign; it is greyed out when the pair cannot be asked the other
way round in your answer mode. Only Classic lets you flip; in the other modes the board turns by
itself whenever the next question comes the other way round.

### Streaks and the audience

Five right answers in a row set the stage lights chasing round the set and bring the audience to
its feet, and every further five does it again. A wrong answer or a shown answer starts the count
over.

## Modes

| Mode         | What changes                                                                                                                                                         |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classic      | Ten, twenty or thirty questions on one subject and one pair, typed or multiple choice. Wrong typed answers can be retried and count as extra guesses. Flip any time. |
| Learn        | Fifteen questions on one pair. What you miss comes back; what you know waits days. The mastery wall fills as pairs stick.                                            |
| Blitz        | Sixty seconds of show time, mixed subjects from the shelves you pick. One try each. Enter on an empty answer offers four choices. A combo rewards streaks.           |
| Party        | Two to four players take turns at the podiums, three, five or eight questions each. Multiple choice by default, or typed.                                            |
| Daily Ten #N | The same ten questions for everyone today, from ten different subjects, one go a day. Share your squares.                                                            |

### Classic

Choose a subject, then "Ask with" and "Answer with" for the two columns (the preview shows the
direction and the number of questions that way round), then Typed or Multiple choice, then ten, twenty
or thirty questions. A round is never longer than the pair has questions.

A round you leave unfinished is kept: Resume round heads the game menu and picks up at the next
question, with the board, the count and your tally as they were.

### Learn

Pick a subject and then a way round. The mastery wall shows a tile for every subject and
direction, filling as you learn it; a pair counts as mastered at 80 %.

A session is fifteen questions. Each card sits in one of six boxes, and a clean right answer moves it
up a box, which pushes it further into the future: 0, 1, 2, 4, 8 and 16 days. Anything less than a
clean answer (a miss, a shown answer, or a right answer after a wrong try) sends the card back to
the first box, due today. About four draws in five bring back something you missed this
session or that is due; the rest bring something new. A question counts as known only if you
got it right with no slip, that is, without a wrong try along the way.

### Blitz

Pick the shelves to draw from (all six are on at the start), then Start the clock. The clock is show
time, so it stops while the game is paused. In the last ten seconds it ticks, and a horn ends the
minute. About half the questions come the other way round where the subject allows it, and an item
does not come back within fifty questions unless the shelves are very small.

### Party

Pick two, three or four players and give each a name (up to twelve characters). Choose the shelves,
the answer mode and the number of questions each. Ray calls each player up in turn and the spotlight
finds the podium. In a typed Party the answer is typed on the board itself, above the podiums.

### Daily Ten

Ten questions across the shelf, the same for everyone that day. Type for a green square, or press
Enter on an empty answer for four choices and a yellow square. Some are asked the other way round.
Your time is kept for the share line. Once you have played, the Daily page shows your result and a
Share button until tomorrow's ten arrives.

The share line looks like this, followed by one square per question (green for a typed right answer,
yellow for a chosen one, a miss as the Hall draws it):

```text
Either Way #96 · 8/10 · ↔️ 3 reversed · ⏱ 1:44
```

## Settings

Game-specific settings only; sound, motion and appearance live in the Hall's own settings, which
the Settings page opens for you.

| Setting                        | Options                                           | Default            |
| ------------------------------ | ------------------------------------------------- | ------------------ |
| Answers in Classic and Learn   | Typed · Multiple choice                           | Typed              |
| Ray's chatter                  | After every answer · Big moments only             | After every answer |
| Questions in a Classic round   | 10 · 20 · 30 (on the Classic page)                | 20                 |
| Party answers, players, rounds | Choice or typed · 2 to 4 · 3, 5 or 8 (Party page) | Choice · 2 · 5     |
| Forget my Either Way data      | Asks first, then clears every save of this game   | not applicable     |

The show is quiet by default; its sounds follow the Hall's volume and mute. Reduced motion is
honoured: the board changes sides at once, the sign lands on its new letters, Ray does not sway
and the lights do not chase.

## Scoring

- **Classic** counts the way the original did. Score is rights divided by rights, wrongs and extra
  guesses together, as a whole percentage rounded down. A wrong typed try is an extra guess, and the
  question stays open. Pressing Enter on an empty answer shows the answer and counts a wrong.
  A wrong choice counts a wrong and spends the question. A forgiven slip is a right.
- **Learn** shows how many of the fifteen you knew first time, and your mastery before and after.
- **Blitz** is points: 100 for a typed right answer, 60 for a chosen one, times the combo. The combo
  is ×1 until you have five right in a row, then ×1.5 for the next answers, ×2 after ten in a row,
  ×2.5 after fifteen and ×3 from twenty. A wrong answer drops it back to ×1.
- **Party** is points: 100 typed, 60 chosen, and 20 more when the question was asked the other way
  round. A wrong answer is worth nothing. Equal scores share a rank.
- **Daily Ten** is your rights out of ten and the time it took.

## Achievements (packages)

| Package                            | How to earn it                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `first-right` Right first time     | Answer your first question right.                                            |
| `no-reveal` No peeking             | Finish a Classic round without asking for a single answer.                   |
| `typo-forgiven` Close enough       | Hidden. A hidden one about slips of the keys.                                |
| `cynic` Heard it all               | Collect twenty of Ray's remarks (each subject's wry lines count one by one). |
| `party-host` Full house            | Host a Party with four players at the podiums.                               |
| `daily-regular` Regular contestant | Play the Daily Ten on seven different days.                                  |
| `both-ways` Either way             | Master one pair of columns in Learn, forwards and backwards.                 |
| `bard` Next line, please           | Give the next line of Shakespeare ten times.                                 |
| `blitz-20` Twenty in a minute      | Get twenty right in a single Blitz.                                          |
| `daily-perfect` Ten out of ten     | Answer all ten questions of a Daily Ten right.                               |
| `capital-tourist` Capital tourist  | Reach 80 % mastery in all five capitals subjects.                            |
| `periodic` Periodic                | Master every element in Learn, from name to symbol.                          |

## XP

This game reports results to the Hall: a completed round, the first win of the day, the daily
challenge and packages all earn XP (see the Hall's rules). On top of that Either Way marks a few
moments with a small award of its own, and a round never earns more than 25 from it:

| Event           | When                                    | XP                         |
| --------------- | --------------------------------------- | -------------------------- |
| `sharp-round`   | A Classic round at 90 % or better       | 10                         |
| `learned`       | A Learn session with five or more known | the number known, up to 10 |
| `blitz-run`     | A Blitz with five or more right         | the number right, up to 15 |
| `party`         | A finished Party                        | 5                          |
| `daily-ten`     | A finished Daily Ten                    | 6                          |
| `daily-perfect` | A perfect Daily Ten                     | 10, on top of the 6        |

Weekly cron goals, drawn from these three:

- Answer {n} questions right (30 to 120).
- Answer {n} questions asked the other way round (10 to 40).
- Play {n} Daily Tens (2 to 5).

## Tips

- Flip the board once you know a pair one way. The other way round is where the facts really stick.
- When you are not sure of a spelling, give your best try: one slip on a long answer is forgiven.
- In a Blitz, an empty Enter is a way to take four choices for 60 points when your fingers are slow.
- Learn is gentler than it looks. A miss only means the question comes back soon.
- Ray's remarks differ by subject. Getting a few things wrong in each is the surest way to collect
  twenty of them.
