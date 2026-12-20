import * as THREE from 'three';
import { hemi, key, renderer, scene, cam, W, H, seg, eOut, eOut5, eBack, eInOut, eIn, lerp, clamp, makeParticles, makeGrid, makeRing, setRing, rng, rimB, rimP, fillC, glowSprite, mat } from './core.js';
import { loadFont, makeLogo } from './logo.js';
import { buildHook } from './hook.js';
import { buildServices, SERVICES, SERVICE_START, SLOT } from './services.js';
import { buildPay, PAY_START } from './pay.js';

const $ = (id) => document.getElementById(id);
const ui = $('ui');
export function T(cls, html, css = {}) { const d = document.createElement('div'); d.className = 't ' + cls; d.innerHTML = html; Object.assign(d.style, css); ui.appendChild(d); return d; }
// show element between a..b with slam in / fade out
export function show(el, t, a, b, o = {}) {
  const inD = o.in ?? 0.28, outD = o.out ?? 0.18;
  const k = seg(t, a, a + inD), ko = seg(t, b - outD, b);
  const vis = t >= a && t <= b;
  if (!vis) { el.style.opacity = 0; el.style.visibility = 'hidden'; return 0; }
  el.style.visibility = 'visible';
  const e = o.back ? eBack(k) : eOut5(k);
  const sc = lerp(o.from ?? 1.7, 1, e);
  const dx = (o.dx ?? 0) * (1 - e), dy = (o.dy ?? 0) * (1 - e);
  el.style.opacity = (k * (1 - ko)).toFixed(3);
  el.style.transform = `translate(${dx}px,${dy + (o.rise ?? 0) * ko}px) scale(${(sc * (1 + 0.05 * ko)).toFixed(4)})`;
  el.style.filter = k < 1 ? `blur(${((1 - k) * 12).toFixed(1)}px)` : (ko > 0 ? `blur(${(ko * 8).toFixed(1)}px)` : 'none');
  return seg(t, a, b);
}

const bg = $('bg'), bg2 = $('bg2'), flash = $('flash'), grain = $('grain');
const nz = document.createElement('canvas'); nz.width = nz.height = 256; { const g = nz.getContext('2d'); const id = g.createImageData(256, 256); const r = rng(5); for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); grain.style.backgroundImage = `url(${nz.toDataURL()})`; }

const font = await loadFont();
await Promise.all(['300', '600', '700', '800', '900'].map((w) => document.fonts.load(`${w} 40px Montserrat`)));
await Promise.all(['700', '900'].map((w) => document.fonts.load(`${w} 40px Orbitron`)));


// -------- scenes --------
const hook = buildHook();
const logo = makeLogo(font, 1);
scene.add(logo.root); logo.root.add(logo.refl);
const services = buildServices();
const pay = buildPay();
const grid = makeGrid(); scene.add(grid);
const sparks = makeParticles(420, [18, 12, 22], { seed: 33, size: 24, flow: new THREE.Vector3(0, 0.5, 0.8) }); scene.add(sparks);
const shock = [0, 1, 2].map((i) => { const r = makeRing(i === 1 ? 0xe1e3e5 : 0xd3d5d8, 0.06); r.rotation.x = Math.PI / 2; scene.add(r); return r; });
const shockV = [0, 1, 2].map(() => { const r = makeRing(0xffffff, 0.04); scene.add(r); return r; });
const glCanvas = $('gl');

