// BEDROCK VAULT — optional GLB model overrides. OWNER: lead.
//
// Every model in the game is procedural. If a file assets/models/<name>.glb exists AND is listed in
// assets/models/manifest.json (e.g. ["pickaxe", "chest", "piston"]), ctx.assets.swapIn(name, group)
// replaces the procedural children of `group` with the GLB, scaled to fit the procedural bounds.
// Standard names: pickaxe, chest, forge, shop_counter, pad, piston, drill, laser.
// Animated parts still work as long as the modules keep animating `group` itself.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createAssets() {
  const loader = new GLTFLoader();
  let manifestP = null;
  const cache = new Map();

  function manifest() {
    if (!manifestP) {
      manifestP = (location.protocol.startsWith('http')
        ? fetch('assets/models/manifest.json').then((r) => (r.ok ? r.json() : [])).catch(() => [])
        : Promise.resolve([]));
    }
    return manifestP;
  }

  async function load(name) {
    const list = await manifest();
    if (!Array.isArray(list) || !list.includes(name)) return null;
    if (!cache.has(name)) {
      cache.set(name, new Promise((res) => loader.load(`assets/models/${name}.glb`, (g) => res(g.scene), undefined, () => res(null))));
    }
    const scene = await cache.get(name);
    return scene ? scene.clone(true) : null;
  }

  /** If an override GLB exists, replace group's children with it (fit to the procedural bounding box). */
  async function swapIn(name, group, { keep = [] } = {}) {
    const model = await load(name);
    if (!model) return false;
    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3());
    const mbox = new THREE.Box3().setFromObject(model);
    const msize = mbox.getSize(new THREE.Vector3());
    const s = Math.min(size.x / msize.x || 1, size.y / msize.y || 1, size.z / msize.z || 1);
    model.scale.setScalar(s);
    const center = mbox.getCenter(new THREE.Vector3()).multiplyScalar(s);
    model.position.set(-center.x, -mbox.min.y * s, -center.z);
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    for (const c of [...group.children]) if (!keep.includes(c)) group.remove(c);
    group.add(model);
    return true;
  }

  return { load, swapIn };
}
