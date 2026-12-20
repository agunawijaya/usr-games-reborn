import type { PosterHandle, PosterOptions } from '@usr-games/kit';
import { positionFrom } from '../engine/board';
import { simulateThrow, type Throw, throwDuration } from './dice';
import { diceArea } from './layout';
import { lookFor } from './look';
import { emptyScene, TableView } from './scene';

/**
 * The key art: two dice mid-tumble over the board, at lamplight in the study (dark) or in the
 * café's window light (light). The table is drawn off the page with the game's own renderer,
 * then the dice's half of the board is framed to cover the poster whatever its shape.
 */

/** The part of the 1920 × 1080 sheet the poster frames: your home board, where the dice land. */
const FOCUS = { x: 760, y: 150, w: 820, h: 780 };

const POSITION = positionFrom(
  { 24: 1, 21: 1, 13: 4, 8: 2, 6: 4, 5: 2, 4: 1 },
  { 24: 2, 13: 4, 8: 3, 7: 2, 6: 3, 3: 1 },
);

function drawFrame(
  target: HTMLCanvasElement,
  view: TableView,
  roll: Throw,
  options: PosterOptions,
  time: number,
): void {
  const ctx = target.getContext('2d');
  if (!ctx) return;
  view.render({
    ...emptyScene(lookFor(options.appearance === 'dark'), POSITION),
    time,
    dice: { roll, side: 0, time, used: [false, false] },
    cube: { value: 2, owner: 0, offer: 0 },
  });
  // Cover: the focus box scaled to fill the poster, centred, cropped on the long side.
  const source = view.canvas;
  const perSheet = source.width / 1920;
  const cover = Math.max(target.width / FOCUS.w, target.height / FOCUS.h);
  const w = target.width / cover;
  const h = target.height / cover;
  const x = FOCUS.x + (FOCUS.w - w) / 2;
  const y = FOCUS.y + (FOCUS.h - h) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(
    source,
    x * perSheet,
    y * perSheet,
    w * perSheet,
    h * perSheet,
    0,
    0,
    target.width,
    target.height,
  );
}

export function drawPoster(canvas: HTMLCanvasElement, options: PosterOptions): PosterHandle {
  // Draw the sheet just large enough that the framed part is sharp on this poster.
  const cover = Math.max(canvas.width / FOCUS.w, canvas.height / FOCUS.h);
  const view = TableView.offscreen(1920, 1080, Math.min(2.5, Math.max(0.5, cover)));
  const throwFor = (n: number) => {
    const layout = view.layout;
    return simulateThrow(
      [6, 4 + (n % 2)],
      diceArea(layout, 0),
      layout.unit * 0.7,
      'bottom',
      `poster:${options.seed}:${n}`,
    );
  };
  let roll = throwFor(0);
  if (!options.animate) {
    drawFrame(canvas, view, roll, options, 0.17);
    return { stop() {} };
  }
  let stopped = false;
  let frame = 0;
  let throws = 0;
  let started = performance.now();
  const tick = () => {
    if (stopped) return;
    const time = (performance.now() - started) / 1000;
    // Throw, let the dice rest a moment, and throw again.
    if (time > throwDuration(roll) + 1.6) {
      roll = throwFor(++throws);
      started = performance.now();
    }
    drawFrame(canvas, view, roll, options, Math.min(time, throwDuration(roll) + 2));
    frame = requestAnimationFrame(tick);
  };
  tick();
  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
    },
  };
}
