import type { Ctx } from './context';
import { currentFloor, emit, heroIsAlive } from './context';
import { FLEE_FOREVER } from './combat';
import { extrasOf } from './extras';
import { hasLineOfSight, visibleTiles } from './fov';
import { monsterStrikesMonster } from './combat';
import { wardedAt } from './engrave';
import { monsterAttacksHero, relocateMonster } from './mattack';
import { fadeMemory, rememberHero } from './memory';
import { stepToward } from './path';
import { petMove, statsOf } from './pet';
import { guardMove } from './places/vault';
import { shopkeeperMove } from './places/shops';
import { knowsTrapAt, monsterEntersTrap } from './places/traps';
import { lanternRadius } from './oil';
import { hasProperty } from './properties';
import {
  changeShape,
  heroCanSee,
  holdWorm,
  moveWorm,
  randomChameleonForm,
  startWorm,
} from './specials';
import { inRange } from './wizard';
import { wipeEngravingAt } from './engrave';
import type { Monster, Point } from './types';
import {
  DIRECTIONS,
  boulderAt,
  diagonalDoorBlocked,
  dist2,
  indexOf,
  inBounds,
  isAdjacent,
  isClosedDoor,
  monsterAt,
  nearestFreeSquare,
  passable,
} from './world';

/** `movemon` (hack.mon.c:86): every monster that has not acted this round takes its turn. */
export function moveMonsters(ctx: Ctx): void {
  const floor = currentFloor(ctx);
  ctx.actedThisRound.clear();
  const visible = visibleTiles(ctx.state);
  const warning = { level: 0 };
  for (const { id } of [...floor.monsters]) {
    if (!heroIsAlive(ctx)) return;
    const monster = currentFloor(ctx).monsters.find((m) => m.id === id);
    if (!monster || ctx.actedThisRound.has(id)) continue;
    ctx.actedThisRound.add(id);
    takeTurns(ctx, monster, visible, warning);
  }
  announceWarning(ctx, warning.level);
}

/**
 * One monster's share of a round (hack.mon.c:100): a slowed one moves every other turn, a hasted
 * one twice, and under conflict a creature beside another fights it instead of going for the hero.
 */
function takeTurns(
  ctx: Ctx,
  monster: Monster,
  visible: ReadonlySet<number>,
  warning: { level: number },
): void {
  const slowAndIdle = monster.speedMod === 'slow' && ctx.state.turn % 2 !== 0;
  if (!slowAndIdle) {
    if (!fightsNeighbour(ctx, monster, visible)) turnWithWarning(ctx, monster, visible, warning);
  }
  const stillHere = currentFloor(ctx).monsters.includes(monster);
  if (monster.speedMod === 'fast' && stillHere && heroIsAlive(ctx)) {
    turnWithWarning(ctx, monster, visible, warning);
  }
}

/** `dochugw` (hack.mon.c:254): note how near an unseen hostile creature has come. */
function turnWithWarning(
  ctx: Ctx,
  monster: Monster,
  visible: ReadonlySet<number>,
  warning: { level: number },
): void {
  const { hero } = ctx.state;
  const before = dist2(monster.x, monster.y, hero.x, hero.y);
  monsterTurn(ctx, monster, visible);
  if (!hasProperty(ctx.state, 'warning')) return;
  if (!currentFloor(ctx).monsters.includes(monster) || monster.peaceful) return;
  const level = statsOf(monster).level;
  const after = dist2(monster.x, monster.y, hero.x, hero.y);
  if (level > warning.level && after < before && after < 100 && !heroCanSee(ctx, monster)) {
    warning.level = level;
  }
}

/** The end of `movemon` (hack.mon.c:143): a ring of warning glows in a colour for the danger. */
function announceWarning(ctx: Ctx, nearest: number): void {
  if (!hasProperty(ctx.state, 'warning')) return;
  const extras = extrasOf(ctx.state);
  const level = Math.min(5, nearest - ctx.state.hero.level);
  if (level < 0) return;
  const last = extras.lastWarning ?? { turn: -10, level: 0 };
  if (level > last.level || ctx.state.turn > last.turn + 5) {
    extras.lastWarning = { turn: ctx.state.turn, level };
    emit(ctx, { type: 'ringGlow', level });
  }
}

