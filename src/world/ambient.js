// BEDROCK VAULT — ambient life: the light shaft through the ceiling crack, drifting dust motes (GPU-animated
// points, brighter inside the shaft), water drips from stalactites with splashes, forge embers. OWNER: agent 5.

import * as THREE from 'three';
import { volumeMaterial } from './shaders.js';
import { rng } from './tex.js';
import { floorY, ceilingAt } from './terrain.js';

const MOTE_VS = /* glsl */`
  uniform float uTime, uSize, uPixelRatio;
  uniform vec3 uShaftA, uShaftB; uniform float uShaftR;
  attribute vec4 seed;
  varying float vBright; varying float vShaft;
  void main() {
    vec3 p = position;
    float t = uTime * (0.6 + seed.w * 0.6);
    p += vec3(sin(t * 0.21 + seed.x * 6.28) * 0.7, sin(t * 0.13 + seed.y * 6.28) * 0.45 + sin(t * 0.05 + seed.z * 3.0) * 0.3, cos(t * 0.17 + seed.z * 6.28) * 0.7);
    // distance to the shaft axis (segment A→B), shaft widens toward B
    vec3 ab = uShaftB - uShaftA; float h = clamp(dot(p - uShaftA, ab) / dot(ab, ab), 0.0, 1.0);
    float d = length(p - (uShaftA + ab * h));
    float rad = mix(uShaftR * 0.4, uShaftR, h);
    vShaft = smoothstep(rad, rad * 0.3, d);
    float tw = 0.55 + 0.45 * sin(uTime * (1.5 + seed.x * 2.0) + seed.y * 20.0);
    vBright = (0.12 + vShaft * 1.4) * tw;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (0.5 + seed.w) * uPixelRatio * (8.0 / max(0.5, -mv.z));
    gl_Position = projectionMatrix * mv;
  }`;
const MOTE_FS = /* glsl */`
  uniform vec3 uColor, uWarm;
  varying float vBright; varying float vShaft;
  void main() {
    vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0;
    float a = smoothstep(1.0, 0.0, r);
    gl_FragColor = vec4(mix(uWarm, uColor, vShaft) * a * vBright, 1.0);
  }`;

const EMBER_VS = /* glsl */`
  uniform float uTime, uPixelRatio, uBoost;
  uniform vec3 uOrigin, uDir;
  attribute vec4 seed;
  varying float vLife;
  void main() {
    float rate = 0.35 + seed.x * 0.35;
    float age = fract(uTime * rate + seed.y);
    vLife = age;
    vec3 p = uOrigin;
    p += uDir * (0.15 + seed.z * 0.25) * (1.0 + age);
    p.x += (seed.z - 0.5) * 0.6 + sin(age * 7.0 + seed.w * 30.0) * 0.18 * age;
    p.z += (seed.w - 0.5) * 0.5 + cos(age * 5.0 + seed.x * 30.0) * 0.18 * age;
    p.y += age * (1.6 + seed.w * 1.4) * (0.8 + uBoost * 0.6);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (1.6 + seed.x * 2.4) * uPixelRatio * (1.0 - age * 0.6) * (6.0 / max(0.5, -mv.z)) * (1.0 + uBoost * 0.2);
    gl_Position = projectionMatrix * mv;
  }`;
const EMBER_FS = /* glsl */`
  uniform float uBoost;
  varying float vLife;
  void main() {
    vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0;
    float a = smoothstep(1.0, 0.0, r) * smoothstep(1.0, 0.6, vLife) * smoothstep(0.0, 0.05, vLife);
    vec3 col = mix(vec3(1.0, 0.85, 0.45), vec3(1.0, 0.25, 0.05), vLife) * (1.7 + uBoost * 1.0);
    gl_FragColor = vec4(col * a, 1.0);
  }`;

