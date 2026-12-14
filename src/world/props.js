// BEDROCK VAULT — cavern props built as part groups per docs/MODELS.md (origin/pivot/front +Z), each swappable
// for a Blender GLB through ctx.assets.swapIn(name, group). Placement + colliders + lantern lights live in
// placeProps(). OWNER: undertown agent (round 3; written by agent 5 / the rooms agent).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT } from '../core/data.js';
import { M } from './mats.js';
import { rng } from './tex.js';
import { floorY, wallRadiusAt, ceilingAt } from './terrain.js';
import { mouthFrames, groundY, nearMouth } from './rooms/mouths.js';

const geoCache = new Map();
function cg(key, fn) { if (!geoCache.has(key)) geoCache.set(key, fn()); return geoCache.get(key); }

/** Merge transformed geometries (all non-indexed-compatible). parts: [geometry, matrix?] */
export function merge(parts) {
  const list = parts.map(([g, m]) => { const c = g.index ? g.toNonIndexed() : g.clone(); if (m) c.applyMatrix4(m); return c; });
  for (const g of list) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); }
  const out = mergeGeometries(list, false);
  out.computeBoundingSphere();
  return out;
}
const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
const TS = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

function mesh(geo, mat, { cast = true, receive = true, name } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}

// ------------------------------------------------------------------------------------------------ lantern
const glassBase = new THREE.MeshStandardMaterial({ name: 'Emissive_Glass', color: '#ffd9a0', emissive: '#ff9a3c', emissiveIntensity: 3.2, roughness: 0.25 });
/** Lantern: origin = hanging hook, hangs down −Y. Returns { group, glass (own material), lightOffset }. */
export function makeLantern() {
  const g = new THREE.Group(); g.name = 'lantern';
  const iron = cg('lantern-iron', () => merge([
    [new THREE.TorusGeometry(0.03, 0.008, 6, 12), T(0, -0.03, 0)],
    [new THREE.ConeGeometry(0.115, 0.09, 8), T(0, -0.1, 0)],
    [new THREE.CylinderGeometry(0.105, 0.105, 0.02, 8), T(0, -0.15, 0)],
    ...[0, 1, 2, 3].map((i) => [new THREE.BoxGeometry(0.014, 0.24, 0.014), T(Math.cos(i * Math.PI / 2 + 0.785) * 0.088, -0.275, Math.sin(i * Math.PI / 2 + 0.785) * 0.088)]),
    [new THREE.CylinderGeometry(0.1, 0.115, 0.05, 8), T(0, -0.41, 0)],
    [new THREE.CylinderGeometry(0.04, 0.06, 0.03, 8), T(0, -0.445, 0)],
    [new THREE.TorusGeometry(0.09, 0.008, 4, 16), T(0, -0.16, 0, Math.PI / 2)],
  ]));
  const glassGeo = cg('lantern-glass', () => new THREE.CylinderGeometry(0.072, 0.072, 0.22, 12));
  const glass = glassBase.clone();
  const gm = mesh(glassGeo, glass, { cast: false, name: 'glass' }); gm.position.y = -0.275;
  g.add(mesh(iron, M.darkIron(), { cast: false }), gm);
  return { group: g, glass, lightOffset: new THREE.Vector3(0, -0.275, 0) };
}

// ------------------------------------------------------------------------------------------------ crate
export function makeCrate(seed = 1) {
  const g = new THREE.Group(); g.name = 'crate';
  const body = cg('crate-body', () => { const b = new THREE.BoxGeometry(0.84, 0.84, 0.84); b.translate(0, 0.45, 0); return b; });
  const frame = cg('crate-frame', () => {
    const parts = [];
    const L = 0.9, t = 0.08, h = 0.45;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push([new THREE.BoxGeometry(t, L, t), T(sx * (L / 2 - t / 2), h, sz * (L / 2 - t / 2))]);
    for (const sy of [-1, 1]) for (const sz of [-1, 1]) parts.push([new THREE.BoxGeometry(t, L - 2 * t, t), T(0, h + sy * (L / 2 - t / 2), sz * (L / 2 - t / 2), 0, 0, Math.PI / 2)]);
    for (const sy of [-1, 1]) for (const sx of [-1, 1]) parts.push([new THREE.BoxGeometry(t, L - 2 * t, t), T(sx * (L / 2 - t / 2), h + sy * (L / 2 - t / 2), 0, Math.PI / 2)]);
    // diagonal braces on front/back
    for (const sz of [-1, 1]) parts.push([new THREE.BoxGeometry(0.07, 1.0, 0.04), T(0, h, sz * 0.43, 0, 0, Math.PI / 4)]);
    return merge(parts);
  });
  g.add(mesh(body, M.plank()), mesh(frame, M.darkWood()));
  g.rotation.y = rng(seed)() * 0.6 - 0.3;
  return g;
}

