import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import {
  canHold,
  dailyDice,
  dailyRolls,
  hold,
  roll,
  seededDice,
  startGame,
  DAILY_SEQUENCE_LENGTH,
} from './game';
import { createComputerPlayer, viewFor } from './players';
import { playGame } from './simulate';

describe('a Standard game', () => {
  it('adds rolls to the turn total and banks them on hold', () => {
    let state = startGame({ variant: 'standard', target: 100, playerCount: 2 });
    const rolled = roll(state, [4]);
    expect(rolled.events).toEqual([
      { type: 'rolled', player: 0, dice: [4], points: 4, turnTotal: 4 },
    ]);
    state = roll(rolled.state, [6]).state;
    expect(state.turnTotal).toBe(10);
    const held = hold(state);
    expect(held.events).toEqual([
      { type: 'held', player: 0, banked: 10, score: 10, nextPlayer: 1 },
    ]);
    expect(held.state.scores).toEqual([10, 0]);
    expect(held.state.currentPlayer).toBe(1);
    expect(held.state.turnTotal).toBe(0);
    expect(held.state.turns).toEqual([
      { player: 0, rolls: [[4], [6]], result: 'held', banked: 10 },
    ]);
  });

  it('loses the turn total on a one and passes the turn', () => {
    let state = startGame({ variant: 'standard', target: 100, playerCount: 3 });
    state = roll(state, [6]).state;
    const busted = roll(state, [1]);
    expect(busted.events).toEqual([
      { type: 'busted', player: 0, dice: [1], lostTurnTotal: 6, nextPlayer: 1 },
    ]);
    expect(busted.state.scores).toEqual([0, 0, 0]);
    expect(busted.state.currentPlayer).toBe(1);
    expect(busted.state.turns[0]).toMatchObject({ result: 'busted', banked: 0, rolls: [[6], [1]] });
  });

  it('wraps from the last seat back to the first', () => {
    let state = startGame({ variant: 'standard', target: 100, playerCount: 4 });
    for (let turn = 0; turn < 4; turn++) state = roll(state, [1]).state;
    expect(state.currentPlayer).toBe(0);
  });

  it('wins only on the hold that reaches the target', () => {
    let state = startGame({ variant: 'standard', target: 50, playerCount: 2 });
    state = { ...state, scores: [40, 10] };
    state = roll(state, [6]).state;
    expect(state.winner).toBeNull();
    state = roll(state, [5]).state;
    expect(state.turnTotal).toBe(11);
    expect(state.winner).toBeNull();
    const won = hold(state);
    expect(won.events).toEqual([
      { type: 'held', player: 0, banked: 11, score: 51, nextPlayer: 1 },
      { type: 'won', player: 0, score: 51 },
    ]);
    expect(won.state.winner).toBe(0);
    expect(won.state.turns.at(-1)?.result).toBe('won');
  });

  it('stops everything once the game is won', () => {
    let state = startGame({ variant: 'standard', target: 50, playerCount: 2 });
    state = { ...state, scores: [49, 0] };
    state = hold(roll(state, [3]).state).state;
    expect(() => roll(state, [3])).toThrow('over');
    expect(() => hold(state)).toThrow('over');
    expect(canHold(state)).toBe(false);
  });

  it('will not hold before the first roll of a turn', () => {
    const state = startGame({ variant: 'standard', target: 100, playerCount: 2 });
    expect(canHold(state)).toBe(false);
    expect(() => hold(state)).toThrow('Roll at least once');
  });
});

describe('Two-dice Pig', () => {
  it('loses the turn total only on a single one', () => {
    let state = startGame({ variant: 'two-dice', target: 100, playerCount: 2 });
    state = hold(roll(state, [3, 4]).state).state;
    state = roll(state, [5, 5]).state;
    const busted = roll(state, [1, 6]);
    expect(busted.state.scores).toEqual([7, 0]);
    expect(busted.events[0]).toMatchObject({ type: 'busted', lostTurnTotal: 10 });
  });

  it('loses the turn total and the whole banked score on double ones', () => {
    let state = startGame({ variant: 'two-dice', target: 100, playerCount: 2 });
    state = hold(roll(state, [6, 6]).state).state;
    state = hold(roll(state, [2, 3]).state).state;
    state = roll(state, [4, 4]).state;
    const wiped = roll(state, [1, 1]);
    expect(wiped.events).toEqual([
      {
        type: 'lostEverything',
        player: 0,
        dice: [1, 1],
        lostTurnTotal: 8,
        lostScore: 12,
        nextPlayer: 1,
      },
    ]);
    expect(wiped.state.scores).toEqual([0, 5]);
    expect(wiped.state.turns.at(-1)?.result).toBe('lostEverything');
  });
});

describe('Big Pig', () => {
  it('adds doubled doubles, 25 for double ones, and busts on a single one', () => {
    let state = startGame({ variant: 'big-pig', target: 100, playerCount: 2 });
    state = roll(state, [6, 6]).state;
    expect(state.turnTotal).toBe(24);
    state = roll(state, [1, 1]).state;
    expect(state.turnTotal).toBe(49);
    const busted = roll(state, [1, 2]);
    expect(busted.state.scores).toEqual([0, 0]);
    expect(busted.events[0]).toMatchObject({ type: 'busted', lostTurnTotal: 49 });
  });
});

describe('Daily Dice', () => {
  it('gives the same long sequence for the same seed and another for another day', () => {
    const today = dailyRolls('2026-12-05');
    expect(today).toHaveLength(DAILY_SEQUENCE_LENGTH);
    expect(dailyRolls('2026-12-05')).toEqual(today);
    expect(dailyRolls('2026-12-06')).not.toEqual(today);
    expect(today.every((die) => die >= 1 && die <= 6)).toBe(true);
  });

  it('replays a whole game identically from the same seed', () => {
    const play = (seed: string) => {
      const rng = createRng('daily-opponent');
      const deciders = [
        createComputerPlayer('cow', rng, 0).decide,
        createComputerPlayer('fox', rng, 1).decide,
      ];
      return playGame(
        { variant: 'standard', target: 100, playerCount: 2 },
        deciders,
        dailyDice(seed),
      );
    };
    const first = play('2026-12-05');
    expect(play('2026-12-05')).toEqual(first);
    expect(play('2026-12-06').turns).not.toEqual(first.turns);
  });

  it('starts over from the first die when a game would outlast the sequence', () => {
    const source = dailyDice('wrap');
    const faces = dailyRolls('wrap');
    for (let i = 0; i < DAILY_SEQUENCE_LENGTH; i++) source.next('standard');
    expect(source.next('standard')).toEqual([faces[0]]);
    expect(source.next('two-dice')).toEqual([faces[1], faces[2]]);
  });

  it('feeds two dice at a time to the two-dice variants', () => {
    const source = dailyDice('pairs');
    const faces = dailyRolls('pairs');
    expect(source.next('big-pig')).toEqual([faces[0], faces[1]]);
    expect(source.position()).toBe(2);
  });
});

describe('seeded dice and the decision view', () => {
  it('shows a player only what is on the table', () => {
    let state = startGame({ variant: 'standard', target: 100, playerCount: 2 });
    state = roll(state, seededDice(createRng('view')).next('standard')).state;
    const view = viewFor(state);
    expect(Object.keys(view).sort()).toEqual(
      ['me', 'rollsThisTurn', 'scores', 'target', 'turnNumber', 'turnTotal', 'variant'].sort(),
    );
  });
});
