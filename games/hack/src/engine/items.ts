import { isLevitating, isRingWorn } from './properties';
import { isRealAmulet } from './score';
import { wipeHeroEngraving } from './engrave';
import { putOnRing, removeRing } from './rings';
import { computeArmourClass, itemWeight, strengthHitBonus, weightOverCapacity } from './abilities';
import { damageMonster, rollHeroDamage, wakeUp } from './combat';
import type { Ctx } from './context';
import { currentFloor, emit, freezeHero } from './context';
import { OIL_FLASK_KEY, OIL_PER_FLASK } from './extras';
import { addToInventory, dropOnFloor, findHeld, takeFromInventory, wieldedItem } from './inventory';
import { changeOil, OIL_FULL } from './oil';
import { tameMonster } from './pet';
import { MISSILE_TYPES, isRemains, objectData } from './tables';
import type { Item, Monster } from './types';
import {
  boulderAt,
  itemsAt,
  monsterAt,
  passable,
  isClosedDoor,
  diagonalDoorBlocked,
} from './world';
import { statsOf } from './pet';
import { billDropped, billPickedUp } from './places/shops';

/** Armour slots: one body piece, one cloak (the elven cloak), helmet, shield, gloves. */
export type ArmourSlot = 'body' | 'cloak' | 'helmet' | 'shield' | 'gloves';

export function armourSlotOf(type: string): ArmourSlot | null {
  if (objectData(type)?.objectClass !== 'armour') return null;
  switch (type) {
    case 'armour:helmet':
      return 'helmet';
    case 'armour:shield':
      return 'shield';
    case 'armour:pair of gloves':
      return 'gloves';
    case 'armour:elven cloak':
      return 'cloak';
    default:
      return 'body';
  }
}

function wornInSlot(ctx: Ctx, slot: ArmourSlot): Item | undefined {
  const { hero } = ctx.state;
  return hero.inventory.find((i) => hero.worn.includes(i.id) && armourSlotOf(i.type) === slot);
}

/** `pickup` (hack.c:394): everything under the hero; gold goes to the purse. */
export function pickUpHere(ctx: Ctx): boolean {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  if (isLevitating(ctx.state)) {
    emit(ctx, { type: 'nothingHappens', why: 'levitating' });
    return false;
  }
  const here = itemsAt(floor, hero).filter((e) => e.item.type !== 'boulder');
  if (here.length === 0) {
    emit(ctx, { type: 'nothingHappens', why: 'nothingHere' });
    return false;
  }
  // `pickup` (hack.c:490): lift what fits, part of a stack if only some fits, and stop at the
  // first thing too heavy or when the bag holds 52 kinds of thing.
  let lifted = false;
  for (const entry of here) {
    const over = weightOverCapacity(hero, false);
    let quantity = entry.item.quantity;
    if (over + itemWeight(entry.item) > 0) {
      quantity = 0;
      for (let q = 1; q < entry.item.quantity; q += 1) {
        if (over + itemWeight({ ...entry.item, quantity: q }) > 0) break;
        quantity = q;
      }
      if (quantity === 0) {
        emit(ctx, { type: 'nothingHappens', why: 'tooHeavy' });
        break;
      }
    }
    if (
      hero.inventory.length >= 52 &&
      !hero.inventory.some((held) => held.type === entry.item.type)
    ) {
      emit(ctx, { type: 'nothingHappens', why: 'bagFull' });
      break;
    }
    if (quantity === entry.item.quantity) {
      floor.items = floor.items.filter((e) => e !== entry);
      collect(ctx, entry.item);
    } else {
      // Floor entries may be shared with the previous state: replace, never mutate.
      const rest = { ...entry, item: { ...entry.item, quantity: entry.item.quantity - quantity } };
      floor.items = floor.items.map((e) => (e === entry ? rest : e));
      collect(ctx, { ...entry.item, id: ctx.state.nextId++, quantity });
    }
    lifted = true;
  }
  return lifted;
}

