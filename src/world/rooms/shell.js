// BEDROCK VAULT — room cavern shells: a noise-displaced rock wall + vault around the room's walkable rectangle
// (rounded so the rectangle's corners are always inside), a gravel floor that rises into rubble at the walls,
// instanced rubble / boulders / stalactites. Same look as the mine (strata bands, rust streaks, floor AO), with a
// per-room palette. The exit tunnel's opening is cut out of the wall and its corridor floor flattened.
// OWNER: rooms agent.

import * as THREE from 'three';
import { rockTextures, gravelTextures, rng } from '../tex.js';
import { M } from '../mats.js';
import { carveShellGeometry, flattenFloor } from './mouths.js';
import { fbm3, mergeList } from './tunnel.js';

let wallMat = null, floorMat = null;
export function roomMaterials() {
  if (!wallMat) {
    const t = rockTextures();
    wallMat = new THREE.MeshStandardMaterial({ name: 'RoomWall', vertexColors: true, map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: t.roughnessMap, roughness: 1, side: THREE.DoubleSide });
    const g = gravelTextures();
    floorMat = new THREE.MeshStandardMaterial({ name: 'RoomFloor', map: g.map, normalMap: g.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.93, vertexColors: true });
  }
  return { wallMat, floorMat };
}

/** Signed distance to a rounded rectangle centred at the origin (half extents a, b, corner radius r). */
function sdRound(x, z, a, b, r) {
  const qx = Math.abs(x) - a + r, qz = Math.abs(z) - b + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}
/** Distance outside the walkable rectangle (0 inside). */
export function outside(x, z, hw, hd) { const dx = Math.max(0, Math.abs(x) - hw), dz = Math.max(0, Math.abs(z) - hd); return Math.hypot(dx, dz); }

/**
 * opts: { id, Z (zone def), palette: { bands: [hex], rust, ceil, floor: (x, z, out) → Color (local coords) },
 *         detail (geoScale), rubble (0..1), exitFrame, seed, wallPad, vaultRise }
 * Returns { group (static), wall, floor, wallColorAt(worldPos) }.
 */
