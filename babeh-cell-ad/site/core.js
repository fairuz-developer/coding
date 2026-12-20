import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const W = 1080, H = 1920;
export const C = { navy: 0x151719, deep: 0x303439, electric: 0xa8adb3, cyan: 0xb5b9be, white: 0xffffff, purple: 0xc1c4c9 };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const lerp = (a, b, k) => a + (b - a) * k;
export const eOut = (k) => 1 - Math.pow(1 - k, 3);
export const eOut5 = (k) => 1 - Math.pow(1 - k, 5);
export const eIn = (k) => k * k * k;
export const eInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const eBack = (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
export const eElastic = (k) => (k === 0 || k === 1 ? k : Math.pow(2, -9 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1);
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export const canvas = document.getElementById('gl');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

export const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

export const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 300);

// lights
export const hemi = new THREE.HemisphereLight(0xd3d5d8, 0x1c1e21, 0.55);
export const key = new THREE.DirectionalLight(0xecedee, 2.2); key.position.set(3, 6, 8);
export const rimB = new THREE.PointLight(0xaeb2b8, 90, 40, 1.6); rimB.position.set(-5, 2, -2);
export const rimP = new THREE.PointLight(0xc5c8cc, 70, 40, 1.6); rimP.position.set(5, -1, -3);
export const fillC = new THREE.PointLight(0xb5b9be, 40, 30, 1.8); fillC.position.set(0, 3, 6);
scene.add(hemi, key, rimB, rimP, fillC);

export function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function cTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

let _glow;
export function glowTex() {
  if (_glow) return _glow;
  const c = mkCanvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  _glow = new THREE.CanvasTexture(c); return _glow;
}
export function glowSprite(color, size, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity });
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s;
}

