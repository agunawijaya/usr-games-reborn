import { HOLD_TABLES, type HoldTableData } from '../../data/hold-tables.data';
import type { Target, Variant } from './rules';

/**
 * Optimal play for two players, read from the tables that scripts/hold-table.ts solved by value
 * iteration. With three or four players the same table is applied against the leading opponent,
 * which is an approximation: it ignores that the others also compete, but it keeps the Coach and
 * the clever fox simple and is right whenever one rival is clearly ahead.
 */
interface DecodedTable {
  target: number;
  holdFrom: Uint8Array;
  rollAgainFrom: Uint8Array;
  startWinHalfPercent: Uint8Array;
}

const decodedTables = new Map<string, DecodedTable>();

function decode(base64: string): Uint8Array {
  const binary = atob(base64);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function tableFor(variant: Variant, target: Target): DecodedTable {
  const key = `${variant}:${target}`;
  const cached = decodedTables.get(key);
  if (cached) return cached;
  const data: HoldTableData | undefined = HOLD_TABLES[key];
  if (!data) throw new RangeError(`No optimal-play table for ${key}`);
  const table: DecodedTable = {
    target: data.target,
    holdFrom: decode(data.holdFrom),
    rollAgainFrom: decode(data.rollAgainFrom),
    startWinHalfPercent: decode(data.startWinHalfPercent),
  };
  decodedTables.set(key, table);
  return table;
}

function cell(table: DecodedTable, myScore: number, opponentScore: number): number {
  const mine = Math.min(myScore, table.target - 1);
  const theirs = Math.min(opponentScore, table.target - 1);
  return mine * table.target + theirs;
}

/** The optimal choice once at least one die has been rolled: hold (true) or roll again (false). */
export function shouldHold(
  variant: Variant,
  target: Target,
  myScore: number,
  opponentScore: number,
  turnTotal: number,
): boolean {
  if (myScore + turnTotal >= target) return true;
  const table = tableFor(variant, target);
  const index = cell(table, myScore, opponentScore);
  return turnTotal >= table.holdFrom[index]! && turnTotal < table.rollAgainFrom[index]!;
}

/** Chance (0 to 1) that the player about to roll wins, with both sides playing perfectly. */
export function winChance(
  variant: Variant,
  target: Target,
  myScore: number,
  opponentScore: number,
): number {
  const table = tableFor(variant, target);
  return table.startWinHalfPercent[cell(table, myScore, opponentScore)]! / 200;
}

/** The score that matters in a game of three or four: the best of the other players. */
export function leadingOpponentScore(scores: readonly number[], me: number): number {
  return scores.reduce((best, score, seat) => (seat === me ? best : Math.max(best, score)), 0);
}
