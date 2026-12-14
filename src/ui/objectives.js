// BEDROCK VAULT — guided objective tracker (top-right). OWNER: lead.
// Shows the first unfinished step of the core loop so a new player always knows what to do next.

import { el, injectStyle } from './dom.js';
import { MACHINES, depthOf, LAYERS } from '../core/data.js';

const CSS = `
#bv-objective { position: absolute; top: 18px; right: 18px; width: 290px; padding: 10px 14px 12px; background: rgba(12,10,9,0.72);
  border-left: 3px solid var(--bv-amber); font-size: 14px; transition: opacity 0.3s; }
#bv-objective .k { font-size: 11px; letter-spacing: 0.25em; color: var(--bv-amber); text-transform: uppercase; }
#bv-objective .t { font-size: 16px; margin-top: 4px; line-height: 1.3; }
#bv-objective .h { font-size: 12px; color: var(--bv-muted); margin-top: 4px; line-height: 1.35; }
#bv-objective.flash { animation: bv-obj-flash 0.9s ease-out; }
@keyframes bv-obj-flash { 0% { background: rgba(110,227,154,0.45); } }
`;

export function createObjectives(ctx) {
  injectStyle('objectives', CSS);
  const box = el('div', { id: 'bv-objective' }, el('div.k', 'Objective'), el('div.t'), el('div.h'));
  ctx.ui.layer('hud', 2).appendChild(box);
  const tEl = box.querySelector('.t');
  const hEl = box.querySelector('.h');
  let lastKey = '';
  let acc = 0;

  function current() {
    const s = ctx.state;
    const st = s.stats;
    const depth = depthOf(s.rock.tier, s.rock.layer);
    if (st.layersBroken === 0) return { key: 'mine', t: 'Swing at the giant rock', h: 'Click or hold the left mouse button while aiming at the rock.' };
    if (s.rock.phase === 'broken') return { key: 'chest', t: 'Open the vault chest', h: 'Walk up to the chest inside the split rock and press E.' };
    if (st.firstEquipAt == null && s.cards.length) return { key: 'equip', t: 'Equip a card', h: 'Press Tab to open your cards and put one in an equip slot.' };
    if (st.firstUpgradeAt == null) return { key: 'upgrade', t: 'Upgrade a card at the Forge', h: `The forge is on your right. Upgrades cost ore shards — you have ${Math.floor(s.shards)}.` };
    if (s.machines.length === 0 && s.machineStock.length === 0) {
      if (s.gold < MACHINES.piston.cost) return { key: 'sell', t: `Sell spare cards for gold`, h: `The sell counter is on your left. A Piston Hammer costs ${MACHINES.piston.cost}g — you have ${s.gold}g.` };
      return { key: 'buy', t: 'Buy a Piston Hammer', h: 'At the counter, or press E on any machine pad around the rock.' };
    }
    if (s.machines.length === 0) return { key: 'place', t: 'Place your machine on a pad', h: 'Walk to a glowing pad around the rock and press E.' };
    if (depth < 2) return { key: 'layer2', t: 'Break the next layer together', h: 'Your machine works while you mine — and while you shop.' };
    if (st.tierCompleteAt == null) {
      const coreIdx = LAYERS.length - 1;
      return { key: `core-${depth}`, t: 'Breach the Crystal Core', h: `Layer ${s.rock.layer + 1} of ${coreIdx + 1}. Upgrade cards, add machines, dig deeper.` };
    }
    return { key: `deeper-${s.rock.tier}`, t: `Dig deeper — Tier ${s.rock.tier}`, h: 'Every layer is tougher, and every chest is richer.' };
  }

  function update(dt) {
    acc += dt;
    if (acc < 0.25) return;
    acc = 0;
    const o = current();
    if (o.key !== lastKey) {
      if (lastKey) { box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash'); }
      lastKey = o.key;
    }
    tEl.textContent = o.t;
    hEl.textContent = o.h;
  }

  return { update, current };
}
