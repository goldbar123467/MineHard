// BEDROCK VAULT — Larry's Build Board: you start with nothing, and every station is commissioned here. OWNER: lead.
// (docs/COZY_TYCOON_REWORK.md §3.5, data.js STATIONS)
//
//   The board stands by the path from the spawn (Blender: build_board). E opens it: every station in order with its
//   cost and what it needs (stations first, then rock depth / reputation). Pay, and Larry's crew builds it — one at a
//   time, in real seconds, so it keeps going while you're away — on a construction site (Blender: construction_site,
//   scaffold up while they work) where the station will stand; tunnels are blocked by a rubble pile until cleared.
//   When it's done: bunting-and-fanfare, the station appears, its interactions open up.
//   Until then its interactions (and K / M / the station's own open()) say "build me first" and bring you here.
//
//   ctx.stations.isBuilt(id) · status(id) → 'built' | 'building' | 'ready' | 'locked' · canBuild(id) → { ok, reason, missing }
//   ctx.stations.build(id) · open(focusId?) · gate(interactId) → { prompt, act } | null · building() → { id, left, frac } | null
//   ctx.stations.debugFinish()  (tests: finish the current build now)
// Events: station:started { id }, station:built { id }.

import * as THREE from 'three';
import { STATIONS, STATION_BY_ID, GATED_BY, LAYOUT, TUNNELS, RARITIES, MACHINES, STATION_UPS, STATION_MAX_LEVEL, stationBuilt, stationLevel, syncBonuses, depthOf, repLevel, tunnelPos, padBuilt, padBuildable } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';
import { signTextures } from './tex.js';

const CSS = `
.bbd { display: flex; flex-direction: column; gap: 10px; }
.bbd-hold { display: flex; flex-direction: column; gap: 6px; margin: 2px 0 6px; }
.bbd-hold .it { display: grid; grid-template-columns: 26px 1fr; gap: 8px; align-items: start; padding: 8px 10px; border-radius: 10px;
  background: rgba(255,107,90,0.07); border: 1px solid rgba(255,140,110,0.32); font-size: 13px; color: #f1dccb; line-height: 1.4; }
.bbd-hold .it.tip { background: rgba(127,212,255,0.06); border-color: rgba(127,212,255,0.28); }
.bbd-hold .it.go { background: rgba(110,227,154,0.07); border-color: rgba(110,227,154,0.35); }
.bbd-hold .it .g { font-size: 18px; text-align: center; line-height: 1.1; }
.bbd-hold .it b { color: #fff3e0; }
.bbd-hold .it .fx { display: block; color: var(--bv-muted); font-size: 12px; }
.bbd-now { padding: 12px 14px; border-radius: 12px; border: 1px solid #ffc35a; background: rgba(255,181,46,0.1); }
.bbd-now h4 { margin: 0 0 4px; color: #ffd27a; font-size: 15px; }
.bbd-now .bar { height: 10px; border-radius: 6px; background: rgba(0,0,0,0.35); overflow: hidden; margin: 6px 0 4px; }
.bbd-now .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ffb347, #ffd25e); }
.bbd-now .tx { font-size: 12.5px; color: #e2d3bd; }
.bbd-row { display: flex; gap: 14px; align-items: center; padding: 10px 14px; border-radius: 12px;
  background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.08); }
.bbd-row > .bd { flex: 1 1 auto; min-width: 0; }
.bbd-row > .ac { flex: none; }
.bbd-row .ic { flex: none; width: 44px; height: 44px; border-radius: 10px; display: grid; place-items: center; font-size: 22px; background: rgba(0,0,0,0.3); }
.bbd-row .nm { font-weight: 800; font-size: 15px; }
.bbd-row .bl { font-size: 12.5px; color: var(--bv-muted); margin-top: 2px; }
.bbd-row .need { font-size: 12px; margin-top: 4px; color: #ffb4a8; }
.bbd-row .lv { font-size: 12px; margin-top: 4px; color: #d9c6a8; }
.bbd-row .lv span { padding: 0 2px; } .bbd-row .lv span.ok { color: #bff0c8; } .bbd-row .lv span.no { color: #ffb4a8; }
.bbd-row .cost { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 5px; }
.bbd-row .cost span { font-size: 12px; padding: 2px 8px; border-radius: 8px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.12); }
.bbd-row .cost span.ok { border-color: rgba(95,211,138,0.6); color: #bff0c8; }
.bbd-row .cost span.no { border-color: rgba(230,80,70,0.55); color: #ffc4bd; }
.bbd-row.built { opacity: .72; }
.bbd-row.built .ic { background: rgba(95,211,138,0.18); }
.bbd-row.ready { border-color: #ffc35a; background: rgba(255,181,46,0.08); }
.bbd-row.building { border-color: #7fd4ff; }
.bbd-row.locked { opacity: .55; }
.bbd-row.focus { box-shadow: 0 0 0 2px #ffd25e inset; }
.bbd-row .st { font-size: 12px; font-weight: 800; }
.bbd-row .bv-btn { font-size: 15px; padding: 8px 16px; }
.bbd-sec { font-size: 12px; letter-spacing: .1em; text-transform: uppercase; color: #e9d7b8; margin: 4px 0 -2px; }
#bv-buildchip { position: absolute; left: 16px; bottom: 232px; display: none; align-items: center; gap: 8px; padding: 5px 12px 5px 8px; font-size: 13px;
  font-family: var(--bv-font, system-ui, sans-serif); background: rgba(12,10,9,0.72); border-left: 2px solid #ffc35a; text-shadow: 0 1px 3px #000;
  color: var(--bv-text, #eee); pointer-events: none; }
#bv-buildchip.on { display: flex; } #bv-buildchip .m { color: #ffd27a; font-variant-numeric: tabular-nums; }
`;

