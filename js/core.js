// Inti bersama: util, material berkabut atmosfer, pemuat aset.
import * as THREE from 'three';
export { THREE };
export const V3 = THREE.Vector3;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const dampA = (a, b, k, dt) => a + wrapA(b - a) * (1 - Math.exp(-k * dt));
export function rng(seed) { let s = (seed * 48271 + 11) % 2147483647; const f = () => (s = (s * 16807) % 2147483647) / 2147483647; f(); f(); f.r = (a, b) => a + f() * (b - a); f.pick = a => a[Math.floor(f() * a.length)]; f.i = n => Math.floor(f() * n); return f; }

// Uniform global yang dipakai semua material
export const U = {
  uTime: { value: 0 }, uSunDir: { value: new V3(0, 1, 0) }, uNight: { value: 0 }, uFogD: { value: 0.0016 },
  uFogCool: { value: new THREE.Color(0x9db4c8) }, uFogWarm: { value: new THREE.Color(0xffc38a) },
};
export const FOG_PARS = `
uniform vec3 uSunDir,uFogCool,uFogWarm;uniform float uFogD,uTime,uNight;varying vec3 vFV;
vec3 fogTint(vec3 wd){float s=max(dot(wd,uSunDir),0.);return mix(uFogCool,uFogWarm,clamp(pow(s,2.5)*.75+pow(s,18.)*.45,0.,1.3));}
vec3 applyFog(vec3 c){float d=length(vFV);vec3 wd=normalize((vec4(vFV,0.)*viewMatrix).xyz);
 float f=1.-exp(-pow(d*uFogD,1.2)*(1.-.45*clamp(wd.y*3.,0.,1.)));return mix(c,fogTint(wd),f);}`;

let matId = 0;
// Bungkus material three.js: kabut atmosfer + tambalan khusus (vert/frag)
export function mat(M, patch = {}) {
  const key = 'lk' + (patch.key || (Object.keys(patch).length ? 'p' + matId++ : ''));
  M.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, patch.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <fog_pars_vertex>', 'varying vec3 vFV;uniform float uTime;\n' + (patch.vpars || ''))
      .replace('#include <fog_vertex>', 'vFV=mvPosition.xyz;\n' + (patch.vend || ''));
    if (patch.vert) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + patch.vert);
    s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', FOG_PARS + '\n' + (patch.fpars || ''))
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=applyFog(gl_FragColor.rgb);');
    if (patch.map) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + patch.map);
    if (patch.rough) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + patch.rough);
    if (patch.emis) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + patch.emis);
  };
  M.customProgramCacheKey = () => key;
  return M;
}
export const std = (p, patch) => mat(new THREE.MeshStandardMaterial(p), patch);

// ---- pemuat dengan kemajuan
export const load = { total: 0, done: 0, on: null };
const track = p => { load.total++; return p.then(v => { load.done++; load.on?.(load.done / load.total); return v; }); };
export let maxAniso = 4; export const setAniso = v => (maxAniso = v);
const TL = new THREE.TextureLoader();
export function tex(url, { srgb = true, repeat = true, flip = true } = {}) {
  return track(new Promise((ok, no) => TL.load(url, t => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flip;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; ok(t);
  }, undefined, () => no(new Error('gagal memuat ' + url)))));
}
export const bin = url => track(fetch(url).then(r => { if (!r.ok) throw new Error('gagal memuat ' + url); return r.json(); }).then(j => { const s = atob(j.b64), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return unpack(a.buffer); }));
const TA = { Float32Array, Int16Array, Int8Array, Uint8Array, Uint16Array };
function unpack(b) {
  const jl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, jl))), o = { ...h };
  for (const [n, t, off, len] of h.buf) o[n] = new TA[t](b, 4 + jl + off, len); return o;
}

