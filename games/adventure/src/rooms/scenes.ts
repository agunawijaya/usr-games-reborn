import type { Rng } from '@usr-games/kit';
import type { PaperStock } from '../paper/materials';
import { buildFissure } from '../scenes/fissure';
import { buildGrate } from '../scenes/grate';
import { buildHallOfMists } from '../scenes/hall-of-mists';
import { buildMountainKing } from '../scenes/mountain-king';
import { buildRoad } from '../scenes/road';
import type { RoomScene } from '../scenes/room';
import { buildTrollBridge } from '../scenes/troll-bridge';
import { buildVolcanoView } from '../scenes/volcano-view';
import { buildWellHouseRoom } from '../scenes/well-house-room';
import { roomSentences } from '../story/text';
import { assembleRoom } from './assemble';
import { RECIPES } from './recipes';

/**
 * The picture for each location: a hand-built signature scene where one exists, otherwise the
 * assembler's room from the recipe. Signature scenes take their heading from the recipe and their
 * words from the original, so every room speaks the same way.
 */

type SceneBuilder = (stock: PaperStock, rng: Rng) => RoomScene;

const SIGNATURES: Record<string, SceneBuilder> = {
  'end-of-road': buildRoad,
  'well-house': buildWellHouseRoom,
  grate: buildGrate,
  fissure: buildFissure,
  'hall-of-mists': buildHallOfMists,
  'mountain-king': (stock, rng) => buildMountainKing(stock, rng),
  'troll-bridge': buildTrollBridge,
  // The far side of the chasm looks across the same rickety bridge, troll and all.
  'troll-far-side': buildTrollBridge,
  'breath-taking-view': buildVolcanoView,
};

/** Whether a room is hand-built rather than assembled from its recipe (dressed or not). */
export function handBuilt(recipe: { signature?: string }): boolean {
  return recipe.signature !== undefined && SIGNATURES[recipe.signature] !== undefined;
}

/** Which drawing of a looping room to show on this visit. */
export function variantFor(location: number, visit: number): number {
  const variants = RECIPES.get(location)?.variants ?? 1;
  return visit % variants;
}

export function sceneFor(location: number, stock: PaperStock, rng: Rng, variant = 0): RoomScene {
  const recipe = RECIPES.get(location);
  if (!recipe) throw new Error(`no recipe for location ${location}`);
  const signature = recipe.signature ? SIGNATURES[recipe.signature] : undefined;
  if (!signature) return assembleRoom(recipe, stock, rng, variant);
  const scene = signature(stock, rng.split(`signature-${location}`));
  return { ...scene, id: `room-${location}`, title: recipe.title, lines: roomSentences(location) };
}
