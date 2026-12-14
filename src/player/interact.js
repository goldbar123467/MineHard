// BEDROCK VAULT — interaction targeting + E key. OWNER: agent 1 (first-person gameplay).
//
//   ctx.interact.register({ id, position: Vector3, radius, prompt: () => string, onInteract: () => void,
//                           enabled?: () => bool, priority?: number }) → { unregister() }
//   ctx.interact.current()  → the interactable the player is aimed at / standing by (or null)
//   ctx.interact.trigger()  → run current().onInteract() (what E does)
// Selection: enabled, within `radius` (XZ distance from player), and within ~50° of the view direction;
// best = highest priority, then smallest view angle.

import * as THREE from 'three';

export function create(ctx) {
  const items = [];
  let cur = null;
  const tmp = new THREE.Vector3();

  function register(def) {
    const item = { priority: 0, enabled: () => true, ...def };
    items.push(item);
    return { unregister() { const i = items.indexOf(item); if (i !== -1) items.splice(i, 1); } };
  }

  function update() {
    cur = null;
    if (!ctx.player?.getEyePosition) return;
    const eye = ctx.player.getEyePosition();
    const look = ctx.player.getLookDirection();
    let best = null, bestScore = -Infinity;
    for (const it of items) {
      if (!it.enabled()) continue;
      const dx = it.position.x - eye.x, dz = it.position.z - eye.z;
      if (Math.hypot(dx, dz) > it.radius) continue;
      tmp.copy(it.position).sub(eye).normalize();
      const dot = tmp.dot(look);
      if (dot < Math.cos(THREE.MathUtils.degToRad(50))) continue;
      const score = it.priority * 10 + dot;
      if (score > bestScore) { bestScore = score; best = it; }
    }
    cur = best;
  }

  function trigger() {
    if (!cur) return false;
    cur.onInteract();
    return true;
  }

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat) return;
    if (!ctx.ui.inputActive()) return;
    trigger();
  });

  return { register, update, current: () => cur, trigger };
}
