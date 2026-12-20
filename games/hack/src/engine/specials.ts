import type { Ctx } from './context';
import { currentFloor, emit } from './context';
import { extrasOf } from './extras';
import { damageHero } from './hero';
import { visibleTiles } from './fov';
import { dropOnFloor } from './inventory';
import { hasProperty } from './properties';
import { COMMON_MONSTERS, monsterData } from './tables';
import type { Disguise, Monster, Point } from './types';
import { nearestFreeSquare, indexOf } from './world';

/** `canseemon` (hack.mon.c:1031): lit, in view, not invisible without see invisible, not hiding. */
export function heroCanSee(ctx: Ctx, monster: Monster): boolean {
  if (monster.hidden) return false;
  if (monster.invisible && !hasProperty(ctx.state, 'seeInvisible')) return false;
  return visibleTiles(ctx.state).has(indexOf(monster.x, monster.y));
}

export function heroIsSwallowed(ctx: Ctx): boolean {
  return Boolean(extrasOf(ctx.state).swallowedBy);
}

/** The monster that has swallowed the hero or holds the hero, if any. */
export function swallower(ctx: Ctx): Monster | undefined {
  const id = extrasOf(ctx.state).swallowedBy;
  return id ? currentFloor(ctx).monsters.find((m) => m.id === id) : undefined;
}

export function holder(ctx: Ctx): Monster | undefined {
  const id = extrasOf(ctx.state).heldBy;
  return id ? currentFloor(ctx).monsters.find((m) => m.id === id) : undefined;
}

/** `seemimic` (hack.search.c:208): the pretence is over. */
export function revealMimic(
  ctx: Ctx,
  monster: Monster,
  how: 'touched' | 'found' | 'hurt' | 'zapped',
): void {
  if (!monster.disguise) return;
  delete monster.disguise;
  emit(ctx, { type: 'disguiseRevealed', monster: monster.id, how });
}

export function revealHidden(
  ctx: Ctx,
  monster: Monster,
  how: 'dropped' | 'found' | 'attacked' | 'moved',
): void {
  if (!monster.hidden) return;
  delete monster.hidden;
  emit(ctx, { type: 'hiddenRevealed', monster: monster.id, how });
}

/** `unstuck` (hack.mon.c:548): the monster lets go of the hero, or the hero leaves its belly. */
export function releaseHero(ctx: Ctx, monster: Monster): void {
  const extras = extrasOf(ctx.state);
  if (extras.swallowedBy === monster.id) {
    extras.swallowedBy = null;
    extras.swallowedTurns = 0;
    ctx.state.hero.x = monster.x;
    ctx.state.hero.y = monster.y;
    emit(ctx, { type: 'released', monster: monster.id });
  }
  if (extras.heldBy === monster.id) {
    extras.heldBy = null;
    emit(ctx, { type: 'heldBreak', monster: monster.id });
  }
}

/** `justswld` (hack.mon.c:224): the monster takes the hero's square and the hero goes inside. */
export function swallowHero(ctx: Ctx, monster: Monster): void {
  const extras = extrasOf(ctx.state);
  const { hero } = ctx.state;
  monster.x = hero.x;
  monster.y = hero.y;
  extras.swallowedBy = monster.id;
  extras.swallowedTurns = 0;
  extras.heldBy = null;
  emit(ctx, { type: 'swallowed', monster: monster.id });
}

export function holdHero(ctx: Ctx, monster: Monster): void {
  extrasOf(ctx.state).heldBy = monster.id;
  emit(ctx, { type: 'held', monster: monster.id });
}

/** `mnexto` (hack.mon.c:1000): the monster is put on a free square beside the hero. */
export function placeBesideHero(ctx: Ctx, monster: Monster): void {
  const { hero } = ctx.state;
  const spot = nearestFreeSquare(ctx, hero.x, hero.y);
  if (spot) {
    monster.x = spot.x;
    monster.y = spot.y;
  }
}

// -- shape changers ---------------------------------------------------------------------------

