// BEDROCK VAULT — shared balance model for tests/playtest.mjs (bot strategy) and tests/balance-sim.mjs.
// OWNER: agent 6 (integration & playtest).
//
// Pure functions over a *normalized* copy of src/core/data.js (numbers only — functions are dropped), so the
// same code works in Node (balance sim) and with data pulled out of the running page (playtest).
// Mirrors: layerDef (data.js), computeModifiers merge rules (src/cards/effects.js), damage formulas
// (src/core/combat.js), machine dps (src/economy/machines.js). Keep in sync if those change — balance-sim.mjs
// cross-checks the modifier mirror against effects.js at startup and warns on any mismatch.

export const DEFAULT_MODS = Object.freeze({
  damageMult: 1, swingSpeed: 1, critChance: 0, critMult: 2, weakSpots: 0, weakMult: 1, veinShatter: false,
  echoEvery: 0, echoMult: 1, machineSpeed: 1, machineDamage: 1, shardMult: 1, goldMult: 1,
});
const MULT = ['damageMult', 'swingSpeed', 'machineSpeed', 'machineDamage', 'shardMult', 'goldMult'];
const ADD = ['critChance', 'weakSpots'];
const MAX = ['critMult', 'weakMult', 'echoMult'];

/** Default human-player parameters (shared by the playtest bot and the sim). */
export const DEFAULT_PLAYER = {
  accuracy: 0.85,      // fraction of swings aimed at a weak spot (when weak spots exist)
  efficiency: 0.92,    // fraction of the max swing cadence a human sustains (click/hold rhythm, re-aiming)
  weakWalkSec: 0.35,   // average repositioning time lost per weak-spot hit (spot relocates after each hit)
  walkSpeed: 4.6,      // m/s (PLAYER.walkSpeed)
  menuOpenSec: 1.5,    // reading time when a panel opens
  clickSec: 0.8,       // per button click / decision in a panel
  revealSec: 2.5,      // chest reveal: three card flips + reading them
};

/** Strip functions and keep only what the balance model needs. Works on the module namespace or page JSON. */
export function normalizeData(d) {
  const pick = {
    PLAYER: d.PLAYER, LAYERS: d.LAYERS, CARDS: d.CARDS, RARITIES: d.RARITIES, MACHINES: d.MACHINES,
    MACHINE_ORDER: d.MACHINE_ORDER, FIRST_CHEST: d.FIRST_CHEST, VEINS_PER_LAYER: d.VEINS_PER_LAYER,
    TIER_HP_MULT: d.TIER_HP_MULT, EQUIP_SLOTS: d.EQUIP_SLOTS, MAX_CARD_LEVEL: d.MAX_CARD_LEVEL,
    MAX_MACHINE_LEVEL: d.MAX_MACHINE_LEVEL, LEVEL_VALUE_MULT: d.LEVEL_VALUE_MULT, LAYOUT: d.LAYOUT,
    VEIN_SHATTER_THRESHOLD: d.VEIN_SHATTER_THRESHOLD,
    STATIONS: d.STATIONS,   // beta: stations are built at Larry's Build Board
  };
  const D = JSON.parse(JSON.stringify(pick));
  D.VEINS_PER_LAYER ??= 4;
  D.VEIN_SHATTER_THRESHOLD ??= 0.5;
  D.TIER_HP_MULT ??= 3.2;
  D.EQUIP_SLOTS ??= 2;
  D.MAX_CARD_LEVEL ??= 3;
  D.MAX_MACHINE_LEVEL ??= 3;
  D.LEVEL_VALUE_MULT ??= [1, 1.8, 3];
  D.MACHINE_ORDER ??= Object.keys(D.MACHINES || {});
  return D;
}

