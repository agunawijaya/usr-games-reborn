import { expect, test, type Page } from '@playwright/test';
import { OPENING, TO_THE_BIRD, settle, type GameHooks } from './book';

/**
 * The functional suite of prompt 21 section 10: the book played the way a reader plays it, with
 * assertions on the engine's state and the page's words rather than on pictures. Every test opens
 * the workbench (`dev/play.html`) in its own browser context, so storage starts empty; `?fresh`
 * keeps a journey in memory wherever persistence is not the point. Run with `--grep @e2e`.
 */

test.use({ viewport: { width: 1280, height: 720 } });

interface RoomView {
  location: number;
  score: number;
  awaiting: string;
  carried: { object: number }[];
}
interface JourneyHooks extends GameHooks {
  view(): RoomView;
  arrange(setup: { location: number }, line: string): void;
}
interface HostLog {
  __ugLog: { kind: string; value: unknown }[];
  __ugItems(): { label: string; run(): void }[];
  __game: JourneyHooks;
}

const CAGE = 4;
const KEYS = 1;
const BIRD = 8;
const HALL_OF_THE_MOUNTAIN_KING = 19;
const BUILDING = 3;

async function openWorkbench(page: Page, query = ''): Promise<void> {
  await page.goto(`/play.html${query}`, { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
}

const view = (page: Page) => page.evaluate(() => (window as never as HostLog).__game.view());
const log = (page: Page) => page.evaluate(() => (window as never as HostLog).__ugLog);
const logged = async (page: Page, kind: string) =>
  (await log(page)).filter((entry) => entry.kind === kind).map((entry) => entry.value);

/** The story column's words with the line breaks of the original's text folded into spaces. */
const story = async (page: Page) =>
  ((await page.locator('.story').innerText()) ?? '').replace(/\s+/g, ' ');

/** Lets the line just played finish unfolding, as a reader waiting for the page would. */
async function finishUnfolding(page: Page): Promise<void> {
  await page.evaluate(() => (window as never as HostLog).__game.skip());
  await page.waitForFunction(() => !(window as never as HostLog).__game.busy(), null, {
    timeout: 15_000,
  });
}

/** Types a line into the command field and presses Enter, then lets the answer unfold. */
async function typeLine(page: Page, line: string): Promise<void> {
  const input = page.locator('#command');
  await input.fill(line);
  await input.press('Enter');
  await finishUnfolding(page);
}

async function typeLines(page: Page, lines: readonly string[]): Promise<void> {
  for (const line of lines) await typeLine(page, line);
}

/** Plays lines through the dev hook (fast, and the parser still reads them). */
async function playLines(page: Page, lines: readonly string[]): Promise<void> {
  for (const line of lines) {
    await page.evaluate((l) => (window as never as HostLog).__game.command(l), line);
    await finishUnfolding(page);
  }
  await settle(page);
}

const hasObject = (carried: RoomView['carried'], object: number) =>
  carried.some((thing) => thing.object === object);

/** Moves the focus out of the command field, as a keyboard reader does with Tab. */
async function leaveCommandField(page: Page): Promise<void> {
  await page.locator('#command').press('Tab');
  await expect(page.locator('#command')).not.toBeFocused();
}

/**
 * Clicks the things in the picture until a tag opens with the name wanted, which is how a reader
 * finds something in the scene. Only points over a thing are clicked: a click on rock examines it
 * and a click on a dark opening walks away (§3.5). Returns once the tag is open.
 */
async function openTagInScene(page: Page, name: string): Promise<void> {
  // Things are looked for where they stand once the page is still, as a reader would.
  await finishUnfolding(page);
  await page.waitForTimeout(600);
  const box = (await page.locator('.stage canvas').boundingBox())!;
  const points = await page.evaluate((area) => {
    const game = (window as unknown as { __game: { clickAt(x: number, y: number): string | null } })
      .__game;
    const seen = new Set<string>();
    const found: { x: number; y: number }[] = [];
    for (let y = area.y + 40; y < area.y + area.height - 20; y += 14)
      for (let x = area.x + 20; x < area.x + area.width - 20; x += 14) {
        const what = game.clickAt(x, y);
        if (what?.startsWith('thing ') && !seen.has(what)) {
          seen.add(what);
          found.push({ x, y });
        }
      }
    return found;
  }, box);
  const tag = page.locator('.thing-tag:not([hidden])');
  for (const { x, y } of points) {
    await page.mouse.click(x, y);
    if ((await tag.count()) > 0 && (await tag.locator('.thing-tag-name').innerText()) === name)
      return;
  }
  throw new Error(`no thing named "${name}" found by clicking the picture`);
}

/** Quits through the page the way a reader does and waits for the results card. */
async function reachResultsCard(page: Page): Promise<void> {
  await typeLines(page, ['quit', 'yes']);
  await page.waitForSelector('.results-card.shown', { timeout: 15_000 });
}

test.describe('a Storybook journey', () => {
  test('@e2e title, onboarding, typing, chips and scene clicks to the bird and the snake', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openWorkbench(page);

    // The title: New journey, then the mode card for Storybook.
    await expect(page.locator('.title-screen')).toBeVisible();
    await page.getByRole('button', { name: 'New journey' }).click();
    await page.locator('.mode-card[data-mode="storybook"]').click();

    // The onboarding tour is shown and can be stepped, then skipped.
    const tour = page.locator('.onboarding');
    await expect(tour).toBeVisible();
    await expect(tour.locator('.tour-counter')).toHaveText('Step 1 of 4');
    await tour.getByRole('button', { name: 'Next' }).click();
    await expect(tour.locator('.tour-counter')).toHaveText('Step 2 of 4');
    await tour.getByRole('button', { name: 'Skip' }).click();
    await expect(tour).toBeHidden();
    await expect(page.locator('#command')).toBeFocused();

    // Typing: decline the instructions and walk in.
    await typeLines(page, ['no', 'in']);
    expect((await view(page)).location).toBe(BUILDING);

    // Chips: pick "take", then the thing "keys".
    await page.locator('.chips.verbs button[data-command="take"]').click();
    await page.locator('.chips.here button[data-command="keys"]').click();
    await finishUnfolding(page);
    expect(hasObject((await view(page)).carried, KEYS)).toBe(true);

    await typeLines(page, ['take lamp', 'out', 'south', 'south', 'south', 'unlock grate', 'down']);
    await typeLines(page, ['light lamp', 'west']);

    // The scene: click the wicker cage in the picture and take it from its tag.
    await openTagInScene(page, 'cage');
    const tag = page.locator('.thing-tag:not([hidden])');
    await expect(tag.getByRole('button')).toHaveText(['take', 'examine']);
    await tag.getByRole('button', { name: 'take' }).click();
    await finishUnfolding(page);
    expect(hasObject((await view(page)).carried, CAGE)).toBe(true);

    // To the bird, and carry it in its cage to the snake.
    await typeLines(page, ['west', 'west', 'west', 'take bird']);
    expect(hasObject((await view(page)).carried, BIRD)).toBe(true);
    await typeLines(page, ['west', 'down', 'down']);
    expect((await view(page)).location).toBe(HALL_OF_THE_MOUNTAIN_KING);
    expect(await story(page)).toMatch(/snake/i);

    // Released here, the bird drives the snake off, and the page says so.
    await typeLine(page, 'release bird');
    expect(await story(page)).toContain('drives the snake away');
    expect(hasObject((await view(page)).carried, BIRD)).toBe(false);
  });

  test('@e2e a keyboard-only stretch: Tab order, Enter, history, autocomplete, M, B and Escape', async ({
    page,
  }) => {
    await openWorkbench(page, '?fresh&mode=storybook');
    const input = page.locator('#command');
    await expect(input).toBeFocused();

    // Tab from the top of the page reaches the command line before any chip.
    // Clicking the running head puts the Tab starting point at the top of the page.
    await page.locator('.running-head').click();
    const reached: string[] = [];
    for (let i = 0; i < 12 && !reached.includes('command'); i++) {
      await page.keyboard.press('Tab');
      reached.push(
        await page.evaluate(() => {
          const active = document.activeElement as HTMLElement | null;
          return (
            active?.id || (active?.classList.contains('chip') ? 'chip' : (active?.tagName ?? ''))
          );
        }),
      );
    }
    expect(reached.at(-1)).toBe('command');
    expect(reached).not.toContain('chip');

    // Enter submits; Up and Down walk back and forth through the lines played.
    for (const line of ['no', 'in', 'look']) {
      await page.keyboard.type(line);
      await page.keyboard.press('Enter');
      await finishUnfolding(page);
    }
    expect((await view(page)).location).toBe(BUILDING);
    await page.keyboard.press('ArrowUp');
    await expect(input).toHaveValue('look');
    await page.keyboard.press('ArrowUp');
    await expect(input).toHaveValue('in');
    await page.keyboard.press('ArrowDown');
    await expect(input).toHaveValue('look');
    await page.keyboard.press('ArrowDown');
    await expect(input).toHaveValue('');

    // Tab accepts the grey suggestion and keeps the focus in the field.
    await page.keyboard.type('tak');
    const suggestion = await page.locator('.ghost').innerText();
    expect(suggestion.startsWith('tak')).toBe(true);
    expect(suggestion.length).toBeGreaterThan(3);
    await page.keyboard.press('Tab');
    await expect(input).toHaveValue(`${suggestion} `);
    await expect(input).toBeFocused();
    await expect(page.locator('.ghost')).toHaveText('');
    await input.fill('');

    // M opens the map and B the bag when focus is out of the field; Escape closes the map.
    await leaveCommandField(page);
    await page.keyboard.press('m');
    await expect(page.locator('.map-page')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.map-page')).toBeHidden();
    await expect(page.locator('[data-testid="workbench-pause"]')).toBeHidden();

    await leaveCommandField(page);
    await page.keyboard.press('b');
    await expect(page.locator('.bag-drawer')).toBeVisible();
    await page.keyboard.press('b');
    await expect(page.locator('.bag-drawer')).toBeHidden();

    // Escape pauses as the Hall does, with the game's items on offer; a second Escape resumes.
    await page.keyboard.press('Escape');
    const pauseNote = page.locator('[data-testid="workbench-pause"]');
    await expect(pauseNote).toBeVisible();
    const labels = await page.evaluate(() =>
      (window as never as HostLog).__ugItems().map((item) => item.label),
    );
    expect(labels).toEqual(expect.arrayContaining(['Map', 'Bag', 'Slots', 'Hint']));
    await page.keyboard.press('Escape');
    await expect(pauseNote).toBeHidden();
  });

  test('@e2e a death and reincarnation wakes the reader at the building', async ({ page }) => {
    await openWorkbench(page, '?fresh&mode=storybook');
    // The original's own quick death: the low window over the pit, and a jump.
    await typeLines(page, ['no', 'in', 'take lamp', 'light lamp', 'plugh', 'west']);
    const before = (await view(page)).location;
    expect(before).not.toBe(BUILDING);
    await typeLine(page, 'jump');

    const death = page.locator('.death-page');
    await expect(death).toBeVisible();
    await expect(death.locator('.death-text')).toContainText('reincarnate you?');
    await death.getByRole('button', { name: 'Yes' }).click();
    await expect(death).toBeHidden();
    await finishUnfolding(page);

    const after = await view(page);
    expect(after.location).toBe(BUILDING);
    expect(await story(page)).toContain('You are engulfed in a cloud of orange smoke');
    expect(after.carried).toHaveLength(0);
  });

  test('@e2e the map keeps the names given to maze cards', async ({ page }) => {
    await openWorkbench(page, '?fresh&mode=storybook');
    await playLines(page, [...OPENING, 'light lamp']);
    // Set down beside the all-alike maze and walk in (the dev page's arrange hook, one real move).
    await page.evaluate(() =>
      (window as never as HostLog).__game.arrange({ location: 41 }, 'south'),
    );
    await settle(page);
    const here = (await view(page)).location;
    expect(await story(page)).toContain('maze of twisty little passages');

    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('m');
    const map = page.locator('.map-page');
    await expect(map).toBeVisible();
    const label = map.locator(`.maze-label[data-location="${here}"]`);
    await expect(label).toBeVisible();
    await label.fill('Mossy knot');
    await map.getByRole('button', { name: 'Close map' }).click();
    await expect(map).toBeHidden();

    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('m');
    await expect(map).toBeVisible();
    await expect(map.locator(`.maze-label[data-location="${here}"]`)).toHaveValue('Mossy knot');
  });

  test('@e2e save, reload and Continue bring back the room and the score', async ({ page }) => {
    await openWorkbench(page);
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'commit' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);

    await page.getByRole('button', { name: 'New journey' }).click();
    await page.locator('.mode-card[data-mode="storybook"]').click();
    await page.getByRole('button', { name: 'Skip' }).click();
    await playLines(page, TO_THE_BIRD.slice(0, 12));
    const played = await view(page);
    const turns = await page.locator('.journey .turns').innerText();
    const room = await page.locator('.room-title').innerText();
    expect(played.score).toBeGreaterThan(0);
    expect(Number(turns)).toBeGreaterThan(5);

    await page.reload({ waitUntil: 'commit' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForFunction(() => Boolean((window as never as HostLog).__game?.view));

    const resumed = await view(page);
    expect(resumed.location).toBe(played.location);
    expect(resumed.score).toBe(played.score);
    expect(resumed.carried.map((thing) => thing.object).sort()).toEqual(
      played.carried.map((thing) => thing.object).sort(),
    );
    await expect(page.locator('.journey .turns')).toHaveText(turns);
    await expect(page.locator('.room-title')).toHaveText(room);
  });
});

test.describe('a Classic journey', () => {
  test('@e2e the opening question is shown on the page', async ({ page }) => {
    await openWorkbench(page, '?fresh&mode=classic');
    await finishUnfolding(page);
    expect(await story(page)).toContain('Would you like instructions?');
  });

  test('@e2e answering yes to the instructions shows them', async ({ page }) => {
    await openWorkbench(page, '?fresh&mode=classic');
    expect((await view(page)).awaiting).toBe('yes-no');
    await typeLine(page, 'yes');
    expect(await story(page)).toContain('Somewhere nearby is Colossal Cave');
    await expect(page.locator('.hint-lamp')).toHaveCount(0);
  });

  test('@e2e answering no goes straight to the road', async ({ page }) => {
    await openWorkbench(page, '?fresh&mode=classic');
    await typeLine(page, 'no');
    const words = await story(page);
    expect(words).not.toContain('Somewhere nearby is Colossal Cave');
    expect(words).toContain('You are standing at the end of a road');
    await typeLine(page, 'in');
    expect((await view(page)).location).toBe(BUILDING);
  });
});

async function checkResultsCardAndReplay(page: Page): Promise<void> {
  await openWorkbench(page, '?fresh&mode=storybook');
  await typeLines(page, ['no', 'in', 'take keys']);
  const score = (await view(page)).score;
  await reachResultsCard(page);

  // Giving up costs the original's 4 points, so the card shows the score less four.
  const card = page.locator('.results-card');
  await expect(card.locator('.results-points')).toHaveText(String(score - 4));
  await expect(card.locator('.results-rank')).not.toHaveText('');
  const results = await logged(page, 'result');
  expect(results).toHaveLength(1);
  expect(results[0]).toMatchObject({ outcome: 'quit', score: score - 4 });

  // Play again (R) starts a fresh journey and reports nothing more. The card ignores keys for
  // its first 600 ms, so a stray letter typed at the end never chooses an action.
  await page.waitForTimeout(650);
  await page.keyboard.press('r');
  await expect(card).toHaveCount(0);
  await page.waitForFunction(() => Boolean((window as never as HostLog).__game?.view));
  await finishUnfolding(page);
  expect((await view(page)).awaiting).toBe('yes-no');
  expect(await logged(page, 'result')).toHaveLength(1);
}

test.describe('the end of a journey', () => {
  test('@e2e the results card shows score and rank, and Play again (R) starts over', async ({
    page,
  }) => {
    await checkResultsCardAndReplay(page);
  });

  test.describe('at 1920x1080', () => {
    test.use({ viewport: { width: 1920, height: 1080 } });
    test('@e2e the results card and Play again at the larger size', async ({ page }) => {
      await checkResultsCardAndReplay(page);
    });
  });

  test('@e2e Game menu leaves for the game menu', async ({ page }) => {
    await openWorkbench(page, '?fresh&mode=storybook');
    await typeLine(page, 'no');
    await reachResultsCard(page);
    await page.locator('.results-card').getByRole('button', { name: 'Game menu' }).click();
    expect(await logged(page, 'navigate')).toEqual(['game-menu']);
  });

  test('@e2e Back to the Hall (H) leaves for the Hall', async ({ page }) => {
    await openWorkbench(page, '?fresh&mode=storybook');
    await typeLine(page, 'no');
    await reachResultsCard(page);
    await page.waitForTimeout(650);
    await page.keyboard.press('h');
    expect(await logged(page, 'navigate')).toEqual(['hall']);
  });

  test('@e2e the title screen offers Back to the Hall too', async ({ page }) => {
    await openWorkbench(page);
    await page.getByRole('button', { name: '← Back to the Hall' }).click();
    expect(await logged(page, 'navigate')).toEqual(['hall']);
  });
});

test('@e2e Storybook slots save, rename and load back', async ({ page }) => {
  await openWorkbench(page, '?fresh&mode=storybook');
  await typeLines(page, ['no', 'in', 'take keys']);
  const saved = await view(page);

  const openSlots = () =>
    page.evaluate(() =>
      (window as never as HostLog)
        .__ugItems()
        .find((item) => item.label === 'Slots')
        ?.run(),
    );
  await openSlots();
  const sheet = page.locator('.slots-sheet');
  await expect(sheet).toBeVisible();
  const slot = sheet.locator('[data-slot="0"]');
  await expect(slot).toContainText('Empty.');

  await slot.getByRole('button', { name: 'Save here in slot 1' }).click();
  await expect(sheet.locator('.slots-status')).toHaveText('Saved in slot 1.');
  await expect(slot.locator('.slot-name-line')).not.toBeEmpty();

  await slot.getByRole('button', { name: 'Rename slot 1' }).click();
  await sheet.getByLabel('Name for slot 1').fill('Before the grate');
  await sheet.getByLabel('Name for slot 1').press('Enter');
  await expect(slot.locator('.slot-name-line')).toHaveText('Before the grate');

  // Play on, so loading has something to undo.
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(sheet).toBeHidden();
  await typeLines(page, ['out']);
  expect((await view(page)).location).not.toBe(saved.location);

  await openSlots();
  await page
    .locator('.slots-sheet [data-slot="0"]')
    .getByRole('button', { name: 'Load slot 1' })
    .click();
  await page.waitForFunction(
    (room) => (window as never as HostLog).__game?.view().location === room,
    saved.location,
  );
  const loaded = await view(page);
  expect(loaded.location).toBe(saved.location);
  expect(loaded.score).toBe(saved.score);
  expect(hasObject(loaded.carried, KEYS)).toBe(true);
});
