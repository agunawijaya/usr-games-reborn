import { outcomeDistribution, type Target, type Variant } from './rules';

/**
 * Optimal two-player Pig by value iteration, after Neller and Presser's formulation: the value of
 * a state is the chance that the player about to act wins, given their banked score i, the
 * opponent's banked score j and the turn total k, assuming both sides play to win. Holding
 * passes the turn with the banked score raised by k; rolling takes the variant's roll outcomes.
 *
 * Two-dice Pig can wipe a banked score, which links a state to states with a lower score sum, so
 * instead of ordering the states cleverly the solver sweeps them all until nothing moves.
 */
export interface SolvedGame {
  variant: Variant;
  target: Target;
  /** P(win) at the start of a turn, indexed i * target + j. */
  startWinChance: Float64Array;
  /**
   * Holding is right for turn totals from `holdFrom` up to (not including) `rollAgainFrom`, both
   * indexed i * target + j. The second cut exists because a player far behind should hold
   * mid-turn but, close enough to the goal, roll on for the win. A cut equal to the winning
   * turn total (target - i) means "no such region".
   */
  holdFrom: Uint8Array;
  rollAgainFrom: Uint8Array;
  sweeps: number;
  /** Turn totals the single cut gets wrong, out of all (i, j, k) with k below the winning hold. */
  misclassifiedCount: number;
  totalDecisionCount: number;
  /** The most win chance any single-cut mistake gives away. */
  largestRegret: number;
}

const CONVERGED_BELOW = 1e-10;

export function solveGame(variant: Variant, target: Target): SolvedGame {
  const goal = target;
  const { bust, lostEverything, gains } = outcomeDistribution(variant);
  const values = new Float64Array(goal * goal * goal);

  const at = (i: number, j: number, k: number): number =>
    i + k >= goal ? 1 : values[(i * goal + j) * goal + k]!;
  const startOfTurn = (i: number, j: number): number => values[(i * goal + j) * goal]!;

  const rollValue = (i: number, j: number, k: number): number => {
    let value = bust * (1 - startOfTurn(j, i)) + lostEverything * (1 - startOfTurn(j, 0));
    for (const gain of gains) value += gain.probability * at(i, j, k + gain.points);
    return value;
  };
  const holdValue = (i: number, j: number, k: number): number => 1 - startOfTurn(j, i + k);

  let sweeps = 0;
  let largestChange: number;
  do {
    largestChange = 0;
    for (let i = goal - 1; i >= 0; i--) {
      for (let j = goal - 1; j >= 0; j--) {
        for (let k = goal - i - 1; k >= 0; k--) {
          const rolled = rollValue(i, j, k);
          const best = k === 0 ? rolled : Math.max(rolled, holdValue(i, j, k));
          const index = (i * goal + j) * goal + k;
          largestChange = Math.max(largestChange, Math.abs(best - values[index]!));
          values[index] = best;
        }
      }
    }
    sweeps += 1;
  } while (largestChange > CONVERGED_BELOW);

  const startWinChance = new Float64Array(goal * goal);
  const holdFrom = new Uint8Array(goal * goal);
  const rollAgainFrom = new Uint8Array(goal * goal);
  let misclassifiedCount = 0;
  let totalDecisionCount = 0;
  let largestRegret = 0;
  for (let i = 0; i < goal; i++) {
    for (let j = 0; j < goal; j++) {
      const index = i * goal + j;
      startWinChance[index] = startOfTurn(i, j);
      const margins = Array.from({ length: goal - i }, (_, k) =>
        k === 0 ? Number.NEGATIVE_INFINITY : holdValue(i, j, k) - rollValue(i, j, k),
      );
      const [from, until] = bestHoldWindow(margins);
      holdFrom[index] = from;
      rollAgainFrom[index] = until;
      for (let k = 1; k < margins.length; k++) {
        totalDecisionCount += 1;
        if (margins[k]! >= 0 !== (k >= from && k < until)) {
          misclassifiedCount += 1;
          largestRegret = Math.max(largestRegret, Math.abs(margins[k]!));
        }
      }
    }
  }
  return {
    variant,
    target,
    startWinChance,
    holdFrom,
    rollAgainFrom,
    sweeps,
    misclassifiedCount,
    totalDecisionCount,
    largestRegret,
  };
}

/**
 * `margins[k]` is how much better holding is than rolling at turn total k (k = 0 is skipped: a
 * turn starts with a roll). Returns the window [from, until) of turn totals in which to hold that
 * misclassifies the fewest k, preferring the narrowest on a tie. `until` is `margins.length`
 * when there is no all-in region.
 */
function bestHoldWindow(margins: readonly number[]): [number, number] {
  const last = margins.length;
  const holdsBelow = new Array<number>(last + 1).fill(0);
  for (let k = 1; k < last; k++) holdsBelow[k + 1] = holdsBelow[k]! + (margins[k]! >= 0 ? 1 : 0);
  const totalHolds = holdsBelow[last]!;

  let best: [number, number] = [last, last];
  let fewestErrors = totalHolds;
  for (let from = 1; from < last; from++) {
    for (let until = from + 1; until <= last; until++) {
      const holdsInside = holdsBelow[until]! - holdsBelow[from]!;
      const rollsInside = until - from - holdsInside;
      const errors = totalHolds - holdsInside + rollsInside;
      if (errors < fewestErrors) {
        fewestErrors = errors;
        best = [from, until];
      }
    }
  }
  return best;
}
