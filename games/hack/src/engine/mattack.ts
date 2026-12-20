import type { MonsterData } from '../data/types';
import { computeArmourClass } from './abilities';
import type { Ctx } from './context';
import { canBeFrozen, currentFloor, emit, freezeHero, heroIsAlive } from './context';
import { extrasOf } from './extras';
import { damageHero, drainLevel, killHero, loseStrength } from './hero';
import { removeFromHero } from './inventory';
import { hasProperty, isRingWorn } from './properties';
import { ringOff } from './rings';
import { buzz } from './rays';
import { FLEE_FOREVER, removeMonster } from './combat';
import { isRealAmulet } from './score';
import { holdHero, revealHidden, swallowHero } from './specials';
import { summonMonster } from './spawn';
import { objectData } from './tables';
import { statsOf } from './pet';
import type { Item, Monster } from './types';
import { randomFreeSquare } from './world';
import { wizardHit } from './wizard';

/** `hitu` (hack.mhitu.c:405): one blow of `damage` at the hero. Returns whether it landed. */
export function hitHero(ctx: Ctx, monster: Monster, data: MonsterData, damage: number): boolean {
  const { hero } = ctx.state;
  if (extrasOf(ctx.state).swallowedBy) return false;
  if (monster.hidden) revealHidden(ctx, monster, 'attacked');
  let armour = hero.armourClass;
  if (armour < 0) {
    damage += armour;
    if (damage <= 0) damage = 1;
    armour = -ctx.dice.rn2(-armour);
  }
  let toHit = armour + data.level;
  if (ctx.helpless) toHit += 4;
  if ((extrasOf(ctx.state).invisible > 0 && data.symbol !== 'I') || monster.blinded > 0) toHit -= 2;
  if (monster.trapped) toHit -= 2;
  const hit = toHit > ctx.dice.rnd(20);
  emit(ctx, {
    type: 'attack',
    attacker: monster.id,
    target: 'hero',
    hit,
    damage: hit ? damage : 0,
  });
  if (hit) damageHero(ctx, damage, monster.kind);
  return hit;
}

/** `poisoned` (hack.mon.c:681): a tenth of the time it kills outright; resistance ignores it. */
function poisonHero(ctx: Ctx, monster: Monster): void {
  if (hasProperty(ctx.state, 'poisonResistance')) return;
  const roll = ctx.dice.rn2(10);
  if (roll === 0) killHero(ctx, 'poison');
  else if (roll <= 5) loseStrength(ctx, ctx.dice.rn1(3, 3), monster.kind);
  else damageHero(ctx, ctx.dice.rn1(10, 6), monster.kind);
}

/**
 * The monster teleports itself to a random spot (`rloc`, hack.makemon.c:239). A long worm stays
 * put; a hero inside the monster goes along, and one it was holding is let go.
 */
export function relocateMonster(ctx: Ctx, monster: Monster): void {
  if (monster.tail) return;
  const spot = randomFreeSquare(ctx);
  if (!spot) return;
  const from = { x: monster.x, y: monster.y };
  monster.x = spot.x;
  monster.y = spot.y;
  const extras = extrasOf(ctx.state);
  if (extras.swallowedBy === monster.id) {
    ctx.state.hero.x = spot.x;
    ctx.state.hero.y = spot.y;
  } else if (extras.heldBy === monster.id) {
    extras.heldBy = null;
    emit(ctx, { type: 'heldBreak', monster: monster.id });
  }
  emit(ctx, { type: 'monsterTeleported', monster: monster.id, from, to: spot });
}

function somePurseGold(ctx: Ctx): number {
  const { gold } = ctx.state.hero;
  if (gold < 100) return gold;
  return ctx.dice.rnd(Math.min(gold, 10000));
}

function takeFlight(ctx: Ctx, monster: Monster): void {
  relocateMonster(ctx, monster);
  monster.fleeing = FLEE_FOREVER;
}

/** `stealgold` (hack.steal.c:82): a leprechaun's touch lightens the purse. */
function stealGold(ctx: Ctx, monster: Monster): void {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  const pile = floor.items.find(
    (e) => e.x === hero.x && e.y === hero.y && e.item.type === 'gold piece',
  );
  if (pile && (hero.gold === 0 || pile.item.quantity > hero.gold || ctx.dice.rn2(5) === 0)) {
    floor.items = floor.items.filter((e) => e !== pile);
    monster.gold = (monster.gold ?? 0) + pile.item.quantity;
    emit(ctx, { type: 'stolen', monster: monster.id, what: 'gold', amount: pile.item.quantity });
    if (hero.gold === 0 || ctx.dice.rn2(5) === 0) takeFlight(ctx, monster);
  } else if (hero.gold > 0) {
    const amount = somePurseGold(ctx);
    hero.gold -= amount;
    monster.gold = (monster.gold ?? 0) + amount;
    emit(ctx, { type: 'stolen', monster: monster.id, what: 'gold', amount });
    takeFlight(ctx, monster);
  }
}

