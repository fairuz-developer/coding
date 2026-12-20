import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { hemi, scene, cam, mkCanvas, cTex, rr, ic, glassCardTex, glowSprite, makeParticles, makeRing, setRing, mat, seg, eOut, eBack, eOut5, eInOut, eIn, lerp, clamp, rng, rimB, rimP, fillC, key } from './core.js';

// ---------- phone ----------
export function makePhone(w = 1.0, h = 2.05, d = 0.11) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 6, 0.14), new THREE.MeshPhysicalMaterial({ color: 0x131517, metalness: 0.9, roughness: 0.22, clearcoat: 1, envMapIntensity: 1.6 }));
  group.add(body);
  const rim = new THREE.Mesh(new RoundedBoxGeometry(w + 0.02, h + 0.02, d * 0.5, 6, 0.15), new THREE.MeshPhysicalMaterial({ color: 0xd3d5d8, metalness: 1, roughness: 0.2, envMapIntensity: 2 }));
  group.add(rim);
  const c = mkCanvas(540, 1100), g = c.getContext('2d');
  const tex = cTex(c);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.z = d / 2 + 0.002; group.add(screen);
  const glow = glowSprite(0xaeb2b8, 4.2, 0.7); glow.position.z = -0.3; group.add(glow);
  return { group, g, tex, c, glow, screen, w, h };
}

const NOTIFS = [
  ['Internet habis!', 'Masa aktif berakhir', ic.wifi, '#ff4d6a'],
  ['Pulsa menipis', 'Isi ulang segera', (g, x, y, s, c) => ic.coin(g, x, y, s, c, 'P'), '#ff9a2e'],
  ['Tagihan rusum', 'Jatuh tempo', ic.doc, '#ff4d6a'],
  ['Transaksi tertunda', 'Coba lagi', ic.card, '#ff9a2e'],
  ['Sinyal hilang', 'Tidak ada layanan', ic.sim, '#ff4d6a'],
  ['Bayar syahadah', 'Perlu diproses', ic.cap, '#ff9a2e'],
  ['Saldo e-wallet', 'Perlu top up', ic.wallet, '#ff9a2e'],
  ['Koneksi terputus', 'WiFi tidak aktif', ic.wifi, '#ff4d6a'],
];

