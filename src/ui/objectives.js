// BEDROCK VAULT — the quest tracker (top-right): Foreman Larry's current step, its hint, the chapter progress "3/9" and
// the reward, plus a cozy pop when a step or a chapter is done. OWNER: tutorial agent.
//
//   ctx.objectives.current() → { key, t, h, chapter?, n?, of?, reward? }   (tests/playtest.mjs reads key / t / h)
// Keys: the quest step id (chapter 1 keeps the classic mine · chest · equip · upgrade · sell · buy · place · layer2; the
// later chapters explore rooms → 'visit-…'), 'chest' while a broken rock's chest waits in the mine, and free-play keys
// ('zone-*', 'core-N', 'deeper-T', …) once the tour is finished or skipped.
//
// ONE tracker on screen (decision, round 3): this box (#bv-objective) is the only objective tracker. The tutorial
// (src/ui/tutorial.js) never draws its own — it only exposes the quest engine as ctx.tutorial.quests, and this file
// reads it lazily (ctx.tutorial is created after ctx.objectives in main.js):
//   • tour running (engine active: after game:start, not skipped, not complete) → the quest chain drives the box
//     (its current step, routed hint, chapter progress, reward). The one override: a broken rock's chest in the mine.
//   • before game:start, tour skipped, tour complete, or no tutorial at all → the classic free-play objectives below.
// So the two never fight: whichever is in charge, there is one box, one key, one hint.

import { el, injectStyle } from './dom.js';
import { MACHINES, depthOf, LAYERS } from '../core/data.js';
import { CHAPTERS, STEP_INDEX } from '../tutorial/chain.js';
import { illustrationAccent, pipFace } from '../tutorial/art.js';
import { rewardChips } from '../tutorial/questlog.js';

