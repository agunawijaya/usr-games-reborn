import { describe, expect, it } from 'vitest';
import { TRADING_MENU } from '../data/trading-menu';
import { ITEMS, itemPrice, type ItemId } from './items';

describe('item catalogue', () => {
  it('prices the original items from the trading menu', () => {
    for (const line of TRADING_MENU) {
      if (line.item !== 'blessing') expect(ITEMS[line.item].price).toBe(line.cost);
    }
  });

  it('prices a blessing at 1000 times level plus five', () => {
    expect(itemPrice('blessing', 0)).toBe(5000);
    expect(itemPrice('blessing', 7)).toBe(12000);
  });

  it('describes every item in a line of its own', () => {
    for (const [id, info] of Object.entries(ITEMS) as [ItemId, (typeof ITEMS)[ItemId]][]) {
      expect(info.id).toBe(id);
      expect(info.name.length).toBeGreaterThan(2);
      expect(info.description.length).toBeGreaterThan(10);
      expect(info.price).toBeGreaterThan(0);
    }
  });

  it('marks exactly the four additions', () => {
    const added = Object.values(ITEMS)
      .filter((item) => item.addition)
      .map((item) => item.id)
      .sort();
    expect(added).toEqual(['amulet', 'dawn-stone', 'farglass', 'spring-water']);
  });
});
