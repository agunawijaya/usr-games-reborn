import type { StudioLook } from './look';
import { alpha, linear, scatter, type Ctx } from './paint';
import type { VisibleRect } from './studio';

/**
 * The studio audience in the foreground, three rows of heads and shoulders between us and the
 * stage. Each seat is dressed once from a seed (hair, size, a few with glasses or a cap); every
 * frame only nudges them. When the room cheers, some throw their hands up.
 */

type Hair = 'short' | 'bun' | 'curls' | 'cap' | 'long' | 'ponytail' | 'bald' | 'puffs';

interface Seat {
  readonly x: number;
  readonly row: number;
  readonly size: number;
  readonly hair: Hair;
  readonly glasses: boolean;
  readonly phase: number;
  readonly cheers: boolean;
}

const ROWS = [
  { baseY: 1012, size: 21, spacing: 66, tone: 'back' },
  { baseY: 1052, size: 26, spacing: 82, tone: 'mid' },
  { baseY: 1100, size: 32, spacing: 104, tone: 'front' },
] as const;

const HAIRS: readonly Hair[] = [
  'short',
  'bun',
  'curls',
  'cap',
  'long',
  'ponytail',
  'bald',
  'puffs',
];

let cachedSeats: { key: string; seats: Seat[] } | null = null;

function seatsFor(view: VisibleRect): Seat[] {
  const key = `${Math.round(view.x)}:${Math.round(view.width)}`;
  if (cachedSeats?.key === key) return cachedSeats.seats;
  const random = scatter(4211);
  const seats: Seat[] = [];
  ROWS.forEach((row, rowIndex) => {
    const offset = rowIndex % 2 === 0 ? 0 : row.spacing / 2;
    for (
      let x = view.x - row.spacing + offset;
      x < view.x + view.width + row.spacing;
      x += row.spacing
    ) {
      seats.push({
        x: x + (random() - 0.5) * row.spacing * 0.3,
        row: rowIndex,
        size: row.size * (0.88 + random() * 0.24),
        hair: HAIRS[Math.floor(random() * HAIRS.length)]!,
        glasses: random() < 0.22,
        phase: random() * Math.PI * 2,
        cheers: random() < 0.45,
      });
    }
  });
  cachedSeats = { key, seats };
  return seats;
}

export interface AudienceState {
  readonly time: number;
  /** 0 seated and quiet, 1 on their feet cheering. */
  readonly cheer: number;
  readonly reducedMotion: boolean;
}

export function paintAudience(
  ctx: Ctx,
  look: StudioLook,
  view: VisibleRect,
  state: AudienceState,
): void {
  const seats = seatsFor(view);
  const tones = { back: look.audience.back, mid: look.audience.mid, front: look.audience.front };
  for (let row = 0; row < ROWS.length; row++) {
    const spec = ROWS[row]!;
    const colour = tones[spec.tone];
    for (const seat of seats) {
      if (seat.row !== row) continue;
      paintPerson(ctx, look, seat, spec.baseY, colour, state);
    }
  }
}

