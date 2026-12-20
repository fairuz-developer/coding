import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scene, cam, mkCanvas, cTex, rr, ic, glowSprite, makeParticles, makeRing, setRing, mat, seg, eOut, eOut5, eBack, eInOut, eIn, lerp, clamp, smooth, rng, rimB, rimP, fillC, key, hemi } from './core.js';
import { makePhone } from './hook.js';

export const SERVICE_START = 18.6, SLOT = 2.2;
export const SERVICES = [
  { id: 'wifi', lines: ['TAJDID WIFI', '& IDHOFI'], accent: 0xaeb2b8 },
  { id: 'pulsa', lines: ['PULSA', 'ALL OPERATOR'], accent: 0xb5b9be },
  { id: 'khot', lines: ['KHOT', 'ARDI'], accent: 0xc5c8cc },
  { id: 'rusum', lines: ['PEMBAYARAN', 'RUSUM'], accent: 0xaeb2b8 },
  { id: 'syahadah', lines: ['PEMBAYARAN', 'SYAHADAH'], accent: 0xb5b9be },
  { id: 'fawry', lines: ['FAWRY', 'PAY'], accent: 0xc5c8cc },
  { id: 'vodafone', lines: ['VODAFONE', 'CASH'], accent: 0xaeb2b8 },
];

const metalBlue = () => new THREE.MeshPhysicalMaterial({ color: 0x91979f, metalness: 0.8, roughness: 0.2, clearcoat: 1, envMapIntensity: 1.4 });
const darkGlass = () => new THREE.MeshPhysicalMaterial({ color: 0x25282c, metalness: 0.7, roughness: 0.15, clearcoat: 1, envMapIntensity: 1.5 });
const paper = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.05, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.1 });
const coinMat = () => new THREE.MeshPhysicalMaterial({ color: 0xeeeff0, metalness: 1, roughness: 0.2, emissive: 0xaeb2b8, emissiveIntensity: 0.25, clearcoat: 1, envMapIntensity: 1.6 });
function coinMesh(r = 0.36, h = 0.09) { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), coinMat()); const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, h * 0.18, 8, 40), mat.glow(0xb5b9be, 0.9)); rim.rotation.x = Math.PI / 2; rim.position.y = h / 2 + 0.003; g.add(c, rim); return g; }
function planeTex(w, h, fn, sw = 512, sh = 512) { const c = mkCanvas(sw, sh), g = c.getContext('2d'); fn(g, sw, sh); return cTex(c); }
const lineAt = (a, b, c) => b + (c - b) * a;

// =============== individual service objects ===============
function wifiObj() {
  const g = new THREE.Group();
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 28), mat.chrome()); dot.position.y = -0.95; g.add(dot);
  const arcs = [1, 2, 3].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.66 * i, 0.15, 18, 80, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xaeb2b8, emissive: 0xaeb2b8, emissiveIntensity: 0.2, metalness: 0.4, roughness: 0.25 })); m.rotation.z = Math.PI / 4; m.position.y = -0.95; g.add(m); return m; });
  const waves = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.014, 6, 100, Math.PI / 2), mat.glow(0xd3d5d8)); r.rotation.z = Math.PI / 4; r.position.y = -0.95; g.add(r); return r; });
  const halo = glowSprite(0xaeb2b8, 6, 0.6); halo.position.set(0, 0.4, -0.6); g.add(halo);
  return {
    g, h: 3.0, upd(u) {
      const cyc = (u * 2.6) % 4.2;
      arcs.forEach((a, i) => { const on = smooth(i + 0.2, i + 0.6, cyc) * (1 - smooth(3.4, 3.9, cyc)); a.material.emissiveIntensity = 0.15 + on * 1.3; a.material.color.setHex(on > 0.5 ? 0xaeb2b8 : 0x737a84); a.scale.setScalar(1 + 0.05 * on); });
      waves.forEach((w, i) => { const k = (u * 0.9 + i / 3) % 1; const s = 0.8 + k * 3.4; w.scale.set(s, s, s); w.material.opacity = (1 - k) * 0.9; });
      g.rotation.y = Math.sin(u * 1.6) * 0.35;
    },
  };
}

