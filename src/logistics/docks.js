// BEDROCK VAULT — gem logistics: gem flights (arcs with a glint trail) + cart docks (a little gem minecart that
// loads, rolls off along its track into a tunnel and comes back, or arrives, unloads and leaves). OWNER: logistics agent.
//
//   Flights(sparkles, n)   launch({ layer, h, color, from, to | toFn, height, dur, delay, pop, hang, scale0, scale1,
//                          shape, spin, trail, keep, onLand }) — a pooled, allocation-free gem lob.
//   Dock(ctx, opts)        static dock model + track + cart. States: parked · leaving · away · returning · arriving ·
//                          unloading · hidden. depart(), arrive(gems), addGem(id, polished, h), slotWorld(i, out).
// Everything is cosmetic: the gems are already in ctx.state when any of this plays.

import * as THREE from 'three';
import { GEMS } from '../core/data.js';
import { CUT_SHAPE } from './gemmesh.js';
import { makeDockModel, makeCart, buildTrack, signTexture, PARK_Z } from './props.js';

const UP = new THREE.Vector3(0, 1, 0);
const easeOut = (s) => 1 - (1 - s) * (1 - s);
const easeInOut = (s) => s * s * (3 - 2 * s);

// ================================================================================================ flights
export class Flights {
  constructor(sparkles, n = 48) {
    this.sp = sparkles;
    this.pool = Array.from({ length: n }, () => ({
      on: false, layer: null, h: -1, color: '#ffffff', from: new THREE.Vector3(), to: new THREE.Vector3(), pos: new THREE.Vector3(),
      toFn: null, height: 1, dur: 1, delay: 0, pop: 0, hang: 0, t: 0, s0: 1, s1: 1, shape: [1, 1, 1], spin: 6, trail: true, trailT: 0,
      keep: false, onLand: null, q: new THREE.Quaternion(), e: new THREE.Euler(), sv: new THREE.Vector3(), tag: null, data: null,
    }));
  }
  launch(o) {
    const f = this.pool.find((x) => !x.on);
    if (!f) { if (!o.keep) o.layer?.free(o.h); o.onLand?.(null); return null; }
    f.on = true; f.layer = o.layer; f.h = o.h; f.color = o.color || '#ffffff';
    f.from.copy(o.from); if (o.to) f.to.copy(o.to); f.toFn = o.toFn || null;
    f.height = o.height ?? 1.5; f.dur = o.dur ?? 1.1; f.delay = o.delay ?? 0; f.pop = o.pop ?? 0; f.hang = o.hang ?? 0;
    f.s0 = o.scale0 ?? 1; f.s1 = o.scale1 ?? f.s0; f.shape = o.shape || [1, 1, 1]; f.spin = o.spin ?? 6;
    f.trail = o.trail ?? true; f.trailT = 0; f.keep = !!o.keep; f.onLand = o.onLand || null; f.t = 0; f.tag = o.tag ?? null; f.data = o.data ?? null;
    f.e.set(Math.random() * 6, Math.random() * 6, 0);
    if (f.delay > 0 || f.pop > 0) f.layer?.hide(f.h);
    return f;
  }
  get busy() { for (const f of this.pool) if (f.on) return true; return false; }
  count(tag) { let n = 0; for (const f of this.pool) if (f.on && (tag == null || f.tag === tag)) n++; return n; }
  update(dt) {
    for (const f of this.pool) if (f.on) this.step(f, dt);
  }
  /** Land every flight now (tag = only those). */
  finish(tag = null) {
    for (const f of this.pool) if (f.on && (tag == null || f.tag === tag)) this.land(f);
  }
  step(f, dt) {
    f.t += dt;
    let t = f.t - f.delay;
    if (t < 0) return;
    const spinK = f.spin;
    f.e.y += dt * spinK; f.e.x += dt * spinK * 0.37;
    f.q.setFromEuler(f.e);
    if (t < f.pop) {
      // pop out: grow with a little overshoot while rising
      const k = t / f.pop;
      const s = f.s0 * (k < 0.7 ? easeOut(k / 0.7) * 1.25 : 1.25 - 0.25 * ((k - 0.7) / 0.3));
      f.pos.copy(f.from); f.pos.y += 0.3 * easeOut(k);
      this.write(f, s);
      return;
    }
    t -= f.pop;
    if (t < f.hang) {
      f.pos.copy(f.from); f.pos.y += 0.3 + Math.sin(t * 9) * 0.03;
      f.e.y += dt * spinK * 1.5;
      this.write(f, f.s0);
      if (f.trail) { f.trailT -= dt; if (f.trailT <= 0) { f.trailT = 0.09; this.glint(f, 0.6); } }
      return;
    }
    t -= f.hang;
    const k = Math.min(1, t / f.dur);
    if (f.toFn) f.toFn(f.to, f);
    const fromY = f.from.y + (f.pop > 0 ? 0.3 : 0);
    const e = easeInOut(k) * 0.35 + k * 0.65;
    f.pos.lerpVectors(f.from, f.to, e);
    f.pos.y = fromY + (f.to.y - fromY) * e + 4 * f.height * e * (1 - e);
    this.write(f, f.s0 + (f.s1 - f.s0) * k);
    if (f.trail) { f.trailT -= dt; if (f.trailT <= 0) { f.trailT = 0.05; this.glint(f, 0.25); } }
    if (k >= 1) this.land(f);
  }
  glint(f, spread) {
    const r = () => (Math.random() - 0.5) * spread;
    this.sp?.spawn(f.pos.x + r() * 0.3, f.pos.y + r() * 0.3, f.pos.z + r() * 0.3, r(), r() + 0.2, r(), f.color, 0.11 + Math.random() * 0.06, 0.45, 0.4);
  }
  write(f, s) {
    f.sv.set(s * f.shape[0], s * f.shape[1], s * f.shape[2]);
    f.layer?.set(f.h, f.pos, f.q, f.sv);
  }
  land(f) {
    if (f.toFn) f.toFn(f.to, f);
    f.pos.copy(f.to);
    f.on = false;
    if (!f.keep) f.layer?.free(f.h);
    const cb = f.onLand; f.onLand = null;
    try { cb?.(f); } catch (err) { console.error('[logistics] flight landing', err); }
  }
}

