import { BAR, mirror, OFF, other, type Position, positionKey, type Side } from './board';
import {
  applyStep,
  diceToPlay,
  type Dice,
  legalPlays,
  type Play,
  type Step,
  stepFor,
} from './moves';

/**
 * The 1980 move language, read from the mover's own seat (home is point 0, the bar is 25):
 *
 * - `13-8` moves a checker from 13 to 8; `13-9-6` chains on from where it stopped.
 * - `13/5` moves a checker from 13 by a 5; `13/34` moves two checkers from 13, by 3 and by 4;
 *   a further `/` chains on from where the last one stopped (`13/3/4`).
 * - `b` (or `bar`, or 25) is the bar, `h` (or `home`, `off`, or 0) is home.
 * - Moves are separated by commas or spaces.
 *
 * One kindness the original did not have: `13-6` may hop with both dice when only one route
 * exists, where the old program answered "Move not rolled".
 */

export type Target = { kind: 'point'; point: number } | { kind: 'die'; die: number };

/** One checker movement as written, before it is checked against the board. */
export interface WrittenMove {
  readonly from: number;
  readonly target: Target;
  /** Where the text for this move starts, for pointing at errors. */
  readonly at: number;
}

export interface NotationError {
  readonly message: string;
  readonly at: number;
}

export type ParseResult =
  | { ok: true; moves: WrittenMove[]; partial: PartialMove | null }
  | { ok: false; error: NotationError };

/** A move still being typed: a start, maybe with a dash or slash after it. */
export interface PartialMove {
  readonly from: number | null;
  readonly joiner: '-' | '/' | null;
  readonly at: number;
}

type Token =
  | { kind: 'number'; value: number; at: number; text: string }
  | { kind: 'bar'; at: number }
  | { kind: 'home'; at: number }
  | { kind: 'dash'; at: number }
  | { kind: 'slash'; at: number }
  | { kind: 'gap'; at: number };

const WORDS: readonly [string, 'bar' | 'home'][] = [
  ['bar', 'bar'],
  ['home', 'home'],
  ['off', 'home'],
  ['b', 'bar'],
  ['h', 'home'],
];

function tokenize(text: string): Token[] | NotationError {
  const tokens: Token[] = [];
  const lower = text.toLowerCase();
  let i = 0;
  while (i < lower.length) {
    const c = lower[i]!;
    if (c === ' ' || c === ',' || c === '\t' || c === ';') {
      if (tokens.at(-1)?.kind !== 'gap') tokens.push({ kind: 'gap', at: i });
      i++;
    } else if (c === '*') {
      // A hit marker from modern notation: harmless, so it is simply skipped.
      i++;
    } else if (c === '-') {
      tokens.push({ kind: 'dash', at: i++ });
    } else if (c === '/') {
      tokens.push({ kind: 'slash', at: i++ });
    } else if (c >= '0' && c <= '9') {
      const start = i;
      while (i < lower.length && lower[i]! >= '0' && lower[i]! <= '9') i++;
      const digits = text.slice(start, i);
      tokens.push({ kind: 'number', value: Number(digits), at: start, text: digits });
    } else {
      const word = WORDS.find(([spelling]) => lower.startsWith(spelling, i));
      if (!word) {
        return {
          message: `“${text[i]}” is not part of a move. Write moves like 13-8 or 13/5.`,
          at: i,
        };
      }
      tokens.push({ kind: word[1], at: i });
      i += word[0].length;
    }
  }
  return tokens;
}

function pointOf(token: Token): number | null {
  if (token.kind === 'bar') return BAR;
  if (token.kind === 'home') return OFF;
  if (token.kind === 'number') return token.value;
  return null;
}

