// BEDROCK VAULT — crew art: drawn placeholder portraits + banners, crew cards (holo collectible look). OWNER: gacha agent.
//
//   configureCrewArt(assets)          ctx.assets (optional image-gen pictures: portraits/<id>, banners/<id>)
//   portraitURL(id, { silhouette })   → URL: the player's picture if assets/portraits/<id>.* exists, else a drawn
//                                       placeholder (role headgear + face + initials on a rarity glow), cached
//   bannerURL(banner, featured)       → URL (assets/banners/standard | featured_<legendary> or a drawn placeholder)
//   crewCard(idOrMember, opts)        → .bv-card element (same frame / holo foil as the game's cards)
//        opts: size 'xs'|'sm'|'md'|'lg'|'xl', stars, locked (silhouette "???"), badges [{text, kind}], holo, job
//   perkText(id, stars)               → '+30% damage from the machine on their pad'
//   starsText(n) · roleIcon(role) · RARITY_LABEL

import { CREW, CREW_ROLES, CREW_RARITY, CREW_MAX_STARS, RARITIES, CARDS, crewPerk } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';
import { cardElement, RARITY_STYLE, setVars } from '../cards/cardArt.js';
import { attachHolo, glitterURL, HOLO_TILT } from '../cards/holo.js';

let assets = null;
export function configureCrewArt(a) { assets = a || null; }

const FONT = '"Bahnschrift", "DIN Alternate", "Segoe UI", system-ui, sans-serif';
export const RARITY_LABEL = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };

export function roleIcon(role) { return CREW_ROLES[role]?.icon || '★'; }
export function starsText(n, max = CREW_MAX_STARS) { return '★'.repeat(Math.max(0, Math.min(max, n))) + '☆'.repeat(Math.max(0, max - n)); }

const PERK = {
  miner: (p) => `+${p}% damage from the machine on their pad`,
  hauler: (p) => `+${p}% speed and load for their haul cart`,
  cutter: (p) => `+${p}% polishing speed in their bay`,
  clerk: (p) => `+${p}% better prices at their counter`,
  guard: (p) => `+${p}% HP and damage for you in The Deep`,
};
export function perkPct(id, stars = 1) { return Math.round(crewPerk(id, stars) * 100); }
export function perkText(id, stars = 1) { const d = CREW[id]; return d ? PERK[d.role](perkPct(id, stars)) : ''; }
export function wageOf(id) { return CREW_RARITY[CREW[id]?.rarity]?.wage ?? 0; }
export function initials(id) {
  const n = (CREW[id]?.name || id).replace(/^(The|Captain|Duke|Old)\s+/i, '');
  const w = n.split(/[\s-]+/).filter((x) => /^[A-Z]/.test(x));
  return ((w[0]?.[0] || '') + (w[1]?.[0] || '')).toUpperCase() || n.slice(0, 2).toUpperCase();
}

// ------------------------------------------------------------------------------------------------ portrait look
// Hand-tuned per character so the placeholders already feel like a cast (they match docs/IMAGEGEN.md).
const LOOK = {
  dusty_bram:      { skin: '#f0c39c', hair: '#5a3a22', hairStyle: 'short', soot: true, gap: true, outfit: '#7a5a3a', bigHat: true },
  tilly_twocarts:  { skin: '#f4caa6', hair: '#c4622d', hairStyle: 'braids', freckles: true, outfit: '#3f6f8f' },
  fen_chipper:     { skin: '#e9c09a', hair: '#3b2a1f', hairStyle: 'short', thin: true, outfit: '#4f6a52', squint: true },
  mossy_pell:      { skin: '#e6b58f', hair: '#5e7d3a', hairStyle: 'bald', beard: '#5e7d3a', glasses: true, outfit: '#7a5a8a', plump: true },
  old_grub:        { skin: '#d9a07c', hair: '#9a9a96', hairStyle: 'bald', stubble: true, eyepatch: true, outfit: '#6a4a2a' },
  rocco_steelarm:  { skin: '#c98b62', hair: '#2a1a12', hairStyle: 'short', outfit: '#4a4f58', steel: true, smirk: true },
  wren_railwright: { skin: '#f1c7a3', hair: '#7a3a1a', hairStyle: 'bob', grease: true, outfit: '#5a4a3a' },
  opal_finch:      { skin: '#f2d2b8', hair: '#d8dde6', hairStyle: 'bun', outfit: '#3a4f78', calm: true },
  ledger_lou:      { skin: '#e2b08a', hair: '#2a2420', hairStyle: 'slick', outfit: '#3a2a4a', wink: true, quill: true, vest: '#8a6a2a' },
  brick_hartley:   { skin: '#c88a64', hair: '#4a2a1a', hairStyle: 'buzz', outfit: '#8a4a2a', big: true, scar: true },
  magda_deepdelver:{ skin: '#e8b898', hair: '#f2efe8', hairStyle: 'braid', outfit: '#5a3a6a', badges: true, old: true },
  cogsworth:       { skin: '#e0a98a', hair: '#cfcfcf', hairStyle: 'short', beard: '#cfcfcf', outfit: '#2a3a5a', brassEye: true },
  sable_glint:     { skin: '#d8b4a6', hair: '#1a1424', hairStyle: 'long', outfit: '#2a1a3a', starGem: true },
  marigold_coin:   { skin: '#f3cfae', hair: '#ff9a2a', hairStyle: 'curls', outfit: '#3a5a3a', monocle: true, coin: true },
  ironheart_ida:   { skin: '#d79c74', hair: '#3a1f14', hairStyle: 'short', outfit: '#8f96a0', plate: true, heart: true, big: true },
  lantern_twins:   { skin: '#f0c39c', hair: '#e0a030', hairStyle: 'short', outfit: '#6a4a2a', twins: true },
  saffron_star:    { skin: '#c88f66', hair: '#2a1810', hairStyle: 'bun', outfit: '#e08a1a', sunGem: true },
  duke_copperpot:  { skin: '#f0bca0', hair: '#8a6a4a', hairStyle: 'bald', beard: '#8a6a4a', outfit: '#6a1f2a', plump: true, coins: true },
  grimsby:         { skin: '#b98262', hair: '#5a5a5a', hairStyle: 'buzz', outfit: '#4a4a52', scar: true, cracked: true },
};

