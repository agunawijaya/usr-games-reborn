import { extrasOf, type Property } from './extras';
import type { GameState, Hero, Item } from './types';

/** What each ring grants while worn (`PROP`, hack.h:164; rings with a number grant nothing here). */
const RING_GRANTS: Readonly<Record<string, Property>> = {
  'ring:searching': 'searching',
  'ring:see invisible': 'seeInvisible',
  'ring:stealth': 'stealth',
  'ring:regeneration': 'regeneration',
  'ring:hunger': 'hunger',
  'ring:teleportation': 'teleportation',
  'ring:teleport control': 'teleportControl',
  'ring:poison resistance': 'poisonResistance',
  'ring:fire resistance': 'fireResistance',
  'ring:cold resistance': 'coldResistance',
  'ring:aggravate monster': 'aggravate',
  'ring:protection from shape changers': 'shapeProtection',
  'ring:conflict': 'conflict',
  'ring:warning': 'warning',
};

export type RingHand = 'left' | 'right';

/** The two ring hands, empty when the hero has never worn one. */
export function ringSlots(hero: Hero): { left: number | null; right: number | null } {
  return hero.rings ?? { left: null, right: null };
}

export function wornRings(hero: Hero): Item[] {
  const { left, right } = ringSlots(hero);
  return [left, right]
    .map((id) => (id === null ? undefined : hero.inventory.find((i) => i.id === id)))
    .filter((item): item is Item => item !== undefined);
}

export function isRingWorn(hero: Hero, id: number): boolean {
  const { left, right } = ringSlots(hero);
  return left === id || right === id;
}

/** Whether a worn ring or a gift from a creature's remains gives the hero the property. */
export function hasProperty(state: GameState, property: Property): boolean {
  if (property === 'stealth' && state.hero.stealth) return true;
  if (extrasOf(state).intrinsics?.includes(property)) return true;
  return wornRings(state.hero).some((ring) => RING_GRANTS[ring.type] === property);
}

export function grantIntrinsic(state: GameState, property: Property): void {
  const extras = extrasOf(state);
  extras.intrinsics ??= [];
  if (!extras.intrinsics.includes(property)) extras.intrinsics.push(property);
}

/** `Levitation`: the potion's timer or a ring of levitation. */
export function isLevitating(state: GameState): boolean {
  return (
    extrasOf(state).levitating > 0 ||
    wornRings(state.hero).some((ring) => ring.type === 'ring:levitation')
  );
}

/** The bonus a ring of protection gives to armour class (`find_ac`, hack.do_wear.c:371). */
export function ringProtection(hero: Hero): number {
  return wornRings(hero)
    .filter((ring) => ring.type === 'ring:protection')
    .reduce((sum, ring) => sum + ring.enchantment, 0);
}

/** The damage a ring of increase damage adds to each blow (`udaminc`, hack.fight.c:303). */
export function ringDamageBonus(hero: Hero): number {
  return wornRings(hero)
    .filter((ring) => ring.type === 'ring:increase damage')
    .reduce((sum, ring) => sum + ring.enchantment, 0);
}
