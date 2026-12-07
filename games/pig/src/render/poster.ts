import type { PosterHandle, PosterOptions } from '@usr-games/kit';
import { drawFarmLife, paintFarm } from './farm';
import { lookFor } from './look';
import type { Ctx } from './paint';
import { titleScene } from './scenes';

/**
 * The key art: Truffle whispering to a wide-eyed Pip on their hay bales, a Pig Latin bubble
 * over them and the farmer peering round the barn door. The farm is framed to cover the
 * poster whatever its shape, centred on the gossips.
 */

const FOCUS = { x: 1180, y: 600, zoom: 1.2 };

function drawFrame(
  canvas: HTMLCanvasElement,
  options: PosterOptions,
  time: number,
  still: boolean,
): void {
  const ctx = canvas.getContext('2d') as Ctx | null;
  if (!ctx) return;
  const look = lookFor(options.appearance === 'dark');
  const ratio = canvas.width / Math.max(1, options.width);
  const scale = Math.max(options.width / 1920, options.height / 1080) * FOCUS.zoom;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(
    ratio * scale,
    0,
    0,
    ratio * scale,
    ratio * (options.width / 2 - FOCUS.x * scale),
    ratio * (options.height / 2 - FOCUS.y * scale),
  );
  paintFarm(ctx, look, { bales: false });
  drawFarmLife(ctx, look, time, still);
  titleScene('latin')(ctx, look, time, still);
  if (look.dark) {
    const glow = ctx.createRadialGradient(FOCUS.x, FOCUS.y, 400, FOCUS.x, FOCUS.y, 1100);
    glow.addColorStop(0, 'rgba(0, 0, 0, 0)');
    glow.addColorStop(1, look.vignette);
    ctx.fillStyle = glow;
    ctx.fillRect(-400, -200, 2720, 1480);
  }
}

export function drawPoster(canvas: HTMLCanvasElement, options: PosterOptions): PosterHandle {
  if (!options.animate) {
    drawFrame(canvas, options, 2.2, true);
    return { stop() {} };
  }
  let stopped = false;
  let frame = 0;
  const started = performance.now();
  // The farm is painted afresh each frame here; posters are small, so this stays cheap.
  const tick = () => {
    if (stopped) return;
    drawFrame(canvas, options, 2.2 + (performance.now() - started) / 1000, false);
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
