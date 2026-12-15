// BEDROCK VAULT — HUD: crosshair, hit marker, interact prompt, resources, rock HP, equipped cards,
// machine status, key hints. OWNER: agent 1.
//
// Layout (keeps clear of lead-owned UI): resources top-left · rock HP top-center (above the 22% banner line) ·
// objective tracker top-right (lead, 290px) · equipped cards + machines bottom-left · toasts bottom-center
// (lead, ~150px up) · key hints bottom-right. Crosshair + prompt hide while a panel is open.
// All DOM writes are change-driven; the per-frame path allocates nothing.

import { el, injectStyle, fmt } from './dom.js';
import { layerDef, CARDS, RARITIES, VEINS_PER_LAYER, LAYERS, PLAYER, MAX_CARD_LEVEL, machineStats, roman } from '../core/data.js';

const CSS = `
#bv-hud { position: absolute; inset: 0; pointer-events: none; transition: opacity 0.35s; }
#bv-hud.prestart { opacity: 0; }
/* The Deep has its own HUD at the top: hide the mine's objective + card dock, move tips down out of its way */
body[data-zone="arena"] #bv-objective, body:not([data-zone="mine"]) #bv-dock > :not(#bv-status) { display: none; }
body[data-zone="arena"] #bv-tip:not(.low) { top: auto; bottom: 110px; }
#bv-hud .tnum { font-variant-numeric: tabular-nums; }

/* ---------------------------------------------------------------- crosshair */
#bv-xh { position: absolute; left: 50%; top: 50%; width: 0; height: 0; --g: 7px; --c: rgba(255,255,255,0.78); transition: opacity 0.2s; }
#bv-xh i { position: absolute; background: var(--c); box-shadow: 0 0 2px rgba(0,0,0,0.9); border-radius: 1px; transition: background 0.12s; }
#bv-xh .d { width: 4px; height: 4px; left: -2px; top: -2px; border-radius: 50%; }
#bv-xh .t, #bv-xh .b { width: 2px; height: 7px; left: -1px; }
#bv-xh .l, #bv-xh .r { width: 7px; height: 2px; top: -1px; }
#bv-xh .t { top: calc(-1 * var(--g) - 7px); } #bv-xh .b { top: var(--g); }
#bv-xh .l { left: calc(-1 * var(--g) - 7px); } #bv-xh .r { left: var(--g); }
#bv-xh .ring { position: absolute; width: 30px; height: 30px; left: -15px; top: -15px; border-radius: 50%; border: 2px solid var(--bv-gold);
  box-shadow: 0 0 10px rgba(255,210,94,0.7), inset 0 0 8px rgba(255,210,94,0.45); opacity: 0; transform: scale(0.6); transition: opacity 0.15s, transform 0.15s; }
#bv-xh.far { --c: rgba(255,255,255,0.5); }
#bv-xh.reach { --c: #ffe2b8; }
#bv-xh.reach .d { background: var(--bv-amber); box-shadow: 0 0 6px var(--bv-amber); }
#bv-xh.weak { --c: var(--bv-gold); }
#bv-xh.weak .d { background: #fff3c4; box-shadow: 0 0 8px var(--bv-gold); }
#bv-xh.weak .ring { opacity: 1; transform: scale(1); animation: bv-xh-pulse 0.7s ease-in-out infinite; }
#bv-xh.focus .d { background: transparent; border: 2px solid rgba(255,255,255,0.85); width: 10px; height: 10px; left: -7px; top: -7px; box-shadow: 0 0 3px #000; }
#bv-xh.focus .t, #bv-xh.focus .b, #bv-xh.focus .l, #bv-xh.focus .r { opacity: 0; }
@keyframes bv-xh-pulse { 50% { transform: scale(1.22); box-shadow: 0 0 18px rgba(255,210,94,0.95), inset 0 0 10px rgba(255,210,94,0.6); } }
#bv-hm { position: absolute; left: 50%; top: 50%; width: 0; height: 0; opacity: 0; --hc: #fff; }
#bv-hm i { position: absolute; width: 3px; height: 10px; left: -1.5px; top: -5px; background: var(--hc); box-shadow: 0 0 3px rgba(0,0,0,0.8), 0 0 6px var(--hc); border-radius: 1px; }
#bv-hm i:nth-child(1) { transform: rotate(45deg) translateY(-13px); } #bv-hm i:nth-child(2) { transform: rotate(135deg) translateY(-13px); }
#bv-hm i:nth-child(3) { transform: rotate(225deg) translateY(-13px); } #bv-hm i:nth-child(4) { transform: rotate(315deg) translateY(-13px); }

/* ---------------------------------------------------------------- interact prompt */
#bv-prompt { position: absolute; left: 50%; top: calc(50% + 46px); transform: translate(-50%, 6px); display: flex; align-items: center; gap: 10px;
  padding: 6px 14px 6px 6px; background: rgba(12,10,9,0.72); border: 1px solid var(--bv-line); border-radius: 3px; white-space: nowrap;
  font-size: 16px; letter-spacing: 0.03em; opacity: 0; transition: opacity 0.14s, transform 0.14s; box-shadow: 0 6px 24px rgba(0,0,0,0.45); }
#bv-prompt.on { opacity: 1; transform: translate(-50%, 0); }
#bv-prompt .cap { display: inline-flex; align-items: center; justify-content: center; min-width: 26px; height: 26px; padding: 0 6px; box-sizing: border-box;
  border: 1px solid var(--bv-amber); border-bottom-width: 3px; border-radius: 4px; color: var(--bv-amber); font-weight: 700; font-size: 14px;
  background: linear-gradient(180deg, rgba(255,179,71,0.22), rgba(255,179,71,0.06)); }
#bv-prompt.press .cap { transform: translateY(2px); border-bottom-width: 1px; }

/* ---------------------------------------------------------------- resources */
#bv-res { position: absolute; top: 14px; left: 16px; display: flex; flex-direction: column; gap: 6px; }
.bv-rrow { position: relative; display: flex; align-items: center; gap: 9px; padding: 5px 16px 5px 6px;
  background: linear-gradient(90deg, rgba(12,10,9,0.78), rgba(12,10,9,0.35) 80%, transparent); border-left: 2px solid var(--rc); }
.bv-rrow svg { width: 26px; height: 26px; flex: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.8)); }
.bv-rrow .v { font-size: 22px; font-weight: 700; line-height: 1; color: var(--bv-text); text-shadow: 0 2px 4px rgba(0,0,0,0.8); min-width: 2ch; }
.bv-rrow .k { font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--bv-muted); align-self: flex-end; margin-bottom: 2px; }
.bv-rrow.gold { --rc: var(--bv-gold); } .bv-rrow.shard { --rc: var(--bv-shard); }
.bv-rrow .pop { position: absolute; left: 100%; top: 50%; margin-left: 4px; font-weight: 800; font-size: 17px; white-space: nowrap; color: var(--rc);
  text-shadow: 0 0 8px var(--rc), 0 2px 3px rgba(0,0,0,0.9); }
.bv-rrow .pop.neg { color: var(--bv-bad); text-shadow: 0 2px 3px rgba(0,0,0,0.9); }

/* ---------------------------------------------------------------- rock HP */
#bv-rock { position: absolute; top: 14px; left: 50%; width: clamp(280px, calc(100vw - 680px), 480px); transform: translateX(-50%); --lc: #ff9a3c; }
#bv-rock .in { position: relative; }
#bv-rock .top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 5px; text-shadow: 0 2px 4px rgba(0,0,0,0.9); }
#bv-rock .nm { font-size: 17px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-text);
  text-shadow: 0 0 14px color-mix(in srgb, var(--lc) 70%, transparent), 0 2px 4px rgba(0,0,0,0.9); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#bv-rock .tier { font-size: 11px; letter-spacing: 0.2em; color: var(--lc); text-transform: uppercase; white-space: nowrap; }
#bv-rock .bar { position: relative; height: 14px; background: rgba(8,7,6,0.82); border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 3px 14px rgba(0,0,0,0.5), inset 0 1px 3px rgba(0,0,0,0.8); overflow: hidden; }
#bv-rock .ghost, #bv-rock .fill { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transform-origin: 0 50%; }
#bv-rock .ghost { background: #fff3dc; opacity: 0.85; }
#bv-rock .fill { background: linear-gradient(180deg, color-mix(in srgb, var(--lc) 78%, #fff) 0%, var(--lc) 40%, color-mix(in srgb, var(--lc) 60%, #000) 100%);
  box-shadow: 0 0 12px var(--lc); }
#bv-rock .fill::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(115deg, rgba(255,255,255,0.09) 0 6px, transparent 6px 14px); }
#bv-rock .tick { position: absolute; top: -1px; bottom: -1px; width: 2px; margin-left: -1px; background: rgba(8,7,6,0.95); box-shadow: 0 0 0 1px rgba(255,255,255,0.12); z-index: 2; }
#bv-rock .flash { position: absolute; inset: 0; background: #fff; opacity: 0; z-index: 3; }
#bv-rock .bot { display: flex; justify-content: space-between; margin-top: 4px; font-size: 12px; color: var(--bv-muted); text-shadow: 0 1px 3px rgba(0,0,0,0.9); }
#bv-rock .hp b { color: var(--bv-text); font-weight: 700; }
#bv-rock .veins { display: flex; gap: 4px; align-items: center; letter-spacing: 0.16em; text-transform: uppercase; font-size: 10px; }
#bv-rock .vp { width: 8px; height: 8px; transform: rotate(45deg); border: 1px solid var(--lc); background: transparent; }
#bv-rock .vp.done { background: var(--lc); box-shadow: 0 0 6px var(--lc); }
#bv-rock .broken { display: none; margin-top: 2px; padding: 8px 0 4px; text-align: center; font-size: 15px; font-weight: 800; letter-spacing: 0.2em; text-transform: uppercase;
  color: var(--bv-gold); text-shadow: 0 0 14px rgba(255,210,94,0.7), 0 2px 4px #000; animation: bv-rk-pulse 1.1s ease-in-out infinite; }
#bv-rock .broken .s { display: block; font-size: 11px; letter-spacing: 0.25em; color: var(--bv-text); opacity: 0.85; margin-top: 3px; font-weight: 600; }
#bv-rock.isbroken .bar, #bv-rock.isbroken .bot { display: none; }
#bv-rock.isbroken .broken { display: block; }
#bv-rock.low .fill { animation: bv-rk-low 0.55s ease-in-out infinite; }
@keyframes bv-rk-pulse { 50% { opacity: 0.65; } }
@keyframes bv-rk-low { 50% { filter: brightness(1.45); } }

/* ---------------------------------------------------------------- bottom-left dock: machines + cards */
#bv-dock { position: absolute; left: 16px; bottom: 16px; display: flex; flex-direction: column; gap: 7px; align-items: flex-start; }
#bv-status { display: flex; flex-direction: column; gap: 5px; align-items: flex-start; }
#bv-status:empty { display: none; }
#bv-status > * { position: static !important; }
#bv-mach { display: none; align-items: center; gap: 8px; padding: 5px 12px 5px 8px; font-size: 13px; background: rgba(12,10,9,0.72); border-left: 2px solid #7fd4ff; text-shadow: 0 1px 3px #000; }
#bv-mach.on { display: flex; }
#bv-mach b.inc { color: #ffd27a; }
#bv-mach svg { width: 18px; height: 18px; flex: none; }
#bv-mach svg.spin { animation: bv-spin 3s linear infinite; }
#bv-mach b { color: #bfe9ff; font-weight: 700; }
#bv-mach .m { color: var(--bv-muted); }
#bv-mach .stock { color: var(--bv-amber); }
@keyframes bv-spin { to { transform: rotate(360deg); } }
#bv-eqh { font-size: 10px; letter-spacing: 0.24em; text-transform: uppercase; color: var(--bv-muted); display: flex; gap: 8px; align-items: center; text-shadow: 0 1px 3px #000; }
#bv-eq { display: flex; gap: 8px; }
.bv-mc { position: relative; width: 176px; height: 52px; box-sizing: border-box; display: flex; align-items: center; gap: 9px; padding: 6px 10px 6px 7px;
  background: linear-gradient(100deg, color-mix(in srgb, var(--rc) 26%, rgba(12,10,9,0.9)) 0%, rgba(12,10,9,0.84) 62%);
  border: 1px solid color-mix(in srgb, var(--rc) 55%, transparent); border-left: 3px solid var(--rc); box-shadow: 0 4px 16px rgba(0,0,0,0.45); }
.bv-mc .g { width: 32px; height: 32px; flex: none; display: flex; align-items: center; justify-content: center; font-size: 18px; color: var(--rc);
  border-radius: 50%; border: 1px solid color-mix(in srgb, var(--rc) 70%, transparent); background: radial-gradient(circle at 40% 35%, color-mix(in srgb, var(--rc) 35%, transparent), rgba(0,0,0,0.5));
  text-shadow: 0 0 8px var(--rc); }
.bv-mc .tx { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.bv-mc .n { font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 116px; }
.bv-mc .pips { display: flex; gap: 4px; align-items: center; font-size: 10px; letter-spacing: 0.12em; color: var(--rc); text-transform: uppercase; }
.bv-mc .pip { width: 7px; height: 7px; transform: rotate(45deg); border: 1px solid var(--rc); }
.bv-mc .pip.on { background: var(--rc); box-shadow: 0 0 5px var(--rc); }
.bv-mc .rl { margin-left: 4px; opacity: 0.85; }
.bv-mc.empty.waiting { border-color: var(--bv-amber) !important; color: var(--bv-text); animation: bv-mc-wait 1.4s ease-in-out infinite; }
@keyframes bv-mc-wait { 50% { box-shadow: 0 0 14px rgba(255,179,71,0.55); background: rgba(255,179,71,0.12); } }
.bv-mc.empty { --rc: rgba(255,255,255,0.35); background: rgba(12,10,9,0.5); border: 1px dashed rgba(255,255,255,0.22); border-left: 1px dashed rgba(255,255,255,0.22);
  justify-content: center; color: var(--bv-muted); font-size: 12px; letter-spacing: 0.06em; box-shadow: none; }
.bv-mc.pill { width: auto; height: 30px; padding: 4px 12px; }
.bv-mc.new { animation: bv-mc-in 0.5s cubic-bezier(.2,.9,.3,1.3); }
@keyframes bv-mc-in { from { transform: translateY(10px) scale(0.92); opacity: 0; filter: brightness(2); } }
#bv-echo { display: none; align-items: center; gap: 5px; font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: #8fefff; text-shadow: 0 1px 3px #000; }
#bv-echo.on { display: flex; }
#bv-echo .ep { width: 9px; height: 9px; border-radius: 50%; border: 1px solid #5fe8ff; transition: background 0.12s, box-shadow 0.12s; }
#bv-echo .ep.on { background: #5fe8ff; box-shadow: 0 0 6px #5fe8ff; }
#bv-echo.ready .ep { background: #c8fbff; box-shadow: 0 0 10px #5fe8ff; animation: bv-rk-pulse 0.5s ease-in-out infinite; }

/* ---------------------------------------------------------------- key hints */
#bv-keys { position: absolute; right: 14px; bottom: 12px; display: flex; gap: 12px; align-items: center; font-size: 11px; color: var(--bv-muted);
  padding: 5px 10px; background: rgba(10,8,7,0.62); border-radius: 3px; text-shadow: 0 1px 2px #000; transition: opacity 1.2s; }
#bv-keys.quiet { opacity: 0; }
#bv-keys #bv-auto.on { color: #ffd27a; } #bv-keys #bv-auto.on .kc { border-color: #ffb347; background: rgba(255,179,71,0.18); color: #ffd27a; }
#bv-keys div { display: flex; align-items: center; gap: 5px; white-space: nowrap; }
#bv-keys .kc { display: inline-flex; justify-content: center; min-width: 16px; padding: 0 5px; border: 1px solid rgba(255,255,255,0.32); border-bottom-width: 2px; border-radius: 3px;
  color: var(--bv-text); background: rgba(255,255,255,0.06); font-size: 10px; font-weight: 700; line-height: 15px; }

#bv-hud.panel #bv-xh, #bv-hud.panel #bv-hm, #bv-hud.panel #bv-prompt { opacity: 0 !important; }
#bv-hud.panel #bv-keys, #bv-hud.panel #bv-rock { opacity: 0.35; }
`;

