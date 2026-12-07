import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compilePattern, expandPattern, matchPattern, PatternError, spellings } from './pattern.ts';

function accepts(source: string, input: string): boolean {
  return matchPattern(compilePattern(source), input);
}

function expands(source: string): string {
  return expandPattern(compilePattern(source));
}

describe('corpus recorded from the original rxp.c', () => {
  const lines = readFileSync(new URL('./testing/rxp-corpus.txt', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.length > 0);

  it('agrees on every compile result, expansion and match', () => {
    let patterns = 0;
    let matchCases = 0;
    let current: ReturnType<typeof compilePattern> | null = null;
    const disagreements: string[] = [];
    let currentSource = '';

    for (const line of lines) {
      const fields = line.split('\t');
      if (fields[0] === 'P') {
        patterns++;
        currentSource = fields[1] ?? '';
        const expectedStatus = fields[2];
        const expectedExpansion = fields[3] ?? '';
        try {
          current = compilePattern(currentSource);
          if (expectedStatus !== 'ok') disagreements.push(`${currentSource}: C refused it`);
          else if (expandPattern(current) !== expectedExpansion) {
            disagreements.push(`${currentSource}: expansion differs`);
          }
        } catch (error) {
          current = null;
          if (!(error instanceof PatternError) || expectedStatus !== 'err') {
            disagreements.push(`${currentSource}: compile result differs`);
          }
        }
      } else if (current !== null) {
        matchCases++;
        const input = fields[1] ?? '';
        if (matchPattern(current, input) !== (fields[2] === '1')) {
          disagreements.push(`${JSON.stringify(currentSource)} on ${JSON.stringify(input)}`);
        }
      }
    }

    expect(disagreements.slice(0, 10)).toEqual([]);
    expect(patterns).toBeGreaterThan(4000);
    expect(matchCases).toBeGreaterThan(40000);
  });
});

describe('literals and anchoring', () => {
  it('matches the whole input, never a part of it', () => {
    expect(accepts('abc', 'abc')).toBe(true);
    expect(accepts('abc', 'ab')).toBe(false);
    expect(accepts('abc', 'abcd')).toBe(false);
    expect(accepts('abc', ' abc')).toBe(false);
  });

  it('lower-cases ASCII on both sides and leaves other letters alone', () => {
    expect(accepts('Vienna', 'vIeNNa')).toBe(true);
    expect(accepts('Zürich', 'zürich')).toBe(true);
    expect(accepts('Zürich', 'ZÜRICH')).toBe(false);
  });

  it('accepts an empty input only for an empty pattern', () => {
    expect(accepts('', '')).toBe(true);
    expect(accepts('a', '')).toBe(false);
  });
});

describe('alternatives, optional parts and groups', () => {
  it('tries alternatives with | at the top level', () => {
    expect(accepts('Vienna|Wien', 'wien')).toBe(true);
    expect(accepts('Vienna|Wien', 'vienna')).toBe(true);
    expect(accepts('Vienna|Wien', 'wine')).toBe(false);
  });

  it('treats {x} as an optional part', () => {
    expect(accepts('{saguaro }cactus', 'saguaro cactus')).toBe(true);
    expect(accepts('{saguaro }cactus', 'cactus')).toBe(true);
    expect(accepts('{saguaro }cactus', 'saguaro')).toBe(false);
  });

  it('treats [x] as a plain group with alternatives', () => {
    expect(accepts('Sofi[a|ya]', 'sofia')).toBe(true);
    expect(accepts('Sofi[a|ya]', 'sofiya')).toBe(true);
    expect(accepts('Sofi[a|ya]', 'sofi')).toBe(false);
  });

  it('lets } and ] close either kind of group', () => {
    expect(accepts('{a]', 'a')).toBe(true);
    expect(accepts('{a]', '')).toBe(false);
    expect(accepts('[a}', 'a')).toBe(true);
    expect(accepts('[a}', '')).toBe(true);
  });

  it('nests groups', () => {
    expect(accepts('x{a[b|c]}y', 'xaby')).toBe(true);
    expect(accepts('x{a[b|c]}y', 'xacy')).toBe(true);
    expect(accepts('x{a[b|c]}y', 'xy')).toBe(true);
    expect(accepts('x{a[b|c]}y', 'xay')).toBe(false);
  });

  it('allows an empty alternative', () => {
    expect(accepts('[|a]b', 'b')).toBe(true);
    expect(accepts('[|a]b', 'ab')).toBe(false);
    expect(accepts('[a|]b', 'b')).toBe(true);
  });
});

describe('the matcher never backtracks', () => {
  it('rejects abc for [a|ab]c', () => {
    expect(accepts('[a|ab]c', 'abc')).toBe(false);
    expect(accepts('[a|ab]c', 'ac')).toBe(true);
  });

  it('accepts abc for [ab|a]c when the longer alternative comes first', () => {
    expect(accepts('[ab|a]c', 'abc')).toBe(true);
    expect(accepts('[ab|a]c', 'ac')).toBe(true);
  });

  it('rejects ab for a|ab and keeps both spellings listed', () => {
    expect(accepts('a|ab', 'ab')).toBe(false);
    expect(accepts('a|ab', 'a')).toBe(true);
    expect(spellings(compilePattern('a|ab'))).toEqual(['a', 'ab']);
  });

  it('keeps the long alternative first at the top level too', () => {
    expect(accepts('Congo Republic|Congo', 'congo republic')).toBe(true);
    expect(accepts('Congo|Congo Republic', 'congo republic')).toBe(false);
  });
});

describe('escapes and the colon', () => {
  it('takes the next character literally', () => {
    expect(accepts('Ratio\\: 2\\:3', 'ratio: 2:3')).toBe(true);
    expect(accepts('a\\|b', 'a|b')).toBe(true);
    expect(accepts('a\\|b', 'a')).toBe(false);
    expect(accepts('\\{x\\}', '{x}')).toBe(true);
    expect(accepts('\\[x\\]', '[x]')).toBe(true);
    expect(accepts('a\\\\b', 'a\\b')).toBe(true);
    expect(accepts('\\#', '#')).toBe(true);
  });

  it('escapes inside groups', () => {
    expect(accepts('[a\\]|b]', 'a]')).toBe(true);
    expect(accepts('[a\\]|b]', 'b')).toBe(true);
  });

  it('drops a trailing backslash', () => {
    expect(accepts('a\\', 'a')).toBe(true);
    expect(expands('a\\')).toBe('a');
  });

  it('ends the pattern at an unescaped colon', () => {
    expect(accepts('a:b', 'a')).toBe(true);
    expect(accepts('a:b', 'a:b')).toBe(false);
    expect(expands('a:b')).toBe('a');
  });

  it('keeps an escaped colon as a literal', () => {
    expect(accepts('a\\:b', 'a:b')).toBe(true);
  });
});

describe('errors', () => {
  it('refuses unmatched closing brackets at the top level', () => {
    expect(() => compilePattern(']')).toThrow(PatternError);
    expect(() => compilePattern('}')).toThrow(PatternError);
    expect(() => compilePattern('ab]c')).toThrow(/Unmatched "]"/);
  });

  it('refuses an unterminated group', () => {
    expect(() => compilePattern('[a')).toThrow(/Unterminated/);
    expect(() => compilePattern('{a|b')).toThrow(PatternError);
    expect(() => compilePattern('x[a:b]')).toThrow(PatternError);
  });

  it('refuses a pattern longer than the original buffer', () => {
    expect(() => compilePattern('a'.repeat(5000))).toThrow(/too long/);
  });
});

describe('expandPattern', () => {
  it('picks the first alternative everywhere', () => {
    expect(expands('Vienna|Wien')).toBe('Vienna');
    expect(expands('{saguaro }cactus')).toBe('saguaro cactus');
    expect(expands('Sofi[a|ya]')).toBe('Sofia');
    expect(expands('[a|b][c|d]')).toBe('ac');
    expect(expands('[|a]b')).toBe('b');
  });

  it('keeps the case as written', () => {
    expect(expands('Vienna')).toBe('Vienna');
  });
});

describe('spellings', () => {
  it('lists every string the pattern describes, the expansion first', () => {
    expect(spellings(compilePattern('Sofi[a|ya]'))).toEqual(['Sofia', 'Sofiya']);
    expect(spellings(compilePattern('{saguaro }cactus'))).toEqual(['saguaro cactus', 'cactus']);
    expect(spellings(compilePattern('[a|b][c|d]'))).toEqual(['ac', 'ad', 'bc', 'bd']);
    expect(spellings(compilePattern('plain'))).toEqual(['plain']);
  });

  it('starts with the expansion', () => {
    for (const source of ['a|b', '{a}b|c', '[x|y{z}]w', '[a|]b']) {
      const pattern = compilePattern(source);
      expect(spellings(pattern)[0]).toBe(expandPattern(pattern));
    }
  });

  it('removes duplicates', () => {
    expect(spellings(compilePattern('a|a'))).toEqual(['a']);
    expect(spellings(compilePattern('[a|a]{b}'))).toEqual(['ab', 'a']);
  });

  it('includes the empty spelling of an optional-only pattern', () => {
    expect(spellings(compilePattern('{a}'))).toEqual(['a', '']);
  });

  it('throws past the limit', () => {
    const wide = '[a|b][a|b][a|b][a|b]';
    expect(spellings(compilePattern(wide))).toHaveLength(16);
    expect(() => spellings(compilePattern(wide), 15)).toThrow(/more than 15 spellings/);
    const huge = '[a|b][c|d][e|f][g|h][i|j][k|l][m|n][o|p][q|r][s|t]';
    expect(() => spellings(compilePattern(huge))).toThrow(PatternError);
  });
});
