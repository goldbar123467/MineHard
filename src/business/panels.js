// BEDROCK VAULT — business panels: Ore Depot ('depot'), Mine Lift ('lift'), Company Office ('office': contracts,
// ledger, reputation). OWNER: business agent.
//
// Panels are built once per open; numbers that move (stock, prices, progress) are bound to small functions and
// refreshed in place at most 4×/s when something changed (so a click never lands on a node being replaced).
// Sparklines / the ledger chart are drawn into small canvases only while their panel is open.
//
// Test hooks: depot-sell10-<ore>, depot-sellall-<ore>, depot-auto-<ore>, depot-auto-up-<ore>, depot-auto-down-<ore>,
//   depot-sell-everything, depot-upgrade, lift-haul, lift-upgrade, office-tab-<contracts|ledger|rep>,
//   contract-accept-<id>, contract-deliver-<id>, eod-close, eod-ledger.

import { el, injectStyle, fmt } from '../ui/dom.js';
import { ORES, ORE_ECON, CONTRACTS, CLIENTS, REPUTATION, RAILS, CREW, TOWN, repLevel as repLevelOf } from '../core/data.js';
import { ORE_IDS } from './market.js';
import { sourceInfo, INCOME_GROUPS, EXPENSE_GROUPS, drawLedgerChart, drawSparkline, LEDGER_DAYS, sum } from './ledger.js';
import { contractTitle, KIND_NAMES, DIFF_NAMES } from './contracts.js';
import { portraitEl } from './portraits.js';

const ACCENT = { depot: '#e0893a', lift: '#9fc3d9', office: '#ffd25e' };

