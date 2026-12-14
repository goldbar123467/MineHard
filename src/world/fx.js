// BEDROCK VAULT — particles: rock chips, sparks, glints, dust, shard sparkles, shockwaves. OWNER: agent 5.
//
//   ctx.fx.burst({ position, normal, color, count, speed, size, gravity, life, kind?, spread? })
//        kind: 'chip' (default, lit instanced rock chunks) | 'spark' (additive streaks) | 'glint' (soft additive
//        points) | 'puff' (soft dust/steam, normal blending) | 'ember' (slow glowing points)
//   ctx.fx.sparks(position, { color, count, speed, dir })     convenience
//   ctx.fx.dust(position, { color, count, size })              convenience
//   ctx.fx.flashLight(position, color, intensity, duration)    pooled impact light (fixed light count)
//   ctx.fx.requestLight(position, color, intensity)            continuous light for this frame (same pool)
//   ctx.fx.shockwave(position, color, radius)                  expanding floor ring
// Every pool is fixed-size and GPU-friendly (one draw call per pool). Reacts to rock / machine / forge events.

import * as THREE from 'three';
import { layerDef, LAYOUT } from '../core/data.js';
import { softSprite } from './tex.js';

const POINT_VS = /* glsl */`
  attribute float size; attribute vec4 rgba;
  uniform float uScale;
  varying vec4 vC;
  void main() {
    vC = rgba;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uScale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const POINT_FS = /* glsl */`
  uniform sampler2D uMap;
  varying vec4 vC;
  void main() {
    vec4 t = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vC.rgb * t.a * vC.a, t.a * vC.a);
  }`;

export function create(ctx) {
  const { scene, camera } = ctx;
  const root = new THREE.Group(); root.name = 'fx';
  scene.add(root);
  const tmpV = new THREE.Vector3(), tmpC = new THREE.Color();
  const rnd = (a = -1, b = 1) => a + Math.random() * (b - a);
  // point sizes are in render-target pixels: use the composer's pixel ratio when post-processing is active
  const viewScale = () => (innerHeight * (ctx.world?.post?.pixelRatio ?? ctx.renderer.getPixelRatio())) * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));

  /** Random direction in a cone around `n` (spread 0..1, 1 = hemisphere). */
  function coneDir(n, spread, out) {
    out.set(rnd(), rnd(), rnd()).normalize().multiplyScalar(spread * 1.2).add(n).normalize();
    return out;
  }

  // ------------------------------------------------------------------------------------------ chips (instanced)
  const PQ = ctx.quality?.tier?.particles ?? 1;
  const CHIPS = Math.round(260 * PQ);
  const chipGeo = new THREE.IcosahedronGeometry(1, 0);
  { const p = chipGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rnd(0.7, 1.2), p.getY(i) * rnd(0.5, 0.9), p.getZ(i) * rnd(0.7, 1.2)); chipGeo.computeVertexNormals(); }
  const chipMat = new THREE.MeshStandardMaterial({ name: 'Chips', roughness: 0.75, metalness: 0.05, flatShading: true });
  const chipMesh = new THREE.InstancedMesh(chipGeo, chipMat, CHIPS);
  chipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chipMesh.setColorAt(0, new THREE.Color());
  chipMesh.frustumCulled = false;
  chipMesh.castShadow = false;
  root.add(chipMesh);
  const chips = Array.from({ length: CHIPS }, () => ({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: 0, life: 0, max: 1, g: 9 }));
  let chipCursor = 0, chipHigh = 0;
  const m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), qd = new THREE.Quaternion(), sv = new THREE.Vector3();
  for (let i = 0; i < CHIPS; i++) chipMesh.setMatrixAt(i, zero);

  function spawnChip(pos, vel, color, size, life, g = 9.8) {
    const i = chipCursor; chipCursor = (chipCursor + 1) % CHIPS;
    const c = chips[i];
    c.alive = true; c.p.copy(pos); c.v.copy(vel); c.s = size; c.life = 0; c.max = life; c.g = g;
    c.q.setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)));
    c.w.set(rnd(), rnd(), rnd()).multiplyScalar(14);
    chipMesh.setColorAt(i, tmpC.set(color).multiplyScalar(rnd(0.75, 1.15)));
    chipHigh = Math.max(chipHigh, i + 1);
    if (chipMesh.instanceColor) chipMesh.instanceColor.needsUpdate = true;
  }
  function updateChips(dt) {
    let any = false;
    for (let i = 0; i < chipHigh; i++) {
      const c = chips[i];
      if (!c.alive) continue;
      any = true;
      c.life += dt;
      if (c.life >= c.max) { c.alive = false; chipMesh.setMatrixAt(i, zero); continue; }
      c.v.y -= c.g * dt;
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < c.s * 0.5) {
        c.p.y = c.s * 0.5;
        if (c.v.y < 0) { c.v.y *= -0.32; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5); }
      }
      // keep chips out of the rock (pushed to its surface)
      const rr = ctx.rock?.getRadius?.();
      if (rr && ctx.state.rock?.phase === 'intact') { const d = Math.hypot(c.p.x, c.p.z); if (d < rr - 0.2 && c.p.y < 6) { const k = (rr - 0.2) / Math.max(0.01, d); c.p.x *= k; c.p.z *= k; } }
      qd.setFromAxisAngle(tmpV.copy(c.w).normalize(), c.w.length() * dt);
      c.q.multiply(qd);
      const fade = Math.min(1, (c.max - c.life) / 0.35);
      chipMesh.setMatrixAt(i, m4.compose(c.p, c.q, sv.setScalar(c.s * fade)));
    }
    if (any || chipHigh) chipMesh.instanceMatrix.needsUpdate = true;
    while (chipHigh > 0 && !chips[chipHigh - 1].alive) chipHigh--;
  }

  // ------------------------------------------------------------------------------------------ sparks (line streaks)
  const SPARKS = Math.round(500 * PQ);
  const sparkPos = new Float32Array(SPARKS * 6), sparkCol = new Float32Array(SPARKS * 6);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3).setUsage(THREE.DynamicDrawUsage));
  const sparkMesh = new THREE.LineSegments(sparkGeo, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  sparkMesh.frustumCulled = false; sparkMesh.renderOrder = 9;
  root.add(sparkMesh);
  const sparks = Array.from({ length: SPARKS }, () => ({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), life: 0, max: 1, g: 9, drag: 1 }));
  let sparkCursor = 0;
  function spawnSpark(pos, vel, color, life, g = 9.8, bright = 3) {
    const s = sparks[sparkCursor]; sparkCursor = (sparkCursor + 1) % SPARKS;
    s.alive = true; s.p.copy(pos); s.v.copy(vel); s.c.set(color).multiplyScalar(bright); s.life = 0; s.max = life; s.g = g;
  }
  function updateSparks(dt) {
    for (let i = 0; i < SPARKS; i++) {
      const s = sparks[i];
      const o = i * 6;
      if (!s.alive) { if (sparkCol[o] !== 0 || sparkCol[o + 1] !== 0) sparkCol.fill(0, o, o + 6); continue; }
      s.life += dt;
      if (s.life >= s.max) { s.alive = false; sparkCol.fill(0, o, o + 6); continue; }
      s.v.y -= s.g * dt; s.v.multiplyScalar(1 - dt * 1.2);
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.02 && s.v.y < 0) { s.p.y = 0.02; s.v.y *= -0.4; s.v.x *= 0.7; s.v.z *= 0.7; }
      const k = 1 - s.life / s.max;
      const len = 0.022;
      sparkPos[o] = s.p.x; sparkPos[o + 1] = s.p.y; sparkPos[o + 2] = s.p.z;
      sparkPos[o + 3] = s.p.x - s.v.x * len; sparkPos[o + 4] = s.p.y - s.v.y * len; sparkPos[o + 5] = s.p.z - s.v.z * len;
      const b = k * k;
      sparkCol[o] = s.c.r * b; sparkCol[o + 1] = s.c.g * b; sparkCol[o + 2] = s.c.b * b;
      sparkCol[o + 3] = s.c.r * b * 0.25; sparkCol[o + 4] = s.c.g * b * 0.2; sparkCol[o + 5] = s.c.b * b * 0.15;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;
  }

  // ------------------------------------------------------------------------------------------ point pools (glints / puffs)
  function pointPool(n, { additive, map }) {
    const pos = new Float32Array(n * 3), size = new Float32Array(n), rgba = new Float32Array(n * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('rgba', new THREE.BufferAttribute(rgba, 4).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      vertexShader: POINT_VS, fragmentShader: POINT_FS,
      uniforms: { uMap: { value: map }, uScale: { value: 600 } },
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    // shader outputs premultiplied colour: additive = One/One, puffs = One/OneMinusSrcAlpha
    mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    const items = Array.from({ length: n }, () => ({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), a: 1, s0: 0.1, s1: 0.1, life: 0, max: 1, g: 0, drag: 0, home: false, tw: 0 }));
    let cursor = 0;
    return {
      pts, mat,
      spawn(o) {
        const it = items[cursor]; cursor = (cursor + 1) % n;
        it.alive = true; it.p.copy(o.p); it.v.copy(o.v); it.c.set(o.color).multiplyScalar(o.bright ?? 1); it.a = o.alpha ?? 1;
        it.s0 = o.size; it.s1 = o.size1 ?? o.size; it.life = 0; it.max = o.life; it.g = o.g ?? 0; it.drag = o.drag ?? 0; it.home = !!o.home; it.tw = Math.random() * 10;
        return it;
      },
      update(dt, homeTarget) {
        for (let i = 0; i < n; i++) {
          const it = items[i];
          if (!it.alive) { if (rgba[i * 4 + 3] !== 0) rgba[i * 4 + 3] = 0; continue; }
          it.life += dt;
          if (it.life >= it.max) { it.alive = false; rgba[i * 4 + 3] = 0; continue; }
          const k = it.life / it.max;
          if (it.home && homeTarget) {
            // accelerate toward the HUD anchor in front of the camera
            tmpV.copy(homeTarget).sub(it.p);
            const d = tmpV.length();
            if (d < 0.25) { it.alive = false; rgba[i * 4 + 3] = 0; continue; }
            it.v.multiplyScalar(1 - Math.min(1, dt * 3)).addScaledVector(tmpV.normalize(), dt * (8 + k * 40));
          } else {
            it.v.y -= it.g * dt;
          }
          if (it.drag) it.v.multiplyScalar(1 - Math.min(1, it.drag * dt));
          it.p.addScaledVector(it.v, dt);
          pos[i * 3] = it.p.x; pos[i * 3 + 1] = it.p.y; pos[i * 3 + 2] = it.p.z;
          size[i] = THREE.MathUtils.lerp(it.s0, it.s1, k);
          const fade = it.home ? Math.min(1, k * 6) : (1 - k) * Math.min(1, k * 12);
          const tw = it.home ? 0.75 + 0.25 * Math.sin(it.tw + it.life * 30) : 1;
          rgba[i * 4] = it.c.r; rgba[i * 4 + 1] = it.c.g; rgba[i * 4 + 2] = it.c.b; rgba[i * 4 + 3] = it.a * fade * tw;
        }
        g.attributes.position.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.rgba.needsUpdate = true;
      },
    };
  }
  const glints = pointPool(Math.round(900 * PQ), { additive: true, map: softSprite('glow') });
  const puffs = pointPool(Math.round(240 * PQ), { additive: false, map: softSprite('puff') });
  glints.pts.renderOrder = 10; puffs.pts.renderOrder = 8;
  root.add(puffs.pts, glints.pts);

  // ------------------------------------------------------------------------------------------ lights + rings
  // One shared pool of 3 dynamic lights for the whole game (count fixed → no shader recompiles):
  // transient flashes + per-frame requests (machines: drill heat, laser impact) compete by intensity.
  const flashLights = Array.from({ length: ctx.quality?.tier?.dynLights ?? 3 }, () => new THREE.PointLight('#ffffff', 0, 10, 2));
  for (const l of flashLights) { l.position.set(0, -50, 0); root.add(l); }
  const flashes = []; // { p, color, i, t, dur }
  let requests = [];
  function flashLight(position, color = '#ffffff', intensity = 20, duration = 0.2) {
    if (flashes.length > 12) flashes.shift();
    flashes.push({ p: position.clone(), color, i: intensity, t: 0, dur: duration });
  }
  /** Ask for a light this frame (continuous effects). Resolved in update(); strongest requests win. */
  function requestLight(position, color, intensity) { if (intensity > 0.05) requests.push({ p: position, color, i: intensity }); }
  const ringGeo = new THREE.RingGeometry(0.85, 1, 64); ringGeo.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: 3 }, () => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.visible = false; m.renderOrder = 6; root.add(m);
    return { m, t: 1, dur: 1, r: 1 };
  });
  let ringIdx = 0;
  function shockwave(position, color = '#ffd9a0', radius = 8, dur = 0.9) {
    const r = rings[ringIdx]; ringIdx = (ringIdx + 1) % rings.length;
    r.m.position.set(position.x, 0.05, position.z); r.m.material.color.set(color).multiplyScalar(2); r.t = 0; r.dur = dur; r.r = radius; r.m.visible = true;
  }

  // ------------------------------------------------------------------------------------------ public API
  function burst({ position, normal, color = '#888888', count = 8, speed = 3, size = 0.08, gravity = 9.8, life = 0.8, kind = 'chip', spread = 0.8 } = {}) {
    if (!position) return;
    const n = normal && normal.isVector3 ? normal : new THREE.Vector3(0, 1, 0);
    count = Math.min(200, Math.max(0, count | 0));
    for (let i = 0; i < count; i++) {
      const d = coneDir(n, spread, new THREE.Vector3());
      const sp = speed * rnd(0.45, 1.15);
      if (kind === 'spark') spawnSpark(position, d.multiplyScalar(sp * 1.6), color, life * rnd(0.6, 1.2), gravity, 3);
      else if (kind === 'glint') glints.spawn({ p: position, v: d.multiplyScalar(sp), color, bright: 2.2, size: size * rnd(0.8, 1.4), size1: size * 0.3, life: life * rnd(0.7, 1.2), g: gravity * 0.3, drag: 1.5 });
      else if (kind === 'ember') glints.spawn({ p: position, v: d.multiplyScalar(sp * 0.5), color, bright: 3, size: size, size1: size * 0.4, life: life * rnd(0.8, 1.4), g: -0.6, drag: 1 });
      else if (kind === 'puff') puffs.spawn({ p: tmpV.copy(position).addScaledVector(d, 0.05), v: d.multiplyScalar(sp * 0.6), color, alpha: 0.42, size: size, size1: size * 2.6, life: life * rnd(0.8, 1.3), g: gravity, drag: 2.2 });
      else spawnChip(position, d.multiplyScalar(sp), color, size * rnd(0.5, 1.3), life * rnd(0.8, 1.6), gravity);
    }
  }
  const sparksFn = (position, { color = '#ffb35a', count = 12, speed = 5, dir = new THREE.Vector3(0, 1, 0), life = 0.6 } = {}) => burst({ position, normal: dir, color, count, speed, life, kind: 'spark' });
  const dustFn = (position, { color = '#8a7a6a', count = 6, size = 0.5, speed = 1.2, dir = new THREE.Vector3(0, 1, 0) } = {}) => burst({ position, normal: dir, color, count, speed, size, life: 1.6, gravity: -0.15, kind: 'puff', spread: 1 });

  // ------------------------------------------------------------------------------------------ events
  const lastHit = { point: new THREE.Vector3(0, 2.4, 5), normal: new THREE.Vector3(0, 0, 1) };
  function colorsFor(tier, layerIndex) { try { return layerDef(tier ?? ctx.state.rock.tier, layerIndex ?? ctx.state.rock.layer).colors; } catch { return { rock: '#6b6660', rockDark: '#3a3632', vein: '#d9822b', glow: '#ff9a3c' }; } }
  const homeTarget = new THREE.Vector3();

  ctx.events.on('rock:hit', (e) => {
    if (!e?.point) return;
    const C = colorsFor(e.tier, e.layerIndex);
    const n = e.normal?.isVector3 ? e.normal : new THREE.Vector3(0, 0, 1);
    const p = tmpV.copy(e.point).addScaledVector(n, 0.05).clone();
    lastHit.point.copy(p); lastHit.normal.copy(n);
    const heavy = 1 - (e.hpFrac ?? 1);
    const big = THREE.MathUtils.clamp(Math.log10((e.amount || 1) + 1) / 2.4, 0.2, 1);
    if (e.source === 'machine') {
      const type = e.machine?.type;
      if (type === 'drill' && Math.random() > 0.5) return;
      if (type === 'laser' && Math.random() > 0.15) return;
      if (type === 'piston') {
        burst({ position: p, normal: n, color: C.rock, count: 7, speed: 3.2, size: 0.07, life: 1.2 });
        burst({ position: p, normal: n, color: C.rockDark, count: 3, speed: 3.5, size: 0.05, life: 1 });
        dustFn(p, { color: '#7a6e64', count: 4, size: 0.5, dir: n });
        burst({ position: p, normal: n, color: C.glow, count: 6, speed: 3, size: 0.06, life: 0.5, kind: 'glint' });
        flashLight(p.clone().addScaledVector(n, 0.4), '#ffd2a0', 10, 0.14);
      } else {
        burst({ position: p, normal: n, color: C.rock, count: 1, speed: 2.5, size: 0.045, life: 0.9 });
        if (Math.random() < 0.3) dustFn(p, { color: '#7a6e64', count: 1, size: 0.3, dir: n });
      }
      return;
    }
    if (e.source === 'vein' || e.veinShatter) {
      veinBurst(p, n, C, 1.2);
      return;
    }
    const echo = e.source === 'echo';
    const chipsN = Math.round((5 + 12 * big) * (echo ? 0.5 : 1) * (1 + heavy * 0.6));
    burst({ position: p, normal: n, color: C.rock, count: chipsN, speed: 3.6 + big * 2.5, size: 0.055 + big * 0.05, life: 1.4, spread: 0.85 });
    burst({ position: p, normal: n, color: C.rockDark, count: Math.ceil(chipsN * 0.4), speed: 3, size: 0.04 + big * 0.03, life: 1.2 });
    burst({ position: p, normal: n, color: C.vein, count: 2 + Math.round(big * 4), speed: 4, size: 0.05, life: 1.2 });
    burst({ position: p, normal: n, color: '#ffd9a0', count: 6 + Math.round(big * 10), speed: 5.5, life: 0.4, kind: 'spark', spread: 0.9 });
    burst({ position: p, normal: n, color: C.glow, count: 5 + Math.round(big * 8), speed: 2.5, size: 0.07, life: 0.6, kind: 'glint' });
    dustFn(p, { color: '#857565', count: 2 + Math.round(heavy * 3), size: 0.45 + big * 0.3, dir: n });
    if (echo) {
      burst({ position: p, normal: n, color: '#8fd8ff', count: 14, speed: 2.2, size: 0.1, life: 0.6, kind: 'glint', spread: 1 });
      shockwaveAt(p, '#6fc8ff');
    }
    if (e.weak) {
      burst({ position: p, normal: n, color: '#ffe26b', count: 22, speed: 3.2, size: 0.11, life: 0.9, kind: 'glint', spread: 1 });
      burst({ position: p, normal: n, color: '#ffe9a0', count: 16, speed: 7, life: 0.5, kind: 'spark' });
      flashLight(p.clone().addScaledVector(n, 0.6), '#ffd84a', 22, 0.25);
    }
    if (e.crit) {
      burst({ position: p, normal: n, color: '#ffffff', count: 26, speed: 8, life: 0.45, kind: 'spark', spread: 1 });
      burst({ position: p, normal: n, color: '#ff8a4a', count: 14, speed: 3, size: 0.14, life: 0.35, kind: 'glint' });
      flashLight(p.clone().addScaledVector(n, 0.6), '#fff0d8', 34, 0.18);
      ctx.world?.flash?.('#ffd9b0', 0.12);
      try { ctx.player?.shake?.(0.05, 0.12); } catch { /* optional */ }
    } else if (!e.weak) {
      flashLight(p.clone().addScaledVector(n, 0.5), '#ffd2a0', 5 + big * 8, 0.1);
    }
    // ore-shard sparkles fly toward the player (HUD shard counter)
    if (!echo) {
      const k = 2 + Math.round(big * 4);
      for (let i = 0; i < k; i++) {
        const d = coneDir(n, 1, new THREE.Vector3()).multiplyScalar(rnd(1.5, 3));
        d.y += 1.5;
        glints.spawn({ p, v: d, color: '#7fd4ff', bright: 2.4, size: 0.085, size1: 0.05, life: 1.6, home: true });
      }
    }
  });
  function shockwaveAt(p, color) { shockwave(new THREE.Vector3(p.x, 0, p.z), color, 2.5, 0.5); }

  function veinBurst(p, n, C, scale = 1) {
    burst({ position: p, normal: n, color: C.vein, count: Math.round(22 * scale), speed: 5, size: 0.08, life: 1.6, spread: 1 });
    burst({ position: p, normal: n, color: C.rock, count: Math.round(14 * scale), speed: 4, size: 0.1, life: 1.6, spread: 1 });
    burst({ position: p, normal: n, color: C.glow, count: Math.round(40 * scale), speed: 4.5, size: 0.13, life: 1.1, kind: 'glint', spread: 1 });
    burst({ position: p, normal: n, color: C.glow, count: Math.round(30 * scale), speed: 9, life: 0.7, kind: 'spark', spread: 1 });
    dustFn(p, { color: '#8a7a6a', count: 6, size: 0.8, dir: n, speed: 2 });
    flashLight(p.clone().addScaledVector(n, 1.0), C.glow, 45, 0.45);
    ctx.world?.flash?.(C.glow, 0.18);
    try { ctx.player?.shake?.(0.09, 0.3); } catch { /* optional */ }
  }
  ctx.events.on('rock:vein', ({ layerIndex } = {}) => {
    const C = colorsFor(undefined, layerIndex);
    veinBurst(lastHit.point.clone(), lastHit.normal.clone(), C, 0.8);
  });

  ctx.events.on('rock:break', ({ layerIndex, tier } = {}) => {
    const C = colorsFor(tier, layerIndex);
    const L = (() => { try { return layerDef(tier ?? ctx.state.rock.tier, layerIndex ?? ctx.state.rock.layer); } catch { return { radius: 5, height: 7 }; } })();
    const R = L.radius || 5, H = L.height || 7;
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * Math.PI * 2, y = Math.random() * H * 0.9;
      const rr = R * Math.sqrt(Math.max(0, 1 - Math.pow((y - H * 0.45) / (H * 0.55), 2))) * rnd(0.5, 1);
      const p = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
      const v = new THREE.Vector3(Math.cos(a), rnd(0.2, 1.2), Math.sin(a)).multiplyScalar(rnd(3, 9));
      const col = i % 5 === 0 ? C.vein : i % 3 === 0 ? C.rockDark : C.rock;
      spawnChip(p, v, col, rnd(0.05, 0.18) * (Math.random() < 0.15 ? 1.6 : 1), rnd(1.6, 3.2));
    }
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * R * rnd(0.6, 1.1), rnd(0.2, 2.5), Math.sin(a) * R * rnd(0.6, 1.1));
      puffs.spawn({ p, v: new THREE.Vector3(Math.cos(a), rnd(0.1, 0.6), Math.sin(a)).multiplyScalar(rnd(1, 3.5)), color: '#7d7064', alpha: 0.5, size: rnd(1, 2), size1: rnd(3, 5), life: rnd(2, 3.5), g: -0.1, drag: 1.2 });
    }
    const c = new THREE.Vector3(0, H * 0.45, 0);
    for (let i = 0; i < 120; i++) glints.spawn({ p: c.clone().add(new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(R * 0.6)), v: new THREE.Vector3(rnd(), rnd(0, 1.5), rnd()).normalize().multiplyScalar(rnd(3, 9)), color: i % 2 ? C.glow : '#ffe6b0', bright: 2.5, size: rnd(0.1, 0.22), size1: 0.04, life: rnd(1, 2), g: 2, drag: 1 });
    for (let i = 0; i < 80; i++) spawnSpark(c.clone().add(new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(R * 0.5)), new THREE.Vector3(rnd(), rnd(0.2, 1.4), rnd()).normalize().multiplyScalar(rnd(6, 14)), C.glow, rnd(0.6, 1.2), 9.8, 3.5);
    flashLight(new THREE.Vector3(0, H * 0.5, R + 1.5), C.glow, 120, 0.9);
    shockwave(new THREE.Vector3(0, 0, 0), C.glow, R * 3.2, 1.2);
    ctx.world?.flash?.(C.glow, 0.35);
    try { ctx.player?.shake?.(0.22, 0.7); } catch { /* optional */ }
  });

  ctx.events.on('rock:layerStart', ({ fromLoad, layerIndex, tier } = {}) => {
    if (fromLoad) return;
    let R = 5; try { R = layerDef(tier, layerIndex).radius; } catch { /* default */ }
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      puffs.spawn({ p: new THREE.Vector3(Math.cos(a) * R, 0.2, Math.sin(a) * R), v: new THREE.Vector3(Math.cos(a), 0.3, Math.sin(a)).multiplyScalar(rnd(1, 2.5)), color: '#6e6258', alpha: 0.5, size: 1.2, size1: 3.2, life: 2.2, g: -0.1, drag: 1.4 });
    }
    for (let i = 0; i < 20; i++) { const a = Math.random() * 6.28; spawnChip(new THREE.Vector3(Math.cos(a) * R, 0.3, Math.sin(a) * R), new THREE.Vector3(Math.cos(a), 1.2, Math.sin(a)).multiplyScalar(rnd(1, 3)), '#5a5048', rnd(0.05, 0.15), 1.5); }
  });

  ctx.events.on('machine:strike', ({ machine, point, normal } = {}) => {
    if (!point) return;
    if (machine?.type === 'laser') {
      const n = normal?.isVector3 ? normal : new THREE.Vector3(0, 1, 0);
      if (Math.random() < 0.35) glints.spawn({ p: point.clone().addScaledVector(n, 0.05), v: n.clone().multiplyScalar(0.4).add(new THREE.Vector3(0, -0.6, 0)), color: '#ff8a3a', bright: 2.5, size: 0.07, size1: 0.02, life: 0.9, g: 6 });
    }
  });

  ctx.events.on('card:upgraded', () => {
    const a = ctx.world?.anchors?.anvil || new THREE.Vector3(LAYOUT.forge.x, 0.9, LAYOUT.forge.z);
    burst({ position: a, normal: new THREE.Vector3(0, 1, 0), color: '#ffc070', count: 70, speed: 6, life: 0.9, kind: 'spark', spread: 0.9 });
    burst({ position: a, normal: new THREE.Vector3(0, 1, 0), color: '#ffd27a', count: 30, speed: 2.5, size: 0.1, life: 1.2, kind: 'glint', spread: 1 });
    flashLight(a.clone().add(new THREE.Vector3(0, 0.6, 0)), '#ffae5a', 40, 0.6);
  });
  let lastCoin = 0;
  function coins() {
    const now = performance.now(); if (now - lastCoin < 150) return; lastCoin = now;
    const a = ctx.world?.anchors?.counterCoins; if (!a) return;
    const eye = ctx.player?.getEyePosition?.();
    if (eye && eye.distanceTo(a) > 7) return;
    burst({ position: a, normal: new THREE.Vector3(0, 1, 0), color: '#ffd25e', count: 18, speed: 2.2, size: 0.07, life: 0.9, kind: 'glint', spread: 0.8 });
  }
  ctx.events.on('card:sold', coins);
  ctx.events.on('chest:open', () => {
    const p = new THREE.Vector3(LAYOUT.chestPos.x, 0.9, LAYOUT.chestPos.z);
    burst({ position: p, normal: new THREE.Vector3(0, 1, 0), color: '#ffd25e', count: 50, speed: 3.5, size: 0.12, life: 1.6, kind: 'glint', spread: 0.7 });
    burst({ position: p, normal: new THREE.Vector3(0, 1, 0), color: '#fff0c0', count: 30, speed: 6, life: 0.8, kind: 'spark', spread: 0.6 });
    flashLight(p.clone().add(new THREE.Vector3(0, 0.6, 0.4)), '#ffd25e', 30, 0.8);
  });
  ctx.events.on('tier:complete', () => {
    for (let i = 0; i < 200; i++) {
      const a = Math.random() * 6.28, r = rnd(0, 12);
      glints.spawn({ p: new THREE.Vector3(Math.cos(a) * r, rnd(0, 1), Math.sin(a) * r), v: new THREE.Vector3(rnd(-0.3, 0.3), rnd(1, 3), rnd(-0.3, 0.3)), color: i % 2 ? '#ff9cf5' : '#c98aff', bright: 2.5, size: rnd(0.08, 0.2), size1: 0.02, life: rnd(2, 4), g: -0.2, drag: 0.4 });
    }
  });

  // ------------------------------------------------------------------------------------------ update
  const camFwd = new THREE.Vector3(), camUp = new THREE.Vector3(), camRight = new THREE.Vector3();
  function update(dt) {
    const scale = viewScale();
    glints.mat.uniforms.uScale.value = scale; puffs.mat.uniforms.uScale.value = scale;
    // HUD anchor: slightly up-left in front of the camera (shard counter lives top-left)
    camera.getWorldDirection(camFwd);
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    camRight.crossVectors(camFwd, camUp).normalize();
    homeTarget.copy(camera.position).addScaledVector(camFwd, 1.2).addScaledVector(camUp, 0.55).addScaledVector(camRight, -0.95);
    updateChips(dt);
    updateSparks(dt);
    glints.update(dt, homeTarget);
    puffs.update(dt, null);
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]; f.t += dt;
      const k = 1 - f.t / f.dur;
      if (k <= 0) { flashes.splice(i, 1); continue; }
      requests.push({ p: f.p, color: f.color, i: f.i * k * k });
    }
    requests.sort((a, b) => b.i - a.i);
    for (let i = 0; i < flashLights.length; i++) {
      const r = requests[i], l = flashLights[i];
      if (r) { l.position.copy(r.p); l.color.set(r.color); l.intensity = r.i; } else l.intensity = 0;
    }
    requests = [];
    for (const r of rings) {
      if (!r.m.visible) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.m.visible = false; continue; }
      r.m.scale.setScalar(0.3 + ease(k) * r.r);
      r.m.material.opacity = (1 - k) * 0.8;
    }
  }
  const ease = (k) => 1 - Math.pow(1 - k, 3);

  return { burst, sparks: sparksFn, dust: dustFn, flashLight, requestLight, shockwave, update };
}
