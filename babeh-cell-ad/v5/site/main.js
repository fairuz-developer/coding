// Episode 4 — "Sidang Kuota". Every frame is a pure function of time.
import { W, H, clamp, lerp, prog, outCubic, inOut, outBack, rnd, loadImg, rr, text, silver, slam, pop, speedLines, sparkle, captions } from './lib.js';
import { initGL, loadPuppet, drawPuppet, deformer } from './puppet.js';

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
// stand-in timing for a line that has not been recorded yet, so the mouth still moves
if (!VOICE.d4) {
  const syl = [[0.05, 0.3], [0.36, 0.6], [1.0, 1.25], [1.3, 1.5], [1.6, 1.75], [1.8, 1.95], [2.05, 2.25], [2.3, 2.6]];
  const env = Array.from({ length: 270 }, (_, i) => Math.round(Math.max(0, ...syl.map(([a, b]) => (i / 100 > a && i / 100 < b ? Math.sin((Math.PI * (i / 100 - a)) / (b - a)) : 0))) * 90));
  VOICE.d4 = { dur: 2.7, env, words: [['Itu…', 0.05, 0.6], ['demi', 1.0, 1.5], ['masa', 1.6, 1.95], ['depan.', 2.05, 2.6]] };
}
const VO = TM.vo, SC = TM.scene;
export const DURATION = TM.duration;

initGL(1080 * K, 1920 * K);
const I = {};
for (const n of ['logo', 'qr_group', 'bapak_touched']) I[n] = await loadImg(`./img/${n}.png`);
I.room = await loadImg('./img/room.jpg');
const P = {};
for (const n of ['daffa_point', 'daffa_shy', 'deni', 'maulana', 'zadi']) P[n] = await loadPuppet(n);
await Promise.all(['300 40px Montserrat', '700 40px Montserrat', '800 40px Montserrat', '900 40px Montserrat', '400 40px Bangers'].map((f) => document.fonts.load(f)));

function graded(img, filter) {
  const c = document.createElement('canvas'); c.width = 1080 * K; c.height = 1920 * K;
  const x = c.getContext('2d'); x.filter = filter.replace(/([\d.]+)px/g, (_, n) => `${n * K}px`); x.imageSmoothingQuality = 'high';
  x.drawImage(img, -30 * K, -54 * K, 1140 * K, 2028 * K); return c;
}
const ROOM = graded(I.room, 'blur(2px) brightness(1.02) saturate(1.08)');
const ROOM_DARK = graded(I.room, 'blur(5px) brightness(0.34) saturate(0.8)');
const ROOM_FAR = graded(I.room, 'blur(20px) brightness(0.3) grayscale(0.85)');
const ROOM_NIGHT = graded(I.room, 'blur(4px) brightness(0.62) saturate(0.75) hue-rotate(-12deg)');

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
  const headAt = (x) => noise(x * 0.9, seed) * 0.016 * amp + wordKicks(lines, x) * 0.04 * amp;
  const e = energy(lines, t), mouth = mouthOf(lines, t), head = headAt(t), lag = head - headAt(t - 0.1);
  return {
    mouth, jaw: mouth, blink: blinks(t, seed),
    head, turn: noise(t * 0.62, seed + 2) * 0.5 + wordKicks(lines, t) * 0.35,
    nod: -e * 0.55 * amp + noise(t * 1.05, seed + 4) * 0.22,
    breathe: 0.55 + 0.55 * Math.sin(t * 2.3 + seed) + e * 0.7,
    sway: noise(t * 0.5, seed + 6) * 0.0035,
    hairx: -lag * 190, hairy: e * 2.5,
    hy: -e * 4 * amp,
  };
}
const put = (name, pose) => drawPuppet(g, P[name], pose);

