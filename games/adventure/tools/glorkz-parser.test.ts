import { describe, expect, it } from 'vitest';
import {
  composeMessageText,
  parseGlorkz,
  parseTravel,
  parseVocabulary,
  readNumber,
  splitNumberedLine,
  splitSections,
} from './glorkz-parser.ts';

const T = '\t';

/** A tiny but complete file: every section present, all of the made-up content our own. */
function sampleFile(): string {
  return [
    '1',
    `1${T}A mossy hollow.`,
    `1${T}Water drips from above.`,
    `2${T}>$<`,
    `2${T}(never shown)`,
    '-1',
    '2',
    `1${T}Hollow`,
    '-1',
    '3',
    `1${T}2${T}3${T}4`,
    `1${T}20005${T}9`,
    `2${T}300001${T}1`,
    `2${T}500007${T}2`,
    '-1',
    '4',
    `2${T}north`,
    `1003${T}sunstone${T}comment`,
    `2001${T}lantern a comment after a blank`,
    '-1',
    '5',
    `1${T}Lantern`,
    `000${T}A lantern sits here.`,
    `100${T}A lantern glows.`,
    `100${T}It hums.`,
    `200${T}>$<  (gone)`,
    `2${T}*Door`,
    `000${T}A door.`,
    '-1',
    '6',
    `1${T}First`,
    `1${T}second line`,
    `2${T}>$<`,
    `3${T}Third  with  spaces `,
    '-1',
    '7',
    `1${T}5${T}6`,
    `2${T}-1`,
    '-1',
    '8',
    `3${T}7`,
    '-1',
    '9',
    `0${T}4${T}5`,
    `0${T}6`,
    `2${T}5`,
    '-1',
    '10',
    `10${T}Novice`,
    `99${T}Expert`,
    '-1',
    '11',
    `4${T}3${T}2${T}60${T}61`,
    '-1',
    '12',
    `1${T}Poof.`,
    '-1',
    '0',
    '',
  ].join('\n');
}

describe('readNumber', () => {
  it('behaves like atoi, with any leading minus reading as -1', () => {
    expect(readNumber('042')).toBe(42);
    expect(readNumber('12abc')).toBe(12);
    expect(readNumber('')).toBe(0);
    expect(readNumber('-7')).toBe(-1);
  });
});

describe('splitNumberedLine', () => {
  it('cuts at the first tab and keeps the rest untouched', () => {
    const line = splitNumberedLine(`14${T}  two  spaces${T}and a tab `);
    expect(line.number).toBe(14);
    expect(line.text).toBe(`  two  spaces${T}and a tab `);
    expect(line.columns).toEqual(['  two  spaces', 'and a tab ']);
  });

  it('accepts a tab expanded to spaces and keeps the text indentation', () => {
    expect(splitNumberedLine('11      says it').text).toBe('says it');
    expect(splitNumberedLine('130        indented').text).toBe('   indented');
    expect(splitNumberedLine('9999    top').text).toBe('top');
  });

  it('reads a bare number as an empty text', () => {
    expect(splitNumberedLine('7')).toMatchObject({ number: 7, text: '' });
  });
});

describe('splitSections', () => {
  it('splits on the numbered headers and stops at section 0', () => {
    const sections = splitSections(sampleFile());
    expect([...sections.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(sections.get(2)).toEqual([`1${T}Hollow`]);
  });

  it('rejects a section without terminator', () => {
    expect(() => splitSections(`1\n1${T}text\n`)).toThrow(/terminator/);
  });

  it('rejects an unknown section number', () => {
    expect(() => splitSections('13\n-1\n')).toThrow(/Invalid data section/);
  });
});

describe('composeMessageText', () => {
  it('ends every line with a newline and stops at the end marker', () => {
    const lines = ['a', 'b  ', '>$<  note', 'never'].map((text) => ({
      number: 1,
      text,
      columns: [text],
    }));
    expect(composeMessageText(lines)).toBe('a\nb  \n');
  });
});

describe('parseTravel', () => {
  const lines = [`1${T}2${T}3${T}4`, `1${T}20005${T}9`, `2${T}300001${T}1`, `2${T}500007${T}2`].map(
    splitNumberedLine,
  );

  it('makes one entry per verb and splits the encoded destination', () => {
    const travel = parseTravel(lines);
    expect(travel[1]).toEqual([
      { verb: 3, tloc: 2, conditions: 0 },
      { verb: 4, tloc: 2, conditions: 0 },
      { verb: 9, tloc: 5, conditions: 20 },
    ]);
    expect(travel[2]).toEqual([
      { verb: 1, tloc: 1, conditions: 300 },
      { verb: 2, tloc: 7, conditions: 500 },
    ]);
  });

  it('refuses a location whose lines are split apart', () => {
    const broken = [`1${T}2${T}3`, `2${T}3${T}3`, `1${T}4${T}3`].map(splitNumberedLine);
    expect(() => parseTravel(broken)).toThrow(/not contiguous/);
  });
});

describe('parseVocabulary', () => {
  it('ends the word at the first blank or tab', () => {
    const entries = parseVocabulary(
      [`2${T}north`, `1003${T}sunstone${T}comment`, `2001${T}lantern a comment`].map(
        splitNumberedLine,
      ),
    );
    expect(entries).toEqual([
      { word: 'north', code: 2 },
      { word: 'sunstone', code: 1003 },
      { word: 'lantern', code: 2001 },
    ]);
  });
});

describe('parseGlorkz', () => {
  const data = parseGlorkz(sampleFile());

  it('groups consecutive lines into messages and drops text after the end marker', () => {
    expect(data.longDescriptions).toEqual({
      1: 'A mossy hollow.\nWater drips from above.\n',
      2: '',
    });
    expect(data.messages).toEqual({
      1: 'First\nsecond line\n',
      2: '',
      3: 'Third  with  spaces \n',
    });
  });

  it('reads objects with property states', () => {
    expect(data.objects[1]).toEqual({
      inventoryName: 'Lantern',
      states: { 0: 'A lantern sits here.\n', 1: 'A lantern glows.\nIt hums.\n', 2: '' },
    });
    expect(data.objects[2]?.inventoryName).toBe('*Door');
  });

  it('reads placements, defaults, condition bits, ranks and hints', () => {
    expect(data.objectLocations).toEqual({
      1: { initialLocation: 5, fixedLocation: 6 },
      2: { initialLocation: -1, fixedLocation: 0 },
    });
    expect(data.actionDefaults).toEqual({ 3: 7 });
    expect(data.conditionBitLocations).toEqual({ 0: [4, 5, 6], 2: [5] });
    expect(data.locationConditionMasks).toEqual({ 4: 1, 5: 5, 6: 1 });
    expect(data.classMessages).toEqual([
      { rank: 1, scoreLimit: 10, text: 'Novice\n' },
      { rank: 2, scoreLimit: 99, text: 'Expert\n' },
    ]);
    expect(data.hints[4]).toEqual({
      turnsBeforeOffer: 3,
      pointCost: 2,
      questionMessage: 60,
      hintMessage: 61,
    });
    expect(data.magicMessages).toEqual({ 1: 'Poof.\n' });
  });

  it('rejects a message number past its table', () => {
    const tooBig = sampleFile().replace(`3${T}Third`, `205${T}Third`);
    expect(() => parseGlorkz(tooBig)).toThrow(/past the table/);
  });
});
