// BEDROCK VAULT — gear: pickaxes (mining) + weapons (The Deep) with rarities. OWNER: gear agent.
//   ctx.gear.openGear()   the Gear panel (G key)
import { el } from '../ui/dom.js';
import { PICKAXES, WEAPONS } from '../core/data.js';
export function create(ctx) {
  function openGear() {
    ctx.ui.openPanel({ id: 'gear', title: 'Gear', refreshOn: ['gear:changed'], render(body) {
      for (const [kind, table, list] of [['pickaxe', PICKAXES, ctx.state.gear.pickaxes], ['weapon', WEAPONS, ctx.state.gear.weapons]]) {
        body.appendChild(el('h3', kind === 'pickaxe' ? 'Pickaxes' : 'Weapons'));
        for (const g of list) body.appendChild(el('div', `${table[g.id].name} (${table[g.id].rarity}) `,
          el('button.bv-btn', { onclick: () => ctx.actions.equipGear(kind, g.uid), disabled: ctx.state.gear[kind] === g.uid }, ctx.state.gear[kind] === g.uid ? 'Equipped' : 'Equip')));
      }
    } });
  }
  return { openGear };
}
