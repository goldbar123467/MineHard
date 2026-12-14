// BEDROCK VAULT — gear looks + stat helpers shared by the Gear panel, the chest reveal, the Sell Counter and the
// viewmodels. OWNER: gear agent. Balance numbers stay in src/core/data.js (PICKAXES, WEAPONS, UNARMED, GEAR_SELL).
//
//   PICK_LOOK[id]      palette for a pickaxe (icon painter + procedural model): head [hi, mid, lo], handle, wrap,
//                      band, glow (emissive, null = none), trail (swing ribbon color)
//   WEAPON_LOOK[id]    same for weapons + type: 'blade' | 'axe' | 'hammer' (decides the swing: slash vs smash)
//   pickVariant(id)    'iron' | 'copper' | 'cobalt' | 'ember' | 'sunforged' (GLB name pickaxe_<variant>)
//   pickaxeLines(id)   readable mod lines: ['Swing damage ×1.6', '10% faster swings']
//   pickaxePower(id)   one number to compare pickaxes (×1 = the iron starter)
//   weaponStats(def)   { damage, perSec, dps, reach, arc, knockback } for a WEAPONS entry (or UNARMED)
//   gearScore(kind, id) comparable score (null id = starter / unarmed) · bestGear(state, kind) → uid | null

import { PICKAXES, WEAPONS, UNARMED, RARITIES } from '../core/data.js';

export const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };

export const PICK_LOOK = {
  iron_pick:      { head: ['#eef1f5', '#9aa3ad', '#434a52'], handle: '#8d5c35', wrap: '#3d2416', band: '#c99a45', glow: null, trail: '#ffd9a0' },
  copper_pick:    { head: ['#ffd9b4', '#d27c43', '#6e3014'], handle: '#a36d3e', wrap: '#4f2812', band: '#e8a15e', glow: null, trail: '#ffc38e' },
  cobalt_pick:    { head: ['#d6ebff', '#3d7fe6', '#10285c'], handle: '#3a2a22', wrap: '#1c2c4c', band: '#a9c4e6', glow: '#3f9bff', trail: '#8fd0ff' },
  ember_pick:     { head: ['#ffb27a', '#3c2822', '#110b09'], handle: '#2b1a13', wrap: '#4a170a', band: '#ff7a2a', glow: '#ff5418', trail: '#ff8a3a' },
  sunforged_pick: { head: ['#fffbe8', '#ffd35e', '#a8660a'], handle: '#efe1c2', wrap: '#f3e7cd', band: '#ffd35e', glow: '#ffc53d', trail: '#ffe7a0' },
};

export const WEAPON_LOOK = {
  rusty_shortsword:     { type: 'blade', blade: ['#e2c6a8', '#9a6a48', '#4a2c1c'], handle: '#4a3020', band: '#8a6a4a', glow: null, trail: '#ffd2a8' },
  miner_hatchet:        { type: 'axe', blade: ['#f1f4f7', '#9ba4ae', '#454c55'], handle: '#9a6638', band: '#5a5f66', glow: null, trail: '#e6eef6' },
  cobalt_blade:         { type: 'blade', blade: ['#e4f2ff', '#4f8fea', '#132e66'], handle: '#1d2b48', band: '#b8cce6', glow: '#46a2ff', trail: '#8fd0ff' },
  ember_axe:            { type: 'axe', blade: ['#ffc08a', '#40281f', '#120a08'], handle: '#2a1812', band: '#ff7a2a', glow: '#ff5418', trail: '#ff8a3a' },
  void_hammer:          { type: 'hammer', blade: ['#d9c4ff', '#4a3570', '#140d22'], handle: '#221a2e', band: '#9a7ad8', glow: '#a45cff', trail: '#c49bff' },
  sunforged_greatsword: { type: 'blade', blade: ['#fffbea', '#ffd35e', '#a8660a'], handle: '#f0e2c2', band: '#ffd35e', glow: '#ffc53d', trail: '#ffe7a0' },
};
export const UNARMED_LOOK = PICK_LOOK.iron_pick;

export function pickVariant(id) {
  if (!id || id === 'iron_pick' || !PICKAXES[id]) return 'iron';
  return id.replace(/_pick$/, '');
}
export function weaponType(id) { return WEAPON_LOOK[id]?.type || 'blade'; }
export function lookOf(kind, id) { return kind === 'pickaxe' ? (PICK_LOOK[id] || PICK_LOOK.iron_pick) : (WEAPON_LOOK[id] || null); }
export function rarityOf(kind, id) {
  if (kind === 'pickaxe') return PICKAXES[id || 'iron_pick']?.rarity || 'common';
  return id ? (WEAPONS[id]?.rarity || 'common') : 'common';
}
export function rarityColor(r) { return RARITIES[r]?.color || '#a9b4bf'; }

