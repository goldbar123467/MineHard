// BEDROCK VAULT — Hiring Hall: Crew Capsules (gacha, in-game currency only) + Bunkhouse + crew in the world.
// OWNER: gacha agent.
//
//   ctx.gacha = {
//     openHall()                 Hiring Hall panel (banners, tickets, Pull ×1 / ×10, buy tickets with gold, odds +
//                                pity, collection book, history)
//     openBunkhouse()            Bunkhouse panel (roster + job board, wages vs. estimated benefit)
//     pull(banner, n, { show })  → results [{ id, rarity, isNew, starUp, gold, stars, uid, featured, reason }]
//                                (results.ok; on failure an empty array with .ok = false and .reason). Spends tickets,
//                                rolls with pity (state.crew.pity), grants crew (ctx.actions.grantCrew), emits
//                                crew:pulled { banner, results }. show: true plays the machine + reveal (the Hall does).
//     featured()                 → { legendary, epics: [a, b] } today's featured banner (featuredCrew(seed, day))
//     buyTickets(n)              → { ok, reason? } (n = 1 or 10; 10 cost 9×) — gold → Crew Tickets
//     isRevealing()              true while the pull show is on screen
//   }
//   Interactables (zone 'undertown'): Hiring Hall door + the capsule machine beside it, Bunkhouse door — positioned at
//   ctx.undertown.building(id).front (falls back to data.TOWN when the Undertown module has none).
//   State written here (no action exists for it): state.crew.pity (sinceEpic / sinceLegendary), state.crew.pulls,
//   state.crew.history (last 50 pulls). Crew members themselves only change through ctx.actions.

import * as THREE from 'three';
import { CREW, GACHA, TOWN, ZONES, RARITIES, featuredCrew } from '../core/data.js';
import { pullMany, ticketPrice, RANK } from './roll.js';
import { configureCrewArt, portraitURL } from './crewArt.js';
import { renderHall } from './hall.js';
import { renderBunkhouse } from './bunkhouse.js';
import { createReveal } from './reveal.js';
import { createCapsuleMachine } from './machine.js';
import { createCrewWorld } from './crewWorld.js';

const HISTORY_MAX = 50;