// ───────── shared drawing ─────────
function backdrop(img, z = 1, fx = 540, fy = 960) {
  g.save(); g.translate(fx, fy); g.scale(z, z); g.translate(-fx, -fy); g.drawImage(img, 0, 0, W, H); g.restore();
}
function camera(z, fx = 540, fy = 960) { g.translate(fx, fy); g.scale(z, z); g.translate(-fx, -fy); }
function shake(t, amount) { if (amount > 0.3) g.translate((Math.sin(t * 87) + Math.sin(t * 53 + 1)) * amount * 0.35, (Math.sin(t * 71 + 2) + Math.sin(t * 97)) * amount * 0.35); }
const decay = (t, t0, d = 0.4) => (t < t0 ? 0 : 1 - prog(t, t0, d));
const flash = (t, t0, d = 0.22, color = '255,255,255') => { const k = 1 - prog(t, t0, d); if (t >= t0 && k > 0) { g.fillStyle = `rgba(${color},${k * k * 0.7})`; g.fillRect(0, 0, W, H); } };
function dust(t, n = 36, color = '255,215,160', a = 0.4) {
  for (let i = 0; i < n; i++) {
    const x = ((rnd(i) * 1200 + t * (12 + rnd(i + 3) * 26)) % 1200) - 60, y = ((((rnd(i + 9) * 2000 - t * (14 + rnd(i + 5) * 30)) % 2000) + 2000) % 2000) - 40;
    g.fillStyle = `rgba(${color},${a * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i)))})`;
    g.beginPath(); g.arc(x, y, 1.5 + rnd(i + 2) * 3.5, 0, 7); g.fill();
  }
}
function shade(y0 = 1350, a = 0.7) {
  const b = g.createLinearGradient(0, y0, 0, H); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = b; g.fillRect(-60, y0, W + 120, H - y0 + 60);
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
// captions built from the recorded word timings; groups are [first, end) word indices
function cap(t, name, groups, y) {
  const v = VOICE[name];
  captions(g, t, groups.map(([a, b], i) => ({
    from: VO[name] + v.words[a][1] - 0.05,
    to: i + 1 < groups.length ? VO[name] + v.words[groups[i + 1][0]][1] - 0.05 : VO[name] + v.words[b - 1][2] + 0.3,
    words: v.words.slice(a, b).map((w) => [w[0], VO[name] + w[1]]),
  })), y);
}
function sweat(t, x, y, n = 3, seed = 3, spread = 170) {
  for (let i = 0; i < n; i++) {
    const p = (t * 1.1 + rnd(seed + i)) % 1, a = Math.sin(p * Math.PI);
    g.save(); g.globalAlpha = a; g.translate(x + (i % 2 ? 1 : -1) * (spread + rnd(seed + i + 4) * 50 + 60 * p), y + p * 170);
    g.fillStyle = '#bfe8ff'; g.strokeStyle = '#2b6c93'; g.lineWidth = 3;
    const s = 16 + rnd(seed + i) * 12; g.beginPath(); g.moveTo(0, -s * 1.8); g.quadraticCurveTo(s, -s * 0.2, s * 0.8, s * 0.3); g.arc(0, s * 0.3, s * 0.8, 0, Math.PI); g.quadraticCurveTo(-s, -s * 0.2, 0, -s * 1.8); g.fill(); g.stroke(); g.restore();
  }
}

// ───────── header & footer ─────────
function header(t) {
  const big = t >= SC.logo && t < SC.chat;
  if (t >= SC.cta || big) return;
  const sc = g.createLinearGradient(0, 0, 0, 260); sc.addColorStop(0, 'rgba(0,0,0,.42)'); sc.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sc; g.fillRect(0, 0, W, 260);
  const y = 140, r = 76;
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

// ───────── 1 · HOOK: the judge ─────────
function lamp(t, x, y) {
  const a = Math.sin(t * 2.8) * 0.13 * Math.exp(-t * 0.25);
  g.save(); g.translate(x, y - 300); g.rotate(a);
  g.strokeStyle = '#0b0b0e'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -300); g.lineTo(0, 300); g.stroke();
  g.globalCompositeOperation = 'screen';
  const cone = g.createLinearGradient(0, 330, 0, 1500); cone.addColorStop(0, 'rgba(255,214,140,.5)'); cone.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = cone; g.beginPath(); g.moveTo(-90, 340); g.lineTo(90, 340); g.lineTo(720, 1620); g.lineTo(-520, 1620); g.fill();
  g.globalCompositeOperation = 'source-over';
  const m = g.createLinearGradient(-100, 0, 100, 0); m.addColorStop(0, '#15171c'); m.addColorStop(0.45, '#565d6b'); m.addColorStop(1, '#101217');
  g.fillStyle = m; g.beginPath(); g.moveTo(-34, 250); g.lineTo(34, 250); g.quadraticCurveTo(100, 268, 108, 340); g.lineTo(-108, 340); g.quadraticCurveTo(-100, 268, -34, 250); g.fill();
  g.fillStyle = '#fff3cf'; g.shadowColor = '#ffd27a'; g.shadowBlur = 60; g.beginPath(); g.ellipse(0, 344, 66, 20, 0, 0, 7); g.fill();
  g.restore();
}
function table(t) {
  const top = 1712;
  g.save();
  const w = g.createLinearGradient(0, top, 0, H); w.addColorStop(0, '#8a5530'); w.addColorStop(0.16, '#6b3d21'); w.addColorStop(0.18, '#3c2011'); w.addColorStop(1, '#1d0f08');
  g.fillStyle = w; g.fillRect(-60, top, W + 120, H - top + 60);
  g.strokeStyle = 'rgba(255,210,150,.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-60, top); g.lineTo(W + 60, top); g.stroke();
  g.strokeStyle = 'rgba(30,12,4,.35)'; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(-60, top + 20 + i * 24); g.bezierCurveTo(300, top + 6 + i * 27, 700, top + 40 + i * 21, W + 60, top + 14 + i * 25); g.stroke(); }
  // two glasses of tea jump when the table is hit
  for (const [x, d] of [[105, 0], [975, 0.05]]) {
    const j = t > d && t < d + 0.5 ? Math.sin(((t - d) / 0.5) * Math.PI) * 90 : 0;
    g.save(); g.translate(x, top - j); g.rotate(j * 0.003 * (x > 540 ? 1 : -1));
    const cup = () => { g.beginPath(); g.moveTo(-44, -116); g.lineTo(44, -116); g.lineTo(30, -6); g.quadraticCurveTo(0, 8, -30, -6); g.closePath(); };
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 4 + j, 52, 12, 0, 0, 7); g.fill();
    cup(); g.fillStyle = 'rgba(215,235,255,.2)'; g.fill();
    g.fillStyle = '#a23f12'; g.beginPath(); g.moveTo(-37, -86); g.lineTo(37, -86); g.lineTo(27, -10); g.quadraticCurveTo(0, 2, -27, -10); g.closePath(); g.fill();
    g.fillStyle = '#d5732a'; g.beginPath(); g.ellipse(0, -86, 37, 8, 0, 0, 7); g.fill();
    cup(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3.5; g.stroke();
    g.beginPath(); g.ellipse(0, -116, 44, 9, 0, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-28, -100); g.lineTo(-19, -24); g.stroke(); g.restore();
  }
  g.restore();
}
function hook(t) {
  g.save();
  shake(t, 40 * decay(t, 0, 0.45) + 22 * decay(t, VO.d1 + 1.72, 0.3) + 26 * decay(t, VO.d1 + 2.48, 0.35));
  camera(1.03 + 0.06 * inOut(prog(t, 0, 3.15)), 540, 1050);
  backdrop(ROOM_DARK, 1.06);
  lamp(t, 215, 420);
  speedLines(g, t, 540, 1020, 'rgba(255,190,110,.28)', 60, 640, decay(t, 0, 0.8) + decay(t, VO.d1 + 2.48, 0.5));
  const a = act(t, ['d1'], 11, 1.25);
  const land = spring(t, 0, 13, 6.5);
  put('daffa_point', {
    ...a, x: 545, y: 2015 + 30 * kick(t, 0, 20, 8), h: 1500 * (1.17 - 0.17 * land) * (1 + 0.035 * Math.max(0, kick(t, VO.d1 + 2.48, 9, 4))),
    jab: 0.16 * kick(t, 0.02, 17, 7) + 0.2 * kick(t, VO.d1 + 0.88, 15, 7) + 0.26 * kick(t, VO.d1 + 2.48, 15, 6),
    head: a.head - 0.05 * spring(t, VO.d1 + 2.45) + 0.02,
    blink: false, rim: [1, 0.7, 0.35, 0.4], rimDir: [-1, -0.8], tint: [1.02, 0.96, 0.9],
  });
  table(t);
  dust(t, 30);
  g.restore();
  // table slam
  if (t > 0.04 && t < 0.9) {
    for (let i = 0; i < 26; i++) { const p = prog(t, 0, 0.7), a2 = rnd(i) * Math.PI, r = (200 + rnd(i + 5) * 520) * outCubic(p); g.fillStyle = `rgba(230,200,160,${0.7 * (1 - p)})`; g.beginPath(); g.arc(540 + Math.cos(a2) * r * 1.4, 1712 - Math.sin(a2) * r * 0.55, 5 + rnd(i + 2) * 13, 0, 7); g.fill(); }
    text(g, 'BRAK!', 865, 1580, { font: 'Bangers', weight: 400, size: 150, fill: '#ffe14d', stroke: '#14060a', sw: 30, rot: 0.18, scale: slam(t, 0.01, 1.8), alpha: 1 - prog(t, 0.65, 0.25) });
  }
  pill(540, 272, '📶 WiFi: KUOTA HABIS', { size: 34, bg: 'rgba(214,26,52,.95)' });
  if (t < VO.d1 + 2.45) title(t, -1, 'NGAKU!', 420, 210, '#fff', '#8a0a1e', -0.05, { stroke2: '#fff', sw2: 56, scale: 1 + 0.22 * Math.max(0, kick(t, 0.1, 14, 7)) });
  else title(t, VO.d1 + 2.46, 'LO, YA?!', 420, 220, '#ffe14d', '#8a0a1e', 0.05, { stroke2: '#fff', sw2: 58 });
  if (t >= VO.d1 + 0.86) title(t, VO.d1 + 0.86, 'SIAPA YANG NGABISIN', 1560, 112, '#fff', '#14060a', -0.03);
  if (t >= VO.d1 + 1.7) title(t, VO.d1 + 1.7, 'KUOTA?!', 1712, 200, '#ff4757', '#14060a', -0.03, { stroke2: '#fff', sw2: 52 });
}