/** Gold is added to the purse; everything else goes in the bag. */
export function collect(ctx: Ctx, item: Item): void {
  const { hero } = ctx.state;
  if (item.type !== 'gold piece') billPickedUp(ctx, item);
  if (item.type === 'gold piece') {
    hero.gold += item.quantity;
    emit(ctx, { type: 'gold', amount: item.quantity });
    return;
  }
  const held = addToInventory(ctx, item);
  emit(ctx, { type: 'pickedUp', item: { ...held, quantity: item.quantity } });
  if (item.type === 'amulet:amulet of Yendor') {
    if (isRealAmulet(item)) ctx.state.carriesAmulet = true;
    emit(ctx, { type: 'amuletTaken', item: { ...held }, fromFloor: true });
  }
}

/** Stepping onto a square: the gold is taken at once, the rest is reported. */
export function autoCollectGold(ctx: Ctx): void {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  if (isLevitating(ctx.state)) return;
  const gold = itemsAt(floor, hero).filter((e) => e.item.type === 'gold piece');
  if (gold.length === 0) return;
  floor.items = floor.items.filter((e) => !gold.includes(e));
  for (const entry of gold) collect(ctx, entry.item);
}

export function reportItemsHere(ctx: Ctx): void {
  const items = itemsAt(currentFloor(ctx), ctx.state.hero)
    .filter((e) => e.item.type !== 'boulder')
    .map((e) => ({ ...e.item }));
  if (items.length > 0) emit(ctx, { type: 'itemsHere', items });
}

export function dropItem(ctx: Ctx, id: number): boolean {
  const { hero } = ctx.state;
  const item = findHeld(ctx, id);
  if (!item) {
    emit(ctx, { type: 'nothingHappens', why: 'noSuchItem' });
    return false;
  }
  if (hero.worn.includes(item.id) || isRingWorn(hero, item.id)) {
    emit(ctx, { type: 'nothingHappens', why: 'worn' });
    return false;
  }
  if (hero.wielded === item.id && item.cursed) {
    emit(ctx, { type: 'nothingHappens', why: 'welded' });
    return false;
  }
  // A shop answers before the item lands: putting back unpaid goods, or putting down goods to sell.
  billDropped(ctx, item);
  const dropped = takeFromInventory(ctx, item);
  dropOnFloor(ctx, dropped, hero);
  emit(ctx, { type: 'dropped', item: { ...dropped } });
  return true;
}

/** `dowield` (hack.wield.c:80). An id of -1 means empty hands. */
export function wieldItem(ctx: Ctx, id: number): boolean {
  const { hero } = ctx.state;
  const current = wieldedItem(ctx);
  if (current?.cursed) {
    emit(ctx, { type: 'nothingHappens', why: 'welded' });
    return false;
  }
  if (id === -1) {
    if (!current) {
      emit(ctx, { type: 'nothingHappens', why: 'alreadyEmptyHanded' });
      return false;
    }
    hero.wielded = null;
    emit(ctx, { type: 'wielded', item: null });
    return true;
  }
  const item = findHeld(ctx, id);
  if (!item) {
    emit(ctx, { type: 'nothingHappens', why: 'noSuchItem' });
    return false;
  }
  if (item.id === hero.wielded) {
    emit(ctx, { type: 'nothingHappens', why: 'alreadyWielded' });
    return false;
  }
  if (hero.worn.includes(item.id) || objectData(item.type)?.objectClass === 'ring') {
    emit(ctx, { type: 'nothingHappens', why: 'worn' });
    return false;
  }
  if (item.type === 'weapon:two handed sword' && wornInSlot(ctx, 'shield')) {
    emit(ctx, { type: 'nothingHappens', why: 'twoHandedWithShield' });
    return false;
  }
  hero.wielded = item.id;
  emit(ctx, { type: 'wielded', item: { ...item } });
  return true;
}

