#!/usr/bin/env node
// BEDROCK VAULT — progression / balance simulator. OWNER: agent 6 (integration & playtest).
//
//   node tests/balance-sim.mjs [--runs 400] [--seed 1] [--accuracy 0.85] [--efficiency 0.92] [--weak-walk 0.35]
//                              [--menu 1.5] [--click 0.8] [--reveal 2.5] [--no-force-machine] [--tiers 1|2]
//                              [--set LAYERS.1.hp=3000 --set MACHINES.piston.cost=40 ...] [--no-suggest] [--quick]
//                              [--layer-targets 150,330,570]   (tuner: median seconds for layers 2,3,4)
//                              [--json playtest-output/balance.json]
//
// Pure Node. Imports src/core/data.js (balance numbers) and src/cards/effects.js (modifier merge rules), re-implements
// the combat formulas (src/core/combat.js), machine timing (src/economy/machines.js) and chest drops
// (src/rock/drops.js: rarity weights from LAYERS[].drops, FIRST_CHEST fixed, tier-1 core guarantees heart_of_vault),
// and Monte-Carlos a parameterized human player who follows the same strategy as the playtest bot (tests/lib/model.mjs):
// equip the best loadout, upgrade the best card per shard, sell duplicates, buy/upgrade the best machine per gold,
// and (like the objectives) sell spares to afford a Piston before layer 2. Walking and menu time is charged; machines
// keep working meanwhile. Prints p10/median/p90 milestone times vs the pacing targets, flags problems, and searches
// for concrete data.js number changes.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  normalizeData, layerDef, computeMods, bestLoadout, planUpgrade, planMachine, duplicateCards, cardSellValue,
  cardUpgradeCost, machineStats, machineUnlocked, playerDps, machineDps, weakProb, DEFAULT_PLAYER, mulberry32, quantile, fmtTime,
} from './lib/model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i !== -1 && argv[i + 1] != null ? argv[i + 1] : d; };
const opts = (n) => argv.reduce((a, v, i) => (v === `--${n}` && argv[i + 1] ? [...a, argv[i + 1]] : a), []);
if (flag('help') || flag('h')) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 17).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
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
const STRATEGY = { forceEarlyMachine: !flag('no-force-machine'), machines: !flag('no-machines'), upgrades: !flag('no-upgrades'), tiers: Number(opt('tiers', 1)) };
const TARGETS = { cardsFlipped: 60, upgradeAfterChest: 60, machineAfterChest: 90, coreMin: 15 * 60, coreMax: 25 * 60, coreIdeal: 20 * 60 };

// ------------------------------------------------------------------------------------------------ load data
const dataMod = await import(pathToFileURL(path.join(ROOT, 'src/core/data.js')).href);
const BASE = normalizeData(dataMod);
const warnings = [];
let effects = null;
try { effects = await import(pathToFileURL(path.join(ROOT, 'src/cards/effects.js')).href); } catch (err) {
  warnings.push(`src/cards/effects.js could not be imported in Node (${String(err.message).split('\n')[0]}) — using the mirror in tests/lib/model.mjs`);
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
const SETS = opts('set');
const DATA = applySets(JSON.parse(JSON.stringify(BASE)), SETS);
const cardsOverridden = SETS.some((s) => s.startsWith('CARDS.'));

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
  };
  L.pads.forEach((p, i) => { const u = unit(p); pts[`pad${i}`] = { x: p.x + u.x * 1.8, z: p.z + u.z * 1.8 }; });
  return pts;
}

