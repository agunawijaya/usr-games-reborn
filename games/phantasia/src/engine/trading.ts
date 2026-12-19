import type { Rng } from '@usr-games/kit';
import { ORIGINAL } from '../data/original-constants';
import { TRADING_MENU } from '../data/trading-menu';
import { DAWN_STONE_LIFT, ITEMS, itemPrice, type ItemId } from './items';
import { roll } from './roll';
import type { Adventurer, Happening, Pending } from './types';

/*
 * Not ported on purpose: the original counts how often you ask for more than you can pay for,
 * answers the first try with a scolding and, on the second, turns the merchant into an angry
 * wizard who throws you across the land. It also lets a merchant pocket your gold and vanish
 * 2% of the time. Our trading screen only ever offers quantities you can afford and carry, so
 * there is no cheat to catch, and a shop that robs you at random is not a shop we want to run.
 *
 * Also not ported: the "blew your mind" outcome of reading several books at once. The original
 * made it likely whenever you took more books than a tenth of your level. We cap the stack at
 * that number instead, so the mishap can never be reached.
 */

/** Gold, Dawn Stones, amulets and so on a hero may hold at once. Charms follow the original's rule instead. */
const CARRY_LIMIT = 50;

/** The original's charm limit: a hero may carry no more than level + 10. */
export function charmLimit(hero: Adventurer): number {
  return hero.level + 10;
}

export interface StockEntry {
  item: ItemId;
  /** Gold per unit (per point for stats, the whole price for a blessing or a Farglass). */
  price: number;
  /** The most the hero can afford and carry; for stat items, the highest total they can reach. */
  maxQuantity: number;
  available: boolean;
  /** Plain reason when unavailable, or a short hint when it helps. */
  note?: string;
}

/** The original's post size: how many of its seven menu lines the post offers. */
export function postSize(x: number): number {
  return Math.min(7, Math.floor(Math.sqrt(Math.abs(x) / 100)) + 1);
}

function affordable(hero: Adventurer, price: number): number {
  return Math.floor(hero.gold / price);
}

function entryFor(hero: Adventurer, item: ItemId): StockEntry {
  const price = itemPrice(item, hero.level);
  const afford = affordable(hero, price);
  const unavailable = (note: string): StockEntry => ({
    item,
    price,
    maxQuantity: 0,
    available: false,
    note,
  });
  const offered = (maxQuantity: number, note?: string): StockEntry => ({
    item,
    price,
    maxQuantity,
    available: maxQuantity > 0,
    note,
  });

  switch (item) {
    case 'mana':
      return afford > 0 ? offered(afford) : unavailable('Not enough gold');
    case 'shield':
      return afford > hero.shield
        ? offered(afford, 'You pay for the whole shield')
        : unavailable(stat(hero.shield, afford));
    case 'sword':
      return afford > hero.sword
        ? offered(afford, 'You pay for the whole sword')
        : unavailable(stat(hero.sword, afford));
    case 'quicksilver':
      return afford > hero.quicksilver
        ? offered(afford, 'You pay for the whole measure')
        : unavailable(stat(hero.quicksilver, afford));
    case 'book': {
      if (afford < 1) return unavailable('Not enough gold');
      return offered(Math.min(afford, Math.max(1, Math.floor(hero.level / 10))));
    }
    case 'charm': {
      const room = charmLimit(hero) - hero.charms;
      if (room <= 0) return unavailable('You are carrying all the charms you can');
      return afford > 0 ? offered(Math.min(afford, room)) : unavailable('Not enough gold');
    }
    case 'blessing':
      if (hero.blessing) return unavailable('You are already blessed');
      return afford >= 1 ? offered(1) : unavailable('Not enough gold');
    case 'amulet':
      return limitedStock(hero, item, price, afford, hero.amulets);
    case 'spring-water':
      return limitedStock(hero, item, price, afford, hero.springWater);
    case 'dawn-stone': {
      const useful = hero.shadow > 0 ? Math.ceil(hero.shadow / DAWN_STONE_LIFT) : 0;
      if (useful === 0) return unavailable('Your Shadow is already clear');
      return afford > 0
        ? offered(Math.min(afford, useful, CARRY_LIMIT))
        : unavailable('Not enough gold');
    }
    case 'farglass':
      if (hero.farglass) return unavailable('You already own one');
      return afford >= 1 ? offered(1) : unavailable('Not enough gold');
  }
}

function stat(current: number, affordableTotal: number): string {
  return affordableTotal <= 0
    ? 'Not enough gold'
    : `Yours is already ${current}; ask for more than that`;
}

function limitedStock(
  hero: Adventurer,
  item: ItemId,
  price: number,
  afford: number,
  held: number,
): StockEntry {
  const room = CARRY_LIMIT - held;
  if (room <= 0)
    return { item, price, maxQuantity: 0, available: false, note: 'Your pack is full of these' };
  const maxQuantity = Math.min(afford, room);
  return {
    item,
    price,
    maxQuantity,
    available: maxQuantity > 0,
    note: maxQuantity > 0 ? undefined : 'Not enough gold',
  };
}

/**
 * What the post at distance `x` sells this hero. The original's menu thins out near the throne;
 * Ringward adds spring water and amulets everywhere, Dawn Stones from the second size and a
 * Farglass from the fourth.
 */
export function tradingPostStock(hero: Adventurer, x: number): StockEntry[] {
  const size = postSize(x);
  const items: ItemId[] = TRADING_MENU.slice(0, size).map((line) => line.item);
  items.push('amulet', 'spring-water');
  if (size >= 2) items.push('dawn-stone');
  if (size >= 4) items.push('farglass');
  return items.map((item) => entryFor(hero, item));
}

