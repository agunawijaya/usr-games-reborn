import { describe, expect, it } from 'vitest';
import { positionFrom } from './board';
import {
  applyPlay,
  applyRoll,
  beginWithOpening,
  canDouble,
  CUBE_CEILING,
  type GameResult,
  type GameState,
  newGame,
  offerDouble,
  passDouble,
  playsFor,
  takeDouble,
  winKind,
} from './game';
import {
  cubeInPlayNext,
  isCrawfordGame,
  matchWinner,
  newMatch,
  pointsAway,
  recordGame,
  type MatchState,
} from './match';

const won = (winner: 0 | 1, points = 1): GameResult => ({ winner, kind: 'single', points });

/** Plays a match through a list of (winner, points) results. */
function playedMatch(
  length: number,
  cube: boolean,
  results: readonly [0 | 1, number][],
): MatchState {
  return results.reduce(
    (match, [winner, points]) => recordGame(match, won(winner, points)),
    newMatch(length, cube),
  );
}

/** A game with one side on its last checkers, ready to be finished in the 'move' phase. */
function lastRoll(
  loserPoints: Record<number, number>,
  cube = { value: 1, owner: null as 0 | 1 | null },
) {
  const game = newGame({ position: positionFrom({ 1: 1 }, loserPoints), turn: 0 });
  return applyRoll({ ...game, cube }, [1, 2]);
}

describe('scoring a game', () => {
  it('scores 1 for a single win, 2 for a gammon and 3 for a backgammon', () => {
    const single = applyPlay(lastRoll({ 13: 14 }), playsFor(lastRoll({ 13: 14 }))[0]!);
    // 14 on the 13-point and one borne off: a single win.
    expect(single.result).toMatchObject({ winner: 0, kind: 'single', points: 1 });

    const gammon = applyPlay(lastRoll({ 13: 15 }), playsFor(lastRoll({ 13: 15 }))[0]!);
    expect(gammon.result).toMatchObject({ kind: 'gammon', points: 2 });

    // A rival checker on the winner's 6-point (its own 19) turns the gammon into a backgammon.
    const backgammon = applyPlay(
      lastRoll({ 19: 1, 13: 14 }),
      playsFor(lastRoll({ 19: 1, 13: 14 }))[0]!,
    );
    expect(backgammon.result).toMatchObject({ kind: 'backgammon', points: 3 });
  });

  it('counts a checker on the bar as a backgammon', () => {
    const position = positionFrom({}, { 25: 1, 13: 14 });
    expect(winKind(position, 0)).toBe('backgammon');
  });

  it('does not count a checker just outside the winner home board as a backgammon', () => {
    // The rival's 18 is the winner's 7-point, outside the home board.
    expect(winKind(positionFrom({}, { 18: 1, 13: 14 }), 0)).toBe('gammon');
    expect(winKind(positionFrom({}, { 19: 1, 13: 14 }), 0)).toBe('backgammon');
    expect(winKind(positionFrom({}, { 24: 1, 13: 14 }), 0)).toBe('backgammon');
  });

  it('multiplies by the cube value', () => {
    const cube = { value: 4, owner: 1 as const };
    const gammon = applyPlay(lastRoll({ 13: 15 }, cube), playsFor(lastRoll({ 13: 15 }, cube))[0]!);
    expect(gammon.result).toMatchObject({ kind: 'gammon', points: 8 });
    const backgammon = applyPlay(
      lastRoll({ 25: 1, 13: 14 }, cube),
      playsFor(lastRoll({ 25: 1, 13: 14 }, cube))[0]!,
    );
    expect(backgammon.result).toMatchObject({ kind: 'backgammon', points: 12 });
  });
});

