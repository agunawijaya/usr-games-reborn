/**
 * What traps do once the floor exists: springing under the hero (`dotrap`, hack.trap.c:106),
 * catching monsters (`mintrap`, hack.trap.c:209), the hero struggling free (hack.c:208) and
 * finding them by searching (hack.search.c:119). The hero's own state is in `extras.places`.
 */
import { monsterDied, removeMonster } from '../combat';
import type { Ctx } from '../context';
import { canBeFrozen, currentFloor, emit, freezeHero } from '../context';
import { extrasOf } from '../extras';
import { damageHero, killHero, loseStrength } from '../hero';
import { dropOnFloor } from '../inventory';
import { makeMonster } from '../spawn';
import { monsterData, LARGE_MONSTER_SYMBOLS } from '../tables';
import { isLevitating } from '../properties';
import { goToFloor, trapDoorLimit } from '../stairs';
import type { Floor, Item, Monster, Trap, TrapKind } from '../types';
import { visibleTiles } from '../fov';
import { nearestFreeSquare, randomFreeSquare } from '../world';
import { teleportHero } from '../teleport';
import { vaultTeleport } from './vault';

export function trapAt(floor: Floor, x: number, y: number): Trap | undefined {
  return floor.traps.find((t) => t.x === x && t.y === y);
}

function removeTrap(floor: Floor, trap: Trap): void {
  floor.traps = floor.traps.filter((t) => t !== trap);
}

/** A bit per trap kind, for what a monster has learned (`1 << ttyp`). */
const TRAP_ORDER: readonly TrapKind[] = [
  'bearTrap',
  'arrowTrap',
  'dartTrap',
  'trapDoor',
  'teleporter',
  'pit',
  'sleepingGas',
  'piercer',
];
export function trapBit(kind: TrapKind): number {
  return 1 << TRAP_ORDER.indexOf(kind);
}

/** Whether a trap door here really drops (`xdnstair` is set and the next floor is not the Amulet's). */
export function trapDoorDrops(ctx: Ctx): boolean {
  const floor = currentFloor(ctx);
  return floor.down !== null && floor.depth + 1 <= trapDoorLimit(ctx.state);
}

/** `thitu` (hack.fight.c:194): a missile of strength `level` against the hero's armour. */
function missileHitsHero(ctx: Ctx, level: number): boolean {
  return ctx.state.hero.armourClass + level > ctx.dice.rnd(20);
}

function wearsHelmet(ctx: Ctx): boolean {
  const { hero } = ctx.state;
  return hero.inventory.some((i) => hero.worn.includes(i.id) && i.type === 'armour:helmet');
}

function dropMissile(ctx: Ctx, type: string): void {
  const item: Item = { id: 0, type, quantity: 1, enchantment: 0, cursed: false, known: false };
  dropOnFloor(ctx, item, ctx.state.hero);
}

/** `selftouch` (hack.trap.c:302): falling onto a wielded dead cockatrice is the end. */
function selfTouch(ctx: Ctx): void {
  const { hero } = ctx.state;
  const wielded = hero.inventory.find((i) => i.id === hero.wielded);
  if (wielded?.type === 'food:dead cockatrice') killHero(ctx, 'cockatrice');
}

/** `poisoned` (hack.mon.c:681) for a dart: strength, hit points, or one time in ten, life. */
function poisonedByDart(ctx: Ctx): void {
  emit(ctx, { type: 'trapEffect', trap: 'dartTrap', effect: 'poisoned' });
  const { hero } = ctx.state;
  const roll = ctx.dice.rn2(10);
  if (roll === 0) {
    hero.hp = -1;
    killHero(ctx, 'trap:dart');
  } else if (roll <= 5) loseStrength(ctx, ctx.dice.rn1(3, 3), 'trap:dart');
  else damageHero(ctx, ctx.dice.rn1(10, 6), 'trap:dart');
}

