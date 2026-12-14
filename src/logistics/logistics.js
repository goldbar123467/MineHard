// BEDROCK VAULT — Gem logistics: gems found in veins, cart docks + loading animations, Gem Vault shelves.
// OWNER: logistics agent.
//
//   ctx.logistics = {
//     openVault()                 the Gem Vault panel (inventory, collection, lifetime finds, recent shipments)
//     ship(from, to, gems)        cosmetic cart trip → { ok, animated }. gems = [{ id, n, polished }] or { id: n }.
//                                 When you stand in `from` and its dock is parked, the gems ride its cart off; the
//                                 destination ('vault' | 'undertown' | 'market') then plays its arrival. Emits
//                                 gems:shipped { from, to, gems }. Never touches state.gems (already granted).
//     store()                     lifetime numbers (kept in state.stats.logistics — see below)
//     stations / vault / flights / sparkles / batchStats   (debug, tests)
//   }
//
// What plays where (only the current zone's objects are drawn; every station keeps simulating elsewhere):
//   Mine       gem:found → the raw gem pops out of the vein, hangs, lobs into the hopper of the gem-cart dock (83°,
//              right of the spawn) and drops through the spout into the cart. A full cart (10) or one that waited ~9 s
//              rolls into its tunnel → shipped to the Gem Vault (and comes back empty). E at the dock: send it now.
//   Works      polish:collected → the polished gem lobs from its bay into the Works' dock (right wall) → Gem Market.
//   Market     carts from the Works roll in (front right) and each gem hops into the glass case, which shows your
//              polished gems best-first; gems:sold → sold gems fly from the case to the buyer + DOM coins to the HUD.
//   Undertown  the Gem Vault building: jars (raw) / velvet trays (polished) / legendary pedestals mirror state.gems;
//              mine carts arrive through the vault's portal (queued while you are away, played when you come in).
//              E at the vault door (ctx.undertown.building('vault').front, else data.TOWN) opens the panel.
//   Anywhere   "Found a raw Amethyst!" toasts (rarity coloured, repeats coalesce).
// Interactables: 'gem-vault' (undertown), 'gem-dock-mine' (mine), 'gem-dock-factory' (factory).
// Events in: gem:found, polish:collected, gems:changed, gems:sold, zone:enter, save:loaded. Out: gems:shipped.
// State: state.stats.logistics = { total, byMachine, found: {id: n}, rarity: {r: n}, best, carts, shipments: [...20] }
//   (under stats because the save loader only keeps the top-level keys of freshState()).
// Performance: no lights; one GemLayer (2 instanced draw calls) per zone; one sparkle Points for everything; the static
// props of each zone are merged by material once the GLB swaps have landed (batchStatic).

import * as THREE from 'three';
import { GEMS, ZONES } from '../core/data.js';
import { floorY, wallRadiusAt } from '../world/terrain.js';
import { batchStatic } from '../world/batch.js';
import { GemLayer, Sparkles } from './gemmesh.js';
import { Flights } from './docks.js';
import { makePortal } from './props.js';
import { createVault } from './vault.js';
import { createLoadingStation, createGemCase } from './stations.js';
import { createGemToasts, coinBurst, renderVaultPanel, PLACE } from './ui.js';

const RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
const ZONE_IDS = ['mine', 'factory', 'market', 'undertown'];
const MINE_ANGLE = 83;                      // degrees from +z: between the crates (73°) and the timber support (92°)

