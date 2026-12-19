import { createRng } from '@usr-games/kit';
import { sceneOfState } from '../scenes';
import type { AdventurerLookData, Cell, ClassId, SagaState, Title } from '../types';
import { cellKey, cellOf } from '../world';
import { peekFeeling } from './meetings';
import { shownFeelingWord } from './memory';
import type { FeelingWord, RivalState } from './types';

/** What the presentation reads about rivals: where they stand, who is near, and the Rival panel. */

const KEEP_CLEAR = 0.18;
const SPOT_TRIES = 24;
const COMPASS = [
  'east',
  'north-east',
  'north',
  'north-west',
  'west',
  'south-west',
  'south',
  'south-east',
] as const;
export type Compass = (typeof COMPASS)[number];

export function cellOfRival(rival: RivalState): Cell {
  return cellOf(rival.adventurer.x, rival.adventurer.y);
}

const sameCell = (a: Cell, b: Cell): boolean => a.cx === b.cx && a.cy === b.cy;

/** A rival standing in the hero's cell, with a spot that stays the same for the whole visit. */
export interface RivalHere {
  id: string;
  name: string;
  classId: ClassId;
  look: AdventurerLookData;
  mark: string;
  title: Title;
  level: number;
  /** Where it stands in the scene, 0 to 1 each way. */
  u: number;
  v: number;
  mood: FeelingWord;
}

/** The rivals in the hero's cell, in the realm's fixed order. */
export function rivalsHere(state: Readonly<SagaState>): RivalHere[] {
  const here = state.realm.rivals.filter((rival) => sameCell(cellOfRival(rival), state.place.cell));
  if (here.length === 0) return [];
  const scene = sceneOfState(state);
  const visit = state.visits[cellKey(state.place.cell)] ?? 1;
  const taken: { u: number; v: number }[] = [...scene.landmarks, ...scene.creatures];
  return here.map((rival) => {
    const spot = restingSpot(state.seed, state.place.cell, visit, rival.adventurer.id, taken);
    taken.push(spot);
    const { adventurer, mind } = rival;
    return {
      id: adventurer.id,
      name: adventurer.name,
      classId: adventurer.classId,
      look: adventurer.look,
      mark: adventurer.look.mark,
      title: adventurer.title,
      level: adventurer.level,
      u: spot.u,
      v: spot.v,
      mood: shownFeelingWord(mind.personality, peekFeeling(rival, state.clock.day)),
    };
  });
}

function restingSpot(
  seed: string,
  cell: Cell,
  visit: number,
  rivalId: string,
  taken: readonly { u: number; v: number }[],
): { u: number; v: number } {
  const rng = createRng(`${seed}:rival-spot:${cellKey(cell)}:${visit}:${rivalId}`);
  let spot = { u: 0.5, v: 0.5 };
  for (let attempt = 0; attempt < SPOT_TRIES; attempt++) {
    spot = { u: 0.15 + rng.next() * 0.7, v: 0.15 + rng.next() * 0.7 };
    if (taken.every((other) => Math.hypot(other.u - spot.u, other.v - spot.v) >= KEEP_CLEAR)) break;
  }
  return spot;
}

/** The compass word for the way from one cell to another (north is up the map). */
export function directionTo(from: Cell, to: Cell): Compass {
  const angle = Math.atan2(to.cy - from.cy, to.cx - from.cx);
  const turn = Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return COMPASS[turn]!;
}

export interface RivalNear {
  id: string;
  /** The rival's name if the hero knows it, else null (a stranger on the road). */
  name: string | null;
  cell: Cell;
  /** Cells away, counted the way the hero walks (the larger of the two differences). */
  distance: number;
  direction: Compass;
  known: boolean;
}

/** Rivals within `radiusCells` of the hero, not in the same cell, nearest first. */
export function rivalsNear(state: Readonly<SagaState>, radiusCells: number): RivalNear[] {
  const near: RivalNear[] = [];
  for (const rival of state.realm.rivals) {
    const cell = cellOfRival(rival);
    const distance = Math.max(
      Math.abs(cell.cx - state.place.cell.cx),
      Math.abs(cell.cy - state.place.cell.cy),
    );
    if (distance === 0 || distance > radiusCells) continue;
    const known = rival.adventurer.id in state.realm.known;
    near.push({
      id: rival.adventurer.id,
      name: known ? rival.adventurer.name : null,
      cell,
      distance,
      direction: directionTo(state.place.cell, cell),
      known,
    });
  }
  return near.sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : 1));
}

/** The closest rival within two cells, for "a figure on the ridge", if any. */
export function ridgeFigure(state: Readonly<SagaState>): RivalNear | null {
  return rivalsNear(state, 2)[0] ?? null;
}

export interface RivalPanelEntry {
  id: string;
  name: string;
  classId: ClassId;
  look: AdventurerLookData;
  mark: string;
  title: Title;
  lastSeen: { cell: Cell; day: number; how: 'saw' | 'heard' };
  /** The word the rival lets show, never a number. */
  feeling: FeelingWord;
  lastSaid: string | null;
  met: boolean;
  here: boolean;
}

/** One entry for each rival the hero has met or heard of, in the order they were first known. */
export function rivalPanel(state: Readonly<SagaState>): RivalPanelEntry[] {
  const entries: RivalPanelEntry[] = [];
  for (const [id, known] of Object.entries(state.realm.known)) {
    const rival = state.realm.rivals.find((candidate) => candidate.adventurer.id === id);
    if (!rival) continue;
    const { adventurer, mind } = rival;
    entries.push({
      id,
      name: adventurer.name,
      classId: adventurer.classId,
      look: adventurer.look,
      mark: adventurer.look.mark,
      title: adventurer.title,
      lastSeen: known.lastSeen,
      feeling: shownFeelingWord(mind.personality, peekFeeling(rival, state.clock.day)),
      lastSaid: known.lastSaid,
      met: known.metOn !== null,
      here: sameCell(cellOfRival(rival), state.place.cell),
    });
  }
  return entries;
}