// ------------------------------------------------------------------------------------------------ data mirrors
export function layerDef(D, tier, layerIndex) {
  const base = D.LAYERS[layerIndex];
  const mult = Math.pow(D.TIER_HP_MULT, tier - 1);
  return {
    ...base, index: layerIndex, tier,
    hp: Math.round(base.hp * mult),
    chestGold: Math.round(base.chestGold * (1 + 0.8 * (tier - 1))),
    breakShards: Math.round(base.breakShards * (1 + 0.6 * (tier - 1))),
  };
}
export const depthOf = (D, tier, layer) => (tier - 1) * D.LAYERS.length + layer;
export const cardRarity = (D, id) => D.RARITIES[D.CARDS[id].rarity];
export function cardSellValue(D, card) {
  return Math.round(cardRarity(D, card.id).value * D.LEVEL_VALUE_MULT[card.level - 1]);
}
export function cardUpgradeCost(D, card) {
  if (card.level >= D.MAX_CARD_LEVEL) return null;
  return cardRarity(D, card.id).upgradeCost[card.level - 1];
}
export function machineStats(D, type, level) {
  const l = D.MACHINES[type].levels[level - 1];
  return { damage: l.damage, cycle: l.cycle, dps: l.damage / l.cycle };
}
export function machineUpgradeCost(D, m) {
  if (m.level >= D.MAX_MACHINE_LEVEL) return null;
  return D.MACHINES[m.type].upgradeCost[m.level - 1];
}
// ---- beta: one level per machine TYPE (1–50), mirrors data.js machineLevelCost / machineTypeStats
export function typeLevelCost(D, type, level) {
  if (level >= 50) return null;
  const to = level + 1;
  const gold = Math.max(5, Math.round(D.MACHINES[type].upgradeCost[0] * 0.118 * 1.10 ** (level - 1)));
  return { gold, tierUp: to % 10 === 0, to };
}
export function typeStats(D, type, level) {
  const stage = 1 + Math.min(4, Math.floor(level / 10));
  const s = Math.min(4, Math.floor(level / 10));
  const k = s === 0 ? level - 1 : level - 10 * s;
  const base = machineStats(D, type, stage);
  const mult = 1 + 0.06 * k;
  return { damage: base.damage * mult, cycle: base.cycle, dps: base.dps * mult, stage };
}
export function machineUnlocked(D, type, tier, layer) {
  return depthOf(D, tier, layer) >= (D.MACHINES[type].unlockDepth || 0);
}

/** Mirror of src/cards/effects.js computeModifiers. */
export function computeMods(D, cards, equipped) {
  const m = { ...DEFAULT_MODS };
  for (const uid of equipped) {
    if (uid == null) continue;
    const card = cards.find((c) => c.uid === uid);
    if (!card) continue;
    const v = D.CARDS[card.id].levels[card.level - 1];
    for (const [k, val] of Object.entries(v)) {
      if (k === 'machineSpeed' || k === 'machineDamage') continue;   // beta: only as Machine Parts (Workshop)
      if (MULT.includes(k)) m[k] *= val;
      else if (ADD.includes(k)) m[k] += val;
      else if (MAX.includes(k)) m[k] = Math.max(m[k], val);
      else if (k === 'veinShatter') m.veinShatter = m.veinShatter || !!val;
      else if (k === 'echoEvery') m.echoEvery = m.echoEvery ? Math.min(m.echoEvery, val) : val;
    }
  }
  m.critChance = Math.min(0.75, m.critChance);
  return m;
}