describe('recording games in a match', () => {
  it('adds points to the winner and lists the games', () => {
    const match = playedMatch(7, true, [
      [0, 2],
      [1, 1],
      [0, 3],
    ]);
    expect(match.score).toEqual([5, 1]);
    expect(match.games).toHaveLength(3);
  });

  it('does not change the match it is given', () => {
    const before = newMatch(5, true);
    recordGame(before, won(0, 2));
    expect(before.score).toEqual([0, 0]);
    expect(before.games).toHaveLength(0);
  });

  it('names the winner at the target, and not before', () => {
    expect(matchWinner(playedMatch(3, true, [[0, 2]]))).toBeNull();
    expect(
      matchWinner(
        playedMatch(3, true, [
          [0, 2],
          [0, 1],
        ]),
      ),
    ).toBe(0);
    expect(matchWinner(playedMatch(3, true, [[1, 3]]))).toBe(1);
  });

  it('counts points away and never goes below zero', () => {
    expect(pointsAway(newMatch(5, true))).toEqual([5, 5]);
    expect(
      pointsAway(
        playedMatch(5, true, [
          [0, 2],
          [1, 1],
        ]),
      ),
    ).toEqual([3, 4]);
    expect(
      pointsAway(
        playedMatch(3, true, [
          [0, 3],
          [0, 3],
        ]),
      ),
    ).toEqual([0, 3]);
  });
});

describe('the Crawford game', () => {
  it('is the game right after a side first reaches one point short, and has no cube', () => {
    let match = newMatch(5, true);
    expect(cubeInPlayNext(match)).toBe(true);
    match = recordGame(match, won(0, 2));
    match = recordGame(match, won(0, 2));
    expect(match.score).toEqual([4, 0]);
    expect(isCrawfordGame(match)).toBe(true);
    expect(cubeInPlayNext(match)).toBe(false);
  });

  it('brings the cube back for the game after it', () => {
    let match = playedMatch(5, true, [[0, 4]]);
    expect(cubeInPlayNext(match)).toBe(false);
    match = recordGame(match, won(1, 1));
    expect(match.crawfordPlayed).toBe(true);
    expect(isCrawfordGame(match)).toBe(false);
    expect(cubeInPlayNext(match)).toBe(true);
  });

  it('is triggered by either side', () => {
    expect(cubeInPlayNext(playedMatch(7, true, [[1, 6]]))).toBe(false);
  });

  it('does not come back when the trailing side later reaches match point too', () => {
    // 4-0, Crawford game won by the trailer, then the trailer climbs to 4-4.
    const match = playedMatch(5, true, [
      [0, 4],
      [1, 1],
      [1, 1],
      [1, 1],
      [1, 1],
    ]);
    expect(match.score).toEqual([4, 4]);
    expect(isCrawfordGame(match)).toBe(false);
    expect(cubeInPlayNext(match)).toBe(true);
  });

  it('does not re-trigger when both sides sit on match point', () => {
    // 1-4: the Crawford game is next. The trailer wins it to reach 3-4, then 4-4.
    const level = playedMatch(5, true, [
      [1, 4],
      [0, 2],
      [0, 1],
    ]);
    expect(level.score).toEqual([3, 4]);
    expect(level.crawfordPlayed).toBe(true);
    const bothAtMatchPoint = recordGame(level, won(0, 1));
    expect(bothAtMatchPoint.score).toEqual([4, 4]);
    expect(isCrawfordGame(bothAtMatchPoint)).toBe(false);
    expect(cubeInPlayNext(bothAtMatchPoint)).toBe(true);
  });

  it('waits until a side is one point short, however the score got there', () => {
    const match = playedMatch(5, true, [
      [0, 3],
      [1, 3],
    ]);
    expect(match.score).toEqual([3, 3]);
    expect(cubeInPlayNext(match)).toBe(true);
    const next = recordGame(match, won(0, 1));
    expect(isCrawfordGame(next)).toBe(true);
    expect(next.crawfordPlayed).toBe(false);
  });

  it('never happens in a 1-point match', () => {
    const match = newMatch(1, true);
    expect(isCrawfordGame(match)).toBe(false);
    expect(cubeInPlayNext(match)).toBe(false);
  });

  it('is not a thing when the cube is switched off: the cube stays out all match', () => {
    let match = newMatch(5, false);
    expect(cubeInPlayNext(match)).toBe(false);
    match = recordGame(match, won(0, 4));
    expect(cubeInPlayNext(match)).toBe(false);
    match = recordGame(match, won(1, 1));
    expect(cubeInPlayNext(match)).toBe(false);
  });
});

