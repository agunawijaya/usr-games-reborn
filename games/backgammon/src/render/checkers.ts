import { createRng, type Rng } from '@usr-games/kit';
import type { Side } from '../engine/board';
import type { CheckerLook, Look } from './look';
import { layer, roundedRect } from './wood';

/**
 * The checkers, painted once per size and look and copied every frame. Seen from above with
 * the light high to one side: a rim shows as a crescent below the face, the face carries the
 * glaze (soft speckles in the café) or the polish (veins in the study), and the player's
 * checkers have a ring set into the face so ownership never rests on colour alone. Each side
 * has a few variants, so a stack does not look stamped.
 */

type Ctx = CanvasRenderingContext2D;

const VARIANTS = 5;

export class CheckerSprites {
  private readonly sprites: HTMLCanvasElement[][];
  private readonly shadow: HTMLCanvasElement;
  readonly size: number;

  constructor(
    readonly look: Look,
    diameter: number,
    readonly scale: number,
  ) {
    this.size = diameter;
    this.sprites = ([0, 1] as const).map((side) =>
      Array.from({ length: VARIANTS }, (_, variant) =>
        paintChecker(
          look,
          side === 0 ? look.checkers.you : look.checkers.rival,
          diameter,
          scale,
          createRng(`checker-${look.id}-${side}-${variant}`),
        ),
      ),
    );
    this.shadow = paintShadow(diameter, scale);
  }

  matches(look: Look, diameter: number, scale: number): boolean {
    return look === this.look && Math.abs(diameter - this.size) < 0.5 && scale === this.scale;
  }

  /** Draws a checker centred on (x, y); `lift` (0–1) raises it off the board. */
  draw(ctx: Ctx, side: Side, variant: number, x: number, y: number, lift = 0): void {
    const sprite = this.sprites[side]![variant % VARIANTS]!;
    const d = this.size;
    const pad = d * 0.35;
    const grow = 1 + lift * 0.08;
    const shadow = this.look.castShadow;
    // The shadow falls away from the light, further and softer as the checker rises.
    const offset = 1 + lift * 4.5;
    const shadowSize = d * 1.5 * (1 + lift * 0.3);
    ctx.globalAlpha = Math.min(1, shadow.alpha * 2.2) * (1 - lift * 0.4);
    ctx.drawImage(
      this.shadow,
      x + shadow.dx * 0.3 * offset - shadowSize / 2,
      y + shadow.dy * 0.3 * offset - shadowSize / 2,
      shadowSize,
      shadowSize,
    );
    ctx.globalAlpha = 1;
    const size = (d + pad * 2) * grow;
    ctx.drawImage(sprite, x - size / 2, y - size / 2 - lift * d * 0.12, size, size);
  }

  /** A borne-off checker standing on edge in the tray: a slab seen from above. */
  drawSlab(ctx: Ctx, side: Side, x: number, y: number, width: number, thickness: number): void {
    const look = side === 0 ? this.look.checkers.you : this.look.checkers.rival;
    ctx.save();
    const body = ctx.createLinearGradient(x - width / 2, 0, x + width / 2, 0);
    body.addColorStop(0, look.rimDeep);
    body.addColorStop(0.3, look.face[0]);
    body.addColorStop(0.7, look.face[1]);
    body.addColorStop(1, look.rimDeep);
    ctx.fillStyle = body;
    roundedRect(ctx, x - width / 2, y - thickness / 2, width, thickness * 0.92, thickness * 0.4);
    ctx.fill();
    if (look.ring) {
      ctx.fillStyle = look.ring;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(x - width * 0.32, y - thickness * 0.08, width * 0.64, thickness * 0.16);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - width / 2 + 1, y + thickness * 0.38, width - 2, thickness * 0.08);
    ctx.restore();
  }
}

