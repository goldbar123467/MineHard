// BEDROCK VAULT — shared PBR materials for the cavern, props, stations and machines. OWNER: agent 5.
// One instance per look (shared across meshes) keeps draw-state changes and shader programs low.
// Materials that animate per object (glows, flashes) are cloned by the caller.

import * as THREE from 'three';
import { woodTextures, metalTextures, rockTextures } from './tex.js';

const lib = new Map();
function get(key, fn) { if (!lib.has(key)) lib.set(key, fn()); return lib.get(key); }

export const M = {
  timber: () => get('timber', () => { const t = woodTextures('timber'); return new THREE.MeshStandardMaterial({ name: 'Timber', map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.88, color: '#c9b49c' }); }),
  plank: () => get('plank', () => { const t = woodTextures('plank'); return new THREE.MeshStandardMaterial({ name: 'Plank', map: t.map, normalMap: t.normalMap, roughness: 0.8, color: '#d8c2a6' }); }),
  darkWood: () => get('darkWood', () => { const t = woodTextures('dark'); return new THREE.MeshStandardMaterial({ name: 'DarkWood', map: t.map, normalMap: t.normalMap, roughness: 0.62, color: '#d0b8a0' }); }),
  iron: () => get('iron', () => { const t = metalTextures(); return new THREE.MeshStandardMaterial({ name: 'Iron', color: '#4a4744', metalness: 0.85, roughness: 0.55, roughnessMap: t.roughnessMap, normalMap: t.normalMap }); }),
  darkIron: () => get('darkIron', () => { const t = metalTextures(); return new THREE.MeshStandardMaterial({ name: 'DarkIron', color: '#26231f', metalness: 0.8, roughness: 0.6, roughnessMap: t.roughnessMap }); }),
  steel: () => get('steel', () => { const t = metalTextures(); return new THREE.MeshStandardMaterial({ name: 'Steel', color: '#8a8e94', metalness: 0.92, roughness: 0.35, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.5, 0.5) }); }),
  chrome: () => get('chrome', () => new THREE.MeshStandardMaterial({ name: 'Chrome', color: '#c9ced6', metalness: 1, roughness: 0.18 })),
  rust: () => get('rust', () => { const t = metalTextures(); return new THREE.MeshStandardMaterial({ name: 'Rust', color: '#6b3d24', metalness: 0.45, roughness: 0.85, roughnessMap: t.roughnessMap, normalMap: t.normalMap }); }),
  brass: () => get('brass', () => { const t = metalTextures(); return new THREE.MeshStandardMaterial({ name: 'Brass', color: '#c99a4a', metalness: 1, roughness: 0.32, roughnessMap: t.roughnessMap }); }),
  copper: () => get('copper', () => { const t = metalTextures(); return new THREE.MeshStandardMaterial({ name: 'Copper', color: '#b0623a', metalness: 1, roughness: 0.4, roughnessMap: t.roughnessMap }); }),
  gold: () => get('gold', () => new THREE.MeshStandardMaterial({ name: 'Gold', color: '#ffc94a', metalness: 1, roughness: 0.22, emissive: '#3a2400', emissiveIntensity: 0.4 })),
  stone: () => get('stone', () => { const t = rockTextures(); return new THREE.MeshStandardMaterial({ name: 'Stone', color: '#ffffff', vertexColors: true, map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 }); }),
  boulder: () => get('boulder', () => { const t = rockTextures(); return new THREE.MeshStandardMaterial({ name: 'Boulder', color: '#6a5f55', map: t.map, normalMap: t.normalMap, roughness: 0.95, flatShading: true }); }),
  rubber: () => get('rubber', () => new THREE.MeshStandardMaterial({ name: 'Rubber', color: '#16140f', roughness: 0.9 })),
  leather: () => get('leather', () => new THREE.MeshStandardMaterial({ name: 'Leather', color: '#4a2a18', roughness: 0.75 })),
  cloth: () => get('cloth', () => new THREE.MeshStandardMaterial({ name: 'Cloth', color: '#7a2a1e', roughness: 0.95, side: THREE.DoubleSide })),
  soot: () => get('soot', () => new THREE.MeshStandardMaterial({ name: 'Soot', color: '#0c0a09', roughness: 1 })),
  hazard: () => get('hazardPaint', () => new THREE.MeshStandardMaterial({ name: 'HazardPaint', color: '#d9a21c', roughness: 0.6, metalness: 0.2 })),
  paintRed: () => get('paintRed', () => new THREE.MeshStandardMaterial({ name: 'PaintRed', color: '#8e2a1c', roughness: 0.55, metalness: 0.35 })),
  /** Generic self-lit material (bloom picks it up). Not shared: callers animate intensity. */
  glow: (color, intensity = 2, name = 'Emissive_Glow') => {
    const m = new THREE.MeshStandardMaterial({ name, color: '#000000', emissive: color, emissiveIntensity: intensity, roughness: 1 });
    return m;
  },
};

/** Clone a shared material lazily for an object that needs its own uniforms (flash/tint). */
export function own(mat) { return mat.clone(); }