// -------- text --------
const s1a = T('glowtxt', '<span style="font-size:178px">INTERNET</span><span style="font-size:178px" class="grad">HABIS?</span>', { top: '1130px' });
const s1b = T('glowtxt', '<span style="font-size:230px">PULSA</span><span style="font-size:190px" class="grad">BUTUH?</span>', { top: '1100px' });
const s1c = T('glowtxt', '<span style="font-size:84px">URUSAN PEMBAYARAN</span><span style="font-size:210px" class="grad">RIBET?</span>', { top: '1120px' });
const tag3 = T('glowtxt', '<span class="tech" style="font-size:30px;color:#cccfd2;letter-spacing:10px;margin-bottom:14px">KEBUTUHAN DIGITAL</span><span style="font-size:76px">SATU TEMPAT,</span><span style="font-size:96px" class="grad">BANYAK SOLUSI!</span>', { top: '1440px' });
const SZ = { wifi: [112, 148], pulsa: [190, 104], khot: [150, 0], rusum: [110, 190], syahadah: [110, 160], fawry: [140, 0], vodafone: [150, 190] };
const svcT = SERVICES.map((sv, i) => {
  const [a, b] = SZ[sv.id];
  let html = `<span class="tech" style="font-size:30px;color:#dadcde;letter-spacing:10px;margin-bottom:16px">LAYANAN 0${i + 1} / 07</span>`;
  if (sv.id === 'khot') html += `<span style="font-size:${a}px" class="grad">KHOT ARDI</span>`;
  else if (sv.id === 'fawry') html += `<span style="font-size:${a}px" class="grad">FAWRY PAY</span>`;
  else if (sv.id === 'pulsa') html += `<span style="font-size:${a}px">PULSA</span><span style="font-size:${b}px" class="grad">ALL OPERATOR</span>`;
  else html += `<span style="font-size:${a}px">${sv.lines[0]}</span><span style="font-size:${b}px" class="grad">${sv.lines[1]}</span>`;
  return T('glowtxt', html, { top: (sv.id === 'khot' || sv.id === 'fawry' ? 1420 : 1360) + 'px' });
});
const hdr = document.createElement('div'); hdr.style.cssText = 'position:absolute;left:0;top:150px;width:1080px;text-align:center;opacity:0'; hdr.innerHTML = '<img src="logo.png" style="width:96px;height:96px;border-radius:50%;box-shadow:0 0 36px rgba(220,228,240,.55)"><div class="tech" style="display:none;font-size:30px;letter-spacing:12px;color:#e6e7e8">BABEH CELL</div><div id="dots" style="margin-top:20px;display:flex;justify-content:center;gap:16px"></div>'; ui.appendChild(hdr);
const dots = hdr.querySelector('#dots'); for (let i = 0; i < 7; i++) { const d = document.createElement('div'); d.style.cssText = 'width:60px;height:8px;border-radius:4px;background:rgba(255,255,255,.22)'; dots.appendChild(d); }
const mont = T('glowtxt', '<span style="font-size:104px">SEMUA ADA DI</span><span style="font-size:116px" class="grad">SATU TEMPAT!</span>', { top: '1380px' });
const payT = T('glowtxt', '<span class="tech" style="font-size:36px;color:#cccfd2;letter-spacing:12px;margin-bottom:12px">METODE</span><span style="font-size:120px">PEMBAYARAN</span><span style="font-size:150px" class="grad">MUDAH</span>', { top: '170px' });
const slowT = T('glowtxt', '<span style="font-size:128px">SLOW RESPON?</span><span style="font-size:176px" class="grad">CALL AJA!</span>', { top: '1230px' });
const ring = document.createElement('div'); ring.style.cssText = 'position:absolute;left:440px;top:880px;width:200px;height:200px;opacity:0'; ring.innerHTML = '<div class="rg" style="position:absolute;inset:0;border-radius:50%;border:5px solid #b5b9be"></div><div class="rg" style="position:absolute;inset:0;border-radius:50%;border:5px solid #b5b9be"></div><div class="rg" style="position:absolute;inset:0;border-radius:50%;border:5px solid #c5c8cc"></div><div id="ph" style="position:absolute;inset:24px;border-radius:50%;background:linear-gradient(145deg,#aeb2b8,#b8bcc1);box-shadow:0 0 50px rgba(174,178,184,.9);display:flex;align-items:center;justify-content:center"><svg width="90" height="90" viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg></div>'; ui.appendChild(ring);
const rgs = ring.querySelectorAll('.rg'); const phIcon = ring.querySelector('#ph');

function plate(id, left, top, w, h, inner) { const d = document.createElement('div'); d.className = 'plate'; d.id = id; d.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`; d.innerHTML = inner; ui.appendChild(d); return d; }
const IN = 'position:absolute;left:0;width:100%;text-align:center;font-weight:900;text-transform:uppercase;';
const qr = (src, size, top) => `<div style="position:absolute;left:50%;top:${top}px;margin-left:${-size / 2}px;width:${size}px;height:${size}px;background:#fff;border-radius:28px;padding:16px;box-sizing:border-box;box-shadow:0 0 50px rgba(181,185,190,.6)"><img src="${src}" style="width:100%;height:100%;display:block"></div>`;
const po = plate('po', 50, 650, 980, 960,
  `<div class="grad" style="${IN}top:44px;font-size:92px;line-height:1">ORDER SEKARANG!</div>` +
  `<div class="tech" style="${IN}top:158px;font-size:30px;letter-spacing:12px;color:#cccfd2">WHATSAPP</div>` +
  `<div style="${IN}top:204px;font-size:78px;letter-spacing:-1px;text-shadow:0 0 30px rgba(174,178,184,.9)">+62 852-1966-2235</div>` +
  `<div class="mono" style="${IN}top:312px;font-size:42px;font-weight:800;text-transform:none;color:#e6e7e8">https://wa.me/6285219662235</div>` +
  qr('qr_order.png', 440, 410));
