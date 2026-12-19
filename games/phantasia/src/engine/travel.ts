import type { Adventurer, Cell, Place, SceneCreature } from './types';
import { hoursPerCell } from './clock';
import { wanderingChance } from './encounters';
import { maxMove } from './adventurer';
import { LEG_RISK, MIN_LEG_UNITS, RESTS_PER_REST, RISK_LEGS_CAP } from './pace';
import { pointIn } from './world';

export type Edge = 'north' | 'south' | 'east' | 'west';

export interface WalkPlan {
  /** Cell widths covered by the whole walk. */
  distance: number;
  /** Hours for the whole walk; if a creature notices you, the saga charges only the part walked. */
  hours: number;
  wanderingChance: number;
  /** The first creature along the path to notice you, and how far along (0–1) it does. */
  noticedBy: { creature: string; at: number } | null;
}

/** Where a straight segment first comes within `radius` of a point, as a fraction of its length. */
function firstContact(
  from: { u: number; v: number },
  to: { u: number; v: number },
  point: { u: number; v: number },
  radius: number,
): number | null {
  const du = to.u - from.u;
  const dv = to.v - from.v;
  const startU = from.u - point.u;
  const startV = from.v - point.v;
  const a = du * du + dv * dv;
  const b = 2 * (startU * du + startV * dv);
  const c = startU * startU + startV * startV - radius * radius;
  if (c <= 0) return 0;
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;
  const at = (-b - Math.sqrt(discriminant)) / (2 * a);
  return at >= 0 && at <= 1 ? at : null;
}

function firstNoticing(
  from: { u: number; v: number },
  to: { u: number; v: number },
  creatures: readonly SceneCreature[],
  cleared: readonly string[],
): WalkPlan['noticedBy'] {
  let found: WalkPlan['noticedBy'] = null;
  for (const creature of creatures) {
    if (cleared.includes(creature.id)) continue;
    const at = firstContact(from, to, creature, creature.notice);
    if (at !== null && (!found || at < found.at)) found = { creature: creature.id, at };
  }
  return found;
}

export function walkPlan(
  from: Place,
  to: { u: number; v: number },
  level: number,
  creatures: readonly SceneCreature[],
  cleared: readonly string[],
): WalkPlan {
  const distance = Math.hypot(to.u - from.u, to.v - from.v);
  return {
    distance,
    hours: distance * hoursPerCell(level),
    wanderingChance: wanderingChance(distance),
    noticedBy: distance < 1e-9 ? null : firstNoticing(from, to, creatures, cleared),
  };
}

/** The spot just inside the opposite edge of the neighbouring cell, keeping the other coordinate. */
export function crossingTarget(place: Place, edge: Edge): Place {
  const { cell, u, v } = place;
  switch (edge) {
    case 'north':
      return { cell: { cx: cell.cx, cy: cell.cy + 1 }, u, v: 0.04 };
    case 'south':
      return { cell: { cx: cell.cx, cy: cell.cy - 1 }, u, v: 0.96 };
    case 'east':
      return { cell: { cx: cell.cx + 1, cy: cell.cy }, u: 0.04, v };
    case 'west':
      return { cell: { cx: cell.cx - 1, cy: cell.cy }, u: 0.96, v };
  }
}

/** The cells a straight journey passes through, in order, not counting the start (a grid line walk). */
export function journeyCells(from: Cell, to: Cell): Cell[] {
  const dx = to.cx - from.cx;
  const dy = to.cy - from.cy;
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const spanX = Math.abs(dx);
  const spanY = Math.abs(dy);
  const cells: Cell[] = [];
  let cx = from.cx;
  let cy = from.cy;
  let doneX = 0;
  let doneY = 0;
  while (doneX < spanX || doneY < spanY) {
    // Compares how far along each axis the line is at the next cell edge; a tie steps diagonally.
    const lean = (1 + 2 * doneX) * spanY - (1 + 2 * doneY) * spanX;
    if (lean <= 0 && doneX < spanX) {
      cx += stepX;
      doneX++;
    }
    if (lean >= 0 && doneY < spanY) {
      cy += stepY;
      doneY++;
    }
    cells.push({ cx, cy });
  }
  return cells;
}

export function journeyHours(cells: readonly Cell[], level: number): number {
  return cells.length * hoursPerCell(level);
}

export type RestingHero = Pick<Adventurer, 'energy' | 'maxEnergy' | 'shield' | 'level' | 'mana'>;

/** The original's rest, repeated `RESTS_PER_REST` times. The wandering chance is the saga's to roll. */
export function restResult(hero: RestingHero, circle: number): { energy: number; mana: number } {
  const ceiling = hero.maxEnergy + hero.shield;
  let { energy, mana } = hero;
  for (let rest = 0; rest < RESTS_PER_REST; rest++) {
    energy = Math.min(energy + ceiling / 15 + hero.level / 3 + 2, ceiling);
    mana += (circle + hero.level) / 4;
  }
  return { energy, mana };
}

/** Where a journey comes into its last cell: the scene's south side, never on top of its middle. */
export const ARRIVAL = { u: 0.5, v: 0.12 } as const;

/** What a far journey will cost and risk, for the map to show before the person commits. */
export interface JourneyPlan {
  /** Straight-line distance from where the hero stands to the arrival point, in plane units. */
  distance: number;
  /** How far one leg goes: the original's move length, and never less than one scene cell. */
  legUnits: number;
  legs: number;
  /** Hours for the whole journey: one cell's walking time per leg. */
  hours: number;
  /** The chance that something on the road stops the journey once (0 to 1). */
  interruptChance: number;
}

/** The length of one leg for a hero of this level (the original's `MAXMOVE`, at least a cell). */
export function legUnits(level: number): number {
  return Math.max(MIN_LEG_UNITS, maxMove(level));
}

/** The chance a journey of `legs` legs is interrupted: 1 - 0.8^min(legs, 5). */
export function interruptChance(legs: number): number {
  return 1 - Math.pow(1 - LEG_RISK, Math.min(legs, RISK_LEGS_CAP));
}

export function journeyPlan(from: { x: number; y: number }, level: number, to: Cell): JourneyPlan {
  const target = pointIn(to, ARRIVAL.u, ARRIVAL.v);
  const distance = Math.hypot(target.x - from.x, target.y - from.y);
  const length = legUnits(level);
  const legs = distance < 1e-9 ? 0 : Math.ceil(distance / length);
  return {
    distance,
    legUnits: length,
    legs,
    hours: legs * hoursPerCell(level),
    interruptChance: legs === 0 ? 0 : interruptChance(legs),
  };
}
