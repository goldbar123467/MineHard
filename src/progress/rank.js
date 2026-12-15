// BEDROCK VAULT — Miner Rank (account XP, kept through a New Vein) and New Vein (rebirth). OWNER: lead.
//
// Cozy by design: no HUD widget. Your rank, its XP and the New Vein live on Larry's Build Board (B); a rank-up is one
// quiet toast. XP comes from breaking layers (more the deeper you are), cores, building / improving stations, machine
// levels, chests, pads and fish. Each rank adds +1% ore shards and card gold for good (RANK in data.js).
//
// New Vein: once you have broken a Crystal Core in this vein you can start a fresh one. You keep stations, pads,
// decor, charms, gear, gems, crew, the business, the journal, the fish log and your Miner Rank, and earn Vein Stars
// (NEW_VEIN.starsFor(gold earned this vein)): each star = +10% ore shards, machine damage and card gold, for good.
// The rock (new rock types), machines and their levels, gold, shards and cards start over. The new save is written
// and the page reloads into it (every system starts clean from it).
//
//   ctx.rank = { gain(n), level(), xp(), need(), title(), run(), canNewVein(), starsNow(), newVein(), renderCard(), renderNewVein(rerender) }
//   events: rank:up { level }

import { RANK, NEW_VEIN, SAVE_KEY, rankTitle, syncBonuses, depthOf } from '../core/data.js';
import { freshState } from '../core/state.js';
import { el, injectStyle } from '../ui/dom.js';

const CSS = `
.bvr-card { display: grid; grid-template-columns: 52px 1fr; gap: 12px; align-items: center; padding: 10px 14px; border-radius: 12px;
  background: linear-gradient(100deg, rgba(255,195,90,0.12), rgba(255,195,90,0.03)); border: 1px solid rgba(255,195,90,0.3); }
.bvr-badge { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 22px; font-weight: 900; color: #2a1a06;
  background: radial-gradient(circle at 38% 32%, #fff3c4, #ffc35a 55%, #b9761a); box-shadow: 0 0 0 2px rgba(255,210,122,0.5), 0 4px 14px rgba(0,0,0,0.45); }
.bvr-card .nm { font-weight: 800; font-size: 15px; color: #ffe2a8; }
.bvr-card .nm span { color: var(--bv-muted); font-weight: 600; font-size: 13px; margin-left: 6px; }
.bvr-bar { height: 7px; border-radius: 4px; background: rgba(0,0,0,0.35); overflow: hidden; margin: 6px 0 4px; }
.bvr-bar i { display: block; height: 100%; background: linear-gradient(90deg, #ffb347, #ffe08a); }
.bvr-card .sm { font-size: 12px; color: var(--bv-muted); }
.bvr-card .sm b { color: #ffd27a; }
.bvr-vein { padding: 12px 14px; border-radius: 12px; border: 1px solid rgba(160,140,255,0.35); background: linear-gradient(100deg, rgba(150,120,255,0.12), rgba(150,120,255,0.03)); }
.bvr-vein h4 { margin: 0 0 4px; font-size: 15px; color: #d9ccff; }
.bvr-vein p { margin: 4px 0; font-size: 12.5px; color: #d8cfe8; line-height: 1.45; }
.bvr-vein .stars { font-size: 20px; letter-spacing: 2px; color: #ffd27a; text-shadow: 0 0 10px rgba(255,210,122,0.5); margin: 4px 0; }
.bvr-vein .keep { color: #bff0c8; } .bvr-vein .lose { color: #ffc6b8; }
.bvr-vein .bv-btn { margin-top: 6px; }
`;

const KEEP = ['settings', 'stations', 'stationBuild', 'padsBuilt', 'decor', 'charms', 'journal', 'fishing', 'rank', 'tutorial', 'flags',
  'gems', 'gear', 'crew', 'tickets', 'business', 'ore', 'oreMarket', 'rails', 'day', 'cat', 'holiday', 'townsfolk', 'mine', 'polish',
  'market', 'arena', 'stats', 'idle', 'nextUid', 'lastSeen'];

