// BEDROCK VAULT — tutorial art: Foreman Larry's portrait + chapter illustrations. OWNER: tutorial agent.
//
//   pipFace(ctx, { size })            → element: Larry's portrait (assets/portraits/pip.* when present, else a drawn SVG gnome)
//   illustration(ctx, id, { label })  → element: a 16:9 chapter picture (assets/tutorial/<id>.* when present, else a drawn
//                                        placeholder scene). ids: welcome, mining, cards, forge, machines, tunnels, deep,
//                                        gems, undertown, rails, ore_market, contracts, crew, capsules (docs/IMAGEGEN.md)
// Placeholders are inline SVG (no network, no canvas work per frame). Real pictures swap in when they load.

import { el, injectStyle } from '../ui/dom.js';

// The drawn placeholders (and the real pictures that replace them) fill their box. Without this an inline SVG with only
// a viewBox sized itself from the container's width, so a 16:9 picture in a shorter box showed only its top part.
const ART_CSS = `
.bv-pipface > svg, .bv-pipface > img, .bv-illus > svg, .bv-illus > img { width: 100%; height: 100%; display: block; object-fit: cover; }
.bv-illus { overflow: hidden; background: #120c08; }
`;
let artStyled = false; // injectStyle rewrites the <style> on every call (a style recalc), so only once
const artStyle = () => { if (!artStyled) { artStyled = true; injectStyle('tutorial-art', ART_CSS); } };

let uid = 0;
const nid = (p) => `${p}${++uid}`;

