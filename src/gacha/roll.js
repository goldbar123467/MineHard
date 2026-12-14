// BEDROCK VAULT — Crew Capsule pull logic (pure, no DOM / THREE). OWNER: gacha agent.
//
// In-game currency only: a pull costs Crew Tickets (earned in game or bought with gold). Every number shown in the
// Hiring Hall comes from these functions, so what the player reads is exactly what the roll does.
//
//   nextOdds(pity, G = GACHA)  → { common, rare, epic, legendary, reason }  odds of the NEXT pull after pity
//        reason: null | 'soft' (soft pity raised the legendary chance) | 'epic' (epic-or-better guaranteed)
//        | 'legendary' (legendary guaranteed)
//   legendaryChance(pity)      → legendary chance of the next pull (soft pity included; 1 at hard pity)
//   rollRarity(pity, rng)      → { rarity, reason }   (does NOT change pity)
//   applyPity(pity, rarity)    mutates { sinceEpic, sinceLegendary } after a pull
//   crewPool(rarity)           → crew ids of that rarity
//   pickCrew(rarity, banner, featured, rng) → crew id. On the featured banner an epic / legendary roll is the
//        featured crew GACHA.featuredShare of the time (a featured epic is one of the two at random); otherwise it
//        is anyone of that rarity (featured included), i.e. a classic rate-up.
//   crewRates(banner, featured) → { id: chance per pull at BASE odds }  (sum = 1)
//   featuredShareOf(id, banner, featured) → share of that rarity's rolls that land on `id`
//   pullMany(n, { pity, banner, featured, rng }) → [{ id, rarity, reason, featured }]  (mutates pity)
//   consolidated(G = GACHA)   → { rates: {rarity: long-run share per pull with pity}, pullsPerLegendary, pullsPerEpicPlus }
//   pityStatus(pity)          → { epicIn, legendaryIn, softActive, softFrom, legendaryAt, epicEvery, chance }

import { CREW, GACHA } from '../core/data.js';

export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
export const RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };

const pools = {};
export function crewPool(rarity) {
  return (pools[rarity] ||= Object.keys(CREW).filter((k) => CREW[k].rarity === rarity));
}

/** Legendary chance of the next pull: base + soft pity, 1 at the hard pity pull. */
export function legendaryChance(pity, G = GACHA) {
  const s = Math.max(0, pity?.sinceLegendary | 0);
  const P = G.pity;
  if (s + 1 >= P.legendaryAt) return 1;
  const soft = Math.max(0, s - P.softFrom + 1) * P.softStep;
  return Math.min(1, G.odds.legendary + soft);
}

/** Odds of the next pull after pity (the non-legendary odds shrink in proportion when soft pity raises legendary). */
export function nextOdds(pity, G = GACHA) {
  const O = G.odds;
  const L = legendaryChance(pity, G);
  if (L >= 1) return { common: 0, rare: 0, epic: 0, legendary: 1, reason: 'legendary' };
  const k = (1 - L) / Math.max(1e-9, 1 - O.legendary);
  let c = O.common * k, r = O.rare * k, e = O.epic * k, l = L;
  let reason = L > O.legendary + 1e-12 ? 'soft' : null;
  if ((Math.max(0, pity?.sinceEpic | 0) + 1) >= G.pity.epicEvery) {
    // epic-or-better guaranteed: epic vs legendary keep their relative weights
    const s = e + l;
    e /= s; l /= s; c = 0; r = 0;
    reason = 'epic';
  }
  return { common: c, rare: r, epic: e, legendary: l, reason };
}

export function rollRarity(pity, rng = Math.random, G = GACHA) {
  const o = nextOdds(pity, G);
  let x = rng();
  for (const k of ['legendary', 'epic', 'rare', 'common']) {
    if (x < o[k]) return { rarity: k, reason: o.reason };
    x -= o[k];
  }
  // float rounding: fall back to the most likely non-zero rarity
  return { rarity: o.common > 0 ? 'common' : o.epic > 0 ? 'epic' : 'legendary', reason: o.reason };
}

export function applyPity(pity, rarity) {
  if (rarity === 'legendary') { pity.sinceLegendary = 0; pity.sinceEpic = 0; }
  else if (rarity === 'epic') { pity.sinceEpic = 0; pity.sinceLegendary = (pity.sinceLegendary | 0) + 1; }
  else { pity.sinceEpic = (pity.sinceEpic | 0) + 1; pity.sinceLegendary = (pity.sinceLegendary | 0) + 1; }
  return pity;
}

function featuredOf(rarity, featured) {
  if (!featured) return [];
  if (rarity === 'legendary') return featured.legendary ? [featured.legendary] : [];
  if (rarity === 'epic') return (featured.epics || []).filter(Boolean);
  return [];
}

