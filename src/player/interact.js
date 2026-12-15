// BEDROCK VAULT — interaction targeting + E key. OWNER: agent 1 (first-person gameplay).
//
//   ctx.interact.register({ id, position: Vector3, radius, prompt: () => string, onInteract: () => void,
//                           enabled?: () => bool, priority?: number }) → { unregister() }
//   ctx.interact.current()  → the interactable the player is aimed at / standing by (or null)
//   ctx.interact.trigger()  → run current().onInteract() (what E does). Returns true if something ran.
// Emits interact:focus { id } whenever the focused id changes (null = nothing) so stations can highlight.
//
// Selection: enabled, within `radius` (XZ distance from the player), inside a view cone that widens when you
// are close (big objects up close), with a clear line of sight on the XZ plane (no enabled collider between
// the player and the target, ignoring colliders that contain the target itself — e.g. a station's own body).
// The target is treated as a vertical post (position.y … +1.5 m) so looking at a tall station or down at a pad
// both count. Best = highest priority, then best aim; the current focus gets a small bonus (no flicker).

import * as THREE from 'three';
import { PLAYER } from '../core/data.js';

const POST_HEIGHT = 1.5;
const STICKY = 0.06;

export function create(ctx) {
  const items = [];
  let cur = null;
  let lastId = undefined;
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const to = new THREE.Vector3();

  function register(def) {
    const item = { priority: 0, radius: PLAYER.interactRange, enabled: () => true, ...def };
    // beta: a station that isn't built yet (Larry's Build Board) answers with "build me" instead of its own action
    const basePrompt = item.prompt, baseAct = item.onInteract;
    item.prompt = () => {
      const g = ctx.stations?.gate?.(item.id);
      if (g) return g.prompt;
      return typeof basePrompt === 'function' ? basePrompt() : basePrompt;
    };
    item.onInteract = () => {
      const g = ctx.stations?.gate?.(item.id);
      if (g) return g.act();
      return baseAct?.();
    };
    items.push(item);
    return {
      unregister() {
        const i = items.indexOf(item);
        if (i !== -1) items.splice(i, 1);
        if (cur === item) cur = null;
      },
      item,
    };
  }

  /** XZ segment (ax,az)→(bx,bz) blocked by an enabled collider that doesn't contain either endpoint? */
  function blocked(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    if (len2 < 1e-6) return false;
    for (let i = 0; i < ctx.colliders.length; i++) {
      const c = ctx.colliders[i];
      if (!c || c.enabled === false || !(c.r > 0)) continue;
      const r = c.r * 0.92; // a little forgiving at the silhouette edge
      const ex = bx - c.x, ez = bz - c.z;
      if (ex * ex + ez * ez <= (c.r + 0.35) ** 2) continue; // the target sits in/at this collider (its own body)
      const sx = ax - c.x, sz = az - c.z;
      if (sx * sx + sz * sz <= r * r) continue; // we're inside it (being shoved out) — don't let it hide everything
      let t = -(sx * dx + sz * dz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = sx + dx * t, pz = sz + dz * t;
      if (px * px + pz * pz < r * r) return true;
    }
    return false;
  }

  function pick() {
    const p = ctx.player;
    if (!p?.getEyePosition) return null;
    p.getEyePosition(eye);
    p.getLookDirection(look);
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if ((it.zone ?? 'mine') !== (ctx.zones?.current ?? 'mine')) continue;
      let ok = true;
      try { ok = it.enabled ? !!it.enabled() : true; } catch { ok = false; }
      if (!ok || !it.position) continue;
      const dx = it.position.x - eye.x, dz = it.position.z - eye.z;
      const dist = Math.hypot(dx, dz);
      if (dist > (it.radius ?? PLAYER.interactRange)) continue;
      // nearest point of the target's vertical post to the look ray's height at that distance
      const baseY = it.position.y ?? 0;
      const rayY = eye.y + (look.y / Math.max(0.05, Math.hypot(look.x, look.z))) * dist;
      const ty = Math.min(Math.max(rayY, baseY), baseY + POST_HEIGHT);
      to.set(dx, ty - eye.y, dz);
      const d3 = to.length();
      if (d3 < 1e-4) { best = it; bestScore = Infinity; break; }
      const dot = to.dot(look) / d3;
      // cone: ~34° far away, opening up to ~70° when the target is right next to us
      const cone = Math.min(1.22, 0.6 + 0.75 / Math.max(0.6, dist));
      if (dot < Math.cos(cone)) continue;
      if (blocked(eye.x, eye.z, it.position.x, it.position.z)) continue;
      const score = (it.priority || 0) * 10 + dot - dist * 0.04 + (it === cur ? STICKY : 0);
      if (score > bestScore) { bestScore = score; best = it; }
    }
    return best;
  }

  function update() {
    // only re-target while the player can act; keep the last focus while a panel is open
    if (ctx.ui.inputActive() || ctx.ui.debug?.forceInput) cur = pick();
    const id = cur ? cur.id ?? null : null;
    if (id !== lastId) {
      lastId = id;
      ctx.events.emit('interact:focus', { id });
    }
  }

  function trigger() {
    if (!cur) cur = pick();
    if (!cur) return false;
    let ok = true;
    try { ok = cur.enabled ? !!cur.enabled() : true; } catch { ok = false; }
    if (!ok) return false;
    try { cur.onInteract?.(); } catch (err) { console.error(`[interact] ${cur.id} onInteract threw`, err); }
    return true;
  }

  // the E press that closed a panel must not immediately re-open the station
  let lastClose = -1e9;
  ctx.events.on('ui:panelClose', () => { lastClose = performance.now(); });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat) return;
    if (!ctx.ui.inputActive() || performance.now() - lastClose < 120) return;
    trigger();
  });

  return { register, update, current: () => cur, trigger };
}
