// BEDROCK VAULT — gem logistics: the two kinds of station the entry places in the rooms. OWNER: logistics agent.
//
//   createLoadingStation(ctx, opts)   a cart dock that fills up: gems lob into its hopper, drop through the spout into
//                                     the cart, and the cart rolls off into its tunnel when it is full or has waited
//                                     a while (onShip(manifest) fires when it is out of sight). The mine (raw gems →
//                                     the Gem Vault) and the Polishing Works (polished gems → the Gem Market) use it.
//        → { dock, receive(id, polished, from?, { pop, big }), sendNow(onAway?), load(gems), update(dt, t, active),
//            settle(), loaded, hopper, canSend, busy }
//   createGemCase(ctx, opts)          the Gem Market's glass case: shows your polished gems (best first); carts from
//                                     the Works roll in and each gem hops into the case; sold gems fly to the buyer.
//        → { dock, arrive(manifest), sold(list, to), update(dt, t, active), settle(), markDirty() }
// Everything is cosmetic: the gems are already in ctx.state when any of this plays. No per-frame allocations.

import * as THREE from 'three';
import { GEMS } from '../core/data.js';
import { CUT_SHAPE } from './gemmesh.js';
import { Dock } from './docks.js';
import { makeVitrine, VITRINE_TOP } from './props.js';

const RAW_CART = 1.5, CUT_CART = 1.7;    // Dock defaults (rawScale / cutScale)
const shapeOf = (id, polished) => (polished ? (CUT_SHAPE[GEMS[id]?.cut] || CUT_SHAPE.round) : undefined);

// ================================================================================================ loading station
/**
 * opts: { id, zone, staticRoot, liveRoot, layer (GemLayer), flights, sparkles, dock: Dock options (origin, yaw, path,
 *         heightAt, trackEnd, hideAt, sign, awayTime), idleTime (s a part-loaded cart waits), onShip(manifest) }
 */
