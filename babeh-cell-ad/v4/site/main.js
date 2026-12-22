import { W, H, clamp, lerp, prog, outCubic, inOut, outBack, rnd, onTwos, loadImg, rr, text, silver, slam, pop, speedLines, sunburst, sparkle, drawChar, captions } from './lib.js';

// ?k=2 renders natively at 2160×3840. Scenes keep drawing in 1080×1920 units.
const K = Number(new URLSearchParams(location.search).get('k') || 1);
const cv = document.getElementById('c'); cv.width = 1080 * K; cv.height = 1920 * K;
const g = cv.getContext('2d');
// shadows ignore the canvas transform, so scale them by hand
for (const p of ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']) {
  const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, p);
  Object.defineProperty(g, p, { get: () => d.get.call(g) / K, set: (v) => d.set.call(g, v * K) });
}
const names = ['bapak_shout', 'bapak_touched', 'bapak_puzzled', 'ucup_nervous', 'ucup_beg', 'dul', 'call', 'eureka', 'logo', 'qr_group'];
const I = {};
await Promise.all(names.map(async (n) => (I[n] = await loadImg(`./img/${n}.png`))));
for (const n of ['room', 'study', 'pelaminan']) I[n] = await loadImg(`./img/${n}.jpg`);
await Promise.all(['300 40px Montserrat', '700 40px Montserrat', '800 40px Montserrat', '900 40px Montserrat', '400 40px Bangers'].map((f) => document.fonts.load(f)));

// ───────── scene starts (the voice lines in audio.py are placed against these) ─────────
const S1 = 0, S2 = 2.1, S3 = 5.45, S4 = 8.9, S5 = 12.65, S6 = 16.0, S7 = 22.3, S8 = 25.2, S9 = 30.2, S10 = 33.4;
export const DURATION = 39.0;
const LOGO_SLAM = 17.1, CHAT_IN = 17.85;

