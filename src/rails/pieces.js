// BEDROCK VAULT — rails: track piece geometry (procedural, vertex-coloured) + GLB baking. OWNER: rails agent.
//
// Every piece is ONE BufferGeometry (position, normal, color) for one 2 m cell, floor origin at the cell centre,
// in the docs/MODELS.md rail convention (straight along Z, curve from the +Z edge to the +X edge around the corner
// (+1, +1), tee = straight + branch to +X, end = half straight from z = +1 to the centre + buffer stop). The track
// renderer draws each piece type as one InstancedMesh, so all track is ~6 draw calls however much is laid.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const GAUGE = 0.48;        // rail centre offset (gauge ≈ 1.0 m between rail heads' outer faces)
export const RAIL_TOP = 0.125;
const TIE_Y0 = 0.03, TIE_Y1 = 0.078;
const BALLAST_Y = 0.042, BALLAST_EDGE = 0.008, BALLAST_HALF = 0.78, BALLAST_FOOT = 0.96;

const C = {
  ballast: new THREE.Color('#5d554e'),
  ballastDark: new THREE.Color('#4a433d'),
  tie: [new THREE.Color('#7a5232'), new THREE.Color('#6b4529'), new THREE.Color('#84593a'), new THREE.Color('#71492d')],
  railTop: new THREE.Color('#d8d2c8'),
  railSide: new THREE.Color('#5a554f'),
  plate: new THREE.Color('#3d3833'),
  buffer: new THREE.Color('#b8432f'),
  stripe: new THREE.Color('#f2c14e'),
  pad: new THREE.Color('#2e2a27'),
  brass: new THREE.Color('#c8913a'),
};

// ------------------------------------------------------------------------------------------ tiny mesh builder
function builder() {
  const pos = [], nor = [], col = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (a, b, c, color) => {
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    n.crossVectors(e1, e2).normalize();
    for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); nor.push(n.x, n.y, n.z); col.push(color.r, color.g, color.b); }
  };
  // quad a b c d counter-clockwise seen from the front
  const quad = (a, b, c, d, color) => { tri(a, b, c, color); tri(a, c, d, color); };
  /** oriented box: centre (x,y,z), size (sx,sy,sz), yaw (rotation about Y), no bottom face */
  const box = (x, y, z, sx, sy, sz, yaw, color, { top = color, bottom = false } = {}) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const P = (lx, ly, lz) => { v.set(lx * cs + lz * sn, ly, -lx * sn + lz * cs); return [x + v.x, y + v.y, z + v.z]; };
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const p000 = P(-hx, -hy, -hz), p100 = P(hx, -hy, -hz), p110 = P(hx, hy, -hz), p010 = P(-hx, hy, -hz);
    const p001 = P(-hx, -hy, hz), p101 = P(hx, -hy, hz), p111 = P(hx, hy, hz), p011 = P(-hx, hy, hz);
    quad(p001, p101, p111, p011, color); // +z
    quad(p100, p000, p010, p110, color); // -z
    quad(p101, p100, p110, p111, color); // +x
    quad(p000, p001, p011, p010, color); // -x
    quad(p011, p111, p110, p010, top);   // top
    if (bottom) quad(p000, p100, p101, p001, color);
  };
  const geometry = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  };
  return { tri, quad, box, geometry };
}

// ------------------------------------------------------------------------------------------ centre lines
/** Straight centre line along Z from z0 to z1 (x = 0). */
const lineZ = (z0, z1) => ({ L: Math.abs(z1 - z0), seg: 1, at: (t, o) => { const k = t / Math.abs(z1 - z0); o.x = 0; o.z = z0 + (z1 - z0) * k; o.tx = 0; o.tz = Math.sign(z1 - z0); } });
/** Quarter arc from (0, +1) to (+1, 0) around the corner (+1, +1), radius 1 (the canonical curve). */
const arcSE = (seg = 7) => ({
  L: Math.PI / 2, seg,
  at: (t, o) => {
    const a = Math.PI + t; // angle from the corner: π → (0,1)… a = π + t sweeps toward 3π/2 → (1, 0)
    o.x = 1 + Math.cos(a); o.z = 1 + Math.sin(a);
    o.tx = -Math.sin(a); o.tz = Math.cos(a);
  },
});
/** Mirror of arcSE about z = 0: from (0, -1) to (+1, 0) (tee's second branch). */
const arcNE = (seg = 7) => {
  const base = arcSE(seg);
  return { L: base.L, seg, at: (t, o) => { base.at(t, o); o.z = -o.z; o.tz = -o.tz; } };
};

