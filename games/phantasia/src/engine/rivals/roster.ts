import { createRng, type Rng } from '@usr-games/kit';
import {
  CLOAK_COLOURS,
  FACE_SHAPES,
  HAIR_COLOURS,
  HAIR_STYLES,
  SKIN_TONES,
  defaultLook,
} from '../../actors/adventurer/look';
import { adjustStats, rollAdventurer } from '../adventurer';
import { personalityOfRecord, type HallRecord } from '../hall';
import { roll } from '../roll';
import type { Adventurer, AdventurerLookData, Cell, ClassId, RingId } from '../types';
import { cellCentre, circleOf, ringOfCircle } from '../world';
import { PERSONALITY_IDS } from './personality';
import { HERO, type Memory, type RivalState } from './types';

export const MIN_RIVALS = 8;
export const MAX_RIVALS = 12;
/** How many seats a realm gives to heroes the person has played before. */
export const MAX_RETURNING = 2;
const RETURNING_GREETING_WEIGHT = 0.4;

/** Forty-eight given names in a simple, warm fantasy style. */
export const RIVAL_NAMES: readonly string[] = [
  'Aldwin',
  'Brenna',
  'Corwen',
  'Dessa',
  'Edrick',
  'Fenna',
  'Gawen',
  'Hesper',
  'Isolde',
  'Jory',
  'Kestrel',
  'Lowen',
  'Marrow',
  'Nell',
  'Orrin',
  'Perrin',
  'Quill',
  'Rowena',
  'Sorrel',
  'Tamsin',
  'Ulla',
  'Varrick',
  'Wren',
  'Yarrow',
  'Alder',
  'Bramble',
  'Cora',
  'Dunstan',
  'Elowen',
  'Finch',
  'Garrick',
  'Hazel',
  'Ivo',
  'Juniper',
  'Kerrin',
  'Linnet',
  'Merrow',
  'Nettle',
  'Osric',
  'Pip',
  'Rue',
  'Senna',
  'Tobin',
  'Una',
  'Vesper',
  'Willa',
  'Yves',
  'Zinnia',
];

/** Classes by how often they turn up when a realm has more rivals than classes. */
const CLASS_WEIGHTS: readonly { value: ClassId; weight: number }[] = [
  { value: 'fighter', weight: 3 },
  { value: 'mage', weight: 2 },
  { value: 'elf', weight: 2 },
  { value: 'dwarf', weight: 2 },
  { value: 'halfling', weight: 2 },
  { value: 'wildcard', weight: 1 },
];

/** The marks the renderer can draw. */
export const RIVAL_MARKS = ['feather', 'banner', 'scar', 'sash'] as const;
export type RivalMark = (typeof RIVAL_MARKS)[number];

const HOME_RINGS: readonly RingId[] = ['heartland', 'ember-wood'];
/**
 * Every rival starts seasoned, the Ember Wood's more than the Heartland's. A crown can be found only
 * from level 10, and the throne is to change hands within the first in-game week, so a realm of
 * rivals that all begin at level 0 would leave the throne empty for a month.
 */
const HEARTLAND_EXPERIENCE = { base: 40000, interval: 60000 };
const EMBER_WOOD_EXPERIENCE = { base: 130000, interval: 120000 };
const SEARCH_RADIUS = 20;

const cellsByRing = new Map<RingId, Cell[]>();

/** Every cell whose centre lies in a ring, in a fixed order. Cached: the world never changes. */
export function cellsOfRing(ring: RingId): Cell[] {
  const cached = cellsByRing.get(ring);
  if (cached) return cached;
  const cells: Cell[] = [];
  for (let cx = -SEARCH_RADIUS; cx <= SEARCH_RADIUS; cx++) {
    for (let cy = -SEARCH_RADIUS; cy <= SEARCH_RADIUS; cy++) {
      const centre = cellCentre({ cx, cy });
      if (ringOfCircle(circleOf(centre.x, centre.y)) === ring) cells.push({ cx, cy });
    }
  }
  cellsByRing.set(ring, cells);
  return cells;
}

/** The six classes first, so each appears once, then weighted draws for the rest. */
function pickClasses(count: number, rng: Rng): ClassId[] {
  const classes = rng.shuffle(CLASS_WEIGHTS.map((entry) => entry.value));
  while (classes.length < count) classes.push(rng.weighted(CLASS_WEIGHTS));
  return rng.shuffle(classes).slice(0, count);
}

