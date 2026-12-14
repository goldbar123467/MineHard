// BEDROCK VAULT — Minecart rails: track building, stations, riding, haul carts. OWNER: rails agent.
//
//   ctx.rails = {
//     toggleBuild()            B: track build mode (Undertown only)        building  (bool)
//     hasTrack(c, r)           path(fromStation, toStation) → [{c, r}] | null      connected(a, b) → bool
//     ride(toStation)          ride from the station you stand at (or the nearest connected one) → { ok, reason? }
//     openShed()               the Rail Shed panel (buy / upgrade / route carts)
//     carts()                  → [{ uid, name, speedLv, capLv, route, status, load, capacity, speed, bonus, hauler, trips, delivered }]
//     place(c, r) / remove(c, r) / stations / openRide(stationId) / riding    (tests, tutorial)
//   }
// Events: rails:build {on}, rails:placed {c, r}, rails:removed {c, r}, rails:ride {from, to}, rails:arrive {station},
//         cart:bought {cart}, cart:upgraded {cart, kind}, cart:routed {cart, route}, cart:trip {cart, load}.
// State (this module owns state.rails): tiles ['c,r'], carts [{ uid, name, speedLv, capLv, route: {from, to} | null,
//         load: {oreId: n}, trips, delivered }].
//
// Files: grid.js (tiles, shapes, BFS paths, sampled routes, speed profiles) · pieces.js (track geometry, GLB baking)
// · track.js (instanced track meshes) · cartModel.js · haul.js (carts sim + visuals) · ride.js (riding) ·
// build.js (build mode: ghost, drag painting, HUD) · panels.js (ride picker, Rail Shed) · map.js · sound.js.

import * as THREE from 'three';
import { RAILS, TOWN, ZONES } from '../core/data.js';
import { createGrid, stationCells, key, parseKey, inBounds, cellWorld, buildRoute, speedProfile, routeTime } from './grid.js';
import { createTrackRenderer } from './track.js';
import { createCartModels } from './cartModel.js';
import { bakeModel } from './pieces.js';
import { createRailSound } from './sound.js';
import { createBuildMode } from './build.js';
import { createRide } from './ride.js';
import { createHaul } from './haul.js';
import { createPanels } from './panels.js';