/** Reads the text into written moves without looking at the board. */
export function parseNotation(text: string): ParseResult {
  const tokens = tokenize(text);
  if (!Array.isArray(tokens)) return { ok: false, error: tokens };
  const moves: WrittenMove[] = [];
  let i = 0;
  const fail = (message: string, at: number): ParseResult => ({
    ok: false,
    error: { message, at },
  });

  while (i < tokens.length) {
    const token = tokens[i]!;
    if (token.kind === 'gap') {
      i++;
      continue;
    }
    const from = pointOf(token);
    if (from === null || from === OFF) {
      return fail('Start each move with the point it leaves, or b for the bar.', token.at);
    }
    if (from > BAR)
      return fail(
        `There is no point ${from}: points run from 1 to 24, and 25 is the bar.`,
        token.at,
      );
    const joiner = tokens[i + 1];
    if (!joiner || joiner.kind === 'gap') {
      return { ok: true, moves, partial: { from, joiner: null, at: token.at } };
    }
    if (joiner.kind === 'dash') {
      i = readDashChain(tokens, i + 1, from, token.at, moves);
      if (i < 0) {
        const last = tokens[-i - 1];
        if (!last)
          return {
            ok: true,
            moves,
            partial: { from: lastStop(moves, from), joiner: '-', at: token.at },
          };
        return fail('After a dash comes the point the checker stops on, or h for home.', last.at);
      }
    } else if (joiner.kind === 'slash') {
      i = readSlashChain(tokens, i + 1, from, token.at, moves);
      if (i < 0) {
        const last = tokens[-i - 1];
        if (!last)
          return {
            ok: true,
            moves,
            partial: { from: lastStop(moves, from), joiner: '/', at: token.at },
          };
        return fail('After a slash come the dice you use, like 13/5 or 13/34.', last.at);
      }
    } else {
      return fail(
        'Join the two points with a dash (13-8) or give the die with a slash (13/5).',
        joiner.at,
      );
    }
  }
  return { ok: true, moves, partial: null };
}

function lastStop(moves: readonly WrittenMove[], fallback: number): number | null {
  const last = moves.at(-1);
  if (!last) return fallback;
  if (last.target.kind === 'point') return last.target.point;
  return null;
}

/**
 * Reads `-8-5…` after a start. Returns the next token index, or −(index + 1) of the token that
 * broke the chain (−(length + 1) when the text simply ends mid-move).
 */
function readDashChain(
  tokens: readonly Token[],
  start: number,
  from: number,
  at: number,
  moves: WrittenMove[],
): number {
  let i = start;
  let current = from;
  while (tokens[i]?.kind === 'dash') {
    const target = tokens[i + 1];
    if (!target) return -(tokens.length + 1);
    const point = pointOf(target);
    if (point === null || target.kind === 'bar') return -(i + 2);
    moves.push({ from: current, target: { kind: 'point', point }, at });
    current = point;
    i += 2;
  }
  return i;
}

/** Reads `/34/2…` after a start, each digit one die. Same return convention as the dash chain. */
function readSlashChain(
  tokens: readonly Token[],
  start: number,
  from: number,
  at: number,
  moves: WrittenMove[],
): number {
  let i = start;
  let current = from;
  while (tokens[i]?.kind === 'slash') {
    const dice = tokens[i + 1];
    if (!dice) return -(tokens.length + 1);
    if (dice.kind !== 'number' || /[^1-6]/.test(dice.text)) return -(i + 2);
    let stop = current;
    for (const digit of dice.text) {
      const die = Number(digit);
      moves.push({ from: current, target: { kind: 'die', die }, at });
      stop = Math.max(0, current - die);
    }
    current = stop;
    i += 2;
  }
  return i;
}

/** The outcome of checking typed moves against the board and the dice. */
export type ResolveResult =
  | { ok: true; steps: Step[]; position: Position; diceLeft: number[]; complete: boolean }
  | { ok: false; error: NotationError };

interface TurnContext {
  readonly position: Position;
  readonly side: Side;
  readonly dice: Dice;
}

/** Checks written moves one by one, in the order written, and explains the first problem. */
export function resolveMoves(turn: TurnContext, written: readonly WrittenMove[]): ResolveResult {
  let position = turn.position;
  let diceLeft = diceToPlay(turn.dice);
  const steps: Step[] = [];
  for (const move of written) {
    const outcome = resolveOne(position, turn.side, diceLeft, move);
    if (!outcome.ok) return outcome;
    for (const step of outcome.steps) {
      position = applyStep(position, turn.side, step);
      diceLeft = removeDie(diceLeft, step.die);
      steps.push(step);
    }
  }
  const usable = legalPlays(turn.position, turn.side, turn.dice)[0]?.steps.length ?? 0;
  return { ok: true, steps, position, diceLeft, complete: steps.length >= usable };
}