/** `fightm` (hack.fight.c:171): with a ring of conflict worn, neighbours hit each other. */
function fightsNeighbour(ctx: Ctx, monster: Monster, visible: ReadonlySet<number>): boolean {
  if (!hasProperty(ctx.state, 'conflict')) return false;
  if (!visible.has(indexOf(monster.x, monster.y))) return false;
  for (const other of currentFloor(ctx).monsters) {
    if (other === monster || dist2(other.x, other.y, monster.x, monster.y) >= 3) continue;
    if (ctx.dice.rn2(4) === 0) continue;
    monsterStrikesMonster(ctx, monster, statsOf(monster), other);
    return true;
  }
  return false;
}

/**
 * Deepwick's sight rule: a monster sees the hero when adjacent, or when the hero is within the
 * lantern's radius plus two with a clear line. Darkness hides the hero from monsters too, and a
 * blinded monster or an invisible hero is only found by touch.
 */
export function monsterSeesHero(ctx: Ctx, monster: Monster): boolean {
  const { hero } = ctx.state;
  if (isAdjacent(monster.x, monster.y, hero.x, hero.y)) return true;
  if (monster.blinded > 0 || extrasOf(ctx.state).invisible > 0) return false;
  const reach = lanternRadius(hero.oil) + 2;
  if (dist2(monster.x, monster.y, hero.x, hero.y) > reach * reach) return false;
  return hasLineOfSight(currentFloor(ctx), monster, hero);
}

/** `dochug` (hack.mon.c:235). */
function monsterTurn(ctx: Ctx, monster: Monster, visible: ReadonlySet<number>): void {
  const { dice } = ctx;
  const { hero } = ctx.state;

  if (monster.blinded > 0) monster.blinded -= 1;
  if (monster.fleeing > 0 && monster.fleeing < FLEE_FOREVER) monster.fleeing -= 1;
  if (monster.disguise) return;
  // A piercer on the ceiling does nothing until the hero walks under it.
  if (monster.hidden && monster.kind === 'piercer') return;
  if (monster.shapeChanger && dice.rn2(6) === 0) {
    changeShape(ctx, monster, randomChameleonForm(ctx));
  }
  if (monster.kind === 'long worm' && !monster.tail) startWorm(monster);
  const data = statsOf(monster);
  const { symbol } = data;
  // A snake or scorpion found asleep on an object is hiding (`mhide`, hack.makemon.c:132).
  if ('sS'.includes(symbol) && monster.asleep && floorHasObjectAt(ctx, monster))
    monster.hidden = true;

  if ((ctx.state.turn % 20 === 0 || 'TVi1'.includes(symbol)) && monster.hp < monster.hpMax) {
    monster.hp += 1;
  }

  if (monster.frozen) return;
  if (monster.asleep && !wakesUp(ctx, monster, symbol, visible)) return;
  wipeEngravingAt(ctx, monster.x, monster.y, 1);
  if (monster.confused > 0 && dice.rn2(50) === 0) monster.confused = 0;

  if (monster.fleeing > 0 && 'tNL'.includes(symbol) && dice.rn2(40) === 0) {
    relocateMonster(ctx, monster);
    return;
  }
  if (data.speed < dice.rnd(6)) return;
  if (monster.fleeing >= FLEE_FOREVER && monster.hp === monster.hpMax && dice.rn2(25) === 0) {
    monster.fleeing = 0;
  }

  noticeHero(ctx, monster);

  let nearby = isAdjacent(monster.x, monster.y, hero.x, hero.y);
  const scared = nearby && heroSquareIsWarded(ctx);
  if (scared && monster.fleeing === 0) {
    monster.fleeing = dice.rn2(7) !== 0 ? dice.rnd(10) : dice.rnd(100);
  }

  const wandersInstead =
    !nearby ||
    monster.fleeing > 0 ||
    monster.confused > 0 ||
    (monster.invisible === true && dice.rn2(3) === 0) ||
    ('BIuy'.includes(symbol) && dice.rn2(4) === 0) ||
    (symbol === 'L' && hero.gold === 0 && dice.rn2(2) === 0) ||
    (monster.blinded > 0 && dice.rn2(4) === 0) ||
    monster.peaceful;
  if (wandersInstead) {
    const result = moveMonster(ctx, monster, false);
    if (result === 2 || (result === 1 && data.speed <= 12)) return;
    nearby = isAdjacent(monster.x, monster.y, hero.x, hero.y);
  }
  if (!'Ea'.includes(symbol) && nearby && !monster.peaceful && heroIsAlive(ctx) && !scared) {
    monsterAttacksHero(ctx, monster);
    if (!currentFloor(ctx).monsters.includes(monster)) return;
  }
  if (data.speed - 12 > dice.rnd(12)) moveMonster(ctx, monster, true);
}

