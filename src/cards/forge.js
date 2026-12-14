// BEDROCK VAULT — the Forge station: upgrade cards with ore shards. OWNER: agent 3 (cards & forge).
// The forge 3D model is built by agent 5 (world/) at LAYOUT.forge; this module owns the interaction + panel.
//
//   ctx.forge.open()          open the forge panel (also on E at the forge)
//   ctx.forge.select(uid)     select a card in the open panel
//
// Panel: card list (left, forge-select-<uid>) · selected card large with a NOW → NEXT comparison that highlights
// exactly what changes, the shard cost (have / need) and a big FORGE button (forge-upgrade). Forging is applied
// synchronously on click (ctx.actions.upgradeCard → card:upgraded, which agent 5 turns into the anvil flare + sound);
// the panel plays the hammer strike, sparks, rarity flare and the level-pip fill right after.

import * as THREE from 'three';
import { el, injectStyle, fmt } from '../ui/dom.js';
import { CARDS, RARITIES, LAYOUT, MAX_CARD_LEVEL, VEINS_PER_LAYER, cardUpgradeCost, cardText } from '../core/data.js';
import { cardElement, artURL, richTextNodes, setVars, RARITY_STYLE } from './cardArt.js';
import { compareCardLevels, cardStats } from './effects.js';
import { diffWords } from './textDiff.js';

const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
const IMPACT_MS = 120;

/** Extra callouts for levels that unlock something qualitatively new. */
const UNLOCK_CALLOUTS = {
  veinShatter: () => `Weak-spot hits SHATTER AN ENTIRE VEIN — ¼ of the layer's HP (1 of ${VEINS_PER_LAYER} veins) in one blow.`,
};

const HAMMER_SVG = `<svg viewBox="0 0 60 200" width="60" height="200" aria-hidden="true">
<defs>
  <linearGradient id="bvfh-wood" x1="0" x2="1"><stop offset="0" stop-color="#2e1a0b"/><stop offset=".4" stop-color="#9a6633"/><stop offset=".7" stop-color="#6c4320"/><stop offset="1" stop-color="#25150a"/></linearGradient>
  <linearGradient id="bvfh-steel" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".35" stop-color="#aab3bb"/><stop offset=".7" stop-color="#555d65"/><stop offset="1" stop-color="#23272b"/></linearGradient>
</defs>
<rect x="25" y="40" width="10" height="156" rx="4" fill="url(#bvfh-wood)" stroke="#120a04" stroke-width="1.5"/>
<rect x="23" y="150" width="14" height="40" rx="3" fill="#2c1d13"/>
<g stroke="#b48a5a" stroke-width="1.2" opacity=".6"><path d="M23 156 L37 152"/><path d="M23 164 L37 160"/><path d="M23 172 L37 168"/><path d="M23 180 L37 176"/></g>
<rect class="head" x="2" y="8" width="56" height="38" rx="5" fill="url(#bvfh-steel)" stroke="#0e1013" stroke-width="2"/>
<rect x="2" y="8" width="8" height="38" rx="3" fill="#2a2f35"/>
<rect x="50" y="8" width="8" height="38" rx="3" fill="#2a2f35"/>
<rect x="12" y="11" width="36" height="4" rx="2" fill="#fff" opacity=".55"/>
</svg>`;