function pulsaObj() {
  const g = new THREE.Group();
  const ph = makePhone(1.05, 2.15, 0.12); ph.group.scale.setScalar(1.0); g.add(ph.group);
  const orbCols = [0xaeb2b8, 0xb5b9be, 0xc5c8cc, 0xffffff];
  const orbs = orbCols.map((c) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 2), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.1, metalness: 0.2, roughness: 0.3 })); g.add(m); const gl = glowSprite(c, 0.8, 0.8); m.add(gl); return m; });
  const packets = []; for (let i = 0; i < 16; i++) { const s = glowSprite(orbCols[i % 4], 0.38, 1); g.add(s); packets.push(s); }
  function screen(u) {
    const c = ph.g, w = 540, h = 1100;
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#697079'); gr.addColorStop(1, '#1a1c1f'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = '800 44px Montserrat'; c.textAlign = 'center'; c.fillText('ISI PULSA', w / 2, 120);
    c.fillStyle = '#dbdde0'; c.font = '600 28px Montserrat'; c.fillText('SEMUA OPERATOR', w / 2, 168);
    const p = seg(u, 0.5, 1.7);
    c.lineWidth = 26; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(w / 2, 520, 170, 0, 7); c.stroke();
    c.strokeStyle = '#b5b9be'; c.beginPath(); c.arc(w / 2, 520, 170, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); c.stroke();
    if (p >= 1) { ic.check(c, w / 2, 520, 230, '#fff'); } else { c.fillStyle = '#fff'; c.font = '900 92px Montserrat'; c.fillText(Math.round(p * 100) + '%', w / 2, 552); }
    for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, 60, 780 + i * 62, w - 120, 44, 14); c.fill(); c.fillStyle = ['#aeb2b8', '#b5b9be', '#c5c8cc', '#fff'][i]; c.beginPath(); c.arc(90, 802 + i * 62, 12, 0, 7); c.fill(); }
    if (p >= 1) { c.fillStyle = '#b5b9be'; rr(c, 90, 1010, w - 180, 56, 28); c.fill(); }
    ph.tex.needsUpdate = true;
  }
  return {
    g, h: 2.45, upd(u) {
      screen(u);
      g.rotation.y = Math.sin(u * 1.5) * 0.4; g.rotation.z = Math.sin(u * 1.1) * 0.05;
      orbs.forEach((o, i) => { const a = u * 1.7 + i * Math.PI / 2; o.position.set(Math.cos(a) * 1.75, Math.sin(u * 2 + i) * 0.6 + 0.2, Math.sin(a) * 1.4); o.rotation.y = u * 2; });
      packets.forEach((s, i) => { const o = orbs[i % 4]; const k = (u * 1.3 + i * 0.37) % 1; s.position.lerpVectors(o.position, new THREE.Vector3(0, 0, 0.2), eIn(k)); s.material.opacity = Math.sin(k * Math.PI); });
    },
  };
}

function khotObj() {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-0.8, -1.05); sh.lineTo(0.8, -1.05); sh.lineTo(0.8, 0.55); sh.lineTo(0.35, 1.05); sh.lineTo(-0.8, 1.05); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.04, bevelSegments: 4 });
  const sim = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xa8adb3, metalness: 0.7, roughness: 0.22, clearcoat: 1, envMapIntensity: 1.4 }));
  sim.position.z = -0.05; g.add(sim);
  const chipTex = planeTex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f9f9fa'); gr.addColorStop(1, '#dfe1e3'); c.fillStyle = gr; rr(c, 6, 6, w - 12, h - 12, 30); c.fill(); c.strokeStyle = '#888e97'; c.lineWidth = 6; for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(w * i / 3, 6); c.lineTo(w * i / 3, h - 6); c.stroke(); c.beginPath(); c.moveTo(6, h * i / 3); c.lineTo(w - 6, h * i / 3); c.stroke(); } rr(c, 6, 6, w - 12, h - 12, 30); c.stroke(); }, 256, 256);
  const chip = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.58, 0.03, 3, 0.05), new THREE.MeshStandardMaterial({ map: chipTex, metalness: 0.6, roughness: 0.3 })); chip.position.set(-0.1, 0.12, 0.09); g.add(chip);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: planeTex(512, 128, (c) => { c.fillStyle = '#e6e7e8'; c.font = '800 70px Orbitron, Montserrat'; c.textAlign = 'center'; c.fillText('SIM CARD', 256, 88); }, 512, 128), transparent: true, toneMapped: false })); lab.position.set(-0.1, -0.7, 0.1); lab.scale.setScalar(0.75); g.add(lab);
  const bars = [0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(new RoundedBoxGeometry(0.2, 1, 0.2, 3, 0.05), new THREE.MeshStandardMaterial({ color: 0xb5b9be, emissive: 0xb5b9be, emissiveIntensity: 1.2, roughness: 0.3 })); m.position.x = 1.45 + i * 0.32; g.add(m); return m; });
  const pulses = [0, 1, 2].map(() => { const r = makeRing(0xd3d5d8, 0.05); r.position.set(-0.1, 0.12, 0.1); g.add(r); return r; });
  const halo = glowSprite(0xc5c8cc, 6, 0.3); halo.position.z = -0.6; g.add(halo);
  g.position.x = -0.5;
  return { g, h: 2.8, upd(u) { sim.parent.rotation.y = Math.sin(u * 1.5) * 0.5; bars.forEach((b, i) => { const k = (0.35 + 0.65 * smooth(0.3 + i * 0.22, 0.6 + i * 0.22, u)) * (0.9 + 0.1 * Math.sin(u * 6 + i)); const h = (0.4 + i * 0.4) * k; b.scale.y = Math.max(0.01, h); b.position.y = -1.0 + h / 2; }); pulses.forEach((r, i) => setRing(r, (u * 0.8 + i / 3) % 1, 2.2, 1.2)); } };
}

