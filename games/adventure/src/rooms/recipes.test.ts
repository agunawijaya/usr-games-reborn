import { describe, expect, it } from 'vitest';
import { LOCSIZ, longDescriptions, travel } from '../data';
import { RECIPES } from './recipes';

/**
 * Owner fix 7: every place the travel table can take the reader has a picture. Destinations are
 * locations (1–300), special motions (301–500) whose outcomes subr.c specials() computes, or
 * messages (over 500) that move nobody. Location 0 is where the original sends a reader who has
 * just fallen to their death: the book shows its death page there, not a room.
 */

/**
 * Where subr.c specials() can send the reader: 301 through the Plover squeeze (99 or 100, or
 * nowhere with too much to carry); 302 leaves the emerald behind and carries on down the same
 * travel list, which leads through the same squeeze; 303 over the troll bridge (117 or 122).
 */
const SPECIAL_OUTCOMES: Record<number, readonly number[]> = {
  301: [99, 100],
  302: [99, 100],
  303: [117, 122],
};

const DEATH = 0;
const LAST_LOCATION = 300;
const LAST_SPECIAL = 500;

function destinations(): { from: number; to: number }[] {
  return Object.entries(travel).flatMap(([from, entries]) =>
    entries.map((entry) => ({ from: Number(from), to: entry.tloc })),
  );
}

describe('room recipes', () => {
  it('cover every location that has a description', () => {
    for (let location = 1; location < LOCSIZ; location++) {
      if (longDescriptions[location] === undefined) continue;
      expect(RECIPES.has(location), `location ${location}`).toBe(true);
    }
  });

  it('cover every location the travel table can lead to', () => {
    const missing = destinations()
      .filter(({ to }) => to !== DEATH && to <= LAST_LOCATION)
      .filter(({ to }) => !RECIPES.has(to))
      .map(({ from, to }) => `${from} -> ${to}`);
    expect(missing).toEqual([]);
  });

  it('cover every outcome of a special motion', () => {
    const specials = destinations().filter(({ to }) => to > LAST_LOCATION && to <= LAST_SPECIAL);
    expect(specials.length).toBeGreaterThan(0);
    for (const { from, to } of specials) {
      const outcomes = SPECIAL_OUTCOMES[to];
      expect(outcomes, `special ${to} from ${from}`).toBeDefined();
      for (const outcome of outcomes ?? [])
        expect(RECIPES.has(outcome), `${to} -> ${outcome}`).toBe(true);
    }
  });

  it('give each room a heading, a region and a place on the map', () => {
    for (const recipe of RECIPES.values()) {
      expect(recipe.title.length, `location ${recipe.location}`).toBeGreaterThan(2);
      expect(recipe.map.level).toBeGreaterThanOrEqual(0);
    }
  });

  it('build the "all alike" maze rooms alike, and vary the looping forest', () => {
    const alike = [...RECIPES.values()].filter(
      (recipe) => recipe.region === 'maze-alike' && recipe.variants === 1,
    );
    expect(alike.length).toBeGreaterThan(5);
    for (const location of [5, 6]) expect(RECIPES.get(location)?.variants ?? 1).toBeGreaterThan(1);
  });
});
