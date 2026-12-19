import { describe, expect, it } from 'vitest';
import { testSaga } from './economy-fixtures';
import { MIGRATIONS, parseSaga, SAVE_VERSION, serializeSaga } from './save';

describe('save', () => {
  it('round trips a saga', () => {
    const state = testSaga();
    expect(parseSaga(serializeSaga(state))).toEqual(state);
  });

  it('stamps the current version', () => {
    expect(SAVE_VERSION).toBe(5);
    expect(JSON.parse(serializeSaga({ ...testSaga(), version: 0 })).version).toBe(5);
  });

  it('returns null for corrupt or misshapen text', () => {
    expect(parseSaga('{ not json')).toBeNull();
    expect(parseSaga('[]')).toBeNull();
    expect(parseSaga('{"version":1}')).toBeNull();
    const broken = JSON.parse(serializeSaga(testSaga()));
    broken.hero.gold = 'lots';
    expect(parseSaga(JSON.stringify(broken))).toBeNull();
    const noRng = JSON.parse(serializeSaga(testSaga()));
    noRng.rng = [1, 2];
    expect(parseSaga(JSON.stringify(noRng))).toBeNull();
  });

  it('migrates version 0: holyWater becomes springWater and goldFound appears', () => {
    const old = JSON.parse(serializeSaga(testSaga())) as {
      hero: Record<string, unknown>;
      stats: Record<string, unknown>;
      version: number;
    };
    old.version = 0;
    old.hero.holyWater = 4;
    delete old.hero.springWater;
    delete old.stats.goldFound;
    const state = parseSaga(JSON.stringify(old));
    expect(state).not.toBeNull();
    expect(state!.version).toBe(SAVE_VERSION);
    expect(state!.hero.springWater).toBe(4);
    expect('holyWater' in state!.hero).toBe(false);
    expect(state!.stats.goldFound).toBe(0);
    expect(typeof MIGRATIONS[0]).toBe('function');
  });

  it('migrates version 1: no creature has been evaded and the gentle picks are empty', () => {
    const old = JSON.parse(serializeSaga(testSaga())) as Record<string, unknown>;
    old.version = 1;
    delete old.evaded;
    delete old.gentle;
    delete old.realm;
    const state = parseSaga(JSON.stringify(old));
    expect(state).not.toBeNull();
    expect(state!.version).toBe(SAVE_VERSION);
    expect(state!.evaded).toEqual([]);
    expect(state!.gentle).toEqual({});
    expect(typeof MIGRATIONS[1]).toBe('function');
  });

  it('migrates version 2: a realm is made from the saga seed and brought up to the clock', () => {
    const base = testSaga();
    base.clock = { day: 6, hour: 12 };
    const old = JSON.parse(serializeSaga(base)) as Record<string, unknown>;
    old.version = 2;
    delete old.realm;
    const state = parseSaga(JSON.stringify(old));
    expect(state).not.toBeNull();
    expect(state!.version).toBe(SAVE_VERSION);
    expect(state!.realm.seed).toBe('fixture');
    expect(state!.realm.rivals.length).toBeGreaterThanOrEqual(8);
    expect(state!.realm.day).toBe(6);
    expect(state!.realm.known).toEqual({});
    expect(parseSaga(JSON.stringify(old))).toEqual(state);
    expect(typeof MIGRATIONS[2]).toBe('function');
  });

  it('migrates version 3: the realm gains an empty throne, a pot and the Grail from the seed', () => {
    const old = JSON.parse(serializeSaga(testSaga())) as {
      version: number;
      realm: Record<string, unknown>;
    };
    old.version = 3;
    for (const key of [
      'throne',
      'throneHistory',
      'taxPot',
      'taxLedger',
      'voids',
      'decrees',
      'grail',
      'banished',
    ]) {
      delete old.realm[key];
    }
    const state = parseSaga(JSON.stringify(old));
    expect(state).not.toBeNull();
    expect(state!.version).toBe(SAVE_VERSION);
    expect(state!.realm.throne.ruler).toBeNull();
    expect(state!.realm.taxPot).toBe(0);
    expect(state!.realm.voids).toEqual([]);
    expect(state!.realm.grail).toEqual(testSaga().realm.grail);
    expect(typeof MIGRATIONS[3]).toBe('function');
  });

  it('rejects a save whose realm is missing or misshapen', () => {
    const broken = JSON.parse(serializeSaga(testSaga()));
    delete broken.realm;
    expect(parseSaga(JSON.stringify(broken))).toBeNull();
    const bad = JSON.parse(serializeSaga(testSaga()));
    bad.realm.rivals[0].mind.rng = [1];
    expect(parseSaga(JSON.stringify(bad))).toBeNull();
  });

  it('leaves saves from a newer version alone', () => {
    const future = JSON.parse(serializeSaga(testSaga()));
    future.version = SAVE_VERSION + 1;
    expect(parseSaga(JSON.stringify(future))).toBeNull();
  });
});

describe('save versions', () => {
  it('refuses a saga from a future version without touching it', () => {
    const future = JSON.stringify({
      ...JSON.parse(serializeSaga(testSaga())),
      version: SAVE_VERSION + 1,
    });
    expect(parseSaga(future)).toBeNull();
  });
});
