// BEDROCK VAULT — zones: the mine + rooms reached through tunnels (The Deep, Polishing Works, Gem Market).
// OWNER: lead. Rooms are separate areas far from the mine (fog + camera far plane keep them apart visually).
//
//   ctx.zones.current                  'mine' | 'arena' | 'factory' | 'market'
//   ctx.zones.travel(to, { from })     fade → move the player to the room entry (or back to the mine tunnel mouth)
//   ctx.zones.clamp(position, vel)     keep the player inside the current zone's walkable area (controls.js)
//   ctx.zones.def(id)                  ZONES[id]
// Events: zone:leave { id, to }, zone:enter { id, from }.
// Colliders and interactables carry an optional `zone` (default 'mine'); only the current zone's are active.

import { ZONES, TUNNELS, LAYOUT, tunnelPos } from './data.js';

export function createZones(ctx) {
  let current = 'mine';
  let busy = false;

  // full-screen fade for the tunnel walk
  const fade = document.createElement('div');
  fade.style.cssText = 'position:fixed;inset:0;z-index:40;background:#050404;opacity:0;pointer-events:none;transition:opacity 0.35s ease;display:flex;align-items:center;justify-content:center;font:800 28px system-ui,sans-serif;letter-spacing:0.12em;color:#ffb347;text-transform:uppercase';
  document.body.appendChild(fade);

  function clamp(p, vel) {
    const Z = ZONES[current];
    if (!Z || Z.kind === 'mine') {
      const W = LAYOUT.walkRadius;
      const r2 = p.x * p.x + p.z * p.z;
      if (r2 > W * W) {
        const r = Math.sqrt(r2), nx = p.x / r, nz = p.z / r;
        p.x = nx * W; p.z = nz * W;
        if (vel) { const vn = vel.x * nx + vel.z * nz; if (vn > 0) { vel.x -= vn * nx; vel.z -= vn * nz; } }
      }
      return;
    }
    const m = 0.5;
    const x0 = Z.center.x - Z.hw + m, x1 = Z.center.x + Z.hw - m, z0 = Z.center.z - Z.hd + m, z1 = Z.center.z + Z.hd - m;
    if (p.x < x0) { p.x = x0; if (vel && vel.x < 0) vel.x = 0; }
    if (p.x > x1) { p.x = x1; if (vel && vel.x > 0) vel.x = 0; }
    if (p.z < z0) { p.z = z0; if (vel && vel.z < 0) vel.z = 0; }
    if (p.z > z1) { p.z = z1; if (vel && vel.z > 0) vel.z = 0; }
  }

  /** Where you appear when you come back to the mine from `from`: just inside that room's tunnel mouth. */
  function mineArrival(from) {
    const t = TUNNELS.find((x) => x.to === from);
    if (!t) return { x: LAYOUT.spawn.x, z: LAYOUT.spawn.z, yaw: LAYOUT.spawn.yaw };
    const p = tunnelPos(t);
    const r = Math.hypot(p.x, p.z) || 1;
    const k = (r - 2.2) / r; // step 2.2 m toward the cave center
    return { x: p.x * k, z: p.z * k, yaw: Math.atan2(p.x, p.z) }; // facing the center (yaw 0 looks toward -z)
  }

  function place(to, from) {
    if (to === 'mine') {
      const a = mineArrival(from);
      ctx.player?.setPosition?.(a.x, a.z);
      ctx.player?.setLook?.(a.yaw, -0.05);
    } else {
      const e = ZONES[to].entry;
      ctx.player?.setPosition?.(e.x, e.z);
      ctx.player?.setLook?.(e.yaw ?? 0, -0.05);
    }
  }

  /** Walk through a tunnel. Instant when { instant: true } (death respawn uses its own fade). */
  function travel(to, { instant = false, label } = {}) {
    if (!ZONES[to] || busy || to === current) return false;
    const from = current;
    const go = () => {
      ctx.events.emit('zone:leave', { id: from, to });
      current = to;
      place(to, from);
      ctx.events.emit('zone:enter', { id: to, from });
    };
    if (instant) { go(); return true; }
    busy = true;
    fade.textContent = label ?? ZONES[to].name;
    fade.style.opacity = '1';
    setTimeout(() => {
      go();
      setTimeout(() => { fade.style.opacity = '0'; busy = false; }, 250);
    }, 380);
    return true;
  }

  return {
    get current() { return current; },
    def: (id) => ZONES[id],
    is: (id) => current === id,
    travel, clamp, mineArrival,
    get busy() { return busy; },
  };
}
