// Episode 5 — "Jangan Potong Reff-nya". Every frame is a pure function of time.
import { W, H, clamp, lerp, prog, outCubic, inOut, rnd, loadImg, rr, text, silver, slam, pop, speedLines, sunburst, sparkle, captions } from './lib.js';
import { initGL, loadPuppet, drawPuppet } from './puppet.js';

// ?k=2 renders natively at 2160×3840. Scenes keep drawing in 1080×1920 units.
const K = Number(new URLSearchParams(location.search).get('k') || 1);
function context(cv) {
  cv.width = 1080 * K; cv.height = 1920 * K;
  const x = cv.getContext('2d');
  // shadows ignore the canvas transform, so scale them by hand
  for (const p of ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']) {
    const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, p);
    Object.defineProperty(x, p, { get: () => d.get.call(x) / K, set: (v) => d.set.call(x, v * K) });
  }
  return x;
}
const cv = document.getElementById('c');
const screen = context(cv), bufA = context(document.createElement('canvas')), bufB = context(document.createElement('canvas')), bufC = context(document.createElement('canvas'));
let g = screen;

const TM = await (await fetch('./timing.json')).json();
const VOICE = await (await fetch('./voice.json')).json();
const VO = TM.vo, SC = TM.scene;
export const DURATION = TM.duration;

// stand-in timing for lines that are not recorded yet, so captions and mouths still move
function standIn(str, dur) {
  const words = str.split(' '), total = words.reduce((a, w) => a + w.length + 2, 0);
  let at = 0.05;
  const timed = words.map((w) => { const d = ((w.length + 2) / total) * (dur - 0.1); const r = [w, at, at + d * 0.85]; at += d; return r; });
  const env = Array.from({ length: Math.round(dur * 100) }, (_, i) => Math.round(Math.max(0, ...timed.map(([, a, b]) => (i / 100 > a && i / 100 < b ? Math.abs(Math.sin((Math.PI * 2 * (i / 100 - a)) / (b - a))) : 0))) * 90));
  return { dur, env, words: timed };
}
const LINES = {
  d1: ['Kenapa... kamu pergi...', 2.9], ad: ['BELI SEKARANG! BELI! BELI! BELI!', 3.1], d2: ['LAGI REFF-NYA, WOY!!', 1.7],
  d3: ['Mau Premium... tapi saldo Fawry gue kosong!', 3.9], zadi: ['Santai. Chat Babeh Cell aja.', 2.2],
  n1: ['Spotify atau Netflix, bayar pakai Fawry Pay! Chat Babeh Cell, kirim detailnya, transfer BCA atau Bank Jago. Beres!', 7.5],
  d4: ['Yeees! Nyala lagi!', 2.6], camer: ['Kamu serius sama anak saya?!', 2.0], d5: ['HAH?!', 0.55],
  n2: ['Babeh Cell aja! Order sekarang!', 2.7],
};
for (const [n, [str, dur]] of Object.entries(LINES)) VOICE[n] ??= standIn(str, dur);
VOICE.d2a = VOICE.d2; // the cold open replays the scream

initGL(1080 * K, 1920 * K);
const I = {};
for (const n of ['logo', 'qr_group']) I[n] = await loadImg(`./img/${n}.png`);
for (const n of ['ext', 'room', 'sky', 'eyes', 'study']) I[n] = await loadImg(`./img/${n}.jpg`);
const P = {};
for (const n of ['daffa_shy', 'zadi']) P[n] = await loadPuppet(n);
for (const n of ['galau', 'rage', 'fly', 'bapak']) P[n] = await loadPuppet(n);
await Promise.all(['300 40px Montserrat', '700 40px Montserrat', '800 40px Montserrat', '900 40px Montserrat', '400 40px Bangers'].map((f) => document.fonts.load(f)));

// ───────── background layers ─────────
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function baked(img, w, filter) {
  const c = canvas(w, Math.round((w * 16) / 9)), x = c.getContext('2d');
  x.filter = filter.replace(/([\d.]+)px/g, (_, n) => `${(n * w) / 1080}px`); x.imageSmoothingQuality = 'high';
  const m = c.width * 0.02; x.drawImage(img, -m, (-m * 16) / 9, c.width + 2 * m, c.height + (2 * m * 16) / 9);
  return c;
}
const EXT = I.ext;
const EXT_GLOW = baked(I.ext, 540, 'blur(14px) brightness(1.5) saturate(1.3)');
const ROOM = baked(I.room, 1800 * Math.min(K, 2), 'blur(1.4px)');
const ROOM_GLOW = baked(I.room, 540, 'blur(16px) brightness(1.4) saturate(1.3)');
const ROOM_DARK = baked(I.room, 1080 * K, 'blur(7px) brightness(0.42) saturate(0.8)');
const ROOM_WARM = baked(I.room, 1080 * K, 'blur(5px) brightness(1.25) saturate(1.1) sepia(0.35) hue-rotate(-12deg)');
const ROOM_FAR = baked(I.room, 540 * K, 'blur(22px) brightness(0.3) grayscale(0.85)');
const SKY = I.sky;
const SKY_GLOW = baked(I.sky, 540, 'blur(18px) brightness(1.2) saturate(1.2)');
const STUDY = baked(I.study, 1080 * K, 'blur(2px) brightness(1.35)');

// Show the part of a 9:16 layer a virtual camera sees: centre (cx, cy) in screen units, zoom z.
function view(img, z = 1, cx = 540, cy = 960) {
  const k = img.width / W, sw = (W / z) * k, sh = (H / z) * k;
  const sx = clamp(cx * k - sw / 2, 0, img.width - sw), sy = clamp(cy * k - sh / 2, 0, img.height - sh);
  g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
}
function glow(img, a, z, cx, cy) { g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha *= a; view(img, z, cx, cy); g.restore(); }

// ───────── acting: voice, idle life, springs ─────────
function envAt(name, t) { const v = VOICE[name], i = Math.floor((t - VO[name]) * 100); return i < 0 || i >= v.env.length ? 0 : v.env[i] / 99; }
const loud = (lines, t) => Math.max(0, ...lines.map((n) => envAt(n, t)));
// mouths change shape at 15 per second, the way anime does it; bodies move at the full 60
const mouthOf = (lines, t) => { const q = Math.floor(t * 15) / 15; return (loud(lines, q) + loud(lines, q + 0.033)) / 2; };
const energy = (lines, t) => { let s = 0; for (let i = -4; i <= 4; i++) s += loud(lines, t + i * 0.025); return s / 9; };
const kick = (t, t0, f = 15, d = 6.5) => (t < t0 ? 0 : Math.exp(-(t - t0) * d) * Math.sin((t - t0) * f));
const spring = (t, t0, f = 12, d = 7) => (t < t0 ? 0 : 1 - Math.exp(-(t - t0) * d) * Math.cos((t - t0) * f));
const wordKicks = (lines, t) => lines.reduce((s, n) => s + VOICE[n].words.reduce((a, w, i) => a + kick(t, VO[n] + w[1], 13, 7) * (i % 2 ? -1 : 1), 0), 0);
const noise = (t, s) => Math.sin(t * 1.31 + s) * 0.55 + Math.sin(t * 2.17 + s * 2.3) * 0.3 + Math.sin(t * 0.73 + s * 4.1) * 0.4;
const blinks = (t, s) => { const p = 2.3 + rnd(s) * 1.4; return (t + rnd(s + 1) * p) % p < 0.12; };
function act(t, lines, seed, amp = 1) {
  const headAt = (x) => noise(x * 0.9, seed) * 0.016 * amp + wordKicks(lines, x) * 0.035 * amp;
  const e = energy(lines, t), mouth = mouthOf(lines, t), head = headAt(t), lag = head - headAt(t - 0.1);
  return {
    mouth, jaw: mouth, blink: blinks(t, seed),
    head, turn: noise(t * 0.62, seed + 2) * 0.5 + wordKicks(lines, t) * 0.3,
    nod: -e * 0.5 * amp + noise(t * 1.05, seed + 4) * 0.22,
    breathe: 0.55 + 0.55 * Math.sin(t * 2.3 + seed) + e * 0.7,
    sway: noise(t * 0.5, seed + 6) * 0.0035,
    // wind: hair never stops moving
    hairx: -lag * 190 + noise(t * 2.4, seed + 9) * 2.2 * amp, hairy: e * 2.5 + noise(t * 3.1, seed + 11) * 0.9,
    hy: -e * 4 * amp,
  };
}
const put = (name, pose) => drawPuppet(g, P[name], pose);
const wordAt = (name, re, frac) => { const w = VOICE[name].words.find((x) => re.test(x[0])); return VO[name] + (w ? w[1] : VOICE[name].dur * frac); };

