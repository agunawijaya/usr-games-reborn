# Ringward, step C0: the checkpoint 2 fixes

Every phase-b frame again, at 1920 × 1080 on High, light and dark, lossless WebP. Same staging
scripts as phase-b (`e2e/review-rings.spec.ts`, `e2e/review-phase-b.spec.ts`), written here with
`REVIEW_OUT`. Compare file by file with `../phase-b/`.

| Asked (checkpoint 2) | Where to look |
| --- | --- |
| 1 The painting holds in every ring | `ring-05-frostwall` (spruces bough by bough, sastrugi, spindrift, timber way-poles), `ring-06-cinder-barrens` (a branching web of cracks, no grid; glowing by night; slag, smoke, embers), `ring-03-stonefold` (heather, lichen, tussocks), `ring-04-saltreach` (ripple marks, wet ground, pools) |
| 2 No foreground spikes | `09-rival-meeting`, `12-circle-of-sages`: the grass and flowers stay coloured from a low camera |
| 3 Coronation | `11-coronation`: a sunburst carved in the throne, the queen calm and looking at the kneelers, no packs on kneelers, every head in frame |
| 4 Grail dawn map | `13-grail-dawn`: the dawn runs on the map's surface, cut at the rim; each ring named on its own ring |
| 5 Beyond the Mist | `ring-08-beyond`: the creature whole in frame |
| 6 Kneeling dwarf | `11-coronation`: the tunic parts over the raised knee |
| 7 Hero from behind | every `ring-*`: a ring's first scene opens on the hero's face, three-quarter on, the land beyond |

Frame rates after C0 (`e2e/perf.spec.ts`, the owner's laptop, headless Chrome capped at 60):
every ring 60 fps on Balanced and on High, no sample below 60.