const COIN_SVG = `<svg viewBox="0 0 32 32"><defs><radialGradient id="bvcg" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff4c2"/><stop offset="0.45" stop-color="#ffd25e"/><stop offset="1" stop-color="#b67a12"/></radialGradient></defs>
<circle cx="16" cy="16" r="13" fill="url(#bvcg)" stroke="#7a4d08" stroke-width="1.5"/><circle cx="16" cy="16" r="9.2" fill="none" stroke="#a86d10" stroke-width="1.2" opacity="0.8"/>
<path d="M16 9.5 L18 14 L22.6 14.4 L19 17.4 L20.2 22 L16 19.5 L11.8 22 L13 17.4 L9.4 14.4 L14 14 Z" fill="#fff1b0" stroke="#a86d10" stroke-width="0.8"/></svg>`;
const SHARD_SVG = `<svg viewBox="0 0 32 32"><defs><linearGradient id="bvsg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6fbff"/><stop offset="0.5" stop-color="#7fd4ff"/><stop offset="1" stop-color="#2a6fb0"/></linearGradient></defs>
<path d="M16 2.5 L25 11 L21 29 L11 29 L7 11 Z" fill="url(#bvsg)" stroke="#1d4f80" stroke-width="1.3" stroke-linejoin="round"/>
<path d="M16 2.5 L13 11 L16 29 M16 2.5 L19 11 L16 29 M7 11 L25 11" fill="none" stroke="#dff7ff" stroke-width="0.9" opacity="0.75"/></svg>`;
const GEAR_SVG = `<svg viewBox="0 0 24 24" class="spin"><path fill="#7fd4ff" d="M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7Zm8.6 4.9l1.9 1.5l-2 3.4l-2.3-.9a7.7 7.7 0 0 1-1.8 1l-.4 2.4h-3.9l-.4-2.4a7.7 7.7 0 0 1-1.8-1l-2.3.9l-2-3.4l1.9-1.5a7.6 7.6 0 0 1 0-2.1L1.5 9.1l2-3.4l2.3.9a7.7 7.7 0 0 1 1.8-1L8 3.2h3.9l.4 2.4a7.7 7.7 0 0 1 1.8 1l2.3-.9l2 3.4l-1.9 1.5a7.6 7.6 0 0 1 .1 2.1Z"/></svg>`;