export function buildHook() {
  const root = new THREE.Group(); scene.add(root);
  const s1 = new THREE.Group(); const s2 = new THREE.Group(); root.add(s1, s2);

  // ================= SCENE 1 =================
  const ph = makePhone(); ph.group.scale.setScalar(1.25); s1.add(ph.group);
  const burstRings = [0, 1, 2].map(() => { const r = makeRing(0xb5b9be, 0.03); r.position.z = 0.1; s1.add(r); return r; });
  const stars1 = makeParticles(260, [14, 14, 14], { seed: 3, size: 22, flow: new THREE.Vector3(0, 0.1, 1.2) }); s1.add(stars1);
  const notifTex = NOTIFS.map((n) => glassCardTex(n[0], n[1], n[2], n[3]));
  const cards1 = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.625), new THREE.MeshBasicMaterial({ map: notifTex[i % notifTex.length], transparent: true, toneMapped: false, depthWrite: false }));
    s1.add(m); cards1.push(m);
  }
  const iconBadges = []; // small round icons
  for (let i = 0; i < 10; i++) {
    const c = mkCanvas(128, 128), g = c.getContext('2d');
    const col = ['#aeb2b8', '#b5b9be', '#c5c8cc'][i % 3];
    g.fillStyle = col; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
    [ic.wifi, (a, b, d, e, f) => ic.coin(a, b, d, e, f, 'P'), ic.card, ic.doc, ic.sim, ic.wallet][i % 6](g, 64, 64, 70, '#fff');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: cTex(c), transparent: true, toneMapped: false, depthWrite: false }));
    s1.add(m); iconBadges.push(m);
  }

  function drawScreen1(t) {
    const g = ph.g; const w = 540, h = 1100;
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2e3236'); bg.addColorStop(1, '#151719'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '300 120px Montserrat'; g.textAlign = 'center'; g.fillText('12:00', w / 2, 200);
    // alert badge
    const flick = 0.6 + 0.4 * Math.sin(t * 18);
    g.fillStyle = `rgba(255,77,106,${0.35 + 0.4 * flick})`; rr(g, 40, 260, w - 80, 120, 28); g.fill();
    g.fillStyle = '#fff'; g.font = '800 36px Montserrat'; g.fillText('TIDAK ADA INTERNET', w / 2, 335);
    // notification rows
    for (let i = 0; i < 9; i++) {
      const ts = 0.5 + i * 0.4; const k = eOut(seg(t, ts, ts + 0.3)); if (k <= 0) continue;
      const y = 420 + i * 78 - (1 - k) * 60;
      g.globalAlpha = k; g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, 30, y, w - 60, 66, 18); g.fill();
      g.fillStyle = ['#ff4d6a', '#ff9a2e', '#b5b9be'][i % 3]; g.beginPath(); g.arc(70, y + 33, 18, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '700 26px Montserrat'; g.fillText(NOTIFS[i % NOTIFS.length][0], 105, y + 42); g.globalAlpha = 1; g.textAlign = 'center';
    }
    ph.tex.needsUpdate = true;
  }

  const stars = makeParticles(300, [60, 40, 40], { seed: 9, size: 20, flow: new THREE.Vector3(0, 0, 0) });

  // ================= SCENE 2 =================
  const env = new THREE.Group(); s2.add(env);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshStandardMaterial({ color: 0x3d4248, roughness: 1, metalness: 0 })); sand.rotation.x = -Math.PI / 2; env.add(sand);
  const pyr = [[-14, -30, 11], [8, -42, 15], [22, -26, 8], [-32, -50, 14]];
  pyr.forEach(([x, z, s]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(s, s * 0.95, 4), new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 0.9, emissive: 0x27292d, emissiveIntensity: 0.6, flatShading: true })); m.rotation.y = Math.PI / 4; m.position.set(x, s * 0.47, z); env.add(m); });
  const moon = glowSprite(0xd4d6d9, 34, 0.9); moon.position.set(6, 16, -55); env.add(moon);
  const moonCore = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.MeshBasicMaterial({ color: 0xf3f3f4, toneMapped: false })); moonCore.position.set(6, 16, -54); env.add(moonCore);
  env.add(stars);
  const spot = new THREE.PointLight(0xbfc2c7, 60, 30, 1.6); spot.position.set(0, 5, 5); s2.add(spot);

  // student
  const stu = new THREE.Group(); s2.add(stu);
  const skin = new THREE.MeshStandardMaterial({ color: 0xe3a678, roughness: 0.6 });
  const hood = new THREE.MeshStandardMaterial({ color: 0x3d4452, roughness: 0.6 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.7 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0xf8f8f9, roughness: 0.4 });
  const hairM = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.5 });
  const legs = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.26, 1.15, 0); const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.7, 6, 14), pants); l.position.y = -0.45; const sh = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.2, 0.62, 3, 0.08), shoe); sh.position.set(0, -1.07, 0.1); g.add(l, sh); stu.add(g); return g; });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.72, 8, 20), hood); torso.position.y = 2.05; torso.scale.z = 0.82; stu.add(torso);
  const pack = new THREE.Mesh(new RoundedBoxGeometry(0.8, 1.0, 0.36, 4, 0.12), new THREE.MeshStandardMaterial({ color: 0x8c95a4, roughness: 0.5 })); pack.position.set(0, 2.1, -0.52); stu.add(pack);
  // flag pin (Indonesia)
  const flagC = mkCanvas(64, 44), fg = flagC.getContext('2d'); fg.fillStyle = '#e8112d'; fg.fillRect(0, 0, 64, 22); fg.fillStyle = '#fff'; fg.fillRect(0, 22, 64, 22);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.18), new THREE.MeshBasicMaterial({ map: cTex(flagC) })); flag.position.set(-0.22, 2.35, 0.4); flag.rotation.y = -0.15; stu.add(flag);
  const head = new THREE.Group(); head.position.y = 3.2; stu.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.54, 32, 24), skin));
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.57, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hairM); hair.rotation.x = -0.35; hair.position.set(0, 0.04, -0.03); head.add(hair);
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.2, 0.06, 0.47); const wh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })); wh.scale.z = 0.6; const pu = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), new THREE.MeshBasicMaterial({ color: 0x0c0d0f })); pu.position.z = 0.05; e.add(wh, pu); head.add(e); return { e, pu }; });
  const brows = [-1, 1].map((s) => { const b = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.045, 0.05, 2, 0.02), hairM); b.position.set(s * 0.2, 0.25, 0.49); head.add(b); return { b, s }; });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 20, Math.PI), new THREE.MeshBasicMaterial({ color: 0x4a1e1e })); mouth.position.set(0, -0.2, 0.5); head.add(mouth);
  const sweat = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), new THREE.MeshStandardMaterial({ color: 0xcccfd2, emissive: 0xb5b9be, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 })); sweat.scale.y = 1.4; head.add(sweat);
  const arm = (s) => { const sh = new THREE.Group(); sh.position.set(s * 0.62, 2.55, 0); const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.5, 6, 12), hood); up.position.y = -0.42; const el = new THREE.Group(); el.position.y = -0.85; const fo = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 6, 12), hood); fo.position.y = -0.32; const hand = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), skin); hand.position.y = -0.7; el.add(fo, hand); sh.add(up, el); stu.add(sh); return { sh, el, hand }; };
  const armL = arm(-1), armR = arm(1);
  const sp = makePhone(0.34, 0.7, 0.05); sp.group.position.set(0, -0.78, 0.2); sp.group.rotation.x = 0; sp.group.scale.setScalar(1); armR.el.add(sp.group);
  sp.g.fillStyle = '#33373c'; sp.g.fillRect(0, 0, 540, 1100); sp.g.fillStyle = '#ff4d6a'; sp.g.font = '900 130px Montserrat'; sp.g.textAlign = 'center'; sp.g.fillText('!', 270, 560); sp.tex.needsUpdate = true;
  stu.scale.setScalar(1.12); stu.position.set(0, 0, 0);

  // floating need cards (Scene 2)
  const NEED = [
    ['Perpanjang internet', 'Masa aktif', ic.wifi, '#aeb2b8'],
    ['Beli pulsa', 'Semua operator', (g, x, y, s, c) => ic.coin(g, x, y, s, c, 'P'), '#c5c8cc'],
    ['Bayar administrasi', 'Rusum & lainnya', ic.doc, '#ff9a2e'],
    ['Transaksi digital', 'Pembayaran', ic.card, '#ff4d6a'],
  ];
  const needTex = NEED.map((n) => glassCardTex(n[0], n[1], n[2], n[3]));
  const needCards = NEED.map((_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.656), new THREE.MeshBasicMaterial({ map: needTex[i], transparent: true, toneMapped: false, depthWrite: false })); s2.add(m); return m; });
  const needPos = [[-1.2, 6.3, 0.8], [1.2, 5.25, 1.0], [-1.35, 2.7, 1.2], [1.35, 1.6, 1.4]]; // set for 2D layout
  const needSpawn = [5.85, 6.65, 7.55, 8.45];
  const qmarks = [];
  for (let i = 0; i < 4; i++) { const c = mkCanvas(128, 128), g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '900 110px Montserrat'; g.textAlign = 'center'; g.shadowColor = '#b5b9be'; g.shadowBlur = 20; g.fillText(i % 2 ? '!' : '?', 64, 100); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cTex(c), transparent: true, depthWrite: false })); s.scale.setScalar(0.55); s2.add(s); qmarks.push(s); }
  const pings = [];
  for (let i = 0; i < 9; i++) { const c = mkCanvas(96, 96), g = c.getContext('2d'); g.fillStyle = '#ff3355'; g.beginPath(); g.arc(48, 48, 44, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 54px Montserrat'; g.textAlign = 'center'; g.fillText(['1', '3', '9+', '2', '5', '7', '4', '8', '6'][i], 48, 68); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cTex(c), transparent: true, depthWrite: false })); s.scale.setScalar(0.42); s2.add(s); pings.push(s); }

  const dust = makeParticles(200, [14, 8, 10], { seed: 21, size: 16, flow: new THREE.Vector3(0.2, 0.15, 0), colors: [0xd3d5d8, 0xffffff] }); dust.position.set(0, 2.5, 0); s2.add(dust);

  function pose(t) {
    const tt = t - 5;
    const bob = Math.sin(tt * 3.2) * 0.04; stu.position.y = bob;
    head.rotation.z = Math.sin(tt * 2.3) * 0.16; head.rotation.y = Math.sin(tt * 1.7) * 0.5; head.rotation.x = 0.05 + Math.sin(tt * 2.9) * 0.05;
    eyes.forEach((e, i) => { e.pu.position.x = Math.sin(tt * 3 + i) * 0.03; e.pu.position.y = Math.cos(tt * 2.2) * 0.03; });
    brows.forEach(({ b, s }) => { b.rotation.z = -s * (0.32 + 0.12 * Math.sin(tt * 4)); b.position.y = 0.26 + 0.02 * Math.sin(tt * 4); });
    mouth.rotation.z = Math.PI; mouth.position.y = -0.22; mouth.scale.set(1 + 0.2 * Math.sin(tt * 6), 1, 1);
    sweat.position.set(0.52, 0.3 - ((tt * 0.9) % 1) * 0.5, 0.2); sweat.visible = true;
    armL.sh.rotation.z = -2.7 + Math.sin(tt * 6) * 0.1; armL.sh.rotation.x = 0.1; armL.el.rotation.z = -1.0 + Math.sin(tt * 6) * 0.2;
    armR.sh.rotation.x = -1.0 + Math.sin(tt * 2.4) * 0.12; armR.sh.rotation.z = 0.15; armR.el.rotation.x = -1.2;
    legs[0].rotation.x = Math.sin(tt * 4) * 0.08; legs[1].rotation.x = -Math.sin(tt * 4) * 0.08;
    torso.rotation.z = Math.sin(tt * 2.3) * 0.05;
  }

  const rings = [0, 1, 2].map(() => { const r = makeRing(0xb5b9be, 0.04); r.rotation.x = Math.PI / 2; r.position.y = 0.05; s2.add(r); return r; });

  return {
    root, s1, s2,
    update(t) {
      const show1 = t < 5.05, show2 = t >= 4.95 && t < 12.65;
      s1.visible = show1; s2.visible = show2; stars.visible = show2;
      if (show1) {
        const u = t;
        // phone emerges from darkness
        const pk = eOut5(seg(u, 0.05, 1.0));
        ph.group.position.set(0, lerp(-2.5, 1.5, pk), lerp(-9, 0, pk));
        ph.group.rotation.set(0.05 + Math.sin(u * 1.4) * 0.05, lerp(-1.6, 0, pk) + Math.sin(u * 0.9) * 0.18, Math.sin(u * 2.1) * 0.03);
        ph.group.scale.setScalar(1.25 * (1 + 0.012 * Math.sin(u * 40) * seg(u, 3, 4.8)));
        ph.glow.material.opacity = 0.35 + 0.5 * pk + 0.2 * Math.sin(u * 8);
        drawScreen1(u);
        // bursts
        burstRings.forEach((r, i) => setRing(r, seg(u, 0.1 + i * 0.12, 1.1 + i * 0.12), 5.5, 1.5));
        stars1.material.uniforms.uT.value = u; stars1.material.uniforms.uAlpha.value = seg(u, 0.1, 1.2);
        // orbiting notification cards
        cards1.forEach((m, i) => {
          const ts = 0.7 + i * 0.24; const k = seg(u, ts, ts + 0.55); m.visible = k > 0;
          if (!m.visible) return;
          const ang = i * 2.399 + u * (0.45 + (i % 3) * 0.1);
          const rad = 1.4 + (i % 4) * 0.35;
          const tx = Math.cos(ang) * rad * 0.75, ty = 1.6 + Math.sin(i * 1.7 + u * 0.6) * 2.6 + ((i % 2) ? 0.9 : -0.2), tz = Math.sin(ang) * 2.0 + 0.6;
          const e = eBack(k);
          m.position.set(lerp(0, tx, e), lerp(1.5, ty, e), lerp(0, tz, e));
          m.scale.setScalar(Math.max(0.001, e) * (0.62 + 0.12 * Math.sin(i)));
          m.rotation.set(0, Math.cos(ang) * -0.35, Math.sin(i + u * 3) * 0.06);
        });
        iconBadges.forEach((m, i) => {
          const ts = 1.0 + i * 0.3; const k = seg(u, ts, ts + 0.45); m.visible = k > 0; if (!m.visible) return;
          const ang = -i * 2.1 + u * 0.8; const rad = 2.0 + (i % 3) * 0.4;
          const e = eBack(k);
          m.position.set(Math.cos(ang) * rad * 0.7 * e, 1.6 + Math.sin(i * 1.3 + u * 0.8) * 3.0, Math.sin(ang) * 2 + 1.4); m.scale.setScalar(Math.max(0.001, e) * (0.9 + 0.25 * Math.sin(u * 3 + i)));
        });
        // camera: push in, dutch angle, end dive into the screen
        const dive = eIn(seg(u, 4.45, 5.0));
        const shake = (0.03 + 0.05 * seg(u, 2.5, 4.5)) * 1;
        cam.position.set(Math.sin(u * 17) * shake, 0.6 + Math.cos(u * 13) * shake, lerp(15, 9.3, eOut(seg(u, 0, 4.4))) - dive * 7.5);
        cam.lookAt(0, 0.9, 0); cam.rotation.z += Math.sin(u * 1.2) * 0.04 + 0.05 * seg(u, 2, 4.5);
        rimB.position.set(-5, 2, 2); rimP.position.set(5, 0, 1);
        fillC.position.set(0, 3, 6); rimB.intensity = 90; rimP.intensity = 70; fillC.intensity = 40; key.intensity = 2.2; scene.environmentIntensity = 0.5; hemi.intensity = 0.55;
      }
      if (show2) {
        const u = Math.min(t, 12.0); const tf = t;
        pose(u);
        stars.material.uniforms.uT.value = u;
        dust.material.uniforms.uT.value = u;
        const chaos = seg(u, 5.5, 11.8);
        needCards.forEach((m, i) => {
          const k = seg(u, needSpawn[i], needSpawn[i] + 0.5); m.visible = k > 0; if (!m.visible) return;
          const e = eBack(k);
          const jx = Math.sin(u * (6 + i * 2.3) + i) * 0.1 * chaos, jy = Math.cos(u * (5 + i * 1.9)) * 0.1 * chaos;
          const [px, py, pz] = needPos[i];
          m.position.set(lerp(0, px, e) + jx, lerp(3.4, py, e) + jy + Math.sin(u * 1.6 + i) * 0.1, lerp(0, pz, e));
          m.scale.setScalar(Math.max(0.001, e) * 0.8); m.rotation.set(0, 0, (i % 2 ? 1 : -1) * (0.04 + 0.1 * chaos * Math.sin(u * 7 + i)));
        });
        qmarks.forEach((s, i) => { const k = seg(u, 6.0 + i * 0.7, 6.4 + i * 0.7); s.visible = k > 0; s.position.set(Math.cos(u * 1.6 + i * 1.6) * 1.0, 4.9 + Math.sin(u * 2.4 + i * 2) * 0.35, 0.6 + Math.sin(u * 1.6 + i * 1.6) * 0.9); s.scale.setScalar(0.5 * eBack(k) * (1 + 0.15 * Math.sin(u * 6 + i))); });
        pings.forEach((s, i) => { const ts = 6.3 + i * 0.52; const k = seg(u, ts, ts + 0.3); const life = seg(u, ts + 0.9 + (i % 3) * 0.3, ts + 1.3 + (i % 3) * 0.3); s.visible = k > 0 && life < 1; const a = i * 2.4; s.position.set(Math.cos(a) * 1.5, 1.6 + (i % 5) * 0.9, 0.8 + Math.sin(a) * 0.5); s.scale.setScalar(0.42 * eBack(k) * (1 - life)); });
        rings.forEach((r, i) => setRing(r, ((u * 0.33 + i / 3) % 1), 7, 2));
        // camera orbit & push; chaos shake
        const sh = 0.02 + 0.09 * chaos * (u < 11.9 ? 1 : 0);
        const ang = lerp(-0.42, 0.34, eInOut(seg(u, 5, 12)));
        const dist = lerp(19, 15.5, eOut(seg(u, 5, 12)));
        cam.position.set(Math.sin(ang) * dist + Math.sin(u * 31) * sh, 3.4 + Math.cos(u * 27) * sh, Math.cos(ang) * dist);
        cam.lookAt(0, 3.1, 0);
        // freeze punch-in 12.0 -> 12.6
        const fz = seg(tf, 12.0, 12.6); cam.position.multiplyScalar(1 - 0.1 * eOut(fz)); cam.lookAt(0, 3.4, 0); cam.rotation.z += 0.1 * eOut(fz);
        rimB.position.set(-5, 4, 4); rimP.position.set(5, 2, 3); fillC.position.set(0, 4, 8); rimB.intensity = 35; rimP.intensity = 30; fillC.intensity = 12; key.intensity = 1.1; scene.environmentIntensity = 0.28; hemi.intensity = 0.3;
        spot.intensity = 22 + 14 * Math.sin(u * 9) * chaos;
      }
    },
  };
}