const CSS = `
.bvb { display: flex; flex-direction: column; gap: 12px; font-size: 14px; }
.bvb .tnum, .bvb-row .num { font-variant-numeric: tabular-nums; }
.bvb-strip { display: flex; flex-wrap: wrap; gap: 10px; align-items: stretch; }
.bvb-stat { flex: 1; min-width: 150px; padding: 9px 12px; border-radius: 10px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.07);
  display: flex; flex-direction: column; gap: 4px; justify-content: center; }
.bvb-stat .k { font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bvb-stat .v { font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.bvb-stat .v.gold { color: var(--bv-gold); } .bvb-stat .v.good { color: var(--bv-good); } .bvb-stat .v.bad { color: #ffab8f; }
.bvb-stat .s { font-size: 12px; color: var(--bv-muted); line-height: 1.35; }
.bvb-stat .s b { color: var(--bv-text); }
.bvb-stat .bv-btn { padding: 6px 10px; font-size: 13px; align-self: flex-start; }
.bvb-bar { height: 7px; border-radius: 4px; background: rgba(255,255,255,0.1); overflow: hidden; }
.bvb-bar i { display: block; height: 100%; width: 100%; transform-origin: 0 50%; background: var(--bc, var(--bv-amber)); transition: transform 0.3s; }
.bvb-h { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); margin-top: 2px; }
.bvb-h span { letter-spacing: 0.02em; text-transform: none; }
.bvb-note { font-size: 13px; color: var(--bv-muted); line-height: 1.45; }
.bvb-note b { color: var(--bv-text); }
.bvb-empty { color: var(--bv-muted); padding: 14px; border-radius: 10px; border: 1px dashed rgba(255,255,255,0.15); text-align: center; line-height: 1.5; }
.bvb-event { display: flex; gap: 10px; align-items: center; padding: 9px 12px; border-radius: 10px; background: linear-gradient(90deg, rgba(255,210,94,0.16), rgba(255,210,94,0.03));
  border: 1px solid rgba(255,210,94,0.3); color: #f6e6c4; }
.bvb-event.down { background: linear-gradient(90deg, rgba(143,184,255,0.14), rgba(143,184,255,0.03)); border-color: rgba(143,184,255,0.3); }
.bvb-event b { color: var(--bv-gold); }
.bvb-sw { width: 26px; height: 26px; flex: none; border-radius: 7px; background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--oc) 70%, #fff), var(--oc) 45%, color-mix(in srgb, var(--oc) 45%, #000));
  box-shadow: inset 0 -2px 0 rgba(0,0,0,0.35), 0 0 8px color-mix(in srgb, var(--oc) 35%, transparent); clip-path: polygon(20% 0, 80% 6%, 100% 45%, 84% 100%, 14% 92%, 0 40%); }
/* depot rows */
.bvb-rows { display: flex; flex-direction: column; gap: 6px; }
.bvb-row { display: grid; grid-template-columns: minmax(150px, 1.25fr) 74px 104px 104px 84px 168px 188px; align-items: center; gap: 10px; padding: 6px 10px; border-radius: 9px;
  background: rgba(255,255,255,0.035); border-left: 3px solid var(--oc); position: relative; }
.bvb-row.head { background: none; border-left-color: transparent; padding-top: 0; padding-bottom: 0; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-muted); }
.bvb-row.empty { opacity: 0.62; }
.bvb-row .nm { display: flex; gap: 9px; align-items: center; min-width: 0; }
.bvb-row .nm b { display: block; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bvb-row .nm .sub { font-size: 11px; color: var(--bv-muted); }
.bvb-row .num { text-align: right; font-weight: 700; }
.bvb-row .num.gold { color: var(--bv-gold); }
.bvb-row .pr { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.15; }
.bvb-row .pr b { font-size: 15px; color: var(--bv-gold); font-variant-numeric: tabular-nums; }
.bvb-ar { font-size: 11px; font-weight: 700; color: var(--bv-muted); white-space: nowrap; }
.bvb-ar.up { color: var(--bv-good); } .bvb-ar.down { color: #ff8f7a; } .bvb-ar.ev { color: var(--bv-gold); }
.bvb-row canvas { width: 104px; height: 28px; display: block; }
.bvb-row .acts { display: flex; gap: 6px; justify-content: flex-end; }
.bvb-row .acts .bv-btn { padding: 5px 9px; font-size: 13px; white-space: nowrap; }
.bvb-auto { display: flex; align-items: center; gap: 4px; justify-content: flex-end; }
.bvb-auto .tg { pointer-events: auto; cursor: pointer; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05); color: var(--bv-muted); font: inherit; font-size: 12px;
  padding: 4px 8px; border-radius: 12px; white-space: nowrap; }
.bvb-auto .tg.on { border-color: var(--bv-good); color: var(--bv-good); background: rgba(110,227,154,0.12); }
.bvb-auto .st { pointer-events: auto; cursor: pointer; width: 22px; height: 22px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05);
  color: var(--bv-text); font: inherit; font-size: 14px; line-height: 1; padding: 0; }
.bvb-auto .st:hover, .bvb-auto .tg:hover { background: rgba(255,255,255,0.14); }
.bvb-auto .at { min-width: 42px; text-align: center; font-size: 12px; font-variant-numeric: tabular-nums; color: var(--bv-text); }
.bvb-board { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 6px; }
.bvb-board > div { display: flex; gap: 8px; align-items: center; padding: 5px 8px; border-radius: 8px; background: rgba(255,255,255,0.03); font-size: 13px; }
.bvb-board .p { margin-left: auto; text-align: right; color: var(--bv-gold); font-weight: 700; font-variant-numeric: tabular-nums; }
.bvb-foot { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 10px 12px; border-radius: 10px; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,255,255,0.07); }
.bvb-foot .tot { flex: 1; color: var(--bv-muted); min-width: 220px; } .bvb-foot .tot b { color: var(--bv-gold); font-size: 16px; }
.bvb-pop { position: absolute; pointer-events: none; font-weight: 900; font-size: 18px; color: var(--bv-gold); text-shadow: 0 0 10px rgba(255,210,94,0.6), 0 2px 3px #000;
  animation: bvb-pop 1.1s ease-out forwards; white-space: nowrap; z-index: 5; }
@keyframes bvb-pop { 0% { transform: translate(-50%, 0) scale(0.8); opacity: 0; } 15% { transform: translate(-50%, -8px) scale(1.15); opacity: 1; } 100% { transform: translate(-50%, -46px) scale(1); opacity: 0; } }
/* lift */
.bvb-stack { display: flex; height: 16px; border-radius: 8px; overflow: hidden; background: rgba(255,255,255,0.08); }
.bvb-stack i { display: block; height: 100%; background: var(--oc); }
.bvb-lrows { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 6px; }
.bvb-lrow { display: flex; gap: 9px; align-items: center; padding: 6px 10px; border-radius: 9px; background: rgba(255,255,255,0.035); border-left: 3px solid var(--oc); }
.bvb-lrow .n { flex: 1; } .bvb-lrow .n b { display: block; } .bvb-lrow .n span { font-size: 12px; color: var(--bv-muted); }
.bvb-lrow .q { font-weight: 800; font-size: 16px; font-variant-numeric: tabular-nums; }
.bvb-haul { display: flex; gap: 14px; align-items: center; padding: 12px 14px; border-radius: 12px; border: 1px solid rgba(255,210,94,0.25);
  background: linear-gradient(180deg, rgba(255,210,94,0.07), rgba(0,0,0,0.2)); position: relative; }
.bvb-haul .tx { flex: 1; line-height: 1.45; color: #e7dccb; font-size: 13px; }
.bvb-haul .tx b { color: var(--bv-text); }
.bvb-haul .bv-btn { font-size: 15px; padding: 10px 16px; }
.bvb-routes { display: flex; flex-direction: column; gap: 6px; }
.bvb-route { display: flex; gap: 10px; align-items: center; padding: 7px 10px; border-radius: 9px; background: rgba(255,255,255,0.035); font-size: 13px; }
.bvb-route .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--bv-good); box-shadow: 0 0 6px var(--bv-good); }
.bvb-route .dot.off { background: #6a625a; box-shadow: none; }
/* office */
.bvb-tabs { display: flex; gap: 6px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px; align-items: center; }
.bvb-tab { pointer-events: auto; cursor: pointer; font: inherit; font-size: 14px; letter-spacing: 0.06em; padding: 7px 14px; border-radius: 18px; border: 1px solid transparent;
  background: rgba(255,255,255,0.04); color: var(--bv-muted); }
.bvb-tab:hover { color: var(--bv-text); background: rgba(255,255,255,0.08); }
.bvb-tab.on { color: #1a1206; background: var(--bv-gold); font-weight: 700; }
.bvb-tab .bd { display: inline-block; min-width: 16px; margin-left: 6px; padding: 0 5px; border-radius: 9px; font-size: 11px; line-height: 16px; background: var(--bv-good); color: #0e1a12; font-weight: 800; }
.bvb-tabs .sp { flex: 1; }
.bvb-repmini { display: flex; gap: 8px; align-items: center; font-size: 13px; color: var(--bv-muted); }
.bvb-repmini b { color: var(--bv-gold); }
.bvb-repmini .bvb-bar { width: 110px; }
.bvb-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 10px; }
.bvb-ct { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.09);
  background: linear-gradient(180deg, rgba(255,240,210,0.05), rgba(0,0,0,0.22)); position: relative; }
.bvb-ct.ready { border-color: var(--bv-good); box-shadow: 0 0 16px rgba(110,227,154,0.16); }
.bvb-ct .top { display: flex; gap: 11px; align-items: flex-start; }
.bvb-pt { flex: none; border-radius: 50%; overflow: hidden; border: 2px solid var(--pc, var(--bv-amber)); box-shadow: 0 0 12px color-mix(in srgb, var(--pc, #ffb347) 30%, transparent); background: #120e0c; }
.bvb-pt svg, .bvb-pt img { width: 100%; height: 100%; display: block; object-fit: cover; }
.bvb-ct .who { flex: 1; min-width: 0; }
.bvb-ct .who .nm { font-weight: 800; font-size: 15px; }
.bvb-ct .chips { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 3px; }
.bvb-chp { font-size: 11px; padding: 1px 7px; border-radius: 9px; background: rgba(255,255,255,0.07); color: var(--bv-muted); letter-spacing: 0.03em; }
.bvb-chp.easy { color: #9fe7b8; } .bvb-chp.normal { color: #ffd59a; } .bvb-chp.hard { color: #ffab8f; background: rgba(255,120,90,0.12); }
.bvb-ct .q { font-style: italic; font-size: 13px; color: #e3d6c2; line-height: 1.4; margin-top: 5px; }
.bvb-ct .task { font-weight: 700; font-size: 15px; }
.bvb-ct .prog { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--bv-muted); }
.bvb-ct .prog .bvb-bar { flex: 1; --bc: var(--bv-good); }
.bvb-ct .meta { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 12px; color: var(--bv-muted); }
.bvb-ct .meta .due.soon { color: #ffcf8a; }
.bvb-rew { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; border-top: 1px solid rgba(255,255,255,0.07); padding-top: 7px; }
.bvb-rew .g { font-size: 22px; font-weight: 900; color: var(--bv-gold); }
.bvb-rew .o { font-size: 13px; color: #d9cdbb; }
.bvb-rew .o b { color: var(--bv-text); }
.bvb-ct .bv-btn { width: 100%; }
.bvb-ledger-top { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.bvb-chart { position: relative; padding: 10px 10px 6px; border-radius: 12px; background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.07); }
.bvb-chart canvas { width: 100%; height: 190px; display: block; }
.bvb-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: var(--bv-muted); margin-top: 6px; }
.bvb-legend span { display: inline-flex; align-items: center; gap: 5px; }
.bvb-legend i { width: 10px; height: 10px; border-radius: 2px; background: var(--c); display: inline-block; }
.bvb-legend i.line { height: 3px; border-radius: 2px; }
.bvb-tables { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.bvb-tbl { border-radius: 10px; background: rgba(255,255,255,0.03); padding: 8px 10px; }
.bvb-tbl table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
.bvb-tbl th { text-align: right; font-weight: 400; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--bv-muted); padding: 2px 4px 5px; }
.bvb-tbl th:first-child, .bvb-tbl td:first-child { text-align: left; }
.bvb-tbl td { text-align: right; padding: 3px 4px; border-top: 1px solid rgba(255,255,255,0.05); }
.bvb-tbl td i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; background: var(--c); margin-right: 6px; }
.bvb-tbl tr.tot td { font-weight: 800; color: var(--bv-text); }
.bvb-tbl.in td b { color: var(--bv-gold); } .bvb-tbl.out td b { color: #ffab8f; }
.bvb-rep { display: flex; gap: 16px; align-items: center; padding: 14px 16px; border-radius: 14px; border: 1px solid rgba(255,210,94,0.3);
  background: radial-gradient(ellipse at 0% 50%, rgba(255,210,94,0.16), rgba(0,0,0,0.2) 70%); }
.bvb-badge { width: 74px; height: 74px; flex: none; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center;
  border: 3px solid var(--bv-gold); background: radial-gradient(circle at 40% 30%, rgba(255,210,94,0.4), rgba(40,28,10,0.9)); box-shadow: 0 0 22px rgba(255,210,94,0.3); }
.bvb-badge b { font-size: 30px; line-height: 1; color: #fff3cf; } .bvb-badge span { font-size: 9px; letter-spacing: 0.2em; color: var(--bv-gold); }
.bvb-rep .tx { flex: 1; display: flex; flex-direction: column; gap: 6px; }
.bvb-rep .tt { font-size: 24px; font-weight: 900; letter-spacing: 0.06em; color: #fff3cf; }
.bvb-rep .bvb-bar { height: 10px; --bc: linear-gradient(90deg, #ffb347, #ffd25e); }
.bvb-levels { display: flex; flex-direction: column; gap: 4px; }
.bvb-lv { display: grid; grid-template-columns: 34px 1fr 80px 70px 1.4fr; gap: 10px; align-items: center; padding: 6px 10px; border-radius: 8px; background: rgba(255,255,255,0.03); font-size: 13px; }
.bvb-lv.head { background: none; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--bv-muted); padding-top: 0; padding-bottom: 0; }
.bvb-lv.done { color: #cbbfae; } .bvb-lv.done .n { color: var(--bv-good); }
.bvb-lv.cur { background: rgba(255,210,94,0.12); border: 1px solid rgba(255,210,94,0.35); }
.bvb-lv.next { border: 1px dashed rgba(255,210,94,0.35); }
.bvb-lv .n { font-weight: 900; text-align: center; color: var(--bv-muted); }
.bvb-lv .u { color: var(--bv-muted); font-size: 12px; }
.bvb-earn { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; }
.bvb-earn > div { padding: 9px 11px; border-radius: 9px; background: rgba(255,255,255,0.035); font-size: 13px; color: #d9cdbb; line-height: 1.4; }
.bvb-earn b { color: var(--bv-gold); }
`;

