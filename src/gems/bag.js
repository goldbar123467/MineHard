// BEDROCK VAULT — gem bag (renderBag for other panels) + gem HUD (polishing status everywhere, gem counter in the
// factory / market). OWNER: gems agent.
//
//   renderBag(container, { compact = false, title = true }) → the .bv-bag element (appended to container)
//        Lists polished then raw gems: icon with count, name, rarity, value each and stack value, and a total.
//   createGemHud(ctx, { bayState, fmtTime }) → { update(dt) }

import { GEMS, POLISH, RARITIES } from '../core/data.js';
import { el, injectStyle, fmt } from '../ui/dom.js';
import { gemIcon, rarityChip } from './gemArt.js';
import { bagUnits, bagValue, sortIds } from './pricing.js';

const CSS = `
.bv-bag { display: flex; flex-direction: column; gap: 10px; }
.bv-bag-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.bv-bag-top .t { font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bv-bag-top .v { font-size: 13px; color: var(--bv-muted); } .bv-bag-top .v b { color: var(--bv-gold); font-size: 15px; }
.bv-bag-sec { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--bv-muted); margin-top: 2px; }
.bv-bag-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; }
.bv-bag-it { display: flex; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 8px; background: rgba(255,255,255,0.035); border-left: 3px solid var(--rc); }
.bv-bag-it .nm { font-weight: 700; font-size: 14px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.bv-bag-it .sub { font-size: 12px; color: var(--bv-muted); margin-top: 2px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.bv-bag-it .sub b { color: var(--bv-gold); }
.bv-bag.compact .bv-bag-grid { display: flex; flex-wrap: wrap; gap: 10px; }
.bv-bag.compact .bv-bag-it { padding: 0; background: none; border: none; }
.bv-bag-empty { color: var(--bv-muted); font-size: 13px; padding: 10px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.15); line-height: 1.45; }

#bv-gemhud { position: absolute; left: 16px; top: 100px; display: flex; flex-direction: column; gap: 6px; align-items: flex-start; transition: opacity 0.3s; }
#bv-gemhud.prestart { opacity: 0; }
.bv-gh { display: none; align-items: center; gap: 8px; padding: 4px 12px 4px 6px; font-size: 13px; color: var(--bv-text); text-shadow: 0 1px 3px #000;
  background: linear-gradient(90deg, rgba(12,10,9,0.8), rgba(12,10,9,0.4) 85%, transparent); border-left: 2px solid var(--hc, #5ee0ff); }
.bv-gh.on { display: flex; }
.bv-gh .k { font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--bv-muted); }
.bv-gh b { font-variant-numeric: tabular-nums; }
.bv-gh.ready { --hc: var(--bv-good); } .bv-gh.ready b { color: var(--bv-good); }
.bv-gh.ready.pulse { animation: bv-gh-pulse 1.4s ease-in-out infinite; }
@keyframes bv-gh-pulse { 50% { box-shadow: -2px 0 14px rgba(110,227,154,0.55); } }
.bv-gh .bar { width: 54px; height: 5px; border-radius: 3px; background: rgba(0,0,0,0.6); overflow: hidden; }
.bv-gh .bar i { display: block; height: 100%; width: 0; background: var(--gc, #5ee0ff); }
.bv-gh .bv-gem { margin: 0; }
.bv-gh .gold { color: var(--bv-gold); }
`;

export function renderBag(container, { compact = false, title = true, state } = {}) {
  injectStyle('gems-bag', CSS);
  const S = state || window.__bv?.state;
  const R = S?.gems?.raw || {}, P = S?.gems?.polished || {};
  const root = el(`div.bv-bag${compact ? '.compact' : ''}`);
  const rawV = bagValue(R, false), polV = bagValue(P, true);
  const n = bagUnits(R) + bagUnits(P);
  if (title) root.appendChild(el('div.bv-bag-top', el('span.t', 'Gem bag'), el('span.v', n ? el('span', `${n} gem${n > 1 ? 's' : ''} · worth `, el('b', `${fmt.int(rawV + polV)}g`), ' at Mara’s board') : '')));
  if (!n) {
    root.appendChild(el('div.bv-bag-empty', 'No gems yet. Chests hold 1–2 raw gems and monsters in The Deep drop them. Polish them at the Polishing Works, then sell at the Gem Market.'));
    container?.appendChild(root);
    return root;
  }
  for (const polished of [true, false]) {
    const bag = polished ? P : R;
    const ids = sortIds(Object.keys(bag).filter((id) => GEMS[id] && bag[id] > 0));
    if (!ids.length) continue;
    root.appendChild(el('div.bv-bag-sec', polished ? `Polished · ${fmt.int(polV)}g` : `Raw · ${fmt.int(rawV)}g`));
    root.appendChild(el('div.bv-bag-grid', ...ids.map((id) => {
      const g = GEMS[id], each = polished ? g.polished : g.raw;
      if (compact) return el('div.bv-bag-it', { title: `${polished ? 'Polished' : 'Raw'} ${g.name} — ${each}g each` }, gemIcon(id, { polished, size: 40, count: bag[id] }));
      return el('div.bv-bag-it', { style: { '--rc': RARITIES[g.rarity].color }, dataset: { test: `bag-${id}-${polished ? 'polished' : 'raw'}` } },
        gemIcon(id, { polished, size: 42, count: bag[id] }),
        el('div', el('div.nm', g.name, ' ', rarityChip(g.rarity)), el('div.sub', el('span', `${each}g each`), bag[id] > 1 ? el('span', '· ', el('b', `${fmt.int(each * bag[id])}g`)) : null)));
    })));
  }
  container?.appendChild(root);
  return root;
}

