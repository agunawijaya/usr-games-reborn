# C2 collection audit — 2026-12-20

Every Hall entry (40 games: 15 hosted, 25 native) checked against the collection's standards before
any C2 change. The code audit was done game by game from the source, tests and docs. The runtime pass
used axe and a keyboard walk on every game's first screen inside the Hall, by day and by night (play
screens where a short start path exists), and fps at 1920×1080 on the laptop's Intel UHD through
headless Windows Chrome for the games with no recorded number.

Codes: **P** pass · **F** fail · **~** partial · **n.a.** does not apply · **RT** still needs a
browser check. Screenshots in this folder are only for failures and for §5 candidates.

## Before C2: the counts

Of 480 cells (40 games × 12 checks): **306 P, 99 partial, 27 F, 42 n.a., 6 RT.**

`pnpm check` at the start (before any change, 42 minutes on this checkout): lint ✗ (44 errors, all in
`games/robots-classic/scripts/*.mjs`: Node globals and `console`), typecheck ✗ (`games/sail/e2e/school/`,
4 errors), unit tests ✗ (the progression model test, the Mermaid test's 120 s hook timeout, and two
vitest worker start timeouts), words ✗ (two “you missed” in sail), hosted tests ✓, catalog ✓,
zero-raster ✓, network ✓, Mermaid ✓, provenance skipped (originals not mounted at the Windows path).

## After C2: the counts

Of the same 480 cells: **381 P, 39 partial, 12 F, 42 n.a., 6 RT.** Counted on 2026-12-24 by going
back to each cell that was not a pass and checking in the code whether the gap named in its note is
closed. The table and the notes below stay as they were before C2.

| Check           | Closed             | Still open                                                                                                                                           |
| --------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| nav             | 23                 | 4 partial: pom, worms and rain have no title screen by decision; snake-classic says “Expedition” where the standard says “Game menu”                 |
| looks           | 4                  | 9 F: sail, trek, hunt, robots, battlestar, atc-classic, wump-classic and hangman-classic have no light look, snake-classic no dark one               |
| keyboard        | 11                 | none                                                                                                                                                 |
| touch           | 0                  | 4 RT: robots-classic, adventure, hack, phantasia                                                                                                     |
| hall-settings   | 15                 | 3 partial: zoomies keeps drawing behind the pause sheet, signal keeps a few short timers running in a pause, snake-classic's motion outside the Hall |
| contrast        | 6 F became partial | 22 partial, 1 RT: the first screens were fixed; play and results screens were not all measured                                                       |
| fps             | 0                  | 3 F (robots, battlestar, worm-classic), 3 partial, 1 RT                                                                                              |
| poster-demo     | 3                  | none                                                                                                                                                 |
| manifest-guards | 8                  | 5 partial, all wording for the owner: sail, trek, battlestar, atc-classic, wump                                                                      |
| docs            | 0                  | 2 partial: hack and phantasia keep their screenshots in `docs/review/` instead of `docs/media/`                                                      |
| credits         | 11                 | none                                                                                                                                                 |

## The table

| id              | title               | kind   | nav | looks | keyboard | touch | hall-settings | contrast | fps | poster-demo | daily | manifest-guards | docs | credits |
| --------------- | ------------------- | ------ | --- | ----- | -------- | ----- | ------------- | -------- | --- | ----------- | ----- | --------------- | ---- | ------- |
| pom             | Selene              | hosted | ~   | F     | P        | n.a.  | ~             | P        | P   | P           | n.a.  | P               | P    | P       |
| worms           | Abyssal Worms       | hosted | ~   | F     | ~        | n.a.  | P             | P        | P   | P           | P     | P               | P    | P       |
| rain            | Rain on Still Water | hosted | ~   | F     | ~        | n.a.  | P             | P        | P   | P           | n.a.  | P               | P    | P       |
| sail            | Broadside           | hosted | ~   | F     | ~        | n.a.  | P             | ~        | P   | P           | P     | ~               | P    | ~       |
| trek            | Trek — Deep Space   | hosted | P   | F     | ~        | n.a.  | F             | P        | P   | P           | P     | ~               | P    | ~       |
| hunt            | Hunt — Ricochet     | hosted | P   | F     | P        | n.a.  | F             | P        | P   | P           | n.a.  | P               | P    | ~       |
| robots          | Robots              | hosted | P   | F     | P        | n.a.  | ~             | P        | F   | P           | P     | P               | P    | ~       |
| battlestar      | Pajamas to Paradise | hosted | ~   | F     | F        | n.a.  | P             | P        | F   | P           | n.a.  | ~               | P    | ~       |
| atc-classic     | Control Room 1986   | hosted | P   | F     | P        | n.a.  | P             | P        | ~   | P           | P     | ~               | P    | P       |
| wump-classic    | The Rune Gates      | hosted | P   | F     | F        | n.a.  | ~             | ~        | RT  | P           | P     | P               | P    | P       |
| worm-classic    | Orchard Crawl       | hosted | P   | P     | P        | n.a.  | P             | RT       | F   | P           | P     | P               | P    | P       |
| snake-classic   | Talon's Shadow      | hosted | ~   | F     | ~        | n.a.  | ~             | F        | ~   | P           | P     | P               | P    | P       |
| blocks-classic  | Broken Well         | hosted | ~   | P     | ~        | n.a.  | P             | P        | P   | P           | P     | P               | P    | ~       |
| hangman-classic | Escape the Gallows  | hosted | F   | F     | ~        | n.a.  | ~             | F        | P   | P           | n.a.  | P               | P    | P       |
| robots-classic  | Pied Type           | hosted | P   | P     | P        | RT    | P             | ~        | P   | P           | P     | P               | P    | ~       |
| lightkeeper     | Lightkeeper         | native | ~   | P     | P        | n.a.  | P             | P        | P   | P           | P     | P               | P    | P       |
| figurehead      | Figurehead          | native | ~   | ~     | P        | n.a.  | ~             | P        | P   | P           | P     | P               | P    | P       |
| zoomies         | Zoomies             | native | ~   | P     | P        | n.a.  | ~             | P        | P   | P           | P     | P               | P    | P       |
| atc             | Skyloom             | native | P   | P     | P        | n.a.  | ~             | P        | P   | P           | P     | P               | P    | P       |
| wump            | Hush the Wumpus     | native | P   | P     | P        | n.a.  | P             | P        | P   | P           | P     | ~               | P    | P       |
| worm            | Noodle Nine         | native | ~   | P     | P        | n.a.  | ~             | F        | P   | ~           | P     | P               | P    | P       |
| snake           | Full Pockets        | native | ~   | P     | P        | n.a.  | ~             | P        | P   | P           | P     | P               | P    | P       |
| blocks          | Sinkers             | native | ~   | P     | P        | n.a.  | ~             | F        | P   | ~           | P     | ~               | P    | P       |
| gomoku          | Fivefold            | native | ~   | P     | P        | n.a.  | ~             | ~        | P   | ~           | P     | ~               | P    | P       |
| dab             | Double Cross        | native | ~   | P     | P        | n.a.  | P             | ~        | P   | P           | P     | P               | P    | P       |
| backgammon      | Homeward            | native | ~   | P     | P        | n.a.  | P             | P        | P   | P           | P     | P               | P    | P       |
| monop           | Deeds & Dice        | native | ~   | P     | P        | n.a.  | P             | ~        | P   | P           | P     | P               | P    | P       |
| cribbage        | Fifteen-Two         | native | ~   | P     | P        | n.a.  | P             | ~        | P   | P           | P     | P               | P    | P       |
| canfield        | Thirteen Down       | native | ~   | P     | P        | n.a.  | P             | P        | P   | P           | P     | P               | P    | P       |
| fish            | Gone Fishing        | native | P   | P     | P        | n.a.  | P             | ~        | P   | P           | P     | P               | P    | P       |
| mille           | Detour              | native | ~   | P     | ~        | n.a.  | P             | ~        | P   | P           | P     | ~               | P    | P       |
| pig             | Oinkway             | native | P   | P     | P        | n.a.  | P             | ~        | P   | P           | P     | ~               | P    | ~       |
| letters         | Chain Letter        | native | ~   | P     | P        | n.a.  | ~             | F        | P   | P           | P     | P               | P    | P       |
| hangman         | Before the Tide     | native | ~   | P     | P        | n.a.  | P             | F        | P   | P           | P     | ~               | P    | P       |
| quiz            | Either Way          | native | P   | P     | P        | n.a.  | P             | ~        | P   | P           | P     | ~               | P    | P       |
| arithmetic      | Number Sprint       | native | P   | P     | ~        | n.a.  | P             | ~        | P   | P           | P     | P               | P    | P       |
| signal          | Dits & Daws         | native | ~   | P     | P        | n.a.  | ~             | ~        | P   | P           | P     | P               | P    | P       |
| adventure       | Underfold           | native | ~   | P     | P        | RT    | P             | ~        | P   | P           | n.a.  | P               | P    | ~       |
| hack            | Deepwick            | native | ~   | P     | P        | RT    | F             | ~        | ~   | P           | P     | ~               | ~    | ~       |
| phantasia       | Ringward            | native | ~   | P     | P        | RT    | ~             | ~        | P   | P           | P     | ~               | ~    | ~       |

Runtime notes behind the table:

- **Contrast (axe, wcag2aa):** failures on the first screen in six games: hangman-classic's eyebrow
  line 2.59:1 (title and play, both looks), blocks' primary button 3.76 and 3.14:1 (day), worm 3.64:1
  (day), letters 4.29:1 ×2 (day), hangman 4.21:1 (day), snake-classic 4.47:1 ×2. Pixel checks behind
  canvas text (indicative, software GL): hangman-classic HUD labels 2.61:1, trek's 10 px labels
  4.22–4.40:1. Other axe findings: `aria-label` on a plain element in fish (`.gf-pond`) and zoomies
  (`zm-pips`), two unfocusable scroll regions in trek's play screen. Results screens were not reached
  by the runner; play screens for 16 games only.
- **Keyboard:** every game reaches play by keyboard and none traps focus. Invisible focus stops:
  wump-classic 13, hangman-classic 1, every other game 0 on its first screen. Escape on the game's
  own first screen returns to the Hall everywhere except pom, worms, rain and hangman-classic, which
  open straight into play and never send the title signal.
- **Hall-wide:** after Underfold or Ringward has been opened once, the Hall's own focus rings (the
  strip, every Hall page) disappear: `games/adventure/src/ui/styles.css:459` and
  `games/phantasia/src/ui/styles.css:105` set a global `:focus-visible` outline from a `--focus`
  variable that exists only inside those games' roots, and their CSS stays loaded after leaving.
  See `fail-hall-focus-ring-missing.webp`.
- **fps at 1920×1080** (this setup tops out near 56.5 fps, so 56 means “kept up”):

| game                    | moment measured                                                    | median fps | p5 fps   | worst frame (ms) | mean fps | frames over 20 ms |
| ----------------------- | ------------------------------------------------------------------ | ---------- | -------- | ---------------- | -------- | ----------------- |
| figurehead              | daily figurehead, make-sail panel open                             | 56.2       | 54.6     | 89.1             | 56.1     | 0.2%              |
| blocks-classic          | Canyon Cut shift, pieces falling                                   | 56.2       | 54.6     | 18.7             | 56.6     | 0%                |
| hangman-classic         | first room, three wrong guesses in (trap under way)                | 56.5       | 54.6     | 18.8             | 56.5     | 0%                |
| atc-classic             | open shift, Killer sector, 3 planes on the radar (see note 1)      | 56.5       | 54.6     | 18.8             | 56.4     | 0%                |
| rain                    | default scene, 6 s in                                              | 56.2       | 54.6     | 18.9             | 56.2     | 0%                |
| rain                    | signature scene (key 2), 6 s in                                    | 56.5       | 54.9     | 18.7             | 56.6     | 0%                |
| hunt                    | arena after `autostart=1&seed=1985`, bots in play                  | 55.9       | 54.6     | 21.3             | 56.2     | 0.2%              |
| robots                  | exhibition match, robots beamed down                               | 55.9       | **28.2** | 36.6             | **51.5** | **9.3%**          |
| robots (repeat run)     | same                                                               | 55.9       | 28.3     | 36.3             | 51.4     | 9.5%              |
| battlestar              | room 68 (signature scene), seed 7                                  | 55.9       | **28.2** | **160.5**        | **50.0** | **11%**           |
| battlestar (repeat run) | same                                                               | 55.9       | 28.2     | 141.6            | 50.6     | 10.1%             |
| trek                    | viewscreen with the sector scan, seed 428                          | 56.2       | 54.6     | 18.7             | 56.3     | 0%                |
| signal                  | Signal Room, first message open                                    | 56.5       | 54.6     | 18.8             | 56.4     | 0%                |
| quiz                    | Classic round, question being typed                                | 56.5       | 54.9     | 18.9             | 56.6     | 0%                |
| pig                     | Decode drill, letters hopping                                      | 56.5       | 54.6     | 18.9             | 56.7     | 0%                |
| hack (Medium quality)   | first floor, walking every 450 ms, hero, dog and lantern on screen | 56.5       | 54.6     | 268              | 55.1     | 0.2%              |
| worm-classic (extra)    | game menu card over the live orchard canvas                        | **18.8**   | **18.1** | 72               | **19.1** | 100%              |

## Problems, ranked

### What a 16-year-old notices first

1. **Games that ignore the Hall's Day/Night.** Twelve games have one look only. Dark only: pom,
   worms, rain, sail, trek, hunt, robots, battlestar, atc-classic, wump-classic, hangman-classic.
   Light only: snake-classic. In Day the Hall frames a black game, in Night snake-classic is a bright
   card (`before-*.png/webp`). None of them has an owner decision recorded; KNOWN-ISSUES lists them as
   gaps.
2. **Three silent games:** Talon's Shadow (#50), Broken Well (#53), Escape the Gallows (#56). The
   strip's Mute does nothing there.
3. **Escape lies on sub-pages.** In 13 native games (lightkeeper, figurehead, zoomies, snake, dab,
   canfield, mille, letters, hangman, monop's results, backgammon from a radio or switch, and the
   game-drawn results cards of several more), Escape on Records, Help, Settings, set-up or results
   opens the Hall's pause sheet, whose Game menu then asks “Leave this round? Your progress in it
   will be lost” when nothing is in progress. The Hall's window listener runs before the games' own
   Escape handlers. atc, wump, worm, blocks, gomoku, cribbage, fish, pig and quiz work around it with
   capture listeners.
4. **No way to pause or leave mid-play** in snake-classic (#50) and hangman-classic (no game menu,
   no pause, one “Next/Try again” overlay); hunt keeps playing behind the Hall's “Leave this
   round?” question and can hit the player out (#34).
5. **Progress lost with no question** in 15 games: lightkeeper “End this watch”, zoomies restart and
   house map, worm/blocks/dab/gomoku restart items, gomoku leaving a League match, backgammon and
   cribbage new match over a saved one, canfield new deal (Bank charges too), monop New game and
   Restart from the pause menu, hack Go down, phantasia New saga, adventure New journey, signal Back
   to the desk, battlestar `quit` (clears the autosave), sail `Q`/`quit`. Sail's **Q** key outside the
   command line reloads the page and loses a School lesson outright.
6. **Slow frames:** Orchard Crawl's menu runs at 19 fps on the laptop GPU (every frame over 20 ms;
   WSL Chromium hangs on it). Robots and Pajamas to Paradise drop to 28 fps on 10 % of frames;
   battlestar also hitches 140–160 ms.

### Accessibility

7. **The Hall loses its focus rings** after Underfold or Ringward (above). One fix, Hall-wide.
8. **Battlestar's keyboard trap** (#25, #41): Tab is word completion, so the strip is unreachable in
   play; `#cmd` has no focus ring; the end dialog has no Game menu, Back to the Hall or R/H.