const HAT = {
  miner: { color: '#f2c230', lamp: true },
  hauler: { color: '#4a5a6a', cap: true, goggles: true },
  cutter: { band: '#6a4a2a', loupe: true },
  clerk: { glasses: true },
  guard: { color: '#8f96a0', helmet: true },
};

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function ell(g, x, y, rx, ry, fill) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); }

/** Background glow in the rarity colour (with rays for epic+, sparkles for legendary). */
function paintBackdrop(g, W, H, rarity, seed) {
  const col = RARITIES[rarity].color;
  g.fillStyle = '#120d0b'; g.fillRect(0, 0, W, H);
  const gr = g.createRadialGradient(W / 2, H * 0.38, 4, W / 2, H * 0.42, H * 0.75);
  gr.addColorStop(0, shade(col, 0.25)); gr.addColorStop(0.35, shade(col, -0.25)); gr.addColorStop(1, '#0c0807');
  g.globalAlpha = rarity === 'common' ? 0.55 : 0.8; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  if (rarity === 'epic' || rarity === 'legendary') {
    g.save(); g.translate(W / 2, H * 0.4); g.globalAlpha = rarity === 'legendary' ? 0.22 : 0.13; g.fillStyle = shade(col, 0.5);
    const n = 14;
    for (let i = 0; i < n; i++) { g.rotate((Math.PI * 2) / n); g.beginPath(); g.moveTo(0, 0); g.lineTo(-W * 0.07, -H); g.lineTo(W * 0.07, -H); g.closePath(); g.fill(); }
    g.restore(); g.globalAlpha = 1;
  }
  // cave bokeh
  let s = seed || 7;
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) {
    const x = R() * W, y = R() * H * 0.7, r = 4 + R() * 14;
    g.globalAlpha = 0.08 + R() * 0.12; ell(g, x, y, r, r, i % 3 ? '#ffcf8a' : shade(col, 0.4));
  }
  g.globalAlpha = 1;
  if (rarity === 'legendary') {
    for (let i = 0; i < 16; i++) {
      const x = R() * W, y = R() * H * 0.8, r = 1.5 + R() * 2.5;
      g.fillStyle = '#fff3c4'; g.globalAlpha = 0.5 + R() * 0.5;
      g.fillRect(x - r * 3, y - 0.6, r * 6, 1.2); g.fillRect(x - 0.6, y - r * 3, 1.2, r * 6);
    }
    g.globalAlpha = 1;
  }
}