// ───────── mugshot wall for the suspects ─────────
function wall(t, c1 = '#39404e', c2 = '#12141b') {
  const bg = g.createRadialGradient(540, 820, 80, 540, 960, 1250); bg.addColorStop(0, c1); bg.addColorStop(1, c2);
  g.fillStyle = bg; g.fillRect(-80, -80, W + 160, H + 160);
  g.strokeStyle = 'rgba(225,232,248,.2)'; g.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    const y = 560 + i * 135;
    g.beginPath(); g.moveTo(40, y); g.lineTo(W - 40, y); g.stroke();
    text(g, `${190 - i * 10}`, 90, y - 30, { size: 36, weight: 800, fill: 'rgba(225,232,248,.42)' });
  }
  dust(t, 26, '215,225,245', 0.3);
}
function suspect(t, t0, num, name) {
  const s = slam(t, t0 + 0.06, 2.6);
  if (!s) return;
  g.save(); g.translate(540, 342); g.rotate(-0.035); g.scale(s, s);
  g.fillStyle = '#e8283f'; rr(g, -330, -66, 660, 132, 26); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke();
  text(g, `TERSANGKA #${num}`, 0, 8, { font: 'Bangers', weight: 400, size: 100, maxW: 600 });
  g.restore();
  pill(540, 478, name, { size: 56, bg: 'rgba(255,255,255,.96)', fill: '#14161c', s: pop(t, t0 + 0.28) });
}

// ───────── 2 · suspect one: Deni ─────────
function deni(t) {
  const t0 = SC.deni;
  g.save(); camera(1 + 0.07 * inOut(prog(t, t0, 2.85)), 540, 950);
  wall(t);
  const a = act(t, ['deni'], 23, 1.1), sp = spring(t, t0, 11, 6.5), talk = energy(['deni'], t);
  put('deni', {
    ...a, x: 540 + (1 - sp) * 330, y: 2040, h: 1390, rot: (1 - sp) * 0.1,
    sx: 1 + 0.05 * kick(t, t0, 16, 7), sy: 1 - 0.05 * kick(t, t0, 16, 7),
    head: a.head + Math.sin((t - t0) * 9) * 0.035 * talk, turn: a.turn + Math.sin((t - t0) * 9 + 0.6) * 0.9 * talk,
    shake: [Math.sin(t * 38) * 4.5 * clamp(talk * 2), Math.cos(t * 31) * 2.5 * clamp(talk * 2)],
    breathe: a.breathe * 1.3,
  });
  g.restore();
  sweat(t, 540, 850, 5, 5, 190);
  shade(1420, 0.6);
  suspect(t, t0, 1, 'DENI');
  cap(t, 'deni', [[0, 2], [2, 5], [5, 7]], 1660);
}

