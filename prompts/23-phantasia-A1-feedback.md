# Prompt 23 — Ringward: owner feedback at checkpoint A1 (2026-12-11)

> Paste-in for the running prompt 23 session. The owner did **not** approve checkpoint A1 yet. Fix
> everything below, redo hero frames 01, 02, 03, 05, 06, 07 and 08 in light and dark, compare them
> side by side with the current ones, critique at least 5 rounds, then stop again at checkpoint A1.
> Do not start the engine (Phase A step 2) before the owner approves. No commits, no pushes.

## Approved as is
The painted map (04, 10), the play HUD, the card bar, the turn-order strip and the battle-of-wits
panel (02), the carved waymarker, the branching trees, the six class silhouettes as shapes (05, 06),
and the lighting of the night coronation (03 dark).

## Must fix
1. **The whole frame looks soft and blurry (owner's own words).** Find out why and fix it:
   - Run the painterly pass at **full render resolution** on High (never a half-resolution buffer
     upscaled), and check the device pixel ratio is honoured.
   - The stroke filter must keep edges: silhouettes, faces, hands, weapon edges, carved detail and
     text on banners stay crisp, while flat areas (grass, sky, cloth folds) carry the brushwork. Use
     an edge-aware or depth/normal-aware stroke filter, smaller kernels near the camera, and a light
     sharpening pass after it.
   - Depth of field, bloom and fog must not smear the subject. Keep the hero and the foe in focus.
   - Export review frames losslessly (PNG) or at WebP quality 95+, so compression is not mistaken
     for blur. Add one 200% crop of the hero's face and hands to prove sharpness.
2. **Faces are still rough (owner's own words), and they are the weakest part.** Every class needs a
   sculpted face that reads at gameplay distance and holds up in a close-up: brow ridge, eye sockets
   with real eyes (iris, highlight, lids), nose, cheekbones, mouth with lips, jaw and ears; smooth
   topology with enough polygons and normals that no facets show; painted skin shading (warm
   cheeks and nose, cooler jaw), eyebrows and lashes as shapes. Give each class a distinct face shape
   and expression (the dwarf weathered, the elf fine-boned, the halfling round and cheerful, the
   mage calm, the fighter steady, the wildcard wry). Hair with real locks, braids or a beard, not a
   helmet-like cap. Add a **face close-up sheet** of all six classes, front and three-quarter.
3. **Characters read as plastic toys,** sitting on top of a painted world. Bring figures into the
   same painted look (a lighter stroke on figures is fine) with painted shading on cloth and skin, a
   soft rim light and colour that picks up the ring's palette.
4. **Bodies are blocky:** square torsos, tube limbs, no shoulders or waist, stiff mitten hands.
   Sculpt proportions per class (the dwarf broad and heavy, the elf long-limbed, the halfling short
   and round) with visible joints, hands with a thumb and fingers, and fabric that drapes over them.
5. **The fight camera shows hero and foe from behind,** so the foe's face, eyes and tusks are hidden.
   Frame fights in a three-quarter view where the foe faces the camera and the hero is seen over the
   shoulder.
6. **Coronation:** the throne is a plain rounded slab. Carve it (armrests with scrolls or beast heads,
   a high back with our own emblem in relief, worn edges, moss at the base). The crown is too large
   for the head. The kneeling rivals look stiff; give them weight and bowed heads.
7. **The boar** is a smooth bean with fur noise. Give it a ridge of bark plates, shoulder mass, a
   snout with a wet nose, and tusks that catch the light. The beetle and the adder can stay for now.

## Report at the stop
The cause of the blur and what fixed it, the face close-up sheet, before/after crops, and fps on
High and Balanced with the sharper pipeline.