/** One bust (head + shoulders) centred at (cx, baseY) with head radius hr. silhouette → flat dark with rim light. */
function paintBust(g, cx, by, hr, id, { silhouette = false, rimColor = '#fff', flip = false } = {}) {
  const def = CREW[id];
  const L = LOOK[id] || {};
  const H = HAT[def.role] || {};
  const sil = silhouette ? '#0b0908' : null;
  const C = (c) => sil || c;
  g.save();
  if (flip) { g.translate(cx * 2, 0); g.scale(-1, 1); }
  const hy = by - hr * 2.15; // head centre
  const ex = hr * 0.36;      // eye offset from the centre line
  const shW = hr * (L.big ? 2.7 : L.thin ? 2.0 : L.plump ? 2.5 : 2.3);
  // shoulders / torso
  g.beginPath();
  g.moveTo(cx - shW, by + hr * 0.4);
  g.quadraticCurveTo(cx - shW, by - hr * 0.95, cx - hr * 0.55, by - hr * 1.05);
  g.lineTo(cx + hr * 0.55, by - hr * 1.05);
  g.quadraticCurveTo(cx + shW, by - hr * 0.95, cx + shW, by + hr * 0.4);
  g.closePath();
  g.fillStyle = C(L.outfit || '#6a4a2a'); g.fill();
  if (!sil) {
    // collar / role details on the torso
    if (L.vest) { g.fillStyle = L.vest; g.beginPath(); g.moveTo(cx - hr * 0.7, by - hr); g.lineTo(cx, by + hr * 0.3); g.lineTo(cx + hr * 0.7, by - hr); g.lineTo(cx + hr * 0.95, by + hr * 0.4); g.lineTo(cx - hr * 0.95, by + hr * 0.4); g.fill(); }
    if (L.plate) { g.fillStyle = '#c3c9d2'; rr(g, cx - shW * 0.85, by - hr * 0.95, shW * 1.7, hr * 0.5, hr * 0.2); g.fill(); g.fillStyle = '#6f7680'; for (let i = -2; i <= 2; i++) ell(g, cx + i * hr * 0.6, by - hr * 0.7, hr * 0.06, hr * 0.06, '#6f7680'); }
    if (L.heart) { const gg = g.createRadialGradient(cx, by - hr * 0.25, 1, cx, by - hr * 0.25, hr * 0.6); gg.addColorStop(0, '#fff2b0'); gg.addColorStop(0.4, '#ff9a2a'); gg.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gg; g.fillRect(cx - hr, by - hr, hr * 2, hr * 1.5); }
    if (L.steel) { g.fillStyle = '#9aa3ae'; ell(g, cx - shW * 0.78, by - hr * 0.55, hr * 0.6, hr * 0.45, '#9aa3ae'); for (let i = 0; i < 3; i++) ell(g, cx - shW * 0.78 + (i - 1) * hr * 0.3, by - hr * 0.6, hr * 0.05, hr * 0.05, '#5a6068'); }
    if (L.badges) for (let i = 0; i < 3; i++) ell(g, cx + hr * (0.8 + i * 0.35), by - hr * 0.6 + (i % 2) * hr * 0.15, hr * 0.12, hr * 0.12, ['#ffd25e', '#3fa7ff', '#c061ff'][i]);
    if (L.coins) for (let i = 0; i < 4; i++) ell(g, cx + hr * (0.9 + (i % 2) * 0.3), by - hr * (0.75 - i * 0.18), hr * 0.13, hr * 0.13, '#ffd25e');
    if (L.quill) { g.strokeStyle = '#f4f0e6'; g.lineWidth = hr * 0.08; g.beginPath(); g.moveTo(cx + hr * 0.9, by - hr * 0.3); g.quadraticCurveTo(cx + hr * 1.4, by - hr * 1.2, cx + hr * 1.7, by - hr * 1.6); g.stroke(); }
    // scarf / neckerchief in the role colour
    if (def.role === 'hauler') { g.fillStyle = '#c9462d'; g.beginPath(); g.moveTo(cx - hr * 0.65, by - hr * 1.05); g.lineTo(cx + hr * 0.65, by - hr * 1.05); g.lineTo(cx, by - hr * 0.35); g.fill(); }
    if (def.role === 'clerk' && !L.vest) { g.fillStyle = '#e8dcc0'; g.beginPath(); g.moveTo(cx - hr * 0.4, by - hr * 1.05); g.lineTo(cx, by - hr * 0.5); g.lineTo(cx + hr * 0.4, by - hr * 1.05); g.fill(); ell(g, cx, by - hr * 0.95, hr * 0.14, hr * 0.09, '#a03040'); }
    if (L.starGem) { ell(g, cx + hr * 0.9, by - hr * 0.2, hr * 0.32, hr * 0.32, 'rgba(200,150,255,0.35)'); star(g, cx + hr * 0.9, by - hr * 0.2, hr * 0.22, '#f0d6ff'); }
    if (L.sunGem) { const gg = g.createRadialGradient(cx, by - hr * 0.2, 1, cx, by - hr * 0.2, hr * 0.7); gg.addColorStop(0, '#fffbe0'); gg.addColorStop(0.35, '#ffcf3a'); gg.addColorStop(1, 'rgba(255,180,40,0)'); g.fillStyle = gg; g.fillRect(cx - hr, by - hr, hr * 2, hr * 1.6); }
    if (L.coin) { ell(g, cx - hr * 0.95, by - hr * 0.55, hr * 0.17, hr * 0.17, '#ffd25e'); }
  }
  // neck + head
  g.fillStyle = C(shade(L.skin || '#e8b896', -0.12)); g.fillRect(cx - hr * 0.32, hy + hr * 0.6, hr * 0.64, hr * 0.7);
  const skin = C(L.skin || '#e8b896');
  // hair behind the head
  if (!sil && L.hairStyle === 'long') { g.fillStyle = L.hair; rr(g, cx - hr * 1.12, hy - hr * 0.5, hr * 2.24, hr * 2.0, hr * 0.8); g.fill(); }
  if (L.hairStyle === 'braids' && !sil) for (const s of [-1, 1]) { g.fillStyle = L.hair; for (let i = 0; i < 4; i++) ell(g, cx + s * hr * 0.95, hy + hr * (0.3 + i * 0.32), hr * 0.17, hr * 0.17, L.hair); }
  if (L.hairStyle === 'braid' && !sil) { for (let i = 0; i < 5; i++) ell(g, cx + hr * (0.75 + i * 0.05), hy + hr * (0.4 + i * 0.3), hr * 0.18, hr * 0.16, L.hair); }
  ell(g, cx, hy, hr, hr * 1.04, skin);
  if (!sil) {
    // ears
    ell(g, cx - hr * 0.98, hy + hr * 0.08, hr * 0.16, hr * 0.22, shade(L.skin, -0.08));
    ell(g, cx + hr * 0.98, hy + hr * 0.08, hr * 0.16, hr * 0.22, shade(L.skin, -0.08));
    // hair on top
    g.fillStyle = L.hair;
    if (['short', 'bob', 'slick', 'curls', 'long', 'bun', 'braids', 'braid'].includes(L.hairStyle)) {
      g.beginPath(); g.ellipse(cx, hy - hr * 0.25, hr * 1.02, hr * 0.82, 0, Math.PI, Math.PI * 2); g.fill();
      if (L.hairStyle === 'bob') { rr(g, cx - hr * 1.06, hy - hr * 0.4, hr * 0.35, hr * 1.1, hr * 0.15); g.fill(); rr(g, cx + hr * 0.71, hy - hr * 0.4, hr * 0.35, hr * 1.1, hr * 0.15); g.fill(); }
      if (L.hairStyle === 'curls') for (let i = -3; i <= 3; i++) ell(g, cx + i * hr * 0.3, hy - hr * 0.78 + Math.abs(i) * hr * 0.08, hr * 0.24, hr * 0.24, L.hair);
      if (L.hairStyle === 'bun') ell(g, cx, hy - hr * 1.05, hr * 0.38, hr * 0.32, L.hair);
    } else if (L.hairStyle === 'buzz') { g.globalAlpha = 0.55; g.beginPath(); g.ellipse(cx, hy - hr * 0.2, hr * 0.98, hr * 0.78, 0, Math.PI, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    else if (L.hairStyle === 'bald') { for (const s of [-1, 1]) ell(g, cx + s * hr * 0.85, hy - hr * 0.05, hr * 0.2, hr * 0.32, L.hair); }
    // beard / stubble
    if (L.beard) { g.fillStyle = L.beard; g.beginPath(); g.moveTo(cx - hr * 0.85, hy + hr * 0.1); g.quadraticCurveTo(cx - hr * 0.7, hy + hr * 1.5, cx, hy + hr * 1.6); g.quadraticCurveTo(cx + hr * 0.7, hy + hr * 1.5, cx + hr * 0.85, hy + hr * 0.1); g.quadraticCurveTo(cx, hy + hr * 0.75, cx - hr * 0.85, hy + hr * 0.1); g.fill(); }
    if (L.stubble) { g.globalAlpha = 0.35; ell(g, cx, hy + hr * 0.6, hr * 0.7, hr * 0.38, L.hair); g.globalAlpha = 1; }
    // face
    const ey = hy + hr * 0.1;
    const eye = (x, closed) => {
      if (closed) { g.strokeStyle = '#2a1810'; g.lineWidth = hr * 0.08; g.beginPath(); g.arc(x, ey + hr * 0.02, hr * 0.12, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); return; }
      ell(g, x, ey, hr * 0.12, hr * (L.squint ? 0.07 : 0.15), '#1c120c');
      ell(g, x + hr * 0.04, ey - hr * 0.05, hr * 0.04, hr * 0.04, '#ffffff');
    };
    if (L.eyepatch) { ell(g, cx - ex, ey, hr * 0.2, hr * 0.17, '#1a1410'); g.strokeStyle = '#1a1410'; g.lineWidth = hr * 0.05; g.beginPath(); g.moveTo(cx - hr * 1.0, hy - hr * 0.35); g.lineTo(cx + hr * 0.9, hy - hr * 0.1); g.stroke(); }
    else eye(cx - ex, false);
    if (L.brassEye) { ell(g, cx + ex, ey, hr * 0.2, hr * 0.2, '#c8932a'); ell(g, cx + ex, ey, hr * 0.12, hr * 0.12, '#7fe0ff'); }
    else eye(cx + ex, !!L.wink);
    // brows
    g.strokeStyle = shade(L.hair === '#f2efe8' || L.hair === '#d8dde6' || L.hair === '#cfcfcf' ? '#9a948a' : L.hair, -0.2); g.lineWidth = hr * 0.08; g.lineCap = 'round';
    for (const s of [-1, 1]) { if (s < 0 && L.eyepatch) continue; g.beginPath(); g.moveTo(cx + s * ex - hr * 0.15, ey - hr * (L.calm ? 0.22 : 0.26)); g.lineTo(cx + s * ex + hr * 0.15, ey - hr * (L.calm ? 0.24 : 0.3) + (L.smirk && s > 0 ? -hr * 0.06 : 0)); g.stroke(); }
    // cheeks
    g.globalAlpha = 0.3; ell(g, cx - hr * 0.55, ey + hr * 0.33, hr * 0.17, hr * 0.11, '#ff6a6a'); ell(g, cx + hr * 0.55, ey + hr * 0.33, hr * 0.17, hr * 0.11, '#ff6a6a'); g.globalAlpha = 1;
    // nose
    ell(g, cx, ey + hr * 0.3, hr * 0.12, hr * 0.1, shade(L.skin, -0.12));
    // mouth
    g.strokeStyle = '#5a2a1a'; g.lineWidth = hr * 0.07;
    g.beginPath();
    if (L.smirk) { g.moveTo(cx - hr * 0.2, ey + hr * 0.6); g.quadraticCurveTo(cx + hr * 0.1, ey + hr * 0.66, cx + hr * 0.3, ey + hr * 0.5); }
    else g.arc(cx, ey + hr * 0.42, hr * 0.26, Math.PI * 0.2, Math.PI * 0.8);
    g.stroke();
    if (L.gap) { g.fillStyle = '#fff'; g.fillRect(cx - hr * 0.12, ey + hr * 0.6, hr * 0.08, hr * 0.06); g.fillRect(cx + hr * 0.04, ey + hr * 0.6, hr * 0.08, hr * 0.06); }
    if (L.freckles) { g.fillStyle = '#b8643a'; for (let i = 0; i < 6; i++) ell(g, cx + (i % 3 - 1) * hr * 0.14 + (i < 3 ? -hr * 0.5 : hr * 0.5), ey + hr * (0.25 + (i % 2) * 0.08), hr * 0.03, hr * 0.03, '#b8643a'); }
    if (L.soot) { g.globalAlpha = 0.3; ell(g, cx + hr * 0.5, ey + hr * 0.45, hr * 0.22, hr * 0.12, '#2a2220'); ell(g, cx - hr * 0.4, hy - hr * 0.35, hr * 0.18, hr * 0.1, '#2a2220'); g.globalAlpha = 1; }
    if (L.grease) { g.globalAlpha = 0.45; g.strokeStyle = '#2a2220'; g.lineWidth = hr * 0.07; g.beginPath(); g.moveTo(cx - hr * 0.75, ey + hr * 0.25); g.lineTo(cx - hr * 0.4, ey + hr * 0.45); g.stroke(); g.globalAlpha = 1; }
    if (L.scar) { g.strokeStyle = '#8a4a3a'; g.lineWidth = hr * 0.05; g.beginPath(); g.moveTo(cx + hr * 0.15, ey + hr * 0.72); g.lineTo(cx + hr * 0.35, ey + hr * 0.9); g.stroke(); }
    if (L.glasses || H.glasses) { g.strokeStyle = '#3a2a1a'; g.lineWidth = hr * 0.06; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * ex, ey, hr * 0.22, 0, Math.PI * 2); g.stroke(); } g.beginPath(); g.moveTo(cx - ex + hr * 0.22, ey); g.lineTo(cx + ex - hr * 0.22, ey); g.stroke(); }
    if (L.monocle) { g.strokeStyle = '#e0b450'; g.lineWidth = hr * 0.07; g.beginPath(); g.arc(cx + ex, ey, hr * 0.24, 0, Math.PI * 2); g.stroke(); }
  }
  // headgear (silhouette keeps the shape: it's the role's signature)
  const hat = (c) => (sil ? sil : c);
  if (H.lamp) {
    const s = L.bigHat ? 1.15 : 1;
    g.fillStyle = hat(H.color);
    g.beginPath(); g.ellipse(cx, hy - hr * 0.3, hr * 1.12 * s, hr * 0.95 * s, 0, Math.PI, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx, hy - hr * 0.28, hr * 1.35 * s, hr * 0.2, 0, 0, Math.PI * 2); g.fill();
    if (!sil) { g.fillStyle = shade(H.color, -0.25); g.fillRect(cx - hr * 0.08, hy - hr * 1.2 * s, hr * 0.16, hr * 0.85 * s); }
    ell(g, cx, hy - hr * 0.72 * s, hr * 0.24, hr * 0.2, sil ? sil : '#3a3020');
    ell(g, cx, hy - hr * 0.72 * s, hr * 0.16, hr * 0.13, sil ? rimColor : '#fff3b0');
  } else if (H.cap) {
    g.fillStyle = hat(id === 'cogsworth' ? '#1a2238' : H.color);
    if (id === 'cogsworth') { rr(g, cx - hr * 0.95, hy - hr * 1.15, hr * 1.9, hr * 0.6, hr * 0.15); g.fill(); g.beginPath(); g.ellipse(cx + hr * 0.2, hy - hr * 0.55, hr * 1.25, hr * 0.16, 0, 0, Math.PI * 2); g.fill(); if (!sil) ell(g, cx, hy - hr * 0.85, hr * 0.16, hr * 0.13, '#e0b450'); }
    else {
      g.beginPath(); g.ellipse(cx, hy - hr * 0.42, hr * 1.04, hr * 0.7, 0, Math.PI, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx + hr * 0.55, hy - hr * 0.42, hr * 0.85, hr * 0.17, 0.08, 0, Math.PI * 2); g.fill();
      if (!sil && H.goggles) { for (const s of [-1, 1]) { ell(g, cx + s * hr * 0.36, hy - hr * 0.72, hr * 0.24, hr * 0.2, '#6a4a2a'); ell(g, cx + s * hr * 0.36, hy - hr * 0.72, hr * 0.16, hr * 0.13, '#9fd8ff'); } }
    }
  } else if (H.loupe) {
    g.fillStyle = hat(H.band); g.fillRect(cx - hr * 1.02, hy - hr * 0.5, hr * 2.04, hr * 0.18);
    ell(g, cx + ex, hy + hr * 0.1, hr * 0.27, hr * 0.27, sil ? sil : '#2a2220');
    if (!sil) { ell(g, cx + ex, hy + hr * 0.1, hr * 0.18, hr * 0.18, '#9fe0ff'); ell(g, cx + ex - hr * 0.05, hy + hr * 0.04, hr * 0.06, hr * 0.06, '#fff'); }
  } else if (H.helmet) {
    g.fillStyle = hat(H.color);
    g.beginPath(); g.ellipse(cx, hy - hr * 0.15, hr * 1.12, hr * 1.0, 0, Math.PI, Math.PI * 2); g.fill();
    g.fillRect(cx - hr * 1.12, hy - hr * 0.2, hr * 0.32, hr * 0.85); g.fillRect(cx + hr * 0.8, hy - hr * 0.2, hr * 0.32, hr * 0.85);
    g.fillRect(cx - hr * 0.07, hy - hr * 0.3, hr * 0.14, hr * 0.62);
    if (!sil) { g.fillStyle = shade(H.color, 0.35); g.fillRect(cx - hr * 1.12, hy - hr * 0.3, hr * 2.24, hr * 0.12); }
    if (!sil && L.cracked) { g.strokeStyle = '#2a2a30'; g.lineWidth = hr * 0.05; g.beginPath(); g.moveTo(cx - hr * 0.5, hy - hr * 1.0); g.lineTo(cx - hr * 0.3, hy - hr * 0.7); g.lineTo(cx - hr * 0.5, hy - hr * 0.45); g.stroke(); }
  }
  if (def.role === 'clerk' && id === 'duke_copperpot') { g.fillStyle = hat('#2a1a14'); g.fillRect(cx - hr * 0.7, hy - hr * 1.9, hr * 1.4, hr * 1.1); g.beginPath(); g.ellipse(cx, hy - hr * 0.8, hr * 1.15, hr * 0.18, 0, 0, Math.PI * 2); g.fill(); if (!sil) { g.fillStyle = '#c87a3a'; g.fillRect(cx - hr * 0.7, hy - hr * 1.05, hr * 1.4, hr * 0.16); } }
  // silhouette rim light
  if (sil) {
    g.globalCompositeOperation = 'source-atop';
    const rg = g.createLinearGradient(cx - hr * 2, 0, cx + hr * 2, 0);
    rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(0.85, 'rgba(0,0,0,0)'); rg.addColorStop(1, rimColor);
    g.globalAlpha = 0.35; g.fillStyle = rg; g.fillRect(cx - hr * 3, hy - hr * 2.5, hr * 6, hr * 6);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}

function star(g, x, y, r, fill) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  g.closePath(); g.fillStyle = fill; g.fill();
}

