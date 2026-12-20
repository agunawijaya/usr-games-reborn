import { OIL_PER_FLASK } from './extras';
import type { Mode, Role } from './types';

/** Original wandering monster spawn interval (hack.main.c:377: `!rn2(70)`). */
const CLASSIC_SPAWN_ONE_IN = 70;

export interface Ratio {
  readonly numerator: number;
  readonly denominator: number;
}

/**
 * Per-floor cap on randomly generated monsters, used only in Expedition/Daily to keep the early
 * floors learnable while letting deeper floors ramp into real threats.
 */
export interface FloorMonsterCap {
  readonly maxLevel: number;
  readonly maxDamageSides: number;
  readonly minArmourClass: number;
}

/**
 * Named balance parameters for each mode. Classic keeps every original BSD Hack value unchanged
 * (and skips every extra branch so its RNG stream stays bit-for-bit identical). Expedition and
 * Daily share tuned values calibrated by simulation (see `docs/simulation.md`).
 */
export interface ModeTuning {
  /** Extra hit points granted at run start (0 in Classic). */
  readonly startingHpBonus: number;
  /** Minimum HP gained per level-up (0 uses the original double-roll rule unchanged). */
  readonly levelUpMinHpGain: number;
  /** Divisor applied to low-level HP regeneration interval (1 = original `22 - 2 * level`). */
  readonly regenIntervalDivisor: number;
  /** Effective depth passed to `randomMonsterKind`, indexed by 1-based floor (null = raw depth). */
  readonly monsterDepthByFloor: readonly number[] | null;
  /** Per-floor caps on early monster strength, indexed by 1-based floor (null = uncapped). */
  readonly floorMonsterCaps: readonly (FloorMonsterCap | null)[] | null;
  /** Wandering monster spawn interval `rn2(N) === 0` by floor (null = original 70). */
  readonly spawnOneInByFloor: readonly number[] | null;
  /** Upper bound on random orc / killer bee swarm size (original 10). */
  readonly swarmMaxSize: number;
  /** Oil turns contained in each newly generated flask (600 in Classic). */
  readonly oilPerFlask: number;
  /** Chance per floor (rooms layout) to place one bonus flask of oil in an ordinary room. */
  readonly bonusOilFlaskPerFloor: Ratio | null;
  /** Chance per floor (rooms layout) to place one bonus food ration in an ordinary room. */
  readonly bonusFoodRationPerFloor: Ratio | null;
  /** Extra oil flasks placed in floor 1 ordinary rooms (cellar entry supplies; 0 in Classic). */
  readonly floor1ExtraOilFlasks: number;
  /** Extra food rations placed in floor 1 ordinary rooms (cellar entry supplies; 0 in Classic). */
  readonly floor1ExtraFoodRations: number;
  /** Denominator for finding a hidden door or corridor on each search (`rn2(N) === 0`; original 7). */
  readonly searchOneIn: number;
  /**
   * Extra starting strength by role (none in Classic). Capacity is 5 × (strength + level): the
   * Caver's ice box and the Tourist's larder fill their packs to the last unit, so neither could
   * lift a bottle on the first floor. Below 16, strength changes nothing else in a fight.
   */
  readonly startingStrengthBonus: Readonly<Partial<Record<Role, number>>>;
}

/** Original BSD Hack 1.0.3 balance: zero modifications, zero extra RNG draws. */
export const CLASSIC_TUNING: ModeTuning = {
  startingHpBonus: 0,
  levelUpMinHpGain: 0,
  regenIntervalDivisor: 1,
  monsterDepthByFloor: null,
  floorMonsterCaps: null,
  spawnOneInByFloor: null,
  swarmMaxSize: 10,
  oilPerFlask: OIL_PER_FLASK,
  bonusOilFlaskPerFloor: null,
  bonusFoodRationPerFloor: null,
  floor1ExtraOilFlasks: 0,
  floor1ExtraFoodRations: 0,
  searchOneIn: 7,
  startingStrengthBonus: {},
};