const CSS = `
#bv-objective { position: absolute; top: 16px; right: 16px; width: 290px; box-sizing: border-box; padding: 9px 13px 10px; border-radius: 12px;
  background: linear-gradient(180deg, rgba(34,25,17,0.86), rgba(18,14,11,0.8)); border: 1px solid rgba(255,179,71,0.32); border-left: 3px solid var(--qa, var(--bv-amber));
  box-shadow: 0 8px 22px rgba(0,0,0,0.35); font-size: 14px; transition: opacity 0.35s; }
#bv-objective.prestart { opacity: 0; }
#bv-objective.panel { opacity: 0.3; }
#bv-objective.popping { opacity: 0; transition: opacity 0.15s; }
#bv-objective .qt-top { display: flex; align-items: center; gap: 7px; font-size: 10.5px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--qa, var(--bv-amber)); font-weight: 800; }
#bv-objective .qt-top .ic { font-size: 12px; letter-spacing: 0; }
#bv-objective .qt-top .k { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#bv-objective .qt-top .n { color: var(--bv-text); letter-spacing: 0.04em; font-variant-numeric: tabular-nums; }
#bv-objective .qt-bar { height: 4px; border-radius: 2px; background: rgba(255,255,255,0.08); margin: 6px 0 2px; overflow: hidden; }
#bv-objective .qt-bar i { display: block; height: 100%; border-radius: 2px; background: linear-gradient(90deg, var(--qa, #ffb347), #ffd25e); transform-origin: 0 50%; transition: transform 0.6s cubic-bezier(.2,.9,.3,1); }
#bv-objective.free .qt-bar { display: none; }
#bv-objective .t { font-size: 16px; font-weight: 700; margin-top: 5px; line-height: 1.28; color: #fbf1e1; }
#bv-objective .h { font-size: 12.5px; color: #c4b6a2; margin-top: 4px; line-height: 1.38; }
#bv-objective .qt-f { display: flex; align-items: center; gap: 6px; margin-top: 7px; min-height: 18px; }
#bv-objective .qt-f .rw { display: flex; gap: 4px; flex-wrap: wrap; flex: 1; }
#bv-objective .qt-f .j { font-size: 10.5px; color: var(--bv-muted); white-space: nowrap; letter-spacing: 0.04em; }
#bv-objective .qt-f .j .bv-kbd { font-size: 9.5px; padding: 0 4px; }
#bv-objective .bv-qchip { font-size: 11px; padding: 1px 7px; }
#bv-objective.flash { animation: bv-obj-flash 0.9s ease-out; }
@keyframes bv-obj-flash { 0% { box-shadow: 0 0 0 2px rgba(110,227,154,0.7), 0 0 26px rgba(110,227,154,0.45); } }
#bv-objective.waiting { --qa: var(--bv-gold); }
/* step done: a pop that slides out under the tracker */
#bv-qpops { position: absolute; top: 16px; right: 16px; width: 290px; display: flex; flex-direction: column; gap: 6px; pointer-events: none; }
.bv-qpop { display: flex; align-items: center; gap: 9px; padding: 7px 11px; border-radius: 11px; background: linear-gradient(180deg, rgba(30,52,36,0.96), rgba(18,32,22,0.96));
  border: 1px solid rgba(110,227,154,0.55); box-shadow: 0 8px 20px rgba(0,0,0,0.45); color: #e4f7ea; font-size: 13.5px;
  animation: bv-qpop-in 0.45s cubic-bezier(.2,.9,.3,1.25) both, bv-qpop-out 0.45s ease-in 2.1s forwards; }
.bv-qpop .ck { flex: none; width: 24px; height: 24px; border-radius: 50%; background: var(--bv-good); color: #0f2a18; display: flex; align-items: center; justify-content: center; font-weight: 900; }
.bv-qpop .m { flex: 1; min-width: 0; }
.bv-qpop .m .a { font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-good); font-weight: 800; }
.bv-qpop .m .b { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bv-qpop .rw { display: flex; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }
@keyframes bv-qpop-in { from { opacity: 0; transform: translateX(30px) scale(0.95); } }
@keyframes bv-qpop-out { to { opacity: 0; transform: translateY(-6px); } }
/* chapter done: a card under the rock bar */
#bv-qch { position: absolute; left: 50%; top: 84px; transform: translateX(-50%); pointer-events: none; }
.bv-qch { display: flex; align-items: center; gap: 14px; padding: 10px 20px 10px 10px; border-radius: 16px; min-width: 360px;
  background: linear-gradient(180deg, rgba(52,38,20,0.97), rgba(28,20,12,0.97)); border: 1.5px solid rgba(255,210,94,0.7);
  box-shadow: 0 14px 40px rgba(0,0,0,0.55), 0 0 30px rgba(255,190,80,0.18); animation: bv-qch-in 0.6s cubic-bezier(.2,.9,.3,1.3) both, bv-qpop-out 0.6s ease-in 5s forwards; }
.bv-qch .bv-pipface { flex: none; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 2px #2a1a0c, 0 0 0 4px #d9a441; }
.bv-qch .bv-pipface svg, .bv-qch .bv-pipface img, #bv-qpops .bv-pipface svg { width: 100%; height: 100%; display: block; }
.bv-qch .a { font-size: 11px; letter-spacing: 0.26em; text-transform: uppercase; color: var(--bv-gold); font-weight: 800; }
.bv-qch .b { font-size: 22px; font-weight: 800; color: #fff3dc; letter-spacing: 0.03em; }
.bv-qch .c { display: flex; gap: 5px; margin-top: 5px; }
@keyframes bv-qch-in { from { opacity: 0; transform: translateY(-14px) scale(0.9); } }
body[data-zone="arena"] #bv-qch { top: 120px; }
`;

const sum = (o) => Object.values(o || {}).reduce((a, n) => a + (n || 0), 0);

