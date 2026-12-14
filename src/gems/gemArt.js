// BEDROCK VAULT — gem visuals: DOM icons (faceted SVG) + 3D gem models. OWNER: gems agent.
//
//   gemIcon(id, { polished, size = 48, count, dim, tag = true, title }) → HTMLElement (.bv-gem)
//        Faceted SVG tinted by GEMS[id].color. Raw = rough crystals in a rock; polished = top view of its cut
//        (round / oval / pear / emerald / marquise) with a sparkle. Border = rarity color. count > 1 → ×n badge.
//   gemSVG(id, polished) → SVG markup string (cached)
//   rarityChip(rarity) → small colored label element
//   createGemModel(ctx, id, { polished }) → THREE.Group (procedural faceted gem; swapped for the Blender model
//        gem_raw / gem_cut_<cut> when it exists, then tinted: Emissive_Gem materials — or every material — get the
//        gem's color). Sizes follow tools/blender/spec.py (cuts ~0.1 m, raw ~0.14 m); scale the group as needed.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GEMS, RARITIES } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';

// ---------------------------------------------------------------------------------------------- color helpers
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbToHex([r, g, b]) { return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`; }
/** k > 0 mixes toward white, k < 0 toward black (|k| ≤ 1). */
export function shade(hex, k) {
  const c = hexToRgb(hex);
  return rgbToHex(k >= 0 ? c.map((v) => v + (255 - v) * k) : c.map((v) => v * (1 + k)));
}
function mix(a, b, t) { const x = hexToRgb(a), y = hexToRgb(b); return rgbToHex(x.map((v, i) => v + (y[i] - v) * t)); }
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------------------------------------------------------------------------------------------- cut outlines
/** Top-view outline of a cut in unit space (x right, y down, fits in [-1, 1]). */
export function cutOutline(cut, n = 16) {
  if (cut === 'emerald') {
    const w = 0.68, h = 1, c = 0.24;
    return [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];
  }
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const s = Math.sin(t);
    if (cut === 'oval') pts.push([0.72 * s, -Math.cos(t)]);
    else if (cut === 'pear') pts.push([0.97 * s * Math.sin(t / 2), -Math.cos(t) * 0.98 + 0.02]);
    else if (cut === 'marquise') pts.push([0.62 * s * Math.abs(s), -Math.cos(t)]);
    else pts.push([s, -Math.cos(t)]);
  }
  return pts;
}

// ---------------------------------------------------------------------------------------------- SVG
const LIGHT = [-0.55, -0.83]; // light from the top-left (SVG y down)
const svgCache = new Map();
const f1 = (v) => Math.round(v * 10) / 10;
const poly = (pts, fill, extra = '') => `<polygon points="${pts.map(([x, y]) => `${f1(x)},${f1(y)}`).join(' ')}" fill="${fill}" ${extra}/>`;
function lit(cx, cy) { const l = Math.hypot(cx, cy) || 1; return (cx / l) * LIGHT[0] + (cy / l) * LIGHT[1]; }
function sparkle(x, y, r, op = 0.95) {
  return `<path d="M${f1(x)},${f1(y - r)} Q${f1(x)},${f1(y)} ${f1(x + r)},${f1(y)} Q${f1(x)},${f1(y)} ${f1(x)},${f1(y + r)} Q${f1(x)},${f1(y)} ${f1(x - r)},${f1(y)} Q${f1(x)},${f1(y)} ${f1(x)},${f1(y - r)}Z" fill="#fff" opacity="${op}"/>`;
}

function polishedSVG(id) {
  const g = GEMS[id];
  const c = g.color;
  const CX = 32, CY = 32.5, R = 25.5;
  const P = (p, s = 1) => [CX + p[0] * R * s, CY + p[1] * R * s];
  const out = cutOutline(g.cut);
  const edge = `stroke="${shade(c, 0.55)}" stroke-width="0.5" stroke-opacity="0.55" stroke-linejoin="round"`;
  let s = '';
  // soft halo
  s += `<ellipse cx="${CX}" cy="${CY + 1}" rx="${R * 1.02}" ry="${R * 1.02}" fill="${c}" opacity="0.18"/>`;
  if (g.cut === 'emerald') {
    const rings = [1, 0.8, 0.6].map((k) => out.map((p) => P(p, k)));
    for (let j = 0; j < out.length; j++) {
      const j1 = (j + 1) % out.length;
      const mx = (out[j][0] + out[j1][0]) / 2, my = (out[j][1] + out[j1][1]) / 2;
      const b = lit(mx, my);
      s += poly([rings[0][j], rings[0][j1], rings[1][j1], rings[1][j]], shade(c, b * 0.55 - 0.08), edge);
      s += poly([rings[1][j], rings[1][j1], rings[2][j1], rings[2][j]], shade(c, b * 0.4 + 0.08), edge);
    }
    s += poly(rings[2], shade(c, 0.3), edge);
    const t = out.map((p) => P(p, 0.38));
    s += poly(t, shade(c, 0.42), `${edge} opacity="0.7"`);
    s += `<line x1="${f1(rings[2][0][0])}" y1="${f1(rings[2][0][1])}" x2="${f1(rings[2][4][0])}" y2="${f1(rings[2][4][1])}" stroke="#fff" stroke-opacity="0.18" stroke-width="1"/>`;
  } else {
    const A = out.map((p) => P(p));
    const B = [];
    for (let k = 0; k < out.length / 2; k++) B.push(P(out[2 * k], 0.56));
    const nk = B.length;
    for (let k = 0; k < nk; k++) {
      const a0 = A[2 * k], a1 = A[2 * k + 1], a2 = A[(2 * k + 2) % A.length], b0 = B[k], b1 = B[(k + 1) % nk];
      const L = (pts) => lit(pts.reduce((a, p) => a + p[0], 0) / pts.length - CX, pts.reduce((a, p) => a + p[1], 0) / pts.length - CY);
      s += poly([a0, a1, b0], shade(c, L([a0, a1, b0]) * 0.55 + 0.06), edge);
      s += poly([a1, a2, b1], shade(c, L([a1, a2, b1]) * 0.55 - 0.1), edge);
      s += poly([b0, a1, b1], shade(c, L([b0, a1, b1]) * 0.35 + 0.16), edge);
    }
    s += poly(B, shade(c, 0.3), edge);
    // star facets on the table
    const T = out.filter((_, i) => i % 2 === 0).map((p) => P(p, 0.32));
    for (let k = 0; k < nk; k++) {
      const t0 = T[k], t1 = T[(k + 1) % nk];
      s += poly([B[k], B[(k + 1) % nk], t1, t0], shade(c, lit((B[k][0] + B[(k + 1) % nk][0]) / 2 - CX, (B[k][1] + B[(k + 1) % nk][1]) / 2 - CY) * 0.25 + 0.3), `${edge} opacity="0.8"`);
    }
    s += poly(T, shade(c, 0.48), edge);
  }
  // outline + reflections
  s += poly(out.map((p) => P(p)), 'none', `stroke="${shade(c, -0.6)}" stroke-width="1.3" stroke-linejoin="round"`);
  s += `<path d="M${f1(CX - R * 0.55)},${f1(CY - R * 0.15)} L${f1(CX - R * 0.15)},${f1(CY - R * 0.55)}" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity="0.55"/>`;
  s += sparkle(CX - R * 0.34, CY - R * 0.38, 6.5);
  s += sparkle(CX + R * 0.42, CY + R * 0.3, 3, 0.7);
  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}

const RAW_LAYOUTS = [
  [{ x: 22, a: -26, w: 10, L: 15 }, { x: 43, a: 28, w: 9, L: 13 }, { x: 32, a: 4, w: 14, L: 24 }],
  [{ x: 40, a: 20, w: 12, L: 20 }, { x: 21, a: -14, w: 12, L: 22 }, { x: 31, a: -2, w: 8, L: 12 }],
  [{ x: 24, a: -32, w: 8, L: 12 }, { x: 42, a: 16, w: 11, L: 18 }, { x: 31, a: -8, w: 13, L: 25 }],
];
function rawSVG(id) {
  const g = GEMS[id];
  const c = mix(g.color, '#8c857c', 0.22); // a little cloudier than the polished stone
  const lay = RAW_LAYOUTS[hash(id) % RAW_LAYOUTS.length];
  let s = '';
  const baseY = 47;
  for (const k of lay) {
    const a = (k.a * Math.PI) / 180;
    const d = [Math.sin(a), -Math.cos(a)], n = [Math.cos(a), Math.sin(a)];
    const at = (u, v) => [k.x + n[0] * u + d[0] * v, baseY + n[1] * u + d[1] * v];
    const bl = at(-k.w / 2, 0), bm = at(k.w * 0.08, 0), br = at(k.w / 2, 0);
    const tl = at(-k.w / 2, k.L), tm = at(k.w * 0.08, k.L), tr = at(k.w / 2, k.L);
    const apex = at(0, k.L + k.w * 0.75);
    s += poly([bl, bm, tm, tl], shade(c, -0.38));
    s += poly([bm, br, tr, tm], shade(c, 0.02));
    s += poly([tl, tm, apex], shade(c, 0.28));
    s += poly([tm, tr, apex], shade(c, 0.5));
    s += `<line x1="${f1(bm[0])}" y1="${f1(bm[1])}" x2="${f1(tm[0])}" y2="${f1(tm[1])}" stroke="${shade(c, 0.6)}" stroke-width="0.8" opacity="0.7"/>`;
    s += poly([bl, br, tr, apex, tl], 'none', `stroke="${shade(c, -0.65)}" stroke-width="1" stroke-linejoin="round"`);
    // frosted, uneven surface
    s += poly([at(-k.w * 0.3, k.L * 0.25), at(k.w * 0.05, k.L * 0.35), at(-k.w * 0.15, k.L * 0.7)], '#ffffff', 'opacity="0.13"');
  }
  // the host rock the crystals grow out of
  const rock = [[9, 52], [13, 45], [21, 43], [28, 46], [36, 42], [45, 44], [52, 46], [56, 52], [51, 58], [37, 60], [22, 60], [12, 58]];
  s += poly(rock, '#3d342d', 'stroke="#191411" stroke-width="1.2" stroke-linejoin="round"');
  s += poly([[13, 45], [21, 43], [28, 46], [36, 42], [45, 44], [52, 46], [46, 50], [33, 49], [20, 50]], '#5d5046');
  s += `<circle cx="20" cy="54" r="1.4" fill="#211b17"/><circle cx="41" cy="55" r="1.1" fill="#211b17"/><circle cx="31" cy="53" r="0.9" fill="#8a7a6a" opacity="0.6"/>`;
  return `<svg viewBox="5 8 54 54" xmlns="http://www.w3.org/2000/svg">${s}</svg>`; // cropped: the cluster fills the frame
}

export function gemSVG(id, polished) {
  const key = `${id}|${polished ? 1 : 0}`;
  if (!svgCache.has(key)) svgCache.set(key, GEMS[id] ? (polished ? polishedSVG(id) : rawSVG(id)) : '');
  return svgCache.get(key);
}

// ---------------------------------------------------------------------------------------------- DOM icon
export const GEM_CSS = `
.bv-gem { --gs: 48px; position: relative; width: var(--gs); height: var(--gs); flex: none; border-radius: 22%; box-sizing: border-box;
  border: 2px solid var(--rc); background: radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--gc) 26%, transparent), rgba(8,7,6,0.9) 74%); }
