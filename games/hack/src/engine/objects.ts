import type { ObjectData } from '../data/types';
import type { Dice } from './dice';
import { OIL_FLASK_CHANCE, OIL_FLASK_DATA } from './extras';
import { MISSILE_TYPES, objectData, objectsOfClass } from './tables';
import { tuningFor } from './tuning';
import type { Item, Mode, ObjectClass } from './types';

/**
 * `mkobjstr` (hack.mkobj.c:72): the class of a random floor object. Weapons and armour twice,
 * potions, scrolls and food four times each, wands, rings and gems once or twice, one tool.
 */
const RANDOM_CLASS_STRING = '))[[!!!!????%%%%/=**))[[!!!!????%%%%/=**(%';

const CLASS_OF_SYMBOL: Readonly<Record<string, ObjectClass>> = {
  ')': 'weapon',
  '[': 'armour',
  '!': 'potion',
  '?': 'scroll',
  '%': 'food',
  '/': 'wand',
  '=': 'ring',
  '*': 'gem',
  '(': 'tool',
};

/** A random type of a class, weighted by the original's per-class chances (`probtype`). */
export function randomTypeOfClass(dice: Dice, objectClass: ObjectClass): ObjectData {
  const candidates = objectsOfClass(objectClass).filter((o) => o.probability > 0);
  let roll = dice.rnd(100);
  for (const candidate of candidates) {
    roll -= candidate.probability;
    if (roll <= 0) return candidate;
  }
  return candidates[candidates.length - 1]!;
}

/** `mkobj(0)`: any random object, with Deepwick's flask of oil mixed in at its own rate. */
export function randomItem(dice: Dice, mode: Mode = 'classic'): Item {
  if (dice.rn2(OIL_FLASK_CHANCE.denominator) < OIL_FLASK_CHANCE.numerator) {
    return makeItem(dice, OIL_FLASK_DATA, mode);
  }
  const symbol = RANDOM_CLASS_STRING[dice.rn2(RANDOM_CLASS_STRING.length)]!;
  return makeItem(dice, randomTypeOfClass(dice, CLASS_OF_SYMBOL[symbol]!), mode);
}

export function randomItemOfClass(dice: Dice, objectClass: ObjectClass): Item {
  return makeItem(dice, randomTypeOfClass(dice, objectClass));
}

/** Ids are handed out by whoever places the item; zero means not placed yet. */
export function makeItem(dice: Dice, data: ObjectData, mode: Mode = 'classic'): Item {
  const item: Item = {
    id: 0,
    type: data.key,
    quantity: 1,
    enchantment: 0,
    cursed: false,
    known: false,
  };
  rollSpecifics(dice, data, item, mode);
  return item;
}

/** The per-class rules of `mksobj` (hack.mkobj.c:116). */
function rollSpecifics(dice: Dice, data: ObjectData, item: Item, mode: Mode): void {
  switch (data.objectClass) {
    case 'weapon':
      if (MISSILE_TYPES.has(data.key)) item.quantity = dice.rn1(6, 6);
      if (dice.rn2(11) === 0) {
        item.enchantment = dice.rnd(3);
      } else if (dice.rn2(10) === 0) {
        item.cursed = true;
        item.enchantment = -dice.rnd(3);
      }
      break;
    case 'food':
    case 'gem':
      if (data.originalName.startsWith('dead ') && data.originalName !== 'dead lizard') break;
      item.quantity = dice.rn2(6) !== 0 ? 1 : 2;
      break;
    case 'armour':
      if (dice.rn2(8) === 0) item.cursed = true;
      if (dice.rn2(10) === 0) {
        item.enchantment = dice.rnd(3);
      } else if (dice.rn2(9) === 0) {
        item.enchantment = -dice.rnd(3);
        item.cursed = true;
      }
      break;
    case 'wand':
      item.enchantment =
        data.key === 'wand:wishing' ? 3 : dice.rn1(5, data.wandAim === 'nodir' ? 11 : 4);
      break;
    case 'ring':
      if (data.ringHasBonus) {
        if (dice.rn2(3) === 0) {
          item.cursed = true;
          item.enchantment = -dice.rnd(2);
        } else {
          item.enchantment = dice.rnd(2);
        }
      } else if (
        data.key === 'ring:teleportation' ||
        data.key === 'ring:aggravate monster' ||
        data.key === 'ring:hunger' ||
        dice.rn2(9) === 0
      ) {
        item.cursed = true;
      }
      break;
    case 'tool':
      if (data.key === OIL_FLASK_DATA.key) item.enchantment = tuningFor(mode).oilPerFlask;
      break;
    default:
      break;
  }
}

export function itemData(item: Item): ObjectData | undefined {
  return objectData(item.type);
}