/**
 * The waking rules of dochug (hack.mon.c:259): a sleeper stirs only when the hero can see it, and
 * a stealthy hero rarely wakes anything. Dogs wake at once; nymphs and leprechauns hardly ever.
 */
function wakesUp(
  ctx: Ctx,
  monster: Monster,
  symbol: string,
  visible: ReadonlySet<number>,
): boolean {
  const { dice } = ctx;
  const { hero } = ctx.state;
  const seen = visible.has(indexOf(monster.x, monster.y));
  const quiet = !hasProperty(ctx.state, 'stealth') || (symbol === 'e' && dice.rn2(10) !== 0);
  if (!(seen && quiet)) return false;
  if ('NL'.includes(symbol) && dice.rn2(50) !== 0) return false;
  const noisy = hasProperty(ctx.state, 'aggravate') || 'd1'.includes(symbol);
  if (!(noisy || dice.rn2(7) === 0)) return false;
  monster.asleep = false;
  emit(ctx, { type: 'monsterNoticed', monster: monster.id });
  rememberHero(monster, hero);
  return true;
}

/** Sees the hero now: remember the spot. Otherwise the memory of the last sighting fades. */
function noticeHero(ctx: Ctx, monster: Monster): void {
  if (monster.tame || monster.peaceful) return;
  if (monsterSeesHero(ctx, monster)) {
    if (!monster.memory.lastSeen) emit(ctx, { type: 'monsterNoticed', monster: monster.id });
    rememberHero(monster, ctx.state.hero);
  } else {
    fadeMemory(monster);
  }
}

/** A scare scroll or the ward word under the hero (hack.mon.c:289). */
function heroSquareIsWarded(ctx: Ctx): boolean {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  return (
    floor.items.some(
      (e) => e.x === hero.x && e.y === hero.y && e.item.type === 'scroll:scare monster',
    ) || wardedAt(floor, ctx.state.turn, hero.x, hero.y)
  );
}

function floorHasObjectAt(ctx: Ctx, at: Point): boolean {
  return currentFloor(ctx).items.some((e) => e.x === at.x && e.y === at.y);
}

/** Where a monster may step: ground it can enter, not the hero's square, nobody there, no scare scroll. */
function stepsFrom(ctx: Ctx, monster: Monster): Point[] {
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  const steps: Point[] = [];
  for (const [dx, dy] of DIRECTIONS) {
    const x = monster.x + dx;
    const y = monster.y + dy;
    if (!passable(floor, x, y) || (hero.x === x && hero.y === y) || monsterAt(floor, x, y))
      continue;
    if (diagonalDoorBlocked(floor, monster.x, monster.y, x, y) || boulderAt(floor, x, y)) continue;
    const ignoresWards = '@1'.includes(statsOf(monster).symbol);
    const scrollHere = floor.items.some(
      (e) => e.x === x && e.y === y && e.item.type === 'scroll:scare monster',
    );
    const wardHere = !monster.peaceful && wardedAt(floor, ctx.state.turn, x, y);
    if (!ignoresWards && (scrollHere || wardHere)) continue;
    if (knowsTrapAt(floor, monster, x, y)) continue;
    steps.push({ x, y });
  }
  return steps;
}

