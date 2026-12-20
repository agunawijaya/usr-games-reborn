/**
 * The treasure vault's guard (hack.vault.c, CWI Amsterdam, BSD-licensed, see LICENSES/). A hero
 * who stays fifty turns in a closed vault is visited by a guard, who asks a name. The right name
 * sends him away; any other makes him dig a way out toward the nearest corridor and wait for the
 * hero to follow with empty pockets. Squares he dug are put back once nobody is looking.
 */
import type { Ctx } from '../context';
import { currentFloor, emit } from '../context';
import { extrasOf } from '../extras';
import { visibleTiles } from '../fov';
import { removeMonster } from '../combat';
import { makeMonster } from '../spawn';
import { monsterData } from '../tables';
import { placeHero, teleportHero } from '../teleport';
import type { Floor, GuardState, Monster, Point, Tile } from '../types';
import { HEIGHT, WIDTH } from '../types';
import {
  dist2,
  indexOf,
  inBounds,
  isFreeSquare,
  monsterAt,
  passable,
  roomIndexAt,
  tileAt,
} from '../world';

/** The turns in a vault between guard visits (`u.uinvault % 50`). */
const GUARD_EVERY = 50;
/** The two names that send the guard away (`strcmp(buf, "Croesus")`): the king of legendary wealth. */
const GUARD_PASSWORDS: readonly string[] = ['Croesus', 'Kroisos'];

/** `vtele` (hack.trap.c:347): the vault teleporter lands on one of the vault's corners, or anywhere. */
export function vaultTeleport(ctx: Ctx): void {
  const floor = currentFloor(ctx);
  for (const room of floor.rooms) {
    if (room.kind !== 'vault') continue;
    const x = ctx.dice.rn2(2) === 1 ? room.lx : room.hx;
    const y = ctx.dice.rn2(2) === 1 ? room.ly : room.hy;
    if (isFreeSquare(ctx, x, y)) {
      placeHero(ctx, { x, y });
      return;
    }
  }
  teleportHero(ctx);
}

function guardOf(floor: Floor): Monster | undefined {
  return floor.monsters.find((m) => m.guard);
}

function isRealWall(tile: Tile): boolean {
  return tile === 'wall' || tile === 'rock';
}

/** The nearest visible corridor square, searched in growing rings round the hero (`invault`). */
function nearestCorridor(floor: Floor, from: Point): Point | null {
  for (let ring = 1; ring < Math.max(HEIGHT, WIDTH); ring += 1) {
    for (let y = from.y - ring; y <= from.y + ring; y += 1) {
      if (y < 0 || y > HEIGHT - 1) continue;
      for (let x = from.x - ring; x <= from.x + ring; x += 1) {
        const onRing =
          y === from.y - ring || y === from.y + ring || x === from.x - ring || x === from.x + ring;
        if (!onRing || x < 0 || x > WIDTH - 1) continue;
        if (tileAt(floor, x, y) === 'corridor') return { x, y };
      }
    }
  }
  return null;
}

/** Once a turn: counts the hero's time in a vault and sends the guard on the fiftieth (`invault`). */
export function vaultTick(ctx: Ctx): void {
  const places = extrasOf(ctx.state).places;
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  restoreDugSquares(ctx, floor.guardLeft);
  const room = roomIndexAt(floor, hero.x, hero.y);
  if (room < 0 || floor.rooms[room]!.kind !== 'vault') {
    places.vaultTurns = 0;
    return;
  }
  places.vaultTurns += 1;
  if (places.vaultTurns % GUARD_EVERY !== 0 || guardOf(floor)) return;

  const goal = nearestCorridor(floor, hero);
  if (!goal) {
    teleportHero(ctx);
    return;
  }
  const door = wallToBreakThrough(floor, hero, goal);
  if (monsterAt(floor, door.x, door.y)) return;
  const guard = makeMonster(ctx.dice, monsterData('guard'), false);
  guard.id = ctx.state.nextId++;
  guard.x = door.x;
  guard.y = door.y;
  guard.peaceful = true;
  guard.guard = { goal, awaitingName: true, done: false, dug: [] };
  if (!visibleTiles(ctx.state).has(indexOf(door.x, door.y))) return;
  floor.monsters.push(guard);
  places.guardQuestionOpen = true;
  emit(ctx, { type: 'guardAppeared', guard: guard.id });
  emit(ctx, { type: 'guardAsks', guard: guard.id });
}

