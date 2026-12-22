// Kota Kairo: jalan, blok, gedung prosedural, perabot jalan, Sungai Nil.
import { THREE, V3, U, Bucket, M4, std, mat, rng, rgb, clamp, lerp, tex, Solid, Box, Cyl, parts } from './core.js';
import { propGeos, palmGeos, treeGeos } from './props.js';
import { buildAzhar, buildHussein, buildKhan, buildFar } from './landmarks.js';
export const RX = [-380, -250, -110, 40, 200, 330], RZ = [-210, -100, 0, 110, 220];
export const WX = [15, 10, 10, 10, 10, 10], WZ = [10, 10, 17, 10, 10];
export const BOUND = { x0: -395.2, x1: 338.6, z0: -218.6, z1: 228.6 };
const SW = 3.6; // lebar trotoar
const KIND = [['dt', 'dt', 'dt', 'isl', 'mod'], ['dt', 'dt', 'KHAN', 'HUSEIN', 'mod'], ['dt', 'dt', 'isl', 'AZHAR', 'flat'], ['mod', 'dt', 'brick', 'brick', 'PARK']];
export const blockRect = (i, j) => ({ x0: RX[i] + WX[i] / 2, x1: RX[i + 1] - WX[i + 1] / 2, z0: RZ[j] + WZ[j] / 2, z1: RZ[j + 1] - WZ[j + 1] / 2, kind: KIND[j][i] });
export const groundY = (x, z) => { // trotoar lebih tinggi dari aspal
  if (x < -387.5) return .15; if (x < RX[0] || x > RX[5] + 5 || z < RZ[0] - 5 || z > RZ[4] + 5) return x > RX[5] + 5 || z < RZ[0] - 5 || z > RZ[4] + 5 ? .15 : 0;
  let i = 0, j = 0; while (i < 4 && x > RX[i + 1]) i++; while (j < 3 && z > RZ[j + 1]) j++; const b = blockRect(i, j);
  if (j !== 9 && Math.abs(z) < 1.3 && x > RX[0] + 14 && x < RX[5] - 14 && !nearCross(x)) return .15; // median
  return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 ? .15 : 0;
};
const nearCross = x => RX.some(r => Math.abs(x - r) < 14);

