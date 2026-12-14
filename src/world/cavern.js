// BEDROCK VAULT — the cavern: floor, walls, lighting, station models (forge, sell counter, pads). OWNER: agent 5.
// Station INTERACTION is owned elsewhere (forge → agent 3, counter + pads → agent 4); this module builds the
// visuals + colliders at the LAYOUT positions and reacts to events for ambience (e.g. forge flare on card:upgraded).

import * as THREE from 'three';
import { LAYOUT } from '../core/data.js';

export function create(ctx) {
  const { scene } = ctx;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(LAYOUT.caveRadius + 2, 48), new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(LAYOUT.caveRadius, LAYOUT.caveRadius, LAYOUT.ceilingHeight, 48, 1, true),
    new THREE.MeshStandardMaterial({ color: '#1e1a17', roughness: 1, side: THREE.BackSide }));
  wall.position.y = LAYOUT.ceilingHeight / 2;
  scene.add(wall);

  scene.add(new THREE.HemisphereLight('#8a7a6a', '#1a1410', 0.6));
  const key = new THREE.PointLight('#ffb56b', 60, 40, 1.6);
  key.position.set(0, 9, 8);
  key.castShadow = true;
  scene.add(key);

  function station(pos, color, label) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.2), new THREE.MeshStandardMaterial({ color }));
    m.position.y = 0.55; m.castShadow = true;
    g.add(m);
    g.position.set(pos.x, 0, pos.z); g.rotation.y = pos.facing || 0;
    scene.add(g);
    ctx.addCollider({ x: pos.x, z: pos.z, r: 1.1 });
    const light = new THREE.PointLight(color, 8, 8); light.position.set(pos.x, 2.5, pos.z); scene.add(light);
    return g;
  }
  station(LAYOUT.forge, '#ff6a2a', 'FORGE');
  station(LAYOUT.shop, '#ffd25e', 'SELL');
  for (const p of LAYOUT.pads) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(LAYOUT.padRadius, LAYOUT.padRadius, 0.08, 24), new THREE.MeshStandardMaterial({ color: '#3a4a5a', emissive: '#0a2a4a' }));
    pad.position.set(p.x, 0.04, p.z);
    scene.add(pad);
  }
  return {};
}
