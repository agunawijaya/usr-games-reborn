/*
 * Party: two to four players take turns on the same shelf. Points are scores only.
 */

import { blitzStream } from './blitz.ts';
import type { Subject } from './bank.ts';
import type { DailyQuestion } from './daily.ts';

export interface PartyOptions {
  readonly players: readonly string[];
  /** Questions each player answers. */
  readonly rounds: number;
  readonly subjects: readonly Subject[];
  readonly seed: string;
}

export interface PartyQuestion {
  /** Index into `players`. */
  readonly player: number;
  readonly turn: number;
  readonly question: DailyQuestion;
}

export interface PartyAnswer {
  readonly player: number;
  readonly correct: boolean;
  readonly how: 'typed' | 'choice';
  readonly reversed: boolean;
}

export interface Standing {
  readonly player: number;
  readonly name: string;
  readonly score: number;
  readonly rights: number;
  /** 1 for the leader; equal scores share a rank. */
  readonly rank: number;
}

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;
const TYPED_POINTS = 100;
const CHOICE_POINTS = 60;
const REVERSED_BONUS = 20;

export function partyQuestions(options: PartyOptions): PartyQuestion[] {
  const count = options.players.length;
  if (count < MIN_PLAYERS || count > MAX_PLAYERS) {
    throw new RangeError(`A party has ${MIN_PLAYERS} to ${MAX_PLAYERS} players, not ${count}`);
  }
  const stream = blitzStream(options.subjects, options.seed);
  const questions: PartyQuestion[] = [];
  for (let turn = 0; turn < count * options.rounds; turn++) {
    questions.push({ player: turn % count, turn, question: stream.next().value });
  }
  return questions;
}

export function partyPoints(answer: PartyAnswer): number {
  if (!answer.correct) return 0;
  const base = answer.how === 'typed' ? TYPED_POINTS : CHOICE_POINTS;
  return base + (answer.reversed ? REVERSED_BONUS : 0);
}

/** Best score first; players with equal scores keep their seating order. */
export function partyStandings(
  players: readonly string[],
  answers: readonly PartyAnswer[],
): Standing[] {
  const unranked = players.map((name, player) => {
    const own = answers.filter((answer) => answer.player === player);
    return {
      player,
      name,
      score: own.reduce((sum, answer) => sum + partyPoints(answer), 0),
      rights: own.filter((answer) => answer.correct).length,
    };
  });
  const sorted = [...unranked].sort((a, b) => b.score - a.score);
  return sorted.map((entry) => ({
    ...entry,
    rank: sorted.findIndex((other) => other.score === entry.score) + 1,
  }));
}