/**
 * `steal` (hack.steal.c:140): a thief fairy takes one thing, worn things counting five times as
 * likely. Armour is taken off the hero (a seduction that costs the hero its dressing time) and a
 * ring comes off whether cursed or not. Returns whether the thief should flee.
 */
function stealItem(ctx: Ctx, monster: Monster): boolean {
  const { hero } = ctx.state;
  const isWorn = (item: Item) => hero.worn.includes(item.id) || isRingWorn(hero, item.id);
  const candidates = hero.inventory;
  if (candidates.length === 0) return true;
  const weightOf = (item: Item) => (isWorn(item) ? 5 : 1);
  let roll = ctx.dice.rn2(candidates.reduce((sum, item) => sum + weightOf(item), 0));
  const loot = candidates.find((item) => (roll -= weightOf(item)) < 0)!;
  if (isRingWorn(hero, loot.id)) {
    ringOff(ctx, loot);
  } else if (hero.worn.includes(loot.id)) {
    const slowToRemove = !ctx.helpless && objectData(loot.type)?.armourClass !== undefined;
    hero.worn = hero.worn.filter((id) => id !== loot.id);
    if (slowToRemove && loot.type !== 'armour:shield')
      freezeHero(ctx, objectData(loot.type)?.delay ?? 0);
  }
  if (hero.wielded === loot.id) hero.wielded = null;
  removeFromHero(ctx, loot.id);
  hero.armourClass = computeArmourClass(hero);
  monster.inventory.push(loot);
  ctx.state.carriesAmulet = hero.inventory.some(isRealAmulet);
  emit(ctx, {
    type: 'stolen',
    monster: monster.id,
    what: loot.type === 'amulet:amulet of Yendor' ? 'amulet' : 'item',
    item: { ...loot },
  });
  return true;
}

/** Hitting the hero's body armour or cloak first decides whether special attacks take hold. */
function armourBlocksSpecials(ctx: Ctx): boolean {
  const { hero } = ctx.state;
  const body = hero.inventory.find(
    (i) =>
      hero.worn.includes(i.id) &&
      objectData(i.type)?.objectClass === 'armour' &&
      !['armour:helmet', 'armour:shield', 'armour:pair of gloves'].includes(i.type),
  );
  if (!body) return false;
  const cancellation = objectData(body.type)?.magicCancellation ?? 0;
  return !(cancellation < ctx.dice.rnd(3) || ctx.dice.rn2(50) === 0);
}

/** `youswld` (hack.mon.c:249): the swallower digests the hero a little each turn. */
function digestHero(ctx: Ctx, monster: Monster, symbol: string): void {
  const extras = extrasOf(ctx.state);
  const { hero } = ctx.state;
  const dice = ctx.dice;
  let damage: number;
  let limit: number;
  switch (symbol) {
    case ',':
      damage = hero.armourClass > 0 ? hero.armourClass + 4 : 4;
      limit = 5;
      break;
    case "'":
      damage = dice.rnd(6);
      limit = 7;
      break;
    case 'P':
      damage = dice.d(2, 4);
      limit = 12;
      break;
    default:
      killHero(ctx, monster.kind);
      return;
  }
  hero.hp -= damage;
  const turns = extras.swallowedTurns ?? 0;
  extras.swallowedTurns = turns + 1;
  if (turns >= limit) hero.hp = -1;
  if (hero.hp < 1) killHero(ctx, monster.kind);
}

/** What a swallowed hero can suffer: only the swallower, and a cockatrice's hiss outside. */
function attackSwallowedHero(ctx: Ctx, monster: Monster, symbol: string): void {
  const swallowerId = extrasOf(ctx.state).swallowedBy;
  if (swallowerId !== monster.id) {
    if (symbol === 'c' && ctx.dice.rn2(13) === 0) killHero(ctx, monster.kind);
    return;
  }
  digestHero(ctx, monster, symbol);
}

