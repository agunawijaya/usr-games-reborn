import { describe, expect, it } from 'vitest';
import { directionKey, directionsFor } from './directions.ts';
import { parseBank } from './bank.ts';
import { findDirection, tinySubject } from './testing/fixtures.ts';

const HEADER = `@id t
@title T
@shelf Nature
@categories Parent : Young
@pair Parent > Young
@quip 1
@quip 2
@quip 3
`;

function directionsOf(rows: string) {
  const { subject } = parseBank(HEADER + rows, 't.txt');
  return directionsFor(subject!);
}

describe('directionsFor', () => {
  it('offers every ordered pair of columns', () => {
    const directions = directionsFor(tinySubject());
    expect(directions).toHaveLength(6);
    expect(directions.map(directionKey)).toContain('tiny:0>1');
    expect(directions.map(directionKey)).toContain('tiny:2>0');
  });

  it('marks the headline direction and its reverse', () => {
    const subject = tinySubject();
    expect(findDirection(subject, 'Country', 'Capital')).toMatchObject({
      headline: true,
      reversed: false,
    });
    expect(findDirection(subject, 'Capital', 'Country')).toMatchObject({
      headline: false,
      reversed: true,
    });
    expect(findDirection(subject, 'Country', 'Code')).toMatchObject({
      headline: false,
      reversed: false,
    });
  });

  it('offers glyph, flag and clue answers in multiple choice only', () => {
    const subject = tinySubject();
    expect(findDirection(subject, 'Country', 'Code')).toMatchObject({ typed: false, choice: true });
    expect(findDirection(subject, 'Code', 'Country')).toMatchObject({ typed: true, choice: true });
  });

  it('needs both cells of a row', () => {
    const rows = ['a : x', 'b : y', 'c : z', 'd : w', 'e :', ': f']
      .map((row) => `${row}   # k`)
      .join('\n');
    expect(directionsOf(rows)[0]?.items).toHaveLength(4);
  });

  it('drops a direction with fewer than four items', () => {
    expect(directionsOf('a : x   # k\nb : y   # k\nc : z   # k\n')).toEqual([]);
  });

  it('merges rows that share a prompt and accepts every one of their answers', () => {
    const rows = [
      'lion : cub',
      'bear : cub',
      'cat : kitten',
      'dog : puppy',
      'cow : calf',
      'hen : chick',
    ]
      .map((row) => `${row}   # k`)
      .join('\n');
    const reverse = directionsOf(rows).find((direction) => direction.ask.label === 'Young')!;
    const cub = reverse.items.find((item) => item.prompt.shown === 'cub')!;
    expect(cub.accepted.map((cell) => cell.shown)).toEqual(['lion', 'bear']);
    expect(reverse.items).toHaveLength(5);
    expect(reverse.typed).toBe(true);
  });

  it('makes a direction choice-only when one prompt has more than three right answers', () => {
    const rows = [
      'lion : cub',
      'bear : cub',
      'fox : cub',
      'tiger : cub',
      'cat : kitten',
      'dog : puppy',
      'cow : calf',
      'hen : chick',
    ]
      .map((row) => `${row}   # k`)
      .join('\n');
    const reverse = directionsOf(rows).find((direction) => direction.ask.label === 'Young')!;
    expect(reverse).toMatchObject({ typed: false, choice: true });
  });

  it('does not count a repeated answer twice', () => {
    const rows = ['lion : cub', 'lion : Cub', 'cat : kitten', 'dog : puppy', 'cow : calf']
      .map((row) => `${row}   # k`)
      .join('\n');
    const forward = directionsOf(rows)[0]!;
    expect(forward.items.find((item) => item.prompt.shown === 'lion')?.accepted).toHaveLength(1);
  });

  it('keeps item keys stable when other rows change', () => {
    const subject = tinySubject();
    const before = findDirection(subject, 'Country', 'Capital').items.find(
      (item) => item.prompt.shown === 'Estonia',
    )!;
    const edited = parseBank(
      `@id tiny\n@title T\n@shelf Capitals\n@categories Country : Capital : Code\n@kind Code flag\n@pair Country > Capital\n@asof 2026-12-05\n@quip 1\n@quip 2\n@quip 3\nAustria : Vienna : at   # k\nNew : Town : nw   # k\nEstonia : Tallinn : ee   # k\nA : B : ab   # k\nC : D : cd   # k\nE : F : ef   # k\n`,
      'tiny.txt',
    ).subject!;
    const after = findDirection(edited, 'Country', 'Capital').items.find(
      (item) => item.prompt.shown === 'Estonia',
    )!;
    expect(after.key).toBe(before.key);
    expect(before.key).toBe('estonia>tallinn');
  });
});
