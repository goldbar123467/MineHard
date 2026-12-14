// BEDROCK VAULT — gear art for the UI: canvas icons for pickaxes / weapons / gems and the rarity-framed item tile
// shared by the Gear panel, the chest reveal and the Sell Counter. OWNER: gear agent.
//
//   gearIconURL(kind, id)        → data URL (128×128 canvas, cached). id null + kind 'weapon' = unarmed (pickaxe)
//   gemIconURL(gemId, polished)  → data URL (64×64, cached)
//   injectGearStyle()            the shared CSS (.bvg-*), idempotent
//   gearTile({ kind, id, uid, equipped, isNew, compact, fx, badges, compare, actions }) → HTMLElement
//        .bvg-tile.r-<rarity>; data-uid / data-kind / data-id. `actions` = elements appended in the button row.
//        compare = score of the equipped item → an "Upgrade" chip when this one is better.
//        fx = false (low tier) → no legendary shimmer / pulsing badges (no always-running animations).
//   gemChip(gemId, n, { polished }) → HTMLElement (colored gem icon, name, ×n, raw/polished)

import { PICKAXES, WEAPONS, UNARMED, GEMS, RARITIES, gearSellValue } from '../core/data.js';
import { RARITY_STYLE } from '../cards/cardArt.js';
import { el, injectStyle } from '../ui/dom.js';
import {
  PICK_LOOK, WEAPON_LOOK, UNARMED_LOOK, weaponType, rarityOf, pickaxeLines, pickaxePower, weaponStats, gearScore, n2fmt,
} from './gearLook.js';

// ------------------------------------------------------------------------------------------------ icons
const iconCache = new Map();

function shade(hex, k) {
  const c = parseInt(hex.slice(1), 16);
  let r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

/** Metal gradient across a shape: lo → mid → hi → mid → lo along (x0,y0)→(x1,y1). */
function metal(g, x0, y0, x1, y1, [hi, mid, lo]) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, lo); gr.addColorStop(0.35, mid); gr.addColorStop(0.55, hi); gr.addColorStop(0.75, mid); gr.addColorStop(1, lo);
  return gr;
}

/** Wooden / leather handle from v0 to v1 (local units: u across, v along; drawn in a rotated frame). */
function drawHandle(g, S, v0, v1, w, color, wrap, wrapFrom, wrapTo, band) {
  g.save();
  const gr = g.createLinearGradient(-w * S, 0, w * S, 0);
  gr.addColorStop(0, shade(color, -0.45)); gr.addColorStop(0.45, shade(color, 0.12)); gr.addColorStop(1, shade(color, -0.35));
  g.fillStyle = gr;
  g.strokeStyle = 'rgba(10,6,4,0.9)'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(-w * S, -v1 * S, 2 * w * S, (v1 - v0) * S, w * S * 0.8); g.fill(); g.stroke();
  if (wrap) {
    g.fillStyle = wrap;
    for (let v = wrapFrom; v < wrapTo; v += 0.045) {
      g.beginPath();
      g.moveTo(-w * 1.15 * S, -(v) * S); g.lineTo(w * 1.15 * S, -(v + 0.022) * S);
      g.lineTo(w * 1.15 * S, -(v + 0.05) * S); g.lineTo(-w * 1.15 * S, -(v + 0.028) * S); g.closePath(); g.fill();
    }
  }
  if (band) {
    g.fillStyle = band;
    for (const v of [wrapFrom, wrapTo]) { g.beginPath(); g.roundRect(-w * 1.3 * S, -(v + 0.016) * S, 2.6 * w * S, 0.032 * S, 2); g.fill(); g.stroke(); }
  }
  g.restore();
}

function glowOn(g, color, blur) { if (color) { g.shadowColor = color; g.shadowBlur = blur; } }
function glowOff(g) { g.shadowColor = 'transparent'; g.shadowBlur = 0; }