function rusumObj() {
  const g = new THREE.Group();
  const docTex = planeTex(512, 640, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fafafb'); gr.addColorStop(1, '#e8e9eb'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2b303a'; c.fillRect(0, 0, w, 110); c.fillStyle = '#fff'; c.font = '900 56px Montserrat'; c.textAlign = 'left'; c.fillText('RUSUM', 40, 76);
    c.fillStyle = '#e0e2e4'; for (let i = 0; i < 6; i++) { rr(c, 40, 160 + i * 64, i % 3 === 2 ? 260 : 430, 26, 10); c.fill(); }
    c.strokeStyle = '#aeb2b8'; c.lineWidth = 6; rr(c, 20, 20, w - 40, h - 40, 14); c.stroke();
  }, 512, 640);
  const doc = new THREE.Mesh(new RoundedBoxGeometry(1.75, 2.2, 0.07, 3, 0.04), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? paper(docTex) : mat.white()))); doc.position.x = -0.35; g.add(doc);
  const coins = []; for (let i = 0; i < 6; i++) { const c = coinMesh(0.4, 0.1); c.position.set(1.15, -1.0, 0.35); g.add(c); coins.push(c); }
  const badge = new THREE.Group(); const bd = new THREE.Mesh(new THREE.CircleGeometry(0.46, 40), new THREE.MeshBasicMaterial({ color: 0xa8adb3, toneMapped: false })); const bring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 8, 40), mat.glow(0xffffff, 1));
  const chk = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: planeTex(128, 128, (c) => ic.check(c, 64, 66, 100, '#fff'), 128, 128), transparent: true, toneMapped: false })); chk.position.z = 0.01; badge.add(bd, bring, chk); badge.position.set(0.55, 0.85, 0.35); g.add(badge);
  const pr = makeRing(0xd3d5d8, 0.05); pr.position.copy(badge.position); g.add(pr);
  const halo = glowSprite(0xaeb2b8, 6, 0.5); halo.position.z = -0.6; g.add(halo);
  return { g, h: 2.9, upd(u) { g.rotation.y = Math.sin(u * 1.4) * 0.4; doc.rotation.z = Math.sin(u * 1.8) * 0.04; doc.position.y = Math.sin(u * 2.2) * 0.06; coins.forEach((c, i) => { const ts = 0.45 + i * 0.16; const k = seg(u, ts, ts + 0.35); c.visible = k > 0; const fall = 1 - eOut(k); c.position.y = -1.0 + i * 0.12 + fall * 1.8 + Math.abs(Math.sin(k * 3.1)) * 0.0; c.scale.setScalar(Math.max(0.01, k * 4 > 1 ? 1 : k * 4)); c.rotation.y = u * 3; }); const bk = seg(u, 1.45, 1.85); badge.scale.setScalar(Math.max(0.001, eBack(bk))); setRing(pr, seg(u, 1.45, 2.1), 1.6, 1.4); } };
}

