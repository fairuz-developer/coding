// Tokoh pemain: jalan kaki, naik-turun kendaraan, dan kamera orang ketiga.
import { THREE, V3, clamp, lerp, damp, dampA, wrapA, smooth } from './core.js';
import { groundY, BOUND } from './city.js';
import { Person, SPEED, peci, backpack, straps, drivePose, seatPos, seatScale } from './people.js';
const o = {}, t1 = new V3(), t2 = new V3();
export const NAMA = { klasik: 'Sedan Klasik', taksi: 'Taksi', sedan: 'Sedan', suv: 'SUV', mikro: 'Mikrobus', bus: 'Bus Kota', tuktuk: 'Tuktuk', skuter: 'Skuter' };
export class Player {
  constructor(G) {
    this.G = G; const p = this.p = new Person('raka'); p.attach('Head', peci()); this.bag = backpack(); p.attach('Spine2', this.bag); this.bag.add(straps(p)); G.scene.add(p.g); this.pos = p.pos; this.yaw = Math.PI; this.v = 0; this.car = null; this.lock = false; this.sit = null;
    this.cy = Math.PI; this.cp = .14; this.cd = 3.3; this.dist = 3.3; this.idleLook = 9; this.zoomK = 1; this.shake = 0; this.step = 0; this.eye = new V3(); this.aimP = new V3(); this.busy = 0; this.fov = 52; this.stepN = 0;
  }
  get x() { return this.car ? this.car.x : this.pos.x; } get z() { return this.car ? this.car.z : this.pos.z; }
  get speed() { return this.car ? Math.abs(this.car.v) : this.v; }
  tp(x, z, yaw = this.yaw, cam = true) { if (this.car) this.leave(true); this.pos.set(x, groundY(x, z), z); this.yaw = this.p.yaw = yaw; this.v = 0; if (cam) { this.cy = yaw; this.cp = .14; this.snap = true; } }
  say(anim, fade = .25) { this.p.play(anim, fade); }
  // kendaraan terdekat yang boleh dinaiki
  near() { if (this.car) return null; let b = null, bd = 3.1; for (const v of this.G.fleet.list) { if (v.gone || v.ai || v.locked) continue; const c = Math.cos(v.yaw), s = Math.sin(v.yaw), dx = this.pos.x - v.x, dz = this.pos.z - v.z, lx = Math.abs(dx * c - dz * s) - v.s.W / 2, lz = Math.abs(dx * s + dz * c) - v.s.L / 2, d = Math.hypot(Math.max(0, lx), Math.max(0, lz)); if (d < Math.min(bd, 1.9)) { bd = d; b = v; } } return b; }
  enter(v) { this.car = v; v.parked = false; v.driver = true; this.v = 0; this.bag.visible = !!v.s.bike; const p = this.p; p.g.scale.setScalar(seatScale(v.s)); p.play('sit', 0); p.pose = drivePose(v.s, 1); this.idleLook = 2; this.G.audio?.door(!v.s.bike); this.G.onEnter?.(v); this.place(); }
  leave(silent) {
    const v = this.car; if (!v) return; this.car = null; v.parked = true; v.driver = false; v.v = 0; v.lat = 0; v.roll = 0; v.pitch = 0; const p = this.p; p.pose = null; p.g.scale.setScalar(1); p.g.rotation.x = p.g.rotation.z = 0; p.mesh.visible = true; this.bag.visible = true; p.play('idle', 0);
    const lx = Math.cos(v.yaw), lz = -Math.sin(v.yaw); let done = false; for (const s of [1, -1]) { const w = v.s.W / 2 + .5, x = v.x + lx * w * s, z = v.z + lz * w * s; this.G.city.solid.push(x, z, .28, o, groundY(x, z)); if (o.hit < .12) { this.pos.set(x, groundY(x, z), z); done = true; break; } } if (!done) { const x = v.x - Math.sin(v.yaw) * (v.s.L / 2 + .6), z = v.z - Math.cos(v.yaw) * (v.s.L / 2 + .6); this.pos.set(x, groundY(x, z), z); }
    this.yaw = p.yaw = v.yaw; if (!silent) this.G.audio?.door(!v.s.bike); this.G.onLeave?.(v);
  }
  // letakkan orang di jok kendaraan
  seat(p, v, side) { const q = seatPos(v.s, side); t1.set(q[0], q[1], q[2]).applyMatrix4(this.G.fleet.matrix(v, m4)); p.pos.copy(t1); p.yaw = v.yaw; p.g.rotation.x = v.pitch; p.g.rotation.z = v.roll; }
  place() { this.seat(this.p, this.car, 1); if (this.pal) this.seat(this.pal, this.car, -1); }
  update(dt, I, ctl) {
    const G = this.G, S = G.city.solid; ctl = ctl && !this.lock; if (this.car) return this.drive(dt, I, ctl);
    if (this.sit) { this.p.update(dt); return; }
    let mx = ctl ? I.mx : 0, my = ctl ? I.my : 0; const mag = Math.min(1, Math.hypot(mx, my)); let tv = 0;
    if (this.auto) { const [ax, az, sp] = this.auto, d = Math.hypot(ax - this.pos.x, az - this.pos.z); if (d < .35) { this.auto = null; } else { this.yaw = dampA(this.yaw, Math.atan2(ax - this.pos.x, az - this.pos.z), 8, dt); tv = sp || 1.45; } }
    else if (mag > .1) { const s = Math.sin(this.cy), c = Math.cos(this.cy), dx = s * my - c * mx, dz = c * my + s * mx, ty = Math.atan2(dx, dz); this.yaw = dampA(this.yaw, ty, this.v > 4 ? 7 : 11, dt); tv = I.run ? SPEED.run * .96 : I.walk || mag < .55 ? 1.5 : SPEED.jog; const er = Math.abs(wrapA(ty - this.yaw)); if (er > 1.2) tv *= .35; }
    this.v = damp(this.v, tv, tv > this.v ? 6 : 9, dt); if (this.v < .03) this.v = 0; const k = this.v * dt; let x = this.pos.x + Math.sin(this.yaw) * k, z = this.pos.z + Math.cos(this.yaw) * k; const y0 = this.pos.y; S.push(x, z, .3, o, y0); x = o.x; z = o.z;
    for (const v of G.fleet.list) { if (v.gone) continue; const ex = v.x - x, ez = v.z - z; if (ex * ex + ez * ez > 60) continue; const r = v.s.W / 2, n = v.s.bike ? 2 : v.s.L > 6 ? 5 : 3, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); for (let i = 0; i < n; i++) { const m = (i / (n - 1) * 2 - 1) * (v.s.L / 2 - r), cx = v.x + fx * m, cz = v.z + fz * m, dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), R = r + .3; if (d < R && d > 1e-4) { x = cx + dx / d * R; z = cz + dz / d * R; } } }
    for (const p of G.crowd.posts) { if (p.hidden || p.ghost) continue; const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d < .52 && d > 1e-4) { x = p.pos.x + dx / d * .52; z = p.pos.z + dz / d * .52; } }
    x = clamp(x, BOUND.x0 + .3, BOUND.x1 - .3); z = clamp(z, BOUND.z0 + .3, BOUND.z1 - .3); const real = Math.hypot(x - this.pos.x, z - this.pos.z) / Math.max(dt, 1e-4); this.pos.set(x, damp(y0, groundY(x, z), 16, dt), z); const p = this.p, v = this.v = Math.min(this.v, Math.max(real * 1.05 + .15, tv > 0 ? .4 : 0)); p.yaw = this.yaw;
    const a = v < .25 ? this.idleAnim || 'idle' : v < 2.1 ? 'walk' : v < 4.4 ? 'jog' : 'run'; if (!this.G.cine || v > .25) p.play(a, .22, v < .25 ? 1 : v / SPEED[a]); this.step += v * dt; const L = v < 2.1 ? .74 : v < 4.4 ? 1.15 : 1.75; if (this.step > L) { this.step = 0; G.audio?.foot(v, this.surface()); } p.update(dt);
  }
  surface() { const { x, z } = this.pos; return x > 75 && x < 145 && z > 68 && z < 95 ? 'karpet' : this.pos.y > .1 ? 'batu' : 'aspal'; }
  drive(dt, I, ctl) {
    const G = this.G, v = this.car; const inp = ctl ? { gas: I.gas, rem: I.rem, steer: I.steer, hand: I.hand } : { gas: 0, rem: 0, steer: 0, hand: 1 }; G.fleet.hitCar = null; const hit = G.fleet.control(v, dt, inp); v.x = clamp(v.x, BOUND.x0 + 1, BOUND.x1 - 1); v.z = clamp(v.z, BOUND.z0 + 1, BOUND.z1 - 1);
    for (const p of G.crowd.posts) { if (p.hidden || p.ghost) continue; const r = v.s.W / 2 + .3, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = p.pos.x - v.x, dz = p.pos.z - v.z; if (dx * dx + dz * dz > 40) continue; const f = clamp(dx * fx + dz * fz, -v.s.L / 2 + r * .6, v.s.L / 2 - r * .6), ex = dx - fx * f, ez = dz - fz * f, d = Math.hypot(ex, ez); if (d < r && d > 1e-4) { v.x -= ex / d * (r - d); v.z -= ez / d * (r - d); v.v *= .5; } }
    if (hit > 2) { this.shake = Math.min(1, hit * .06); G.audio?.crash(hit); G.onCrash?.(hit, G.fleet.hitCar); } this.place(); this.p.update(dt); this.pal?.update(dt); this.v = 0;
  }
  // ---- kamera
  camera(dt, cam, look) {
    const G = this.G, v = this.car, I = G.input; if (look[0] || look[1]) this.idleLook = 0; else this.idleLook += dt; this.cy -= look[0]; this.cp = clamp(this.cp + look[1], v ? -.12 : -.5, 1.15); if (I.zoom) { this.zoomK = clamp(this.zoomK * (1 + I.zoom * .1), .55, 1.8); I.zoom = 0; }
    let D, H, sh, fov; const tall = cam.aspect < 1 ? 1.25 : 1; if (v) { D = (3.3 + v.s.L * .52) * (v.s.bike ? 1.0 : 1); H = v.s.bike ? 1.45 : .75 + v.s.roof * .55; sh = 0; const sp = Math.abs(v.v); if (this.idleLook > 1.1 && sp > 1.2) { const tg = v.v > -1 ? v.yaw : v.yaw + Math.PI * 0; this.cy = dampA(this.cy, tg, clamp(sp * .22, .4, 2.6), dt); this.cp = damp(this.cp, .15, 1.2, dt); } fov = 54 + smooth(6, 26, sp) * 15; D += smooth(8, 26, sp) * .5; }
    else { D = 3.15; H = 1.52; sh = .42; if (this.v > .5 && this.idleLook > 1.4) { const d = wrapA(this.yaw - this.cy); if (Math.abs(d) < 2.5) this.cy += d * (1 - Math.exp(-dt * (I.touch ? 1.5 : .8))) * smooth(.05, .4, Math.abs(d)); } fov = 50 + smooth(4, 6, this.v) * 7; }
    D *= this.zoomK * tall; const cp = this.cp, f = t1.set(Math.sin(this.cy) * Math.cos(cp), -Math.sin(cp), Math.cos(this.cy) * Math.cos(cp)); const bx = v ? v.x : this.pos.x, by = v ? v.y : this.pos.y, bz = v ? v.z : this.pos.z; const rx = -Math.cos(this.cy), rz = Math.sin(this.cy); const tx = bx + rx * sh, ty = by + H, tz = bz + rz * sh; if (this.snap) { this.aimP.set(tx, ty, tz); this.dist = D; this.snap = false; } const k = v ? 14 : 16; this.aimP.x = damp(this.aimP.x, tx, k, dt); this.aimP.y = damp(this.aimP.y, ty, 9, dt); this.aimP.z = damp(this.aimP.z, tz, k, dt); if (v) { const e = .04 * 0; this.aimP.x += (tx - this.aimP.x) * .6 + e; this.aimP.z += (tz - this.aimP.z) * .6; }
    const S = G.city.solid; let free = S.ray(bx, by + H, bz, -f.x, -f.y, -f.z, D, .22); if (-f.y < 0) free = Math.min(free, (H - .18) / Math.max(f.y, 1e-3)); this.dist = free < this.dist ? damp(this.dist, free, 22, dt) : damp(this.dist, free, 4, dt); if (this.dist > free + .5) this.dist = free + .5;
    this.shake = damp(this.shake, 0, 5, dt); const q = this.shake * .16, r = () => (Math.random() - .5) * q; cam.position.set(this.aimP.x - f.x * this.dist + r(), Math.max(this.aimP.y - f.y * this.dist, groundY(this.aimP.x, this.aimP.z) + .16) + r(), this.aimP.z - f.z * this.dist + r()); t2.copy(this.aimP).addScaledVector(f, 4); cam.lookAt(t2); this.fov = damp(this.fov, fov * (cam.aspect < 1 ? 1.22 : 1), 4, dt); if (Math.abs(cam.fov - this.fov) > .01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    this.p.mesh.visible = v ? true : this.dist > .75; G.post.motion = v ? smooth(11, 27, Math.abs(v.v)) * .07 : 0; G.post.dof = damp(G.post.dof, 0, 5, dt);
  }
}
const m4 = new THREE.Matrix4();
