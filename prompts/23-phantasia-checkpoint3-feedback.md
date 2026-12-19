# Ringward (prompt 23): architect review of checkpoint 3 (C0 + Phase C)

Reviewed 2026-12-19 from `docs/review/2026-12-19-phantasia/phase-c0/`, `phase-c/` and NOTES ("Phase C").

## Verdict

Not shipped yet: one focused polish round, C1, then ship. Everything Phase C asked for is built and
works: Daily Quest with five goals, twelve packages, XP, cron goals, Hall of Heroes, Bestiary, demo,
poster, manifest, pause in the real Hall, 668 unit + 9 browser tests, 60 fps. C0 fixed the dawn map
labels, the coronation halo, the kneelers, the foreground grass and the Cinder grid. The title screen
and the Ember Wood poster are the best images of the game.

What holds it back is the people up close. The owner's top concern since round 1 has been faces, and
the screens a player sees first (new hero) and remembers (coronation) still show toy-like figures.

## C1: fix, then ship

1. **New-hero close-up.** The fighter at 150 px shows a flat orange-brown face with painted-on eyes, a
   thin line mouth and a hard jaw block; hands are mitten blocks; the tunic is flat-shaded cylinders.
   It does not match the round-3 face sheet (`docs/review/2026-12-11-phantasia/round-3/`).
   - Put the round-3 head, shading and lids on every class here, with the brush pass on (this screen
     looks unpainted).
   - Skin: subsurface warmth, cheek colour, soft terminator; not one flat tone.
   - Hands: shaped fingers (at least thumb + two finger groups), relaxed curl.
   - Cloth: soft folds and normal shading, no faceted cylinders. Fix the floating gap between the
     hero's shoulders and cloak.
   - Pull the camera back to waist-up framing if needed so the detail level holds.
2. **Coronation.** The queen is still the old doll (flat colour, no neck, arms stuck out, mint-green
   throne base). Use the same hero as in play with the round-3 face, a seated pose with hands on the
   armrests, and a stone-coloured dais. The painting must be on in this scene.
3. **Painting everywhere.** Frostwall and Cinder Barrens still read as unpainted low-poly (sharp facets
   on spruces and rocks, hard black boulder silhouettes). Make the brush strength a per-scene check in
   the review script: every frame must pass the same edge/stroke metric as the Ember Wood, or the
   capture fails.
4. **Cinder Barrens** is still mostly empty brown. Add mid-ground interest: a lava channel with a
   crusted bank, a fallen basalt arch or ruined watchtower, distant smoking cone on the skyline, ash
   drifting. Heat shimmer optional.
5. **Map rim streaks.** The map's outer rim and the Beyond band show long vertical grey streaks
   (stretched faces on the plinth walls). Clean or hide them.
6. **Daily results text.** The goal says "within 8 days" but the share line says "not in 9 days" and
   days on the road is 9. Make the numbers agree (a failed run should read "not in 8 days"), and show
   the goal progress on the card ("Allies 1 of 4") so a loss teaches something.
7. **Night poster** is dark: lift it, as the open note says.
8. Small: the Grail's dawn band can run wider and softer (it reads as a thin yellow stroke).

Re-capture phase-c0 and phase-c frames to `docs/review/<date>-phantasia/c1/`, light and dark, plus a
face close-up sheet of all six classes as they look on the new-hero screen. Then STOP. Do not commit.

## Accepted as is

- `champion` quests at about 10 minutes (variety is good for a Daily).
- Coronation glow faint by day (the carved rays carry it).
- Headroom above 60 fps unmeasured.
