import { describe, expect, it } from 'vitest';
import {
  canFlip,
  choose,
  currentQuestion,
  flipClassic,
  reverseOf,
  resumeClassic,
  saveClassic,
  scorePercent,
  selectNext,
  startClassic,
  submit,
  tally,
  type ClassicOptions,
  type ClassicState,
} from './classic.ts';
import { directionsFor, type Direction } from './directions.ts';
import { findDirection, tinySubject } from './testing/fixtures.ts';

function scripted(...draws: number[]): { nextUint32: () => number } {
  let at = 0;
  return {
    nextUint32: () => {
      const draw = draws[at++];
      if (draw === undefined) throw new Error('script ran out');
      return draw;
    },
  };
}

const flags = (text: string): boolean[] => [...text].map((letter) => letter === 'x');

describe('selectNext (the original selection loop)', () => {
  it('starts at a random place in the range', () => {
    const result = selectNext(
      { remaining: 5, asked: flags('.....'), answered: flags('.....'), tutorial: false },
      scripted(7),
    );
    expect(result).toEqual({ index: 2, remaining: 5 });
  });

  it('walks forward past answered items', () => {
    const result = selectNext(
      { remaining: 5, asked: flags('xxx..'), answered: flags('xxx..'), tutorial: false },
      scripted(1),
    );
    expect(result.index).toBe(3);
  });

  it('shrinks the range when the walk falls off the end', () => {
    const result = selectNext(
      { remaining: 5, asked: flags('..xxx'), answered: flags('..xxx'), tutorial: false },
      scripted(3, 4),
    );
    expect(result).toEqual({ index: 1, remaining: 3 });
  });

  it('ends when the range shrinks to nothing', () => {
    const result = selectNext(
      { remaining: 3, asked: flags('xxx'), answered: flags('xxx'), tutorial: false },
      scripted(2, 0),
    );
    expect(result).toEqual({ index: null, remaining: 0 });
  });

  it('repeats a missed question on most tutorial draws', () => {
    const state = { remaining: 3, asked: flags('.x.'), answered: flags('...'), tutorial: true };
    expect(selectNext(state, scripted(0, 50)).index).toBe(1);
    expect(selectNext(state, scripted(0, 21)).index).toBe(1);
  });

  it('brings a fresh question on a draw of 20 or less', () => {
    const state = { remaining: 3, asked: flags('.x.'), answered: flags('...'), tutorial: true };
    expect(selectNext(state, scripted(0, 20)).index).toBe(0);
  });

  it('draws again when nothing was missed yet', () => {
    const state = { remaining: 3, asked: flags('...'), answered: flags('...'), tutorial: true };
    expect(selectNext(state, scripted(0, 50, 2, 5)).index).toBe(2);
  });

  it('does not repeat an item that was answered right', () => {
    const state = { remaining: 3, asked: flags('xx.'), answered: flags('x..'), tutorial: true };
    expect(selectNext(state, scripted(0, 50)).index).toBe(1);
  });
});

describe('scorePercent', () => {
  it('floors the share of right answers and is 0 when nothing happened', () => {
    expect(scorePercent(0, 0, 0)).toBe(0);
    expect(scorePercent(2, 1, 0)).toBe(66);
    expect(scorePercent(9, 0, 1)).toBe(90);
    expect(scorePercent(5, 0, 0)).toBe(100);
  });
});

