import { describe, expect, it } from 'vitest';
import { Adventure, CLASSIC, STORYBOOK } from '../engine/index.ts';
import type { RandomSource } from '../engine/index.ts';
import { NUGGET } from '../engine/constants.ts';
import {
  buildResults,
  rankFor,
  scoreXpEvent,
  treasureHomeXpEvent,
  xpEventsFor,
} from './results.ts';

const calm: RandomSource = { ran: (range) => range - 1 };

function newGame(rules = CLASSIC): Adventure {
  const game = new Adventure({ rules, random: calm });
  game.begin();
  game.input('n');
  return game;
}

describe('rankFor', () => {
  it('uses the original class limits', () => {
    expect(rankFor(0).number).toBe(1);
    expect(rankFor(35).number).toBe(1);
    expect(rankFor(36).number).toBe(2);
    expect(rankFor(36).title).toBe('Your score qualifies you as a Novice class Adventurer.');
    expect(rankFor(36).pointsToNext).toBe(65);
    expect(rankFor(350).number).toBe(9);
    expect(rankFor(350).pointsToNext).toBeNull();
  });
});

describe('xp', () => {
  it('is 18 points per XP, at most 20, and one per treasure, at most 10', () => {
    expect(scoreXpEvent(17).xp).toBe(0);
    expect(scoreXpEvent(350).xp).toBe(19);
    expect(scoreXpEvent(9999).xp).toBe(20);
    expect(treasureHomeXpEvent(4).xp).toBe(4);
    expect(treasureHomeXpEvent(15).xp).toBe(10);
    expect(xpEventsFor(0, 0)).toEqual([]);
  });
});

describe('buildResults', () => {
  it('reports a fresh Classic game', () => {
    const summary = buildResults(newGame(), 'classic', []);
    expect(summary.maxScore).toBe(350);
    expect(summary.treasuresHome).toEqual([]);
    expect(summary.treasureTotal).toBe(15);
    expect(summary.deaths).toBe(0);
    expect(summary.hintsUsed).toBe(0);
    expect(summary.lampTurnsLeft).toBe(330);
    expect(summary.mode).toBe('classic');
    expect(summary.rank.number).toBe(rankFor(summary.score).number);
  });

  it('lists the treasures at home by id and short name, and passes packages through', () => {
    const game = newGame(STORYBOOK);
    game.arrange({ location: 3, carried: [NUGGET], states: { [NUGGET]: 0 } });
    game.input('drop gold');
    const summary = buildResults(game, 'storybook', ['home-delivery']);
    expect(summary.treasuresHome).toEqual([{ id: NUGGET, name: 'Large gold nugget' }]);
    expect(summary.packages).toEqual(['home-delivery']);
    expect(summary.turns).toBe(game.turnCount);
    expect(summary.xp).toBe(summary.xpEvents.reduce((sum, event) => sum + event.xp, 0));
    expect(summary.xpEvents).toContainEqual({ id: 'treasures-home', xp: 1 });
  });

  it('counts hints taken in Classic', () => {
    const game = newGame();
    for (const line of ['in', 'get lamp', 'out', 's', 's', 's', 'look', 'look', 'look', 'look'])
      game.input(line);
    game.input('y');
    game.input('y');
    expect(buildResults(game, 'classic', []).hintsUsed).toBe(1);
  });
});
