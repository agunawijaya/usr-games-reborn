# Ringward (prompt 23): resume Phase B (architect note, 2026-12-19)

The Phase B session stopped on 2026-12-11 at about 20:30 UTC in the middle of a step: it was wiring
sound and rewriting the settings panel, and its last action failed with an I/O error on the E: drive.
Nothing under `games/phantasia/` has changed since. There is no checkpoint 2 yet.

## First

1. Check the working tree: typecheck, `npx vitest run --project phantasia`, and the game boots on
   port 5302. Repair the half-written sound and settings work before anything else.
2. Read `games/phantasia/docs/NOTES.md` from "Phase B step B0" to the end. B0 is done
   (`docs/review/2026-12-11-phantasia/slice-r2/`); the open realm, items, events and the balance
   simulation are done.

## Architect decisions on the open points

- **Gentle start:** yes. A "Gentle start" setting, on by default; turning it off gives the
  original's full danger from the first step.
- **Lightbearer is never reached.** Change two things, then re-run the long simulation:
  - A Farglass reading costs 100 mana, not 1000 (the hot-cold hunt should be played, not ground).
  - A rest while cloaked returns half the usual mana (upkeep still applies while walking).
  - Target: Lightbearer median 20 to 30 hours of steady play in the long sim. If still unreached,
    lower the Grail's farthest reach until it is met, and record the numbers in NOTES.
- Fewer early deaths at levels 6 to 12 in the Ember Wood are welcome if the danger preview keeps
  telling the truth; do not soften the original's rules beyond Gentle start.

## Then finish Phase B

Everything still open in Phase B of `prompts/23-phantasia.md` and the B0 feedback file, including:
every creature built through the kit (no borrowed bodies), sound (§6.6), the day clock moving the
sun, the rivals visible in the realm, the Ruler / Circle of Sages / Lightbearer scenes, the kneeling
poses and the dwarf's eyes from round 3.

STOP at checkpoint 2 with review frames, light and dark, lossless webp, in
`docs/review/<date>-phantasia/phase-b/`, a short README of what each frame shows, and fps on
Balanced and High. Do not commit.
