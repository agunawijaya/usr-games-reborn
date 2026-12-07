# 0001 — The farm in Canvas 2D, panels in HTML

- **Status:** Accepted: the owner approved the hero frames drawn this way on 2026-12-05.
- **Date:** 2026-12-05

## Context

Oinkway draws a farmyard with two gossiping piglets, a farmer peeking from a barn, four animals
and a feed trough with dice that tumble and land. The scenes are composed on a 1920 × 1080 sheet
and must scale to any window from a laptop to a 2560 × 1440 monitor. Some things never move (the
sky, fields, barn, fence); some always move (clouds, fireflies, the lantern flames, the speech
whispers, the dice). The text a player must read (menus, questions, the plank sign's words) has
to be selectable, focusable and read by screen readers.

Three technologies were on the table: SVG, Canvas 2D and WebGL.

## Decision

- **Canvas 2D** draws the farm, the characters, the props and the dice.
- **One canvas, one sheet.** Each scene is a function of a small description of the moment
  (`src/render/scenes.ts`), drawn on the 1920 × 1080 sheet and scaled to the window by
  `src/render/view.ts`. The sky and meadow run on past the sheet's edges on tall or wide windows.
- **Painted once, copied each frame.** The still farm is painted once per size and look
  (`paintFarm`); each frame copies it and draws only what moves (`drawFarmLife`, the dice, the
  characters' idle motion).
- **Volumes from gradients and outlines.** Characters and props use the shared style in
  `src/render/characters/toon.ts`: a radial gradient lit from the upper left and a warm outline.
- **HTML panels on the same sheet.** Menus, questions, the plank sign's words, the results card
  and the settings are DOM elements in a 1920 × 1080 layer scaled exactly like the canvas
  (`src/play/stage.ts`). They stay focusable, readable and crisp.

## Why not the others

- **SVG** would keep every moving piece as a DOM node. The dice tumble, the clouds drift and the
  whispers wobble each frame; that is many nodes updated at once, and the Canvas painter already
  draws the same shapes in one pass.
- **WebGL** would add a shader pipeline for scenes that are flat, hand-painted 2D art. Nothing in
  the farm needs a camera or a 3D model, and a second renderer would only split the art.

## Consequences

- A still frame can be drawn at any moment: the hero frames, the poster and reduced motion all
  use the same painter. With reduced motion the stage draws once per change and stops the clock.
- Anything a player must read is in a DOM panel, not painted on the canvas. The canvas carries
  the decoration (speech bubbles, tiles) and the panels carry the words.
- Each look (Sunny Farm, Barn Night) is designed separately in `src/render/look.ts`. Colours are
  named there and never computed from the other look.
- The sounds are synthesised while the game runs (`src/play/sound.ts`), so the game ships no audio
  files and makes no network requests.