function lookFor(classId: ClassId, seed: string, rng: Rng): AdventurerLookData {
  const cloak = rng.pick(CLOAK_COLOURS);
  const base = defaultLook(classId, {
    cloak: cloak.cloak,
    lining: cloak.lining,
    trim: cloak.trim,
    skin: rng.pick(SKIN_TONES).value,
    hair: rng.pick(HAIR_COLOURS).value,
    hairStyle: rng.pick(HAIR_STYLES),
    face: rng.pick(FACE_SHAPES),
    seed,
  });
  return { ...base, mark: rng.pick(RIVAL_MARKS) };
}

function placeAt(adventurer: Adventurer, cell: Cell): void {
  const centre = cellCentre(cell);
  adventurer.x = centre.x;
  adventurer.y = centre.y;
}

function makeRival(
  index: number,
  classId: ClassId,
  name: string,
  realmSeed: string,
  rng: Rng,
  past?: HallRecord,
): RivalState {
  const id = `rival-${index}`;
  const own = rng.split(id);
  const look = past ? structuredClone(past.look) : lookFor(classId, `${realmSeed}:${id}`, own);
  const adventurer = rollAdventurer(own, { id, name, classId, look });

  const homeRing = own.pick(HOME_RINGS);
  const homeCell = own.pick(cellsOfRing(homeRing));
  const head = homeRing === 'ember-wood' ? EMBER_WOOD_EXPERIENCE : HEARTLAND_EXPERIENCE;
  adventurer.experience += roll(own, head.base, head.interval);
  adventurer.experience = Math.floor(adventurer.experience);
  adjustStats(adventurer, own);
  placeAt(adventurer, homeCell);

  return {
    adventurer,
    mind: {
      personality: past ? personalityOfRecord(past) : own.pick(PERSONALITY_IDS),
      memories: past ? [faintGreeting()] : [],
      rng: own.split('mind').state(),
      intent: 'rest',
      goal: null,
      homeRing,
      homeCell,
      lastPlace: { cell: homeCell, day: 1 },
      awayFrom: [],
      lastTradeDay: 0,
      ...(past && {
        returning: {
          recordId: past.id,
          highestTitle: past.titles.highest,
          ruled: past.titles.ruled,
        },
      }),
    },
  };
}

/** The hero they once were remembers the road, so a returning hero greets the person warmly at most. */
function faintGreeting(): Memory {
  return { kind: 'greeted', weight: RETURNING_GREETING_WEIGHT, day: 1, about: HERO };
}

/** Up to two seats go to past heroes, picked from the hall by the realm seed. */
function returningSeats(
  realmSeed: string,
  seatCount: number,
  past: readonly HallRecord[],
): Map<number, HallRecord> {
  const seats = new Map<number, HallRecord>();
  if (past.length === 0) return seats;
  const rng = createRng(`${realmSeed}:returning`);
  const heroes = rng.shuffle(past).slice(0, MAX_RETURNING);
  const indices = rng.shuffle(Array.from({ length: seatCount }, (_, index) => index));
  heroes.forEach((record, order) => seats.set(indices[order]!, record));
  return seats;
}

/**
 * Makes the realm's rivals from its seed alone: 8 to 12 of them (or exactly `count`, clamped to
 * that range), each with a class, rolled numbers, a look, a mark, a personality, a name, a home
 * ring and a starting cell in the Heartland or the Ember Wood. The same seed always gives the
 * same rivals. With hall records, up to two seats are given to past heroes, who keep their name,
 * class and look but start from freshly rolled numbers like everyone else.
 */
export function createRealmRivals(
  realmSeed: string,
  count?: number,
  past: readonly HallRecord[] = [],
): RivalState[] {
  const rng = createRng(`${realmSeed}:rivals`);
  const wanted = Math.min(MAX_RIVALS, Math.max(MIN_RIVALS, count ?? roll(rng, MIN_RIVALS, 5)));
  const names = rng.shuffle(RIVAL_NAMES);
  const classes = pickClasses(wanted, rng);
  const returning = returningSeats(realmSeed, wanted, past);
  return classes.map((classId, index) => {
    const record = returning.get(index);
    return makeRival(
      index,
      record?.classId ?? classId,
      record?.name ?? names[index]!,
      realmSeed,
      rng,
      record,
    );
  });
}
