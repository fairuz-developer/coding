// Episode 6 — "3 Menit Tanpa WiFi". Every frame is a pure function of time.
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
for (const n of ['room', 'survivors', 'router']) I[n] = await loadImg(`./img/${n}.jpg`);
const P = {};
for (const n of ['daffa_shy', 'daffa_point', 'deni', 'maulana', 'zadi', 'cpr_a', 'cpr_b', 'plug_a', 'plug_b']) P[n] = await loadPuppet(n);
await Promise.all(['300 40px Montserrat', '700 40px Montserrat', '800 40px Montserrat', '900 40px Montserrat', '400 40px Bangers'].map((f) => document.fonts.load(f)));

// ───────── background layers ─────────
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function baked(img, w, filter) {
  const c = canvas(w, Math.round((w * 16) / 9)), x = c.getContext('2d');
  x.filter = filter.replace(/([\d.]+)px/g, (_, n) => `${(n * w) / 1080}px`); x.imageSmoothingQuality = 'high';
  const m = c.width * 0.02; x.drawImage(img, -m, (-m * 16) / 9, c.width + 2 * m, c.height + (2 * m * 16) / 9);
  return c;
}
const SURVIVORS = canvas(2160, 3840);
{ const x = SURVIVORS.getContext('2d'); x.filter = 'brightness(1.38) saturate(1.12)'; x.drawImage(I.survivors, 0, 0, 2160, 3840); }
const ROOM_DARK = baked(I.room, 1080 * K, 'blur(7px) brightness(0.42) saturate(0.8)');
const ROOM_WARM = baked(I.room, 1080 * K, 'blur(5px) brightness(1.2) saturate(1.1) sepia(0.25) hue-rotate(-10deg)');
const ROOM_NIGHT = baked(I.room, 1080 * K, 'blur(4px) brightness(0.55) saturate(0.65) hue-rotate(12deg)');
const ROOM_FAR = baked(I.room, 540 * K, 'blur(22px) brightness(0.3) grayscale(0.85)');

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
  const at = [TM.chat[0], TM.chat[3], TM.chat[5]], labels = ['CHAT', 'KIRIM NOMOR', 'TRANSFER'];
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

// ───────── episode 6 helpers ─────────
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

// ───────── 1 · hook: day 47 without WiFi ─────────
function hook(t) {
  const p = prog(t, 0, SC.zadi), z = lerp(1.2, 1.02, outCubic(p)), cx = lerp(500, 545, p), cy = lerp(820, 960, p);
  const f = 0.9 + 0.07 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37 + 1) + 0.04 * Math.sin(t * 9.7);
  g.save(); shake(t, 18 * decay(t, 0, 0.35));
  view(SURVIVORS, z, cx, cy);
  g.save(); cam(z, cx, cy);
  light(512, 1275, 760 * f, '255,148,48', 0.3 * f);
  light(512, 1245, 120 * f, '255,220,150', 0.75 * f);
  for (let i = 0; i < 34; i++) { const q = (t * (0.06 + rnd(i) * 0.08) + rnd(i + 1)) % 1; g.fillStyle = `rgba(255,190,110,${0.55 * Math.sin(q * Math.PI)})`; g.beginPath(); g.arc(120 + rnd(i + 2) * 840 + Math.sin(t + i) * 24, 1350 - q * 900, 2 + rnd(i + 3) * 3.5, 0, 7); g.fill(); }
  // Deni cries without pause
  for (let i = 0; i < 2; i++) { const q = (t * 0.85 + i * 0.5) % 1; tear(112 + i * 66 + q * 6, 778 + q * q * 210, 8, 1 - q); }
  g.restore();
  g.restore();
  wash('#000', 0.2 * (1 - f));
  wash('#0b1440', 0.14, 'soft-light');
  vignette(0.72); shade(1420, 0.7);
  title(t, -1, 'HARI KE-47', 370, 210, '#fff', '#14060a', -0.035, { stroke2: '#14060a', sw2: 56, scale: 1 + 0.2 * Math.max(0, kick(t, 0.02, 13, 6)) });
  pill(540, 515, 'tanpa WiFi 💀', { size: 50, bg: 'rgba(196,7,31,.95)' });
  cap(t, 'd1', 1630);
  flash(t, 0, 0.12, '0,0,0', 0.5);
}