function graded(img, filter) {
  const c = document.createElement('canvas'); c.width = 1080 * K; c.height = 1920 * K;
  const x = c.getContext('2d'); x.filter = filter.replace(/([\d.]+)px/, (_, n) => `${n * K}px`); x.imageSmoothingQuality = 'high';
  x.drawImage(img, -30 * K, -54 * K, 1140 * K, 2028 * K); return c;
}
const ROOM_SOFT = graded(I.room, 'blur(4px) brightness(0.95)');
const ROOM_DARK = graded(I.room, 'blur(22px) brightness(0.28) grayscale(0.9)');
const STUDY_SOFT = graded(I.study, 'blur(3px) brightness(1.35) saturate(1.1)');
const STUDY_COLD = graded(I.study, 'blur(6px) brightness(0.8) saturate(0.5)');
const PELAMINAN = graded(I.pelaminan, 'blur(2px) brightness(1.0)');
const small = document.createElement('canvas'); small.width = 54; small.height = 96;
// Ucup's soul, for when the wedding goes to someone else
const GHOST = (() => {
  const i = I.ucup_nervous, c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
  const x = c.getContext('2d'); x.drawImage(i, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(150,205,255,.72)'; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; const f = x.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, '#000'); f.addColorStop(0.55, '#000'); f.addColorStop(0.95, 'rgba(0,0,0,0)'); x.fillStyle = f; x.fillRect(0, 0, c.width, c.height);
  return c;
})();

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
function shade(y0 = 1350, a = 0.7) {
  const b = g.createLinearGradient(0, y0, 0, H); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = b; g.fillRect(0, y0, W, H - y0);
}
function shake(t, amount) { if (amount > 0) g.translate((rnd(Math.floor(t * 30)) - 0.5) * amount, (rnd(Math.floor(t * 30) + 4) - 0.5) * amount); }
const title = (t, t0, str, y, size, fill, edge = '#14060a', rot = -0.03, extra = {}) =>
  text(g, str, 540, y, { font: 'Bangers', weight: 400, size, fill, stroke: edge, sw: size * 0.19, scale: slam(t, t0, 2), rot, maxW: 1000, ...extra });

// bad-connection look: blocky pixels and torn scanlines over whatever is already drawn
function glitch(t, amount) {
  if (amount <= 0) return;
  const s = small.getContext('2d'); s.drawImage(g.canvas, 0, 0, small.width, small.height);
  g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = clamp(amount); g.drawImage(small, 0, 0, W, H); g.restore();
  const f = Math.floor(t * 16);
  for (let i = 0; i < 9; i++) {
    const y = rnd(i + f * 13) * 1850, h = 12 + rnd(i * 5 + f) * 60, dx = (rnd(i * 9 + f) - 0.5) * 170 * amount;
    g.drawImage(g.canvas, 0, y * K, W * K, h * K, dx, y, W, h);
    g.fillStyle = i % 2 ? 'rgba(0,255,230,.12)' : 'rgba(255,0,90,.12)'; g.fillRect(dx, y, W, h);
  }
}
function greyOut(a = 0.85) { g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = a; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.restore(); }
function pill(x, y, label, o = {}) {
  const { size = 36, bg = 'rgba(10,12,18,.72)', fill = '#fff', s = 1 } = o;
  if (s <= 0) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.font = `800 ${size}px Montserrat, "Noto Color Emoji"`;
  const w = g.measureText(label).width + size * 1.6, h = size * 1.9;
  g.fillStyle = bg; rr(g, -w / 2, -h / 2, w, h, h / 2); g.fill();
  text(g, label, 0, 3, { size, weight: 800, fill });
  g.restore();
}
function banner(t, t0, label, y, color = '#e8283f', rot = 0.04, size = 140) {
  const s = slam(t, t0, 3); if (!s) return;
  g.save(); g.translate(540, y); g.rotate(rot); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.fillStyle = color; rr(g, -460, -100, 920, 200, 40); g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = '#fff'; g.lineWidth = 10; g.stroke();
  text(g, label, 0, 8, { font: 'Bangers', weight: 400, size, maxW: 860 });
  g.restore();
}
function avatar(x, y, r, img, sx, sy, sw, sh) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 26; g.fillStyle = '#e8d9c4'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(x, y, r - 5, 0, 7); g.clip(); g.drawImage(img, sx * img.width, sy * img.height, sw * img.width, sw * img.width, x - r, y - r, r * 2, r * 2); g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}
const bapakFace = (x, y, r, img = I.bapak_puzzled) => avatar(x, y, r, img, 0.14, 0, 0.7, 0.7);
const clock = (s) => `00:${String(Math.max(0, Math.floor(s))).padStart(2, '0')}`;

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
  const a = t >= S10 ? 0 : t >= LOGO_SLAM && t < CHAT_IN ? 1 - prog(t, LOGO_SLAM, 0.12) : 1;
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
  handle(t >= S10 ? 745 : 540, 1855);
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

// captions, timed from the recorded words
const DLG = [
  [1640, [{ from: 2.3, to: 3.7, words: [['Serius,', 2.39], ['Pak!', 3.03]] }, { from: 3.75, to: 4.79, words: [['Saya', 3.83], ['tuh…', 4.07]] }]],
  [1640, [{ from: 5.85, to: 7.6, words: [['Maaf,', 5.91], ['pulsa', 6.71], ['Anda', 7.11]] }, { from: 7.6, to: 8.9, words: [['tidak', 7.67], ['mencukupi.', 7.95]] }]],
  [1640, [{ from: 12.65, to: 14.3, words: [['Dul', 12.71], ['saya', 13.03], ['suruh', 13.27], ['melamar.', 13.51]] }]],
  [1650, [{ from: 25.7, to: 27.5, words: [['Alhamdulillah…', 25.76]] }, { from: 27.5, to: 28.75, words: [['kalau', 27.6], ['begitu,', 27.84]] }]],
];
const dialog = (t) => DLG.forEach(([y, lines]) => captions(g, t, lines, y));

