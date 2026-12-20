# Deepwick: Phase B review images (checkpoint 2)

All frames are 1920 × 1080 from the real game in headless Windows Chrome on the laptop GPU, High
quality, through the workbench (`dev/game-host.ts`).

| Image | What it shows                                                                                                | How it was reached                                                                |
| ----- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| 01–08 | Each biome in Night and Day: old cellar (floor 2), boiler works (5), catacomb (8), deep hollows (11, a maze) | `depth=N`: walked down the real stairs, frame taken on arrival                    |
| 09    | The Journal's Bestiary, a thornback bear on the turntable                                                    | `journal=sample`: a fixture Journal, as after a dozen runs                        |
| 10    | A shop on floor 2, stock on shelves and floor                                                                | `goto=shop`: the hero stood inside the shop's door                                |
| 11    | A ghost on floor 4                                                                                           | `goto=ghost`: a ghost placed two steps away (bones are real in play; staged here) |
| 12    | The Amulet moment on floor 12                                                                                | `goto=amulet`: the hound and the Wizard removed as if beaten; the pick-up is real |
| extra | The new-run screen, the Tombstones page, the walk-through's first step                                       | as in play                                                                        |

The pet is missing from 01–08 because the workbench walks the hero down without them.
