// BEDROCK VAULT — gear: pickaxes (mining) + weapons (The Deep) with rarities. OWNER: gear agent.
//
//   ctx.gear.openGear()            the Gear panel (G key): Pickaxes, Weapons, Gems
//   ctx.gear.iconURL(kind, id)     canvas icon (data URL) for HUD / other panels · ctx.gear.tile(opts) the item tile
//   ctx.gear.gemChip(id, n, opts)  colored gem chip
//
// Panel id 'gear'. Test hooks: gear-equip-<uid>, gear-sell-<uid>, gear-equip-iron (starter pickaxe),
// gear-equip-unarmed, gear-best-pickaxe, gear-best-weapon, confirm-yes / confirm-no (selling equipped / legendary).
// A pickaxe or weapon granted while that slot is still on the default (Iron Pickaxe / unarmed) is equipped right
// away, like new cards going into empty card slots. Items found outside a chest get a toast.

import { el, injectStyle } from '../ui/dom.js';
import { GEMS, gearSellValue } from '../core/data.js';
import { gearTile, gearIconURL, gemChip, gemIconURL, injectGearStyle, sellConfirm, gearName } from './gearArt.js';
import { gearScore, bestGear, pickaxeSummary, weaponSummary, RARITY_RANK, rarityOf, rarityColor } from './gearLook.js';

const CSS = `
.bvg-panel .bv-panel-body { padding-top: 12px; }
.bvg-loadout { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 6px; }
.bvg-slot { display: flex; align-items: center; gap: 12px; padding: 8px 14px 8px 8px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.08);
  border-left: 3px solid var(--rc); background: linear-gradient(90deg, color-mix(in srgb, var(--rc) 12%, transparent), rgba(0,0,0,0.15)); min-width: 0; }
.bvg-slot img { width: 58px; height: 58px; flex: none; filter: drop-shadow(0 3px 4px rgba(0,0,0,0.7)); }
.bvg-slot .lbl { font-size: 10.5px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--bv-muted); }
.bvg-slot .nm { font-size: 17px; font-weight: 800; color: #fff7ec; }
.bvg-slot .sm { font-size: 12px; color: var(--bv-text); opacity: 0.8; line-height: 1.3; }
.bvg-sec { display: flex; align-items: center; gap: 12px; margin: 16px 0 10px; padding-bottom: 6px; border-bottom: 1px solid var(--bv-line); }
.bvg-sec h3 { margin: 0; font-size: 15px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--bv-amber); }
.bvg-sec .n { font-size: 12px; color: var(--bv-muted); }
.bvg-sec .hint { flex: 1; font-size: 12px; color: var(--bv-muted); }
.bvg-sec .bv-btn { padding: 6px 14px; font-size: 13px; }
.bvg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.bvg-empty { grid-column: 1 / -1; padding: 14px; border: 1px dashed rgba(255,255,255,0.12); border-radius: 8px; color: var(--bv-muted); font-size: 13px; text-align: center; }
.bvg-gems { display: flex; flex-direction: column; gap: 8px; }
.bvg-gems .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.bvg-gems .row .k { font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--bv-muted); width: 74px; }
`;

const RANK = RARITY_RANK;

