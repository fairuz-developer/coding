// Mesin animasi: sprite WebGL yang bisa "bernapas" dan tertiup angin, plus alat gambar 2D.
// Semua gerak adalah fungsi murni dari waktu, jadi setiap frame bisa dirender terpisah.
'use strict';
const W = 1080, H = 1920;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const eOut = (t) => 1 - Math.pow(1 - t, 3);
const eOut5 = (t) => 1 - Math.pow(1 - t, 5);
const eIn = (t) => t * t * t;
const eInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const eSine = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const eBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const bezier = (p, t) => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]);
};

// ---------- WebGL ----------
const glc = document.createElement('canvas');
glc.width = W; glc.height = H;
const gl = glc.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });

const VS = `#version 300 es
in vec2 a;
uniform vec2 uPos, uSize, uAnchor, uFlip;
uniform float uRot, uT, uBreath, uAspect;
uniform vec4 uW[4], uWp[4];
uniform vec4 uB[3], uBr[3];
out vec2 vUv;
void main(){
  vUv = a;
  vec2 p = a;
  for (int i = 0; i < 3; i++) {
    if (uB[i].z == 0.0) continue;
    float w = 1.0 - smoothstep(0.6, 1.5, length((a - uBr[i].xy) / uBr[i].zw));
    vec2 q = (p - uB[i].xy) * vec2(1.0, uAspect);
    float an = uB[i].z * w;
    q = mat2(cos(an), sin(an), -sin(an), cos(an)) * q;
    p = uB[i].xy + q / vec2(1.0, uAspect);
  }
  for (int i = 0; i < 4; i++) {
    if (uWp[i].x == 0.0) continue;
    float w = 1.0 - smoothstep(0.15, 1.3, length((a - uW[i].xy) / uW[i].zw));
    float ph = uT * uWp[i].y - (a.x + a.y * 0.6) * uWp[i].w + uWp[i].z;
    p.x += sin(ph) * uWp[i].x * w;
    p.y += cos(ph * 0.83) * uWp[i].x * 0.6 * w / uAspect;
  }
  p.y -= uBreath * (1.0 - smoothstep(0.25, 0.95, a.y)) / uAspect;
  vec2 s = (p - uAnchor) * uSize * uFlip;
  s = mat2(cos(uRot), sin(uRot), -sin(uRot), cos(uRot)) * s;
  vec2 scr = uPos + s;
  gl_Position = vec4(scr.x / 1080.0 * 2.0 - 1.0, 1.0 - scr.y / 1920.0 * 2.0, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uAlpha, uSat, uBright, uTintAmt;
uniform vec3 uTint, uRim, uFill;
uniform float uFillAmt;
uniform vec2 uRimDir;
uniform vec4 uReveal;
uniform vec4 uMouth;   // pusat (uv), setengah lebar (uv x), bukaan 0..1
uniform vec4 uMouthB;  // kemiringan, kedalaman / setengah lebar, mode, rasio tinggi/lebar gambar
out vec4 o;
void main(){
  // Gerak bibir. Mode 1: mulut gambar tertutup, rongga mulut digambar.
  // Mode 2: mulut gambar terbuka, dipipihkan supaya bisa mengatup.
  vec2 uv = vUv, m = vec2(0.0);
  float mode = uMouthB.z, open = uMouth.w;
  if (mode > 0.5) {
    float ca = cos(uMouthB.x), sa = sin(uMouthB.x);
    vec2 l = (vUv - uMouth.xy) * vec2(1.0, uMouthB.w);
    m = vec2(l.x * ca + l.y * sa, -l.x * sa + l.y * ca) / uMouth.z;
    if (mode > 1.5) {
      float D = uMouthB.y, E = D * 1.9, d = D * mix(0.14, 1.0, open);
      if (m.y > 0.0 && m.y < E && abs(m.x) < 1.45) {
        float ny = m.y < d ? m.y * D / d : D + (m.y - d) * (E - D) / (E - d);
        ny = mix(ny, m.y, smoothstep(1.02, 1.45, abs(m.x)));
        vec2 q = vec2(m.x, ny) * uMouth.z;
        uv = uMouth.xy + vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca) / vec2(1.0, uMouthB.w);
      }
    }
  }
  vec4 c = textureGrad(uTex, uv, dFdx(vUv), dFdy(vUv));
  if (c.a < 0.004) discard;
  vec3 rgb = c.rgb / c.a;
  if (mode > 0.5 && mode < 1.5 && open > 0.06) {
    float wx = 0.80, x = m.x / wx;
    float bottom = uMouthB.y * open * sqrt(max(0.0, 1.0 - x * x));
    float top = -0.05 - 0.05 * open * (1.0 - x * x);
    float aa = max(fwidth(m.y), 0.02);
    float inside = smoothstep(top - aa, top + aa, m.y) * (1.0 - smoothstep(bottom - aa, bottom + aa, m.y)) * step(abs(x), 1.0);
    float edge = min(m.y - top, bottom - m.y);
    vec3 cav = mix(vec3(0.40, 0.11, 0.12), vec3(0.80, 0.40, 0.39), smoothstep(0.52, 0.66, (m.y - top) / max(bottom - top, 0.001)));
    cav = mix(vec3(0.42, 0.16, 0.14), cav, smoothstep(0.02, 0.11, edge));
    rgb = mix(rgb, cav, inside * smoothstep(0.06, 0.2, open));
  }
  float sat = uSat, br = uBright, tintAmt = uTintAmt, ring = 0.0;
  if (uReveal.w > 0.5) {
    vec2 sp = vec2(gl_FragCoord.x, 1920.0 - gl_FragCoord.y);
    float d = distance(sp, uReveal.xy);
    float m = 1.0 - smoothstep(uReveal.z - 160.0, uReveal.z, d);
    sat = mix(uSat, 1.14, m); br = mix(uBright, 1.04, m); tintAmt = mix(uTintAmt, 0.0, m);
    float k = (d - uReveal.z + 40.0) / 46.0;
    ring = exp(-k * k) * step(1.0, uReveal.z);
  }
  float l = dot(rgb, vec3(0.299, 0.587, 0.114));
  rgb = mix(vec3(l), rgb, sat) * br;
  rgb = mix(rgb, rgb * uTint, tintAmt);
  if (dot(uRim, uRim) > 0.0) {
    float e = c.a - texture(uTex, uv + uRimDir).a;
    rgb += uRim * clamp(e, 0.0, 1.0);
  }
  rgb = mix(rgb, uFill, uFillAmt);
  rgb += vec3(1.0, 0.80, 0.42) * ring * 0.55;
  o = vec4(clamp(rgb, 0.0, 1.0) * c.a, c.a) * uAlpha;
}`;

