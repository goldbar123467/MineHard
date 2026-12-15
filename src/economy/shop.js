// BEDROCK VAULT — the Sell Counter: sell cards for gold, buy and upgrade auto-miners. OWNER: agent 4 (economy).
// The counter 3D model is built by agent 5 (world) at LAYOUT.shop; this module owns the interaction + panel.
//
//   ctx.shop.open(tab?)   tab: 'sell' | 'gear' | 'buy' | 'upgrades' (defaults to the last tab used)
//
// Panel id 'shop'. Test hooks: sell-<uid>, confirm-yes, sell-dupes, buy-<type>, machine-upgrade-<uid>,
// shop-tab-<sell|gear|buy|upgrades>, gear-sell-<uid>, gear-sell-spares (Gear tab: pickaxes + weapons, gear agent). The "next goal" strip at the top carries buy-<type> / machine-upgrade-<uid> for the
// next sensible purchase on every tab where that button isn't already shown.

import * as THREE from 'three';
import { el, injectStyle } from '../ui/dom.js';
import {
  LAYOUT, CARDS, RARITIES, LEVEL_VALUE_MULT, MACHINES, MACHINE_ORDER, machinePerk,
  cardSellValue, machineUpgradeCost, machineUnlocked, machineUnlockText, layerDef, GEAR_SELL, gearSellValue,
} from '../core/data.js';
import { gearTile, sellConfirm, gearName } from '../gear/gearArt.js';
import { gearScore, rarityOf } from '../gear/gearLook.js';
import { cardElement } from '../cards/cardArt.js';
import {
  injectEconStyle, effectiveStats, statTable, bonusLine, machineArt, levelPips, padName, num,
  createGoldCounter, coinBurst, spendFloat, coinIcon, machineColor,
} from './econ.js';

const TABS = ['sell', 'gear', 'buy', 'upgrades', 'services', 'decor'];
const RARITY_ORDER = { legendary: 0, epic: 1, rare: 2, common: 3 };

