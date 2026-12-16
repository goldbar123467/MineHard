// BEDROCK VAULT — card visuals (DOM + canvas + 3D material). OWNER: agent 3 (cards & forge).
// Used by: chest reveal (agent 2), inventory/forge (agent 3), shop (agent 4).
//
//   configureCardArt({ assets })   called once by cards.js with ctx.assets. Cards then show the player's picture
//                                  from assets/cards/<id>.(png|webp|jpg) (card back: _back.*) when present, else the
//                                  procedural illustration for that card.
//
//   cardElement(card, opts) → HTMLElement (.bv-card), synchronous. `card` is { id, level, uid? }.
//     opts.size      'xs' | 'sm' | 'md' (default) | 'lg' | 'xl'   (140×196 px at sm … 266×372 at xl)
//     opts.showNext  true → adds the next-level line inside the card with the changed words highlighted
//     opts.badge     string (legacy single badge, e.g. 'Equipped')
//     opts.badges    [{ text, kind }]  kind: 'equipped' | 'new' | 'count' | 'ready' | 'info'
//     opts.equipped  true → EQUIPPED badge;  opts.isNew → NEW badge;  opts.count (n > 1) → ×n badge
//     opts.faceDown  true → card back
//     opts.holo      false → no tilt / foil (static);  default true (pointer-tracked holo foil, rarity-scaled)
//     opts.popPip    level number whose pip plays the "just filled" animation (forge)
//     The element is tagged data-id / data-uid / data-rarity / data-level.
//
//   drawCardCanvas(card, { width = 256, height = 384, faceDown = false, onUpdate }) → HTMLCanvasElement, synchronous.
//     Painted immediately (procedural art if the picture isn't loaded yet). If the player's picture finishes loading
//     later, the SAME canvas is repainted and onUpdate(canvas) is called — set `texture.needsUpdate = true` there.
//     canvas.ready is a Promise that resolves (with the canvas) once the final paint is done.
//
//   createCardTexture(card, { width = 512, height = 716, faceDown }) → THREE.CanvasTexture (sRGB) that refreshes
//     itself when the picture loads.
//   createHoloCardMaterial(texture, rarity, { backTexture, intensity }) → THREE.ShaderMaterial with view-angle
//     iridescence + glitter + glare (see holo.js). For the 3D chest-reveal cards.
//   createHoloCardMesh(card, { width = 1, faceDownBack = true }) → THREE.Mesh (plane 1 × 1.4) with the holo
//     material on the face and the card back on the reverse. mesh.userData.setCard(card) repaints it.
//
//   artURL(id)            → URL of the art to show for a card id (player picture or procedural data URL)
//   richTextNodes(text, { changed }) → DocumentFragment with numbers (and diff-changed words) wrapped in <b>
//   RARITY_STYLE[rarity]  → { hi, lo, frame } palette used by the frames

import * as THREE from 'three';
import { CARDS, RARITIES, cardText, MAX_CARD_LEVEL } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';
import { paintCardArt, paintCardBack } from './artPainters.js';
import { HOLO_CSS, HOLO_TILT, HOLO_INTENSITY, attachHolo, glitterURL, createHoloCardMaterial } from './holo.js';
import { tokenize, isNumberToken, diffWords } from './textDiff.js';

export { createHoloCardMaterial };

export const RARITY_STYLE = {
  common: {
    hi: '#dde5ec', lo: '#4a525a',
    frame: [[0, '#4b535b'], [0.18, '#cfd7de'], [0.38, '#5f676f'], [0.62, '#a3adb6'], [0.82, '#3c434a'], [1, '#b3bdc6']],
  },
  rare: {
    hi: '#93d4ff', lo: '#0f3a66',
    frame: [[0, '#0d3460'], [0.18, '#86ceff'], [0.4, '#1b5fa2'], [0.62, '#5db1ff'], [0.82, '#0b2b50'], [1, '#9ad8ff']],
  },
  epic: {
    hi: '#e2b6ff', lo: '#3b1066',
    frame: [[0, '#350d5e'], [0.18, '#dfaaff'], [0.4, '#6a26ab'], [0.62, '#bb78ff'], [0.82, '#270945'], [1, '#e8c2ff']],
  },
  legendary: {
    hi: '#ffdc7d', lo: '#6b3f05',
    frame: [[0, '#6b3f05'], [0.16, '#ffeaa6'], [0.36, '#c08214'], [0.56, '#ffd35e'], [0.78, '#7a4a06'], [1, '#fff1bd']],
  },
};
const BACK_STYLE = { hi: '#ffcf8a', lo: '#3a240f', frame: [[0, '#3a240f'], [0.2, '#c98a3a'], [0.45, '#5a3a18'], [0.7, '#b07430'], [1, '#2e1c0b']] };
const FONT = '"Bahnschrift", "DIN Alternate", "Segoe UI", system-ui, sans-serif';