export function buildRoomShell(opts) {
  const { Z, palette, detail = 1, seed = 1 } = opts;
  const { wallMat: wm, floorMat: fm } = roomMaterials();
  const cx = Z.center.x, cz = Z.center.z;
  const pad = opts.wallPad ?? 0.9;
  const A = Z.hw + pad, Bz = Z.hd + pad, rc = Math.min(2.8, A, Bz);
  const H = Z.ceiling;
  const crown = H + (opts.vaultRise ?? 0.9);
  const wallTop = H * 0.62;
  const group = new THREE.Group(); group.name = `room-shell-${opts.id}`;

  // ---- footprint: ray-march the rounded rectangle for each column angle
  const perim = 2 * (A + Bz) * 2;
  const cols = Math.max(56, Math.min(170, Math.round((perim / 0.8) * detail)));
  const foot = [];
  for (let i = 0; i <= cols; i++) {
    const th = (i / cols) * Math.PI * 2;
    const dx = Math.sin(th), dz = Math.cos(th);
    let lo = 0, hi = Math.hypot(A, Bz) + 1;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (sdRound(dx * m, dz * m, A, Bz, rc) < 0) lo = m; else hi = m; }
    // outward normal of the footprint
    const e = 0.01, px = dx * lo, pz = dz * lo;
    const nx = sdRound(px + e, pz, A, Bz, rc) - sdRound(px - e, pz, A, Bz, rc);
    const nz = sdRound(px, pz + e, A, Bz, rc) - sdRound(px, pz - e, A, Bz, rc);
    const nl = Math.hypot(nx, nz) || 1;
    foot.push({ x: px, z: pz, nx: nx / nl, nz: nz / nl, u: 0 });
  }
  for (let i = 1; i <= cols; i++) foot[i].u = foot[i - 1].u + Math.hypot(foot[i].x - foot[i - 1].x, foot[i].z - foot[i - 1].z);

  // ---- rows: wall (y, inset) then vault (shrinking toward the crown)
  const rows = [];
  for (const y of [-0.7, 0.0, 0.55, 1.3, 2.2]) if (y < wallTop) rows.push({ y, s: 1, wall: 1 });
  const wallSteps = detail >= 1 ? 3 : 2;
  for (let i = 0; i <= wallSteps; i++) { const y = 2.2 + ((wallTop - 2.2) * (i + 1)) / (wallSteps + 1); rows.push({ y, s: 1 - 0.004 * y, wall: 1 }); }
  const vSteps = detail >= 1 ? 9 : 6;
  for (let i = 1; i <= vSteps; i++) {
    const ph = (i / vSteps) * Math.PI / 2;
    rows.push({ y: wallTop + (crown - wallTop) * Math.sin(ph), s: (1 - 0.004 * wallTop) * Math.cos(ph) * (i === vSteps ? 0 : 1), wall: Math.max(0, 1 - i / 3) });
  }
  const R = rows.length, Cn = cols + 1;
  const pos = new Float32Array(R * Cn * 3), col = new Float32Array(R * Cn * 3), uv = new Float32Array(R * Cn * 2);
  const bands = palette.bands.map((h) => new THREE.Color(h));
  const rust = new THREE.Color(palette.rust ?? '#7a4a30'), ceil = new THREE.Color(palette.ceil ?? '#2a2626');
  const c = new THREE.Color();
  let k = 0;
  for (let j = 0; j < R; j++) {
    const row = rows[j];
    for (let i = 0; i < Cn; i++) {
      const f = foot[i];
      const bx = f.x * row.s, bz = f.z * row.s;
      const wx = cx + bx, wz = cz + bz;
      // outward displacement: big lumps + strata ledges (never inward → the walkable rectangle stays clear)
      const n = fbm3(wx * 0.12 + seed, row.y * 0.14, wz * 0.12, 4);
      const strata = Math.pow(((row.y * 0.62 + n * 0.9 + 10) % 1), 2.2);
      const base = row.y < 0.3 ? 0.35 : 1;
      let d = ((n * 0.5 + 0.5) * 1.5 + strata * 0.4 * row.wall + fbm3(wx * 0.5, row.y * 0.5, wz * 0.5, 2) * 0.2) * base;
      if (row.wall < 1 && row.s > 0) d *= 0.8;
      const yy = row.y + (row.wall < 1 ? -Math.abs(n) * 0.9 * (1 - row.wall) : 0);
      const px = wx + f.nx * d * (row.s > 0 ? 1 : 0), pz = wz + f.nz * d * (row.s > 0 ? 1 : 0);
      pos[k * 3] = px; pos[k * 3 + 1] = row.s === 0 ? crown - 0.2 : yy; pos[k * 3 + 2] = pz;
      const band = Math.floor(row.y * 0.62 + fbm3(wx * 0.11, row.y * 0.11, wz * 0.11, 3) * 0.9 + 10);
      c.copy(bands[((band % bands.length) + bands.length) % bands.length]);
      const streak = Math.max(0, fbm3(wx * 0.3, row.y * 0.05, wz * 0.3, 3)) * 1.4;
      c.lerp(rust, Math.min(0.5, streak * streak));
      c.lerp(ceil, THREE.MathUtils.smoothstep(row.y, wallTop * 0.9, crown) * 0.65);
      const jut = THREE.MathUtils.clamp(0.95 - d * 0.25 + n * 0.3, 0.45, 1.15);
      const floorAO = 0.5 + 0.5 * THREE.MathUtils.smoothstep(row.y, -0.2, 1.5);
      c.multiplyScalar(jut * floorAO);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      uv[k * 2] = f.u / 2.6; uv[k * 2 + 1] = row.y / 2.6;
      k++;
    }
  }
  const idx = [];
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < cols; i++) {
    const a = j * Cn + i, b = a + 1, cc = a + Cn, d = cc + 1;
    idx.push(a, b, cc, b, d, cc);
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  wg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  wg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  wg.setIndex(idx);
  if (opts.exitFrame) carveShellGeometry(wg, [opts.exitFrame], { zFront: 0.95, depth: 6 });
  wg.computeVertexNormals();
  wg.computeBoundingSphere();
  const wall = new THREE.Mesh(wg, wm);
  wall.name = 'room-wall'; wall.receiveShadow = true;
  group.add(wall);

  // ---- floor grid (rises into the walls outside the walkable rectangle)
  const step = detail >= 1 ? 0.6 : detail >= 0.7 ? 0.8 : 1.1;
  const nxs = Math.ceil(((A + 2.5) * 2) / step), nzs = Math.ceil(((Bz + 2.5) * 2) / step);
  const fpos = [], fcol = [], fuv = [], fidx = [];
  const fc = new THREE.Color();
  for (let j = 0; j <= nzs; j++) for (let i = 0; i <= nxs; i++) {
    const lx = -A - 2.5 + (i / nxs) * (A + 2.5) * 2, lz = -Bz - 2.5 + (j / nzs) * (Bz + 2.5) * 2;
    const out = outside(lx, lz, Z.hw - 0.2, Z.hd - 0.2);
    const n = fbm3((cx + lx) * 0.25, 3, (cz + lz) * 0.25, 3);
    const rise = THREE.MathUtils.smoothstep(out, 0.2, 2.4);
    // flat (±1 cm) where people walk so decals / plates / rugs sit cleanly; rubble slope toward the walls
    let y = n * (0.008 + rise * 0.04) + rise * (0.75 + fbm3((cx + lx) * 0.3, 1, (cz + lz) * 0.3, 3) * 0.5);
    for (const d of opts.dents || []) { const r = Math.hypot(lx - d.x, lz - d.z); if (r < d.r) y -= d.depth * (1 - THREE.MathUtils.smoothstep(r, d.r * 0.55, d.r)); }
    fpos.push(cx + lx, y, cz + lz);
    fuv.push((cx + lx) / 2.2, (cz + lz) / 2.2);
    palette.floor(lx, lz, fc, out);
    fc.multiplyScalar(1 - 0.4 * THREE.MathUtils.smoothstep(out, 0.4, 2.2));
    fcol.push(fc.r, fc.g, fc.b);
  }
  for (let j = 0; j < nzs; j++) for (let i = 0; i < nxs; i++) {
    const a = j * (nxs + 1) + i, b = a + 1, cc = a + nxs + 1, d = cc + 1;
    fidx.push(a, cc, b, b, cc, d);
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
  fg.setAttribute('color', new THREE.Float32BufferAttribute(fcol, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2));
  fg.setIndex(fidx);
  if (opts.exitFrame) flattenFloor(fg, [opts.exitFrame], -0.04);
  fg.computeVertexNormals();
  const floor = new THREE.Mesh(fg, fm);
  floor.name = 'room-floor'; floor.receiveShadow = true;
  group.add(floor);

  // ---- instanced rubble along the wall base + a few pebbles on the floor, stalactites from the vault
  const rand = rng(seed * 7 + 11);
  const rubMat = mc('rubble', () => { const m = M.boulder().clone(); m.name = 'RoomRubble'; m.flatShading = false; m.color.set('#ffffff'); m.roughness = 0.9; return m; });
  const rubGeo = rubbleGeo();
  const NR = Math.round(170 * (opts.rubble ?? 1) * (A * Bz) / 160);
  const rub = new THREE.InstancedMesh(rubGeo, rubMat, NR);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const rc2 = new THREE.Color();
  const tint = new THREE.Color(palette.rubble ?? '#6a5c50');
  let n = 0;
  const exitLocal = new THREE.Vector3();
  for (let tries = 0; n < NR && tries < NR * 12; tries++) {
    const edge = rand() < 0.7;
    const lx = (rand() * 2 - 1) * (A + 1.2), lz = (rand() * 2 - 1) * (Bz + 1.2);
    const out = outside(lx, lz, Z.hw, Z.hd);
    if (edge ? (out < 0.05 || out > 2.2) : out > 0) continue;
    if (sdRound(lx, lz, A, Bz, rc) > 0.8) continue;
    if (opts.exitFrame) { opts.exitFrame.toLocal(p.set(cx + lx, 0, cz + lz), exitLocal); if (exitLocal.z < 3.2 && exitLocal.z > -6 && Math.abs(exitLocal.x) < 2.6) continue; }
    if (opts.keepClear?.some((k2) => Math.hypot(lx - k2.x, lz - k2.z) < k2.r)) continue;
    const big = edge && rand() < 0.55;
    const sz = big ? 0.3 + rand() * 0.7 : 0.03 + Math.pow(rand(), 2.5) * 0.14;
    p.set(cx + lx, (edge ? THREE.MathUtils.smoothstep(out, 0.2, 2.4) * 0.75 : 0) + sz * 0.2, cz + lz);
    q.setFromEuler(e.set(rand() * 6, rand() * 6, rand() * 6));
    s.set(sz, sz * (0.7 + rand() * 0.4), sz);
    rub.setMatrixAt(n, m4.compose(p, q, s));
    rub.setColorAt(n, rc2.copy(tint).multiplyScalar(0.6 + rand() * 0.6));
    n++;
  }
  rub.count = n;
  rub.instanceMatrix.needsUpdate = true;
  if (rub.instanceColor) rub.instanceColor.needsUpdate = true;
  rub.receiveShadow = true; rub.castShadow = false;
  rub.computeBoundingSphere();
  rub.name = 'room-rubble';
  group.add(rub);

  const NS = Math.round((opts.stalactites ?? 40) * (opts.rubble ?? 1));
  if (NS > 0) {
    const sg = spikeGeo();
    const stoneMat = mc('dripstone', () => { const m = M.boulder().clone(); m.name = 'RoomDripstone'; m.color.set(palette.drip ?? '#5a5048'); m.flatShading = false; m.roughness = 0.75; return m; });
    const st = new THREE.InstancedMesh(sg, stoneMat, NS);
    for (let i = 0; i < NS; i++) {
      const lx = (rand() * 2 - 1) * (A - 1), lz = (rand() * 2 - 1) * (Bz - 1);
      const rr = Math.hypot(lx / A, lz / Bz);
      const big = rand() < 0.2;
      const rad = big ? 0.25 + rand() * 0.3 : 0.06 + rand() * 0.18;
      const len = Math.min(rad * (3 + rand() * 4), opts.dripMax ?? Infinity);
      const y = crown - (crown - wallTop) * Math.min(1, rr * rr) + 0.35;
      st.setMatrixAt(i, m4.compose(p.set(cx + lx, y, cz + lz), q.setFromEuler(e.set((rand() - 0.5) * 0.15, rand() * 6, (rand() - 0.5) * 0.15)), s.set(rad, len, rad)));
    }
    st.instanceMatrix.needsUpdate = true;
    st.computeBoundingSphere();
    st.castShadow = false;
    st.name = 'room-stalactites';
    group.add(st);
  }

  /** Wall colour near a world position (nearest wall vertex) — used by the exit tunnel's rock collar. */
  function wallColorAt(wp) {
    let best = 1e9, bi = 0;
    for (let i = 0; i < pos.length / 3; i++) {
      const dx = pos[i * 3] - wp.x, dy = pos[i * 3 + 1] - wp.y, dz = pos[i * 3 + 2] - wp.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < best) { best = d2; bi = i; }
    }
    return new THREE.Color(col[bi * 3], col[bi * 3 + 1], col[bi * 3 + 2]);
  }
  return { group, wall, floor, wallColorAt, crown, wallTop };
}

const mats = new Map();
function mc(k, fn) { if (!mats.has(k)) mats.set(k, fn()); return mats.get(k); }

let rubbleG = null;
function rubbleGeo() {
  if (rubbleG) return rubbleG;
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pp = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i); const k = 1 + fbm3(v.x * 1.7, v.y * 1.7, v.z * 1.7, 2) * 0.45; pp.setXYZ(i, v.x * k, v.y * k * 0.62, v.z * k); }
  g.computeVertexNormals();
  rubbleG = g;
  return g;
}
let spikeG = null;
function spikeGeo() {
  if (spikeG) return spikeG;
  const g = new THREE.ConeGeometry(1, 1, 7, 5, true);
  g.rotateX(Math.PI); g.translate(0, -0.5, 0);
  const p = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = (1 + fbm3(v.x * 1.3, v.y * 3, v.z * 1.3, 2) * 0.35); p.setXYZ(i, v.x * k, v.y, v.z * k); }
  g.computeVertexNormals();
  spikeG = g;
  return g;
}
export { mergeList };
