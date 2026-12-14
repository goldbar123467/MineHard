// BEDROCK VAULT — contract client portraits. OWNER: business agent.
// Uses assets/portraits/<clientId>.(webp|png|jpg) when it exists (docs/IMAGEGEN.md); until then a drawn bust
// placeholder with the client's colours, a little prop (hat, apron, lorgnette…) and their initials.

import { CLIENTS } from '../core/data.js';

const LOOK = {
  mayor_bellwether: { bg: '#5a3d16', glow: '#ffcf6a', coat: '#4b2f6e', skin: '#f0c49a', hair: '#e8e2d8', prop: 'tophat' },
  hilda_smith:      { bg: '#5a2412', glow: '#ff8a3c', coat: '#6a4428', skin: '#d99a74', hair: '#c4462a', prop: 'apron' },
  quartermaster:    { bg: '#1c3248', glow: '#7fb8ff', coat: '#22344f', skin: '#e2b08a', hair: '#3a2a20', prop: 'cap' },
  lady_vex:         { bg: '#3a1650', glow: '#d48bff', coat: '#6a2a8a', skin: '#f2d0bc', hair: '#22142a', prop: 'bun' },
  baron_ashcombe:   { bg: '#30302e', glow: '#d8d2c4', coat: '#4a4a48', skin: '#e8b898', hair: '#9a968e', prop: 'moustache' },
  mara:             { bg: '#3e1a34', glow: '#ff7ac8', coat: '#2f7f86', skin: '#e8b896', hair: '#8a2f1c', prop: 'loupe' },
};

export function initials(id) {
  const name = CLIENTS[id]?.name || id;
  const words = name.replace(/^(The|Lady|Baron|Mayor)\s+/, '').split(/\s+/).filter((w) => /^[A-Z]/.test(w));
  const first = (CLIENTS[id]?.name || '?')[0];
  return (words.length >= 2 ? words[0][0] + words[1][0] : first + (words[0]?.[0] && words[0][0] !== first ? words[0][0] : '')).toUpperCase().slice(0, 2);
}

