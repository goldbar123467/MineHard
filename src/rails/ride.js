// BEDROCK VAULT — rails: riding a minecart between stations. OWNER: rails agent.
//
// The player sits in a cart that follows the sampled route (straights + true quarter arcs) with a speed profile
// (gentle start, slower through curves, soft braking into the platform). Free mouse look; the view turns with the
// cart through a low-pass (no whiplash in tight curves) and sways a little. Clickety-clack on every rail joint,
// creaks in curves, a rolling rumble, a bell on departure + arrival. E or Esc hops off (beside the track).
// Runs after the player module each frame, so it can override the camera pose set by controls.js.

import * as THREE from 'three';
import { RAILS, TOWN, ZONES } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';
import { seek, worldCell, inBounds } from './grid.js';
import { RAIL_TOP } from './pieces.js';

const CSS = `
#bv-ride-hud { position: absolute; left: 50%; bottom: 26px; transform: translate(-50%, 12px); opacity: 0; transition: opacity .25s, transform .25s;
  min-width: 300px; padding: 9px 18px 11px; background: rgba(20,16,13,0.82); border: 1px solid rgba(255,179,71,0.3); border-radius: 8px;
  box-shadow: 0 6px 22px rgba(0,0,0,0.45); text-align: center; pointer-events: none; }
#bv-ride-hud.on { opacity: 1; transform: translate(-50%, 0); }
#bv-ride-hud .t { font-size: 12px; letter-spacing: .2em; text-transform: uppercase; color: var(--bv-muted); }
#bv-ride-hud .d { font-size: 20px; font-weight: 800; letter-spacing: .06em; color: var(--bv-amber); margin: 2px 0 7px; }
#bv-ride-hud .bar { position: relative; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.1); overflow: hidden; }
#bv-ride-hud .bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transform-origin: 0 50%; background: linear-gradient(90deg, #a8631d, #ffb347); }
#bv-ride-hud .k { margin-top: 7px; font-size: 12px; color: var(--bv-muted); }
#bv-ride-hud .kc { display: inline-block; min-width: 14px; padding: 0 5px; margin: 0 3px; border: 1px solid rgba(255,255,255,0.32); border-bottom-width: 2px; border-radius: 3px; color: var(--bv-text); }
`;

const OPTS = { vmax: RAILS.rideSpeed, accel: 2.6, decel: 3.2, curve: 4.4 };
const SEAT_EYE = 1.2;
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);

