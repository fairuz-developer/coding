// Episode 8 — "Empat HP, Nol Pulsa". Every frame is a pure function of time.
// No newly generated art or voices: puppets, backgrounds and recorded lines are reused; the courier,
// the scooter and the food are drawn in code.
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

initGL(1080 * K, 1920 * K);
const I = {};
for (const n of ['logo', 'qr_group']) I[n] = await loadImg(`./img/${n}.png`);
for (const n of ['room', 'street']) I[n] = await loadImg(`./img/${n}.jpg`);
const P = {};
for (const n of ['daffa_shy', 'daffa_point', 'deni', 'maulana', 'zadi']) P[n] = await loadPuppet(n);
await Promise.all(['300 40px Montserrat', '700 40px Montserrat', '800 40px Montserrat', '900 40px Montserrat', '400 40px Bangers'].map((f) => document.fonts.load(f)));

// ───────── background layers ─────────
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function baked(img, w, filter) {
  const c = canvas(w, Math.round((w * 16) / 9)), x = c.getContext('2d');
  x.filter = filter.replace(/([\d.]+)px/g, (_, n) => `${(n * w) / 1080}px`); x.imageSmoothingQuality = 'high';
  const m = c.width * 0.02; x.drawImage(img, -m, (-m * 16) / 9, c.width + 2 * m, c.height + (2 * m * 16) / 9);
  return c;
}
const ROOM_WARM = baked(I.room, 1080 * K, 'blur(5px) brightness(1.2) saturate(1.1) sepia(0.25) hue-rotate(-10deg)');
const ROOM_FAR = baked(I.room, 540 * K, 'blur(22px) brightness(0.3) grayscale(0.85)');
const ROOM_SOFT = baked(I.room, 1080 * K, 'blur(7px) brightness(0.8) saturate(1.05)');

// Show the part of a 9:16 layer a virtual camera sees: centre (cx, cy) in screen units, zoom z.
function view(img, z = 1, cx = 540, cy = 960) {
  const k = img.width / W, sw = (W / z) * k, sh = (H / z) * k;
  const sx = clamp(cx * k - sw / 2, 0, img.width - sw), sy = clamp(cy * k - sh / 2, 0, img.height - sh);
  g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
}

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
function shake(t, amount) { if (amount > 0.3) { const z = 1 + amount * 0.0016; g.translate(540, 960); g.scale(z, z); g.translate(-540, -960); g.translate((Math.sin(t * 87) + Math.sin(t * 53 + 1)) * amount * 0.35, (Math.sin(t * 71 + 2) + Math.sin(t * 97)) * amount * 0.35); } }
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
// titles punch in, but never start so big that the words leave the screen
const title = (t, t0, str, y, size, fill, edge = '#14060a', rot = -0.035, extra = {}) => {
  g.font = `400 ${size}px Bangers, "Noto Color Emoji"`;
  const from = clamp(1040 / Math.min(990, g.measureText(str).width + size * 0.3), 1.12, 2);
  text(g, str, 540, y, { font: 'Bangers', weight: 400, size, fill, stroke: edge, sw: size * 0.19, scale: slam(t, t0, from), rot, maxW: 990, ...extra });
};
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

function device(x, y, w, h, draw) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 80; g.shadowOffsetY = 30;
  g.fillStyle = '#07080b'; rr(g, x, y, w, h, 92); g.fill(); g.restore();
  const rim = g.createLinearGradient(x, y, x + w, y + h); rim.addColorStop(0, '#f4f6fb'); rim.addColorStop(0.5, '#6d7686'); rim.addColorStop(1, '#dfe4ee');
  g.strokeStyle = rim; g.lineWidth = 9; rr(g, x, y, w, h, 92); g.stroke();
  g.save(); rr(g, x + 24, y + 24, w - 48, h - 48, 70); g.fillStyle = '#12141a'; g.fill(); g.clip(); draw(); g.restore();
}
function brandBg(t) {
  g.drawImage(ROOM_FAR, 0, 0, W, H);
  const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, 'rgba(38,42,52,.86)'); l.addColorStop(0.5, 'rgba(10,11,15,.92)'); l.addColorStop(1, 'rgba(30,33,42,.9)');
  g.fillStyle = l; g.fillRect(-60, -60, W + 120, H + 120);
  g.save(); g.translate(540, 760); g.rotate(t * 0.09);
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = 'rgba(200,212,235,.035)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1800, -130); g.lineTo(1800, 130); g.fill(); }
  g.restore();
  bokeh(t, 14, 0, W, 200, 1800, 46, 0.16, ['215,225,245', '255,217,61']);
}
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
  const at = [TM.chat[0], TM.chat[2], TM.chat[4]], labels = ['CHAT', 'KIRIM NOMOR', 'TRANSFER'];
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

