// BEDROCK VAULT — auto-miner 3D models + animation. OWNER: agent 5.
//
//   ctx.machineModels.create(type, level) → {
//     object3D,        // origin at pad center on the floor; FRONT faces local +Z (toward the rock) — see docs/MODELS.md
//     toolHeight,      // local y (m) of the tool axis; machines.js aims a horizontal line at the rock from this height
//     update(dt, { progress, active, target }),
//                      // progress 0..1 through the current cycle — damage lands when progress wraps 1 → 0
//                      // active   false when there is no damageable rock (idle / spin down)
//                      // target   world-space Vector3 on the rock surface this machine hits (reach/aim/beam end)
//     strike(),        // called the instant a hit lands (impact flash, steam puff, recoil)
//     setLevel(level), // visual upgrade (L2 reinforced, L3 glowing accents)
//   }
// machines.js (agent 4) positions object3D on the pad and sets rotation.y = atan2(-x, -z) so local +Z faces the rock axis.

import * as THREE from 'three';

const COLORS = { piston: '#c9822f', drill: '#4f8fd6', laser: '#d14ad1' };

export function create(ctx) {
  function create(type, level) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.9), new THREE.MeshStandardMaterial({ color: COLORS[type] || '#888' }));
    body.position.y = 0.7; body.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 1.2), new THREE.MeshStandardMaterial({ color: '#999', metalness: 0.8 }));
    arm.position.set(0, 1.0, 0.6);
    g.add(body, arm);
    let lv = level;
    return {
      object3D: g,
      toolHeight: 1.0,
      update(dt, { progress, active }) { arm.position.z = 0.6 + (active ? Math.pow(progress, 6) : 0) * 0.8; },
      strike() {},
      setLevel(l) { lv = l; body.scale.setScalar(1 + (lv - 1) * 0.12); },
    };
  }
  return { create };
}