function syahadahObj() {
  const g = new THREE.Group();
  const certTex = planeTex(640, 460, (c, w, h) => {
    c.fillStyle = '#fbfbfb'; c.fillRect(0, 0, w, h); c.strokeStyle = '#aeb2b8'; c.lineWidth = 10; c.strokeRect(18, 18, w - 36, h - 36); c.strokeStyle = '#c5c8cc'; c.lineWidth = 3; c.strokeRect(34, 34, w - 68, h - 68);
    c.fillStyle = '#676e77'; c.font = '900 66px Montserrat'; c.textAlign = 'center'; c.fillText('SYAHADAH', w / 2, 140);
    c.fillStyle = '#e0e2e4'; for (let i = 0; i < 4; i++) { rr(c, 110 + (i % 2) * 20, 190 + i * 44, w - 220 - (i % 2) * 40, 20, 8); c.fill(); }
  }, 640, 460);
  const cert = new THREE.Mesh(new RoundedBoxGeometry(2.5, 1.8, 0.06, 3, 0.03), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? paper(certTex) : mat.white()))); cert.position.y = -0.55; cert.rotation.x = -0.12; g.add(cert);
  const seal = new THREE.Group(); const sd = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshStandardMaterial({ color: 0xaeb2b8, emissive: 0xaeb2b8, emissiveIntensity: 0.9 })); const sring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 32), mat.glow(0xffffff, 1)); const sstar = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: planeTex(128, 128, (c) => { ic.check(c, 64, 66, 90, '#fff'); }, 128, 128), transparent: true, toneMapped: false })); sstar.position.z = 0.01; seal.add(sd, sring, sstar); seal.position.set(0.85, -0.95, 0.12); g.add(seal);
  const cap = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.5), new THREE.MeshPhysicalMaterial({ color: 0x2f3237, metalness: 0.6, roughness: 0.25, clearcoat: 1 })); top.rotation.y = Math.PI / 4;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.36, 32), new THREE.MeshPhysicalMaterial({ color: 0x6c727c, metalness: 0.6, roughness: 0.3 })); base.position.y = -0.22;
  const tas = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 8), mat.glow(0xc5c8cc, 1)); tas.position.set(0.62, -0.28, 0.62); const tasB = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), mat.glow(0xe1e3e5, 1)); tasB.position.set(0.62, -0.68, 0.62);
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), mat.glow(0xffffff, 1)); btn.position.y = 0.08;
  cap.add(top, base, tas, tasB, btn); cap.position.y = 1.25; g.add(cap);
  const coin = coinMesh(0.28, 0.07); g.add(coin);
  const halo = glowSprite(0xb5b9be, 6, 0.5); halo.position.z = -0.8; g.add(halo);
  return { g, h: 3.2, upd(u) { g.rotation.y = Math.sin(u * 1.3) * 0.35; const kk = seg(u, 0.2, 0.9); cap.position.y = lerp(3.5, 1.25, eOut5(kk)) + Math.sin(u * 2.6) * 0.07; cap.rotation.y = (1 - eOut(kk)) * 6 + Math.sin(u * 1.5) * 0.25; cap.rotation.z = Math.sin(u * 2) * 0.05; seal.scale.setScalar(Math.max(0.001, eBack(seg(u, 0.9, 1.3)))); coin.position.set(Math.cos(u * 2.4) * 1.7, 0.3 + Math.sin(u * 3) * 0.2, Math.sin(u * 2.4) * 0.8 + 0.3); coin.rotation.set(Math.PI / 2 + Math.sin(u * 3) * 0.5, u * 4, 0); } };
}

