// "Pesan yang Nggak Terkirim": 30 detik, 10 adegan. u = waktu lokal adegan (detik).
'use strict';
const DUR = 30;
const NAVY = '#0b1830', GOLD = '#d9ab55', CREAM = '#f6efdf';
const SERIF = '"Playfair Display"';

// ---------- rig gerak halus tiap karakter (koordinat 0..1 pada gambar) ----------
const rigNaraSedih = (u, k = 1) => ({
  t: u, breath: 0.0022 * Math.sin(u * 1.9),
  wind: [
    { c: [0.88, 0.37], r: [0.24, 0.16], amp: 0.030 * k, speed: 3.1, wave: 8 },
    { c: [0.5, 0.88], r: [0.7, 0.18], amp: 0.010 * k, speed: 2.4, wave: 6, phase: 1.7 },
  ],
  bones: [{ pivot: [0.43, 0.17], c: [0.43, 0.08], r: [0.3, 0.09], angle: 0.022 * Math.sin(u * 0.9) }],
});
const rigNaraSenang = (u, k = 1) => ({
  t: u, breath: 0.003 * Math.sin(u * 2.3),
  wind: [
    { c: [0.8, 0.19], r: [0.38, 0.15], amp: 0.036 * k, speed: 5.0, wave: 11 },
    { c: [0.55, 0.77], r: [0.55, 0.22], amp: 0.018 * k, speed: 3.8, wave: 8, phase: 2 },
    { c: [0.74, 0.5], r: [0.16, 0.1], amp: 0.014 * k, speed: 4.4, wave: 8, phase: 4 },
  ],
  bones: [{ pivot: [0.52, 0.25], c: [0.76, 0.28], r: [0.2, 0.09], angle: 0.045 * Math.sin(u * 2.6) }],
});
const rigWajahSedih = (u) => ({
  t: u, breath: 0.0035 * Math.sin(u * 2.1),
  wind: [{ c: [0.13, 0.42], r: [0.1, 0.14], amp: 0.010, speed: 2.6, wave: 8 }],
  bones: [{ pivot: [0.5, 0.62], c: [0.43, 0.32], r: [0.42, 0.3], angle: 0.014 * Math.sin(u * 1.1) }],
});
const rigWajahSenang = (u) => ({
  t: u, breath: 0.004 * Math.sin(u * 2.6),
  wind: [
    { c: [0.9, 0.5], r: [0.3, 0.24], amp: 0.026, speed: 4.2, wave: 9 },
    { c: [0.74, 0.3], r: [0.18, 0.18], amp: 0.008, speed: 3.4, wave: 8, phase: 2 },
  ],
  bones: [{ pivot: [0.45, 0.62], c: [0.42, 0.3], r: [0.34, 0.26], angle: 0.02 * Math.sin(u * 1.7) }],
});
const rigKurir = (u, k = 1) => ({
  t: u, breath: 0.002 * Math.sin(u * 2.4),
  wind: [
    { c: [0.82, 0.41], r: [0.22, 0.13], amp: 0.020 * k, speed: 9, wave: 10 },
    { c: [0.27, 0.36], r: [0.17, 0.1], amp: 0.016 * k, speed: 10, wave: 10, phase: 2 },
    { c: [0.14, 0.31], r: [0.13, 0.09], amp: 0.030 * k, speed: 12, wave: 12, phase: 1 },
    { c: [0.69, 0.07], r: [0.14, 0.08], amp: 0.008 * k, speed: 8, wave: 9, phase: 3 },
  ],
});

// ---------- suara: gerak bibir & subtitle (data dari voice.js) ----------
let NOW = 0; // waktu video yang sedang digambar
// Letak mulut di tiap gambar: x,y (pecahan gambar), w = setengah lebar, a = kemiringan (rad),
// d = kedalaman saat terbuka, mode 1 = mulut gambar tertutup, 2 = mulut gambar terbuka.
const MOUTHS = {
  nara_sedih: { who: 'nara', x: 0.4046, y: 0.1437, w: 0.0198, a: 0.0, d: 0.95, mode: 1 },
  wajah_sedih: { who: 'nara', x: 0.3745, y: 0.5038, w: 0.040, a: -0.07, d: 0.85, mode: 1 },
  nara_senang: { who: 'nara', x: 0.311, y: 0.094, w: 0.0235, a: 0.04, d: 1.1, mode: 2 },
  wajah_senang: { who: 'nara', x: 0.2446, y: 0.404, w: 0.0648, a: 0.155, d: 0.85, mode: 2 },
  kurir_lompat: { who: 'kurir', x: 0.6636, y: 0.1606, w: 0.0262, a: 0.40, d: 1.0, mode: 2 },
  kurir_beri: { who: 'kurir', x: 0.5528, y: 0.1224, w: 0.037, a: -0.28, d: 0.85, mode: 1 },
  ibu: { who: 'ibu', x: 0.4478, y: 0.3525, w: 0.048, a: 0.243, d: 0.75, mode: 1 },
};
function mouth(name) {
  const m = MOUTHS[name];
  const v = window.VOICE.find((l) => l.who === m.who && NOW >= l.t - 0.1 && NOW < l.t + l.dur + 0.1);
  if (!v) return undefined;
  const k = Math.max(0, (NOW - v.t) * 60), i = Math.floor(k);
  let open = lerp(v.env[i] ?? 0, v.env[i + 1] ?? 0, k - i);
  // mulut gambar yang sudah terbuka kembali ke bentuk aslinya saat diam
  if (m.mode === 2) open = lerp(1, open, Math.min(seg(NOW, v.t - 0.1, v.t), 1 - seg(NOW, v.t + v.dur, v.t + v.dur + 0.1)));
  return { ...m, open };
}

