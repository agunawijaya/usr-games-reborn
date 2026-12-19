# Ringward: Phase A hero frames, round 2 (checkpoint A1 again)

Round 2 answers the owner's A1 feedback (`prompts/23-phantasia-A1-feedback.md`). Round 1's images
are in `round-1/` for comparison. Every frame is a live scene from the game's code, posed on a held
clock by `dev/frames.html` and shot by `e2e/frames.spec.ts` at 1920 × 1080, saved as WebP at
quality 96 from a lossless capture. The Pause pill in the top right stands in for the Hall's own.

| Image  | What it shows                                                                           |
| ------ | --------------------------------------------------------------------------------------- |
| 01     | The Heartland: the hero at the carved waymarker, Maren on the ridge                     |
| 02     | The Ember Wood fight, over the hero's shoulder; the thornback faces the camera          |
| 03     | The coronation: the carved throne, the crown fitted to the head, kneeling rivals        |
| 04, 10 | The painted map, unchanged (approved)                                                   |
| 05, 06 | The six classes, front and back                                                         |
| 07     | Turntable sheet: the hero, the thornback (rebuilt), the beetle, the adder               |
| 08     | The hero close up, front and back                                                       |
| 09     | The fight at 1280 × 720                                                                 |
| 12     | **Face sheet**: all six classes, front (top) and three-quarter (bottom), light and dark |
| 13     | **200 % crop** of the hero's face and both hands, pixel for pixel (no smoothing)        |
| 14     | **Then and now**, one per redone frame: round 1 on the left, round 2 on the right       |
| 15     | **The blur, at 200 %**: the same patch of round 1 (left) and round 2 (right)            |

## Why the frames were soft, and what fixed it

1. **The landscape was painted at 60 % of the screen and stretched back up** (45 % on Balanced).
   It is now painted at full resolution on High (75 % on Balanced).
2. **The device pixel ratio was pinned to 1.** It is now honoured, up to 2 on High.
3. **The brush smeared edges as freely as flat ground.** The stroke filter now measures depth and
   contrast at each pixel, and the brush shrinks at silhouettes, at strong edges and near the
   camera. Grass, sky and distance keep the strokes.
4. **Figures were brushed with the land's brush.** They now get their own light stroke, which
   never samples across a figure's outline, so faces, hands and blades stay clean.
5. **Nothing sharpened the result.** A contrast-adaptive sharpening pass now runs last, before
   tone mapping.
6. **Review images were WebP at quality 86.** They are now quality 96, encoded from a lossless
   capture.

There is no depth of field and no bloom in the pipeline, and fog is thin near the camera.

## Frame rate on the laptop (Intel UHD Graphics, headless Windows Chrome, 1920 × 1080)

Median of eight one-second samples after six seconds of warm-up. Shadows are now redrawn every
other frame to pay for the sharper painting.

| Scene      | High, light | High, dark | Balanced, light | Balanced, dark |
| ---------- | ----------- | ---------- | --------------- | -------------- |
| Heartland  | 48          | 47         | 59              | 58             |
| Ember Wood | 42          | 41         | 52              | 51             |
| Coronation | 40          | 40         | 51              | 50             |

High at full resolution does not reach 60 on this GPU; round 1 did only because it painted at
60 %. Balanced is close. See the report for the choice this leaves the owner.
