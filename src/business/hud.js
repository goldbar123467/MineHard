// BEDROCK VAULT — business HUD: day clock + Mine Lift chip (top-left, under gold / shards, every zone), the
// market-event chip, the End of Day card and small celebrations. OWNER: business agent.
// Every DOM write is change-driven (the clock text changes every 10 in-game minutes, the lift chip at most 4×/s);
// the per-frame path allocates nothing.

import { el, injectStyle } from '../ui/dom.js';
import { ORES, DAY, CLIENTS, GACHA, stationBuilt } from '../core/data.js';
import { sourceInfo, sum } from './ledger.js';
import { contractTitle } from './contracts.js';

const SUN = '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="4.2" fill="#ffd25e"/><g stroke="#ffcf6a" stroke-width="1.6" stroke-linecap="round"><path d="M10 1.5v2.4M10 16.1v2.4M1.5 10h2.4M16.1 10h2.4M4 4l1.7 1.7M14.3 14.3L16 16M4 16l1.7-1.7M14.3 5.7L16 4"/></g></svg>';
const DUSK = '<svg viewBox="0 0 20 20"><path d="M2 14h16" stroke="#ff9a5a" stroke-width="1.6" stroke-linecap="round"/><path d="M5 14a5 5 0 0 1 10 0z" fill="#ff9a5a"/><g stroke="#ffb27a" stroke-width="1.4" stroke-linecap="round"><path d="M10 4.5v2M4.2 7.6l1.4 1.2M15.8 7.6l-1.4 1.2"/></g><path d="M6 17h8" stroke="#ff9a5a" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/></svg>';
const MOON = '<svg viewBox="0 0 20 20"><path d="M13.5 3.2a7 7 0 1 0 3.3 11.6A6 6 0 0 1 13.5 3.2z" fill="#c9d6ff"/><circle cx="15.5" cy="4.5" r="0.9" fill="#fff"/><circle cx="17.6" cy="8.4" r="0.6" fill="#fff"/></svg>';
const CART = '<svg viewBox="0 0 20 20"><path d="M2.5 7h15l-2 7h-11z" fill="#8a5a34" stroke="#d9a06a" stroke-width="1"/><path d="M5 7l2.2-3.2L10 6l2.6-3 2.4 4z" fill="#e0893a"/><circle cx="6.5" cy="16" r="1.7" fill="#2a2420" stroke="#c9b9a6" stroke-width="1"/><circle cx="13.5" cy="16" r="1.7" fill="#2a2420" stroke="#c9b9a6" stroke-width="1"/></svg>';
const CHART = '<svg viewBox="0 0 20 20"><path d="M2.5 15l4.5-5 3.5 3 6.5-8" stroke="#ffd25e" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 5h4v4" stroke="#ffd25e" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

