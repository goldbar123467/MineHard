// BEDROCK VAULT — first-person movement + mouse look. OWNER: agent 1 (first-person gameplay).
//
//   ctx.player.position           Vector3 (feet, y = 0)
//   ctx.player.getEyePosition()   → Vector3
//   ctx.player.getLookDirection() → unit Vector3
//   ctx.player.setPosition(x, z) / setLook(yaw, pitch)   (yaw 0 = looking toward -z)
//   ctx.player.shake(intensity, duration)                 camera shake (used by fx/rock on big hits)
// Collides with ctx.colliders (circles) and LAYOUT.walkRadius.

import * as THREE from 'three';
import { PLAYER, LAYOUT } from '../core/data.js';

export function create(ctx) {
  const { camera } = ctx;
  const position = new THREE.Vector3(LAYOUT.spawn.x, 0, LAYOUT.spawn.z);
  let yaw = LAYOUT.spawn.yaw, pitch = LAYOUT.spawn.pitch;
  const keys = new Set();
  let shakeT = 0, shakeI = 0;

  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('mousemove', (e) => {
    if (!ctx.ui.inputActive()) return;
    const s = 0.0022 * (ctx.state.settings.sensitivity || 1);
    yaw -= e.movementX * s;
    pitch = THREE.MathUtils.clamp(pitch - e.movementY * s, -1.45, 1.45);
  });

  function getEyePosition() { return new THREE.Vector3(position.x, PLAYER.eyeHeight, position.z); }
  function getLookDirection() {
    return new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).normalize();
  }

  function collide() {
    for (const c of ctx.colliders) {
      if (!c.enabled) continue;
      const dx = position.x - c.x, dz = position.z - c.z;
      const d = Math.hypot(dx, dz), min = c.r + PLAYER.radius;
      if (d < min && d > 1e-6) { position.x = c.x + (dx / d) * min; position.z = c.z + (dz / d) * min; }
    }
    const r = Math.hypot(position.x, position.z);
    if (r > LAYOUT.walkRadius) { position.x *= LAYOUT.walkRadius / r; position.z *= LAYOUT.walkRadius / r; }
  }

  function update(dt) {
    if (ctx.ui.inputActive()) {
      const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
      const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      if (f || s) {
        const sp = keys.has('ShiftLeft') ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const len = Math.hypot(f, s);
        position.x += ((fx * f + -fz * s) / len) * sp * dt;
        position.z += ((fz * f + fx * s) / len) * sp * dt;
      }
    }
    collide();
    camera.position.set(position.x, PLAYER.eyeHeight, position.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    if (shakeT > 0) {
      shakeT -= dt;
      camera.position.x += (Math.random() - 0.5) * shakeI;
      camera.position.y += (Math.random() - 0.5) * shakeI;
    }
  }

  return {
    position, getEyePosition, getLookDirection, update,
    setPosition(x, z) { position.set(x, 0, z); },
    setLook(y, p) { yaw = y; pitch = p; },
    getYaw: () => yaw, getPitch: () => pitch,
    shake(intensity = 0.1, duration = 0.2) { shakeI = Math.max(shakeI * (shakeT > 0 ? 1 : 0), intensity); shakeT = Math.max(shakeT, duration); },
  };
}
