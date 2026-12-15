#!/usr/bin/env node
// BEDROCK VAULT — progression / balance simulator. OWNER: agent 6 (integration & playtest).
//
//   node tests/balance-sim.mjs [--runs 400] [--seed 1] [--config tests/balance-proposal.json] [--set LAYERS.1.hp=900 ...]
//                              [--path keep|sell|both] [--accuracy 0.85] [--efficiency 0.92] [--weak-walk 0.35]
//                              [--menu 1.5] [--click 0.8] [--reveal 2.5] [--tiers 1|2] [--quick] [--json out.json]
//
// Pure Node. Imports src/core/data.js (balance numbers) and src/cards/effects.js (modifier merge rules; cross-checked
// against the mirror in tests/lib/model.mjs), re-implements combat (crit, weak spots, echo, bounded vein shatter:
// combat.js veinRemaining() + VEIN_SHATTER_THRESHOLD), machine timing (machines.js: cycle / machineSpeed, 0.95 s deploy,
// first strike at 45% of a cycle), shard/gold income and chest drops (drops.js: LAYERS[].drops rarity weights,
// FIRST_CHEST fixed, tier-1 core guarantees heart_of_vault). Monte-Carlos a parameterized human player who follows
// the playtest bot's strategy (tests/lib/model.mjs): best loadout, best upgrade per shard, sell duplicates, best
// machine buy/upgrade per gold; walking + menu time is charged while machines keep working.
// Two first-Piston paths: "keep" (keep Heavy Head + Fault Finder, buy the Piston once gold allows) and "sell"
// (follow the objective: sell a useful card right after the first chest to buy it at once).
// --config takes a JSON file deep-merged over data.js (e.g. tests/balance-proposal.json); --set path=value for one-offs.
// Prints p10/median/p90 milestones vs the design targets, per-layer stats, flags and per-layer HP hints.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  normalizeData, layerDef, depthOf, computeMods, bestLoadout, planUpgrade, planMachine, duplicateCards, cardSellValue,
  cardUpgradeCost, machineStats, typeStats, machineUnlocked, playerDps, machineDps, totalDps, weakProb, DEFAULT_PLAYER, mulberry32,
  quantile, fmtTime,
} from './lib/model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i !== -1 && argv[i + 1] != null ? argv[i + 1] : d; };
const opts = (n) => argv.reduce((a, v, i) => (v === `--${n}` && argv[i + 1] ? [...a, argv[i + 1]] : a), []);
if (flag('help') || flag('h')) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 20).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}

const QUICK = flag('quick');
const RUNS = Number(opt('runs', QUICK ? 120 : 400));
const SEED = Number(opt('seed', 1));
const PLAYER = {
  ...DEFAULT_PLAYER,
  accuracy: Number(opt('accuracy', DEFAULT_PLAYER.accuracy)),
  efficiency: Number(opt('efficiency', DEFAULT_PLAYER.efficiency)),
  weakWalkSec: Number(opt('weak-walk', DEFAULT_PLAYER.weakWalkSec)),
  menuOpenSec: Number(opt('menu', DEFAULT_PLAYER.menuOpenSec)),
  clickSec: Number(opt('click', DEFAULT_PLAYER.clickSec)),
  revealSec: Number(opt('reveal', DEFAULT_PLAYER.revealSec)),
};
const PATHS = opt('path', 'both') === 'both' ? ['keep', 'sell'] : [opt('path')];
const STRATEGY = { machines: true, upgrades: true, tiers: Number(opt('tiers', 1)) };
/** Design targets (lead, round 3: faster mining — core breach in ~4-5 min). Durations are medians; a layer's duration includes the management trip at its start. */
// beta pacing (docs/COZY_TYCOON_REWORK.md §3.8): the first core takes about an hour; stations are built first
const TARGETS = {
  cardsFlipped: 60, upgradeAfterChest: 600, firstPiston: 20 * 60,
  layers: [null, [180, 480], [600, 1500], [1200, 2700]], core: [45 * 60, 75 * 60],
  coreMachineShare: [0.45, 0.75], unspentShards: 400, machineAfterUnlock: 15 * 60,
};

// ------------------------------------------------------------------------------------------------ load data
const dataMod = await import(pathToFileURL(path.join(ROOT, 'src/core/data.js')).href);
const BASE = normalizeData(dataMod);
const warnings = [];
let effects = null;
try { effects = await import(pathToFileURL(path.join(ROOT, 'src/cards/effects.js')).href); } catch (err) {
  warnings.push(`src/cards/effects.js could not be imported in Node (${String(err.message).split('\n')[0]}) — using the mirror in tests/lib/model.mjs`);
}
function deepMerge(target, src) {
  for (const [k, v] of Object.entries(src || {})) {
    if (k.startsWith('//') || k === 'notes') continue;
    if (v && typeof v === 'object' && target[k] && typeof target[k] === 'object') deepMerge(target[k], v);
    else target[k] = v;
  }
  return target;
}
function applySets(D, sets) {
  for (const s of sets) {
    const m = s.match(/^([\w.]+)=(.+)$/);
    if (!m) throw new Error(`bad --set ${s} (want path=value)`);
    const keys = m[1].split('.');
    let o = D;
    for (const k of keys.slice(0, -1)) { if (o[k] == null) throw new Error(`--set ${s}: no ${k}`); o = o[k]; }
    let v = m[2];
    try { v = JSON.parse(v); } catch { /* keep string */ }
    o[keys[keys.length - 1]] = v;
  }
  return D;
}
const CONFIG_PATH = opt('config', null);
const CONFIG = CONFIG_PATH ? JSON.parse(fs.readFileSync(path.resolve(CONFIG_PATH), 'utf8')) : null;
const SETS = opts('set');
const DATA = applySets(deepMerge(JSON.parse(JSON.stringify(BASE)), CONFIG), SETS);
const cardsOverridden = SETS.some((s) => s.startsWith('CARDS.')) || !!CONFIG?.CARDS;