const n2 = (n) => String(Math.round(n * 100) / 100);

/** Readable lines for a pickaxe's mods ("Swing damage ×1.6", "10% faster swings"). */
export function pickaxeLines(id) {
  const m = PICKAXES[id]?.mods || {};
  const out = [];
  if (m.damageMult && m.damageMult !== 1) out.push({ icon: '⚒', text: `Swing damage ×${n2(m.damageMult)}` });
  if (m.swingSpeed && m.swingSpeed !== 1) out.push({ icon: '⏱', text: `${Math.round((m.swingSpeed - 1) * 100)}% faster swings` });
  if (m.critChance) out.push({ icon: '✦', text: `${Math.round(m.critChance * 100)}% crit chance${m.critMult ? ` · crits ×${n2(m.critMult)}` : ''}` });
  else if (m.critMult) out.push({ icon: '✦', text: `Crits ×${n2(m.critMult)}` });
  if (m.weakSpots) out.push({ icon: '◎', text: `+${m.weakSpots} weak spot${m.weakSpots > 1 ? 's' : ''}` });
  if (m.weakMult && m.weakMult !== 1) out.push({ icon: '◎', text: `Weak hits ×${n2(m.weakMult)}` });
  if (m.shardMult && m.shardMult !== 1) out.push({ icon: '◆', text: `Ore shards ×${n2(m.shardMult)}` });
  if (m.goldMult && m.goldMult !== 1) out.push({ icon: '●', text: `Chest gold ×${n2(m.goldMult)}` });
  if (m.machineDamage && m.machineDamage !== 1) out.push({ icon: '⚙', text: `Auto-miner damage ×${n2(m.machineDamage)}` });
  if (m.machineSpeed && m.machineSpeed !== 1) out.push({ icon: '⚙', text: `Auto-miners ${Math.round((m.machineSpeed - 1) * 100)}% faster` });
  return out;
}
/** One line: "Swing damage ×1.6 · 10% faster swings" (or the starter text). */
export function pickaxeSummary(id) {
  const l = pickaxeLines(id);
  return l.length ? l.map((x) => x.text).join(' · ') : 'No bonuses — base swing damage';
}
/** Expected mining output vs the iron starter (damage × speed × average crit). */
export function pickaxePower(id) {
  const m = PICKAXES[id || 'iron_pick']?.mods || {};
  const crit = (m.critChance || 0) * ((m.critMult || 2) - 1);
  return (m.damageMult || 1) * (m.swingSpeed || 1) * (1 + crit);
}
export function weaponStats(def) {
  const d = def || UNARMED;
  const perSec = 1 / Math.max(0.05, d.cooldown || UNARMED.cooldown);
  return { damage: d.damage, perSec, dps: d.damage * perSec, reach: d.range, arc: d.arc, knockback: d.knockback || 0 };
}
export function weaponSummary(id) {
  const s = weaponStats(id ? WEAPONS[id] : UNARMED);
  return `${s.damage} damage · ${n2(s.perSec)} hits/s · ${n2(s.reach)} m reach · ${s.arc}° arc${s.knockback ? ` · knockback ${s.knockback}` : ''}`;
}

/** Comparable score: higher = better. id null = starter pickaxe / unarmed. */
export function gearScore(kind, id) {
  if (kind === 'pickaxe') return pickaxePower(id || 'iron_pick');
  const s = weaponStats(id ? WEAPONS[id] : UNARMED);
  return s.dps * (1 + (s.arc - 60) / 360) * (1 + (s.reach - 2.2) * 0.15) * (1 + s.knockback * 0.02);
}
/** uid of the best owned item of a kind (null = the starter / unarmed is best). */
export function bestGear(state, kind) {
  const list = state.gear?.[kind === 'pickaxe' ? 'pickaxes' : 'weapons'] || [];
  let best = null, bestS = gearScore(kind, null);
  for (const g of list) {
    const s = gearScore(kind, g.id);
    if (s > bestS + 1e-9 || (best && Math.abs(s - bestS) < 1e-9 && g.uid === state.gear[kind])) { best = g.uid; bestS = s; }
  }
  return best;
}
export const n2fmt = n2;
