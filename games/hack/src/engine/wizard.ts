import type { Ctx } from './context';
import { canBeFrozen, currentFloor, emit, freezeHero } from './context';
import { extrasOf } from './extras';
import { removeFromHero } from './inventory';
import { hitHero } from './mattack';
import { buzz } from './rays';
import { isRealAmulet } from './score';
import { heroCanSee } from './specials';
import { makeMonster, placeMonster, summonMonster } from './spawn';
import { COMMON_MONSTERS, monsterData } from './tables';
import type { Monster, WizardAct } from './types';
import { dist2, monsterAt, nearestFreeSquare, roomIndexAt } from './world';

const WIZARD = 'wizard of Yendor';
/** One chance in this many that the Wizard tries magic on a turn he is in line with the hero. */
const WIZARD_SPELL_ONE_IN = 6;
/** From this distance in a straight line the Wizard or a dragon will try to hit the hero. */
const BOLT_RANGE = 8;
/** The shapes the Wizard's double may wear (`wizapp`, hack.wizard.c:80). */
const DOUBLE_LOOKS = '@DNPTUVXcemntx';

export const isWizard = (monster: Monster): boolean => monster.kind === WIZARD;

function heroHoldsAmulet(ctx: Ctx): boolean {
  return ctx.state.hero.inventory.some((i) => i.type === 'amulet:amulet of Yendor');
}

function note(ctx: Ctx, monster: Monster, act: WizardAct): void {
  emit(ctx, { type: 'wizardActed', monster: monster.id, act });
}

/**
 * `amulet` (hack.wizard.c:84): once the Amulet exists and a hero carries the real one, a sleeping
 * Wizard on the floor stirs, one turn in forty.
 */
export function wakeWizardForAmulet(ctx: Ctx): void {
  if (!extrasOf(ctx.state).places.amuletMade) return;
  const { hero } = ctx.state;
  for (const monster of currentFloor(ctx).monsters) {
    if (!isWizard(monster) || !monster.asleep || ctx.dice.rn2(40) !== 0) continue;
    if (!hero.inventory.some(isRealAmulet)) continue;
    monster.asleep = false;
    if (dist2(monster.x, monster.y, hero.x, hero.y) > 2) note(ctx, monster, 'noticed');
    return;
  }
}

/** The Amulet at the head of the Wizard's belongings, if that is what he carries (`minvent`). */
function holdsRealAmulet(monster: Monster): boolean {
  const head = monster.inventory[monster.inventory.length - 1];
  return head !== undefined && isRealAmulet(head);
}

/**
 * `wiz_hit` (hack.wizard.c:106): the Wizard's turn next to the hero. He vanishes with the Amulet
 * in hand, walks to one lying about, or fights, with a chance of taking the Amulet from the hero.
 * Returns true when he has gone from this floor.
 */
export function wizardHit(ctx: Ctx, wizard: Monster): boolean {
  if (holdsRealAmulet(wizard)) {
    vanish(ctx, wizard);
    return true;
  }
  if (!heroHoldsAmulet(ctx) && !fetchLyingAmulet(ctx, wizard)) return false;
  if (ctx.dice.rn2(2) !== 0) {
    const data = monsterData(wizard.kind);
    if (
      hitHero(ctx, wizard, data, ctx.dice.d(data.damageDice, data.damageSides)) &&
      ctx.dice.rn2(20) === 0
    ) {
      stealAmulet(ctx, wizard);
    }
  } else {
    inRange(ctx, wizard);
  }
  return false;
}

/** `fall_down` (hack.dog.c:146): he leaves the floor and turns up on the next one the hero visits. */
function vanish(ctx: Ctx, wizard: Monster): void {
  const floor = currentFloor(ctx);
  floor.monsters = floor.monsters.filter((m) => m !== wizard);
  wizard.tame = false;
  extrasOf(ctx.state).places.fallen.push(wizard);
  emit(ctx, { type: 'monsterVanished', monster: wizard.id, why: 'wizardLeft' });
}

/**
 * With no Amulet on the hero, the Wizard goes straight to one lying on this floor and picks it up
 * (when nobody stands on it). Returns true to carry on to the fight, false when he did something
 * else or has no idea where it is.
 */
function fetchLyingAmulet(ctx: Ctx, wizard: Monster): boolean {
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  const lying = floor.items.find((e) => isRealAmulet(e.item));
  if (!lying) return false;
  const heroOnIt = hero.x === lying.x && hero.y === lying.y;
  if (heroOnIt || monsterAt(floor, lying.x, lying.y)) return true;
  wizard.x = lying.x;
  wizard.y = lying.y;
  floor.items = floor.items.filter((e) => e !== lying);
  wizard.inventory.push(lying.item);
  note(ctx, wizard, 'fetchedAmulet');
  return false;
}

/** `stealamulet` (hack.steal.c:239): the first amulet the hero carries goes to the Wizard. */
function stealAmulet(ctx: Ctx, wizard: Monster): void {
  const { hero } = ctx.state;
  const amulet = hero.inventory.find((i) => i.type === 'amulet:amulet of Yendor');
  if (!amulet) return;
  removeFromHero(ctx, amulet.id);
  wizard.inventory.push(amulet);
  ctx.state.carriesAmulet = hero.inventory.some(isRealAmulet);
  note(ctx, wizard, 'tookAmulet');
  emit(ctx, { type: 'amuletLost', monster: wizard.id });
}

