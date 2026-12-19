import { describe, expect, it } from 'vitest';
import {
  BANISHED_BY_LIGHTBEARER,
  HALL_LIMIT,
  addToHall,
  emptyHall,
  hallEntriesFromRealm,
  parseHall,
  personalityOfRecord,
  recordOf,
  type HallOfHeroes,
  type HallRecord,
} from './hall';
import { testHero, testSaga } from './economy-fixtures';
import { createRealm, HERO } from './rivals';
import { newSaga } from './saga';
import { banishRival } from './titles';

const FIXED_HALL: HallOfHeroes = {
  version: 1,
  records: [
    { ...recordOf(testSaga(testHero({ name: 'Maren', classId: 'elf' }))), id: 'a' },
    { ...recordOf(testSaga(testHero({ name: 'Doran', classId: 'dwarf' }))), id: 'b' },
    { ...recordOf(testSaga(testHero({ name: 'Pell', classId: 'mage' }))), id: 'c' },
  ],
};

function recordNamed(id: string, overrides: Partial<HallRecord> = {}): HallRecord {
  return { ...recordOf(testSaga()), id, name: id, ...overrides };
}

describe('recordOf', () => {
  it('keeps the tale: numbers, ending, seed and a snapshot', () => {
    const state = testSaga(testHero({ name: 'Wren', level: 12, shadow: 0.4 }));
    state.stats = { ...state.stats, won: 9, witsWon: 3, helped: 6, farthestCircle: 5 };
    state.clock.day = 33;
    state.ended = { cause: 'Fell to a boar in the Ember Wood.', day: 33 };
    const record = recordOf(state);
    expect(record).toMatchObject({
      name: 'Wren',
      classId: 'fighter',
      level: 12,
      days: 33,
      farthestRing: 'ember-wood',
      fightsWon: 9,
      witsWon: 3,
      helped: 6,
      shadow: 0.4,
      ending: 'Fell to a boar in the Ember Wood.',
      endedDay: 33,
      realmSeed: 'fixture',
      titles: { highest: 'none', ruled: false },
    });
    expect(record.adventurer.level).toBe(12);
    expect(JSON.parse(JSON.stringify(record))).toEqual(record);
  });

  it('says retired when no fall ended the tale, and lets the caller name an ending', () => {
    expect(recordOf(testSaga()).ending).toBe('retired');
    expect(recordOf(testSaga(), 'laid down the sword').ending).toBe('laid down the sword');
  });

  it('remembers the highest title and whether the hero ever ruled', () => {
    const state = testSaga(testHero({ title: 'former-lightbearer' }));
    state.realm.throneHistory.push({ day: 4, from: null, to: HERO });
    expect(recordOf(state).titles).toEqual({ highest: 'former-lightbearer', ruled: true });
    expect(recordOf(testSaga(testHero({ title: 'sage' }))).titles).toEqual({
      highest: 'sage',
      ruled: false,
    });
  });
});

describe('the hall', () => {
  it('adds a record once, however often it is offered', () => {
    const record = recordNamed('x');
    const once = addToHall(emptyHall(), record);
    expect(addToHall(once, record)).toBe(once);
    expect(once.records).toHaveLength(1);
  });

  it('keeps at most 50, dropping the oldest plain record first', () => {
    let hall = emptyHall();
    for (let n = 0; n < HALL_LIMIT + 5; n++) hall = addToHall(hall, recordNamed(`r${n}`));
    expect(hall.records).toHaveLength(HALL_LIMIT);
    expect(hall.records[0]!.id).toBe('r5');
    expect(hall.records.at(-1)!.id).toBe(`r${HALL_LIMIT + 4}`);
  });

  it('keeps Lightbearer and ruler records over plain ones when trimming', () => {
    let hall = addToHall(
      emptyHall(),
      recordNamed('light', { titles: { highest: 'lightbearer', ruled: true } }),
    );
    hall = addToHall(hall, recordNamed('king', { titles: { highest: 'ruler', ruled: true } }));
    for (let n = 0; n < HALL_LIMIT + 10; n++) hall = addToHall(hall, recordNamed(`plain${n}`));
    const ids = hall.records.map((record) => record.id);
    expect(ids).toHaveLength(HALL_LIMIT);
    expect(ids).toContain('light');
    expect(ids).toContain('king');
    expect(ids).not.toContain('plain0');
  });

  it('never drops the highest-ranked record even when every record is of the same rank or older', () => {
    let hall = addToHall(
      emptyHall(),
      recordNamed('light', { titles: { highest: 'lightbearer', ruled: false } }),
    );
    for (let n = 0; n < HALL_LIMIT + 3; n++) {
      hall = addToHall(
        hall,
        recordNamed(`king${n}`, { titles: { highest: 'ruler', ruled: true } }),
      );
    }
    expect(hall.records.map((record) => record.id)).toContain('light');
  });

  it('parses its own saves, rejects other versions and skips damaged records', () => {
    expect(parseHall(JSON.parse(JSON.stringify(FIXED_HALL)))).toEqual(FIXED_HALL);
    expect(parseHall({ version: 2, records: [] })).toBeNull();
    expect(parseHall(null)).toBeNull();
    expect(parseHall({ version: 1, records: 'no' })).toBeNull();
    const damaged = { version: 1, records: [FIXED_HALL.records[0], { id: 'bad' }] };
    expect(parseHall(damaged)!.records).toHaveLength(1);
  });
});