const CSS = `
#bvb-hud { display: flex; flex-direction: column; gap: 4px; pointer-events: none; }
#bvb-hud.own { position: absolute; top: 96px; left: 16px; transition: opacity 0.35s; }
#bvb-hud.own.prestart { opacity: 0; }
.bvb-chip { display: flex; align-items: center; gap: 7px; width: max-content; padding: 3px 14px 3px 7px; font-size: 13px; line-height: 18px; white-space: nowrap;
  background: linear-gradient(90deg, rgba(12,10,9,0.76), rgba(12,10,9,0.34) 82%, transparent); border-left: 2px solid var(--cc); text-shadow: 0 1px 3px #000; }
.bvb-chip svg { width: 17px; height: 17px; flex: none; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.7)); }
.bvb-chip .t { color: var(--bv-text); font-variant-numeric: tabular-nums; }
.bvb-chip .t b { font-weight: 700; }
.bvb-chip .m { color: var(--bv-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.bvb-chip.clock { --cc: #ffcf6a; }
.bvb-chip.clock.dusk { --cc: #ff9a5a; }
.bvb-chip.clock.night { --cc: #9fb6ff; }
.bvb-chip .dp { width: 38px; height: 4px; border-radius: 2px; background: rgba(255,255,255,0.12); overflow: hidden; }
.bvb-chip .dp i, .bvb-chip .lb i { display: block; height: 100%; width: 100%; transform-origin: 0 50%; transform: scaleX(0); background: var(--cc); transition: transform 0.4s; }
.bvb-chip.lift { --cc: #e0893a; }
.bvb-chip .lb { width: 46px; height: 5px; border-radius: 3px; background: rgba(255,255,255,0.12); overflow: hidden; }
.bvb-chip.lift.full { --cc: #ffb347; background: linear-gradient(90deg, rgba(60,34,8,0.85), rgba(40,24,8,0.4) 82%, transparent); }
.bvb-chip.lift.full .t { color: #ffd59a; }
.bvb-chip.lift.pop .t { color: #ffe0b0; }
.bvb-chip.hide { display: none !important; }
.bvb-chip.ev { --cc: #ffd25e; display: none; }
.bvb-chip.ev.on { display: flex; }
.bvb-chip.ev.down { --cc: #8fb8ff; }

/* End of Day card */
#bvb-eod { position: absolute; right: 18px; top: 50%; width: 300px; transform: translate(340px, -50%); opacity: 0; pointer-events: none;
  transition: transform 0.45s cubic-bezier(.2,.9,.3,1.1), opacity 0.35s; font-size: 13px; }
#bvb-eod.on { transform: translate(0, -50%); opacity: 1; pointer-events: auto; }
#bvb-eod .card { background: linear-gradient(180deg, rgba(40,30,18,0.96), rgba(18,15,13,0.96)); border: 1px solid rgba(255,210,94,0.35); border-radius: 12px;
  box-shadow: 0 14px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.06); padding: 12px 14px 10px; }
#bvb-eod .hd { display: flex; align-items: center; gap: 8px; }
#bvb-eod .hd svg { width: 22px; height: 22px; }
#bvb-eod .hd .k { flex: 1; font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--bv-gold); font-weight: 700; }
#bvb-eod .x { pointer-events: auto; border: none; background: rgba(255,255,255,0.06); color: var(--bv-muted); width: 24px; height: 24px; border-radius: 50%; cursor: pointer; font-size: 15px; line-height: 1; }
#bvb-eod .x:hover { background: rgba(255,255,255,0.14); color: var(--bv-text); }
#bvb-eod .pf { display: flex; align-items: baseline; justify-content: space-between; margin: 8px 0 6px; }
#bvb-eod .pf .l { color: var(--bv-muted); letter-spacing: 0.08em; }
#bvb-eod .pf .v { font-size: 28px; font-weight: 900; color: var(--bv-good); text-shadow: 0 0 14px rgba(110,227,154,0.35); font-variant-numeric: tabular-nums; }
#bvb-eod .pf .v.neg { color: #ffb38a; text-shadow: none; }
#bvb-eod .ln { display: flex; align-items: center; gap: 7px; padding: 2px 0; font-variant-numeric: tabular-nums; }
#bvb-eod .ln i { width: 8px; height: 8px; border-radius: 2px; background: var(--c); flex: none; }
#bvb-eod .ln span { flex: 1; color: #d8ccbb; }
#bvb-eod .ln b { font-weight: 700; }
#bvb-eod .ln.in b { color: var(--bv-gold); } #bvb-eod .ln.out b { color: #ffab8f; }
#bvb-eod .sep { height: 1px; background: rgba(255,255,255,0.08); margin: 6px 0; }
#bvb-eod .nt { color: #d8ccbb; line-height: 1.45; margin-top: 2px; }
#bvb-eod .nt b { color: var(--bv-text); }
#bvb-eod .nt.soft { color: #ffcf8a; }
#bvb-eod .tm { margin-top: 8px; padding: 7px 9px; border-radius: 8px; background: rgba(255,210,94,0.08); color: #f3e3c2; line-height: 1.4; }
#bvb-eod .ft { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 9px; }
#bvb-eod .ft .bv-btn { padding: 5px 10px; font-size: 12px; }
#bvb-eod .ft .h { color: var(--bv-muted); font-size: 11px; }
#bvb-eod .life { height: 2px; margin-top: 8px; background: rgba(255,210,94,0.5); transform-origin: 0 50%; }
`;

