import { createSaveSlot, memoryStorage, type KeyValueStorage } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { dailyDiceSetup } from '../engine/daily';
import { startGame } from '../engine/dice/game';
import { addStory, emptyAlbum } from '../modes/album';
import {
  dailyFrom,
  DEFAULT_PREFS,
  DEFAULT_RECORDS,
  openSaves,
  prefsFrom,
  pruneDaily,
  recordsFrom,
  type SavedGame,
  savedGameFrom,
} from './saves';

function opener(storage: KeyValueStorage) {
  return {
    save: <T>(options: { key: string; version: number; defaults: () => T }) =>
      createSaveSlot<T>({ storage, scope: 'pig', ...options }),
  };
}

const seats = [
  { kind: 'you', name: 'You' },
  { kind: 'animal', name: 'Clover', character: 'cow' },
] as const;

function gameInProgress(): SavedGame {
  const setup = dailyDiceSetup();
  return {
    state: startGame(setup),
    seats: seats.map((seat) => ({ ...seat })),
    seed: 'seed-1',
    savedAt: '2026-12-05T10:00:00.000Z',
  };
}

describe('prefs', () => {
  it('start with the defaults', () => {
    expect(prefsFrom(undefined)).toEqual(DEFAULT_PREFS);
    expect(DEFAULT_PREFS).toMatchObject({
      game: 'latin',
      dialect: 'berkeley',
      drillPace: 'calm',
      gossipPace: 'lively',
      variant: 'standard',
      target: 100,
      opponents: ['cow'],
      extraHumans: 0,
      coach: true,
    });
  });

  it('repair junk field by field', () => {
    const prefs = prefsFrom({
      game: 'poker',
      dialect: 'hay',
      drillPace: 7,
      gossipPace: 'gentle',
      variant: 'big-pig',
      target: 75,
      opponents: ['fox', 'fox', 'dragon', 'hen', 'goat', 'cow'],
      extraHumans: 9,
      coach: 'yes',
    });
    expect(prefs).toEqual({
      game: 'latin',
      dialect: 'hay',
      drillPace: 'calm',
      gossipPace: 'gentle',
      variant: 'big-pig',
      target: 100,
      opponents: ['fox', 'hen', 'goat'],
      extraHumans: 0,
      coach: true,
    });
  });

  it('keeps you, your friends and the animals within four seats', () => {
    expect(prefsFrom({ opponents: ['cow'], extraHumans: 2 }).extraHumans).toBe(1);
    expect(prefsFrom({ opponents: ['cow', 'fox'], extraHumans: 1 }).extraHumans).toBe(1);
    expect(prefsFrom({ opponents: ['cow', 'fox', 'hen'], extraHumans: 1 }).extraHumans).toBe(0);
    expect(prefsFrom({ opponents: [], extraHumans: -3 })).toMatchObject({
      opponents: ['cow'],
      extraHumans: 0,
    });
  });
});

describe('records', () => {
  it('default to zero and drop negatives, fractions and strings', () => {
    expect(recordsFrom(null)).toEqual(DEFAULT_RECORDS());
    const records = recordsFrom({
      decoded: 12.7,
      encoded: -4,
      quDecoded: 'ten',
      dialectsFinished: { yay: 3, hay: Infinity },
      bestRush: { decode: 14 },
    });
    expect(records.decoded).toBe(12);
    expect(records.encoded).toBe(0);
    expect(records.quDecoded).toBe(0);
    expect(records.dialectsFinished).toEqual({ berkeley: 0, yay: 3, hay: 0 });
    expect(records.bestRush).toEqual({ decode: 14, encode: 0 });
  });
});

describe('daily', () => {
  it('keeps good days and drops junk', () => {
    const history = dailyFrom({
      gossip: {
        '2026-12-05': { right: 9, of: 10, seconds: 112 },
        'not-a-day': { right: 1, of: 1, seconds: 1 },
        '2026-12-04': 'oops',
      },
      dice: { '2026-12-05': { won: true, you: 100, cow: 87 }, '2026-12-03': { won: 'yes' } },
    });
    expect(history.gossip).toEqual({ '2026-12-05': { right: 9, of: 10, seconds: 112 } });
    expect(history.dice).toEqual({ '2026-12-05': { won: true, you: 100, cow: 87 } });
  });

  it('prune to the last 60 days', () => {
    const gossip = (right: number) => ({ right, of: 10, seconds: 60 });
    const history = {
      gossip: {
        '2026-12-05': gossip(1),
        '2026-10-07': gossip(2),
        '2026-10-06': gossip(3),
        '2026-06-01': gossip(4),
      },
      dice: {},
    };
    expect(Object.keys(dailyFrom(history).gossip).sort()).toEqual(['2026-10-07', '2026-12-05']);
    expect(Object.keys(pruneDaily(history, '2026-12-10').gossip)).toEqual(['2026-12-05']);
  });
});