const prog = gl.createProgram();
for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  gl.attachShader(prog, s);
}
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U = {};
for (const n of ['uPos', 'uSize', 'uAnchor', 'uFlip', 'uRot', 'uT', 'uBreath', 'uAspect', 'uW', 'uWp', 'uB', 'uBr',
  'uTex', 'uAlpha', 'uSat', 'uBright', 'uTintAmt', 'uTint', 'uRim', 'uRimDir', 'uReveal', 'uFill', 'uFillAmt', 'uMouth', 'uMouthB']) U[n] = gl.getUniformLocation(prog, n);

const COLS = 44, ROWS = 72;
{
  const v = [], idx = [];
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) v.push(x / COLS, y / ROWS);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const i = y * (COLS + 1) + x;
    idx.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1);
  }
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
}
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
gl.viewport(0, 0, W, H);

const TEX = {};
const IMG = {};
async function loadImage(name, url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  IMG[name] = img;
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  TEX[name] = { t, w: img.width, h: img.height };
}

/** Gambar satu sprite. x,y = posisi layar titik jangkar; h atau w = ukuran layar. */
function sprite(name, o) {
  const tx = TEX[name];
  const h = o.h ?? (o.w * tx.h) / tx.w;
  const w = o.w ?? (h * tx.w) / tx.h;
  const anchor = o.anchor || [0.5, 1];
  gl.bindTexture(gl.TEXTURE_2D, tx.t);
  gl.uniform2f(U.uPos, o.x, o.y);
  gl.uniform2f(U.uSize, w, h);
  gl.uniform2f(U.uAnchor, anchor[0], anchor[1]);
  gl.uniform2f(U.uFlip, o.flip ? -1 : 1, 1);
  gl.uniform1f(U.uRot, o.rot || 0);
  gl.uniform1f(U.uT, o.t || 0);
  gl.uniform1f(U.uBreath, o.breath || 0);
  gl.uniform1f(U.uAspect, h / w);
  const wa = new Float32Array(16), wp = new Float32Array(16), b = new Float32Array(12), br = new Float32Array(12);
  (o.wind || []).forEach((z, i) => {
    wa.set([z.c[0], z.c[1], z.r[0], z.r[1]], i * 4);
    wp.set([z.amp, z.speed ?? 3, z.phase || 0, z.wave ?? 7], i * 4);
  });
  (o.bones || []).forEach((z, i) => {
    b.set([z.pivot[0], z.pivot[1], z.angle, 0], i * 4);
    br.set([z.c[0], z.c[1], z.r[0], z.r[1]], i * 4);
  });
  gl.uniform4fv(U.uW, wa); gl.uniform4fv(U.uWp, wp); gl.uniform4fv(U.uB, b); gl.uniform4fv(U.uBr, br);
  gl.uniform1f(U.uAlpha, o.alpha ?? 1);
  gl.uniform1f(U.uSat, o.sat ?? 1);
  gl.uniform1f(U.uBright, o.bright ?? 1);
  gl.uniform3fv(U.uTint, o.tint || [1, 1, 1]);
  gl.uniform1f(U.uTintAmt, o.tintAmt || 0);
  gl.uniform3fv(U.uRim, o.rim || [0, 0, 0]);
  gl.uniform2fv(U.uRimDir, o.rimDir || [0, 0]);
  gl.uniform3fv(U.uFill, o.fill || [0, 0, 0]);
  gl.uniform1f(U.uFillAmt, o.fillAmt || 0);
  gl.uniform4fv(U.uReveal, o.reveal || [0, 0, 0, 0]);
  const mo = o.mouth; // { x, y, w, a, d, mode, open }
  gl.uniform4fv(U.uMouth, mo ? [mo.x, mo.y, mo.w, mo.open] : [0, 0, 1, 0]);
  gl.uniform4fv(U.uMouthB, mo ? [mo.a, mo.d, mo.mode, tx.h / tx.w] : [0, 0, 0, 1]);
  gl.drawElements(gl.TRIANGLES, COLS * ROWS * 6, gl.UNSIGNED_SHORT, 0);
}

