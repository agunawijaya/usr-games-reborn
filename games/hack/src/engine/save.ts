import { extrasOf } from './extras';
import type { GameState } from './types';

/**
 * The version of the save envelope. Raise it when the shape of a saved game changes and add the
 * step that brings the old shape forward to `MIGRATIONS`.
 */
export const SAVE_VERSION = 1;

/** A saved run: plain JSON, safe to put in any of the kit's save slots. */
export interface SaveGame {
  saveVersion: number;
  game: GameState;
}

type Migration = (save: SaveGame) => SaveGame;

/**
 * `MIGRATIONS[n]` turns a version n save into a version n + 1 save. Version 1 is the first, so
 * the table starts empty; an old file walks up the steps one at a time.
 */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {};

/** The run as plain JSON. The seeded random stream travels with it, so a loaded run replays exactly. */
export function saveGame(state: GameState): SaveGame {
  extrasOf(state);
  return { saveVersion: SAVE_VERSION, game: JSON.parse(JSON.stringify(state)) as GameState };
}

export class SaveError extends Error {}

/** Accepts the text or the object `saveGame` made, brings it to the current version and checks its shape. */
export function loadGame(
  json: string | SaveGame,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
): GameState {
  let save: SaveGame;
  try {
    save = typeof json === 'string' ? (JSON.parse(json) as SaveGame) : structuredClone(json);
  } catch {
    throw new SaveError('The save is not valid JSON.');
  }
  if (!save || typeof save.saveVersion !== 'number' || typeof save.game !== 'object') {
    throw new SaveError('The save has no version or no game in it.');
  }
  if (save.saveVersion > SAVE_VERSION) {
    throw new SaveError(`The save is from a newer version (${save.saveVersion}).`);
  }
  while (save.saveVersion < SAVE_VERSION) {
    const step = migrations[save.saveVersion];
    if (!step) throw new SaveError(`No way to bring a version ${save.saveVersion} save forward.`);
    save = step(save);
  }
  assertShape(save.game);
  return save.game;
}

function assertShape(game: GameState): void {
  const sound =
    game.hero &&
    Array.isArray(game.hero.inventory) &&
    Array.isArray(game.rng) &&
    game.rng.length === 4 &&
    typeof game.depth === 'number' &&
    game.floors &&
    game.floors[game.depth] !== undefined;
  if (!sound) throw new SaveError('The save is missing parts of the game.');
}
