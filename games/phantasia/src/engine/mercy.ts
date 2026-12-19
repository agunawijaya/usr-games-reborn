/**
 * How gently the first steps are treated. These are the only levers the first-saga tuning moves
 * (see `docs/NOTES.md`, "First sagas (simulation)"); the rules, the monsters and the pace stay the
 * original's.
 */

/**
 * The danger preview's bands, by the share of simulated Strike-only fights the hero wins: `easy`
 * at or above 0.9, `even` from 0.6, `hard` from 0.3, `deadly` below that. They stay plain and
 * honest for the player; the gentle period has its own, stricter line (`GENTLE_MIN_WIN`).
 */
export const BAND_THRESHOLDS = { easy: 0.9, even: 0.6, hard: 0.3 } as const;

/** Circles 1 up to this one are the Heartland, where Slip away always works. */
export const SURE_SLIP_LAST_CIRCLE = 2;

/**
 * The gentle period lasts through day `lastDay` and, after it, for as long as the hero is below
 * `level`. Levels come within minutes while days pass in a few rests, so the level is what keeps
 * a hero who has only just learned the game from meeting a creature that probably wins.
 */
export const GENTLE_UNTIL = { level: 6, lastDay: 1 } as const;

/** The farthest circle the gentle period reaches: every circle open in the slice. */
export const GENTLE_LAST_CIRCLE = 6;

/**
 * In the gentle period a creature is drawn again when the hero would win less often than this.
 * The estimate counts a loss in one fight of ninety-six, so a hero with a few dozen energy, who
 * can fall in two blows, is only shown creatures that did not win a single simulated fight.
 */
export const GENTLE_MIN_WIN = 0.99;

/** How many times a creature that is too strong is drawn again before the best draw is kept. */
export const GENTLE_REDRAWS = 8;

export function slipIsSure(circle: number, fullDanger = false): boolean {
  return !fullDanger && circle <= SURE_SLIP_LAST_CIRCLE;
}