// Cross-check the modifier mirror against effects.js; use effects.js when it agrees and cards aren't overridden.
let modsFn = (D, cards, equipped) => computeMods(D, cards, equipped);
if (effects?.computeModifiers) {
  let mismatch = null;
  const ids = Object.keys(BASE.CARDS);
  outer: for (const a of ids) for (const b of ids) for (const la of [1, 2, 3]) for (const lb of [1, 3]) {
    const cards = [{ uid: 1, id: a, level: la }, { uid: 2, id: b, level: lb }];
    const equipped = a === b ? [1, null] : [1, 2];
    let real;
    try { real = effects.computeModifiers({ cards, equipped }); } catch (err) { mismatch = `throws: ${err.message}`; break outer; }
    const mine = computeMods(BASE, cards, equipped);
    for (const k of Object.keys(mine)) {
      if (typeof mine[k] === 'number' ? Math.abs(mine[k] - real[k]) > 1e-9 : mine[k] !== real[k]) { mismatch = `${a}:L${la}+${b}:L${lb} ${k}: mirror ${mine[k]} vs effects.js ${real[k]}`; break outer; }
    }
  }
  if (mismatch) warnings.push(`effects.js computeModifiers differs from the sim mirror (${mismatch}) — ${cardsOverridden ? 'using the mirror (CARDS overridden)' : 'using effects.js'}; update tests/lib/model.mjs`);
  if (!cardsOverridden) modsFn = (D, cards, equipped) => ({ ...computeMods(D, [], []), ...effects.computeModifiers({ cards, equipped }) });
}

// ------------------------------------------------------------------------------------------------ geometry
function standPoints(D) {
  const L = D.LAYOUT;
  const unit = (p) => { const r = Math.hypot(p.x, p.z) || 1; return { x: p.x / r, z: p.z / r }; };
  const f = unit(L.forge), s = unit(L.shop);
  const pts = {
    spawn: { x: L.spawn.x, z: L.spawn.z },
    mine: { x: 0, z: D.LAYERS[0].radius + 0.1 + 0.5 },
    chest: { x: L.chestPos.x, z: L.chestPos.z + 1.8 },
    forge: { x: L.forge.x - f.x * 1.8, z: L.forge.z - f.z * 1.8 },
    shop: { x: L.shop.x - s.x * 1.8, z: L.shop.z - s.z * 1.8 },
    board: L.buildBoard ? { x: L.buildBoard.x, z: L.buildBoard.z + 1.4 } : { x: 0, z: 9 },   // beta: Larry's Build Board
    workshop: { x: (L.workshop || L.shop).x * 0.85, z: (L.workshop || L.shop).z * 0.85 },   // beta: machines level at the Workshop
  };
  L.pads.forEach((p, i) => { const u = unit(p); pts[`pad${i}`] = { x: p.x + u.x * 1.8, z: p.z + u.z * 1.8 }; });
  return pts;
}

