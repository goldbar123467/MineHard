// BEDROCK VAULT — chest card reveal: the chest's card (one per chest; the code handles any count) bursts out of the chest and flies to exactly where the
// panel's card slots are, then hand off to DOM cards that flip face-up one by one (emitting card:flip).
// OWNER: agent 2 (rock & rewards).
//
// Timeline (seconds after E): 0 panel opens (mouse released, translucent) + cards launch · 0.5 hand-off ·
// flips at 0.7 / 1.12 / 1.54 (0.5 s each; card:flip fires as each one starts to turn) → all three face-up by ~2.05 s ·
// info + equip buttons fade in ·
// then the extras row (gear tiles with Equip — hook gear-equip-<uid> — and raw gem chips; from chest:open's
// gear / gems; gear agent) slides in under the cards.
// E / Enter / Space during the reveal skips to the end; afterwards they collect.
//
// Face-down until the turn: the 3D flying cards carry the card BACK on both sides, and the DOM cards are posed by
// update() every frame — each face turns on its own transform (no preserve-3d / backface-visibility dependence) and
// the front face stays visibility:hidden (no paint, no hover tooltip) until the frame the card passes edge-on (90°).
// The rarity burst / rays and the info line only start then, so nothing about a card shows before it turns.

import * as THREE from 'three';
import * as cardArt from '../cards/cardArt.js';
import { el, injectStyle } from '../ui/dom.js';
import { CARDS, RARITIES, cardSellValue, cardText, GEMS } from '../core/data.js';
import { gearTile, gemChip, gearName } from '../gear/gearArt.js';
import { gearScore } from '../gear/gearLook.js';

const T_FLIGHT = 0.5;
const T_FLIP0 = 0.7;
const T_FLIP_GAP = 0.42;
const FLIP_DUR = 0.5;
const FLIP_MID = 0.42;  // fraction of FLIP_DUR at which a turning card is edge-on (90°) — the face shows from here
const T_ANTIC = 0.24;   // the card about to turn lifts and trembles for this long before its flip
const PERSP = 1100;     // px, perspective of each face's own turn
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];

