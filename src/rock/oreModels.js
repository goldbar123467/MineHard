// BEDROCK VAULT — ore geometry for the rock: the vein crystals, the ore chunks that fly off a cracked vein and the
// jackpot crystal clusters a rare rock spits out when it splits. OWNER: agent 2 (rock & rewards).
//
//   const ore = createOreModels(ctx)
//   ore.crystal            BufferGeometry — normalised crystal (base at origin, +Y, height 1, radius ~1)
//   ore.chunk / ore.cluster  { body, glow }  — host-rock part + crystal part (two instanced draws, shared transforms)
//   ore.onChange(fn)       called once the Blender GLBs replaced the procedural fallbacks (fn(ore))
//
// The Blender models live in tools/blender/models/ore_{crystal,chunk,cluster}.py → assets/models/*.glb. Only their
// geometry is used (split by material: `Emissive_*` → glow part, anything else → rock body); the game tints them per
// rock type through instance colours. Missing GLBs (or safe mode) keep the procedural versions below, which follow
// the same conventions, so nothing else has to care which one is in use.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crystalGeometry } from './rockShape.js';

// ---------------------------------------------------------------------------------------- procedural fallbacks
/** Faceted host-rock lump (radius r), slightly squashed. */
function lumpGeometry(r, squash, seed) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position;
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const jit = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!jit.has(key)) jit.set(key, 0.8 + rnd() * 0.4);
    const j = jit.get(key);
    p.setXYZ(i, p.getX(i) * j * 1.15, p.getY(i) * j * squash, p.getZ(i) * j);
  }
  return g;
}

/** crystals: [[x, y, z, length, radius, tiltX, yaw]] → one merged geometry. */
function crystalSpray(list) {
  const base = crystalGeometry(6, 0.36);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const parts = list.map(([x, y, z, len, rad, tilt, yaw]) => {
    const g = base.clone();
    e.set(tilt, yaw, 0, 'YXZ');
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(rad, len, rad));
    return g.applyMatrix4(m);
  });
  const out = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  base.dispose();
  return out;
}

function fallbackChunk() {
  const body = lumpGeometry(0.36, 0.62, 3);
  const glow = crystalSpray([
    [0, 0.05, 0.04, 0.5, 0.1, 0.35, 0], [0.13, 0.03, 0.0, 0.4, 0.085, 0.55, 1.3], [-0.13, 0.03, 0.02, 0.38, 0.08, 0.55, -1.2],
    [0.02, 0.02, -0.12, 0.3, 0.07, 0.6, 2.9], [0.18, 0.0, 0.1, 0.24, 0.06, 0.8, 2.1], [-0.3, -0.06, -0.1, 0.18, 0.045, 1.3, -1.7],
  ]);
  return { body, glow };
}

function fallbackCluster() {
  const body = lumpGeometry(0.4, 0.45, 7);
  body.translate(0, -0.12, 0);
  const list = [[0, 0.0, 0, 0.75, 0.12, 0.1, 0]];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, r = 0.12 + (i % 3) * 0.07;
    list.push([Math.sin(a) * r, -0.04, Math.cos(a) * r, 0.5 - (i % 3) * 0.12, 0.085 - (i % 3) * 0.015, 0.45 + (i % 3) * 0.18, a]);
  }
  const glow = crystalSpray(list);
  glow.translate(0, -0.1, 0);
  return { body, glow };
}

// ---------------------------------------------------------------------------------------- GLB → geometry
/** Bake a loaded GLB scene into { body, glow } geometries (position + normal only, indexed). */
function splitScene(scene) {
  scene.updateMatrixWorld(true);
  const body = [], glow = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const name = (Array.isArray(o.material) ? o.material[0]?.name : o.material?.name) || '';
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', o.geometry.attributes.position.clone());
    if (o.geometry.attributes.normal) g.setAttribute('normal', o.geometry.attributes.normal.clone());
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    g.applyMatrix4(o.matrixWorld);
    (/^Emissive/i.test(name) ? glow : body).push(g);
  });
  const merge = (list) => {
    if (!list.length) return null;
    const indexed = list.every((g) => g.index);
    const src = indexed ? list : list.map((g) => (g.index ? g.toNonIndexed() : g));
    const m = src.length === 1 ? src[0] : mergeGeometries(src);
    if (!m) return null;
    if (!m.attributes.normal) m.computeVertexNormals();
    m.computeBoundingSphere();
    return m;
  };
  return { body: merge(body), glow: merge(glow) };
}

export function createOreModels(ctx) {
  const api = {
    crystal: crystalGeometry(6, 0.42),
    chunk: fallbackChunk(),
    cluster: fallbackCluster(),
    fromGLB: { crystal: false, chunk: false, cluster: false },
    onChange(fn) { listeners.push(fn); if (loaded) fn(api); },
  };
  const listeners = [];
  let loaded = false;
  const safe = !!ctx.quality?.tier?.plainRock || ctx.quality?.level === 'safe';
  if (!safe && ctx.assets?.model) {
    const get = (name) => Promise.resolve(ctx.assets.model(name)).then((s) => (s ? splitScene(s) : null)).catch(() => null);
    Promise.all([get('ore_crystal'), get('ore_chunk'), get('ore_cluster')]).then(([cr, ch, cl]) => {
      let changed = false;
      const old = { crystal: api.crystal, chunk: api.chunk, cluster: api.cluster };
      const crystal = cr && (cr.glow || cr.body);
      if (crystal) { api.crystal = crystal; api.fromGLB.crystal = true; changed = true; }
      if (ch?.body && ch?.glow) { api.chunk = ch; api.fromGLB.chunk = true; changed = true; }
      if (cl?.body && cl?.glow) { api.cluster = cl; api.fromGLB.cluster = true; changed = true; }
      loaded = true;
      if (!changed) return;
      for (const fn of listeners) { try { fn(api); } catch (e) { console.warn('[ore] swap failed', e); } }
      // the listeners moved every mesh over to the new geometry: free the fallbacks' GPU buffers
      if (old.crystal !== api.crystal) old.crystal.dispose();
      for (const k of ['chunk', 'cluster']) if (old[k] !== api[k]) { old[k].body.dispose(); old[k].glow.dispose(); }
    });
  }
  return api;
}