/**
 * Expedition and Daily (12-floor run) balance table.
 * Calibrated by simulation so a cautious player reliably clears floors 1-3 (>=75%), reaches a
 * median deepest floor of 6-8, wins under 10% of runs, refills oil roughly once per 1.5 floors,
 * and feels food pressure without dying of hunger (<5% of deaths).
 */
export const EXPEDITION_TUNING: ModeTuning = {
  startingHpBonus: 12,
  levelUpMinHpGain: 7,
  regenIntervalDivisor: 2,
  // 1-based index: floor 1..12 effective depth for monster selection.
  monsterDepthByFloor: [0, 1, 1, 2, 3, 4, 5, 8, 11, 14, 17, 20, 23],
  floorMonsterCaps: [
    null,
    // Floor 1: rats, jackals, bats, kobolds (learnable cellar start).
    { maxLevel: 1, maxDamageSides: 4, minArmourClass: 6 },
    // Floor 2: introduces gnomes (1d6), holds back sleep-locking homunculi and AC 2 imps.
    { maxLevel: 1, maxDamageSides: 6, minArmourClass: 5 },
    // Floor 3: adds L2 threats up to 1d6 (homunculi, blobs, eyes), holds back 1d8 hobgoblins/orcs.
    { maxLevel: 2, maxDamageSides: 6, minArmourClass: 5 },
    // Floor 4: opens hobgoblins, orcs and zombies while holding back AC 2 imps and L3+ spikes.
    { maxLevel: 2, maxDamageSides: 8, minArmourClass: 4 },
    // Floor 5: opens L3 threats (giant ants, quasits, piercers, blobs).
    { maxLevel: 3, maxDamageSides: 8, minArmourClass: 3 },
    // Floor 6: opens L4 mid-dungeon monsters (centaurs, jaguars, killer bees, beetles, cockatrices).
    { maxLevel: 4, maxDamageSides: 8, minArmourClass: 2 },
    null,
    null,
    null,
    null,
    null,
    null,
  ],
  spawnOneInByFloor: [70, 160, 130, 115, 100, 90, 80, 70, 60, 55, 50, 45, 45],
  swarmMaxSize: 4,
  // 220 turns per flask at 1 oil/turn (~200 turns/floor) -> ~1 refill every ~1.5 floors.
  oilPerFlask: 220,
  bonusOilFlaskPerFloor: { numerator: 1, denominator: 1 },
  bonusFoodRationPerFloor: { numerator: 1, denominator: 1 },
  floor1ExtraOilFlasks: 2,
  floor1ExtraFoodRations: 2,
  searchOneIn: 3,
  startingStrengthBonus: { caver: 5, tourist: 4 },
};

/** Returns the tuning table for the given mode. Classic always gets the unmodified original. */
export function tuningFor(mode: Mode): ModeTuning {
  return mode === 'classic' ? CLASSIC_TUNING : EXPEDITION_TUNING;
}

export function effectiveMonsterDepth(mode: Mode, depth: number): number {
  const table = tuningFor(mode).monsterDepthByFloor;
  if (!table) return depth;
  const clamped = Math.max(1, Math.min(depth, table.length - 1));
  return table[clamped]!;
}

export function floorMonsterCap(mode: Mode, depth: number): FloorMonsterCap | null {
  const caps = tuningFor(mode).floorMonsterCaps;
  if (!caps || depth < 1 || depth >= caps.length) return null;
  return caps[depth] ?? null;
}

export function spawnOneInForFloor(mode: Mode, depth: number): number {
  const table = tuningFor(mode).spawnOneInByFloor;
  if (!table) return CLASSIC_SPAWN_ONE_IN;
  const clamped = Math.max(1, Math.min(depth, table.length - 1));
  return table[clamped]!;
}
