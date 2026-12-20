import { strengthHitBonus } from './abilities';
import { fractureBoulder } from './wands';
import type { Ctx } from './context';
import { currentFloor, emit } from './context';
import { extrasOf } from './extras';
import { fallToNextFloor } from './fall';
import { wieldedItem } from './inventory';
import { heroIsSwallowed } from './specials';
import type { Point } from './types';
import { boulderAt, dist2, indexOf } from './world';

const PIT_EFFORT = 50;
const HOLE_EFFORT = 250;
const WALL_EFFORT = 100;

/**
 * `dighole` (hack.apply.c:200): a hole in the floor. On the last floor the ground is too hard;
 * elsewhere the hole stays as a trap door and the hero falls to a random spot below unless
 * something is holding on to them.
 */
export function digHole(ctx: Ctx): void {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  if (floor.down === null) {
    emit(ctx, { type: 'nothingHappens', why: 'floorTooHard' });
    return;
  }
  floor.traps = floor.traps.filter((t) => t.x !== hero.x || t.y !== hero.y);
  floor.traps.push({ kind: 'trapDoor', x: hero.x, y: hero.y, seen: true });
  const held = extrasOf(ctx.state).heldBy;
  emit(ctx, { type: 'holeDug', at: { x: hero.x, y: hero.y }, fell: !held });
  if (held) return;
  extrasOf(ctx.state).places.trapped = null;
  fallToNextFloor(ctx);
}

function revealSquare(ctx: Ctx, at: Point): void {
  const floor = currentFloor(ctx);
  const cell = indexOf(at.x, at.y);
  if (!floor.remembered.includes(cell)) floor.remembered.push(cell);
}

/** Begins or resumes a dig at a spot (`use_pick_axe`, hack.apply.c:482); effort carries over. */
export function startDigging(ctx: Ctx, at: Point, down: boolean): void {
  const extras = extrasOf(ctx.state);
  const current = extras.dig;
  const same =
    current &&
    current.depth === ctx.state.depth &&
    current.x === at.x &&
    current.y === at.y &&
    current.down === down;
  if (!same) extras.dig = { depth: ctx.state.depth, x: at.x, y: at.y, down, effort: 0 };
}

/**
 * One turn of digging, the original's `dig` occupation (hack.apply.c:130). Returns whether the
 * work is still going: the interface keeps applying the pick-axe until it is not.
 */
export function digStep(ctx: Ctx): boolean {
  const { hero } = ctx.state;
  const extras = extrasOf(ctx.state);
  const job = extras.dig;
  const pick = wieldedItem(ctx);
  const lost =
    !job ||
    heroIsSwallowed(ctx) ||
    pick?.type !== 'tool:pick-axe' ||
    job.depth !== ctx.state.depth ||
    (job.down && (job.x !== hero.x || job.y !== hero.y)) ||
    (!job.down && dist2(job.x, job.y, hero.x, hero.y) > 2);
  if (lost || !job || !pick) {
    extras.dig = null;
    return false;
  }
  const floor = currentFloor(ctx);
  job.effort += 10 + strengthHitBonus(hero.strength) + pick.enchantment + ctx.dice.rn2(5);
  const at = { x: job.x, y: job.y };

  if (job.down) {
    if (floor.down === null) {
      emit(ctx, { type: 'nothingHappens', why: 'floorTooHard' });
      extras.dig = null;
      return false;
    }
    if (job.effort > HOLE_EFFORT) {
      extras.dig = null;
      digHole(ctx);
      return false;
    }
    if (job.effort > PIT_EFFORT && !floor.traps.some((t) => t.x === at.x && t.y === at.y)) {
      floor.traps.push({ kind: 'pit', x: at.x, y: at.y, seen: true });
      const turns = ctx.dice.rn1(4, 2);
      extras.places.trapped = { kind: 'pit', turns };
      emit(ctx, { type: 'heldByTrap', trap: 'pit', turnsLeft: turns });
      return false;
    }
    emit(ctx, { type: 'digging', at, down: true, effort: job.effort });
    return true;
  }

  if (job.effort > WALL_EFFORT) {
    extras.dig = null;
    breakThrough(ctx, at);
    return false;
  }
  const tile = floor.tiles[indexOf(at.x, at.y)];
  const room = floor.rooms.find(
    (r) => r.lx - 1 <= at.x && at.x <= r.hx + 1 && r.ly - 1 <= at.y && at.y <= r.hy + 1,
  );
  if (tile === 'wall' && room?.kind === 'shop') {
    emit(ctx, { type: 'nothingHappens', why: 'wallTooHard' });
    extras.dig = null;
    return false;
  }
  emit(ctx, { type: 'digging', at, down: false, effort: job.effort });
  return true;
}

/** The dig is through (hack.apply.c:158): a boulder falls apart, rock or a wall opens. */
function breakThrough(ctx: Ctx, at: Point): void {
  const floor = currentFloor(ctx);
  const cell = indexOf(at.x, at.y);
  const boulder = boulderAt(floor, at.x, at.y);
  const tile = floor.tiles[cell];
  if (boulder) {
    fractureBoulder(ctx, boulder.item);
    emit(ctx, { type: 'objectAffected', at, effect: 'broken' });
  } else if (tile === 'rock' || tile === 'hiddenCorridor') {
    floor.tiles[cell] = 'corridor';
    emit(ctx, { type: 'wallDug', at });
  } else if (tile === 'wall' || tile === 'hiddenDoor') {
    floor.tiles[cell] = floor.down !== null ? 'doorway' : 'floor';
    emit(ctx, { type: 'wallDug', at });
  }
  revealSquare(ctx, at);
}
