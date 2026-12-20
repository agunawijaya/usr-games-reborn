# Pied Type — changes from the original

Original: `robots`, the BSD games program that puts you on a field of robots, by Ken Arnold, with the
automatic mode by Christos Zoulas. The BSD notice in the source is dated 1980 and 1993; the credits
are in `CREDITS.md`. Pied Type is the owner's earlier browser port of that game, adopted as the
collection's second interpretation of it and then gamified: the engine is kept exactly, and the
print shop, the career and the daily sheet are built around it.

## The soul we kept

A single field, a crowd of robots that step straight at you every turn, and a player who cannot
fight them. You survive by moving, by waiting for them to crash into each other and into the junk
they leave, and by a teleport that may land you right beside a sort. When a robot reaches you, the game ends and
the original's epitaph is printed where you stood.

## Changes

| Area         | Original                                                   | Pied Type                                                                                              | Why                                                                                                              |
| ------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Presentation | An 80 × 24 terminal screen                                 | A 3D forme: lead sorts with a red plus, a maple sort with a black at-sign, on a make-up sheet in a locked forme on a stone. The classic screen is still there as a view | A print shop is the setting; the terminal screen is kept for those who want it                                  |
| Ending       | The screen prints the epitaph where you fell               | A proof press rolls over the forme and prints your last position, with the epitaph, as a proof you can keep | The same ending, made physical                                                                                    |
| Controls     | The vi keys, counts, runs, `t`, `w`, `q` and Ctrl-L        | The same keys, unchanged. The arrows, the number pad, the pointer and four touch buttons also work. Shop keys (`?`, `` ` ``, `\`, `v`, `p`, `m`, `s`, `Esc`) are added only where the original would beep | Nothing the original taught is moved; newcomers can use the mouse                                                |
| Waiting      | `w` waits until the forme is clear or you die, with no stop | The default `w` stops just before a sort can reach you. The original `w` is in the Open press    | A single slip should not end a run on the default setting                                                         |
| Opponents    | One sort behaviour: the original's two lines of chase      | Three: Classic (the original), Coordinated and Hunter-killer                                           | Coordinated and Hunter-killer are not in the original. They give the apprenticeship and the daily sheets new puzzles |
| Scoring      | Ten points for each robot, a wait bonus and the `-a` bonus | The same values. The career, the daily sheet's marks, XP and packages are added beside the score and do not change it | Points stay as the original counts them                                                                           |
| Progression  | None: each forme is a fresh start                          | Twelve apprenticeship jobs in three shelves, ranks, a Daily Sheet, a Day book, a Specimen book of eighteen pages and Records | Gives a reason to come back and a way to read what happened                                                     |
| Assistance   | None                                                       | A hint panel that reads the sorts' certain future and never changes the game; Override, which stamps the run CHEATED | Players can learn the rules; a cheated run is kept apart from every record                                       |
| Appearance   | Plain characters                                           | Two lighting rigs on the same shop: night under a warm lamp, and dawn with the window light across the sheet. Colour-blind safe inks | Hard rule 10: a light and a dark appearance, both designed                                                       |
| Sound        | The terminal's beep for an unknown key                     | A synthesised room, with the sorts' ticks, the crashes and a room tone. Muted by default              | A print shop has a sound, and it stays quiet until the player wants it                                             |
| Quality      | None                                                       | Render tiers (auto, high, low and lite) for the WebGL forme; auto picks one                            | The forme is drawn in WebGL, so the page offers a way to lighten it                                              |

## Quirks and bugs in the original

| Quirk or bug of `robots`                                                                               | In Pied Type                                                                                                         |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| A counted run that is blocked keeps the loop going forever                                             | Fixed: the run ends as an uncounted one would, with the same stop square and turn count. The rest of the count is dropped |
| The border occupies row 0 and column 0, with the playable squares in rows 1 to 22 and columns 1 to 59 | Kept                                                                                                                 |
| The automatic bot reads the screen, so the four corner marks look like robots and it never steps beside a corner | Kept, and covered by the tests                                                                                 |
| The automatic bot's closest-robot search also scans dead robots, which look like robots on row 1       | Kept, and covered by the tests                                                                                       |
| The automatic bot's slope uses integer division                                                        | Kept, and covered by the tests                                                                                       |
| `q` asks Really quit? and a quit game is not scored                                                    | Kept: `q` asks first, and a quit game is not scored                                                                  |
| `Ctrl-L` redraws the screen                                                                            | Kept as a key. It does nothing here                                                                                  |
| The engine's default `w` is the risky one                                                              | Kept in the engine. The page starts its games with the safe `w`; the risky one is in the Open press                  |

## Derived logic or data

The engine in `app/src/engine/` is a function-by-function port of the original's C source, kept in
the C's order: the game loop, the level set-up, the turn loop, the moves, the robots' steps and the
random placement. Its header names the C files it follows. The automatic bot in `engine/auto.js` is
the original's `auto.c` ported as written. Both are derived from the BSD source, and the BSD notice
is listed in `CREDITS.md`.

The classic screen's legend (`Legend:`, `+:  robot`, `*:  junk heap`, `@:  you`) and the epitaph are
the original's own words, reproduced on purpose so the classic view stays the original's screen.
Everything else on screen, in the menus, the sheets, the hints and the proof is written for this game.

## Names

Our title is _Pied Type_. A forme is the locked type on the stone; a robot is a lead sort with a red
plus; the player is a maple sort; a heap of spilt type is pie; and the original's chase, which the
Open press calls Classic, is the first of the three sort behaviours. The word "robot" survives only where the original's own screen or the Hall's
package text uses it. The original's name appears in `CREDITS.md` and in the manifest's
`inspiredBy`, not in the title or the interface.