/** The hit points a monster of a kind is built around (`mlevel * 8`, or 4 at level 0). */
function hitPointScale(kind: string): number {
  return monsterData(kind).level * 8 || 4;
}

/**
 * `newcham` (hack.mon.c:975): the monster becomes another kind, keeping the same share of its
 * hit points. A long worm's tail is thrown away and a swallower lets go. Returns whether it changed.
 */
export function changeShape(ctx: Ctx, monster: Monster, kind: string): boolean {
  if (monster.kind === kind) return false;
  releaseHero(ctx, monster);
  delete monster.tail;
  delete monster.growAt;
  const from = monster.kind;
  const oldScale = hitPointScale(from);
  const newScale = monsterData(kind).level * 8;
  monster.hp = 2 + Math.trunc((monster.hp * newScale) / oldScale);
  monster.hpMax = 2 + Math.trunc((monster.hpMax * newScale) / oldScale);
  monster.kind = kind;
  if (monsterData(kind).symbol === 'I') monster.invisible = true;
  else delete monster.invisible;
  if (kind === 'long worm') startWorm(monster);
  emit(ctx, { type: 'shapeChanged', monster: monster.id, from, to: kind });
  return true;
}

/** `mons[dlevel + 14 + rn2(CMNUM - 14 - dlevel)]` (hack.mon.c:240): a chameleon's next form. */
export function randomChameleonForm(ctx: Ctx): string {
  const depth = ctx.state.depth;
  const span = COMMON_MONSTERS.length - 14 - depth;
  const index = Math.min(COMMON_MONSTERS.length - 1, depth + 14 + ctx.dice.rn2(span));
  return COMMON_MONSTERS[index]!.key;
}

// -- the long worm ----------------------------------------------------------------------------

/** `initworm` (hack.worm.c:93): a worm starts as a head with no tail. */
export function startWorm(monster: Monster): void {
  monster.tail = [{ x: monster.x, y: monster.y }];
  monster.growAt = 0;
}

/** `worm_move` (hack.worm.c:106): the head has stepped; the tail follows or grows by a segment. */
export function moveWorm(ctx: Ctx, monster: Monster): void {
  const tail = monster.tail;
  if (!tail) return;
  tail.push({ x: monster.x, y: monster.y });
  const growAt = monster.growAt ?? 0;
  if (growAt <= ctx.state.turn) {
    monster.growAt =
      growAt === 0 ? ctx.state.turn + ctx.dice.rnd(5) : growAt + 2 + ctx.dice.rnd(15);
    monster.hpMax += 3;
    monster.hp += 3;
    return;
  }
  tail.shift();
}

/** `worm_nomove` (hack.worm.c:140): a worm that stayed put draws in its tail and weakens. */
export function holdWorm(monster: Monster): void {
  const tail = monster.tail;
  if (!tail || tail.length <= 1) return;
  tail.shift();
  monster.hp -= 3;
}

/**
 * `cutworm` (hack.worm.c:196): a blow that lands on a tail segment may sever the worm, best with
 * an axe or a sword. Hitting the tail's last segment only shortens it; cutting mid-tail loses the
 * outer part, or one time in three makes a second worm of it.
 */
export function cutWorm(ctx: Ctx, worm: Monster, at: Point, weapon: string | undefined): void {
  const tail = worm.tail;
  if (!tail || (worm.x === at.x && worm.y === at.y)) return;
  let roll = ctx.dice.rnd(20);
  if (
    weapon === 'weapon:long sword' ||
    weapon === 'weapon:two handed sword' ||
    weapon === 'weapon:axe'
  ) {
    roll += 5;
  }
  if (roll < 12) return;
  const cut = tail.findIndex((segment) => segment.x === at.x && segment.y === at.y);
  if (cut < 0) return;
  if (cut === 0) {
    tail.shift();
    emit(ctx, { type: 'wormCut', monster: worm.id, kind: 'tail', at });
    return;
  }
  const outer = tail.slice(0, cut);
  worm.tail = tail.slice(cut + 1);
  if (ctx.dice.rn2(3) !== 0) {
    emit(ctx, { type: 'wormCut', monster: worm.id, kind: 'tail', at });
  } else {
    const head = outer[outer.length - 1]!;
    const hp = ctx.dice.d(monsterData(worm.kind).level, 8);
    const half: Monster = {
      ...structuredClone(worm),
      id: ctx.state.nextId++,
      x: head.x,
      y: head.y,
      hp,
      hpMax: hp,
      tail: outer,
      growAt: 0,
    };
    currentFloor(ctx).monsters.push(half);
    emit(ctx, { type: 'wormCut', monster: worm.id, kind: 'half', at });
    emit(ctx, { type: 'monsterAppeared', monster: half.id, by: 'cloned' });
  }
  worm.hp = Math.trunc(worm.hp / 2);
}

