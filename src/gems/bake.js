// BEDROCK VAULT — draw-call reduction for the gem rooms' models. OWNER: gems agent.
//
//   collapseJoints(model, names, { tint })  For each named joint node (e.g. body / head / arm_l / arm_r): every mesh it owns
//        (descendants not under another joint) is baked into ONE mesh in the joint's space, material colors baked
//        (and base-color textures, sampled at each vertex's UV) into vertex colors with a shared MeshLambertMaterial; 'Emissive*' materials go into a second merged mesh
//        (shared MeshBasicMaterial, vertex color = emissive × intensity so bloom still picks it up).
//        tint = { Emissive_Gem: '#ff2d4a' } recolors glowing materials by name prefix (gems the NPCs wear / hold).
//        Works on the procedural models and on swapped-in GLBs (multi-material nodes → several primitives).
//   mergeByMaterial(group, { skip })  Static parts: meshes that share a material are merged into one mesh (keeps
//        maps / UVs). Objects in `skip` (and their subtrees) are left alone (animated parts).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let litMat = null, glowMat = null;
const LIT = () => (litMat ||= new THREE.MeshLambertMaterial({ name: 'NpcBaked', vertexColors: true }));
const GLOW = () => (glowMat ||= new THREE.MeshBasicMaterial({ name: 'Emissive_NpcBaked', vertexColors: true }));
const isGlow = (m) => /^Emissive/i.test(m?.name || '');

function bakeColor(m, out, tint) {
  if (isGlow(m) && m.emissive) {
    const k = Math.min(1.5, m.emissiveIntensity ?? 1); // GLB emissive strengths can be large: keep bloom gentle
    const t = tint && Object.keys(tint).find((p) => (m.name || '').startsWith(p));
    if (t) { out.set(tint[t]).multiplyScalar(1.25); return out; }
    out.setRGB(m.emissive.r * k, m.emissive.g * k, m.emissive.b * k);
    if (m.color) { out.r += m.color.r * 0.35; out.g += m.color.g * 0.35; out.b += m.color.b * 0.35; }
    if (out.r + out.g + out.b < 0.02 && m.color) out.copy(m.color);
  } else if (m?.color) out.copy(m.color);
  else out.setRGB(0.6, 0.6, 0.6);
  return out;
}

/** Color lookup for a material's base-color texture (sampled per vertex at its UV), cached per texture. */
const texCache = new Map();
function texSampler(tex) {
  if (!tex?.image) return null;
  if (texCache.has(tex.uuid)) return texCache.get(tex.uuid);
  let sampler = null;
  try {
    const img = tex.image;
    const w0 = img.width || img.videoWidth || 0, h0 = img.height || img.videoHeight || 0;
    if (w0 && h0 && typeof document !== 'undefined') {
      const w = Math.min(128, w0), h = Math.min(128, h0);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g2 = c.getContext('2d', { willReadFrequently: true });
      g2.drawImage(img, 0, 0, w, h);
      const data = g2.getImageData(0, 0, w, h).data;
      tex.updateMatrix?.();
      const e = tex.matrix.elements, flip = !!tex.flipY;
      sampler = (u, v, out) => {
        let x = e[0] * u + e[3] * v + e[6], y = e[1] * u + e[4] * v + e[7];
        x -= Math.floor(x); y -= Math.floor(y);
        if (flip) y = 1 - y;
        const i = (Math.min(h - 1, Math.floor(y * h)) * w + Math.min(w - 1, Math.floor(x * w))) * 4;
        return out.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace);
      };
    }
  } catch { sampler = null; } // e.g. a cross-origin image: fall back to the flat material color
  texCache.set(tex.uuid, sampler);
  return sampler;
}

