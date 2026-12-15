// BEDROCK VAULT — Machine Workshop: gem-paid skill trees, one per machine type. OWNER: lead.
//
// Three branches (Power / Tempo / Yield) of three tiers + a Mastery capstone per type (data.js SKILL_NODES /
// SKILL_MASTERY). Paid with GEM POINTS of a rarity: a raw gem = 1 point, a polished gem = 3 (so polishing pays off).
// Skills apply to every machine of that type. Opened from a machine's pad panel ("Workshop") or ctx.workshop.open(type).
//   ctx.workshop.open(type?)   panel; tabs for every machine type
//   ctx.workshop.ready()        how many skills you could learn right now (machine types you own)
// In the mine: a Blender tinker's bench (workshop_bench) at LAYOUT.workshop — E opens the panel; its blueprint's
// gem nodes glow brighter while a skill is affordable and the amber mastery star pulses when a mastery is.
// Events: skill:learned { type, id, paid } (actions.buySkill).
//
// BETA: the Workshop is the ONLY place machines get stronger (docs/COZY_TYCOON_REWORK.md §3.4). Tabs:
//   ⚙ Overview      every machine type at a glance (level, how many, damage/s), empty pads, the next build site
//   ⛏ Your Pickaxe  the pickaxe's gem skill tree + charms (unchanged)
//   one tab per machine type: Level (gold, ×1.10 a level) · Tier-up every 10 levels (gold + gems + pick Power / Tempo /
//     Yield) · Mastery at 50 · its Machine Part socket (opens at Lv 10) · its machines on the pads · buy & place one.
//   ctx.workshop.open(type?, { pad })   type 'overview' | 'pickaxe' | machine type; pad = buy straight onto that pad
import * as THREE from 'three';
import { el, injectStyle } from '../ui/dom.js';
import {
  MACHINES, MACHINE_ORDER, SKILL_BRANCHES, SKILL_NODES, SKILL_MASTERY, PICK_SKILLS, PICK_MASTERY, RARITIES, GEMS, LAYOUT, CHARMS, CARDS,
  skillOwned, skillAvailable, skillCost, machineUnlocked, machineUnlockText, machineTypeLevel, machineLevelCost, machineStage, machinePerk,
  machineBranchRank, MACHINE_MAX_LEVEL, MACHINE_TIERUPS, cardIsPart, padBuilt, padBuildable, machineLevelGoldTo,
} from '../core/data.js';
import { signTextures } from '../world/tex.js';
import { machineArt, machineColor, effectiveStats, padName, num, synergyPreviewText, synergyPairsEl } from './econ.js';

const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
// little charm icons for the shelf (the real ones are Blender models: pickaxe_charms.glb)
const CHARM_ART = {
  horseshoe: '<svg viewBox="0 0 44 44"><path d="M22 3v6" stroke="#6b4426" stroke-width="2.4"/><path d="M12 12 h20" stroke="#6b4426" stroke-width="2"/><path d="M12 12 v10 a10 10 0 0 0 20 0 v-10" fill="none" stroke="#8d8781" stroke-width="5.5" stroke-linecap="round"/><g fill="#e2b04a"><circle cx="12.6" cy="25" r="1.3"/><circle cx="15.5" cy="30.5" r="1.3"/><circle cx="22" cy="33" r="1.3"/><circle cx="28.5" cy="30.5" r="1.3"/><circle cx="31.4" cy="25" r="1.3"/></g></svg>',
  bell: '<svg viewBox="0 0 44 44"><path d="M22 2v8" stroke="#6b4426" stroke-width="2.4"/><circle cx="22" cy="26" r="11" fill="#d8a340"/><path d="M14 22 a9 9 0 0 1 9 -6" stroke="#ffe3a0" stroke-width="2" fill="none" opacity=".7"/><rect x="13" y="28.5" width="18" height="2.4" rx="1.2" fill="#5a3a1c"/><circle cx="22" cy="33" r="1.8" fill="#5a3a1c"/><path d="M22 14 l-7 -4 v7z M22 14 l7 -4 v7z" fill="#c8342f"/><circle cx="22" cy="14" r="2.2" fill="#e04a40"/></svg>',
  lantern: '<svg viewBox="0 0 44 44"><path d="M22 2v6" stroke="#6b4426" stroke-width="2.4"/><circle cx="22" cy="10" r="2.5" fill="none" stroke="#d8a340" stroke-width="1.6"/><path d="M14 16 l8 -4 8 4z" fill="#d8a340"/><rect x="15.5" y="16" width="13" height="17" rx="2" fill="#ffcf6a"/><rect x="15.5" y="16" width="13" height="17" rx="2" fill="url(#lg)" opacity=".6"/><g stroke="#b5832e" stroke-width="1.6"><path d="M15.5 16v17M22 16v17M28.5 16v17"/></g><rect x="14" y="33" width="16" height="3.4" rx="1.2" fill="#d8a340"/><defs><radialGradient id="lg"><stop offset="0" stop-color="#fff6d0"/><stop offset="1" stop-color="#ff9a2a"/></radialGradient></defs></svg>',
  heart: '<svg viewBox="0 0 44 44"><path d="M22 2v7" stroke="#6b4426" stroke-width="2.4"/><path d="M19 10h6l-1 4h-4z" fill="#d8a340"/><path d="M22 38 L9 24 a7 7 0 0 1 13 -9 a7 7 0 0 1 13 9 z" fill="#ff6f99"/><path d="M22 38 L9 24 a7 7 0 0 1 13 -9z" fill="#ff8fb0"/><path d="M13 18 l4 3" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>',
  star: '<svg viewBox="0 0 44 44"><path d="M22 2v7" stroke="#6b4426" stroke-width="2.4"/><path d="M22 10 l4 8.5 9.3 1.2 -6.8 6.4 1.8 9.2 -8.3-4.6 -8.3 4.6 1.8-9.2 -6.8-6.4 9.3-1.2z" fill="#ffd25a" stroke="#e8a62a" stroke-width="1.2" stroke-linejoin="round"/><path d="M18 20 l3 -1" stroke="#fff6c8" stroke-width="2" stroke-linecap="round"/></svg>',
};
// the pickaxe's own tree sits in the first tab (pseudo-type 'pickaxe')
const PICK = { name: 'Your Pickaxe', glyph: '⛏', color: '#ffd27a' };
const typeName = (t) => (t === 'pickaxe' ? PICK.name : MACHINES[t]?.name || t);
const typeColor = (t) => (t === 'pickaxe' ? PICK.color : machineColor(t));
const nodeOf = (t, id) => (t === 'pickaxe' ? { ...SKILL_NODES[id], ...PICK_SKILLS[id] } : SKILL_NODES[id]);
const masteryOf = (t) => (t === 'pickaxe' ? PICK_MASTERY : SKILL_MASTERY[t]);
const PICK_ART = `<svg viewBox="0 0 160 88" width="150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g transform="translate(70 48) rotate(-30)">
<rect x="-4" y="-8" width="8" height="64" rx="3" fill="#8a5a32"/><rect x="-5" y="34" width="10" height="20" rx="2" fill="#5a3a22"/>
<path d="M-46 -4 C-24 -20 24 -20 46 -4 L40 2 C20 -10 -20 -10 -40 2 Z" fill="#9aa3ad" stroke="#5c646c" stroke-width="1.5"/>
<rect x="-7" y="-13" width="14" height="14" rx="2" fill="#6f7780"/><rect x="-9" y="-6" width="18" height="3" fill="#c99a4a"/></g>
<path d="M128 18 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4 Z" fill="#ffd27a" opacity="0.9"/></svg>`;
const rarityColor = (r) => RARITIES[r]?.color || '#ccc';