/** `dotrap` (hack.trap.c:106): the hero has stepped onto, or been dropped on, a trap. */
export function springTrap(ctx: Ctx, trap: Trap): void {
  const floor = currentFloor(ctx);
  const at = { x: trap.x, y: trap.y };
  if (trap.seen && ctx.dice.rn2(5) === 0 && trap.kind !== 'pit') {
    emit(ctx, { type: 'trapEscaped', trap: trap.kind, at });
    return;
  }
  const wasHidden = !trap.seen;
  trap.seen = true;
  emit(ctx, { type: 'trapSprung', trap: trap.kind, at });
  if (wasHidden) emit(ctx, { type: 'trapRevealed', trap: trap.kind, at, by: 'sprung' });
  const effect = TRAP_EFFECTS[trap.kind];
  effect(ctx, trap, floor);
}

type TrapEffectFn = (ctx: Ctx, trap: Trap, floor: Floor) => void;

const TRAP_EFFECTS: Readonly<Record<TrapKind, TrapEffectFn>> = {
  sleepingGas(ctx) {
    emit(ctx, { type: 'trapEffect', trap: 'sleepingGas', effect: 'fellAsleep' });
    const turns = ctx.dice.rnd(25);
    if (canBeFrozen(ctx)) freezeHero(ctx, turns);
  },
  bearTrap(ctx) {
    if (isLevitating(ctx.state)) {
      emit(ctx, { type: 'trapEffect', trap: 'bearTrap', effect: 'floatedOver' });
      return;
    }
    const turns = 4 + ctx.dice.rn2(4);
    extrasOf(ctx.state).places.trapped = { kind: 'bearTrap', turns };
    emit(ctx, { type: 'trapEffect', trap: 'bearTrap', effect: 'caught' });
    emit(ctx, { type: 'heldByTrap', trap: 'bearTrap', turnsLeft: turns });
  },
  piercer(ctx, trap, floor) {
    removeTrap(floor, trap);
    const spot = nearestFreeSquare(ctx, trap.x, trap.y);
    if (!spot) return;
    const piercer = makeMonster(ctx.dice, monsterData('piercer'), false);
    piercer.id = ctx.state.nextId++;
    piercer.x = spot.x;
    piercer.y = spot.y;
    floor.monsters.push(piercer);
    if (wearsHelmet(ctx)) {
      emit(ctx, { type: 'trapEffect', trap: 'piercer', effect: 'piercerGlanced' });
    } else if (missileHitsHero(ctx, 3)) {
      emit(ctx, { type: 'trapEffect', trap: 'piercer', effect: 'piercerHit' });
      damageHero(ctx, ctx.dice.d(4, 6), 'piercer');
    } else {
      emit(ctx, { type: 'trapEffect', trap: 'piercer', effect: 'piercerMissed' });
    }
  },
  arrowTrap(ctx) {
    if (missileHitsHero(ctx, 8)) {
      emit(ctx, { type: 'trapEffect', trap: 'arrowTrap', effect: 'arrowHit' });
      damageHero(ctx, ctx.dice.rnd(6), 'trap:arrow');
    } else {
      emit(ctx, { type: 'trapEffect', trap: 'arrowTrap', effect: 'arrowMissed' });
      dropMissile(ctx, 'weapon:arrow');
    }
  },
  dartTrap(ctx) {
    if (missileHitsHero(ctx, 7)) {
      emit(ctx, { type: 'trapEffect', trap: 'dartTrap', effect: 'dartHit' });
      damageHero(ctx, ctx.dice.rnd(3), 'trap:dart');
      if (ctx.state.status === 'playing' && ctx.dice.rn2(6) === 0) poisonedByDart(ctx);
    } else {
      emit(ctx, { type: 'trapEffect', trap: 'dartTrap', effect: 'dartMissed' });
      dropMissile(ctx, 'weapon:dart');
    }
  },
  trapDoor(ctx) {
    if (!trapDoorDrops(ctx)) {
      const helmet = wearsHelmet(ctx);
      emit(ctx, {
        type: 'trapEffect',
        trap: 'trapDoor',
        effect: helmet ? 'rockBlockedByHelmet' : 'rockFell',
      });
      damageHero(ctx, helmet ? 2 : ctx.dice.d(2, 10), 'trap:rock');
      dropMissile(ctx, 'weapon:rock');
      return;
    }
    let newDepth = ctx.state.depth + 1;
    while (ctx.dice.rn2(4) === 0 && newDepth < trapDoorLimit(ctx.state)) newDepth += 1;
    if (
      isLevitating(ctx.state) ||
      (extrasOf(ctx.state).heldBy !== null && extrasOf(ctx.state).heldBy !== undefined)
    ) {
      emit(ctx, { type: 'trapEffect', trap: 'trapDoor', effect: 'trapDoorHeld' });
      return;
    }
    emit(ctx, { type: 'fellThroughTrapDoor', to: newDepth });
    goToFloor(ctx, newDepth, 'scatter');
  },
  teleporter(ctx, trap, floor) {
    if (trap.once) {
      removeTrap(floor, trap);
      vaultTeleport(ctx);
    } else {
      teleportHero(ctx);
    }
  },
  pit(ctx) {
    if (isLevitating(ctx.state)) {
      emit(ctx, { type: 'trapEffect', trap: 'pit', effect: 'pitNoFall' });
      return;
    }
    const turns = ctx.dice.rn1(6, 2);
    extrasOf(ctx.state).places.trapped = { kind: 'pit', turns };
    emit(ctx, { type: 'trapEffect', trap: 'pit', effect: 'pitFall' });
    emit(ctx, { type: 'heldByTrap', trap: 'pit', turnsLeft: turns });
    damageHero(ctx, ctx.dice.rnd(6), 'trap:pit');
    if (ctx.state.status === 'playing') selfTouch(ctx);
  },
};

