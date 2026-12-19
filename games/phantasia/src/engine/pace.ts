/**
 * How fast Ringward runs against the original. The original's levels run into the thousands over
 * weeks of play; these factors compress that without changing any rule's shape. Phase B tunes them
 * by simulation against the targets in the prompt (ruler in 2–4 hours, the Circle in 8–12, the
 * Grail in 20–30) and locks the result in a test.
 */
export const PACE = {
  /**
   * Every experience award is multiplied by this. Kept at 2.5 by the balance pass: a steady player
   * reaches level 10 (the first crown) after about an hour, and about level 40 after nine, which
   * is where `TITLES.circleLevel` now sits. A level-dependent curve was not needed once the Circle
   * level came down from the original's 3000.
   */
  experience: 2.5,
} as const;

/** Each scene is a square cell of the original's plane, this many units across. */
export const CELL_SIZE = 50;

/** Hours to cross one cell at level 0; higher levels walk faster, as the original's moves grow. */
export const HOURS_PER_CELL = 4;

/** Hours one rest takes; it counts as this many of the original's rests. */
export const REST_HOURS = 6;
export const RESTS_PER_REST = 3;

/** The original's chance of a wandering creature per move and per rest. */
export const WANDERING_CHANCE = 0.2;

/**
 * The vertical slice closed the plane past circle 6. Every circle is open now, so this never
 * limits anything; it stays only so the map can drop its check at its own pace.
 *
 * @deprecated Every circle is open. Remove once `app/play/map-view.ts` stops importing it.
 */
export const SLICE_LAST_CIRCLE = Number.POSITIVE_INFINITY;
/**
 * The farthest circle the simulated rivals roam. They keep the slice's range: the realm's news,
 * rumours and duels stay within reach of a hero who is climbing through the first rings.
 */
export const RIVAL_LAST_CIRCLE = 6;
/** The shortest leg of a far journey, in plane units: one scene cell, whatever the hero's level. */
export const MIN_LEG_UNITS = 50;
/** A long journey is cut short at most once; each leg adds risk, up to this many legs' worth. */
export const RISK_LEGS_CAP = 5;
/** The chance a single leg carries a wandering creature, as on a single move in the original. */
export const LEG_RISK = 0.2;
/** Mana the cloak takes at the end of every move once it is up (the original's upkeep). */
export const CLOAK_UPKEEP = 3;

/**
 * Levers for the titles. The original joins the council at level 3000, which is out of reach at
 * Ringward's pace. The balance pass set `circleLevel` so a steady player joins after about nine
 * hours of play (the target is eight to twelve). Ruler stays below it, as the original's king did.
 */
export const TITLES = {
  /** The level at which the Circle of Sages welcomes a hero or rival (the original's is 3000). */
  circleLevel: 40,
  /**
   * The chance that a haul of treasure holds a golden crown, for a hero or rival whose level is
   * inside the original's window (10 to 1000). The original's crowns drop only from the few
   * creatures that live past circle 15, which no rival visits and few heroes reach in hours;
   * this puts the throne within reach of the rings the game is played in.
   */
  crownChance: 0.1,
} as const;
