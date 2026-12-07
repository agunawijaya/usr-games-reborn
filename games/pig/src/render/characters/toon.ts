import type { Ctx } from '../paint';

/**
 * The farm's drawing style: soft volumes (a radial gradient lit from the upper left), a warm
 * dark outline, and the same eyes for every animal so they read as one cast. Night versions of
 * each colour are chosen by hand in each character's palette, not computed.
 */

export interface Volume {
  light: string;
  base: string;
  deep: string;
}

/** Fills the current path as a lit volume and outlines it. */
export function shade(
  ctx: Ctx,
  volume: Volume,
  cx: number,
  cy: number,
  r: number,
  outline: string,
  width: number,
): void {
  const gradient = ctx.createRadialGradient(
    cx - r * 0.35,
    cy - r * 0.4,
    r * 0.05,
    cx,
    cy,
    r * 1.15,
  );
  gradient.addColorStop(0, volume.light);
  gradient.addColorStop(0.55, volume.base);
  gradient.addColorStop(1, volume.deep);
  ctx.fillStyle = gradient;
  ctx.fill();
  if (width > 0) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/** Lids for sly or sleepy looks are drawn over an open eye with `lid`. */
export type Eyes = 'open' | 'wide' | 'closed' | 'happy';

/**
 * One eye: a glossy dark eye with two catch-lights, lids for the mood. `look` (−1 to 1) moves
 * the pupil sideways; `size` is the eye's height.
 */
export function eye(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  mood: Eyes,
  look: number,
  ink: string,
  outline: string,
): void {
  const w = size * 0.72;
  const h = size;
  if (mood === 'happy' || mood === 'closed') {
    // A happy squint is an arch; a closed eye a gentle downward curve.
    ctx.strokeStyle = outline;
    ctx.lineWidth = size * 0.16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mood === 'happy') ctx.arc(x, y + h * 0.15, w * 0.62, Math.PI * 1.1, Math.PI * 1.9);
    else ctx.arc(x, y - h * 0.15, w * 0.6, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    return;
  }
  const scale = mood === 'wide' ? 1.15 : 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.62 * scale, h * 0.58 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  const px = x + look * w * 0.18;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(
    px,
    y + h * 0.04,
    w * 0.46 * (mood === 'wide' ? 0.8 : 1),
    h * 0.46 * (mood === 'wide' ? 0.85 : 1),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px - w * 0.14, y - h * 0.16, h * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px + w * 0.16, y + h * 0.16, h * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = size * 0.08;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.62 * scale, h * 0.58 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** The upper lid drawn over an eye in the skin colour, with a curved rim, for sly looks. */
export function lid(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  cover: number,
  skin: string,
  outline: string,
): void {
  const w = size * 0.72;
  const h = size;
  const rim = y - h * 0.6 + h * cover * 1.2;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.66, h * 0.62, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(x - w, y - h);
  ctx.lineTo(x + w, y - h);
  ctx.lineTo(x + w, rim - h * 0.08);
  ctx.quadraticCurveTo(x, rim + h * 0.14, x - w, rim - h * 0.08);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = outline;
  ctx.lineWidth = size * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.7, rim - h * 0.06);
  ctx.quadraticCurveTo(x, rim + h * 0.12, x + w * 0.7, rim - h * 0.06);
  ctx.stroke();
}

/** A soft round blush on a cheek. */
export function blush(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  colour: string,
  strength: number,
): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, colour.replace(/[\d.]+\)$/, `${0.55 * strength})`));
  gradient.addColorStop(1, colour.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
}
