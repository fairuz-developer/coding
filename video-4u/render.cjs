// Render video: node video-4u/render.cjs            -> out/video.mp4 (1080x1920, 60 fps)
//               node video-4u/render.cjs --stills 1,5.2  -> out/still-*.jpg untuk cek adegan
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'out');
const FRAMES = process.env.FRAMES || path.join(OUT, 'frames');
const FPS = 60, DUR = 30, WORKERS = Number(process.env.WORKERS || 4);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wav': 'audio/wav' };

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

async function openPage(browser, port) {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  page.on('pageerror', (e) => { console.error('PAGE', e.message); process.exitCode = 1; });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('CONSOLE', m.text()); });
  await page.goto(`http://127.0.0.1:${port}/index.html?render`);
  await page.evaluate(() => window.ready);
  return page;
}
const grab = async (page, t) => {
  const url = await page.evaluate((t) => { window.renderFrame(t); return document.getElementById('c').toDataURL('image/jpeg', 0.95); }, t);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  execFileSync('python3', [path.join(ROOT, 'dialog.py')], { stdio: 'inherit' }); // voice.js
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const stills = process.argv.indexOf('--stills');
  if (stills > 0) {
    const browser = await chromium.launch({ args });
    const page = await openPage(browser, port);
    for (const s of process.argv[stills + 1].split(',')) {
      const t0 = Date.now();
      fs.writeFileSync(path.join(OUT, `still-${s}.jpg`), await grab(page, Number(s)));
      console.log('still', s, Date.now() - t0, 'ms');
    }
    await browser.close();
  } else {
    fs.rmSync(FRAMES, { recursive: true, force: true });
    fs.mkdirSync(FRAMES, { recursive: true });
    const total = FPS * DUR;
    let next = 0, done = 0;
    await Promise.all(Array.from({ length: WORKERS }, async () => {
      const browser = await chromium.launch({ args });
      const page = await openPage(browser, port);
      while (next < total) {
        const i = next++;
        fs.writeFileSync(path.join(FRAMES, `f${String(i).padStart(5, '0')}.jpg`), await grab(page, i / FPS));
        if (++done % 300 === 0) console.log(`${done}/${total}`);
      }
      await browser.close();
    }));
    const audio = path.join(OUT, 'audio.wav');
    execFileSync('python3', [path.join(ROOT, 'audio.py'), audio], { stdio: 'inherit' });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(FRAMES, 'f%05d.jpg'), '-i', audio,
      '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '10M', '-bufsize', '20M',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
      '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
      path.join(OUT, 'video.mp4')], { stdio: 'inherit' });
    fs.rmSync(FRAMES, { recursive: true, force: true });
    console.log('selesai:', path.join(OUT, 'video.mp4'));
  }
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