function svg(html) { const d = document.createElement('span'); d.innerHTML = html; return d.firstChild; }

export function create(ctx) {
  // the rock bar / machine status belong to the mine; rooms show their own HUD
  ctx.events.on('zone:enter', ({ id }) => {
    const r = document.getElementById('bv-rock'); if (r) r.style.display = id === 'mine' ? '' : 'none';
    document.body.dataset.zone = id;
  });
  document.body.dataset.zone = 'mine';
  /** Cards you own that could go into an empty slot (distinct kinds not already equipped). */
  function waitingCards() {
    const st = ctx.state;
    if (!st.equipped.includes(null)) return 0;
    const eqIds = new Set(st.equipped.filter((u) => u != null).map((u) => st.cards.find((c) => c.uid === u)?.id));
    return new Set(st.cards.filter((c) => !eqIds.has(c.id)).map((c) => c.id)).size;
  }
  injectStyle('hud', CSS);
  const { state, events } = ctx;
  const L = ctx.ui.layer('hud', 2);
  const hud = el('div', { id: 'bv-hud', className: 'prestart' });
  L.appendChild(hud);

  // ------------------------------------------------------------------ crosshair + hit marker + prompt
  const xh = el('div', { id: 'bv-xh' }, el('div.ring'), el('i.d'), el('i.t'), el('i.b'), el('i.l'), el('i.r'));
  const hm = el('div', { id: 'bv-hm' }, el('i'), el('i'), el('i'), el('i'));
  const promptText = el('span.txt');
  const prompt = el('div', { id: 'bv-prompt' }, el('span.cap', 'E'), promptText);

  // ------------------------------------------------------------------ resources
  function resRow(kind, icon, label) {
    const v = el('span.v.tnum', '0');
    const row = el(`div.bv-rrow.${kind}`, svg(icon), v, el('span.k', label));
    return { row, v, icon: row.firstChild, shown: 0, target: 0, last: -1, pend: 0, pendT: 0 };
  }
  const gold = resRow('gold', COIN_SVG, 'Gold');
  const shard = resRow('shard', SHARD_SVG, 'Ore shards');
  const res = el('div', { id: 'bv-res' }, gold.row, shard.row);

  // ------------------------------------------------------------------ rock bar
  const rk = {
    name: el('div.nm'), tier: el('div.tier'), ghost: el('div.ghost'), fill: el('div.fill'), flash: el('div.flash'),
    hp: el('div.hp.tnum'), veins: el('div.veins'), broken: el('div.broken', 'Broken — open the chest'),
  };
  const ticks = [];
  for (let i = 1; i < VEINS_PER_LAYER; i++) { const t = el('div.tick'); t.style.left = `${(i / VEINS_PER_LAYER) * 100}%`; ticks.push(t); }
  const veinPips = [];
  rk.veins.appendChild(el('span', 'Veins'));
  for (let i = 0; i < VEINS_PER_LAYER; i++) { const p = el('span.vp'); veinPips.push(p); rk.veins.appendChild(p); }
  const rock = el('div', { id: 'bv-rock' }, el('div.in',
    el('div.top', rk.name, rk.tier),
    el('div.bar', rk.ghost, rk.fill, ...ticks, rk.flash),
    el('div.bot', rk.hp, rk.veins),
    rk.broken,
  ));

  // ------------------------------------------------------------------ dock: machines + equipped cards
  const machTxt = el('span');
  const mach = el('div', { id: 'bv-mach' }, svg(GEAR_SVG), machTxt);
  const eqh = el('div', { id: 'bv-eqh' }, el('span', 'Equipped'));
  const eq = el('div', { id: 'bv-eq' });
  const echo = el('div', { id: 'bv-echo' });
  const status = el('div', { id: 'bv-status' });   // little status chips (building, purring, well fed, dusty air, polishing) stack here
  const dock = el('div', { id: 'bv-dock' }, status, mach, echo, eqh, eq);

  // ------------------------------------------------------------------ key hints
  const kh = (k, t) => el('div', el('span.kc', k), el('span', t));
  const autoHint = kh('F', 'Auto-swing');
  autoHint.id = 'bv-auto';
  const keys = el('div', { id: 'bv-keys' }, kh('E', 'Interact'), kh('Tab', 'Cards'), autoHint, kh('Shift', 'Sprint'), kh('Esc', 'Pause'));
  const syncAuto = () => {
    const on = !!ctx.state.settings?.autoSwing;
    autoHint.classList.toggle('on', on);
    autoHint.lastChild.textContent = on ? 'Auto-swing ON' : 'Auto-swing';
  };
  syncAuto();
  ctx.events.on('settings:changed', syncAuto);

  hud.append(rock, res, dock, keys, prompt, hm, xh);

  // ------------------------------------------------------------------ state for change detection
  let started = false;
  let xhState = '';
  let gap = 7, gapKick = 0;
  let lastGapPx = -1;
  let promptOn = false, promptStr = '';
  let panelOpen = null;
  let rockKey = -1;
  let ghostFrac = 1, ghostHold = 0, lastFillW = -1, lastGhostW = -1;
  let hpShown = -1, maxShown = -1;
  let veinsDone = -1;
  let shakeAmt = 0, shakeT = 0;
  let brokenState = null;
  let lowState = false;
  let fillIntro = 1;
  let echoKey = -1;
  let machAcc = 1, machKey = '';
  let keysQuiet = false;
  let t = 0;

  events.on('game:start', () => { started = true; hud.classList.remove('prestart'); });

  // hit marker — Web Animations (no reflow)
  function hitMarker(color, scale, dur) {
    hm.style.setProperty('--hc', color);
    hm.animate([
      { opacity: 1, transform: `scale(${scale * 1.35})` },
      { opacity: 1, transform: `scale(${scale})`, offset: 0.25 },
      { opacity: 0, transform: `scale(${scale * 0.95})` },
    ], { duration: dur, easing: 'ease-out' });
  }
  events.on('player:impact', (e) => {
    if (!e?.hit) return;
    if (e.veinShatter) hitMarker('#ffe680', 1.6, 420);
    else if (e.crit) hitMarker('#ff8a3c', 1.45, 360);
    else if (e.weak) hitMarker('#ffd25e', 1.3, 320);
    else hitMarker('#ffffff', 1, 230);
    gapKick = e.crit || e.weak ? 9 : 5;
  });
  events.on('player:swing', () => { gapKick = Math.max(gapKick, 3); });
  events.on('player:attack', () => { gapKick = Math.max(gapKick, 4); }); // weapon swing in The Deep
  events.on('rock:hit', (e) => {
    if (e.source === 'echo') hitMarker('#7ff3ff', 1.15, 260);
    if (e.source !== 'machine') {
      const k = e.veinShatter ? 1 : e.crit ? 0.8 : e.weak ? 0.65 : 0.4;
      shakeAmt = Math.max(shakeAmt, k);
      shakeT = 0.28;
      flash(e.veinShatter ? 0.9 : 0.35);
    }
    if (e.source !== 'machine') ghostHold = 0.4; // machines tick constantly: let the ghost drain smoothly
  });
  events.on('rock:vein', () => flash(0.85));
  events.on('rock:break', () => { flash(1); shakeAmt = 1; shakeT = 0.4; });
  events.on('rock:layerStart', (e) => { if (!e?.fromLoad) fillIntro = 0; ghostFrac = 1; });
  function flash(a) { rk.flash.animate([{ opacity: a }, { opacity: 0 }], { duration: 260, easing: 'ease-out' }); }

  // resource popups
  function popup(r, text, neg) {
    const p = el('span.pop' + (neg ? '.neg' : ''), text);
    r.row.appendChild(p);
    const a = p.animate([
      { transform: 'translate(0, -50%) scale(0.6)', opacity: 0 },
      { transform: 'translate(4px, -60%) scale(1.15)', opacity: 1, offset: 0.15 },
      { transform: 'translate(10px, -150%) scale(1)', opacity: 0 },
    ], { duration: 1100, easing: 'cubic-bezier(.2,.8,.3,1)' });
    a.onfinish = () => p.remove();
    while (r.row.querySelectorAll('.pop').length > 4) r.row.querySelector('.pop').remove();
  }
  function bump(r) { r.icon.animate([{ transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1.4)' }); }
  events.on('gold:changed', ({ delta }) => {
    if (!delta) return;
    popup(gold, `${delta > 0 ? '+' : '−'}${fmt.int(Math.abs(delta))}`, delta < 0);
    if (delta > 0) bump(gold);
  });
  events.on('shards:changed', ({ delta }) => {
    if (!delta) return;
    if (delta < 0) { if (delta <= -1) popup(shard, `−${fmt.int(-delta)}`, true); return; }
    shard.pend += delta;
  });

  // ------------------------------------------------------------------ equipped cards
  let eqKey = '';
  function renderCards(force) {
    const cards = ctx.cards?.equippedCards?.() || [];
    const key = cards.map((c) => (c ? `${c.uid}:${c.id}:${c.level}` : '-')).join('|') + `#${waitingCards()}`;
    if (key === eqKey && !force) return;
    const prev = eqKey.split('|');
    eqKey = key;
    eq.innerHTML = '';
    // cozy HUD: no empty slots on screen. Equipped cards show; free slots + cards waiting → one small "Tab" pill.
    const waitingN = waitingCards();
    const anyEquipped = cards.some((c) => c && CARDS[c.id]);
    eqh.style.display = 'none';
    eq.style.display = anyEquipped || waitingN ? '' : 'none';
    let pill = false;
    cards.forEach((c, i) => {
      if (!c || !CARDS[c.id]) {
        if (waitingN && !pill) {
          pill = true;
          eq.appendChild(el('div.bv-mc.empty.waiting.pill', el('span', '', el('b', { style: { color: 'var(--bv-amber)' } }, 'Tab'), ` — ${waitingN} card${waitingN > 1 ? 's' : ''} to equip`)));
        }
        return;
      }
      const def = CARDS[c.id];
      const rar = RARITIES[def.rarity];
      const pips = el('div.pips');
      for (let l = 1; l <= MAX_CARD_LEVEL; l++) pips.appendChild(el(`span.pip${l <= c.level ? '.on' : ''}`));
      pips.appendChild(el('span.rl', `Lv ${c.level}`));
      const fresh = prev[i] !== `${c.uid}:${c.id}:${c.level}`;
      const card = el(`div.bv-mc${fresh ? '.new' : ''}`, { title: `${def.name} — ${rar.name}` },
        el('div.g', def.glyph || '◆'),
        el('div.tx', el('div.n', def.name), pips));
      card.style.setProperty('--rc', rar.color);
      eq.appendChild(card);
    });
    echoKey = -1;
  }
  events.on('cards:changed', () => renderCards());
  events.on('card:upgraded', () => renderCards());
  events.on('save:loaded', () => renderCards(true));

  function updateEcho() {
    const m = ctx.cards?.getModifiers?.();
    const every = m?.echoEvery || 0;
    const count = ctx.combat?.swingCounter || 0;
    const key = every ? every * 1000 + (count % every) : 0;
    if (key === echoKey) return;
    echoKey = key;
    if (!every) { echo.classList.remove('on'); return; }
    const charge = count % every;
    echo.innerHTML = '';
    echo.appendChild(el('span', 'Echo'));
    for (let i = 0; i < every - 1; i++) echo.appendChild(el(`span.ep${i < charge ? '.on' : ''}`));
    echo.classList.add('on');
    echo.classList.toggle('ready', charge === every - 1);
  }

  // ------------------------------------------------------------------ machines
  function totalDps() {
    const own = ctx.machines?.totalDps?.();
    if (typeof own === 'number' && isFinite(own)) return own;
    const m = ctx.cards?.getModifiers?.() || {};
    let dps = 0;
    for (const mc of state.machines || []) {
      try { dps += machineStats(mc.type, mc.level).dps * (m.machineSpeed || 1) * (m.machineDamage || 1); } catch { /* unknown type */ }
    }
    return dps;
  }
  function updateMachines() {
    const n = state.machines?.length || 0, stock = state.machineStock?.length || 0;
    const dps = n ? totalDps() : 0;
    const working = ctx.combat?.canDamage?.() ?? true;
    const spm = n && ctx.idle?.rate ? ctx.idle.rate().shardsPerMin : 0;   // income: ore shards per minute
    const key = `${n}|${stock}|${dps.toFixed(1)}|${working}|${Math.round(spm)}`;
    if (key === machKey) return;
    machKey = key;
    mach.classList.toggle('on', n + stock > 0);
    mach.firstChild.classList.toggle('spin', n > 0 && working);
    machTxt.innerHTML = '';
    if (n) machTxt.append(el('b', `${n} machine${n > 1 ? 's' : ''}`),
      spm > 0 && working ? el('span.m', ' · ') : '', spm > 0 && working ? el('b.inc', { title: 'Ore shards your machines mine per minute — they keep earning (at half speed) while you are away' }, `+${fmt.num(spm, 0)}◆/min`) : '',
      working ? '' : el('span.m', ' · resting'));
    if (stock) machTxt.append(n ? el('span.m', ' · ') : '', el('span.stock', `${stock} to place — E on a pad`));
  }

  // ------------------------------------------------------------------ per-frame
  let eyeV = null, dirV = null;

  function updateCrosshair(dt, active) {
    let st = 'far';
    const focus = ctx.interact?.current?.();
    if (active && ctx.rock?.raycast && ctx.player?.getEyePosition && state.rock.phase === 'intact') {
      if (!eyeV) { eyeV = ctx.player.getEyePosition(); dirV = ctx.player.getLookDirection(); }
      ctx.player.getEyePosition(eyeV);
      ctx.player.getLookDirection(dirV);
      let hit = null;
      try { hit = ctx.rock.raycast(eyeV, dirV, PLAYER.reach); } catch { hit = null; }
      if (hit) st = hit.weakSpot != null && (ctx.cards?.getModifiers?.().weakSpots || 0) > 0 ? 'weak' : 'reach';
    }
    if (st === 'far' && focus) st = 'focus';
    if (st !== xhState) { xh.className = st; xhState = st; }
    gapKick = Math.max(0, gapKick - dt * 40);
    const target = (st === 'reach' || st === 'weak' ? 9 : 7) + gapKick;
    gap += (target - gap) * Math.min(1, dt * 18);
    const px = Math.round(gap * 2) / 2;
    if (px !== lastGapPx) { lastGapPx = px; xh.style.setProperty('--g', `${px}px`); }
  }

  function updatePrompt(active) {
    const cur = active ? ctx.interact?.current?.() : null;
    let text = '';
    if (cur) { try { text = String(cur.prompt?.() ?? ''); } catch { text = ''; } }
    const on = !!(cur && text);
    if (text && text !== promptStr) { promptStr = text; promptText.textContent = text; }
    if (on !== promptOn) { promptOn = on; prompt.classList.toggle('on', on); }
  }
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || !promptOn) return;
    prompt.classList.add('press');
    setTimeout(() => prompt.classList.remove('press'), 120);
  });

  function updateResources(dt) {
    for (const r of [gold, shard]) {
      r.target = Math.floor(r === gold ? state.gold : state.shards);
      const diff = r.target - r.shown;
      if (diff !== 0) {
        const step = diff * Math.min(1, dt * 9);
        r.shown += Math.abs(diff) < 1 ? diff : step;
        if (Math.abs(r.target - r.shown) < 0.5) r.shown = r.target;
      }
      const n = Math.round(r.shown);
      if (n !== r.last) { r.last = n; r.v.textContent = fmt.int(n); }
    }
    // coalesce shard gains into readable popups
    shard.pendT -= dt;
    if (shard.pend >= 1 && shard.pendT <= 0) {
      popup(shard, `+${fmt.int(shard.pend)}`);
      bump(shard);
      shard.pend -= Math.floor(shard.pend);
      shard.pendT = 0.45;
    }
  }

  function updateRock(dt) {
    const r = state.rock;
    const key = r.tier * 100 + r.layer;
    if (key !== rockKey) {
      rockKey = key;
      const Ld = layerDef(r.tier, r.layer);
      rock.style.setProperty('--lc', Ld.colors.glow);
      rk.name.textContent = Ld.displayName;
      rk.name.title = `${Ld.rarityName} rock`;
      rk.name.style.color = Ld.rockRarity && Ld.rockRarity !== 'common' ? Ld.rarityColor : '';
      rk.tier.textContent = `Tier ${roman(r.tier)} · Layer ${r.layer + 1}/${LAYERS.length}`;
      veinsDone = -1;
    }
    const broken = r.phase !== 'intact';
    if (broken !== brokenState) { brokenState = broken; rock.classList.toggle('isbroken', broken); }
    const frac = broken ? 0 : Math.max(0, Math.min(1, r.hp / Math.max(1, r.maxHp)));
    fillIntro = Math.min(1, fillIntro + dt * 1.6);
    const shown = frac * (fillIntro < 1 ? 1 - (1 - fillIntro) ** 3 : 1);
    ghostHold -= dt;
    if (ghostFrac < shown || fillIntro < 1) ghostFrac = shown;
    else if (ghostHold <= 0) ghostFrac += (shown - ghostFrac) * Math.min(1, dt * 6);
    const fw = Math.round(shown * 1000) / 1000, gw = Math.round(ghostFrac * 1000) / 1000;
    if (fw !== lastFillW) { lastFillW = fw; rk.fill.style.transform = `scaleX(${fw})`; }
    if (gw !== lastGhostW) { lastGhostW = gw; rk.ghost.style.transform = `scaleX(${gw})`; }
    const low = !broken && frac < 0.15;
    if (low !== lowState) { lowState = low; rock.classList.toggle('low', low); }
    const hpNow = Math.ceil(r.hp);
    if (hpNow !== hpShown || r.maxHp !== maxShown) {
      hpShown = hpNow; maxShown = r.maxHp;
      rk.hp.innerHTML = '';
      rk.hp.append(el('b', fmt.int(hpNow)), ` / ${fmt.int(r.maxHp)} HP`);
    }
    const vd = broken ? VEINS_PER_LAYER : Math.min(VEINS_PER_LAYER, Math.floor(((r.maxHp - r.hp) / r.maxHp) * VEINS_PER_LAYER + 1e-6));
    if (vd !== veinsDone) {
      veinsDone = vd;
      veinPips.forEach((p, i) => p.classList.toggle('done', i < vd));
    }
    // damage shake
    if (shakeT > 0) {
      shakeT -= dt;
      const k = Math.max(0, shakeT / 0.28) * shakeAmt;
      const sx = (Math.random() - 0.5) * 9 * k, sy = (Math.random() - 0.5) * 5 * k;
      rock.style.transform = `translate(calc(-50% + ${sx.toFixed(1)}px), ${sy.toFixed(1)}px)`;
      if (shakeT <= 0) { rock.style.transform = ''; shakeAmt = 0; }
    }
  }

  function update(dt) {
    t += dt;
    const isPanel = !!ctx.ui.isPanelOpen?.();
    if (isPanel !== panelOpen) { panelOpen = isPanel; hud.classList.toggle('panel', isPanel); }
    if (started === false && ctx.ui.isStarted?.()) { started = true; hud.classList.remove('prestart'); }
    const active = ctx.ui.inputActive();
    updateCrosshair(dt, active);
    updatePrompt(active);
    updateResources(dt);
    updateRock(dt);
    updateEcho();
    machAcc += dt;
    if (machAcc > 0.25) {
      machAcc = 0;
      updateMachines();
      const talking = !!document.querySelector('#bv-pip.show');
      const quiet = talking || (state.stats?.playTime || 0) > 180;   // cozy: the key hints leave after the first few minutes, and while Larry talks
      if (quiet !== keysQuiet) { keysQuiet = quiet; keys.classList.toggle('quiet', quiet); }
    }
  }

  function start() { renderCards(true); updateMachines(); }

  return { update, start };
}
