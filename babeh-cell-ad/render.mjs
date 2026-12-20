import { chromium } from 'playwright-core';
import fs from 'fs';
const [a, b] = process.argv.slice(2).map(Number); const FPS = 30;
fs.mkdirSync('frames', { recursive: true });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('pageerror', (e) => console.log('[err]', e.message));
await page.goto('http://localhost:8765/site/index.html');
await page.waitForFunction('window.__ready===true', null, { timeout: 120000 });
const t0 = Date.now();
for (let f = a; f < b; f++) {
  const out = `frames/f_${String(f).padStart(5, '0')}.jpg`;
  if (fs.existsSync(out)) continue;
  await page.evaluate((t) => window.__frame(t), f / FPS);
  await page.screenshot({ path: out, type: 'jpeg', quality: 94 });
  if ((f - a) % 50 === 0) console.log(`worker ${a}: frame ${f} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
await browser.close(); console.log('done', a, b);
