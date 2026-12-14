// BEDROCK VAULT — auto-miners on pads: placement, timing, damage, upgrades. OWNER: agent 4 (economy).
//
// For each state.machines entry this module creates a model via ctx.machineModels.create(type, level)
// on its pad, runs a cycle timer (cycle / modifiers.machineSpeed) and on each cycle calls
// ctx.combat.machineHit(machine, damage, point, normal) at the rock surface facing the pad.
// Pads: E on an empty pad places a stocked machine (or buys+places); E on an occupied pad → upgrade panel.

import * as THREE from 'three';
import { el } from '../ui/dom.js';
import { LAYOUT, MACHINES, MACHINE_ORDER, machineStats, machineUpgradeCost, machineUnlocked } from '../core/data.js';

export function create(ctx) {
  const { state } = ctx;
  const live = new Map(); // uid → { machine, model, t }

  function padPos(i) { const p = LAYOUT.pads[i]; return new THREE.Vector3(p.x, 0, p.z); }

  function spawn(machine) {
    const model = ctx.machineModels.create(machine.type, machine.level);
    const pos = padPos(machine.pad);
    model.object3D.position.copy(pos);
    model.object3D.rotation.y = Math.atan2(-pos.x, -pos.z); // face the rock (model front = -z)
    ctx.scene.add(model.object3D);
    live.set(machine.uid, { machine, model, t: Math.random(), target: null });
  }

  function syncAll() {
    for (const [uid, l] of live) { ctx.scene.remove(l.model.object3D); live.delete(uid); }
    state.machines.forEach(spawn);
  }

  function openPad(pad) {
    const m = ctx.actions.machineOnPad(pad);
    ctx.ui.openPanel({
      id: 'pad', title: m ? MACHINES[m.type].name : `Machine Pad ${pad + 1}`, accent: '#7fd4ff',
      refreshOn: ['gold:changed', 'machine:upgraded', 'machine:placed'],
      render(body, panel) {
        const mm = ctx.actions.machineOnPad(pad);
        if (mm) {
          const now = machineStats(mm.type, mm.level);
          const cost = machineUpgradeCost(mm);
          body.appendChild(el('div', `Level ${mm.level}: ${now.damage} dmg every ${now.cycle}s (${now.dps.toFixed(1)} dmg/s)`));
          if (cost != null) {
            const nx = machineStats(mm.type, mm.level + 1);
            body.appendChild(el('div', `Next: ${nx.damage} dmg every ${nx.cycle}s (${nx.dps.toFixed(1)} dmg/s)`));
            body.appendChild(el('button.bv-btn', { disabled: state.gold < cost, onclick: () => {
              const r = ctx.actions.upgradeMachine(mm.uid); ctx.ui.toast(r.ok ? 'Upgraded!' : r.reason, r.ok ? 'good' : 'bad');
            } }, `Upgrade — ${cost}g`));
          }
          return;
        }
        for (const type of MACHINE_ORDER) {
          const def = MACHINES[type];
          const inStock = state.machineStock.includes(type);
          body.appendChild(el('div', { style: { margin: '8px 0' } }, `${def.name} — ${machineStats(type, 1).dps.toFixed(1)} dmg/s `,
            el('button.bv-btn', { disabled: !inStock && (!machineUnlocked(type, state) || state.gold < def.cost), onclick: () => {
              const r = inStock ? ctx.actions.placeMachine(type, pad) : ctx.actions.buyAndPlace(type, pad);
              if (r.ok) panel.close(); else ctx.ui.toast(r.reason, 'bad');
            } }, inStock ? 'Place from stock' : `Buy & place — ${def.cost}g`)));
        }
      },
    });
  }

  function start() {
    LAYOUT.pads.forEach((p, i) => {
      ctx.interact.register({
        id: `pad-${i}`,
        position: new THREE.Vector3(p.x, 0.5, p.z),
        radius: 3.0,
        prompt: () => {
          const m = ctx.actions.machineOnPad(i);
          if (m) return `Upgrade ${MACHINES[m.type].name}`;
          if (state.machineStock.length) return `Place ${MACHINES[state.machineStock[0]].name}`;
          return 'Machine pad — buy an auto-miner';
        },
        onInteract: () => {
          const m = ctx.actions.machineOnPad(i);
          if (!m && state.machineStock.length === 1) { ctx.actions.placeMachine(state.machineStock[0], i); return; }
          openPad(i);
        },
      });
    });
    syncAll();
  }

  ctx.events.on('machine:placed', ({ machine }) => spawn(machine));
  ctx.events.on('machine:upgraded', ({ machine }) => live.get(machine.uid)?.model.setLevel(machine.level));

  function update(dt) {
    const mods = ctx.cards.getModifiers();
    const active = ctx.combat.canDamage();
    for (const l of live.values()) {
      const st = machineStats(l.machine.type, l.machine.level);
      const cycle = st.cycle / mods.machineSpeed;
      const from = l.model.object3D.position.clone();
      from.y = l.model.toolHeight ?? 1.0;
      const s = ctx.rock.surfacePointToward(from);
      l.target = s.point;
      if (active) {
        l.t += dt / cycle;
        if (l.t >= 1) {
          l.t -= 1;
          ctx.combat.machineHit(l.machine, st.damage, s.point, s.normal);
          l.model.strike?.();
        }
      }
      l.model.update(dt, { progress: l.t, active, target: s.point });
    }
  }

  return { start, update, openPad };
}
