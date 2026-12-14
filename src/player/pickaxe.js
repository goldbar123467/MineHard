// BEDROCK VAULT — pickaxe viewmodel + swing. OWNER: agent 1 (first-person gameplay).
//
//   ctx.pickaxe.swing()   start a swing if ready (click / hold calls this). Returns true if a swing started.
// Swing cadence = PLAYER.swingInterval / modifiers.swingSpeed. At PLAYER.impactDelay into the swing it
// calls ctx.combat.swingImpact(eye, lookDir) and reacts to the result (recoil on hit, whoosh on miss).
// Emits player:swing.

import * as THREE from 'three';
import { PLAYER } from '../core/data.js';

export function create(ctx) {
  const holder = new THREE.Group();
  holder.position.set(0.42, -0.42, -0.7);
  ctx.camera.add(holder);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.8, 8), new THREE.MeshStandardMaterial({ color: '#6b4a2a' }));
  handle.position.y = 0.2;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: '#8c939a', metalness: 0.7, roughness: 0.4 }));
  head.position.y = 0.58;
  holder.add(handle, head);
  holder.rotation.set(0.2, 0, 0.2);

  let holding = false;
  let cooldown = 0;
  let swingT = -1;
  let impactDone = false;
  let swingIndex = 0;

  window.addEventListener('mousedown', (e) => { if (e.button === 0 && ctx.ui.inputActive()) { holding = true; swing(); } });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) holding = false; });

  function interval() { return PLAYER.swingInterval / ctx.cards.getModifiers().swingSpeed; }

  function swing() {
    if (cooldown > 0) return false;
    cooldown = interval();
    swingT = 0;
    impactDone = false;
    ctx.events.emit('player:swing', { swingIndex: swingIndex++ });
    return true;
  }

  function update(dt) {
    cooldown -= dt;
    if (holding && ctx.ui.inputActive() && cooldown <= 0) swing();
    if (!ctx.ui.inputActive() && !ctx.ui.debug.forceInput) holding = false;
    if (swingT >= 0) {
      swingT += dt;
      const total = interval();
      const k = swingT / total;
      holder.rotation.x = 0.2 - Math.sin(Math.min(1, k) * Math.PI) * 1.3;
      if (!impactDone && swingT >= Math.min(PLAYER.impactDelay, total * 0.45)) {
        impactDone = true;
        const r = ctx.combat.swingImpact(ctx.player.getEyePosition(), ctx.player.getLookDirection());
        if (r.hit) ctx.player.shake(0.03, 0.08);
      }
      if (k >= 1) { swingT = -1; holder.rotation.x = 0.2; }
    }
  }

  return { swing, update, object3D: holder, isHolding: () => holding };
}