const CSS = `
.bvs-top { display: grid; grid-template-columns: 190px 1fr 290px; gap: 14px; align-items: stretch; }
.bvs-box { background: rgba(255,255,255,0.025); border: 1px solid rgba(255,255,255,0.07); padding: 10px 14px; min-width: 0; }
.bvs-goal { display: grid; grid-template-columns: 1fr auto; gap: 4px 16px; align-items: center; }
.bvs-goal .lbl { font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--bv-muted); }
.bvs-goal .what { font-size: 16px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
.bvs-goal .what .sw { width: 10px; height: 10px; border-radius: 2px; flex: none; }
.bvs-goal .msg { font-size: 12px; color: var(--bv-muted); font-variant-numeric: tabular-nums; }
.bvs-goal .msg b { color: var(--bv-gold); }
.bvs-goal .bve-bar { grid-column: 1 / -1; height: 7px; }
.bvs-goal .bve-bar > i { transition: width 0.5s cubic-bezier(.2,.9,.3,1); }
.bvs-goal.ready { border-color: rgba(110,227,154,0.45); background: rgba(110,227,154,0.05); }
.bvs-goal.ready .bve-bar > i { background: linear-gradient(90deg, #3d9e63, var(--bv-good)); }
.bvs-goal.ready .msg { color: var(--bv-good); }
.bvs-goal .bv-btn { white-space: nowrap; }
.bvs-rig .head { display: flex; justify-content: space-between; align-items: baseline; }
.bvs-rig .lbl { font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--bv-muted); }
.bvs-rig .dps { font-size: 18px; font-weight: 800; color: var(--bv-shard); font-variant-numeric: tabular-nums; }
.bvs-rig .dps small { font-size: 11px; font-weight: 400; color: var(--bv-muted); margin-left: 3px; }
.bvs-rig .st { font-size: 12px; margin: 4px 0 6px; display: flex; align-items: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bvs-rig .bve-bar > i { background: linear-gradient(90deg, #7a4d1a, var(--bv-amber)); transition: width 0.15s linear; }
.bvs-rig .rk { display: flex; justify-content: space-between; font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--bv-muted); margin-bottom: 3px; font-variant-numeric: tabular-nums; }

.bve-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--bv-line); margin: 14px 0 14px; }
.bve-tab { pointer-events: auto; background: none; border: none; border-bottom: 3px solid transparent; color: var(--bv-muted); font: inherit; font-size: 14px;
  letter-spacing: 0.16em; text-transform: uppercase; padding: 9px 16px 7px; cursor: pointer; margin-bottom: -1px; display: inline-flex; align-items: center; gap: 8px; }
.bve-tab:hover { color: var(--bv-text); }
.bve-tab.on { color: var(--bv-text); border-bottom-color: var(--bv-gold); }
.bve-tab .n { min-width: 18px; padding: 1px 6px; border-radius: 9px; background: rgba(255,255,255,0.08); font-size: 11px; letter-spacing: 0; color: var(--bv-text); text-align: center; }
.bve-tab .n.hot { background: var(--bv-gold); color: #241605; font-weight: 700; }

.bvs-toolbar { display: flex; align-items: center; gap: 16px; margin-bottom: 14px; flex-wrap: wrap; }
.bvs-toolbar .bv-btn { padding: 9px 16px; }
.bvs-legend { margin-left: auto; font-size: 11px; color: var(--bv-muted); text-align: right; line-height: 1.5; }
.bvs-legend b { font-weight: 600; }
.bvs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 14px 12px; }
.bvs-tile { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 8px 6px 10px; border: 1px solid transparent; position: relative; }
.bvs-tile:hover { background: rgba(255,255,255,0.025); border-color: rgba(255,255,255,0.06); }
.bvs-tile.equipped { background: rgba(255,179,71,0.05); border-color: rgba(255,179,71,0.22); }
.bvs-tile.dupe .bv-card { box-shadow: 0 0 0 1px rgba(0,0,0,0.6), 0 6px 18px rgba(0,0,0,0.5), 0 0 0 3px rgba(255,210,94,0.25); }
.bvs-marks { display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; min-height: 19px; }
.bvs-worth { display: flex; align-items: baseline; gap: 6px; font-variant-numeric: tabular-nums; }
.bvs-worth .w { font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bvs-worth .g { font-size: 20px; font-weight: 800; color: var(--bv-gold); display: inline-flex; align-items: center; gap: 5px; }
.bvs-worth .g .bve-coin-ic { font-size: 15px; }
.bvs-tile .sellbtn { width: 130px; }
.bvs-tile.sold { animation: bvs-sold 0.3s ease-in forwards; }
@keyframes bvs-sold { to { opacity: 0; transform: translateY(-10px) scale(0.92); } }
.bvs-confirm { width: 140px; padding: 8px; background: rgba(255,107,90,0.08); border: 1px solid rgba(255,107,90,0.45); font-size: 12px; line-height: 1.35;
  display: flex; flex-direction: column; gap: 6px; text-align: center; animation: bv-fade 0.15s ease-out; }
.bvs-confirm .row { display: flex; gap: 6px; }
.bvs-confirm .bv-btn { flex: 1; padding: 6px 4px; font-size: 13px; }

.bvs-cat { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.bvs-mcard { display: flex; flex-direction: column; border: 1px solid rgba(255,255,255,0.08); background: linear-gradient(180deg, rgba(255,255,255,0.035), rgba(0,0,0,0.2));
  border-top: 3px solid var(--mc); padding: 0 0 12px; min-width: 0; }
.bvs-mcard.locked { --mc: #5a534c !important; }
.bvs-mcard .art { position: relative; background: radial-gradient(ellipse at 40% 60%, rgba(255,255,255,0.05), rgba(0,0,0,0.3)); padding: 4px 12px 0; }
.bvs-mcard .art .own { position: absolute; left: 8px; top: 8px; flex-direction: column; align-items: flex-start; gap: 4px; }
.bvs-mcard .in { padding: 8px 14px 0; display: flex; flex-direction: column; gap: 6px; flex: 1; }
.bvs-mcard .nm { font-size: 18px; font-weight: 800; display: flex; justify-content: space-between; align-items: baseline; }
.bvs-mcard .nm .cost { color: var(--bv-gold); font-size: 17px; display: inline-flex; gap: 5px; align-items: center; }
.bvs-mcard .blurb { font-size: 12px; color: var(--bv-muted); line-height: 1.35; min-height: 2.7em; }
.bvs-mcard .own { display: flex; gap: 6px; flex-wrap: wrap; }
.bvs-mcard .bve-stats td { padding: 3px 0; }
.bvs-mcard .own:empty { display: none; }
.bvs-mcard .foot { margin-top: auto; padding-top: 4px; display: flex; flex-direction: column; gap: 5px; }
.bvs-mcard .foot .bv-btn { padding: 10px 12px; font-size: 15px; }
.bvs-mcard .foot .why { font-size: 12px; text-align: center; min-height: 1.3em; }
.bvs-mcard.locked .bve-stats { opacity: 0.6; }
.bvs-info { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 12px; flex-wrap: wrap; }
.bvs-info .pads { font-size: 12px; color: var(--bv-muted); }
.bvs-info .pads b { color: var(--bv-shard); }
.bvs-ready { margin-top: 14px; display: flex; align-items: center; gap: 14px; padding: 12px 14px; border: 1px solid rgba(127,212,255,0.4);
  background: linear-gradient(90deg, rgba(127,212,255,0.1), rgba(127,212,255,0.02)); }
.bvs-ready .ic { width: 34px; height: 34px; border-radius: 50%; border: 2px solid var(--bv-shard); box-shadow: 0 0 14px rgba(127,212,255,0.5), inset 0 0 10px rgba(127,212,255,0.4); flex: none;
  animation: bvs-ring 1.6s ease-in-out infinite; }
@keyframes bvs-ring { 50% { box-shadow: 0 0 22px rgba(127,212,255,0.85), inset 0 0 14px rgba(127,212,255,0.7); } }
.bvs-ready .tx { flex: 1; font-size: 14px; line-height: 1.4; }
.bvs-ready .tx b { color: var(--bv-shard); }

.bvs-urow { display: grid; grid-template-columns: 150px minmax(170px, 0.9fr) 1.3fr 210px; gap: 18px; align-items: center; padding: 10px 14px;
  border: 1px solid rgba(255,255,255,0.07); border-left: 3px solid var(--mc); background: rgba(255,255,255,0.02); margin-bottom: 10px; }
.bvs-urow .nm { font-size: 17px; font-weight: 800; }
.bvs-urow .meta { font-size: 12px; color: var(--bv-muted); margin-top: 3px; }
.bvs-urow .stt { font-size: 12px; margin-top: 6px; display: flex; align-items: center; }
.bvs-urow .act { display: flex; flex-direction: column; gap: 6px; align-items: stretch; text-align: center; }
.bvs-urow .act .bv-btn { padding: 10px 12px; font-size: 15px; }
.bvs-urow.stock { grid-template-columns: 150px 1fr auto; opacity: 0.9; border-left-color: var(--bv-shard); }
.bvs-gsec { margin: 4px 0 10px; font-size: 12px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--bv-muted); display: flex; gap: 10px; align-items: baseline; }
.bvs-gsec b { color: var(--bv-amber); font-weight: 700; }
.bvs-ggrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); gap: 12px; margin-bottom: 18px; }
.bvs-ggrid .bvg-tile.sold { animation: bvs-sold 0.3s ease-in forwards; }
`;

