// BEDROCK VAULT — first-person movement + mouse look. OWNER: agent 1 (first-person gameplay).
//
//   ctx.player.position           Vector3 (feet, y = 0 on the ground; > 0 while jumping)
//   ctx.player.getEyePosition(target?)   → Vector3 (stable eye: no bob / shake). Pass `target` to avoid allocating.
//   ctx.player.getLookDirection(target?) → unit Vector3 (stable aim: no bob / shake)
//   ctx.player.setPosition(x, z) / setLook(yaw, pitch)   (yaw 0 = looking toward -z)
//   ctx.player.getYaw() / getPitch()
//   ctx.player.sit({ x, z, yaw }) / stand() / seated()   sit down somewhere (a bench): the eye sinks, movement stops;
//                                          any move key stands you up again (emits player:sit { on })
//   ctx.player.shake(intensity, duration)  trauma-style camera shake. Stackable; intensity ≈ meters of jolt
//                                          (0.02 light tap · 0.08 heavy hit · 0.3 layer break). Rotational + positional.
//   ctx.player.kick(pitch, yaw, roll)      directional camera punch (radians) that springs back — used by the pickaxe.
//   ctx.player.punchFov(deg)               brief FOV punch (negative = zoom in) that springs back.
//   ctx.player.motion                      read-only feel state for the viewmodel/HUD: { speed, speed01, sprint01,
//                                          grounded, bobPhase, bobAmount, yawVel, pitchVel, land }
// Collides with enabled ctx.colliders (circles, radius may change at runtime) and LAYOUT.walkRadius.
// Sub-stepped so sprinting can never tunnel; colliders that grow around the player shove them out smoothly.
// Emits player:step { sprint } once per footfall (and { sprint:false, land:true } on landing a jump).

import * as THREE from 'three';
import { PLAYER, LAYOUT } from '../core/data.js';
import { noise1, damp, springStep, clamp } from './noise.js';

const LOOK_RAD_PER_PX = 0.0022;
const PITCH_LIMIT = 1.48;
const ACCEL = 13;          // ground acceleration rate (1/s, exponential)
const FRICTION = 11;       // ground braking rate
const AIR_CONTROL = 2.2;
const GRAVITY = 16;
const JUMP_VELOCITY = 4.3;
const SUBSTEP = 0.12;      // max meters moved per collision substep (< PLAYER.radius → no tunneling)
const MAX_SHOVE = 0.18;    // max push-out per substep pass (smooth when a collider grows around us)
const STEP_LEN_WALK = 1.95;
const STEP_LEN_SPRINT = 2.5;
const SPRINT_FOV = 5.5;
const SHAKE_SLOTS = 10;