function fawryObj() {
  const g = new THREE.Group();
  const term = new THREE.Group(); g.add(term);
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.6, 2.5, 0.32, 6, 0.2), darkGlass()); term.add(body);
  const rim = new THREE.Mesh(new RoundedBoxGeometry(1.64, 2.54, 0.12, 6, 0.21), new THREE.MeshPhysicalMaterial({ color: 0xcacdd1, metalness: 1, roughness: 0.2, envMapIntensity: 2 })); term.add(rim);
  const sc = mkCanvas(512, 800), sg = sc.getContext('2d'); const stex = cTex(sc);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 2.16), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false })); scr.position.z = 0.17; term.add(scr);
  const card = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.95, 0.04, 3, 0.1), new THREE.MeshPhysicalMaterial({ color: 0xc5c8cc, metalness: 0.5, roughness: 0.25, clearcoat: 1, emissive: 0x888e97, emissiveIntensity: 0.5 })); g.add(card);
  const cardStripe = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.16), new THREE.MeshBasicMaterial({ color: 0xeff0f1 })); cardStripe.position.set(0, 0.15, 0.025); card.add(cardStripe);
  const nfc = [0, 1, 2].map(() => { const r = makeRing(0xc4c6ca, 0.05); r.position.set(0, 0.2, 0.3); g.add(r); return r; });
  const halo = glowSprite(0xc5c8cc, 6, 0.5); halo.position.z = -0.8; g.add(halo);
  function screen(u) {
    const w = 512, h = 800; const gr = sg.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#707781'); gr.addColorStop(1, '#1f2225'); sg.fillStyle = gr; sg.fillRect(0, 0, w, h);
    sg.fillStyle = '#fff'; sg.font = '900 54px Montserrat'; sg.textAlign = 'center'; sg.fillText('FAWRY PAY', w / 2, 100);
    sg.fillStyle = 'rgba(255,255,255,.14)'; for (let i = 0; i < 3; i++) { rr(sg, 60, 170 + i * 74, w - 120, 50, 16); sg.fill(); }
    const paid = u > 1.15;
    if (!paid) { const pulse = 0.5 + 0.5 * Math.sin(u * 9); sg.fillStyle = `rgba(181,185,190,${0.75 + 0.25 * pulse})`; rr(sg, 70, 520, w - 140, 120, 60); sg.fill(); sg.fillStyle = '#1c1e21'; sg.font = '900 54px Montserrat'; sg.fillText('BAYAR', w / 2, 598); }
    else { sg.fillStyle = '#b5b9be'; sg.beginPath(); sg.arc(w / 2, 560, 120 * eBack(seg(u, 1.15, 1.5)), 0, 7); sg.fill(); if (u > 1.3) ic.check(sg, w / 2, 560, 210, '#1c1e21'); }
    stex.needsUpdate = true;
  }
  return { g, h: 3.1, upd(u) { screen(u); term.rotation.set(-0.12, Math.sin(u * 1.5) * 0.35 - 0.15, Math.sin(u * 1.2) * 0.04); const k = seg(u, 0.1, 0.8); card.position.set(lerp(3.2, 0.35, eOut5(k)), lerp(0.4, 0.2, eOut(k)) + Math.sin(u * 3) * 0.03, lerp(1.4, 0.62, eOut(k))); card.rotation.set(0.1, lerp(-0.9, 0.15, eOut(k)) - 0.15, lerp(0.5, -0.1, eOut(k))); card.visible = u < 1.7; nfc.forEach((r, i) => setRing(r, seg(u, 0.75 + i * 0.12, 1.5 + i * 0.12), 1.4, 1.3)); } };
}

