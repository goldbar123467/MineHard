// BEDROCK VAULT — particles: rock chips, dust, sparks, shard pickups. OWNER: agent 5.
//   ctx.fx.burst({ position, normal, color, count, speed, size, gravity, life })
// Listens to rock:hit (chips in the layer's colors), rock:break (big burst), machine:strike, card:upgraded …

import * as THREE from 'three';
import { layerDef } from '../core/data.js';

export function create(ctx) {
  const parts = [];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  function burst({ position, normal = new THREE.Vector3(0, 1, 0), color = '#888', count = 8, speed = 3, size = 0.08, gravity = 9, life = 0.8 }) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color }));
      m.scale.setScalar(size * (0.5 + Math.random()));
      m.position.copy(position);
      const v = normal.clone().multiplyScalar(speed).add(new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed));
      ctx.scene.add(m);
      parts.push({ m, v, life, gravity });
    }
  }
  ctx.events.on('rock:hit', ({ point, normal, layerIndex, tier }) => {
    const L = layerDef(tier, layerIndex);
    burst({ position: point, normal, color: L.colors.rock, count: 6 });
  });
  function update(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      p.v.y -= p.gravity * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.life <= 0) { ctx.scene.remove(p.m); p.m.material.dispose(); parts.splice(i, 1); }
    }
  }
  return { burst, update };
}
