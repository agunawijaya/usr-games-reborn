import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '../../manifest.json' with { type: 'json' };
import titles from '../src/desk/package-titles.mjs';

test('the package titles are exactly the manifest’s ids and titles', () => {
  const expected = Object.fromEntries(manifest.packages.map((p) => [p.id, p.title]));
  assert.deepEqual(titles, expected);
});
