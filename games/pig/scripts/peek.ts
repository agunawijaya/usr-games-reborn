import { chromium } from '@playwright/test';

/**
 * Quick look at workbench scenes while drawing: `tsx scripts/peek.ts <out-dir> <query>...`
 * saves one PNG per query string (e.g. `scene=hero-play&look=study`), 1920 × 1080 unless
 * `w=`/`h=` say otherwise.
 */
const say = (line: string) =>
  process.stdout.write(`${line}
`);
const [outDir, ...queries] = process.argv.slice(2);
const browser = await chromium.launch({
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
for (const query of queries) {
  const params = new URLSearchParams(query);
  const width = Number(params.get('w') ?? 1920);
  const height = Number(params.get('h') ?? 1080);
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (message) => {
    if (message.type() === 'error') say(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => say(`pageerror: ${error.message}`));
  await page.goto(`http://localhost:5298/?${query}`);
  await page.waitForFunction(
    () => (window as { __sceneReady?: boolean }).__sceneReady === true,
    undefined,
    { timeout: 60_000 },
  );
  await page.waitForTimeout(200);
  const name = query.replace(/[^a-z0-9]+/gi, '-');
  await page.screenshot({ path: `${outDir}/${name}.png` });
  say(`${outDir}/${name}.png`);
  await page.close();
}
await browser.close();