// ------------------------------------------------------------------------------------------------ one run
function simulate(D, P, S, seed) {
  const rng = mulberry32(seed);
  const PTS = standPoints(D);
  const walkTime = (a, b) => (Math.hypot(PTS[a].x - PTS[b].x, PTS[a].z - PTS[b].z) * 1.12) / P.walkSpeed;
  const st = { gold: 0, shards: 0, cards: [], equipped: [], machines: [], stock: [], nextUid: 1, tier: 1, layer: 0, phase: 'intact', hp: 0, maxHp: 0 };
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

  function newLayerRec() { rec = { tier: st.tier, layer: st.layer, name: L.name, maxHp: st.maxHp, start: t, player: 0, machine: 0, vein: 0, echo: 0, swings: 0, weakHits: 0, breakT: null, machines: st.machines.length, dpsPlayer: playerDps(D, mods, P, st.maxHp), dpsMachine: machineDps(D, st.machines, mods) }; layers.push(rec); }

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
    while (cards.length < 3) {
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
    rec.dpsPlayer = playerDps(D, mods, P, st.maxHp); rec.dpsMachine = machineDps(D, st.machines, mods);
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
    st.phase = 'intact'; st.hp = st.maxHp = L.hp; chest = null;
    riseUntil = t + 0.8;
    newLayerRec();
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
  function planManage(tutorial) {
    sched(0, () => {
      equipBestStep();
      forgeStep();
      sched(0, () => {
        equipBestStep();
        sched(0, () => (tutorial ? tutorialShop() : shopAndMachines()), 'shop/machines');
      });
    });
  }
  function spares() { return st.cards.filter((c) => !st.equipped.includes(c.uid)).sort((a, b) => cardSellValue(D, a) - cardSellValue(D, b)); }
  function tutorialShop() {
    if (!S.machines) return backToRock();
    const cost = D.MACHINES.piston.cost;
    sched(goTo('shop') + P.menuOpenSec, () => {
      let clicks = 0;
      for (const c of duplicateCards(st.cards, st.equipped)) { sell(c); clicks = 1; }
      if (!clicks && spares().length) { sell(spares()[0]); clicks++; }
      while (st.gold < cost && spares().length) { sell(spares()[0]); clicks++; }
      if (st.gold < cost && S.forceEarlyMachine && st.equipped.length > 1) {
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
  function nearestPad() {
    const used = new Set(st.machines.map((m) => m.pad));
    const here = PTS[where];
    return D.LAYOUT.pads.map((p, i) => ({ i, d: Math.hypot(PTS[`pad${i}`].x - here.x, PTS[`pad${i}`].z - here.z) })).filter((p) => !used.has(p.i)).sort((a, b) => a.d - b.d)[0]?.i ?? null;
  }
  function placeStock(pad) {
    const type = st.stock.shift();
    if (!type || pad == null) return;
    st.machines.push({ uid: st.nextUid++, type, level: 1, pad, timer: rng() });
    stamp('firstMachinePlaced', t);
    refreshMods();
  }
  function shopAndMachines() {
    if (!S.machines) return backToRock();
    const dupes = duplicateCards(st.cards, st.equipped);
    const used = new Set(st.machines.map((m) => m.pad));
    const best = planMachine(D, { machines: st.machines, tier: st.tier, layer: st.layer, mods, freePads: D.LAYOUT.pads.length - used.size });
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
    const plan = planMachine(D, { machines: st.machines, tier: st.tier, layer: st.layer, mods, freePads: D.LAYOUT.pads.length - used.size, maxCost: st.gold });
    if (!plan) return void sched(0, () => { equipBestStep(); backToRock(); });
    if (plan.kind === 'buy') {
      const pad = nearestPad();
      sched(goTo(`pad${pad}`) + P.menuOpenSec + P.clickSec, () => {
        if (st.gold < plan.cost) return;
        st.gold -= plan.cost; st.stock.push(plan.type); stamp('firstMachineBought', t); placeStock(pad);
      }, 'pad buy');
    } else {
      const m = st.machines.find((x) => x.uid === plan.uid);
      sched(goTo(`pad${m.pad}`) + P.menuOpenSec + P.clickSec, () => { if (st.gold >= plan.cost) { st.gold -= plan.cost; m.level++; } }, 'pad upgrade');
    }
    sched(0, machineLoop);
  }
  function backToRock() { sched(goTo('mine'), null, 'walk back'); }

  // ---------------------------------------------------------------- main loop
  newLayerRec();
  sched(goTo('mine'), () => { stamp('firstSwing', t); rec.start = t; }, 'walk to rock');
  const dt = 0.05;
  const maxT = S.maxTime ?? 3 * 3600;
  while (t < maxT && !M.done) {
    t += dt;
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
        const ms = machineStats(D, m.type, m.level);
        m.timer += dt / (ms.cycle / mods.machineSpeed);
        while (m.timer >= 1 && st.phase === 'intact') { m.timer -= 1; deal(ms.damage * mods.machineDamage, 'machine'); }
      }
      for (let i = echoes.length - 1; i >= 0; i--) if (echoes[i].at <= t) { deal(echoes[i].amount, 'echo'); echoes.splice(i, 1); }
    }
    const busy = !!current || agenda.length > 0;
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
        if (weak && mods.veinShatter && st.phase === 'intact') deal(D.SIM_VEIN_SWING_MULT != null ? D.PLAYER.baseDamage * mods.damageMult * D.SIM_VEIN_SWING_MULT : st.maxHp / D.VEINS_PER_LAYER, 'vein');
        if (echo) echoes.push({ at: t + 0.14, amount: dmg * mods.echoMult });
        const interval = D.PLAYER.swingInterval / mods.swingSpeed / P.efficiency * (0.94 + 0.12 * rng());
        nextSwing += interval + (weak ? P.weakWalkSec : 0);
      }
    }
    // affordability milestones
    if (M.firstUpgradeAffordable == null && st.shards >= minUpgradeCost) M.firstUpgradeAffordable = t;
    if (M.firstMachineAffordableGold == null && st.gold >= D.MACHINES.piston.cost) M.firstMachineAffordableGold = t;
    if (M.firstMachineAffordableSpares == null && st.cards.length) {
      const keep = bestLoadout(D, st.cards, st.machines, P, st.maxHp).uids;
      const val = st.cards.filter((c) => !keep.includes(c.uid)).reduce((a, c) => a + cardSellValue(D, c), 0);
      if (st.gold + val >= D.MACHINES.piston.cost) M.firstMachineAffordableSpares = t;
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
    forcedSell: runs.filter((r) => r.M.forcedSell).length / runs.length,
    timedOut: runs.filter((r) => r.timedOut).length / runs.length,
    layers: [], end: {},
  };
  const nL = D.LAYERS.length * STRATEGY.tiers;
  for (let i = 0; i < nL; i++) {
    const recs = runs.map((r) => r.layers[i]).filter((x) => x && x.breakT != null);
    if (!recs.length) continue;
    const r0 = recs[0];
    out.layers.push({
      name: r0.name + (r0.tier > 1 ? ` (tier ${r0.tier})` : ''), hp: r0.maxHp,
      breakAt: dist(recs.map((x) => x.breakT)), duration: dist(recs.map((x) => x.breakT - x.start)),
      machineShare: dist(recs.map((x) => x.machine / x.maxHp)), veinShare: dist(recs.map((x) => x.vein / x.maxHp)),
      swings: dist(recs.map((x) => x.swings)), machines: dist(recs.map((x) => x.machinesAtBreak ?? x.machines)),
      dpsPlayer: dist(recs.map((x) => x.dpsPlayer)), dpsMachine: dist(recs.map((x) => x.dpsMachine)),
    });
  }
  for (const k of ['gold', 'shards', 'earnedGold', 'earnedShards', 'equippedUpgradeCostLeft']) out.end[k] = dist(runs.map((r) => r.end[k]));
  const loadouts = new Map();
  for (const r of runs) { const k = [...r.end.equipped].sort().join(' + ') + ' | ' + r.end.machines.join(', '); loadouts.set(k, (loadouts.get(k) || 0) + 1); }
  out.topLoadouts = [...loadouts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, c]) => `${Math.round((100 * c) / runs.length)}%  ${k}`);
  return out;
}

