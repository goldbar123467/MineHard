// BEDROCK VAULT — card system: modifiers cache + inventory/equip panel. OWNER: agent 3 (cards & forge).
//
//   ctx.cards.getModifiers()    → merged modifiers of equipped cards (cached; invalidated on cards:changed / save:loaded)
//   ctx.cards.equippedCards()   → [card|null, card|null]
//   ctx.cards.openInventory()   → opens the "Your Cards" panel (Tab)
//   ctx.cards.describeModifiers() → ['Swing damage ×2.2', …] for the current loadout (HUD / tooltips)
//   ctx.cards.upgradesReady()   → number of owned cards the player can afford to forge right now
//
// Inventory: two big equip slots (click Equip, or drag a card onto a slot), the live modifier summary, and the
// collection grouped by card id (copy counts, sorting, next-level preview). Test hooks: equip-<uid>, unequip-<uid>.

import { computeModifiers, modifierLines, describeModifiers } from './effects.js';
import { cardElement, configureCardArt, richTextNodes, setVars, RARITY_STYLE } from './cardArt.js';
import { diffWords } from './textDiff.js';
import { el, injectStyle, fmt } from '../ui/dom.js';
import { CARDS, EQUIP_SLOTS, MAX_CARD_LEVEL, PLAYER, cardText, cardUpgradeCost, MACHINES, PART_ONLY_CARDS } from '../core/data.js';

const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
const TONE_ICON = { player: '⚒', machine: '⚙', loot: '◆' };