// ───────── evidence cards ─────────
function card(t, t0, label, draw) {
  const k = spring(t, t0 + 0.04, 13, 7);
  if (!k) return;
  g.save(); g.translate(540, 660 - (1 - k) * 760); g.rotate(-0.028 + (1 - k) * 0.2 + Math.sin(t * 1.6) * 0.006);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 44; g.shadowOffsetY = 20; g.fillStyle = '#f4f1e8'; rr(g, -430, -390, 860, 750, 40); g.fill(); g.shadowColor = 'transparent';
  g.fillStyle = '#14161c'; rr(g, -430, -390, 860, 124, [40, 40, 0, 0]); g.fill();
  text(g, label, 0, -324, { font: 'Bangers', weight: 400, size: 84, fill: '#ffd93d' });
  draw();
  g.restore();
}
function stamp(t, t0, label, x, y, size = 112, rot = -0.16) {
  const s = slam(t, t0, 3);
  if (!s) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.font = `400 ${size}px Bangers`; const w = g.measureText(label).width + 70;
  g.fillStyle = 'rgba(255,255,255,.92)'; rr(g, -w / 2, -size * 0.68, w, size * 1.36, 22); g.fill();
  g.strokeStyle = '#d3132b'; g.lineWidth = 12; g.stroke();
  text(g, label, 0, 8, { font: 'Bangers', weight: 400, size, fill: '#d3132b' });
  g.restore();
}
function duo(t, t0, judge, other, otherPose) {
  const sp = spring(t, t0, 10, 6);
  const o = act(t, [], other === 'deni' ? 23 : 37, 1);
  put(other, { ...o, ...otherPose, x: 265 - (1 - sp) * 500, y: 2040, h: 930, shake: [Math.sin(t * 29) * 2.5, 0], rim: [0.6, 0.75, 1, 0.3] });
  const j = act(t, [judge], 11, 1.3);
  put('daffa_point', {
    ...j, x: 800 + (1 - sp) * 500, y: 2085, h: 1000 * (1 + 0.04 * energy([judge], t)), flip: 1,
    jab: 0.2 * kick(t, VO[judge] + 0.08, 15, 6), head: j.head - 0.04, rim: [1, 0.5, 0.35, 0.45],
  });
}
function ev1(t) {
  const t0 = SC.ev1;
  g.save(); shake(t, 24 * decay(t, VO.d2 + 1.12, 0.35));
  wall(t, '#5a2430', '#170910');
  card(t, t0, 'BARANG BUKTI #1', () => {
    text(g, '🎬  Drakor: Cinta di Balik Router', 0, -212, { size: 40, weight: 800, fill: '#14161c', maxW: 780 });
    for (let i = 0; i < 12; i++) {
      const x = -360 + (i % 4) * 184, y = -160 + Math.floor(i / 4) * 130, on = clamp((t - t0 - 0.2 - i * 0.055) * 10);
      g.fillStyle = '#252a36'; rr(g, x, y, 168, 112, 16); g.fill();
      text(g, `EP ${i + 1}`, x + 84, y + 46, { size: 34, weight: 900, fill: '#fff' });
      g.fillStyle = '#e8283f'; g.fillRect(x + 16, y + 82, 136 * on, 10);
    }
    text(g, 'Ditonton: tadi malam, semuanya', 0, 290, { size: 36, weight: 700, fill: '#4b5160' });
  });
  duo(t, t0, 'd2', 'deni', { blink: false });
  g.restore();
  sweat(t, 265, 1180, 3, 9, 130);
  stamp(t, VO.d2 + 1.12, '12 EPISODE!', 570, 700, 128);
  shade(1500, 0.5);
  cap(t, 'd2', [[0, 1], [1, 4]], 1660);
}

// ───────── 4 · suspect two: Maulana ─────────
function maul(t) {
  const t0 = SC.maul, w = VOICE.maul.words, shout = VO.maul + w[w.length - 1][1];
  g.save(); shake(t, 26 * decay(t, shout, 0.4));
  camera(1 + 0.05 * inOut(prog(t, t0, 3.5)) + 0.1 * spring(t, shout, 14, 8), 540, 1000);
  wall(t, '#33434a', '#0e151a');
  const a = act(t, ['maul'], 37, 0.9), sp = spring(t, t0, 8, 5), wake = spring(t, shout, 15, 7);
  const sleepy = 1 - wake;
  put('maulana', {
    ...a, x: 540 - (1 - sp) * 300, y: 2050 - 40 * Math.max(0, kick(t, shout, 12, 6)), h: 1360, rot: -(1 - sp) * 0.08,
    head: a.head + sleepy * (0.06 + 0.035 * Math.sin((t - t0) * 1.7)), hy: a.hy + sleepy * 8 * (0.6 + 0.4 * Math.sin((t - t0) * 1.7)),
    breathe: a.breathe * (1 + sleepy), blink: t < VO.maul + 0.1 || (sleepy > 0.5 && blinks(t * 1.8, 5)),
    extra: t >= shout - 0.03 ? 'wide' : null,
    sy: 1 + 0.06 * kick(t, shout, 16, 7), sx: 1 - 0.04 * kick(t, shout, 16, 7),
  });
  g.restore();
  if (t < shout) for (let i = 0; i < 3; i++) { const p = ((t - t0) * 0.75 + i / 3) % 1; text(g, 'z', 760 + p * 130 + Math.sin(p * 9) * 18, 880 - p * 240, { font: 'Bangers', weight: 400, size: 60 + p * 80, fill: '#dbe7ff', stroke: '#14161c', sw: 12, alpha: Math.sin(p * Math.PI) }); }
  else sweat(t, 540, 880, 4, 15, 220);
  shade(1420, 0.6);
  suspect(t, t0, 2, 'MAULANA');
  cap(t, 'maul', [[0, 3], [3, 5], [5, 6]], 1690);
}
function ev2(t) {
  const t0 = SC.ev2, last = VOICE.d3.words[VOICE.d3.words.length - 1];
  g.save(); shake(t, 24 * decay(t, VO.d3 + last[1], 0.35));
  wall(t, '#5a2430', '#170910');
  card(t, t0, 'BARANG BUKTI #2', () => {
    text(g, '🎮', 0, -150, { size: 150 });
    text(g, 'Update game otomatis', 0, -22, { size: 48, fill: '#14161c' });
    const p = inOut(prog(t, t0 + 0.2, 1.3));
    g.fillStyle = '#d9d4c6'; rr(g, -350, 42, 700, 56, 28); g.fill();
    g.fillStyle = '#e8283f'; rr(g, -350, 42, Math.max(56, 700 * p), 56, 28); g.fill();
    text(g, `${Math.round(p * 100)}%`, 0, 72, { size: 36, fill: '#fff', stroke: '#14161c', sw: 8 });
    text(g, `${(p * 38).toFixed(1).replace('.', ',')} GB`, 0, 190, { size: 104, fill: '#14161c' });
    text(g, 'Jalan dari tengah malam sampai subuh', 0, 292, { size: 34, weight: 700, fill: '#4b5160' });
  });
  duo(t, t0, 'd3', 'maulana', { blink: false, extra: 'wide' });
  g.restore();
  sweat(t, 265, 1180, 3, 21, 140);
  stamp(t, VO.d3 + last[1], 'SEMALAMAN!', 570, 505, 118, -0.1);
  shade(1500, 0.5);
  cap(t, 'd3', [[0, 1], [1, 3], [3, 5]], 1660);
}