// ───────── camera and face helpers ─────────
// the same clamped camera as view(), as a transform, so overlays stick to the painting
function cam(z, cx, cy) {
  const ex = clamp(cx, 540 / z, W - 540 / z), ey = clamp(cy, 960 / z, H - 960 / z);
  g.translate(540, 960); g.scale(z, z); g.translate(-ex, -ey);
}
function light(x, y, r, color, a) {
  if (a <= 0 || r <= 0) return;
  g.save(); g.globalCompositeOperation = 'screen';
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${color},${a})`); gr.addColorStop(0.45, `rgba(${color},${a * 0.4})`); gr.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}
// place a puppet so that the middle of its face lands on (cx, cy) and the face is faceH tall
function face(name, cx, cy, faceH, pose) {
  const p = P[name], [fx, fy, , fry] = p.face, k = faceH / (2 * fry);
  return put(name, { ...pose, x: cx + (p.w / 2 - fx) * k, y: cy + (p.h - fy) * k, h: p.h * k });
}
function tear(x, y, r, a = 1) {
  g.fillStyle = `rgba(175,215,255,${0.75 * a})`; g.beginPath(); g.moveTo(x, y - r * 2); g.quadraticCurveTo(x + r * 1.3, y + r * 0.6, x, y + r); g.quadraticCurveTo(x - r * 1.3, y + r * 0.6, x, y - r * 2); g.fill();
  g.fillStyle = `rgba(255,255,255,${0.9 * a})`; g.beginPath(); g.arc(x - r * 0.3, y, r * 0.26, 0, 7); g.fill();
}
function zzz(t, x, y, n = 3, color = '#dbe8ff') {
  for (let i = 0; i < n; i++) {
    const p = (t * 0.55 + i / n) % 1;
    text(g, 'Z', x + p * 150 + Math.sin(p * 7 + i) * 22, y - p * 300, { font: 'Bangers', weight: 400, size: 56 + p * 80, fill: color, stroke: '#10142a', sw: 12, rot: Math.sin(p * 5 + i) * 0.25, alpha: Math.sin(p * Math.PI) });
  }
}
function snot(x, y, r) {
  g.save(); const gr = g.createRadialGradient(x + r * 0.55 - r * 0.3, y + r * 0.45 - r * 0.3, r * 0.1, x + r * 0.55, y + r * 0.45, r);
  gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(0.35, 'rgba(190,230,255,.35)'); gr.addColorStop(1, 'rgba(150,200,255,.6)');
  g.fillStyle = gr; g.beginPath(); g.arc(x + r * 0.55, y + r * 0.45, r, 0, 7); g.fill();
  g.strokeStyle = 'rgba(235,248,255,.9)'; g.lineWidth = 3; g.stroke(); g.restore();
}

// ───────── episode 8 helpers ─────────
// the Cairo street of episode 7, baked into a rainy night
const NIGHT = canvas(I.street.width, I.street.height);
{
  const x = NIGHT.getContext('2d');
  x.filter = 'brightness(0.55) saturate(0.7) blur(2px)'; x.drawImage(I.street, 0, 0); x.filter = 'none';
  x.globalCompositeOperation = 'multiply'; x.fillStyle = '#4a5aa8'; x.fillRect(0, 0, NIGHT.width, NIGHT.height);
}
const INK = '#120e1a';
const disc = (x, y, r, fill, stroke = 0) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (stroke) { g.strokeStyle = INK; g.lineWidth = stroke; g.stroke(); } };
const paint = (fill, stroke = 10) => { g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = INK; g.lineWidth = stroke; g.stroke(); } };
const line = (pts, width, color) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke(); };
const limb = (pts, width, color) => { line(pts, width + 18, INK); line(pts, width, color); };

function motes(t, n, x0, x1, y0, y1, color = '255,232,180') {
  for (let i = 0; i < n; i++) {
    const q = (t * (0.025 + rnd(i) * 0.05) + rnd(i + 1)) % 1;
    g.fillStyle = `rgba(${color},${0.65 * Math.sin(q * Math.PI)})`;
    g.beginPath(); g.arc(x0 + rnd(i + 2) * (x1 - x0) + Math.sin(t * 0.8 + i) * 30, y1 - q * (y1 - y0), 2 + rnd(i + 3) * 4, 0, 7); g.fill();
  }
}
function ringing(t, x, y, r, color = '#fff', alpha = 1) {
  if (alpha <= 0) return;
  g.save(); g.strokeStyle = color; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const p = (t * 2.6 + i / 3) % 1, r0 = r + p * r * 1.2;
    g.lineWidth = 11 * (1 - p); g.globalAlpha = alpha * (1 - p);
    for (const a of [-0.75, Math.PI + 0.75]) { g.beginPath(); g.arc(x, y, r0, a - 0.32, a + 0.32); g.stroke(); }
  }
  g.restore();
}
const clockText = (left) => `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
function countdown(t, x, y, s, left) {
  if (s <= 0) return;
  const beat = 1 + 0.07 * Math.max(0, Math.sin((left % 1) * Math.PI * 2)) ** 3;
  g.save(); g.translate(x, y); g.scale(s * beat, s * beat);
  g.shadowColor = 'rgba(255,40,60,.7)'; g.shadowBlur = 34; g.fillStyle = 'rgba(20,4,8,.9)'; rr(g, -190, -62, 380, 124, 34); g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = '#ff4757'; g.lineWidth = 6; g.stroke();
  text(g, `⏰ ${clockText(Math.max(0, left))}`, 0, 6, { size: 68, weight: 900, fill: '#ff5b6a' });
  g.restore();
}

// ───────── food, drawn in code ─────────
function drumstick(x, y, s, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  limb([[34, 0], [120, 0]], 28, '#fff3dc');
  for (const dy of [-17, 17]) disc(128, dy, 21, '#fff3dc', 9);
  disc(122, 0, 14, '#fff3dc');
  g.beginPath(); g.moveTo(58, -18); g.bezierCurveTo(36, -74, -62, -108, -116, -62); g.bezierCurveTo(-164, -18, -152, 56, -96, 82); g.bezierCurveTo(-40, 106, 40, 70, 58, 18); g.closePath();
  const skin = g.createLinearGradient(0, -90, 0, 96); skin.addColorStop(0, '#f6b24a'); skin.addColorStop(0.55, '#d07a22'); skin.addColorStop(1, '#8c4312');
  paint(skin);
  g.fillStyle = 'rgba(255,236,170,.7)'; g.beginPath(); g.ellipse(-64, -40, 40, 17, -0.45, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) disc(-110 + rnd(i) * 130, -30 + rnd(i + 20) * 90, 3 + rnd(i + 40) * 5, 'rgba(110,46,10,.55)');
  g.restore();
}
function bone(x, y, s, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.lineCap = 'round';
  limb([[-64, 0], [64, 0]], 26, '#f6eedc');
  for (const sx of [-74, 74]) for (const dy of [-15, 15]) disc(sx, dy, 20, '#f6eedc', 9);
  for (const sx of [-66, 66]) disc(sx, 0, 13, '#f6eedc');
  g.restore();
}
function steam(t, x, y, s = 1, alpha = 0.7) {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.7 + i / 3) % 1, sx = x + (i - 1) * 60 * s;
    g.strokeStyle = `rgba(255,255,255,${alpha * Math.sin(p * Math.PI)})`; g.lineWidth = 14 * s;
    g.beginPath();
    for (let j = 0; j <= 12; j++) { const yy = y - p * 90 * s - j * 13 * s, xx = sx + Math.sin(j * 0.6 + t * 5 + i * 2) * 20 * s; if (j) g.lineTo(xx, yy); else g.moveTo(xx, yy); }
    g.stroke();
  }
  g.restore();
}
// an open takeaway box seen from the front; (x, y) is the middle of its floor
function foodBox(t, x, y, s, content) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(0, 190, 400, 46, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(-290, -110); g.lineTo(-262, -330); g.lineTo(262, -330); g.lineTo(290, -110); g.closePath(); paint('#c99158');
  text(g, 'AYAM PANGGANG', 0, -225, { font: 'Bangers', weight: 400, size: 66, fill: '#7a1d12' });
  g.beginPath(); g.moveTo(-290, -112); g.lineTo(290, -112); g.lineTo(345, 90); g.lineTo(-345, 90); g.closePath(); paint('#9b693c');
  g.beginPath(); g.moveTo(-258, -88); g.lineTo(258, -88); g.lineTo(300, 70); g.lineTo(-300, 70); g.closePath(); paint('#fdf3df', 6);
  if (content === 'full') {
    [[-160, -20, -0.5], [60, -40, 2.6], [190, 0, 0.3], [-40, 10, 3.4]].forEach(([dx, dy, a]) => drumstick(dx, dy, 0.92, a));
  } else {
    [[-160, -30, 0.5], [110, -42, -0.35], [-60, 22, -0.8], [180, 30, 0.9], [20, -12, 2.1]].forEach(([dx, dy, a]) => bone(dx, dy, 0.82, a));
    for (let i = 0; i < 26; i++) disc(-250 + rnd(i) * 500, -60 + rnd(i + 9) * 115, 3 + rnd(i + 19) * 6, i % 3 ? '#b0651f' : '#c4321f');
  }
  g.beginPath(); g.moveTo(-345, 90); g.lineTo(345, 90); g.lineTo(322, 188); g.lineTo(-322, 188); g.closePath(); paint('#b07a48');
  g.restore();
  if (content === 'full') steam(t, x, y - 110 * s, s * 1.3, 0.55);
}

