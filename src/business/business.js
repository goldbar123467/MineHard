// BEDROCK VAULT — Business: ore from machines → Mine Lift, Ore Depot (warehouse + market prices + selling), the day
// clock (HUD clock, wages, upkeep, daily ticket, End of Day card), Company Office (contracts, ledger, reputation).
// OWNER: business agent.
//
// ctx.business (docs/ARCHITECTURE.md, round 3):
//   prices()            → { oreId: gold per unit at the Depot } (live snapshot object, clerk bonus included)
//   price(id)           → gold per unit right now (clerk bonus included)
//   liftTotal(), liftCap(), warehouseTotal(), warehouseCap()
//   liftTake(max)       → { oreId: n } removed from the Mine Lift, biggest stacks first (rails: loading a cart)
//   liftPut(load)       → put a load back into the Mine Lift (never lost, may go over the cap)
//   warehousePut(load)  → { oreId: n } leftover that did not fit in the Depot warehouse (rails: unloading)
//   sellOre(id, n)      → { ok, gold, n, reason? } sells from the warehouse (source 'ore', emits ore:sold)
//   clock() → '9:40 AM' · day() → day number · rep() · repLevel()
//   openDepot(), openOffice(tab?), openLift()
// Extras: quote(id, n), handHaul(), upgradeStorage('lift'|'warehouse'), netWorth(), oreStock(id), addRep(n),
//   contracts (accept/deliver/status), market, debug { endDay(), setTime(sec), fillLift(n, id) }.
//
// State slices (all persisted, owned by this module): state.ore { lift, warehouse, liftLevel, warehouseLevel,
//   auto: { oreId: { on, at } }, seen: { oreId: true } } · state.oreMarket · state.day { n, t } ·
//   state.business { rep, offers, contracts, ledger, today, totals, nextId, levelSeen, repAcc, stats }.
// Events emitted: ore:produced, ore:sold, market:tick, market:event, day:start, day:end, rep:changed, rep:level,
//   contract:offered|accepted|completed|failed (+ contract:progress, contract:ready, ore:stored, ore:spilled).

import * as THREE from 'three';
import { ORES, ROCK_ORE, ORE_ECON, DAY, REPUTATION, RAILS, GACHA, TOWN, ZONES, GEMS, MACHINES, machineSkillMods, repLevel as repLevelOf, layerDef, stationBuilt, BONUS } from '../core/data.js';
import { createMarket, ORE_IDS } from './market.js';
import { createLedger, blankDay, sum } from './ledger.js';
import { createContracts } from './contracts.js';
import { createHud } from './hud.js';
import { createPanels } from './panels.js';

/** A little reputation from honest trade: rep per gold of ore sold. Overridable from data: REPUTATION.perOreGold. */
const REP_PER_ORE_GOLD = REPUTATION.perOreGold ?? 1 / 250;
const FLUSH = 1; // seconds between ore:produced batches

