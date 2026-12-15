// BEDROCK VAULT — card modifier math + human-readable stat formatting. OWNER: agent 3 (cards & forge).
//
//   computeModifiers(state)        → merged modifiers of every equipped card (keys = DEFAULT_MODS, closed set)
//   DEFAULT_MODS                   → the neutral modifier set (combat.js consumes exactly these keys)
//   describeModifiers(mods)        → ['Swing damage ×2.2', 'Swing speed +40%', …]  (only non-neutral lines)
//   modifierLines(mods)            → [{ key, text, tone }] richer form of describeModifiers (tone: 'player'|'machine'|'loot')
//   STAT_INFO[key]                 → { label, fmt(value), tone } per-card stat formatting
//   cardStats(id, level)           → [{ key, label, value, raw }] for one card level (every key the card ever uses)
//   compareCardLevels(id, level)   → [{ key, label, now, next, changed, added }] level → level + 1 (null at max)
//
// combat.js (lead) consumes exactly the keys in DEFAULT_MODS — do not invent new keys without the lead.

import { CARDS, MAX_CARD_LEVEL, ordinal, PICKAXES, pickSkillMods } from '../core/data.js';

export const DEFAULT_MODS = Object.freeze({
  damageMult: 1, swingSpeed: 1, critChance: 0, critMult: 2, weakSpots: 0, weakMult: 1, veinShatter: false,
  echoEvery: 0, echoMult: 1, machineSpeed: 1, machineDamage: 1, shardMult: 1, goldMult: 1,
  gemChance: 0, chestGems: 0,   // 100-card set: raw gems from your hits / extra raw gems in every chest
});

const MULT = ['damageMult', 'swingSpeed', 'machineSpeed', 'machineDamage', 'shardMult', 'goldMult'];
const ADD = ['critChance', 'weakSpots', 'gemChance', 'chestGems'];
const MAX = ['critMult', 'weakMult', 'echoMult'];

export function computeModifiers(state) {
  const m = { ...DEFAULT_MODS };
  // the equipped pickaxe acts like an always-on card (expansion: PICKAXES in data.js)
  const pg = state.gear?.pickaxe != null ? state.gear.pickaxes?.find((g) => g.uid === state.gear.pickaxe) : null;
  const pmods = (pg && PICKAXES[pg.id]?.mods) || {};
  for (const [k, val] of Object.entries(pmods)) {
    if (MULT.includes(k)) m[k] *= val;
    else if (ADD.includes(k)) m[k] += val;
    else if (MAX.includes(k)) m[k] = Math.max(m[k], val);
  }
  for (const uid of state.equipped || []) {
    if (uid == null) continue;
    const card = state.cards.find((c) => c.uid === uid);
    if (!card || !CARDS[card.id]) continue;
    const levels = CARDS[card.id].levels;
    const v = levels[Math.max(0, Math.min(levels.length, card.level) - 1)];
    for (const [k, val] of Object.entries(v)) {
      // beta: a card's auto-miner effect only works as a Machine Part (socketed per machine type in the Workshop)
      if (k === 'machineSpeed' || k === 'machineDamage') continue;
      if (MULT.includes(k)) m[k] *= val;
      else if (ADD.includes(k)) m[k] += val;
      else if (MAX.includes(k)) m[k] = Math.max(m[k], val);
      else if (k === 'veinShatter') m.veinShatter = m.veinShatter || !!val;
      else if (k === 'echoEvery') m.echoEvery = m.echoEvery ? Math.min(m.echoEvery, val) : val;
    }
  }
  // the pickaxe's Workshop skills (gem-paid)
  const ps = pickSkillMods(state);
  m.damageMult *= ps.damageMult; m.swingSpeed *= ps.swingSpeed; m.shardMult *= ps.shardMult; m.critChance += ps.critChance;
  m.critChance = Math.min(0.75, m.critChance);
  m.gemChance = Math.min(0.1, m.gemChance);   // the pickaxe skill's Gem Sense adds on top (combat.js)
  return m;
}

// --------------------------------------------------------------------------- formatting
/** Trim a number to at most 2 decimals without trailing zeros: 2.2 → "2.2", 3 → "3", 1.25 → "1.25". */
export function num(n) { return String(Math.round(n * 100) / 100); }
const plusPct = (m) => `+${Math.round((m - 1) * 100)}%`;
const times = (m) => `×${num(m)}`;

