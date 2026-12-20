import {
  arrange,
  CRASH_STAGING,
  DEATH_STAGING,
  dieByWaiting,
  dieWithAScore,
  expect,
  game,
  openGame,
  send,
  settle,
  settleUntil,
  test,
  toastText,
  waitForIdle,
  waitForResults,
} from './pied';

/** Real-clock tests: the player's own keys and mouse, with the game animating in real time. */
test.describe('Career job by hand (real clock)', () => {
  test('vi keys and arrow keys step the sort one square at a time', async ({ page }) => {
    await openGame(page, 'start=job&job=handbill', { manual: false });
    await waitForIdle(page);
    const start = (await game(page)).my!;
    expect((await game(page)).mode).toBe('play');

    const steps: [string, number, number][] = [
      ['l', 0, 1],
      ['ArrowLeft', 0, -1],
      ['k', -1, 0],
      ['ArrowDown', 1, 0],
      ['u', -1, 1],
      ['b', 1, -1],
      ['y', -1, -1],
      ['n', 1, 1],
    ];
    let { y, x } = start;
    for (const [key, dy, dx] of steps) {
      await page.keyboard.press(key);
      await waitForIdle(page);
      y += dy;
      x += dx;
      expect((await game(page)).my, `after ${key}`).toEqual({ y, x });
    }
  });

  test('clicking a square next to the sort moves it there', async ({ page }) => {
    await openGame(page, 'start=job&job=handbill', { manual: false });
    await waitForIdle(page);
    const { my } = await game(page);
    const target = { y: my!.y, x: my!.x + 1 };
    // The square's centre, a little above the board so the point lands on the forme's surface.
    const point = await page.evaluate(({ y, x }) => {
      const spot = window.__pied.host.stage.worldToScreen(y, x, 0.6);
      const box = document.querySelector('#scene')!.getBoundingClientRect();
      return { x: box.left + spot.x, y: box.top + spot.y };
    }, target);
    await page.mouse.move(point.x, point.y);
    await expect(page.locator('#scene')).toHaveClass(/aiming/);
    await page.mouse.click(point.x, point.y);
    await waitForIdle(page);
    expect((await game(page)).my).toEqual(target);
  });
});

test.describe('Career job (manual clock)', () => {
  test('a job starts on its fixed forme with its goal on the bar', async ({ page }) => {
    await openGame(page, 'start=job&job=handbill');
    const state = await game(page);
    expect(state.mode).toBe('play');
    expect(state.level).toBe(1);
    expect(state.numRobots).toBe(10);
    await expect(page.locator('#job-line')).toContainText('Job 1 · Handbill');
    await expect(page.locator('#job-line')).toContainText('deliver 1 forme');
    await expect(page.locator('#f-level')).toHaveText('Forme 1');
  });

  test('a locked job cannot be started', async ({ page }) => {
    await openGame(page, 'start=job&job=calling-cards');
    expect((await game(page)).mode).toBe('desk');
    await expect(page.locator('#desk')).toHaveAttribute('data-page', 'jobs');
  });
});

test.describe('The Daily Sheet', () => {
  test('refuses hints and the Override with a word, and offers neither in the pause menu', async ({
    page,
  }) => {
    await openGame(page, 'start=daily');
    await page.keyboard.press('`');
    await expect(toastText(page)).toContainText('No hints on the Daily Sheet');
    await expect(page.locator('.panel[aria-label="Hint"]')).toBeHidden();
    await page.keyboard.press('\\');
    await expect(toastText(page)).toContainText('The Override is shut on the Daily Sheet');
    await expect(page.locator('.panel[aria-label="Override"]')).toBeHidden();
    await expect(page.locator('#badge')).toBeHidden();
    await expect(page.locator('#job-line')).toContainText('one life, counted');
  });
});

