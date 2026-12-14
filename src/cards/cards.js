// BEDROCK VAULT — card system: modifiers cache + inventory/equip panel. OWNER: agent 3 (cards & forge).
//
//   ctx.cards.getModifiers()   → merged modifiers of equipped cards (cached; invalidated on cards:changed)
//   ctx.cards.openInventory()  → opens the "Your Cards" panel (Tab)
//   ctx.cards.equippedCards()  → [card|null, card|null]

import { computeModifiers } from './effects.js';
import { cardElement } from './cardArt.js';
import { el, injectStyle } from '../ui/dom.js';
import { CARDS, EQUIP_SLOTS } from '../core/data.js';

const CSS = `
.bv-inv-slots { display: flex; gap: 16px; margin-bottom: 18px; }
.bv-inv-slot { flex: 0 0 auto; display: flex; flex-direction: column; gap: 6px; align-items: center; }
.bv-inv-empty { width: 170px; height: 236px; border: 2px dashed rgba(255,255,255,0.2); border-radius: 10px; display: flex; align-items: center; justify-content: center; color: var(--bv-muted); }
.bv-inv-grid { display: flex; flex-wrap: wrap; gap: 14px; }
.bv-inv-item { display: flex; flex-direction: column; gap: 6px; align-items: center; }
.bv-inv-h { font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--bv-muted); margin: 6px 0 10px; }
`;

export function create(ctx) {
  injectStyle('cards-inv', CSS);
  let cache = null;
  ctx.events.on('cards:changed', () => { cache = null; });
  ctx.events.on('save:loaded', () => { cache = null; });

  function getModifiers() {
    if (!cache) cache = computeModifiers(ctx.state);
    return cache;
  }

  function equippedCards() {
    return ctx.state.equipped.map((uid) => (uid == null ? null : ctx.state.cards.find((c) => c.uid === uid) || null));
  }

  function openInventory() {
    ctx.ui.openPanel({
      id: 'cards', title: 'Your Cards', subtitle: 'Two equip slots. Equipped cards change how you mine.',
      refreshOn: ['cards:changed'],
      render(body) {
        const slots = el('div.bv-inv-slots');
        equippedCards().forEach((card, i) => {
          slots.appendChild(el('div.bv-inv-slot',
            card ? cardElement(card) : el('div.bv-inv-empty', `Slot ${i + 1} empty`),
            card ? el('button.bv-btn', { onclick: () => ctx.actions.unequipCard(card.uid) }, 'Unequip') : null));
        });
        body.append(el('div.bv-inv-h', 'Equipped'), slots, el('div.bv-inv-h', `Collection (${ctx.state.cards.length})`));
        const grid = el('div.bv-inv-grid');
        for (const card of ctx.state.cards) {
          if (ctx.actions.isEquipped(card.uid)) continue;
          grid.appendChild(el('div.bv-inv-item', cardElement(card, { size: 'sm' }),
            el('button.bv-btn.good', { onclick: () => {
              const r = ctx.actions.equipCard(card.uid);
              if (!r.ok) ctx.ui.toast(r.reason, 'bad'); else ctx.ui.toast(`Equipped ${CARDS[card.id].name}`, 'good');
            } }, 'Equip')));
        }
        if (!grid.children.length) grid.appendChild(el('div', { style: { color: 'var(--bv-muted)' } }, 'No spare cards. Open chests to find more.'));
        body.appendChild(grid);
      },
    });
  }

  return { getModifiers, equippedCards, openInventory, slots: EQUIP_SLOTS };
}