export function create(ctx) {
  const { scene, state, events } = ctx;
  const Q = ctx.quality?.tier || {};
  const grid = createGrid();
  const STATIONS = stationCells();
  const stationAtCell = new Map(Object.values(STATIONS).map((s) => [key(s.c, s.r), s]));

  const root = new THREE.Group();
  root.name = 'rails';
  root.visible = false; // only drawn in Undertown
  scene.add(root);

  const track = createTrackRenderer(ctx, grid, root);
  const sound = createRailSound(ctx);
  let dirty = true;

  // ------------------------------------------------------------------------------------------ state
  function railsState() {
    if (!state.rails || typeof state.rails !== 'object') state.rails = { tiles: [], carts: [] };
    if (!Array.isArray(state.rails.tiles)) state.rails.tiles = [];
    if (!Array.isArray(state.rails.carts)) state.rails.carts = [];
    return state.rails;
  }
  let tilesRef = null;
  function loadTiles() {
    const rs = railsState();
    grid.clear();
    const clean = [];
    for (const k of rs.tiles) {
      if (typeof k !== 'string') continue;
      const { c, r } = parseKey(k);
      if (!inBounds(c, r) || grid.has(c, r)) continue;
      grid.set(c, r, true);
      clean.push(key(c, r));
    }
    rs.tiles.length = 0; rs.tiles.push(...clean);
    tilesRef = rs.tiles;
    dirty = true;
    pathCache.clear();
  }
  const save = () => ctx.save?.save?.();

  // ------------------------------------------------------------------------------------------ rules
  /** Fallback when the Undertown world doesn't answer: building footprints from TOWN. */
  function footprintBlocked(c, r) {
    const Z = ZONES.undertown;
    const lx = -Z.hw + (c + 0.5) * TOWN.cell, lz = -Z.hd + (r + 0.5) * TOWN.cell;
    for (const b of Object.values(TOWN.buildings)) {
      const side = Math.abs(Math.sin(b.facing)) > 0.5;
      const ex = (side ? b.size.d : b.size.w) / 2, ez = (side ? b.size.w : b.size.d) / 2;
      if (Math.abs(lx - b.pos.x) < ex + 0.9 && Math.abs(lz - b.pos.z) < ez + 0.9) return true;
    }
    return false;
  }
  /** null when (c, r) can take track, else a short reason. */
  function blockedReason(c, r) {
    if (!inBounds(c, r)) return 'Outside the rail yard';
    if (stationAtCell.has(key(c, r))) return null; // platforms' track cells are always buildable
    const ut = ctx.undertown;
    if (typeof ut?.cellBlocked === 'function') {
      try { return ut.cellBlocked(c, r) ? 'Something is in the way' : null; } catch { return null; }
    }
    return footprintBlocked(c, r) ? 'A building is in the way' : null;
  }

  // ------------------------------------------------------------------------------------------ paths
  const pathCache = new Map(); // 'from>to' → { v, cells }
  function cellsBetween(from, to) {
    const a = STATIONS[from], b = STATIONS[to];
    if (!a || !b) return null;
    const k = `${from}>${to}`;
    const hit = pathCache.get(k);
    if (hit && hit.v === grid.version) return hit.cells;
    const cells = grid.findPath(a.c, a.r, b.c, b.r);
    pathCache.set(k, { v: grid.version, cells });
    return cells;
  }
  function path(from, to) { const p = cellsBetween(from, to); return p ? p.map((x) => ({ c: x.c, r: x.r })) : null; }
  function connected(a, b) { return !!cellsBetween(a, b); }
  /** Sampled route + speed profile between two stations (or from a cell), for rides and carts. */
  function routeFor(cells, opts) {
    if (!cells) return null;
    const route = buildRoute(cells, grid.mask);
    const prof = speedProfile(route, opts);
    return { route, prof, time: routeTime(route, prof) };
  }
  function rideTime(from, to) {
    const cells = cellsBetween(from, to);
    if (!cells) return null;
    return routeFor(cells, { vmax: RAILS.rideSpeed, accel: 2.6, decel: 3.2, curve: 4.4 }).time;
  }

  // ------------------------------------------------------------------------------------------ place / remove
  let lastClunk = 0;
  const W = { x: 0, z: 0 };
  const tmpV = new THREE.Vector3();
  function place(c, r, { delay = 0, free = false } = {}) {
    if (!inBounds(c, r)) return { ok: false, reason: 'Outside the rail yard' };
    if (grid.has(c, r)) return { ok: false, reason: 'Track already here' };
    if (ride.active) return { ok: false, reason: 'Not while riding' };
    const why = blockedReason(c, r);
    if (why) return { ok: false, reason: why };
    if (!free) {
      const pay = ctx.actions.spendGold(RAILS.tileCost, 'track');
      if (!pay.ok) return { ok: false, reason: pay.reason || `Need ${RAILS.tileCost} gold`, gold: true };
    }
    grid.set(c, r, true);
    railsState().tiles.push(key(c, r));
    dirty = true;
    track.drop(c, r, delay);
    save();
    events.emit('rails:placed', { c, r });
    return { ok: true };
  }
  function remove(c, r) {
    if (!grid.has(c, r)) return { ok: false, reason: 'No track here' };
    if (ride.active) return { ok: false, reason: 'Not while riding' };
    grid.set(c, r, false);
    const tiles = railsState().tiles;
    const i = tiles.indexOf(key(c, r));
    if (i !== -1) tiles.splice(i, 1);
    dirty = true;
    ctx.actions.addGold(RAILS.tileCost, 'track');
    cellWorld(c, r, W);
    if (root.visible) {
      ctx.fx?.dust?.(tmpV.set(W.x, 0.15, W.z), { color: '#8a7a68', count: 5, size: 0.55 });
      sound.tick(0.7);
    }
    save();
    events.emit('rails:removed', { c, r });
    return { ok: true };
  }
  /** A tile finished dropping in: puff + clunk. */
  function landed(c, r) {
    if (!root.visible) return;
    cellWorld(c, r, W);
    ctx.fx?.dust?.(tmpV.set(W.x, 0.08, W.z), { color: '#9a8a76', count: 4, size: 0.5 });
    const now = performance.now();
    if (now - lastClunk > 55) { lastClunk = now; ctx.audio?.play?.('clunk', { pos: tmpV.set(W.x, 0.2, W.z) }); }
    sound.tick(0.6);
  }

  // ------------------------------------------------------------------------------------------ shared system
  const sys = {
    ctx, grid, STATIONS, stationAtCell, root, track, sound, Q,
    blockedReason, place, remove, path, connected, cellsBetween, routeFor, rideTime,
    inTown: () => (ctx.zones?.current ?? 'mine') === 'undertown',
    stationWorld(id, out = new THREE.Vector3()) {
      const s = STATIONS[id];
      if (!s) return null;
      const w = ctx.undertown?.stationWorld?.(id);
      if (w && Number.isFinite(w.x)) return out.set(w.x, 0, w.z);
      return out.set(s.x, 0, s.z);
    },
    /** Nearest station to a world point (any), with its distance. */
    nearestStation(x, z, filter = null) {
      let best = null, bd = Infinity;
      for (const s of Object.values(STATIONS)) {
        if (filter && !filter(s)) continue;
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < bd) { bd = d; best = s; }
      }
      return best ? { station: best, dist: bd } : null;
    },
    save,
  };
  sys.models = createCartModels(ctx, { bakeModel });
  const build = createBuildMode(sys);
  const ride = createRide(sys);
  const haul = createHaul(sys);
  const panels = createPanels(sys);
  sys.build = build; sys.ride = ride; sys.haul = haul; sys.panels = panels;

  loadTiles();
  haul.load();

  // ------------------------------------------------------------------------------------------ events
  events.on('save:loaded', () => { loadTiles(); haul.load(); });
  events.on('zone:enter', ({ id }) => {
    root.visible = id === 'undertown';
    if (root.visible) haul.syncVisuals(true);
  });
  events.on('zone:leave', ({ id }) => {
    if (id !== 'undertown') return;
    if (build.on) build.toggle(false);
    if (ride.active) ride.abort();
  });

  // ------------------------------------------------------------------------------------------ lifecycle
  function start() {
    panels.registerInteractables();
    track.loadGLBs().then(() => { dirty = true; });
    haul.loadModels();
  }

  function update(dt, t) {
    if (railsState().tiles !== tilesRef) { loadTiles(); haul.load(); }
    if (dirty) { dirty = false; track.rebuild(); haul.trackChanged(); }
    if (root.visible) track.update(dt, landed);
    build.update(dt, t);
    ride.update(dt, t);
    haul.update(dt, t);
    panels.update(dt, t);
  }

  return {
    update, start,
    toggleBuild: () => build.toggle(),
    get building() { return build.on; },
    get riding() { return ride.active; },
    hasTrack: (c, r) => grid.has(c, r),
    path, connected,
    ride: (to, from) => ride.rideTo(to, from),
    openRide: (from) => panels.openRide(from),
    openShed: () => panels.openShed(),
    carts: () => haul.list(),
    place, remove,
    stations: STATIONS,
    rideTime,
    tileCount: () => grid.count,
    root,
    debug: { grid, build, ride, haul, panels, track, sys },
  };
}