function paintPickaxe(g, S, look, id) {
  const variant = id.replace(/_pick$/, '');
  drawHandle(g, S, -0.5, 0.4, 0.045, look.handle, look.wrap, -0.44, -0.16, look.band);
  // head: a curved bar across the top. u+ = pick point (top-left on screen), u- = chisel.
  const hv = 0.36;
  const len = variant === 'sunforged' ? 0.4 : variant === 'ember' ? 0.38 : variant === 'cobalt' ? 0.38 : 0.35;
  g.save();
  glowOn(g, look.glow, variant === 'sunforged' ? 16 : 12);
  g.fillStyle = metal(g, 0, -(hv + 0.1) * S, 0, -(hv - 0.08) * S, look.head);
  g.strokeStyle = 'rgba(8,6,6,0.95)'; g.lineWidth = 2.2;
  g.beginPath();
  // pick arm (u+), droops toward the point
  g.moveTo(0, -(hv + 0.07) * S);
  g.quadraticCurveTo(len * 0.55 * S, -(hv + 0.06) * S, len * S, -(hv - 0.1) * S);
  g.quadraticCurveTo(len * 0.5 * S, -(hv - 0.02) * S, 0, -(hv - 0.05) * S);
  // chisel arm (u-), flares into a blade
  const cl = len * 0.82;
  g.quadraticCurveTo(-cl * 0.5 * S, -(hv - 0.04) * S, -cl * S, -(hv - 0.09) * S);
  g.lineTo(-cl * 1.04 * S, -(hv + 0.01) * S);
  g.quadraticCurveTo(-cl * 0.5 * S, -(hv + 0.05) * S, 0, -(hv + 0.07) * S);
  g.closePath(); g.fill(); glowOff(g); g.stroke();
  // highlight along the top edge
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(-cl * 0.8 * S, -(hv + 0.02) * S); g.quadraticCurveTo(0, -(hv + 0.075) * S, len * 0.8 * S, -(hv - 0.05) * S); g.stroke();
  // eye collar
  g.fillStyle = metal(g, -0.06 * S, 0, 0.06 * S, 0, [shade(look.head[1], 0.35), look.head[2], shade(look.head[2], -0.4)]);
  g.strokeStyle = 'rgba(8,6,6,0.95)'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(-0.06 * S, -(hv + 0.1) * S, 0.12 * S, 0.17 * S, 3); g.fill(); g.stroke();
  // ornaments per variant
  if (variant === 'cobalt') { g.fillStyle = '#9fe0ff'; glowOn(g, '#3f9bff', 8); g.beginPath(); g.arc(0, -(hv + 0.015) * S, 0.025 * S, 0, Math.PI * 2); g.fill(); glowOff(g); }
  if (variant === 'ember') {
    glowOn(g, '#ff5418', 10); g.strokeStyle = '#ffb060'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(len * 0.55 * S, -(hv - 0.02) * S); g.lineTo(len * 0.95 * S, -(hv - 0.09) * S); g.stroke();
    g.beginPath(); g.moveTo(-0.02 * S, -(hv + 0.06) * S); g.lineTo(0.015 * S, -(hv + 0.0) * S); g.lineTo(-0.01 * S, -(hv - 0.04) * S); g.stroke(); glowOff(g);
  }
  if (variant === 'sunforged') {
    glowOn(g, '#ffc53d', 12); g.fillStyle = '#fff3c4';
    g.beginPath(); g.arc(0, -(hv + 0.015) * S, 0.03 * S, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffe28a'; g.lineWidth = 1.4;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 0.038 * S, -(hv + 0.015) * S + Math.sin(a) * 0.038 * S); g.lineTo(Math.cos(a) * 0.055 * S, -(hv + 0.015) * S + Math.sin(a) * 0.055 * S); g.stroke(); }
    glowOff(g);
  }
  if (variant === 'iron' || variant === 'copper') {
    g.fillStyle = look.band;
    for (const [u, v] of [[-0.03, hv + 0.05], [0.03, hv + 0.05], [-0.03, hv - 0.02], [0.03, hv - 0.02]]) { g.beginPath(); g.arc(u * S, -v * S, 0.011 * S, 0, Math.PI * 2); g.fill(); }
  }
  g.restore();
}

function paintSword(g, S, look, id) {
  const big = id === 'sunforged_greatsword', slim = id === 'cobalt_blade', rusty = id === 'rusty_shortsword';
  const tip = big ? 0.56 : slim ? 0.54 : 0.48;
  const w = big ? 0.062 : slim ? 0.04 : 0.048;
  const base = big ? -0.06 : -0.1;
  // grip + pommel
  drawHandle(g, S, -0.46, base + 0.02, big ? 0.034 : 0.03, look.handle, null, 0, 0, null);
  g.save();
  g.strokeStyle = 'rgba(8,6,6,0.95)'; g.lineWidth = 2;
  g.fillStyle = metal(g, -0.05 * S, 0, 0.05 * S, 0, [shade(look.band, 0.4), look.band, shade(look.band, -0.45)]);
  g.beginPath(); g.arc(0, 0.47 * S, (big ? 0.05 : 0.04) * S, 0, Math.PI * 2); g.fill(); g.stroke();
  // blade
  glowOn(g, look.glow, big ? 16 : 10);
  g.fillStyle = metal(g, -w * S, 0, w * S, 0, look.blade);
  g.beginPath();
  g.moveTo(-w * S, -base * S);
  g.lineTo(-w * (rusty ? 0.95 : 0.9) * S, -(tip - 0.1) * S);
  g.lineTo(0, -tip * S);
  g.lineTo(w * 0.9 * S, -(tip - 0.1) * S);
  g.lineTo(w * S, -base * S);
  g.closePath(); g.fill(); glowOff(g); g.stroke();
  // fuller / core line
  g.strokeStyle = look.glow ? shade(look.glow, 0.45) : 'rgba(30,20,15,0.55)'; g.lineWidth = big ? 2.4 : 1.6;
  if (look.glow) glowOn(g, look.glow, 8);
  g.beginPath(); g.moveTo(0, -(base + 0.03) * S); g.lineTo(0, -(tip - 0.13) * S); g.stroke(); glowOff(g);
  if (rusty) { // rust spots + a nick in the edge
    g.fillStyle = 'rgba(110,50,20,0.55)';
    for (const [u, v, r] of [[-0.02, 0.12, 0.014], [0.018, 0.2, 0.01], [-0.012, 0.3, 0.012], [0.02, 0.36, 0.008]]) { g.beginPath(); g.arc(u * S, -v * S, r * S, 0, Math.PI * 2); g.fill(); }
  }
  // guard
  const gw = big ? 0.17 : slim ? 0.12 : 0.11;
  g.fillStyle = metal(g, 0, -(base + 0.03) * S, 0, -(base - 0.03) * S, [shade(look.band, 0.45), look.band, shade(look.band, -0.5)]);
  g.strokeStyle = 'rgba(8,6,6,0.95)'; g.lineWidth = 2;
  g.beginPath();
  if (slim || big) { // swept guard
    g.moveTo(-gw * S, -(base + 0.045) * S); g.quadraticCurveTo(0, -(base - 0.01) * S, gw * S, -(base + 0.045) * S);
    g.lineTo(gw * 0.9 * S, -(base + 0.0) * S); g.quadraticCurveTo(0, -(base - 0.05) * S, -gw * 0.9 * S, -(base + 0.0) * S); g.closePath();
  } else g.roundRect(-gw * S, -(base + 0.025) * S, 2 * gw * S, 0.05 * S, 3);
  g.fill(); g.stroke();
  if (big) { g.fillStyle = '#fff3c4'; glowOn(g, '#ffc53d', 10); g.beginPath(); g.arc(0, -(base + 0.01) * S, 0.022 * S, 0, Math.PI * 2); g.fill(); glowOff(g); }
  if (slim) { g.fillStyle = '#9fe0ff'; glowOn(g, '#3f9bff', 8); g.beginPath(); g.arc(0, -(base + 0.012) * S, 0.016 * S, 0, Math.PI * 2); g.fill(); glowOff(g); }
  g.restore();
}

function paintAxe(g, S, look, id) {
  const ember = id === 'ember_axe';
  drawHandle(g, S, -0.5, ember ? 0.46 : 0.4, 0.034, look.handle, ember ? '#3a120a' : null, -0.46, -0.24, look.band);
  g.save();
  const hv = ember ? 0.32 : 0.28;
  const reach = ember ? 0.3 : 0.22;
  const h = ember ? 0.2 : 0.14;
  glowOn(g, look.glow, 12);
  g.fillStyle = metal(g, 0, -(hv + h * 0.6) * S, reach * S, -(hv - h * 0.6) * S, look.blade);
  g.strokeStyle = 'rgba(8,6,6,0.95)'; g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(-0.04 * S, -(hv + 0.05) * S);
  g.lineTo(reach * 0.45 * S, -(hv + 0.04) * S);
  g.quadraticCurveTo(reach * 0.8 * S, -(hv + h * 0.6) * S, reach * 1.02 * S, -(hv + h * 0.75) * S); // upper horn
  g.quadraticCurveTo(reach * 1.18 * S, -hv * S, reach * 1.02 * S, -(hv - h * 0.75) * S);       // curved edge
  g.quadraticCurveTo(reach * 0.8 * S, -(hv - h * 0.6) * S, reach * 0.45 * S, -(hv - 0.04) * S); // lower horn
  g.lineTo(-0.04 * S, -(hv - 0.05) * S);
  if (ember) { g.lineTo(-0.1 * S, -(hv - 0.02) * S); g.lineTo(-0.12 * S, -(hv + 0.02) * S); } // back spike
  else { g.lineTo(-0.07 * S, -(hv - 0.03) * S); g.lineTo(-0.07 * S, -(hv + 0.03) * S); }       // poll
  g.closePath(); g.fill(); glowOff(g); g.stroke();
  // bright cutting edge
  glowOn(g, look.glow, 10);
  g.strokeStyle = look.glow ? '#ffd08a' : 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(reach * 1.02 * S, -(hv + h * 0.72) * S); g.quadraticCurveTo(reach * 1.16 * S, -hv * S, reach * 1.02 * S, -(hv - h * 0.72) * S); g.stroke();
  glowOff(g);
  g.restore();
}

function paintHammer(g, S, look) {
  drawHandle(g, S, -0.5, 0.36, 0.036, look.handle, '#3a2a52', -0.46, -0.2, look.band);
  g.save();
  const hv = 0.38, hw = 0.17, hh = 0.11;
  glowOn(g, look.glow, 14);
  g.fillStyle = metal(g, 0, -(hv + hh) * S, 0, -(hv - hh) * S, look.blade);
  g.strokeStyle = 'rgba(8,6,6,0.95)'; g.lineWidth = 2.2;
  g.beginPath(); g.roundRect(-hw * S, -(hv + hh) * S, 2 * hw * S, 2 * hh * S, 4); g.fill(); glowOff(g); g.stroke();
  // faces + bands
  g.fillStyle = shade(look.blade[2], 0.15);
  for (const s of [-1, 1]) { g.beginPath(); g.roundRect((s > 0 ? hw - 0.03 : -hw - 0.01) * S, -(hv + hh + 0.015) * S, 0.04 * S, (2 * hh + 0.03) * S, 3); g.fill(); g.stroke(); }
  g.fillStyle = look.band;
  for (const s of [-1, 1]) { g.fillRect((s * 0.07 - 0.012) * S, -(hv + hh) * S, 0.024 * S, 2 * hh * S); }
  // void core
  glowOn(g, look.glow, 14);
  const cg = g.createRadialGradient(0, -hv * S, 0, 0, -hv * S, 0.06 * S);
  cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.35, '#d0a8ff'); cg.addColorStop(1, 'rgba(120,60,220,0)');
  g.fillStyle = cg; g.beginPath(); g.arc(0, -hv * S, 0.06 * S, 0, Math.PI * 2); g.fill(); glowOff(g);
  g.restore();
}

