import { expect, type Page, test } from '@playwright/test';
import {
  describeWaysOut,
  gameFrame,
  inGame,
  runInHall,
  savedGameStats,
  setTabHidden,
  waitForGame,
  watchForeignRequests,
} from '../../../packages/bridge/testing/hall';

/**
 * Trek — Deep Space, the adopted trek, inside the Hall: the title screen's first page is the game
 * menu (Escape there goes home, on the pages behind it Escape goes back to the menu), an abandoned
 * mission reports to the Hall, and it leaves by every door.
 */

const game = { id: 'trek', ready: 'window.__trek?.ready === true', titleScreen: true };

test('opens on its title screen in the Hall’s frame and makes no outside requests', async ({
  page,
}) => {
  const foreign = watchForeignRequests(page);
  await runInHall(page, game.id);
  await expect(page.getByTestId('pl-strip')).toContainText('Trek — Deep Space');
  await waitForGame(page, game.ready);
  await expect(page.locator('.pl-page')).toHaveClass(/is-on-title/);
  await expect(gameFrame(page).getByRole('button', { name: /Back to the Hall/ })).toBeVisible();
  expect(foreign()).toEqual([]);
});

test('the menu’s pages keep Escape for going back to the menu', async ({ page }) => {
  await runInHall(page, game.id);
  await waitForGame(page, game.ready);
  await page.keyboard.press('t');
  await expect(gameFrame(page).getByRole('heading', { name: 'Frontier Tour' })).toBeVisible();
  await expect(page.locator('.pl-page')).not.toHaveClass(/is-on-title/);
  await page.keyboard.press('Escape');
  await expect(gameFrame(page).getByRole('button', { name: /Frontier Tour/ })).toBeFocused();
  await expect(page.locator('.pl-page')).toHaveClass(/is-on-title/);
  expect(await inGame(page, 'window.__trek.page')).toBe('menu');
});

test('abandoning a mission asks first, then reports it to the Hall', async ({ page }) => {
  await runInHall(page, game.id);
  await waitForGame(page, game.ready);
  await page.keyboard.press('f');
  await page.keyboard.press('Enter');
  await expect(page.locator('.pl-page')).not.toHaveClass(/is-on-title/);
  // The first mission opens the tutorial; Escape closes it.
  await page.waitForTimeout(800);
  await page.keyboard.press('Escape');
  await page.keyboard.type('quit');
  await page.keyboard.press('Enter');
  await expect(gameFrame(page).locator('#cmd-hint')).toContainText('Abandon this mission?');
  await page.keyboard.type('quit');
  await page.keyboard.press('Enter');
  await expect(gameFrame(page).locator('#game-over-title')).toHaveText('ABANDONED');
  await expect
    .poll(() => savedGameStats(page, game.id))
    .toMatchObject({ sessions: 1, completed: 0 });
});

async function startFreeMission(page: Page) {
  await page.keyboard.press('f');
  await page.keyboard.press('Enter');
  await expect(page.locator('.pl-page')).not.toHaveClass(/is-on-title/);
  // The first mission opens the tutorial; Escape closes it.
  await page.waitForTimeout(800);
  await page.keyboard.press('Escape');
}

test.describe('the Hall’s sound, motion and pause', () => {
  const audio = 'window.__trek.audio';
  const audioState = (page: Page) => inGame<string | null>(page, `${audio}.ctx?.state ?? null`);
  const framesDrawn = (page: Page) => inGame<number>(page, 'window.__trek.frames');
  const framesPass = (page: Page) =>
    inGame(
      page,
      'new Promise((r) => { let n = 8; const f = () => (--n ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); })',
    );

  test('a muted Hall keeps the game silent; the strip’s Mute and the volume reach it', async ({
    page,
  }) => {
    await runInHall(page, game.id, { muted: true, volume: 0.175 });
    await waitForGame(page, game.ready);
    expect(await inGame(page, `${audio}.muted`)).toBe(true);
    await expect(gameFrame(page).locator('#sound-btn')).toContainText('sound off');
    await page.getByTestId('pl-strip-mute').click();
    await expect.poll(() => inGame(page, `${audio}.muted`)).toBe(false);
    expect(await inGame<number>(page, `${audio}.volume`)).toBeCloseTo(0.4);
    await expect(gameFrame(page).locator('#sound-btn')).toContainText('sound on');
    await page.getByTestId('pl-strip-mute').click();
    await expect.poll(() => inGame(page, `${audio}.muted`)).toBe(true);
  });

  test('the Hall’s reduced motion reaches the renderer and the page’s animations', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await runInHall(page, game.id, { motion: 'reduce' });
    await waitForGame(page, game.ready);
    expect(await inGame(page, 'window.__trek.renderer?.reduced ?? true')).toBe(true);
    expect(await inGame(page, 'document.documentElement.dataset.motion')).toBe('reduce');
    expect(
      await inGame(page, "getComputedStyle(document.getElementById('title-name')).animationName"),
    ).toBe('none');
  });

  test('a hidden tab, or the Hall’s own question, holds the mission still and silent', async ({
    page,
  }) => {
    await runInHall(page, game.id);
    await waitForGame(page, game.ready);
    await startFreeMission(page);
    await expect.poll(() => audioState(page)).toBe('running');

    await setTabHidden(page, true);
    await expect.poll(() => audioState(page)).toBe('suspended');
    const held = await framesDrawn(page);
    await framesPass(page);
    expect(await framesDrawn(page)).toBe(held);
    await setTabHidden(page, false);
    await expect.poll(() => audioState(page)).toBe('running');
    await expect.poll(() => framesDrawn(page)).toBeGreaterThan(held);

    await page.getByTestId('pl-strip-menu').click();
    await expect(page.getByRole('button', { name: 'Keep playing' })).toBeVisible();
    await expect.poll(() => audioState(page)).toBe('suspended');
    await page.getByRole('button', { name: 'Keep playing' }).click();
    await expect.poll(() => audioState(page)).toBe('running');
  });
});

test.describe('keyboard in play', () => {
  test('a Tab-focused bezel button is pressed by Enter and Space; closed panels hold no tab stops', async ({
    page,
  }) => {
    await runInHall(page, game.id, { muted: true });
    await waitForGame(page, game.ready);
    await startFreeMission(page);
    const frame = gameFrame(page);
    await expect(frame.locator('#sound-btn')).toContainText('sound off');
    await inGame(page, "document.getElementById('sound-btn').focus()");
    await page.keyboard.press('Enter');
    await expect(frame.locator('#sound-btn')).toContainText('sound on');
    await inGame(page, "document.getElementById('sound-btn').focus()");
    await page.keyboard.press('Space');
    await expect(frame.locator('#sound-btn')).toContainText('sound off');
    // The button keeps the focus, yet an order typed after it is still sent by Enter.
    await page.keyboard.type('srs');
    await expect(frame.locator('#cmd-buffer')).toHaveText('srs');
    await page.keyboard.press('Enter');
    await expect(frame.locator('#cmd-buffer')).toHaveText('');
    await expect(frame.locator('#sound-btn')).toContainText('sound off');

    // The override panel is closed: its buttons are neither visible nor focusable.
    expect(
      await inGame(page, "getComputedStyle(document.getElementById('override-panel')).visibility"),
    ).toBe('hidden');
    await expect(frame.locator('#event-log-body')).toHaveAttribute('tabindex', '0');
  });
});

describeWaysOut(game);
