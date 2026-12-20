import { type AnalysisOptions, COACH_ANALYSIS, rankPlays } from '../engine/ai/analysis';
import { createChampion } from '../engine/ai/minds';
import { Evaluator, loadNet, type StoredNet } from '../engine/ai/net';
import stored from '../engine/ai/weights.json';
import { dailyPuzzle } from '../engine/daily';
import { legalPlays } from '../engine/moves';
import { createRng } from '@usr-games/kit';
import { type FromCoach, fromWire, type ToCoach, toWire } from './wire';

/**
 * The thinking behind the Coach, the Champion's moves and the Daily Position, the same code
 * in the worker and (for tests) in the page.
 */

const net = loadNet(stored as StoredNet);
const evaluator = new Evaluator(net);
const champion = createChampion(net);
const rng = createRng('champion');

export function answer(message: ToCoach): FromCoach {
  if (message.kind === 'rank') {
    const options: AnalysisOptions = { ...COACH_ANALYSIS, seed: message.seed };
    const ranked = rankPlays(
      evaluator,
      fromWire(message.position),
      message.side,
      message.dice,
      options,
    );
    return {
      kind: 'rank',
      id: message.id,
      ranked: ranked.map((entry) => ({
        steps: entry.play.steps,
        equity: entry.equity,
        depth: entry.depth,
      })),
    };
  }
  if (message.kind === 'choose') {
    const position = fromWire(message.position);
    const plays = legalPlays(position, message.side, message.dice);
    const play = champion.choosePlay(position, message.side, message.dice, plays, rng);
    return { kind: 'choose', id: message.id, steps: [...play.steps] };
  }
  const puzzle = dailyPuzzle(message.seed, evaluator);
  return {
    kind: 'daily',
    id: message.id,
    puzzle: {
      position: toWire(puzzle.position),
      dice: puzzle.dice,
      margin: puzzle.margin,
      ranked: puzzle.ranked.map((entry) => ({
        steps: entry.play.steps,
        equity: entry.equity,
        depth: entry.depth,
      })),
    },
  };
}