describe('a typed round', () => {
  const direction = findDirection(tinySubject(), 'Country', 'Capital');
  const typed: ClassicOptions = { mode: 'typed', length: 20, tutorial: false };

  function answerEverything(start: ClassicState): ClassicState {
    let state = start;
    for (let guard = 0; guard < 100 && currentQuestion(state); guard++) {
      state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    }
    return state;
  }

  it('asks every item once and ends with a perfect score', () => {
    const state = answerEverything(startClassic(direction, 'round', typed));
    expect(currentQuestion(state)).toBeNull();
    expect(tally(state)).toMatchObject({ rights: 9, wrongs: 0, extraGuesses: 0, percent: 100 });
  });

  it('is the same round for the same seed', () => {
    const first = currentQuestion(startClassic(direction, 'again', typed));
    expect(currentQuestion(startClassic(direction, 'again', typed))?.item.key).toBe(
      first?.item.key,
    );
  });

  it('numbers questions from one', () => {
    expect(currentQuestion(startClassic(direction, 'n', typed))?.number).toBe(1);
  });

  it('keeps the question after a wrong answer and counts an extra guess', () => {
    const start = startClassic(direction, 'wrong', typed);
    const before = currentQuestion(start)!;
    const result = submit(start, 'zzzzzz');
    expect(result.advanced).toBe(false);
    expect(result.verdict.kind).toBe('wrong');
    expect(currentQuestion(result.state)?.item.key).toBe(before.item.key);
    const done = answerEverything(result.state);
    expect(tally(done)).toMatchObject({ rights: 9, extraGuesses: 1, percent: 90 });
  });

  it('forgives a typo when the typed answer is clearly the one meant', () => {
    let state = startClassic(direction, 'typo', { ...typed, length: 20 });
    for (let guard = 0; guard < 20; guard++) {
      const item = currentQuestion(state)!.item;
      if (item.answer.shown === 'Copenhagen') {
        const result = submit(state, 'Copenhagn');
        expect(result.verdict.kind).toBe('forgiven');
        expect(tally(result.state)).toMatchObject({
          rights: tally(state).rights + 1,
          forgiven: 1,
          extraGuesses: 0,
        });
        return;
      }
      state = submit(state, item.answer.shown).state;
    }
    throw new Error('Copenhagen never came up');
  });

  it('spends a revealed question outside the tutorial', () => {
    let state = startClassic(direction, 'reveal', typed);
    const first = currentQuestion(state)!.item.key;
    const result = submit(state, '');
    state = result.state;
    expect(result).toMatchObject({ advanced: true, verdict: { kind: 'reveal' } });
    expect(tally(state)).toMatchObject({ wrongs: 1, reveals: 1, rights: 0 });
    const seen = new Set<string>([first]);
    for (let guard = 0; guard < 20 && currentQuestion(state); guard++) {
      const key = currentQuestion(state)!.item.key;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      state = submit(state, '').state;
    }
    expect(seen.size).toBe(9);
  });

  it('lets a revealed question come back in the tutorial', () => {
    const options = { ...typed, tutorial: true };
    let state = startClassic(direction, 'tutorial', options);
    const missed = currentQuestion(state)!.item.key;
    state = submit(state, '').state;
    expect(state.finished).toBe(0);
    let returned = false;
    for (let guard = 0; guard < 60 && currentQuestion(state) && !returned; guard++) {
      const question = currentQuestion(state)!;
      if (question.item.key === missed) returned = true;
      else state = submit(state, question.item.answer.shown).state;
    }
    expect(returned).toBe(true);
  });

  it('ends after the chosen length', () => {
    const state = answerEverything(startClassic(direction, 'short', { ...typed, length: 3 }));
    expect(tally(state).rights).toBe(3);
    expect(currentQuestion(state)).toBeNull();
  });

  it('does nothing when the round is over', () => {
    const over = answerEverything(startClassic(direction, 'over', { ...typed, length: 1 }));
    const result = submit(over, 'x');
    expect(result.advanced).toBe(false);
    expect(result.state).toBe(over);
  });

  it('survives a round trip through JSON', () => {
    const start = startClassic(direction, 'save', typed);
    const stepped = submit(start, currentQuestion(start)!.item.answer.shown).state;
    const restored = resumeClassic(JSON.parse(JSON.stringify(saveClassic(stepped))), direction);
    expect(currentQuestion(restored)?.item.key).toBe(currentQuestion(stepped)?.item.key);
    const next = currentQuestion(stepped)!.item.answer.shown;
    expect(currentQuestion(submit(restored, next).state)?.item.key).toBe(
      currentQuestion(submit(stepped, next).state)?.item.key,
    );
    expect(JSON.stringify(saveClassic(stepped))).not.toContain('"direction"');
  });
});

