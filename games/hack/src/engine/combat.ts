import { isLevitating } from './properties';
import type { MonsterData } from '../data/types';
import { strengthDamageBonus, strengthHitBonus, weightOverCapacity } from './abilities';
import type { Ctx } from './context';
import { currentFloor, emit, freezeHero, heroIsAlive } from './context';
import { extrasOf } from './extras';
import { applyLevelUps, killHero } from './hero';
import { dropOnFloor, wieldedItem, takeFromInventory } from './inventory';
import { randomItem } from './objects';
import {
  LARGE_MONSTER_SYMBOLS,
  MELEE_WEAPON_TYPES,
  monsterData,
  objectData,
  remainsKeyFor,
} from './tables';
import type { Item, Monster, Point } from './types';
import { passable } from './world';
import { rememberHero } from './memory';
import { wipeHeroEngraving } from './engrave';
import { ringDamageBonus } from './properties';
import { addScoreExperience } from './score';
import {
  cutWorm,
  heroIsSwallowed,
  holdHero,
  releaseHero,
  releaseLoot,
  revealHidden,
  revealMimic,
} from './specials';
import { statsOf } from './pet';
import { shopkeeperDied } from './places/shops';

const isLetter = (symbol: string): boolean => /^[@A-Za-z]$/.test(symbol);

export function isLarge(data: MonsterData): boolean {
  return LARGE_MONSTER_SYMBOLS.includes(data.symbol);
}

/**
 * `mondead` (hack.mon.c:634): the creature is gone, whatever it carried falls where it stood and
 * the hero is let go if it was holding or had swallowed them.
 */
/** `relobj` (hack.mon.c:1067): what a dying creature carried falls where it stood. */
export function dropCarried(ctx: Ctx, monster: Monster): void {
  const carried = monster.inventory;
  monster.inventory = [];
  for (const item of carried) dropOnFloor(ctx, item, { x: monster.x, y: monster.y });
}

export function removeMonster(ctx: Ctx, monster: Monster): void {
  releaseHero(ctx, monster);
  releaseLoot(ctx, monster);
  const floor = currentFloor(ctx);
  floor.monsters = floor.monsters.filter((m) => m.id !== monster.id);
  if (monster.shop) shopkeeperDied(ctx, monster);
}

/** Remains remember the turn they were made in `enchantment`; they rot away after 250 turns. */
export function makeRemains(ctx: Ctx, symbol: string): Item | null {
  const type = remainsKeyFor(symbol);
  if (!type) return null;
  return {
    id: 0,
    type,
    quantity: 1,
    enchantment: ctx.state.turn,
    cursed: false,
    known: false,
  };
}

/** What a monster is worth when the hero kills it (`killed`, hack.mon.c:801). */
export function experienceFor(data: MonsterData): number {
  let points = 1 + data.level * data.level;
  if (data.armourClass < 3) points += 2 * (7 - data.armourClass);
  if ('AcsSDXaeRTVWU&In:P'.includes(data.symbol)) points += 2 * data.level;
  if ('DeV&P'.includes(data.symbol)) points += 7 * data.level;
  if (data.level > 6) points += 50;
  if (data.symbol === ';') points += 1000;
  return points;
}

/**
 * The hero killed it: experience, levels, and the leavings of `killed` (hack.mon.c:801). A
 * minotaur leaves a wand of digging and a long worm a worm tooth; most things leave remains two
 * times in three and otherwise whatever random object turns up, four times in five.
 */
