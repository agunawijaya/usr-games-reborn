# Ringward (prompt 23): architect review of checkpoint 2 (Phase B)

Reviewed 2026-12-19 from `docs/review/2026-12-19-phantasia/phase-b/` and `games/phantasia/docs/NOTES.md`
("Phase B: resumed and finished").

## Verdict

Approved, with step C0 below done first in Phase C. The living realm works: 98 creatures through the
kit, rivals who walk over and talk, the coronation, the Circle's seven lights, the Grail's dawn, Gentle
start, sound, 570 tests, 60 fps on every ring. The rival meeting frame is the best screen so far.

## Decisions on the open points

1. **Lightbearer at about 13 hours is accepted.** Median 13.4 h for the quarter of sagas that get there
   is a fair summit for a top title. Do not raise the Grail's reach. Update the prompt's target in
   NOTES to "12 to 16 hours, about a quarter of steady sagas" and keep `balance.test.ts` locking it.
2. Beyond the Mist cropped head, Cinder Barrens plain, dawn line over the names, kneeling dwarf: fix in
   C0 as below.

## C0: fix before Phase C proper

1. **The painting must hold in every ring.** The Heartland and Ember Wood read as painted; the
   Frostwall, Cinder Barrens and the coronation read as plain low-poly renders (hard facets, flat
   shading, stacked-disc spruces). Check that the brush pass runs with the same strength in every
   ring and scene, and give the outer rings painted detail of their own:
   - Frostwall: spruces with drooping, snow-laden boughs (not stacked discs), wind-carved drifts and
     sastrugi, blown snow, footprints behind the hero, a frozen stream.
   - Cinder Barrens: the lava cracks are a regular tiled grid; make them irregular, branching, brighter
     where fresh, with heat shimmer, drifting embers and ash fall, slag mounds, a glowing vent with
     smoke. It must stop being the plainest ring.
   - Stonefold and Saltreach: same check.
2. **Foreground spikes are back.** Near-black grass blades and dark star-shaped flowers fill the
   bottom of `09-rival-meeting` and `12-circle-of-sages`. Apply the B0 grass rules (colour variation,
   soft near the lens, never near-black) in every ring, the Ember Wood leaf-litter grass included.
3. **Coronation.**
   - The gold ring disc behind the crown reads as a sticker. Replace with a soft painted glow or rays.
   - The queen's face on the throne is the old doll face; use the round-3 face quality and a calm,
     proud expression, eyes on the kneelers.
   - The kneeler in the front centre shows a red-and-white cylinder (a bedroll?) filling the frame;
     hide packs and bedrolls when kneeling, and keep every kneeler's head in frame.
4. **Grail dawn map.** The dawn line is a flat orange ellipse that floats off the map and over the title
   card. Make it a band of light that runs across the map's surface ring by ring, lighting each ring's
   colour as it passes, and clipped to the map. Place each ring's name on its own ring (curved along it
   or at different angles), not stacked in one column.
5. **Beyond the Mist**: keep the creature fully in frame at the seeded start.
6. **Kneeling dwarf**: shorten the tunic's front or let it part over the raised knee.
7. **Hero from behind.** In most ring frames the hero walks away from the camera. On a ring's first
   entry, swing the camera to a three-quarter view of the hero's face before it settles behind.

Re-capture all phase-b frames, light and dark, lossless, to `docs/review/<date>-phantasia/phase-c0/`.
Then continue with Phase C of `prompts/23-phantasia.md` and STOP at checkpoint 3. Do not commit.