const CSS = `
.bvw { display: flex; flex-direction: column; gap: 12px; }
.bvw-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.bvw-tab { padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.04); color: var(--bv-muted); cursor: pointer; font: inherit; font-size: 13px; }
.bvw-tab.on { color: #1a1410; background: var(--mc); border-color: var(--mc); font-weight: 700; }
.bvw-tab.locked { opacity: 0.45; }
.bvw-pts { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; font-size: 13px; color: var(--bv-muted); }
.bvw-pt { display: inline-flex; gap: 6px; align-items: center; padding: 4px 10px; border-radius: 8px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); }
.bvw-pt b { color: var(--rc); font-size: 15px; font-variant-numeric: tabular-nums; }
.bvw-head { display: flex; gap: 14px; align-items: center; }
.bvw-head .t { font-size: 13px; color: var(--bv-muted); line-height: 1.45; }
.bvw-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.bvw-col { display: flex; flex-direction: column; gap: 8px; }
.bvw-col h4 { margin: 0 0 2px; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--bc); }
.bvw-node { position: relative; padding: 10px 11px; border-radius: 10px; background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.1); display: flex; flex-direction: column; gap: 5px; }
.bvw-node.owned { border-color: var(--bc); background: color-mix(in srgb, var(--bc) 14%, transparent); }
.bvw-node.avail { border-color: rgba(255,255,255,0.32); }
.bvw-node.locked { opacity: 0.5; }
.bvw-node .nm { font-weight: 700; font-size: 14px; }
.bvw-node .tx { font-size: 12px; color: var(--bv-muted); line-height: 1.35; }
.bvw-node .ft { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 2px; }
.bvw-cost { font-size: 12px; color: var(--rc); font-weight: 700; }
.bvw-node .ok { color: var(--bc); font-weight: 700; font-size: 12px; }
.bvw-node button { padding: 4px 10px; font-size: 12px; }
.bvw-node::after { content: ''; position: absolute; left: 50%; bottom: -9px; width: 2px; height: 8px; background: rgba(255,255,255,0.18); }
.bvw-col .bvw-node:last-child::after { display: none; }
.bvw-mastery { --bc: #ffb52e; padding: 12px 14px; border-radius: 12px; border: 1px dashed rgba(255,181,46,0.5); background: rgba(255,181,46,0.06); display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.bvw-mastery.owned { border-style: solid; background: rgba(255,181,46,0.16); }
.bvw-mastery .nm { font-weight: 800; font-size: 15px; color: #ffd27a; }
.bvw-mastery .tx { font-size: 12px; color: var(--bv-muted); }
.bvw-note { font-size: 12px; color: var(--bv-muted); }
.bvw-charms { padding: 12px 14px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.03); }
.bvw-charms h4 { margin: 0 0 3px; font-size: 14px; color: #ffd27a; }
.bvw-charms .sub { font-size: 12px; color: var(--bv-muted); margin-bottom: 10px; }
.bvw-charm-row { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.bvw-charm { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 10px 8px; border-radius: 10px; text-align: center;
  border: 1px solid rgba(255,255,255,0.08); background: rgba(0,0,0,0.18); }
.bvw-charm.owned { border-color: rgba(255,210,122,0.35); }
.bvw-charm.worn { border-color: #ffd27a; background: rgba(255,181,46,0.14); box-shadow: 0 0 0 1px rgba(255,210,122,0.35) inset; }
.bvw-charm .ic svg { width: 44px; height: 44px; display: block; filter: drop-shadow(0 2px 3px rgba(0,0,0,0.5)); }
.bvw-charm .nm { font-weight: 800; font-size: 13px; }
.bvw-charm .tx { font-size: 11.5px; color: var(--bv-muted); min-height: 30px; flex: 1; }
.bvw-charm .on { font-size: 11px; color: #ffd27a; font-weight: 700; }
.bvw-tab.ov { font-weight: 700; }
.bvw-tab .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #5fd38a; margin-left: 6px; vertical-align: middle; box-shadow: 0 0 6px #5fd38a; }
.bvw-lvbox { display: grid; grid-template-columns: auto 1fr; gap: 14px; align-items: center; padding: 14px 16px; border-radius: 14px;
  background: linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02)); border: 1px solid rgba(255,255,255,0.1); }
.bvw-lvnum { text-align: center; min-width: 96px; }
.bvw-lvnum .big { font-size: 40px; font-weight: 900; line-height: 1; color: var(--mc); font-variant-numeric: tabular-nums; }
.bvw-lvnum .of { font-size: 12px; color: var(--bv-muted); }
.bvw-lvnum .mk { margin-top: 4px; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #e9d7b8; }
.bvw-track { display: flex; gap: 3px; margin: 6px 0 8px; }
.bvw-track i { flex: 1; height: 8px; border-radius: 3px; background: rgba(255,255,255,0.1); }
.bvw-track i.on { background: var(--mc); }
.bvw-track i.tu { background: rgba(255,210,122,0.25); outline: 1px solid #ffd27a; }
.bvw-track i.tu.on { background: #ffd27a; }
.bvw-stats { display: flex; gap: 14px; flex-wrap: wrap; font-size: 13px; color: var(--bv-muted); margin-bottom: 10px; }
.bvw-stats b { color: var(--bv-text, #eee); font-size: 15px; }
.bvw-stats .up { color: #7fe39a; font-weight: 700; }
.bvw-act { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
.bvw-act .bv-btn { font-size: 15px; padding: 8px 16px; }
.bvw-act .bve-btn-cost { margin-left: 8px; }
.bvw-tier { flex: 1; padding: 12px 14px; border-radius: 12px; border: 1px solid #ffd27a; background: rgba(255,181,46,0.1); }
.bvw-tier h4 { margin: 0 0 4px; color: #ffd27a; font-size: 15px; }
.bvw-tier .tx { font-size: 12.5px; color: #e2d3bd; margin-bottom: 8px; }
.bvw-picks { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.bvw-pick { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 10px 11px; border-radius: 10px; text-align: left; cursor: pointer;
  border: 1px solid var(--bc); background: color-mix(in srgb, var(--bc) 12%, transparent); color: inherit; font: inherit; }
.bvw-pick:hover:not(:disabled) { background: color-mix(in srgb, var(--bc) 24%, transparent); }
.bvw-pick:disabled { opacity: .45; cursor: default; }
.bvw-pick .nm { font-weight: 800; font-size: 14px; color: var(--bc); }
.bvw-pick .tx { font-size: 12px; color: var(--bv-muted); }
.bvw-pick .rk { font-size: 11px; color: var(--bv-muted); }
.bvw-miles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
.bvw-mile { padding: 7px 8px; border-radius: 9px; font-size: 11.5px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.03); color: var(--bv-muted); }
.bvw-mile.done { border-color: var(--mc); color: var(--bv-text, #eee); background: color-mix(in srgb, var(--mc) 12%, transparent); }
.bvw-mile.next { border-color: #ffd27a; }
.bvw-mile b { display: block; font-size: 13px; color: var(--bv-text, #eee); }
.bvw-sec { font-size: 12px; letter-spacing: .1em; text-transform: uppercase; color: #e9d7b8; margin: 4px 0 -4px; }
.bvw-socket { display: flex; gap: 12px; align-items: center; padding: 10px 12px; border-radius: 12px; border: 1px dashed rgba(127,212,255,0.45); background: rgba(127,212,255,0.05); }
.bvw-socket.full { border-style: solid; }
.bvw-socket .sl { font-size: 26px; width: 44px; height: 44px; border-radius: 10px; display: grid; place-items: center; background: rgba(0,0,0,0.3); flex: none; }
.bvw-socket .tx { flex: 1; font-size: 12.5px; color: var(--bv-muted); }
.bvw-socket .tx b { color: var(--bv-text, #eee); }
.bvw-rows { display: flex; flex-direction: column; gap: 6px; }
.bvw-row { display: grid; grid-template-columns: 84px 1fr auto; gap: 12px; align-items: center; padding: 8px 10px; border-radius: 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); }
.bvw-row.locked { opacity: .5; }
.bvw-row .nm { font-weight: 800; }
.bvw-row .sub { font-size: 12px; color: var(--bv-muted); }
.bvw-row .acts { display: flex; gap: 6px; align-items: center; }
.bvw-lock { padding: 14px; border-radius: 12px; background: rgba(255,255,255,0.03); border: 1px dashed rgba(255,255,255,0.15); color: var(--bv-muted); }
`;

