# Ringward (prompt 23): final step, ship (architect, 2026-12-19)

Checkpoint C1 is approved by the owner: ship now. Close-up character quality stays as it is (accepted).

## 1. One bug to fix: the seated queen/king

On the coronation (`docs/review/2026-12-19-phantasia/c1/11-coronation-*`) the ruler does not sit: the body
stands and sinks into the throne's seat block, so the legs are hidden and the cloak pools as a flat
red-green disc round the waist.

- Add or fix a real `sit` pose: hips on the seat surface, thighs level along the seat, knees bent about
  90°, shins down, feet flat on the dais in front of the throne, back against the backrest, forearms on
  the armrests, head level, eyes on the kneelers.
- Solve the hip height from the figure's own leg lengths so every class (dwarf to elf) sits on the seat,
  not in it. No mesh may intersect the throne.
- The cloak falls behind and over the seat edge; no flat disc.
- Check any other seated figure in the game (keepers, rivals at rest) uses the same pose.
- Re-capture `11-coronation` light and dark to `docs/review/<date>-phantasia/ship/`, plus a side view of
  the seated ruler for two classes (dwarf and elf).

## 2. Ship

- Run the full gate once: typecheck, ESLint, `vitest --project phantasia`, `e2e/play.spec.ts`, the
  repository guards for Ringward.
- Confirm the shared lines from Phase C are in and final: catalog reads `games/phantasia/manifest.json`,
  PROGRESS row says **shipped**, README regenerated, LICENSES present. Touch no other game's files.
- NOTES: add a short "Shipped" section (date, numbers, the accepted open items: close-up faces
  stylised, champion quests ~10 min, Lightbearer ~13 h, heat shimmer not done).
- Mark prompt 23 done in `prompts/README.md`.

STOP. Do not commit; the owner commits.