describe('saved game', () => {
  it('survives a trip through JSON', () => {
    const game = gameInProgress();
    expect(savedGameFrom(JSON.parse(JSON.stringify(game)))).toEqual(game);
  });

  it('is dropped when it is not a game in progress', () => {
    const game = gameInProgress();
    expect(savedGameFrom(null)).toBeNull();
    expect(savedGameFrom({ ...game, state: { ...game.state, scores: [1] } })).toBeNull();
    expect(savedGameFrom({ ...game, state: { ...game.state, winner: 0 } })).toBeNull();
    expect(savedGameFrom({ ...game, state: { ...game.state, turnRolls: [[7]] } })).toBeNull();
    expect(savedGameFrom({ ...game, state: { ...game.state, variant: 'war' } })).toBeNull();
    expect(savedGameFrom({ ...game, seats: [game.seats[0]] })).toBeNull();
    expect(
      savedGameFrom({ ...game, seats: [game.seats[0], { kind: 'animal', name: 'x' }] }),
    ).toBeNull();
  });

  it('trims long names', () => {
    const game = gameInProgress();
    const loaded = savedGameFrom({
      ...game,
      seats: [{ kind: 'you', name: `  ${'W'.repeat(60)} ` }, game.seats[1]],
    });
    expect(loaded?.seats[0]!.name).toHaveLength(24);
  });
});

describe('openSaves', () => {
  it('gives defaults on an empty device', () => {
    const saves = openSaves(opener(memoryStorage()));
    expect(saves.prefs.load()).toEqual(DEFAULT_PREFS);
    expect(saves.records.load()).toEqual(DEFAULT_RECORDS());
    expect(saves.album.load()).toEqual(emptyAlbum());
    expect(saves.daily.load()).toEqual({ gossip: {}, dice: {} });
    expect(saves.game.load()).toBeNull();
  });

  it('round-trips every slot through memory storage', () => {
    const storage = memoryStorage();
    const saves = openSaves(opener(storage));
    saves.prefs.update((p) => ({ ...p, dialect: 'yay', opponents: ['fox', 'hen'] }));
    saves.records.update((r) => ({ ...r, decoded: 5 }));
    const story = {
      key: 'hat:fox',
      title: 'The missing hat',
      object: 'hat',
      culprit: 'fox',
      date: '2026-12-05',
      right: 4,
      of: 5,
      daily: true,
    } as const;
    saves.album.update((a) => addStory(a, story));
    saves.daily.save({ gossip: { '2026-12-05': { right: 9, of: 10, seconds: 112 } }, dice: {} });
    saves.game.save(gameInProgress());

    const again = openSaves(opener(storage));
    expect(again.prefs.load()).toMatchObject({ dialect: 'yay', opponents: ['fox', 'hen'] });
    expect(again.records.load().decoded).toBe(5);
    expect(again.album.load().stories).toEqual([story]);
    expect(again.daily.load().gossip['2026-12-05']!.right).toBe(9);
    expect(again.game.load()).toEqual(gameInProgress());
    for (const key of storage.keys()) expect(key.startsWith('usr-games:pig:')).toBe(true);
  });

  it('repairs a damaged save instead of failing', () => {
    const storage = memoryStorage();
    storage.setItem(
      'usr-games:pig:prefs',
      JSON.stringify({ v: 1, savedAt: '', data: { dialect: 'klingon', target: 50 } }),
    );
    storage.setItem('usr-games:pig:records', '{not json');
    const saves = openSaves(opener(storage));
    expect(saves.prefs.load()).toMatchObject({ dialect: 'berkeley', target: 50 });
    expect(saves.records.load()).toEqual(DEFAULT_RECORDS());
  });
});