// ------------------------------------------------------------------------------------------------ one run
function simulate(D, P, S, seed) {
  const rng = mulberry32(seed);
  const PTS = standPoints(D);
  const walkTime = (a, b) => (Math.hypot(PTS[a].x - PTS[b].x, PTS[a].z - PTS[b].z) * 1.12) / P.walkSpeed;
  const st = { gold: 0, shards: 0, cards: [], equipped: [], machines: [], stock: [], levels: {}, built: new Set(), building: null, buildUntil: 0, pads: new Set(), nextUid: 1, tier: 1, layer: 0, phase: 'intact', hp: 0, maxHp: 0 };
  let L = layerDef(D, 1, 0);
  st.hp = st.maxHp = L.hp;
  const M = {};
  const stamp = (k, t) => { if (M[k] == null) M[k] = t; };
  const layers = [];
  let rec = null;
  let mods = modsFn(D, st.cards, st.equipped);
  const refreshMods = () => { mods = modsFn(D, st.cards, st.equipped); };
  let t = 0;
  let riseUntil = 0;
  let swingCounter = 0;
  let nextSwing = 0;
  const echoes = [];
  const agenda = [];
  let current = null;
  let where = 'spawn';
  let earned = { gold: 0, shards: 0 };
  let minUpgradeCost = Infinity;
  const recomputeMinCost = () => { minUpgradeCost = Math.min(Infinity, ...st.cards.map((c) => cardUpgradeCost(D, c) ?? Infinity)); };
  const sched = (dur, run, label) => agenda.push({ dur, run, label });
  const goTo = (dest) => { const w = walkTime(where, dest); where = dest; return w; };

  function newLayerRec() { rec = { tier: st.tier, layer: st.layer, name: L.name, maxHp: st.maxHp, start: t, player: 0, machine: 0, vein: 0, echo: 0, swings: 0, weakHits: 0, shatters: 0, breakT: null, machines: st.machines.length }; layers.push(rec); }
  const depth = () => depthOf(D, st.tier, st.layer);
  function checkUnlocks() { for (const type of D.MACHINE_ORDER) if (machineUnlocked(D, type, st.tier, st.layer)) stamp(`unlock_${type}`, t); }

  function deal(amount, source) {
    if (st.phase !== 'intact' || !(amount > 0)) return 0;
    const dealt = Math.min(amount, st.hp);
    st.hp -= dealt;
    const sh = dealt * L.shardsPerHp * mods.shardMult;
    st.shards += sh; earned.shards += sh;
    rec[source] += dealt;
    if (st.hp <= 1e-9) breakLayer();
    return dealt;
  }
  function rollChest() {
    const cards = [];
    if (L.isCore && st.tier === 1) cards.push({ id: 'heart_of_vault', level: 1 });
    while (cards.length < 1) {   // one card per chest
      const w = L.drops;
      const total = Object.values(w).reduce((a, b) => a + b, 0);
      let r = rng() * total, rar = 'common';
      for (const [k, v] of Object.entries(w)) { if ((r -= v) <= 0) { rar = k; break; } }
      const pool = Object.entries(D.CARDS).filter(([, d]) => d.rarity === rar && !d.coreOnly).map(([id]) => id);
      cards.push({ id: pool[Math.floor(rng() * pool.length)] || 'heavy_head', level: 1 });
    }
    return { cards, gold: L.chestGold };
  }
  let chest = null;
  let coreSnap = null;
  const equippedUpgradeLeft = () => st.cards.filter((c) => st.equipped.includes(c.uid)).reduce((a, c) => a + (c.level < D.MAX_CARD_LEVEL ? D.RARITIES[D.CARDS[c.id].rarity].upgradeCost.slice(c.level - 1).reduce((x, y) => x + y, 0) : 0), 0);
  function breakLayer() {
    st.phase = 'broken';
    st.hp = 0;
    rec.breakT = t;
    rec.machinesAtBreak = st.machines.length;
    rec.dpsPlayer = playerDps(D, mods, P); rec.dpsMachine = machineDps(D, st.machines, mods);
    rec.dpsTotal = totalDps(D, mods, st.machines, P, st.maxHp);
    if (L.isCore && st.tier === 1 && !coreSnap) coreSnap = { gold: st.gold, shards: st.shards, earnedGold: earned.gold, earnedShards: earned.shards, equippedUpgradeCostLeft: equippedUpgradeLeft() };
    if (S.stopAfterLayer != null && st.tier === 1 && st.layer === S.stopAfterLayer) M.done = true;
    const first = M.firstBreak == null;
    chest = first ? { cards: D.FIRST_CHEST.cards.map((c) => ({ ...c })), gold: D.FIRST_CHEST.gold } : rollChest();
    st.shards += L.breakShards; earned.shards += L.breakShards;
    stamp('firstBreak', t);
    if (L.isCore) stamp(`coreT${st.tier}`, t);
    // machines may finish the layer while the player is in a menu: finish what they're doing, then go to the chest
    sched(0, () => agenda.unshift({ dur: goTo('chest'), run: openChest, label: 'walk to chest' }), 'notice break');
  }
  function openChest() {
    const gold = Math.round(chest.gold * (mods.goldMult || 1));
    for (const c of chest.cards) st.cards.push({ uid: st.nextUid++, id: c.id, level: c.level || 1 });
    st.gold += gold; earned.gold += gold;
    recomputeMinCost();
    stamp('firstChestOpen', t);
    if (M.cardsFlipped == null) M.cardsFlipped = t + Math.min(P.revealSec, 1.5);
    const coreDone = L.isCore && st.tier >= S.tiers;
    sched(P.revealSec, () => { if (!coreDone) collect(); else M.done = true; }, 'reveal');
  }
  function collect() {
    st.layer++;
    if (st.layer >= D.LAYERS.length) { st.layer = 0; st.tier++; }
    L = layerDef(D, st.tier, st.layer);
    st.phase = 'intact'; st.hp = st.maxHp = st.machines.length || L.isCore ? L.hp : Math.min(L.hp, D.NO_MACHINE_HP_CAP ?? 3000); chest = null;   // layerStartHp
    riseUntil = t + 0.8;
    newLayerRec();
    checkUnlocks();
    planManage(M.firstEquip == null);
  }

  // ---------------------------------------------------------------- management (same strategy as the playtest bot)
  const layerHp = () => st.maxHp;
  function equipBestStep() {
    const best = bestLoadout(D, st.cards, st.machines, P, layerHp());
    const cur = st.equipped.filter((u) => u != null);
    const same = best.uids.length === cur.length && best.uids.every((u) => cur.includes(u));
    if (same) return;
    const changes = best.uids.filter((u) => !cur.includes(u)).length + cur.filter((u) => !best.uids.includes(u)).length;
    sched(P.menuOpenSec + P.clickSec * changes, () => { st.equipped = [...best.uids]; refreshMods(); stamp('firstEquip', t); }, 'equip');
  }
  function forgeStep() {
    if (!S.upgrades || !planUpgrade(D, st.cards, st.machines, st.shards, P, layerHp())) return;
    sched(goTo('forge') + P.menuOpenSec, () => {
      let n = 0;
      for (let p = planUpgrade(D, st.cards, st.machines, st.shards, P, layerHp()); p && n < 8; p = planUpgrade(D, st.cards, st.machines, st.shards, P, layerHp())) {
        const c = st.cards.find((x) => x.uid === p.uid);
        st.shards -= p.cost; c.level++; n++;
        stamp('firstUpgrade', t);
      }
      recomputeMinCost(); refreshMods();
      agenda.unshift({ dur: P.clickSec * n, run: null, label: 'forge clicks' });
    }, 'forge');
  }
  function sell(c) {
    st.cards.splice(st.cards.indexOf(c), 1);
    st.equipped = st.equipped.filter((u) => u !== c.uid);
    const g = cardSellValue(D, c); st.gold += g; earned.gold += g;
    stamp('firstSell', t);
    recomputeMinCost();
  }
  // ---- beta: stations are built at Larry's Build Board (shop → forge → workshop → …) before they can be used
  const STN = (D.STATIONS || []).filter((x) => ['shop', 'forge', 'workshop'].includes(x.id));
  function buildStep() {
    if (!D.STATIONS || st.building) return;
    if (process.env.SIMDBG) console.log(`[sim] t=${t.toFixed(0)} buildStep shards=${st.shards.toFixed(0)} gold=${st.gold} built=${[...st.built]}`);
    const next = STN.find((x) => !st.built.has(x.id));
    if (!next || (next.needs || []).some((n) => !st.built.has(n))) return;
    const c = next.cost || {};
    if ((c.shards || 0) > st.shards || (c.gold || 0) > st.gold) {
      // short on gold: sell spares at the counter if it exists
      if (st.built.has('shop') && (c.gold || 0) > st.gold && spares().length) sched(goTo('shop') + P.menuOpenSec, () => { while ((c.gold || 0) > st.gold && spares().length) sell(spares()[0]); }, 'sell for a build');
      else return;
    }
    sched(goTo('board') + P.menuOpenSec + P.clickSec, () => {
      if (st.building || (c.shards || 0) > st.shards || (c.gold || 0) > st.gold) return;
      st.shards -= c.shards || 0; st.gold -= c.gold || 0;
      st.building = next.id; st.buildUntil = t + next.time;
      stamp(`buildStart_${next.id}`, t);
      if (process.env.SIMDBG) console.log(`[sim] t=${t.toFixed(0)} start ${next.id} shards=${st.shards.toFixed(0)} gold=${st.gold}`);
    }, `build ${next.id}`);
  }
  const has = (id) => !D.STATIONS || st.built.has(id);
  function planManage(tutorial) {
    sched(0, () => {
      buildStep();
      equipBestStep();
      if (has('forge')) forgeStep();
      sched(0, () => {
        equipBestStep();
        sched(0, () => (tutorial ? tutorialShop() : shopAndMachines()), 'shop/machines');
      });
    });
  }
  function spares() { return st.cards.filter((c) => !st.equipped.includes(c.uid)).sort((a, b) => cardSellValue(D, a) - cardSellValue(D, b)); }
  function tutorialShop() {
    if (!S.machines || !has('shop') || !has('workshop')) return backToRock();
    const cost = D.MACHINES.piston.cost;
    sched(goTo('shop') + P.menuOpenSec, () => {
      let clicks = 0;
      for (const c of duplicateCards(st.cards, st.equipped)) { sell(c); clicks = 1; }
      if (!clicks && spares().length) { sell(spares()[0]); clicks++; }
      while (st.gold < cost && spares().length) { sell(spares()[0]); clicks++; }
      if (st.gold < cost && S.pistonPath === 'sell' && st.equipped.length > 1) {
        const cand = st.cards.filter((c) => st.equipped.includes(c.uid) && c.level === 1)
          .map((c) => ({ c, score: bestLoadout(D, st.cards.filter((x) => x !== c), st.machines, P, layerHp()).score })).sort((a, b) => b.score - a.score);
        if (cand.length) { M.forcedSell = cand[0].c.id; sell(cand[0].c); clicks++; refreshMods(); }
      }
      if (st.gold >= cost) {
        st.gold -= cost; st.stock.push('piston'); clicks++;
        stamp('firstMachineBought', t);
        const pad = nearestPad();
        agenda.unshift({ dur: P.clickSec * clicks, run: null }, { dur: goTo(`pad${pad}`) + 0.3, run: () => placeStock(pad) }, { dur: 0, run: () => { equipBestStep(); backToRock(); } });
      } else {
        agenda.unshift({ dur: P.clickSec * clicks, run: () => backToRock() });
      }
    }, 'tutorial shop');
  }
  function freePadCount(used) { return D.STATIONS ? [...st.pads].filter((i) => !used.has(i)).length : D.LAYOUT.pads.filter((p) => !p.cost).length - used.size; }
  function nearestPad() {
    const used = new Set(st.machines.map((m) => m.pad));
    const here = PTS[where];
    return D.LAYOUT.pads.map((p, i) => ({ i, cost: p.cost, d: Math.hypot(PTS[`pad${i}`].x - here.x, PTS[`pad${i}`].z - here.z) })).filter((p) => (D.STATIONS ? st.pads.has(p.i) : !p.cost) && !used.has(p.i)).sort((a, b) => a.d - b.d)[0]?.i ?? null;
  }
  function placeStock(pad) {
    const type = st.stock.shift();
    if (!type || pad == null) return;
    st.machines.push({ uid: st.nextUid++, type, level: 1, tl: st.levels[type] || 1, pad, timer: 0.55, deployUntil: t + 0.95 });
    stamp('firstMachinePlaced', t);
    stamp(`bought_${type}`, t);
    refreshMods();
  }
  function shopAndMachines() {
    if (!S.machines || !has('workshop')) return backToRock();
    // no free pad: build the next pad site when it's unlocked and affordable (beta: every pad but the first is built)
    const sites = D.LAYOUT.pads.map((p, i) => ({ p, i })).filter(({ p, i }) => p.cost && !st.pads.has(i) && (p.unlockDepth || 0) <= (st.tier - 1) * D.LAYERS.length + st.layer);
    const usedNow = new Set(st.machines.map((m) => m.pad));
    if ([...st.pads].every((i) => usedNow.has(i)) && sites.length && st.gold >= sites[0].p.cost * 1.6) {
      const site = sites[0];
      sched(goTo(`pad${site.i}`) + P.menuOpenSec + P.clickSec, () => { if (st.gold >= site.p.cost) { st.gold -= site.p.cost; st.pads.add(site.i); stamp(`pad${site.i}`, t); } }, 'build pad');
    }
    const dupes = duplicateCards(st.cards, st.equipped);
    const used = new Set(st.machines.map((m) => m.pad));
    const best = planMachine(D, { machines: st.machines, tier: st.tier, layer: st.layer, mods, freePads: freePadCount(used) });
    const spareValue = spares().reduce((a, c) => a + cardSellValue(D, c), 0);
    const needGold = best && best.cost > st.gold && best.cost <= st.gold + spareValue;
    if (dupes.length || needGold) {
      sched(goTo('shop') + P.menuOpenSec, () => {
        let clicks = 0;
        for (const c of duplicateCards(st.cards, st.equipped)) { sell(c); clicks = 1; }
        if (needGold) while (st.gold < best.cost && spares().length) { sell(spares()[0]); clicks++; }
        agenda.unshift({ dur: P.clickSec * clicks, run: null });
      }, 'shop');
    }
    sched(0, machineLoop, 'machines');
  }
  function machineLoop() {
    const used = new Set(st.machines.map((m) => m.pad));
    const plan = planMachine(D, { machines: st.machines, tier: st.tier, layer: st.layer, mods, freePads: freePadCount(used), maxCost: st.gold, typeLevels: st.levels });
    if (!plan) return void sched(0, () => { equipBestStep(); backToRock(); });
    if (plan.kind === 'buy') {
      const pad = nearestPad();
      sched(goTo(`pad${pad}`) + P.menuOpenSec + P.clickSec, () => {
        if (st.gold < plan.cost || st.machines.some((m) => m.pad === pad)) return;
        st.gold -= plan.cost; st.stock.push(plan.type); stamp('firstMachineBought', t); placeStock(pad);
      }, 'pad buy');
    } else if (plan.kind === 'level') {
      // beta: one level per machine TYPE, bought at the Machine Workshop (K works anywhere, so no walk)
      sched(P.menuOpenSec + P.clickSec, () => {
        if (st.gold < plan.cost || (st.levels[plan.type] || 1) >= plan.to) return;
        st.gold -= plan.cost; st.levels[plan.type] = plan.to;
        for (const m of st.machines) if (m.type === plan.type) m.tl = plan.to;
      }, 'workshop level');
    }
    sched(0, machineLoop);
  }
  function backToRock() { sched(goTo('mine'), null, 'walk back'); }

  // ---------------------------------------------------------------- main loop
  let tick = 0;
  let nextMidCheck = 0;
  newLayerRec();
  checkUnlocks();
  sched(goTo('mine'), () => { stamp('firstSwing', t); rec.start = t; }, 'walk to rock');
  const dt = 0.05;
  const maxT = S.maxTime ?? 3 * 3600;
  while (t < maxT && !M.done) {
    t += dt;
    if (st.building && t >= st.buildUntil) {
      st.built.add(st.building); stamp(`built_${st.building}`, t);
      if (process.env.SIMDBG) console.log(`[sim] t=${t.toFixed(0)} built ${st.building}`);
      if (st.building === 'workshop') st.pads.add(0);
      st.building = null;
      if (!current && !agenda.length) planManage(false);
    }
    // agenda (the player is busy walking / in menus)
    if (!current && agenda.length) { current = agenda.shift(); current.end = t + current.dur; }
    while (current && t >= current.end) {
      const run = current.run; current = null;
      run?.();
      if (!current && agenda.length) { current = agenda.shift(); current.end = t + current.dur; }
    }
    const damageable = st.phase === 'intact' && t >= riseUntil;
    if (damageable) {
      for (const m of st.machines) {
        if (t < m.deployUntil) continue;
        const ms = m.tl ? typeStats(D, m.type, m.tl) : machineStats(D, m.type, m.level);
        m.timer += dt / (ms.cycle / mods.machineSpeed);
        while (m.timer >= 1 && st.phase === 'intact') { m.timer -= 1; deal(ms.damage * mods.machineDamage, 'machine'); }
      }
      for (let i = echoes.length - 1; i >= 0; i--) if (echoes[i].at <= t) { deal(echoes[i].amount, 'echo'); echoes.splice(i, 1); }
    }
    let busy = !!current || agenda.length > 0;
    if (!busy && damageable && S.midLayer !== false && t >= nextMidCheck) {
      nextMidCheck = t + 15;
      if (st.hp > st.maxHp * 0.25) {
        const up = S.upgrades && planUpgrade(D, st.cards, st.machines, st.shards, P, st.maxHp);
        const used = new Set(st.machines.map((m) => m.pad));
        const mach = S.machines && st.machines.length + st.stock.length > 0 && planMachine(D, { machines: st.machines, tier: st.tier, layer: st.layer, mods, freePads: freePadCount(used), maxCost: st.gold });
        if (up || mach) {
          M.midTrips = (M.midTrips || 0) + 1;
          if (up) { forgeStep(); sched(0, () => equipBestStep()); }
          if (mach) sched(0, machineLoop, 'machines');
          else sched(0, () => backToRock());
          busy = true;
        }
      }
    }
    if (busy || !damageable) { nextSwing = Math.max(nextSwing, t); }
    else {
      while (nextSwing <= t && st.phase === 'intact') {
        swingCounter++; rec.swings++;
        let dmg = D.PLAYER.baseDamage * mods.damageMult;
        if (rng() < mods.critChance) dmg *= mods.critMult;
        const weak = mods.weakSpots > 0 && rng() < weakProb(mods, P);
        if (weak) { dmg *= mods.weakMult; rec.weakHits++; }
        const echo = mods.echoEvery > 0 && swingCounter % mods.echoEvery === 0;
        deal(dmg, 'player');
        if (weak && mods.veinShatter && st.phase === 'intact') {
          // combat.js: a weak hit shatters the REST of the current vein, only if ≤ threshold of it is left
          const V = st.maxHp / D.VEINS_PER_LAYER;
          const done = st.maxHp - st.hp;
          const into = done - Math.floor(done / V + 1e-6) * V;
          const rest = Math.min(st.hp, V - into);
          if (rest > 0 && rest <= V * D.VEIN_SHATTER_THRESHOLD) { rec.shatters++; deal(rest, 'vein'); }
        }
        if (echo) echoes.push({ at: t + 0.14, amount: dmg * mods.echoMult });
        const interval = D.PLAYER.swingInterval / mods.swingSpeed / P.efficiency * (0.94 + 0.12 * rng());
        nextSwing += interval + (weak ? P.weakWalkSec : 0);
      }
    }
    // affordability milestones
    if (M.firstUpgradeAffordable == null && st.shards >= minUpgradeCost) M.firstUpgradeAffordable = t;
    if (M.firstMachineAffordableGold == null && st.gold >= D.MACHINES.piston.cost) M.firstMachineAffordableGold = t;
    if (st.cards.length && (tick++ % 10 === 0)) {
      let spare = null;
      const spareVal = () => {
        if (spare == null) { const keep = bestLoadout(D, st.cards, st.machines, P, st.maxHp).uids; spare = st.cards.filter((c) => !keep.includes(c.uid)).reduce((a, c) => a + cardSellValue(D, c), 0); }
        return spare;
      };
      if (M.firstMachineAffordableSpares == null && st.gold + spareVal() >= D.MACHINES.piston.cost) M.firstMachineAffordableSpares = t;
      for (const type of D.MACHINE_ORDER) {
        if (M[`unlock_${type}`] != null && M[`afford_${type}`] == null && st.gold + spareVal() >= D.MACHINES[type].cost) M[`afford_${type}`] = t;
      }
    }
  }
  const endSnap = coreSnap || { gold: st.gold, shards: st.shards, earnedGold: earned.gold, earnedShards: earned.shards, equippedUpgradeCostLeft: equippedUpgradeLeft() };
  return {
    M, layers, timedOut: !M.done,
    end: { t, ...endSnap, cards: st.cards.length,
      equipped: st.equipped.map((u) => { const c = st.cards.find((x) => x.uid === u); return c ? `${c.id}:L${c.level}` : null; }),
      machines: st.machines.map((m) => `${m.type}:L${m.level}`) },
  };
}