// ------------------------------------------------------------------------------------------------ printing
const T = (d) => (d && d.n ? `${fmtTime(d.p10).padStart(7)}  ${fmtTime(d.med).padStart(7)}  ${fmtTime(d.p90).padStart(7)}` : '      —        —        —');
const pct = (x) => `${Math.round(x * 100)}%`;
function printSummary(S, title) {
  const lines = [];
  lines.push(title, '');
  lines.push(`${'milestone'.padEnd(46)}     p10   median      p90   target`);
  const row = (label, d, target = '') => lines.push(`${label.padEnd(46)} ${T(d)}   ${target}`);
  row('first swing (walk to the rock)', S.firstSwing);
  row('first break (Shale Crust)', S.firstBreak);
  row('first chest opened', S.firstChestOpen);
  row('three cards flipped', S.cardsFlipped, `≤ ${TARGETS.cardsFlipped} s`);
  row('first equip', S.firstEquip);
  row('first upgrade affordable (shards)', S.firstUpgradeAffordable);
  row('first upgrade done', S.firstUpgrade, 'shortly after the chest');
  row('first machine affordable (gold only)', S.firstMachineAffordableGold);
  row('first machine affordable (gold + spare cards)', S.firstMachineAffordableSpares);
  row('first machine placed', S.firstMachinePlaced, 'shortly after the chest');
  for (const L of S.layers) row(`${L.name} broken`, L.breakAt, L.name.startsWith('Crystal Core') && !L.name.includes('tier') ? '15–25 min' : '');
  lines.push('');
  lines.push(`${'layer'.padEnd(26)}     HP  duration(med)  swings  machines* player dps  machine dps  machine %  vein %`);
  for (const L of S.layers) {
    lines.push(`${L.name.padEnd(26)} ${String(L.hp).padStart(6)}  ${fmtTime(L.duration.med).padStart(12)}  ${String(Math.round(L.swings.med)).padStart(6)}  ${String(Math.round(L.machines.med)).padStart(8)}  ${L.dpsPlayer.med.toFixed(1).padStart(10)}  ${L.dpsMachine.med.toFixed(1).padStart(11)}  ${pct(L.machineShare.med).padStart(9)}  ${pct(L.veinShare.med).padStart(6)}`);
  }
  lines.push('');
  lines.push(`when the Crystal Core breaks (before its chest): gold ${Math.round(S.end.gold.med)} unspent (earned ${Math.round(S.end.earnedGold.med)}), shards ${Math.round(S.end.shards.med)} unspent (earned ${Math.round(S.end.earnedShards.med)}); equipped cards still upgradeable for ${Math.round(S.end.equippedUpgradeCostLeft.med)} shards`);
  lines.push(`runs that had to sell an equipped card for the first Piston: ${pct(S.forcedSell)}${S.timedOut ? `; runs that never finished: ${pct(S.timedOut)}` : ''}`);
  lines.push(`final loadouts: ${S.topLoadouts.join('  ·  ')}`);
  lines.push('(* machines installed when the layer broke; dps = expected at the break; duration includes the management trip at its start)');
  return lines.join('\n');
}

