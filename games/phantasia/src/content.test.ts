import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The all-ages and naming guard: names from the original's setting that are not ours to use, and
 * the two insult words we dropped, must not appear in any shipped source file.
 */
const BANNED = [
  'Smeagol',
  'Shelob',
  'Smaug',
  'Scatha',
  'Saruman',
  'Balrog',
  'Nazgul',
  'Ungoliant',
  'Wormtongue',
  'Morgoth',
  'Crebain',
  'Warg',
  'Valar',
  'Palantir',
  'Mordor',
  'Gondor',
  'Anorien',
  'Succubus',
  'Tolkien',
  'Dark Lord',
  'idiot',
  'moron',
];

const SOURCE_ROOT = dirname(fileURLToPath(import.meta.url));

function shippedFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return shippedFiles(path);
    return name.endsWith('.test.ts') ? [] : [path];
  });
}

function wholeWord(word: string): RegExp {
  return new RegExp(`(?<![A-Za-z0-9_])${word.replace(' ', '\\s+')}(?![A-Za-z0-9_])`, 'i');
}

describe('shipped source stays clear of names we may not use', () => {
  const files = shippedFiles(SOURCE_ROOT);
  // Read once: the folder sits on a slow shared drive, and every word checks every file.
  const texts = files.map((file) => ({ file, text: readFileSync(file, 'utf8') }));

  it('finds the source files it is meant to check', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(BANNED)('no file contains "%s"', (word) => {
    const pattern = wholeWord(word);
    const offenders = texts.filter(({ text }) => pattern.test(text)).map(({ file }) => file);
    expect(offenders).toEqual([]);
  });
});