/** After the hero steps: whatever trap lies under the new square goes off (hack.c:377). */
export function springTrapUnderHero(ctx: Ctx): void {
  const { hero } = ctx.state;
  const trap = trapAt(currentFloor(ctx), hero.x, hero.y);
  if (trap) springTrap(ctx, trap);
}

/**
 * The hero tries to move while held (hack.c:208). A pit takes a turn off the count each try; a
 * bear trap one time in five, or at once when the hero strains diagonally. Returns whether the
 * hero is still held, in which case the try used up the turn.
 */
export function struggleInTrap(ctx: Ctx, dx: number, dy: number): boolean {
  const places = extrasOf(ctx.state).places;
  const held = places.trapped;
  if (!held) return false;
  if (held.kind === 'pit') held.turns -= 1;
  else if ((dx !== 0 && dy !== 0) || ctx.dice.rn2(5) === 0) held.turns -= 1;
  if (held.turns > 0) {
    emit(ctx, { type: 'heldByTrap', trap: held.kind, turnsLeft: held.turns });
    return true;
  }
  places.trapped = null;
  emit(ctx, { type: 'freedFromTrap', trap: held.kind });
  return true;
}

/**
 * The trap part of `dosearch` (hack.search.c:159): each adjacent hidden trap shows itself one
 * search in eight; a piercer found this way drops at once. Says what turned up.
 */
export function searchForTraps(ctx: Ctx, x: number, y: number): 'none' | 'found' | 'piercer' {
  const floor = currentFloor(ctx);
  const trap = trapAt(floor, x, y);
  if (!trap || trap.seen || ctx.dice.rn2(8) !== 0) return 'none';
  const at = { x, y };
  emit(ctx, { type: 'trapRevealed', trap: trap.kind, at, by: 'search' });
  if (trap.kind === 'piercer') {
    removeTrap(floor, trap);
    const piercer = makeMonster(ctx.dice, monsterData('piercer'), false);
    piercer.id = ctx.state.nextId++;
    piercer.x = x;
    piercer.y = y;
    floor.monsters.push(piercer);
    return 'piercer';
  }
  trap.seen = true;
  const cell = y * 80 + x;
  if (!floor.remembered.includes(cell)) floor.remembered.push(cell);
  return 'found';
}