// ───────── 6 · Zadi, who has said nothing until now ─────────
function phoneScreen(f, p, t) {
  const [tl, tr, bl] = p.screen.map(([x, y]) => f(x, y));
  g.save();
  g.transform((tr[0] - tl[0]) / 200, (tr[1] - tl[1]) / 200, (bl[0] - tl[0]) / 420, (bl[1] - tl[1]) / 420, tl[0], tl[1]);
  g.fillStyle = '#0d1017'; rr(g, 4, 4, 192, 412, 18); g.fill();
  text(g, 'Riwayat', 100, 48, { size: 28, weight: 800, fill: '#aeb6c6' });
  g.drawImage(I.bapak_touched, I.bapak_touched.width * 0.19, 0, I.bapak_touched.width * 0.62, I.bapak_touched.width * 0.62, 45, 82, 110, 110);
  text(g, 'Calon', 100, 228, { size: 38, fill: '#fff' });
  text(g, 'Mertua ❤️', 100, 272, { size: 34, fill: '#fff' });
  text(g, '6 jam', 100, 340, { size: 52, fill: '#ffd93d', scale: 1 + 0.06 * Math.sin(t * 8) });
  g.restore();
}
function zadi(t) {
  const t0 = SC.zadi, reveal = VO.zadi + VOICE.zadi.words[2][1];
  g.save();
  camera(1 + 0.09 * inOut(prog(t, t0, 4.1)) + 0.05 * spring(t, VO.zadi + VOICE.zadi.words[5][1], 12, 7), 540, 900);
  backdrop(ROOM_NIGHT, 1.08);
  const a = act(t, ['zadi'], 41, 0.5), sp = inOut(prog(t, t0 + 0.05, 0.75));
  const f = put('zadi', {
    ...a, x: 540 + (1 - sp) * 720, y: 2050 + Math.abs(Math.sin(sp * Math.PI * 3)) * -14 * (1 - sp), h: 1520,
    turn: a.turn * 0.4 - 0.25 * (1 - sp), jab: 0.1 * spring(t, reveal, 9, 6), breathe: a.breathe * 0.7,
    rim: [0.55, 0.7, 1, 0.55], rimDir: [1, -0.5], tint: [0.94, 0.95, 1.04],
  });
  phoneScreen(f, P.zadi, t);
  dust(t, 20, '190,210,255', 0.3);
  g.restore();
  // the call log, blown up so everyone can read it
  const k = spring(t, reveal, 12, 7);
  if (k) {
    g.save(); g.translate(lerp(250, 540, clamp(k)), lerp(960, 1420, clamp(k))); g.scale(k, k); g.rotate(-0.025 + (1 - clamp(k)) * -0.4);
    g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 46; g.shadowOffsetY = 20;
    g.fillStyle = 'rgba(16,19,28,.97)'; rr(g, -450, -165, 900, 330, 56); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(225,232,248,.7)'; g.lineWidth = 5; g.stroke();
    g.save(); g.beginPath(); g.arc(-300, 0, 112, 0, 7); g.clip(); g.drawImage(I.bapak_touched, I.bapak_touched.width * 0.19, 0, I.bapak_touched.width * 0.62, I.bapak_touched.width * 0.62, -412, -112, 224, 224); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(-300, 0, 112, 0, 7); g.stroke();
    text(g, '📹 Video call • tadi malam', -150, -96, { size: 34, weight: 800, fill: '#aeb8cc', align: 'left' });
    text(g, 'Calon Mertua ❤️', -150, -18, { size: 62, fill: '#fff', align: 'left', maxW: 580 });
    text(g, 'Durasi: 6 jam 02 menit', -150, 72, { size: 46, fill: '#ffd93d', align: 'left', maxW: 580 });
    g.restore();
  }
  shade(1620, 0.55);
  cap(t, 'zadi', [[0, 1], [1, 5], [5, 7]], 1700);
  flash(t, t0, 0.18);
}

// ───────── 7 · the culprit ─────────
function hearts(t, n = 16) {
  for (let i = 0; i < n; i++) {
    const p = (t * (0.1 + rnd(i) * 0.12) + rnd(i + 3)) % 1, x = 60 + rnd(i + 1) * 960 + Math.sin(t * 2 + i) * 30, y = 1900 - p * 1800, s = 14 + rnd(i + 2) * 30;
    g.save(); g.translate(x, y); g.globalAlpha = 0.75 * Math.sin(p * Math.PI); g.fillStyle = i % 3 ? '#ff7fa6' : '#ffd1de';
    g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 1.7, -s * 0.1, -s * 0.8, -s * 1.3, 0, -s * 0.4); g.bezierCurveTo(s * 0.8, -s * 1.3, s * 1.7, -s * 0.1, 0, s); g.fill(); g.restore();
  }
}
function gavel(t, t0, x, y) {
  if (t < t0 - 0.35) return;
  const hit = (a) => (t < a - 0.16 ? -1.0 : t < a ? lerp(-1.0, 0, prog(t, a - 0.16, 0.16) ** 2) : -0.35 * Math.abs(kick(t, a, 11, 7)));
  const ang = t < t0 + 0.2 ? hit(t0) : hit(t0 + 0.5);
  g.fillStyle = '#5a3218'; rr(g, x - 190, y + 112, 210, 52, 18); g.fill();
  g.fillStyle = '#b97a45'; g.fillRect(x - 176, y + 112, 182, 12);
  for (const a0 of [t0, t0 + 0.5]) { const p = prog(t, a0, 0.28); if (t >= a0 && p < 1) { g.strokeStyle = `rgba(255,255,255,${1 - p})`; g.lineWidth = 10 * (1 - p) + 2; for (let i = 0; i < 9; i++) { const an = Math.PI + (i / 8) * Math.PI; g.beginPath(); g.moveTo(x - 80 + Math.cos(an) * (130 + p * 120), y + 110 + Math.sin(an) * (90 + p * 90)); g.lineTo(x - 80 + Math.cos(an) * (170 + p * 170), y + 110 + Math.sin(an) * (120 + p * 130)); g.stroke(); } } }
  g.save(); g.translate(x + 180, y + 16); g.rotate(ang);
  g.fillStyle = '#7a4a26'; rr(g, -250, -18, 270, 36, 16); g.fill();
  const w = g.createLinearGradient(-310, 0, -200, 0); w.addColorStop(0, '#5a3218'); w.addColorStop(0.5, '#b97a45'); w.addColorStop(1, '#5a3218');
  g.fillStyle = w; rr(g, -300, -100, 96, 200, 26); g.fill();
  g.fillStyle = '#e8c27a'; g.fillRect(-300, -56, 96, 16); g.fillRect(-300, 40, 96, 16);
  g.restore();
}
function shy(t) {
  const t0 = SC.shy, T = TM.stamp;
  g.save(); shake(t, 34 * decay(t, T, 0.4) + 22 * decay(t, T + 0.5, 0.3));
  camera(1 + 0.08 * inOut(prog(t, t0, 2.6)) - 0.05 * spring(t, T, 12, 8), 540, 900);
  const bg = g.createRadialGradient(540, 800, 60, 540, 960, 1300); bg.addColorStop(0, '#ffd6c2'); bg.addColorStop(0.45, '#c9607f'); bg.addColorStop(1, '#2a1033');
  g.fillStyle = bg; g.fillRect(-80, -80, W + 160, H + 160);
  hearts(t);
  const a = act(t, ['d4'], 53, 0.9), sp = spring(t, t0, 10, 6), done = t >= VO.d4 + 2.55;
  put('daffa_shy', {
    ...a, x: 540, y: 2050 + (1 - sp) * 260, h: 1500, head: a.head + 0.035 * Math.sin((t - t0) * 2.2) + 0.03 * spring(t, VO.d4 + 1.0),
    turn: a.turn - 0.5 * spring(t, VO.d4 + 1.0, 8, 6), blink: done || blinks(t, 9),
    scratch: Math.sin((t - t0) * 15) * 3.2 * (1 - prog(t, T, 0.2)), sx: 1 + 0.035 * kick(t, t0, 14, 7), sy: 1 - 0.035 * kick(t, t0, 14, 7),
    rim: [1, 0.86, 0.75, 0.5],
  });
  // the other two have something to say with their eyes
  const in1 = spring(t, t0 + 0.55, 9, 6), in2 = spring(t, t0 + 0.8, 9, 6);
  const d = act(t, [], 23, 0.5), m = act(t, [], 37, 0.5);
  put('deni', { ...d, x: -240 + 330 * in1, y: 2080, h: 850, rot: 0.16, head: d.head + 0.08, turn: 0.8, blink: false, tint: [0.8, 0.76, 0.9] });
  put('maulana', { ...m, x: 1320 - 340 * in2, y: 2080, h: 850, rot: -0.14, head: m.head - 0.07, turn: -0.8, blink: false, tint: [0.8, 0.76, 0.9] });
  g.restore();
  shade(1350, 0.55);
  if (t < T) cap(t, 'd4', [[0, 2], [2, 4]], 1650);
  if (t >= T) {
    gavel(t, T, 660, 330);
    g.save(); shake(t, 18 * decay(t, T, 0.3));
    title(t, T, 'PELAKUNYA:', 1345, 130, '#fff', '#14060a', -0.04);
    title(t, T + 0.5, 'HAKIMNYA', 1520, 200, '#ff4757', '#14060a', -0.06, { stroke2: '#fff', sw2: 56 });
    title(t, T + 0.5, 'SENDIRI 💀', 1712, 170, '#ffe14d', '#14060a', -0.02);
    g.restore();
    flash(t, T, 0.14); flash(t, T + 0.5, 0.14);
  }
}

