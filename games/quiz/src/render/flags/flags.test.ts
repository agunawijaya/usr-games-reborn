import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AFRICA, AFRICA_SKIPPED } from './africa';
import { AMERICAS, AMERICAS_SKIPPED } from './americas';
import type { FlagRecipes, SkippedFlags } from './art';
import { ASIA, ASIA_SKIPPED } from './asia';
import { EUROPE, EUROPE_SKIPPED } from './europe';
import { OCEANIA, OCEANIA_SKIPPED } from './oceania';

const REGIONS: readonly [string, FlagRecipes, SkippedFlags][] = [
  ['europe', EUROPE, EUROPE_SKIPPED],
  ['africa', AFRICA, AFRICA_SKIPPED],
  ['americas', AMERICAS, AMERICAS_SKIPPED],
  ['asia', ASIA, ASIA_SKIPPED],
  ['oceania', OCEANIA, OCEANIA_SKIPPED],
];

const ALLOWED_TAGS = new Set(['rect', 'circle', 'ellipse', 'polygon', 'path', 'g', 'text']);
const COLOUR = /^#[0-9a-f]{6}$/;

/** The flag codes a capitals bank asks about: the last cell of each row that has one. */
function bankCodes(region: string): string[] {
  const text = readFileSync(new URL(`../../banks/capitals-${region}.txt`, import.meta.url), 'utf8');
  const codes: string[] = [];
  for (const line of text.split('\n')) {
    if (/^\s*(#|@|$)/.test(line)) continue;
    const cells = line.replace(/#.*$/, '').split(':');
    const code = cells[cells.length - 1]?.trim() ?? '';
    if (code) codes.push(code);
  }
  return codes;
}

function tagsOf(body: string): { name: string; attributes: string }[] {
  return [...body.matchAll(/<(\/?)([a-z]+)([^>]*)>/g)]
    .filter((match) => match[1] === '')
    .map((match) => ({ name: match[2]!, attributes: match[3]! }));
}

describe.each(REGIONS)('flags of %s', (region, recipes, skipped) => {
  const codes = bankCodes(region);

  it('accounts for every country in the bank: drawn, or skipped with a reason', () => {
    const missing = codes.filter((code) => !(code in recipes) && !(code in skipped));
    expect(missing).toEqual([]);
  });

  it('never both draws and skips a flag, and draws only flags the bank asks about', () => {
    expect(Object.keys(recipes).filter((code) => code in skipped)).toEqual([]);
    expect(Object.keys(recipes).filter((code) => !codes.includes(code))).toEqual([]);
    for (const reason of Object.values(skipped)) expect(reason.length).toBeGreaterThan(10);
  });

  it.each(Object.keys(recipes))('%s is well-formed SVG on its own grid', (code) => {
    const art = recipes[code]!();
    expect(art.width).toBeGreaterThan(0);
    expect(art.height).toBeGreaterThan(0);
    const ratio = art.width / art.height;
    expect(ratio).toBeGreaterThanOrEqual(1);
    expect(ratio).toBeLessThanOrEqual(2.6);
    const tags = tagsOf(art.body);
    expect(tags.length).toBeGreaterThan(0);
    for (const tag of tags) {
      expect(ALLOWED_TAGS.has(tag.name), `<${tag.name}> in ${code}`).toBe(true);
      for (const [, colour] of tag.attributes.matchAll(/(?:fill|stroke)="([^"]*)"/g)) {
        if (colour === 'none') continue;
        expect(colour, `colour in ${code}`).toMatch(COLOUR);
      }
      expect(tag.attributes, `numbers in ${code}`).not.toMatch(/NaN|Infinity|undefined/);
    }
    const opened =
      (art.body.match(/<g[\s>]/g) ?? []).length + (art.body.match(/<text[\s>]/g) ?? []).length;
    const closed =
      (art.body.match(/<\/g>/g) ?? []).length + (art.body.match(/<\/text>/g) ?? []).length;
    expect(closed).toBe(opened);
  });
});
