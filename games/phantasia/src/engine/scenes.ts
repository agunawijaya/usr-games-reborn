import { createRng, type Rng } from '@usr-games/kit';
import { pickMonster } from './encounters';
import type {
  Cell,
  SagaState,
  LandmarkKind,
  RingId,
  SceneContents,
  SceneCreature,
  SceneLandmark,
} from './types';
import {
  cellCentre,
  cellKey,
  circleOf,
  exitsOf,
  isMarsh,
  ringOf,
  hermitCell,
  tradingPostIn,
} from './world';

const WAYMARKER_CHANCE = 0.2;
const CART_CHANCE = 1 / 12;
const HEARTLAND_CREATURE_CHANCE = 0.55;
const EMBER_WOOD_PAIR_CHANCE = 0.4;
const KEEP_CLEAR = 0.18;
const PLACEMENT_TRIES = 24;

function landmarkAt(kind: LandmarkKind, u: number, v: number): SceneLandmark {
  return { kind, u, v };
}

function wanderingSpot(rng: Rng): { u: number; v: number } {
  return { u: 0.25 + rng.next() * 0.5, v: 0.25 + rng.next() * 0.5 };
}

function landmarksFor(seed: string, cell: Cell, ring: RingId, rng: Rng): SceneLandmark[] {
  const isThroneCell = cell.cx === 0 && cell.cy === 0;
  if (isThroneCell) return [landmarkAt('throne-hill', 0.5, 0.5)];
  const post = tradingPostIn(cell);
  if (post) return [landmarkAt('trading-post', post.u, post.v)];

  const hut = hermitCell(seed, ring);
  if (hut.cx === cell.cx && hut.cy === cell.cy) return [landmarkAt('hermit-hut', 0.32, 0.62)];
  const landmarks: SceneLandmark[] = [];
  if (ring === 'heartland' && rng.next() < WAYMARKER_CHANCE) {
    const spot = wanderingSpot(rng);
    landmarks.push(landmarkAt('waymarker', spot.u, spot.v));
  }
  const hasCartCountry = ring === 'heartland' || ring === 'ember-wood';
  if (hasCartCountry && landmarks.length === 0 && rng.next() < CART_CHANCE) {
    const spot = wanderingSpot(rng);
    landmarks.push(landmarkAt('cart', spot.u, spot.v));
  }
  return landmarks;
}

function creatureCount(ring: RingId, rng: Rng): number {
  if (ring === 'heartland') return rng.next() < HEARTLAND_CREATURE_CHANCE ? 1 : 0;
  return rng.next() < EMBER_WOOD_PAIR_CHANCE ? 2 : 1;
}

/** A free spot in the cell's middle band, away from landmarks and the creatures already placed. */
function freeSpot(taken: { u: number; v: number }[], rng: Rng): { u: number; v: number } | null {
  for (let attempt = 0; attempt < PLACEMENT_TRIES; attempt++) {
    const u = 0.2 + rng.next() * 0.6;
    const v = 0.2 + rng.next() * 0.6;
    if (taken.every((other) => Math.hypot(other.u - u, other.v - v) >= KEEP_CLEAR)) return { u, v };
  }
  return null;
}

function creaturesFor(
  cell: Cell,
  visit: number,
  ring: RingId,
  circle: number,
  landmarks: SceneLandmark[],
  rng: Rng,
  gentle: readonly number[] | undefined,
): SceneCreature[] {
  if (landmarks.some((landmark) => landmark.kind === 'throne-hill')) return [];
  const notice = ring === 'heartland' ? 0.12 : 0.16;
  const taken: { u: number; v: number }[] = [...landmarks];
  const creatures: SceneCreature[] = [];
  const wanted = creatureCount(ring, rng);
  for (let k = 0; k < wanted; k++) {
    const spot = freeSpot(taken, rng);
    if (!spot) break;
    taken.push(spot);
    // Drawn even when a gentle pick replaces it, so the stream (and every later spot) is unchanged.
    const drawn = pickMonster(circle, isMarsh(circle), rng);
    const monster = gentle?.[k] ?? drawn;
    creatures.push({ id: `${cellKey(cell)}:${visit}:${k}`, monster, u: spot.u, v: spot.v, notice });
  }
  return creatures;
}

/** The key under which a visit's gentle picks are kept in the saga. */
export function visitKey(cell: Cell, visit: number): string {
  return `${cellKey(cell)}:${visit}`;
}

/**
 * What stands in a cell on a given visit. The same seed, cell, visit and gentle picks always give
 * the same scene. `gentle` holds the creatures chosen for the visit's creature slots when the
 * first-day kindness replaced the original draw; landmarks never depend on it.
 */
export function sceneContents(
  seed: string,
  cell: Cell,
  visit: number,
  gentle?: readonly number[],
): SceneContents {
  const rng = createRng(`${seed}:cell:${cell.cx},${cell.cy}:${visit}`);
  const centre = cellCentre(cell);
  const circle = circleOf(centre.x, centre.y);
  const ring = ringOf(centre.x, centre.y);
  const landmarks = landmarksFor(seed, cell, ring, rng);
  return {
    cell,
    ring,
    circle,
    seed: `${seed}:scene:${cell.cx},${cell.cy}:${visit}`,
    creatures: creaturesFor(cell, visit, ring, circle, landmarks, rng, gentle),
    landmarks,
    exits: exitsOf(cell),
  };
}

/** The scene the hero stands in now, with the picks recorded when the visit began. */
export function sceneOfState(state: Readonly<SagaState>): SceneContents {
  const { cell } = state.place;
  const visit = state.visits[cellKey(cell)] ?? 1;
  return sceneContents(state.seed, cell, visit, state.gentle[visitKey(cell, visit)]);
}