function vodafoneObj() {
  const g = new THREE.Group();
  const w = new THREE.Group(); g.add(w);
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.4, 1.6, 0.6, 6, 0.2), new THREE.MeshPhysicalMaterial({ color: 0x717882, metalness: 0.7, roughness: 0.25, clearcoat: 1, envMapIntensity: 1.5 })); w.add(body);
  const flap = new THREE.Mesh(new RoundedBoxGeometry(2.45, 0.7, 0.64, 6, 0.2), new THREE.MeshPhysicalMaterial({ color: 0xa8adb3, metalness: 0.7, roughness: 0.2, clearcoat: 1, envMapIntensity: 1.5 })); flap.position.y = 0.55; w.add(flap);
  const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 32), mat.chrome()); snap.rotation.x = Math.PI / 2; snap.position.set(0.85, 0.0, 0.34); w.add(snap);
  const billTex = planeTex(512, 256, (c, ww, hh) => { const gr = c.createLinearGradient(0, 0, ww, hh); gr.addColorStop(0, '#f1f2f3'); gr.addColorStop(1, '#c4c6ca'); c.fillStyle = gr; c.fillRect(0, 0, ww, hh); c.strokeStyle = '#9399a1'; c.lineWidth = 10; c.strokeRect(12, 12, ww - 24, hh - 24); c.fillStyle = '#9399a1'; c.beginPath(); c.arc(ww / 2, hh / 2, 70, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '900 70px Montserrat'; c.textAlign = 'center'; c.fillText('$', ww / 2, hh / 2 + 24); }, 512, 256);
  const bills = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: billTex, side: THREE.DoubleSide, toneMapped: false })); g.add(m); return m; });
  const coins = [0, 1, 2].map(() => { const c = coinMesh(0.26, 0.07); g.add(c); return c; });
  const mkArrow = (col) => { const a = new THREE.Group(); const arc = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.045, 8, 60, Math.PI * 0.62), mat.glow(col, 1)); const head = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 12), mat.glow(col, 1)); head.position.set(Math.cos(Math.PI * 0.62) * 1.75, Math.sin(Math.PI * 0.62) * 1.75, 0); head.rotation.z = Math.PI * 0.62 + Math.PI; a.add(arc, head); g.add(a); return a; };
  const a1 = mkArrow(0xb5b9be), a2 = mkArrow(0xe1e3e5); a2.rotation.z = Math.PI;
  const halo = glowSprite(0xaeb2b8, 6, 0.5); halo.position.z = -0.8; g.add(halo);
  return { g, h: 2.8, upd(u) { w.rotation.set(0.12, Math.sin(u * 1.4) * 0.4, 0); w.rotation.z = Math.sin(u * 2) * 0.03; flap.rotation.x = -0.35 * (0.5 + 0.5 * Math.sin(u * 3)); bills.forEach((b, i) => { const k = (u * 0.8 + i * 0.25) % 1; const up = eOut(k); b.position.set((i - 1.5) * 0.45 + Math.sin(k * 6 + i) * 0.1, lerp(0.1, 1.7, up), 0.1 + i * 0.01); b.rotation.set(0.0, Math.sin(k * 5 + i) * 0.4, (i - 1.5) * 0.18); b.scale.setScalar(Math.sin(k * Math.PI) * 0.9 + 0.05); }); coins.forEach((c, i) => { const a = u * 2 + i * 2.1; c.position.set(Math.cos(a) * 2.1, -0.2 + Math.sin(a * 1.3) * 0.5, Math.sin(a) * 0.8 + 0.4); c.rotation.set(Math.PI / 2 + Math.sin(a) * 0.6, a * 2, 0); }); a1.rotation.z = u * 1.2; a2.rotation.z = Math.PI + u * 1.2; } };
}

const BUILDERS = [wifiObj, pulsaObj, khotObj, rusumObj, syahadahObj, fawryObj, vodafoneObj];