export function createPanels(ctx, sys) {
  injectStyle('business-panels', CSS);
  const { state, events } = ctx;
  const M = sys.market;
  let live = null;
  const dirtyF = { lift: false, depot: false, office: false };
  let officeTab = 'contracts';

  // ------------------------------------------------------------------------------------------ bindings
  function makeBinds() {
    const list = [];
    const add = (node, kind, fn, key) => { list.push({ node, kind, fn, key, v: undefined }); return node; };
    return {
      text: (node, fn) => add(node, 't', fn),
      dis: (node, fn) => add(node, 'd', fn),
      bar: (node, fn) => add(node, 'b', fn),
      cls: (node, name, fn) => add(node, 'c', fn, name),
      show: (node, fn) => add(node, 's', fn),
      width: (node, fn) => add(node, 'w', fn),
      refresh() {
        for (const x of list) {
          let v;
          try { v = x.fn(); } catch { continue; }
          if (x.kind === 'b') v = Math.round(Math.max(0, Math.min(1, v || 0)) * 200) / 200;
          if (v === x.v) continue;
          x.v = v;
          if (x.kind === 't') x.node.textContent = v;
          else if (x.kind === 'd') x.node.disabled = !!v;
          else if (x.kind === 'b') x.node.style.transform = `scaleX(${v})`;
          else if (x.kind === 'c') x.node.classList.toggle(x.key, !!v);
          else if (x.kind === 's') x.node.style.display = v ? '' : 'none';
          else if (x.kind === 'w') x.node.style.width = v;
        }
      },
    };
  }
  const bar = (binds, fn, color) => { const i = el('i'); binds.bar(i, fn); return el('div.bvb-bar', color ? { style: { '--bc': color } } : {}, i); };

  /** Open a panel whose numbers update in place. def.sig() → structure signature (a change rebuilds the panel). */
  function openLive(id, def) {
    const st = { id, binds: null, sparks: [], chart: null, t: 0, sig: '', def };
    const panel = ctx.ui.openPanel({
      id, title: def.title, subtitle: def.subtitle, accent: ACCENT[id], wide: true, className: 'bvb-panel',
      onClose: () => { if (live === st) live = null; },
      render: (body, p) => {
        st.binds = makeBinds(); st.sparks = []; st.chart = null;
        st.sig = def.sig ? def.sig() : '';
        def.render(body, st, p);
        st.binds.refresh();
        // canvases need layout first
        requestAnimationFrame(() => { if (live === st) { drawSparks(st); drawChart(st); } });
      },
    });
    st.panel = panel;
    live = st;
    return panel;
  }
  function drawSparks(st) {
    for (const s of st.sparks) drawSparkline(s.canvas, state.oreMarket.history[s.id], ORES[s.id].color, M.SPARK);
  }
  function drawChart(st) {
    if (!st.chart) return;
    const days = state.business.ledger.slice(-(LEDGER_DAYS - 1)).map((d) => ({ day: d.day, income: d.income, expense: d.expense }));
    days.push({ day: state.day.n, income: state.business.today.income, expense: state.business.today.expense, partial: true });
    drawLedgerChart(st.chart, days);
  }

  function dirty(kind) { dirtyF[kind] = true; }
  function marketTicked() { if (live?.id === 'depot') { drawSparks(live); dirtyF.depot = true; } }
  events.on('gold:changed', () => { dirtyF.office = true; dirtyF.depot = true; dirtyF.lift = true; });
  events.on('gems:changed', () => { dirtyF.office = true; });
  events.on('cart:trip', () => { dirtyF.depot = true; dirtyF.lift = true; dirtyF.office = true; });
  for (const ev of ['contract:completed', 'contract:failed', 'contract:ready', 'contract:offered', 'day:start', 'rep:level', 'storage:upgraded', 'crew:assigned', 'cart:bought', 'cart:routed']) {
    events.on(ev, () => { if (live) live.rebuild = true; });
  }

  let chartT = 0;
  function update(dt) {
    if (!live) return;
    live.t += dt; chartT += dt;
    if (live.rebuild && live.t >= 0.15 && !busyClick) {
      live.rebuild = false; live.t = 0;
      live.panel?.rerender?.();
      return;
    }
    if ((dirtyF[live.id] && live.t >= 0.25) || live.t >= 1) {
      dirtyF[live.id] = false; live.t = 0;
      const sig = live.def.sig ? live.def.sig() : '';
      if (sig !== live.sig && !busyClick) { live.panel?.rerender?.(); return; }
      live.binds?.refresh();
    }
    if (live.chart && chartT >= 2) { chartT = 0; drawChart(live); }
  }
  let busyClick = false;
  window.addEventListener('mousedown', () => { busyClick = true; }, true);
  window.addEventListener('mouseup', () => { setTimeout(() => { busyClick = false; }, 0); }, true);

  /** Floating "+123g" over a button: the cozy cha-ching. */
  function pop(anchor, text) {
    const host = anchor?.closest?.('.bvb-row, .bvb-haul, .bvb-ct, .bvb-foot') || anchor?.parentElement;
    if (!host) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const r = anchor.getBoundingClientRect(), h = host.getBoundingClientRect();
    const p = el('div.bvb-pop', text);
    p.style.left = `${r.left - h.left + r.width / 2}px`;
    p.style.top = `${r.top - h.top - 6}px`;
    host.appendChild(p);
    setTimeout(() => p.remove(), 1150);
  }
  const g = (n) => `${fmt.int(Math.round(n))}g`;
  const price1 = (v) => (v >= 100 ? `${Math.round(v)}g` : `${v.toFixed(1)}g`);
  const swatch = (id) => el('span.bvb-sw', { style: { '--oc': ORES[id].color } });

  // ------------------------------------------------------------------------------------------ Ore Depot
  function depotIds() {
    const W = state.ore.warehouse;
    const shown = ORE_IDS.filter((id) => (W[id] || 0) > 0 || state.ore.seen[id] || state.ore.auto[id]?.on);
    return shown.sort((a, b) => (W[b] || 0) - (W[a] || 0) || ORES[a].base - ORES[b].base);
  }
  function arrowOf(id) {
    const e = state.oreMarket.event;
    if (e && e.ore === id && e.day === state.day.n) return [`${e.mult > 1 ? '★' : '▼'} ${e.name} ×${e.mult}`, e.mult > 1 ? 'ev' : 'down'];
    const p = M.trendPct(id);
    if (p > 0.015) return [`▲ ${Math.round(p * 100)}%`, 'up'];
    if (p < -0.015) return [`▼ ${Math.round(-p * 100)}%`, 'down'];
    return ['— steady', ''];
  }
  function clerkInfo() {
    const m = state.crew?.members?.find((x) => x.job?.kind === 'counter' && x.job.slot === 'depot');
    return { member: m, bonus: M.clerkBonus() };
  }

  function openDepot() {
    return openLive('depot', {
      title: 'Ore Depot', subtitle: 'Your warehouse and today’s ore prices — sell when the price is right',
      sig: () => `${depotIds().join(',')}|${state.ore.warehouseLevel}|${state.oreMarket.event?.day === state.day.n ? state.oreMarket.event.ore : ''}|${M.clerkBonus().toFixed(3)}`,
      render: renderDepot,
    });
  }

  function renderDepot(body, st) {
    const B = st.binds;
    const W = state.ore.warehouse;
    const root = el('div.bvb');
    const S = ORE_ECON.storage.warehouse;
    const lv = state.ore.warehouseLevel;
    const upCost = S.cost[lv];
    const { member, bonus } = clerkInfo();
    const up = upCost != null ? el('button.bv-btn', { 'data-test': 'depot-upgrade', onclick: (e) => {
      const r = sys.upgradeStorage('warehouse');
      if (r.ok) { ctx.ui.toast(`Warehouse expanded — room for ${fmt.int(r.cap)} ore`, 'good'); pop(e.currentTarget, `${fmt.int(r.cap)} ore`); }
      else ctx.ui.toast(r.reason, 'bad');
    } }, `Expand to ${fmt.int(S.cap[lv + 1])} · ${upCost}g`) : el('div.s', 'Biggest warehouse in Undertown');
    if (upCost != null) B.dis(up, () => state.gold < upCost);
    root.appendChild(el('div.bvb-strip',
      el('div.bvb-stat', el('div.k', 'Warehouse'), B.text(el('div.v'), () => `${fmt.int(sys.warehouseTotal())} / ${fmt.int(sys.warehouseCap())}`), bar(B, () => sys.warehouseTotal() / sys.warehouseCap()), up),
      el('div.bvb-stat', el('div.k', 'Stock value now'), B.text(el('div.v.gold'), () => g(sys.stockValue(W))), el('div.s', 'what selling everything would pay right now')),
      el('div.bvb-stat', el('div.k', 'Depot clerk'),
        member ? el('div.v.good', `+${Math.round(bonus * 100)}% prices`) : el('div.v', { style: { color: 'var(--bv-muted)' } }, '+0%'),
        el('div.s', member ? el('span', el('b', CREW[member.id]?.name || 'Your clerk'), ' haggles every sale up') : 'Assign a Clerk at the Bunkhouse for better prices here')),
      el('div.bvb-stat', el('div.k', 'Mine Lift'), B.text(el('div.v'), () => `${fmt.int(sys.liftTotal())} / ${fmt.int(sys.liftCap())}`),
        el('div.s', 'Carts bring ore from the Lift to this warehouse at full price')),
    ));
    const ev = state.oreMarket.event;
    if (ev && ev.day === state.day.n && ORES[ev.ore]) {
      root.appendChild(el(`div.bvb-event${ev.mult < 1 ? '.down' : ''}`, swatch(ev.ore), el('div', el('b', `${ev.name}! `), ev.text, el('span', { style: { color: 'var(--bv-muted)' } }, ' (until tonight)'))));
    }

    const ids = depotIds();
    root.appendChild(el('div.bvb-h', 'Your ore', el('span', `Prices move every ${20}s · big sales push a price down for a while, it recovers by itself`)));
    if (!ids.length) {
      root.appendChild(el('div.bvb-empty', 'The warehouse is empty. Machines in the mine fill the Mine Lift; a cart route from the Lift platform to the Depot platform brings the ore here.'));
    } else {
      const rows = el('div.bvb-rows',
        el('div.bvb-row.head', el('span', 'Ore'), el('span', { style: { textAlign: 'right' } }, 'In stock'), el('span', { style: { textAlign: 'right' } }, 'Price / unit'),
          el('span', 'Last 8 min'), el('span', { style: { textAlign: 'right' } }, 'Value'), el('span', { style: { textAlign: 'right' } }, 'Sell'), el('span', { style: { textAlign: 'right' } }, 'Auto-sell when ≥')));
      for (const id of ids) rows.appendChild(depotRow(id, B, st));
      root.appendChild(rows);
    }
    // rest of the board
    const rest = ORE_IDS.filter((id) => !ids.includes(id));
    if (rest.length) {
      root.appendChild(el('div.bvb-h', 'Today’s board — other ores', el('span', 'You will see these as you dig into rarer rock')));
      root.appendChild(el('div.bvb-board', ...rest.map((id) => {
        const ar = el('span.bvb-ar');
        B.text(ar, () => arrowOf(id)[0]);
        for (const c of ['up', 'down', 'ev']) B.cls(ar, c, () => arrowOf(id)[1] === c);
        return el('div', swatch(id), el('div', el('div', ORES[id].name), ar), B.text(el('span.p'), () => price1(M.price(id))));
      })));
    }
    // sell everything
    const all = el('button.bv-btn.gold', { 'data-test': 'depot-sell-everything', onclick: (e) => {
      let gold = 0, n = 0;
      for (const id of Object.keys(W)) { const r = sys.sellOre(id); if (r.ok) { gold += r.gold; n += r.n; } }
      if (n) { ctx.ui.toast(`Sold ${fmt.int(n)} ore · +${g(gold)}`, 'gold'); pop(e.currentTarget, `+${g(gold)}`); }
      else ctx.ui.toast('Nothing to sell yet', 'bad');
    } });
    B.text(all, () => `Sell everything · ${g(sys.stockValue(W))}`);
    B.dis(all, () => sys.warehouseTotal() <= 0);
    root.appendChild(el('div.bvb-foot', el('div.tot', 'Tip: watch the arrows. Selling into a ', el('b', 'boom'), ' or after a few rising ticks pays more — and auto-sell can wait for a good price while you mine.'), all));
    body.appendChild(root);
  }

  function depotRow(id, B, st) {
    const W = state.ore.warehouse;
    const O = ORES[id];
    const have = () => W[id] || 0;
    const ar = el('span.bvb-ar');
    B.text(ar, () => arrowOf(id)[0]);
    for (const c of ['up', 'down', 'ev']) B.cls(ar, c, () => arrowOf(id)[1] === c);
    const canvas = el('canvas', { width: 104, height: 28 });
    st.sparks.push({ canvas, id });
    const sell10 = el('button.bv-btn', { 'data-test': `depot-sell10-${id}`, onclick: (e) => doSell(e.currentTarget, id, 10) });
    B.text(sell10, () => `Sell ${Math.min(10, have()) || 10}`);
    B.dis(sell10, () => have() <= 0);
    const sellAll = el('button.bv-btn.gold', { 'data-test': `depot-sellall-${id}`, onclick: (e) => doSell(e.currentTarget, id, have()) });
    B.text(sellAll, () => (have() > 0 ? `All · ${g(M.quote(id, have()))}` : 'Sell all'));
    B.dis(sellAll, () => have() <= 0);
    // auto-sell
    const A = () => state.ore.auto[id] || (state.ore.auto[id] = { on: false, at: Math.round(O.base * 1.2 * 10) / 10 });
    const step = Math.max(0.1, Math.round(O.base * 0.05 * 10) / 10);
    const tg = el('button.tg', { 'data-test': `depot-auto-${id}`, title: 'Sell automatically while the price stays at or above your number', onclick: () => {
      const a = A(); a.on = !a.on; sys.save();
      ctx.ui.toast(a.on ? `Auto-sell on: ${O.name} sells while the price is ≥ ${price1(a.at)}` : `Auto-sell off for ${O.name}`, a.on ? 'good' : 'info');
      if (a.on) sys.autoSell();
      dirty('depot');
    } });
    B.text(tg, () => (state.ore.auto[id]?.on ? 'On' : 'Off'));
    B.cls(tg, 'on', () => !!state.ore.auto[id]?.on);
    const at = el('span.at');
    B.text(at, () => price1(state.ore.auto[id]?.at ?? Math.round(O.base * 1.2 * 10) / 10));
    const nudge = (d) => { const a = A(); a.at = Math.max(step, Math.round((a.at + d) * 10) / 10); sys.save(); dirty('depot'); if (a.on) sys.autoSell(); };
    const row = el('div.bvb-row', { style: { '--oc': O.color } },
      el('div.nm', swatch(id), el('div', el('b', O.name), el('span.sub', `base ${O.base}g`))),
      B.text(el('div.num'), () => fmt.int(have())),
      el('div.pr', B.text(el('b'), () => price1(M.price(id))), ar),
      canvas,
      B.text(el('div.num.gold'), () => (have() ? g(M.quote(id, have())) : '—')),
      el('div.acts', sell10, sellAll),
      el('div.bvb-auto', tg,
        el('button.st', { 'data-test': `depot-auto-down-${id}`, title: 'Lower', onclick: () => nudge(-step) }, '−'), at,
        el('button.st', { 'data-test': `depot-auto-up-${id}`, title: 'Raise', onclick: () => nudge(step) }, '+')),
    );
    B.cls(row, 'empty', () => have() <= 0);
    return row;
  }

  function doSell(btn, id, n) {
    const r = sys.sellOre(id, n);
    if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
    pop(btn, `+${g(r.gold)}`);
    ctx.ui.toast(`Sold ${fmt.int(r.n)} ${ORES[id].name} · +${g(r.gold)} (${price1(r.gold / r.n)} each)`, 'gold');
    dirty('depot');
  }

  // ------------------------------------------------------------------------------------------ Mine Lift
  function openLift() {
    return openLive('lift', {
      title: 'Mine Lift', subtitle: 'Ore from your machines rides up here from the mine',
      sig: () => `${Object.keys(state.ore.lift).filter((k) => state.ore.lift[k] > 0).sort().join(',')}|${state.ore.liftLevel}|${routesSig()}`,
      render: renderLift,
    });
  }
  function carts() { try { return ctx.rails?.carts?.() || state.rails?.carts || []; } catch { return state.rails?.carts || []; } }
  function routesSig() { return carts().map((c) => `${c.uid}:${c.route?.from || ''}>${c.route?.to || ''}`).join(','); }
  const stationName = (id) => TOWN.buildings[id]?.name || TOWN.stations?.[id]?.name || id || '—';

  function renderLift(body, st) {
    const B = st.binds;
    const L = state.ore.lift;
    const root = el('div.bvb');
    const S = ORE_ECON.storage.lift;
    const lv = state.ore.liftLevel;
    const upCost = S.cost[lv];
    const up = upCost != null ? el('button.bv-btn', { 'data-test': 'lift-upgrade', onclick: (e) => {
      const r = sys.upgradeStorage('lift');
      if (r.ok) { ctx.ui.toast(`Mine Lift upgraded — holds ${fmt.int(r.cap)} ore`, 'good'); pop(e.currentTarget, `${fmt.int(r.cap)} ore`); }
      else ctx.ui.toast(r.reason, 'bad');
    } }, `Bigger lift: ${fmt.int(S.cap[lv + 1])} · ${upCost}g`) : el('div.s', 'The biggest lift there is');
    if (upCost != null) B.dis(up, () => state.gold < upCost);
    const cur = sys.currentOre();
    root.appendChild(el('div.bvb-strip',
      el('div.bvb-stat', el('div.k', 'Lift load'), B.text(el('div.v'), () => `${fmt.int(sys.liftTotal())} / ${fmt.int(sys.liftCap())}`),
        bar(B, () => sys.liftTotal() / sys.liftCap(), 'linear-gradient(90deg, #c27a3a, #ffb347)'), up),
      el('div.bvb-stat', el('div.k', 'Coming up'), B.text(el('div.v'), () => `${Math.round(sys.rate())} ore/min`),
        el('div.s', 'Now mining ', el('b', ORES[cur]?.name || cur), ' — machines dig ore from every hit, your own swings a little too')),
      el('div.bvb-stat', el('div.k', 'Worth at the Depot'), B.text(el('div.v.gold'), () => g(sys.stockValue(L))),
        B.text(el('div.s'), () => `by hand: ${g(sys.stockValue(L, ORE_ECON.handHaulKeep))}`)),
    ));
    const fullNote = el('div.bvb-event', el('b', 'The lift is full. '), 'New ore spills until there is room — haul it by hand, upgrade the lift, or run a cart to the Depot.');
    B.show(fullNote, () => sys.isLiftFull());
    root.appendChild(fullNote);

    // stock
    const ids = Object.keys(L).filter((k) => L[k] > 0).sort((a, b) => L[b] - L[a]);
    root.appendChild(el('div.bvb-h', 'In the lift', el('span', ids.length ? `${ids.length} kind${ids.length > 1 ? 's' : ''} of ore` : '')));
    if (!ids.length) root.appendChild(el('div.bvb-empty', 'Empty for now. Place machines on the pads around the big rock — every strike sends ore up here.'));
    else {
      const stack = el('div.bvb-stack');
      for (const id of ids) { const seg = el('i', { style: { '--oc': ORES[id].color } }); B.width(seg, () => `${((100 * (L[id] || 0)) / Math.max(1, sys.liftCap())).toFixed(1)}%`); stack.appendChild(seg); }
      root.appendChild(stack);
      root.appendChild(el('div.bvb-lrows', ...ids.map((id) => el('div.bvb-lrow', { style: { '--oc': ORES[id].color } }, swatch(id),
        el('div.n', el('b', ORES[id].name), B.text(el('span'), () => `${price1(M.price(id))} each at the Depot`)),
        B.text(el('span.q'), () => fmt.int(L[id] || 0))))));
    }
    // hand haul
    const keep = Math.round(ORE_ECON.handHaulKeep * 100);
    const haul = el('button.bv-btn.gold', { 'data-test': 'lift-haul', onclick: (e) => {
      const r = sys.handHaul();
      if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
      pop(e.currentTarget, `+${g(r.gold)}`);
      ctx.ui.toast(`Hauled ${fmt.int(r.n)} ore to market by hand · +${g(r.gold)}`, 'gold');
    } });
    B.text(haul, () => (sys.liftTotal() > 0 ? `Haul by hand · ${g(sys.stockValue(L, ORE_ECON.handHaulKeep))}` : 'Haul by hand'));
    B.dis(haul, () => sys.liftTotal() <= 0);
    root.appendChild(el('div.bvb-haul',
      el('div.tx', el('b', 'Haul by hand: '), `sell everything in the lift right now and keep `, el('b', `${keep}%`), ` of the price (it’s a long walk). `,
        el('br'), 'A ', el('b', 'cart route from the Mine Lift to the Ore Depot'), ' keeps ', el('b', '100%'), ' — and lets you store ore and sell when prices are high.'),
      haul));
    // routes
    const list = carts();
    root.appendChild(el('div.bvb-h', 'Cart routes', el('span', `${list.length} cart${list.length === 1 ? '' : 's'} · upkeep ${RAILS.upkeep}g per cart per day`)));
    if (!list.length) {
      root.appendChild(el('div.bvb-empty', 'No carts yet. Press B in Undertown to lay track from the Mine Lift platform to the Ore Depot platform, then buy a cart at the Rail Shed.'));
    } else {
      root.appendChild(el('div.bvb-routes', ...list.map((c, i) => {
        const r = c.route;
        const fromLift = r?.from === 'lift';
        return el('div.bvb-route', el(`span.dot${r ? '' : '.off'}`),
          el('b', `Cart ${i + 1}`),
          el('span', r ? `${stationName(r.from)} → ${stationName(r.to)}` : 'parked — no route'),
          el('span', { style: { marginLeft: 'auto', color: 'var(--bv-muted)' } }, fromLift ? 'hauling from this lift' : r ? 'other route' : 'set a route at the Rail Shed'));
      })));
    }
    body.appendChild(root);
  }

  // ------------------------------------------------------------------------------------------ Company Office
  function openOffice(tab) {
    if (tab) officeTab = tab === 'reputation' ? 'rep' : tab;
    return openLive('office', {
      title: 'Company Office', subtitle: 'Contracts from the townsfolk, your books and your good name',
      sig: () => `${officeTab}|${state.business.offers.map((o) => o.id).join(',')}|${state.business.contracts.map((c) => `${c.id}${c.ready ? '!' : ''}`).join(',')}|${state.day.n}|${repLevelOf(state.business.rep)}`,
      render: renderOffice,
    });
  }

  function renderOffice(body, st, p) {
    const B = st.binds;
    const root = el('div.bvb');
    const tab = (id, label, badge) => el(`button.bvb-tab${officeTab === id ? '.on' : ''}`, { 'data-test': `office-tab-${id}`, onclick: () => { officeTab = id; p.rerender(); } }, label, badge ? el('span.bd', String(badge)) : null);
    const ready = sys.contracts.readyCount();
    const lvl = repLevelOf(state.business.rep);
    const nextNeed = REPUTATION.levels[lvl];
    const prevNeed = REPUTATION.levels[lvl - 1] || 0;
    root.appendChild(el('div.bvb-tabs',
      tab('contracts', 'Contracts', ready || null), tab('ledger', 'Ledger'), tab('rep', 'Reputation'),
      el('span.sp'),
      el('div.bvb-repmini', el('span', el('b', REPUTATION.titles[lvl - 1]), ` · level ${lvl}`),
        nextNeed != null ? bar(B, () => (state.business.rep - prevNeed) / (nextNeed - prevNeed), 'var(--bv-gold)') : null,
        B.text(el('span.tnum'), () => (nextNeed != null ? `${state.business.rep} / ${nextNeed}` : `${state.business.rep} rep`)))));
    if (officeTab === 'ledger') renderLedger(root, st);
    else if (officeTab === 'rep') renderRep(root, st);
    else renderContracts(root, st, p);
    body.appendChild(root);
  }

  // --- contracts
  function dueText(c) {
    const left = c.dueDay - state.day.n;
    if (left <= 0) return ['Due tonight', true];
    return [`Due end of Day ${c.dueDay} · ${left} day${left > 1 ? 's' : ''} left`, left <= 0];
  }
  function rewardEl(c) {
    return el('div.bvb-rew', el('span.g', `${fmt.int(c.reward.gold)}g`),
      el('span.o', el('b', `+${c.reward.rep}`), ' rep', c.reward.tickets ? el('span', ' · ', el('b', `+${c.reward.tickets}`), ` Crew Ticket${c.reward.tickets > 1 ? 's' : ''}`) : null));
  }
  function clientHead(c, size, quote) {
    const cl = CLIENTS[c.client] || { name: c.client, blurb: '' };
    return el('div.top', portraitEl(ctx, c.client, size),
      el('div.who', el('div.nm', cl.name),
        el('div.chips', el('span.bvb-chp', KIND_NAMES[c.kind] || c.kind), el(`span.bvb-chp.${c.diff}`, DIFF_NAMES[c.diff] || c.diff)),
        quote ? el('div.q', `“${c.text}”`) : el('div.q', cl.blurb)));
  }

  function renderContracts(root, st, p) {
    const B = st.binds;
    const C = state.business.contracts, O = state.business.offers;
    root.appendChild(el('div.bvb-h', `Your contracts · ${C.length}/${CONTRACTS.maxActive}`, el('span', 'Rewards are paid here, at the Office')));
    if (!C.length) root.appendChild(el('div.bvb-empty', 'No contracts running. Pick one from the board below — they pay more than the market, plus reputation and Crew Tickets.'));
    else root.appendChild(el('div.bvb-cards', ...C.map((c) => activeCard(c, B, p))));
    root.appendChild(el('div.bvb-h', 'Offers on the board', el('span', 'A fresh board every morning')));
    if (!O.length) root.appendChild(el('div.bvb-empty', 'You have taken every offer for today. New ones go up tomorrow morning.'));
    else root.appendChild(el('div.bvb-cards', ...O.map((o) => {
      const full = C.length >= CONTRACTS.maxActive;
      return el('div.bvb-ct', clientHead(o, 60, true),
        el('div.task', contractTitle(o)),
        el('div.meta', el('span', `${o.days} days to finish once accepted`), o.kind === 'ore' ? el('span', `you have ${fmt.int(sys.oreStock(o.ore))}`) : null),
        rewardEl(o),
        el('button.bv-btn.good', { 'data-test': `contract-accept-${o.id}`, disabled: full, onclick: () => {
          const r = sys.contracts.accept(o.id);
          if (r.ok) ctx.ui.toast(`Contract accepted — ${contractTitle(o)}`, 'good');
          else ctx.ui.toast(r.reason, 'bad');
          p.rerender();
        } }, full ? `Busy (${CONTRACTS.maxActive} running)` : 'Accept'));
    })));
    root.appendChild(el('div.bvb-note', 'Unfinished contracts simply lapse at the end of their due day: the client finds someone else and you lose ',
      el('b', `${Math.abs(CONTRACTS.failRep)} rep`), '. Ore you already delivered is still paid for.'));
  }

  function activeCard(c, B, p) {
    const s = () => sys.contracts.status(c);
    const [due, soon] = dueText(c);
    let action;
    if (c.kind === 'ore') {
      action = el('button.bv-btn.gold', { 'data-test': `contract-deliver-${c.id}`, onclick: (e) => {
        const btn = e.currentTarget;
        const r = sys.contracts.deliver(c.id);
        if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
        if (r.partial) { ctx.ui.toast(`Delivered ${r.delivered} ${ORES[c.ore].name} — ${c.n - c.progress} to go`, 'good'); pop(btn, `${r.delivered} delivered`); dirty('office'); }
        else p.rerender();
      } });
      B.text(action, () => { const x = s(); const left = c.n - (c.progress || 0); return x.stock > 0 ? `Deliver ${Math.min(left, x.stock)} ${ORES[c.ore].name}` : `No ${ORES[c.ore].name} in stock yet`; });
      B.dis(action, () => !s().canDeliver);
    } else if (c.kind === 'gems') {
      action = el('button.bv-btn.gold', { 'data-test': `contract-deliver-${c.id}`, onclick: () => {
        const r = sys.contracts.deliver(c.id);
        if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
        p.rerender();
      } });
      B.text(action, () => (s().canDeliver ? 'Hand over the gems' : 'Polish them at the Polishing Works'));
      B.dis(action, () => !s().canDeliver);
    } else {
      action = el('button.bv-btn.gold', { 'data-test': `contract-deliver-${c.id}`, disabled: !c.ready, onclick: () => {
        const r = sys.contracts.deliver(c.id);
        if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
        p.rerender();
      } }, c.ready ? `Collect ${fmt.int(c.reward.gold)}g` : { deep: 'Head to The Deep', layers: 'Keep mining', haul: 'Keep the carts rolling' }[c.kind] || 'In progress');
    }
    const progLabel = el('span.tnum');
    B.text(progLabel, () => { const x = s(); return `${fmt.int(x.have)} / ${fmt.int(x.need)}`; });
    const card = el(`div.bvb-ct${c.ready ? '.ready' : ''}`, clientHead(c, 52, false),
      el('div.task', contractTitle(c)),
      el('div.prog', bar(B, () => s().frac), progLabel),
      el('div.meta', el(`span.due${soon ? '.soon' : ''}`, c.ready ? 'Done — never expires' : due), c.kind === 'ore' ? B.text(el('span'), () => `in stock: ${fmt.int(s().stock || 0)}`) : null),
      rewardEl(c), action);
    return card;
  }

  // --- ledger
  function renderLedger(root, st) {
    const B = st.binds;
    const T = state.business.today;
    const last = state.business.ledger[state.business.ledger.length - 1];
    const tot = state.business.totals;
    const nw = () => sys.netWorth();
    root.appendChild(el('div.bvb-ledger-top',
      el('div.bvb-stat', el('div.k', `Today so far · Day ${state.day.n}`), B.text(el('div.v'), () => { const p = sum(T.income) - sum(T.expense); return `${p >= 0 ? '+' : '−'}${g(Math.abs(p))}`; }),
        B.text(el('div.s'), () => `in ${g(sum(T.income))} · out ${g(sum(T.expense))} · ${sys.clock()}`)),
      el('div.bvb-stat', el('div.k', 'Yesterday'), el(`div.v${last && last.profit < 0 ? '.bad' : '.good'}`, last ? `${last.profit >= 0 ? '+' : '−'}${g(Math.abs(last.profit))}` : '—'),
        el('div.s', last ? `Day ${last.day}: in ${g(sum(last.income))} · out ${g(sum(last.expense))}` : 'The first page of the books')),
      el('div.bvb-stat', el('div.k', `Last ${LEDGER_DAYS} days`), B.text(el('div.v.gold'), () => { const d = state.business.ledger.slice(-LEDGER_DAYS); const p = d.reduce((a, x) => a + (x.profit || 0), 0); return `${p >= 0 ? '+' : '−'}${g(Math.abs(p))}`; }),
        B.text(el('div.s'), () => { const d = state.business.ledger.slice(-LEDGER_DAYS); return d.length ? `avg ${g(d.reduce((a, x) => a + (x.profit || 0), 0) / d.length)} profit a day` : 'no full days yet'; })),
      el('div.bvb-stat', el('div.k', 'Net worth'), B.text(el('div.v.gold'), () => g(nw().total)),
        B.text(el('div.s'), () => { const n = nw(); return `gold ${g(n.gold)} · ore ${g(n.warehouse + n.lift)} · gems ${g(n.gems)}`; })),
    ));
    const canvas = el('canvas');
    st.chart = canvas;
    const legend = el('div.bvb-legend',
      ...INCOME_GROUPS.map((x) => el('span', el('i', { style: { '--c': x.color } }), x.label)),
      ...EXPENSE_GROUPS.map((x) => el('span', el('i', { style: { '--c': x.color } }), `${x.label} (cost)`)),
      el('span', el('i.line', { style: { '--c': '#6ee39a' } }), 'Profit'));
    root.appendChild(el('div.bvb-chart', canvas, legend));
    // tables
    const last14 = state.business.ledger.slice(-LEDGER_DAYS);
    const table = (kind) => {
      const keys = new Set([...Object.keys(T[kind]), ...Object.keys(tot[kind]), ...last14.flatMap((d) => Object.keys(d[kind] || {}))]);
      const rows = [...keys].map((s) => ({ s, today: T[kind][s] || 0, d14: last14.reduce((a, d) => a + (d[kind]?.[s] || 0), 0) + (T[kind][s] || 0), life: tot[kind][s] || 0 }))
        .filter((r) => r.life >= 1 || r.today >= 1).sort((a, b) => b.life - a.life);
      const sumOf = (k) => rows.reduce((a, r) => a + r[k], 0);
      return el(`div.bvb-tbl.${kind === 'income' ? 'in' : 'out'}`, el('table',
        el('tr', el('th', kind === 'income' ? 'Income' : 'Expenses'), el('th', 'Today'), el('th', `${LEDGER_DAYS} days`), el('th', 'Lifetime')),
        ...(rows.length ? rows.map((r) => el('tr', el('td', el('i', { style: { '--c': sourceInfo(r.s).color } }), sourceInfo(r.s).label), el('td', r.today ? g(r.today) : '—'), el('td', g(r.d14)), el('td', el('b', g(r.life)))))
          : [el('tr', el('td', { colSpan: 4, style: { color: 'var(--bv-muted)', textAlign: 'left' } }, kind === 'income' ? 'No income yet' : 'No costs yet'))]),
        el('tr.tot', el('td', 'Total'), el('td', g(sumOf('today'))), el('td', g(sumOf('d14'))), el('td', g(sumOf('life'))))));
    };
    root.appendChild(el('div.bvb-tables', table('income'), table('expense')));
    const S = state.business.stats;
    root.appendChild(el('div.bvb-note', 'Lifetime: ', el('b', `${fmt.int(S.oreSold || 0)} ore`), ` sold for ${g(S.oreGold || 0)} · `,
      el('b', `${S.contractsDone || 0}`), ' contracts done', S.contractsFailed ? ` · ${S.contractsFailed} lapsed` : '', ` · ${state.business.ledger.length} days on the books.`));
  }

  // --- reputation
  function renderRep(root, st) {
    const B = st.binds;
    const rep = state.business.rep;
    const lvl = repLevelOf(rep);
    const nextNeed = REPUTATION.levels[lvl];
    const prevNeed = REPUTATION.levels[lvl - 1] || 0;
    root.appendChild(el('div.bvb-rep',
      el('div.bvb-badge', el('b', String(lvl)), el('span', 'LEVEL')),
      el('div.tx', el('div.tt', REPUTATION.titles[lvl - 1]),
        nextNeed != null ? bar(B, () => (state.business.rep - prevNeed) / (nextNeed - prevNeed)) : null,
        el('div.bvb-note', nextNeed != null
          ? el('span', el('b', `${rep} / ${nextNeed} rep`), ` — ${nextNeed - rep} more to become `, el('b', REPUTATION.titles[lvl]), `: ${unlockText(lvl + 1)}`)
          : el('span', el('b', `${rep} rep`), ' — the top of the ladder. Undertown sings your name.')))));
    root.appendChild(el('div.bvb-h', 'The ladder', el('span', `+${REPUTATION.ticketsPerLevel} Crew Tickets every time you climb a level`)));
    root.appendChild(el('div.bvb-levels',
      el('div.bvb-lv.head', el('span', 'Lv'), el('span', 'Title'), el('span', 'Rep'), el('span', 'Carts'), el('span', 'Contracts')),
      ...REPUTATION.levels.map((need, i) => {
        const L = i + 1;
        return el(`div.bvb-lv${L < lvl ? '.done' : L === lvl ? '.cur' : L === lvl + 1 ? '.next' : ''}`,
          el('span.n', L <= lvl ? (L < lvl ? '✓' : String(L)) : String(L)), el('b', REPUTATION.titles[i]), el('span.tnum', fmt.int(need)),
          el('span', `${RAILS.maxCarts(L)} cart${RAILS.maxCarts(L) > 1 ? 's' : ''}`), el('span.u', contractTierText(L)));
      })));
    root.appendChild(el('div.bvb-h', 'How to earn reputation'));
    root.appendChild(el('div.bvb-earn',
      el('div', 'Finish contracts: ', el('b', `+${CONTRACTS.rep.easy} / +${CONTRACTS.rep.normal} / +${CONTRACTS.rep.hard}`), ' for easy, standard and big jobs.'),
      el('div', 'Trade honestly: ', el('b', '+1'), ` for every ${Math.round(1 / (REPUTATION.perOreGold ?? 1 / 250))}g of ore you sell.`),
      el('div', 'A lapsed contract costs ', el('b', `${Math.abs(CONTRACTS.failRep)}`), ' — never more. Take what you can finish.')));
  }
  function contractTierText(L) {
    const bonus = Math.round((CONTRACTS.levelBonus ?? 0.05) * (L - 1) * 100);
    const hard = L >= (CONTRACTS.hardFromLevel ?? 3);
    return `${hard ? 'big jobs on the board' : 'easy + standard jobs'}${bonus ? ` · +${bonus}% rewards` : ''}`;
  }
  function unlockText(L) {
    const parts = [];
    if (RAILS.maxCarts(L) > RAILS.maxCarts(L - 1)) parts.push(`room for ${RAILS.maxCarts(L)} carts`);
    if (L === (CONTRACTS.hardFromLevel ?? 3)) parts.push('big jobs on the contract board');
    parts.push(`+${Math.round((CONTRACTS.levelBonus ?? 0.05) * 100)}% contract rewards`);
    parts.push(`+${REPUTATION.ticketsPerLevel} Crew Tickets`);
    return parts.join(', ');
  }

  return { openDepot, openLift, openOffice, update, dirty, marketTicked };
}