/** 128×128 icon for a pickaxe / weapon (data URL, cached). kind 'weapon' + id null = unarmed (iron pickaxe). */
export function gearIconURL(kind, id, size = 128) {
  const key = `${kind}:${id}:${size}`;
  if (iconCache.has(key)) return iconCache.get(key);
  let url = '';
  try {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const S = size * 1.1; // item length ≈ 1.0 local unit along the diagonal
    g.translate(size / 2, size / 2);
    g.rotate(Math.PI / 4); // local −y points to the top-right
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (kind === 'pickaxe' || !id) paintPickaxe(g, S, kind === 'pickaxe' ? (PICK_LOOK[id] || PICK_LOOK.iron_pick) : UNARMED_LOOK, kind === 'pickaxe' ? id || 'iron_pick' : 'iron_pick');
    else {
      const look = WEAPON_LOOK[id] || WEAPON_LOOK.rusty_shortsword;
      const t = weaponType(id);
      if (t === 'axe') paintAxe(g, S, look, id);
      else if (t === 'hammer') paintHammer(g, S, look, id);
      else paintSword(g, S, look, id);
    }
    url = c.toDataURL('image/png');
  } catch (err) { console.warn('[gear] icon failed', err); }
  iconCache.set(key, url);
  return url;
}

/** Small gem icon: raw = rough crystal cluster, polished = brilliant cut (data URL, cached). */
export function gemIconURL(gemId, polished = false, size = 64) {
  const key = `gem:${gemId}:${polished}:${size}`;
  if (iconCache.has(key)) return iconCache.get(key);
  let url = '';
  try {
    const col = GEMS[gemId]?.color || '#cccccc';
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const s = size / 64;
    g.scale(s, s);
    g.lineJoin = 'round';
    const face = (pts, k) => { g.fillStyle = shade(col, k); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.stroke(); };
    g.strokeStyle = 'rgba(10,8,12,0.85)'; g.lineWidth = 1.6;
    g.shadowColor = col; g.shadowBlur = 10;
    if (polished) {
      // brilliant: crown (table + star facets) over a pavilion point
      face([[10, 26], [20, 14], [44, 14], [54, 26], [32, 56]], -0.3);
      g.shadowBlur = 0;
      face([[10, 26], [54, 26], [32, 56]], -0.15);
      face([[20, 26], [32, 56], [10, 26]], -0.45);
      face([[44, 26], [54, 26], [32, 56]], 0.05);
      face([[20, 14], [44, 14], [50, 22], [14, 22]], 0.35);
      face([[24, 14], [40, 14], [44, 20], [20, 20]], 0.6);
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(26, 17, 2.2, 0, Math.PI * 2); g.fill();
    } else {
      // raw: three rough hexagonal crystals on a stony base
      g.shadowBlur = 6;
      face([[8, 52], [56, 52], [50, 58], [14, 58]], -0.75);
      g.shadowBlur = 8;
      face([[14, 52], [12, 30], [18, 22], [24, 30], [24, 52]], -0.25);
      face([[38, 52], [40, 26], [47, 18], [52, 28], [50, 52]], -0.1);
      face([[22, 53], [22, 18], [31, 6], [40, 18], [40, 53]], 0.05);
      g.shadowBlur = 0;
      face([[31, 6], [40, 18], [40, 53], [31, 53]], 0.35);
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(26, 16); g.lineTo(26, 44); g.stroke();
    }
    url = c.toDataURL('image/png');
  } catch (err) { console.warn('[gear] gem icon failed', err); }
  iconCache.set(key, url);
  return url;
}