describe('a multiple-choice round', () => {
  const direction = findDirection(tinySubject(), 'Country', 'Code');
  const options: ClassicOptions = { mode: 'choice', length: 20, tutorial: false };

  it('offers four options and advances after one pick', () => {
    const state = startClassic(direction, 'choice', options);
    const question = currentQuestion(state)!;
    expect(question.options).toHaveLength(4);
    const right = question.options!.indexOf(question.item.answer.shown);
    const result = choose(state, right);
    expect(result).toMatchObject({ advanced: true, verdict: { kind: 'right', exact: true } });
    expect(tally(result.state)).toMatchObject({ rights: 1, wrongs: 0 });
    expect(currentQuestion(result.state)?.item.key).not.toBe(question.item.key);
  });

  it('counts a wrong pick as wrong and moves on', () => {
    const state = startClassic(direction, 'choice2', options);
    const question = currentQuestion(state)!;
    const wrong = question.options!.findIndex((option) => option !== question.item.answer.shown);
    const result = choose(state, wrong);
    expect(result.verdict.kind).toBe('wrong');
    expect(tally(result.state)).toMatchObject({ rights: 0, wrongs: 1, percent: 0 });
  });

  it('plays to the end', () => {
    let state = startClassic(direction, 'choice3', options);
    for (let guard = 0; guard < 20 && currentQuestion(state); guard++) {
      const question = currentQuestion(state)!;
      state = choose(state, question.options!.indexOf(question.item.answer.shown)).state;
    }
    expect(tally(state).rights).toBe(9);
  });

  it('refuses to choose in a typed round', () => {
    const typed = startClassic(findDirection(tinySubject(), 'Country', 'Capital'), 's', {
      ...options,
      mode: 'typed',
    });
    expect(() => choose(typed, 0)).toThrow();
  });
});