const WHO = { nara: ['Nara', '#ffb3c1'], kurir: ['Kurir 4U', '#ffd477'], ibu: ['Ibu', '#a8e6cf'] };
/** Subtitle: kata menyala mengikuti suara. */
function subtitles(ctx, t) {
  for (const v of window.VOICE) {
    if (v.sub == null) continue;
    const next = window.VOICE.find((o) => o.sub != null && o.t > v.t);
    const stop = Math.min(v.t + v.dur + 0.32, next ? next.t - 0.08 : 99); // jangan menumpuk dengan baris berikutnya
    const a = Math.min(seg(t, v.t - 0.08, v.t + 0.18), 1 - seg(t, stop - 0.22, stop));
    if (a <= 0) continue;
    ctx.save();
    ctx.font = '700 46px Poppins';
    const space = ctx.measureText(' ').width, rows = [[]];
    let w = 0;
    for (const [text, from, to] of v.words) {
      const ww = ctx.measureText(text).width;
      if (rows[rows.length - 1].length && w + space + ww > 880) { rows.push([]); w = 0; }
      w += (rows[rows.length - 1].length ? space : 0) + ww;
      rows[rows.length - 1].push({ text, from, to, ww });
    }
    const widths = rows.map((r) => r.reduce((sum, x) => sum + x.ww, space * (r.length - 1)));
    const bw = Math.max(...widths, 300) + 80, bh = rows.length * 62 + 44;
    const sc = 0.85 + 0.15 * eBack(clamp(a));
    ctx.translate(W / 2, v.sub); ctx.scale(sc, sc); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,16,36,.86)'; rrect(ctx, -bw / 2, -bh / 2, bw, bh, 34); ctx.fill();
    ctx.strokeStyle = 'rgba(217,171,85,.9)'; ctx.lineWidth = 3; ctx.stroke();
    const [name, color] = WHO[v.who];
    ctx.font = '800 30px Poppins';
    const nw = ctx.measureText(name).width + 44;
    ctx.fillStyle = color; rrect(ctx, -bw / 2 + 26, -bh / 2 - 28, nw, 50, 25); ctx.fill();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = NAVY; ctx.fillText(name, -bw / 2 + 48, -bh / 2 - 2);
    ctx.font = '700 46px Poppins';
    const local = t - v.t;
    rows.forEach((r, i) => {
      let x = -widths[i] / 2;
      const y = -bh / 2 + 56 + i * 62;
      for (const word of r) {
        const said = local >= word.from - 0.04, now = said && local < word.to + 0.06;
        ctx.fillStyle = now ? '#ffd477' : said ? '#fff' : 'rgba(255,255,255,.4)';
        ctx.fillText(word.text, x, y - (now ? 4 : 0));
        x += word.ww + space;
      }
    });
    ctx.restore();
  }
}