function removeDie(dice: readonly number[], die: number): number[] {
  const index = dice.indexOf(die);
  return index < 0 ? [...dice] : [...dice.slice(0, index), ...dice.slice(index + 1)];
}

type OneResult = { ok: true; steps: Step[] } | { ok: false; error: NotationError };

function resolveOne(
  position: Position,
  side: Side,
  diceLeft: readonly number[],
  move: WrittenMove,
): OneResult {
  const fail = (message: string): OneResult => ({ ok: false, error: { message, at: move.at } });
  const mine = position.sides[side];
  if (diceLeft.length === 0) return fail('That is more moves than your dice allow.');
  if (move.from !== BAR && mine[BAR]! > 0) {
    return fail('You have a checker on the bar: it has to come in first. Start with b.');
  }
  if (mine[move.from]! === 0) {
    return fail(
      move.from === BAR
        ? 'You have no checker on the bar.'
        : `You have no checker on point ${move.from}.`,
    );
  }
  if (move.target.kind === 'die') {
    if (!diceLeft.includes(move.target.die))
      return fail(`You have no ${move.target.die} left to use.`);
    return stepOrExplain(position, side, move.from, move.target.die, fail);
  }

  const to = move.target.point;
  if (to === move.from) return fail(`That move starts and ends on point ${to}.`);
  if (to > move.from)
    return fail(`Checkers only move towards home: ${move.from} to ${to} goes backwards.`);
  const distance = move.from - to;
  if (to === OFF) {
    const exact = diceLeft.find((die) => die === distance);
    const die = exact ?? diceLeft.filter((d) => d > distance).sort((a, b) => a - b)[0];
    if (die !== undefined) return stepOrExplain(position, side, move.from, die, fail);
  } else if (diceLeft.includes(distance)) {
    return stepOrExplain(position, side, move.from, distance, fail);
  }
  const hop = findHop(position, side, move.from, to, diceLeft);
  if (hop.kind === 'one') return { ok: true, steps: hop.steps };
  if (hop.kind === 'many') {
    return fail(`Say which way: ${hop.routes.join(' or ')}.`);
  }
  return fail(
    `You rolled ${describeDice(diceLeft)}: ${move.from} to ${to === OFF ? 'home' : to} does not fit.`,
  );
}

function stepOrExplain(
  position: Position,
  side: Side,
  from: number,
  die: number,
  fail: (message: string) => OneResult,
): OneResult {
  const step = stepFor(position, side, from, die);
  if (step) return { ok: true, steps: [step] };
  return fail(explainBlockedStep(position, side, from, die));
}

/** Why a single checker cannot move by a die, in plain words. */
export function explainBlockedStep(
  position: Position,
  side: Side,
  from: number,
  die: number,
): string {
  const mine = position.sides[side];
  const target = from - die;
  if (target >= 1) {
    const defenders = position.sides[other(side)][mirror(target)]!;
    return `Point ${target} is held by your rival (${defenders} checkers).`;
  }
  for (let point = 7; point <= BAR; point++) {
    if (mine[point]! > 0) return 'Not all your checkers are home yet, so none can bear off.';
  }
  for (let point = from + 1; point <= 6; point++) {
    if (mine[point]! > 0) {
      return `A ${die} bears off from ${from} only when nothing sits higher; you still have a checker on ${point}.`;
    }
  }
  return 'That checker cannot move.';
}

type Hop = { kind: 'none' } | { kind: 'one'; steps: Step[] } | { kind: 'many'; routes: string[] };

