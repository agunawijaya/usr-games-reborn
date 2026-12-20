import { damageMonster, monsterDied, wakeUp } from './combat';
import type { Ctx } from './context';
import { canBeFrozen, currentFloor, emit, freezeHero } from './context';
import { hasProperty } from './properties';
import { damageHero, killHero } from './hero';
import { useUp } from './identify';
import { releaseHero, swallower } from './specials';
import { monsterData } from './tables';
import type { Floor, Monster, Point, RayKind, Tile } from './types';
import { HEIGHT, WIDTH } from './types';
import { monsterAt } from './world';

/**
 * The original's level-square codes (def.rm.h:67), kept because the ray rules are written in
 * terms of them: stone is empty rock, doors stop rays, and only corridors, rooms and stairs let
 * them through (`ZAP_POS`).
 */
const STONE = 0;
const POOL = 6;
const DOOR = 7;
const CORRIDOR = 8;
const ROOM = 9;
const STAIRS = 10;
const OTHER_SOLID = 1;

function squareCode(tile: Tile): number {
  switch (tile) {
    case 'rock':
      return STONE;
    case 'pool':
      return POOL;
    case 'door':
    case 'doorway':
      return DOOR;
    case 'corridor':
      return CORRIDOR;
    case 'floor':
      return ROOM;
    case 'stairsUp':
    case 'stairsDown':
      return STAIRS;
    default:
      return OTHER_SOLID;
  }
}

export function typeAt(floor: Floor, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return STONE;
  return squareCode(floor.tiles[y * WIDTH + x]!);
}

/** `ZAP_POS`: whether a beam or a ray passes through the square. */
export function letsRaysThrough(floor: Floor, x: number, y: number): boolean {
  return typeAt(floor, x, y) > DOOR;
}

const isRoomSquare = (code: number): boolean => code >= ROOM;

/** The five rays in the original's order; a monster-fired ray is the same kind. */
const RAY_KINDS: readonly RayKind[] = ['magicMissile', 'fire', 'sleep', 'cold', 'death'];

const UNDEAD = 'ZVW ';

/** `zhit` (hack.zap.c:625): what a ray does to a monster; returns the damage. */
function rayDamageToMonster(ctx: Ctx, monster: Monster, ray: number): number {
  const symbol = monsterData(monster.kind).symbol;
  let damage = 0;
  switch (ray) {
    case 0:
      damage = ctx.dice.d(2, 6);
      break;
    case 1:
      if ('Dg'.includes(symbol)) break;
      damage = ctx.dice.d(6, 6);
      if ('YF'.includes(symbol)) damage += 7;
      break;
    case 2:
      monster.frozen = true;
      break;
    case 3:
      if ('YFgf'.includes(symbol)) break;
      damage = ctx.dice.d(6, 6);
      if (symbol === 'D') damage += 7;
      break;
    case 4:
      if (UNDEAD.includes(symbol)) break;
      damage = monster.hp + 1;
      break;
    default:
      break;
  }
  monster.hp -= damage;
  return damage;
}

/** `burn_scrolls` (hack.zap.c:736): a fire ray reaching the hero may set the scrolls alight. */
function burnScrolls(ctx: Ctx): void {
  const scrolls = ctx.state.hero.inventory.filter((i) => i.type.startsWith('scroll:'));
  for (const scroll of scrolls) useUp(ctx, scroll);
  if (scrolls.length > 0) damageHero(ctx, scrolls.length > 1 ? scrolls.length : 1, 'other');
}

/** Bounce off a wall, picking the new direction from the neighbouring squares (hack.zap.c:553). */
function bounceOffWall(
  ctx: Ctx,
  floor: Floor,
  at: Point,
  direction: { dx: number; dy: number },
): void {
  const { dx, dy } = direction;
  if (dx === 0 || dy === 0 || ctx.dice.rn2(20) === 0) {
    direction.dx = -dx;
    direction.dy = -dy;
    return;
  }
  let bounce = 0;
  const above = typeAt(floor, at.x, at.y - dy);
  if (above > DOOR && (isRoomSquare(above) || letsRaysThrough(floor, at.x + dx, at.y - dy))) {
    bounce = 1;
  }
  const behind = typeAt(floor, at.x - dx, at.y);
  if (behind > DOOR && (isRoomSquare(behind) || letsRaysThrough(floor, at.x - dx, at.y + dy))) {
    if (!bounce || ctx.dice.rn2(2) !== 0) bounce = 2;
  }
  if (bounce === 0) {
    direction.dx = -dx;
    direction.dy = -dy;
  } else if (bounce === 1) {
    direction.dy = -dy;
  } else {
    direction.dx = -dx;
  }
}

/**
 * `buzz` (hack.zap.c:482): a ray travels seven to thirteen squares, bounces off walls and rock,
 * and may hit the hero and any number of creatures on the way. `type` is 0 to 4 for the hero's
 * magic missile, fire, sleep, cold and death; for a creature's breath or spell it is the negative
 * of that number (`-1` is a dragon's fire, which never hurts another dragon).
 */
