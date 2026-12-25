# C2 Consolidation: final report

Finished 2026-12-25. The audit is in [`AUDIT.md`](AUDIT.md), the look fixes in
[`CHECKPOINT-2.md`](CHECKPOINT-2.md) (approved by the owner on 2026-12-24).

## In short

- Audit: 306 of 480 cells passed before C2, 381 pass now. Failures went from 27 to 12, partial cells
  from 99 to 39.
- Every row planned for C2 in `docs/KNOWN-ISSUES.md` is closed except #12, which skips cleanly.
- Three silent games have sound; Selene, Abyssal Worms and Rain on Still Water have a light look.
- The progression model is generated from the manifests, so it can no longer drift.

## Tests

Run on the owner's laptop (WSL) on 2026-12-24 and 25.

| Run                              | Result                                                                                                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                     | All eleven checks passed; 4,183 unit tests passed, 36 skipped. The provenance check found no originals on the machine and looked only at the attribution files |
| `pnpm build`                     | Passed. The one notice is Robots' own Vite saying its chunk is larger than 500 KB                                                                              |
| Hall browser suite, once in full | 289 passed, 2 skipped, 1 failed: the focus race in Console Home listed below, fixed after that run and then passed 12 times out of 12                          |
| Browser suites of all 40 games   | 27 passed the first time. The other 13 had failures, each fixed and rerun until it passed: the failed tests, not always the whole suite again                  |

Specs that only write pictures were left out. Of the 13, three were real faults (Trek, Escape the
Gallows, Chain Letter), four never had their Hall started because of how the run was launched, Pied
Type's configuration named a wrong path, and five were tests that were out of date or too quick for
a slow renderer.

## Issues fixed

| Issue                                  | What changed                                                                                                                                                   | Files                                                                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| #51, #54, #57–#65                      | The model of the collection is generated from the manifests                                                                                                    | `packages/kit/src/progression/sim/collection.ts`, `collection.generated.json`, `scripts/sim-collection.ts`, `scripts/catalog.test.ts`         |
| #45, #17, trek's share of #6, #13, #23 | Hall sound, motion and pause; closed panels leave the Tab order; Tab-focused buttons answer Enter and Space                                                    | `games/trek/app/src/hall.js`, `main.js`, `audio.js`, `app/index.html`                                                                         |
| #18, #24, #42, #66                     | A way to a new battle after “Look around”; a question before a battle or lesson is lost; the menu comes first for Tab; the School's suite joins the normal run | `games/sail/app/index.html`, `app/src/main.js`, `career/report.js`, `school/page.js`, `ui/menu.js`, `games/sail/e2e/`, `playwright.config.ts` |
| #19, #25, #41                          | The command line lets focus out to the strip; clear labels; end dialog with the Hall's ways out; a question before `quit`                                      | `games/battlestar/app/index.html`, `app/src/ui/app.js`, `ui/styles.css`, `hall.js`                                                            |
| #33, #39                               | No invisible focus stops; the scene follows the Hall's reduced motion                                                                                          | `games/wump-classic/app/index.html`, `app/src/hall.mjs`, `desk.css`                                                                           |
| #34                                    | The match and the hum stop for the Hall's pause                                                                                                                | `games/hunt/app/src/hall.js`, `main.js`                                                                                                       |
| #36                                    | The first opening honours the Hall's motion                                                                                                                    | `games/robots/app/src/App.tsx`, `hall.ts`, `ui/*.css`                                                                                         |
| #37                                    | The Hall's motion choice wins over the system's                                                                                                                | `hall.js` and the page CSS of robots, pom, worms, rain, sail, battlestar                                                                      |
| #40, #43                               | The sound package waits for the player; Selene's timelapse stops for a pause                                                                                   | `games/rain/app/src/hall.js`, `main.js`; `games/pom/app/src/hall.js`, `ui/app.js`                                                             |
| #44                                    | The build warning is gone                                                                                                                                      | `games/atc/src/app/app.ts`                                                                                                                    |
| #49                                    | The room card keeps clear of the toasts                                                                                                                        | `games/wump/src/ui/wump.css`, `src/app/app.ts`, `src/play/session.ts`                                                                         |
| #30                                    | The dev server sees new and changed manifests                                                                                                                  | `scripts/lib/catalog-dev-plugin.ts`, `hosted-dev-plugin.ts`                                                                                   |
| #52                                    | Touch controls in the port's own look                                                                                                                          | `games/blocks-classic/app/index.html`, `app/src/desk.mjs`                                                                                     |
| #50, #53, #56                          | Synthesised sound; a pause card in Talon's Shadow; a start, pause and end card in Escape the Gallows                                                           | `sound.mjs`, `synth.mjs`, `hall.mjs` and the page of `snake-classic`, `blocks-classic`, `hangman-classic`                                     |

From the audit, without an issue number:

- **Escape on sub-pages** steps back instead of opening the pause sheet: `context.setScreen` in
  `packages/kit/src/contract/contract.ts`, `apps/hall/src/core/player/` and one call per native game.
- **A question before progress is lost**, through one shared dialog (`context.confirm`).
- **The Hall's focus rings** survive Underfold and Ringward; `scripts/css-scope.test.ts` guards it.
- **Contrast** on the first screens of worm, blocks, letters, hangman, hangman-classic and
  snake-classic.
- **Light looks** for pom, worms and rain (`palette.js`, `looks.js`, `look.js`, shaders and CSS).
- **Loops that ran while paused** in figurehead, letters, gomoku, lightkeeper and phantasia; hack
  follows the Hall's volume and mute.
- **Credits** for three.js, fonts and the native games in `CREDITS.md` and `LICENSES/FONTS.md`.
- **Red checks**: lint, types and the words guard.

Found by the browser tests at the end:

- **The Hall froze while posters were painted.** Every card painted its game's poster at once, and
  Deepwick builds a whole scene for its own. The Hall now paints one poster per idle moment, and
  only for cards near the screen (`apps/hall/src/core/art/art.ts`); Deepwick's noise textures are
  faster with identical output (`games/hack/src/render/textures/noise.ts`). Going from the Holo
  album to the Machine Room took over 45 seconds in the test browser and now takes 1.9. Deepwick's
  own card still costs about 10 seconds when it comes on screen (#67).
- **Trek ignored Enter** when a button still had the focus, a slip in this consolidation's own
  keyboard fix (`games/trek/app/src/main.js`).
- **Escape the Gallows paused when the player guessed P**, a slip in its new pause card. Only Escape
  and the button pause now (`games/hangman-classic/app/index.html`).
- **The Hall took the focus off a hosted game's first button** when the game finished loading. It
  gives it back now (`apps/hall/src/core/player/hosted-session.ts`).
- **A sheet closed within its first frame lost the focus** in Console Home. It returns to the button
  that opened it (`apps/hall/src/styles/console/overlay.ts`).
- **Toasts reached a letter cube in Chain Letter at 1280 pixels.** On a small desktop they are at
  most 340 pixels wide (`apps/hall/src/core/player/player.css`).

## Left open, and why

| What                                                        | Why                                                                                                  |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| #67, about 10 seconds of freeze from Deepwick               | Its poster and its title build a whole scene at once. Needs a build-time still and a build in slices |
| Nine games with one look                                    | Not in C2's scope unless the owner moves them; each needs its own art                                |
| Frame rate in Orchard Crawl, Robots and Pajamas to Paradise | Needs an investigation, likely in the art                                                            |
| #7, #15, #16, #21, #26, #31                                 | Upstream wording, kept by design or an owner decision                                                |
| #32                                                         | Upstream rules of The Rune Gates                                                                     |
| #55                                                         | Owner decision on the Machine Room's wording                                                         |
| #12                                                         | The captured frames of the original `rain` are not in the repo; the test skips and says why          |
| zoomies and signal in a pause                               | Small: drawing goes on behind the sheet, and short result timers still fire                          |

## Progression numbers

Median day on which a simulated player reaches a rank, 40 games, 60 runs:

| Player     | Rank  | Day                       |
| ---------- | ----- | ------------------------- |
| Casual     | staff | 16                        |
| Regular    | wheel | 31                        |
| Enthusiast | root  | 49 (47 to 52, fastest 45) |
| Marathon   | root  | 25 (fastest 23)           |

The owner widened the enthusiast's band for root from 50–62 days to 47–62 on 2026-12-21, instead of
changing any XP value. More in [`docs/NOTES-progression.md`](../../NOTES-progression.md).

## Bundle sizes

Before is commit 196e6a2, built in a separate copy without the poster step; after is this work.
JavaScript is gzipped.

| Part                        | Before     | After      |
| --------------------------- | ---------- | ---------- |
| First load, Console Home    | 117.3 KB   | 117.5 KB   |
| First load, Holo Collection | 117.2 KB   | 117.4 KB   |
| First load, Machine Room    | 102.6 KB   | 102.6 KB   |
| Hall, all chunks            | 2,662.5 KB | 2,666.5 KB |
| All of `dist`               | 6,452.2 KB | 6,492.4 KB |
| Talon's Shadow              | 35.4 KB    | 42.2 KB    |
| Broken Well                 | 32.4 KB    | 38.0 KB    |
| Escape the Gallows          | 87.6 KB    | 93.3 KB    |
| Abyssal Worms               | 46.5 KB    | 50.8 KB    |
| Rain on Still Water         | 37.0 KB    | 40.5 KB    |
| Selene                      | 38.8 KB    | 42.1 KB    |

The budget for a first load is 250 KB. The six games that grew most are the three that gained sound
and the three that gained a light look; every other hosted game grew by less than 3 KB.

## Trademark proposals (nothing changed)

| Rows in KNOWN-ISSUES                                                                                                                       | Proposal                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| trek: Star Trek, Klingon, Romulan, Enterprise, Federation, Starfleet                                                                       | Keep. The owner decided this on 2026-10-02                                                                                              |
| sail: Avalon Hill, Wooden Ships and Iron Men in the career deck                                                                            | Remove from the screen; the credit already stands in `CREDITS.md`                                                                       |
| sail: Star Trek, Klingon, Federation, Orion, Enterprise, Reliant, Kobayashi Maru, Voyage to the Bottom of the Sea in scenarios and nations | Rename. They are jokes from the original's scenario list, not history; the ships' numbers can stay                                      |
| sail: Hornblower, Lydia, Natividad                                                                                                         | Rename. They come from C. S. Forester's novels, not from history                                                                        |
| battlestar: Battlestar, Cylon, Galactica, Klingon, Darth Vader                                                                             | Leave until the owner decides on the port. Prompt 25 builds a separate game and keeps this one untouched, so no prompt removes them now |
| atc-classic: “Claude Opus” in the credit line                                                                                              | Move from the title screen to `CREDITS.md`                                                                                              |
| wump: “Hunt the Wumpus” on the man page and title credit                                                                                   | Keep: the owner decided this during C2 (#68)                                                                                            |

## Commands

```bash
corepack pnpm check
corepack pnpm build
corepack pnpm --filter @usr-games/hall exec playwright test
corepack pnpm exec playwright test -c games/<id>
corepack pnpm exec tsx packages/kit/src/progression/sim/report.ts 60
```

Browser tests start their own Hall with `HALL_WATCH=0`. On a Windows drive under WSL the file
watcher made each page take about 6.5 seconds; without it the same page takes 0.03 seconds.
