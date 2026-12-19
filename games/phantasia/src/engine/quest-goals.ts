import { createRng, type Rng } from '@usr-games/kit';
import { cellsOfRing } from './rivals/roster';
import type { RealmState, RivalState } from './rivals/types';
import type { QuestGoalId, QuestParams } from './quest-types';
import type { Cell, RingId } from './types';
import { CELL_SIZE } from './pace';
import { RINGS, cellOf, circleOf } from './world';

/**
 * The five goal templates of Quest mode. Each is a recipe: which numbers the seed may choose, and
 * the range each may fall in. The ranges are what the quest simulation tuned (`src/sim/quest.ts`);
 * the tuning is recorded in `docs/NOTES.md`. Nothing here touches the Saga's own rules.
 */

export const QUEST_GOALS: readonly QuestGoalId[] = [
  'throne',
  'ring-and-back',
  'allies',
  'champion',
  'lost-crown',
];

/** One short line for the title, the share line and the picker. */
export const GOAL_EMOJI: Record<QuestGoalId, string> = {
  throne: '👑',
  'ring-and-back': '🧭',
  allies: '🤝',
  champion: '⚔️',
  'lost-crown': '🔍',
};

interface Range {
  min: number;
  max: number;
}

interface Tuning {
  level: Range;
  gold: Range;
  days: Range;
}

/** The numbers each template draws from. A range of one value is a fixed number. */
export const TUNING: Record<QuestGoalId, Tuning> = {
  throne: { level: { min: 11, max: 12 }, gold: { min: 300, max: 500 }, days: { min: 9, max: 11 } },
  'ring-and-back': {
    level: { min: 12, max: 12 },
    gold: { min: 200, max: 400 },
    days: { min: 6, max: 8 },
  },
  allies: { level: { min: 6, max: 8 }, gold: { min: 400, max: 700 }, days: { min: 8, max: 8 } },
  champion: {
    level: { min: 9, max: 11 },
    gold: { min: 200, max: 400 },
    days: { min: 12, max: 14 },
  },
  'lost-crown': {
    level: { min: 12, max: 12 },
    gold: { min: 200, max: 400 },
    days: { min: 11, max: 13 },
  },
};

/** The numbers beyond start, purse and days that shape each template. */
export const RULES = {
  /** The rings a return trip may name, and the level a hero starts at for each. */
  returnRings: ['stonefold', 'saltreach'] as RingId[],
  returnStartLevel: { stonefold: 12, saltreach: 19 } as Partial<Record<RingId, number>>,
  returnDays: { stonefold: { min: 5, max: 6 }, saltreach: { min: 8, max: 10 } } as Partial<Record<RingId, Range>>,
  /** The ring a lost crown lies in, and how far from the start cell it may lie, in cells. */
  crownRing: 'stonefold' as RingId,
  crownDistance: { min: 12, max: 20 } as Range,
  alliesWanted: 4,
  /** At least one friend must be made in this ring or beyond. */
  friendRing: 'ember-wood' as RingId,
  /** How many levels the champion stands above the hero's start level, and how well it is armed (0 to 1 of a shopper's kit). */
  championLevelGap: 6,
  championGear: 0.3,
  /** The days the crown's hunter needs to arrive, how many cells it walks a day, and its head start in days. */
  hunterArrivesIn: { min: 2, max: 3 } as Range,
  hunterCellsPerDay: 5,
  hunterHeadStart: 4,
};

const draw = (rng: Rng, range: Range): number => rng.int(range.min, range.max);

/** The goal the seed names, the same for everyone who plays that seed. */
export function questGoalFor(seed: string): QuestGoalId {
  return createRng(`${seed}:quest:goal`).pick(QUEST_GOALS);
}

/** Where every hero of the seed begins: a cell in the Heartland, never the Throne Hill itself. */
export function questStartCell(seed: string): Cell {
  const rng = createRng(`${seed}:quest:start`);
  const heartland = cellsOfRing('heartland').filter((cell) => cell.cx !== 0 || cell.cy !== 0);
  return rng.pick(heartland);
}

