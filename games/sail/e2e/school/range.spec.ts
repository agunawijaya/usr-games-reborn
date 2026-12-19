import { expect, test, expectSchoolPage, LESSONS_1_TO_8, openSchoolPage, playTurn, schoolSave, seed } from './helpers';

/** The practice range: locked until lesson 8, then free gunnery against a moored hulk. */

test('the range is locked before lesson 8 and does nothing when pressed', async ({ page }) => {
  await openSchoolPage(page);
  const row = page.locator('.practice-row');
  await expect(row).toHaveClass(/locked/);
  await expect(row).toHaveAttribute('aria-disabled', 'true');
  await expect(row).toContainText('after lesson 8');
  // aria-disabled, not disabled: a press must reach the app and be refused there
  await row.click({ force: true });
  await expectSchoolPage(page);
  expect(await page.evaluate(() => (window as any).__game.practice)).toBeNull();
  await expect(page.locator('#practice')).toBeHidden();
});

test('after lesson 8 the range opens; a broadside raises the tally; the wind changes the vane; Leave goes back', async ({ page }) => {
  await seed(page, schoolSave(LESSONS_1_TO_8));
  await openSchoolPage(page);
  const row = page.locator('.practice-row');
  await expect(row).not.toHaveClass(/locked/);
  await row.click();
  await expect(page.locator('#practice')).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/practice/);

  // the tally starts empty; the overall line is "All shots"
  const rows = page.locator('#practice tbody tr');
  await expect(rows.first().locator('th')).toHaveText('All shots');
  await expect(rows.first().locator('td').first()).toHaveText('0');

  await playTurn(page, { fire: { R: 'hull' } }, 'typed');
  await expect(rows.first().locator('td').first()).toHaveText('1');
  // every shot is also filed by its distance, as "at range N"
  await expect(page.locator('#practice tbody th', { hasText: /^at range \d+$/ })).toHaveCount(1);
  expect(await page.evaluate(() => (window as any).__game.practice.tally.shots)).toBe(1);

  // changing the wind changes the vane
  const vane = page.locator('#vane');
  const before = await vane.innerHTML();
  const target = (await page.evaluate(() => (window as any).__game.practice.weather.toward)) === 5 ? 3 : 5;
  await page.locator(`#practice label:has(input[name="toward"][value="${target}"])`).click();
  await expect(page.locator(`#practice input[name="toward"][value="${target}"]`)).toBeChecked();
  await expect.poll(async () => vane.innerHTML()).not.toBe(before);
  expect(await page.evaluate(() => (window as any).__game.st.winddir)).toBe(target);
  const strengthBefore = await vane.innerHTML();
  await page.locator('#practice label:has(input[name="strength"][value="6"])').click();
  await expect.poll(async () => vane.innerHTML()).not.toBe(strengthBefore);
  expect(await page.evaluate(() => (window as any).__game.st.windspeed)).toBe(6);

  // Reset empties the tally
  await page.locator('[data-pr="reset"]').click();
  await expect(rows.first().locator('td').first()).toHaveText('0');

  await page.locator('[data-pr="leave"]').click();
  await expectSchoolPage(page);
  await expect(page.locator('#practice')).toBeHidden();
});

test('Escape leaves the range for the School page', async ({ page }) => {
  await seed(page, schoolSave(LESSONS_1_TO_8));
  await page.goto('/?practice=1&cine=0');
  await page.waitForFunction(() => !!(window as any).__game?.practice);
  await expect(page.locator('#practice')).toBeVisible();
  await page.keyboard.press('Escape');
  await expectSchoolPage(page);
  await expect(page.locator('#practice')).toBeHidden();
});