export function create(ctx) {
  const { state, events } = ctx;
  injectStyle('bv-workshop', CSS);
  let current = null;

  function costChip(cost) {
    return el('span.bvw-cost', { style: { '--rc': rarityColor(cost.rarity) } }, `${cost.n} ${RARITIES[cost.rarity]?.name || cost.rarity} ◆`);
  }

  function nodeCard(type, id, node, branch, panel) {
    const owned = skillOwned(state, type, id), avail = skillAvailable(state, type, id);
    const chk = ctx.actions.canBuySkill(type, id);
    const cls = owned ? '.owned' : avail ? '.avail' : '.locked';
    return el(`div.bvw-node${cls}`, { style: { '--bc': branch.color }, dataset: { test: `skill-${type}-${id}` } },
      el('div.nm', `${branch.glyph} ${node.name}`),
      el('div.tx', node.text),
      el('div.ft',
        owned ? el('span.ok', '✓ learned') : costChip(node.cost),
        owned ? null : el('button.bv-btn.good', {
          disabled: !chk.ok, title: chk.ok ? '' : chk.reason,
          onclick: () => learn(type, id, panel),
        }, avail ? 'Learn' : '🔒')));
  }

  function learn(type, id, panel) {
    const r = ctx.actions.buySkill(type, id);
    if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
    const name = id === 'mastery' ? masteryOf(type)?.name : nodeOf(type, id)?.name;
    ctx.ui.toast(`${typeName(type)}: learned ${name}!`, 'good', 2600);
    ctx.audio?.play?.('upgrade');
    panel?.rerender();
  }

  // ------------------------------------------------------------------ the panel
  let padTarget = null;   // open(type, { pad }): "buy & place" goes straight onto this pad
  const MK = ['I', 'II', 'III', 'IV', 'V'];
  const TAB_IDS = () => ['overview', 'pickaxe', ...MACHINE_ORDER];
  const tabLabel = (t) => (t === 'overview' ? '⚙ Overview' : `${t === 'pickaxe' ? PICK.glyph : MACHINES[t].glyph} ${typeName(t)}`);
  const levelReady = (t) => !!MACHINES[t] && state.machines.some((m) => m.type === t) && ctx.actions.canLevelMachineType(t).ok;
  const go = (t, panel) => { current = t; panel.rerender(); panel.setSubtitle(subtitle()); };

  function render(body, panel) {
    const type = current;
    const tabs = el('div.bvw-tabs', ...TAB_IDS().map((t) => {
      const locked = MACHINES[t] && !machineUnlocked(t, state);
      return el(`button.bvw-tab${t === type ? '.on' : ''}${locked ? '.locked' : ''}${t === 'overview' ? '.ov' : ''}`, {
        style: { '--mc': t === 'overview' ? '#ffb52e' : typeColor(t) }, dataset: { test: `workshop-tab-${t}` },
        onclick: () => go(t, panel),
      }, tabLabel(t), levelReady(t) ? el('span.dot', { title: 'Ready to level up' }) : null);
    }));
    const wrap = el('div.bvw', tabs);
    if (type === 'overview') renderOverview(wrap, panel);
    else if (type === 'pickaxe') renderPickaxe(wrap, panel);
    else renderType(wrap, panel, type);
    body.append(wrap);
  }

  function gemPointsRow() {
    return el('div.bvw-pts', 'Your gem points:',
      ...RARITY_ORDER.map((r) => el('span.bvw-pt', { style: { '--rc': rarityColor(r) } }, RARITIES[r]?.name || r, el('b', String(ctx.actions.gemPoints(r))))),
      el('span.bvw-note', '· raw gem = 1 point, polished = 3'));
  }

  // ---- Overview: every machine type, the pads, the next build site
  const bestTypeFor = () => MACHINE_ORDER.filter((t) => machineUnlocked(t, state)).reverse().find((t) => state.gold >= MACHINES[t].cost) || 'piston';
  function renderOverview(wrap, panel) {
    const pads = LAYOUT.pads.map((_, i) => i);
    const built = pads.filter((i) => padBuilt(i, state));
    const empty = built.filter((i) => !ctx.actions.machineOnPad(i));
    const site = pads.find((i) => !padBuilt(i, state));
    const total = (ctx.machines?.list?.() || []).reduce((a, m) => a + m.dps, 0);
    wrap.append(
      el('div.bvw-head', el('div.t', el('b', 'Machine Workshop'), el('br'),
        'Everything that makes a machine stronger happens here. Every machine of a type shares one level: raise your Pistons once and every Piston on your pads gets it.')),
      el('div.bvw-stats', el('span', 'Machines working: ', el('b', String(state.machines.length))), el('span', 'Pads in use: ', el('b', `${built.length - empty.length} of ${built.length}`)),
        el('span', 'All machines together: ', el('b', num.dps(total)), ' damage/s')),
      el('div.bvw-sec', 'Your machine types'),
      el('div.bvw-rows', ...MACHINE_ORDER.map((t) => overviewRow(t, panel))));
    if (empty.length) {
      wrap.append(el('div.bvw-sec', 'Empty pads'), el('div.bvw-rows', ...empty.map((i) => el('div.bvw-row',
        el('div', { style: { fontSize: '26px', textAlign: 'center' } }, '◌'),
        el('div', el('div.nm', padName(i)), el('div.sub', 'Nothing working here yet — pick a machine for it.')),
        el('div.acts', el('button.bv-btn.good', { dataset: { test: `workshop-fill-pad-${i}` }, onclick: () => { padTarget = i; go(bestTypeFor(), panel); } }, 'Choose a machine'))))));
    }
    if (site != null) {
      const chk = padBuildable(site, state);
      wrap.append(el('div.bvw-note', `Next build site: ${padName(site)} — ${LAYOUT.pads[site].cost.toLocaleString('en-US')} gold${chk.ok ? ' (walk up to its stakes and press E to build it)' : ` · ${chk.reason}`}`));
    }
  }

  function overviewRow(t, panel) {
    const def = MACHINES[t];
    const unlocked = machineUnlocked(t, state);
    const L = machineTypeLevel(state, t);
    const mine = (ctx.machines?.list?.() || []).filter((m) => m.type === t);
    const dps = mine.reduce((a, m) => a + m.dps, 0);
    const chk = ctx.actions.canLevelMachineType(t);
    const open = el('button.bv-btn', { dataset: { test: `workshop-open-${t}` }, onclick: () => go(t, panel) }, 'Open');
    let quick = null;
    if (unlocked && mine.length && chk.cost) {
      quick = chk.cost.tierUp || chk.cost.mastery
        ? el('button.bv-btn.gold', { onclick: () => go(t, panel) }, chk.cost.mastery ? '★ Mastery' : '★ Tier-up')
        : el('button.bv-btn.good', { dataset: { test: `workshop-quick-${t}` }, disabled: !chk.ok, title: chk.ok ? '' : chk.reason, onclick: () => levelUp(t, panel) },
          `Lv ${L + 1}`, el('span.bve-btn-cost', `${chk.cost.gold.toLocaleString('en-US')}g`));
    }
    return el(`div.bvw-row${unlocked ? '' : '.locked'}`, { dataset: { test: `workshop-row-${t}` } },
      machineArt(t, { locked: !unlocked, width: 84 }),
      el('div', el('div.nm', def.name, unlocked ? ` · Lv ${L}` : ''),
        el('div.sub', !unlocked ? `🔒 ${machineUnlockText(t)}` : mine.length ? `${mine.length} on your pads · ${num.dps(dps)} damage/s` : `None placed yet · ${def.cost.toLocaleString('en-US')}g to buy`)),
      el('div.acts', quick, open));
  }

  // ---- one machine type
  function renderType(wrap, panel, type) {
    const def = MACHINES[type];
    const unlocked = machineUnlocked(type, state);
    const L = machineTypeLevel(state, type);
    const stage = machineStage(L);
    const mine = (ctx.machines?.list?.() || []).filter((m) => m.type === type);
    wrap.style.setProperty('--mc', typeColor(type));
    wrap.append(el('div.bvw-head', machineArt(type, { locked: !unlocked, width: 150 }),
      el('div.t', el('b', def.name), mine.length ? ` · ${mine.length} on your pads` : ' · none placed yet', el('br'), def.blurb)));
    if (!unlocked) { wrap.append(el('div.bvw-lock', `🔒 ${machineUnlockText(type)}. Keep digging — the Workshop will be ready for it.`)); return; }
    if (!mine.length) wrap.append(el('div.bvw-sec', 'Step 1 — get one'), el('div.bvw-rows', buyRow(type, panel)));
    const now = effectiveStats(ctx, type);
    const cost = machineLevelCost(type, L);
    const next = cost ? effectiveStats(ctx, type, cost.to) : null;
    const chk = ctx.actions.canLevelMachineType(type);
    const nextTier = Math.min(MACHINE_MAX_LEVEL, (Math.floor(L / 10) + 1) * 10);
    const track = el('div.bvw-track', ...Array.from({ length: 10 }, (_, i) => {
      const lv = (nextTier - 10) + i + 1;
      return el(`i${lv <= L ? '.on' : ''}${lv % 10 === 0 ? '.tu' : ''}`, { title: `Lv ${lv}${lv % 10 === 0 ? (lv === 50 ? ' · Mastery' : ' · tier-up') : ''}` });
    }));
    const stats = el('div.bvw-stats',
      el('span', 'Each hit ', el('b', num.dmg(now.damage)), next ? el('span.up', ` → ${num.dmg(next.damage)}`) : null),
      el('span', 'every ', el('b', num.cycle(now.cycle)), next && Math.abs(next.cycle - now.cycle) > 1e-3 ? el('span.up', ` → ${num.cycle(next.cycle)}`) : null),
      el('span', el('b', num.dps(now.dps)), ' damage/s per machine', next ? el('span.up', ` → ${num.dps(next.dps)}`) : null));
    const perk = machinePerk(type, stage);
    const act = el('div.bvw-act');
    if (!cost) act.append(el('span.bvm-max', '★ Mastered — level 50'));
    else if (cost.tierUp || cost.mastery) act.append(tierCard(type, L, cost, chk, panel));
    else {
      act.append(el('button.bv-btn.good', { dataset: { test: `workshop-levelup-${type}` }, disabled: !chk.ok || !mine.length,
        title: !mine.length ? `Place a ${def.name} first` : chk.ok ? '' : chk.reason, onclick: () => levelUp(type, panel) },
      `Level up → Lv ${cost.to}`, el('span.bve-btn-cost', `${cost.gold.toLocaleString('en-US')}g`)));
      let n = 0, g = 0, lv = L;   // as many as you can afford before the tier-up
      while (lv < nextTier - 1) { const c = machineLevelCost(type, lv); if (!c || c.tierUp || c.mastery || g + c.gold > state.gold) break; g += c.gold; lv++; n++; }
      if (n > 1 && mine.length) act.append(el('button.bv-btn', { dataset: { test: `workshop-levelmany-${type}` }, onclick: () => levelMany(type, panel) }, `Level up ×${n}`, el('span.bve-btn-cost', `${g.toLocaleString('en-US')}g`)));
      if (!chk.ok && mine.length) act.append(el('span.bve-need', chk.reason));
      if (!mine.length) act.append(el('span.bve-hint', `Place a ${def.name} first (above) — then level it up here.`));
    }
    wrap.append(el('div.bvw-sec', mine.length ? 'Level' : 'Step 2 — level it up'), el('div.bvw-lvbox',
      el('div.bvw-lvnum', el('div.big', String(L)), el('div.of', `of ${MACHINE_MAX_LEVEL}`), el('div.mk', `Mk ${MK[stage - 1]}`)),
      el('div', el('div.bvw-note', L >= MACHINE_MAX_LEVEL ? 'Fully mastered.' : `${nextTier - L} level${nextTier - L > 1 ? 's' : ''} to the ${nextTier === 50 ? 'Mastery' : `Lv ${nextTier} tier-up`} · ${machineLevelGoldTo(type, L, nextTier).toLocaleString('en-US')} gold to get there`),
        track, stats, perk ? el('div.bve-perk', '★ ', perk) : null, act)));
    wrap.append(el('div.bvw-sec', 'Tier-ups'), el('div.bvw-miles', ...[10, 20, 30, 40, 50].map((lv) => {
      const done = L >= lv, isNext = !done && lv === nextTier;
      const g = MACHINE_TIERUPS[lv];
      return el(`div.bvw-mile${done ? '.done' : isNext ? '.next' : ''}`, el('b', lv === 50 ? 'Lv 50 · Mastery' : `Lv ${lv}`),
        done ? (lv === 50 ? `★ ${SKILL_MASTERY[type]?.name}` : pickAt(type, lv)) : `${g.n} ${RARITIES[g.rarity]?.name || g.rarity} ◆ + gold`);
    })), perkSummary(type), gemPointsRow());
    wrap.append(el('div.bvw-sec', 'Machine Part'), partSocket(type, panel));
    wrap.append(el('div.bvw-sec', 'Neighbours'), el('div.bvw-note', 'Machines on pads next to each other around the rock help each other. Put these side by side:'), synergyPairsEl(type));
    if (mine.length) {
      wrap.append(el('div.bvw-sec', `Your ${def.name}s`), el('div.bvw-rows', ...mine.map((m) => {
        const named = state.machines.find((x) => x.uid === m.uid)?.name;
        return el('div.bvw-row',
          el('div', { style: { textAlign: 'center', fontSize: '13px', color: 'var(--bv-muted)' } }, `Pad ${m.pad + 1}`),
          el('div', el('div.nm', named ? `“${named}”` : def.name),
            el('div.sub', `${num.dps(m.dps)} damage/s${m.crew ? ` · crew +${Math.round(m.crew * 100)}%` : ''}${m.hum ? ` · hum +${Math.round(m.hum * 100)}%` : ''}${m.syn?.links?.length ? ` · 🔗 ${m.syn.links.map((l) => l.name).join(', ')}` : ''}`)),
          el('div.acts', el('span.bve-hint', m.active ? 'working' : 'idle')));
      }), buyRow(type, panel)));
    }
  }

  function pickAt(type, lv) {
    const picks = (state.skills[type] || []).filter((id) => SKILL_NODES[id]);
    const id = picks[lv / 10 - 1];
    const n = id && SKILL_NODES[id];
    const b = n && SKILL_BRANCHES.find((x) => x.id === n.branch);
    return n ? `${b?.glyph || ''} ${n.name}` : '✓';
  }

  function perkSummary(type) {
    const ranks = SKILL_BRANCHES.map((b) => ({ b, r: machineBranchRank(state, type, b.id) }));
    const any = ranks.some((x) => x.r) || skillOwned(state, type, 'mastery');
    if (!any) return el('div.bvw-note', 'Each tier-up lets you pick one perk: Power (more damage), Tempo (faster) or Yield (more shards, ore and gems).');
    return el('div.bvw-note', 'Perks: ', ...ranks.filter((x) => x.r).map((x) => el('span', { style: { color: x.b.color, marginRight: '10px' } },
      `${x.b.glyph} ${x.b.name} ${'I'.repeat(x.r)}`)), skillOwned(state, type, 'mastery') ? el('span', { style: { color: '#ffd27a' } }, `★ ${SKILL_MASTERY[type]?.name}`) : null);
  }

  function tierCard(type, L, cost, chk, panel) {
    const mine = state.machines.some((m) => m.type === type);
    const goldOk = state.gold >= cost.gold, gemsOk = !cost.gems || ctx.actions.gemPoints(cost.gems.rarity) >= cost.gems.n;
    const needs = el('div.tx', `Costs ${cost.gold.toLocaleString('en-US')} gold `, goldOk ? '✓' : '✗', ' and ', costChip(cost.gems), gemsOk ? ' ✓' : ' ✗',
      !gemsOk ? el('span', ' — find raw gems in cracked veins, polish them in the Polishing Works for 3 points each.') : null);
    if (cost.mastery) {
      const M = SKILL_MASTERY[type];
      return el('div.bvw-tier', { dataset: { test: `workshop-mastery-${type}` } }, el('h4', `★ Mastery — ${M.name}`), el('div.tx', M.text), needs,
        el('button.bv-btn.gold', { disabled: !chk.ok || !mine, onclick: () => levelUp(type, panel) }, 'Master it'));
    }
    return el('div.bvw-tier', { dataset: { test: `workshop-tierup-${type}` } },
      el('h4', `★ Tier-up to Lv ${cost.to} — Mk ${MK[machineStage(cost.to) - 1]}`),
      el('div.tx', 'A tier-up rebuilds every machine of this type: more damage, a faster beat, new parts on the model. Pick one perk to go with it:'),
      needs,
      el('div.bvw-picks', ...SKILL_BRANCHES.map((b) => {
        const r = machineBranchRank(state, type, b.id);
        const node = SKILL_NODES[`${b.id}${Math.min(3, r + 1)}`];
        const full = r >= 3;
        return el('button.bvw-pick', { style: { '--bc': b.color }, dataset: { test: `workshop-pick-${type}-${b.id}` }, disabled: full || !chk.ok || !mine,
          title: full ? 'Already at its top rank' : chk.ok ? '' : chk.reason, onclick: () => levelUp(type, panel, b.id) },
        el('span.nm', `${b.glyph} ${b.name}: ${node.name}`), el('span.tx', node.text), el('span.rk', full ? 'max rank' : `rank ${r + 1} of 3`));
      })));
  }

  function partSocket(type, panel) {
    const open = ctx.actions.partSocketOpen(type);
    const uid = state.machineParts?.[type];
    const card = uid != null ? state.cards.find((c) => c.uid === uid) : null;
    if (!open) return el('div.bvw-socket', el('div.sl', '⚙'), el('div.tx', el('b', 'Opens at Lv 10. '), 'Machine cards (any card with a machine effect — Overclock, Grease Can, Steam Valve, Clockwork Heart…) slot in here and boost every machine of this type.'));
    if (card) {
      const def = CARDS[card.id];
      return el('div.bvw-socket.full', el('div.sl', def.glyph || '⚙'),
        el('div.tx', el('b', `${def.name} L${card.level}`), ' — ', def.text(def.levels[card.level - 1] || {})),
        el('button.bv-btn', { dataset: { test: `workshop-unsocket-${type}` }, onclick: () => { const r = ctx.actions.unsocketPart(type); if (!r.ok) ctx.ui.toast(r.reason, 'bad'); panel.rerender(); } }, 'Take out'));
    }
    const parts = state.cards.filter((c) => cardIsPart(c.id) && !ctx.actions.socketOf(c.uid));
    if (!parts.length) return el('div.bvw-socket', el('div.sl', '⚙'), el('div.tx', el('b', 'Empty socket. '), 'Machine cards from chests (any card with a machine effect — Overclock, Grease Can, Steam Valve, Clockwork Heart…) slot in here.'));
    return el('div.bvw-socket', el('div.sl', '⚙'), el('div.tx', el('b', 'Empty socket — '), 'pick a machine card to slot in:'),
      el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, ...parts.map((c) => el('button.bv-btn.good', {
        dataset: { test: `workshop-socket-${type}-${c.id}` },
        onclick: () => { const r = ctx.actions.socketPart(type, c.uid); if (!r.ok) ctx.ui.toast(r.reason, 'bad'); else ctx.ui.toast(`${CARDS[c.id].name} slotted into your ${MACHINES[type].name}s`, 'good'); panel.rerender(); },
      }, `${CARDS[c.id].glyph || ''} ${CARDS[c.id].name} L${c.level}`))));
  }

  function buyRow(type, panel) {
    const def = MACHINES[type];
    const free = LAYOUT.pads.map((_, i) => i).filter((i) => padBuilt(i, state) && !ctx.actions.machineOnPad(i));
    const pad = padTarget != null && free.includes(padTarget) ? padTarget : free[0];
    const stock = state.machineStock.filter((t) => t === type).length;
    const short = def.cost - state.gold;
    const act = pad == null
      ? el('span.bve-hint', 'Every pad is taken — build another pad site (stakes in the ground) to add more machines.')
      : stock
        ? el('button.bv-btn.good', { dataset: { test: `workshop-place-${type}` }, onclick: () => place(type, pad, panel) }, `Place on ${padName(pad)}`)
        : el('button.bv-btn.gold', { dataset: { test: `workshop-buy-${type}` }, disabled: short > 0, title: short > 0 ? `Need ${short} more gold` : '',
          onclick: () => buy(type, pad, panel) }, `Buy & place on ${padName(pad)}`, el('span.bve-btn-cost', `${def.cost.toLocaleString('en-US')}g`));
    return el('div.bvw-row', el('div', { style: { fontSize: '26px', textAlign: 'center' } }, '+'),
      el('div', el('div.nm', state.machines.some((m) => m.type === type) ? `Another ${def.name}` : `Your first ${def.name}`),
        el('div.sub', short > 0 && !stock && pad != null ? `Need ${short.toLocaleString('en-US')} more gold` : `It arrives at your ${def.name} level (Lv ${machineTypeLevel(state, type)}).`),
        pad != null && synergyPreviewText(state, type, pad) ? el('div.bve-syn-prev', `🔗 On ${padName(pad).split(' · ')[0]}: ${synergyPreviewText(state, type, pad)}`) : null),
      el('div.acts', act));
  }

  function buy(type, pad, panel) {
    const r = ctx.actions.buyAndPlace(type, pad);
    if (!r.ok) { ctx.ui.toast(r.reason || 'Cannot buy', 'bad'); return; }
    ctx.ui.toast(`${MACHINES[type].name} bought — it's dropping onto ${padName(pad)}!`, 'good', 2800);
    padTarget = null;
    panel.rerender();
  }
  function place(type, pad, panel) {
    const r = ctx.actions.placeMachine(type, pad);
    if (!r.ok) { ctx.ui.toast(r.reason || 'Cannot place', 'bad'); return; }
    ctx.ui.toast(`${MACHINES[type].name} placed on ${padName(pad)}`, 'good');
    padTarget = null;
    panel.rerender();
  }
  function levelUp(type, panel, branch) {
    const r = ctx.actions.levelUpMachineType(type, branch ? { branch } : {});
    if (!r.ok) { ctx.ui.toast(r.reason || 'Cannot level up', 'bad'); return; }
    const def = MACHINES[type];
    if (r.mastery) ctx.ui.toast(`★ ${def.name} MASTERED — ${SKILL_MASTERY[type]?.name}!`, 'gold', 3600);
    else if (r.tierUp) ctx.ui.toast(`★ Tier-up! Every ${def.name} is now Mk ${MK[machineStage(r.level) - 1]} (Lv ${r.level}) — ${SKILL_NODES[r.pick]?.name}`, 'gold', 3600);
    else ctx.ui.toast(`${def.name}s → Lv ${r.level}`, 'good', 1400);
    try { ctx.audio?.play?.(r.tierUp || r.mastery ? 'fanfare' : 'upgrade'); } catch { /* optional */ }
    panel?.rerender?.();
  }
  function levelMany(type, panel) {
    const r = ctx.actions.levelUpMachineTypeMany(type, 10);
    if (!r.ok) { ctx.ui.toast('Not enough gold', 'bad'); return; }
    ctx.ui.toast(`${MACHINES[type].name}s → Lv ${r.level} (${r.levels} levels for ${r.gold.toLocaleString('en-US')}g)`, 'good', 2000);
    try { ctx.audio?.play?.('upgrade'); } catch { /* optional */ }
    panel?.rerender?.();
  }

  // ---- the pickaxe tab (gem skill tree + charms)
  function renderPickaxe(wrap, panel) {
    const type = 'pickaxe';
    const head = el('div.bvw-head', el('div', { html: PICK_ART }),
      el('div.t', el('b', 'Your Pickaxe'), el('br'), 'Skills here make your own swings stronger, faster and luckier — whichever pickaxe you hold.'));
    const grid = el('div.bvw-grid', ...SKILL_BRANCHES.map((b) => el('div.bvw-col', { style: { '--bc': b.color } },
      el('h4', `${b.glyph} ${b.name}`),
      ...[1, 2, 3].map((tier) => { const id = `${b.id}${tier}`; return nodeCard(type, id, nodeOf(type, id), b, panel); }))));
    const M = masteryOf(type);
    const mOwned = skillOwned(state, type, 'mastery');
    const mChk = ctx.actions.canBuySkill(type, 'mastery');
    const mastery = el(`div.bvw-mastery${mOwned ? '.owned' : ''}`, { dataset: { test: `skill-${type}-mastery` } },
      el('div', el('div.nm', `★ Mastery: ${M.name}`), el('div.tx', M.text, mOwned ? '' : ' · unlocks after any two tier-3 skills')),
      mOwned ? el('span.ok', '✓ mastered') : el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, costChip(skillCost('mastery')),
        el('button.bv-btn.good', { disabled: !mChk.ok, title: mChk.ok ? '' : mChk.reason, onclick: () => learn(type, 'mastery', panel) }, 'Master')));
    const gemsHint = el('div.bvw-note', 'Find raw gems in cracked ore veins (and with a Gem Sifter); polish them in the Polishing Works for 3 points each.');
    wrap.append(gemPointsRow(), head, grid, mastery, charmShelf(panel), gemsHint);
  }

  /** Pickaxe charms: buy once with gem points, wear one at a time (it dangles under the pick head). */
  function charmShelf(panel) {
    const st = state.charms || { owned: [], worn: null };
    const act = (fn, okMsg) => {
      const r = fn();
      if (!r?.ok) { ctx.ui?.toast?.(r?.reason || 'Not possible', 'bad'); return; }
      if (okMsg) ctx.ui?.toast?.(okMsg, 'gold', 2600);
      try { ctx.audio?.play?.('equip'); } catch { /* optional */ }
      panel.rerender();
    };
    return el('div.bvw-charms',
      el('h4', '✦ Charms'),
      el('div.sub', 'Tie one under your pick head — it swings as you work and gives a small perk while worn. Buy once, swap any time.'),
      el('div.bvw-charm-row', ...CHARMS.map((c) => {
        const owned = st.owned.includes(c.id), worn = st.worn === c.id;
        const can = ctx.actions.gemPoints(c.cost.rarity) >= c.cost.n;
        return el(`div.bvw-charm${owned ? '.owned' : ''}${worn ? '.worn' : ''}`, { dataset: { test: `charm-${c.id}` } },
          el('div.ic', { html: CHARM_ART[c.id] || '' }),
          el('div.nm', c.name), el('div.tx', c.text),
          worn ? el('div.on', '✓ wearing')
            : owned ? null : costChip(c.cost),
          worn ? el('button.bv-btn', { onclick: () => act(() => ctx.actions.wearCharm(null)) }, 'Take off')
            : owned ? el('button.bv-btn.good', { onclick: () => act(() => ctx.actions.wearCharm(c.id), `${c.name} tied on`) }, 'Wear')
            : el('button.bv-btn.good', { disabled: !can, title: can ? '' : `Needs ${c.cost.n} ${c.cost.rarity} gem points`,
              onclick: () => act(() => ctx.actions.buyCharm(c.id), `${c.name} — ${c.text}`) }, 'Buy'));
      })));
  }

  const subtitle = () => (current === 'overview' ? 'The only place machines get stronger: buy, level up, tier-up, parts'
    : current === 'pickaxe' ? 'Your Pickaxe · gem-paid skills for your own swings'
      : `${MACHINES[current].name} · Lv ${machineTypeLevel(state, current)} of ${MACHINE_MAX_LEVEL} — every ${MACHINES[current].name} shares this level`);
  function open(type, opts = {}) {
    padTarget = Number.isInteger(opts.pad) ? opts.pad : null;
    current = MACHINES[type] || type === 'pickaxe' || type === 'overview' ? type : 'overview';
    if (current === 'overview' && padTarget != null) current = bestTypeFor();
    ctx.ui.openPanel({
      id: 'workshop', title: 'Machine Workshop', subtitle: subtitle(), accent: '#ffb52e', wide: true,
      refreshOn: ['gems:changed', 'skill:learned', 'machine:placed', 'machine:leveled', 'part:socketed', 'cards:changed', 'charm:worn'],
      render,
    });
  }
  const isOpen = () => ctx.ui.currentPanel?.()?.id === 'workshop';
  const currentTab = () => (isOpen() ? current : null);
  // the gem list in a skill's cost tooltip names real gems so it reads concretely
  void GEMS;

  // ------------------------------------------------------------------ the bench in the mine
  const W = LAYOUT.workshop;
  const group = new THREE.Group();
  group.name = 'machine-workshop';
  group.position.set(W.x, 0, W.z);
  group.rotation.y = W.facing;
  const body = new THREE.Group(); // procedural stand-in until the Blender bench loads
  {
    const wood = new THREE.MeshStandardMaterial({ color: '#7a5232', roughness: 0.8 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.09, 0.85), wood); top.position.y = 0.86;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.36, 0.04), wood); board.position.set(0, 1.66, -0.44);
    const bp = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.08), new THREE.MeshStandardMaterial({ color: '#1d5cb0', roughness: 0.8 }));
    bp.position.set(-0.44, 1.62, -0.415);
    body.add(top, board, bp);
    for (const x of [-0.92, 0.92]) for (const z of [-0.32, 0.32]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.82, 0.1), wood); l.position.set(x, 0.41, z); body.add(l); }
  }
  group.add(body);
  // painted sign standing on the gantry crossbar
  const st = signTextures('MACHINE WORKSHOP', { sub: 'skill trees · paid with gems', color: '#ffb52e', glyph: '✦' });
  const signW = 1.5, signH = signW / st.aspect;
  const signMat = new THREE.MeshStandardMaterial({ name: 'Sign', map: st.map, emissiveMap: st.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.85, roughness: 0.8 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.05), [signMat.clone(), signMat.clone(), signMat.clone(), signMat.clone(), signMat, signMat.clone()]);
  for (let i = 0; i < 6; i++) if (i !== 4) { sign.material[i].map = null; sign.material[i].emissiveMap = null; sign.material[i].color.set('#3a2213'); sign.material[i].emissiveIntensity = 0; }
  sign.position.set(0, 2.79 + signH / 2, -0.48);
  group.add(sign);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  sign.castShadow = false;
  ctx.scene.add(group);
  ctx.addCollider?.({ x: W.x + Math.sin(W.facing) * -0.05, z: W.z + Math.cos(W.facing) * -0.05, r: 1.05 });
  // the blueprint's gems: own copies of their glow materials so nothing else that shares them pulses too
  const glow = { nodes: [], star: [] };
  ctx.assets?.swapIn?.('workshop_bench', body)?.then?.((ok) => {
    if (!ok) return;
    const seen = new Map();
    body.traverse((o) => {
      if (!o.isMesh) return;
      const mats = [].concat(o.material);
      const next = mats.map((m) => {
        const n = m?.name || '';
        if (!/^Emissive_(Ruby|Sapphire|Emerald|Amber)/.test(n)) return m;
        if (!seen.has(m)) {
          const c = m.clone();
          c.userData.baseEI = c.emissiveIntensity ?? 1;
          seen.set(m, c);
          (n.startsWith('Emissive_Amber') ? glow.star : glow.nodes).push(c);
        }
        return seen.get(m);
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
  })?.catch?.(() => {});

  /** Skills you could buy right now, over the machine types you own (mastery counted separately). */
  function readiness() {
    let nodes = 0, mastery = 0, levels = 0;
    for (const id of Object.keys(SKILL_NODES)) if (ctx.actions.canBuySkill('pickaxe', id)?.ok) nodes++;
    if (ctx.actions.canBuySkill('pickaxe', 'mastery')?.ok) mastery++;
    for (const t of new Set(state.machines.map((m) => m.type))) {
      const c = ctx.actions.canLevelMachineType(t);
      if (c.ok) { if (c.cost.tierUp || c.cost.mastery) mastery++; else levels++; }
    }
    return { nodes: nodes + levels, mastery, levels, any: nodes + levels + mastery };
  }
  let ready = { nodes: 0, mastery: 0, any: 0 };
  let readyT = 0, t = 0;

  function start() {
    ctx.interact.register({
      id: 'workshop',
      position: new THREE.Vector3(W.x, 1.0, W.z),
      radius: 3.0,
      prompt: () => (ready.mastery ? 'Machine Workshop — a tier-up is ready!' : ready.levels ? 'Machine Workshop — your machines can level up' : ready.any ? 'Machine Workshop — a pickaxe skill is ready' : 'Machine Workshop — buy, level up and tier-up your machines'),
      onInteract: () => open(),
    });
  }

  function update(dt) {
    t += dt;
    readyT -= dt;
    if (readyT <= 0) { readyT = 0.5; try { ready = readiness(); } catch { /* actions not ready */ } }
    if ((ctx.zones?.current ?? 'mine') !== 'mine') return;
    const k = ready.nodes ? 0.5 + 0.5 * Math.sin(t * 3.0) : 0;
    for (const m of glow.nodes) m.emissiveIntensity = m.userData.baseEI * (0.75 + 0.9 * k);
    const ks = ready.mastery ? 0.5 + 0.5 * Math.sin(t * 4.2) : 0.25 + 0.1 * Math.sin(t * 1.3);
    for (const m of glow.star) m.emissiveIntensity = m.userData.baseEI * (0.6 + 1.6 * ks);
  }

  return { open, start, update, ready: () => ready.any, readyInfo: () => ready, isOpen, currentTab, object3D: group };
}
