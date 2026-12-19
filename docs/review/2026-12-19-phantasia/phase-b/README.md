# Ringward, checkpoint 2 (Phase B, the living realm)

Real game screens at 1920 × 1080 on High, light and dark, lossless WebP (VP8L). Each is staged by a
script and the painting's clock is held, so a re-run gives the same picture:
`e2e/review-rings.spec.ts` (the rings) and `e2e/review-phase-b.spec.ts` (the moments), from
`games/phantasia` with `../../node_modules/.bin/playwright test -c . e2e/review-rings.spec.ts e2e/review-phase-b.spec.ts`.

## The rings

Each ring as a hero first walks into one of its seeded scenes. The hero's level is raised for the
outer rings, so their own creatures stand in the scene. By night the hero carries a lit lantern at
the belt.

| Frame | What it shows |
| --- | --- |
| `ring-01-heartland` | Spring meadow, oaks, the country rolling away, a beetle at the edge of the frame |
| `ring-02-ember-wood` | Autumn wood, leaf litter, mist; by night, embers glowing in the litter |
| `ring-03-stonefold` | Highland fog, a stacked cairn, a lone wind-bent tree, the worn track |
| `ring-04-saltreach` | Marsh reeds, a glinting tidal channel, a spiny marsh creature in the reeds |
| `ring-05-frostwall` | A snow pass: spruce woods up both walls, timber way-poles with red rags, a frost horse |
| `ring-06-cinder-barrens` | Old lava with glowing seams, vents, basalt columns, burnt snags |
| `ring-07-last-mile` | Ash grass and standing stones; an aurora by night, a white mist wall by day |
| `ring-08-beyond` | Beyond the Mist, the Heartland's colours turned strange; a creature looms at the right |

## The moments

| Frame | What it shows |
| --- | --- |
| `09-rival-meeting` | Tobin, a dwarf rival, has walked over to the hero on the path; the meeting's five choices |
| `10-rival-panel` | The Rival panel after greeting three rivals; Fenna stands by the hero |
| `11-coronation` | The crown settled; three rivals kneel in the new pose, one walks away down the hill |
| `12-circle-of-sages` | New this round: the Circle's welcome, seven lights circling a dwarf who has just become a sage |
| `13-grail-dawn` | The Grail found: the dawn line runs out across every ring of the map |
| `14-settings` | Ringward's settings over the title: sound sliders, Gentle start, ruler word, reading options |

## Critique rounds (summary)

1. **First capture.**
   - The Circle's lights were flat bubble discs, and the camera stood behind the hero.
   - The meeting showed only the hero, half hidden by a tree crown.
   - The Rival panel listed rivals "here, now" with none in view.
   - The Frostwall was bare, and its banded poles read as placeholders.
   - The Cinder Barrens was thin.
   - At night the hero almost vanished in the Ember Wood and the Last Mile.
2. **Second round.**
   - The hero's belt lantern, built in Phase A but never lit in play, now lights at night.
   - The Frostwall got spruce woods on the pass walls, more boulders, and timber way-poles with a rag and a snow cap.
   - The Cinder Barrens got more columns, vents, snags and boulders.
   - The meeting now brings the rival over and frames the two side-on.
   - The Circle's camera comes round to the hero's face.
3. **Third round.**
   - The Circle's glow is now a soft sprite, so no rings show.
   - The capture script's own staging lost the gathered rivals; fixed.

Still open, for the architect:
- **Beyond the Mist:** a creature's head is cropped at the right in the seeded start scene.
- **Cinder Barrens:** still the plainest ring.
- **The Grail's dawn line** cuts through the ring names while it runs.

## Frame rates

Measured with `e2e/perf.spec.ts` on the owner's laptop (Windows, headless Chrome, 1920 × 1080,
clock running, hero walking). The figure is the median of eight one-second samples after six
seconds of warm-up. Every ring held **60 fps on Balanced and on High**, with no sample below 60.
This Chrome caps at 60, so these numbers show the target is met, not how much room is left.

| Ring | Balanced | High |
| --- | --- | --- |
| The Heartland | 60 | 60 |
| The Ember Wood | 60 | 60 |
| The Stonefold | 60 | 60 |
| The Saltreach | 60 | 60 |
| The Frostwall | 60 | 60 |
| The Cinder Barrens | 60 | 60 |
| The Last Mile | 60 | 60 |
| Beyond the Mist | 60 | 60 |
