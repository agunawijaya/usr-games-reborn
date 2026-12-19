import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { locateGlorkz } from '../../tools/extract-glorkz.ts';
import { parseGlorkz } from '../../tools/glorkz-parser.ts';
import * as data from './index.ts';

const {
  actionDefaults,
  classMessages,
  conditionBitLocations,
  hints,
  locationConditionMasks,
  longDescriptions,
  magicMessages,
  messages,
  objectLocations,
  objects,
  shortDescriptions,
  travel,
  vocabulary,
} = data;

const LOCATION_COUNT = 140; // locations 1..140; LOCSIZ is 141
const SHORT_DESCRIPTION_COUNT = 65;
const TRAVEL_LOCATION_COUNT = 140;
const TRAVEL_ENTRY_COUNT = 741;
/** 299 words in glorkz, less the one swear word the extractor leaves out. */
const VOCABULARY_COUNT = 298;
const OBJECT_COUNT = 53;
const OBJECT_PLACEMENT_COUNT = 55;
const MESSAGE_COUNT = 199;
const HIGHEST_MESSAGE = 202;
const ACTION_DEFAULT_COUNT = 31;
const CONDITION_BIT_COUNT = 10;
const CONDITIONED_LOCATION_COUNT = 53;
const CLASS_RANK_COUNT = 9;
const HINT_COUNT = 8;
const MAGIC_MESSAGE_COUNT = 32;
const FIRST_TREASURE = 50;
const LAST_TREASURE = 64;
const SPECIAL_MOTION_CODES = [301, 302, 303];

const count = (table: object): number => Object.keys(table).length;
const numericKeys = (table: object): number[] => Object.keys(table).map(Number);

describe('long and short descriptions', () => {
  it('has a long description for every location 1..140', () => {
    expect(count(longDescriptions)).toBe(LOCATION_COUNT);
    for (let location = 1; location <= LOCATION_COUNT; location += 1) {
      expect(longDescriptions[location], `location ${location}`).toBeDefined();
    }
  });

  it('leaves only location 31 silent, as the original does', () => {
    const silent = numericKeys(longDescriptions).filter((key) => longDescriptions[key] === '');
    expect(silent).toEqual([31]);
  });

  it('has the pinned number of short descriptions, all for known locations', () => {
    expect(count(shortDescriptions)).toBe(SHORT_DESCRIPTION_COUNT);
    for (const location of numericKeys(shortDescriptions)) {
      expect(longDescriptions[location], `location ${location}`).toBeDefined();
    }
  });

  it('ends every printed line with a newline', () => {
    for (const text of Object.values(longDescriptions)) {
      expect(text === '' || text.endsWith('\n')).toBe(true);
    }
  });
});

describe('travel table', () => {
  const entries = Object.values(travel).flat();

  it('has the pinned counts and a row for every location', () => {
    expect(count(travel)).toBe(TRAVEL_LOCATION_COUNT);
    expect(entries).toHaveLength(TRAVEL_ENTRY_COUNT);
    for (let location = 1; location <= LOCATION_COUNT; location += 1) {
      expect(travel[location], `location ${location}`).toBeDefined();
    }
  });

  it('resolves every destination to a location, a special motion or a message', () => {
    for (const entry of entries) {
      if (entry.tloc <= 300) {
        const isDeathExit = entry.tloc === 0;
        expect(
          isDeathExit || longDescriptions[entry.tloc] !== undefined,
          `tloc ${entry.tloc}`,
        ).toBe(true);
      } else if (entry.tloc <= 500) {
        expect(SPECIAL_MOTION_CODES).toContain(entry.tloc);
      } else {
        expect(messages[entry.tloc - 500], `message ${entry.tloc - 500}`).toBeDefined();
      }
    }
  });
});

describe('vocabulary', () => {
  const wordsOfKind = (kind: number): number =>
    vocabulary.filter((entry) => Math.floor(entry.code / 1000) === kind).length;

  it('has the pinned count split across the four kinds', () => {
    expect(vocabulary).toHaveLength(VOCABULARY_COUNT);
    expect([0, 1, 2, 3].map(wordsOfKind)).toEqual([104, 85, 85, 24]);
  });

  it('holds words of at most five letters, the length the original compares', () => {
    for (const entry of vocabulary) expect(entry.word.length).toBeLessThanOrEqual(5);
  });

  it('knows the magic words', () => {
    const words = new Set(vocabulary.map((entry) => entry.word));
    for (const word of ['xyzzy', 'plugh', 'fee', 'fie', 'foe', 'foo']) {
      expect(words.has(word), word).toBe(true);
    }
    expect(words.has('plove')).toBe(true); // "plover" cut to five letters
  });
});

