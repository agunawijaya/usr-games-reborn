import type { GameResult } from '@usr-games/kit';
import type { Adventure, GameEvent } from '../engine/index.ts';
import { buildResults, type PlayMode, type ResultsSummary } from '../meta/results.ts';

/** What the Hall is told about a finished journey, and what the results card shows of it. */
export interface JourneyReport {
  readonly summary: ResultsSummary;
  readonly result: GameResult;
}

/**
 * A journey that ends after the cave closed counts as a win; one that ends in a death with no
 * lives left is a loss; giving up before that is a quit. The game draws its own results card.
 */
export function reportJourney(
  engine: Adventure,
  mode: PlayMode,
  packagesEarned: readonly string[],
  lastTurn: readonly GameEvent[],
): JourneyReport {
  const summary = buildResults(engine, mode, packagesEarned);
  const closed = engine.view().closing === 'closed' || engine.blastBonus > 0;
  const died = lastTurn.some((event) => event.type === 'died');
  return {
    summary,
    result: {
      outcome: closed ? 'win' : died ? 'loss' : 'quit',
      score: summary.score,
      stats: {
        treasuresHome: summary.treasuresHome.length,
        deaths: summary.deaths,
        turns: summary.turns,
        hintsUsed: summary.hintsUsed,
      },
      xpEvents: [...summary.xpEvents],
      presentation: 'game',
    },
  };
}
