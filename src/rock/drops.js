// BEDROCK VAULT — chest contents. OWNER: agent 2 (rock & rewards).
//   ctx.drops.rollChest({ tier, layer, depth, isCore }) → { cards: [{ id, level }], gold }
//   ctx.drops.odds({ tier, layer, depth, isCore }) → { rarity weights, level2, level3 } (for UI / tests)
// (The very first chest is fixed by the lead in data.FIRST_CHEST; this handles every later chest.)
//
// Rules:
//   • rarity weighted by layerDef(tier, layer).drops; deeper tiers shift weight from common → rare → epic
//     (and open a small legendary chance once a non-core legendary exists in data)
//   • tier ≥ 2 can roll level-2 cards (tier ≥ 3: rare level-3); the core always bumps one card up a level from tier 2
//   • coreOnly cards (Heart of the Vault) only ever come from a Crystal Core: guaranteed in the tier-1 core,
//     a 35% chance in later cores; every core chest holds at least one epic-or-better
//   • never three identical cards; at most one pair. Duplicates of owned cards happen naturally (sellable).
//   • gold = chestGold with a little jitter (+0..15%)

import { CARDS, RARITIES, layerDef, ROCK_RARITY, CHEST_EXTRAS, PICKAXES, WEAPONS, gemsOfRarity } from '../core/data.js';

const ORDER = ['common', 'rare', 'epic', 'legendary'];

