import { BAR, other, pipCount, type Position, type Side } from './board';
import { type Snapshot, shotsOn, snapshot } from './ai/features';
import type { Step } from './moves';
import { formatCompact } from './notation';

/**
 * The Coach's one-line notes, in plain words, built from the ideas the 1980 program weighed:
 * the chance of being hit, open men, protected points, the farthest man back and the chance to
 * free men. Every number in a note is counted, never guessed: "hit 11 times out of 36" means 11
 * of the 36 ways the dice can fall.
 */

export interface Fact {
  readonly text: string;
  readonly tone: 'good' | 'risky' | 'plain';
}

export interface Note {
  readonly lead: string;
  readonly detail: string;
  readonly facts: readonly Fact[];
}

/** Move text with non-breaking hyphens, so `24-21-15` never splits across lines. */
export function unbroken(text: string): string {
  return text.replace(/-/g, '‑');
}

/** What players call a point, from the mover's own seat. */
export function pointName(point: number): string {
  if (point === 7) return 'bar point';
  if (point === 18) return "rival's bar point";
  // A non-breaking hyphen keeps "10-point" on one line.
  if (point >= 19) return `rival's ${25 - point}‑point`;
  return `${point}‑point`;
}

function newlyMade(before: Snapshot, after: Snapshot): number[] {
  const had = new Set(before.made);
  return after.made.filter((point) => !had.has(point));
}

/** The point a player would most like to have made, of several made at once. */
function bestMade(points: readonly number[]): number {
  const order = [5, 4, 7, 6, 3, 8, 2, 9, 1];
  for (const point of order) if (points.includes(point)) return point;
  return points[0]!;
}

/** A note on a play just made by `side`, with the other side about to roll. */
export function noteOnPlay(
  before: Position,
  after: Position,
  side: Side,
  steps: readonly Step[],
): Note {
  const was = snapshot(before, side);
  const now = snapshot(after, side);
  const hits = steps.filter((step) => step.hit).length;
  const made = newlyMade(was, now);
  const borne = now.off[0] - was.off[0];
  const entered = steps.filter((step) => step.from === BAR).length;

  let lead: string;
  if (steps.length === 0) lead = 'No move this time: the dice had nothing to offer.';
  else if (hits >= 2) lead = `Hits twice: two of the rival's checkers go to the bar.`;
  else if (hits === 1 && made.length > 0)
    lead = `Hits and makes your ${pointName(bestMade(made))} in one go.`;
  else if (hits === 1) lead = `Hits: a rival checker goes back to the bar.`;
  else if (borne > 0 && now.off[0] === 15) lead = 'All fifteen home and off!';
  else if (borne > 0)
    lead = borne === 1 ? 'Bears one checker off.' : `Bears ${borne} checkers off.`;
  else if (now.prime.length >= 5 && now.prime.length > was.prime.length)
    lead = `Builds a wall of ${now.prime.length} points in a row.`;
  else if (made.length > 0) lead = `Makes your ${pointName(bestMade(made))}.`;
  else if (entered > 0) lead = 'Back in from the bar.';
  else if (now.back < was.back && now.back === 0) lead = 'Your last back checker gets away.';
  else if (now.back < was.back) lead = 'Frees a back checker.';
  else if (now.race) lead = 'A clean race now: every pip counts.';
  else lead = 'A quiet building move.';

  return { lead, detail: riskSentence(after, side, now), facts: factsFor(now, was) };
}

/** What the position risks now: the blot most likely to be hit, or that nothing can be. */
function riskSentence(position: Position, side: Side, now: Snapshot): string {
  if (now.race) {
    const lead = now.pips[1] - now.pips[0];
    if (lead > 0) return `You lead the race by ${lead} pips.`;
    if (lead < 0) return `You trail the race by ${-lead} pips.`;
    return 'The race is dead level.';
  }
  if (now.blots.length === 0 || now.shots === 0) return 'Leaves nothing for the rival to hit.';
  let worst = now.blots[0]!;
  let worstShots = -1;
  for (const point of now.blots) {
    const shots = shotsOn(position, side, point);
    if (shots > worstShots) {
      worst = point;
      worstShots = shots;
    }
  }
  if (now.blots.length === 1) {
    return `Leaves a blot on your ${pointName(worst)} that is hit ${worstShots} times out of 36.`;
  }
  return `Leaves ${now.blots.length} blots; ${now.shots} of the 36 rolls hit at least one.`;
}

function factsFor(now: Snapshot, was: Snapshot): Fact[] {
  const facts: Fact[] = [];
  if (!now.race)
    facts.push({
      text: `Hit chance ${now.shots}/36`,
      tone: now.shots === 0 ? 'good' : now.shots > 11 ? 'risky' : 'plain',
    });
  facts.push({
    text: `Pips ${now.pips[0]} v ${now.pips[1]}`,
    tone: now.pips[0] <= now.pips[1] ? 'good' : 'plain',
  });
  if (now.homeMade > was.homeMade)
    facts.push({ text: `Home board ${now.homeMade} of 6`, tone: 'good' });
  if (now.back > 0 && !now.race)
    facts.push({ text: `Escape ${now.escape}/36`, tone: now.escape >= 20 ? 'good' : 'plain' });
  if (now.off[0] > 0) facts.push({ text: `Off ${now.off[0]} of 15`, tone: 'good' });
  return facts.slice(0, 4);
}

/** The Coach on a play the rival just made, seen from your seat. */
export function noteOnRivalPlay(
  before: Position,
  after: Position,
  rival: Side,
  steps: readonly Step[],
  name: string,
): Note {
  const you = other(rival);
  const hits = steps.filter((step) => step.hit).length;
  const written = steps.length > 0 ? unbroken(formatCompact(steps)) : 'no move';
  const theirs = snapshot(after, rival);
  const yours = snapshot(after, you);
  let lead: string;
  if (hits > 0) lead = `${name} plays ${written} and hits you.`;
  else lead = `${name} plays ${written}.`;
  let detail: string;
  if (theirs.race) {
    detail = `The race: you ${pipCount(after.sides[you])}, ${name} ${pipCount(after.sides[rival])} pips.`;
  } else if (theirs.blots.length > 0 && theirs.shots > 0) {
    // Their blots, named from your seat: their point p is your 25 − p. A blot this play left
    // matters more than an old one, so those come first.
    const landed = theirs.blots.filter((point) => steps.some((s) => s.to === point));
    const pool = landed.length > 0 ? landed : theirs.blots;
    const blot = pool.reduce((worst, point) =>
      shotsOn(after, rival, point) > shotsOn(after, rival, worst) ? point : worst,
    );
    detail = `It leaves a blot on your ${pointName(25 - blot)}: ${shotsOn(after, rival, blot)} of the 36 rolls hit it.`;
  } else {
    detail = 'It leaves you nothing to hit.';
  }
  return {
    lead,
    detail,
    facts: [
      {
        text: `Pips ${yours.pips[0]} v ${yours.pips[1]}`,
        tone: yours.pips[0] <= yours.pips[1] ? 'good' : 'plain',
      },
      ...(yours.onBar[0] > 0
        ? [{ text: `On the bar ${yours.onBar[0]}`, tone: 'risky' as const }]
        : []),
      ...(theirs.off[0] > 0
        ? [{ text: `${name} off ${theirs.off[0]}`, tone: 'plain' as const }]
        : []),
    ],
  };
}
