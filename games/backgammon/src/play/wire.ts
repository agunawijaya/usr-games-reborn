import type { Position } from '../engine/board';
import type { Dice, Step } from '../engine/moves';

/**
 * What crosses between the page and the Coach's worker: positions as plain arrays (typed
 * arrays survive structured cloning, but plain ones keep saves and messages alike).
 */

export interface WirePosition {
  readonly sides: readonly [readonly number[], readonly number[]];
}

export interface WireRanked {
  readonly steps: readonly Step[];
  readonly equity: number;
  readonly depth: 'quick' | 'look-ahead' | 'rollout';
}

export interface WirePuzzle {
  readonly position: WirePosition;
  readonly dice: Dice;
  readonly ranked: readonly WireRanked[];
  readonly margin: number;
}

export type ToCoach =
  | { kind: 'rank'; id: number; position: WirePosition; side: 0 | 1; dice: Dice; seed: string }
  | { kind: 'choose'; id: number; position: WirePosition; side: 0 | 1; dice: Dice }
  | { kind: 'daily'; id: number; seed: string };

export type FromCoach =
  | { kind: 'rank'; id: number; ranked: WireRanked[] }
  | { kind: 'choose'; id: number; steps: Step[] }
  | { kind: 'daily'; id: number; puzzle: WirePuzzle };

export function toWire(position: Position): WirePosition {
  return { sides: [Array.from(position.sides[0]), Array.from(position.sides[1])] };
}

export function fromWire(wire: WirePosition): Position {
  return { sides: [Uint8Array.from(wire.sides[0]), Uint8Array.from(wire.sides[1])] };
}
