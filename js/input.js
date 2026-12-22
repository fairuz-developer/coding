// Masukan terpadu: papan ketik, tetikus, sentuh, dan gamepad.
import { clamp } from './core.js';
const KEY = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'hand' };
const TAP = { KeyE: 'act', Enter: 'act', KeyF: 'car', KeyH: 'horn', KeyR: 'radio', KeyM: 'map', Tab: 'map', Escape: 'esc', KeyP: 'esc', KeyC: 'cam', KeyX: 'walk', KeyN: 'skip', Digit1: 'c1', Digit2: 'c2', Digit3: 'c3', Digit4: 'c4', Numpad1: 'c1', Numpad2: 'c2', Numpad3: 'c3', Numpad4: 'c4' };
export class Input {
  constructor(canvas) {
    this.el = canvas; this.h = {}; this.taps = new Set(); this.lx = 0; this.ly = 0; this.mx = 0; this.my = 0; this.run = 0; this.gas = 0; this.rem = 0; this.steer = 0; this.hand = 0; this.horn = 0; this.touch = matchMedia('(pointer:coarse)').matches; this.sens = 1; this.free = true; this.tb = {}; this.stick = null; this.look = new Map(); this.padPrev = {}; this.walk = false;
    addEventListener('keydown', e => { if (e.target.closest?.('input,select')) return; const k = KEY[e.code], t = TAP[e.code]; if (k || t) { if (!e.metaKey && !e.ctrlKey) e.preventDefault(); this.useTouch(false); } if (k) this.h[k] = 1; if (t && !e.repeat) { this.taps.add(t); if (t === 'horn') this.h.horn = 1; } });
    addEventListener('keyup', e => { const k = KEY[e.code]; if (k) this.h[k] = 0; if (e.code === 'KeyH') this.h.horn = 0; }); addEventListener('blur', () => { this.h = {}; this.tb = {}; this.release(); });
    // tetikus: kunci penunjuk bila diizinkan, kalau tidak seret
    canvas.addEventListener('mousedown', e => { if (this.free) { this.taps.add('tap'); return; } this.drag = [e.clientX, e.clientY]; this.lock(); }); addEventListener('mouseup', () => (this.drag = null));
    addEventListener('mousemove', e => { if (this.free) return; if (document.pointerLockElement === canvas) { if (Math.abs(e.movementX) < 300) { this.lx += e.movementX * .0023 * this.sens; this.ly += e.movementY * .0019 * this.sens; } } else if (this.drag) { this.lx += (e.clientX - this.drag[0]) * .005 * this.sens; this.ly += (e.clientY - this.drag[1]) * .004 * this.sens; this.drag = [e.clientX, e.clientY]; } });
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom = (this.zoom || 0) + Math.sign(e.deltaY); }, { passive: false });
    const o = { passive: false }; canvas.addEventListener('touchstart', e => this.ts(e), o); canvas.addEventListener('touchmove', e => this.tm(e), o); for (const n of ['touchend', 'touchcancel']) canvas.addEventListener(n, e => this.te(e), o);
  }
  useTouch(v) { if (this.touch !== v) { this.touch = v; this.onMode?.(v); } }
  lock() { if (this.touch || document.pointerLockElement) return; try { const p = this.el.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } }
  unlock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch { } }
  release() { this.stick = null; this.look.clear(); this.onStick?.(null); }
  ts(e) { e.preventDefault(); this.useTouch(true); for (const t of e.changedTouches) { if (this.free) { this.taps.add('tap'); continue; } if (!this.stick && t.clientX < innerWidth * .42 && t.clientY > innerHeight * .25) { this.stick = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }; this.onStick?.(this.stick); } else this.look.set(t.identifier, [t.clientX, t.clientY]); } }
  tm(e) { e.preventDefault(); for (const t of e.changedTouches) { const s = this.stick; if (s && t.identifier === s.id) { let dx = t.clientX - s.x, dy = t.clientY - s.y; const d = Math.hypot(dx, dy), R = 52; if (d > R) { s.x += dx * (1 - R / d); s.y += dy * (1 - R / d); dx *= R / d; dy *= R / d; } s.dx = dx / R; s.dy = dy / R; this.onStick?.(s); } const l = this.look.get(t.identifier); if (l) { this.lx += (t.clientX - l[0]) * .0062 * this.sens; this.ly += (t.clientY - l[1]) * .0048 * this.sens; l[0] = t.clientX; l[1] = t.clientY; } } }
  te(e) { e.preventDefault(); for (const t of e.changedTouches) { if (this.stick?.id === t.identifier) { this.stick = null; this.onStick?.(null); } this.look.delete(t.identifier); } }
  // tombol layar
  bind(el, name, tap) { const on = e => { e.preventDefault(); e.stopPropagation(); this.useTouch(e.pointerType !== 'mouse'); if (tap) this.taps.add(name); this.tb[name] = 1; el.classList.add('on'); }, off = e => { e.preventDefault(); this.tb[name] = 0; el.classList.remove('on'); }; el.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, off); el.addEventListener('contextmenu', e => e.preventDefault()); }
  tap(n) { return this.taps.delete(n); }
  poll(dt) {
    const h = this.h, b = this.tb, s = this.stick; let mx = (h.right ? 1 : 0) - (h.left ? 1 : 0), my = (h.up ? 1 : 0) - (h.down ? 1 : 0); this.run = h.run || b.run ? 1 : 0; let gas = h.up || b.gas ? 1 : 0, rem = h.down || b.rem ? 1 : 0, st = -mx; this.hand = h.hand || b.hand ? 1 : 0; this.horn = h.horn || b.horn ? 1 : 0;
    if (s) { mx = s.dx; my = -s.dy; st = -clamp(s.dx * 1.15, -1, 1); if (Math.hypot(mx, my) > .97 && this.sprintStick) this.run = 1; }
    for (const g of navigator.getGamepads?.() || []) { if (!g || !g.connected) continue; const dz = v => Math.abs(v) < .16 ? 0 : v, B = i => g.buttons[i]?.value || 0; const ax = dz(g.axes[0] || 0), ay = dz(g.axes[1] || 0); if (ax || ay) { mx = ax; my = -ay; st = -ax; } this.lx += dz(g.axes[2] || 0) * 2.6 * dt * this.sens; this.ly += dz(g.axes[3] || 0) * 1.7 * dt * this.sens; gas = Math.max(gas, B(7)); rem = Math.max(rem, B(6)); this.run = this.run || B(0) > .5 || B(10) > .5 ? 1 : 0; this.hand = this.hand || B(5) > .5 ? 1 : 0; this.horn = this.horn || B(11) > .5 ? 1 : 0; for (const [i, n] of [[2, 'act'], [0, 'ok'], [3, 'car'], [9, 'esc'], [8, 'map'], [4, 'radio'], [11, 'horn'], [12, 'pu'], [13, 'pd']]) { const v = B(i) > .5; if (v && !this.padPrev[i]) this.taps.add(n); this.padPrev[i] = v; } }
    this.mx = mx; this.my = my; this.gas = gas; this.rem = rem; this.steer = st; const r = [this.lx, this.ly]; this.lx = this.ly = 0; return r;
  }
}
