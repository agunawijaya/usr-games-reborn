import {
  dieByWaiting,
  dieWithAScore,
  expect,
  game,
  openGame,
  pauseLabels,
  settleUntil,
  test,
  waitForIdle,
} from './pied';

test.describe('Pause', () => {
  test('Esc pauses and Esc again resumes', async ({ page }) => {
    await openGame(page, 'start=free&seed=7');
    await page.keyboard.press('Escape');
    expect((await game(page)).paused).toBe(true);
    await expect(page.locator('#pause')).toBeVisible();
    await expect(page.locator('#pause-title')).toHaveText('Paused');
    await expect(page.locator('#pause [data-lead]')).toBeFocused();
    await page.keyboard.press('Escape');
    expect((await game(page)).paused).toBe(false);
    await expect(page.locator('#pause')).toBeHidden();
  });

  test('while paused the real-time tick does not fire, and it carries on after the resume', async ({
    page,
  }) => {
    await openGame(page, 'start=free&r=1&seed=7', { manual: false });
    await waitForIdle(page);
    const before = (await game(page)).turn;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(3800);
    expect((await game(page)).turn, 'no tick while paused').toBe(before);
    await page.keyboard.press('Escape');
    await expect
      .poll(async () => (await game(page)).turn, { timeout: 8000 })
      .toBeGreaterThan(before);
  });

  test('the pause menu lists its items in the standard order', async ({ page }) => {
    await openGame(page, 'start=free&seed=7');
    await page.keyboard.press('Escape');
    expect(await pauseLabels(page)).toEqual([
      'Resume',
      'Show the hint panel',
      'View: forme',
      'Override…',
      'How to play',
      'Settings',
      'Game menu',
    ]);
  });

  test('on the Daily Sheet the pause menu has no hint panel and no Override', async ({ page }) => {
    await openGame(page, 'start=daily');
    await page.keyboard.press('Escape');
    expect(await pauseLabels(page)).toEqual([
      'Resume',
      'View: forme',
      'How to play',
      'Settings',
      'Game menu',
    ]);
  });

  test('View in the pause menu cycles the view and resumes', async ({ page }) => {
    await openGame(page, 'start=free&seed=7');
    await page.keyboard.press('Escape');
    await page.locator('#pause [data-p=view]').click();
    expect((await game(page)).paused).toBe(false);
    expect((await game(page)).view).toBe('classic');
  });

  test('Game menu asks first; Keep setting returns to the pause menu, Game menu leaves', async ({
    page,
  }) => {
    await openGame(page, 'start=job&job=handbill');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Game menu' }).click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toContainText('Leave this job?');
    await expect(confirm.getByRole('button', { name: 'Keep setting' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Keep setting' }).click();
    await expect(confirm).toBeHidden();
    await expect(page.locator('#pause')).toBeVisible();
    await expect(page.locator('#pause [data-lead]')).toBeFocused();
    expect((await game(page)).mode).toBe('play');

    await page.getByRole('button', { name: 'Game menu' }).click();
    await page.keyboard.press('Escape');
    await expect(confirm, 'Esc answers the question with Keep setting').toBeHidden();
    await expect(page.locator('#pause')).toBeVisible();

    await page.getByRole('button', { name: 'Game menu' }).click();
    await confirm.getByRole('button', { name: 'Game menu' }).click();
    expect((await game(page)).mode).toBe('desk');
    await expect(page.locator('#desk')).toHaveAttribute('data-page', 'menu');
    await expect(page.locator('#pause')).toBeHidden();
    // Leaving a job leaves its record untouched.
    expect(await page.evaluate(() => window.__pied.host.session.career.jobs)).toEqual({});
  });
});

test.describe('Ways out, standalone', () => {
  test('a desk page leaves for the game menu on Esc and on its back button', async ({ page }) => {
    await openGame(page);
    for (const name of [
      'The apprenticeship',
      'The Daily Sheet',
      'Day book',
      'Specimen book',
      'Records',
    ]) {
      await page
        .getByRole('button', { name: new RegExp(name) })
        .first()
        .click();
      await expect(page.locator('#desk')).not.toHaveAttribute('data-page', 'menu');
      await page.keyboard.press('Escape');
      await expect(page.locator('#desk')).toHaveAttribute('data-page', 'menu');
    }
    await page.getByRole('button', { name: /The apprenticeship/ }).click();
    await page.locator('#desk .back').click();
    await expect(page.locator('#desk')).toHaveAttribute('data-page', 'menu');
  });

  test('a panel opened on the menu closes with Esc before the menu does anything', async ({
    page,
  }) => {
    await openGame(page);
    await page.getByRole('button', { name: 'How to play' }).click();
    await expect(page.getByRole('dialog', { name: 'How to play' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'How to play' })).toBeHidden();
    await expect(page.locator('#desk')).toHaveAttribute('data-page', 'menu');
  });

  test('the results leave for the game menu on Esc, G and the button', async ({ page }) => {
    await openGame(page, 'start=free&w=risky&seed=7');
    await dieByWaiting(page);
    await page.locator('#results [data-r=menu]').click();
    await expect(page.locator('#desk')).toHaveAttribute('data-page', 'menu');
    await page.getByRole('button', { name: /The Open press/ }).click();
    await page.locator('#go').click();
    await page.evaluate(() => {
      window.__pied.host.game.opts.safeWait = false;
    });
    await dieByWaiting(page);
    await page.keyboard.press('g');
    await expect(page.locator('#desk')).toHaveAttribute('data-page', 'menu');
  });

  test('H on the results does nothing outside the Hall', async ({ page }) => {
    await openGame(page, 'start=free&w=risky&seed=7');
    await dieByWaiting(page);
    await page.keyboard.press('h');
    await expect(page.locator('#results')).toBeVisible();
    expect((await game(page)).mode).toBe('over');
    await expect(page.locator('#results [data-r=hall]')).toHaveCount(0);
  });

  test('quitting with q then y ends the run as a quit and records nothing', async ({ page }) => {
    await openGame(page, 'start=free&seed=7');
    await page.keyboard.press('q');
    await expect(page.locator('#toast')).toContainText('Really quit?');
    await page.keyboard.press('y');
    await settleUntil(page, () => window.__pied.host.mode === 'over', { limitMs: 5000 });
    await expect(page.locator('#results-title')).toHaveText('Left the forme');
    expect(await page.evaluate(() => window.__pied.host.session.run.quit)).toBe(true);
    expect(await page.evaluate(() => window.__pied.host.session.scores())).toEqual([]);
    expect(await page.evaluate(() => window.__pied.host.session.lifetime().runs)).toBe(0);
  });

  test('answering n to the quit question keeps playing', async ({ page }) => {
    await openGame(page, 'start=free&seed=7');
    await page.keyboard.press('q');
    await page.keyboard.press('n');
    await settleUntil(page, () => !window.__pied.host.pumping, { limitMs: 3000 });
    expect((await game(page)).mode).toBe('play');
  });
});

test.describe('Desk pages', () => {
  test('the apprenticeship shows twelve jobs and only the first is open on a fresh save', async ({
    page,
  }) => {
    await openGame(page);
    await page.getByRole('button', { name: /The apprenticeship/ }).click();
    await expect(page.locator('#desk h2')).toHaveText('The apprenticeship');
    const cards = page.locator('#desk .job-card');
    await expect(cards).toHaveCount(12);
    await expect(page.locator('#desk .job-card:not([disabled])')).toHaveCount(1);
    await expect(page.locator('#desk .job-card:not([disabled])')).toContainText('Handbill');
    await expect(page.locator('#desk .job-card[disabled] .locked')).toHaveCount(11);
    await expect(page.locator('#desk .job-card[data-lead]')).toBeFocused();
  });

  test('the Daily Sheet: a counted run gives a share line, the second run is practice', async ({
    page,
  }) => {
    await openGame(page, 'start=daily');
    await expect(page.locator('#job-line')).toContainText('one life, counted');
    await page.evaluate(() => {
      window.__pied.host.game.opts.safeWait = false;
    });
    await dieByWaiting(page);
    await expect(page.locator('#results .share-line')).toBeVisible();
    await expect(page.locator('#results .kicker')).not.toContainText('practice');
    const shareLine = await page.locator('#results .share-line').innerText();

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /The Daily Sheet/ }).click();
    await expect(page.locator('#desk #share-line')).toHaveText(shareLine);
    await expect(page.locator('#desk [data-go=daily]')).toHaveText('Practise the sheet');

    await page.locator('#desk [data-go=daily]').click();
    await expect(page.locator('#job-line')).toContainText('practice');
    await page.evaluate(() => {
      window.__pied.host.game.opts.safeWait = false;
    });
    await dieByWaiting(page);
    await expect(page.locator('#results .kicker')).toContainText('practice');
    // The first run stays the one that counts.
    const kept = await page.evaluate(() =>
      Object.values(window.__pied.host.session.dailyRecord.days).map(
        (d) => (d as { share: string }).share,
      ),
    );
    expect(kept).toEqual([shareLine]);
  });

  test('the day book is empty at first and writes up each finished run', async ({ page }) => {
    await openGame(page);
    await page.getByRole('button', { name: /Day book/ }).click();
    await expect(page.locator('#desk')).toContainText('Nothing written up yet');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /The Open press/ }).click();
    await page.locator('#go').click();
    await page.evaluate(() => {
      window.__pied.host.game.opts.safeWait = false;
    });
    await dieByWaiting(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Day book/ }).click();
    await expect(page.locator('#desk .entry')).toHaveCount(1);
    await expect(page.locator('#desk .entry')).toContainText('Open press');
  });

  test('the specimen book has eighteen pages and three are found on a fresh save', async ({
    page,
  }) => {
    await openGame(page);
    await page.getByRole('button', { name: /Specimen book/ }).click();
    await expect(page.locator('#desk .specimen')).toHaveCount(18);
    await expect(page.locator('#desk .specimen:not(.hidden-page)')).toHaveCount(3);
    await expect(page.locator('#desk .kicker')).toContainText('3 of 18 pages found');
  });

  test('Records: a replay starts the viewer and closing it returns to Records', async ({
    page,
  }) => {
    await openGame(page, 'start=free&w=risky&seed=7');
    await dieWithAScore(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Records/ }).click();
    await expect(page.locator('#desk .ledger-table tr')).toHaveCount(2);
    await page.getByRole('button', { name: 'Watch replay 1' }).click();
    expect((await game(page)).mode).toBe('replay');
    const viewer = page.getByRole('dialog', { name: 'Replay' });
    await expect(viewer).toBeVisible();
    await expect(viewer).toContainText('seed 7');
    await viewer.getByRole('button', { name: 'Step forward' }).click();
    await expect(viewer.locator('#rp-at')).toContainText('turn 1');
    await viewer.getByRole('button', { name: 'Back to the records' }).click();
    await expect(page.locator('#desk')).toHaveAttribute('data-page', 'records');
    await expect(viewer).toBeHidden();
    expect((await game(page)).mode).toBe('desk');
  });

  test('the Records tally counts the finished run and the sorts it wrecked', async ({ page }) => {
    await openGame(page, 'start=free&w=risky&seed=7');
    await dieWithAScore(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Records/ }).click();
    const tally = page.locator('#desk .tally');
    await expect(tally).toContainText('Runs finished');
    await expect(tally.locator('tr').nth(0).locator('td').nth(1)).toHaveText('1');
    await expect(tally.locator('tr').nth(2).locator('td').nth(1)).toHaveText('2');
  });
});

test('keys typed on the menu never reach the game behind it', async ({ page }) => {
  await openGame(page);
  const before = await game(page);
  await page.keyboard.press('l');
  await page.keyboard.press('t');
  const after = await game(page);
  expect(after.mode).toBe('desk');
  expect(after.turn).toBe(before.turn);
});