const tmpA = { x: 0, z: 0, tx: 0, tz: 0 }, tmpB = { x: 0, z: 0, tx: 0, tz: 0 };
/** Two rails (head strips: top + both sides) along a centre line. */
function rails(b, path, { t0 = 0, t1 = path.L } = {}) {
  const w = 0.034, y0 = TIE_Y1, y1 = RAIL_TOP;
  const n = Math.max(1, Math.round(path.seg * (t1 - t0) / path.L));
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      path.at(t0 + ((t1 - t0) * i) / n, tmpA);
      path.at(t0 + ((t1 - t0) * (i + 1)) / n, tmpB);
      // lateral normal (to the right of the tangent): (-tz, tx)
      const ax = tmpA.x + -tmpA.tz * GAUGE * side, az = tmpA.z + tmpA.tx * GAUGE * side;
      const bx = tmpB.x + -tmpB.tz * GAUGE * side, bz = tmpB.z + tmpB.tx * GAUGE * side;
      const anx = -tmpA.tz * w, anz = tmpA.tx * w, bnx = -tmpB.tz * w, bnz = tmpB.tx * w;
      const aL = [ax - anx, az - anz], aR = [ax + anx, az + anz], bL = [bx - bnx, bz - bnz], bR = [bx + bnx, bz + bnz];
      // top (winding so the normal points up whichever way the path runs)
      quadUp(b, [aL[0], y1, aL[1]], [aR[0], y1, aR[1]], [bR[0], y1, bR[1]], [bL[0], y1, bL[1]], C.railTop);
      sideQuad(b, aL, bL, y0, y1, C.railSide);
      sideQuad(b, aR, bR, y0, y1, C.railSide);
    }
  }
}
/** Add a horizontal-ish quad, flipping the winding so its normal points up. */
function quadUp(b, p0, p1, p2, p3, color) {
  const cross = (p1[0] - p0[0]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[0] - p0[0]);
  // three.js: y-up right-handed; counter-clockwise seen from above (+y) has cross(x,z) < 0 in this formula
  if (cross < 0) b.quad(p0, p1, p2, p3, color); else b.quad(p0, p3, p2, p1, color);
}
/** Vertical quad from a→b (xz), y0..y1, both windings (cheap double-sided for thin rail sides). */
function sideQuad(b, a, c, y0, y1, color) {
  b.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], color);
  b.quad([c[0], y0, c[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [c[0], y1, c[1]], color);
}
/** Ties (sleepers) every 0.5 m along a centre line. */
function ties(b, path, { from = 0.25, step = 0.5, len = 1.34, skip = null } = {}) {
  let i = 0;
  for (let t = from; t < path.L - 0.01; t += step, i++) {
    path.at(t, tmpA);
    if (skip && skip(tmpA)) continue;
    const yaw = Math.atan2(tmpA.tx, tmpA.tz);
    b.box(tmpA.x, (TIE_Y0 + TIE_Y1) / 2, tmpA.z, len, TIE_Y1 - TIE_Y0, 0.2, yaw, C.tie[(i + Math.round(t * 7)) & 3]);
  }
}
/** Gravel bed along a centre line (trapezoid section). */
function ballast(b, path) {
  const n = path.seg;
  const sec = [[-BALLAST_FOOT, BALLAST_EDGE], [-BALLAST_HALF, BALLAST_Y], [BALLAST_HALF, BALLAST_Y], [BALLAST_FOOT, BALLAST_EDGE]];
  for (let i = 0; i < n; i++) {
    path.at((path.L * i) / n, tmpA);
    path.at((path.L * (i + 1)) / n, tmpB);
    for (let j = 0; j < 3; j++) {
      const P = (o, s) => [o.x + -o.tz * s[0], s[1], o.z + o.tx * s[0]];
      const color = j === 1 ? C.ballast : C.ballastDark;
      quadUp(b, P(tmpA, sec[j]), P(tmpA, sec[j + 1]), P(tmpB, sec[j + 1]), P(tmpB, sec[j]), color);
    }
  }
}
/** Junction plate (tee / cross): one gravel slab over the whole cell. */
function plate(b) {
  const h = 0.97, f = 1.0;
  quadUp(b, [-h, BALLAST_Y, -h], [h, BALLAST_Y, -h], [h, BALLAST_Y, h], [-h, BALLAST_Y, h], C.ballast);
  for (const [ax, az, bx, bz] of [[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]]) {
    const ox = Math.sign(ax + bx) * (f - h), oz = Math.sign(az + bz) * (f - h);
    quadUp(b, [ax, BALLAST_Y, az], [bx, BALLAST_Y, bz], [bx + ox, BALLAST_EDGE, bz + oz], [ax + ox, BALLAST_EDGE, az + oz], C.ballastDark);
  }
}
/** Buffer stop at z = zFace facing +Z (the dir it stops). flip = facing -Z. */
function bufferStop(b, zFace, flip = false) {
  const s = flip ? -1 : 1;
  const zc = zFace - s * 0.14;
  for (const x of [-GAUGE, GAUGE]) {
    b.box(x, 0.3, zc, 0.12, 0.5, 0.14, 0, C.tie[1]);
    // brace back to the ground
    b.box(x, 0.2, zc - s * 0.2, 0.09, 0.09, 0.42, 0, C.tie[3]);
  }
  b.box(0, 0.5, zFace - s * 0.07, 1.3, 0.17, 0.13, 0, C.buffer, { top: C.buffer });
  b.box(0, 0.5, zFace - s * 0.002, 1.18, 0.05, 0.02, 0, C.stripe);
  for (const x of [-GAUGE, GAUGE]) b.box(x, 0.5, zFace + s * 0.04, 0.16, 0.16, 0.08, 0, C.pad, { top: C.pad });
  b.box(0, 0.62, zFace - s * 0.07, 0.12, 0.08, 0.1, 0, C.brass);
}

// ------------------------------------------------------------------------------------------ pieces
const lowSeg = (q) => (q === 'low' ? 5 : 7);
export function buildPieces({ level = 'medium' } = {}) {
  const seg = lowSeg(level);
  const out = {};
  { // straight
    const b = builder(); const p = lineZ(-1, 1);
    ballast(b, p); ties(b, p); rails(b, p);
    out.straight = b.geometry();
  }
  { // curve
    const b = builder(); const p = arcSE(seg);
    ballast(b, p); ties(b, p, { from: 0.2, step: 0.39, len: 1.3 }); rails(b, p);
    out.curve = b.geometry();
  }
  { // tee: through straight + both curved branches into +X (a switch both ways)
    const b = builder(); const s = lineZ(-1, 1);
    plate(b); ties(b, s, { len: 1.5 });
    ties(b, { L: 1, seg: 1, at: (t, o) => { o.x = t; o.z = 0; o.tx = 1; o.tz = 0; } }, { from: 0.87, step: 1, len: 1.34 });
    rails(b, s); rails(b, arcSE(seg)); rails(b, arcNE(seg));
    out.tee = b.geometry();
  }
  { // cross: both axes on one timber deck
    const b = builder();
    plate(b); ties(b, lineZ(-1, 1), { len: 1.9 });
    rails(b, lineZ(-1, 1));
    rails(b, { L: 2, seg: 1, at: (t, o) => { o.x = -1 + t; o.z = 0; o.tx = 1; o.tz = 0; } });
    out.cross = b.geometry();
  }
  { // end: half straight from the +Z edge to the centre, buffer stop at the centre facing +Z
    const b = builder(); const p = lineZ(1, -0.45);
    ballast(b, p); ties(b, lineZ(1, -0.1)); rails(b, lineZ(1, 0.02));
    bufferStop(b, 0.0);
    out.end = b.geometry();
  }
  { // single: a lone tile — short straight with a buffer at each end
    const b = builder(); const p = lineZ(-1, 1);
    ballast(b, p); ties(b, p); rails(b, lineZ(-0.62, 0.62));
    bufferStop(b, 0.62); bufferStop(b, -0.62, true);
    out.single = b.geometry();
  }
  return out;
}

// ------------------------------------------------------------------------------------------ GLB baking
const isGlow = (m) => /^Emissive/i.test(m?.name || '');
/**
 * Collapse a loaded model into one geometry (position, normal, color) in the model's root space.
 * skip: RegExp of material names to drop (e.g. the rock/ore fill of the minecart); white: RegExp of materials baked
 * white (tinted later, e.g. 'Ore' on ore_load). Glowing materials keep their
 * emissive colour baked in (no bloom on Lambert tiers, but they still read as bright).
 */
export function bakeModel(root, { skip = null, white = null } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const parts = [];
  const col = new THREE.Color();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const m4 = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    g.applyMatrix4(m4);
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const gr of groups) {
      const m = mats[gr.materialIndex ?? 0] || mats[0];
      if (skip && skip.test(m?.name || '')) continue;
      const s = gr.start, e = Math.min(g.attributes.position.count, gr.start + gr.count);
      if (e <= s) continue;
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(g.attributes.position.array.slice(s * 3, e * 3), 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(g.attributes.normal.array.slice(s * 3, e * 3), 3));
      if (white && white.test(m?.name || '')) col.setRGB(1, 1, 1);
      else if (isGlow(m) && m.emissive) col.copy(m.emissive).multiplyScalar(Math.min(1.4, m.emissiveIntensity ?? 1)).add(m.color || col.setRGB(0, 0, 0));
      else if (m?.color) col.copy(m.color);
      else col.setRGB(0.6, 0.6, 0.6);
      // textured materials: darken a touch (the texture usually adds grime the flat colour lacks)
      if (m?.map) col.multiplyScalar(0.85);
      const c = new Float32Array((e - s) * 3);
      for (let i = 0; i < e - s; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
      out.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      parts.push(out);
    }
    g.dispose();
  });
  if (!parts.length) return null;
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  merged?.computeBoundingSphere();
  return merged;
}
