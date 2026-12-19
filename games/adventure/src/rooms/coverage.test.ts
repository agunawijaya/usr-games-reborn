import { describe, expect, it } from 'vitest';
import { longDescriptions, shortDescriptions, vocabulary } from '../data';
import { NON_NOUNS } from './coverage-words';
import type { RoomRecipe } from './recipe';
import { RECIPES } from './recipes';
import { findScenery, SHARED } from './scenery';

/**
 * Owner requirement, scenery coverage: every noun a room's text names must be something the
 * reader can ask about. It resolves one of three ways: (a) an object of the original game,
 * (b) a scenery entry of that room, or (c) an explicit ignore entry with a reason.
 */

const FIRST_LOCATION = 1;
const LAST_LOCATION = 140;
const OBJECT_KIND = 1;

/** The original compares five letters, so object words are matched the same way. */
const stem = (word: string): string => word.slice(0, 5);

const objectStems: ReadonlySet<string> = new Set(
  vocabulary
    .filter(({ code }) => Math.floor(code / 1000) === OBJECT_KIND)
    .map(({ word }) => stem(word)),
);

type Resolution = 'object' | 'scenery' | 'ignore';

const tally: Record<Resolution, number> = { object: 0, scenery: 0, ignore: 0 };

function wordsOf(text: string): string[] {
  const tokens = text.toLowerCase().match(/[a-z']+/g) ?? [];
  return tokens.map((token) => token.replace(/'s$/, '')).filter((token) => token !== '');
}

/** The distinct nouns of a location's long and short text. */
function nounsOf(location: number): string[] {
  const text = `${longDescriptions[location] ?? ''}\n${shortDescriptions[location] ?? ''}`;
  return [...new Set(wordsOf(text))].filter((word) => !NON_NOUNS.has(word));
}

function isIgnored(recipe: RoomRecipe, noun: string): boolean {
  return (recipe.ignore ?? []).some((entry) =>
    wordsOf(entry.word).some((part) => stem(part) === stem(noun)),
  );
}

function resolve(recipe: RoomRecipe, noun: string): Resolution | null {
  if (objectStems.has(stem(noun))) return 'object';
  if (findScenery(recipe, noun)) return 'scenery';
  if (isIgnored(recipe, noun)) return 'ignore';
  return null;
}

/**
 * Resolves every noun once, up front, so the totals can go in the test's own name and show in
 * every run's report.
 */
function survey(): { unresolved: string[] } {
  const unresolved: string[] = [];
  for (let location = FIRST_LOCATION; location <= LAST_LOCATION; location++) {
    const recipe = RECIPES.get(location);
    if (!recipe) {
      unresolved.push(`location ${location}: no recipe`);
      continue;
    }
    for (const noun of nounsOf(location)) {
      const how = resolve(recipe, noun);
      if (how) tally[how]++;
      else unresolved.push(`location ${location}: "${noun}"`);
    }
  }
  return { unresolved };
}

describe('scenery coverage', () => {
  const { unresolved } = survey();
  const checked = tally.object + tally.scenery + tally.ignore + unresolved.length;

  it(`resolves every noun in every room text (${checked} nouns: ${tally.object} by object, ${tally.scenery} by scenery, ${tally.ignore} by ignore entry)`, () => {
    expect(unresolved).toEqual([]);
  });

  it('gives every ignore entry a reason', () => {
    for (const recipe of RECIPES.values()) {
      for (const entry of recipe.ignore ?? []) {
        expect(
          entry.reason.trim().length,
          `location ${recipe.location}: "${entry.word}"`,
        ).toBeGreaterThanOrEqual(5);
      }
    }
  });
});

describe('shared scenery', () => {
  const VARIED = ['rock', 'dripstone', 'water', 'mud', 'wall'] as const;
  const MIN_VARIANTS = 3;
  const MAX_VARIANTS = 5;

  it.each(VARIED)('%s has three to five variants of every answer it gives', (kind) => {
    for (const [verb, answers] of Object.entries(SHARED[kind])) {
      expect(answers.length, `${kind} ${verb}`).toBeGreaterThanOrEqual(MIN_VARIANTS);
      expect(answers.length, `${kind} ${verb}`).toBeLessThanOrEqual(MAX_VARIANTS);
    }
  });
});