export function heroKilledMonster(ctx: Ctx, monster: Monster): void {
  if (monster.shapeChanger) monster.kind = 'chameleon';
  const data = monsterData(monster.kind);
  const points = experienceFor(data);
  ctx.state.hero.experience += points;
  addScoreExperience(ctx, points);
  emit(ctx, {
    type: 'killed',
    monster: monster.id,
    kind: monster.kind,
    by: 'hero',
    experience: points,
  });
  dropCarried(ctx, monster);
  removeMonster(ctx, monster);
  applyLevelUps(ctx);

  const at = { x: monster.x, y: monster.y };
  if (data.symbol === 'm') dropOnFloor(ctx, makeSpecific(ctx, 'wand:digging'), at);
  if (data.symbol === 'w') dropOnFloor(ctx, makeSpecific(ctx, 'weapon:worm tooth'), at);

  let remainsOfKind = isLetter(data.symbol);
  if (remainsOfKind && !'mw'.includes(data.symbol) && ctx.dice.rn2(3) === 0) remainsOfKind = false;
  if (!passable(currentFloor(ctx), at.x, at.y)) return;
  if (ctx.state.hero.x === at.x && ctx.state.hero.y === at.y) return;
  if (!'NTVm&'.includes(data.symbol) && ctx.dice.rn2(5) === 0) return;
  const leaving = remainsOfKind ? makeRemains(ctx, data.symbol) : null;
  dropOnFloor(ctx, leaving ?? randomItem(ctx.dice, ctx.state.mode), at);
}

function makeSpecific(ctx: Ctx, type: string): Item {
  const item: Item = { id: 0, type, quantity: 1, enchantment: 0, cursed: false, known: false };
  if (type === 'wand:digging') item.enchantment = ctx.dice.rn1(5, 4);
  return item;
}

/** A monster killed by another creature (`mondied`, hack.fight.c:146): remains two times in three. */
export function monsterDied(ctx: Ctx, monster: Monster, killerId: number | 'hero'): void {
  const data = monsterData(monster.kind);
  emit(ctx, {
    type: 'killed',
    monster: monster.id,
    kind: monster.kind,
    by: killerId,
    experience: 0,
  });
  dropCarried(ctx, monster);
  removeMonster(ctx, monster);
  if (isLetter(data.symbol) && ctx.dice.rn2(3) !== 0) {
    const leaving = makeRemains(ctx, data.symbol);
    if (leaving) dropOnFloor(ctx, leaving, { x: monster.x, y: monster.y });
  }
}

/** Gives a monster the awareness a blow brings: awake, angry, and aware of the hero. */
export function wakeUp(ctx: Ctx, monster: Monster): void {
  monster.asleep = false;
  if (monster.disguise) revealMimic(ctx, monster, 'hurt');
  if (monster.peaceful && !monster.tame) monster.peaceful = false;
  rememberHero(monster, ctx.state.hero);
}

const BODY_WEAPON_DIE = 2;

/** How hard a hit lands: the rules of `hmon` (hack.fight.c:219). */
export function rollHeroDamage(
  ctx: Ctx,
  target: MonsterData,
  weapon: Item | undefined,
  thrown: boolean,
): number {
  const { dice } = ctx;
  const { hero } = ctx.state;
  let damage: number;
  const data = weapon ? objectData(weapon.type) : undefined;
  const isWeaponLike =
    weapon && (data?.objectClass === 'weapon' || weapon.type === 'tool:pick-axe');
  if (!weapon) {
    damage = dice.rnd(BODY_WEAPON_DIE);
  } else if (isWeaponLike) {
    const wielded = weapon.id === hero.wielded && !thrown;
    if (wielded && !MELEE_WEAPON_TYPES.has(weapon.type)) {
      damage = dice.rnd(BODY_WEAPON_DIE);
    } else {
      const sides = (isLarge(target) ? data?.damageLarge : data?.damageSmall) ?? BODY_WEAPON_DIE;
      damage = dice.rnd(sides);
      if (isLarge(target) && weapon.type === 'weapon:two handed sword') damage += dice.d(2, 6);
      else if (isLarge(target) && weapon.type === 'weapon:flail') damage += dice.rnd(4);
      damage += weapon.enchantment;
    }
  } else {
    const heft = Math.trunc((data?.weight ?? 0) / 10);
    damage = heft < 1 ? 1 : Math.min(6, dice.rnd(heft));
  }
  damage += strengthDamageBonus(hero.strength) + ringDamageBonus(hero);
  return Math.max(1, damage);
}

