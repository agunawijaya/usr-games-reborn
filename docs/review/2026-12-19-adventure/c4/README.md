# Underfold: checkpoint 4 (Phase C, the Hall and release)

Every frame is the game as played at 1920×1080: on the workbench (`dev/play.html`, which mounts
the game through a stand-in for the Hall) or, for `c4-hall-*`, inside the Hall itself. From
`games/adventure/`: `npx playwright test -c . --grep "@c4|@life|@attract|@hall"` (`@hall` needs the
Hall's dev server on port 5173).

## Owner item 26: the breath of life

| Frame | What it shows |
| --- | --- |
| `breath-of-life-light.webm` (39.5 s) | One room after another, each reached by a real move: the bird (flutters, hops, cocks its head, sings with its beak opening on each chirp), the dragon (its eye shut as you arrive, opening after the page settles; slow breaths lifting the wing; a thread of smoke on each breath out; the spade of its tail flicking), the troll (blinks, rocks from foot to foot, taps his fingers in his outstretched palm), the bear (snuffles the air, twitches one ear then the other), a dwarf in the Hall of Mists (blinks, eyes darting aside), the waterfall (the water slides down its strips) and the volcano (the lava's glow breathing). Drops gather and fall from dripstone tips throughout. |
| `life-*-light.webp` | One still per room. |

Every move is a part swinging on its pin and holding, never a stretch; each loop keeps its own
irregular timing, so nothing moves in step. Reduced motion stops all of it. Frame rate with it
running: 60 fps in every room in both looks (58 once, the bird chamber by night).

## Owner item 27: the pirate's snatch

| Before | After | What changed |
| --- | --- | --- |
| `before-27-pirate-snatch-light` | `after-27-pirate-reach-light`, `after-27-pirate-snatch-light` | One chest only: his, open on the floor beside him, with the nugget, diamonds and coins flying into it. The second chest in the air was the treasure chest lent to him as loot; he never takes his own chest now. |

## Phase C screens

| Frame | What it shows |
| --- | --- |
| `c4-title-light`, `-dark` | The game menu: the closed book, New journey, Slots, Settings, "← Back to the Hall". |
| `c4-onboarding-light`, `-dark` | The Storybook tour's first step over the opening page. |
| `c4-results-light`, `-dark` | The journey's last page: 80 of 350 with the original's rank line, four treasures home as die-cut tokens (the rest pencilled outlines), turns, lives, hints, lamp, the package earned (Home Delivery), then Play again (R), Game menu, Back to the Hall (H). |
| `c4-slots-light` | Storybook's three named save slots. |
| `c4-hall-play-light`, `-dark` | Underfold inside the Hall, with the Hall's pause button. |
| `c4-hall-pause-light`, `-dark` | The Hall's pause menu with the game's items: Resume, Map (M), Bag (B), Slots, Hint (H), How to play, Settings, Game menu, Back to the Hall. |
| `attract-*-light`, `-dark` | The attract book (silent, a short journey on its own: the building, the riffle of xyzzy, the first light, the bird) and the two posters (the dragon asleep on its rug). |
