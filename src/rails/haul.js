// BEDROCK VAULT — rails: haul carts (the ore business). OWNER: rails agent.
//
// Each cart shuttles between its route's two stations. At the Mine Lift end it returns any leftover ore
// (ctx.business.liftPut) and loads up to its capacity (liftTake) while the heap visibly fills; at the Ore Depot end it
// unloads into the warehouse (warehousePut → leftover rides back) and emits cart:trip. Other stops are a short pause.
// Speed / capacity: RAILS.cart × upgrade multipliers × (1 + crewBonus('cart', uid)).
// The simulation runs in every zone (a few numbers per cart per frame); meshes are only posed in Undertown.
// Track edits mid-route: the cart re-paths from the cell it is on, or waits with a "track broken" sign; a cart
// stranded on removed track is carried back to its route's start after a few seconds. Carts never shove the
// player: they brake gently (and ring their bell) when you stand on the track in front of them.

import * as THREE from 'three';
import { RAILS, ORES, TOWN, ZONES, CREW, repLevel } from '../core/data.js';
import { seek, worldCell, cellWorld, inBounds } from './grid.js';
import { RAIL_TOP } from './pieces.js';

export const MAX_CARTS = 5;
export const CART_NAMES = ['Bessie', 'Clementine', 'Old Rusty', 'Marigold', 'Dottie'];
const PAUSE = 1.2;          // seconds at a stop that is neither the lift nor the depot
const RETRY_ORE = 2.0;      // seconds between lift checks while waiting for ore
const STRANDED = 4.0;       // seconds stranded off-track before the crew carries the cart back
const sum = (o) => { let n = 0; for (const k in o) n += o[k] || 0; return n; };
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export function createHaul(sys) {
  const { ctx, grid, STATIONS } = sys;
  const { state, events } = ctx;
  const M = sys.models;
  const Q = sys.Q;

  // ---------------------------------------------------------------------------------- visuals (2 draw calls)
  const bodies = new THREE.InstancedMesh(M.cartGeo, M.cartMat, MAX_CARTS);
  const heaps = new THREE.InstancedMesh(M.heapGeo, M.heapMat, MAX_CARTS);
  for (const m of [bodies, heaps]) { m.count = 0; m.frustumCulled = false; m.castShadow = !!Q.shadows; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sys.root.add(m); }
  heaps.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_CARTS * 3).fill(1), 3);
  M.onSwap((m) => { bodies.geometry = m.cartGeo; heaps.geometry = m.heapGeo; });
  // status signs (sprites, only while a cart has a problem)
  const signTex = (glyph, bg) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.fillStyle = bg; g.fill();
    g.lineWidth = 4; g.strokeStyle = '#1a1410'; g.stroke();
    g.fillStyle = '#fff8ea'; g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(glyph, 32, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const signMats = {
    broken: new THREE.SpriteMaterial({ map: signTex('!', '#d9533f'), depthWrite: false, fog: false }),
    wait: new THREE.SpriteMaterial({ map: signTex('…', '#c98a2e'), depthWrite: false, fog: false }),
    full: new THREE.SpriteMaterial({ map: signTex('▣', '#8a6a3a'), depthWrite: false, fog: false }),
  };
  const signs = [];
  for (let i = 0; i < MAX_CARTS; i++) {
    const s = new THREE.Sprite(signMats.broken);
    s.scale.setScalar(0.55); s.visible = false; s.renderOrder = 5;
    sys.root.add(s); signs.push(s);
  }

  // ---------------------------------------------------------------------------------- runtime per cart
  /** rt: { cart, phase, legFrom, legTo, plan, s, i, hold, wait, fill, fillFrom, fillTo, fillT, fillDur,
   *        x, z, tx, tz, ox, oz, yaw, joint, clack2, strand, repath, status, sign, bellT } */
  let rts = [];
  const byUid = new Map();
  const W = { x: 0, z: 0 }, CW = { c: 0, r: 0 };

  function railsCarts() { return Array.isArray(state.rails?.carts) ? state.rails.carts : []; }
  function bonusOf(cart) { try { return ctx.actions.crewBonus?.('cart', cart.uid) || 0; } catch { return 0; } }
  function hauler(cart) {
    const m = state.crew?.members?.find((x) => x.job && x.job.kind === 'cart' && x.job.slot === cart.uid);
    return m ? { uid: m.uid, id: m.id, name: CREW[m.id]?.name || m.id, stars: m.stars, rarity: CREW[m.id]?.rarity } : null;
  }
  function speedOf(cart) { return RAILS.cart.speed * (RAILS.upgrades.speed.mult[cart.speedLv | 0] ?? 1) * (1 + bonusOf(cart)); }
  function capacityOf(cart) { return Math.round(RAILS.cart.capacity * (RAILS.upgrades.capacity.mult[cart.capLv | 0] ?? 1) * (1 + bonusOf(cart))); }
  function optsFor(cart) { const v = speedOf(cart); return { vmax: v, accel: 1.8, decel: 2.2, curve: Math.min(v, 3.8) }; }
  const colorOf = (load) => { let best = null, n = 0; for (const k in load) if (load[k] > n) { n = load[k]; best = k; } return ORES[best]?.color || '#9a8f82'; };

  function makeRt(cart) {
    if (!cart.load || typeof cart.load !== 'object') cart.load = {};
    cart.trips |= 0; cart.delivered |= 0;
    const rt = {
      cart, phase: 'parked', legFrom: null, legTo: null, plan: null, s: 0, i: 0, hold: 1, wait: 0,
      fill: 0, fillFrom: 0, fillTo: 0, fillT: 0, fillDur: 1, x: 0, z: 0, tx: 0, tz: 1, ox: 0, oz: 0, yaw: 0, visYaw: null,
      joint: 0, clack2: -1, strand: 0, repath: false, status: '', sign: null, bellT: 0, color: new THREE.Color(colorOf(cart.load)),
      v: 0, k: 0,
    };
    rt.fill = rt.fillTo = sum(cart.load) > 0 ? Math.min(1, sum(cart.load) / Math.max(1, capacityOf(cart))) : 0;
    return rt;
  }
  function load() {
    rts = railsCarts().map(makeRt);
    byUid.clear();
    for (const rt of rts) { byUid.set(rt.cart.uid, rt); restart(rt, false); }
  }

  // ---------------------------------------------------------------------------------- legs
  function routeOK(cart) { return !!(cart.route && STATIONS[cart.route.from] && STATIONS[cart.route.to] && cart.route.from !== cart.route.to); }
  /** Put the cart at its route's start (or park it in the shed). */
  function restart(rt, puff) {
    const { cart } = rt;
    rt.plan = null; rt.s = 0; rt.hold = 1; rt.strand = 0; rt.repath = false; rt.sign = null;
    if (!routeOK(cart)) { rt.phase = 'parked'; parkPose(rt); return; }
    if (!sys.connected(cart.route.from, cart.route.to)) { rt.phase = 'parked'; parkPose(rt); return; }
    const st = STATIONS[cart.route.from];
    const cells = grid.findPath(st.c, st.r, STATIONS[cart.route.to].c, STATIONS[cart.route.to].r);
    rt.plan = sys.routeFor(cells, optsFor(cart));
    rt.i = 0;
    poseOn(rt, rt.plan, 0);
    rt.legFrom = cart.route.to; rt.legTo = cart.route.from; // "arrived at from"
    arrive(rt);
    if (puff && sys.inTown()) ctx.fx?.dust?.(new THREE.Vector3(rt.x, 0.3, rt.z), { color: '#b8a890', count: 7, size: 0.7 });
  }
  function poseOn(rt, plan, s) {
    const r = plan.route;
    const i = seek(r, s, rt.i);
    const span = r.s[i + 1] - r.s[i];
    const f = span > 1e-6 ? Math.min(1, Math.max(0, (s - r.s[i]) / span)) : 0;
    rt.i = i;
    rt.x = r.x[i] + (r.x[i + 1] - r.x[i]) * f;
    rt.z = r.z[i] + (r.z[i + 1] - r.z[i]) * f;
    const tx = r.tx[i] + (r.tx[i + 1] - r.tx[i]) * f, tz = r.tz[i] + (r.tz[i + 1] - r.tz[i]) * f;
    const l = Math.hypot(tx, tz) || 1;
    rt.tx = tx / l; rt.tz = tz / l;
    rt.k = r.k[i];
    rt.v = plan.prof[i] + (plan.prof[i + 1] - plan.prof[i]) * f;
  }
  /** Parked in the Rail Shed's cart bay, side by side. */
  function parkPose(rt) {
    const b = TOWN.buildings.shed, Z = ZONES.undertown;
    const idx = Math.max(0, rts.indexOf(rt));
    const fx = Math.sin(b.facing), fz = Math.cos(b.facing); // building front direction (+Z rotated by facing)
    const front = ctx.undertown?.building?.('shed')?.front;
    const depth = b.size.d / 2;
    const cx = (front?.x ?? Z.center.x + b.pos.x + fx * depth) - fx * 2.0;
    const cz = (front?.z ?? Z.center.z + b.pos.z + fz * depth) - fz * 2.0;
    const lx = fz, lz = -fx; // lateral (along the facade)
    const off = (idx - (MAX_CARTS - 1) / 2) * 1.3;
    rt.x = cx + lx * off; rt.z = cz + lz * off; rt.tx = fx; rt.tz = fz; rt.k = 0; rt.v = 0;
  }
  function startLeg(rt, toId) {
    const { cart } = rt;
    const a = STATIONS[rt.legTo], b = STATIONS[toId];
    const cells = grid.findPath(a.c, a.r, b.c, b.r);
    rt.legFrom = rt.legTo; rt.legTo = toId;
    if (!cells) { rt.phase = 'broken'; rt.plan = rt.plan || null; return false; }
    rt.plan = sys.routeFor(cells, optsFor(cart));
    rt.s = 0; rt.i = 0; rt.joint = 0; rt.phase = 'go'; rt.hold = 1;
    poseOn(rt, rt.plan, 0);
    if (sys.inTown() && near(rt, 16)) sys.sound.bell(gainAt(rt) * 0.5, panAt(rt));
    return true;
  }
  /** Arrived at rt.legTo: load / unload / pause. */
  function arrive(rt) {
    const { cart } = rt;
    const here = rt.legTo;
    rt.phase = 'stop'; rt.wait = PAUSE; rt.plan = rt.plan || null;
    if (here === 'lift') beginLoad(rt);
    else if (here === 'depot') beginUnload(rt);
    void cart;
  }
  function beginLoad(rt) {
    const { cart } = rt;
    const B = ctx.business;
    rt.full = false;
    // leftover from the last trip goes back to the lift first
    if (sum(cart.load) > 0 && typeof B?.liftPut === 'function') { try { B.liftPut(cart.load); cart.load = {}; } catch (err) { console.warn('[rails] liftPut', err); } }
    let got = {};
    if (typeof B?.liftTake === 'function') { try { got = B.liftTake(Math.max(0, capacityOf(cart) - sum(cart.load))) || {}; } catch (err) { console.warn('[rails] liftTake', err); got = {}; } }
    for (const k in got) if (got[k] > 0) cart.load[k] = (cart.load[k] || 0) + got[k];
    const n = sum(cart.load);
    rt.color.set(colorOf(cart.load));
    animateFill(rt, Math.min(1, n / Math.max(1, capacityOf(cart))), RAILS.cart.load);
    rt.phase = n > 0 ? 'load' : 'waitOre';
    rt.wait = n > 0 ? RAILS.cart.load : RETRY_ORE;
    sys.save();
  }
  function beginUnload(rt) {
    rt.phase = 'unload';
    rt.wait = RAILS.cart.unload;
    animateFill(rt, 0, RAILS.cart.unload);
  }
  function finishUnload(rt) {
    const { cart } = rt;
    const B = ctx.business;
    const load = cart.load;
    const total = sum(load);
    if (total > 0 && typeof B?.warehousePut === 'function') {
      let left = {};
      try { left = B.warehousePut({ ...load }) || {}; } catch (err) { console.warn('[rails] warehousePut', err); left = { ...load }; }
      const delivered = {};
      let n = 0;
      for (const k in load) { const d = Math.max(0, (load[k] || 0) - (left[k] || 0)); if (d > 0) { delivered[k] = d; n += d; } }
      cart.load = {};
      for (const k in left) if (left[k] > 0) cart.load[k] = left[k];
      if (n > 0) {
        cart.trips++; cart.delivered += n;
        events.emit('cart:trip', { cart, load: delivered });
      }
      rt.full = sum(cart.load) > 0;
      if (rt.full) animateFill(rt, Math.min(1, sum(cart.load) / Math.max(1, capacityOf(cart))), 0.4);
      sys.save();
    }
  }
  function animateFill(rt, to, dur) { rt.fillFrom = rt.fill; rt.fillTo = to; rt.fillT = 0; rt.fillDur = Math.max(0.05, dur); }
  function otherEnd(rt) { const r = rt.cart.route; return rt.legTo === r.to ? r.from : r.to; }

  /** Track changed: moving / broken carts re-path from where they are. */
  function repath(rt) {
    rt.repath = false;
    const { cart } = rt;
    if (rt.phase === 'parked') { if (routeOK(cart) && sys.connected(cart.route.from, cart.route.to)) restart(rt, true); return; }
    if (rt.phase !== 'go' && rt.phase !== 'broken') return;
    if (!routeOK(cart)) { restart(rt, false); return; }
    worldCell(rt.x, rt.z, CW);
    const goal = STATIONS[rt.legTo];
    const cells = inBounds(CW.c, CW.r) && grid.has(CW.c, CW.r) ? grid.findPath(CW.c, CW.r, goal.c, goal.r) : null;
    if (!cells) { rt.phase = 'broken'; return; }
    const ox = rt.x, oz = rt.z;
    rt.plan = sys.routeFor(cells, optsFor(cart));
    rt.s = 0; rt.i = 0; rt.joint = 0; rt.phase = 'go'; rt.strand = 0;
    poseOn(rt, rt.plan, 0);
    rt.ox += ox - rt.x; rt.oz += oz - rt.z; // visual offset eases out (no pop)
  }
  /** Is the rest of the current leg still on track? (shape changes along it never block the way through) */
  function planValid(rt) {
    const cells = rt.plan?.route?.cells;
    if (!cells) return false;
    worldCell(rt.x, rt.z, CW);
    let from = 0;
    for (let i = 0; i < cells.length; i++) if (cells[i].c === CW.c && cells[i].r === CW.r) { from = i; break; }
    for (let i = from; i < cells.length; i++) if (!grid.has(cells[i].c, cells[i].r)) return false;
    return true;
  }
  function trackChanged() {
    for (const rt of rts) {
      if (rt.phase === 'parked' || rt.phase === 'broken') rt.repath = true;
      else if (rt.phase === 'go' && !planValid(rt)) rt.repath = true;
    }
  }

  // ---------------------------------------------------------------------------------- simulation
  const pl = { x: 0, z: 0 };
  function step(rt, dt) {
    if (rt.repath) repath(rt);
    if (rt.fillT < rt.fillDur) { rt.fillT += dt; const k = Math.min(1, rt.fillT / rt.fillDur); rt.fill = rt.fillFrom + (rt.fillTo - rt.fillFrom) * (k * k * (3 - 2 * k)); }
    switch (rt.phase) {
      case 'parked': return;
      case 'load':
        rt.wait -= dt;
        if (rt.wait <= 0) startLeg(rt, otherEnd(rt));
        return;
      case 'waitOre':
        rt.wait -= dt;
        if (rt.wait <= 0) beginLoad(rt);
        return;
      case 'unload':
        rt.wait -= dt;
        if (rt.wait <= 0) { finishUnload(rt); rt.phase = 'stop'; rt.wait = 0.35; }
        return;
      case 'stop':
        rt.wait -= dt;
        if (rt.wait <= 0) startLeg(rt, otherEnd(rt));
        return;
      case 'broken': {
        worldCell(rt.x, rt.z, CW);
        const onTrack = inBounds(CW.c, CW.r) && grid.has(CW.c, CW.r);
        rt.strand = onTrack ? 0 : rt.strand + dt;
        if (rt.strand > STRANDED && routeOK(rt.cart) && sys.connected(rt.cart.route.from, rt.cart.route.to)) restart(rt, true);
        return;
      }
      case 'go': {
        // brake for the player standing on the track ahead
        let blocked = false;
        if (sys.inTown() && !sys.ride?.active && ctx.player?.position) {
          pl.x = ctx.player.position.x - rt.x; pl.z = ctx.player.position.z - rt.z;
          const ahead = pl.x * rt.tx + pl.z * rt.tz, lat = Math.abs(-pl.x * rt.tz + pl.z * rt.tx);
          blocked = ahead > 0.2 && ahead < 2.1 && lat < 0.9;
        }
        rt.hold += ((blocked ? 0 : 1) - rt.hold) * (1 - Math.exp(-dt * (blocked ? 6 : 2.5)));
        rt.bellT -= dt;
        if (blocked && rt.bellT <= 0) { rt.bellT = 4; sys.sound.bell(0.6, panAt(rt)); }
        const L = rt.plan.route.length;
        rt.s = Math.min(L, rt.s + rt.v * rt.hold * dt);
        poseOn(rt, rt.plan, rt.s);
        if (sys.inTown()) joints(rt);
        if (rt.s >= L - 1e-3) arrive(rt);
      }
    }
  }
  function joints(rt) {
    const j = rt.plan.route.joints;
    while (rt.joint < j.length && rt.s >= j[rt.joint]) {
      rt.joint++;
      if (near(rt, 18)) { sys.sound.clack(gainAt(rt) * 0.55, panAt(rt)); rt.clack2 = 0.84 / Math.max(0.6, rt.v); }
    }
  }

  // ---------------------------------------------------------------------------------- spatial sound helpers
  const camRight = new THREE.Vector3();
  function near(rt, d) { const c = ctx.camera.position; return (rt.x - c.x) ** 2 + (rt.z - c.z) ** 2 < d * d; }
  function gainAt(rt) { const c = ctx.camera.position; const d = Math.hypot(rt.x - c.x, rt.z - c.z); return 1 / (1 + d * 0.18); }
  function panAt(rt) {
    const c = ctx.camera.position;
    camRight.set(1, 0, 0).applyQuaternion(ctx.camera.quaternion);
    const dx = rt.x - c.x, dz = rt.z - c.z, l = Math.hypot(dx, dz) || 1;
    return ((dx * camRight.x + dz * camRight.z) / l) * 0.8;
  }

  // ---------------------------------------------------------------------------------- visuals
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  const sway = new Float32Array(MAX_CARTS);
  function pose(dt, force) {
    const n = rts.length;
    bodies.count = n; heaps.count = n;
    for (let i = 0; i < n; i++) {
      const rt = rts[i];
      // ease out any re-path snap
      const k = 1 - Math.exp(-dt * 5);
      rt.ox -= rt.ox * k; rt.oz -= rt.oz * k;
      const yaw = Math.atan2(rt.tx, rt.tz);
      if (rt.visYaw == null || force) rt.visYaw = yaw;
      else rt.visYaw += wrap(yaw - rt.visYaw) * (1 - Math.exp(-dt * 12));
      sway[i] += (Math.max(-0.06, Math.min(0.06, -rt.k * rt.v * rt.v * 0.004)) - sway[i]) * (1 - Math.exp(-dt * 5));
      e.set(0, rt.visYaw, sway[i]);
      q.setFromEuler(e);
      pos.set(rt.x + rt.ox, rt.phase === 'parked' ? 0 : RAIL_TOP, rt.z + rt.oz);
      bodies.setMatrixAt(i, m4.compose(pos, q, scl.set(1, 1, 1)));
      // heap: rises with the fill; hidden when empty
      const f = rt.fill;
      if (f > 0.01) {
        pos.y += M.heapBase + (1 - f) * -0.18;
        heaps.setMatrixAt(i, m4.compose(pos, q, scl.set(0.85 + 0.15 * f, Math.max(0.05, f), 0.85 + 0.15 * f)));
      } else heaps.setMatrixAt(i, m4.makeScale(0, 0, 0));
      heaps.setColorAt(i, rt.color);
      // sign
      const sg = signs[i];
      const want = rt.phase === 'broken' ? 'broken' : rt.phase === 'waitOre' ? 'wait' : rt.full && rt.phase !== 'load' ? 'full' : null;
      sg.visible = !!want;
      if (want) {
        if (sg.material !== signMats[want]) sg.material = signMats[want];
        sg.position.set(rt.x + rt.ox, 1.65 + Math.sin(performance.now() / 300 + i) * 0.06, rt.z + rt.oz);
      }
      if (rt.clack2 > 0) { rt.clack2 -= dt; if (rt.clack2 <= 0 && near(rt, 18)) sys.sound.clack(gainAt(rt) * 0.4, panAt(rt)); }
    }
    for (let i = n; i < MAX_CARTS; i++) signs[i].visible = false;
    bodies.instanceMatrix.needsUpdate = true;
    heaps.instanceMatrix.needsUpdate = true;
    if (heaps.instanceColor) heaps.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    const carts = railsCarts();
    let stale = rts.length !== carts.length;
    for (let i = 0; !stale && i < rts.length; i++) if (rts[i].cart !== carts[i]) stale = true;
    if (stale) load();
    for (const rt of rts) step(rt, dt);
    if (sys.root.visible) pose(dt, false);
  }

  // ---------------------------------------------------------------------------------- actions (Rail Shed)
  function maxCarts() { return Math.min(MAX_CARTS, RAILS.maxCarts(repLevel(state.business?.rep ?? 0))); }
  function nextCost() { return RAILS.cartCost[railsCarts().length] ?? null; }
  function buy() {
    const carts = railsCarts();
    if (carts.length >= maxCarts()) return { ok: false, reason: carts.length >= MAX_CARTS ? 'The shed is full' : 'More carts unlock with reputation (Company Office)' };
    const cost = nextCost();
    if (cost == null) return { ok: false, reason: 'The shed is full' };
    const pay = ctx.actions.spendGold(cost, 'carts');
    if (!pay.ok) return pay;
    const cart = { uid: state.nextUid++, name: CART_NAMES[carts.length % CART_NAMES.length], speedLv: 0, capLv: 0, route: { from: 'lift', to: 'depot' }, load: {}, trips: 0, delivered: 0 };
    state.rails.carts.push(cart);
    const rt = makeRt(cart);
    rts.push(rt); byUid.set(cart.uid, rt);
    restart(rt, true);
    sys.save();
    events.emit('cart:bought', { cart });
    return { ok: true, cart, cost };
  }
  function upgradeCost(cart, kind) { const u = RAILS.upgrades[kind]; const lv = kind === 'speed' ? cart.speedLv | 0 : cart.capLv | 0; return u.cost[lv] ?? null; }
  function upgrade(uid, kind) {
    const rt = byUid.get(uid);
    if (!rt || !RAILS.upgrades[kind]) return { ok: false, reason: 'No such cart' };
    const cost = upgradeCost(rt.cart, kind);
    if (cost == null) return { ok: false, reason: 'Already at max level' };
    const pay = ctx.actions.spendGold(cost, 'carts');
    if (!pay.ok) return pay;
    if (kind === 'speed') rt.cart.speedLv = (rt.cart.speedLv | 0) + 1; else rt.cart.capLv = (rt.cart.capLv | 0) + 1;
    reprofile(rt);
    sys.save();
    events.emit('cart:upgraded', { cart: rt.cart, kind });
    return { ok: true, cost };
  }
  /** New speed (upgrade / crew change): rebuild the speed profile of the current leg in place. */
  function reprofile(rt) {
    if (rt.plan && rt.phase === 'go') rt.repath = true; // re-path from here with the new speed profile
  }
  function setRoute(uid, route) {
    const rt = byUid.get(uid);
    if (!rt) return { ok: false, reason: 'No such cart' };
    if (route && (!STATIONS[route.from] || !STATIONS[route.to] || route.from === route.to)) return { ok: false, reason: 'Pick two different stops' };
    // whatever it carries goes back to the lift
    if (sum(rt.cart.load) > 0 && typeof ctx.business?.liftPut === 'function') { try { ctx.business.liftPut(rt.cart.load); } catch { /* keep */ } rt.cart.load = {}; rt.fill = rt.fillTo = 0; }
    rt.cart.route = route ? { from: route.from, to: route.to } : null;
    restart(rt, true);
    sys.save();
    events.emit('cart:routed', { cart: rt.cart, route: rt.cart.route });
    return { ok: true };
  }
  events.on('crew:assigned', () => { for (const rt of rts) reprofile(rt); });

  // ---------------------------------------------------------------------------------- info
  function statusOf(rt) {
    const { cart } = rt;
    const name = (id) => STATIONS[id]?.name || id;
    if (!cart.route) return { text: 'No route — pick two stops below', kind: 'idle' };
    if (rt.phase === 'parked') return { text: `Waiting in the shed — no track between ${name(cart.route.from)} and ${name(cart.route.to)} yet`, kind: 'warn' };
    if (rt.phase === 'broken') return { text: `Track broken on the way to ${name(rt.legTo)} — fix the line`, kind: 'bad' };
    if (rt.phase === 'waitOre') return { text: `Waiting for ore at ${name(rt.legTo)}`, kind: 'warn' };
    if (rt.phase === 'load') return { text: `Loading at ${name(rt.legTo)}`, kind: 'good' };
    if (rt.phase === 'unload') return { text: `Unloading at ${name(rt.legTo)}`, kind: 'good' };
    if (rt.phase === 'stop') return { text: `Stopped at ${name(rt.legTo)}`, kind: 'idle' };
    const n = sum(cart.load);
    const pct = rt.plan ? Math.round((rt.s / Math.max(0.01, rt.plan.route.length)) * 100) : 0;
    if (rt.hold < 0.3) return { text: 'Waiting for you to step off the track', kind: 'warn' };
    return { text: n > 0 ? `Hauling ${n} ore to ${name(rt.legTo)} · ${pct}%` : `Heading to ${name(rt.legTo)} · ${pct}%`, kind: 'go' };
  }
  function info(rt) {
    const { cart } = rt;
    return {
      uid: cart.uid, name: cart.name, speedLv: cart.speedLv | 0, capLv: cart.capLv | 0, route: cart.route ? { ...cart.route } : null,
      phase: rt.phase, status: statusOf(rt).text, load: { ...cart.load }, loadTotal: sum(cart.load),
      capacity: capacityOf(cart), speed: speedOf(cart), bonus: bonusOf(cart), hauler: hauler(cart),
      trips: cart.trips | 0, delivered: cart.delivered | 0, x: rt.x, z: rt.z, color: `#${rt.color.getHexString()}`,
      upgradeCost: { speed: upgradeCost(cart, 'speed'), capacity: upgradeCost(cart, 'capacity') },
    };
  }

  return {
    load, update, trackChanged, buy, upgrade, setRoute, maxCarts, nextCost, statusOf, capacityOf, speedOf, hauler, bonusOf,
    list: () => rts.map(info),
    rt: (uid) => byUid.get(uid) || null,
    syncVisuals: (force) => { if (sys.root.visible) pose(0, !!force); },
    loadModels: () => M.loadGLBs(),
    get count() { return rts.length; },
  };
}
