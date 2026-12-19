import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { classMessages, longDescriptions, objects, shortDescriptions } from '../data/index.ts';
import { CLASSIC } from './rules.ts';
import { World } from './world.ts';

const expected = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'all-text.expected.txt'),
  'utf8',
);

/** The original printed every message through its own speak routines; so must the engine. */
function printEverything(): string {
  const world = new World(CLASSIC, { ran: () => 0 });
  const section = (title: string, speak: () => void): void => {
    world.print(`== ${title} ==\n`);
    speak();
  };
  for (let i = 1; i < 141; i++) {
    section(`long ${i}`, () => world.speakText(longDescriptions[i]));
  }
  for (let i = 1; i < 141; i++) {
    section(`short ${i}`, () => world.speakText(shortDescriptions[i]));
  }
  for (let i = 1; i < 205; i++) section(`message ${i}`, () => world.rspeak(i));
  for (let i = 1; i < 35; i++) section(`magic ${i}`, () => world.mspeak(i));
  for (const rank of classMessages) section(`class ${rank.rank}`, () => world.speakText(rank.text));
  for (let object = 1; object <= 100; object++) {
    if (objects[object] === undefined) continue;
    section(`object ${object} name`, () => world.pspeak(object, -1));
    for (let state = 0; state <= 9; state++) {
      section(`object ${object} state ${state}`, () => world.pspeak(object, state));
    }
  }
  return world.takeOutput();
}

describe('every message the data holds', () => {
  it('prints exactly what the original prints for it', () => {
    const actual = printEverything();
    const expectedLines = expected.split('\n');
    const actualLines = actual.split('\n');
    const firstDifference = expectedLines.findIndex((line, index) => line !== actualLines[index]);
    expect(
      firstDifference === -1
        ? null
        : {
            line: firstDifference,
            expected: expectedLines[firstDifference],
            actual: actualLines[firstDifference],
          },
    ).toBeNull();
    expect(actual).toBe(expected);
  });
});