// ───────── the courier, drawn in code ─────────
// helmet with a dark visor; (x, y) is the middle of the head
function helmet(x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  disc(12, 24, 54, '#c98a5e', 9);
  g.beginPath(); g.arc(0, 0, 80, Math.PI * 0.74, Math.PI * 2.14); g.closePath(); paint('#f4f6fb');
  g.strokeStyle = '#e23b45'; g.lineWidth = 17; g.beginPath(); g.arc(0, 0, 57, Math.PI * 1.1, Math.PI * 1.86); g.stroke();
  g.beginPath(); g.moveTo(6, -30); g.bezierCurveTo(60, -34, 96, -6, 80, 26); g.lineTo(14, 22); g.closePath(); paint('#27354f', 9);
  line([[36, -16], [68, -8]], 9, 'rgba(255,255,255,.8)');
  g.restore();
}
// scooter and rider facing right; (x, y) is the point on the road midway between the wheels
function scooter(t, x, y, s, speed = 1) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(0, 4, 320, 28, 0, 0, 7); g.fill();
  const wheel = (wx) => {
    disc(wx, -76, 80, INK); disc(wx, -76, 66, '#2e2a38'); disc(wx, -76, 40, '#b8c0cf');
    for (let i = 0; i < 4; i++) { const a = t * 13 * speed + (i * Math.PI) / 4; line([[wx - Math.cos(a) * 36, -76 - Math.sin(a) * 36], [wx + Math.cos(a) * 36, -76 + Math.sin(a) * 36]], 7, '#59606f'); }
    disc(wx, -76, 13, INK);
  };
  wheel(-188); wheel(196);
  g.translate(0, Math.sin(t * 37) * 3 * speed);
  limb([[-72, -198], [46, -222], [70, -112]], 44, '#1d2a4e'); // far leg
  g.beginPath(); g.moveTo(-292, -150); g.bezierCurveTo(-276, -222, -182, -228, -118, -214); g.lineTo(-10, -198); g.bezierCurveTo(22, -188, 6, -140, -26, -108); g.lineTo(-52, -84); g.lineTo(-92, -84); g.bezierCurveTo(-104, -188, -262, -196, -292, -150); g.closePath(); paint('#e23b45');
  g.beginPath(); g.rect(-74, -110, 196, 32); paint('#2e2a38');
  g.beginPath(); g.moveTo(72, -78); g.bezierCurveTo(126, -92, 142, -170, 154, -256); g.lineTo(170, -304); g.lineTo(208, -296); g.bezierCurveTo(222, -222, 204, -128, 142, -78); g.closePath(); paint('#e23b45');
  line([[180, -290], [196, -92]], 28, INK); line([[180, -290], [196, -92]], 12, '#a4acbc');
  g.strokeStyle = INK; g.lineWidth = 42; g.beginPath(); g.arc(196, -76, 100, -2.55, -0.55); g.stroke(); g.strokeStyle = '#e23b45'; g.lineWidth = 22; g.stroke();
  disc(214, -272, 26, '#fff4bd', 9);
  limb([[154, -318], [200, -332]], 14, '#3a3f4c');
  // delivery box
  g.beginPath(); g.roundRect(-330, -408, 208, 196, 22); paint('#ffc21c');
  line([[-330, -360], [-122, -360]], 7, INK);
  drumstick(-226, -300, 0.42, -0.65);
  text(g, 'AYAM', -226, -241, { size: 44, fill: INK });
  limb([[-78, -200], [56, -228], [98, -114]], 52, '#2e3f73'); // near leg
  g.beginPath(); g.ellipse(116, -104, 44, 21, 0.05, 0, 7); paint('#23202b', 9);
  limb([[-86, -212], [-20, -340]], 118, '#1f9a63');
  line([[-108, -244], [-48, -358]], 14, '#ffd93d');
  limb([[-14, -334], [56, -266], [152, -318]], 46, '#1f9a63');
  disc(162, -320, 24, '#c98a5e', 9);
  helmet(2, -430, 1);
  g.restore();
}
// puffs from the exhaust, to the left of a scooter at (x, y)
function exhaust(t, x, y, s) {
  for (let i = 0; i < 6; i++) { const q = (t * 2.2 + i / 6) % 1; disc(x - (340 + q * 300) * s, y - (90 + q * 70) * s, (18 + q * 56) * s, `rgba(200,205,225,${0.42 * (1 - q)})`); }
}

// ───────── 1 · hook: don't leave me ─────────
function nightStreet(t, pan) {
  const dh = 1560, dw = (NIGHT.width / NIGHT.height) * dh, x = -780 - pan, y = -190;
  g.fillStyle = '#0b0a16'; g.fillRect(-80, -80, W + 160, H + 160);
  g.drawImage(NIGHT, x, y, dw, dh);
  g.drawImage(NIGHT, 0, NIGHT.height * 0.93, NIGHT.width, NIGHT.height * 0.07, x, y + dh - 4, dw, 620);
  const road = g.createLinearGradient(0, 1250, 0, H); road.addColorStop(0, 'rgba(8,8,20,0)'); road.addColorStop(1, 'rgba(8,8,20,.85)');
  g.fillStyle = road; g.fillRect(-80, 1250, W + 160, H);
  for (const [lx, ly] of [[150, 560], [910, 500]]) { light(lx - pan * 0.4, ly, 340, '255,196,110', 0.75); light(lx - pan * 0.4, ly + 700, 260, '255,196,110', 0.25); }
}
function hook(t) {
  const p = prog(t, 0, SC.sms), said = VO.hook, leave = wordAt('hook', /tinggalin/i, 0.65);
  g.save(); shake(t, 10 * decay(t, said, 0.5) + 16 * decay(t, leave, 0.5));
  g.save(); g.translate(540, 960); g.scale(1.02 + 0.07 * p, 1.02 + 0.07 * p); g.translate(-540, -960);
  nightStreet(t, 60 * p);
  rain(t, 70, 1500, 46, 2, 0.28, 3);
  // the beloved, leaving
  const sx = lerp(705, 860, inOut(p)), sy = lerp(1160, 1120, p), ss = lerp(0.98, 0.84, p);
  light(sx - 220 * ss, sy - 310 * ss, 340, '255,215,90', 0.75 + 0.2 * Math.sin(t * 7));
  exhaust(t, sx, sy, ss);
  scooter(t, sx, sy, ss, 0.7);
  for (let i = 0; i < 6; i++) { const q = (t * 0.8 + rnd(i)) % 1; sparkle(g, sx - 220 * ss + (rnd(i + 1) - 0.5) * 320, sy - 310 * ss + (rnd(i + 2) - 0.5) * 260, 30 * Math.sin(q * Math.PI), '#fff3b0', 0.9); }
  g.restore();
  const a = act(t, ['hook'], 29, 1.3);
  const f = face('deni', 300 + Math.sin(t * 38) * 4, 1425 - 25 * p, 400 + 40 * p, { ...a, turn: a.turn * 0.3, head: a.head + 0.07, jaw: a.mouth * 1.5, blink: false, rim: [0.62, 0.75, 1, 0.8], rimDir: [1, -0.5], tint: [0.9, 0.93, 1.08] });
  if (f) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const q = (t * 1.5 + i / 4 + (s > 0 ? 0.1 : 0)) % 1; const [ex, ey] = f(932 + s * 210, 880); tear(ex + s * q * q * 120, ey + q * q * 320, 16, 1 - q * 0.7); }
  rain(t, 90, 2100, 90, 3.4, 0.4, 40);
  g.restore();
  wash('#3d5cff', 0.18, 'soft-light');
  vignette(0.48); shade(1500, 0.65);
  title(t, -1, 'AYAM KITA', 350, 190, '#fff', '#8a0a1e', -0.035, { stroke2: '#14060a', sw2: 56, scale: 1 + 0.2 * Math.max(0, kick(t, 0.02, 13, 6)) });
  title(t, -1, 'MAU PERGI 😭', 535, 160, '#ffe14d', '#14060a', -0.035, { stroke2: '#14060a', sw2: 46 });
  cap(t, 'hook', 1730);
}