export function createGemHud(ctx, { bayState, fmtTime }) {
  injectStyle('gems-bag', CSS);
  const { state } = ctx;
  const root = el('div', { id: 'bv-gemhud', className: 'prestart' });
  ctx.ui.layer('hud', 2).appendChild(root);
  const pol = el('div.bv-gh');
  const polIcon = el('span');
  const polText = el('span');
  const polBar = el('div.bar', el('i'));
  pol.append(polIcon, polText, polBar);
  const bag = el('div.bv-gh', { style: { '--hc': '#c061ff' } });
  root.append(pol, bag);
  ctx.events.on('game:start', () => { root.classList.remove('prestart'); const s = document.getElementById('bv-status'); if (s && root.parentNode !== s) s.appendChild(root); });   // cozy HUD: one status stack

  let lastPol = '', lastBag = '', iconKey = '';
  let t = 0;
  function update(dt) {
    t -= dt;
    if (t > 0) return;
    t = 0.2;
    if (ctx.ui.isStarted?.()) root.classList.remove('prestart');
    // --- polishing status (every zone)
    let ready = 0, busy = 0, soon = null;
    for (let i = 0; i < Math.min(POLISH.bays, state.polish.unlocked); i++) {
      const st = bayState(i);
      if (st.kind === 'ready') ready++;
      else if (st.kind === 'busy') { busy++; if (!soon || st.left < soon.left) soon = st; }
    }
    const key = `${ready}|${busy}|${soon ? Math.ceil(soon.left) : ''}|${soon?.gem || ''}`;
    if (key !== lastPol) {
      lastPol = key;
      pol.classList.toggle('on', ready + busy > 0);
      pol.classList.toggle('ready', ready > 0);
      pol.classList.toggle('pulse', ready > 0 && !ctx.quality?.tier?.lambert);
      const showGem = (ready ? state.polish.bays.find((b) => b && b.left <= 0)?.gem : null) || soon?.gem;
      const ik = `${showGem}|${ready > 0}`;
      if (ik !== iconKey) { iconKey = ik; polIcon.replaceChildren(showGem ? gemIcon(showGem, { polished: ready > 0, size: 22, tag: false }) : ''); }
      polText.replaceChildren(ready
        ? el('span', el('span.k', 'Polishing '), el('b', `${ready} ready`), busy ? el('span', { style: { color: 'var(--bv-muted)' } }, ` · ${busy} working`) : null)
        : el('span', el('span.k', 'Polishing '), el('b', soon ? `${GEMS[soon.gem].name} ${fmtTime(soon.left)}` : ''), busy > 1 ? el('span', { style: { color: 'var(--bv-muted)' } }, ` +${busy - 1}`) : null));
      polBar.style.display = ready || !soon ? 'none' : '';
      if (soon) { polBar.firstChild.style.width = `${Math.round(soon.p * 100)}%`; polBar.style.setProperty('--gc', GEMS[soon.gem].color); }
    }
    // --- gem counter (rooms where gems matter)
    const z = ctx.zones?.current;
    const show = z === 'factory' || z === 'market';
    const rawN = bagUnits(state.gems.raw), polN = bagUnits(state.gems.polished);
    const value = bagValue(state.gems.raw, false) + bagValue(state.gems.polished, true);
    const bkey = `${show}|${rawN}|${polN}|${value}`;
    if (bkey !== lastBag) {
      lastBag = bkey;
      bag.classList.toggle('on', show);
      const best = sortIds(Object.keys(state.gems.polished).filter((id) => state.gems.polished[id] > 0))[0] || sortIds(Object.keys(state.gems.raw).filter((id) => state.gems.raw[id] > 0))[0];
      bag.replaceChildren(
        best ? gemIcon(best, { polished: !!state.gems.polished[best], size: 22, tag: false }) : '',
        el('span.k', 'Gems '), el('b', `${rawN} raw · ${polN} polished`), el('span.gold', ` · ${fmt.int(value)}g`));
    }
  }
  return { update, root };
}