// ------------------------------------------------------------------------------------------------ Monte Carlo
function runMany(D, P, S, n, seed) {
  const runs = [];
  for (let i = 0; i < n; i++) runs.push(simulate(D, P, S, (seed * 100003 + i * 7919) >>> 0));
  return runs;
}
function dist(values) {
  const v = values.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  return { n: v.length, p10: quantile(v, 0.1), med: quantile(v, 0.5), p90: quantile(v, 0.9) };
}
function summarize(D, runs) {
  const get = (k) => dist(runs.map((r) => r.M[k]));
  const out = {
    firstSwing: get('firstSwing'), firstBreak: get('firstBreak'), firstChestOpen: get('firstChestOpen'), cardsFlipped: get('cardsFlipped'),
    firstEquip: get('firstEquip'), firstUpgradeAffordable: get('firstUpgradeAffordable'), firstUpgrade: get('firstUpgrade'),
    firstMachineAffordableGold: get('firstMachineAffordableGold'), firstMachineAffordableSpares: get('firstMachineAffordableSpares'),
    firstMachinePlaced: get('firstMachinePlaced'), core: get('coreT1'),
    machines: {}, forcedSell: runs.filter((r) => r.M.forcedSell).length / runs.length,
    timedOut: runs.filter((r) => r.timedOut).length / runs.length, layers: [], end: {},
  };
  for (const type of D.MACHINE_ORDER) {
    out.machines[type] = { unlock: get(`unlock_${type}`), afford: get(`afford_${type}`), bought: get(`bought_${type}`), boughtShare: runs.filter((r) => r.M[`bought_${type}`] != null).length / runs.length };
  }
  const nL = D.LAYERS.length * STRATEGY.tiers;
  for (let i = 0; i < nL; i++) {
    const recs = runs.map((r) => r.layers[i]).filter((x) => x && x.breakT != null);
    if (!recs.length) continue;
    const r0 = recs[0];
    out.layers.push({
      name: r0.name + (r0.tier > 1 ? ` (tier ${r0.tier})` : ''), hp: r0.maxHp, isCore: !!D.LAYERS[i % D.LAYERS.length].isCore && r0.tier === 1,
      breakAt: dist(recs.map((x) => x.breakT)), duration: dist(recs.map((x) => x.breakT - x.start)),
      machineShare: dist(recs.map((x) => x.machine / x.maxHp)), veinShare: dist(recs.map((x) => x.vein / x.maxHp)),
      swings: dist(recs.map((x) => x.swings)), shatters: dist(recs.map((x) => x.shatters)), machines: dist(recs.map((x) => x.machinesAtBreak ?? x.machines)),
      dpsPlayer: dist(recs.map((x) => x.dpsPlayer)), dpsMachine: dist(recs.map((x) => x.dpsMachine)), dpsTotal: dist(recs.map((x) => x.dpsTotal)),
    });
  }
  for (const k of ['gold', 'shards', 'earnedGold', 'earnedShards', 'equippedUpgradeCostLeft']) out.end[k] = dist(runs.map((r) => r.end[k]));
  const loadouts = new Map();
  for (const r of runs) { const k = [...r.end.equipped].sort().join(' + ') + ' | ' + r.end.machines.join(', '); loadouts.set(k, (loadouts.get(k) || 0) + 1); }
  out.topLoadouts = [...loadouts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, c]) => `${Math.round((100 * c) / runs.length)}%  ${k}`);
  return out;
}