const portraitCache = new Map();
/** Placeholder portrait (5:7 canvas) → data URL. */
export function drawPortrait(id, { silhouette = false, width = 300, height = 420 } = {}) {
  const key = `${id}|${silhouette ? 1 : 0}|${width}x${height}`;
  if (portraitCache.has(key)) return portraitCache.get(key);
  const def = CREW[id];
  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const g = c.getContext('2d');
  const rarity = def?.rarity || 'common';
  paintBackdrop(g, width, height, rarity, hashStr(id) % 100000 + 1);
  if (def) {
    const hr = width * 0.2;
    const by = height * 0.86;
    if (LOOK[id]?.twins) {
      paintBust(g, width * 0.33, by, hr * 0.85, id, { silhouette, rimColor: RARITIES[rarity].color });
      paintBust(g, width * 0.67, by + hr * 0.1, hr * 0.85, id, { silhouette, rimColor: RARITIES[rarity].color, flip: true });
      if (!silhouette) { // the lantern between them
        const lx = width * 0.5, ly = by - hr * 1.3;
        const gg = g.createRadialGradient(lx, ly, 2, lx, ly, hr * 1.2); gg.addColorStop(0, 'rgba(255,230,150,0.9)'); gg.addColorStop(1, 'rgba(255,200,80,0)');
        g.fillStyle = gg; g.fillRect(lx - hr * 1.2, ly - hr * 1.2, hr * 2.4, hr * 2.4);
        g.fillStyle = '#5a3a1a'; rr(g, lx - hr * 0.2, ly - hr * 0.3, hr * 0.4, hr * 0.55, hr * 0.08); g.fill();
        g.fillStyle = '#fff0b0'; rr(g, lx - hr * 0.13, ly - hr * 0.2, hr * 0.26, hr * 0.36, hr * 0.05); g.fill();
      }
    } else paintBust(g, width / 2, by, hr, id, { silhouette, rimColor: RARITIES[rarity].color });
  }
  // bottom fade + initials tag
  const fade = g.createLinearGradient(0, height * 0.72, 0, height);
  fade.addColorStop(0, 'rgba(10,8,7,0)'); fade.addColorStop(1, 'rgba(10,8,7,0.55)');
  g.fillStyle = fade; g.fillRect(0, height * 0.72, width, height * 0.28);
  if (def) {
    const t = silhouette ? '?' : initials(id);
    g.font = `800 ${Math.round(width * 0.075)}px ${FONT}`;
    const tw = g.measureText(t).width + width * 0.06;
    const x = width - tw - width * 0.05, y = height * 0.47;
    g.globalAlpha = 0.8; g.fillStyle = 'rgba(10,8,7,0.7)'; rr(g, x, y, tw, width * 0.11, width * 0.05); g.fill();
    g.globalAlpha = 1; g.strokeStyle = RARITIES[rarity].color; g.lineWidth = 2; rr(g, x, y, tw, width * 0.11, width * 0.05); g.stroke();
    g.fillStyle = '#fff3e0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + tw / 2, y + width * 0.058);
  }
  const url = c.toDataURL('image/png');
  portraitCache.set(key, url);
  return url;
}