// ───────── 2 · a missed call ─────────
const SMS = [['Bang, telpon balik ya 🙏'], ['Pulsa saya cukupnya', 'buat miskol doang 😅'], ['5 menit lagi', 'saya pulang!']];
function sms(t) {
  const t0 = SC.sms, at = [t0 + 0.6, t0 + 1.0, t0 + 1.4];
  view(ROOM_SOFT, 1.12, 540, 1000);
  wash('#05040c', 0.45);
  g.save(); shake(t, 20 * decay(t, t0 + 0.05, 0.5) + 14 * decay(t, at[2], 0.35));
  const enter = spring(t, t0 - 0.03, 13, 8);
  g.save(); g.translate(0, (1 - enter) * 900);
  device(140, 520, 800, 1060, () => {
    g.fillStyle = '#20242e'; g.fillRect(164, 544, 752, 140);
    disc(258, 614, 48, '#1f9a63'); g.save(); g.beginPath(); g.arc(258, 614, 48, 0, 7); g.clip(); helmet(252, 618, 0.4); g.restore();
    text(g, 'Kurir 🛵', 328, 592, { size: 44, align: 'left' });
    text(g, 'di bawah gedung', 328, 646, { size: 30, weight: 700, fill: '#aeb6c6', align: 'left' });
    g.fillStyle = 'rgba(232,57,74,.18)'; rr(g, 192, 716, 696, 124, 34); g.fill(); g.strokeStyle = '#e8394a'; g.lineWidth = 4; g.stroke();
    text(g, '📞 Panggilan tak terjawab', 540, 758, { size: 40, fill: '#ff8b95' });
    text(g, 'cuma bunyi 1 detik (miskol)', 540, 808, { size: 30, weight: 700, fill: '#d5dae6' });
    let y = 876;
    SMS.forEach((lines, i) => { const m = { me: false, lines, at: at[i] }; if (t >= m.at) bubble(m, y, t); y += bubbleH(m) + 24; });
  });
  g.restore();
  g.restore();
  ringing(t, 540, 1050, 480, '#8dffc0', 1 - prog(t, t0 + 0.6, 0.3));
  title(t, t0 + 0.1, 'MISKOL! 📳', 370, 170, '#ffe14d', '#14060a', -0.045, { stroke2: '#14060a', sw2: 46 });
  countdown(t, 540, 1695, pop(t, at[2]), 300 - Math.max(0, t - at[2]) * 4);
  flash(t, t0, 0.14);
}

// ───────── 3 · five minutes?! ─────────
function apa(t) {
  const t0 = SC.apa, said = wordAt('apa', /apa/i, 0.1);
  g.fillStyle = '#1b0306'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); shake(t, 10 + 30 * decay(t, said, 0.5));
  sunburst(g, 540, 880, t * 0.8, '#4a0610', '#8f0e1f', 22);
  const a = act(t, ['apa'], 11, 1.3), hit = spring(t, said, 15, 8);
  face('daffa_point', 540, 920, 500 + 150 * hit, { ...a, blink: false, head: -0.04 * hit, turn: 0, jaw: a.mouth * 1.9, rim: [0, 0, 0, 0], tint: [1.08, 0.94, 0.9] });
  speedLines(g, t, 540, 890, 'rgba(255,235,215,.45)', 80, 600, 1);
  g.restore();
  title(t, said, 'APA?!', 1570, 300, '#fff', '#8a0a1e', -0.05, { stroke2: '#ff4757', sw2: 68 });
  flash(t, t0, 0.1); flash(t, said, 0.14);
}

// ───────── 4 · four operators, zero balance ─────────
const OPS = [
  { who: 'daffa_point', line: 'op1', c: ['#6d0716', '#b8102a'], name: 'Daffa', seed: 11 },
  { who: 'deni', line: 'op2', c: ['#8a4300', '#e07a10'], name: 'Deni', seed: 29 },
  { who: 'maulana', line: 'op3', c: ['#0b4d2c', '#17995c'], name: 'Maulana', seed: 23 },
  { who: 'zadi', line: 'op4', c: ['#35136b', '#6a2fb8'], name: 'Zadi', seed: 41 },
];
const zeroAt = (o) => wordAt(o.line, /mencukupi/i, 0.6) + 0.22;
function quadrant(t, o, x, y, w, h) {
  const cx = x + w / 2, k = h / 790, zero = zeroAt(o), sad = t >= zero;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = o.c[0]; g.fillRect(x, y, w, h);
  g.fillStyle = o.c[1];
  for (let i = 0; i < 14; i++) { const a = t * 0.5 + (i / 14) * Math.PI * 2; g.beginPath(); g.moveTo(cx, y + h * 0.4); g.arc(cx, y + h * 0.4, 1600, a, a + Math.PI / 14); g.fill(); }
  const a = act(t, [], o.seed, 1.1), fh = 270 * k;
  const jolt = sad ? Math.sin(t * 60) * 8 * decay(t, zero, 0.35) : 0;
  face(o.who, cx + jolt, y + h * 0.4, fh, { ...a, mouth: sad ? 0.35 : 0, jaw: sad ? 0.3 : 0, blink: o.who === 'maulana' ? true : sad ? false : a.blink, head: a.head + (sad ? 0.06 : 0), turn: a.turn * 0.4, rim: [0, 0, 0, 0], tint: sad ? [0.86, 0.88, 1] : [1, 1, 1] });
  if (sad) for (let i = 0; i < 3; i++) { const q = (t * 1.4 + i / 3) % 1; tear(cx - fh * 0.62 - q * 24, y + h * 0.26 + i * 34 * k + q * q * 130 * k, 13 * k, 1 - q); }
  // the operator, talking
  const cy = y + h - 196 * k - clamp(h - 790, 0, 1130) * 0.25; // higher while full screen
  g.fillStyle = 'rgba(8,9,14,.88)'; rr(g, x + 30, cy, w - 60, 166 * k, 36 * k); g.fill();
  text(g, `📞 ${o.name}`, cx, cy + 40 * k, { size: 38 * k, fill: '#fff' });
  const e = energy([o.line], t);
  for (let i = 0; i < 17; i++) {
    const bh = (8 + 68 * e * (0.35 + 0.65 * Math.abs(Math.sin(t * 9 + i * 1.7 + o.seed))) * (1 - Math.abs(i - 8) / 11)) * k;
    g.fillStyle = sad ? '#ff5b6a' : '#8fd0ff'; rr(g, cx - 186 * k + i * 22.4 * k, cy + 112 * k - bh / 2, 13 * k, bh, 6 * k); g.fill();
  }
  // full screen the stamp covers the flat bars; it lifts off while the panel shrinks and lands again in the corner
  const full = h > 1900, settled = h < 791;
  if (sad && (full || settled)) badge(t, 'PULSA: 0', cx, full ? cy + 112 * k : y + h * 0.66, settled && o === OPS[0] ? Math.max(zero, VO.op2 - 0.08) : zero, -0.07, 360 * k, 74 * k);
  g.restore();
  flash(t, zero, 0.12, '255,60,70', 0.35);
}
function fail(t) {
  const t0 = SC.fail, grid = inOut(prog(t, VO.op2 - 0.42, 0.34)), all = VO.op4 + 0.95;
  g.fillStyle = '#0a0a10'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); shake(t, 14 * decay(t, zeroAt(OPS[0]), 0.4) + 22 * decay(t, all, 0.45));
  const cells = [[0, 210], [540, 210], [0, 1000], [540, 1000]];
  // who is next: a dark card waiting for its caller
  for (let i = 1; i < 4; i++) {
    const [x, y] = cells[i];
    g.fillStyle = OPS[i].c[0]; g.fillRect(x, y, 540, 790); g.fillStyle = 'rgba(5,5,10,.55)'; g.fillRect(x, y, 540, 790);
    text(g, `📞 ${OPS[i].name}…`, x + 270, y + 395, { size: 48, fill: '#fff', alpha: 0.55 + 0.25 * Math.sin(t * 8 + i) });
  }
  for (let i = 1; i < 4; i++) {
    const in_ = spring(t, VO[OPS[i].line] - 0.2, 16, 9);
    if (!in_) continue;
    const [x, y] = cells[i];
    g.save(); g.translate(x + 270, y + 395); g.scale(in_, in_); g.translate(-x - 270, -y - 395); quadrant(t, OPS[i], x, y, 540, 790); g.restore();
  }
  // the first caller starts full screen, then steps back into the corner
  const w = lerp(1080, 540, grid), h = lerp(1920, 790, grid), y0 = lerp(0, 210, grid);
  quadrant(t, OPS[0], 0, y0, w, h);
  if (grid > 0.98) { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(540, 210); g.lineTo(540, 1790); g.moveTo(0, 1000); g.lineTo(1080, 1000); g.stroke(); }
  g.restore();
  if (grid < 0.5) cap(t, 'op1', 1690);
  title(t, all, 'SEMUA NOL! 💀', 1000, 180, '#ffe14d', '#14060a', -0.05, { stroke2: '#14060a', sw2: 62 });
  flash(t, t0, 0.14);
}

