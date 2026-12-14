// BEDROCK VAULT — Undertown props: procedural fallbacks for lamp_post, town_bench, town_fountain, town_sign and
// station_platform (spec.py boxes, floor origin, front +Z), plus dressing with no GLB: planters with glowing
// mushrooms, crates, barrels, ore bins, notice board, wall shoring, ceiling lanterns, crystal clusters, festoon lights.
// Everything goes through the kit (merged per material, vertex colours). OWNER: undertown agent.

import * as THREE from 'three';
import { Parts, T, HDR, sagPoints } from './kit.js';
import { atlasPlane } from './textures.js';
import { rng } from '../tex.js';

const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const IRON = C('#26221e'), LAMP = HDR('#ffc070', 3.0), GOLD = C('#c99a4a');

/** Cast-iron street lamp, 3.3 m, lantern on top. Returns { group (swap 'lamp_post'), light: local Vector3 }. */
export function lampPost(M, { height = 3.3, arm = false } = {}) {
  const P = new Parts(), group = new THREE.Group(); group.name = 'lamp_post';
  P.cyl(M.metal, 0.2, 0.24, 0.3, 8, 0, 0.15, 0, IRON);
  P.cyl(M.metal, 0.12, 0.16, 0.25, 8, 0, 0.42, 0, IRON);
  P.cyl(M.metal, 0.055, 0.075, height - 1.0, 8, 0, 0.55 + (height - 1.0) / 2, 0, IRON);
  P.cyl(M.metal, 0.11, 0.07, 0.12, 8, 0, height - 0.42, 0, GOLD);
  const top = height - 0.36;
  if (arm) {
    P.box(M.metal, 0.05, 0.05, 0.6, 0, top - 0.1, 0.28, IRON);
    P.add(M.metal, new THREE.TorusGeometry(0.2, 0.02, 4, 10, Math.PI / 2), T(0, top - 0.3, 0.1, 0, Math.PI / 2, 0), IRON);
  }
  // lantern head: tapered glass box + roof + finial
  P.box(M.metal, 0.3, 0.05, 0.3, 0, top, 0, IRON);
  P.cyl(M.glow, 0.13, 0.1, 0.42, 4, 0, top + 0.26, 0, LAMP, { ry: Math.PI / 4 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.box(M.metal, 0.025, 0.44, 0.025, x * 0.1, top + 0.26, z * 0.1, IRON);
  P.cyl(M.metal, 0.03, 0.24, 0.2, 4, 0, top + 0.57, 0, IRON, { ry: Math.PI / 4 });
  P.cyl(M.metal, 0.02, 0.04, 0.14, 6, 0, top + 0.72, 0, GOLD);
  P.build(group, { name: 'lamp' });
  return { group, light: new THREE.Vector3(0, top + 0.26, 0) };
}

/** Park bench (1.8 × 0.9 × 0.7): wooden slats on cast-iron ends. */
export function bench(M) {
  const P = new Parts(), group = new THREE.Group(); group.name = 'town_bench';
  const wood = C('#a8743e', 1.6);
  for (let i = 0; i < 3; i++) P.box(M.wood, 1.7, 0.05, 0.11, 0, 0.45, -0.12 + i * 0.13, wood, { uv: 'v' });
  for (let i = 0; i < 2; i++) P.box(M.wood, 1.7, 0.1, 0.04, 0, 0.62 + i * 0.14, -0.27, wood, { rx: -0.2, uv: 'v' });
  for (const s of [-1, 1]) {
    P.box(M.metal, 0.06, 0.45, 0.5, s * 0.78, 0.22, 0.0, IRON);
    P.box(M.metal, 0.06, 0.5, 0.06, s * 0.78, 0.7, -0.29, IRON, { rx: -0.2 });
    P.box(M.metal, 0.06, 0.06, 0.4, s * 0.78, 0.62, 0.05, IRON);
  }
  P.build(group, { name: 'bench' });
  return { group };
}

/** Town fountain (2.8 × 2.0): round stone basin, water, a column with an upper bowl. Returns { group, water[] }. */
export function fountain(M) {
  const P = new Parts(), group = new THREE.Group(); group.name = 'town_fountain';
  const stone = C('#e8d8c0', 2.1);
  // basin: 12 stone segments around a ring + a rim
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    P.box(M.stone, 0.75, 0.5, 0.26, Math.sin(a) * 1.25, 0.25, Math.cos(a) * 1.25, stone, { ry: a, scale: 0.9 });
    P.box(M.stone, 0.78, 0.1, 0.36, Math.sin(a) * 1.25, 0.55, Math.cos(a) * 1.25, C('#f4e6d0', 2.2), { ry: a });
  }
  P.cyl(M.stone, 1.2, 1.2, 0.1, 20, 0, 0.05, 0, C('#8a7a6a', 2.0));
  // column + upper bowl + finial
  P.cyl(M.stone, 0.22, 0.3, 1.15, 10, 0, 0.6, 0, stone);
  P.cyl(M.stone, 0.62, 0.22, 0.24, 14, 0, 1.28, 0, stone);
  P.cyl(M.stone, 0.66, 0.66, 0.06, 14, 0, 1.42, 0, C('#f4e6d0', 2.2));
  P.cyl(M.stone, 0.1, 0.14, 0.35, 8, 0, 1.62, 0, stone);
  P.add(M.stone, new THREE.SphereGeometry(0.16, 10, 8), T(0, 1.88, 0), stone);
  P.cyl(M.metal, 0.03, 0.03, 0.14, 6, 0, 2.0, 0, GOLD);
  // brass spouts
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; P.box(M.metal, 0.06, 0.06, 0.22, Math.sin(a) * 0.62, 1.38, Math.cos(a) * 0.62, GOLD, { ry: a }); }
  P.build(group, { name: 'fountain' });
  // water (own material, scrolled) — basin, upper bowl, four falling streams
  const W = new Parts();
  W.cyl(M.water, 1.16, 1.16, 0.04, 22, 0, 0.42, 0, C('#ffffff'), { uv: 'box', scale: 0.8 });
  W.cyl(M.water, 0.58, 0.58, 0.03, 16, 0, 1.4, 0, C('#ffffff'), { uv: 'box', scale: 0.8 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    W.cyl(M.water, 0.035, 0.07, 0.96, 6, Math.sin(a) * 0.82, 0.92, Math.cos(a) * 0.82, C('#ffffff'), { uv: 'v', scale: 0.4 });
  }
  W.build(group, { name: 'fountain-water', cast: false });
  return { group };
}

/** Standing town sign (3 × 2.6): two posts, a board, a little shingle roof. The face is an atlas plane (separate). */
export function townSign(M) {
  const P = new Parts(), group = new THREE.Group(); group.name = 'town_sign';
  const tim = C('#7a5434', 1.8);
  for (const s of [-1, 1]) {
    P.box(M.timber, 0.2, 2.5, 0.2, s * 1.4, 1.25, 0, tim, { uv: 'v' });
    P.box(M.stone, 0.4, 0.25, 0.4, s * 1.4, 0.12, 0, C('#d8c8b0', 2.0));
  }
  P.box(M.wood, 2.66, 1.1, 0.1, 0, 1.68, 0, C('#5a3420', 1.5), { uv: 'h' });
  P.box(M.timber, 3.1, 0.14, 0.24, 0, 2.3, 0, tim);
  P.box(M.roof, 3.3, 0.08, 0.7, 0, 2.48, 0.0, C('#8a3a2a', 1.7), { rx: 0, scale: 2 });
  P.box(M.roof, 3.3, 0.1, 0.45, 0, 2.5, 0.17, C('#8a3a2a', 1.7), { rx: 0.42, scale: 2 });
  P.box(M.roof, 3.3, 0.1, 0.45, 0, 2.5, -0.17, C('#8a3a2a', 1.7), { rx: -0.42, scale: 2 });
  // flower boxes at the foot
  for (const s of [-1, 1]) {
    P.box(M.wood, 0.8, 0.3, 0.35, s * 0.85, 0.15, 0.25, C('#8a5a34', 1.4), { uv: 'h' });
    for (let i = 0; i < 4; i++) P.box(M.paint, 0.14, 0.12, 0.14, s * 0.85 - 0.27 + i * 0.18, 0.36, 0.25, C(['#ff7a9a', '#ffd25a', '#ff9a4a', '#c08aff'][i]));
  }
  P.build(group, { name: 'town-sign' });
  return { group, face: { x: 0, y: 1.68, z: 0.055, w: 2.5, h: 0.98 } };
}

/** Station platform (2 × 1.2 deck beside a track cell, +Z toward the track) with a lamp post and a sign arm. */
export function platform(M) {
  const P = new Parts(), group = new THREE.Group(); group.name = 'station_platform';
  const plank = C('#a87a4a', 1.5);
  P.box(M.wood, 2.0, 0.12, 1.2, 0, 0.06, 0, plank, { uv: 'v', scale: 1.0 });
  for (const s of [-1, 1]) P.box(M.timber, 2.04, 0.14, 0.1, 0, 0.07, s * 0.58, C('#6a4a30', 1.7));
  P.box(M.paint, 2.0, 0.015, 0.1, 0, 0.128, 0.5, C('#e8b931')); // safety line on the track side
  // lamp post at the back-left corner, sign hanging from an arm over the deck
  const x = -0.8, z = -0.42;
  P.cyl(M.metal, 0.09, 0.12, 0.2, 8, x, 0.22, z, IRON);
  P.cyl(M.metal, 0.045, 0.06, 2.4, 8, x, 1.4, z, IRON);
  P.box(M.metal, 1.3, 0.05, 0.05, x + 0.6, 2.38, z, IRON);
  P.box(M.metal, 0.05, 0.05, 0.4, x + 0.25, 2.25, z, IRON, { rz: 0.8 });
  P.box(M.metal, 0.24, 0.04, 0.24, x, 2.6, z, IRON);
  P.cyl(M.glow, 0.1, 0.08, 0.3, 4, x, 2.78, z, LAMP, { ry: Math.PI / 4 });
  P.cyl(M.metal, 0.02, 0.19, 0.16, 4, x, 3.0, z, IRON, { ry: Math.PI / 4 });
  // sign board on chains under the arm (the name is an atlas plane, placed by the caller at `face`)
  for (const s of [-1, 1]) P.box(M.metal, 0.015, 0.14, 0.015, x + 0.6 + s * 0.5, 2.3, z, IRON);
  P.box(M.wood, 1.22, 0.3, 0.06, x + 0.6, 2.08, z, C('#3a2414', 1.6), { uv: 'h' });
  // a bench + a crate on the deck
  P.box(M.wood, 0.8, 0.05, 0.3, 0.45, 0.45, -0.38, C('#9a6a3a', 1.6), { uv: 'v' });
  for (const s of [-1, 1]) P.box(M.metal, 0.05, 0.34, 0.28, 0.45 + s * 0.35, 0.29, -0.38, IRON);
  P.build(group, { name: 'platform' });
  return { group, face: { x: x + 0.6, y: 2.08, z: z + 0.035, w: 1.16, h: 0.226 }, faceBack: { x: x + 0.6, y: 2.08, z: z - 0.035 }, light: new THREE.Vector3(x, 2.78, z) };
}

/** Wooden planter box with glowing cave mushrooms. */
export function planter(P, M, x, z, ry, seed, { w = 0.9, d = 0.5, glow = '#5ff0c8' } = {}) {
  const r = rng(seed * 31 + 3);
  const m = T(x, 0, z, 0, ry, 0);
  const add = (mat, geo, lm, col) => P.add(mat, geo, m.clone().multiply(lm), col);
  add(M.wood, new THREE.BoxGeometry(w, 0.42, d), T(0, 0.21, 0), C('#8a5a34', 1.4));
  add(M.paint, new THREE.BoxGeometry(w - 0.1, 0.04, d - 0.1), T(0, 0.41, 0), C('#3a2a1c'));
  const caps = [glow, '#ffb36a', '#ff8ad8'];
  for (let i = 0; i < 6; i++) {
    const h = 0.12 + r() * 0.3, s = 0.06 + r() * 0.1, ox = (r() - 0.5) * (w - 0.25), oz = (r() - 0.5) * (d - 0.2);
    add(M.paint, new THREE.CylinderGeometry(0.018, 0.028, h, 5), T(ox, 0.42 + h / 2, oz), C('#e8dcc8'));
    add(M.glow, new THREE.SphereGeometry(s, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), T(ox, 0.42 + h, oz), HDR(caps[i % 3], 1.4 + r() * 0.6));
  }
}

/** Mushroom cluster on the floor (wall bases). */
export function mushrooms(P, M, x, z, seed, n = 6, glow = '#5ff0c8') {
  const r = rng(seed * 17 + 5);
  for (let i = 0; i < n; i++) {
    const h = 0.1 + r() * 0.45, s = 0.06 + r() * 0.16, ox = (r() - 0.5) * 0.9, oz = (r() - 0.5) * 0.9;
    P.cyl(M.paint, 0.02, 0.035, h, 5, x + ox, h / 2, z + oz, C('#e8dcc8'));
    P.add(M.glow, new THREE.SphereGeometry(s, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), T(x + ox, h, z + oz), HDR(i % 3 === 2 ? '#ffb36a' : glow, 1.3 + r() * 0.8));
  }
}

export function crate(P, M, x, z, ry = 0, s = 1, y = 0) {
  const m = T(x, y, z, 0, ry, 0, s);
  const L = 0.9;
  P.add(M.wood, new THREE.BoxGeometry(L - 0.06, L - 0.06, L - 0.06), m.clone().multiply(T(0, L / 2, 0)), C('#b88a52', 1.4));
  const fc = C('#6a4428', 1.5);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(M.timber, new THREE.BoxGeometry(0.08, L, 0.08), m.clone().multiply(T(sx * (L / 2 - 0.04), L / 2, sz * (L / 2 - 0.04))), fc);
  for (const sy of [0.04, L - 0.04]) for (const sz of [-1, 1]) P.add(M.timber, new THREE.BoxGeometry(L, 0.08, 0.08), m.clone().multiply(T(0, sy, sz * (L / 2 - 0.04))), fc);
  for (const sz of [-1, 1]) P.add(M.timber, new THREE.BoxGeometry(0.07, 1.05, 0.04), m.clone().multiply(T(0, L / 2, sz * (L / 2 - 0.01), 0, 0, Math.PI / 4)), fc);
}

export function barrel(P, M, x, z, y = 0, tint = '#a8743e') {
  P.cyl(M.wood, 0.27, 0.27, 0.86, 12, x, y + 0.43, z, C(tint, 1.4), { uv: 'v', scale: 0.8 });
  P.cyl(M.wood, 0.3, 0.3, 0.5, 12, x, y + 0.43, z, C(tint, 1.4), { uv: 'v', scale: 0.8 });
  for (const yy of [0.12, 0.74]) P.cyl(M.metal, 0.29, 0.29, 0.05, 12, x, y + yy, z, IRON, { open: true });
  P.cyl(M.wood, 0.26, 0.26, 0.02, 12, x, y + 0.87, z, C('#7a5030', 1.4));
}

/** Ore bin (1.4 × 1.0) heaped with ore of `color`. */
export function oreBin(P, M, x, z, ry, color, seed) {
  const m = T(x, 0, z, 0, ry, 0);
  const add = (mat, geo, lm, col) => P.add(mat, geo, m.clone().multiply(lm), col);
  const wood = C('#7a4a2a', 1.5);
  add(M.wood, new THREE.BoxGeometry(1.3, 0.08, 1.3), T(0, 0.12, 0), wood);
  for (const s of [-1, 1]) {
    add(M.wood, new THREE.BoxGeometry(1.36, 0.7, 0.08), T(0, 0.5, s * 0.64), wood);
    add(M.wood, new THREE.BoxGeometry(0.08, 0.7, 1.3), T(s * 0.64, 0.5, 0), wood);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(M.metal, new THREE.BoxGeometry(0.1, 0.9, 0.1), T(sx * 0.66, 0.45, sz * 0.66), IRON);
  const r = rng(seed);
  for (let i = 0; i < 14; i++) {
    const g = new THREE.DodecahedronGeometry(0.12 + r() * 0.12, 0);
    add(M.paint, g, T((r() - 0.5) * 0.9, 0.62 + r() * 0.25, (r() - 0.5) * 0.9, r() * 3, r() * 3, r() * 3), C(color).lerp(C('#3a2a20'), r() * 0.4));
  }
}

/** Notice board on two posts (2.0 × 2.2), the papers are an atlas plane. Returns the face placement (local to x,z). */
export function noticeBoard(P, M, x, z, ry) {
  const m = T(x, 0, z, 0, ry, 0);
  const add = (mat, geo, lm, col) => P.add(mat, geo, m.clone().multiply(lm), col);
  const tim = C('#7a5434', 1.8);
  for (const s of [-1, 1]) add(M.timber, new THREE.BoxGeometry(0.14, 2.2, 0.14), T(s * 0.95, 1.1, 0), tim);
  add(M.wood, new THREE.BoxGeometry(2.0, 1.3, 0.08), T(0, 1.4, 0), C('#5a3420', 1.5));
  add(M.roof, new THREE.BoxGeometry(2.3, 0.08, 0.5), T(0, 2.2, 0.08, 0.35, 0, 0), C('#3a4a3a', 1.7));
  return { y: 1.4, z: 0.045, w: 1.86, h: 1.2 };
}

/** Timber shoring frame against a wall (two posts + cap + braces), front +Z. Hook point returned (local). */
export function shoring(P, M, m, { w = 3.2, h = 4.6 } = {}) {
  const tim = C('#6a4a30', 1.9);
  const add = (geo, lm) => P.add(M.timber, geo, m.clone().multiply(lm), tim, { uv: 'v' });
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.32, h, 0.32), T(s * w / 2, h / 2, 0));
    add(new THREE.BoxGeometry(0.18, 1.1, 0.2), T(s * (w / 2 - 0.38), h - 0.52, 0, 0, 0, s * 0.78));
  }
  add(new THREE.BoxGeometry(w + 0.5, 0.36, 0.38), T(0, h + 0.1, 0));
  P.add(M.metal, new THREE.BoxGeometry(0.4, 0.5, 0.4), m.clone().multiply(T(-w / 2, h - 0.1, 0)), IRON);
  P.add(M.metal, new THREE.BoxGeometry(0.4, 0.5, 0.4), m.clone().multiply(T(w / 2, h - 0.1, 0)), IRON);
  return new THREE.Vector3(0, h - 0.1, 0.25).applyMatrix4(m);
}