// ------------------------------------------------------------------------------------------------ barrel
export function makeBarrel() {
  const g = new THREE.Group(); g.name = 'barrel';
  const body = cg('barrel-body', () => {
    const pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(0.255 + Math.sin(t * Math.PI) * 0.05, t * 0.9)); }
    const lg = new THREE.LatheGeometry(pts, 18);
    const uv = lg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3);
    const lid = new THREE.CircleGeometry(0.255, 18); lid.rotateX(-Math.PI / 2); lid.translate(0, 0.86, 0);
    return merge([[lg], [lid]]);
  });
  const hoops = cg('barrel-hoops', () => merge([0.1, 0.32, 0.58, 0.8].map((y) => {
    const r = 0.255 + Math.sin((y / 0.9) * Math.PI) * 0.05 + 0.006;
    return [new THREE.CylinderGeometry(r, r, 0.04, 18, 1, true), T(0, y, 0)];
  })));
  const hm = mesh(hoops, M.darkIron()); hm.material = M.darkIron();
  g.add(mesh(body, M.plank()), hm);
  return g;
}

// ------------------------------------------------------------------------------------------------ support beam
export function makeSupportBeam() {
  const g = new THREE.Group(); g.name = 'support_beam';
  const wood = cg('beam-wood', () => merge([
    [new THREE.BoxGeometry(0.3, 3.6, 0.3), T(-1.45, 1.8, 0)],
    [new THREE.BoxGeometry(0.3, 3.6, 0.3), T(1.45, 1.8, 0)],
    [new THREE.BoxGeometry(0.34, 3.2, 0.35), T(0, 3.43, 0, 0, 0, Math.PI / 2)],
    [new THREE.BoxGeometry(0.18, 1.0, 0.2), T(-1.05, 2.92, 0, 0, 0, -Math.PI / 4)],
    [new THREE.BoxGeometry(0.18, 1.0, 0.2), T(1.05, 2.92, 0, 0, 0, Math.PI / 4)],
  ]));
  const iron = cg('beam-iron', () => {
    const parts = [];
    for (const sx of [-1, 1]) {
      parts.push([new THREE.BoxGeometry(0.34, 0.5, 0.34), T(sx * 1.45, 3.35, 0)]);
      parts.push([new THREE.BoxGeometry(0.34, 0.14, 0.34), T(sx * 1.45, 0.07, 0)]);
      for (const y of [3.2, 3.48]) parts.push([new THREE.CylinderGeometry(0.03, 0.03, 0.38, 6), T(sx * 1.45, y, 0, Math.PI / 2)]);
    }
    parts.push([new THREE.BoxGeometry(0.06, 0.12, 0.06), T(0, 3.2, 0.1)]); // lantern hook
    return merge(parts);
  });
  g.add(mesh(wood, M.timber()), mesh(iron, M.darkIron(), { cast: false }));
  return g;
}

