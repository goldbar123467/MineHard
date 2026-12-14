// BEDROCK VAULT — rails: minecart + ore heap geometry (one vertex-coloured geometry each). OWNER: rails agent.
//
// Floor origin, front +Z, 1.0 × 0.9 × 1.4 like the `minecart` GLB (docs/MODELS.md). Wheels sit on rail heads at
// x = ±0.45, so the cart origin goes at the rail-top height. The heap is white (tinted per cart with instanceColor).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HEAP_BASE = 0.46; // y of the heap's base inside the tub (cart space)

function colored(g, color) {
  const geo = g.index ? g.toNonIndexed() : g;
  if (geo !== g) g.dispose();
  geo.deleteAttribute('uv');
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  const col = color instanceof THREE.Color ? color : new THREE.Color(color);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return geo;
}
const T = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };

/** Procedural minecart: tapered timber-and-iron tub, brass rim, iron frame, four wheels. */
export function cartGeometry() {
  const parts = [];
  const tubCol = new THREE.Color('#8a4a2c'), plank = new THREE.Color('#9b6038'), iron = new THREE.Color('#34302d'), brass = new THREE.Color('#c8913a'), wheel = new THREE.Color('#26221f'), inner = new THREE.Color('#5b3420');
  // tub walls: an open tapered box (4-sided frustum), outside + inside
  const wall = new THREE.CylinderGeometry(0.707, 0.6, 0.5, 4, 1, true);
  wall.rotateY(Math.PI / 4); wall.scale(0.96, 1, 1.36); wall.translate(0, 0.64, 0);
  parts.push(colored(wall, tubCol));
  const wallIn = new THREE.CylinderGeometry(0.68, 0.575, 0.49, 4, 1, true);
  wallIn.rotateY(Math.PI / 4); wallIn.scale(0.96, 1, 1.36); wallIn.translate(0, 0.645, 0);
  // flip the inner walls so they face inward
  { const ix = wallIn.index; if (ix) { for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } } const nn = wallIn.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); }
  parts.push(colored(wallIn, inner));
  parts.push(colored(T(new THREE.BoxGeometry(0.82, 0.05, 1.16), 0, 0.39, 0), inner));
  // plank lines on the sides (slightly proud strips)
  for (const y of [0.53, 0.72]) for (const s of [-1, 1]) parts.push(colored(T(new THREE.BoxGeometry(0.02, 0.05, 1.18 + (y - 0.53) * 0.35), s * (0.422 + 0.14 * (y - 0.39)), y, 0, 0, 0, -s * 0.14), plank));
  // brass rim
  parts.push(colored(T(new THREE.BoxGeometry(1.02, 0.06, 0.07), 0, 0.88, 0.67), brass));
  parts.push(colored(T(new THREE.BoxGeometry(1.02, 0.06, 0.07), 0, 0.88, -0.67), brass));
  parts.push(colored(T(new THREE.BoxGeometry(0.07, 0.06, 1.4), 0.49, 0.88, 0), brass));
  parts.push(colored(T(new THREE.BoxGeometry(0.07, 0.06, 1.4), -0.49, 0.88, 0), brass));
  // iron corner straps
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(colored(T(new THREE.BoxGeometry(0.06, 0.5, 0.06), sx * 0.455, 0.64, sz * 0.645, sz * 0.2, 0, -sx * 0.14), iron));
  // undercarriage + axles + couplers
  parts.push(colored(T(new THREE.BoxGeometry(0.62, 0.08, 1.24), 0, 0.3, 0), iron));
  for (const z of [-0.42, 0.42]) parts.push(colored(T(new THREE.CylinderGeometry(0.03, 0.03, 0.98, 6), 0, 0.17, z, 0, 0, Math.PI / 2), iron));
  for (const z of [-1, 1]) parts.push(colored(T(new THREE.BoxGeometry(0.14, 0.08, 0.16), 0, 0.3, z * 0.74), iron));
  // wheels (on the rail heads)
  for (const sx of [-1, 1]) for (const z of [-0.42, 0.42]) {
    parts.push(colored(T(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 12), sx * 0.45, 0.17, z, 0, 0, Math.PI / 2), wheel));
    parts.push(colored(T(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 6), sx * 0.45, 0.17, z, 0, 0, Math.PI / 2), brass));
  }
  const g = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  g.computeBoundingSphere();
  return g;
}

/** Procedural ore heap: a mound of chunky rocks, base at y = 0, ~0.8 × 0.42 × 1.1, white (tinted per instance). */
export function heapGeometry() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const parts = [];
  const shade = new THREE.Color();
  for (let i = 0; i < 22; i++) {
    const u = rnd() * 2 - 1, w = rnd() * 2 - 1;
    const rr = Math.max(Math.abs(u), Math.abs(w));
    const y = (1 - rr * rr) * 0.24 + rnd() * 0.06;
    const r = 0.09 + rnd() * 0.08;
    const d = new THREE.DodecahedronGeometry(r, 0);
    d.scale(1, 0.8, 1);
    T(d, u * 0.32, y + r * 0.6, w * 0.46, rnd() * 3, rnd() * 3, rnd() * 3);
    const k = 0.72 + rnd() * 0.28;
    parts.push(colored(d, shade.setRGB(k, k, k)));
  }
  // the bed the chunks sit on
  const bed = new THREE.SphereGeometry(0.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  bed.scale(0.78, 0.5, 1.08);
  parts.push(colored(bed, shade.setRGB(0.62, 0.62, 0.62)));
  const g = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  g.computeBoundingSphere();
  return g;
}

/**
 * Shared cart + heap geometries/materials for haul carts and the ride cart. `minecart` / `ore_load` GLBs replace
 * the procedural ones when present (the minecart's own rock/ore fill is dropped: the heap is separate).
 * → { cartGeo, heapGeo, cartMat, heapMat, heapBase, onSwap(fn), loadGLBs() }
 */
export function createCartModels(ctx, { bakeModel }) {
  const Q = ctx.quality?.tier || {};
  const Mat = Q.lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const extra = Q.lambert ? {} : { roughness: 0.7, metalness: 0.15 };
  const models = {
    cartGeo: cartGeometry(),
    heapGeo: heapGeometry(),
    cartMat: new Mat({ name: 'RailCart', vertexColors: true, ...extra }),
    heapMat: new Mat({ name: 'RailOre', vertexColors: true, ...(Q.lambert ? {} : { roughness: 0.55, metalness: 0.05 }), flatShading: true }),
    heapBase: HEAP_BASE,
    heapGLB: false,
  };
  const subs = [];
  models.onSwap = (fn) => subs.push(fn);
  models.loadGLBs = async () => {
    if (Q.models === false || !ctx.assets?.model) return;
    try { await ctx.assets.ready; } catch { return; }
    let changed = false;
    if (ctx.assets.hasModel?.('minecart')) {
      try {
        const m = await ctx.assets.model('minecart');
        const g = m && bakeModel(m, { skip: /rock|ore/i });
        if (g) { models.cartGeo = g; changed = true; }
      } catch (err) { console.warn('[rails] minecart GLB', err); }
    }
    if (ctx.assets.hasModel?.('ore_load')) {
      try {
        const m = await ctx.assets.model('ore_load');
        const g = m && bakeModel(m, { white: /ore/i });
        if (g) { models.heapGeo = g; models.heapGLB = true; models.heapBase = 0.55; changed = true; }
      } catch (err) { console.warn('[rails] ore_load GLB', err); }
    }
    if (changed) for (const fn of subs) fn(models);
  };
  return models;
}
