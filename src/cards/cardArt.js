// BEDROCK VAULT — card visuals (DOM + canvas). OWNER: agent 3 (cards & forge).
// Used by: chest reveal (agent 2), inventory/forge (agent 3), shop (agent 4).
//
//   cardElement(card, { size: 'sm'|'md'|'lg', showNext: bool, badge: string }) → HTMLElement (.bv-card)
//   drawCardCanvas(card, { width = 256, height = 384, faceDown = false }) → HTMLCanvasElement (for 3D textures)
// `card` is { id, level } (uid optional).

import { CARDS, RARITIES, cardText, MAX_CARD_LEVEL } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';

const CSS = `
.bv-card { --rc: #aaa; position: relative; width: 170px; min-height: 236px; padding: 10px; box-sizing: border-box; display: flex; flex-direction: column;
  background: linear-gradient(160deg, #2a2622, #15120f); border: 2px solid var(--rc); border-radius: 10px; color: var(--bv-text);
  box-shadow: 0 0 0 1px rgba(0,0,0,0.6), 0 6px 18px rgba(0,0,0,0.5); }
.bv-card .rar { font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--rc); }
.bv-card .nm { font-size: 17px; font-weight: 700; margin-top: 2px; }
.bv-card .gl { font-size: 48px; text-align: center; margin: 8px 0; color: var(--rc); text-shadow: 0 0 18px var(--rc); }
.bv-card .lv { font-size: 12px; color: var(--bv-muted); }
.bv-card .lv i { color: var(--rc); font-style: normal; }
.bv-card .tx { font-size: 13px; line-height: 1.35; margin-top: 6px; flex: 1; }
.bv-card .badge { position: absolute; top: -8px; right: -8px; background: var(--bv-amber); color: #1a1006; font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 10px; }
.bv-card.sm { width: 130px; min-height: 180px; padding: 8px; } .bv-card.sm .gl { font-size: 32px; margin: 4px 0; } .bv-card.sm .tx { font-size: 11px; }
.bv-card.lg { width: 210px; min-height: 290px; } .bv-card.lg .gl { font-size: 64px; }
`;

export function cardElement(card, opts = {}) {
  injectStyle('card-art', CSS);
  const def = CARDS[card.id];
  const r = RARITIES[def.rarity];
  const pips = '◆'.repeat(card.level) + '◇'.repeat(MAX_CARD_LEVEL - card.level);
  return el(`div.bv-card.${opts.size || 'md'}`, { style: { '--rc': r.color }, dataset: { id: card.id, uid: card.uid ?? '' } },
    el('div.rar', r.name),
    el('div.nm', def.name),
    el('div.gl', def.glyph),
    el('div.lv', 'Level ', el('i', pips)),
    el('div.tx', cardText(card.id, card.level)),
    opts.badge ? el('div.badge', opts.badge) : null,
  );
}

export function drawCardCanvas(card, { width = 256, height = 384, faceDown = false } = {}) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const g = c.getContext('2d');
  const def = CARDS[card.id];
  const r = RARITIES[def.rarity];
  g.fillStyle = '#1b1713'; g.fillRect(0, 0, width, height);
  g.strokeStyle = faceDown ? '#a8631d' : r.color; g.lineWidth = 10; g.strokeRect(5, 5, width - 10, height - 10);
  g.textAlign = 'center';
  if (faceDown) {
    g.fillStyle = '#a8631d'; g.font = `bold ${width * 0.35}px serif`; g.fillText('◈', width / 2, height * 0.6);
    return c;
  }
  g.fillStyle = r.color; g.font = `bold ${width * 0.07}px sans-serif`; g.fillText(r.name.toUpperCase(), width / 2, height * 0.1);
  g.fillStyle = '#fff'; g.font = `bold ${width * 0.1}px sans-serif`; g.fillText(def.name, width / 2, height * 0.2);
  g.fillStyle = r.color; g.font = `${width * 0.3}px serif`; g.fillText(def.glyph, width / 2, height * 0.5);
  g.fillStyle = '#ddd'; g.font = `${width * 0.07}px sans-serif`;
  g.fillText('◆'.repeat(card.level) + '◇'.repeat(MAX_CARD_LEVEL - card.level), width / 2, height * 0.62);
  wrap(g, cardText(card.id, card.level), width / 2, height * 0.72, width * 0.85, width * 0.075);
  return c;
}

function wrap(g, text, x, y, maxW, lh) {
  g.font = `${lh * 0.85}px sans-serif`;
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t;
  }
  if (line) g.fillText(line, x, y);
}
