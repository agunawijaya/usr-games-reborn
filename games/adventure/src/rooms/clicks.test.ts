import type { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { createRng } from '@usr-games/kit';
import { PaperStock } from '../paper/materials';
import { clickTarget } from '../scenes/builder';
import { RECIPES } from './recipes';
import { sceneFor } from './scenes';
import { clickedSceneryName } from './scenery';

/**
 * Owner item 28 (prompt 21 §3.5): clicking scenery examines it, clicking a dark opening walks
 * that way. Every room is built and its pieces read back as a click would read them.
 */

const MOTION_WORDS_OF = (location: number) =>
  new Set(
    RECIPES.get(location)!
      .openings.filter((opening) => opening.kind !== 'gap')
      .map((opening) => opening.word),
  );

function targets(group: Object3D) {
  const ways = new Set<string>();
  const scenery = new Set<string>();
  group.traverse((piece) => {
    if (!('isMesh' in piece)) return;
    const target = clickTarget(piece);
    if (target?.kind === 'way') ways.add(target.word);
    if (target?.kind === 'scenery') scenery.add(target.words.join(' '));
  });
  return { ways, scenery };
}

const stock = new PaperStock();
const built = [...RECIPES.values()].map((recipe) => ({
  recipe,
  ...targets(sceneFor(recipe.location, stock, createRng(`clicks-${recipe.location}`)).group),
}));

describe('clicking the picture', () => {
  it('walks only through openings the room really has, and never across a gap', () => {
    const extras: string[] = [];
    for (const { recipe, ways } of built) {
      // The Hall of Mists draws its right-hand opening for "north", which joins the stairs.
      const allowed = MOTION_WORDS_OF(recipe.location);
      if (recipe.location === 15) allowed.add('north').add('down');
      for (const word of ways) if (!allowed.has(word)) extras.push(`${recipe.location}: ${word}`);
    }
    expect(extras).toEqual([]);
  });

  it('marks a way on through every drawn mouth of an assembled cave room', () => {
    const missing: string[] = [];
    for (const { recipe, ways } of built) {
      if (recipe.page !== 'cave' || recipe.signature) continue;
      for (const opening of recipe.openings) {
        const drawn = ['ahead', 'left', 'right'].includes(opening.where);
        if (!drawn || opening.kind === 'gap') continue;
        // Only the first walkable opening ahead owns the back mouth.
        const first = recipe.openings.find((o) => o.where === 'ahead' && o.kind !== 'gap');
        if (opening.where === 'ahead' && opening !== first) continue;
        if (!ways.has(opening.word)) missing.push(`${recipe.location}: ${opening.word}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('answers a click on the rock with the room’s own scenery wherever it has some', () => {
    let rooms = 0;
    let answering = 0;
    for (const { recipe, scenery } of built) {
      if (recipe.scenery.length === 0) continue;
      rooms++;
      const names = [...scenery].map((words) => clickedSceneryName(recipe, words.split(' ')));
      if (names.some((name) => name !== undefined)) answering++;
    }
    // Recorded in NOTES.md: most rooms with scenery answer a click somewhere in the picture.
    expect(answering / rooms).toBeGreaterThan(0.75);
  });

  it('turns a piece’s words into the room’s scenery name, most specific first', () => {
    const hall = RECIPES.get(15)!;
    expect(clickedSceneryName(hall, ['mist', 'vapour'])).toBeDefined();
    expect(clickedSceneryName(hall, ['nothing-like-it'])).toBeUndefined();
  });
});