// ------------------------------------------------------------------------------------------------ Larry portrait
/** Foreman Larry: stout gnome foreman, ginger braided beard, yellow hard hat with a lamp, specs pushed up on the hat. */
export function pipSVG() {
  const g = nid('pip');
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
  <radialGradient id="${g}bg" cx="50%" cy="36%" r="72%"><stop offset="0" stop-color="#8a5422"/><stop offset="0.55" stop-color="#3f2713"/><stop offset="1" stop-color="#170e07"/></radialGradient>
  <radialGradient id="${g}sk" cx="44%" cy="38%" r="68%"><stop offset="0" stop-color="#ffd8b6"/><stop offset="1" stop-color="#e2a27a"/></radialGradient>
  <linearGradient id="${g}hat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeb8f"/><stop offset="0.55" stop-color="#ffc53a"/><stop offset="1" stop-color="#d48d18"/></linearGradient>
  <linearGradient id="${g}bd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ee8a3c"/><stop offset="1" stop-color="#b4501c"/></linearGradient>
  <radialGradient id="${g}lamp"><stop offset="0" stop-color="#fffbe8"/><stop offset="0.45" stop-color="#ffe08a" stop-opacity="0.9"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
</defs>
<rect width="120" height="120" fill="url(#${g}bg)"/>
<circle cx="60" cy="30" r="40" fill="url(#${g}lamp)" opacity="0.35"/>
<path d="M10 122 C12 97 33 88 60 88 C87 88 108 97 110 122 Z" fill="#c98a30"/>
<path d="M33 122 L37 99 L83 99 L87 122 Z" fill="#3f6ca8"/>
<path d="M38 100 L29 89 M82 100 L91 89" stroke="#2d5285" stroke-width="5" stroke-linecap="round"/>
<circle cx="39.5" cy="101" r="2.8" fill="#f0c25a" stroke="#8a5e12" stroke-width="0.8"/><circle cx="80.5" cy="101" r="2.8" fill="#f0c25a" stroke="#8a5e12" stroke-width="0.8"/>
<rect x="52" y="104" width="16" height="10" rx="2" fill="#2d5285"/><path d="M55 106 L55 113 M58 105 L58 113" stroke="#f4e9d2" stroke-width="1.4"/>
<ellipse cx="33" cy="63" rx="5" ry="7" fill="#e7a780"/><ellipse cx="87" cy="63" rx="5" ry="7" fill="#e7a780"/>
<path d="M86 50 L95 41" stroke="#f2c14e" stroke-width="2.6" stroke-linecap="round"/><path d="M94.5 41.5 L96.5 39.5" stroke="#3a2a1a" stroke-width="2.6" stroke-linecap="round"/>
<ellipse cx="60" cy="61" rx="26" ry="25" fill="url(#${g}sk)"/>
<path d="M34.5 60 C34 80 42 96 51 103 C54 107 57 111 60 117 C63 111 66 107 69 103 C78 96 86 80 85.5 60 C80 71 72 76 60 76 C48 76 40 71 34.5 60 Z" fill="url(#${g}bd)"/>
<path d="M43 79 C46 89 51 97 55 103 M60 80 L60 106 M77 79 C74 89 69 97 65 103 M50 78 C52 86 55 92 57 96 M70 78 C68 86 65 92 63 96" stroke="#f6a862" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.75"/>
<circle cx="60" cy="106" r="3.4" fill="#f0c25a" stroke="#8a5e12" stroke-width="0.9"/><circle cx="60" cy="113" r="2.8" fill="#f0c25a" stroke="#8a5e12" stroke-width="0.9"/>
<path d="M60 70.5 C54 66 44.5 66.5 41 73.5 C47 71 54 74.5 60 73.5 C66 74.5 73 71 79 73.5 C75.5 66.5 66 66 60 70.5 Z" fill="#c65e1c"/>
<circle cx="44" cy="65.5" r="4.6" fill="#f2806c" opacity="0.42"/><circle cx="76" cy="65.5" r="4.6" fill="#f2806c" opacity="0.42"/>
<ellipse cx="60" cy="65" rx="6.8" ry="5.8" fill="#ec987c"/><ellipse cx="57.6" cy="63.2" rx="2.1" ry="1.5" fill="#fff" opacity="0.55"/>
<path d="M46.5 57.5 Q50 53.5 53.5 57.5" stroke="#2a1a10" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M66.5 57.5 Q70 53.5 73.5 57.5" stroke="#2a1a10" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M44 50.5 Q49.5 46.5 55 49.5" stroke="#c2581e" stroke-width="2.8" fill="none" stroke-linecap="round"/>
<path d="M65 49.5 Q70.5 46.5 76 50.5" stroke="#c2581e" stroke-width="2.8" fill="none" stroke-linecap="round"/>
<path d="M30.5 46 C30.5 23 43.5 12.5 60 12.5 C76.5 12.5 89.5 23 89.5 46 Z" fill="url(#${g}hat)"/>
<path d="M56.5 13.2 L55.5 45 M63.5 13.2 L64.5 45" stroke="#e8a82a" stroke-width="2.2"/>
<path d="M38 28 C41 21 47 17 53 15.5" stroke="#fff6c0" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.7"/>
<ellipse cx="60" cy="46.5" rx="35" ry="5.6" fill="#e3a024"/><ellipse cx="60" cy="45.2" rx="35" ry="4.1" fill="#ffd45e"/>
<rect x="52.5" y="22.5" width="15" height="12" rx="3.4" fill="#7c5a30" stroke="#4a3418" stroke-width="1"/>
<circle cx="60" cy="28.5" r="4.9" fill="#fff6cf"/><circle cx="60" cy="28.5" r="8" fill="#ffe8a0" opacity="0.35"/>
<circle cx="44" cy="37.5" r="5.2" fill="#d7f1ff" fill-opacity="0.28" stroke="#b8862e" stroke-width="1.9"/>
<circle cx="76" cy="37.5" r="5.2" fill="#d7f1ff" fill-opacity="0.28" stroke="#b8862e" stroke-width="1.9"/>
<path d="M49.2 37.5 Q52 35.5 52.5 33" stroke="#b8862e" stroke-width="1.6" fill="none"/><path d="M70.8 37.5 Q68 35.5 67.5 33" stroke="#b8862e" stroke-width="1.6" fill="none"/>
<circle cx="42.6" cy="36" r="1.2" fill="#fff" opacity="0.8"/><circle cx="74.6" cy="36" r="1.2" fill="#fff" opacity="0.8"/>
</svg>`;
}

/** Larry's portrait: drawn placeholder now, the real picture as soon as it loads (if there is one). */
export function pipFace(ctx, { size = 96, className = '' } = {}) {
  artStyle();
  const box = el(`div.bv-pipface${className ? `.${className}` : ''}`, { style: { width: `${size}px`, height: `${size}px` }, html: pipSVG() });
  swapImage(ctx, 'portraits', 'pip', box);
  return box;
}

function swapImage(ctx, kind, id, box) {
  try {
    ctx.assets?.image?.(kind, id)?.then?.((img) => {
      if (!img) return;
      const im = el('img', { src: img.src, alt: '', draggable: false });
      box.innerHTML = '';
      box.appendChild(im);
      box.classList.add('has-img');
    })?.catch?.(() => {});
  } catch { /* keep the placeholder */ }
}

// ------------------------------------------------------------------------------------------------ chapter pictures
const ACCENT = {
  welcome: '#ffb347', mining: '#ff9a3c', cards: '#c061ff', forge: '#ff6a2a', machines: '#7fd4ff', tunnels: '#ffb347',
  deep: '#ff5a3a', gems: '#5ee0ff', undertown: '#ffd25e', rails: '#e0a25a', ore_market: '#6ee39a', contracts: '#e8c07a',
  crew: '#3fa7ff', capsules: '#ffb52e',
};
export const ILLUSTRATIONS = Object.keys(ACCENT);
export function illustrationAccent(id) { return ACCENT[id] || '#ffb347'; }

const S = '#0c0806'; // silhouette ink

function boulder(cx, cy, r, a, cracks = true) {
  const pts = [];
  for (let i = 0; i < 11; i++) {
    const t = (i / 11) * Math.PI * 2;
    const k = 0.86 + 0.14 * Math.sin(i * 2.7 + r);
    pts.push(`${(cx + Math.cos(t) * r * 1.12 * k).toFixed(1)},${(cy + Math.sin(t) * r * 0.86 * k).toFixed(1)}`);
  }
  let s = `<polygon points="${pts.join(' ')}" fill="#1c140e" stroke="${a}" stroke-opacity="0.35" stroke-width="1.5"/>`;
  if (cracks) {
    s += `<path d="M${cx - r * 0.7} ${cy - r * 0.1} L${cx - r * 0.25} ${cy - r * 0.32} L${cx + r * 0.1} ${cy - r * 0.05} L${cx + r * 0.55} ${cy - r * 0.42} M${cx - r * 0.25} ${cy - r * 0.32} L${cx - r * 0.18} ${cy + r * 0.4} M${cx + r * 0.1} ${cy - r * 0.05} L${cx + r * 0.42} ${cy + r * 0.36}"
      stroke="${a}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return s;
}
function sparks(n, cx, cy, spread, a, seed = 1) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const t = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const f = t - Math.floor(t);
    const t2 = Math.sin(seed * 4.1 + i * 19.19) * 9631.7;
    const f2 = t2 - Math.floor(t2);
    s += `<circle cx="${(cx + (f - 0.5) * spread).toFixed(1)}" cy="${(cy + (f2 - 0.5) * spread * 0.6).toFixed(1)}" r="${(0.8 + f * 1.6).toFixed(1)}" fill="${a}" opacity="${(0.45 + f2 * 0.5).toFixed(2)}"/>`;
  }
  return s;
}
const card = (x, y, rot, c) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-13" y="-19" width="26" height="38" rx="3" fill="#191019" stroke="${c}" stroke-width="2"/><rect x="-9" y="-15" width="18" height="16" rx="2" fill="${c}" opacity="0.35"/><path d="M-8 6 H8 M-8 10 H5" stroke="${c}" stroke-width="1.6" opacity="0.8"/></g>`;
const house = (x, w, h, a) => `<g><rect x="${x}" y="${130 - h}" width="${w}" height="${h}" fill="${S}"/><polygon points="${x - 3},${130 - h} ${x + w / 2},${118 - h - w * 0.25} ${x + w + 3},${130 - h}" fill="#1a110b"/><rect x="${x + w * 0.2}" y="${136 - h}" width="${w * 0.22}" height="${Math.min(10, h * 0.3)}" fill="${a}" opacity="0.85"/><rect x="${x + w * 0.58}" y="${136 - h}" width="${w * 0.22}" height="${Math.min(10, h * 0.3)}" fill="${a}" opacity="0.6"/></g>`;
const lamp = (x, y, a) => `<path d="M${x} 150 V${y}" stroke="${S}" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="3.2" fill="${a}"/><circle cx="${x}" cy="${y}" r="9" fill="${a}" opacity="0.18"/>`;
const gnome = (x, y, s, a) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="22" rx="17" ry="20" fill="${S}"/><circle cx="0" cy="-4" r="13" fill="${S}"/><path d="M-15 -6 C-15 -24 15 -24 15 -6 Z" fill="${a}"/><rect x="-18" y="-7" width="36" height="4" rx="2" fill="${a}"/><circle cx="0" cy="-14" r="2.6" fill="#fff6cf"/><path d="M-9 0 C-8 14 8 14 9 0 C5 5 -5 5 -9 0Z" fill="#c65e1c"/><path d="M14 14 L27 -6" stroke="${S}" stroke-width="7" stroke-linecap="round"/></g>`;

const SCENES = {
  welcome: (a) => `${boulder(212, 96, 52, a)}${gnome(96, 104, 1.5, '#ffc53a')}${sparks(14, 210, 70, 120, a, 2)}`,
  mining: (a) => `${boulder(176, 98, 58, a)}<g transform="translate(92 74) rotate(-28)"><rect x="-3" y="-6" width="6" height="70" rx="2" fill="#3a2614"/><path d="M-34 -6 C-18 -16 18 -16 34 -6 L30 0 C16 -8 -16 -8 -30 0 Z" fill="#9aa3ad"/></g>${sparks(22, 140, 84, 90, a, 3)}`,
  cards: (a) => `<rect x="118" y="112" width="84" height="40" rx="4" fill="${S}" stroke="#ffd25e" stroke-opacity="0.6"/><path d="M118 112 C122 92 198 92 202 112 Z" fill="#1d130b" stroke="#ffd25e" stroke-opacity="0.6"/>${card(128, 74, -18, '#3fa7ff')}${card(160, 62, 0, a)}${card(192, 74, 18, '#ffb52e')}${sparks(16, 160, 66, 120, '#ffe7a8', 4)}`,
  forge: (a) => `<ellipse cx="160" cy="140" rx="90" ry="16" fill="${a}" opacity="0.12"/><path d="M104 104 H216 L204 118 H180 L188 146 H132 L140 118 H116 Z" fill="${S}" stroke="${a}" stroke-opacity="0.5"/>${card(160, 90, -8, '#c061ff')}${sparks(26, 160, 70, 150, '#ffd27a', 5)}`,
  machines: (a) => `${boulder(244, 92, 46, '#ff9a3c')}<ellipse cx="128" cy="146" rx="46" ry="10" fill="${a}" opacity="0.4"/><rect x="104" y="96" width="48" height="48" rx="5" fill="${S}" stroke="${a}" stroke-opacity="0.6"/><rect x="150" y="110" width="44" height="12" rx="3" fill="#2b2016" stroke="${a}" stroke-opacity="0.6"/><circle cx="128" cy="120" r="9" fill="none" stroke="${a}" stroke-width="2.4"/><circle cx="120" cy="80" r="9" fill="#cfd8e0" opacity="0.18"/><circle cx="132" cy="70" r="12" fill="#cfd8e0" opacity="0.12"/>`,
  tunnels: (a) => [70, 160, 250].map((x, i) => `<path d="M${x - 30} 150 V100 C${x - 30} 72 ${x + 30} 72 ${x + 30} 100 V150 Z" fill="#050302" stroke="#5a3a20" stroke-width="5"/><rect x="${x - 20}" y="64" width="40" height="11" rx="2" fill="#3a2614"/><circle cx="${x + 34}" cy="92" r="3" fill="${a}"/><circle cx="${x + 34}" cy="92" r="10" fill="${a}" opacity="${0.2 + i * 0.05}"/>`).join(''),
  deep: (a) => `<ellipse cx="160" cy="150" rx="140" ry="20" fill="${a}" opacity="0.18"/>${[[70, 132], [118, 142], [222, 136], [262, 128]].map(([x, y]) => `<g><ellipse cx="${x}" cy="${y}" rx="15" ry="8" fill="${S}"/><circle cx="${x + 13}" cy="${y - 2}" r="5" fill="${S}"/><circle cx="${x + 15}" cy="${y - 3}" r="1.4" fill="${a}"/><path d="M${x - 10} ${y + 5} l-5 6 M${x - 2} ${y + 6} l-3 7 M${x + 6} ${y + 6} l2 7" stroke="${S}" stroke-width="2"/></g>`).join('')}<g transform="translate(166 82)"><ellipse cx="0" cy="34" rx="15" ry="26" fill="${S}"/><circle cx="0" cy="0" r="11" fill="${S}"/><path d="M-12 -3 C-12 -17 12 -17 12 -3 Z" fill="#ffc53a"/><path d="M12 22 L42 -14" stroke="#cfd8e0" stroke-width="4" stroke-linecap="round"/></g>`,
  gems: (a) => `<circle cx="120" cy="96" r="42" fill="none" stroke="#5a4636" stroke-width="7"/><circle cx="120" cy="96" r="8" fill="#5a4636"/>${[0, 60, 120].map((r) => `<path d="M120 96 L${(120 + Math.cos((r * Math.PI) / 180) * 40).toFixed(1)} ${(96 + Math.sin((r * Math.PI) / 180) * 40).toFixed(1)}" stroke="#5a4636" stroke-width="3"/>`).join('')}<g transform="translate(222 96)"><polygon points="0,-30 24,-10 16,26 -16,26 -24,-10" fill="${a}" opacity="0.85"/><polygon points="0,-30 9,-10 0,26 -9,-10" fill="#ffffff" opacity="0.35"/><path d="M-24 -10 H24" stroke="#ffffff" stroke-opacity="0.5"/></g>${sparks(24, 170, 90, 170, '#ffe7a8', 7)}`,
  undertown: (a) => `${house(34, 46, 52, a)}${house(96, 54, 70, a)}${house(166, 42, 46, a)}${house(222, 62, 64, a)}${lamp(88, 104, a)}${lamp(212, 110, a)}<rect x="0" y="150" width="320" height="30" fill="#120c08"/><rect x="120" y="146" width="80" height="6" fill="#3a2614"/><circle cx="114" cy="54" r="8" fill="#cfd8e0" opacity="0.1"/><circle cx="120" cy="40" r="11" fill="#cfd8e0" opacity="0.08"/>`,
  rails: (a) => `${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const t = i / 8; const x = 40 + t * 240; const y = 160 - Math.sin(t * Math.PI * 0.9) * 70; return `<rect x="${(x - 12).toFixed(1)}" y="${(y - 2).toFixed(1)}" width="24" height="5" rx="1" fill="#4a3018" transform="rotate(${(-28 + t * 50).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join('')}<path d="M30 156 C110 70 200 70 290 130" stroke="#9aa3ad" stroke-width="3" fill="none"/><path d="M44 166 C120 84 206 84 292 142" stroke="#9aa3ad" stroke-width="3" fill="none"/><g transform="translate(206 74) rotate(16)"><path d="M-26 -14 H26 L20 12 H-20 Z" fill="${S}" stroke="${a}" stroke-opacity="0.7"/><circle cx="-12" cy="14" r="5" fill="#2b2016"/><circle cx="12" cy="14" r="5" fill="#2b2016"/><path d="M-18 -14 l6 -8 l8 6 l8 -9 l6 11" fill="${a}" opacity="0.8"/></g>`,
  ore_market: (a) => `${[['#d9822b', 40], ['#3f7bff', 96], ['#2fd17a', 152]].map(([c, x]) => `<path d="M${x} 112 H${x + 46} L${x + 40} 150 H${x + 6} Z" fill="${S}" stroke="#5a3a20" stroke-width="2"/>${sparks(9, x + 23, 108, 36, c, x)}`).join('')}<rect x="214" y="44" width="82" height="66" rx="3" fill="#18221a" stroke="#5a3a20" stroke-width="4"/><path d="M224 96 L240 80 L254 88 L272 60 L286 66" stroke="${a}" stroke-width="2.6" fill="none"/><path d="M272 60 l6 -2 l-1 6" stroke="${a}" stroke-width="2.6" fill="none"/>`,
  contracts: (a) => `<rect x="70" y="34" width="180" height="114" rx="4" fill="#5a3a22" stroke="#2b1a0e" stroke-width="5"/>${[[86, 46, -4], [140, 50, 3], [196, 44, -2], [100, 98, 2], [168, 96, -3]].map(([x, y, r]) => `<g transform="rotate(${r} ${x + 20} ${y + 20})"><rect x="${x}" y="${y}" width="42" height="40" fill="#efe2c4"/><path d="M${x + 6} ${y + 10} H${x + 34} M${x + 6} ${y + 18} H${x + 30} M${x + 6} ${y + 26} H${x + 32}" stroke="#8a7458" stroke-width="2"/><circle cx="${x + 32}" cy="${y + 34}" r="4.5" fill="#b8282e"/></g>`).join('')}${lamp(276, 70, a)}`,
  crew: (a) => [['#a9b4bf', 60, 'hat'], ['#3fa7ff', 112, 'cap'], ['#c061ff', 164, 'loupe'], ['#ffb52e', 216, 'top'], ['#6ee39a', 268, 'helm']].map(([c, x, h], i) => `<g><ellipse cx="${x}" cy="${156 - (i % 2) * 6}" rx="24" ry="30" fill="${S}" stroke="${c}" stroke-opacity="0.55" stroke-width="2"/><circle cx="${x}" cy="${108 - (i % 2) * 6}" r="16" fill="${S}" stroke="${c}" stroke-opacity="0.55" stroke-width="2"/>${h === 'hat' ? `<path d="M${x - 17} ${103 - (i % 2) * 6} C${x - 16} ${84 - (i % 2) * 6} ${x + 16} ${84 - (i % 2) * 6} ${x + 17} ${103 - (i % 2) * 6} Z" fill="${c}"/>` : h === 'top' ? `<rect x="${x - 11}" y="${80 - (i % 2) * 6}" width="22" height="18" fill="${c}"/>` : `<path d="M${x - 16} ${102 - (i % 2) * 6} H${x + 16}" stroke="${c}" stroke-width="4"/>`}</g>`).join(''),
  capsules: (a) => `<circle cx="160" cy="78" r="44" fill="#0c1418" stroke="#c9963a" stroke-width="4"/>${[['#a9b4bf', 140, 92], ['#3fa7ff', 166, 100], ['#c061ff', 178, 76], ['#ffb52e', 150, 64], ['#a9b4bf', 186, 96], ['#3fa7ff', 134, 70]].map(([c, x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${c}" opacity="0.85"/>`).join('')}<path d="M126 118 H194 L202 156 H118 Z" fill="${S}" stroke="#c9963a" stroke-width="3"/><circle cx="160" cy="136" r="7" fill="#c9963a"/><circle cx="246" cy="122" r="16" fill="${a}"/><circle cx="246" cy="122" r="34" fill="${a}" opacity="0.2"/>${sparks(18, 246, 118, 90, '#fff3c4', 9)}`,
};

/** Placeholder scene SVG for a chapter picture. */
export function illustrationSVG(id) {
  const a = illustrationAccent(id);
  const g = nid('il');
  const fg = (SCENES[id] || SCENES.welcome)(a);
  return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
  <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22170f"/><stop offset="0.7" stop-color="#120c08"/><stop offset="1" stop-color="#080504"/></linearGradient>
  <radialGradient id="${g}g" cx="55%" cy="45%" r="60%"><stop offset="0" stop-color="${a}" stop-opacity="0.38"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="320" height="180" fill="url(#${g}b)"/>
<path d="M0 0 H320 V22 C270 36 230 14 180 28 C130 40 80 16 0 30 Z" fill="#0a0705"/>
<path d="M0 150 C60 144 120 156 180 148 C240 142 290 152 320 146 V180 H0 Z" fill="#0d0907"/>
<rect width="320" height="180" fill="url(#${g}g)"/>
${fg}
<circle cx="28" cy="40" r="2" fill="#5ee0ff" opacity="0.6"/><circle cx="296" cy="58" r="2.4" fill="#c061ff" opacity="0.55"/><circle cx="302" cy="30" r="1.4" fill="#5ee0ff" opacity="0.6"/>
</svg>`;
}

/** A chapter picture element (16:9). The real image replaces the placeholder when it exists. */
export function illustration(ctx, id, { className = '' } = {}) {
  artStyle();
  const box = el(`div.bv-illus${className ? `.${className}` : ''}`, { style: { '--ia': illustrationAccent(id) }, html: illustrationSVG(id) });
  swapImage(ctx, 'tutorial', id, box);
  return box;
}