/** Set CSS custom properties on an element. */
export function setVars(node, vars) { for (const [k, v] of Object.entries(vars)) node.style.setProperty(k, v); return node; }

const frameCSS = (stops) => `linear-gradient(145deg, ${stops.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(', ')})`;

const CSS = `
.bv-card { position: relative; display: inline-block; flex: 0 0 auto; vertical-align: top; width: 14em; height: 19.6em; font-size: 12.5px;
  perspective: 900px; color: var(--bv-text, #efe6da); font-family: var(--bv-font, ${FONT}); user-select: none; -webkit-user-select: none;
  text-align: left; line-height: 1.2; }
.bv-card.xs { font-size: 8px; } .bv-card.sm { font-size: 10px; } .bv-card.md { font-size: 12.5px; }
.bv-card.lg { font-size: 15.5px; } .bv-card.xl { font-size: 19px; }
.bv-card .bv-card-rot { position: absolute; inset: 0; border-radius: 0.72em; }
.bv-card .bv-card-face { position: absolute; inset: 0; border-radius: 0.72em; overflow: hidden; isolation: isolate; background: var(--frame);
  box-shadow: 0 0.55em 1.5em rgba(0,0,0,0.6), 0 0 0 1px rgba(0,0,0,0.85); }
.bv-card.r-epic .bv-card-face { box-shadow: 0 0.55em 1.5em rgba(0,0,0,0.6), 0 0 0 1px rgba(0,0,0,0.85), 0 0 1.1em color-mix(in srgb, var(--rc) 45%, transparent); }
.bv-card.r-legendary .bv-card-face { animation: bv-card-legend 2.6s ease-in-out infinite; }
@keyframes bv-card-legend { 0%, 100% { box-shadow: 0 0.55em 1.5em rgba(0,0,0,0.6), 0 0 0 1px rgba(0,0,0,0.85), 0 0 0.8em rgba(255,181,46,0.35); }
  50% { box-shadow: 0 0.55em 1.5em rgba(0,0,0,0.6), 0 0 0 1px rgba(0,0,0,0.85), 0 0 1.8em rgba(255,200,80,0.7); } }
.bv-card .bv-card-art { position: absolute; inset: 0.5em; border-radius: 0.4em; background: #120f0c center / cover no-repeat; z-index: 1; }
.bv-card .bv-card-shade { position: absolute; inset: 0.5em; border-radius: 0.4em; z-index: 2; pointer-events: none;
  background: linear-gradient(to bottom, rgba(6,5,4,0.88) 0, rgba(6,5,4,0.45) 2.6em, rgba(6,5,4,0) 4.4em); }
.bv-card .bv-card-edge { position: absolute; inset: 0.5em; border-radius: 0.4em; z-index: 7; pointer-events: none;
  box-shadow: inset 0 0 0 1px rgba(0,0,0,0.85), inset 0 0 0 0.13em color-mix(in srgb, var(--rc-hi) 35%, transparent), inset 0 0 1.6em rgba(0,0,0,0.55); }
.bv-card .bv-card-head { position: absolute; left: 0.5em; right: 0.5em; top: 0.5em; z-index: 3; display: flex; align-items: center; gap: 0.45em;
  padding: 0.5em 0.6em 0.4em 0.5em; }
.bv-card .bv-card-glyph { flex: 0 0 auto; width: 1.7em; height: 1.7em; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-size: 0.95em; color: #fff; background: radial-gradient(circle at 35% 30%, var(--rc-hi), var(--rc) 55%, var(--rc-lo) 100%);
  box-shadow: 0 0 0 0.12em rgba(0,0,0,0.75), 0 0 0.7em color-mix(in srgb, var(--rc) 70%, transparent); text-shadow: 0 1px 1px rgba(0,0,0,0.7); }
.bv-card .bv-card-name { flex: 1; min-width: 0; font-weight: 800; font-size: 1.02em; line-height: 1.05; letter-spacing: 0.01em; color: #fff7ec;
  text-shadow: 0 1px 0 #000, 0 0 0.6em rgba(0,0,0,0.95); }
.bv-card .bv-card-plate { position: absolute; left: 0.5em; right: 0.5em; bottom: 0.5em; z-index: 3; padding: 1.9em 0.7em 0.5em;
  border-radius: 0 0 0.4em 0.4em; text-align: center;
  background: linear-gradient(to bottom, rgba(9,7,6,0) 0, rgba(9,7,6,0.84) 1.75em, rgba(9,7,6,0.95) 100%); }
.bv-card .bv-card-tag { font-size: 0.68em; font-style: italic; color: rgba(239,230,218,0.62); line-height: 1.25; }
.bv-card .bv-card-rule { height: 1px; margin: 0.38em 8% 0.42em; background: linear-gradient(90deg, transparent, var(--rc-hi), transparent); opacity: 0.75; }
.bv-card .bv-card-text { font-size: 0.84em; line-height: 1.3; color: #f3ebe0; }
.bv-card .bv-card-text b { color: var(--rc-hi); font-weight: 800; text-shadow: 0 0 0.6em color-mix(in srgb, var(--rc) 60%, transparent); }
.bv-card .bv-card-next { margin-top: 0.42em; padding-top: 0.38em; border-top: 1px dashed rgba(255,255,255,0.14); font-size: 0.7em; line-height: 1.25; color: rgba(210,240,220,0.8); }
.bv-card .bv-card-next b { color: #7dffae; font-weight: 800; }
.bv-card .bv-card-next .lv { color: #7dffae; font-weight: 800; letter-spacing: 0.06em; }
.bv-card .bv-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 0.4em; margin-top: 0.5em; font-size: 0.6em;
  letter-spacing: 0.16em; text-transform: uppercase; color: var(--rc-hi); font-weight: 700; }
.bv-card .bv-card-pips { display: inline-flex; gap: 0.55em; align-items: center; padding: 0 0.2em; }
.bv-card .bv-card-pips i { display: block; width: 0.85em; height: 0.85em; transform: rotate(45deg); border: 0.14em solid var(--rc-hi); background: rgba(0,0,0,0.55); box-sizing: border-box; }
.bv-card .bv-card-pips i.on { background: linear-gradient(135deg, #fff, var(--rc-hi) 45%, var(--rc)); box-shadow: 0 0 0.6em var(--rc); }
.bv-card .bv-card-pips i.pop { animation: bv-pip-pop 0.9s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes bv-pip-pop { 0% { transform: rotate(45deg) scale(0.2); background: #fff; box-shadow: 0 0 0 0 #fff; }
  45% { transform: rotate(45deg) scale(2.1); background: #fff; box-shadow: 0 0 1.6em 0.5em var(--rc-hi); } 100% { transform: rotate(45deg) scale(1); } }
.bv-card .bv-card-crest { position: absolute; left: 50%; bottom: 0.02em; z-index: 8; width: 0.62em; height: 0.62em; margin-left: -0.31em;
  transform: rotate(45deg); background: var(--rc-hi); box-shadow: 0 0 0 0.1em rgba(0,0,0,0.8), 0 0 0.6em var(--rc); }
.bv-card .bv-card-badges { position: absolute; top: -0.6em; right: -0.55em; z-index: 9; display: flex; flex-direction: column; align-items: flex-end; gap: 0.3em; pointer-events: none; }
.bv-card .bv-badge { font-size: 0.66em; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; padding: 0.28em 0.7em; border-radius: 1em; white-space: nowrap;
  background: var(--bv-amber, #ffb347); color: #1a1006; box-shadow: 0 0.2em 0.6em rgba(0,0,0,0.7), 0 0 0 1px rgba(0,0,0,0.6); }
.bv-card .bv-badge.equipped { background: linear-gradient(180deg, #7dffae, #2fbf6a); color: #04210f; }
.bv-card .bv-badge.new { background: linear-gradient(180deg, #fff0b0, #ffb347); color: #2a1503; animation: bv-badge-new 1.3s ease-in-out infinite; }
.bv-card .bv-badge.count { background: #15110e; color: #f5ecdf; box-shadow: 0 0.2em 0.6em rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.3); font-size: 0.78em; letter-spacing: 0.04em; }
.bv-card .bv-badge.ready { background: linear-gradient(180deg, #c9eeff, #4fb8f0); color: #032233; }
@keyframes bv-badge-new { 50% { transform: scale(1.1); box-shadow: 0 0.2em 0.6em rgba(0,0,0,0.7), 0 0 1em rgba(255,200,90,0.8); } }
.bv-card.face-down .bv-card-art { background-size: cover; }
.bv-card.xs .bv-card-tag, .bv-card.xs .bv-card-rule { display: none; }
.bv-card.xs .bv-card-plate { padding-top: 1.4em; }
.bv-card.long .bv-card-text { font-size: 0.78em; }
.bv-card.long .bv-card-tag { display: none; }
.bv-card.long .bv-card-rule { margin-top: 0; }
${HOLO_CSS}
`;