// ───────── 5 · the oracle ─────────
function sleeper(t, cx, cy, faceH, lines, pose = {}) {
  const a = act(t, lines, 23, 0.5), br = Math.sin(t * 2.4);
  const f = face('maulana', cx, cy, faceH, { ...a, blink: true, jaw: a.mouth * 0.9, turn: 0.15, nod: 0.4, head: 0.1 + 0.02 * br, breathe: 0.8 + 0.8 * br, ...pose });
  if (f) { const [x, y] = f(1030, 905); snot(x, y, (faceH / 500) * ((a.mouth > 0.16 ? 24 : 34) + 30 * (0.5 + 0.5 * br))); }
  return f;
}
function idea(t) {
  const t0 = SC.idea, aha = wordAt('idea', /aja/i, 0.6) + 0.22, p = prog(t, t0, SC.flow - t0);
  if (t < aha) {
    view(ROOM_WARM, 1.25 + 0.08 * p, 420, 1150);
    wash('#2a1c5a', 0.35);
    motes(t, 26, 0, W, 300, 1500, '255,226,180');
    sleeper(t, 540, 960, 500 + 60 * p, ['idea']);
    zzz(t, 770, 680);
    shade(1420, 0.65);
    pill(540, 330, 'Maulana, masih merem 😴', { size: 44, s: pop(t, t0 + 0.15) });
    cap(t, 'idea', 1700);
    flash(t, t0, 0.14);
    return;
  }
  sunburst(g, 540, 800, t * 1.4, '#ffb703', '#ffd93d', 20);
  light(540, 800, 900, '255,255,220', 0.5);
  [['daffa_shy', 190, 0], ['zadi', 890, 0.1], ['deni', 540, 0.05]].forEach(([n, x, d], i) => {
    const up = spring(t, aha + d, 13, 8), a = act(t, [], 51 + i * 7, 1);
    if (up) face(n, x, 1530 + (1 - up) * 600 + (i === 2 ? 60 : 0), i === 2 ? 330 : 290, { ...a, mouth: i === 1 ? 0 : 0.6, jaw: 0.25, blink: false, turn: x < 540 ? 0.3 : x > 540 ? -0.3 : 0, rim: [1, 0.95, 0.7, 0.6], extra: n === 'zadi' ? 'grin' : null });
  });
  text(g, '💡', 870, 440, { size: 170, scale: slam(t, aha + 0.06, 2.4), rot: 0.16 });
  logoDisc(540, 520, 340, t, aha);
  title(t, aha + 0.08, 'BABEH CELL!', 900, 210, '#fff', '#8a0a1e', -0.04, { stroke2: '#14060a', sw2: 58 });
  title(t, aha + 0.24, 'ALL OPERATOR', 1100, 150, '#14060a', '#fff', -0.02, { stroke2: '#14060a', sw2: 48 });
  flash(t, aha, 0.22);
}

// ───────── 6 · how to pay ─────────
const CHAT = [
  { me: true, lines: ['Beh, pulsa kami abis', 'berempat! 😭'] },
  { me: false, lines: ['Siap! Kirim nomor +', 'nominalnya ya ⚡'], typing: 0.3 },
  { me: true, lines: ['4 nomor, beda', 'operator semua 📩'] },
  { me: false, lines: ['Aman, all operator 👌', 'TF: BCA / Bank Jago'], typing: 0.3 },
  { me: true, transfer: true },
  { me: false, lines: ['Cash juga bisa,', 'khusus daerah Asyir 💵'], typing: 0.3 },
  { me: false, lines: ['Beres ✅ 4 nomor', 'sudah diisi!'], typing: 0.3 },
].map((m, i) => ({ ...m, at: TM.chat[i] }));
function flow(t) {
  const t0 = SC.flow;
  brandBg(t);
  const enter = spring(t, t0 - 0.03, 10, 7);
  g.save(); g.translate(0, (1 - enter) * 1000); g.translate(540, 920); g.rotate(Math.sin(t * 0.9) * 0.007); g.translate(-540, -920);
  device(140, 590, 800, 900, () => {
    g.fillStyle = '#20242e'; g.fillRect(164, 614, 752, 156);
    g.save(); g.beginPath(); g.arc(258, 694, 50, 0, 7); g.clip(); g.drawImage(I.logo, 208, 644, 100, 100); g.restore();
    text(g, 'Babeh Cell', 330, 676, { size: 44, align: 'left' });
    disc(340, 724, 10, '#35d07f');
    text(g, 'online', 360, 725, { size: 30, weight: 700, fill: '#aeb6c6', align: 'left' });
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
        for (let i = 0; i < 3; i++) disc(236 + i * 40, r.y + 44 - Math.abs(Math.sin(t * 9 - i * 0.7)) * 15, 12, '#c3cbda');
      } else bubble(r.m, r.y, t);
    }
  });
  g.restore();
  steps(t);
  pill(540, 312, 'Isi pulsa all operator? Gampang 👇', { size: 40, bg: 'rgba(214,26,52,.95)', s: pop(t, t0 + 0.1) });
  badge(t, '🏦 BCA / BANK JAGO', 306, 1722, wordAt('n1', /bca/i, 0.43), -0.03, 428, 50);
  badge(t, '💵 CASH KHUSUS ASYIR', 776, 1722, wordAt('n1', /cash/i, 0.68), 0.03, 462, 50);
  cap(t, 'n1', 1590);
  flash(t, t0, 0.18);
}