describe('objects', () => {
  it('has the pinned object count', () => {
    expect(count(objects)).toBe(OBJECT_COUNT);
  });

  it('names all fifteen treasures, objects 50 to 64', () => {
    for (let treasure = FIRST_TREASURE; treasure <= LAST_TREASURE; treasure += 1) {
      const object = objects[treasure];
      expect(object?.inventoryName, `object ${treasure}`).toBeTruthy();
      expect(object?.states[0], `object ${treasure} state 0`).toBeDefined();
    }
    expect(LAST_TREASURE - FIRST_TREASURE + 1).toBe(15);
  });

  it('places the objects it describes', () => {
    expect(count(objectLocations)).toBe(OBJECT_PLACEMENT_COUNT);
    for (const object of numericKeys(objects)) {
      expect(objectLocations[object], `object ${object}`).toBeDefined();
    }
  });
});

describe('messages', () => {
  it('has the pinned count and stays inside the original table', () => {
    expect(count(messages)).toBe(MESSAGE_COUNT);
    expect(Math.max(...numericKeys(messages))).toBe(HIGHEST_MESSAGE);
    expect(Math.max(...numericKeys(messages))).toBeLessThan(data.RTXSIZ);
  });

  it('maps every action verb default onto an existing message', () => {
    expect(count(actionDefaults)).toBe(ACTION_DEFAULT_COUNT);
    for (const message of Object.values(actionDefaults)) {
      expect(message === 0 || messages[message] !== undefined, `message ${message}`).toBe(true);
    }
  });

  it('keeps the welcome text byte for byte, including its tab-indented rule', () => {
    expect(messages[1]).toContain('\n\t\t\t      - - -\n');
  });
});

describe('conditions, ranks, hints and magic messages', () => {
  it('has the condition bit lists and per-location masks', () => {
    expect(count(conditionBitLocations)).toBe(CONDITION_BIT_COUNT);
    expect(count(locationConditionMasks)).toBe(CONDITIONED_LOCATION_COUNT);
    for (const location of numericKeys(locationConditionMasks)) {
      expect(longDescriptions[location], `location ${location}`).toBeDefined();
    }
  });

  it('has nine ranks with rising score limits ending at 9999', () => {
    expect(classMessages).toHaveLength(CLASS_RANK_COUNT);
    const limits = classMessages.map((rank) => rank.scoreLimit);
    expect(limits).toEqual([35, 100, 130, 200, 250, 300, 330, 349, 9999]);
    expect(classMessages.map((rank) => rank.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('has hints 2 to 9 whose messages exist', () => {
    expect(count(hints)).toBe(HINT_COUNT);
    expect(numericKeys(hints)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    for (const hint of Object.values(hints)) {
      expect(hint.questionMessage === 0 || messages[hint.questionMessage] !== undefined).toBe(true);
      expect(hint.hintMessage === 0 || messages[hint.hintMessage] !== undefined).toBe(true);
    }
  });

  it('has the magic messages inside the original table', () => {
    expect(count(magicMessages)).toBe(MAGIC_MESSAGE_COUNT);
    expect(Math.max(...numericKeys(magicMessages))).toBeLessThan(data.MAGSIZ);
  });
});

describe('generated modules against the original file', () => {
  const glorkzPath = locateGlorkz(undefined, process.env['ORIGINALS_DIR']);

  it.skipIf(!existsSync(glorkzPath))('equal a fresh parse of glorkz', () => {
    const fresh = parseGlorkz(readFileSync(glorkzPath, 'utf8'));
    expect({
      longDescriptions,
      shortDescriptions,
      travel,
      vocabulary,
      objects,
      messages,
      objectLocations,
      actionDefaults,
      conditionBitLocations,
      locationConditionMasks,
      classMessages,
      hints,
      magicMessages,
    }).toEqual(fresh);
  });
});
