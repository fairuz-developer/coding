// Drawing helpers shared by the scenes. Everything is a pure function of time.
export const W = 1080, H = 1920;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, a, d) => clamp((t - a) / d);
export const outCubic = (k) => 1 - (1 - k) ** 3;
export const inOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export const outBack = (k, s = 2.2) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
export const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const onTwos = (t, fps = 12) => Math.floor(t * fps) / fps;

export const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('img ' + src)); i.src = src; });

export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

export function text(g, str, x, y, o = {}) {
  const { size = 60, font = 'Montserrat', weight = 900, fill = '#fff', stroke = null, sw = 0, align = 'center', shadow = null, rot = 0, scale = 1, alpha = 1, maxW = 0, sw2 = 0, stroke2 = null, italic = false } = o;
  if (alpha <= 0 || scale <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y); g.rotate(rot); g.scale(scale, scale);
  g.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}, "Noto Color Emoji", sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
  if (maxW) { const m = g.measureText(str).width; if (m > maxW) g.scale(maxW / m, maxW / m); }
  if (shadow) { g.save(); g.fillStyle = shadow; g.strokeStyle = shadow; g.lineWidth = sw2 || sw; if (sw2 || sw) g.strokeText(str, 8, 12); g.fillText(str, 8, 12); g.restore(); }
  if (stroke2) { g.strokeStyle = stroke2; g.lineWidth = sw2; g.strokeText(str, 0, 0); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw; g.strokeText(str, 0, 0); }
  g.fillStyle = typeof fill === 'function' ? fill(g, size) : fill;
  g.fillText(str, 0, 0);
  g.restore();
}
export const silver = (g, s) => { const l = g.createLinearGradient(0, -s / 2, 0, s / 2); l.addColorStop(0, '#ffffff'); l.addColorStop(0.55, '#aab4c4'); l.addColorStop(1, '#f1f4fa'); return l; };

// slam-in scale: starts large, settles with a little bounce
export const slam = (t, t0, from = 2.4) => (t < t0 ? 0 : lerp(from, 1, outBack(prog(t, t0, 0.28), 1.6)));
export const pop = (t, t0, d = 0.32) => (t < t0 ? 0 : outBack(prog(t, t0, d)));

export function speedLines(g, t, cx, cy, color, n = 90, inner = 420, alpha = 1) {
  const f = Math.floor(t * 14);
  g.save(); g.globalAlpha *= alpha; g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = rnd(i + f * 997) * Math.PI * 2, r0 = inner * (0.85 + rnd(i * 3 + f) * 0.6), wd = 0.006 + rnd(i * 7 + f) * 0.016;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a - wd) * 2300, cy + Math.sin(a - wd) * 2300);
    g.lineTo(cx + Math.cos(a + wd) * 2300, cy + Math.sin(a + wd) * 2300);
    g.fill();
  }
  g.restore();
}

export function sunburst(g, cx, cy, rot, c1, c2, n = 18) {
  g.fillStyle = c1; g.fillRect(0, 0, W, H);
  g.fillStyle = c2;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 2400, a, a + Math.PI / n); g.fill();
  }
}

export function sparkle(g, x, y, r, color = '#fff', alpha = 1) {
  if (alpha <= 0 || r <= 0) return;
  g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.moveTo(0, -r); g.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0); g.lineTo(0, 0); }
  g.fill(); g.restore();
}

// Draw a cut-out with a soft rubber-hose deformation: feet stay planted, the body bends and breathes.
export function drawChar(g, img, o) {
  const { x, y, h, sway = 0, breathe = 0, tilt = 0, neck = 0.8, sx = 1, sy = 1, alpha = 1, crop = 1 } = o;
  const k = h / img.height, w = img.width * k;
  g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.scale(sx, sy);
  const S = 8, srcH = img.height * crop;
  for (let s = 0; s < srcH; s += S) {
    const u = 1 - (s + S / 2) / img.height; // 0 at the feet, 1 at the top of the head
    const dx = sway * u * u * h + (u > neck ? tilt * (u - neck) * h : 0);
    const dy = u > 0.45 ? breathe * Math.min(1, (u - 0.45) * 3) * h : 0;
    const sh = Math.min(S + 1.5, img.height - s);
    g.drawImage(img, 0, s, img.width, sh, -w / 2 + dx, -h + s * k - dy, w, sh * k);
  }
  g.restore();
}
// position on screen of a point given in the cut-out's own pixels
export function charPoint(img, o, px, py) {
  const k = o.h / img.height, u = 1 - py / img.height, neck = o.neck ?? 0.8;
  const dx = (o.sway || 0) * u * u * o.h + (u > neck ? (o.tilt || 0) * (u - neck) * o.h : 0);
  const dy = u > 0.45 ? (o.breathe || 0) * Math.min(1, (u - 0.45) * 3) * o.h : 0;
  return [o.x + ((px - img.width / 2) * k + dx) * (o.sx || 1), o.y + (-o.h + py * k - dy) * (o.sy || 1)];
}

export function blink(g, t, img, o, eyes, skin, times) {
  const on = times.some((b) => t >= b && t < b + 0.13);
  if (!on) return;
  const k = o.h / img.height;
  for (const [px, py, rx, ry] of eyes) {
    const [x, y] = charPoint(img, o, px, py);
    g.save(); g.fillStyle = skin; g.beginPath(); g.ellipse(x, y, rx * k, ry * k, 0, 0, 7); g.fill();
    g.strokeStyle = '#1c1210'; g.lineWidth = 7 * k; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - rx * k * 0.95, y + 4 * k); g.quadraticCurveTo(x, y + ry * k * 0.75, x + rx * k * 0.95, y + 2 * k); g.stroke();
    g.restore();
  }
}

// TikTok-style captions: the word being spoken lights up
export function captions(g, t, lines, y) {
  const ln = lines.find((l) => t >= l.from && t < l.to);
  if (!ln) return;
  g.save();
  g.font = '900 62px Montserrat'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round';
  const gap = 18, ws = ln.words.map((w) => g.measureText(w[0]).width);
  const total = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
  const fit = Math.min(1, 980 / total);
  const s = 0.85 + 0.15 * pop(t, ln.from, 0.22);
  g.translate(W / 2, y); g.scale(s * fit, s * fit);
  let x = -total / 2;
  ln.words.forEach((w, i) => {
    const on = t >= w[1] - 0.04 && t < (ln.words[i + 1]?.[1] ?? ln.to);
    g.strokeStyle = '#0b0b10'; g.lineWidth = 16; g.strokeText(w[0], x, 0);
    g.fillStyle = on ? '#ffd93d' : '#fff'; g.fillText(w[0], x, 0);
    x += ws[i] + gap;
  });
  g.restore();
}