// ───────── shared drawing ─────────
function shake(t, amount) { if (amount > 0.3) g.translate((Math.sin(t * 87) + Math.sin(t * 53 + 1)) * amount * 0.35, (Math.sin(t * 71 + 2) + Math.sin(t * 97)) * amount * 0.35); }
const decay = (t, t0, d = 0.4) => (t < t0 ? 0 : 1 - prog(t, t0, d));
const flash = (t, t0, d = 0.22, color = '255,255,255', peak = 0.7) => { const k = 1 - prog(t, t0, d); if (t >= t0 && k > 0) { g.fillStyle = `rgba(${color},${k * k * peak})`; g.fillRect(-80, -80, W + 160, H + 160); } };
function wash(color, a, mode = 'source-over') { if (a <= 0) return; g.save(); g.globalCompositeOperation = mode; g.globalAlpha *= a; g.fillStyle = color; g.fillRect(-80, -80, W + 160, H + 160); g.restore(); }
function vignette(a = 0.6) {
  const v = g.createRadialGradient(540, 900, 420, 540, 960, 1250); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = v; g.fillRect(-80, -80, W + 160, H + 160);
}
function shade(y0 = 1350, a = 0.7) {
  const b = g.createLinearGradient(0, y0, 0, H); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = b; g.fillRect(-60, y0, W + 120, H - y0 + 60);
}
// cinema bars: the logo sits in the top one, the handle in the bottom one
function bars(k = 1) { if (k <= 0) return; g.fillStyle = '#030305'; g.fillRect(-80, -80, W + 160, 80 + 236 * k); g.fillRect(-80, H - 170 * k, W + 160, 170 * k + 80); }
function rain(t, n, speed, len, width, alpha, seed = 0, slant = 0.14) {
  g.save(); g.strokeStyle = `rgba(190,215,255,${alpha})`; g.lineWidth = width; g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i < n; i++) {
    const y = ((rnd(seed + i + 7) * 2300 + t * speed * (0.85 + 0.3 * rnd(seed + i + 3))) % 2300) - 200, x = rnd(seed + i) * 1500 - 100 - y * slant;
    g.moveTo(x, y); g.lineTo(x - len * slant, y + len);
  }
  g.stroke(); g.restore();
}
// drops that stick, then run down the window glass
function glassDrops(t, n, x0, x1, y0, y1) {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const period = 2.4 + rnd(i + 11) * 3.6, c = t / period + rnd(i + 12), p = c % 1, cyc = Math.floor(c);
    const x = x0 + rnd(i * 7 + cyc) * (x1 - x0), top = y0 + rnd(i * 5 + cyc + 3) * (y1 - y0) * 0.55;
    const run = inOut(clamp((p - 0.35) / 0.55)), y = top + run * (260 + rnd(i + cyc) * 380), r = 4.5 + rnd(i + 13) * 5, a = Math.min(1, p * 6) * (1 - prog(p, 0.9, 0.1));
    if (run > 0.02) { const l = g.createLinearGradient(0, top, 0, y); l.addColorStop(0, 'rgba(200,225,255,0)'); l.addColorStop(1, `rgba(200,225,255,${0.3 * a})`); g.strokeStyle = l; g.lineWidth = r * 0.9; g.beginPath(); g.moveTo(x, top); g.lineTo(x + Math.sin(i + run * 5) * 7, y); g.stroke(); }
    const dx = Math.sin(i + run * 5) * 7;
    g.fillStyle = `rgba(160,195,240,${0.28 * a})`; g.beginPath(); g.ellipse(x + dx, y, r, r * 1.3, 0, 0, 7); g.fill();
    g.fillStyle = `rgba(255,255,255,${0.75 * a})`; g.beginPath(); g.arc(x + dx - r * 0.3, y - r * 0.45, r * 0.28, 0, 7); g.fill();
  }
  g.restore();
}
function bokeh(t, n, x0, x1, y0, y1, rmax, alpha, colors = ['255,196,110', '120,220,255', '255,150,120']) {
  g.save(); g.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd(i + 31) * (x1 - x0) + Math.sin(t * 0.4 + i) * 22, y = y0 + rnd(i + 32) * (y1 - y0) - ((t * (6 + rnd(i + 33) * 12)) % 160), r = rmax * (0.35 + rnd(i + 34) * 0.65);
    const c = colors[i % colors.length], a = alpha * (0.6 + 0.4 * Math.sin(t * 1.7 + i * 2)), gr = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(0.75, `rgba(${c},${a * 0.6})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  g.restore();
}
function note(x, y, s, rot, color, alpha = 1) {
  if (alpha <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.globalAlpha *= alpha;
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 7; g.lineCap = 'round'; g.shadowColor = color; g.shadowBlur = 18;
  g.beginPath(); g.ellipse(-14, 22, 17, 12, -0.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(1, 20); g.lineTo(1, -38); g.quadraticCurveTo(24, -34, 24, -12); g.stroke();
  g.restore();
}
function notes(t, x, y, n, spread, rise, color = '#bfe4ff', alpha = 0.9) {
  for (let i = 0; i < n; i++) { const p = (t * 0.33 + i / n) % 1; note(x + Math.sin(p * 6 + i) * 46 + (rnd(i) - 0.5) * spread, y - p * rise, 0.7 + rnd(i + 2) * 0.6, Math.sin(p * 9 + i) * 0.3, color, Math.sin(p * Math.PI) * alpha); }
}
const title = (t, t0, str, y, size, fill, edge = '#14060a', rot = -0.035, extra = {}) =>
  text(g, str, 540, y, { font: 'Bangers', weight: 400, size, fill, stroke: edge, sw: size * 0.19, scale: slam(t, t0, 2), rot, maxW: 990, ...extra });
function pill(x, y, label, o = {}) {
  const { size = 36, bg = 'rgba(10,12,18,.76)', fill = '#fff', s = 1 } = o;
  if (s <= 0) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.font = `800 ${size}px Montserrat, "Noto Color Emoji"`;
  const w = g.measureText(label).width + size * 1.6, h = size * 1.9;
  g.fillStyle = bg; rr(g, -w / 2, -h / 2, w, h, h / 2); g.fill();
  text(g, label, 0, 3, { size, weight: 800, fill });
  g.restore();
}
// TikTok captions from the recorded words: break after punctuation or every three words
function cap(t, name, y) {
  const v = VOICE[name], groups = [];
  let a = 0;
  v.words.forEach((w, i) => { if (i === v.words.length - 1 || i - a >= 2 || /[.,!?…]$/.test(w[0])) { groups.push([a, i + 1]); a = i + 1; } });
  captions(g, t, groups.map(([s, e], i) => ({
    from: VO[name] + v.words[s][1] - 0.05,
    to: i + 1 < groups.length ? VO[name] + v.words[groups[i + 1][0]][1] - 0.05 : VO[name] + v.words[e - 1][2] + 0.35,
    words: v.words.slice(s, e).map((w) => [w[0], VO[name] + w[1]]),
  })), y);
}
// film-style subtitle
const subtitle = (t, t0, t1, str, y) => { const a = Math.min(prog(t, t0, 0.3), 1 - prog(t, t1 - 0.3, 0.3)); if (a > 0) text(g, str, 540, y, { size: 54, weight: 700, italic: true, fill: '#fdfbf4', stroke: 'rgba(0,0,0,.75)', sw: 10, alpha: a, maxW: 960 }); };

// ───────── header & footer ─────────
function header(t) {
  if (t >= SC.cta) return;
  const sc = g.createLinearGradient(0, 0, 0, 260); sc.addColorStop(0, 'rgba(0,0,0,.42)'); sc.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sc; g.fillRect(0, 0, W, 260);
  const y = 132, r = 76;
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(540, y, r + 6, 0, 7); g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(540, y, r, 0, 7); g.clip(); g.drawImage(I.logo, 182, 170, 700, 700, 540 - r, y - r, r * 2, r * 2); g.restore();
  g.strokeStyle = 'rgba(235,240,250,.9)'; g.lineWidth = 4; g.beginPath(); g.arc(540, y, r + 3, 0, 7); g.stroke();
}
function footer(t) {
  const sc = g.createLinearGradient(0, 1760, 0, H); sc.addColorStop(0, 'rgba(0,0,0,0)'); sc.addColorStop(1, 'rgba(0,0,0,.65)');
  g.fillStyle = sc; g.fillRect(0, 1760, W, H - 1760);
  const x = t >= SC.cta ? 745 : 540;
  g.save();
  g.font = '300 46px Montserrat, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '1px';
  g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 9; g.shadowOffsetY = 2; g.fillStyle = '#fff';
  g.fillText('tiktok:babehh.cell', x, 1855);
  g.restore();
}

// ───────── 0 · cold open: the scream, then rewind ─────────
// the ad that interrupted him, on the phone he is shoving into the lens
function adScreen(f, p, t) {
  if (!p.screen) return;
  const [tl, tr, bl] = p.screen.map(([x, y]) => f(x, y));
  g.save();
  g.transform((tr[0] - tl[0]) / 200, (tr[1] - tl[1]) / 200, (bl[0] - tl[0]) / 407, (bl[1] - tl[1]) / 407, tl[0], tl[1]);
  rr(g, 2, 2, 196, 403, 22); g.clip();
  sunburst(g, 100, 170, t * 2.2, '#ffd000', '#ff3b2f', 14);
  text(g, 'IKLAN!!', 100, 150, { font: 'Bangers', weight: 400, size: 74, fill: '#fff', stroke: '#14060a', sw: 16, rot: -0.08, scale: 1 + 0.08 * Math.sin(t * 18) });
  text(g, '📢', 100, 250, { size: 90 });
  g.fillStyle = 'rgba(8,8,12,.9)'; g.fillRect(0, 340, 200, 67);
  text(g, 'tidak bisa dilewati', 100, 368, { size: 19, weight: 800 });
  g.restore();
}
function rager(t, lines, t0, extra = {}) {
  const a = act(t, lines, 11, 1.1), in_ = spring(t, t0, 14, 7), e = energy(lines, t);
  const h = 2080 * (1.13 - 0.09 * in_) * (1 + 0.035 * e);
  const f = put('rage', {
    ...a, x: 540 + Math.sin(t * 47) * 7 * e, y: 1990 + (h - 2080) * 0.45 + Math.sin(t * 53) * 6 * e, h,
    rot: 0.008 * Math.sin(t * 9) * e, sway: 0, turn: a.turn * 0.5, breathe: a.breathe + e, shake: [Math.sin(t * 41) * 4 * e, Math.cos(t * 33) * 3 * e],
    blink: false, rim: [0, 0, 0, 0], tint: [1.07, 0.95, 0.9], ...extra,
  });
  if (f) adScreen(f, P.rage, t);
  wash('#d81e2c', 0.34, 'soft-light');
  speedLines(g, t, 540, 520, 'rgba(255,238,215,.4)', 80, 640, 1);
}
function cold(t) {
  g.save(); shake(t, 16 + 28 * decay(t, 0, 0.3)); g.translate(540, 620); g.scale(1.04 + 0.05 * t, 1.04 + 0.05 * t); g.translate(-540, -620);
  rager(t, ['d2a'], -0.2);
  g.restore();
  shade(1350, 0.6);
  title(t, -1, 'LAGI REFF-NYA,', 1545, 150, '#fff', '#14060a', -0.04, { stroke2: '#14060a', sw2: 44 });
  title(t, -1, 'WOY!! 😤', 1712, 200, '#ffe14d', '#8a0a1e', -0.04, { stroke2: '#fff', sw2: 56, scale: 1 + 0.18 * Math.max(0, kick(t, 0.02, 14, 6)) });
}
function rewind(t) {
  const u = prog(t, SC.rewind, SC.ext - SC.rewind);
  g.save(); cold(SC.rewind - u * 1.15); g.restore();
  // torn tape lines
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 16; i++) {
    const y = Math.floor(rnd(i + Math.floor(t * 30) * 17) * 1850), h = 14 + rnd(i + 3) * 60, dx = (rnd(i + Math.floor(t * 30)) - 0.5) * 150;
    g.drawImage(g.canvas, 0, y * K, W * K, h * K, dx * K, y * K, W * K, h * K);
  }
  g.restore();
  wash('#0a1430', 0.45);
  for (let y = 0; y < H; y += 9) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y, W, 3); }
  text(g, '⏪', 540, 760, { size: 230, scale: 1 + 0.08 * Math.sin(t * 30) });
  title(t, SC.rewind, '10 DETIK SEBELUMNYA', 1050, 120, '#fff', '#14060a', -0.02);
}

// ───────── 1 · a rainy night in Cairo ─────────
function exterior(t) {
  const t0 = SC.ext, p = prog(t, t0, SC.galau - t0), k = p * p * (0.35 + 0.65 * p);
  const z = lerp(1.03, 2.05, k), cx = lerp(540, 600, inOut(p)), cy = lerp(960, 815, inOut(p));
  view(EXT, z, cx, cy);
  glow(EXT_GLOW, 0.22 + 0.04 * Math.sin(t * 7), z, cx, cy);
  const bolt = Math.max(decay(t, t0 + 0.75, 0.16), 0.7 * decay(t, t0 + 0.98, 0.3));
  wash('#9fc0ff', bolt * 0.34, 'screen');
  rain(t, 190, 1500, 46, 1.6, 0.28, 100);
  rain(t, 70, 2500, 110, 3, 0.34, 400);
  rain(t, 14, 3600, 300, 9, 0.12, 700); // out-of-focus drops right in front of the lens
  vignette(0.55);
  bars(1);
  pill(540, 322, '🎧 POV: lagi galau-galaunya…', { size: 46, bg: 'rgba(10,12,18,.72)', s: pop(t, t0 + 0.12) });
  flash(t, t0, 0.3, '10,20,48', 1);
  wash('#ffc46e', prog(t, SC.galau - 0.18, 0.18) * 0.95);
}

// ───────── 2 · by the window, headphones on ─────────
function galau(t) {
  const t0 = SC.galau, p = prog(t, t0, SC.eye - t0), z = lerp(1.04, 1.2, inOut(p)), cx = lerp(505, 575, inOut(p)), cy = lerp(950, 900, inOut(p));
  view(ROOM, z, cx, cy);
  glow(ROOM_GLOW, 0.2 + 0.03 * Math.sin(t * 11) * Math.sin(t * 3), z, cx, cy);
  g.save(); g.translate(540, 960); g.scale(z, z); g.translate(-cx, -cy);
  glassDrops(t, 34, 150, 950, 40, 700);
  g.restore();
  bokeh(t, 9, 140, 960, 420, 980, 44, 0.3);
  const a = act(t, ['d1'], 61, 0.55), dr = (z - 1) * 1.7; // the figure is closer to the lens, so it grows faster
  put('galau', {
    ...a, x: 622 + (575 - cx) * 0.6, y: 2130, h: 1650 * (1 + dr * 0.45), turn: a.turn * 0.45, breathe: a.breathe * 0.85,
    head: a.head + 0.02 * Math.sin((t - t0) * 1.5), blink: blinks(t * 0.8, 3) || (t - VO.d1 > 1.62 && t - VO.d1 < 1.9),
    rim: [0.42, 0.66, 1, 0.55], rimDir: [1, -0.5], tint: [0.86, 0.88, 1.02],
  });
  wash('#20358a', 0.16, 'soft-light');
  notes(t, 830, 960, 6, 110, 430);
  rain(t, 6, 2400, 220, 12, 0.05, 900);
  vignette(0.6);
  bars(1);
  subtitle(t, VO.d1, VO.d1 + VOICE.d1.dur + 0.4, '♪ Kenapa… kamu pergi… ♪', 1640);
  flash(t, t0, 0.45, '255,196,110', 0.95);
}

// ───────── 3 & 5 · extreme close-ups ─────────
const EYES = { top: [0, 0.489], bottom: [0.497, 1], tear: [0.2, 0.5] };
function eyeBand(half, zoom, fx = 0.5, fy = 0.5) {
  const [a, b] = EYES[half];
  const sh = (b - a) * I.eyes.height, bh = (W * sh) / I.eyes.width, sw = I.eyes.width / zoom, shh = sh / zoom;
  g.drawImage(I.eyes, (I.eyes.width - sw) * fx, a * I.eyes.height + (sh - shh) * fy, sw, shh, 0, 960 - bh / 2, W, bh);
  return bh;
}
function eye(t) {
  const t0 = SC.eye, p = prog(t, t0, SC.ad - t0), z = 1.0 + 0.08 * p;
  g.fillStyle = '#030306'; g.fillRect(-80, -80, W + 160, H + 160);
  const bh = eyeBand('top', z, 0.5, 0.5), top = 960 - bh / 2;
  g.save(); g.beginPath(); g.rect(0, top, W, bh); g.clip();
  bokeh(t, 10, 0, W, top, top + bh, 70, 0.22);
  // the tear wells up, then runs
  const sw = 1 / z, ox = (1 - sw) * 0.5, oy = (1 - sw) * 0.5, tx = ((EYES.tear[0] - ox) / sw) * W, ty = top + ((EYES.tear[1] - oy) / sw) * bh;
  const well = outCubic(prog(t, t0 + 0.15, 0.6)), fall = prog(t, t0 + 0.8, 0.65) ** 2, y = ty + fall * 330, r = 17 * well;
  if (fall > 0) { const l = g.createLinearGradient(0, ty, 0, y); l.addColorStop(0, 'rgba(210,235,255,0)'); l.addColorStop(1, 'rgba(210,235,255,.55)'); g.strokeStyle = l; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx - 14, (ty + y) / 2, tx - 6 * fall, y); g.stroke(); }
  if (r > 0) {
    g.fillStyle = 'rgba(190,225,255,.55)'; g.beginPath(); g.ellipse(tx - 6 * fall, y, r * 0.8, r * (1 + 0.4 * fall), 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(tx - 6 * fall - r * 0.25, y - r * 0.35, r * 0.24, 0, 7); g.fill();
    sparkle(g, tx + 6, y - 6, 60 * Math.max(0, kick(t, t0 + 0.72, 5, 3)), '#eaf6ff');
  }
  g.restore();
  subtitle(t, t0 + 0.1, SC.ad + 0.3, '♪ …di saat aku— ♪', 1640);
}
function shock(t) {
  const t0 = SC.shock;
  g.fillStyle = '#120405'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); shake(t, 30 * decay(t, t0, 0.5) + 6);
  const z = 1.0 + 0.26 * (1 - outCubic(prog(t, t0, 0.22))) + 0.025 * prog(t, t0, 0.8);
  eyeBand('bottom', z, 0.5, 0.5);
  g.restore();
  speedLines(g, t, 540, 960, 'rgba(255,240,220,.55)', 70, 640, 0.8);
  title(t, t0 + 0.04, '!!', 380, 260, '#ffe14d', '#8a0a1e', 0.08);
  title(t, t0 + 0.1, 'IKLAN?!', 1610, 200, '#fff', '#8a0a1e', -0.05, { stroke2: '#ff4757', sw2: 58 });
  flash(t, t0, 0.12);
}

// ───────── 4 · the loudest ad in the world (made up) ─────────
function ad(t) {
  const t0 = SC.ad, words = VOICE.ad.words;
  g.save(); shake(t, 16 + 20 * energy(['ad'], t));
  sunburst(g, 540, 880, t * 1.6, '#ffd000', '#ff3b2f', 20);
  dots(t);
  const e = energy(['ad'], t);
  g.save(); g.translate(540, 760); g.rotate(Math.sin(t * 17) * 0.12); g.scale(slam(t, t0, 2.6) * (1 + 0.18 * e), slam(t, t0, 2.6) * (1 + 0.18 * e));
  text(g, '📢', 0, 0, { size: 420 });
  g.restore();
  title(t, t0 + 0.04, 'IKLAN!!', 420, 280, '#fff', '#14060a', -0.07, { stroke2: '#14060a', sw2: 70 });
  words.forEach((w, i) => {
    const at = VO.ad + w[1], s = slam(t, at, 3);
    if (!s) return;
    const spots = [[330, 1090, -0.12], [700, 1220, 0.1], [300, 1360, 0.08], [760, 1050, 0.14], [560, 1440, -0.08]], [x, y, rot] = spots[i % spots.length];
    text(g, w[0], x, y, { font: 'Bangers', weight: 400, size: i < 2 ? 150 : 175, fill: i % 2 ? '#fff' : '#ffe14d', stroke: '#14060a', sw: 34, rot, scale: s, maxW: 620 });
  });
  g.restore();
  g.fillStyle = 'rgba(8,8,12,.9)'; rr(g, 90, 1575, 900, 130, 34); g.fill();
  text(g, 'Iklan 1 dari 2  •  tidak bisa dilewati 🔒', 540, 1622, { size: 36, weight: 800 });
  g.fillStyle = '#4a4f5c'; rr(g, 150, 1664, 780, 16, 8); g.fill();
  g.fillStyle = '#ffd93d'; rr(g, 150, 1664, 30 + 110 * prog(t, t0, 2.4), 16, 8); g.fill();
  // impact frames on the first beats
  const f = Math.floor((t - t0) * 30);
  if (f < 3) wash(f % 2 ? '#fff' : '#000', 0.92);
}
function dots(t) {
  g.fillStyle = 'rgba(255,255,255,.18)';
  for (let y = 0; y < 26; y++) for (let x = 0; x < 15; x++) { const r = 6 + 9 * Math.abs(Math.sin(t * 5 + x * 0.5 + y * 0.35)); g.beginPath(); g.arc(x * 80 + (y % 2) * 40 - 20, y * 80, r, 0, 7); g.fill(); }
}

// ───────── 6 · rage ─────────
function rage(t) {
  const t0 = SC.rage, shout = wordAt('d2', /woy/i, 0.65);
  g.save(); shake(t, 26 * decay(t, t0, 0.4) + 34 * decay(t, shout, 0.5));
  const z = 1.04 + 0.06 * inOut(prog(t, t0, SC.phone - t0)) + 0.08 * spring(t, shout, 14, 8);
  g.translate(540, 620); g.scale(z, z); g.translate(-540, -620);
  // eyes squeezed shut for a beat, then the explosion
  rager(t, ['d2'], t0, { blink: t < VO.d2 - 0.08, jab: 0.14 * kick(t, shout, 14, 6) + 0.07 * kick(t, VO.d2, 15, 6) });
  g.restore();
  shade(1350, 0.6);
  if (t >= VO.d2) title(t, VO.d2, 'LAGI REFF-NYA,', 1545, 150, '#fff', '#14060a', -0.04, { stroke2: '#14060a', sw2: 44 });
  title(t, shout, 'WOY!! 😤', 1712, 200, '#ffe14d', '#8a0a1e', -0.04, { stroke2: '#fff', sw2: 56 });
  flash(t, t0, 0.14);
}

// ───────── 7 · the phone: premium, but no Fawry ─────────
function device(x, y, w, h, draw) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 80; g.shadowOffsetY = 30;
  g.fillStyle = '#07080b'; rr(g, x, y, w, h, 92); g.fill(); g.restore();
  const rim = g.createLinearGradient(x, y, x + w, y + h); rim.addColorStop(0, '#f4f6fb'); rim.addColorStop(0.5, '#6d7686'); rim.addColorStop(1, '#dfe4ee');
  g.strokeStyle = rim; g.lineWidth = 9; rr(g, x, y, w, h, 92); g.stroke();
  g.save(); rr(g, x + 24, y + 24, w - 48, h - 48, 70); g.fillStyle = '#12141a'; g.fill(); g.clip(); draw(); g.restore();
}
function phone(t) {
  const t0 = SC.phone, premium = wordAt('d3', /premium/i, 0.15), empty = wordAt('d3', /kosong/i, 0.8), sheetAt = premium + 0.55;
  g.save(); shake(t, 22 * decay(t, empty, 0.45));
  view(ROOM_DARK, 1.1 + 0.05 * prog(t, t0, 3.4));
  wash('#1b2238', 0.35);
  bokeh(t, 8, 0, W, 300, 1700, 80, 0.14);
  const enter = spring(t, t0, 11, 7);
  g.translate(540, 900 + (1 - enter) * 900); g.rotate(Math.sin(t * 0.9) * 0.008 - 0.012); g.translate(-540, -900);
  device(140, 275, 800, 1300, () => {
    text(g, 'Spotify', 224, 380, { size: 54, align: 'left' });
    pill(770, 380, 'GRATIS', { size: 30, bg: '#3a3f4d' });
    const art = g.createLinearGradient(300, 450, 780, 930); art.addColorStop(0, '#5b4bd6'); art.addColorStop(1, '#12204a');
    g.fillStyle = art; rr(g, 300, 450, 480, 480, 36); g.fill();
    note(540, 690, 3.4, Math.sin(t * 2) * 0.05, '#e8e4ff');
    text(g, 'Galau Tengah Malam', 540, 995, { size: 52, maxW: 690 });
    text(g, 'lagi di reff… kepotong iklan', 540, 1055, { size: 34, weight: 700, fill: '#aeb6c6' });
    g.fillStyle = '#343a48'; rr(g, 224, 1110, 632, 14, 7); g.fill();
    g.fillStyle = '#e9edf7'; rr(g, 224, 1110, 396, 14, 7); g.fill();
    const tap = prog(t, premium, 0.45);
    pill(540, 1240, 'Upgrade ke Premium 👑', { size: 44, bg: '#f4f6fb', fill: '#12141a', s: 1 - 0.08 * Math.sin(tap * Math.PI) });
    if (tap > 0 && tap < 1) { g.strokeStyle = `rgba(255,255,255,${1 - tap})`; g.lineWidth = 10; g.beginPath(); g.arc(540, 1240, 40 + tap * 260, 0, 7); g.stroke(); }
    const s = spring(t, sheetAt, 11, 7);
    if (s) {
      wash('#000', 0.55 * clamp(s));
      g.save(); g.translate(0, (1 - s) * 800);
      g.fillStyle = '#f4f6fb'; rr(g, 164, 780, 752, 820, 56); g.fill();
      text(g, 'Metode pembayaran', 540, 865, { size: 40, weight: 800, fill: '#4b5160' });
      g.fillStyle = '#ffd93d'; rr(g, 212, 930, 656, 150, 34); g.fill();
      text(g, '💳  Fawry Pay', 540, 1010, { size: 58, fill: '#14161c' });
      const bad = spring(t, empty - 0.12, 15, 7);
      g.fillStyle = '#fde3e6'; rr(g, 212, 1130, 656, 250, 34); g.fill();
      g.strokeStyle = '#d3132b'; g.lineWidth = 6; if (t >= empty - 0.12) g.stroke();
      text(g, 'Saldo Fawry Pay', 540, 1200, { size: 40, weight: 800, fill: '#4b5160' });
      text(g, t >= empty - 0.12 ? '0,00 EGP 💀' : '•••', 540 + Math.sin(t * 50) * 10 * decay(t, empty, 0.5), 1300, { size: 88, fill: '#d3132b', scale: 1 + 0.2 * Math.max(0, bad - 1) * 4 });
      g.restore();
    }
  });
  g.restore();
  const up = spring(t, t0 + 0.25, 10, 7), a = act(t, ['d3'], 53, 1.1), down = t >= empty;
  put('daffa_shy', {
    ...a, x: 190 - (1 - up) * 500, y: 2400, h: 1000, blink: blinks(t, 9), mouth: a.mouth,
    head: a.head + (down ? 0.07 * spring(t, empty, 8, 5) : 0), rim: [0.7, 0.8, 1, 0.5], grey: down ? 0.35 * prog(t, empty, 0.3) : 0,
  });
  if (down) for (let i = 0; i < 7; i++) { g.strokeStyle = 'rgba(120,140,220,.75)'; g.lineWidth = 6; const x = 80 + i * 42, y = 1340 + rnd(i) * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (70 + rnd(i + 1) * 90) * prog(t, empty, 0.4)); g.stroke(); }
  cap(t, 'd3', 1685);
}

// ───────── 8 · Zadi, unbothered ─────────
function phoneScreen(f, p, t) {
  if (!p.screen) return;
  const [tl, tr, bl] = p.screen.map(([x, y]) => f(x, y));
  g.save();
  g.transform((tr[0] - tl[0]) / 200, (tr[1] - tl[1]) / 200, (bl[0] - tl[0]) / 420, (bl[1] - tl[1]) / 420, tl[0], tl[1]);
  g.fillStyle = '#0d1017'; rr(g, 4, 4, 192, 412, 18); g.fill();
  g.save(); g.beginPath(); g.arc(100, 130, 70, 0, 7); g.clip(); g.drawImage(I.logo, 182, 170, 700, 700, 30, 60, 140, 140); g.restore();
  text(g, 'BABEH', 100, 250, { size: 46 });
  text(g, 'CELL', 100, 300, { size: 46 });
  g.fillStyle = '#35d07f'; rr(g, 30, 340, 140, 46, 23); g.fill();
  text(g, 'CHAT', 100, 365, { size: 28, fill: '#06301c' });
  g.restore();
}
function zadi(t) {
  const t0 = SC.zadi, chat = t0 + 0.75; // the grin and the sparkles
  g.save();
  const z = 1.04 + 0.1 * inOut(prog(t, t0, SC.flow - t0));
  view(ROOM_WARM, z, 540, 900);
  bokeh(t, 12, 0, W, 250, 1300, 70, 0.22, ['255,214,150', '255,170,110']);
  g.translate(540, 900); g.scale(1 + (z - 1) * 0.6, 1 + (z - 1) * 0.6); g.translate(-540, -900);
  const a = act(t, [], 41, 0.6), sp = spring(t, t0, 9, 7);
  const f = put('zadi', {
    ...a, x: 540 + (1 - sp) * 620, y: 2090, h: 1560, turn: a.turn * 0.4, breathe: a.breathe * 0.7,
    jab: 0.11 * spring(t, chat, 10, 6), extra: t >= chat ? 'grin' : null, mouth: 0, jaw: 0,
    rim: [1, 0.78, 0.45, 0.55], rimDir: [1, -0.5], tint: [1.04, 0.98, 0.94],
  });
  phoneScreen(f, P.zadi, t);
  g.restore();
  for (let i = 0; i < 8; i++) { const p = (t * 0.9 + rnd(i)) % 1; sparkle(g, 120 + rnd(i + 1) * 840, 380 + rnd(i + 2) * 700, (14 + rnd(i + 3) * 26) * Math.sin(p * Math.PI), '#fff4d6', 0.85 * prog(t, chat, 0.3)); }
  shade(1350, 0.6);
  pill(540, 320, '😎 Zadi, si paling santai', { size: 42, s: pop(t, t0 + 0.2) });
  speech(t, chat, 540, 1625);
}
function speech(t, t0, x, y) {
  const s = spring(t, t0, 14, 8); if (!s) return;
  g.save(); g.translate(x, y); g.scale(s, s); g.rotate(-0.012);
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 34; g.shadowOffsetY = 12;
  g.fillStyle = '#fff'; rr(g, -420, -112, 840, 224, 80); g.fill(); g.shadowColor = 'transparent';
  g.beginPath(); g.moveTo(-40, -110); g.lineTo(30, -176); g.lineTo(80, -110); g.fill();
  text(g, 'Santai.', 0, -46, { size: 62, fill: '#111218' });
  text(g, 'Chat Babeh Cell aja.', 0, 40, { size: 62, fill: '#c4071f', maxW: 780 });
  g.restore();
}

// ───────── 9 · how to top up: chat, send details, transfer ─────────
function brandBg(t) {
  g.drawImage(ROOM_FAR, 0, 0, W, H);
  const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, 'rgba(38,42,52,.86)'); l.addColorStop(0.5, 'rgba(10,11,15,.92)'); l.addColorStop(1, 'rgba(30,33,42,.9)');
  g.fillStyle = l; g.fillRect(-60, -60, W + 120, H + 120);
  g.save(); g.translate(540, 760); g.rotate(t * 0.09);
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = 'rgba(200,212,235,.035)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1800, -130); g.lineTo(1800, 130); g.fill(); }
  g.restore();
  bokeh(t, 14, 0, W, 200, 1800, 46, 0.16, ['215,225,245', '255,217,61']);
}
const CHAT = [
  { me: true, lines: ['Beh, bayarin Spotify', 'Premium dong 😭'] },
  { me: false, lines: ['Siap! Spotify & Netflix', 'bisa pakai Fawry Pay ⚡'], typing: 0.3 },
  { me: false, lines: ['Kirim detailnya ya'], typing: 0.3 },
  { me: true, lines: ['Detail Fawry 📩'] },
  { me: false, lines: ['TF: BCA / Bank Jago'], typing: 0.3 },
  { me: true, transfer: true },
  { me: false, lines: ['Beres ✅ Premium aktif'], typing: 0.3 },
].map((m, i) => ({ ...m, at: TM.chat[i] }));
const bubbleH = (m) => (m.transfer ? 176 : m.lines.length * 62 + 52);
function bubble(m, y, t) {
  const s = spring(t, m.at, 17, 11), h = bubbleH(m);
  g.font = '800 44px Montserrat, "Noto Color Emoji"';
  const w = m.transfer ? 560 : Math.max(...m.lines.map((l) => g.measureText(l).width)) + 68;
  const x = m.me ? 888 - w : 192;
  g.save(); g.translate(m.me ? 888 : 192, y + h); g.scale(s, s); g.translate(m.me ? -888 : -192, -(y + h));
  if (m.me) { const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, '#f6f8fc'); l.addColorStop(1, '#c6cedd'); g.fillStyle = l; } else g.fillStyle = '#2b2f3a';
  rr(g, x, y, w, h, 36); g.fill();
  if (!m.me) { g.strokeStyle = 'rgba(210,220,240,.45)'; g.lineWidth = 3; g.stroke(); }
  if (m.transfer) {
    g.fillStyle = '#1fae5f'; g.beginPath(); g.arc(x + 78, y + h / 2, 46, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 57, y + h / 2 + 2); g.lineTo(x + 74, y + h / 2 + 19); g.lineTo(x + 103, y + h / 2 - 17); g.stroke();
    text(g, 'Transfer terkirim', x + 146, y + 62, { size: 42, fill: '#14161c', align: 'left' });
    text(g, 'Bukti TF 🧾', x + 146, y + 118, { size: 36, weight: 700, fill: '#4b5160', align: 'left' });
  } else m.lines.forEach((l, i) => text(g, l, x + 34, y + 58 + i * 62, { size: 44, weight: 800, fill: m.me ? '#14161c' : '#fff', align: 'left' }));
  g.restore();
}
function steps(t) {
  const at = [TM.chat[0], TM.chat[3], TM.chat[5]], labels = ['CHAT', 'KIRIM DETAIL', 'TRANSFER'];
  g.save();
  g.strokeStyle = 'rgba(225,232,248,.3)'; g.lineWidth = 10; g.beginPath(); g.moveTo(220, 430); g.lineTo(860, 430); g.stroke();
  g.strokeStyle = '#ffd93d'; g.beginPath(); g.moveTo(220, 430); g.lineTo(220 + 320 * (inOut(prog(t, at[1] - 0.3, 0.3)) + inOut(prog(t, at[2] - 0.3, 0.3))), 430); g.stroke();
  for (let i = 0; i < 3; i++) {
    const x = 220 + i * 320, on = t >= at[i], s = on ? 1 + 0.35 * Math.max(0, kick(t, at[i], 14, 7)) : 1;
    g.fillStyle = on ? '#ffd93d' : '#343a48'; g.beginPath(); g.arc(x, 430, 50 * s, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke();
    text(g, `${i + 1}`, x, 434, { size: 54, fill: on ? '#14161c' : '#aeb6c6' });
    text(g, labels[i], x, 522, { size: 36, weight: 900, fill: on ? '#fff' : '#8b93a6' });
  }
  g.restore();
}
function badge(t, label, x, y, t0, rot, w = 440, size = 62) {
  const s = slam(t, t0, 2.2); if (!s) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
  g.fillStyle = '#ffd93d'; rr(g, -w / 2, -52, w, 104, 52); g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke();
  text(g, label, 0, 6, { font: 'Bangers', weight: 400, size, fill: '#12131a', maxW: w - 50 });
  g.restore();
}
function flow(t) {
  const t0 = SC.flow;
  brandBg(t);
  const enter = spring(t, t0 - 0.03, 10, 7);
  g.save(); g.translate(0, (1 - enter) * 1000); g.translate(540, 920); g.rotate(Math.sin(t * 0.9) * 0.007); g.translate(-540, -920);
  device(140, 590, 800, 900, () => {
    g.fillStyle = '#20242e'; g.fillRect(164, 614, 752, 156);
    g.save(); g.beginPath(); g.arc(258, 694, 50, 0, 7); g.clip(); g.drawImage(I.logo, 208, 644, 100, 100); g.restore();
    text(g, 'Babeh Cell', 330, 676, { size: 44, align: 'left' });
    g.fillStyle = '#35d07f'; g.beginPath(); g.arc(340, 724, 10, 0, 7); g.fill();
    text(g, 'online', 360, 725, { size: 30, weight: 700, fill: '#aeb6c6', align: 'left' });
    // messages push older ones up smoothly
    const bottom = 1444, rows = []; let y = 796, scroll = 0;
    for (const m of CHAT) {
      if (m.typing && t >= m.at - m.typing && t < m.at) rows.push({ typing: true, y });
      if (t >= m.at) {
        const prevOver = Math.max(0, y - 22 - bottom), over = Math.max(0, y + bubbleH(m) - bottom);
        scroll = lerp(prevOver, over, inOut(prog(t, m.at, 0.3)));
        rows.push({ m, y }); y += bubbleH(m) + 22;
      }
    }
    g.beginPath(); g.rect(164, 772, 752, 694); g.clip(); g.translate(0, -scroll);
    for (const r of rows) {
      if (r.typing) {
        g.fillStyle = '#2b2f3a'; rr(g, 192, r.y, 170, 88, 38); g.fill();
        for (let i = 0; i < 3; i++) { g.fillStyle = '#c3cbda'; g.beginPath(); g.arc(236 + i * 40, r.y + 44 - Math.abs(Math.sin(t * 9 - i * 0.7)) * 15, 12, 0, 7); g.fill(); }
      } else bubble(r.m, r.y, t);
    }
  });
  g.restore();
  steps(t);
  pill(540, 312, 'Top up lewat Fawry Pay 👇', { size: 40, bg: 'rgba(214,26,52,.95)', s: pop(t, t0 + 0.1) });
  if (t < TM.chat[4]) {
    badge(t, '🎧 SPOTIFY', 318, 1722, wordAt('n1', /spotify/i, 0.02), -0.04);
    badge(t, '🎬 NETFLIX', 762, 1722, wordAt('n1', /netflix/i, 0.12), 0.035);
  } else {
    badge(t, '⚡ FAST RESPON', 318, 1722, TM.chat[4], -0.03);
    badge(t, '💵 CASH KHUSUS ASYIR', 762, 1722, TM.chat[4] + 0.3, 0.03, 470, 52);
  }
  cap(t, 'n1', 1590);
  flash(t, t0, 0.18);
}

// ───────── 10 · premium: flying ─────────
function cloud(x, y, s, a) {
  g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha *= a;
  for (let i = 0; i < 9; i++) {
    const cx = (i - 4) * 70 + rnd(i) * 40, cy = Math.sin(i * 1.7) * 26, r = 90 + rnd(i + 4) * 60, gr = g.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
    gr.addColorStop(0, 'rgba(255,240,230,.95)'); gr.addColorStop(0.65, 'rgba(255,200,190,.55)'); gr.addColorStop(1, 'rgba(255,180,180,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  }
  g.restore();
}
function skyWorld(t, sing) {
  const t0 = SC.sky, p = prog(t, t0, SC.call - t0), z = 1.2 - 0.08 * inOut(p), cy = lerp(1100, 860, inOut(p));
  view(SKY, z, 540, cy);
  glow(SKY_GLOW, 0.3, z, 540, cy);
  // clouds rush past to sell the flight
  for (let i = 0; i < 7; i++) { const q = (t * (0.11 + rnd(i) * 0.08) + rnd(i + 5)) % 1; cloud(rnd(i + 2) * 1300 - 110, -250 + q * 2500, 0.35 + rnd(i + 3) * 0.45, 0.4 * Math.sin(q * Math.PI)); }
  for (let i = 0; i < 22; i++) { const q = (t * 0.55 + rnd(i + 40)) % 1; sparkle(g, rnd(i + 41) * W, H - q * 1700, (8 + rnd(i + 42) * 20) * Math.sin(q * Math.PI), '#fff6dc', 0.85); }
  notes(t, 250, 1400, 6, 220, 700, '#fff3c4', 0.85);
  notes(t + 1.5, 840, 1320, 6, 220, 650, '#ffd6e6', 0.85);
  const a = act(t, sing, 71, 0.6), float = Math.sin((t - t0) * 2.1);
  return { a, float };
}
function flyer(t, a, float, extra = {}) {
  const t0 = SC.sky, rise = spring(t, t0, 6, 4);
  put('fly', {
    ...a, x: 540 + Math.sin((t - t0) * 1.2) * 34, y: 1790 + float * 30 + (1 - rise) * 700, h: 1400, rot: Math.sin((t - t0) * 1.2 + 0.8) * 0.035,
    breathe: a.breathe * 1.2, hairx: a.hairx + Math.sin(t * 7) * 3.5, hairy: a.hairy - 3 + Math.sin(t * 9) * 2.5,
    blink: false, extra: t > wordAt('d4', /lagi/i, 0.7) + 0.5 ? 'open' : null, rim: [1, 0.82, 0.5, 0.65], rimDir: [-1, -0.7], tint: [1.05, 0.99, 0.95], ...extra,
  });
}
function sky(t) {
  const { a, float } = skyWorld(t, ['d4']);
  flyer(t, a, float);
  vignette(0.35);
  bars(1);
  pill(540, 320, '👑 Premium aktif ✓', { size: 46, bg: 'rgba(31,174,95,.95)', s: pop(t, SC.sky + 0.35) });
  cap(t, 'd4', 1640);
  flash(t, SC.sky, 0.6, '255,250,235', 1);
}

// ───────── 11 · video call ─────────
function call(t) {
  const t0 = SC.call, ask = wordAt('camer', /saya/i, 0.6), after = VO.camer + VOICE.camer.dur, fallAt = after + 0.05;
  const { a, float } = skyWorld(SC.call - 0.001 + (t - t0) * 0.15, []);
  wash('#090a14', 0.62 * prog(t, t0, 0.25));
  const fall = prog(t, fallAt, 1.1) ** 2;
  flyer(SC.call - 0.001, { ...a, mouth: 0, jaw: 0 }, float, { grey: prog(t, t0 + 0.2, 0.5), rot: fall * 0.9, y: 2080 + fall * 1300, h: 1100, extra: 'open' });
  const s = spring(t, t0 + 0.02, 11, 7);
  g.save(); g.translate(540 + Math.sin(t * 60) * 6 * decay(t, t0, 0.55), 800 - (1 - s) * 1100);
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 60; g.shadowOffsetY = 24; g.fillStyle = '#05060a'; rr(g, -440, -520, 880, 1040, 70); g.fill(); g.shadowColor = 'transparent';
  g.save(); rr(g, -424, -504, 848, 1008, 56); g.clip();
  const lean = spring(t, ask, 10, 6);
  g.drawImage(STUDY, 0, STUDY.height * 0.18, STUDY.width, STUDY.height * 0.66, -424, -504, 848, 1008);
  const b = act(t, ['camer'], 83, 0.5), m = g.getTransform();
  g.translate(0, 0); g.scale(1 + 0.16 * lean, 1 + 0.16 * lean);
  put('bapak', { ...b, x: 0, y: 700, h: 1050, turn: b.turn * 0.3, jaw: b.mouth * 1.9, breathe: b.breathe * 0.6, rim: [1, 0.8, 0.5, 0.35] });
  g.setTransform(m);
  const bar = g.createLinearGradient(0, -504, 0, -300); bar.addColorStop(0, 'rgba(0,0,0,.75)'); bar.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = bar; g.fillRect(-424, -504, 848, 210);
  text(g, '📹 Calon Mertua ❤️', 0, -440, { size: 52 });
  text(g, `00:0${Math.min(9, Math.floor(Math.max(0, t - t0)))}`, 0, -380, { size: 34, weight: 700, fill: '#d5dbe7' });
  for (const [x, c, icon] of [[-150, '#d3132b', '📵'], [150, '#1fae5f', '🎤']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 420, 58, 0, 7); g.fill(); text(g, icon, x, 424, { size: 52 }); }
  g.restore();
  g.strokeStyle = 'rgba(235,240,250,.85)'; g.lineWidth = 8; rr(g, -440, -520, 880, 1040, 70); g.stroke();
  g.restore();
  if (t < after + 0.1) cap(t, 'camer', 1470);
  title(t, after + 0.02, 'IKLAN BISA DI-SKIP.', 1490, 108, '#fff', '#14060a', -0.03);
  title(t, after + 0.42, 'CALON MERTUA? NGGAK. 💀', 1660, 108, '#ffe14d', '#8a0a1e', -0.03, { stroke2: '#fff', sw2: 36 });
  // cut to the eyes
  if (t >= VO.d5 && t < VO.d5 + 0.62) {
    g.fillStyle = '#120405'; g.fillRect(-80, -80, W + 160, H + 160);
    eyeBand('bottom', 1.12 + 0.2 * (1 - outCubic(prog(t, VO.d5, 0.2))), 0.5, 0.5);
    speedLines(g, t, 540, 960, 'rgba(255,240,220,.5)', 60, 660, 0.8);
    title(t, VO.d5 + 0.02, 'HAH?!', 1630, 250, '#fff', '#8a0a1e', -0.05, { stroke2: '#ff4757', sw2: 56 });
  }
  flash(t, t0, 0.2);
}

// ───────── 12 · call to action ─────────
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
function panel(x, y, w, h, t, t0, draw) {
  const k = spring(t, t0, 12, 8); if (!k) return;
  g.save(); g.globalAlpha = clamp((t - t0) * 6); g.translate(0, (1 - k) * 160);
  const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, 'rgba(52,57,70,.92)'); l.addColorStop(1, 'rgba(18,20,27,.94)');
  g.fillStyle = l; rr(g, x, y, w, h, 46); g.fill();
  g.strokeStyle = 'rgba(225,232,248,.65)'; g.lineWidth = 3.5; g.stroke();
  draw(); g.restore();
}
function cta(t) {
  const A = SC.cta;
  brandBg(t);
  logoDisc(540, 250, 310, t, A + 0.1);
  text(g, 'BABEH CELL', 540, 520, { size: 132, fill: silver, shadow: 'rgba(0,0,0,.6)', scale: slam(t, A + 0.4, 1.8), maxW: 1000 });
  text(g, 'TF BCA / BANK JAGO  •  CASH KHUSUS ASYIR', 540, 624, { size: 40, fill: '#ffd93d', scale: pop(t, A + 0.6), maxW: 990 });
  text(g, '⚡ Fast Respon  •  Fawry Pay  •  Spotify & Netflix', 540, 690, { size: 34, weight: 700, fill: '#c6cedd', alpha: prog(t, A + 0.75, 0.3), maxW: 990 });
  const bs = slam(t, A + 0.9, 2) * (1 + 0.035 * Math.max(0, Math.sin((t - A - 1.6) * 6)));
  if (bs) {
    g.save(); g.translate(540, 802); g.scale(bs, bs);
    g.shadowColor = 'rgba(255,217,61,.55)'; g.shadowBlur = 46; g.fillStyle = '#ffd93d'; rr(g, -420, -68, 840, 136, 68); g.fill(); g.shadowColor = 'transparent';
    text(g, 'ORDER SEKARANG!', 0, 8, { font: 'Bangers', weight: 400, size: 100, fill: '#111218' });
    g.restore();
  }
  panel(70, 905, 940, 232, t, A + 1.1, () => {
    text(g, 'CHAT / CALL WHATSAPP', 540, 950, { size: 32, weight: 800, fill: '#aeb8cc' });
    text(g, '+62 852-1966-2235', 540, 1020, { size: 76, fill: silver });
    text(g, 'wa.me/6285219662235', 540, 1092, { size: 42, weight: 800, fill: '#fff' });
  });
  panel(70, 1165, 940, 270, t, A + 1.35, () => {
    g.fillStyle = '#fff'; rr(g, 100, 1192, 216, 216, 20); g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(I.qr_group, 108, 1200, 200, 200); g.imageSmoothingEnabled = true;
    text(g, 'JOIN GRUP', 350, 1228, { size: 50, fill: silver, align: 'left' });
    text(g, 'BABEH CELL!', 350, 1286, { size: 50, fill: silver, align: 'left' });
    text(g, 'chat.whatsapp.com/', 350, 1346, { size: 33, weight: 700, fill: '#fff', align: 'left' });
    text(g, 'H4rhh8KTTG9HfQmtvax6r5', 350, 1392, { size: 40, weight: 800, fill: '#fff', align: 'left', maxW: 630 });
  });
  const up = spring(t, A + 1.6, 10, 7);
  if (up) {
    const a = act(t, [], 53, 0.9);
    put('fly', { ...a, x: 225, y: 2345 + (1 - up) * 700 + Math.sin(t * 2.4) * 10, h: 890, extra: blinks(t, 9) ? null : 'open', blink: false, mouth: 0, rim: [0.8, 0.87, 1, 0.45] });
  }
  const bub = spring(t, A + 2.0, 13, 8);
  if (bub) {
    g.save(); g.translate(730, 1645); g.scale(bub, bub); g.rotate(-0.022);
    g.fillStyle = '#fff'; rr(g, -285, -160, 570, 320, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 20); g.lineTo(-360, 80); g.lineTo(-240, 88); g.fill();
    text(g, 'KEPOTONG IKLAN?', 0, -90, { font: 'Bangers', weight: 400, size: 74, fill: '#111218' });
    text(g, 'BABEH CELL AJA!', 0, 4, { font: 'Bangers', weight: 400, size: 82, fill: '#c4071f' });
    text(g, 'Tag temen lo yang', 0, 76, { size: 34, weight: 800, fill: '#3a3f4c' });
    text(g, 'paling tukang galau 👇', 0, 122, { size: 34, weight: 800, fill: '#3a3f4c' });
    g.restore();
  }
  for (let i = 0; i < 10; i++) { const p = (t * 0.8 + rnd(i)) % 1; sparkle(g, i % 2 ? 130 + rnd(i + 1) * 220 : 730 + rnd(i + 1) * 220, 110 + rnd(i + 2) * 300, 26 * Math.sin(p * Math.PI), '#eef2fa', 0.8); }
  flash(t, A, 0.3);
}

// ───────── timeline ─────────
const SCENES = [[SC.cold, cold], [SC.rewind, rewind], [SC.ext, exterior], [SC.galau, galau], [SC.eye, eye], [SC.ad, ad], [SC.shock, shock], [SC.rage, rage], [SC.phone, phone], [SC.zadi, zadi], [SC.flow, flow], [SC.sky, sky], [SC.call, call], [SC.cta, cta]];
// these cuts are whip pans: the old shot streaks out while the new one streaks in
const WHIPS = [SC.phone, SC.zadi, SC.cta];
const HALF = 0.1;

function into(ctx, scene, t) {
  g = ctx;
  g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high';
  g.save(); scene(t); g.restore();
}
function frame(t) {
  const w = WHIPS.findIndex((x) => Math.abs(t - x) < HALF);
  if (w >= 0) {
    const cut = WHIPS[w], n = SCENES.findIndex((s) => s[0] === cut), p = inOut(prog(t, cut - HALF, HALF * 2));
    into(bufA, SCENES[n - 1][1], t); into(bufB, SCENES[n][1], t);
    const dir = w % 2 ? -1 : 1, cw = cv.width;
    bufC.drawImage(bufA.canvas, -dir * p * cw, 0); bufC.drawImage(bufB.canvas, dir * (1 - p) * cw, 0);
    // two passes of a few offsets each give a smooth streak (36 samples for the price of 12)
    const spread = Math.sin(p * Math.PI) * 170 * K, N = 6;
    const streak = (to, from, width) => {
      to.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = 0; i < N; i++) { to.globalAlpha = 1 / (i + 1); to.drawImage(from, (i / (N - 1) - 0.5) * width, 0); }
      to.globalAlpha = 1;
    };
    streak(bufA, bufC.canvas, spread);
    streak(screen, bufA.canvas, spread / N);
    screen.globalAlpha = 1;
  } else {
    let i = SCENES.length - 1; while (t < SCENES[i][0]) i--;
    into(screen, SCENES[i][1], t);
  }
  g = screen; g.setTransform(K, 0, 0, K, 0, 0);
  header(t); footer(t);
  if (t > DURATION - 0.25) { g.fillStyle = `rgba(0,0,0,${prog(t, DURATION - 0.25, 0.25)})`; g.fillRect(0, 0, W, H); }
}
window.__frame = frame;
window.__jpeg = (t, q = 0.94) => { frame(t); return cv.toDataURL('image/jpeg', q); };
frame(0);
window.__ready = true;