// ------------------------------------------------------------------------------------------------ analysis
function flagsFor(D, S) {
  const flags = [];
  const med = (d) => d?.med;
  if (med(S.cardsFlipped) > TARGETS.cardsFlipped) flags.push(`First chest + three cards flipped takes ${fmtTime(med(S.cardsFlipped))} (target ≤ ${TARGETS.cardsFlipped} s).`);
  if (med(S.firstUpgrade) - med(S.firstChestOpen) > TARGETS.upgradeAfterChest) flags.push(`First upgrade comes ${fmtTime(med(S.firstUpgrade) - med(S.firstChestOpen))} after the first chest (target: shortly after).`);
  if (S.firstUpgrade.n === 0) flags.push('No upgrade ever happened.');
  if (med(S.firstMachinePlaced) - med(S.firstChestOpen) > TARGETS.machineAfterChest) flags.push(`First machine comes ${fmtTime(med(S.firstMachinePlaced) - med(S.firstChestOpen))} after the first chest (target: shortly after).`);
  if (S.forcedSell > 0.5) {
    const fc = D.FIRST_CHEST;
    flags.push(`The first Piston (${D.MACHINES.piston.cost}g) is unaffordable from the first chest (${fc.gold}g) + its spare card: ${pct(S.forcedSell)} of runs must sell an equipped card (usually Fault Finder) to follow the objective "buy a Piston Hammer".`);
  }
  const core = S.layers.find((l) => l.name === D.LAYERS[D.LAYERS.length - 1].name);
  if (core) {
    if (core.breakAt.med < TARGETS.coreMin) flags.push(`Crystal Core breached after ${fmtTime(core.breakAt.med)} — far below the 15–25 min session target.`);
    if (core.breakAt.med > TARGETS.coreMax) flags.push(`Crystal Core breached after ${fmtTime(core.breakAt.med)} — above the 15–25 min session target.`);
  } else flags.push('The Crystal Core was not breached within the simulated time.');
  S.layers.forEach((L, i) => { if (i >= 1 && L.machineShare.med < (i === 1 ? 0.1 : 0.15) && !L.name.includes('tier')) flags.push(`${L.name}: machines deal only ${pct(L.machineShare.med)} of the HP — automation barely matters there.`); });
  for (const L of S.layers) if (L.veinShare.med > 0.3) flags.push(`${L.name}: vein shatter deals ${pct(L.veinShare.med)} of the layer HP (${Math.round(L.swings.med)} swings) — Fault Finder L3 trivializes layers regardless of HP.`);
  if (S.end.shards.med > 2 * Math.max(60, S.end.equippedUpgradeCostLeft.med)) flags.push(`Shard surplus: ${Math.round(S.end.shards.med)} shards unspent at the end with only ${Math.round(S.end.equippedUpgradeCostLeft.med)} worth of upgrades left on the equipped cards.`);
  if (S.end.gold.med > 300) flags.push(`Gold surplus: ${Math.round(S.end.gold.med)} gold unspent at the end (nothing left to buy).`);
  // static checks
  if (D.SIM_VEIN_SWING_MULT == null && Object.values(D.CARDS).some((c) => c.levels.some((l) => l.veinShatter))) {
    const ff = D.CARDS.fault_finder?.levels?.[2];
    if (ff?.veinShatter) flags.push(`Static: veinShatter removes maxHp/${D.VEINS_PER_LAYER} per weak-spot hit, so with ${Math.round(100 * PLAYER.accuracy)}% weak-spot accuracy any layer of any tier falls in ~${Math.ceil(D.VEINS_PER_LAYER / PLAYER.accuracy)} swings once Fault Finder reaches L3 (cost ${D.RARITIES.rare.upgradeCost.reduce((a, b) => a + b, 0)} shards).`);
  }
  return flags;
}

