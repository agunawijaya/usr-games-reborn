import { expect, test } from '@playwright/test';

/**
 * The Hall's poster: whatever size and pixel ratio the Hall gives the canvas, and even after it
 * has painted its own stand-in through a scaled context, the poster covers it edge to edge.
 * The workbench paints that stand-in magenta, a colour the cellar never has.
 */
const SIZES = [
  { width: 1920, height: 1080, ratio: 1 },
  { width: 1280, height: 720, ratio: 2 },
  { width: 400, height: 225, ratio: 2 },
  { width: 540, height: 960, ratio: 1 },
  { width: 600, height: 600, ratio: 1.5 },
] as const;

for (const { width, height, ratio } of SIZES) {
  test(`the poster fills a ${width}×${height} canvas at ×${ratio}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: ratio,
    });
    const page = await context.newPage();
    await page.goto('/?poster&appearance=dark');
    await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true, null, {
      timeout: 90_000,
    });
    const report = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.dw-poster')!;
      const pixels = canvas.getContext('2d')!;
      const samples: number[][] = [];
      for (const fx of [0, 0.5, 1])
        for (const fy of [0, 0.5, 1]) {
          const x = Math.min(canvas.width - 1, Math.round(fx * (canvas.width - 1)));
          const y = Math.min(canvas.height - 1, Math.round(fy * (canvas.height - 1)));
          samples.push(Array.from(pixels.getImageData(x, y, 1, 1).data));
        }
      // Drawn in the canvas's own pixels: the Hall's leftover scale would blow the picture up
      // past the canvas's edges and show only its top-left part.
      const scale = pixels.getTransform().a;
      return { size: [canvas.width, canvas.height], samples, scale };
    });
    expect(report.size).toEqual([Math.round(width * ratio), Math.round(height * ratio)]);
    expect(report.scale, 'drawn unscaled, so the whole picture fits').toBe(1);
    for (const [r, g, b, a] of report.samples) {
      expect(a, 'every edge and corner is painted').toBe(255);
      expect([r, g, b], 'no stand-in left showing').not.toEqual([255, 0, 255]);
    }
    await context.close();
  });
}