/** Hanging lantern from a hook point (world/root-local), chain length `len`. */
export function hangingLantern(P, M, hook, len, { color = LAMP, big = false } = {}) {
  const k = big ? 1.6 : 1;
  P.cyl(M.metal, 0.012 * k, 0.012 * k, len, 4, hook.x, hook.y - len / 2, hook.z, IRON);
  const y = hook.y - len;
  P.cyl(M.metal, 0.03 * k, 0.15 * k, 0.12 * k, 6, hook.x, y - 0.06 * k, hook.z, IRON);
  P.cyl(M.glow, 0.1 * k, 0.1 * k, 0.26 * k, 6, hook.x, y - 0.26 * k, hook.z, color);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; P.box(M.metal, 0.02 * k, 0.28 * k, 0.02 * k, hook.x + Math.cos(a) * 0.11 * k, y - 0.26 * k, hook.z + Math.sin(a) * 0.11 * k, IRON); }
  P.cyl(M.metal, 0.12 * k, 0.08 * k, 0.05 * k, 6, hook.x, y - 0.42 * k, hook.z, IRON);
  return new THREE.Vector3(hook.x, y - 0.26 * k, hook.z);
}

/** Crystal cluster pointing along `dir` from `pos` (glow material, HDR tint). */
export function crystals(P, M, pos, dir, seed, color, scale = 1) {
  const r = rng(seed * 13 + 7);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const n = 4 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const rad = (0.06 + r() * 0.1) * scale, h = (0.3 + r() * 0.8 * (i === 0 ? 1.5 : 1)) * scale;
    const tilt = i === 0 ? 0.05 : 0.3 + r() * 0.6, az = r() * Math.PI * 2;
    const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(az) * tilt, 0, Math.sin(az) * tilt));
    const off = new THREE.Vector3((r() - 0.5) * 0.3 * scale, 0, (r() - 0.5) * 0.3 * scale);
    const base = new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().compose(off, lq, new THREE.Vector3(1, 1, 1)));
    const prism = new THREE.CylinderGeometry(rad * 0.75, rad, h, 6); prism.translate(0, h / 2, 0);
    const tip = new THREE.ConeGeometry(rad * 0.75, rad * 2.2, 6); tip.translate(0, h + rad * 1.1, 0);
    const col = HDR(color, 1.2 + r() * 1.0);
    P.add(M.glow, prism, base, col);
    P.add(M.glow, tip, base, col.clone().multiplyScalar(1.3));
  }
  P.add(M.stone, new THREE.DodecahedronGeometry(0.3 * scale, 0), new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1.2, 0.5, 1.1)), C('#8a7a6a', 1.6));
}