/** A soft round shadow, dark under the checker and fading out past its edge. */
function paintShadow(d: number, scale: number): HTMLCanvasElement {
  const full = d * 1.5;
  const canvas = layer(full * scale, full * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  const gradient = ctx.createRadialGradient(
    full / 2,
    full / 2,
    d * 0.3,
    full / 2,
    full / 2,
    full / 2,
  );
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  gradient.addColorStop(0.6, 'rgba(0, 0, 0, 0.32)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, full, full);
  return canvas;
}

function paintChecker(
  look: Look,
  checker: CheckerLook,
  d: number,
  scale: number,
  rng: Rng,
): HTMLCanvasElement {
  const pad = d * 0.35;
  const full = d + pad * 2;
  const canvas = layer(full * scale, full * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  const cx = full / 2;
  const cy = full / 2;
  const r = d / 2;
  const lift = r * 0.1;

  // The rim: the checker's edge, seen as a crescent below and to the right of the face.
  const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, checker.rim);
  rim.addColorStop(1, checker.rimDeep);
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // The face.
  const fx = cx - lift * 0.35;
  const fy = cy - lift;
  const fr = r * 0.93;
  const face = ctx.createRadialGradient(fx - fr * 0.4, fy - fr * 0.45, fr * 0.1, fx, fy, fr * 1.05);
  face.addColorStop(0, checker.face[0]);
  face.addColorStop(0.55, checker.face[1]);
  face.addColorStop(1, checker.face[2]);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(fx, fy, fr, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(fx, fy, fr, 0, Math.PI * 2);
  ctx.clip();
  if (look.dark) paintVeins(ctx, fx, fy, fr, checker, rng);
  else paintSpeckles(ctx, fx, fy, fr, checker, rng);
  ctx.restore();

  // A shallow lip round the face edge.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = Math.max(0.8, r * 0.05);
  ctx.beginPath();
  ctx.arc(fx, fy, fr * 0.96, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.arc(fx, fy, fr * 0.96, Math.PI * -0.05, Math.PI * 0.75);
  ctx.stroke();

  if (checker.ring && checker.ringDeep) paintRing(ctx, fx, fy, fr, checker.ring, checker.ringDeep);

  // The glint.
  const glint = ctx.createRadialGradient(
    fx - fr * 0.42,
    fy - fr * 0.48,
    0,
    fx - fr * 0.42,
    fy - fr * 0.48,
    fr * 0.55,
  );
  glint.addColorStop(0, checker.shine);
  glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glint;
  ctx.beginPath();
  ctx.ellipse(fx - fr * 0.38, fy - fr * 0.44, fr * 0.5, fr * 0.34, -0.6, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

/** Ceramic: fine speckles in the glaze, a few larger ones. */
function paintSpeckles(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  checker: CheckerLook,
  rng: Rng,
): void {
  ctx.fillStyle = checker.fleck;
  const count = Math.round(r * 3.2);
  for (let i = 0; i < count; i++) {
    const angle = rng.float(0, Math.PI * 2);
    const distance = Math.sqrt(rng.next()) * r;
    const size = rng.chance(0.08) ? rng.float(0.9, 1.6) : rng.float(0.3, 0.75);
    ctx.globalAlpha = checker.fleckAlpha * rng.float(0.4, 1);
    ctx.beginPath();
    ctx.arc(
      cx + Math.cos(angle) * distance,
      cy + Math.sin(angle) * distance,
      size * (r / 30),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Polished stone: soft veins that wander across the face. */
function paintVeins(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  checker: CheckerLook,
  rng: Rng,
): void {
  ctx.strokeStyle = checker.fleck;
  ctx.lineCap = 'round';
  const veins = rng.int(3, 5);
  for (let v = 0; v < veins; v++) {
    ctx.globalAlpha = checker.fleckAlpha * rng.float(0.35, 0.9);
    ctx.lineWidth = rng.float(0.4, 1.4) * (r / 30);
    let x = cx + rng.float(-r, r);
    let y = cy - r;
    let heading = rng.float(Math.PI * 0.3, Math.PI * 0.7);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 14; s++) {
      heading += rng.float(-0.45, 0.45);
      x += Math.cos(heading) * r * 0.18;
      y += Math.sin(heading) * r * 0.18;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The ownership ring: a groove with the ring colour laid into it. */
function paintRing(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  colour: string,
  deep: string,
): void {
  const ringRadius = r * 0.6;
  const width = Math.max(1.4, r * 0.13);
  ctx.lineWidth = width + Math.max(1, r * 0.05);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.02, ringRadius, 0, Math.PI * 2);
  ctx.stroke();
  const fill = ctx.createLinearGradient(
    cx - ringRadius,
    cy - ringRadius,
    cx + ringRadius,
    cy + ringRadius,
  );
  fill.addColorStop(0, colour);
  fill.addColorStop(1, deep);
  ctx.lineWidth = width;
  ctx.strokeStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.6, width * 0.25);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius - width * 0.25, Math.PI * 1.0, Math.PI * 1.6);
  ctx.stroke();
}