// ================================================================================================ dock
const SLOT_Q = Array.from({ length: 10 }, (_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler((i * 1.7) % 0.9 - 0.45, i * 2.39, (i * 0.83) % 0.7 - 0.35)));
const CUT_Q = Array.from({ length: 10 }, (_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5 + ((i * 0.37) % 0.4), i * 1.9, ((i * 0.53) % 0.5) - 0.25)));

export class Dock {
  /**
   * opts: { id, zone, staticRoot, liveRoot, layer, origin (world floor), yaw, path: [Vector3 world beyond the stub],
   *         heightAt(x, z), sign: { title, sub, color }, trackTo (0..1 of the curve that has rails), awayTime,
   *         rawScale, cutScale, hideAt (u beyond which the cart is hidden) }
   */
  constructor(ctx, o) {
    this.ctx = ctx; this.o = o;
    this.id = o.id; this.zone = o.zone; this.layer = o.layer;
    this.heightAt = o.heightAt || (() => 0);
    const model = makeDockModel({ sign: o.sign ? signTexture(o.sign.title, o.sign.sub, o.sign.color) : null });
    model.group.position.copy(o.origin); model.group.rotation.y = o.yaw;
    o.staticRoot.add(model.group);
    model.group.updateMatrixWorld(true);
    this.model = model;
    if (o.swap !== false) { try { ctx.assets?.swapIn?.('cart_dock', model.body)?.catch?.(() => {}); } catch { /* optional */ } }
    this.hopperWorld = model.hopper.clone().applyMatrix4(model.group.matrixWorld);
    this.spoutWorld = model.spout.clone().applyMatrix4(model.group.matrixWorld);
    // colliders: the gantry / buffer end of the dock
    for (const lz of [-1.0, 0.1]) {
      const p = new THREE.Vector3(0, 0, lz).applyMatrix4(model.group.matrixWorld);
      ctx.addCollider?.({ x: p.x, z: p.z, r: 0.78, zone: o.zone });
    }
    // path: parked spot → stub end → the given points
    const pts = [new THREE.Vector3(0, 0, PARK_Z), new THREE.Vector3(0, 0, 1.0), new THREE.Vector3(0, 0, 1.6)].map((v) => v.applyMatrix4(model.group.matrixWorld));
    for (const p of o.path) pts.push(p.clone());
    for (const p of pts) p.y = 0;
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.length = this.curve.getLength();
    const stubU = (1.6 - PARK_Z) / this.length;
    let trackTo = o.trackTo ?? 0;
    if (o.trackEnd) trackTo = this.nearestU(o.trackEnd);
    this.trackTo = trackTo;
    if (trackTo > stubU) {
      const track = buildTrack(this.curve, this.heightAt, { from: stubU - 0.01, to: trackTo });
      o.staticRoot.add(track);
    }
    // the cart
    const cart = makeCart();
    this.cart = cart.group; this.slotLocal = cart.slots;
    o.liveRoot.add(this.cart);
    this.cap = this.slotLocal.length;
    this.load = [];             // [{ id, polished, h }]
    this.state = o.startHidden ? 'hidden' : 'parked';
    this.s = 0; this.u = o.startHidden ? 1 : 0; this.timer = 0; this.dur = 1;
    this.awayTime = o.awayTime ?? 5;
    this.hideAt = o.hideAt ?? 0.97;
    this.onAway = null; this.onArrived = null; this.returnAfter = true;
    this.moving = false; this.dirty = true;
    this._p = new THREE.Vector3(); this._t = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._sv = new THREE.Vector3();
    this.place(0);
    this.cart.visible = !o.startHidden;
  }

