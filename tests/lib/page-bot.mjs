// BEDROCK VAULT — in-page autopilot used by tests/playtest.mjs. OWNER: agent 6.
//
// installBot(opts) is passed to page.evaluate(), so it MUST be self-contained (Playwright serializes the
// function source; no imports or closures from Node). It installs window.__pt with:
//   mine({ maxSeconds, untilHpFrac, accuracy, efficiency })  swing like a player (game-time cadence via debug.step)
//   interactWith(kind, padIndex)       walk to a station, face it, press E (debug.interact)
//   step(s), walkTo(x, z), viewpoint(name), snapshot(), check(spec), act(name, args), drain(), health()
// Everything is driven through window.__bv (debug API) + ctx.* read access; mutations go through debug.* or
// ctx.actions (fallbacks only — the Node side clicks real UI buttons first).

export function installBot(opts = {}) {
  const bv = window.__bv;
  if (!bv || !bv.debug) throw new Error('window.__bv.debug missing — main.js debug API not installed');
  const { ctx, state, debug, data, THREE } = bv;
  const P = data.PLAYER;
  const LAYOUT = data.LAYOUT;
  if (window.__pt && window.__pt.dispose) window.__pt.dispose();

  // ------------------------------------------------------------------ deterministic bot rng
  let seed = ((opts.seed || 1) * 2654435761) >>> 0 || 1;
  const rng = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const now = () => state.stats.playTime;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ------------------------------------------------------------------ event recorder
  const log = [];
  let logRead = 0;
  const layers = [];
  let cur = null;
  const counters = { swings: 0, impacts: 0, playerHits: 0, weakHits: 0, crits: 0, echoes: 0, veins: 0, strikes: 0, misses: 0, flips: 0 };
  const bot = { weakAimed: 0, frontAimed: 0, walkDist: 0, walkTime: 0, waits: 0, scans: 0, scanMs: 0, scanFound: 0, apiSpots: null, swingRetries: 0, weakEligible: 0, weakIntended: 0, weakNoneKnown: 0, weakTooFar: 0, weakWalk: 0, weakLost: 0 };
  const seenFirst = new Set();

  function newLayer(fromLoad) {
    cur = {
      key: `${state.rock.tier}-${state.rock.layer}`, tier: state.rock.tier, layer: state.rock.layer,
      maxHp: state.rock.maxHp, startHp: state.rock.hp, phaseAtStart: state.rock.phase, startT: now(), fromLoad: !!fromLoad,
      firstHitT: null, breakT: null, dmg: { player: 0, echo: 0, vein: 0, machine: 0, other: 0 },
      swings: 0, weakHits: 0, crits: 0, strikes: 0,
    };
    layers.push(cur);
  }
  newLayer(true);

  function summarize(name, p) {
    if (!p || typeof p !== 'object') return {};
    const o = {};
    for (const [k, v] of Object.entries(p)) {
      if (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') o[k] = v;
    }
    if (name === 'chest:open') {
      o.gold = p.chest?.gold;
      o.cards = (p.cards || p.chest?.cards || []).map((c) => `${c.id}:${c.level}${c.uid != null ? '#' + c.uid : ''}`);
    }
    if (name === 'rock:break') o.chestCards = (p.chest?.cards || []).map((c) => c.id);
    if (name === 'machine:placed' || name === 'machine:upgraded') {
      const m = p.machine || {};
      Object.assign(o, { uid: m.uid, type: m.type, level: m.level, pad: m.pad });
    }
    if (name === 'card:flip') o.card = p.card?.id;
    return o;
  }

  const offs = [];
  const on = (name, fn) => { try { const off = ctx.events.on(name, fn); if (typeof off === 'function') offs.push(off); } catch { /* ignore */ } };
  const LOGGED = ['game:start', 'rock:break', 'rock:layerStart', 'rock:vein', 'chest:open', 'chest:closed', 'card:flip',
    'card:equipped', 'card:unequipped', 'card:upgraded', 'card:sold', 'machine:bought', 'machine:placed', 'machine:upgraded',
    'station:started', 'station:built', 'tier:complete', 'ui:panelOpen', 'ui:panelClose', 'save:loaded', 'save:reset'];
  for (const name of LOGGED) on(name, (p) => log.push({ ev: name, t: now(), wall: Date.now(), p: summarize(name, p) }));
  const logFirst = (name, p) => { if (seenFirst.has(name)) return; seenFirst.add(name); log.push({ ev: name, t: now(), wall: Date.now(), p }); };

  on('rock:layerStart', (p) => { newLayer(p && p.fromLoad); spotCache = null; });
  on('player:swing', () => { counters.swings++; if (cur) cur.swings++; logFirst('player:swing', {}); });
  on('player:impact', (p) => { counters.impacts++; if (p && p.echo) counters.echoes++; });
  on('rock:miss', () => { counters.misses++; });
  on('card:flip', () => { counters.flips++; });
  on('machine:strike', () => { counters.strikes++; if (cur) cur.strikes++; logFirst('machine:strike', {}); });
  on('cards:changed', () => { spotCache = null; });
  on('rock:hit', (p) => {
    if (!p || !cur) return;
    const src = p.source || 'player';
    const amt = Number(p.amount) || 0;
    cur.dmg[src in cur.dmg ? src : 'other'] += amt;
    if (cur.firstHitT == null) cur.firstHitT = now();
    if (src === 'player') { counters.playerHits++; logFirst('rock:hit', { amount: amt }); }
    if (p.weak && src === 'player') { counters.weakHits++; cur.weakHits++; spotCache = null; weakStreak = 0; }
    if (p.crit) { counters.crits++; cur.crits++; }
    if (p.veinShatter || src === 'vein') counters.veins++;
  });
  on('rock:break', () => { if (cur) cur.breakT = now(); });

  // ------------------------------------------------------------------ Larry's Build Board runs on game time here
  // Builds take real seconds (Date.now timestamps), but this harness fast-forwards game time. So the running build's
  // timestamps become getters on the game clock: 60 s of build = 60 game-seconds. They serialize like plain numbers, so
  // saves keep a normal timestamp and, like in the real game, the crew keeps working during a reload.
  function clockBuild() {
    const b = state.stationBuild;
    if (!b) return;
    const left = Math.max(0, (b.until - Date.now()) / 1000), total = (b.until - b.start) / 1000, due = now() + left;
    Object.defineProperty(b, 'until', { enumerable: true, configurable: true, get: () => Date.now() + (due - now()) * 1000 });
    Object.defineProperty(b, 'start', { enumerable: true, configurable: true, get: () => Date.now() + (due - total - now()) * 1000 });
  }
  on('station:started', clockBuild);
  clockBuild();

  // ------------------------------------------------------------------ geometry helpers
  const pos = () => ctx.player.position;
  const eyeAt = (x, z) => V(x, P.eyeHeight, z);
  function layerInfo() { try { return data.layerDef(state.rock.tier, state.rock.layer); } catch { return { radius: 5, height: 7 }; } }
  function rockR() {
    const r = ctx.rock && ctx.rock.getRadius ? ctx.rock.getRadius() : NaN;
    return Number.isFinite(r) && r > 0 ? r : layerInfo().radius + 0.1;
  }
  function canDamage() {
    try { return ctx.combat.canDamage(); } catch { return state.rock.phase === 'intact'; }
  }
  /** Walking distance between two floor points, going around the intact rock if the straight line crosses it. */
  function pathLen(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const direct = Math.hypot(dx, dz);
    if (state.rock.phase !== 'intact' || direct < 1e-6) return direct;
    const t = Math.max(0, Math.min(1, -(ax * dx + az * dz) / (direct * direct)));
    const cx = ax + dx * t, cz = az + dz * t;
    const block = rockR() + P.radius;
    if (Math.hypot(cx, cz) >= block - 0.05) return direct;
    const ra = Math.max(block, Math.hypot(ax, az)), rb = Math.max(block, Math.hypot(bx, bz));
    let da = Math.abs(Math.atan2(az, ax) - Math.atan2(bz, bx));
    if (da > Math.PI) da = 2 * Math.PI - da;
    return Math.max(direct, da * block + Math.abs(ra - block) + Math.abs(rb - block));
  }
  function walkTo(x, z) {
    const p = pos();
    const d = pathLen(p.x, p.z, x, z);
    debug.teleport(x, z);
    const t = d / (P.walkSpeed || 4.6);
    debug.step(Math.max(1 / 60, t));
    bot.walkDist += d; bot.walkTime += t;
    return d;
  }
  function raycastRock(eye, target, maxDist = P.reach) {
    if (!ctx.rock || typeof ctx.rock.raycast !== 'function') return { unknown: true };
    const dir = target.clone().sub(eye).normalize();
    try { return ctx.rock.raycast(eye, dir, maxDist); } catch { return { unknown: true }; }
  }
  function surfaceAt(ang, y) {
    const probe = V(Math.cos(ang) * 12, y, Math.sin(ang) * 12);
    if (ctx.rock && ctx.rock.surfacePointToward) {
      try {
        const s = ctx.rock.surfacePointToward(probe);
        const p = s && (s.point || s);
        if (p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && Math.hypot(p.x, p.z) > 0.2) return V(p.x, p.y, p.z);
      } catch { /* ignore */ }
    }
    const h = raycastRock(probe, V(0, y, 0), 30);
    if (h && h.point) return h.point.clone();
    const r = rockR() - 0.5;
    return V(Math.cos(ang) * r, y, Math.sin(ang) * r);
  }
  /** A floor point from which `T` (a rock-surface point) is within reach and visible. */
  function standFor(T) {
    const rr = Math.hypot(T.x, T.z) || 1e-3;
    const dx = T.x / rr, dz = T.z / rr;
    const minR = rockR() + P.radius + 0.06;
    for (const extra of [0.9, 0.6, 0.35, 1.3, 1.8, 2.3]) {
      const R = Math.min(LAYOUT.walkRadius - 0.1, Math.max(minR, rr + extra));
      const x = dx * R, z = dz * R;
      const eye = eyeAt(x, z);
      if (eye.distanceTo(T) > P.reach - 0.05) continue;
      const h = raycastRock(eye, T);
      if (h && h.unknown) return { x, z };
      if (h && h.point && h.point.distanceTo(T) < 0.6) return { x, z };
    }
    return null;
  }

  // ------------------------------------------------------------------ weak spots
  let spotCache = null;
  let lastScanAt = -99;
  let weakStreak = 0; // weak-aimed swings since the last weak hit
  function normPos(w) {
    if (!w) return null;
    if (w.isVector3) return w.clone();
    if (w.isObject3D) return w.getWorldPosition(V(0, 0, 0));
    for (const k of ['object3D', 'mesh']) if (w[k] && w[k].isObject3D) return w[k].getWorldPosition(V(0, 0, 0));
    for (const k of ['position', 'point', 'pos', 'worldPosition', 'center']) {
      const p = w[k];
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)) return V(p.x, p.y, p.z);
    }
    if (Number.isFinite(w.x) && Number.isFinite(w.y) && Number.isFinite(w.z)) return V(w.x, w.y, w.z);
    return null;
  }
  /** Weak spots from the rock API if it exists (null = API missing). */
  function apiWeakSpots() {
    const fn = ctx.rock && ctx.rock.getWeakSpots;
    if (typeof fn !== 'function') { bot.apiSpots = false; return null; }
    let raw;
    try { raw = fn.call(ctx.rock); } catch { bot.apiSpots = 'threw'; return null; }
    bot.apiSpots = true;
    if (!raw) return [];
    const arr = Array.isArray(raw) ? raw : typeof raw[Symbol.iterator] === 'function' ? [...raw] : Object.values(raw);
    return arr.filter((w) => w && w.active !== false && w.visible !== false && w.enabled !== false && w.hit !== true)
      .map(normPos).filter(Boolean);
  }
  /** No API: find glowing spots the way a player would — by looking around (raycasts report weakSpot). */
  function scanWeakSpots() {
    if (!ctx.rock || typeof ctx.rock.raycast !== 'function') return [];
    const t0 = performance.now();
    const found = [];
    const h = Math.min(layerInfo().height || 6, 4.8);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      for (let y = 0.6; y <= h; y += 0.35) {
        const o = V(Math.cos(a) * 12, y, Math.sin(a) * 12);
        let hit = null;
        try { hit = ctx.rock.raycast(o, V(-Math.cos(a), 0, -Math.sin(a)), 30); } catch { hit = null; }
        if (hit && hit.weakSpot != null && !found.some((f) => f.idx === hit.weakSpot)) found.push({ idx: hit.weakSpot, pos: hit.point.clone() });
      }
    }
    bot.scans++; bot.scanMs += performance.now() - t0; bot.scanFound += found.length;
    return found.map((f) => f.pos);
  }
  function knownWeakSpots() {
    const api = apiWeakSpots();
    if (api) return api;
    if (spotCache && spotCache.length) return spotCache;
    if (spotCache && counters.swings - lastScanAt < 3) return spotCache; // last scan found nothing — look again shortly
    if (bot.scans > 20 && bot.scanMs / bot.scans > 120) return []; // scanning too slow on this rock mesh — give up
    lastScanAt = counters.swings;
    spotCache = scanWeakSpots();
    return spotCache;
  }

  function pickWeakTarget(mods) {
    const spots = knownWeakSpots();
    if (!spots || !spots.length) { bot.weakNoneKnown++; return null; }
    const p = pos();
    const swingDmg = P.baseDamage * (mods.damageMult || 1);
    // vein shatter (combat.js): a weak hit finishes the current vein once it is cracked to ≤ VEIN_SHATTER_THRESHOLD
    let vein = 0;
    if (mods.veinShatter) {
      const veinHp = state.rock.maxHp / (data.VEINS_PER_LAYER || 4);
      let rest = null;
      try { rest = ctx.combat.veinRemaining ? ctx.combat.veinRemaining() : null; } catch { rest = null; }
      if (rest == null) vein = veinHp * 0.25;
      else if (rest <= veinHp * (data.VEIN_SHATTER_THRESHOLD ?? 0.5)) vein = rest;
    }
    const gain = ((mods.weakMult || 1) - 1) * swingDmg + vein;
    const dpsNow = swingDmg * (mods.swingSpeed || 1) / P.swingInterval;
    let best = null;
    const eye = eyeAt(p.x, p.z);
    for (const T of spots) {
      let stand = null, dist = 0;
      if (eye.distanceTo(T) <= P.reach - 0.08) {
        const h = raycastRock(eye, T);
        if (h && (h.unknown || h.weakSpot != null || (h.point && h.point.distanceTo(T) < 0.5))) stand = { x: p.x, z: p.z };
      }
      if (!stand) {
        stand = standFor(T);
        if (!stand) continue;
        dist = pathLen(p.x, p.z, stand.x, stand.z);
      }
      if (gain <= (dist / P.walkSpeed) * dpsNow) continue; // not worth the walk
      if (!best || dist < best.dist) best = { aim: T, stand: dist > 0.05 ? stand : null, weak: true, dist };
    }
    if (!best) bot.weakTooFar++;
    else bot.weakWalk += best.dist;
    return best;
  }
  function pickFrontTarget() {
    const p = pos();
    const ang = Math.hypot(p.x, p.z) > 0.01 ? Math.atan2(p.z, p.x) : Math.PI / 2;
    const eye = eyeAt(p.x, p.z);
    for (const y of [1.6, 1.25, 2.0, 2.5, 0.9, 3.0]) {
      const T = surfaceAt(ang, y);
      if (eye.distanceTo(T) <= P.reach - 0.1) {
        const h = raycastRock(eye, T);
        if (h && (h.unknown || h.point)) return { aim: T, weak: false, stand: null };
      }
      const st = standFor(T);
      if (st) return { aim: T, weak: false, stand: st };
    }
    const R = rockR() + P.radius + 0.1;
    return { aim: V(0, P.eyeHeight - 0.1, 0), weak: false, stand: { x: Math.cos(ang) * R, z: Math.sin(ang) * R } };
  }

  // ------------------------------------------------------------------ render toggle
  // With opts.skipRender the harness skips GPU draws between screenshots (SwiftShader is slow); scene matrices
  // still update every frame so raycasts / interact targeting stay exact. The Node side calls setRender(true)
  // + one step before each screenshot, so every screenshot is a real, freshly rendered frame.
  const realRender = ctx.renderer.render;
  let realWorldRender = null;
  let renderOff = false;
  function setRender(on) {
    if (on && renderOff) {
      ctx.renderer.render = realRender;
      if (realWorldRender) { ctx.world.render = realWorldRender; realWorldRender = null; }
      renderOff = false;
    } else if (!on && !renderOff && opts.skipRender !== false) {
      ctx.renderer.render = function (scene) { (scene || ctx.scene).updateMatrixWorld(); };
      if (ctx.world && typeof ctx.world.render === 'function') { realWorldRender = ctx.world.render; ctx.world.render = () => ctx.scene.updateMatrixWorld(); }
      renderOff = true;
    }
    return renderOff;
  }

  // ------------------------------------------------------------------ mining
  function mine(o = {}) {
    const maxSeconds = o.maxSeconds ?? 15;
    const accuracy = o.accuracy ?? 0.85;
    const efficiency = o.efficiency ?? 0.92;
    const untilHpFrac = o.untilHpFrac ?? -1;
    const t0 = now();
    const w0 = performance.now();
    const res = { swings: 0, weak: 0, front: 0, walked: 0, stop: 'time' };
    while (now() - t0 < maxSeconds) {
      if (state.rock.phase !== 'intact') { res.stop = 'broken'; break; }
      if (untilHpFrac >= 0 && state.rock.hp / state.rock.maxHp <= untilHpFrac) { res.stop = 'hpFrac'; break; }
      if (ctx.ui.isPanelOpen && ctx.ui.isPanelOpen()) { res.stop = 'panel:' + ((ctx.ui.currentPanel && ctx.ui.currentPanel()?.id) || '?'); break; }
      if (o.wallBudgetMs && performance.now() - w0 > o.wallBudgetMs) { res.stop = 'wall'; break; }
      if (!canDamage()) { debug.step(0.1); bot.waits++; continue; }
      const mods = ctx.cards.getModifiers();
      let target = null;
      if (mods.weakSpots > 0) {
        bot.weakEligible++;
        if (rng() < accuracy) { bot.weakIntended++; target = pickWeakTarget(mods); }
      }
      if (!target) target = pickFrontTarget();
      if (target.stand) {
        const p = pos();
        if (Math.hypot(target.stand.x - p.x, target.stand.z - p.z) > 0.05) res.walked += walkTo(target.stand.x, target.stand.z);
        if (!canDamage() || state.rock.phase !== 'intact') continue;
      }
      if (target.weak) {
        // where we actually ended up (colliders may have pushed us): is the spot still under the crosshair?
        const h = raycastRock(ctx.player.getEyePosition(), target.aim);
        if (!h || (!h.unknown && h.weakSpot == null)) { bot.weakLost++; spotCache = null; target = pickFrontTarget(); if (target.stand) res.walked += walkTo(target.stand.x, target.stand.z); }
      }
      if (target.weak) { weakStreak++; if (weakStreak >= 3) { spotCache = null; weakStreak = 0; } }
      if (target.weak) { bot.weakAimed++; res.weak++; } else { bot.frontAimed++; res.front++; }
      debug.aimAt(target.aim.x, target.aim.y, target.aim.z);
      let started = debug.swing();
      let guard = 0;
      while (!started && guard++ < 90) { debug.step(1 / 60); bot.swingRetries++; started = debug.swing(); }
      res.swings++;
      const interval = P.swingInterval / (mods.swingSpeed || 1);
      debug.step(Math.max(interval, (interval / efficiency) * (0.94 + 0.12 * rng())));
    }
    res.gameSeconds = now() - t0;
    res.hp = state.rock.hp; res.maxHp = state.rock.maxHp; res.phase = state.rock.phase;
    return res;
  }

  // ------------------------------------------------------------------ stations
  function stationTarget(kind, i) {
    if (kind === 'forge') return { x: LAYOUT.forge.x, z: LAYOUT.forge.z, y: 1.0, id: 'forge' };
    if (kind === 'shop') return { x: LAYOUT.shop.x, z: LAYOUT.shop.z, y: 1.0, id: 'shop' };
    if (kind === 'chest') return { x: LAYOUT.chestPos.x, z: LAYOUT.chestPos.z, y: 0.6, id: 'chest' };
    if (kind === 'board') return { x: LAYOUT.buildBoard.x, z: LAYOUT.buildBoard.z, y: 1.2, id: 'buildboard' };   // beta: Larry's Build Board
    if (kind === 'pad') return { x: LAYOUT.pads[i].x, z: LAYOUT.pads[i].z, y: 0.5, id: `pad-${i}` };
    throw new Error(`unknown station ${kind}`);
  }
  /** Walk to a station, face it, and return what the interact system focuses. */
  function approach(kind, i) {
    const T = stationTarget(kind, i);
    let dx, dz;
    const r = Math.hypot(T.x, T.z) || 1;
    if (kind === 'chest') { dx = 0; dz = 1; } else if (kind === 'pad') { dx = T.x / r; dz = T.z / r; } else { dx = -T.x / r; dz = -T.z / r; }
    const tries = [];
    for (const d of [1.8, 1.3, 2.4, 0.9, 2.9]) {
      walkTo(T.x + dx * d, T.z + dz * d);
      debug.aimAt(T.x, T.y, T.z);
      debug.step(1 / 30);
      const c = ctx.interact && ctx.interact.current ? ctx.interact.current() : null;
      const id = c ? (c.id ?? null) : null;
      tries.push({ d, focus: id });
      if (c && (id === T.id || id == null)) return { ok: true, focus: id, expected: T.id, tries };
    }
    return { ok: false, focus: tries[tries.length - 1]?.focus ?? null, expected: T.id, tries };
  }
  function interactWith(kind, i) {
    const a = approach(kind, i);
    const ret = a.ok ? debug.interact() : false;
    a.triggered = a.ok && ret !== false; // some interact implementations return undefined; callers verify the effect
    debug.step(1 / 30);
    a.panel = (ctx.ui.currentPanel && ctx.ui.currentPanel()?.id) || null;
    return a;
  }
  /** Direct fallback when the interact system can't be used. */
  function openStationDirect(kind, i) {
    if (kind === 'forge') return ctx.forge.open(), true;
    if (kind === 'shop') return ctx.shop.open(), true;
    if (kind === 'chest') return !!ctx.progression.openChest();
    if (kind === 'board') return ctx.stations.open(), true;
    if (kind === 'pad') return ctx.machines.openPad(i), true;
    return false;
  }

  /** Camera placements for screenshots. */
  function viewpoint(name, arg) {
    const L = layerInfo();
    if (name === 'rock') { walkTo(0, rockR() + 5.5); debug.aimAt(0, (L.height || 6) * 0.45, 0); }
    else if (name === 'mining') { const p = pickFrontTarget(); if (p.stand) walkTo(p.stand.x, p.stand.z); debug.aimAt(p.aim.x, p.aim.y + 0.3, p.aim.z); }
    else if (name === 'chest') { walkTo(0, 7.5); debug.aimAt(LAYOUT.chestPos.x, 0.8, LAYOUT.chestPos.z); }
    else if (name === 'pad') {
      const pd = LAYOUT.pads[arg || 0];
      const r = Math.hypot(pd.x, pd.z);
      const sx = pd.x + (pd.x / r) * 3.2 + (pd.z / r) * 2.5, sz = pd.z + (pd.z / r) * 3.2 - (pd.x / r) * 2.5;
      walkTo(sx, sz); debug.aimAt(pd.x * 0.55, 1.4, pd.z * 0.55);
    }
    debug.step(1 / 60);
    return { x: pos().x, z: pos().z };
  }

  // ------------------------------------------------------------------ checks / fallbacks / health
  function check(spec) {
    const findCard = (uid) => state.cards.find((c) => c.uid === uid);
    switch (spec.type) {
      case 'equipped': return state.equipped.includes(spec.uid);
      case 'notEquipped': return !state.equipped.includes(spec.uid);
      case 'level': return findCard(spec.uid)?.level === spec.level;
      case 'gone': return !findCard(spec.uid);
      case 'goneAll': return spec.uids.every((u) => !findCard(u));
      case 'dupesSold': { // which copy the game keeps is its call: fewer cards, no card id lost, no equipped card sold
        const ids = new Set(state.cards.map((c) => c.id));
        return state.cards.length <= spec.count && spec.ids.every((id) => ids.has(id)) && spec.equipped.every((u) => !!findCard(u));
      }
      case 'stock': return state.machineStock.filter((t) => t === spec.mtype).length >= spec.count;
      case 'onPad': return state.machines.some((m) => m.pad === spec.pad && (!spec.mtype || m.type === spec.mtype));
      case 'machineLevel': return state.machines.find((m) => m.uid === spec.uid)?.level === spec.level;
      case 'typeLevel': return (state.machineLevels?.[spec.mtype] || 1) >= spec.level;   // beta: machines level per TYPE in the Workshop
      case 'building': return state.stationBuild?.id === spec.id || !!state.stations?.[spec.id]?.built;
      case 'padBuilt': return (state.padsBuilt || []).includes(spec.pad);
      case 'noPanel': return !(ctx.ui.isPanelOpen && ctx.ui.isPanelOpen());
      case 'panel': return (ctx.ui.currentPanel && ctx.ui.currentPanel()?.id) === spec.id;
      case 'phase': return state.rock.phase === spec.phase;
      case 'chestOpened': return state.stats.chestsOpened >= spec.count;
      default: throw new Error(`unknown check ${spec.type}`);
    }
  }
  function act(name, args = []) {
    let r;
    if (name === 'noop') r = { ok: true };
    else if (name === 'closePanel') { ctx.ui.closePanel(); r = { ok: true }; }
    else if (name === 'openInventory') { ctx.cards.openInventory(); r = { ok: true }; }
    else if (name === 'openStation') { r = { ok: openStationDirect(args[0], args[1]) }; }
    else if (name === 'buildStation') r = ctx.stations.build(args[0]);
    else if (name === 'closeChest') { ctx.progression.closeChest(); r = { ok: true }; }
    else if (ctx.actions && typeof ctx.actions[name] === 'function') r = ctx.actions[name](...args);
    else throw new Error(`no action ${name}`);
    debug.step(1 / 60);
    return r && typeof r === 'object' ? { ok: r.ok, reason: r.reason, gold: r.gold, cost: r.cost, level: r.level, count: r.count } : { ok: !!r };
  }
  function snapshot() {
    let mods = null;
    try { mods = { ...ctx.cards.getModifiers() }; } catch { mods = null; }
    let objective = null;
    try { const o = ctx.objectives && ctx.objectives.current ? ctx.objectives.current() : null; objective = o ? { key: o.key, t: o.t } : null; } catch { objective = null; }
    return {
      state: JSON.parse(JSON.stringify(state)), mods, objective,
      panel: (ctx.ui.currentPanel && ctx.ui.currentPanel()?.id) || null,
      pos: { x: pos().x, z: pos().z }, t: now(), wall: Date.now(),
      depth: ctx.progression.depth ? ctx.progression.depth() : null,
    };
  }
  function scanBad(obj, path, out) {
    if (out.length > 20) return out;
    for (const [k, v] of Object.entries(obj || {})) {
      const p = `${path}.${k}`;
      if (typeof v === 'number' && !Number.isFinite(v)) out.push(`${p}=${v}`);
      else if (v && typeof v === 'object') scanBad(v, p, out);
    }
    return out;
  }
  function uiText() {
    const root = document.getElementById('bv-ui') || document.body;
    return root.innerText || '';
  }
  function health() {
    const bad = scanBad(state, 'state', []);
    const cam = ctx.camera;
    if (cam && ![cam.position.x, cam.position.y, cam.position.z, cam.rotation.x, cam.rotation.y].every(Number.isFinite)) bad.push('camera transform not finite');
    if (![pos().x, pos().z].every(Number.isFinite)) bad.push('player position not finite');
    const text = uiText();
    const words = [];
    for (const w of ['NaN', 'undefined', 'Infinity']) if (new RegExp(`(^|[^A-Za-z])${w}([^A-Za-z]|$)`).test(text)) words.push(w);
    if (text.includes('[object Object]')) words.push('[object Object]');
    const objEl = document.getElementById('bv-objective');
    let objective = null;
    try { const o = ctx.objectives && ctx.objectives.current ? ctx.objectives.current() : null; objective = o ? { key: o.key, t: o.t, h: o.h } : null; } catch { objective = null; }
    const g = String(state.gold);
    const goldShown = text.includes(g) || text.includes(Number(state.gold).toLocaleString('en-US'));
    return { bad, words, objective, objectiveText: objEl ? objEl.innerText : null, goldShown, gold: state.gold, textSample: text.slice(0, 400) };
  }
  function drain() {
    const out = log.slice(logRead);
    logRead = log.length;
    return { log: out, layers: JSON.parse(JSON.stringify(layers)), counters: { ...counters }, bot: { ...bot }, t: now() };
  }
  function step(s) { debug.step(s); return now(); }
  function dispose() { setRender(true); offs.forEach((f) => { try { f(); } catch { /* ignore */ } }); }

  if (opts.skipRender) setRender(false);
  function renderFrame() { const off = renderOff; setRender(true); debug.step(1 / 60); if (off) setRender(false); return true; }
  window.__pt = { mine, setRender, renderFrame, interactWith, approach, openStationDirect, walkTo, viewpoint, check, act, snapshot, health, drain, step, dispose, standFor, knownWeakSpots };
  return { installed: true, hasWeakApi: typeof (ctx.rock && ctx.rock.getWeakSpots) === 'function', t: now() };
}