export function create(ctx) {
  const rand = () => Math.random();

  function pool(rarity, { allowCore = false } = {}) {
    return Object.keys(CARDS).filter((id) => CARDS[id].rarity === rarity && (allowCore || !CARDS[id].coreOnly));
  }

  function weights({ tier, layer, depth = 0, isCore }) {
    const L = layerDef(tier, layer);
    const base = { common: 0, rare: 0, epic: 0, legendary: 0, ...(L.drops || {}) };
    const t = Math.max(0, tier - 1);
    const w = {
      common: base.common * Math.pow(0.68, t) * (1 - Math.min(0.25, depth * 0.01)),
      rare: base.rare * Math.pow(1.08, t),
      epic: (base.epic + 4 * t) * Math.pow(1.35, t),
      legendary: base.legendary + (t > 0 ? 1.5 * t : 0),
    };
    if (isCore) { w.common *= 0.6; w.epic *= 1.3; }
    // only keep rarities that have something to roll
    for (const r of ORDER) if (!pool(r).length) w[r] = 0;
    return w;
  }

  function pickRarity(w) {
    const total = ORDER.reduce((a, r) => a + (w[r] || 0), 0);
    if (total <= 0) return 'common';
    let x = rand() * total;
    for (const r of ORDER) { x -= w[r] || 0; if (x <= 0) return r; }
    return 'common';
  }

  function pickFrom(list, avoid) {
    const ok = list.filter((id) => !avoid(id));
    const src = ok.length ? ok : list;
    return src[Math.floor(rand() * src.length)];
  }

  function rollLevel(tier, isCore) {
    const t = Math.max(0, tier - 1);
    const p2 = t === 0 ? (isCore ? 0.12 : 0) : Math.min(0.7, 0.22 + 0.14 * (t - 1) + (isCore ? 0.15 : 0));
    const p3 = t >= 2 ? Math.min(0.35, 0.06 + 0.08 * (t - 2)) : 0;
    const x = rand();
    if (x < p3) return 3;
    if (x < p3 + p2) return 2;
    return 1;
  }

  // expansion: raw gems + a chance of a pickaxe / weapon; rarer rocks (luck) improve the odds and rarities
  function rollExtras(L) {
    const luck = ROCK_RARITY[L.rockRarity]?.luck || 0;
    const E = CHEST_EXTRAS;
    const shift = (w) => ({ common: w.common * Math.max(0.25, 1 - 0.25 * luck), rare: w.rare * (1 + 0.3 * luck), epic: w.epic * (1 + 0.9 * luck), legendary: w.legendary * (1 + 1.2 * luck) });
    const gemW = shift({ common: 64, rare: 26, epic: 8, legendary: 1.2 + (L.isCore ? 3 : 0) });
    const n = E.gems.count[0] + Math.floor(rand() * (E.gems.count[1] - E.gems.count[0] + 1)) + luck * E.gems.bonusPerLuck;
    const gems = [];
    for (let i = 0; i < n; i++) {
      const ids = gemsOfRarity(pickRarity(gemW));
      const id = ids[Math.floor(rand() * ids.length)];
      const g = gems.find((x) => x.id === id);
      if (g) g.n++; else gems.push({ id, n: 1 });
    }
    const itemW = shift(E.itemRarity);
    const pickOf = (table) => { const r = pickRarity(itemW); const ids = Object.keys(table).filter((k) => table[k].rarity === r && !table[k].starter); return ids.length ? ids[Math.floor(rand() * ids.length)] : null; };
    const pickaxes = [], weapons = [];
    if (rand() < E.pickaxeChance + 0.06 * luck) { const id = pickOf(PICKAXES); if (id) pickaxes.push(id); }
    if (rand() < E.weaponChance + 0.06 * luck) { const id = pickOf(WEAPONS); if (id) weapons.push(id); }
    return { gems, pickaxes, weapons };
  }

  function rollChest({ tier = 1, layer = 0, depth = 0, isCore = false } = {}) {
    const L = layerDef(tier, layer);
    const w = weights({ tier, layer, depth, isCore });
    const cards = [];
    const countOf = (id) => cards.filter((c) => c.id === id).length;
    const hasPair = () => cards.some((c) => countOf(c.id) >= 2);
    // a pair is fine (spares sell), a triple never; keep pairs uncommon inside one chest
    const avoid = (id) => countOf(id) >= 2 || (countOf(id) === 1 && (hasPair() || rand() < 0.6));

    if (isCore) {
      const heart = pool('legendary', { allowCore: true }).filter((id) => CARDS[id].coreOnly);
      if (heart.length && (tier === 1 || rand() < 0.35)) cards.push({ id: heart[0], level: tier === 1 ? 1 : rollLevel(tier, true) });
      if (!cards.some((c) => ORDER.indexOf(CARDS[c.id].rarity) >= 2)) {
        const epic = pool('epic');
        if (epic.length) cards.push({ id: pickFrom(epic, avoid), level: rollLevel(tier, true) });
      }
    }
    let guard = 0;
    while (cards.length < 3 && guard++ < 50) {
      const r = pickRarity(w);
      const list = pool(r);
      if (!list.length) continue;
      cards.push({ id: pickFrom(list, avoid), level: rollLevel(tier, isCore) });
    }
    while (cards.length < 3) cards.push({ id: pickFrom(pool('common').length ? pool('common') : Object.keys(CARDS).filter((id) => !CARDS[id].coreOnly), avoid), level: 1 });

    // deeper layers: never an all-common chest
    if ((tier > 1 || layer >= 2) && cards.every((c) => CARDS[c.id].rarity === 'common')) {
      const rares = pool('rare');
      if (rares.length) cards[Math.floor(rand() * 3)] = { id: pickFrom(rares, avoid), level: rollLevel(tier, isCore) };
    }
    // tier 2+ cores: at least one card above level 1
    if (isCore && tier > 1 && cards.every((c) => c.level === 1)) cards[cards.length - 1].level = 2;
    // safety net: never three identical
    if (cards[0].id === cards[1].id && cards[1].id === cards[2].id) {
      const alt = Object.keys(CARDS).filter((id) => id !== cards[0].id && !CARDS[id].coreOnly);
      if (alt.length) cards[2] = { id: alt[Math.floor(rand() * alt.length)], level: cards[2].level };
    }
    // show best first: rarity then level (the reveal builds up to the best card last)
    cards.sort((a, b) => ORDER.indexOf(CARDS[a.id].rarity) - ORDER.indexOf(CARDS[b.id].rarity) || a.level - b.level);
    for (const c of cards) c.level = Math.max(1, Math.min(CARDS[c.id].levels?.length || 3, c.level));
    const gold = Math.round((L.chestGold || 20) * (1 + rand() * 0.15));
    return { cards, gold, ...rollExtras(L) };
  }

  return {
    rollChest,
    odds: (args) => {
      const w = weights(args);
      const total = ORDER.reduce((a, r) => a + w[r], 0) || 1;
      return Object.fromEntries(ORDER.map((r) => [r, w[r] / total]));
    },
    rarityColor: (id) => RARITIES[CARDS[id]?.rarity]?.color || '#aaa',
  };
}
