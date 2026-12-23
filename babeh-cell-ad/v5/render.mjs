// Render frames of the ad.  node v5/render.mjs <start> <end> [shot-times...]   (serve the project root on :8765)
import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname);
const FPS = 60;
const K = Number(process.env.K || 1); // K=2 → 2160×3840
const args = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('pageerror', (e) => console.log('[err]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()); });
await page.goto(`http://localhost:8765/v5/site/index.html?k=${K}`);
await page.waitForFunction('window.__ready===true', null, { timeout: 60000 });
const save = async (t, out) => fs.writeFileSync(out, Buffer.from((await page.evaluate((t) => window.__jpeg(t, 0.95), t)).split(',')[1], 'base64'));
if (args[0] === 'shots') {
  fs.mkdirSync(`${here}/shots`, { recursive: true });
  for (const t of args.slice(1).map(Number)) await save(t, `${here}/shots/t_${t.toFixed(2).padStart(5, '0')}.jpg`);
} else {
  const [a, b] = args.map(Number);
  fs.mkdirSync(`${here}/frames`, { recursive: true });
  for (let f = a; f < b; f++) await save(f / FPS, `${here}/frames/f_${String(f).padStart(5, '0')}.jpg`);
}
await browser.close();
console.log('done', args.join(' '));