const CSS = `
.bv-inv-best { font-weight: 800; padding: 8px 16px; animation: bv-best-glow 1.8s ease-in-out infinite; }
.bv-inv-best:disabled { animation: none; }
@keyframes bv-best-glow { 50% { box-shadow: 0 0 16px rgba(255,210,94,0.55); } }
.bv-inv { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 16px; height: min(560px, calc(88vh - 140px)); min-height: 430px; }
.bv-inv-left { display: flex; flex-direction: column; gap: 8px; min-height: 0; overflow-y: auto; padding: 8px 10px; border-radius: 10px;
  border: 1px solid rgba(255,179,71,0.14); background: radial-gradient(ellipse at 50% 0%, rgba(255,179,71,0.1), transparent 65%), rgba(0,0,0,0.28); }
.bv-inv-slots { display: flex; gap: 8px; justify-content: center; }
.bv-inv-right { display: flex; flex-direction: column; gap: 8px; min-height: 0; min-width: 0; }
.bv-slot { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 4px 6px 6px; border-radius: 12px;
  border: 1px solid transparent; transition: border-color 0.15s, background 0.15s; }
.bv-slot-label { font-size: 11px; letter-spacing: 0.26em; text-transform: uppercase; color: var(--bv-muted); display: flex; gap: 8px; align-items: center; }
.bv-slot-label b { color: var(--bv-amber); font-weight: 700; }
.bv-slot .bv-card.md { font-size: 12px; }
.bv-slot .bv-btn { padding: 5px 14px; font-size: 13px; }
.bv-slot-empty { width: 14em; height: 19.6em; font-size: 12px; box-sizing: border-box; border: 2px dashed rgba(255,179,71,0.3); border-radius: 0.72em;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.6em; color: var(--bv-muted); text-align: center; padding: 1em;
  background: repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0 10px, transparent 10px 20px); }
.bv-slot-empty .big { font-size: 2.6em; color: rgba(255,179,71,0.35); line-height: 1; }
.bv-slot-empty .t { font-size: 0.95em; color: var(--bv-text); letter-spacing: 0.08em; text-transform: uppercase; }
.bv-slot-empty .s { font-size: 0.8em; }
.bv-slot.drop-ok { border-color: var(--bv-good); background: rgba(110,227,154,0.08); }
.bv-slot.drop-ok .bv-slot-empty { border-color: var(--bv-good); }
.bv-slot.pulse { animation: bv-slot-pulse 0.7s ease-out 2; }
@keyframes bv-slot-pulse { 50% { border-color: var(--bv-bad); background: rgba(255,107,90,0.1); } }
.bv-slot.flash .bv-card { animation: bv-slot-slam 0.6s cubic-bezier(.2,1.5,.4,1) both; }
.bv-slot.flash::after { content: ''; position: absolute; left: 50%; top: 50%; width: 60px; height: 60px; margin: -30px 0 0 -30px; border-radius: 50%;
  pointer-events: none; border: 3px solid var(--flash, #6ee39a); animation: bv-slot-ring 0.7s ease-out forwards; }
@keyframes bv-slot-slam { 0% { transform: translateY(-26px) scale(1.12); filter: brightness(2.2); } 100% { transform: none; filter: none; } }
@keyframes bv-slot-ring { from { transform: scale(0.4); opacity: 1; } to { transform: scale(5.5); opacity: 0; } }
.bv-inv-sum { display: flex; flex-direction: column; gap: 7px; padding: 8px 4px 2px; border-top: 1px solid rgba(255,179,71,0.14); min-width: 0; max-width: 380px; }
.bv-inv-h { font-size: 12px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--bv-muted); }
.bv-inv-lines { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; }
.bv-inv-lines li { display: flex; gap: 8px; align-items: baseline; font-size: 14px; line-height: 1.25; }
.bv-inv-lines li i { font-style: normal; width: 18px; text-align: center; flex: 0 0 auto; }
.bv-inv-lines li.player i { color: var(--bv-amber); } .bv-inv-lines li.machine i { color: #9fb6c8; } .bv-inv-lines li.loot i { color: var(--bv-shard); }
.bv-inv-lines li.none { color: var(--bv-muted); font-size: 14px; }
.bv-inv-dmg { margin-top: 2px; padding: 6px 10px; border-radius: 8px; background: rgba(255,179,71,0.07); border: 1px solid rgba(255,179,71,0.16); font-size: 14px; }
.bv-inv-dmg b { color: var(--bv-amber); font-size: 18px; }
.bv-inv-dmg s { color: var(--bv-muted); }
.bv-inv-tip { font-size: 13px; color: var(--bv-muted); line-height: 1.4; }
.bv-inv-tip b { color: var(--bv-shard); }
.bv-inv-tip em { color: var(--bv-amber); font-style: normal; }
.bv-inv-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.bv-inv-bar .bv-inv-h { flex: 1; }
.bv-seg { display: inline-flex; border: 1px solid var(--bv-line); border-radius: 7px; overflow: hidden; }
.bv-seg button { pointer-events: auto; font: inherit; font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; padding: 6px 12px; cursor: pointer;
  background: transparent; color: var(--bv-muted); border: none; border-right: 1px solid var(--bv-line); }
.bv-seg button:last-child { border-right: none; }
.bv-seg button:hover { color: var(--bv-text); background: rgba(255,255,255,0.04); }
.bv-seg button.on { color: #1a1006; background: var(--bv-amber); }
.bv-inv-grid { flex: 1; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(152px, 1fr)); align-content: start;
  gap: 18px 10px; padding: 10px 4px 10px 0; }
.bv-inv-note { min-height: 20px; font-size: 13.5px; padding: 6px 10px; border-radius: 6px; border-left: 3px solid var(--bv-amber); background: rgba(255,179,71,0.08);
  animation: bv-note 3s ease-out forwards; }
.bv-inv-note.bad { border-color: var(--bv-bad); background: rgba(255,107,90,0.1); color: #ffd0c9; }
.bv-inv-note.good { border-color: var(--bv-good); background: rgba(110,227,154,0.09); color: #d6ffe4; }
.bv-inv-note.idle { animation: none; opacity: 0.75; border-color: rgba(255,255,255,0.15); background: rgba(255,255,255,0.03); color: var(--bv-muted); }
@keyframes bv-note { 0%, 80% { opacity: 1; } 100% { opacity: 0.55; } }
.bv-choose { display: flex; flex-direction: column; gap: 4px; padding: 6px; border-radius: 6px; background: rgba(255,179,71,0.08); border: 1px solid rgba(255,179,71,0.3); }
.bv-choose .q { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--bv-amber); }
.bv-choose .bv-btn { padding: 4px 8px; font-size: 12px; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bv-choose .x { align-self: flex-end; background: none; border: none; color: var(--bv-muted); cursor: pointer; font: inherit; font-size: 11px; pointer-events: auto; }
.bv-inv-group { display: flex; flex-direction: column; align-items: center; gap: 7px; }
.bv-inv-group .bv-card { cursor: pointer; }
.bv-inv-group .bv-card[draggable="true"] { cursor: grab; }
.bv-inv-next { width: 140px; box-sizing: border-box; font-size: 11.5px; line-height: 1.3; padding: 6px 8px; border-radius: 6px;
  background: rgba(110,227,154,0.06); border: 1px solid rgba(110,227,154,0.18); color: rgba(220,245,228,0.85); }
.bv-inv-next .lv { color: var(--bv-good); font-weight: 800; letter-spacing: 0.06em; }
.bv-inv-next b { color: #7dffae; }
.bv-inv-next .cost { display: block; margin-top: 3px; color: var(--bv-muted); font-size: 11px; }
.bv-inv-next .cost.ok { color: var(--bv-shard); }
.bv-inv-next.max { background: rgba(255,210,94,0.07); border-color: rgba(255,210,94,0.25); color: var(--bv-gold); text-align: center; font-weight: 700; letter-spacing: 0.08em; }
.bv-inv-copies { width: 140px; display: flex; flex-direction: column; gap: 4px; }
.bv-copy { display: flex; align-items: center; gap: 6px; font-size: 12px; padding: 3px 4px 3px 7px; border-radius: 6px; background: rgba(255,255,255,0.035); }
.bv-copy.eq { background: rgba(110,227,154,0.1); box-shadow: inset 2px 0 0 var(--bv-good); }
.bv-copy .pp { color: var(--rc-hi); letter-spacing: 1px; font-size: 10px; }
.bv-copy .lvl { flex: 1; color: var(--bv-muted); white-space: nowrap; }
.bv-copy.eq .lvl { color: var(--bv-good); }
.bv-copy .bv-btn { padding: 3px 9px; font-size: 12px; }
.bv-inv-empty { padding: 30px; text-align: center; color: var(--bv-muted); font-size: 15px; border: 1px dashed rgba(255,255,255,0.12); border-radius: 10px; }
.bv-inv.dragging .bv-slot { border-color: rgba(110,227,154,0.45); }
`;