const pg = plate('pg', 30, 650, 1020, 960,
  `<div style="${IN}top:40px;font-size:96px;line-height:1">JOIN GRUP</div>` +
  `<div class="grad" style="${IN}top:140px;font-size:112px;line-height:1">BABEH CELL!</div>` +
  qr('qr_group.png', 400, 290) +
  `<div class="mono" style="${IN}top:718px;font-size:40px;text-transform:none;color:#e6e7e8;font-weight:800">https://chat.whatsapp.com/</div>` +
  `<div class="mono" style="${IN}top:782px;font-size:35px;text-transform:none;color:#fff;font-weight:700;letter-spacing:0">H4rhh8KTTG9HfQmtvax6r5?s=cl&amp;p=a&amp;mlu=4&amp;ilr=4</div>`);
const fin1 = T('glowtxt', '<span style="font-size:80px">KEBUTUHAN DIGITAL?</span>', { top: '1260px' });
const fin2 = T('glowtxt', '<span style="font-size:136px">BABEH CELL</span><span style="font-size:136px" class="grad">SOLUSINYA!</span>', { top: '1360px' });
const fin3 = T('', '<span class="mono" style="font-size:40px;color:#e6e7e8;font-weight:800;text-transform:none">wa.me/6285219662235</span>', { top: '1700px' });
const wipeEl = $('wipe');
const WIPES = [4.95, 12.45, SERVICE_START - 0.2, ...Array.from({ length: 6 }, (_, i) => SERVICE_START + SLOT * (i + 1) - 0.18), SERVICE_START + SLOT * 7 - 0.18, PAY_START - 0.2, 42.45];
const crack = document.createElement('div'); crack.style.cssText = 'position:absolute;left:340px;top:700px;width:400px;height:400px;border-radius:50%;border:8px solid #fff;box-shadow:0 0 60px #b5b9be,inset 0 0 60px #b5b9be;opacity:0'; ui.appendChild(crack);

function setBg(a, b) { bg.style.background = a; bg2.style.background = b || 'none'; }
const BG_MAIN = `radial-gradient(ellipse at 50% 36%,#5c626c 0%,#363b44 26%,#1a1d23 55%,#060709 100%)`;
const BG_MAIN2 = `radial-gradient(ellipse at 50% 100%,rgba(200,208,222,.22),transparent 55%)`;