/**
 * The hero's melee blow (`attack`, hack.fight.c:346). Returns false when a leprechaun slips away
 * before the blow, in which case the hero steps into the empty square instead.
 */
export function heroAttacks(
  ctx: Ctx,
  monster: Monster,
  slipAway: (m: Monster) => boolean,
  targetSquare: Point = { x: monster.x, y: monster.y },
): boolean {
  const { hero } = ctx.state;
  const data = statsOf(monster);
  wipeHeroEngraving(ctx, 3);
  if (
    data.symbol === 'L' &&
    !monster.asleep &&
    monster.confused === 0 &&
    monster.blinded === 0 &&
    ctx.dice.rn2(7) === 0 &&
    slipAway(monster)
  ) {
    return false;
  }
  if (monster.disguise) {
    // Touching a mimic sticks the hero to it, and that is the whole blow (hack.fight.c:361).
    if (!extrasOf(ctx.state).heldBy && monster.fleeing === 0) holdHero(ctx, monster);
    revealMimic(ctx, monster, 'touched');
    wakeUp(ctx, monster);
    return true;
  }
  const wasAsleep = monster.asleep;
  wakeUp(ctx, monster);
  if (monster.hidden) {
    revealHidden(ctx, monster, 'attacked');
    return true;
  }

  const weapon = wieldedItem(ctx);
  let toHit = hero.level + data.armourClass + strengthHitBonus(hero.strength);
  if (weapon) {
    const weaponData = objectData(weapon.type);
    if (weaponData?.objectClass === 'weapon' || weapon.type === 'tool:pick-axe') {
      toHit += weapon.enchantment;
    }
    if (weapon.type === 'weapon:two handed sword') toHit -= 1;
    else if (weapon.type === 'weapon:dagger') toHit += 2;
    else if (weapon.type === 'weapon:crysknife') toHit += 3;
    else if (weapon.type === 'weapon:spear' && 'XDne'.includes(data.symbol)) toHit += 2;
  }
  if (wasAsleep) toHit += 2;
  if (monster.frozen) {
    toHit += 4;
    if (ctx.dice.rn2(10) === 0) delete monster.frozen;
  }
  if (monster.fleeing > 0) toHit += 2;
  toHit -= Math.trunc((weightOverCapacity(hero, isLevitating(ctx.state)) + 40) / 20);

  // A hero inside a creature cannot miss it (hack.fight.c:437).
  if (!heroIsSwallowed(ctx) && toHit <= ctx.dice.rnd(20)) {
    emit(ctx, { type: 'attack', attacker: 'hero', target: monster.id, hit: false, damage: 0 });
    return true;
  }
  if (data.symbol === 'c' && !weapon && !wearsGloves(ctx)) {
    emit(ctx, { type: 'attack', attacker: 'hero', target: monster.id, hit: true, damage: 0 });
    killHero(ctx, monster.kind);
    return true;
  }
  const damage = rollHeroDamage(ctx, data, weapon, false);
  emit(ctx, { type: 'attack', attacker: 'hero', target: monster.id, hit: true, damage });
  const alive = damageMonster(ctx, monster, damage);
  if (alive) {
    afterBlowSurvived(ctx, monster);
    if (monster.tail) cutWorm(ctx, monster, targetSquare, weapon?.type);
  }
  if (weapon?.type === 'weapon:boomerang' && ctx.dice.rn2(3) === 0) {
    takeFromInventory(ctx, weapon, 1);
  }
  passiveDefence(ctx, monster, data, alive);
  return true;
}

function wearsGloves(ctx: Ctx): boolean {
  const { hero } = ctx.state;
  return hero.worn.some(
    (id) => hero.inventory.find((i) => i.id === id)?.type === 'armour:pair of gloves',
  );
}

/** Hit points off; returns whether the monster is still alive. Handles the kill. */
export function damageMonster(ctx: Ctx, monster: Monster, damage: number): boolean {
  monster.hp -= damage;
  if (monster.hp < 1) {
    heroKilledMonster(ctx, monster);
    return false;
  }
  return true;
}

