import { ORIGINAL } from '../data/original-constants';
import { createRng, type Rng } from '@usr-games/kit';
import { CELL_SIZE } from './pace';
import type { Cell, Place, RingId } from './types';

/** The original's circle: how many 125-unit bands out from the throne a point lies (`CIRCLE`). */
export function circleOf(x: number, y: number): number {
  return Math.floor(Math.hypot(x, y) / ORIGINAL.circleSize) + 1;
}

export function cellOf(x: number, y: number): Cell {
  return {
    cx: Math.floor((x + CELL_SIZE / 2) / CELL_SIZE),
    cy: Math.floor((y + CELL_SIZE / 2) / CELL_SIZE),
  };
}

/** A cell is centred on multiples of its size, so the throne sits in the middle of cell (0, 0). */
export function cellCentre(cell: Cell): { x: number; y: number } {
  return { x: cell.cx * CELL_SIZE, y: cell.cy * CELL_SIZE };
}

export function cellKey(cell: Cell): string {
  return `${cell.cx},${cell.cy}`;
}

/** The plane point at (u, v) in a cell, both 0–1, running west to east and south to north. */
export function pointIn(cell: Cell, u: number, v: number): { x: number; y: number } {
  const centre = cellCentre(cell);
  return {
    x: centre.x - CELL_SIZE / 2 + u * CELL_SIZE,
    y: centre.y - CELL_SIZE / 2 + v * CELL_SIZE,
  };
}

export function placeOf(x: number, y: number): Place {
  const cell = cellOf(x, y);
  const corner = pointIn(cell, 0, 0);
  return { cell, u: (x - corner.x) / CELL_SIZE, v: (y - corner.y) / CELL_SIZE };
}

export interface RingInfo {
  id: RingId;
  title: string;
  firstCircle: number;
  lastCircle: number;
}

const BEYOND_FIRST_CIRCLE = ORIGINAL.beyondDistance / ORIGINAL.circleSize + 1;

export const RINGS: readonly RingInfo[] = [
  { id: 'heartland', title: 'The Heartland', firstCircle: 1, lastCircle: 2 },
  { id: 'ember-wood', title: 'The Ember Wood', firstCircle: 3, lastCircle: 6 },
  { id: 'stonefold', title: 'The Stonefold', firstCircle: 7, lastCircle: 14 },
  { id: 'saltreach', title: 'The Saltreach', firstCircle: 15, lastCircle: 35 },
  { id: 'frostwall', title: 'The Frostwall', firstCircle: 36, lastCircle: 120 },
  { id: 'cinder-barrens', title: 'The Cinder Barrens', firstCircle: 121, lastCircle: 900 },
  {
    id: 'last-mile',
    title: 'The Last Mile',
    firstCircle: 901,
    lastCircle: BEYOND_FIRST_CIRCLE - 1,
  },
  {
    id: 'beyond',
    title: 'Beyond the Mist',
    firstCircle: BEYOND_FIRST_CIRCLE,
    lastCircle: Infinity,
  },
];

export function ringOfCircle(circle: number): RingId {
  return (RINGS.find((ring) => circle <= ring.lastCircle) ?? RINGS[RINGS.length - 1]!).id;
}

export function ringOf(x: number, y: number): RingId {
  if (isBeyond(x, y)) return 'beyond';
  // The corners of the plane are far by distance but short of the point of no return: still the Last Mile.
  const ring = ringOfCircle(circleOf(x, y));
  return ring === 'beyond' ? 'last-mile' : ring;
}

/** The original's marsh: circles 20 to 34, where only water creatures live. */
export function isMarsh(circle: number): boolean {
  return circle >= 20 && circle < 35;
}

export function isThrone(x: number, y: number): boolean {
  return x === 0 && y === 0;
}

/** Trading posts stand where |x| = |y| = 100·n² for n ≥ 1; with centred cells that is a cell centre. */
export function tradingPostIn(cell: Cell): { u: number; v: number } | null {
  const { x, y } = cellCentre(cell);
  if (x === 0 || Math.abs(x) !== Math.abs(y)) return null;
  const root = Math.sqrt(Math.abs(x) / 100);
  return Number.isInteger(root) ? { u: 0.5, v: 0.5 } : null;
}

