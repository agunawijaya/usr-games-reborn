# How to play Pied Type

## Goal

Keep your maple sort out of reach of the lead sorts for as long as you can. Clear each forme as it
comes, and if you are working through the apprenticeship, deliver the job you are set. There is no
final forme: the formes simply keep getting fuller.

## Controls

The keys are the original's own, so anyone who knows the old program will feel at home. The arrows,
the number pad and the pointer work too. The keys are fixed; there is no remapping.

| Action                                | Keys                                                         | Pointer and touch                      |
| ------------------------------------- | ------------------------------------------------------------ | -------------------------------------- |
| Step one square                       | `y` `k` `u` `h` `l` `b` `j` `n`                              | Click a square next to you             |
| Stay for one turn                     | `.` or `Space`                                               | Click your own sort; touch `.`         |
| Run until something is in the way     | `H` `J` `K` `L` `Y` `U` `B` `N` (Shift with an arrow or the number pad) | None                        |
| Stay until a sort is next to you      | `>`                                                          | Touch `>`                              |
| Teleport to a random empty square     | `t` (or `T`)                                                 | Touch `t`                              |
| Wait until the forme is clear         | `w` (or `W`)                                                 | Touch `w`                              |
| Repeat a command                      | A number first, as in `5l` or `3t`; `Esc` cancels the number | None                                   |
| Quit the game (asks first)            | `q` (or `Q`); a quit game is not scored                      | None                                   |
| Redraw the screen                     | `Ctrl` + `L` (kept from the original; does nothing here)     | None                                   |

Arrows and the number pad step the same way as the letter keys, and Home, Page Up, End and Page
Down step on the diagonals. The number pad's `5` and the `.` key both stay for a turn.

The program saves you from slips: it refuses a step onto a square a sort could reach next turn.
Only a teleport, and the original's `w` in the Open press, can put you in harm's way.

### The shop's own keys

| Key                | What it does                                                              |
| ------------------ | ------------------------------------------------------------------------- |
| `Esc`              | Pause the game, or close an open panel                                    |
| `?`                | Open How to play                                                          |
| `v`                | Change the view: forme, classic screen or split                            |
| `p`                | Pencil preview on or off                                                  |
| `` ` ``            | Open or close the hint panel                                              |
| `\`                | Open Override (every change stamps the run CHEATED)                       |
| `m`                | Sound on or off                                                           |
| `s`                | Say where the nearest sorts are (also read by screen readers)             |
| `R`                | On the results: play again                                                |
| `N`                | On the results: the next job, when there is one                           |
| `H`                | On the results: back to the Hall, when you opened the game from the Hall  |

On the results screen, `Esc` opens the Game menu.

## Rules

1. Look at the forme. Pencil ghosts show where each sort steps next, hatching marks the squares a
   sort can reach, and red rings show the crashes the next turn will cause.
2. Take one action: step, stay, run, teleport or wait.
3. Every sort then takes one step straight toward you.
4. Two sorts that land on one square crash into a heap of pie. A sort that walks into pie is wrecked
   as well.
5. If a sort reaches your square, the proof press rolls over the forme and prints your last position,
   with the original's epitaph.
6. Wreck every sort on the forme and the next forme begins with more of them.

```mermaid
flowchart LR
  start["Your turn"] --> act["Step, stay, run,<br/>teleport or wait"]
  act --> refused{"A step onto a square<br/>a sort can reach?"}
  refused -- yes --> refuse["Refused: pick another move"]
  refused -- no --> sorts["Every sort takes one step"]
  sorts --> caught{"A sort on your square?"}
  caught -- yes --> press["The proof press: the run is over"]
  caught -- no --> crash{"Sorts or pie on one square?"}
  crash -- yes --> wreck["Crash: a heap of pie and points"]
  crash -- no --> start
  wreck --> start
  refuse --> start
