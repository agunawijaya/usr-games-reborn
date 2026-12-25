import {
  expect,
  test,
  expectPassed,
  expectSchoolPage,
  LESSONS_1_TO_8,
  openSchoolPage,
  playTurn,
  schoolSave,
  seed,
  startLesson,
} from './helpers';

/** Every way out of a lesson, the range and the School page, each leaving the app without errors. */

test('Leave the lesson (button) returns to the School page', async ({ page }) => {
  await startLesson(page, 'making-way');
  await page.locator('.coach-card [data-c="leave"]').click();
  await expectSchoolPage(page);
  await expect(page.locator('#coach')).toHaveAttribute('data-mode', 'off');
});

test('Escape hides the Lieutenant, he is called back, then Leave returns to the School page', async ({
  page,
}) => {
  await startLesson(page, 'helm');
  const coach = page.locator('#coach');
  // the first Escape leaves the command line, the next hides the Lieutenant
  for (let i = 0; i < 3 && (await coach.getAttribute('data-mode')) !== 'hidden'; i++)
    await page.keyboard.press('Escape');
  await expect(coach).toHaveAttribute('data-mode', 'hidden');
  await expect(page.locator('.coach-ask')).toBeVisible();
  await page.locator('.coach-ask').click();
  await expect(coach).toHaveAttribute('data-mode', 'task');
  await page.locator('.coach-card [data-c="leave"]').click();
  await expectSchoolPage(page);
});

test('Back to the School from the final card, then Leave again from a fresh lesson', async ({
  page,
}) => {
  await startLesson(page, 'sails');
  // the three turns of lesson 5, by buttons
  const turns = [{ sails: 'full' as const }, { move: '6' }, { sails: 'battle' as const }];
  for (const orders of turns) await playTurn(page, orders, 'button');
  await expect(page.locator('#coach')).toHaveAttribute('data-mode', 'final');
  await expectPassed(page, 5);
  await page.locator('[data-final="school"]').click();
  await expectSchoolPage(page);

  await startLesson(page, 'sails');
  await page.locator('.coach-card [data-c="leave"]').click();
  await expectSchoolPage(page);
});

test('the practice range: Leave and Escape both return to the School page', async ({ page }) => {
  await seed(page, schoolSave(LESSONS_1_TO_8));
  await openSchoolPage(page);
  await page.locator('.practice-row').click();
  await expect(page.locator('#practice')).toBeVisible();
  await page.locator('[data-pr="leave"]').click();
  await expectSchoolPage(page);
  await page.locator('.practice-row').click();
  await expect(page.locator('#practice')).toBeVisible();
  await page.keyboard.press('Escape');
  await expectSchoolPage(page);
});

test('the School page: the Game menu button and Escape both go back to the game menu', async ({
  page,
}) => {
  await openSchoolPage(page);
  await page.locator('#menu [data-act="back"]').click();
  await expect(page.locator('#menu [data-deck="menu"]')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__game.menuPage)).toBe('menu');
  // The page takes the focus a moment after it opens, and only then reads its shortcut keys.
  await expect(page.locator('#menu :focus')).toBeVisible();
  await page.keyboard.press('m');
  await expect(page.locator('#menu [data-deck="school"]')).toBeVisible();
  await expect(page.locator('#menu :focus')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu [data-deck="menu"]')).toBeVisible();
});
