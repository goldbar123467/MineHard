// BEDROCK VAULT — gem logistics: DOM bits. OWNER: logistics agent.
//   createGemToasts(ctx)  → { found(e), shipped(rec) }   cozy "Found a raw Amethyst!" cards (rarity coloured, stacked
//                                                        bottom-right, repeats coalesce into ×n)
//   coinBurst(x, y, n, gold)                             little DOM coins pop at a screen point and fly to the gold HUD
//   renderVaultPanel(body, { ctx, store })               the Gem Vault panel (inventory, lifetime finds, shipments)

import { GEMS, RARITIES } from '../core/data.js';
import { el, injectStyle, fmt } from '../ui/dom.js';

const CSS = `
#bv-lg-toasts { position: absolute; right: 16px; bottom: 52px; display: flex; flex-direction: column-reverse; align-items: flex-end; gap: 8px; pointer-events: none; }
.bv-lg-t { --rc: #a89c8d; position: relative; display: flex; align-items: center; gap: 10px; padding: 7px 14px 7px 8px; min-width: 220px; max-width: 340px;
  background: linear-gradient(90deg, rgba(16,13,12,0.92), rgba(16,13,12,0.84)); border: 1px solid color-mix(in srgb, var(--rc) 45%, transparent);
  border-left: 4px solid var(--rc); border-radius: 10px; box-shadow: 0 6px 18px rgba(0,0,0,0.45); overflow: hidden;
  animation: bv-lg-in 0.42s cubic-bezier(.2,1.4,.4,1) both; transition: opacity 0.45s, transform 0.45s; }
.bv-lg-t.out { opacity: 0; transform: translateX(24px); }
.bv-lg-t .ic { flex: none; filter: drop-shadow(0 0 6px color-mix(in srgb, var(--rc) 60%, transparent)); }
.bv-lg-t .ic .bv-gem { margin: 0; }
.bv-lg-t .tx { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.bv-lg-t .t1 { font-size: 15px; color: var(--bv-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bv-lg-t .t1 b { color: var(--gc, var(--rc)); }
.bv-lg-t .t2 { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-muted); display: flex; gap: 8px; align-items: center; }
.bv-lg-t .t2 .r { color: var(--rc); font-weight: 800; }
.bv-lg-t .n { position: absolute; right: 8px; top: 6px; font-weight: 800; font-size: 13px; color: var(--bv-gold); }
.bv-lg-t.bump { animation: bv-lg-bump 0.3s ease-out; }
.bv-lg-t.r-rare, .bv-lg-t.r-epic, .bv-lg-t.r-legendary { padding: 9px 16px 9px 10px; }
.bv-lg-t.r-rare .t1, .bv-lg-t.r-epic .t1, .bv-lg-t.r-legendary .t1 { font-size: 17px; }
.bv-lg-t.r-rare::after, .bv-lg-t.r-epic::after, .bv-lg-t.r-legendary::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(105deg, transparent 30%, color-mix(in srgb, var(--rc) 35%, rgba(255,255,255,0.4)) 48%, transparent 66%);
  transform: translateX(-110%); animation: bv-lg-sheen 1.1s 0.25s ease-out 2 both; }
.bv-lg-t.r-epic, .bv-lg-t.r-legendary { box-shadow: 0 0 22px color-mix(in srgb, var(--rc) 45%, transparent), 0 6px 18px rgba(0,0,0,0.45); }
.bv-lg-t.r-legendary { border-image: linear-gradient(180deg, #ffe27a, #ff9cf5, #8ff5dc) 1; border-left-width: 5px; }
.bv-lg-t.ship { --rc: #8ff5dc; min-width: 0; }
.bv-lg-t.ship .t1 { font-size: 13px; }
@keyframes bv-lg-in { from { opacity: 0; transform: translateX(40px) scale(0.92); } }
@keyframes bv-lg-bump { 40% { transform: scale(1.05); } }
@keyframes bv-lg-sheen { to { transform: translateX(110%); } }

.bv-lg-coin { position: fixed; left: 0; top: 0; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; pointer-events: none; z-index: 35;
  background: radial-gradient(circle at 35% 30%, #fff6c8 0 18%, #ffd25e 30%, #c98a1c 78%, #8a5a10 100%); box-shadow: 0 0 8px rgba(255,210,94,0.7); }
.bv-lg-plus { position: fixed; left: 0; top: 0; pointer-events: none; z-index: 35; font: 800 20px var(--bv-font, system-ui); color: var(--bv-gold);
  text-shadow: 0 0 10px rgba(255,210,94,0.7), 0 2px 3px #000; transform: translate(-50%, -50%); white-space: nowrap; }

.bv-vault { display: flex; flex-direction: column; gap: 14px; }
.bv-vault-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.bv-vault-stat { padding: 10px 12px; border-radius: 10px; background: linear-gradient(180deg, rgba(255,255,255,0.05), rgba(0,0,0,0.2)); border: 1px solid rgba(255,255,255,0.08); }
.bv-vault-stat .k { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--bv-muted); }
.bv-vault-stat .v { font-size: 22px; font-weight: 800; margin-top: 3px; font-variant-numeric: tabular-nums; }
.bv-vault-stat .v small { font-size: 13px; font-weight: 600; color: var(--bv-muted); margin-left: 4px; }
.bv-vault-stat.gold .v { color: var(--bv-gold); } .bv-vault-stat.found .v { color: #c79bff; } .bv-vault-stat.carts .v { color: #8ff5dc; }
.bv-vault-cols { display: grid; grid-template-columns: 1.25fr 1fr; gap: 14px; align-items: start; }
.bv-vault-h { font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); margin: 2px 0 8px; display: flex; justify-content: space-between; gap: 10px; }
.bv-vault-h span { letter-spacing: 0.04em; text-transform: none; }
.bv-vault-box { padding: 12px; border-radius: 10px; background: rgba(0,0,0,0.22); border: 1px solid rgba(255,255,255,0.07); }
.bv-vault-col { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.bv-vault-g { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 2px; border-radius: 8px; background: rgba(255,255,255,0.03); border-bottom: 2px solid var(--rc); text-align: center; }
.bv-vault-g .nm { font-size: 12px; font-weight: 700; } .bv-vault-g .c { font-size: 11px; color: var(--bv-muted); }
.bv-vault-g.unk { opacity: 0.45; filter: grayscale(0.7); }
.bv-vault-g .bv-gem { margin: 0; }
.bv-vault-rar { display: flex; gap: 6px; margin-top: 10px; }
.bv-vault-rar div { flex: 1; padding: 5px 6px; border-radius: 6px; background: rgba(255,255,255,0.04); border-left: 3px solid var(--rc); font-size: 12px; color: var(--bv-muted); }
.bv-vault-rar b { display: block; font-size: 16px; color: var(--bv-text); }
.bv-vault-best { margin-top: 10px; font-size: 13px; color: var(--bv-muted); }
.bv-vault-best b { color: var(--rc); }
.bv-vault-log { display: flex; flex-direction: column; gap: 6px; max-height: 260px; overflow-y: auto; scrollbar-width: thin; }
.bv-vault-li { display: grid; grid-template-columns: auto 1fr auto; gap: 4px 10px; align-items: center; padding: 7px 10px; border-radius: 8px; background: rgba(255,255,255,0.035); }
.bv-vault-li .cart { width: 26px; height: 20px; color: #8ff5dc; }
.bv-vault-li .l1 { font-size: 13px; } .bv-vault-li .l1 b { color: #8ff5dc; }
.bv-vault-li .l2 { grid-column: 2 / 4; display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
.bv-vault-li .l2 .bv-gem { margin: 0; }
.bv-vault-li .when { font-size: 11px; color: var(--bv-muted); white-space: nowrap; }
.bv-vault-empty { color: var(--bv-muted); font-size: 13px; padding: 12px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.15); line-height: 1.5; }
@media (max-width: 900px) { .bv-vault-cols { grid-template-columns: 1fr; } .bv-vault-stats { grid-template-columns: repeat(2, 1fr); } }
`;
export function ensureStyle() { injectStyle('logistics', CSS); }

