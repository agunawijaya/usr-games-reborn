import { expect, test, expectPassed, expectSchoolPage, LESSONS_1_TO_12, openMenu, openSchoolPage, playLesson, schoolSave, seed } from './helpers';

/** Graduation opens once lessons 1 to 12 are passed, and passing it names the player a Passed Midshipman. */

test('Graduation is locked on a fresh save', async ({ page }) => {
  await openSchoolPage(page);
  const row = page.locator('.lesson-row[data-id="graduation"]');
  await expect(row).toHaveClass(/locked/);
  await expect(row).toContainText('after lessons 1–12');
  await row.click();
  await expect(page.locator('.briefing .brief-locked')).toContainText('Pass lessons 1 to 12 first');
  await expect(page.locator('[data-act="lesson-begin"]')).toHaveCount(0);
});

test('Graduation unlocks with lessons 1 to 12 passed; the duel earns Passed Midshipman', async ({ page }) => {
  test.setTimeout(150_000);
  await seed(page, schoolSave(LESSONS_1_TO_12));
  await openSchoolPage(page);
  const row = page.locator('.lesson-row[data-id="graduation"]');
  await expect(row).not.toHaveClass(/locked/);
  await row.click();
  const begin = page.locator('[data-act="lesson-begin"]');
  await expect(begin).toHaveText('Begin the lesson');
  await begin.click();
  await expect(page.locator('#coach')).toHaveAttribute('data-mode', 'tour');
  await page.locator('.coach-card [data-c="skip"]').click();

  // the duel, on the command line, with the first lieutenant's counsel for the orders
  await playLesson(page, async () => ({
    orders: await page.evaluate(async () => {
      const { counsel } = await import('/src/career/counsel.js');
      return counsel((window as any).__game.st, 0)?.orders ?? {};
    }),
  }), 'typed', 60);
  await expectPassed(page, 13);

  await page.locator('[data-final="school"]').click();
  await expectSchoolPage(page);
  await expect(page.locator('.school-intro')).toContainText('You passed out of the School');

  // the game menu's School card, and the service record, both say so
  await page.locator('[data-act="back"]').click();
  await expect(page.locator('.school-card')).toContainText('Passed Midshipman');
  await page.locator('.deck-card', { hasText: 'Service Record' }).click();
  await expect(page.locator('.record-passed')).toContainText('Passed Midshipman');
});

test('without graduating, the School card counts lessons instead', async ({ page }) => {
  await seed(page, schoolSave(['quarterdeck', 'helm']));
  await openMenu(page);
  await expect(page.locator('.school-card')).toContainText('2 of 13 lessons passed');
  await expect(page.locator('.school-card')).not.toContainText('Passed Midshipman');
});
