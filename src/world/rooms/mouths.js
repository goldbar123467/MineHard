// BEDROCK VAULT — tunnel mouths in the mine's cavern wall: shared geometry helpers. OWNER: undertown agent (round 3;
// written by the rooms agent in round 2).
//
// A tunnel "frame" is a local coordinate system at a mouth: origin on the floor at the arch centre, +Z pointing OUT of
// the tunnel (toward the space it opens into), +X to the right when looking into the tunnel from outside... (X = Y × Z),
// +Y up. Tunnels run along −Z into the rock. The same frame type is used for the rooms' exit tunnels.
//
//   allMouthFrames()              → [{ t, angle, R0, frame }] for every TUNNELS entry (cached) — carving / floors use it
//   mouthFrames()                 → the mouths rooms.js builds: every tunnel EXCEPT Undertown's (src/world/undertown.js
//                                   builds that one in its own warm "town" style)
//   townMouthFrame()              → the Undertown mouth entry (right behind the spawn, angle 0)
//   groundY(x, z)                 → mine floor height with the tunnel corridors flattened (rails / props use this)
//   nearMouth(deg, margin)        → true if a wall angle (deg from +z) is within `margin` degrees of a mouth
//   carveTerrain(terrain)         → cut the cave shell open behind each arch, flatten the floor, clear rubble

import * as THREE from 'three';
import { TUNNELS } from '../../core/data.js';
import { floorY, wallRadiusAt } from '../terrain.js';

/** Inner opening of every tunnel (local units): the tube profile and the hole cut into walls behind arches. */
export const TUBE = { hw: 1.42, wallH: 1.95, crown: 3.25 };
export const CUT = { hw: 1.8, h: 3.65 };

export function makeFrame(origin, yaw) {
  const Z = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const Y = new THREE.Vector3(0, 1, 0);
  const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
  const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(origin);
  const inv = m.clone().invert();
  return {
    origin: origin.clone(), yaw, X, Y, Z, matrix: m, inverse: inv,
    toWorld: (x, y, z, out = new THREE.Vector3()) => out.set(x, y, z).applyMatrix4(m),
    toLocal: (p, out = new THREE.Vector3()) => out.copy(p).applyMatrix4(inv),
  };
}

let cache = null, roomCache = null;
export function allMouthFrames() {
  if (cache) return cache;
  cache = TUNNELS.map((t) => {
    const a = THREE.MathUtils.degToRad(t.angle);
    // arch centre: ~1 m in front of the wall, but never closer to the cave centre than the walk edge
    const wall = Math.min(wallRadiusAt(0.6, a), wallRadiusAt(1.8, a), wallRadiusAt(3.2, a));
    const R0 = THREE.MathUtils.clamp(wall - 0.95, 15.42, 15.95);
    const origin = new THREE.Vector3(Math.sin(a) * R0, 0, Math.cos(a) * R0);
    const frame = makeFrame(origin, a + Math.PI); // +Z faces the cave centre
    return { t, angle: t.angle, R0, wall, frame };
  });
  return cache;
}
/** The mouths the rooms module builds (Undertown's own mouth is built by src/world/undertown.js). */
export function mouthFrames() {
  if (!roomCache) roomCache = allMouthFrames().filter((m) => m.t.to !== 'undertown');
  return roomCache;
}
export function townMouthFrame() { return allMouthFrames().find((m) => m.t.to === 'undertown') || null; }

const tmp = new THREE.Vector3();
/**
 * Corridor weights of (x, z) for one tunnel frame: flat = floor pulled to the tunnel floor (y ≈ 0) in front of and
 * inside the arch; deep = floor pushed far down behind the arch (inside the tube) so it never pokes through a tube
 * floor that slopes down.
 */
export function corridorWeights(frame, x, z) {
  frame.toLocal(tmp.set(x, 0, z), tmp);
  if (tmp.z > 2.2 || tmp.z < -14) return { flat: 0, deep: 0 };
  const ax = Math.abs(tmp.x);
  const flat = (1 - THREE.MathUtils.smoothstep(ax, CUT.hw + 0.1, CUT.hw + 1.9)) * (1 - THREE.MathUtils.smoothstep(tmp.z, 0.7, 2.1));
  const deep = (1 - THREE.MathUtils.smoothstep(ax, 1.7, 2.1)) * (1 - THREE.MathUtils.smoothstep(tmp.z, -1.6, -1.0));
  return { flat, deep };
}

