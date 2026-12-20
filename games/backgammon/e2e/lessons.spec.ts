import { expect, test } from '@playwright/test';
import { finishLesson, logOf, open } from './helpers';

/**
 * Learn, all nine lessons, finished through the screen with keys alone: look and Enter, choose
 * with the right digit, play with "Show me" and confirm. One page load carries all nine, so the
 * saved lessons persist from one to the next and Graduate arrives with the ninth.
 */

test('lessons 1 to 9, each finished by keyboard, then Graduate', async ({ page }) => {
  test.setTimeout(600_000);
  await open(page);
  for (let number = 1; number <= 9; number++) {
    const { total, kinds } = await finishLesson(page, number);
    const results = (await logOf(page, 'result')) as { outcome: string; score: number }[];
    expect(results).toHaveLength(number);
    expect(results.at(-1)).toMatchObject({ outcome: 'complete', score: number });
    const packages = await logOf(page, 'package');
    if (number < 9) expect(packages).not.toContain('graduate');
    console.log(`lesson ${number}: ${total} steps (${[...new Set(kinds)].join(', ')})`);
    // Back to the title for the next one, by the card's own Game menu button.
    await page.getByTestId('hw-results-menu').click();
    await expect(page.getByTestId('hw-title')).toBeVisible();
  }
  expect(await logOf(page, 'package')).toContain('graduate');
  await expect(page.getByTestId('hw-menu-learn')).toContainText('All nine lessons done');
});