// Deterministic GPU particles: positions are a pure function of time uniform.
export function makeParticles(n, spread, opts = {}) {
  const r = rng(opts.seed || 7);
  const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4), col = new Float32Array(n * 3);
  const cols = opts.colors || [0xaeb2b8, 0xb5b9be, 0xffffff, 0xc5c8cc];
  const tmp = new THREE.Color();
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (r() - 0.5) * spread[0]; pos[i * 3 + 1] = (r() - 0.5) * spread[1]; pos[i * 3 + 2] = (r() - 0.5) * spread[2];
    seed[i * 4] = r(); seed[i * 4 + 1] = r(); seed[i * 4 + 2] = r(); seed[i * 4 + 3] = r();
    tmp.set(cols[Math.floor(r() * cols.length)]); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uSize: { value: opts.size || 26 }, uAlpha: { value: 1 }, uFlow: { value: opts.flow || new THREE.Vector3(0, 0.3, 0) }, uWrap: { value: new THREE.Vector3(...spread) }, uH: { value: H } },
    vertexShader: `
      uniform float uT, uSize, uH; uniform vec3 uFlow, uWrap; attribute vec4 aSeed; attribute vec3 aCol; varying vec3 vC; varying float vA;
      void main(){
        vec3 p = position + uFlow * uT * (0.4 + aSeed.x);
        p = mod(p + uWrap*0.5, uWrap) - uWrap*0.5;
        p.x += sin(uT*(0.6+aSeed.y)+aSeed.z*6.28)*0.25; p.y += cos(uT*(0.5+aSeed.z)+aSeed.w*6.28)*0.2;
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.55 + 0.45*sin(uT*(1.5+aSeed.w*3.0)+aSeed.x*30.0);
        gl_PointSize = uSize * (0.35 + aSeed.w) * (uH/ -mv.z) * 0.012 * (0.6+0.4*tw);
        vC = aCol; vA = tw;
      }`,
    fragmentShader: `
      uniform float uAlpha; varying vec3 vC; varying float vA;
      void main(){ vec2 d = gl_PointCoord-0.5; float r = length(d); float a = smoothstep(0.5,0.0,r); a*=a; gl_FragColor = vec4(vC*(0.8+0.8*a), a*uAlpha*vA); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; return pts;
}

// glowing perspective grid floor
export function makeGrid(size = 60) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(0xaeb2b8) }, uC2: { value: new THREE.Color(0xc5c8cc) }, uA: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform float uT, uA; uniform vec3 uC, uC2; varying vec2 vUv; varying vec3 vW;
      float line(float x){ float d = abs(fract(x-0.5)-0.5)/fwidth(x); return 1.0-min(d,1.0); }
      void main(){
        vec2 p = vW.xz; p.y += uT*2.0;
        float g = max(line(p.x*0.5), line(p.y*0.5));
        float big = max(line(p.x*0.1), line(p.y*0.1));
        float dist = length(vW.xz - cameraPosition.xz);
        float fade = smoothstep(55.0, 4.0, dist);
        vec3 c = mix(uC, uC2, smoothstep(-10.0, 10.0, vW.x));
        gl_FragColor = vec4(c*(g*0.55+big*1.1), (g*0.35+big*0.7)*fade*uA);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1), mat); m.rotation.x = -Math.PI / 2; m.frustumCulled = false; return m;
}

// expanding ring (shockwave / pulse); animate via setRing
export function makeRing(color = 0xb5b9be, tube = 0.05) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, tube*0.28, 6, 160), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  return m;
}
export function setRing(m, k, maxR, fadePow = 1) { m.visible = k > 0 && k < 1; if (!m.visible) return; const r = eOut(k) * maxR; m.scale.set(r, r, r); m.material.opacity = Math.pow(1 - k, fadePow); }

export const mat = {
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0x282b2f, metalness: 0.55, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.2 }),
  chrome: () => new THREE.MeshPhysicalMaterial({ color: 0xf4f4f5, metalness: 1, roughness: 0.14, clearcoat: 1, envMapIntensity: 1.5 }),
  blue: (ei = 0.9) => new THREE.MeshStandardMaterial({ color: 0xa8adb3, emissive: 0xa2a7ae, emissiveIntensity: ei, metalness: 0.35, roughness: 0.28 }),
  purple: (ei = 0.9) => new THREE.MeshStandardMaterial({ color: 0xc1c4c9, emissive: 0xb8bcc1, emissiveIntensity: ei, metalness: 0.35, roughness: 0.3 }),
  white: () => new THREE.MeshStandardMaterial({ color: 0xf8f8f9, metalness: 0.2, roughness: 0.35 }),
  glow: (c = 0xb5b9be, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }),
};

// ---------- 2D icon painters (for textures) ----------
export const ic = {
  wifi(g, cx, cy, s, col = '#fff', lw) {
    g.strokeStyle = col; g.fillStyle = col; g.lineCap = 'round'; g.lineWidth = lw || s * 0.11;
    for (let i = 1; i <= 3; i++) { g.beginPath(); g.arc(cx, cy + s * 0.42, s * 0.3 * i, -Math.PI * 0.8, -Math.PI * 0.2); g.stroke(); }
    g.beginPath(); g.arc(cx, cy + s * 0.42, s * 0.09, 0, 7); g.fill();
  },
  bell(g, cx, cy, s, col = '#fff') {
    g.fillStyle = col; g.beginPath(); g.moveTo(cx - s * 0.42, cy + s * 0.28); g.quadraticCurveTo(cx - s * 0.3, cy + s * 0.1, cx - s * 0.3, cy - s * 0.12); g.arc(cx, cy - s * 0.12, s * 0.3, Math.PI, 0); g.quadraticCurveTo(cx + s * 0.3, cy + s * 0.1, cx + s * 0.42, cy + s * 0.28); g.closePath(); g.fill();
    g.beginPath(); g.arc(cx, cy + s * 0.4, s * 0.09, 0, 7); g.fill();
  },
  coin(g, cx, cy, s, col = '#fff', txt = '$') {
    g.strokeStyle = col; g.lineWidth = s * 0.09; g.beginPath(); g.arc(cx, cy, s * 0.4, 0, 7); g.stroke();
    g.fillStyle = col; g.font = `900 ${s * 0.5}px Montserrat`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, cx, cy + s * 0.03);
  },
  phone(g, cx, cy, s, col = '#fff') {
    g.strokeStyle = col; g.lineWidth = s * 0.08; rr(g, cx - s * 0.24, cy - s * 0.4, s * 0.48, s * 0.8, s * 0.08); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(cx, cy + s * 0.3, s * 0.04, 0, 7); g.fill();
  },
  card(g, cx, cy, s, col = '#fff') {
    g.strokeStyle = col; g.lineWidth = s * 0.08; rr(g, cx - s * 0.42, cy - s * 0.28, s * 0.84, s * 0.56, s * 0.07); g.stroke();
    g.fillStyle = col; g.fillRect(cx - s * 0.42, cy - s * 0.1, s * 0.84, s * 0.1);
  },
  doc(g, cx, cy, s, col = '#fff') {
    g.strokeStyle = col; g.lineWidth = s * 0.07; g.lineCap = 'round'; rr(g, cx - s * 0.28, cy - s * 0.4, s * 0.56, s * 0.8, s * 0.05); g.stroke();
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(cx - s * 0.15, cy - s * 0.17 + i * s * 0.16); g.lineTo(cx + s * 0.15, cy - s * 0.17 + i * s * 0.16); g.stroke(); }
  },
  check(g, cx, cy, s, col = '#fff') {
    g.strokeStyle = col; g.lineWidth = s * 0.14; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx - s * 0.28, cy); g.lineTo(cx - s * 0.06, cy + s * 0.22); g.lineTo(cx + s * 0.3, cy - s * 0.22); g.stroke();
  },
  wallet(g, cx, cy, s, col = '#fff') {
    g.strokeStyle = col; g.lineWidth = s * 0.08; rr(g, cx - s * 0.42, cy - s * 0.26, s * 0.84, s * 0.56, s * 0.08); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(cx + s * 0.22, cy + s * 0.02, s * 0.06, 0, 7); g.fill();
  },
  sim(g, cx, cy, s, col = '#fff') {
    g.strokeStyle = col; g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(cx - s * 0.3, cy - s * 0.4); g.lineTo(cx + s * 0.1, cy - s * 0.4); g.lineTo(cx + s * 0.3, cy - s * 0.2); g.lineTo(cx + s * 0.3, cy + s * 0.4); g.lineTo(cx - s * 0.3, cy + s * 0.4); g.closePath(); g.stroke();
    rr(g, cx - s * 0.14, cy - s * 0.1, s * 0.28, s * 0.28, s * 0.04); g.stroke();
  },
  cap(g, cx, cy, s, col = '#fff') {
    g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - s * 0.3); g.lineTo(cx + s * 0.45, cy - s * 0.08); g.lineTo(cx, cy + s * 0.14); g.lineTo(cx - s * 0.45, cy - s * 0.08); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx - s * 0.25, cy + s * 0.02); g.lineTo(cx - s * 0.25, cy + s * 0.22); g.quadraticCurveTo(cx, cy + s * 0.38, cx + s * 0.25, cy + s * 0.22); g.lineTo(cx + s * 0.25, cy + s * 0.02); g.lineTo(cx, cy + s * 0.14); g.closePath(); g.fill();
  },
  chat(g, cx, cy, s, col = '#fff') {
    g.fillStyle = col; rr(g, cx - s * 0.4, cy - s * 0.32, s * 0.8, s * 0.56, s * 0.14); g.fill();
    g.beginPath(); g.moveTo(cx - s * 0.18, cy + s * 0.2); g.lineTo(cx - s * 0.3, cy + s * 0.42); g.lineTo(cx, cy + s * 0.22); g.fill();
  },
};

export function glassCardTex(title, sub, iconFn, accent = '#aeb2b8', w = 640, h = 200) {
  const c = mkCanvas(w, h), g = c.getContext('2d');
  rr(g, 6, 6, w - 12, h - 12, 38);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(51,55,60,.92)'); gr.addColorStop(1, 'rgba(28,30,33,.92)');
  g.fillStyle = gr; g.fill(); g.lineWidth = 4; g.strokeStyle = accent; g.stroke();
  g.fillStyle = accent; g.beginPath(); g.arc(100, h / 2, 56, 0, 7); g.fill();
  iconFn(g, 100, h / 2, 76, '#fff');
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = '800 44px Montserrat'; g.fillText(title, 184, h / 2 - 4);
  g.fillStyle = '#cccfd2'; g.font = '600 30px Montserrat'; g.fillText(sub, 184, h / 2 + 44);
  return cTex(c);
}
