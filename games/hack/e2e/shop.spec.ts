import { expect, test } from '@playwright/test';
import { collectErrors, openWorkbench, settled, snapshot, walkUntil } from './workbench';

test('a shop: lift something, pay the keeper, walk out unchased', async ({ page }) => {
  const errors = collectErrors(page);
  // A tourist has gold to spare and no pick-axe, which a keeper would refuse at the door.
  await openWorkbench(page, { role: 'tourist', goto: 'shop', seed: 'e2e-shop' });
  await settled(page);

  const shop = await page.evaluate(() => {
    const s = window.__dwRun!.state();
    const floor = s.floors[s.depth]!;
    const room = floor.rooms.find((r) => r.kind === 'shop')!;
    const goods = floor.items.filter(
      (e) => e.x >= room.lx && e.x <= room.hx && e.y >= room.ly && e.y <= room.hy,
    );
    const keeper = floor.monsters.find((m) => m.shop)!;
    return { goods: goods.map((g) => ({ x: g.x, y: g.y })), keeper: keeper.id, room };
  });
  expect(shop.goods.length).toBeGreaterThan(0);

  // Lift one item from a shelf of its own and keep it only if the purse covers the bill;
  // otherwise put it back and try the next.
  const singles = shop.goods.filter(
    (g) => shop.goods.filter((o) => o.x === g.x && o.y === g.y).length === 1,
  );
  expect(singles.length).toBeGreaterThan(0);
  let goldBefore = 0;
  let affordable = false;
  for (const goal of singles) {
    await walkUntil(page, goal, (at) => at.x === goal.x && at.y === goal.y, 160);
    goldBefore = (await snapshot(page)).gold;
    await page.keyboard.press(',');
    await settled(page);
    affordable = await page.evaluate(() => {
      const s = window.__dwRun!.state();
      const keeper = s.floors[s.depth]!.monsters.find((m) => m.shop)!;
      const total = keeper.shop!.bill.reduce((sum, l) => sum + l.price * l.quantity, 0);
      return total > 0 && total <= s.hero.gold;
    });
    if (affordable) break;
    await page.evaluate(() => {
      const run = window.__dwRun!;
      const unpaid = run.state().hero.inventory.find((i) => i.unpaid);
      if (unpaid) run.perform({ type: 'drop', item: unpaid.id });
    });
    await settled(page);
  }
  expect(affordable, 'one of the shop single items should be within the purse').toBe(true);
  const owed = await page.evaluate(() => {
    const s = window.__dwRun!.state();
    const keeper = s.floors[s.depth]!.monsters.find((m) => m.shop)!;
    return {
      lines: keeper.shop!.bill.length,
      unpaid: s.hero.inventory.filter((i) => i.unpaid).length,
    };
  });
  expect(owed.lines).toBeGreaterThan(0);
  expect(owed.unpaid).toBeGreaterThan(0);

  // The Pay button appears while something is owed; click it.
  const pay = page.locator('[data-command="pay"]');
  await expect(pay).toBeVisible();
  await pay.click();
  await settled(page);

  const paid = await page.evaluate(() => {
    const s = window.__dwRun!.state();
    const keeper = s.floors[s.depth]!.monsters.find((m) => m.shop)!;
    return {
      lines: keeper.shop!.bill.length,
      unpaid: s.hero.inventory.filter((i) => i.unpaid).length,
      peaceful: keeper.peaceful,
      gold: s.hero.gold,
    };
  });
  expect(paid.lines).toBe(0);
  expect(paid.unpaid).toBe(0);
  expect(paid.peaceful).toBe(true);
  expect(paid.gold).toBeLessThan(goldBefore);
  await expect(pay).toHaveCount(0);

  // The keeper stands at his post by the door and steps aside only for a customer in line with
  // him, as in the original; so walk up beside the post first, then out.
  const post = await page.evaluate(() => {
    const s = window.__dwRun!.state();
    return s.floors[s.depth]!.monsters.find((m) => m.shop)!.shop!.post;
  });
  const hpBefore = (await snapshot(page)).hp;
  await walkUntil(
    page,
    { adjacentTo: post },
    (at) => Math.abs(at.x - post.x) + Math.abs(at.y - post.y) === 1,
    160,
  );
  await walkUntil(
    page,
    'outside',
    (at) =>
      at.x < shop.room.lx - 1 ||
      at.x > shop.room.hx + 1 ||
      at.y < shop.room.ly - 1 ||
      at.y > shop.room.hy + 1,
    160,
  );
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press('.');
    await settled(page);
  }
  const after = await page.evaluate(() => {
    const s = window.__dwRun!.state();
    const keeper = s.floors[s.depth]!.monsters.find((m) => m.shop)!;
    return {
      peaceful: keeper.peaceful,
      following: Boolean(keeper.shop!.following),
      hp: s.hero.hp,
      status: s.status,
    };
  });
  expect(after.peaceful).toBe(true);
  expect(after.following).toBe(false);
  expect(after.hp).toBeGreaterThanOrEqual(hpBefore);
  expect(after.status).toBe('playing');
  expect(errors).toEqual([]);
});
