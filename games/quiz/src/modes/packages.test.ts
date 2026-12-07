import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RECORDS, type DailyDay, type DailyHistory } from '../app/saves';
import { parseBank, type Subject } from '../engine/bank';
import { directionKey, directionsFor } from '../engine/directions';
import type { LearnCard, LearnStore } from '../engine/learn';
import {
  MASTERED,
  PACKAGES,
  packagesForBlitz,
  packagesForClassic,
  packagesForDaily,
  packagesForLearn,
  packagesForParty,
  packagesForRecords,
  xpEventsForRound,
} from './packages';

const manifest = JSON.parse(
  readFileSync(new URL('../../manifest.json', import.meta.url), 'utf8'),
) as { packages: unknown[] };

function subjectOf(text: string): Subject {
  const { subject } = parseBank(text, 'test.txt');
  if (!subject) throw new Error('test bank is broken');
  return subject;
}

const HEADER = (id: string, categories: string, pair: string): string =>
  `@id ${id}\n@title ${id}\n@shelf Capitals\n@categories ${categories}\n@pair ${pair}\n` +
  '@asof 2026-12-05\n@quip One.\n@quip Two.\n@quip Three.\n\n';

const ELEMENTS = subjectOf(
  HEADER('elements', 'Element : Symbol', 'Element > Symbol') +
    ['Hydrogen : H', 'Helium : He', 'Lithium : Li', 'Carbon : C', 'Neon : Ne']
      .map((row) => `${row}   # k`)
      .join('\n'),
);

const capitals = (region: string): Subject =>
  subjectOf(
    HEADER(`capitals-${region}`, 'Country : Capital', 'Country > Capital') +
      ['A : Aa', 'B : Bb', 'C : Cc', 'D : Dd'].map((row) => `${row}   # k`).join('\n'),
  );

const CAPITALS = ['africa', 'americas', 'asia', 'europe', 'oceania'].map(capitals);

const card = (box: number, right = 1): LearnCard => ({ box, due: '2026-12-05', seen: 5, right });

/** Puts every item of a direction into one box of the Leitner store. */
function boxed(subject: Subject, ask: string, answer: string, box: number, right = 1) {
  const direction = directionsFor(subject).find(
    (d) => d.ask.label === ask && d.answer.label === answer,
  )!;
  return {
    [directionKey(direction)]: Object.fromEntries(
      direction.items.map((item) => [item.key, card(box, right)]),
    ),
  };
}

describe('the package list', () => {
  it("is the manifest's, in the same order", () => {
    expect(PACKAGES).toEqual(manifest.packages);
    expect(PACKAGES).toHaveLength(12);
  });
});

describe('packagesForRecords', () => {
  const day: DailyDay = { number: 1, rights: 5, reversedRights: 0, seconds: 60, cells: [] };
  const days = (n: number): DailyHistory =>
    Object.fromEntries(Array.from({ length: n }, (_, at) => [`2026-12-${10 + at}`, day]));

  it('earns nothing from empty records', () => {
    expect(packagesForRecords(DEFAULT_RECORDS(), {})).toEqual([]);
  });

  it('earns each package at its threshold and not below', () => {
    const records = DEFAULT_RECORDS();
    expect(packagesForRecords({ ...records, rights: 1 }, {})).toEqual(['first-right']);
    expect(packagesForRecords({ ...records, forgiven: 1 }, {})).toEqual(['typo-forgiven']);
    const quips = (n: number) => Array.from({ length: n }, (_, at) => `q${at}`);
    expect(packagesForRecords({ ...records, quipsHeard: quips(19) }, {})).toEqual([]);
    expect(packagesForRecords({ ...records, quipsHeard: quips(20) }, {})).toEqual(['cynic']);
    expect(packagesForRecords({ ...records, bardLines: 9 }, {})).toEqual([]);
    expect(packagesForRecords({ ...records, bardLines: 10 }, {})).toEqual(['bard']);
    expect(packagesForRecords(records, days(6))).toEqual([]);
    expect(packagesForRecords(records, days(7))).toEqual(['daily-regular']);
  });
});

describe('round judges', () => {
  it('no-reveal needs a finished round without a single reveal', () => {
    expect(packagesForClassic({ reveals: 0, finished: 20, length: 20 })).toEqual(['no-reveal']);
    expect(packagesForClassic({ reveals: 1, finished: 20, length: 20 })).toEqual([]);
    expect(packagesForClassic({ reveals: 0, finished: 12, length: 20 })).toEqual([]);
  });

  it('blitz, party and daily thresholds', () => {
    expect(packagesForBlitz(19)).toEqual([]);
    expect(packagesForBlitz(20)).toEqual(['blitz-20']);
    expect(packagesForParty(3)).toEqual([]);
    expect(packagesForParty(4)).toEqual(['party-host']);
    expect(packagesForDaily(9)).toEqual([]);
    expect(packagesForDaily(10)).toEqual(['daily-perfect']);
  });
});