.bv-gem > svg { position: absolute; left: 7%; top: 7%; width: 86%; height: 86%; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.75)); }
.bv-gem.polished { box-shadow: 0 0 10px color-mix(in srgb, var(--gc) 42%, transparent), inset 0 0 10px color-mix(in srgb, var(--gc) 22%, transparent); }
.bv-gem.polished > svg { filter: drop-shadow(0 0 3px color-mix(in srgb, var(--gc) 75%, transparent)); }
.bv-gem.raw { background: radial-gradient(circle at 50% 72%, rgba(98,80,64,0.55), rgba(10,8,7,0.92) 76%); border-color: color-mix(in srgb, var(--rc) 80%, #000); }
.bv-gem.r-legendary { box-shadow: 0 0 0 1px rgba(255,181,46,0.45), 0 0 14px rgba(255,181,46,0.4); }
.bv-gem.polished.r-legendary { box-shadow: 0 0 0 1px rgba(255,181,46,0.5), 0 0 16px color-mix(in srgb, var(--gc) 60%, transparent); }
.bv-gem .tg { position: absolute; left: -3px; top: -6px; font: 800 8px/1 var(--bv-font); letter-spacing: 0.08em; padding: 2px 4px; border-radius: 3px;
  background: #1a1512; color: var(--bv-muted); border: 1px solid rgba(255,255,255,0.18); text-transform: uppercase; }
.bv-gem.polished .tg { color: #fff; background: color-mix(in srgb, var(--gc) 45%, #120e0c); border-color: color-mix(in srgb, var(--gc) 70%, #fff); }
.bv-gem .n { position: absolute; right: -6px; bottom: -6px; min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 9px;
  font: 800 11px/18px var(--bv-font); text-align: center; color: #120e0c; background: var(--bv-text); box-shadow: 0 1px 3px rgba(0,0,0,0.7); }
.bv-gem.dim { opacity: 0.32; filter: grayscale(0.75); }
.bv-gem.sm .tg { display: none; }
.bv-rchip { display: inline-block; font-size: 10px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; padding: 1px 6px; border-radius: 3px;
  color: var(--rc); border: 1px solid color-mix(in srgb, var(--rc) 55%, transparent); background: color-mix(in srgb, var(--rc) 12%, transparent); }
`;
let styled = false;
export function ensureGemStyle() { if (!styled) { styled = true; injectStyle('gem-art', GEM_CSS); } }

export function gemIcon(id, { polished = false, size = 48, count, dim = false, tag = true, title } = {}) {
  ensureGemStyle();
  const g = GEMS[id];
  const rar = g?.rarity || 'common';
  const node = el(`div.bv-gem.${polished ? 'polished' : 'raw'}.r-${rar}${size < 36 ? '.sm' : ''}${dim ? '.dim' : ''}`, {
    style: { '--gs': `${size}px`, '--gc': g?.color || '#888', '--rc': RARITIES[rar]?.color || '#888' },
    title: title ?? (g ? `${polished ? 'Polished' : 'Raw'} ${g.name} · ${RARITIES[rar].name}` : id),
    dataset: { gem: id, polished: polished ? '1' : '0' },
  });
  node.innerHTML = gemSVG(id, polished);
  if (tag && size >= 36) node.appendChild(el('span.tg', polished ? '✦ cut' : 'raw'));
  if (count != null && count > 1) node.appendChild(el('span.n', `×${count}`));
  return node;
}

export function rarityChip(rarity) {
  ensureGemStyle();
  return el('span.bv-rchip', { style: { '--rc': RARITIES[rarity]?.color || '#888' } }, RARITIES[rarity]?.name || rarity);
}

// ---------------------------------------------------------------------------------------------- 3D
const geoCache = new Map();
const matCache = new Map();
/** Size (half extents, m) per cut — matches tools/blender/spec.py. */
const CUT_SIZE = { round: [0.05, 0.05], oval: [0.04, 0.06], pear: [0.04, 0.065], emerald: [0.045, 0.06], marquise: [0.035, 0.07] };

function polishedGeometry(cut) {
  const key = `cut:${cut}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const out = cutOutline(cut);
  const [sx, sz] = CUT_SIZE[cut] || CUT_SIZE.round;
  // unit outline: x → x, y(down) → z (front +z gets the outline's bottom; the pear's point faces −z)
  const ring = (k, y) => out.map(([x, z]) => new THREE.Vector3(x * sx * k, y, z * sz * k));
  const crownH = 0.026, pavD = 0.046, gy = 0.012;
  const girdleTop = ring(1, gy + 0.004), girdleBot = ring(1, gy - 0.004);
  const table = ring(cut === 'emerald' ? 0.6 : 0.56, gy + crownH);
  const mid = cut === 'emerald' ? ring(0.8, gy + crownH * 0.55) : null;
  const keel = cut === 'emerald' ? ring(0.22, gy - pavD * 0.85) : null;
  const culet = new THREE.Vector3(0, gy - pavD, 0);
  const tableC = new THREE.Vector3(0, gy + crownH, 0);
  const pos = [];
  const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const n = out.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // crown (fixWinding below makes every face point outward)
    if (mid) { quad(girdleTop[i], mid[i], mid[j], girdleTop[j]); quad(mid[i], table[i], table[j], mid[j]); tri(table[i], tableC, table[j]); }
    else if (i % 2 === 0) {
      // two girdle facets + one star facet per table edge (brilliant-ish); the table is an n/2-gon
      const t0 = table[i], t1 = table[(i + 2) % n];
      tri(girdleTop[i], t0, girdleTop[j]);
      tri(girdleTop[j], t0, t1);
      tri(girdleTop[j], t1, girdleTop[(i + 2) % n]);
      tri(t0, tableC, t1);
    }
    // girdle band
    quad(girdleBot[i], girdleTop[i], girdleTop[j], girdleBot[j]);
    // pavilion
    if (keel) { quad(girdleBot[j], keel[j], keel[i], girdleBot[i]); tri(keel[j], culet, keel[i]); }
    else tri(girdleBot[j], culet, girdleBot[i]);
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo = fixWinding(geo);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geoCache.set(key, geo);
  return geo;
}

/** Make every triangle face away from the gem's center (robust against outline direction). */
function fixWinding(geo) {
  const p = geo.attributes.position;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nrm = new THREE.Vector3(), cen = new THREE.Vector3();
  const center = new THREE.Vector3(0, 0.005, 0);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    nrm.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b));
    cen.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(center);
    if (nrm.dot(cen) < 0) { p.setXYZ(i + 1, c.x, c.y, c.z); p.setXYZ(i + 2, b.x, b.y, b.z); }
  }
  p.needsUpdate = true;
  return geo;
}

function rawGeometry(id) {
  const variant = hash(id) % 3;
  const key = `raw:${variant}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const parts = [];
  const specs = [
    [[0, 0, 0, 0.034, 0.1, 0, 0.05], [0.035, -0.01, 0.02, 0.024, 0.07, 0.5, -0.45], [-0.035, -0.012, -0.012, 0.022, 0.06, -0.4, 0.5]],
    [[0.01, 0, 0.005, 0.03, 0.09, 0.15, 0.1], [-0.03, -0.01, 0.025, 0.026, 0.075, -0.55, -0.3], [0.03, -0.012, -0.03, 0.02, 0.055, 0.3, 0.6]],
    [[-0.008, 0, 0, 0.036, 0.085, -0.1, -0.08], [0.04, -0.012, 0, 0.022, 0.06, 0, -0.6], [-0.02, -0.012, -0.035, 0.02, 0.07, 0.6, 0.2]],
  ][variant];
  for (const [x, y, z, r, h, rx, rz] of specs) {
    const body = new THREE.CylinderGeometry(r * 0.92, r, h, 6);
    const tip = new THREE.ConeGeometry(r * 0.92, r * 1.3, 6);
    tip.translate(0, h / 2 + r * 0.65, 0);
    const m = mergeGeometries([body.toNonIndexed(), tip.toNonIndexed()]);
    m.translate(0, h / 2 - 0.045, 0);
    m.rotateX(rx); m.rotateZ(rz);
    m.translate(x, y, z);
    parts.push(m);
  }
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  geoCache.set(key, geo);
  return geo;
}
const rockGeo = () => {
  if (!geoCache.has('rawRock')) {
    const g = new THREE.DodecahedronGeometry(0.06, 0);
    g.scale(1.25, 0.45, 1.05); g.translate(0, -0.05, 0);
    geoCache.set('rawRock', g);
  }
  return geoCache.get('rawRock');
};

export function gemMaterial(id, polished) {
  const key = `${id}|${polished ? 1 : 0}`;
  if (!matCache.has(key)) {
    const c = GEMS[id]?.color || '#ffffff';
    matCache.set(key, new THREE.MeshStandardMaterial({
      name: 'Emissive_Gem', color: polished ? c : mix(c, '#8c857c', 0.2), emissive: c,
      emissiveIntensity: polished ? 0.38 : 0.16, metalness: polished ? 0.25 : 0.05, roughness: polished ? 0.1 : 0.55, flatShading: true,
    }));
  }
  return matCache.get(key);
}
let rockMat = null;
const getRockMat = () => (rockMat ||= new THREE.MeshStandardMaterial({ name: 'GemRock', color: '#4a3f36', roughness: 0.95, flatShading: true }));

/** Recolor a swapped-in Blender gem: Emissive_Gem materials (or every material when there are none). */
export function tintGemModel(root, id, polished) {
  const c = GEMS[id]?.color || '#ffffff';
  const mats = [];
  root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && !mats.includes(m)) mats.push(m); });
  const named = mats.filter((m) => /^Emissive_Gem/.test(m.name || ''));
  const targets = new Set(named.length ? named : mats);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const swap = (m) => {
      if (!targets.has(m)) return m;
      const key = `glb:${m.uuid}|${id}|${polished ? 1 : 0}`;
      if (!matCache.has(key)) {
        const k = m.clone();
        k.color?.set?.(polished ? c : mix(c, '#8c857c', 0.2));
        if (k.emissive) { k.emissive.set(c); k.emissiveIntensity = Math.max(k.emissiveIntensity || 0, polished ? 0.5 : 0.18); }
        matCache.set(key, k);
      }
      return matCache.get(key);
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
}

export function createGemModel(ctx, id, { polished = false } = {}) {
  const holder = new THREE.Group();
  holder.name = `gem-${id}-${polished ? 'cut' : 'raw'}`;
  if (!GEMS[id]) return holder;
  if (polished) {
    holder.add(new THREE.Mesh(polishedGeometry(GEMS[id].cut), gemMaterial(id, true)));
  } else {
    holder.add(new THREE.Mesh(rawGeometry(id), gemMaterial(id, false)));
    holder.add(new THREE.Mesh(rockGeo(), getRockMat()));
  }
  const name = polished ? `gem_cut_${GEMS[id].cut}` : 'gem_raw';
  ctx?.assets?.swapIn?.(name, holder)?.then?.((ok) => { if (ok) tintGemModel(holder, id, polished); })?.catch?.(() => {});
  return holder;
}