/** Tanda reaksi ala anime ("!?"). */
function reaction(ctx, x, y, text, a, fade, t) {
  if (a <= 0 || fade <= 0) return;
  ctx.save();
  ctx.translate(x + Math.sin(t * 38) * 9 * (1 - a), y);
  ctx.rotate(-0.16);
  const sc = eBack(clamp(a)) * (1 + 0.03 * Math.sin(t * 9));
  ctx.scale(sc, sc);
  ctx.globalAlpha = fade;
  ctx.font = `italic 800 180px ${SERIF}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.strokeStyle = NAVY; ctx.lineWidth = 20; ctx.strokeText(text, 0, 0);
  ctx.fillStyle = '#ffd477'; ctx.fillText(text, 0, 0);
  ctx.restore();
}

// ---------- elemen UI ----------
function bubble(ctx, o) {
  const { x, y, text, status, side = 'right', p, t = 0, alpha = 1 } = o;
  if (p <= 0 || alpha <= 0) return;
  ctx.save();
  ctx.font = '600 46px Poppins';
  const lines = Array.isArray(text) ? text : [text];
  const tw = Math.max(...lines.map((s) => ctx.measureText(s).width), 290);
  const w = tw + 76, h = 58 + lines.length * 62 + (status ? 50 : 0);
  ctx.translate(x, y);
  const s = 0.6 + 0.4 * eBack(clamp(p));
  ctx.scale(s, s);
  ctx.globalAlpha = clamp(p * 3) * alpha;
  const bx = side === 'right' ? -w : 0;
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 12;
  ctx.fillStyle = status === 'failed' ? '#ffe9e6' : '#fffaf0';
  rrect(ctx, bx, 0, w, h, side === 'right' ? [44, 44, 10, 44] : [44, 44, 44, 10]);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = NAVY; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  lines.forEach((ln, i) => ctx.fillText(ln, bx + 38, 62 + i * 62));
  if (status) {
    const sy = h - 40, col = status === 'failed' ? '#d63c31' : status === 'sent' ? '#1a86d8' : '#7d8496';
    ctx.font = '600 30px Poppins'; ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.textAlign = 'right';
    const label = { sending: 'Mengirim…', failed: 'Gagal terkirim', sent: 'Terkirim' }[status];
    const rx = bx + w - 34;
    ctx.fillText(label, rx, sy);
    const ix = rx - ctx.measureText(label).width - 30;
    if (status === 'sending') {
      ctx.beginPath(); ctx.arc(ix, sy, 13, t * 7, t * 7 + 4.4); ctx.stroke();
    } else if (status === 'failed') {
      ctx.beginPath(); ctx.arc(ix, sy, 17, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '800 26px Poppins'; ctx.fillText('!', ix, sy + 2);
    } else {
      for (const dx of [-24, -6]) {
        ctx.beginPath(); ctx.moveTo(ix + dx, sy); ctx.lineTo(ix + dx + 9, sy + 10); ctx.lineTo(ix + dx + 27, sy - 11); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function signalBars(ctx, x, y, n, alpha) {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 14;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < n ? '#fff' : 'rgba(255,255,255,.22)';
    rrect(ctx, x + i * 30, y - (i + 1) * 17, 20, (i + 1) * 17, 6); ctx.fill();
  }
  if (n === 0) {
    ctx.strokeStyle = '#ff5a4d'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 8, y - 66); ctx.lineTo(x + 32, y - 30); ctx.moveTo(x + 32, y - 66); ctx.lineTo(x - 8, y - 30); ctx.stroke();
  }
  ctx.restore();
}

function wifiArcs(ctx, x, y, u, rgb, maxR, alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const f = (((u * 0.8 + i / 4) % 1) + 1) % 1;
    const r = 40 + f * maxR;
    ctx.strokeStyle = `rgba(${rgb},${(1 - f) * alpha})`;
    ctx.lineWidth = 12 * (1 - f) + 3;
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI * 0.75, -Math.PI * 0.25); ctx.stroke();
  }
  ctx.restore();
}

/** Benang cahaya emas dari titik asal ke ujung-ujung kota. */
function threads(ctx, t, from, ends, progress, alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ends.forEach((e, i) => {
    const p = clamp(progress * 1.5 - i * 0.07);
    if (p <= 0) return;
    const lift = 220 + 90 * hash(i + 5);
    const pts = [from,
      [lerp(from[0], e[0], 0.25), Math.min(from[1], e[1]) - lift],
      [lerp(from[0], e[0], 0.75) + 30 * Math.sin(t * 1.3 + i), Math.min(from[1], e[1]) - lift * 0.6 + 26 * Math.cos(t * 1.6 + i * 2)],
      e];
    const path = new Path2D();
    for (let k = 0; k <= 40; k++) {
      const q = bezier(pts, (k / 40) * p);
      k ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]);
    }
    for (const [w, a] of [[16, 0.10], [7, 0.24], [2.6, 0.85]]) {
      ctx.lineWidth = w; ctx.strokeStyle = `rgba(255,208,120,${a * alpha})`; ctx.stroke(path);
    }
    const d = (t * 0.55 + i * 0.173) % 1;
    if (d < p) { const q = bezier(pts, d); glow(ctx, q[0], q[1], 40, '255,230,170', alpha); }
    if (p >= 1) sparkle(ctx, e[0], e[1], 22 + 8 * Math.sin(t * 5 + i), alpha * 0.9);
  });
  ctx.restore();
}

function pattern(ctx, t, rgb, a) {
  ctx.save();
  ctx.strokeStyle = `rgba(${rgb},${a})`; ctx.lineWidth = 2;
  const g = 180, off = (t * 14) % g;
  for (let y = -g; y < H + g; y += g) {
    for (let x = -g; x < W + g; x += g) {
      ctx.save(); ctx.translate(x + off, y + off * 0.6);
      ctx.strokeRect(-48, -48, 96, 96);
      ctx.rotate(Math.PI / 4); ctx.strokeRect(-48, -48, 96, 96);
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function lantern(ctx, x, len, s, t, ph) {
  ctx.save();
  ctx.translate(x, -20);
  ctx.rotate(0.07 * Math.sin(t * 1.5 + ph));
  ctx.strokeStyle = '#b98a37'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
  ctx.translate(0, len); ctx.scale(s, s);
  glow(ctx, 0, 62, 110, '255,190,90', 0.35 + 0.08 * Math.sin(t * 4 + ph));
  ctx.fillStyle = '#c99a44';
  ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.lineTo(34, 30); ctx.lineTo(-34, 30); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-34, 30); ctx.lineTo(34, 30); ctx.lineTo(24, 96); ctx.lineTo(-24, 96); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe2a0';
  for (const dx of [-17, 0, 17]) { rrect(ctx, dx - 6, 40, 12, 46, 6); ctx.fill(); }
  ctx.fillStyle = '#c99a44';
  ctx.beginPath(); ctx.moveTo(-24, 96); ctx.lineTo(24, 96); ctx.lineTo(0, 126); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function waIcon(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y); ctx.scale(r / 50, r / 50);
  ctx.fillStyle = '#25d366'; ctx.beginPath(); ctx.arc(0, 0, 50, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 30, Math.PI * 0.8, Math.PI * 0.68 + Math.PI * 2); ctx.lineTo(-31, 31); ctx.closePath(); ctx.stroke();
  ctx.lineCap = 'round'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-9, -11); ctx.quadraticCurveTo(-9, 10, 12, 11); ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(-10, -11); ctx.lineTo(-8, -7); ctx.moveTo(9, 11); ctx.lineTo(13, 11); ctx.stroke();
  ctx.restore();
}

function serviceIcon(ctx, kind, x, y, t) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = NAVY; ctx.strokeStyle = NAVY; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'signal') {
    for (let i = 0; i < 4; i++) {
      const h = (i + 1) * 17 * (0.9 + 0.1 * Math.sin(t * 6 - i));
      rrect(ctx, -44 + i * 24, 36 - h, 17, h, 5); ctx.fill();
    }
  } else if (kind === 'wifi') {
    ctx.lineWidth = 11;
    [22, 42, 62].forEach((r, i) => {
      ctx.globalAlpha = 0.55 + 0.45 * Math.max(0, Math.sin(t * 5 - i));
      ctx.beginPath(); ctx.arc(0, 30, r, -Math.PI * 0.76, -Math.PI * 0.24); ctx.stroke();
    });
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(0, 30, 9, 0, 7); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(12, -48); ctx.lineTo(-30, 8); ctx.lineTo(-2, 8); ctx.lineTo(-12, 48); ctx.lineTo(32, -10); ctx.lineTo(4, -10); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** Logo di atas panel krem (huruf navy-nya tidak terbaca di latar gelap). */
function logoPlate(ctx, cx, cy, w, a = 1) {
  const img = IMG.logo, h = (w * img.height) / img.width;
  ctx.save(); ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 24;
  ctx.fillStyle = CREAM; rrect(ctx, cx - w / 2 - 22, cy - h / 2 - 16, w + 44, h + 32, 28); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  ctx.restore();
}

// ---------- adegan ----------
const PHONE = { x: 500 + (0.25 - 0.5) * 711, y: 1830 - 1250 + 0.23 * 1250 };

function s1(ctx, u) { // senja, pesan diketik
  const e = eInOut(seg(u, -0.3, 3.0));
  const cam = camera(lerp(1.2, 1.05, e) + 0.008 * u, lerp(50, -10, e), lerp(-150, 0, e));
  layer(ctx, () => backdrop('bg', cam, 0.55, 1.12, { tint: [1.03, 0.98, 0.95], tintAmt: 0.5 }));
  const sun = cam(822, 925, 0.55);
  glow(ctx, sun.x, sun.y, 420, '255,176,80', 0.34 + 0.05 * Math.sin(u * 1.4));
  motes(ctx, u, { n: 36, rgb: '255,196,110', vy: -26, size: 3, alpha: 0.6, seed: 2 });
  const p = cam(430, 1840, 1);
  layer(ctx, () => sprite('nara_sedih', {
    x: p.x, y: p.y, h: 1190 * p.z, ...rigNaraSedih(u), mouth: mouth('nara_sedih'),
    tint: [1.0, 0.82, 0.74], tintAmt: 0.55, bright: 0.94,
    rim: [0.95, 0.52, 0.18], rimDir: [0.020, -0.004],
  }));
  motes(ctx, u, { n: 16, rgb: '255,214,140', vy: -55, size: 6, alpha: 0.45, seed: 7 });
  vignette(ctx, 0.5);
  caption(ctx, u, [
    { text: 'Kairo, senja hari.', size: 80, font: `italic 800 80px ${SERIF}` },
    { text: 'Ribuan kilometer dari rumah.', size: 44, gap: 1.6, color: '#ffe6b8' },
  ], { y: 290, t0: 0.3, t1: 3.2 });
  const msg = 'Bu, aku kangen…';
  const typed = msg.slice(0, Math.round(seg(u, 1.2, 2.5) * msg.length));
  bubble(ctx, { x: 1030, y: 540, text: typed || ' ', status: u > 2.6 ? 'sending' : null, p: seg(u, 0.95, 1.4), t: u });
}

function s2(ctx, u) { // gagal terkirim, dunia kehilangan warna
  const drain = eInOut(seg(u, 0.8, 1.9));
  const cam = camera(lerp(1.04, 1.13, eSine(seg(u, 0, 3.3))), 0, 0);
  const hit = seg(u, 0.75, 1.25);
  const shake = u > 0.75 && u < 1.3 ? Math.sin(u * 70) * 12 * (1 - hit) : 0;
  const look = { sat: 1 - drain * 0.95, bright: 1 - drain * 0.22, tint: [0.80, 0.90, 1.12], tintAmt: drain * 0.8 };
  layer(ctx, () => backdrop('bg_blur', cam, 0.5, 1.2, { ...look, bright: 0.85 - drain * 0.35 }));
  motes(ctx, u, { n: 46, rgb: '196,206,224', vy: 46, size: 3.4, alpha: 0.55 * drain, seed: 11, add: false });
  const p = cam(620, 1975, 1);
  layer(ctx, () => sprite('wajah_sedih', {
    x: p.x, y: p.y, h: 1500 * p.z, ...rigWajahSedih(u), ...look, mouth: mouth('wajah_sedih'),
    rim: [lerp(0.8, 0.22, drain), lerp(0.45, 0.35, drain), lerp(0.2, 0.6, drain)], rimDir: [0.016, -0.004],
  }));
  if (u > 0.75) {
    const r = eOut(seg(u, 0.75, 1.9)) * 1500;
    ctx.save(); ctx.strokeStyle = `rgba(190,205,235,${0.7 * (1 - seg(u, 0.75, 1.9))})`; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(800, 500, r, 0, 7); ctx.stroke(); ctx.restore();
  }
  shade(ctx, 1240, H, 'rgba(4,8,20,0)', 'rgba(4,8,20,.93)');
  vignette(ctx, 0.5 + 0.25 * drain);
  signalBars(ctx, 920, 150, 4 - Math.round(seg(u, 0.1, 0.85) * 4), 1);
  bubble(ctx, { x: 1030 + shake, y: 230, text: 'Bu, aku kangen…', status: u > 0.75 ? 'failed' : 'sending', p: 1, t: u });
  reaction(ctx, 170, 660, '!?', seg(u, 0.86, 1.16), 1 - seg(u, 2.0, 2.3), u);
}

const GRAY = { sat: 0.07, bright: 0.66, tint: [0.78, 0.88, 1.12], tintAmt: 0.75 };

function s3(ctx, u) { // kurir datang
  const land = seg(u, 1.3, 2.1);
  const sh = u > 1.3 ? Math.sin(u * 55) * 22 * Math.pow(1 - land, 2) : 0;
  const cam = camera(1.07 + 0.05 * eOut(land), lerp(36, -30, eSine(seg(u, 0, 3.3))) + sh, sh * 0.6);
  layer(ctx, () => backdrop('bg', cam, 0.6, 1.12, GRAY));
  motes(ctx, u, { n: 40, rgb: '190,202,222', vy: 40, size: 3, alpha: 0.5, seed: 11, add: false });
  const n = cam(190, 1800, 1);
  layer(ctx, () => sprite('nara_sedih', {
    x: n.x, y: n.y, h: 640 * n.z, ...rigNaraSedih(u), ...GRAY, mouth: mouth('nara_sedih'), bright: 0.75, rim: [0.6, 0.45, 0.2], rimDir: [0.03, -0.01],
  }));

  const path = [[1420, 180], [860, 140], [860, 1230], [630, 1060]];
  const at = (v) => {
    const k = eOut(seg(v, 0.15, 1.45));
    const q = bezier(path, k);
    const bob = Math.sin(v * 3.2) * 16 * seg(v, 1.2, 1.8);
    return { x: q[0] + sh, y: q[1] + bob + sh * 0.6, h: lerp(380, 1130, eOut(seg(v, 0.15, 1.6))) * (1 + 0.012 * Math.max(0, v - 1.4)), rot: lerp(-0.34, 0.02, k) + 0.012 * Math.sin(v * 2.1), k };
  };
  const c = at(u);
  // jejak cahaya: pita meruncing dari posisi sebelumnya
  const trail = 1 - seg(u, 1.2, 2.1);
  if (trail > 0 && u > 0.2) {
    const pts = [];
    for (let i = 0; i <= 40; i++) pts.push(at(u - i * 0.015));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [width, alpha] of [[230, 0.16], [120, 0.26], [40, 0.6]]) {
      const left = [], right = [];
      pts.forEach((p, i) => {
        const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
        const dx = o.x - q.x, dy = o.y - q.y, l = Math.hypot(dx, dy) || 1;
        const w = (width / 2) * Math.pow(1 - i / 40, 1.3);
        left.push([p.x - (dy / l) * w, p.y + (dx / l) * w]);
        right.push([p.x + (dy / l) * w, p.y - (dx / l) * w]);
      });
      const tail = pts[pts.length - 1];
      const g = ctx.createLinearGradient(pts[0].x, pts[0].y, tail.x, tail.y);
      g.addColorStop(0, `rgba(255,206,110,${alpha * trail})`);
      g.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      [...left, ...right.reverse()].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.fill();
    }
    ctx.restore();
  }
  // garis kecepatan ala anime
  const sp = seg(u, 0.15, 0.4) * (1 - seg(u, 1.15, 1.55));
  if (sp > 0) {
    ctx.save(); ctx.fillStyle = '#fff';
    const step = Math.floor(u * 30);
    for (let i = 0; i < 70; i++) {
      const an = hash(i + step * 71) * Math.PI * 2;
      const r0 = 560 + hash(i * 3 + step) * 480, w = 0.004 + hash(i + 9) * 0.008;
      ctx.globalAlpha = sp * (0.12 + hash(i * 7 + step) * 0.45);
      ctx.beginPath();
      ctx.moveTo(c.x + Math.cos(an) * r0, c.y + Math.sin(an) * r0);
      ctx.lineTo(c.x + Math.cos(an - w) * 1900, c.y + Math.sin(an - w) * 1900);
      ctx.lineTo(c.x + Math.cos(an + w) * 1900, c.y + Math.sin(an + w) * 1900);
      ctx.fill();
    }
    ctx.restore();
  }
  glow(ctx, c.x, c.y, c.h * 0.75, '255,190,90', 0.30);
  layer(ctx, () => {
    const fast = 1 - seg(u, 0.75, 1.3);
    if (fast > 0) for (let i = 4; i >= 1; i--) {
      const g = at(u - i * 0.055);
      sprite('kurir_lompat', { x: g.x, y: g.y, h: g.h, rot: g.rot, anchor: [0.5, 0.5], fill: [1.0, 0.76, 0.34], fillAmt: 0.85, alpha: (0.34 - i * 0.06) * fast });
    }
    sprite('kurir_lompat', { x: c.x, y: c.y, h: c.h, rot: c.rot, anchor: [0.5, 0.5], mouth: mouth('kurir_lompat'), ...rigKurir(u, 1.4 - seg(u, 1.2, 2.4) * 0.5), rim: [1.0, 0.74, 0.32], rimDir: [-0.012, -0.010] });
  });
  petals(ctx, u, { n: 16, vy: 90, vx: -260, alpha: seg(u, 0.8, 1.4) * 0.85 });
  if (u > 1.3) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const r = eOut(seg(u, 1.3, 2.0));
    ctx.strokeStyle = `rgba(255,214,140,${1 - r})`; ctx.lineWidth = 30 * (1 - r) + 2;
    ctx.beginPath(); ctx.arc(c.x, c.y, 200 + r * 1000, 0, 7); ctx.stroke(); ctx.restore();
  }
  shade(ctx, 620, 0, 'rgba(4,8,20,0)', 'rgba(4,8,20,.8)');
  vignette(ctx, 0.55);
  caption(ctx, u, [
    { text: 'Tenang…', font: `italic 700 66px ${SERIF}`, size: 66 },
    { text: '4U datang!', font: `italic 800 140px ${SERIF}`, size: 140, gap: 0.95, color: '#ffd477' },
  ], { y: 230, t0: 1.25, t1: 3.2, stagger: 0.2 });
}

function s4(ctx, u) { // bola sinyal
  const e = eInOut(seg(u, -0.2, 2.6));
  const cam = camera(1.02 + 0.16 * e, -50 * e, 50 * e);
  layer(ctx, () => backdrop('bg_blur', cam, 0.5, 1.18, { ...GRAY, bright: 0.5 }));
  motes(ctx, u, { n: 30, rgb: '190,202,222', vy: 30, size: 3, alpha: 0.4, seed: 11, add: false });
  const p = cam(630, 2270, 1), h = 1560 * p.z, w = (h * 418) / 1007;
  const ox = p.x + (0.2 - 0.5) * w, oy = p.y - h + 0.263 * h;
  const power = eIn(seg(u, 0.3, 2.45));
  glow(ctx, ox, oy, 330 + 250 * power, '255,184,80', 0.45);
  layer(ctx, () => sprite('kurir_beri', {
    x: p.x, y: p.y, h, t: u, breath: 0.002 * Math.sin(u * 2.5),
    wind: [{ c: [0.6, 0.06], r: [0.34, 0.07], amp: 0.008, speed: 4, wave: 9 }],
    rim: [1.0, 0.72, 0.3], rimDir: [-0.02, -0.004],
  }));
  wifiArcs(ctx, ox, oy, u, '255,214,130', 520, seg(u, 0.3, 0.8));
  glow(ctx, ox, oy, 90 + 30 * Math.sin(u * 8) + 1700 * Math.pow(power, 2.4), '255,226,160', 0.95);
  sparkle(ctx, ox, oy, 110 + 26 * Math.sin(u * 7) + 260 * power, 0.95);
  for (let i = 0; i < 14; i++) {
    const a = u * 2.2 + (i / 14) * Math.PI * 2, r = 120 + 40 * Math.sin(u * 3 + i);
    glow(ctx, ox + Math.cos(a) * r, oy + Math.sin(a) * r * 0.45, 24, '255,230,170', seg(u, 0.2, 0.7));
  }
  shade(ctx, 700, 0, 'rgba(4,8,20,0)', 'rgba(4,8,20,.75)');
  vignette(ctx, 0.55);
  caption(ctx, u, [
    { text: 'FREE TAUSIL', size: 44, color: '#ffd477', font: '800 44px Poppins' },
    { text: 'Pulsa masuk!', font: `italic 800 120px ${SERIF}`, size: 120, gap: 1.05 },
  ], { y: 270, t0: 0.45, t1: 2.35, stagger: 0.25 });
}

function s5(ctx, u) { // warna kembali
  const e = eOut(seg(u, 0.1, 2.6));
  const cam = camera(lerp(1.34, 1.04, e), lerp(-180, 0, e), lerp(-90, -10, e));
  const ph = cam(PHONE.x, PHONE.y, 1);
  const R = eInOut(seg(u, 0.1, 1.75)) * 2500;
  const reveal = [ph.x, ph.y, R, 1];
  layer(ctx, () => backdrop('bg', cam, 0.6, 1.12, { sat: 0.06, bright: 0.6, tint: GRAY.tint, tintAmt: 0.75, reveal }));
  const sun = cam(822, 925, 0.6);
  glow(ctx, sun.x, sun.y, 520, '255,184,90', 0.4 * seg(u, 0.7, 1.6));
  threads(ctx, u, [ph.x, ph.y], [[60, 660], [1010, 560], [180, 210], [930, 190], [20, 1180], [1060, 1100], [560, -30]], eInOut(seg(u, 0.45, 2.3)), 0.95);
  const n = cam(500, 1830, 1);
  layer(ctx, () => sprite('nara_senang', {
    x: n.x, y: n.y, h: 1250 * n.z, ...rigNaraSenang(u, 0.6 + 0.6 * seg(u, 0.1, 0.9)), reveal, mouth: mouth('nara_senang'),
    sat: 0.1, bright: 0.75, tint: GRAY.tint, tintAmt: 0.6,
    rim: [1.0, 0.68, 0.3], rimDir: [0.012, -0.004],
  }));
  glow(ctx, ph.x, ph.y, 280, '255,224,150', 0.85 * (1 - seg(u, 0.3, 1.6)) + 0.18);
  if (R > 10 && R < 2400) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,220,150,${0.7 * (1 - R / 2500)})`; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(ph.x, ph.y, R, 0, 7); ctx.stroke(); ctx.restore();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + u * 0.4;
      sparkle(ctx, ph.x + Math.cos(a) * R, ph.y + Math.sin(a) * R, 14 + 26 * hash(i), 0.7 * (1 - R / 2500));
    }
  }
  petals(ctx, u, { n: 54, vy: -240, vx: 90, alpha: seg(u, 0.4, 1.2) });
  shade(ctx, 640, 0, 'rgba(4,8,20,0)', 'rgba(4,8,20,.55)');
  vignette(ctx, 0.35);
  bubble(ctx, { x: 1030, y: 200, text: 'Bu, aku kangen…', status: 'sent', p: seg(u, 1.5, 1.95), t: u });
}