// ───────── 7 · four tings ─────────
const TING_AT = (i) => SC.ting + 0.14 + i * 0.3;
function tick_(x, y, k) {
  disc(x, y, 66, '#1fae5f');
  g.save(); g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - 30, y + 2); g.lineTo(x - 30 + 22 * Math.min(1, k * 2), y + 2 + 24 * Math.min(1, k * 2)); if (k > 0.5) g.lineTo(x - 8 + 42 * (k - 0.5) * 2, y + 26 - 50 * (k - 0.5) * 2); g.stroke(); g.restore();
}
function ting(t) {
  const t0 = SC.ting;
  sunburst(g, 540, 960, t * 0.9, '#0e7a45', '#149a58', 20);
  light(540, 960, 900, '200,255,220', 0.45);
  g.save(); shake(t, [0, 1, 2, 3].reduce((s, i) => s + 14 * decay(t, TING_AT(i), 0.25), 0));
  OPS.forEach((o, i) => {
    const s = spring(t, TING_AT(i), 15, 8);
    if (!s) return;
    const x = i % 2 ? 790 : 290, y = i < 2 ? 800 : 1340;
    g.save(); g.translate(x, y); g.scale(s, s); g.rotate((i % 2 ? 1 : -1) * 0.022 + Math.sin(t * 5 + i) * 0.008);
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 16; g.fillStyle = '#fff'; rr(g, -225, -235, 450, 470, 50); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = o.c[1]; rr(g, -225, -235, 450, 122, [50, 50, 0, 0]); g.fill();
    text(g, `📱 ${o.name}`, 0, -170, { size: 52 });
    tick_(0, -22, prog(t, TING_AT(i) + 0.08, 0.2));
    text(g, 'PULSA MASUK', 0, 100, { size: 46, fill: '#111218' });
    text(g, 'berhasil diisi', 0, 164, { size: 36, weight: 700, fill: '#4b5160' });
    g.restore();
  });
  g.restore();
  for (let i = 0; i < 24; i++) { const q = (t * 0.9 + rnd(i)) % 1; sparkle(g, 80 + rnd(i + 1) * 920, 1650 - q * 1300, 34 * Math.sin(q * Math.PI), '#fffbe0', 0.9); }
  title(t, t0 + 0.05, 'TING! ×4 ✨', 400, 190, '#fff', '#06301c', -0.045, { stroke2: '#7dffb0', sw2: 54 });
  flash(t, t0, 0.2); for (let i = 1; i < 4; i++) flash(t, TING_AT(i), 0.1, '255,255,255', 0.35);
}

// ───────── 8 · four calls at once ─────────
const CALL_AT = (i) => SC.calls + 0.12 + i * 0.17;
function contact(who, x, y, r, bg, t) {
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = bg; g.fillRect(x - r, y - r, r * 2, r * 2);
  face(who, x, y + r * 0.12, r * 1.2, { mouth: 0.5, jaw: 0.3, blink: who === 'maulana', breathe: 0.5 + 0.4 * Math.sin(t * 3), rim: [0, 0, 0, 0] });
  g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}
function calls(t) {
  const t0 = SC.calls, n = [0, 1, 2, 3].filter((i) => t >= CALL_AT(i)).length, shout = t0 + 1.15, p = prog(t, t0, SC.food - t0);
  nightStreet(t, 90);
  wash('#05040c', 0.5);
  rain(t, 70, 1900, 70, 3, 0.25, 9);
  g.save(); shake(t, n * 6 + 12 * decay(t, shout, 0.5));
  g.save(); g.translate(540, 1100); g.rotate(Math.sin(t * 43) * 0.006 * n); g.scale(1 + 0.04 * p, 1 + 0.04 * p); g.translate(-540, -1100);
  device(140, 640, 800, 1000, () => {
    g.fillStyle = '#20242e'; g.fillRect(164, 664, 752, 130);
    text(g, '📱 HP Kurir', 540, 732, { size: 46 });
    OPS.forEach((o, i) => {
      const s = spring(t, CALL_AT(i), 17, 10);
      if (!s) return;
      const y = 822 + i * 196;
      g.save(); g.translate(540 + (1 - s) * 700 + Math.sin(t * 60 + i * 2) * 5, 0);
      g.fillStyle = '#2b2f3a'; rr(g, -350, y, 700, 174, 40); g.fill(); g.strokeStyle = o.c[1]; g.lineWidth = 6; g.stroke();
      contact(o.who, -262, y + 87, 66, o.c[1], t);
      text(g, o.name, -170, y + 66, { size: 48, align: 'left' });
      text(g, 'memanggil…', -170, y + 122, { size: 34, weight: 700, fill: '#aeb6c6', align: 'left' });
      disc(270, y + 87, 52 + 5 * Math.sin(t * 14 + i), '#22b463');
      text(g, '📞', 270, y + 92, { size: 46 });
      g.restore();
    });
  });
  g.restore();
  ringing(t, 540, 1140, 470, '#8dffc0', n / 4);
  // the courier, overwhelmed
  const up = spring(t, shout - 0.1, 13, 8);
  if (up) {
    helmet(250 + Math.sin(t * 50) * 6, 480 + (1 - up) * -500, 2);
    for (let i = 0; i < 4; i++) { const q = (t * 1.8 + i / 4) % 1; tear(120 - q * 60, 380 + i * 30 + q * q * 150, 16, 1 - q); }
    g.save(); g.translate(700, 450); g.scale(up, up); g.rotate(0.03 + Math.sin(t * 30) * 0.008);
    g.fillStyle = '#fff'; rr(g, -285, -135, 570, 270, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 10); g.lineTo(-350, 80); g.lineTo(-225, 80); g.fill();
    text(g, 'SATU-SATU,', 0, -52, { font: 'Bangers', weight: 400, size: 100, fill: '#111218' });
    text(g, 'BANG!! 😵', 0, 58, { font: 'Bangers', weight: 400, size: 110, fill: '#c4071f' });
    g.restore();
  }
  g.restore();
  title(t, t0, '4 PANGGILAN 📞', 420, 140, '#ffe14d', '#14060a', -0.045, { stroke2: '#14060a', sw2: 42, alpha: 1 - prog(t, shout - 0.2, 0.15) });
  flash(t, t0, 0.14);
}