// ───────── 1. HOOK: the future father-in-law, right in your face ─────────
function s1(t) {
  g.save(); shake(t, 34 * (1 - prog(t, 0, 0.45)) + (t > 1.36 && t < 1.7 ? 18 : 0));
  backdrop(STUDY_SOFT, 1.08 + 0.05 * prog(t, 0, 2.1), 540, 800);
  speedLines(g, t, 540, 820, 'rgba(255,205,120,.5)', 70, 560, 1 - 0.5 * prog(t, 0.4, 0.6));
  const tq = onTwos(t);
  const h = 1620 * (1.2 - 0.2 * outCubic(prog(t, 0, 0.35)) + 0.06 * inOut(prog(t, 1.2, 0.9)));
  drawChar(g, I.bapak_shout, { x: 545, y: 2100, h, neck: 0.5, sway: Math.sin(tq * 9) * 0.004, tilt: Math.sin(tq * 13) * 0.014, breathe: Math.abs(Math.sin(tq * 11)) * 0.004 });
  g.restore();
  shade(1200, 0.75);
  pill(540, 280, `📞 Panggilan keluar · Calon Mertua  ${clock(12 + t)}`, { size: 32 });
  title(t, -1, 'KAMU SERIUS', 1390, 190, '#fff', '#14060a', -0.04, { scale: 1 + 0.06 * Math.max(0, 1 - prog(t, 0.45, 0.25)) });
  title(t, -1, 'SAMA ANAK SAYA?!', 1575, 170, '#ffe14d', '#14060a', -0.04, { stroke2: '#fff', sw2: 50 });
}

// ───────── 2. Ucup answers ─────────
function s2(t) {
  const L = t - S2;
  g.save();
  backdrop(ROOM_SOFT, 1.1 + 0.08 * prog(t, S2, 3.3), 540, 900);
  const tq = onTwos(t);
  const z = 1 + 0.14 * inOut(prog(t, 4.6, 0.85));
  g.translate(540, 900); g.scale(z, z); g.translate(-540, -900);
  drawChar(g, I.ucup_nervous, { x: 540 + Math.sin(tq * 26) * 5, y: 2030, h: 1500, neck: 0.55, sway: Math.sin(tq * 6) * 0.006, breathe: Math.abs(Math.sin(tq * 9)) * 0.006 });
  g.restore();
  for (let i = 0; i < 5; i++) { const p = (L * 1.4 + rnd(i)) % 1; text(g, '💧', (i % 2 ? 205 : 850) + rnd(i + 2) * 40, 720 + i * 60 + p * 260, { size: 60 + rnd(i) * 30, alpha: Math.sin(p * Math.PI) }); }
  shade(1350, 0.6);
  pill(540, 280, `📞 Panggilan keluar · Calon Mertua  ${clock(12 + t)}`, { size: 32 });
  // he is listening very carefully
  const e = outBack(prog(t, S2 + 0.1, 0.35), 1.5);
  if (e > 0) bapakFace(920 + (1 - e) * 300, 560, 128);
  title(t, 4.79, 'ENGGAK—', 1400, 270, '#ff4757', '#14060a', -0.06, { stroke2: '#fff', sw2: 72 });
  dialog(t);
  flash(t, S2, 0.16); flash(t, 4.79, 0.1);
}

// ───────── 3. OUT OF CREDIT ─────────
function s3(t) {
  g.save(); shake(t, 30 * (1 - prog(t, S3, 0.5)));
  backdrop(ROOM_SOFT, 1.18, 540, 900);
  drawChar(g, I.ucup_nervous, { x: 540, y: 2030, h: 1620, neck: 0.55 });
  g.restore();
  greyOut();
  glitch(t, 0.1 + 0.75 * (1 - prog(t, S3, 0.4)));
  g.fillStyle = 'rgba(8,8,16,.34)'; g.fillRect(0, 0, W, H);
  const n = Math.min(3, Math.floor((t - S3) / 0.32) + 1);
  text(g, 'tut… '.repeat(n).trim(), 540, 330, { font: 'Bangers', weight: 400, size: 96, fill: '#fff', stroke: '#14060a', sw: 18, rot: -0.03 });
  banner(t, 5.6, 'PULSA HABIS!', 1150, '#e8283f', -0.04, 170);
  const s = pop(t, 6.0, 0.35);
  if (s) {
    g.save(); g.translate(540, 1420); g.scale(s, s);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 36; g.fillStyle = '#f4f6fb'; rr(g, -440, -135, 880, 270, 48); g.fill(); g.shadowColor = 'transparent';
    text(g, '📵  Panggilan terputus', -390, -74, { size: 40, weight: 800, fill: '#c4071f', align: 'left' });
    text(g, 'Sisa pulsa: 0', -390, 6, { size: 74, fill: '#14161c', align: 'left' });
    text(g, 'Kalimatnya belum selesai…', -390, 84, { size: 40, weight: 700, fill: '#4b5160', align: 'left' });
    g.restore();
  }
  dialog(t);
  flash(t, S3, 0.18);
}

