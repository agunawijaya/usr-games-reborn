# Underfold: phase A1 hero frames (checkpoint 1)

Prompt 21, phase A1, 2026-12-11. Live scenes on the full game screen at 1920×1080, built by the
same code the game will use (`games/adventure/dev/atelier.html`), not mock-ups. Captured with
`npx playwright test -c . --grep @hero` from `games/adventure/`. The text page carries Crowther &
Woods' own words, taken from the extracted data; every heading and button is ours.

| Frame                                                    | What it shows                                                                                                                  | Proves           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| `01-end-of-road-light/dark`                              | Location 1: the well house, its door open, the stream out of the culvert and down the gully, the path                          | Fixes 1 and 2    |
| `02-well-house-door-light/dark`                          | Walking up to the door: flagstones, the spring in its stone ring, the shelf with the lamp, food and bottle, the keys on a nail | Fix 1            |
| `03-fissure-hall-of-mists-light/dark`                    | Location 17: the east bank of the fissure, vellum mist welling out of it, the hall going on in hazy rings                      | Fixes 4, 5 and 6 |
| `04-hall-of-the-mountain-king-light/dark`                | Location 19: the giant hall, passages off it, the snake across the way, one dwarf at a far doorway for scale                   | Fixes 3, 4 and 7 |
| `05-troll-bridge-light/dark`                             | Location 117: the ledge, the rickety bridge vanishing into the mist, the sign, the troll                                       | Fixes 4 and 6    |
| `06-puppet-line-up-light/dark`                           | The cast at true relative size: dwarf, pirate, bird, snake, dragon on its rug, troll, bear                                     | Puppets          |
| `07-fifteen-treasures-light/dark`                        | All fifteen treasures as paper cutouts, in the original's order on the page                                                    | Treasures        |
| `08-page-turn-into-the-cave-light/dark`                  | Going down through the grate: the leaf turning over onto the printed cave page                                                 | Fix 8            |
| `09-low-lamp-dark`                                       | The fissure on a weak battery: the beam narrows                                                                                | Lamp             |
| `10-no-webgl-card-light`                                 | What a browser without WebGL 2 shows instead of a blank page                                                                   | Fix 9            |
| `11-end-of-road-light-1280`, `12-troll-bridge-dark-1280` | The same screen at 1280×720                                                                                                    | Layout           |

Frame rates on the laptop GPU are in `games/adventure/docs/NOTES.md` (73 to 96 fps at 1920×1080,
headless Windows Chrome). The anchoring test checks 211 hung pieces in six rooms.