describe('flipping the board', () => {
  const subject = tinySubject();
  const all = directionsFor(subject);
  const forward = all.find((d) => d.ask.label === 'Country' && d.answer.label === 'Capital')!;
  const backward = reverseOf(forward, all) as Direction;
  const typed: ClassicOptions = { mode: 'typed', length: 20, tutorial: false };

  const rowOnBoard = (state: ClassicState): number => currentQuestion(state)!.item.row.index;

  it('finds the reversed direction, and nothing when the subject has none', () => {
    expect(backward.ask.label).toBe('Capital');
    expect(backward.answer.label).toBe('Country');
    expect(reverseOf(backward, all)).toBe(forward);
    expect(reverseOf(forward, [forward])).toBeUndefined();
  });

  it('only flips where the answer mode is allowed in the other direction', () => {
    const typedRound = startClassic(forward, 'f1', typed);
    expect(canFlip(typedRound, backward)).toBe(true);
    expect(canFlip(typedRound, undefined)).toBe(false);
    expect(canFlip(typedRound, { ...backward, typed: false })).toBe(false);
    const choiceRound = startClassic(forward, 'f1', { ...typed, mode: 'choice' });
    expect(canFlip(choiceRound, { ...backward, choice: false })).toBe(false);
    expect(canFlip(choiceRound, { ...backward, typed: false })).toBe(true);
  });

  it('carries the tallies and options over and switches direction', () => {
    let state = startClassic(forward, 'f2', typed);
    state = submit(state, 'nothing like it').state;
    state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    const flipped = flipClassic(state, backward);
    expect(flipped.direction).toBe(backward);
    expect(flipped).toMatchObject({
      options: state.options,
      seed: state.seed,
      finished: state.finished,
      rights: state.rights,
      wrongs: state.wrongs,
      extraGuesses: state.extraGuesses,
      forgiven: state.forgiven,
      reveals: state.reveals,
      remaining: expect.any(Number),
    });
    expect(flipped.answered).toHaveLength(backward.items.length);
  });

  it('marks finished rows answered and asked in the new direction', () => {
    let state = startClassic(forward, 'f3', typed);
    const doneRows: number[] = [];
    for (let step = 0; step < 3; step++) {
      doneRows.push(rowOnBoard(state));
      state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    }
    const flipped = flipClassic(state, backward);
    backward.items.forEach((item, at) => {
      const finished = doneRows.includes(item.row.index);
      expect(flipped.answered[at]).toBe(finished);
      if (finished) expect(flipped.asked[at]).toBe(true);
    });
    expect(flipped.answered.filter(Boolean)).toHaveLength(3);
  });

  it('puts the question back unspent and asks from a different row', () => {
    for (const seed of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']) {
      const state = startClassic(forward, seed, typed);
      const boardRow = rowOnBoard(state);
      const flipped = flipClassic(state, backward);
      expect(flipped.finished).toBe(0);
      expect(flipped.answered.some(Boolean)).toBe(false);
      expect(rowOnBoard(flipped)).not.toBe(boardRow);
      expect(currentQuestion(flipped)?.number).toBe(1);
    }
  });

  it('may ask the same row when it is the only one left', () => {
    let state = startClassic(forward, 'last', { ...typed, length: 9 });
    for (let step = 0; step < 8; step++) {
      state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    }
    const lastRow = rowOnBoard(state);
    const flipped = flipClassic(state, backward);
    expect(rowOnBoard(flipped)).toBe(lastRow);
  });

  it('is deterministic: the same state flips the same way twice', () => {
    const state = startClassic(forward, 'det', typed);
    const a = flipClassic(state, backward);
    const b = flipClassic(state, backward);
    expect(b).toEqual(a);
    expect(a.rng).not.toEqual(state.rng);
  });

  it('deals fresh options in choice mode', () => {
    const state = startClassic(forward, 'ch', { ...typed, mode: 'choice' });
    const flipped = flipClassic(state, backward);
    const question = currentQuestion(flipped)!;
    expect(question.options).toHaveLength(4);
    expect(question.options![flipped.choiceCorrect]).toBe(question.item.answer.shown);
  });

  it('flips back and forth without losing progress', () => {
    let state = startClassic(forward, 'bf', typed);
    state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    for (let turn = 0; turn < 4; turn++) {
      const before = state.finished;
      state = flipClassic(state, state.direction === forward ? backward : forward);
      expect(state.finished).toBe(before);
      expect(state.answered.filter(Boolean)).toHaveLength(2);
      expect(currentQuestion(state)).not.toBeNull();
    }
    expect(state.direction).toBe(forward);
    state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    expect(state.finished).toBe(3);
  });

  it('leaves a finished round finished', () => {
    let state = startClassic(forward, 'over', typed);
    for (let guard = 0; guard < 20 && currentQuestion(state); guard++) {
      state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    }
    const flipped = flipClassic(state, backward);
    expect(flipped.current).toBeNull();
    expect(flipped.finished).toBe(state.finished);
    expect(flipped.answered.every(Boolean)).toBe(true);
  });

  it('maps grouped rows: an item is answered when any of its rows was finished', () => {
    const bank = `@id money
@title Money
@shelf Capitals
@categories Country : Currency
@pair Country > Currency
@asof 2026-12-05
@quip One.
@quip Two.
@quip Three.

Austria : Euro   # k
Belgium : Euro   # k
Japan : Yen   # k
Peru : Sol   # k
Chile : Peso   # k
Mexico : Peso   # k
India : Rupee   # k
Egypt : Pound   # k
`;
    const money = directionsFor(tinySubject(bank));
    const countryToCurrency = money.find((d) => d.ask.label === 'Country')!;
    const currencyToCountry = reverseOf(countryToCurrency, money)!;
    expect(currencyToCountry.items.length).toBe(6);
    let state = startClassic(countryToCurrency, 'grp', typed);
    for (let guard = 0; guard < 3; guard++) {
      state = submit(state, currentQuestion(state)!.item.answer.shown).state;
    }
    const finishedCountries = new Set(
      countryToCurrency.items.filter((_, at) => state.answered[at]).map((i) => i.prompt.shown),
    );
    const flipped = flipClassic(state, currencyToCountry);
    currencyToCountry.items.forEach((item, at) => {
      const rows = item.accepted.map((cell) => cell.shown);
      const expected = rows.some((country) => finishedCountries.has(country));
      expect(flipped.answered[at]).toBe(expected);
    });
  });
});
