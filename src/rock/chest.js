// BEDROCK VAULT — the vault chest + card reveal. OWNER: agent 2 (rock & rewards).
// Visible while state.rock.phase is 'broken' or 'opened'. E opens it → ctx.progression.openChest() →
// reveal panel (mouse released) with the three cards → closing the panel calls ctx.progression.closeChest().

import * as THREE from 'three';
import { el } from '../ui/dom.js';
import { LAYOUT, CARDS, cardSellValue } from '../core/data.js';
import { cardElement } from '../cards/cardArt.js';

export function create(ctx) {
  const { state } = ctx;
  const group = new THREE.Group();
  group.position.set(LAYOUT.chestPos.x, 0, LAYOUT.chestPos.z);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.8), new THREE.MeshStandardMaterial({ color: '#6b4422' }));
  base.position.y = 0.35;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.25, 0.8), new THREE.MeshStandardMaterial({ color: '#8a5a2b' }));
  lid.position.y = 0.82;
  group.add(base, lid);
  ctx.scene.add(group);

  function sync() { group.visible = state.rock.phase !== 'intact'; }

  function showReveal(cards, chest) {
    ctx.ui.openPanel({
      id: 'chest', title: 'Vault Chest', accent: '#ffd25e', closeOnE: true,
      subtitle: `+${chest.gold} gold`,
      onClose: () => ctx.progression.closeChest(),
      render(body) {
        const row = el('div', { style: { display: 'flex', gap: '18px', justifyContent: 'center' } });
        for (const card of cards) {
          const owned = ctx.state.cards.find((c) => c.uid === card.uid);
          row.appendChild(el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' } },
            cardElement(card, { size: 'lg' }),
            el('div', { style: { color: 'var(--bv-gold)', fontSize: '13px' } }, `Sells for ${cardSellValue(card)}g`),
            owned ? el('button.bv-btn.good', { disabled: ctx.actions.isEquipped(card.uid), onclick: () => {
              const r = ctx.actions.equipCard(card.uid);
              ctx.ui.toast(r.ok ? `Equipped ${CARDS[card.id].name}` : r.reason, r.ok ? 'good' : 'bad');
              ctx.ui.currentPanel()?.rerender();
            } }, ctx.actions.isEquipped(card.uid) ? 'Equipped' : 'Equip') : null));
        }
        body.appendChild(row);
        body.appendChild(el('div', { style: { textAlign: 'center', marginTop: '16px' } },
          el('button.bv-btn.gold', { onclick: () => ctx.ui.closePanel() }, 'Collect & dig deeper')));
      },
    });
  }

  ctx.events.on('chest:open', ({ cards, chest }) => { lid.rotation.x = -1.2; showReveal(cards, chest); });
  ctx.events.on('rock:break', sync);
  ctx.events.on('rock:layerStart', () => { lid.rotation.x = 0; sync(); });

  function start() {
    ctx.interact.register({
      id: 'chest',
      position: new THREE.Vector3(LAYOUT.chestPos.x, 0.6, LAYOUT.chestPos.z),
      radius: 3.2,
      enabled: () => state.rock.phase === 'broken',
      prompt: () => 'Open the vault chest',
      onInteract: () => ctx.progression.openChest(),
      priority: 10,
    });
    sync();
  }
  return { object3D: group, start };
}
