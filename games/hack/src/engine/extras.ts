import type { ObjectData } from '../data/types';
import type { BonesRecord } from './bones';
import type { GameState, Point } from './types';
import { freshPlaces, type PlacesExtras } from './places/state';

/**
 * Things the hero can have from a ring or for good from a creature's remains (the original's
 * `uprops`, hack.h:140). Levitation is handled apart because the potion gives it too.
 */
export type Property =
  | 'searching'
  | 'seeInvisible'
  | 'stealth'
  | 'regeneration'
  | 'hunger'
  | 'teleportation'
  | 'teleportControl'
  | 'poisonResistance'
  | 'fireResistance'
  | 'coldResistance'
  | 'aggravate'
  | 'shapeProtection'
  | 'conflict'
  | 'warning'
  | 'telepathy';

/** Deepwick's own refill item: one flask is worth OIL_PER_FLASK turns of lantern light. */
export const OIL_FLASK_KEY = 'tool:flask of oil';
export const OIL_FLASK_NAME = 'Flask of lantern oil';
export const OIL_PER_FLASK = 600;

export const OIL_FLASK_DATA: ObjectData = {
  key: OIL_FLASK_KEY,
  originalName: 'flask of oil',
  objectClass: 'tool',
  symbol: '(',
  probability: 0,
  probabilityDerived: false,
  delay: 1,
  weight: 2,
  hasAppearance: false,
  knownAtStart: true,
  merges: true,
};

/**
 * Chance that a random floor object is a flask of oil: 2 in 9. The generator drops about three
 * objects per floor, so this gives about two flasks every three floors, one per 1.5 floors.
 */
export const OIL_FLASK_CHANCE = { numerator: 2, denominator: 9 } as const;

/**
 * Engine state the shared `GameState` has no field for. It lives on the state object under
 * `extras`, serialises with it and is part of the replay hash.
 */
export interface EngineExtras {
  /** Turns until food poisoning kills; 0 when well. */
  sick: number;
  /** Turns of levitation left. */
  levitating: number;
  /** Turns of invisibility left. */
  invisible: number;
  /** Turns until the cockatrice's touch turns the hero to stone; 0 when well. */
  stoned: number;
  /** Hands glow from a scroll of muddling: the next hit confuses the monster. */
  hitConfuses: boolean;
  /** The kinds random monsters may be, from `NewGameOptions.monsterKinds`; null for all. */
  monsterKinds: string[] | null;
  /** Traps, shops and vaults: see `places/state.ts`. */
  places: PlacesExtras;
  // Added with the things-and-creatures rules. Absent means the default noted on each field.
  /** Properties gained for good, apart from rings (`INTRINSIC`); none by default. */
  intrinsics?: Property[];
  /** The deepest floor reached (`maxdlevel`); the current depth when absent. */
  maxDepth?: number;
  /** Gold at the start (`ugold0`); the score counts only what was gained since. */
  startGold?: number;
  /** The score's experience part (`urexp`): four times each experience point, plus bonuses. */
  scoreExperience?: number;
  /** The monster that has swallowed the hero (`uswallow`, `ustuck`); none by default. */
  swallowedBy?: number | null;
  /** Turns spent inside the swallower (`uswldtim`). */
  swallowedTurns?: number;
  /** The monster holding the hero without swallowing (`ustuck`); none by default. */
  heldBy?: number | null;
  /** Where the hero wants the next teleport to land, when the hero can choose. */
  teleportChoice?: Point | null;
  /** The dig in progress with a pick-axe (`dig_effort`, `dig_pos`, `dig_down`). */
  dig?: { depth: number; x: number; y: number; down: boolean; effort: number } | null;
  /** Records of dead heroes waiting for the floors they came from, by depth (see bones.ts). */
  bones?: Record<number, BonesRecord>;
  /** Ids of the records this game has used. */
  bonesUsed?: string[];
  /** The last turn and level at which the warning ring spoke (`lastwarntime`, `lastwarnlev`). */
  lastWarning?: { turn: number; level: number };
}

export type StateWithExtras = GameState & { extras?: EngineExtras };

export function freshExtras(monsterKinds: readonly string[] | null): EngineExtras {
  return {
    sick: 0,
    stoned: 0,
    levitating: 0,
    invisible: 0,
    hitConfuses: false,
    monsterKinds: monsterKinds ? [...monsterKinds] : null,
    places: freshPlaces(),
  };
}

/** The extras of a state; created on first use for states that predate them. */
export function extrasOf(state: GameState): EngineExtras {
  const holder = state as StateWithExtras;
  holder.extras ??= freshExtras(null);
  holder.extras.places ??= freshPlaces();
  return holder.extras;
}