// ------------------------------------------------------------------------------------------------ printing
const pct = (x) => (x == null || !Number.isFinite(x) ? '—' : `${Math.round(x * 100)}%`);
const T3 = (d) => (d && d.n ? `${fmtTime(d.p10).padStart(7)} ${fmtTime(d.med).padStart(7)} ${fmtTime(d.p90).padStart(7)}` : `${'—'.padStart(7)} ${'—'.padStart(7)} ${'—'.padStart(7)}`);
const T1 = (d) => (d && d.n ? fmtTime(d.med).padStart(7) : '—'.padStart(7));
function timeline(D, SS) {
  // SS: { keep: S, sell: S } (either may be missing)
  const paths = Object.keys(SS);
  const main = SS[paths[0]], other = paths[1] ? SS[paths[1]] : null;
  const lines = [];
  lines.push(`${'milestone (game time)'.padEnd(44)} ${`${paths[0]}: p10  median     p90`.padStart(25)}${other ? `  ${(paths[1] + ': median').padStart(14)}` : ''}   target`);
  const row = (label, f, target = '') => lines.push(`${label.padEnd(44)} ${T3(f(main))}${other ? `  ${T1(f(other)).padStart(14)}` : ''}   ${target}`);
  row('first swing', (S) => S.firstSwing);
  row('first break (Shale Crust)', (S) => S.firstBreak);
  row('first chest opened', (S) => S.firstChestOpen);
  row('three cards flipped', (S) => S.cardsFlipped, `≤ ${TARGETS.cardsFlipped} s`);
  row('first equip', (S) => S.firstEquip);
  row('first upgrade done', (S) => S.firstUpgrade, `≤ chest + ${TARGETS.upgradeAfterChest} s`);
  row('Piston affordable without selling a used card', (S) => S.firstMachineAffordableSpares);
  row('first Piston placed', (S) => S.machines.piston.bought, `≤ ${fmtTime(TARGETS.firstPiston)}`);
  for (const type of D.MACHINE_ORDER.slice(1)) {
    const name = D.MACHINES[type].name;
    row(`${name} unlocked`, (S) => S.machines[type].unlock);
    row(`${name} affordable (gold + spares)`, (S) => S.machines[type].afford, `≤ unlock + ${fmtTime(TARGETS.machineAfterUnlock)}`);
    row(`${name} bought (${pct(main.machines[type].boughtShare)} of runs)`, (S) => S.machines[type].bought);
  }
  main.layers.forEach((L, i) => {
    const tgt = L.isCore ? `${fmtTime(TARGETS.core[0])}–${fmtTime(TARGETS.core[1])}` : '';
    row(`${L.name} broken`, (S) => S.layers[i]?.breakAt, tgt);
  });
  return lines.join('\n');
}
function layerTable(S) {
  const lines = [];
  lines.push(`${'layer'.padEnd(22)}     HP  duration (p10 / med / p90)  swings  shatters  machines*  player  machine  total dps  machine %  vein %`);
  S.layers.forEach((L, i) => {
    const tg = TARGETS.layers[i] ? `  (target ${fmtTime(TARGETS.layers[i][0])}–${fmtTime(TARGETS.layers[i][1])})` : '';
    lines.push(`${L.name.padEnd(22)} ${String(L.hp).padStart(6)}  ${`${fmtTime(L.duration.p10)} / ${fmtTime(L.duration.med)} / ${fmtTime(L.duration.p90)}`.padStart(26)}  ${String(Math.round(L.swings.med)).padStart(6)}  ${String(Math.round(L.shatters.med)).padStart(8)}  ${String(Math.round(L.machines.med)).padStart(9)}  ${L.dpsPlayer.med.toFixed(1).padStart(6)}  ${L.dpsMachine.med.toFixed(1).padStart(7)}  ${L.dpsTotal.med.toFixed(1).padStart(9)}  ${pct(L.machineShare.med).padStart(9)}  ${pct(L.veinShare.med).padStart(6)}${tg}`);
  });
  lines.push(`(* machines installed when the layer broke; dps = expected at the break incl. vein shatter in "total")`);
  lines.push(`at the core breach (before its chest): ${Math.round(S.end.shards.med)} shards unspent (earned ${Math.round(S.end.earnedShards.med)}; equipped cards could still absorb ${Math.round(S.end.equippedUpgradeCostLeft.med)}), ${Math.round(S.end.gold.med)} gold unspent (earned ${Math.round(S.end.earnedGold.med)})`);
  lines.push(`final loadouts: ${S.topLoadouts.join('  ·  ')}`);
  return lines.join('\n');
}

