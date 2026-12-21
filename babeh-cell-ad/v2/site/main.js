import { W, H, clamp, lerp, prog, outCubic, inOut, outBack, rnd, onTwos, loadImg, rr, text, silver, slam, pop, speedLines, sunburst, sparkle, drawChar, charPoint, blink, captions } from './lib.js';

const g = document.getElementById('c').getContext('2d');
const names = ['panic', 'confused', 'broke', 'eureka', 'jump', 'thumbs', 'taxi', 'logo', 'qr_group', 'qr_order'];
const I = {};
await Promise.all(names.map(async (n) => (I[n] = await loadImg(`./img/${n}.png`))));
I.bg = await loadImg('./img/bg.jpg');
await Promise.all(['300 40px Montserrat', '700 40px Montserrat', '800 40px Montserrat', '900 40px Montserrat', '400 40px Bangers'].map((f) => document.fonts.load(f)));

// pre-graded copies of the street, so scenes can cross-fade between moods
function graded(filter) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d'); x.filter = filter; x.drawImage(I.bg, -20, -36, 1120, 1992); return c;
}
const BG_GRAY = graded('grayscale(1) brightness(0.72) contrast(1.05)');
const BG_GLOOM = graded('blur(10px) brightness(0.5) saturate(0.5) hue-rotate(190deg)');
const BG_BLUR = graded('blur(22px) brightness(0.28) grayscale(0.9)');

function street(img, z = 1, fx = 540, fy = 1100, alpha = 1) {
  g.save(); g.globalAlpha = alpha; g.translate(fx, fy); g.scale(z, z); g.translate(-fx, -fy);
  g.drawImage(img, 0, 0, W, H); g.restore();
}
function dust(t, n = 46, color = '255,226,160', a = 0.55) {
  for (let i = 0; i < n; i++) {
    const x = ((rnd(i) * 1200 + t * (18 + rnd(i + 3) * 40)) % 1200) - 60, y = ((rnd(i + 9) * 2000 - t * (20 + rnd(i + 5) * 45)) % 2000 + 2000) % 2000 - 40;
    g.fillStyle = `rgba(${color},${a * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i)))})`;
    g.beginPath(); g.arc(x, y, 2 + rnd(i + 2) * 5, 0, 7); g.fill();
  }
}
const flash = (t, t0, d = 0.22, color = '255,255,255') => { const k = 1 - prog(t, t0, d); if (t >= t0 && k > 0) { g.fillStyle = `rgba(${color},${k})`; g.fillRect(0, 0, W, H); } };
function vignette(a = 0.45) {
  const v = g.createRadialGradient(540, 900, 500, 540, 960, 1300);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}
function ground(x, y, rx, a = 0.35) { g.fillStyle = `rgba(30,12,6,${a})`; g.beginPath(); g.ellipse(x, y, rx, rx * 0.16, 0, 0, 7); g.fill(); }