// ───────── 2 · it has been three minutes ─────────
function timerScreen(f, p, t) {
  if (!p.screen) return;
  const [tl, tr, bl] = p.screen.map(([x, y]) => f(x, y));
  g.save();
  g.transform((tr[0] - tl[0]) / 200, (tr[1] - tl[1]) / 200, (bl[0] - tl[0]) / 420, (bl[1] - tl[1]) / 420, tl[0], tl[1]);
  g.fillStyle = '#10131c'; rr(g, 4, 4, 192, 412, 18); g.fill();
  text(g, '📵', 100, 90, { size: 76 });
  text(g, 'WiFi mati', 100, 180, { size: 34, weight: 800, fill: '#ff6b7a' });
  const s = 178 + Math.min(2, Math.floor(Math.max(0, t - SC.zadi) / 0.7));
  text(g, `0${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 100, 260, { size: 66, fill: '#fff' });
  text(g, 'timer', 100, 320, { size: 26, weight: 700, fill: '#8b93a6' });
  g.restore();
}
function zadiScene(t) {
  const t0 = SC.zadi, three = wordAt('zadi', /tiga/i, 0.6), z = 1.04 + 0.07 * inOut(prog(t, t0, 2.4)) + 0.08 * spring(t, three, 14, 8);
  view(ROOM_DARK, z, 540, 900);
  light(120, 1500, 800, '255,150,60', 0.3);
  g.save(); g.translate(540, 700); g.scale(1 + (z - 1) * 0.7, 1 + (z - 1) * 0.7); g.translate(-540, -700);
  const a = act(t, ['zadi'], 41, 0.45);
  const f = put('zadi', { ...a, x: 575, y: 2090, h: 1570, turn: a.turn * 0.25, breathe: a.breathe * 0.6, rim: [1, 0.66, 0.3, 0.6], rimDir: [-1, 0.3], tint: [0.94, 0.88, 0.86] });
  timerScreen(f, P.zadi, t);
  g.restore();
  vignette(0.5); shade(1420, 0.6);
  title(t, three, 'BARU 3 MENIT.', 350, 158, '#ffe14d', '#14060a', -0.035, { stroke2: '#14060a', sw2: 42 });
  cap(t, 'zadi', 1640);
  flash(t, t0, 0.14, '0,0,0', 1);
}

// ───────── 3 · rewind ─────────
function rewind(t) {
  const u = prog(t, SC.rewind, SC.chill - SC.rewind);
  g.save(); zadiScene(SC.rewind - u * 1.9); g.restore();
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 16; i++) {
    const y = Math.floor(rnd(i + Math.floor(t * 30) * 17) * 1850), h = 14 + rnd(i + 3) * 60, dx = (rnd(i + Math.floor(t * 30)) - 0.5) * 150;
    g.drawImage(g.canvas, 0, y * K, W * K, h * K, dx * K, y * K, W * K, h * K);
  }
  g.restore();
  wash('#0a1430', 0.45);
  for (let y = 0; y < H; y += 9) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y, W, 3); }
  text(g, '⏪', 540, 760, { size: 230, scale: 1 + 0.08 * Math.sin(t * 30) });
  title(t, SC.rewind - 0.05, '3 MENIT SEBELUMNYA', 1050, 122, '#fff', '#14060a', -0.02);
}

// ───────── 4 · life was good ─────────
function chillPanel(t, i, x, y, name, faceH, icon, extra = {}) {
  const w = 500, h = 640, s = spring(t, SC.chill + i * 0.08 - 0.04, 14, 9); if (!s) return;
  g.save(); g.translate(x + w / 2, y + h / 2); g.scale(s, s); g.translate(-w / 2, -h / 2);
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const bg = ROOM_WARM, sw = bg.width * 0.55, sh = (sw * h) / w;
  g.drawImage(bg, bg.width * [0, 0.42, 0.2, 0.45][i], bg.height * [0.22, 0.02, 0.3, 0.26][i], sw, sh, 0, 0, w, h);
  const a = act(t, [], 17 + i * 13, 0.9);
  face(name, w / 2, h * 0.46, faceH, { ...a, mouth: 0, jaw: 0, turn: a.turn * 0.6, head: a.head + 0.05 * Math.sin(t * 3 + i), rim: [1, 0.8, 0.5, 0.45], ...extra });
  light(w / 2, h + 40, 420, '120,190,255', 0.4);
  text(g, icon, i % 2 ? 80 : w - 80, 96 + Math.sin(t * 4 + i) * 14, { size: 96, rot: Math.sin(t * 2 + i) * 0.14 });
  g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(0, 0, w, h);
  g.restore();
}
function chill(t) {
  const t0 = SC.chill;
  g.fillStyle = '#12131a'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); g.translate(540, 1000); const z = 1 + 0.035 * prog(t, t0, 1.7); g.scale(z, z); g.translate(-540, -1000);
  chillPanel(t, 0, 28, 250, 'daffa_shy', 330, '🎮');
  chillPanel(t, 1, 552, 250, 'deni', 300, '📺');
  chillPanel(t, 2, 28, 1110, 'maulana', 310, '🍿', { blink: true });
  chillPanel(t, 3, 552, 1110, 'zadi', 310, '🎵', { extra: 'grin' });
  g.restore();
  title(t, t0 + 0.05, '3 MENIT SEBELUMNYA', 960, 110, '#fff', '#14060a', -0.025);
  title(t, t0 + 0.45, 'santai, internet lancar 😌', 1056, 62, '#ffe14d', '#14060a', -0.025);
  flash(t, t0, 0.3, '255,240,210', 0.9);
}

// ───────── 5 · the light turns red ─────────
const LEDS = [390, 466, 540, 614, 690], LED_Y = 1011;
function led(x, color, a, r = 1) {
  if (a <= 0) return;
  light(x, LED_Y, 95 * r, color, 0.75 * a);
  g.fillStyle = `rgba(${color},${a})`; g.beginPath(); g.arc(x, LED_Y, 11, 0, 7); g.fill();
  g.fillStyle = `rgba(255,255,255,${0.85 * a})`; g.beginPath(); g.arc(x, LED_Y, 4.5, 0, 7); g.fill();
}
function router(t) {
  const t0 = SC.router, die = t0 + 0.4, z = lerp(1.02, 1.3, inOut(prog(t, t0, 0.8)));
  g.save(); shake(t, 20 * decay(t, die, 0.35));
  view(I.router, z, 540, 960);
  g.save(); cam(z, 540, 960);
  if (t < die) LEDS.forEach((x, i) => led(x, '70,255,150', t > die - 0.2 && (Math.floor(t * 34) + i) % 2 ? 0.15 : 1));
  else led(LEDS[0], '255,45,60', Math.floor((t - die) * 7) % 2 ? 0.45 : 1, 2);
  g.restore();
  g.restore();
  if (t >= die) {
    wash('#d81027', 0.2 + 0.12 * Math.sin((t - die) * 18), 'soft-light');
    title(t, die, 'PIIP…', 470, 200, '#ff4757', '#14060a', -0.06, { stroke2: '#fff', sw2: 48 });
    title(t, die + 0.12, 'INTERNET PUTUS', 1520, 130, '#fff', '#8a0a1e', -0.02);
  }
  vignette(0.6);
  flash(t, die, 0.16, '255,40,60', 0.75);
}

// ───────── 6 · four heads turn ─────────
function faces(t) {
  const t0 = SC.faces, names = ['daffa_point', 'deni', 'maulana', 'zadi'];
  g.fillStyle = '#0b0204'; g.fillRect(-80, -80, W + 160, H + 160);
  names.forEach((name, i) => {
    const at = t0 + i * 0.13, y = 250 + i * 390, h = 376, s = outCubic(prog(t, at, 0.16)), dir = i % 2 ? 1 : -1;
    if (t < at) return;
    g.save(); g.translate((1 - s) * dir * 1100, 0);
    g.beginPath(); g.rect(0, y, W, h); g.clip();
    const gr = g.createLinearGradient(0, y, W, y + h); gr.addColorStop(0, '#3c0812'); gr.addColorStop(0.5, '#a11226'); gr.addColorStop(1, '#3c0812'); g.fillStyle = gr; g.fillRect(0, y, W, h);
    speedLines(g, t, 540, y + h / 2, 'rgba(255,220,200,.28)', 46, 420, 1);
    const push = 1 + 0.07 * prog(t, at, 0.7);
    face(name, 540, y + h * 0.6, 400 * push, { mouth: 0, turn: (1 - s) * dir * -1.2, head: 0, breathe: 0.4, hairx: (1 - s) * dir * 20, blink: false, extra: name === 'maulana' ? 'wide' : null, rim: [0, 0, 0, 0], tint: [1.06, 0.88, 0.86] });
    g.restore();
    g.fillStyle = '#fff'; g.fillRect(0, y - 6, W, 6); g.fillRect(0, y + h, W, 6);
  });
  text(g, '!!!', 912, 640, { font: 'Bangers', weight: 400, size: 220, fill: '#ffe14d', stroke: '#8a0a1e', sw: 42, stroke2: '#14060a', sw2: 70, rot: 0.14, scale: slam(t, t0 + 0.5, 2) });
  flash(t, t0, 0.1);
}

// ───────── 7 · first aid ─────────
function monitor(t, t0) {
  const x = 90, y = 262, w = 900, h = 190;
  g.fillStyle = 'rgba(6,10,14,.88)'; rr(g, x, y, w, h, 34); g.fill();
  const dead = t > t0 + 1.25, col = dead ? '#ff4757' : '#46f08c';
  g.strokeStyle = col; g.lineWidth = 7; g.lineJoin = 'round'; g.shadowColor = col; g.shadowBlur = 18;
  g.beginPath();
  const head = ((t - t0) * 0.7) % 1;
  for (let i = 0; i <= 200; i++) {
    const u = i / 200, age = (head - u + 1) % 1, when = t - age / 0.7, q = ((when - t0) * 2.3) % 1;
    const spike = when >= t0 && when < t0 + 1.25 && q < 0.18 ? Math.sin((q / 0.18) * Math.PI * 3) * (1 - 0.6 * prog(when, t0, 1.25)) : 0;
    const px = x + 30 + u * 560, py = y + h / 2 + 12 - spike * 66;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.stroke(); g.shadowBlur = 0;
  text(g, 'ROUTER', x + 750, y + 56, { size: 36, weight: 800, fill: '#aeb8cc' });
  text(g, dead ? '0 Mbps' : `${Math.round(40 * (1 - prog(t, t0, 1.25)))} Mbps`, x + 750, y + 124, { size: 62, fill: col });
}
function cpr(t) {
  const t0 = SC.cpr, b = (t - t0) * 2.3, push = b % 1 < 0.5, hit = Math.exp(-(b % 1) * 9) * (push ? 1 : 0);
  g.save(); shake(t, 8 + 14 * hit);
  view(ROOM_DARK, 1.14 + 0.05 * prog(t, t0, 3.4), 540, 1000);
  wash('#ff1030', 0.34 + 0.22 * Math.sin(t * 8.5), 'soft-light');
  speedLines(g, t, 540, 1050, 'rgba(255,200,190,.16)', 60, 640, 1);
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(540, 1655, 430, 52, 0, 0, 7); g.fill();
  put(push ? 'cpr_b' : 'cpr_a', { x: 540, y: 1665 + (push ? 10 : 0), h: 1170, sy: push ? 0.975 : 1, sx: push ? 1.012 : 1, breathe: 0.6, head: Math.sin(t * 9) * 0.012, hairx: Math.sin(t * 14) * 3, blink: false, rim: [1, 0.35, 0.35, 0.45] });
  if (push) for (let i = 0; i < 8; i++) { const an = Math.PI * (0.1 + 0.8 * (i / 7)), r0 = 250 + (1 - hit) * 90; g.strokeStyle = `rgba(255,255,255,${hit})`; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(540 - Math.cos(an) * r0 * 1.3, 1590 + Math.sin(an) * r0 * 0.3); g.lineTo(540 - Math.cos(an) * (r0 + 90) * 1.3, 1590 + Math.sin(an) * (r0 + 90) * 0.3); g.stroke(); }
  g.restore();
  monitor(t, t0);
  cap(t, 'deni1', 1745);
  flash(t, t0, 0.16);
}

// ───────── 8 · have you tried turning it off and on ─────────
function plug(t) {
  const t0 = SC.plug, n = Math.floor((t - t0) * 4), into_ = n % 2 === 1, since = ((t - t0) * 4) % 1;
  g.save(); shake(t, 6 + 16 * Math.max(0, 1 - since * 4));
  view(ROOM_DARK, 1.3, 330, 1250);
  wash('#2745c8', 0.35, 'soft-light'); light(540, 900, 900, '90,120,255', 0.18);
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(520, 1665, 420, 46, 0, 0, 7); g.fill();
  const f = put(into_ ? 'plug_b' : 'plug_a', { x: 540, y: 1680, h: 1180, breathe: 0.5, head: Math.sin(t * 12) * 0.018, hairx: Math.sin(t * 17) * 4, blink: false, rim: [0.6, 0.75, 1, 0.4] });
  if (into_ && f) { const [sx, sy] = f(2540, 880); for (let i = 0; i < 9; i++) sparkle(g, sx + Math.cos(i * 2.4 + n) * (30 + since * 140), sy + Math.sin(i * 2.4 + n) * (30 + since * 140), 34 * (1 - since), i % 2 ? '#fff' : '#ffe14d'); }
  g.restore();
  text(g, into_ ? 'COLOK!' : 'CABUT!', 540, 420, { font: 'Bangers', weight: 400, size: 200, fill: into_ ? '#ffe14d' : '#fff', stroke: '#14060a', sw: 38, stroke2: into_ ? '#8a0a1e' : '#14060a', sw2: 52, rot: into_ ? 0.05 : -0.05, scale: 1 + 0.16 * Math.max(0, 1 - since * 4) });
  pill(540, 1760, `percobaan ke-${41 + n * 2} 😮‍💨`, { size: 44 });
  flash(t, t0, 0.14);
}

// ───────── 9 · power saving mode ─────────
function sleeper(t, lines, cy, faceH, amp) {
  const a = act(t, lines, 23, amp), br = Math.sin(t * 2.4);
  const f = face('maulana', 530, cy, faceH, { ...a, blink: true, turn: 0.15, nod: 0.5, head: 0.11 + 0.025 * br, breathe: 0.8 + 0.8 * br, rim: [0.55, 0.7, 1, 0.5], tint: [0.92, 0.93, 1.02] });
  if (f) { const [x, y] = f(1030, 905); snot(x, y, (a.mouth > 0.16 ? 24 : 38) + 30 * (0.5 + 0.5 * br)); }
}
function sleep(t) {
  const t0 = SC.sleep;
  view(ROOM_NIGHT, 1.3 + 0.05 * prog(t, t0, 1), 760, 1150);
  light(880, 400, 700, '120,160,255', 0.22);
  sleeper(t, [], 930, 500, 0.3);
  zzz(t, 700, 700);
  vignette(0.5);
  pill(540, 330, 'Maulana: mode hemat daya 🔋', { size: 46, s: pop(t, t0 + 0.05) });
  flash(t, t0, 0.14, '10,16,40', 1);
}

// ───────── 10 · forced to talk to each other ─────────
function awkward(t) {
  const t0 = SC.awkward, z = 1.02 + 0.05 * prog(t, t0, 1.3);
  view(ROOM_NIGHT, z, 540, 960);
  light(540, 1750, 900, '255,160,70', 0.22);
  g.save(); g.translate(540, 1100); g.scale(z, z); g.translate(-540, -1100);
  const who = [['maulana', 330, 1810, 1190, 0.2], ['zadi', 790, 1790, 1300, -0.8], ['daffa_shy', 215, 2170, 1040, 0.9], ['deni', 850, 2190, 1000, -0.9]];
  who.forEach(([n, x, y, h, turn], i) => {
    const a = act(t, [], 61 + i * 7, 0.35);
    put(n, { ...a, x, y, h, mouth: 0, jaw: 0, turn: turn * inOut(prog(t, t0 + 0.2 + i * 0.1, 0.4)), blink: n === 'maulana' || blinks(t * 1.4, i + 3), rim: [1, 0.7, 0.4, 0.3], tint: [0.9, 0.88, 0.95] });
  });
  g.restore();
  vignette(0.6); shade(1450, 0.8);
  title(t, t0 + 0.04, 'TERPAKSA NGOBROL 😐', 420, 112, '#fff', '#14060a', -0.03);
  for (let i = 0; i < 2; i++) { const at = t0 + 0.45 + i * 0.4, a = Math.min(prog(t, at, 0.1), 1 - prog(t, at + 0.55, 0.3)); text(g, 'krik…', 230 + i * 300, 590 + i * 90, { size: 58, weight: 700, italic: true, fill: '#dfe6f8', stroke: '#10142a', sw: 10, alpha: a, rot: i ? 0.08 : -0.08 }); }
  flash(t, t0, 0.14, '0,0,0', 1);
}

// ───────── 11 · Deni confesses ─────────
function mellow(t) {
  const t0 = SC.mellow, p = prog(t, t0, SC.apa - t0), noodle = wordAt('deni2', /indomie/i, 0.4), me = wordAt('deni2', /^gue/i, 0.82);
  view(ROOM_WARM, 1.28 + 0.08 * p, 720, 1100);
  wash('#ff8fbe', 0.42, 'soft-light'); wash('#2a0c28', 0.2);
  bokeh(t, 16, 0, W, 250, 1500, 90, 0.26, ['255,180,210', '255,220,170']);
  const a = act(t, ['deni2'], 29, 0.7);
  g.save(); g.translate(540, 760); g.scale(1 + 0.09 * inOut(p), 1 + 0.09 * inOut(p)); g.translate(-540, -760);
  const f = face('deni', 540, 850, 430, { ...a, turn: a.turn * 0.35, head: a.head + 0.05, nod: a.nod + 0.25, blink: blinks(t * 0.7, 2) || (t > t0 + 1.9 && t < t0 + 2.15), rim: [1, 0.75, 0.75, 0.6], tint: [1.04, 0.96, 0.96] });
  if (f) for (const s of [-1, 1]) { const [bx, by] = f(932 + s * 220, 930); light(bx, by, 78, '255,90,120', 0.42); if (t > me - 0.5) { const q = prog(t, me - 0.5, 1.1); const [ex, ey] = f(932 + s * 200, 870); tear(ex, ey + q * 160, 13, 1 - q * 0.6); } }
  g.restore();
  for (let i = 0; i < 12; i++) { const q = (t * 0.4 + rnd(i)) % 1; sparkle(g, 90 + rnd(i + 1) * 900, 1400 - q * 1100, 30 * Math.sin(q * Math.PI), '#fff0f6', 0.85); }
  text(g, '🍜', 860, 470, { size: 190, scale: slam(t, noodle, 2.2), rot: 0.12 + Math.sin(t * 3) * 0.06 });
  shade(1420, 0.65);
  cap(t, 'deni2', 1665);
  flash(t, t0, 0.25, '255,210,230', 0.8);
}

// ───────── 12 · APA?! ─────────
function apa(t) {
  const t0 = SC.apa, said = VO.d2;
  g.fillStyle = '#1b0306'; g.fillRect(-80, -80, W + 160, H + 160);
  g.save(); shake(t, 8 + 30 * decay(t, said, 0.5));
  sunburst(g, 540, 850, t * 0.8, '#4a0610', '#8f0e1f', 22);
  const a = act(t, ['d2'], 11, 1.2), hit = spring(t, said, 15, 8);
  face('daffa_point', 540, 880, 560 + 190 * hit, { ...a, blink: false, head: -0.03 * hit, turn: a.turn * 0.3, jaw: a.mouth * 1.6, rim: [0, 0, 0, 0], tint: [1.08, 0.92, 0.88] });
  speedLines(g, t, 540, 860, 'rgba(255,235,215,.45)', 80, 600, 1);
  g.restore();
  title(t, said, 'APA?!', 1620, 290, '#fff', '#8a0a1e', -0.05, { stroke2: '#ff4757', sw2: 66 });
  flash(t, t0, 0.1); flash(t, said, 0.14);
}

// ───────── 13 · the answer, from deep sleep ─────────
function maulTalk(t) {
  const t0 = SC.maul, p = prog(t, t0, SC.flow - t0), bill = wordAt('maul', /khot/i, 0.05), shop = wordAt('maul', /babeh/i, 0.72);
  view(ROOM_NIGHT, 1.22 + 0.08 * p, 760, 1150);
  light(880, 400, 700, '120,160,255', 0.2);
  sleeper(t, ['maul'], 1010, 470, 0.45);
  zzz(t, 760, 800, 2);
  if (t >= shop) { light(540, 420, 700, '255,217,120', 0.4 * prog(t, shop, 0.3)); logoDisc(880, 580, 210, t, shop); }
  const s = spring(t, bill, 13, 8);
  if (s) {
    g.save(); g.translate(540, 370); g.scale(s, s); g.rotate(-0.025);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 36; g.shadowOffsetY = 14; g.fillStyle = '#fff'; rr(g, -400, -105, 800, 210, 44); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = '#c4071f'; rr(g, -370, -75, 150, 150, 32); g.fill();
    text(g, '📞', -295, 6, { size: 86 });
    text(g, 'KHOT ARDI', -190, -30, { size: 62, fill: '#111218', align: 'left' });
    text(g, 'BELUM DIBAYAR ❗', -190, 45, { size: 44, fill: '#c4071f', align: 'left', maxW: 560 });
    g.restore();
  }
  shade(1420, 0.65);
  cap(t, 'maul', 1665);
  flash(t, t0, 0.14, '10,16,40', 1);
}

// ───────── 14 · how to pay ─────────
const CHAT = [
  { me: true, lines: ['Beh, WiFi gue mati 😭'] },
  { me: false, lines: ['Tenang! Khot Ardi bisa', 'dibayarin di sini ⚡'], typing: 0.3 },
  { me: false, lines: ['Kirim nomor', 'Khot Ardi-nya ya'], typing: 0.3 },
  { me: true, lines: ['Ini nomornya 📩'] },
  { me: false, lines: ['TF: BCA / Bank Jago'], typing: 0.3 },
  { me: true, transfer: true },
  { me: false, lines: ['Beres ✅ Khot Ardi', 'sudah dibayar'], typing: 0.3 },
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
  pill(540, 312, 'Bayar Khot Ardi? Gampang 👇', { size: 40, bg: 'rgba(214,26,52,.95)', s: pop(t, t0 + 0.1) });
  badge(t, '🏦 BCA / BANK JAGO', 318, 1722, wordAt('n1', /bca/i, 0.33), -0.03, 440, 52);
  badge(t, '💵 CASH KHUSUS ASYIR', 762, 1722, wordAt('n1', /cash/i, 0.78), 0.03, 470, 52);
  cap(t, 'n1', 1590);
  flash(t, t0, 0.18);
}

// ───────── 15 · the light turns green ─────────
function green(t) {
  const t0 = SC.green, z = lerp(1.14, 1.02, outCubic(prog(t, t0, 0.8)));
  view(I.router, z, 540, 960);
  g.save(); cam(z, 540, 960);
  const lit = (i) => prog(t, t0 + 0.08 + i * 0.09, 0.08);
  LEDS.forEach((x, i) => { if (lit(i) > 0) led(x, '70,255,150', lit(i), 1 + 1.2 * decay(t, t0 + 0.08 + i * 0.09, 0.25)); else if (i === 0) led(x, '255,45,60', 1); });
  g.restore();
  // heaven opens
  const k = prog(t, t0 + 0.3, 0.45);
  g.save(); g.globalCompositeOperation = 'screen'; g.translate(540, -260);
  for (let i = 0; i < 9; i++) { g.save(); g.rotate((i - 4) * 0.15 + Math.sin(t * 1.3 + i) * 0.02); const l = g.createLinearGradient(0, 0, 0, 1900); l.addColorStop(0, `rgba(255,240,190,${0.34 * k})`); l.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(-14, 0); g.lineTo(14, 0); g.lineTo(90 + (i % 3) * 40, 1900); g.lineTo(-90 - (i % 2) * 40, 1900); g.fill(); g.restore(); }
  g.restore();
  light(540, 950, 900, '190,255,210', 0.42 * k);
  for (let i = 0; i < 24; i++) { const q = (t * 0.7 + rnd(i)) % 1; sparkle(g, 80 + rnd(i + 1) * 920, 1500 - q * 1200, 32 * Math.sin(q * Math.PI) * k, '#fffbe0', 0.9); }
  title(t, t0 + 0.52, 'TING! ✨', 470, 190, '#7dffb0', '#06301c', -0.05, { stroke2: '#fff', sw2: 46 });
  flash(t, t0, 0.14, '0,0,0', 0.8);
  flash(t, SC.party - 0.16, 0.3, '255,252,230', 1);
}

// ───────── 16 · NYALAAA ─────────
function confetti(t, t0, n = 110) {
  const colors = ['#ffd93d', '#ff4757', '#35d07f', '#4aa8ff', '#fff'];
  for (let i = 0; i < n; i++) {
    const q = t - t0, x = rnd(i) * W + Math.sin(q * 3 + i) * 60, y = -200 - rnd(i + 1) * 700 + q * (900 + rnd(i + 2) * 800);
    if (y > H + 40) continue;
    g.save(); g.translate(x, y); g.rotate(q * (3 + rnd(i + 3) * 6) + i); g.scale(1, Math.abs(Math.sin(q * 7 + i)) * 0.8 + 0.2); g.fillStyle = colors[i % colors.length]; g.fillRect(-13, -20, 26, 40); g.restore();
  }
}
function party(t) {
  const t0 = SC.party, yell = wordAt('d3', /nyala/i, 0.1), hop = (ph) => Math.abs(Math.sin((t - t0) * 7 + ph)) * 80;
  g.save(); shake(t, 20 * decay(t, yell, 0.6));
  sunburst(g, 540, 900, t * 1.1, '#ffb703', '#ffd93d', 20);
  light(540, 900, 900, '255,255,220', 0.5);
  const zd = act(t, [], 71, 1), da = act(t, ['d3'], 73, 1.4), de = act(t, [], 79, 1.4);
  put('zadi', { ...zd, x: 545, y: 2000 - hop(1.9) * 0.35, h: 1220, extra: 'grin', mouth: 0, jaw: 0, rim: [1, 0.95, 0.7, 0.5] });
  put('deni', { ...de, x: 850, y: 2180 - hop(1.2), h: 1130, rot: Math.sin((t - t0) * 7) * 0.05, mouth: 0.8, jaw: 0.5, blink: false, rim: [1, 0.95, 0.7, 0.5] });
  put('daffa_shy', { ...da, x: 245, y: 2190 - hop(0), h: 1180, rot: -Math.sin((t - t0) * 7) * 0.05, mouth: Math.max(da.mouth, 0.6), jaw: da.mouth, blink: true, rim: [1, 0.95, 0.7, 0.5] });
  confetti(t, t0);
  g.restore();
  title(t, yell, 'NYALAAA!!', 440, 240, '#fff', '#8a0a1e', -0.05, { stroke2: '#14060a', sw2: 66 });
  // Maulana has noticed nothing
  const s = spring(t, t0 + 0.55, 13, 8);
  if (s) {
    g.save(); g.translate(880, 720); g.scale(s, s);
    g.save(); g.beginPath(); g.arc(0, 0, 135, 0, 7); g.clip(); g.fillStyle = '#1b2350'; g.fillRect(-140, -140, 280, 280);
    face('maulana', 0, 14, 170, { blink: true, head: 0.1 + 0.02 * Math.sin(t * 2.4), breathe: 0.8 + 0.8 * Math.sin(t * 2.4), mouth: 0, rim: [0, 0, 0, 0], tint: [0.85, 0.88, 1.05] });
    g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 135, 0, 7); g.stroke();
    text(g, 'Zzz', 108, -120, { font: 'Bangers', weight: 400, size: 76, fill: '#fff', stroke: '#10142a', sw: 14, rot: 0.15 });
    g.restore();
  }
  flash(t, t0, 0.35, '255,252,230', 1);
}

// ───────── 17 · Daffa remembers ─────────
function indomie(t) {
  const t0 = SC.indomie, den = wordAt('d4', /den/i, 0.05), pay = wordAt('d4', /ganti/i, 0.8), dark = prog(t, den, pay - den), snap = spring(t, pay, 16, 9);
  g.save(); shake(t, 26 * decay(t, pay, 0.45));
  view(ROOM_WARM, 1.3 + 0.1 * dark, 420, 1150);
  wash('#08040c', 0.2 + 0.55 * dark);
  speedLines(g, t, 540, 900, `rgba(255,70,90,${0.35 * dark})`, 56, 620, 1);
  light(540, 900, 800, '255,30,50', 0.3 * dark);
  const a = act(t, ['d4'], 11, 0.8), turn = 1 - inOut(prog(t, den - 0.15, 0.75));
  face('daffa_point', 540, 900, 430 + 150 * inOut(prog(t, den, pay - den)) + 190 * snap, { ...a, turn: -1.1 * turn + a.turn * 0.2 * (1 - turn), nod: a.nod + 0.9 * turn, head: -0.06 * turn, blink: t < den - 0.1 && blinks(t, 4), jaw: a.mouth, rim: [1, 0.25, 0.3, 0.55 * dark], tint: [1 + 0.06 * dark, 1 - 0.14 * dark, 1 - 0.14 * dark] });
  g.restore();
  pill(540, 330, 'semua balik main HP… 📱', { size: 42, s: pop(t, t0 + 0.05) * (1 - prog(t, den + 0.3, 0.25)) });
  vignette(0.5 + 0.3 * dark); shade(1380, 0.6);
  title(t, pay, 'GANTI. 🍜', 1475, 220, '#ffe14d', '#8a0a1e', -0.05, { stroke2: '#fff', sw2: 56 });
  cap(t, 'd4', 1700);
  flash(t, t0, 0.14, '0,0,0', 1); flash(t, pay, 0.14, '255,40,60', 0.8);
}
function den(t) {
  const t0 = SC.den, p = prog(t, t0, SC.cta - t0);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#080a1c'); bg.addColorStop(1, '#2a3160'); g.fillStyle = bg; g.fillRect(-80, -80, W + 160, H + 160);
  for (let i = 0; i < 38; i++) { g.strokeStyle = `rgba(130,150,220,${0.18 + rnd(i) * 0.22})`; g.lineWidth = 8 + rnd(i + 1) * 14; const x = i * 29 + rnd(i + 2) * 20; g.beginPath(); g.moveTo(x, -40); g.lineTo(x, 300 + rnd(i + 3) * 700 * outCubic(p)); g.stroke(); }
  const f = face('deni', 540 + Math.sin(t * 60) * 3, 940, 500 + 40 * p, { mouth: 0, blink: false, breathe: 0.2, grey: 0.55, rim: [0.5, 0.6, 1, 0.5], tint: [0.82, 0.86, 1.04] });
  if (f) { const [x, y] = f(1290, 560); tear(x, y + outCubic(p) * 150, 34); }
  text(g, '…', 830, 420, { size: 150, fill: '#e8edff', scale: pop(t, t0 + 0.08) });
  title(t, t0 + 0.22, '💀', 1560, 210, '#fff', '#14060a', 0.06);
  vignette(0.6);
  flash(t, t0, 0.1);
}

// ───────── 18 · call to action ─────────
function cta(t) {
  const A = SC.cta;
  brandBg(t);
  logoDisc(540, 250, 310, t, A + 0.1);
  text(g, 'BABEH CELL', 540, 520, { size: 132, fill: silver, shadow: 'rgba(0,0,0,.6)', scale: slam(t, A + 0.4, 1.8), maxW: 1000 });
  text(g, 'TF BCA / BANK JAGO  •  CASH KHUSUS ASYIR', 540, 624, { size: 40, fill: '#ffd93d', scale: pop(t, A + 0.6), maxW: 990 });
  text(g, '⚡ Fast Respon  •  Khot Ardi  •  Tajdid WiFi & IDHOFI', 540, 690, { size: 34, weight: 700, fill: '#c6cedd', alpha: prog(t, A + 0.75, 0.3), maxW: 990 });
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
  const up = spring(t, A + 1.5, 10, 7);
  if (up) {
    const a = act(t, [], 53, 0.9);
    put('daffa_shy', { ...a, x: 225, y: 2345 + (1 - Math.min(1, up)) * 700 + Math.sin(t * 2.4) * 8, h: 900, mouth: 0, jaw: 0, rim: [0.8, 0.87, 1, 0.45] });
  }
  const bub = spring(t, A + 1.9, 13, 8);
  if (bub) {
    g.save(); g.translate(730, 1645); g.scale(bub, bub); g.rotate(-0.022);
    g.fillStyle = '#fff'; rr(g, -285, -160, 570, 320, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 20); g.lineTo(-360, 80); g.lineTo(-240, 88); g.fill();
    text(g, 'KHOT ARDI MATI?', 0, -90, { font: 'Bangers', weight: 400, size: 74, fill: '#111218' });
    text(g, 'BABEH CELL AJA!', 0, 4, { font: 'Bangers', weight: 400, size: 82, fill: '#c4071f' });
    text(g, 'Tag temen serumah', 0, 76, { size: 34, weight: 800, fill: '#3a3f4c' });
    text(g, 'yang paling panik 👇', 0, 122, { size: 34, weight: 800, fill: '#3a3f4c' });
    g.restore();
  }
  for (let i = 0; i < 10; i++) { const p = (t * 0.8 + rnd(i)) % 1; sparkle(g, i % 2 ? 130 + rnd(i + 1) * 220 : 730 + rnd(i + 1) * 220, 110 + rnd(i + 2) * 300, 26 * Math.sin(p * Math.PI), '#eef2fa', 0.8); }
  flash(t, A, 0.3);
}

// ───────── timeline ─────────
const SCENES = [[SC.hook, hook], [SC.zadi, zadiScene], [SC.rewind, rewind], [SC.chill, chill], [SC.router, router], [SC.faces, faces], [SC.cpr, cpr], [SC.plug, plug], [SC.sleep, sleep], [SC.awkward, awkward], [SC.mellow, mellow], [SC.apa, apa], [SC.maul, maulTalk], [SC.flow, flow], [SC.green, green], [SC.party, party], [SC.indomie, indomie], [SC.den, den], [SC.cta, cta]];
// these cuts are whip pans: the old shot streaks out while the new one streaks in
const WHIPS = [SC.flow, SC.cta];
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