// --------------------------------------------------------------------------- art sources
let assets = null;
const loadedImg = new Map();      // id → HTMLImageElement | null (resolved)
const procURL = new Map();        // id → data URL of the procedural art
const PROC_W = 480, PROC_H = 672; // 5:7, matches the DOM art window

/** Hook up the optional picture pipeline. Called by cards.js create() with ctx.assets. */
export function configureCardArt({ assets: a } = {}) {
  assets = a || null;
  const ready = assets?.ready || Promise.resolve();
  ready.then(() => {
    // pictures load the first time a card is drawn (drawCardCanvas / a DOM card's background), not all at start: 100 cards'
    // worth of decoded pictures would be a lot of memory on a school Chromebook. Only the card back is fetched now.
    for (const id of Object.keys(CARDS)) if (!userURL(id)) loadedImg.set(id, null);
    if (userURL('_back')) assets.cardArt('_back').then((img) => loadedImg.set('_back', img || null)).catch(() => loadedImg.set('_back', null));
    else loadedImg.set('_back', null);
    setTimeout(prewarmCardArt, 1500);
  }).catch(() => {});
}

function paintProcedural(id) {
  const c = document.createElement('canvas');
  c.width = PROC_W; c.height = PROC_H;
  const g = c.getContext('2d');
  if (id === '_back') paintCardBack(g, PROC_W, PROC_H); else paintCardArt(g, id, PROC_W, PROC_H);
  return c;
}

