import type { PosterHandle, PosterOptions } from '@usr-games/kit';
import { POSES } from '../play/poses';
import { paintAudience } from './audience';
import { paintBoardOnCanvas } from './board-canvas';
import { paintHost } from './host';
import { lookFor, type StudioLook } from './look';
import { paintDesk, paintLectern } from './set-pieces';
import { type Box, SOLO_LAYOUT } from './sheet';
import { paintBackdrop, paintBoardReflection, paintLights, paintSwoosh } from './studio';

/**
 * The key art: the flip board caught mid-turn, "Iron" going over and "Fe" coming up, the lights
 * chasing and Ray pointing at it. Under the Late Night Show's neon in the dark look, in the
 * Daytime Show's pastels in the light one. The framing keeps the board in the middle of whatever
 * shape the card is.
 */

/** The stage the card should show, and the part of it (the board) that must always fit. */
const FOCUS = { x: 960, y: 500, width: 1700, height: 1000 };
const MUST_FIT_WIDTH = 1060;
const BOARD_ANGLE = 124;

/** The desk screen shows the show's name in its phosphor letters. */
function paintDeskTitle(ctx: CanvasRenderingContext2D, look: StudioLook, box: Box): void {
  ctx.save();
  ctx.font = '400 78px VT323, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = look.desk.screenInk;
  ctx.shadowColor = look.desk.screenInk;
  ctx.shadowBlur = 14;
  ctx.fillText('EITHER WAY', box.x + box.width / 2, box.y + box.height / 2 + 4);
  ctx.restore();
}

export function drawPoster(canvas: HTMLCanvasElement, options: PosterOptions): PosterHandle {
  const look = lookFor(options.appearance === 'dark');
  const ctx = canvas.getContext('2d')!;
  const layout = SOLO_LAYOUT;
  const paint = (time: number) => {
    const ratio = canvas.width / Math.max(1, options.width);
    // Fill the card with the stage, cropping what does not fit, but never cropping the board.
    const scale =
      Math.min(
        Math.max(options.width / FOCUS.width, options.height / FOCUS.height),
        options.width / MUST_FIT_WIDTH,
      ) * ratio;
    const view = {
      x: FOCUS.x - canvas.width / scale / 2,
      y: FOCUS.y - canvas.height / scale / 2,
      width: canvas.width / scale,
      height: canvas.height / scale,
    };
    ctx.setTransform(scale, 0, 0, scale, -view.x * scale, -view.y * scale);
    paintBackdrop(ctx, look, layout, view);
    paintBoardReflection(ctx, look, layout);
    paintLights(ctx, look, layout, {
      time,
      chase: 1,
      targets: [
        { x: 800, y: 380 },
        { x: 960, y: 360 },
        { x: 1120, y: 380 },
      ],
      reducedMotion: !options.animate,
    });
    paintSwoosh(ctx, look, layout, 0.75);
    paintBoardOnCanvas(
      ctx,
      look,
      layout.board,
      BOARD_ANGLE,
      {
        subject: 'Elements',
        counter: '12 / 20',
        askLabel: 'Element',
        prompt: 'Iron',
        answerLabel: 'Symbol',
      },
      {
        subject: 'Elements',
        counter: '12 / 20',
        askLabel: 'Symbol',
        prompt: 'Fe',
        answerLabel: 'Element',
      },
      time * 16,
    );
    paintDesk(ctx, look, layout);
    paintDeskTitle(ctx, look, layout.deskScreen!);
    paintHost(ctx, look, {
      ...POSES.flipping,
      breath: time * 0.25,
      x: layout.host.collarX,
      y: layout.host.collarY,
      scale: layout.host.scale,
    });
    paintLectern(ctx, look, layout.lectern);
    paintAudience(ctx, look, view, { time, cheer: 0.7, reducedMotion: !options.animate });
  };
  if (!options.animate) {
    paint(2.4);
    return { stop() {} };
  }
  let stopped = false;
  let frame = 0;
  const started = performance.now();
  const tick = () => {
    if (stopped) return;
    paint(2.4 + (performance.now() - started) / 1000);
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
