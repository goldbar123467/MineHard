// BEDROCK VAULT — The Deep: monster pool, AI steering and procedural animation. OWNER: arena agent.
//
//   const mon = createMonsters(ctx, models, overlays, { onStrike(m), onWhiff(m), onWindup(m) })
//   mon.spawn(type, holePos, round)          climb out of a spawn hole (pooled; never allocates after warm-up)
//   mon.update(dt, t, px, pz, playerAlive)   AI + animation + overlays for every active monster
//   mon.hitArc(ex, ez, lx, lz, range, halfArc, out) → number   alive monsters inside the swing arc (pushed into out)
//   mon.damage(m, amount, dirX, dirZ, knock) → true if it died
//   mon.alive() → count (not dying) · mon.active (array, includes dying) · mon.clear() · mon.setStatics(list)
// Monsters are solid for the player (one ctx collider each, zone 'arena', tagged monster:true).

import * as THREE from 'three';
import { MONSTERS, ARENA, ZONES, PLAYER } from '../core/data.js';
import { TUNING } from './tuning.js';
import { HEIGHTS } from './models.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (x) => 1 - (1 - x) * (1 - x) * (1 - x);
const easeIn = (x) => x * x * x;
const wrapAngle = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const TURN = { crawler: 11, brute: 4.5, wraith: 7 };
const STRIDE = { crawler: 0.42, brute: 1.15, wraith: 1 };
const FLASH = new THREE.Color('#ffffff'), TELE = new THREE.Color('#ff2a10');
const LEGS = ['leg_fl', 'leg_fr', 'leg_bl', 'leg_br'], LEG_SIDE = [1, -1, 1, -1], LEG_PHASE = [1, -1, -1, 1]; // diagonal gait