const CSS = `
.bv-panel-wrap.bv-cr-wrap { background: radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.3) 55%, rgba(0,0,0,0.78) 100%); }
.bv-panel.bv-cr-panel { width: min(1080px, 96vw); max-height: 94vh; border: 1px solid rgba(255,210,94,0.32); border-top: 3px solid var(--bv-gold);
  background: linear-gradient(180deg, rgba(26,19,11,0.82), rgba(12,10,8,0.78)); transition: background 0.5s ease, box-shadow 0.5s ease;
  box-shadow: 0 30px 120px rgba(0,0,0,0.7), inset 0 0 80px rgba(255,180,60,0.06); }
.bv-panel.bv-cr-panel.intro { background: linear-gradient(180deg, rgba(26,19,11,0.18), rgba(12,10,8,0.1)); box-shadow: none; transition: none; }
.bv-panel.bv-cr-panel .bv-panel-body { overflow: visible; padding: 10px 18px 16px; }
/* small screens (school Chromebooks, zoomed browsers): shrink the whole reveal so the buttons stay on screen */
@media (max-height: 780px) { .bv-panel.bv-cr-panel { zoom: 0.9; max-height: none; } }
@media (max-height: 700px) { .bv-panel.bv-cr-panel { zoom: 0.8; } }
@media (max-height: 620px) { .bv-panel.bv-cr-panel { zoom: 0.7; } }
@media (max-height: 540px) { .bv-panel.bv-cr-panel { zoom: 0.62; } }
@media (max-height: 460px) { .bv-panel.bv-cr-panel { zoom: 0.52; } }
@media (max-width: 860px) and (min-height: 541px) { .bv-panel.bv-cr-panel { zoom: 0.72; max-height: none; } }
/* the extras row (gear + gems) adds ~100 px: shrink a step further on short screens */
@media (max-height: 900px) and (min-height: 781px) { .bv-panel.bv-cr-panel.has-extras { zoom: 0.92; max-height: none; } }
@media (max-height: 780px) { .bv-panel.bv-cr-panel.has-extras { zoom: 0.8; } }
@media (max-height: 700px) { .bv-panel.bv-cr-panel.has-extras { zoom: 0.72; } }
@media (max-height: 620px) { .bv-panel.bv-cr-panel.has-extras { zoom: 0.63; } }
@media (max-height: 540px) { .bv-panel.bv-cr-panel.has-extras { zoom: 0.55; } }
@media (max-height: 460px) { .bv-panel.bv-cr-panel.has-extras { zoom: 0.46; } }
@media (max-width: 860px) and (min-height: 541px) { .bv-panel.bv-cr-panel.has-extras { zoom: 0.66; } }
.bv-cr { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.bv-cr-gold { display: flex; align-items: center; gap: 10px; font-size: 26px; font-weight: 800; letter-spacing: 0.06em; color: var(--bv-gold);
  text-shadow: 0 0 18px rgba(255,200,80,0.45); opacity: 0; transform: translateY(-6px); transition: opacity 0.35s, transform 0.35s; }
.bv-cr-gold.show { opacity: 1; transform: none; }
.bv-cr-gold .coin { width: 26px; height: 26px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff3c4, #ffc93c 45%, #b07a14 100%);
  box-shadow: 0 0 12px rgba(255,200,80,0.7), inset 0 -2px 0 rgba(0,0,0,0.25); }
.bv-cr-gold .lbl { font-size: 13px; font-weight: 600; letter-spacing: 0.24em; text-transform: uppercase; color: var(--bv-muted); }
.bv-panel.bv-cr-panel.single { width: min(640px, 96vw); }
.bv-cr-row { display: flex; justify-content: center; align-items: flex-start; gap: 26px; flex-wrap: wrap; }
.bv-cr-col { width: 250px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.bv-cr-stage { position: relative; perspective: 1100px; display: flex; justify-content: center; }
/* The turn is posed from update() (inline transforms): the container only lifts / trembles / pops (2D), and each face
   turns on its own perspective() transform. The front face is visibility:hidden until .face-up, which update() sets
   the frame the card passes 90° — so the card's face never paints (or shows its hover title) while face-down,
   whatever the browser does with backface-visibility / flattening. No CSS animation here touches transform. */
.bv-cr-flip { position: relative; visibility: hidden; transform-origin: 50% 60%; }
.bv-cr-flip.dealt { visibility: visible; }
.bv-cr-flip.dealt .face.back { animation: bv-cr-deal 0.32s ease-out; }
@keyframes bv-cr-deal { from { filter: brightness(1.9); } }
.bv-cr-flip .face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; border-radius: 10px; }
.bv-cr-flip .face.back { box-shadow: 0 0 26px rgba(255,190,80,0.35), 0 8px 22px rgba(0,0,0,0.6); overflow: hidden; }
.bv-cr-flip .face.back canvas, .bv-cr-flip .face.back img { width: 100%; height: 100%; display: block; border-radius: 10px; }
.bv-cr-flip .face.front { visibility: hidden; pointer-events: none; transform: perspective(${PERSP}px) rotateY(-180deg); }
.bv-cr-flip.dealt.face-up .face.front { visibility: visible; pointer-events: auto; }
.bv-cr-flip.face-up .face.back { visibility: hidden; }
.bv-cr-flip .face.front > * { margin: 0 !important; }
.bv-cr-burst { position: absolute; left: 50%; top: 50%; width: 340px; height: 340px; margin: -170px 0 0 -170px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, var(--rc) 0%, transparent 62%); opacity: 0; transform: scale(0.3); }
.bv-cr-burst.go { animation: bv-cr-burst 0.9s ease-out forwards; }
.bv-cr-col.epic .bv-cr-burst.go, .bv-cr-col.legendary .bv-cr-burst.go { animation: bv-cr-burst-big 1.15s ease-out forwards; }
@keyframes bv-cr-burst { 0% { opacity: 0.95; transform: scale(0.35); } 100% { opacity: 0; transform: scale(1.35); } }
@keyframes bv-cr-burst-big { 0% { opacity: 1; transform: scale(0.3); } 25% { opacity: 0.95; } 100% { opacity: 0; transform: scale(1.8); } }
.bv-cr-rays { position: absolute; left: 50%; top: 50%; width: 560px; height: 560px; margin: -280px 0 0 -280px; pointer-events: none; opacity: 0;
  background: repeating-conic-gradient(from 0deg, var(--rc) 0deg 4deg, transparent 4deg 18deg); border-radius: 50%;
  -webkit-mask-image: radial-gradient(circle, rgba(0,0,0,0.9) 22%, rgba(0,0,0,0.5) 38%, transparent 62%); mask-image: radial-gradient(circle, rgba(0,0,0,0.9) 22%, rgba(0,0,0,0.5) 38%, transparent 62%);
  animation: bv-cr-spin 16s linear infinite; transition: opacity 0.8s; }
.bv-cr-rays.on { opacity: 0.55; }
.bv-cr-col.legendary .bv-cr-rays.on { opacity: 0.8; }
.bv-cr-col.epic .bv-cr-flip.up.face-up .face.front, .bv-cr-col.legendary .bv-cr-flip.up.face-up .face.front { box-shadow: 0 0 22px var(--rc), 0 0 60px color-mix(in srgb, var(--rc) 45%, transparent); animation: bv-cr-pulse 1.8s ease-in-out infinite; }
@keyframes bv-cr-pulse { 50% { box-shadow: 0 0 34px var(--rc), 0 0 90px color-mix(in srgb, var(--rc) 55%, transparent); } }
@keyframes bv-cr-spin { to { transform: rotate(360deg); } }
.bv-cr-info { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 7px; text-align: center; opacity: 0; transform: translateY(8px);
  transition: opacity 0.35s ease, transform 0.35s ease; }
.bv-cr-info.show { opacity: 1; transform: none; }
.bv-cr-tags { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
.bv-cr-tag { font-size: 11px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; padding: 3px 9px; border-radius: 3px; }
.bv-cr-tag.new { background: var(--bv-good); color: #0c2416; box-shadow: 0 0 14px rgba(110,227,154,0.45); }
.bv-cr-tag.dup { background: rgba(255,179,71,0.16); color: var(--bv-amber); border: 1px solid rgba(255,179,71,0.5); }
.bv-cr-tag.rar { color: var(--rc); border: 1px solid var(--rc); background: rgba(0,0,0,0.3); }
.bv-cr-tag.lvl { color: #fff; background: rgba(255,255,255,0.12); }
.bv-cr-what { font-size: 14.5px; line-height: 1.38; color: var(--bv-text); min-height: 40px; }
.bv-cr-sell { font-size: 12.5px; color: var(--bv-muted); }
.bv-cr-sell b { color: var(--bv-gold); font-weight: 700; }
.bv-cr-sold { font-size: 14px; font-weight: 800; color: var(--bv-gold); padding: 7px 0; }
.bv-cr-sellall { margin-left: 10px; }
.bv-cr-btns { display: flex; flex-direction: column; gap: 6px; align-items: center; }
.bv-cr-btns .bv-btn { min-width: 150px; }
.bv-cr-btns .bv-btn.small { font-size: 12px; padding: 5px 10px; min-width: 0; }
.bv-cr-foot { display: flex; align-items: center; gap: 16px; margin-top: 4px; }
.bv-cr-foot .bv-btn { font-size: 17px; padding: 11px 26px; letter-spacing: 0.12em; text-transform: uppercase; }
.bv-cr-foot .hint { font-size: 12px; color: var(--bv-muted); }
.bv-cr-fallback { width: 200px; height: 280px; border-radius: 10px; border: 2px solid var(--rc); background: linear-gradient(160deg, #2a2622, #15120f);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--bv-text); padding: 12px; box-sizing: border-box; text-align: center; }
.bv-cr-fallback .g { font-size: 56px; color: var(--rc); text-shadow: 0 0 18px var(--rc); }
/* extras: gear + raw gems found with the cards */
.bv-cr-extras { display: flex; flex-direction: column; align-items: center; gap: 7px; width: 100%; opacity: 0; transform: translateY(10px);
  transition: opacity 0.35s ease, transform 0.35s ease; }
.bv-cr-extras.show { opacity: 1; transform: none; }
.bv-cr-extras .lbl { display: flex; align-items: center; gap: 12px; width: min(760px, 100%); font-size: 11px; font-weight: 700; letter-spacing: 0.26em;
  text-transform: uppercase; color: var(--bv-muted); }
.bv-cr-extras .lbl::before, .bv-cr-extras .lbl::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(255,210,94,0.35), transparent); }
.bv-cr-extras .items { display: flex; flex-wrap: wrap; gap: 10px 12px; justify-content: center; align-items: center; }
.bv-cr-extras .items > * { opacity: 0; transform: translateY(6px) scale(0.96); transition: opacity 0.3s ease, transform 0.3s cubic-bezier(.2,1.4,.4,1); }
.bv-cr-extras.show .items > * { opacity: 1; transform: none; }
.bv-cr-extras .gems { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; max-width: 330px; }
.bv-cr-extras .up { font-size: 11.5px; color: var(--bv-good); align-self: center; }
.bv-cr-extras.show .bvg-tile.r-epic, .bv-cr-extras.show .bvg-tile.r-legendary { animation: bv-cr-gearpop 0.9s ease-out 0.15s both; }
.bv-cr-extras.calm .bvg-tile { animation: none !important; }
@keyframes bv-cr-gearpop { 0% { box-shadow: 0 0 0 0 var(--rc), 0 0 40px 10px var(--rc); filter: brightness(1.7); } 100% { filter: none; } }
`;