// ------------------------------------------------------------------------------------------------ dps model
export function weakProb(mods, P) {
  if (!(mods.weakSpots > 0)) return 0;
  return Math.min(0.97, P.accuracy * (1 + 0.05 * (mods.weakSpots - 1)));
}
/** Swings per second actually achieved (cadence × efficiency, minus repositioning after weak hits). */
export function swingRate(D, mods, P) {
  const interval = D.PLAYER.swingInterval / mods.swingSpeed / P.efficiency;
  return 1 / (interval + weakProb(mods, P) * P.weakWalkSec);
}
/** Expected damage of one swing (crit, weak, echo; vein shatter added separately because it depends on layer HP). */
export function swingDamage(D, mods, P) {
  let dmg = D.PLAYER.baseDamage * mods.damageMult * (1 + mods.critChance * (mods.critMult - 1));
  dmg *= 1 + weakProb(mods, P) * (mods.weakMult - 1);
  if (mods.echoEvery > 0) dmg *= 1 + mods.echoMult / mods.echoEvery;
  return dmg;
}
/** Expected swing dps (crit, weak, echo; repositioning after weak hits). Vein shatter is layer-level: see veinDps(). */
export function playerDps(D, mods, P) {
  return swingDamage(D, mods, P) * swingRate(D, mods, P);
}
/**
 * Effective total dps on a layer once vein shatter (combat.js) is included. Rule: a weak-spot hit shatters the REST
 * of the current vein, but only when that vein has ≤ VEIN_SHATTER_THRESHOLD of its HP left. Expected value per vein
 * (V = layerHp / VEINS): mine the first (1 − threshold)·V normally (player + machines), then the first weak hit ends
 * the vein — unless the vein runs out first.
 */
export function veinDps(D, mods, P, layerHp, baseTotal) {
  if (!mods.veinShatter || !(layerHp > 0) || !(baseTotal > 0)) return baseTotal;
  const p = weakProb(mods, P);
  if (!(p > 0)) return baseTotal;
  const V = layerHp / D.VEINS_PER_LAYER;
  const thr = D.VEIN_SHATTER_THRESHOLD ?? 0.5;
  const tNormal = (V * (1 - thr)) / baseTotal;
  const tRest = (V * thr) / baseTotal;
  const tWait = Math.min(tRest, 1 / (p * swingRate(D, mods, P)));
  return V / (tNormal + tWait);
}
export function machineDps(D, machines, mods) {
  let s = 0;
  for (const m of machines) s += (m.tl ? typeStats(D, m.type, m.tl) : machineStats(D, m.type, m.level)).dps;   // m.tl = the type's level (beta)
  return s * mods.machineSpeed * mods.machineDamage;
}
/** Loadout score: total dps with a small tie-break bonus for economy cards (so an empty slot gets Prospector). */
export function totalDps(D, mods, machines, P, layerHp) {
  return veinDps(D, mods, P, layerHp, playerDps(D, mods, P) + machineDps(D, machines, mods));
}
/** Loadout score: total dps with a small tie-break bonus for economy cards (so an empty slot gets Prospector). */
export function loadoutScore(D, mods, machines, P, layerHp) {
  const dps = totalDps(D, mods, machines, P, layerHp);
  return dps * (1 + 0.08 * (mods.shardMult - 1) + 0.04 * (mods.goldMult - 1));
}

// ------------------------------------------------------------------------------------------------ strategy
/** Best set of ≤ EQUIP_SLOTS cards with distinct ids. Returns { uids, score, mods }. */
export function bestLoadout(D, cards, machines, P, layerHp) {
  // keep only the best copy of each id (highest level) — copies can't be equipped together anyway
  const best = new Map();
  for (const c of cards) if (!best.has(c.id) || best.get(c.id).level < c.level) best.set(c.id, c);
  const pool = [...best.values()];
  const slots = D.EQUIP_SLOTS;
  let top = { uids: [], score: loadoutScore(D, computeMods(D, cards, []), machines, P, layerHp) };
  const consider = (uids) => {
    const mods = computeMods(D, cards, uids);
    const score = loadoutScore(D, mods, machines, P, layerHp);
    if (score > top.score + 1e-9) top = { uids: [...uids], score, mods };
  };
  for (let i = 0; i < pool.length; i++) {
    consider([pool[i].uid]);
    if (slots >= 2) for (let j = i + 1; j < pool.length; j++) consider([pool[i].uid, pool[j].uid]);
  }
  if (!top.mods) top.mods = computeMods(D, cards, top.uids);
  return top;
}

