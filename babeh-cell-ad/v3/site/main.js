import { W, H, clamp, lerp, prog, outCubic, inOut, outBack, rnd, onTwos, loadImg, rr, text, silver, slam, pop, speedLines, sunburst, sparkle, drawChar, charPoint, captions } from './lib.js';

// ?k=2 renders natively at 2160×3840. Scenes keep drawing in 1080×1920 units.
const K = Number(new URLSearchParams(location.search).get('k') || 1);
const cv = document.getElementById('c'); cv.width = 1080 * K; cv.height = 1920 * K;
const g = cv.getContext('2d');
// shadows ignore the canvas transform, so scale them by hand
for (const p of ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']) {
  const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, p);
  Object.defineProperty(g, p, { get: () => d.get.call(g) / K, set: (v) => d.set.call(g, v * K) });
}
const names = ['call', 'router', 'reach', 'stone', 'eureka', 'fake', 'emak_talk', 'emak_freeze', 'emak_angry', 'emak_tease', 'logo', 'qr_group'];
const I = {};
await Promise.all(names.map(async (n) => (I[n] = await loadImg(`./img/${n}.png`))));
I.room = await loadImg('./img/room.jpg');
I.home = await loadImg('./img/home.jpg');
await Promise.all(['300 40px Montserrat', '700 40px Montserrat', '800 40px Montserrat', '900 40px Montserrat', '400 40px Bangers'].map((f) => document.fonts.load(f)));

// ───────── scene starts (the voice lines in audio.py are placed against these) ─────────
const S1 = 0, S2 = 3.7, S3 = 8.7, S4 = 12.6, S5 = 15.2, S6 = 22.4, S7 = 31.8;
export const DURATION = 38.5;
const FREEZE = 2.75, LOGO_SLAM = 14.06;

// blurred copies of the room for backdrops
function graded(img, filter) {
  const c = document.createElement('canvas'); c.width = 1080 * K; c.height = 1920 * K;
  const x = c.getContext('2d'); x.filter = filter.replace(/([\d.]+)px/, (_, n) => `${n * K}px`); x.imageSmoothingQuality = 'high';
  x.drawImage(img, -30 * K, -54 * K, 1140 * K, 2028 * K); return c;
}
const ROOM_BLUR = graded(I.room, 'blur(9px) brightness(0.8)');
const ROOM_DARK = graded(I.room, 'blur(22px) brightness(0.28) grayscale(0.9)');
const HOME_SOFT = graded(I.home, 'blur(3px) brightness(1.02)');
const small = document.createElement('canvas'); small.width = 54; small.height = 96;

function backdrop(img, z = 1, fx = 540, fy = 960) {
  g.save(); g.translate(fx, fy); g.scale(z, z); g.translate(-fx, -fy); g.drawImage(img, 0, 0, W, H); g.restore();
}
function dust(t, n = 40, color = '255,220,160', a = 0.45) {
  for (let i = 0; i < n; i++) {
    const x = ((rnd(i) * 1200 + t * (14 + rnd(i + 3) * 30)) % 1200) - 60, y = ((rnd(i + 9) * 2000 - t * (16 + rnd(i + 5) * 34)) % 2000 + 2000) % 2000 - 40;
    g.fillStyle = `rgba(${color},${a * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i)))})`;
    g.beginPath(); g.arc(x, y, 2 + rnd(i + 2) * 4, 0, 7); g.fill();
  }
}
const flash = (t, t0, d = 0.22, color = '255,255,255') => { const k = 1 - prog(t, t0, d); if (t >= t0 && k > 0) { g.fillStyle = `rgba(${color},${k})`; g.fillRect(0, 0, W, H); } };
function vignette(a = 0.45) {
  const v = g.createRadialGradient(540, 900, 500, 540, 960, 1300);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}
function ground(x, y, rx, a = 0.35) { g.fillStyle = `rgba(20,8,4,${a})`; g.beginPath(); g.ellipse(x, y, rx, rx * 0.16, 0, 0, 7); g.fill(); }
const title = (t, t0, str, y, size, fill, edge = '#14060a', rot = -0.03, extra = {}) =>
  text(g, str, 540, y, { font: 'Bangers', weight: 400, size, fill, stroke: edge, sw: size * 0.19, scale: slam(t, t0, 2), rot, maxW: 1000, ...extra });