// ------------------------------------------------------------------------------------------------ minecart
export const oreMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Ore', color: '#3a2a20', emissive: '#ff9a3c', emissiveIntensity: 1.4, roughness: 0.5, flatShading: true });
export function makeMinecart() {
  const g = new THREE.Group(); g.name = 'minecart';
  const tub = cg('cart-tub', () => {
    const c = new THREE.CylinderGeometry(0.707, 0.6, 0.58, 4, 1, true);
    c.rotateY(Math.PI / 4);
    c.scale(1, 1, 1.4);
    c.translate(0, 0.56, 0);
    const bottom = new THREE.BoxGeometry(0.84, 0.04, 1.18); bottom.translate(0, 0.28, 0);
    return merge([[c], [bottom]]);
  });
  const rim = cg('cart-rim', () => merge([
    [new THREE.BoxGeometry(1.06, 0.06, 0.06), T(0, 0.86, 0.7)], [new THREE.BoxGeometry(1.06, 0.06, 0.06), T(0, 0.86, -0.7)],
    [new THREE.BoxGeometry(0.06, 0.06, 1.46), T(0.52, 0.86, 0)], [new THREE.BoxGeometry(0.06, 0.06, 1.46), T(-0.52, 0.86, 0)],
    [new THREE.BoxGeometry(0.9, 0.08, 0.1), T(0, 0.24, 0.45)], [new THREE.BoxGeometry(0.9, 0.08, 0.1), T(0, 0.24, -0.45)],
    [new THREE.BoxGeometry(0.1, 0.08, 1.3), T(0.3, 0.22, 0)], [new THREE.BoxGeometry(0.1, 0.08, 1.3), T(-0.3, 0.22, 0)],
    [new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6), T(0, 0.16, 0.45, 0, 0, Math.PI / 2)],
    [new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6), T(0, 0.16, -0.45, 0, 0, Math.PI / 2)],
    [new THREE.BoxGeometry(0.12, 0.08, 0.16), T(0, 0.26, 0.76)], // coupler
  ]));
  const wheels = cg('cart-wheels', () => merge([[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [new THREE.CylinderGeometry(0.16, 0.16, 0.07, 14), T(sx * 0.45, 0.16, sz * 0.45, 0, 0, Math.PI / 2)]))].flat()));
  const ore = cg('cart-ore', () => {
    const r = rng(8); const parts = [];
    for (let i = 0; i < 16; i++) {
      const d = new THREE.DodecahedronGeometry(0.09 + r() * 0.1, 0);
      parts.push([d, T((r() - 0.5) * 0.7, 0.78 + r() * 0.12, (r() - 0.5) * 1.0, r() * 3, r() * 3, r() * 3)]);
    }
    return merge(parts);
  });
  const tm = mesh(tub, M.rust()); tm.material = M.rust().clone(); tm.material.side = THREE.DoubleSide;
  g.add(tm, mesh(rim, M.darkIron()), mesh(wheels, M.darkIron()), mesh(ore, oreMat, { cast: false }));
  return g;
}

/** Two steel rails + sleepers along a flat curve. heightAt(x, z) gives the ground under the track (default: the
 *  mine floor with the tunnel corridors flattened). */
export function makeRails(curve, length, heightAt = groundY) {
  const g = new THREE.Group(); g.name = 'rails';
  const N = Math.ceil(length / 0.25);
  const gauge = 0.45;
  const pts = curve.getSpacedPoints(N);
  const pos = [], idx = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (const side of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const p = pts[i];
      const t = curve.getTangentAt(i / N);
      const n = new THREE.Vector3().crossVectors(up, t).normalize();
      const c = p.clone().addScaledVector(n, side * gauge);
      const w = 0.035, h = 0.07, y0 = heightAt(c.x, c.z) + 0.07;
      for (const [ox, oy] of [[-w, 0], [-w, h], [w, h], [w, 0]]) { const q = c.clone().addScaledVector(n, ox); pos.push(q.x, y0 + oy, q.z); }
    }
    for (let i = 0; i < N; i++) {
      const a = base + i * 4, b = a + 4;
      for (let f = 0; f < 3; f++) { idx.push(a + f, b + f, a + f + 1, a + f + 1, b + f, b + f + 1); }
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setIndex(idx);
  rg.computeVertexNormals();
  g.add(mesh(rg, M.steel(), { cast: false }));
  const sleeperGeo = new THREE.BoxGeometry(1.3, 0.08, 0.2);
  const S = Math.floor(length / 0.62);
  const sl = new THREE.InstancedMesh(sleeperGeo, M.timber(), S);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < S; i++) {
    const u = (i + 0.5) / S;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    m4.compose(new THREE.Vector3(p.x, heightAt(p.x, p.z) + 0.035, p.z), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(t.x, t.z) + Math.PI / 2 + (i % 3 - 1) * 0.04), new THREE.Vector3(1, 1, 1));
    sl.setMatrixAt(i, m4);
  }
  sl.receiveShadow = true;
  g.add(sl);
  return g;
}

// ------------------------------------------------------------------------------------------------ crystal cluster
export const crystalMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Crystal', color: '#2a2234', emissive: '#ff9a3c', emissiveIntensity: 2.0, roughness: 0.15, metalness: 0.05, flatShading: true });
export function makeCrystalCluster(seed = 1) {
  const g = new THREE.Group(); g.name = 'crystal_cluster';
  const crystals = cg(`crystal-${seed % 4}`, () => {
    const r = rng(seed * 13 + 5); const parts = [];
    const n = 5 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const rad = 0.05 + r() * 0.09, h = 0.25 + r() * 0.65 * (i === 0 ? 1.4 : 1);
      const prism = new THREE.CylinderGeometry(rad, rad * 1.1, h, 6); prism.translate(0, h / 2, 0);
      const tip = new THREE.ConeGeometry(rad, rad * 2.2, 6); tip.translate(0, h + rad * 1.1, 0);
      const tilt = i === 0 ? 0.1 : 0.35 + r() * 0.6, az = r() * Math.PI * 2;
      const m = T((r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25, Math.cos(az) * tilt, 0, Math.sin(az) * tilt);
      parts.push([prism, m], [tip, m]);
    }
    return merge(parts);
  });
  const base = cg('crystal-base', () => { const d = new THREE.DodecahedronGeometry(0.28, 0); d.scale(1.2, 0.45, 1.1); return d; });
  g.add(mesh(crystals, crystalMat, { cast: false }), mesh(base, M.boulder(), { cast: false }));
  return g;
}