/** Best single card upgrade by score gain per shard, among affordable ones. → { uid, cost, gain } | null */
export function planUpgrade(D, cards, machines, shards, P, layerHp) {
  const base = bestLoadout(D, cards, machines, P, layerHp).score;
  let pick = null;
  for (const c of cards) {
    const cost = cardUpgradeCost(D, c);
    if (cost == null || cost > shards) continue;
    const up = cards.map((x) => (x === c ? { ...x, level: x.level + 1 } : x));
    const gain = bestLoadout(D, up, machines, P, layerHp).score - base;
    if (gain <= 1e-6) continue;
    const ratio = gain / cost;
    if (!pick || ratio > pick.ratio) pick = { uid: c.uid, id: c.id, level: c.level, cost, gain, ratio };
  }
  return pick;
}

/** Spare cards a sensible player sells first: every copy except the best of each id, never equipped ones. */
export function duplicateCards(cards, equipped) {
  const byId = new Map();
  for (const c of cards) { if (!byId.has(c.id)) byId.set(c.id, []); byId.get(c.id).push(c); }
  const out = [];
  for (const list of byId.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => (equipped.includes(b.uid) - equipped.includes(a.uid)) || b.level - a.level);
    for (const c of list.slice(1)) if (!equipped.includes(c.uid)) out.push(c);
  }
  return out;
}

/**
 * Next machine purchase or upgrade. Returns { kind: 'buy'|'upgrade', type, uid?, cost, gain, ratio } or null.
 * With a free pad, buy the strongest affordable machine; otherwise the upgrade with the best dps per gold.
 * `freePads` = pads not occupied and not reserved by stock.
 * Pads are permanent (no scrap/replace), so a sensible player keeps room for better machines: every type except the
 * last in MACHINE_ORDER is capped at `lowTierCap` pads (default 2), and lower tiers never take the last free pad.
 */
export function planMachine(D, { machines, tier, layer, mods, freePads, maxCost = Infinity, lowTierCap = 2, typeLevels = null, padCount = null }) {
  const k = mods.machineSpeed * mods.machineDamage;
  const order = D.MACHINE_ORDER;
  const pads = padCount ?? (D.STATIONS ? (D.LAYOUT?.pads || []).length : (D.LAYOUT?.pads || []).filter((p) => !p.cost).length || 4);   // beta: pads are built over time
  // 1. a free pad and an affordable machine: buy the strongest one (players buy the shiniest machine they can afford)
  let buy = null;
  if (freePads > 0) {
    for (const type of order) {
      if (!machineUnlocked(D, type, tier, layer)) continue;
      const top = type === order[order.length - 1];
      if (!top && machines.filter((m) => m.type === type).length >= lowTierCap) continue;
      if (!top && machines.filter((m) => m.type !== order[order.length - 1]).length >= pads - 1) continue;
      const cost = D.MACHINES[type].cost;
      const gain = machineStats(D, type, 1).dps * k;
      if (cost <= maxCost && (!buy || gain > buy.gain)) buy = { kind: 'buy', type, cost, gain, ratio: gain / cost };
    }
  }
  if (buy) return buy;
  // 2. otherwise the TYPE level with the best dps per gold (beta: every machine of a type shares its level; tier-ups
  //    every 10 levels need gems + a perk pick, which the bot leaves alone)
  let pick = null;
  const levels = typeLevels || {};
  for (const type of new Set(machines.map((m) => m.type))) {
    const L = levels[type] || 1;
    const c = typeLevelCost(D, type, L);
    if (!c || c.tierUp || c.gold > maxCost) continue;
    const n = machines.filter((m) => m.type === type).length;
    const gain = (typeStats(D, type, L + 1).dps - typeStats(D, type, L).dps) * n * k;
    if (gain > 0 && (!pick || gain / c.gold > pick.ratio)) pick = { kind: 'level', type, cost: c.gold, to: c.to, gain, ratio: gain / c.gold };
  }
  return pick;
}

// ------------------------------------------------------------------------------------------------ rng + stats
export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function quantile(sorted, q) {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
export function fmtTime(s) {
  if (s == null || !Number.isFinite(s)) return '—';
  if (s < 90) return `${s.toFixed(1)} s`;
  const r = Math.round(s);
  return `${Math.floor(r / 60)}m${String(r % 60).padStart(2, '0')}s`;
}
