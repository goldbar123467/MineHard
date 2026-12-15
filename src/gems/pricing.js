// BEDROCK VAULT — gem economy rules: prices, Old Brann's set requests, Quill's rarity combos. OWNER: gems agent.
// Pure functions (no DOM / THREE) so the market panels, the HUD prompts and tests all agree on the numbers.
// All balance inputs come from data.js (GEMS, MARKET); the only local tuning is the request difficulty curve.
//
//   gemValue(id, polished)                    → gold Mara pays for one gem
//   bagUnits(bag) / bagValue(bag, polished)   bag = { gemId: count }
//   makeRequest(seed, slot, slots)            → { id, gems: [{ id, n }], mult, slot } (deterministic for a seed)
//   requestPayout(req) / requestBase(req)     → gold (× mult) / plain polished value
//   requestStatus(req, polishedBag)           → { ok, have: [{ id, need, have }] }
//   comboBest(combo, polishedBag)             → best-paying list of gem ids for that combo, or null
//   comboCheck(combo, ids, polishedBag)       → { ok, reason }
//   comboCanAdd(combo, ids, id)               → can `id` join the partial selection `ids`?
//   comboPayout(combo, ids) / listBase(ids)
//   toSellList(ids) → [{ id, n, polished: true }]

import { GEMS, MARKET, BONUS } from '../core/data.js';

export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
export const rarityIndex = (r) => RARITY_ORDER.indexOf(r);

export function gemValue(id, polished) { return Math.round((GEMS[id]?.[polished ? 'polished' : 'raw'] ?? 0) * BONUS.gems); }   // + Gem Market level
export function bagUnits(bag) { let n = 0; for (const k in bag) n += bag[k] || 0; return n; }
export function bagValue(bag, polished) { let v = 0; for (const k in bag) v += gemValue(k, polished) * (bag[k] || 0); return v; }
/** Gem ids sorted rarest first, then by value. */
export function sortIds(ids) {
  return ids.slice().sort((a, b) => rarityIndex(GEMS[b].rarity) - rarityIndex(GEMS[a].rarity) || GEMS[b].polished - GEMS[a].polished || a.localeCompare(b));
}

// ---------------------------------------------------------------------------------------------- seeded RNG
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pickWeighted(rng, weights) {
  let sum = 0;
  for (const k in weights) sum += Math.max(0, weights[k]);
  let r = rng() * sum;
  for (const k in weights) { r -= Math.max(0, weights[k]); if (r <= 0) return k; }
  return Object.keys(weights)[0];
}

// ---------------------------------------------------------------------------------------------- collector
/** Difficulty d (0 easy … 1 grand) per request slot: slot 0 is always a small, cheap set you can fill early. */
function slotDifficulty(slot, slots) { return slots <= 1 ? 0.5 : slot / (slots - 1); }
/** Rarity weights by difficulty: easy sets are commons/rares, grand sets lean epic with a shot at legendary. */
function requestWeights(d) {
  return {
    common: 72 - 66 * d,
    rare: 28 + 10 * d,
    epic: d < 0.3 ? 0 : 10 + 38 * d,
    legendary: d < 0.7 ? 0 : 14 * d,
  };
}
export const REQUEST_NAMES = ['Starter Set', 'Fine Set', 'Grand Set', 'Royal Set'];
export function requestName(req) { return REQUEST_NAMES[Math.min(REQUEST_NAMES.length - 1, req.slot ?? 0)]; }

export function makeRequest(seed, slot = 0, slots = MARKET.collectorRequests) {
  const rng = mulberry32(seed * 7919 + slot * 104729 + 17);
  const d = slotDifficulty(slot, slots);
  const [lo, hi] = MARKET.collectorSetSize;
  let size = Math.round(lo + (hi - lo) * d);
  if (rng() < 0.3) size += rng() < 0.5 ? -1 : 1;
  size = Math.max(lo, Math.min(hi, size));
  const w = requestWeights(d);
  const counts = {};
  for (let i = 0; i < size; i++) {
    let id = null;
    for (let tries = 0; tries < 8 && !id; tries++) {
      const r = pickWeighted(rng, w);
      const ids = Object.keys(GEMS).filter((k) => GEMS[k].rarity === r);
      const cand = ids[Math.floor(rng() * ids.length)];
      // at most 2 of one gem, and legendaries only ever once per set
      if ((counts[cand] || 0) >= (r === 'legendary' ? 1 : 2)) continue;
      id = cand;
    }
    if (!id) id = 'quartz';
    counts[id] = (counts[id] || 0) + 1;
  }
  const gems = sortIds(Object.keys(counts)).map((id) => ({ id, n: counts[id] }));
  // multiplier: bigger and rarer sets pay more (collectorMult range from data.js)
  const avgR = gems.reduce((a, g) => a + rarityIndex(GEMS[g.id].rarity) * g.n, 0) / size;
  const score = Math.max(0, Math.min(1, 0.5 * ((size - lo) / Math.max(1, hi - lo)) + 0.5 * (avgR / 3) + (rng() - 0.5) * 0.08));
  const [m0, m1] = MARKET.collectorMult;
  const mult = Math.round((m0 + (m1 - m0) * score) * 10) / 10;
  return { id: `r${seed}`, slot, gems, mult };
}
export function requestBase(req) { return req.gems.reduce((a, g) => a + gemValue(g.id, true) * g.n, 0); }
export function requestPayout(req) { return Math.round(requestBase(req) * req.mult); }
export function requestStatus(req, bag) {
  const have = req.gems.map((g) => ({ id: g.id, need: g.n, have: Math.min(g.n, bag[g.id] || 0) }));
  return { ok: have.every((h) => h.have >= h.need), have };
}
export function requestSellList(req) { return req.gems.map((g) => ({ id: g.id, n: g.n, polished: true })); }