/** `doweararm` (hack.do_wear.c:189). */
export function wearItem(ctx: Ctx, id: number): boolean {
  const { hero } = ctx.state;
  const item = findHeld(ctx, id);
  const refuse = (why: string): boolean => {
    emit(ctx, { type: 'nothingHappens', why });
    return false;
  };
  if (!item) return refuse('noSuchItem');
  if (objectData(item.type)?.objectClass === 'ring') return putOnRing(ctx, id);
  const slot = armourSlotOf(item.type);
  if (!slot) return refuse('notWearable');
  if (hero.worn.includes(item.id)) return refuse('alreadyWorn');
  if (wornInSlot(ctx, slot)) return refuse('slotTaken');
  if (slot === 'shield' && wieldedItem(ctx)?.type === 'weapon:two handed sword')
    return refuse('twoHandedWithShield');
  if (slot === 'gloves' && wieldedItem(ctx)?.cursed) return refuse('welded');
  if (item.id === hero.wielded) hero.wielded = null;
  hero.worn.push(item.id);
  item.known = true;
  hero.armourClass = computeArmourClass(hero);
  freezeHero(ctx, objectData(item.type)?.delay ?? 0);
  emit(ctx, { type: 'wore', item: { ...item } });
  return true;
}

export function takeOffItem(ctx: Ctx, id: number): boolean {
  const { hero } = ctx.state;
  const item = findHeld(ctx, id);
  if (item && isRingWorn(hero, item.id)) return removeRing(ctx, id);
  if (!item || !hero.worn.includes(item.id)) {
    emit(ctx, { type: 'nothingHappens', why: 'notWorn' });
    return false;
  }
  if (item.cursed) {
    emit(ctx, { type: 'nothingHappens', why: 'cursed' });
    return false;
  }
  hero.worn = hero.worn.filter((w) => w !== item.id);
  hero.armourClass = computeArmourClass(hero);
  freezeHero(ctx, objectData(item.type)?.delay ?? 0);
  emit(ctx, { type: 'tookOff', item: { ...item } });
  return true;
}

/** Pours a flask into the lantern (Deepwick's own rule). */
export function refillLantern(ctx: Ctx, id: number): boolean {
  const { hero } = ctx.state;
  const item = findHeld(ctx, id);
  if (!item || item.type !== OIL_FLASK_KEY) {
    emit(ctx, { type: 'nothingHappens', why: 'notOil' });
    return false;
  }
  if (hero.oil >= OIL_FULL) {
    emit(ctx, { type: 'nothingHappens', why: 'lanternFull' });
    return false;
  }
  takeFromInventory(ctx, item, 1);
  changeOil(ctx, item.enchantment > 0 ? item.enchantment : OIL_PER_FLASK);
  emit(ctx, { type: 'refilled', oil: hero.oil });
  return true;
}

const THROW_RANGE = 8;

/**
 * `dothrow` (hack.do.c:335): the item flies up to eight squares and strikes the first monster in
 * its way. Thrown weapons hit as the original does, and arrows, darts and bullets that hit are
 * lost two times in three.
 */