// ───────── 4. The text message ─────────
const SMS = [
  [['Oh,', 9.19], ['ENGGAK?', 9.75]],
  [['Ya', 10.71], ['sudah.', 10.87]],
  [['Besok…', 11.91]],
];
function s4(t) {
  backdrop(STUDY_COLD, 1.06 + 0.06 * prog(t, S4, 3.8), 540, 900);
  const tq = onTwos(t);
  drawChar(g, I.bapak_puzzled, { x: 540, y: 2090, h: 1300 + 90 * prog(t, S4, 3.8), neck: 0.5, sway: Math.sin(tq * 1.6) * 0.004, tilt: Math.sin(tq * 2.3) * 0.012 });
  const cold = g.createLinearGradient(0, 0, 0, H); cold.addColorStop(0, 'rgba(10,18,50,.55)'); cold.addColorStop(0.5, 'rgba(10,18,50,0)'); cold.addColorStop(1, 'rgba(10,18,50,.6)');
  g.fillStyle = cold; g.fillRect(0, 0, W, H);
  const k = outBack(prog(t, S4 + 0.08, 0.4), 1.3);
  g.save(); g.translate(0, (1 - k) * -700);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.shadowOffsetY = 18; g.fillStyle = '#f4f6fb'; rr(g, 70, 250, 940, 500, 54); g.fill(); g.shadowColor = 'transparent';
  bapakFace(166, 344, 56);
  text(g, 'Calon Mertua', 244, 320, { size: 46, fill: '#14161c', align: 'left' });
  text(g, 'SMS • sekarang', 244, 374, { size: 32, weight: 700, fill: '#6b7385', align: 'left' });
  SMS.forEach((line, i) => {
    g.font = '900 84px Montserrat';
    let x = 130;
    for (const [w, at] of line) {
      if (t >= at - 0.04) text(g, w, x, 480 + i * 104, { size: 84, fill: w === 'ENGGAK?' ? '#d3132b' : '#14161c', align: 'left' });
      g.font = '900 84px Montserrat'; x += g.measureText(`${w} `).width;
    }
  });
  g.restore();
  flash(t, S4, 0.14, '180,200,255');
}

// ───────── 5. Worst case: Dul gets the wedding ─────────
function s5(t) {
  const L = t - S5;
  backdrop(PELAMINAN, 1.04 + 0.08 * prog(t, S5, 3.3), 540, 900);
  const tq = onTwos(t);
  drawChar(g, I.dul, { x: 600, y: 1845, h: 1150 * outBack(prog(t, S5, 0.45), 1.2), neck: 0.8, sway: Math.sin(tq * 5) * 0.012, tilt: Math.sin(tq * 7) * 0.02 });
  // the soul leaves the body
  const up = prog(t, S5 + 0.5, 2.6);
  if (up > 0) drawChar(g, GHOST, { x: 250 + Math.sin(t * 4) * 30, y: 1900 - up * 430, h: 760, alpha: 0.95 * Math.min(1, up * 5), sway: Math.sin(t * 5) * 0.05 });
  for (let i = 0; i < 46; i++) { const p = (L * (0.18 + rnd(i) * 0.2) + rnd(i + 7)) % 1; g.save(); g.translate(rnd(i + 3) * W + Math.sin(t * 2 + i) * 40, p * 2000 - 40); g.rotate(t * 2 + i); g.fillStyle = i % 3 ? '#ffd7e2' : '#fff'; g.beginPath(); g.ellipse(0, 0, 15, 8, 0, 0, 7); g.fill(); g.restore(); }
  pill(540, 280, '💭 bayangan Ucup…', { size: 34, bg: 'rgba(255,255,255,.94)', fill: '#2a0f45', s: pop(t, S5 + 0.1) });
  shade(1450, 0.55);
  title(t, 14.3, 'GAGAL NIKAH', 450, 185, '#fff', '#5a0717', -0.05);
  title(t, 14.6, 'GARA-GARA PULSA 😭', 620, 128, '#ffe14d', '#5a0717', -0.05);
  dialog(t);
  flash(t, S5, 0.3, '255,240,200');
}