function s6(ctx, u) { // ibu di rumah
  const e = eSine(seg(u, -0.3, 3.6));
  const cam = camera(lerp(1.03, 1.13, e), lerp(-10, 30, e), lerp(10, -60, e));
  layer(ctx, () => backdrop('ibu', cam, 1, 1.06, { breath: 0.0008 * Math.sin(u * 2), t: u, mouth: mouth('ibu') }));
  const ph = cam(688, 862, 1), lamp = cam(70, 690, 1);
  glow(ctx, lamp.x, lamp.y, 380, '255,190,100', 0.26 + 0.03 * Math.sin(u * 3));
  const p = eInOut(seg(u, -0.1, 0.65));
  const curve = [[1150, 120], [700, 60], [1040, 700], [ph.x, ph.y]];
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const fade = 1 - seg(u, 0.9, 1.6);
  for (const [w, a] of [[18, 0.12], [8, 0.3], [3, 0.9]]) {
    ctx.beginPath();
    for (let k = 0; k <= 50; k++) { const q = bezier(curve, (k / 50) * p); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
    ctx.lineWidth = w; ctx.strokeStyle = `rgba(255,210,125,${a * fade})`; ctx.stroke();
  }
  ctx.restore();
  const head = bezier(curve, p);
  sparkle(ctx, head[0], head[1], 70, fade);
  wifiArcs(ctx, ph.x, ph.y, u, '255,214,130', 260, seg(u, 0.55, 0.7) * (1 - seg(u, 1.2, 1.8)));
  motes(ctx, u, { n: 30, rgb: '255,208,140', vy: -30, size: 3.4, alpha: 0.65, seed: 5 });
  vignette(ctx, 0.42);
  const a = eOut(seg(u, 0.1, 0.6));
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8,16,36,.72)'; rrect(ctx, 56, 150 - 20 * (1 - a), 520, 92, 46); ctx.fill();
  ctx.fillStyle = '#ffd477'; ctx.beginPath(); ctx.arc(108, 196 - 20 * (1 - a), 14, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '600 38px Poppins'; ctx.textBaseline = 'middle';
  ctx.fillText('Di rumah, Indonesia', 144, 198 - 20 * (1 - a));
  ctx.restore();
  bubble(ctx, { x: 60, y: 1390, side: 'left', text: ['Ibu juga kangen, Nak.', 'Jaga kesehatan ya.'], p: seg(u, 0.6, 1.0), t: u });
}

function s7(ctx, u) { // senyum Nara
  const e = eSine(seg(u, -0.3, 2.8));
  const cam = camera(lerp(1.05, 1.14, e), 0, -20 * e);
  layer(ctx, () => backdrop('bg_blur', cam, 0.45, 1.2, { bright: 1.04, sat: 1.1 }));
  glow(ctx, 900, 620, 800, '255,178,90', 0.42);
  motes(ctx, u, { n: 26, rgb: '255,222,160', vy: -40, size: 11, alpha: 0.35, seed: 9 });
  const p = cam(510, 1975, 1);
  layer(ctx, () => sprite('wajah_senang', {
    x: p.x, y: p.y, h: 1500 * p.z, ...rigWajahSenang(u), mouth: mouth('wajah_senang'), rim: [1.0, 0.66, 0.26], rimDir: [-0.014, -0.006],
  }));
  petals(ctx, u + 3, { n: 26, vy: -120, vx: 210, alpha: 0.9 });
  [[170, 600], [930, 470], [860, 1130], [140, 1060]].forEach(([x, y], i) =>
    sparkle(ctx, x, y, 46 * Math.max(0, Math.sin(u * 3.4 + i * 1.9)), 0.9));
  shade(ctx, 1220, H, 'rgba(4,8,20,0)', 'rgba(4,8,20,.9)');
  shade(ctx, 560, 0, 'rgba(4,8,20,0)', 'rgba(4,8,20,.72)');
  vignette(ctx, 0.3);
  caption(ctx, u, [
    { text: 'Yang jauh,', font: `italic 700 86px ${SERIF}`, size: 86 },
    { text: 'jadi dekat.', font: `italic 800 126px ${SERIF}`, size: 126, gap: 1.12, color: '#ffd477' },
  ], { y: 210, t0: 0.3, t1: 2.6, stagger: 0.35 });
}

function s8(ctx, u) { // layanan
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#132a52'); g.addColorStop(0.6, NAVY); g.addColorStop(1, '#060d1d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  pattern(ctx, u, '217,171,85', 0.10);
  glow(ctx, 540, 320, 700, '217,171,85', 0.20);
  motes(ctx, u, { n: 30, rgb: '255,212,130', vy: -50, size: 3, alpha: 0.6, seed: 13 });
  caption(ctx, u, [
    { text: 'Semua beres di', font: `italic 700 62px ${SERIF}`, size: 62 },
    { text: '4U GROUP', font: `800 132px ${SERIF}`, size: 132, gap: 1.05, color: '#ffd477' },
  ], { y: 250, t0: 0.05, stagger: 0.12 });
  DATA.services.forEach((s, i) => {
    const a = eOut5(seg(u, 0.25 + i * 0.22, 0.95 + i * 0.22));
    if (a <= 0) return;
    const y = 540 + i * 250 + Math.sin(u * 2 + i * 1.7) * 6, x = 60 + (1 - a) * (i % 2 ? -1100 : 1100);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
    ctx.fillStyle = CREAM; rrect(ctx, x, y, 960, 214, 40); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = GOLD; ctx.lineWidth = 5; rrect(ctx, x + 10, y + 10, 940, 194, 32); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(x + 120, y + 107, 68, 0, 7); ctx.fill();
    serviceIcon(ctx, s.icon, x + 120, y + 107, u + i);
    ctx.fillStyle = NAVY; ctx.textBaseline = 'middle'; ctx.font = '800 48px Poppins';
    ctx.fillText(s.title, x + 218, y + 82);
    ctx.fillStyle = '#6a5a34'; ctx.font = '600 31px Poppins';
    ctx.fillText(s.sub, x + 218, y + 142);
    // kilau melintas
    const sh = seg(u, 1.15 + i * 0.16, 1.75 + i * 0.16);
    if (sh > 0 && sh < 1) {
      rrect(ctx, x, y, 960, 214, 40); ctx.clip();
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,214,130,.20)';
      const sx = x - 200 + sh * 1300;
      ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx + 90, y); ctx.lineTo(sx + 10, y + 214); ctx.lineTo(sx - 80, y + 214); ctx.fill();
    }
    ctx.restore();
  });
  const c = eOut(seg(u, 0.5, 1.2));
  layer(ctx, () => sprite('kurir_beri', {
    x: 850, y: 2010 + (1 - c) * 600, h: 730, t: u, mouth: mouth('kurir_beri'), breath: 0.003 * Math.sin(u * 2.6), rim: [1.0, 0.72, 0.3], rimDir: [-0.03, -0.006],
  }));
  logoPlate(ctx, 340, 1450 + (1 - c) * 60, 500, c);
}

