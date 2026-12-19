import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Page } from '@playwright/test';

/** Review frames are lossless (Chrome encodes WebP at quality 1 as VP8L), so nothing is lost to compression. */
const REVIEW_QUALITY = 1;

/**
 * Saves the page as a WebP at review quality, and the untouched PNG beside it when `keepPng` is
 * set (for pixel crops). Returns the WebP's size in kilobytes.
 */
export async function saveFrame(page: Page, file: string, keepPng = false): Promise<number> {
  const png = await page.screenshot({ type: 'png' });
  const encoder = await page.context().newPage();
  try {
    const dataUrl = await encoder.evaluate(
      async ({ bytes, quality }) => {
        // Decoded from raw bytes, so no image data is ever written into the code.
        const binary = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([binary], { type: 'image/png' }));
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
        return canvas.toDataURL('image/webp', quality);
      },
      { bytes: png.toString('base64'), quality: REVIEW_QUALITY },
    );
    const webp = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, webp);
    if (keepPng) writeFileSync(file.replace(/\.webp$/, '.png'), png);
    return Math.round(webp.length / 1024);
  } finally {
    await encoder.close();
  }
}