/** Paint every procedural illustration ahead of time, one per idle slice, so chest reveals never hitch. */
export function prewarmCardArt() {
  const queue = [...Object.keys(CARDS), '_back'].filter((id) => !procURL.has(id) && !userURL(id));
  const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 50));
  const next = () => {
    const id = queue.shift();
    if (!id) return;
    if (!procURL.has(id) && !userURL(id)) {
      const c = paintProcedural(id);
      c.toBlob((blob) => { if (blob && !procURL.has(id)) procURL.set(id, URL.createObjectURL(blob)); }, 'image/jpeg', 0.9);
    }
    idle(next, { timeout: 3000 });
  };
  idle(next, { timeout: 3000 });
}

function userURL(id) { try { return assets?.cardArtURL?.(id) || null; } catch { return null; } }

function proceduralURL(id) {
  if (!procURL.has(id)) procURL.set(id, paintProcedural(id).toDataURL('image/jpeg', 0.9));
  return procURL.get(id);
}

/** URL of the art shown for a card id ('_back' for the card back): player picture if present, else procedural. */
export function artURL(id) { return userURL(id) || proceduralURL(id); }

// --------------------------------------------------------------------------- rich text
/** Text → fragment; number tokens (+60%, ×3, 5th) and diff-changed tokens are wrapped in <b>. */
export function richTextNodes(text, { changed = null, numbers = true } = {}) {
  const frag = document.createDocumentFragment();
  const toks = changed || tokenize(text).map((t) => ({ t, changed: false }));
  let buf = '';
  const flush = () => { if (buf) { frag.appendChild(document.createTextNode(buf)); buf = ''; } };
  for (const tok of toks) {
    const hi = tok.changed ? /\S/.test(tok.t) : (numbers && !changed && isNumberToken(tok.t));
    if (hi) { flush(); frag.appendChild(el('b', tok.t)); } else buf += tok.t;
  }
  flush();
  return frag;
}