// ───────── 8 · Babeh Cell ─────────
function router(t, x, y, s, on) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const led = on ? '#35e58a' : '#ff3b52';
  g.strokeStyle = '#e8ecf4'; g.lineCap = 'round'; g.lineWidth = 34;
  g.beginPath(); g.moveTo(-190, -30); g.lineTo(-235, -330); g.moveTo(190, -30); g.lineTo(235, -330); g.stroke();
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 50; g.shadowOffsetY = 30;
  const body = g.createLinearGradient(0, -80, 0, 120); body.addColorStop(0, '#ffffff'); body.addColorStop(1, '#b7bfce');
  g.fillStyle = body; rr(g, -270, -75, 540, 190, 40); g.fill(); g.shadowColor = 'transparent';
  g.fillStyle = '#1b1f29'; rr(g, -210, 0, 420, 62, 31); g.fill();
  for (let i = 0; i < 5; i++) {
    const blink = on ? 0.55 + 0.45 * Math.abs(Math.sin(t * 9 + i * 1.7)) : (t * 2.6) % 1 < 0.6 ? 1 : 0.28;
    g.save(); g.globalAlpha = blink; g.fillStyle = led; g.shadowColor = led; g.shadowBlur = 36; g.beginPath(); g.arc(-150 + i * 75, 31, 15, 0, 7); g.fill(); g.restore();
  }
  g.restore();
}
function waves(t, x, y, color = '#35e58a') {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const p = (t * 1.1 + i / 4) % 1;
    g.strokeStyle = color; g.globalAlpha = Math.sin(p * Math.PI) * 0.9; g.lineWidth = 30 - p * 14;
    g.beginPath(); g.arc(x, y, 80 + p * 520, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke();
  }
  g.restore();
}
function solve(t) {
  const t0 = SC.solve;
  g.save(); camera(1.12 - 0.1 * inOut(prog(t, t0, 1.5)), 540, 950);
  backdrop(ROOM_FAR, 1.12);
  g.fillStyle = 'rgba(30,8,14,.45)'; g.fillRect(-80, -80, W + 160, H + 160);
  router(t, 540 + Math.sin(t * 40) * 3 * decay(t, t0, 0.6), 1010, 1.25 + 0.06 * spring(t, t0, 12, 7), false);
  g.restore();
  title(t, VO.n1 + 0.02, 'KUOTA LUDES?', 440, 170, '#fff', '#5a0717');
  pill(540, 1320, '⚠️ Sisa kuota: 0 MB', { size: 46, bg: 'rgba(214,26,52,.96)', s: pop(t, VO.n1 + 0.4) });
  pill(540, 1450, 'Untung paket data HP masih ada 📱', { size: 36, s: pop(t, VO.n1 + 0.7) });
  flash(t, t0, 0.2);
}
function brandBg(t) {
  g.drawImage(ROOM_FAR, 0, 0, W, H);
  const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, 'rgba(38,42,52,.88)'); l.addColorStop(0.5, 'rgba(10,11,15,.92)'); l.addColorStop(1, 'rgba(30,33,42,.9)');
  g.fillStyle = l; g.fillRect(-60, -60, W + 120, H + 120);
  g.save(); g.translate(540, 560); g.rotate(t * 0.09);
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = 'rgba(200,212,235,.035)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1800, -130); g.lineTo(1800, 130); g.fill(); }
  g.restore();
  dust(t, 50, '215,225,245', 0.42);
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
function logoScene(t) {
  const t0 = SC.logo, at = VO.n1 + 2.3;
  brandBg(t);
  logoDisc(540, 760, 660, t, at);
  title(t, VO.n1 + 1.46, 'ISI IDHOFI', 320, 210, '#ffe14d', '#14060a', -0.035, { stroke2: '#fff', sw2: 52 });
  pill(540, 1250, 'di', { size: 44, s: pop(t, at - 0.1) });
  text(g, 'BABEH CELL!', 540, 1400, { font: 'Bangers', weight: 400, size: 190, fill: silver, stroke: '#111216', sw: 34, scale: slam(t, at + 0.3, 2), rot: -0.02, maxW: 1000 });
  for (let i = 0; i < 14; i++) { const p = (t * 1.2 + rnd(i)) % 1; sparkle(g, 80 + rnd(i + 1) * 920, 300 + rnd(i + 2) * 1300, (12 + rnd(i + 3) * 30) * Math.sin(p * Math.PI), '#fff', 0.9 * prog(t, at, 0.2)); }
  flash(t, t0, 0.2); flash(t, at, 0.22);
}
const CHAT = [
  { me: true, lines: ['Beh, isi Idhofi!', 'DARURAT 😭'] },
  { me: false, lines: ['Siap! Idhofi &', 'Tajdid WiFi bisa ⚡'], typing: 0.3 },
  { me: false, lines: ['TF: BCA / Bank Jago'], typing: 0.45 },
  { me: true, lines: ['Kalau cash?'] },
  { me: false, lines: ['Bisa, khusus', 'daerah Asyir 👍'], typing: 0.3 },
  { me: true, transfer: true },
  { me: false, lines: ['Idhofi masuk ✅'], typing: 0.28 },
].map((m, i) => ({ ...m, at: TM.chat[i] }));
const bubbleH = (m) => (m.transfer ? 196 : m.lines.length * 68 + 58);
function bubble(m, y, t) {
  const s = spring(t, m.at, 17, 11), h = bubbleH(m);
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
  const t0 = SC.chat;
  brandBg(t);
  const enter = spring(t, t0 - 0.03, 10, 7);
  g.save(); g.translate(0, (1 - enter) * 1000);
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
  // messages push older ones up smoothly
  const rows = []; let y = 530, scroll = 0;
  for (const m of CHAT) {
    if (m.typing && t >= m.at - m.typing && t < m.at) rows.push({ typing: true, y });
    if (t >= m.at) {
      const prevOver = Math.max(0, y - 24 - 1480), over = Math.max(0, y + bubbleH(m) - 1480);
      scroll = lerp(prevOver, over, inOut(prog(t, m.at, 0.3)));
      rows.push({ m, y }); y += bubbleH(m) + 24;
    }
  }
  g.save(); g.beginPath(); g.rect(164, 492, 752, 1024); g.clip(); g.translate(0, -scroll);
  for (const r of rows) {
    if (r.typing) {
      g.fillStyle = '#2b2f3a'; rr(g, 192, r.y, 180, 96, 40); g.fill();
      for (let i = 0; i < 3; i++) { g.fillStyle = '#c3cbda'; g.beginPath(); g.arc(240 + i * 42, r.y + 48 - Math.abs(Math.sin(t * 9 - i * 0.7)) * 16, 13, 0, 7); g.fill(); }
    } else bubble(r.m, r.y, t);
  }
  g.restore(); g.restore(); g.restore();
  badge(t, '🚀 FAST RESPON', 378, VO.n1 + 3.52, -0.035);
  if (t < VO.n1 + 5.5) badge(t, '💳 BISA TRANSFER', 1660, VO.n1 + 4.5, 0.028);
  else badge(t, '💵 CASH KHUSUS ASYIR', 1660, VO.n1 + 5.52, -0.025);
  flash(t, t0, 0.18);
}