/** The picture to show for a crew member: the player's image-gen portrait, else the drawn placeholder. */
export function portraitURL(id, { silhouette = false } = {}) {
  if (!silhouette) { const u = assets?.imageURL?.('portraits', id); if (u) return u; }
  return drawPortrait(id, { silhouette });
}

// ------------------------------------------------------------------------------------------------ banners
const bannerCache = new Map();
const CAPSULE_COLORS = ['#a9b4bf', '#3fa7ff', '#c061ff', '#ffb52e', '#ff7a6a', '#6ee39a'];
function capsuleDraw(g, x, y, r, color, a = 0) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.closePath(); g.fillStyle = color; g.fill();
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.closePath(); g.fillStyle = '#f4ede2'; g.fill();
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-r, -r * 0.06, r * 2, r * 0.12);
  ell(g, -r * 0.35, -r * 0.45, r * 0.25, r * 0.14, 'rgba(255,255,255,0.55)');
  g.restore();
}

/** Drawn banner art (1600×640 layout, drawn at 800×320): left 40% darker for text. */
export function drawBanner(banner, featured) {
  const key = banner === 'featured' ? `featured_${featured?.legendary}` : 'standard';
  if (bannerCache.has(key)) return bannerCache.get(key);
  const W = 800, H = 320;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const feat = banner === 'featured' && featured?.legendary;
  // warm hall
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, feat ? '#2a1a06' : '#1c1410'); bg.addColorStop(1, feat ? '#4a2a08' : '#2e1c10');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // timber beams + arched window glow
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 6; i++) g.fillRect(i * 150 + 40, 0, 16, H);
  const win = g.createRadialGradient(W * 0.7, H * 0.35, 10, W * 0.7, H * 0.4, H * 0.95);
  win.addColorStop(0, feat ? 'rgba(255,200,90,0.75)' : 'rgba(255,190,110,0.45)'); win.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = win; g.fillRect(0, 0, W, H);
  // rays
  g.save(); g.translate(W * 0.7, H * 0.45); g.globalAlpha = feat ? 0.2 : 0.1; g.fillStyle = '#fff0c0';
  for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.beginPath(); g.moveTo(0, 0); g.lineTo(-24, -W); g.lineTo(24, -W); g.closePath(); g.fill(); }
  g.restore(); g.globalAlpha = 1;
  // tumbling capsules
  let s = feat ? hashStr(featured.legendary) % 9999 + 3 : 77;
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 16; i++) capsuleDraw(g, W * (0.42 + R() * 0.58), H * (0.05 + R() * 0.9), 9 + R() * 13, feat && R() < 0.5 ? '#ffb52e' : CAPSULE_COLORS[i % CAPSULE_COLORS.length], R() * 6);
  if (feat) {
    // the featured legendary, big, in a golden arch; the two epics beside
    const draw = (id, x, y, w, h, ring) => {
      const pc = document.createElement('canvas'); pc.width = 300; pc.height = 420;
      const pg = pc.getContext('2d');
      paintBackdrop(pg, 300, 420, CREW[id].rarity, 5);
      if (LOOK[id]?.twins) { paintBust(pg, 100, 360, 52, id); paintBust(pg, 200, 366, 52, id, { flip: true }); } else paintBust(pg, 150, 360, 60, id);
      g.save(); rr(g, x, y, w, h, w * 0.5); g.clip(); g.drawImage(pc, 0, 0, 300, 420, x, y - h * 0.05, w, w * 1.4); g.restore();
      g.lineWidth = 4; g.strokeStyle = ring; rr(g, x, y, w, h, w * 0.5); g.stroke();
    };
    for (const [i, e] of (featured.epics || []).entries()) if (CREW[e]) draw(e, W * (0.52 + i * 0.36), H * 0.42, W * 0.1, H * 0.5, RARITIES.epic.color);
    draw(featured.legendary, W * 0.63, H * 0.1, W * 0.2, H * 0.86, RARITIES.legendary.color);
  } else {
    // a brass gachapon + a row of cheering crew silhouettes
    const mx = W * 0.72, my = H * 0.98;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    const roles = ['dusty_bram', 'tilly_twocarts', 'fen_chipper', 'mossy_pell', 'old_grub'];
    roles.forEach((id, i) => { if (i === 2) return; paintBust(g, W * (0.47 + i * 0.12), H * 1.02, 26, id, { silhouette: true, rimColor: '#ffcf8a' }); });
    g.fillStyle = '#8a5a22'; rr(g, mx - 58, my - 120, 116, 120, 12); g.fill();
    g.fillStyle = '#d6a84e'; rr(g, mx - 64, my - 128, 128, 14, 6); g.fill();
    const gl = g.createRadialGradient(mx - 20, my - 200, 6, mx, my - 180, 72);
    gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(160,210,255,0.12)');
    ell(g, mx, my - 186, 70, 66, 'rgba(120,170,220,0.18)');
    for (let i = 0; i < 12; i++) capsuleDraw(g, mx + (R() - 0.5) * 90, my - 160 - R() * 70, 11, CAPSULE_COLORS[i % 4], R() * 6);
    ell(g, mx, my - 186, 70, 66, gl);
    g.strokeStyle = '#d6a84e'; g.lineWidth = 5; g.beginPath(); g.ellipse(mx, my - 186, 70, 66, 0, 0, Math.PI * 2); g.stroke();
    ell(g, mx + 30, my - 60, 14, 14, '#d6a84e'); g.fillStyle = '#2a1a0a'; rr(g, mx - 22, my - 36, 44, 22, 6); g.fill();
  }
  // left 40% darker for text
  const lf = g.createLinearGradient(0, 0, W * 0.55, 0);
  lf.addColorStop(0, 'rgba(10,7,5,0.92)'); lf.addColorStop(0.7, 'rgba(10,7,5,0.6)'); lf.addColorStop(1, 'rgba(10,7,5,0)');
  g.fillStyle = lf; g.fillRect(0, 0, W, H);
  const url = c.toDataURL('image/jpeg', 0.88);
  bannerCache.set(key, url);
  return url;
}