export function create(ctx) {
  const { state, events } = ctx;
  let started = false;
  events.on('game:start', () => { started = true; });
  const save = () => ctx.save?.save?.();

  // ------------------------------------------------------------------------------------------ state
  function cleanStock(o) {
    const out = {};
    if (o && typeof o === 'object') for (const k in o) { const v = Math.floor(o[k]); if (ORES[k] && v > 0) out[k] = v; }
    return out;
  }
  const lvlOk = (v, n) => (Number.isInteger(v) && v >= 0 ? Math.min(v, n - 1) : 0);
  function normalize() {
    const O = state.ore || (state.ore = {});
    O.lift = cleanStock(O.lift);
    O.warehouse = cleanStock(O.warehouse);
    O.liftLevel = lvlOk(O.liftLevel, ORE_ECON.storage.lift.cap.length);
    O.warehouseLevel = lvlOk(O.warehouseLevel, ORE_ECON.storage.warehouse.cap.length);
    if (!O.auto || typeof O.auto !== 'object') O.auto = {};
    if (!O.seen || typeof O.seen !== 'object') O.seen = {};
    if (!state.day || typeof state.day !== 'object') state.day = { n: 1, t: 0 };
    if (!(state.day.n >= 1)) state.day.n = 1;
    if (!(state.day.t >= 0) || state.day.t > DAY.length) state.day.t = 0;
    const B = state.business || (state.business = {});
    if (!(B.rep >= 0)) B.rep = 0;
    for (const k of ['offers', 'contracts', 'ledger']) if (!Array.isArray(B[k])) B[k] = [];
    B.today = { ...blankDay(), ...(B.today && typeof B.today === 'object' ? B.today : {}) };
    for (const k of ['income', 'expense', 'sold', 'soldN']) if (!B.today[k] || typeof B.today[k] !== 'object') B.today[k] = {};
    if (!B.totals || typeof B.totals !== 'object') B.totals = { income: {}, expense: {} };
    B.totals.income ||= {}; B.totals.expense ||= {};
    if (!(B.nextId >= 1)) B.nextId = 1;
    if (!(B.levelSeen >= 1)) B.levelSeen = repLevelOf(B.rep);
    if (!(B.repAcc >= 0)) B.repAcc = 0;
    if (!B.stats || typeof B.stats !== 'object') B.stats = {};
    B.contracts = B.contracts.filter((c) => c && c.id && c.reward);
    B.offers = B.offers.filter((c) => c && c.id && c.reward);
  }
  normalize();

  const market = createMarket(ctx);
  market.init();
  const ledger = createLedger(ctx);

  // ------------------------------------------------------------------------------------------ storage
  const total = (o) => { let s = 0; for (const k in o) s += o[k]; return s; };
  const capOf = (kind) => { const S = ORE_ECON.storage[kind]; const lv = state.ore[`${kind === 'lift' ? 'lift' : 'warehouse'}Level`]; const c = S.cap[Math.min(lv, S.cap.length - 1)]; return kind === 'lift' ? Math.round(c * BONUS.lift) : c; };   // Ore Lift station level
  const liftCap = () => capOf('lift');
  const warehouseCap = () => capOf('warehouse');
  const liftTotal = () => total(state.ore.lift);
  const warehouseTotal = () => total(state.ore.warehouse);
  let liftFull = false;      // production is spilling
  let liftFullNoted = false; // told the player already (reset when the lift is emptied a bit)

  // ore per (tier, layer): layerDef allocates, so cache the answer
  const oreCache = new Map();
  function oreOf(tier, layer) {
    const k = tier * 64 + layer;
    let id = oreCache.get(k);
    if (id === undefined) { id = ROCK_ORE[layerDef(tier, layer).typeKey] || 'copper'; oreCache.set(k, id); }
    return id;
  }
  const currentOre = () => oreOf(state.rock.tier, state.rock.layer);

  // ------------------------------------------------------------------------------------------ production
  const acc = {};                         // fractional ore per id
  const batch = { machine: {}, player: {} };
  for (const id of ORE_IDS) { acc[id] = 0; batch.machine[id] = 0; batch.player[id] = 0; }
  let batchN = 0, spilledBatch = 0, rate = 0; // rate = ore per minute (smoothed)

  function addToLift(id, n, by) {
    if (!stationBuilt(state, 'oreLift')) return;   // beta: no Ore Lift yet — the ore just crumbles away
    const room = liftCap() - liftTotal();
    const put = Math.max(0, Math.min(n, room));
    const spill = n - put;
    if (put > 0) {
      state.ore.lift[id] = (state.ore.lift[id] || 0) + put;
      batch[by][id] += put;
      batchN += put;
      state.business.today.made += put;
      if (!state.ore.seen[id]) { state.ore.seen[id] = true; }
    }
    if (spill > 0) { spilledBatch += spill; state.business.today.spilled += spill; }
  }

  events.on('idle:credited', (r) => { const T = state.business.today; T.machineShards = (T.machineShards || 0) + (r.shards || 0); T.made += r.toLift || 0; });
  events.on('rock:hit', (e) => {
    const amount = e.amount;
    if (!(amount > 0)) return;
    const by = e.source === 'machine' ? 'machine' : 'player';
    if (by === 'machine' && e.shards > 0) state.business.today.machineShards = (state.business.today.machineShards || 0) + e.shards;
    const id = oreOf(e.tier ?? state.rock.tier, e.layerIndex ?? state.rock.layer);
    const sk = e.machine ? machineSkillMods(state, e.machine.type) : null;               // Workshop: Ore Scoop / Rock Grinder
    const crush = (e.machine?.type === 'crusher' ? (sk?.mastery?.oreMult || MACHINES.crusher?.oreMult || 1) : 1) * (1 + (sk?.ore || 0))
      * (by === 'machine' ? (1 + (ctx.machines?.magnetAura?.(e.machine) || 0)) * (ctx.oreRail?.oreMult?.() || 1) : 1);   // Cranes next door + pairings + Ore Railway
    const a = acc[id] + amount * crush * (by === 'machine' ? ORE_ECON.perMachineDamage : ORE_ECON.perPlayerDamage);
    if (a < 1) { acc[id] = a; return; }
    const n = Math.floor(a);
    acc[id] = a - n;
    addToLift(id, n, by);
  });

  function flush(dt) {
    rate += (batchN * (60 / dt) - rate) * (1 - Math.exp(-dt / 30));
    if (batchN > 0) {
      for (const by of ['machine', 'player']) {
        const b = batch[by];
        for (const id of ORE_IDS) if (b[id] > 0) { events.emit('ore:produced', { id, n: b[id], by }); b[id] = 0; }
      }
      batchN = 0;
      hud.liftChanged();
      panels.dirty('lift');
      save();
    }
    const full = liftTotal() >= liftCap();
    if (spilledBatch > 0) {
      events.emit('ore:spilled', { n: spilledBatch });
      spilledBatch = 0;
      if (!liftFullNoted) {
        liftFullNoted = true;
        ctx.ui?.toast?.('Mine Lift full — ore is spilling. Haul it by hand in Undertown, or run a cart to the Depot.', 'info', 5200);
      }
    }
    if (full !== liftFull) { liftFull = full; hud.liftChanged(); }
  }

  // ------------------------------------------------------------------------------------------ moving ore
  function liftTake(max = Infinity) {
    const L = state.ore.lift;
    const out = {};
    let left = Math.floor(max);
    if (!(left > 0)) return out;
    const ids = Object.keys(L).filter((k) => L[k] > 0).sort((a, b) => L[b] - L[a]);
    let took = 0;
    for (const id of ids) {
      if (left <= 0) break;
      const n = Math.min(L[id], left);
      L[id] -= n; if (L[id] <= 0) delete L[id];
      out[id] = n; left -= n; took += n;
    }
    if (took) { if (liftTotal() < liftCap() * 0.9) liftFullNoted = false; liftChanged(); }
    return out;
  }
  function liftPut(load) {
    let n = 0;
    for (const id in load || {}) { const v = Math.floor(load[id]); if (ORES[id] && v > 0) { state.ore.lift[id] = (state.ore.lift[id] || 0) + v; n += v; } }
    if (n) liftChanged();
  }
  function warehousePut(load) {
    const W = state.ore.warehouse;
    const left = {};
    let room = warehouseCap() - warehouseTotal(), stored = 0;
    const ids = Object.keys(load || {}).filter((k) => ORES[k] && load[k] > 0).sort((a, b) => load[b] - load[a]);
    for (const id of ids) {
      const v = Math.floor(load[id]);
      const put = Math.max(0, Math.min(v, room));
      if (put > 0) { W[id] = (W[id] || 0) + put; room -= put; stored += put; state.ore.seen[id] = true; }
      if (v - put > 0) left[id] = v - put;
    }
    if (stored) {
      events.emit('ore:stored', { load, stored });
      panels.dirty('depot');
      save();
      autoSell();
    }
    return left;
  }
  function liftChanged() { hud.liftChanged(); panels.dirty('lift'); save(); }

  const oreStock = (id) => (state.ore.warehouse[id] || 0) + (state.ore.lift[id] || 0);
  /** Take up to n units of one ore: Depot warehouse first, then the Mine Lift. Returns how many. */
  function takeOre(id, n) {
    let got = 0;
    for (const where of ['warehouse', 'lift']) {
      const S = state.ore[where];
      const k = Math.min(S[id] || 0, n - got);
      if (k > 0) { S[id] -= k; if (S[id] <= 0) delete S[id]; got += k; }
    }
    if (got) { liftChanged(); panels.dirty('depot'); }
    return got;
  }

  // ------------------------------------------------------------------------------------------ selling
  function recordSale(id, n, gold) {
    const T = state.business.today;
    T.sold[id] = (T.sold[id] || 0) + gold;
    T.soldN[id] = (T.soldN[id] || 0) + n;
    const S = state.business.stats;
    S.oreSold = (S.oreSold || 0) + n;
    S.oreGold = (S.oreGold || 0) + gold;
    market.recordSale(id, n);
    state.business.repAcc += gold * REP_PER_ORE_GOLD;
    if (state.business.repAcc >= 1) { const r = Math.floor(state.business.repAcc); state.business.repAcc -= r; addRep(r, 'sales'); }
  }
  function sellOre(id, n) {
    if (!ORES[id]) return { ok: false, reason: 'Unknown ore' };
    const have = state.ore.warehouse[id] || 0;
    n = Math.min(Math.floor(n ?? have), have);
    if (!(n > 0)) return { ok: false, reason: `No ${ORES[id].name} in the warehouse` };
    const gold = Math.round(market.quote(id, n));
    state.ore.warehouse[id] = have - n;
    if (state.ore.warehouse[id] <= 0) delete state.ore.warehouse[id];
    recordSale(id, n, gold);
    ctx.actions.addGold(gold, 'ore');
    events.emit('ore:sold', { id, n, gold, price: gold / n });
    panels.dirty('depot');
    save();
    return { ok: true, gold, n };
  }
  /** Sell everything in the Mine Lift straight away, keeping ORE_ECON.handHaulKeep of the price. */
  function handHaul() {
    const L = state.ore.lift;
    let gold = 0, n = 0;
    for (const id of Object.keys(L)) {
      const k = L[id];
      if (!(k > 0)) continue;
      const g = Math.round(market.quote(id, k, ORE_ECON.handHaulKeep));
      delete L[id];
      recordSale(id, k, g);
      events.emit('ore:sold', { id, n: k, gold: g, price: g / k, hand: true });
      gold += g; n += k;
    }
    if (!n) return { ok: false, reason: 'The Mine Lift is empty' };
    ctx.actions.addGold(gold, 'ore');
    liftFullNoted = false;
    liftChanged();
    return { ok: true, gold, n };
  }
  /** Auto-sell: for each ore with auto on, sell while the price stays at or above the chosen floor. */
  function autoSell() {
    let gold = 0, n = 0;
    for (const id in state.ore.auto) {
      const a = state.ore.auto[id];
      if (!a?.on || !(a.at > 0)) continue;
      const have = state.ore.warehouse[id] || 0;
      if (!have) continue;
      const k = Math.min(have, market.unitsAbove(id, a.at));
      if (k < 1) continue;
      const r = sellOre(id, k);
      if (r.ok) { gold += r.gold; n += r.n; }
    }
    if (n) ctx.ui?.toast?.(`Auto-sold ${n} ore at the Depot · +${gold.toLocaleString('en-US')}g`, 'gold', 3000);
  }

  function upgradeStorage(kind) {
    const key = kind === 'lift' ? 'liftLevel' : 'warehouseLevel';
    const S = ORE_ECON.storage[kind === 'lift' ? 'lift' : 'warehouse'];
    const lv = state.ore[key];
    if (lv >= S.cap.length - 1) return { ok: false, reason: 'Already the biggest' };
    const cost = S.cost[lv];
    const r = ctx.actions.spendGold(cost, 'storage');
    if (!r.ok) return r;
    state.ore[key] = lv + 1;
    if (kind === 'lift') liftFullNoted = false;
    events.emit('storage:upgraded', { kind, level: lv + 1, cap: S.cap[lv + 1] });
    hud.liftChanged();
    panels.dirty('lift'); panels.dirty('depot');
    save();
    return { ok: true, cost, cap: S.cap[lv + 1] };
  }

  function stockValue(stock, keep = 1) { let v = 0; for (const id in stock) v += market.quote(id, stock[id], keep); return v; }
  function gemsValue() {
    let v = 0;
    for (const id in state.gems?.raw || {}) v += (GEMS[id]?.raw || 0) * state.gems.raw[id];
    for (const id in state.gems?.polished || {}) v += (GEMS[id]?.polished || 0) * state.gems.polished[id];
    return v;
  }
  function netWorth() {
    const warehouse = stockValue(state.ore.warehouse), lift = stockValue(state.ore.lift), gems = gemsValue();
    return { gold: state.gold, warehouse, lift, gems, total: state.gold + warehouse + lift + gems };
  }

  // ------------------------------------------------------------------------------------------ reputation
  function addRep(delta, why = '') {
    if (!delta) return;
    const B = state.business;
    const before = B.rep;
    B.rep = Math.max(0, Math.round(B.rep + delta));
    const d = B.rep - before;
    if (!d) return;
    B.today.rep = (B.today.rep || 0) + d;
    events.emit('rep:changed', { rep: B.rep, delta: d, why });
    const lvl = repLevelOf(B.rep);
    while (lvl > B.levelSeen) {
      B.levelSeen++;
      const title = REPUTATION.titles[B.levelSeen - 1] || `Level ${B.levelSeen}`;
      ctx.actions.addTickets?.(REPUTATION.ticketsPerLevel, 'rep');
      events.emit('rep:level', { level: B.levelSeen, title });
      hud.celebrateLevel(B.levelSeen, title);
    }
    panels.dirty('office');
    save();
  }
  const rep = () => state.business.rep;
  const repLevel = () => repLevelOf(state.business.rep);

  // ------------------------------------------------------------------------------------------ contracts
  const contracts = createContracts(ctx, {
    repLevel, addRep, save, currentOre, oreStock, takeOre,
    cheer: (c, line) => hud.contractDone(c, line),
    readyNote: (c) => hud.contractReady(c),
  });
  events.on('contract:accepted', () => panels.dirty('office'));
  events.on('contract:progress', () => panels.dirty('office'));

  // ------------------------------------------------------------------------------------------ clock
  const clockSpan = (DAY.endHour - DAY.startHour) * 60;
  /** Minutes since midnight on the in-game clock. */
  function clockMinutes() { return DAY.startHour * 60 + Math.min(1, state.day.t / DAY.length) * clockSpan; }
  function fmtClock(min) {
    const m = Math.floor(min / 10) * 10;
    const h = Math.floor(m / 60) % 24, mm = m % 60;
    return `${h % 12 || 12}:${mm < 10 ? '0' : ''}${mm} ${h >= 12 ? 'PM' : 'AM'}`;
  }
  const clock = () => fmtClock(clockMinutes());
  const day = () => state.day.n;

  /** Pay a daily cost; never below 0 gold. Returns { due, paid }. */
  function payBill(due, source) {
    due = Math.round(due || 0);
    if (!(due > 0)) return { due: 0, paid: 0 };
    const paid = Math.min(due, Math.floor(state.gold));
    if (paid > 0) ctx.actions.spendGold(paid, source);
    return { due, paid };
  }

  function endDay() {
    const n = state.day.n;
    let carts = 0;
    try { carts = (ctx.rails?.carts?.() || state.rails?.carts || []).length; } catch { carts = state.rails?.carts?.length || 0; }
    let wagesDue = 0;
    try { wagesDue = ctx.actions.crewWages?.() || 0; } catch { wagesDue = 0; }
    const wages = payBill(wagesDue, 'wages');
    const upkeep = payBill(RAILS.upkeep * carts, 'upkeep');
    const failed = contracts.dayEnd(n);
    const entry = ledger.closeDay(n);
    entry.bills = { wages, upkeep, carts };
    const income = Math.round(sum(entry.income)), expense = Math.round(sum(entry.expense));
    events.emit('day:end', { day: n, income, expense, profit: income - expense, entry });
    // a new morning
    state.day.n = n + 1;
    const ev = market.rollEvent(n + 1, Object.keys(state.ore.seen));
    contracts.refreshOffers();
    const tickets = stationBuilt(state, 'crew') && (n + 1) % (GACHA.freeTicketEvery || 1) === 0 ? (GACHA.freeTicketsPerDay || 0) : 0;
    if (tickets) ctx.actions.addTickets?.(tickets, 'daily');
    events.emit('day:start', { day: n + 1 });
    hud.dayEnded(entry, { failed, event: ev, tickets });
    hud.clockChanged();
    panels.dirty('office'); panels.dirty('depot');
    ctx.save?.saveNow?.();
  }

  // ------------------------------------------------------------------------------------------ interactables (Undertown)
  const fronts = { lift: new THREE.Vector3(), depot: new THREE.Vector3(), office: new THREE.Vector3() };
  function refreshFront(id) {
    let f = null;
    try { f = ctx.undertown?.building?.(id)?.front || null; } catch { f = null; }
    if (f && Number.isFinite(f.x)) { fronts[id].set(f.x, f.y || 0, f.z); return; }
    // the doorstep from the town layout, until the Undertown module is there
    const b = TOWN.buildings[id], C = ZONES.undertown.center;
    const out = b.size.d / 2 + 1.2;
    fronts[id].set(C.x + b.pos.x + Math.sin(b.facing) * out, 0, C.z + b.pos.z + Math.cos(b.facing) * out);
  }
  for (const id in fronts) refreshFront(id);
  events.on('zone:enter', (e) => { if (e?.id === 'undertown') for (const id in fronts) refreshFront(id); });

  function prompt(id) {
    if (id === 'lift') {
      const t = liftTotal();
      return t ? `Mine Lift — ${t}/${liftCap()} ore waiting` : 'Mine Lift — ore from your machines comes up here';
    }
    if (id === 'depot') {
      const t = warehouseTotal();
      return t ? `Ore Depot — ${t} ore in the warehouse · worth ~${Math.round(stockValue(state.ore.warehouse)).toLocaleString('en-US')}g` : 'Ore Depot — store ore and sell it at market price';
    }
    const ready = contracts.readyCount();
    if (ready) return `Company Office — ${ready} contract${ready > 1 ? 's' : ''} ready to hand in!`;
    return state.business.offers.length ? `Company Office — ${state.business.offers.length} new contract offer${state.business.offers.length > 1 ? 's' : ''}` : 'Company Office — contracts, ledger, reputation';
  }

  // ------------------------------------------------------------------------------------------ UI
  const sys = {
    market, ledger, contracts, liftCap, warehouseCap, liftTotal, warehouseTotal, liftTake, liftPut, warehousePut, sellOre, handHaul,
    upgradeStorage, stockValue, netWorth, gemsValue, oreStock, currentOre, clock, clockMinutes, day, rep, repLevel, addRep,
    rate: () => rate, isLiftFull: () => liftFull || liftTotal() >= liftCap(), save, autoSell,
  };
  const hud = createHud(ctx, sys);
  const panels = createPanels(ctx, sys);
  sys.panels = panels; sys.hud = hud;

  function start() {
    if (!state.business.offers.length && !state.business.contracts.length) contracts.refreshOffers();
    for (const id of ['lift', 'depot', 'office']) {
      refreshFront(id);
      ctx.interact?.register?.({
        id: `business-${id}`, zone: 'undertown', position: fronts[id], radius: 3.4,
        prompt: () => prompt(id),
        onInteract: () => (id === 'lift' ? panels.openLift() : id === 'depot' ? panels.openDepot() : panels.openOffice()),
      });
    }
    hud.start();
  }

  // ------------------------------------------------------------------------------------------ frame
  let flushT = 0, saveT = 0;
  function update(dt) {
    if (!started) { if (ctx.ui?.isStarted?.()) started = true; else return; }
    state.day.t += dt;
    while (state.day.t >= DAY.length) { state.day.t -= DAY.length; endDay(); }
    if (market.update(dt)) { autoSell(); panels.marketTicked(); }
    flushT += dt;
    if (flushT >= FLUSH) { flush(flushT); flushT = 0; }
    saveT += dt;
    if (saveT >= 10) { saveT = 0; save(); }
    hud.update(dt);
    panels.update(dt);
  }

  const api = {
    prices: () => market.allPrices(),
    price: (id) => market.price(id),
    liftTotal, liftCap, warehouseTotal, warehouseCap, liftTake, liftPut, warehousePut, sellOre,
    clock, day, rep, repLevel,
    openDepot: () => panels.openDepot(),
    openOffice: (tab) => panels.openOffice(tab),
    openLift: () => panels.openLift(),
    // extras
    quote: (id, n) => Math.round(market.quote(id, n)),
    handHaul, upgradeStorage, netWorth, oreStock, currentOre, addRep,
    contracts, market,
    start, update,
    debug: {
      endDay() { state.day.t = 0; endDay(); },
      setTime(sec) { state.day.t = Math.max(0, Math.min(DAY.length - 0.01, sec)); hud.clockChanged(); },
      fillLift(n = 100, id = currentOre()) { addToLift(id, n, 'machine'); flush(1); },
      tick: () => { market.tick(); autoSell(); panels.marketTicked(); },
    },
  };
  return api;
}