export function throwItem(ctx: Ctx, id: number, dx: number, dy: number): boolean {
  const { hero } = ctx.state;
  const item = findHeld(ctx, id);
  const refuse = (why: string): boolean => {
    emit(ctx, { type: 'nothingHappens', why });
    return false;
  };
  if (!item) return refuse('noSuchItem');
  if (hero.worn.includes(item.id) || isRingWorn(hero, item.id)) return refuse('worn');
  if (item.id === hero.wielded && item.cursed) return refuse('welded');
  if ((dx === 0 && dy === 0) || Math.abs(dx) > 1 || Math.abs(dy) > 1) return refuse('noDirection');

  wipeHeroEngraving(ctx, 2);
  const launcher = wieldedItem(ctx);
  const thrown = takeFromInventory(ctx, item, 1);
  const floor = currentFloor(ctx);
  let x = hero.x;
  let y = hero.y;
  let target: Monster | undefined;
  for (let step = 0; step < THROW_RANGE; step += 1) {
    const nx = x + dx;
    const ny = y + dy;
    if (
      !passable(floor, nx, ny) ||
      isClosedDoor(floor, nx, ny) ||
      diagonalDoorBlocked(floor, x, y, nx, ny)
    )
      break;
    if (boulderAt(floor, nx, ny)) break;
    x = nx;
    y = ny;
    target = monsterAt(floor, x, y);
    if (target) break;
  }

  if (target) {
    const outcome = strikeWithThrown(ctx, target, thrown, launcher);
    if (outcome === 'consumed') return true;
  }
  if (thrown.type === 'weapon:crysknife') thrown.type = 'weapon:worm tooth';
  dropOnFloor(ctx, thrown, { x, y });
  return true;
}

type ThrowOutcome = 'consumed' | 'lands';

function strikeWithThrown(
  ctx: Ctx,
  target: Monster,
  thrown: Item,
  launcher: Item | undefined,
): ThrowOutcome {
  const { hero } = ctx.state;
  const { dice } = ctx;
  const data = statsOf(target);
  wakeUp(ctx, target);
  const objectClass = objectData(thrown.type)?.objectClass;

  if (objectClass === 'weapon') {
    let toHit = -1 + hero.level + data.armourClass + strengthHitBonus(hero.strength);
    if (
      MISSILE_TYPES.has(thrown.type) &&
      thrown.type !== 'weapon:dart' &&
      thrown.type !== 'weapon:rock'
    ) {
      const wantedLauncher = LAUNCHER_FOR[thrown.type];
      if (launcher && launcher.type === wantedLauncher) toHit += launcher.enchantment;
      else toHit -= 4;
    }
    if (thrown.type === 'weapon:boomerang') toHit += 4;
    toHit += thrown.enchantment;
    if (toHit >= dice.rnd(20)) {
      const damage = rollHeroDamage(ctx, data, thrown, true);
      emit(ctx, { type: 'attack', attacker: 'hero', target: target.id, hit: true, damage });
      damageMonster(ctx, target, damage);
      const breaks = MISSILE_TYPES.has(thrown.type) && dice.rn2(3) !== 0;
      return breaks ? 'consumed' : 'lands';
    }
    emit(ctx, { type: 'attack', attacker: 'hero', target: target.id, hit: false, damage: 0 });
    return 'lands';
  }
  if (objectClass === 'potion' && hero.level > dice.rn2(15)) {
    target.hp = Math.max(1, target.hp - (dice.rn2(5) !== 0 && target.hp > 1 ? 1 : 0));
    return 'consumed';
  }
  if (
    objectClass === 'food' &&
    data.symbol === 'd' &&
    !isRemains(thrown.type) &&
    tameMonster(ctx, target)
  ) {
    return 'consumed';
  }
  return 'lands';
}

const LAUNCHER_FOR: Readonly<Record<string, string>> = {
  'weapon:arrow': 'weapon:bow',
  'weapon:sling bullet': 'weapon:sling',
  'weapon:crossbow bolt': 'weapon:crossbow',
};

/** The vault guard asks the hero to drop all gold; any amount can be put down (`drop` of `$`). */
export function dropGold(ctx: Ctx, amount?: number): boolean {
  const { hero } = ctx.state;
  const wanted =
    amount === undefined ? hero.gold : Math.min(Math.max(0, Math.floor(amount)), hero.gold);
  if (wanted <= 0) {
    emit(ctx, { type: 'nothingHappens', why: 'noGold' });
    return false;
  }
  hero.gold -= wanted;
  dropOnFloor(
    ctx,
    { id: 0, type: 'gold piece', quantity: wanted, enchantment: 0, cursed: false, known: false },
    hero,
  );
  emit(ctx, { type: 'goldDropped', amount: wanted });
  return true;
}