// ------------------------------------------------------------------------------------------------ CSS
const frameCSS = (stops) => `linear-gradient(145deg, ${stops.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(', ')})`;

const CSS = `
.bvg-tile { position: relative; display: flex; flex-direction: column; gap: 6px; padding: 10px 12px 12px; border-radius: 10px; min-width: 0;
  border: 2px solid transparent; background: linear-gradient(180deg, #1b1612, #0f0c0a) padding-box, var(--frame) border-box;
  box-shadow: 0 6px 18px rgba(0,0,0,0.45); color: var(--bv-text); text-align: left; overflow: hidden; isolation: isolate; }
.bvg-tile.r-epic { box-shadow: 0 6px 18px rgba(0,0,0,0.45), 0 0 14px color-mix(in srgb, var(--rc) 35%, transparent); }
.bvg-tile.r-legendary { box-shadow: 0 6px 18px rgba(0,0,0,0.45), 0 0 18px color-mix(in srgb, var(--rc) 45%, transparent); }
.bvg-tile.equipped { background: linear-gradient(180deg, #1d2219, #0f120c) padding-box, var(--frame) border-box; }
.bvg-tile .top { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 20px; }
.bvg-rar { font-size: 10.5px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: var(--rc-hi); }
.bvg-badges { display: flex; gap: 4px; }
.bvg-badge { font-size: 10px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; padding: 2px 7px; border-radius: 9px; white-space: nowrap; }
.bvg-badge.equipped { background: linear-gradient(180deg, #7dffae, #2fbf6a); color: #04210f; }
.bvg-badge.new { background: linear-gradient(180deg, #fff0b0, #ffb347); color: #2a1503; }
.bvg-badge.up { background: rgba(110,227,154,0.14); color: var(--bv-good); border: 1px solid rgba(110,227,154,0.5); }
.bvg-badge.starter { background: rgba(255,255,255,0.08); color: var(--bv-muted); }
.bvg-icon { align-self: center; width: 96px; height: 96px; border-radius: 50%; display: block;
  background: radial-gradient(circle, color-mix(in srgb, var(--rc) 30%, transparent) 0%, color-mix(in srgb, var(--rc) 8%, transparent) 55%, transparent 70%); }
.bvg-icon img { width: 100%; height: 100%; display: block; filter: drop-shadow(0 3px 4px rgba(0,0,0,0.7)); }
.bvg-name { font-size: 16px; font-weight: 800; line-height: 1.15; color: #fff7ec; }
.bvg-blurb { font-size: 11.5px; font-style: italic; color: rgba(239,230,218,0.58); line-height: 1.3; min-height: 1.3em; }
.bvg-rule { height: 1px; background: linear-gradient(90deg, var(--rc-hi), transparent); opacity: 0.55; margin: 2px 0; }
.bvg-head { display: flex; align-items: baseline; gap: 6px; }
.bvg-head b { font-size: 20px; font-weight: 800; color: var(--rc-hi); font-variant-numeric: tabular-nums; }
.bvg-head span { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-muted); }
.bvg-icon { position: relative; }
.bvg-upchip { position: absolute; left: 62px; bottom: 6px; background: rgba(12,32,20,0.92) !important; }
.bvg-lines { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; font-size: 13px; line-height: 1.25; min-height: 3.2em; }
.bvg-lines li { display: flex; gap: 7px; align-items: baseline; }
.bvg-lines li i { font-style: normal; width: 14px; text-align: center; color: var(--rc-hi); flex: none; }
.bvg-lines li.none { color: var(--bv-muted); }
.bvg-stats { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; font-size: 12.5px; font-variant-numeric: tabular-nums; min-height: 3.2em; }
.bvg-stats dt { color: var(--bv-muted); } .bvg-stats dd { margin: 0; text-align: right; font-weight: 700; }
.bvg-acts { display: flex; gap: 6px; margin-top: auto; padding-top: 4px; flex-wrap: wrap; }
.bvg-acts .bv-btn { flex: 1; padding: 7px 5px; font-size: 13px; white-space: nowrap; }
.bvg-confirm { display: flex; flex-direction: column; gap: 6px; padding: 7px; background: rgba(255,107,90,0.08); border: 1px solid rgba(255,107,90,0.45);
  font-size: 12px; line-height: 1.35; text-align: center; width: 100%; box-sizing: border-box; }
.bvg-confirm .row { display: flex; gap: 6px; }
.bvg-confirm .bv-btn { flex: 1; padding: 6px 4px; font-size: 13px; }
/* legendary shimmer + pulsing NEW (only when .bvg-fx is on a parent: never on the low tier) */
.bvg-fx .bvg-tile.r-legendary::after { content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 2; border-radius: inherit;
  background: linear-gradient(110deg, transparent 38%, rgba(255,236,170,0.16) 47%, rgba(255,255,255,0.22) 50%, rgba(255,236,170,0.16) 53%, transparent 62%);
  background-size: 260% 100%; background-position: 130% 0; animation: bvg-shimmer 3.6s ease-in-out infinite; }
@keyframes bvg-shimmer { 0% { background-position: 130% 0; } 55%, 100% { background-position: -30% 0; } }
.bvg-fx .bvg-badge.new { animation: bvg-new 1.4s ease-in-out infinite; }
@keyframes bvg-new { 50% { box-shadow: 0 0 10px rgba(255,200,90,0.8); transform: scale(1.06); } }
/* compact (chest reveal row) */
.bvg-tile.compact { flex-direction: row; align-items: center; gap: 9px; padding: 6px 10px 6px 7px; width: 310px; box-sizing: border-box; }
.bvg-tile.compact .bvg-icon { width: 60px; height: 60px; flex: none; }
.bvg-tile.compact .body { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.bvg-tile.compact .top { min-height: 18px; }
.bvg-tile.compact .bvg-rar { white-space: nowrap; }
.bvg-tile.compact .bvg-name { font-size: 15px; }
.bvg-tile.compact .bvg-sum { font-size: 11px; color: var(--bv-text); opacity: 0.85; line-height: 1.25; }
.bvg-tile.compact .bvg-acts { margin-top: 2px; padding-top: 0; flex-wrap: nowrap; align-items: center; }
.bvg-tile.compact .bvg-acts .bv-btn { flex: none; padding: 3px 12px; font-size: 12.5px; }
.bvg-callout { font-size: 10.5px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #2a1503; padding: 2px 7px; border-radius: 3px;
  background: linear-gradient(180deg, #fff0b0, #ffb347); box-shadow: 0 0 10px rgba(255,190,80,0.45); white-space: nowrap; }
/* gem chips */
.bvg-gem { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px 5px 6px; border-radius: 18px; background: rgba(255,255,255,0.05);
  border: 1px solid color-mix(in srgb, var(--gc) 55%, transparent); box-shadow: inset 0 0 12px color-mix(in srgb, var(--gc) 14%, transparent); font-size: 13px; white-space: nowrap; }
.bvg-gem img { width: 26px; height: 26px; display: block; }
.bvg-gem b { font-weight: 800; color: #fff7ec; }
.bvg-gem .n { font-weight: 800; color: var(--gc); font-variant-numeric: tabular-nums; }
.bvg-gem .k { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-muted); }
`;

