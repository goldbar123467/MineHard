// BEDROCK VAULT — gems: Polishing Works (bays) + Gem Market (NPC buyers, sets, rarity combos). OWNER: gems agent.
import * as THREE from 'three';
import { GEMS } from '../core/data.js';
export function create(ctx) {
  function update(dt) { ctx.actions.tickPolish?.(dt); }
  function start() {
    const bay = ctx.rooms?.anchor?.('factory', 'bay1');
    if (bay) ctx.interact.register({ id: 'polish-bay', zone: 'factory', position: bay.setY(1), radius: 3, prompt: () => 'Polishing bays',
      onInteract: () => { for (const id of Object.keys(ctx.state.gems.raw)) { const r = ctx.actions.startPolish(0, id); ctx.ui.toast(r.ok ? `Polishing ${GEMS[id].name}` : r.reason, r.ok ? 'good' : 'bad'); break; } } });
    const j = ctx.rooms?.anchor?.('market', 'jeweler');
    if (j) ctx.interact.register({ id: 'npc-jeweler', zone: 'market', position: j.setY(1), radius: 3, prompt: () => 'Sell gems to Mara',
      onInteract: () => { const list = Object.entries(ctx.state.gems.polished).map(([id, n]) => ({ id, n, polished: true })); const gold = list.reduce((a, g) => a + GEMS[g.id].polished * g.n, 0); if (list.length) ctx.actions.sellGems(list, gold, 'jeweler'); } });
  }
  return { start, update };
}