/** Per-card stat formatting. Card text in data.js uses "+60%" for multipliers, so per-card rows do too. */
export const STAT_INFO = {
  damageMult:    { label: 'Swing damage',      fmt: plusPct, tone: 'player' },
  swingSpeed:    { label: 'Swing speed',       fmt: plusPct, tone: 'player' },
  critChance:    { label: 'Crit chance',       fmt: (v) => `${Math.round(v * 100)}%`, tone: 'player' },
  critMult:      { label: 'Crit damage',       fmt: times, tone: 'player' },
  weakSpots:     { label: 'Weak spots',        fmt: (v) => `${v}`, tone: 'player' },
  weakMult:      { label: 'Weak-spot damage',  fmt: times, tone: 'player' },
  veinShatter:   { label: 'Vein shatter',      fmt: (v) => (v ? 'YES' : '—'), tone: 'player' },
  echoEvery:     { label: 'Echo hit',          fmt: (v) => (v ? `every ${ordinal(v)} swing` : '—'), tone: 'player' },
  echoMult:      { label: 'Echo damage',       fmt: times, tone: 'player' },
  machineSpeed:  { label: 'Auto-miner speed',  fmt: plusPct, tone: 'machine' },
  machineDamage: { label: 'Auto-miner damage', fmt: plusPct, tone: 'machine' },
  shardMult:     { label: 'Ore shards',        fmt: plusPct, tone: 'loot' },
  goldMult:      { label: 'Chest gold',        fmt: times, tone: 'loot' },
  gemChance:     { label: 'Gem per hit',       fmt: (v) => `${num(v * 100)}%`, tone: 'loot' },
  chestGems:     { label: 'Chest gems',        fmt: (v) => `+${v}`, tone: 'loot' },
};
const STAT_ORDER = Object.keys(STAT_INFO);

function keysOf(id) {
  const keys = new Set();
  for (const lv of CARDS[id].levels) for (const k of Object.keys(lv)) if (STAT_INFO[k]) keys.add(k);
  return STAT_ORDER.filter((k) => keys.has(k));
}

function fmtStat(key, v) { return v == null ? '—' : STAT_INFO[key].fmt(v); }

/** Every stat the card uses, at `level` (1-based). Keys the card only gains later read "—". */
export function cardStats(id, level) {
  const lv = CARDS[id].levels[level - 1] || {};
  return keysOf(id).map((key) => ({ key, label: STAT_INFO[key].label, raw: lv[key], value: lv[key] == null ? '—' : fmtStat(key, lv[key]) }));
}

/** Side-by-side rows for level → level + 1. Returns null when the card is already at max. */
export function compareCardLevels(id, level) {
  if (level >= MAX_CARD_LEVEL || !CARDS[id].levels[level]) return null;
  const a = CARDS[id].levels[level - 1] || {};
  const b = CARDS[id].levels[level] || {};
  return keysOf(id).map((key) => {
    const now = a[key] == null ? '—' : fmtStat(key, a[key]);
    const next = b[key] == null ? '—' : fmtStat(key, b[key]);
    return { key, label: STAT_INFO[key].label, now, next, changed: now !== next, added: (a[key] == null || a[key] === false) && b[key] != null && b[key] !== false };
  });
}

/** Rich lines for a merged modifier set; only what differs from neutral. */
export function modifierLines(m) {
  const out = [];
  const push = (key, text, tone = STAT_INFO[key]?.tone || 'player') => out.push({ key, text, tone });
  if (m.damageMult !== 1) push('damageMult', `Swing damage ×${num(m.damageMult)}`);
  if (m.swingSpeed !== 1) push('swingSpeed', `Swing speed ${plusPct(m.swingSpeed)}`);
  if (m.critChance > 0) push('critChance', `${Math.round(m.critChance * 100)}% crit chance · crits ×${num(m.critMult)}`);
  if (m.weakSpots > 0) push('weakSpots', `${m.weakSpots} weak spot${m.weakSpots > 1 ? 's' : ''} · weak hits ×${num(m.weakMult)}`);
  if (m.veinShatter) push('veinShatter', 'Weak-spot hits shatter a whole vein');
  if (m.echoEvery > 0) push('echoEvery', `Every ${ordinal(m.echoEvery)} swing hits twice${m.echoMult !== 1 ? ` (echo ×${num(m.echoMult)})` : ''}`);
  if (m.machineSpeed !== 1) push('machineSpeed', `Auto-miners cycle ${plusPct(m.machineSpeed)} faster`);
  if (m.machineDamage !== 1) push('machineDamage', `Auto-miner damage ×${num(m.machineDamage)}`);
  if (m.shardMult !== 1) push('shardMult', `Ore shards ×${num(m.shardMult)}`);
  if (m.goldMult !== 1) push('goldMult', `Chest gold ×${num(m.goldMult)}`);
  if (m.gemChance > 0) push('gemChance', `${num(m.gemChance * 100)}% chance per hit for a raw gem`);
  if (m.chestGems > 0) push('chestGems', `+${m.chestGems} raw gem${m.chestGems > 1 ? 's' : ''} in every chest`);
  return out;
}

/** Short summary lines ("Swing damage ×2.2") for HUD / inventory. Empty array = no bonuses. */
export function describeModifiers(mods) {
  return modifierLines({ ...DEFAULT_MODS, ...(mods || {}) }).map((l) => l.text);
}
