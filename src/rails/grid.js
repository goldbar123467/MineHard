// BEDROCK VAULT — rails: track grid, auto-connecting tile shapes, pathfinding and ride routes. OWNER: rails agent.
// Pure logic (no THREE, no DOM) so it can be unit-tested in node.
//
// Cells: (c, r) on the TOWN grid (data.js). Sides / directions: 0 = N (-z), 1 = E (+x), 2 = S (+z), 3 = W (-x).
// A tile's ARMS are its track neighbours (Minecraft-style auto-connect). Shapes (canonical arms, model space, +Z = S):
//   straight {N,S} · curve {S,E} · tee {N,S,E} · cross {all} · end {S} (buffer stop at the centre) · single {} (lone tile)
// A model rotated by k quarter turns (rotation.y = k·π/2) maps side d → (d − k) mod 4.
// Moving through a tile (entered through side a): straight / cross → straight on · curve → the other arm ·
// tee → any other arm (it is a switch) · end / single → dead end (only a destination).

import { TOWN, ZONES, townStations } from '../core/data.js';

export const COLS = TOWN.cols, ROWS = TOWN.rows, CELL = TOWN.cell;
export const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
export const opp = (d) => (d + 2) & 3;
const BIT = [1, 2, 4, 8];

export const key = (c, r) => `${c},${r}`;
export function parseKey(k) { const i = k.indexOf(','); return { c: +k.slice(0, i), r: +k.slice(i + 1) }; }
export const inBounds = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
export const idx = (c, r) => r * COLS + c;

/** World centre of a cell (x, z). */
export function cellWorld(c, r, out = { x: 0, z: 0 }) {
  const Z = ZONES.undertown;
  out.x = Z.center.x - Z.hw + (c + 0.5) * CELL;
  out.z = Z.center.z - Z.hd + (r + 0.5) * CELL;
  return out;
}
/** Cell under a world point (may be out of bounds). */
export function worldCell(x, z, out = { c: 0, r: 0 }) {
  const Z = ZONES.undertown;
  out.c = Math.floor((x - (Z.center.x - Z.hw)) / CELL);
  out.r = Math.floor((z - (Z.center.z - Z.hd)) / CELL);
  return out;
}

// ---------------------------------------------------------------------------------------------- shapes
const CANON = { straight: [0, 2], curve: [2, 1], tee: [0, 2, 1], cross: [0, 1, 2, 3], end: [2] };
/** mask (bits N=1 E=2 S=4 W=8) → { type, rot } */
export const SHAPES = (() => {
  const out = new Array(16);
  out[0] = { type: 'single', rot: 0 };
  for (let m = 1; m < 16; m++) {
    for (const [type, arms] of Object.entries(CANON)) {
      for (let k = 0; k < 4 && !out[m]; k++) {
        let mm = 0;
        for (const a of arms) mm |= BIT[(a - k + 4) & 3];
        if (mm === m) out[m] = { type, rot: k };
      }
      if (out[m]) break;
    }
  }
  return out;
})();
export const TYPES = ['straight', 'curve', 'tee', 'cross', 'end', 'single'];
export const hasArm = (mask, d) => (mask & BIT[d]) !== 0;

/** Exits allowed when entering a tile of `mask` through side `a` (a = -1: starting at the tile's centre). */
export function exitsFrom(mask, a, out) {
  out.length = 0;
  const { type } = SHAPES[mask];
  if (a < 0) { for (let d = 0; d < 4; d++) if (hasArm(mask, d)) out.push(d); return out; }
  if (type === 'straight' || type === 'cross') { if (hasArm(mask, opp(a))) out.push(opp(a)); }
  else if (type === 'curve' || type === 'tee') { for (let d = 0; d < 4; d++) if (d !== a && hasArm(mask, d)) out.push(d); }
  return out; // end / single: dead end
}

