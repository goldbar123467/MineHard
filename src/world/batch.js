// BEDROCK VAULT — static batching: merge meshes that never move and share a material into one draw call.
// Used by the cavern once every GLB swap has landed. Each prop/station GLB is several meshes (wood, iron, brass…),
// and the same materials repeat across crates, barrels, beams and stations — merging cuts ~150 draw calls to a few
// dozen, which matters most on Chromebooks and integrated GPUs where per-draw CPU/driver overhead is high.
//
// Skipped (left as is): instanced / skinned / morphed meshes, multi-material meshes, transparent or custom-shader
// materials (they sort or animate per object), invisible meshes, and anything under an `exclude` object.
// Material-level animation (emissive flicker, tint) keeps working because merged meshes share the original material.
//
// bakeColors (low / safe tiers, where every material is a plain Lambert anyway): untextured, non-glowing opaque
// materials are merged ACROSS materials — each one's colour is written into a vertex-colour attribute and they all
// share one white vertex-coloured Lambert. On the Blender props that turns ~30 wood/iron/brass/stone materials into one
// draw call. Glowing (emissive) or textured materials keep their own batch so their animation still works.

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

const BAKE_DROP = ['uv', 'uv1', 'uv2', 'tangent', 'color'];
function plain(mat) {
  if (!(mat.isMeshLambertMaterial || mat.isMeshStandardMaterial || mat.isMeshPhongMaterial)) return false;
  if (mat.map || mat.emissiveMap || mat.normalMap || mat.alphaMap || mat.aoMap || mat.lightMap || mat.bumpMap || mat.vertexColors) return false;
  if (mat.emissive && mat.emissiveIntensity > 0 && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.004) return false;
  if (mat.userData?.animated || mat.userData?.noBake) return false;
  return true;
}
const bakedMats = new Map();
function bakedMaterial(side, flat) {
  const k = `${side}|${flat ? 1 : 0}`;
  if (!bakedMats.has(k)) bakedMats.set(k, new THREE.MeshLambertMaterial({ name: 'BakedStatic', vertexColors: true, side, flatShading: flat }));
  return bakedMats.get(k);
}
function bakeSignature(g) {
  return Object.keys(g.attributes).filter((k) => !BAKE_DROP.includes(k)).sort().map((k) => `${k}${g.attributes[k].itemSize}`).join(',');
}

function signature(g) {
  return Object.keys(g.attributes).sort().map((k) => `${k}${g.attributes[k].itemSize}${g.attributes[k].normalized ? 'n' : ''}`).join(',');
}

/** Merge static meshes under `roots` into `target` (one mesh per material). Returns { before, after }. */
export function batchStatic(roots, target, { exclude = [], bakeColors = false } = {}) {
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
      const bake = bakeColors && plain(o.material);
      const key = bake
        ? `BAKE|${o.material.side}|${o.material.flatShading ? 1 : 0}|${bakeSignature(o.geometry)}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`
        : `${o.material.uuid}|${signature(o.geometry)}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
  }

  let after = 0;
  const merged = new THREE.Group();
  merged.name = 'static-batch';
  const col = new THREE.Color();
  for (const [key, list] of groups) {
    const bake = key.startsWith('BAKE|');
    if (list.length < 2) { after += list.length; continue; }
    const geos = [];
    for (const m of list) {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (bake) {
        for (const k of BAKE_DROP) if (g.attributes[k]) g.deleteAttribute(k);
        // the colour this material renders with on the Lambert tiers (simplify.js brightens metals ×1.8)
        col.copy(m.material.color);
        if (m.material.isMeshStandardMaterial && m.material.metalness > 0.5) col.multiplyScalar(1.8);
        const n = g.attributes.position.count, c = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      }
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
    const mesh = new THREE.Mesh(geo, bake ? bakedMaterial(list[0].material.side, list[0].material.flatShading) : list[0].material);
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