function wifi(x, y, r, bars, color = '#fff', off = false) {
  g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineWidth = r * 0.17;
  for (let i = 0; i < 3; i++) {
    g.strokeStyle = i < bars ? color : 'rgba(255,255,255,.28)';
    g.beginPath(); g.arc(0, r * 0.45, r * (0.4 + i * 0.34), -Math.PI * 0.75, -Math.PI * 0.25); g.stroke();
  }
  g.fillStyle = bars > 0 ? color : '#fff'; g.beginPath(); g.arc(0, r * 0.45, r * 0.13, 0, 7); g.fill();
  if (off) { g.strokeStyle = '#ff3b4e'; g.lineWidth = r * 0.2; g.beginPath(); g.moveTo(-r * 0.8, -r * 0.6); g.lineTo(r * 0.8, r * 0.7); g.stroke(); }
  g.restore();
}
function spinner(x, y, r, t) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.floor(t * 12) * Math.PI / 6;
    g.strokeStyle = `rgba(255,255,255,${(i + 1) / 12})`; g.lineWidth = r * 0.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke();
  }
}
// bad-connection look: blocky pixels and torn scanlines over whatever is already drawn
function glitch(t, amount) {
  if (amount <= 0) return;
  const s = small.getContext('2d'); s.drawImage(g.canvas, 0, 0, small.width, small.height);
  g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = clamp(amount); g.drawImage(small, 0, 0, W, H); g.restore();
  const f = Math.floor(t * 16);
  for (let i = 0; i < 9; i++) {
    const y = rnd(i + f * 13) * 1850, h = 12 + rnd(i * 5 + f) * 80, dx = (rnd(i * 9 + f) - 0.5) * 190 * amount;
    g.drawImage(g.canvas, 0, y * K, W * K, h * K, dx, y, W, h);
    g.fillStyle = i % 2 ? 'rgba(0,255,230,.12)' : 'rgba(255,0,90,.12)'; g.fillRect(dx, y, W, h);
  }
}
function pill(x, y, label, o = {}) {
  const { size = 36, bg = 'rgba(10,12,18,.66)', fill = '#fff', icon = null, s = 1 } = o;
  if (s <= 0) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.font = `800 ${size}px Montserrat, "Noto Color Emoji"`;
  const extra = icon ? size * 1.7 : 0, w = g.measureText(label).width + size * 1.6 + extra, h = size * 1.9;
  g.fillStyle = bg; rr(g, -w / 2, -h / 2, w, h, h / 2); g.fill();
  if (icon) icon(-w / 2 + size * 1.45, 2);
  text(g, label, extra / 2, 3, { size, weight: 800, fill });
  g.restore();
}

