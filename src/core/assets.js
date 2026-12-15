// BEDROCK VAULT — optional art assets: card pictures + GLB models. OWNER: lead.
//
// Everything in the game has a procedural fallback, so the game runs with an empty assets/ folder.
// Drop files in and they are picked up automatically:
//   assets/cards/<cardId>.(png|webp|jpg)   card illustration (portrait, ~512×640), e.g. assets/cards/heavy_head.png
//   assets/cards/_back.(png|webp|jpg)      card back
//   assets/models/<name>.glb               model part, e.g. assets/models/piston_ram.glb (see docs/MODELS.md)
//
// Discovery: assets/manifest.json = { cards: [file...], models: [file...] }. The dev server (server.mjs)
// generates it live; `npm run build` inlines every asset into the single-file build; `npm run manifest`
// writes a static one for other hosts.
//
//   ctx.assets.ready                      Promise — manifest loaded
//   ctx.assets.cardArtURL(id)             → URL string or null (sync; valid after `ready`)
//   ctx.assets.cardArt(id)                → Promise<HTMLImageElement|null>
//   ctx.assets.hasModel(name)             → bool (sync; valid after `ready`)
//   ctx.assets.model(name)                → Promise<THREE.Object3D|null> (fresh clone)
//   ctx.assets.swapIn(name, group, { fit = false })
//        If <name>.glb exists, replace `group`'s children with it. fit:false (default) keeps the GLB's own
//        origin/scale (models authored to docs/MODELS.md spec). fit:true scales/centers it into the
//        procedural bounds (for third-party models). Returns Promise<boolean>.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const IMG_EXT = ['webp', 'png', 'jpg', 'jpeg'];

export function createAssets({ models = true } = {}) {
  const loader = new GLTFLoader();
  const inline = window.__BV_INLINE_ASSETS || null; // { cards: {file: dataURI}, models: {file: dataURI} }
  const KINDS = ['cards', 'models', 'ui', 'portraits', 'banners', 'tutorial'];
  let manifest = Object.fromEntries(KINDS.map((k) => [k, []]));
  const modelCache = new Map();
  const imgCache = new Map();

  const ready = (async () => {
    if (inline) { manifest = Object.fromEntries(KINDS.map((k) => [k, Object.keys(inline[k] || {})])); return; }
    if (!location.protocol.startsWith('http')) return;
    try {
      const r = await fetch('assets/manifest.json', { cache: 'no-store' });
      if (r.ok) { const m = await r.json(); manifest = Object.fromEntries(KINDS.map((k) => [k, m[k] || []])); }
    } catch { /* no assets */ }
  })();

  function url(kind, file) { return inline ? inline[kind][file] : `assets/${kind}/${file}`; }

  function cardArtURL(id) {
    for (const ext of IMG_EXT) { const f = `${id}.${ext}`; if (manifest.cards.includes(f)) return url('cards', f); }
    return null;
  }

  function cardArt(id) {
    if (!imgCache.has(id)) {
      imgCache.set(id, ready.then(() => {
        const u = cardArtURL(id);
        if (!u) return null;
        return new Promise((res) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = u; });
      }));
    }
    return imgCache.get(id);
  }

  function hasModel(name) { return manifest.models.includes(`${name}.glb`); }

  /** Optional image-gen art: imageURL('portraits', 'pip') → URL or null (callers draw a placeholder when null).
   *  Kinds: ui, portraits, banners, tutorial (and cards). Call after `ready` (or use image()). */
  function imageURL(kind, id) {
    const list = manifest[kind] || [];
    for (const ext of IMG_EXT) { const f = `${id}.${ext}`; if (list.includes(f)) return url(kind, f); }
    return null;
  }
  const genCache = new Map();
  /** Promise<HTMLImageElement | null> for an optional image-gen picture. */
  function image(kind, id) {
    const key = `${kind}/${id}`;
    if (!genCache.has(key)) {
      genCache.set(key, ready.then(() => {
        const u = imageURL(kind, id);
        if (!u) return null;
        return new Promise((res) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = u; });
      }));
    }
    return genCache.get(key);
  }

  async function model(name) {
    await ready;
    if (!hasModel(name)) return null;
    if (!modelCache.has(name)) {
      modelCache.set(name, new Promise((res) => loader.load(url('models', `${name}.glb`), (g) => res(unlitBaked(g.scene)), undefined, (e) => { console.warn(`[assets] ${name}.glb failed`, e); res(null); })));
    }
    const scene = await modelCache.get(name);
    if (!scene) return null;
    const clone = scene.clone(true);
    clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return clone;
  }

  /** Models baked in Blender (tools/blender/bakekit.py) carry `Baked_*` materials: the full Cycles lighting is in the
   *  texture, so they are drawn UNLIT — what the Blender render shows is what the game shows, and it is the cheapest
   *  material there is. Shared per material (one MeshBasicMaterial per baked texture). */
  const bakedMats = new Map();
  function unlitBaked(scene) {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const conv = (m) => {
        if (!m || !m.name?.startsWith?.('Baked_') || !m.map) return m;
        if (!bakedMats.has(m)) {
          const b = new THREE.MeshBasicMaterial({ name: m.name, map: m.map, toneMapped: false, fog: true });
          b.userData.baked = true;
          bakedMats.set(m, b);
        }
        return bakedMats.get(m);
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    return scene;
  }

  const inflight = new Set();
  /** Resolves once every swapIn issued so far (and any issued while waiting) has finished. */
  async function settled() {
    await ready;
    while (inflight.size) await Promise.allSettled([...inflight]);
  }

  function swapIn(name, group, opts) {
    const p = doSwapIn(name, group, opts);
    inflight.add(p);
    p.finally(() => inflight.delete(p));
    return p;
  }

  async function doSwapIn(name, group, { fit = false, keep = [] } = {}) {
    if (!models) return false; // safe mode keeps the lighter procedural models
    const m = await model(name);
    if (!m) return false;
    if (fit) {
      const box = new THREE.Box3().setFromObject(group);
      const size = box.getSize(new THREE.Vector3());
      const mbox = new THREE.Box3().setFromObject(m);
      const msize = mbox.getSize(new THREE.Vector3());
      const s = Math.min(size.x / msize.x || 1, size.y / msize.y || 1, size.z / msize.z || 1);
      m.scale.setScalar(s);
      const c = mbox.getCenter(new THREE.Vector3()).multiplyScalar(s);
      m.position.set(-c.x, -mbox.min.y * s, -c.z);
    }
    for (const c of [...group.children]) if (!keep.includes(c)) group.remove(c);
    group.add(m);
    return true;
  }

  return { ready, cardArtURL, cardArt, hasModel, model, swapIn, settled, imageURL, image };
}
