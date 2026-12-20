import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scene, cam, mkCanvas, cTex, rr, ic, glowSprite, makeParticles, makeRing, setRing, mat, seg, eOut, eOut5, eBack, eInOut, lerp, clamp, smooth, rimB, rimP, fillC } from './core.js';

export const PAY_START = 35.8;
const DEFS = [
  { a: '#7b8494', b: '#262b35', top: 'TRANSFER BANK', big: 'BCA', sub: '', hit: 37.15 },
  { a: '#97a0b0', b: '#303644', top: 'TRANSFER BANK', big: 'JAGO', sub: '', hit: 39.1 },
  { a: '#b2bac8', b: '#3c4352', top: 'CASH', big: 'CASH', sub: 'KHUSUS DAERAH ASYIR', hit: 40.55 },
];

function cardTex(d, i) {
  const w = 1024, h = 640, c = mkCanvas(w, h), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, d.a); gr.addColorStop(1, d.b);
  rr(g, 0, 0, w, h, 56); g.fillStyle = gr; g.fill();
  g.save(); rr(g, 0, 0, w, h, 56); g.clip();
  // diagonal sheen + circuit lines
  const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,.18)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.save(); g.translate(w * 0.2, 0); g.rotate(0.35); g.fillRect(0, -200, 220, 1200); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(w - 40 - k * 46, h); g.lineTo(w - 40 - k * 46, h - 80 - k * 34); g.lineTo(w, h - 130 - k * 34); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(w - 120, 120, 260, 0, 7); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 6; rr(g, 4, 4, w - 8, h - 8, 54); g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(255,255,255,.92)'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14;
  if (i < 2) {
    // chip
    g.fillStyle = '#f1f2f3'; rr(g, 70, 70, 110, 84, 16); g.fill(); g.strokeStyle = '#bec2c7'; g.lineWidth = 4; g.beginPath(); g.moveTo(125, 70); g.lineTo(125, 154); g.moveTo(70, 112); g.lineTo(180, 112); g.stroke();
    ic.wifi(g, w - 130, 120, 100, 'rgba(255,255,255,.9)');
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '800 54px Montserrat'; g.fillText(d.top, 70, 300);
    g.fillStyle = '#fff'; g.font = '900 230px Montserrat'; g.fillText(d.big, 62, 500);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '700 36px Orbitron, Montserrat'; g.fillText('BABEH CELL', 70, 590);
  } else {
    // banknote glyph + coins
    g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, 70, 64, 170, 100, 16); g.fill(); g.fillStyle = d.b; g.beginPath(); g.arc(155, 114, 30, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(300, 150, 36, 0, 7); g.fill(); g.fillStyle = d.b; g.font = '900 40px Montserrat'; g.textAlign = 'center'; g.fillText('$', 300, 164); g.textAlign = 'left';
    g.fillStyle = '#fff'; g.font = '900 230px Montserrat'; g.fillText(d.big, 62, 430);
    g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, 66, 470, 780, 92, 46); g.fill(); g.fillStyle = d.b; g.font = '800 50px Montserrat'; g.fillText(d.sub, 104, 535);
  }
  return cTex(c);
}

export function buildPay() {
  const root = new THREE.Group(); scene.add(root);
  const cards = DEFS.map((d, i) => {
    const h = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(2.84, 1.78, 0.1, 5, 0.12), new THREE.MeshPhysicalMaterial({ color: 0x2f3237, metalness: 0.9, roughness: 0.2, clearcoat: 1 }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.755), new THREE.MeshBasicMaterial({ map: cardTex(d, i), transparent: true, toneMapped: false })); face.position.z = 0.056;
    const glow = glowSprite(new THREE.Color(d.a).getHex(), 6.0, 0.0); glow.position.z = -0.2;
    h.add(body, face, glow); root.add(h); return { h, glow, d, face };
  });
  const sparks = makeParticles(240, [12, 12, 8], { seed: 71, size: 22, flow: new THREE.Vector3(0, 0.6, 0.2) }); root.add(sparks);
  const rings = [0, 1].map((i) => { const r = makeRing(i ? 0xc5c8cc : 0xb5b9be, 0.05); r.position.z = -1.5; root.add(r); return r; });
  return {
    root,
    update(t) {
      const u = t - PAY_START; root.visible = t >= PAY_START - 0.02 && t < 42.75;
      if (!root.visible) return;
      const Y = [1.1, -0.85, -2.8];
      cards.forEach((c, i) => {
        const ts = 0.35 + i * 0.22; const k = seg(u, ts, ts + 0.7); const e = eOut5(k);
        const out = seg(t, 42.4, 42.75);
        const hit = c.d.hit; const act = smooth(hit - 0.05, hit + 0.2, t) * (1 - smooth(hit + 1.4, hit + 1.8, t));
        const sc = (0.12 + 0.88 * eBack(k)) * (1 + 0.09 * act) * (1 - out * 0.3);
        c.h.visible = k > 0 && out < 1;
        c.h.position.set(lerp(i % 2 ? 7 : -7, 0, e) + Math.sin(u * 0.9 + i) * 0.05, Y[i] + Math.sin(u * 1.5 + i * 1.7) * 0.07 + (1 - e) * (i - 1) * -2, lerp(-4, 0.4 * act, e));
        c.h.rotation.set(-0.12 + Math.sin(u * 1.1 + i) * 0.04, lerp(i % 2 ? 1.6 : -1.6, 0, e) + Math.sin(u * 0.8 + i * 2) * 0.1 + (1 - act) * 0.0, lerp(i % 2 ? -0.5 : 0.5, 0, e) + Math.sin(u * 1.3 + i) * 0.012);
        c.h.scale.setScalar(Math.max(0.001, sc));
        c.glow.material.opacity = 0.12 + 0.85 * act;
      });
      sparks.material.uniforms.uT.value = t;
      rings.forEach((r, i) => setRing(r, ((u * 0.45 + i / 2) % 1), 9, 1.5));
      const ang = Math.sin(u * 0.5) * 0.12;
      cam.position.set(Math.sin(ang) * 18.2, 0.5, Math.cos(ang) * 18.2); cam.lookAt(0, -0.2, 0);
      rimB.position.set(-5, 2, 4); rimP.position.set(5, 0, 4); fillC.position.set(0, 3, 9);
    },
  };
}