export interface BuyResult {
  hero: Adventurer;
  happening: Happening;
}

function refuse(hero: Adventurer, reason: string): BuyResult {
  return { hero, happening: { kind: 'refused', reason } };
}

function traded(hero: Adventurer, text: string): BuyResult {
  return { hero, happening: { kind: 'traded', text } };
}

/**
 * Buys `quantity` of an item with gold. For shields, swords and quicksilver the quantity is the
 * new total, paid for in full, exactly as the original charges. The generator is used for the
 * book's brains (the original's `ROLL(20, 8)` each).
 */
export function buy(hero: Adventurer, item: ItemId, quantity: number, rng: Rng): BuyResult {
  const count = Math.floor(quantity);
  if (!(count > 0)) return refuse(hero, 'Say how many you would like.');

  const entry = entryFor(hero, item);
  if (!entry.available) return refuse(hero, entry.note ?? 'The merchant has none to spare.');

  const cost = count * entry.price;
  if (cost > hero.gold)
    return refuse(hero, `That comes to ${cost} gold and you have ${hero.gold}.`);
  if (count > entry.maxQuantity) return refuse(hero, tooMany(item, entry.maxQuantity));

  const owned = statLevelOwned(hero, item);
  if (owned !== null && count <= owned)
    return refuse(hero, `Yours is already +${owned}; ask for more than that.`);

  const next: Adventurer = { ...hero, gold: hero.gold - cost };
  const name = ITEMS[item].name.toLowerCase();

  switch (item) {
    case 'mana':
      next.mana += count;
      return traded(next, `${count} mana poured into your flask.`);
    case 'shield':
      next.shield = count;
      return traded(next, `A shield worth +${count} is strapped on.`);
    case 'sword':
      next.sword = count;
      return traded(next, `Your new sword is worth +${count}.`);
    case 'quicksilver':
      next.quicksilver = count;
      return traded(next, `The quicksilver settles in: +${count} to your pace.`);
    case 'book': {
      let brains = 0;
      for (let read = 0; read < count; read++) brains += roll(rng, 20, 8);
      next.brains += brains;
      return traded(next, `You read late and come away ${brains} brains wiser.`);
    }
    case 'charm':
      next.charms += count;
      return traded(next, `${count} ${count === 1 ? 'charm' : 'charms'} hang from your belt.`);
    case 'blessing':
      next.blessing = true;
      return traded(next, 'The shrine keeper blesses you. You act first in your next fight.');
    case 'amulet':
      next.amulets += count;
      return traded(next, `${count} ${count === 1 ? 'amulet' : 'amulets'} go into your pack.`);
    case 'spring-water':
      next.springWater += count;
      return traded(
        next,
        `${count} ${count === 1 ? 'flask' : 'flasks'} of spring water, cold and clear.`,
      );
    case 'dawn-stone':
      next.shadow = Math.max(0, next.shadow - DAWN_STONE_LIFT * count);
      return traded(
        next,
        `You hold the ${name}${count === 1 ? '' : 's'} to the light and your Shadow thins.`,
      );
    case 'farglass':
      next.farglass = true;
      return traded(
        next,
        'A long brass Farglass, yours. Point it and it will tell you how far the Grail lies.',
      );
  }
}

function statLevelOwned(hero: Adventurer, item: ItemId): number | null {
  if (item === 'shield') return hero.shield;
  if (item === 'sword') return hero.sword;
  if (item === 'quicksilver') return hero.quicksilver;
  return null;
}

function tooMany(item: ItemId, max: number): string {
  if (item === 'charm') return `You can carry only ${max} more charms at your level.`;
  if (item === 'book') return `Read at most ${max} at a time, or your head will spin.`;
  return `The most you can take is ${max}.`;
}

/** Sells gems at the original's flat price. */
export function sellGems(hero: Adventurer, count: number): BuyResult {
  const sold = Math.floor(count);
  if (!(sold > 0)) return refuse(hero, 'Say how many gems you would like to sell.');
  if (sold > hero.gems)
    return refuse(hero, `You only have ${hero.gems} ${hero.gems === 1 ? 'gem' : 'gems'}.`);
  const earned = sold * ORIGINAL.gemValue;
  return traded(
    { ...hero, gems: hero.gems - sold, gold: hero.gold + earned },
    `${sold} ${sold === 1 ? 'gem' : 'gems'} sold for ${earned} gold.`,
  );
}

function priceLabel(entry: StockEntry): string {
  const { name, unit } = ITEMS[entry.item];
  if (unit === 'stat-level') return `${name} · ${entry.price} gold a point`;
  if (unit === 'single') return `${name} · ${entry.price} gold`;
  if (entry.item === 'mana') return `${name} · ${entry.price} gold a point`;
  return `${name} · ${entry.price} gold each`;
}

/** The dialog the interface shows for a post: one line per item, selling gems, and leaving. */
export function tradingPending(hero: Adventurer, x: number): Pending {
  const options = tradingPostStock(hero, x).map((entry) => ({
    id: `buy:${entry.item}`,
    label: priceLabel(entry),
    available: entry.available,
    ...(entry.note ? { note: entry.note } : {}),
  }));
  options.push({
    id: 'sell:gems',
    label: `Sell gems · ${ORIGINAL.gemValue} gold each`,
    available: hero.gems > 0,
    ...(hero.gems > 0 ? {} : { note: 'You have no gems' }),
  });
  options.push({ id: 'leave', label: 'Leave the post', available: true });
  return { kind: 'trading-post', id: 'trading-post', options };
}