/** The first square outside the vault's floor on the way to the goal. */
function wallToBreakThrough(floor: Floor, from: Point, goal: Point): Point {
  let { x, y } = from;
  while (tileAt(floor, x, y) === 'floor') {
    const dx = Math.sign(goal.x - x);
    const dy = Math.sign(goal.y - y);
    if (Math.abs(goal.x - x) >= Math.abs(goal.y - y)) x += dx;
    else y += dy;
  }
  return { x, y };
}

/**
 * The hero's answer to "who are you?". The two passwords send the guard away; any other name
 * makes him open the wall under his feet and start to lead. Returns false: answering is free.
 */
export function answerGuard(ctx: Ctx, name: string): boolean {
  const places = extrasOf(ctx.state).places;
  const floor = currentFloor(ctx);
  const guard = guardOf(floor);
  if (!guard?.guard || !places.guardQuestionOpen) {
    emit(ctx, { type: 'nothingHappens', why: 'noGuard' });
    return false;
  }
  if (!/^\p{L}/u.test(name)) {
    emit(ctx, { type: 'nothingHappens', why: 'answerWithName' });
    return false;
  }
  places.guardQuestionOpen = false;
  guard.guard.awaitingName = false;
  if (GUARD_PASSWORDS.includes(name)) {
    removeMonster(ctx, guard);
    emit(ctx, { type: 'guardLeaves', guard: guard.id, reason: 'croesus' });
    return false;
  }
  const at = { x: guard.x, y: guard.y };
  guard.guard.dug.push({ x: at.x, y: at.y, tile: tileAt(floor, at.x, at.y) });
  floor.tiles[indexOf(at.x, at.y)] = 'doorway';
  emit(ctx, { type: 'guardOrders', guard: guard.id, dropGold: ctx.state.hero.gold > 0 });
  return false;
}

/** Whether gold lies on any square the guard dug (`goldincorridor`). */
function goldInDugSquares(floor: Floor, state: GuardState): boolean {
  return state.dug.some((d) =>
    floor.items.some((e) => e.x === d.x && e.y === d.y && e.item.type === 'gold piece'),
  );
}

/**
 * `restfakecorr` (hack.vault.c:121): puts dug squares back in the order they were dug, stopping
 * at the first one the hero stands on, can see, or something stands in. Returns true when every
 * square is back.
 */
function restoreDugSquares(ctx: Ctx, state: GuardState | undefined): boolean {
  if (!state) return true;
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  const seen = visibleTiles(ctx.state);
  while (state.dug.length > 0) {
    const first = state.dug[0]!;
    if (
      (hero.x === first.x && hero.y === first.y) ||
      seen.has(indexOf(first.x, first.y)) ||
      monsterAt(floor, first.x, first.y)
    )
      return false;
    floor.tiles[indexOf(first.x, first.y)] = first.tile;
    state.dug.shift();
  }
  floor.guardLeft = undefined;
  return true;
}

