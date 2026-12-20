import { expect, test } from '@playwright/test';
import { logOf, open, reachCell, run, settle, snapshot } from './helpers';

/**
 * Ringward's play suite (prompt 23, section 10): the paths a person takes, in the real game, light
 * look only, one pass each. Run alone with `--grep @play`.
 *
 * Seeds are fixed so every run is the same. The painting's clock is held and stepped (`settle`)
 * so animations never race the assertions; keys and clicks are still real input. Debug hooks only
 * stage the scene (find a landmark, gather rivals, fast-forward days); they never stand in for
 * the thing a test checks.
 */
test.describe('@play', () => {
  test.setTimeout(180_000);

  test('new character by mouse', async ({ page }) => {
    await open(page, 'seed=mouse-1');
    await page.click('[data-new]');
    await expect(page.locator('.rw-newhero')).toBeVisible();
    await page.click('[data-class="mage"]');
    await expect(page.locator('[data-class="mage"]')).toHaveAttribute('aria-checked', 'true');
    await page.click('[data-reroll]');
    await expect(page.locator('[data-reroll]')).toContainText('2 left');
    await page.click('[data-word="Ruler"]');
    await page.click('[data-begin]');
    await expect(page.locator('.rw-status')).toBeVisible();
  });

  test('keyboard-only saga: a fight and a battle of wits', async ({ page }) => {
    // This seed puts a lone sprite in the first meadow, so Tab then Enter walks into a fight.
    await open(page, 'class=fighter&seed=keys-1');
    await expect(page.locator('.rw-status')).toBeVisible();

    for (let step = 0; step < 10 && !(await snapshot(page)).fight; step++) {
      await page.keyboard.press('Tab'); // the next point of interest (creatures included)
      await page.keyboard.press('Enter'); // confirm the proposed walk
      await settle(page);
    }
    expect((await snapshot(page)).fight, 'a fight began').not.toBeNull();
    await expect(page.locator('.rw-card').first()).toBeVisible();

    // Battle of wits (card 6), then the puzzle's own option key. The answer is read from the
    // state only because a person would work it out; the answer itself goes in by keyboard.
    await page.keyboard.press('6');
    await settle(page);
    await expect(page.locator('.rw-wits')).toBeVisible();
    const wits = await run<{ answer: number }>(page, 'd.state().fight.wits');
    await page.keyboard.press(String(wits.answer + 1));
    await settle(page);
    await expect(page.locator('.rw-wits')).toBeHidden();

    // The sprite yields, then its pack comes out of the undergrowth: finish with strikes (card 1).
    for (let round = 0; round < 12 && (await snapshot(page)).fight; round++) {
      await page.keyboard.press('1');
      await settle(page);
    }
    const after = await snapshot(page);
    expect(after.fight, 'the fight is over').toBeNull();
    const state = await run<{ log: { text: string }[]; stats: { fights: number; won: number } }>(
      page,
      'd.state()',
    );
    expect(state.log.some((entry) => entry.text.startsWith('Solved!'))).toBe(true);
    expect(state.stats.won).toBeGreaterThanOrEqual(1);
  });

  // A solved battle of wits is counted for the results card, the Hall of Heroes and Sharp wits.
  test('a solved battle of wits is counted', async ({ page }) => {
    await open(page, 'class=fighter&seed=keys-1');
    for (let step = 0; step < 10 && !(await snapshot(page)).fight; step++) {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await settle(page);
    }
    await page.keyboard.press('6');
    await settle(page);
    const wits = await run<{ answer: number }>(page, 'd.state().fight.wits');
    await page.keyboard.press(String(wits.answer + 1));
    await settle(page);
    expect(await run(page, 'd.state().stats.witsWon')).toBe(1);
  });

  test('the map and a journey', async ({ page }) => {
    await open(page, 'class=fighter&seed=map-1');
    const before = (await snapshot(page)).cell;
    await page.keyboard.press('m');
    await expect(page.locator('.rw-mappanel')).toBeVisible();
    expect((await snapshot(page)).mapOpen).toBe(true);

    // Plan by keyboard: Tab picks a place the hero knows, Enter sets out.
    await page.keyboard.press('Tab');
    await expect(page.locator('.rw-journey [data-go]')).toBeVisible();
    await page.keyboard.press('Enter');
    await settle(page);
    // A journey can meet something on the way; slip any fight so the hero stays put.
    for (let k = 0; k < 4 && (await snapshot(page)).fight; k++) {
      await run(page, `d.card('slip')`);
      await settle(page);
    }
    const after = await snapshot(page);
    expect(after.mapOpen).toBe(false);
    expect(after.cell).not.toEqual(before);
  });

  test('a trading post: open it and buy', async ({ page }) => {
    await open(page, 'class=fighter&seed=trade-3');
    const post = await run<{ cx: number; cy: number } | null>(
      page,
      `d.findLandmark('trading-post')`,
    );
    expect(post, 'a trading post lies within a few scenes').not.toBeNull();
    await reachCell(page, post!);

    // Walk to the stall as a click-and-confirm would: the stall's standing spot is in the snapshot.
    const stall = (await snapshot(page)).landmarks.find((l) => l.kind === 'trading-post');
    expect(stall, 'the stall stands in the scene').toBeDefined();
    await run(page, `d.walk(${stall!.x}, ${stall!.z})`);
    await settle(page);
    await expect(page.locator('.rw-dialog[aria-label="The trading post"]')).toBeVisible();

    const goldBefore = (await snapshot(page)).gold;
    const buy = page
      .locator('.rw-stock__item:has(button:text-is("Buy")) button:text-is("Buy"):enabled')
      .first();
    await expect(buy).toBeVisible();
    await buy.click();
    await settle(page);
    expect((await snapshot(page)).gold).toBeLessThan(goldBefore);
    await page.keyboard.press('Escape');
    await expect(page.locator('.rw-dialog[aria-label="The trading post"]')).toBeHidden();
  });

  test('a rival meeting: greet them', async ({ page }) => {
    await open(page, 'class=elf&seed=meet-1');
    await run(page, 'd.grant({ level: 12 })');
    await run(page, 'd.gather(2, 1)');
    const here = await run<{ id: string; name: string }[]>(page, 'd.rivalsHere()');
    expect(here.length, 'a rival stands in the scene').toBeGreaterThan(0);
    await run(page, 'd.advance(2.5, 8)');
    await run(page, `d.meet('${here[0]!.id}')`);
    await run(page, 'd.advance(14, 70)');
    await expect(page.locator('.rw-dialog')).toBeVisible();
    await expect(page.locator('.rw-dialog .rw-choice').first()).toContainText('Greet them');
    await page.keyboard.press('1');
    await settle(page);
    // A rival's reply is a spoken line in the caption: "Name: “…”" (the log keeps straight quotes).
    await expect(page.locator('.rw-caption')).toContainText(`${here[0]!.name}:`);
    await expect(page.locator('.rw-dialog')).toBeHidden();
  });

  test('the Daily Quest to its results and share', async ({ page }) => {
    // The day's seed comes from the date, so the goal differs by day; the flow does not.
    await open(page, 'seed=daily-ignored');
    await page.click('[data-daily]');
    await expect(page.locator('.rw-newhero')).toBeVisible();
    await page.click('[data-word="Ruler"]');
    await page.click('[data-begin]');
    await expect(page.locator('.rw-quest')).toBeVisible();
    await expect(page.locator('.rw-quest__goal')).not.toBeEmpty();

    // Let the days run out by resting, as a hero who stays put would. A quest may also end sooner
    // (won, or the hero falls); any ending shows the same card.
    for (let k = 0; k < 120; k++) {
      const s = await settle(page);
      if (s.ended) break;
      if (s.fight) await run(page, `d.card('slip')`);
      else if (s.pending) await run(page, `d.send({ kind: 'leave' })`);
      else await run(page, 'd.rest()');
    }
    await expect(page.locator('.rw-results__goal')).toBeVisible();
    await expect(page.locator('.rw-results__goal')).not.toBeEmpty();
    const shareLine = page.locator('.rw-results__share code');
    await expect(shareLine).toHaveText(/^Ringward #/);

    await page.click('[data-share]');
    await expect
      .poll(async () => (await logOf(page)).filter((entry) => entry.kind === 'share').length)
      .toBe(1);
    const shared = (await logOf(page)).find((entry) => entry.kind === 'share')!;
    expect(String(shared.value)).toMatch(/^Ringward #/);

    await page.click('[data-hall]');
    expect(await logOf(page)).toContainEqual({ kind: 'navigate', value: 'hall' });
  });

  test('the Hall of Heroes', async ({ page }) => {
    await open(page, 'seed=heroes-1');
    await page.click('[data-heroes]');
    const panel = page.locator('.rw-heroes [role="dialog"]');
    await expect(panel).toBeVisible();
    const heroesTab = page.locator('[data-tab="heroes"]');
    const bestiaryTab = page.locator('[data-tab="bestiary"]');
    await expect(heroesTab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.rw-heroes__empty')).toContainText('No tales told yet');

    await bestiaryTab.click();
    await expect(bestiaryTab).toHaveAttribute('aria-pressed', 'true');
    await expect(heroesTab).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.rw-heroes__count')).toContainText('creatures met');

    await heroesTab.click();
    await expect(heroesTab).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Escape');
    await expect(page.locator('.rw-heroes')).toHaveCount(0);
    await expect(page.locator('.rw-title')).toBeVisible();
  });

  test('both exits to the Hall, and the pause menu', async ({ page }) => {
    await open(page, 'seed=exit-1');
    const navigations = async () =>
      (await logOf(page)).filter((e) => e.kind === 'navigate' && e.value === 'hall').length;

    await page.click('[data-back]');
    await expect.poll(navigations).toBe(1);
    await page.keyboard.press('Escape');
    await expect.poll(navigations).toBe(2);

    // In play, Escape pauses instead of leaving; the game offers its own items to the pause menu.
    // "Back to the Hall" itself belongs to the Hall's menu, which the workbench does not draw, so
    // here we check the pause handshake and that Escape does not navigate.
    await page.click('[data-new]');
    await page.click('[data-word="Ruler"]');
    await page.click('[data-begin]');
    await expect(page.locator('.rw-status')).toBeVisible();
    await page.keyboard.press('Escape');
    const labels = await page.evaluate(() =>
      (window as unknown as { __ringwardItems: () => { label: string }[] })
        .__ringwardItems()
        .map((item) => item.label),
    );
    expect(labels).toEqual(expect.arrayContaining(['Open the map', 'Rest a while']));
    await expect(page.getByText('Paused', { exact: false }).first()).toBeVisible();
    expect(await navigations()).toBe(2);
    await page.keyboard.press('Escape');
    await expect(page.getByText('Paused', { exact: false }).first()).toBeHidden();
  });
});
