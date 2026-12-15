// BEDROCK VAULT — Undertown buildings: procedural fallbacks for the Blender `building_*` GLBs (tools/blender/spec.py
// boxes: floor origin, front +Z, footprint w × d). Cozy mining-town "boomtown" fronts — false fronts with painted name
// boards, porches, warm windows, lanterns — plus the Mine Lift headframe (animated `cage`), the open Rail Shed bay and
// the open-fronted Gem Vault. Every part is merged per material through the kit (vertex colours), so a building costs
// ~8 draw calls before the static batch and ~0 extra after it. OWNER: undertown agent.
//
//   buildBuilding(id, M) → { model (swap target: procedural children), sign: { x, y, z, w, h } (model-local, on the front),
//                            door: { x, z } (model-local, porch in front of the door), interior?: {x,y,z} (light slot),
//                            cage?, wheel? (lift), shelves? (vault: [{ x, z, ry }]), lamps: [{x,y,z}] (glow spots) }

import * as THREE from 'three';
import { Parts, T, HDR, archWallGeo, archGeo, sagPoints } from './kit.js';

const WIN = HDR('#ffb45a', 1.35);       // warm window glow (HDR → bloom)
const WIN2 = HDR('#ffc878', 1.2);
const LAMP = HDR('#ffc070', 1.5);
const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

// ------------------------------------------------------------------------------------------------ facade pieces
/** Window on a facade facing +Z at depth z (frame proud of the wall). */
function windowAt(P, M, x, y, z, w, h, { trim = '#e8d8b0', curtains = null, box = null, glass = WIN, muntins = true, shutters = null } = {}) {
  P.box(M.glow, w, h, 0.04, x, y, z + 0.01, glass);
  const t = 0.09, tc = C(trim);
  P.box(M.paint, w + t * 2, t, 0.12, x, y + h / 2 + t / 2, z + 0.04, tc);
  P.box(M.paint, w + t * 2 + 0.12, 0.08, 0.2, x, y - h / 2 - 0.04, z + 0.08, tc); // sill
  P.box(M.paint, t, h, 0.12, x - w / 2 - t / 2, y, z + 0.04, tc);
  P.box(M.paint, t, h, 0.12, x + w / 2 + t / 2, y, z + 0.04, tc);
  if (muntins) {
    P.box(M.paint, 0.05, h, 0.06, x, y, z + 0.04, tc);
    P.box(M.paint, w, 0.05, 0.06, x, y + h * 0.08, z + 0.04, tc);
  }
  if (curtains) {
    const cc = C(curtains);
    P.box(M.cloth, w * 0.22, h * 0.92, 0.02, x - w * 0.37, y + h * 0.02, z + 0.025, cc);
    P.box(M.cloth, w * 0.22, h * 0.92, 0.02, x + w * 0.37, y + h * 0.02, z + 0.025, cc);
    P.box(M.cloth, w, h * 0.12, 0.02, x, y + h * 0.42, z + 0.028, cc);
  }
  if (shutters) {
    const sc = C(shutters);
    for (const s of [-1, 1]) {
      P.box(M.wood, w * 0.45, h + 0.1, 0.05, x + s * (w / 2 + t + w * 0.24), y, z + 0.05, sc, { uv: 'v', scale: 0.8 });
      P.box(M.paint, w * 0.42, 0.05, 0.03, x + s * (w / 2 + t + w * 0.24), y + h * 0.25, z + 0.085, sc.clone().multiplyScalar(0.6));
      P.box(M.paint, w * 0.42, 0.05, 0.03, x + s * (w / 2 + t + w * 0.24), y - h * 0.25, z + 0.085, sc.clone().multiplyScalar(0.6));
    }
  }
  if (box) {
    P.box(M.wood, w + 0.25, 0.22, 0.26, x, y - h / 2 - 0.2, z + 0.2, C('#8a5a34', 1.3), { uv: 'h', scale: 0.6 });
    const cols = Array.isArray(box) ? box : ['#ff7a9a', '#ffd25a', '#ff9a4a', '#c08aff'];
    for (let i = 0; i < 7; i++) {
      const fx = x - (w + 0.1) / 2 + ((i + 0.5) / 7) * (w + 0.1);
      P.box(M.paint, 0.16, 0.1, 0.16, fx, y - h / 2 - 0.04 + (i % 2) * 0.03, z + 0.2, C('#4f7a3a'));
      P.box(M.paint, 0.11, 0.09, 0.11, fx + 0.02, y - h / 2 + 0.04 + (i % 2) * 0.03, z + 0.22, C(cols[i % cols.length]));
    }
  }
}

/** Plank door with a frame, brass knob and an optional glowing transom. */
function doorAt(P, M, x, z, w, h, { color = '#5a3a22', trim = '#e8d8b0', transom = true, y0 = 0.15, double = false } = {}) {
  const dc = C(color, 1.6);
  P.box(M.wood, w, h, 0.08, x, y0 + h / 2, z + 0.02, dc, { uv: 'v', scale: 0.9 });
  const tc = C(trim);
  P.box(M.paint, w + 0.24, 0.14, 0.14, x, y0 + h + 0.07, z + 0.06, tc);
  P.box(M.paint, 0.12, h, 0.14, x - w / 2 - 0.06, y0 + h / 2, z + 0.06, tc);
  P.box(M.paint, 0.12, h, 0.14, x + w / 2 + 0.06, y0 + h / 2, z + 0.06, tc);
  // panels
  const pc = dc.clone().multiplyScalar(0.7);
  for (const s of double ? [-1, 1] : [0]) {
    const cx = x + s * w * 0.25, pw = double ? w * 0.36 : w * 0.66;
    P.box(M.paint, pw, h * 0.32, 0.03, cx, y0 + h * 0.72, z + 0.075, pc);
    P.box(M.paint, pw, h * 0.32, 0.03, cx, y0 + h * 0.3, z + 0.075, pc);
  }
  P.cyl(M.metal, 0.045, 0.045, 0.06, 8, x + (double ? 0.12 : w * 0.34), y0 + h * 0.5, z + 0.1, C('#c99a4a'), { rx: Math.PI / 2 });
  if (double) P.cyl(M.metal, 0.045, 0.045, 0.06, 8, x - 0.12, y0 + h * 0.5, z + 0.1, C('#c99a4a'), { rx: Math.PI / 2 });
  if (transom) {
    P.box(M.glow, w, 0.32, 0.03, x, y0 + h + 0.32, z + 0.02, WIN2);
    P.box(M.paint, w + 0.24, 0.1, 0.14, x, y0 + h + 0.53, z + 0.06, tc);
  }
}

