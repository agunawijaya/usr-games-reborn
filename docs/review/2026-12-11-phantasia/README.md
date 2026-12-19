# Ringward: Phase A hero frames, round 3 (checkpoint A1 again)

Round 3 follows the owner's corrected decision of 2026-12-11 (`prompts/23-phantasia-A1-round3.md`):
keep round 2's face style and give it a higher finish. The faces are still sculpted heads with
modelled eyes, brows, nose, lips, hair and beards, with the same looks per class. An earlier
"storybook" attempt was undone and is not shown. Round 2 is in `round-2/`, round 1 in `round-1/`.

Frames are live scenes from the game's code at 1920 × 1080 on High, so the look is judged at its
best. `01b` and `03b` show the same scenes on Balanced, the new default. Every image is saved at
WebP quality 94 or more from a lossless capture.

| Image  | What it shows                                                                            |
| ------ | ---------------------------------------------------------------------------------------- |
| 01     | The Heartland: the hero at the waymarker, Maren on the ridge                             |
| 01b    | The same on **Balanced**, the default quality                                            |
| 02     | The Ember Wood fight, over the hero's shoulder                                           |
| 03     | The coronation: the crowned hero smiles; the rivals kneel with lowered eyes              |
| 03b    | The coronation on Balanced                                                               |
| 04, 10 | The painted map (approved, unchanged)                                                    |
| 05, 06 | The six classes, front and back                                                          |
| 07     | Turntable sheet: the hero and three creatures                                            |
| 08     | The hero close up                                                                        |
| 09     | The fight at 1280 × 720                                                                  |
| 12     | **Face sheet**: the six classes, front (top) and three-quarter (bottom)                  |
| 13     | **Round 2's face sheet above round 3's**, light and dark                                 |
| 14     | Round 2 (left) and round 3 (right), one per redone frame                                 |
| 15     | **Two faces at 200 %**: the hero and the halfling at portrait distance                   |
| 16     | **Expressions**: resting, blink, hurt, win and kneel for the fighter, halfling and dwarf |

## What changed, point by point

1. **Smooth faces.** The skull is sampled most finely where the face is, about 17,000 vertices
   per head. Every swell and hollow is a smooth curve, and the nose is sculpted into the face
   rather than stuck on. Seams now share their normals; before, every head, neck and limb showed
   a crease down the front. The jaw and chin turn in a soft curve.
2. **Eyes.** The iris and pupil are drawn by a shader, so they stay round and crisp at any size.
   The catch-light is kept. A thin dark line runs along each upper lid, with a fold above it, and
   the socket under the brow sits in soft shadow. Both eyes look at the same point. Round 2's
   eyes each turned slightly outwards.
3. **Skin.** The cheeks, nose and ears are warmer and the jaw and temples cooler. Where light turns
   to shadow the skin glows warm, and the shadow side never goes grey. A soft rim light is kept.
4. **Hair and beards.** Locks lie in two overlapping layers, a broad dark layer under narrower
   ones, each lock with its own width, thickness and shade, some streaked by the sun. Curls are
   ringlets lying along the scalp. The beard is gathered into clumps that taper to points. A soft
   shadow runs along the hairline.
5. **Expressions.** Each class rests a little more as itself: the fighter's steady gaze, the mage's
   heavy-lidded half-smile, the elf's calm narrow eyes, the dwarf's heavy brow over eyes creased
   by a hidden grin, the halfling's open smile, the wildcard's crooked smile and cocked brow.
   Lids, brows and lips move. Figures blink to their own rhythm. A hurt figure squeezes its eyes
   and opens its mouth. A winner smiles with creased eyes. A kneeling figure lowers its eyes.
6. **Necks, collars and shoulders.**
   - The neck is a finer column in the jaw's shadow.
   - The cloak's collar stands close, runs along the slope of the shoulders and rounds over
     their caps, instead of the flat ring of round 2.
   - The hood roll and the robe collar are rounded, and colours blend instead of cutting.
   - Shoulder caps join the arms to the torso.
   - Cloth shows a fine weave up close.