export function create(ctx) {
  const { state, events } = ctx;
  injectGearStyle();
  injectStyle('gear-panel', CSS);
  const fx = !ctx.quality?.tier?.lambert; // low / safe tier: no always-running CSS animations
  let confirm = null;                      // { kind, uid } awaiting a sell confirmation
  const seen = new Set();                  // gear uids the player has already seen in the panel (NEW badges)
  const markSeen = () => { for (const g of [...state.gear.pickaxes, ...state.gear.weapons]) seen.add(g.uid); };

  events.on('save:loaded', () => { seen.clear(); markSeen(); });

  // new gear: equip it right away if that slot is still on the default; toast it when it didn't come from a chest
  events.on('gear:changed', (e) => {
    if (!e?.granted || !e.item) return;
    const { kind, item } = e;
    if (state.gear[kind] == null) ctx.actions.equipGear(kind, item.uid);
    setTimeout(() => {
      // the chest reveal / Gear panel already show it
      if (ctx.chest?.isRevealing?.() || ctx.ui.isPanelOpen?.('chest') || ctx.ui.isPanelOpen?.('gear')) return;
      const auto = state.gear[kind] === item.uid;
      const what = kind === 'pickaxe' ? 'pickaxe' : 'weapon';
      ctx.ui.toast(`New ${what}: ${gearName(kind, item.id)}${auto ? ' — equipped' : ' — press G to equip'}`, 'gold', 4200);
    }, 0);
  });

  const sorted = (kind) => {
    const list = state.gear[kind === 'pickaxe' ? 'pickaxes' : 'weapons'];
    return [...list].sort((a, b) => gearScore(kind, b.id) - gearScore(kind, a.id)
      || RANK[rarityOf(kind, b.id)] - RANK[rarityOf(kind, a.id)] || a.uid - b.uid);
  };

  function equip(kind, uid) {
    const r = ctx.actions.equipGear(kind, uid);
    if (!r.ok) { ctx.ui.toast(r.reason || 'Cannot equip', 'bad'); return; }
    const g = uid != null ? ctx.actions.findGear(kind, uid) : null;
    ctx.ui.toast(`Equipped ${gearName(kind, g?.id ?? null)}`, 'good');
  }

  function sell(kind, item) {
    confirm = null;
    const r = ctx.actions.sellGear(kind, item.uid);
    if (!r.ok) { ctx.ui.toast(r.reason || 'Cannot sell', 'bad'); ctx.ui.currentPanel?.()?.rerender(); return; }
    ctx.ui.toast(`Sold ${gearName(kind, item.id)} for ${r.gold}g`, 'gold');
  }

  /** Equip / Sell buttons (or the confirm block) for an owned item. */
  function itemActions(kind, item, rerender) {
    const equipped = state.gear[kind] === item.uid;
    const value = gearSellValue(kind, item.id);
    if (confirm && confirm.uid === item.uid) {
      return [sellConfirm({ kind, id: item.id, equipped, onYes: () => sell(kind, item), onNo: () => { confirm = null; rerender(); } })];
    }
    const needsConfirm = equipped || rarityOf(kind, item.id) === 'legendary';
    return [
      el('button.bv-btn.good', { 'data-test': `gear-equip-${item.uid}`, disabled: equipped, onclick: () => equip(kind, item.uid) }, equipped ? '✓ Equipped' : 'Equip'),
      el('button.bv-btn.gold', { 'data-test': `gear-sell-${item.uid}`, onclick: () => {
        if (needsConfirm) { confirm = { kind, uid: item.uid }; rerender(); return; }
        sell(kind, item);
      } }, `Sell +${value}g`),
    ];
  }

  function section(body, kind, rerender) {
    const list = sorted(kind);
    const cur = state.gear[kind];
    const curScore = gearScore(kind, cur != null ? ctx.actions.findGear(kind, cur)?.id : null);
    const best = bestGear(state, kind);
    const bestScore = gearScore(kind, best != null ? ctx.actions.findGear(kind, best)?.id : null);
    const isBest = best === (cur ?? null) || bestScore <= curScore + 1e-9;
    const title = kind === 'pickaxe' ? 'Pickaxes' : 'Weapons';
    const hint = kind === 'pickaxe' ? 'Your pickaxe works like an always-on card: its bonuses stack with your equipped cards.'
      : 'Weapons are used in The Deep (monster rounds). Without one you fight with your pickaxe.';
    body.appendChild(el('div.bvg-sec',
      el('h3', title), el('span.n', `${list.length} owned`), el('span.hint', hint),
      el('button.bv-btn.gold', { 'data-test': `gear-best-${kind}`, disabled: isBest, onclick: () => equip(kind, best) }, isBest ? 'Best equipped ✓' : 'Equip best')));
    const grid = el('div.bvg-grid');
    for (const item of list) {
      grid.appendChild(gearTile({ kind, id: item.id, uid: item.uid, equipped: cur === item.uid, isNew: !seen.has(item.uid), compare: curScore,
        actions: itemActions(kind, item, rerender) }));
    }
    // the starter pickaxe / unarmed is always there
    const defEquipped = cur == null;
    grid.appendChild(gearTile({ kind, id: kind === 'pickaxe' ? 'iron_pick' : null, equipped: defEquipped, compare: curScore,
      actions: [el('button.bv-btn.good', { 'data-test': kind === 'pickaxe' ? 'gear-equip-iron' : 'gear-equip-unarmed', disabled: defEquipped,
        onclick: () => equip(kind, null) }, defEquipped ? 'Equipped ✓' : kind === 'pickaxe' ? 'Equip' : 'Go unarmed')] }));
    if (!list.length) {
      grid.appendChild(el('div.bvg-empty', kind === 'pickaxe'
        ? 'No other pickaxes yet — vault chests sometimes hold one (rarer rocks drop better ones).'
        : 'No weapons yet — vault chests and The Deep\'s rounds drop them.'));
    }
    body.appendChild(grid);
  }

  function gemsSection(body) {
    body.appendChild(el('div.bvg-sec', el('h3', 'Gems'), el('span.hint', 'Polish raw gems at the Polishing Works · sell them at the Gem Market')));
    const box = el('div.bvg-gems');
    body.appendChild(box);
    if (typeof ctx.gems?.renderBag === 'function') {
      try { ctx.gems.renderBag(box); return; } catch (err) { console.error('[gear] gems.renderBag failed', err); box.innerHTML = ''; }
    }
    const order = Object.keys(GEMS);
    const row = (label, bag, polished) => {
      const ids = order.filter((id) => (bag?.[id] || 0) > 0);
      if (!ids.length) return null;
      return el('div.row', el('span.k', label), ...ids.map((id) => gemChip(id, bag[id], { polished })));
    };
    const raw = row('Raw', state.gems?.raw, false);
    const pol = row('Polished', state.gems?.polished, true);
    if (!raw && !pol) box.appendChild(el('div.bvg-empty', 'No gems yet — every vault chest holds a few raw gems.'));
    else box.append(...[raw, pol].filter(Boolean));
  }

  function loadout() {
    const p = ctx.actions.equippedPickaxe();
    const w = ctx.actions.equippedWeapon();
    const slot = (lbl, kind, id, name, sum) => el('div.bvg-slot', { style: { '--rc': rarityColor(rarityOf(kind, id)) } },
      el('img', { src: gearIconURL(kind, id), alt: '' }),
      el('div', el('div.lbl', lbl), el('div.nm', name), el('div.sm', sum)));
    return el('div.bvg-loadout',
      slot('Mining with', 'pickaxe', p.id, p.name, pickaxeSummary(p.id)),
      slot('Fighting in The Deep with', 'weapon', w.id, w.id ? w.name : 'Your pickaxe (no weapon)', weaponSummary(w.id)));
  }

  function openGear() {
    confirm = null;
    const h = ctx.ui.openPanel({
      id: 'gear', title: 'Gear', accent: '#ffb347', wide: true, className: `bvg-panel${fx ? ' bvg-fx' : ''}`,
      subtitle: 'Pickaxes for mining · weapons for The Deep · gems',
      footer: 'G opens this panel',
      refreshOn: ['gear:changed', 'gems:changed'],
      render(body, panel) {
        const rerender = () => panel.rerender();
        body.appendChild(loadout());
        section(body, 'pickaxe', rerender);
        section(body, 'weapon', rerender);
        gemsSection(body);
        const c = body.querySelector('.bvg-confirm');
        if (c) requestAnimationFrame(() => c.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }));
      },
      onClose() { confirm = null; markSeen(); },
    });
    h?.el?.style?.setProperty?.('--bv-accent', '#ffb347');
    return h;
  }

  return {
    openGear,
    iconURL: gearIconURL,
    gemIconURL,
    tile: gearTile,
    gemChip,
    isNew: (uid) => !seen.has(uid),
  };
}