  /** Curve parameter (arc length) nearest to a world point (XZ). */
  nearestU(p) {
    let best = 0, bd = Infinity;
    const v = new THREE.Vector3();
    for (let i = 0; i <= 200; i++) {
      this.curve.getPointAt(i / 200, v);
      const d = (v.x - p.x) ** 2 + (v.z - p.z) ** 2;
      if (d < bd) { bd = d; best = i / 200; }
    }
    return best;
  }

  get parked() { return this.state === 'parked'; }
  get full() { return this.load.length >= this.cap; }

  /** World position of cart slot i (current cart transform). */
  slotWorld(i, out) {
    const k = Math.min(i, this.cap - 1);
    this.cart.updateMatrixWorld();
    return out.copy(this.slotLocal[k]).applyMatrix4(this.cart.matrixWorld);
  }
  /** Cart slot target for the next gem (where a landing gem goes). */
  nextSlot(out) { return this.slotWorld(this.load.length, out); }

  addGem(id, polished, h = -1) {
    if (this.load.length >= this.cap) { if (h >= 0) this.layer.free(h); h = -1; }
    else if (h < 0) { h = this.layer.alloc(polished ? 'cut' : 'raw'); if (h >= 0) this.layer.color(h, GEMS[id]?.color || '#ffffff'); }
    this.load.push({ id, polished: !!polished, h });
    this.dirty = true;
  }
  clearLoad() {
    for (const g of this.load) this.layer.free(g.h);
    this.load.length = 0;
    this.dirty = true;
  }
  /** Summary of the load: [{ id, n, polished }]. */
  manifest() {
    const map = new Map();
    for (const g of this.load) { const k = `${g.id}|${g.polished ? 1 : 0}`; const e = map.get(k); if (e) e.n++; else map.set(k, { id: g.id, n: 1, polished: g.polished }); }
    return [...map.values()];
  }

  /** Roll off along the track; onAway(manifest) fires when it is out of sight (load cleared then). */
  depart(onAway, { returnAfter = true, instant = false } = {}) {
    if (this.state !== 'parked' && this.state !== 'unloading') return false;
    this.onAway = onAway || null; this.returnAfter = returnAfter;
    this.state = 'leaving'; this.s = 0; this.dur = Math.max(2.2, this.length / 3.2);
    if (instant) this.s = 1;
    return true;
  }
  /** Destination docks: a loaded cart rolls in from the far end; onArrived() when it has parked. */
  arrive(gems, onArrived) {
    this.clearLoad();
    for (const g of gems) for (let i = 0; i < g.n; i++) this.addGem(g.id, g.polished);
    this.onArrived = onArrived || null;
    this.state = 'arriving'; this.s = 0; this.dur = Math.max(2.2, this.length / 3.4);
    this.cart.visible = true;
  }
  /** Skip whatever is animating: snap to the end state. */
  skip() {
    if (this.state === 'leaving') this.s = 1;
    else if (this.state === 'arriving') this.s = 1;
    else if (this.state === 'returning') this.s = 1;
  }

