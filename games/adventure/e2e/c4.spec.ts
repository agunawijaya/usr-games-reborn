import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { command, OPENING, play, settle, shootTo, TO_THE_BIRD, type GameHooks } from './book';

/**
 * Checkpoint 4 (Phase C) review frames on the workbench: the title, the onboarding, the results
 * card, the Storybook slots and the pause items, in both looks. The pause menu itself is the
 * Hall's, captured in the Hall. Run with `--grep @c4`.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-19-adventure/c4', import.meta.url),
);
const shoot = (page: Page, file: string) => shootTo(page, OUTPUT, file);

interface C4Hooks extends GameHooks {
  arrange(
    setup: { location: number; carried?: number[]; states?: Record<number, number> },
    line: string,
  ): void;
}

/** The workbench host's stand-in for the Hall's pause menu (dev/game-host.ts). */
interface PauseHost {
  __ugItems?: () => readonly { label: string; run(): void }[];
}

/** Treasures for the results card: the nugget, the diamonds, the silver and the coins. */
const BROUGHT_HOME = [50, 51, 52, 54];

for (const look of ['light', 'dark'] as const) {
  test(`@c4 title, ${look}`, async ({ page }) => {
    await page.goto(`/play.html?look=${look}`, { waitUntil: 'commit' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
    await page.waitForTimeout(2000);
    await shoot(page, `c4-title-${look}.webp`);
  });

  test(`@c4 onboarding, ${look}`, async ({ page }) => {
    await page.goto(`/play.html?fresh&mode=storybook&tour&look=${look}`, { waitUntil: 'commit' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
    await settle(page);
    await page.waitForTimeout(1200);
    await shoot(page, `c4-onboarding-${look}.webp`);
  });

  test(`@c4 results card, ${look}`, async ({ page }) => {
    await play(page, `look=${look}`, [...OPENING, 'light lamp']);
    // Set down on the road with four treasures: in to the building, put them down, and stop.
    await page.evaluate(
      (carried) =>
        (window as never as { __game: C4Hooks }).__game.arrange(
          // As found (state 0): the original counts a treasure only once it has been seen.
          {
            location: 1,
            carried: [2, ...carried],
            states: Object.fromEntries(carried.map((id) => [id, 0])),
          },
          'in',
        ),
      BROUGHT_HOME,
    );
    for (const line of ['drop gold', 'drop diamonds', 'drop silver', 'drop coins', 'quit', 'yes']) {
      await command(page, line);
      await settle(page);
    }
    await page.waitForSelector('.results-card.shown', { timeout: 15_000 });
    await page.waitForTimeout(900);
    await shoot(page, `c4-results-${look}.webp`);
  });
}

test('@c4 Storybook slots and pause items, light', async ({ page }) => {
  await play(page, 'look=light&mode=storybook', [...TO_THE_BIRD, 'take bird']);
  const items = await page.evaluate(() =>
    ((window as never as PauseHost).__ugItems?.() ?? []).map((item) => item.label).join(' · '),
  );
  console.log(`pause items: ${items}`);
  await page.evaluate(() =>
    (window as never as PauseHost)
      .__ugItems?.()
      .find((item) => item.label === 'Slots')
      ?.run(),
  );
  await page.waitForTimeout(800);
  await shoot(page, 'c4-slots-light.webp');
});