```

## Modes

| Mode                  | What changes                                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| The Apprenticeship    | Twelve print jobs in three shelves. Each job sets a number of formes and three proof marks. Delivering a job opens the next one.          |
| The Daily Sheet       | One forme a day, the same for everyone. One life and one counted run: the run ends when a sort reaches you. No hints and no Override.     |
| The Open press        | Any forme you like, with the sort behaviour you choose and the original's own options. Its games keep their scores and replays, but do not count towards the apprenticeship. |
| Day book              | Every run is written up afterwards as a short account in a compositor's voice.                                                             |
| Specimen book         | Eighteen pages of the print shop's lore. Each page is found by doing something for the first time. They change nothing in play.           |
| Records               | The top ten high scores, each with a replay you can watch, and a tally of the shop's work.                                                 |

### The Daily Sheet

Each day has a number, counting from Daily #1 on 1 September 2026, and the number is the same for
everyone. The day's forme, its rules and its three proof marks all come from the date. The rules
change with the weekday:

| Weekday   | Sheet              | The sorts think like      | Start        | Auto-teleport (`-t`) |
| --------- | ------------------ | ------------------------- | ------------ | -------------------- |
| Monday    | Handbill           | Classic                   | Forme 1      | No                   |
| Tuesday   | Broadside          | Coordinated               | Forme 1      | No                   |
| Wednesday | Late Forme         | Classic                   | Forme 4      | No                   |
| Thursday  | Playbill           | Hunter-killer             | Forme 1      | No                   |
| Friday    | Proof Sheet        | Classic                   | Forme 1      | Yes                  |
| Saturday  | Gazette            | Coordinated               | Forme 4      | No                   |
| Sunday    | Folio              | Hunter-killer             | Forme 4      | No                   |

A sheet ends when a sort reaches you, and you can practise it again afterwards. The share line
records the number, the sheet, the forme, the score and your three marks. It does not carry a link.

### The Open press

Set any forme and play it. The setup lets you choose:

- the sort behaviour: Classic, Coordinated or Hunter-killer;
- `-a`, to start on forme 4 with forty sorts;
- `-t`, to teleport by itself when every square around you is covered;
- `-r`, real time, where the sorts step after three seconds without a key;
- `-A`, to watch the automatic bot play;
- `-j`, jump: skip the animation of runs, counts and waits;
- the original `w`, which never stops (the normal `w` stops before a sort can reach you);
- a seed, to replay the same forme.

## The Apprenticeship

You start as a Printer's devil. The first job is always open, and each later job opens when the one
before it is delivered. A job is delivered when its formes are cleared. Each job also has three proof
marks, and the most marks you meet on a delivered run are kept.

| # | Job           | Shelf             | Formes | What it adds                                                       |
| - | ------------- | ----------------- | ------ | ------------------------------------------------------------------ |
| 1 | Handbill      | The Jobbing Case  | 1      | One forme of ten sorts. Learn the step, the stay and the wait.     |
| 2 | Calling cards | The Jobbing Case  | 1      | The same forme, a different layout. Let the sorts crash together.   |
| 3 | Broadside     | The Jobbing Case  | 2      | Two formes in a row, the second with twenty sorts.                 |
| 4 | Playbill      | The Jobbing Case  | 2      | Two formes again, and the pie piles up.                            |
| 5 | Almanac       | The Newsroom      | 1      | Coordinated sorts step round a heap of pie instead of into it.     |
| 6 | Timetable     | The Newsroom      | 1      | A late start: forty sorts on the very first forme.                 |
| 7 | Gazette       | The Newsroom      | 2      | Coordinated sorts, two formes.                                     |
| 8 | Posting bill  | The Newsroom      | 1      | One hunter-killer sort takes two steps where the rest take one.    |
| 9 | Evening edition | The Fine Press | 2      | Real time: stand still too long and the sorts move without you.    |
| 10 | Atlas sheet  | The Fine Press    | 1      | A late start against coordinated sorts: forty of them.             |
| 11 | Quarto      | The Fine Press    | 2      | The hunter-killer again, over two formes.                          |
| 12 | Folio       | The Fine Press    | 2      | The master job: a late start, a hunter among forty, two formes.    |

### Ranks

Your rank follows the number of jobs you have delivered.

| Delivered | Rank            |
| --------- | --------------- |
| 0         | Printer's devil |
| 2         | Apprentice      |
| 4         | Improver        |
| 6         | Journeyman      |
| 9         | Compositor      |
| 12        | Master printer  |

### Proof marks

Each job, and each Daily Sheet, comes with three pencil ticks. A tick is met when the run does
what it asks. The kinds of mark are:

- Never teleport.
- Wreck a number of sorts on a single turn.
- Earn a wait bonus.
- Deliver within a number of turns.
- Reach a number of points.
- Never open the hint panel.
- Clear a number of formes.
- Never stand still.
- Wreck a number of sorts by walking them into pie.

A run that used Override meets no marks at all.

## Scoring

- Ten points for every sort wrecked.
- A wait bonus of one point for every sort wrecked while you waited. It is paid when the forme is
  clear.
- With `-a`, six hundred points when you clear the first forme.
- Forme N holds ten times N sorts, up to forty. The formes never end.

## Settings

| Setting                  | Options                                                             |
| ------------------------ | ------------------------------------------------------------------- |
| The shop                 | Follow the Hall, Night or Dawn                                       |
| View                     | Forme, classic screen or split (the forme needs WebGL)               |
| Pencil preview           | On or off: ghosts of the next turn                                  |
| Hatching                 | On or off: marks the squares a sort can reach                        |
| Inks                     | Standard, or colour-blind safe                                      |
| High contrast            | On or off                                                           |
| Motion                   | As the system or the Hall says, full, or reduced                    |
| Quality                  | Auto, high, low or lite (changing it reloads the page)              |
| Sound                    | On or off; quiet, and made on the spot                              |
| Your name                | Up to eight letters, shown on the score table                       |

The Hall's own settings for appearance, sound, motion and palette also apply.

## Hints and Override

The hint panel (`` ` ``) reads the sorts' certain future. It names the best next move and why,
shows the bait square the best plan walks to, and forecasts what a wait, a stay and a teleport would
do. Hints never change the game. A run where you opened the hint panel is marked, and the Daily
Sheet does not allow hints.