// --------------------------------------------------------------------------- DOM card
export function cardElement(card, opts = {}) {
  injectStyle('card-art', CSS);
  const def = CARDS[card.id];
  if (!def) return el('div.bv-card', '?');
  const rarity = def.rarity;
  const pal = opts.faceDown ? BACK_STYLE : RARITY_STYLE[rarity];
  const level = Math.max(1, Math.min(MAX_CARD_LEVEL, card.level || 1));
  const text = cardText(card.id, level);
  const long = text.length > 78 || (opts.showNext && level < MAX_CARD_LEVEL && text.length > 52);
  const classes = ['bv-card', opts.size || 'md', `r-${rarity}`];
  if (opts.faceDown) classes.push('face-down');
  if (long && !opts.faceDown) classes.push('long');
  if (opts.holo !== false && (rarity === 'epic' || rarity === 'legendary')) classes.push('holo-idle');
  const root = el(`div.${classes.join('.')}`, { dataset: { id: card.id, uid: card.uid ?? '', rarity, level: String(level) } });
  // custom properties must go through setProperty (Object.assign on style drops them)
  setVars(root, { '--rc': RARITIES[rarity].color, '--rc-hi': pal.hi, '--rc-lo': pal.lo, '--frame': frameCSS(pal.frame) });

  const art = el('div.bv-card-art');
  const artId = opts.faceDown ? '_back' : card.id;
  art.style.backgroundImage = `url("${artURL(artId)}")`;
  if (assets?.ready && !userURL(artId)) {
    // manifest may still be loading: upgrade to the player's picture when it arrives
    assets.ready.then(() => { const u = userURL(artId); if (u) art.style.backgroundImage = `url("${u}")`; }).catch(() => {});
  }

  const face = el('div.bv-card-face', art);
  if (!opts.faceDown) {
    const pips = el('span.bv-card-pips');
    for (let i = 1; i <= MAX_CARD_LEVEL; i++) pips.appendChild(el(`i${i <= level ? '.on' : ''}${opts.popPip === i ? '.pop' : ''}`));
    const plate = el('div.bv-card-plate',
      el('div.bv-card-tag', def.tagline || ''),
      el('div.bv-card-rule'),
      el('div.bv-card-text', richTextNodes(text)),
    );
    if (opts.showNext && level < MAX_CARD_LEVEL) {
      const d = diffWords(text, cardText(card.id, level + 1));
      plate.appendChild(el('div.bv-card-next', el('span.lv', `▲ LV ${level + 1} `), richTextNodes('', { changed: d.b })));
    }
    plate.appendChild(el('div.bv-card-foot', el('span', RARITIES[rarity].name), pips, el('span', `LV ${level}`)));
    face.append(
      el('div.bv-card-shade'),
      el('div.bv-card-head', el('span.bv-card-glyph', def.glyph || '◆'), el('span.bv-card-name', def.name)),
      plate,
    );
  }
  if (opts.holo !== false) {
    const gl = el('div.bv-holo.bv-holo-glitter');
    gl.style.backgroundImage = `url("${glitterURL()}")`;
    face.append(el('div.bv-holo.bv-holo-foil'), el('div.bv-holo.bv-holo-burst'), gl, el('div.bv-holo.bv-holo-sweep'), el('div.bv-holo.bv-holo-glare'));
  }
  face.append(el('div.bv-card-edge'));
  if (!opts.faceDown) face.append(el('div.bv-card-crest'));

  const badges = [];
  if (opts.badge) badges.push({ text: opts.badge, kind: /equip/i.test(opts.badge) ? 'equipped' : 'info' });
  if (opts.equipped) badges.push({ text: 'Equipped', kind: 'equipped' });
  if (opts.isNew) badges.push({ text: 'New', kind: 'new' });
  if (opts.count > 1) badges.push({ text: `×${opts.count}`, kind: 'count' });
  for (const b of opts.badges || []) badges.push(typeof b === 'string' ? { text: b, kind: 'info' } : b);
  const rot = el('div.bv-card-rot', face);
  if (badges.length) rot.appendChild(el('div.bv-card-badges', badges.map((b) => el(`span.bv-badge.${b.kind || 'info'}`, b.text))));
  root.appendChild(rot);
  root.title = opts.faceDown ? '' : `${def.name} — ${RARITIES[rarity].name}, level ${level}/${MAX_CARD_LEVEL}\n${text}`;
  if (opts.holo !== false) attachHolo(root, { maxTilt: HOLO_TILT[rarity] ?? 10 });
  return root;
}