export function create(ctx) {
  const { scene, state, events } = ctx;
  const Q = ctx.quality?.tier || {};
  const lowTier = !!Q.lambert;

  // ---------------------------------------------------------------------------------------------- per-zone roots
  const roots = {};
  for (const id of ZONE_IDS) {
    const root = new THREE.Group(); root.name = `logistics-${id}`;
    const statik = new THREE.Group(); statik.name = `logistics-${id}-static`;
    const live = new THREE.Group(); live.name = `logistics-${id}-live`;
    root.add(statik, live);
    root.visible = id === 'mine';
    scene.add(root);
    roots[id] = { root, statik, live };
  }
  const sparkles = new Sparkles(scene, Math.round(THREE.MathUtils.clamp(260 * (Q.particles ?? 1), 96, 360)), ctx);
  const flights = new Flights(sparkles, 48);

  let mine = null, factory = null, market = null, vault = null, toasts = null;
  const layers = {};
  let pendingVault = [];                    // mine carts that arrived while you were away from Undertown
  let vaultPanel = null;
  const batchStats = {};
  const current = () => ctx.zones?.current ?? 'mine';

  // ---------------------------------------------------------------------------------------------- lifetime store
  function store() {
    const st = state.stats || (state.stats = {});
    let s = st.logistics;
    if (!s || typeof s !== 'object') s = st.logistics = {};
    s.total ||= 0; s.byMachine ||= 0; s.carts ||= 0;
    if (!s.found || typeof s.found !== 'object') s.found = {};
    if (!s.rarity || typeof s.rarity !== 'object') s.rarity = {};
    if (!Array.isArray(s.shipments)) s.shipments = [];
    if (s.best !== null && !GEMS[s.best]) s.best = null;
    return s;
  }

  /** [{ id, n, polished }] | { id: n } → merged, valid [{ id, n, polished }]. */
  function normalize(gems) {
    const out = new Map();
    const add = (id, n, polished) => {
      n = Math.floor(Number(n) || 0);
      if (!GEMS[id] || n <= 0) return;
      const k = `${id}|${polished ? 1 : 0}`;
      const e = out.get(k);
      if (e) e.n += n; else out.set(k, { id, n, polished: !!polished });
    };
    if (Array.isArray(gems)) for (const g of gems) { if (typeof g === 'string') add(g, 1, false); else if (g) add(g.id, g.n ?? 1, g.polished); }
    else if (gems && typeof gems === 'object') for (const [id, n] of Object.entries(gems)) add(id, n, false);
    return [...out.values()];
  }
  const merge = (a, b) => normalize([...a, ...b]);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // ---------------------------------------------------------------------------------------------- shipping
  /** A cart is out of sight at `from`: record it, tell everyone, and play the arrival at `to`. */
  function deliver(from, to, gems) {
    const list = normalize(gems);
    if (!list.length) return null;
    const S = store();
    S.carts++;
    const total = list.reduce((a, g) => a + g.n, 0);
    const rec = { no: S.carts, from, to, total, gems: list.map((g) => ({ ...g })), t: Math.round(state.stats?.playTime || 0) };
    try { const clock = ctx.business?.clock?.(), day = ctx.business?.day?.(); if (clock && day) { rec.clock = clock; rec.day = day; } } catch { /* no clock */ }
    S.shipments.unshift(rec);
    if (S.shipments.length > 20) S.shipments.length = 20;
    ctx.save?.save?.();
    events.emit('gems:shipped', { from, to, gems: list });
    if (current() === from) toasts?.shipped(`Gem cart #${rec.no} is off to ${PLACE[to] || to} with ${plural(total, 'gem')}`, list);
    arrival(to, list);
    return rec;
  }
  function arrival(to, list) {
    if (to === 'vault' || to === 'undertown') {
      if (!vault) return;
      if (current() === 'undertown') vault.arrive(list);
      else pendingVault = merge(pendingVault, list);
    } else if (to === 'market') market?.arrive(list);
  }

  /** Public: a cosmetic cart trip (the gems are already where they belong in state). */
  function ship(from, to, gems) {
    const list = normalize(gems);
    if (!list.length) return { ok: false, reason: 'No gems to ship' };
    const st = { mine, factory }[from];
    if (st && current() === from && st.canSend) {
      st.load(list);
      if (st.sendNow((man) => deliver(from, to, man))) return { ok: true, animated: true };
    }
    deliver(from, to, list);
    return { ok: true, animated: false };
  }

  // ---------------------------------------------------------------------------------------------- the vault panel
  function openVault() {
    if (!ctx.ui?.openPanel) return null;
    vaultPanel = ctx.ui.openPanel({
      id: 'vault', title: 'Gem Vault', accent: '#c79bff', wide: true,
      subtitle: 'Every gem you own, on display — and every cart that brought them here',
      onClose: () => { vaultPanel = null; },
      render: (body) => renderVaultPanel(body, { ctx, store: store() }),
    });
    return vaultPanel;
  }
  let rerenderSoon = false;
  function refreshPanel() {
    if (!vaultPanel || rerenderSoon) return;
    rerenderSoon = true;
    requestAnimationFrame(() => { rerenderSoon = false; if (vaultPanel && ctx.ui?.isPanelOpen?.('vault')) vaultPanel.rerender(); });
  }

  // ---------------------------------------------------------------------------------------------- building
  const tmp = new THREE.Vector3(), tmpS = new THREE.Vector3();

  function buildMine() {
    const A = THREE.MathUtils.degToRad(MINE_ANGLE);
    const dir = new THREE.Vector3(Math.sin(A), 0, Math.cos(A));
    let wall = 16.3;
    try { wall = Math.min(wallRadiusAt(0.4, A), wallRadiusAt(1.4, A), wallRadiusAt(2.4, A)); } catch { /* default */ }
    const rp = THREE.MathUtils.clamp(wall - 0.4, 14.9, 15.9);
    const r0 = Math.min(12.3, rp - 2.9);
    const at = (r) => new THREE.Vector3(dir.x * r, 0, dir.z * r);
    const { statik, live } = roots.mine;
    const portal = makePortal();
    portal.position.copy(at(rp)); portal.position.y = floorY(portal.position.x, portal.position.z) - 0.04;
    portal.rotation.y = A + Math.PI; // the opening faces the cave centre
    statik.add(portal);
    const origin = at(r0); origin.y = floorY(origin.x, origin.z);
    layers.mine = new GemLayer(live, { raw: 48, cut: 0, lambert: lowTier, name: 'mine' });
    mine = createLoadingStation(ctx, {
      id: 'mine', zone: 'mine', staticRoot: statik, liveRoot: live, layer: layers.mine, flights, sparkles, idleTime: 9,
      dock: {
        origin, yaw: A, path: [at(rp - 0.6), at(rp), at(rp + 0.8)], heightAt: floorY, trackEnd: at(rp), hideAt: 0.995,
        awayTime: 4.5, sign: { title: 'GEM CART', sub: 'raw gems → the Gem Vault', color: '#8ff5dc' },
      },
      onShip: (man) => deliver('mine', 'vault', man),
    });
    mine.where = origin.clone();
  }

  function roomPoint(zone, x, z) { const c = ZONES[zone].center; return new THREE.Vector3(c.x + x, 0, c.z + z); }

  function buildFactory() {
    const Z = ZONES.factory, { statik, live } = roots.factory;
    const zr = -2.3, xp = Z.hw + 0.2;   // right wall, between bay 3 and the workbench
    const portal = makePortal();
    portal.position.copy(roomPoint('factory', xp, zr)); portal.rotation.y = -Math.PI / 2;
    statik.add(portal);
    layers.factory = new GemLayer(live, { raw: 0, cut: 40, lambert: lowTier, name: 'factory' });
    factory = createLoadingStation(ctx, {
      id: 'factory', zone: 'factory', staticRoot: statik, liveRoot: live, layer: layers.factory, flights, sparkles, idleTime: 10,
      dock: {
        origin: roomPoint('factory', 6.4, zr), yaw: Math.PI / 2,
        path: [roomPoint('factory', xp - 0.6, zr), roomPoint('factory', xp, zr), roomPoint('factory', xp + 0.8, zr)],
        trackEnd: roomPoint('factory', xp, zr), hideAt: 0.995, awayTime: 4.5,
        sign: { title: 'GEM CART', sub: 'polished gems → the Gem Market', color: '#5ee0ff' },
      },
      onShip: (man) => deliver('factory', 'market', man),
    });
    factory.where = roomPoint('factory', 6.4, zr);
  }

  function buildMarket() {
    const Z = ZONES.market, { statik, live } = roots.market;
    const xd = 5.6, zp = Z.hd + 0.2;    // front-right, right of the exit tunnel
    const portal = makePortal();
    portal.position.copy(roomPoint('market', xd, zp)); portal.rotation.y = Math.PI;
    statik.add(portal);
    layers.market = new GemLayer(live, { raw: 0, cut: 40, lambert: lowTier, name: 'market' });
    market = createGemCase(ctx, {
      zone: 'market', staticRoot: statik, liveRoot: live, layer: layers.market, flights, sparkles,
      origin: roomPoint('market', 2.9, 4.0), yaw: 0,
      dock: {
        origin: roomPoint('market', xd, 4.3), yaw: 0,
        path: [roomPoint('market', xd, zp - 0.6), roomPoint('market', xd, zp), roomPoint('market', xd, zp + 0.8)],
        trackEnd: roomPoint('market', xd, zp), hideAt: 0.995,
        sign: { title: 'FROM THE WORKS', sub: 'polished gems arrive here', color: '#ff9cf5' },
      },
    });
  }

  function buildVault() {
    const { statik, live } = roots.undertown;
    vault = createVault(ctx, { scene, sparkles, flights, lowTier, staticRoot: statik, liveRoot: live });
  }

  // ---------------------------------------------------------------------------------------------- gem:found
  function sourcePoint(e) {
    const p = e?.point;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)) {
      tmp.set(p.x, p.y, p.z);
      // nudge it out of the rock surface so the gem pops out of the vein rather than inside it
      tmpS.set(p.x, 0, p.z);
      if (tmpS.lengthSq() > 1e-4) tmp.addScaledVector(tmpS.normalize(), 0.22);
      return tmp;
    }
    // no hit point (a break bonus): a spot on the rock facing the player
    const r = ctx.rock?.getRadius?.() ?? 4.5;
    const pp = ctx.player?.position;
    const a = pp ? Math.atan2(pp.x, pp.z) + (Math.random() - 0.5) * 0.9 : Math.random() * Math.PI * 2;
    return tmp.set(Math.sin(a) * (r + 0.2), 1.1 + Math.random() * 1.4, Math.cos(a) * (r + 0.2));
  }

  function onFound(e) {
    const id = e?.id;
    if (!GEMS[id]) return;
    const rarity = e.rarity || GEMS[id].rarity;
    const S = store();
    S.total++;
    if (e.by === 'machine') S.byMachine++;
    S.found[id] = (S.found[id] || 0) + 1;
    S.rarity[rarity] = (S.rarity[rarity] || 0) + 1;
    const b = S.best && GEMS[S.best];
    if (!b || RANK[GEMS[id].rarity] > RANK[b.rarity] || (RANK[GEMS[id].rarity] === RANK[b.rarity] && GEMS[id].raw > b.raw)) S.best = id;
    try { toasts?.found(e); } catch (err) { console.warn('[logistics] toast', err); }
    if (!mine) return;
    const big = (RANK[rarity] ?? 0) >= 2;
    const from = current() === 'mine' ? sourcePoint(e) : null;
    mine.receive(id, false, from, { pop: true, big });
    if (from && big) ctx.fx?.flashLight?.(from.clone(), GEMS[id].color, rarity === 'legendary' ? 18 : 11, 0.45);
    refreshPanel();
  }

  function onCollected(e) {
    if (!factory || !GEMS[e?.gem]) return;
    let from = null;
    if (current() === 'factory') {
      const a = ctx.rooms?.anchor?.('factory', `bay${e.bay}`);
      if (a) from = a.add(tmp.set(0, 1.2, 0.42));
    }
    factory.receive(e.gem, true, from, { pop: !!from });
  }

  function onSold(e) {
    if (!market) return;
    if (current() !== 'market') { market.markDirty(); return; }
    let to = null;
    try { to = ctx.rooms?.anchor?.('market', e?.npc) || null; } catch { to = null; }
    if (to) to.y = 1.25;
    market.sold(e?.list, to);
    // DOM coins from the buyer to the gold counter
    const gold = Math.max(0, Math.round(e?.gold || 0));
    if (gold > 0) {
      let x = innerWidth / 2, y = innerHeight * 0.55;
      if (to && ctx.camera) {
        tmpS.copy(to).project(ctx.camera);
        if (tmpS.z < 1 && Math.abs(tmpS.x) < 1.05 && Math.abs(tmpS.y) < 1.05) { x = (tmpS.x + 1) / 2 * innerWidth; y = (1 - tmpS.y) / 2 * innerHeight; }
      }
      try { coinBurst(x, y, Math.min(14, 4 + Math.floor(Math.log2(gold + 1))), gold); } catch { /* DOM animations unavailable */ }
    }
  }

  function showZone(id) {
    for (const z of ZONE_IDS) roots[z].root.visible = z === id;
  }

  function onZoneEnter(e) {
    const id = e?.id ?? current();
    showZone(id);
    // leaving a zone: everything still in the air there lands now (its instances are freed / handed over)
    const from = e?.from;
    try {
      if (from === 'mine') mine?.settle();
      if (from === 'factory') factory?.settle();
      if (from === 'market') market?.settle();
      if (from === 'undertown') vault?.settle();
    } catch (err) { console.warn('[logistics] settle', err); }
    if (id === 'undertown' && vault) {
      vault.markDirty();
      if (pendingVault.length) { vault.arrive(pendingVault); pendingVault = []; }
    }
    if (id === 'market') market?.markDirty();
  }

  // ---------------------------------------------------------------------------------------------- start
  function start() {
    store();
    try { toasts = createGemToasts(ctx); } catch (err) { console.error('[logistics] toasts failed', err); }
    const build = [['mine', buildMine], ['factory', buildFactory], ['market', buildMarket], ['vault', buildVault]];
    for (const [name, fn] of build) {
      try { fn(); } catch (err) { console.error(`[logistics] ${name} failed to build`, err); }
    }

    // E interactables (only the current zone's are active)
    if (vault) {
      const p = vault.interactPos;
      ctx.interact?.register?.({
        id: 'gem-vault', zone: 'undertown', position: new THREE.Vector3(p.x, 0.5, p.z), radius: 3.2,
        prompt: () => {
          let n = 0;
          for (const k of ['raw', 'polished']) for (const v of Object.values(state.gems?.[k] || {})) n += v || 0;
          return `Gem Vault — ${plural(n, 'gem')} on the shelves`;
        },
        onInteract: () => openVault(),
      });
    }
    const dockPrompt = (st, what, where) => () => {
      const n = st.loaded + st.hopper;
      if (!st.dock.parked) return `Gem cart — rolling to ${where}`;
      if (n) return `Send the gem cart to ${where} now — ${plural(n, what)} loaded`;
      return `Gem cart dock — ${what}s ride to ${where} · see your collection`;
    };
    const dockUse = (st) => () => { if (st.dock.parked && st.loaded + st.hopper > 0) st.sendNow(); else openVault(); };
    if (mine) {
      ctx.interact?.register?.({
        id: 'gem-dock-mine', zone: 'mine', position: new THREE.Vector3(mine.where.x, 0.5, mine.where.z), radius: 2.6,
        prompt: dockPrompt(mine, 'raw gem', 'the Gem Vault'), onInteract: dockUse(mine),
      });
    }
    if (factory) {
      ctx.interact?.register?.({
        id: 'gem-dock-factory', zone: 'factory', position: new THREE.Vector3(factory.where.x, 0.5, factory.where.z), radius: 2.6,
        prompt: dockPrompt(factory, 'polished gem', 'the Gem Market'), onInteract: dockUse(factory),
      });
    }

    showZone(current());

    // merge each zone's static props once every GLB swap (cart_dock, gem_shelf) has landed
    const excludes = vault?.contents ? [vault.contents] : [];
    Promise.resolve(ctx.assets?.settled?.()).then(() => {
      for (const id of ZONE_IDS) {
        const z = roots[id];
        const vis = z.root.visible;
        z.root.visible = true;
        try { batchStats[id] = batchStatic([...z.statik.children], z.statik, { exclude: excludes, bakeColors: lowTier }); } catch (err) { console.warn(`[logistics] batching ${id} skipped`, err); }
        z.root.visible = vis;
      }
      if (ctx.params?.has?.('bvprof')) console.log('[logistics] static batch', batchStats);
    }).catch(() => {});
  }

  // ---------------------------------------------------------------------------------------------- events
  events.on('gem:found', (e) => { try { onFound(e); } catch (err) { console.error('[logistics] gem:found', err); } });
  events.on('polish:collected', (e) => { try { onCollected(e); } catch (err) { console.error('[logistics] polish:collected', err); } });
  events.on('gems:sold', (e) => { try { onSold(e); } catch (err) { console.error('[logistics] gems:sold', err); } });
  events.on('gems:changed', () => { vault?.markDirty(); market?.markDirty(); refreshPanel(); });
  events.on('gems:shipped', () => refreshPanel());
  events.on('zone:enter', (e) => onZoneEnter(e));
  events.on('save:loaded', () => { store(); vault?.markDirty(); market?.markDirty(); });

  // ---------------------------------------------------------------------------------------------- update
  const failed = new Set();
  function guard(name, fn) {
    try { fn(); } catch (err) { if (!failed.has(name)) { failed.add(name); console.error(`[logistics] ${name} update`, err); } }
  }
  function update(dt, t) {
    const zone = current();
    flights.update(dt);
    if (mine) guard('mine', () => mine.update(dt, t, zone === 'mine'));
    if (factory) guard('factory', () => factory.update(dt, t, zone === 'factory'));
    if (market) guard('market', () => market.update(dt, t, zone === 'market'));
    if (vault) guard('vault', () => vault.update(dt, t, zone === 'undertown'));
    for (const k in layers) layers[k].flush();
    sparkles.update(dt);
  }

  return {
    start, update, openVault, ship, store,
    get stations() { return { mine, factory, market }; },
    get vault() { return vault; },
    flights, sparkles, batchStats,
  };
}