export const PLACE = { mine: 'the Mine', factory: 'the Polishing Works', market: 'the Gem Market', vault: 'the Gem Vault', undertown: 'Undertown' };
const CART_SVG = '<svg viewBox="0 0 26 20" width="26" height="20"><path d="M3 5h20l-2.6 8.5H5.6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="8" cy="16.5" r="2.2" fill="currentColor"/><circle cx="18" cy="16.5" r="2.2" fill="currentColor"/><path d="M9 3.2l2 1.8 2-2.6 2 2.6 2-1.8" fill="none" stroke="#ff9cf5" stroke-width="1.6" stroke-linejoin="round"/></svg>';

// ------------------------------------------------------------------------------------------------ gem found toasts
export function createGemToasts(ctx) {
  ensureStyle();
  const box = el('div', { id: 'bv-lg-toasts' });
  ctx.ui?.layer?.('logistics', 4)?.appendChild(box);
  let last = null;
  const icon = (id, polished, size) => {
    try { const n = ctx.gems?.gemIcon?.(id, { polished, size, tag: false }); if (n) return n; } catch { /* fallback */ }
    return el('span', { style: { display: 'inline-block', width: `${size}px`, height: `${size}px`, borderRadius: '50%', background: GEMS[id]?.color || '#fff' } });
  };
  function dismiss(t, ms) {
    clearTimeout(t._tm);
    t._tm = setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 460); if (last?.el === t) last = null; }, ms);
  }
  function found({ id, rarity, by } = {}) {
    const g = GEMS[id];
    if (!g) return;
    rarity = rarity || g.rarity;
    // cozy: common gems your machines turn up go quietly into the bag (the gem tally shows them); rare+ still get a card
    if (rarity === 'common' && by === 'machine') return;
    const R = RARITIES[rarity] || { name: rarity, color: '#a89c8d' };
    const now = performance.now();
    if (last && last.id === id && now - last.at < 2600 && last.el.isConnected) {
      last.n++; last.at = now;
      last.badge.textContent = `×${last.n}`;
      last.el.classList.remove('bump'); void last.el.offsetWidth; last.el.classList.add('bump');
      dismiss(last.el, 3200);
      return;
    }
    const badge = el('span.n', '');
    const who = by === 'machine' ? 'your machines' : null;
    const t = el(`div.bv-lg-t.r-${rarity}`, { style: { '--rc': R.color, '--gc': g.color } },
      el('span.ic', icon(id, false, rarity === 'common' ? 34 : 40)),
      el('div.tx',
        el('div.t1', who ? 'Machines found a raw ' : 'Found a raw ', el('b', g.name), '!'),
        el('div.t2', el('span.r', R.name), el('span', `worth ${g.raw}g raw · ${g.polished}g polished`))),
      badge);
    box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove();
    last = { id, at: now, n: 1, el: t, badge };
    dismiss(t, rarity === 'common' ? 3000 : rarity === 'rare' ? 3800 : 5200);
  }
  function shipped(text, gems) {
    const t = el('div.bv-lg-t.ship', el('span.ic', { html: CART_SVG, style: { color: '#8ff5dc' } }),
      el('div.tx', el('div.t1', text), gems?.length ? el('div.t2', ...gems.slice(0, 6).map((g) => icon(g.id, g.polished, 18))) : null));
    box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove();
    dismiss(t, 2800);
  }
  return { found, shipped, box };
}

