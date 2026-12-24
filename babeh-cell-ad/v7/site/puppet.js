// Puppets: each character is a textured grid that bends like a soft body (WebGL2), so motion is
// continuous instead of a flat cut-out being slid around. Mouth and eye patches are blended in the shader.
import { clamp, loadImg } from './lib.js';

const VS = `#version 300 es
in vec2 aPos; in vec2 aUV; uniform vec2 uView; out vec2 vUV;
void main(){ vUV = aUV; gl_Position = vec4(aPos.x / uView.x * 2.0 - 1.0, 1.0 - aPos.y / uView.y * 2.0, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 o;
uniform sampler2D uBase, uMouth, uBlink, uExtra;
uniform vec2 uSize; uniform vec4 uMouthR, uBlinkR, uExtraR;
uniform vec3 uMix; uniform float uSquash, uMouthY, uAlpha, uGrey;
uniform vec3 uTint; uniform vec4 uRim; uniform vec2 uRimDir;
vec4 over(vec4 c, sampler2D s, vec4 r, vec2 p, float k){
  vec2 q = (p - r.xy) / r.zw;
  vec4 m = texture(s, clamp(q, 0.0, 1.0)) * k * step(0.0, q.x) * step(0.0, q.y) * step(q.x, 1.0) * step(q.y, 1.0);
  return vec4(m.rgb * c.a + c.rgb * (1.0 - m.a), c.a);
}
void main(){
  vec4 c = texture(uBase, vUV / uSize);
  c = over(c, uMouth, uMouthR, vec2(vUV.x, uMouthY + (vUV.y - uMouthY) / uSquash), uMix.x);
  c = over(c, uBlink, uBlinkR, vUV, uMix.y);
  c = over(c, uExtra, uExtraR, vUV, uMix.z);
  float edge = clamp(c.a - texture(uBase, (vUV + uRimDir) / uSize, 2.0).a, 0.0, 1.0);
  c.rgb *= uTint;
  c.rgb += uRim.rgb * edge * uRim.a * c.a;
  c.rgb = mix(c.rgb, vec3(dot(c.rgb, vec3(0.299, 0.587, 0.114))), uGrey);
  o = c * uAlpha;
}`;

const glc = document.createElement('canvas');
let gl, prog, loc = {}, posBuf, uvBuf, idxBuf;
const NX = 44, NY = 66; // mesh cells
const pos = new Float32Array((NX + 1) * (NY + 1) * 2);
const uvs = new Float32Array((NX + 1) * (NY + 1) * 2);
let nIdx = 0;

export function initGL(w, h) {
  glc.width = w; glc.height = h;
  gl = glc.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  for (const n of ['uView', 'uBase', 'uMouth', 'uBlink', 'uExtra', 'uSize', 'uMouthR', 'uBlinkR', 'uExtraR', 'uMix', 'uSquash', 'uMouthY', 'uAlpha', 'uGrey', 'uTint', 'uRim', 'uRimDir']) loc[n] = gl.getUniformLocation(prog, n);
  const attr = (name, buf) => { const a = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); };
  posBuf = gl.createBuffer(); uvBuf = gl.createBuffer(); idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferData(gl.ARRAY_BUFFER, pos.byteLength, gl.DYNAMIC_DRAW); attr('aPos', posBuf);
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.bufferData(gl.ARRAY_BUFFER, uvs.byteLength, gl.DYNAMIC_DRAW); attr('aUV', uvBuf);
  const idx = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  nIdx = idx.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);
  gl.uniform1i(loc.uBase, 0); gl.uniform1i(loc.uMouth, 1); gl.uniform1i(loc.uBlink, 2); gl.uniform1i(loc.uExtra, 3);
}

function texture(img) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export async function loadPuppet(name) {
  const meta = await (await fetch(`./img/${name}.json`)).json();
  const img = await loadImg(`./img/${name}.png`);
  const p = { name, ...meta, img, base: texture(img), tex: {} };
  for (const key of Object.keys(meta.patches)) p.tex[key] = texture(await loadImg(`./img/${name}_${key}.png`));
  return p;
}

const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const bump = (dx, dy) => { const d = dx * dx + dy * dy; return d < 1 ? (1 - d) * (1 - d) : 0; };