export function buzz(
  ctx: Ctx,
  type: number,
  from: Point,
  dx: number,
  dy: number,
  by: 'hero' | number,
): void {
  const floor = currentFloor(ctx);
  const ray = Math.abs(type);
  const kind: RayKind = type === -1 ? 'dragonFire' : RAY_KINDS[ray]!;
  const fromMonster = type < 0;

  const trapped = swallower(ctx);
  if (trapped) {
    if (!fromMonster) strikeSwallower(ctx, trapped, ray, kind);
    return;
  }

  const points: Point[] = [];
  const direction = { dx, dy };
  let bounces = 0;
  let sx = from.x;
  let sy = from.y;
  let range = ctx.dice.rn1(7, 7);
  while (range-- > 0) {
    sx += direction.dx;
    sy += direction.dy;
    const code = typeAt(floor, sx, sy);
    if (code === STONE) {
      bounces += 1;
      ({ sx, sy } = bounceOffStone(ctx, floor, { sx, sy }, direction));
      continue;
    }
    points.push({ x: sx, y: sy });
    if (code === POOL && ray === 1) {
      range -= 3;
      floor.tiles[sy * WIDTH + sx] = 'floor';
    }

    const monster = monsterAt(floor, sx, sy);
    const isDragonOwnFire = type === -1 && monster && monsterData(monster.kind).symbol === 'D';
    if (monster && !isDragonOwnFire) {
      wakeUp(ctx, monster);
      if (ctx.dice.rnd(20) < 18 + monsterData(monster.kind).armourClass) {
        const damage = rayDamageToMonster(ctx, monster, ray);
        emit(ctx, { type: 'rayHit', ray: kind, target: monster.id, damage });
        if (monster.hp < 1) {
          if (fromMonster) monsterDied(ctx, monster, by);
          else damageMonster(ctx, monster, 0);
        }
        range -= 2;
      } else {
        emit(ctx, { type: 'rayMissed', ray: kind, target: monster.id });
      }
    } else if (sx === ctx.state.hero.x && sy === ctx.state.hero.y) {
      if (ctx.dice.rnd(20) < 18 + ctx.state.hero.armourClass) {
        range -= 2;
        hitHeroWithRay(ctx, ray, kind, by);
      } else {
        emit(ctx, { type: 'rayMissed', ray: kind, target: 'hero' });
      }
    }
    if (!letsRaysThrough(floor, sx, sy)) {
      range -= 1;
      bounces += 1;
      bounceOffWall(ctx, floor, { x: sx, y: sy }, direction);
    }
  }
  emit(ctx, { type: 'rayPath', ray: kind, from: { ...from }, points, bounces, by });
}

/** The ray has gone into solid rock: it turns back along the open side (hack.zap.c:512). */
function bounceOffStone(
  ctx: Ctx,
  floor: Floor,
  at: { sx: number; sy: number },
  direction: { dx: number; dy: number },
): { sx: number; sy: number } {
  let { sx, sy } = at;
  const { dx, dy } = direction;
  let bounce = 0;
  if (letsRaysThrough(floor, sx, sy - dy)) bounce = 1;
  if (letsRaysThrough(floor, sx - dx, sy)) {
    if (!bounce || ctx.dice.rn2(2) !== 0) bounce = 2;
  }
  if (bounce === 0) {
    direction.dx = -dx;
    direction.dy = -dy;
  } else if (bounce === 1) {
    direction.dy = -dy;
    sx -= dx;
  } else {
    direction.dx = -dx;
    sy -= dy;
  }
  return { sx, sy };
}

function hitHeroWithRay(ctx: Ctx, ray: number, kind: RayKind, by: 'hero' | number): void {
  const { hero } = ctx.state;
  const cause =
    by === 'hero'
      ? 'other'
      : (currentFloor(ctx).monsters.find((m) => m.id === by)?.kind ?? 'other');
  let damage = 0;
  switch (ray) {
    case 0:
      damage = ctx.dice.d(2, 6);
      break;
    case 1:
      if (!hasProperty(ctx.state, 'fireResistance')) damage = ctx.dice.d(6, 6);
      if (ctx.dice.rn2(3) === 0) burnScrolls(ctx);
      break;
    case 2:
      if (canBeFrozen(ctx)) freezeHero(ctx, ctx.dice.rnd(25));
      break;
    case 3:
      if (!hasProperty(ctx.state, 'coldResistance')) damage = ctx.dice.d(6, 6);
      break;
    case 4:
      hero.hp = -1;
      break;
    default:
      break;
  }
  emit(ctx, { type: 'rayHit', ray: kind, target: 'hero', damage });
  if (ray === 4) killHero(ctx, cause);
  else damageHero(ctx, damage, cause);
}

/** A ray fired while the hero is swallowed goes into the swallower's stomach (hack.zap.c:487). */
function strikeSwallower(ctx: Ctx, monster: Monster, ray: number, kind: RayKind): void {
  const damage = rayDamageToMonster(ctx, monster, ray);
  emit(ctx, { type: 'rayHit', ray: kind, target: monster.id, damage });
  if (monster.hp < 1) {
    releaseHero(ctx, monster);
    damageMonster(ctx, monster, 0);
  }
}
