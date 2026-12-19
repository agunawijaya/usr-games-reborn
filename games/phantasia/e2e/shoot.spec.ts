import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { saveFrame } from './save';

/**
 * Screenshots of the game page for critique and review. `SHOTS` is a list of shots separated by
 * `;;`, each `name|url|steps`, where steps are `wait:<ms>`, `key:<key>`, `click:<x>,<y>` or
 * `js:<expression>` separated by `>>`. `SHOTS_OUT` is the folder. One browser, one page per shot.
 */
const shots = (process.env.SHOTS ?? '').split(';;').filter(Boolean);
const out = process.env.SHOTS_OUT ?? 'test-results/shots';

test.describe('@shoot', () => {
  for (const shot of shots) {
    const [name, url, steps = ''] = shot.split('|');
    test(name!, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      mkdirSync(out, { recursive: true });
      await page.goto(url!);
      await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
      for (const step of steps.split('>>').filter(Boolean)) {
        const [kind, ...rest] = step.split(':');
        const value = rest.join(':');
        if (kind === 'wait') await page.waitForTimeout(Number(value));
        else if (kind === 'key') await page.keyboard.press(value);
        else if (kind === 'click') {
          const [x, y] = value.split(',').map(Number);
          await page.mouse.click(x!, y!);
        } else if (kind === 'js') await page.evaluate(value);
      }
      await saveFrame(page, join(out, `${name!}.webp`), true);
      expect(errors, errors.join('\n')).toEqual([]);
    });
  }
});
