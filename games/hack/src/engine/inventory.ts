import type { Ctx } from './context';
import { MISSILE_TYPES, objectData } from './tables';
import type { FloorItem, Item, Point } from './types';
import { currentFloor } from './context';
import { computeArmourClass } from './abilities';
import { billItemUsedUp } from './places/shops';

/** Whether two stacks may become one: same type and condition, and a type that stacks. */
export function canStack(a: Item, b: Item): boolean {
  if (a.type !== b.type || a.unpaid || b.unpaid) return false;
  if (a.enchantment !== b.enchantment || a.cursed !== b.cursed || a.known !== b.known) return false;
  const data = objectData(a.type);
  if (a.type === 'gold piece') return true;
  return Boolean(data?.merges) || MISSILE_TYPES.has(a.type);
}

/** Gives an item an id the first time it enters play. */
export function claimId(ctx: Ctx, item: Item): Item {
  if (item.id === 0) item.id = ctx.state.nextId++;
  return item;
}

export function addToInventory(ctx: Ctx, item: Item): Item {
  const { inventory } = ctx.state.hero;
  const same = inventory.find((held) => canStack(held, item));
  if (same) {
    same.quantity += item.quantity;
    return same;
  }
  claimId(ctx, item);
  inventory.push(item);
  return item;
}

export function findHeld(ctx: Ctx, id: number): Item | undefined {
  return ctx.state.hero.inventory.find((i) => i.id === id);
}

/**
 * Takes `count` from a stack (all of it by default). Taking the whole stack hands back the same
 * item; taking part of it splits off a new item with a fresh id.
 */
export function takeFromInventory(ctx: Ctx, item: Item, count = item.quantity): Item {
  if (count >= item.quantity) {
    removeFromHero(ctx, item.id);
    return item;
  }
  item.quantity -= count;
  const part = { ...item, id: ctx.state.nextId++, quantity: count };
  // What was taken is used up or given away; the shop still counts it on the bill.
  delete part.unpaid;
  return part;
}

/** Removes an item from the bag, un-wielding and un-wearing it first. */
export function removeFromHero(ctx: Ctx, id: number): void {
  const { hero } = ctx.state;
  const leaving = hero.inventory.find((i) => i.id === id);
  if (leaving) billItemUsedUp(ctx, leaving);
  hero.inventory = hero.inventory.filter((i) => i.id !== id);
  if (hero.wielded === id) hero.wielded = null;
  hero.worn = hero.worn.filter((w) => w !== id);
  if (hero.rings) {
    hero.rings = {
      left: hero.rings.left === id ? null : hero.rings.left,
      right: hero.rings.right === id ? null : hero.rings.right,
    };
  }
  hero.armourClass = computeArmourClass(hero);
}

/** Puts an item on the floor, joining a pile of the same kind if there is one. */
export function dropOnFloor(ctx: Ctx, item: Item, at: Point): void {
  const floor = currentFloor(ctx);
  const same = floor.items.find((e) => e.x === at.x && e.y === at.y && canStack(e.item, item));
  if (same) {
    same.item.quantity += item.quantity;
    return;
  }
  claimId(ctx, item);
  const entry: FloorItem = { item, x: at.x, y: at.y };
  floor.items.push(entry);
}

export function wornItems(ctx: Ctx): Item[] {
  const { hero } = ctx.state;
  return hero.worn.map((id) => findHeld(ctx, id)).filter((i): i is Item => i !== undefined);
}

export function wieldedItem(ctx: Ctx): Item | undefined {
  const { hero } = ctx.state;
  return hero.wielded === null ? undefined : findHeld(ctx, hero.wielded);
}
