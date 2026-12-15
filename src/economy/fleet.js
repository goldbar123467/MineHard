// BEDROCK VAULT — Machine Fleet: every pad and its machine on one page. OWNER: lead.
//
//   ctx.fleet.open()   panel (also the M key, and "Fleet" in a machine's pad panel)
// Per pad: the machine (art, level pips, effective damage/s, cycle, working / idle / tuned-up status, mastery star) with
// its own Upgrade + Workshop buttons; empty pads and build sites say what they need. At the top: totals (machines,
// damage/s, ore/min up the lift, shards/min) and "Upgrade all affordable" — buys the cheapest upgrade again and again
// until the gold runs out (the panel says what it spent).

import { el, injectStyle } from '../ui/dom.js';
import { LAYOUT, MACHINES, MAX_MACHINE_LEVEL, machineUpgradeCost, padBuilt, padBuildable, skillOwned, SKILL_MASTERY, layerDef } from '../core/data.js';
import { machineArt, machineColor, levelPips, num, padName } from './econ.js';

const CSS = `
.bvf { display: flex; flex-direction: column; gap: 12px; }
.bvf-top { display: flex; gap: 10px; flex-wrap: wrap; align-items: stretch; }
.bvf-stat { padding: 8px 14px; border-radius: 10px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09); min-width: 110px; }
.bvf-stat .v { font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.bvf-stat .k { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-muted); }
.bvf-top .sp { flex: 1; }
.bvf-top .bv-btn { align-self: center; padding: 10px 16px; }
.bvf-note { font-size: 13px; color: var(--bv-good); min-height: 18px; }
.bvf-list { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.bvf-row { display: grid; grid-template-columns: 92px 1fr; gap: 12px; align-items: center; padding: 10px 12px; border-radius: 12px;
  background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.08); border-left: 3px solid var(--mc, rgba(255,255,255,0.15)); }
.bvf-row.empty { opacity: 0.75; border-left-style: dashed; }
.bvf-row .art svg { width: 92px; height: auto; display: block; }
.bvf-row .nm { font-weight: 800; font-size: 15px; display: flex; gap: 8px; align-items: center; }
.bvf-row .nm .star { color: #ffc24a; text-shadow: 0 0 8px rgba(255,194,74,0.7); }
.bvf-row .pad { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--bv-muted); }
.bvf-row .st { font-size: 12.5px; color: var(--bv-muted); margin-top: 3px; }
.bvf-row .st b { color: var(--bv-text); font-variant-numeric: tabular-nums; }
.bvf-row .st .on { color: var(--bv-good); } .bvf-row .st .tune { color: #ffc86a; } .bvf-row .st .idle { color: var(--bv-amber); }
.bvf-row .btns { display: flex; gap: 6px; margin-top: 7px; flex-wrap: wrap; }
.bvf-row .btns .bv-btn { padding: 5px 10px; font-size: 12.5px; }
`;