/** Gambar sekelompok sprite lalu tempelkan ke kanvas 2D. */
function layer(ctx, fn) {
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  fn();
  ctx.drawImage(glc, 0, 0);
}

/** Kamera: zoom dan geser dengan paralaks. */
function camera(zoom, camX, camY) {
  return (x, y, par = 1) => {
    const z = 1 + (zoom - 1) * par;
    return { x: W / 2 + (x - W / 2 - camX * par) * z, y: H / 2 + (y - H / 2 - camY * par) * z, z };
  };
}
/** Latar 9:16 memenuhi layar; base = skala cadangan supaya tepinya tidak terlihat. */
function backdrop(name, cam, par, base, o = {}) {
  const p = cam(W / 2, H / 2, par);
  sprite(name, { ...o, x: p.x, y: p.y, w: W * base * p.z, anchor: [0.5, 0.5] });
}

// ---------- 2D ----------
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function glow(ctx, x, y, r, rgb, a = 1) {
  if (r <= 0 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.35, `rgba(${rgb},${a * 0.42})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function shade(ctx, y0, y1, c0, c1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
}
let vignetteCache;
function vignette(ctx, a = 0.55) {
  if (!vignetteCache) {
    const g = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.26, W / 2, H * 0.5, H * 0.66);
    g.addColorStop(0, 'rgba(4,8,20,0)');
    g.addColorStop(1, 'rgba(4,8,20,1)');
    vignetteCache = g;
  }
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = vignetteCache; ctx.fillRect(0, 0, W, H); ctx.restore();
}

/** Serbuk cahaya / abu yang melayang. */
function motes(ctx, t, { n = 60, rgb = '255,205,120', vy = -40, size = 4, alpha = 0.8, seed = 1, add = true } = {}) {
  ctx.save();
  if (add) ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const k = i + seed * 977;
    const sp = 0.5 + hash(k + 1);
    const x = hash(k) * (W + 80) - 40 + Math.sin(t * (0.5 + hash(k + 2)) + k) * 34;
    let y = (hash(k + 3) * (H + 100) + t * vy * sp) % (H + 100);
    if (y < 0) y += H + 100;
    y -= 50;
    const tw = 0.55 + 0.45 * Math.sin(t * (1.5 + hash(k + 4) * 2.5) + k);
    const r = size * (0.45 + hash(k + 5));
    ctx.fillStyle = `rgba(${rgb},${alpha * tw * 0.22})`;
    ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(${rgb},${alpha * tw})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.restore();
}
/** Kelopak / serpihan emas berputar. */
function petals(ctx, t, { n = 40, vy = -150, vx = 60, alpha = 1, seed = 3, colors = ['#ffe3a1', '#fff6dd', '#e9b65a'] } = {}) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const k = i + seed * 613;
    const sp = 0.6 + hash(k + 1) * 0.9;
    let x = (hash(k) * (W + 300) + t * vx * sp + Math.sin(t * 1.3 + k) * 50) % (W + 300);
    let y = (hash(k + 2) * (H + 200) + t * vy * sp) % (H + 200);
    if (x < 0) x += W + 300;
    if (y < 0) y += H + 200;
    const s = 8 + hash(k + 3) * 14;
    ctx.save();
    ctx.translate(x - 150, y - 100);
    ctx.rotate(t * (hash(k + 4) - 0.5) * 4 + k);
    ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.sin(t * 2.2 * sp + k)));
    ctx.globalAlpha = alpha * (0.55 + 0.45 * hash(k + 5));
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.8, s, 0); ctx.quadraticCurveTo(0, s * 0.8, -s, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function sparkle(ctx, x, y, r, a = 1, rgb = '255,244,214') {
  if (r <= 0 || a <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.fillStyle = `rgba(${rgb},${a})`;
  ctx.beginPath();
  const q = r * 0.11;
  ctx.moveTo(0, -r); ctx.quadraticCurveTo(q, -q, r, 0); ctx.quadraticCurveTo(q, q, 0, r);
  ctx.quadraticCurveTo(-q, q, -r, 0); ctx.quadraticCurveTo(-q, -q, 0, -r);
  ctx.fill();
  ctx.restore();
  glow(ctx, x, y, r * 0.9, rgb, a * 0.5);
}

/** Teks muncul per baris: naik sambil memudar masuk, lalu keluar. */
function caption(ctx, t, lines, { x = W / 2, y, t0, t1 = 99, stagger = 0.16, align = 'center' }) {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  let yy = y;
  lines.forEach((ln, i) => {
    const a = eOut(seg(t, t0 + i * stagger, t0 + i * stagger + 0.5));
    const out = 1 - seg(t, t1 - 0.28, t1);
    const size = ln.size || 60;
    if (i) yy += size * (ln.gap || 1.2);
    if (a * out <= 0) return;
    ctx.globalAlpha = a * out;
    ctx.font = ln.font || `600 ${size}px Poppins`;
    ctx.shadowColor = ln.shadow || 'rgba(3,6,18,.85)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = ln.color || '#fff';
    ctx.fillText(ln.text, x, yy + (1 - a) * 38);
    ctx.shadowBlur = 8;
    ctx.fillText(ln.text, x, yy + (1 - a) * 38);
  });
  ctx.restore();
}
