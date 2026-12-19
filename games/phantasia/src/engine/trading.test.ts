import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { testHero } from './economy-fixtures';
import { buy, postSize, sellGems, tradingPending, tradingPostStock } from './trading';

const rng = () => createRng('trading');
const stockIds = (x: number) => tradingPostStock(testHero(), x).map((entry) => entry.item);

describe('post size and stock', () => {
  it('follows the original size rule', () => {
    expect(postSize(0)).toBe(1);
    expect(postSize(100)).toBe(2);
    expect(postSize(-400)).toBe(3);
    expect(postSize(1e9)).toBe(7);
  });

  it('offers the original menu line by line plus the additions', () => {
    expect(stockIds(0)).toEqual(['mana', 'amulet', 'spring-water']);
    expect(stockIds(100)).toEqual(['mana', 'shield', 'amulet', 'spring-water', 'dawn-stone']);
    expect(stockIds(900)).toEqual([
      'mana',
      'shield',
      'book',
      'sword',
      'amulet',
      'spring-water',
      'dawn-stone',
      'farglass',
    ]);
  });

  it('keeps the Farglass out of small posts and sells the whole menu at size seven', () => {
    expect(stockIds(100)).not.toContain('farglass');
    expect(stockIds(3600)).toContain('blessing');
  });

  it('works out what the hero can afford and carry', () => {
    const hero = testHero({ gold: 2500, level: 3, charms: 12 });
    const stock = tradingPostStock(hero, 3600);
    const entry = (item: string) => stock.find((line) => line.item === item)!;
    expect(entry('mana').maxQuantity).toBe(2500);
    expect(entry('charm').maxQuantity).toBe(1);
    expect(entry('book').maxQuantity).toBe(1);
    expect(entry('blessing').price).toBe(8000);
    expect(entry('blessing').available).toBe(false);
  });

  it('hides a Dawn Stone from a clear name', () => {
    const entry = tradingPostStock(testHero({ shadow: 0 }), 100).find(
      (line) => line.item === 'dawn-stone',
    )!;
    expect(entry.available).toBe(false);
  });
});

describe('buy', () => {
  it('sets sword, shield and quicksilver as new totals paid for in full', () => {
    const sword = buy(testHero({ gold: 2000 }), 'sword', 3, rng());
    expect(sword.hero.sword).toBe(3);
    expect(sword.hero.gold).toBe(500);
    expect(sword.happening.kind).toBe('traded');
    expect(buy(sword.hero, 'sword', 2, rng()).happening.kind).toBe('refused');
    expect(buy(testHero(), 'shield', 4, rng()).hero.shield).toBe(4);
    expect(buy(testHero(), 'quicksilver', 2, rng()).hero.quicksilver).toBe(2);
  });

  it('adds mana, charms, amulets and spring water', () => {
    expect(buy(testHero(), 'mana', 50, rng()).hero.mana).toBe(50);
    expect(buy(testHero(), 'charm', 2, rng()).hero.charms).toBe(2);
    expect(buy(testHero(), 'amulet', 2, rng()).hero.amulets).toBe(2);
    expect(buy(testHero(), 'spring-water', 3, rng()).hero.springWater).toBe(3);
  });

  it('refuses a charm beyond level plus ten', () => {
    const result = buy(testHero({ level: 1, gold: 20000 }), 'charm', 12, rng());
    expect(result.happening.kind).toBe('refused');
    expect(result.hero.gold).toBe(20000);
  });

  it('gives books as brains and caps the stack', () => {
    const one = buy(testHero(), 'book', 1, rng());
    expect(one.hero.brains).toBeGreaterThanOrEqual(30);
    expect(one.hero.brains).toBeLessThan(38);
    expect(buy(testHero({ level: 5 }), 'book', 2, rng()).happening.kind).toBe('refused');
  });

  it('sets the blessing once', () => {
    const blessed = buy(testHero({ level: 2, gold: 8000 }), 'blessing', 1, rng());
    expect(blessed.hero.blessing).toBe(true);
    expect(blessed.hero.gold).toBe(1000);
    expect(buy(blessed.hero, 'blessing', 1, rng()).happening.kind).toBe('refused');
  });

  it('lifts Shadow with Dawn Stones, never below zero', () => {
    const result = buy(testHero({ shadow: 0.5 }), 'dawn-stone', 2, rng());
    expect(result.hero.shadow).toBe(0);
    expect(buy(testHero({ shadow: 0.25 }), 'dawn-stone', 3, rng()).happening.kind).toBe('refused');
  });

  it('sells one Farglass only', () => {
    const own = buy(testHero(), 'farglass', 1, rng());
    expect(own.hero.farglass).toBe(true);
    expect(buy(own.hero, 'farglass', 1, rng()).happening.kind).toBe('refused');
  });

  it('refuses what the hero cannot pay for, with a plain reason, and changes nothing', () => {
    const hero = testHero({ gold: 10 });
    const result = buy(hero, 'amulet', 1, rng());
    expect(result.happening).toMatchObject({ kind: 'refused' });
    expect(result.hero).toBe(hero);
    expect(buy(hero, 'mana', 0, rng()).happening.kind).toBe('refused');
  });
});

describe('sellGems', () => {
  it('pays the original gem value', () => {
    const result = sellGems(testHero({ gems: 3, gold: 0 }), 2);
    expect(result.hero.gems).toBe(1);
    expect(result.hero.gold).toBe(2000);
  });

  it('refuses more gems than the hero has', () => {
    expect(sellGems(testHero({ gems: 1 }), 2).happening.kind).toBe('refused');
    expect(sellGems(testHero({ gems: 1 }), 0).happening.kind).toBe('refused');
  });
});

describe('tradingPending', () => {
  it('lists priced buy options, gem selling and leaving', () => {
    const pending = tradingPending(testHero(), 900);
    const ids = pending.options.map((option) => option.id);
    expect(pending.kind).toBe('trading-post');
    expect(ids).toContain('buy:sword');
    expect(ids.slice(-2)).toEqual(['sell:gems', 'leave']);
    expect(pending.options.find((option) => option.id === 'buy:sword')!.label).toBe(
      'Sword · 500 gold a point',
    );
    expect(pending.options.find((option) => option.id === 'sell:gems')!.available).toBe(false);
  });
});
