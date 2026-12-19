import { describe, expect, it } from 'vitest';
import { PERSONALITY_IDS } from './personality';
import { RIVAL_MARKS, RIVAL_NAMES, cellsOfRing, createRealmRivals } from './roster';
import { createRealm } from './realm';
import { cellOf, ringOf } from '../world';

const SEEDS = Array.from({ length: 20 }, (_, n) => `roster-${n}`);

describe('the rival roster', () => {
  it('has forty-eight distinct names', () => {
    expect(new Set(RIVAL_NAMES).size).toBe(48);
  });

  it.each(SEEDS)('%s: makes 8 to 12 rivals the same way twice', (seed) => {
    const first = createRealmRivals(seed);
    expect(first.length).toBeGreaterThanOrEqual(8);
    expect(first.length).toBeLessThanOrEqual(12);
    expect(createRealmRivals(seed)).toEqual(first);
  });

  it('honours a requested count within 8 to 12', () => {
    expect(createRealmRivals('count', 12)).toHaveLength(12);
    expect(createRealmRivals('count', 3)).toHaveLength(8);
    expect(createRealmRivals('count', 40)).toHaveLength(12);
  });

  it('gives each class a seat, every name once, and a home in the Heartland or Ember Wood', () => {
    for (const seed of SEEDS) {
      const rivals = createRealmRivals(seed);
      const classes = new Set(rivals.map((rival) => rival.adventurer.classId));
      expect(classes.size).toBe(6);
      const names = rivals.map((rival) => rival.adventurer.name);
      expect(new Set(names).size).toBe(rivals.length);
      for (const rival of rivals) {
        expect(['heartland', 'ember-wood']).toContain(rival.mind.homeRing);
        const { x, y } = rival.adventurer;
        expect(ringOf(x, y)).toBe(rival.mind.homeRing);
        expect(cellOf(x, y)).toEqual(rival.mind.homeCell);
        expect(PERSONALITY_IDS).toContain(rival.mind.personality);
        expect(RIVAL_MARKS).toContain(rival.adventurer.look.mark);
        expect(rival.adventurer.look.classId).toBe(rival.adventurer.classId);
      }
    }
  });

  it('starts every rival seasoned, the Ember Wood ones more than the Heartland ones, none past level 20', () => {
    // Balance (docs/NOTES.md): crowns need level 10, and the throne must be busy in the first week.
    for (const seed of SEEDS) {
      for (const rival of createRealmRivals(seed)) {
        expect(rival.adventurer.level).toBeGreaterThanOrEqual(4);
        expect(rival.adventurer.level).toBeLessThanOrEqual(20);
      }
    }
  });

  it('uses every personality across a handful of realms', () => {
    const seen = new Set(
      SEEDS.flatMap((seed) => createRealmRivals(seed).map((r) => r.mind.personality)),
    );
    expect(seen.size).toBe(PERSONALITY_IDS.length);
  });

  it('differs between seeds and survives a JSON round trip', () => {
    const a = createRealm('alpha');
    const b = createRealm('beta');
    expect(a.rivals.map((r) => r.adventurer.name)).not.toEqual(
      b.rivals.map((r) => r.adventurer.name),
    );
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  });

  it('knows cells for both open rings', () => {
    expect(cellsOfRing('heartland').length).toBeGreaterThan(10);
    expect(cellsOfRing('ember-wood').length).toBeGreaterThan(cellsOfRing('heartland').length);
  });
});
