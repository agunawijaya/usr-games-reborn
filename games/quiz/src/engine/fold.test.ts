import { describe, expect, it } from 'vitest';
import { editDistance, fold, typoAllowance } from './fold.ts';

describe('fold text, verse and clue', () => {
  it.each(['text', 'verse', 'clue'] as const)('lower-cases and strips accents for %s', (kind) => {
    expect(fold(kind, 'Zürich')).toBe('zurich');
    expect(fold(kind, 'São Tomé')).toBe('sao tome');
    expect(fold(kind, 'ÉCOLE')).toBe('ecole');
  });

  it('writes special letters plainly', () => {
    expect(fold('text', 'Straße')).toBe('strasse');
    expect(fold('text', 'Æther Œuvre')).toBe('aether oeuvre');
    expect(fold('text', 'Ørsted Đorđe Łódź')).toBe('orsted dorde lodz');
    expect(fold('text', 'Þór ıstanbul')).toBe('thor istanbul');
  });

  it('removes apostrophes without leaving a gap', () => {
    expect(fold('text', "Côte d'Ivoire")).toBe('cote divoire');
    expect(fold('text', 'Côte d’Ivoire')).toBe('cote divoire');
    expect(fold('text', 'rock`n roll')).toBe('rockn roll');
  });

  it('turns hyphens, dashes and slashes into spaces', () => {
    expect(fold('text', 'Guinea-Bissau')).toBe('guinea bissau');
    expect(fold('text', 'a – b — c')).toBe('a b c');
    expect(fold('text', 'and/or')).toBe('and or');
  });

  it('spells out the ampersand', () => {
    expect(fold('text', 'Trinidad & Tobago')).toBe('trinidad and tobago');
    expect(fold('text', 'R&D')).toBe('r and d');
  });

  it('drops other punctuation and collapses spaces', () => {
    expect(fold('text', '  St. John’s,  (Antigua)!  ')).toBe('st johns antigua');
    expect(fold('verse', 'To be, or not to be: that is the question?')).toBe(
      'to be or not to be that is the question',
    );
  });

  it.each(['text', 'verse', 'clue'] as const)(
    'keeps a value that is only punctuation (%s)',
    (kind) => {
      expect(fold(kind, ' . ')).toBe('.');
      expect(fold(kind, '?')).toBe('?');
      expect(fold(kind, '/')).toBe('/');
      expect(fold(kind, ',')).not.toBe(fold(kind, '.'));
    },
  );

  it('keeps symbols that are not punctuation', () => {
    expect(fold('text', 'C++')).toBe('c++');
  });
});

describe('fold the other kinds', () => {
  it('reads numbers without spaces or thousands commas', () => {
    expect(fold('number', ' 1,990 ')).toBe('1990');
    expect(fold('number', '1 000 000')).toBe('1000000');
    expect(fold('number', '26')).toBe('26');
  });

  it('joins sequences with a comma and a space', () => {
    expect(fold('sequence', '1 1 2 3')).toBe('1, 1, 2, 3');
    expect(fold('sequence', '1,1;2 ,  3')).toBe('1, 1, 2, 3');
    expect(fold('sequence', '1, 1, 2, 3')).toBe('1, 1, 2, 3');
  });

  it('reads the dots and dashes people actually type', () => {
    expect(fold('morse', '·−·')).toBe('.-.');
    expect(fold('morse', '•  –  —  _')).toBe('. - - -');
    expect(fold('morse', ' .-  -... ')).toBe('.- -...');
  });

  it('keeps commands exact apart from case and spacing', () => {
    expect(fold('command', '  LS   -l ')).toBe('ls -l');
    expect(fold('command', 'grep -i "x"')).toBe('grep -i "x"');
  });

  it('trims and lower-cases glyphs and flags', () => {
    expect(fold('glyph', ' Α ')).toBe('α');
    expect(fold('flag', ' AT ')).toBe('at');
  });
});

describe('typoAllowance', () => {
  it('forgives one slip in text of five letters or more', () => {
    expect(typoAllowance('text', 'vienna')).toBe(1);
    expect(typoAllowance('text', 'paris')).toBe(1);
    expect(typoAllowance('text', 'rome')).toBe(0);
  });

  it('counts letters, not spaces', () => {
    expect(typoAllowance('text', 'a b c d')).toBe(0);
    expect(typoAllowance('text', 'ab cd e')).toBe(1);
  });

  it('forgives two slips in long verse', () => {
    expect(typoAllowance('verse', 'to be or not to be that is the question')).toBe(2);
    expect(typoAllowance('verse', 'to be or not')).toBe(1);
    expect(typoAllowance('verse', 'to be')).toBe(0);
  });

  it('forgives nothing elsewhere', () => {
    for (const kind of [
      'number',
      'sequence',
      'morse',
      'command',
      'glyph',
      'flag',
      'clue',
    ] as const) {
      expect(typoAllowance(kind, 'a long enough answer')).toBe(0);
    }
  });
});

describe('editDistance', () => {
  it('counts insertions, deletions and substitutions', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3);
    expect(editDistance('', 'abc')).toBe(3);
    expect(editDistance('abc', '')).toBe(3);
    expect(editDistance('same', 'same')).toBe(0);
    expect(editDistance('niger', 'nigeria')).toBe(2);
  });

  it('counts an adjacent swap as one', () => {
    expect(editDistance('vienna', 'veinna')).toBe(1);
    expect(editDistance('ab', 'ba')).toBe(1);
  });

  it('is the optimal string alignment, not the full Damerau distance', () => {
    expect(editDistance('ca', 'abc')).toBe(3);
  });

  it('gives up past the cap', () => {
    expect(editDistance('abcdef', 'uvwxyz', 2)).toBe(3);
    expect(editDistance('abcdef', 'ab', 2)).toBe(3);
    expect(editDistance('abcdef', 'abcdxf', 2)).toBe(1);
  });
});