export function bannerURL(banner, featured) {
  const id = banner === 'featured' ? `featured_${featured?.legendary}` : 'standard';
  return assets?.imageURL?.('banners', id) || drawBanner(banner, featured);
}

// ------------------------------------------------------------------------------------------------ crew card (DOM)
const CSS = `
.bv-card.bv-crew .bv-card-art { background-position: center 30%; }
.bv-card.bv-crew .bv-card-glyph { font-size: 0.9em; }
.bv-card.bv-crew .bv-crew-stars { color: #ffd25e; letter-spacing: 0.06em; font-size: 1.45em; text-shadow: 0 0 0.4em rgba(255,200,80,0.6); text-transform: none; }
.bv-card.bv-crew .bv-crew-stars i { font-style: normal; color: rgba(255,255,255,0.25); text-shadow: none; }
.bv-card.bv-crew .bv-card-text { font-size: 0.82em; }
.bv-card.bv-crew .bv-crew-wage { margin-top: 0.3em; font-size: 0.7em; color: rgba(239,230,218,0.72); }
.bv-card.bv-crew .bv-crew-wage b { color: var(--bv-gold, #ffd25e); }
.bv-card.bv-crew.locked .bv-card-name { color: rgba(255,255,255,0.55); letter-spacing: 0.2em; }
.bv-card.bv-crew.locked .bv-card-face { filter: saturate(0.6); }
.bv-card.bv-crew.locked .bv-card-text { color: rgba(239,230,218,0.6); }
.bv-card.bv-crew .bv-crew-job { position: absolute; left: 0.5em; top: 2.75em; z-index: 8; font-size: 0.62em; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
  padding: 0.25em 0.6em; border-radius: 1em; background: rgba(10,8,7,0.82); color: #cfe8c8; border: 1px solid rgba(110,227,154,0.55); }
.bv-card.bv-crew .bv-crew-job.bench { color: #d8cbb8; border-color: rgba(255,255,255,0.25); }
.bv-card .bv-badge.star { background: linear-gradient(180deg, #fff6c0, #ffc83a); color: #2a1503; }
.bv-card .bv-badge.gold { background: linear-gradient(180deg, #ffe9a0, #e0a63a); color: #2a1503; }
.bv-card .bv-badge.feat { background: linear-gradient(180deg, #ffd9f6, #ff7ac8); color: #2a0320; }
`;