/** `mhitu` (hack.mhitu.c:77): a monster next to the hero attacks, by its kind's own routine. */
export function monsterAttacksHero(ctx: Ctx, monster: Monster): void {
  const data = statsOf(monster);
  const { symbol } = data;
  if (extrasOf(ctx.state).swallowedBy) {
    attackSwallowedHero(ctx, monster, symbol);
    return;
  }
  if (symbol === 'c' && extrasOf(ctx.state).stoned > 0) return;
  const strike = (damage: number): boolean =>
    heroIsAlive(ctx) && hitHero(ctx, monster, data, damage);

  const noBasicBlow = '1&DuxynNF'.includes(symbol);
  const landed = noBasicBlow ? false : strike(ctx.dice.d(data.damageDice, data.damageSides));
  const special = landed && !monster.cancelled && !armourBlocksSpecials(ctx);
  const { dice } = ctx;
  const { hero } = ctx.state;
  const extras = extrasOf(ctx.state);

  switch (symbol) {
    case '1':
      if (wizardHit(ctx, monster)) return;
      break;
    case '&':
      if (!monster.shapeChanger && !monster.cancelled && dice.rn2(13) === 0) {
        summonDemon(ctx);
      } else {
        strike(dice.d(2, 6));
        strike(dice.d(2, 6));
        strike(dice.rnd(3));
        strike(dice.rnd(3));
        strike(dice.rn1(4, 2));
      }
      break;
    case ',':
      if (landed) swallowHero(ctx, monster);
      break;
    case "'":
      if (landed) swallowHero(ctx, monster);
      break;
    case 'A':
      if (special && dice.rn2(2) === 0 && !hasProperty(ctx.state, 'poisonResistance')) {
        loseStrength(ctx, 1, monster.kind);
      }
      break;
    case 'C':
      strike(dice.rnd(6));
      break;
    case 'c':
      if (dice.rn2(5) === 0 && (special || dice.rn2(20) === 0)) {
        if (extras.stoned === 0) extras.stoned = 5;
      }
      break;
    case 'D':
      if (dice.rn2(6) !== 0 || monster.cancelled) {
        strike(dice.d(3, 10));
        strike(dice.rnd(8));
        strike(dice.rnd(8));
      } else {
        emit(ctx, { type: 'breath', monster: monster.id, ray: 'dragonFire' });
        buzz(
          ctx,
          -1,
          { x: monster.x, y: monster.y },
          hero.x - monster.x,
          hero.y - monster.y,
          monster.id,
        );
      }
      break;
    case 'd':
      strike(dice.d(2, 4));
      break;
    case 'e':
      strike(dice.d(3, 6));
      break;
    case 'F':
      if (monster.cancelled) break;
      explodeFreezingSphere(ctx, monster);
      return;
    case 'g':
      if (special && dice.rn2(3) === 0 && canBeFrozen(ctx)) freezeHero(ctx, dice.rnd(10));
      break;
    case 'h':
      if (special && dice.rn2(5) === 0 && canBeFrozen(ctx)) freezeHero(ctx, dice.rnd(10));
      break;
    case 'j': {
      const both = strike(dice.rnd(3)) && strike(dice.rnd(3));
      if (both) {
        strike(dice.rnd(4));
        strike(dice.rnd(4));
      }
      break;
    }
    case 'k':
      if ((strike(dice.rnd(4)) || dice.rn2(3) === 0) && special) poisonHero(ctx, monster);
      break;
    case 'L':
      if (landed) stealGold(ctx, monster);
      break;
    case 'N':
      if (monster.cancelled) {
        if (dice.rn2(3) !== 0) relocateMonster(ctx, monster);
      } else if (stealItem(ctx, monster)) {
        relocateMonster(ctx, monster);
        monster.fleeing = FLEE_FOREVER;
      }
      break;
    case 'n':
      nurseVisit(ctx, monster, strike);
      break;
    case 'o':
      owlbearHug(ctx, monster, strike);
      break;
    case 'P':
      if (special && dice.rn2(4) === 0) swallowHero(ctx, monster);
      else strike(dice.d(2, 4));
      break;
    case 'Q':
      strike(dice.rnd(2));
      strike(dice.rnd(2));
      break;
    case 'R':
      if (landed) rustArmour(ctx, special);
      break;
    case 'S':
      if (special && dice.rn2(8) === 0) poisonHero(ctx, monster);
      break;
    case 's':
      if (landed && dice.rn2(8) === 0) poisonHero(ctx, monster);
      strike(dice.rnd(8));
      strike(dice.rnd(8));
      break;
    case 'T':
      strike(dice.rnd(6));
      strike(dice.rnd(6));
      break;
    case 't':
      if (dice.rn2(5) === 0) relocateMonster(ctx, monster);
      break;
    case 'u':
      monster.fleeing = FLEE_FOREVER;
      break;
    case 'U':
      strike(dice.d(3, 4));
      strike(dice.d(3, 4));
      break;
    case 'v':
      if (special && !extras.heldBy) holdHero(ctx, monster);
      break;
    case 'V':
      if (landed) damageHero(ctx, 4, monster.kind);
      if (special) drainLevel(ctx, monster.kind);
      break;
    case 'W':
      if (special) drainLevel(ctx, monster.kind);
      break;
    case 'w':
      if (landed) monster.tail?.forEach(() => strike(1));
      break;
    case 'X':
      strike(dice.rnd(5));
      strike(dice.rnd(5));
      strike(dice.rnd(5));
      break;
    case 'x':
      damageHero(ctx, 2, monster.kind);
      break;
    case 'y':
      if (monster.cancelled) break;
      flashBlind(ctx, monster);
      return;
    case 'Y':
      strike(dice.rnd(6));
      break;
    default:
      break;
  }
}

