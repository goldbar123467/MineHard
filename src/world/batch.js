// BEDROCK VAULT — static batching: merge meshes that never move and share a material into one draw call.
// Used by the cavern once every GLB swap has landed. Each prop/station GLB is several meshes (wood, iron, brass…),
// and the same materials repeat across crates, barrels, beams and stations — merging cuts ~150 draw calls to a few
// dozen, which matters most on Chromebooks and integrated GPUs where per-draw CPU/driver overhead is high.
//
// Skipped (left as is): instanced / skinned / morphed meshes, multi-material meshes, transparent or custom-shader
// materials (they sort or animate per object), invisible meshes, and anything under an `exclude` object.
// Material-level animation (emissive flicker, tint) keeps working because merged meshes share the original material.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function batchable(m) {
  if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !m.visible) return false;
  if (Array.isArray(m.material) || !m.material) return false;
  const mat = m.material;
  if (mat.transparent || mat.isShaderMaterial || mat.isRawShaderMaterial || mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return false;
  const g = m.geometry;
  if (!g?.attributes?.position || Object.keys(g.morphAttributes || {}).length) return false;
  if (m.userData?.noBatch) return false;
  return true;
}

function signature(g) {
  return Object.keys(g.attributes).sort().map((k) => `${k}${g.attributes[k].itemSize}${g.attributes[k].normalized ? 'n' : ''}`).join(',');
}

/** Merge static meshes under `roots` into `target` (one mesh per material). Returns { before, after }. */
export function batchStatic(roots, target, { exclude = [] } = {}) {
  const skip = new Set(exclude);
  const groups = new Map();
  let before = 0;
  for (const r of roots) {
    if (!r || skip.has(r)) continue;
    r.updateWorldMatrix(true, true);
    const stack = [r];
    while (stack.length) {
      const o = stack.pop();
      if (skip.has(o) || !o.visible) continue;
      for (const c of o.children) stack.push(c);
      if (!batchable(o)) continue;
      before++;
      const key = `${o.material.uuid}|${signature(o.geometry)}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
  }

  let after = 0;
  const merged = new THREE.Group();
  merged.name = 'static-batch';
  for (const list of groups.values()) {
    if (list.length < 2) { after += list.length; continue; }
    const geos = [];
    for (const m of list) {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      if (m.matrixWorld.determinant() < 0) flipWinding(g);
      for (const k of Object.keys(g.attributes)) if (g.attributes[k].isInterleavedBufferAttribute) g.setAttribute(k, deinterleave(g.attributes[k]));
      g.clearGroups();
      geos.push(g);
    }
    let geo = null;
    try { geo = mergeGeometries(geos, false); } catch { geo = null; }
    for (const g of geos) g.dispose();
    if (!geo) { after += list.length; continue; }
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, list[0].material);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    mesh.matrixAutoUpdate = false;
    merged.add(mesh);
    for (const m of list) m.removeFromParent();
    after++;
  }
  merged.matrixAutoUpdate = false;
  target.add(merged);
  return { before, after, groups: groups.size };
}

function flipWinding(g) {
  for (const attr of Object.values(g.attributes)) {
    const a = attr.array, n = attr.itemSize;
    for (let i = 0; i < attr.count; i += 3) {
      for (let k = 0; k < n; k++) { const t = a[(i + 1) * n + k]; a[(i + 1) * n + k] = a[(i + 2) * n + k]; a[(i + 2) * n + k] = t; }
    }
  }
}

function deinterleave(attr) {
  const out = new Float32Array(attr.count * attr.itemSize);
  for (let i = 0; i < attr.count; i++) for (let k = 0; k < attr.itemSize; k++) out[i * attr.itemSize + k] = attr.getComponent(i, k);
  return new THREE.BufferAttribute(out, attr.itemSize, attr.normalized);
}