function frontElement(card) {
  try {
    if (typeof cardArt.cardElement === 'function') return cardArt.cardElement(card, { size: 'lg' });
  } catch (err) { console.warn('[chest] cardElement failed', err); }
  const def = CARDS[card.id];
  const r = RARITIES[def.rarity];
  return el('div.bv-cr-fallback', { style: { '--rc': r.color } }, el('div', r.name), el('div.g', def.glyph), el('b', def.name), el('div', cardText(card.id, card.level)));
}

function backCanvas(card, w = 256, h = 384, onUpdate = null) {
  try {
    if (typeof cardArt.drawCardCanvas === 'function') return cardArt.drawCardCanvas(card, { width: w, height: h, faceDown: true, onUpdate });
  } catch (err) { console.warn('[chest] card back failed', err); }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, '#3a2412'); gr.addColorStop(1, '#140c06');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d99a3a'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#ffb347'; g.font = `bold ${w * 0.4}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('◈', w / 2, h / 2);
  return c;
}

export function createReveal(ctx) {
  injectStyle('chest-reveal', CSS);
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  let run = null; // current reveal
  // chest:open carries the gear + gems granted with the cards. This listener is registered before chest.js's own
  // chest:open handler (which calls open()), so the extras are known by the time the reveal opens.
  let lastExtras = null;
  ctx.events.on('chest:open', (e) => { lastExtras = { gear: (e?.gear || []).filter((g) => g?.item), gems: e?.gems || [] }; });

  /** Fallback when open() was called without a chest:open payload: match the chest's ids to the newest owned items. */
  function deriveExtras(chest) {
    const gear = [];
    for (const [kind, ids] of [['pickaxe', chest?.pickaxes], ['weapon', chest?.weapons]]) {
      const list = ctx.state.gear?.[kind === 'pickaxe' ? 'pickaxes' : 'weapons'] || [];
      const used = new Set();
      for (const id of ids || []) {
        const item = [...list].reverse().find((g) => g.id === id && !used.has(g.uid));
        if (item) { used.add(item.uid); gear.push({ kind, item }); }
      }
    }
    return { gear, gems: (chest?.gems || []).filter((g) => GEMS[g.id]) };
  }

  function open({ cards, chest, origin, onCollect }) {
    close(true);
    const ordered = cards.map((c, i) => ({ card: c, i }))
      .sort((a, b) => RARITY_ORDER.indexOf(CARDS[a.card.id]?.rarity) - RARITY_ORDER.indexOf(CARDS[b.card.id]?.rarity) || a.card.level - b.card.level || a.i - b.i)
      .map((x) => x.card);
    const prevOwned = ctx.state.cards.filter((c) => !cards.some((n) => n.uid === c.uid));
    const isDup = ordered.map((c, i) => prevOwned.some((p) => p.id === c.id) || ordered.slice(0, i).some((p) => p.id === c.id));

    const r = { t: 0, cards: ordered, isDup, chest, origin: origin.clone(), cols: [], meshes: [], flipped: 0, done: false, openedAt: performance.now(), onCollect, panel: null, offs: [] };
    run = r;

    // ---------------------------------------------------------------- DOM
    const goldNum = el('span.num', '0');
    const goldRow = el('div.bv-cr-gold', el('span.coin'), el('span', '+', goldNum), el('span.lbl', 'gold'));
    const row = el('div.bv-cr-row');
    const measure = el('div', { style: { position: 'absolute', visibility: 'hidden', left: '-9999px', top: '0' } });
    document.body.appendChild(measure);
    ordered.forEach((card, i) => {
      const def = CARDS[card.id];
      const rc = RARITIES[def.rarity].color;
      const front = frontElement(card);
      measure.appendChild(front);
      let w = front.offsetWidth, h = front.offsetHeight;
      if (!(w > 40 && h > 60)) { w = 210; h = 294; }
      const back = el('div.face.back', backCanvas(card, Math.round(w * 2), Math.round(h * 2)));
      // the face's hover title would name the card while it is still face-down: it goes back on at the turn
      front.dataset.cardTitle = front.title || '';
      front.removeAttribute('title');
      const frontFace = el('div.face.front', front);
      const flip = el('div.bv-cr-flip', { style: { width: `${w}px`, height: `${h}px` } }, back, frontFace);
      const burst = el('div.bv-cr-burst', { style: { '--rc': rc } });
      const rays = el('div.bv-cr-rays', { style: { '--rc': rc } });
      const stage = el('div.bv-cr-stage', rays, burst, flip);
      const dupTag = isDup[i] ? el('span.bv-cr-tag.dup', 'Duplicate') : null;
      const tags = el('div.bv-cr-tags',
        isDup[i] ? dupTag : el('span.bv-cr-tag.new', 'New'),
        el('span.bv-cr-tag.rar', { style: { '--rc': rc } }, RARITIES[def.rarity].name),
        card.level > 1 ? el('span.bv-cr-tag.lvl', `Level ${card.level}`) : null);
      const btns = el('div.bv-cr-btns');
      const info = el('div.bv-cr-info',
        tags,
        el('div.bv-cr-what', cardText(card.id, card.level)),
        el('div.bv-cr-sell', isDup[i] ? 'Spare copy — sells for ' : 'Sell value ', el('b', `${cardSellValue(card)}g`)),
        btns);
      const col = el(`div.bv-cr-col.${def.rarity}`, { dataset: { uid: String(card.uid) }, style: { '--rc': rc, width: `${Math.max(230, w + 24)}px` } }, stage, info);
      row.appendChild(col);
      r.cols.push({ i, card, col, flip, back, frontFace, burst, rays, info, btns, front, w, h, rarity: def.rarity, dupTag,
        flipAt: T_FLIP0 + T_FLIP_GAP * i, flipped: false, faceUp: false, pose: {} });
    });
    measure.remove();
    // ---------------------------------------------------------------- extras: gear + raw gems
    const extras = lastExtras || deriveExtras(chest);
    lastExtras = null;
    r.extras = extras;
    r.gearCols = [];
    let extrasRow = null;
    if (extras.gear.length || extras.gems.length) {
      const items = el('div.items');
      for (const g of extras.gear) {
        const slot = el('div.bv-cr-gear');
        r.gearCols.push({ ...g, slot, isNew: !(ctx.state.gear?.[g.kind === 'pickaxe' ? 'pickaxes' : 'weapons'] || []).some((x) => x.id === g.item.id && x.uid !== g.item.uid) });
        items.appendChild(slot);
      }
      if (extras.gems.length) items.appendChild(el('div.gems', ...extras.gems.map((g) => gemChip(g.id, g.n || 1))));
      [...items.children].forEach((c, i) => { c.style.transitionDelay = `${0.08 + i * 0.12}s`; });
      const what = [
        extras.gear.length ? (extras.gear.length === 1 ? (extras.gear[0].kind === 'pickaxe' ? 'a pickaxe' : 'a weapon') : `${extras.gear.length} items`) : null,
        extras.gems.length ? `${extras.gems.reduce((a, g) => a + (g.n || 1), 0)} raw gem${extras.gems.reduce((a, g) => a + (g.n || 1), 0) > 1 ? 's' : ''}` : null,
      ].filter(Boolean).join(' + ');
      extrasRow = el('div.bv-cr-extras', el('div.lbl', `Also inside · ${what}`), items);
      r.extrasRow = extrasRow;
    }

    const collect = el('button.bv-btn.gold', { 'data-test': 'chest-collect', onclick: () => doCollect() }, 'Collect & dig deeper');
    const sellAll = el('button.bv-btn.bv-cr-sellall', { 'data-test': 'chest-sell-dupes', style: { display: 'none' }, onclick: () => {
      let total = 0, n = 0;
      for (const c of chestDuplicates()) { const res = ctx.actions.sellCard(c.card.uid); if (res.ok) { c.soldFor = res.gold; total += res.gold; n++; } }
      if (n) ctx.ui.toast(`Sold ${n} duplicate${n > 1 ? 's' : ''} for ${total}g`, 'gold');
      refreshButtons();
    } });
    r.sellAll = sellAll;
    const foot = el('div.bv-cr-foot', collect, sellAll, el('span.hint', 'E / Enter'));
    const body = el('div.bv-cr', goldRow, row, extrasRow, foot);
    r.goldNum = goldNum; r.goldRow = goldRow;

    const L = ctx.progression?.currentLayer?.();
    const plus = [
      extras.gear.filter((g) => g.kind === 'pickaxe').length ? 'a pickaxe' : null,
      extras.gear.filter((g) => g.kind === 'weapon').length ? 'a weapon' : null,
      extras.gems.length ? 'gems' : null,
    ].filter(Boolean);
    r.panel = ctx.ui.openPanel({
      id: 'chest', title: L?.isCore ? 'Crystal Core Vault' : 'Vault Chest', accent: '#ffd25e', closeOnE: false,
      subtitle: `${L ? `${L.displayName} · ` : ''}${ordered.length === 1 ? 'a card' : `${ordered.length} cards`} inside${plus.length ? ` + ${plus.join(', ')}` : ''}`,
      render(b) { if (!b.contains(body)) b.appendChild(body); },
      onClose: () => { finishCleanup(); try { ctx.progression.closeChest(); } catch (err) { console.error(err); } },
    });
    if (r.panel?.el) {
      r.panel.el.classList.add('bv-cr-panel', 'intro');
      if (ordered.length === 1) r.panel.el.classList.add('single');
      if (extrasRow) r.panel.el.classList.add('has-extras');
      r.panel.el.parentElement?.classList.add('bv-cr-wrap');
    }
    r.offs.push(ctx.events.on('cards:changed', () => refreshButtons()));
    r.offs.push(ctx.events.on('gear:changed', () => refreshGear()));
    refreshButtons();
    refreshGear();

    // ---------------------------------------------------------------- 3D cards
    const cam = ctx.camera;
    ordered.forEach((card, i) => {
      const g = new THREE.Group();
      let backTex = null;
      const canvas = backCanvas(card, 512, Math.round(512 * (r.cols[i].h / r.cols[i].w)), () => { if (backTex) backTex.needsUpdate = true; });
      backTex = new THREE.CanvasTexture(canvas);
      backTex.colorSpace = THREE.SRGBColorSpace;
      backTex.anisotropy = 4;
      const mBack = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map: backTex, toneMapped: false, transparent: true }));
      // during the flight BOTH sides show the card back (the spin shows either side): the face is only ever revealed
      // by the DOM flip after the hand-off — never give mFace the face texture or a DoubleSide face material
      const mFace = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map: backTex, toneMapped: false, transparent: true }));
      mFace.rotation.y = Math.PI;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color('#ffc65a').multiplyScalar(1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      halo.scale.set(2.2, 2.2, 1);
      halo.position.z = -0.02;
      g.add(halo, mBack, mFace);
      g.renderOrder = 20;
      for (const m of [mBack, mFace, halo]) m.renderOrder = 20;
      g.visible = false;
      ctx.scene.add(g);
      const col = r.cols[i];
      r.meshes.push({ g, mBack, mFace, halo, backTex, aspect: col.w / col.h, start: i * 0.06, side: i - (ordered.length - 1) / 2 });
    });
    cam.updateMatrixWorld();
    r.camQ = cam.getWorldQuaternion(new THREE.Quaternion()); // the camera may sit inside a shake rig
    return r;
  }

  function slotTarget(col) {
    const cam = ctx.camera;
    const rect = col.flip.getBoundingClientRect();
    const W = window.innerWidth || 1, H = window.innerHeight || 1;
    const nx = ((rect.left + rect.width / 2) / W) * 2 - 1;
    const ny = -(((rect.top + rect.height / 2) / H) * 2 - 1);
    const d = 1.5;
    const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * d;
    const halfW = halfH * cam.aspect;
    cam.updateMatrixWorld();
    const pos = cam.localToWorld(new THREE.Vector3(nx * halfW, ny * halfH, -d));
    const hgt = (rect.height / H) * 2 * halfH;
    return { pos, h: hgt > 0.01 ? hgt : 0.4 };
  }

  function refreshButtons() {
    const r = run;
    if (!r) return;
    const st = ctx.state;
    if (r.sellAll) {
      const d = chestDuplicates();
      const g = d.reduce((a, c) => a + cardSellValue(c.card), 0);
      r.sellAll.style.display = d.length > 1 ? '' : 'none';
      r.sellAll.textContent = `Sell ${d.length} duplicates +${g}g`;
    }
    for (const col of r.cols) {
      const { card, btns } = col;
      btns.innerHTML = '';
      const copies = st.cards.filter((c) => c.id === card.id).length;
      if (col.dupTag) col.dupTag.textContent = copies > 1 ? `Duplicate · you own ${copies}` : 'Duplicate';
      const owned = st.cards.find((c) => c.uid === card.uid);
      if (!owned) { btns.appendChild(el('div.bv-cr-sold', `Sold +${col.soldFor ?? cardSellValue(card)}g`)); continue; }
      const equipped = ctx.actions.isEquipped(card.uid);
      if (equipped) {
        btns.appendChild(el('button.bv-btn.good', { disabled: true, 'data-test': `chest-equip-${card.uid}` }, 'Equipped ✓'));
        // this copy is in use — offer to sell one of your OTHER copies instead
        const spare = st.cards.filter((c) => c.id === card.id && c.uid !== card.uid && !ctx.actions.isEquipped(c.uid)).sort((a, b) => a.level - b.level)[0];
        if (spare) btns.appendChild(el('button.bv-btn.gold', { 'data-test': `chest-sell-spare-${card.uid}`, onclick: () => {
          const res = ctx.actions.sellCard(spare.uid);
          if (res.ok) ctx.ui.toast(`Sold a spare ${CARDS[card.id].name} for ${res.gold}g`, 'gold');
          refreshButtons();
        } }, `Sell a spare +${cardSellValue(spare)}g`));
        continue;
      }
      const btn = el('button.bv-btn.good', { 'data-test': `chest-equip-${card.uid}`, onclick: () => equip(col) }, 'Equip');
      btns.appendChild(btn);
      // a spare copy can be sold right here
      if (copies > 1) btns.appendChild(el('button.bv-btn.gold', { 'data-test': `chest-sell-${card.uid}`, onclick: () => sell(col) }, `Sell +${cardSellValue(card)}g`));
      if (col.showReplace) {
        st.equipped.forEach((uid, slot) => {
          const other = uid != null ? st.cards.find((c) => c.uid === uid) : null;
          if (!other) return;
          btns.appendChild(el('button.bv-btn.small', { 'data-test': `chest-replace-${card.uid}-${slot}`, onclick: () => equip(col, slot) }, `Replace ${CARDS[other.id].name}`));
        });
      }
    }
  }

  /** (Re)build the gear tiles of the extras row: rarity tile + Equip (gear-equip-<uid>) / ✓ Equipped. */
  function refreshGear() {
    const r = run;
    if (!r?.gearCols?.length) return;
    const st = ctx.state;
    if (r.extrasRow?.classList.contains('show')) r.extrasRow.classList.add('calm'); // the reveal pop plays once
    for (const g of r.gearCols) {
      const { kind, item } = g;
      const owned = ctx.actions.findGear?.(kind, item.uid);
      const equipped = st.gear?.[kind] === item.uid;
      const cur = st.gear?.[kind] != null ? ctx.actions.findGear?.(kind, st.gear[kind]) : null;
      const curScore = gearScore(kind, cur?.id ?? null);
      const acts = [];
      if (!owned) acts.push(el('span.up', { style: { color: 'var(--bv-gold)' } }, 'Sold'));
      else if (equipped) acts.push(el('button.bv-btn.good', { disabled: true, 'data-test': `gear-equip-${item.uid}` }, '✓ Equipped'));
      else {
        acts.push(el('button.bv-btn.good', { 'data-test': `gear-equip-${item.uid}`, onclick: () => {
          const res = ctx.actions.equipGear(kind, item.uid);
          if (res?.ok) ctx.ui.toast(`Equipped ${gearName(kind, item.id)}`, 'good');
          else ctx.ui.toast(res?.reason || 'Cannot equip', 'bad');
        } }, 'Equip'));
        if (gearScore(kind, item.id) > curScore + 1e-9) acts.push(el('span.up', { title: `Better than your ${gearName(kind, cur?.id ?? null)}` }, '▲ Better than equipped'));
      }
      const tile = gearTile({ kind, id: item.id, uid: item.uid, equipped, compact: true, actions: acts,
        callout: g.isNew ? (kind === 'pickaxe' ? 'New pickaxe!' : 'New weapon!') : null });
      g.slot.replaceChildren(tile);
    }
  }

  function sell(col) {
    const res = ctx.actions.sellCard(col.card.uid);
    if (res.ok) { col.soldFor = res.gold; ctx.ui.toast(`Sold ${CARDS[col.card.id].name} for ${res.gold}g`, 'gold'); }
    else ctx.ui.toast(res.reason || 'Cannot sell', 'bad');
    refreshButtons();
  }
  /** Spare copies among this chest's cards (not equipped, and you own another copy). */
  function chestDuplicates() {
    const st = ctx.state;
    return (run?.cols || []).filter((c) => st.cards.some((x) => x.uid === c.card.uid) && !ctx.actions.isEquipped(c.card.uid) && st.cards.filter((x) => x.id === c.card.id).length > 1);
  }

  function equip(col, slot) {
    const st = ctx.state;
    const uid = col.card.uid;
    let res = ctx.actions.equipCard(uid, slot);
    if (!res.ok && slot == null) {
      // same card already equipped → swap this copy into its slot
      const same = st.equipped.findIndex((u) => u != null && u !== uid && st.cards.find((c) => c.uid === u)?.id === col.card.id);
      if (same !== -1) res = ctx.actions.equipCard(uid, same);
      else if (st.equipped.every((u) => u != null)) { col.showReplace = true; refreshButtons(); ctx.ui.toast('Both slots are full — pick a card to replace', 'info'); return; }
    }
    if (res.ok) { col.showReplace = false; ctx.ui.toast(`Equipped ${CARDS[col.card.id].name}`, 'good'); }
    else ctx.ui.toast(res.reason || 'Cannot equip', 'bad');
    refreshButtons();
  }

  /** Start card i turning (at reveal time `at`). The face itself only shows once poseCol() sees it pass 90°. */
  function flipCol(r, i, at) {
    const col = r.cols[i];
    if (!col || col.flipped) return;
    col.flipped = true;
    if (at != null) col.flipAt = at;
    col.flip.classList.add('dealt', 'up');
    r.flipped++;
    ctx.events.emit('card:flip', { index: i, card: col.card });
  }

  /** The card is edge-on: swap to the face and fire the rarity burst (epic / legendary add the rays). */
  function revealFace(col) {
    if (col.faceUp) return;
    col.faceUp = true;
    col.flip.classList.add('face-up');
    if (col.front.dataset.cardTitle) col.front.title = col.front.dataset.cardTitle;
    col.burst.classList.remove('go'); void col.burst.offsetWidth; col.burst.classList.add('go');
    if (col.rarity === 'epic' || col.rarity === 'legendary') col.rays.classList.add('on');
  }

  function setStyle(col, key, node, value) {
    if (col.pose[key] === value) return;
    col.pose[key] = value;
    node.style.transform = value;
  }

  /** Pose one DOM card for reveal time r.t: deal pop → anticipation (lift + tremble) → turn (lift, face swap at 90°). */
  function poseCol(r, col) {
    if (!r.handed) return; // still flying in 3D (and the slot rect must stay untransformed for slotTarget)
    const t = r.t;
    const p = col.flipped ? Math.max(0, (t - col.flipAt) / FLIP_DUR) : 0;
    const theta = flipAngle(p);
    if (col.flipped && p >= FLIP_MID) revealFace(col);
    if (col.flipped && p >= 0.8) col.info.classList.add('show');
    // container: 2D only (lift / tremble / pop) — the faces do the 3D turn
    let s = 1, ty = 0, rz = 0;
    const d = (t - (r.handT ?? t)) / 0.3;
    if (d < 1) s *= 1 + 0.06 * (1 - d) * (1 - d);
    if (!col.flipped) {
      const a = Math.min(1, Math.max(0, (t - (col.flipAt - T_ANTIC)) / T_ANTIC));
      if (a > 0) { ty -= 5 * a * a; s *= 1 + 0.025 * a * a; rz = Math.sin(t * 52 + col.i * 1.7) * 1.6 * Math.sin(Math.PI * a); }
    } else if (p < 1) {
      const w = Math.sin(Math.PI * p);
      ty -= 5 * (1 - p) + 10 * w;
      s *= 1 + 0.025 * (1 - p) + 0.06 * w;
    }
    const big = Math.abs(ty) > 0.01 || Math.abs(rz) > 0.01 || Math.abs(s - 1) > 1e-4;
    setStyle(col, 'box', col.flip, big ? `translateY(${ty.toFixed(2)}px) rotate(${rz.toFixed(2)}deg) scale(${s.toFixed(4)})` : '');
    // faces: one physical card — the front is the back turned 180° about Y
    setStyle(col, 'back', col.back, theta <= 0 ? '' : `perspective(${PERSP}px) rotateY(${theta.toFixed(2)}deg)`);
    setStyle(col, 'front', col.frontFace, col.flipped && p >= 1 ? 'none' : `perspective(${PERSP}px) rotateY(${(theta - 180).toFixed(2)}deg)`);
  }

  function poseAll(r) { for (const col of r.cols) poseCol(r, col); }

  function finishReveal() {
    const r = run;
    if (!r) return;
    const t0 = r.t;
    r.t = Math.max(r.t, T_FLIP0 + T_FLIP_GAP * (r.cols.length - 1) + FLIP_DUR + 0.01);
    // a card caught mid-turn keeps turning from where it is (the skip moves the clock, not the card)
    for (const c of r.cols) if (c.flipped && t0 < c.flipAt + FLIP_DUR) c.flipAt += r.t - t0;
    handoff(r);
    // cards that haven't turned yet turn together now (still face-down until they pass 90°, ~0.2 s)
    r.cols.forEach((_, i) => flipCol(r, i, r.t));
    r.goldNum.textContent = String(r.chest.gold);
    r.goldRow.classList.add('show');
    r.extrasRow?.classList.add('show');
    r.done = true;
    poseAll(r);
  }

  function handoff(r) {
    if (r.handed) return;
    r.handed = true;
    r.handT = r.t;
    for (const m of r.meshes) m.g.visible = false;
    for (const c of r.cols) c.flip.classList.add('dealt');
    r.panel?.el?.classList.remove('intro');
  }

  function doCollect() {
    if (!run) return;
    ctx.ui.closePanel(); // → onClose → finishCleanup + progression.closeChest()
  }

  function finishCleanup() {
    const r = run;
    if (!r) return;
    run = null;
    r.offs.forEach((off) => off());
    for (const m of r.meshes) {
      m.g.removeFromParent();
      m.backTex.dispose();
      m.mBack.material.dispose(); m.mFace.material.dispose(); m.halo.material.dispose();
    }
  }

  function close(silent) {
    if (!run) return;
    if (silent) finishCleanup();
    else doCollect();
  }

  window.addEventListener('keydown', (e) => {
    if (!run || e.repeat || !ctx.ui.isPanelOpen('chest')) return;
    if (!['KeyE', 'Enter', 'NumpadEnter', 'Space'].includes(e.code)) return;
    if (performance.now() - run.openedAt < 350) return;
    if (e.target && /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.code !== 'KeyE') return;
    e.preventDefault();
    if (!run.done) finishReveal(); else doCollect();
  });

  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  /** Turn angle (deg) at flip progress p: accelerates to edge-on (90° at FLIP_MID), then snaps over with a small overshoot. */
  function flipAngle(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 180;
    if (p < FLIP_MID) { const u = p / FLIP_MID; return 90 * u * u; }
    const u = (p - FLIP_MID) / (1 - FLIP_MID) - 1, c1 = 1.5;
    return 90 + 90 * (1 + (c1 + 1) * u * u * u + c1 * u * u);
  }
  const tmpQ = new THREE.Quaternion();
  const spinQ = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);

  function update(dt) {
    const r = run;
    if (!r) return;
    r.t += dt;
    // 3D flight
    if (!r.handed) {
      r.meshes.forEach((m, i) => {
        const lt = (r.t - m.start) / (T_FLIGHT - m.start * 0.5);
        if (lt <= 0) { m.g.visible = false; return; }
        m.g.visible = true;
        const k = easeInOut(Math.min(1, lt));
        const tgt = slotTarget(r.cols[i]);
        const p0 = r.origin;
        const p1 = r.origin.clone().add(new THREE.Vector3(m.side * 0.7, 2.1, 0.4));
        const a = p0.clone().lerp(p1, k), b = p1.clone().lerp(tgt.pos, k);
        m.g.position.copy(a.lerp(b, k));
        const s = THREE.MathUtils.lerp(0.18, tgt.h, Math.pow(k, 0.7));
        m.g.scale.set(s * m.aspect, s, 1);
        spinQ.setFromAxisAngle(yAxis, (1 - k) * Math.PI * 4 * (m.side >= 0 ? 1 : -1));
        tmpQ.copy(r.camQ).multiply(spinQ);
        m.g.quaternion.copy(tmpQ);
        m.halo.material.opacity = 0.85 * (1 - k * 0.7);
      });
      if (r.t >= T_FLIGHT + 0.06) handoff(r);
    }
    // gold
    if (r.t > 0.55) {
      r.goldRow.classList.add('show');
      const k = Math.min(1, (r.t - 0.55) / 0.9);
      r.goldNum.textContent = String(Math.round(r.chest.gold * (1 - Math.pow(1 - k, 3))));
    }
    // flips
    for (let i = 0; i < r.cols.length; i++) if (r.t >= r.cols[i].flipAt) flipCol(r, i);
    poseAll(r);
    // extras slide in once the last card has turned
    if (r.extrasRow && r.t >= T_FLIP0 + T_FLIP_GAP * Math.max(0, r.cols.length - 1) + FLIP_DUR * 0.7) r.extrasRow.classList.add('show');
    if (!r.done && r.flipped === r.cols.length && r.t >= T_FLIP0 + T_FLIP_GAP * (r.cols.length - 1) + FLIP_DUR) r.done = true;
  }

  return { open, update, finishReveal, close, isOpen: () => !!run, isDone: () => !!run?.done };
}