// ---------------------------------------------------------------------------------------------- stations
/** { id: { name, c, r, x, z (world) } } from data.js townStations(). */
export function stationCells() {
  const Z = ZONES.undertown;
  const out = {};
  for (const [id, s] of Object.entries(townStations())) {
    const c = Math.floor((s.x + Z.hw) / CELL), r = Math.floor((s.z + Z.hd) / CELL);
    out[id] = { id, name: s.name, c, r, x: Z.center.x + s.x, z: Z.center.z + s.z };
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- grid
export function createGrid() {
  const cells = new Uint8Array(COLS * ROWS);
  let count = 0;
  let version = 0;
  const has = (c, r) => inBounds(c, r) && cells[idx(c, r)] === 1;
  function mask(c, r) {
    let m = 0;
    for (let d = 0; d < 4; d++) if (has(c + DX[d], r + DZ[d])) m |= BIT[d];
    return m;
  }
  function set(c, r, on) {
    if (!inBounds(c, r)) return false;
    const i = idx(c, r);
    const v = on ? 1 : 0;
    if (cells[i] === v) return false;
    cells[i] = v; count += on ? 1 : -1; version++;
    return true;
  }
  function clear() { cells.fill(0); count = 0; version++; }
  function forEach(fn) { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (cells[idx(c, r)]) fn(c, r); }

  // BFS over (cell, entry side) states so tile connections (curves, crossings, switches) are respected.
  const prev = new Int32Array(COLS * ROWS * 4);
  const seen = new Uint8Array(COLS * ROWS * 4);
  const queue = new Int32Array(COLS * ROWS * 4);
  const exits = [];
  /** Cells from (c0,r0) to (c1,r1) following the track, or null. → [{ c, r }] */
  function findPath(c0, r0, c1, r1) {
    if (!has(c0, r0) || !has(c1, r1)) return null;
    if (c0 === c1 && r0 === r1) return [{ c: c0, r: r0 }];
    seen.fill(0);
    let qh = 0, qt = 0;
    const startMask = mask(c0, r0);
    exitsFrom(startMask, -1, exits);
    // state id = cellIndex * 4 + entrySide
    for (const d of exits) {
      const c = c0 + DX[d], r = r0 + DZ[d];
      const s = idx(c, r) * 4 + opp(d);
      if (seen[s]) continue;
      seen[s] = 1; prev[s] = -1; queue[qt++] = s;
    }
    let goal = -1;
    while (qh < qt) {
      const s = queue[qh++];
      const ci = s >> 2, a = s & 3;
      const c = ci % COLS, r = (ci / COLS) | 0;
      if (c === c1 && r === r1) { goal = s; break; }
      exitsFrom(mask(c, r), a, exits);
      for (const d of exits) {
        const nc = c + DX[d], nr = r + DZ[d];
        if (!has(nc, nr)) continue;
        const ns = idx(nc, nr) * 4 + opp(d);
        if (seen[ns]) continue;
        seen[ns] = 1; prev[ns] = s; queue[qt++] = ns;
      }
    }
    if (goal < 0) return null;
    const out = [];
    for (let s = goal; s !== -1; s = prev[s]) { const ci = s >> 2; out.push({ c: ci % COLS, r: (ci / COLS) | 0 }); }
    out.push({ c: c0, r: r0 });
    out.reverse();
    return out;
  }

  return {
    cells, has, mask, set, clear, forEach, findPath,
    shape: (c, r) => SHAPES[mask(c, r)],
    get count() { return count; },
    get version() { return version; },
  };
}

// ---------------------------------------------------------------------------------------------- routes
// A route is the exact centre line a cart follows through a list of cells: straight pieces between edge midpoints,
// quarter arcs (radius = half a cell, centred on the shared cell corner) for turns. Sampled every ~STEP metres.
const STEP = 0.25;
const H = CELL / 2;

/** Stop point of a tile (where carts park): centre; curves: arc midpoint; ends: 0.72 m toward the arm. → local {x,z} */
function stopLocal(mask) {
  const { type } = SHAPES[mask];
  if (type === 'curve') {
    let cx = 0, cz = 0;
    for (let d = 0; d < 4; d++) if (hasArm(mask, d)) { cx += DX[d]; cz += DZ[d]; }
    const k = H * (1 - Math.SQRT1_2); // corner (cx,cz)*H, pulled back toward the centre by the radius
    return { x: cx * k, z: cz * k };
  }
  if (type === 'end') {
    for (let d = 0; d < 4; d++) if (hasArm(mask, d)) return { x: DX[d] * 0.72, z: DZ[d] * 0.72 };
  }
  return { x: 0, z: 0 };
}

/**
 * Build the sampled centre line for a cell path. `maskOf(c, r)` gives tile masks.
 * → { n, x: Float32Array, z, tx, tz (unit tangent), k (signed curvature: + = left turn), s (cumulative m),
 *     length, joints: Float32Array (distances of cell-edge crossings), cells, endDir }
 */
export function buildRoute(cells, maskOf) {
  const px = [], pz = [], ptx = [], ptz = [], pk = [];
  const joints = [];
  const P = { x: 0, z: 0 };
  const push = (x, z, tx, tz, k) => {
    const n = px.length;
    if (n && Math.abs(px[n - 1] - x) < 1e-4 && Math.abs(pz[n - 1] - z) < 1e-4) { ptx[n - 1] = tx; ptz[n - 1] = tz; pk[n - 1] = k; return; }
    px.push(x); pz.push(z); ptx.push(tx); ptz.push(tz); pk.push(k);
  };
  const line = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 1e-5) return;
    const n = Math.max(1, Math.ceil(L / STEP));
    const tx = (bx - ax) / L, tz = (bz - az) / L;
    for (let i = 0; i <= n; i++) push(ax + (bx - ax) * (i / n), az + (bz - az) * (i / n), tx, tz, 0);
  };
  // arc around centre (ox,oz) radius R from angle a0 to a1 (radians, atan2(z, x) convention)
  const arc = (ox, oz, R, a0, a1) => {
    const L = Math.abs(a1 - a0) * R;
    const n = Math.max(2, Math.ceil(L / STEP));
    const dir = Math.sign(a1 - a0);
    // tangent of (cos a, sin a) with increasing a is (-sin a, cos a). Seen from above (x right, +z toward the
    // bottom of the screen) increasing atan2(z, x) turns clockwise = a RIGHT turn → k < 0 (k > 0 = left turn).
    const k = -dir / R;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      push(ox + Math.cos(a) * R, oz + Math.sin(a) * R, -Math.sin(a) * dir, Math.cos(a) * dir, k);
    }
  };
  // piece inside a cell from side a's midpoint (a = -1: from the stop point) to side b's midpoint (b = -1: to the stop point)
  const piece = (c, r, a, b) => {
    cellWorld(c, r, P);
    const m = maskOf(c, r);
    const sp = stopLocal(m);
    const sx = P.x + sp.x, sz = P.z + sp.z;
    const ex = (d) => P.x + DX[d] * H, ez = (d) => P.z + DZ[d] * H;
    if (a >= 0 && b >= 0) {
      if (b === opp(a)) { line(ex(a), ez(a), ex(b), ez(b)); return; }
      // quarter arc around the corner shared by sides a and b
      const ox = P.x + (DX[a] + DX[b]) * H, oz = P.z + (DZ[a] + DZ[b]) * H;
      const a0 = Math.atan2(ez(a) - oz, ex(a) - ox), a1raw = Math.atan2(ez(b) - oz, ex(b) - ox);
      let a1 = a1raw; while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a1 - a0 < -Math.PI) a1 += 2 * Math.PI;
      arc(ox, oz, H, a0, a1);
      return;
    }
    const type = SHAPES[m].type;
    if (type === 'curve') {
      // half of the arc: between the arc midpoint and the edge of side d
      const arms = []; for (let d = 0; d < 4; d++) if (hasArm(m, d)) arms.push(d);
      const ox = P.x + (DX[arms[0]] + DX[arms[1]]) * H, oz = P.z + (DZ[arms[0]] + DZ[arms[1]]) * H;
      const am = Math.atan2(sz - oz, sx - ox);
      if (a < 0 && b >= 0 && hasArm(m, b)) {
        let a1 = Math.atan2(ez(b) - oz, ex(b) - ox); while (a1 - am > Math.PI) a1 -= 2 * Math.PI; while (a1 - am < -Math.PI) a1 += 2 * Math.PI;
        arc(ox, oz, H, am, a1); return;
      }
      if (b < 0 && a >= 0 && hasArm(m, a)) {
        let a0 = Math.atan2(ez(a) - oz, ex(a) - ox); while (am - a0 > Math.PI) a0 += 2 * Math.PI; while (am - a0 < -Math.PI) a0 -= 2 * Math.PI;
        arc(ox, oz, H, a0, am); return;
      }
    }
    if (a < 0 && b >= 0) line(sx, sz, ex(b), ez(b));
    else if (b < 0 && a >= 0) line(ex(a), ez(a), sx, sz);
  };

  const n = cells.length;
  let endDir = 0;
  if (n === 1) {
    cellWorld(cells[0].c, cells[0].r, P);
    const sp = stopLocal(maskOf(cells[0].c, cells[0].r));
    push(P.x + sp.x, P.z + sp.z, 0, 1, 0);
  }
  for (let i = 0; i < n && n > 1; i++) {
    const cur = cells[i];
    const a = i > 0 ? sideTo(cur, cells[i - 1]) : -1;
    const b = i < n - 1 ? sideTo(cur, cells[i + 1]) : -1;
    if (i > 0) joints.push(px.length - 1); // index of the edge sample (converted to distances below)
    piece(cur.c, cur.r, a, b);
    if (i === n - 1) endDir = opp(a);
  }
  const N = px.length;
  const out = {
    n: N, x: Float32Array.from(px), z: Float32Array.from(pz), tx: Float32Array.from(ptx), tz: Float32Array.from(ptz),
    k: Float32Array.from(pk), s: new Float32Array(N), length: 0, joints: null, cells, endDir,
  };
  for (let i = 1; i < N; i++) out.s[i] = out.s[i - 1] + Math.hypot(out.x[i] - out.x[i - 1], out.z[i] - out.z[i - 1]);
  out.length = N ? out.s[N - 1] : 0;
  out.joints = Float32Array.from(joints.map((j) => out.s[Math.min(N - 1, j)]));
  return out;
}

