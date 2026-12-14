// BEDROCK VAULT — Gem Market (zone 'market'): three NPC buyers at the room's jeweler / collector / trader anchors.
// OWNER: gems agent.
//   Mara the Jeweler      — buys any gem at the posted price (raw or polished), one, a stack, or everything.
//   Old Brann the Collector — MARKET.collectorRequests set requests (state.market.requests); fill one for × mult.
//   Quill the Trader      — MARKET.traderCombos rarity combos of polished gems; best-paying pick suggested.
//
//   createMarket(ctx) → { build(), open(npc), update(dt, t), ensureRequests(), npcs }
// Test hooks: npc-sell-jeweler (sell everything), jeweler-sell-raw, jeweler-sell-polished,
//   jeweler-sell1-<gemId>-<raw|polished>, jeweler-sellall-<gemId>-<raw|polished>, collector-fill-<requestId>,
//   trader-combo-<comboId>, trader-auto-<comboId>, trader-select-<comboId>, trader-gem-<gemId>, trader-clear-<comboId>.

import * as THREE from 'three';
import { GEMS, MARKET, RARITIES } from '../core/data.js';
import { el, injectStyle, fmt } from '../ui/dom.js';
import { gemIcon, rarityChip } from './gemArt.js';
import { createNpc } from './npcs.js';
import {
  gemValue, bagValue, bagUnits, sortIds, makeRequest, requestPayout, requestBase, requestStatus, requestSellList, requestName,
  comboBest, comboCheck, comboCanAdd, comboPayout, comboMissing, listBase, toSellList, RARITY_ORDER,
} from './pricing.js';

const NPC_BACK = 0.05; // NPCs stand in front of their stall (its counter starts ~0.5 m behind the anchor), fully visible
const KINDS = ['jeweler', 'collector', 'trader'];
const ACCENT = { jeweler: '#ff7ac8', collector: '#ffd25e', trader: '#6ee3c4' };
const LINES = {
  jeweler: ['Posted prices, no haggling. Polished stones fetch the most, dear.', 'Let me see what you dug up — every gem has a price on my board.', 'Raw is fine, but a polished stone? That pays my rent.'],
  collector: ['Ah, a fellow connoisseur. I am completing my collection — bring me these sets, polished.', 'Complete sets only, mind you. I pay handsomely for the full set.', 'Every set I finish is a story. Bring me the next chapter.'],
  trader: ['Rarity is music, friend. Bring me harmonies and I pay above the board.', 'Twins, triples, the whole spectrum — Quill pays extra for a good combo.', 'One of every rarity? Now THAT is a trade worth making.'],
};

