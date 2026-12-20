import { describe, expect, it } from 'vitest';
import { assertValid, positionKey } from './board';
import { dailyPuzzle, dailyShareText, judgeDaily } from './daily';
import { legalPlays } from './moves';
import { rollout } from './ai/analysis';
import { Evaluator, loadNet, type StoredNet } from './ai/net';
import stored from './ai/weights.json' with { type: 'json' };

const evaluator = new Evaluator(loadNet(stored as StoredNet));

const TODAY = 'backgammon:daily:2026-12-19';
const TOMORROW = 'backgammon:daily:2026-12-20';

const summary = (puzzle: ReturnType<typeof dailyPuzzle>) => ({
  position: positionKey(puzzle.position),
  dice: puzzle.dice,
  best: positionKey(puzzle.ranked[0]!.play.result),
});

describe('the daily position', () => {
  const today = dailyPuzzle(TODAY, evaluator);

  it('is the same puzzle for the same seed', () => {
    expect(summary(dailyPuzzle(TODAY, evaluator))).toEqual(summary(today));
  });

  it('is a different puzzle on a different day', () => {
    const tomorrow = dailyPuzzle(TOMORROW, evaluator);
    expect(positionKey(tomorrow.position)).not.toBe(positionKey(today.position));
  });

  it('has the player to move in a valid position with real choices', () => {
    assertValid(today.position);
    expect(today.dice).toHaveLength(2);
    const plays = legalPlays(today.position, 0, today.dice);
    expect(plays.length).toBeGreaterThanOrEqual(5);
    expect(today.margin).toBeGreaterThanOrEqual(0.05);
  });

  it('ranks its answer first among legal plays', () => {
    const legal = new Set(
      legalPlays(today.position, 0, today.dice).map((p) => positionKey(p.result)),
    );
    for (const entry of today.ranked) expect(legal.has(positionKey(entry.play.result))).toBe(true);
    expect(today.ranked[0]!.equity).toBeGreaterThan(today.ranked[1]!.equity);
  });

  it('is confirmed by a longer rollout on other dice', () => {
    const options = { trials: 432, horizon: 7, seed: 'daily-confirmation' };
    const best = rollout(evaluator, today.ranked[0]!.play.result, 0, options);
    const second = rollout(evaluator, today.ranked[1]!.play.result, 0, options);
    // Rollouts are noisy, so the check is that the answer is not clearly beaten.
    expect(best).toBeGreaterThanOrEqual(second - 0.02);
  });

  it('judges the answer as best and the worst-ranked play as a miss', () => {
    expect(judgeDaily(today, today.ranked[0]!.play.result)).toBe('best');
    expect(judgeDaily(today, today.ranked.at(-1)!.play.result)).toBe('miss');
  });

  it('shares a line with the number and no link', () => {
    const text = dailyShareText(42, 'best');
    expect(text).toContain('Homeward #42');
    expect(text).not.toMatch(/https?:|www\.|\.com/i);
  });
});
