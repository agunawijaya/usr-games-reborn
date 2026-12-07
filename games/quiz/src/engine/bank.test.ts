import { describe, expect, it } from 'vitest';
import { parseBank } from './bank.ts';
import { TINY_BANK, tinySubject } from './testing/fixtures.ts';
import { validateSubject } from './validate.ts';

const HEADER = `@id t
@title T
@shelf Words
@categories A : B
@pair A > B
@quip 1
@quip 2
@quip 3
`;

function parseRows(rows: string) {
  return parseBank(HEADER + rows, 't.txt');
}

describe('parseBank', () => {
  it('reads the header and the rows', () => {
    const subject = tinySubject();
    expect(subject.id).toBe('tiny');
    expect(subject.shelf).toBe('Capitals');
    expect(subject.asOf).toBe('2026-12-05');
    expect(subject.columns.map((column) => column.kind)).toEqual(['text', 'text', 'flag']);
    expect(subject.pair).toEqual([0, 1]);
    expect(subject.quips).toEqual(['One.', 'Two.', 'Three.']);
    expect(subject.rows).toHaveLength(9);
    expect(subject.rows[0]?.sources).toEqual(['k']);
  });

  it('shows the first spelling and folds every spelling', () => {
    const cell = tinySubject().rows[0]?.cells[1];
    expect(cell?.shown).toBe('Vienna');
    expect(cell?.spellings).toEqual(['Vienna', 'Wien']);
    expect(cell?.folded).toEqual(['vienna', 'wien']);
  });

  it('de-duplicates folded spellings', () => {
    const { subject } = parseRows('x : Zürich|Zurich   # k\n');
    expect(subject?.rows[0]?.cells[1]?.folded).toEqual(['zurich']);
  });

  it('keeps empty cells as null', () => {
    const { subject } = parseRows('x :   # k\n: y   # k\n');
    expect(subject?.rows[0]?.cells[1]).toBeNull();
    expect(subject?.rows[1]?.cells[0]).toBeNull();
  });

  it('splits only on unescaped colons and keeps escaped characters', () => {
    const { subject } = parseRows('Ratio\\: 2\\:3 : b\\#c   # k\n');
    expect(subject?.rows[0]?.cells[0]?.shown).toBe('Ratio: 2:3');
    expect(subject?.rows[0]?.cells[1]?.shown).toBe('b#c');
  });

  it('reads references with details after a colon', () => {
    const { subject } = parseRows('a : b   # mit:hamlet-3.1, oeis:A000045 k\n');
    expect(subject?.rows[0]?.sources).toEqual(['mit:hamlet-3.1', 'oeis:A000045', 'k']);
  });

  it('joins continuation lines and skips comments and blank lines', () => {
    const { subject } = parseRows('# note\n\nlong : first|\\\nsecond   # k\n');
    expect(subject?.rows).toHaveLength(1);
    expect(subject?.rows[0]?.cells[1]?.spellings).toEqual(['first', 'second']);
    expect(subject?.rows[0]?.line).toBe(HEADER.split('\n').length + 2);
  });

  it('treats an escaped backslash at the end of a line as no continuation', () => {
    const { subject } = parseRows('a : b\\\\   # k\nc : d   # k\n');
    expect(subject?.rows).toHaveLength(2);
  });

  it('reads a leading @ followed by a space as a row (the Morse symbol)', () => {
    const { subject, problems } = parseRows('@ : .--.-.   # k\n');
    expect(problems).toEqual([]);
    expect(subject?.rows[0]?.cells[0]?.shown).toBe('@');
  });

  it('reports a pattern that does not compile and drops the row', () => {
    const { subject, problems } = parseRows('a : [b   # k\nc : d   # k\n');
    expect(subject?.rows).toHaveLength(1);
    expect(problems[0]?.message).toMatch(/Column 2 \(B\).*Unterminated/);
    expect(problems[0]?.line).toBe(HEADER.split('\n').length);
  });

  it('reports directives after the first row and unknown ones', () => {
    const { problems } = parseRows('a : b   # k\n@quip late\n@mood sad\n');
    expect(problems.map((problem) => problem.message)).toEqual([
      'Directives must come before the first row',
      'Directives must come before the first row',
    ]);
    expect(parseBank('@bogus x\n').problems[0]?.message).toBe('Unknown directive @bogus');
  });

  it('returns no subject when a required directive is missing', () => {
    const result = parseBank('@id x\n@title X\n');
    expect(result.subject).toBeNull();
    expect(result.problems.map((problem) => problem.message).join('\n')).toMatch(/Missing @shelf/);
  });

  it('flags unknown kinds and unresolved pair labels', () => {
    const text = HEADER.replace('@pair A > B', '@kind B tune\n@pair A > Z');
    const { problems } = parseBank(text + 'a : b   # k\n');
    const messages = problems.map((problem) => problem.message);
    expect(messages).toContain('Unknown column kind "tune" for "B"');
    expect(messages).toContain('@pair names "Z", which is not a category');
  });
});

