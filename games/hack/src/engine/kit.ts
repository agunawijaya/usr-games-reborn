import { GLOBAL_KIT_RULES, ROLE_KITS } from '../data/kits.generated';
import { extrasOf } from './extras';
import type { KitItem, QuantityRule } from '../data/types';
import { computeArmourClass, weightOverCapacity } from './abilities';
import type { Ctx } from './context';
import { STARTING_NUTRITION } from './hunger';
import { addToInventory } from './inventory';
import { OIL_FULL } from './oil';
import { makeItem, randomItemOfClass } from './objects';
import { armourSlotOf } from './items';
import { objectData } from './tables';
import { tuningFor } from './tuning';
import type { Hero, Item, ObjectClass, Role } from './types';

const STRENGTH_CAP = 118;

function quantityOf(ctx: Ctx, rule: QuantityRule): number {
  const { dice } = ctx;
  switch (rule.kind) {
    case 'fixed':
      return rule.count;
    case 'base-plus-roll':
      return rule.base + dice.rnd(rule.sides);
    case 'base-plus-roll-product':
      return rule.base + dice.rnd(rule.sides) * dice.rnd(rule.sides);
    case 'fixed-with-wobble':
      return rule.count + (dice.rn2(rule.oneIn) === 0 ? dice.rn2(3) - 1 : 0);
  }
}

/** One kit line becomes one stack (weapons) or that many separate objects (everything else). */
function kitItems(ctx: Ctx, line: KitItem): Item[] {
  const count = quantityOf(ctx, line.quantity);
  const made: Item[] = [];
  if (line.objectKey === null) {
    for (let n = 0; n < count; n += 1)
      made.push(randomItemOfClass(ctx.dice, line.objectClass as ObjectClass));
  } else {
    const wanted = line.objectKey;
    const data = objectData(wanted)!;
    const stacked = data.objectClass === 'weapon';
    for (let n = 0; n < (stacked ? 1 : count); n += 1) {
      const item = makeItem(ctx.dice, data);
      if (stacked) item.quantity = count;
      else item.quantity = 1;
      made.push(item);
    }
  }
  for (const item of made) {
    if (item.type === 'wand:wishing') item.type = GLOBAL_KIT_RULES.wishingReplacement;
    item.cursed = false;
    if (line.enchantment !== 'random') item.enchantment = line.enchantment;
    item.known = line.identified;
  }
  return made;
}

/** `ini_inv` (hack.u_init.c:329): stock the bag, then wield the first weapon and wear what fits. */
function stockInventory(ctx: Ctx, hero: Hero, lines: readonly KitItem[]): void {
  for (const line of lines) {
    for (const made of kitItems(ctx, line)) {
      const item = addToInventory(ctx, made);
      const slot = armourSlotOf(item.type);
      if (slot) {
        const taken = hero.inventory.some(
          (i) => hero.worn.includes(i.id) && armourSlotOf(i.type) === slot,
        );
        if (!taken) hero.worn.push(item.id);
      }
      if (hero.wielded === null && objectData(item.type)?.objectClass === 'weapon')
        hero.wielded = item.id;
    }
  }
}

/** A hero with nothing yet: the shell `createHero` fills in. */
export function blankHero(role: Role, name: string): Hero {
  return {
    name,
    role,
    x: 0,
    y: 0,
    hp: 0,
    hpMax: 0,
    strength: 0,
    strengthMax: 0,
    level: 1,
    experience: 0,
    armourClass: 10,
    gold: 0,
    nutrition: STARTING_NUTRITION,
    oil: OIL_FULL,
    inventory: [],
    wielded: null,
    worn: [],
    fast: false,
    stealth: false,
    confused: 0,
    blinded: 0,
    hasted: 0,
    sensing: 0,
    lastHeal: 0,
  };
}

/** The role's starting hero (`u_init`, hack.u_init.c:161): hit points, strength, kit, intrinsics. */
export function createHero(ctx: Ctx): void {
  const { hero } = ctx.state;
  const tuning = tuningFor(ctx.state.mode);
  const kit = ROLE_KITS[hero.role];
  hero.hp = kit.hitPoints + tuning.startingHpBonus;
  hero.hpMax = kit.hitPoints + tuning.startingHpBonus;
  hero.strength = kit.strength + (tuning.startingStrengthBonus[hero.role] ?? 0);
  hero.strengthMax = hero.strength;
  hero.gold = kit.startingGoldSides > 0 ? ctx.dice.rnd(kit.startingGoldSides) : 0;
  extrasOf(ctx.state).startGold = hero.gold;
  hero.fast = kit.intrinsics.includes('Fast');
  hero.stealth = kit.intrinsics.includes('Stealth');
  stockInventory(ctx, hero, kit.items);
  if (kit.bonusKit && ctx.dice.rn2(kit.bonusKit.oneIn) === 0)
    stockInventory(ctx, hero, kit.bonusKit.items);

  const rules = GLOBAL_KIT_RULES;
  if (ctx.dice.rn2(rules.strengthShiftOneIn) === 0) {
    const shift = ctx.dice.rn2(rules.strengthShiftSides) - rules.strengthShiftOffset;
    hero.strength += shift;
    hero.strengthMax += shift;
  }
  while (weightOverCapacity(hero, false) > 0 && hero.strength < STRENGTH_CAP) {
    hero.strength += 1;
    hero.strengthMax += 1;
  }
  hero.armourClass = computeArmourClass(hero);
}
