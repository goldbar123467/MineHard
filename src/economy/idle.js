// BEDROCK VAULT — machines keep working while you're away. OWNER: lead.
//
// When you come back — the page loads a save, or the tab returns after being hidden — the time away is credited to
// your installed machines at IDLE.efficiency (50 %), up to IDLE.capHours (8 h): ore shards, ore up the Mine Lift (what
// doesn't fit is sold at the Depot's quick-sale rate) — and a "While you were away" card shows what they earned. The
// rock itself isn't touched offline: layers, veins and chests stay yours to break.
//
//   ctx.idle.preview(seconds) → { credited, shards, ore, oreId, toLift, over, gold, dps } | null (no machines / too short)
//   ctx.idle.rate()           → { shardsPerMin, orePerMin } at full (online) speed — for the HUD
// Events: idle:credited { …report }.
import { IDLE, ORES, ROCK_ORE, ORE_ECON, MACHINES, GEMS, layerDef, stationBuilt, BONUS } from '../core/data.js';

export function create(ctx) {
  const { state, events } = ctx;
  let started = false, pending = null, hiddenAt = 0;

  const shardMult = () => { try { return (ctx.cards?.getModifiers?.()?.shardMult ?? 1) * BONUS.shards; } catch { return BONUS.shards; } };   // + Vein Stars, Miner Rank
  const dps = () => { try { return ctx.machines?.totalDps?.() || 0; } catch { return 0; } };

  function preview(seconds) {
    const d = dps();
    if (!(d > 0) || !(seconds >= IDLE.minAwaySec)) return null;
    const credited = Math.min(seconds, IDLE.capHours * 3600);
    const work = credited * IDLE.efficiency;
    const dmg = d * work;
    // per machine: Rock Crushers knock loose ×3 ore, Gem Sifters keep finding gems
    let oreDmg = 0, gemsExpected = 0;
    let list = [];
    try { list = ctx.machines?.list?.() || []; } catch { list = []; }
    for (const m of list) {
      const syn = m.syn || { pull: 0, ore: 0, gem: 0 };   // neighbour synergies (Cranes next door, pairings)
      oreDmg += m.dps * work * (m.type === 'crusher' ? (MACHINES.crusher?.oreMult || 1) : 1) * (1 + syn.pull + syn.ore);
      if (m.type === 'sifter' && m.gem > 0) gemsExpected += (work / m.cycle) * m.gem * (1 + syn.gem);
    }
    if (!list.length) oreDmg = dmg;
    oreDmg *= (ctx.oreRail?.oreMult?.() || 1);   // Ore Railway
    if (!stationBuilt(ctx.state, 'oreLift')) oreDmg = 0;   // beta: no Ore Lift, no ore
    const L = layerDef(state.rock.tier, state.rock.layer);
    const shards = Math.floor(dmg * L.shardsPerHp * shardMult());
    const oreId = ROCK_ORE[L.typeKey] || 'copper';
    const ore = Math.floor(oreDmg * ORE_ECON.perMachineDamage);
    const gems = Math.min(IDLE.maxGems || 40, Math.floor(gemsExpected + Math.random()));
    const B = ctx.business;
    const room = B?.liftCap ? Math.max(0, B.liftCap() - B.liftTotal()) : 0;
    const toLift = Math.min(ore, room);
    const over = ore - toLift;
    const gold = Math.floor(over * (ORES[oreId]?.base || 2) * IDLE.overflowRate);
    return { away: seconds, credited, capped: seconds > credited, dps: d, shards, oreId, ore, toLift, over, gold, gems };
  }

  function apply(r) {
    if (r.shards) ctx.actions.addShards(r.shards);
    if (r.toLift) ctx.business?.liftPut?.({ [r.oreId]: r.toLift });
    if (r.gold) ctx.actions.addGold(r.gold, 'idle');
    r.found = [];
    for (let i = 0; i < (r.gems || 0); i++) { const id = ctx.progression?.rollGem?.('sifter', { chance: 1 }); if (id) r.found.push(id); }
    const I = state.idle || (state.idle = { awaySec: 0, shards: 0, gold: 0, ore: 0, reports: 0 });
    I.awaySec += r.credited; I.shards += r.shards; I.gold += r.gold; I.ore += r.ore; I.reports++;
    events.emit('idle:credited', r);
    ctx.save?.saveNow?.();
  }

  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  function dur(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? `${h}h ${m}m` : m ? `${m} min` : `${Math.round(sec)} s`;
  }

  /** Credit the time away and show the card (the reward is booked at once — closing the card loses nothing). */
  function report(r) {
    apply(r);
    const show = () => {
      ctx.ui.openPanel({
        id: 'idle', title: 'While you were away', accent: '#ffc46b', className: 'bv-idle',
        subtitle: `${dur(r.away)} away${r.capped ? ` · machines work up to ${IDLE.capHours} h on their own` : ''}`,
        render(body) {
          const oreName = ORES[r.oreId]?.name || 'ore';
          const row = (icon, label, val, note) => {
            const d = document.createElement('div'); d.className = 'bv-idle-row';
            d.innerHTML = `<span class="i">${icon}</span><span class="l">${label}${note ? `<small>${note}</small>` : ''}</span><b>${val}</b>`;
            return d;
          };
          const lead = document.createElement('p'); lead.className = 'bv-idle-lead';
          lead.textContent = `Your machines kept the rock busy at ${Math.round(IDLE.efficiency * 100)} % speed while nobody watched them.`;
          body.append(lead,
            row('◆', 'Ore shards', `+${fmt(r.shards)}`),
            r.toLift ? row('⛏', `${oreName} up the Mine Lift`, `+${fmt(r.toLift)}`, 'sell it at the Depot in Undertown') : document.createTextNode(''),
            r.over ? row('●', `${fmt(r.over)} ${oreName} sold (the lift was full)`, `+${fmt(r.gold)}g`, 'upgrade the Mine Lift to keep more') : document.createTextNode(''),
            r.found?.length ? row('◈', 'Raw gems from your Gem Sifter', `+${r.found.length}`, [...new Set(r.found.map((id) => GEMS[id]?.name || id))].slice(0, 4).join(' · ')) : document.createTextNode(''));
          const btn = document.createElement('button'); btn.className = 'bv-btn bv-idle-go'; btn.textContent = 'Back to the mine';
          btn.dataset.test = 'idle-close';
          btn.onclick = () => ctx.ui.closePanel();
          body.append(btn);
        },
      });
    };
    if (started && !ctx.ui.isPanelOpen?.()) show(); else pending = show;
  }

  function checkAway(seconds) {
    const r = preview(seconds);
    if (r && (r.shards > 0 || r.ore > 0)) report(r);
  }

  // page load: time since the save was last written
  events.on('save:loaded', ({ fresh } = {}) => {
    if (fresh || !(state.lastSeen > 0)) return;
    const away = (Date.now() - state.lastSeen) / 1000;
    // machines are restored by now (machines.start ran) — credit after the first frame so totals are live
    setTimeout(() => checkAway(away), 0);
  });
  events.on('game:start', () => {
    started = true;
    if (pending) { const f = pending; pending = null; setTimeout(() => { if (!ctx.ui.isPanelOpen?.()) f(); else pending = f; }, 600); }
  });
  events.on('ui:panelClose', () => { if (pending && started) { const f = pending; pending = null; setTimeout(f, 400); } });
  // background tab: the game loop pauses while hidden, so credit that time when it comes back
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && started) { const away = (Date.now() - hiddenAt) / 1000; hiddenAt = 0; checkAway(away); }
  });

  /** online production per minute at the current layer (for the HUD) */
  function rate() {
    const d = dps();
    const L = layerDef(state.rock.tier, state.rock.layer);
    return { shardsPerMin: d * 60 * L.shardsPerHp * shardMult(), orePerMin: d * 60 * ORE_ECON.perMachineDamage };
  }

  const css = document.createElement('style');
  css.textContent = `
.bv-idle .bv-idle-lead { color: var(--bv-muted); margin: 0 0 14px; }
.bv-idle .bv-idle-row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; margin: 6px 0; border-radius: 8px;
  background: rgba(255,196,107,0.08); border: 1px solid rgba(255,196,107,0.22); }
.bv-idle .bv-idle-row .i { width: 22px; text-align: center; color: #ffc46b; font-size: 18px; }
.bv-idle .bv-idle-row .l { flex: 1; display: flex; flex-direction: column; }
.bv-idle .bv-idle-row .l small { color: var(--bv-muted); font-size: 12px; }
.bv-idle .bv-idle-row b { font-size: 20px; color: #ffe2a8; font-variant-numeric: tabular-nums; }
.bv-idle .bv-idle-go { margin-top: 14px; }`;
  document.head.appendChild(css);

  return { preview, rate, apply, debug: { away: (sec) => checkAway(sec) } };
}
