import { describe, expect, it } from 'vitest';
import type { GameContext, SaveSlot } from '@usr-games/kit';
import { startClassic, saveClassic } from '../engine/classic';
import { findDirection, tinySubject } from '../engine/testing/fixtures';
import {
  DEFAULT_PARTY_NAMES,
  DEFAULT_PREFS,
  DEFAULT_RECORDS,
  dailyFrom,
  learnFrom,
  openSaves,
  prefsFrom,
  recordsFrom,
  savedRoundFrom,
} from './saves';

const JUNK: unknown[] = [undefined, null, 7, 'text', [], true, () => 1];

describe('prefsFrom', () => {
  it('gives the defaults for junk and for nothing', () => {
    for (const junk of JUNK) expect(prefsFrom(junk)).toEqual(DEFAULT_PREFS());
    expect(prefsFrom({})).toEqual(DEFAULT_PREFS());
    expect(DEFAULT_PREFS().partyNames).toEqual(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
  });

  it('keeps valid values', () => {
    const prefs = {
      answerMode: 'choice',
      classicLength: 30,
      lastSubject: 'elements',
      lastAsk: 2,
      lastAnswer: 0,
      partyMode: 'typed',
      partyRounds: 8,
      partyNames: ['Ann', 'Bo', 'Cy', 'Di'],
      partyPlayers: 4,
      chatter: 'quiet',
    };
    expect(prefsFrom(prefs)).toEqual(prefs);
  });

  it('repairs out-of-range values one by one', () => {
    const repaired = prefsFrom({
      answerMode: 'shouting',
      classicLength: 25,
      lastSubject: '',
      lastAsk: -3,
      lastAnswer: 1.5,
      partyRounds: 4,
      partyPlayers: 9,
      chatter: 'loud',
      partyMode: 'typed',
    });
    expect(repaired).toEqual({ ...DEFAULT_PREFS(), partyMode: 'typed' });
  });

  it('trims names, cuts them to 12 characters and fills gaps with defaults', () => {
    const { partyNames } = prefsFrom({
      partyNames: ['  Ann  ', '', 5, 'A very long player name', 'extra'],
    });
    expect(partyNames).toEqual(['Ann', 'Player 2', 'Player 3', 'A very long']);
    expect(partyNames).toHaveLength(4);
    expect(prefsFrom({ partyNames: ['   '] }).partyNames).toEqual(DEFAULT_PARTY_NAMES);
  });
});

describe('recordsFrom', () => {
  it('gives the defaults for junk', () => {
    for (const junk of JUNK) expect(recordsFrom(junk)).toEqual(DEFAULT_RECORDS());
  });

  it('keeps valid numbers, floors fractions and drops negatives', () => {
    const records = recordsFrom({
      rights: 12.9,
      reversedRights: -4,
      forgiven: '3',
      bestClassicPercent: 250,
      bestBlitzScore: 40,
      bardLines: 3,
    });
    expect(records).toMatchObject({
      rights: 12,
      reversedRights: 0,
      forgiven: 0,
      bestClassicPercent: 100,
      bestBlitzScore: 40,
      bardLines: 3,
    });
  });

  it('keeps distinct quip ids only, and at most 500', () => {
    const ids = Array.from({ length: 600 }, (_, n) => `quip-${n}`);
    const records = recordsFrom({ quipsHeard: ['a', 'a', 'b', 4, '', null, ...ids] });
    expect(records.quipsHeard).toHaveLength(500);
    expect(records.quipsHeard.slice(0, 3)).toEqual(['a', 'b', 'quip-0']);
    expect(recordsFrom({ quipsHeard: 'nope' }).quipsHeard).toEqual([]);
  });
});

describe('learnFrom', () => {
  const card = { box: 2, due: '2026-12-07', seen: 3, right: 2 };

  it('gives an empty store for junk', () => {
    for (const junk of JUNK) expect(learnFrom(junk)).toEqual({});
  });

  it('keeps valid cards', () => {
    const store = { 'tiny:0>1': { a: card, b: { ...card, box: 0, right: 0, seen: 0 } } };
    expect(learnFrom(store)).toEqual(store);
  });

  it('drops invalid cards and directions left empty', () => {
    const store = learnFrom({
      'tiny:0>1': {
        good: card,
        highBox: { ...card, box: 6 },
        fractionalBox: { ...card, box: 1.5 },
        negativeSeen: { ...card, seen: -1 },
        moreRightThanSeen: { ...card, right: 4 },
        badDue: { ...card, due: 'tomorrow' },
        missing: { box: 1 },
        notACard: 'x',
      },
      'tiny:1>0': { bad: { ...card, due: 5 } },
      'tiny:2>0': 'junk',
    });
    expect(store).toEqual({ 'tiny:0>1': { good: card } });
  });
});

describe('dailyFrom', () => {
  const day = {
    number: 98,
    rights: 8,
    reversedRights: 3,
    seconds: 104,
    cells: [
      'typed',
      'typed',
      'choice',
      'wrong',
      'typed',
      'typed',
      'choice',
      'typed',
      'typed',
      'wrong',
    ],
  };

  it('gives an empty history for junk', () => {
    for (const junk of JUNK) expect(dailyFrom(junk)).toEqual({});
  });

  it('keeps valid days', () => {
    expect(dailyFrom({ '2026-12-05': day })).toEqual({ '2026-12-05': day });
  });

  it('drops malformed days and keys that are not dates', () => {
    const history = dailyFrom({
      '2026-12-05': day,
      '2026-12-06': { ...day, cells: day.cells.slice(0, 9) },
      '2026-12-07': { ...day, cells: [...day.cells.slice(0, 9), 'maybe'] },
      '2026-12-08': { ...day, number: 'x' },
      '2026-12-09': 'junk',
      today: day,
    });
    expect(Object.keys(history)).toEqual(['2026-12-05']);
  });

  it('clamps counts into range', () => {
    const repaired = dailyFrom({ '2026-12-05': { ...day, rights: 99, seconds: -5 } });
    expect(repaired['2026-12-05']).toMatchObject({ rights: 10, seconds: 0 });
  });
});

describe('savedRoundFrom', () => {
  const direction = findDirection(tinySubject(), 'Country', 'Capital');
  const state = saveClassic(
    startClassic(direction, 'save', { mode: 'typed', length: 20, tutorial: false }),
  );
  const round = { subject: 'tiny', ask: 0, answer: 1, state, savedAt: '2026-12-05T10:00:00Z' };

  it('is null for junk and for the wrong shape', () => {
    for (const junk of JUNK) expect(savedRoundFrom(junk)).toBeNull();
    expect(savedRoundFrom({ ...round, subject: 4 })).toBeNull();
    expect(savedRoundFrom({ ...round, ask: 'a' })).toBeNull();
    expect(savedRoundFrom({ ...round, state: null })).toBeNull();
    expect(savedRoundFrom({ ...round, state: { ...state, asked: 'x' } })).toBeNull();
    expect(savedRoundFrom({ ...round, state: { ...state, answered: [] } })).toBeNull();
  });

  it('keeps a valid round, through JSON as storage would', () => {
    expect(savedRoundFrom(JSON.parse(JSON.stringify(round)))).toEqual(round);
  });

  it('repairs a missing timestamp', () => {
    expect(savedRoundFrom({ ...round, savedAt: undefined })?.savedAt).toBe('');
  });
});

describe('openSaves', () => {
  it('opens one slot per concern, each at version 1, with matching defaults', () => {
    const opened: { key: string; version: number; defaults: () => unknown }[] = [];
    const context = {
      save: (options: { key: string; version: number; defaults: () => unknown }) => {
        opened.push(options);
        return {} as SaveSlot<unknown>;
      },
    } as unknown as Pick<GameContext, 'save'>;
    openSaves(context);
    expect(opened.map(({ key, version }) => [key, version])).toEqual([
      ['prefs', 1],
      ['records', 1],
      ['learn', 1],
      ['daily', 1],
      ['round', 1],
    ]);
    const defaults = Object.fromEntries(opened.map((slot) => [slot.key, slot.defaults()]));
    expect(defaults).toEqual({
      prefs: DEFAULT_PREFS(),
      records: DEFAULT_RECORDS(),
      learn: {},
      daily: {},
      round: null,
    });
  });
});