/** The demon calls another demon to the hero's side (hack.mhitu.c:149). */
function summonDemon(ctx: Ctx): void {
  const demon = summonMonster(ctx, 'demon');
  if (demon) emit(ctx, { type: 'monsterAppeared', monster: demon.id, by: 'summoned' });
}

/** The owlbear's two paws, and the hug that follows (hack.mhitu.c:264). */
function owlbearHug(ctx: Ctx, monster: Monster, strike: (damage: number) => boolean): void {
  const extras = extrasOf(ctx.state);
  const { hero } = ctx.state;
  const first = strike(ctx.dice.rnd(6));
  const second = strike(ctx.dice.rnd(6));
  if (second && first && !extras.heldBy && ctx.dice.rn2(2) === 0) {
    holdHero(ctx, monster);
    hero.hp -= ctx.dice.d(2, 8);
  } else if (extras.heldBy === monster.id) {
    hero.hp -= ctx.dice.d(2, 8);
  }
  if (hero.hp < 1) killHero(ctx, monster.kind);
}

function explodeFreezingSphere(ctx: Ctx, monster: Monster): void {
  const { hero } = ctx.state;
  if (!hasProperty(ctx.state, 'coldResistance')) {
    const blasted = 17 - Math.floor(hero.level / 2) > ctx.dice.rnd(20);
    damageHero(ctx, ctx.dice.d(blasted ? 6 : 3, 6), monster.kind);
  }
  removeMonster(ctx, monster);
}

/** A yellow light bursts and dazzles (hack.mhitu.c: case 'y'); it does not survive. */
function flashBlind(ctx: Ctx, monster: Monster): void {
  const { hero } = ctx.state;
  removeMonster(ctx, monster);
  hero.blinded += ctx.dice.d(4, 12);
}

/** The nurse heals a hero with empty hands and bare of armour, and hurts everyone else. */
function nurseVisit(ctx: Ctx, monster: Monster, strike: (damage: number) => boolean): void {
  const { hero } = ctx.state;
  if (hero.wielded === null && hero.worn.length === 0) {
    const healed = ctx.dice.rnd(7);
    hero.hp = Math.min(hero.hpMax, hero.hp + healed);
    emit(ctx, { type: 'nurseHealed', monster: monster.id, amount: healed });
    if (ctx.dice.rn2(7) === 0) hero.hpMax += 1;
    if (ctx.dice.rn2(50) === 0) relocateMonster(ctx, monster);
    return;
  }
  strike(ctx.dice.d(2, 6));
  strike(ctx.dice.d(2, 6));
}

/** The rust monster's touch eats at a helmet, else at body armour that can rust. */
function rustArmour(ctx: Ctx, specialLanded: boolean): void {
  const { hero } = ctx.state;
  const worn = hero.inventory.filter((i) => hero.worn.includes(i.id));
  const helmet = worn.find((i) => i.type === 'armour:helmet');
  if (helmet && helmet.enchantment >= -1) {
    helmet.enchantment -= 1;
    return;
  }
  const rustable = [
    'armour:plate mail',
    'armour:splint mail',
    'armour:banded mail',
    'armour:chain mail',
    'armour:scale mail',
    'armour:ring mail',
  ];
  const body = worn.find((i) => rustable.includes(i.type));
  if (specialLanded && body && body.enchantment >= -1) body.enchantment -= 1;
}