/** Flatten a floor geometry along tunnel corridors (see corridorWeights). Returns the number of moved vertices. */
export function flattenFloor(geo, frames, floorLevel = -0.04) {
  const pos = geo.attributes.position;
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let y = pos.getY(i), moved = false;
    for (const f of frames) {
      const { flat, deep } = corridorWeights(f, x, z);
      if (flat > 0) { y += (Math.min(y, floorLevel) - y) * flat; moved = true; }
      if (deep > 0) { y += (-3 - y) * deep; moved = true; }
    }
    if (moved) { pos.setY(i, y); n++; }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return n;
}

/** Mine floor height with the tunnel corridors flattened (y ≈ 0 inside the arches). */
export function groundY(x, z) {
  let y = floorY(x, z);
  for (const m of allMouthFrames()) {
    const { flat } = corridorWeights(m.frame, x, z);
    if (flat > 0) y += (Math.min(y, -0.03) - y) * flat;
  }
  return y;
}

export function nearMouth(deg, margin = 12) {
  for (const t of TUNNELS) {
    let d = Math.abs(((deg - t.angle) % 360 + 540) % 360 - 180);
    if (d < margin) return true;
  }
  return false;
}

/**
 * Remove triangles of an indexed shell geometry that sit inside a tunnel opening (so the tube behind the arch can be
 * seen). frame: tunnel frame; zFront: only triangles behind this local z are cut; depth: how far back to look.
 */
export function carveShellGeometry(geo, frames, { zFront = 0.6, depth = 9, hw = CUT.hw, h = CUT.h } = {}) {
  const pos = geo.attributes.position;
  const idx = geo.index;
  if (!idx) return 0;
  const inside = new Uint8Array(pos.count);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    for (const f of frames) {
      f.toLocal(p, tmp);
      if (tmp.z < zFront && tmp.z > -depth && Math.abs(tmp.x) < hw && tmp.y < h && tmp.y > -2) { inside[i] = 1; break; }
    }
  }
  const src = idx.array;
  const out = [];
  let removed = 0;
  for (let i = 0; i < src.length; i += 3) {
    if (inside[src[i]] || inside[src[i + 1]] || inside[src[i + 2]]) { removed++; continue; }
    out.push(src[i], src[i + 1], src[i + 2]);
  }
  geo.setIndex(out);
  return removed;
}

/** Hide instances of an InstancedMesh whose position passes `test(worldPos)`. */
function hideInstances(im, test) {
  if (!im?.isInstancedMesh) return 0;
  const m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const p = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < im.count; i++) {
    im.getMatrixAt(i, m4);
    p.setFromMatrixPosition(m4);
    if (test(p)) { im.setMatrixAt(i, zero); n++; }
  }
  if (n) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere?.(); }
  return n;
}

/** Cut the mine's cave shell open at every mouth, flatten the corridor floors and clear rubble from the paths. */
export function carveTerrain(terrain) {
  const frames = allMouthFrames().map((m) => m.frame);
  const stats = { shell: 0, floor: 0, rubble: 0 };
  if (terrain?.shell?.geometry) {
    stats.shell = carveShellGeometry(terrain.shell.geometry, frames);
  }
  if (terrain?.floor?.geometry) stats.floor = flattenFloor(terrain.floor.geometry, frames, -0.035);
  // rubble / stalagmites: keep the walk up to each arch and the arch footprint clear
  const local = new THREE.Vector3();
  const blocked = (p, latPad, fwdPad) => frames.some((f) => { f.toLocal(p, local); return local.z < fwdPad && local.z > -12 && Math.abs(local.x) < CUT.hw + latPad; });
  terrain?.group?.traverse?.((o) => {
    if (!o.isInstancedMesh) return;
    if (o.name === 'stalactites') return;
    stats.rubble += hideInstances(o, (p) => blocked(p, o.name === 'rubble' ? 0.6 : 1.4, o.name === 'rubble' ? 3.2 : 2.0));
  });
  return stats;
}