const PORTRAIT = {
  jeweler: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#3a1a2e"/><path d="M8 64c2-14 12-20 24-20s22 6 24 20z" fill="#2f7f86"/><path d="M22 64l3-18h14l3 18z" fill="#7a4a2a"/>
<circle cx="32" cy="29" r="13" fill="#e8b896"/><path d="M19 28c0-10 6-15 13-15s13 5 13 15c-3-6-8-8-13-8s-10 2-13 8z" fill="#8a2f1c"/><circle cx="32" cy="12" r="6" fill="#8a2f1c"/>
<circle cx="26" cy="30" r="5" fill="#1e1a18"/><circle cx="26" cy="30" r="3.4" fill="#7fd4ff"/><circle cx="38" cy="30" r="1.6" fill="#120c0a"/><path d="M28 37q4 3 8 0" stroke="#7a3a2a" stroke-width="1.5" fill="none"/></svg>`,
  collector: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#2e2a14"/><path d="M6 64c2-14 13-20 26-20s24 6 26 20z" fill="#2c4a32"/><path d="M28 46h8l-4 18z" fill="#6e1f2a"/>
<circle cx="32" cy="27" r="13" fill="#d9a582"/><circle cx="19" cy="27" r="5" fill="#ece8e0"/><circle cx="45" cy="27" r="5" fill="#ece8e0"/><path d="M21 34q11 22 22 0q-5 4-11 4t-11-4z" fill="#ece8e0"/>
<path d="M25 35q7-4 14 0" stroke="#ece8e0" stroke-width="3" fill="none"/><circle cx="26" cy="26" r="4.6" fill="#dff4ff" stroke="#e0b450" stroke-width="1.6"/><circle cx="26" cy="26" r="1.5" fill="#120c0a"/><circle cx="38" cy="26" r="1.5" fill="#120c0a"/>
<path d="M22 30l-3 14" stroke="#e0b450" stroke-width="0.8"/></svg>`,
  trader: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#12302c"/><path d="M8 64c2-14 12-20 24-20s22 6 24 20z" fill="#5a2a7a"/><path d="M20 47q12 6 24 0v5q-12 6-24 0z" fill="#1aa29a"/><path d="M21 51q11 5 22 0v4q-11 5-22 0z" fill="#c42d4a"/>
<circle cx="32" cy="31" r="12" fill="#b9805a"/><path d="M18 26c0-10 6-15 14-15s14 5 14 15c-4-2-9-3-14-3s-10 1-14 3z" fill="#e8a33a"/><path d="M19 22q13-6 26 0" stroke="#c9862a" stroke-width="2" fill="none"/>
<path d="M32 17l3 4-3 4-3-4z" fill="#ff2d4a"/><circle cx="27" cy="30" r="1.6" fill="#120c0a"/><circle cx="37" cy="30" r="1.6" fill="#120c0a"/><path d="M25 36q3-3 7 0q4-3 7 0" stroke="#1a100a" stroke-width="2" fill="none"/></svg>`,
};

const CSS = `
.bv-mk { display: flex; flex-direction: column; gap: 14px; }
.bv-mk-head { display: flex; gap: 14px; align-items: center; }
.bv-mk-pt { width: 72px; height: 72px; flex: none; border-radius: 50%; border: 2px solid var(--ac); box-shadow: 0 0 16px color-mix(in srgb, var(--ac) 35%, transparent); overflow: hidden; }
.bv-mk-pt svg { width: 100%; height: 100%; display: block; }
.bv-mk-say { position: relative; flex: 1; padding: 10px 14px; border-radius: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); font-size: 14px; line-height: 1.45; }
.bv-mk-say::before { content: ''; position: absolute; left: -8px; top: 24px; border: 8px solid transparent; border-left: 0; border-right-color: rgba(255,255,255,0.1); }
.bv-mk-say .q { font-style: italic; color: var(--bv-text); }
.bv-mk-say .r { color: var(--bv-muted); font-size: 12px; margin-top: 4px; }
.bv-mk-h { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bv-mk-h span { letter-spacing: 0.03em; text-transform: none; }
.bv-mk-empty { color: var(--bv-muted); font-size: 14px; padding: 14px; border-radius: 10px; border: 1px dashed rgba(255,255,255,0.15); text-align: center; line-height: 1.5; }
.bv-mk-sum { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 12px; border-radius: 10px; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,255,255,0.07); }
.bv-mk-sum .tot { flex: 1; font-size: 14px; color: var(--bv-muted); min-width: 220px; } .bv-mk-sum .tot b { color: var(--bv-gold); font-size: 16px; }
/* jeweler rows */
.bv-mk-rows { display: flex; flex-direction: column; gap: 6px; }
.bv-mk-row { display: grid; grid-template-columns: 52px 1fr 92px 92px 150px; align-items: center; gap: 12px; padding: 7px 10px; border-radius: 8px;
  background: rgba(255,255,255,0.035); border-left: 3px solid var(--rc); }