/** Wall-mounted lantern (bracket + cage + glowing glass). Returns the glass centre. */
function wallLantern(P, M, x, y, z, { color = LAMP } = {}) {
  const iron = C('#2a2420');
  P.box(M.metal, 0.06, 0.06, 0.32, x, y + 0.2, z + 0.16, iron);
  P.box(M.metal, 0.12, 0.12, 0.04, x, y + 0.2, z + 0.02, iron);
  P.cyl(M.metal, 0.02, 0.13, 0.1, 6, x, y + 0.12, z + 0.32, iron);
  P.box(M.glow, 0.16, 0.22, 0.16, x, y - 0.04, z + 0.32, color);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.box(M.metal, 0.025, 0.24, 0.025, x + dx * 0.085, y - 0.04, z + 0.32 + dz * 0.085, iron);
  P.cyl(M.metal, 0.1, 0.07, 0.05, 6, x, y - 0.17, z + 0.32, iron);
  return new THREE.Vector3(x, y - 0.04, z + 0.32);
}

/** Gable roof, ridge along Z from z0 (back) to z1 (front), eaves at y over width w (+ overhang). */
function gableRoof(P, M, { w, z0, z1, y, rise, color, overhang = 0.35, thick = 0.14 }) {
  const half = w / 2 + overhang;
  const len = Math.hypot(half, rise);
  const a = Math.atan2(rise, half);
  const d = z1 - z0 + overhang * 2, zc = (z0 + z1) / 2;
  const rc = C(color, 1.7);
  for (const s of [-1, 1]) {
    P.box(M.roof, len, thick, d, s * half / 2, y + rise / 2 - (overhang * rise) / (w / 2) * 0.5 + 0.02, zc, rc, { rz: -s * a, uv: 'box', scale: 2 });
  }
  // ridge cap
  P.box(M.paint, 0.2, 0.12, d + 0.04, 0, y + rise + 0.04, zc, C('#4a3020'));
}

/** Timber-and-plank body between z0 and z1 (front), width w, wall height h above a stone footing. */
function body(P, M, { w, z0, z1, h, wall, wallMat = 'wood', footing = 0.45, corner = '#6a4a30', stoneTint = '#e8d8c0' }) {
  const d = z1 - z0, zc = (z0 + z1) / 2;
  P.box(M.stone, w + 0.16, footing, d + 0.16, 0, footing / 2, zc, C(stoneTint, 2.1), { scale: 1.2 });
  const mat = M[wallMat];
  P.box(mat, w, h, d, 0, footing + h / 2, zc, wall, { uv: wallMat === 'wood' ? 'h' : 'box', scale: wallMat === 'wood' ? 1.4 : 1.3 });
  // corner posts
  for (const sx of [-1, 1]) for (const sz of [z0, z1]) P.box(M.timber, 0.22, h + 0.1, 0.22, sx * (w / 2), footing + h / 2, sz, C(corner, 1.8), { uv: 'v' });
  // sill + top plate
  for (const yy of [footing + 0.05, footing + h - 0.06]) {
    P.box(M.timber, w + 0.2, 0.14, 0.2, 0, yy, z1 + 0.02, C(corner, 1.8));
    for (const sx of [-1, 1]) P.box(M.timber, 0.2, 0.14, d, sx * (w / 2 + 0.02), yy, zc, C(corner, 1.8));
  }
}

/** False front (boomtown facade) at z with a decorative top. */
function falseFront(P, M, { w, z, h, top = 'step', color, trim, wallMat = 'wood', from = 0.45 }) {
  const c = color, tc = C(trim);
  const mat = M[wallMat];
  const hh = h - from;
  P.box(mat, w + 0.3, hh, 0.22, 0, from + hh / 2, z, c, { uv: wallMat === 'wood' ? 'v' : 'box', scale: wallMat === 'wood' ? 1.4 : 1.3 });
  if (top === 'step') {
    P.box(mat, w * 0.55, 0.55, 0.22, 0, h + 0.27, z, c, { uv: 'v', scale: 1.4 });
    P.box(M.paint, w * 0.55 + 0.24, 0.14, 0.34, 0, h + 0.6, z + 0.02, tc);
    for (const s of [-1, 1]) P.box(M.paint, 0.32, 0.32, 0.32, s * (w * 0.275 + 0.05), h + 0.7, z + 0.02, tc);
  } else if (top === 'arch') {
    P.add(mat, archGeo(w * 0.32, 0.22, 14), T(0, h, z), c, { uv: 'box', scale: 1.4 });
    P.add(M.paint, archGeo(w * 0.32 + 0.12, 0.1, 14), T(0, h - 0.02, z - 0.12), tc);
  } else if (top === 'gable') {
    P.prism(mat, w + 0.3, 1.2, 0.22, 0, h, z, c, { uv: 'v', scale: 1.4 });
  } else if (top === 'pediment') {
    P.prism(M.stone, w + 0.5, 1.1, 0.4, 0, h, z + 0.05, c, { scale: 1.2 });
    P.prism(M.paint, w + 0.7, 1.25, 0.2, 0, h - 0.05, z - 0.08, tc);
  }
  // cornice + pilasters
  P.box(M.paint, w + 0.55, 0.2, 0.42, 0, h - 0.02, z + 0.08, tc);
  P.box(M.paint, w + 0.45, 0.1, 0.32, 0, h - 0.2, z + 0.06, tc.clone().multiplyScalar(0.8));
  for (const s of [-1, 1]) P.box(M.paint, 0.28, hh, 0.3, s * (w / 2 + 0.05), from + hh / 2, z + 0.06, tc);
}

/** Porch: plank deck from z0 to z1 (front edge), posts + shingled shed roof sloping toward the front. */
function porch(P, M, { w, z0, z1, h = 3.0, roof, post = '#6a4a30', deck = 0.16, rail = false, roofY = null }) {
  const d = z1 - z0, zc = (z0 + z1) / 2;
  P.box(M.wood, w, deck, d, 0, deck / 2, zc, C('#9a7048', 1.5), { uv: 'v', scale: 1.2 });
  P.box(M.timber, w + 0.1, 0.12, 0.14, 0, deck - 0.04, z1 - 0.05, C(post, 1.8));
  const posts = Math.max(2, Math.round(w / 2.8) + 1);
  for (let i = 0; i < posts; i++) {
    const x = -w / 2 + 0.15 + (i / (posts - 1)) * (w - 0.3);
    P.box(M.timber, 0.16, h, 0.16, x, deck + h / 2, z1 - 0.15, C(post, 1.8), { uv: 'v' });
    // brackets
    for (const s of [-1, 1]) if ((s < 0 && i > 0) || (s > 0 && i < posts - 1)) P.box(M.timber, 0.08, 0.5, 0.1, x + s * 0.2, deck + h - 0.25, z1 - 0.15, C(post, 1.8), { rz: s * 0.8 });
  }
  P.box(M.timber, w + 0.2, 0.18, 0.18, 0, deck + h + 0.02, z1 - 0.15, C(post, 1.8));
  const ry = roofY ?? deck + h + 0.12;
  const rise = 0.42;
  const len = Math.hypot(d + 0.4, rise), a = Math.atan2(rise, d + 0.4);
  P.box(M.roof, w + 0.5, 0.1, len, 0, ry + rise / 2, zc + 0.15, C(roof, 1.7), { rx: a, scale: 2 });
  if (rail) {
    const rc = C(post, 1.8);
    for (const s of [-1, 1]) {
      const x0 = s * w / 2;
      P.box(M.timber, 0.08, 0.08, d - 0.2, x0 - s * 0.1, deck + 0.85, zc, rc);
      for (let k = 0; k < 4; k++) P.box(M.timber, 0.05, 0.8, 0.05, x0 - s * 0.1, deck + 0.42, z0 + 0.2 + (k / 3) * (d - 0.4), rc);
    }
  }
}