export function create(ctx) {
  const { state, events } = ctx;
  injectEconStyle();
  injectStyle('econ-shop', CSS);

  const gold = createGoldCounter(ctx);
  let tab = 'sell';
  let opened = false;
  let confirmUid = null;
  let gearConfirm = null; // uid of a pickaxe / weapon waiting for "sell anyway?"
  const gearFx = !ctx.quality?.tier?.lambert; // legendary shimmer only above the low tier
  let rig = null;       // live DOM refs for the rig strip
  let goalRefs = null;  // live DOM refs for the goal strip (hover preview)
  let lastRigText = '';

  const mods = () => { try { return ctx.cards?.getModifiers?.() || {}; } catch { return {}; } };
  const machineList = () => { try { return ctx.machines?.list?.() || []; } catch { return []; } };
  const dupes = () => { try { return ctx.actions.duplicateCards() || []; } catch { return []; } };
  const isEquipped = (uid) => { try { return !!ctx.actions.isEquipped(uid); } catch { return state.equipped.includes(uid); } };
  const freeSlots = () => ctx.actions.freePads().length - state.machineStock.length;
  /** Installed machines with a known type (a stale save can't break the panel). */
  const installed = () => state.machines.filter((m) => m && MACHINES[m.type]?.levels[m.level - 1]);
  const stockList = () => state.machineStock.filter((t) => MACHINES[t]);

  // ------------------------------------------------------------------------- open

  function open(which) {
    if (TABS.includes(which)) tab = which;
    else if (!opened && !state.cards.length) tab = 'buy';
    opened = true;
    confirmUid = null;
    gearConfirm = null;
    gold.snap();
    const h = ctx.ui.openPanel({
      id: 'shop', title: 'Sell Counter', accent: '#ffd25e', wide: true,
      subtitle: 'Cash in spare cards and gear · buy and upgrade auto-miners',
      footer: 'Machines keep mining while you shop',
      refreshOn: ['cards:changed', 'gold:changed', 'machine:bought', 'machine:placed', 'machine:upgraded', 'rock:layerStart', 'gear:changed'],
      render,
      onClose() { rig = null; confirmUid = null; gearConfirm = null; },
    });
    // ui.js sets --bv-accent through Object.assign(style), which drops custom properties; set it properly here
    h?.el?.style?.setProperty?.('--bv-accent', '#ffd25e');
    if (h?.el) h.el.style.height = 'min(88vh, 780px)';
  }

  function setTab(t) {
    if (tab === t) return;
    tab = t;
    confirmUid = null;
    gearConfirm = null;
    ctx.ui.currentPanel?.()?.rerender();
  }

  // ------------------------------------------------------------------------- render

  function render(body) {
    rig = null;
    goalRefs = null;
    body.append(renderTop(), renderTabs());
    if (tab === 'sell') body.appendChild(renderSell());
    else if (tab === 'gear') body.appendChild(renderGear());
    else if (tab === 'buy') body.appendChild(renderBuy());
    else if (tab === 'services') body.appendChild(ctx.mineAir?.renderServices?.(() => ctx.ui.currentPanel?.()?.rerender?.()) || el('div', 'Mine Services are unavailable'));
    else if (tab === 'decor') body.appendChild(ctx.decor?.render?.(() => ctx.ui.currentPanel?.()?.rerender?.()) || el('div', 'Decor is unavailable'));
    else body.appendChild(renderUpgrades());
    updateLive(true);
    const c = body.querySelector('.bvs-confirm, .bvg-confirm');
    if (c) requestAnimationFrame(() => c.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }));
  }

  function renderTabs() {
    const d = dupes().length;
    const machines = installed().length;
    const affordable = MACHINE_ORDER.some((t) => machineUnlocked(t, state) && state.gold >= MACHINES[t].cost) && freeSlots() > 0;
    const upgradable = installed().some((m) => { const c = machineUpgradeCost(m); return c != null && state.gold >= c; });
    const tb = (id, label, n, hot) => el(`button.bve-tab${tab === id ? '.on' : ''}`, { dataset: { test: `shop-tab-${id}` }, onclick: () => setTab(id) },
      label, n != null ? el(`span.n${hot ? '.hot' : ''}`, String(n)) : null);
    return el('div.bve-tabs',
      tb('sell', 'Sell cards', state.cards.length, d > 0),
      tb('gear', 'Sell gear', gearCount() || null, gearSpares().length > 0),
      tb('buy', 'Auto-miners', affordable ? '!' : null, affordable),
      tb('upgrades', 'Upgrades', machines || null, upgradable),
      tb('services', 'Mine Services', (ctx.mineAir?.dust ?? 0) > 0.35 ? '!' : null, (ctx.mineAir?.dust ?? 0) > 0.35),
      tb('decor', 'Decor', ctx.decor ? `${ctx.decor.count()}/6` : null, false));
  }

  // ----- top strip: gold · next goal · rig

  function renderTop() {
    const goldBox = el('div.bvs-box', gold.mount({ label: 'Your gold' }));
    return el('div.bvs-top', goldBox, renderGoal(), renderRig());
  }

  /** What the player is saving for: a new machine type first, then upgrades, then more of the same. */
  function goal() {
    const free = freeSlots();
    const owned = new Set([...installed().map((m) => m.type), ...stockList()]);
    const unlocked = MACHINE_ORDER.filter((t) => machineUnlocked(t, state));
    const fresh = unlocked.filter((t) => !owned.has(t));
    if (free > 0 && fresh.length) return { kind: 'buy', type: fresh[0], cost: MACHINES[fresh[0]].cost };
    const ups = installed().map((m) => ({ m, cost: machineUpgradeCost(m) })).filter((u) => u.cost != null).sort((a, b) => a.cost - b.cost);
    if (ups.length) return { kind: 'upgrade', machine: ups[0].m, type: ups[0].m.type, cost: ups[0].cost };
    if (free > 0 && unlocked.length) {
      const best = unlocked[unlocked.length - 1];
      return { kind: 'buy', type: best, cost: MACHINES[best].cost };
    }
    return null;
  }

  function renderGoal() {
    const g = goal();
    if (!g) {
      return el('div.bvs-box.bvs-goal', el('div', el('div.lbl', 'Next goal'), el('div.what', 'Rig complete'),
        el('div.msg', 'Every pad is filled and every machine is maxed. Keep digging!')));
    }
    const def = MACHINES[g.type];
    const have = state.gold;
    const ready = have >= g.cost;
    const what = g.kind === 'buy' ? `${def.name}` : `${def.name} → L${g.machine.level + 1}`;
    const msg = ready
      ? el('div.msg', g.kind === 'buy' ? 'You can afford it — buy it, then place it on a glowing pad.' : 'You can afford this upgrade.')
      : el('div.msg', 'Need ', el('b', `${g.cost - have}g`), ` more — you have ${have}g of ${g.cost}g`);
    let btn = null;
    if (g.kind === 'buy' && tab !== 'buy') {
      btn = buyButton(g.type, { compact: true });
    } else if (g.kind === 'upgrade' && tab !== 'upgrades') {
      btn = upgradeButton(g.machine, { compact: true });
    }
    const ghost = el('b');
    goalRefs = { goal: g, ghost, msg, msgKids: [...msg.childNodes] };
    return el(`div.bvs-box.bvs-goal${ready ? '.ready' : ''}`, { dataset: { goal: g.kind, type: g.type } },
      el('div',
        el('div.lbl', g.kind === 'buy' ? 'Saving for' : 'Next upgrade'),
        el('div.what', el('span.sw', { style: { background: machineColor(g.type) } }), what),
        msg),
      btn || el('span'),
      el('div.bve-bar', ghost, el('i', { style: { width: `${Math.min(100, (have / g.cost) * 100).toFixed(1)}%` } })));
  }

  function renderRig() {
    const dot = el('span.bve-dot');
    const st = el('span', '');
    const dps = el('span.dps', '');
    const bar = el('div.bve-bar', el('i'));
    const rockName = el('span', '');
    const rockHp = el('span', '');
    rig = { dot, st, dps, bar, rockName, rockHp };
    lastRigText = '';
    return el('div.bvs-box.bvs-rig',
      el('div.head', el('span.lbl', 'Your rig'), dps),
      el('div.st', dot, st),
      el('div.rk', rockName, rockHp),
      bar);
  }

  // ----- SELL tab

  function cardMeta() {
    const counts = new Map();
    for (const c of state.cards) counts.set(c.id, (counts.get(c.id) || 0) + 1);
    const dupeSet = new Set(dupes().map((c) => c.uid));
    return { counts, dupeSet };
  }

  function sortedCards() {
    return [...state.cards].sort((a, b) =>
      (isEquipped(b.uid) - isEquipped(a.uid))
      || (RARITY_ORDER[CARDS[a.id]?.rarity] ?? 9) - (RARITY_ORDER[CARDS[b.id]?.rarity] ?? 9)
      || (CARDS[a.id]?.name || '').localeCompare(CARDS[b.id]?.name || '')
      || b.level - a.level || a.uid - b.uid);
  }

  function renderSell() {
    const wrap = el('div.bvs-sell');
    const d = dupes();
    const dupeGold = d.reduce((s, c) => s + cardSellValue(c), 0);
    const dupesBtn = el('button.bv-btn.gold', {
      dataset: { test: 'sell-dupes' }, disabled: !d.length,
      onclick: (e) => sellDupes(e.currentTarget),
      onmouseenter: () => d.length && preview(dupeGold),
      onmouseleave: () => preview(0),
    }, d.length ? `Sell all duplicates (+${dupeGold}g)` : 'No duplicates to sell');
    const r = RARITIES;
    wrap.appendChild(el('div.bvs-toolbar',
      dupesBtn,
      el('div.bve-hint', { style: { maxWidth: '360px' } }, d.length
        ? `Sells ${d.length} spare cop${d.length === 1 ? 'y' : 'ies'}. Your best copy of every card stays — equipped first, then highest level.`
        : 'Spare copies stay in your collection until you sell them. Equipped and last copies always ask first.'),
      el('div.bvs-legend',
        'Worth = rarity × level · ',
        el('b', { style: { color: r.common.color } }, `Common ${r.common.value}g`), ' · ',
        el('b', { style: { color: r.rare.color } }, `Rare ${r.rare.value}g`), ' · ',
        el('b', { style: { color: r.epic.color } }, `Epic ${r.epic.value}g`), ' · ',
        el('b', { style: { color: r.legendary.color } }, `Legendary ${r.legendary.value}g`),
        el('br'), `×${LEVEL_VALUE_MULT[1]} at level 2 · ×${LEVEL_VALUE_MULT[2]} at level 3`)));

    if (!state.cards.length) {
      wrap.appendChild(el('div.bve-empty', el('b', 'No cards yet.'), el('br'),
        'Break the rock and open its vault chest — every chest holds three cards. Sell the ones you don\'t need here.'));
      return wrap;
    }
    const { counts, dupeSet } = cardMeta();
    const grid = el('div.bvs-grid');
    for (const card of sortedCards()) grid.appendChild(sellTile(card, counts, dupeSet));
    wrap.appendChild(grid);
    return wrap;
  }

  function sellTile(card, counts, dupeSet) {
    const def = CARDS[card.id];
    const value = cardSellValue(card);
    const equipped = isEquipped(card.uid);
    const last = (counts.get(card.id) || 0) <= 1;
    const dupe = dupeSet.has(card.uid);
    const needsConfirm = equipped || last;
    const chips = [];
    if (equipped) chips.push(el('span.bve-chip.equipped', 'Equipped'));
    if (dupe) chips.push(el('span.bve-chip.dupe', 'Duplicate'));
    else if (last) chips.push(el('span.bve-chip.last', 'Last copy'));
    else if (!equipped) chips.push(el('span.bve-chip.best', 'Best copy'));
    const cls = `div.bvs-tile${equipped ? '.equipped' : ''}${dupe ? '.dupe' : ''}${last ? '.last' : ''}`;
    const tile = el(cls, { dataset: { uid: String(card.uid) } },
      cardElement(card, { size: 'sm' }),
      el('div.bvs-marks', ...chips),
      el('div.bvs-worth', el('span.w', 'Worth'), el('span.g', coinIcon(), `${value}g`)));
    if (confirmUid === card.uid) {
      const why = equipped
        ? `${def.name} is equipped. Selling unequips it.`
        : `This is your only ${def.name}.`;
      tile.appendChild(el('div.bvs-confirm',
        el('div', why, el('br'), el('b', 'Sell anyway?')),
        el('div.row',
          el('button.bv-btn.bad', { dataset: { test: 'confirm-yes' }, onclick: (e) => sellOne(card, e.currentTarget) }, `Sell +${value}g`),
          el('button.bv-btn', { dataset: { test: 'confirm-no' }, onclick: () => { confirmUid = null; ctx.ui.currentPanel?.()?.rerender(); } }, 'Keep'))));
    } else {
      tile.appendChild(el('button.bv-btn.gold.sellbtn', {
        dataset: { test: `sell-${card.uid}` },
        onclick: (e) => {
          if (needsConfirm) { confirmUid = card.uid; ctx.ui.currentPanel?.()?.rerender(); return; }
          sellOne(card, e.currentTarget);
        },
        onmouseenter: () => preview(value),
        onmouseleave: () => preview(0),
      }, `Sell +${value}g`));
    }
    return tile;
  }

  /** Hovering a sell button previews the gold after the sale, and a ghost segment on the goal bar. */
  function preview(gain) {
    if (!gain) { gold.preview(''); if (goalRefs) { goalRefs.ghost.style.width = '0%'; goalRefs.msg.replaceChildren(...goalRefs.msgKids); } return; }
    const after = state.gold + gain;
    gold.preview(`+${gain}g → ${after}g`);
    if (!goalRefs || !goalRefs.ghost.isConnected) return;
    const { cost, kind, type } = goalRefs.goal;
    goalRefs.ghost.style.width = `${Math.min(100, (after / cost) * 100).toFixed(1)}%`;
    if (state.gold < cost) {
      goalRefs.msg.replaceChildren(after >= cost
        ? el('span', { style: { color: 'var(--bv-good)' } }, `✓ Enough for the ${kind === 'buy' ? MACHINES[type].name : 'upgrade'} after this sale`)
        : el('span', `After this sale: ${cost - after}g short`));
    }
  }

  function sellOne(card, fromEl) {
    const rect = fromEl?.getBoundingClientRect?.();
    const name = CARDS[card.id]?.name || 'card';
    const before = state.gold;
    confirmUid = null;
    gold.hold(520);
    const r = ctx.actions.sellCard(card.uid);
    if (!r.ok) { ctx.ui.toast(r.reason || 'Could not sell', 'bad'); ctx.ui.currentPanel?.()?.rerender(); return; }
    preview(0);
    ctx.ui.toast(`Sold ${name} for ${r.gold}g`, 'gold');
    celebrate(rect, r.gold, before);
  }

  function sellDupes(fromEl) {
    const rect = fromEl?.getBoundingClientRect?.();
    const before = state.gold;
    gold.hold(520);
    const r = ctx.actions.sellDuplicates();
    if (!r.ok) { ctx.ui.toast(r.reason || 'No duplicates to sell', 'info'); return; }
    preview(0);
    ctx.ui.toast(`Sold ${r.count} duplicate${r.count === 1 ? '' : 's'} for ${r.gold}g`, 'gold');
    celebrate(rect, r.gold, before);
  }

  function celebrate(rect, amount, before) {
    if (rect) coinBurst(ctx, rect, gold.target(), amount, { onArrive: () => gold.bump('bump') });
    const g = goal();
    if (g && g.kind === 'buy' && before < g.cost && state.gold >= g.cost) {
      setTimeout(() => ctx.ui.toast(`You can afford a ${MACHINES[g.type].name} now!`, 'good'), 450);
    }
  }

  // ----- GEAR tab (pickaxes + weapons; the Iron Pickaxe starter can't be sold)

  const gearLists = () => [['pickaxe', state.gear?.pickaxes || []], ['weapon', state.gear?.weapons || []]];
  function gearCount() { return gearLists().reduce((n, [, l]) => n + l.length, 0); }
  /** Spare gear: unequipped copies of an item you own more than once (the equipped / first copy stays). */
  function gearSpares() {
    const out = [];
    for (const [kind, list] of gearLists()) {
      const byId = new Map();
      for (const g of list) { if (!byId.has(g.id)) byId.set(g.id, []); byId.get(g.id).push(g); }
      for (const copies of byId.values()) {
        if (copies.length < 2) continue;
        const keep = copies.find((g) => state.gear[kind] === g.uid) || copies[0];
        for (const g of copies) if (g !== keep && state.gear[kind] !== g.uid) out.push({ kind, item: g });
      }
    }
    return out;
  }

  function renderGear() {
    const wrap = el('div.bvs-gear');
    const spares = gearSpares();
    const spareGold = spares.reduce((a, s) => a + gearSellValue(s.kind, s.item.id), 0);
    wrap.appendChild(el('div.bvs-toolbar',
      el('button.bv-btn.gold', {
        dataset: { test: 'gear-sell-spares' }, disabled: !spares.length,
        onclick: (e) => sellGearSpares(e.currentTarget),
        onmouseenter: () => spares.length && preview(spareGold), onmouseleave: () => preview(0),
      }, spares.length ? `Sell ${spares.length} spare cop${spares.length === 1 ? 'y' : 'ies'} (+${spareGold}g)` : 'No spare copies'),
      el('div.bve-hint', { style: { maxWidth: '380px' } }, 'Pickaxes and weapons from vault chests and The Deep. Equip them with ', el('span.bv-kbd', 'G'), '. Equipped and legendary items ask first.'),
      el('div.bvs-legend', 'Gear sells by rarity · ',
        ...['common', 'rare', 'epic', 'legendary'].flatMap((r, i) => [i ? ' · ' : null, el('b', { style: { color: RARITIES[r].color } }, `${RARITIES[r].name} ${GEAR_SELL[r]}g`)]).filter(Boolean))));
    if (!gearCount()) {
      wrap.appendChild(el('div.bve-empty', el('b', 'No gear yet.'), el('br'),
        'Vault chests sometimes hold a pickaxe or a weapon, and The Deep drops weapons. Sell the ones you don\'t use here.'));
      return wrap;
    }
    for (const [kind, list] of gearLists()) {
      if (!list.length) continue;
      const cur = state.gear[kind];
      const sorted = [...list].sort((a, b) => (b.uid === cur) - (a.uid === cur) || gearScore(kind, b.id) - gearScore(kind, a.id) || a.uid - b.uid);
      wrap.appendChild(el('div.bvs-gsec', el('b', kind === 'pickaxe' ? 'Pickaxes' : 'Weapons'), `${list.length} owned`));
      const grid = el(`div.bvs-ggrid${gearFx ? '.bvg-fx' : ''}`);
      for (const item of sorted) grid.appendChild(gearSellTile(kind, item));
      wrap.appendChild(grid);
    }
    return wrap;
  }

  function gearSellTile(kind, item) {
    const equipped = state.gear[kind] === item.uid;
    const value = gearSellValue(kind, item.id);
    const needsConfirm = equipped || rarityOf(kind, item.id) === 'legendary';
    const rerender = () => ctx.ui.currentPanel?.()?.rerender();
    let actions;
    if (gearConfirm === item.uid) {
      actions = [sellConfirm({ kind, id: item.id, equipped, onYes: (b) => sellGearOne(kind, item, b), onNo: () => { gearConfirm = null; rerender(); } })];
    } else {
      actions = [el('button.bv-btn.gold', {
        dataset: { test: `gear-sell-${item.uid}` },
        onclick: (e) => { if (needsConfirm) { gearConfirm = item.uid; rerender(); return; } sellGearOne(kind, item, e.currentTarget); },
        onmouseenter: () => preview(value), onmouseleave: () => preview(0),
      }, `Sell +${value}g`)];
    }
    return gearTile({ kind, id: item.id, uid: item.uid, equipped, actions });
  }

  function sellGearOne(kind, item, fromEl) {
    const rect = fromEl?.getBoundingClientRect?.();
    const before = state.gold;
    gearConfirm = null;
    gold.hold(520);
    const r = ctx.actions.sellGear(kind, item.uid);
    if (!r.ok) { ctx.ui.toast(r.reason || 'Could not sell', 'bad'); ctx.ui.currentPanel?.()?.rerender(); return; }
    preview(0);
    ctx.ui.toast(`Sold ${gearName(kind, item.id)} for ${r.gold}g`, 'gold');
    celebrate(rect, r.gold, before);
  }

  function sellGearSpares(fromEl) {
    const rect = fromEl?.getBoundingClientRect?.();
    const before = state.gold;
    const spares = gearSpares();
    if (!spares.length) return;
    gold.hold(520);
    let total = 0, n = 0;
    for (const s of spares) { const r = ctx.actions.sellGear(s.kind, s.item.uid); if (r.ok) { total += r.gold; n++; } }
    preview(0);
    ctx.ui.toast(`Sold ${n} spare item${n === 1 ? '' : 's'} for ${total}g`, 'gold');
    celebrate(rect, total, before);
  }

  // ----- BUY tab

  function buyButton(type, { compact = false } = {}) {
    const def = MACHINES[type];
    const unlocked = machineUnlocked(type, state);
    const short = def.cost - state.gold;
    const noPad = freeSlots() <= 0;
    const label = !unlocked ? 'Locked' : noPad ? 'No free pad' : compact ? `Buy ${def.name}` : 'Buy';
    return el(`button.bv-btn.gold${compact ? '' : '.bve-btn-wide'}`, {
      dataset: { test: `buy-${type}` }, disabled: !unlocked || short > 0 || noPad,
      onclick: (e) => buy(type, e.currentTarget),
    }, label, unlocked && !noPad ? el('span.bve-btn-cost', `${def.cost}g`) : null);
  }

  function buy(type, fromEl) {
    const def = MACHINES[type];
    if (freeSlots() <= 0) { ctx.ui.toast('Every pad is taken — upgrade your machines instead', 'bad'); return; }
    const rect = fromEl?.getBoundingClientRect?.();
    const r = ctx.actions.buyMachine(type);
    if (!r.ok) { ctx.ui.toast(r.reason || 'Cannot buy', 'bad'); return; }
    if (rect) spendFloat(ctx, rect, r.cost ?? def.cost);
    gold.bump('spend');
    ctx.ui.toast(`${def.name} bought — place it on a glowing pad`, 'good');
    if (tab !== 'buy') setTab('buy');
  }

  function renderBuy() {
    const wrap = el('div.bvs-buy');
    const free = ctx.actions.freePads().length;
    wrap.appendChild(el('div.bvs-info',
      bonusLine(ctx),
      el('div.pads', 'Pads free: ', el('b', `${free} of ${ctx.actions.builtPads?.().length ?? LAYOUT.pads.length}`),
        state.machineStock.length ? ` · ${state.machineStock.length} waiting to be placed` : '')));
    const cat = el('div.bvs-cat');
    for (const type of MACHINE_ORDER) cat.appendChild(machineCard(type));
    wrap.appendChild(cat);
    if (state.machineStock.length) wrap.appendChild(readyBlock());
    return wrap;
  }

  function machineCard(type) {
    const def = MACHINES[type];
    const unlocked = machineUnlocked(type, state);
    const e = effectiveStats(ctx, type, 1);
    const nInstalled = installed().filter((m) => m.type === type).length;
    const stocked = stockList().filter((t) => t === type).length;
    const short = def.cost - state.gold;
    let why;
    if (!unlocked) why = el('div.why.bve-lock', `🔒 ${machineUnlockText(type)}`);
    else if (freeSlots() <= 0) why = el('div.why.bve-hint', 'All pads are taken');
    else if (short > 0) why = el('div.why.bve-need', `Need ${short} more gold`);
    else why = el('div.why.bve-hint', 'Then place it on a glowing pad');
    return el(`div.bvs-mcard${unlocked ? '' : '.locked'}`, { style: { '--mc': machineColor(type) }, dataset: { type } },
      el('div.art', machineArt(type, { locked: !unlocked, width: 160 }),
        el('div.own',
          nInstalled ? el('span.bve-chip.good', `${nInstalled} installed`) : null,
          stocked ? el('span.bve-chip.cyan', `${stocked} ready to place`) : null)),
      el('div.in',
        el('div.nm', el('span', def.name), el('span.cost', coinIcon(), `${def.cost}g`)),
        el('div.blurb', def.blurb),
        machinePerk(type, 1) ? el('div.bve-perk', '★ ', machinePerk(type, 1)) : null,
        statTable(e, null),
        el('div.foot', buyButton(type), why)));
  }

  function readyBlock() {
    const counts = new Map();
    for (const t of stockList()) counts.set(t, (counts.get(t) || 0) + 1);
    const names = [...counts].map(([t, n]) => `${MACHINES[t].name}${n > 1 ? ` ×${n}` : ''}`).join(', ');
    return el('div.bvs-ready',
      el('div.ic'),
      el('div.tx', el('b', names), ` ready. Walk to a `, el('b', 'glowing pad'), ' around the rock and press ', el('span.bv-kbd', 'E'), ' to place it.'),
      el('button.bv-btn', { dataset: { test: 'shop-go-place' }, onclick: () => ctx.ui.closePanel() }, 'Go place it'));
  }

  // ----- UPGRADES tab

  function upgradeButton(m, { compact = false } = {}) {
    const cost = machineUpgradeCost(m);
    if (cost == null) return el('span.bvm-max', '◆ Max level');
    const short = cost - state.gold;
    return el(`button.bv-btn.good${compact ? '' : '.bve-btn-wide'}`, {
      dataset: { test: `machine-upgrade-${m.uid}` }, disabled: short > 0,
      onclick: (e) => upgrade(m, e.currentTarget),
    }, compact ? `Upgrade` : `Upgrade to L${m.level + 1}`, el('span.bve-btn-cost', `${cost}g`));
  }

  function upgrade(m, fromEl) {
    const rect = fromEl?.getBoundingClientRect?.();
    const r = ctx.actions.upgradeMachine(m.uid);
    if (!r.ok) { ctx.ui.toast(r.reason || 'Cannot upgrade', 'bad'); return; }
    if (rect) spendFloat(ctx, rect, r.cost);
    gold.bump('spend');
    ctx.ui.toast(`${MACHINES[m.type].name} upgraded to level ${r.level}`, 'good');
  }

  function renderUpgrades() {
    const wrap = el('div.bvs-upg');
    wrap.appendChild(el('div.bvs-info', bonusLine(ctx),
      el('div.pads', 'Upgrades happen on the spot — no need to walk to the pad.')));
    if (!installed().length && !stockList().length) {
      wrap.appendChild(el('div.bve-empty', el('b', 'No machines installed yet.'), el('br'),
        'Buy one in the Auto-miners tab, then place it on a glowing pad around the rock. Its upgrades show up here.'));
      return wrap;
    }
    const live = new Map(machineList().map((x) => [x.uid, x]));
    for (const m of installed().sort((a, b) => a.pad - b.pad)) {
      const def = MACHINES[m.type];
      const cost = machineUpgradeCost(m);
      const now = effectiveStats(ctx, m.type, m.level);
      const next = cost != null ? effectiveStats(ctx, m.type, m.level + 1) : null;
      const info = live.get(m.uid);
      const working = info?.active;
      const short = cost != null ? cost - state.gold : 0;
      wrap.appendChild(el('div.bvs-urow', { style: { '--mc': machineColor(m.type) }, dataset: { uid: String(m.uid) } },
        machineArt(m.type, { width: 150 }),
        el('div',
          el('div.nm', def.name), levelPips(m.level),
          el('div.meta', padName(m.pad)),
          el('div.stt', el(`span.bve-dot.${working ? 'on' : 'idle'}`), working ? 'Working' : info?.deploying ? 'Installing…' : 'Idle — waiting for rock')),
        statTable(now, next),
        el('div.act', upgradeButton(m),
          cost == null ? el('span.bve-hint', 'Fully upgraded')
            : short > 0 ? el('span.bve-need', `Need ${short} more gold`)
              : el('span.bve-hint', `+${num.dps(next.dps - now.dps)} dmg/s`))));
    }
    const counts = new Map();
    for (const t of stockList()) counts.set(t, (counts.get(t) || 0) + 1);
    for (const [t, n] of counts) {
      wrap.appendChild(el('div.bvs-urow.stock', { style: { '--mc': machineColor(t) } },
        machineArt(t, { width: 150 }),
        el('div', el('div.nm', `${MACHINES[t].name}${n > 1 ? ` ×${n}` : ''}`),
          el('div.meta', 'In stock — not placed yet. Machines can be upgraded once they\'re on a pad.')),
        el('button.bv-btn', { onclick: () => ctx.ui.closePanel() }, 'Go place it')));
    }
    return wrap;
  }

  // ------------------------------------------------------------------------- live strip

  function updateLive(force = false) {
    gold.tick();
    if (!rig || !rig.dps.isConnected) return;
    const list = machineList();
    const total = list.reduce((s, m) => s + m.dps, 0);
    const working = list.filter((m) => m.active).length;
    const installing = list.filter((m) => m.deploying).length;
    const rock = state.rock;
    let L = null;
    try { L = layerDef(rock.tier, rock.layer); } catch { L = null; }
    let text, cls;
    if (!list.length) { text = state.machineStock.length ? 'Machine bought — place it on a pad' : 'No machines yet'; cls = ''; }
    else if (working) { text = `${working} machine${working === 1 ? '' : 's'} hitting the rock`; cls = 'on'; }
    else if (installing) { text = 'Installing your machine…'; cls = 'idle'; }
    else if (rock.phase !== 'intact') { text = 'Idle — the rock is broken, chest waiting'; cls = 'idle'; }
    else { text = 'Idle — the next layer is rising'; cls = 'idle'; }
    const dpsText = `${num.dps(total)}`;
    const key = `${text}|${dpsText}|${cls}`;
    if (force || key !== lastRigText) {
      lastRigText = key;
      rig.st.textContent = text;
      rig.dot.className = `bve-dot ${cls}`;
      rig.dps.textContent = '';
      rig.dps.append(dpsText, el('small', 'dmg/s'));
    }
    const frac = rock.phase === 'intact' && rock.maxHp > 0 ? rock.hp / rock.maxHp : 0;
    rig.bar.firstChild.style.width = `${(frac * 100).toFixed(1)}%`;
    const nm = L?.displayName || 'Rock';
    if (rig.rockName.textContent !== nm) rig.rockName.textContent = nm;
    const hp = rock.phase === 'intact' ? `${Math.ceil(rock.hp).toLocaleString('en-US')} / ${rock.maxHp.toLocaleString('en-US')} HP` : 'broken';
    if (rig.rockHp.textContent !== hp) rig.rockHp.textContent = hp;
  }

  function update() { updateLive(false); }

  // ------------------------------------------------------------------------- interactable

  function prompt() {
    const d = dupes();
    if (d.length) {
      const g = d.reduce((s, c) => s + cardSellValue(c), 0);
      return `Sell Counter — ${d.length} duplicate${d.length === 1 ? '' : 's'} worth ${g}g`;
    }
    if (state.cards.length && state.gold < MACHINES.piston.cost && !state.machines.length && !state.machineStock.length) {
      return 'Sell Counter — sell cards for gold';
    }
    return 'Use the Sell Counter';
  }

  function start() {
    ctx.interact?.register?.({
      id: 'shop',
      position: new THREE.Vector3(LAYOUT.shop.x, 1.0, LAYOUT.shop.z),
      radius: 3.4,
      prompt,
      onInteract: () => open(),
    });
  }

  events.on('save:loaded', () => gold.snap());

  return { open, start, update };
}