export function create(ctx) {
  injectStyle('cards-inv', CSS);
  configureCardArt({ assets: ctx.assets });
  let cache = null;
  let sortBy = 'rarity';
  let flash = null;               // { slot, t } — last equip, for the slot slam animation
  let pulse = 0;                  // timestamp: slots pulse red after a refused equip
  let note = null;                // { text, kind, t } inline notice (toasts render under panels)
  let choosing = null;            // uid whose "replace which slot?" chooser is open
  let gridScroll = 0;
  const seen = new Set();         // uids the player has already seen in the inventory (for NEW badges)
  let seenInit = false;

  const markAllSeen = () => { for (const c of ctx.state.cards) seen.add(c.uid); seenInit = true; };
  ctx.events.on('cards:changed', () => { cache = null; });
  ctx.events.on('skill:learned', ({ type }) => { if (type === 'pickaxe') cache = null; });
  ctx.events.on('charm:worn', () => { cache = null; });   // a charm's perk rides on the pickaxe mods
  ctx.events.on('save:loaded', () => { cache = null; seen.clear(); markAllSeen(); });
  ctx.events.on('card:equipped', ({ slot }) => { flash = { slot, t: performance.now() }; });

  function getModifiers() {
    if (!cache) cache = computeModifiers(ctx.state);
    return cache;
  }

  const findCard = (uid) => ctx.state.cards.find((c) => c.uid === uid) || null;

  function equippedCards() {
    return ctx.state.equipped.map((uid) => (uid == null ? null : findCard(uid)));
  }

  function upgradesReady() {
    let n = 0;
    for (const c of ctx.state.cards) { const cost = cardUpgradeCost(c); if (cost != null && ctx.state.shards >= cost) n++; }
    return n;
  }

  // ------------------------------------------------------------------ actions with feedback
  function rerender() { const p = ctx.ui.currentPanel?.(); if (p?.id === 'cards') p.rerender(); }
  function notify(text, kind) { note = { text, kind, t: performance.now() }; ctx.ui.toast(text, kind); }

  /** Slots a card may go into by replacing what's there (its twin's slot if the same card is equipped elsewhere). */
  function replaceableSlots(uid) {
    const card = findCard(uid);
    const twin = ctx.state.equipped.findIndex((u) => u != null && u !== uid && findCard(u)?.id === card?.id);
    return twin !== -1 ? [twin] : ctx.state.equipped.map((_, i) => i);
  }

  function equip(uid, slot) {
    const card = findCard(uid);
    if (!card) return;
    choosing = null;
    const r = ctx.actions.equipCard(uid, slot);
    if (!r.ok) {
      pulse = performance.now();
      // offer the legal swap right where the player clicked
      if (slot == null && !ctx.actions.isEquipped(uid)) choosing = uid;
      const full = ctx.state.equipped.every((u) => u != null);
      const twin = ctx.state.equipped.some((u) => u != null && findCard(u)?.id === card.id);
      notify(choosing == null ? r.reason
        : twin ? `${CARDS[card.id].name} is already equipped — swap this copy in instead?`
        : full ? 'Both slots are full — pick which slot to swap into.' : r.reason, 'bad');
      rerender();
      return;
    }
    note = { text: `Equipped ${CARDS[card.id].name} → Slot ${r.slot + 1}`, kind: 'good', t: performance.now() };
    ctx.ui.toast(note.text, 'good');
    rerender();
  }

  function unequip(uid) {
    const card = findCard(uid);
    choosing = null;
    const r = ctx.actions.unequipCard(uid);
    if (!r.ok) { notify(r.reason, 'bad'); rerender(); return; }
    if (card) { note = { text: `Unequipped ${CARDS[card.id].name}`, kind: 'info', t: performance.now() }; ctx.ui.toast(note.text, 'info'); }
    rerender();
  }

  // ------------------------------------------------------------------ rendering
  function slotView(i, card, root) {
    const now = performance.now();
    const slot = el('div.bv-slot', { dataset: { slot: String(i) } });
    if (flash && flash.slot === i && now - flash.t < 700) {
      slot.classList.add('flash');
      if (card) setVars(slot, { '--flash': RARITY_STYLE[CARDS[card.id].rarity].hi });
    }
    if (now - pulse < 600) slot.classList.add('pulse');
    slot.appendChild(el('div.bv-slot-label', 'Slot ', el('b', String(i + 1))));
    if (card) {
      const ce = cardElement(card, { size: 'md' });
      ce.draggable = true;
      ce.addEventListener('dragstart', (e) => startDrag(e, card.uid, root));
      ce.addEventListener('dragend', () => root.classList.remove('dragging'));
      slot.appendChild(ce);
      slot.appendChild(el('button.bv-btn', { 'data-test': `unequip-${card.uid}`, onclick: () => unequip(card.uid) }, 'Unequip'));
    } else {
      slot.appendChild(el('div.bv-slot-empty',
        el('div.big', '◇'),
        el('div.t', 'Empty slot'),
        el('div.s', 'Press Equip on a card below, or drag one here')));
      slot.appendChild(el('button.bv-btn', { disabled: true, style: { visibility: 'hidden' } }, 'Unequip'));
    }
    // drop target
    slot.addEventListener('dragover', (e) => {
      if (!e.dataTransfer?.types?.includes('text/bv-card')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      slot.classList.add('drop-ok');
    });
    slot.addEventListener('dragleave', () => slot.classList.remove('drop-ok'));
    slot.addEventListener('drop', (e) => {
      e.preventDefault();
      slot.classList.remove('drop-ok');
      root.classList.remove('dragging');
      const uid = Number(e.dataTransfer.getData('text/bv-card'));
      if (uid) equip(uid, i);
    });
    return slot;
  }

  function startDrag(e, uid, root) {
    e.dataTransfer.setData('text/bv-card', String(uid));
    e.dataTransfer.effectAllowed = 'move';
    root.classList.add('dragging');
  }

  function summaryView() {
    const mods = getModifiers();
    const lines = modifierLines(mods);
    const box = el('div.bv-inv-sum', el('div.bv-inv-h', 'Active effects'));
    const ul = el('ul.bv-inv-lines');
    if (!lines.length) ul.appendChild(el('li.none', 'No cards equipped — your pickaxe swings at base strength.'));
    for (const l of lines) ul.appendChild(el(`li.${l.tone}`, el('i', TONE_ICON[l.tone] || '•'), el('span', l.text)));
    box.appendChild(ul);
    const base = PLAYER.baseDamage;
    const dmg = base * mods.damageMult;
    const rate = mods.swingSpeed;
    box.appendChild(el('div.bv-inv-dmg', 'Each swing: ',
      dmg !== base ? el('s', `${fmt.num(base)}`) : null, dmg !== base ? ' → ' : '',
      el('b', `${fmt.num(dmg)}`), ' dmg',
      rate !== 1 ? el('span', ` · ${fmt.num(1 / (PLAYER.swingInterval / rate), 2)} swings/s`) : null,
      mods.weakSpots > 0 ? el('span', ` · weak spot ${fmt.num(dmg * mods.weakMult)}`) : null));
    const ready = upgradesReady();
    box.appendChild(el('div.bv-inv-tip',
      el('b', `◆ ${fmt.int(ctx.state.shards)}`), ' ore shards',
      ready ? el('span', ' · ', el('em', `${ready} upgrade${ready > 1 ? 's' : ''} affordable`), ' at the Forge') : ' · upgrade cards at the Forge'));
    box.appendChild(el('div.bv-inv-tip', `${EQUIP_SLOTS} slots · the same card can't fill both · Tab closes`));
    return box;
  }

  function sortGroups(groups) {
    const byName = (a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name);
    const rank = (g) => RARITY_RANK[CARDS[g.id].rarity];
    const cmp = {
      rarity: (a, b) => rank(b) - rank(a) || b.best.level - a.best.level || byName(a, b),
      level: (a, b) => b.best.level - a.best.level || rank(b) - rank(a) || byName(a, b),
      name: (a, b) => byName(a, b),
    }[sortBy];
    return groups.sort(cmp);
  }

  function groupView(grp, root) {
    const { id, copies, best } = grp;
    const def = CARDS[id];
    const anyNew = copies.some((c) => !seen.has(c.uid));
    const cost = cardUpgradeCost(best);
    const badges = [];
    if (cost != null && ctx.state.shards >= cost) badges.push({ text: '▲ Forge', kind: 'ready' });
    const ce = cardElement(best, { size: 'sm', equipped: ctx.actions.isEquipped(best.uid), isNew: anyNew, count: copies.length, badges });
    ce.draggable = true;
    ce.addEventListener('dragstart', (e) => startDrag(e, best.uid, root));
    ce.addEventListener('dragend', () => root.classList.remove('dragging'));
    ce.addEventListener('click', () => (ctx.actions.isEquipped(best.uid) ? unequip(best.uid) : equip(best.uid)));
    ce.title += '\n\nClick to equip / unequip · drag onto a slot';

    const g = el('div.bv-inv-group', { dataset: { cardId: id } }, ce);
    // next-level preview for the shown copy
    if (best.level < MAX_CARD_LEVEL) {
      const d = diffWords(cardText(id, best.level), cardText(id, best.level + 1));
      const affordable = ctx.state.shards >= cost;
      g.appendChild(el('div.bv-inv-next',
        el('span.lv', `▲ LV ${best.level + 1}: `), richTextNodes('', { changed: d.b }),
        el(`span.cost${affordable ? '.ok' : ''}`, `◆ ${cost} shards at the Forge${affordable ? ' — affordable' : ''}`)));
    } else {
      g.appendChild(el('div.bv-inv-next.max', '★ MAX LEVEL'));
    }
    // one row per copy (test hooks live here)
    const list = el('div.bv-inv-copies');
    setVars(list, { '--rc-hi': RARITY_STYLE[def.rarity].hi });
    for (const c of copies) {
      const slot = ctx.state.equipped.indexOf(c.uid);
      const pips = '◆'.repeat(c.level) + '◇'.repeat(MAX_CARD_LEVEL - c.level);
      const row = el(`div.bv-copy${slot !== -1 ? '.eq' : ''}`, el('span.pp', pips),
        el('span.lvl', slot !== -1 ? `Slot ${slot + 1}` : `Lv ${c.level}`));
      const sock = ctx.actions.socketOf?.(c.uid);
      if (slot !== -1) {
        row.appendChild(el('button.bv-btn.bad', { 'data-test': `unequip-${c.uid}`, onclick: () => unequip(c.uid) }, 'Unequip'));
      } else if (sock) {
        row.appendChild(el('button.bv-btn', { 'data-test': `part-${c.uid}`, onclick: () => ctx.workshop?.open?.(sock) }, `⚙ In your ${MACHINES[sock]?.name || sock}s`));
      } else if (PART_ONLY_CARDS.includes(c.id)) {
        row.appendChild(el('button.bv-btn', { 'data-test': `part-${c.uid}`, onclick: () => ctx.workshop?.open?.('overview') }, '⚙ Machine Part — Workshop'));
      } else {
        row.appendChild(el('button.bv-btn.good', { 'data-test': `equip-${c.uid}`, onclick: () => equip(c.uid) }, 'Equip'));
      }
      list.appendChild(row);
      if (choosing === c.uid && slot === -1) {
        const box = el('div.bv-choose', el('div.q', 'Swap into…'));
        for (const s of replaceableSlots(c.uid)) {
          const cur = findCard(ctx.state.equipped[s]);
          box.appendChild(el('button.bv-btn.good', { 'data-test': `equip-${c.uid}-slot-${s}`, title: cur ? `Replace ${CARDS[cur.id].name}` : `Slot ${s + 1}`, onclick: () => equip(c.uid, s) },
            `Slot ${s + 1}${cur ? ` · ${CARDS[cur.id].name}` : ''}`));
        }
        box.appendChild(el('button.x', { onclick: () => { choosing = null; rerender(); } }, 'cancel'));
        list.appendChild(box);
      }
    }
    g.appendChild(list);
    return g;
  }

  /** "Common 9/45 · Rare 3/30 · Epic 1/20 · Legendary 0/5" — hover text on the collection count. */
  function collectionTip(groups) {
    const have = new Set(groups.map((g) => g.id));
    return Object.keys(RARITY_RANK).map((r) => {
      const ids = Object.keys(CARDS).filter((id) => CARDS[id].rarity === r);
      return `${r[0].toUpperCase()}${r.slice(1)} ${ids.filter((id) => have.has(id)).length}/${ids.length}`;
    }).join(' · ');
  }

  function render(body) {
    if (!seenInit) markAllSeen();
    if (choosing != null && (!findCard(choosing) || ctx.actions.isEquipped(choosing))) choosing = null;
    const root = el('div.bv-inv');
    const slots = el('div.bv-inv-slots');
    equippedCards().forEach((card, i) => slots.appendChild(slotView(i, card, root)));
    root.appendChild(el('div.bv-inv-left', slots, summaryView()));

    const byId = new Map();
    for (const c of ctx.state.cards) {
      if (!CARDS[c.id]) continue;
      if (!byId.has(c.id)) byId.set(c.id, []);
      byId.get(c.id).push(c);
    }
    const groups = [...byId.entries()].map(([id, copies]) => {
      copies.sort((a, b) => (ctx.actions.isEquipped(b.uid) - ctx.actions.isEquipped(a.uid)) || b.level - a.level || a.uid - b.uid);
      return { id, copies, best: copies[0] };
    });
    const seg = el('div.bv-seg');
    for (const [k, label] of [['rarity', 'Rarity'], ['level', 'Level'], ['name', 'Name']]) {
      seg.appendChild(el(`button${sortBy === k ? '.on' : ''}`, { 'data-test': `sort-${k}`, onclick: () => { sortBy = k; rerender(); } }, label));
    }
    const right = el('div.bv-inv-right');
    // one click: the strongest pair goes into the slots
    const best = ctx.actions.bestLoadout?.() || [];
    const alreadyBest = best.length > 0 && best.every((c) => ctx.actions.isEquipped(c.uid));
    const bestBtn = el('button.bv-btn.gold.bv-inv-best', {
      'data-test': 'equip-best', disabled: !best.length || alreadyBest,
      title: best.length ? `Equips ${best.map((c) => CARDS[c.id].name).join(' + ')}` : '',
      onclick: () => {
        const r = ctx.actions.equipBest();
        if (r.ok) { note = { kind: 'ok', text: `Equipped ${r.cards.map((c) => CARDS[c.id].name).join(' + ')}`, t: performance.now() }; ctx.ui.toast(note.text, 'good'); }
        rerender();
      },
    }, alreadyBest ? '✓ Best cards equipped' : '⚡ Equip best');
    right.appendChild(el('div.bv-inv-bar',
      el('div.bv-inv-h', { 'data-test': 'collection-count', title: collectionTip(groups) }, `Collection · ${groups.length} / ${Object.keys(CARDS).length} found · ${ctx.state.cards.length} card${ctx.state.cards.length === 1 ? '' : 's'}`),
      bestBtn,
      el('span', { style: { fontSize: '12px', color: 'var(--bv-muted)' } }, 'Sort'), seg));
    const fresh = note && performance.now() - note.t < 3000;
    right.appendChild(fresh
      ? el(`div.bv-inv-note.${note.kind}`, note.text)
      : el('div.bv-inv-note.idle', el('b', { style: { color: 'var(--bv-amber)' } }, 'Click any card to equip it'), ' · or press ⚡ Equip best to fill both slots · drag a card onto a slot to choose'));
    if (!groups.length) {
      right.appendChild(el('div.bv-inv-empty', 'No cards yet. Break the rock, open the vault chest, and your cards land here.'));
    } else {
      const grid = el('div.bv-inv-grid');
      for (const grp of sortGroups(groups)) grid.appendChild(groupView(grp, root));
      right.appendChild(grid);
    }
    root.appendChild(right);
    body.appendChild(root);
    // keep the collection's own scroll position across rerenders
    const grid = root.querySelector('.bv-inv-grid');
    if (grid) { grid.scrollTop = gridScroll; grid.addEventListener('scroll', () => { gridScroll = grid.scrollTop; }); }
  }

  function openInventory() {
    ctx.ui.openPanel({
      id: 'cards', title: 'Your Cards', wide: true,
      subtitle: 'Two equip slots. Equipped cards change how you mine.',
      footer: 'Upgrade cards at the Forge · sell spares at the Sell Counter',
      refreshOn: ['cards:changed'],
      render,
      onClose: () => { markAllSeen(); choosing = null; note = null; gridScroll = 0; },
    });
  }

  return {
    getModifiers, equippedCards, openInventory, slots: EQUIP_SLOTS, upgradesReady,
    describeModifiers: () => describeModifiers(getModifiers()),
  };
}