// TikTok handle in a light (thin) weight, with only a soft shadow so it stays slim
function handle(x, y, size = 46) {
  g.save();
  g.font = `300 ${size}px Montserrat, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '1px';
  g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 9; g.shadowOffsetY = 2; g.fillStyle = '#fff';
  g.fillText('tiktok:babehh.cell', x, y);
  g.restore();
}
// brand header: the logo on top of every scene
function header(t) {
  // it steps aside while the big logo is on screen (eureka slam and the closing card)
  const a = t >= 30.2 ? 0 : t >= 16.47 && t < 18.2 ? 1 - prog(t, 16.47, 0.12) : 1;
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
// TikTok handle at the bottom of the video, on a soft dark fade so the thin type stays readable
function footer(t) {
  const sc = g.createLinearGradient(0, 1750, 0, H); sc.addColorStop(0, 'rgba(0,0,0,0)'); sc.addColorStop(1, 'rgba(0,0,0,.65)');
  g.fillStyle = sc; g.fillRect(0, 1750, W, H - 1750);
  handle(t >= 30.2 ? 745 : 540, 1855); // on the closing card it sits beside the mascot
}

// heartbeat of the data plan: beeps, flat-lines, then comes back to life
function ecg(t, y, beats, flatFrom, color, alpha = 1, amp = 1) {
  g.save(); g.globalAlpha *= alpha; g.lineJoin = 'round'; g.lineCap = 'round';
  g.shadowColor = color; g.shadowBlur = 24; g.strokeStyle = color; g.lineWidth = 9;
  const head = 900;
  g.beginPath();
  for (let x = 0; x <= W; x += 6) {
    const tx = t - (head - x) / 650;
    let v = 0;
    if (x <= head && !(flatFrom !== null && tx >= flatFrom)) for (const b of beats) {
      const d = tx - b;
      if (d > 0 && d < 0.3) v = d < 0.06 ? d / 0.06 * 40 : d < 0.11 ? lerp(40, -170, (d - 0.06) / 0.05) : d < 0.17 ? lerp(-170, 90, (d - 0.11) / 0.06) : lerp(90, 0, (d - 0.17) / 0.13);
    }
    if (x > head) break;
    x === 0 ? g.moveTo(x, y + v * amp) : g.lineTo(x, y + v * amp);
  }
  g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(head, y, 11, 0, 7); g.fill();
  g.restore();
}

function phoneAlert(t, t0, y, o) {
  const s = slam(t, t0, 1.8); if (!s) return;
  g.save(); g.translate(540, y); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; g.shadowOffsetY = 14;
  g.fillStyle = 'rgba(250,250,252,.96)'; rr(g, -430, -92, 860, 184, 46); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = o.color; rr(g, -398, -60, 120, 120, 30); g.fill();
  text(g, o.icon, -338, 4, { size: 64, fill: '#fff' });
  text(g, o.title, -250, -30, { size: 34, weight: 700, fill: '#5b6070', align: 'left' });
  text(g, o.body, -250, 30, { size: 46, fill: '#14161c', align: 'left', maxW: 640 });
  g.restore();
}

const DLG = {
  s1: [
    { from: 0.6, to: 1.45, words: [['HAH?!', 0.79]] },
    { from: 1.55, to: 2.36, words: [['Paketan', 1.58], ['gw', 1.99], ['tinggal', 2.15]] },
    { from: 2.36, to: 3.8, words: [['TIGA', 2.39], ['MEGA?!', 2.63]] },
  ],
  s2: [
    { from: 4.15, to: 6.3, words: [['Mana', 4.23], ['lagi', 4.63], ['di', 5.07], ['tengah', 5.19], ['jalan!', 5.43]] },
    { from: 6.35, to: 7.78, words: [['Maps', 6.39], ['muter', 6.71], ['doang,', 7.03]] },
    { from: 7.8, to: 9.55, words: [['chat', 7.83], ['nggak', 8.11], ['kekirim...', 8.23]] },
  ],
  s3: [
    { from: 10.1, to: 11.9, words: [['Mau', 10.15], ['beli', 10.47], ['paket...', 10.79]] },
    { from: 11.92, to: 13.1, words: [['eh,', 11.95], ['nggak', 12.23], ['bawa', 12.47], ['cash', 12.87]] },
    { from: 13.1, to: 14.55, words: [['sama', 13.15], ['sekali!', 13.51]] },
  ],
  s4: [
    { from: 15.05, to: 16.02, words: [['Eh,', 15.09], ['tunggu!', 15.35]] },
    { from: 16.05, to: 17.85, words: [['Kan', 16.07], ['ada', 16.31], ['Babeh', 16.47], ['Cell!', 16.79]] },
  ],
};

// ───────── 1. HOOK ─────────
function s1(t) {
  const dead = prog(t, 2.39, 0.5);
  const bg = g.createRadialGradient(540, 850, 100, 540, 900, 1300);
  bg.addColorStop(0, '#ff5a4d'); bg.addColorStop(0.55, '#a30f22'); bg.addColorStop(1, '#1b0208');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  speedLines(g, t, 540, 860, 'rgba(255,255,255,.55)', 80, 500);
  speedLines(g, t + 3, 540, 860, 'rgba(20,0,4,.7)', 70, 620);

  const tq = onTwos(t, 24);
  const shake = t < 2.39 ? 9 : 3;
  const z = 1 + 0.55 * (1 - outCubic(prog(t, 0, 0.3))) + t * 0.035 + 0.1 * outBack(prog(t, 2.39, 0.25));
  g.save();
  g.translate(540 + (rnd(Math.floor(tq * 24)) - 0.5) * shake * 2, 900 + (rnd(Math.floor(tq * 24) + 9) - 0.5) * shake * 2);
  g.scale(z, z); g.translate(-540, -900);
  const k = 1080 / 520;
  g.drawImage(I.panic, 95, 0, 520, 760, 0, 900 - 270 * k, 1080, 760 * k);
  g.restore();

  if (dead > 0) { g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = dead * 0.92; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.restore(); g.fillStyle = `rgba(5,5,12,${dead * 0.22})`; g.fillRect(0, 0, W, H); }
  const fade = g.createLinearGradient(0, 1250, 0, 1920); fade.addColorStop(0, 'rgba(12,0,4,0)'); fade.addColorStop(0.5, 'rgba(12,0,4,.86)'); g.fillStyle = fade; g.fillRect(0, 1250, W, 670);

  const s = t < 0.25 ? lerp(1.06, 1, outBack(prog(t, 0, 0.25))) : 1 + 0.025 * Math.sin(t * 16);
  text(g, 'KUOTA LO', 540, 368, { font: 'Bangers', weight: 400, size: 135, fill: '#fff', stroke: '#14040a', sw: 26, scale: s, rot: -0.04 });
  text(g, 'SEKARAT?!', 540, 522, { font: 'Bangers', weight: 400, size: 215, fill: '#ffe14d', stroke: '#14040a', sw: 34, stroke2: '#fff', sw2: 54, scale: s, rot: -0.04 });
  text(g, 'HAH?!', 860, 720, { font: 'Bangers', weight: 400, size: 150, fill: '#fff', stroke: '#14040a', sw: 24, scale: t < 1.7 ? slam(t, 0.79) : 0, rot: 0.2 });

  if (t < 2.39) phoneAlert(t, 0.45, 1275, { icon: '⚠️', color: '#e8303f', title: 'Paket Internet', body: 'Sisa kuota: ' + (t < 0.9 ? '12' : t < 1.5 ? '7' : '3') + ' MB' });
  else text(g, '3 MB!!', 540, 1240, { font: 'Bangers', weight: 400, size: 290, fill: '#fff', stroke: '#c4071f', sw: 40, scale: slam(t, 2.39, 3), rot: 0.06 });
  ecg(t, 1525, [0.18, 0.72, 1.26, 1.74, 2.1], 2.39, dead > 0.5 ? '#ff4a55' : '#5cff9d', 1, 0.65);
  if (t > 2.75) text(g, 'TIIIIIIT...', 800, 1590, { font: 'Bangers', weight: 400, size: 66, fill: '#ff6b73', stroke: '#14040a', sw: 12 });
  captions(g, t, DLG.s1, 1680);
  flash(t, 2.39, 0.16);
}

// ───────── 2. LOST ON THE STREET ─────────
const CONF_EYES = [[432, 258, 36, 33], [533, 229, 27, 33]];
function taxi(x, y, w, t, moving = true) {
  const im = I.taxi, k = w / im.width, h = im.height * k, bob = moving ? Math.sin(t * 22) * 3 : 0;
  ground(x + w / 2, y + h - 6, w * 0.48, 0.45);
  g.drawImage(im, x, y + bob, w, h);
  for (const wx of [292, 1196]) { // spinning hubcaps
    g.save(); g.translate(x + wx * k, y + bob + 448 * k); g.rotate(moving ? t * 14 : 0);
    g.drawImage(im, wx - 74, 448 - 74, 148, 148, -74 * k, -74 * k, 148 * k, 148 * k); g.restore();
  }
  if (moving) for (let i = 0; i < 6; i++) {
    const p = (t * 3 + i / 6) % 1; g.fillStyle = `rgba(240,215,180,${0.4 * (1 - p)})`;
    g.beginPath(); g.arc(x - p * 170, y + h - 30 - p * 40, 14 + p * 46, 0, 7); g.fill();
  }
}
function spinner(x, y, r, t) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.floor(t * 12) * Math.PI / 6;
    g.strokeStyle = `rgba(255,255,255,${(i + 1) / 12})`; g.lineWidth = r * 0.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke();
  }
}
function card(t, t0, x, y, rot, draw) {
  const s = pop(t, t0); if (!s) return;
  g.save(); g.translate(x, y + Math.sin(t * 2.4 + x) * 9); g.rotate(rot); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 34; g.shadowOffsetY = 12;
  g.fillStyle = '#fbfbfd'; rr(g, -215, -170, 430, 340, 42); g.fill(); g.shadowColor = 'transparent';
  draw(); g.restore();
}
function s2(t) {
  const L = t - 4;
  const freeze = prog(t, 8.35, 0.45);
  const tm = Math.min(t, 8.4); // the world stalls
  const z = 1.3 - 0.27 * outCubic(prog(t, 4, 1.1)) + L * 0.012;
  street(I.bg, z, 540, 1150);
  if (freeze > 0) street(BG_GRAY, z, 540, 1150, freeze);
  if (tm > 4.35) taxi(-760 + (tm - 4.35) * 370, 1175, 640, tm, t < 8.4);
  const tq = onTwos(tm);
  const o = { x: 540 + (1 - outCubic(prog(t, 4, 0.5))) * 500, y: 1795, h: 1180, sway: Math.sin(tq * 2.2) * 0.012, breathe: (Math.sin(tq * 4.2) + 1) * 0.003, tilt: Math.sin(tq * 1.5) * 0.05 };
  ground(o.x, o.y - 8, 220);
  drawChar(g, I.confused, o);
  blink(g, t, I.confused, o, CONF_EYES, '#e2a06c', [4.9, 6.1, 7.4]);
  dust(tm);

  card(t, 6.35, 250, 590, -0.07, () => {
    g.save(); rr(g, -190, -145, 380, 215, 26); g.clip();
    g.fillStyle = '#dfe6dc'; g.fillRect(-190, -145, 380, 215);
    g.strokeStyle = '#fff'; g.lineWidth = 22; for (const [a, b, c, d] of [[-190, -60, 190, -90], [-190, 30, 190, 10], [-90, -145, -40, 70], [80, -145, 120, 70]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
    g.fillStyle = 'rgba(40,44,56,.55)'; g.fillRect(-190, -145, 380, 215);
    spinner(0, -38, 58, t); g.restore();
    text(g, 'Maps: memuat…', 0, 118, { size: 40, fill: '#14161c' });
  });
  card(t, 7.8, 835, 710, 0.08, () => {
    g.fillStyle = '#d7dbe6'; rr(g, -180, -120, 360, 110, 34); g.fill();
    text(g, 'Otw ya!', -10, -66, { size: 46, fill: '#14161c' });
    g.strokeStyle = '#6b7080'; g.lineWidth = 7; g.beginPath(); g.arc(135, 36, 26, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(135, 36); g.lineTo(135, 20); g.moveTo(135, 36); g.lineTo(135 + Math.cos(t * 7) * 15, 36 + Math.sin(t * 7) * 15); g.stroke();
    text(g, 'Mengirim…', 96, 38, { size: 34, weight: 700, fill: '#6b7080', align: 'right' });
    text(g, '❗ Tidak terkirim', 0, 115, { size: 36, fill: '#d9243a', alpha: prog(t, 8.45, 0.15) });
  });
  if (freeze > 0) {
    speedLines(g, 8.4, 540, 800, 'rgba(255,255,255,.22)', 60, 560, freeze);
    g.save(); g.globalAlpha = freeze; spinner(540, 470, 90, t); g.restore();
    text(g, 'B U F F E R I N G . . .', 540, 600, { size: 50, fill: '#fff', stroke: '#101014', sw: 12, alpha: freeze });
  }
  text(g, 'MANA LAGI DI JALAN…', 540, 352, { font: 'Bangers', weight: 400, size: 92, fill: '#fff', stroke: '#1a0e08', sw: 20, scale: pop(t, 4.25), rot: -0.02 });
  vignette(0.4);
  captions(g, t, DLG.s2, 1610);
  flash(t, 4, 0.3);
}

// ───────── 3. NO CASH ─────────
function moth(t) {
  if (t < 11.5) return;
  const L = t - 11.5, x = 540 + Math.sin(L * 5) * 90 + L * 85, y = 1400 - L * 290 + Math.sin(L * 11) * 24;
  const f = Math.abs(Math.sin(t * 30));
  g.save(); g.translate(x, y); g.rotate(Math.sin(L * 5) * 0.3);
  for (const s of [-1, 1]) {
    g.save(); g.scale(s * (0.35 + 0.65 * f), 1); g.fillStyle = '#cbb894'; g.strokeStyle = '#3a2c1c'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(40, -90, 120, -60, 72, 4); g.bezierCurveTo(110, 40, 46, 74, 0, 16); g.fill(); g.stroke(); g.restore();
  }
  g.fillStyle = '#4a3825'; g.beginPath(); g.ellipse(0, 8, 13, 32, 0, 0, 7); g.fill();
  g.restore();
}
function s3(t) {
  const L = t - 9.6;
  street(BG_GLOOM, 1.08 + L * 0.02);
  g.fillStyle = 'rgba(22,16,60,.35)'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { // anime gloom lines
    const x = i * 19 + rnd(i) * 14, len = 240 + rnd(i + 4) * 460 + Math.sin(t * 2 + i) * 50;
    const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(12,8,40,.95)'); gr.addColorStop(1, 'rgba(12,8,40,0)');
    g.fillStyle = gr; g.fillRect(x, 0, 6 + rnd(i + 8) * 6, len);
  }
  const tq = onTwos(t);
  const push = 1 + 0.09 * inOut(prog(t, 9.6, 4.6)) + 0.06 * outBack(prog(t, 12.87, 0.25));
  const o = { x: 540 + (t > 12.87 ? (rnd(Math.floor(t * 24)) - 0.5) * 9 : 0), y: 2385, h: 1760, sway: Math.sin(tq * 3) * 0.006, breathe: Math.abs(Math.sin(tq * 7)) * 0.004, tilt: Math.sin(tq * 3.3) * 0.035 };
  g.save(); g.translate(540, 1000); g.scale(push, push); g.translate(-540, -1000);
  drawChar(g, I.broke, o);
  for (const [ex, dir] of [[292, -1], [438, 1]]) for (let i = 0; i < 4; i++) { // flying tears
    const p = (t * 1.7 + i / 4 + (dir > 0 ? 0.13 : 0)) % 1;
    const [x, y] = charPoint(I.broke, o, ex, 268);
    const tx = x + dir * p * 260, ty = y - 130 * p + 420 * p * p;
    g.fillStyle = 'rgba(170,222,255,.95)'; g.strokeStyle = '#2b5f93'; g.lineWidth = 4;
    g.save(); g.translate(tx, ty); g.rotate(-dir * (0.3 + p * 2)); g.beginPath(); g.moveTo(0, -26); g.quadraticCurveTo(18, 6, 0, 16); g.quadraticCurveTo(-18, 6, 0, -26); g.fill(); g.stroke(); g.restore();
  }
  g.restore();
  moth(t);
  if (t > 11.7 && t < 13.2) text(g, 'krik… krik…', 850, 740, { font: 'Bangers', weight: 400, size: 62, fill: '#cfd3ff', stroke: '#0d0a26', sw: 12, rot: 0.1, scale: pop(t, 11.7) });
  text(g, 'DOMPET KOSONG!', 540, 368, { font: 'Bangers', weight: 400, size: 138, fill: '#fff', stroke: '#120b30', sw: 26, scale: slam(t, 10.0), rot: -0.04, maxW: 1000 });
  if (t >= 12.87) {
    const s = slam(t, 12.87, 3);
    g.save(); g.translate(540, 550); g.rotate(0.09); g.scale(s, s);
    g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, -330, -88, 660, 176, 24); g.fill();
    g.strokeStyle = '#d9142c'; g.lineWidth = 14; rr(g, -312, -70, 624, 140, 16); g.stroke();
    text(g, 'NO CASH!', 0, 6, { font: 'Bangers', weight: 400, size: 132, fill: '#d9142c' });
    g.restore();
  }
  vignette(0.55);
  captions(g, t, DLG.s3, 1640);
  flash(t, 9.6, 0.25, '20,12,50'); flash(t, 12.87, 0.12);
}

// ───────── 4. EUREKA ─────────
const EU_EYES = [[405, 253, 36, 36], [522, 241, 33, 35]];
function bulb(x, y, s, t) {
  if (s <= 0) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + t; g.strokeStyle = '#fff6b0'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * 92, Math.sin(a) * 92); g.lineTo(Math.cos(a) * 124, Math.sin(a) * 124); g.stroke(); }
  g.shadowColor = '#ffe96a'; g.shadowBlur = 60; g.fillStyle = '#ffe14d'; g.strokeStyle = '#3b2503'; g.lineWidth = 8;
  g.beginPath(); g.arc(0, -10, 62, 0.75 * Math.PI, 0.25 * Math.PI); g.lineTo(28, 66); g.lineTo(-28, 66); g.closePath(); g.fill(); g.stroke();
  g.shadowBlur = 0; g.fillStyle = '#9aa3b2'; rr(g, -28, 66, 56, 34, 8); g.fill(); g.stroke();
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
function s4(t) {
  const lit = t >= 14.95;
  sunburst(g, 540, 1000, t * 0.35, '#ffb020', '#ffd34a');
  const rg = g.createRadialGradient(540, 1000, 50, 540, 1000, 1200); rg.addColorStop(0, 'rgba(255,255,230,.95)'); rg.addColorStop(0.45, 'rgba(255,220,100,0)'); rg.addColorStop(1, 'rgba(190,80,0,.55)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  const j = prog(t, 14.95, 0.45), hop = Math.sin(j * Math.PI) * 120;
  const sq = t < 14.95 ? 1 : 1 + 0.07 * Math.sin(prog(t, 14.95, 0.5) * Math.PI * 2);
  const tq = onTwos(t);
  const o = { x: 540, y: 1825 - hop, h: 1200, sx: 2 - sq, sy: sq, sway: Math.sin(tq * 5) * 0.006, breathe: Math.abs(Math.sin(tq * 5)) * 0.003 };
  drawChar(g, I.eureka, o);
  blink(g, t, I.eureka, o, EU_EYES, '#efae78', [15.9, 17.3]);
  const [fx, fy] = charPoint(I.eureka, o, 185, 122);
  if (t < 16.4) bulb(fx + 20, fy - 150, pop(t, 15.0), t);
  for (let i = 0; i < 16; i++) { const p = (t * 1.3 + rnd(i)) % 1; sparkle(g, 80 + rnd(i + 1) * 920, 250 + rnd(i + 2) * 1400, (14 + rnd(i + 3) * 34) * Math.sin(p * Math.PI), '#fff', lit ? 0.95 : 0); }
  if (t < 16.45) text(g, 'EH, TUNGGU!', 540, 380, { font: 'Bangers', weight: 400, size: 165, fill: '#fff', stroke: '#3b1d02', sw: 28, scale: slam(t, 15.05), rot: -0.05 });
  logoDisc(540, 315, 370, t, 16.47);
  text(g, 'BABEH CELL!', 540, 590, { font: 'Bangers', weight: 400, size: 150, fill: '#fff', stroke: '#111216', sw: 30, scale: slam(t, 16.79), rot: -0.02 });
  captions(g, t, DLG.s4, 1650);
  if (t < 14.95) { g.save(); g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.restore(); text(g, '❗', 540, 420, { size: 260, scale: slam(t, 14.65) }); }
  flash(t, 14.6, 0.14); flash(t, 14.95, 0.28); flash(t, 16.47, 0.2);
}

// ───────── 5. CHAT ─────────
function brandBg(t) {
  g.drawImage(BG_BLUR, 0, 0);
  const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, 'rgba(38,42,52,.88)'); l.addColorStop(0.5, 'rgba(10,11,15,.92)'); l.addColorStop(1, 'rgba(30,33,42,.9)');
  g.fillStyle = l; g.fillRect(0, 0, W, H);
  g.save(); g.translate(540, 560); g.rotate(t * 0.08);
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = 'rgba(200,212,235,.035)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1800, -130); g.lineTo(1800, 130); g.fill(); }
  g.restore();
  dust(t, 60, '215,225,245', 0.45);
}
const CHAT = [
  { at: 18.5, me: true, lines: ['Beh, paketan gw', 'sekarat 😭'] },
  { at: 19.7, me: false, lines: ['Siap! Bisa dibantu ⚡'], typing: 19.05 },
  { at: 21.4, me: true, lines: ['Tapi gw nggak', 'pegang cash…'] },
  { at: 22.35, me: false, lines: ['Santai, bisa TF:', 'BCA / Bank Jago 👍'], typing: 21.75 },
  { at: 23.9, me: true, transfer: true },
  { at: 25.0, me: false, lines: ['Oke, diproses! ✅'], typing: 24.35 },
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
function s5(t) {
  brandBg(t);
  const enter = outBack(prog(t, 18.2, 0.45), 1.2);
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
  // lay the messages out, scrolling once they pass the bottom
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
  const b = (label, y, t0, rot) => {
    const s = slam(t, t0, 2.2); if (!s) return;
    g.save(); g.translate(540, y); g.rotate(rot); g.scale(s, s);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
    g.fillStyle = '#ffd93d'; rr(g, -440, -72, 880, 144, 72); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke();
    text(g, label, 0, 8, { font: 'Bangers', weight: 400, size: 98, fill: '#12131a', maxW: 800 });
    g.restore();
  };
  b('⚡ FAST RESPON', 378, 20.32, -0.035);
  b('💳 BISA BAYAR VIA TF', 1660, 23.36, 0.028);
  flash(t, 18.2, 0.25);
}

// ───────── 6. BACK ONLINE ─────────
function confetti(t, t0) {
  if (t < t0) return;
  const L = t - t0, cols = ['#ffd93d', '#ffffff', '#ff5a6e', '#6fd3ff', '#c9d1e0'];
  for (let i = 0; i < 130; i++) {
    const a = -Math.PI / 2 + (rnd(i) - 0.5) * 2.4, v = 900 + rnd(i + 1) * 1100;
    const x = 540 + Math.cos(a) * v * (1 - Math.exp(-L * 1.8)) / 1.8, y = 1350 + Math.sin(a) * v * (1 - Math.exp(-L * 1.8)) / 1.8 + 260 * L * L;
    g.save(); g.translate(x, y); g.rotate(i + L * (rnd(i + 2) - 0.5) * 14); g.fillStyle = cols[i % 5]; g.fillRect(-11, -6 * Math.abs(Math.cos(L * 9 + i)), 22, 12 * Math.abs(Math.cos(L * 9 + i))); g.restore();
  }
}
function s6(t) {
  const L = t - 26;
  const z = 1.22 - 0.18 * outCubic(prog(t, 26, 1.6)) + L * 0.008;
  street(I.bg, z, 540, 1150);
  const bloom = g.createRadialGradient(540, 920, 20, 540, 920, 900); bloom.addColorStop(0, 'rgba(255,240,190,.6)'); bloom.addColorStop(1, 'rgba(255,200,120,0)');
  g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = bloom; g.fillRect(0, 0, W, H); g.restore();
  if (t > 27.6) taxi(-700 + (t - 27.6) * 560, 1180, 600, t);
  for (let i = 0; i < 9; i++) { // pigeons taking off
    const p = t - 26.5 - i * 0.07; if (p < 0) continue;
    const dir = i % 2 ? 1 : -1, x = 540 + dir * (90 + rnd(i) * 160 + p * (200 + rnd(i + 1) * 170)), y = 1400 - p * (330 + rnd(i + 2) * 220), f = Math.sin(t * 17 + i) * 26;
    g.strokeStyle = '#3b2a35'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 38, y - f); g.quadraticCurveTo(x - 16, y - 14, x, y); g.quadraticCurveTo(x + 16, y - 14, x + 38, y - f); g.stroke();
  }
  speedLines(g, t, 540, 1100, 'rgba(255,255,255,.3)', 50, 700);
  const period = 1.05, ph = ((t - 26.25) % period + period) % period / period;
  const air = t > 26.25 && ph < 0.72 ? Math.sin((ph / 0.72) * Math.PI) : 0;
  const sq = air > 0 ? 1 + 0.04 * air : 1 - 0.07 * Math.sin(clamp((ph - 0.72) / 0.28) * Math.PI);
  ground(540, 1800, 260 - air * 110, 0.4 - air * 0.2);
  drawChar(g, I.jump, { x: 540, y: 1780 - air * 230, h: 940, sx: 2 - sq, sy: sq, sway: Math.sin(t * 6) * 0.008 });
  confetti(t, 26.35);
  // data bar refills
  const fill = inOut(prog(t, 26.35, 1.5));
  const s = slam(t, 26.1, 1.8);
  g.save(); g.translate(540, 425); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 14;
  g.fillStyle = 'rgba(250,250,252,.97)'; rr(g, -450, -125, 900, 250, 50); g.fill(); g.shadowColor = 'transparent';
  text(g, '📶  KUOTA MASUK!', 0, -55, { size: 60, fill: '#14161c' });
  g.fillStyle = '#dfe3ec'; rr(g, -390, 14, 780, 66, 33); g.fill();
  g.fillStyle = fill < 0.35 ? '#e8303f' : fill < 0.75 ? '#f0a81c' : '#1fae5f'; rr(g, -390, 14, Math.max(66, 780 * fill), 66, 33); g.fill();
  text(g, fill >= 0.999 ? 'PENUH ✔' : Math.round(1 + fill * 99) + '%', 0, 49, { size: 40, fill: fill > 0.45 ? '#fff' : '#14161c' });
  g.restore();
  text(g, 'YESSS!!', 540, 670, { font: 'Bangers', weight: 400, size: 230, fill: '#ffe14d', stroke: '#1d0f05', sw: 36, stroke2: '#fff', sw2: 58, scale: slam(t, 27.3, 3), rot: -0.06 });
  ecg(t, 1640, [26.6, 27.2, 27.8, 28.4, 29.0, 29.6, 30.2], null, '#5cff9d', prog(t, 26.4, 0.3));
  text(g, 'HIDUP LAGI! 🔥', 540, 1755, { font: 'Bangers', weight: 400, size: 110, fill: '#fff', stroke: '#1d0f05', sw: 22, scale: slam(t, 28.5) });
  if (t > 28.0 && t < 29.4) text(g, 'TIN TIN!', 850, 1100, { font: 'Bangers', weight: 400, size: 80, fill: '#fff', stroke: '#1d0f05', sw: 16, rot: 0.12, scale: pop(t, 28.0) });
  flash(t, 26, 0.3);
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
  logoDisc(540, 250, 310, t, 30.3);
  text(g, 'BABEH CELL', 540, 520, { size: 132, fill: silver, shadow: 'rgba(0,0,0,.6)', scale: slam(t, 30.7, 1.8), maxW: 1000 });
  text(g, '⚡ FAST RESPON  •  BAYAR BISA TF', 540, 624, { size: 46, fill: '#ffd93d', scale: pop(t, 30.95), maxW: 990 });
  text(g, 'Pulsa All Operator  •  Tajdid WiFi & Idhofi  •  dll', 540, 690, { size: 32, weight: 700, fill: '#c6cedd', alpha: prog(t, 31.15, 0.3), maxW: 990 });
  const bs = slam(t, 31.3, 2) * (1 + 0.035 * Math.max(0, Math.sin((t - 32) * 6)));
  if (bs) {
    g.save(); g.translate(540, 802); g.scale(bs, bs);
    g.shadowColor = 'rgba(255,217,61,.55)'; g.shadowBlur = 46; g.fillStyle = '#ffd93d'; rr(g, -420, -68, 840, 136, 68); g.fill(); g.shadowColor = 'transparent';
    text(g, 'ORDER SEKARANG!', 0, 8, { font: 'Bangers', weight: 400, size: 100, fill: '#111218' });
    g.restore();
  }
  panel(70, 905, 940, 232, t, 31.55, () => {
    text(g, 'CHAT / CALL WHATSAPP', 540, 950, { size: 32, weight: 800, fill: '#aeb8cc' });
    text(g, '+62 852-1966-2235', 540, 1020, { size: 76, fill: silver });
    text(g, 'wa.me/6285219662235', 540, 1092, { size: 42, weight: 800, fill: '#fff' });
  });
  panel(70, 1165, 940, 270, t, 31.9, () => {
    g.fillStyle = '#fff'; rr(g, 100, 1192, 216, 216, 20); g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(I.qr_group, 108, 1200, 200, 200); g.imageSmoothingEnabled = true;
    text(g, 'JOIN GRUP', 350, 1228, { size: 50, fill: silver, align: 'left' });
    text(g, 'BABEH CELL!', 350, 1286, { size: 50, fill: silver, align: 'left' });
    text(g, 'chat.whatsapp.com/', 350, 1346, { size: 33, weight: 700, fill: '#fff', align: 'left' });
    text(g, 'H4rhh8KTTG9HfQmtvax6r5', 350, 1392, { size: 40, weight: 800, fill: '#fff', align: 'left', maxW: 630 });
  });
  // the mascot signs off from the bottom edge
  const up = outBack(prog(t, 32.2, 0.5), 1.4);
  if (t >= 32.2) {
    const o = { x: 240, y: 2555 + (1 - up) * 500, h: 1100, sway: Math.sin(onTwos(t) * 3) * 0.006, breathe: Math.abs(Math.sin(onTwos(t) * 3)) * 0.003, crop: 0.55 };
    drawChar(g, I.thumbs, o);
  }
  const bub = pop(t, 32.8);
  if (bub) {
    g.save(); g.translate(730, 1660); g.scale(bub, bub); g.rotate(-0.025);
    g.fillStyle = '#fff'; rr(g, -285, -130, 570, 260, 60); g.fill();
    g.beginPath(); g.moveTo(-270, 20); g.lineTo(-360, 80); g.lineTo(-240, 88); g.fill();
    text(g, 'KUOTA SEKARAT?', 0, -46, { font: 'Bangers', weight: 400, size: 72, fill: '#111218' });
    text(g, 'BABEH CELL AJA!', 0, 46, { font: 'Bangers', weight: 400, size: 82, fill: '#c4071f' });
    g.restore();
  }
  for (let i = 0; i < 10; i++) { const p = (t * 0.8 + rnd(i)) % 1; sparkle(g, 120 + rnd(i + 1) * 840, 130 + rnd(i + 2) * 520, 26 * Math.sin(p * Math.PI), '#eef2fa', 0.8); }
  flash(t, 30.2, 0.3);
}

const SCENES = [[0, s1], [4.0, s2], [9.6, s3], [14.6, s4], [18.2, s5], [26.0, s6], [30.2, s7]];
export const DURATION = 37.5;
function frame(t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high';
  let i = SCENES.length - 1; while (t < SCENES[i][0]) i--;
  g.save(); SCENES[i][1](t); g.restore();
  header(t); footer(t);
  if (t > DURATION - 0.25) { g.fillStyle = `rgba(0,0,0,${prog(t, DURATION - 0.25, 0.25)})`; g.fillRect(0, 0, W, H); }
}
window.__frame = frame;
window.__jpeg = (t, q = 0.94) => { frame(t); return document.getElementById('c').toDataURL('image/jpeg', q); };
frame(0);
window.__ready = true;