const CSS = `
.bv-forge { display: grid; grid-template-columns: 300px 1fr; gap: 14px; height: min(560px, calc(88vh - 140px)); min-height: 420px; }
.bv-forge-left { display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.bv-forge-shards { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 8px; border: 1px solid rgba(127,212,255,0.25);
  background: linear-gradient(90deg, rgba(127,212,255,0.12), rgba(127,212,255,0.02)); }
.bv-forge-shards .gem { width: 14px; height: 14px; transform: rotate(45deg); background: linear-gradient(135deg, #e6f8ff, #7fd4ff 50%, #2a7fb0); box-shadow: 0 0 10px rgba(127,212,255,0.8); }
.bv-forge-shards .n { font-size: 22px; font-weight: 800; color: var(--bv-shard); font-variant-numeric: tabular-nums; }
.bv-forge-shards .l { font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bv-forge-shards .r { margin-left: auto; font-size: 12px; color: var(--bv-good); }
.bv-forge-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 4px; min-height: 0; }
.bv-forge-row { pointer-events: auto; display: grid; grid-template-columns: 42px 1fr auto; gap: 10px; align-items: center; padding: 7px 10px 7px 8px; text-align: left;
  border: 1px solid rgba(255,255,255,0.07); background: rgba(255,255,255,0.025); border-radius: 8px; cursor: pointer; font: inherit; color: inherit; transition: background 0.12s, border-color 0.12s; }
.bv-forge-row:hover { background: rgba(255,255,255,0.06); }
.bv-forge-row.sel { border-color: var(--rc); background: linear-gradient(90deg, color-mix(in srgb, var(--rc) 22%, transparent), rgba(255,255,255,0.02)); box-shadow: inset 3px 0 0 var(--rc); }
.bv-forge-thumb { width: 42px; height: 58px; border-radius: 5px; background: #120f0c center / cover no-repeat; box-shadow: 0 0 0 2px var(--rc), 0 2px 6px rgba(0,0,0,0.6); }
.bv-forge-row .nm { font-weight: 700; font-size: 14.5px; line-height: 1.15; }
.bv-forge-row .sub { font-size: 12px; color: var(--bv-muted); margin-top: 3px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.bv-forge-row .pp { color: var(--rc-hi); letter-spacing: 1px; font-size: 11px; }
.bv-forge-row .eq { font-size: 9.5px; font-weight: 800; letter-spacing: 0.12em; padding: 1px 6px; border-radius: 8px; background: #2fbf6a; color: #04210f; }
.bv-forge-row .cost { font-size: 13px; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bv-forge-row .cost.ok { color: var(--bv-shard); } .bv-forge-row .cost.no { color: #7d7369; } .bv-forge-row .cost.max { color: var(--bv-gold); font-size: 11px; letter-spacing: 0.12em; }
.bv-forge-empty { padding: 20px; color: var(--bv-muted); text-align: center; border: 1px dashed rgba(255,255,255,0.12); border-radius: 10px; }

.bv-forge-detail { position: relative; display: grid; grid-template-columns: auto 1fr; gap: 20px; padding: 14px 16px; border-radius: 10px; overflow: hidden; min-height: 0;
  border: 1px solid rgba(255,122,47,0.22);
  background: radial-gradient(ellipse at 22% 55%, rgba(255,110,30,0.16), transparent 55%), linear-gradient(180deg, rgba(0,0,0,0.2), rgba(0,0,0,0.4)); }
.bv-forge-stage { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 0 34px 0 6px; }
.bv-forge-cardbox { position: relative; z-index: 2; }
.bv-forge-cardbox .bv-card.lg { font-size: 15px; }
.bv-forge-anvil { position: absolute; left: 50%; bottom: 34px; width: 250px; height: 60px; margin-left: -125px; z-index: 0; border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(255,120,40,0.35), transparent 70%); filter: blur(4px); }
.bv-forge-hammer { position: absolute; z-index: 4; right: -14px; top: 44%; width: 60px; height: 200px; margin-top: -170px; transform-origin: 30px 190px;
  transform: rotate(22deg); opacity: 0; pointer-events: none; filter: drop-shadow(0 6px 8px rgba(0,0,0,0.7)); }
.bv-forge-hammer.strike { animation: bv-hammer 0.62s cubic-bezier(.3,.1,.3,1) both; }
@keyframes bv-hammer { 0% { transform: rotate(26deg); opacity: 0; } 8% { opacity: 1; transform: rotate(30deg); }
  19% { transform: rotate(-46deg); } 27% { transform: rotate(-38deg); } 70% { transform: rotate(-30deg); opacity: 1; } 100% { transform: rotate(20deg); opacity: 0; } }
.bv-forge-flare { position: absolute; z-index: 1; left: 50%; top: 42%; width: 340px; height: 340px; margin: -170px 0 0 -170px; border-radius: 50%; pointer-events: none; opacity: 0;
  background: radial-gradient(circle, color-mix(in srgb, var(--flare, #ffb347) 85%, white) 0%, color-mix(in srgb, var(--flare, #ffb347) 55%, transparent) 30%, transparent 68%); }
.bv-forge-flare.go { animation: bv-flare 0.9s ease-out both; }
@keyframes bv-flare { 0% { transform: scale(0.3); opacity: 1; } 100% { transform: scale(1.7); opacity: 0; } }
.bv-forge-stamp { position: absolute; z-index: 5; left: 50%; top: 40%; transform: translate(-50%, -50%); pointer-events: none; opacity: 0; white-space: nowrap;
  font-size: 28px; font-weight: 900; letter-spacing: 0.12em; color: #fff; text-shadow: 0 0 18px var(--flare, #ffb347), 0 3px 0 #000; }
.bv-forge-stamp.go { animation: bv-stamp 1.3s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes bv-stamp { 0% { transform: translate(-50%, -50%) scale(2.4); opacity: 0; } 18% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
  75% { opacity: 1; transform: translate(-50%, -62%) scale(1); } 100% { opacity: 0; transform: translate(-50%, -80%) scale(0.96); } }
.bv-forge-cardbox.hit { animation: bv-card-hit 0.5s ease-out both; }
@keyframes bv-card-hit { 0% { transform: translate(0, 7px) scale(0.97); filter: brightness(2.6) saturate(1.4); }
  20% { transform: translate(-5px, -2px) scale(1.03); } 40% { transform: translate(4px, 1px); filter: brightness(1.5); } 60% { transform: translate(-2px, 0); } 100% { transform: none; filter: none; } }
.bv-forge-track { display: flex; align-items: center; gap: 6px; z-index: 2; }
.bv-forge-track .st { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 34px; }
.bv-forge-track .pip { width: 16px; height: 16px; transform: rotate(45deg); border: 2px solid var(--rc-hi); background: rgba(0,0,0,0.6); box-sizing: border-box; }
.bv-forge-track .on .pip { background: linear-gradient(135deg, #fff, var(--rc-hi) 45%, var(--rc)); box-shadow: 0 0 12px var(--rc); }
.bv-forge-track .lv { font-size: 10px; letter-spacing: 0.16em; color: var(--bv-muted); }
.bv-forge-track .on .lv { color: var(--rc-hi); }
.bv-forge-track .ln { width: 38px; height: 2px; background: rgba(255,255,255,0.14); position: relative; top: -8px; }
.bv-forge-track .ln.on { background: var(--rc-hi); box-shadow: 0 0 6px var(--rc); }
.bv-forge-track .ln span { position: absolute; left: 50%; top: 5px; transform: translateX(-50%); font-size: 10px; color: var(--bv-shard); white-space: nowrap; }
.bv-forge-track .ln.on span { color: var(--bv-muted); text-decoration: line-through; }

.bv-forge-cmp { display: flex; flex-direction: column; gap: 9px; min-width: 0; overflow-y: auto; padding-right: 2px; z-index: 2; }
.bv-forge-title { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.bv-forge-title h3 { margin: 0; font-size: 23px; letter-spacing: 0.04em; color: #fff4e6; }
.bv-forge-title .rar { font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--rc-hi); }
.bv-forge-title .step { margin-left: auto; font-size: 13px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--bv-muted); }
.bv-forge-title .step b { color: var(--bv-good); }
.bv-forge-cols { display: grid; grid-template-columns: 1fr 34px 1fr; gap: 0; align-items: stretch; }
.bv-forge-col { padding: 8px 11px; border-radius: 8px; background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.07); font-size: 13.5px; line-height: 1.36; }
.bv-forge-col .h { font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--bv-muted); margin-bottom: 5px; }
.bv-forge-col .h b { color: var(--bv-text); }
.bv-forge-col.now { color: rgba(239,230,218,0.75); }
.bv-forge-col.now b { color: #ffb0a3; text-decoration: line-through; text-decoration-color: rgba(255,107,90,0.55); font-weight: 700; }
.bv-forge-col.next { border-color: rgba(110,227,154,0.4); background: linear-gradient(180deg, rgba(110,227,154,0.1), rgba(110,227,154,0.03)); }
.bv-forge-col.next .h { color: var(--bv-good); }
.bv-forge-col.next b { color: #7dffae; font-weight: 800; text-shadow: 0 0 10px rgba(110,255,170,0.45); }
.bv-forge-arrow { display: flex; align-items: center; justify-content: center; font-size: 22px; color: var(--bv-good); text-shadow: 0 0 10px rgba(110,227,154,0.6); }
.bv-forge-stats { width: 100%; border-collapse: collapse; font-size: 14px; }
.bv-forge-stats td { padding: 4px 8px; border-bottom: 1px solid rgba(255,255,255,0.06); font-variant-numeric: tabular-nums; }
.bv-forge-stats td.k { color: var(--bv-muted); }
.bv-forge-stats td.a { text-align: right; color: rgba(239,230,218,0.7); width: 22%; }
.bv-forge-stats td.ar { text-align: center; width: 30px; color: rgba(255,255,255,0.25); }
.bv-forge-stats td.b { text-align: left; width: 30%; font-weight: 700; }
.bv-forge-stats tr.ch td.a { color: #ffb0a3; }
.bv-forge-stats tr.ch td.ar { color: var(--bv-good); }
.bv-forge-stats tr.ch td.b { color: #7dffae; text-shadow: 0 0 10px rgba(110,255,170,0.4); }
.bv-forge-stats tr.ch td.b::after { content: ' ▲'; font-size: 11px; }
.bv-forge-stats tr.same td.b { color: rgba(239,230,218,0.6); font-weight: 400; }
.bv-forge-callout { display: flex; gap: 10px; align-items: center; padding: 8px 12px; border-radius: 8px; font-size: 13px; line-height: 1.35;
  border: 1px solid rgba(255,210,94,0.5); background: linear-gradient(90deg, rgba(255,210,94,0.18), rgba(255,210,94,0.04)); color: #ffeab0;
  animation: bv-callout 1.8s ease-in-out infinite; }
.bv-forge-callout .ic { font-size: 22px; color: var(--bv-gold); text-shadow: 0 0 12px rgba(255,210,94,0.9); }
.bv-forge-callout b { color: #fff; }
@keyframes bv-callout { 50% { box-shadow: 0 0 18px rgba(255,210,94,0.35); } }
.bv-forge-buy { display: grid; grid-template-columns: 1fr auto; gap: 12px; align-items: center; margin-top: auto; padding-top: 4px; }
.bv-forge-cost { display: flex; flex-direction: column; gap: 6px; }
.bv-forge-cost .line { display: flex; align-items: baseline; gap: 8px; font-size: 13px; color: var(--bv-muted); white-space: nowrap; }
.bv-forge-cost .line .k { font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; }
.bv-forge-cost .line b { font-size: 20px; color: var(--bv-shard); font-variant-numeric: tabular-nums; }
.bv-forge-cost .line .have { margin-left: auto; font-variant-numeric: tabular-nums; }
.bv-forge-cost .line .have.ok { color: var(--bv-good); } .bv-forge-cost .line .have.no { color: var(--bv-bad); }
.bv-forge-cost .bar { height: 8px; border-radius: 4px; background: rgba(255,255,255,0.08); overflow: hidden; }
.bv-forge-cost .bar i { display: block; height: 100%; background: linear-gradient(90deg, #2a7fb0, #7fd4ff); box-shadow: 0 0 10px rgba(127,212,255,0.6); transition: width 0.25s; }
.bv-forge-cost .bar.full i { background: linear-gradient(90deg, #2fbf6a, #7dffae); }
.bv-forge-cost .why { font-size: 12.5px; color: #ffb0a3; min-height: 16px; }
.bv-forge-cost .why.ok { color: var(--bv-good); }
.bv-forge-go { pointer-events: auto; position: relative; min-width: 200px; padding: 14px 24px; border-radius: 10px; cursor: pointer; font: inherit; font-size: 20px; font-weight: 900;
  letter-spacing: 0.18em; text-transform: uppercase; color: #2a1203; border: 2px solid #ffd08a;
  background: linear-gradient(180deg, #ffd08a 0%, #ff9a3c 45%, #e0601a 100%);
  box-shadow: 0 4px 0 #7a2e08, 0 8px 24px rgba(255,120,40,0.45), inset 0 1px 0 rgba(255,255,255,0.6); transition: transform 0.08s, box-shadow 0.08s, filter 0.15s; }
.bv-forge-go small { display: block; font-size: 12px; letter-spacing: 0.1em; font-weight: 800; opacity: 0.8; margin-top: 2px; }
.bv-forge-go:hover:not(:disabled) { filter: brightness(1.1); box-shadow: 0 4px 0 #7a2e08, 0 10px 32px rgba(255,140,60,0.7), inset 0 1px 0 rgba(255,255,255,0.6); }
.bv-forge-go:active:not(:disabled) { transform: translateY(3px); box-shadow: 0 1px 0 #7a2e08, 0 4px 14px rgba(255,120,40,0.45); }
.bv-forge-go:not(:disabled) { animation: bv-go-pulse 1.6s ease-in-out infinite; }
@keyframes bv-go-pulse { 50% { box-shadow: 0 4px 0 #7a2e08, 0 8px 34px rgba(255,150,60,0.75), inset 0 1px 0 rgba(255,255,255,0.6); } }
.bv-forge-go:disabled { cursor: not-allowed; color: #8d8276; border-color: rgba(255,255,255,0.15); background: linear-gradient(180deg, #3a332d, #26211d); box-shadow: 0 3px 0 #120f0c; }
.bv-forge-go.max:disabled { color: var(--bv-gold); border-color: rgba(255,210,94,0.5); background: linear-gradient(180deg, #3d3015, #241c0c); }
.bv-forge-go.shake { animation: bv-go-shake 0.35s ease-out; }
@keyframes bv-go-shake { 25% { transform: translateX(-6px); } 50% { transform: translateX(5px); } 75% { transform: translateX(-3px); } }
.bv-forge-maxed { padding: 14px; border-radius: 8px; text-align: center; border: 1px solid rgba(255,210,94,0.45);
  background: linear-gradient(180deg, rgba(255,210,94,0.14), rgba(255,210,94,0.03)); color: var(--bv-gold); }
.bv-forge-maxed .t { font-size: 22px; font-weight: 900; letter-spacing: 0.2em; }
.bv-forge-maxed .s { font-size: 13px; color: var(--bv-muted); margin-top: 4px; }
.bv-forge-fx { position: absolute; left: 0; top: 0; width: 100%; height: 100%; z-index: 6; pointer-events: none; }
`;