describe('packagesForLearn', () => {
  const subjects = [ELEMENTS, ...CAPITALS];

  it('earns nothing from an empty store', () => {
    expect(packagesForLearn({}, subjects)).toEqual([]);
  });

  it('both-ways needs a column pair mastered in both directions', () => {
    expect(MASTERED).toBe(0.8);
    const oneWay: LearnStore = boxed(ELEMENTS, 'Element', 'Symbol', 5);
    expect(packagesForLearn(oneWay, [ELEMENTS])).not.toContain('both-ways');
    const bothWays: LearnStore = { ...oneWay, ...boxed(ELEMENTS, 'Symbol', 'Element', 5) };
    expect(packagesForLearn(bothWays, [ELEMENTS])).toContain('both-ways');
    const almost: LearnStore = { ...oneWay, ...boxed(ELEMENTS, 'Symbol', 'Element', 3) };
    expect(packagesForLearn(almost, [ELEMENTS])).not.toContain('both-ways');
  });

  it('capital-tourist needs the headline direction of all five capitals subjects', () => {
    const all = Object.assign({}, ...CAPITALS.map((s) => boxed(s, 'Country', 'Capital', 4)));
    expect(packagesForLearn(all, CAPITALS)).toEqual(['capital-tourist']);
    const fourOnly = Object.assign(
      {},
      ...CAPITALS.slice(1).map((s) => boxed(s, 'Country', 'Capital', 5)),
    );
    expect(packagesForLearn(fourOnly, CAPITALS)).toEqual([]);
    expect(packagesForLearn(all, [ELEMENTS])).toEqual([]);
  });

  it('periodic needs mastery and every element answered right at least once', () => {
    const mastered = boxed(ELEMENTS, 'Element', 'Symbol', 5);
    expect(packagesForLearn(mastered, [ELEMENTS])).toEqual(['periodic']);
    const neverRight = boxed(ELEMENTS, 'Element', 'Symbol', 5, 0);
    expect(packagesForLearn(neverRight, [ELEMENTS])).toEqual([]);
    expect(packagesForLearn(boxed(ELEMENTS, 'Element', 'Symbol', 2), [ELEMENTS])).toEqual([]);
  });
});

describe('xpEventsForRound', () => {
  const total = (events: { xp: number }[]) => events.reduce((sum, event) => sum + event.xp, 0);

  it('gives the documented milestones', () => {
    expect(xpEventsForRound('classic', { rights: 18, percent: 90 })).toEqual([
      { id: 'sharp-round', xp: 10 },
    ]);
    expect(xpEventsForRound('classic', { rights: 18, percent: 89 })).toEqual([]);
    expect(xpEventsForRound('blitz', { rights: 4 })).toEqual([]);
    expect(xpEventsForRound('blitz', { rights: 9 })).toEqual([{ id: 'blitz-run', xp: 9 }]);
    expect(xpEventsForRound('blitz', { rights: 40 })).toEqual([{ id: 'blitz-run', xp: 15 }]);
    expect(xpEventsForRound('learn', { rights: 30 })).toEqual([{ id: 'learned', xp: 10 }]);
    expect(xpEventsForRound('learn', { rights: 4 })).toEqual([]);
    expect(xpEventsForRound('party', { rights: 0 })).toEqual([{ id: 'party', xp: 5 }]);
    expect(xpEventsForRound('daily', { rights: 7 })).toEqual([{ id: 'daily-ten', xp: 6 }]);
    expect(xpEventsForRound('daily', { rights: 10, perfect: true })).toEqual([
      { id: 'daily-ten', xp: 6 },
      { id: 'daily-perfect', xp: 10 },
    ]);
  });

  it('keeps every event within 3 to 15 XP and a round within 25', () => {
    const kinds = ['classic', 'learn', 'blitz', 'party', 'daily'] as const;
    for (const kind of kinds) {
      for (const rights of [0, 5, 10, 25, 200]) {
        const events = xpEventsForRound(kind, { rights, percent: 100, perfect: true });
        for (const event of events) expect(event.xp).toBeGreaterThanOrEqual(3);
        for (const event of events) expect(event.xp).toBeLessThanOrEqual(15);
        expect(total(events)).toBeLessThanOrEqual(25);
      }
    }
  });
});
