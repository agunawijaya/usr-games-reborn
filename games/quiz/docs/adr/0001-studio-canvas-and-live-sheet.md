# 0001 — The studio on two canvases, the show you read and press in a live sheet

- **Status:** Accepted (the owner approved the hero frames on 2026-12-05)
- **Date:** 2026-12-05

## Context

Prompt 20 asks for a television studio drawn in code with real detail (a sunburst wall, a marquee
arch, light towers, a truss with beams, a curved desk, podiums, an audience, a host), in two looks,
and for a giant two-sided board that physically flips when the direction reverses, a clattering
split-flap category sign, and an answer screen where you type. It must hold 60 fps at 1920 × 1080,
use no raster, and be playable from the keyboard and readable by a screen reader. Questions must be
at least 40 px at 1280 × 720, verses and flags and Morse must stay sharp at any window size, and the
Hall's attract mode and key art need the same studio.

Text drawn on a canvas is not selectable, not announced, not focusable, cannot take typing, and is
resampled at every window size. A board that is only pixels cannot show a real turn with thickness
either.

## Decision

- **Two canvases for the stage.** A back canvas holds the set, the furniture, Ray and the lights; a
  front canvas holds the audience and anything that flies in front of everything (confetti). Between
  them sits the live sheet, so the audience seems to sit in front of the board.
  (`render/stage-view.ts`.)
- **A cached backdrop.** The still set (wall, sunburst, arch, towers, truss, floor) is painted once
  into an off-screen canvas, keyed by look, layout and window size. Each frame copies it, then paints
  only what moves: the reflection, the bulbs, beams and haze, the desk, Ray, the lectern, the podiums,
  and, on the front canvas, the audience. A resize or a look change clears the cache. (`paintBackdrop`
  in `render/studio.ts`.)
- **One sheet.** The studio is composed on a 1920 × 1080 sheet (`render/sheet.ts`). The canvases and
  the DOM layer share one mapping from sheet to screen, so a podium painted on the canvas and the name
  typed into the DOM line up. The sheet is fitted whole into the window and the canvas paints the
  wall and floor on past its edges, so other aspect ratios show more studio and never black bars.
- **The live sheet carries everything a player reads or presses.** The flip board is a real 3D
  box in CSS (two faces and two edges on a preserve-3d panel), so the turn shows its thickness and the
  text stays sharp and readable. The split-flap category sign, the flip button, the options, the
  verdict, the desk's answer screen, Ray's speech bubble, and every page, menu and results card
  are ordinary elements (`ui/board.ts`, `ui/flaps.ts`,
  `ui/panels.ts`, `app/screens.ts`). Pages and results go in an overlay on the same sheet. Podium
  names and scores are painted on the canvas with the podium itself (`render/set-pieces.ts`); what a
  player needs to know about an answer is also sent to a live region for screen readers. Colours
  come from the show's look as `--ew-*` custom properties (`ui/look-vars.ts`).
- **Flags are inline SVG** written as markup by `render/flags/` and put in the live sheet, titled for
  screen readers. Nothing is raster.
- **The exception is the key art.** The Hall's poster is asked for a canvas and has no live layer, so
  `render/board-canvas.ts` paints the same bezel, bulbs and enamel face of the board onto a canvas,
  turned on its axle strip by strip in perspective. It is the only place where the board is canvas.
  The attract mode does not need this: it mounts the real show.

## Consequences

- Sharp text at any size, a board that turns with real depth, focus and keyboard play that work like
  any page, and a live region for screen readers.
- Typing happens in a real `<input>` on the desk, so keyboards, input methods and paste are the
  browser's job.
- Reduced motion is a single question the show asks (`reducedMotion()`): the board lands at once,
  the sign lands on its letters, the poses change at once and the lights and audience are painted at
  time zero.
- The board's look has two implementations: DOM and CSS for the game, canvas for the poster. A change
  to the board's bezel, bulbs or face colours must be made in both `ui/quiz.css` and
  `render/board-canvas.ts`; both read the same look.
- The sheet's scale applies to the DOM as a CSS transform, so text sizes are in sheet pixels, not CSS
  pixels. The prompt is never below 60 sheet pixels, which is 40 px at 1280 × 720.
- The cache costs memory for one extra canvas per window size, and costs a repaint on resize.
- Performance has not yet been measured on the built modes; the target is 60 fps at 1920 × 1080.
