import { chromium } from 'playwright-core';
import fs from 'fs';
const times = process.argv.slice(2).map(Number);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[err]', e.message));
await page.goto('http://localhost:8765/site/index.html');
try{await page.waitForFunction('window.__ready===true', null, { timeout: 25000 });}catch(e){console.log('TIMEOUT');await browser.close();process.exit(1);}
fs.mkdirSync('shots', { recursive: true });
for (const t of times) {
  const t0 = Date.now();
  await page.evaluate((t) => window.__frame(t), t);
  await page.screenshot({ path: `shots/t_${t.toFixed(2)}.png` });
  console.log('t=', t, 'ms', Date.now() - t0);
}
await browser.close();