test.describe('The Open press', () => {
  for (const ai of ['classic', 'coordinated', 'hunter'] as const) {
    test(`the ${ai} sorts: a forme is set and plays a turn`, async ({ page }) => {
      await openGame(page, `start=free&ai=${ai}&seed=7`);
      const before = await game(page);
      expect(before.opts.ai).toBe(ai);
      if (ai !== 'classic') {
        await expect(page.locator('#f-mode')).toContainText(
          ai === 'hunter' ? 'Hunter-killer' : 'Coordinated',
        );
      }
      await send(page, '.');
      await settleUntil(page, () => !window.__pied.host.pumping, { limitMs: 4000 });
      expect((await game(page)).turn).toBeGreaterThan(before.turn);
    });
  }

  test('-a starts on forme 4 with forty sorts', async ({ page }) => {
    await openGame(page, 'start=free&a=1&seed=7');
    const state = await game(page);
    expect(state.level).toBe(4);
    expect(state.numRobots).toBe(40);
    await expect(page.locator('#f-mode')).toContainText('-a');
    await expect(page.locator('#f-level')).toHaveText('Forme 4');
  });

  test('-t teleports by itself when every square round the sort is covered', async ({ page }) => {
    await openGame(page, 'start=free&t=1&seed=7');
    await expect(page.locator('#f-mode')).toContainText('-t');
    expect((await game(page)).opts.autoTeleport).toBe(true);
    // Corner the sort so that every step is covered: the engine must teleport it away.
    const ring: [number, number][] = [
      [1, 3],
      [2, 3],
      [3, 3],
      [3, 2],
      [3, 1],
      [2, 1],
      [1, 1],
    ];
    await arrange(page, { my: [2, 2], robots: ring });
    const teleports = () => page.evaluate(() => window.__pied.host.session.run.teleports ?? 0);
    const before = await teleports();
    await send(page, '.');
    await settleUntil(page, () => !window.__pied.host.pumping, { limitMs: 8000 });
    const after = await game(page);
    expect(after.mode, 'the teleport saved the run').toBe('play');
    expect(await teleports()).toBeGreaterThan(before);
  });

  test('-r moves the sorts by themselves after about three seconds without a key', async ({
    page,
  }) => {
    await openGame(page, 'start=free&r=1&seed=7', { manual: false });
    await waitForIdle(page);
    await expect(page.locator('#f-mode')).toContainText('-r');
    const before = await game(page);
    await page.waitForTimeout(2000);
    expect((await game(page)).turn, 'nothing moves before the three seconds are up').toBe(
      before.turn,
    );
    await expect
      .poll(async () => (await game(page)).turn, { timeout: 8000 })
      .toBeGreaterThan(before.turn);
    expect((await game(page)).robots).not.toEqual(before.robots);
  });

  test('-A: the auto-bot plays by itself and the run says so', async ({ page }) => {
    await openGame(page, 'start=free&A=1&seed=7');
    await expect(page.locator('#f-mode')).toContainText('auto-bot');
    await settleUntil(
      page,
      () => window.__pied.host.game.turn >= 5 || window.__pied.host.mode === 'over',
      { limitMs: 20_000 },
    );
    expect((await game(page)).turn).toBeGreaterThanOrEqual(5);
  });

  test('the original w never stops, so a sort that reaches the player ends the run', async ({
    page,
  }) => {
    await openGame(page, 'start=free&w=risky&seed=7');
    await expect(page.locator('#f-mode')).toContainText('original w');
    expect((await game(page)).opts.safeWait).toBe(false);
    await dieByWaiting(page);
    await expect(page.locator('#results-title')).toHaveText('Caught on forme 1');
  });

  test('the page’s own w stops just before a sort can reach the player', async ({ page }) => {
    await openGame(page, 'start=free&seed=7');
    expect((await game(page)).opts.safeWait).toBe(true);
    await arrange(page, {
      my: [12, 30],
      robots: [
        [12, 29],
        [3, 3],
      ],
    });
    await send(page, 'w');
    await settleUntil(page, () => !window.__pied.host.pumping, { limitMs: 3000 });
    await expect(toastText(page)).toContainText('Not safe to wait');
    expect((await game(page)).mode).toBe('play');
  });

  test('the Open press panel sets the chosen sorts and options', async ({ page }) => {
    await openGame(page);
    await page.getByRole('button', { name: /The Open press/ }).click();
    const panel = page.getByRole('dialog', { name: 'The Open press' });
    await expect(panel).toBeVisible();
    await panel.getByLabel('Hunter-killer').check();
    await panel.getByLabel(/-a start on forme 4/).check();
    await panel.locator('#seed').fill('42');
    await panel.getByRole('button', { name: 'Set the forme' }).click();
    await expect(panel).toBeHidden();
    const state = await game(page);
    expect(state.mode).toBe('play');
    expect(state.opts).toMatchObject({ ai: 'hunter', startLevel: 4, seed: 42 });
    expect(state.numRobots).toBe(40);
  });
});