const sign = (n: number): number => Math.sign(n);

/**
 * `inrange` (hack.wizard.c:149): a dragon breathes fire, and the Wizard works magic, at a hero in
 * the same room or corridor and in a straight line less than eight squares away.
 */
export function inRange(ctx: Ctx, monster: Monster): void {
  const { hero } = ctx.state;
  const symbol = monsterData(monster.kind).symbol;
  if (symbol !== '1' && monster.cancelled) return;
  const floor = currentFloor(ctx);
  if (roomIndexAt(floor, hero.x, hero.y) !== roomIndexAt(floor, monster.x, monster.y)) return;
  const tx = hero.x - monster.x;
  const ty = hero.y - monster.y;
  const lined =
    (tx === 0 && Math.abs(ty) < BOLT_RANGE) ||
    (ty === 0 && Math.abs(tx) < BOLT_RANGE) ||
    (Math.abs(tx) === Math.abs(ty) && Math.abs(tx) < BOLT_RANGE);
  if (!lined) return;
  if (symbol === 'D') {
    emit(ctx, { type: 'breath', monster: monster.id, ray: 'dragonFire' });
    buzz(ctx, -1, { x: monster.x, y: monster.y }, sign(tx), sign(ty), monster.id);
  } else if (symbol === '1') {
    wizardMagic(ctx, monster, sign(tx), sign(ty));
  }
}

function wizardMagic(ctx: Ctx, wizard: Monster, dx: number, dy: number): void {
  const { dice } = ctx;
  if (dice.rn2(WIZARD_SPELL_ONE_IN) !== 0) return;
  if (wizard.cancelled || dice.rn2(2) !== 0) {
    note(ctx, wizard, 'cursed');
    if (dice.rn2(3) === 0) {
      delete wizard.speedMod;
      delete wizard.invisible;
    }
    if (dice.rn2(3) === 0) delete wizard.cancelled;
    return;
  }
  const hidden = extrasOf(ctx.state).invisible > 0;
  if (heroCanSee(ctx, wizard)) {
    if (dice.rn2(6) === 0 && !hidden) {
      note(ctx, wizard, 'hypnotized');
      if (canBeFrozen(ctx)) freezeHero(ctx, dice.rn2(3) + 3);
      return;
    }
  }
  note(ctx, wizard, 'chanted');
  switch (dice.rn2(hidden ? 5 : 6)) {
    case 0:
      summonMonster(ctx, null);
      note(ctx, wizard, 'summoned');
      break;
    case 1:
      aggravate(ctx);
      note(ctx, wizard, 'aggravated');
      tryClone(ctx, wizard);
      break;
    case 2:
      tryClone(ctx, wizard);
      break;
    case 3:
      if (wizard.speedMod === 'slow') delete wizard.speedMod;
      else wizard.speedMod = 'fast';
      note(ctx, wizard, 'sped');
      break;
    case 4:
      wizard.invisible = true;
      break;
    default:
      note(ctx, wizard, 'thundered');
      buzz(ctx, -dice.rnd(3), { x: wizard.x, y: wizard.y }, dx, dy, wizard.id);
      break;
  }
}

function tryClone(ctx: Ctx, wizard: Monster): void {
  const wizards = currentFloor(ctx).monsters.filter(isWizard).length;
  if (wizards === 1 && ctx.dice.rnd(5) === 1) cloneWizard(ctx, wizard);
}

/**
 * `aggravate` (hack.wizard.c:236): every creature on the floor wakes, and some frozen ones thaw.
 * The Wizard's "Destroy the thief" also reaches the ring of aggravate monster's wearer in spirit.
 */
export function aggravate(ctx: Ctx): void {
  for (const monster of currentFloor(ctx).monsters) {
    monster.asleep = false;
    if (monster.frozen && ctx.dice.rn2(5) === 0) delete monster.frozen;
  }
}

/**
 * `clonewiz` (hack.wizard.c:254): a second Wizard stands beside the first, looking like some other
 * creature. In the original the call names the first Wizard's own square, so it always fails;
 * Deepwick puts the double on the nearest free square instead.
 */
function cloneWizard(ctx: Ctx, wizard: Monster): void {
  const look = DOUBLE_LOOKS[ctx.dice.rn2(DOUBLE_LOOKS.length)]!;
  const costume = COMMON_MONSTERS.find((m) => m.symbol === look);
  const spot = nearestFreeSquare(ctx, wizard.x, wizard.y);
  if (!spot) return;
  const double = placeMonster(ctx, makeMonster(ctx.dice, monsterData(WIZARD), false), spot);
  if (costume) double.appearsAs = costume.key;
  double.memory = { ...wizard.memory };
  note(ctx, wizard, 'cloned');
  emit(ctx, { type: 'monsterAppeared', monster: double.id, by: 'cloned' });
}