// ───────── 9 · WiFi is back ─────────
function confetti(t, t0, n = 70) {
  const tau = t - t0;
  if (tau < 0) return;
  for (let i = 0; i < n; i++) {
    const x = rnd(i) * 1180 - 50 + Math.sin(tau * 3 + i) * 40, y = -200 + (rnd(i + 1) * 900) + tau * (330 + rnd(i + 2) * 420) - 500 * Math.exp(-tau * 3) * rnd(i + 4);
    if (y > H) continue;
    g.save(); g.translate(x, y); g.rotate(tau * (2 + rnd(i + 5) * 5) + i); g.scale(1, Math.cos(tau * 6 + i));
    g.fillStyle = ['#ffd93d', '#35e58a', '#ff5470', '#6ec8ff', '#ffffff'][i % 5]; g.fillRect(-11, -18, 22, 36); g.restore();
  }
}
function nyala(t) {
  const t0 = SC.nyala, v = VO.yes;
  g.save(); shake(t, 20 * decay(t, t0, 0.4));
  camera(1.16 - 0.12 * outCubic(prog(t, t0, 2.2)), 540, 700);
  backdrop(ROOM, 1.06);
  g.fillStyle = 'rgba(10,30,20,.35)'; g.fillRect(-80, -80, W + 160, H + 160);
  waves(t, 540, 660);
  router(t, 540, 700, 0.62 + 0.1 * kick(t, t0, 15, 6), true);
  // everyone hops on a different beat
  const hop = (s, amp) => Math.abs(Math.sin((t - t0) * 7.2 + s)) * amp;
  const squash = (s) => { const c = Math.abs(Math.sin((t - t0) * 7.2 + s)); return 0.035 * (c - 0.6); };
  const rise = (d) => (1 - spring(t, t0 + d, 11, 7)) * 900;
  const d = act(t, [], 23, 1), m = act(t, [], 37, 1), a = act(t, ['yes'], 53, 1.3);
  put('deni', { ...d, x: 170, y: 1990 - hop(1.3, 60) + rise(0.1), h: 1060, rot: 0.06, blink: true, sy: 1 + squash(1.3), sx: 1 - squash(1.3), rim: [0.55, 1, 0.75, 0.4] });
  put('maulana', { ...m, x: 920, y: 1990 - hop(2.5, 55) + rise(0.16), h: 1020, rot: -0.06, blink: false, extra: 'wide', mouth: 0.55, sy: 1 + squash(2.5), sx: 1 - squash(2.5), rim: [0.55, 1, 0.75, 0.4] });
  put('daffa_shy', { ...a, x: 535, y: 2120 - hop(0, 80) + rise(0), h: 1120, blink: true, mouth: Math.max(a.mouth, 0.45), head: a.head + Math.sin((t - t0) * 7.2) * 0.04, sy: 1 + squash(0), sx: 1 - squash(0), rim: [0.55, 1, 0.75, 0.45] });
  g.restore();
  confetti(t, t0 + 0.05);
  shade(1500, 0.5);
  title(t, t0 + 0.12, 'NYALA LAGI!', 395, 185, '#35e58a', '#06301c', -0.045, { stroke2: '#fff', sw2: 48 });
  cap(t, 'yes', [[0, 1], [1, 3]], 1680);
  flash(t, t0, 0.25, '200,255,225');
}

