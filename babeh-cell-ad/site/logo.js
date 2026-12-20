import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as opentype from '/node_modules/opentype.js/dist/opentype.mjs';
import { mat, seg, eOut, eBack, eOut5, glowSprite, rng, lerp, clamp, eInOut } from './core.js';

export const logoTex = await new Promise((res) => new THREE.TextureLoader().load('/site/logo.png', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }));

export async function loadFont() {
  const buf = await (await fetch('/node_modules/@fontsource/montserrat/files/montserrat-latin-900-normal.woff')).arrayBuffer();
  return opentype.parse(buf);
}

function glyph(font, ch, size, depth) {
  const p = font.getPath(ch, 0, 0, size);
  const sp = new THREE.ShapePath();
  for (const c of p.commands) {
    if (c.type === 'M') sp.moveTo(c.x, -c.y);
    else if (c.type === 'L') sp.lineTo(c.x, -c.y);
    else if (c.type === 'Q') sp.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y);
    else if (c.type === 'C') sp.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
  }
  const shapes = sp.toShapes(false);
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: size * 0.035, bevelSize: size * 0.03, bevelSegments: 3, curveSegments: 10 });
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const adv = font.getAdvanceWidth(ch, size);
  return { g, adv, cx: (bb.min.x + bb.max.x) / 2, cy: (bb.min.y + bb.max.y) / 2, w: bb.max.x - bb.min.x };
}

// Word of extruded letters. Returns {group, letters:[{mesh,fx,fy,w}], width}
function makeWord(font, text, size, mats, track = 0.06) {
  const group = new THREE.Group(); const letters = [];
  let x = 0; const items = [];
  for (const ch of text) { const gl = glyph(font, ch, size, size * 0.3); items.push(gl); }
  const total = items.reduce((a, g) => a + g.adv, 0) + track * size * (items.length - 1);
  x = -total / 2;
  items.forEach((gl, i) => {
    const g = gl.g.clone(); g.translate(-gl.cx, -gl.cy, -size * 0.15);
    const m = new THREE.Mesh(g, mats(i)); const holder = new THREE.Group(); holder.add(m);
    const fx = x + gl.cx; holder.position.set(fx, 0, 0); group.add(holder);
    letters.push({ holder, mesh: m, fx, w: gl.w }); x += gl.adv + track * size;
  });
  return { group, letters, width: total };
}