/** The ring a return trip names, chosen by the seed alone so the hero can be raised to fit it. */
function returnRingFor(seed: string): RingId {
  return createRng(`${seed}:quest:ring`).pick(RULES.returnRings);
}

/** The numbers of the template that do not need the realm: start, purse and days. */
export function baseParams(seed: string, goal: QuestGoalId): QuestParams {
  const rng = createRng(`${seed}:quest:${goal}`);
  const tuning = TUNING[goal];
  const ring = goal === 'ring-and-back' ? returnRingFor(seed) : undefined;
  return {
    startCell: questStartCell(seed),
    startLevel: (ring && RULES.returnStartLevel[ring]) || draw(rng, tuning.level),
    startGold: draw(rng, tuning.gold),
    days: draw(rng, (ring && RULES.returnDays[ring]) || tuning.days),
    ...(ring && { ring }),
  };
}

const cellDistance = (a: Cell, b: Cell): number =>
  Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy));

function rivalCell(rival: RivalState): Cell {
  return cellOf(rival.adventurer.x, rival.adventurer.y);
}

/** The crown's cell: a cell of the named ring at a walkable distance from the start. */
function crownCellFor(rng: Rng, params: QuestParams): Cell {
  const near = cellsOfRing(RULES.crownRing).filter(
    (cell) => {
      const away = cellDistance(cell, params.startCell);
      return away >= RULES.crownDistance.min && away <= RULES.crownDistance.max;
    },
  );
  return rng.pick(near.length > 0 ? near : cellsOfRing(RULES.crownRing));
}

/** The rival whose walk to the crown takes nearest to `days` at the hunter's pace. */
function hunterFor(realm: RealmState, crown: Cell, days: number): RivalState {
  const daysAway = (rival: RivalState) => cellDistance(rivalCell(rival), crown) / RULES.hunterCellsPerDay;
  return realm.rivals.reduce((best, rival) =>
    Math.abs(daysAway(rival) - days) < Math.abs(daysAway(best) - days) ? rival : best,
  );
}

/** Adds what only the realm can say: the champion, the crown and its hunter. */
export function goalParams(seed: string, goal: QuestGoalId, realm: RealmState): QuestParams {
  const base = baseParams(seed, goal);
  const rng = createRng(`${seed}:quest:${goal}:goal`);
  switch (goal) {
    case 'throne':
    case 'ring-and-back':
      return base;
    case 'allies':
      return { ...base, alliesWanted: RULES.alliesWanted, ring: RULES.friendRing };
    case 'champion':
      return {
        ...base,
        championId: rng.pick(realm.rivals).adventurer.id,
      };
    case 'lost-crown': {
      const crownCell = crownCellFor(rng, base);
      const arrives = draw(rng, RULES.hunterArrivesIn);
      const hunter = hunterFor(realm, crownCell, arrives);
      return {
        ...base,
        ring: RULES.crownRing,
        crownCell,
        hunter: {
          rivalId: hunter.adventurer.id,
          cellsPerDay: RULES.hunterCellsPerDay,
          startDay: RULES.hunterHeadStart,
        },
      };
    }
  }
}

/**
 * The first cell of a ring on the straight road out from the Throne Hill through `from`: the
 * doorstep a return trip aims for. From the Throne Hill itself the road runs east.
 */
export function ringEntryCell(ring: RingId, from: Cell): Cell {
  const first = RINGS.find((entry) => entry.id === ring)!.firstCircle;
  const length = Math.hypot(from.cx, from.cy);
  const along = length === 0 ? { x: 1, y: 0 } : { x: from.cx / length, y: from.cy / length };
  for (let step = 0; ; step++) {
    const cell = { cx: Math.round(along.x * step), cy: Math.round(along.y * step) };
    if (circleOf(cell.cx * CELL_SIZE, cell.cy * CELL_SIZE) >= first) return cell;
  }
}
