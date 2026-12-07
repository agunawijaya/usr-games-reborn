import { describe, expect, it } from 'vitest';
import { positionFrom } from './board';
import {
  applyPlay,
  applyRoll,
  beginWithOpening,
  canDouble,
  newGame,
  offerDouble,
  passDouble,
  playsFor,
  takeDouble,
  winKind,
} from './game';
import { cubeInPlayNext, isCrawfordGame, matchWinner, newMatch, recordGame } from './match';

describe('a game', () => {
  it('starts with the opening throw and alternates turns', () => {
    let game = beginWithOpening(newGame(), 1, [6, 2]);
    expect(game.turn).toBe(1);
    expect(game.phase).toBe('move');
    game = applyPlay(game, playsFor(game)[0]!);
    expect(game.turn).toBe(0);
    expect(game.phase).toBe('roll');
  });

  it('doubles the match points on a take and hands the cube over', () => {
    let game = beginWithOpening(newGame(), 0, [3, 1]);
    game = applyPlay(game, playsFor(game)[0]!);
    expect(canDouble(game)).toBe(true);
    game = takeDouble(offerDouble(game));
    expect(game.cube).toEqual({ value: 2, owner: 0 });
    expect(canDouble(game)).toBe(false);
    game = applyPlay(applyRoll(game, [4, 2]), playsFor(applyRoll(game, [4, 2]))[0]!);
    expect(canDouble(game)).toBe(true);
  });

  it('ends at the current value when an offer is passed', () => {
    let game = beginWithOpening(newGame(), 0, [3, 1]);
    game = applyPlay(game, playsFor(game)[0]!);
    game = passDouble(offerDouble(game));
    expect(game.result).toEqual({ winner: 1, kind: 'passed', points: 1 });
  });

  it('keeps the cube still when it is switched off', () => {
    let game = beginWithOpening(newGame({ cubeInPlay: false }), 0, [3, 1]);
    game = applyPlay(game, playsFor(game)[0]!);
    expect(canDouble(game)).toBe(false);
  });

  it('scores single, gammon and backgammon wins', () => {
    expect(winKind(positionFrom({}, { 6: 15 }), 0)).toBe('gammon');
    expect(winKind(positionFrom({}, { 6: 14 }), 0)).toBe('single');
    expect(winKind(positionFrom({}, { 6: 13, 24: 2 }), 0)).toBe('backgammon');
    expect(winKind(positionFrom({}, { 6: 14, 25: 1 }), 0)).toBe('backgammon');
  });

  it('ends when the last checker comes off', () => {
    const position = positionFrom({ 1: 1 }, { 6: 15 });
    let game = newGame({ position, turn: 0 });
    game = applyRoll(game, [2, 1]);
    game = applyPlay(game, playsFor(game)[0]!);
    expect(game.phase).toBe('over');
    expect(game.result).toEqual({ winner: 0, kind: 'gammon', points: 2 });
  });
});

describe('a match', () => {
  it('plays the Crawford game without the cube, then brings it back', () => {
    let match = newMatch(5, true);
    match = recordGame(match, { winner: 0, kind: 'gammon', points: 4 });
    expect(isCrawfordGame(match)).toBe(true);
    expect(cubeInPlayNext(match)).toBe(false);
    match = recordGame(match, { winner: 1, kind: 'single', points: 1 });
    expect(isCrawfordGame(match)).toBe(false);
    expect(cubeInPlayNext(match)).toBe(true);
    match = recordGame(match, { winner: 0, kind: 'single', points: 1 });
    expect(matchWinner(match)).toBe(0);
  });

  it('never uses the cube in a one-point match', () => {
    expect(cubeInPlayNext(newMatch(1, true))).toBe(false);
  });
});