export function createObjectives(ctx) {
  injectStyle('objectives', CSS);
  const { state } = ctx;
  const kEl = el('span.k', 'Objective');
  const icEl = el('span.ic');
  const nEl = el('span.n');
  const barI = el('i');
  const tEl = el('div.t');
  const hEl = el('div.h');
  const rwEl = el('div.rw');
  const box = el('div', { id: 'bv-objective', className: 'prestart' },
    el('div.qt-top', icEl, kEl, nEl),
    el('div.qt-bar', barI),
    tEl, hEl,
    el('div.qt-f', rwEl, el('span.j', el('span.bv-kbd', 'J'), ' quest log')));
  const hud = ctx.ui.layer('hud', 2);
  hud.appendChild(box);
  const pops = el('div', { id: 'bv-qpops' });
  const chBox = el('div', { id: 'bv-qch' });
  const fb = ctx.ui.layer('quest-fx', 8);
  fb.append(pops, chBox);

  ctx.events.on('game:start', () => { box.classList.remove('prestart'); acc = 1; });
  ctx.events.on('ui:panelOpen', () => box.classList.add('panel'));
  ctx.events.on('ui:panelClose', () => { box.classList.remove('panel'); acc = 1; });
  ctx.events.on('zone:enter', ({ id }) => {
    const f = state.flags;
    if (!f.visited) f.visited = {};
    if (!f.visited[id]) { f.visited[id] = true; ctx.save?.save?.(); }
    acc = 1; // refresh now
  });
  for (const ev of ['quest:step', 'quest:started', 'quest:done', 'rock:break', 'chest:open']) ctx.events.on(ev, () => { acc = 1; });

  // ------------------------------------------------------------------ free play (tour finished or skipped)
  function freePlay() {
    const s = state;
    const st = s.stats;
    const depth = depthOf(s.rock.tier, s.rock.layer);
    const zone = ctx.zones?.current ?? 'mine';
    if (zone === 'arena') {
      const a = ctx.arena?.state?.();
      return { key: 'zone-arena', t: a?.round ? `Survive The Deep — round ${a.round}` : 'Survive The Deep', h: 'Leave any time through the tunnel behind you. Falling costs some gold and ore shards.' };
    }
    if (zone === 'factory') {
      const raw = sum(s.gems?.raw);
      return { key: 'zone-factory', t: 'Polish your raw gems', h: raw ? `You have ${raw} raw gem${raw === 1 ? '' : 's'}. Press E on a polishing bay.` : 'No raw gems yet — cracked veins, chests and The Deep drop them.' };
    }
    if (zone === 'market') {
      const pol = sum(s.gems?.polished);
      return { key: 'zone-market', t: 'Sell gems to the traders', h: pol ? `You have ${pol} polished gem${pol === 1 ? '' : 's'}. Sets and combos pay the most.` : 'Polished gems pay the most — raw gems sell to Mara too.' };
    }
    if (zone === 'undertown') {
      return { key: 'zone-undertown', t: 'Run the business', h: 'Haul ore to the Depot, sell when prices are high, take contracts at the Office.' };
    }
    if (st.layersBroken === 0) return { key: 'mine', t: 'Swing at the giant rock', h: 'Walk up to the rock and click it once — you keep mining while you stay next to it.' };
    if (s.rock.phase === 'broken') return { key: 'chest', t: 'Open the vault chest', h: 'Walk up to the chest inside the split rock and press E.' };
    if (st.firstEquipAt == null && s.cards.length) return { key: 'equip', t: 'Equip a card', h: 'Press Tab to open your cards and put one in an equip slot.' };
    // beta: every station is built at Larry's Build Board first
    const S = ctx.stations;
    const needBuild = (id, t) => {
      if (!S || S.isBuilt(id)) return null;
      const b = S.building();
      const how = b?.id === id ? `Larry's crew is building it — ${Math.ceil(b.left)} s left. Keep mining!` : (S.missing(id)[0] || S.canBuild(id).reason || 'Walk to Larry\'s Build Board by the path and press E.');
      return { key: `build-${id}`, t, h: S.canBuild(id).ok ? 'Walk to Larry\'s Build Board by the path and press E.' : how };
    };
    const bShop = needBuild('shop', 'Build the Sell Counter'); if (bShop) return bShop;
    const spare = s.cards.some((c) => !s.equipped.includes(c.uid));   // cards come one per chest: there may be nothing to sell yet
    if (st.cardsSold === 0 && s.gold < MACHINES.piston.cost && spare) return { key: 'sell', t: 'Sell a spare card for gold', h: 'At the Sell Counter on your left.' };
    const bForge = needBuild('forge', 'Build the Forge'); if (bForge) return bForge;
    if (st.firstUpgradeAt == null) return { key: 'upgrade', t: 'Upgrade a card at the Forge', h: `The forge is on your right. Upgrades cost ore shards — you have ${Math.floor(s.shards)}.` };
    const bWs = needBuild('workshop', 'Build the Machine Workshop'); if (bWs) return bWs;
    if (s.machines.length === 0 && s.machineStock.length === 0) {
      if (s.gold < MACHINES.piston.cost) return spare
        ? { key: 'sell', t: 'Sell spare cards for gold', h: `The sell counter is on your left. A Piston Hammer costs ${MACHINES.piston.cost}g — you have ${s.gold}g.` }
        : { key: 'gold', t: 'Break the next layer for gold', h: `Every chest holds gold. A Piston Hammer costs ${MACHINES.piston.cost}g — you have ${s.gold}g.` };
      return { key: 'buy', t: 'Buy a Piston Hammer', h: 'At the Machine Workshop: the bench with the blue blueprint, or press K.' };
    }
    if (s.machines.length === 0) return { key: 'place', t: 'Place your machine on a pad', h: 'Walk to a glowing pad around the rock and press E.' };
    if (depth < 2) return { key: 'layer2', t: 'Break the next layer together', h: 'Your machine works while you mine — and while you shop.' };
    const seen = s.flags.visited || {};
    if (!seen.factory && sum(s.gems?.raw) > 0) return { key: 'visit-factory', t: 'Polish your raw gems', h: 'Take the lantern-lit tunnel past the Forge to the Polishing Works (press E).' };
    if (!seen.arena) return { key: 'visit-arena', t: 'Explore The Deep', h: 'The tunnel behind the rock leads to monster rounds — gold, gems and weapons. Leave any time.' };
    if (!seen.undertown) return { key: 'visit-undertown', t: 'Visit Undertown', h: 'The tunnel right behind the spawn leads to the company town: rails, ore and contracts.' };
    if (st.tierCompleteAt == null) {
      const coreIdx = LAYERS.length - 1;
      return { key: `core-${depth}`, t: 'Breach the Crystal Core', h: `Layer ${s.rock.layer + 1} of ${coreIdx + 1}. Upgrade cards, add machines, dig deeper.` };
    }
    return { key: `deeper-${s.rock.tier}`, t: `Dig deeper — Tier ${s.rock.tier}`, h: 'Every layer is tougher, and every chest is richer.' };
  }

  // ------------------------------------------------------------------ the current objective
  function current() {
    const q = ctx.tutorial?.quests;
    try { q?.evaluate?.('poll'); } catch { /* keep going */ }
    const zone = ctx.zones?.current ?? 'mine';
    const cur = q?.active?.() ? q.current() : null;
    // a broken rock's chest is the most important thing in the mine (the next layer waits for it)
    if (zone === 'mine' && state.rock.phase === 'broken' && cur?.s.id !== 'chest') {
      return { key: 'chest', t: 'Open the vault chest', h: 'The rock split open! Walk into the gap and press E on the chest.', waiting: true, chapter: cur?.ch, step: cur?.s };
    }
    if (cur) {
      const p = q.progress(cur.ch.id);
      const rt = q.target();
      let h = q.hint(cur.s);
      if (rt?.routeText) h = `${rt.routeText} ${h}`;
      return { key: cur.s.id, t: cur.s.text, h, chapter: cur.ch, step: cur.s, n: p.done + 1, of: p.total, done: p.done, reward: cur.s.reward };
    }
    return freePlay();
  }

  // ------------------------------------------------------------------ rendering (4×/s, only what changed)
  let lastKey = '';
  let acc = 0;
  const shown = { k: '', ic: '', n: '', t: '', h: '', bar: -1, rw: '', qa: '', free: null, waiting: null };
  function set(node, field, v) { if (shown[field] !== v) { shown[field] = v; node.textContent = v; } }
  function update(dt) {
    acc += dt;
    if (acc < 0.25) return;
    acc = 0;
    const o = current();
    if (o.key !== lastKey) {
      if (lastKey) { box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash'); }
      lastKey = o.key;
    }
    const ch = o.chapter;
    const free = !ch;
    if (free !== shown.free) { shown.free = free; box.classList.toggle('free', free); }
    const waiting = !!o.waiting;
    if (waiting !== shown.waiting) { shown.waiting = waiting; box.classList.toggle('waiting', waiting); }
    set(icEl, 'ic', waiting ? '◈' : ch ? (o.step?.icon || ch.icon) : '◆');
    set(kEl, 'k', waiting ? 'The chest is waiting' : ch ? `Chapter ${ch.n} · ${ch.title}` : (ctx.tutorial?.quests?.state?.()?.complete ? 'Objective · tour complete' : 'Objective'));
    set(nEl, 'n', ch && !waiting ? `${o.n}/${o.of}` : '');
    const qa = ch ? illustrationAccent(ch.art) : '';
    if (qa !== shown.qa) { shown.qa = qa; if (qa) box.style.setProperty('--qa', qa); else box.style.removeProperty('--qa'); }
    const bar = ch ? (o.done ?? 0) / Math.max(1, o.of ?? 1) : 0;
    if (Math.abs(bar - shown.bar) > 1e-3) { shown.bar = bar; barI.style.transform = `scaleX(${Math.max(0.02, bar).toFixed(3)})`; }
    set(tEl, 't', o.t);
    set(hEl, 'h', o.h);
    const r = waiting ? null : o.reward;
    const rk = r ? `${r.gold || 0}|${r.shards || 0}|${r.tickets || 0}` : '';
    if (rk !== shown.rw) { shown.rw = rk; rwEl.replaceChildren(...rewardChips(r)); }
  }

  // ------------------------------------------------------------------ cozy pops
  let pending = [];
  let flushT = null;
  ctx.events.on('quest:step', ({ step }) => {
    const info = STEP_INDEX.get(step);
    if (!info) return;
    pending.push(info);
    if (!flushT) flushT = setTimeout(flush, 0);
  });
  function flush() {
    flushT = null;
    const list = pending; pending = [];
    if (!list.length) return;
    const T = state.tutorial || {};
    const done = list.filter((i) => T.done?.[i.s.id] && T.done[i.s.id] !== 's');
    if (!done.length) return;
    const total = { gold: 0, shards: 0, tickets: 0 };
    for (const i of done) for (const k of Object.keys(total)) total[k] += i.s.reward?.[k] || 0;
    const title = done.length === 1 ? done[0].s.text : `${done[0].s.text} +${done.length - 1} more`;
    const pop = el('div.bv-qpop', el('span.ck', '✓'),
      el('div.m', el('div.a', done.length === 1 ? 'Step complete' : `${done.length} steps complete`), el('div.b', title)),
      el('div.rw', ...rewardChips(total)));
    pops.appendChild(pop);
    while (pops.children.length > 2) pops.firstChild.remove();
    setTimeout(() => pop.remove(), 2700);
    // the tracker steps aside while the pop shows, then comes back with the next step
    box.classList.add('popping');
    clearTimeout(flush.t);
    flush.t = setTimeout(() => { box.classList.remove('popping'); acc = 1; }, 2450);
    ctx.audio?.play?.('ui');
    if (total.gold) setTimeout(() => ctx.audio?.play?.('coins'), 180);
  }
  ctx.events.on('quest:done', ({ quest }) => {
    const ch = CHAPTERS.find((c) => c.id === quest);
    if (!ch) return;
    setTimeout(() => {
      chBox.replaceChildren(el('div.bv-qch', pipFace(ctx, { size: 56 }),
        el('div', el('div.a', `Chapter ${ch.n} complete!`), el('div.b', ch.title), el('div.c', ...rewardChips(ch.reward)))));
      setTimeout(() => chBox.replaceChildren(), 5800);
      ctx.audio?.play?.('fanfare');
    }, 650);
  });

  return { update, current, get el() { return box; } };
}
