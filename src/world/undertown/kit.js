// BEDROCK VAULT — Undertown modelling kit: a handful of shared, VERTEX-COLOURED materials (paint, metal, wood, timber,
// stone, roof, cloth, glow, signs) and a part accumulator that merges every part of a model per material. Because the
// colour lives in the vertices, all painted parts of every building share ONE material (and one draw call once the
// static batch merges them) on every graphics tier — not only on the Lambert tiers. OWNER: undertown agent.
//
//   townMats()                → { paint, metal, wood, timber, stone, roof, cloth, glow, sign, yard, cobble, water, pit }
//   new Parts()               .box(mat, w, h, d, x, y, z, color, opts) · .cyl(...) · .add(mat, geo, matrix, color, opts)
//                             .build(parent) → merges per material into meshes under `parent`
//   T(x, y, z, rx, ry, rz, s) / TS(x, y, z, sx, sy, sz, rx, ry, rz)   matrices
//   HDR(hex, k)               colour × k (vertex colours > 1 bloom on the glow material)

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { woodTextures, fieldstoneTextures } from '../tex.js';
import { signAtlas, yardTexture, cobbleTexture, shingleTexture, waterTexture } from './textures.js';

export const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
export const TS = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
export const HDR = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

let mats = null;
/** Shared materials (created once). `names` labels the sign atlas building slots. */
export function townMats(names) {
  if (mats) return mats;
  const plank = woodTextures('plank'), timber = woodTextures('timber'), stone = fieldstoneTextures();
  const atlas = signAtlas(names);
  const water = waterTexture();
  mats = {
    atlas,
    paint: new THREE.MeshStandardMaterial({ name: 'TownPaint', vertexColors: true, roughness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ name: 'TownMetal', vertexColors: true, metalness: 0.6, roughness: 0.42 }),
    wood: new THREE.MeshStandardMaterial({ name: 'TownWood', vertexColors: true, map: plank.map, normalMap: plank.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.82 }),
    timber: new THREE.MeshStandardMaterial({ name: 'TownTimber', vertexColors: true, map: timber.map, normalMap: timber.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.86 }),
    stone: new THREE.MeshStandardMaterial({ name: 'TownStone', vertexColors: true, map: stone.map, normalMap: stone.normalMap, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.92 }),
    roof: new THREE.MeshStandardMaterial({ name: 'TownRoof', vertexColors: true, map: shingleTexture(), roughness: 0.85 }),
    cloth: new THREE.MeshStandardMaterial({ name: 'TownCloth', vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    // everything that glows (windows, lamp glass, bulbs, crystals, mushroom caps): unlit, HDR vertex colours → bloom
    glow: new THREE.MeshBasicMaterial({ name: 'TownGlow', vertexColors: true }),
    sign: new THREE.MeshStandardMaterial({ name: 'TownSigns', map: atlas.texture, emissiveMap: atlas.texture, emissive: '#ffe6c0', emissiveIntensity: 0.42, roughness: 0.78 }),
    yard: new THREE.MeshStandardMaterial({ name: 'TownYard', vertexColors: true, map: yardTexture(), roughness: 0.96 }),
    cobble: new THREE.MeshStandardMaterial({ name: 'TownCobble', vertexColors: true, map: cobbleTexture(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    water: new THREE.MeshStandardMaterial({ name: 'TownWater', map: water, color: '#9ad8d0', emissive: '#1f7a74', emissiveMap: water, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.1 }),
    pit: new THREE.MeshBasicMaterial({ name: 'TownPit', color: '#030202' }),
  };
  mats.water.userData.animated = true;
  return mats;
}

const KEEP = ['position', 'normal', 'uv', 'color'];
const tmpN = new THREE.Vector3();

/**
 * Box-project UVs in the part's final (model-local) space so long walls tile continuously.
 * mode 'h': horizontal boards on walls (u runs up the wall) · 'v': grain / boards vertical · 'keep': leave the UVs.
 */
function projectUV(g, scale, mode) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    tmpN.fromBufferAttribute(n, i);
    const ax = Math.abs(tmpN.x), ay = Math.abs(tmpN.y), az = Math.abs(tmpN.z);
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let u, v;
    if (ay >= ax && ay >= az) { u = x; v = z; }
    else if (ax >= az) { u = z; v = y; }
    else { u = x; v = y; }
    if (mode === 'h' && ay < Math.max(ax, az)) { const t = u; u = v; v = t; }
    uv[i * 2] = u / scale; uv[i * 2 + 1] = v / scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export class Parts {
  constructor() { this.byMat = new Map(); this.tris = 0; }

  /** Add a geometry (cloned) with a transform, a vertex colour and UV handling. opts: { uv: 'box'|'h'|'v'|'keep', scale } */
  add(mat, geo, matrix, color = '#ffffff', { uv = 'box', scale = 1 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (matrix) g.applyMatrix4(matrix);
    if (uv !== 'keep' || !g.attributes.uv) projectUV(g, scale, uv === 'keep' ? 'box' : uv);
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    const n = g.attributes.position.count;
    const ca = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3));
    if (!this.byMat.has(mat)) this.byMat.set(mat, []);
    this.byMat.get(mat).push(g);
    this.tris += n / 3;
    return g;
  }

  box(mat, w, h, d, x, y, z, color, { rx = 0, ry = 0, rz = 0, uv, scale } = {}) {
    return this.add(mat, boxGeo(w, h, d), T(x, y, z, rx, ry, rz), color, { uv, scale });
  }
  cyl(mat, rt, rb, h, seg, x, y, z, color, { rx = 0, ry = 0, rz = 0, uv = 'box', scale, open = false } = {}) {
    return this.add(mat, cylGeo(rt, rb, h, seg, open), T(x, y, z, rx, ry, rz), color, { uv, scale });
  }
  /** Gable / triangular prism: base w (x) at y=0, apex height h, depth d (z), centred on x/z. */
  prism(mat, w, h, d, x, y, z, color, { ry = 0, uv, scale } = {}) {
    return this.add(mat, prismGeo(w, h, d), T(x, y, z, 0, ry, 0), color, { uv, scale });
  }
  /** Merge everything into meshes (one per material) under `parent`. */
  build(parent, { cast = true, receive = true, name = 'parts' } = {}) {
    const out = [];
    for (const [mat, list] of this.byMat) {
      if (!list.length) continue;
      const geo = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!geo) continue;
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat);
      m.name = `${name}-${mat.name}`;
      m.castShadow = cast && mat !== mats?.glow && mat !== mats?.sign;
      m.receiveShadow = receive;
      parent.add(m);
      out.push(m);
    }
    this.byMat.clear();
    return out;
  }
}

// cached unit geometries (cloned by Parts.add)
const gc = new Map();
const cg = (k, fn) => { if (!gc.has(k)) gc.set(k, fn()); return gc.get(k); };
export function boxGeo(w, h, d) { return cg(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)); }
export function cylGeo(rt, rb, h, seg = 8, open = false) { return cg(`c${rt}|${rb}|${h}|${seg}|${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)); }
export function prismGeo(w, h, d) {
  return cg(`p${w}|${h}|${d}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  });
}
/** Half-disc arch top (flat side down) of radius r and depth d, for round-top openings / pediments. */
export function archGeo(r, d, seg = 12) {
  return cg(`a${r}|${d}|${seg}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    for (let i = 0; i <= seg; i++) { const a = Math.PI - (i / seg) * Math.PI; s.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: seg });
    g.translate(0, 0, -d / 2);
    return g;
  });
}
/** Wall with a round-top opening: width w, height h, depth d, opening ow × oh (straight part) + arch radius ow/2. */
export function archWallGeo(w, h, d, ow, oh) {
  return cg(`aw${w}|${h}|${d}|${ow}|${oh}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
    const hole = new THREE.Path();
    const r = ow / 2;
    hole.moveTo(-r, 0); hole.lineTo(-r, oh);
    for (let i = 0; i <= 14; i++) { const a = Math.PI - (i / 14) * Math.PI; hole.lineTo(Math.cos(a) * r, oh + Math.sin(a) * r); }
    hole.lineTo(r, 0); hole.closePath();
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 });
    g.translate(0, 0, -d / 2);
    return g;
  });
}

/** Catenary-ish sagging curve points between a and b. */
export function sagPoints(a, b, sag, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0))); }
  return out;
}