// --------------------------------------------------------------------------- canvas card (for 3D textures)
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawCover(g, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const iw = img.width * s, ih = img.height * s;
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}

/** Wrap tokens ({t, b}) into centered lines. Returns line arrays of { t, w, b }. */
function layoutTokens(g, toks, maxW, font, boldFont) {
  const lines = [[]];
  let lw = 0;
  const words = [];
  for (const tok of toks) { if (/^\s+$/.test(tok.t)) continue; words.push(tok); }
  for (const w of words) {
    g.font = w.b ? boldFont : font;
    const ww = g.measureText(w.t).width;
    g.font = font;
    const sp = g.measureText(' ').width;
    const need = (lines[lines.length - 1].length ? sp : 0) + ww;
    if (lw + need > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; }
    const line = lines[lines.length - 1];
    lw += (line.length ? sp : 0) + ww;
    line.push({ t: w.t, w: ww, b: w.b, sp });
  }
  return lines;
}

function drawLines(g, lines, cx, y, lh, font, boldFont, color, hiColor) {
  for (const line of lines) {
    const total = line.reduce((a, w, i) => a + w.w + (i ? w.sp : 0), 0);
    let x = cx - total / 2;
    for (let i = 0; i < line.length; i++) {
      const w = line[i];
      if (i) x += w.sp;
      g.font = w.b ? boldFont : font;
      g.fillStyle = w.b ? hiColor : color;
      g.fillText(w.t, x, y);
      x += w.w;
    }
    y += lh;
  }
  return y;
}

