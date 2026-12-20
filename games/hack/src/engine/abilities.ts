import { ringProtection } from './properties';
import { objectData } from './tables';
import type { Hero, Item } from './types';

/** To-hit bonus from strength (`abon`, hack.c:841). Strength 18/xx is stored as 18 + xx. */
export function strengthHitBonus(strength: number): number {
  if (strength === 3) return -3;
  if (strength < 6) return -2;
  if (strength < 8) return -1;
  if (strength < 17) return 0;
  if (strength < 69) return 1;
  if (strength < 118) return 2;
  return 3;
}

/** Damage bonus from strength (`dbon`, hack.c:860). */
export function strengthDamageBonus(strength: number): number {
  if (strength < 6) return -1;
  if (strength < 16) return 0;
  if (strength < 18) return 1;
  if (strength === 18) return 2;
  if (strength < 94) return 3;
  if (strength < 109) return 4;
  if (strength < 118) return 5;
  return 6;
}

/** Armour class from what is worn (`find_ac`, hack.do_wear.c:371): 10 minus each piece's bonus. */
export function computeArmourClass(hero: Hero): number {
  let armourClass = 10;
  for (const id of hero.worn) {
    const item = hero.inventory.find((i) => i.id === id);
    if (item) armourClass -= armourBonus(item);
  }
  return armourClass - ringProtection(hero);
}

/** `ARM_BONUS` in def.objclass.h:82. */
export function armourBonus(item: Item): number {
  const base = objectData(item.type)?.armourClass ?? 10;
  return 10 - base + item.enchantment;
}

const MAX_CARRYING_CAPACITY = 120;

/** `weight` in hack.mkobj.c: a zero-weight stack still weighs half its count, rounded up. */
export function itemWeight(item: Item): number {
  const unit = objectData(item.type)?.weight ?? 0;
  const own = unit > 0 ? unit * item.quantity : Math.floor((item.quantity + 1) / 2);
  return own + (item.contents ?? []).reduce((sum, inside) => sum + itemWeight(inside), 0);
}

/** `inv_weight` (hack.c:936): carried weight minus what the hero can carry. Positive is too much. */
export function weightOverCapacity(hero: Hero, levitating: boolean): number {
  let carried = Math.trunc((hero.gold + 500) / 1000);
  for (const item of hero.inventory) carried += itemWeight(item);
  const capacity = levitating
    ? MAX_CARRYING_CAPACITY
    : Math.min(MAX_CARRYING_CAPACITY, 5 * (Math.min(hero.strength, 20) + hero.level));
  return carried - capacity;
}
