import { expect, test as base, type Page } from '@playwright/test';

/** Progress is kept in the career store under this key (app/src/career/store.js, version 1). */
const SCHOOL_KEY = 'usr-games:sail:school';
export const LESSON_IDS = [
  'quarterdeck', 'making-way', 'helm', 'wind', 'sails', 'broadsides', 'loading',
  'gunnery', 'rake', 'repair', 'close-action', 'weather', 'graduation',
];

/**
 * Where the game's page lives under the suite's base address: nothing on its own server (see
 * local.config.ts), `/play/sail` in the Hall's dev server (the config says so in its metadata).
 */
function gamePathOf(metadata: Record<string, unknown>): string {
  return typeof metadata.gamePath === 'string' ? metadata.gamePath : '';
}

/** Every spec fails on a page error or a console error, whatever else it checks. */
export const test = base.extend<{ errors: string[] }>({
  // The specs go to the game with root-relative addresses ("/?lesson=…"); under the Hall's server
  // those are placed in the game's own folder, so the same specs run in both setups.
  page: async ({ page }, use, testInfo) => {
    const gamePath = gamePathOf(testInfo.config.metadata);
    const goto = page.goto.bind(page);
    page.goto = (url, options) => goto(url.startsWith('/') ? `${gamePath}${url}` : url, options);
    await use(page);
  },
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      // outside the Hall there is no bridge script (the page expects none), and no icon is linked
      await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
      await page.route('**/bridge/bridge.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
      page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()} ${r.url()}`); });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
      await use(errors);
      expect(errors, 'no console or page errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Seeds localStorage before the app starts, once per context, so a reload keeps the changes. */
export async function seed(page: Page, entries: Record<string, string>) {
  await page.addInitScript((items) => {
    try {
      if (sessionStorage.getItem('e2e-seeded')) return;
      sessionStorage.setItem('e2e-seeded', '1');
      for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
    } catch { /* storage blocked */ }
  }, entries);
}

export function schoolSave(passed: string[], graduated = false) {
  const lessons = Object.fromEntries(passed.map((id) => [id, { passed: true, anchors: [false, false, false], tries: 1 }]));
  return { [SCHOOL_KEY]: JSON.stringify({ v: 1, data: { lessons, graduated } }) };
}
/**
 * The first lieutenant's counsel for the player's ship, as the orders to give. The game's own
 * module has no types and lives beside the page, so it is imported from the page's address.
 */
export function counselOrders(page: Page): Promise<Orders> {
  return page.evaluate(async () => {
    const module = await import(/* @vite-ignore */ new URL('src/career/counsel.js', document.baseURI).href);
    const { __game } = window as unknown as { __game: { st: unknown } };
    return module.counsel(__game.st, 0)?.orders ?? {};
  });
}

export const LESSONS_1_TO_12 = LESSON_IDS.slice(0, 12);
export const LESSONS_1_TO_8 = LESSON_IDS.slice(0, 8);

export async function gameReady(page: Page) {
  await page.waitForFunction(() => !!(window as any).__game?.fleet);
}

/** The game menu (title) on the standalone page. */
export async function openMenu(page: Page) {
  await page.goto('/?cine=0');
  await gameReady(page);
  await expect(page.locator('#menu [data-deck="menu"]')).toBeVisible();
}

export async function openSchoolPage(page: Page) {
  await openMenu(page);
  await page.locator('.school-card').click();
  await expect(page.locator('#menu [data-deck="school"]')).toBeVisible();
}

export async function expectSchoolPage(page: Page) {
  await expect(page.locator('#menu [data-deck="school"]')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__game.menuPage)).toBe('school');
  expect(await page.evaluate(() => (window as any).__game.school)).toBeNull();
}

/** Starts a lesson by address and gets past the tour (all of it when `fullTour`, else skipped). */
export async function startLesson(page: Page, id: string, fullTour = false) {
  await page.goto(`/?lesson=${id}&cine=0`);
  await gameReady(page);
  const coach = page.locator('#coach');
  await expect(coach).toHaveAttribute('data-mode', 'tour');
  if (fullTour) {
    for (let i = 0; i < 20 && (await coach.getAttribute('data-mode')) === 'tour'; i++) {
      await page.locator('.coach-card [data-c="next"]').click();
    }
  } else {
    await page.locator('.coach-card [data-c="skip"]').click();
  }
  await expect(coach).toHaveAttribute('data-mode', 'task');
  await expect(page.locator('#cmd')).toBeVisible();
}

// --- giving orders through the real screen --------------------------------------------------

export type Orders = {
  move?: string;
  sails?: 'full' | 'battle';
  fire?: Partial<Record<'L' | 'R', 'hull' | 'rigging'>>;
  load?: Partial<Record<'L' | 'R', 'round' | 'double' | 'chain' | 'grape'>>;
  repair?: 'hull' | 'guns' | 'rigging';
  grapple?: { target: number; action: 'g' | 'u' };
  unfoul?: number;
  board?: { target: number; sections: number };
};
export type How = 'button' | 'typed';

const AIM = { hull: 'h', rigging: 'r' };
const SHOT = { round: 'r', double: 'd', chain: 'c', grape: 'g' };
const SIDE = { L: 'l', R: 'r' };

/** One typed line. The command line re-renders after each order, so give it a moment. */
export async function type(page: Page, text: string) {
  const cmd = page.locator('#cmd');
  await cmd.fill(text);
  await cmd.press('Enter');
  await page.waitForTimeout(150);
}

/** The typed twin of every order; the same orders the buttons make. */
function typedLines(o: Orders): string[] {
  const lines: string[] = [];
  if (o.sails) lines.push(`c ${o.sails}`);
  for (const [s, a] of Object.entries(o.fire ?? {})) lines.push(`f ${SIDE[s as 'L']} ${AIM[a as 'hull']}`);
  for (const [s, w] of Object.entries(o.load ?? {})) lines.push(`ld ${SIDE[s as 'L']} ${SHOT[w as 'round']}`);
  if (o.repair) lines.push(`rp ${o.repair[0]}`);
  if (o.grapple) lines.push(`g ${o.grapple.target}${o.grapple.action === 'u' ? ' u' : ''}`);
  if (o.unfoul !== undefined && o.unfoul !== null) lines.push(`u ${o.unfoul}`);
  if (o.board) lines.push(`b ${o.board.target} ${o.board.sections}`);
  if (o.move) lines.push(o.move);
  return lines;
}

async function clickOrType(page: Page, selector: string, fallback: string, notes: string[]) {
  const b = page.locator(selector);
  if (await b.count()) await b.first().click();
  else { notes.push(`no button for ${selector}: typed "${fallback}"`); await type(page, fallback); }
}

async function giveButtons(page: Page, o: Orders, notes: string[]) {
  if (o.sails) await page.locator(`#orders [data-sails="${o.sails}"]`).click();
  for (const [s, a] of Object.entries(o.fire ?? {})) await page.locator(`#orders [data-fire="${s}:${a}"]`).click();
  for (const [s, w] of Object.entries(o.load ?? {})) await page.locator(`#orders [data-load="${s}:${w}"]`).click();
  if (o.repair) await page.locator(`#orders [data-repair="${o.repair}"]`).click();
  if (o.grapple) await page.locator(`#orders [data-grap="${o.grapple.target}:${o.grapple.action}"]`).click();
  if (o.unfoul !== undefined && o.unfoul !== null) await clickOrType(page, `#orders [data-unfoul="${o.unfoul}"]`, `u ${o.unfoul}`, notes);
  if (o.board) await page.locator(`#orders [data-board="${o.board.target}:${o.board.sections}"]`).click();
  for (const ch of o.move ?? '') await page.locator(`#orders [data-helm="${ch}"]`).click();
}

/**
 * Gives one turn's orders by `how` and makes it so (the Make it so button, or Enter on the empty
 * command line), then waits for the turn to be shown. Returns notes about any button that was
 * not on the screen and had to be typed.
 */
export async function playTurn(page: Page, orders: Orders, how: How): Promise<string[]> {
  const notes: string[] = [];
  const turn = await page.evaluate(() => (window as any).__game.st.turn);
  if (how === 'typed') for (const line of typedLines(orders)) await type(page, line);
  else await giveButtons(page, orders, notes);
  if (how === 'typed') await type(page, '');
  else await page.locator('#go').click();
  await page.waitForFunction((t) => {
    const g = (window as any).__game;
    return g.st.turn > t && !g.fleet.playing;
  }, turn);
  return notes;
}

export const coachMode = (page: Page) => page.locator('#coach').getAttribute('data-mode');

/** Plays until the lesson ends (the coach's closing card), `choose` giving each turn's orders. */
export async function playLesson(
  page: Page,
  choose: (i: number, task: number) => Promise<{ orders: Orders; how?: How } | null> | { orders: Orders; how?: How } | null,
  how: How,
  max = 40,
) {
  const notes: string[] = [];
  for (let i = 0; i < max; i++) {
    if ((await coachMode(page)) === 'final') break;
    const task = await page.evaluate(() => (window as any).__game.school.run.task);
    const turn = await choose(i, task);
    if (!turn) break;
    notes.push(...(await playTurn(page, turn.orders, turn.how ?? how)));
  }
  await expect(page.locator('#coach')).toHaveAttribute('data-mode', 'final');
  return notes;
}

/** True when the closing card is the pass (not "the action is over before the drill was done"). */
export async function expectPassed(page: Page, number: number) {
  const say = page.locator('.coach-say');
  if (number === 13) await expect(page.locator('.finale-title')).toHaveText('Passed Midshipman');
  else await expect(say).toContainText(`Lesson ${number} passed`);
  await expect(page.locator('[data-final="school"]')).toBeVisible();
}
