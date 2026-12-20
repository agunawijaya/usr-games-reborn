import { expect, test, type Page } from '@playwright/test';

/**
 * The vertical slice end to end, one pass: a new character made by mouse; a keyboard-only stretch
 * with a fight and a battle of wits; the map and a journey; a trading post; and both ways out to
 * the Hall. The painting's clock is held and stepped, so the pass is quick and steady.
 */
type Snapshot = {
  cell: { cx: number; cy: number };
  fight: { foe: string; wits: boolean } | null;
  pending: string | null;
  busy: boolean;
  walking: boolean;
  mapOpen: boolean;
  landmarks: { kind: string; x: number; z: number }[];
  ended: unknown;
  gold: number;
};

const run = (page: Page, expression: string) =>
  page.evaluate(`(() => { const d = window.__ringward.debug(); return ${expression}; })()`);
const snapshot = (page: Page) => run(page, 'd.snapshot()') as Promise<Snapshot>;
const log = (page: Page) =>
  page.evaluate('window.__ringwardLog') as Promise<{ kind: string; value: unknown }[]>;

async function settle(page: Page, limit = 60): Promise<Snapshot> {
  for (let k = 0; k < limit; k++) {
    const s = await snapshot(page);
    if (!s.busy && !s.walking) return s;
    await run(page, 'd.advance(0.25, 2)');
  }
  return snapshot(page);
}

async function answerQuestions(page: Page): Promise<void> {
  for (let k = 0; k < 4; k++) {
    const s = await snapshot(page);
    if (!s.pending || s.pending === 'trading-post' || s.pending === 'cart') return;
    await page.keyboard.press('1');
    await settle(page);
  }
}

test('@slice a new hero, a fight with wits, the map, a trading post and the ways out', async ({
  page,
}) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?fresh=1&look=light&seed=slice-test');
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
  await run(page, 'd.hold()');

  // The game menu's way out, by key: Escape on the title goes back to the Hall.
  await page.keyboard.press('Escape');
  expect(
    (await log(page)).some((entry) => entry.kind === 'navigate' && entry.value === 'hall'),
  ).toBe(true);

  // A new character, by mouse.
  await page.click('[data-new]');
  await page.click('[data-class="halfling"]');
  await page.click('[data-cloak="2"]');
  await page.fill('[data-name]', 'Tamsin');
  await page.click('[data-reroll]');
  await page.click('[data-word="Ruler"]');
  await page.click('[data-begin]');
  await run(page, 'd.advance(1, 4)');
  const started = (await run(page, 'd.state()')) as { hero: { name: string; classId: string } };
  expect(started.hero).toMatchObject({ name: 'Tamsin', classId: 'halfling' });

  // Keyboard only: Tab finds a place, Enter walks there; rest until something comes; fight it.
  await page.locator('canvas').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await run(page, 'd.advance(0.2, 1)');
  await page.keyboard.press('Enter');
  await settle(page);
  await answerQuestions(page);
  for (let k = 0; k < 30 && !(await snapshot(page)).fight; k++) {
    await answerQuestions(page);
    await page.keyboard.press('r');
    await settle(page);
  }
  expect((await snapshot(page)).fight).not.toBeNull();
  await page.keyboard.press('6');
  // The puzzle is posed with a line and a look; answers count once that has played out.
  await settle(page);
  expect((await snapshot(page)).fight?.wits).toBe(true);
  const answer = (await run(page, 'd.state().fight.wits.answer')) as number;
  await page.keyboard.press(String(answer + 1));
  await settle(page);
  for (let k = 0; k < 20 && (await snapshot(page)).fight; k++) {
    await page.keyboard.press('1');
    await settle(page);
  }
  await answerQuestions(page);
  const afterFight = await snapshot(page);
  expect(afterFight.fight).toBeNull();
  expect((await run(page, 'd.state().stats.witsWon')) as number).toBeGreaterThanOrEqual(1);

  // The map and a journey.
  const before = afterFight.cell;
  await page.keyboard.press('m');
  await run(page, 'd.advance(0.5, 2)');
  expect((await snapshot(page)).mapOpen).toBe(true);
  await page.keyboard.press('Tab');
  await run(page, 'd.advance(0.3, 1)');
  await page.keyboard.press('Enter');
  await settle(page);
  for (let k = 0; k < 10 && (await snapshot(page)).fight; k++) {
    await page.keyboard.press('1');
    await settle(page);
  }
  await answerQuestions(page);
  expect((await snapshot(page)).cell).not.toEqual(before);

  // A trading post: buy something, see the purse change, leave with Escape.
  const post = (await run(page, `d.findLandmark('trading-post')`)) as { cx: number; cy: number };
  for (let k = 0; k < 8; k++) {
    const s = await settle(page);
    if (s.cell.cx === post.cx && s.cell.cy === post.cy && !s.fight) break;
    if (s.fight) await page.keyboard.press('1');
    else await run(page, `d.journey(${JSON.stringify(post)})`);
    await settle(page);
    await answerQuestions(page);
  }
  const atPost = await snapshot(page);
  const stall = atPost.landmarks.find((l) => l.kind === 'trading-post')!;
  await run(page, `d.walk(${stall.x}, ${stall.z})`);
  for (let k = 0; k < 10; k++) {
    const s = await settle(page);
    if (s.pending === 'trading-post') break;
    if (s.fight) {
      await page.keyboard.press('1');
      continue;
    }
    await answerQuestions(page);
    await run(page, `d.walk(${stall.x}, ${stall.z})`);
  }
  expect((await snapshot(page)).pending).toBe('trading-post');
  const gold = (await snapshot(page)).gold;
  await page.click('.rw-stock__item:first-child .rw-button');
  await run(page, 'd.advance(0.2, 1)');
  expect((await snapshot(page)).gold).toBeLessThan(gold);
  await page.keyboard.press('Escape');
  await run(page, 'd.advance(0.2, 1)');
  expect((await snapshot(page)).pending).toBeNull();

  // The end of a tale, and the results card's way out.
  for (let k = 0; k < 80 && !(await snapshot(page)).ended; k++) {
    const s = await snapshot(page);
    if (s.pending) {
      await page.keyboard.press(s.pending === 'trading-post' ? 'Escape' : '1');
    } else if (!s.fight) await run(page, `d.send({ kind: 'seek-fight' })`);
    else await page.keyboard.press('5');
    await settle(page);
  }
  expect((await snapshot(page)).ended).not.toBeNull();
  await run(page, 'd.advance(1, 2)');
  await page.click('[data-hall]');
  const entries = await log(page);
  expect(
    entries.filter((entry) => entry.kind === 'navigate' && entry.value === 'hall').length,
  ).toBeGreaterThanOrEqual(2);
  expect(entries.some((entry) => entry.kind === 'result')).toBe(true);
  expect(errors, errors.join('\n')).toEqual([]);
});