// ───────── header & footer ─────────
function handle(x, y, size = 46) {
  g.save();
  g.font = `300 ${size}px Montserrat, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '1px';
  g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 9; g.shadowOffsetY = 2; g.fillStyle = '#fff';
  g.fillText('tiktok:babehh.cell', x, y);
  g.restore();
}
function header(t) {
  // steps aside while the big logo is on screen
  const a = t >= S7 ? 0 : t >= LOGO_SLAM && t < S5 ? 1 - prog(t, LOGO_SLAM, 0.12) : 1;
  if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  const sc = g.createLinearGradient(0, 0, 0, 260); sc.addColorStop(0, 'rgba(0,0,0,.4)'); sc.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sc; g.fillRect(0, 0, W, 260);
  const y = 140, r = 76;
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(540, y, r + 6, 0, 7); g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(540, y, r, 0, 7); g.clip(); g.drawImage(I.logo, 182, 170, 700, 700, 540 - r, y - r, r * 2, r * 2); g.restore();
  g.strokeStyle = 'rgba(235,240,250,.9)'; g.lineWidth = 4; g.beginPath(); g.arc(540, y, r + 3, 0, 7); g.stroke();
  g.restore();
}
function footer(t) {
  const sc = g.createLinearGradient(0, 1750, 0, H); sc.addColorStop(0, 'rgba(0,0,0,0)'); sc.addColorStop(1, 'rgba(0,0,0,.65)');
  g.fillStyle = sc; g.fillRect(0, 1750, W, H - 1750);
  handle(t >= S7 ? 745 : 540, 1855);
}
function logoDisc(x, y, size, t, t0) {
  const s = slam(t, t0, 3); if (!s) return;
  g.save(); g.translate(x, y);
  for (let i = 0; i < 3; i++) { const p = prog(t, t0 + i * 0.09, 0.6); if (p > 0 && p < 1) { g.strokeStyle = `rgba(255,255,255,${1 - p})`; g.lineWidth = 26 * (1 - p); g.beginPath(); g.arc(0, 0, size / 2 + p * 520, 0, 7); g.stroke(); } }
  g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 40; g.shadowOffsetY = 16;
  g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(0, 0, size / 2 + 12, 0, 7); g.fill(); g.shadowColor = 'transparent';
  g.save(); g.beginPath(); g.arc(0, 0, size / 2, 0, 7); g.clip(); g.drawImage(I.logo, -size / 2, -size / 2, size, size);
  const sh = ((t * 0.7) % 1.6) * size * 2 - size * 1.2; const gr = g.createLinearGradient(sh - 90, -90, sh + 90, 90);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(-size / 2, -size / 2, size, size); g.restore();
  const rim = g.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2); rim.addColorStop(0, '#fff'); rim.addColorStop(0.5, '#7d8796'); rim.addColorStop(1, '#e9edf5');
  g.strokeStyle = rim; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, size / 2 + 6, 0, 7); g.stroke();
  g.restore();
}

const DLG = [
  // [y, lines]
  [1540, [{ from: 0.2, to: 1.72, words: [['Nak…', 0.26], ['Emak', 1.22], ['mau', 1.58]] }, { from: 1.72, to: 2.95, words: [['ngomong', 1.74], ['penting…', 2.18]] }]],
  [1650, [{ from: 3.75, to: 5.3, words: [['Mak?', 3.83], ['Mak?!', 4.63]] }, { from: 5.3, to: 7.5, words: [['Waduh,', 5.35], ['WiFi-nya', 6.07], ['mati!', 6.55]] }]],
  [1120, [{ from: 8.95, to: 11.1, words: [['Oh,', 9.06], ['Emak', 9.54], ['dimatiin,', 9.78], ['ya?!', 10.58]] }]],
  [1650, [{ from: 12.72, to: 13.78, words: [['Tenang!', 12.78]] }, { from: 13.78, to: 15.18, words: [['Ada', 13.82], ['Babeh', 14.06], ['Cell!', 14.38]] }]],
  [1540, [{ from: 22.95, to: 24.8, words: [['Yang', 22.98], ['penting', 23.22], ['itu…', 23.7]] }, { from: 24.8, to: 26.7, words: [['kapan', 24.82], ['pulang', 25.22], ['bawa', 25.5], ['mantu?', 25.9]] }]],
  [1600, [{ from: 27.05, to: 29.85, words: [['Krrzz…', 27.08], ['halo,', 28.44], ['Mak?', 29.08]] }, { from: 29.85, to: 31.75, words: [['Sinyalnya', 29.88], ['jelek…', 30.44], ['krrzz…', 31.24]] }]],
];
const dialog = (t) => DLG.forEach(([y, lines]) => captions(g, t, lines, y));

// ───────── video call (Emak on the phone) ─────────
function selfView(x, y, w, h, t) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 24; g.fillStyle = '#222'; rr(g, x, y, w, h, 30); g.fill(); g.restore();
  g.save(); rr(g, x, y, w, h, 30); g.clip();
  g.drawImage(ROOM_BLUR, x - 90, y - 120, 420, 747);
  g.drawImage(I.call, 40, 0, 720, 900, x - 6, y + 14 + Math.sin(t * 3) * 3, w + 12, (w + 12) * 1.25);
  g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 5; rr(g, x, y, w, h, 30); g.stroke();
}
function callButtons(y) {
  for (const [x, bg, kind] of [[340, 'rgba(255,255,255,.28)', 'mic'], [540, '#f0364a', 'end'], [740, 'rgba(255,255,255,.28)', 'cam']]) {
    g.fillStyle = bg; g.beginPath(); g.arc(x, y, 58, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
    if (kind === 'mic') { rr(g, x - 12, y - 30, 24, 40, 12); g.fill(); g.beginPath(); g.arc(x, y, 24, 0.1, Math.PI - 0.1); g.stroke(); g.beginPath(); g.moveTo(x, y + 25); g.lineTo(x, y + 36); g.stroke(); }
    if (kind === 'end') { g.lineWidth = 17; g.beginPath(); g.arc(x, y + 26, 40, Math.PI * 1.22, Math.PI * 1.78); g.stroke(); }
    if (kind === 'cam') { rr(g, x - 30, y - 18, 42, 36, 8); g.fill(); g.beginPath(); g.moveTo(x + 16, y); g.lineTo(x + 34, y - 18); g.lineTo(x + 34, y + 18); g.fill(); }
  }
}
function videoCall(t, pose, z, live = 1) {
  backdrop(HOME_SOFT, z * 1.03, 540, 900);
  const tq = onTwos(t);
  g.save(); g.translate(540, 1100); g.scale(z, z); g.translate(-540, -1100);
  drawChar(g, I[pose], { x: 540, y: 2010, h: 1420, neck: 0.42, sway: Math.sin(tq * 2.1) * 0.006 * live, tilt: Math.sin(tq * 3.4) * 0.03 * live, breathe: Math.abs(Math.sin(tq * 7)) * 0.004 * live });
  g.restore();
  const b = g.createLinearGradient(0, 1430, 0, 1920); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, 'rgba(0,0,0,.7)');
  g.fillStyle = b; g.fillRect(0, 1430, W, 490);
}
function callChrome(t, secs) {
  pill(540, 272, `Emak ❤️  00:${String(Math.floor(secs)).padStart(2, '0')}`, { size: 34 });
  selfView(806, 700, 230, 310, t);
  callButtons(1715);
}

// ───────── 1. HOOK: "Emak has something important to say" ─────────
function s1(t) {
  const tm = Math.min(t, FREEZE);
  const frozen = t >= FREEZE;
  const z = 1 + 0.16 * (1 - outCubic(prog(t, 0, 0.35))) + 0.1 * inOut(prog(tm, 1.6, 1.15));
  videoCall(tm, frozen ? 'emak_freeze' : 'emak_talk', z, frozen ? 0 : 1);
  if (frozen) {
    g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = 0.85; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.restore();
    const burst = 1 - prog(t, FREEZE, 0.3);
    glitch(t, 0.22 + 0.7 * burst);
    g.fillStyle = 'rgba(8,8,16,.28)'; g.fillRect(0, 0, W, H);
  }
  callChrome(tm, tm + 9);
  title(t, -1, 'EMAK MAU NGOMONG', 392, 112, '#fff', '#14060a', -0.03);
  title(t, -1, 'PENTING…', 545, 205, '#ffe14d', '#14060a', -0.03, { stroke2: '#fff', sw2: 58, scale: 1 + 0.05 * Math.max(0, Math.sin(t * 9)) * (t > 2.18 ? 1 : 0.3) });
  if (frozen) {
    spinner(540, 1150, 92, t);
    text(g, 'Menyambungkan ulang…', 540, 1290, { size: 44, stroke: '#101014', sw: 12 });
    const s = slam(t, 2.98, 3);
    if (s) {
      g.save(); g.translate(540, 1470); g.rotate(0.05); g.scale(s, s);
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.fillStyle = '#e8283f'; rr(g, -440, -105, 880, 210, 40); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = '#fff'; g.lineWidth = 10; g.stroke();
      wifi(-310, -8, 74, 0, '#fff', true);
      text(g, 'WIFI PUTUS!', 80, 6, { font: 'Bangers', weight: 400, size: 140 });
      g.restore();
    }
  }
  dialog(t);
  flash(t, FREEZE, 0.14);
}

// ───────── 2. PANIC in the boarding room ─────────
function s2(t) {
  const phase = t < 5.3 ? 0 : t < 7.3 ? 1 : 2;
  const z = phase === 0 ? 1.34 - 0.16 * outCubic(prog(t, S2, 1.2)) : phase === 1 ? 1.18 : lerp(1.16, 1.02, outCubic(prog(t, 7.3, 1.2)));
  const shake = phase === 1 ? (1 - prog(t, 6.55, 0.6)) * (t >= 6.55 ? 16 : 0) : 0;
  g.save();
  g.translate((rnd(Math.floor(t * 30)) - 0.5) * shake, (rnd(Math.floor(t * 30) + 4) - 0.5) * shake);
  backdrop(I.room, z, 540, 1100);
  // the router upstairs blinks red
  if (Math.floor(t * 4) % 2 === 0) { g.save(); g.translate(540, 1100); g.scale(z, z); g.translate(-540, -1100); const led = g.createRadialGradient(975, 196, 2, 975, 196, 46); led.addColorStop(0, 'rgba(255,60,60,.95)'); led.addColorStop(1, 'rgba(255,60,60,0)'); g.fillStyle = led; g.fillRect(920, 140, 110, 110); g.restore(); }
  const tq = onTwos(t);
  if (phase === 0) {
    const o = { x: 540 + Math.sin(tq * 14) * 7, y: 1800, h: 1150, sway: Math.sin(tq * 9) * 0.01, tilt: Math.sin(tq * 7) * 0.04 };
    ground(540, 1792, 230); drawChar(g, I.call, o);
    title(t, 3.83, 'MAK?!', 420, 190, '#fff', '#2a0c10', -0.08, { x: 0 });
    title(t, 4.63, 'MAK?!!', 610, 150, '#ffe14d', '#2a0c10', 0.08);
  } else if (phase === 1) {
    const s = 1 + 0.08 * (1 - outCubic(prog(t, 5.3, 0.25)));
    const o = { x: 540 + Math.sin(tq * 22) * 6, y: 1800, h: 1150 * s, sway: Math.sin(tq * 11) * 0.008, breathe: Math.abs(Math.sin(tq * 9)) * 0.005 };
    ground(540, 1792, 240); drawChar(g, I.router, o);
    title(t, 6.07, 'WIFI MATI!!', 385, 190, '#fff', '#c4071f', -0.04);
    const ws = slam(t, 5.45, 2.4); if (ws) { g.save(); g.translate(880, 640); g.scale(ws, ws); g.fillStyle = 'rgba(12,12,20,.8)'; g.beginPath(); g.arc(0, 0, 108, 0, 7); g.fill(); wifi(0, -8, 72, 0, '#fff', true); g.restore(); }
  } else {
    const hop = Math.abs(Math.sin((t - 7.3) * 7)) * 16;
    const o = { x: 555 + Math.sin(tq * 8) * 14, y: 1810 - hop, h: 1270, sway: Math.sin(tq * 8) * 0.014 };
    ground(540, 1802, 170); drawChar(g, I.reach, o);
    const [px, py] = charPoint(I.reach, o, 96, 100);
    const bars = Math.floor(t * 6) % 4 === 3 ? 1 : 0;
    g.fillStyle = 'rgba(12,12,20,.8)'; g.beginPath(); g.arc(px - 165, py + 50, 82, 0, 7); g.fill(); wifi(px - 165, py + 42, 56, bars, '#ffd93d');
    title(t, 7.35, 'SINYAL,', 345, 150, '#fff', '#14060a', -0.05);
    title(t, 7.6, 'MANA SINYAL?!', 490, 150, '#ffe14d', '#14060a', -0.05);
  }
  g.restore();
  dust(t);
  vignette(0.45);
  dialog(t);
  flash(t, S2, 0.22); flash(t, 5.3, 0.14); flash(t, 7.3, 0.14);
}

// ───────── 3. IMAGINATION: Malin Kundang ─────────
function bolt(x, y, seed, a) {
  g.save(); g.globalAlpha = a; g.strokeStyle = '#eaf0ff'; g.lineWidth = 9; g.shadowColor = '#9fb4ff'; g.shadowBlur = 40; g.lineJoin = 'miter';
  g.beginPath(); g.moveTo(x, y); let cx = x, cy = y;
  for (let i = 0; i < 9; i++) { cx += (rnd(seed + i) - 0.5) * 190; cy += 90 + rnd(seed + i + 30) * 60; g.lineTo(cx, cy); }
  g.stroke(); g.restore();
}
const STONE = 11.1;
function s3(t) {
  const L = t - S3;
  const bg = g.createRadialGradient(540, 700, 80, 540, 900, 1400);
  bg.addColorStop(0, '#6b2a7e'); bg.addColorStop(0.5, '#2a0f45'); bg.addColorStop(1, '#090314');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  speedLines(g, t, 540, 720, 'rgba(190,140,255,.22)', 60, 520);
  for (let i = 0; i < 24; i++) { // rolling storm clouds
    g.fillStyle = `rgba(16,6,34,${0.55 + rnd(i) * 0.35})`; g.beginPath();
    g.arc(((rnd(i + 1) * 1400 + L * (20 + rnd(i + 2) * 40)) % 1400) - 160, 150 + rnd(i + 3) * 190, 90 + rnd(i + 4) * 100, 0, 7); g.fill();
  }
  for (const [at, x, seed] of [[9.05, 130, 3], [9.8, 950, 17], [10.6, 180, 29], [STONE, 640, 41], [11.9, 930, 53]]) if (t >= at && t < at + 0.22) bolt(x, 120, seed, 1 - prog(t, at, 0.22));
  const grow = outBack(prog(t, S3 + 0.1, 0.45), 1.3);
  const angry = 1 + 0.08 * outBack(prog(t, 10.55, 0.25));
  const tq = onTwos(t);
  drawChar(g, I.emak_angry, { x: 540 + (t > 9.7 && t < 11.1 ? (rnd(Math.floor(t * 24)) - 0.5) * 16 : 0), y: 1330, h: 1060 * grow * angry, neck: 0.42, sway: Math.sin(tq * 3) * 0.005, tilt: Math.sin(tq * 5) * 0.025 });
  const fade = g.createLinearGradient(0, 1010, 0, 1322); fade.addColorStop(0, 'rgba(14,5,30,0)'); fade.addColorStop(1, 'rgba(14,5,30,1)');
  g.fillStyle = fade; g.fillRect(0, 1010, W, 312); g.fillStyle = '#0e051e'; g.fillRect(0, 1322, W, 598);
  if (t < STONE) {
    ground(540, 1800, 150, 0.6);
    drawChar(g, I.router, { x: 540 + Math.sin(t * 46) * 6, y: 1805, h: 610, sway: Math.sin(t * 20) * 0.01 });
  } else {
    const drop = 1 + 0.25 * (1 - outCubic(prog(t, STONE, 0.18)));
    ground(540, 1800, 260, 0.7);
    drawChar(g, I.stone, { x: 540, y: 1810, h: 540 * drop });
    for (let i = 0; i < 26; i++) { // stone chips
      const p = t - STONE; if (p > 0.9) break;
      const a = -Math.PI * rnd(i), v = 200 + rnd(i + 2) * 620;
      g.fillStyle = i % 2 ? '#9b97a6' : '#6f6b7c';
      const x = 540 + Math.cos(a) * v * p, y = 1640 + Math.sin(a) * v * p + 900 * p * p;
      g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 14, y + 8); g.lineTo(x - 11, y + 9); g.fill();
    }
    title(t, 11.3, 'AWAS JADI', 1070, 140, '#fff', '#12041f', -0.05);
    title(t, 11.55, 'MALIN KUNDANG!', 1215, 160, '#ffe14d', '#12041f', -0.05);
  }
  pill(540, 272, '💭 bayangan Ucup…', { size: 34, bg: 'rgba(255,255,255,.92)', fill: '#2a0f45', s: pop(t, S3 + 0.15) });
  dialog(t);
  flash(t, S3, 0.3, '220,200,255'); flash(t, STONE, 0.22);
}

// ───────── 4. EUREKA ─────────
function bulb(x, y, s, t) {
  if (s <= 0) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + t; g.strokeStyle = '#fff6b0'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * 92, Math.sin(a) * 92); g.lineTo(Math.cos(a) * 124, Math.sin(a) * 124); g.stroke(); }
  g.shadowColor = '#ffe96a'; g.shadowBlur = 60; g.fillStyle = '#ffe14d'; g.strokeStyle = '#3b2503'; g.lineWidth = 8;
  g.beginPath(); g.arc(0, -10, 62, 0.75 * Math.PI, 0.25 * Math.PI); g.lineTo(28, 66); g.lineTo(-28, 66); g.closePath(); g.fill(); g.stroke();
  g.shadowBlur = 0; g.fillStyle = '#9aa3b2'; rr(g, -28, 66, 56, 34, 8); g.fill(); g.stroke();
  g.restore();
}
function s4(t) {
  sunburst(g, 540, 1000, t * 0.35, '#ffb020', '#ffd34a');
  const rg = g.createRadialGradient(540, 1000, 50, 540, 1000, 1200); rg.addColorStop(0, 'rgba(255,255,230,.95)'); rg.addColorStop(0.45, 'rgba(255,220,100,0)'); rg.addColorStop(1, 'rgba(190,80,0,.55)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  const j = prog(t, S4, 0.5), hop = Math.sin(j * Math.PI) * 130;
  const sq = 1 + 0.07 * Math.sin(prog(t, S4, 0.5) * Math.PI * 2);
  const tq = onTwos(t);
  const o = { x: 540, y: 1825 - hop, h: 1150, sx: 2 - sq, sy: sq, sway: Math.sin(tq * 5) * 0.006, breathe: Math.abs(Math.sin(tq * 5)) * 0.003 };
  drawChar(g, I.eureka, o);
  const [fx, fy] = charPoint(I.eureka, o, 284, 60);
  if (t < LOGO_SLAM) bulb(fx, fy - 140, pop(t, 12.75), t);
  for (let i = 0; i < 16; i++) { const p = (t * 1.3 + rnd(i)) % 1; sparkle(g, 80 + rnd(i + 1) * 920, 250 + rnd(i + 2) * 1400, (14 + rnd(i + 3) * 34) * Math.sin(p * Math.PI), '#fff', 0.95); }
  if (t < LOGO_SLAM) title(t, 12.78, 'TENANG!', 380, 180, '#fff', '#3b1d02', -0.05);
  logoDisc(540, 315, 370, t, LOGO_SLAM);
  title(t, 14.38, 'BABEH CELL!', 590, 150, '#fff', '#111216', -0.02);
  dialog(t);
  flash(t, S4, 0.28); flash(t, LOGO_SLAM, 0.2);
}

// ───────── 5. CHAT ─────────
function brandBg(t) {
  g.drawImage(ROOM_DARK, 0, 0);
  const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, 'rgba(38,42,52,.88)'); l.addColorStop(0.5, 'rgba(10,11,15,.92)'); l.addColorStop(1, 'rgba(30,33,42,.9)');
  g.fillStyle = l; g.fillRect(0, 0, W, H);
  g.save(); g.translate(540, 560); g.rotate(t * 0.08);
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = 'rgba(200,212,235,.035)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1800, -130); g.lineTo(1800, 130); g.fill(); }
  g.restore();
  dust(t, 60, '215,225,245', 0.45);
}
const CHAT = [
  { at: 15.55, me: true, lines: ['Beh, WiFi rumah', 'mati 😭'] },
  { at: 16.55, me: false, lines: ['Siap! Bisa dibantu ⚡'], typing: 16.0 },
  { at: 17.9, me: false, lines: ['Tajdid / Idhofi,', 'TF: BCA / Bank Jago'], typing: 17.1 },
  { at: 19.05, me: true, lines: ['Kalau cash?'] },
  { at: 20.1, me: false, lines: ['Bisa, khusus', 'daerah Asyir 👍'], typing: 19.45 },
  { at: 21.0, me: true, transfer: true },
  { at: 21.75, me: false, lines: ['Oke, diproses! ✅'], typing: 21.3 },
];
function bubbleH(m) { return m.transfer ? 196 : m.lines.length * 68 + 58; }
function bubble(m, y, t) {
  const s = pop(t, m.at, 0.3), h = bubbleH(m);
  g.font = '800 50px Montserrat, "Noto Color Emoji"';
  const w = m.transfer ? 610 : Math.max(...m.lines.map((l) => g.measureText(l).width)) + 72;
  const x = m.me ? 888 - w : 192;
  g.save(); g.translate(m.me ? 888 : 192, y + h); g.scale(s, s); g.translate(m.me ? -888 : -192, -(y + h));
  if (m.me) { const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, '#f6f8fc'); l.addColorStop(1, '#c6cedd'); g.fillStyle = l; } else g.fillStyle = '#2b2f3a';
  rr(g, x, y, w, h, 38); g.fill();
  if (!m.me) { g.strokeStyle = 'rgba(210,220,240,.45)'; g.lineWidth = 3; g.stroke(); }
  if (m.transfer) {
    g.fillStyle = '#1fae5f'; g.beginPath(); g.arc(x + 86, y + h / 2, 52, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 62, y + h / 2 + 2); g.lineTo(x + 81, y + h / 2 + 22); g.lineTo(x + 114, y + h / 2 - 19); g.stroke();
    text(g, 'Transfer terkirim', x + 162, y + 70, { size: 46, fill: '#14161c', align: 'left' });
    text(g, 'Bukti TF 🧾', x + 162, y + 132, { size: 40, weight: 700, fill: '#4b5160', align: 'left' });
  } else m.lines.forEach((l, i) => text(g, l, x + 36, y + 64 + i * 68, { size: 50, weight: 800, fill: m.me ? '#14161c' : '#fff', align: 'left' }));
  g.restore();
}
function badge(t, label, y, t0, rot) {
  const s = slam(t, t0, 2.2); if (!s) return;
  g.save(); g.translate(540, y); g.rotate(rot); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
  g.fillStyle = '#ffd93d'; rr(g, -440, -72, 880, 144, 72); g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke();
  text(g, label, 0, 8, { font: 'Bangers', weight: 400, size: 98, fill: '#12131a', maxW: 800 });
  g.restore();
}
function s5(t) {
  brandBg(t);
  const enter = outBack(prog(t, S5, 0.45), 1.2);
  g.save(); g.translate(0, (1 - enter) * 900);
  g.translate(540, 1540); g.scale(0.9, 0.9); g.translate(-540, -1540);
  g.translate(540, 920); g.rotate(Math.sin(t * 0.9) * 0.008); g.translate(-540, -920);
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 80; g.shadowOffsetY = 30;
  g.fillStyle = '#07080b'; rr(g, 140, 300, 800, 1240, 92); g.fill(); g.shadowColor = 'transparent';
  const rim = g.createLinearGradient(140, 300, 940, 1540); rim.addColorStop(0, '#f4f6fb'); rim.addColorStop(0.5, '#6d7686'); rim.addColorStop(1, '#dfe4ee');
  g.strokeStyle = rim; g.lineWidth = 9; g.stroke();
  g.fillStyle = '#12141a'; rr(g, 164, 324, 752, 1192, 70); g.fill();
  g.save(); g.clip();
  g.fillStyle = '#20242e'; g.fillRect(164, 324, 752, 168);
  g.save(); g.beginPath(); g.arc(262, 410, 54, 0, 7); g.clip(); g.drawImage(I.logo, 208, 356, 108, 108); g.restore();
  text(g, 'Babeh Cell', 338, 390, { size: 46, align: 'left' });
  g.fillStyle = '#35d07f'; g.beginPath(); g.arc(348, 442, 10, 0, 7); g.fill();
  text(g, 'online', 368, 443, { size: 30, weight: 700, fill: '#aeb6c6', align: 'left' });
  const rows = []; let y = 530;
  for (const m of CHAT) {
    if (m.typing && t >= m.typing && t < m.at) rows.push({ typing: true, y, h: 96 });
    if (t >= m.at) { rows.push({ m, y, h: bubbleH(m) }); y += bubbleH(m) + 24; }
  }
  const last = rows[rows.length - 1];
  const need = last ? Math.max(0, last.y + last.h - 1480) : 0;
  const prev = rows.length > 1 ? Math.max(0, rows[rows.length - 2].y + rows[rows.length - 2].h - 1480) : 0;
  const scroll = last?.m ? lerp(prev, need, outCubic(prog(t, last.m.at, 0.25))) : need;
  g.save(); g.beginPath(); g.rect(164, 492, 752, 1024); g.clip(); g.translate(0, -scroll);
  for (const r of rows) {
    if (r.typing) {
      g.fillStyle = '#2b2f3a'; rr(g, 192, r.y, 180, 96, 40); g.fill();
      for (let i = 0; i < 3; i++) { g.fillStyle = '#c3cbda'; g.beginPath(); g.arc(240 + i * 42, r.y + 48 - Math.abs(Math.sin(t * 9 - i * 0.7)) * 16, 13, 0, 7); g.fill(); }
    } else bubble(r.m, r.y, t);
  }
  g.restore(); g.restore(); g.restore();
  badge(t, '🚀 FAST RESPON', 378, 16.78, -0.035);
  if (t < 20.1) badge(t, '📶 TAJDID WIFI & IDHOFI', 1660, 17.9, 0.028);
  else badge(t, '💵 CASH KHUSUS ASYIR', 1660, 20.1, -0.025);
  flash(t, S5, 0.25);
}

// ───────── 6. WIFI IS BACK… and Emak finally says it ─────────
const REACT = 26.7, FAKE = 27.0;
function s6(t) {
  if (t < FAKE - 0.3) {
    const z = 1.02 + 0.12 * inOut(prog(t, 24.7, 1.6)) + 0.04 * outBack(prog(t, 25.9, 0.25));
    videoCall(t, t < 24.75 ? 'emak_talk' : 'emak_tease', z);
    callChrome(t, t - S6 + 13);
    title(t, 23.22, 'YANG PENTING ITU…', 392, 112, '#fff', '#14060a');
    title(t, 24.82, 'KAPAN BAWA MANTU?!', 540, 150, '#ffe14d', '#14060a', -0.03, { stroke2: '#fff', sw2: 46 });
    if (t > 24.82) for (let i = 0; i < 14; i++) { const p = ((t - 24.82) * 0.55 + rnd(i)) % 1; text(g, i % 3 ? '💍' : '❤️', (i % 2 ? 60 : 900) + rnd(i + 1) * 120, 1500 - p * 900, { size: 52 + rnd(i + 2) * 30, alpha: Math.sin(p * Math.PI) }); }
    // the signal comes back
    const back = 1 - prog(t, 22.95, 0.2);
    if (back > 0) {
      g.save(); g.globalAlpha = back; g.fillStyle = '#0f7a46'; g.fillRect(0, 0, W, H);
      wifi(540, 880, 260, Math.min(3, Math.floor((t - S6) * 9)), '#fff');
      title(t, S6 + 0.05, 'WIFI NYALA LAGI!', 1300, 140, '#fff', '#053a1f');
      g.restore();
    }
  } else if (t < FAKE) {
    // double-take
    g.fillStyle = '#2b0710'; g.fillRect(0, 0, W, H);
    speedLines(g, t, 540, 900, 'rgba(255,255,255,.5)', 80, 480);
    const k = 2.25 + 0.5 * (1 - outCubic(prog(t, REACT, 0.2)));
    g.drawImage(I.router, 540 - 432 * k, 900 - 270 * k, I.router.width * k, I.router.height * k);
    title(t, REACT, '!!!', 450, 300, '#ffe14d', '#14060a', 0.06);
  } else {
    // …so he pretends to freeze
    const jump = Math.floor(t * 1.6); // the "frozen" picture only jumps now and then
    backdrop(ROOM_BLUR, 1.25, 540, 900);
    const k = 1.5 * (1 + (rnd(jump) - 0.5) * 0.05);
    g.drawImage(I.fake, 540 - 317 * k + (rnd(jump + 3) - 0.5) * 46, 930 - 272 * k + (rnd(jump + 5) - 0.5) * 26, I.fake.width * k, I.fake.height * k);
    const spike = Math.max(1 - prog(t, FAKE, 0.35), t % 0.625 < 0.12 ? 0.55 : 0);
    glitch(t, 0.12 + 0.6 * spike);
    pill(540, 272, 'Koneksi buruk…', { size: 34, bg: 'rgba(232,40,63,.92)' });
    title(t, 27.15, 'SINYAL PURA-PURA', 392, 118, '#fff', '#14060a');
    title(t, 27.4, 'JELEK 😂', 540, 160, '#ffe14d', '#14060a');
    pill(540, 1440, 'padahal sinyalnya full 🤫', { size: 42, bg: 'rgba(15,122,70,.95)', s: slam(t, 28.5, 2), icon: (x, y) => wifi(x, y - 6, 34, 3, '#fff') });
    // Emak is not buying it
    const e = outBack(prog(t, 30.45, 0.4), 1.4);
    if (t >= 30.45) {
      g.save(); g.translate(210 - (1 - e) * 500, 780); g.scale(0.88, 0.88);
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.fillStyle = '#e8d9c4'; g.beginPath(); g.arc(0, 0, 196, 0, 7); g.fill(); g.shadowColor = 'transparent';
      g.save(); g.beginPath(); g.arc(0, 0, 190, 0, 7); g.clip(); g.drawImage(HOME_SOFT, -270, -430, 540, 960); g.drawImage(I.emak_angry, -212, -205, 424, 424 * I.emak_angry.height / I.emak_angry.width); g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 196, 0, 7); g.stroke();
      g.restore();
      text(g, 'Hmm… 😒', 862, 790, { font: 'Bangers', weight: 400, size: 104, fill: '#fff', stroke: '#14060a', sw: 24, rot: -0.06, scale: slam(t, 30.7, 2) });
    }
  }
  dialog(t);
  flash(t, S6, 0.25); flash(t, REACT, 0.12); flash(t, FAKE, 0.18);
}

// ───────── 7. CALL TO ACTION ─────────
function panel(x, y, w, h, t, t0, draw) {
  const k = outBack(prog(t, t0, 0.4), 1.3); if (t < t0) return;
  g.save(); g.globalAlpha = clamp((t - t0) * 6); g.translate(0, (1 - k) * 160);
  const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, 'rgba(52,57,70,.92)'); l.addColorStop(1, 'rgba(18,20,27,.94)');
  g.fillStyle = l; rr(g, x, y, w, h, 46); g.fill();
  g.strokeStyle = 'rgba(225,232,248,.65)'; g.lineWidth = 3.5; g.stroke();
  draw(); g.restore();
}
function s7(t) {
  brandBg(t);
  logoDisc(540, 250, 310, t, S7 + 0.1);
  text(g, 'BABEH CELL', 540, 520, { size: 132, fill: silver, shadow: 'rgba(0,0,0,.6)', scale: slam(t, 32.25, 1.8), maxW: 1000 });
  text(g, '⚡ FAST RESPON  •  TF / CASH ASYIR', 540, 624, { size: 46, fill: '#ffd93d', scale: pop(t, 32.5), maxW: 990 });
  text(g, 'Tajdid WiFi & Idhofi  •  Pulsa All Operator  •  dll', 540, 690, { size: 32, weight: 700, fill: '#c6cedd', alpha: prog(t, 32.7, 0.3), maxW: 990 });
  const bs = slam(t, 32.85, 2) * (1 + 0.035 * Math.max(0, Math.sin((t - 33.5) * 6)));
  if (bs) {
    g.save(); g.translate(540, 802); g.scale(bs, bs);
    g.shadowColor = 'rgba(255,217,61,.55)'; g.shadowBlur = 46; g.fillStyle = '#ffd93d'; rr(g, -420, -68, 840, 136, 68); g.fill(); g.shadowColor = 'transparent';
    text(g, 'ORDER SEKARANG!', 0, 8, { font: 'Bangers', weight: 400, size: 100, fill: '#111218' });
    g.restore();
  }
  panel(70, 905, 940, 232, t, 33.1, () => {
    text(g, 'CHAT / CALL WHATSAPP', 540, 950, { size: 32, weight: 800, fill: '#aeb8cc' });
    text(g, '+62 852-1966-2235', 540, 1020, { size: 76, fill: silver });
    text(g, 'wa.me/6285219662235', 540, 1092, { size: 42, weight: 800, fill: '#fff' });
  });
  panel(70, 1165, 940, 270, t, 33.45, () => {
    g.fillStyle = '#fff'; rr(g, 100, 1192, 216, 216, 20); g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(I.qr_group, 108, 1200, 200, 200); g.imageSmoothingEnabled = true;
    text(g, 'JOIN GRUP', 350, 1228, { size: 50, fill: silver, align: 'left' });
    text(g, 'BABEH CELL!', 350, 1286, { size: 50, fill: silver, align: 'left' });
    text(g, 'chat.whatsapp.com/', 350, 1346, { size: 33, weight: 700, fill: '#fff', align: 'left' });
    text(g, 'H4rhh8KTTG9HfQmtvax6r5', 350, 1392, { size: 40, weight: 800, fill: '#fff', align: 'left', maxW: 630 });
  });
  const up = outBack(prog(t, 33.8, 0.5), 1.4);
  if (t >= 33.8) drawChar(g, I.call, { x: 240, y: 2550 + (1 - up) * 500, h: 1100, sway: Math.sin(onTwos(t) * 3) * 0.006, breathe: Math.abs(Math.sin(onTwos(t) * 3)) * 0.003, crop: 0.55 });
  const bub = pop(t, 34.35);
  if (bub) {
    g.save(); g.translate(730, 1650); g.scale(bub, bub); g.rotate(-0.025);
    g.fillStyle = '#fff'; rr(g, -285, -130, 570, 260, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 20); g.lineTo(-360, 80); g.lineTo(-240, 88); g.fill();
    text(g, 'WIFI MATI?', 0, -46, { font: 'Bangers', weight: 400, size: 80, fill: '#111218' });
    text(g, 'BABEH CELL AJA!', 0, 46, { font: 'Bangers', weight: 400, size: 82, fill: '#c4071f' });
    g.restore();
  }
  for (let i = 0; i < 10; i++) { const p = (t * 0.8 + rnd(i)) % 1; sparkle(g, 120 + rnd(i + 1) * 840, 130 + rnd(i + 2) * 520, 26 * Math.sin(p * Math.PI), '#eef2fa', 0.8); }
  flash(t, S7, 0.3);
}

const SCENES = [[S1, s1], [S2, s2], [S3, s3], [S4, s4], [S5, s5], [S6, s6], [S7, s7]];
function frame(t) {
  g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high';
  let i = SCENES.length - 1; while (t < SCENES[i][0]) i--;
  g.save(); SCENES[i][1](t); g.restore();
  header(t); footer(t);
  if (t > DURATION - 0.25) { g.fillStyle = `rgba(0,0,0,${prog(t, DURATION - 0.25, 0.25)})`; g.fillRect(0, 0, W, H); }
}
window.__frame = frame;
window.__jpeg = (t, q = 0.94) => { frame(t); return document.getElementById('c').toDataURL('image/jpeg', q); };
frame(0);
window.__ready = true;
