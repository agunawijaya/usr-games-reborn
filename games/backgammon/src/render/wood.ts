import type { Rng } from '@usr-games/kit';

/**
 * Wood drawn in code: long grain lines that wander a little, the odd darker streak of figure,
 * and pores. Used for the frame, the field, the inlaid points, the bar and the study desk.
 * Everything is painted once into cached layers, never per frame.
 */

type Ctx = CanvasRenderingContext2D;

export interface GrainOptions {
  /** Grain runs along x (`'across'`) or along y (`'down'`). */
  direction: 'across' | 'down';
  colour: string;
  /** Lines per 100 px across the grain. */
  density: number;
  /** How far a line wanders, in px. */
  wander: number;
  /** Darker streaks of figure, per 100 px. */
  figure?: number;
  pores?: boolean;
}

/** Fills the current clip with grain over whatever is already there. */
export function paintGrain(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  options: GrainOptions,
  rng: Rng,
): void {
  const along = options.direction === 'across' ? w : h;
  const across = options.direction === 'across' ? h : w;
  const lines = Math.max(2, Math.round((across / 100) * options.density));
  ctx.save();
  ctx.strokeStyle = options.colour;
  ctx.lineCap = 'round';
  for (let i = 0; i < lines; i++) {
    const offset = (i + rng.float(-0.4, 0.4)) * (across / lines);
    const width = rng.float(0.5, 1.6);
    const phase = rng.float(0, Math.PI * 2);
    const wavelength = rng.float(180, 520);
    const second = rng.float(0, Math.PI * 2);
    ctx.globalAlpha = rng.float(0.35, 1);
    ctx.lineWidth = width;
    ctx.beginPath();
    const step = 14;
    for (let t = -step; t <= along + step; t += step) {
      const sway =
        Math.sin((t / wavelength) * Math.PI * 2 + phase) * options.wander +
        Math.sin(t / (wavelength * 0.37) + second) * options.wander * 0.35;
      const u = offset + sway;
      const px = options.direction === 'across' ? x + t : x + u;
      const py = options.direction === 'across' ? y + u : y + t;
      if (t === -step) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  const streaks = Math.round((across / 100) * (options.figure ?? 0));
  for (let i = 0; i < streaks; i++) {
    const offset = rng.float(0, across);
    const thickness = rng.float(3, 9);
    ctx.globalAlpha = rng.float(0.12, 0.28);
    ctx.lineWidth = thickness;
    ctx.beginPath();
    const phase = rng.float(0, Math.PI * 2);
    for (let t = 0; t <= along; t += 20) {
      const u = offset + Math.sin(t / 300 + phase) * options.wander * 1.4;
      const px = options.direction === 'across' ? x + t : x + u;
      const py = options.direction === 'across' ? y + u : y + t;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  if (options.pores) {
    ctx.fillStyle = options.colour;
    const count = Math.round((w * h) / 900);
    for (let i = 0; i < count; i++) {
      ctx.globalAlpha = rng.float(0.2, 0.6);
      const px = x + rng.float(0, w);
      const py = y + rng.float(0, h);
      if (options.direction === 'across') ctx.fillRect(px, py, rng.float(2, 6), 0.8);
      else ctx.fillRect(px, py, 0.8, rng.float(2, 6));
    }
  }
  ctx.restore();
}

/** A soft light across a surface: brighter towards the light, darker away from it. */
export function paintSheen(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  light: string,
  dark: string,
): void {
  const gradient = ctx.createLinearGradient(x, y, x + w * 0.6, y + h);
  gradient.addColorStop(0, light);
  gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(1, dark);
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, w, h);
}

export function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function layer(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}