export function injectGearStyle() { injectStyle('gear-art', CSS); }

// ------------------------------------------------------------------------------------------------ tile
export function rarityVars(rarity) {
  const st = RARITY_STYLE?.[rarity] || RARITY_STYLE?.common || { hi: '#dde5ec', lo: '#4a525a', frame: [[0, '#4b535b'], [1, '#b3bdc6']] };
  return { '--rc': RARITIES[rarity]?.color || '#a9b4bf', '--rc-hi': st.hi, '--rc-lo': st.lo, '--frame': frameCSS(st.frame) };
}

export function gearName(kind, id) {
  if (kind === 'pickaxe') return PICKAXES[id || 'iron_pick']?.name || 'Pickaxe';
  return id ? (WEAPONS[id]?.name || id) : 'Unarmed (pickaxe)';
}

function statBlock(kind, id) {
  if (kind === 'pickaxe') {
    const lines = pickaxeLines(id || 'iron_pick');
    return [
      el('div.bvg-head', el('b', `×${n2fmt(pickaxePower(id))}`), el('span', 'mining power')),
      el('ul.bvg-lines', lines.length
        ? lines.map((l) => el('li', el('i', l.icon), l.text))
        : [el('li.none', el('i', '·'), 'No bonuses — base swing damage'), el('li.none', el('i', '·'), 'Find better pickaxes in chests')]),
    ];
  }
  const s = weaponStats(id ? WEAPONS[id] : UNARMED);
  const rows = [['Damage', String(s.damage)], ['Attacks/sec', n2fmt(s.perSec)], ['Reach', `${n2fmt(s.reach)} m`], ['Arc', `${s.arc}°`]];
  if (s.knockback) rows.push(['Knockback', String(s.knockback)]);
  return [
    el('div.bvg-head', el('b', String(Math.round(s.dps))), el('span', 'damage / sec')),
    el('dl.bvg-stats', ...rows.flatMap(([a, b]) => [el('dt', a), el('dd', b)])),
  ];
}

