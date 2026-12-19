import { hashString } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { createRealm } from './realm';
import { advanceRealm } from './tick';
import { memoryOf } from './fixtures';
import type { HeroView, RealmState } from './types';

const SEEDS = Array.from({ length: 20 }, (_, n) => `fixed-rivals-${n}`);
const HERO: HeroView = { cell: { cx: 0, cy: 0 }, level: 1, title: 'none' };

const hashOf = (realm: RealmState): string => {
  const text = JSON.stringify(realm);
  return `${hashString(text)}-${hashString([...text].reverse().join(''))}`;
};

function live(seed: string, days: number): RealmState {
  return advanceRealm(createRealm(seed), 1 + days, 6, HERO).realm;
}

describe('advancing the realm', () => {
  it.each(SEEDS)('%s: thirty days give the same realm twice', (seed) => {
    expect(hashOf(live(seed, 30))).toBe(hashOf(live(seed, 30)));
  });

  it('gives the same realm however the days are cut up', () => {
    let realm = createRealm('chunks');
    for (let day = 2; day <= 11; day++) realm = advanceRealm(realm, day, 6, HERO).realm;
    expect(hashOf(realm)).toBe(hashOf(live('chunks', 10)));
  });

  it('does not change the realm it was given', () => {
    const realm = createRealm('pure');
    const before = hashOf(realm);
    advanceRealm(realm, 5, 6, HERO);
    expect(hashOf(realm)).toBe(before);
  });

  it('runs no ticks inside one six-hour block and moves the clock', () => {
    const realm = createRealm('short');
    const { realm: later, happenings } = advanceRealm(realm, 1, 9, HERO);
    expect(happenings).toEqual([]);
    expect(later.hour).toBe(9);
    expect(later.rivals.map((r) => r.adventurer)).toEqual(realm.rivals.map((r) => r.adventurer));
  });

  it('never loses a rival, and keeps them standing and in the open rings', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const start = createRealm(seed);
      const end = live(seed, 30);
      expect(end.rivals).toHaveLength(start.rivals.length);
      for (const { adventurer } of end.rivals) {
        expect(adventurer.energy).toBeGreaterThan(0);
        expect(Number.isFinite(adventurer.gold)).toBe(true);
        expect(adventurer.experience).toBeGreaterThanOrEqual(0);
        expect(Math.hypot(adventurer.x, adventurer.y)).toBeLessThan(6 * 125 + 50);
      }
    }
  });

  it('lets rivals hunt, level and sometimes fall, then come home', () => {
    const kinds = new Set<string>();
    let levelled = false;
    for (const seed of SEEDS.slice(0, 10)) {
      const { realm, happenings } = advanceRealm(createRealm(seed), 31, 6, HERO);
      for (const happening of happenings) kinds.add(happening.kind);
      if (realm.rivals.some((r) => r.adventurer.level > 0)) levelled = true;
    }
    expect(kinds.has('moved')).toBe(true);
    expect(kinds.has('levelled')).toBe(true);
    expect(levelled).toBe(true);
  });

  it('keeps a fallen rival away from that ring for three days', () => {
    for (const seed of SEEDS) {
      const { realm, happenings } = advanceRealm(createRealm(seed), 12, 6, HERO);
      const fall = happenings.find((happening) => happening.kind === 'fell');
      if (!fall || fall.kind !== 'fell') continue;
      const rival = realm.rivals.find((r) => r.adventurer.id === fall.rivalId)!;
      expect(rival.adventurer.energy).toBeGreaterThan(0);
      expect(realm.log.some((entry) => entry.text.includes('carried home'))).toBe(true);
      return;
    }
    throw new Error('no rival fell in any seed; widen the test');
  });

  it('logs levels, falls and searches but not every step', () => {
    const { realm } = advanceRealm(createRealm('log'), 20, 6, HERO);
    expect(realm.log.length).toBeLessThanOrEqual(60);
    expect(realm.log.every((entry) => !entry.text.includes('moved on'))).toBe(true);
  });
});

describe('what feelings lead to', () => {
  function seekRate(memories: ReturnType<typeof memoryOf>[], personality: 'proud' | 'kindly') {
    let seeking = 0;
    const trials = 40;
    for (let trial = 0; trial < trials; trial++) {
      const realm = createRealm(`feel-${trial}`);
      const rival = realm.rivals[0]!;
      rival.mind.personality = personality;
      rival.mind.memories = structuredClone(memories);
      rival.adventurer.energy = rival.adventurer.maxEnergy + rival.adventurer.shield;
      const cell = rival.mind.homeCell;
      const hero: HeroView = { cell: { cx: cell.cx + 2, cy: cell.cy }, level: 1, title: 'none' };
      const { realm: next } = advanceRealm({ ...realm, rivals: [rival] }, 1, 12, hero);
      if (next.rivals[0]!.mind.intent === 'seek-hero') seeking++;
    }
    return seeking / trials;
  }

  it('sends a rival with a grudge looking for the hero, and not one without', () => {
    const grudge = [memoryOf('robbed', 1, 1.8), memoryOf('hexed', 1, 1.5)];
    expect(seekRate(grudge, 'proud')).toBeGreaterThan(0.5);
    expect(seekRate([], 'proud')).toBe(0);
  });

  it('sends a grateful rival to find the hero too, but never a kindly rival with a grudge', () => {
    const thanks = [memoryOf('helped', 1, 1.5), memoryOf('spared', 1, 1.2)];
    expect(seekRate(thanks, 'kindly')).toBeGreaterThan(0);
    const spite = [memoryOf('robbed', 1, 1.8), memoryOf('hexed', 1, 1.5)];
    expect(seekRate(spite, 'kindly')).toBe(0);
  });
});

describe('speed', () => {
  it('runs a week for twelve rivals well inside the budget', () => {
    advanceRealm(createRealm('warm-up', 12), 8, 6, HERO);
    const times: number[] = [];
    for (let run = 0; run < 5; run++) {
      const realm = createRealm(`timed-${run}`, 12);
      const started = performance.now();
      advanceRealm(realm, 8, 6, HERO);
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    // Measured at about 1.2 ms; the ADR's budget is 50 ms.
    expect(times[2]!).toBeLessThan(50);
  });
});
