// BEDROCK VAULT — card modifier math. OWNER: agent 3 (cards & forge).
// computeModifiers(state) merges every equipped card's level values into one modifier set.
// combat.js (lead) consumes exactly the keys in DEFAULT_MODS — do not invent new keys without the lead.

import { CARDS } from '../core/data.js';

export const DEFAULT_MODS = Object.freeze({
  damageMult: 1, swingSpeed: 1, critChance: 0, critMult: 2, weakSpots: 0, weakMult: 1, veinShatter: false,
  echoEvery: 0, echoMult: 1, machineSpeed: 1, machineDamage: 1, shardMult: 1, goldMult: 1,
});

const MULT = ['damageMult', 'swingSpeed', 'machineSpeed', 'machineDamage', 'shardMult', 'goldMult'];
const ADD = ['critChance', 'weakSpots'];
const MAX = ['critMult', 'weakMult', 'echoMult'];

export function computeModifiers(state) {
  const m = { ...DEFAULT_MODS };
  for (const uid of state.equipped) {
    if (uid == null) continue;
    const card = state.cards.find((c) => c.uid === uid);
    if (!card) continue;
    const v = CARDS[card.id].levels[card.level - 1];
    for (const [k, val] of Object.entries(v)) {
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
