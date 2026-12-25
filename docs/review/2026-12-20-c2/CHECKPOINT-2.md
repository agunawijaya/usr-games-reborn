# C2 owner checkpoint 2: look fixes

Everything here is small additions inside each game. Rules, text, layout and the existing look are
unchanged. Each frame is 1920×1080 inside the Hall. They were shot with software GL, which is why
Abyssal Worms shows its "No GPU found" notice; a real GPU doesn't show it.

## Light appearances (new), dark unchanged

Each game now follows the Hall's Day/Night live. Outside the Hall it stays on its night look, as
before. Every colour of a new look lives in one palette file per game.

| Game                         | The idea                                                                                                                                                                                                                                                | Light                                                                                        | Dark (unchanged)        | Before                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------- | ------------------------------ |
| Selene (`pom`)               | **The Moon by day**: the same lake, hills and Moon on a clear afternoon. The unlit limb melts into the blue sky, the lit side is chalk white, and the lake reflects the sky.                                                                            | `after-pom-light.webp`                                                                       | `after-pom-dark.webp`   | `before-pom-hall-light.webp`   |
| Abyssal Worms (`worms`)      | **Sunlit shallows**: a sandy lagoon floor under drifting caustic light. The eight species are drawn as dark, saturated bodies with highlights and soft shadows. The sighting ring is cream light with a dark outline. Classic mode becomes ink on sand. | `after-worms-light.webp`, `after-worms-light-logbook.webp`, `after-worms-light-classic.webp` | `after-worms-dark.webp` | `before-worms-hall-light.webp` |
| Rain on Still Water (`rain`) | **A grey afternoon**: an even overcast sky reflected on slate-green water. Each ripple is a dark line with a thin light rim, so it reads as relief rather than glow. The rain is soft grey and the banks are sage and stone.                            | `after-rain-light.webp`, `after-rain-light-ui.webp`                                          | `after-rain-dark.webp`  | `before-rain-hall-light.webp`  |

Every text colour in the new looks measures 4.5:1 or better against its worst-case background.
Each game's NOTES and ARCHITECTURE list the values.

## Sound for the three silent games (new)

All three use synthesised WebAudio with no samples and are quiet by default (a quarter of full
level at the Hall's default volume). They follow the Hall's volume and mute. The Hall's pause, the
game's own pause and a hidden tab all silence them, and nothing plays before the player's first key
or click. All cues are defined in each game's `app/src/sound.mjs`.

**Talon's Shadow, ten seconds of play.** A faint grass hiss swells slowly underneath. Each fruit
eaten gives a round wooden "tok", and the one that meets the goal adds a small higher ring. A low
airy whoosh grows as the bird takes aim, and a short falling whistle marks its dive. Slipping away
over an edge plays a light three-note rising pluck; being caught plays a soft muffled thud, never
frightening. A peck is a dry click, and shedding the tail (Space) is a quick paper rip.

**Broken Well, ten seconds of play.** Sliding a block gives tiny gravel ticks and turning it a short
stone scrape. Each block lands with a dull thunk, heavier on a hard drop. Cleared rows crumble in a
cascade of falling stones for about half a second, fuller for four rows. In a Flood shift each rise
of the rubble brings a distant low rumble. A finished shift rings a warm two-note struck-bar chime.

**Escape the Gallows, ten seconds of play.** In the pirate hold, each right letter is a soft wooden
knock that climbs a little as the word fills in. The other rooms have their own voice: a glass tink
in the lab, a clay tap in the tomb, a low bell in the crypt and a short blip on the bridge. A wrong
letter is a low muted note with a touch of the room's trap: water slosh, gas hiss, sand trickle, a
candle gutter, or one soft alarm beep. Solving the word runs the room's sound up four notes, and
losing the room is two slow, gentle falling notes.

## Also new, needed for the navigation standard (from §4, shown here because they're visible)

- Escape the Gallows now opens on a small start card, its game menu, from which Escape returns to
  the Hall. It has a pause card (Resume · Restart the room · Game menu) and an end card ordered
  Play again (R) · Game menu · Back to the Hall (H).
- Talon's Shadow has a pause card in a flight (Esc or P: Resume · Back to the desk).
- Broken Well shows touch controls on phones and other coarse pointers (Left, Right, Rotate, Soft,
  Drop, Pause), drawn in the port's own palette.

## Approved

The owner approved everything above on 2026-12-24. The browser suites that had not had a clean run
at this checkpoint were rerun afterwards; the results are in [`REPORT.md`](REPORT.md).
