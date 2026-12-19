import { describe, expect, it } from 'vitest';
import { Adventure, STORYBOOK, type RandomSource } from '../engine/index.ts';
import { reportJourney } from './report.ts';

const calm: RandomSource = { ran: (range) => range - 1 };

describe('reportJourney', () => {
  it('reports a journey given up early as a quit, with the game presenting its own results', () => {
    const game = new Adventure({ rules: STORYBOOK, random: calm });
    game.begin();
    game.input('n');
    let turn = game.input('quit');
    if (!turn.events.some((event) => event.type === 'game-over')) turn = game.input('yes');
    expect(turn.events.some((event) => event.type === 'game-over')).toBe(true);
    const { result, summary } = reportJourney(game, 'storybook', ['first-light'], turn.events);
    expect(result).toMatchObject({ outcome: 'quit', presentation: 'game', score: summary.score });
    expect(summary.packages).toEqual(['first-light']);
  });
});