// ───────── 9 · dinner is here ─────────
function food(t) {
  const t0 = SC.food, land = t0 + 0.34, p = prog(t, t0, SC.empty - t0), yes = VO.yes;
  g.save(); shake(t, 22 * decay(t, land, 0.35) + 8 * decay(t, yes, 0.5));
  view(ROOM_WARM, 1.12 + 0.05 * p, 540, 1050);
  motes(t, 36, 0, W, 300, 1500);
  const hop = (i) => -Math.abs(Math.sin(t * 9 + i * 1.3)) * 46 * prog(t, land, 0.2);
  const a = act(t, ['yes'], 11, 1.2), b = act(t, [], 29, 1.4), c = act(t, [], 41, 0.8);
  put('zadi', { ...c, x: 548, y: 2000 + hop(2) * 0.3, h: 1330, mouth: 0, jaw: 0, extra: 'grin', rim: [1, 0.85, 0.6, 0.55] });
  put('daffa_shy', { ...a, x: 215, y: 2130 + hop(0), h: 1290, mouth: Math.max(a.mouth, 0.4), jaw: a.mouth, blink: false, turn: 0.4, rim: [1, 0.85, 0.6, 0.55] });
  put('deni', { ...b, x: 880, y: 2170 + hop(1), h: 1150, mouth: 0.7, jaw: 0.3, blink: false, turn: -0.4, rim: [1, 0.85, 0.6, 0.55] });
  const fall = prog(t, t0, land - t0), y = lerp(-200, 1600, fall * fall), sq = 1 - 0.16 * Math.max(0, kick(t, land, 16, 8));
  dust(t, land, 540, 1800, 11, 640, 80);
  g.save(); g.translate(540, y + 190); g.scale(2 - sq, sq); g.translate(-540, -y - 190);
  foodBox(t, 540, y, 1.12, 'full');
  g.restore();
  g.restore();
  vignette(0.38); shade(1700, 0.5);
  title(t, t0 + 0.4, 'AYAMNYA DATANG! 🍗', 380, 150, '#ffe14d', '#14060a', -0.04, { stroke2: '#14060a', sw2: 44 });
  title(t, yes, 'YEEES!', 590, 240, '#fff', '#8a0a1e', -0.05, { stroke2: '#14060a', sw2: 62 });
  for (let i = 0; i < 16; i++) { const q = (t * 0.9 + rnd(i)) % 1; sparkle(g, 100 + rnd(i + 1) * 880, 1200 - q * 900, 30 * Math.sin(q * Math.PI) * prog(t, land, 0.2), '#fff3b0', 0.9); }
  flash(t, t0, 0.14); flash(t, land, 0.14, '255,255,255', 0.45);
}
function dust(t, t0, x, y, n = 9, spread = 220, size = 70) {
  const p = prog(t, t0, 0.6);
  if (p <= 0 || p >= 1) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (i / (n - 1)), r = spread * outCubic(p) * (0.6 + rnd(i) * 0.6);
    disc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.35, size * (0.45 + rnd(i + 5) * 0.6) * (0.5 + p * 0.7), `rgba(238,222,190,${(1 - p) * 0.8})`);
  }
}

// ───────── 10 · bones ─────────
function empty(t) {
  const t0 = SC.empty, said = VO.hah, p = prog(t, t0, SC.accuse - t0);
  g.save(); shake(t, 22 * decay(t, said, 0.4));
  view(ROOM_SOFT, 1.5 + 0.1 * p, 540, 1350);
  wash('#1a1030', 0.3);
  foodBox(t, 540, 1220, 1.3 + 0.1 * p, 'bones');
  // eye cut-in
  const open = spring(t, said - 0.05, 18, 10);
  if (open) {
    const h = 400 * Math.min(1.1, open);
    g.save(); g.beginPath(); g.moveTo(-20, 510 - h / 2 + 30); g.lineTo(1100, 510 - h / 2 - 30); g.lineTo(1100, 510 + h / 2 - 30); g.lineTo(-20, 510 + h / 2 + 30); g.closePath();
    g.fillStyle = '#8f0e1f'; g.fill(); g.clip();
    speedLines(g, t, 540, 510, 'rgba(255,225,200,.35)', 60, 420, 1);
    face('daffa_point', 540, 565, 1040, { blink: false, mouth: 0, breathe: 0.2, head: Math.sin(t * 40) * 0.004, rim: [0, 0, 0, 0], tint: [1.06, 0.93, 0.9] });
    g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.moveTo(-20, 510 - h / 2 + 30); g.lineTo(1100, 510 - h / 2 - 30); g.moveTo(-20, 510 + h / 2 + 30); g.lineTo(1100, 510 + h / 2 - 30); g.stroke();
  }
  g.restore();
  for (let i = 0; i < 2; i++) { const at = t0 + 0.08 + i * 0.22, a = Math.min(prog(t, at, 0.1), 1 - prog(t, at + 0.5, 0.25)); text(g, 'krik…', 190 + i * 700, 760 + i * 36, { size: 62, italic: true, weight: 700, fill: '#fff', stroke: '#10142a', sw: 11, alpha: a, rot: i ? 0.08 : -0.08 }); }
  vignette(0.45); shade(1500, 0.6);
  title(t, said, 'TINGGAL TULANG?!', 1660, 160, '#fff', '#8a0a1e', -0.04, { stroke2: '#14060a', sw2: 46 });
  flash(t, t0, 0.14);
}

// ───────── 11 · confess ─────────
function accuse(t) {
  const t0 = SC.accuse, said = VO.ngaku, lo = wordAt('ngaku', /lo/i, 0.55);
  g.fillStyle = '#1b0306'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); shake(t, 9 + 24 * decay(t, said, 0.45) + 26 * decay(t, lo, 0.45));
  sunburst(g, 540, 850, -t * 0.8, '#4a0610', '#8f0e1f', 22);
  const a = act(t, ['ngaku'], 11, 1.3), hit = spring(t, said, 15, 8) + 0.5 * spring(t, lo, 17, 9);
  face('daffa_point', 540, 880, 480 + 140 * hit, { ...a, blink: false, head: -0.03 * hit, turn: a.turn * 0.3, jaw: a.mouth * 1.7, rim: [0, 0, 0, 0], tint: [1.08, 0.92, 0.88] });
  speedLines(g, t, 540, 850, 'rgba(255,235,215,.45)', 80, 600, 1);
  g.restore();
  title(t, said, 'NGAKU!', 1470, 230, '#ffe14d', '#14060a', -0.04, { stroke2: '#14060a', sw2: 52 });
  title(t, lo, 'LO, YA?!', 1670, 250, '#fff', '#8a0a1e', -0.05, { stroke2: '#ff4757', sw2: 62 });
  flash(t, t0, 0.1); flash(t, lo, 0.14);
}

// ───────── 12 · the culprit ─────────
// sambal smeared off the mouth and rice stuck to the cheeks; f maps Maulana's drawing to the screen
function sauce(f, k) {
  g.save(); g.lineCap = 'round';
  const smear = (a, b, c, w) => {
    const [x0, y0] = f(...a), [x1, y1] = f(...b), [x2, y2] = f(...c);
    for (const [color, width, lift] of [['rgba(176,52,16,.82)', w * k, 0], ['rgba(255,160,70,.8)', w * k * 0.3, w * k * 0.2]]) {
      g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x0, y0 - lift); g.quadraticCurveTo(x1, y1 - lift, x2, y2 - lift); g.stroke();
    }
  };
  smear([930, 1066], [884, 1052], [842, 1002], 30);
  smear([1136, 1066], [1188, 1080], [1228, 1046], 24);
  smear([1008, 1176], [1050, 1198], [1096, 1180], 18);
  for (const [x, y, rot] of [[858, 1076, 0.6], [1196, 1112, -0.7], [1128, 1164, 0.2], [884, 1108, -0.3]]) {
    const [px, py] = f(x, y);
    g.fillStyle = '#fffdf2'; g.strokeStyle = 'rgba(96,66,34,.85)'; g.lineWidth = 4 * k; g.beginPath(); g.ellipse(px, py, 17 * k, 8 * k, rot, 0, 7); g.stroke(); g.fill();
  }
  g.restore();
}
function culprit(t) {
  const t0 = SC.culprit, said = VO.sumpah, proof = wordAt('sumpah', /sumpah/i, 0.75), p = prog(t, t0, SC.cta - t0), iris = inOut(prog(t, SC.cta - 0.5, 0.4));
  view(ROOM_WARM, 1.3 + 0.1 * p, 420, 1150);
  wash('#3a1c3a', 0.25);
  motes(t, 30, 0, W, 300, 1500);
  const z = 1 + 0.07 * inOut(prog(t, proof - 0.15, 0.3));
  g.save(); shake(t, 12 * decay(t, proof, 0.4)); g.translate(540, 1300); g.scale(z, z); g.translate(-540, -1300);
  const faceH = 500 + 30 * p, k = faceH / 500;
  const f = sleeper(t, 540, 850, faceH, ['sumpah']);
  if (f) {
    sauce(f, k);
    const [bx, by] = f(1420, 1800);
    bone(bx - 30, by - 40, 1.2 * k, -0.85);
    const [px, py] = f(640, 1720);
    bone(px, py, 0.9 * k, 0.4);
    for (let i = 0; i < 9; i++) { const [cx, cy] = f(720 + rnd(i) * 640, 1560 + rnd(i + 3) * 120); disc(cx, cy, 5 + rnd(i + 6) * 6, i % 3 ? '#b0651f' : '#c4321f'); }
    const a = pop(t, proof);
    if (a > 0) {
      const tx = Math.min(845, bx + 40), ty = by - 300 + Math.sin(t * 12) * 12;
      pill(720, ty - 90, 'BARANG BUKTI 🍗', { size: 46, s: a, bg: 'rgba(214,26,52,.96)' });
      text(g, '👇', tx, ty + 30, { size: 130, scale: a });
    }
  }
  zzz(t, 770, 620);
  g.restore();
  shade(1420, 0.65);
  pill(540, 330, 'Tersangka: masih merem 😴', { size: 42, s: pop(t, t0 + 0.2) * (1 - prog(t, proof - 0.1, 0.15)) });
  cap(t, 'sumpah', 1690);
  flash(t, t0, 0.14);
  if (iris > 0) { g.fillStyle = '#030305'; g.beginPath(); g.rect(-80, -80, W + 160, H + 160); g.arc(540, 900, lerp(1500, 0, iris), 0, Math.PI * 2, true); g.fill('evenodd'); }
}

