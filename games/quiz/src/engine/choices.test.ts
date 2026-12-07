import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { parseBank } from './bank.ts';
import { makeChoices } from './choices.ts';
import { directionsFor } from './directions.ts';
import { fold } from './fold.ts';
import { findDirection, tinySubject } from './testing/fixtures.ts';

describe('makeChoices', () => {
  const direction = findDirection(tinySubject(), 'Country', 'Capital');

  it('offers four distinct options with the right one at the reported index', () => {
    for (let seed = 0; seed < 60; seed++) {
      const item = direction.items[seed % direction.items.length]!;
      const { options, correct } = makeChoices(direction, item, createRng(`c${seed}`));
      expect(options).toHaveLength(4);
      expect(options[correct]).toBe(item.answer.shown);
      expect(new Set(options.map((option) => fold('text', option))).size).toBe(4);
    }
  });

  it('is deterministic for a seed', () => {
    const item = direction.items[0]!;
    expect(makeChoices(direction, item, createRng('same'))).toEqual(
      makeChoices(direction, item, createRng('same')),
    );
  });

  it('honours another count and never runs out of distractors', () => {
    const { options } = makeChoices(direction, direction.items[0]!, createRng('n'), 6);
    expect(options).toHaveLength(6);
  });

  it('never offers another right answer to the same question', () => {
    const text = `@id t\n@title T\n@shelf Nature\n@categories Parent : Young\n@pair Parent > Young\n@quip 1\n@quip 2\n@quip 3\n${[
      'lion : cub',
      'bear : cub',
      'cat : kitten',
      'dog : puppy',
      'cow : calf',
      'hen : chick',
      'fox : kit|cub',
    ]
      .map((row) => `${row}   # k`)
      .join('\n')}\n`;
    const forward = directionsFor(parseBank(text, 't.txt').subject!).find(
      (d) => d.ask.label === 'Parent',
    )!;
    const lion = forward.items.find((item) => item.prompt.shown === 'lion')!;
    for (let seed = 0; seed < 40; seed++) {
      const { options } = makeChoices(forward, lion, createRng(`k${seed}`));
      expect(options.filter((option) => option === 'cub')).toHaveLength(1);
      expect(options).not.toContain('kit');
    }
  });

  it('prefers numbers close in value', () => {
    const rows = Array.from({ length: 30 }, (_, n) => `item${n} : ${(n + 1) * 10}   # k`).join(
      '\n',
    );
    const text = `@id t\n@title T\n@shelf Science\n@categories Name : Number\n@kind Number number\n@pair Name > Number\n@quip 1\n@quip 2\n@quip 3\n${rows}\n`;
    const numbers = directionsFor(parseBank(text, 't.txt').subject!).find(
      (d) => d.ask.label === 'Name',
    )!;
    const item = numbers.items.find((candidate) => candidate.answer.shown === '150')!;
    for (let seed = 0; seed < 30; seed++) {
      const { options } = makeChoices(numbers, item, createRng(`n${seed}`));
      for (const option of options) expect(Math.abs(Number(option) - 150)).toBeLessThanOrEqual(40);
    }
  });
});
