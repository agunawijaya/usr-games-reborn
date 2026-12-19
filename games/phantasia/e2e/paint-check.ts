import { expect, type Page } from '@playwright/test';

/**
 * Every review frame is painted as strongly as the Ember Wood's: the brush pass on, at the High
 * quality's stroke and figure-stroke radii the Ember Wood is reviewed at. A scene that turned the
 * painting off, or a capture taken at a weaker quality, fails here instead of reaching review.
 */
const EMBER_WOOD_BRUSH = { brushRadius: 5.5, detailRadius: 3.1 };

export async function expectPainted(page: Page): Promise<void> {
  const brush = (await page.evaluate('(() => window.__ringward.debug().brush())()')) as {
    painterly: boolean;
    brushRadius: number;
    detailRadius: number;
  };
  expect(brush.painterly, 'the brush pass runs in this scene').toBe(true);
  expect(
    brush.brushRadius,
    'the land is painted as strongly as the Ember Wood',
  ).toBeGreaterThanOrEqual(EMBER_WOOD_BRUSH.brushRadius);
  expect(
    brush.detailRadius,
    'figures are painted as strongly as in the Ember Wood',
  ).toBeGreaterThanOrEqual(EMBER_WOOD_BRUSH.detailRadius);
}