function chimney(P, M, x, z, y0, h, tint = '#d8c8b0') {
  P.box(M.stone, 0.75, h, 0.75, x, y0 + h / 2, z, C(tint, 2.0), { scale: 1 });
  P.box(M.stone, 0.9, 0.16, 0.9, x, y0 + h + 0.08, z, C(tint, 1.6));
  P.box(M.paint, 0.5, 0.04, 0.5, x, y0 + h + 0.17, z, C('#140c08'));
}

function lanternPair(P, M, xs, y, z, out) { for (const x of xs) out.push(wallLantern(P, M, x, y, z)); }

// ================================================================================================== buildings
const BUILDERS = {
  // --------------------------------------------------------------------------------------- Mine Lift (8 × 7.5 × 7)
  lift(M) {
    const P = new Parts(), model = new THREE.Group(), lamps = [];
    const tim = C('#7a5434', 1.8), dark = C('#3a2a1c'), iron = C('#2c2622'), paint = C('#8e3a2a');
    // hoist house at the back (z −3.4 … −0.6)
    body(P, M, { w: 6.6, z0: -3.4, z1: -0.7, h: 2.7, wall: C('#9a6a44', 1.5) });
    gableRoof(P, M, { w: 6.6, z0: -3.4, z1: -0.7, y: 3.15, rise: 1.0, color: '#6a3a2a' });
    for (const s of [-1, 1]) P.prism(M.wood, 6.6, 1.0, 0.12, 0, 3.15, s < 0 ? -3.4 : -0.7, C('#9a6a44', 1.5), { uv: 'v', scale: 1.4 });
    windowAt(P, M, -2.3, 1.9, -0.6, 0.9, 0.8, { trim: '#e8d8b0', curtains: '#7a2a22' });
    windowAt(P, M, 2.3, 1.9, -0.6, 0.9, 0.8, { trim: '#e8d8b0', curtains: '#7a2a22' });
    chimney(P, M, 2.2, -2.6, 3.0, 2.2);
    // shaft collar: square timber frame around the pit (front centre, 2.6 × 2.6)
    const sz = 1.9; // shaft centre z
    for (const s of [-1, 1]) {
      P.box(M.timber, 3.0, 0.3, 0.3, 0, 0.15, sz + s * 1.35, tim);
      P.box(M.timber, 0.3, 0.3, 2.4, s * 1.35, 0.15, sz, tim);
    }
    // headframe: 4 legs leaning in to a crown at y ≈ 6.6, cross braces, ladder
    const crown = 6.5;
    const legs = [[-1.45, sz - 1.45], [1.45, sz - 1.45], [-1.45, sz + 1.45], [1.45, sz + 1.45]];
    const top = (x, z) => [x * 0.42, z === sz - 1.45 ? sz - 0.62 : sz + 0.62];
    for (const [x, z] of legs) {
      const [tx, tz] = top(x, z);
      const len = Math.hypot(tx - x, crown, tz - z);
      const mid = new THREE.Vector3((x + tx) / 2, crown / 2, (z + tz) / 2);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(tx - x, crown, tz - z).normalize());
      P.add(M.timber, new THREE.BoxGeometry(0.3, len, 0.3), new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)), tim, { uv: 'v' });
    }
    for (const y of [2.2, 4.3]) {
      const k = y / crown;
      const hw = 1.45 + (0.6 - 1.45) * k, hd = 1.45 + (0.62 - 1.45) * k;
      for (const s of [-1, 1]) {
        P.box(M.timber, hw * 2 + 0.3, 0.22, 0.22, 0, y, sz + s * hd, tim);
        P.box(M.timber, 0.22, 0.22, hd * 2 + 0.3, s * hw, y, sz, tim);
      }
    }
    // diagonal braces on the sides
    for (const s of [-1, 1]) P.box(M.timber, 0.14, 2.6, 0.14, s * 1.15, 1.2, sz, tim, { rx: 0.9 });
    // back strut from the crown to the hoist house roof
    P.box(M.timber, 0.26, 4.4, 0.26, 0, 4.4, -0.2, tim, { rx: -0.62 });
    // crown platform + rails
    P.box(M.wood, 2.0, 0.14, 1.9, 0, crown, sz, C('#8a6040', 1.6), { uv: 'v' });
    for (const s of [-1, 1]) P.box(M.metal, 2.0, 0.05, 0.05, 0, crown + 0.6, sz + s * 0.92, iron);
    for (const s of [-1, 1]) P.box(M.metal, 0.05, 0.6, 0.05, s * 0.98, crown + 0.3, sz + 0.92, iron);
    // sheave wheel (animated, own group) on two bearing blocks
    for (const s of [-1, 1]) P.box(M.metal, 0.22, 0.5, 0.3, s * 0.42, crown + 0.3, sz, iron);
    const wheel = new THREE.Group(); wheel.name = 'sheave';
    {
      const W = new Parts();
      W.add(M.metal, new THREE.TorusGeometry(0.62, 0.07, 6, 22), T(0, 0, 0, 0, Math.PI / 2, 0), C('#8e3a2a'));
      for (let i = 0; i < 6; i++) W.box(M.metal, 0.05, 1.2, 0.04, 0, 0, 0, C('#5a2a1c'), { rx: (i / 6) * Math.PI });
      W.cyl(M.metal, 0.12, 0.12, 0.5, 8, 0, 0, 0, iron, { rz: Math.PI / 2 });
      W.build(wheel, { name: 'sheave' });
      wheel.position.set(0, crown + 0.82, sz - 0.05);
    }
    // cable from the wheel down the shaft and back to the drum
    P.box(M.metal, 0.03, crown - 1.6, 0.03, 0, (crown + 2.4) / 2 + 0.6, sz + 0.57, iron);
    P.box(M.metal, 0.03, 0.03, 3.6, 0, crown + 0.3, sz - 2.0, iron, { rx: -0.95 });
    // folding gate at the front of the shaft + hazard posts
    for (let i = 0; i < 9; i++) P.box(M.metal, 0.03, 1.1, 0.03, -1.05 + i * 0.26, 0.85, sz + 1.32, iron);
    P.box(M.metal, 2.3, 0.05, 0.05, 0, 1.38, sz + 1.32, iron);
    P.box(M.metal, 2.3, 0.05, 0.05, 0, 0.36, sz + 1.32, iron);
    for (const s of [-1, 1]) P.box(M.paint, 0.18, 1.3, 0.18, s * 1.5, 0.65, sz + 1.45, C('#d9a21c'));
    // pit (dark) — the cage sinks into it
    P.box(M.pit, 2.45, 0.02, 2.45, 0, 0.012, sz, C('#000000'));
    // sign board hangs from the second brace, facing the yard
    lanternPair(P, M, [-1.6, 1.6], 3.0, sz + 1.25, lamps);
    // crates + a bell
    P.cyl(M.metal, 0.12, 0.2, 0.25, 10, 1.05, 2.0, sz + 1.25, C('#c99a4a'));
    P.build(model, { name: 'lift' });
    model.add(wheel);

    // the cage (moves in Y): iron frame, plank floor, a little lantern
    const cage = new THREE.Group(); cage.name = 'cage';
    {
      const Cg = new Parts();
      const cw = 1.9, ch = 2.35;
      Cg.box(M.paint, cw, 0.1, cw, 0, 0.08, 0, C('#6a4a30'));
      Cg.box(M.paint, cw + 0.1, 0.12, cw + 0.1, 0, ch, 0, C('#3a302a'));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) Cg.box(M.paint, 0.08, ch, 0.08, x * cw / 2, ch / 2, z * cw / 2, C('#3a302a'));
      for (let i = 0; i < 7; i++) {
        for (const s of [-1, 1]) Cg.box(M.paint, 0.03, ch - 0.15, 0.03, s * cw / 2, ch / 2, -cw / 2 + (i + 0.5) * cw / 7, C('#4a3e34'));
        Cg.box(M.paint, 0.03, ch - 0.15, 0.03, -cw / 2 + (i + 0.5) * cw / 7, ch / 2, -cw / 2, C('#4a3e34'));
      }
      Cg.box(M.paint, cw, 0.06, 0.06, 0, 1.1, cw / 2, C('#d9a21c'));
      Cg.box(M.paint, 0.5, 0.35, 0.5, 0.45, 0.28, -0.4, C('#7a5434', 1.2)); // a crate of ore
      Cg.box(M.paint, 0.4, 0.12, 0.4, 0.45, 0.5, -0.4, C('#d9822b'));
      Cg.box(M.glow, 0.14, 0.2, 0.14, 0, ch - 0.25, 0, LAMP);
      Cg.cyl(M.paint, 0.03, 0.03, 0.5, 4, 0, ch + 0.3, 0, C('#2a2420'));
      Cg.build(cage, { name: 'cage', cast: false });
      cage.position.set(0, 0.02, sz);
    }
    model.add(cage);
    return { model, sign: { x: 0, y: 4.95, z: sz + 1.0, w: 3.2 }, door: { x: 0, z: 3.4 }, interior: { x: 0, y: 2.6, z: sz }, cage, wheel, lamps };
  },

  // --------------------------------------------------------------------------------------- Ore Depot (9 × 6 × 7)
  depot(M) {
    const P = new Parts(), model = new THREE.Group(), lamps = [];
    const red = C('#b0442e', 1.75), trim = '#f0dcb4';
    const fz = 2.2; // facade
    body(P, M, { w: 8.4, z0: -3.4, z1: fz, h: 3.6, wall: red });
    gableRoof(P, M, { w: 8.4, z0: -3.4, z1: fz, y: 4.05, rise: 1.4, color: '#5a5a62' });
    P.prism(M.wood, 8.4, 1.4, 0.12, 0, 4.05, -3.4, red, { uv: 'v', scale: 1.4 });
    falseFront(P, M, { w: 8.4, z: fz + 0.1, h: 5.4, top: 'step', color: red, trim });
    // big sliding barn doors: one open (slid left), showing a warm interior
    P.box(M.paint, 3.0, 3.0, 0.1, 0.4, 0.45 + 1.5, fz + 0.15, C('#1a120c'));
    P.box(M.glow, 2.6, 2.6, 0.05, 0.4, 0.45 + 1.3, fz + 0.06, HDR('#ff9a40', 0.7));
    for (const x of [-1.9, -0.1]) {
      P.box(M.wood, 1.75, 3.0, 0.1, x, 0.45 + 1.5, fz + 0.32, C('#b0442e', 1.5), { uv: 'v', scale: 1.2 });
      P.box(M.paint, 1.6, 0.12, 0.04, x, 0.45 + 2.9, fz + 0.38, C(trim));
      P.box(M.paint, 1.6, 0.12, 0.04, x, 0.45 + 0.12, fz + 0.38, C(trim));
      P.box(M.paint, 0.1, 3.0, 0.04, x - 0.82, 0.45 + 1.5, fz + 0.38, C(trim));
      P.box(M.paint, 0.1, 3.0, 0.04, x + 0.82, 0.45 + 1.5, fz + 0.38, C(trim));
      P.box(M.paint, 0.1, 3.3, 0.04, x, 0.45 + 1.5, fz + 0.39, C(trim), { rz: 0.5 });
    }
    P.box(M.metal, 4.6, 0.1, 0.1, -0.5, 3.65, fz + 0.3, C('#2a2420'));
    windowAt(P, M, 3.0, 2.1, fz + 0.21, 1.0, 1.1, { trim, shutters: '#3a5a3a' });
    windowAt(P, M, 0, 4.4, fz + 0.21, 1.4, 0.55, { trim, muntins: false });
    // loading dock
    porch(P, M, { w: 8.4, z0: fz + 0.2, z1: 3.45, h: 2.8, roof: '#5a5a62', roofY: 3.05 });
    lanternPair(P, M, [-3.6, 2.0], 2.7, fz + 0.22, lamps);
    // depot scale on the dock (right)
    P.box(M.metal, 0.9, 0.08, 0.7, 3.2, 0.24, 2.95, C('#5a5048'));
    P.box(M.metal, 0.1, 1.2, 0.1, 3.55, 0.8, 2.75, C('#2a2420'));
    P.cyl(M.metal, 0.22, 0.22, 0.08, 14, 3.55, 1.5, 2.8, C('#c99a4a'), { rx: Math.PI / 2 });
    P.cyl(M.glow, 0.17, 0.17, 0.02, 14, 3.55, 1.5, 2.85, HDR('#fff0d0', 1.1), { rx: Math.PI / 2 });
    P.build(model, { name: 'depot' });
    return { model, sign: { x: 0, y: 4.85, z: fz + 0.24, w: 4.6 }, door: { x: 0.4, z: 3.3 }, interior: { x: 0.4, y: 1.6, z: fz + 1.2 }, lamps };
  },

  // --------------------------------------------------------------------------------------- Rail Shed (9 × 5.5 × 7)
  shed(M) {
    const P = new Parts(), model = new THREE.Group(), lamps = [];
    const green = C('#4a6a44', 1.7), trim = '#f0e0b8', tim = C('#7a5434', 1.8);
    const fz = 3.3;
    // back + side walls, open front bay
    P.box(M.stone, 8.9, 0.4, 6.9, 0, 0.2, -0.15, C('#d8c8b0', 2.0));
    P.box(M.wood, 8.6, 3.4, 0.2, 0, 2.1, -3.3, green, { uv: 'h', scale: 1.4 });
    for (const s of [-1, 1]) P.box(M.wood, 0.2, 3.4, 6.6, s * 4.3, 2.1, -0.05, green, { uv: 'h', scale: 1.4 });
    P.box(M.wood, 8.4, 0.06, 6.4, 0, 0.42, -0.05, C('#7a5a3a', 1.4), { uv: 'v', scale: 1.2 }); // plank floor
    // front frame: posts + big lintel + false-front band for the sign
    for (const s of [-1, 1]) P.box(M.timber, 0.4, 3.6, 0.4, s * 4.1, 2.1, fz, tim, { uv: 'v' });
    P.box(M.timber, 8.6, 0.45, 0.45, 0, 4.0, fz, tim);
    for (const s of [-1, 1]) P.box(M.timber, 0.25, 1.1, 0.25, s * 3.55, 3.45, fz, tim, { rz: s * 0.75 });
    P.box(M.wood, 8.8, 1.3, 0.2, 0, 4.85, fz - 0.05, green, { uv: 'v', scale: 1.4 });
    P.box(M.paint, 9.2, 0.18, 0.4, 0, 5.52, fz, C(trim));
    P.box(M.paint, 9.0, 0.12, 0.3, 0, 4.2, fz + 0.1, C(trim));
    gableRoof(P, M, { w: 8.6, z0: -3.3, z1: fz - 0.1, y: 4.2, rise: 1.1, color: '#7a4a2a', overhang: 0.3 });
    P.prism(M.wood, 8.6, 1.1, 0.12, 0, 4.2, -3.3, green, { uv: 'v', scale: 1.4 });
    // inside: two rail stubs, a parked cart, tool wall, workbench
    for (const tx of [-2.0, 2.0]) {
      for (const s of [-0.5, 0.5]) P.box(M.metal, 0.07, 0.08, 6.0, tx + s, 0.49, 0.0, C('#8a8e94'));
      for (let k = 0; k < 9; k++) P.box(M.timber, 1.4, 0.06, 0.2, tx, 0.45, -2.8 + k * 0.7, C('#5a3a22', 1.6));
      P.box(M.paint, 1.4, 0.5, 0.2, tx, 0.7, -2.95, C('#d9a21c'));
    }
    {
      const cx = -2.0, cz = 0.3;
      P.box(M.paint, 1.0, 0.55, 1.35, cx, 0.95, cz, C('#6b3d24', 1.2));
      P.box(M.metal, 1.08, 0.07, 1.42, cx, 1.25, cz, C('#2a2420'));
      for (const [x, z] of [[-0.42, -0.45], [0.42, -0.45], [-0.42, 0.45], [0.42, 0.45]]) P.cyl(M.metal, 0.16, 0.16, 0.07, 12, cx + x, 0.62, cz + z, C('#2a2420'), { rz: Math.PI / 2 });
      P.box(M.paint, 0.8, 0.2, 1.1, cx, 1.27, cz, C('#d9822b'));
    }
    P.box(M.wood, 2.2, 0.1, 0.7, 2.6, 1.3, -2.7, C('#8a6040', 1.5));
    for (const x of [1.6, 3.6]) P.box(M.timber, 0.1, 0.9, 0.1, x, 0.85, -2.5, tim);
    for (let i = 0; i < 5; i++) P.box(M.metal, 0.05, 1.0, 0.05, -0.8 + i * 0.4, 2.3, -3.17, C('#4a4440'), { rz: (i - 2) * 0.12 });
    P.box(M.wood, 2.2, 0.12, 0.2, -0.0, 2.9, -3.15, C('#6a4a30', 1.5));
    // hanging work lamp inside
    P.box(M.metal, 0.02, 1.0, 0.02, 0, 3.6, 0, C('#2a2420'));
    P.cyl(M.paint, 0.08, 0.4, 0.25, 12, 0, 3.0, 0, C('#2f4a3a'), { open: true });
    P.add(M.glow, new THREE.SphereGeometry(0.1, 8, 6), T(0, 2.88, 0), LAMP);
    lanternPair(P, M, [-4.1, 4.1], 2.9, fz + 0.2, lamps);
    P.build(model, { name: 'shed' });
    return { model, sign: { x: 0, y: 4.85, z: fz + 0.07, w: 4.8 }, door: { x: 0, z: 3.3 }, interior: { x: 0, y: 2.8, z: 0 }, lamps };
  },

  // --------------------------------------------------------------------------------------- Bunkhouse (9 × 6 × 7)
  bunkhouse(M) {
    const P = new Parts(), model = new THREE.Group(), lamps = [];
    const log = C('#a0703e', 1.6), trim = '#f4e2bc';
    const fz = 1.8;
    // log walls (stacked half-round logs) on a stone footing
    P.box(M.stone, 8.6, 0.5, 5.5, 0, 0.25, -0.85, C('#d8c8b0', 2.0));
    for (let i = 0; i < 9; i++) {
      const y = 0.68 + i * 0.36;
      P.cyl(M.timber, 0.19, 0.19, 8.7, 8, 0, y, fz, log, { rz: Math.PI / 2, uv: 'v' });
      P.cyl(M.timber, 0.19, 0.19, 8.7, 8, 0, y, -3.4, log, { rz: Math.PI / 2, uv: 'v' });
      for (const s of [-1, 1]) P.cyl(M.timber, 0.19, 0.19, 5.6, 8, s * 4.15, y + 0.18, -0.8, log, { rx: Math.PI / 2, uv: 'v' });
    }
    P.box(M.wood, 8.2, 3.3, 5.0, 0, 2.15, -0.8, C('#7a5030', 1.3), { uv: 'h' }); // infill behind the logs
    // gable facing the yard (ridge along z), sign on the gable board
    gableRoof(P, M, { w: 8.6, z0: -3.4, z1: fz + 0.15, y: 3.75, rise: 2.0, color: '#8a3a2a', overhang: 0.45 });
    P.prism(M.wood, 8.4, 2.0, 0.14, 0, 3.75, fz + 0.05, C('#b88a52', 1.5), { uv: 'v', scale: 1.0 });
    P.prism(M.wood, 8.4, 2.0, 0.14, 0, 3.75, -3.4, C('#b88a52', 1.5), { uv: 'v', scale: 1.0 });
    P.box(M.paint, 0.3, 0.3, 0.3, 0, 5.75, fz + 0.3, C(trim));
    chimney(P, M, -2.8, -1.6, 3.4, 3.0);
    doorAt(P, M, 0, fz + 0.2, 1.1, 2.15, { color: '#6a3a22', trim, transom: false, y0: 0.5 });
    windowAt(P, M, -2.6, 2.0, fz + 0.22, 1.2, 1.1, { trim, curtains: '#a8402e', box: true });
    windowAt(P, M, 2.6, 2.0, fz + 0.22, 1.2, 1.1, { trim, curtains: '#a8402e', box: true });
    windowAt(P, M, 0, 4.6, fz + 0.12, 0.8, 0.6, { trim, glass: WIN2 });
    // porch with railings, a bench and a rocking chair silhouette
    porch(P, M, { w: 8.6, z0: fz + 0.2, z1: 3.45, h: 2.6, roof: '#8a3a2a', rail: true, deck: 0.5, roofY: 3.2 });
    P.box(M.wood, 1.6, 0.08, 0.45, -2.5, 0.95, fz + 0.55, C('#8a5a34', 1.6));
    for (const x of [-3.2, -1.8]) P.box(M.timber, 0.08, 0.45, 0.4, x, 0.72, fz + 0.55, C('#5a3a22', 1.6));
    P.box(M.wood, 1.6, 0.5, 0.06, -2.5, 1.25, fz + 0.33, C('#8a5a34', 1.6));
    P.box(M.cloth, 0.5, 0.06, 0.4, -2.9, 1.01, fz + 0.55, C('#c84a3a'));
    // firewood stack by the wall
    for (let i = 0; i < 6; i++) P.cyl(M.timber, 0.11, 0.11, 0.9, 7, 3.7 - (i % 3) * 0.24, 0.62 + Math.floor(i / 3) * 0.2, 2.6, C('#9a6a3a', 1.6), { rx: Math.PI / 2 });
    lanternPair(P, M, [-0.95, 0.95], 2.85, fz + 0.22, lamps);
    P.build(model, { name: 'bunkhouse' });
    return { model, sign: { x: 0, y: 3.95, z: 3.38, w: 3.4 }, door: { x: 0, z: 3.25 }, interior: { x: 0, y: 2.0, z: 2.6 }, lamps };
  },

  // --------------------------------------------------------------------------------------- Hiring Hall (9 × 6.5 × 7)
  hall(M) {
    const P = new Parts(), model = new THREE.Group(), lamps = [];
    const teal = C('#2e8a86', 1.0), trim = '#ffd27a', cream = C('#f2e2c0', 1.0);
    const fz = 2.3;
    body(P, M, { w: 8.4, z0: -3.4, z1: fz, h: 3.7, wall: teal, wallMat: 'paint' });
    gableRoof(P, M, { w: 8.4, z0: -3.4, z1: fz, y: 4.15, rise: 1.3, color: '#b03a3a' });
    P.prism(M.paint, 8.4, 1.3, 0.12, 0, 4.15, -3.4, teal);
    falseFront(P, M, { w: 8.4, z: fz + 0.1, h: 5.6, top: 'arch', color: cream, trim, wallMat: 'paint' });
    // big display window (left) showing the capsule machine inside + a poster (right of the door)
    const wx = -2.1, wy = 2.1, ww = 2.9, wh = 2.2;
    P.box(M.paint, ww, wh, 1.4, wx, wy, fz - 0.62, C('#3a1a2a'));              // interior box (dark plum)
    P.box(M.glow, ww - 0.1, wh - 0.1, 0.04, wx, wy, fz - 1.3, HDR('#ffb060', 0.9)); // warm back wall
    // capsule machine silhouette: red base, glass globe full of capsules
    P.box(M.paint, 0.8, 0.9, 0.6, wx, 1.05 + 0.45, fz - 0.8, C('#c0302a'));
    P.box(M.metal, 0.86, 0.08, 0.66, wx, 1.95, fz - 0.8, C('#c99a4a'));
    P.add(M.glow, new THREE.SphereGeometry(0.5, 14, 10), T(wx, 2.45, fz - 0.8), HDR('#ffe6c0', 1.15));
    const capCols = ['#ff4a5a', '#ffd23a', '#3ad0ff', '#b46aff', '#5aff8a', '#ff8a3a'];
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, r = 0.18 + (i % 3) * 0.1, y = 2.2 + (i % 4) * 0.12;
      P.add(M.glow, new THREE.SphereGeometry(0.09, 8, 6), T(wx + Math.cos(a) * r, y, fz - 0.8 + 0.1 + Math.sin(a) * r * 0.4), HDR(capCols[i % capCols.length], 1.3));
    }
    P.cyl(M.metal, 0.12, 0.12, 0.08, 10, wx + 0.22, 1.6, fz - 0.48, C('#c99a4a'), { rx: Math.PI / 2 });
    // window frame (no glass: you see straight in)
    const tc = C(trim);
    P.box(M.paint, ww + 0.3, 0.16, 0.2, wx, wy + wh / 2 + 0.08, fz + 0.12, tc);
    P.box(M.paint, ww + 0.4, 0.12, 0.34, wx, wy - wh / 2 - 0.06, fz + 0.16, tc);
    for (const s of [-1, 1]) P.box(M.paint, 0.16, wh, 0.2, wx + s * (ww / 2 + 0.08), wy, fz + 0.12, tc);
    // striped awning over the display window (cloth, alternating stripes)
    for (let i = 0; i < 8; i++) {
      const x = wx - ww / 2 - 0.1 + (i + 0.5) * ((ww + 0.2) / 8);
      P.box(M.cloth, (ww + 0.2) / 8, 0.04, 1.0, x, wy + wh / 2 + 0.55, fz + 0.55, C(i % 2 ? '#f4ead8' : '#c8302a'), { rx: 0.45 });
      P.box(M.cloth, (ww + 0.2) / 8, 0.22, 0.03, x, wy + wh / 2 + 0.2, fz + 0.98, C(i % 2 ? '#f4ead8' : '#c8302a'));
    }
    doorAt(P, M, 1.15, fz + 0.2, 1.1, 2.3, { color: '#7a2a2a', trim, transom: true, y0: 0.45 });
    windowAt(P, M, 3.1, 2.2, fz + 0.22, 0.9, 1.2, { trim, curtains: '#ffd27a' });
    windowAt(P, M, -2.0, 4.55, fz + 0.21, 1.0, 0.6, { trim, glass: WIN2 });
    windowAt(P, M, 2.0, 4.55, fz + 0.21, 1.0, 0.6, { trim, glass: WIN2 });
    // flags on the roof
    for (const [x, col] of [[-3.2, '#ff5a6a'], [0, '#ffd23a'], [3.2, '#3ad0ff']]) {
      P.box(M.metal, 0.05, 1.6, 0.05, x, 6.1, fz - 0.2, C('#2a2420'));
      P.add(M.cloth, new THREE.PlaneGeometry(0.7, 0.42), T(x + 0.37, 6.65, fz - 0.2, 0, 0.25, 0), C(col));
    }
    // porch deck (no roof: the awning + bunting do the job)
    P.box(M.wood, 8.6, 0.16, 1.0, 0, 0.08, 2.95, C('#9a7048', 1.5), { uv: 'v', scale: 1.2 });
    for (const s of [-1, 1]) P.box(M.timber, 0.16, 3.6, 0.16, s * 4.15, 1.8, 3.35, C('#6a4a30', 1.8), { uv: 'v' });
    lanternPair(P, M, [0.25, 2.05], 2.75, fz + 0.22, lamps);
    // bunting from the facade top to the porch posts
    for (const [a, b] of [[[-4.15, 3.6, 3.35], [0, 5.3, fz + 0.3]], [[0, 5.3, fz + 0.3], [4.15, 3.6, 3.35]]]) {
      const pts = sagPoints(new THREE.Vector3(...a), new THREE.Vector3(...b), 0.35, 14);
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        const mid = p.clone().add(q).multiplyScalar(0.5);
        const pen = new THREE.BufferGeometry();
        pen.setAttribute('position', new THREE.Float32BufferAttribute([p.x, p.y, p.z, q.x, q.y, q.z, mid.x, mid.y - 0.3, mid.z], 3));
        pen.computeVertexNormals();
        P.add(M.cloth, pen, null, C(capCols[i % capCols.length]));
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        const len = p.distanceTo(q);
        const m = new THREE.Matrix4().lookAt(p, q, new THREE.Vector3(0, 1, 0)).setPosition(p.clone().add(q).multiplyScalar(0.5));
        P.add(M.metal, new THREE.BoxGeometry(0.015, 0.015, len), m, C('#2a2420'));
      }
    }
    P.build(model, { name: 'hall' });
    return { model, sign: { x: 0, y: 5.05, z: fz + 0.24, w: 4.6 }, door: { x: 1.15, z: 3.3 }, interior: { x: -2.1, y: 2.4, z: fz + 0.6 }, lamps };
  },

  // --------------------------------------------------------------------------------------- Gem Vault (10 × 6.5 × 7)
  vault(M) {
    const P = new Parts(), model = new THREE.Group(), lamps = [];
    const stone = C('#d8ccb8', 2.2), trim = '#e8d2a0', gold = C('#c99a4a');
    const fz = 2.9, W = 9.6, H = 4.9;
    // footing + side/back walls (walk-in room ~8 × 5.6)
    P.box(M.stone, W + 0.3, 0.3, 6.8, 0, 0.15, -0.15, C('#c8b8a0', 2.0));
    P.box(M.stone, W, H, 0.5, 0, H / 2 + 0.3, -3.25, stone, { scale: 1.3 });
    for (const s of [-1, 1]) P.box(M.stone, 0.5, H, 6.2, s * (W / 2 - 0.25), H / 2 + 0.3, -0.15, stone, { scale: 1.3 });
    // front wall with a big round-top opening (5.2 wide, 3.0 + arch)
    P.add(M.stone, archWallGeo(W, H, 0.55, 5.2, 2.6), T(0, 0.3, fz), stone, { scale: 1.3 });
    // inside: plank floor, warm panelled back wall, brass rail
    P.box(M.wood, W - 1.0, 0.05, 6.0, 0, 0.33, -0.2, C('#8a5a3a', 1.3), { uv: 'v' });
    P.box(M.wood, W - 1.1, 2.0, 0.08, 0, 1.3, -2.96, C('#6a3a2a', 1.4), { uv: 'v' });
    P.box(M.metal, W - 1.1, 0.06, 0.1, 0, 2.35, -2.9, gold);
    for (const s of [-1, 1]) P.box(M.wood, 0.08, 2.0, 5.4, s * (W / 2 - 0.54), 1.3, -0.2, C('#6a3a2a', 1.4), { uv: 'v' });
    P.box(M.paint, W - 1.0, 0.25, 6.0, 0, H + 0.2, -0.2, C('#3a2a24')); // ceiling
    // chandelier-ish lamp inside
    P.cyl(M.metal, 0.6, 0.6, 0.05, 16, 0, 3.6, -0.6, gold, { open: true });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; P.add(M.glow, new THREE.SphereGeometry(0.08, 8, 6), T(Math.cos(a) * 0.6, 3.68, -0.6 + Math.sin(a) * 0.6), LAMP); }
    P.box(M.metal, 0.02, 1.3, 0.02, 0, 4.3, -0.6, C('#2a2420'));
    // facade: pilasters, cornice, pediment with the "EST." plate
    for (const x of [-4.4, -3.1, 3.1, 4.4]) {
      P.box(M.stone, 0.55, H - 0.4, 0.3, x, H / 2 + 0.1, fz + 0.4, C('#efe2cc', 2.2), { scale: 1.1 });
      P.box(M.paint, 0.7, 0.25, 0.42, x, 0.42, fz + 0.4, C(trim));
      P.box(M.paint, 0.7, 0.2, 0.42, x, H - 0.05, fz + 0.4, C(trim));
    }
    P.box(M.paint, W + 0.4, 0.3, 0.7, 0, H + 0.38, fz + 0.25, C(trim));
    P.box(M.stone, W + 0.2, 0.7, 0.55, 0, H + 0.85, fz + 0.15, C('#efe2cc', 2.2));
    P.prism(M.stone, 6.0, 1.15, 0.45, 0, H + 1.2, fz + 0.15, C('#efe2cc', 2.2), { scale: 1.1 });
    P.prism(M.paint, 6.4, 1.3, 0.2, 0, H + 1.12, fz + 0.02, C(trim));
    // keystone + brass trim around the arch
    P.box(M.paint, 0.5, 0.7, 0.3, 0, 3.0 + 2.6 - 0.05 + 0.3, fz + 0.3, C(trim));
    P.add(M.metal, new THREE.TorusGeometry(2.62, 0.06, 5, 24, Math.PI), T(0, 0.3 + 2.6, fz + 0.3), gold);
    for (const s of [-1, 1]) P.box(M.metal, 0.12, 2.6, 0.12, s * 2.62, 0.3 + 1.3, fz + 0.3, gold);
    // the huge round vault door, swung open against the inside of the front wall (left)
    {
      const dx = -3.55, dz = fz - 1.25;
      P.cyl(M.metal, 1.35, 1.35, 0.45, 28, dx, 1.75, dz, C('#8a8e94', 0.9), { rx: Math.PI / 2, ry: 1.35 });
      P.add(M.metal, new THREE.TorusGeometry(1.22, 0.07, 6, 28), T(dx + 0.24, 1.75, dz - 0.05, 0, 1.35 + Math.PI / 2, 0), gold);
      P.cyl(M.metal, 0.35, 0.35, 0.18, 16, dx + 0.32, 1.75, dz - 0.06, gold, { rz: Math.PI / 2, ry: -0.22 });
      for (let i = 0; i < 4; i++) P.box(M.metal, 0.07, 1.0, 0.07, dx + 0.42, 1.75, dz - 0.08, gold, { rx: (i / 4) * Math.PI, ry: -0.22 });
      // hinge block
      P.box(M.metal, 0.35, 2.4, 0.35, -2.7, 1.6, fz - 0.4, C('#3a3632'));
    }
    // steps up to the opening
    P.box(M.stone, 5.6, 0.16, 0.5, 0, 0.08, fz + 0.5, C('#c8b8a0', 2.0));
    lanternPair(P, M, [-3.75, 3.75], 3.0, fz + 0.55, lamps);
    P.build(model, { name: 'vault' });
    // shelf slots for the logistics agent (model-local, against the inner walls, facing into the room)
    const shelves = [
      { x: -2.6, z: -2.55, ry: 0 }, { x: 0, z: -2.55, ry: 0 }, { x: 2.6, z: -2.55, ry: 0 },
      { x: -4.05, z: -0.4, ry: Math.PI / 2 }, { x: 4.05, z: -0.4, ry: -Math.PI / 2 },
    ];
    return { model, sign: { x: 0, y: H + 0.85, z: fz + 0.44, w: 3.4 }, door: { x: 0, z: 3.3 }, interior: { x: 0, y: 2.6, z: -0.6 }, shelves, lamps };
  },

  // --------------------------------------------------------------------------------------- Company Office (9 × 6.5 × 7)
  office(M) {
    const P = new Parts(), model = new THREE.Group(), lamps = [];
    const navy = C('#34507a', 1.0), trim = '#f2e6c8', cream = C('#f2e6c8');
    const fz = 2.0;
    body(P, M, { w: 8.2, z0: -3.4, z1: fz, h: 4.6, wall: navy, wallMat: 'paint' });
    gableRoof(P, M, { w: 8.2, z0: -3.4, z1: fz, y: 5.05, rise: 1.0, color: '#3a4a3a' });
    P.prism(M.paint, 8.2, 1.0, 0.12, 0, 5.05, -3.4, navy);
    falseFront(P, M, { w: 8.2, z: fz + 0.1, h: 5.85, top: 'pediment', color: C('#f2e6c8', 1.0), trim: '#c99a4a', wallMat: 'paint' });
    // a darker band behind the ground floor (two-storey look)
    P.box(M.paint, 8.4, 0.16, 0.36, 0, 3.0, fz + 0.24, C('#c99a4a'));
    doorAt(P, M, 0, fz + 0.21, 1.3, 2.35, { color: '#2a3a5a', trim, transom: true, y0: 0.45, double: true });
    windowAt(P, M, -2.6, 2.0, fz + 0.22, 1.5, 1.3, { trim, curtains: '#7a2a3a' });
    windowAt(P, M, 2.6, 2.0, fz + 0.22, 1.5, 1.3, { trim, curtains: '#7a2a3a' });
    for (const x of [-2.8, 2.8]) windowAt(P, M, x, 4.0, fz + 0.22, 1.0, 1.0, { trim, shutters: '#2a3a5a' });
    // clock on the false front + the company crest plate
    // balcony over the porch
    P.box(M.wood, 8.4, 0.14, 1.3, 0, 3.15, fz + 0.75, C('#8a6040', 1.5), { uv: 'v' });
    for (let i = 0; i < 22; i++) P.box(M.paint, 0.05, 0.62, 0.05, -4.1 + i * (8.2 / 21), 3.52, fz + 1.35, cream);
    P.box(M.paint, 8.4, 0.08, 0.1, 0, 3.86, fz + 1.35, cream);
    for (const s of [-1, 1]) P.box(M.paint, 0.08, 0.08, 1.3, s * 4.15, 3.86, fz + 0.75, cream);
    for (const x of [-4.0, -1.3, 1.3, 4.0]) P.box(M.timber, 0.18, 3.0, 0.18, x, 1.6, fz + 1.35, C('#6a4a30', 1.8), { uv: 'v' });
    P.box(M.wood, 8.4, 0.16, 1.5, 0, 0.08, fz + 0.75, C('#9a7048', 1.5), { uv: 'v', scale: 1.2 });
    // flagpole with the company flag
    P.box(M.metal, 0.06, 2.4, 0.06, 3.4, 6.9, fz - 0.6, C('#c99a4a'));
    P.add(M.cloth, new THREE.PlaneGeometry(1.0, 0.6), T(3.92, 7.7, fz - 0.6, 0, 0.2, 0), C('#d8a83a'));
    lanternPair(P, M, [-0.95, 0.95], 2.75, fz + 0.22, lamps);
    P.build(model, { name: 'office' });
    return { model, sign: { x: 0, y: 4.72, z: fz + 0.25, w: 3.4 }, clock: { x: 0, y: 6.1, z: fz + 0.3, r: 0.55 }, door: { x: 0, z: 3.3 }, interior: { x: 0, y: 2.6, z: fz + 1.0 }, lamps };
  },
};

/** Build the procedural model for a building id (see TOWN.buildings). */
export function buildBuilding(id, M) {
  const fn = BUILDERS[id];
  if (!fn) throw new Error(`[undertown] no builder for ${id}`);
  const r = fn(M);
  r.model.name = `building_${id}`;
  return r;
}