export function stepMonsterTo(ctx: Ctx, monster: Monster, to: Point): void {
  const floor = currentFloor(ctx);
  const from = { x: monster.x, y: monster.y };
  if (isClosedDoor(floor, to.x, to.y)) {
    floor.closedDoors = floor.closedDoors.filter((i) => i !== indexOf(to.x, to.y));
    emit(ctx, { type: 'doorOpened', at: { x: to.x, y: to.y } });
  }
  monster.x = to.x;
  monster.y = to.y;
  if (extrasOf(ctx.state).swallowedBy === monster.id) {
    ctx.state.hero.x = to.x;
    ctx.state.hero.y = to.y;
  }
  if (monster.tail) moveWorm(ctx, monster);
  emit(ctx, { type: 'monsterMoved', monster: monster.id, from, to: { x: to.x, y: to.y } });
}

/** `m_move` (hack.mon.c:320). Returns 0 if it stayed, 1 if it moved, 2 if it died. */
export function moveMonster(ctx: Ctx, monster: Monster, after: boolean): 0 | 1 | 2 {
  if (monster.asleep || monster.frozen) return 0;
  if (monster.trapped) {
    const held = monsterEntersTrap(ctx, monster);
    if (held === 2) return 2;
    if (held === 1) return 0;
  }
  const { dice } = ctx;
  const { hero } = ctx.state;
  const data = statsOf(monster);
  const { symbol } = data;
  const floor = currentFloor(ctx);
  // A snake or scorpion sitting on an object mostly stays where it is hidden.
  if ('sS'.includes(symbol) && floorHasObjectAt(ctx, monster) && dice.rn2(10) !== 0) return 0;

  // A long worm skips every special rule below (`goto not_special`).
  if (!monster.tail) {
    if (monster.tame) {
      const result = petMove(ctx, monster, after);
      return result === 1 && monsterEntersTrap(ctx, monster) === 2 ? 2 : result;
    }
    if (monster.shop) {
      const result = shopkeeperMove(ctx, monster);
      if (result !== -1) return result;
    }
    if (monster.guard) return guardMove(ctx, monster);

    const jumpsAbout =
      (symbol === 't' && dice.rn2(5) === 0) ||
      (symbol === '1' &&
        (monster.hp < 7 || (floor.down === null && dice.rn2(5) === 0) || heroOnStairs(ctx)));
    if (jumpsAbout) {
      if (monster.hp < 7 || (symbol === 't' && dice.rn2(2) === 0)) relocateMonster(ctx, monster);
      else placeNextToHero(ctx, monster);
      return 1;
    }
    if ('D1'.includes(symbol)) inRange(ctx, monster);
    if (
      symbol === 'U' &&
      !monster.cancelled &&
      monster.blinded === 0 &&
      heroCanSee(ctx, monster) &&
      dice.rn2(5) !== 0
    ) {
      hero.confused += dice.d(3, 4);
      emit(ctx, { type: 'gazed', monster: monster.id, effect: 'confused' });
      if (dice.rn2(3) !== 0) monster.cancelled = true;
    }
  }
  const swallowerId = extrasOf(ctx.state).swallowedBy;
  if (monster.fleeing === 0 && swallowerId && swallowerId !== monster.id) return 1;

  const steps = stepsFrom(ctx, monster);
  if (steps.length === 0) {
    if (symbol === 'u' && dice.rn2(2) === 0) relocateMonster(ctx, monster);
    else if (monster.tail) holdWorm(monster);
    return 0;
  }

  let approach = monster.fleeing > 0 ? -1 : 1;
  if (monster.confused > 0 || monster.blinded > 0 || extrasOf(ctx.state).invisible > 0)
    approach = 0;
  if ('BIy'.includes(symbol) && dice.rn2(3) === 0) approach = 0;
  if (symbol === 'L' && approach === 1 && (monster.gold ?? 0) > hero.gold) approach = -1;
  let goal = monster.fleeing > 0 ? { x: hero.x, y: hero.y } : monster.memory.lastSeen;
  const pile = 'LOD'.includes(symbol) ? nearestGold(ctx, monster) : null;
  if (pile) {
    goal = pile;
    if (approach === -1) {
      if (dist2(monster.x, monster.y, hero.x, hero.y) < 10) goal = { x: hero.x, y: hero.y };
      else approach = 1;
    }
  }
  if (!goal) approach = 0;

  let choice: Point | null;
  if (approach === 0 || !goal) {
    choice = steps[dice.rn2(steps.length)]!;
  } else if (approach === 1) {
    const route = stepToward(
      floor,
      monster,
      goal,
      (x, y) => monsterAt(floor, x, y) !== undefined || boulderAt(floor, x, y) !== undefined,
    );
    choice =
      route && steps.some((s) => s.x === route.x && s.y === route.y)
        ? route
        : closestTo(steps, goal);
  } else {
    const farthest = steps.reduce((best, s) =>
      dist2(s.x, s.y, goal.x, goal.y) > dist2(best.x, best.y, goal.x, goal.y) ? s : best,
    );
    choice =
      dist2(farthest.x, farthest.y, goal.x, goal.y) > dist2(monster.x, monster.y, goal.x, goal.y)
        ? farthest
        : null;
  }
  if (!choice) {
    if (monster.tail) holdWorm(monster);
    return 0;
  }
  if (inBounds(choice.x, choice.y)) stepMonsterTo(ctx, monster, choice);
  if (monsterEntersTrap(ctx, monster) === 2) return 2;
  if ('LOD'.includes(symbol)) pickUpGold(ctx, monster);
  if ('sS'.includes(symbol)) {
    if (floorHasObjectAt(ctx, monster)) monster.hidden = true;
    else delete monster.hidden;
  }
  return 1;
}