// ---- pembuat geometri gabungan (quad/box bertekstur dalam satu mesh)
export class Bucket {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get empty() { return !this.i.length; }
  // a,b,c,d berlawanan jarum jam dilihat dari depan; uv = [u0,v0,u1,v1]
  quad(a, b, c, d, uv, col = [1, 1, 1]) {
    const k = this.p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { this.n.push(nx, ny, nz); this.c.push(...col); }
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // kotak dengan uv meter/scale; faces: string n,s,e,w,t,b
  box(x0, y0, z0, x1, y1, z1, sc = 0.25, col, faces = 'nsewt') {
    const s = sc;
    if (faces.includes('s')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0 * s, y0 * s, x1 * s, y1 * s], col);
    if (faces.includes('n')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [-x1 * s, y0 * s, -x0 * s, y1 * s], col);
    if (faces.includes('e')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [-z1 * s, y0 * s, -z0 * s, y1 * s], col);
    if (faces.includes('w')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [z0 * s, y0 * s, z1 * s, y1 * s], col);
    if (faces.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [x0 * s, -z1 * s, x1 * s, -z0 * s], col);
    if (faces.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0 * s, z0 * s, x1 * s, z1 * s], col);
  }
  // tambahkan geometri three.js apa saja
  add(g, m, col = [1, 1, 1], uvs = 1) {
    if (m) { g = g.clone(); g.applyMatrix4(m); }
    const k = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, C = g.attributes.color;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.u.push(T ? T.getX(i) * uvs : 0, T ? T.getY(i) * uvs : 0); this.c.push(col[0] * (C ? C.getX(i) : 1), col[1] * (C ? C.getY(i) : 1), col[2] * (C ? C.getZ(i) : 1));
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(k + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(k + i);
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g;
  }
  mesh(m, { cast = true, recv = true } = {}) { const o = new THREE.Mesh(this.geo(), m); o.castShadow = cast; o.receiveShadow = recv; o.matrixAutoUpdate = false; return o; }
}
export const M4 = (x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(sx, sy, sz));
export const rgb = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };
// geometri berwarna verteks dari daftar bagian: [geo, matrix, warna]
export function parts(list) { const b = new Bucket(); for (const [g, m, c] of list) b.add(g, m, typeof c === 'number' || typeof c === 'string' ? rgb(c) : c); return b.geo(); }
export const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cyl = (a, b, h, s = 12, o = false) => new THREE.CylinderGeometry(a, b, h, s, 1, o);

// ---- dunia tabrakan 2D (kotak sejajar sumbu + lingkaran) dalam kisi
export class Solid {
  constructor(cell = 12) { this.s = cell; this.g = new Map(); }
  key(x, z) { return Math.floor(x / this.s) * 4096 + Math.floor(z / this.s); }
  _put(o, x0, z0, x1, z1) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) { const k = i * 4096 + j; let a = this.g.get(k); if (!a) this.g.set(k, a = []); a.push(o); } }
  box(x0, z0, x1, z1, h = 20, y = 0) { const o = { b: 1, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h, y }; this._put(o, o.x0, o.z0, o.x1, o.z1); return o; }
  circle(x, z, r, h = 3) { const o = { x, z, r, h, y: 0 }; this._put(o, x - r, z - r, x + r, z + r); return o; }
  // dorong keluar lingkaran (px,pz,r); hasil di out {x,z,hit,nx,nz}
  push(px, pz, r, out, y = 0) {
    out.x = px; out.z = pz; out.hit = 0; out.nx = 0; out.nz = 0; const s = this.s;
    for (let i = Math.floor((px - r) / s); i <= Math.floor((px + r) / s); i++) for (let j = Math.floor((pz - r) / s); j <= Math.floor((pz + r) / s); j++) {
      const a = this.g.get(i * 4096 + j); if (!a) continue;
      for (const o of a) {
        if (y > o.h || o.y > y + 2) continue; let dx, dz, d, pen;
        if (o.b) {
          const cx = clamp(out.x, o.x0, o.x1), cz = clamp(out.z, o.z0, o.z1); dx = out.x - cx; dz = out.z - cz; d = Math.hypot(dx, dz);
          if (d >= r) continue;
          if (d < 1e-5) { const l = out.x - o.x0, R = o.x1 - out.x, t = out.z - o.z0, b = o.z1 - out.z, m = Math.min(l, R, t, b); dx = m === l ? -1 : m === R ? 1 : 0; dz = dx ? 0 : m === t ? -1 : 1; pen = m + r; d = 1; } else pen = r - d;
        } else { dx = out.x - o.x; dz = out.z - o.z; d = Math.hypot(dx, dz) || 1e-4; if (d >= r + o.r) continue; pen = r + o.r - d; }
        dx /= d; dz /= d; out.x += dx * pen; out.z += dz * pen; out.hit = Math.max(out.hit, pen); out.nx = dx; out.nz = dz;
      }
    } return out;
  }
  // jarak bebas sinar kamera dari (x,y,z) arah (dx,dy,dz) sampai max
  ray(x, y, z, dx, dy, dz, max, r = 0.25) {
    for (let t = 0.4; t < max; t += 0.25) {
      const px = x + dx * t, py = y + dy * t, pz = z + dz * t, a = this.g.get(this.key(px, pz)); if (!a) continue;
      for (const o of a) if (o.b && py < o.h && py > o.y && px > o.x0 - r && px < o.x1 + r && pz > o.z0 - r && pz < o.z1 + r) return Math.max(0.35, t - 0.3);
    } return max;
  }
}
