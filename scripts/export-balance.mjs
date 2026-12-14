// Export every balance number / rule table from src/core/data.js to docs/roblox/balance.json so the Roblox port
// (Luau) uses the exact same values. Run: node scripts/export-balance.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../src/core/data.js';
import { DEFAULT_MODS } from '../src/cards/effects.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cards = Object.fromEntries(Object.entries(D.CARDS).map(([id, c]) => [id, {
  name: c.name, rarity: c.rarity, glyph: c.glyph, tagline: c.tagline, coreOnly: !!c.coreOnly,
  levels: c.levels,
  text: c.levels.map((_, i) => D.cardText(id, i + 1)),
  upgradeCost: c.levels.map((_, i) => D.cardUpgradeCost({ id, level: i + 1 })),
  sellValue: c.levels.map((_, i) => D.cardSellValue({ id, level: i + 1 })),
}]));
const machines = Object.fromEntries(Object.entries(D.MACHINES).map(([k, m]) => [k, {
  ...m, unlockText: D.machineUnlockText(k), stats: m.levels.map((_, i) => D.machineStats(k, i + 1)),
}]));
D.setRunSeed(12345);
const exampleLayers = [];
for (let t = 1; t <= 2; t++) for (let l = 0; l < D.LAYERS.length; l++) {
  const L = D.layerDef(t, l);
  exampleLayers.push({ tier: t, layer: l, typeKey: L.typeKey, name: L.displayName, rarity: L.rockRarity, hp: L.hp, shardsPerHp: L.shardsPerHp, breakShards: L.breakShards, chestGold: L.chestGold, drops: L.drops });
}
const out = {
  _note: 'Generated from src/core/data.js by scripts/export-balance.mjs — do not edit by hand. Distances are meters (×3.57 for studs at 1 stud ≈ 0.28 m).',
  constants: {
    SAVE_VERSION: D.SAVE_VERSION, VEINS_PER_LAYER: D.VEINS_PER_LAYER, VEIN_SHATTER_THRESHOLD: D.VEIN_SHATTER_THRESHOLD,
    TIER_HP_MULT: D.TIER_HP_MULT, EQUIP_SLOTS: D.EQUIP_SLOTS, MAX_CARD_LEVEL: D.MAX_CARD_LEVEL, MAX_MACHINE_LEVEL: D.MAX_MACHINE_LEVEL,
    LEVEL_VALUE_MULT: D.LEVEL_VALUE_MULT, FUSE_COUNT: D.FUSE_COUNT, FUSE_NEXT: D.FUSE_NEXT,
  },
  player: D.PLAYER,
  layout: D.LAYOUT,
  layers: D.LAYERS,
  rockRarity: D.ROCK_RARITY,
  rockTypes: D.ROCK_TYPES,
  rarities: D.RARITIES,
  cards,
  firstChest: D.FIRST_CHEST,
  machines, machineOrder: D.MACHINE_ORDER,
  modifiers: {
    defaults: DEFAULT_MODS,
    merge: {
      multiply: ['damageMult', 'swingSpeed', 'machineSpeed', 'machineDamage', 'shardMult', 'goldMult'],
      add: ['critChance', 'weakSpots'], max: ['critMult', 'weakMult', 'echoMult'],
      or: ['veinShatter'], minNonZero: ['echoEvery'], caps: { critChance: 0.75 },
    },
  },
  exampleLayers,
};
fs.writeFileSync(path.join(root, 'docs/roblox/balance.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`docs/roblox/balance.json — ${Object.keys(cards).length} cards, ${Object.keys(D.ROCK_TYPES).length} rock types, ${Object.keys(machines).length} machines`);