// ------------------------------------------------------------------------------------------------ analysis
function flagsFor(D, S, pathName) {
  const flags = [];
  const med = (d) => d?.med;
  const tag = (s) => `[${pathName}] ${s}`;
  if (med(S.cardsFlipped) > TARGETS.cardsFlipped) flags.push(tag(`first chest + three cards flipped at ${fmtTime(med(S.cardsFlipped))} (target ≤ ${TARGETS.cardsFlipped} s)`));
  if (!S.firstUpgrade.n) flags.push(tag('no forge upgrade ever happened'));
  else if (med(S.firstUpgrade) - med(S.firstChestOpen) > TARGETS.upgradeAfterChest) flags.push(tag(`first upgrade ${fmtTime(med(S.firstUpgrade) - med(S.firstChestOpen))} after the first chest (target: right after)`));
  const piston = S.machines.piston?.bought;
  if (!piston?.n || piston.med > TARGETS.firstPiston) flags.push(tag(`first Piston at ${fmtTime(piston?.med)} (target ≤ ${fmtTime(TARGETS.firstPiston)})`));
  for (const type of D.MACHINE_ORDER.slice(1)) {
    const m = S.machines[type];
    if (m.unlock.n && (!m.afford.n || m.afford.med - m.unlock.med > TARGETS.machineAfterUnlock)) flags.push(tag(`${D.MACHINES[type].name} (${D.MACHINES[type].cost}g) affordable ${m.afford.n ? fmtTime(m.afford.med - m.unlock.med) + ' after it unlocks' : 'never'} (target ≤ ${fmtTime(TARGETS.machineAfterUnlock)})`));
  }
  S.layers.forEach((L, i) => {
    const tg = TARGETS.layers[i];
    if (tg && (L.duration.med < tg[0] * 0.95 || L.duration.med > tg[1] * 1.05)) flags.push(tag(`${L.name} takes ${fmtTime(L.duration.med)} (target ${fmtTime(tg[0])}–${fmtTime(tg[1])})`));
  });
  const core = S.layers.find((l) => l.isCore);
  if (!core) flags.push(tag('the Crystal Core was not breached within the simulated time'));
  else {
    if (core.breakAt.med < TARGETS.core[0] * 0.97 || core.breakAt.med > TARGETS.core[1] * 1.03) flags.push(tag(`core breach at ${fmtTime(core.breakAt.med)} (target ${fmtTime(TARGETS.core[0])}–${fmtTime(TARGETS.core[1])})`));
    if (core.machineShare.med < TARGETS.coreMachineShare[0] - 0.02 || core.machineShare.med > TARGETS.coreMachineShare[1] + 0.02) flags.push(tag(`machines deal ${pct(core.machineShare.med)} of the core (target ${pct(TARGETS.coreMachineShare[0])}–${pct(TARGETS.coreMachineShare[1])})`));
  }
  if (S.end.shards.med > TARGETS.unspentShards) flags.push(tag(`${Math.round(S.end.shards.med)} shards unspent at the core breach (target ≤ ${TARGETS.unspentShards})`));
  return flags;
}
const nice = (x) => { const m = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / m / 5) * 5 * m; };
/** One-pass hint: scale each layer's HP by target/actual duration (ignores knock-on effects — re-run to confirm). */
function hpHints(D, S) {
  const out = [];
  S.layers.forEach((L, i) => {
    const tg = TARGETS.layers[i];
    if (!tg || L.name.includes('tier')) return;
    const mid = (tg[0] + tg[1]) / 2;
    const overhead = 8;
    const k = Math.max(0.1, (mid - overhead) / Math.max(1, L.duration.med - overhead));
    if (Math.abs(k - 1) > 0.08) out.push(`LAYERS[${i}].hp ${D.LAYERS[i].hp} → ~${nice(D.LAYERS[i].hp * k)} (median ${fmtTime(L.duration.med)} → target ~${fmtTime(mid)})`);
  });
  return out;
}