export function gearTile({ kind, id = null, uid = null, equipped = false, isNew = false, compact = false, badges = [], compare = null, actions = [], callout = null }) {
  injectGearStyle();
  const rarity = rarityOf(kind, id);
  const starter = id == null || (kind === 'pickaxe' && PICKAXES[id]?.starter);
  const def = kind === 'pickaxe' ? PICKAXES[id || 'iron_pick'] : (id ? WEAPONS[id] : null);
  const better = compare != null && gearScore(kind, id) > compare + 1e-9;
  const bs = [];
  if (equipped) bs.push(el('span.bvg-badge.equipped', 'Equipped'));
  if (isNew) bs.push(el('span.bvg-badge.new', 'New'));
  if (better && !equipped && compact) bs.push(el('span.bvg-badge.up', '▲ Upgrade'));
  if (starter && !compact) bs.push(el('span.bvg-badge.starter', kind === 'pickaxe' ? 'Starter' : 'Default'));
  for (const b of badges) bs.push(el(`span.bvg-badge.${b.kind || 'starter'}`, b.text));
  const icon = el('div.bvg-icon', el('img', { src: gearIconURL(kind, id), alt: '', draggable: false }));
  const rarName = starter && kind === 'weapon' ? 'No weapon' : RARITIES[rarity]?.name || rarity;
  const cls = `div.bvg-tile.r-${rarity}${equipped ? '.equipped' : ''}${compact ? '.compact' : ''}`;
  const data = { kind, id: id || (kind === 'pickaxe' ? 'iron_pick' : 'unarmed') };
  if (uid != null) data.uid = String(uid);
  if (compact) {
    const sum = kind === 'pickaxe'
      ? (pickaxeLines(id).map((l) => l.text).join(' · ') || 'No bonuses')
      : (() => { const s = weaponStats(def); return `${s.damage} dmg · ${n2fmt(s.perSec)}/s · ${n2fmt(s.reach)} m · ${s.arc}°${s.knockback ? ` · knockback ${s.knockback}` : ''}`; })();
    return el(cls, { style: rarityVars(rarity), dataset: data },
      icon,
      el('div.body',
        el('div.top', el('span.bvg-rar', RARITIES[rarity]?.name || rarity), callout ? el('span.bvg-callout', callout) : el('div.bvg-badges', ...bs)),
        el('div.bvg-name', gearName(kind, id)),
        el('div.bvg-sum', sum),
        actions.length ? el('div.bvg-acts', ...actions) : null));
  }
  if (better && !equipped) icon.appendChild(el('span.bvg-badge.up.bvg-upchip', { title: 'Better than what you have equipped' }, '▲ Upgrade'));
  return el(cls, { style: rarityVars(rarity), dataset: data },
    el('div.top', el('span.bvg-rar', rarName), el('div.bvg-badges', ...bs)),
    icon,
    el('div.bvg-name', gearName(kind, id)),
    el('div.bvg-blurb', def?.blurb || (kind === 'weapon' ? 'Swing your pickaxe at the monsters.' : '')),
    el('div.bvg-rule'),
    ...statBlock(kind, id),
    actions.length ? el('div.bvg-acts', ...actions) : null);
}