// ───────── 6. Babeh Cell ─────────
function brandBg(t) {
  g.drawImage(ROOM_DARK, 0, 0, W, H);
  const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, 'rgba(38,42,52,.88)'); l.addColorStop(0.5, 'rgba(10,11,15,.92)'); l.addColorStop(1, 'rgba(30,33,42,.9)');
  g.fillStyle = l; g.fillRect(0, 0, W, H);
  g.save(); g.translate(540, 560); g.rotate(t * 0.08);
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = 'rgba(200,212,235,.035)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1800, -130); g.lineTo(1800, 130); g.fill(); }
  g.restore();
  dust(t, 60, '215,225,245', 0.45);
}
function eureka(t) {
  sunburst(g, 540, 1000, t * 0.35, '#ffb020', '#ffd34a');
  const rg = g.createRadialGradient(540, 1000, 50, 540, 1000, 1200); rg.addColorStop(0, 'rgba(255,255,230,.95)'); rg.addColorStop(0.45, 'rgba(255,220,100,0)'); rg.addColorStop(1, 'rgba(190,80,0,.55)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  const j = prog(t, S6, 0.5), hop = Math.sin(j * Math.PI) * 120;
  const sq = 1 + 0.07 * Math.sin(j * Math.PI * 2);
  const tq = onTwos(t);
  drawChar(g, I.eureka, { x: 540, y: 1825 - hop, h: 1180, sx: 2 - sq, sy: sq, sway: Math.sin(tq * 5) * 0.006, breathe: Math.abs(Math.sin(tq * 5)) * 0.003 });
  for (let i = 0; i < 16; i++) { const p = (t * 1.3 + rnd(i)) % 1; sparkle(g, 80 + rnd(i + 1) * 920, 250 + rnd(i + 2) * 1400, (14 + rnd(i + 3) * 34) * Math.sin(p * Math.PI), '#fff', 0.95); }
  if (t < LOGO_SLAM) {
    title(t, 16.07, 'PULSA HABIS?', 420, 180, '#fff', '#3b1d02', -0.05);
    pill(540, 1520, 'Untung WiFi masih nyala 📶', { size: 40, s: pop(t, 16.35) });
  }
  logoDisc(540, 315, 370, t, LOGO_SLAM);
  title(t, 17.44, 'BABEH CELL!', 590, 150, '#fff', '#111216', -0.02);
  dialog(t);
  flash(t, S6, 0.25); flash(t, LOGO_SLAM, 0.2);
}
const CHAT = [
  { at: 17.95, me: true, lines: ['Beh, isiin pulsa!', 'DARURAT 😭'] },
  { at: 18.6, me: false, lines: ['Siap! All operator', 'bisa dibantu ⚡'], typing: 18.2 },
  { at: 19.55, me: false, lines: ['TF: BCA / Bank Jago'], typing: 19.05 },
  { at: 20.3, me: true, lines: ['Kalau cash?'] },
  { at: 20.85, me: false, lines: ['Bisa, khusus', 'daerah Asyir 👍'], typing: 20.45 },
  { at: 21.35, me: true, transfer: true },
  { at: 21.8, me: false, lines: ['Pulsa masuk ✅'], typing: 21.5 },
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
function chat(t) {
  brandBg(t);
  const enter = outBack(prog(t, CHAT_IN, 0.45), 1.2);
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
  badge(t, '🚀 FAST RESPON', 378, 18.05, -0.035);
  if (t < 20.75) badge(t, '📱 PULSA ALL OPERATOR', 1660, 18.55, 0.028);
  else badge(t, '💵 CASH KHUSUS ASYIR', 1660, 20.75, -0.025);
  flash(t, CHAT_IN, 0.2);
}
const s6 = (t) => (t < CHAT_IN ? eureka(t) : chat(t));

// ───────── 7. Calling back ─────────
function s7(t) {
  g.save(); shake(t, 22 * (1 - prog(t, S7, 0.5)) + (t > 24.19 && t < 24.6 ? 14 : 0));
  backdrop(ROOM_SOFT, 1.14, 540, 900);
  speedLines(g, t, 540, 850, 'rgba(255,190,70,.55)', 80, 520);
  const tq = onTwos(t);
  drawChar(g, I.ucup_beg, { x: 540 + Math.sin(tq * 20) * 5, y: 2040, h: 1500 + 120 * outBack(prog(t, 24.19, 0.3)), neck: 0.55, sway: Math.sin(tq * 8) * 0.008, breathe: Math.abs(Math.sin(tq * 9)) * 0.005 });
  g.restore();
  shade(1350, 0.65);
  pill(540, 280, 'Pulsa masuk ✅  Telepon lagi!', { size: 36, bg: 'rgba(15,122,70,.95)' });
  title(t, 22.5, 'ENGGAK MAIN-MAIN,', 405, 136, '#fff', '#14060a');
  title(t, 23.31, 'PAK!!', 560, 190, '#ffe14d', '#14060a');
  title(t, 24.19, 'SAYA SERIUS! 🔥', 1470, 140, '#fff', '#7a1500', -0.04);
  dialog(t);
  flash(t, S7, 0.25);
}

// ───────── 8. This time HE calls ─────────
function ringing(t) {
  g.drawImage(STUDY_COLD, 0, 0, W, H);
  g.fillStyle = 'rgba(8,10,20,.55)'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 3; i++) { const p = ((t - S8) * 2.2 + i / 3) % 1; g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - p)})`; g.lineWidth = 8; g.beginPath(); g.arc(540, 760, 220 + p * 260, 0, 7); g.stroke(); }
  g.save(); g.translate(540, 760); g.rotate(Math.sin(t * 60) * 0.06); bapakFace(0, 0, 220); g.restore();
  text(g, 'Calon Mertua', 540, 1140, { size: 92 });
  text(g, 'memanggil…', 540, 1240, { size: 48, weight: 700, fill: '#c6cedd' });
  for (const [x, c] of [[330, '#f0364a'], [750, '#1fae5f']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 1520, 90, 0, 7); g.fill(); text(g, '📞', x, 1526, { size: 76 }); }
}
function s8(t) {
  if (t < 25.65) { ringing(t); flash(t, S8, 0.14); return; }
  backdrop(STUDY_SOFT, 1.05 + 0.08 * prog(t, 25.65, 4.5), 540, 800);
  const glow = g.createRadialGradient(540, 800, 100, 540, 900, 1200); glow.addColorStop(0, 'rgba(255,214,140,.45)'); glow.addColorStop(1, 'rgba(255,214,140,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const tq = onTwos(t);
  drawChar(g, I.bapak_touched, { x: 540, y: 2110, h: 1540 + 140 * inOut(prog(t, 28.6, 1.4)), neck: 0.5, sway: Math.sin(tq * 1.8) * 0.005, tilt: Math.sin(tq * 2.6) * 0.016 });
  for (let i = 0; i < 14; i++) { const p = (t * 0.55 + rnd(i)) % 1; sparkle(g, 80 + rnd(i + 1) * 920, 350 + rnd(i + 2) * 900, (10 + rnd(i + 3) * 26) * Math.sin(p * Math.PI), '#fff3c4', 0.9); }
  shade(1250, 0.75);
  pill(540, 280, `📞 Calon Mertua  ${clock(t - 25.65)}`, { size: 36 });
  pill(540, 372, 'Bapak yang nelpon balik 😳', { size: 32, bg: 'rgba(255,255,255,.93)', fill: '#14161c', s: pop(t, 25.75) });
  title(t, 28.8, 'MAHARNYA', 1330, 190, '#fff', '#14060a', -0.04);
  title(t, 29.36, 'CUKUP…', 1510, 210, '#ffe14d', '#14060a', -0.04, { stroke2: '#fff', sw2: 58 });
  dialog(t);
  flash(t, 25.65, 0.25, '255,230,170');
}

// ───────── 9. …and HIS credit runs out ─────────
function s9(t) {
  if (t < 30.7) {
    g.save(); shake(t, 34 * (1 - prog(t, S9, 0.45)));
    backdrop(STUDY_SOFT, 1.14, 540, 800);
    drawChar(g, I.bapak_puzzled, { x: 540, y: 2110, h: 1620, neck: 0.5 });
    g.restore();
    greyOut(0.8);
    glitch(t, 0.12 + 0.7 * (1 - prog(t, S9, 0.35)));
    text(g, 'tut… tut…', 540, 330, { font: 'Bangers', weight: 400, size: 100, fill: '#fff', stroke: '#14060a', sw: 18 });
    banner(t, S9 + 0.05, 'PULSA BAPAK HABIS 💀', 1400, '#e8283f', -0.04, 130);
    flash(t, S9, 0.14);
    return;
  }
  g.save(); shake(t, 26 * (1 - prog(t, 30.78, 0.5)) + (t > 32.54 ? 14 : 0));
  g.fillStyle = '#2b0710'; g.fillRect(0, 0, W, H);
  const bg = g.createRadialGradient(540, 900, 100, 540, 900, 1300); bg.addColorStop(0, '#8a1c33'); bg.addColorStop(1, '#14030a'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  speedLines(g, t, 540, 900, 'rgba(255,255,255,.42)', 90, 520);
  const tq = onTwos(t);
  drawChar(g, I.ucup_beg, { x: 540 + Math.sin(tq * 24) * 7, y: 2140, h: 1420 + 190 * inOut(prog(t, 32.4, 0.6)), neck: 0.55, sway: Math.sin(tq * 9) * 0.01 });
  g.restore();
  shade(1300, 0.7);
  title(t, 30.78, 'CUKUP APA,', 390, 175, '#fff', '#14060a', -0.05);
  title(t, 31.66, 'PAK?!', 570, 240, '#ffe14d', '#14060a', -0.05, { stroke2: '#fff', sw2: 62 });
  pill(540, 1500, 'Menurut lo maharnya cukup apa? 👇', { size: 40, bg: 'rgba(255,255,255,.96)', fill: '#14161c', s: slam(t, 32.1, 1.8) });
  dialog(t);
  flash(t, 30.7, 0.18);
}

// ───────── 10. CALL TO ACTION ─────────
function panel(x, y, w, h, t, t0, draw) {
  const k = outBack(prog(t, t0, 0.4), 1.3); if (t < t0) return;
  g.save(); g.globalAlpha = clamp((t - t0) * 6); g.translate(0, (1 - k) * 160);
  const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, 'rgba(52,57,70,.92)'); l.addColorStop(1, 'rgba(18,20,27,.94)');
  g.fillStyle = l; rr(g, x, y, w, h, 46); g.fill();
  g.strokeStyle = 'rgba(225,232,248,.65)'; g.lineWidth = 3.5; g.stroke();
  draw(); g.restore();
}
function s10(t) {
  const A = S10;
  brandBg(t);
  logoDisc(540, 250, 310, t, A + 0.1);
  text(g, 'BABEH CELL', 540, 520, { size: 132, fill: silver, shadow: 'rgba(0,0,0,.6)', scale: slam(t, A + 0.45, 1.8), maxW: 1000 });
  text(g, 'TF BCA / BANK JAGO  •  CASH KHUSUS ASYIR', 540, 624, { size: 40, fill: '#ffd93d', scale: pop(t, A + 0.7), maxW: 990 });
  text(g, '⚡ Fast Respon  •  Pulsa All Operator  •  Tajdid WiFi & Idhofi', 540, 690, { size: 31, weight: 700, fill: '#c6cedd', alpha: prog(t, A + 0.9, 0.3), maxW: 990 });
  const bs = slam(t, A + 1.05, 2) * (1 + 0.035 * Math.max(0, Math.sin((t - A - 1.7) * 6)));
  if (bs) {
    g.save(); g.translate(540, 802); g.scale(bs, bs);
    g.shadowColor = 'rgba(255,217,61,.55)'; g.shadowBlur = 46; g.fillStyle = '#ffd93d'; rr(g, -420, -68, 840, 136, 68); g.fill(); g.shadowColor = 'transparent';
    text(g, 'ORDER SEKARANG!', 0, 8, { font: 'Bangers', weight: 400, size: 100, fill: '#111218' });
    g.restore();
  }
  panel(70, 905, 940, 232, t, A + 1.3, () => {
    text(g, 'CHAT / CALL WHATSAPP', 540, 950, { size: 32, weight: 800, fill: '#aeb8cc' });
    text(g, '+62 852-1966-2235', 540, 1020, { size: 76, fill: silver });
    text(g, 'wa.me/6285219662235', 540, 1092, { size: 42, weight: 800, fill: '#fff' });
  });
  panel(70, 1165, 940, 270, t, A + 1.65, () => {
    g.fillStyle = '#fff'; rr(g, 100, 1192, 216, 216, 20); g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(I.qr_group, 108, 1200, 200, 200); g.imageSmoothingEnabled = true;
    text(g, 'JOIN GRUP', 350, 1228, { size: 50, fill: silver, align: 'left' });
    text(g, 'BABEH CELL!', 350, 1286, { size: 50, fill: silver, align: 'left' });
    text(g, 'chat.whatsapp.com/', 350, 1346, { size: 33, weight: 700, fill: '#fff', align: 'left' });
    text(g, 'H4rhh8KTTG9HfQmtvax6r5', 350, 1392, { size: 40, weight: 800, fill: '#fff', align: 'left', maxW: 630 });
  });
  const up = outBack(prog(t, A + 2.0, 0.5), 1.4);
  if (t >= A + 2.0) drawChar(g, I.call, { x: 240, y: 2550 + (1 - up) * 500, h: 1100, sway: Math.sin(onTwos(t) * 3) * 0.006, breathe: Math.abs(Math.sin(onTwos(t) * 3)) * 0.003, crop: 0.55 });
  const bub = pop(t, A + 2.55);
  if (bub) {
    g.save(); g.translate(730, 1650); g.scale(bub, bub); g.rotate(-0.025);
    g.fillStyle = '#fff'; rr(g, -285, -130, 570, 260, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 20); g.lineTo(-360, 80); g.lineTo(-240, 88); g.fill();
    text(g, 'PULSA HABIS?', 0, -46, { font: 'Bangers', weight: 400, size: 80, fill: '#111218' });
    text(g, 'BABEH CELL AJA!', 0, 46, { font: 'Bangers', weight: 400, size: 82, fill: '#c4071f' });
    g.restore();
  }
  // sparkles stay around the logo, clear of the words
  for (let i = 0; i < 10; i++) { const p = (t * 0.8 + rnd(i)) % 1; sparkle(g, i % 2 ? 130 + rnd(i + 1) * 220 : 730 + rnd(i + 1) * 220, 110 + rnd(i + 2) * 300, 26 * Math.sin(p * Math.PI), '#eef2fa', 0.8); }
  flash(t, S10, 0.3);
}

const SCENES = [[S1, s1], [S2, s2], [S3, s3], [S4, s4], [S5, s5], [S6, s6], [S7, s7], [S8, s8], [S9, s9], [S10, s10]];
function frame(t) {
  g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high';
  let i = SCENES.length - 1; while (t < SCENES[i][0]) i--;
  g.save(); SCENES[i][1](t); g.restore();
  header(t); footer(t);
  if (t > DURATION - 0.25) { g.fillStyle = `rgba(0,0,0,${prog(t, DURATION - 0.25, 0.25)})`; g.fillRect(0, 0, W, H); }
}
window.__frame = frame;
window.__jpeg = (t, q = 0.94) => { frame(t); return cv.toDataURL('image/jpeg', q); };
frame(0);
window.__ready = true;