export function createLoadingStation(ctx, o) {
  const { zone, layer, flights, sparkles } = o;
  const tag = o.id || zone;
  const dock = new Dock(ctx, { zone, staticRoot: o.staticRoot, liveRoot: o.liveRoot, layer, ...o.dock, id: tag });
  const hopperIn = dock.hopperWorld.clone().add(new THREE.Vector3(0, 0.12, 0));
  const hopper = [];               // gems waiting in the hopper: [{ id, polished }]
  let inAir = 0;                   // flights on their way to this station (hopper lobs + spout drops)
  let drops = 0;                   // spout drops in the air (they reserve cart slots)
  let dropT = 0, idle = 0;
  const idleTime = o.idleTime ?? 9;
  const tmp = new THREE.Vector3();

  const active = () => (ctx.zones?.current ?? 'mine') === zone;

  /** A gem for this station. from = world point it pops out of (only animated while you are in this zone). */
  function receive(id, polished = false, from = null, { pop = false, big = false } = {}) {
    if (!GEMS[id]) return;
    if (!from || !active()) { intoHopper(id, polished, -1, false); return; }
    const h = layer.alloc(polished ? 'cut' : 'raw');
    if (h < 0) { intoHopper(id, polished, -1, false); return; }
    layer.color(h, GEMS[id].color);
    const color = GEMS[id].color;
    if (pop) sparkles.burst(from.x, from.y, from.z, color, big ? 22 : 10, big ? 2.4 : 1.6, big ? 0.16 : 0.12, 0.8, 2.2);
    const d = Math.hypot(hopperIn.x - from.x, hopperIn.z - from.z);
    inAir++;
    flights.launch({
      layer, h, color, from, to: hopperIn, tag,
      height: 0.9 + d * 0.16, dur: 0.75 + Math.min(1.1, d * 0.06),
      pop: pop ? 0.32 : 0, hang: pop ? (big ? 0.55 : 0.3) : 0,
      scale0: polished ? 2.2 : 2.4, scale1: polished ? 1.5 : 1.4, shape: shapeOf(id, polished), keep: true,
      onLand: () => { inAir--; intoHopper(id, polished, h, true); },
    });
  }

  function intoHopper(id, polished, h, puff) {
    if (h >= 0) layer.free(h);
    hopper.push({ id, polished: !!polished });
    if (puff && active()) {
      sparkles.burst(hopperIn.x, hopperIn.y, hopperIn.z, GEMS[id]?.color || '#ffffff', 5, 0.9, 0.09, 0.45, 1.5);
    }
  }

  /** Drop the next hopper gem through the spout into the cart. */
  function dropOne() {
    const g = hopper.shift();
    if (!g) return;
    if (!active()) { dock.addGem(g.id, g.polished); idle = 0; return; }
    const h = layer.alloc(g.polished ? 'cut' : 'raw');
    if (h < 0) { dock.addGem(g.id, g.polished); idle = 0; return; }
    layer.color(h, GEMS[g.id]?.color || '#ffffff');
    const slot = dock.load.length + drops;
    drops++; inAir++;
    flights.launch({
      layer, h, color: GEMS[g.id]?.color, from: dock.spoutWorld, tag,
      toFn: (out) => dock.slotWorld(slot, out),
      height: 0.06, dur: 0.32, scale0: 1.1, scale1: g.polished ? CUT_CART : RAW_CART, shape: shapeOf(g.id, g.polished),
      spin: 9, trail: false, keep: true,
      onLand: (f) => {
        drops--; inAir--;
        dock.addGem(g.id, g.polished, f ? h : -1);
        if (!f) layer.free(h);
        idle = 0;
        if (active()) {
          dock.slotWorld(Math.max(0, dock.load.length - 1), tmp);
          sparkles.burst(tmp.x, tmp.y + 0.04, tmp.z, GEMS[g.id]?.color || '#ffffff', 4, 0.8, 0.08, 0.4, 2);
          ctx.audio?.play?.('focus');
        }
      },
    });
  }

  function depart(onAway) {
    if (!dock.parked || !dock.load.length || drops) return false;
    const ok = dock.depart((man) => { try { (onAway || o.onShip)?.(man); } catch (err) { console.error('[logistics] ship', err); } });
    if (ok) { idle = 0; if (active()) ctx.audio?.play?.('equip', { up: false }); }
    return ok;
  }

  /** E at the dock (or ctx.logistics.ship): send whatever is loaded now. */
  function sendNow(onAway) {
    // gems waiting in the hopper ride along if there is room
    while (hopper.length && dock.load.length + drops < dock.cap) { const g = hopper.shift(); dock.addGem(g.id, g.polished); }
    return depart(onAway);
  }

  /** Put gems straight into the cart (no lob) — used by ship() for a cosmetic send. */
  function load(gems) {
    for (const g of gems) for (let i = 0; i < g.n; i++) dock.addGem(g.id, !!g.polished);
  }

  function update(dt, t, on) {
    if (dock.parked) {
      dropT -= dt;
      if (hopper.length && dropT <= 0 && dock.load.length + drops < dock.cap) { dropT = on ? 0.2 : 0; dropOne(); }
      if (dock.load.length && !drops) {
        idle += dt;
        const full = dock.load.length >= dock.cap;
        if ((full && idle > 1.1) || idle > idleTime) depart();
      }
    }
    dock.update(dt, t, on);
  }

  /** Leaving the zone: land everything in the air now (no instance is left hanging). */
  function settle() { flights.finish(tag); }

  return {
    dock, receive, sendNow, load, update, settle,
    get loaded() { return dock.load.length; },
    get canSend() { return dock.parked && drops === 0; },
    get hopper() { return hopper.length; },
    get busy() { return inAir > 0 || hopper.length > 0 || !dock.parked || dock.load.length > 0; },
  };
}

// ================================================================================================ gem case (market)
const CASE_SLOTS = [];
for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) CASE_SLOTS.push(new THREE.Vector3(-0.91 + c * 0.26, VITRINE_TOP + 0.045, r ? -0.11 : 0.11));
const CASE_Q = CASE_SLOTS.map((_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, (i * 0.7) % 0.5 - 0.25, 0)));
const CASE_S = 1.05;
const RANKS = { common: 0, rare: 1, epic: 2, legendary: 3 };

/**
 * opts: { zone, staticRoot, liveRoot, layer, flights, sparkles, origin (world floor), yaw, dock: Dock options }
 */
