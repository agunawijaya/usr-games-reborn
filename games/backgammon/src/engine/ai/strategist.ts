import { BAR, isRace, mirror, OFF, other, pipCount, type Position, type Side } from '../board';
import { blots, escapeRolls, longestPrime, shotsOn } from './features';

/**
 * The Strategist: a hand-weighed judgement in the spirit of the 1980 program, with its ideas
 * counted properly. Where the original asked "is this candidate better than the best so far on
 * the chance of being hit, then open men, then…", the Strategist adds every idea up into one
 * score: pips, the real shot count against each blot times what that blot would lose, points
 * made (the home board and the bar point most), primes, anchors, stacking, the checkers kept
 * back, and in a pure race the pip count with an allowance for wasted pips.
 *
 * The score is for `side`, who has just moved, with the opponent about to roll; higher is
 * better, in roughly the units of a win (one is about a game).
 */

/** What each point is worth to own, by our numbering: the 5 and 4 points first, then 6, 7, 3. */
const POINT_VALUE = [
  0, 0.05, 0.13, 0.2, 0.3, 0.33, 0.25, 0.22, 0.1, 0.07, 0.05, 0.04, 0.03, 0.03, 0.02, 0.02, 0.02,
  0.03, 0.06, 0.07, 0.09, 0.1, 0.08, 0.06, 0.05,
];

export function strategistScore(position: Position, side: Side): number {
  if (position.sides[side][OFF] === 15) return 3;
  if (isRace(position)) return raceScore(position, side);
  return contactScore(position, side);
}

/** A race: pips, the roll in hand for the opponent, and wasted pips in a crowded home. */
function raceScore(position: Position, side: Side): number {
  const mine = position.sides[side];
  const theirs = position.sides[other(side)];
  const myCount = pipCount(mine) + wastage(mine);
  // The opponent rolls next: worth about four pips, plus their own waste.
  const theirCount = pipCount(theirs) + wastage(theirs) - 4;
  const spread = Math.max(6, 0.11 * Math.max(myCount, theirCount));
  const winning = 1 / (1 + Math.exp(-(theirCount - myCount) / (spread / 1.7)));
  return 2 * winning - 1 + 0.01 * mine[OFF]!;
}

/** Pips lost to stacks deep in the home board and gaps: a rough bear-off inefficiency. */
function wastage(points: Uint8Array): number {
  let waste = 0;
  for (let point = 1; point <= 6; point++) {
    const men = points[point]!;
    if (men > 2) waste += (men - 2) * (7 - point) * 0.35;
  }
  for (let point = 1; point <= 6; point++) if (points[point] === 0) waste += 0.6;
  return waste;
}

function contactScore(position: Position, side: Side): number {
  const mine = position.sides[side];
  const theirs = position.sides[other(side)];
  let score = (pipCount(theirs) - pipCount(mine)) * 0.012;

  // Their checkers behind ours: how dangerous our blots and how valuable our points are.
  const theirLowest = theirRearmost(position, side);
  for (const point of blots(mine)) {
    if (point <= theirLowest) continue;
    const shots = shotsOn(position, side, point);
    // A hit costs the pips back to the bar and a tempo; deep blots cost the most.
    const loss = (25 - point) * 0.012 + 0.12 + (point <= 6 ? 0.08 : 0);
    score -= (shots / 36) * loss;
  }
  for (let point = 1; point <= 24; point++) {
    if (mine[point]! >= 2) score += POINT_VALUE[point]! * (point > theirLowest ? 1 : 0.4);
    if (mine[point]! > 3) score -= (mine[point]! - 3) * 0.035;
  }

  const prime = longestPrime(mine);
  if (prime.length >= 3 && prime.low > theirLowest) {
    score += [0, 0, 0, 0.08, 0.18, 0.32, 0.5][Math.min(prime.length, 6)]!;
  }

  // Men on the bar: theirs facing our home board, ours facing theirs.
  let homeMade = 0;
  for (let point = 1; point <= 6; point++) if (mine[point]! >= 2) homeMade++;
  score += theirs[BAR]! * (0.18 + homeMade * 0.06);
  let theirHomeMade = 0;
  for (let point = 1; point <= 6; point++) if (theirs[point]! >= 2) theirHomeMade++;
  score -= mine[BAR]! * (0.18 + theirHomeMade * 0.06);

  // Checkers kept back: an anchor is a safe base, a lone straggler is trouble.
  let back = 0;
  for (let point = 19; point <= 24; point++) back += mine[point]!;
  const anchored = [19, 20, 21, 22, 23, 24].some((point) => mine[point]! >= 2);
  if (back > 0) {
    score -= back * 0.025;
    if (anchored) score += 0.06;
    score += (escapeRolls(position, side) / 36) * 0.12;
  }
  return score;
}

/**
 * Their rearmost checker as our point number: they move up our numbers, so only our checkers
 * above it can still be hit or block. Their bar is our point 0.
 */
function theirRearmost(position: Position, side: Side): number {
  const theirs = position.sides[other(side)];
  if (theirs[BAR]! > 0) return 0;
  for (let point = 24; point >= 1; point--) {
    if (theirs[point]! > 0) return mirror(point);
  }
  return 25;
}
