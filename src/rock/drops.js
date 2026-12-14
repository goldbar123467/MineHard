// BEDROCK VAULT — chest contents. OWNER: agent 2 (rock & rewards).
//   ctx.drops.rollChest({ tier, layer, depth, isCore }) → { cards: [{ id, level }], gold }
// (The very first chest is fixed by the lead in data.FIRST_CHEST; this handles every later chest.)

import { CARDS, layerDef } from '../core/data.js';

export function create(ctx) {
  function pickRarity(weights) {
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const [k, w] of Object.entries(weights)) { if ((r -= w) <= 0) return k; }
    return 'common';
  }
  function pickCard(rarity) {
    const pool = Object.entries(CARDS).filter(([, d]) => d.rarity === rarity && !d.coreOnly).map(([id]) => id);
    return pool[Math.floor(Math.random() * pool.length)] || 'heavy_head';
  }
  function rollChest({ tier, layer, isCore }) {
    const L = layerDef(tier, layer);
    const cards = [];
    if (isCore && tier === 1) cards.push({ id: 'heart_of_vault', level: 1 });
    while (cards.length < 3) cards.push({ id: pickCard(pickRarity(L.drops)), level: 1 });
    return { cards, gold: L.chestGold };
  }
  return { rollChest };
}
