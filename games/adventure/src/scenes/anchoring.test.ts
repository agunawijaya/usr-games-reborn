import { Vector2, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createRng } from '@usr-games/kit';
import { PaperStock } from '../paper/materials';
import { insideOutline, roofAbove } from './builder';
import { buildCast } from './cast';
import { buildCave } from './cave';
import { buildFissure } from './fissure';
import { buildHoard } from './hoard';
import { buildMountainKing } from './mountain-king';
import type { RoomScene } from './room';
import { buildTrollBridge } from './troll-bridge';
import { buildHallOfMists } from './hall-of-mists';
import { assembleRoom } from '../rooms/assemble';
import { RECIPES } from '../rooms/recipes';
import { handBuilt } from '../rooms/scenes';

/**
 * Owner fix 3: every hanging piece is attached to a visible ceiling and proportional to the
 * room. Each room is built and stood up; then every hung piece's root is carried into its
 * ceiling piece's own frame and checked against the cut outline.
 */

const ROOMS: [string, (stock: PaperStock) => RoomScene][] = [
  ['below the grate', (stock) => buildCave(stock, createRng('anchoring'))],
  ['the fissure', (stock) => buildFissure(stock, createRng('anchoring'))],
  ['the Hall of the Mountain King', (stock) => buildMountainKing(stock, createRng('anchoring'))],
  ['the troll bridge', (stock) => buildTrollBridge(stock, createRng('anchoring'))],
  ['the cast', (stock) => buildCast(stock, createRng('anchoring'))],
  ['the treasures', (stock) => buildHoard(stock, createRng('anchoring'))],
  ['the Hall of Mists', (stock) => buildHallOfMists(stock, createRng('anchoring'))],
  // Every assembled cave room with something hung from its roof (dripstones, or the soft room's
  // moss), signature dressings included.
  ...[...RECIPES.values()]
    .filter((recipe) => recipe.page === 'cave' && !handBuilt(recipe))
    .filter(
      (recipe) =>
        recipe.features.some((feature) => feature.kind === 'dripstone') ||
        recipe.signature === 'soft-room',
    )
    .map(
      (recipe) =>
        [
          `location ${recipe.location}`,
          (stock: PaperStock) => assembleRoom(recipe, stock, createRng('anchoring')),
        ] as [string, (stock: PaperStock) => RoomScene],
    ),
];

/** A dripstone may be at most this share of the height of the opening it hangs in. */
const MOST_OF_THE_HEIGHT = 0.3;
/** How far in front of its ceiling's face a hung piece may sit and still be glued to it. */
const GLUE_GAP = 0.06;

describe.each(ROOMS)('hanging pieces in %s', (_, build) => {
  const room = build(new PaperStock());
  room.popup.rise(Infinity);
  room.group.updateMatrixWorld(true);
  const anchors = room.anchors ?? [];

  it('has dripstones to check', () => {
    expect(anchors.length).toBeGreaterThan(0);
  });

  it.each(anchors.map((anchor) => [anchor.name, anchor] as const))(
    '%s has its root on the ceiling card',
    (_name, anchor) => {
      const root = anchor.piece.getWorldPosition(new Vector3());
      const local = anchor.ceiling.piece.worldToLocal(root);
      expect(insideOutline(anchor.ceiling.outline, new Vector2(local.x, local.y))).toBe(true);
      expect(Math.abs(local.z)).toBeLessThanOrEqual(anchor.ceiling.halfThickness + GLUE_GAP);
    },
  );

  it.each(anchors.map((anchor) => [anchor.name, anchor] as const))(
    '%s is in proportion to the opening it hangs in',
    (_name, anchor) => {
      const root = anchor.ceiling.piece.worldToLocal(anchor.piece.getWorldPosition(new Vector3()));
      const height = roofAbove(anchor.ceiling.outline, root.x);
      expect(anchor.length).toBeLessThanOrEqual(height * MOST_OF_THE_HEIGHT);
      expect(anchor.length).toBeGreaterThan(0.1);
    },
  );
});
