// BEDROCK VAULT — rails: track rendering. OWNER: rails agent.
//
// One InstancedMesh per piece type (straight / curve / tee / cross / end / single) with one shared vertex-coloured
// material: all track is ≤ 6 draw calls however much is laid. Instances are rewritten only when the track changes
// (rebuild()), plus the few tiles that are dropping in (placement animation). Rail GLBs (rail_straight, rail_curve,
// rail_tee, rail_cross, rail_end) replace the procedural pieces when present (baked into vertex colours).

import * as THREE from 'three';
import { TYPES, COLS, ROWS, idx, cellWorld } from './grid.js';
import { buildPieces, bakeModel } from './pieces.js';

const CAP = COLS * ROWS;
const DROP_T = 0.34;
const MAX_ANIM = 96;

export function createTrackRenderer(ctx, grid, root) {
  const Q = ctx.quality?.tier || {};
  const material = Q.lambert
    ? new THREE.MeshLambertMaterial({ name: 'RailTrack', vertexColors: true })
    : new THREE.MeshStandardMaterial({ name: 'RailTrack', vertexColors: true, roughness: 0.82, metalness: 0.08 });
  const geos = buildPieces({ level: ctx.quality?.level });
  const meshes = {};
  for (const t of TYPES) {
    const m = new THREE.InstancedMesh(geos[t], material, CAP);
    m.name = `rails-${t}`;
    m.count = 0;
    m.frustumCulled = false;
    m.receiveShadow = !!Q.shadows;
    m.castShadow = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(m);
    meshes[t] = m;
  }
  // cell → instance slot (type index * CAP + instance) so animations can find their tile without allocating
  const slot = new Int32Array(CAP).fill(-1);
  const rotOf = new Uint8Array(CAP);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const W = { x: 0, z: 0 };

  function compose(c, r, rot, yOff, s, out) {
    cellWorld(c, r, W);
    pos.set(W.x, yOff, W.z);
    q.setFromAxisAngle(up, rot * (Math.PI / 2));
    scl.set(1, s, 1);
    return out.compose(pos, q, scl);
  }

  function rebuild() {
    const counts = [0, 0, 0, 0, 0, 0];
    slot.fill(-1);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!grid.has(c, r)) continue;
      const sh = grid.shape(c, r);
      const ti = TYPES.indexOf(sh.type);
      const i = counts[ti]++;
      const ci = idx(c, r);
      slot[ci] = ti * CAP + i;
      rotOf[ci] = sh.rot;
      meshes[sh.type].setMatrixAt(i, compose(c, r, sh.rot, 0, 1, m4));
    }
    TYPES.forEach((t, ti) => { meshes[t].count = counts[ti]; meshes[t].instanceMatrix.needsUpdate = true; });
    // re-apply in-flight drop animations to the new slots
    for (let k = 0; k < nAnim; k++) applyAnim(anims[k]);
  }

  // ---- drop-in animation (pool, no allocation)
  const anims = Array.from({ length: MAX_ANIM }, () => ({ c: 0, r: 0, t: 0, delay: 0 }));
  let nAnim = 0;
  function drop(c, r, delay = 0) {
    let a = null;
    for (let k = 0; k < nAnim; k++) if (anims[k].c === c && anims[k].r === r) { a = anims[k]; break; }
    if (!a) { if (nAnim >= MAX_ANIM) return; a = anims[nAnim++]; }
    a.c = c; a.r = r; a.t = 0; a.delay = delay;
    applyAnim(a);
  }
  const AY = { y: 0, s: 1 };
  function animY(a) {
    const t = Math.max(0, a.t - a.delay) / DROP_T;
    if (t >= 1) { AY.y = 0; AY.s = 1; return AY; }
    // fall, then a little bounce with a squash on landing
    if (t < 0.62) { AY.y = 0.7 * (1 - (t / 0.62) ** 2); AY.s = 1; }
    else { const b = Math.sin(((t - 0.62) / 0.38) * Math.PI); AY.y = b * 0.06; AY.s = 1 - b * 0.35; }
    return AY;
  }
  function applyAnim(a) {
    const ci = idx(a.c, a.r);
    const sl = slot[ci];
    if (sl < 0) return;
    const ti = (sl / CAP) | 0, i = sl - ti * CAP;
    const { y, s } = animY(a);
    const m = meshes[TYPES[ti]];
    m.setMatrixAt(i, compose(a.c, a.r, rotOf[ci], y, s, m4));
    m.instanceMatrix.needsUpdate = true;
  }
  /** Returns cells that just landed this frame through `landed(c, r)`. */
  function update(dt, landed) {
    for (let k = 0; k < nAnim; k++) {
      const a = anims[k];
      const before = a.t - a.delay;
      a.t += dt;
      const after = a.t - a.delay;
      if (before < DROP_T * 0.62 && after >= DROP_T * 0.62) landed?.(a.c, a.r);
      applyAnim(a);
      if (after >= DROP_T) { // done: swap-remove
        anims[k] = anims[nAnim - 1]; anims[nAnim - 1] = a; nAnim--; k--;
      }
    }
  }

  // ---- optional Blender pieces
  const GLB = { straight: 'rail_straight', curve: 'rail_curve', tee: 'rail_tee', cross: 'rail_cross', end: 'rail_end', single: 'rail_straight' };
  let glbLoaded = false;
  async function loadGLBs() {
    if (Q.models === false || !ctx.assets?.model) return;
    try { await ctx.assets.ready; } catch { return; }
    for (const [type, name] of Object.entries(GLB)) {
      if (!ctx.assets.hasModel?.(name)) continue;
      try {
        const m = await ctx.assets.model(name);
        if (!m) continue;
        const g = bakeModel(m);
        if (!g) continue;
        const old = meshes[type].geometry;
        meshes[type].geometry = g;
        if (old !== g && !Object.values(meshes).some((x) => x.geometry === old)) old.dispose();
        glbLoaded = true;
      } catch (err) { console.warn('[rails] could not use', name, err); }
    }
  }

  return {
    meshes, material, geos, rebuild, drop, update, loadGLBs,
    get animating() { return nAnim > 0; },
    get usesGLB() { return glbLoaded; },
    pieceGeometry: (type) => meshes[type]?.geometry || geos[type],
  };
}