function paintCanvasCard(g, card, W, H, faceDown, img) {
  const def = CARDS[card.id];
  const rarity = def.rarity;
  const pal = faceDown ? BACK_STYLE : RARITY_STYLE[rarity];
  const level = Math.max(1, Math.min(MAX_CARD_LEVEL, card.level || 1));
  const em = W / 14;
  g.save();
  g.clearRect(0, 0, W, H);
  rr(g, 0, 0, W, H, em * 0.72);
  g.save();
  g.clip();
  const fg = g.createLinearGradient(0, 0, W, H);
  for (const [t, c] of pal.frame) fg.addColorStop(t, c);
  g.fillStyle = fg; g.fillRect(0, 0, W, H);
  const f = em * 0.5, ax = f, ay = f, aw = W - 2 * f, ah = H - 2 * f;
  rr(g, ax, ay, aw, ah, em * 0.4);
  g.save();
  g.clip();
  g.fillStyle = '#120f0c'; g.fillRect(ax, ay, aw, ah);
  if (img) drawCover(g, img, ax, ay, aw, ah);
  else {
    g.save(); g.translate(ax, ay);
    // the procedural art is composed for a 5:7 window; cover-fit it
    const pw = Math.max(aw, ah * (5 / 7)), ph = pw * 1.4;
    g.translate((aw - pw) / 2, (ah - ph) / 2);
    if (faceDown) paintCardBack(g, pw, ph); else paintCardArt(g, card.id, pw, ph);
    g.restore();
  }
  if (!faceDown) {
    const textCol = '#f3ebe0';
    // top shade + header
    let sh = g.createLinearGradient(0, ay, 0, ay + em * 4.4);
    sh.addColorStop(0, 'rgba(6,5,4,0.88)'); sh.addColorStop(0.6, 'rgba(6,5,4,0.4)'); sh.addColorStop(1, 'rgba(6,5,4,0)');
    g.fillStyle = sh; g.fillRect(ax, ay, aw, em * 4.4);
    const gx = ax + em * 0.5 + em * 0.85, gy = ay + em * 0.5 + em * 0.85, gr = em * 0.85;
    const gg = g.createRadialGradient(gx - gr * 0.3, gy - gr * 0.4, gr * 0.1, gx, gy, gr);
    gg.addColorStop(0, pal.hi); gg.addColorStop(0.55, RARITIES[rarity].color); gg.addColorStop(1, pal.lo);
    g.beginPath(); g.arc(gx, gy, gr, 0, Math.PI * 2); g.fillStyle = gg; g.fill();
    g.lineWidth = em * 0.12; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.font = `${em * 0.95}px ${FONT}`;
    g.fillText(def.glyph || '◆', gx, gy + em * 0.04);
    g.textAlign = 'left';
    let nf = em * 1.05;
    const nameMax = aw - (gx + gr - ax) - em * 1.0;
    g.font = `800 ${nf}px ${FONT}`;
    while (g.measureText(def.name).width > nameMax && nf > em * 0.7) { nf -= em * 0.05; g.font = `800 ${nf}px ${FONT}`; }
    g.shadowColor = 'rgba(0,0,0,0.95)'; g.shadowBlur = em * 0.5;
    g.fillStyle = '#fff7ec'; g.fillText(def.name, gx + gr + em * 0.45, gy + em * 0.04);
    g.shadowBlur = 0; g.shadowColor = 'transparent';

    // plate (measure first, bottom-up)
    const text = cardText(card.id, level);
    const tagF = `italic ${em * 0.68}px ${FONT}`;
    const long = text.length > 78;
    const ts = em * (long ? 0.78 : 0.84);
    const txtF = `${ts}px ${FONT}`, txtB = `800 ${ts}px ${FONT}`;
    const toks = tokenize(text).map((t) => ({ t, b: isNumberToken(t) }));
    const innerW = aw - em * 1.4;
    const lines = layoutTokens(g, toks, innerW, txtF, txtB);
    const lh = ts * 1.3;
    const footH = em * 0.6 * 1.6;
    const tagH = long ? 0 : em * 0.68 * 1.3;
    const contentH = tagH + (long ? em * 0.2 : em * 0.85) + lines.length * lh + em * 0.5 + footH;
    const plateTop = ay + ah - em * 0.5 - contentH - em * 1.9;
    sh = g.createLinearGradient(0, plateTop, 0, ay + ah);
    const fadeT = Math.min(0.9, (em * 1.75) / (ay + ah - plateTop));
    sh.addColorStop(0, 'rgba(9,7,6,0)'); sh.addColorStop(fadeT, 'rgba(9,7,6,0.84)'); sh.addColorStop(1, 'rgba(9,7,6,0.95)');
    g.fillStyle = sh; g.fillRect(ax, plateTop, aw, ay + ah - plateTop);
    const cx = W / 2;
    let y = plateTop + em * 1.9;
    g.textBaseline = 'top'; g.textAlign = 'left';
    if (!long) {
      g.font = tagF; g.fillStyle = 'rgba(239,230,218,0.62)';
      g.textAlign = 'center'; g.fillText(def.tagline || '', cx, y); g.textAlign = 'left';
      y += tagH;
    }
    // rule
    const rg = g.createLinearGradient(ax + aw * 0.08, 0, ax + aw * 0.92, 0);
    rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(0.5, pal.hi); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(ax + aw * 0.08, y + (long ? 0 : em * 0.38), aw * 0.84, Math.max(1, em * 0.07));
    y += long ? em * 0.2 : em * 0.85;
    y = drawLines(g, lines, cx, y, lh, txtF, txtB, textCol, pal.hi);
    y += em * 0.5;
    // footer: rarity · pips · LV
    g.font = `700 ${em * 0.6}px ${FONT}`; g.fillStyle = pal.hi; g.textBaseline = 'middle';
    const fy = y + footH * 0.35;
    g.textAlign = 'left'; g.fillText(RARITIES[rarity].name.toUpperCase(), ax + em * 0.7, fy);
    g.textAlign = 'right'; g.fillText(`LV ${level}`, ax + aw - em * 0.7, fy);
    const ps = em * 0.34, gap = em * 0.95;
    for (let i = 0; i < MAX_CARD_LEVEL; i++) {
      const px = cx + (i - 1) * gap;
      g.save(); g.translate(px, fy); g.rotate(Math.PI / 4);
      g.fillStyle = i < level ? pal.hi : 'rgba(0,0,0,0.55)';
      if (i < level) { g.shadowColor = RARITIES[rarity].color; g.shadowBlur = em * 0.5; }
      g.fillRect(-ps, -ps, ps * 2, ps * 2);
      g.shadowBlur = 0;
      g.lineWidth = em * 0.12; g.strokeStyle = pal.hi; g.strokeRect(-ps, -ps, ps * 2, ps * 2);
      g.restore();
    }
  }
  g.restore(); // art clip
  // inner bevel
  rr(g, ax, ay, aw, ah, em * 0.4);
  g.lineWidth = Math.max(1, em * 0.1); g.strokeStyle = 'rgba(0,0,0,0.85)'; g.stroke();
  rr(g, ax + em * 0.1, ay + em * 0.1, aw - em * 0.2, ah - em * 0.2, em * 0.34);
  g.lineWidth = Math.max(1, em * 0.08); g.strokeStyle = `${pal.hi}66`; g.stroke();
  g.restore(); // card clip
  rr(g, 0.5, 0.5, W - 1, H - 1, em * 0.72);
  g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.stroke();
  g.restore();
}