export function createMonsters(ctx, models, overlays, hooks) {
  const Z = ZONES.arena;
  const root = new THREE.Group();
  root.name = 'arena-monsters';
  ctx.scene.add(root);
  const pools = { crawler: [], brute: [], wraith: [] };
  const active = [];
  let statics = [];
  const tmpV = new THREE.Vector3();

  function make(type) {
    const def = MONSTERS[type];
    const m = {
      type, def, tune: TUNING[type], height: HEIGHTS[type],
      root: new THREE.Group(), lift: new THREE.Group(), inst: null, version: -1,
      x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, yaw: 0,
      hp: 1, maxHp: 1, damage: 1, speed: def.speed, radius: def.radius,
      state: 'idle', t: 0, life: 0, cd: 0, windup: 0, windupMax: 1, strikeT: 0, stagger: 0,
      flash: 0, tele: 0, pulse: 0, opacity: 1, walk: 0, phase: 0, seed: Math.random() * 100,
      lastDist: 0, progT: 0, prog: 0, biasT: 0, bias: 1, stepSign: 1, dustDone: false, dist: 99,
      collider: ctx.addCollider({ x: 0, z: 0, r: 0, zone: 'arena', enabled: false, monster: true }),
      applied: { f: -1, t: -1, o: -1, d: false },
    };
    m.root.add(m.lift);
    m.root.visible = false;
    root.add(m.root);
    return m;
  }

  function ensureModel(m) {
    const v = models.version(m.type);
    if (m.inst && m.version === v) return;
    if (m.inst) { m.lift.remove(m.inst.model); for (const r of m.inst.mats) r.m.dispose(); }
    m.inst = models.instantiate(m.type);
    m.version = v;
    m.lift.add(m.inst.model);
  }

  function resetPose(m) {
    const { parts, rest } = m.inst;
    for (const n in parts) {
      const p = parts[n], r = rest[n];
      if (!p) continue;
      p.position.set(r.px, r.py, r.pz);
      p.rotation.set(r.rx, r.ry, r.rz);
    }
    m.lift.position.set(0, 0, 0);
    m.lift.rotation.set(0, 0, 0);
    m.root.rotation.set(0, 0, 0);
    m.lift.scale.set(1, 1, 1);
    m.inst.model.scale.set(1, 1, 1);
  }

  function spawn(type, pos, round) {
    const m = pools[type].pop() || make(type);
    ensureModel(m);
    resetPose(m);
    const def = m.def;
    m.x = pos.x; m.z = pos.z;
    m.vx = m.vz = m.kx = m.kz = 0;
    m.hp = m.maxHp = def.hp * ARENA.hpScale(round);
    m.damage = def.damage * ARENA.damageScale(round);
    m.speed = def.speed * (0.92 + Math.random() * 0.16);
    m.state = 'emerge'; m.t = 0; m.life = 0;
    m.cd = 0.4 + Math.random() * 0.4; m.windup = 0; m.strikeT = 0; m.stagger = 0;
    m.flash = 0; m.tele = 0; m.opacity = 1; m.walk = 0; m.phase = Math.random() * TAU;
    m.biasT = 0; m.progT = 0; m.prog = 0; m.lastDist = 99; m.dustDone = false;
    m.applied.f = -1; // force a material refresh
    const p = ctx.player?.position;
    m.yaw = p ? Math.atan2(p.x - m.x, p.z - m.z) : 0;
    m.root.position.set(m.x, 0, m.z);
    m.root.rotation.y = m.yaw;
    m.root.visible = true;
    m.collider.x = m.x; m.collider.z = m.z; m.collider.r = m.radius * 0.8; m.collider.enabled = false;
    active.push(m);
    applyMaterials(m);
    // the ground bursts open
    tmpV.set(m.x, 0.1, m.z);
    ctx.fx?.burst?.({ position: tmpV, color: '#4a3a30', count: type === 'brute' ? 14 : 8, speed: 3.2, size: 0.09, life: 0.9 });
    ctx.fx?.burst?.({ position: tmpV, color: '#6a5a4c', count: 4, speed: 1, size: 0.7, life: 1.2, gravity: -0.2, kind: 'puff', spread: 1 });
    return m;
  }

  function release(i) {
    const m = active[i];
    m.root.visible = false;
    m.collider.enabled = false;
    m.state = 'idle';
    active[i] = active[active.length - 1];
    active.pop();
    pools[m.type].push(m);
  }

  function clear() {
    while (active.length) release(active.length - 1);
    overlays.clear();
  }

  function alive() {
    let n = 0;
    for (let i = 0; i < active.length; i++) if (active[i].state !== 'dying') n++;
    return n;
  }

  // ---------------------------------------------------------------------------------------- combat
  function hitArc(ex, ez, lx, lz, range, halfArc, out) {
    let n = 0;
    for (let i = 0; i < active.length; i++) {
      const m = active[i];
      if (m.state === 'dying' || (m.state === 'emerge' && m.t < 0.2)) continue;
      const dx = m.x - ex, dz = m.z - ez;
      const d = Math.sqrt(dx * dx + dz * dz) || 1e-4;
      if (d - m.radius > range) continue;
      const cos = (dx * lx + dz * lz) / d;
      const ang = Math.acos(cos < -1 ? -1 : cos > 1 ? 1 : cos);
      const allow = halfArc + Math.atan2(m.radius, d);
      if (ang <= allow || (d < m.radius + PLAYER.radius + 0.35 && ang <= allow + 0.6)) { out[n++] = m; }
    }
    return n;
  }

  /** Apply a hit. dir = unit XZ from the player to the monster. knock = extra m/s shove (void hammer). */
  function damage(m, amount, dirX, dirZ, knock = 0) {
    if (m.state === 'dying') return false;
    m.hp -= amount;
    m.flash = 1;
    const tu = m.tune;
    if (tu.stagger > 0) m.stagger = Math.max(m.stagger, tu.stagger);
    const shove = (TUNING.hitKnock + knock * 2.2) / tu.mass;
    m.kx += dirX * shove; m.kz += dirZ * shove;
    if (m.hp <= 0) { kill(m); return true; }
    return false;
  }

  function kill(m) {
    m.hp = 0;
    m.state = 'dying';
    m.t = 0;
    m.windup = 0; m.strikeT = 0; m.tele = 0;
    m.collider.enabled = false;
  }

  // ---------------------------------------------------------------------------------------- AI
  function think(m, dt, px, pz, playerAlive) {
    const def = m.def, tu = m.tune;
    let dx = px - m.x, dz = pz - m.z;
    const dist = Math.sqrt(dx * dx + dz * dz) || 1e-4;
    const ux = dx / dist, uz = dz / dist;
    m.dist = dist;
    m.cd -= dt;
    if (m.stagger > 0) m.stagger -= dt;
    if (m.biasT > 0) m.biasT -= dt;

    // ---- attack: wind-up telegraph → strike → cooldown
    if (m.strikeT > 0) m.strikeT -= dt;
    if (m.windup > 0) {
      if (m.stagger <= 0) m.windup -= dt;
      if (m.windup <= 0) {
        m.windup = 0;
        m.strikeT = tu.strike;
        m.cd = def.attackCooldown;
        if (playerAlive && dist <= def.attackRange + tu.hitReach) hooks.onStrike(m);
        else hooks.onWhiff?.(m);
      }
    } else if (playerAlive && m.strikeT <= 0 && m.cd <= 0 && m.stagger <= 0 && dist <= def.attackRange) {
      m.windup = m.windupMax = tu.windup;
      hooks.onWindup?.(m);
    }
    m.tele = m.windup > 0 ? 1 - m.windup / m.windupMax : 0;

    // ---- steering
    let wx = 0, wz = 0;
    const busy = m.windup > 0 || m.strikeT > 0 || m.stagger > 0;
    const stopAt = def.attackRange * 0.78;
    if (!playerAlive) {
      // the player fell: drift away a little, idle
      wx = -ux * m.speed * 0.15; wz = -uz * m.speed * 0.15;
    } else if (!busy && dist > stopAt) {
      wx = ux * m.speed; wz = uz * m.speed;
      if (m.type === 'wraith' && dist > 2.6) {
        const w = Math.sin(m.life * 2.3 + m.seed) * 0.6 * m.speed;
        wx += -uz * w; wz += ux * w;
      }
      if (m.biasT > 0) { wx += -uz * m.bias * m.speed * 0.9; wz += ux * m.bias * m.speed * 0.9; }
      // stuck check: not closing in for a while → slide sideways for a moment
      m.progT += dt;
      m.prog += m.lastDist - dist;
      if (m.progT > 1.4) {
        if (m.prog < 0.35 && dist > stopAt + 0.6) { m.biasT = 1.1; m.bias = Math.random() < 0.5 ? -1 : 1; }
        m.progT = 0; m.prog = 0;
      }
    } else {
      m.progT = 0; m.prog = 0;
    }
    m.lastDist = dist;
    // lunge on the strike
    if (m.strikeT > tu.strike * 0.5 && dist > m.radius + PLAYER.radius + 0.1) {
      const ls = tu.lunge / (tu.strike * 0.5);
      wx += ux * ls; wz += uz * ls;
    }
    // separation from other monsters
    for (let j = 0; j < active.length; j++) {
      const o = active[j];
      if (o === m || o.state === 'dying') continue;
      const ex = m.x - o.x, ez = m.z - o.z;
      const min = m.radius + o.radius + TUNING.separation;
      const d2 = ex * ex + ez * ez;
      if (d2 >= min * min || d2 < 1e-8) continue;
      const d = Math.sqrt(d2), k = (min - d) / min;
      wx += (ex / d) * k * 3.2; wz += (ez / d) * k * 3.2;
    }
    // walk around pillars / barricades
    const sp = Math.sqrt(wx * wx + wz * wz);
    if (sp > 0.05) {
      for (let j = 0; j < statics.length; j++) {
        const c = statics[j];
        if (c.enabled === false || (m.def.floats && c.low)) continue;
        const ex = m.x - c.x, ez = m.z - c.z;
        const d = Math.sqrt(ex * ex + ez * ez) || 1e-4;
        const clear = c.r + m.radius + 0.12;
        if (d > clear + TUNING.avoidLook) continue;
        if (ex * wx + ez * wz > 0) continue; // moving away from it
        const k = clamp01((clear + TUNING.avoidLook - d) / TUNING.avoidLook);
        let tx = -ez / d, tz = ex / d;
        if (tx * wx + tz * wz < 0) { tx = -tx; tz = -tz; }
        wx += tx * k * sp * 1.5 + (ex / d) * k * sp * 0.4;
        wz += tz * k * sp * 1.5 + (ez / d) * k * sp * 0.4;
      }
      const s2 = Math.sqrt(wx * wx + wz * wz), cap = Math.max(m.speed, sp);
      if (s2 > cap) { wx *= cap / s2; wz *= cap / s2; }
    }

    const a = Math.min(1, dt * TUNING.accel);
    m.vx += (wx - m.vx) * a; m.vz += (wz - m.vz) * a;
    const kd = Math.max(0, 1 - dt * TUNING.knockDecay);
    m.kx *= kd; m.kz *= kd;
    m.x += (m.vx + m.kx) * dt;
    m.z += (m.vz + m.kz) * dt;

    // ---- hard constraints: statics, player body, room walls
    for (let j = 0; j < statics.length; j++) {
      const c = statics[j];
      if (c.enabled === false || (m.def.floats && c.low)) continue;
      const ex = m.x - c.x, ez = m.z - c.z;
      const min = c.r + m.radius;
      const d2 = ex * ex + ez * ez;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1e-4;
      m.x = c.x + (ex / d) * min; m.z = c.z + (ez / d) * min;
    }
    {
      const ex = m.x - px, ez = m.z - pz;
      const min = m.radius + PLAYER.radius + 0.1;
      const d2 = ex * ex + ez * ez;
      if (d2 < min * min) { const d = Math.sqrt(d2) || 1e-4; m.x = px + (ex / d) * min; m.z = pz + (ez / d) * min; }
    }
    const mg = m.radius + TUNING.wallMargin;
    const x0 = Z.center.x - Z.hw + mg, x1 = Z.center.x + Z.hw - mg, z0 = Z.center.z - Z.hd + mg, z1 = Z.center.z + Z.hd - mg;
    if (m.x < x0) { m.x = x0; if (m.kx < 0) m.kx = 0; } else if (m.x > x1) { m.x = x1; if (m.kx > 0) m.kx = 0; }
    if (m.z < z0) { m.z = z0; if (m.kz < 0) m.kz = 0; } else if (m.z > z1) { m.z = z1; if (m.kz > 0) m.kz = 0; }

    // ---- facing: the player when close / attacking, else the way it walks
    const vs = Math.sqrt(m.vx * m.vx + m.vz * m.vz);
    const target = dist < 4 || m.windup > 0 || vs < 0.3 ? Math.atan2(ux, uz) : Math.atan2(m.vx, m.vz);
    const turn = (m.windup > 0 ? 1.6 : 1) * TURN[m.type];
    m.yaw += wrapAngle(target - m.yaw) * Math.min(1, dt * turn);
    m.walk += (clamp01(vs / def.speed) - m.walk) * Math.min(1, dt * 8);
    m.phase += (vs * dt * Math.PI) / STRIDE[m.type];

    // brute footfalls rumble when close
    if (m.type === 'brute') {
      const s = Math.sin(m.phase) >= 0 ? 1 : -1;
      if (s !== m.stepSign) { m.stepSign = s; if (m.walk > 0.4 && dist < 6) ctx.player?.shake?.(0.006 + 0.01 * (1 - dist / 6), 0.14); }
    }

    m.collider.x = m.x; m.collider.z = m.z;
  }

  // ---------------------------------------------------------------------------------------- animation
  function setRot(p, r, ax, ay, az) { p.rotation.set(r.rx + ax, r.ry + ay, r.rz + az); }

  function animate(m, dt) {
    const I = m.inst, P = I.parts, R = I.rest, t = m.life;
    const walk = m.walk, s = Math.sin(m.phase), c = Math.cos(m.phase);
    const tu = m.tune;
    const wk = m.windup > 0 ? easeOut(m.tele) : 0;                         // wind-up 0→1
    const sk = m.strikeT > 0 ? 1 - m.strikeT / tu.strike : 0;               // strike 0→1
    const st = m.stagger > 0 && tu.stagger > 0 ? m.stagger / tu.stagger : 0; // flinch 1→0
    let bodyBob = 0;
    if (m.type === 'crawler') {
      const A = 0.5 * walk, L = 0.42 * walk;
      for (let i = 0; i < 4; i++) {
        const n = LEGS[i], side = LEG_SIDE[i], ph = LEG_PHASE[i] * s;
        const p = P[n];
        if (!p) continue;
        const front = i < 2 ? 1 : 0;
        const lift = Math.max(0, ph) * L + front * wk * 0.9 + st * 0.2;
        setRot(p, R[n], -front * wk * 0.5, ph * A + Math.sin(t * 9 + i) * 0.04, side * lift);
      }
      bodyBob = Math.abs(s) * 0.03 * walk + wk * 0.05;
      if (P.body) {
        setRot(P.body, R.body, -0.38 * wk + 0.3 * Math.sin(sk * Math.PI) - 0.25 * st, Math.sin(t * 2.1 + m.seed) * 0.05, s * 0.07 * walk);
        P.body.position.y = R.body.py + bodyBob;
      }
      if (P.head) setRot(P.head, R.head, Math.sin(m.phase * 2) * 0.08 * walk + Math.sin(t * 3 + m.seed) * 0.05 - 0.5 * wk + 0.55 * Math.sin(sk * Math.PI), Math.sin(t * 1.7 + m.seed) * 0.12, 0);
    } else if (m.type === 'brute') {
      const A = 0.5 * walk;
      if (P.leg_l) setRot(P.leg_l, R.leg_l, s * A, 0, 0);
      if (P.leg_r) setRot(P.leg_r, R.leg_r, -s * A, 0, 0);
      bodyBob = Math.abs(c) * 0.06 * walk;
      // overhead slam: arms rise during the wind-up, smash down on the strike, recover
      let arm = 0;
      if (m.windup > 0) arm = -3.1 * wk;
      else if (m.strikeT > 0) arm = sk < 0.3 ? -3.1 + 2.0 * easeIn(sk / 0.3) * 1.0 : -1.1 * (1 - clamp01((sk - 0.55) / 0.45));
      const lean = m.windup > 0 ? -0.22 * wk : m.strikeT > 0 ? 0.32 * Math.sin(Math.min(1, sk / 0.5) * Math.PI * 0.5) * (1 - clamp01((sk - 0.6) / 0.4)) : 0;
      if (P.body) {
        setRot(P.body, R.body, 0.06 * walk + lean, s * 0.09 * walk, s * 0.05 * walk);
        P.body.position.y = R.body.py + bodyBob;
      }
      const swingA = arm === 0 ? 0.38 * walk : 0;
      if (P.arm_l) setRot(P.arm_l, R.arm_l, arm - s * swingA + Math.sin(t * 1.3) * 0.04, 0, 0.12 + 0.25 * wk);
      if (P.arm_r) setRot(P.arm_r, R.arm_r, arm + s * swingA + Math.sin(t * 1.3 + 1) * 0.04, 0, -0.12 - 0.25 * wk);
      if (P.head) setRot(P.head, R.head, Math.sin(t * 1.6 + m.seed) * 0.05 - 0.25 * wk, Math.sin(t * 0.9 + m.seed) * 0.15, 0);
    } else {
      // wraith: hover, lean into the chase, arms flow behind; wind-up spreads the arms, strike slashes them together
      bodyBob = 0;
      m.lift.position.y += 0.16 + Math.sin(t * 2.1 + m.seed) * 0.08 + 0.12 * wk;
      if (P.body) setRot(P.body, R.body, 0.24 * walk - 0.15 * wk + 0.3 * Math.sin(sk * Math.PI) - 0.2 * st, 0, Math.sin(t * 1.3 + m.seed) * 0.07);
      const flow = Math.sin(t * 3.1 + m.seed) * 0.14;
      let ax = 0.4 * walk + flow, az = 0.16;
      if (m.windup > 0) { ax = -1.9 * wk; az = 0.16 + 0.95 * wk; }
      else if (m.strikeT > 0) { ax = -1.9 + 0.5 * sk; az = 1.1 * (1 - clamp01(sk / 0.35)) + 0.05; }
      if (P.arm_l) setRot(P.arm_l, R.arm_l, ax, 0, az);
      if (P.arm_r) setRot(P.arm_r, R.arm_r, ax + (m.windup > 0 || m.strikeT > 0 ? 0 : flow * -0.8), 0, -az);
      if (P.head) setRot(P.head, R.head, -0.1 - 0.35 * wk, Math.sin(t * 0.8 + m.seed) * 0.2, Math.sin(t * 1.1 + m.seed) * 0.1);
    }
    // GLB parts that aren't children of the body still follow its bob
    if (bodyBob) for (let i = 0; i < I.follow.length; i++) { const n = I.follow[i]; P[n].position.y = R[n].py + bodyBob; }
    // hit squash
    const f = m.flash;
    if (f > 0) m.lift.scale.set(1 + f * 0.08, 1 - f * 0.07, 1 + f * 0.08);
    else if (m.lift.scale.x !== 1) m.lift.scale.set(1, 1, 1);
  }

  function animateDeath(m, dt) {
    m.t += dt;
    const t = m.t, I = m.inst, P = I.parts, R = I.rest;
    if (m.type === 'crawler') {
      // hop and flip onto its back (pivot about the body, not the floor), legs curl and twitch
      const k = clamp01(t / 0.38);
      const a = easeOut(k) * Math.PI * 0.92;
      m.lift.rotation.z = a;
      m.lift.position.y = 0.3 * (1 - Math.cos(a)) + Math.sin(k * Math.PI) * 0.3;
      m.lift.position.x = 0.3 * Math.sin(a);
      const tw = Math.sin(t * 34) * 0.25 * (1 - clamp01(t / 0.9));
      for (let i = 0; i < 4; i++) { const p = P[LEGS[i]]; if (p) setRot(p, R[LEGS[i]], 0, tw, LEG_SIDE[i] * (0.9 * k + tw)); }
    } else if (m.type === 'brute') {
      const k = clamp01(t / 0.6);
      m.lift.rotation.x = -1.42 * easeIn(k);
      m.lift.position.y = 0.42 * easeIn(k); // its back rests on the floor instead of sinking through it
      if (P.arm_l) setRot(P.arm_l, R.arm_l, -1.2 * k, 0, 0.9 * k);
      if (P.arm_r) setRot(P.arm_r, R.arm_r, -1.2 * k, 0, -0.9 * k);
      if (k >= 1 && !m.dustDone) {
        m.dustDone = true;
        // the head hits the ground behind it
        tmpV.set(m.x - Math.sin(m.yaw) * 1.8, 0.2, m.z - Math.cos(m.yaw) * 1.8);
        ctx.fx?.burst?.({ position: tmpV, color: '#6a5a4c', count: 6, speed: 1.4, size: 0.9, life: 1.3, gravity: -0.2, kind: 'puff', spread: 1 });
        ctx.fx?.burst?.({ position: tmpV, color: '#5a4c40', count: 12, speed: 3.5, size: 0.1, life: 0.9 });
        const p = ctx.player?.position;
        if (p) { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < 8) ctx.player.shake?.(0.05 * (1 - d / 8) + 0.01, 0.3); }
      }
    } else {
      m.lift.position.y = 0.16 + t * 0.9;
      m.inst.model.scale.set(1 + t * 0.4, Math.max(0.12, 1 - t * 0.85), 1 + t * 0.4);
      m.root.rotation.y += dt * 7;
      if (P.arm_l) setRot(P.arm_l, R.arm_l, -0.6, 0, 1.3);
      if (P.arm_r) setRot(P.arm_r, R.arm_r, -0.6, 0, -1.3);
    }
    if (t > 0.42 && !m.dustDone && m.type !== 'brute') {
      m.dustDone = true;
      tmpV.set(m.x, 0.3 + (m.type === 'wraith' ? 0.9 : 0), m.z);
      const col = m.type === 'wraith' ? '#9ff6ff' : '#6a4a5a';
      ctx.fx?.burst?.({ position: tmpV, color: col, count: 5, speed: 1.2, size: 0.6, life: 1.1, gravity: -0.3, kind: 'puff', spread: 1 });
      ctx.fx?.burst?.({ position: tmpV, color: m.type === 'wraith' ? '#c8fbff' : '#a6ff3c', count: 10, speed: 2.4, size: 0.12, life: 0.8, gravity: 1, kind: 'glint' });
    }
    m.opacity = 1 - clamp01((t - 0.55) / 0.55);
    return t >= 1.1;
  }

  function animateEmerge(m, dt) {
    m.t += dt;
    const k = clamp01(m.t / TUNING.emerge);
    const depth = m.height + 0.15;
    m.lift.position.y = -depth * (1 - easeOut(k));
    m.lift.rotation.z = Math.sin(m.t * 18) * 0.06 * (1 - k);
    if (k >= 1) {
      m.state = 'chase';
      m.lift.rotation.z = 0;
      m.collider.enabled = true;
    }
  }

  // ---------------------------------------------------------------------------------------- materials
  function applyMaterials(m) {
    const A = m.applied;
    const f = m.flash, op = m.opacity, dead = m.state === 'dying';
    // the wind-up glow pulses faster as the strike gets closer
    m.pulse = m.tele > 0 ? 0.5 + 0.5 * Math.sin(m.life * (14 + 22 * m.tele)) : 0;
    const te = m.tele > 0 ? Math.round(m.tele * 20) / 20 + m.pulse * 0.001 : 0;
    if (f === A.f && te === A.t && op === A.o && dead === A.d) return;
    A.f = f; A.t = te; A.o = op; A.d = dead;
    const mats = m.inst.mats;
    for (let i = 0; i < mats.length; i++) {
      const r = mats[i], mt = r.m;
      mt.opacity = op;
      if (r.glow) {
        // eyes: blaze during the wind-up, go dark the moment it dies
        const k = dead ? 0.08 : 1 + te * 0.5 + f * 0.35;
        if (mt.isMeshBasicMaterial) mt.color.copy(r.color).multiplyScalar(k);
        else if (r.emissive) { mt.emissive.copy(r.emissive); mt.emissiveIntensity = r.ei * k; if (dead) mt.color.copy(r.color).multiplyScalar(0.3); else mt.color.copy(r.color); }
      } else if (r.emissive) {
        mt.emissive.copy(r.emissive);
        if (te > 0) mt.emissive.lerp(TELE, te * (0.1 + 0.17 * m.pulse));
        if (f > 0) mt.emissive.lerp(FLASH, f * 0.6);
      }
    }
  }

  // ---------------------------------------------------------------------------------------- frame
  function update(dt, t, px, pz, playerAlive) {
    overlays.begin();
    for (let i = active.length - 1; i >= 0; i--) {
      const m = active[i];
      m.life += dt;
      if (m.flash > 0) m.flash = Math.max(0, m.flash - dt * 9);
      if (m.state === 'dying') {
        if (animateDeath(m, dt)) { release(i); continue; }
      } else {
        m.lift.position.y = 0;
        if (m.state === 'emerge') animateEmerge(m, dt);
        else think(m, dt, px, pz, playerAlive);
        animate(m, dt);
      }
      m.root.position.set(m.x, 0, m.z);
      if (m.state !== 'dying') m.root.rotation.y = m.yaw;
      applyMaterials(m);
      // overlays: blob shadow + HP bar
      const emerging = m.state === 'emerge' ? clamp01(m.t / TUNING.emerge) : 1;
      overlays.blob(m.x, m.z, m.radius * (m.def.floats ? 0.85 : 1), (m.def.floats ? 0.7 : 1) * m.opacity * emerging);
      if (m.state !== 'dying' && m.hp < m.maxHp) {
        const hover = m.def.floats ? m.lift.position.y : 0;
        overlays.bar(m.x, m.height + 0.28 + hover, m.z, m.hp / m.maxHp, m.type === 'brute' ? 1.05 : m.type === 'crawler' ? 0.6 : 0.8);
      }
    }
    overlays.end();
  }

  /** Make sure `n` pooled instances of each type exist (no allocation mid-fight). */
  function warm(counts) {
    for (const type of Object.keys(counts)) {
      const have = pools[type].length + active.filter((m) => m.type === type).length;
      for (let i = have; i < counts[type]; i++) { const m = make(type); ensureModel(m); pools[type].push(m); }
    }
  }

  /** Rebuild idle pooled instances after a template swap (GLB landed). */
  function refresh() {
    for (const type in pools) for (const m of pools[type]) ensureModel(m);
  }

  return {
    spawn, update, hitArc, damage, kill, alive, clear, warm, refresh, active,
    setStatics(list) { statics = list; },
    get root() { return root; },
  };
}