export function create(ctx) {
  const { state } = ctx;
  configureCrewArt(ctx.assets);
  const reveal = createReveal(ctx);
  let machine = null, crewWorld = null;
  let hallPanel = null, bunkPanel = null;
  let revealing = false;
  const hallView = { banner: 'standard', tab: 'odds' };
  const bunkView = { filter: 'all', sort: 'rarity', pick: null };

  function ensureCrewState() {
    state.crew ||= { members: [], pulls: 0, pity: { sinceEpic: 0, sinceLegendary: 0 } };
    state.crew.members ||= [];
    state.crew.pity ||= { sinceEpic: 0, sinceLegendary: 0 };
    state.crew.pulls ||= 0;
    if (!Array.isArray(state.crew.history)) state.crew.history = [];
    return state.crew;
  }
  const day = () => ctx.business?.day?.() ?? state.day?.n ?? 1;
  function featured() { return featuredCrew(state.seed >>> 0, day()); }

  /** Door of an Undertown building → { pos: Vector3 (world, floor), facing }. */
  function front(id) {
    const def = TOWN.buildings[id];
    const b = ctx.undertown?.building?.(id);
    if (b?.front) {
      const p = b.front.isVector3 ? b.front : new THREE.Vector3(b.front.x, 0, b.front.z);
      return { pos: new THREE.Vector3(p.x, 0, p.z), facing: b.facing ?? def?.facing ?? 0 };
    }
    if (!def) return null;
    const Z = ZONES.undertown, f = def.facing, d = def.size.d / 2 + 0.8;
    return { pos: new THREE.Vector3(Z.center.x + def.pos.x + Math.sin(f) * d, 0, Z.center.z + def.pos.z + Math.cos(f) * d), facing: f };
  }

  // ------------------------------------------------------------------------------------------------ pulls
  function pull(banner = 'standard', n = 1, { show = false } = {}) {
    banner = banner === 'featured' ? 'featured' : 'standard';
    n = n >= 10 ? 10 : 1;
    const cost = n === 1 ? 1 : GACHA.tenPullTickets;
    const fail = (reason) => Object.assign([], { ok: false, reason });
    if (revealing) return fail('A capsule is already opening');
    const paid = ctx.actions.spendTickets(cost);
    if (!paid?.ok) return fail(paid?.reason || `Need ${cost} Crew Tickets`);
    const C = ensureCrewState();
    const feat = featured();
    const rolls = pullMany(n, { pity: C.pity, banner, featured: feat });
    C.pulls += n;
    const results = rolls.map((x) => {
      const g = ctx.actions.grantCrew(x.id);
      return { id: x.id, rarity: x.rarity, isNew: g.isNew, starUp: g.starUp, gold: g.gold, stars: g.member.stars, uid: g.member.uid, featured: x.featured, reason: x.reason };
    });
    for (const r of results) C.history.push({ id: r.id, banner, day: day(), isNew: r.isNew, starUp: r.starUp, gold: r.gold });
    if (C.history.length > HISTORY_MAX) C.history.splice(0, C.history.length - HISTORY_MAX);
    ctx.save?.save?.();
    ctx.events.emit('crew:pulled', { banner, results });
    results.ok = true;
    if (show) showPull(banner, results);
    return results;
  }

  function buyTickets(n = 1) {
    n = n >= 10 ? 10 : 1;
    const price = ticketPrice(n);
    const r = ctx.actions.spendGold(price, 'tickets');
    if (!r?.ok) { ctx.ui?.toast?.(r?.reason || 'Not enough gold', 'bad'); return r || { ok: false }; }
    ctx.actions.addTickets(n, 'bought');
    ctx.ui?.toast?.(`+${n} Crew Ticket${n > 1 ? 's' : ''} for ${price.toLocaleString('en-US')}g`, 'gold');
    ctx.audio?.play?.('coins', { n: n > 1 ? 10 : 4 });
    return { ok: true };
  }

  // ------------------------------------------------------------------------------------------------ the show
  const look = { active: false, t: 0, from: { yaw: 0, pitch: 0 }, to: { yaw: 0, pitch: 0 }, saved: null };
  const tmpV = new THREE.Vector3(), eye = new THREE.Vector3();
  const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
  function panelWrap(p) { return p?.el?.parentElement || null; }
  function setPanelHidden(on) {
    const w = panelWrap(hallPanel);
    if (w) { w.style.transition = 'opacity 0.2s'; w.style.opacity = on ? '0' : '1'; w.style.pointerEvents = on ? 'none' : ''; }
  }

  function machinePhase(best) {
    return new Promise((resolve) => {
      if (!machine || ctx.zones?.current !== 'undertown' || !ctx.player?.getEyePosition) { resolve(); return; }
      ctx.player.getEyePosition(eye);
      machine.root.getWorldPosition(tmpV);
      if (Math.hypot(eye.x - tmpV.x, eye.z - tmpV.z) > 11) { resolve(); return; }
      // turn the camera toward the machine
      machine.focusPoint(tmpV);
      const d = tmpV.sub(eye);
      look.saved = { yaw: ctx.player.getYaw?.() ?? 0, pitch: ctx.player.getPitch?.() ?? 0 };
      look.from = { ...look.saved };
      look.to = { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
      look.t = 0; look.active = true;
      // letterbox + skip hint (DOM); clicks / keys skip
      const layer = ctx.ui?.layer?.('gacha', 26) || document.body;
      const bars = document.createElement('div');
      bars.style.cssText = 'position:absolute;inset:0;pointer-events:auto;cursor:pointer;background:linear-gradient(#000 0 9%,transparent 9% 91%,#000 91%);opacity:0;transition:opacity .25s';
      bars.innerHTML = '<div style="position:absolute;left:0;right:0;bottom:2.6%;text-align:center;font:600 13px var(--bv-font);letter-spacing:.24em;text-transform:uppercase;color:rgba(255,220,170,.7)">The crank turns… · click to skip</div>';
      layer.appendChild(bars);
      requestAnimationFrame(() => { bars.style.opacity = '1'; });
      let finished = false;
      const finish = () => {
        if (finished) return; finished = true;
        window.removeEventListener('keydown', onKey, true);
        bars.style.opacity = '0'; setTimeout(() => bars.remove(), 260);
        resolve();
      };
      const onKey = (e) => { e.stopImmediatePropagation(); if (e.type === 'keydown' && ['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) { e.preventDefault(); machine.skip(); } };
      window.addEventListener('keydown', onKey, true);
      bars.addEventListener('click', () => machine.skip());
      machine.play(best, { onDone: () => setTimeout(finish, 120), reduced: reducedMotion() });
    });
  }

  async function showPull(banner, results) {
    revealing = true;
    try {
      setPanelHidden(true);
      const best = results.reduce((b, r) => (RANK[r.rarity] > RANK[b] ? r.rarity : b), 'common');
      await machinePhase(best);
      await reveal.show(results, { banner });
    } catch (err) { console.error('[gacha] pull show failed', err); }
    look.active = false;
    if (look.saved) { ctx.player?.setLook?.(look.saved.yaw, look.saved.pitch); look.saved = null; }
    machine?.hideCapsule();
    revealing = false;
    if (hallPanel) { hallPanel.rerender(); setPanelHidden(false); }
    // a gentle nudge toward the Bunkhouse after the first hires
    const fresh = results.filter((r) => r.isNew);
    if (fresh.length && (state.crew.members.filter((m) => m.job).length === 0)) ctx.ui?.toast?.('New crew! Give them a job at the Bunkhouse.', 'good', 3600);
  }

  // ------------------------------------------------------------------------------------------------ panels
  let dynOffs = [];
  function openHall() {
    ensureCrewState();
    const view = {
      ...hallView,
      featured: featured(),
      setBanner: (b) => { hallView.banner = b; hallPanel?.rerender(); ctx.audio?.play?.('ui'); },
      setTab: (t) => { hallView.tab = t; hallPanel?.rerender(); },
      pull: (b, n) => { const r = pull(b, n, { show: true }); if (!r.ok) ctx.ui.toast(r.reason, 'bad'); },
      buy: (n) => { buyTickets(n); },
    };
    hallPanel = ctx.ui.openPanel({
      id: 'hall', title: 'Hiring Hall', accent: RARITIES.legendary.color, wide: true,
      subtitle: 'Crew Capsules — hire miners, haulers, gem cutters, clerks and guards with Crew Tickets',
      onClose: () => { hallPanel = null; for (const off of dynOffs) off(); dynOffs = []; if (revealing) reveal.close(); },
      render: (body) => {
        Object.assign(view, hallView, { featured: featured() });
        renderHall(ctx, body, view);
      },
    });
    // live wallet without full re-renders (gold can change every few seconds from carts / contracts)
    let rerenderSoon = false;
    const soon = () => { if (rerenderSoon) return; rerenderSoon = true; requestAnimationFrame(() => { rerenderSoon = false; if (hallPanel && !revealing) hallPanel.rerender(); }); };
    dynOffs.push(ctx.events.on('tickets:changed', () => { if (!revealing) soon(); }));
    dynOffs.push(ctx.events.on('day:start', () => { if (!revealing) soon(); }));
    dynOffs.push(ctx.events.on('gold:changed', ({ gold }) => {
      const b = hallPanel?.body; if (!b) return;
      const g = b.querySelector('[data-ref=gold]'); if (g) g.textContent = `${Number(gold).toLocaleString('en-US')}g`;
      for (const n of [1, 10]) { const btn = b.querySelector(`[data-test=hall-buy-${n}]`); if (btn) btn.disabled = gold < ticketPrice(n); }
    }));
    ctx.audio?.play?.('ui');
    return hallPanel;
  }

  function openBunkhouse() {
    ensureCrewState();
    bunkView.pick = null;
    const view = {
      ...bunkView,
      setFilter: (f) => { bunkView.filter = f; bunkPanel?.rerender(); },
      setSort: (s) => { bunkView.sort = s; bunkPanel?.rerender(); },
      openPick: (p) => { bunkView.pick = p; bunkPanel?.rerender(); },
      closePick: () => { bunkView.pick = null; bunkPanel?.rerender(); },
    };
    bunkPanel = ctx.ui.openPanel({
      id: 'bunkhouse', title: 'Bunkhouse', accent: '#ffcf8a', wide: true,
      subtitle: 'Your crew — give everyone a job, or let them relax on the bench',
      refreshOn: ['crew:assigned', 'crew:hired', 'cart:bought', 'polish:unlocked', 'machine:placed', 'day:start'],
      onClose: () => { bunkPanel = null; bunkView.pick = null; },
      render: (body, p) => { Object.assign(view, bunkView); renderBunkhouse(ctx, body, p, view); },
    });
    ctx.audio?.play?.('ui');
    return bunkPanel;
  }

  // ------------------------------------------------------------------------------------------------ world
  function start() {
    ensureCrewState();
    // capsule machine beside the Hiring Hall door (left of it, turned a little toward the yard)
    try {
      const f = front('hall');
      if (f) {
        machine = createCapsuleMachine(ctx);
        const c = Math.cos(f.facing), s = Math.sin(f.facing);
        const right = -2.7, fwd = 0.9;
        const x = f.pos.x + c * right + s * fwd, z = f.pos.z - s * right + c * fwd;
        machine.root.position.set(x, 0, z);
        machine.root.rotation.y = f.facing + 0.3;
        ctx.scene.add(machine.root);
        ctx.addCollider?.({ x, z, r: 0.62, zone: 'undertown' });
        ctx.interact?.register?.({
          id: 'gacha-machine', zone: 'undertown', position: new THREE.Vector3(x, 0.4, z), radius: 2.6, priority: 1,
          prompt: () => `Crew Capsules — ${state.tickets || 0} Crew Ticket${state.tickets === 1 ? '' : 's'}`,
          onInteract: () => openHall(),
        });
      }
    } catch (err) { console.error('[gacha] capsule machine failed', err); machine = null; }
    const hall = front('hall');
    if (hall) ctx.interact?.register?.({
      id: 'hiring-hall', zone: 'undertown', position: new THREE.Vector3(hall.pos.x, 0.5, hall.pos.z), radius: 3.2,
      prompt: () => `Hiring Hall — Crew Capsules · ${state.tickets || 0} ticket${state.tickets === 1 ? '' : 's'}`,
      onInteract: () => openHall(),
    });
    const bunk = front('bunkhouse');
    if (bunk) ctx.interact?.register?.({
      id: 'bunkhouse', zone: 'undertown', position: new THREE.Vector3(bunk.pos.x, 0.5, bunk.pos.z), radius: 3.2,
      prompt: () => { const m = state.crew?.members || []; return `Bunkhouse — ${m.length} crew · ${m.filter((x) => x.job).length} on the job`; },
      onInteract: () => openBunkhouse(),
    });
    try { crewWorld = createCrewWorld(ctx, { front }); } catch (err) { console.error('[gacha] crew world failed', err); }
    // warm the portrait cache for the crew you already have (cheap, avoids a hitch on first open)
    setTimeout(() => { try { for (const m of state.crew.members) portraitURL(m.id); } catch { /* ignore */ } }, 1500);
  }

  function update(dt, t) {
    const zone = ctx.zones?.current;
    if (machine && zone === 'undertown') machine.update(dt, t);
    if (look.active && ctx.player?.setLook) {
      look.t = Math.min(1, look.t + dt / 0.45);
      const k = 1 - (1 - look.t) ** 3;
      const dy = Math.atan2(Math.sin(look.to.yaw - look.from.yaw), Math.cos(look.to.yaw - look.from.yaw));
      ctx.player.setLook(look.from.yaw + dy * k, look.from.pitch + (look.to.pitch - look.from.pitch) * k);
      if (look.t >= 1) look.active = false;
    }
    crewWorld?.update(dt, t);
  }

  return {
    start, update,
    openHall, openBunkhouse, pull, featured, buyTickets,
    isRevealing: () => revealing,
    get machine() { return machine; },
    get crewWorld() { return crewWorld; },
    /** debug: roll without spending or granting (for odds checks in the browser) */
    simulate: (n = 1000, banner = 'standard') => pullMany(n, { pity: { sinceEpic: 0, sinceLegendary: 0 }, banner, featured: featured() }),
    crewName: (id) => CREW[id]?.name,
  };
}
