// BEDROCK VAULT — low-tier material simplifier. OWNER: lead (performance pass).
//
// On the low graphics tier every plain MeshStandardMaterial in the scene (terrain, props, stations, machines,
// pickaxe, GLB models) is swapped for a cached MeshLambertMaterial with the same colour / texture / emissive and
// no normal / roughness / metalness maps. Measured on a software rasterizer, Lambert shades at ~30 ms where the
// original standard materials took ~170 ms for the same frame — the single biggest fill-rate win for Chromebooks.
//
// Materials with custom shader code (onBeforeCompile: the rock, crystals) are left alone. Gameplay code keeps
// animating the ORIGINAL materials (lantern flicker, pad glow, forge coals…); each frame the changed values are
// mirrored onto the Lambert copies. New objects (machines placed later, chest, GLBs that load late) are picked up
// by a cheap scene sweep every half second.

import * as THREE from 'three';

export function createSimplifier(scene, { keepNormalMap = false } = {}) {
  const map = new Map();   // original material → { lam, last }
  const seen = new WeakSet();
  let sweepT = 0;

  function convertible(m) {
    return m && m.isMeshStandardMaterial && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile;
  }

  function lambertFor(m) {
    let e = map.get(m);
    if (e) return e.lam;
    const lam = new THREE.MeshLambertMaterial({
      name: m.name, color: m.color, map: m.map, vertexColors: m.vertexColors,
      emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
      aoMap: m.aoMap, aoMapIntensity: m.aoMapIntensity, alphaMap: m.alphaMap, alphaTest: m.alphaTest,
      transparent: m.transparent, opacity: m.opacity, side: m.side, flatShading: m.flatShading,
      fog: m.fog, depthWrite: m.depthWrite, depthTest: m.depthTest, blending: m.blending, toneMapped: m.toneMapped,
      polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits,
      visible: m.visible,
    });
    if (keepNormalMap && m.normalMap) { lam.normalMap = m.normalMap; lam.normalScale = m.normalScale; lam.normalMapType = m.normalMapType; }
    // metals look near-black without the environment map — lift them toward their albedo
    if (m.metalness > 0.5) lam.color.multiplyScalar(1.8);
    e = { lam, last: snapshot(m) };
    map.set(m, e);
    return lam;
  }

  function snapshot(m) {
    return { c: m.color.getHex(), e: m.emissive.getHex(), ei: m.emissiveIntensity, o: m.opacity, v: m.visible };
  }

  function sweep() {
    scene.traverse((o) => {
      if (!o.isMesh || seen.has(o)) return;
      seen.add(o);
      if (Array.isArray(o.material)) {
        if (o.material.every(convertible)) o.material = o.material.map(lambertFor);
        return;
      }
      if (convertible(o.material)) o.material = lambertFor(o.material);
    });
  }

  function update(dt) {
    sweepT -= dt;
    if (sweepT <= 0) { sweepT = 0.5; sweep(); }
    // mirror animated values from the originals (only when they changed, so direct edits to a copy survive)
    for (const [m, e] of map) {
      const l = e.last;
      const c = m.color.getHex();
      if (c !== l.c) { e.lam.color.setHex(c); if (m.metalness > 0.5) e.lam.color.multiplyScalar(1.8); l.c = c; }
      const em = m.emissive.getHex();
      if (em !== l.e) { e.lam.emissive.setHex(em); l.e = em; }
      if (m.emissiveIntensity !== l.ei) { e.lam.emissiveIntensity = m.emissiveIntensity; l.ei = m.emissiveIntensity; }
      if (m.opacity !== l.o) { e.lam.opacity = m.opacity; l.o = m.opacity; }
      if (m.visible !== l.v) { e.lam.visible = m.visible; l.v = m.visible; }
    }
  }

  sweep();
  return { update, sweep, get count() { return map.size; } };
}