let cssReady = false;
function ensureCss() {
  if (cssReady) return;
  cssReady = true;
  // the shared card frame + holo CSS lives in cardArt.js: building one throwaway card injects it
  try { cardElement({ id: Object.keys(CARDS)[0], level: 1 }, { holo: false, size: 'xs' }); } catch { /* cards module missing */ }
  injectStyle('gacha-crew-card', CSS);
}

const frameCSS = (stops) => `linear-gradient(145deg, ${stops.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(', ')})`;
export const JOB_LABEL = (job) => {
  if (!job) return 'Bench';
  if (job.kind === 'pad') return `Pad ${job.slot + 1}`;
  if (job.kind === 'bay') return `Bay ${job.slot + 1}`;
  if (job.kind === 'cart') return 'Haul cart';
  if (job.kind === 'counter') return job.slot === 'depot' ? 'Ore Depot' : 'Gem Market';
  if (job.kind === 'deep') return 'The Deep';
  return job.kind;
};

/** A crew card. `m` is a crew id or a member { id, stars, job }. */
export function crewCard(m, opts = {}) {
  ensureCss();
  const id = typeof m === 'string' ? m : m?.id;
  const def = CREW[id];
  if (!def) return el('div.bv-card', '?');
  const member = typeof m === 'object' ? m : null;
  const stars = opts.stars ?? member?.stars ?? 1;
  const locked = !!opts.locked;
  const rarity = def.rarity;
  const pal = RARITY_STYLE[rarity];
  const classes = ['bv-card', 'bv-crew', opts.size || 'md', `r-${rarity}`];
  if (locked) classes.push('locked');
  if (opts.holo !== false && !locked && (rarity === 'epic' || rarity === 'legendary')) classes.push('holo-idle');
  const root = el(`div.${classes.join('.')}`, { dataset: { crew: id, uid: member?.uid ?? '', rarity } });
  setVars(root, { '--rc': RARITIES[rarity].color, '--rc-hi': pal.hi, '--rc-lo': pal.lo, '--frame': frameCSS(pal.frame) });
  const art = el('div.bv-card-art');
  art.style.backgroundImage = `url("${portraitURL(id, { silhouette: locked })}")`;
  const face = el('div.bv-card-face', art);
  const role = CREW_ROLES[def.role];
  const st = el('span.bv-crew-stars');
  st.append(document.createTextNode('★'.repeat(stars)), el('i', '★'.repeat(Math.max(0, CREW_MAX_STARS - stars))));
  const pct = perkPct(id, stars);
  const txt = el('div.bv-card-text');
  if (locked) txt.append(`${role.name} · not hired yet`);
  else { const [a, b] = perkText(id, stars).split(`+${pct}%`); txt.append(a, el('b', `+${pct}%`), b); }
  const plate = el('div.bv-card-plate',
    el('div.bv-card-tag', locked ? `${RARITY_LABEL[rarity]} ${role.name}` : `“${def.quote}”`),
    el('div.bv-card-rule'),
    txt,
    locked ? null : el('div.bv-crew-wage', 'Wage ', el('b', `${wageOf(id)}g`), ' / day on the job'),
    el('div.bv-card-foot', el('span', RARITY_LABEL[rarity]), locked ? el('span', '?') : st, el('span', role.name)));
  face.append(el('div.bv-card-shade'), el('div.bv-card-head', el('span.bv-card-glyph', role.icon), el('span.bv-card-name', locked ? '???' : def.name)), plate);
  if (opts.holo !== false && !locked) {
    const gl = el('div.bv-holo.bv-holo-glitter');
    gl.style.backgroundImage = `url("${glitterURL()}")`;
    face.append(el('div.bv-holo.bv-holo-foil'), el('div.bv-holo.bv-holo-burst'), gl, el('div.bv-holo.bv-holo-sweep'), el('div.bv-holo.bv-holo-glare'));
  }
  face.append(el('div.bv-card-edge'), el('div.bv-card-crest'));
  const rot = el('div.bv-card-rot', face);
  const badges = opts.badges || [];
  if (badges.length) rot.appendChild(el('div.bv-card-badges', badges.map((b) => el(`span.bv-badge.${b.kind || 'info'}`, b.text))));
  if (opts.job !== undefined && !locked) rot.appendChild(el(`div.bv-crew-job${opts.job ? '' : '.bench'}`, JOB_LABEL(opts.job)));
  root.appendChild(rot);
  root.title = locked ? `${RARITY_LABEL[rarity]} ${role.name} — not hired yet` : `${def.name} — ${RARITY_LABEL[rarity]} ${role.name}, ${stars}★\n${perkText(id, stars)}\nWage ${wageOf(id)}g/day`;
  if (opts.holo !== false && !locked) attachHolo(root, { maxTilt: HOLO_TILT[rarity] ?? 10 });
  return root;
}

/** Round portrait chip (lists, job board). */
export function crewChip(id, { size = 44, locked = false } = {}) {
  const def = CREW[id];
  const c = def ? RARITIES[def.rarity].color : '#888';
  return el('span.bv-crew-chip', { style: { width: `${size}px`, height: `${size}px`, flex: 'none', display: 'inline-block', borderRadius: '50%',
    backgroundImage: `url("${portraitURL(id, { silhouette: locked })}")`, backgroundSize: 'cover', backgroundPosition: 'center 28%',
    boxShadow: `0 0 0 2px ${c}, 0 0 10px ${c}66`, backgroundColor: '#120d0b' } });
}