Override (`\`) is a set of cheats for exploring: a sort that would land on you can be made to stay
put, teleports can be kept safe, the sorts can be frozen, the next few turns can be shown in pencil,
and a forme can be skipped or set. Anything you change stamps the run CHEATED. A CHEATED run is kept out of the apprenticeship,
the Daily Sheet, the high scores and the replays, and it earns nothing from the Hall. It still
appears in the day book, so you can see that it happened.

## Packages

| Package              | How to earn it                                                 |
| -------------------- | -------------------------------------------------------------- |
| First forme          | Clear your first forme.                                        |
| Stet, stet, stet     | Wreck three or more sorts on the same turn.                    |
| Clean jump           | Teleport out of a square every robot could reach.              |
| Daily pull           | Finish a Daily Sheet.                                          |
| Starting late        | Claim the advance bonus on an advance game.                    |
| Patience of a compositor | Clear a forme entirely by waiting.                         |
| Past the brass band  | Clear a forme in Hunter-killer.                                |
| Past the sidestep    | Clear a forme in Coordinated.                                  |
| The whole case spills | Wreck eight or more sorts on the same turn.                   |
| Forty on the stone   | Clear a forme of forty sorts.                                  |
| Clean proof          | Clear six formes without a single teleport.                    |

## XP

Each finished run reports to the Hall. A delivered job earns 10 XP, a played-out Daily Sheet earns
8, and a free run earns 2 for each forme cleared, up to five formes. Each proof mark met adds 3 XP,
and a promotion adds 6. The Hall caps the XP a single session can earn. A CHEATED run earns nothing.

The weekly cron goals ask you to clear between 3 and 10 formes, and to wreck between 4 and 10 robots
in a single chain.

## Tips

- Read the pencil ghosts before every move. They show where each sort will step next.
- A sort that walks into a heap of pie is wrecked, so pie in a sort's path is a free wreck.
- Use `>` to stand still until a sort is next to you, rather than pressing `.` again and again.
- Put a count in front of a key: `5l` steps five squares to the right, and stops if it is blocked.
- The teleport lands anywhere, including next to a sort. The hint panel shows the chance.
- Press `s` to hear where the nearest sorts are.
- The classic screen shows the original's own screen, character for character, if you like the old look.