/** A single checker using two or more dice to reach `to`: allowed when only one route exists. */
function findHop(
  position: Position,
  side: Side,
  from: number,
  to: number,
  diceLeft: readonly number[],
): Hop {
  const routes = new Map<string, Step[]>();
  const search = (at: Position, point: number, left: readonly number[], path: Step[]) => {
    if (path.length > 0 && (point === to || (to === OFF && point === OFF))) {
      routes.set(positionKey(at), path.slice());
      return;
    }
    const tried = new Set<number>();
    for (const die of left) {
      if (tried.has(die)) continue;
      tried.add(die);
      if (to !== OFF && point - die < to) continue;
      const step = stepFor(at, side, point, die);
      if (!step) continue;
      if (step.to === OFF && to !== OFF) continue;
      path.push(step);
      search(applyStep(at, side, step), step.to, removeDie(left, die), path);
      path.pop();
    }
  };
  search(position, from, diceLeft, []);
  if (routes.size === 0) return { kind: 'none' };
  if (routes.size === 1) return { kind: 'one', steps: [...routes.values()][0]! };
  return { kind: 'many', routes: [...routes.values()].map((steps) => formatChain(steps)) };
}

function describeDice(dice: readonly number[]): string {
  if (dice.length === 1) return `a ${dice[0]}`;
  const unique = [...new Set(dice)];
  if (unique.length === 1) return `${dice.length} × ${unique[0]}`;
  return `${dice.slice(0, -1).join(', ')} and ${dice.at(-1)}`;
}

function pointLabel(point: number): string {
  if (point === BAR) return 'b';
  if (point === OFF) return 'h';
  return String(point);
}

/** One checker's run as a dash chain: `13-10-6`. */
function formatChain(steps: readonly Step[]): string {
  return [pointLabel(steps[0]!.from), ...steps.map((step) => pointLabel(step.to))].join('-');
}

/**
 * Writes a play the way the 1980 program printed the computer's moves: every die separately,
 * `13-10,10-6`, with b for the bar and h for home.
 */
export function formatClassic(steps: readonly Step[]): string {
  return steps.map((step) => `${pointLabel(step.from)}-${pointLabel(step.to)}`).join(',');
}

/** A shorter form for captions: runs of one checker joined, `13-10-6, 8-5`. */
export function formatCompact(steps: readonly Step[]): string {
  const chains: Step[][] = [];
  for (const step of steps) {
    const chain = chains.find((run) => run.at(-1)!.to === step.from && step.from !== OFF);
    if (chain) chain.push(step);
    else chains.push([step]);
  }
  return chains.map(formatChain).join(', ');
}

/** Typed moves become a play when they reach one of the legal results. */
export function matchLegalPlay(turn: TurnContext, steps: readonly Step[]): Play | null {
  const key = positionKey(stepsResult(turn, steps));
  return (
    legalPlays(turn.position, turn.side, turn.dice).find(
      (play) => positionKey(play.result) === key,
    ) ?? null
  );
}

function stepsResult(turn: TurnContext, steps: readonly Step[]): Position {
  let position = turn.position;
  for (const step of steps) position = applyStep(position, turn.side, step);
  return position;
}

/** Suggestions for the next thing to type, given what is already written. */
export function completions(turn: TurnContext, text: string): string[] {
  const parsed = parseNotation(text);
  if (!parsed.ok) return [];
  const resolved = resolveMoves(turn, parsed.moves);
  if (!resolved.ok || resolved.diceLeft.length === 0) return [];
  const written = text.replace(/[\s,]*$/, '');
  const prefix = parsed.partial ? text.slice(0, parsed.partial.at) : written ? `${written}, ` : '';
  const legalSteps = new Map<number, Step[]>();
  for (const die of new Set(resolved.diceLeft)) {
    for (let from = BAR; from >= 1; from--) {
      const step = stepFor(resolved.position, turn.side, from, die);
      if (!step) continue;
      if (!legalSteps.has(from)) legalSteps.set(from, []);
      legalSteps.get(from)!.push(step);
    }
  }
  const wanted = parsed.partial?.from ?? null;
  const suggestions: string[] = [];
  for (const [from, options] of legalSteps) {
    if (wanted !== null && from !== wanted) continue;
    for (const step of options)
      suggestions.push(`${prefix}${pointLabel(from)}-${pointLabel(step.to)}`);
  }
  return suggestions;
}