function s9(ctx, u) { // daftar harga
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  pattern(ctx, u, '185,138,55', 0.13);
  const head = eOut5(seg(u, 0, 0.55));
  const lw = 420, lh = (lw * IMG.logo.height) / IMG.logo.width;
  ctx.save(); ctx.globalAlpha = head; ctx.drawImage(IMG.logo, (W - lw) / 2, 46 - (1 - head) * 120, lw, lh); ctx.restore();
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tx = (1 - head) * -900;
  ctx.fillStyle = NAVY; rrect(ctx, 170 + tx, 228, 740, 128, 64); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 6; rrect(ctx, 180 + tx, 238, 720, 108, 54); ctx.stroke();
  ctx.fillStyle = '#ffd477'; ctx.font = `italic 800 72px ${SERIF}`; ctx.fillText('Harga Pulsa', 540 + tx, 292);
  ctx.fillStyle = NAVY; ctx.font = '700 38px Poppins'; ctx.fillText('Murah & Free Tausil', 540 - tx, 398);
  const panel = eOut5(seg(u, 0.1, 0.7));
  const py = 446 + (1 - panel) * 1500;
  ctx.shadowColor = 'rgba(40,25,0,.35)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14;
  ctx.fillStyle = NAVY; rrect(ctx, 34, py, 1012, 1100, 40); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = GOLD; ctx.lineWidth = 5; rrect(ctx, 46, py + 12, 988, 1076, 32); ctx.stroke();
  ctx.fillStyle = 'rgba(217,171,85,.55)'; ctx.fillRect(539, py + 46, 3, 1008);
  const sweep = seg(u, 1.4, 3.4) * 12 - 0.5;
  DATA.prices.forEach(([nom, le, rp], i) => {
    const col = i < 11 ? 0 : 1, row = i % 11;
    const a = eOut(seg(u, 0.2 + row * 0.035 + col * 0.08, 0.6 + row * 0.035 + col * 0.08));
    if (a <= 0) return;
    const x = col ? 562 : 66, y = py + 82 + row * 94;
    const hot = Math.max(0, 1 - Math.abs(sweep - row));
    ctx.globalAlpha = a;
    ctx.fillStyle = `rgba(255,212,119,${(row % 2 ? 0.05 : 0.10) + hot * 0.22})`;
    rrect(ctx, x, y - 40, 452, 80, 18); ctx.fill();
    const dx = (1 - a) * (col ? 90 : -90);
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '600 36px Poppins'; ctx.fillText(`Pulsa ${nom}`, x + 18 + dx, y + 2);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd477'; ctx.font = '800 35px Poppins'; ctx.fillText(`${le} le / ${rp}`, x + 434 + dx, y + 2);
    ctx.globalAlpha = 1;
  });
  const f = eOut(seg(u, 0.8, 1.3));
  ctx.globalAlpha = f; ctx.textAlign = 'center';
  ctx.fillStyle = NAVY; ctx.font = '700 36px Poppins'; ctx.fillText('All Operator: We • Orange • Etisalat • Vodafone', 540, 1610 + (1 - f) * 30);
  ctx.fillStyle = '#7a5d22'; ctx.font = '600 32px Poppins'; ctx.fillText('Bayar via transfer, atau kami jemput (tausil)', 540, 1668 + (1 - f) * 30);
  ctx.restore();
}

