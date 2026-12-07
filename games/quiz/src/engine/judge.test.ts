import { describe, expect, it } from 'vitest';
import type { Direction, QuestionItem } from './directions.ts';
import { judge } from './judge.ts';
import { findDirection, tinySubject } from './testing/fixtures.ts';

const subject = tinySubject();
const forward = findDirection(subject, 'Country', 'Capital');
const reverse = findDirection(subject, 'Capital', 'Country');

function itemFor(direction: Direction, prompt: string): QuestionItem {
  return direction.items.find((item) => item.prompt.shown === prompt)!;
}

describe('judge', () => {
  it('reveals on empty input', () => {
    expect(judge('  ', itemFor(forward, 'Austria'), forward)).toEqual({
      kind: 'reveal',
      shown: 'Vienna',
    });
  });

  it('accepts what the original matcher accepts, as exact', () => {
    const item = itemFor(forward, 'Austria');
    expect(judge('vienna', item, forward)).toEqual({ kind: 'right', exact: true, shown: 'Vienna' });
    expect(judge(' WIEN ', item, forward)).toEqual({ kind: 'right', exact: true, shown: 'Vienna' });
  });

  it('accepts accents and punctuation as not exact', () => {
    expect(judge('Brüssels', itemFor(forward, 'Belgium'), forward)).toEqual({
      kind: 'right',
      exact: false,
      shown: 'Brussels',
    });
  });

  it('says when it is a right answer to another question', () => {
    expect(judge('Tallinn', itemFor(forward, 'Austria'), forward)).toEqual({
      kind: 'wrong',
      otherAnswer: 'Tallinn',
    });
  });

  it('forgives one typo in a long answer and says what was meant', () => {
    expect(judge('Copenhagn', itemFor(forward, 'Denmark'), forward)).toEqual({
      kind: 'forgiven',
      meant: 'Copenhagen',
      shown: 'Copenhagen',
    });
    expect(judge('Veinna', itemFor(forward, 'Austria'), forward).kind).toBe('forgiven');
  });

  it('forgives nothing in short answers or when the slip is bigger', () => {
    expect(judge('Aipa', itemFor(forward, 'Samoa'), forward).kind).toBe('wrong');
    expect(judge('Copnhgn', itemFor(forward, 'Denmark'), forward).kind).toBe('wrong');
  });

  it('does not take Niger for a typo of Nigeria', () => {
    const abuja = itemFor(reverse, 'Abuja');
    expect(judge('Niger', abuja, reverse)).toEqual({ kind: 'wrong', otherAnswer: 'Niger' });
    expect(judge('Nigria', abuja, reverse).kind).toBe('forgiven');
  });

  it('refuses a typo that is as close to another answer', () => {
    const apia = itemFor(reverse, 'Apia');
    expect(judge('Samoz', apia, reverse).kind).toBe('wrong');
    expect(judge('Samoaa', apia, reverse).kind).toBe('forgiven');
  });
});