/** Hero-side bookkeeping for a monster entering or struggling in a trap's square. */
function monsterIsLarge(monster: Monster): boolean {
  return LARGE_MONSTER_SYMBOLS.includes(monsterData(monster.kind).symbol);
}

/** `mintrap` (hack.trap.c:209). Returns 0 free, 1 still held, 2 gone (died or fell). */
export function monsterEntersTrap(ctx: Ctx, monster: Monster): 0 | 1 | 2 {
  const floor = currentFloor(ctx);
  const trap = trapAt(floor, monster.x, monster.y);
  if (!trap) {
    monster.trapped = false;
    return 0;
  }
  if (monster.trapped) {
    if (ctx.dice.rn2(40) === 0) monster.trapped = false;
    return monster.trapped ? 1 : 0;
  }
  const bit = trapBit(trap.kind);
  if (((monster.trapsSeen ?? 0) & bit) !== 0 && ctx.dice.rn2(4) !== 0) return 0;
  monster.trapsSeen = (monster.trapsSeen ?? 0) | bit;
  const at = { x: monster.x, y: monster.y };
  const symbol = monsterData(monster.kind).symbol;
  const seenByHero = visibleTiles(ctx.state).has(monster.y * 80 + monster.x);
  const caught = () =>
    emit(ctx, {
      type: 'monsterTrapped',
      monster: monster.id,
      trap: trap.kind,
      at,
      seen: seenByHero,
    });

  switch (trap.kind) {
    case 'bearTrap':
      if (monsterIsLarge(monster)) {
        monster.trapped = true;
        caught();
      }
      break;
    case 'pit':
      if (!"EywBfk'& ".includes(symbol)) {
        monster.trapped = true;
        caught();
      }
      break;
    case 'sleepingGas':
      if (!monster.asleep && !monster.frozen) {
        monster.asleep = true;
        caught();
      }
      break;
    case 'teleporter': {
      const spot = randomFreeSquare(ctx);
      if (spot) {
        monster.x = spot.x;
        monster.y = spot.y;
        emit(ctx, { type: 'monsterTeleported', monster: monster.id, from: at, to: spot });
      }
      break;
    }
    case 'arrowTrap':
      return hurtByTrap(ctx, monster, trap.kind, 3);
    case 'dartTrap':
      return hurtByTrap(ctx, monster, trap.kind, 2);
    case 'trapDoor':
      if (!trapDoorDrops(ctx)) return hurtByTrap(ctx, monster, trap.kind, 10);
      if (symbol !== 'w') return monsterFalls(ctx, monster);
      break;
    case 'piercer':
      break;
  }
  return monster.trapped ? 1 : 0;
}

function hurtByTrap(ctx: Ctx, monster: Monster, kind: TrapKind, damage: number): 0 | 2 {
  monster.hp -= damage;
  emit(ctx, { type: 'monsterTrapHit', monster: monster.id, trap: kind, damage });
  if (monster.hp >= 1) return 0;
  monsterDied(ctx, monster, 0);
  return 2;
}

/** `fall_down` (hack.dog.c:146): it drops out of this floor and turns up on the hero's next one. */
function monsterFalls(ctx: Ctx, monster: Monster): 2 {
  removeMonster(ctx, monster);
  monster.tame = false;
  delete monster.pet;
  monster.trapped = false;
  extrasOf(ctx.state).places.fallen.push(monster);
  emit(ctx, { type: 'monsterFellAway', monster: monster.id });
  return 2;
}

/** `mfndpos` (hack.mon.c:651): a monster steers clear of a trap kind it has been caught by. */
export function knowsTrapAt(floor: Floor, monster: Monster, x: number, y: number): boolean {
  const trap = trapAt(floor, x, y);
  return trap !== undefined && ((monster.trapsSeen ?? 0) & trapBit(trap.kind)) !== 0;
}