7. **The same face at every distance.** The figures' brushwork used to smear a two-pixel eye
   away. Faces are now marked in the render and spared the brush, so the hero, rivals, kneeling
   figures and the line-up show these exact faces (see 05 and 03).

## Frame rate on the laptop (Intel UHD Graphics, headless Windows Chrome, 1920 × 1080)

| Scene      | Balanced (default), light | Balanced, dark | High, light | High, dark |
| ---------- | ------------------------- | -------------- | ----------- | ---------- |
| Heartland  | 59                        | 58             | 48          | 47         |
| Ember Wood | 50                        | 50             | 41          | 40         |
| Coronation | 48                        | 48             | 39          | 38         |

The finer faces cost 1–3 fps in the multi-figure scenes, compared with round 2's 59 / 52 / 51 on
Balanced.

## Checkpoint 1: the vertical slice (`slice/`)

Phase A steps 2 and 3 are in `slice/`. These are six moments of a real session (plus the results
card) in light and dark, and one recording of a session in the light look. The images were made by
`e2e/review.spec.ts` and the recording by `e2e/recording.spec.ts`. Both drive the real game with its
clock held, so each picture is a frame of play, not a staged scene.

| Image                      | What it shows                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| `01-new-hero`              | The class picker: the six classes in the clearing, the look, a name, the dice and three re-rolls   |
| `02-heartland-first-steps` | The first scene: the tutorial's coach, a path to the waymarker with its distance and danger        |
| `03-ember-wood-fight-wits` | A fight in the Ember Wood: the foe's panel, the turn-order strip, the cards, a battle of wits open |
| `04-trading-post`          | The trading post: the stall and its keeper, the price list, plain prices                           |
| `05-cart-choice`           | The overturned cart: help, take the goods, or walk on                                              |
| `06-map-journey`           | The map: walked rings in colour, a journey planned with its time and danger                        |
| `07-results`               | The end of a tale: the results card                                                                |
| `slice-session-light.webm` | 58 seconds of play in the light look                                                               |

The architect's review of this checkpoint is `prompts/23-phantasia-checkpoint1-feedback.md`; the frames
after its eleven fixes are in `slice-r2/` (below).

## Checkpoint 1 fixes, step B0 (`slice-r2/`)

The same seven moments, re-captured after the architect's eleven fixes, in light and dark. The capture
script now checks that the game shows what each frame is named for (the price list is open, the map
is open with a journey planned, the tale has ended) before it takes the picture. What changed, point
by point, is in `games/phantasia/docs/NOTES.md`, "Phase B step B0".

| Image                      | Look for                                                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01-new-hero`              | The chosen hero framed knees up, its face at the approved sheet's size, turned to the light                                                                                           |
| `02-heartland-first-steps` | The farmed country over the rise (fields, hedgerows, copses, a farmstead), walls and hedges at the meadow's edges, softer grass with flowers in clumps; the coach under the day clock |
| `03-ember-wood-fight-wits` | The turn strip ending on the foe by name, the coach clear of the foe panel                                                                                                            |
| `04-trading-post`          | The carved shingle roof, the keeper's face at the counter, the hero clear of the line between                                                                                         |
| `05-cart-choice`           | Unchanged choice; the coach has bowed out                                                                                                                                             |
| `06-map-journey`           | The way walked so far (dotted), the rings named on the map, the journey inked over the trees to a ring of cloud                                                                       |
| `07-results`               | The painted portrait, the play interface gone, the painting veiled behind the card                                                                                                    |

### Frame rate after B0 (Intel UHD Graphics, headless Windows Chrome, 1920 × 1080, the real game page)

Median of eight one-second samples; the Heartland while walking, the Ember Wood during a fight.

| Quality            | Heartland light | Heartland dark | Ember Wood fight light | Ember Wood fight dark |
| ------------------ | --------------- | -------------- | ---------------------- | --------------------- |
| Balanced (default) | 62              | 66             | 56                     | 56                    |
| High               | 45              | 48             | 42                     | 42                    |

The farmed country, walls, hedges and birds cost a few frames on High; Balanced, the default on
integrated graphics, holds 60 in the Heartland. High stays short of 60 on this laptop, as it did in
round 3.