export async function loadCityTextures() {
  const n = { srgb: false }, T = {}, L = (k, f, o) => tex('assets/tex/' + f + '.webp', o).then(t => (T[k] = t)); const jobs = [];
  for (const s of ['f_mod', 'f_dt', 'f_brick', 'f_isl', 'shops', 'signs', 'pattern']) jobs.push(L(s, s + '_c'), L(s + 'N', s + '_n', n), L(s + 'M', s + '_m', n));
  jobs.push(L('asphalt', 'asphalt_c'), L('asphaltN', 'asphalt_n', n), L('asphaltM', 'asphalt_m', n), L('pave', 'pave_c'), L('paveN', 'pave_n', n), L('plaster', 'plaster_c'), L('plasterN', 'plaster_n', n), L('stone', 'stone_c'), L('stoneN', 'stone_n', n), L('marble', 'marble_c'), L('grass', 'grass_c'), L('sand', 'sand_c'), L('leaf', 'leaf', { repeat: false }), L('waterN', 'water_n', n), L('noise', 'noise', n));
  await Promise.all(jobs); return T;
}
export function makeMats(T, q) {
  const wp = { vpars: 'varying vec3 vWP;', vend: 'vWP=(modelMatrix*vec4(transformed,1.)).xyz;', fpars: 'varying vec3 vWP;uniform sampler2D tNz;', uniforms: { tNz: { value: T.noise } } };
  const macro = 'diffuseColor.rgb*=.74+.52*texture2D(tNz,vWP.xz*.011+vWP.y*.013).r;', s = (p, x) => std({ roughness: 1, metalness: 0, vertexColors: true, ...p }, x), nv = v => new THREE.Vector2(v, v), M = {};
  const nm = q.normal, spill = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.56,.28)*uNight*.34*exp(-max(vWP.y,0.)*.11);';
  for (const k of ['f_mod', 'f_dt', 'f_brick', 'f_isl']) M[k] = s({ map: T[k], normalMap: nm ? T[k + 'N'] : null, roughnessMap: T[k + 'M'] }, {
    key: 'facade', ...wp, map: macro + 'diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,14.,vWP.y));',
    emis: `{vec2 wc=floor(vMapUv*2.);float h=fract(sin(dot(wc,vec2(12.9898,78.233)))*43758.5453);float on=step(.46,h)*uNight;vec3 w=mix(vec3(1.,.66,.30),vec3(1.,.86,.62),fract(h*7.));if(h>.92)w=vec3(.45,.75,1.);float g=texelRoughness.r;totalEmissiveRadiance+=g*w*on*(.35+.9*fract(h*13.))*(.35+diffuseColor.rgb*2.6);metalnessFactor=max(metalnessFactor,g*.42);diffuseColor.rgb*=1.-g*.25;}` + spill });
  M.shops = s({ map: T.shops, normalMap: nm ? T.shopsN : null, roughnessMap: T.shopsM }, { key: 'shops', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*texelRoughness.r*mix(.32,1.15,uNight);' });
  M.signs = s({ map: T.signs, roughnessMap: T.signsM }, { key: 'signs', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*texelRoughness.r*mix(.25,2.3,uNight);' });
  const surf = (k, o = {}, x = '') => s({ map: T[k], normalMap: nm ? T[k + 'N'] : null, ...o }, { key: 'surf' + k, ...wp, map: macro + x, emis: spill.replace('.34', '.22') });
  M.plaster = surf('plaster', { roughness: .95 }); M.stone = surf('stone', { roughness: .92 }); M.pave = surf('pave', { roughness: .88 }); M.marble = surf('marble', { roughness: .22, normalMap: null }, '');
  M.sand = surf('sand', { roughness: 1, normalMap: null }); M.grass = surf('grass', { roughness: 1, normalMap: null });
  M.asphalt = s({ map: T.asphalt, normalMap: nm ? T.asphaltN : null, roughnessMap: T.asphaltM, normalScale: nv(.9), vertexColors: false }, { key: 'asph', ...wp, map: 'diffuseColor.rgb*=.70+.62*texture2D(tNz,vWP.xz*.009).r;diffuseColor.rgb*=.9+.2*texture2D(tNz,vWP.xz*.06+.4).g;', rough: 'roughnessFactor*=mix(.62,1.12,texture2D(tNz,vWP.xz*.017+.2).r);', emis: spill.replace('.34', '.5') });
  M.pattern = s({ map: T.pattern, normalMap: nm ? T.patternN : null, roughnessMap: T.patternM, metalness: .25 }, { key: 'pat' });
  M.mark = s({ roughness: .75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { key: 'mark', ...wp, map: 'if(texture2D(tNz,vWP.xz*.55).b+texture2D(tNz,vWP.xz*.07).g*.5>.98)discard;', emis: spill.replace('.34', '.5') });
  M.prop = s({ roughness: .78 }, { key: 'prop', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.56,.28)*uNight*.17;' }); M.metal = s({ roughness: .36, metalness: .85 }, { key: 'metal' }); M.cloth = s({ roughness: .95, side: THREE.DoubleSide }, { key: 'cloth', vert: 'transformed.xz+=sin(uTime*1.7+position.x*2.+position.y)*.03*max(0.,-position.y+.0);' });
  M.bulb = s({ roughness: .5 }, { key: 'bulb', emis: 'totalEmissiveRadiance+=vColor.rgb*(.02+uNight*9.);' });
  M.glow = s({ roughness: .4 }, { key: 'glow', emis: 'totalEmissiveRadiance+=vColor.rgb*mix(.55,4.5,uNight);' });
  const sway = 'float sw=sin(uTime*1.1+(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).x*.3+position.x*.4)*.5+sin(uTime*2.3+position.z)*.25;transformed.xz+=sw*vec2(.10,.06)*max(0.,length(position.xz)-.2)*.6;transformed.y+=sw*.05*length(position.xz);';
  M.leaf = std({ map: T.leaf, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .72 }, { key: 'leaf', vert: sway, emis: 'vec3 vdw=normalize((vec4(vFV,0.)*viewMatrix).xyz);totalEmissiveRadiance+=diffuseColor.rgb*uFogWarm*(pow(max(dot(vdw,uSunDir),0.),2.)*.75+.05)*(1.-uNight)+diffuseColor.rgb*vec3(1.,.6,.32)*uNight*.13;' });
  // genangan cahaya lampu jalan (aditif)
  M.pool = mat(new THREE.MeshBasicMaterial({ color: 0xffa04a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), { key: 'pool', vpars: 'varying vec2 vP;', vend: 'vP=position.xy;', fpars: 'varying vec2 vP;', map: 'float r=length(vP)*2.;diffuseColor.a=pow(max(0.,1.-r),2.)*uNight*.5;' });
  // air Nil
  M.water = std({ color: 0x1b2a2a, roughness: .09, metalness: 0, envMapIntensity: 1.35 }, { key: 'water', ...wp, uniforms: { ...wp.uniforms, tW: { value: T.waterN } }, fpars: wp.fpars + 'uniform sampler2D tW;', emis: `{vec2 p=vWP.xz;float t=uTime;vec3 a=texture2D(tW,p*.035+vec2(t*.010,t*.016)).xyz+texture2D(tW,p*.011-vec2(t*.006,-t*.004)).xyz*1.2+texture2D(tW,p*.13+vec2(-t*.03,t*.02)).xyz*.55;vec3 n=normalize(vec3((a.xy-1.375)*mix(.62,.10,smoothstep(20.,420.,length(vFV))),1.)).xzy;normal=normalize((viewMatrix*vec4(n.x,n.y,-n.z,0.)).xyz);diffuseColor.rgb=mix(vec3(.035,.055,.045),vec3(.05,.06,.05),n.x);}` });
  return M;
}

export class City {
  constructor(scene, T, q) {
    this.scene = scene; this.T = T; this.q = q; this.solid = new Solid(12); this.M = makeMats(T, q); this.geos = propGeos(); this.inst = new Map(); this.cull = []; this.spots = {}; this.pages = []; this.lamps = []; this.dyn = [];
    this.lampPos = []; const p3 = [palmGeos(3), palmGeos(8), palmGeos(21)]; p3.forEach((p, i) => { this.geos['palmT' + i] = p.trunk; this.geos['palmC' + i] = p.crown; }); [5, 9].forEach((s, i) => { const t = treeGeos(s); this.geos['treeT' + i] = t.trunk; this.geos['treeC' + i] = t.crown; });
  }
  // antri instance per blok agar bisa disembunyikan sesuai jarak
  put(type, m, color, chunk, mt = 'prop', far = 170, cast = true) { const k = type + '|' + chunk; let a = this.inst.get(k); if (!a) this.inst.set(k, a = { type, mt, far, cast, list: [] }); a.list.push([m, color]); }
  chunkAt(x, z) { return Math.floor(x / 90) + ',' + Math.floor(z / 90); }
  putAt(type, x, y, z, ry = 0, o = {}) { this.put(type, M4(x, y, z, ry, o.s || 1, o.sy || o.s || 1, o.s || 1), o.c, this.chunkAt(x, z), o.m, o.far, o.cast ?? true); if (o.r) this.solid.circle(x, z, o.r, o.h || 2); }
  palm(x, z, R, y = .15) { const i = R.i(3), s = R.r(.82, 1.2), a = R() * 6.28; this.putAt('palmT' + i, x, y, z, a, { s, far: 420, r: .28, h: 8 }); this.putAt('palmC' + i, x, y, z, a, { s, far: 420, m: 'leaf' }); }
  tree(x, z, R, y = .15) { const i = R.i(2), s = R.r(.85, 1.25), a = R() * 6.28; this.putAt('treeT' + i, x, y, z, a, { s, far: 300, r: .22, h: 4 }); this.putAt('treeC' + i, x, y, z, a, { s, far: 300, m: 'leaf' }); }
  lamp(x, z, ry, old) { if (old) { this.putAt('lampOld', x, .15, z, ry, { r: .12, h: 4, far: 200 }); this.putAt('lampOldBulb', x, .15, z, ry, { m: 'bulb', far: 260, cast: false }); this.lampPos.push(new V3(x, 3.6, z)); this.pool(x, z, 9); } else { this.putAt('lamp', x, .15, z, ry, { r: .16, h: 8, far: 260 }); this.putAt('lampBulb', x, .15, z, ry, { m: 'bulb', far: 420, cast: false }); const px = x + Math.sin(ry) * 2.1, pz = z + Math.cos(ry) * 2.1; this.lampPos.push(new V3(px, 7.4, pz)); this.pool(px, pz, 17); } }
  pool(x, z, s) { this.put('pool', M4(x, groundY(x, z) + .025, z, 0, s, s, s, -Math.PI / 2), null, this.chunkAt(x, z), 'pool', 330, false); }

  build() {
    this.geos.pool = new THREE.PlaneGeometry(1, 1); const { scene, M, solid } = this; const R = rng(2026);
    this.ground(R); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) this.block(i, j, R); this.ring(R); this.corniche(R); this.streets(R); buildFar(this, R);
    // rampungkan instance
    const c = new THREE.Color(); for (const [, a] of this.inst) {
      const g = this.geos[a.type], m = new THREE.InstancedMesh(g, M[a.mt], a.list.length), ctr = new V3(); a.list.forEach(([mm, col], i) => { m.setMatrixAt(i, mm); if (col !== undefined && col !== null) m.setColorAt(i, c.set(col)); else if (a.list.some(l => l[1] != null)) m.setColorAt(i, c.set(0xffffff)); ctr.add(new V3().setFromMatrixPosition(mm)); });
      m.castShadow = a.cast && this.q.shadow > 0; m.receiveShadow = a.mt !== 'pool'; m.computeBoundingSphere(); m.matrixAutoUpdate = false; if (a.mt === 'pool') m.renderOrder = 2; scene.add(m); this.cull.push({ m, c: ctr.multiplyScalar(1 / a.list.length), far: a.far * (this.q.far || 1), pool: a.mt === 'pool' });
    } this.inst.clear();
  }
  update(cam) { const n = U.uNight.value; for (const o of this.cull) o.m.visible = Math.hypot(o.c.x - cam.x, o.c.z - cam.z) < o.far && (!o.pool || n > .02); for (const f of this.dyn) f(cam); }

  ground() {
    const { scene, M } = this; const g = new THREE.PlaneGeometry(960, 700, 1, 1); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 960 / 8, uv.getY(i) * 700 / 8); const m = new THREE.Mesh(g, M.asphalt); m.position.set(92.5, 0, 5); m.receiveShadow = true; scene.add(m);
    // marka jalan
    const b = new Bucket(), W = [.62, .60, .55], Y = [.66, .47, .12]; const q = (x0, z0, x1, z1, c) => b.quad([x0, .012, z1], [x1, .012, z1], [x1, .012, z0], [x0, .012, z0], [0, 0, 1, 1], c);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const z0 = RZ[j] + WZ[j] / 2 + 6, z1 = RZ[j + 1] - WZ[j + 1] / 2 - 6; for (let z = z0; z < z1 - 2; z += 6) q(RX[i] - .07, z, RX[i] + .07, z + 2.6, i ? W : Y); for (const s of [-1, 1]) q(RX[i] + s * (WX[i] / 2 - .35) - .06, z0, RX[i] + s * (WX[i] / 2 - .35) + .06, z1, Y); }
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const x0 = RX[i] + WX[i] / 2 + 6, x1 = RX[i + 1] - WX[i + 1] / 2 - 6; if (j === 2) { for (const s of [-1, 1]) for (let x = x0; x < x1 - 2; x += 6) q(x, s * 4.9 - .07, x + 2.6, s * 4.9 + .07, W); } else for (let x = x0; x < x1 - 2; x += 6) q(x, RZ[j] - .07, x + 2.6, RZ[j] + .07, W); for (const s of [-1, 1]) q(x0, RZ[j] + s * (WZ[j] / 2 - .35) - .06, x1, RZ[j] + s * (WZ[j] / 2 - .35) + .06, Y); }
    // zebra cross
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const hx = WX[i] / 2, hz = WZ[j] / 2; for (const s of [-1, 1]) { if ((s < 0 && i > 0) || (s > 0 && i < 5)) for (let z = -hz + .6; z < hz - .5; z += 1.05) q(RX[i] + s * (hx + 3) - 1.4, RZ[j] + z, RX[i] + s * (hx + 3) + 1.4, RZ[j] + z + .52, W); if ((s < 0 && j > 0) || (s > 0 && j < 4)) for (let x = -hx + .6; x < hx - .5; x += 1.05) q(RX[i] + x, RZ[j] + s * (hz + 3) - 1.4, RX[i] + x + .52, RZ[j] + s * (hz + 3) + 1.4, W); } }
    scene.add(b.mesh(M.mark, { cast: false }));
  }
  // pelat trotoar dengan kerb belang hitam-putih khas Kairo
  slab(B, K, x0, z0, x1, z1, top = true) {
    const y = .15; if (top) B.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0 / 4, -z1 / 4, x1 / 4, -z0 / 4], [1, 1, 1]);
    const st = (a, b, f) => { const n = Math.max(1, Math.round((b - a) / 1.2)); for (let i = 0; i < n; i++) f(a + (b - a) * i / n, a + (b - a) * (i + 1) / n, i & 1 ? [.62, .60, .55] : [.10, .10, .10]); };
    st(x0, x1, (a, b, c) => { K.quad([a, 0, z1], [b, 0, z1], [b, y, z1 - .03], [a, y, z1 - .03], [0, 0, 1, 1], c); K.quad([b, 0, z0], [a, 0, z0], [a, y, z0 + .03], [b, y, z0 + .03], [0, 0, 1, 1], c); K.quad([a, y + .003, z1 - .02], [b, y + .003, z1 - .02], [b, y + .003, z1 - .24], [a, y + .003, z1 - .24], [0, 0, 1, 1], c); K.quad([a, y + .003, z0 + .24], [b, y + .003, z0 + .24], [b, y + .003, z0 + .02], [a, y + .003, z0 + .02], [0, 0, 1, 1], c); });
    st(z0, z1, (a, b, c) => { K.quad([x1, 0, b], [x1, 0, a], [x1 - .03, y, a], [x1 - .03, y, b], [0, 0, 1, 1], c); K.quad([x0, 0, a], [x0, 0, b], [x0 + .03, y, b], [x0 + .03, y, a], [0, 0, 1, 1], c); K.quad([x1 - .24, y + .003, b], [x1 - .02, y + .003, b], [x1 - .02, y + .003, a], [x1 - .24, y + .003, a], [0, 0, 1, 1], c); K.quad([x0 + .02, y + .003, b], [x0 + .24, y + .003, b], [x0 + .24, y + .003, a], [x0 + .02, y + .003, a], [0, 0, 1, 1], c); });
  }
  buckets() { const o = {}; return new Proxy(o, { get: (t, k) => t[k] || (t[k] = new Bucket()) }); }
  flush(B, opt) { for (const k in B) if (!B[k].empty) { const m = B[k].mesh(this.M[k], { cast: !['pave', 'marble', 'grass', 'sand'].includes(k), ...opt }); this.scene.add(m); } }

  block(i, j, R) {
    const r = blockRect(i, j), B = this.buckets(); this.slab(B.pave, B.prop, r.x0, r.z0, r.x1, r.z1); const L = { x0: r.x0 + SW, x1: r.x1 - SW, z0: r.z0 + SW, z1: r.z1 - SW };
    if (r.kind === 'AZHAR') buildAzhar(this, B, r, R); else if (r.kind === 'HUSEIN') buildHussein(this, B, r, R); else if (r.kind === 'KHAN') buildKhan(this, B, r, L, R); else if (r.kind === 'PARK') this.park(B, r, R);
    else { this.lots(B, L, r.kind, R, 'nsew'); this.solid.box(L.x0, L.z0, L.x1, L.z1, 60); }
    this.flush(B);
  }
  // deret gedung mengelilingi persegi L
  lots(B, L, kind, R, sides, D = 13) {
    const row = (a0, a1, f) => { let a = a0; while (a < a1 - 1) { let w = 3.2 * (3 + R.i(4)); if (a1 - a - w < 10) w = a1 - a; f(a, a + w); a += w; } };
    if (sides.includes('n')) row(L.x0, L.x1, (a, b) => this.building(B, a, L.z0, b, L.z0 + D, kind, R, 'n' + (a === L.x0 ? 'w' : '') + (b === L.x1 ? 'e' : '')));
    if (sides.includes('s')) row(L.x0, L.x1, (a, b) => this.building(B, a, L.z1 - D, b, L.z1, kind, R, 's' + (a === L.x0 ? 'w' : '') + (b === L.x1 ? 'e' : '')));
    if (sides.includes('w')) row(L.z0 + D, L.z1 - D, (a, b) => this.building(B, L.x0, a, L.x0 + D, b, kind, R, 'w'));
    if (sides.includes('e')) row(L.z0 + D, L.z1 - D, (a, b) => this.building(B, L.x1 - D, a, L.x1, b, kind, R, 'e'));
  }
  building(B, x0, z0, x1, z1, kind, R, street, o = {}) {
    let st = kind; if (kind === 'mod') st = R.pick(['mod', 'mod', 'mod', 'brick', 'dt']); if (kind === 'brick') st = R.pick(['brick', 'brick', 'mod']); if (kind === 'flat') st = R.pick(['mod', 'brick', 'mod']); if (kind === 'dt') st = R.pick(['dt', 'dt', 'dt', 'mod']);
    const fl = o.floors || { mod: 5 + R.i(5), dt: 4 + R.i(4), brick: 4 + R.i(4), isl: 2 + R.i(2) }[st], G = o.g || 4.1, FH = 3.2, y0 = .15, yT = y0 + G + fl * FH, chunk = this.chunkAt((x0 + x1) / 2, (z0 + z1) / 2);
    const tint = rgb({ mod: R.pick([0xffffff, 0xf4e4c8, 0xe9d2b4, 0xdfe0da, 0xf2d8c0, 0xd9c7a8]), dt: R.pick([0xffffff, 0xf6ead0, 0xe6dcc8, 0xf3dcc0, 0xdcd6c6]), brick: R.pick([0xffffff, 0xf0dcd0, 0xe0c8b8]), isl: R.pick([0xffffff, 0xf4e8d4, 0xe8dcc8]) }[st]), F = B['f_' + st], uo = R.i(8), vo = R.i(8);
    const side = { s: { o: [x0, z1], d: [1, 0], n: [0, 1], w: x1 - x0, ry: 0 }, n: { o: [x1, z0], d: [-1, 0], n: [0, -1], w: x1 - x0, ry: Math.PI }, e: { o: [x1, z1], d: [0, -1], n: [1, 0], w: z1 - z0, ry: Math.PI / 2 }, w: { o: [x0, z0], d: [0, 1], n: [-1, 0], w: z1 - z0, ry: -Math.PI / 2 } };
    for (const k of 'nsew') {
      const s = side[k], onSt = street.includes(k), bays = Math.max(1, Math.round(s.w / 3.2)), bw = s.w / bays, pt = (u, y, n = 0) => [s.o[0] + s.d[0] * u + s.n[0] * n, y, s.o[1] + s.d[1] * u + s.n[1] * n];
      F.quad(pt(0, y0 + G), pt(s.w, y0 + G), pt(s.w, yT), pt(0, yT), [uo, vo, uo + bays / 2, vo + fl / 2], tint);
      if (!onSt) { B.plaster.quad(pt(0, y0), pt(s.w, y0), pt(s.w, y0 + G), pt(0, y0 + G), [0, 0, s.w / 3, G / 3], tint.map(v => v * .8)); continue; }
      // lantai dasar: toko
      const cells = Math.max(1, Math.round(s.w / 4.9)), cw = s.w / cells; for (let c = 0; c < cells; c++) {
        const door = c === (cells >> 1), id = o.shop?.[c] ?? (door ? 14 : R() < .24 ? 12 + R.i(2) : R.pick(kind === 'isl' ? [0, 3, 7, 10, 15, 15, 10, 0] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 5])), U0 = (id % 4) / 4, V0 = 1 - ((id >> 2) + 1) / 4, e = .002;
        B.shops.quad(pt(c * cw, y0), pt((c + 1) * cw, y0), pt((c + 1) * cw, y0 + G), pt(c * cw, y0 + G), [U0 + e, V0 + e, U0 + .25 - e, V0 + .25 - e], [1, 1, 1]);
        if (id < 12 || id === 15) if (R() < .55) { const p = pt((c + .5) * cw, y0 + G * .76, .02); this.put('awning', M4(p[0], p[1], p[2], s.ry, cw / 4.7, 1, 1), R.pick([0xa83a2c, 0x2d6b4f, 0x2a5a8c, 0xc08a2a, 0x7a2f4a, 0x3c6f78, 0xb5562a]), chunk, 'cloth', 170); }
        if (R() < .22 && id < 12) { // papan neon vertikal menonjol
          const q = pt(c * cw + .2, 0, 0), sg = R.i(8), a = y0 + G + .5, h = 3.6, u0 = sg / 8 + .001, n0 = s.n, w = 1.5, t = .1 * 1, dx = s.d[0] * t, dz = s.d[1] * t; const A = [q[0] + n0[0] * .15, q[2] + n0[1] * .15], C = [q[0] + n0[0] * (w + .15), q[2] + n0[1] * (w + .15)];
          B.signs.quad([A[0] - dx, a, A[1] - dz], [C[0] - dx, a, C[1] - dz], [C[0] - dx, a + h, C[1] - dz], [A[0] - dx, a + h, A[1] - dz], [u0, .501, u0 + .123, .999]); B.signs.quad([C[0] + dx, a, C[1] + dz], [A[0] + dx, a, A[1] + dz], [A[0] + dx, a + h, A[1] + dz], [C[0] + dx, a + h, C[1] + dz], [u0, .501, u0 + .123, .999]);
        }
      }
      // pita di atas toko + cornice
      const bx = (y, h, out, bk, col) => { const a = pt(-out * .0, y, out), b = pt(s.w, y, out), a2 = pt(0, y + h, out), b2 = pt(s.w, y + h, out), a0 = pt(0, y + h, 0), b0 = pt(s.w, y + h, 0), c0 = pt(0, y, 0), d0 = pt(s.w, y, 0); bk.quad(a, b, b2, a2, [0, 0, s.w / 4, h / 4], col); bk.quad(a2, b2, b0, a0, [0, 0, s.w / 4, .1], col); bk.quad(c0, d0, b, a, [0, 0, s.w / 4, .1], col.map(v => v * .55)); };
      bx(y0 + G - .12, .3, .28, B.plaster, tint.map(v => v * .92)); if (st === 'dt') { bx(yT - .1, .55, .7, B.plaster, tint); bx(yT - .45, .35, .4, B.plaster, tint); } else if (st === 'isl') bx(yT - .1, .4, .35, B.stone, tint); else bx(yT - .1, .28, .12, B.plaster, tint);
      // relief: balkon, AC, jemuran
      const cols = []; for (let b = 0; b < bays; b++) cols.push(R()); const pb = { mod: .5, brick: .42, dt: .4, isl: 0 }[st] * this.q.detail, pa = { mod: .34, brick: .22, dt: .16, isl: .05 }[st] * this.q.detail;
      for (let f = 0; f < fl; f++) for (let b = 0; b < bays; b++) {
        const u = (b + .5) * bw, y = y0 + G + f * FH; if (cols[b] < pb) { const p = pt(u, y + .42, 0); this.put(st === 'dt' ? 'balIron' : 'balWall', M4(p[0], p[1], p[2], s.ry, Math.min(1, bw / 3)), st === 'dt' ? null : new THREE.Color(...tint).getHex(), chunk, 'prop', 190); if (R() < .3) { const q = pt(u, y + 1.32, 1.24); this.put('laundry', M4(q[0], q[1], q[2], s.ry), null, chunk, 'cloth', 110); } }
        else if (R() < pa) { const p = pt(u + bw * .33, y + .75, 0); this.put('ac', M4(p[0], p[1], p[2], s.ry), null, chunk, 'prop', 120); }
      }
    }
    // atap
    B.plaster.quad([x0, yT, z1], [x1, yT, z1], [x1, yT, z0], [x0, yT, z0], [0, 0, (x1 - x0) / 3, (z1 - z0) / 3], [.55, .52, .47]); const ph = .95, t = .22, pc = tint.map(v => v * .95), pk = st === 'isl' ? B.stone : B.plaster;
    pk.box(x0, yT, z0, x1, yT + ph, z0 + t, .33, pc); pk.box(x0, yT, z1 - t, x1, yT + ph, z1, .33, pc); pk.box(x0, yT, z0, x0 + t, yT + ph, z1, .33, pc); pk.box(x1 - t, yT, z0, x1, yT + ph, z1, .33, pc);
    if (R() < .7) { const cx = lerp(x0 + 3, x1 - 3, R()), cz = lerp(z0 + 3, z1 - 3, R()); B.plaster.box(cx - 1.6, yT, cz - 1.6, cx + 1.6, yT + 2.6, cz + 1.6, .33, pc); }
    const nd = Math.round(R.r(1, 6) * this.q.detail); for (let i = 0; i < nd; i++) { const x = R.r(x0 + 1, x1 - 1), z = R.r(z0 + 1, z1 - 1); this.put('dish', M4(x, yT, z, R.r(2.0, 2.9)), null, chunk, 'prop', 200); } if (R() < .6) this.put('tank', M4(R.r(x0 + 1.5, x1 - 1.5), yT, R.r(z0 + 1.5, z1 - 1.5)), R.pick([0x2f5f9a, 0xd8d4c8, 0x23262a, 0xb8b2a2]), chunk, 'prop', 260);
    if (st === 'mod' && R() < .22 && street.length) { // papan reklame atap
      const k = street[0], s = side[k], id = R.i(4), w = Math.min(9, s.w * .8), h = w * .55, u = s.w / 2 - w / 2, pt = (a, y) => [s.o[0] + s.d[0] * a - s.n[0] * .6, y, s.o[1] + s.d[1] * a - s.n[1] * .6]; B.signs.quad(pt(u, yT + 1.6), pt(u + w, yT + 1.6), pt(u + w, yT + 1.6 + h), pt(u, yT + 1.6 + h), [id / 4 + .001, .10, id / 4 + .249, .40]); B.prop.quad(pt(u + w, yT + 1.6), pt(u, yT + 1.6), pt(u, yT + 1.6 + h), pt(u + w, yT + 1.6 + h), [0, 0, 1, 1], [.12, .12, .12]); for (const a of [u + .5, u + w - .5]) { const p = pt(a, 0); B.prop.box(p[0] - .06, yT, p[2] - .06, p[0] + .06, yT + 1.7, p[2] + .06, 1, [.1, .1, .1]); }
    }
    return { yT };
  }
  park(B, r, R) {
    B.grass.quad([r.x0 + 4, .17, r.z1 - 4], [r.x1 - 4, .17, r.z1 - 4], [r.x1 - 4, .17, r.z0 + 4], [r.x0 + 4, .17, r.z0 + 4], [0, 0, 20, 17]); const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; B.pave.box(cx - 2, .1, r.z0 + 3, cx + 2, .19, r.z1 - 3, .25, [1, 1, 1], 't'); B.pave.box(r.x0 + 3, .1, cz - 2, r.x1 - 3, .192, cz + 2, .25, [1, 1, 1], 't');
    // kolam & paviliun
    const cy = Cyl(6, 6.3, .7, 28); B.stone.add(cy, M4(cx, .4, cz), [1, 1, 1], 6); this.solid.circle(cx, cz, 6.3, .8); const w = new THREE.Mesh(new THREE.CircleGeometry(5.6, 28).rotateX(-Math.PI / 2), this.M.water); w.position.set(cx, .77, cz); this.scene.add(w); B.stone.add(Cyl(.5, .8, 1.8, 10), M4(cx, 1.2, cz), [1, 1, 1], 2); B.stone.add(Cyl(1.5, .3, .4, 16), M4(cx, 2.1, cz), [1, 1, 1], 2);
    for (let i = 0; i < 38; i++) { const x = R.r(r.x0 + 7, r.x1 - 7), z = R.r(r.z0 + 7, r.z1 - 7); if (Math.abs(x - cx) < 4 || Math.abs(z - cz) < 4 || Math.hypot(x - cx, z - cz) < 9) continue; R() < .45 ? this.palm(x, z, R) : this.tree(x, z, R); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; this.putAt('bench', cx + Math.cos(a) * 9, .17, cz + Math.sin(a) * 9, Math.atan2(-Math.cos(a), -Math.sin(a)), { r: .7, h: .9 }); this.lamp(cx + Math.cos(a) * 11, cz + Math.sin(a) * 11, 0, true); }
    this.spots.park = [cx + 10, cz + 1];
  }
  ring(R) { // deret gedung di balik batas peta
    const B = this.buckets(), z0 = RZ[0] - WZ[0] / 2 - SW, z1 = RZ[4] + WZ[4] / 2 + SW, xe = RX[5] + WX[5] / 2 + SW; this.slab(B.pave, B.prop, RX[0] - 7.5, z0 - 14, xe + 30, z0 + SW); this.slab(B.pave, B.prop, RX[0] - 7.5, z1 - SW, xe + 30, z1 + 14); this.slab(B.pave, B.prop, xe - SW, z0 + SW, xe + 14, z1 - SW);
    const row = (a0, a1, f) => { let a = a0; while (a < a1 - 1) { let w = 3.2 * (4 + R.i(4)); if (a1 - a - w < 11) w = a1 - a; f(a, a + w); a += w; } };
    row(-372, xe + 20, (a, b) => { this.building(B, a, z0 - 14, b, z0, 'mod', R, 's'); this.building(B, a, z1, b, z1 + 14, 'mod', R, 'n'); }); row(z0, z1, (a, b) => this.building(B, xe, a, xe + 14, b, 'mod', R, 'w')); this.solid.box(-372, z0 - 14, xe + 20, z0, 60); this.solid.box(-372, z1, xe + 20, z1 + 14, 60); this.solid.box(xe, z0, xe + 14, z1, 60); this.flush(B);
    for (const z of [RZ[0] - 12, RZ[4] + 12]) for (let x = -386; x < -373; x += 2.3) this.putAt('barrier', x, 0, z, 0, { r: 1.1, h: 1 });
  }
  corniche(R) {
    const { scene, M } = this, B = this.buckets(), x0 = -396, x1 = -387.5, a = -330, b = 340; this.slab(B.pave, B.prop, x0, a, x1, b); B.stone.box(x0 - .5, -6, a, x0 + .4, .55, b, .25, [1, 1, 1], 'wte'); // tanggul
    for (let z = a; z < b; z += 2.6) { B.stone.box(x0 - .35, .5, z - .16, x0 + .2, 1.25, z + .16, .3); } B.stone.box(x0 - .4, 1.18, a, x0 + .28, 1.36, b, .25); for (let z = a; z < b; z += .52) B.prop.box(x0 - .1, .5, z - .03, x0 - .02, 1.2, z + .03, 1, [.16, .22, .2], 'ewns');
    this.flush(B); for (let z = -204; z < 216; z += 12.5) { this.palm(-389.6, z + 4, R); if ((z / 12.5 | 0) % 2 === 0) this.putAt('bench', -393.6, .15, z, -Math.PI / 2, { r: .7, h: .9 }); if (((z + 204) / 12.5 | 0) % 2) this.lamp(-388.2, z - 2, Math.PI / 2); }
    const w = new THREE.Mesh(new THREE.PlaneGeometry(900, 2600).rotateX(-Math.PI / 2), M.water); w.position.set(-846, -2.6, 0); scene.add(w);
    // feluka berlayar
    const fg = this.geos.felucca, mt = this.M.clothSail = std({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }, { key: 'sail', emis: 'totalEmissiveRadiance+=vColor.rgb*uFogWarm*.10*(1.-uNight);' }); this.boats = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(fg, mt); m.castShadow = i < 3; m.position.set(-415 - R() * 120, -2.35, -240 + i * 62 + R() * 20); m.rotation.y = R() < .5 ? 0 : Math.PI; m.userData = { v: R.r(.6, 1.6), p: R() * 9 }; scene.add(m); this.boats.push(m); }
    this.boat = this.boats[4]; this.boat.position.set(-401, -2.35, 14); this.boat.rotation.y = 0; this.boat.userData.v = 0;
    this.dyn.push(() => { const t = U.uTime.value; for (const m of this.boats) { const u = m.userData; if (u.v) { m.position.z += Math.cos(m.rotation.y) * u.v * this.dt; if (Math.abs(m.position.z) > 420) m.position.z *= -.99; } m.position.y = -2.3 + Math.sin(t * .9 + u.p) * .06; m.rotation.z = Math.sin(t * .7 + u.p) * .035; m.rotation.x = Math.sin(t * .55 + u.p) * .02; } });
  }
  streets(R) {
    const { M } = this, B = this.buckets(); // median Jalan Al-Azhar
    for (let i = 0; i < 5; i++) { const x0 = RX[i] + 14, x1 = RX[i + 1] - 14; this.slab(B.sand, B.prop, x0, -1.2, x1, 1.2); B.grass.quad([x0 + .5, .17, .8], [x1 - .5, .17, .8], [x1 - .5, .17, -.8], [x0 + .5, .17, -.8], [0, 0, (x1 - x0) / 5, .3]); for (let x = x0 + 5; x < x1 - 3; x += 13) { this.palm(x, 0, R); if (((x - x0) / 13 | 0) % 2) { this.lamp(x + 6, .12, 0); this.lamp(x + 6, -.12, Math.PI); } } }
    this.flush(B);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
      const r = blockRect(i, j), g = .75; const edge = (n, f) => { for (let k = 0; k < n; k++) f((k + .5) / n, k); };
      const per = [['n', r.x1 - r.x0], ['s', r.x1 - r.x0], ['w', r.z1 - r.z0], ['e', r.z1 - r.z0]]; for (const [s, len] of per) { const main = (s === 's' && j === 1) || (s === 'n' && j === 2); edge(Math.floor(len / 9), (u, k) => { const x = s === 'w' ? r.x0 + g : s === 'e' ? r.x1 - g : lerp(r.x0 + 4, r.x1 - 4, u), z = s === 'n' ? r.z0 + g : s === 's' ? r.z1 - g : lerp(r.z0 + 4, r.z1 - 4, u), ry = { n: Math.PI, s: 0, w: -Math.PI / 2, e: Math.PI / 2 }[s]; if (r.kind === 'AZHAR' && s === 'n' && Math.abs(x - 110) < 7) return; const t = R(); if (k % 3 === 1 && !main) this.lamp(x, z, ry); else if (t < .34) this.tree(x, z, R); else if (t < .42) this.putAt('bin', x, .15, z, 0, { r: .28, h: .9, far: 110 }); else if (t < .5) this.putAt('bench', x, .15, z, ry + Math.PI, { r: .6, h: .9, far: 130 }); else if (t < .56) this.putAt('cart', x, .15, z, ry, { r: 1, h: 1.6, far: 130, m: 'prop' }); else if (t < .62) this.putAt('pot', x, .15, z, 0, { r: .42, h: .6, far: 110 }); }); }
    }
    // kabel listrik melintang di jalan kecil
    const pts = []; for (let k = 0; k < 90; k++) { const v = R() < .5, i = 1 + R.i(4), j = 1 + R.i(3); let a, b; if (v) { const z = lerp(RZ[0] + 12, RZ[4] - 12, R()); a = new V3(RX[i] - 8.6, R.r(6, 11), z); b = new V3(RX[i] + 8.6, R.r(6, 11), z + R.r(-5, 5)); } else { const z = [RZ[1], RZ[3]][R.i(2)], x = lerp(RX[1] + 12, RX[5] - 12, R()); a = new V3(x, R.r(6, 11), z - 8.6); b = new V3(x + R.r(-5, 5), R.r(6, 11), z + 8.6); } const S = 10; for (let s = 0; s < S; s++) for (const t of [s / S, (s + 1) / S]) { const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * .9; pts.push(p); } }
    const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), mat(new THREE.LineBasicMaterial({ color: 0x15130f }), { key: 'line' })); this.scene.add(l);
  }
}
