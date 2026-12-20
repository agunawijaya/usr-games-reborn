import { expect, test } from '@playwright/test';
import {
  collectErrors,
  dieByFighting,
  logged,
  openWorkbench,
  snapshot,
  waitForRun,
} from './workbench';

test('a death shows the results card, reports once, and Play again starts a new run', async ({
  page,
}) => {
  const errors = collectErrors(page);
  // A hound placed awake a few steps away: the frail hero meets a fight on every machine.
  await openWorkbench(page, { frail: '1', depth: '3', seed: 'e2e-death', goto: 'eyes' });
  expect((await snapshot(page)).hp).toBeLessThanOrEqual(3);

  await dieByFighting(page);
  const card = page.locator('.dw-results');
  await expect(card).toBeVisible();
  await expect(card.locator('h1')).not.toBeEmpty();
  await expect(card.locator('[data-go="again"]')).toContainText('Play again');
  await expect(card.locator('[data-go="menu"]')).toHaveText('Game menu');
  await expect(card.locator('[data-go="hall"]')).toContainText('Back to the Hall');
  // The workbench receipt is zero, so the line is absent; a Daily-only share is absent here too.
  await expect(card.locator('.dw-share-line')).toHaveCount(0);

  const results = await logged(page, 'result');
  expect(results).toHaveLength(1);
  expect(results[0]!.value).toMatchObject({ outcome: 'loss', presentation: 'game' });

  // Play again: the card goes and a fresh run begins at full health on the first floor.
  await card.locator('[data-go="again"]').click();
  await expect(card).toHaveCount(0);
  await waitForRun(page);
  const fresh = await snapshot(page);
  expect(fresh.status).toBe('playing');
  expect(fresh.turn).toBeLessThan(5);
  expect(errors).toEqual([]);
});
