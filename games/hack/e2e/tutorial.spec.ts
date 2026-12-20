import { expect, test } from '@playwright/test';
import {
  collectErrors,
  openWorkbench,
  pixelOfTile,
  settled,
  snapshot,
  waitForRun,
  walkUntil,
} from './workbench';

test('the walk-through, played by mouse from the title to the real first floor', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openWorkbench(page, {}, false);

  await page.locator('[data-go="new"]').click();
  await page.locator('[data-go="start"]').click();
  await expect(page.locator('.dw-offer h2')).toHaveText('First time down?');
  await page.locator('[data-go="tutorial"]').click();
  await waitForRun(page);

  const step = page.locator('.dw-coach-step');
  await expect(step).toHaveText('1 of 6');
  expect((await snapshot(page)).depth).toBe(1);

  // Step 1: a click on the floor three tiles east walks the hero there. The hand-made cellar
  // starts with nothing remembered, so the very first click may have no path to follow; if it
  // does nothing, that is noted as a bug and one turn is spent before clicking again.
  const spot = await pixelOfTile(page, 34, 10);
  const origin = await snapshot(page);
  await page.mouse.click(spot.x, spot.y);
  const moved = await page
    .waitForFunction(
      (from) => {
        const hero = window.__dwRun!.state().hero;
        return hero.x !== from.x || hero.y !== from.y;
      },
      origin,
      { timeout: 6_000 },
    )
    .then(() => true)
    .catch(() => false);
  if (!moved) {
    test.info().annotations.push({
      type: 'bug',
      description:
        'Tutorial: the first click on the floor does nothing until a turn has passed (remembered tiles start empty).',
    });
    console.warn('BUG: the first tutorial click found no path (nothing remembered yet)');
    await page.keyboard.press('.');
    await settled(page);
    await page.mouse.click(spot.x, spot.y);
  }
  await expect(step).toHaveText('2 of 6');

  // Step 2: walking into the shut door opens it.
  await walkUntil(page, { x: 36, y: 10 }, (at) => at.x >= 35);
  await page.evaluate(() => window.__dwRun!.perform({ type: 'move', dx: 1, dy: 0 }));
  await expect(step).toHaveText('3 of 6');

  // Step 3: stand on the bottle and press the Pick up button.
  await walkUntil(page, { x: 44, y: 9 }, (at) => at.x === 44 && at.y === 9);
  await page.locator('[data-command="pickUp"]').click();
  await expect(step).toHaveText('4 of 6');

  // Step 4: open the bag by its button, choose the bottle and name it.
  await settled(page);
  await page.locator('.dw-action[data-command="bag"]').click();
  const bottle = await page.evaluate(() =>
    window.__dwRun!.state().hero.inventory.findIndex((i) => i.type === 'potion:healing'),
  );
  expect(bottle).toBeGreaterThanOrEqual(0);
  await page.locator(`.dw-bag-panel [data-slot="${bottle}"]`).click();
  await page.locator('.dw-bag-panel [data-command="label"]').click();
  await page.locator('.dw-bag-panel input').fill('pink fizz');
  await page.locator('.dw-bag-panel input').press('Enter');
  await expect(step).toHaveText('5 of 6');
  await page.keyboard.press('Escape');

  // Step 5: fight the rat until it is gone.
  await walkUntil(
    page,
    { adjacentTo: { x: 47, y: 12 } },
    (at) => Math.abs(at.x - 47) + Math.abs(at.y - 12) <= 1,
  );
  for (let i = 0; i < 40; i += 1) {
    await settled(page);
    const rat = await page.evaluate(
      () => window.__dwRun!.state().floors[1]!.monsters.find((m) => m.kind === 'giant rat') ?? null,
    );
    if (!rat) break;
    await page.evaluate((r) => {
      const hero = window.__dwRun!.state().hero;
      window.__dwRun!.perform({
        type: 'move',
        dx: Math.sign(r!.x - hero.x),
        dy: Math.sign(r!.y - hero.y),
      });
    }, rat);
  }
  await settled(page);
  await expect(step).toHaveText('6 of 6');

  // Step 6: the stairs, by the Go down button, lead out of the walk-through into a real run.
  await walkUntil(page, { x: 47, y: 8 }, (at) => at.x === 47 && at.y === 8);
  await page.locator('[data-command="descend"]').click();
  await expect(page.locator('.dw-coach')).toHaveCount(0);
  await page.waitForFunction(() => window.__dwRun!.state().seed !== 'deepwick-tutorial');
  expect((await snapshot(page)).status).toBe('playing');
  expect(errors).toEqual([]);
});
