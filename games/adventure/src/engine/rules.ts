/**
 * Every rule that differs between the faithful game and the storybook edition lives in this one
 * table. The engine asks the rule book; it never checks which mode it is in.
 */

export type HintPolicy =
  /** Original: ask "do you want the hint?" and charge its points (subr.c checkhints, done.c score). */
  | 'ask-and-charge'
  /** Storybook: raise a 'hint-available' event once, never ask, never charge. */
  | 'announce-free';

export interface RuleBook {
  readonly id: 'classic' | 'storybook';
  /** init.c startup(): lamp turns when the player said no to the instructions (limit = 330). */
  readonly lampTurnsWithoutInstructions: number;
  /** init.c startup(): lamp turns when the player asked for the instructions (limit = 1000). */
  readonly lampTurnsWithInstructions: number;
  /**
   * subr.c fdwarf(): a thrown knife hits when ran(1000) < this * (dflag - 2). The original uses 95
   * (9.5 per cent more for every step of dflag).
   */
  readonly knifeHitPerMillePerStep: number;
  /** When true there is no cap on reincarnations (done.c die() ends the game at maxdie). */
  readonly unlimitedReincarnation: boolean;
  /** Points taken off for every death (done.c score(): (maxdie - numdie) * 10). */
  readonly pointsPerDeath: number;
  readonly hints: HintPolicy;
  /** Whether the instructions and hints cost points in score() (hinted[i] subtracts hints[i][2]). */
  readonly chargeForHints: boolean;
}

export const CLASSIC: RuleBook = {
  id: 'classic',
  lampTurnsWithoutInstructions: 330,
  lampTurnsWithInstructions: 1000,
  knifeHitPerMillePerStep: 95,
  unlimitedReincarnation: false,
  pointsPerDeath: 10,
  hints: 'ask-and-charge',
  chargeForHints: true,
};

/**
 * Half of the original's 95, rounded up. A dwarf's first throw (dflag 3) then hits 4.8 times in a
 * hundred instead of 9.5, and the chance grows as the dwarves multiply.
 */
export const STORYBOOK_KNIFE_HIT_PER_MILLE_PER_STEP = 48;

export const STORYBOOK: RuleBook = {
  id: 'storybook',
  lampTurnsWithoutInstructions: 1000,
  lampTurnsWithInstructions: 1000,
  knifeHitPerMillePerStep: STORYBOOK_KNIFE_HIT_PER_MILLE_PER_STEP,
  unlimitedReincarnation: true,
  pointsPerDeath: 10,
  hints: 'announce-free',
  chargeForHints: false,
};
