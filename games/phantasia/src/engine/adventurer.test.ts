import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { CLASS_TABLE } from '../data/class-table';
import {
  AGE_DAYS,
  adjustStats,
  experienceLevel,
  maxMove,
  rollAdventurer,
  MAX_REROLLS,
} from './adventurer';
import type { Adventurer, AdventurerLookData, ClassId } from './types';

const LOOK: AdventurerLookData = {
  classId: 'fighter',
  cloak: 0,
  lining: 0,
  trim: 0,
  skin: 0,
  hair: 0,
  hairStyle: 'short',
  face: 'plain',
  garment: 0,
  leather: 0,
  metal: 0,
  mark: 'none',
  seed: 'look',
};

function hero(classId: ClassId, seed = 'hero'): Adventurer {
  return rollAdventurer(createRng(seed), { id: 'h', name: 'Test', classId, look: LOOK });
}

describe('experienceLevel and maxMove', () => {
  it('follows the original curve', () => {
    expect(experienceLevel(0)).toBe(0);
    expect(experienceLevel(1000)).toBe(1);
    expect(experienceLevel(4200)).toBe(2);
    expect(experienceLevel(1.2e7)).toBe(Math.floor(Math.pow(1.2e7 / 1250, 0.4865)));
  });
  it('grows the move with level', () => {
    expect(maxMove(0)).toBe(1);
    expect(maxMove(4)).toBe(7);
  });
  it('allows three re-rolls', () => {
    expect(MAX_REROLLS).toBe(3);
  });
});

describe('rollAdventurer', () => {
  const classes: ClassId[] = ['mage', 'fighter', 'elf', 'dwarf', 'halfling', 'wildcard'];

  it('keeps every roll inside the class ranges over 200 seeds', () => {
    for (const classId of classes) {
      const table = CLASS_TABLE[classId];
      for (let i = 0; i < 200; i++) {
        const h = hero(classId, `seed-${i}`);
        expect(h.quickness).toBeGreaterThanOrEqual(table.quickness.base);
        expect(h.quickness).toBeLessThan(table.quickness.base + table.quickness.interval + 1);
        expect(h.strength).toBeGreaterThanOrEqual(table.strength.base);
        expect(h.strength).toBeLessThan(table.strength.base + table.strength.interval + 1);
        expect(h.maxEnergy).toBeGreaterThanOrEqual(table.energy.base);
        expect(h.maxEnergy).toBeLessThan(table.energy.base + table.energy.interval + 1);
        expect(h.energy).toBe(h.maxEnergy);
        expect(h.mana).toBeGreaterThanOrEqual(table.mana.base);
        expect(h.mana).toBeLessThan(table.mana.base + table.mana.interval + 1);
        expect(h.gold).toBeGreaterThanOrEqual(50);
        expect(h.gold).toBeLessThan(125);
        expect(Number.isInteger(h.gold)).toBe(true);
        expect(h.ring).toEqual({ kind: 'none', duration: 0, inUse: false });
        expect(h.degenerated).toBe(1);
      }
    }
  });

  it('starts ordinary classes in the central square and the wildcard within experimento distance', () => {
    for (let i = 0; i < 200; i++) {
      const fighter = hero('fighter', `s${i}`);
      expect(Math.abs(fighter.x)).toBeLessThanOrEqual(125);
      expect(Math.abs(fighter.y)).toBeLessThanOrEqual(125);
      const wildcard = hero('wildcard', `s${i}`);
      expect(Math.abs(wildcard.x)).toBeLessThanOrEqual(2000);
      expect(Math.abs(wildcard.y)).toBeLessThanOrEqual(2000);
    }
  });

  it('gives the halfling a head start of experience, still at level 0', () => {
    const h = hero('halfling');
    expect(h.experience).toBeGreaterThanOrEqual(600);
    expect(h.experience).toBeLessThan(800);
    expect(h.level).toBe(0);
    expect(hero('fighter').experience).toBe(0);
  });

  it('is deterministic per seed and differs between seeds', () => {
    expect(hero('mage', 'a')).toEqual(hero('mage', 'a'));
    expect(hero('mage', 'a')).not.toEqual(hero('mage', 'b'));
  });

  it('derives might and speed', () => {
    const h = hero('fighter');
    expect(h.might).toBe(h.strength);
    expect(h.speed).toBe(h.quickness);
  });
});