function sameSquare(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

/** `gd_move` (hack.vault.c:260). Returns 0 when he stayed, 1 when he moved, 2 when he left. */
export function guardMove(ctx: Ctx, monster: Monster): 0 | 1 | 2 {
  const state = monster.guard!;
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  if (state.awaitingName) return 0;
  if (hero.gold > 0 || goldInDugSquares(floor, state)) return 0;
  if (dist2(monster.x, monster.y, hero.x, hero.y) > 1 || state.done) {
    if (restoreDugSquares(ctx, state)) retireGuard(ctx, monster, 'unseen');
    return 0;
  }

  const at = { x: monster.x, y: monster.y };
  const good = goodPlaceToLeaveHim(floor, state, at);
  if (good) {
    state.done = true;
    const tile = tileAt(floor, good.x, good.y);
    if (tile === 'hiddenDoor' || tile === 'hiddenCorridor') {
      state.dug.push({ x: good.x, y: good.y, tile });
      floor.tiles[indexOf(good.x, good.y)] = tile === 'hiddenCorridor' ? 'corridor' : 'doorway';
    }
    return finishGuardStep(ctx, monster, state, null);
  }
  const next = nextDigSquare(floor, state, at);
  state.dug.push({ x: next.x, y: next.y, tile: tileAt(floor, next.x, next.y) });
  floor.tiles[indexOf(next.x, next.y)] = next.kind;
  return finishGuardStep(ctx, monster, state, next);
}

/** An orthogonal neighbour that is open ground, not dug by him, not in the vault (hack.vault.c:260). */
function goodPlaceToLeaveHim(floor: Floor, state: GuardState, at: Point): Point | null {
  for (let nx = at.x - 1; nx <= at.x + 1; nx += 1) {
    for (let ny = at.y - 1; ny <= at.y + 1; ny += 1) {
      if ((nx !== at.x && ny !== at.y) || (nx === at.x && ny === at.y) || !inBounds(nx, ny))
        continue;
      const tile = tileAt(floor, nx, ny);
      if (isRealWall(tile) || tile === 'pool') continue;
      if (state.dug.some((d) => d.x === nx && d.y === ny)) continue;
      const room = roomIndexAt(floor, nx, ny);
      if (room >= 0 && floor.rooms[room]!.kind === 'vault') continue;
      return { x: nx, y: ny };
    }
  }
  return null;
}

/** The square he opens next, toward the goal, and what it becomes (hack.vault.c:260). */
function nextDigSquare(
  floor: Floor,
  state: GuardState,
  at: Point,
): Point & { kind: 'corridor' | 'doorway' } {
  const dx = Math.sign(state.goal.x - at.x);
  let dy = Math.sign(state.goal.y - at.y);
  let nx = at.x;
  let ny = at.y;
  if (Math.abs(state.goal.x - at.x) >= Math.abs(state.goal.y - at.y)) nx += dx;
  else ny += dy;
  for (;;) {
    const tile = tileAt(floor, nx, ny);
    if (tile === 'rock') return { x: nx, y: ny, kind: 'corridor' };
    const behind = { x: nx + (nx - at.x), y: ny + (ny - at.y) };
    if (inBounds(behind.x, behind.y) && tile !== 'pool' && passable(floor, behind.x, behind.y)) {
      return { x: nx, y: ny, kind: 'doorway' };
    }
    if (dy !== 0 && nx !== at.x) {
      nx = at.x;
      ny = at.y + dy;
      continue;
    }
    if (dx !== 0 && ny !== at.y) {
      ny = at.y;
      nx = at.x + dx;
      dy = 0;
      continue;
    }
    return { x: nx, y: ny, kind: 'doorway' };
  }
}

function finishGuardStep(
  ctx: Ctx,
  monster: Monster,
  state: GuardState,
  to: Point | null,
): 0 | 1 | 2 {
  const floor = currentFloor(ctx);
  if (state.done || !to) {
    removeMonster(ctx, monster);
    floor.guardLeft = state;
    emit(ctx, { type: 'guardLeaves', guard: monster.id, reason: 'done' });
    restoreDugSquares(ctx, state);
    return 2;
  }
  if (!sameSquare(to, monster)) {
    const from = { x: monster.x, y: monster.y };
    monster.x = to.x;
    monster.y = to.y;
    emit(ctx, { type: 'monsterMoved', monster: monster.id, from, to: { x: to.x, y: to.y } });
  }
  restoreDugSquares(ctx, state);
  return 1;
}

function retireGuard(ctx: Ctx, monster: Monster, reason: 'unseen' | 'done'): void {
  removeMonster(ctx, monster);
  emit(ctx, { type: 'guardLeaves', guard: monster.id, reason });
}