const nice = (x) => { const m = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / m / 5) * 5 * m; };
// ------------------------------------------------------------------------------------------------ tuner
const LAYER_TARGETS = [null, ...String(opt('layer-targets', '150,330,570')).split(',').map(Number)]; // median s per layer 2..4 (collect → break)
function median(values) { return quantile(values.slice().sort((a, b) => a - b), 0.5); }
function layerDuration(D, i, runs) {
  const rr = runMany(D, PLAYER, { ...STRATEGY, tiers: 1, stopAfterLayer: i, maxTime: 3 * 3600 }, runs, 777);
  return median(rr.map((r) => { const L = r.layers[i]; return L && L.breakT != null ? L.breakT - L.start : 3 * 3600; }));
}
/** Per-layer HP so each layer's median duration hits its target; shard yield per layer is held at `yields[i]`. */
function fitHp(D, i, target, yieldShards, runs) {
  const setHp = (hp) => { D.LAYERS[i].hp = hp; D.LAYERS[i].shardsPerHp = yieldShards / hp; };
  let lo = 20, hi = 2e6;
  for (let it = 0; it < 22; it++) {
    const hp = Math.sqrt(lo * hi);
    setHp(Math.round(hp));
    const d = layerDuration(D, i, runs);
    if (Math.abs(d - target) / target < 0.03) break;
    if (d < target) lo = hp; else hi = hp;
  }
  setHp(nice(D.LAYERS[i].hp));
  D.LAYERS[i].shardsPerHp = Math.round((yieldShards / D.LAYERS[i].hp) * 1e5) / 1e5;
}
function tune(D0) {
  const D = JSON.parse(JSON.stringify(D0));
  const notes = [];
  const runs = QUICK ? 40 : 80;
  // 1. the first Piston must be affordable from the first chest + its spare card
  const fc = D.FIRST_CHEST.cards.map((c, i) => ({ ...c, uid: i + 1 }));
  const keep = bestLoadout(D, fc, [], PLAYER, D.LAYERS[1].hp).uids;
  const spareVal = fc.filter((c) => !keep.includes(c.uid)).reduce((a, c) => a + cardSellValue(D, c), 0);
  if (D.FIRST_CHEST.gold + spareVal < D.MACHINES.piston.cost) {
    const want = D.MACHINES.piston.cost - spareVal;
    notes.push(`FIRST_CHEST.gold: ${D.FIRST_CHEST.gold} → ${want}  (+ selling the spare ${fc.filter((c) => !keep.includes(c.uid)).map((c) => D.CARDS[c.id].name).join('/')} = exactly one ${D.MACHINES.piston.cost}g Piston, so nobody sells their best card)`);
    D.FIRST_CHEST.gold = want;
  }
  // 2. vein shatter must not scale with layer HP
  if (Object.values(D.CARDS).some((c) => c.levels.some((l) => l.veinShatter))) {
    D.SIM_VEIN_SWING_MULT = 3;
    notes.push(`veinShatter (Fault Finder L3): deal a flat bonus of 3 × (baseDamage × damageMult) per weak hit instead of maxHp/${D.VEINS_PER_LAYER} — src/core/combat.js (lead). As is, ~${Math.ceil(D.VEINS_PER_LAYER / PLAYER.accuracy)} weak hits break ANY layer, which makes HP tuning meaningless once FF L3 drops`);
  }
  // 3. iterate: fit HP per layer to the duration targets, then fix the gold / shard economies
  const yields = D0.LAYERS.map((L) => L.hp * L.shardsPerHp);
  let goldK = 1, shardK = 1;
  let S = null;
  for (let iter = 0; iter < 6; iter++) {
    D.LAYERS.forEach((L, i) => { if (i > 0) L.chestGold = Math.round(D0.LAYERS[i].chestGold * goldK); });
    for (let i = 1; i < D.LAYERS.length; i++) fitHp(D, i, LAYER_TARGETS[i] ?? 300, yields[i] * shardK, runs);
    S = summarize(D, runMany(D, PLAYER, { ...STRATEGY, tiers: 1 }, runs * 2, SEED + 20 + iter));
    const coreL = S.layers[D.LAYERS.length - 1];
    let changed = false;
    if (coreL && coreL.machineShare.med < 0.25 && goldK < 8) { goldK *= 1.4; changed = true; }
    else if (coreL && coreL.machineShare.med > 0.5 && goldK > 0.5) { goldK /= 1.3; changed = true; }
    if (S.end.shards.med > 100 && shardK > 0.3) { shardK *= 0.75; changed = true; }
    else if (S.end.equippedUpgradeCostLeft.med > 200 && S.end.shards.med < 40) { shardK *= 1.25; changed = true; }
    process.stdout.write(`  iteration ${iter + 1}: hp ${D.LAYERS.map((L) => L.hp).join('/')}, chest gold ×${goldK.toFixed(2)}, shard yield ×${shardK.toFixed(2)} → core ${fmtTime(coreL?.breakAt.med)}, machines ${pct(coreL?.machineShare.med ?? 0)} of the core, ${Math.round(S.end.shards.med)} shards / ${Math.round(S.end.gold.med)} gold left\n`);
    if (!changed) break;
  }
  S = summarize(D, runMany(D, PLAYER, { ...STRATEGY, tiers: 1 }, QUICK ? 120 : 300, SEED + 99));
  notes.push(`LAYERS hp: ${D0.LAYERS.map((L) => L.hp).join(' / ')} → ${D.LAYERS.map((L) => L.hp).join(' / ')}  (median layer times ≈ ${LAYER_TARGETS.slice(1).map((x) => fmtTime(x)).join(' / ')} after the 14 s first layer)`);
  notes.push(`LAYERS shardsPerHp: ${D0.LAYERS.map((L) => L.shardsPerHp).join(' / ')} → ${D.LAYERS.map((L) => L.shardsPerHp).join(' / ')}  (shards from mining per layer ×${shardK.toFixed(2)} of today's ${yields.slice(1).map((y) => Math.round(y)).join('/')})`);
  if (goldK !== 1) notes.push(`LAYERS chestGold: ${D0.LAYERS.map((L) => L.chestGold).join(' / ')} → ${D.LAYERS.map((L) => L.chestGold).join(' / ')}  (so machines carry ~25–50% of the core)`);
  return { D, S, notes };
}

