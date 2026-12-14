// BEDROCK VAULT — ore market: per-ore prices for the Ore Depot. OWNER: business agent.
//
//   price = ORES[id].base × trend × event × saturation          (ORE_MARKET in data.js)
//   trend       random walk with mean reversion, one step every ORE_MARKET.tick seconds, clamped to ORE_MARKET.range
//   event       today's market event (boom / slump / rush order) multiplies one ore's price for the day
//   saturation  1 / (1 + sold / demand); `sold` wears off by ORE_MARKET.recoverPerMin per minute
// Selling n units slides down the saturation curve, so the gold for a sale is the integral of the price:
//   gold = p0 × D × ln((D + s0 + n) / (D + s0))    (p0 = price without saturation, s0 = current sold pressure)
// The Depot clerk's bonus (crewBonus('counter', 'depot')) multiplies what you get, not the market price.
//
// Emits market:tick { prices } and market:event { event, ore, text }.

import { ORES, ORE_MARKET } from '../core/data.js';

export const ORE_IDS = Object.keys(ORES);
const SPARK = 24; // samples shown in the Depot sparklines

export function createMarket(ctx) {
  const { state, events } = ctx;
  const M = () => state.oreMarket;
  const prices = {}; // reused live snapshot for market:tick / prices()
  let recoverAcc = 0;

  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) * 2; } // ~N(0, 1)

  function stepTrend(t) {
    const [lo, hi] = ORE_MARKET.range;
    t += ORE_MARKET.volatility * gauss() + ORE_MARKET.revert * (1 - t);
    return Math.min(hi, Math.max(lo, t));
  }

  /** Make sure every ore has a trend, a saturation value and a short price history (so sparklines start alive). */
  function init() {
    const m = state.oreMarket || (state.oreMarket = {});
    m.trend ||= {}; m.sat ||= {}; m.history ||= {};
    if (!(m.t >= 0)) m.t = 0;
    for (const id of ORE_IDS) {
      if (!(m.trend[id] > 0)) m.trend[id] = 0.85 + Math.random() * 0.3;
      if (!(m.sat[id] >= 0)) m.sat[id] = 0;
      let h = m.history[id];
      if (!Array.isArray(h)) h = m.history[id] = [];
      if (h.length < SPARK) {
        // invent a believable past: walk backwards from today's trend
        const past = [];
        let t = m.trend[id];
        for (let i = h.length; i < SPARK; i++) { t = stepTrend(t); past.unshift(round2(ORES[id].base * t)); }
        h.unshift(...past);
      }
    }
    if (m.event && !(m.event.ore in ORES)) m.event = null;
  }

  const round2 = (x) => Math.round(x * 100) / 100;

  function eventMult(id) {
    const e = M().event;
    return e && e.ore === id && e.day === state.day.n ? e.mult : 1;
  }
  function satFactor(id) { return 1 / (1 + (M().sat[id] || 0) / ORE_MARKET.demand); }
  /** Market price (what the board shows), before the clerk bonus. */
  function marketPrice(id) {
    const d = ORES[id];
    if (!d) return 0;
    return d.base * (M().trend[id] ?? 1) * eventMult(id) * satFactor(id);
  }
  function clerkBonus() { return ctx.actions?.crewBonus?.('counter', 'depot') || 0; }
  /** Gold per unit you get at the Depot right now (clerk bonus included). */
  function price(id) { return marketPrice(id) * (1 + clerkBonus()); }
  function allPrices() { for (const id of ORE_IDS) prices[id] = round2(price(id)); return prices; }

  /** Gold for selling n units now (the price slides as you sell). keep = share kept (hand haul). */
  function quote(id, n, keep = 1) {
    if (!(n > 0) || !ORES[id]) return 0;
    const D = ORE_MARKET.demand, s0 = M().sat[id] || 0;
    const p0 = ORES[id].base * (M().trend[id] ?? 1) * eventMult(id) * (1 + clerkBonus());
    return p0 * D * Math.log((D + s0 + n) / (D + s0)) * keep;
  }
  /** How many units can be sold before the price drops below `floor` (gold per unit, clerk included). */
  function unitsAbove(id, floor) {
    if (!ORES[id] || !(floor > 0)) return Infinity;
    const D = ORE_MARKET.demand, s0 = M().sat[id] || 0;
    const p0 = ORES[id].base * (M().trend[id] ?? 1) * eventMult(id) * (1 + clerkBonus());
    return Math.max(0, Math.floor(D * (p0 / floor - 1) - s0));
  }
  function recordSale(id, n) { M().sat[id] = (M().sat[id] || 0) + n; }

  function tick() {
    const m = M();
    for (const id of ORE_IDS) {
      m.trend[id] = stepTrend(m.trend[id] ?? 1);
      const h = m.history[id];
      h.push(round2(marketPrice(id)));
      if (h.length > ORE_MARKET.history) h.splice(0, h.length - ORE_MARKET.history);
    }
    events.emit('market:tick', { prices: allPrices() });
  }

  /** A new day may bring a market event for one ore (prefers ores you actually mine). */
  function rollEvent(day, knownOres) {
    const m = M();
    m.event = null;
    if (Math.random() >= ORE_MARKET.eventChance) return null;
    const list = ORE_MARKET.events;
    let total = 0; for (const e of list) total += e.weight;
    let x = Math.random() * total, ev = list[0];
    for (const e of list) { x -= e.weight; if (x <= 0) { ev = e; break; } }
    const pool = knownOres.length ? knownOres : ['tin', 'copper', 'iron'];
    const ore = pool[Math.floor(Math.random() * pool.length)];
    const text = ev.text.replace('{ore}', ORES[ore].name);
    m.event = { id: ev.id, name: ev.name, mult: ev.mult, ore, day, text };
    events.emit('market:event', { event: m.event, ore, text });
    return m.event;
  }

  function update(dt) {
    const m = M();
    // saturation wears off continuously (applied once a second)
    recoverAcc += dt;
    if (recoverAcc >= 1) {
      const k = Math.pow(1 - ORE_MARKET.recoverPerMin, recoverAcc / 60);
      recoverAcc = 0;
      for (const id of ORE_IDS) { const s = m.sat[id]; if (s > 0) m.sat[id] = s * k < 0.05 ? 0 : s * k; }
    }
    m.t += dt;
    if (m.t >= ORE_MARKET.tick) { m.t -= ORE_MARKET.tick; tick(); return true; }
    return false;
  }

  /** Percent change vs ~3 samples ago (for the trend arrow). */
  function trendPct(id) {
    const h = M().history[id];
    if (!h || h.length < 2) return 0;
    const a = h[Math.max(0, h.length - 4)], b = h[h.length - 1];
    return a > 0 ? (b - a) / a : 0;
  }

  return { init, update, tick, price, marketPrice, clerkBonus, allPrices, quote, unitsAbove, recordSale, rollEvent, eventMult, satFactor, trendPct, SPARK };
}
