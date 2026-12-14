// BEDROCK VAULT — the Forge station: upgrade cards with ore shards. OWNER: agent 3 (cards & forge).
// The forge 3D model is built by agent 5 (world/cavern.js) at LAYOUT.forge; this module owns the interaction + panel.

import * as THREE from 'three';
import { el } from '../ui/dom.js';
import { CARDS, LAYOUT, cardUpgradeCost, cardText, MAX_CARD_LEVEL } from '../core/data.js';
import { cardElement } from './cardArt.js';

export function create(ctx) {
  function open() {
    ctx.ui.openPanel({
      id: 'forge', title: 'The Forge', accent: '#ff7a2f', refreshOn: ['cards:changed', 'shards:changed'],
      subtitle: 'Spend ore shards to raise a card one level.',
      render(body) {
        body.appendChild(el('div', { style: { marginBottom: '12px' } }, `Ore shards: ${Math.floor(ctx.state.shards)}`));
        for (const card of ctx.state.cards) {
          const cost = cardUpgradeCost(card);
          const row = el('div', { style: { display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '12px' } },
            cardElement(card, { size: 'sm' }),
            el('div', { style: { flex: 1 } },
              el('div', `Now: ${cardText(card.id, card.level)}`),
              card.level < MAX_CARD_LEVEL ? el('div', { style: { color: 'var(--bv-good)', marginTop: '6px' } }, `Next: ${cardText(card.id, card.level + 1)}`) : el('div', 'MAX LEVEL')),
            cost != null ? el('button.bv-btn', { disabled: ctx.state.shards < cost, onclick: () => {
              const r = ctx.actions.upgradeCard(card.uid);
              ctx.ui.toast(r.ok ? `${CARDS[card.id].name} → Level ${r.level}` : r.reason, r.ok ? 'good' : 'bad');
            } }, `Forge — ${cost} shards`) : null);
          body.appendChild(row);
        }
        if (!ctx.state.cards.length) body.appendChild(el('div', 'No cards yet. Break the rock and open the chest.'));
      },
    });
  }

  function start() {
    ctx.interact.register({
      id: 'forge',
      position: new THREE.Vector3(LAYOUT.forge.x, 1.0, LAYOUT.forge.z),
      radius: 3.4,
      prompt: () => 'Use the Forge',
      onInteract: open,
    });
  }
  return { open, start };
}