// -- leavings ---------------------------------------------------------------------------------

/**
 * `relobj` (hack.steal.c:260): what a dying creature carried falls where it stood. A leprechaun
 * always leaves gold, its own plus a handful more by floor depth.
 */
export function releaseLoot(ctx: Ctx, monster: Monster): void {
  const at = { x: monster.x, y: monster.y };
  for (const item of monster.inventory) dropOnFloor(ctx, item, at);
  monster.inventory = [];
  const isLeprechaun = monsterData(monster.kind).symbol === 'L';
  if ((monster.gold ?? 0) > 0 || isLeprechaun) {
    const carried = Math.min(monster.gold ?? 0, 10000);
    const amount = carried + ctx.dice.d(ctx.state.depth, 30);
    dropOnFloor(
      ctx,
      { id: 0, type: 'gold piece', quantity: amount, enchantment: 0, cursed: false, known: false },
      at,
    );
    monster.gold = 0;
  }
}

/** A ghost of a fallen hero (bones) or from a bottle. */
export function makeGhost(ctx: Ctx, at: Point, name: string | undefined, asleep: boolean): Monster {
  const hp = ctx.dice.d(monsterData('ghost').level, 8);
  const ghost: Monster = {
    id: ctx.state.nextId++,
    kind: 'ghost',
    x: at.x,
    y: at.y,
    hp,
    hpMax: hp,
    asleep,
    peaceful: false,
    tame: false,
    fleeing: 0,
    confused: 0,
    blinded: 0,
    movement: 0,
    memory: { lastSeen: null, forgetIn: 0 },
    inventory: [],
    ...(name ? { ghostOf: name } : {}),
  };
  currentFloor(ctx).monsters.push(ghost);
  return ghost;
}

const DISGUISES: readonly Disguise[] = [
  'ring',
  'wand',
  'weapon',
  'food',
  'scroll',
  'potion',
  'stairsUp',
  'stairsDown',
];

/**
 * A mimic's pretence (`mktrap`, hack.mklev.c:820): fake gold, a fake door, or one of the usual
 * objects; the generator picks the kind of place it stands in and passes the first two in.
 */
export function chooseDisguise(ctx: Ctx, preferred?: Disguise): Disguise {
  return preferred ?? DISGUISES[ctx.dice.rn2(DISGUISES.length)]!;
}

/**
 * A piercer drops from the ceiling onto the hero who stepped under it (hack.trap.c:130): it lands
 * beside them, and the fall hurts unless a helmet turns it.
 */
export function dropCeilingPiercer(ctx: Ctx, piercer: Monster): void {
  const { hero } = ctx.state;
  delete piercer.hidden;
  piercer.x = hero.x;
  piercer.y = hero.y;
  placeBesideHero(ctx, piercer);
  emit(ctx, { type: 'hiddenRevealed', monster: piercer.id, how: 'dropped' });
  const helmet = hero.inventory.some((i) => hero.worn.includes(i.id) && i.type === 'armour:helmet');
  if (!helmet && hero.armourClass + 3 > ctx.dice.rnd(20)) {
    damageHero(ctx, ctx.dice.d(4, 6), piercer.kind);
  }
}