/** Inline "are you sure" block for selling an equipped / legendary item (hooks confirm-yes / confirm-no). */
export function sellConfirm({ kind, id, equipped, onYes, onNo }) {
  const value = gearSellValue(kind, id);
  const name = gearName(kind, id);
  const rarity = rarityOf(kind, id);
  const why = equipped ? `${name} is equipped — selling it switches you to ${kind === 'pickaxe' ? 'the Iron Pickaxe' : 'no weapon'}.`
    : rarity === 'legendary' ? `${name} is legendary — they are very rare.` : `Sell ${name}?`;
  return el('div.bvg-confirm',
    el('div', why, el('br'), el('b', 'Sell anyway?')),
    el('div.row',
      el('button.bv-btn.bad', { 'data-test': 'confirm-yes', onclick: (e) => onYes(e.currentTarget) }, `Sell +${value}g`),
      el('button.bv-btn', { 'data-test': 'confirm-no', onclick: () => onNo() }, 'Keep')));
}

export function gemChip(gemId, n = 1, { polished = false } = {}) {
  injectGearStyle();
  const def = GEMS[gemId];
  return el('span.bvg-gem', { style: { '--gc': def?.color || '#ccc' }, dataset: { gem: gemId } },
    el('img', { src: gemIconURL(gemId, polished), alt: '', draggable: false }),
    el('b', def?.name || gemId), el('span.n', `×${n}`), el('span.k', polished ? 'polished' : 'raw'));
}