// ------------------------------------------------------------------------------------------------ placement
/**
 * Place every prop in the cavern. Returns { lanterns: [{ group, glass, light, phase }], swing[] } — lights are
 * created here (warm flickering point lights at lanterns) and handed to the lighting system.
 */
export function placeProps(ctx, root) {
  const rand = rng(2024);
  const out = { lanterns: [], crystals: [], carts: [], glbCrystalMats: new Set() };
  /** swapIn + hand the swapped group to onSwap (to pick up its Emissive_* materials). */
  const swap = (name, group, onSwap) => {
    try {
      const p = ctx.assets?.swapIn?.(name, group);
      p?.then?.((ok) => { if (ok && onSwap) onSwap(group); })?.catch?.(() => {});
    } catch { /* optional */ }
  };
  const emissiveMats = (group) => { const list = []; group.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.name?.startsWith?.('Emissive_') && !list.includes(m)) list.push(m); }); return list; };
  const polar = (deg, r) => { const th = THREE.MathUtils.degToRad(deg); return new THREE.Vector3(Math.sin(th) * r, 0, Math.cos(th) * r); };
  const faceCenter = (obj) => { obj.rotation.y = Math.atan2(-obj.position.x, -obj.position.z); };

  // ---- timber supports along the walls, each with a hanging lantern (180° is The Deep's tunnel mouth, 0° — right
  // behind the spawn — is Undertown's: that support moved to −28°, between the mouth and the Sell Counter)
  const supportAngles = [-28, 92, -92, 148, -148];
  for (const a of supportAngles) {
    const th = THREE.MathUtils.degToRad(a);
    const r = Math.min(15.25, wallRadiusAt(1.8, th) - 0.45);
    const s = makeSupportBeam();
    s.position.copy(polar(a, r)); s.position.y = floorY(s.position.x, s.position.z) - 0.05;
    faceCenter(s);
    root.add(s); swap('support_beam', s);
    // lantern hanging from the cross beam on a short chain
    const lan = makeLantern();
    const chain = 0.25 + rand() * 0.35;
    const hook = new THREE.Vector3(0, 3.26, 0.12).applyEuler(s.rotation).add(s.position);
    lan.group.position.copy(hook).add(new THREE.Vector3(0, -chain, 0));
    const ch = mesh(cg('chain', () => new THREE.CylinderGeometry(0.006, 0.006, 1, 4)), M.darkIron(), { cast: false });
    ch.scale.y = chain; ch.position.copy(hook).add(new THREE.Vector3(0, -chain / 2, 0));
    root.add(lan.group, ch);
    const entry = { ...lan, anchor: lan.group.position.clone().add(lan.lightOffset), phase: rand() * 10, glb: [] };
    swap('lantern', lan.group, (g) => { entry.glb = emissiveMats(g).map((m) => ({ m, base: m.emissiveIntensity || 1 })); });
    out.lanterns.push(entry);
  }

  // ---- crates & barrels (with colliders)
  const piles = [
    { a: -66, r: 13.7, kind: 'barrel' }, { a: -70, r: 14.3, kind: 'barrel' }, { a: -75, r: 13.9, kind: 'crate' }, { a: -75, r: 13.9, kind: 'crate', stack: true },
    { a: 64, r: 14.0, kind: 'crate' }, { a: 70, r: 13.6, kind: 'barrel' }, { a: 73, r: 14.4, kind: 'crate' },
    { a: 17, r: 14.2, kind: 'crate' }, { a: 20, r: 13.5, kind: 'barrel' }, { a: -17, r: 14.1, kind: 'crate' }, { a: -15, r: 14.4, kind: 'crate', stack: true },
    // beside the tunnel mouths (112° Polishing Works, −112° Gem Market) — the mouths themselves stay clear
    { a: 130, r: 14.3, kind: 'barrel' }, { a: 133, r: 14.5, kind: 'crate' }, { a: -131, r: 14.2, kind: 'crate' }, { a: -134, r: 14.5, kind: 'barrel' },
    { a: -95.5, r: 14.6, kind: 'barrel' },
  ];
  let seed = 1;
  // graphics tier: keep a deterministic share of the decorative piles / wall crystals (fewer meshes + triangles)
  const decor = ctx.quality?.tier?.decor ?? 1;
  const keep = (i) => decor >= 1 || ((i * 0.618034) % 1) < decor;
  let pileIndex = 0;
  for (const p of piles) {
    if (!keep(pileIndex++)) { if (!p.stack) seed++; continue; }
    const obj = p.kind === 'crate' ? makeCrate(seed++) : makeBarrel();
    obj.position.copy(polar(p.a + (p.stack ? 1.5 : 0), p.r));
    obj.position.y = floorY(obj.position.x, obj.position.z) + (p.stack ? 0.9 : 0);
    if (p.stack) { obj.scale.setScalar(0.85); obj.rotation.y += 0.5; }
    else if (p.kind === 'barrel') obj.rotation.y = rand() * 6;
    root.add(obj); swap(p.kind, obj);
    if (!p.stack) ctx.addCollider({ x: obj.position.x, z: obj.position.z, r: p.kind === 'crate' ? 0.6 : 0.4 });
    obj.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  }

  // ---- rails + minecart at the back: the track comes out of The Deep's tunnel (180°), sweeps around behind the
  // rock and runs into the wall at 230°; the cart waits off to the side so the mouth stays clear
  const deep = mouthFrames().find((m) => m.t.to === 'arena');
  const railPts = [];
  if (deep) railPts.push(deep.frame.toWorld(0, 0, 0.25), deep.frame.toWorld(0, 0, 1.4));
  for (const [a, r] of [[186, 13.55], [197, 13.2], [209, 13.15], [220, 13.5]]) railPts.push(polar(a, r));
  railPts.push(polar(229, 15.8));
  const curve = new THREE.CatmullRomCurve3(railPts);
  const rails = makeRails(curve, curve.getLength());
  root.add(rails);
  const cart = makeMinecart();
  {
    const u = 0.66;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    cart.position.set(p.x, floorY(p.x, p.z) + 0.07, p.z);
    cart.rotation.y = Math.atan2(t.x, t.z);
    root.add(cart); swap('minecart', cart);
    ctx.addCollider({ x: p.x, z: p.z, r: 0.85 });
    out.carts.push(cart);
  }

  // ---- glowing mineral clusters embedded in the walls (tinted per layer)
  const crystalSpots = [
    [35, 0.6], [38, 2.8], [110, 1.4], [135, 4.2], [160, 0.8], [172, 3.2], [205, 1.9], [238, 0.7], [255, 3.6],
    [290, 1.2], [300, 5.0], [318, 0.5], [-8, 3.8], [100, 6.2], [200, 6.0], [62, 4.6],
  ];
  for (let i = 0; i < crystalSpots.length; i++) {
    if (!keep(i + 3)) continue;
    let [a, y] = crystalSpots[i];
    // slide clusters off the tunnel portals (they'd poke through the arch / sign)
    for (let k = 0; k < 4 && y < 6 && nearMouth(a, 14); k++) a += a % 2 ? -8 : 8;
    const th = THREE.MathUtils.degToRad(a);
    const r = wallRadiusAt(y, th) - (y < 0.9 ? 0.6 : 0.25);
    const c = makeCrystalCluster(i + 1);
    c.position.set(Math.sin(th) * r, y < 0.9 ? floorY(Math.sin(th) * r, Math.cos(th) * r) : y, Math.cos(th) * r);
    // point outward from the wall (toward the cave centre, tilted up)
    const inward = new THREE.Vector3(-Math.sin(th), y < 0.9 ? 2.2 : 0.35 + rand() * 0.5, -Math.cos(th)).normalize();
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), inward);
    c.scale.setScalar(0.45 + rand() * 0.6);
    root.add(c); swap('crystal_cluster', c, (g) => { for (const m of emissiveMats(g)) out.glbCrystalMats.add(m); });
    out.crystals.push(c);
  }

  // ceiling crystals around the light-shaft crack
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2, r = 1.2 + rand() * 1.6;
    const x = Math.sin(a) * r - 0.5, z = Math.cos(a) * r - 1.2;
    const c = makeCrystalCluster(20 + i);
    c.position.set(x, ceilingAt(x, z) + 0.15, z);
    c.rotation.x = Math.PI + (rand() - 0.5) * 0.6;
    c.scale.setScalar(0.6 + rand() * 0.5);
    root.add(c);
    out.crystals.push(c);
  }
  void LAYOUT;
  return out;
}
