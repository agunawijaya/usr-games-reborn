import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import {
  assertValid,
  BAR,
  isRace,
  OFF,
  pipCount,
  type Position,
  positionFrom,
  positionKey,
  startingPosition,
  type Side,
} from './board';
import { rollDice } from './dice';
import { applyStep, type Dice, legalPlays, playPips, type Step, stepFor } from './moves';

const results = (position: Position, side: Side, dice: Dice) =>
  new Set(legalPlays(position, side, dice).map((play) => positionKey(play.result)));

/** Every ordering of every die, no shortcuts: the slow reference for the real generator. */
function referencePlays(position: Position, side: Side, dice: Dice): Set<string> {
  const pool = dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [dice[0], dice[1]];
  const found = new Map<string, number[]>();
  const walk = (at: Position, left: number[], used: number[]) => {
    let moved = false;
    for (let i = 0; i < left.length; i++) {
      for (let from = BAR; from >= 1; from--) {
        const step = stepFor(at, side, from, left[i]!);
        if (!step) continue;
        moved = true;
        walk(
          applyStep(at, side, step),
          [...left.slice(0, i), ...left.slice(i + 1)],
          [...used, left[i]!],
        );
      }
    }
    if (!moved) found.set(`${used.length}|${positionKey(at)}`, used);
  };
  walk(position, pool, []);
  const most = Math.max(...[...found.values()].map((used) => used.length));
  let best = [...found.entries()].filter(([, used]) => used.length === most);
  if (most === 1 && dice[0] !== dice[1]) {
    const high = Math.max(...dice);
    const withHigh = best.filter(([, used]) => used[0] === high);
    if (withHigh.length > 0) best = withHigh;
  }
  return new Set(best.map(([key]) => key.slice(key.indexOf('|') + 1)));
}

/** Random but legal positions: a few dozen random turns from the start. */
function randomPositions(count: number, seed: string): { position: Position; side: Side }[] {
  const rng = createRng(seed);
  const out: { position: Position; side: Side }[] = [];
  while (out.length < count) {
    let position = startingPosition();
    let side: Side = 0;
    const turns = rng.int(1, 80);
    for (let turn = 0; turn < turns; turn++) {
      const plays = legalPlays(position, side, rollDice(rng));
      position = rng.pick(plays).result;
      if (position.sides[side][OFF] === 15) break;
      side = side === 0 ? 1 : 0;
    }
    if (position.sides[0][OFF]! < 15 && position.sides[1][OFF]! < 15) out.push({ position, side });
  }
  return out;
}

describe('legal moves', () => {
  it('finds the eleven ways to play an opening 6-6', () => {
    // Four sixes from the 24, 13 and 8 points: 18-12 and 7-1 are closed, so no checker moves
    // twice, and two from 24, five from 13 and three from 8 give eleven splits.
    expect(results(startingPosition(), 0, [6, 6]).size).toBe(11);
  });

  it('agrees with a brute-force search over hundreds of positions and rolls', () => {
    const rng = createRng('reference-check');
    for (const { position, side } of randomPositions(400, 'reference-positions')) {
      assertValid(position);
      const dice = rollDice(rng);
      expect(results(position, side, dice)).toEqual(referencePlays(position, side, dice));
    }
  });

  it('makes a checker on the bar come in before anything else moves', () => {
    const position = positionFrom({ 25: 1, 13: 14 }, { 6: 5, 8: 3, 13: 5, 24: 2 });
    for (const play of legalPlays(position, 0, [5, 3])) {
      expect(play.steps[0]!.from).toBe(BAR);
    }
  });

  it('gives no move at all when the home board is closed to a checker on the bar', () => {
    const closed = positionFrom({ 25: 1, 13: 14 }, { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 8: 3 });
    const plays = legalPlays(closed, 0, [6, 4]);
    expect(plays).toHaveLength(1);
    expect(plays[0]!.steps).toHaveLength(0);
  });

  it('plays the larger die when only one of the two can be used', () => {
    // One checker out on 16, the rest stuck on the 1-point: 16-10 or 16-14 are open, but the
    // 8-point both would need next is held, so only one die fits, and it must be the 6.
    const position = positionFrom({ 16: 1, 1: 14 }, { 17: 2, 13: 13 });
    const plays = legalPlays(position, 0, [6, 2]);
    expect(plays.every((play) => play.steps.length === 1 && play.steps[0]!.die === 6)).toBe(true);
  });

  it('uses both dice when that is possible, even if one order would use only one', () => {
    // From 9 a 4 lands on 5 and then a 3 on 2; the 3 first lands on a closed 6.
    const position = positionFrom({ 9: 1, 1: 14 }, { 19: 2, 13: 13 });
    const plays = legalPlays(position, 0, [4, 3]);
    expect(plays.every((play) => play.steps.length === 2)).toBe(true);
  });

  it('bears off by overshooting only from the farthest point', () => {
    const position = positionFrom({ 4: 1, 2: 2 }, { 24: 15 });
    expect(stepFor(position, 0, 2, 6)).toBeNull();
    expect(stepFor(position, 0, 4, 6)).toEqual({ from: 4, to: OFF, die: 6, hit: false });
    expect(stepFor(position, 0, 2, 2)).toEqual({ from: 2, to: OFF, die: 2, hit: false });
  });

  it('refuses to bear off while a checker is outside the home board', () => {
    const position = positionFrom({ 7: 1, 2: 2 }, { 24: 15 });
    expect(stepFor(position, 0, 2, 2)).toBeNull();
  });

  it('hits a lone checker and sends it to the bar', () => {
    const position = positionFrom({ 13: 15 }, { 17: 1, 24: 14 });
    const step = stepFor(position, 0, 13, 5)!;
    expect(step.hit).toBe(true);
    const after = applyStep(position, 0, step);
    expect(after.sides[1][BAR]).toBe(1);
    expect(after.sides[1][17]).toBe(0);
    expect(after.sides[0][8]).toBe(1);
  });

  it('counts pips and moves them', () => {
    const start = startingPosition();
    expect(pipCount(start.sides[0])).toBe(167);
    const play = legalPlays(start, 0, [6, 5]).find((candidate) =>
      candidate.steps.some((step: Step) => step.from === 24),
    )!;
    expect(playPips(play)).toBe(11);
  });

  it('knows when the armies have passed each other', () => {
    expect(isRace(startingPosition())).toBe(false);
    expect(isRace(positionFrom({ 6: 10, 3: 5 }, { 6: 10, 3: 5 }))).toBe(true);
    expect(isRace(positionFrom({ 20: 1, 6: 14 }, { 6: 15 }))).toBe(false);
  });
});