9. **Invisible focus stops:** wump-classic's closed dialogs (#39, 13 stops), trek's closed side
   panels (including the Override's full-repair button), hangman-classic's overlay button, rain's and
   worms' controls that fade out while focused, hand buttons behind mille's score sheet, the board
   behind zoomies' intro card.
10. **Contrast failures** in hangman-classic (2.59:1), blocks (3.14:1), worm (3.64:1), hangman,
    letters and snake-classic (4.2–4.5:1). No axe run covers any hosted game's own screens, and most
    native games have none on play or results.
11. **The Hall's reduced motion and sound don't reach everything:** trek (#45: motion, pause, volume,
    mute), wump-classic (#33, no motion path), hack (its own AudioContext, Hall volume and mute
    ignored), CSS animations keyed to the system setting only in worm, snake, blocks, gomoku and atc
    (#37 for the hosted ones), robots' first opening (#36), demos that read motion once (worm, blocks,
    gomoku, atc, wump). Paused-but-running: figurehead's wind loop, letters' board loop never
    restarts after a hidden-tab resume, gomoku's replay, lightkeeper's end timers, pom's timelapse
    (#43), phantasia's title music in a hidden tab.
12. **hangman-classic reads Ctrl+C, Ctrl+F and other shortcuts as guesses** and can spend a miss.

### The rest

13. **Tooling is red before C2** (see the counts above), plus #30 (Hall dev watches manifests), #44
    (atc build warning, still in `app.ts:4` and `:574`), #12 (rain's skipped capture test), #66
    (sail School e2e outside the normal run).
14. **The progression model has drifted** on 15 rows: #51, #54, #57–#65, plus three that nobody
    recorded: pig (cards 2–5 vs words 2–10), hack (15–60 vs 25–60) and phantasia (no daily vs a
    daily).
15. **Credits gaps:** three.js (and robots' React Three Fiber, drei, postprocessing) for hunt,
    robots, battlestar; Rajdhani and JetBrains Mono (blocks-classic) and IBM Plex Mono
    (robots-classic) missing from CREDITS and `LICENSES/FONTS.md`; no CREDITS “Native games” row for
    Underfold, Deepwick and Ringward; pig's SCOWL × ENABLE vocabulary unnamed.
16. **Safe-zone coverage:** the Hall's safe-zone spec covers 8 of 25 native games, and its wump
    allowance matches any `span` or `strong` under the toasts, not just the two cards of #49.
17. **Wording for the owner:** wump's man page and title credit name “Hunt the Wumpus”
    (`manifest.json:29`, `menus.ts:167`) with no recorded exception; atc-classic credits “Claude
    Opus” in player-facing text (recorded decision); sail's tagline still names Avalon Hill (temporary
    exception, its KNOWN-ISSUES line reference has drifted to `deck.js:73`).
18. **Smaller:** unscoped CSS in adventure (`.screen h1/h2/p`) and arithmetic (bare `kbd`), test hooks
    in shipped bundles (snake `window.__fp`, dab `window.__dx`), dab's results put Next before Play
    again, wump's Next after Back to the Hall, atc's end timer never cleared on destroy, emoji share
    lines read aloud (robots, worm's colour squares ignore the colour-blind setting).

## Proposed plan (for the owner at checkpoint 1)

**§4, fix now (glue, kit, Hall, tooling; no rules, AI, balance, story or art changes):**
the prompt's table (#51/#54/#57–#65 by a generated model, #45 and trek's share of #6/#13/#23, #17,
#24, #18, #34, #36, #37, #43, #25, #41, #19, #33, #39, #42, #49, #30, #44, #12, #66, #52), and from
this audit: the Hall focus-ring leak; a kit-level Escape contract so sub-pages go back instead of
opening the pause sheet (one Hall change plus a line per game); confirms before every
progress-losing action listed in item 5 (sail's Q guarded); invisible focus stops; the contrast
failures (colour nudges inside each game's own palette, shown before/after in the report); hack on
the Hall's volume and mute; CSS reduced motion keyed to the Hall's attribute; the paused-but-running
loops; hangman-classic's modifier keys, title signal and a minimal pause card; a pause card for
snake-classic; #40; the red checks; the credits rows; the safe-zone spec extended to every native
game; pnpm's `supportedArchitectures` so a WSL install no longer drops the Windows binaries (and
vice versa).

**§5, look fixes shown before they ship:** sound for snake-classic, blocks-classic and
hangman-classic; real light appearances for pom, worms and rain.

**Left open unless the owner moves them:** the other nine single-look games (sail, trek, hunt,
robots, battlestar, atc-classic, wump-classic, hangman-classic light, snake-classic dark); frame
time in worm-classic, robots and battlestar (an investigation, likely art-side); upstream wording
#7, #15, #16, #21, #26, #31 and battlestar's content; #32 (rules); #55 (owner); the wording items in 17.

## Per-game notes

#### pom — Selene

- **nav ~**: no `setTitleScreen` call anywhere in `games/pom/app/src`, so Escape does not return to the Hall. The decision is logged (`games/pom/docs/NOTES.md`: "No title-screen signal; Selene has no title screen"). The strip carries Game menu and Back to the Hall; e2e `pom.spec.ts:158-186` checks Back, Game menu (asks first) and browser Back. No results screen, so the R/H order is n.a.
- **looks F**: single look, night only (`styles.css:4-9`, `color-scheme: dark` at 336). The KNOWN-ISSUES gap row says "by design of the scene", which is not an owner decision. There is a high-contrast toggle (H), but it is not a light look.
- **keyboard P**: full path (`app.js:437-457`: arrows, Shift for days, PageUp/Down, Space, N, C, H, ?). The time slider is a `role=slider` with `tabindex=0`. `:focus-visible` at `styles.css:134`, and a gold 3 px ring in high contrast at 580. Hidden dialogs use `[hidden]{display:none}` (`styles.css:397`, `504`), so there are no invisible stops. The help dialog is `aria-modal` but does not trap Tab, so there is a way out. Covered by e2e `pom.spec.ts:122`.
- **touch n.a.**: no touch claim in the manifest or the Hall docs. The upstream `app/README.md:47-50` shows a 390 px phone layout, `styles.css:589` has `max-width: 760px`; not claimed in ABOUT or HOW-TO-PLAY.
- **hall-settings ~**: reduced motion follows the Hall live (`hall.js:20-26` -> `app.js:517 setReducedMotion`; e2e `pom.spec.ts:91-120`). Silent, so there is no sound handling. No `onPause` or `pauseWhenHidden`, and the Hall's "Leave this round?" question does not stop it (KI #43). The rAF loop stops in a hidden tab natively, but the timelapse runs on the wall clock and jumps to its end on return (`hall.js:55-58` only withholds the package).
- **contrast RT**: no axe. Token check on a solid backdrop: `--muted #8e99ae` on `#05070d` is 7.0:1. Real text sits over a live shader sky and glass panels (`--glass rgba(9,12,21,.52)`), so it needs a check in the browser.
- **fps P**: `NOTES.md` Performance: about 6 ms a frame at 1440x900 and 8.5 ms at 2560x1440 on an RTX 4060 laptop (upstream). That is under 16.6 ms, so 1920x1080 is implied but not measured. Startup shader compile takes several seconds on Windows (a veil covers it); a CPU renderer gets the lite profile (5 fps before it was added, `app/docs/diff-log.md:162`).
- **poster-demo P**: `posterFromCanvas` once the sky has settled (`hall.js:111-119`, called from `app.js:609-611`). Build-time poster via `pnpm build`. The demo is n.a. for a hosted game.
- **daily n.a.**: `daily: false`.
- **manifest-guards P**: emblem, `inspiredBy.originalTitle`, `uiTitle: "pom"`, `sessionMinutes [1,5]`, `status: shipped` and six packages are all present. No trademark words. Page title "Selene — A Living Moon · BSD pom(6)" (`index.html:5`) is not a trademark.
- **docs P**: all five (ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES) plus `adr/`. Screenshots in `docs/media` include a 1920 Hall light and dark pair.
- **credits P**: CREDITS row 76 (`pom.c`, BSD-3-Clause-UCB, plus the IAU/USGS gazetteer). Fonts (Cormorant, Inter, JetBrains Mono) are in CREDITS "Fonts" and `LICENSES/FONTS.md`.

**Known issues**

- #7 open, by design: the answer text is the original's wording (`app/src/engine/pom.js`, derived under BSD-3-Clause, notice kept). Still shown.
- #37 open (minor): the system's `prefers-reduced-motion` (`styles.css:583`) still calms CSS when the Hall says full motion.
- #43 open (minor): animates behind the Hall's question, and the timelapse jumps in a hidden tab. Still shown (no onPause in `hall.js`).
- Missing appearances: light.

**New findings**

- A first compile takes several seconds with the "Accreting the Moon..." veil (`NOTES.md` Performance). A teenager would see a blank night for a moment on first open. Runtime check on this machine.
- No Escape-to-Hall because there is no title signal. Players who learned Escape from the other games get nothing (a toy, decision logged).

**Fix scope**: light look is `look`. Escape-to-Hall is `glue` (one `setTitleScreen(true)` call) but contradicts a logged decision. Pause and hidden-tab timelapse is `glue` (`onPause`/`pauseWhenHidden` in `hall.js`, freeze the wall clock).

---

#### worms — Abyssal Worms

- **nav ~**: no `setTitleScreen`; Escape closes the settings panel or logbook (`app.js:276-282`), and nothing else, so it never returns to the Hall (NOTES decision: "no title screen; the strip carries the ways out"). The strip covers it. Fine for a toy, but Escape is silent. No results screen. R restarts the abyss with no confirm (a screensaver, no progress lost).
- **looks F**: single deep-sea look (`styles.css:4-16`, no light tokens). Recorded as a gap in KNOWN-ISSUES, not an owner decision.
- **keyboard ~**: full path (`app.js:272-293`: S, C, V, B, L, J, F, M, R, Space; divider has arrow keys at 242). Rings: `:focus-visible` (`styles.css:183`) and the divider's grip (99-100). Hidden panels use `[hidden]` rules (218, 239). Gap: the controls fade after the idle timeout (`app.js:343`, `styles.css:117 body.idle .ui {opacity:0; pointer-events:none}`) while they stay in the Tab order, and only an open panel or logbook prevents it. A control with focus can vanish after a pause, until the next keypress wakes it. Entry and exit are covered by e2e `worms.spec.ts:208`.
- **touch n.a.**: no claim.
- **hall-settings P**: `hall.js:20-27` wires `onSound`, `onReducedMotion`, `onPause`, `onResume` and `pauseWhenHidden: true`. `isHeldStill()` gates the frame loop (`app.js:327`), the audio context is suspended and resumed (`hall.js:80-92`), and `data-reduced-motion` has a CSS twin (`styles.css:357`). e2e: sound (90-155), motion (157-179), hidden tab (181-206).
- **contrast RT**: no axe. `--muted #6d8f89` on `#030c10` is 5.6:1 on a solid backdrop. The panel is glass over a shader, so it is unconfirmed over the real scene.
- **fps P**: `NOTES.md` Performance (upstream, RTX 4060 laptop, `-n 20 -l 64 -t -f`): 60 fps at 1440x900 and at 2560x1440, about 9-13 ms render. `app/docs/architecture.md:100`: 9.4 ms at 1440x900, 9.8 ms at 2560x1440. Measured before the logbook; the marks canvas was not re-measured.
- **poster-demo P**: poster after 5 s (`hall.js:156-165`, called at `app.js:369`).
- **daily P**: Daily Dive seeded from a local date key (`log/dive.js:10-45`); `DAILY_EPOCH` is a copy of the kit's `2026-09-01`, so the number matches the Hall. The share line is link-free (`dive.js:58-61`). It goes through `navigator.clipboard` (`logbook.js:312-320`); the bridge has no share API. Reported with `daily: true` (`hall.js:125-136`). The unit tests are in `app/tests/log.test.js`.
- **manifest-guards P**: complete (10 packages, `daily: true`, emblem, `uiTitle`). No trademark words.
- **docs P**: all five plus `adr/`; media is 1280 only (no 1920 or light/dark, which is expected for a single look).
- **credits P**: CREDITS row 78 (`worms.c`, BSD-3-Clause-UCB; glibc `random()` reproduced). Fonts (Inter, JetBrains Mono) listed.

**Known issues**

- #21 open, by design: the original's usage and error messages (`app/src/engine/args.js:10,61,77`). Still shown.
- #37 open (minor): `styles.css:353` system reduced motion.
- #13 and #23 fixed for worms, confirmed in `hall.js`.
- Missing appearances: light.

**New findings**

- The idle fade hides a keyboard-focused control (see keyboard).
- The Daily Dive epoch constant is duplicated in `dive.js:10`, and the same constant exists in sail and trek. That is a drift risk, since games cannot import the kit (rule 13).
- Worms keeps the original's cell grid restart on window resize (`app.js:314-321`), which wipes the Daily Dive abyss mid-dive if the window changes. Check in the browser (RT).

**Fix scope**: light look is `look`. Idle fade with focus is `glue` (CSS and a `:focus-within` check). Escape-to-Hall is `glue` but contradicts a logged decision.

---

#### rain — Rain on Still Water

- **nav ~**: no `setTitleScreen`; Escape only closes the help (`controls.js:106`), so it does not return to the Hall (NOTES decision "no title screen"). The strip covers it. No results screen.
- **looks F**: single night pond (`style.css:2-13`, `color-scheme: dark`). A gap in KNOWN-ISSUES, not an owner decision.
- **keyboard ~**: full path (`controls.js:88-111`: arrows, 0-3, C, S, M, F, Q, H, ?). H hides the controls and a "Show controls" button stays (`index.html:33`, `style.css:101-120`, KI #22 fixed). `:focus-visible` at `style.css:153`. Gap: the same idle fade as worms (`style.css:94`, `controls.js:26`), exempting only the open help and the slider, so a focused button can fade out while it holds focus. The help is `aria-modal="false"` with no trap. The e2e covers H and Show controls (`rain.spec.ts:240-290`) and the keyboard path (215).
- **touch n.a.**: no claim in the Hall docs. Upstream `app/README.md:41,144` mentions a phone layout.
- **hall-settings P**: `hall.js:20-27` has `onSound`, `onReducedMotion`, `onPause`, `onResume` and `pauseWhenHidden`. `isHeldStill()` gates the loop (`main.js:149`), audio is suspended (`hall.js:84-98`), and there is a CSS twin (`style.css:314`). e2e covers sound, motion, hidden tab and "an intensity the player picked stays" (`rain.spec.ts:78-213`).
- **contrast RT**: no axe. `--ink-dim #8e96a6` on `#020306` is 6.9:1 on solid. The glass controls over the pond are unconfirmed.
- **fps ~**: `NOTES.md` Performance: 60 fps on the GPU at 1600x900 (RTX 4060, cold cache), also at `-d 1`; about 25 fps on the CPU (Lite). 1920x1080 is not measured.
- **poster-demo P**: poster after 5 s (`hall.js:140-148`, called at `main.js:181`).
- **daily n.a.**: `daily: false`.
- **manifest-guards P**: complete (6 packages, `uiTitle: "rain"`). No trademark words.
- **docs P**: all five plus `adr/` (5 ADRs); media 1280 only.
- **credits P**: CREDITS row 79 (`rain.c`, BSD-3-Clause-UCB). It uses system fonts only, so no font credit is needed.

**Known issues**

- #12 open: one upstream test is skipped because the original-binary captures were not adopted (`app/tests/engine.test.js:28-34`; `tests/fixtures/` does not exist). Still shown.
- #21 open, by design: the two original error messages.
- #37 open (minor): `style.css:310`.
- #40 open: `hear-the-pond` is earned only by the player's own sound button (`hall.js:67-69,127`), while the Hall starts the pond audible. Still shown.
- #22 fixed, confirmed (`index.html:33`, `style.css:101-120`).
- Missing appearances: light.

**New findings**

- Idle fade with a focused control (see keyboard).
- The `hear-the-pond` mismatch (#40): a player who hears the pond on arrival cannot earn the package without turning sound off and on again.

**Fix scope**: light look is `look`. #40 is `glue` (count the Hall's unmuted start, or surface a clear message). Idle fade is `glue`. #12 is data (needs the captures, outside this repo).

---

#### sail — Broadside

- **nav ~**: `hall.js:53-77` sends `title-screen` while the game menu's first page is open and no help is open, and the help marks Escape as used (`hall.js:70-76`). The strip covers Game menu and Back to the Hall. The report order is the way on (Share or Next), then Fight it again/Try again (R), Game menu (M), Back to the Hall (H), then Look around (L) (`career/report.js:36-51`). That is the standard order with an extra "Look around" last and "Fight it again" where the standard says "Play again". Typing `Q`/`quit` ends the battle with no confirm (`engine/commands.js:127`, `main.js:308-309`); there is no in-play Esc pause.
- **looks F**: single look (parchment panels over a sea whose time of day follows the scenario). KNOWN-ISSUES "Missing appearances" lists "light and dark appearances". There is no owner decision.
- **keyboard ~**: e2e covers out to the strip and back, into a battle, and home (`sail.spec.ts:237`). Escape on the first page goes to the Hall (51-75). `:focus-visible` at `index.html:28,127,131,347,375-376`. Overlays are `display:none` unless `.open` (`index.html:120-121`), so there are no invisible stops. Gaps: Tab from the page lands on five top-bar buttons (Chart, Quality, Sound, Aid, ?) before the game menu (`index.html:388-392`, KI #42, now five with Aid). The overlays are `aria-modal` with no trap, so there is a way out. See the Q key finding below.
- **touch n.a.**: no claim.
- **hall-settings P**: `hall.js:19-26,213-276`: `onSound` (`soundLevel` with `MASTER_LEVEL`), `onReducedMotion` (camera and `data-reduced-motion`), `onPause`/`onResume`/`pauseWhenHidden`. `hallPaused()` gates the frame loop (`main.js:1113`) and the audio context is suspended. The battle clock leaves out the pause (`hall.js:84-96`). e2e `sail.spec.ts:115-235`.
- **contrast RT**: no axe. The panels are dark ink (`--ink #2b2117`) on parchment, so they are likely fine, but the gauge, HUD and menu over 3D are unconfirmed.
- **fps P**: `NOTES.md` Performance: RTX 4060 laptop 60 fps (vsync) High and Low at 1600x900 in Algeciras (10 ships); Intel UHD 56 fps High and 60 Low (`app/docs/architecture.md:229-230`). With the cap lifted, 107 fps at 1920x1080 and 258 fps at 1280x720 close-up with the crew (`NOTES.md:140-141`). The software-rendered Low path is 67-68 fps.
- **poster-demo P**: poster 7 s into the first battle (`hall.js:200-210`, called at `main.js:1145`). Before that the Hall shows its own key art or the build-time poster.
- **daily P**: Daily Engagement number from a local date key (`career/daily.js:9-46`), `DAILY_EPOCH` copy of the kit's. Share line: "Broadside · Daily Engagement #N · stars · rating", never with a link (`daily.js:121-128`). Reported with `daily: plan.mode === 'daily'` (`hall.js:178`). The share button is Copy share line (S).
- **manifest-guards ~**: the manifest is complete (19 packages, `cronGoals`, `daily: true`, `uiTitle: "sail"`; the packages carry no `xp`, consistent with the other trek/sail rows). Trademark words are on screen and still open exceptions ("owner, no modification prompt planned"): `src/career/deck.js:73` (the game menu's tagline names Avalon Hill and Wooden Ships and Iron Men), `src/ui/menu.js:63` ("Star Trek"), `src/engine/data.js:402-443` and `constants.js:33` (Star Trek, Federation, Klingon, Orion scenario and ship names). The line for `deck.js` is listed as 70 in KNOWN-ISSUES and is now 73, so the table has drifted. Hornblower, Lydia and Natividad are fictional names from C. S. Forester's novels, also listed. "Make it so" is a catchphrase, listed.
- **docs P**: all five plus `adr/` (5). `HOW-TO-PLAY.md` is long (404 lines).
- **credits ~**: CREDITS row 80 (`globals.c`, `extern.h`, `assorted.c`, BSD-3-Clause-UCB). No font credit is needed (it ships no fonts). The CREDITS Trademarks table has no row for Avalon Hill, Wooden Ships and Iron Men or the Forester names, which appear in the on-screen copy.

**Known issues**

- #18 open: no way to a new battle after "Look around" except the Hall's Game menu (the report offers Game menu first, `report.js:48-50`, so a menu route exists). Q outside the command line reloads the page (`main.js:773`, `697-703`). Sound defaults on standalone (`main.js:711`, `broadside.muted` defaults to `0`); in the Hall the Hall's level wins. Quit is the typed command only (`commands.js:127`).
- #24 open, largely addressed for sail: the report follows the results order (see nav); the row can be narrowed.
- #42 open (minor): five stops before the menu now.
- #66 open: the School suite runs on its own server (`e2e/school/local.config.ts`), not in the Hall.
- #37 open (minor): `index.html:305,318`.
- Trademark rows (see manifest-guards). Missing appearances: light and dark.

**New findings** (ranked by what a teenager would notice first)

1. Pressing Q (the usual quit key) when focus is not in the command line reloads the game: `main.js:773` calls `btnQuality.click()`, which does `location.href = ...` (`main.js:697-703`). `save()` returns early for School lessons and the Practice range (`main.js:830-833`), so a lesson or range session is lost without a confirm. It also flashes the page. Needs a browser check (RT) but the code path is clear.
2. The title screen of the game menu names Avalon Hill's trademark (`deck.js:73`), which hard rule 3 forbids in the UI. It is a recorded temporary exception with no removal date.
3. Typed `Q`/`quit` gives up the command at once, with no "are you sure" (hard rule 12, confirm before losing progress), though it is a typed word.
4. Duplicate `DAILY_EPOCH` constants (see worms).

**Fix scope**: Q reload is `glue` (guard the key, or confirm, in `main.js`; it is the game's own handler, not rules or art). Quit confirm is `glue`. Trademark copy is wording (`deck.js` tagline), not rules, so likely `glue`, but it is an owner decision. Light and dark looks are `look`. Tab order is `glue`.

---

#### trek — Trek — Deep Space

- **nav P**: `hall.js:28-40` sends `title-screen` only on the menu page of the deck; e2e `trek.spec.ts:20-43` checks Escape on its pages. Results: Share/Next, then Fly it again (R), Game menu (M), Back to the Hall (H) (`career/report.js:74-90`). Abandoning a mission asks first (`trek.spec.ts:44`), and the report says ABANDONED. Escape on the report goes to the menu (`main.js:404`). The labels say "Fly it again" for "Play again", the same minor wording as sail.
- **looks F**: single deep-space look. KNOWN-ISSUES lists the light look as missing. There is no owner decision.
- **keyboard ~**: typed commands, `?`, `\`, `!`, V work (`main.js:473-518`). `:focus-visible` at `index.html:389-393` covers the deck, report and bezel buttons. Gaps: (a) the document-level `keydown` handler (`main.js:700`) swallows Enter and Space in play, so a Tab-focused bezel button (Sound, Quality, Override, Ref, Help, view toggles) cannot be activated from the keyboard (`main.js:498` runs `submitCommand()` for Enter and `preventDefault`s; Space is appended to the command buffer). Sound and Quality have no key at all. (b) Closed side panels (`#ref-panel`, `#cheat-panel`, `#override-panel`) hide with `opacity:0; pointer-events:none` only (`index.html:399`), so their close buttons and the Override "FULL REPAIR / RESUPPLY" actions stay as invisible Tab stops during play. In the title they are `visibility:hidden` (line 43). (c) The help overlay has no `role` or `aria-modal`, and focus is not moved into it.
- **touch n.a.**: no claim.
- **hall-settings F**: `hall.js:10` is `connectToHall({ id: 'trek' })` with no `onSound`, `onReducedMotion`, `onPause` or `pauseWhenHidden` (KI #45). Reduced motion reads only the system at start (`render/core.js:79`, `renderer.js:23,53`; the `reduced=1` URL param at `main.js:109`). Sound starts muted (`audio.js:23`) but the Hall's mute and volume do not reach it once the player turns it on (`main.js:723`). The `strip` Mute does nothing here. There is no pause on the Hall's question or a hidden tab. The renderer has `setReducedMotion` and the audio has `setMuted`, so the hooks exist.
- **contrast RT**: no axe. Token check on a solid backdrop: `--text-dim #7a8ba8` and `--cyan-dim #4a8db5` are about 5.3-5.6:1 on the dark panel. HUD text over the live scene is unconfirmed.
- **fps ~**: `NOTES.md` Performance (upstream, RTX 4060 laptop at 1600x900): idle 60 fps, 61 in a phaser volley, 57 in an explosion on High (Low: 60, 61, 58). 1920x1080 is not measured and the explosion dips under 60. The first frame takes 3.4-3.7 s on High while shaders compile. The Lite profile (no GPU) runs 12 fps idle and 18-19 in combat.
- **poster-demo P**: poster 6 s into the first mission (`hall.js:140-148`, called at `main.js:782`, falling back to the 2D canvas).
- **daily P**: Daily Patrol number from a local date key (`career/daily.js:9-27`), the epoch copied from the kit. The share line is "Trek — Deep Space · Daily Patrol #N · ...", never with a link (`daily.js:102-108`). Reported with `daily: mission.mode === 'daily'` (`hall.js:122`).
- **manifest-guards ~**: complete (17 packages, `cronGoals`, `daily: true`, `originalTitle: "Star Trek"` is allowed there). On screen, "Klingon", "Enterprise", "Federation" and "Romulan" appear throughout (`src/engine.js`, `galaxy.js`, `render/tactical.js`, `index.html`), recorded in KNOWN-ISSUES as "kept: owner, 2026-10-02" (a recorded owner exception, not temporary). Rule 3 still reads "never in UI"; the owner's decision overrides it. The title "Trek — Deep Space" uses "Trek", which is not the trademark itself.
- **docs P**: all five plus `adr/`.
- **credits ~**: CREDITS row 81 says "Nothing copied". The CREDITS Trademarks table (`CREDITS.md:133`) still says our entry is `trek — "Deep-space command"`, which is stale (the title is "Trek — Deep Space"). It has no rows for Klingon, Enterprise, Federation or Romulan, which appear on screen by owner decision. Fonts (Orbitron, Share Tech Mono) are credited.

**Known issues**

- #45 open: Trek's share of #6, #13 and #23 (the Hall's reduced motion, pause, sound and mute). Still shown (`hall.js:10`).
- #17 partly fixed: `:focus-visible` is there; ARIA is still missing (`index.html` has one `aria-` line, the `#game-over` dialog at 799; the HUD, deck and help overlay have no roles).
- #24: the report follows the results order (fixed since 2026-10-02, confirmed).
- Trademark rows kept by the owner.
- Missing appearances: light.

**New findings** (ranked by what a teenager would notice first)

1. In play the keyboard swallows Enter and Space for the command line, so Tab-focused bezel buttons (Sound, Quality, Override) cannot be activated, and Sound has no shortcut (`main.js:498,500-512`). Needs a browser check to confirm Space and Enter never reach the button (RT), but the handler's `preventDefault` makes it near-certain.
2. Invisible Tab stops in the closed side panels, including a "full repair" cheat action (`index.html:399`).
3. The Hall's Mute and volume do not work in this game (hall-settings F). The strip's Mute is silent in effect, which a player would notice in the sound-on state.
4. `e2e/trek.spec.ts` has three tests only; there is no in-Hall test of sound, motion, pause or keyboard-in-play for trek (the Hall's shared `hosted-games.spec.ts` covers strip placement and keyboard in/out).

**Fix scope**: hall-settings is `glue` (wire `onSound` to `audio.setMuted`/level, `onReducedMotion` to `view.setReducedMotion`, and `pauseWhenHidden` plus a held-still flag in `main.js`; the hooks exist, no rules or art touched). Keyboard (swallowed Enter/Space and invisible stops) is `glue` (let the handler ignore keys from buttons; `visibility:hidden` or `inert` on closed panels). ARIA is `glue`. Light look is `look`. Credits are docs.

#### hunt — Hunt — Ricochet

- **nav: P.** `hall.js:42-44` `setTitleScreen`, driven by `main.js:838` (`name === 'menu'`). Escape on the menu goes through `goToHall` (`main.js:374`), because hunt's own key handling eats Escape. Pause menu order is Resume, Restart match, How to play, Settings, Game menu, Back to the Hall (`index.html:250-255`). Results: Play again (R), Next match (N), Game menu (Esc), Back to the Hall (H) (`desk/desk.js:178-181`, keys at 230-232). That is the standard order apart from Next match slotted in. Leaving a live match confirms (`main.js:360`, `desk.confirmLeave`). Minor: there is no visible in-play pause button, only the Esc hint in the help text (`index.html:271`), and the strip covers Game menu / Back to the Hall.
- **looks: F.** Single look, neon on black (ARCHITECTURE.md:170, 223 "ignores the Hall's appearance messages"); KNOWN-ISSUES "Missing appearances" lists it, no owner decision recorded.
- **keyboard: P.** `:focus-visible` rings at `index.html:138` and `desk/desk.css:41`. Overlays are `display:none` when off (`index.html:124-125`), so there are no invisible stops. Tab is the scoreboard only in live play (`input.js:49-52`), and Esc pauses and frees Tab. `e2e/hunt.spec.ts:330-432` tests start, pause and exit by keyboard alone, including Tab to the strip. KI #14 and #35 are fixed in code.
- **touch: n.a.** No touch claim in the manifest or docs.
- **hall-settings: F.** Sound follows the Hall (`hall.js:23`, `183-195`, e2e 239-300). Reduced motion reaches the renderer (`hall.js:24`, `208-212`, e2e 304-327). **No `onPause`, `onResume` or `pauseWhenHidden`** (`hall.js:20-25`, no `visibilitychange` anywhere in `app/src` outside vendor). The match keeps running behind the Hall's "Leave this round?" question, and the arena hum keeps playing in a hidden tab. That is KI #34, still open.
- **contrast: RT.** No axe or contrast test for hunt (grep of docs, e2e and app tests finds none).
- **fps: ~.** NOTES.md:151-152: 59.9 fps, 16.7 ms p95 frame on High and Low at 1600x900 (RTX 4060 laptop, 8 bots, upstream). Not at 1920x1080 and not through the Hall. The quality ladder drops a level after 3 s under 38 fps (`main.js:807-812`).
- **poster-demo: P.** `hall.js:156-164` `posterWanted`/`offerPoster` calls `posterFromCanvas` 8 s after load, once its bots have spread out. The build-time poster is the fallback.
- **daily: n.a.** `daily: false`.
- **manifest-guards: P.** Emblem, `originalTitle: "hunt"`, `uiTitle`, `sessionMinutes [5,15]`, `status: shipped`, 15 packages, 2 cron goals, hosted-static build. No trademark words. The violent wording is KI #15 (open, owner).
- **docs: P.** ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL and NOTES are all present, plus 7 ADRs. Media is 1280 only (3 files), with no 1920 or light/dark sets (AGENTS §14).
- **credits: ~.** `CREDITS.md:82` row with `LICENSES/BSD-UCSF-hunt.txt`, and `CREDITS.md:33`. Chakra Petch and JetBrains Mono are in `LICENSES/FONTS.md`. Vendored three.js (`app/src/vendor/THREE-LICENSE`) has no CREDITS.md row; its MIT credit appears only in the robots-classic row.

**Known issues**

- #14 Tab blocked: fixed in code (`input.js:49-52`).
- #15 violent wording: still shown (`engine/hunt.js:1154-1157` "Killed", "Stabbed to death", "Shot to death"; `index.html:268` "Kill the others before they kill you"). Open (owner).
- #34 Hall pause not honoured: **still open**, no pause hook in `hall.js`.
- #35 setup scroll and Tab: fixed 2026-10-02.
- #6 and #23 (motion and sound): fixed.

**New findings** (ranked)

1. During the Hall's "Leave this round?" question a live match continues and the player can be hit out (hall.js has no `onPause`). Same as #34, and the one most visible to a player.
2. A hidden tab keeps the arena hum playing, because the audio is never suspended (`hall.js`, no `visibilitychange`).
3. No visible in-play pause button; Esc is the only route and it is documented only in the help sheet (`index.html:271`).
4. No contrast verification at all for the desk or HUD text (RT).

**Fix scope**

- hall-settings F: `glue`. The pause hook can set `clock.paused`, suspend `audio.ctx` and call the game's existing `setPaused` (`main.js:701`). It needs a small export or a `window.__hunt` handle.
- looks F: `look` (a light design is new art).
- credits ~: `glue` (a CREDITS row).

---

#### robots — Robots

- **nav: P.** `Game.tsx:370` sends `setTitleScreen(screen === 'menu')`. Escape on sub-screens steps back (`Game.tsx:373-383`). The help panel takes Escape in the capture phase (`HelpPanel.tsx:6-15`). The report order is Next match, Play again (R), Game menu, Back to the Hall (H), then Share (`MatchCards.tsx:135-139`), with R/H keys at `91-94`. Turn-based, so there is no pause menu; Blitz pauses through the Hall (`hall.ts:49-55`). Leaving mid-match is confirmed by the Hall strip (`e2e/robots.spec.ts:106`). KI #24 lists robots as following the order.
- **looks: F.** One night stadium look (ARCHITECTURE.md:114, 152 "ignores appearance messages"). It is in the KNOWN-ISSUES table, with no owner decision.
- **keyboard: P.** `modes.css:5` `.rr-root button:focus-visible` (3 px ring). `autoFocus` lands on the primary action on each card. `e2e/robots.spec.ts:281-318` covers keyboard alone: start, out to the strip, back, and leave. No hidden dialogs (React conditional rendering).
- **touch: n.a.**
- **hall-settings: ~.** Sound P (`hall.ts:62-69`, DESIGNED_LEVEL scaled). Pause P (`hall.ts:37-55`: `pauseWhenHidden`, `onPause` suspends the audio context and stops the Blitz clock; e2e 255). Motion is live via `quality.reducedMotion` plus a `data-reduced-motion` attribute (`hall.ts:72-75`). The first opening still ignores a Hall setting that differs from the system's: KI #36, shown by `Game.tsx:338` and `353` reading `quality.reducedMotion` before the hello.
- **contrast: RT.** No axe or contrast test.
- **fps: ~.** NOTES.md:134: 60 fps idle and 54 fps average while teleporting every 0.4 s, 40 robots, at 1600x900 (RTX 4060, upstream). Software renderer about 8 fps.
- **poster-demo: P.** `hall.ts:187-192` `posterFromCanvas` through `addAfterEffect`, 6.5 s after load, in the same task as the draw.
- **daily: P.** `daily: true`, the Showdown number comes from its own copy of the kit's epoch (`modes/daily.ts:1-26`, `plans.ts:112` "Showdown #n"). The share text is a plain 3-line block with no link (`Game.tsx:261-268`), copied through `navigator.clipboard` (`MatchCards.tsx:101-108`); the bridge has no share call. The `daily` flag goes on the result only for the day's official run (`hall.ts:178`).
- **manifest-guards: P.** All fields present. 12 packages, 3 cron goals, hosted-vite. No trademark words.
- **docs: P.** All five docs plus ADRs; media includes 1920 light and dark in-the-Hall shots.
- **credits: ~.** `CREDITS.md:34, 77` with `BSD-3-Clause-UCB`. Orbitron and Rajdhani are in FONTS.md. three.js, react-three-fiber, drei and postprocessing (all MIT, `app/package.json`) have no CREDITS row.

**Known issues**

- #8 upstream "AARRrrgghhhh"/boos: fixed (no match in `app/src`).
- #9 Vite 8 warnings: fixed (C1).
- #24 end screen order: robots follows it (`MatchCards.tsx:135-139`).
- #36 first opening ignores the Hall's motion: **still open** (`Game.tsx:338, 353`).
- #37 system reduce with Hall full: open, minor (`remaster.css:70`, `modes.css:130` read the system).

**New findings**

1. The share text is emoji-heavy (`Game.tsx:266-267`, stadium and fire glyphs). That reads fine and has no link, so it is not a breach, but screen readers will announce the glyph names.
2. `HelpPanel.tsx` uses inline styles for its buttons (`primaryButtonStyle`). The global focus ring should still apply, but confirm it at runtime (RT).

**Fix scope**

- looks F: `look`.
- hall-settings ~ (#36): `glue` (read the Hall value before the mount effects, or re-run the star hold on hello).
- credits ~: `glue`.

---

#### battlestar — Pajamas to Paradise

- **nav: ~.** The title dialog is the game menu: `hall.js:40-56` reports `title-screen` from the dialog's `open` attribute and takes Escape for the Hall. During play there is no visible pause button or pause menu; the tools bar `New` opens the title (`app/index.html:40-51`). **The end dialog offers "Hall of fame" · "Play again"** (`index.html:232`), with no Game menu or Back to the Hall and no R/H keys; closing it any way opens the title (`ui/app.js:259-266`). The typed `quit` ends the game at once and clears the autosave without asking (KI #25, `app.js:236-238`).
- **looks: F.** One dark look, plus a High contrast setting (`index.html:158`). ARCHITECTURE.md:125, 194 "ignores appearance messages".
- **keyboard: F.** `:focus-visible` is global (`styles.css:36`). In play the command line owns Tab and Shift+Tab for word completion (`ui/console.js:42-44`), so a keyboard player cannot reach the strip without ending the game (KI #25 and #41). The e2e acknowledges this (`e2e/battlestar.spec.ts:230-237`, the way out is typing `quit`). `#cmd` has `outline: 0` with no replacement (`styles.css:128`), so there is only a caret. When the end dialog opens, focus sits on the scrolling text and Enter does nothing (KI #41).
- **touch: n.a.**
- **hall-settings: P.** `hall.js:16-24` wires `onSound`, `onReducedMotion`, `pauseWhenHidden` and `onPause/onResume`. It holds the stage loop, the dogfight clocks and autopilot, and the audio (`222-247`). The game's time excludes the pause (`74-78`). e2e `battlestar.spec.ts:44-205` covers mute, volume, motion, hidden-tab hold and the dogfight clock. Fragile: the pause reaches into game internals (`stage._raf`, `flight.timer`), per KI #41.
- **contrast: RT.** No axe or contrast test. A High contrast option exists (`index.html:158`).
- **fps: ~.** NOTES.md:114-116: 60 fps in every biome on the GPU at 1440x900 (upstream, `scripts/perf.mjs`); 15-49 fps CPU-only, where the Low tier is auto-chosen.
- **poster-demo: P.** `hall.js:134-143` `afterStageFrame` posts a frame 8 s into the first game. Before a game is started the build-time poster is the fallback.
- **daily: n.a.** `daily: false`.
- **manifest-guards: ~.** Manifest fields are complete (12 packages, 1 cron goal, emblem, `uiTitle`). The title "Pajamas to Paradise" is clean. On-screen "BATTLESTAR" brand (`index.html:35`) and character and brand names (e.g. `index.html:200` "Darth Vader") are listed as temporary exceptions (KNOWN-ISSUES trademark table, `index.html` 6/35/125/200/201). Content is not all-ages by owner exception (KI #16).
- **docs: P.** All five docs plus 13 ADRs; media 1280 only.
- **credits: ~.** `CREDITS.md:35, 83` with `BSD-3-Clause-UCB`. Cormorant Garamond, Rajdhani and IBM Plex Mono are in FONTS.md. Vendored three.js (`app/src/vendor/THREE-LICENSE`) has no CREDITS.md row.

**Known issues**

- #16 adult upstream text: open (owner exception), content still present.
- #19 "Game menu" label on the top bar (`index.html:40` `aria-label="Game menu"`) and "Hall of fame" (`index.html:232`): **still open**.
- #24 end screen order: **still open** (see nav).
- #25 and #41 Tab and `quit`: **still open** (`console.js:42-44`; `app.js` quit flow). The reduced-motion half of #41 (Hall values saved into the game's settings) was not verified.
- #13 sound and pause in a hidden tab: fixed by `hall.js` (C1).

**New findings**

1. A keyboard-only player is locked in the command line until they type `quit`, which destroys the autosave (the highest-impact item here).
2. Playing a game to its end leaves no route to Game menu or the Hall except the strip, which a keyboard user cannot Tab to from the dialog without first closing it.
3. `#cmd` has no visible focus indicator beyond the caret (`styles.css:128`), against the `:focus-visible` rule.
4. The pause glue depends on private fields of the stage and flight (`hall.js:249-281`). That is a maintenance risk, not a bug today.

**Fix scope**

- nav ~: `glue` (add Game menu and Back to the Hall buttons plus R/H keys to the end dialog, in `index.html` and `app.js`; relabel "Hall of fame"). Rewording "Hall of fame" is story-adjacent but is UI text, so glue.
- keyboard F: `glue` (for example, Escape in the command line blurs it so Tab can leave; a focus ring on `#cmd`; a confirm before `quit`). Does not touch the parser or rules.
- looks F: `look`.
- credits ~: `glue`.

---

#### atc-classic — Control Room 1986

- **nav: P.** The title is the game menu; `hall.js:95-100` reports `title-screen` from the `hiding` class. The pause menu is Resume, How to play, Settings, Game menu, Back to the Hall (`sheets.js:4, 67-72`), and both leave actions confirm (`main.js:2054, 2061`). Results are Play again (R), Game menu (M), Back to the Hall (H), and the Daily's share line last (`main.js:1541-1553`); Next assignment goes first when the career goes on. e2e `atc-classic.spec.ts:119, 134` and `polish.spec.ts:204-256`.
- **looks: F.** One green-phosphor night look (ARCHITECTURE.md:224). It is in the KNOWN-ISSUES table (note "by design, the prompt left it open", NOTES.md:397), but that is a prompt note, not an owner decision.
- **keyboard: P.** `:focus { outline: none }` is followed by a `:focus-visible` ring (`index.html:1912-1914`). Overlays are `display:none` when off (`index.html:1254-1264`). The typed language is complete by keyboard, with Alt+S/V/M for the switches. e2e `atc-classic.spec.ts:417-431` and `polish.spec.ts:106` cover keyboard alone.
- **touch: n.a.** The manifest claims click or type only.
- **hall-settings: P.** `hall.js:21-35`: `onPause`, `onSound` and `onReducedMotion`. It does not use `pauseWhenHidden`; `main.js:2571-2575` has its own `visibilitychange` plus `pauseGame('hall')`, with reason tracking so that a player's own pause survives (e2e 347-391). The room goes quiet (`main.js:2133-2137`). `hallLevel` scales sounds (`hall.js:71-73`). `hallReducedMotion()` feeds `motionReduced()` (`main.js:443`).
- **contrast: P.** There is a custom computed-colour AA check over the game menu, tabs, settings, logbook, briefing, console, order panel, reference, pause menu and report (`e2e/polish.spec.ts:284-407`), plus a radar-lettering unit test (`app/tests/contrast.test.js`). It is not axe. Dim text is 6.3:1 (POLISH.md:49).
- **fps: RT.** NOTES.md:193 "Upstream claim, not re-measured: 60 fps on 2020-era mid-range hardware". Canvas 2D radar every frame.
- **poster-demo: P.** `hall.js:218-237` posts the radar 6 s into a shift with a plane in the air (e2e 77).
- **daily: P.** `daily: true`. `daily.js:5-23` uses the kit's epoch `2026-09-01` and a number. The share line is `dailyShareLine(number, sector, safe, tasks)` with no link (e2e `polish.spec.ts:242`), and it is placed last (`main.js:1552`). The result carries `daily: details.mode === 'daily'` (`hall.js:201`).
- **manifest-guards: ~.** Fields complete (12 packages, 2 cron goals). The carrier and airport trademarks were removed in P1-C. Still on screen: "Claude Opus" in the title credit line (`app/index.html:2202`, KNOWN-ISSUES trademark row, owner), a product name in a credit.
- **docs: P.** All five docs plus an ADR; media includes `polish/` shots at 1920 (dark only).
- **credits: P.** `CREDITS.md:36, 84` with `BSD-3-Clause-UCB` and `atc-Ed-James`. Share Tech Mono and VT323 are in FONTS.md.

**Known issues**

- #26 loss wording: fixed (P1-C).
- #27 pause: fixed.
- #28 accessibility: fixed (P1-C), verified in code and e2e.
- #29 upstream quirks: fixed except arrivals in a losing tick, which are still announced and not scored (`hall.js:154-158`, by design).
- #37 system reduce with Hall full: open, minor (the game's CSS reads the system only while the Hall has not said `full`).
- #38 reference panel: fixed.
- #24: atc-classic follows it since P1-C.
- Trademark table: "Claude Opus" credit line, open (owner).

**New findings**

1. The "Claude Opus" credit (`index.html:2202`) is a product name in player-facing text; it is listed as an owner decision.
2. Fps has no recorded measurement for this build; the 20+ plane Killer sector is the busiest moment (RT).

**Fix scope**

- looks F: `look`.
- fps RT: needs a runtime check, no code change implied.
- manifest ~: `glue` (one credit line).

---

#### wump-classic — The Rune Gates

- **nav: P.** `hall.mjs:55-58` `setTitleScreen` is driven by `desk.mjs:94` (`menu: true` only on the menu). Escape on sub-screens goes back (`desk.mjs:585-615`, `BACK_TO`), and Escape on the menu is the Hall's. The report order is Play again (R), Game menu, Back to the Hall (H), then Copy share line (`desk.mjs:425-429`, keys at 609-613). Leaving a delve confirms (e2e `wump-classic.spec.ts:69`). There is no in-play pause button; it is turn-based, and `btn-desk-menu` leaves with a confirm.
- **looks: F.** One night look (ARCHITECTURE.md:97, NOTES.md:95); it is in the KNOWN-ISSUES table.
- **keyboard: F.** Entry, play and exit work by keyboard (1/2/3 or A/W/D walk, S shoots, e2e 89-239), and the focus ring is defined at `desk.css:23-29`. But **closed dialogs are only made transparent** (`index.html:342-350`, `opacity:0; pointer-events:none`, no `visibility:hidden`). 14 invisible controls stay in the Tab order (KI #39). The gates are clickable divs with no keyboard focus, which the 1/2/3 keys cover (KI #33).
- **touch: n.a.**
- **hall-settings: ~.** Sound P: `hall.mjs:20-23` sets the level through `soundLevel`, and the game has no sound switch. Pause P but audio only: `desk.mjs:660-663` suspends and resumes the audio context (the game is turn-based, so nothing else ticks; `animate()` at `index.html:1500` runs only while the tab is visible). **Reduced motion F:** no `onReducedMotion` in `hall.mjs`, and the only rule is a transitions rule (`desk.css:563-568`). The mist, spores and wind keep moving (KI #33).
- **contrast: RT.** No axe or contrast test.
- **fps: RT.** No measurement recorded anywhere in its docs.
- **poster-demo: P.** `hall.mjs:97-112` flattens the five canvas layers and posts a poster, called from `desk.mjs:668` 2.5 s after load.
- **daily: P.** `daily: true`. `daily.mjs:5-23` uses the kit's epoch. The share line is `The Rune Gates #n · … · 🏹n · ◆◇◆` with no link (`daily.mjs:100-103`; e2e line 58 "gives a share line with no link"). `daily` is on the result (`hall.mjs:92`).
- **manifest-guards: P.** All fields present, with `originalTitle: "Hunt the Wumpus"`. Wording is KI #31 (open, owner decision).
- **docs: P.** All five docs plus an ADR; media is 1280 only (7 files).
- **credits: P.** `CREDITS.md:37, 85` with `BSD-3-Clause-UCB`. Yob's cave and the Openclipart public-domain SVG textures are named in the row. Cinzel and Cinzel Decorative are in FONTS.md. The Openclipart textures have no licence file, which is acceptable for public domain.

**Known issues**

- #31 upstream wording: open (owner decision).
- #32 upstream rule differences: open (documented in CHANGES-FROM-ORIGINAL.md).
- #33 accessibility gaps: **still open** (no reduced-motion path; gates not focusable; emoji in the HUD).
- #39 invisible controls in Tab order: **still open** (`index.html:342-350`).
- #6 and #23: sound fixed, motion still open as part of #33.

**New findings**

1. A keyboard player Tabbing through the play screen hits 14 invisible controls before Continue (the dialogs' buttons and fields), which is the first thing a keyboard user notices.
2. The Hall's reduced-motion setting does nothing for this game (it never calls `onReducedMotion`).
3. `index.html` contains the game's own modal keyboard code that checks `.modal-backdrop.open` (`1804-1810`), so any fix for #39 must keep that class as the open signal.

**Fix scope**

- keyboard F: `glue` (add `visibility:hidden` or `inert` on closed `.modal-backdrop`, plus a `tabindex` and Enter on the gates, all CSS and ARIA).
- hall-settings ~: `glue` for wiring `onReducedMotion` to a flag, but dropping the drift needs a read in the game's art loop (`index.html:1500`, `art.js`), so it touches the game's presentation. Rate it `glue` if limited to stopping the drift and the shake, otherwise `look`.
- looks F: `look`.

#### worm-classic — Orchard Crawl

- **nav P**: `desk.mjs:171` and `:706` send `setTitleScreen` (true on the orchards page only). Pause card (`desk.mjs:1143-1164`) is Resume · Restart · How to play · Settings · Game menu · Back to the Hall, each leave goes through a "will not be recorded" confirm (`:1131-1139`). Report (`:1060-1067`): Read the ending (only when the season ends) · Crawl again (R) · Game menu · Back to the Hall (H) · Share. Visible Pause (Esc) button in the run bar (`:754`, `:780`). Esc on desk sub-pages goes back, `describeWaysOut` with `titleScreen: true` at spec end. Label says "Crawl again", not "Play again" (game wording, order is right).
- **looks P**: light and dark token sets in `index.html:29-66`, written as separate palettes ("an evening version of the same paper, not an inversion"); first paint reads the frame's colour-scheme, then `onHello`/`onAppearanceChange` call `setAppearance` (`desk.mjs:1336`, `hall.mjs:28-35`). e2e checks both (`worm-classic.spec.ts:374-386`). Canvas scene themes are per orchard by design.
- **keyboard P**: whole desk is buttons; `focusFirst` on every page (`desk.mjs:140`); `:focus-visible` 3px ring (`desk.css:134-139`); Esc/P pause, Esc/Backspace back, R/H/Esc on report (`:1290-1330`); hidden panels use the `hidden` attribute with a `[hidden]` rule (`desk.css:5`), so no invisible stops.
- **touch n.a.**: no touch claim in manifest, ABOUT or HOW-TO-PLAY.
- **hall-settings P**: `hall.mjs:17-36` wires `onPause/onResume`, `pauseWhenHidden`, `onReducedMotion`, `onSound`; `applyPause` stops the game clock and sound (`desk.mjs:1092-1096`); reduced motion also sets `data-motion` for CSS (`desk.css:924-933`). Hidden-tab e2e at `worm-classic.spec.ts:188`. Sound follows `soundLevel` (`hall.mjs:65`).
- **contrast RT**: no axe check, no recorded contrast decision.
- **fps P**: NOTES "Performance": Midnight at 1920×1080 in the Hall, median 16.7 ms, p95 16.7 ms (60 fps), `e2e/perf.spec.ts`.
- **poster-demo P**: `offerPoster` posts the canvas after 3 s on the desk (`desk.mjs:1194`, `hall.mjs:114`); the demo worm runs behind the desk; build-time poster is the fallback. Demo n.a. for hosted.
- **daily P**: `daily.mjs` uses the kit's epoch 2026-09-01 (`:9`) so numbers agree with the Hall; share line is link-free (`:68-73`), copied with the clipboard; e2e `:141`.
- **manifest-guards P**: emblem, `inspiredBy.originalTitle`, `uiTitle`, `sessionMinutes` [2,12], `daily`, 12 packages, `status: shipped` all present. No trademark in player-facing strings; "Nokia-snake" appears only in code comments (`index.html:551,2264,2452`), not on screen.
- **docs P**: ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES, plus an ADR.
- **credits P**: CREDITS.md:87 row with BSD-3-Clause-UCB (`LICENSES/BSD-3-Clause-UCB.txt` exists); no fonts shipped (system monospace fallback).

**Known issues**: none specific to worm-classic in KNOWN-ISSUES. Generic #24 (adopted end screens): worm's report follows the standard order, so it no longer shows here.
**New findings**: (1) NOTES says the dark appearance was "added in the collection"; verify the canvas scenes against the dark frame in the browser (RT). (2) Worm sound and poster paths are fine; nothing else found.
**Fix scope**: nothing failing. Contrast check is a runtime job.

---

#### snake-classic — Talon's Shadow

- **nav ~**: `setOnDesk` true only on the expedition page (`desk.mjs:89`, false on a flight `:416,455`); Esc there returns (spec end `describeWaysOut ... titleScreen: true`). Report order is Fly again (R) · Expedition · Back to the Hall (H) · Share (`desk.mjs:663-667`), challenge report Play again (R) · Challenges · Back to the Hall (H) (`:645-651`): right order, but "Expedition"/"Challenges" instead of "Game menu". There is **no pause at all**: no Esc/P handler during a flight (`desk.mjs:753-771` handles only Space and the report), no visible Pause button, no way back to the desk mid-flight (KNOWN-ISSUES #50). Leaving uses the Hall strip only.
- **looks F**: single look, light gallery frame (KNOWN-ISSUES "Missing appearances" table: "dark appearance"; that table logs the gap but records no owner decision). `hall.mjs` has no `onHello`/`onAppearanceChange`; `index.html` has no `data-appearance`. In a dark Hall the card stays light; the strip follows the Hall.
- **keyboard ~**: all desk pages are buttons with a 3px ring (`desk.css:127-131`, hard-coded `#1b5fd0`, fine for the single light look). Play is WASD/arrows/Space. Esc does nothing on desk sub-pages (only Backspace goes back, `desk.mjs:768`) and mid-flight the only exit is Shift+Tab to the Hall strip.
- **touch n.a.**: no touch claim.
- **hall-settings ~**: pause (`pauseWhenHidden`, `onPause`) and reduced motion are wired (`hall.mjs:11-20`, `desk.mjs:787-799`, hidden-tab e2e `snake-classic.spec.ts:119`). No `onSound` (silent, KNOWN-ISSUES #50, nothing to drive). Standalone, the canvas's `reducedMotion` starts false and does not read `prefers-reduced-motion` (`index.html:358`; only `desk.css:496` does); in the Hall the Hall's flag always arrives, so only the standalone case is affected.
- **contrast RT**: no axe, no decision recorded.
- **fps ~**: NOTES:151-153 gives median 16.7 ms and p95 16.8 ms at 45 segments and 33.4 ms at 1 000+ segments, but names headless Chromium on the author's machine, not 1920×1080 in the Hall: a recorded number, not the required measurement.
- **poster-demo P**: `offerPoster` after 3 s on the desk (`desk.mjs:694`); demo n.a.
- **daily P**: kit epoch (`daily.mjs:8`), link-free share line (`daily.mjs:55-58`), e2e `snake-classic.spec.ts:102`.
- **manifest-guards P**: complete; no trademark text.
- **docs P**: all five plus six ADRs.
- **credits P**: CREDITS.md:86 (BSD-3-Clause-UCB, shape reference only for the eagle, public domain, drawn in code); no raster in the game folder.

**Known issues**:

- #50 silent: still true, no sound code and no `onSound` (`hall.mjs:11-20`).
- #50 no in-game way back to the desk: still true (`desk.mjs:753-771`, `index.html:839-856`: the key handler steers or restarts only).
- #50 hint line under the fold at 1280×720 and toasts covering the report: RT, not verifiable statically.
- Missing-appearance row (dark): still true.
  **New findings** (what a player sees first):

1. No pause during a flight: Esc does nothing, and the first thing a player reaches for is a pause. A flight can only be left by waiting for it to end or by using the Hall strip.
2. Dark Hall plus the light card is the most visible mismatch of the group (the strip is dark).
3. Esc on a desk sub-page (briefing, field book) does nothing; only Backspace or the buttons go back (`desk.mjs:768`).
   **Fix scope**: Esc/P pause card with Resume · Game menu · Back to the Hall and the confirm: `glue` (a desk card plus `setPaused`; the game's rules untouched). Esc on sub-pages: `glue`. Dark appearance: `look` (needs a designed dark frame). Sound: `look`.

---

#### blocks-classic — Broken Well

- **nav ~**: `setOnGameMenu(true)` only from `show(..., { menu: true })` (`desk.mjs:81`, `closeDesk` false `:93`); describeWaysOut with `titleScreen: true`. Pause card (`desk.mjs:296-304`): Resume · Restart this shift · How to play · Free Dig settings · Game menu · Back to the Hall, with a "Leave this shift?" confirm (`:310-323`) that reports a quit. Report (`:466-469`): Play again (R) · Game menu · Back to the Hall (H), with R/H keys (`:481-484`): exact. Visible Pause button with Esc hint (`index.html:168`). Gap: once the pause menu is open, **Esc does not close it** (`desk.mjs:478` only acts while `desk === 'play'`; `show('pause')` sets `desk` to `pause`), although the button says "Esc". Enter on the focused Resume works (e2e `blocks-classic.spec.ts:88`).
- **looks P**: `:root[data-theme='light']` and a dark default (`index.html:27`), `onHallAppearance` sets `data-theme` live and repaints the earth (`desk.mjs:515`, `index.html:371-377`); e2e `blocks-classic.spec.ts:109-117`. The Hall's value is used; standalone follows the system.
- **keyboard ~**: global `:focus-visible` 2px lamp-gold ring (`index.html:54`); desk is buttons with the first focused (`desk.mjs:90-93`). The desk is `role="dialog" aria-modal="true"` but the page behind is not made `inert`: the Pause button (`index.html:168`) stays a Tab stop under the open menu or pause dialog (RT to confirm it is reachable and visible under the scrim). No trap otherwise.
- **touch n.a.**: manifest and docs do not claim touch; KNOWN-ISSUES #52 records no touch controls (owner).
- **hall-settings P**: `onPause`, `pauseWhenHidden`, `onReducedMotion`, `onSound`, `onHello` all wired (`hall.mjs:11-27`); the Hall pause only acts during play and never undoes a player pause (`desk.mjs:492-509`, the `desk === 'play'` guard). The sound level is stored in `masterLevel` but nothing plays (silent, #53).
- **contrast RT**: no axe; gold accent on light paper is the thing to check.
- **fps RT**: NOTES:74-78 says explicitly that no fps measurement was captured.
- **poster-demo P**: `paintPoster` paints a poster in the Hall's current look when the hello arrives and on each change (`hall.mjs:117-121`, `desk.mjs:517`).
- **daily P**: kit epoch (`daily.mjs:6`), link-free line (`desk.mjs:400`), e2e `blocks-classic.spec.ts:62`.
- **manifest-guards P**: complete; the only trademark word is `originalTitle: "tetris (BSD)"` (allowed there; CREDITS.md:129 lists it). No UI trademark.
- **docs P**: all five (no ADR folder; its decisions are in `app/docs/decisions`).
- **credits ~**: CREDITS.md:88 and BSD-3-Clause-UCB are right, but `app/src/fonts/` ships Rajdhani (3 weights) and JetBrains Mono woff2 files. `LICENSES/FONTS.md` lists those families for other games only (Robots, Pajamas to Paradise, Selene, Abyssal Worms, Hunt) and the Broken Well row does not mention fonts.

**Known issues**:

- #52 touch controls not rebuilt: still true (no pointer or touch code in the page; `docs/NOTES.md:83`).
- #53 no sound: still true, level wired and unused (`index.html:347`).
  **New findings**:

1. Esc in the pause menu does not resume although the Pause button advertises Esc (`desk.mjs:478`).
2. The Pause button stays focusable behind an open modal (above), RT.
3. The 60 fps claim in the done criteria has no measurement behind it (NOTES:74-78); the docs say so honestly.
4. Fonts shipped without a CREDITS/FONTS.md mention.
   **Fix scope**: Esc to resume: `glue` (extend the `desk === 'pause'` branch). Inert/hidden background: `glue`. Fonts credit: `glue` (docs and CREDITS only). fps: runtime measurement. Sound: `look`.

---

#### hangman-classic — Escape the Gallows

- **nav F**: the game has no title screen or game menu: the page opens straight into the Pirate's Hold (`index.html:1040-1052`, `setTheme('pirate')` at the end) and never sends `title-screen` (`hall.mjs` has no `setTitleScreen`; `describeWaysOut` is called without `titleScreen`). Esc does nothing. No pause, no visible Pause button. The only end screen is one overlay with a single button, "Next Cipher" or "Try Again" (`index.html:2733,2744`), with Enter as its key: no Play again (R) · Game menu · Back to the Hall (H). The Hall strip supplies Game menu and Back to the Hall.
- **looks F**: five dark rooms, single look (KNOWN-ISSUES "Missing appearances": "light appearance"; no owner decision recorded, NOTES:110 only says it was checked in the one look). `hall.mjs` ignores the hello's appearance.
- **keyboard ~**: letters type into the cipher (`index.html:2748-2752`) and Enter advances, so play is keyboard-complete. But: there is no `:focus-visible` rule or `outline` anywhere in the page (only the UA's default ring shows on `.key`, `.theme-btn`); `renderKeyboard()` rebuilds all 26 buttons after every guess (`index.html:2618-2638`), so a keyboard focus on an on-screen key is lost each time; the end overlay's button is `opacity: 0; pointer-events: none` when hidden (`:953-962`) but stays in the tab order, an invisible focus stop; focus is never moved to the overlay button when it appears.
- **touch n.a.**: no touch claim (mouse/keyboard only).
- **hall-settings ~**: reduced motion and pause are wired (`hall.mjs:25-31`, `main.mjs:46-80`: animations paused, arcs stopped, `is-paused` class); e2e `hangman-classic.spec.ts:150,171`. Silent, no sound code (KNOWN-ISSUES #56, owner decision pending); no `onSound`.
- **contrast RT**: no axe; five different dark palettes mean five checks.
- **fps RT**: no measurement recorded (NOTES has none). Heavy animated SVG scenes with blur and glow at 1080p make this one worth checking.
- **poster-demo P**: `paintPoster()` (`src/poster.mjs`) rendered and posted after art-ready (`main.mjs:90-95`); demo n.a.
- **daily n.a.**: `daily: false`.
- **manifest-guards P**: complete (`daily: false`, 9 packages, `sessionMinutes` [2,8]); no trademark words.
- **docs P**: all five plus an ADR.
- **credits P**: CREDITS.md:89 (nothing copied; own word lists checked against SCOWL and ENABLE2K, both noticed in `LICENSES/`); no font files shipped.

**Known issues**:

- #56 no sound: still true (no `AudioContext`, no `onSound`).
- Missing-appearance row (light): still true.
  **New findings**:

1. Modifier keys are not filtered: any key combination such as Ctrl+C, Ctrl+F or Cmd+L is read as a letter guess and can spend a mistake (`index.html:2748-2752`, no `ctrlKey/metaKey/altKey` check).
2. Nothing for Esc and no pause; a player who presses Esc sees nothing happen.
3. Enter on the focused overlay button likely fires twice (keydown handler calls `newGame`, then the button's own click does too, `:2749-2751` and `:2754`): RT.
4. No `aria-live` on the revealed word, error count or end overlay, so a screen reader hears nothing of the result (rest of the page is `aria-hidden` art).
5. Hidden overlay button is a focus stop (above).
   **Fix scope**: title-screen signal (treat "no guess yet in the room" as the title state, so Esc leaves): `glue`. Modifier filter, focus ring CSS, keep focus on rebuilt keys, `inert` or `visibility: hidden` on the hidden overlay, `aria-live`: `glue`. A real game menu, pause menu and Play again · Game menu · Back order: `glue` for the overlay's extra buttons (the Hall's navigate calls exist), `redesign` for a full title screen. Light look and sound: `look`.

---

#### robots-classic — Pied Type

- **nav P**: `setOnGameMenu(page === 'menu')` (`main.js:216,254,783`); `describeWaysOut` with `titleScreen: true` (`hall.spec.ts:105`). Pause menu order is asserted by e2e (`run-flow.spec.ts:41-52`): Resume · Hint panel · View · Override · How to play · Settings · Game menu (then Back to the Hall when hosted, `hall.spec.ts:66`), with a confirm on leaving (`run-flow.spec.ts:75`). Results (`screens.js:329-334`): Next job (N) · Play again (R) · Game menu (Esc) · Back to the Hall (H, only hosted). Visible Pause button with an Esc hint (`index.html:23`). Esc toggles pause (`run-flow.spec.ts:14`); H on results leaves (`hall.spec.ts:94`).
- **looks P**: separate "dawn" and "night" appearances (`look.spec.ts:25` checks the page paints differently), following the Hall live through `onHallAppearance` (`main.js:194`, `hall.spec.ts:109-120`) and the system when standalone; the 3D stage re-lights (`main.js:623`).
- **keyboard P**: `:focus-visible` 3px ring (`style.css:93-95,188-189`), menus and sheets are real buttons with a lead button focused (`screens.js:343`), keys typed on a menu never reach the game (`run-flow.spec.ts:293`), `hidden` panels, a panel closes with Esc before the menu does anything (`run-flow.spec.ts:128`).
- **touch RT**: HOW-TO-PLAY:14-21 claims "Pointer and touch": there are on-screen t / w / > / . buttons (`index.html:36-41`), clicking an adjacent square moves (`modes.spec.ts:47`), and a small-screen CSS block ("not broken", `style.css:283-291`). Whether it is playable at 390 px wide is not recorded; needs a browser check.
- **hall-settings P**: pause (`main.js:184`, quiet pause that only resumes what it paused), sound (`:187`, `audio.js:30`, `suspend/resume` on pause), reduced motion (`:193`), appearance, `pauseWhenHidden`. e2e `hall.spec.ts:121-137`.
- **contrast RT**: no axe; the game has its own High contrast setting (HOW-TO-PLAY:188), not a measurement.
- **fps P**: NOTES:278-288 measured with `scripts/perf.mjs` at 1920×1080 on the real clock: chain collision 60.0 fps p95 16.7 ms and Death Proof 58.5-58.8 fps p95 16.7-16.8 ms across High/Low/Lite tiers.
- **poster-demo P**: `offerPoster(host.stage.canvas)` on the first drawn frame of play (`main.js:114-119`); an attract demo runs behind the menu that is silent and outside the records (`main.js:202`).
- **daily P**: `desk/daily.mjs` uses the kit epoch `DAILY_EPOCH` and a reduced copy of the kit RNG (`ARCHITECTURE.md:194`); share line with no link (e2e `run-flow.spec.ts:199`).
- **manifest-guards P**: complete; `uiTitle: "robots"` equals the program name, which is not a trademark. No trademark words in strings.
- **docs P**: all five, Mermaid diagrams (`ARCHITECTURE.md:82`).
- **credits ~**: CREDITS.md:99 row with BSD-3-Clause-UCB, NetBSD (auto.c), MIT for Three.js (`app/src/vendor/THREE-LICENSE`), and OFL texts beside Alfa Slab One and Caveat. But `app/src/fonts/` also ships IBM Plex Mono (400, 700); the row names only Alfa Slab One and Caveat, `LICENSES/FONTS.md` lists IBM Plex Mono for other games only, and no OFL text sits beside the Plex files.

**Known issues**:

- #65 kit has no row for robots-classic (`scripts/catalog.test.ts` fails): still true, `packages/kit` has no `robots-classic` entry (grep over `packages/kit/src` and `scripts`).
- #24 adopted end screens: robots-classic follows the order.
  **New findings**:

1. IBM Plex Mono shipped without credit or licence text (credits).
2. Touch path at 390 px unverified (RT).
   **Fix scope**: font credit: `glue` (CREDITS and a licence file). Kit row (#65): `glue`, outside this game (kit owner). Touch check: runtime.

---

#### lightkeeper — Lightkeeper

1. nav ~ : `titleScreen` returns `onTitle: true` (screens/title.ts:160) and every other screen goes through `app.show`, which sets it false (ui/app.ts:98-99); pause items tips / animations / End this watch (play.ts:1558-1581); results are Play again (R) · Game menu · Back to the Hall (H) with R/H keys (results.ts:~215-250, onKey ~255); e2e checks order, H and Escape-on-menu (e2e/lightkeeper.spec.ts:66,113). Gaps: "End this watch" ends the watch with no confirm (play.ts:1578-1580); briefing, open watch, service record and how to play are not `onTitle`, so Escape there opens the Hall pause sheet rather than going back.
2. looks P : `chart` / `night`, `lookOf` (app.ts:57-59), live via `onAppearanceChange` -> `data-look` + `onLook` on title, play and results (app.ts:136-143); palette.ts and styles.css hold two designed sets.
3. keyboard P : e2e plays a volley by keyboard (lightkeeper.spec.ts:42); `.lk-root :focus-visible` (styles.css:76-83) and `[hidden]{display:none}` rule (styles.css:85); full log drawer sets `inert` on the rest and Escape closes it first (play.ts:666-688); overflowing notes take tabindex (play.ts:1505-1508). No traps seen.
4. touch n.a. : no touch or phone claim in manifest, ABOUT or HOW-TO-PLAY.
5. hall-settings P : sounds through `context.audio` (app.ts:76); `reducedMotion` read live and drives `data-motion` plus view speed (app.ts:131-135, play.ts:256); `onPause`/`onResume` stop and restart both canvases and the title scenes (play.ts:1592-1599, title.ts:161-170). Turn-based, so no game clock. Minor: `animationTimer`, `chimeTimer`, `endTimer` setTimeouts are not paused (play.ts:263-277).
6. contrast ~ : axe with wcag2a/aa/21aa on the play screen in light and dark, including a flare aim and the full log (e2e/polish.spec.ts:221-244); title, briefing, results, record and help are not scanned. No recorded ratios.
7. fps P : "60 fps (p95 16.8 ms) idle, under fire and in a volley" at 1920x1080 (docs/NOTES.md:101-104); bloom 60 fps, p95 16.8 ms, 90 frames (NOTES.md:120).
8. poster-demo P : `poster` and `demo` exported (index.ts:60-80); demo has no audio and `setVisible` stops it; poster honours the look.
9. daily P : `context.daily.dateKey()/number()/seed()` (title.ts:21-22, play.ts:75-76); share via `context.share` with the kit's `daily` key, grid and no link (results.ts:165-185).
10. manifest-guards P : emblem, originalTitle "Star Trek" (allowed there), uiTitle "trek", sessionMinutes [10,25], daily true, 12 packages, status shipped; tagline is exactly 64 characters (limit 64). No trademark word in `src/` or UI copy. Not in KNOWN-ISSUES trademark tables (none needed).
11. docs P : ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES all present.
12. credits P : CREDITS.md:100 (trek, Eric Allman, BSD-3-Clause-UCB), `LICENSES/BSD-3-Clause-UCB.txt`; fonts are the Hall's.

**Known issues**

- #47 (Pause pill on game menu / over "Red alert" chips): marked fixed (P1-Z). Code agrees: `padding-right: 236px` on `.lk-status` (styles.css:694-702), no pill on the menu (title.ts:160). Hall e2e `safe-zones.spec.ts` covers lightkeeper in play, not yet run here.

**New findings**

1. (visible) Escape on Briefing, Open watch, Service record and How to play opens the Hall's "Paused" sheet instead of going back; its Game menu then asks "Leave this round? Your progress in it will be lost" although nothing is in progress (briefing.ts:158-167, open-watch.ts:173-181, help.ts, record.ts have no `onTitle`/Escape handling).
2. (visible) "End this watch" in the pause menu ends and scores the watch in one click (play.ts:1578-1580); the abandon-the-ship button right next to it does confirm (play.ts:1225-1237).
3. (a11y) axe covers only the play screen (polish.spec.ts:221); results card and title are unscanned.
4. (minor) Pause does not stop the animation/end timers (play.ts:263-277); a watch can land its results behind the pause sheet.
5. RT: whether the Pause pill collides with content on briefing/record/help screens (not covered by the safe-zone spec, which starts at play).

**Fix scope** nav: glue (capture-phase Escape like atc `app.ts:136-143`, or `setOnTitleScreen` on those screens; confirm via an existing game dialog); contrast: glue (extend axe e2e); timers: glue.

---

#### figurehead — Figurehead

1. nav ~ : title `onTitle: true` (screens/title.ts:154); pause item "Break off the action" / "Abandon this battle" each with a confirm dialog that traps focus and answers Escape (battle.ts:873-904, dialog.ts); results are Continue the voyage (R) or Play again (R) · Game menu · Back to the Hall (H) with R/H keys (aftermath.ts:333-347, 451-466, 351-380 onKey); e2e covers pause, resume and Escape-on-menu (e2e/figurehead.spec.ts:94,118,138). Gaps: `help.ts:89`, `launch.ts:144`, `log.ts:104`, `open.ts:128` handle Escape themselves, but that code can never run inside the Hall (see cross-cutting note), so Escape there opens the pause sheet; briefing/voyage/dockyard/epilogue are also not `onTitle`.
2. looks ~ : Day / Night designed (styles.css:1-5, 22-60), live via `data-look` and `onLook` (app.ts:131-138); the launch screen has no `onLook`, so its carving SVGs drawn from `PALETTES[app.look]` (launch.ts:16, 72) stay in the old look until the screen is rebuilt. Other screens rebuild on look change (title.ts:170, briefing.ts:151, voyage.ts:170, dockyard.ts:101, epilogue.ts:89).
3. keyboard P : title arrows plus V/T/O/L/? keys (title.ts:156-169); `.fh-root :focus-visible` (styles.css:84); `confirmDialog` captures Tab and Escape (dialog.ts:44-56); hidden elements (`.fh-film`, `.fh-banner`) set no `display`, so `hidden` works. e2e plays a turn by keyboard (figurehead.spec.ts:45).
4. touch n.a. : no claim.
5. hall-settings ~ : sound via `context.audio`; reduced motion via `data-motion` (styles.css:1279) and chart; demo pausable. But the wind drone (`startWind`, battle.ts:914; sounds.ts:126-139, 60 s looping noise) is only stopped on screen destroy (battle.ts:1023); `onPause` only hides the chart (battle.ts:1014-1015), so the wind keeps playing under the pause sheet and in a hidden tab (atc stops its hum in `pause()`, wump its ambience).
6. contrast RT : no axe, no recorded ratios.
7. fps RT : NOTES.md:97-102 describes the draw cost but records no frame rate.
8. poster-demo P : `demo` (silent, pausable, reduced-motion still) and `poster` exported (index.ts:60-92, render/demo.ts).
9. daily P : seed from `app.context.daily.seed()` (game/flow.ts:33); share through `context.share` with kit `daily` and grid, URL-free (aftermath.ts:401-413).
10. manifest-guards P : all fields present; originalTitle "sail", no trademark word anywhere in `src/`.
11. docs P : five files present.
12. credits P : CREDITS.md:101 (sail, Riggle / Wang / Leres, BSD-3-Clause-UCB).

**Known issues**: none open for figurehead in KNOWN-ISSUES.

**New findings**

1. (visible) Escape on How to play, Launch, Ship's log and Open water opens the Hall pause sheet; the in-game Escape handlers are dead code (help.ts:89, launch.ts:144, log.ts:104, open.ts:128). Not covered by e2e.
2. (visible, audible) The wind loop keeps sounding while paused or in a hidden tab (battle.ts:914, 1014-1015).
3. (visible) Launch screen figurehead art does not follow a live light/dark change (launch.ts:16, 72).
4. (a11y) No axe check and no recorded contrast for either look.
5. (minor) `Sounds.play(name, delayMs)` uses bare setTimeouts that fire during a pause (sounds.ts:108).
6. (info) Voyage results use "Continue the voyage" on key R in place of Play again; reasonable, but not the standard label.

**Fix scope** Escape: glue; wind drone: glue (`onPause`/`onResume` -> stopWind/startWind); launch art: glue (add `onLook` to rebuild); contrast and fps: RT then glue (test only).

---

#### zoomies — Zoomies

1. nav ~ : title `onTitle: true` (screens/title.ts:179); results Play again (R) · Game menu · Back to the Hall (H), Next room first in the house, with `data-key` r/h handled by `overlayKey` (results.ts:56-62; play.ts overlayKey ~ 275-285); e2e: pause order, Game menu to title, H on results, Escape on menu (zoomies.spec.ts:108-139). Gaps: pause items "Restart the room" / "Start the night again" and "House map" run at once with no confirm (play.ts:231-250); house, lab, records, help and settings are not `onTitle` and have no Escape handler (Backspace is their back key, e.g. house.ts:104), so Escape opens the Hall pause sheet.
2. looks P : day / night (`App.look`, app.ts:77-78, 130-136) with `onLook` -> `view.setOptions` (play.ts:~150); both documented and shot (docs/media day and night).
3. keyboard P : board canvas is `role="application"` with label and tabindex (play.ts:59-66); cat focus cue only on keyboard focus (play.ts:~318-330, e2e polish.spec.ts:130); keys remappable through the Hall bindings (`createKeyMap`, manifest `controls`); `.zm-root :focus-visible` (styles.css:70-76); full keyboard route test (polish.spec.ts:142). The intro dialog is `aria-modal` but the board and panel behind stay tabbable (no `inert`); not a trap.
4. touch n.a. : "small screen" appears only as a camera layout note (HOW-TO-PLAY.md:36), no touch claim.
5. hall-settings ~ : `context.audio`; reduced motion via `data-motion` and `@media (prefers-reduced-motion)` (styles.css:1181-1195), payoff becomes a still; Hall pause only sets `stopLoaf` (play.ts:148-150): no `onResume`, and the board's rAF loop keeps drawing behind the sheet (board-view.ts:655-664). Title demo pauses (title.ts:184-185). Turn-based, so only CPU is affected.
6. contrast RT : no axe, no recorded ratios.
7. fps P : 60 fps on the RTX 4060 laptop in the Long Night (40 vacuums), whole house and menu demo; 48-59 fps on software rendering (NOTES.md:114-121); payoff 60 fps, p95 16.8 ms, 136 frames; Long Night 60 fps (NOTES.md:146-147).
8. poster-demo P : `demo` (silent, `setVisible`), `poster` renders the par route's end state (index.ts:60-120).
9. daily P : `today(context)` from `context.daily` (game/today.ts); share with kit `daily`, stars and rivals line, no link (results.ts:263-300).
10. manifest-guards P : originalTitle "robots", uiTitle "robots", `controls` for Hall remapping; no trademark word.
11. docs P : five files present.
12. credits P : CREDITS.md:98 (robots Ken Arnold, BSD-3-Clause-UCB; auto.c Zoulas, BSD-NetBSD-Foundation with the required acknowledgement).

**Known issues**

- #48 (toasts over side panel in quick play): marked fixed (P1-Z). Code has no safe-zone CSS of its own; relies on layout, checked by `apps/hall/e2e/safe-zones.spec.ts` (zoomies in START). RT to confirm.
- #47 (pill on menu): fixed for the game menu (title.ts:179); other sub-screens show the pill by design.

**New findings**

1. (visible) Restart / House map in the pause menu discard the room with no question (play.ts:231-250). Rooms are short but the standard says confirm.
2. (visible) Escape on House map, Pattern Lab, Records, How to play, Settings opens the pause sheet; its Game menu says "Leave this round?".
3. (minor) Backspace is both "undo" in play and "back" on pages; fine, but the pause sheet's controls list shows only the manifest's keys.
4. (minor) The intro and wave cards are modal in name only; Tab reaches the board behind (play.ts:748-775).
5. (minor) Long Night seed uses `Date.now()` (index.ts:54) so a night is not reproducible; acceptable (not the daily).

**Fix scope** confirms: glue (Hall has `confirmDialog` pattern in other games; here a small game-side dialog); Escape: glue; pause: glue (`view.stop()`/`start()` on pause/resume).

---

#### atc — Skyloom

1. nav P : only the title passes `onTitle=true` (app.ts:115-122, 138-143 `showTitle`); sub-pages get Escape through a capture-phase listener that stops the Hall's pause (app.ts:136-143); in a sky the Game menu button asks "Leave this sky?" (app.ts:~206-218) and the Hall's Game menu asks too; pause items Prediction and Terminal mode (app.ts:~193-209); card actions Play again (R) · Game menu · Back to the Hall (H) with the shift's Next first (ui/results.ts:40-62); e2e "every way out" covers sub-pages, a live sky, a finished sky and the title (e2e/skyloom.spec.ts:262-289, on the workbench host, not the Hall).
2. looks P : `chart` / `scope`; `applyLook` pushes to root, screen and session live (app.ts:101-107); `data-look` CSS sets in skyloom.css:30-60, screens.css:92-97.
3. keyboard P : e2e route by mouse then orders by keyboard alone, strips list with arrows, Terminal mode (skyloom.spec.ts:138-215); `.sk-app :focus-visible` (skyloom.css:107-110) plus strips/bay lists (skyloom.css:1067-1072); `askToConfirm` captures Tab/Escape and restores focus (ui/confirm.ts); remappable keys via manifest `controls`. The `hidden` attribute on `.sk-terminal__choices` is overridden by `display:flex` (skyloom.css:785) but the node is empty text spans, no focus stop.
4. touch n.a. : no claim.
5. hall-settings ~ : `onPause`/`onResume` -> `session.pause()/resume()` stop the clock and hum, and hide the Daily Sky behind "Tower on break" (session.ts:1242-1270); sound through `context.audio`; reducedMotion read every frame (session.ts:284-289, 520) so the live setting works. Gaps: the only CSS reduce rule is `@media (prefers-reduced-motion)` scoped to `.skyloom *` (skyloom.css:1056-1061), but inside the Hall the root is `.sk-app`, so the Hall's setting (and the OS's) never reaches the `sk-rise` card animation (screens.css:513-520); the game keeps its own on/off Sound switch (saves.ts:19,28) on top of the Hall's mute; the demo captures `appearance.reducedMotion` once and ignores later changes (index.ts:71, 81).
6. contrast RT : no axe, no recorded ratios (grep found none in docs or e2e).
7. fps P : 26 letters on Overdrive, 60 Hz, worst frame 16.8 ms at 1920x1080 on a GPU; radar frame 0.6-0.7 ms flat, 2.4 ms tilted (docs/NOTES.md:160-166).
8. poster-demo P : `demo` (silent AutoSky, pausable) and `poster` (index.ts:44-107).
9. daily P : uses the kit's `localDateKey()` and `dailyNumber()` directly instead of `context.daily` (app.ts:147, modes/daily.ts:31-33): same values, seed is its own `skyloom:daily:<date>` string; share via `context.share(composeShare(...))`, no link (modes/daily.ts:59-68, app.ts:564-579).
10. manifest-guards P : originalTitle "atc", uiTitle "the 1986 Berkeley air traffic control game"; `controls` for six actions; one hidden package; no trademark word.
11. docs P : five files plus two ADRs.
12. credits P : CREDITS.md:97 with `LICENSES/BSD-3-Clause-UCB.txt` and `LICENSES/atc-Ed-James.txt`; Fraunces is listed among the Hall fonts.

**Known issues**

- #44 (INEFFECTIVE_DYNAMIC_IMPORT for `modes/daily.ts`): still true. `app.ts:4` and `cards.ts:7` import it statically while `app.ts:574` does `import('../modes/daily')`; also `menus.ts:7` and `session.ts:25` (type only).

**New findings**

1. (a11y) Hall reduced motion does not reach the CSS `sk-rise` animation (skyloom.css:1056-1061 vs screens.css:513); wump shows the right pattern (`:root[data-motion='reduce']`, wump.css:991).
2. (minor) Demo ignores a live reduced-motion change (index.ts:71, 81).
3. (minor) Two sound switches (Hall mute plus the game's Sound toggle, saves.ts:19) can confuse; default on.
4. (minor) `window.setTimeout(() => host.onEnd(summary), delay)` is never cleared on destroy (session.ts:469-470); leaving to the menu in the 0.5-1.4 s window and starting a new sky could end the new one with the old summary (`finish` only checks that some session exists, app.ts:~261-262). RT.
5. (info) Pause pill is padded for on sub-pages (screens.css:28-36), so content is designed around it.

**Fix scope** reduced motion CSS: glue; demo reduced-motion: glue; stale timer: glue; #44: glue (import the one function dynamically or statically, not both).

---

#### wump — Hush the Wumpus

1. nav P : `show(screen, onTitle)` only the title is true (app.ts:82-90, showTitle `true`); sub-pages Escape via capture listener (app.ts:101-109); Hall pause items "Next expedition: Classic/Standard rules" and "Scout assist" (app.ts:~255-285); Game menu during an expedition asks "Leave this expedition?" (app.ts:~288-306, e2e game.spec.ts:287 and hall.spec.ts:39); results Play again (R) · Game menu · Back to the Hall (H), plus "Next: <cave>" (N) appended last (app.ts:449-465), R/H/N/Escape keys (app.ts:~395-420, e2e hall.spec.ts:70-78).
2. looks P : Scrap Paper / Lantern Dark (`lookOf`, render/look.ts); play follows live because the session reads `host.look()` every frame (session.ts:279, 424) and sets `data-look` (play-screen.ts:265); menus use `setLook` (menus.ts:78, 198, 461). While paused the loop is stopped, so a change made in the pause sheet shows on resume.
3. keyboard P : e2e "tutorial with the keyboard alone" (e2e/game.spec.ts:88); `.hw-screen :focus-visible` (wump.css:83), `.hw-menu button:focus-visible` (wump.css:1442); hidden banner / coach / aim panels have `[hidden]` rules (wump.css:758, 1045, 1071); `hw-visually-hidden` live region. Closed dialogs are removed, not hidden. The adopted-game issue #39 does not apply to this native game.
4. touch n.a. : no claim.
5. hall-settings P : `onPause` -> `session.pause()` stops the frame loop and ambience, `resume()` restarts both (session.ts:219-228, 250-258); sound via `context.audio` (app.ts:48) plus its own Sound switch; reducedMotion read live (session.ts:284, 518-520, 640, 720) and the CSS uses `:root[data-motion='reduce']` (wump.css:991-996); drips interval is cleared with the ambience (play/sound.ts:233-245).
6. contrast RT : no axe, no recorded ratios.
7. fps P : deep cave (120 rooms) at 1920x1080, 60 fps exploring and 59-60 fps on the dart ride, p95 16.7-16.8 ms, both looks (docs/NOTES.md:129-130, ADR 0001:35-36, e2e/perf.spec.ts).
8. poster-demo P : `demo` (`AutoCave`, silent) and `poster` (index.ts:36-100); the demo captures `appearance.reducedMotion` once (index.ts:70-81).
9. daily P : `context.daily.seed()/number()/dateKey()` (app.ts:113-121, 183-185); share through `context.share` with a hand-built URL-free line carrying the daily number (modes/share.ts, app.ts:210-220, 463-467).
10. manifest-guards ~ : manifest complete (emblem, originalTitle "Hunt the Wumpus", uiTitle "the 1973 cave-hunting classic", sessionMinutes [3,8], daily, 12 packages). But "Hunt the Wumpus" is also in the player-facing man page description (manifest.json:29) and in the title-screen credit line (app/menus.ts:166-167, "After Gregory Yob's Hunt the Wumpus (1973)"); it is not in the named trademark list and KNOWN-ISSUES lists no exception, so the owner should confirm it is wanted there.
11. docs P : five files plus two ADRs.
12. credits P : CREDITS.md:102 (Dave Taylor, Gregory Yob's cave credited), BSD-3-Clause-UCB; fonts from the Hall.

**Known issues**

- #49 (room card, and the tip card at 1280x720, in the bottom-left where toasts stack): still true. `.hw-room__caption` is at `left/bottom` (wump.css:293-304, content from play-screen.ts:531-540), `.hw-coach` bottom corner inside the room pane (wump.css:1028-1034). The Hall spec's allowance `/^(span|strong)\.(hw-room__|hw-coach__|)/` has an empty last alternative, so it permits any `span`/`strong` under the toasts, not just those two cards (apps/hall/e2e/safe-zones.spec.ts, `UNDER_TOASTS_ALLOWED`).
- #31-33 and #39 belong to wump-classic (hosted), not this game.

**New findings**

1. (visible) Safe-zone breach #49: a toast covers the room name and its tunnels for a few seconds, which is exactly what a player needs to read.
2. (visible) Title credit and man page name another game's title (see 10).
3. (a11y) Safe-zone spec allowance is much wider than the two cards it describes.
4. (minor) Results order has the extra "Next" button after Back to the Hall (app.ts:455-460); atc and zoomies put it first.
5. (minor) Demo ignores a later reduced-motion change (index.ts:70-81); `window.setTimeout` sound cues are not cancelled by pause (session.ts:548-550, 879).

**Fix scope** #49: glue (move or lift the caption and coach card out of the bottom-left 64 px / 400 px zone; layout only, no art); spec allowance: glue; wording: glue after an owner decision; demo: glue.

---

#### worm — Noodle Nine

- **nav ~**: `setOnTitleScreen(true)` only on the title (`src/app/app.ts:184`, `show(..., onTitle=false)` at :99-105); pages get `false`. Pause items are the game's own only (Classic tempo, Grid, puzzle restart; app.ts:276-304), so the Hall order holds. Results are `presentation: 'game'` with Play again (R) · Game menu · Back to the Hall (H) (app.ts:493-499) and R/H/Esc keys (app.ts:640-660); Escape on a page returns to the menu via a capture listener (app.ts:113-122), Escape on the title is left to the Hall. In-run Game menu confirms (app.ts:307-325). Gaps: "Start the puzzle again" in the pause menu restarts with no question (app.ts:303); the puzzle results card puts "Take that move back" between Play again and Game menu (app.ts:548). Hall e2e covers title Esc, pause items, Back to the Hall, H, Play again (`e2e/hall.spec.ts`).
- **looks P**: two named, separately authored looks, Garden Bed and Glow Soil (`src/render/look.ts`; NOTES "both looks"; hero frames in both). Live: `onAppearanceChange` calls `screen.setLook` and `session.setLook` (app.ts:64-67). Visual live-switch is `runtime`.
- **keyboard P**: whole game is keys (arrows/WASD/HJKL, Shift dash, `Space` classic, `Z` undo; `src/play/session.ts:244-275`), buttons are real `<button>`s with 3px `:focus-visible` rings (noodle.css:127, 356, 591). Confirm dialog traps Tab between its two buttons on purpose and Esc answers it (cards.ts:140-160). Results card focuses its heading (`tabindex=-1`). Minor: `aria-modal="true"` results card does not make the bar behind inert, so Tab can reach the bar's "Game menu" under it.
- **touch n.a.**: no touch claim in manifest or docs (HOW-TO-PLAY "a tap" means a key tap). Click-to-dash exists for the mouse only (session.ts:277-292).
- **hall-settings ~**: canvas drawing reads `appearance().reducedMotion` live each frame (session.ts:527); sound goes through `context.audio` (`src/play/sound.ts`, app.ts:56) so Hall volume/mute apply; `onPause`/`onResume` stop the game clock (app.ts:69-70, session.ts:217-230) and the Hall pauses a hidden tab. Gap: CSS motion follows only the OS media query (noodle.css:1098); with Hall "reduce" and OS full, the start hint still bobs forever (`nn-breathe`, noodle.css:1035-1041) and switches/tiles still transition (:830).
- **contrast RT**: no axe run on this game's screens (the Hall's axe covers only the fixture game, `apps/hall/e2e/player.spec.ts:471-492`); no recorded AA decision.
- **fps P**: NOTES "Performance": 60 fps both looks, p95 16.7 ms, 300-cell noodle in a 36 × 18 bed at 1920 × 1080 (`e2e/perf.spec.ts`; measured in the workbench, not inside the Hall).
- **poster-demo ~**: `poster()` and `demo()` exported (`src/index.ts:43-165`); demo is silent (no audio import) and pausable (`setVisible`). Demo ignores a later motion change (index.ts:59, 69, 78).
- **daily P**: `context.daily.number/seed/dateKey` (app.ts:147-150, 224-231); share through `context.share(dailyShareText)` (app.ts:245, 586), text has no link (`src/modes/daily.ts:236-243`); e2e checks "first run counts, no link" (`e2e/game.spec.ts:188`). The share squares are green/yellow and ignore the colour-blind palette (daily.ts:234).
- **manifest-guards P**: emblem, `inspiredBy.originalTitle` "worm", `uiTitle`, `sessionMinutes [2,10]` (kit sim row matches, `collection.ts:33`), `daily`, 12 packages, `status shipped`. No trademark words in player-facing strings.
- **docs P**: ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES, plus ADR 0001.
- **credits P**: `CREDITS.md` source-table row 38 and "what we derive" row 103; `LICENSES/BSD-3-Clause-UCB.txt`; fonts (Fraunces, Atkinson, IBM Plex Mono) listed. I did not check the original's header (read-only on the originals was forbidden), so the 3-clause label is taken from CREDITS.

**Known issues**: none open for worm. (#6, #13, #21, #23, #37 are about the hosted `worms` and `worm-classic`, not this game.)

**New findings**: see group list, items 3, 5, 6, 8, 9 and the Take-back order slip above.

**Fix scope**: restart confirm `glue`; reduced-motion CSS `glue` (root attribute plus a rule); demo motion `glue`; results order `glue`.

---

#### snake — Full Pockets

- **nav ~**: `setOnTitleScreen(screen.onTitle === true)` true only on the title (`src/ui/app.ts:100`, `screens/title.ts:120`). Pause items: "Strike preview" only (play.ts:326-336), Hall e2e asserts the full order (`e2e/hall.spec.ts:80-99`) and that Game menu asks. Results order Play again (R) · Game menu · Back to the Hall (H) then Share (play.ts:1150-1190), R/H keys (play.ts:620-623); in-run Game menu asks first (play.ts:797-823). Gap: pages (Records, Help, Settings) are not `onTitle`, and their "back" key is Backspace, not Escape (`screens/pages.ts:32-37`), so Esc there opens the Hall's pause menu (whose Game menu then asks "Leave this round?" with no round). Same for Esc on the game's own results card. No e2e covers either.
- **looks P**: Sun Garden and Moon Garden, `data-look` sets separate token blocks (`styles.css:15`, `:32`), `lookOf` maps dark to moon, `onAppearance` updates the root and screens live (app.ts:123-130). Live visual is `runtime`.
- **keyboard P**: full keyboard play (8 directions, count prefix, `.` repeat, T warp, P peek, S strikes; manifest `controls`, remappable via Hall bindings, app.ts:61-62, 77). Cards: autofocus plus `aria-keyshortcuts`; focus rings on `.fp-btn/.fp-option/.fp-choice/.fp-switch/.fp-slider` (styles.css:83, 596). The play canvas is the focus target with `outline: none` (styles.css:634), so the keyboard focus is invisible there (keys are read on `window`, so nothing is lost).
- **touch n.a.**: no touch claim (click-to-walk is a mouse feature).
- **hall-settings ~**: sound via `context.audio` (`audio/sounds.ts`, app.ts:60); `onPause/onResume` set `paused` so ticks stop (app.ts:79-86, play.ts:134-139, 188); reduced motion read live for glide/capture timing (play.ts:189-191, 520, 908). Gap: the root sets `data-motion` (app.ts:121) but no CSS uses it; the only rule is the OS media query (styles.css:456), so the card "rise" animation (styles.css:678) still runs with Hall "reduce" and OS full.
- **contrast RT**: no axe on this game; no recorded AA decision.
- **fps P**: NOTES: 60 fps at 1920 × 1080 on the game menu's attract garden and walking with strike preview on, both looks (`scripts/perf.ts`); no millisecond figures recorded.
- **poster-demo P**: `poster` (`render/poster.ts`, honours `animate`) and `demo` exported; demo silent, `setVisible` stops the loop, `setAppearance` passes reduced motion (index.ts:68).
- **daily P**: `context.daily.seed/number/dateKey` (index.ts:30, play.ts:302, 1004); share via `context.share(shareLine())` (play.ts:1086); e2e "shares a line with its number and no link" (`e2e/game.spec.ts:205`).
- **manifest-guards P**: emblem, `originalTitle` "snake", `uiTitle`, `[3,10]` (matches `collection.ts:36`), daily, 12 packages, shipped, `controls` complete. No trademark words.
- **docs P**: all five plus ADR 0001.
- **credits P**: CREDITS rows 39 and 104, BSD-3-Clause-UCB notice, fonts listed (original's header not inspected).

**Known issues**: none open for `snake` (#50 and the "Missing appearances" row are `snake-classic`).

**New findings**: Escape on pages and results (above); CSS-only motion; invisible canvas focus; `window.__fp` test hook is installed in the shipped bundle (play.ts:150, 1244-1250).

**Fix scope**: Escape on pages `glue` (Hall wiring: a capture listener as worm/blocks/gomoku use, or `setOnTitleScreen` semantics); CSS motion `glue`; canvas focus ring `glue`.

---

#### blocks — Sinkers

- **nav ~**: `setOnTitleScreen` true on the title only (`src/app/app.ts:183`, `show()` :103-109); pause items Sonar and "Start the dive again" (app.ts:335-350); results Play again (R) · Game menu · Back to the Hall (H) with N appended (app.ts:505-511), R/H/N/Esc keys (app.ts:628-660); Escape on a page returns to the menu (app.ts:118-128); P pauses by sending a synthetic Escape (app.ts:322-328); Q asks to leave (session.ts:263-267); in-run Game menu confirms (app.ts:352-370). Gap: "Start the dive again" restarts with no question (app.ts:348). e2e: Esc, pause items, P, Back, H, Play again (`e2e/hall.spec.ts`).
- **looks P**: Sunlit Tank and Abyss Glow, designed as separate looks (ADR 0002 "a look of our own", hero frames in both); `onAppearanceChange` swaps them live (app.ts:68-71). Live visual `runtime`.
- **keyboard P**: all play keys (arrows, Z/X, Space plunge, P, Q; session.ts:249-285); real buttons with `:focus-visible` rings (sinkers.css:129, 293, 508); e2e "tutorial from the keyboard alone" (`e2e/game.spec.ts:54`). Same `aria-modal`-without-inert note as worm.
- **touch n.a.**: no touch claim anywhere. (KNOWN-ISSUES #52 about touch is `blocks-classic`.)
- **hall-settings ~**: sound via `context.audio` (app.ts:61); pause/resume stop the clock (app.ts:73-74, session pause/resume); reduced motion live in drawing (session.ts:468). Gap: CSS motion only follows the OS (sinkers.css:1045), switch knob transition at :785; demo motion fixed at creation (index.ts:57-75).
- **contrast RT**: no axe; no recorded AA decision.
- **fps P**: NOTES: busiest tank at 1920 × 1080, mean 16.7 ms (60 fps), p95 ≤ 16.8 ms, by day, night and as a night dive (`e2e/perf.spec.ts`).
- **poster-demo ~**: both exported (index.ts); demo silent and pausable; demo motion read once.
- **daily P**: `context.daily` (app.ts:156-158, 265-270, 377), `context.share(dailyShareText)` (app.ts:293, 595), no link (`modes/daily.ts:87-91`), e2e "first dive counts, no link" (`e2e/game.spec.ts:123`).
- **manifest-guards ~**: complete; `originalTitle` "tetris (BSD)" is the only place the trademark appears in the game's files (allowed: `originalTitle` and CREDITS only). KNOWN-ISSUES #51: kit sim row says 3–12 (`packages/kit/src/progression/sim/collection.ts:39`), manifest says 3–15, so `scripts/catalog.test.ts` fails until fixed.
- **docs P**: all five plus ADRs 0001-0003.
- **credits P**: CREDITS rows 40, 105, trademark table row (:129), BSD-3-Clause-UCB; fonts listed.

**Known issues**: #51 (open, still visible at `collection.ts:39`). #52 and #53 name `blocks-classic`, not this game.

**New findings**: restart without confirm; CSS-only motion; demo motion; not in the Hall's safe-zone spec (item 4).

**Fix scope**: restart confirm `glue`; CSS motion `glue`; #51 `glue` (one number in the kit's model, outside this group's folders).

---

#### gomoku — Fivefold

- **nav ~**: `setOnTitleScreen(screen.isTitle === true)` (`src/app/app.ts:129`); pause items per session type (Read the board, Take back, Try again, Show me, thinking toggle, Back to the results; app.ts:466-505), Hall order kept; results Play again (R) · Game menu · Back to the Hall (H) with replay/next/share appended (app.ts:542-547, 590-596, 650-660, 747-757), button label varies ("Play it again", "Do it again", "Watch another"); Escape on a page returns to the menu (app.ts:144-153). Confirm: only a live `GameSession` asks before leaving (app.ts:508-526); leaving a Bot League match in progress, a replay or a tutorial step asks nothing. "Try again" on a puzzle has no question (app.ts:487, trivial). e2e: title Esc, pause items, Back, H, "ways out" (`e2e/hall.spec.ts`, `e2e/game.spec.ts:231`).
- **looks P**: Zen Sand and Lantern Lake with separate sceneries (`render/look.ts`, `lake.ts`, `garden.ts`; hero frames in both), live via `setLook` on screens and sessions (app.ts:76-79, menus.ts).
- **keyboard P**: the board is a focusable `role="application"` element with a described label, arrow cursor, Enter/Space to place (`play/stage.ts:64-95, 248-260`); T Read the board, Z take back; `.ff-root :focus-visible` (fivefold.css:67) and a board ring (:726); e2e "the keyboard plays, takes back, reads the board" (`e2e/game.spec.ts:85`).
- **touch n.a.**: no touch claim.
- **hall-settings ~**: sound via `context.audio` (app.ts:72); `GameSession` and `LeagueSession` pause (an AI answer that arrives during a pause is held, session.ts:223-226; league waits on `whilePaused`, league.ts:183); stage motion is live from `reducedMotion` (stage.ts:132, 142, 197). Gaps: replay auto-play is a bare `setInterval` and `pause()` is a no-op (replay.ts:104, 222), so it keeps stepping under the Hall's pause sheet and in a hidden tab; the "thinking" dots pulse infinitely on CSS that only the OS media query stops (fivefold.css:784, 1400); demo motion fixed at creation (index.ts:52).
- **contrast RT**: no axe; no recorded AA decision.
- **fps P**: NOTES: 60 fps at 1920 × 1080, median 16.7 ms, p95 ≤ 16.8 ms on all six live scenes; heaviest board (19 × 19, 300 pieces, Read the board on) mean 16.7, p95 16.8 (NOTES:141, 258; `e2e/perf.spec.ts`).
- **poster-demo ~**: both exported; demo silent (`AutoBoard`, no audio), `setVisible` stops it; `setAppearance` updates the look only.
- **daily P**: `context.daily.number/dateKey` (app.ts:162-172, 256-263, 710), `context.share(dailyShareText)` (app.ts:275, 756), text `Fivefold #N · solved in M · 🔵…` with no link (`modes/daily.ts:7-10`); e2e "Daily Puzzle solved and shared" (`e2e/game.spec.ts:166`).
- **manifest-guards ~**: complete, `originalTitle` "gomoku" (a generic game name, not a trademark). KNOWN-ISSUES #51 still open: kit sim row says 5–15 (`collection.ts:42`), manifest says 3–15.
- **docs P**: all five plus ADRs 0001-0002.
- **credits P**: CREDITS rows 41, 106, BSD-3-Clause-UCB; the glibc `random()` reproduction and the thirty recorded games are named in the row.

**Known issues**: #51 (open, `collection.ts:42`).

**New findings**: leave without confirm in League/tutorial; replay not paused; CSS-only motion; not in the Hall's safe-zone spec.

**Fix scope**: replay pause `glue` (clear/restart the interval in `pause/resume`); confirm `glue`; CSS motion `glue`; #51 `glue`.

---

#### dab — Double Cross

- **nav ~**: `setOnTitleScreen(screen.onTitle === true)` (`src/ui/app.ts:106`, `screens/title.ts:146`); pause items Chain lens, Show a hint, Reset the puzzle (`screens/play.ts:1007-1026`); Hall e2e asserts the order and that Game menu asks (`e2e/hall.spec.ts:69-90`); in-run Game menu asks once a line is drawn (play.ts:551-567); R/H/N keys (play.ts:855-865). Gaps: (a) the results row is Next · Play again · Game menu · Back to the Hall whenever a next match or puzzle exists (`ui/cards.ts:129-132`), so Play again is not first; (b) pages are not `onTitle` and Escape is left to the Hall (`screens/pages.ts:39-45`: "Backspace goes back ... Escape belongs to the Hall"), so Esc on Ladder, Puzzles, Records, Help, Settings and the setup pages opens the Hall pause menu (its Game menu then asks "Leave this round?" with no round); same on the game's own results card; (c) "Reset the puzzle" restarts without asking (play.ts:1023).
- **looks P**: Sidewalk Chalk and Night Neon with separate palettes (`render/look.ts` `PALETTES`, `styles.css:16`, `:36`), `onLook` retunes the title attract and play screens live (app.ts:123-135).
- **keyboard P**: aim with arrows/WASD, Enter/Space draws, original H J K L / Y U B N hops, T takes the run, C lens (manifest `controls`, remappable); `src/game/cursor.test.ts` proves keyboard reach; `.dx :focus-visible` blanket ring (styles.css:491); e2e "the keyboard aims from a dot and draws with Enter" (`e2e/game.spec.ts:74`). Cards are `aria-modal="false"`, no trap.
- **touch n.a.**: no touch claim.
- **hall-settings P**: sound via `context.audio` (`new Sounds(context.audio)`, app.ts:63); `onPause/onResume` stop the match clock and the title attract (app.ts:85-92, play.ts:132-137, title.ts:150); reduced motion live through the timeline and `data-motion="reduce"` that the CSS actually keys on (styles.css:1337-1351); hidden tab is the Hall's `pause('menu')`. Not exercised by a test, so the live behaviour is `runtime`.
- **contrast ~**: `render/contrast.test.ts` proves 3:1 for every line colour on every ground in both looks (look.ts:43); text contrast and axe on its screens are not covered, so text AA is `runtime`.
- **fps P**: NOTES table (`scripts/perf.ts`, 1920 × 1080): menu 60.2 / 60.0 fps; 7 × 7 vs Master with lens 60.1 chalk / 59.8 neon; slowest frame 33 ms during a computer move.
- **poster-demo P**: `poster` (`render/poster.ts`) and `demo` exported; demo silent, `setVisible` cancels the loop, `setAppearance` passes motion (index.ts:96).
- **daily P**: `context.daily.seed/number/dateKey` into `dailySetup` (index.ts:50-56), results Share → `context.share(shareLine())` (play.ts:786-797); line `Double Cross #N · a–b · ✂️n`, no link; e2e "Daily Board ends with a share line" (`e2e/game.spec.ts:220`).
- **manifest-guards P**: emblem, `originalTitle` "dab", `uiTitle`, `[3,10]` (matches `collection.ts:43`), daily, 12 packages, `controls`, shipped. "dots and boxes" is a generic game name, not a listed trademark.
- **docs P**: all five plus ADRs 0001-0002.
- **credits P**: CREDITS rows 42, 107; `LICENSES/BSD-NetBSD-Foundation.txt` and `BSD-Klausner-dab.txt`; the NetBSD advertising line is shown in-game (`screens/pages.ts:509`), in ABOUT (:55) and source headers; Fredoka listed.

**Known issues**: none open for `dab`.

**New findings**: results order with Next; Esc on pages/results; reset-puzzle confirm; not in the Hall's safe-zone spec (item 4).

**Fix scope**: results order `glue` (swap two lines in `cards.ts`); Escape on pages `glue`; reset confirm `glue`.

---

#### backgammon — Homeward

- nav ~: Title sets `setOnTitleScreen(screen.isTitle === true)` (app.ts 197) and play sets false (app.ts 341). Pause items are the coach toggle and "Resign this game" (app.ts 434-452); Resign asks first (`confirmResign`, table-run.ts 731; navigation.spec.ts 91). Results are its own (`presentation: 'game'`, app.ts 496/576/622): Play again (R) · Game menu (M) · Back to the Hall (H), Share only added on the Daily (ui/results.ts 62-73). Hall e2e `hall.spec.ts` covers Escape on the title and on a page. Two gaps: (a) the page handler returns on `input, select` targets before testing Escape (menus.ts 50-53), so Escape from a focused radio or switch on Match set-up or Settings goes to the Hall, which opens its pause menu instead of returning to the game menu; (b) starting a new match, table or classic game overwrites a saved match on its first checkpoint (app.ts 284/266-267 and 424) with no confirm, although the title shows Continue.
- looks P: `lookFor(appearance === 'dark')` gives café (light) and study (dark), a designed pair (NOTES.md 177-186 lists both sets of colours); `onAppearanceChange` re-renders live (app.ts 124, 142); `looks.spec.ts` 134-148 checks the live switch.
- keyboard P: whole game by keyboard (play.spec.ts 93), notation box, all lessons by keyboard (lessons.spec.ts). `.hw-app :focus-visible` 3 px ring (homeward.css 90). `[hidden]` is `display:none !important` (homeward.css 78), so no invisible stops. The notation box captures Tab for completion but Shift+Tab and Esc leave it (table-run.ts 648-662), not a trap. The results card is `role="dialog"` but not modal, so Tab can reach the table buttons behind it (low).
- touch n.a.
- hall-settings P: stage reads `appearance().reducedMotion` (app.ts 111); sound through `createTableSound(context.audio)` (app.ts 112); `onSettingsChange` refreshes audio; `onPause`/`onResume` stop and restart the stage clock and its rAF drawing (stage.ts 123-130, 265-275); the Hall pauses a hidden tab itself. `navigation.spec.ts` 144 checks a paused clock. Coach and Champion thinking runs in a worker (not paused, harmless).
- contrast P: axe `color-contrast` in both appearances at 1280×720 and 1920×1080 on the title, match set-up, a mid-turn match, a lesson and the results card (looks.spec.ts 64-69, 95-131); button labels checked with `contrastRatio` (NOTES.md 177-186). Not covered: Daily, Help, Settings, Learn pages.
- fps P: NOTES.md 233-241 (`e2e/fps.spec.ts`, 1920×1080, full motion): opening throw 61.3, own throw 60.1, home celebration 60.5; dips to 35-43 fps under load from other sessions (spec floor 50).
- poster-demo P: `poster: drawPoster` (render/poster.ts, stops its own rAF) and `demo: createDemo`; the demo uses a silent sound object, `reducedMotion` from the given appearance, `setVisible` calls `stage.pause/resume` (play/demo.ts 22-96).
- daily P: `context.daily.seed()`, `number()`, `dateKey()` (app.ts 303/326/672); share through `context.share(dailyShareText(...))`, text "Homeward #N · found the best move · 🎲🎲", no link (engine/daily.ts 100-107).
- manifest-guards P: emblem, `inspiredBy.originalTitle` "backgammon", `uiTitle`, `sessionMinutes [5,20]`, `daily: true`, 12 packages, `status: shipped`. No trademark word. "backgammon" is a generic game name.
- docs P: ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES all present. (`docs/adr/` is empty; not required.)
- credits P: CREDITS.md row 43 and row 119 (Gamekeeper port, move language, BSD-3-Clause-UCB, `teachgammon` chapter order only, no text). `LICENSES/BSD-3-Clause-UCB.txt` present. No fonts of its own (Hall's shared fonts).

Known issues

- #64 (kit progression model still has backgammon 10-25 minutes, no daily; manifest says 5-20 with a daily): still shown, `packages/kit/src/progression/sim/collection.ts:44` is `['backgammon', 'board', 10, 25, false]`. `scripts/catalog.test.ts` stays red until the row is changed; players are not affected.

New findings

1. Escape from a radio, switch or select on any game-menu page (Match set-up, Settings) does not go back to the game menu; the Hall's pause menu opens (menus.ts 50-53, with the Hall's `isTyping` not covering radios). A 16-year-old on Match set-up pressing Esc after picking an opponent sees "Paused: Resume" over a menu.
2. A new match, table-for-two or classic challenge silently replaces a saved match (app.ts 284, 266-267; checkpoint at 424). Add a confirm when `saves.table` is non-empty.
3. Safe zones (Pause pill top-right 220×64, toasts bottom-left) not covered by `safe-zones.spec.ts`; the fixed 1920×1080 sheet scaled down puts the right column at x 1556-1892 from y 84, probably clear of the pill but unverified: RT.
4. Smallest text is 14 px in a 1920×1080 sheet (homeward.css 192, 235; screens.css 396), so about 9.3 px on screen at 1280×720 (low, legibility, not contrast).

Fix scope

- Escape from inputs: `glue` (move the Escape test above the input test in `page()`, or handle Escape in the capture phase as monop does).
- Overwrite confirm: `glue` (a confirm like fish's `ask`, on the three start paths).
- Safe-zone coverage: `glue` (add a START line to the Hall spec; any move of the right column would be `look`).
- Small text: `look` (layout) if the owner cares; leave.

---

#### monop — Deeds & Dice

- nav ~: Menu and every page call `setOnTitleScreen(true)` (app.ts 323), play calls false (app.ts 847), results stay false. Pause items: Coach, Map view, Music, "New game (this one ends)" / "Restart the scenario" (app.ts 860-895); the Hall adds Resume/How to play/Settings/Game menu/Back. Results: Play again (R) · Game menu · Back to the Hall (H), Share after (ui/results.ts 108-113; keys R/H/S at app.ts 1263-1266). Escape on pages returns to the menu in a capture-phase handler (app.ts 1200-1203, installed at 142), so it works inside the Hall; Hall `hall.spec.ts` 48 tests the menu. A fresh game over a saved one asks for a second press (`startFresh`, app.ts 737-749). Gaps: the pause-menu "New game" / "Restart" run `startGame` at once with no confirm (app.ts 890-893); Escape on the results card is not handled (excluded at app.ts 1200), so it opens the Hall pause menu (low).
- looks P: three towns × light/dark, each a designed set (`.dd-app[data-board][data-look]` in styles.css 17-80); `onAppearanceChange` → `setDark` live (app.ts 133-136); `world.still` follows reduced motion.
- keyboard P: window capture handler for menus and `PlayScreen.handleKey` for play (play.ts 913+: Space roll, B buy, H build, M mortgage, T trade, E end turn, V map, digits for choices, Enter skips animations, Escape closes panels). `:focus-visible` rings on every button family (styles.css 391, 959-963, 1544-1549, 1909). Only the Trade deed lists use `tabindex` (ui/trade.ts 46); no other tabindex, no trap found. Hidden dialogs: not verified in a browser (RT).
- touch n.a.
- hall-settings P: `onPause`/`onResume` → `pause()` stops sound, play clock and `world.stage` (app.ts 273-279); `TableSound(context.audio, …)` plus `onSettingsChange → audio.refresh()`; own Music/Effects switches in addition; `world.still` set from `appearance().reducedMotion` at start and on change.
- contrast RT: no axe check in `games/monop/e2e/` (hall, hero, slice, stage4, stage5 specs only) and no recorded contrast numbers in docs.
- fps P: NOTES.md 863-868 (1920×1080, workbench GPU, five seconds): all three boards, both looks, 60.0-60.1 fps, worst frame 17 ms; NOTES.md 89 and 459 (60-61 fps in a full Quick game on autopilot). Switching to Light dips to 48-59 fps for three seconds once (shader recompile, NOTES.md 870).
- poster-demo P: `demo`, `poster` exported from `app/showpiece.ts` (index.ts 29); demo orbit, `world.still` from reduced motion, `setVisible` at showpiece.ts 54; poster draws once and animates only on `animate`.
- daily P: `context.daily.number()/dateKey()/seed()` (app.ts 337-353, 522-546, 714-718); share via `context.share(dailyShareText(...))` built on the kit's `composeShare` with emoji and no link (scenarios/daily.ts 49-56).
- manifest-guards P: complete (emblem, originalTitle "monop", uiTitle, `[20,90]`, `daily: true`, 12 packages, shipped). No trademark word in player-facing strings; `content.test.ts` 9 bans them. Fictional money only (hard-rule 11 exception).
- docs P: all five present (NOTES.md is 997 lines; ADRs 0001-0003).
- credits P: CREDITS.md rows 44 and 115 (`monop` by Ken Arnold, BSD-3-Clause-UCB, "no board names, card texts, prices, rents or messages"); "Monopoly" only in CREDITS row 130; licence file present.

Known issues

- #61 (kit model gives monop 20-60 minutes and no daily; manifest 20-90 with a daily): still shown, `collection.ts:45` is `['monop', 'board', 20, 60, false]`. Catalog test stays red until changed.

New findings

1. "New game (this one ends)" and "Restart the scenario" in the pause menu replace the running game with no confirm (app.ts 890-893), while the menu path does confirm (app.ts 737-749). The label warns but the standard says confirm.
2. Escape on the results card opens the Hall's pause menu rather than going to the Game menu, unlike cribbage and fish (app.ts 1200).
3. No contrast evidence at all for a 3D game with colour-coded district strips and gain/loss pops; RT, worth an axe pass on menu, play HUD and results in both looks and three boards.
4. Safe zones not in `safe-zones.spec.ts`: it has a bottom-right ticker (`.dd-ticker` right/bottom 1.4 vw, styles.css 395-399); bottom-left is where toasts stack, so probably clear, but RT.

Fix scope

- 1: `glue` (a two-press or dialog confirm on those two items). 2: `glue`. 3-4: `glue` (tests only); contrast fixes themselves would be `look` if any fail.

---

#### cribbage — Fifteen-Two

- nav ~: `setOnTitleScreen(screen.isTitle === true)` (app.ts 254) and false for play, results, trainer and daily (app.ts 392, 594, 637, 740). Pause item: Coach on/off (app.ts 440-452). Results: Play again (R) · Game menu · Back to the Hall (H) (`standardActions`, app.ts 581-586); the Daily relabels the first button "Play a game" and adds Share (app.ts 790-793). Escape on a page goes to the game menu before the Hall hears it, regardless of the focused control (menus.ts 71-79); Escape on the results card goes to the game menu (ui/results.ts 94-100). `hall.spec.ts` 49-100 covers menu Escape, page Escape, pause items, Game menu confirm, results and Play again. Gap: "New game" starts and the first step overwrites a saved game (`newGame` app.ts 360-366, `keepGame` 424-436) with no confirm, though the title shows Continue.
- looks P: Porch (light) and Fireside (dark) (render/look.ts; NOTES.md decision 2026-10-24); `onAppearanceChange → onLook` live (app.ts 138); fireside ambience tied to the dark look (app.ts 184).
- keyboard P: a whole game by keyboard counting your own hands (game.spec.ts 99), every way out (322). `.ft-app :focus-visible` 3 px (cribbage.css 66). `[hidden]` rules exist per hidden element (cribbage.css 144, 214; screens.css 14, 613, 653). Keys sit on the root (`tabindex -1`, app.ts 147), so they depend on the Hall returning focus to the game after a pause (RT).
- touch n.a.
- hall-settings P: `onPause/onResume` → director, trainer and daily pause (app.ts 208-219), the fireside loop is stopped on pause and restored on resume (director.ts 221-230); `createTableSound(context.audio)`; `reducedMotion` read live (app.ts 168, 400); `game.spec.ts` 360 plays a hand with reduced motion.
- contrast ~: axe with wcag2a/aa tags in both appearances on the game menu, New game and the lay-away table, serious and critical only (game.spec.ts 373-393). Not covered: pegging play, the show, results, trainer, Daily, Album, Help.
- fps P: NOTES.md 151: "60 fps at 1920 × 1080 in both looks during play (Chromium, GPU), about 30 fps in pure software rendering"; no per-scene table.
- poster-demo P: `poster: drawPoster`, `demo: createDemo`; demo uses a silent sound object, honours reduced motion, `setVisible` at play/demo.ts 88.
- daily P: `dailyPuzzle(context.daily.seed())`, `number()`, `dateKey()` (app.ts 288-303, 751-768); share through `context.share(dailyShareText(dateKey, percent))` built on `composeShare`, no link (engine/daily.ts 87-93).
- manifest-guards P: complete (`[10,30]`, `daily: true`, 12 packages, shipped, originalTitle "cribbage").
- docs P: all five present.
- credits P: CREDITS.md rows 45 and 116 (Earl T. Cohen, Ken Arnold, BSD-3-Clause-UCB; crib table recomputed by our own counter); licence present.

Known issues

- #62 (kit model gives cribbage 10-20 minutes; manifest 10-30): still shown, `collection.ts:46` is `['cribbage', 'cards', 10, 20, true]`. Catalog test stays red until changed.

New findings

1. "New game" over a saved game has no confirm (app.ts 341, 360-366).
2. Contrast covered on three screens only (see above); pegging, show and results are where the pegs, highlights and coloured scores live: RT.
3. Safe zones not covered by the Hall spec: RT.
4. Results and page keys listen on elements, so a click on the veil outside the card drops focus and R/H stop working until Tab (low, RT).

Fix scope

- 1: `glue`. 2-3: `glue` (tests). 4: `glue`.

---

#### canfield — Thirteen Down

- nav ~: `setOnTitleScreen(screen.isTitle === true)` (app.ts 216), false in play (513). Pause items: Take back a move (Z), Hint (H), Insight (C), End this deal (app.ts 582-600); End this deal asks (deal-table.ts 304-318). Results: Play again (R) · Game menu · Back to the Hall (H), then Share and Next challenge, keys through a capture listener with the 600 ms hold-off (app.ts 858-870, 925-941). In-Hall e2e covers menu Escape, pause items, results and Play again (hall.spec.ts 25-87). Gaps: (a) Escape on a page or on the results card is handled only by `window.addEventListener('keydown', this.escape)` (app.ts 127-128, 237-258), which runs after the Hall's listener; with `isTitle` false the Hall has already opened its pause menu and stopped propagation, so the game's Escape-to-menu never runs in the Hall (the page `withKeys` has no Escape, menus.ts 54-66, and no Hall spec tests it); (b) starting another deal silently ends the unfinished one (`settleAbandoned`, app.ts 401-406, 471), and in Bank mode its charges are booked, with no confirm.
- looks P: `lookFor(dark)`, two designed rooms; `onAppearanceChange → onLook` live (app.ts 122); NOTES.md hero frames approved in both rooms.
- keyboard P: keyboard-alone challenge and typed original commands (game.spec.ts 107, 120); HOW-TO-PLAY key table with remapping (line 52); `.td-app :focus-visible` 3 px (thirteen.css 302-303, headings with `tabindex -1` excluded on purpose, screens.css 963-965); `.td-hud__button[hidden]` rule present (thirteen.css 240). Insight/undo/hint are all keyed.
- touch n.a.
- hall-settings P: `onPause/onResume` → `table.pause()/resume()` stops the clock and rAF (deal-table.ts 252-264); also stops on `document.hidden` (deal-table.ts 343-346); `createTableSound(context.audio, …)`; reduced motion read live (app.ts 149-151, 196-203, 525); the solver runs in a worker.
- contrast RT: no axe check in the game's e2e (`e2e/table.ts` only matches "relaxed") and no recorded contrast numbers.
- fps P: NOTES.md 187-199 (1920×1080 headless Chromium on GPU, live hero scenes): steady 16.7-16.8 ms on every frame, finish 16.7 ms p95; one slow first frame (about 1.1 s).
- poster-demo P: `demo()` (silent `DemoTable`, `setVisible` stops and starts) and `poster()` in `index.ts` 28-102; poster draws once when `animate` is false.
- daily P: `context.daily.number()/dateKey()` (app.ts 263-343, 442-447); the deal itself comes from the solver keyed on `dateKey` (`solver.daily(dateKey)`), not from `context.daily.seed()` (deliberate: a proven winnable deal); share line "Thirteen Down #N · won · 52/52 · time · 🔍n", no link, no money (modes/daily.ts 7-17; game.spec.ts 211).
- manifest-guards P: complete (`[5,15]`, `daily: true`, 12 packages, shipped, originalTitle "canfield"). Bank mode is the owner-approved fictional-money exception (CLAUDE.md rule 11); Bank copy says play money.
- docs P: all five present.
- credits P: CREDITS.md rows 46 and 109 (Levine and others, BSD-3-Clause-UCB, "no text, layout or messages"); licence present.

Known issues

- None open for canfield. Its kit row (`collection.ts:47`, 5-15, daily) matches the manifest.

New findings

1. Escape on every canfield page (Deal set-up, Daily, Challenges, Settings, Help, Records) and on the results card opens the Hall's pause menu ("Resume") instead of returning to the game menu, because the game's handler is a window bubble listener behind the Hall's (see cross-game facts; app.ts 127-128 and 237-258). The workbench spec passes because there is no Hall there; `hall.spec.ts` has no page test, unlike cribbage, fish and backgammon. Code-evident, RT to confirm.
2. A new deal silently abandons the one in progress, Bank charges included (app.ts 401-406). The behaviour is documented in the code but unannounced to the player.
3. No contrast evidence, and a canvas table with suit colours and four-colour option: RT.

Fix scope

- 1: `glue` (handle Escape on the page and results elements, or in the capture phase, as monop and cribbage do; add a Hall spec line). 2: `glue` (confirm, or say so on the Deal button). 3: `glue` (tests); fixes would be `look`.

---

#### fish — Gone Fishing

- nav P: menu `setOnTitleScreen(true)` (app.ts 272), play false (512). Pause items: Notebook open or closed (N), and "Pro mode for your rival" in Classic 1993 only (app.ts 548-566). Results: [Play again | Next round | New tournament] (R) · Game menu · Back to the Hall (H), Share last on the Daily (app.ts 725-751). Escape on a page goes to the game menu (menus.ts 76-85, Escape tested first), and on the results card to the game menu (ui/results.ts 101-108); `hall.spec.ts` 35-95 covers menu Escape, page Escape, pause items and confirm, results, Play again. Tournament restart confirms (app.ts 384-392). No save means no overwrite risk. The `Game menu` button on results has no key (as in the other games).
- looks P: `lookFor(dark)`, Morning pond and Firefly pond, designed pair (fish.css 526-541); `onAppearanceChange → onLook` live (app.ts 115, 188-193).
- keyboard P: a whole game by keyboard (Q, Enter, rival number, rank key) (game.spec.ts 75); `.gf-app :focus-visible` 3 px (fish.css 43); no `[hidden]` rule, but the only `hidden` elements are `.gf-bubble` and `.gf-dim`, which set no `display`, and the rival plates are created only for rivals that exist (ui/hud.ts 128-146), so no invisible stops found.
- touch n.a.
- hall-settings P: `onPause/onResume` → director pause, ambience off and on (director.ts 200-209); `createPondSound(context.audio, …)`; reduced motion read live and triples the pace (director.ts 215).
- contrast ~: `render/look.test.ts` checks AA (`AA_TEXT`, `AA_UI`) for the look's UI colours in both looks (lines 1-41); no axe pass over rendered screens, so text over the pond art is not measured (RT).
- fps P: NOTES.md 145-155 (`e2e/perf.spec.ts`, 1920×1080, three seconds of play with cards in flight): both looks 60 fps after the sprite cache (was 36 fps for Firefly Pond at first).
- poster-demo P: `PosterPainter` poster and `DemoPond` demo (silent `SILENT`, `setVisible` at demo.ts 50) in `index.ts`.
- daily P: `dailySetup(context.daily.seed(), context.daily.number())` (app.ts 399, 803); share `dailyShareText(dateKey, books, notebookUsed)` has no address (game.spec.ts 153 "a share line with no address").
- manifest-guards P: complete (`[3,8]`, `daily: true`, 13 packages incl. one hidden, shipped, originalTitle "go-fish"). "Go Fish!" is a generic card-game phrase.
- docs P: all five present.
- credits P: CREDITS.md rows 47 and 113 (Muffy Barkocy, BSD-3-Clause-UCB, "no text, layout or messages"; 1-in-1024 parting roll reproduced; `random()` for tests only); licence present.

Known issues

- #59 (kit model gives fish 5-10 minutes and no daily; manifest 3-8 with a daily): still shown, `collection.ts:48` is `['fish', 'cards', 5, 10, false]`. Catalog test stays red until changed.

New findings

1. Contrast only proven at token level; text on the pond and over the veil is unmeasured (RT).
2. Safe zones not covered by the Hall spec (the HUD status panel and rival plates are near the top and sides): RT.
3. Result keys listen on the card element; a click outside it drops focus and R/H stop until Tab (low, RT; same as cribbage).

Fix scope

- 1-2: `glue` (tests). 3: `glue`.

---

#### mille: Detour

1. **nav ~**. Title sets `setOnTitleScreen(screen.isTitle)` (`src/app/app.ts:147`), false at the table (`:376`). Pause items: one (helper switch, `:419`). Results are the game's own (`presentation: 'game'`, `:592`), order Play again (R) · Game menu · Back to the Hall (H), then Share (S) for the daily (`:598-609`), with a 600 ms stray-key guard (`:655`). `startNew` confirms before leaving a game in progress (`:305`). Hall e2e covers Esc on the menu, pause order, R and H (`e2e/hall.spec.ts:46-91`). Partial: the setup, help, journal, options and daily pages all report `isTitle: false`, so on them the Hall draws its Pause pill, Esc opens the Hall pause menu (not "back to Game menu"), and its Game menu then asks "leave the round?". Pig and quiz handle Esc on sub-pages and test it; mille has no Esc handler in `src/ui/screens.ts`.
2. **looks P**. Day Drive and Night Drive, each designed (`src/render/look.ts:1-9`), `data-look` on the app root, live via `onAppearanceChange` (`app.ts:93`, `onLook` `:124`).
3. **keyboard ~**. Whole hand by keyboard e2e (`e2e/game.spec.ts:42`); focus rings on `.dt-card`, buttons, menu items (`detour.css:180,254`; `pages.css:106,141`); confirm dialog traps Tab with Esc exit (`src/ui/dialogs.ts:49-66`). Partial: the score sheet and results card are `aria-modal` dialogs laid over a live table with no `inert`/focus trap (`src/ui/sheets.ts:68-74,141-147`; no `inert` anywhere in `src`), so Tab leaves the card onto the hand buttons behind it (invisible focus stops under the overlay).
4. **touch n.a.**
5. **hall-settings P**. `onPause`/`onResume` stop the table's timers and the road ambience (`app.ts:95-96`, `src/play/table.ts:181-199`); reduced motion read live (`app.ts:116`, `road-motion.ts:100-112`, backdrop stops looping `backdrop.ts:36-40`); sound through `context.audio` (`src/play/sound.ts`), Hall volume/mute follow via the Hall synth; hidden tab pauses via the Hall (`native-session.ts:319-325`).
6. **contrast RT**. No axe, no contrast test or recorded decision. Worth checking: white text on the car-coloured score pills (`detour.css:92-103`, `--dt-car` = `bodyDeep`).
7. **fps P**. `docs/NOTES.md:161-168`: 60.0 fps, p95 16.7-16.8 ms at 1920x1080 for menu, live hand and coup slow motion, day and night (`scripts/fps.ts`, 2026-10-15).
8. **poster-demo P**. `poster` and `demo` exported (`src/index.ts:27-95`); demo is Classic vs Classic on the road, no audio, `setVisible` stops/starts, takes `reducedMotion`.
9. **daily P**. `context.daily.seed()` for the deal and route (`app.ts:306,134`), number from `context.daily.number()`, share via `context.share(dailyShareText)` using `composeShare` (`src/modes/daily.ts:21-29`), link-free; first drive of the day counts.
10. **manifest-guards ~**. All fields present (emblem, `originalTitle: mille`, `uiTitle`, `sessionMinutes [5,45]`, `daily: true`, 12 packages, `shipped`). No trademark in player-facing strings (grep of `src` and manifest clean; "Mille Bornes" appears only in `CREDITS.md:132`, and "Parker Brothers" in `docs/NOTES.md:40-41`). Kit model drift, see Known issues #60.
11. **docs P**. ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES, two ADRs, 62 media files at 1280/1920, day/night.
12. **credits P**. `CREDITS.md:114` (Ken Arnold, BSD-3-Clause-UCB, `LICENSES/BSD-3-Clause-UCB.txt` present), trademark row `:132`.

**Known issues**

- #60 Kit progression model: still true. `packages/kit/src/progression/sim/collection.ts:49` says `['mille','cards',15,30,false]`; manifest says `[5,45]` and `daily: true`. `scripts/catalog.test.ts` will fail on it.

**New findings**

1. (Player-visible) Esc on any sub-page of the game menu opens the Hall pause menu with a Pause pill, rather than going back; choosing Game menu there raises a "leave?" confirm (`app.ts:147`, `src/ui/screens.ts` has no Esc handling; compare `games/pig/src/app/menus.ts:85-93`).
2. (a11y) Score sheet and results card sit over a tabbable table with no inert/trap (`src/ui/sheets.ts:68-74,141-147`). The hand buttons stay focusable behind them.
3. No safe-zone e2e and no contrast check covers this game (Hall spec `START` omits it).
4. (Low) `durationSeconds` counts time spent paused: `playedMs` is advanced from wall clock on progress only (`app.ts:380-386,585-591`).

**Fix scope**

- Sub-page Esc and Pause pill: `glue` (an Esc handler on pages plus a title-style flag, as pig does).
- Overlay focus trap: `glue` (set `inert` on the table while a card is up).
- Kit row #60: `glue` (kit owner, one row).
- Contrast: needs RT first; any fix is `look`.

---

#### pig: Oinkway

1. **nav P**. Menu `setOnTitleScreen(true)`, pages false (`src/app/app.ts:211`), play false (`:400`). Pause item: Coach toggle in the dice game (`:519`). Results are the game's own (`presentation: 'game'` at `:641,686,760`), actions Play again (R) · Game menu · Back to the Hall (H) (`:559-566`), 600 ms stray-key guard (`src/ui/results.ts:104`), Esc on the card goes to the game menu (`:97-101`). Esc on a menu page returns to the game menu (`src/app/menus.ts:85-93`), tested (`e2e/hall.spec.ts:53`). Saved dice game offers Continue.
2. **looks P**. Sunny and Night looks, `onAppearanceChange` re-renders (`app.ts:135,153-165`).
3. **keyboard P**. Letter shortcuts on every page, Space/R roll and H hold (`src/play/dice-run.ts:125-134,388-391`), Decode by keyboard e2e (`e2e/game.spec.ts:164`); `.ok-app :focus-visible` 3 px ring (`src/ui/oinkway.css:66`); answer box hands Esc on to the Hall (`src/play/drill-run.ts:155-165`).
4. **touch n.a.**
5. **hall-settings P**. `onPause/onResume` stop and restart the stage clock and its rAF; all timelines run on stage time so they hold too (`app.ts:137-138`, `src/play/stage.ts:54-66`); reduced motion read live, play continues with idle motion off (`stage.ts:92-95`); sound via `context.audio` (`src/play/sound.ts`); reduced-motion e2e (`e2e/game.spec.ts:422`).
6. **contrast ~**. axe (serious/critical, WCAG 2 A/AA) in light and dark on game menu, settings, an Eavesdrop question and a dice game (`e2e/game.spec.ts:437-481`). Not covered: results cards, Decode/Encode, Secret Notes, album, help.
7. **fps RT**. No measurement in NOTES or PROGRESS (the PROGRESS row has no fps claim).
8. **poster-demo P**. `poster: drawPoster`, `demo: createDemo` (`src/index.ts:21-25`); demo is a silent Eavesdrop round, `setVisible` pauses the stage (`src/play/demo.ts:96-100`).
9. **daily P**. Two dailies. Seed from `context.daily.seed()` (`app.ts:408,494`), number from `context.daily.number()`, share via `context.share` with `Oinkway #N · decoded x/y …` (`src/engine/daily.ts:25-37`), link-free.
10. **manifest-guards ~**. Fields complete (`[2,10]`, `daily: true`, 12 packages, hidden package "Ate too much!"). No trademark in strings. Kit model drift not recorded, see New findings 1.
11. **docs P**. All five files plus two ADRs, 30 media files (many only at 1920, `game-menu`/`dice-coach`/`eavesdrop-question` at both sizes).
12. **credits ~**. BSD `pig` row present (`CREDITS.md:118`, BSD-3-Clause-UCB). Missing: the game ships a SCOWL x ENABLE vocabulary pack (`src/data/vocab.data.ts:3-6`, `docs/NOTES.md:72-76`, from `packages/words`), but the pig row names neither; the hangman and letters rows do (`CREDITS.md:108,111`). Notices exist in `LICENSES/SCOWL-2020.12.07.txt` and `ENABLE2K-public-domain.txt`.

**Known issues**

- None recorded for pig.

**New findings**

1. (Unrecorded drift) `packages/kit/src/progression/sim/collection.ts:50` says `['pig','cards',2,5,true]`; manifest says category `words`, `[2,10]`, `daily: true`. `scripts/catalog.test.ts` compares category and minutes, so it fails on this game as well as #51/#54/#57-#65. Needs a KNOWN-ISSUES row (or the kit row fixed: `['pig','words',2,10,true]`).
2. Credits gap for the SCOWL/ENABLE vocabulary (see item 12).
3. Safe zones untested here (not in the Hall spec, none in the game's e2e), RT for the Pause pill at top right and the toast corner during Pig and Eavesdrop.
4. Contrast and axe not run on results/Decode/Encode/Notes/album screens.

**Fix scope**

- Credits row and kit row: `glue` (docs and one data row).
- Safe-zone and axe extension: `glue` (tests; any layout nudge is CSS).
- fps: RT first.

---

#### letters: Chain Letter

1. **nav ~**. Title `onTitle: true` (`src/ui/screens/title.ts:170`), others false (`src/ui/app.ts:125`). Pause items: New board (confirms, `play.ts:46-48`) and Reveal the board now; Hall e2e checks the standard order with them (`e2e/hall.spec.ts:76`). Reveal is the game's own (`presentation: 'game'`, `app.ts:151`), buttons Play again · Game menu · Back to the Hall with R and H keys (`src/ui/reveal-view.ts:165-198`, `screens/reveal.ts:59-66`). Partial: (a) sub-pages (setup, help, records, word book) have no Esc-back, so Esc opens the Hall pause with its leave confirm; (b) the reveal takes R and H the moment it appears with no stray-key guard (see New findings 2).
2. **looks P**. Studio (light) and Arcade Glow (dark) palettes, `lookOf(appearance)`, live via `onAppearanceChange` (`app.ts:103,168-174`), re-applied to the board (`board.setPalette`).
3. **keyboard P**. Arrow keys + Space build a word, typing + Enter claims (`e2e/game.spec.ts:44,105,116`); cube buttons show a 3 px ring, the board space deliberately shows none (`styles.css:944-982`); confirm dialog traps Tab with Esc exit (`src/ui/confirm.ts`).
4. **touch n.a.** (the word "touching" is cube adjacency).
5. **hall-settings ~**. Sound via `context.audio` (`src/audio/sounds.ts`), reduced motion live (`app.ts:168-174`), the round clock stops on pause (`play.ts:504-511`). Partial: `onPause` only sets a flag, it never stops the board's rAF loop (`app.ts:104-107`), and `onResume` never restarts it (`:108-111`). The only `setVisible(true)` is on leaving the title (`title.ts:175`). After a hidden-tab pause the visibilitychange handler runs with `paused` still true and calls `setVisible(false)` (`app.ts:97`), and Resume never turns it back on, so the 3D board stays frozen. Hangman does this correctly (`games/hangman/src/ui/app.ts:102-111`). Static reading, RT to confirm.
6. **contrast RT**. No axe, no contrast tests or decisions.
7. **fps P**. `docs/NOTES.md:163-165`: menu with attract loop, a round and the reveal hold 60.0 fps at 1920x1080 in both looks (`e2e/fps.ts`, 2026-10-12); worst frame 33 ms once.
8. **poster-demo P**. `poster`, `demo` (`src/index.ts:68-110`); demo is an attract loop on the shared board, no sound, `setVisible` wired.
9. **daily P**. `context.daily.seed()` and `number()` (`src/index.ts:26-39`), share through `context.share(dailyShareText(number, record, colourBlind))`, link-free (`src/game/share.ts`); e2e `game.spec.ts:180`.
10. **manifest-guards P**. Complete (`originalTitle: bog`, `[3,6]`, daily, 12 packages, 3 rare). Kit row matches (`collection.ts:51`). No trademark in strings; "boggle" only in credits and docs (see New findings 4).
11. **docs P**. All five, three ADRs, `dictionary-report.md`, 50 media files at 1280/1920, both looks.
12. **credits P**. BSD `boggle` row (`CREDITS.md:111`), SCOWL and ENABLE2K named with notices in `LICENSES/`, trademark row `:131`.

**Known issues**

- None recorded for letters.

**New findings**

1. (Highest: a player would see it) After the tab was hidden mid-round and the player came back and pressed Resume, the 3D board is never restarted (item 5). Cubes would stop updating. Also, while the Hall pause menu is open from Esc the board keeps rendering.
2. The reveal screen acts on R (new round) and H (leave to the Hall) immediately and on key repeat (`src/ui/screens/reveal.ts:59-66`, no guard). Typing is the main input here, and the bell has a 900 ms (200 ms reduced motion) delay before the reveal (`play.ts:433-445`), so a player still typing a word can leave the game with one stray "h". Mille, pig and quiz guard 600 ms.
3. Sub-pages have no Esc-back (nav item).
4. `docs/ABOUT.md:62` and `docs/CHANGES-FROM-ORIGINAL.md:45` name `boggle`, a trademark, in player-facing doc text (the rule allows credits and `originalTitle` only). Low.
5. The bell's reveal `setTimeout` is not tied to pause (`play.ts:438`). Low.

**Fix scope**

- Board loop on pause/resume: `glue` (call `board.setVisible` from the pause and resume callbacks, as hangman does).
- Reveal stray-key guard: `glue`.
- Sub-page Esc: `glue`.
- ABOUT wording: `glue` (docs).
- Contrast: RT first, then `look` if anything fails.

---

#### hangman: Before the Tide

1. **nav ~**. Title `onTitle: true` (`src/ui/screens/title.ts:73`), others false (`src/ui/app.ts:126`). Pause item: "Head home and see your beach" in beach/classic once words exist (`src/ui/screens/play.ts:95-107`), Hall e2e checks the order (`e2e/hall.spec.ts:46`). Results are the game's own (`app.ts:146`), order Play again (R) · Game menu · Back to the Hall (H) (`play.ts:600-629`), R and H keys (`:116-117`). Partial: same sub-page issue as letters (decks, setup, records, help, settings have no Esc-back); results take R and H with no stray-key guard (New findings 2).
2. **looks P**. Midday and Moonlit Tide, `data-look`, `onAppearance` re-themes stage and screens live (`app.ts:101,155-162`); "reduced motion: waves become fades" e2e (`e2e/game.spec.ts:149`).
3. **keyboard P**. Letters typed, `?` for the Lighthouse (`play.ts:128-135`), shells are buttons with `:focus-visible` (`src/ui/screens.css:62-74`, `styles.css:237-245`); the shell keys are removed when a card appears (`play.ts:711`), so nothing stays focusable behind it.
4. **touch n.a.**
5. **hall-settings P**. `onPause` stops the stage render (`app.ts:102-106`), `onResume` restarts it unless the tab is hidden (`:107-111`); reduced motion live; sound via `context.audio` (`src/audio/sounds.ts`); one-shot sounds only, no drone.
6. **contrast RT**. No axe or contrast checks or decisions. The castle and sea are canvas/WebGL; the HTML keys and cards sit over them.
7. **fps P**. `docs/NOTES.md:198-208`: Midday 59.9 fps (p95 16.7 ms, worst 33.3 ms), Moonlit Tide 60.1 fps, 1920x1080, 360 frames, with four waves.
8. **poster-demo P**. `poster`, `demo` exported (`src/index.ts:50-76`), no audio in the attract loop, `setVisible` and `setAppearance` wired.
9. **daily P**. Daily word chosen from `context.daily.number()` (`src/engine/daily.ts:11-14`), share `Before the Tide #N · … · grid` through `context.share`, never contains the word (`play.ts:530-549`; e2e `game.spec.ts:85`).
10. **manifest-guards ~**. Complete (`[2,10]`, daily, 12 packages). No trademark in strings. Two open Hall-side rows (below).
11. **docs P**. All five, one ADR, 32 media files at 1280/1920, midday and moonlit.
12. **credits P**. `CREDITS.md:108` (Ken Arnold, BSD-3-Clause-UCB, SCOWL and ENABLE2K noted, notices in `LICENSES/`).

**Known issues**

- #54 Kit progression model: still true. `collection.ts:52` is `['hangman','words',2,5,true]`, manifest `[2,10]`.
- #55 Machine Room wording from the catalog id: still true. `apps/hall/src/styles/machine-room/screens/home/home.ts:76,91,100` build `/usr/games/words/hangman`, `Run hangman`, `man hangman` from `manifest.id`. Owner decision pending.
- #56 is about `hangman-classic`, not this game.

**New findings**

1. Sub-page Esc and the Hall leave-confirm on pages (nav item).
2. Results accept R and H instantly and on repeat (`play.ts:114-118`). After the last word the "moment" timer shows the results while the player may still be typing letters, and "H" is a common guess (Back to the Hall). Others guard 600 ms.
3. `durationSeconds` is wall clock since start, including paused time (`play.ts:690`). Low.
4. No contrast or axe coverage; the safe-zone test exists (`e2e/hall.spec.ts:63`).

**Fix scope**

- Stray-key guard and sub-page Esc: `glue`.
- #54: `glue` (kit row). #55: owner decision, then `glue` in the Hall.
- Contrast: RT first.

---

#### quiz: Either Way

1. **nav P**. Title `isTitle: true` (`src/app/screens.ts:304`), pages false (`app.ts:241`), play false (`:934,1047`). Results are the game's own (`presentation: 'game'`, `:1017`), `standardActions` Play again (R) · Game menu · Back to the Hall (H) (`:1029-1036`). Esc from a page returns to the game menu, tested (`e2e/hall.spec.ts:62`); Esc and H exits and the Blitz clock stopping on pause are tested (`e2e/game.spec.ts:470`). The Daily Ten's results swap the first action to "Try a Blitz" (R) (`:872`): order kept, wording differs from "Play again" (a daily cannot be replayed).
2. **looks P**. Daytime Show and Late Night Show (`docs/NOTES.md` decisions log; `src/render/look.ts`), live via `onAppearanceChange` (`app.ts:147,179-182`, `onLook`).
3. **keyboard P**. Classic by keyboard alone (`e2e/game.spec.ts:146`), flip F and choices 1-4 remappable through the manifest `controls` and read from `settings().bindings` (`app.ts:965-972`), `.ew-stage :focus-visible` 4 px ring (`src/ui/quiz.css:558`); the typed-answer box has its own block caret in place of the ring (`quiz.css:452-480`, `screens.css:1105-1121`). The flip board's hidden face is `aria-hidden` (`src/ui/board.ts:85,111`).
4. **touch n.a.**
5. **hall-settings P**. `onPause/onResume` pause the show clock and the audience murmur (`app.ts:149-150,236-246`), the Blitz clock holds (tested), reduced motion read live (`:142`; e2e `game.spec.ts:513`), sound through `context.audio`.
6. **contrast RT**. No axe or contrast checks or decisions. Note the sign, flip board and answer screen use per-look colour variables (`--ew-screen-ink`, `--ew-pill-ink`, `screens.css:257-260`).
7. **fps ~**. `docs/NOTES.md:176-180` and PROGRESS: 53-58 fps in play (Classic, Blitz) and 45-54 fps on the game menu, headless, laptop shared with another session. Below 60; no clean re-measurement.
8. **poster-demo P**. `poster: drawPoster`, `demo: createDemo` (`src/index.ts`); demo is a silent house Blitz, `setVisible` pauses the show (`src/play/demo.ts:117-123`).
9. **daily P**. Daily Ten from `context.daily.seed()` (`app.ts:844`), number from `context.daily.number()`, share via `context.share(dailyShare(dateKey, today))` (`:897-901`), link-free.
10. **manifest-guards ~**. Complete (`[3,15]`, daily, `controls`, 12 packages). No trademark in strings (Shakespeare is public domain; docs say quotations come from public-domain editions). Kit model drift, #63.
11. **docs P**. ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES, plus BANK-FORMAT and SOURCES, two ADRs. Media is thin: 6 files (menu day/night, classic day/night, learn day, party night) against the done-criteria set of 1280 and 1920, light and dark.
12. **credits P**. `CREDITS.md:117` (BSD `quiz`, rxp.c matcher proven on 44,437 cases; "No text from its data files"; banks from the references in `docs/SOURCES.md`).

**Known issues**

- #63 Kit progression model: still true. `collection.ts:54` is `['quiz','words',3,8,true]`, manifest `[3,15]`.

**New findings**

1. (Player-visible) Frame rate is recorded below 60 (45-54 fps on the game menu, the first thing seen). `docs/NOTES.md:176-185`. No later measurement. RT on the real GPU.
2. A document-level `keydown` listener (`src/app/app.ts:161-165`) feeds keys to the game whenever focus is on `<body>`. If the player clicks the dimmed area while a Hall dialog or pause menu is open, focus falls to body and those keys reach the game, bypassing the Hall's `inert` and its `stopImmediatePropagation` (the Hall's listener is on `window`, which runs after `document`). RT.
3. Safe zones are neither mentioned nor tested (no `pill`, `toast` or `safe` in the game or docs). The 1920x1080 sheet leaves the top-right corner free (header at x 560-1360, y 80-144; `src/render/sheet.ts:61-71`), so likely fine at the top; the bottom-left corner holds Ray's lectern (x 148-424, y 618-968). RT.
4. Docs screenshot set incomplete (item 11).

**Fix scope**

- Document-level key listener: `glue`.
- fps: RT; fixing may be `look` (ticker, haze and beams already cached per NOTES).
- Screenshots and safe-zone test: `glue`.
- #63: `glue` (kit row).

---

## The three most important findings in this group

1. **letters**: the 3D board is never restarted after a hidden-tab pause and Resume (`games/letters/src/ui/app.ts:97,104-111`), and the reveal acts on a stray R or H at once (`src/ui/screens/reveal.ts:59-66`). Hangman has the same stray-key exposure (`src/ui/screens/play.ts:114-118`).
2. **Kit model drift now covers four games** (`collection.ts:49,50,52,54`): mille #60, hangman #54 and quiz #63 are recorded, **pig is not recorded anywhere** (kit says category `cards`, 2-5; manifest says `words`, 2-10), so `scripts/catalog.test.ts` fails on it with no KNOWN-ISSUES row. Pig also lacks SCOWL/ENABLE in its credits row.
3. **Coverage holes**: none of the five is in the Hall safe-zone spec; only pig runs axe (and not on results, drills or notes); mille's modal cards have no focus containment; quiz is recorded at 45-58 fps; mille, letters and hangman send Esc on a game-menu sub-page to the Hall pause menu instead of back.

#### arithmetic — Number Sprint

1. **nav** P. `setOnTitleScreen(screen.onTitle === true)` on every `show` (`src/ui/app.ts:131`); only the menu and the theme/settings page are title (`menu.ts:138`, `settings.ts:66`). `pauseMenuItems` per event screen (sums.ts:320, split.ts:277, sieve.ts:371, spell.ts:378). Hall order proven by `e2e/hall.spec.ts:78`. Own results: Play again (R) · Game menu · Back to the Hall (H), R/H/N/S keys (`results.ts:246-270`). Restart asks first (`play.ts:35 confirmLeave`). Sub-pages (album, campaign, help, setup, intro) are not title, so they show the Pause pill and the leave confirm with nothing to lose (minor).
2. **looks** P. Four designed token sets: sprint/atom x day/night (`styles.css:45,72,99,126`); worlds redrawn on `onAppearanceChange` (`app.ts:95,176-181`).
3. **keyboard** ~. Full play by keyboard (`e2e/game.spec.ts:69,129,160,180`), `.ns :focus-visible` ring (`styles.css:172`). But the restart confirm (`play.ts:35-64`) is an `alertdialog` that does not pause the screen: the Hall resumes first, then runs the item (`native-session.ts:240-242`), so `sums.onKey` still gets digits and Enter (`sums.ts:331-336`) and calls `preventDefault`, which should swallow Enter on "Keep playing" / "Yes, start again". No focus trap or `inert` behind the dialog. The e2e only clicks it with the mouse (`game.spec.ts:245-246`). RT to confirm.
4. **touch** n.a. No touch claim in manifest or docs.
5. **hall-settings** P. Sound through `context.audio` (`app.ts:73`); reduced motion from `appearance().reducedMotion` plus `data-motion` CSS (`app.ts:56,214`, `screens.css:66,805`); `onPause/onResume` stop the event clock and the stage (`app.ts:96-105`, `sums.ts:337`, and the same in split/sieve/spell); hidden tab stops the stage (`app.ts:85`). Small: `durationSeconds` uses wall time and includes pauses (`run.ts:144`).
6. **contrast** ~. Token-pair AA test for all four look sets (`contrast.test.ts`); no axe run on title, play or results, and the canvas worlds are unmeasured. RT for the rest.
7. **fps** P. 60 fps, worst frame under 16.8 ms, 1920x1080, Sprint/Atom x day/night, Quick Sums, Split and Sieve (`docs/NOTES.md:174-182`, measured 2026-10-12).
8. **poster-demo** P. `poster` and `demo` exported (`index.ts:67-81`); demo has no audio and `setVisible` drives the stage (`ui/demo.ts:133-136`); the poster reads the saved theme.
9. **daily** P. `context.daily.seed()/number()/dateKey()` (`index.ts:35-45`); share line is text only and the e2e checks for no link (`game.spec.ts:199`); practice replays do not report as daily (`run.ts:114`).
10. **manifest-guards** P. Emblem, originalTitle "arithmetic, factor, primes, number", uiTitle, `sessionMinutes [2,10]`, daily, 12 packages, shipped. No trademark words in `src`. Open KNOWN-ISSUES #57 (kit model says 2-5).
11. **docs** P. ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES, adr/, media/.
12. **credits** P. CREDITS rows at lines 53-55 (arithmetic, factor/primes, number) and the native row at 112; `LICENSES/BSD-3-Clause-UCB.txt`; fonts are the Hall's.

**Known issues**

- #57 (kit model gives 2-5 min, manifest 2-10): still true. `packages/kit/src/progression/sim/collection.ts:55` has `['arithmetic','numbers',2,5,true]`, manifest `sessionMinutes [2,10]`.
- #47/#48 (pill and toasts) are fixed; `hall.spec.ts:106-139` checks both zones in every mode.

**New findings**

1. Unscoped `kbd { ... }` in `src/ui/screens.css:662` (font, padding, radius, border and background from `--ns-key*`, which exist only under `.ns`). The CSS stays loaded after leaving the game, so Hall `kbd` elements that rely on tag styling (login tip `apps/hall/src/login/login.css:305`, rank-up skip hints) may change after playing. RT.
2. Restart confirm dialog and the game keys, see keyboard above (digits typed under the dialog, Enter swallowed). RT.
3. Sub-pages are not title screens (minor, see nav).

**Fix scope**: finding 1 `glue` (prefix the selector with `.ns`); finding 2 `glue` (ignore game keys while a dialog is open, add `inert` to the layer behind it); finding 3 `glue` (`onTitle: true` on pages that hold no progress, but then Escape leaves the Hall; a design call).

---

#### signal — Dits & Daws

1. **nav** ~. Title is `onTitle = true` (`ui/screens/desk.ts:128`), `pauseItems()` on desk and message screens (`desk.ts:362`, `message.ts:596`), results: Next message · Play again (R) · Game menu · Back to the Hall (H) with R/H/N keys (`message.ts:543-552,659-662`). Hall order proven by `e2e/hall.spec.ts:59`, exits by `:117`. Gap: the pause item "Back to the desk" (`message.ts:616`) abandons a message in progress without asking. Room, free desk, logbook, help and settings are not title screens, so they show the Pause pill and the "Leave this round?" confirm with nothing to lose.
2. **looks** P. Two palettes, morning and night (`render/palette.ts`, `ui/app.ts:48-50`), switched live via `onAppearanceChange` (`app.ts:122,223-229`); CSS `data-look` tokens.
3. **keyboard** P. e2e plays every machine by keyboard and by mouse (`e2e/game.spec.ts:34-135`); `.dd :focus-visible` ring (`styles.css:77`); veil and chart panels use `hidden` with `display:none !important` (`styles.css:74`). Small: results keys use `event.code` (`message.ts:659-662`), so R/H/N are physical positions, not the letters printed on the buttons, on Dvorak and similar layouts.
4. **touch** n.a. No touch claim ("a desk you can touch" is a metaphor).
5. **hall-settings** ~. Sound via `context.audio` (`app.ts:78`); reduced motion read live (`app.ts:76,224`); pause and hidden tab stop the game clock (`app.ts:123-134`, rAF gate `app.ts:188-199`). Gaps (RT): four `setTimeout` calls keep running during a Hall pause (`message.ts:364`, `cipher.ts:159`, `semaphore.ts:275`), so a result card can appear under the pause menu; the telegraph times dits and daws on `performance.now()` (`telegraph.ts:36`), and keyup is dropped while paused (`app.ts:232`), so a held key can stay "down" after resume. The CSS reduced-motion block only follows the system setting (`styles.css:452`), but there are no CSS animations to calm.
6. **contrast** RT. No axe, no contrast test, no recorded decision.
7. **fps** ~. Only main-thread paint time is recorded, average and worst per screen at 1920x1080 (worst 2.5 ms, `docs/NOTES.md:189-205`), not frames per second. Within budget by a wide margin.
8. **poster-demo** P. `poster` and `demo` (`index.ts:113-137`); `AttractLoop` has no audio, `setVisible` resets the clock (`render/attract.ts:72`).
9. **daily** P. Daily message from `context.daily.seed()`; played-day from `dateKey()`; number from `number()`; share line text only (`engine/generate.ts:251`, e2e `game.spec.ts:121`); `daily` flag only on the first play of the day (`message.ts:589`).
10. **manifest-guards** P. Complete (emblem, `originalTitle` "caesar, rot13, morse, bcd, ppt, banner", uiTitle, `[3,15]`, daily, 14 packages). No trademark words. Open #58.
11. **docs** P. All five plus adr/ and media/.
12. **credits** P. CREDITS lines 56-59 (caesar/rot13, bcd, morse/ppt, banner) and native row at 110; `BSD-3-Clause-UCB.txt` named in NOTES/CHANGES; semaphore from public manuals.

**Known issues**

- #58 (kit model 3-10, manifest 3-15): still true, `collection.ts:56`.

**New findings**

1. Mid-message "Back to the desk" without a confirm (`message.ts:616`). `glue`.
2. Timers and held-key state across a Hall pause (see hall-settings). RT, `glue`.
3. R/H/N by `event.code` (low). `glue`.
4. Screens without anything to lose are not title screens (shared with arithmetic). `glue`/design call.

**Fix scope**: all `glue`.

---

#### adventure — Underfold

1. **nav** ~. `setOnTitleScreen(true)` on the title and on the no-WebGL notice (`app/app.ts:175,212`), false on a journey (`:219`); pause items Map (M), Bag (B), Slots, Hint (H) (`:357-364`); results card Play again (R) · Game menu · Back to the Hall (H) with R/H keys (`ui/screens/results-card.ts:95-120`), `presentation: 'game'` (`app/report.ts:36`). Escape is handled inside the command line so the Hall can pause (`ui/page.ts:106-118`). Gap: "New journey" while a saved journey exists starts over with no confirm (`app.ts:200`), and the first turn overwrites the autosave (`:280-283`). Storybook's three slots soften this but Classic has none.
2. **looks** P. `data-look` light/dark CSS (`ui/styles.css:32,134`), 3D lighting follows (`book/apply-settings.ts:33-40`); default "follow the Hall" (`settings.ts:28`), live through `onAppearanceChange` (`app.ts:139`).
3. **keyboard** P. Whole game is a typed command line plus chips, M/B/H shortcuts, Esc closes every sheet (`bag-drawer.ts:36`, `map-page.ts:96`, `settings.ts:186`, `slots-sheet.ts:60`); `.screen button:focus-visible` rings (`screens.css:187`); hidden sheets use `hidden` with `display:none !important` (`screens.css:68`). While a grey suggestion shows, Tab completes instead of moving on (`page.ts:130`), same pattern as the adopted battlestar (#25); the autocomplete setting turns it off.
4. **touch** RT. HOW-TO-PLAY claims "Taps on a touch screen work wherever a click does" (`docs/HOW-TO-PLAY.md:17`) and lists Tab completion and history as "not available" for touch. Media queries at 720/640 px exist (`screens.css:1110,1374,1689`); no 390 px test.
5. **hall-settings** P. Hall volume scales the book's master (`app.ts:521-531`), Hall mute and pause silence it (`:530`), title is silent (`open === null`), reduced motion ORs the Hall's flag (`:508-513`), `onPause` holds the book clock (`:540-548`). It uses its own `SoundBook`, not `context.audio`, so it needs the manual scale (fine, but another place to drift).
6. **contrast** RT. No axe, no recorded decision.
7. **fps** P. 71-83 fps in the cave while the ambush plays, 74-126 elsewhere, Intel UHD, 1920x1080, uncapped headless (`docs/NOTES.md:71-84,156-168,249-256`); one-off dips to 44 fps at shader compile, then warm-up added.
8. **poster-demo** P. `demo`, `poster` exported (`index.ts:27`); demo has no sound, `setVisible` pauses (`app/attract.ts:84`), no-WebGL fallback handled (`:40`).
9. **daily** n.a. (`daily: false`).
10. **manifest-guards** P. Fields complete, `[20,60]` matches the kit. No `cronGoals` (optional; every other native manifest has them). "Colossal Cave" appears in the 1977 room text (`src/data/messages.ts:16`, `src/engine/loop.ts:823`); it is not on the trademark list and the guard allow-list covers `src/data` (`scripts/guards.config.json:184`).
11. **docs** P. Five docs, adr/ (3), media/.
12. **credits** ~. CREDITS has the authors row (line 60: Crowther, Woods, Gillogly) and `BSD-3-Clause-UCB.txt` exists, but the "Native games" table (lines 91-120) has no Underfold row saying what is derived (the guard config at `scripts/guards.config.json:184-191` claims "credited in CREDITS.md"). No separate Crowther/Woods notice file.

**Known issues**: none open for adventure in KNOWN-ISSUES.

**New findings**

1. Unscoped `.screen` rules in `src/ui/screens.css:68-84,187-190` (`.screen h1,.screen h2 {font-family:var(--display); color:var(--ink); margin:0}`, `.screen p`, `.screen [hidden]`, `.screen button:focus-visible`). The Hall's Machine Room uses the class `screen` on its home, man-page and about pages (`apps/hall/src/styles/machine-room/screens/home/home.ts:308`, `man/man-page.ts:209`, `about/about.ts:12`, `css/base.css:85`). The game's CSS stays loaded after leaving, and the Hall defines none of `--display`, `--ink`, `--serif`, so headings and paragraphs there may lose margins or inherit wrong type after playing Underfold. RT; this is the first thing a player might see.
2. "New journey" overwrites the autosave unasked (see nav). `glue`.
3. Safe zones unchecked in the Hall (the spec does not list it); the settings gear and hint lamp sit in the book strip (`app.ts:316`). RT.
4. R/H on the results card are window listeners, but M/B/H game shortcuts stay armed under the card (`app.ts:591-607`); H runs both "hint" and "Back to the Hall". Harmless. RT.

**Fix scope**: finding 1 `glue` (prefix with `.uf-root`); finding 2 `glue`; findings 3 and 4 RT.

---

#### hack — Deepwick

1. **nav** ~. `setOnTitleScreen(true)` on the menu (`game/app.ts:273`), false in play and tutorial (`:334,465`); Escape steps back from the new-run screen and goes to the Hall on the title (`ui/menu.ts:221`, e2e `e2e/exits.spec.ts:5`); pause item "Game settings" (`app.ts:116`); results/tombstone/escape card: Play again (R) · Game menu · Back to the Hall (H) (`ui/tombstone.ts:109-111`, `slice-end.ts:77-79`, `escape-card.ts:80-82`, keys `game/run.ts:1117-1118`). Gap: "Go down" with a saved run in the same mode clears it without asking (`app.ts:455`, `chronicle.abandon`); the new-run screen says nothing about it (`ui/menu.ts:58-62`). The Daily is affected too (a started Daily is replaced).
2. **looks** P. DAY/NIGHT looks (`render/looks.ts`), default "follow the Hall" (`meta/settings.ts:35`), live (`app.ts:121,223-233`).
3. **keyboard** P. A whole run from the title by keyboard (`e2e/keyboard.spec.ts`), hjklyubn/arrows/numpad, `:focus-visible` in 10 CSS rules, menu uses `hidden` correctly (no `display` override on `.dw-menu`).
4. **touch** RT. HOW-TO-PLAY has a Touch column (`docs/HOW-TO-PLAY.md:30-48`); breakpoints exist (`menu.css:203`, `journal.css:344`, `hud.css:350,369` down to 1100 px only). No 390 px test; the HUD has no breakpoint below 1100 px.
5. **hall-settings** F. The Hall's volume and mute reach nothing: the soundscape builds its own `AudioContext` with its own master/effects/ambience sliders and `muted: false` hard-wired (`game/app.ts:165-171`, `audio/soundscape.ts:55,75,155`, sliders `ui/settings.ts:80,103`). There is no use of `context.audio`, `context.settings()` or `onSettingsChange` anywhere under `G/hack/src`. Reduced motion (default "hall", `meta/settings.ts:44`) and pause (`app.ts:122-134`, suspends audio, stops stage and run) are fine. Title is silent, so a hidden tab on the title is fine.
6. **contrast** RT.
7. **fps** ~. Recorded 1920x1080, Intel UHD, autopilot walking (`docs/NOTES.md:178-197`): High 53-72 fps (floor 2: 58 mean / 41 at p95; sanctum 53 / 41), Medium 71-90, Low 79-120. The owner's own target was High >= 45 and Medium >= 60 (`NOTES.md:195`), below the collection's 60 on High in two places.
8. **poster-demo** P. `demo` (silent, `setVisible` starts/stops the stage) and `poster` (`index.ts:35-117`); poster e2e `e2e/poster.spec.ts`.
9. **daily** P. `context.daily.seed()` (`app.ts:470`), `dateKey()`, kit `ShareInput` with a grid (`game/daily-share.ts`), shared through `context.share` (`app.ts:498`); e2e `e2e/daily.spec.ts`. Daily runs report `daily: true` (`app.ts:424`).
10. **manifest-guards** ~. Manifest complete; Gentle scare setting exists for the rule-11 exception (`app.ts:171`, `settings.ts`). Kit model drift not in KNOWN-ISSUES: manifest `[25,60]`, kit row `['hack','stories',15,60,true]` (`collection.ts:58`), so `scripts/catalog.test.ts` should fail on it. originalTitle and uiTitle are both "hack" (not a trademark).
11. **docs** ~. ABOUT, HOW-TO-PLAY, ARCHITECTURE, CHANGES-FROM-ORIGINAL, NOTES, adr/ (3), plus `simulation.md`. No `docs/media/` (AGENTS section 14 asks for screenshots there; they are under `docs/review/2026-12-0{8,9}-hack`, `2026-12-10-hack`).
12. **credits** ~. CREDITS authors row (line 61); notices `CWI-hack.txt`, `BSD-Fenlason-hack.txt`, `BSD-NetBSD-Foundation.txt` exist. No native-games row for Deepwick (the generated monster, object and kit tables under `src/data/*.generated.ts` are derived).

**Known issues**: none open for hack in KNOWN-ISSUES.

**New findings**

1. Hall volume and mute ignored (see hall-settings). A player who mutes the Hall still hears the game. `glue`.
2. Starting a run silently clears a saved run in that mode (`app.ts:455`). `glue` (confirm step plus a line of copy).
3. Kit model `sessionMinutes` mismatch (`collection.ts:58` vs manifest) is unrecorded. `glue` (a number in the kit row, or an owner decision on 15 vs 25).
4. Safe zones unchecked in the Hall: right panel starts at 84 px (`hud.css:96`, clear of the pill), but the bottom bar spans the full width from 18 px up (`hud.css:133-140`), so a toast stack starting 64 px up may overlap its left end. RT.
5. Frame rate on High below 60 in the cellar and the sanctum. `look` (render-budget design call), or `glue` if quality default is changed for integrated GPUs.

**Fix scope**: 1 `glue`; 2 `glue`; 3 `glue`; 4 RT; 5 `look`.

---

#### phantasia — Ringward

1. **nav** ~. `setOnTitleScreen(true)` on the title (`app/app.ts:213`), false everywhere else; pause items Open the map (M), Rest a while (R), Ringward settings (`:360-364`); results with R/H keys (`app/screens/results.ts:41-42`), order Play again · Game menu · Back to the Hall (`:83-85`). Gaps: the first button reads "New saga (R)" / "Another quest (R)" instead of "Play again (R)"; "New saga" over a saved saga replaces it with no confirm (`session.ts:96-99 begin` stores straight over the slot; `title.ts:51`, `app.ts:224,293`); Escape on the new-hero screen opens the Hall pause instead of stepping back (`new-hero.ts` has no Escape handler, `app.ts:260`); new hero and Hall of Heroes are not title screens (`app.ts:239,282`), so they carry the Pause pill and the leave confirm.
2. **looks** P. Light parchment and dark indigo token sets (`ui/ringward.css:5,31`), painting follows live (`app.ts:148,189-196`), default "hall" (`app.ts:171`).
3. **keyboard** P. e2e plays a keyboard-only saga with a fight and a battle of wits (`e2e/play.spec.ts:29`); `:focus-visible` in 6 rules; dialogs and panels handle Escape (`play/dialogs.ts:159`, `play/play.ts:1506-1512`); hidden panels covered by `.rw-hud [hidden]` (`ringward.css:70`).
4. **touch** RT. HOW-TO-PLAY has a Touch column (`docs/HOW-TO-PLAY.md:28-45`); breakpoints at 700/760/1400 px (`screens.css:483,927`, `ringward.css:679`); no 390 px test.
5. **hall-settings** ~. Sound through `context.audio` with its own music/effects levels (`app.ts:142`), so the kit's volume and mute apply; reduced motion Hall-aware (`app.ts:177`); pause stops play and fades the score (`:150-161`, `audio/index.ts:61`). Gap (RT, likely): the title scene starts music (`app.ts:214`) and nothing listens for a hidden tab; the Hall pauses only off-title (`native-session.ts:321`), so the title music may keep playing in a background tab.
6. **contrast** RT.
7. **fps** P. Every ring 60 fps on Balanced and High, headless capped at 60, headroom unmeasured (`docs/NOTES.md:1605-1606`); uncapped earlier table: High 59-69, Balanced 84-104, Ember Wood on High 59-60 with dips to 52 (`NOTES.md:140-150`). Default is Balanced (`app.ts:132`).
8. **poster-demo** P. `demo` and `poster` (`app/showpiece.ts:133,182`), `setVisible` handled (`:167`).
9. **daily** P. Daily Quest seeds from `context.daily.seed()` (`app.ts:241`), numbered by `number()` (`:231,246`), `daily` flag only on a Daily (`:420`), share line is text only (`engine/quest-settle.ts:331-347`), e2e `play.spec.ts:151`.
10. **manifest-guards** ~. Manifest complete. Kit model drift not in KNOWN-ISSUES: manifest `daily: true`, kit row `['phantasia','stories',15,45,false]` (`collection.ts:59`), so `scripts/catalog.test.ts` should fail on it. uiTitle "Phantasia" is the original program's name, not a trademark in the rule-3 list.
11. **docs** ~. All five plus adr/ (3). No `docs/media/` (screenshots live in `docs/review/2026-12-08-phantasia`, `2026-12-11-phantasia`, `2026-12-19-phantasia`).
12. **credits** ~. CREDITS authors row (line 62); `phantasia-COPYRIGHT`, `phantasia-README`, `phantasia-public-domain.txt` exist. No native-games row for Ringward.

**Known issues**: none open for phantasia in KNOWN-ISSUES.

**New findings**

1. "New saga" and a new Quest replace a saved one without asking (`session.ts:96-99`). A saga is the long-form save, so this is the most costly overwrite in the group. `glue`.
2. Kit model `daily` flag drift (see manifest-guards). `glue`.
3. Title music in a hidden tab (RT, likely). `glue` (visibilitychange handler calling `sound.pause()/resume()` on the title).
4. The game writes `document.body.dataset.look` (`app.ts:191`, `play/play.ts:290`) and toggles `rw-fighting` on `body` (`ui/play-hud.ts:236`), and `destroy()` clears neither (`app.ts:627-633`). Only custom properties hang off it, so the visible effect should be small. `glue`.
5. Safe zones unchecked in the Hall (the map button is placed clear of the pill, `ringward.css:327`; toasts have a game-side class too, `screens.css:598`). RT.

**Fix scope**: 1-4 `glue`; 5 RT.

---

## Top findings for the director (also in the reply)

1. hack ignores the Hall's volume and mute (F, `glue`).
2. Three games overwrite a saved run, journey or saga without asking: hack (`app.ts:455`), phantasia (`session.ts:96`), adventure (`app.ts:200`); signal also drops a message in progress via "Back to the desk" (`message.ts:616`). `glue`.
3. Unscoped CSS that outlives the game: adventure's `.screen` rules collide with the Hall's Machine Room `screen` class (`screens.css:68-84`), arithmetic's bare `kbd` (`screens.css:662`). RT, `glue`.
   Also: undocumented kit-model drift for hack (minutes) and phantasia (daily flag), on top of open #57/#58; arithmetic's restart confirm lets game keys through (RT).

## Runtime pass, in full

### C2 runtime audit, part A: axe and keyboard on all 40 Hall games

Run on 2026-12-20 against the Hall's Vite dev server (port 5173), WSL Chromium (Playwright 1.63, software GL, so
WebGL games ran in their lite looks), Console Home style, 1280x720. `@axe-core/playwright` 4.13, tags wcag2a + wcag2aa, same-origin
frames included. Nothing in the repo was edited. The runner scripts were scratch work outside the repo.

How to read the table

- `axe title day / night`: violations on the game's own first screen with the Hall in Day (light) / Night (dark). Only game-side
  nodes are listed; the Hall's own strip never had a violation (`[Hall]` would mark it). `0` = none.
- `axe play`: run only where a play screen is reachable in one or two steps (the START table in `safe-zones.spec.ts`, and
  `autostart` / `__rr.start` / `__bs.place` / 3 wrong guesses / Canyon Cut / Killer shift for the hosted games). Day and night gave the same
  result everywhere unless two values are shown. "not reached" means no cheap path; results screens were not reached for any game.
- `invisible focus stops`: distinct elements that took keyboard focus while at opacity 0, visibility hidden, zero size or off screen,
  over up to 40 Tab presses (re-probed 0.9 s later to drop elements caught mid-fade).
- `focus ring`: game-side focus stops that show a different outline, box-shadow, border, background, colour or filter when focused than when
  not, out of all game-side stops reached. The Hall strip's own buttons are counted separately (see finding 4).
- `Esc->Hall`: Escape pressed on the game's first screen right after load; `y` = back in the Hall within 3 s.
- Keyboard entry: the brief's `#/man/<id>` + Enter is the Machine Room route; in Console style Enter does nothing there. The keyboard run used
  `#/game/<id>` -> Tab to Play -> Enter (as `hosted-games.spec.ts` does). Every game reached play that way (40/40 where it loaded).
  No focus trap: every game's Tab cycle left the document and wrapped (Tab 40 times never stuck on a few elements); lowest unique stops: arithmetic 2 game stops.
- `contrast unverifiable by axe on N nodes`: axe reports these as "incomplete" (text over canvas, gradients, glass); see "pixel contrast" below.

| id              | axe title day            | axe title night          | axe play                            | invisible focus stops | focus ring | Esc->Hall           | notes                                                                                                                                 |
| --------------- | ------------------------ | ------------------------ | ----------------------------------- | --------------------- | ---------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| pom             | 0                        | 0                        | = title (play from the first frame) | 0                     | 5/6        | n (no title screen) | contrast unverifiable by axe on 34 nodes; one text input without a ring                                                               |
| worms           | 0                        | 0                        | 0 (play via ?args=-t…)              | 0                     | 7/7        | n (no title screen) | contrast unverifiable by axe on 11 nodes                                                                                              |
| rain            | 0                        | 0                        | = title (play from the first frame) | 0                     | 13/13      | n (no title screen) | contrast unverifiable by axe on 4 nodes                                                                                               |
| lightkeeper     | 0                        | 0                        | 0                                   | 0                     | 5/5        | y                   | contrast unverifiable by axe on 15 nodes                                                                                              |
| sail            | 0                        | 0                        | not reached                         | 0                     | 13/13      | y                   | contrast unverifiable by axe on 35 nodes                                                                                              |
| figurehead      | 0                        | 0                        | 0                                   | 0                     | 5/5        | y                   | contrast unverifiable by axe on 5 nodes                                                                                               |
| trek            | 0                        | 0                        | scrollable-region-focusable×2       | 0                     | 12/12      | y                   | contrast unverifiable by axe on 37 nodes; play: #event-log-body and .ref-body scroll but have no focusable content                    |
| hunt            | 0                        | 0                        | 0                                   | 0                     | 8/8        | y                   | contrast unverifiable by axe on 22 nodes                                                                                              |
| robots          | 0                        | 0                        | 0                                   | 0                     | 10/10      | y                   | contrast unverifiable by axe on 28 nodes                                                                                              |
| zoomies         | 0                        | 0                        | aria-prohibited-attr×1              | 0                     | 7/7        | y                   | contrast unverifiable by axe on 15 nodes; play: span[data-testid=zm-pips] aria-label without a role                                   |
| robots-classic  | 0                        | 0                        | not reached                         | 0                     | 10/10      | y                   | contrast unverifiable by axe on 27 nodes                                                                                              |
| battlestar      | 0                        | 0                        | 0                                   | 0                     | 3/3        | y                   | contrast unverifiable by axe on 5 nodes                                                                                               |
| atc             | 0                        | 0                        | 0                                   | 0                     | 10/10      | y                   | contrast unverifiable by axe on 25 nodes                                                                                              |
| atc-classic     | 0                        | 0                        | 0                                   | 0                     | 7/7        | y                   | contrast unverifiable by axe on 57 nodes                                                                                              |
| wump            | 0                        | 0                        | 0                                   | 0                     | 14/14      | y                   | contrast unverifiable by axe on 1 nodes                                                                                               |
| wump-classic    | 0                        | 0                        | not reached                         | 13                    | 20/20      | y                   | contrast unverifiable by axe on 24 nodes; focus lands on 13 controls at opacity 0 (hidden modal and HUD buttons)                      |
| worm            | color-contrast×1         | 0                        | 0                                   | 0                     | 9/9        | y                   | contrast unverifiable by axe on 23 nodes                                                                                              |
| worm-classic    | not reached (page hangs) | not reached (page hangs) | not reached                         | not tried             | not tried  | not tried           | WSL Chromium main thread pegged for 150 s+ on load, so nothing run; on Windows GPU Chrome it loads, menu at 19 fps                    |
| snake           | 0                        | 0                        | 0                                   | 0                     | 7/7        | y                   | contrast unverifiable by axe on 19 nodes                                                                                              |
| snake-classic   | color-contrast×2         | color-contrast×2         | not reached                         | 0                     | 6/6        | y                   | contrast unverifiable by axe on 22 nodes                                                                                              |
| blocks          | color-contrast×2         | 0                        | not reached                         | 0                     | 9/9        | y                   | contrast unverifiable by axe on 22 nodes                                                                                              |
| blocks-classic  | 0                        | 0                        | 0                                   | 0                     | 7/7        | y                   | contrast unverifiable by axe on 27 nodes                                                                                              |
| gomoku          | 0                        | 0                        | not reached                         | 0                     | 8/8        | y                   | contrast unverifiable by axe on 20 nodes                                                                                              |
| dab             | 0                        | 0                        | not reached                         | 0                     | 9/9        | y                   | contrast unverifiable by axe on 28 nodes                                                                                              |
| backgammon      | 0                        | 0                        | not reached                         | 0                     | 11/11      | y                   | contrast unverifiable by axe on 21 nodes                                                                                              |
| monop           | 0                        | 0                        | not reached                         | 0                     | 17/17      | y                   | contrast unverifiable by axe on 33 nodes                                                                                              |
| cribbage        | 0                        | 0                        | not reached                         | 0                     | 6/6        | y                   | contrast unverifiable by axe on 20 nodes                                                                                              |
| canfield        | 0                        | 0                        | 0                                   | 0                     | 7/7        | y                   | contrast unverifiable by axe on 9 nodes                                                                                               |
| fish            | aria-prohibited-attr×1   | aria-prohibited-attr×1   | not reached                         | 0                     | 6/6        | y                   | contrast unverifiable by axe on 6 nodes; .gf-pond has aria-label without a role                                                       |
| mille           | 0                        | 0                        | not reached                         | 0                     | 7/7        | y                   | contrast unverifiable by axe on 18 nodes                                                                                              |
| pig             | 0                        | 0                        | not reached                         | 0                     | 11/11      | y                   | contrast unverifiable by axe on 12 nodes                                                                                              |
| letters         | color-contrast×2         | 0                        | not reached                         | 0                     | 10/10      | y                   | contrast unverifiable by axe on 6 nodes                                                                                               |
| hangman         | color-contrast×1         | 0                        | not reached                         | 0                     | 9/9        | y                   | contrast unverifiable by axe on 24 nodes                                                                                              |
| hangman-classic | color-contrast×1         | color-contrast×1         | color-contrast×1                    | 1                     | 32/32      | n (no title screen) | contrast unverifiable by axe on 42 nodes; an .overlay-btn at opacity 0 takes focus; the game has no title screen, so Esc does nothing |
| quiz            | 0                        | 0                        | not reached                         | 0                     | 8/8        | y                   | contrast unverifiable by axe on 48 nodes                                                                                              |
| arithmetic      | 0                        | 0                        | not reached                         | 0                     | 2/2        | y                   | contrast unverifiable by axe on 5 nodes; only 2 game tab stops                                                                        |
| signal          | 0                        | 0                        | not reached                         | 0                     | 13/13      | y                   | contrast unverifiable by axe on 3 nodes                                                                                               |
| adventure       | 0                        | 0                        | not reached                         | 0                     | 4/4        | y                   | contrast unverifiable by axe on 5 nodes                                                                                               |
| hack            | 0                        | 0                        | not reached                         | 0                     | 5/5        | y                   | contrast unverifiable by axe on 12 nodes                                                                                              |
| phantasia       | 0                        | 0                        | not reached                         | 0                     | 6/6        | y                   | contrast unverifiable by axe on 13 nodes                                                                                              |

#### Findings

1. **Real axe contrast failures (game screens).** Day unless stated. The Hall's appearance changes the game only for the native games, so
   several pass at night.
   - hangman-classic `#eyebrow` (title and play, day and night): 2.59:1, #58513f on #060404, 10 px. Pixel check also finds the HUD labels
     `Boss`, `Trap` and the `·` separators at 2.61:1 (8-10 px). Screenshot: `fail-hangman-classic-eyebrow-contrast.png`.
   - blocks (day): primary menu button label 3.76:1 (#fff on #0f8fb0, 16 px bold) and its small line 3.14:1 (#dbeef3 on #0f8fb0, 12.8 px bold).
     Screenshot: `fail-blocks-primary-button-contrast.webp`.
   - worm (day): primary menu button's small line 3.64:1 (#f9e0e9 on #d8336f, 12.8 px bold). Screenshot: `fail-worm-primary-button-contrast.webp`.
   - letters (day): the two `.chl-mode__tag` badges (Tutorial, Daily) 4.29:1 (#fff on #d9472f, 11 px bold).
   - hangman (day): `.bt-menu__badge` 4.21:1 (#fff on #318697, 12 px).
   - snake-classic (day and night, the desk stays light): `.desk-daily` small text 4.47:1 (#6a6a72 on #efeae0, 13.5 px); two nodes, a hair under AA.
2. **Other axe rules.** fish: `.gf-pond` has `aria-label` with no role (aria-prohibited-attr, title screen, day and night). zoomies play:
   `span[data-testid=zm-pips]` same rule. trek play: `#event-log-body` and `.ref-body` scroll but hold no focusable content
   (scrollable-region-focusable x2). Hall console game page (seen once on `#/game/atc`): `.ch-achievements` scrollable-region-focusable x1.
3. **Focus lands on invisible controls.** wump-classic: 13 distinct stops at opacity 0 (`.modal-close`, `.hud-btn`, `.action-btn`, hidden modal
   and HUD buttons that stay in the tab order on its menu). hangman-classic: one `.overlay-btn` at opacity 0. Screenshot:
   `fail-wump-classic-focus-on-invisible-control.webp` (the dashed marker is mine; the control is not drawn).
4. **The Hall's own focus ring is gone (dev server).** On every game, the strip's Back to the Hall / Game menu / sound controls show no focus
   indicator (`outline: none`), although `base.css` has `:focus-visible { outline: 3px solid var(--ug-focus) }`. Cause, confirmed by removing the sheets
   in the page: `games/adventure/src/ui/styles.css` and `games/phantasia/src/ui/styles.css` (loaded by the Hall's catalog) carry unscoped
   `:focus { outline: none }` and `:focus-visible { outline: 3px solid var(--focus) }`, and `--focus` is only defined inside the games' own
   roots, so in the Hall the declaration is invalid at computed-value time and the outline resets to `none`. This hits the Hall home and game pages
   too (the quests pill, the Back link). With those sheets removed the ring returns (3px solid #3f3fd6). Not tested on a production build.
   Screenshot: `fail-hall-focus-ring-missing.webp` (dashed marker is mine). Game-side focus rings were fine in all games that loaded.
5. **worm-classic hangs WSL Chromium.** The renderer sat at 100% CPU for 14+ minutes on load (twice) and for 150 s in a guarded re-run, even with
   reduced motion, so axe, keyboard and Esc were not run. On Windows GPU Chrome it loads, but its game menu runs at 18.8 fps median at 1920x1080
   (see runtime-b.md). Probable cause: the menu sits in a translucent card over the live orchard canvas (blur/backdrop work every frame). Not confirmed.
6. **Esc on the first screen.** Works (y) wherever the game has a title/menu screen signal. pom, worms, rain and hangman-classic start straight
   in play with no title screen, so Esc does nothing there; they rely on the strip's Back to the Hall.
7. **Static-audit RT items settled here.** Keyboard: no trap found in any loaded game. Hall-level pause-button-behind-modal items were not separately probed.

#### Pixel contrast (axe "incomplete" nodes, Night, 1280x720, software GL)

For the games the audit flagged `contrast RT`, each node axe could not judge was measured by hiding its text, photographing the pixels behind it and
computing the worst-case ratio of the real text colour against them. Median = typical pixel, p5 = the darkest-contrast 5% of pixels (stars, edges).
WebGL games ran in the lite look (no GPU), so pom shows a loading veil and worms' measurement read an overlay (inconclusive, ratio 1.0 on 7 of 10);
treat these as indicative only.

- pom (dark): 34 axe-incomplete nodes, 30 measured; median below AA on 2, 5th-percentile pixel below AA on 7
- worms (dark): 11 axe-incomplete nodes, 10 measured; median below AA on 7, 5th-percentile pixel below AA on 7
- rain (dark): 4 axe-incomplete nodes, 4 measured; median below AA on 0, 5th-percentile pixel below AA on 0
- sail (dark): 35 axe-incomplete nodes, 3 measured; median below AA on 0, 5th-percentile pixel below AA on 1
- trek (dark): 37 axe-incomplete nodes, 30 measured; median below AA on 2, 5th-percentile pixel below AA on 8
- hunt (dark): 22 axe-incomplete nodes, 22 measured; median below AA on 0, 5th-percentile pixel below AA on 1
- robots (dark): 28 axe-incomplete nodes, 28 measured; median below AA on 0, 5th-percentile pixel below AA on 7
- battlestar (dark): 5 axe-incomplete nodes, 5 measured; median below AA on 0, 5th-percentile pixel below AA on 1
- atc-classic (dark): 57 axe-incomplete nodes, 30 measured; median below AA on 0, 5th-percentile pixel below AA on 1
- quiz (dark): 48 axe-incomplete nodes, 30 measured; median below AA on 0, 5th-percentile pixel below AA on 30
- hangman-classic (dark): 42 axe-incomplete nodes, 30 measured; median below AA on 8, 5th-percentile pixel below AA on 8
- robots-classic (dark): 27 axe-incomplete nodes, 27 measured; median below AA on 0, 5th-percentile pixel below AA on 1
- wump-classic (dark): 24 axe-incomplete nodes, 24 measured; median below AA on 0, 5th-percentile pixel below AA on 1
- blocks-classic (dark): 27 axe-incomplete nodes, 27 measured; median below AA on 0, 5th-percentile pixel below AA on 1
- monop (dark): 33 axe-incomplete nodes, 16 measured; median below AA on 1, 5th-percentile pixel below AA on 5
- dab (dark): 28 axe-incomplete nodes, 28 measured; median below AA on 0, 5th-percentile pixel below AA on 1

Readings worth acting on: trek `Galaxy Chart` 4.40 and `⚠ override` 4.22 (10 px labels, median under 4.5); pom small caps (`Age`, `Illuminated`,
`Elongation`, 10.5 px) are 5.5 median but 3.7-4.3 over stars; hangman-classic HUD 2.61 (above). hunt, robots, battlestar, sail, rain, atc-classic,
robots-classic, wump-classic, blocks-classic, quiz (flaps, median 17) and dab showed no median under AA (monop has one glyph, `C`, at a 2.87 median; sail had only 3 measurable nodes). The Hall strip's `Esc` hint reads
2.77 at its worst pixel only.
