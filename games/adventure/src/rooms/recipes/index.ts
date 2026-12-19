/**
 * Every room's recipe, by the original's location number. The drafts come in two halves
 * (locations 1–70 and 71–140) grouped by region; this joins them and refuses duplicates, so a
 * location can never quietly have two pictures.
 */
import type { RoomRecipe } from '../recipe';
import { PART_A_BEDQUILT_SHELL } from './part-a-bedquilt-shell';
import { PART_A_CANYONS_DRAGON } from './part-a-canyons-dragon';
import { PART_A_LOW_PASSAGES } from './part-a-low-passages';
import { PART_A_MAZE_ALIKE } from './part-a-maze-alike';
import { PART_A_MISTS } from './part-a-mists';
import { PART_A_MOUNTAIN_KING } from './part-a-mountain-king';
import { PART_A_PIT_WINDOW } from './part-a-pit-window';
import { PART_A_SURFACE } from './part-a-surface';
import { PART_A_TWO_PIT } from './part-a-two-pit';
import { PART_A_UPPER_CAVE } from './part-a-upper-cave';
import { PART_B_BEDQUILT_SHELL } from './part-b-bedquilt-shell';
import { PART_B_CANYONS_DRAGON } from './part-b-canyons-dragon';
import { PART_B_GIANT_WATERFALL } from './part-b-giant-waterfall';
import { PART_B_LOW_PASSAGES } from './part-b-low-passages';
import { PART_B_MAZE_ALIKE } from './part-b-maze-alike';
import { PART_B_MAZE_DIFFERENT } from './part-b-maze-different';
import { PART_B_MISTS } from './part-b-mists';
import { PART_B_PIT_WINDOW } from './part-b-pit-window';
import { PART_B_PLOVER_DARK } from './part-b-plover-dark';
import { PART_B_REPOSITORY } from './part-b-repository';
import { PART_B_TROLL_FAR_SIDE } from './part-b-troll-far-side';
import { PART_B_TWO_PIT } from './part-b-two-pit';
import { PART_B_VOLCANO_BOULDERS } from './part-b-volcano-boulders';

const ALL: readonly (readonly RoomRecipe[])[] = [
  PART_A_BEDQUILT_SHELL,
  PART_A_CANYONS_DRAGON,
  PART_A_LOW_PASSAGES,
  PART_A_MAZE_ALIKE,
  PART_A_MISTS,
  PART_A_MOUNTAIN_KING,
  PART_A_PIT_WINDOW,
  PART_A_SURFACE,
  PART_A_TWO_PIT,
  PART_A_UPPER_CAVE,
  PART_B_BEDQUILT_SHELL,
  PART_B_CANYONS_DRAGON,
  PART_B_GIANT_WATERFALL,
  PART_B_LOW_PASSAGES,
  PART_B_MAZE_ALIKE,
  PART_B_MAZE_DIFFERENT,
  PART_B_MISTS,
  PART_B_PIT_WINDOW,
  PART_B_PLOVER_DARK,
  PART_B_REPOSITORY,
  PART_B_TROLL_FAR_SIDE,
  PART_B_TWO_PIT,
  PART_B_VOLCANO_BOULDERS,
];

function byLocation(groups: readonly (readonly RoomRecipe[])[]): ReadonlyMap<number, RoomRecipe> {
  const recipes = new Map<number, RoomRecipe>();
  for (const recipe of groups.flat()) {
    if (recipes.has(recipe.location)) {
      throw new Error(`location ${recipe.location} has two recipes`);
    }
    recipes.set(recipe.location, recipe);
  }
  return recipes;
}

export const RECIPES: ReadonlyMap<number, RoomRecipe> = byLocation(ALL);
