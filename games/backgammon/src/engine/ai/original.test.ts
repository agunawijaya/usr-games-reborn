import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAR, OFF, type Position, positionKey } from '../board';
import { applySteps, legalPlays } from '../moves';
import {
  gamekeeperSteps,
  type OriginalSnapshot,
  originalChoice,
  originalWouldDouble,
  toOriginal,
} from './original';

/**
 * The port against the C program. `testing/original-capture.txt` holds decisions the 1980
 * code made in self-play (18 games), compiled from its own source with the random number generator
 * replaced by the one below (scratch harness outside the repository, see NOTES.md). Each `M`
 * line is a move: generator state, dice, the original's arrays, and its chosen moves; each `D`
 * line is a cube decision.
 */

interface Capture {
  kind: 'M' | 'D';
  state: number;
  dice: [number, number];
  cturn: 1 | -1;
  snapshot: OriginalSnapshot;
  mvlim: number;
  moves: number[];
  doubles: boolean;
  endman: number;
}

function readCaptures(): Capture[] {
  const file = new URL('../testing/original-capture.txt', import.meta.url);
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => /^[MD] /.test(line))
    .map(parseLine);
}

function parseLine(line: string): Capture {
  const [head, tail = ''] = line.split('|');
  const fields = head!.trim().split(/\s+/);
  const kind = fields[0] as 'M' | 'D';
  const numbers = fields.slice(1).map(Number);
  const state = numbers[0]!;
  const dice: [number, number] = kind === 'M' ? [numbers[1]!, numbers[2]!] : [0, 0];
  const at = kind === 'M' ? 3 : 1;
  const cturn = numbers[at] as 1 | -1;
  const snapshot: OriginalSnapshot = {
    inMen: [numbers[at + 1]!, numbers[at + 2]!],
    offMen: [numbers[at + 3]!, numbers[at + 4]!],
    board: numbers.slice(at + 5, at + 31),
  };
  const after = tail.trim().split(/\s+/).filter(Boolean).map(Number);
  return {
    kind,
    state,
    dice,
    cturn,
    snapshot,
    mvlim: after[0] ?? 0,
    moves: after.slice(1),
    doubles: kind === 'D' && numbers[at + 31] === 1,
    endman: kind === 'M' ? numbers[at + 31]! : 0,
  };
}

/** The harness's stand-in for `random()`: a 32-bit LCG, top 31 bits. */
function harnessRnum(seed: number) {
  let state = seed >>> 0;
  return (range: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 1) % range;
  };
}

/** Our position from the original's arrays (side 0 white, side 1 red). */
function fromOriginal(snapshot: OriginalSnapshot): Position {
  const white = new Uint8Array(26);
  const red = new Uint8Array(26);
  for (let point = 1; point <= 24; point++) {
    const men = snapshot.board[point]!;
    if (men < 0) white[point] = -men;
    if (men > 0) red[25 - point] = men;
  }
  white[BAR] = -snapshot.board[25]!;
  red[BAR] = snapshot.board[0]!;
  const sum = (points: Uint8Array) => points.reduce((total, men) => total + men, 0);
  white[OFF] = 15 - sum(white);
  red[OFF] = 15 - sum(red);
  return { sides: [white, red] };
}

const captures = readCaptures();
const moves = captures.filter((capture) => capture.kind === 'M');
const cubes = captures.filter((capture) => capture.kind === 'D');

describe('the 1980 player, against its own C source', () => {
  it('has a capture to compare with', () => {
    expect(moves.length).toBeGreaterThan(1000);
    expect(cubes.length).toBeGreaterThan(400);
  });

  it('reads every captured position the way the original stored it', () => {
    for (const capture of captures) {
      expect(toOriginal(fromOriginal(capture.snapshot))).toEqual(capture.snapshot);
    }
  });

  it('chooses the same move as the C program every time', () => {
    let same = 0;
    for (const capture of moves) {
      const choice = originalChoice(
        capture.snapshot,
        capture.cturn,
        capture.dice,
        harnessRnum(capture.state),
        { endman: capture.endman },
      );
      const flat = choice.starts.flatMap((start, i) => [start, choice.finishes[i]!]);
      expect(choice.starts.length).toBe(capture.mvlim);
      expect(flat).toEqual(capture.moves);
      same++;
    }
    expect(same).toBe(moves.length);
  });

  it('makes the same cube decision as the C program every time', () => {
    for (const capture of cubes) {
      expect(originalWouldDouble(capture.snapshot, capture.cturn, harnessRnum(capture.state))).toBe(
        capture.doubles,
      );
    }
  });

  it('turns each captured choice into steps our board accepts', () => {
    let outsideModernRules = 0;
    for (const capture of moves) {
      const position = fromOriginal(capture.snapshot);
      const side = capture.cturn === -1 ? 0 : 1;
      const { steps } = gamekeeperSteps(position, side, capture.dice, harnessRnum(capture.state), {
        endman: capture.endman,
      });
      expect(steps.length).toBe(capture.mvlim);
      const result = positionKey(applySteps(position, side, steps));
      const legal = legalPlays(position, side, capture.dice);
      if (!legal.some((play) => positionKey(play.result) === result)) outsideModernRules++;
    }
    // The original lets a single playable die be either one; once in these games it took the
    // smaller when the larger fitted (once in 2,926 moves over the whole 45-game capture).
    expect(outsideModernRules).toBe(1);
  });
});
