# Ringward (prompt 23): architect review of checkpoint 1 (vertical slice)

Reviewed 2026-12-11 from `docs/review/2026-12-11-phantasia/slice/` (7 frames light + dark, session
recording) and `games/phantasia/docs/NOTES.md` ("Ringward, prompt 23 Phase A steps 2 and 3").

## Verdict

The slice is approved as a base for Phase B. The engine work is strong: extracted data, one
`perform(state, action)` entry point, 300+ tests with determinism, replay hash, fuzz and the
forbidden-names guard. The fight HUD, the six cards, the battle-of-wits panel, the cart choice and
the Ember Wood mood are right. The corrections to the prompt's hooks (crown + trip to the throne
while the old ruler is away; no runtime ex-title; extra lives for Circle and Lightbearer) are
accepted: follow the code, and keep our renamed titles.

Phase B starts with step B0 below. B0 fixes what the slice frames show, re-captures the seven
frames, then Phase B continues without stopping. The architect checks B0 at checkpoint 2.

## B0: fix before building the living realm

1. **The map frame shows no map.** `06-map-journey` is the trading post again with the pause bar.
   Either the map did not open in the capture or it is broken. Fix it, and capture the painted map
   with a journey drawn (route, cloud-rise target, rings named, the hero's path so far).
2. **The tutorial is stuck.** "Press M to open the map" stays on screen across 04, 06 and 07, even
   on the death card. Each step must advance or fade, and no tutorial card may sit over the
   results card.
3. **The tutorial card covers the day clock.** In 02, 04, 06 and 07 the "Day N" chip is hidden
   behind the First steps card. Stack them, never overlap.
4. **Results card.** Hide the play HUD and the tutorial behind it (blur or dim the scene). Show the
   hero's painted portrait as agreed (Q9), not only the class badge. Keep the line "Fell to a ... in
   the Heartland" — good tone.
5. **Turn order strip.** "It acts next: You You You You You You" reads like a bug. Show the foe in
   the strip even when it acts later than the six shown, or show fewer slots with "then the
   Mirrorwarden".
6. **Experience numbers.** "+785" and "+1065 experience" at level 1–2 are noisy. Show progress to
   the next level (a bar and "+12 %" or "halfway to level 2") and keep raw numbers on the character
   sheet.
7. **"level 0"** on the HUD reads odd for a new hero. Show "Novice" (or level 1 from the start if
   the engine allows it without changing balance).
8. **Heartland looks thinner than the approved preview.** Bring back the painterly richness of
   `docs/review/2026-12-08-phantasia/`: rolling hills with depth, clumps of wild flowers, hedges,
   stone walls, a distant farmstead or two, birds. The foreground grass in 02, 04 and 07 is a row
   of near-black spikes; give it colour variation and painterly softness, and keep it from hiding
   the hero's feet.
9. **Trading post roof** reads as scattered noisy tiles. Make it a carved, readable shingle or
   thatch roof in the painted style. Give the keeper a visible face from the camera.
10. **Same faces in-game.** The fighter in `01-new-hero` looks flatter than the round-3 face sheet
    (`docs/review/2026-12-11-phantasia/round-3/`). The new-hero screen must use the same face
    quality, lids and skin shading as the approved sheet.
11. **First fights must not end a saga in the first ten minutes.** The slice hero died at level 1
    in the Heartland to a ghillie dhu after 3 of 4 wins. Keep the original's danger, but: the
    danger preview must name a creature that is too strong before the fight, Slip away must be a
    real escape in the first ring, and the Heartland's first day avoids creatures far above the
    hero. Tune by simulation (target: a new player's median first saga lasts at least 20 minutes).

Re-capture all seven slice frames, light and dark, to `docs/review/<date>-phantasia/slice-r2/`
with the same names, lossless webp, and record frame rates on Balanced and High.

## Carried from round 3 (unchanged)

- Kneeling poses at the coronation look stiff.
- The dwarf's eyes are too small under the helmet.

## Open items from the slice notes (Phase B, as planned)

- Build every creature through the kit; no borrowed bodies at checkpoint 2 (the Mirrorwarden may
  stay a mirrored copy of the hero, that suits it).
- Ring use in fights, cloak and teleport outside fights, the hermit's hut.
- Sound (prompt §6.6 proposal) and the day clock moving the sun.
- The rivals of the living realm, the real demo, and all packages earnable.