  update(dt, t, active) {
    let u = this.u;
    this.moving = false;
    switch (this.state) {
      case 'leaving': {
        this.s = Math.min(1, this.s + dt / this.dur);
        u = this.s * this.s * 0.55 + this.s * 0.45;
        this.moving = true;
        if (this.s >= 1) {
          const man = this.manifest();
          this.clearLoad();
          this.state = 'away'; this.timer = this.returnAfter ? this.awayTime : 0; this.cart.visible = false;
          const cb = this.onAway; this.onAway = null;
          try { cb?.(man); } catch (err) { console.error('[logistics] dock onAway', err); }
          if (!this.returnAfter) this.state = 'hidden';
        }
        break;
      }
      case 'away':
        this.timer -= dt;
        if (this.timer <= 0) { this.state = 'returning'; this.s = 0; this.dur = Math.max(2.2, this.length / 3.4); this.cart.visible = true; }
        u = 1;
        break;
      case 'returning':
        this.s = Math.min(1, this.s + dt / this.dur);
        u = 1 - easeOut(this.s);
        this.moving = true;
        if (this.s >= 1) { this.state = 'parked'; u = 0; this.ctx.audio?.play?.('equip', { up: false }); }
        break;
      case 'arriving':
        this.s = Math.min(1, this.s + dt / this.dur);
        u = 1 - easeOut(this.s);
        this.moving = true;
        if (this.s >= 1) {
          this.state = 'unloading'; u = 0;
          const cb = this.onArrived; this.onArrived = null;
          try { cb?.(); } catch (err) { console.error('[logistics] dock onArrived', err); }
        }
        break;
      default: break;
    }
    this.u = u;
    // place while visible; after moving unseen (another zone) re-place once on the first active frame
    if (this.dirty || (active && (this.moving || this._placedU !== u))) this.place(t);
    if (this.state !== 'away' && this.state !== 'hidden') this.cart.visible = this.u < this.hideAt;
  }

  place(t) {
    const p = this._p, tan = this._t;
    this.curve.getPointAt(Math.min(1, Math.max(0, this.u)), p);
    this.curve.getTangentAt(Math.min(1, Math.max(0, this.u)), tan);
    const rattle = this.moving ? Math.sin(t * 31) * 0.012 : 0;
    this.cart.position.set(p.x, this.heightAt(p.x, p.z) + 0.02 + (this.moving ? Math.abs(Math.sin(t * 23)) * 0.008 : 0), p.z);
    this.cart.rotation.set(0, Math.atan2(tan.x, tan.z), rattle);
    this.cart.updateMatrixWorld();
    // gems ride along
    const rs = this.o.rawScale ?? 1.5, cs = this.o.cutScale ?? 1.7;
    this.cart.getWorldQuaternion(this._q);
    for (let i = 0; i < this.load.length; i++) {
      const g = this.load[i];
      if (g.h < 0) continue;
      this._v.copy(this.slotLocal[i]).applyMatrix4(this.cart.matrixWorld);
      const q = _qq.copy(this._q).multiply(g.polished ? CUT_Q[i] : SLOT_Q[i]);
      if (g.polished) { const sh = CUT_SHAPE[GEMS[g.id]?.cut] || CUT_SHAPE.round; this._sv.set(cs * sh[0], cs * sh[1], cs * sh[2]); }
      else this._sv.setScalar(rs);
      this.layer.set(g.h, this._v, q, this._sv);
    }
    this._placedU = this.u;
    this.dirty = false;
  }
}
const _qq = new THREE.Quaternion();
export { UP };