export function create(ctx) {
  const { state, events } = ctx;
  injectStyle('bv-fleet', CSS);
  let note = '';

  const machineOn = (i) => state.machines.find((m) => m.pad === i) || null;
  function upgradeAll() {
    let spent = 0, n = 0;
    for (let guard = 0; guard < 200; guard++) {
      let best = null, bestCost = Infinity;
      for (const m of state.machines) {
        const c = machineUpgradeCost(m);
        if (c != null && c <= state.gold && c < bestCost) { best = m; bestCost = c; }
      }
      if (!best) break;
      const r = ctx.actions.upgradeMachine(best.uid);
      if (!r?.ok) break;
      spent += r.cost; n++;
    }
    note = n ? `Upgraded ${n} time${n > 1 ? 's' : ''} for ${spent.toLocaleString('en-US')} gold.` : 'Nothing affordable to upgrade right now.';
  }

  function row(i, list, panel) {
    const p = LAYOUT.pads[i];
    const m = machineOn(i);
    if (!padBuilt(i, state)) {
      const chk = padBuildable(i, state);
      return el('div.bvf-row.empty', el('div.art', ''), el('div',
        el('div.pad', padName(i)), el('div.nm', 'Build site'),
        el('div.st', p.cost ? `${p.cost.toLocaleString('en-US')} gold · ${chk.ok ? 'ready to build — press E at the stakes' : chk.reason}` : '')));
    }
    if (!m) {
      return el('div.bvf-row.empty', el('div.art', ''), el('div',
        el('div.pad', padName(i)), el('div.nm', 'Empty pad'),
        el('div.st', state.machineStock.length ? `${state.machineStock.length} machine${state.machineStock.length > 1 ? 's' : ''} in stock — press E at this pad` : 'Buy a machine at the Sell Counter, then press E here')));
    }
    const def = MACHINES[m.type];
    const info = list.find((x) => x.uid === m.uid) || {};
    const cost = machineUpgradeCost(m);
    const mastered = !!SKILL_MASTERY[m.type] && skillOwned(state, m.type, 'mastery');
    const status = info.deploying ? el('span.idle', 'installing…')
      : info.boost > 0 ? el('span.tune', `tuned up · ${Math.ceil(info.boost)} s`)
        : info.active ? el('span.on', 'working') : el('span.idle', 'idle — waiting for the rock');
    return el('div.bvf-row', { style: { '--mc': machineColor(m.type) }, 'data-test': `fleet-pad-${i}` },
      el('div.art', machineArt(m.type, { width: 92 })),
      el('div',
        el('div.pad', padName(i)),
        el('div.nm', m.name ? `“${m.name}”` : (def?.name || m.type), levelPips(m.level), mastered ? el('span.star', { title: 'Mastery learned' }, '★') : ''),
        m.name ? el('div.st', def?.name || m.type) : '',
        el('div.st', el('b', num.dps(info.dps || 0)), ' dmg/s · every ', el('b', num.cycle(info.cycle || 0)), ' · ', status),
        el('div.btns',
          cost == null ? el('span.st', 'Max level')
            : el('button.bv-btn.gold', { 'data-test': `fleet-up-${i}`, disabled: state.gold < cost, onclick: () => { const r = ctx.actions.upgradeMachine(m.uid); note = r?.ok ? `${def.name} → level ${r.level}.` : r?.reason || ''; panel.rerender(); } },
              `Upgrade → L${m.level + 1} · ${cost.toLocaleString('en-US')}g`),
          el('button.bv-btn', { onclick: () => ctx.workshop?.open?.(m.type) }, '✦ Workshop'))));
  }

  function render(body, panel) {
    const list = ctx.machines?.list?.() || [];
    const dps = list.reduce((a, x) => a + (x.dps || 0), 0);
    const built = LAYOUT.pads.filter((_, i) => padBuilt(i, state)).length;
    const oreMin = (ctx.oreLift?.rate?.() || 0) * 60;
    const shardsMin = ctx.idle?.rate?.()?.shardsPerMin || 0;
    const anyAffordable = state.machines.some((m) => { const c = machineUpgradeCost(m); return c != null && c <= state.gold; });
    const maxed = state.machines.length && state.machines.every((m) => m.level >= MAX_MACHINE_LEVEL);
    body.append(el('div.bvf',
      el('div.bvf-top',
        el('div.bvf-stat', el('div.v', `${state.machines.length} / ${built}`), el('div.k', 'machines / pads')),
        el('div.bvf-stat', el('div.v', num.dps(dps)), el('div.k', 'damage / s')),
        el('div.bvf-stat', el('div.v', Math.round(oreMin).toLocaleString('en-US')), el('div.k', 'ore / min up the lift')),
        el('div.bvf-stat', el('div.v', Math.round(shardsMin).toLocaleString('en-US')), el('div.k', 'shards / min')),
        el('div.sp'),
        el('button.bv-btn.gold', { 'data-test': 'fleet-upgrade-all', disabled: !anyAffordable, onclick: () => { upgradeAll(); panel.rerender(); } },
          maxed ? 'All machines maxed' : '⬆ Upgrade all affordable')),
      el('div.bvf-note', note),
      el('div.bvf-list', ...LAYOUT.pads.map((_, i) => row(i, list, panel)))));
  }

  function open() {
    note = '';
    ctx.ui.openPanel({
      id: 'fleet', title: 'Machine Fleet', subtitle: `Every pad at a glance · ${layerDef(state.rock.tier, state.rock.layer)?.name || ''}`,
      accent: '#7fd4ff', wide: true,
      refreshOn: ['machine:placed', 'machine:upgraded', 'gold:changed', 'skill:learned', 'pad:built', 'machine:tuned'],
      render,
    });
  }

  // M opens it (ui.js closes it with M again, like K for the Workshop)
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || ctx.ui.isPanelOpen?.() || !ctx.ui.inputActive()) return;
    open();
  });
  void events;
  return { open };
}