describe('the personality of a past hero', () => {
  const base = recordNamed('p');
  const play = (overrides: Partial<HallRecord>) => personalityOfRecord({ ...base, ...overrides });

  it('maps how they were played', () => {
    expect(play({ shadow: 1 })).toBe('scheming');
    expect(play({ shadow: 3, helped: 9 })).toBe('scheming');
    expect(play({ helped: 5, shadow: 0.1 })).toBe('kindly');
    expect(play({ helped: 5, shadow: 0.5 })).toBe('honourable');
    expect(play({ fightsWon: 30, shadow: 0 })).toBe('proud');
    expect(play({ fightsWon: 30, shadow: 0.5 })).toBe('reckless');
    expect(play({ fightsWon: 4, helped: 1 })).toBe('wandering');
  });
});

describe('returning heroes', () => {
  const SEEDS = Array.from({ length: 20 }, (_, n) => `return-${n}`);
  const hall: HallOfHeroes = {
    version: 1,
    records: [
      recordNamed('hero-a', {
        name: 'Maren',
        classId: 'elf',
        helped: 7,
        shadow: 0,
        titles: { highest: 'ruler', ruled: true },
      }),
      recordNamed('hero-b', { name: 'Doran', classId: 'dwarf', shadow: 2 }),
      recordNamed('hero-c', { name: 'Pell', classId: 'mage', fightsWon: 40, level: 90 }),
    ],
  };

  it.each(SEEDS)(
    '%s: the same seed and hall give the same realm, with at most two past heroes',
    (seed) => {
      const realm = createRealm(seed, undefined, hall.records);
      expect(createRealm(seed, undefined, hall.records)).toEqual(realm);
      const back = realm.rivals.filter((rival) => rival.mind.returning);
      expect(back).toHaveLength(2);
      expect(realm.rivals.length).toBeGreaterThanOrEqual(8);
      expect(realm.rivals.length).toBeLessThanOrEqual(12);
    },
  );

  it('gives one seat when the hall has one record, and changes nothing for an empty hall', () => {
    const one = createRealm('solo', undefined, [hall.records[0]!]);
    expect(one.rivals.filter((rival) => rival.mind.returning)).toHaveLength(1);
    expect(createRealm('solo', undefined, [])).toEqual(createRealm('solo'));
    expect(newSaga('solo', testHero(), 'saga', emptyHall()).realm).toEqual(createRealm('solo'));
  });

  it('keeps name, class, look and a title note, with the original start numbers', () => {
    for (const seed of SEEDS) {
      const realm = createRealm(seed, undefined, hall.records);
      for (const rival of realm.rivals.filter((entry) => entry.mind.returning)) {
        const record = hall.records.find((entry) => entry.id === rival.mind.returning!.recordId)!;
        expect(rival.adventurer.name).toBe(record.name);
        expect(rival.adventurer.classId).toBe(record.classId);
        expect(rival.adventurer.look).toEqual(record.look);
        expect(rival.mind.returning!.ruled).toBe(record.titles.ruled);
        expect(rival.adventurer.level).toBeLessThan(20);
        expect(rival.adventurer.title).toBe('none');
        expect(rival.mind.personality).toBe(personalityOfRecord(record));
      }
    }
  });

  it('starts with one faint memory of the person', () => {
    const realm = createRealm('memory', undefined, hall.records);
    for (const rival of realm.rivals.filter((entry) => entry.mind.returning)) {
      expect(rival.mind.memories).toEqual([{ kind: 'greeted', weight: 0.4, day: 1, about: HERO }]);
    }
    for (const rival of realm.rivals.filter((entry) => !entry.mind.returning)) {
      expect(rival.mind.memories).toEqual([]);
    }
  });

  it('newSaga hands the hall to the realm', () => {
    const state = newSaga('with-hall', testHero(), 'saga', hall);
    expect(state.realm.rivals.filter((rival) => rival.mind.returning)).toHaveLength(2);
  });
});

describe('banished rivals', () => {
  it('become records tagged as banished by the Lightbearer', () => {
    const state = testSaga();
    const id = state.realm.rivals[2]!.adventurer.id;
    const name = state.realm.rivals[2]!.adventurer.name;
    banishRival({ hero: state.hero, realm: state.realm, day: 1, heroWord: 'King' }, id);
    const entries = hallEntriesFromRealm(state);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      name,
      ending: BANISHED_BY_LIGHTBEARER,
      realmSeed: 'fixture',
    });
    expect(parseHall({ version: 1, records: entries })!.records).toHaveLength(1);
  });
});