/** A flee timer this long never counts down: the monster runs until it has healed (`mfleetim` 0). */
export const FLEE_FOREVER = 10_000;

function afterBlowSurvived(ctx: Ctx, monster: Monster): void {
  const extras = extrasOf(ctx.state);
  if (extras.hitConfuses) {
    monster.confused = 1;
    extras.hitConfuses = false;
  }
  if (ctx.dice.rn2(25) === 0 && monster.hp < Math.floor(monster.hpMax / 2)) {
    monster.fleeing = ctx.dice.rn2(3) === 0 ? ctx.dice.rnd(100) : FLEE_FOREVER;
    const held = extrasOf(ctx.state);
    if (held.heldBy === monster.id) {
      held.heldBy = null;
      emit(ctx, { type: 'heldBreak', monster: monster.id });
    }
  }
}

/**
 * What striking some monsters costs the striker (hack.fight.c:421): the acid blob's splash and
 * corroding, and the floating eye's gaze, which freezes the hero for a long time.
 */
function passiveDefence(ctx: Ctx, monster: Monster, data: MonsterData, alive: boolean): void {
  const { hero } = ctx.state;
  if (data.symbol === 'a') {
    if (ctx.dice.rn2(2) === 0) {
      const splash = ctx.dice.rnd(6);
      hero.hp -= splash;
      if (hero.hp < 1) killHero(ctx, monster.kind);
    }
    if (ctx.dice.rn2(6) === 0) corrodeWeapon(ctx);
  }
  if (
    alive &&
    data.symbol === 'E' &&
    hero.blinded === 0 &&
    !monster.cancelled &&
    !monster.invisible &&
    heroIsAlive(ctx) &&
    ctx.dice.rn2(3) !== 0
  ) {
    if (monster.blinded === 0) {
      emit(ctx, { type: 'gazed', monster: monster.id, effect: 'frozen' });
      const long = hero.level > 6 || ctx.dice.rn2(4) !== 0;
      freezeHero(ctx, long ? 21 - ctx.dice.rn2(20) : 200);
    }
  }
}

export function corrodeWeapon(ctx: Ctx): void {
  const weapon = wieldedItem(ctx);
  if (weapon && objectData(weapon.type)?.objectClass === 'weapon') weapon.enchantment -= 1;
}

/** A creature strikes a creature (`hitmm`, hack.fight.c:77); returns 0 miss, 1 hit, 2 kill. */
export function monsterStrikesMonster(
  ctx: Ctx,
  attacker: Monster,
  attackerData: { level: number; damageDice: number; damageSides: number; symbol: string },
  defender: Monster,
): 0 | 1 | 2 {
  if ('Eauy'.includes(attackerData.symbol) || attacker.frozen) return 0;
  const defenderData = statsOf(defender);
  let toHit = defenderData.armourClass + attackerData.level;
  if (defender.confused > 0 || defender.asleep || defender.frozen) {
    toHit += 4;
    defender.asleep = false;
  }
  const hit = toHit > ctx.dice.rnd(20);
  if (!hit) {
    emit(ctx, {
      type: 'attack',
      attacker: attacker.id,
      target: defender.id,
      hit: false,
      damage: 0,
    });
    return 0;
  }
  defender.asleep = false;
  if (attackerData.symbol === 'c' && !attacker.shapeChanger) {
    attacker.hpMax += 3;
    emit(ctx, {
      type: 'attack',
      attacker: attacker.id,
      target: defender.id,
      hit: true,
      damage: defender.hp,
    });
    monsterDied(ctx, defender, attacker.id);
    return 2;
  }
  const damage = ctx.dice.d(attackerData.damageDice, attackerData.damageSides);
  emit(ctx, { type: 'attack', attacker: attacker.id, target: defender.id, hit: true, damage });
  defender.hp -= damage;
  if (defender.hp >= 1) return 1;
  attacker.hpMax += 1 + ctx.dice.rn2(defenderData.level + 1);
  monsterDied(ctx, defender, attacker.id);
  return 2;
}