export function create(ctx) {
  const { camera } = ctx;
  const position = new THREE.Vector3(LAYOUT.spawn.x, 0, LAYOUT.spawn.z);
  let yaw = LAYOUT.spawn.yaw, pitch = LAYOUT.spawn.pitch;
  const keys = new Set();
  const vel = { x: 0, z: 0, y: 0 };
  let grounded = true;
  let jumpQueued = 0;
  let time = 0;
  const baseFov = camera.fov;
  let fov = baseFov;

  // feel state (exposed read-only through `motion`)
  const motion = { speed: 0, speed01: 0, sprint01: 0, grounded: true, bobPhase: 0, bobAmount: 0, yawVel: 0, pitchVel: 0, land: 0, moving: false };
  let mouseDYaw = 0, mouseDPitch = 0;
  let roll = 0;
  const land = { x: 0, v: 0 };
  const kickP = { x: 0, v: 0 }, kickY = { x: 0, v: 0 }, kickR = { x: 0, v: 0 };
  const fovKick = { x: 0, v: 0 };
  let lastStep = 0;

  // stackable trauma shake: fixed pool, no allocation per call
  const shakes = Array.from({ length: SHAKE_SLOTS }, () => ({ amp: 0, dur: 1, t: 1 }));

  // ------------------------------------------------------------------ input
  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'Space' && ctx.ui.inputActive()) {
      e.preventDefault(); // no page scroll
      if (!e.repeat) jumpQueued = 0.15; // small buffer: a press just before landing still jumps
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('mousemove', (e) => {
    if (!ctx.ui.inputActive()) return;
    const mx = e.movementX || 0, my = e.movementY || 0;
    if (Math.abs(mx) > 600 || Math.abs(my) > 600) return; // Chrome pointer-lock spike on (re)lock
    const s = LOOK_RAD_PER_PX * (ctx.state.settings?.sensitivity || 1);
    const dy = -mx * s;
    const np = clamp(pitch - my * s, -PITCH_LIMIT, PITCH_LIMIT);
    mouseDYaw += dy;
    mouseDPitch += np - pitch;
    yaw += dy;
    pitch = np;
  });

  const down = (a, b) => keys.has(a) || keys.has(b);

  // ------------------------------------------------------------------ queries
  function getEyePosition(target) {
    return (target || new THREE.Vector3()).set(position.x, PLAYER.eyeHeight + position.y, position.z);
  }
  function getLookDirection(target) {
    const cp = Math.cos(pitch);
    return (target || new THREE.Vector3()).set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  }

  // ------------------------------------------------------------------ collision
  /** Oriented box collider { x, z, hw, hd, yaw } (buildings): push the player circle out of the rectangle and slide. */
  function boxPush(c, R) {
    const cs = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0);
    const wx = position.x - c.x, wz = position.z - c.z;
    // into box space (rotation.y = yaw maps local +X → (cos, -sin), local +Z → (sin, cos))
    const lx = wx * cs - wz * sn, lz = wx * sn + wz * cs;
    const qx = Math.max(-c.hw, Math.min(c.hw, lx)), qz = Math.max(-c.hd, Math.min(c.hd, lz));
    let ox = lx - qx, oz = lz - qz;
    let d = Math.hypot(ox, oz);
    if (d >= R) return;
    if (d < 1e-5) {
      // centre inside the box: leave through the nearest face
      const ex = c.hw - Math.abs(lx), ez = c.hd - Math.abs(lz);
      if (ex < ez) { ox = Math.sign(lx) || 1; oz = 0; d = -ex; } else { ox = 0; oz = Math.sign(lz) || 1; d = -ez; }
    } else { ox /= d; oz /= d; }
    const corr = Math.min(R - d, MAX_SHOVE);
    // back to world space
    const nx = ox * cs + oz * sn, nz = -ox * sn + oz * cs;
    position.x += nx * corr;
    position.z += nz * corr;
    const vn = vel.x * nx + vel.z * nz;
    if (vn < 0) { vel.x -= vn * nx; vel.z -= vn * nz; }
  }

  function resolve() {
    const R = PLAYER.radius;
    for (let pass = 0; pass < 2; pass++) {
      const zone = ctx.zones?.current ?? 'mine';
      for (let i = 0; i < ctx.colliders.length; i++) {
        const c = ctx.colliders[i];
        if (!c || c.enabled === false) continue;
        if ((c.zone ?? 'mine') !== zone) continue;
        if (c.hw > 0) { boxPush(c, R); continue; }
        if (!(c.r > 0)) continue;
        const dx = position.x - c.x, dz = position.z - c.z;
        const min = c.r + R;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2);
        let nx, nz;
        if (d < 1e-5) {
          // dead center: push toward the spawn side (always open floor)
          const sx = LAYOUT.spawn.x - c.x, sz = LAYOUT.spawn.z - c.z, sl = Math.hypot(sx, sz) || 1;
          nx = sx / sl; nz = sz / sl;
        } else { nx = dx / d; nz = dz / d; }
        const corr = Math.min(min - d, MAX_SHOVE);
        position.x += nx * corr;
        position.z += nz * corr;
        const vn = vel.x * nx + vel.z * nz; // slide: kill the velocity into the obstacle
        if (vn < 0) { vel.x -= vn * nx; vel.z -= vn * nz; }
      }
      if (ctx.zones?.clamp) { ctx.zones.clamp(position, vel); continue; }
      const W = LAYOUT.walkRadius;
      const r2 = position.x * position.x + position.z * position.z;
      if (r2 > W * W) {
        const r = Math.sqrt(r2), nx = position.x / r, nz = position.z / r;
        position.x = nx * W; position.z = nz * W;
        const vn = vel.x * nx + vel.z * nz;
        if (vn > 0) { vel.x -= vn * nx; vel.z -= vn * nz; }
      }
    }
  }

  // ------------------------------------------------------------------ shake
  function shake(intensity = 0.1, duration = 0.2) {
    if (!(intensity > 0) || !(duration > 0)) return;
    // reuse a finished slot, else the weakest remaining one
    let slot = null, weakest = Infinity;
    for (const s of shakes) {
      if (s.t >= s.dur) { slot = s; break; }
      const rem = s.amp * (1 - s.t / s.dur);
      if (rem < weakest) { weakest = rem; slot = s; }
    }
    slot.amp = Math.min(intensity, 1);
    slot.dur = duration;
    slot.t = 0;
  }
  function trauma(dt) {
    let sum = 0;
    for (const s of shakes) {
      if (s.t >= s.dur) continue;
      s.t += dt;
      const k = Math.max(0, 1 - s.t / s.dur);
      sum += s.amp * k * k;
    }
    // soft clamp: stacked shakes add up but never turn the view into a blender
    return 0.45 * (1 - Math.exp(-sum / 0.45));
  }

  function kick(p = 0, y = 0, r = 0) { kickP.v += p; kickY.v += y; kickR.v += r; }
  /** Brief FOV punch in degrees (negative = zoom in) that springs back — for heavy impacts. */
  function punchFov(deg = -1.5) { fovKick.v += deg * 14; }

  // ------------------------------------------------------------------ update
  function update(dt) {
    time += dt;
    const active = ctx.ui.inputActive();

    // ---- wish direction
    let f = 0, s = 0;
    if (active) {
      f = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0);
      s = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
    }
    // seated: stay put on the seat; a move key stands you up
    if (seat) {
      if (active && (f || s)) standUp();
      else { f = 0; s = 0; position.set(seat.x, 0, seat.z); vel.x = vel.z = 0; }
    }
    eyeOff += ((seat ? -0.58 : 0) - eyeOff) * damp(seat ? 3 : 6, dt);
    const sprinting = active && f > 0 && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); // forward
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);  // right
    let wx = 0, wz = 0;
    if (f || s) {
      const len = Math.hypot(f, s);
      let speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
      if (f < 0) speed *= 0.82; // backpedal a bit slower
      wx = ((fx * f + rx * s) / len) * speed;
      wz = ((fz * f + rz * s) / len) * speed;
    }
    const rate = grounded ? (f || s ? ACCEL : FRICTION) : AIR_CONTROL;
    const a = damp(rate, dt);
    vel.x += (wx - vel.x) * a;
    vel.z += (wz - vel.z) * a;
    if (!(f || s) && grounded && vel.x * vel.x + vel.z * vel.z < 1e-4) { vel.x = 0; vel.z = 0; }

    // ---- jump / gravity
    if (jumpQueued > 0) {
      jumpQueued -= dt;
      if (grounded && active) { vel.y = JUMP_VELOCITY; grounded = false; jumpQueued = 0; }
    }
    if (!grounded) {
      vel.y -= GRAVITY * dt;
      position.y += vel.y * dt;
      if (position.y <= 0 && vel.y < 0) {
        const impact = clamp(-vel.y / 7, 0, 1);
        position.y = 0; vel.y = 0; grounded = true;
        land.v -= 0.9 + impact * 1.6;
        kickP.v -= 0.25 * impact;
        ctx.events.emit('player:step', { sprint: false, land: true });
      }
    }

    // ---- integrate horizontal motion in substeps (no tunneling at sprint speed)
    const dist = Math.hypot(vel.x, vel.z) * dt;
    const n = Math.max(1, Math.ceil(dist / SUBSTEP));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      position.x += vel.x * h;
      position.z += vel.z * h;
      resolve();
    }

    // ---- feel: speed, sprint, bob, footsteps
    const speed = Math.hypot(vel.x, vel.z);
    motion.speed = speed;
    motion.speed01 = clamp(speed / PLAYER.walkSpeed, 0, 1.6);
    motion.sprint01 += ((sprinting && speed > PLAYER.walkSpeed * 0.8 ? 1 : 0) - motion.sprint01) * damp(6, dt);
    motion.grounded = grounded;
    motion.moving = speed > 0.3;
    const bobTarget = grounded ? clamp(speed / PLAYER.walkSpeed, 0, 1) : 0;
    motion.bobAmount += (bobTarget - motion.bobAmount) * damp(grounded ? 8 : 12, dt);
    if (grounded && speed > 0.05) {
      const stepLen = STEP_LEN_WALK + (STEP_LEN_SPRINT - STEP_LEN_WALK) * motion.sprint01;
      motion.bobPhase += (speed * dt * Math.PI) / stepLen;
      const stepIdx = Math.floor(motion.bobPhase / Math.PI);
      if (stepIdx !== lastStep) {
        lastStep = stepIdx;
        if (speed > 1.2) ctx.events.emit('player:step', { sprint: motion.sprint01 > 0.5 });
      }
    }

    // mouse-look velocity for viewmodel sway (only real mouse motion, never teleports/aimAt)
    const inv = dt > 0 ? 1 / dt : 0;
    motion.yawVel = mouseDYaw * inv;
    motion.pitchVel = mouseDPitch * inv;
    mouseDYaw = 0; mouseDPitch = 0;

    // strafe roll (lean into the strafe) + subtle look-turn roll
    const lateral = vel.x * rx + vel.z * rz;
    const rollTarget = -lateral / PLAYER.sprintSpeed * 0.032 - clamp(motion.yawVel, -6, 6) * 0.0022;
    roll += (rollTarget - roll) * damp(7, dt);

    // landing spring + kicks
    springStep(land, 0, 140, 15, dt);
    springStep(kickP, 0, 220, 22, dt);
    springStep(kickY, 0, 220, 22, dt);
    springStep(kickR, 0, 220, 22, dt);
    springStep(fovKick, 0, 160, 16, dt);
    motion.land = land.x;

    // sprint FOV
    const userFov = ctx.state?.settings?.fov;   // pause menu / title settings: field of view (vertical degrees)
    const fovTarget = (userFov > 40 && userFov < 110 ? userFov : baseFov) + SPRINT_FOV * motion.sprint01 * clamp(speed / PLAYER.sprintSpeed, 0, 1);
    fov += (fovTarget - fov) * damp(6, dt);
    const fovNow = fov + fovKick.x;
    if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); }

    // ---- compose camera: stable eye + bob + landing + shake
    const p = motion.bobPhase, b = motion.bobAmount;
    const ampV = 0.034 + 0.024 * motion.sprint01;
    const ampH = 0.022 + 0.012 * motion.sprint01;
    const bobY = -ampV * b * (0.5 + 0.5 * Math.cos(2 * p));
    const bobX = ampH * b * Math.sin(p);
    const bobRoll = 0.0045 * b * Math.sin(p);

    const T = trauma(dt);
    const tt = time * 21;
    const shP = T * 0.2 * noise1(tt, 1);
    const shY = T * 0.16 * noise1(tt, 2);
    const shR = T * 0.26 * noise1(tt * 0.8, 3);
    const shX = T * 0.18 * noise1(tt, 4);
    const shU = T * 0.18 * noise1(tt, 5);

    camera.position.set(
      position.x + rx * (bobX + shX),
      PLAYER.eyeHeight + eyeOff + position.y + bobY + land.x * 0.11 + shU,
      position.z + rz * (bobX + shX),
    );
    camera.rotation.set(
      clamp(pitch + kickP.x + shP + land.x * 0.05, -1.55, 1.55),
      yaw + kickY.x + shY,
      roll + bobRoll + kickR.x + shR,
      'YXZ',
    );
  }

  let seat = null, eyeOff = 0;
  const yaw0 = (y) => { yaw = y; };
  function standUp() { if (!seat) return; seat = null; ctx.events.emit('player:sit', { on: false }); }

  // place the camera immediately so the first rendered frame is correct
  camera.position.set(position.x, PLAYER.eyeHeight, position.z);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');

  return {
    position, motion, update,
    getEyePosition, getLookDirection,
    setPosition(x, z) { position.set(x, 0, z); vel.x = vel.z = vel.y = 0; grounded = true; },
    setLook(y, p) { yaw = y; pitch = clamp(p, -PITCH_LIMIT, PITCH_LIMIT); },
    getYaw: () => yaw,
    getPitch: () => pitch,
    getVelocity: () => vel,
    shake, kick, punchFov,
    sit({ x, z, yaw } = {}) { seat = { x, z }; if (yaw != null) yaw0(yaw); ctx.events.emit('player:sit', { on: true }); },
    stand: standUp,
    seated: () => !!seat,
  };
}
