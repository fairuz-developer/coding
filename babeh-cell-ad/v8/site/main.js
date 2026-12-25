// Episode 7 — "Ujian 10 Menit Lagi". Every frame is a pure function of time.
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
for (const n of ['logo', 'qr_group', 'run_0', 'run_1', 'run_2', 'run_3']) I[n] = await loadImg(`./img/${n}.png`);
for (const n of ['room', 'bed', 'gate', 'street']) I[n] = await loadImg(`./img/${n}.jpg`);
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
const BED_FAR = baked(I.bed, 540 * K, 'blur(10px) brightness(0.55) saturate(0.9)');
const GATE_SOFT = baked(I.gate, 1080 * K, 'blur(6px) brightness(0.92) saturate(1.05)');
const GATE_DARK = baked(I.gate, 540 * K, 'blur(16px) brightness(0.42) saturate(0.8)');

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

// ───────── episode 7 helpers ─────────
// the bed painting is 1080×1920 in screen units; a soft wave lifts the sleeper's chest as they breathe
const BED = { head: [525, 825], mouth: [531, 858], nose: [522, 832], phone: [163, 938], clock: [962, 848] };
function bedPainting(t) {
  const amp = 9 * (0.5 + 0.5 * Math.sin(t * 2.4)), S = 10, k = I.bed.width / W;
  g.drawImage(I.bed, 0, 0, W, H);
  for (let y = 640; y < 1480; y += S) {
    const dy = -amp * Math.exp(-(((y - 1040) / 190) ** 2));
    if (dy > -0.25) continue;
    g.drawImage(I.bed, 0, y * k, I.bed.width, (S + 1.5) * k, 0, y + dy, W, S + 1.5);
  }
}
function motes(t, n, x0, x1, y0, y1, color = '255,232,180') {
  for (let i = 0; i < n; i++) {
    const q = (t * (0.025 + rnd(i) * 0.05) + rnd(i + 1)) % 1;
    g.fillStyle = `rgba(${color},${0.65 * Math.sin(q * Math.PI)})`;
    g.beginPath(); g.arc(x0 + rnd(i + 2) * (x1 - x0) + Math.sin(t * 0.8 + i) * 30, y1 - q * (y1 - y0), 2 + rnd(i + 3) * 4, 0, 7); g.fill();
  }
}
// short arcs that say "this thing is ringing"
function ringing(t, x, y, r, color = '#fff', alpha = 1) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha *= alpha; g.strokeStyle = color; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const p = (t * 2.6 + i / 3) % 1, rr0 = r + p * r * 1.5;
    g.lineWidth = 11 * (1 - p); g.globalAlpha = alpha * (1 - p);
    for (const a of [-0.75, Math.PI + 0.75, -Math.PI / 2]) { g.beginPath(); g.arc(x, y, rr0, a - 0.32, a + 0.32); g.stroke(); }
  }
  g.restore();
}
const clockText = (left) => `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
// the exam countdown, in the corner under the logo
function countdown(t, x, y, s = 1, left = 600 - t * 7.3) {
  if (s <= 0) return;
  const beat = 1 + 0.07 * Math.max(0, Math.sin((left % 1) * Math.PI * 2)) ** 3;
  g.save(); g.translate(x, y); g.scale(s * beat, s * beat);
  g.shadowColor = 'rgba(255,40,60,.7)'; g.shadowBlur = 34; g.fillStyle = 'rgba(20,4,8,.9)'; rr(g, -190, -62, 380, 124, 34); g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = '#ff4757'; g.lineWidth = 6; g.stroke();
  text(g, `⏰ ${clockText(Math.max(0, left))}`, 0, 6, { size: 68, weight: 900, fill: '#ff5b6a' });
  g.restore();
}
function sleepingFace(t, cx, cy, faceH, pose = {}) {
  const a = act(t, [], 23, 0.4), br = Math.sin(t * 2.4);
  const f = face('maulana', cx, cy, faceH, { ...a, mouth: 0, jaw: 0, blink: true, turn: 0.15, nod: 0.5, head: 0.11 + 0.025 * br, breathe: 0.8 + 0.8 * br, ...pose });
  if (f) { const [x, y] = f(1030, 905); snot(x, y, (faceH / 500) * (38 + 30 * (0.5 + 0.5 * br))); }
  return f;
}
function dust(t, t0, x, y, n = 9, spread = 220, size = 70) {
  const p = prog(t, t0, 0.6);
  if (p <= 0 || p >= 1) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (i / (n - 1)), r = spread * outCubic(p) * (0.6 + rnd(i) * 0.6);
    g.fillStyle = `rgba(238,222,190,${(1 - p) * 0.85})`;
    g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.35, size * (0.45 + rnd(i + 5) * 0.6) * (0.5 + p * 0.7), 0, 7); g.fill();
  }
}

// ───────── 1 · hook: ten minutes to the exam ─────────
function hook(t) {
  const p = prog(t, 0, SC.gate), z = lerp(1.04, 1.2, inOut(p)), cx = lerp(540, 560, p), cy = lerp(960, 880, p);
  g.save(); shake(t, 7 * (Math.floor(t * 5) % 2) * (1 - prog(t, 1.5, 0.6)) + 16 * decay(t, 0, 0.3));
  g.save(); cam(z, cx, cy);
  bedPainting(t);
  const [kx, ky] = BED.clock, buzz = Math.sin(t * 70) * 5;
  ringing(t, kx + buzz, ky - 20, 62, '#fff2a8', 1);
  text(g, 'KRING!', kx - 92 + buzz, ky - 150, { font: 'Bangers', weight: 400, size: 66, fill: '#ffe14d', stroke: '#14060a', sw: 13, rot: 0.14 });
  const br = 0.5 + 0.5 * Math.sin(t * 2.4);
  snot(BED.nose[0] - 6, BED.nose[1] - 4, 15 + 26 * br);
  zzz(t, 615, 760, 3);
  g.restore();
  g.restore();
  motes(t, 40, 560, 1060, 260, 1300);
  light(980, 180, 700, '255,214,140', 0.34 + 0.06 * Math.sin(t * 3));
  light(540, 960, 900, '255,226,180', 0.22);
  vignette(0.34); shade(1500, 0.6);
  title(t, -1, 'UJIAN', 350, 220, '#fff', '#8a0a1e', -0.035, { stroke2: '#14060a', sw2: 62, scale: 1 + 0.2 * Math.max(0, kick(t, 0.02, 13, 6)) });
  title(t, -1, '10 MENIT LAGI', 520, 150, '#ffe14d', '#14060a', -0.035, { stroke2: '#14060a', sw2: 44 });
  countdown(t, 540, 660, 1, 599 - t * 1.6);
  pill(540, 1720, 'Maulana: masih di alam mimpi 😴', { size: 42, s: pop(t, 1.0) });
}

// ───────── 2 · at the gate, without Maulana ─────────
function gate(t) {
  const t0 = SC.gate, z1 = VO.z1, k = inOut(prog(t, z1 - 0.32, 0.34));
  const z = lerp(1.08, 1.17, prog(t, t0, z1 - t0)) - 0.05 * k, cx = lerp(440, 640, k), cy = lerp(1120, 1090, k);
  g.save(); shake(t, 14 * decay(t, VO.d1, 0.45));
  view(GATE_SOFT, 1.06 + 0.05 * prog(t, t0, 3.5), lerp(500, 590, k), 960);
  motes(t, 30, 0, W, 300, 1500, '255,245,210');
  g.save(); cam(z, cx, cy);
  const za = act(t, ['z1'], 41, 0.4);
  put('zadi', { ...za, x: 790, y: 2215, h: 1440, turn: -0.25 + za.turn * 0.2, breathe: za.breathe * 0.6, rim: [1, 0.9, 0.62, 0.55], rimDir: [1, -0.4] });
  const da = act(t, ['d1'], 11, 1.3), panic = 1 - prog(t, VO.d1 + 1.3, 0.4);
  put('daffa_point', { ...da, x: 300 + Math.sin(t * 34) * 9 * panic, y: 2190, h: 1340, turn: da.turn * 0.4 + 0.7 * k, jaw: da.mouth * 1.5, rim: [1, 0.9, 0.62, 0.55] });
  for (let i = 0; i < 3; i++) { const q = (t * 1.3 + i / 3) % 1; tear(150 + i * 140 + q * 16, 930 - i * 26 + q * q * 190, 12, (1 - q) * panic); }
  g.restore();
  g.restore();
  light(900, 120, 760, '255,240,200', 0.3);
  vignette(0.4); shade(1430, 0.65);
  pill(540, 330, '📍 Depan kampus', { size: 46, s: pop(t, t0 + 0.05) });
  countdown(t, 540, 450, pop(t, t0 + 0.1), 540 - (t - t0) * 2);
  cap(t, t < z1 - 0.1 ? 'd1' : 'z1', 1745);
  flash(t, t0, 0.14);
}

// ───────── 3 · one grey tick ─────────
const PINGS = [{ me: true, lines: ['BANGUN!!!'] }, { me: true, lines: ['UJIAN WOY!!'] }, { me: true, lines: ['MAULANAAA 😭'] }].map((m, i) => ({ ...m, at: SC.chat + 0.1 + i * 0.3 }));
function contactHead(x, y, r, t) {
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = '#6a7fb8'; g.fillRect(x - r, y - r, r * 2, r * 2);
  face('maulana', x, y + r * 0.12, r * 1.25, { blink: true, head: 0.08, breathe: 0.6 + 0.6 * Math.sin(t * 2.4), mouth: 0, rim: [0, 0, 0, 0] });
  g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(4, r * 0.07); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}
function chat(t) {
  const t0 = SC.chat;
  view(GATE_DARK, 1.1, 540, 960);
  const enter = spring(t, t0 - 0.03, 12, 8);
  g.save(); g.translate(0, (1 - enter) * 900); g.translate(540, 1000); g.scale(1 + 0.04 * prog(t, t0, 1.5), 1 + 0.04 * prog(t, t0, 1.5)); g.translate(-540, -1000);
  device(140, 500, 800, 1020, () => {
    g.fillStyle = '#20242e'; g.fillRect(164, 524, 752, 176);
    contactHead(262, 612, 60, t);
    text(g, 'Maulana 💤', 346, 590, { size: 46, align: 'left' });
    text(g, 'terakhir dilihat kemarin 23.59', 346, 646, { size: 30, weight: 700, fill: '#aeb6c6', align: 'left' });
    let y = 760;
    for (const m of PINGS) {
      if (t >= m.at) {
        bubble(m, y, t);
        text(g, '✓', 880, y + bubbleH(m) + 28, { size: 40, fill: '#8b93a6', align: 'right', alpha: prog(t, m.at + 0.1, 0.1) });
      }
      y += bubbleH(m) + 70;
    }
  });
  g.restore();
  title(t, t0 + 0.75, 'CENTANG SATU 🙃', 340, 130, '#fff', '#8a0a1e', -0.035, { stroke2: '#14060a', sw2: 40 });
  countdown(t, 540, 1680, pop(t, t0 + 0.05), 470 - (t - t0) * 2);
  flash(t, t0, 0.14);
}

// ───────── 4 · the operator ─────────
function call(t) {
  const t0 = SC.call, z = 1 + 0.05 * prog(t, t0, 3.6), said = VO.op, empty = wordAt('op', /tidak/i, 0.66);
  view(GATE_DARK, 1.15, 540, 960);
  wash('#1a0a4a', 0.35, 'soft-light');
  g.save(); shake(t, 18 * decay(t, empty, 0.4)); g.translate(540, 1000); g.scale(z, z); g.translate(-540, -1000);
  device(140, 420, 800, 1100, () => {
    const l = g.createLinearGradient(0, 444, 0, 1500); l.addColorStop(0, '#2b3350'); l.addColorStop(1, '#0d0f18'); g.fillStyle = l; g.fillRect(164, 444, 752, 1052);
    for (let i = 0; i < 3; i++) { const p = (t * 0.8 + i / 3) % 1; g.strokeStyle = `rgba(150,190,255,${0.5 * (1 - p)})`; g.lineWidth = 6; g.beginPath(); g.arc(540, 690, 150 + p * 170, 0, 7); g.stroke(); }
    contactHead(540, 690, 150, t);
    text(g, 'Maulana 💤', 540, 905, { size: 58 });
    text(g, t < said ? `memanggil${'.'.repeat(1 + (Math.floor(t * 4) % 3))}` : 'suara operator 🔊', 540, 975, { size: 38, weight: 700, fill: t < said ? '#aeb6c6' : '#ffd93d' });
    // the operator's voice, as bars
    const e = energy(['op'], t);
    for (let i = 0; i < 25; i++) {
      const h = 14 + 190 * e * (0.35 + 0.65 * Math.abs(Math.sin(t * 9 + i * 1.7))) * (1 - Math.abs(i - 12) / 15);
      g.fillStyle = t >= empty ? '#ff5b6a' : '#8fd0ff'; rr(g, 212 + i * 27, 1140 - h / 2, 15, h, 8); g.fill();
    }
    g.fillStyle = '#e8394a'; g.beginPath(); g.arc(540, 1372, 68, 0, 7); g.fill();
    text(g, '📞', 540, 1378, { size: 60, rot: 2.36 });
  });
  g.restore();
  countdown(t, 540, 320, 1, 420 - (t - t0) * 2);
  if (t >= empty) badge(t, 'PULSA HABIS ❗', 540, 1590, empty, -0.03, 640, 82);
  cap(t, 'op', 1735);
  flash(t, t0, 0.14); flash(t, empty, 0.16, '255,40,60', 0.7);
}

// ───────── 5 · now?! ─────────
function rage(t) {
  const t0 = SC.rage, said = VO.d2, mbak = wordAt('d2', /mbak/i, 0.62);
  g.fillStyle = '#1b0306'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); shake(t, 8 + 28 * decay(t, said, 0.5) + 26 * decay(t, mbak, 0.45));
  sunburst(g, 540, 850, t * 0.8, '#4a0610', '#8f0e1f', 22);
  const a = act(t, ['d2'], 11, 1.3), hit = spring(t, said, 15, 8) + 0.45 * spring(t, mbak, 17, 9);
  face('daffa_point', 540, 900, 540 + 180 * hit, { ...a, blink: false, head: -0.03 * hit, turn: a.turn * 0.3, jaw: a.mouth * 1.7, rim: [0, 0, 0, 0], tint: [1.08, 0.92, 0.88] });
  speedLines(g, t, 540, 870, 'rgba(255,235,215,.45)', 80, 600, 1);
  g.restore();
  title(t, said, 'SEKARANG BANGET,', 1450, 140, '#ffe14d', '#14060a', -0.04, { stroke2: '#14060a', sw2: 40 });
  title(t, mbak, 'MBAK?!', 1640, 270, '#fff', '#8a0a1e', -0.05, { stroke2: '#ff4757', sw2: 64 });
  flash(t, t0, 0.1); flash(t, mbak, 0.14);
}

// ───────── 6 · Deni imagines the graduation ─────────
function cap3(x, y, s) { // a graduation cap
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = '#14161f'; g.fillRect(-52, -4, 104, 40);
  g.beginPath(); g.moveTo(-108, -10); g.lineTo(0, -52); g.lineTo(108, -10); g.lineTo(0, 30); g.closePath(); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
  g.strokeStyle = '#ffd93d'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(78, -6, 82, 48); g.stroke();
  g.fillStyle = '#ffd93d'; g.beginPath(); g.arc(82, 56, 12, 0, 7); g.fill();
  g.restore();
}
function gradPhoto(t, t0) {
  const s = spring(t, t0, 11, 7); if (!s) return;
  g.save(); g.translate(540, 570); g.scale(s, s); g.rotate(-0.02 + Math.sin(t * 1.4) * 0.008);
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 16;
  g.fillStyle = '#fff'; rr(g, -470, -300, 940, 600, 44); g.fill(); g.shadowColor = 'transparent';
  g.save(); rr(g, -440, -270, 880, 470, 28); g.clip();
  const sky = g.createLinearGradient(0, -270, 0, 200); sky.addColorStop(0, '#9fd2ff'); sky.addColorStop(1, '#ffeec4'); g.fillStyle = sky; g.fillRect(-440, -270, 880, 470);
  [['daffa_shy', -310, 30, {}], ['zadi', -100, 40, {}]].forEach(([n, x, y, extra], i) => {
    face(n, x, y, 150, { mouth: 0, breathe: 0.4, head: 0.03 * Math.sin(t * 2 + i), rim: [0, 0, 0, 0], ...extra });
    cap3(x, y - 122, 0.86);
  });
  // the fourth place stays empty
  g.strokeStyle = '#6a7186'; g.lineWidth = 9; g.setLineDash([24, 18]); g.lineDashOffset = -t * 40;
  g.beginPath(); g.ellipse(240, 10, 108, 132, 0, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(80, 220); g.quadraticCurveTo(240, 80, 400, 220); g.stroke(); g.setLineDash([]);
  text(g, '?', 240, 20, { font: 'Bangers', weight: 400, size: 180, fill: '#6a7186', scale: 1 + 0.08 * Math.sin(t * 7) });
  g.restore();
  text(g, '🎓 wisuda… tanpa Maulana', 0, 250, { size: 48, fill: '#1c2030' });
  g.restore();
}
function deniCry(t) {
  const t0 = SC.deni, p = prog(t, t0, SC.idea - t0), said = VO.deni, repeat = wordAt('deni', /ngulang/i, 0.5);
  view(ROOM_WARM, 1.28 + 0.08 * p, 720, 1100);
  wash('#3d7bff', 0.34, 'soft-light'); wash('#120a30', 0.25);
  g.save(); shake(t, 10 * decay(t, repeat, 0.5));
  const a = act(t, ['deni'], 29, 1.2);
  const f = face('deni', 540 + Math.sin(t * 40) * 4, 1260, 400 + 30 * p, { ...a, turn: a.turn * 0.35, head: a.head + 0.04, jaw: a.mouth * 1.4, blink: blinks(t, 2), rim: [0.7, 0.82, 1, 0.6], tint: [1, 0.97, 1] });
  if (f) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const q = (t * 1.5 + i / 4 + (s > 0 ? 0.1 : 0)) % 1; const [ex, ey] = f(932 + s * 210, 880); tear(ex + s * q * q * 110, ey + q * q * 300, 15, 1 - q * 0.7); }
  g.restore();
  gradPhoto(t, said + 0.15);
  shade(1480, 0.7);
  cap(t, 'deni', 1710);
  flash(t, t0, 0.2, '210,225,255', 0.85);
}

// ───────── 7 · the idea ─────────
function idea(t) {
  const t0 = SC.idea;
  sunburst(g, 540, 900, t * 1.4, '#ffb703', '#ffd93d', 20);
  light(540, 900, 900, '255,255,220', 0.5);
  const s = spring(t, t0, 16, 8), a = act(t, [], 73, 1.2);
  face('daffa_shy', 540, 1120, 470 + 90 * s, { ...a, mouth: 0, jaw: 0, blink: false, turn: 0, rim: [1, 0.95, 0.7, 0.6] });
  text(g, '💡', 850, 640, { size: 200, scale: slam(t, t0 + 0.06, 2.4), rot: 0.16 });
  logoDisc(540, 430, 330, t, t0 + 0.1);
  title(t, t0 + 0.2, 'BABEH CELL!', 1660, 210, '#fff', '#8a0a1e', -0.04, { stroke2: '#14060a', sw2: 58 });
  flash(t, t0, 0.25);
}

// ───────── 8 · how to pay ─────────
const CHAT = [
  { me: true, lines: ['Beh, pulsa gue abis! 😭'] },
  { me: false, lines: ['Siap! Kirim nomor +', 'nominalnya ya ⚡'], typing: 0.3 },
  { me: true, lines: ['Ini nomor sama', 'nominalnya 📩'] },
  { me: false, lines: ['TF: BCA / Bank Jago'], typing: 0.3 },
  { me: true, transfer: true },
  { me: false, lines: ['Cash juga bisa,', 'khusus daerah Asyir 💵'], typing: 0.3 },
  { me: false, lines: ['Beres ✅ Pulsa', 'sudah dikirim!'], typing: 0.3 },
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
  pill(540, 312, 'Isi pulsa all operator? Gampang 👇', { size: 40, bg: 'rgba(214,26,52,.95)', s: pop(t, t0 + 0.1) });
  badge(t, '🏦 BCA / BANK JAGO', 306, 1722, wordAt('n1', /bca/i, 0.43), -0.03, 428, 50);
  badge(t, '💵 CASH KHUSUS ASYIR', 776, 1722, wordAt('n1', /cash/i, 0.68), 0.03, 462, 50);
  cap(t, 'n1', 1590);
  flash(t, t0, 0.18);
}

// ───────── 9 · it has landed ─────────
function ting(t) {
  const t0 = SC.ting;
  sunburst(g, 540, 900, t * 0.9, '#0e7a45', '#149a58', 20);
  light(540, 900, 900, '200,255,220', 0.45);
  const s = spring(t, t0 + 0.05, 14, 8);
  if (s) {
    g.save(); g.translate(540, 920); g.scale(s, s); g.rotate(Math.sin(t * 5) * 0.012);
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 44; g.shadowOffsetY = 18; g.fillStyle = '#fff'; rr(g, -440, -150, 880, 300, 56); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = '#1fae5f'; g.beginPath(); g.arc(-300, 0, 82, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 18; g.lineCap = 'round'; g.lineJoin = 'round';
    const k = prog(t, t0 + 0.15, 0.22);
    g.beginPath(); g.moveTo(-338, 4); g.lineTo(-338 + 28 * Math.min(1, k * 2), 4 + 30 * Math.min(1, k * 2)); if (k > 0.5) g.lineTo(-310 + 52 * (k - 0.5) * 2, 34 - 62 * (k - 0.5) * 2); g.stroke();
    text(g, 'PULSA MASUK', -180, -38, { size: 66, fill: '#111218', align: 'left', maxW: 580 });
    text(g, 'berhasil diisi ✅', -180, 50, { size: 46, weight: 700, fill: '#4b5160', align: 'left' });
    g.restore();
  }
  for (let i = 0; i < 24; i++) { const q = (t * 0.9 + rnd(i)) % 1; sparkle(g, 80 + rnd(i + 1) * 920, 1500 - q * 1100, 34 * Math.sin(q * Math.PI), '#fffbe0', 0.9); }
  title(t, t0 + 0.02, 'TING! ✨', 520, 240, '#fff', '#06301c', -0.05, { stroke2: '#7dffb0', sw2: 60 });
  flash(t, t0, 0.2);
}

// ───────── 10 · thirty-seven missed calls ─────────
function ring(t) {
  const t0 = SC.ring, wake = t0 + 1.05, p = prog(t, t0, SC.wake - t0);
  g.save(); shake(t, 22 + 14 * p);
  g.save(); cam(1.14 + 0.14 * p, 420, 900);
  bedPainting(t + Math.sin(t * 30) * 0.05);
  const [px, py] = BED.phone, bz = Math.sin(t * 90) * 7;
  light(px + bz, py, 260, '120,255,170', 0.8);
  g.fillStyle = '#d9ffe8'; g.save(); g.translate(px + bz, py); g.rotate(0.22); rr(g, -34, -68, 68, 136, 12); g.fill(); g.restore();
  text(g, '📞', px + bz, py, { size: 52 });
  ringing(t, px, py, 84, '#8dffc0', 1);
  if (t < wake) { snot(BED.nose[0] - 6, BED.nose[1] - 4, 20 + Math.abs(Math.sin(t * 20)) * 18); zzz(t, 615, 760, 2); }
  else text(g, '❗', 655, 690, { size: 150, scale: slam(t, wake, 2.6), rot: 0.2 });
  g.restore();
  g.restore();
  wash('#1aff80', 0.08 + 0.06 * Math.sin(t * 22), 'soft-light');
  speedLines(g, t, 180, 940, 'rgba(255,255,255,.2)', 46, 560, 1);
  vignette(0.5);
  title(t, t0, 'KRIIIIING!!!', 420, 190, '#ffe14d', '#14060a', -0.05, { stroke2: '#14060a', sw2: 56 });
  const s = pop(t, t0 + 0.15);
  pill(540, 1560, '📞 Daffa memanggil… (ke-37)', { size: 46, s, bg: 'rgba(16,140,80,.95)' });
  flash(t, t0, 0.14);
}

// ───────── 11 · eyes open ─────────
function wake(t) {
  const t0 = SC.wake, p = prog(t, t0, SC.run - t0), boom = spring(t, t0 + 0.04, 17, 9);
  g.fillStyle = '#0b0a20'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); shake(t, 14 + 30 * decay(t, t0, 0.5));
  sunburst(g, 540, 930, -t * 0.6, '#1a1650', '#2c2580', 22);
  face('maulana', 540 + Math.sin(t * 75) * 6 * p, 940, 520 + 170 * boom + 60 * p, { mouth: 0.9, jaw: 0.7, blink: false, extra: 'wide', breathe: 0.4, head: Math.sin(t * 50) * 0.008, hairx: Math.sin(t * 33) * 6, rim: [0.6, 0.75, 1, 0.7], tint: [1.02, 0.98, 1.06] });
  speedLines(g, t, 540, 930, 'rgba(255,255,255,.6)', 90, 620, 1);
  g.restore();
  title(t, t0 + 0.14, 'UJIAN?!?!', 1600, 240, '#fff', '#8a0a1e', -0.05, { stroke2: '#ff4757', sw2: 62 });
  flash(t, t0, 0.14);
}

// ───────── 12 · the sprint ─────────
// motion blur is baked once: an even average of small sideways steps, so it reads as speed, not as double vision
const STREET_BLUR = canvas(I.street.width, I.street.height);
{ const x = STREET_BLUR.getContext('2d'); for (let i = 0; i < 24; i++) { x.globalAlpha = 1 / (i + 1); x.drawImage(I.street, (i / 23 - 0.5) * 52, 0); } }
// the street scrolls for ever: every other copy is mirrored, so the joins never show
function scrollStreet(x, y, h, alpha = 1) {
  const w = (I.street.width / I.street.height) * h;
  g.save(); g.globalAlpha *= alpha;
  for (let i = Math.floor(x / w); i * w - x < W; i++) {
    g.save(); g.translate(i * w - x, y);
    if (i % 2) { g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(STREET_BLUR, 0, 0, w + 1.5, h); g.restore();
  }
  g.restore();
}
function run(t) {
  const t0 = SC.run, u = t - t0, dur = SC.arrive - t0, out = inOut(prog(t, SC.arrive - 0.45, 0.45));
  const fps = 13, frame = Math.floor(u * fps) % 4, phase = (u * fps) / 2; // one bounce per stride
  const bob = Math.abs(Math.sin(phase * Math.PI)), yell = VO.m1;
  g.save(); shake(t, 9 + 20 * decay(t, yell, 0.6));
  const x = 600 + u * 1900;
  g.fillStyle = '#8fc4ee'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); g.translate(540, 1460); g.rotate(-0.018); g.scale(1.06, 1.06); g.translate(-540, -1460);
  scrollStreet(x, 0, 1920);
  g.restore();
  // speed streaks
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const q = (u * (2.2 + rnd(i) * 1.6) + rnd(i + 1)) % 1, y = 380 + rnd(i + 2) * 1400, len = 140 + rnd(i + 3) * 300; g.strokeStyle = `rgba(255,255,255,${0.2 + rnd(i + 4) * 0.45})`; g.lineWidth = 3 + rnd(i + 5) * 7; const sx = 1300 - q * 1800; g.beginPath(); g.moveTo(sx, y); g.lineTo(sx + len, y); g.stroke(); }
  g.restore();
  const enter = 1 - outCubic(prog(t, t0, 0.35)), cx = 540 + Math.sin(u * 2.1) * 40 - enter * 900 + out * 1100, floor = 1735;
  g.fillStyle = 'rgba(20,14,30,.35)'; g.beginPath(); g.ellipse(cx, floor + 8, 330 - 70 * bob, 34 - 8 * bob, 0, 0, 7); g.fill();
  for (let i = 0; i < 5; i++) { const q = (u * 3.2 + i / 5) % 1; g.fillStyle = `rgba(240,224,190,${0.6 * (1 - q)})`; g.beginPath(); g.arc(cx - 260 - q * 420 - rnd(i) * 80, floor - 20 - q * 90, 26 + q * 70, 0, 7); g.fill(); }
  const img = I[`run_${frame}`], w = 1000, h = (img.height / img.width) * w;
  g.save(); g.translate(cx, floor - bob * 74); g.rotate(0.05 + 0.025 * Math.sin(phase * Math.PI * 2)); g.scale(1 + 0.02 * (1 - bob), 1 - 0.028 * (1 - bob));
  g.drawImage(img, -w * 0.52, -h * 0.965, w, h);
  for (let i = 0; i < 4; i++) { const q = (u * 2.6 + i / 4) % 1; tear(-w * 0.04 - q * 340, -h * 0.82 - Math.sin(q * Math.PI) * 70 + i * 18, 13, 1 - q); }
  g.restore();
  g.restore();
  pill(540, 330, 'kecepatan: tidak masuk akal 💨', { size: 42, s: pop(t, t0 + 0.2) });
  countdown(t, 540, 450, 1, Math.max(3, 70 - u * 17));
  title(t, yell, 'TUNGGUIN GUEEE!', 670 + Math.sin(t * 46) * 6, 150, '#fff', '#8a0a1e', -0.05, { stroke2: '#14060a', sw2: 44 });
  shade(1660, 0.45);
  flash(t, t0, 0.14);
}

// ───────── 13 · the exam is tomorrow ─────────
function arrive(t) {
  const t0 = SC.arrive, z2 = VO.z2, punch = wordAt('z2', /besok/i, 0.45), stop = t0 + 0.34;
  const k = inOut(prog(t, z2 - 0.3, 0.32)), back = inOut(prog(t, punch + 0.55, 0.3));
  const z = 1.04 + 0.08 * k * (1 - back), cx = lerp(540, 620, k * (1 - back));
  const gone = prog(t, punch, 0.1);
  g.save(); shake(t, 18 * decay(t, stop, 0.35) + 24 * decay(t, punch, 0.5));
  view(GATE_SOFT, 1.08, 540, 960);
  g.save(); cam(z, cx, 1100);
  const za = act(t, ['z2'], 41, 0.3), zin = outCubic(prog(t, z2 - 0.45, 0.35));
  if (zin > 0) put('zadi', { ...za, x: 830 + (1 - zin) * 560, y: 2215, h: 1360, turn: -0.3, breathe: za.breathe * 0.5, rim: [1, 0.9, 0.62, 0.5], rimDir: [1, -0.4] });
  if (t < stop) { // skidding in
    const s = outCubic(prog(t, t0, stop - t0)), img = I.run_1, w = 940, h = (img.height / img.width) * w;
    g.save(); g.translate(lerp(-520, 350, s), 1760); g.rotate(-0.16); g.drawImage(img, -w * 0.52, -h * 0.965, w, h); g.restore();
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(240,224,190,.6)'; g.beginPath(); g.arc(lerp(-620, 250, s) - i * 130, 1720 - i * 20, 60 + i * 24, 0, 7); g.fill(); }
  } else {
    const a = act(t, [], 23, 0.7), pant = Math.sin((t - stop) * 13), tired = 1 - prog(t, punch, 0.2);
    dust(t, stop, 350, 1720, 11, 520, 95); // behind him
    put('maulana', { ...a, x: 365, y: 2170 + Math.abs(pant) * 16 * tired, h: 1230, mouth: t < punch ? 0.45 + 0.4 * Math.max(0, pant) : 0, jaw: t < punch ? 0.4 * Math.max(0, pant) : 0, blink: false, extra: t >= punch ? 'wide' : null, breathe: 0.8 + pant * tired, turn: 0.35, head: 0.04 * tired, rim: [1, 0.9, 0.62, 0.5] });
    for (let i = 0; i < 4; i++) { const q = (t * 1.6 + i / 4) % 1; tear(120 + i * 140 - q * 50, 920 + (i % 2) * 90 + q * q * 160, 13, (1 - q) * tired); }
  }
  g.restore();
  g.restore();
  if (gone > 0) wash('#808080', 0.85 * gone * (1 - back * 0.4), 'saturation');
  vignette(0.4 + 0.3 * gone); shade(1420, 0.65);
  countdown(t, 540, 350, 1 - prog(t, punch, 0.15), 3);
  if (t >= punch) {
    title(t, punch, 'UJIANNYA', 360, 190, '#fff', '#14060a', -0.04, { stroke2: '#14060a', sw2: 52 });
    title(t, punch + 0.1, 'BESOK. 🗓️', 560, 210, '#ffe14d', '#8a0a1e', -0.04, { stroke2: '#fff', sw2: 52 });
  }
  for (let i = 0; i < 2; i++) { const at = punch + 0.85 + i * 0.3, a = Math.min(prog(t, at, 0.1), 1 - prog(t, at + 0.4, 0.25)); text(g, 'krik…', 190 + i * 250, 760 + i * 70, { size: 60, italic: true, weight: 700, fill: '#fff', stroke: '#10142a', sw: 11, alpha: a, rot: i ? 0.08 : -0.08 }); }
  cap(t, 'z2', 1650);
  flash(t, t0, 0.14); flash(t, punch, 0.18, '255,255,255', 0.8);
}

// ───────── 14 · good night ─────────
function nap(t) {
  const t0 = SC.nap, p = prog(t, t0, SC.cta - t0), iris = inOut(prog(t, SC.cta - 0.6, 0.45));
  view(GATE_SOFT, 1.3 + 0.08 * p, 440, 1150);
  wash('#2a1c5a', 0.45 * outCubic(prog(t, t0, 0.8)));
  motes(t, 30, 0, W, 300, 1500, '190,205,255');
  const a = act(t, ['m2'], 23, 0.4), br = Math.sin(t * 2.4), nod = outCubic(prog(t, t0, 0.6));
  const f = face('maulana', 540, 930, 500 + 40 * p, { ...a, blink: t > t0 + 0.18, jaw: a.mouth * 0.8, turn: 0.15, nod: 0.6 * nod, head: 0.14 * nod + 0.02 * br, breathe: 0.8 + 0.8 * br, rim: [0.65, 0.78, 1, 0.6], tint: [0.94, 0.95, 1.04] });
  if (f) { const [x, y] = f(1030, 905); snot(x, y, (a.mouth > 0.16 ? 22 : 34) + 30 * (0.5 + 0.5 * br)); }
  zzz(t, 760, 660);
  shade(1420, 0.65);
  pill(540, 330, 'Maulana: balik mode hemat daya 🔋', { size: 42, s: pop(t, t0 + 0.2) });
  cap(t, 'm2', 1665);
  if (iris > 0) { g.fillStyle = '#030305'; g.beginPath(); g.rect(-80, -80, W + 160, H + 160); g.arc(540, 900, lerp(1500, 0, iris), 0, Math.PI * 2, true); g.fill('evenodd'); }
}

// ───────── 15 · call to action ─────────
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
    if (f) { const [x, y] = f(1030, 905); snot(x, y, 16 + 14 * (0.5 + 0.5 * br)); }
    text(g, 'z Z', 418, 1500 + Math.sin(t * 3) * 8, { font: 'Bangers', weight: 400, size: 60, fill: '#dbe8ff', stroke: '#10142a', sw: 11, rot: -0.14, alpha: clamp(up) });
  }
  const bub = spring(t, A + 1.85, 13, 8);
  if (bub) {
    g.save(); g.translate(730, 1645); g.scale(bub, bub); g.rotate(-0.022);
    g.fillStyle = '#fff'; rr(g, -285, -160, 570, 320, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 20); g.lineTo(-360, 80); g.lineTo(-240, 88); g.fill();
    text(g, 'PULSA HABIS?', 0, -90, { font: 'Bangers', weight: 400, size: 80, fill: '#111218' });
    text(g, 'BABEH CELL AJA!', 0, 4, { font: 'Bangers', weight: 400, size: 82, fill: '#c4071f' });
    text(g, 'Tag temen lo yang paling', 0, 76, { size: 33, weight: 800, fill: '#3a3f4c' });
    text(g, 'susah dibangunin 👇', 0, 122, { size: 33, weight: 800, fill: '#3a3f4c' });
    g.restore();
  }
  for (let i = 0; i < 10; i++) { const p = (t * 0.8 + rnd(i)) % 1; sparkle(g, i % 2 ? 130 + rnd(i + 1) * 220 : 730 + rnd(i + 1) * 220, 110 + rnd(i + 2) * 300, 26 * Math.sin(p * Math.PI), '#eef2fa', 0.8); }
  flash(t, A, 0.3);
}

// ───────── timeline ─────────
const SCENES = [[SC.hook, hook], [SC.gate, gate], [SC.chat, chat], [SC.call, call], [SC.rage, rage], [SC.deni, deniCry], [SC.idea, idea], [SC.flow, flow], [SC.ting, ting], [SC.ring, ring], [SC.wake, wake], [SC.run, run], [SC.arrive, arrive], [SC.nap, nap], [SC.cta, cta]];
// these cuts are whip pans: the old shot streaks out while the new one streaks in
const WHIPS = [SC.chat, SC.flow, SC.arrive];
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