// ───────── 10 · …and then Zadi ─────────
function notice(t, t0) {
  const k = spring(t, t0, 12, 8);
  if (!k) return;
  g.save(); g.translate(540, 370 - (1 - k) * 520);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.shadowOffsetY = 16; g.fillStyle = '#f4f6fb'; rr(g, -480, -130, 960, 270, 56); g.fill(); g.shadowColor = 'transparent';
  g.fillStyle = '#2b6cff'; rr(g, -440, -90, 130, 130, 32); g.fill();
  text(g, '📥', -375, -20, { size: 76 });
  text(g, 'Zadi mengunduh… 12 GB', -275, -58, { size: 52, fill: '#14161c', align: 'left', maxW: 710 });
  text(g, 'Kuota WiFi kepakai terus 📉', -275, 10, { size: 36, weight: 700, fill: '#4b5160', align: 'left' });
  g.fillStyle = '#d5dbe7'; rr(g, -440, 76, 880, 32, 16); g.fill();
  g.fillStyle = '#2b6cff'; rr(g, -440, 76, 880 * (0.12 + 0.6 * prog(t, t0, 2.3)), 32, 16); g.fill();
  g.restore();
}
function unduh(t) {
  const t0 = SC.unduh, yell = VO.zz;
  g.save(); shake(t, 38 * decay(t, yell + 0.2, 0.9));
  camera(1 + 0.05 * inOut(prog(t, t0, 2.3)), 540, 1000);
  backdrop(ROOM_NIGHT, 1.1);
  if (t > yell) { g.fillStyle = `rgba(150,0,20,${0.45 * prog(t, yell, 0.2)})`; g.fillRect(-80, -80, W + 160, H + 160); speedLines(g, t, 340, 1150, 'rgba(255,255,255,.35)', 80, 500, prog(t, yell, 0.15)); }
  const z = act(t, [], 41, 0.6), sp = spring(t, t0 + 0.05, 7, 5), back = spring(t, yell, 10, 6);
  put('zadi', { ...z, x: 660 + (1 - sp) * 480 + 130 * back, y: 2050, h: 1400, rot: -0.07 * sp + 0.12 * back, head: z.head - 0.05 + 0.02 * Math.sin((t - t0) * 3), extra: 'grin', blink: true, mouth: 0, turn: -0.5, rim: [0.55, 0.7, 1, 0.5], rimDir: [1, -0.5] });
  const d = act(t, ['zz'], 11, 1.8), in2 = spring(t, yell - 0.02, 13, 7);
  if (in2) put('daffa_point', {
    ...d, x: 340 - (1 - in2) * 900, y: 2030, h: 1330 * (1 + 0.05 * energy(['zz'], t)), rot: 0.05,
    jab: 0.24 * kick(t, yell + 0.2, 15, 5), shake: [Math.sin(t * 45) * 4 * energy(['zz'], t), 0], rim: [1, 0.45, 0.35, 0.6],
  });
  g.restore();
  notice(t, t0 + 0.12);
  title(t, yell + 0.24, 'ZADIIII!! 💢', 1620, 210, '#fff', '#8a0a1e', -0.07, { stroke2: '#ff4757', sw2: 64 });
  flash(t, yell, 0.14);
}

// ───────── 11 · call to action ─────────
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
  text(g, '⚡ Fast Respon  •  Idhofi & Tajdid WiFi  •  Pulsa All Operator', 540, 690, { size: 31, weight: 700, fill: '#c6cedd', alpha: prog(t, A + 0.75, 0.3), maxW: 990 });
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
    put('daffa_shy', { ...a, x: 225, y: 2330 + (1 - up) * 700, h: 900, blink: Math.sin(t * 1.7) > 0.2, rim: [0.8, 0.87, 1, 0.45] });
  }
  const bub = spring(t, A + 2.0, 13, 8);
  if (bub) {
    g.save(); g.translate(730, 1645); g.scale(bub, bub); g.rotate(-0.022);
    g.fillStyle = '#fff'; rr(g, -285, -160, 570, 320, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 20); g.lineTo(-360, 80); g.lineTo(-240, 88); g.fill();
    text(g, 'KUOTA LUDES?', 0, -90, { font: 'Bangers', weight: 400, size: 80, fill: '#111218' });
    text(g, 'BABEH CELL AJA!', 0, 4, { font: 'Bangers', weight: 400, size: 82, fill: '#c4071f' });
    text(g, 'Tag temen serumah lo', 0, 76, { size: 34, weight: 800, fill: '#3a3f4c' });
    text(g, 'yang rakus kuota 👇', 0, 122, { size: 34, weight: 800, fill: '#3a3f4c' });
    g.restore();
  }
  for (let i = 0; i < 10; i++) { const p = (t * 0.8 + rnd(i)) % 1; sparkle(g, i % 2 ? 130 + rnd(i + 1) * 220 : 730 + rnd(i + 1) * 220, 110 + rnd(i + 2) * 300, 26 * Math.sin(p * Math.PI), '#eef2fa', 0.8); }
  flash(t, A, 0.3);
}

const SCENES = [[SC.hook, hook], [SC.deni, deni], [SC.ev1, ev1], [SC.maul, maul], [SC.ev2, ev2], [SC.zadi, zadi], [SC.shy, shy], [SC.solve, solve], [SC.logo, logoScene], [SC.chat, chat], [SC.nyala, nyala], [SC.unduh, unduh], [SC.cta, cta]];
// these cuts are whip pans: the old shot streaks out while the new one streaks in
const WHIPS = [SC.deni, SC.ev1, SC.maul, SC.ev2, SC.shy, SC.unduh, SC.cta];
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