export function create(ctx) {
  const { state, events } = ctx;
  injectStyle('bv-rank', CSS);
  const R = () => state.rank || (state.rank = { level: 1, xp: 0, total: 0 });
  const V = () => state.rebirth || (state.rebirth = { stars: 0, count: 0, history: [] });
  const run = () => state.run || (state.run = { start: Date.now(), gold: 0, layers: 0, cores: 0 });
  const pct = (x) => `${Math.round(x * 100)}%`;

  // ------------------------------------------------------------------ XP
  function gain(n) {
    if (!(n > 0)) return;
    const r = R();
    r.xp += n; r.total += n;
    let up = 0;
    while (r.xp >= RANK.need(r.level)) { r.xp -= RANK.need(r.level); r.level++; up++; }
    if (up) {
      syncBonuses(state);
      events.emit('rank:up', { level: r.level });
      ctx.ui?.toast?.(`★ Miner Rank ${r.level} · ${rankTitle(r.level)}`, 'gold', 3400);
      try { ctx.audio?.play?.('fanfare'); } catch { /* optional */ }
    }
    ctx.save?.save?.();
  }
  events.on('rock:break', ({ tier, layerIndex } = {}) => { run().layers++; gain(RANK.xp.layer + RANK.xp.perDepth * depthOf(tier ?? 1, layerIndex ?? 0)); });
  events.on('tier:complete', () => { run().cores++; gain(RANK.xp.core); });
  events.on('station:built', () => gain(RANK.xp.station));
  events.on('station:leveled', () => gain(RANK.xp.stationUp));
  events.on('machine:leveled', (e) => gain(e?.tierUp || e?.mastery ? RANK.xp.tierUp : RANK.xp.machineLevel));
  events.on('chest:open', () => gain(RANK.xp.chest));
  events.on('pad:built', () => gain(RANK.xp.padBuilt));
  events.on('fishing:caught', () => gain(RANK.xp.fish));
  events.on('gold:changed', ({ delta } = {}) => { if (delta > 0) run().gold += delta; });

  // ------------------------------------------------------------------ New Vein
  const starsNow = () => NEW_VEIN.starsFor(run().gold);
  function canNewVein() {
    if (!(run().cores > 0)) return { ok: false, reason: 'Break a Crystal Core in this vein first' };
    if (state.stationBuild) return { ok: false, reason: 'Wait for Larry\'s crew to finish the current build' };
    return { ok: true, stars: starsNow() };
  }
  function newVein() {
    const chk = canNewVein();
    if (!chk.ok) return chk;
    const stars = chk.stars;
    gain(RANK.xp.newVein);
    const next = freshState();
    for (const k of KEEP) if (state[k] !== undefined) next[k] = JSON.parse(JSON.stringify(state[k]));
    next.skills = { pickaxe: [...(state.skills?.pickaxe || [])] };   // machine perks start over with the machine levels
    const r = run();
    next.rebirth = {
      stars: V().stars + stars, count: V().count + 1,
      history: [...(V().history || []).slice(-9), { at: Date.now(), stars, gold: Math.round(r.gold), cores: r.cores, mins: Math.round((Date.now() - (r.start || Date.now())) / 60000) }],
    };
    next.run = { start: Date.now(), gold: 0, layers: 0, cores: 0 };
    next.flags = { ...(next.flags || {}), newVein: stars };
    try {
      ctx.save?.suspend?.();
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch (err) {
      console.error('[rank] new vein save failed', err);
      return { ok: false, reason: 'Could not write the save' };
    }
    events.emit('rank:newVein', { stars });
    const u = new URL(location.href);
    u.searchParams.delete('fresh');
    setTimeout(() => location.replace(u.toString()), 60);
    return { ok: true, stars };
  }
  // after the reload: a gentle welcome to the new vein
  events.on('game:start', () => {
    if (!run().start) run().start = Date.now();
    const s = state.flags?.newVein;
    if (!s) return;
    delete state.flags.newVein;
    const tot = V().stars;
    setTimeout(() => ctx.ui?.banner?.('A new vein opens', `+${s} Vein Star${s > 1 ? 's' : ''} · ${tot} in all — +${tot * 10}% shards, machine damage and card gold`, { color: '#b9a8ff', duration: 5200 }), 900);
    ctx.save?.save?.();
  });

  // ------------------------------------------------------------------ UI (on the Build Board)
  function renderCard() {
    const r = R(), need = RANK.need(r.level);
    const bonus = Math.min(RANK.maxBonus, (r.level - 1) * RANK.perRank);
    const stars = V().stars;
    return el('div.bvr-card', { 'data-test': 'rank-card' },
      el('div.bvr-badge', String(r.level)),
      el('div',
        el('div.nm', `Miner Rank ${r.level}`, el('span', rankTitle(r.level))),
        el('div.bvr-bar', el('i', { style: { width: `${Math.min(100, (r.xp / need) * 100).toFixed(1)}%` } })),
        el('div.sm', `${Math.floor(r.xp)} / ${need} XP to rank ${r.level + 1}`,
          bonus > 0 ? [' · ', el('b', `+${pct(bonus)}`), ' shards & card gold'] : '',
          stars > 0 ? [' · ', el('b', `★ ${stars}`), ` Vein Star${stars > 1 ? 's' : ''} (+${stars * 10}%)`] : '')));
  }
  function renderNewVein(rerender) {
    const chk = canNewVein();
    const box = el('div.bvr-vein', { 'data-test': 'newvein' }, el('h4', '✦ New Vein'));
    if (!(run().cores > 0)) {
      box.append(el('p', 'Break a Crystal Core and you can start a fresh vein: new rocks, your machines and cards start over — but you keep everything you built and earn Vein Stars that make every vein after it faster.'));
      return box;
    }
    const s = chk.stars ?? starsNow();
    box.append(
      el('p', 'Start a fresh vein. You earn Vein Stars for good — each is +10% ore shards, machine damage and card gold.'),
      el('div.stars', `${'★'.repeat(Math.min(12, s))} +${s}`),
      el('p', `Gold earned this vein: ${Math.round(run().gold).toLocaleString('en-US')} (more gold → more stars).`),
      el('p.keep', '✓ You keep: stations and their levels, pads, decor, charms, gear, gems, crew, the Undertown business, the journal, the fish log and your Miner Rank.'),
      el('p.lose', '↺ Starts over: the rock (new rock types!), machines and their levels, gold, ore shards and cards.'));
    const btn = el('button.bv-btn.gold', { 'data-test': 'newvein-start', disabled: !chk.ok, title: chk.ok ? '' : chk.reason, onclick: () => {
      if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = `Click again to start a new vein (+${s} ★)`; setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'Start a new vein'; } }, 4000); return; }
      const r = newVein();
      if (!r.ok) { ctx.ui?.toast?.(r.reason, 'bad'); rerender?.(); }
    } }, 'Start a new vein');
    box.append(btn);
    if (!chk.ok) box.append(el('p.lose', chk.reason));
    return box;
  }

  return {
    gain, starsNow, canNewVein, newVein, renderCard, renderNewVein,
    level: () => R().level, xp: () => R().xp, need: () => RANK.need(R().level), title: () => rankTitle(R().level), run,
  };
}
