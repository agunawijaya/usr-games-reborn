import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import {
  CHARACTERS,
  createComputerPlayer,
  decide,
  type Character,
  type DecisionView,
} from './players';
import { playPairing, type ContenderName, type PairingResult } from './simulate';

function viewWith(overrides: Partial<DecisionView>): DecisionView {
  return {
    variant: 'standard',
    target: 100,
    scores: [0, 0],
    me: 0,
    turnTotal: 10,
    rollsThisTurn: [[5], [5]],
    turnNumber: 0,
    ...overrides,
  };
}

describe('characters', () => {
  it('all hold when the hold wins the game', () => {
    const view = viewWith({ scores: [90, 10], turnTotal: 10 });
    for (const character of CHARACTERS) {
      expect(decide(character, view, createRng(character))).toBe('hold');
    }
  });

  it('decide the same way from the same stream and keep one mood per turn', () => {
    for (const character of CHARACTERS) {
      const first = createComputerPlayer(character, createRng('mood'), 1);
      const second = createComputerPlayer(character, createRng('mood'), 1);
      for (let turnTotal = 1; turnTotal < 60; turnTotal++) {
        const view = viewWith({ turnTotal, turnNumber: 7 });
        expect(first.decide(view)).toBe(second.decide(view));
      }
    }
  });

  it('keep their temperaments apart at a turn total of 25 from 0-0', () => {
    const view = viewWith({ turnTotal: 25 });
    const holdsOutOf = (character: Character) => {
      let holds = 0;
      for (let turn = 0; turn < 200; turn++) {
        const choice = decide(character, { ...view, turnNumber: turn }, createRng(`t${turn}`));
        if (choice === 'hold') holds++;
      }
      return holds;
    };
    expect(holdsOutOf('hen')).toBe(200);
    expect(holdsOutOf('cow')).toBe(200);
    expect(holdsOutOf('goat')).toBe(0);
  });

  it('make the hen hold earlier when she is near the target', () => {
    const holdsAt = (scores: number[]): number => {
      let holds = 0;
      for (let turn = 0; turn < 200; turn++) {
        const view = viewWith({ turnTotal: 11, scores, turnNumber: turn });
        if (decide('hen', view, createRng(`hen${turn}`)) === 'hold') holds++;
      }
      return holds;
    };
    expect(holdsAt([0, 0])).toBe(0);
    expect(holdsAt([90, 40])).toBeGreaterThan(100);
  });

  it('make the fox race when the rival is close to winning', () => {
    const view = viewWith({ scores: [20, 95], turnTotal: 30 });
    let holds = 0;
    for (let turn = 0; turn < 200; turn++) {
      if (decide('fox', { ...view, turnNumber: turn }, createRng(`fox${turn}`)) === 'hold') holds++;
    }
    expect(holds).toBeLessThan(60);
  });
});

describe('the ladder (Standard 100, 700 games per pairing; 2,000-game figures in the report)', () => {
  const games = 700;
  const names: ContenderName[] = ['optimal', ...CHARACTERS];
  const results = new Map<string, PairingResult>();
  for (let a = 0; a < names.length; a++) {
    for (let b = a + 1; b < names.length; b++) {
      results.set(
        `${names[a]}:${names[b]}`,
        playPairing(names[a]!, names[b]!, games, 'standard', 100),
      );
    }
  }

  const winRate = (row: ContenderName, column: ContenderName): number => {
    const direct = results.get(`${row}:${column}`);
    if (direct) return direct.winsFirst / games;
    return results.get(`${column}:${row}`)!.winsSecond / games;
  };
  const mistakeRate = (name: ContenderName): number => {
    let decisions = 0;
    let mistakes = 0;
    for (const [key, result] of results) {
      const [first, second] = key.split(':');
      if (first === name) {
        decisions += result.decisions[0];
        mistakes += result.mistakes[0];
      } else if (second === name) {
        decisions += result.decisions[1];
        mistakes += result.mistakes[1];
      }
    }
    return mistakes / decisions;
  };
  const averageAgainstCharacters = (name: Character): number => {
    const others = CHARACTERS.filter((other) => other !== name);
    return others.reduce((sum, other) => sum + winRate(name, other), 0) / others.length;
  };

  it('keeps each character mistake rate near its measured value and above zero', () => {
    expect(mistakeRate('optimal')).toBe(0);
    expect(mistakeRate('hen')).toBeGreaterThan(0.15);
    expect(mistakeRate('hen')).toBeLessThan(0.23);
    expect(mistakeRate('goat')).toBeGreaterThan(0.13);
    expect(mistakeRate('goat')).toBeLessThan(0.21);
    expect(mistakeRate('cow')).toBeGreaterThan(0.06);
    expect(mistakeRate('cow')).toBeLessThan(0.11);
    expect(mistakeRate('fox')).toBeGreaterThan(0.02);
    expect(mistakeRate('fox')).toBeLessThan(0.06);
  });

  it('puts the fox first, then the cow, with the hen and the goat behind', () => {
    const fox = averageAgainstCharacters('fox');
    const cow = averageAgainstCharacters('cow');
    expect(fox).toBeGreaterThan(cow);
    expect(cow).toBeGreaterThan(averageAgainstCharacters('hen') + 0.04);
    expect(cow).toBeGreaterThan(averageAgainstCharacters('goat') + 0.04);
  });

  it('lets the perfect player win most games against everyone, though never all of them', () => {
    expect(winRate('optimal', 'hen')).toBeGreaterThan(0.55);
    expect(winRate('optimal', 'goat')).toBeGreaterThan(0.52);
    expect(winRate('optimal', 'cow')).toBeGreaterThan(0.5);
    expect(winRate('optimal', 'fox')).toBeGreaterThan(0.46);
    for (const character of CHARACTERS) expect(winRate('optimal', character)).toBeLessThan(0.68);
  });

  it('lets the cow beat the hen and the goat beat the hen only narrowly', () => {
    expect(winRate('cow', 'hen')).toBeGreaterThan(0.55);
    expect(winRate('goat', 'hen')).toBeGreaterThan(0.44);
    expect(winRate('goat', 'hen')).toBeLessThan(0.6);
  });
});