describe('validateSubject', () => {
  const ok = { fileName: 'src/banks/t.txt', sourceKeys: new Set(['k']) };

  function errorsFor(text: string, options = ok): string[] {
    const { subject } = parseBank(text, 't.txt');
    return validateSubject(subject!, options)
      .filter((problem) => problem.severity === 'error')
      .map((problem) => problem.message);
  }

  it('accepts the fixture bank, with a warning for its size', () => {
    const problems = validateSubject(tinySubject(), {
      fileName: 'tiny.txt',
      sourceKeys: new Set(['k']),
    });
    expect(problems.filter((problem) => problem.severity === 'error')).toEqual([]);
    expect(problems.map((problem) => problem.message)).toEqual([
      'Only 9 rows; banks are meant to have 40 or more',
    ]);
  });

  it('requires the id to equal the file name', () => {
    expect(errorsFor(HEADER + 'a : b   # k\n', { ...ok, fileName: 'other.txt' })[0]).toMatch(
      /must equal the file name "other"/,
    );
  });

  it('counts columns, quips and the @asof of the Capitals shelf', () => {
    const lonely = HEADER.replace('A : B', 'A').replace('@pair A > B', '@pair A > A');
    expect(errorsFor(lonely + 'a   # k\n').join('\n')).toMatch(/2 to 5 columns/);
    expect(errorsFor(HEADER.replace('@quip 3\n', '') + 'a : b   # k\n').join('\n')).toMatch(
      /3 to 5 @quip/,
    );
    expect(errorsFor(HEADER.replace('Words', 'Capitals') + 'a : b   # k\n').join('\n')).toMatch(
      /@asof/,
    );
  });

  it('rejects a pair that names one column twice', () => {
    expect(errorsFor(HEADER.replace('A > B', 'A > A') + 'a : b   # k\n')).toContain(
      '@pair must name two different columns',
    );
  });

  it('checks the shape of each row', () => {
    expect(errorsFor(HEADER + 'a : b : c   # k\n')).toEqual([
      expect.stringMatching(/3 cells but the subject has 2/),
    ]);
    expect(errorsFor(HEADER + 'a :   # k\n')).toEqual(['A row needs at least two filled cells']);
  });

  it('requires a known source reference on every row', () => {
    expect(errorsFor(HEADER + 'a : b\n')).toEqual(['The row has no source reference (# key)']);
    expect(errorsFor(HEADER + 'a : b   # nope:p.3\n')).toEqual([
      expect.stringMatching(/"nope" is not listed/),
    ]);
    expect(errorsFor(HEADER + 'a : b   # k:p.3\n')).toEqual([]);
  });

  it('names a spelling the matcher would reject and says how to fix it', () => {
    const [message] = errorsFor(HEADER + 'a : [a|ab]c   # k\n');
    expect(message).toMatch(/"abc"/);
    expect(message).toMatch(/longer alternative before the shorter/);
    expect(errorsFor(HEADER + 'a : [ab|a]c   # k\n')).toEqual([]);
  });

  it('rejects more than 512 spellings', () => {
    const wide = '[a|b][a|b][a|b][a|b][a|b][a|b][a|b][a|b][a|b][a|b]';
    expect(errorsFor(HEADER + `a : ${wide}   # k\n`)[0]).toMatch(/1024 spellings, more than 512/);
  });

  it('checks number, sequence, morse and flag cells', () => {
    const typed = (kind: string, cell: string): string[] =>
      errorsFor(HEADER.replace('@pair', `@kind B ${kind}\n@pair`) + `a : ${cell}   # k\n`);
    expect(typed('number', '1990')).toEqual([]);
    expect(typed('number', '19x0')).toHaveLength(1);
    expect(typed('sequence', '1, 1, 2')).toEqual([]);
    expect(typed('sequence', '1 1 2')).toHaveLength(1);
    expect(typed('morse', '.- -...')).toEqual([]);
    expect(typed('morse', '.-x')).toHaveLength(1);
    expect(typed('flag', 'at')).toEqual([]);
    expect(typed('flag', 'AT')).toHaveLength(1);
    expect(typed('flag', 'aut')).toHaveLength(1);
  });

  it('warns about identical rows', () => {
    const { subject } = parseBank(HEADER + 'a : b   # k\na : b   # k\n', 't.txt');
    const warnings = validateSubject(subject!, ok).filter((problem) =>
      problem.message.startsWith('The row repeats'),
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.severity).toBe('warning');
  });

  it('keeps the fixture text parseable as given', () => {
    expect(parseBank(TINY_BANK, 'tiny.txt').problems).toEqual([]);
  });
});