export function buildServices() {
  const root = new THREE.Group(); scene.add(root);
  const stage = new THREE.Group(); root.add(stage);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0x14161b, metalness: 0.3, roughness: 0.5, emissive: 0x1d2128, emissiveIntensity: 0.6 })); ped.position.y = -0.8; ped.scale.set(0.78, 1, 0.78); stage.add(ped);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.025, 8, 100), mat.glow(0xb5b9be, 1)); pedRing.rotation.x = Math.PI / 2; pedRing.position.y = -0.73; pedRing.scale.set(0.78, 0.78, 0.78); stage.add(pedRing);
  const halo1 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.012, 6, 120), mat.glow(0xaeb2b8, 0.8)); halo1.position.set(0, 0.6, -2); stage.add(halo1);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.01, 6, 120, Math.PI * 1.4), mat.glow(0xc5c8cc, 0.8)); halo2.position.set(0, 0.6, -2.4); stage.add(halo2);
  const dust = makeParticles(260, [10, 9, 8], { seed: 44, size: 20, flow: new THREE.Vector3(0, 0.7, 0.2) }); stage.add(dust);

  const objs = BUILDERS.map((b) => { const o = b(); o.g.visible = false; const holder = new THREE.Group(); holder.add(o.g); root.add(holder); o.holder = holder; return o; });

  // closing montage: ring of 7 icon badges
  const mont = new THREE.Group(); root.add(mont);
  const iconFns = [ic.wifi, (g, x, y, s, c) => ic.coin(g, x, y, s, c, 'P'), ic.sim, ic.doc, ic.cap, ic.card, ic.wallet];
  const cols = ['#aeb2b8', '#b5b9be', '#c5c8cc', '#aeb2b8', '#b5b9be', '#c5c8cc', '#aeb2b8'];
  const badges = iconFns.map((fn, i) => { const c = mkCanvas(256, 256), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, cols[i]); gr.addColorStop(1, '#303439'); g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke(); fn(g, 128, 128, 140, '#fff'); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: cTex(c), transparent: true, toneMapped: false, depthWrite: false })); mont.add(m); const gl = glowSprite(0xaeb2b8, 2.4, 0.7); gl.position.z = -0.05; m.add(gl); return m; });
  const core = glowSprite(0xaeb2b8, 7, 0.9); mont.add(core);
  const mring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.02, 6, 120), mat.glow(0xb5b9be, 0.9)); mont.add(mring);
  const spark = makeParticles(180, [8, 8, 6], { seed: 51, size: 20, flow: new THREE.Vector3(0, 0, 0) }); mont.add(spark);

  return {
    root, objs,
    // returns {idx,u} of active service or null
    update(t) {
      const sIdx = Math.floor((t - SERVICE_START) / SLOT);
      const inServ = t >= SERVICE_START - 0.02 && t < SERVICE_START + SLOT * 7;
      const inMont = t >= SERVICE_START + SLOT * 7 - 0.02 && t < 35.85;
      root.visible = inServ || inMont;
      stage.visible = inServ;
      mont.visible = inMont;
      objs.forEach((o, i) => { o.g.visible = false; o.holder.visible = false; });
      let idx = -1, u = 0;
      if (inServ) {
        idx = clamp(sIdx, 0, 6); u = t - (SERVICE_START + idx * SLOT);
        const o = objs[idx]; o.g.visible = true; o.holder.visible = true;
        const ein = seg(u, 0, 0.5), eout = seg(u, SLOT - 0.22, SLOT);
        const sc = Math.max(0.001, eBack(ein)) * (1 - eIn(eout));
        o.holder.scale.setScalar(sc * (3.0 / o.h) * 0.98 * 1.0);
        o.holder.position.set(0, 1.55, 0); o.holder.rotation.y = (1 - eOut(ein)) * (idx % 2 ? 2.4 : -2.4) + eIn(eout) * (idx % 2 ? -1.4 : 1.4);
        o.upd(u);
        const acc = SERVICES[idx].accent; pedRing.material.color.setHex(acc === 0xaeb2b8 ? 0xb5b9be : acc); halo1.material.color.setHex(acc); halo2.material.color.setHex(acc === 0xc5c8cc ? 0xb5b9be : 0xc5c8cc);
        halo1.rotation.z = t * 0.4; halo2.rotation.z = -t * 0.55; pedRing.scale.setScalar(0.78 * (1 + 0.03 * Math.sin(t * 6)));
        dust.material.uniforms.uT.value = t; dust.position.y = 0.5;
        // camera
        const a0 = idx % 2 ? 0.55 : -0.55; const ang = lerp(a0, -a0 * 0.35, eInOut(seg(u, 0, SLOT)));
        const dist = lerp(14.5, 11.6, eOut(seg(u, 0, SLOT)));
        cam.position.set(Math.sin(ang) * dist, lerp(1.2, 1.7, seg(u, 0, SLOT)), Math.cos(ang) * dist); cam.lookAt(0, 0.65, 0); cam.rotation.z += Math.sin(t * 0.8 + idx) * 0.015;
        rimB.position.set(-5, 3, 3); rimP.position.set(5, 1, 3); fillC.position.set(0, 3, 8);
      }
      if (inMont) {
        const u2 = t - (SERVICE_START + SLOT * 7);
        const e = eBack(seg(u2, 0, 0.6));
        badges.forEach((b, i) => { const a = u2 * 0.9 + (i / 7) * Math.PI * 2; const r = 2.15 * e; b.position.set(Math.cos(a) * r, 1.4 + Math.sin(a) * r * 0.55 - 0.0, Math.sin(a) * 1.2 * e); b.scale.setScalar(Math.max(0.001, e) * (0.85 + 0.2 * (Math.sin(a) * 0.5 + 0.5))); b.lookAt(cam.position); });
        core.position.set(0, 1.4, -0.5); mring.position.set(0, 1.4, 0); mring.rotation.x = 1.0; mring.rotation.z = u2; mring.scale.setScalar(e);
        spark.material.uniforms.uT.value = t; spark.position.set(0, 1.4, 0);
        const dist = lerp(11.6, 15.5, eOut(seg(u2, 0, 1.8)));
        cam.position.set(Math.sin(-0.2) * dist, 1.8, Math.cos(-0.2) * dist); cam.lookAt(0, 1.2, 0);
      }
      return { idx, u, inServ, inMont };
    },
  };
}