// ───────── 13 · call to action ─────────
function cta(t) {
  const A = SC.cta;
  brandBg(t);
  logoDisc(540, 250, 310, t, A + 0.1);
  text(g, 'BABEH CELL', 540, 520, { size: 132, fill: silver, shadow: 'rgba(0,0,0,.6)', scale: slam(t, A + 0.35, 1.8), maxW: 1000 });
  text(g, 'PULSA ALL OPERATOR', 540, 626, { font: 'Bangers', weight: 400, size: 92, fill: '#ffd93d', stroke: '#14060a', sw: 14, scale: slam(t, A + 0.55, 1.8), maxW: 990 });
  text(g, 'TF BCA / BANK JAGO  •  CASH KHUSUS ASYIR  •  ⚡ Fast Respon', 540, 704, { size: 32, weight: 700, fill: '#c6cedd', alpha: prog(t, A + 0.75, 0.3), maxW: 990 });
  const bs = slam(t, A + 0.85, 2) * (1 + 0.035 * Math.max(0, Math.sin((t - A - 1.6) * 6)));
  if (bs) {
    g.save(); g.translate(540, 806); g.scale(bs, bs);
    g.shadowColor = 'rgba(255,217,61,.55)'; g.shadowBlur = 46; g.fillStyle = '#ffd93d'; rr(g, -420, -66, 840, 132, 66); g.fill(); g.shadowColor = 'transparent';
    text(g, 'ORDER SEKARANG!', 0, 8, { font: 'Bangers', weight: 400, size: 98, fill: '#111218' });
    g.restore();
  }
  panel(70, 905, 940, 232, t, A + 1.05, () => {
    text(g, 'CHAT / CALL WHATSAPP', 540, 950, { size: 32, weight: 800, fill: '#aeb8cc' });
    text(g, '+62 852-1966-2235', 540, 1020, { size: 76, fill: silver });
    text(g, 'wa.me/6285219662235', 540, 1092, { size: 42, weight: 800, fill: '#fff' });
  });
  panel(70, 1165, 940, 270, t, A + 1.3, () => {
    g.fillStyle = '#fff'; rr(g, 100, 1192, 216, 216, 20); g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(I.qr_group, 108, 1200, 200, 200); g.imageSmoothingEnabled = true;
    text(g, 'JOIN GRUP', 350, 1228, { size: 50, fill: silver, align: 'left' });
    text(g, 'BABEH CELL!', 350, 1286, { size: 50, fill: silver, align: 'left' });
    text(g, 'chat.whatsapp.com/', 350, 1346, { size: 33, weight: 700, fill: '#fff', align: 'left' });
    text(g, 'H4rhh8KTTG9HfQmtvax6r5', 350, 1392, { size: 40, weight: 800, fill: '#fff', align: 'left', maxW: 630 });
  });
  const up = spring(t, A + 1.45, 10, 7);
  if (up) {
    const br = Math.sin(t * 2.4);
    const f = put('maulana', { x: 235, y: 2250 + (1 - Math.min(1, up)) * 700, h: 800, mouth: 0, jaw: 0, blink: true, head: 0.08 + 0.02 * br, nod: 0.3, breathe: 0.8 + 0.8 * br, rim: [0.8, 0.87, 1, 0.45] });
    if (f) { sauce(f, 0.3); const [x, y] = f(1030, 905); snot(x, y, 16 + 14 * (0.5 + 0.5 * br)); }
    text(g, 'z Z', 418, 1500 + Math.sin(t * 3) * 8, { font: 'Bangers', weight: 400, size: 60, fill: '#dbe8ff', stroke: '#10142a', sw: 11, rot: -0.14, alpha: clamp(up) });
  }
  const bub = spring(t, A + 1.85, 13, 8);
  if (bub) {
    g.save(); g.translate(730, 1645); g.scale(bub, bub); g.rotate(-0.022);
    g.fillStyle = '#fff'; rr(g, -285, -160, 570, 320, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 20); g.lineTo(-360, 80); g.lineTo(-240, 88); g.fill();
    text(g, 'PULSA HABIS?', 0, -90, { font: 'Bangers', weight: 400, size: 80, fill: '#111218' });
    text(g, 'BABEH CELL AJA!', 0, 4, { font: 'Bangers', weight: 400, size: 82, fill: '#c4071f' });
    text(g, 'Tag temen lo yang suka', 0, 76, { size: 33, weight: 800, fill: '#3a3f4c' });
    text(g, 'ngabisin lauk duluan 👇', 0, 122, { size: 33, weight: 800, fill: '#3a3f4c' });
    g.restore();
  }
  for (let i = 0; i < 10; i++) { const p = (t * 0.8 + rnd(i)) % 1; sparkle(g, i % 2 ? 130 + rnd(i + 1) * 220 : 730 + rnd(i + 1) * 220, 110 + rnd(i + 2) * 300, 26 * Math.sin(p * Math.PI), '#eef2fa', 0.8); }
  flash(t, A, 0.3);
}

// ───────── timeline ─────────
const SCENES = [[SC.hook, hook], [SC.sms, sms], [SC.apa, apa], [SC.fail, fail], [SC.idea, idea], [SC.flow, flow], [SC.ting, ting], [SC.calls, calls], [SC.food, food], [SC.empty, empty], [SC.accuse, accuse], [SC.culprit, culprit], [SC.cta, cta]];
// these cuts are whip pans: the old shot streaks out while the new one streaks in
const WHIPS = [SC.sms, SC.flow, SC.food];
const HALF = 0.1;

function into(ctx, scene, t) {
  g = ctx;
  g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high'; g.filter = 'none';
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