describe('adjustStats', () => {
  it('adds the class increments for each level gained and rests to full', () => {
    const h = hero('fighter');
    const before = { ...h };
    h.experience = 4200;
    h.energy = 1;
    const happenings = adjustStats(h, createRng('x'));
    const fighter = CLASS_TABLE.fighter;
    expect(h.level).toBe(2);
    expect(h.strength).toBeCloseTo(before.strength + fighter.strength.increase * 2);
    expect(h.maxEnergy).toBe(before.maxEnergy + fighter.energy.increase * 2);
    expect(h.energy).toBe(h.maxEnergy);
    expect(happenings).toEqual([{ kind: 'level-up', level: 2 }]);
  });

  it('lets the wildcard borrow another class each time', () => {
    const h = hero('wildcard');
    const strength = h.strength;
    h.experience = 1000;
    adjustStats(h, createRng('w'));
    const increases = ['mage', 'fighter', 'elf', 'dwarf', 'halfling'].map(
      (id) => CLASS_TABLE[id as 'mage'].strength.increase,
    );
    expect(increases).toContain(h.strength - strength);
  });

  it('turns crowns into gold and seats a sage at level 3000', () => {
    const h = hero('fighter');
    h.crowns = 2;
    h.ring = { kind: 'fading', duration: 5, inUse: true };
    h.experience = 1250 * Math.pow(3001, 1 / 0.4865);
    adjustStats(h, createRng('s'));
    expect(h.crowns).toBe(0);
    expect(h.gold).toBeGreaterThanOrEqual(10000);
    expect(h.title).toBe('sage');
    expect(h.lives).toBe(3);
    expect(h.ring.kind).toBe('none');
  });

  it('slows the hero under heavy gold', () => {
    const h = hero('fighter');
    h.gold = 1000 + CLASS_TABLE.fighter.goldTote * 10;
    adjustStats(h, createRng('g'));
    expect(h.speed).toBeCloseTo(h.quickness - 10);
  });

  it('weakens might with venom but never below a tenth', () => {
    const h = hero('fighter');
    h.sword = 5;
    h.venom = 10;
    adjustStats(h, createRng('v'));
    expect(h.might).toBeCloseTo(h.strength * (1 - (10 * CLASS_TABLE.fighter.weakness) / 800) + 5);
    h.venom = 1000;
    adjustStats(h, createRng('v'));
    expect(h.might).toBeCloseTo(h.strength * 0.1 + 5);
  });

  it('limits quicksilver, mana, brains and charms', () => {
    const h = hero('mage');
    h.quicksilver = 500;
    h.mana = 1e6;
    h.brains = 1e6;
    h.charms = 99;
    adjustStats(h, createRng('l'));
    expect(h.quicksilver).toBe(99);
    expect(h.mana).toBe(1000);
    expect(h.brains).toBe(200);
    expect(h.charms).toBe(10);
  });

  it('keeps a worn ring hero at full energy', () => {
    const h = hero('fighter');
    h.ring = { kind: 'unfading', duration: 0, inUse: true };
    h.energy = 1;
    adjustStats(h, createRng('r'));
    expect(h.energy).toBe(h.maxEnergy);
    expect(h.ring.kind).toBe('unfading');
  });

  it('spoils a bad ring, loses a fading one', () => {
    const bad = hero('fighter');
    bad.ring = { kind: 'bad', duration: 0, inUse: true };
    adjustStats(bad, createRng('b'));
    expect(bad.ring.kind).toBe('spoiled');
    expect(bad.ring.duration).toBeGreaterThanOrEqual(10);
    expect(bad.ring.duration).toBeLessThan(35);
    const fading = hero('fighter');
    fading.ring = { kind: 'fading', duration: 0, inUse: true };
    adjustStats(fading, createRng('f'));
    expect(fading.ring.kind).toBe('none');
  });

  it('drains a spoiled ring over time instead of killing, then lets it crumble', () => {
    const h = hero('fighter');
    h.ring = { kind: 'spoiled', duration: 2, inUse: true };
    adjustStats(h, createRng('d'));
    expect(h.energy).toBeCloseTo(h.maxEnergy * 0.9);
    h.energy = 2;
    h.maxEnergy = 100;
    adjustStats(h, createRng('d'));
    expect(h.energy).toBe(1);
    h.ring.duration = 0;
    const happenings = adjustStats(h, createRng('d'));
    expect(h.ring.kind).toBe('none');
    expect(happenings).toEqual([]);
  });

  it('degenerates once per AGE_DAYS', () => {
    const h = hero('fighter');
    const strength = h.strength;
    h.age = AGE_DAYS * 1 + 1;
    adjustStats(h, createRng('a'));
    expect(h.degenerated).toBe(2);
    expect(h.strength).toBeCloseTo(strength * 0.97);
    adjustStats(h, createRng('a'));
    expect(h.strength).toBeCloseTo(strength * 0.97);
  });

  it('reports old age unless the hero is a lightbearer', () => {
    const old = hero('fighter');
    old.experience = 1250 * Math.pow(10001, 1 / 0.4865);
    expect(adjustStats(old, createRng('o')).some((h) => h.kind === 'fell')).toBe(true);
    const light = hero('fighter');
    light.title = 'lightbearer';
    light.experience = 1250 * Math.pow(10001, 1 / 0.4865);
    expect(adjustStats(light, createRng('o')).some((h) => h.kind === 'fell')).toBe(false);
  });
});