function s10(ctx, u) { // penutup & kontak
  const g = ctx.createRadialGradient(540, 560, 60, 540, 900, 1400);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#ecdfc0');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  pattern(ctx, u, '185,138,55', 0.14);
  glow(ctx, 540, 360, 520, '255,214,130', 0.5);
  lantern(ctx, 62, 74, 0.9, u, 0); lantern(ctx, 1018, 40, 0.8, u, 2);
  petals(ctx, u, { n: 16, vy: 80, vx: 30, alpha: 0.65, colors: ['#c99a44', '#e4bf6c', '#b98a37'] });
  motes(ctx, u, { n: 28, rgb: '201,154,68', vy: -44, size: 3.4, alpha: 0.7, seed: 17, add: false });
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const logo = eBack(seg(u, 0.1, 0.8));
  const lw = 900 * (0.7 + 0.3 * logo) * (1 + 0.006 * Math.sin(u * 2)), lh = (lw * IMG.logo.height) / IMG.logo.width;
  ctx.globalAlpha = seg(u, 0.1, 0.4);
  ctx.drawImage(IMG.logo, 540 - lw / 2, 352 - lh / 2, lw, lh);
  const step = (t0, fn) => { const a = eOut5(seg(u, t0, t0 + 0.6)); if (a > 0) { ctx.save(); ctx.globalAlpha = clamp(a * 1.4); ctx.translate(0, (1 - a) * 70); fn(); ctx.restore(); } };
  step(0.4, () => {
    ctx.fillStyle = NAVY; rrect(ctx, 250, 552, 580, 104, 52); ctx.fill();
    ctx.fillStyle = '#ffd477'; ctx.font = '800 54px Poppins'; ctx.fillText('FREE TAUSIL', 540, 608);
    ctx.fillStyle = NAVY; ctx.font = '700 40px Poppins'; ctx.fillText(DATA.area, 540, 704);
  });
  step(0.6, () => { ctx.fillStyle = '#8a6a26'; ctx.font = `italic 800 52px ${SERIF}`; ctx.fillText('Chat admin sekarang', 540, 796); });
  DATA.wa.forEach((num, i) => step(0.75 + i * 0.15, () => {
    const y = 848 + i * 142, pulse = 1 + 0.018 * Math.max(0, Math.sin(u * 4 - i * 1.4));
    ctx.translate(540, y + 60); ctx.scale(pulse, pulse); ctx.translate(-540, -y - 60);
    ctx.shadowColor = 'rgba(60,40,0,.28)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    ctx.fillStyle = NAVY; rrect(ctx, 130, y, 820, 120, 60); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4; rrect(ctx, 138, y + 8, 804, 104, 52); ctx.stroke();
    waIcon(ctx, 205, y + 60, 42);
    ctx.fillStyle = '#fff'; ctx.font = '800 54px Poppins'; ctx.fillText(num, 575, y + 63);
  }));
  step(1.15, () => {
    ctx.fillStyle = NAVY; ctx.font = '700 38px Poppins'; ctx.fillText('Mau harga member?', 540, 1178);
    ctx.fillStyle = '#8a6a26'; ctx.font = '600 36px Poppins'; ctx.fillText('Join grup “Harga Bersahabat”', 540, 1234);
  });
  step(1.35, () => {
    ctx.fillStyle = NAVY; ctx.font = '600 31px Poppins';
    ctx.fillText('Open 25 jam (kecuali tidur, sholat & di jalan)', 540, 1310);
    ctx.fillText('Admin fast respon', 540, 1356);
  });
  ctx.restore();
  const c = eOut(seg(u, 0.35, 1.2));
  layer(ctx, () => {
    sprite('nara_senang', { x: 240 - (1 - c) * 500, y: 1905, h: 540, ...rigNaraSenang(u, 0.8) });
    sprite('kurir_beri', { x: 850 + (1 - c) * 500, y: 1915, h: 550, t: u, breath: 0.004 * Math.sin(u * 2.6), mouth: mouth('kurir_beri') });
  });
  const orbX = 850 + (1 - c) * 500 + (0.2 - 0.5) * 228, orbY = 1915 - 550 + 0.263 * 550;
  glow(ctx, orbX, orbY, 90, '255,206,100', 0.7);
  sparkle(ctx, orbX, orbY, 40 + 12 * Math.sin(u * 5), c);
}