// ------------------------------------------------------------------------------------------------ main
const t0 = Date.now();
const out = { args: { runs: RUNS, seed: SEED, player: PLAYER, paths: PATHS, config: CONFIG_PATH, sets: SETS }, warnings, paths: {} };
console.log(`BEDROCK VAULT balance sim — ${RUNS} runs per path · player: weak-spot accuracy ${PLAYER.accuracy}, swing efficiency ${PLAYER.efficiency}, ${PLAYER.weakWalkSec}s repositioning per weak hit, menus ${PLAYER.menuOpenSec}s + ${PLAYER.clickSec}s/click, chest reveal ${PLAYER.revealSec}s, walking ${PLAYER.walkSpeed} m/s`);
console.log(`data: src/core/data.js${CONFIG_PATH ? ` + ${CONFIG_PATH}` : ''}${SETS.length ? ` + ${SETS.join(' ')}` : ''}`);
console.log('paths: keep = keep Heavy Head + Fault Finder, buy the Piston when gold allows · sell = sell a useful card after the first chest to buy it at once');
for (const w of warnings) console.log(`WARNING: ${w}`);
console.log('');
const SS = {};
for (const p of PATHS) SS[p] = summarize(DATA, runMany(DATA, PLAYER, { ...STRATEGY, pistonPath: p }, RUNS, SEED));
console.log(timeline(DATA, SS));
for (const p of PATHS) {
  console.log(`\n-- ${p} path --`);
  console.log(layerTable(SS[p]));
  out.paths[p] = SS[p];
}
const n2 = Math.max(60, Math.round(RUNS / 4));
const coreMed = (rr) => dist(rr.map((r) => r.M.coreT1)).med;
const P0 = PATHS[0];
const whatIf = {
  strategy: SS[P0].layers.find((l) => l.isCore)?.breakAt.med,
  noMachines: coreMed(runMany(DATA, PLAYER, { ...STRATEGY, pistonPath: P0, machines: false }, n2, SEED + 1)),
  noUpgrades: coreMed(runMany(DATA, PLAYER, { ...STRATEGY, pistonPath: P0, upgrades: false }, n2, SEED + 2)),
  sloppy: coreMed(runMany(DATA, { ...PLAYER, accuracy: 0.5, efficiency: 0.8 }, { ...STRATEGY, pistonPath: P0 }, n2, SEED + 3)),
  sharp: coreMed(runMany(DATA, { ...PLAYER, accuracy: 0.95, efficiency: 0.98, weakWalkSec: 0.2 }, { ...STRATEGY, pistonPath: P0 }, n2, SEED + 4)),
};
out.whatIf = whatIf;
console.log(`\ncore breach (median, ${P0} path): ${fmtTime(whatIf.strategy)} · without machines ${fmtTime(whatIf.noMachines)} · without forge upgrades ${fmtTime(whatIf.noUpgrades)} · sloppy player (50% weak, 80% cadence) ${fmtTime(whatIf.sloppy)} · sharp player (95% weak, 98% cadence) ${fmtTime(whatIf.sharp)}`);
const flags = PATHS.flatMap((p) => flagsFor(DATA, SS[p], p));
if (whatIf.noMachines < whatIf.strategy * 0.97) flags.push(`buying machines makes the core slower (${fmtTime(whatIf.strategy)} vs ${fmtTime(whatIf.noMachines)} without)`);
if (whatIf.noUpgrades < whatIf.strategy * 1.1) flags.push(`forge upgrades barely matter (${fmtTime(whatIf.noUpgrades)} without vs ${fmtTime(whatIf.strategy)} with)`);
out.flags = flags;
console.log('\n== flags vs design targets ==');
for (const f of flags) console.log(`  ⚑ ${f}`);
if (!flags.length) console.log('  none — all targets met');
const hints = hpHints(DATA, SS[P0]);
out.hints = hints;
if (hints.length) { console.log(`\n== HP hints (${P0} path, one pass — re-run to confirm) ==`); for (const h of hints) console.log(`  → ${h}`); }

const jsonPath = opt('json', path.join(ROOT, 'playtest-output', 'balance.json'));
try { fs.mkdirSync(path.dirname(jsonPath), { recursive: true }); fs.writeFileSync(jsonPath, JSON.stringify(out, null, 2)); console.log(`\n(${((Date.now() - t0) / 1000).toFixed(1)} s — full results in ${path.relative(process.cwd(), jsonPath)})`); } catch { /* ignore */ }
