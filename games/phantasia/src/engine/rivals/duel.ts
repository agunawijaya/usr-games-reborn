import type { Rng } from '@usr-games/kit';
import { PACE } from '../pace';
import type { Adventurer, CardId, Foe } from '../types';
import { PERSONALITIES } from './personality';
import type { PersonalityId } from './types';

/**
 * A plain creature slot for the foe's `monster` index. The fight rules only read it for the
 * shape-changing creature, which a rival is not.
 */
const RIVAL_FOE_MONSTER = 2;
/** A beaten rival is worth this share of its experience: a duel is a fair prize, never a windfall. */
export const DUEL_PRIZE_SHARE = 0.1;

/** Builds the foe the existing card fight needs from a rival's own numbers. */
export function foeFromRival(rival: Adventurer): Foe {
  const prize = Math.floor((rival.experience * DUEL_PRIZE_SHARE) / PACE.experience);
  return {
    monster: RIVAL_FOE_MONSTER,
    name: rival.name,
    special: 'none',
    strength: rival.might,
    brains: rival.brains,
    speed: Math.max(1, rival.speed),
    maxSpeed: Math.max(1, rival.speed),
    energy: rival.energy,
    experience: prize,
    flock: 0,
    treasureType: 0,
    originalStrength: rival.might,
    originalSpeed: Math.max(1, rival.speed),
    originalEnergy: rival.energy,
    melee: 0,
    skirmish: 0,
  };
}

/** What a rival can see of a fight when it picks its next card. */
export interface FightView {
  personality: PersonalityId;
  brains: number;
  /** Own energy as a share of its ceiling, 0 to 1. */
  energyShare: number;
  /** The other side's energy as a share of where it began. */
  foeEnergyShare: number;
  foeBrains: number;
  witsUsed: boolean;
}

const BASE_SLIP_BELOW = 0.5;
const SLIP_BELOW_PER_RISK = 0.35;
const FEINT_CHANCE = 0.12;
const GRAZE_CHANCE = 0.08;
const WITS_CHANCE_SHARE = 0.25;
/** Past this share of the foe's energy gone, a rival presses on with plain strikes. */
const FINISHING_SHARE = 0.25;

/** The energy share below which a rival slips away: cautious rivals earlier, reckless ones late. */
export function slipThreshold(personality: PersonalityId): number {
  return BASE_SLIP_BELOW - SLIP_BELOW_PER_RISK * PERSONALITIES[personality].risk;
}

/**
 * The card a rival plays: it strikes mostly, feints or grazes now and then, tries its wits when it
 * is quicker of mind than the foe, and slips away when it is low (cautious rivals sooner).
 */
export function chooseCard(view: FightView, rng: Rng): CardId {
  const draw = rng.next();
  const witsDraw = rng.next();
  if (view.energyShare < slipThreshold(view.personality)) return 'slip';
  const foeNearlyDone = view.foeEnergyShare < FINISHING_SHARE;
  if (!view.witsUsed && !foeNearlyDone) {
    const sharpness = view.brains / (view.brains + view.foeBrains + 1);
    if (witsDraw < sharpness * WITS_CHANCE_SHARE) return 'wits';
  }
  if (foeNearlyDone) return 'strike';
  if (draw < FEINT_CHANCE) return 'feint';
  if (draw < FEINT_CHANCE + GRAZE_CHANCE) return 'graze';
  return 'strike';
}

const WITS_BASE_CHANCE = 0.25;
const WITS_BRAINS_SHARE = 0.6;
const WITS_BRAINS_SCALE = 60;

/** The chance a rival answers a battle of wits correctly: a coin its brains make likely. */
export function witsSuccessChance(brains: number): number {
  return WITS_BASE_CHANCE + (WITS_BRAINS_SHARE * brains) / (brains + WITS_BRAINS_SCALE);
}

/** Picks an option for a puzzle: the right one with `witsSuccessChance`, else a wrong one. */
export function answerWitsAs(
  brains: number,
  puzzle: { answer: number; options: readonly string[] },
  rng: Rng,
): number {
  const lucky = rng.next() < witsSuccessChance(brains);
  const wrongPick = rng.next();
  if (lucky || puzzle.options.length < 2) return puzzle.answer;
  const wrong = puzzle.options.map((_, index) => index).filter((index) => index !== puzzle.answer);
  return wrong[Math.floor(wrongPick * wrong.length)]!;
}