describe('the cube', () => {
  /** Side 0 to roll with the cube in the middle, a couple of quiet turns in. */
  const onRoll = (): GameState => {
    let state = beginWithOpening(newGame(), 0, [3, 1]);
    state = applyPlay(state, playsFor(state)[0]!);
    state = applyRoll(state, [2, 1]);
    return applyPlay(state, playsFor(state)[0]!);
  };
  /** After a take, side 1 holds the cube and side 0 is to roll again. */
  const sideOneOwns = (): GameState => {
    const taken = takeDouble(offerDouble(onRoll()));
    return applyPlay(applyRoll(taken, [2, 1]), playsFor(applyRoll(taken, [2, 1]))[0]!);
  };

  it('can only be offered in the roll phase', () => {
    const fresh = newGame();
    expect(fresh.phase).toBe('opening');
    expect(canDouble(fresh)).toBe(false);
    const moving = beginWithOpening(newGame(), 0, [3, 1]);
    expect(canDouble(moving)).toBe(false);
    expect(canDouble(onRoll())).toBe(true);
    expect(canDouble(offerDouble(onRoll()))).toBe(false);
    expect(() => offerDouble(moving)).toThrow();
  });

  it('can be offered from the centre by either side', () => {
    const state = onRoll();
    expect(state.cube.owner).toBeNull();
    expect(canDouble(state)).toBe(true);
    const other = applyPlay(applyRoll(state, [2, 1]), playsFor(applyRoll(state, [2, 1]))[0]!);
    expect(other.turn).toBe(1);
    expect(canDouble(other)).toBe(true);
  });

  it('cannot be offered when the cube is not in play', () => {
    const state = { ...onRoll(), cubeInPlay: false };
    expect(canDouble(state)).toBe(false);
    expect(() => offerDouble(state)).toThrow();
  });

  it('on a take, doubles the value and hands ownership to the taker', () => {
    const offered = offerDouble(onRoll());
    expect(offered.phase).toBe('offered');
    const taken = takeDouble(offered);
    expect(taken.cube).toEqual({ value: 2, owner: 1 });
    expect(taken.phase).toBe('roll');
    expect(taken.turn).toBe(0);
  });

  it('can then be offered only by its owner', () => {
    const state = sideOneOwns();
    expect(state.cube.owner).toBe(1);
    expect(state.turn).toBe(1);
    expect(canDouble(state)).toBe(true);
    // Back to side 0, who does not own it.
    const back = applyPlay(applyRoll(state, [2, 1]), playsFor(applyRoll(state, [2, 1]))[0]!);
    expect(back.turn).toBe(0);
    expect(canDouble(back)).toBe(false);
  });

  it('stops at 64', () => {
    const state: GameState = { ...onRoll(), cube: { value: CUBE_CEILING / 2, owner: null } };
    expect(canDouble(state)).toBe(true);
    const capped: GameState = { ...onRoll(), cube: { value: CUBE_CEILING, owner: 0 } };
    expect(capped.turn).toBe(0);
    expect(canDouble(capped)).toBe(false);
    const taken = takeDouble(offerDouble(state));
    expect(taken.cube.value).toBe(CUBE_CEILING);
  });

  it('ends the game on a pass, at the value before the offer, for the side that offered', () => {
    const offered = offerDouble(onRoll());
    const passed = passDouble(offered);
    expect(passed.phase).toBe('over');
    expect(passed.result).toEqual({ winner: 0, kind: 'passed', points: 1 });

    const later = offerDouble(sideOneOwns());
    const passedLater = passDouble(later);
    expect(passedLater.result).toEqual({ winner: 1, kind: 'passed', points: 2 });
  });

  it('answers only an offer', () => {
    expect(() => takeDouble(onRoll())).toThrow();
    expect(() => passDouble(onRoll())).toThrow();
  });
});