function paintPerson(
  ctx: Ctx,
  look: StudioLook,
  seat: Seat,
  baseY: number,
  colour: string,
  state: AudienceState,
): void {
  const t = state.reducedMotion ? 0 : state.time;
  const cheering = seat.cheers ? state.cheer : 0;
  const bob = Math.sin(t * (2 + cheering * 6) + seat.phase) * (1 + cheering * 5);
  const s = seat.size;
  const headY = baseY - s * 2.4 + bob - cheering * s * 0.6;
  const x = seat.x;
  ctx.save();
  ctx.fillStyle = colour;
  if (cheering > 0.2) paintRaisedArms(ctx, x, headY, s, cheering, t + seat.phase, colour);
  // Shoulders.
  ctx.beginPath();
  ctx.moveTo(x - s * 1.7, baseY + 40);
  ctx.bezierCurveTo(x - s * 1.7, headY + s * 1.5, x - s * 0.9, headY + s * 1.2, x, headY + s * 1.2);
  ctx.bezierCurveTo(
    x + s * 0.9,
    headY + s * 1.2,
    x + s * 1.7,
    headY + s * 1.5,
    x + s * 1.7,
    baseY + 40,
  );
  ctx.closePath();
  ctx.fill();
  // Neck and head.
  ctx.fillRect(x - s * 0.32, headY + s * 0.6, s * 0.64, s * 0.8);
  ctx.beginPath();
  ctx.ellipse(x, headY, s * 0.82, s * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  paintHair(ctx, seat, x, headY, s);
  if (look.audience.rim) {
    ctx.strokeStyle = look.audience.rim;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(x, headY, s * 0.84, s * 0.97, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - s * 1.55, headY + s * 1.9);
    ctx.quadraticCurveTo(x - s * 1.1, headY + s * 1.25, x - s * 0.4, headY + s * 1.2);
    ctx.moveTo(x + s * 0.4, headY + s * 1.2);
    ctx.quadraticCurveTo(x + s * 1.1, headY + s * 1.25, x + s * 1.55, headY + s * 1.9);
    ctx.stroke();
  } else {
    // By day the stage lights catch the tops of heads softly.
    ctx.fillStyle = linear(ctx, 0, headY - s, 0, headY + s * 0.2, [
      [0, alpha('#ffffff', 0.22)],
      [1, alpha('#ffffff', 0)],
    ]);
    ctx.beginPath();
    ctx.ellipse(x, headY, s * 0.82, s * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (seat.glasses) {
    // Stage light glinting off a pair of glasses seen from behind: just the arms.
    ctx.strokeStyle = alpha('#ffffff', look.dark ? 0.35 : 0.4);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.84, headY + s * 0.05);
    ctx.lineTo(x - s * 0.5, headY + s * 0.1);
    ctx.moveTo(x + s * 0.84, headY + s * 0.05);
    ctx.lineTo(x + s * 0.5, headY + s * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

function paintHair(ctx: Ctx, seat: Seat, x: number, y: number, s: number): void {
  ctx.beginPath();
  switch (seat.hair) {
    case 'bun':
      ctx.arc(x, y - s * 1.05, s * 0.42, 0, Math.PI * 2);
      break;
    case 'curls':
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1 + i / 6);
        ctx.moveTo(x + Math.cos(a) * s * 0.85 + s * 0.3, y + Math.sin(a) * s * 0.9);
        ctx.arc(x + Math.cos(a) * s * 0.85, y + Math.sin(a) * s * 0.9, s * 0.3, 0, Math.PI * 2);
      }
      break;
    case 'cap':
      ctx.ellipse(x, y - s * 0.35, s * 0.95, s * 0.62, 0, Math.PI, Math.PI * 2);
      ctx.rect(x - s * 0.4, y - s * 0.42, s * 1.5, s * 0.16);
      break;
    case 'long':
      ctx.moveTo(x - s * 0.85, y);
      ctx.quadraticCurveTo(x - s * 1.05, y + s * 1.2, x - s * 0.7, y + s * 1.55);
      ctx.lineTo(x + s * 0.7, y + s * 1.55);
      ctx.quadraticCurveTo(x + s * 1.05, y + s * 1.2, x + s * 0.85, y);
      ctx.closePath();
      break;
    case 'ponytail':
      ctx.ellipse(x + s * 0.2, y + s * 0.9, s * 0.24, s * 0.62, -0.15, 0, Math.PI * 2);
      break;
    case 'puffs':
      ctx.arc(x - s * 0.82, y - s * 0.62, s * 0.38, 0, Math.PI * 2);
      ctx.moveTo(x + s * 1.2, y - s * 0.62);
      ctx.arc(x + s * 0.82, y - s * 0.62, s * 0.38, 0, Math.PI * 2);
      break;
    case 'short':
      ctx.ellipse(x, y - s * 0.2, s * 0.9, s * 0.86, 0, Math.PI * 1.05, Math.PI * 1.95);
      break;
    default:
      return;
  }
  ctx.fill();
}

function paintRaisedArms(
  ctx: Ctx,
  x: number,
  headY: number,
  s: number,
  cheer: number,
  t: number,
  colour: string,
): void {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineWidth = s * 0.5;
  for (const side of [-1, 1]) {
    const wave = Math.sin(t * 7 + side) * 0.25;
    const sx = x + side * s * 1.1;
    const sy = headY + s * 1.6;
    const hx = sx + side * s * (0.6 + wave);
    const hy = headY - s * (1.1 + cheer * 0.9);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + side * s * 0.9, (sy + hy) / 2, hx, hy);
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(hx, hy, s * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