function frame(t) {
  // reset lights
  rimB.intensity = 90; rimP.intensity = 70; fillC.intensity = 40; key.intensity = 2.2; scene.environmentIntensity = 0.5; hemi.intensity = 0.55;
  rimB.position.set(-5, 2, -2); rimP.position.set(5, -1, -3); fillC.position.set(0, 3, 6);
  const inHook = t < 12.65;
  const inS3 = t >= 12.55 && t < 18.65;
  const inSvc = t >= SERVICE_START - 0.02 && t < 35.85;
  const inPay = t >= PAY_START - 0.02 && t < 42.75;
  const inEnd = t >= 42.45;
  hook.root.visible = inHook; hook.update(t);
  logo.root.visible = inS3 || (t >= 42.7);
  grid.visible = inS3 || inSvc || inEnd;
  sparks.visible = inS3 || inEnd;
  shock.concat(shockV).forEach((r) => { r.visible = false; });
  services.update(t); pay.update(t);
  logo.root.scale.setScalar(1);

  // ---- backgrounds
  glCanvas.style.filter = 'none'; bg.style.filter = 'none';
  if (t < 5.0) setBg(`radial-gradient(ellipse at 50% 42%,rgba(120,128,142,${0.55 * seg(t, 0, 1)}) 0%,rgba(16,18,22,1) 55%,#020203 100%)`);
  else if (t < 12.55) { setBg(`linear-gradient(180deg,#101318 0%,#232832 55%,#323946 100%)`, `radial-gradient(ellipse at 50% 30%,rgba(200,208,222,.22),transparent 60%)`); if (t >= 12) { const f = seg(t, 12, 12.4); const flt = `saturate(${lerp(1, 0.2, f)}) contrast(${lerp(1, 1.25, f)})`; bg.style.filter = flt; glCanvas.style.filter = flt; } }
  else if (t < 42.45 && t >= PAY_START - 0.2) setBg(`radial-gradient(ellipse at 50% 40%,#6b727e 0%,#3a404a 30%,#1b1e25 58%,#060709 100%)`, `radial-gradient(ellipse at 50% 100%,rgba(210,218,232,.28),transparent 60%)`);
  else setBg(BG_MAIN, BG_MAIN2);

  // ---- S1 text
  show(s1a, t, 0.7, 1.95); show(s1b, t, 1.95, 3.05); show(s1c, t, 3.05, 4.85, { in: 0.3 });
  const fz = seg(t, 12.3, 12.6); crack.style.opacity = (fz > 0 && fz < 1 ? 1 - fz : 0).toFixed(2); crack.style.transform = `scale(${(0.2 + fz * 4.5).toFixed(3)})`;

  // ---- S3 logo
  const sc3 = 0.8;
  if (inS3) {
    const u = t - 12.55;
    logo.root.position.set(0, 0.95, 0); logo.root.scale.setScalar(sc3);
    logo.update(u, { sweepAt: 1.7, pulse: 0 });
    grid.position.y = logo.root.position.y + logo.floorY * sc3; grid.material.uniforms.uT.value = t;
    sparks.material.uniforms.uT.value = t; sparks.position.set(0, 1, 0);
    shock.forEach((r, i) => { setRing(r, seg(u, 0.0 + i * 0.12, 1.2 + i * 0.12), 22, 1.3); r.position.y = grid.position.y + 0.02; });
    shockV.forEach((r, i) => { setRing(r, seg(u, 0.0 + i * 0.1, 0.9 + i * 0.1), 12, 1.8); r.position.set(0, 1.4, 0); if (r.visible) r.material.opacity *= 0.5; });
    const camZ = lerp(17.5, 13.5, eOut(seg(u, 0, 5.8)));
    const ang = lerp(0.3, -0.1, eInOut(seg(u, 0, 5.8)));
    cam.position.set(Math.sin(ang) * camZ, lerp(2.0, 1.6, seg(u, 0, 5)), Math.cos(ang) * camZ);
    cam.lookAt(0, 0.7, 0);
    scene.environmentIntensity = 0.75;
  }
  show(tag3, t, 15.1, 18.4, { in: 0.35, from: 1.3 });

  // ---- S4 services
  const sv = SERVICE_START;
  if (inSvc) { grid.position.y = -1.1; grid.material.uniforms.uT.value = t; scene.environmentIntensity = 0.9; }
  svcT.forEach((el, i) => show(el, t, sv + SLOT * i + 0.12, sv + SLOT * (i + 1) - 0.08, { in: 0.3, from: 1.5, dx: i % 2 ? 160 : -160 }));
  const act = Math.floor((t - sv) / SLOT);
  hdr.style.opacity = t >= sv && t < sv + SLOT * 7 ? Math.min(1, seg(t, sv, sv + 0.3)).toFixed(2) : 0;
  [...dots.children].forEach((d, i) => { const on = i <= act; d.style.background = on ? (i === act ? '#b5b9be' : '#aeb2b8') : 'rgba(255,255,255,.22)'; d.style.boxShadow = i === act ? '0 0 16px #b5b9be' : 'none'; });
  show(mont, t, sv + SLOT * 7 + 0.1, 35.75, { in: 0.35, from: 1.4 });

  // ---- S5 pay
  show(payT, t, PAY_START + 0.1, 42.45, { in: 0.35, from: 1.35 });

  // ---- S6
  const e0 = 42.6, fin0 = 54.4;
  if (inEnd) {
    const phase = t < fin0 ? 'mid' : 'fin';
    const uu = phase === 'mid' ? 10 + (t - e0) : t - fin0;
    // logo transform
    const park = eInOut(seg(t, 43.45, 44.15)) * (t < fin0 ? 1 : 0);
    const ly = lerp(1.4, 3.35, park), ls = lerp(0.8, 0.5, park);
    const pop = phase === 'fin' ? 1 : (0.55 + 0.45 * eBack(seg(t, 42.7, 43.25))); logo.root.position.set(0, phase === 'fin' ? 1.6 : ly, 0); logo.root.scale.setScalar((phase === 'fin' ? 0.82 : ls) * pop);
    logo.update(phase === 'mid' ? 10 + (t - e0) : uu, { sweepAt: phase === 'fin' ? 1.6 : 99, pulse: phase === 'fin' ? 1 : 0.6 });
    grid.position.y = logo.root.position.y + logo.floorY * logo.root.scale.x; grid.material.uniforms.uT.value = t;
    sparks.material.uniforms.uT.value = t; sparks.position.set(0, 1, 0);
    scene.environmentIntensity = 0.75;
    // camera: approach logo
    const k0 = eOut(seg(t, e0, 45.2));
    let dist = lerp(22, 13.6, k0) - (phase === 'mid' ? 0.6 * seg(t, 45.2, fin0) : 0);
    let camY = lerp(1.0, 1.4, k0); let ang = lerp(0.35, 0, k0) + Math.sin(t * 0.6) * 0.03; let roll = (1 - k0) * 0.08;
    if (phase === 'fin') { dist = lerp(15.5, 12.8, eOut(seg(t, fin0, fin0 + 4.4))); ang = lerp(-0.25, 0.1, eInOut(seg(t, fin0, 59))); camY = 1.5; roll = 0; }
    const punch = Math.max(0, 1 - Math.abs(t - 43.75) / 0.18) * 0.12;
    cam.position.set(Math.sin(ang) * dist, camY, Math.cos(ang) * dist - punch * 3); cam.lookAt(0, phase === 'fin' ? 1.2 : 1.6, 0); cam.rotation.z += roll;
    // shock rings at finale + call
    const kf = t - fin0;
    shock.forEach((r, i) => { const k = phase === 'fin' ? seg(kf, i * 0.12, 1.3 + i * 0.12) : seg(t, 43.7 + i * 0.1, 44.9 + i * 0.1); setRing(r, k, 22, 1.3); r.position.y = grid.position.y + 0.02; });
    shockV.forEach((r, i) => { const k = phase === 'fin' ? seg(kf, i * 0.1, 1.0 + i * 0.1) : seg(t, 43.75 + i * 0.1, 44.7 + i * 0.1); setRing(r, k, 12, 1.8); r.position.set(0, logo.root.position.y, 0.5); if (r.visible) r.material.opacity *= 0.5; });
  }
  show(slowT, t, 42.75, 44.4, { in: 0.3, from: 1.5 });
  // ringing phone
  const rk = seg(t, 43.55, 44.45); ring.style.opacity = (rk > 0 && rk < 1 ? Math.min(1, rk * 6) * (1 - seg(t, 44.2, 44.45)) : 0).toFixed(2);
  rgs.forEach((r, i) => { const k = ((t - 43.55) * 1.3 + i / 3) % 1; r.style.transform = `scale(${(1 + k * 1.1).toFixed(3)})`; r.style.opacity = (1 - k).toFixed(2); });
  phIcon.style.transform = `rotate(${(Math.sin(t * 45) * 14).toFixed(2)}deg) scale(${(1 + 0.05 * Math.sin(t * 20)).toFixed(3)})`;
  show(po, t, 44.4, 49.4, { in: 0.45, from: 0.86, dy: 120, back: true, out: 0.22 });
  show(pg, t, 49.4, 54.4, { in: 0.45, from: 0.86, dy: 120, back: true, out: 0.22 });
  show(fin1, t, 54.85, 59.5, { in: 0.3, from: 1.4 }); show(fin2, t, 55.8, 59.5, { in: 0.3, from: 1.5 }); show(fin3, t, 56.8, 59.5, { in: 0.4, from: 1.1 });

  // ---- wipes & flashes
  let wv = 0, wx = -1200;
  for (const w0 of WIPES) { const k = seg(t, w0, w0 + 0.4); if (k > 0 && k < 1) { wv = Math.sin(Math.PI * k); wx = lerp(-1300, 1300, k); } }
  wipeEl.style.opacity = wv.toFixed(2); wipeEl.style.transform = `translateX(${wx.toFixed(0)}px)`;
  let fl = 0;
  fl = Math.max(fl, t < 5.0 ? eIn(seg(t, 4.7, 5.0)) : 1 - seg(t, 5.0, 5.35));
  fl = Math.max(fl, t >= 12.55 ? Math.pow(1 - seg(t, 12.55, 13.0), 2) : 0);
  fl = Math.max(fl, t >= 54.4 ? 0.9 * (1 - seg(t, 54.4, 54.9)) : eIn(seg(t, 54.1, 54.4)) * 0.8);
  fl = Math.max(fl, t >= 18.55 && t < 18.9 ? 0.5 * (1 - seg(t, 18.6, 18.9)) : 0);
  flash.style.opacity = Math.max(0, fl).toFixed(3);
  grain.style.backgroundPosition = `${Math.floor(t * 30 * 37) % 256}px ${Math.floor(t * 30 * 91) % 256}px`;
  renderer.render(scene, cam);
}
window.__frame = frame;
window.__ready = true;