export function create(ctx) {
  injectStyle('forge', CSS);
  let selected = null;     // uid
  let panel = null;
  let refs = null;         // live DOM references of the open panel
  let offs = [];
  let forging = false;     // true while our own upgradeCard call runs (skip the echo rerender)
  let rafPending = 0;

  const findCard = (uid) => ctx.state.cards.find((c) => c.uid === uid) || null;
  const shards = () => ctx.state.shards;
  const canAfford = (card) => { const c = cardUpgradeCost(card); return c != null && shards() >= c; };

  function sortedCards() {
    const eq = (c) => ctx.actions.isEquipped(c.uid);
    const tier = (c) => (cardUpgradeCost(c) == null ? 3 : canAfford(c) ? 0 : 1);
    return [...ctx.state.cards].filter((c) => CARDS[c.id]).sort((a, b) =>
      (eq(b) - eq(a)) || (tier(a) - tier(b)) || (RARITY_RANK[CARDS[b.id].rarity] - RARITY_RANK[CARDS[a.id].rarity]) ||
      (b.level - a.level) || CARDS[a.id].name.localeCompare(CARDS[b.id].name) || (a.uid - b.uid));
  }

  /** Most useful upgrade: equipped & affordable, then equipped, then affordable, then anything below max. */
  function defaultSelection() {
    let best = null, bestScore = -Infinity;
    for (const c of ctx.state.cards) {
      if (!CARDS[c.id]) continue;
      const cost = cardUpgradeCost(c);
      let s = RARITY_RANK[CARDS[c.id].rarity] * 2 + c.level * 0.1;
      if (cost == null) s -= 1000;
      else {
        if (ctx.actions.isEquipped(c.uid)) s += 100;
        if (shards() >= cost) s += 60;
      }
      if (s > bestScore) { bestScore = s; best = c; }
    }
    return best?.uid ?? null;
  }

  // ------------------------------------------------------------------ list
  function rowView(card) {
    const def = CARDS[card.id];
    const cost = cardUpgradeCost(card);
    const pal = RARITY_STYLE[def.rarity];
    const eq = ctx.actions.isEquipped(card.uid);
    const costEl = el('span.cost', cost == null ? 'MAX' : `◆ ${cost}`);
    const row = el(`button.bv-forge-row${card.uid === selected ? '.sel' : ''}`, {
      'data-test': `forge-select-${card.uid}`, dataset: { uid: String(card.uid) },
      onclick: () => select(card.uid),
    },
    el('span.bv-forge-thumb', { style: { backgroundImage: `url("${artURL(card.id)}")` } }),
    el('span',
      el('div.nm', def.name),
      el('div.sub', el('span.pp', '◆'.repeat(card.level) + '◇'.repeat(MAX_CARD_LEVEL - card.level)), `Lv ${card.level}`, eq ? el('span.eq', 'EQUIPPED') : null)),
    costEl);
    setVars(row, { '--rc': RARITIES[def.rarity].color, '--rc-hi': pal.hi });
    refs.rows.set(card.uid, { row, costEl, card });
    return row;
  }

  function renderList() {
    refs.list.innerHTML = '';
    refs.rows = new Map();
    const cards = sortedCards();
    if (!cards.length) refs.list.appendChild(el('div.bv-forge-empty', 'No cards yet. Break the rock and open the vault chest.'));
    for (const c of cards) refs.list.appendChild(rowView(c));
  }

  // ------------------------------------------------------------------ detail
  function trackView(card) {
    const def = CARDS[card.id];
    const tr = el('div.bv-forge-track');
    for (let l = 1; l <= MAX_CARD_LEVEL; l++) {
      if (l > 1) {
        const cost = RARITIES[def.rarity].upgradeCost[l - 2];
        tr.appendChild(el(`div.ln${card.level >= l ? '.on' : ''}`, el('span', `◆${cost}`)));
      }
      tr.appendChild(el(`div.st${card.level >= l ? '.on' : ''}`, el('div.pip'), el('div.lv', `LV ${l}`)));
    }
    return tr;
  }

  function statsTable(rows) {
    const t = el('table.bv-forge-stats');
    for (const r of rows) {
      t.appendChild(el(`tr.${r.changed ? 'ch' : 'same'}`, el('td.k', r.label), el('td.a', r.now), el('td.ar', '→'), el('td.b', r.next)));
    }
    return t;
  }

  function cmpView(card) {
    const def = CARDS[card.id];
    const rar = RARITIES[def.rarity];
    const cost = cardUpgradeCost(card);
    const box = el('div.bv-forge-cmp');
    box.appendChild(el('div.bv-forge-title', el('h3', def.name), el('span.rar', rar.name),
      cost == null ? el('span.step', el('b', '★ MAX LEVEL')) : el('span.step', `Level ${card.level} → `, el('b', `${card.level + 1}`))));

    if (cost == null) {
      box.appendChild(el('div.bv-forge-col.next', el('div.h', 'At max level'), el('div', richTextNodes(cardText(card.id, card.level)))));
      const rows = cardStats(card.id, card.level);
      const t = el('table.bv-forge-stats');
      for (const r of rows) t.appendChild(el('tr.same', el('td.k', r.label), el('td.b', { style: { color: 'var(--bv-gold)', fontWeight: '700' } }, r.value)));
      box.appendChild(t);
      box.appendChild(el('div.bv-forge-maxed', el('div.t', '★ MAX LEVEL'), el('div.s', 'This card is fully forged. Equip it and let it work.')));
      const go = el('button.bv-forge-go.max', { 'data-test': 'forge-upgrade', disabled: true }, 'Maxed');
      refs.go = go; refs.why = null; refs.bar = null; refs.have = null;
      box.appendChild(el('div.bv-forge-buy', el('div'), go));
      return box;
    }

    const d = diffWords(cardText(card.id, card.level), cardText(card.id, card.level + 1));
    box.appendChild(el('div.bv-forge-cols',
      el('div.bv-forge-col.now', el('div.h', 'Now · ', el('b', `Lv ${card.level}`)), el('div', richTextNodes('', { changed: d.a }))),
      el('div.bv-forge-arrow', '➜'),
      el('div.bv-forge-col.next', el('div.h', 'Next · ', el('b', `Lv ${card.level + 1}`)), el('div', richTextNodes('', { changed: d.b })))));
    const rows = compareCardLevels(card.id, card.level) || [];
    box.appendChild(statsTable(rows));
    for (const r of rows) {
      if (r.added && UNLOCK_CALLOUTS[r.key]) {
        box.appendChild(el('div.bv-forge-callout', el('span.ic', '★'), el('span', el('b', 'MAX UNLOCK: '), UNLOCK_CALLOUTS[r.key]())));
      }
    }
    if (card.level + 1 === MAX_CARD_LEVEL && !rows.some((r) => r.added && UNLOCK_CALLOUTS[r.key])) {
      box.appendChild(el('div.bv-forge-callout', el('span.ic', '★'), el('span', el('b', 'Final level. '), 'This forge takes the card to its strongest form.')));
    }

    const have = el('span.have');
    const bar = el('div.bar', el('i'));
    const why = el('div.why');
    const go = el('button.bv-forge-go', { 'data-test': 'forge-upgrade', onclick: () => doForge() });
    box.appendChild(el('div.bv-forge-buy',
      el('div.bv-forge-cost',
        el('div.line', el('span.k', 'Cost'), el('b', `◆ ${cost}`), have),
        bar, why),
      go));
    refs.go = go; refs.why = why; refs.bar = bar; refs.have = have;
    return box;
  }

  function buildDetail() {
    refs.detail.innerHTML = '';
    const card = findCard(selected);
    if (!card) {
      refs.detail.appendChild(el('div.bv-forge-empty', { style: { gridColumn: '1 / -1', alignSelf: 'center' } },
        ctx.state.cards.length ? 'Pick a card on the left.' : 'Bring cards from the vault chests to forge them stronger.'));
      refs.go = null;
      return;
    }
    const stage = el('div.bv-forge-stage');
    refs.stage = stage;
    refs.cardbox = el('div.bv-forge-cardbox');
    refs.track = el('div');
    refs.hammer = el('div.bv-forge-hammer', { html: HAMMER_SVG });
    refs.flare = el('div.bv-forge-flare');
    refs.stamp = el('div.bv-forge-stamp');
    stage.append(el('div.bv-forge-anvil'), refs.flare, refs.cardbox, refs.hammer, refs.stamp, refs.track);
    refs.cmpHolder = el('div', { style: { display: 'flex', minWidth: '0', minHeight: '0' } });
    refs.detail.append(stage, refs.cmpHolder, refs.fx);
    fillDetail();
  }

  /** Swap the card, track and comparison in place (keeps hammer/flare/fx elements alive for their animations). */
  function fillDetail(popPip = null) {
    const card = findCard(selected);
    if (!card || !refs.cardbox) { buildDetail(); return; }
    const def = CARDS[card.id];
    setVars(refs.detail, { '--rc': RARITIES[def.rarity].color, '--rc-hi': RARITY_STYLE[def.rarity].hi, '--flare': RARITY_STYLE[def.rarity].hi });
    refs.cardbox.innerHTML = '';
    refs.cardbox.appendChild(cardElement(card, { size: 'lg', popPip, equipped: ctx.actions.isEquipped(card.uid) }));
    refs.track.replaceWith(refs.track = trackView(card));
    refs.cmpHolder.innerHTML = '';
    const cmp = cmpView(card);
    cmp.style.flex = '1';
    refs.cmpHolder.appendChild(cmp);
    refreshAffordability();
  }

  /** Cheap live update while shards tick up (machines keep mining while the panel is open). */
  function refreshAffordability() {
    if (!refs) return;
    rafPending = 0;
    const s = shards();
    refs.shardN.textContent = fmt.int(s);
    let ready = 0;
    for (const { costEl, card } of refs.rows.values()) {
      const cost = cardUpgradeCost(card);
      const cls = cost == null ? 'max' : s >= cost ? 'ok' : 'no';
      if (cls === 'ok') ready++;
      if (!costEl.classList.contains(cls)) { costEl.classList.remove('max', 'ok', 'no'); costEl.classList.add(cls); }
      costEl.textContent = cost == null ? 'MAX' : `◆ ${cost}`;
    }
    refs.ready.textContent = ready ? `${ready} upgrade${ready > 1 ? 's' : ''} ready` : '';
    const card = findCard(selected);
    if (!card || !refs.go) return;
    const cost = cardUpgradeCost(card);
    if (cost == null) {
      refs.go.disabled = true;
      refs.go.classList.add('max');
      refs.go.textContent = 'Maxed';
      if (refs.why) { refs.why.textContent = 'Already at max level.'; refs.why.className = 'why'; }
      return;
    }
    const ok = s >= cost;
    refs.go.disabled = !ok;
    refs.go.innerHTML = '';
    refs.go.append('⚒ Forge', el('small', `◆ ${cost} → LV ${card.level + 1}`));
    refs.have.textContent = `you have ◆ ${fmt.int(s)}`;
    refs.have.className = `have ${ok ? 'ok' : 'no'}`;
    refs.bar.classList.toggle('full', ok);
    refs.bar.firstChild.style.width = `${Math.min(100, (s / cost) * 100)}%`;
    refs.why.className = `why${ok ? ' ok' : ''}`;
    refs.why.textContent = ok ? 'Ready — strike the anvil!' : `Need ${fmt.int(Math.ceil(cost - s))} more ore shards — keep mining, or let your auto-miners work.`;
  }

  function scheduleRefresh() {
    if (rafPending) return;
    rafPending = requestAnimationFrame(refreshAffordability);
  }

  function select(uid) {
    if (!refs) return;
    selected = uid;
    for (const [u, { row }] of refs.rows) row.classList.toggle('sel', u === uid);
    buildDetail();
  }

  // ------------------------------------------------------------------ forging
  function doForge() {
    const card = findCard(selected);
    if (!card) return;
    const cost = cardUpgradeCost(card);
    if (cost == null) { ctx.ui.toast('Already at max level', 'bad'); return; }
    forging = true;
    let r;
    try { r = ctx.actions.upgradeCard(card.uid); } finally { forging = false; }
    if (!r.ok) {
      ctx.ui.toast(r.reason, 'bad');
      if (refs?.go) { refs.go.classList.remove('shake'); void refs.go.offsetWidth; refs.go.classList.add('shake'); }
      return;
    }
    refreshAffordability();
    const def = CARDS[card.id];
    // hammer comes down; the card refreshes on impact
    if (refs?.hammer) { refs.hammer.classList.remove('strike'); void refs.hammer.offsetWidth; refs.hammer.classList.add('strike'); }
    const uid = card.uid, level = r.level;
    setTimeout(() => {
      if (!refs || !ctx.ui.isPanelOpen('forge')) return;
      renderList();
      if (selected === uid) fillDetail(level); else buildDetail();
      impactFx(def.rarity, level);
    }, IMPACT_MS);
    const first = (compareCardLevels(card.id, level - 1) || []).find((x) => x.changed);
    ctx.ui.toast(`⚒ ${def.name} forged to LV ${level}${first ? ` · ${first.label} ${first.next}` : ''}`, 'good', 3000);
    if (level === MAX_CARD_LEVEL) ctx.ui.toast(`★ ${def.name} is MAX level`, 'gold', 3200);
  }

  function restart(node, cls) { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }

  function impactFx(rarity, level) {
    restart(refs.cardbox, 'hit');
    restart(refs.flare, 'go');
    refs.stamp.textContent = level >= MAX_CARD_LEVEL ? '★ MAX LEVEL' : `LEVEL ${level}!`;
    restart(refs.stamp, 'go');
    // sparks from where the hammer head lands
    const fxBox = refs.fx.getBoundingClientRect();
    const card = refs.cardbox.getBoundingClientRect();
    const x = card.left - fxBox.left + card.width * 0.72;
    const y = card.top - fxBox.top + card.height * 0.2;
    burst(x, y, RARITY_STYLE[rarity].hi, rarity === 'legendary' ? 1.6 : rarity === 'epic' ? 1.3 : 1);
    burst(card.left - fxBox.left + card.width * 0.5, card.top - fxBox.top + card.height * 0.5, RARITY_STYLE[rarity].hi, 0.5, true);
  }

  // ------------------------------------------------------------------ spark particles (2D canvas)
  const parts = [];
  let fxRaf = 0, fxLast = 0;
  function burst(x, y, tint, power = 1, ring = false) {
    const fx = refs?.fx;
    if (!fx) return;
    const w = fx.clientWidth, h = fx.clientHeight;
    if (fx.width !== w || fx.height !== h) { fx.width = w; fx.height = h; }
    const n = Math.round((ring ? 40 : 80) * power);
    for (let i = 0; i < n; i++) {
      const ember = ring || Math.random() < 0.25;
      const a = ring ? (i / n) * Math.PI * 2 : -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
      const sp = ring ? 180 + Math.random() * 120 : (260 + Math.random() * 620) * (ember ? 0.45 : 1);
      parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (ember ? 40 : 0),
        life: 0, max: ember ? 0.9 + Math.random() * 0.7 : 0.35 + Math.random() * 0.55,
        size: ember ? 2 + Math.random() * 2.5 : 1.2 + Math.random() * 1.6,
        color: ember ? tint : ['#fff6d8', '#ffd27a', '#ff9a3c', '#ff6a1a'][(Math.random() * 4) | 0],
        g: ember ? -60 : 1500, ember,
      });
    }
    if (!fxRaf) { fxLast = performance.now(); fxRaf = requestAnimationFrame(stepFx); }
  }

  function stepFx(now) {
    fxRaf = 0;
    const fx = refs?.fx;
    if (!fx) { parts.length = 0; return; }
    const dt = Math.max(0, Math.min(0.1, (now - fxLast) / 1000));
    fxLast = now;
    const g = fx.getContext('2d');
    g.clearRect(0, 0, fx.width, fx.height);
    g.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.vx *= 1 - 1.2 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = 1 - p.life / p.max;
      g.globalAlpha = Math.min(1, k * 1.4);
      if (p.ember) {
        g.fillStyle = p.color;
        g.shadowColor = p.color; g.shadowBlur = 8;
        g.beginPath(); g.arc(p.x, p.y, p.size * (0.5 + k * 0.5), 0, Math.PI * 2); g.fill();
        g.shadowBlur = 0;
      } else {
        g.strokeStyle = p.color; g.lineWidth = p.size; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022); g.stroke();
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    if (parts.length) fxRaf = requestAnimationFrame(stepFx);
    else g.clearRect(0, 0, fx.width, fx.height);
  }

  // ------------------------------------------------------------------ panel
  function render(body) {
    refs = { rows: new Map() };
    if (selected == null || !findCard(selected)) selected = defaultSelection();
    refs.shardN = el('span.n', '0');
    refs.ready = el('span.r');
    refs.list = el('div.bv-forge-list');
    refs.detail = el('div.bv-forge-detail');
    refs.fx = el('canvas.bv-forge-fx');
    const left = el('div.bv-forge-left',
      el('div.bv-forge-shards', el('span.gem'), refs.shardN, el('span.l', 'ore shards'), refs.ready),
      refs.list);
    body.appendChild(el('div.bv-forge', left, refs.detail));
    renderList();
    buildDetail();
    refreshAffordability();
  }

  function onCardsChanged() {
    if (forging || !refs || !ctx.ui.isPanelOpen('forge')) return;
    if (selected == null || !findCard(selected)) selected = defaultSelection();
    renderList();
    buildDetail();
  }

  function close() {
    offs.forEach((off) => off());
    offs = [];
    if (fxRaf) cancelAnimationFrame(fxRaf);
    fxRaf = 0;
    parts.length = 0;
    if (rafPending) cancelAnimationFrame(rafPending);
    rafPending = 0;
    refs = null;
    panel = null;
  }

  function open() {
    offs.forEach((off) => off());
    offs = [];
    panel = ctx.ui.openPanel({
      id: 'forge', title: 'The Forge', accent: '#ff7a2f', wide: true,
      subtitle: 'Spend ore shards to raise a card one level. Every level is shown before you pay.',
      footer: 'Ore shards come from every hit on the rock',
      render,
      onClose: close,
    });
    offs.push(ctx.events.on('shards:changed', scheduleRefresh));
    offs.push(ctx.events.on('cards:changed', onCardsChanged));
    return panel;
  }

  function start() {
    ctx.interact.register({
      id: 'forge',
      position: new THREE.Vector3(LAYOUT.forge.x, 1.0, LAYOUT.forge.z),
      radius: 3.4,
      prompt: () => {
        const n = ctx.cards?.upgradesReady?.() || 0;
        return n ? `Use the Forge — ${n} upgrade${n > 1 ? 's' : ''} ready` : 'Use the Forge';
      },
      onInteract: open,
    });
  }

  return { open, start, select: (uid) => select(uid) };
}
