import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import type { SpecialKind, SpellId } from '../engine/types';
import { CLASS_TABLE, type OriginalClass } from './class-table';
import { MONSTER_STATS } from './monster-stats';
import { ORIGINAL } from './original-constants';
import { TRADING_MENU } from './trading-menu';

const SPECIAL_KINDS: readonly SpecialKind[] = [
  'none',
  'unicorn',
  'shifting',
  'mimic',
  'dread',
  'strength-thief',
  'gem-turner',
  'sender',
  'experience-eater',
  'mana-drinker',
  'ring-hunter',
  'hoard-thief',
  'pickpocket',
  'venom-biter',
  'faerie',
  'nibbler',
  'shrieker',
  'fumer',
  'ring-snatcher',
  'piercer',
  'metal-eater',
  'deep-venom',
  'jabberwock',
  'bane',
  'regrower',
  'blinder',
];

const CLASSES: readonly OriginalClass[] = [
  'mage',
  'fighter',
  'elf',
  'dwarf',
  'halfling',
  'wildcard',
  'super',
];

const SPELLS: readonly SpellId[] = [
  'all-or-nothing',
  'bolt',
  'ward',
  'transform',
  'might',
  'unseen',
  'send-away',
  'hold',
];

const FORBIDDEN_WORDS = [
  'saruman',
  'balrog',
  'nazgul',
  'shelob',
  'smeagol',
  'ungoliant',
  'morgoth',
  'succubus',
  'smaug',
  'scatha',
  'wormtongue',
  'crebain',
  'warg',
  'mordor',
  'gondor',
  'anorien',
  'valar',
  'palantir',
  'tolkien',
];

const GENERATED_FILES = [
  'original-constants.ts',
  'class-table.ts',
  'monster-stats.ts',
  'trading-menu.ts',
];

describe('monster stats', () => {
  it('has the original 100 monsters with usable numbers', () => {
    expect(MONSTER_STATS).toHaveLength(100);
    for (const monster of MONSTER_STATS) {
      const numbers = [
        monster.strength,
        monster.brains,
        monster.speed,
        monster.energy,
        monster.experience,
        monster.treasureType,
        monster.flock,
      ];
      for (const value of numbers) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('only uses known special kinds', () => {
    for (const monster of MONSTER_STATS) expect(SPECIAL_KINDS).toContain(monster.special);
  });
});

describe('class table', () => {
  it('has all seven classes with sane values', () => {
    for (const name of CLASSES) {
      const stats = CLASS_TABLE[name];
      expect(stats.goldTote).toBeGreaterThan(0);
      expect(stats.maxManaPerLevel).toBeGreaterThan(0);
      expect(stats.strength.base).toBeGreaterThan(0);
      expect(stats.energy.base).toBeGreaterThan(0);
    }
  });

  it('matches the fighter row of the original', () => {
    expect(CLASS_TABLE.fighter.strength).toEqual({ base: 40, interval: 16, increase: 3 });
    expect(CLASS_TABLE.fighter.goldTote).toBe(220);
    expect(CLASS_TABLE.fighter.ringDuration).toBe(20);
  });
});

describe('original constants', () => {
  it('carries the values the engine relies on', () => {
    expect(ORIGINAL.circleSize).toBe(125);
    expect(ORIGINAL.beyondDistance).toBe(1.1e6);
    expect(ORIGINAL.gemValue).toBe(1000);
    expect(ORIGINAL.taxPercent).toBe(7);
    expect(ORIGINAL.ageRatio).toBe(500);
    expect(ORIGINAL.experimentoDistance).toBe(2000);
  });

  it('has an entry for every spell', () => {
    for (const spell of SPELLS) {
      expect(ORIGINAL.spells[spell].level).toBeGreaterThanOrEqual(0);
      expect(ORIGINAL.spells[spell].mana).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('trading menu', () => {
  it('lists the seven items in the original order', () => {
    expect(TRADING_MENU.map((entry) => entry.item)).toEqual([
      'mana',
      'shield',
      'book',
      'sword',
      'charm',
      'quicksilver',
      'blessing',
    ]);
  });
});

describe('generated files', () => {
  it('contain no names from the original fiction', () => {
    const folder = dirname(fileURLToPath(import.meta.url));
    for (const fileName of GENERATED_FILES) {
      const text = readFileSync(join(folder, fileName), 'utf8').toLowerCase();
      for (const word of FORBIDDEN_WORDS)
        expect(text, `${fileName} mentions ${word}`).not.toContain(word);
    }
  });
});