/** Side of `a` that faces its neighbour `b`. */
export function sideTo(a, b) {
  if (b.c > a.c) return 1;
  if (b.c < a.c) return 3;
  if (b.r > a.r) return 2;
  return 0;
}

/**
 * Speed profile along a route: accelerate from rest, slow for curves, brake to stop at the end.
 * → Float32Array v per sample. opts: { vmax, accel, decel, curve (max speed in curves), v0 }
 */
export function speedProfile(route, { vmax, accel = 2.5, decel = 3, curve = 4.2, v0 = 0.35, vEnd = 0.3 }) {
  const N = route.n, v = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    // look a little around each sample so the cart is already slow when it enters the arc
    let lim = vmax;
    for (let j = Math.max(0, i - 1); j <= Math.min(N - 1, i + 1); j++) if (route.k[j] !== 0) lim = Math.min(lim, curve);
    v[i] = lim;
  }
  v[N - 1] = Math.min(v[N - 1], vEnd);
  for (let i = N - 2; i >= 0; i--) { const ds = route.s[i + 1] - route.s[i]; v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * decel * ds)); }
  v[0] = Math.min(v[0], v0);
  for (let i = 1; i < N; i++) { const ds = route.s[i] - route.s[i - 1]; v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * accel * ds)); }
  return v;
}
/** Seconds to run a whole route with a profile. */
export function routeTime(route, v) {
  let t = 0;
  for (let i = 1; i < route.n; i++) t += (route.s[i] - route.s[i - 1]) / Math.max(0.2, (v[i] + v[i - 1]) / 2);
  return t;
}

/** Sample index i with s[i] <= s < s[i+1], starting the search at `hint` (moving forward usually). */
export function seek(route, s, hint = 0) {
  const S = route.s, N = route.n;
  let i = Math.max(0, Math.min(N - 2, hint | 0));
  while (i > 0 && S[i] > s) i--;
  while (i < N - 2 && S[i + 1] <= s) i++;
  return i;
}