/**
 * Every edge is open: all eight rings are walkable. Past the point of no return the mist pins a
 * hero's normal moves (`pinBeyond`); a crossing that would go nowhere is refused by the saga.
 */
export function exitsOf(_cell: Cell): {
  north: boolean;
  south: boolean;
  east: boolean;
  west: boolean;
} {
  return { north: true, south: true, east: true, west: true };
}

/** True from the original's point of no return: either coordinate at 1.1e6 or beyond. */
export function isBeyond(x: number, y: number): boolean {
  return Math.max(Math.abs(x), Math.abs(y)) >= ORIGINAL.beyondDistance;
}

/**
 * The original's pinning rule (`misc.c`, the move routine). Once Beyond, a normal move that would
 * bring both coordinates under the point of no return keeps the old value on the axis that was
 * past it, choosing the axis whose new value is the larger. Forced moves (a transporter, a
 * decree, a turned-away Grail touch) never call this. Returns `to` unchanged when nothing pins.
 */
export function pinBeyond(
  from: { x: number; y: number },
  to: { x: number; y: number },
): { x: number; y: number } {
  if (!isBeyond(from.x, from.y) || isBeyond(to.x, to.y)) return to;
  const limit = ORIGINAL.beyondDistance;
  const xWasBeyond = Math.abs(from.x) >= limit;
  const yWasBeyond = Math.abs(from.y) >= limit;
  const keepX = xWasBeyond && (!yWasBeyond || Math.abs(to.x) >= Math.abs(to.y));
  return keepX ? { x: from.x, y: to.y } : { x: to.x, y: from.y };
}

const HUT_SPAN_CIRCLES = 60;
const hutCache = new Map<string, Cell>();

/**
 * Where a ring's hermit lives: one hut per ring, in a cell drawn from the saga's seed. The hut
 * keeps to the inner span of its ring (at most `HUT_SPAN_CIRCLES` circles deep), so the far rings'
 * hermits can be found in a journey rather than a lifetime. Never on the Throne Hill or a post.
 */
export function hermitCell(seed: string, ring: RingId): Cell {
  const key = `${seed}:${ring}`;
  const known = hutCache.get(key);
  if (known) return known;
  const rng = createRng(`${seed}:hermit:${ring}`);
  const info = RINGS.find((entry) => entry.id === ring)!;
  let cell: Cell = { cx: 1, cy: 0 };
  for (let attempt = 0; attempt < 50; attempt++) {
    cell = ring === 'beyond' ? hutBeyond(rng) : hutWithin(info, rng);
    if (isHutSite(cell, ring)) break;
  }
  if (hutCache.size > 256) hutCache.clear();
  hutCache.set(key, cell);
  return cell;
}

function isHutSite(cell: Cell, ring: RingId): boolean {
  const centre = cellCentre(cell);
  const atHome = ringOf(centre.x, centre.y) === ring;
  return atHome && !(cell.cx === 0 && cell.cy === 0) && !tradingPostIn(cell);
}

function hutWithin(info: RingInfo, rng: Rng): Cell {
  const nearest = (info.firstCircle - 1) * ORIGINAL.circleSize;
  const farthest =
    Math.min(info.lastCircle, info.firstCircle + HUT_SPAN_CIRCLES) * ORIGINAL.circleSize;
  const distance = nearest + Math.sqrt(rng.next()) * (farthest - nearest);
  const angle = rng.next() * Math.PI * 2;
  return cellOf(Math.cos(angle) * distance, Math.sin(angle) * distance);
}

/** A hut just inside the mist: on the outer band, a few cells past the point of no return. */
function hutBeyond(rng: Rng): Cell {
  const rim = ORIGINAL.beyondDistance / CELL_SIZE;
  const along = Math.floor(rng.next() * 41) - 20;
  const out = rim + Math.floor(rng.next() * 40);
  const sign = rng.next() < 0.5 ? -1 : 1;
  return rng.next() < 0.5 ? { cx: sign * out, cy: along } : { cx: along, cy: sign * out };
}

/** The cells of all eight huts, for a map that wants to mark them once the hero has found one. */
export function hermitCells(seed: string): { ring: RingId; cell: Cell }[] {
  return RINGS.map((info) => ({ ring: info.id, cell: hermitCell(seed, info.id) }));
}
