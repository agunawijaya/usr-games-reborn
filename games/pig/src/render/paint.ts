/**
 * Small drawing helpers shared by the farm and its animals: paths, colour mixing and soft
 * shadows. Everything is plain Canvas 2D.
 */

export type Ctx = CanvasRenderingContext2D;

export interface Point {
  x: number;
  y: number;
}

export function layer(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}

export function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function polygon(ctx: Ctx, points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

export function ellipse(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rotation = 0,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rotation, 0, Math.PI * 2);
}

/** Mixes two `#rrggbb` colours; 0 gives `a`, 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const k = Math.max(0, Math.min(1, t));
  const channel = (shift: number) =>
    Math.round(((x >> shift) & 255) * (1 - k) + ((y >> shift) & 255) * k);
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

export function withAlpha(colour: string, alpha: number): string {
  if (colour.startsWith('rgba')) return colour.replace(/[\d.]+\)$/, `${alpha})`);
  if (colour.startsWith('rgb(')) return colour.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
  const value = parseInt(colour.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

/** A soft elliptical shadow on the ground, offset the way the light throws it. */
export function groundShadow(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number,
  colour = '#000000',
): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, rx);
  gradient.addColorStop(0, withAlpha(colour, alpha));
  gradient.addColorStop(0.7, withAlpha(colour, alpha * 0.6));
  gradient.addColorStop(1, withAlpha(colour, 0));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Fills the current path with a vertical gradient through the given stops. */
export function fillVertical(
  ctx: Ctx,
  top: number,
  bottom: number,
  stops: readonly [number, string][],
): void {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  ctx.fillStyle = gradient;
  ctx.fill();
}
