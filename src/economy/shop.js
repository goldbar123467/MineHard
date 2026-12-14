// BEDROCK VAULT — the sell counter: sell cards for gold, buy/upgrade auto-miners. OWNER: agent 4 (economy).
// The counter 3D model is built by agent 5 (world/cavern.js) at LAYOUT.shop; this module owns interaction + panel.

import * as THREE from 'three';
import { el } from '../ui/dom.js';
import { LAYOUT, CARDS, MACHINES, MACHINE_ORDER, cardSellValue, machineStats, machineUnlocked, machineUnlockText } from '../core/data.js';
import { cardElement } from '../cards/cardArt.js';

export function create(ctx) {
  function open() {
    ctx.ui.openPanel({
      id: 'shop', title: 'Sell Counter', accent: '#ffd25e', wide: true,
      refreshOn: ['cards:changed', 'gold:changed', 'machine:bought', 'machine:placed', 'machine:upgraded'],
      subtitle: 'Sell cards for gold. Spend gold on auto-miners.',
      render(body) {
        body.appendChild(el('div', { style: { marginBottom: '10px', color: 'var(--bv-gold)' } }, `Gold: ${ctx.state.gold}`));
        body.appendChild(el('h3', 'Sell cards'));
        const grid = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '12px' } });
        for (const card of ctx.state.cards) {
          grid.appendChild(el('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
            cardElement(card, { size: 'sm', badge: ctx.actions.isEquipped(card.uid) ? 'Equipped' : null }),
            el('button.bv-btn.gold', { onclick: () => { const r = ctx.actions.sellCard(card.uid); ctx.ui.toast(`Sold ${CARDS[card.id].name} for ${r.gold}g`, 'gold'); } },
              `Sell — ${cardSellValue(card)}g`)));
        }
        body.appendChild(grid);
        body.appendChild(el('h3', 'Auto-miners'));
        for (const type of MACHINE_ORDER) {
          const def = MACHINES[type];
          const st = machineStats(type, 1);
          const unlocked = machineUnlocked(type, ctx.state);
          body.appendChild(el('div', { style: { margin: '8px 0' } },
            `${def.name} — ${st.dps.toFixed(1)} dmg/s — ${def.cost}g `,
            el('button.bv-btn', { disabled: !unlocked || ctx.state.gold < def.cost, onclick: () => {
              const r = ctx.actions.buyMachine(type);
              ctx.ui.toast(r.ok ? `${def.name} bought — place it on a pad` : r.reason, r.ok ? 'good' : 'bad');
            } }, unlocked ? 'Buy' : machineUnlockText(type))));
        }
        if (ctx.state.machineStock.length) body.appendChild(el('div', `Ready to place: ${ctx.state.machineStock.map((t) => MACHINES[t].name).join(', ')}`));
      },
    });
  }

  function start() {
    ctx.interact.register({
      id: 'shop',
      position: new THREE.Vector3(LAYOUT.shop.x, 1.0, LAYOUT.shop.z),
      radius: 3.4,
      prompt: () => 'Use the Sell Counter',
      onInteract: open,
    });
  }
  return { open, start };
}
