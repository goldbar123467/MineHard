// BEDROCK VAULT — auto-miner 3D models + animation. OWNER: agent 5.
//
//   ctx.machineModels.create(type, level) → {
//     object3D,                         // origin at pad center on the floor; FRONT faces local -z (toward the rock)
//     update(dt, { progress, active }), // progress 0..1 through the current cycle; the hit lands at progress wrap (1 → 0)
//     setLevel(level),                  // visual upgrade (bigger / shinier / extra parts)
//   }
// machines.js (agent 4) positions + rotates object3D so local -z points at the rock center.

import * as THREE from 'three';

const COLORS = { piston: '#c9822f', drill: '#4f8fd6', laser: '#d14ad1' };

export function create(ctx) {
  function create(type, level) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.9), new THREE.MeshStandardMaterial({ color: COLORS[type] || '#888' }));
    body.position.y = 0.7; body.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 1.2), new THREE.MeshStandardMaterial({ color: '#999', metalness: 0.8 }));
    arm.position.set(0, 1.0, -0.6);
    g.add(body, arm);
    let lv = level;
    return {
      object3D: g,
      update(dt, { progress, active }) { arm.position.z = -0.6 - (active ? Math.pow(progress, 6) : 0) * 0.8; },
      setLevel(l) { lv = l; body.scale.setScalar(1 + (lv - 1) * 0.12); },
    };
  }
  return { create };
}