export function createHud(ctx, sys) {
  injectStyle('business-hud', CSS);
  const { state, events } = ctx;

  const clockIcon = el('span', { html: SUN });
  const clockText = el('span.t');
  const dayBar = el('i');
  const clockChip = el('div.bvb-chip.clock', clockIcon, clockText, el('span.dp', dayBar));
  const liftText = el('span.t');
  const liftBar = el('i');
  const liftRate = el('span.m');
  const liftChip = el('div.bvb-chip.lift', el('span', { html: CART }), liftText, el('span.lb', liftBar), liftRate);
  const evText = el('span.t');
  const evChip = el('div.bvb-chip.ev', el('span', { html: CHART }), evText);
  const root = el('div', { id: 'bvb-hud' }, clockChip, liftChip, evChip);

  let lastStep = -1, lastPhase = '', lastDayFrac = -1;
  let liftDirty = true, liftT = 0, lastLift = '', lastRate = '', lastFull = null, lastFrac = -1;
  let popT = 0;

  function start() {
    const res = document.getElementById('bv-res');
    if (res) res.appendChild(root);
    else {
      root.classList.add('own', 'prestart');
      ctx.ui.layer('hud', 2).appendChild(root);
      events.on('game:start', () => root.classList.remove('prestart'));
    }
    clockChanged();
    liftChanged();
    eventChanged();
  }

  // ------------------------------------------------------------------------------------------ clock
  function clockChanged() { lastStep = -1; }
  function writeClock() {
    const min = sys.clockMinutes();
    const step = Math.floor(min / 10) + state.day.n * 1000;
    if (step !== lastStep) {
      lastStep = step;
      clockText.textContent = `Day ${state.day.n} · ${sys.clock()}`;
      const h = min / 60;
      const phase = h >= 20 ? 'night' : h >= 17.5 ? 'dusk' : 'day';
      if (phase !== lastPhase) {
        lastPhase = phase;
        clockIcon.innerHTML = phase === 'night' ? MOON : phase === 'dusk' ? DUSK : SUN;
        clockChip.classList.toggle('night', phase === 'night');
        clockChip.classList.toggle('dusk', phase === 'dusk');
      }
    }
    const f = Math.round((state.day.t / DAY.length) * 50) / 50;
    if (f !== lastDayFrac) { lastDayFrac = f; dayBar.style.transform = `scaleX(${f})`; }
  }

  // ------------------------------------------------------------------------------------------ lift chip
  function liftChanged() { liftDirty = true; }
  function writeLift() {
    const t = sys.liftTotal(), cap = sys.liftCap();
    const full = t >= cap;
    const s = full ? `Mine Lift full · ${t}/${cap}` : `Lift ${t}/${cap}`;
    if (s !== lastLift) {
      if (lastLift && !full) { liftChip.classList.add('pop'); popT = 0.35; }
      lastLift = s; liftText.textContent = s;
    }
    const frac = Math.round(Math.min(1, t / cap) * 100) / 100;
    if (frac !== lastFrac) { lastFrac = frac; liftBar.style.transform = `scaleX(${frac})`; }
    if (full !== lastFull) { lastFull = full; liftChip.classList.toggle('full', full); }
    const r = sys.rate();
    const rs = r >= 1 ? `+${Math.round(r)}/min` : '';
    if (rs !== lastRate) { lastRate = rs; liftRate.textContent = rs; }
  }

  // ------------------------------------------------------------------------------------------ market event chip
  function eventChanged() {
    const e = state.oreMarket?.event;
    const on = !!(e && e.day === state.day.n && ORES[e.ore]);
    evChip.classList.toggle('on', on);
    if (on) {
      evText.textContent = `${ORES[e.ore].name} ${e.name.toLowerCase()} · ×${e.mult} today`;
      evChip.classList.toggle('down', e.mult < 1);
    }
  }
  events.on('market:event', eventChanged);
  events.on('day:start', eventChanged);

  // ------------------------------------------------------------------------------------------ End of Day card
  const eod = el('div', { id: 'bvb-eod' });
  ctx.ui.layer('business', 3).appendChild(eod);
  let eodT = 0, eodOn = false, queued = null;
  const EOD_LIFE = 16;

  function hideCard() { eod.classList.remove('on'); eodOn = false; }
  function dayEnded(entry, extra) {
    if (!stationBuilt(state, 'town')) return;   // no End of Day card before the business exists
    const card = { entry, extra };
    if (ctx.ui.isPanelOpen?.() || !ctx.ui.isStarted?.()) { queued = card; return; }
    showCard(card);
  }
  events.on('ui:panelClose', () => { if (queued) { const q = queued; queued = null; setTimeout(() => { if (!ctx.ui.isPanelOpen?.()) showCard(q); else queued = q; }, 350); } });
  events.on('ui:panelOpen', (e) => { if (eodOn) { queued = null; hideCard(); } void e; });

  function showCard({ entry, extra }) {
    const inc = Object.entries(entry.income).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]);
    const out = Object.entries(entry.expense).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]);
    const ti = Math.round(sum(entry.income)), te = Math.round(sum(entry.expense));
    const profit = ti - te;
    const line = (cls, src, v) => el(`div.ln.${cls}`, { style: { '--c': sourceInfo(src).color } }, el('i'), el('span', sourceInfo(src).label), el('b', `${cls === 'in' ? '+' : '−'}${Math.round(v).toLocaleString('en-US')}g`));
    const rows = [];
    for (const [s, v] of inc.slice(0, 4)) rows.push(line('in', s, v));
    if (inc.length > 4) rows.push(line('in', 'other', inc.slice(4).reduce((a, [, v]) => a + v, 0)));
    if (out.length) rows.push(el('div.sep'));
    for (const [s, v] of out.slice(0, 3)) rows.push(line('out', s, v));
    if (out.length > 3) rows.push(line('out', 'other', out.slice(3).reduce((a, [, v]) => a + v, 0)));
    if (!inc.length && !out.length) rows.push(el('div.nt', 'A quiet day — no gold came or went.'));
    const notes = [];
    const best = Object.entries(entry.sold || {}).sort((a, b) => b[1] - a[1])[0];
    if (best && ORES[best[0]]) notes.push(el('div.nt', 'Best seller: ', el('b', ORES[best[0]].name), ` — ${Math.round(best[1]).toLocaleString('en-US')}g (${entry.soldN?.[best[0]] || 0} units)`));
    if (entry.machineShards >= 1) notes.push(el('div.nt', 'Your machines mined ', el('b', `${Math.round(entry.machineShards).toLocaleString('en-US')} ◆ ore shards`), ' while the clock ran'));
    if (entry.made > 0) notes.push(el('div.nt', `Your mine dug `, el('b', `${entry.made} ore`), entry.spilled ? ` · ${entry.spilled} spilled (the Mine Lift was full)` : ''));
    if (entry.rep) notes.push(el('div.nt', `Reputation ${entry.rep > 0 ? '+' : '−'}${Math.abs(entry.rep)}`));
    const b = entry.bills || {};
    const shortW = (b.wages?.due || 0) - (b.wages?.paid || 0), shortU = (b.upkeep?.due || 0) - (b.upkeep?.paid || 0);
    if (shortW + shortU > 0) notes.push(el('div.nt.soft', `Money was tight: you paid ${(b.wages?.paid || 0) + (b.upkeep?.paid || 0)}g of ${(b.wages?.due || 0) + (b.upkeep?.due || 0)}g in wages and upkeep. Nobody minds — a good day will set it right.`));
    for (const c of extra.failed || []) notes.push(el('div.nt.soft', `${CLIENTS[c.client]?.name || 'A client'} found someone else for “${contractTitle(c)}”.`));
    const tm = [];
    if (extra.event) tm.push(extra.event.text);
    if (extra.tickets) tm.push(`+${extra.tickets} free Crew Ticket${extra.tickets > 1 ? 's' : ''} for the new day.`);
    tm.push('New contract offers are up at the Company Office.');
    const close = el('button.x', { 'data-test': 'eod-close', title: 'Close', onclick: hideCard }, '×');
    const life = el('div.life');
    eod.replaceChildren(el('div.card',
      el('div.hd', el('span', { html: MOON }), el('span.k', `End of Day ${entry.day}`), close),
      el('div.pf', el('span.l', 'Profit'), el(`span.v${profit < 0 ? '.neg' : ''}`, `${profit >= 0 ? '+' : '−'}${Math.abs(profit).toLocaleString('en-US')}g`)),
      ...rows,
      notes.length ? el('div.sep') : null,
      ...notes,
      el('div.tm', ...tm.map((t, i) => el('div', i ? { style: { marginTop: '3px' } } : {}, t))),
      el('div.ft', el('span.h', 'Full books at the Company Office'),
        el('button.bv-btn.gold', { 'data-test': 'eod-ledger', onclick: () => { hideCard(); sys.panels?.openOffice?.('ledger'); } }, 'Ledger')),
      life,
    ));
    void eod.offsetWidth; // restart the slide-in
    eod.classList.add('on');
    life.style.transition = 'none';
    life.style.transform = 'scaleX(1)';
    void life.offsetWidth;
    life.style.transition = `transform ${EOD_LIFE}s linear`;
    life.style.transform = 'scaleX(0)';
    eodOn = true; eodT = 0;
    ctx.audio?.play?.('rise', { layer: 0 });
  }

  // ------------------------------------------------------------------------------------------ celebrations
  function celebrateLevel(level, title) {
    ctx.ui.banner('Reputation up!', `${title} · level ${level}`, { color: '#ffd25e', duration: 3600 });
    ctx.audio?.play?.('fanfare');
    setTimeout(() => ctx.ui.toast(`Reputation level ${level} — +${ctx.data?.REPUTATION?.ticketsPerLevel ?? 3} Crew Tickets!`, 'gold', 4200), 900);
  }
  function contractDone(c, line) {
    const name = CLIENTS[c.client]?.name || 'Client';
    ctx.ui.toast(`${name}: “${line}” · +${c.reward.gold.toLocaleString('en-US')}g · +${c.reward.rep} rep${c.reward.tickets ? ` · +${c.reward.tickets} ticket${c.reward.tickets > 1 ? 's' : ''}` : ''}`, 'gold', 4200);
    ctx.audio?.play?.('chest');
  }
  function contractReady(c) {
    ctx.ui.toast(`Contract done: ${contractTitle(c)} — collect your reward at the Company Office`, 'good', 4600);
  }
  events.on('contract:failed', ({ contract: c }) => {
    const name = CLIENTS[c.client]?.name || 'Your client';
    ctx.ui.toast(`${name} found someone else for “${contractTitle(c)}” — no hard feelings${c.partialPay ? ` (paid ${c.partialPay}g for what you delivered)` : ''}.`, 'info', 5200);
  });
  void GACHA;

  // ------------------------------------------------------------------------------------------ frame
  // cozy HUD: the day clock only once the Undertown is restored (it only matters for the business); the lift chip only
  // when the Mine Lift is half full or more (or you are in the Undertown hauling it)
  let visT = 0, clockOn = null, liftOn = null;
  function syncVisible() {
    const town = stationBuilt(state, 'town');
    const zone = ctx.zones?.current ?? 'mine';
    let fill = 0;
    try { const c = sys.liftCap(); fill = c > 0 ? sys.liftTotal() / c : 0; } catch { fill = 0; }
    const c = town, l = stationBuilt(state, 'oreLift') && (fill >= 0.5 || zone === 'undertown');
    if (c !== clockOn) { clockOn = c; clockChip.classList.toggle('hide', !c); }
    if (l !== liftOn) { liftOn = l; liftChip.classList.toggle('hide', !l); }
  }
  function update(dt) {
    visT -= dt;
    if (visT <= 0) { visT = 0.5; syncVisible(); }
    writeClock();
    liftT += dt;
    if ((liftDirty && liftT >= 0.25) || liftT >= 1) { liftDirty = false; liftT = 0; writeLift(); }
    if (popT > 0) { popT -= dt; if (popT <= 0) liftChip.classList.remove('pop'); }
    if (eodOn) { eodT += dt; if (eodT >= EOD_LIFE) hideCard(); }
  }

  return { start, update, liftChanged, clockChanged, dayEnded, celebrateLevel, contractDone, contractReady, hideCard };
}