// Returns a function mapping a point of the sprite (its own pixels) to logical screen space.
export function deformer(p, o) {
  const { x, y, h, rot = 0, sx = 1, sy = 1, flip = 1, head = 0, hx = 0, hy = 0, turn = 0, nod = 0, breathe = 0, sway = 0, lean = 0, hairx = 0, hairy = 0, jaw = 0, jab = 0, shake = [0, 0], scratch = 0 } = o;
  const W = p.w, H = p.h, unit = H / 750; // 1 unit ≈ one pixel of the original drawing
  const [hcx, hcy, hrx, hry] = p.head, [fcx, fcy, frx, fry] = p.face, [jx, jy, jrx, jry] = p.jaw, neck = p.neck;
  const k = h / H, cr = Math.cos(rot), sr = Math.sin(rot);
  return (px, py) => {
    let u = px, v = py;
    // hands stay out of the head's influence, and can jab toward the viewer or tremble
    let free = 1;
    for (let n = 0; n < p.hands.length; n++) {
      const [cx, cy, r] = p.hands[n], d = Math.hypot(px - cx, py - cy);
      if (d > r * 1.45) continue;
      free *= sm(r * 0.95, r * 1.45, d);
      const w = 1 - sm(r * 0.7, r * 1.45, d);
      u += (px - cx) * jab * w + shake[0] * unit * w * (n % 2 ? -1 : 1) + scratch * unit * w * 0.5;
      v += (py - cy) * jab * w + shake[1] * unit * w + scratch * unit * w;
    }
    const wh = (1 - sm(0.95, 1.4, Math.hypot((px - hcx) / hrx, (py - hcy) / hry))) * (1 - sm(neck - 0.03 * H, neck + 0.09 * H, py)) * free;
    if (wh > 0) {
      const fw = bump((px - fcx) / frx, (py - fcy) / fry);
      u += (turn * (15 * fw - 3.5 * (1 - fw)) + hx) * unit * wh;
      v += (nod * 11 * fw + hy) * unit * wh;
      const top = sm(fcy - fry * 0.35, hcy - hry, py) * wh;
      u += hairx * unit * top; v += hairy * unit * top;
      if (jaw > 0 && py > jy - jry) v += jaw * 9 * unit * bump((px - jx) / (jrx * 1.5), (py - jy - jry * 0.3) / (jry * 1.6)) * wh;
      const a = head * wh, c = Math.cos(a), s = Math.sin(a), dx = u - hcx, dy = v - neck;
      u = hcx + dx * c - dy * s; v = neck + dx * s + dy * c;
    }
    // breathing: the chest widens and everything above it rides up a little
    const chest = bump((py - neck - 0.14 * H) / (0.3 * H), 0);
    u = W / 2 + (u - W / 2) * (1 + breathe * 0.014 * chest * free);
    v -= breathe * 6 * unit * (1 - sm(neck, H * 0.96, py));
    const rise = (H - v) / H;
    u += (sway * rise + lean * rise * rise) * H;
    const X = (u - W / 2) * k * sx * flip, Y = (v - H) * k * sy;
    return [x + X * cr - Y * sr, y + X * sr + Y * cr];
  };
}

// Draw puppet p with pose o onto 2D context g (which may already carry camera transforms).
export function drawPuppet(g, p, o) {
  if ((o.alpha ?? 1) <= 0 || o.h <= 0) return null;
  const f = deformer(p, o), m = g.getTransform(), cw = glc.width, ch = glc.height;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, n++) {
    const px = (i / NX) * p.w, py = (j / NY) * p.h, [X, Y] = f(px, py);
    const dx = m.a * X + m.c * Y + m.e, dy = m.b * X + m.d * Y + m.f;
    pos[n * 2] = dx; pos[n * 2 + 1] = dy; uvs[n * 2] = px; uvs[n * 2 + 1] = py;
    if (dx < x0) x0 = dx; if (dx > x1) x1 = dx; if (dy < y0) y0 = dy; if (dy > y1) y1 = dy;
  }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(cw, Math.ceil(x1)); y1 = Math.min(ch, Math.ceil(y1));
  if (x1 <= x0 || y1 <= y0) return f;
  const bw = x1 - x0, bh = y1 - y0;
  gl.viewport(0, 0, cw, ch); gl.scissor(x0, ch - y1, bw, bh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, uvs);
  const unit = p.h / 750;
  const set = (slot, key, rLoc) => {
    gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, p.tex[key] || p.base);
    const r = p.patches[key]; gl.uniform4f(rLoc, r ? r.x : -9, r ? r.y : -9, r ? r.w : 1, r ? r.h : 1);
  };
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.base);
  set(1, 'mouth', loc.uMouthR); set(2, 'blink', loc.uBlinkR);
  const extra = o.extra && p.patches[o.extra] ? o.extra : null;
  set(3, extra || 'none', loc.uExtraR);
  const open = o.mouth || 0;
  gl.uniform3f(loc.uMix, open > 0.16 ? 1 : 0, o.blink && p.patches.blink ? 1 : 0, extra ? 1 : 0);
  gl.uniform1f(loc.uSquash, clamp(0.42 + (open - 0.16) * 1.0, 0.42, 1));
  const mr = p.patches.mouth; gl.uniform1f(loc.uMouthY, mr ? mr.y + mr.h * 0.42 : 0);
  gl.uniform2f(loc.uView, cw, ch); gl.uniform2f(loc.uSize, p.w, p.h);
  gl.uniform1f(loc.uAlpha, o.alpha ?? 1); gl.uniform1f(loc.uGrey, o.grey || 0);
  gl.uniform3f(loc.uTint, ...(o.tint || [1, 1, 1]));
  const rim = o.rim || [1, 0.72, 0.42, 0.28];
  gl.uniform4f(loc.uRim, ...rim);
  const dir = o.rimDir || [-1, -0.45]; gl.uniform2f(loc.uRimDir, dir[0] * 7 * unit, dir[1] * 7 * unit);
  gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(glc, x0, y0, bw, bh, x0, y0, bw, bh); g.restore();
  return f;
}
