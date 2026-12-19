import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Adventure, CLASSIC } from './index.ts';
import type { RandomSource } from './index.ts';

const fixtureDirectory = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

/** Replays the original's logged random numbers and complains at the first request that differs. */
class ReplayedRandom implements RandomSource {
  private next = 0;

  constructor(private readonly logged: readonly { range: number; result: number }[]) {}

  ran(range: number): number {
    const entry = this.logged[this.next];
    if (entry === undefined) {
      throw new Error(
        `engine asked for random number ${this.next + 1} (range ${range}); the original asked for only ${this.logged.length}`,
      );
    }
    if (entry.range !== range) {
      throw new Error(
        `random number ${this.next + 1}: engine asked range ${range}, original asked range ${entry.range}`,
      );
    }
    this.next++;
    return entry.result;
  }

  get used(): number {
    return this.next;
  }
}

function readLines(name: string): string[] {
  const text = readFileSync(join(fixtureDirectory, name), 'utf8');
  return text === '' ? [] : text.replace(/\n$/, '').split('\n');
}

function readLogged(name: string): { range: number; result: number }[] {
  return readLines(name).map((line) => {
    const [range, result] = line.split(' ').map(Number);
    return { range: range ?? 0, result: result ?? 0 };
  });
}

const scripts = readdirSync(fixtureDirectory)
  .filter((file) => file.endsWith('.commands.txt'))
  .map((file) => file.replace('.commands.txt', ''))
  .sort();

describe('the Classic engine against the original program', () => {
  it('has fixtures to compare with', () => {
    expect(scripts.length).toBeGreaterThanOrEqual(5);
  });

  for (const name of scripts) {
    it(`prints exactly what the original prints: ${name}`, () => {
      const commands = readLines(`${name}.commands.txt`);
      const expected = readFileSync(join(fixtureDirectory, `${name}.expected.txt`), 'utf8');
      const random = new ReplayedRandom(readLogged(`${name}.random.txt`));
      const game = new Adventure({ rules: CLASSIC, random });

      let transcript = game.begin().text;
      let awaiting = game.view().awaiting;
      for (const line of commands) {
        if (awaiting === 'ended') break;
        const turn = game.input(line);
        transcript += turn.text;
        awaiting = turn.awaiting;
      }

      expect(transcript).toBe(expected);
      expect(awaiting).toBe('ended');
      expect(random.used).toBe(readLogged(`${name}.random.txt`).length);
    });
  }
});