// ---------- urutan & transisi ----------
const SHOTS = [
  [0, s1], [3.2, s2], [6.4, s3], [9.7, s4, 1.44], [11.3, s5], [14.0, s6], [17.4, s7], [19.9, s8], [22.4, s9], [26.2, s10],
];
const TRANS = [
  { at: 3.2, d: 0.5, type: 'zoom' }, { at: 6.4, d: 0.36, type: 'whip' }, { at: 9.7, d: 0.3, type: 'flash' },
  { at: 11.3, d: 0.46, type: 'flash' }, { at: 14.0, d: 0.6, type: 'fade' }, { at: 17.4, d: 0.45, type: 'fade' },
  { at: 19.9, d: 0.56, type: 'wipe' }, { at: 22.4, d: 0.5, type: 'whip' }, { at: 26.2, d: 0.66, type: 'iris' },
];

const out = document.getElementById('c');
const octx = out.getContext('2d');
const bufA = document.createElement('canvas'), bufB = document.createElement('canvas');
for (const c of [bufA, bufB]) { c.width = W; c.height = H; }
const actx = bufA.getContext('2d'), bctx = bufB.getContext('2d');

function drawShot(ctx, i, t) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  SHOTS[i][1](ctx, (t - SHOTS[i][0]) * (SHOTS[i][2] || 1));
  ctx.restore();
}