// ------------------------------------------------------------------------------------------------ DOM coins
let coinBudget = 0, coinT = 0;
/** n coins pop at (x, y) (CSS px) and fly to the gold counter; +gold text floats up. Capped (≤ 24 alive). */
export function coinBurst(x, y, n = 6, gold = 0) {
  const now = performance.now();
  if (now - coinT > 1500) coinBudget = 0;
  coinT = now;
  const target = document.querySelector('#bv-res .bv-rrow.gold') || null;
  const r = target?.getBoundingClientRect?.();
  const tx = r ? r.left + 18 : 40, ty = r ? r.top + r.height / 2 : 30;
  const count = Math.max(0, Math.min(n, 24 - coinBudget));
  for (let i = 0; i < count; i++) {
    coinBudget++;
    const c = document.createElement('div');
    c.className = 'bv-lg-coin';
    document.body.appendChild(c);
    const dx = (Math.random() - 0.5) * 120, dy = -40 - Math.random() * 70;
    const anim = c.animate([
      { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0 },
      { transform: `translate(${x + dx * 0.6}px, ${y + dy}px) scale(1.1)`, opacity: 1, offset: 0.28 },
      { transform: `translate(${x + dx}px, ${y + dy * 0.6}px) scale(1)`, opacity: 1, offset: 0.48 },
      { transform: `translate(${tx}px, ${ty}px) scale(0.55)`, opacity: 0.9 },
    ], { duration: 900 + Math.random() * 300, delay: i * 45, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'both' });
    anim.onfinish = () => { c.remove(); coinBudget = Math.max(0, coinBudget - 1); };
  }
  if (gold > 0) {
    const p = document.createElement('div');
    p.className = 'bv-lg-plus';
    p.textContent = `+${fmt.int(gold)}g`;
    document.body.appendChild(p);
    const a = p.animate([
      { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(0.6)`, opacity: 0 },
      { transform: `translate(${x}px, ${y - 40}px) translate(-50%, -50%) scale(1.15)`, opacity: 1, offset: 0.25 },
      { transform: `translate(${x}px, ${y - 80}px) translate(-50%, -50%) scale(1)`, opacity: 0 },
    ], { duration: 1500, easing: 'ease-out', fill: 'both' });
    a.onfinish = () => p.remove();
  }
}

// ------------------------------------------------------------------------------------------------ vault panel
function when(rec, ctx) {
  if (rec.clock && rec.day) return `Day ${rec.day} · ${rec.clock}`;
  const now = Math.round(ctx.state.stats?.playTime || 0);
  const d = Math.max(0, now - (rec.t || 0));
  if (d < 45) return 'just now';
  if (d < 3600) return `${Math.round(d / 60)} min ago`;
  return `${Math.floor(d / 3600)} h ago`;
}

export function renderVaultPanel(body, { ctx, store }) {
  ensureStyle();
  const S = ctx.state;
  const icon = (id, opts) => {
    try { const n = ctx.gems?.gemIcon?.(id, opts); if (n) return n; } catch { /* fallback */ }
    return el('span', { style: { display: 'inline-block', width: `${opts?.size || 30}px`, height: `${opts?.size || 30}px`, borderRadius: '50%', background: GEMS[id]?.color } });
  };
  let raw = 0, pol = 0, worth = 0;
  for (const id in S.gems.raw) { raw += S.gems.raw[id] || 0; worth += (GEMS[id]?.raw || 0) * (S.gems.raw[id] || 0); }
  for (const id in S.gems.polished) { pol += S.gems.polished[id] || 0; worth += (GEMS[id]?.polished || 0) * (S.gems.polished[id] || 0); }
  const root = el('div.bv-vault');
  root.appendChild(el('div.bv-vault-stats',
    el('div.bv-vault-stat', el('div.k', 'Gems in the vault'), el('div.v', fmt.int(raw + pol), el('small', `${raw} raw · ${pol} polished`))),
    el('div.bv-vault-stat.gold', el('div.k', 'Collection worth'), el('div.v', `${fmt.int(worth)}g`)),
    el('div.bv-vault-stat.found', el('div.k', 'Gems found (lifetime)'), el('div.v', fmt.int(store.total || 0), el('small', `${store.byMachine || 0} by machines`))),
    el('div.bv-vault-stat.carts', el('div.k', 'Carts shipped'), el('div.v', fmt.int(store.carts || 0)))));

  const cols = el('div.bv-vault-cols');
  // left: the full inventory (gems module's bag view)
  const left = el('div.bv-vault-box');
  left.appendChild(el('div.bv-vault-h', 'Your gems', el('span', 'raw · polished · values')));
  const bag = el('div');
  let rendered = false;
  try { if (ctx.gems?.renderBag) { ctx.gems.renderBag(bag, { title: true }); rendered = true; } } catch (err) { console.warn('[logistics] renderBag', err); }
  if (!rendered) {
    const ids = Object.keys(GEMS).filter((id) => (S.gems.raw[id] || 0) + (S.gems.polished[id] || 0) > 0);
    bag.appendChild(ids.length ? el('div.bv-vault-col', ...ids.map((id) => el('div.bv-vault-g', { style: { '--rc': RARITIES[GEMS[id].rarity].color } }, icon(id, { size: 34 }), el('div.nm', GEMS[id].name), el('div.c', `${S.gems.raw[id] || 0} raw · ${S.gems.polished[id] || 0} cut`))))
      : el('div.bv-vault-empty', 'No gems yet — crack ore veins in the mine.'));
  }
  left.appendChild(bag);
  cols.appendChild(left);

  // right: lifetime collection + shipments
  const right = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } });
  const coll = el('div.bv-vault-box');
  const kinds = Object.keys(GEMS);
  const foundKinds = kinds.filter((id) => (store.found?.[id] || 0) > 0 || (S.gems.raw[id] || 0) + (S.gems.polished[id] || 0) > 0).length;
  coll.appendChild(el('div.bv-vault-h', 'Collection', el('span', `${foundKinds} / ${kinds.length} kinds discovered`)));
  coll.appendChild(el('div.bv-vault-col', ...kinds.map((id) => {
    const g = GEMS[id];
    const n = store.found?.[id] || 0;
    const known = n > 0 || (S.gems.raw[id] || 0) + (S.gems.polished[id] || 0) > 0;
    return el(`div.bv-vault-g${known ? '' : '.unk'}`, { style: { '--rc': RARITIES[g.rarity].color }, title: `${g.name} — found ${n} in the mine` },
      icon(id, { size: 30, tag: false, dim: !known }), el('div.nm', known ? g.name : '???'), el('div.c', `found ×${n}`));
  })));
  coll.appendChild(el('div.bv-vault-rar', ...['common', 'rare', 'epic', 'legendary'].map((r) =>
    el('div', { style: { '--rc': RARITIES[r].color } }, el('b', fmt.int(store.rarity?.[r] || 0)), RARITIES[r].name))));
  if (store.best && GEMS[store.best]) {
    const g = GEMS[store.best];
    coll.appendChild(el('div.bv-vault-best', { style: { '--rc': RARITIES[g.rarity].color } }, 'Best find: ', el('b', `${g.name} (${RARITIES[g.rarity].name})`)));
  }
  right.appendChild(coll);

  const log = el('div.bv-vault-box');
  log.appendChild(el('div.bv-vault-h', 'Recent shipments', el('span', 'gem carts between the mine, the Works and the Market')));
  const list = el('div.bv-vault-log', { 'data-test': 'vault-log' });
  const recs = store.shipments || [];
  if (!recs.length) list.appendChild(el('div.bv-vault-empty', 'No carts yet. Raw gems you crack out of the rock ride the gem cart from the mine to the vault; polished gems ride from the Polishing Works to the Gem Market.'));
  for (const r of recs.slice(0, 14)) {
    const to = r.to && r.to !== 'undertown' ? ` to ${PLACE[r.to] || r.to}` : '';
    list.appendChild(el('div.bv-vault-li',
      el('span.cart', { html: CART_SVG }),
      el('div.l1', el('b', `Cart #${r.no}`), ` brought ${r.total} gem${r.total === 1 ? '' : 's'} from ${PLACE[r.from] || r.from}${to}`),
      el('span.when', when(r, ctx)),
      el('div.l2', ...(r.gems || []).slice(0, 8).map((g) => icon(g.id, { polished: !!g.polished, size: 22, tag: false, count: g.n })))));
  }
  log.appendChild(list);
  right.appendChild(log);
  cols.appendChild(right);
  root.appendChild(cols);
  body.appendChild(root);
}