const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60); return m ? `${m}:${String(s % 60).padStart(2, '0')}` : `${s}s`; };
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
// interactables whose station open() gets the "build me first" redirect (module → station)
const OPENERS = [['shop', 'shop'], ['forge', 'forge'], ['fuser', 'fuser'], ['workshop', 'workshop'], ['fleet', 'workshop']];

export function create(ctx) {
  const { state, events } = ctx;
  injectStyle('bv-buildboard', CSS);
  const S = () => state.stations || (state.stations = {});
  const isBuilt = (id) => stationBuilt(state, id);
  const now = () => Date.now();
  // tests / quick pace: build times shrink
  const timeScale = (() => { try { return new URLSearchParams(location.search).get('pace') === 'quick' ? 0.05 : 1; } catch { return 1; } })();

  // ------------------------------------------------------------------ rules
  function building() {
    const b = state.stationBuild;
    if (!b || !STATION_BY_ID[b.id]) return null;
    const total = Math.max(1, b.until - b.start);
    return { id: b.id, level: b.level || 1, left: Math.max(0, (b.until - now()) / 1000), frac: Math.min(1, Math.max(0, (now() - b.start) / total)) };
  }
  function depth() { return depthOf(state.rock.tier, state.rock.layer); }
  function rep() { try { return repLevel(state.business?.rep || 0); } catch { return 1; } }
  function costParts(def) {
    const c = def.cost || {}, out = [];
    if (c.shards) out.push({ k: 'shards', n: c.shards, have: Math.floor(state.shards), label: `${fmt(c.shards)} ore shards` });
    if (c.gold) out.push({ k: 'gold', n: c.gold, have: Math.floor(state.gold), label: `${fmt(c.gold)} gold` });
    if (c.gems) out.push({ k: 'gems', n: c.gems.n, have: ctx.actions.gemPoints?.(c.gems.rarity) || 0, label: `${c.gems.n} ${RARITIES[c.gems.rarity]?.name || c.gems.rarity} gem points` });
    return out;
  }
  /** Why it can't be built yet → [reason] (empty = it can). */
  function missing(def) {
    const out = [];
    for (const n of def.needs || []) if (!isBuilt(n)) out.push(`Build the ${STATION_BY_ID[n].name} first`);
    if (def.depth && depth() < def.depth) out.push(`Dig down to layer ${def.depth + 1}`);
    if (def.rep && rep() < def.rep) out.push(`Reputation level ${def.rep} (sell ore at the Ore Depot)`);
    return out;
  }
  function status(id) {
    if (state.stationBuild?.id === id) return isBuilt(id) ? 'upgrading' : 'building';
    if (isBuilt(id)) return 'built';
    return missing(STATION_BY_ID[id]).length ? 'locked' : 'ready';
  }
  function canBuild(id) {
    const def = STATION_BY_ID[id];
    if (!def) return { ok: false, reason: 'Unknown station' };
    if (isBuilt(id)) return { ok: false, reason: 'Already built' };
    const b = building();
    if (b) return { ok: false, reason: b.id === id ? 'Larry\'s crew is building it right now' : `Larry's crew is busy building the ${STATION_BY_ID[b.id].name} (${fmtTime(b.left)} left)`, busy: true };
    const miss = missing(def);
    if (miss.length) return { ok: false, reason: miss[0], missing: miss };
    const short = costParts(def).filter((p) => p.have < p.n);
    if (short.length) return { ok: false, reason: `Need ${short.map((p) => p.label).join(' and ')}`, short };
    return { ok: true };
  }
  function build(id) {
    const chk = canBuild(id);
    if (!chk.ok) return chk;
    const def = STATION_BY_ID[id];
    const c = def.cost || {};
    if (c.gems) {
      const pay = ctx.actions.gemPayment(c.gems);
      if (!pay) return { ok: false, reason: 'Not enough gems' };
      const r = ctx.actions.takeGems(pay);
      if (!r.ok) return r;
    }
    if (c.gold) { const r = ctx.actions.spendGold(c.gold, 'build'); if (!r.ok) return r; }
    if (c.shards) { state.shards = Math.max(0, state.shards - c.shards); events.emit('shards:changed', { shards: state.shards, delta: -c.shards }); }
    const t = now();
    state.stationBuild = { id, start: t, until: t + def.time * 1000 * timeScale };
    events.emit('station:started', { id });
    showSites();
    try { ctx.audio?.play?.('anvil'); } catch { /* optional */ }
    ctx.ui?.toast?.(`Larry's crew is building the ${def.name} — ${fmtTime(def.time * timeScale)}. Keep mining!`, 'good', 3200);
    ctx.save?.saveNow?.();
    return { ok: true, until: state.stationBuild.until };
  }
  // ------------------------------------------------------------------ station levels (2 and 3)
  /** The next level's cost/time for a built station → { to, cost, time, now, next } | null (none / maxed). */
  function nextUp(id) {
    const U = STATION_UPS[id];
    const lv = stationLevel(state, id);
    if (!U || !lv || lv >= STATION_MAX_LEVEL) return null;
    const u = U.ups[lv - 1];
    return { to: lv + 1, cost: u.cost, time: u.time, now: U.text(U.vals[lv - 1]), next: U.text(U.vals[lv]) };
  }
  function canUpgrade(id) {
    const up = nextUp(id);
    if (!up) return { ok: false, reason: isBuilt(id) ? 'Already at the top level' : 'Build it first' };
    const b = building();
    if (b) return { ok: false, reason: `Larry's crew is busy building the ${STATION_BY_ID[b.id].name} (${fmtTime(b.left)} left)`, busy: true };
    const short = costParts({ cost: up.cost }).filter((p) => p.have < p.n);
    if (short.length) return { ok: false, reason: `Need ${short.map((p) => p.label).join(' and ')}`, short };
    return { ok: true, up };
  }
  function upgrade(id) {
    const chk = canUpgrade(id);
    if (!chk.ok) return chk;
    const { up } = chk;
    if (up.cost.gold) { const r = ctx.actions.spendGold(up.cost.gold, 'build'); if (!r.ok) return r; }
    if (up.cost.shards) { state.shards = Math.max(0, state.shards - up.cost.shards); events.emit('shards:changed', { shards: state.shards, delta: -up.cost.shards }); }
    const t = now();
    state.stationBuild = { id, start: t, until: t + up.time * 1000 * timeScale, level: up.to };
    events.emit('station:started', { id, level: up.to });
    try { ctx.audio?.play?.('anvil'); } catch { /* optional */ }
    ctx.ui?.toast?.(`Larry's crew is improving the ${STATION_BY_ID[id].name} — ${fmtTime(up.time * timeScale)}.`, 'good', 3000);
    ctx.save?.saveNow?.();
    return { ok: true, until: state.stationBuild.until };
  }

  function finish(id) {
    const def = STATION_BY_ID[id];
    const lvTo = state.stationBuild?.id === id ? state.stationBuild.level || 1 : 1;
    if (state.stationBuild?.id === id) state.stationBuild = null;
    if (lvTo > 1 && isBuilt(id)) {
      S()[id].level = lvTo;
      syncBonuses(state);
      try { ctx.audio?.play?.('fanfare'); } catch { /* optional */ }
      const U = STATION_UPS[id];
      ctx.ui?.toast?.(`🔨 ${def.name} is now level ${lvTo} — ${U ? U.text(U.vals[lvTo - 1]) : ''}`, 'gold', 3600);
      events.emit('station:leveled', { id, level: lvTo });
      ctx.save?.saveNow?.();
      return;
    }
    S()[id] = { built: true, level: 1, at: now() };
    showSites();
    const site = sites.get(id);
    if (site) {
      const p = site.root.position;
      try { ctx.fx?.burst?.({ position: new THREE.Vector3(p.x, 1.2, p.z), normal: new THREE.Vector3(0, 1, 0), color: '#ffd25e', count: 40, speed: 4, size: 0.09, gravity: 5, life: 1.3 }); } catch { /* optional */ }
    }
    try { ctx.audio?.play?.('fanfare'); } catch { /* optional */ }
    ctx.ui?.toast?.(`🔨 The ${def.name} is built!`, 'gold', 3600);
    events.emit('station:built', { id });
    ctx.save?.saveNow?.();
  }

  // ------------------------------------------------------------------ "build me first"
  function gateStation(sid) {
    const def = STATION_BY_ID[sid];
    const b = building();
    const what = b?.id === sid ? `${def.name} — Larry's crew is building it (${fmtTime(b.left)} left)`
      : `${def.name} — build it at Larry's Build Board (${costParts(def).map((p) => p.label).join(' + ')})`;
    return { prompt: what, act: () => open(sid) };
  }
  function gate(interactId) {
    if (!interactId) return null;
    if (/^pad-\d+$/.test(interactId) && !isBuilt('workshop')) return gateStation('workshop');
    const sid = GATED_BY[interactId];
    if (!sid || isBuilt(sid)) return null;
    return gateStation(sid);
  }
  function redirect(sid) {
    const def = STATION_BY_ID[sid];
    ctx.ui?.toast?.(`Build the ${def.name} first — Larry's Build Board`, 'info', 2600);
    open(sid);
  }

  // ------------------------------------------------------------------ the board in the world
  const B = LAYOUT.buildBoard;
  const board = new THREE.Group(); board.name = 'build-board';
  board.position.set(B.x, 0, B.z); board.rotation.y = B.facing;
  const stand = new THREE.Group();
  {
    const wood = new THREE.MeshStandardMaterial({ color: '#7a5232', roughness: 0.85 });
    const cork = new THREE.MeshStandardMaterial({ color: '#a8794c', roughness: 0.95 });
    for (const x of [-0.92, 0.92]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.25, 0.12), wood); p.position.set(x, 1.12, 0); stand.add(p); }
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 0.06), cork); c.position.set(0, 1.42, 0); stand.add(c);
  }
  board.add(stand);
  const st = signTextures('BUILD BOARD', { sub: 'LARRY\'S CREW · STATIONS', color: '#ffc35a', glyph: '⚒' });
  const signW = 1.15, signH = signW / st.aspect;
  const header = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshStandardMaterial({ map: st.map, emissiveMap: st.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.8, roughness: 0.8, transparent: true }));
  header.position.set(0, 2.26, 0.06);
  board.add(header);
  board.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  header.castShadow = false;
  ctx.scene.add(board);
  ctx.assets?.swapIn?.('build_board', stand)?.catch?.(() => {});
  ctx.addCollider?.({ x: B.x, z: B.z, r: 0.75 });

  // ------------------------------------------------------------------ construction sites + tunnel rubble
  const sites = new Map();   // station id → { root, scaffold, sign, def }
  const siteFor = (def) => {
    const s = def.site || {};
    if (s.layout && LAYOUT[s.layout]) return { x: LAYOUT[s.layout].x, z: LAYOUT[s.layout].z, facing: LAYOUT[s.layout].facing ?? 0, scale: s.scale || 1 };
    if (s.tunnel) {
      const t = TUNNELS.find((x) => x.id === s.tunnel);
      if (!t) return null;
      const p = tunnelPos(t);
      const k = 0.86;   // a little in front of the mouth, inside the cave
      return { x: p.x * k, z: p.z * k, facing: Math.atan2(-p.x, -p.z), scale: 1, tunnel: true };
    }
    if (s.x != null) return { x: s.x, z: s.z, facing: s.facing ?? 0, scale: s.scale || 1 };
    return null;   // Undertown buildings: the building stands; only its door is closed
  };
  function siteSign(def, tunnel) {
    const tx = signTextures(def.name.toUpperCase(), { sub: tunnel ? 'RUBBLE · CLEAR AT THE BUILD BOARD' : 'BUILD SITE · LARRY\'S BUILD BOARD', color: '#ffc35a', glyph: def.glyph || '⚒' });
    const w = 0.86, h = w / tx.aspect;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx.map, emissiveMap: tx.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.8, transparent: true }));
    return m;
  }
  for (const def of STATIONS) {
    const at = siteFor(def);
    if (!at) continue;
    const root = new THREE.Group(); root.name = `site-${def.id}`;
    root.position.set(at.x, 0, at.z); root.rotation.y = at.facing; root.scale.setScalar(at.scale);
    const body = new THREE.Group();
    let scaffold = null;
    if (at.tunnel) {
      // a heap of fallen rock with a couple of boards across it
      const rock = new THREE.MeshStandardMaterial({ color: '#7d6d60', roughness: 0.95, flatShading: true });
      const wood = new THREE.MeshStandardMaterial({ color: '#8a6038', roughness: 0.85 });
      for (let i = 0; i < 11; i++) {
        const r = 0.28 + ((i * 37) % 10) / 22;
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rock);
        m.position.set(((i * 53) % 11 - 5) * 0.28, r * 0.6 + (i % 3) * 0.25, ((i * 29) % 7 - 3) * 0.18);
        m.rotation.set(i, i * 1.3, i * 0.7);
        body.add(m);
      }
      for (const [y, r] of [[0.9, 0.18], [1.35, -0.12]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.06), wood); p.position.set(0, y, 0.55); p.rotation.z = r; body.add(p); }
    } else {
      const wood = new THREE.MeshStandardMaterial({ color: '#8a6038', roughness: 0.85 });
      for (const [x, z] of [[-1.25, -1.25], [1.25, -1.25], [1.25, 1.25], [-1.25, 1.25]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), wood); p.position.set(x, 0.31, z); body.add(p); }
      scaffold = new THREE.Group(); scaffold.name = 'scaffold-standin';
      const steel = new THREE.MeshStandardMaterial({ color: '#8f9aa6', metalness: 0.6, roughness: 0.45 });
      for (const [x, z] of [[-0.95, -0.95], [0.95, -0.95], [0.95, 0.95], [-0.95, 0.95]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), steel); p.position.set(x, 1.1, z); scaffold.add(p); }
      body.add(scaffold);
    }
    root.add(body);
    const sign = siteSign(def, at.tunnel);
    sign.position.set(0, at.tunnel ? 1.9 : 1.12, at.tunnel ? 0.62 : 1.48);
    root.add(sign);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } });
    ctx.scene.add(root);
    const rec = { root, body, scaffold, sign, def, tunnel: !!at.tunnel };
    sites.set(def.id, rec);
    if (!at.tunnel) {
      ctx.assets?.swapIn?.('construction_site', body)?.then?.((ok) => {
        if (!ok) return;
        rec.scaffold = body.getObjectByName('scaffold') || null;
        body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        showSites();
      })?.catch?.(() => {});
    }
  }
  // station objects that appear once built (the Forge / Sell Counter holders live in the cave: stations.js)
  const STATION_OBJ = { shop: 'station-shop', forge: 'station-forge', workshop: 'machine-workshop', fuser: 'card-fuser' };
  function showSites() {
    const b = state.stationBuild?.id;
    for (const [id, rec] of sites) {
      const built = isBuilt(id);
      rec.root.visible = !built;
      if (rec.scaffold) rec.scaffold.visible = b === id;
    }
    for (const [id, name] of Object.entries(STATION_OBJ)) {
      const o = ctx.scene.getObjectByName(name);
      if (o) o.visible = isBuilt(id);
    }
  }

  // ------------------------------------------------------------------ bottlenecks
  /** What is slowing the vault down right now, worst first → [{ id, glyph, text, fix, kind: 'block'|'go'|'tip' }]. */
  function bottlenecks() {
    const out = [];
    const placed = (state.machines || []).filter((m) => MACHINES[m.type]);
    const biz = ctx.business;
    try {
      if (isBuilt('oreLift') && biz?.isLiftFull?.()) out.push({ id: 'lift-full', kind: 'block', glyph: '⛔', text: 'The Mine Lift is full — your machines\' ore is spilling on the floor.',
        fix: 'Haul it by hand in Undertown, send a cart to the Ore Depot, or raise the Ore Lift\'s level here.' });
    } catch { /* business not ready */ }
    if (placed.length && state.rock.phase !== 'intact') out.push({ id: 'rock-broken', kind: 'block', glyph: '💤', text: 'Your machines are idle — the rock is broken.',
      fix: 'Open the chest on the rock to raise the next layer.' });
    if ((state.machineStock || []).length) out.push({ id: 'stock', kind: 'go', glyph: '📦', text: `${state.machineStock.length} machine${state.machineStock.length > 1 ? 's are' : ' is'} waiting to be placed.`,
      fix: 'Walk to an empty glowing pad and press E.' });
    try {
      const dusty = ctx.mineAir?.machineSpeedMult?.() ?? 1;
      if (dusty < 0.95) out.push({ id: 'dust', kind: 'block', glyph: '🌫', text: `Dusty air is slowing your machines by ${Math.round((1 - dusty) * 100)}%.`,
        fix: 'Buy or level fans at the Sell Counter → Mine Services.' });
    } catch { /* optional */ }
    const pads = LAYOUT.pads.map((_, i) => i);
    const free = pads.filter((i) => padBuilt(i, state) && !placed.some((m) => m.pad === i));
    const site = pads.find((i) => !padBuilt(i, state) && padBuildable(i, state).ok);
    if (isBuilt('workshop') && placed.length && !free.length && site != null) out.push({ id: 'pads-full', kind: 'go', glyph: '⚑', text: 'Every machine pad is taken.',
      fix: `Build a new pad at the stakes round the rock (${fmt(LAYOUT.pads[site].cost)} gold — you can afford it).` });
    const ready = STATIONS.filter((d) => !d.optional && canBuild(d.id).ok);
    if (ready.length) out.push({ id: 'can-build', kind: 'go', glyph: '🔨', text: `You can build the ${ready[0].name} now.`, fix: 'Press Build below — Larry\'s crew does the rest.' });
    if (placed.length >= 3) {
      let linked = 0;
      try { linked = placed.filter((m) => (ctx.machines?.synergyOf?.(m)?.links || []).length).length; } catch { linked = 0; }
      if (!linked) out.push({ id: 'no-synergy', kind: 'tip', glyph: '🔗', text: 'None of your machines help each other yet.',
        fix: 'Machines on neighbouring pads pair up (Drill → Crusher, Crusher → Sifter…). The Workshop lists each machine\'s good neighbours.' });
    }
    return out;
  }

  // ------------------------------------------------------------------ the panel
  let focus = null;
  function open(focusId = null) {
    focus = focusId && STATION_BY_ID[focusId] ? focusId : null;
    ctx.ui.openPanel({
      id: 'buildboard', title: 'Larry\'s Build Board', accent: '#ffc35a', wide: true,
      subtitle: 'Every station starts here · Larry\'s crew builds one at a time — even while you\'re away',
      refreshOn: ['gold:changed', 'shards:changed', 'gems:changed', 'station:started', 'station:built', 'station:leveled', 'rock:layerStart', 'rock:break', 'machine:placed', 'rank:up', 'tier:complete'],
      render,
    });
    if (focus) requestAnimationFrame(() => document.querySelector(`[data-test="buildrow-${focus}"]`)?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }));
  }
  let liveBar = null;
  function render(body) {
    const wrap = el('div.bbd');
    try { const rc = ctx.rank?.renderCard?.(); if (rc) wrap.append(rc); } catch (err) { console.error('[buildBoard] rank card', err); }
    const b = building();
    if (b) {
      const def = STATION_BY_ID[b.id];
      const bar = el('i', { style: { width: `${(b.frac * 100).toFixed(1)}%` } });
      const tx = el('div.tx', `${fmtTime(b.left)} left — keep mining, Larry's crew is on it.`);
      liveBar = { bar, tx };
      wrap.append(el('div.bbd-now', { 'data-test': 'build-now' }, el('h4', b.level > 1 ? `🔨 Improving: ${def.name} → Lv ${b.level}` : `🔨 Building: ${def.name}`), el('div.bar', bar), tx));
    } else liveBar = null;
    const hold = bottlenecks();
    if (hold.length) {
      wrap.append(el('div.bbd-sec', 'What\'s holding you back'), el('div.bbd-hold', { 'data-test': 'build-holdups' },
        ...hold.slice(0, 4).map((h) => el(`div.it.${h.kind}`, { 'data-test': `holdup-${h.id}` }, el('span.g', h.glyph), el('div', el('b', h.text), el('span.fx', h.fix))))));
    }
    const main = STATIONS.filter((d) => !d.optional), side = STATIONS.filter((d) => d.optional);
    wrap.append(el('div.bbd-sec', 'Stations'), ...main.map(row));
    if (side.length) wrap.append(el('div.bbd-sec', 'Side stations'), ...side.map(row));
    wrap.append(el('div.bvw-note', { style: { fontSize: '12px', color: 'var(--bv-muted)' } }, 'Machine pads are built at their stakes around the rock (walk up, press E). Your first pad comes with the Machine Workshop.'));
    try {
      const nv = ctx.rank?.renderNewVein?.(() => ctx.ui.currentPanel?.()?.rerender?.());
      if (nv) wrap.append(el('div.bbd-sec', 'New Vein'), nv);
    } catch (err) { console.error('[buildBoard] new vein', err); }
    body.append(wrap);
  }
  function row(def) {
    const s = status(def.id);
    const chk = canBuild(def.id);
    const parts = costParts(def);
    let act, lvLine = null;
    const lv = stationLevel(state, def.id), up = nextUp(def.id);
    if (s === 'built' && up) {
      const c = canUpgrade(def.id);
      act = el('button.bv-btn', { 'data-test': `upgrade-${def.id}`, disabled: !c.ok, title: c.ok ? '' : c.reason,
        onclick: () => { const r = upgrade(def.id); if (!r.ok) ctx.ui.toast(r.reason, 'bad'); ctx.ui.currentPanel?.()?.rerender?.(); } }, `Level ${up.to}`);
      lvLine = el('div.lv', `Lv ${lv} → ${up.to}: ${up.next} · `,
        ...costParts({ cost: up.cost }).map((p) => el(`span.${p.have >= p.n ? 'ok' : 'no'}`, p.label, ' ')), `· ${fmtTime(up.time * timeScale)}`);
    } else if (s === 'built') {
      act = el('span.st', { style: { color: '#7fe39a' } }, STATION_UPS[def.id] ? `✓ Lv ${lv}` : '✓ Built');
      if (STATION_UPS[def.id]) lvLine = el('div.lv', `Top level · ${STATION_UPS[def.id].text(STATION_UPS[def.id].vals[lv - 1])}`);
    } else if (s === 'building' || s === 'upgrading') act = el('span.st', { style: { color: '#7fd4ff' } }, `🔨 ${fmtTime(building()?.left || 0)}`);
    else act = el('button.bv-btn.good', { 'data-test': `build-${def.id}`, disabled: !chk.ok, title: chk.ok ? '' : chk.reason, onclick: () => { const r = build(def.id); if (!r.ok) ctx.ui.toast(r.reason, 'bad'); ctx.ui.currentPanel?.()?.rerender?.(); } }, 'Build');
    const miss = s === 'locked' ? missing(def) : [];
    return el(`div.bbd-row.${s}${focus === def.id ? '.focus' : ''}`, { 'data-test': `buildrow-${def.id}` },
      el('div.ic', def.glyph || '⚒'),
      el('div.bd', el('div.nm', def.name, s === 'built' || s === 'upgrading' ? '' : ` · ${fmtTime(def.time * timeScale)} to build`), el('div.bl', def.blurb),
        s !== 'built' && s !== 'upgrading' ? el('div.cost', ...parts.map((p) => el(`span.${p.have >= p.n ? 'ok' : 'no'}`, p.label))) : lvLine,
        miss.length ? el('div.need', `🔒 ${miss.join(' · ')}`) : (s === 'ready' && !chk.ok && chk.busy ? el('div.need', chk.reason) : null)),
      el('div.ac', act));
  }

  // ------------------------------------------------------------------ HUD chip
  const chip = el('div', { id: 'bv-buildchip' });
  const attach = () => { const hud = document.getElementById('bv-status') || document.getElementById('bv-hud'); if (hud && chip.parentNode !== hud) hud.appendChild(chip); };   // cozy HUD: one status stack
  events.on('game:start', attach);
  setTimeout(attach, 0);
  let chipKey = '';

  // ------------------------------------------------------------------ lifecycle
  function start() {
    ctx.interact?.register?.({
      id: 'buildboard', position: new THREE.Vector3(B.x, 1.0, B.z), radius: 3.0, priority: 1,
      prompt: () => {
        const b = building();
        if (b) return `Larry's Build Board — building the ${STATION_BY_ID[b.id].name} (${fmtTime(b.left)})`;
        const ready = STATIONS.filter((d) => canBuild(d.id).ok);
        if (ready.length) return `Larry's Build Board — you can build the ${ready[0].name}!`;
        const hold = bottlenecks().find((h) => h.kind === 'block');
        return hold ? `Larry's Build Board — ⚠ ${hold.text}` : 'Larry\'s Build Board — what to build next';
      },
      onInteract: () => open(),
    });
    // the stations' own open() say "build me first" too (K / M / Larry's "Show me" / tests that open panels directly)
    for (const [mod, sid] of OPENERS) {
      const m = ctx[mod];
      if (!m?.open || m.open.__gated) continue;
      const orig = m.open.bind(m);
      m.open = (...a) => (isBuilt(sid) ? orig(...a) : redirect(sid));
      m.open.__gated = true;
    }
    showSites();
  }
  events.on('save:loaded', showSites);

  let acc = 0, hammer = 0;
  function update(dt) {
    acc += dt;
    const b = state.stationBuild;
    if (b && now() >= b.until) finish(b.id);
    if (acc < 0.25) return;
    acc = 0;
    const cur = building();
    const key = cur ? `${cur.id}|${Math.ceil(cur.left)}` : '';
    if (key !== chipKey) {
      chipKey = key;
      chip.classList.toggle('on', !!cur);
      if (cur) { chip.innerHTML = ''; chip.append(el('span', '🔨'), el('span', STATION_BY_ID[cur.id].name), el('span.m', fmtTime(cur.left))); }
    }
    if (liveBar && cur && liveBar.bar.isConnected) {
      liveBar.bar.style.width = `${(cur.frac * 100).toFixed(1)}%`;
      liveBar.tx.textContent = `${fmtTime(cur.left)} left — keep mining, Larry's crew is on it.`;
    }
    // the crew hammering away at the site (if you're in the mine to hear it)
    if (cur && (ctx.zones?.current ?? 'mine') === 'mine') {
      hammer -= 0.25;
      const site = sites.get(cur.id);
      if (hammer <= 0 && site) {
        hammer = 1.6 + Math.random() * 1.4;
        const p = site.root.position;
        try { ctx.audio?.play?.('clonk', { pos: new THREE.Vector3(p.x, 1.2, p.z) }); } catch { /* optional */ }
        try { ctx.fx?.burst?.({ position: new THREE.Vector3(p.x, 1.4 + Math.random() * 0.6, p.z), normal: new THREE.Vector3(0, 1, 0), color: '#ffcf7a', count: 8, speed: 2, size: 0.05, gravity: 6, life: 0.5 }); } catch { /* optional */ }
      }
    }
  }

  return {
    start, update, open, gate, status, canBuild, build, building, isBuilt, bottlenecks, canUpgrade, upgrade, nextUp, level: (id) => stationLevel(state, id), missing: (id) => missing(STATION_BY_ID[id] || {}),
    debugFinish() { const b = state.stationBuild; if (b) finish(b.id); },
    /** Tests / the quick pace: build stations instantly (no cost). */
    debugBuildAll(ids = STATIONS.map((d) => d.id)) { for (const id of ids) S()[id] = { built: true, level: 1, at: now() }; state.stationBuild = null; showSites(); for (const id of ids) events.emit('station:built', { id }); },
    object3D: board,
  };
}