.bv-mk-row .nm { font-weight: 700; font-size: 15px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.bv-mk-row .hint { font-size: 12px; color: var(--bv-muted); font-weight: 400; }
.bv-mk-row .hint b { color: var(--bv-good); }
.bv-mk-row .pr { font-size: 13px; color: var(--bv-muted); text-align: right; } .bv-mk-row .pr b { color: var(--bv-gold); font-size: 15px; display: block; }
.bv-mk-row .acts { display: flex; gap: 6px; justify-content: flex-end; } .bv-mk-row .acts .bv-btn { padding: 6px 10px; font-size: 13px; }
.bv-mk-board { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; }
.bv-mk-board > div { display: flex; gap: 8px; align-items: center; padding: 5px 8px; border-radius: 8px; background: rgba(255,255,255,0.03); font-size: 13px; }
.bv-mk-board .p { color: var(--bv-muted); font-size: 12px; } .bv-mk-board .p b { color: var(--bv-gold); }
/* collector */
.bv-mk-reqs { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.bv-mk-req { display: flex; flex-direction: column; gap: 9px; padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1);
  background: linear-gradient(180deg, rgba(255,210,94,0.06), rgba(0,0,0,0.25)); }
.bv-mk-req.ok { border-color: var(--bv-good); box-shadow: 0 0 18px rgba(110,227,154,0.18); }
.bv-mk-req.fresh { animation: bv-mk-new 0.9s ease-out; }
@keyframes bv-mk-new { from { transform: scale(0.94); box-shadow: 0 0 30px rgba(255,210,94,0.6); } }
.bv-mk-req .tt { display: flex; justify-content: space-between; align-items: center; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; font-size: 14px; }
.bv-mk-mult { font-size: 13px; font-weight: 900; padding: 2px 8px; border-radius: 12px; color: #1a1206; background: var(--bv-gold); letter-spacing: 0; }
.bv-mk-need { display: flex; align-items: center; gap: 10px; font-size: 14px; }
.bv-mk-need .st { margin-left: auto; font-weight: 800; font-variant-numeric: tabular-nums; }
.bv-mk-need .st.y { color: var(--bv-good); } .bv-mk-need .st.n { color: var(--bv-bad); }
.bv-mk-pay { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 8px; }
.bv-mk-pay .g { font-size: 26px; font-weight: 900; color: var(--bv-gold); text-shadow: 0 0 12px rgba(255,210,94,0.35); }
.bv-mk-pay .c { font-size: 12px; color: var(--bv-muted); text-align: right; }
.bv-mk-req .bv-btn { width: 100%; }
/* trader */
.bv-mk-combos { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px; }
.bv-mk-combo { display: flex; flex-direction: column; gap: 9px; padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); cursor: pointer;
  background: linear-gradient(180deg, rgba(110,227,196,0.05), rgba(0,0,0,0.25)); }
.bv-mk-combo.on { border-color: var(--ac); box-shadow: 0 0 0 1px var(--ac), 0 0 18px color-mix(in srgb, var(--ac) 25%, transparent); }
.bv-mk-combo.no { opacity: 0.78; }
.bv-mk-combo .tt { display: flex; justify-content: space-between; align-items: center; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; font-size: 14px; }
.bv-mk-combo .ds { font-size: 13px; color: var(--bv-muted); line-height: 1.35; }
.bv-mk-slots { display: flex; gap: 8px; min-height: 52px; align-items: center; }
.bv-mk-slot { width: 48px; height: 48px; border-radius: 22%; border: 2px dashed rgba(255,255,255,0.2); box-sizing: border-box; display: flex; align-items: center; justify-content: center; color: var(--bv-muted); font-size: 10px; text-align: center; }
.bv-mk-slots .bv-gem { cursor: pointer; }
.bv-mk-combo .why { font-size: 12px; color: #ffcf8a; min-height: 16px; }
.bv-mk-combo .btns { display: flex; gap: 6px; } .bv-mk-combo .btns .bv-btn { flex: 1; padding: 7px 8px; font-size: 13px; }
.bv-mk-pick { display: flex; flex-wrap: wrap; gap: 12px; padding: 12px; border-radius: 10px; background: rgba(0,0,0,0.25); }
.bv-mk-pick .it { display: flex; flex-direction: column; align-items: center; gap: 4px; cursor: pointer; font-size: 11px; color: var(--bv-muted); width: 64px; text-align: center; }
.bv-mk-pick .it:hover .bv-gem { transform: translateY(-2px); }
.bv-mk-pick .it.off { opacity: 0.35; cursor: not-allowed; }
.bv-mk-pick .it b { color: var(--bv-gold); font-size: 12px; }
`;

export function createMarket(ctx) {
  injectStyle('gems-market', CSS);
  const { state } = ctx;
  const npcs = {};
  const anchors = {};
  const eye = new THREE.Vector3();
  let panel = null;
  let freshReq = null;
  const lineIdx = { jeweler: 0, collector: 0, trader: 0 };

  // ------------------------------------------------------------------ collector requests (state.market)
  function ensureRequests() {
    const M = state.market || (state.market = { requests: [], seed: 1 });
    if (!Array.isArray(M.requests)) M.requests = [];
    let changed = false;
    // drop malformed requests (e.g. a gem that no longer exists)
    const valid = M.requests.filter((r) => r && r.id && Array.isArray(r.gems) && r.gems.length && r.gems.every((g) => GEMS[g.id] && g.n > 0) && r.mult > 0);
    if (valid.length !== M.requests.length) { M.requests = valid; changed = true; }
    const n = MARKET.collectorRequests;
    for (let slot = 0; slot < n; slot++) {
      if (M.requests.some((r) => (r.slot ?? -1) === slot)) continue;
      M.requests.push(makeRequest(M.seed++, slot, n));
      changed = true;
    }
    if (M.requests.length > n) { M.requests = M.requests.slice(0, n); changed = true; }
    M.requests.sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
    if (changed) ctx.save?.save?.();
    return M.requests;
  }

  function fillRequest(id) {
    const reqs = ensureRequests();
    const req = reqs.find((r) => r.id === id);
    if (!req) return { ok: false, reason: 'That request is gone' };
    const st = requestStatus(req, state.gems.polished);
    if (!st.ok) return { ok: false, reason: 'You are missing gems for this set' };
    const gold = requestPayout(req);
    const r = ctx.actions.sellGems(requestSellList(req), gold, 'collector');
    if (!r.ok) return r;
    const next = makeRequest(state.market.seed++, req.slot ?? 0, MARKET.collectorRequests);
    state.market.requests[state.market.requests.indexOf(req)] = next;
    freshReq = next.id;
    ctx.save?.save?.();
    return { ok: true, gold: r.gold, next };
  }

  // ------------------------------------------------------------------ 3D
  function makePlate(name, role, color) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 132;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(10,9,8,0.78)';
    g.beginPath(); g.roundRect ? g.roundRect(6, 6, 500, 120, 22) : g.rect(6, 6, 500, 120); g.fill();
    g.lineWidth = 4; g.strokeStyle = color; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = color; g.font = 'bold 50px system-ui, sans-serif'; g.fillText(name, 256, 50);
    g.fillStyle = '#d8cbb8'; g.font = '28px system-ui, sans-serif'; g.fillText(role, 256, 98);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    s.scale.set(1.5, 0.39, 1);
    return s;
  }
  const PLATE = {
    jeweler: ['Mara', 'Jeweler · sells any gem'],
    collector: ['Old Brann', 'Collector · gem sets'],
    trader: ['Quill', 'Trader · rarity combos'],
  };

  function build() {
    const root = ctx.rooms?.root?.('market') || ctx.scene;
    root.updateMatrixWorld?.(true);
    for (const kind of KINDS) {
      const a = ctx.rooms?.anchor?.('market', kind);
      if (!a) continue;
      anchors[kind] = a.clone();
      const npc = createNpc(ctx, kind);
      const w = a.clone(); w.z -= NPC_BACK;
      npc.root.position.copy(root === ctx.scene ? w : root.worldToLocal(w.clone()));
      const plate = makePlate(PLATE[kind][0], PLATE[kind][1], ACCENT[kind]);
      plate.position.set(0, npc.height + 0.42, 0);
      npc.root.add(plate);
      root.add(npc.root);
      npcs[kind] = npc;
      ctx.addCollider({ x: w.x, z: w.z, r: 0.42, zone: 'market' });
      ctx.interact.register({
        id: `npc-${kind}`, zone: 'market', position: new THREE.Vector3(w.x, 1.0, w.z), radius: 3.1,
        prompt: () => prompt(kind), onInteract: () => open(kind),
      });
    }
  }

  function prompt(kind) {
    const P = state.gems.polished, R = state.gems.raw;
    if (kind === 'jeweler') {
      const v = bagValue(P, true) + bagValue(R, false);
      return v > 0 ? `Talk to Mara the Jeweler — your gems: ${fmt.int(v)}g` : 'Talk to Mara the Jeweler — sells any gem';
    }
    if (kind === 'collector') {
      const ready = ensureRequests().filter((r) => requestStatus(r, P).ok).length;
      return ready ? `Talk to Old Brann — ${ready} set${ready > 1 ? 's' : ''} ready to fill!` : 'Talk to Old Brann the Collector — gem sets';
    }
    const can = MARKET.traderCombos.filter((c) => comboBest(c, P)).length;
    return can ? `Talk to Quill the Trader — ${can} combo${can > 1 ? 's' : ''} possible!` : 'Talk to Quill the Trader — rarity combos';
  }

  // ------------------------------------------------------------------ panels
  function header(kind) {
    const lines = LINES[kind];
    const line = lines[lineIdx[kind] % lines.length];
    return el('div.bv-mk-head', { style: { '--ac': ACCENT[kind] } },
      el('div.bv-mk-pt', { html: PORTRAIT[kind] }),
      el('div.bv-mk-say', el('div.q', `“${line}”`), el('div.r', MARKET.npcs[kind].role)));
  }

  function open(kind) {
    if (!KINDS.includes(kind)) return null;
    lineIdx[kind]++;
    if (kind === 'trader') resetTrader();
    npcs[kind]?.gesture?.('wave');
    panel = ctx.ui.openPanel({
      id: kind, title: MARKET.npcs[kind].name, accent: ACCENT[kind], wide: true,
      subtitle: { jeweler: 'Posted prices for every gem — raw or polished', collector: 'Fill a complete set of polished gems for a big multiplier', trader: 'Rarity combos of polished gems pay above the posted price' }[kind],
      refreshOn: ['gems:changed'],
      onClose: () => { panel = null; freshReq = null; },
      render: (body, p) => {
        const root = el('div.bv-mk', { style: { '--ac': ACCENT[kind] } }, header(kind));
        if (kind === 'jeweler') renderJeweler(root);
        else if (kind === 'collector') renderCollector(root);
        else renderTrader(root, p);
        body.appendChild(root);
      },
    });
    return panel;
  }

  function sold(r, gold, what) {
    if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
    ctx.ui.toast(`+${fmt.int(gold)}g — ${what}`, 'gold');
  }

  // --- Mara
  function renderJeweler(root) {
    const R = state.gems.raw, P = state.gems.polished;
    const rawV = bagValue(R, false), polV = bagValue(P, true);
    const rawN = bagUnits(R), polN = bagUnits(P);
    const all = () => [
      ...Object.keys(P).filter((id) => P[id] > 0).map((id) => ({ id, n: P[id], polished: true })),
      ...Object.keys(R).filter((id) => R[id] > 0).map((id) => ({ id, n: R[id], polished: false })),
    ];
    root.appendChild(el('div.bv-mk-sum',
      el('div.tot', rawN + polN ? el('span', 'Your bag: ', el('b', `${fmt.int(rawV + polV)}g`), ` · ${polN} polished (${fmt.int(polV)}g) · ${rawN} raw (${fmt.int(rawV)}g)`) : 'Your gem bag is empty.'),
      el('button.bv-btn', { 'data-test': 'jeweler-sell-raw', disabled: !rawN, onclick: () => {
        const list = all().filter((g) => !g.polished);
        sold(ctx.actions.sellGems(list, rawV, 'jeweler'), rawV, `sold ${rawN} raw gem${rawN > 1 ? 's' : ''} to Mara`);
      } }, `Sell all raw · ${fmt.int(rawV)}g`),
      el('button.bv-btn', { 'data-test': 'jeweler-sell-polished', disabled: !polN, onclick: () => {
        const list = all().filter((g) => g.polished);
        sold(ctx.actions.sellGems(list, polV, 'jeweler'), polV, `sold ${polN} polished gem${polN > 1 ? 's' : ''} to Mara`);
      } }, `Sell all polished · ${fmt.int(polV)}g`),
      el('button.bv-btn.gold', { 'data-test': 'npc-sell-jeweler', disabled: !(rawN + polN), onclick: () => {
        sold(ctx.actions.sellGems(all(), rawV + polV, 'jeweler'), rawV + polV, `sold ${rawN + polN} gems to Mara`);
      } }, `Sell everything · ${fmt.int(rawV + polV)}g`)));

    // hint: better buyers for polished gems
    const P2 = state.gems.polished;
    const setsReady = ensureRequests().filter((r) => requestStatus(r, P2).ok).length;
    const combos = MARKET.traderCombos.filter((c) => comboBest(c, P2)).length;
    if (setsReady || combos) {
      root.appendChild(el('div', { style: { fontSize: '13px', color: '#ffcf8a' } },
        `Tip: ${[setsReady ? `Old Brann can take ${setsReady} complete set${setsReady > 1 ? 's' : ''}` : '', combos ? `Quill pays extra for ${combos} combo${combos > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ')} you could make — they pay more than the posted price.`));
    }

    const section = (polished) => {
      const bag = polished ? P : R;
      const ids = sortIds(Object.keys(bag).filter((id) => GEMS[id] && bag[id] > 0));
      root.appendChild(el('div.bv-mk-h', polished ? 'Polished gems' : 'Raw gems', el('span', polished ? 'Mara pays the polished price' : 'Raw gems sell for less — polish them first for ~3.5×')));
      if (!ids.length) { root.appendChild(el('div.bv-mk-empty', polished ? 'No polished gems. Polish raw gems at the Polishing Works.' : 'No raw gems. Chests and The Deep drop them.')); return; }
      root.appendChild(el('div.bv-mk-rows', ...ids.map((id) => {
        const g = GEMS[id], n = bag[id], each = gemValue(id, polished);
        const tag = polished ? 'polished' : 'raw';
        return el('div.bv-mk-row', { style: { '--rc': RARITIES[g.rarity].color } },
          gemIcon(id, { polished, size: 44, count: n }),
          el('div.nm', g.name, rarityChip(g.rarity), polished ? null : el('span.hint', 'polished: ', el('b', `${g.polished}g`))),
          el('div.pr', 'each', el('b', `${each}g`)),
          el('div.pr', `×${n} =`, el('b', `${fmt.int(each * n)}g`)),
          el('div.acts',
            el('button.bv-btn', { 'data-test': `jeweler-sell1-${id}-${tag}`, onclick: () => sold(ctx.actions.sellGems([{ id, n: 1, polished }], each, 'jeweler'), each, `sold a ${tag} ${g.name}`) }, 'Sell 1'),
            n > 1 ? el('button.bv-btn.gold', { 'data-test': `jeweler-sellall-${id}-${tag}`, onclick: () => sold(ctx.actions.sellGems([{ id, n, polished }], each * n, 'jeweler'), each * n, `sold ${n} ${tag} ${g.name}`) }, `Sell ${n}`) : null));
      })));
    };
    section(true);
    section(false);
    root.appendChild(el('div.bv-mk-h', 'Mara’s price board', el('span', 'raw → polished')));
    root.appendChild(el('div.bv-mk-board', ...sortIds(Object.keys(GEMS)).reverse().map((id) => el('div',
      gemIcon(id, { polished: true, size: 30, tag: false }),
      el('div', el('div', { style: { color: RARITIES[GEMS[id].rarity].color, fontWeight: 700 } }, GEMS[id].name), el('div.p', `${GEMS[id].raw}g → `, el('b', `${GEMS[id].polished}g`)))))));
  }

  // --- Brann
  function renderCollector(root) {
    const P = state.gems.polished;
    const reqs = ensureRequests();
    root.appendChild(el('div.bv-mk-h', 'Old Brann’s wanted sets', el('span', 'Polished gems only · a filled set is replaced by a new request')));
    root.appendChild(el('div.bv-mk-reqs', ...reqs.map((req) => {
      const st = requestStatus(req, P);
      const pay = requestPayout(req), base = requestBase(req);
      const missing = st.have.reduce((a, h) => a + Math.max(0, h.need - h.have), 0);
      return el(`div.bv-mk-req${st.ok ? '.ok' : ''}${freshReq === req.id ? '.fresh' : ''}`,
        el('div.tt', el('span', requestName(req)), el('span.bv-mk-mult', `×${req.mult.toFixed(1)}`)),
        ...st.have.map((h) => el('div.bv-mk-need',
          gemIcon(h.id, { polished: true, size: 40, count: h.need, dim: h.have < h.need, tag: false }),
          el('div', el('div', { style: { fontWeight: 700 } }, GEMS[h.id].name), rarityChip(GEMS[h.id].rarity)),
          el(`span.st.${h.have >= h.need ? 'y' : 'n'}`, `${h.have >= h.need ? '✓' : '✗'} ${h.have}/${h.need}`))),
        el('div.bv-mk-pay', el('span.g', `${fmt.int(pay)}g`), el('span.c', `Mara would pay ${fmt.int(base)}g`, el('br'), `+${fmt.int(pay - base)}g bonus`)),
        el('button.bv-btn.gold', { 'data-test': `collector-fill-${req.id}`, disabled: !st.ok, onclick: () => {
          const r = fillRequest(req.id);
          if (r.ok) { ctx.ui.toast(`+${fmt.int(r.gold)}g — Old Brann bought the ${requestName(req)}!`, 'gold', 3200); ctx.audio?.play?.('chest'); }
          else ctx.ui.toast(r.reason, 'bad');
          panel?.rerender?.();
        } }, st.ok ? `Fill set · ${fmt.int(pay)}g` : `Missing ${missing} gem${missing > 1 ? 's' : ''}`));
    })));
    root.appendChild(el('div', { style: { fontSize: '13px', color: 'var(--bv-muted)' } }, 'Bigger and rarer sets carry a bigger multiplier. Gems you sell to Brann are gone — check the set before filling.'));
  }

  // --- Quill
  const tsel = {};
  let active = null;
  function resetTrader() {
    const P = state.gems.polished;
    for (const c of MARKET.traderCombos) tsel[c.id] = comboBest(c, P) || [];
    active = MARKET.traderCombos.find((c) => tsel[c.id].length === c.count)?.id || MARKET.traderCombos[0]?.id;
  }
  function validSel(c) {
    // drop units you no longer have
    const P = state.gems.polished;
    const left = { ...P };
    tsel[c.id] = (tsel[c.id] || []).filter((id) => { if ((left[id] || 0) > 0) { left[id]--; return true; } return false; });
    return tsel[c.id];
  }

  function renderTrader(root, p) {
    const P = state.gems.polished;
    const combos = MARKET.traderCombos;
    root.appendChild(el('div.bv-mk-h', 'Quill’s combos', el('span', 'Click a combo, then click gems below to change the pick')));
    root.appendChild(el('div.bv-mk-combos', ...combos.map((c) => {
      const sel = validSel(c);
      const chk = comboCheck(c, sel, P);
      const best = comboBest(c, P);
      const pay = comboPayout(c, sel), base = listBase(sel);
      const slots = el('div.bv-mk-slots');
      // one slot per gem; the spectrum combo shows one slot per rarity, in rarity order
      const shown = c.kind === 'eachRarity' ? RARITY_ORDER.map((r) => sel.find((x) => GEMS[x].rarity === r) || null) : Array.from({ length: c.count }, (_, i) => sel[i] || null);
      shown.forEach((id, i) => {
        const r = c.kind === 'eachRarity' ? RARITY_ORDER[i] : null;
        slots.appendChild(id
          ? el('div', { title: 'Remove', onclick: (e) => { e.stopPropagation(); active = c.id; sel.splice(sel.indexOf(id), 1); p.rerender(); } }, gemIcon(id, { polished: true, size: 48, tag: false }))
          : el('div.bv-mk-slot', r ? { style: { color: RARITIES[r].color, borderColor: `${RARITIES[r].color}66` } } : {}, r ? RARITIES[r].name : '?'));
      });
      return el(`div.bv-mk-combo${active === c.id ? '.on' : ''}${best ? '' : '.no'}`, { 'data-test': `trader-select-${c.id}`, onclick: () => { active = c.id; p.rerender(); } },
        el('div.tt', el('span', c.name), el('span.bv-mk-mult', `×${c.mult}`)),
        el('div.ds', c.desc),
        slots,
        el('div.bv-mk-pay', el('span.g', sel.length ? `${fmt.int(pay)}g` : '—'), el('span.c', sel.length ? `Mara: ${fmt.int(base)}g` : '', sel.length ? el('br') : null, sel.length ? `+${fmt.int(pay - base)}g` : '')),
        el('div.why', chk.ok ? '' : best ? chk.reason : comboMissing(c, P)),
        el('div.btns',
          el('button.bv-btn', { 'data-test': `trader-auto-${c.id}`, disabled: !best, onclick: (e) => { e.stopPropagation(); active = c.id; tsel[c.id] = best.slice(); p.rerender(); } }, 'Best pick'),
          el('button.bv-btn.gold', { 'data-test': `trader-combo-${c.id}`, disabled: !chk.ok, onclick: (e) => {
            e.stopPropagation();
            const ids = tsel[c.id];
            const ok = comboCheck(c, ids, state.gems.polished);
            if (!ok.ok) { ctx.ui.toast(ok.reason, 'bad'); return; }
            const gold = comboPayout(c, ids);
            const r = ctx.actions.sellGems(toSellList(ids), gold, 'trader');
            if (r.ok) { ctx.ui.toast(`+${fmt.int(r.gold)}g — Quill took your ${c.name}!`, 'gold', 3200); ctx.audio?.play?.('chest'); }
            else ctx.ui.toast(r.reason, 'bad');
            resetTrader(); active = c.id;
            p.rerender();
          } }, chk.ok ? `Trade · ${fmt.int(pay)}g` : 'Trade')));
    })));

    // the polished gems you can feed into the active combo
    const c = combos.find((x) => x.id === active) || combos[0];
    const ids = sortIds(Object.keys(P).filter((id) => GEMS[id] && P[id] > 0));
    root.appendChild(el('div.bv-mk-h', `Your polished gems → ${c?.name || ''}`, el('button.bv-btn', { 'data-test': `trader-clear-${c?.id}`, style: { padding: '3px 10px', fontSize: '12px' }, onclick: () => { tsel[c.id] = []; p.rerender(); } }, 'Clear pick')));
    if (!ids.length) { root.appendChild(el('div.bv-mk-empty', 'No polished gems yet — Quill only trades polished stones. Polish raw gems at the Polishing Works.')); return; }
    const sel = tsel[c.id] || [];
    root.appendChild(el('div.bv-mk-pick', ...ids.map((id) => {
      const used = sel.filter((x) => x === id).length;
      const left = P[id] - used;
      const can = left > 0 && comboCanAdd(c, sel, id);
      // clicking a gem that breaks the rule starts a new pick with it (or swaps the same-rarity slot)
      const fallback = left > 0 && !can && sel.length < c.count + 1;
      return el(`div.it${left > 0 ? '' : '.off'}`, { 'data-test': `trader-gem-${id}`, title: can ? 'Add to the pick' : left > 0 ? 'Start a new pick with this gem' : 'All in the pick', onclick: () => {
        if (left <= 0) return;
        if (can) sel.push(id);
        else if (fallback) {
          if (c.kind === 'eachRarity') { const j = sel.findIndex((x) => GEMS[x].rarity === GEMS[id].rarity); if (j >= 0) sel[j] = id; else if (sel.length < c.count) sel.push(id); }
          else if (sel.length >= c.count && comboCanAdd(c, sel.slice(0, -1), id)) sel[sel.length - 1] = id;
          else { sel.length = 0; sel.push(id); }
        }
        tsel[c.id] = sel;
        p.rerender();
      } }, gemIcon(id, { polished: true, size: 46, count: left, tag: false, dim: left <= 0 }), el('span', GEMS[id].name), el('b', `${GEMS[id].polished}g`));
    })));
  }

  // ------------------------------------------------------------------ events + animation
  ctx.events.on('gems:sold', ({ npc, gold }) => {
    const n = npcs[npc];
    if (!n || ctx.zones?.current !== 'market') return;
    n.gesture(gold >= 300 ? 'big' : 'sell');
    ctx.audio?.play?.('coins', { n: Math.min(14, 5 + Math.floor(Math.log2(gold + 1))) });
    const p = n.handPosition(new THREE.Vector3());
    ctx.fx?.burst?.({ position: p, normal: new THREE.Vector3(0, 1, 0.4).normalize(), color: '#ffd25e', count: Math.min(60, 14 + Math.round(gold / 12)), speed: 3.2, size: 0.09, gravity: 5, life: 1.1, kind: 'glint', spread: 0.8 });
    ctx.fx?.flashLight?.(p, '#ffd25e', 14, 0.35);
  });

  function update(dt, t) {
    if (ctx.zones?.current !== 'market') return;
    ctx.player?.getEyePosition?.(eye);
    for (const kind of KINDS) npcs[kind]?.update(dt, t, eye);
  }

  return { build, open, update, ensureRequests, fillRequest, npcs, anchors };
}
