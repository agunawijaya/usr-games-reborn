import { TRADING_MENU } from '../data/trading-menu';

export type ItemId =
  | 'mana'
  | 'shield'
  | 'book'
  | 'sword'
  | 'charm'
  | 'quicksilver'
  | 'blessing'
  | 'amulet'
  | 'dawn-stone'
  | 'spring-water'
  | 'farglass';

/** How a purchase changes the hero, which decides how the trading post words its prices. */
export type ItemUnit =
  /** Quantity is the new total of a stat, paid for in full (the original's shield, sword, quicksilver). */
  | 'stat-level'
  /** Quantity is how many you take home. */
  | 'each'
  /** One at a time, and only one is ever held. */
  | 'single';

export interface ItemInfo {
  id: ItemId;
  name: string;
  /** One line for the shop shelf. */
  description: string;
  unit: ItemUnit;
  /** Gold per unit. A blessing's price depends on level, so its entry here is the level-0 price. */
  price: number;
  /** True for items Ringward adds on top of the original's seven. */
  addition: boolean;
}

/**
 * How much one Dawn Stone lifts Shadow. The original's holy orb, found on the road, lowered sin by
 * a quarter point (`main.c`, neatstuff); a stone bought at a post does exactly the same, so a
 * shopkeeper is never a faster road to a clean name than the road itself.
 */
export const DAWN_STONE_LIFT = 0.25;

const originalPrice = (item: (typeof TRADING_MENU)[number]['item']): number =>
  TRADING_MENU.find((entry) => entry.item === item)?.cost ?? 0;

/**
 * Prices of Ringward's additions, set against the original's list (mana 1, shield 5 a point,
 * book 200, sword 500 a point, charm 1000, quicksilver 2500 a point, blessing 1000 x (level + 5)):
 * - spring water 150: it only banishes faeries, a small comfort, so it sits well under a charm;
 * - amulet 400: the original let you find them freely and they guard against one trick each,
 *   so less than half a charm;
 * - Dawn Stone 300: lifts a quarter point of Shadow, a modest repair, dearer than a book of
 *   brains would be per use;
 * - Farglass 4000: a one-off that points the way to the Grail, priced above a sword's first
 *   eight points because nothing else replaces it.
 * Everything is paid in the game's own gold. Nothing here is ever bought with real money.
 */
export const ITEMS: Record<ItemId, ItemInfo> = {
  mana: {
    id: 'mana',
    name: 'Mana',
    description: 'A measure of bottled spellpower, one point at a time.',
    unit: 'each',
    price: originalPrice('mana'),
    addition: false,
  },
  shield: {
    id: 'shield',
    name: 'Shield',
    description:
      'Each point toughens you for the next blow; the shield you ask for replaces the old one.',
    unit: 'stat-level',
    price: originalPrice('shield'),
    addition: false,
  },
  book: {
    id: 'book',
    name: 'Book of lore',
    description: 'A well-thumbed book that sharpens your brains.',
    unit: 'each',
    price: originalPrice('book'),
    addition: false,
  },
  sword: {
    id: 'sword',
    name: 'Sword',
    description: 'Each point adds bite to every swing; the sword you ask for replaces the old one.',
    unit: 'stat-level',
    price: originalPrice('sword'),
    addition: false,
  },
  charm: {
    id: 'charm',
    name: 'Charm',
    description: 'A trinket that can carry you through one bad fall.',
    unit: 'each',
    price: originalPrice('charm'),
    addition: false,
  },
  quicksilver: {
    id: 'quicksilver',
    name: 'Quicksilver',
    description: 'A silvery tonic that quickens your feet, point by point.',
    unit: 'stat-level',
    price: originalPrice('quicksilver'),
    addition: false,
  },
  blessing: {
    id: 'blessing',
    name: 'Blessing',
    description: 'A donation to the shrine buys you the first move in your next fight.',
    unit: 'single',
    price: 1000 * 5,
    addition: false,
  },
  amulet: {
    id: 'amulet',
    name: 'Amulet',
    description: 'A carved charm-stone that turns away one nasty trick.',
    unit: 'each',
    price: 400,
    addition: true,
  },
  'dawn-stone': {
    id: 'dawn-stone',
    name: 'Dawn Stone',
    description: 'A pale stone that warms at sunrise. Held a moment, it lifts a little Shadow.',
    unit: 'each',
    price: 300,
    addition: true,
  },
  'spring-water': {
    id: 'spring-water',
    name: 'Spring water',
    description: 'A flask of clear water. Faeries will not come near it.',
    unit: 'each',
    price: 150,
    addition: true,
  },
  farglass: {
    id: 'farglass',
    name: 'Farglass',
    description: 'A long glass that tells you how far away the Grail lies.',
    unit: 'single',
    price: 4000,
    addition: true,
  },
};

/** The blessing is the only item whose price follows the buyer's level (the original's rule). */
export function itemPrice(item: ItemId, level: number): number {
  return item === 'blessing' ? 1000 * (level + 5) : ITEMS[item].price;
}