function renderFrame(t) {
  NOW = t;
  const k = TRANS.findIndex((x) => t >= x.at - x.d / 2 && t < x.at + x.d / 2);
  octx.save();
  octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H);
  if (k < 0) {
    let i = SHOTS.length - 1;
    while (i > 0 && t < SHOTS[i][0]) i--;
    drawShot(actx, i, t);
    octx.drawImage(bufA, 0, 0);
  } else {
    const tr = TRANS[k], p = seg(t, tr.at - tr.d / 2, tr.at + tr.d / 2);
    drawShot(actx, k, t); drawShot(bctx, k + 1, t);
    const scaled = (img, s, a) => { octx.globalAlpha = a; octx.drawImage(img, W / 2 - (W * s) / 2, H / 2 - (H * s) / 2, W * s, H * s); octx.globalAlpha = 1; };
    if (tr.type === 'fade') { scaled(bufA, 1, 1); scaled(bufB, 1, eSine(p)); }
    else if (tr.type === 'zoom') { scaled(bufA, 1 + 0.3 * eIn(p), 1); scaled(bufB, 1.16 - 0.16 * eOut(p), eSine(p)); }
    else if (tr.type === 'flash') {
      scaled(p < 0.5 ? bufA : bufB, p < 0.5 ? 1 + 0.12 * p : 1.06 - 0.06 * (p - 0.5) * 2, 1);
      octx.globalAlpha = (1 - Math.abs(p - 0.5) * 2) * 0.94; octx.fillStyle = '#fff3d6'; octx.fillRect(0, 0, W, H); octx.globalAlpha = 1;
    } else if (tr.type === 'whip') {
      const off = eInOut(p) * W, blur = Math.sin(Math.PI * p) * 150, N = 15;
      for (let j = 0; j < N; j++) {
        const dx = -off + (j / (N - 1) - 0.5) * blur;
        octx.globalAlpha = 1 / (j + 1);
        octx.drawImage(bufA, dx, 0); octx.drawImage(bufB, dx + W, 0);
      }
      octx.globalAlpha = 1;
    } else if (tr.type === 'wipe') {
      const slant = 460, x = eInOut(p) * (W + slant + 120) - 60;
      octx.drawImage(bufA, 0, 0);
      octx.save(); octx.beginPath(); octx.moveTo(-10, 0); octx.lineTo(x, 0); octx.lineTo(x - slant, H); octx.lineTo(-10, H); octx.clip();
      octx.drawImage(bufB, 0, 0); octx.restore();
      for (const [dx, w, c] of [[0, 46, GOLD], [54, 14, '#fff1c9'], [-54, 20, NAVY]]) {
        octx.strokeStyle = c; octx.lineWidth = w;
        octx.beginPath(); octx.moveTo(x + dx + 20, -20); octx.lineTo(x + dx - slant - 20, H + 20); octx.stroke();
      }
    } else { // iris
      const r = eInOut(p) * 1250;
      octx.drawImage(bufA, 0, 0);
      octx.save(); octx.beginPath(); octx.arc(W / 2, H * 0.45, r, 0, 7); octx.clip(); octx.drawImage(bufB, 0, 0); octx.restore();
      octx.strokeStyle = GOLD; octx.lineWidth = 26; octx.beginPath(); octx.arc(W / 2, H * 0.45, r, 0, 7); octx.stroke();
      octx.strokeStyle = '#fff1c9'; octx.lineWidth = 6; octx.beginPath(); octx.arc(W / 2, H * 0.45, r + 24, 0, 7); octx.stroke();
    }
  }
  subtitles(octx, t);
  // buka & tutup
  const black = Math.max(1 - seg(t, 0, 0.5), seg(t, DUR - 0.25, DUR) * 0.6);
  if (black > 0) { octx.globalAlpha = black; octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H); }
  octx.restore();
}

window.ready = (async () => {
  const fonts = [
    ['Poppins', '500', 'normal', 'poppins-latin-500-normal'], ['Poppins', '600', 'normal', 'poppins-latin-600-normal'],
    ['Poppins', '700', 'normal', 'poppins-latin-700-normal'], ['Poppins', '800', 'normal', 'poppins-latin-800-normal'],
    ['Playfair Display', '700', 'italic', 'playfair-display-latin-700-italic'],
    ['Playfair Display', '800', 'italic', 'playfair-display-latin-800-italic'],
    ['Playfair Display', '800', 'normal', 'playfair-display-latin-800-normal'],
  ];
  await Promise.all(fonts.map(async ([fam, weight, style, file]) => {
    const f = new FontFace(fam, `url(fonts/${file}.woff2)`, { weight, style });
    document.fonts.add(await f.load());
  }));
  await Promise.all([
    ...['bg', 'bg_blur', 'ibu'].map((n) => loadImage(n, `art/hi/${n}.jpg`)),
    ...['logo', 'nara_sedih', 'nara_senang', 'wajah_sedih', 'wajah_senang', 'kurir_lompat', 'kurir_beri'].map((n) => loadImage(n, `art/hi/${n}.png`)),
  ]);
})();
window.renderFrame = renderFrame;