export function buildAmbient(ctx, root, { tips, forge }) {
  const rand = rng(404);
  const pr = Math.min(ctx.renderer.getPixelRatio(), 1.5);
  const tickers = [];

  // ---- light shaft from a crack in the ceiling down onto the rock
  const crack = new THREE.Vector3(-1.2, 0, -2.2); crack.y = ceilingAt(crack.x, crack.z) - 0.1;
  const target = new THREE.Vector3(0.2, 0.0, 0.6);
  const len = crack.distanceTo(target);
  const shaftGroup = new THREE.Group();
  const shaftMats = [];
  const Q = ctx.quality?.tier || {};
  const shaftLayers = Q.shafts === false ? [[0.7, 2.6, 0.5]] : [[1.0, 3.6, 0.32], [0.55, 2.0, 0.42]];
  for (const [rt, rb, inten] of shaftLayers) {
    const geo = new THREE.CylinderGeometry(rt, rb, len, Q.shafts === false ? 20 : 40, 1, true);
    const mat = volumeMaterial({ color: '#b8c8ff', intensity: inten, top: 1.0, bottom: 0.08, streaks: 1 });
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 5;
    shaftGroup.add(m); shaftMats.push(mat);
  }
  shaftGroup.position.copy(crack).add(target).multiplyScalar(0.5);
  shaftGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), crack.clone().sub(target).normalize());
  root.add(shaftGroup);
  // the crack itself: a jagged bright sliver in the ceiling
  const crackShape = new THREE.Shape();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const r = (i % 2 ? 0.45 : 0.95) * (0.8 + rand() * 0.5); const p = [Math.cos(a) * r * 1.4, Math.sin(a) * r * 0.6]; if (i === 0) crackShape.moveTo(...p); else crackShape.lineTo(...p); }
  const crackMat = new THREE.MeshBasicMaterial({ color: '#cfdcff', side: THREE.DoubleSide, fog: false });
  crackMat.color.multiplyScalar(2.2);
  const crackMesh = new THREE.Mesh(new THREE.ShapeGeometry(crackShape), crackMat);
  crackMesh.position.copy(crack).add(new THREE.Vector3(0, 0.12, 0));
  crackMesh.rotation.x = Math.PI / 2; crackMesh.rotation.z = 0.6;
  root.add(crackMesh);

  // ---- dust motes
  const N = Q.dust === false ? 220 : 700;
  const pos = new Float32Array(N * 3), seeds = new Float32Array(N * 4);
  const ab = target.clone().sub(crack);
  for (let i = 0; i < N; i++) {
    let p;
    if (i < N * 0.45) {
      const h = Math.pow(rand(), 0.8);
      const c = crack.clone().addScaledVector(ab, h);
      const rr = (0.4 + h * 2.8) * Math.sqrt(rand()), a = rand() * 6.28;
      p = c.add(new THREE.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr));
    } else {
      const r = Math.sqrt(rand()) * 14, a = rand() * 6.28;
      p = new THREE.Vector3(Math.sin(a) * r, 0.3 + rand() * 7, Math.cos(a) * r);
    }
    pos.set([p.x, p.y, p.z], i * 3);
    seeds.set([rand(), rand(), rand(), rand()], i * 4);
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  mg.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  mg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 30);
  const moteMat = new THREE.ShaderMaterial({
    name: 'BV.motes', vertexShader: MOTE_VS, fragmentShader: MOTE_FS,
    uniforms: { uTime: { value: 0 }, uSize: { value: 2.2 }, uPixelRatio: { value: pr }, uShaftA: { value: crack.clone() }, uShaftB: { value: target.clone() }, uShaftR: { value: 3.2 }, uColor: { value: new THREE.Color('#c8d6ff') }, uWarm: { value: new THREE.Color('#ffcf99') } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(mg, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 6;
  root.add(motes);

  // ---- forge embers
  let embers = null;
  if (forge) {
    const EN = 40;
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EN * 3), 3));
    const es = new Float32Array(EN * 4); for (let i = 0; i < EN * 4; i++) es[i] = rand();
    eg.setAttribute('seed', new THREE.BufferAttribute(es, 4));
    eg.boundingSphere = new THREE.Sphere(forge.mouthWorld.clone(), 6);
    const dir = forge.mouthWorld.clone().sub(forge.base.position).setY(0).normalize();
    const em = new THREE.ShaderMaterial({
      name: 'BV.embers', vertexShader: EMBER_VS, fragmentShader: EMBER_FS,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: pr }, uBoost: { value: 0 }, uOrigin: { value: forge.mouthWorld.clone().add(new THREE.Vector3(0, 0.1, 0)) }, uDir: { value: dir } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    embers = new THREE.Points(eg, em);
    embers.frustumCulled = false;
    root.add(embers);
  }

  // ---- drips
  const dropMat = new THREE.MeshStandardMaterial({ name: 'Water', color: '#9fc4ff', emissive: '#4a6a9a', emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.1 });
  const dropGeo = new THREE.SphereGeometry(1, 8, 6);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#a8c4ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const ringGeo = new THREE.RingGeometry(0.8, 1, 24); ringGeo.rotateX(-Math.PI / 2);
  const drops = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(dropGeo, dropMat); m.scale.set(0.018, 0.04, 0.018); m.visible = false;
    const ring = new THREE.Mesh(ringGeo, ringMat.clone()); ring.visible = false;
    root.add(m, ring);
    drops.push({ m, ring, v: 0, active: false, ringT: -1, floor: 0 });
  }
  const dripTips = tips.filter((t) => { const r = Math.hypot(t.x, t.z); return r > 6.2 && r < 13.8 && t.y > 4; });
  let nextDrip = 1.5;

  function update(dt, t) {
    for (const m of shaftMats) m.uniforms.uTime.value = t;
    moteMat.uniforms.uTime.value = t;
    if (embers) {
      embers.material.uniforms.uTime.value = t;
      const b = embers.material.uniforms.uBoost; b.value = Math.max(0, b.value - dt * 0.8);
    }
    // drips
    nextDrip -= dt;
    if (nextDrip <= 0 && dripTips.length) {
      nextDrip = 0.9 + Math.random() * 3.2;
      const d = drops.find((x) => !x.active);
      if (d) {
        const tip = dripTips[Math.floor(Math.random() * dripTips.length)];
        d.m.position.copy(tip); d.v = 0; d.active = true; d.m.visible = true;
        d.floor = floorY(tip.x, tip.z) + 0.02;
      }
    }
    for (const d of drops) {
      if (d.active) {
        d.v += 9.8 * dt;
        d.m.position.y -= d.v * dt;
        d.m.scale.y = 0.04 + Math.min(0.05, d.v * 0.004);
        if (d.m.position.y <= d.floor) {
          d.active = false; d.m.visible = false;
          d.ring.position.set(d.m.position.x, d.floor + 0.01, d.m.position.z); d.ringT = 0; d.ring.visible = true;
          const p = d.ring.position.clone();
          try { ctx.fx?.burst?.({ position: p, normal: new THREE.Vector3(0, 1, 0), color: '#a8c8ff', count: 5, speed: 1.2, size: 0.018, gravity: 9, life: 0.4, kind: 'spark' }); } catch { /* fx optional */ }
          try { ctx.audio?.drip?.(p); } catch { /* audio optional */ }
        }
      }
      if (d.ringT >= 0) {
        d.ringT += dt;
        const k = d.ringT / 0.7;
        d.ring.scale.setScalar(0.02 + k * 0.25);
        d.ring.material.opacity = (1 - k) * 0.5;
        if (k >= 1) { d.ringT = -1; d.ring.visible = false; }
      }
    }
    for (const fn of tickers) fn(dt, t);
  }

  return {
    update,
    shaftMats, moteMat, crackMat, embers,
    setShaftColor(c) { for (const m of shaftMats) m.uniforms.uColor.value.copy(c); moteMat.uniforms.uColor.value.copy(c); crackMat.color.copy(c).multiplyScalar(2.2); },
    boostEmbers(v = 1) { if (embers) embers.material.uniforms.uBoost.value = Math.max(embers.material.uniforms.uBoost.value, v); },
    crack, shaftTarget: target,
  };
}