test.describe('Views, the hint panel and the Override', () => {
  test('v cycles forme, classic screen and split', async ({ page }) => {
    await openGame(page, 'start=free&seed=7');
    const order = [
      ['view-classic', 'Classic'],
      ['view-split', 'Split'],
      ['view-modern', 'Forme'],
    ] as const;
    for (const [bodyClass, label] of order) {
      await page.keyboard.press('v');
      await expect(page.locator('body')).toHaveClass(new RegExp(bodyClass));
      await expect(page.locator('#b-view')).toHaveText(label);
    }
  });

  test('the classic view draws the original’s screen with the player as an at-sign', async ({
    page,
  }) => {
    await openGame(page, 'start=free&seed=7&view=classic');
    const text = await page.locator('#term').innerText();
    expect(text).toContain('@');
    expect(text).toContain('+');
  });

  test('the backtick opens and closes the hint panel', async ({ page }) => {
    await openGame(page, 'start=free&seed=7');
    const panel = page.locator('.panel[aria-label="Hint"]');
    await page.keyboard.press('`');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('Forecasts');
    await expect(page.locator('#b-hint')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('`');
    await expect(panel).toBeHidden();
    await expect(page.locator('#b-hint')).toHaveAttribute('aria-pressed', 'false');
  });

  test('the Override stamps the run CHEATED and keeps a cheated death out of the records', async ({
    page,
  }) => {
    await openGame(page, 'start=job&job=handbill');
    // The job's own risky wait is staged so that a sort can reach the player.
    await page.evaluate(() => {
      window.__pied.host.game.opts.safeWait = false;
    });
    const careerBefore = await page.evaluate(() =>
      JSON.stringify(window.__pied.host.session.career),
    );

    await page.keyboard.press('\\');
    const panel = page.locator('.panel[aria-label="Override"]');
    await expect(panel).toBeVisible();
    await expect(page.locator('#badge')).toBeHidden();
    await panel.getByLabel(/Safe teleports/).check();
    await expect(page.locator('#badge')).toBeVisible();
    await expect(page.locator('#badge')).toHaveText('OVERRIDE ACTIVE');
    await panel.getByLabel(/Safe teleports/).uncheck();
    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(panel).toBeHidden();
    // Switched off again, the run is still stamped.
    await expect(page.locator('#badge')).toBeVisible();

    await dieByWaiting(page);
    await expect(page.locator('#results .stamp.cheated')).toContainText('CHEATED');
    expect(await page.evaluate(() => window.__pied.host.session.scores())).toEqual([]);
    expect(await page.evaluate(() => JSON.stringify(window.__pied.host.session.career))).toBe(
      careerBefore,
    );
    await expect(page.locator('#results')).not.toContainText('on the high-score table');
  });
});

test.describe('Endings', () => {
  test('a job is delivered: results, the next job opens, N starts it', async ({ page }) => {
    await openGame(page, 'start=job&job=handbill');
    await arrange(page, CRASH_STAGING);
    await send(page, 'w');
    await waitForResults(page, 40_000);
    await expect(page.locator('#results-title')).toHaveText('Delivered');
    await expect(page.locator('#results')).toContainText('Next job: Job 2');
    const opened = await page.evaluate(() => {
      const career = window.__pied.host.session.career;
      return { handbill: career.jobs.handbill?.delivered ?? false };
    });
    expect(opened.handbill).toBe(true);
    await expect(page.locator('#results [data-r=next]')).toBeFocused();

    await page.keyboard.press('n');
    const next = await page.evaluate(() => ({
      mode: window.__pied.host.mode,
      job: window.__pied.host.session.spec.job.id,
    }));
    expect(next).toEqual({ mode: 'play', job: 'calling-cards' });
    await expect(page.locator('#job-line')).toContainText('Job 2 · Calling cards');
    await expect(page.locator('#results')).toBeHidden();
  });

  test('a death: caught on forme 1, R plays again', async ({ page }) => {
    await openGame(page, 'start=free&w=risky&seed=7');
    await dieByWaiting(page);
    await expect(page.locator('#results-title')).toHaveText('Caught on forme 1');
    await expect(page.locator('#results .verdict')).toContainText('A sort reached you');
    await page.keyboard.press('r');
    const again = await game(page);
    expect(again.mode).toBe('play');
    expect(again.turn).toBe(0);
    await expect(page.locator('#results')).toBeHidden();
  });

  test('a death: Esc on the results leads to the game menu', async ({ page }) => {
    await openGame(page, 'start=free&w=risky&seed=7');
    await dieByWaiting(page);
    await page.keyboard.press('Escape');
    expect((await game(page)).mode).toBe('desk');
    await expect(page.locator('#desk')).toHaveAttribute('data-page', 'menu');
    await expect(page.locator('#results')).toBeHidden();
  });

  test('a recorded death goes on the high-score table', async ({ page }) => {
    await openGame(page, 'start=free&w=risky&seed=7');
    await dieWithAScore(page);
    await expect(page.locator('#results')).toContainText('#1 on the high-score table');
    expect(await page.evaluate(() => window.__pied.host.session.scores().length)).toBe(1);
  });
});

test.describe('Reduced motion', () => {
  test('a death still reaches the results, with a shorter press', async ({ page }) => {
    const timeToResults = async (query: string) => {
      await openGame(page, query);
      await arrange(page, DEATH_STAGING);
      await send(page, 'w');
      const ms = await settleUntil(page, () => window.__pied.host.mode === 'over', {
        limitMs: 30_000,
      });
      await expect(page.locator('#results-title')).toHaveText('Caught on forme 1');
      return ms;
    };
    const full = await timeToResults('start=free&w=risky&seed=7&motion=full');
    const reduced = await timeToResults('start=free&w=risky&seed=7&motion=reduce');
    await expect(page.locator('body')).toHaveClass(/reduce-motion/);
    expect(reduced).toBeLessThan(full);
    await settle(page, 100);
  });
});