// ---------------------------------------------------------------------------------------------- trader combos
/** Expand a bag into single units sorted by value (best first). */
function units(bag, filter = () => true) {
  const out = [];
  for (const id of Object.keys(bag)) if (GEMS[id] && filter(id)) for (let i = 0; i < bag[id]; i++) out.push(id);
  return out.sort((a, b) => GEMS[b].polished - GEMS[a].polished || a.localeCompare(b));
}
export function listBase(ids) { return ids.reduce((a, id) => a + gemValue(id, true), 0); }
export function comboPayout(combo, ids) { return Math.round(listBase(ids) * combo.mult); }

/** Best-paying selection for a combo from your polished gems, or null if you can't make it. */
export function comboBest(combo, bag) {
  const n = combo.count;
  if (combo.kind === 'sameRarity') {
    let best = null;
    for (const r of RARITY_ORDER) {
      const u = units(bag, (id) => GEMS[id].rarity === r);
      if (u.length < n) continue;
      const pick = u.slice(0, n);
      if (!best || listBase(pick) > listBase(best)) best = pick;
    }
    return best;
  }
  if (combo.kind === 'sameGem') {
    let best = null;
    for (const id of Object.keys(bag)) if (GEMS[id] && bag[id] >= n && (!best || GEMS[id].polished > GEMS[best].polished)) best = id;
    return best ? Array(n).fill(best) : null;
  }
  if (combo.kind === 'eachRarity') {
    const pick = [];
    for (const r of RARITY_ORDER) { const u = units(bag, (id) => GEMS[id].rarity === r); if (!u.length) return null; pick.push(u[0]); }
    return pick;
  }
  return null;
}

/** What's still missing for a combo (for the "can't make it yet" hint). */
export function comboMissing(combo, bag) {
  if (combo.kind === 'eachRarity') {
    const miss = RARITY_ORDER.filter((r) => !units(bag, (id) => GEMS[id].rarity === r).length);
    return miss.length ? `Missing: ${miss.join(', ')}` : '';
  }
  if (combo.kind === 'sameGem') return `Need ${combo.count} of the same polished gem`;
  if (combo.kind === 'sameRarity') return `Need ${combo.count} polished gems of one rarity`;
  return '';
}

function counts(ids) { const c = {}; for (const id of ids) c[id] = (c[id] || 0) + 1; return c; }

export function comboCheck(combo, ids, bag) {
  if (ids.length !== combo.count) return { ok: false, reason: `Pick ${combo.count} gems (${ids.length}/${combo.count})` };
  const c = counts(ids);
  for (const id in c) if ((bag[id] || 0) < c[id]) return { ok: false, reason: `Not enough polished ${GEMS[id].name}` };
  if (combo.kind === 'sameRarity' && new Set(ids.map((id) => GEMS[id].rarity)).size !== 1) return { ok: false, reason: 'All gems must share one rarity' };
  if (combo.kind === 'sameGem' && new Set(ids).size !== 1) return { ok: false, reason: 'Both gems must be the same' };
  if (combo.kind === 'eachRarity') {
    const rs = new Set(ids.map((id) => GEMS[id].rarity));
    if (rs.size !== RARITY_ORDER.length) return { ok: false, reason: 'One gem of each rarity' };
  }
  return { ok: true };
}

/** Can `id` join the partial selection without breaking the combo's rule? */
export function comboCanAdd(combo, ids, id) {
  if (ids.length >= combo.count) return false;
  if (combo.kind === 'sameRarity') return !ids.length || GEMS[ids[0]].rarity === GEMS[id].rarity;
  if (combo.kind === 'sameGem') return !ids.length || ids[0] === id;
  if (combo.kind === 'eachRarity') return !ids.some((x) => GEMS[x].rarity === GEMS[id].rarity);
  return true;
}

export function toSellList(ids) { const c = counts(ids); return Object.keys(c).map((id) => ({ id, n: c[id], polished: true })); }