export function createGemCase(ctx, o) {
  const { state } = ctx;
  const { zone, layer, flights, sparkles } = o;
  const group = makeVitrine();
  group.position.copy(o.origin); group.rotation.y = o.yaw;
  o.staticRoot.add(group);
  group.updateMatrixWorld(true);
  for (const lx of [-0.55, 0.55]) {
    const p = new THREE.Vector3(lx, 0, 0).applyMatrix4(group.matrixWorld);
    ctx.addCollider?.({ x: p.x, z: p.z, r: 0.62, zone });
  }
  const caseQ = group.getWorldQuaternion(new THREE.Quaternion());
  const dock = new Dock(ctx, { zone, staticRoot: o.staticRoot, liveRoot: o.liveRoot, layer, startHidden: true, ...o.dock, id: `${zone}-in` });

  const shown = [];                // [{ id, h }] — what the case shows (slot order)
  const inTransit = {};            // polished gems riding the arriving cart
  const queue = [];
  let unloading = null, dirty = true, hopT = 0, glintT = 0;
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), sv = new THREE.Vector3();

  const active = () => (ctx.zones?.current ?? 'mine') === zone;
  const count = (id) => Math.max(0, (state.gems?.polished?.[id] || 0) - (inTransit[id] || 0));
  function order() {
    const ids = Object.keys(GEMS).filter((id) => count(id) > 0);
    ids.sort((a, b) => (RANKS[GEMS[b].rarity] - RANKS[GEMS[a].rarity]) || (GEMS[b].polished - GEMS[a].polished) || a.localeCompare(b));
    const list = [];
    for (const id of ids) for (let i = 0; i < count(id) && list.length < CASE_SLOTS.length; i++) list.push(id);
    return list;
  }
  function slotWorld(i, out) { return out.copy(CASE_SLOTS[Math.min(i, CASE_SLOTS.length - 1)]).applyMatrix4(group.matrixWorld); }

  function layout() {
    const want = order();
    for (let i = 0; i < CASE_SLOTS.length; i++) {
      const id = want[i] || null;
      const cur = shown[i];
      if (cur && cur.id !== id) { layer.free(cur.h); shown[i] = null; }
      if (id && !shown[i]) {
        const h = layer.alloc('cut');
        if (h < 0) continue;
        layer.color(h, GEMS[id].color);
        shown[i] = { id, h };
      }
      const s = shown[i];
      if (!s) continue;
      slotWorld(i, v);
      q.copy(caseQ).multiply(CASE_Q[i]);
      const sh = CUT_SHAPE[GEMS[id].cut] || CUT_SHAPE.round;
      layer.set(s.h, v, q, sv.set(CASE_S * sh[0], CASE_S * sh[1], CASE_S * sh[2]));
    }
    dirty = false;
  }

  /** A cart from the Polishing Works (manifest [{ id, n, polished }]). Only plays while you are in the market. */
  function arrive(manifest) {
    if (!active() || !manifest?.length) return;
    queue.push(manifest);
    if (queue.length > 3) { const a = queue.shift(), b = queue.shift(); queue.unshift(merge(a, b)); }
  }
  function merge(a, b) {
    const m = new Map();
    for (const g of [...a, ...b]) { const k = `${g.id}|${g.polished ? 1 : 0}`; const e = m.get(k); if (e) e.n += g.n; else m.set(k, { ...g }); }
    return [...m.values()];
  }
  function startNext() {
    if (!queue.length || dock.state !== 'hidden' || unloading) return;
    const man = queue.shift();
    for (const g of man) if (g.polished) inTransit[g.id] = (inTransit[g.id] || 0) + g.n;
    dirty = true;
    dock.arrive(man, () => { unloading = { list: dock.load.slice(), i: 0 }; ctx.audio?.play?.('equip', { up: true }); });
  }
  function hopNext() {
    const u = unloading;
    if (!u) return;
    while (u.i < u.list.length && u.list[u.i].h < 0) land(u.list[u.i++]);
    if (u.i >= u.list.length) { unloading = null; dock.load.length = 0; dock.depart(null, { returnAfter: false }); return; }
    const g = u.list[u.i++];
    const from = dock.slotWorld(u.i - 1, new THREE.Vector3());
    const h = g.h; g.h = -1;
    flights.launch({
      layer, h, color: GEMS[g.id]?.color, from, to: slotWorld(targetSlot(g.id), new THREE.Vector3()), tag: zone,
      height: 0.8 + Math.random() * 0.3, dur: 0.7, scale0: CUT_CART, scale1: CASE_S, shape: shapeOf(g.id, g.polished),
      onLand: () => land(g),
    });
    dock.dirty = true;
  }
  /** The case is sorted best-first: the slot a gem of this kind takes once it has landed. */
  function targetSlot(id) {
    const had = inTransit[id] || 0;
    if (had > 0) inTransit[id] = had - 1;
    const k = order().lastIndexOf(id);
    inTransit[id] = had;
    return k < 0 ? CASE_SLOTS.length - 1 : k;
  }
  function land(g) {
    if (g.polished && inTransit[g.id] > 0) inTransit[g.id]--;
    dirty = true;
    if (active()) {
      const k = Math.max(0, order().lastIndexOf(g.id));
      slotWorld(k, v);
      sparkles.burst(v.x, v.y + 0.05, v.z, GEMS[g.id]?.color || '#ffffff', 6, 1, 0.09, 0.5, 1);
    }
  }

  /** Gems sold to a buyer at `to` (world): the shown ones fly out of the case to them. */
  function sold(list, to) {
    if (!active() || !to) { dirty = true; return; }
    let n = 0;
    const used = new Set();
    for (const g of list || []) {
      if (!g.polished) continue;
      for (let k = 0; k < (g.n || 1) && n < 6; k++) {
        const i = shown.findIndex((s, j) => s && s.id === g.id && !used.has(j));
        if (i < 0) break;
        used.add(i);
        const h = layer.alloc('cut');
        if (h < 0) break;
        layer.color(h, GEMS[g.id].color);
        slotWorld(i, v);
        flights.launch({
          layer, h, color: GEMS[g.id].color, from: v, to, tag: zone, delay: n * 0.08,
          height: 0.9, dur: 0.75, scale0: CASE_S, scale1: 0.6, shape: shapeOf(g.id, true),
        });
        n++;
      }
    }
    dirty = true;
  }

  function update(dt, t, on) {
    if (on && !unloading) startNext();
    if (!unloading && dock.state === 'hidden' && !flights.count(zone)) for (const k in inTransit) if (inTransit[k]) { inTransit[k] = 0; dirty = true; }
    if (unloading) { hopT -= dt; if (hopT <= 0) { hopT = 0.22; hopNext(); } }
    dock.update(dt, t, on);
    if (!on) return;
    if (dirty) layout();
    glintT -= dt;
    if (glintT <= 0) {
      glintT = 0.35 + Math.random() * 0.4;
      const filled = shown.filter(Boolean);
      if (filled.length) {
        const s = filled[Math.floor(Math.random() * filled.length)];
        const i = shown.indexOf(s);
        slotWorld(i, v);
        sparkles.spawn(v.x, v.y + 0.03, v.z, 0, 0.12, 0, GEMS[s.id].color, 0.08, 0.6, 0);
      }
    }
  }

  /** Leaving the market: finish everything at once (the case shows state again). */
  function settle() {
    flights.finish(zone);
    if (unloading) {
      for (let k = unloading.i; k < unloading.list.length; k++) { const g = unloading.list[k]; if (g.h >= 0) { layer.free(g.h); g.h = -1; } }
      unloading = null;
      dock.load.length = 0;
    }
    for (const k in inTransit) inTransit[k] = 0;
    queue.length = 0;
    if (dock.state !== 'hidden') { dock.clearLoad(); dock.state = 'hidden'; dock.cart.visible = false; dock.u = 1; dock.onArrived = null; dock.onAway = null; dock.dirty = true; }
    dirty = true;
  }

  return { group, dock, arrive, sold, update, settle, markDirty: () => { dirty = true; }, get busy() { return !!unloading || queue.length > 0 || dock.state !== 'hidden'; } };
}
