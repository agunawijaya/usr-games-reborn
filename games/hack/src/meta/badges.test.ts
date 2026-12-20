import { describe, expect, it } from 'vitest';
import { extrasOf } from '../engine/extras';
import { addPet, arena, giveItem } from '../engine/test-helpers';
import type { GameState } from '../engine/types';
import { BADGES, badgesEarned, runStats, xpEvents } from './badges';
import { awardBadges, emptyJournal, recordGhost, tombstoneFor, type Journal } from './journal';

function atDepth(state: GameState, depth: number): GameState {
  extrasOf(state).maxDepth = depth;
  return { ...state, depth };
}

function check(after: GameState, journal: Journal = emptyJournal(), before = after) {
  return badgesEarned({ before, after, events: [], journal });
}

describe('badges', () => {
  it('has about a dozen, each with a name and a description', () => {
    expect(BADGES).toHaveLength(12);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(12);
    expect(BADGES.every((b) => b.name && b.description)).toBe(true);
  });

  it('earns the depth badges from the deepest floor reached', () => {
    const state = arena('badge-depth');
    expect(check(state)).toEqual([]);
    const deep = arena('badge-depth-2');
    extrasOf(deep).maxDepth = 6;
    expect(check(deep)).toEqual(['first-steps', 'deep-5']);
  });

  it('does not award a badge the journal already holds', () => {
    const deep = arena('badge-held');
    extrasOf(deep).maxDepth = 2;
    const journal = awardBadges(emptyJournal(), ['first-steps'], 'd');
    expect(check(deep, journal)).toEqual([]);
  });

  it('tells the twelfth floor from the fortieth by the number of floors', () => {
    const expedition = atDepth(arena('twelve'), 12);
    expect(check(expedition)).toContain('the-twelfth');
    expect(check(expedition)).not.toContain('abyss-40');
    const classic = atDepth(arena('forty', { mode: 'classic' }), 40);
    expect(check(classic)).toContain('abyss-40');
    expect(check(classic)).not.toContain('the-twelfth');
  });

  it('earns all-sorts only when all four shuffled classes are known', () => {
    const state = arena('sorts');
    let journal = emptyJournal();
    const classes = ['potion', 'scroll', 'wand', 'ring'];
    classes.slice(0, 3).forEach((c) => {
      journal.discoveries[`${c}:x`] = { type: `${c}:x`, objectClass: c, identified: true };
    });
    expect(check(state, journal)).not.toContain('all-sorts');
    journal = structuredClone(journal);
    journal.discoveries['ring:x'] = { type: 'ring:x', objectClass: 'ring', identified: true };
    expect(check(state, journal)).toContain('all-sorts');
  });

  it('earns the amulet, escape and pet badges', () => {
    const state = arena('escape');
    addPet(state, 11, 10);
    giveItem(state, 'amulet:amulet of Yendor', { enchantment: 0 });
    const out: GameState = { ...state, status: 'escaped', carriesAmulet: true };
    expect(check(out)).toEqual(expect.arrayContaining(['the-amulet', 'out-alive', 'best-friend']));
    const alone = arena('escape-alone');
    expect(check({ ...alone, status: 'escaped' })).not.toContain('best-friend');
  });

  it('earns ghost-hunter from a beaten ghost', () => {
    let journal = recordGhost(emptyJournal(), {
      id: 'g',
      heroName: 'Old',
      role: 'mage',
      depth: 2,
      mode: 'expedition',
    });
    expect(check(arena('gh'), journal)).not.toContain('ghost-hunter');
    journal = structuredClone(journal);
    journal.ghosts[0]!.beaten = true;
    expect(check(arena('gh'), journal)).toContain('ghost-hunter');
  });

  it('earns lights-out when leaving a floor with the lantern empty', () => {
    const before = arena('dark');
    before.hero.oil = 0;
    const events = [{ type: 'changedFloor', depth: 2, direction: 'down' } as const];
    expect(badgesEarned({ before, after: before, events, journal: emptyJournal() })).toContain(
      'lights-out',
    );
    before.hero.oil = 50;
    expect(badgesEarned({ before, after: before, events, journal: emptyJournal() })).not.toContain(
      'lights-out',
    );
  });

  it('counts the third finished Daily, and never a Relaxed one', () => {
    const finished = (relaxed: boolean): GameState => ({
      ...arena('daily', { mode: 'daily', relaxed }),
      status: 'dead',
      death: { by: 'newt', depth: 1 },
    });
    let journal = emptyJournal();
    for (let i = 0; i < 2; i += 1) {
      const card = tombstoneFor({ state: finished(false), lookId: 'x', badges: [], dateKey: 'd' });
      journal = { ...journal, tombstones: [{ ...card, id: `run-${i}` }, ...journal.tombstones] };
    }
    expect(check(finished(false), journal)).toContain('daily-regular');
    expect(check(finished(true), journal)).not.toContain('daily-regular');
    expect(check(arena('daily-live', { mode: 'daily' }), journal)).not.toContain('daily-regular');
  });
});

describe('xp', () => {
  it('stays modest and grows with depth, score and identification', () => {
    const shallow = arena('xp-1');
    const deep = atDepth(arena('xp-2'), 12);
    deep.discoveries['potion:healing'] = { known: true };
    const total = (s: GameState) => xpEvents(s).reduce((sum, e) => sum + e.xp, 0);
    expect(total(deep)).toBeGreaterThan(total(shallow));
    expect(total({ ...deep, status: 'escaped' })).toBeLessThanOrEqual(150);
    expect(xpEvents({ ...deep, status: 'escaped' }).map((e) => e.id)).toContain('escape');
    expect(xpEvents(shallow).every((e) => e.xp > 0)).toBe(true);
  });

  it('reports counters for cron goals', () => {
    const stats = runStats(atDepth(arena('stats', { mode: 'daily' }), 8));
    expect(stats.floorsReached).toBe(8);
    expect(stats.escaped).toBe(0);
  });
});