export function createRide(sys) {
  const { ctx, STATIONS } = sys;
  injectStyle('rails-ride', CSS);
  const R = {
    active: false, from: null, to: null, plan: null, s: 0, i: 0, v: 0, joint: 0, clack2: -1,
    hs: 0, lastHs: 0, roll: 0, bump: 0, stopT: 0, phase: 'ride', curveOn: false,
  };
  // the cart (shared geometry with the haul carts)
  let cart = null;
  function ensureCart() {
    if (cart) return cart;
    const M = sys.models;
    cart = new THREE.Mesh(M.cartGeo, M.cartMat);
    cart.name = 'rails-ride-cart';
    cart.rotation.order = 'YXZ';
    cart.castShadow = !!sys.Q.shadows;
    cart.visible = false;
    sys.root.add(cart);
    M.onSwap((m) => { cart.geometry = m.cartGeo; });
    return cart;
  }
  // a cart that is no longer ridden: rolls to a stop, then puffs away
  const ghost = { on: false, plan: null, s: 0, i: 0, v: 0, t: 0 };

  // ---------------------------------------------------------------------------------- HUD
  const dest = el('div.d', '');
  const fill = el('i');
  const hud = el('div', { id: 'bv-ride-hud' }, el('div.t', 'Next stop'), dest, el('div.bar', fill),
    el('div.k', 'Look around with the mouse · ', el('span.kc', 'E'), 'hop off'));
  ctx.ui.layer('rails', 3).appendChild(hud);

  // ---------------------------------------------------------------------------------- input while riding
  window.addEventListener('keydown', (e) => {
    if (!R.active) return;
    if (e.code === 'KeyE' || e.code === 'Escape') {
      if (e.code === 'KeyE' && (ctx.ui.isPanelOpen?.() || !ctx.ui.inputActive())) return;
      e.stopImmediatePropagation();
      if (!e.repeat && R.phase === 'ride') hopOff(false);
      return;
    }
    if (MOVE_KEYS.has(e.code)) e.stopImmediatePropagation(); // seated: WASD / jump do nothing
  }, true);
  document.addEventListener('pointerlockchange', () => {
    if (!R.active || document.pointerLockElement || ctx.ui.debug?.forceInput) return;
    setTimeout(() => { if (R.active && !ctx.ui.isPanelOpen?.() && !document.pointerLockElement) hopOff(false); }, 0);
  });

  // ---------------------------------------------------------------------------------- helpers
  const P = { x: 0, z: 0, tx: 0, tz: 1 };
  function poseAt(plan, s, hint) {
    const r = plan.route;
    const i = seek(r, s, hint);
    const span = r.s[i + 1] - r.s[i];
    const f = span > 1e-6 ? Math.min(1, Math.max(0, (s - r.s[i]) / span)) : 0;
    P.x = r.x[i] + (r.x[i + 1] - r.x[i]) * f;
    P.z = r.z[i] + (r.z[i + 1] - r.z[i]) * f;
    let tx = r.tx[i] + (r.tx[i + 1] - r.tx[i]) * f, tz = r.tz[i] + (r.tz[i + 1] - r.tz[i]) * f;
    const l = Math.hypot(tx, tz) || 1;
    P.tx = tx / l; P.tz = tz / l;
    P.k = r.k[i];
    P.v = plan.prof[i] + (plan.prof[i + 1] - plan.prof[i]) * f;
    return i;
  }

  /** The station the player is standing at (platform within reach), or null. */
  function stationHere() {
    const p = ctx.player?.position;
    if (!p) return null;
    const n = sys.nearestStation(p.x, p.z);
    return n && n.dist < 4.6 ? n.station.id : null;
  }

  // ---------------------------------------------------------------------------------- start / stop
  function rideTo(to, from) {
    if (R.active) return { ok: false, reason: 'Already riding' };
    if (!sys.inTown()) return { ok: false, reason: 'Rides run in Undertown' };
    if (!STATIONS[to]) return { ok: false, reason: 'Unknown station' };
    from = from || stationHere();
    if (!from) {
      // nearest station that has a line to `to`
      const p = ctx.player.position;
      const n = sys.nearestStation(p.x, p.z, (s) => s.id !== to && sys.connected(s.id, to));
      from = n?.station.id;
    }
    if (!from) return { ok: false, reason: `No track to ${STATIONS[to].name} yet` };
    if (from === to) return { ok: false, reason: `You are already at ${STATIONS[to].name}` };
    const cells = sys.cellsBetween(from, to);
    if (!cells) return { ok: false, reason: `No track between ${STATIONS[from].name} and ${STATIONS[to].name} yet` };
    const plan = sys.routeFor(cells, OPTS);
    if (!plan || plan.route.n < 2) return { ok: false, reason: 'That stop is right here' };
    if (sys.build?.on) sys.build.toggle(false);
    ensureCart();
    ghost.on = false;
    Object.assign(R, { active: true, from, to, plan, s: 0, i: 0, v: 0, joint: 0, clack2: -1, roll: 0, bump: 0, phase: 'ride', curveOn: false });
    poseAt(plan, 0, 0);
    R.hs = R.lastHs = Math.atan2(P.tx, P.tz);
    ctx.player.setLook(Math.atan2(-P.tx, -P.tz), -0.12);
    cart.visible = true;
    placeCart(cart, P, 0);
    dest.textContent = STATIONS[to].name;
    fill.style.transform = 'scaleX(0)';
    hud.classList.add('on');
    ctx.fx?.dust?.(tmpV.set(P.x, 0.2, P.z), { color: '#9a8a76', count: 5, size: 0.6 });
    sys.sound.bell(0.9);
    ctx.events.emit('rails:ride', { from, to });
    return { ok: true, time: plan.time };
  }

  const tmpV = new THREE.Vector3();
  function placeCart(obj, p, roll) {
    obj.position.set(p.x, RAIL_TOP, p.z);
    obj.rotation.set(0, Math.atan2(p.tx, p.tz), roll, 'YXZ');
  }

  /** Get out beside the track: on the platform side at stations, else whichever side is free. */
  function hopOff(arrived) {
    const plan = R.plan;
    poseAt(plan, R.s, R.i);
    const nx = -P.tz, nz = P.tx; // right of travel
    let side = 1;
    const st = arrived ? STATIONS[R.to] : null;
    const b = st && TOWN.buildings[st.id];
    const Z = ZONES.undertown;
    if (b) {
      const bx = Z.center.x + b.pos.x, bz = Z.center.z + b.pos.z;
      side = (bx - P.x) * nx + (bz - P.z) * nz >= 0 ? 1 : -1;
    } else {
      const free = (sgn) => {
        const x = P.x + nx * 1.6 * sgn, z = P.z + nz * 1.6 * sgn;
        const c = worldCell(x, z);
        return inBounds(c.c, c.r) && !sys.grid.has(c.c, c.r) && !sys.blockedReason(c.c, c.r);
      };
      side = free(1) ? 1 : free(-1) ? -1 : 1;
    }
    const x = P.x + nx * 1.55 * side, z = P.z + nz * 1.55 * side;
    ctx.player.setPosition(x, z);
    if (b) {
      const door = ctx.undertown?.building?.(st.id)?.front;
      const dx = (door?.x ?? Z.center.x + b.pos.x) - x, dz = (door?.z ?? Z.center.z + b.pos.z) - z;
      ctx.player.setLook(Math.atan2(-dx, -dz), -0.05);
    } else ctx.player.setLook(Math.atan2(-P.tx, -P.tz), -0.05);
    R.active = false;
    hud.classList.remove('on');
    sys.sound.rumble(0);
    // the empty cart rolls on (if it was moving), then puffs away
    Object.assign(ghost, { on: true, plan, s: R.s, i: R.i, v: arrived ? 0 : Math.max(R.v, 0.5), t: arrived ? 1.4 : 2.2 });
    if (arrived) {
      sys.sound.bell(0.8);
      ctx.events.emit('rails:arrive', { station: R.to, from: R.from });
      ctx.ui.toast(`${STATIONS[R.to].name}`, 'good', 1800);
    }
  }
  /** Zone change mid-ride: drop everything quietly. */
  function abort() {
    if (!R.active) return;
    R.active = false;
    hud.classList.remove('on');
    sys.sound.rumble(0);
    ghost.on = false;
    if (cart) cart.visible = false;
  }

  // ---------------------------------------------------------------------------------- per frame
  function update(dt) {
    if (ghost.on) {
      ghost.t -= dt;
      if (ghost.v > 0) {
        ghost.v = Math.max(0, ghost.v - 3.5 * dt);
        ghost.s = Math.min(ghost.plan.route.length, ghost.s + ghost.v * dt);
        ghost.i = poseAt(ghost.plan, ghost.s, ghost.i);
        if (cart) placeCart(cart, P, 0);
      }
      if (ghost.t <= 0) {
        ghost.on = false;
        if (cart) {
          cart.visible = false;
          if (sys.inTown()) ctx.fx?.dust?.(tmpV.set(cart.position.x, 0.45, cart.position.z), { color: '#b8a890', count: 8, size: 0.8 });
        }
      }
    }
    if (!R.active) return;
    const plan = R.plan, route = plan.route, L = route.length;
    const cam = ctx.camera;
    if (R.phase === 'ride') {
      R.i = poseAt(plan, R.s, R.i);
      R.v = P.v;
      R.s = Math.min(L, R.s + R.v * dt);
      if (R.s >= L - 1e-3) { R.phase = 'stop'; R.stopT = 0.5; }
      // joints: front wheels, then the rear ones a bogie later
      while (R.joint < route.joints.length && R.s >= route.joints[R.joint]) {
        R.joint++;
        sys.sound.clack(0.55 + 0.45 * Math.min(1, R.v / OPTS.vmax));
        R.clack2 = 0.84 / Math.max(0.6, R.v);
        R.bump = 1;
      }
      if (R.clack2 > 0) { R.clack2 -= dt; if (R.clack2 <= 0) { sys.sound.clack(0.4 + 0.3 * Math.min(1, R.v / OPTS.vmax)); R.bump = Math.max(R.bump, 0.6); } }
      const inCurve = P.k !== 0;
      if (inCurve && !R.curveOn && Math.random() < 0.75) sys.sound.creak(0.8);
      R.curveOn = inCurve;
      sys.sound.rumble(Math.min(1, R.v / OPTS.vmax));
      fill.style.transform = `scaleX(${(R.s / Math.max(0.01, L)).toFixed(3)})`;
    } else {
      R.i = poseAt(plan, R.s, R.i);
      R.v = 0;
      sys.sound.rumble(0);
      R.stopT -= dt;
      if (R.stopT <= 0) { hopOff(true); return; }
    }
    // ---- pose: cart on the rails, view turns with it (smoothed), sway in curves, bump on joints
    const heading = Math.atan2(P.tx, P.tz);
    R.hs += wrap(heading - R.hs) * (1 - Math.exp(-dt * 6));
    const dYaw = wrap(R.hs - R.lastHs);
    R.lastHs = R.hs;
    const rollTarget = Math.max(-0.075, Math.min(0.075, -(P.k || 0) * R.v * R.v * 0.004));
    R.roll += (rollTarget - R.roll) * (1 - Math.exp(-dt * 5));
    R.bump = Math.max(0, R.bump - dt * 9);
    placeCart(cart, P, R.roll * 0.6);
    const p = ctx.player;
    p.setPosition(P.x, P.z);
    p.setLook(p.getYaw() + dYaw, p.getPitch());
    cam.position.set(P.x - P.tx * 0.12, RAIL_TOP + SEAT_EYE + R.bump * 0.018 + Math.sin(R.s * 2.1) * 0.006 * Math.min(1, R.v / 4), P.z - P.tz * 0.12);
    cam.rotation.set(p.getPitch(), p.getYaw(), R.roll, 'YXZ');
  }

  return {
    rideTo, abort, update, stationHere,
    get active() { return R.active; },
    get state() { return R; },
    hopOff: () => { if (R.active && R.phase === 'ride') hopOff(false); },
  };
}