export function drawCardCanvas(card, { width = 256, height = 384, faceDown = false, onUpdate = null } = {}) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const g = c.getContext('2d');
  const id = faceDown ? '_back' : card.id;
  const paint = (img) => paintCanvasCard(g, card, width, height, faceDown, img);
  const known = loadedImg.get(id);
  paint(known || null);
  c.ready = Promise.resolve(c);
  if (known === undefined && assets?.cardArt) {
    c.ready = assets.cardArt(id).then((img) => {
      loadedImg.set(id, img || null);
      if (img) { paint(img); try { onUpdate?.(c); } catch (err) { console.error('[cardArt] onUpdate threw', err); } }
      return c;
    }).catch(() => c);
  }
  return c;
}

// --------------------------------------------------------------------------- 3D helpers
export function createCardTexture(card, { width = 512, height = 716, faceDown = false } = {}) {
  let tex = null;
  const canvas = drawCardCanvas(card, { width, height, faceDown, onUpdate: () => { if (tex) tex.needsUpdate = true; } });
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createHoloCardMesh(card, { width = 1, faceDownBack = true } = {}) {
  const geo = new THREE.PlaneGeometry(width, width * 1.4);
  const front = createCardTexture(card);
  const back = faceDownBack ? createCardTexture(card, { faceDown: true }) : null;
  const mat = createHoloCardMaterial(front, CARDS[card.id].rarity, { backTexture: back });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.setCard = (next) => {
    const t = createCardTexture(next);
    mat.uniforms.map.value.dispose();
    mat.uniforms.map.value = t;
    mat.uniforms.uIntensity.value = HOLO_INTENSITY[CARDS[next.id].rarity] ?? 0.5;
    mat.uniforms.uTint.value.set(RARITIES[CARDS[next.id].rarity].color);
  };
  mesh.userData.dispose = () => { geo.dispose(); mat.uniforms.map.value.dispose(); back?.dispose(); mat.dispose(); };
  return mesh;
}