// ------------------------------------------------------------------------------------------------ main
const t0 = Date.now();
const out = { args: { runs: RUNS, seed: SEED, player: PLAYER, strategy: STRATEGY, sets: SETS }, warnings };
console.log(`BEDROCK VAULT balance sim — ${RUNS} runs · player: weak-spot accuracy ${PLAYER.accuracy}, swing efficiency ${PLAYER.efficiency}, ${PLAYER.weakWalkSec}s repositioning per weak hit, menus ${PLAYER.menuOpenSec}s + ${PLAYER.clickSec}s/click, chest reveal ${PLAYER.revealSec}s, walking ${PLAYER.walkSpeed} m/s`);
if (SETS.length) console.log(`overrides: ${SETS.join('  ')}`);
for (const w of warnings) console.log(`WARNING: ${w}`);
console.log('');

const runs = runMany(DATA, PLAYER, { ...STRATEGY }, RUNS, SEED);
const S = summarize(DATA, runs);
out.summary = S;
console.log(printSummary(S, `== current data.js${SETS.length ? ' (+ overrides)' : ''} ==`));

// what-if: how much do upgrades / machines matter?
const n2 = Math.max(60, Math.round(RUNS / 4));
const core = (rr) => dist(rr.map((r) => r.M.coreT1)).med;
const whatIf = {
  greedy: core(runs),
  noMachines: core(runMany(DATA, PLAYER, { ...STRATEGY, machines: false }, n2, SEED + 1)),
  noUpgrades: core(runMany(DATA, PLAYER, { ...STRATEGY, upgrades: false }, n2, SEED + 2)),
  sloppy: core(runMany(DATA, { ...PLAYER, accuracy: 0.4, efficiency: 0.75 }, { ...STRATEGY }, n2, SEED + 3)),
  perfect: core(runMany(DATA, { ...PLAYER, accuracy: 1, efficiency: 1, weakWalkSec: 0.15 }, { ...STRATEGY }, n2, SEED + 4)),
};
out.whatIf = whatIf;
console.log(`\ncore breach (median) — strategy: ${fmtTime(whatIf.greedy)} · without machines: ${fmtTime(whatIf.noMachines)} · without upgrades: ${fmtTime(whatIf.noUpgrades)} · sloppy player (40% weak, 75% cadence): ${fmtTime(whatIf.sloppy)} · perfect player: ${fmtTime(whatIf.perfect)}`);