/** Festoon string: wire + bulbs between a and b (sag), bulbs in alternating warm colours. */
export function festoon(P, M, a, b, { sag = 0.8, spacing = 0.55, colors = ['#ffcf7a', '#ffb35a', '#ffe0a0', '#ff9a6a'] } = {}) {
  const pts = sagPoints(a, b, sag, 16);
  const curve = new THREE.CatmullRomCurve3(pts);
  P.add(M.metal, new THREE.TubeGeometry(curve, 24, 0.008, 3, false), null, IRON, { uv: 'keep' });
  const len = curve.getLength();
  const n = Math.max(2, Math.floor(len / spacing));
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt((i + 0.5) / n);
    P.add(M.glow, new THREE.SphereGeometry(0.05, 6, 4), T(p.x, p.y - 0.07, p.z), HDR(colors[i % colors.length], 2.6));
  }
}

/** Pennant bunting between a and b. */
export function bunting(P, M, a, b, { sag = 0.6, spacing = 0.45, colors = ['#c0392b', '#e8b931', '#2a8c82', '#efe2c4', '#7b3fa0'] } = {}) {
  const pts = sagPoints(a, b, sag, 16);
  const curve = new THREE.CatmullRomCurve3(pts);
  P.add(M.metal, new THREE.TubeGeometry(curve, 20, 0.008, 3, false), null, IRON, { uv: 'keep' });
  const len = curve.getLength();
  const n = Math.max(2, Math.floor(len / spacing));
  const dir = new THREE.Vector3().subVectors(b, a).setY(0).normalize();
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt((i + 0.5) / n);
    const l = p.clone().addScaledVector(dir, -0.15), r = p.clone().addScaledVector(dir, 0.15), d = p.clone().add(new THREE.Vector3(0, -0.3, 0));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([l.x, l.y, l.z, r.x, r.y, r.z, d.x, d.y, d.z], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
    g.computeVertexNormals();
    P.add(M.cloth, g, null, C(colors[i % colors.length]), { uv: 'keep' });
  }
}

/** Sign face (atlas plane) as a mesh placed in `parent` space. */
export function signFace(M, key, { w, h }, matrix) {
  const aspect = M.atlas.uv(key).aspect;
  let fw = w, fh = w / aspect;
  if (h && fh > h) { fh = h; fw = h * aspect; }
  const g = atlasPlane(M.atlas, key, fw, fh);
  const m = new THREE.Mesh(g, M.sign);
  m.name = `sign-${key}`;
  if (matrix) matrix.decompose(m.position, m.quaternion, m.scale);
  m.receiveShadow = true;
  return m;
}