function heroOnStairs(ctx: Ctx): boolean {
  const tile = currentFloor(ctx).tiles[ctx.state.hero.y * 80 + ctx.state.hero.x];
  return tile === 'stairsUp' || tile === 'stairsDown';
}

/** `mnexto` (hack.mon.c:1000): the monster appears beside the hero. */
function placeNextToHero(ctx: Ctx, monster: Monster): void {
  const next = nearestFreeSquare(ctx, ctx.state.hero.x, ctx.state.hero.y);
  if (!next) return;
  const from = { x: monster.x, y: monster.y };
  monster.x = next.x;
  monster.y = next.y;
  emit(ctx, { type: 'monsterTeleported', monster: monster.id, from, to: next });
}

const GOLD_SEARCH_RADIUS = 25;

/** The nearest pile of gold within a few squares, for the creatures that love it (`likegold`). */
function nearestGold(ctx: Ctx, monster: Monster): Point | null {
  let best: Point | null = null;
  let bestDistance = GOLD_SEARCH_RADIUS;
  for (const entry of currentFloor(ctx).items) {
    if (entry.item.type !== 'gold piece') continue;
    const distance = dist2(monster.x, monster.y, entry.x, entry.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { x: entry.x, y: entry.y };
    }
  }
  return best;
}

/** `mpickgold` (hack.mon.c:536). */
function pickUpGold(ctx: Ctx, monster: Monster): void {
  const floor = currentFloor(ctx);
  for (const entry of floor.items.filter(
    (e) => e.x === monster.x && e.y === monster.y && e.item.type === 'gold piece',
  )) {
    monster.gold = (monster.gold ?? 0) + entry.item.quantity;
    floor.items = floor.items.filter((e) => e !== entry);
  }
}

function closestTo(steps: Point[], goal: Point): Point {
  return steps.reduce((best, s) =>
    dist2(s.x, s.y, goal.x, goal.y) < dist2(best.x, best.y, goal.x, goal.y) ? s : best,
  );
}

/** The leprechaun's dodge in `attack`: it takes a step away; true if it got clear of the blow. */
export function slipAway(ctx: Ctx, monster: Monster): boolean {
  const before = { x: monster.x, y: monster.y };
  const result = moveMonster(ctx, monster, false);
  return result === 2 || monster.x !== before.x || monster.y !== before.y;
}