export function makeLogo(font, S = 1) {
  const root = new THREE.Group();
  const size = 1.0 * S;
  const word1 = makeWord(font, 'BABEH', size, () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.22, clearcoat: 1, emissive: 0xdbdde0, emissiveIntensity: 0.55, envMapIntensity: 1.7 }));
  const blueMat = () => new THREE.MeshPhysicalMaterial({ color: 0x8e97a7, emissive: 0x2a303a, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.24, clearcoat: 1, envMapIntensity: 1.1 });
  const word2 = makeWord(font, 'CELL', size, () => blueMat(), 0.2);
  word1.group.position.y = 0.55 * S; word2.group.position.y = -0.62 * S;
  root.add(word1.group, word2.group);

  // emblem: glass badge with signal arcs
  const emb = new THREE.Group(); emb.position.set(0, 1.95 * S, 0);
  const R = 0.86 * S;
  const lt = logoTex; 
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.03, R * 1.03, 0.16 * S, 72), new THREE.MeshPhysicalMaterial({ color: 0xc9d0da, metalness: 1, roughness: 0.18, clearcoat: 1, envMapIntensity: 1.8 }));
  body.rotation.x = Math.PI / 2; emb.add(body);
  const faceM = () => new THREE.MeshBasicMaterial({ map: lt, toneMapped: false });
  const f1 = new THREE.Mesh(new THREE.CircleGeometry(R, 72), faceM()); f1.position.z = 0.082 * S; emb.add(f1);
  const f2 = new THREE.Mesh(new THREE.CircleGeometry(R, 72), faceM()); f2.position.z = -0.082 * S; f2.rotation.y = Math.PI; emb.add(f2);
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(R * 1.06, 0.035 * S, 12, 96), mat.glow(0xe8edf5, 1)); emb.add(ringM);
  const arcs = [];
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09 * S, 16, 16), mat.glow(0xe1e3e5, 1)); emb.add(orb);
  const eg = glowSprite(0xaeb2b8, 3.4 * S, 0.9); eg.position.z = -0.2; emb.add(eg);
  root.add(emb);

  // reflection copy (floor mirror)
  const refl = new THREE.Group();
  const rm = () => new THREE.MeshBasicMaterial({ color: 0xb0b5bb, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending });
  const reflMeshes = [];
  for (const w of [word1, word2]) for (const l of w.letters) { const m = new THREE.Mesh(l.mesh.geometry, rm()); const h = new THREE.Group(); h.add(m); refl.add(h); reflMeshes.push({ h, l, w }); }
  const sweep = new THREE.PointLight(0xe6e7e8, 0, 12, 1.4); root.add(sweep);

  const api = {
    root, word1, word2, emb, refl, reflMeshes, floorY: -1.65 * S,
    // k: build progress seconds since start. t0 = start; style 'build' | 'final'
    update(u, opts = {}) {
      const r = rng(11);
      const all = [...word1.letters, ...word2.letters];
      all.forEach((l, i) => {
        const rr1 = rng(100 + i); const ox = (rr1() - 0.5) * 9, oy = (rr1() - 0.5) * 9 + 3, oz = 6 + rr1() * 8;
        const delay = (i < 5 ? i * 0.07 : 0.42 + (i - 5) * 0.08);
        const k = seg(u, 0.25 + delay, 0.25 + delay + 0.75);
        const e = eOut5(k);
        const y0 = l.holder.parent === word1.group ? 0 : 0;
        l.holder.position.set(lerp(l.fx + ox, l.fx, e), lerp(oy, 0, e), lerp(oz, 0, e));
        l.holder.rotation.set((1 - e) * (rr1() - 0.5) * 8, (1 - e) * (rr1() - 0.5) * 10, (1 - e) * (rr1() - 0.5) * 5);
        const sc = clamp(k * 6) * (1 + (1 - clamp(k * 1.4)) * 0.0); l.holder.scale.setScalar(Math.max(0.0001, sc));
        if (opts.pulse) { const p = 1 + 0.03 * Math.sin(u * 6 - i * 0.5) * opts.pulse; l.holder.scale.multiplyScalar(p); }
      });
      // emblem pop
      const ek = seg(u, 0.05, 0.8);
      emb.scale.setScalar(Math.max(0.0001, eBack(ek) * (ek > 0 ? 1 : 0)));
      emb.rotation.y = (1 - eOut(ek)) * Math.PI * 2 + Math.sin(u * 1.3) * 0.18;
      emb.rotation.x = Math.sin(u * 1.1) * 0.08;
      arcs.forEach((a, i) => { const lit = 0.55 + 0.45 * Math.max(0, Math.sin(u * 4 - i * 0.9)); a.material.color.setRGB(lit, lit, lit); if (i === 2) a.material.color.setRGB(0.55 * lit + 0.2, 0.3 * lit, lit + 0.3); });
      ringM.rotation.z = u * 0.6;
      orb.position.set(Math.cos(u * 2.2) * 0.93 * S, Math.sin(u * 2.2) * 0.93 * S, 0);
      // mirror
      refl.position.y = this.floorY * 2; refl.scale.y = -1;
      reflMeshes.forEach(({ h, l, w }) => { h.position.copy(l.holder.position).add(w.group.position); h.rotation.copy(l.holder.rotation); h.scale.copy(l.holder.scale); });
      // light sweep across text
      const sk = opts.sweepAt != null ? seg(u, opts.sweepAt, opts.sweepAt + 0.9) : 0;
      sweep.intensity = sk > 0 && sk < 1 ? 80 : 0; sweep.position.set(lerp(-3.5, 3.5, sk) * S, 0.5 * S, 1.2 * S);
    },
  };
  return api;
}