const flags = flagsFor(DATA, S);
if (whatIf.noMachines < whatIf.greedy * 0.95) flags.push(`Buying machines makes the core SLOWER (${fmtTime(whatIf.greedy)} vs ${fmtTime(whatIf.noMachines)} without): the first Piston costs the player a card${S.forcedSell > 0.5 ? ' (forced sale)' : ''} plus walking, and only adds ${machineStats(DATA, 'piston', 1).dps.toFixed(1)} dps.`);
if (whatIf.noUpgrades < whatIf.greedy * 1.1) flags.push(`Upgrades barely matter: core ${fmtTime(whatIf.noUpgrades)} without any forge upgrade vs ${fmtTime(whatIf.greedy)} with.`);
out.flags = flags;
console.log('\n== pacing flags ==');
for (const f of flags) console.log(`  ⚑ ${f}`);
if (!flags.length) console.log('  none — all targets met');

if (!flag('no-suggest')) {
  console.log('\n== tuning (searching data.js numbers that meet the targets; same strategy + player) ==');
  const tuned = tune(DATA);
  out.suggestions = tuned.notes;
  out.suggestedLayers = tuned.D.LAYERS.map((L) => ({ key: L.key, hp: L.hp, shardsPerHp: L.shardsPerHp, chestGold: L.chestGold, breakShards: L.breakShards }));
  out.suggestedSummary = tuned.S;
  console.log('\n== suggested data.js changes ==');
  console.log(tuned.notes.map((n) => `  → ${n}`).join('\n'));
  console.log('\n' + printSummary(tuned.S, '== with all suggestions applied =='));
  console.log('\n== remaining flags with suggestions ==');
  const rem = flagsFor(tuned.D, tuned.S).filter((f) => !f.startsWith('Static: veinShatter'));
  for (const f of rem) console.log(`  ⚑ ${f}`);
  if (!rem.length) console.log('  none — all targets met');
  const sets = [];
  tuned.D.LAYERS.forEach((L, i) => {
    const B = DATA.LAYERS[i];
    for (const k of ['hp', 'shardsPerHp', 'chestGold']) if (L[k] !== B[k]) sets.push(`--set LAYERS.${i}.${k}=${L[k]}`);
  });
  if (tuned.D.FIRST_CHEST.gold !== DATA.FIRST_CHEST.gold) sets.push(`--set FIRST_CHEST.gold=${tuned.D.FIRST_CHEST.gold}`);
  if (tuned.D.SIM_VEIN_SWING_MULT != null) sets.push(`--set SIM_VEIN_SWING_MULT=${tuned.D.SIM_VEIN_SWING_MULT}`);
  console.log(`\nRe-run with these numbers without editing data.js:\n  node tests/balance-sim.mjs --no-suggest ${sets.join(' ')}`);
}

const jsonPath = opt('json', path.join(ROOT, 'playtest-output', 'balance.json'));
try { fs.mkdirSync(path.dirname(jsonPath), { recursive: true }); fs.writeFileSync(jsonPath, JSON.stringify(out, null, 2)); console.log(`\n(${((Date.now() - t0) / 1000).toFixed(1)} s — full results in ${path.relative(process.cwd(), jsonPath)})`); } catch { /* ignore */ }