/** Slice of a non-indexed geometry → position + normal + color geometry (material color × texture at the UV). */
function slice(g, start, count, m, tint) {
  const n = g.attributes.position.count;
  const s = Math.max(0, start), e = Math.min(n, start + (Number.isFinite(count) ? count : n));
  if (e <= s) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(g.attributes.position.array.slice(s * 3, e * 3), 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(g.attributes.normal.array.slice(s * 3, e * 3), 3));
  const base = bakeColor(m, new THREE.Color(), tint);
  const uv = g.attributes.uv;
  const samp = !isGlow(m) && m?.map && uv ? texSampler(m.map) : null;
  const c = new Float32Array((e - s) * 3);
  const t = new THREE.Color();
  for (let i = 0; i < e - s; i++) {
    if (samp) { samp(uv.getX(s + i), uv.getY(s + i), t).multiply(base); } else t.copy(base);
    c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b;
  }
  out.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return out;
}

export function collapseJoints(model, names = ['body', 'head', 'arm_l', 'arm_r'], { dispose = false, tint = null, keepGlow = false } = {}) {
  model.updateMatrixWorld(true);
  const joints = names.map((n) => model.getObjectByName(n)).filter(Boolean);
  const jointSet = new Set(joints);
  const containsJoint = (o) => { let f = false; o.traverse((c) => { if (c !== o && jointSet.has(c)) f = true; }); return f; };
  const inv = new THREE.Matrix4(), M = new THREE.Matrix4();
  for (const j of joints) {
    const owned = [];
    j.traverse((o) => {
      if (!o.isMesh || o.userData.baked) return;
      let p = o;
      while (p && !jointSet.has(p)) p = p.parent;
      if (p === j) owned.push(o);
    });
    if (!owned.length) continue;
    inv.copy(j.matrixWorld).invert();
    const lit = [], glow = [];
    const removable = [];
    for (const o of owned) {
      if (!o.geometry?.attributes?.position) continue;
      if (o !== j && containsJoint(o)) continue; // a mesh that parents another joint stays as it is
      // keepGlow: glowing meshes keep their own (possibly animated / re-tinted) materials
      if (keepGlow && [].concat(o.material).some(isGlow)) continue;
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      M.multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(M);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
      for (const gr of groups) {
        const m = mats[gr.materialIndex ?? 0] || mats[0];
        const part = slice(g, gr.start, gr.count, m, tint);
        if (part) (isGlow(m) ? glow : lit).push(part);
      }
      g.dispose();
      removable.push(o);
    }
    if (!lit.length && !glow.length) continue;
    for (const o of removable) {
      if (dispose) { o.geometry?.dispose?.(); }
      if (o === j) { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); j.geometry = e; j.material = LIT(); }
      else o.removeFromParent();
    }
    const add = (parts, mat, suffix) => {
      if (!parts.length) return;
      const geo = mergeGeometries(parts, false);
      for (const p of parts) p.dispose();
      if (!geo) return;
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `${j.name}_${suffix}`;
      mesh.userData.baked = true;
      mesh.castShadow = mat === LIT(); mesh.receiveShadow = true;
      j.add(mesh);
    };
    add(lit, LIT(), 'baked');
    add(glow, GLOW(), 'glow');
  }
  return model;
}

export function mergeByMaterial(group, { skip = [] } = {}) {
  group.updateMatrixWorld(true);
  const skipSet = new Set(skip.filter(Boolean));
  const inSkip = (o) => { for (let p = o; p && p !== group; p = p.parent) if (skipSet.has(p)) return true; return false; };
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map();
  group.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || inSkip(o) || o.children.length || !o.geometry?.attributes?.position) return;
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(o);
  });
  const M = new THREE.Matrix4();
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const hasUv = list.every((o) => o.geometry.attributes.uv);
    const geos = list.map((o) => {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!(k === 'position' || k === 'normal' || (hasUv && k === 'uv'))) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.morphAttributes = {};
      g.clearGroups();
      M.multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(M);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = `merged_${mat.name || 'mat'}`;
    mesh.castShadow = list.some((o) => o.castShadow); mesh.receiveShadow = true;
    for (const o of list) o.removeFromParent();
    group.add(mesh);
  }
  return group;
}
