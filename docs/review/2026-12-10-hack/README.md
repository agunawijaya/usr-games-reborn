# Deepwick: Phase C review images (checkpoint 3)

All frames come from the real game at 1920 × 1080 (one check at 1280 × 720), rendered in headless Windows
Chrome on the laptop GPU at High quality. Most were captured through the workbench (`dev/game-host.ts`),
and the pause menu inside a Hall started for the purpose.

## `phase-c-fixes/`: the owner's six must-fix items

| Image  | Fix                                                                                                                                                                                  | How it was reached                                            |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| 01, 02 | **Deep hollows as a natural cave** (Night, Day). The rock is one sculpted mesh per floor with no box silhouettes, plus wet stalagmites, crystals and fungus that light the passages. | `depth=11`, seven steps walked into the maze                  |
| 03     | **The underground stream** where it crosses two passages, with glowing drift on the current                                                                                          | `depth=11`, the hero at a crossing                            |
| 04     | **The sanctum**: a carved chamber on the engine's plan, lit by a captive star in turning rings, a beam, and runes on the frieze, pillars, parapet and floor                          | `goto=amulet` (the hound and the Wizard removed as if beaten) |
| 05     | **The Amulet lifted**: the runes go out in a wave from the middle and the star gutters                                                                                               | the real pick-up, 0.9 s later                                 |
| 06     | **Only the lantern is left**: the rings lie fallen round the Amulet's place                                                                                                          | 3 s later                                                     |
| 07     | **Catacomb**: no floating root sticks (the roots now trail down the walls), and a clean cut edge with no speckle                                                                     | `depth=8`, on arrival                                         |
| 08     | **Ghost**: no pale square under it                                                                                                                                                   | `goto=ghost`, a ghost placed beside the hero                  |
| 09     | **Shopkeeper** as a character (face, spectacles, beard, apron) beside a low counter with ledger, scales, coins, bell and the oil lamp that lights them                               | `goto=shop`                                                   |
| 10     | **Eyes in the dark**: the hero's face in three-quarter view, turned to a hound's eyes at the rim of the light                                                                        | `goto=eyes`, a hound placed awake up the screen               |

## `phase-c/`: Phase C screens

| Image | What it shows                                                                                                                                                                                   |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01    | The title, Night and Day                                                                                                                                                                        |
| 02    | The new-run screen, Night and Day                                                                                                                                                               |
| 03    | A Daily's results: the tombstone with the Hall's receipt line, and the share line with its own button. The navigation row keeps the standard order (Play again · Game menu · Back to the Hall). |
| 04    | The pause menu inside the Hall: Resume · Game settings · How to play · Settings · Game menu · Back to the Hall                                                                                  |
| 05    | The game menu inside the Hall                                                                                                                                                                   |
| 06    | The poster (key art for the Hall), Night and Day                                                                                                                                                |
| 07    | The attract demo at the moment the eyes open                                                                                                                                                    |
| 08    | The bag at 1280 × 720                                                                                                                                                                           |

The Daily frames come from a hero with 3 hp (`frail=1`) run by the autopilot until they die. The workbench's
stand-in Hall answers the result the way the Hall does (XP from the run's milestones, the packages
installed), so the receipt line shows.
