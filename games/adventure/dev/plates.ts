import { Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import type { PaperStock } from '../src/paper/materials';
import { buildCave } from '../src/scenes/cave';
import { buildCast } from '../src/scenes/cast';
import { buildFissure } from '../src/scenes/fissure';
import { buildMountainKing } from '../src/scenes/mountain-king';
import { buildTrollBridge } from '../src/scenes/troll-bridge';
import { buildGrate } from '../src/scenes/grate';
import { buildHoard } from '../src/scenes/hoard';
import { buildHall } from '../src/scenes/hall';
import { buildRoad } from '../src/scenes/road';
import { buildWellHouseRoom } from '../src/scenes/well-house-room';
import type { RoomScene } from '../src/scenes/room';
import type { Direction } from '../src/story/world';
import { sceneFor } from '../src/rooms/scenes';
import { RECIPES } from '../src/rooms/recipes';
import type { ChipRows, JourneyStatus } from '../src/ui/page';

/**
 * The hero plates for the owner's checkpoints. Each is a live room (or a move between two rooms)
 * built by the same code the game uses.
 */
export interface Plate {
  /** The rooms to lay out, in order; the last one is the one shown. */
  rooms: (stock: PaperStock, rng: Rng) => RoomScene[];
  /** For a move between rooms: the direction travelled from the first to the second. */
  move?: Direction;
  /** Where each room sits in the book. */
  origins?: Vector3[];
  /** The lamp's battery for this plate. */
  lowLamp?: boolean;
  /** The original's location number of the room shown, for placing its things. */
  location?: number;
  /** A moment in a journey for the page's strip, and what the bag holds. */
  status?: JourneyStatus;
  carried?: number;
  chips?: ChipRows;
}

const VERBS = ['look', 'take', 'drop', 'open', 'light', 'inventory', 'throw', 'wave'];

/** Any room as the game builds it (signature or assembled): `?plate=room&loc=10&variant=0`. */
function recipePlate(): Plate {
  const params = new URLSearchParams(location.search);
  const location_ = Number(params.get('loc') ?? 2);
  const variant = Number(params.get('variant') ?? 0);
  const recipe = RECIPES.get(location_);
  if (!recipe) throw new Error(`no recipe for location ${location_}`);
  return {
    rooms: (stock, rng) => [sceneFor(location_, stock, rng, variant)],
    location: location_,
    status: { score: 0, turns: 12, lamp: 0.95 },
    carried: 2,
    chips: { verbs: VERBS, here: [] },
  };
}

export const PLATES: Record<string, Plate> = {
  get room() {
    return recipePlate();
  },
  road: {
    rooms: (stock, rng) => [buildRoad(stock, rng)],
    location: 1,
    status: { score: 0, turns: 1, lamp: 1 },
    carried: 0,
    chips: { verbs: VERBS, here: [] },
  },
  cave: { rooms: (stock, rng) => [buildCave(stock, rng)] },
  building: {
    rooms: (stock, rng) => [buildWellHouseRoom(stock, rng)],
    location: 3,
    status: { score: 0, turns: 2, lamp: 1 },
    carried: 0,
    chips: { verbs: VERBS, here: ['keys', 'lamp', 'food', 'bottle'] },
  },
  mists: {
    rooms: (stock, rng) => [buildFissure(stock, rng)],
    status: { score: 25, turns: 47, lamp: 0.86 },
    carried: 4,
    chips: { verbs: VERBS, here: [] },
  },
  king: {
    rooms: (stock, rng) => [buildMountainKing(stock, rng, { watcher: true })],
    status: { score: 36, turns: 63, lamp: 0.8 },
    carried: 5,
    chips: { verbs: [...VERBS.slice(0, 6), 'release', 'attack'], here: ['snake'] },
  },
  troll: {
    rooms: (stock, rng) => [buildTrollBridge(stock, rng)],
    status: { score: 118, turns: 196, lamp: 0.52 },
    carried: 6,
    chips: { verbs: VERBS, here: ['troll', 'bridge'] },
  },
  cast: { rooms: (stock, rng) => [buildCast(stock, rng)] },
  hoard: { rooms: (stock, rng) => [buildHoard(stock, rng)] },
  hall: { rooms: (stock, rng) => [buildHall(stock, rng)] },
  'turn-down': {
    rooms: (stock, rng) => [buildGrate(stock, rng), buildCave(stock, rng)],
    move: 'down',
    origins: [new Vector3(0, 0, 0), new Vector3(0, 0, 0)],
  },
};