export function placeholderSVG(id) {
  const L = LOOK[id] || { bg: '#3a2e22', glow: '#ffb347', coat: '#4a3a2a', skin: '#e0b090', hair: '#4a3020', prop: '' };
  const ini = initials(id);
  const props = {
    tophat: `<rect x="21" y="2" width="22" height="15" rx="2" fill="#1a1414"/><rect x="16" y="15" width="32" height="4" rx="2" fill="#1a1414"/><rect x="21" y="12" width="22" height="3" fill="#b8862a"/>
      <path d="M24 50l8 7 8-7" stroke="#ffd25e" stroke-width="2" fill="none"/><circle cx="32" cy="58" r="3" fill="#ffd25e"/>
      <path d="M19 30q-2 8 3 10M45 30q2 8-3 10" stroke="${L.hair}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    apron: `<path d="M22 47h20v17H22z" fill="#8a5a34"/><path d="M22 47l-4-3M42 47l4-3" stroke="#8a5a34" stroke-width="2"/>
      <path d="M20 21c1-9 6-13 12-13s11 4 12 13c-3-3-7-5-12-5s-9 2-12 5z" fill="${L.hair}"/><path d="M41 12q8-2 9 6" stroke="${L.hair}" stroke-width="4" fill="none"/>
      <path d="M27 36q2 1 3 0" stroke="#5a3a2a" stroke-width="1.2" fill="none"/><circle cx="25" cy="33" r="1.2" fill="#3a2a24" opacity="0.4"/>`,
    cap: `<path d="M18 18q14-10 28 0v4H18z" fill="#22344f"/><rect x="16" y="20" width="32" height="3" rx="1.5" fill="#141e2e"/><circle cx="32" cy="15" r="2.2" fill="#ffd25e"/>
      <path d="M24 46l2 10M40 46l-2 10" stroke="#ffd25e" stroke-width="1.5"/><path d="M27 52l5 3 5-3" stroke="#e8e2d8" stroke-width="2" fill="none"/>`,
    bun: `<circle cx="32" cy="9" r="6" fill="${L.hair}"/><path d="M20 24c0-10 6-14 12-14s12 4 12 14c-3-5-7-7-12-7s-9 2-12 7z" fill="${L.hair}"/>
      <circle cx="26" cy="29" r="4" fill="none" stroke="#ffd25e" stroke-width="1.4"/><path d="M22 31l-5 9" stroke="#ffd25e" stroke-width="1.2"/>
      <circle cx="32" cy="50" r="2.4" fill="#c061ff"/><path d="M26 48q6 4 12 0" stroke="#e8e2d8" stroke-width="1.4" fill="none"/>`,
    moustache: `<path d="M20 22c1-8 6-12 12-12s11 4 12 12c-3-3-7-4-12-4s-9 1-12 4z" fill="${L.hair}"/>
      <path d="M23 36q4-4 9-1q5-3 9 1q-4 2-9 0q-5 2-9 0z" fill="${L.hair}"/><path d="M38 50h6v6h-6z" fill="#b8862a"/><path d="M41 50v-3" stroke="#b8862a" stroke-width="1"/>
      <path d="M26 44l6 6 6-6" fill="#8a8680"/>`,
    loupe: `<path d="M19 26c0-10 6-15 13-15s13 5 13 15c-3-6-8-8-13-8s-10 2-13 8z" fill="${L.hair}"/><circle cx="32" cy="11" r="5" fill="${L.hair}"/>
      <circle cx="26" cy="29" r="4.6" fill="#1e1a18"/><circle cx="26" cy="29" r="3.2" fill="#7fd4ff"/><path d="M22 48h20v16H22z" fill="#7a4a2a"/>`,
  };
  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="pg-${id}" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="${L.glow}" stop-opacity="0.55"/><stop offset="0.55" stop-color="${L.bg}"/><stop offset="1" stop-color="#120e0c"/></radialGradient></defs>
  <rect width="64" height="64" fill="url(#pg-${id})"/>
  <path d="M6 64c2-13 12-20 26-20s24 7 26 20z" fill="${L.coat}"/>
  <rect x="28" y="38" width="8" height="8" fill="${L.skin}"/>
  <circle cx="32" cy="29" r="12" fill="${L.skin}"/>
  <circle cx="27.5" cy="29" r="1.5" fill="#1a1210"/><circle cx="36.5" cy="29" r="1.5" fill="#1a1210"/>
  <circle cx="25" cy="33.5" r="2" fill="#ff8a7a" opacity="0.35"/><circle cx="39" cy="33.5" r="2" fill="#ff8a7a" opacity="0.35"/>
  <path d="M28.5 35.5q3.5 2.5 7 0" stroke="#7a3a2a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  ${props[L.prop] || ''}
  <g transform="translate(46 46)"><circle r="9" fill="#120e0c" stroke="${L.glow}" stroke-width="1.5"/>
  <text y="3.4" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="9" fill="${L.glow}">${ini}</text></g>
</svg>`;
}

const urlCache = new Map(); // id → url | null (resolved)

/** A portrait element: the placeholder now, the real picture as soon as it loads (if it exists). */
export function portraitEl(ctx, id, size = 64) {
  const box = document.createElement('div');
  box.className = 'bvb-pt';
  box.style.width = box.style.height = `${size}px`;
  box.style.setProperty('--pc', (LOOK[id] || {}).glow || '#ffb347');
  const showImg = (url) => { const img = new Image(); img.alt = CLIENTS[id]?.name || id; img.src = url; box.replaceChildren(img); };
  const known = urlCache.get(id);
  if (known) { showImg(known); return box; }
  box.innerHTML = placeholderSVG(id);
  if (known === null) return box;
  const p = ctx.assets?.image?.('portraits', id);
  if (p && typeof p.then === 'function') {
    p.then((img) => { urlCache.set(id, img?.src || null); if (img?.src) showImg(img.src); }).catch(() => urlCache.set(id, null));
  } else urlCache.set(id, null);
  return box;
}
