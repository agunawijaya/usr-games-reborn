import { readFileSync } from 'node:fs';
import { validateManifest } from '@usr-games/kit/manifest';
import { describe, expect, it } from 'vitest';

describe('manifest', () => {
  it('validates against the kit schema', () => {
    const manifest: unknown = JSON.parse(
      readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'),
    );
    const result = validateManifest(manifest);
    expect(result.ok ? [] : result.errors).toEqual([]);
  });
});