export function pickCrew(rarity, banner = 'standard', featured = null, rng = Math.random, G = GACHA) {
  const pool = crewPool(rarity);
  const fp = banner === 'featured' ? featuredOf(rarity, featured).filter((id) => pool.includes(id)) : [];
  if (fp.length && rng() < G.featuredShare) return fp[Math.floor(rng() * fp.length) % fp.length];
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

/** Share of a rarity's rolls that land on `id` on this banner. */
export function featuredShareOf(id, banner, featured, G = GACHA) {
  const r = CREW[id]?.rarity; if (!r) return 0;
  const pool = crewPool(r);
  const fp = banner === 'featured' ? featuredOf(r, featured).filter((x) => pool.includes(x)) : [];
  let p = 1 / pool.length;
  if (fp.length) p = (fp.includes(id) ? G.featuredShare / fp.length : 0) + (1 - G.featuredShare) / pool.length;
  return p;
}

/** Chance per pull of each crew member at base odds (no pity). */
export function crewRates(banner = 'standard', featured = null, G = GACHA) {
  const out = {};
  for (const id of Object.keys(CREW)) out[id] = G.odds[CREW[id].rarity] * featuredShareOf(id, banner, featured, G);
  return out;
}

export function pullMany(n, { pity, banner = 'standard', featured = null, rng = Math.random, G = GACHA } = {}) {
  pity ||= { sinceEpic: 0, sinceLegendary: 0 };
  const out = [];
  for (let i = 0; i < n; i++) {
    const { rarity, reason } = rollRarity(pity, rng, G);
    const id = pickCrew(rarity, banner, featured, rng, G);
    const isFeatured = banner === 'featured' && featuredOf(rarity, featured).includes(id);
    const forced = reason === 'legendary' || (reason === 'epic' && (rarity === 'epic' || rarity === 'legendary'));
    applyPity(pity, rarity);
    out.push({ id, rarity, reason: forced || (reason === 'soft' && rarity === 'legendary') ? reason : null, featured: isFeatured });
  }
  return out;
}

/** Long-run rates per pull with pity: stationary distribution of the (sinceEpic, sinceLegendary) chain. */
let consolidatedCache = null;
export function consolidated(G = GACHA) {
  if (G === GACHA && consolidatedCache) return consolidatedCache;
  const E = G.pity.epicEvery, L = G.pity.legendaryAt;
  const N = E * L;
  let p = new Float64Array(N); p[0] = 1;
  const rates = { common: 0, rare: 0, epic: 0, legendary: 0 };
  const odds = [];
  for (let e = 0; e < E; e++) for (let l = 0; l < L; l++) odds[e * L + l] = nextOdds({ sinceEpic: e, sinceLegendary: l }, G);
  for (let it = 0; it < 4000; it++) {
    const q = new Float64Array(N);
    for (let s = 0; s < N; s++) {
      const w = p[s]; if (!w) continue;
      const e = Math.floor(s / L), l = s % L;
      const o = odds[s];
      q[0] += w * o.legendary;                                               // reset both
      if (o.epic) q[0 * L + Math.min(L - 1, l + 1)] += w * o.epic;            // epic: sinceEpic 0
      const nc = w * (o.common + o.rare);
      if (nc) q[Math.min(E - 1, e + 1) * L + Math.min(L - 1, l + 1)] += nc;
    }
    let diff = 0;
    for (let s = 0; s < N; s++) diff += Math.abs(q[s] - p[s]);
    p = q;
    if (diff < 1e-13) break;
  }
  for (let s = 0; s < N; s++) { const o = odds[s]; for (const k of RARITY_ORDER) rates[k] += p[s] * o[k]; }
  const res = { rates, pullsPerLegendary: 1 / rates.legendary, pullsPerEpicPlus: 1 / (rates.epic + rates.legendary) };
  if (G === GACHA) consolidatedCache = res;
  return res;
}

/** Human-facing pity numbers. epicIn = pulls until an epic-or-better is guaranteed (1 = the next pull). */
export function pityStatus(pity, G = GACHA) {
  const sE = Math.max(0, pity?.sinceEpic | 0), sL = Math.max(0, pity?.sinceLegendary | 0);
  return {
    sinceEpic: sE, sinceLegendary: sL,
    epicIn: Math.max(1, G.pity.epicEvery - sE),
    legendaryIn: Math.max(1, G.pity.legendaryAt - sL),
    softActive: sL >= G.pity.softFrom,
    softFrom: G.pity.softFrom, legendaryAt: G.pity.legendaryAt, epicEvery: G.pity.epicEvery,
    chance: legendaryChance(pity, G),
  };
}

/** Gold price of `n` tickets (10 at once are discounted). */
export function ticketPrice(n, G = GACHA) {
  return n >= 10 ? Math.round(G.ticketGold * n * G.tenPullGoldDiscount) : G.ticketGold * n;
}
