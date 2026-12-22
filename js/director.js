// Sutradara: alat bantu untuk misi (dialog, kamera adegan, tujuan, waktu, gagal/lulus).
import { THREE, V3, clamp, lerp, damp, smooth } from './core.js';
import { groundY } from './city.js';
import { Person, SPEED, drivePose, seatScale } from './people.js';
export class Batal extends Error { }
const UP = new V3(0, 1, 0);
export class Director {
  constructor(G) { this.G = G; this.ws = []; this.tm = null; this.own = []; this.fade = 0; this.ft = 0; this.fv = 2.4; }
  until(f) { return new Promise((ok, no) => this.ws.push({ f, ok, no })); }
  wait(s) { return this.until(dt => (s -= dt) <= 0); }
  tick(dt) { const F = this.G.post; this.fade += clamp(this.ft - this.fade, -dt * this.fv, dt * this.fv); F.fade = this.fade; if (this.tm) { this.tm.t -= dt; this.G.ui.timer(this.tm.t, this.tm.l); if (this.tm.t <= 0) { this.fail(this.tm.why || 'Waktu habis'); return; } } for (const w of [...this.ws]) { let r; try { r = w.f(dt); } catch (e) { this.ws = this.ws.filter(q => q !== w); w.no(e); continue; } if (r) { this.ws = this.ws.filter(q => q !== w); w.ok(r); } } }
  kill(e) { const l = this.ws; this.ws = []; l.forEach(w => w.no(e)); }
  fail(why) { const e = new Batal(why); e.gagal = why; this.dead = e; this.kill(e); }
  check() { if (this.dead) throw this.dead; }
  // jalankan misi sampai selesai/gagal/dibatalkan
  async run(m, done) { this.dead = null; let e = null; try { await m.run(this); } catch (x) { e = x; if (!(x instanceof Batal)) { console.error(x); e.gagal = 'Terjadi gangguan: ' + x.message; } } this.clean(); done(e); }
  clean() { const G = this.G; this.tm = null; G.ui.timer(null); G.ui.obj(''); G.nav.clear(); G.ui.line(); G.ui.choice(); this.endCine(); this.ft = 0; for (const f of this.own.splice(0)) f(); const P = G.player; P.sit = null; P.lock = false; P.auto = null; P.p.pose = P.car ? P.p.pose : null; P.idleAnim = null; P.pal = null; if (!P.car) P.p.play('idle', .2); G.ui.bars(false); }
  // ---- pemeran & benda misi
  cast(n, x, z, yaw, anim = 'idle', o = {}) { const G = this.G, p = G.crowd.post(n, x, z, yaw, anim, o); if (o.pose) p.pose = o.pose; this.own.push(() => this.drop(p)); return p; }
  drop(p) { const G = this.G, i = G.crowd.posts.indexOf(p); if (i >= 0) G.crowd.posts.splice(i, 1); G.scene.remove(p.g); if (G.player.pal === p) G.player.pal = null; }
  hide(p, v = true) { p.hidden = v; this.own.push(() => (p.hidden = false)); }
  walk(p, pts, sp = 1.45) { p.path = pts.slice(); p.wsp = sp; } // berjalan mengikuti titik (diurus world)
  ride(p) { const P = this.G.player; p.ghost = true; p.riding = true; p.g.scale.setScalar(seatScale(P.car.s)); p.play('sit', 0); p.pose = drivePose(P.car.s, 0); P.pal = p; }
  unride(p, x, z, yaw) { this.G.player.pal = null; p.ghost = p.riding = false; p.pose = null; p.g.scale.setScalar(1); p.g.rotation.x = p.g.rotation.z = 0; p.pos.set(x, groundY(x, z), z); p.yaw = yaw; p.play('idle', 0); }
  // ---- alur
  async out(s = .45) { this.fv = 1 / s; this.ft = 1; await this.until(() => this.fade >= .999); } async in(s = .6) { this.fv = 1 / s; this.ft = 0; await this.until(() => this.fade <= .001); }
  async cut(f, s = .4) { await this.out(s); f(); this.G.settle(); await this.wait(.12); this.fv = 1 / s; this.ft = 0; }
  timer(t, l, why) { this.tm = t === null ? null : { t, l, why }; if (t === null) this.G.ui.timer(null); }
  obj(t) { this.G.ui.obj(t); if (t) this.G.audio.ui('mark'); }
  async goto(x, z, { r = 2.4, text, foot, car, stop = 1, need } = {}) { const G = this.G, P = G.player; this.check(); if (text) this.obj(text); G.nav.set(x, z, r); let warned = 0; await this.until(() => { const d = Math.hypot(P.x - x, P.z - z), near = d < r + (P.car ? 1.2 : .3); if (car && P.car !== car) { if (!warned) { warned = 1; G.ui.obj(`Kembali ke <em>${G.vname(car)}</em>`); G.nav.set(0, 0, 2, { of: car, chev: 1 }); } return false; } if (warned === 1) { warned = 0; G.ui.obj(text); G.nav.set(x, z, r); } if (near && foot && P.car) { if (warned !== 2) { warned = 2; G.ui.obj('Turun dari kendaraan'); } return false; } return near && (!stop || P.speed < (P.car ? 3.2 : 9)) && (!need || need()); }); G.nav.clear(); G.ui.obj(''); }
  async board(v, text) { const G = this.G, P = G.player; this.obj(text || `Naiki <em>${G.vname(v)}</em>`); G.nav.set(0, 0, 2, { of: v, chev: 1, y: v.s.roof + .7 }); v.locked = false; await this.until(() => P.car === v); G.nav.clear(); G.ui.obj(''); }
  async meet(p, label, text) { const G = this.G; if (text) this.obj(text); G.nav.set(0, 0, 2, { of: p, chev: 1 }); let ok = false; const a = { of: p, r: 2.3, label, fn: () => (ok = true), pr: 1 }; G.acts.push(a); const rm = () => { G.acts = G.acts.filter(q => q !== a); }; this.own.push(rm); await this.until(() => ok); rm(); G.nav.clear(); G.ui.obj(''); }
  // ---- kamera adegan
  head(p) { const q = p.b ? p : p.p, v = q.b.Head.getWorldPosition(new V3()); v.y += .09; return v; }
  startCine() { const G = this.G; if (!G.cine) { G.cine = { pos: new V3(), to: new V3(), fov: 32, dof: .8 }; G.ui.bars(true); G.player.lock = true; if (!G.player.car) G.player.v = 0; } return G.cine; }
  endCine() { const G = this.G; if (!G.cine || G.mode === 'title') return; G.cine = null; G.ui.bars(false); G.player.lock = false; G.player.snap = true; G.player.fov = 46; }
  frame(S, O, k, flip = 1) { // S pembicara, O lawan bicara
    const c = this.startCine(), tegak = this.G.cam.aspect < 1, h = this.head(S), o = O ? this.head(O) : null, d = o ? o.clone().sub(h).setY(0).normalize() : new V3(Math.sin(S.yaw ?? S.p.yaw), 0, Math.cos(S.yaw ?? S.p.yaw)), s = new V3().crossVectors(UP, d).multiplyScalar(flip); let D, L; if (k === 'dua' && o) { const m = h.clone().add(o).multiplyScalar(.5), w = Math.max(2.5, h.distanceTo(o) * 1.25) * (tegak ? 1.35 : 1); D = m.clone().addScaledVector(s, w).add(new V3(0, .12, 0)); L = m.clone().add(new V3(0, -.22, 0)); c.fov = 38; c.dof = .35; } else if (k === 'telp' || k === 'telp2') { const j = k === 'telp' ? 1 : 1.5; D = h.clone().addScaledVector(d, 1.65 * j).addScaledVector(s, .62).add(new V3(0, .02, 0)); L = h.clone().addScaledVector(s, tegak ? 0 : .12).add(new V3(0, -.10, 0)); c.fov = 33; c.dof = .9; } else { D = h.clone().addScaledVector(d, 1.42).addScaledVector(s, .62).add(new V3(0, .03, 0)); L = h.clone().addScaledVector(s, tegak ? 0 : .10).add(new V3(0, -.09, 0)); c.fov = 31; c.dof = .9; }
    const v = D.clone().sub(L), len = v.length(); v.divideScalar(len); const f = this.G.city.solid.ray(L.x, L.y, L.z, v.x, v.y, v.z, len, .15); if (f < len - .05) D.copy(L).addScaledVector(v, Math.max(.7, f)); c.pos.copy(D); c.to.copy(L); c.drift = s.clone().multiplyScalar(.035); c.focus = D.distanceTo(k === 'dua' ? L : h); c.t = 0;
  }
  // baris: [siapa, teks, anim]
  async talk(lines, who = {}, { keep, phone } = {}) {
    const G = this.G, P = G.player, me = { p: P.p, b: P.p.b, get yaw() { return P.p.yaw; } }, W = { Fairuz: P.p, ...who }; this.check(); const others = Object.values(who).filter(Boolean); if (!P.car && others[0] && !P.sit) { P.yaw = P.p.yaw = Math.atan2(others[0].pos.x - P.pos.x, others[0].pos.z - P.pos.z); } let last = others[0] || null, n = 0; this.startCine(); G.audio.setDuck(.5); if (phone) P.p.play('phone', .3);
    for (const [name, text, anim] of lines) {
      this.check(); const S = W[name], O = S === P.p ? last : P.p; if (S && S !== P.p) last = S; const dur = 1.5 + text.length * .062; if (phone && (!S || S === P.p)) this.frame(P.p, null, n % 4 < 2 ? 'telp' : 'telp2', 1); else if (S) this.frame(S, O === S ? null : O, n % 5 === 3 ? 'dua' : '', S === P.p ? -1 : 1); if (S) { S.talking = Math.min(dur, .6 + text.length * .05); if (!S.pose && !S.riding && !phone) S.play(anim || ['talk', 'talk2', 'talk3'][n % 3], .3); if (O && O !== S) { O.look = this.head(S); S.look = this.head(O); if (!O.pose && !O.riding && !phone) O.play('listen', .35); } }
      G.ui.line(name, text); let t = 0; G.input.taps.clear(); await this.until(dt => (t += dt) > .22 && (G.skip() || (G.opt.auto && t > dur))); if (S) S.talking = 0; n++;
    }
    G.ui.line(); for (const p of [P.p, ...others]) { p.look = null; if (!p.pose && !p.riding) p.play(p.anim || 'idle', .3); } G.audio.setDuck(1); if (!keep) this.endCine();
  }
  turun() { const c = this.G.cine; if (c && c.fov < 36) { c.to.y -= this.G.cam.aspect < 1 ? .17 : .11; c.pos.y -= .02; } } // beri ruang untuk pilihan
  async choose(q, a) { const G = this.G; this.check(); this.startCine(); this.turun(); let r = -1; G.ui.choice(q, a, i => { r = i; G.audio.ui('ok'); G.ui.choice(); }); await this.until(() => r >= 0); return r; }
  // soal pilihan ganda: jawaban benar selalu di indeks 0 pada data
  async quiz(q, a) { const G = this.G, ix = a.map((_, i) => i).sort(() => G.R() - .5); this.startCine(); this.turun(); let r = -1, t = -1; G.ui.choice(q, ix.map(i => a[i]), (i, bs) => { r = ix[i]; t = 1.1; bs[i].classList.add(r ? 'bad' : 'good'); if (r) bs[ix.indexOf(0)].classList.add('good'); G.audio.ui(r ? 'bad' : 'ok'); }); await this.until(dt => r >= 0 && (t -= dt) <= 0); G.ui.choice(); return r === 0; }
  // gerak kamera: [[x,y,z,tx,ty,tz,fov], ...]
  async fly(a, b, s, { text, dof = 0, ease = 1 } = {}) { const c = this.startCine(); c.drift = null; c.dof = dof; let t = 0; const f = k => { const e = ease ? k * k * (3 - 2 * k) : k; c.pos.set(lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)); c.to.set(lerp(a[3], b[3], e), lerp(a[4], b[4], e), lerp(a[5], b[5], e)); c.fov = lerp(a[6] || 45, b[6] || a[6] || 45, e); c.focus = c.pos.distanceTo(c.to); }; f(0); if (text) this.G.ui.line(text[0], text[1]); this.G.input.taps.clear(); await this.until(dt => { t += dt; f(Math.min(1, t / s)); return t >= s || (t > .5 && this.G.skip()); }); if (text) this.G.ui.line(); }
  sitDown(p, x, z, yaw, pose) { const P = this.G.player; if (P.car) P.leave(true); P.sit = 1; P.pos.set(x, groundY(x, z) + .02, z); P.yaw = P.p.yaw = yaw; P.p.play('sit', 0); P.p.pose = pose; }
  standUp() { const P = this.G.player; P.sit = null; P.p.pose = null; P.p.play('idle', 0); }
}
