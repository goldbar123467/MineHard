// BEDROCK VAULT — how big a show a rock puts on when it splits, by rock rarity. OWNER: agent 2 (rock & rewards).
// Everything here is cosmetic: no gameplay number, timing or state depends on it (the chest, the rewards and the
// next layer run on their own clocks). rock.js reads the table and drives the beats; this file also owns the
// "crack rays" — shafts of light that pour out of the split of a rare rock (one additive draw call, no lights).
//
// common     snappy, as before (+ a few ore chunks in the debris)
// rare       the vein crust twinkles; near the end the split line throbs in light and leaks glints; on the break a
//            short slow-motion beat, blue light shafts from the crack, a ring, sparkling ore chunks, a chime sting
// epic       stronger build-up, longer slow-mo, more shafts, two rings, crystal clusters tossed out that bounce and
//            twinkle on the floor, a second flash beat
// legendary  all of it bigger: deep slow-mo beat, a sun-gold fountain of glints from the gap for ~2 s, three rings,
//            four clusters, a third beat with a falling shower of sparkles, a fanfare sting

import * as THREE from 'three';

/**
 * Per rock-rarity show settings.
 *   slowMo/slowDur  rock-fx time scale at the moment of breaking (1 = off) and how long it holds before easing back
 *   splitMin        floor for the split animation's own time scale (keeps the halves opening so the chest has room)
 *   ore/clusters    ore chunks / crystal clusters thrown out of the split (× quality, clusters only on epic+)
 *   veinOre         ore chunks per cracked vein
 *   rays            light shafts from the crack · sparkle: vein twinkle + debris glint trails (0..1)
 *   charge          pre-break build-up strength (last ~28% of the HP) · rings: floor shockwaves
 *   fov/shake       camera punch · fountain: seconds of rising glints out of the gap · glow: light from the gap
 */
export const RARITY_SHOW = {
  common:    { tier: 0, slowMo: 1, slowDur: 0, splitMin: 1, ore: 3, clusters: 0, veinOre: 2, rays: 0, sparkle: 0, charge: 0, rings: 0, fov: 0, shake: 0, fountain: 0, glow: 0, motes: 1 },
  rare:      { tier: 1, slowMo: 0.5, slowDur: 0.2, splitMin: 0.8, ore: 7, clusters: 0, veinOre: 3, rays: 10, sparkle: 0.4, charge: 0.4, rings: 1, fov: -2, shake: 0.04, fountain: 0, glow: 9, motes: 1.5 },
  epic:      { tier: 2, slowMo: 0.34, slowDur: 0.36, splitMin: 0.68, ore: 10, clusters: 2, veinOre: 4, rays: 16, sparkle: 0.7, charge: 0.7, rings: 2, fov: -3.2, shake: 0.07, fountain: 0.9, glow: 14, motes: 2 },
  legendary: { tier: 3, slowMo: 0.22, slowDur: 0.55, splitMin: 0.56, ore: 14, clusters: 4, veinOre: 5, rays: 24, sparkle: 1, charge: 1, rings: 3, fov: -5, shake: 0.1, fountain: 2.2, glow: 22, motes: 2.8 },
};

/** Show settings for a layer: its rock rarity; a Crystal Core always throws at least two clusters. */
export function showFor(L) {
  const base = RARITY_SHOW[L?.rockRarity] || RARITY_SHOW.common;
  if (!L?.isCore) return base;
  return { ...base, clusters: base.clusters + 2 };
}

/** Rock-fx time scale `t` seconds after the break (slow-mo beat, then a smooth return to 1). */
export function slowScale(cfg, t) {
  if (!cfg || cfg.slowMo >= 1) return 1;
  if (t < cfg.slowDur) return cfg.slowMo;
  const k = Math.min(1, (t - cfg.slowDur) / 0.3);
  return cfg.slowMo + (1 - cfg.slowMo) * k * k * (3 - 2 * k);
}

// ------------------------------------------------------------------------------------------------ crack rays
/** Shafts of light from the split: camera-facing tapered quads, additive, one draw call. */
export function createCrackRays(ctx, max = 28) {
  const n = max;
  const aBase = new Float32Array(n * 4 * 3), aDir = new Float32Array(n * 4 * 3), aCorner = new Float32Array(n * 4 * 2), aRay = new Float32Array(n * 4 * 2);
  const index = [];
  for (let i = 0; i < n; i++) {
    const v = i * 4;
    [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([sx, al], k) => { aCorner[(v + k) * 2] = sx; aCorner[(v + k) * 2 + 1] = al; });
    index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3)); // (unused; bounds only)
  geo.setAttribute('aBase', new THREE.BufferAttribute(aBase, 3));
  geo.setAttribute('aDir', new THREE.BufferAttribute(aDir, 3));
  geo.setAttribute('aCorner', new THREE.BufferAttribute(aCorner, 2));
  geo.setAttribute('aRay', new THREE.BufferAttribute(aRay, 2));
  geo.setIndex(index);
  geo.setDrawRange(0, 0);
  const uniforms = {
    uT: { value: 0 }, uAlpha: { value: 0 }, uLen: { value: 4 }, uWidth: { value: 0.3 },
    uColor: { value: new THREE.Color('#ffffff') }, uCore: { value: new THREE.Color('#ffffff') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aBase; attribute vec3 aDir; attribute vec2 aCorner; attribute vec2 aRay;
      uniform float uT, uLen, uWidth;
      varying float vAlong; varying float vSide; varying float vPh;
      void main() {
        vec3 base = (modelMatrix * vec4(aBase, 1.0)).xyz;
        vec3 dir = normalize(mat3(modelMatrix) * aDir);
        float len = uLen * aRay.x * (0.82 + 0.18 * sin(uT * 6.0 + aRay.y * 6.283));
        vec3 p = base + dir * len * aCorner.y;
        vec3 toCam = normalize(cameraPosition - p);
        vec3 side = cross(dir, toCam);
        float sl = length(side);
        side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
        p += side * uWidth * (0.55 + 0.45 * aRay.x) * mix(0.18, 1.0, aCorner.y) * aCorner.x;
        vAlong = aCorner.y; vSide = aCorner.x; vPh = aRay.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uT, uAlpha; uniform vec3 uColor, uCore;
      varying float vAlong; varying float vSide; varying float vPh;
      void main() {
        float across = 1.0 - vSide * vSide;
        float a = across * across * pow(1.0 - vAlong, 1.4) * smoothstep(0.0, 0.06, vAlong + 0.02);
        a *= uAlpha * (0.7 + 0.3 * sin(uT * 13.0 + vPh * 40.0));
        vec3 c = mix(uCore, uColor, smoothstep(0.0, 0.5, vAlong + (1.0 - across) * 0.6));
        gl_FragColor = vec4(c * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 7;
  mesh.name = 'crack-rays';
  ctx.scene.add(mesh);

  let t = 0, dur = 0, len0 = 4, active = false, count = 0;
  /** rays: [{ base: Vector3 (world), dir: Vector3, len: 0.5..1.3 }] */
  function fire(rays, { color, core = '#ffffff', length = 4, width = 0.3, duration = 1.8 } = {}) {
    count = Math.min(n, rays.length);
    for (let i = 0; i < count; i++) {
      const r = rays[i];
      for (let k = 0; k < 4; k++) {
        const v = i * 4 + k;
        aBase[v * 3] = r.base.x; aBase[v * 3 + 1] = r.base.y; aBase[v * 3 + 2] = r.base.z;
        aDir[v * 3] = r.dir.x; aDir[v * 3 + 1] = r.dir.y; aDir[v * 3 + 2] = r.dir.z;
        aRay[v * 2] = r.len; aRay[v * 2 + 1] = Math.random();
      }
    }
    for (const k of ['aBase', 'aDir', 'aRay']) geo.attributes[k].needsUpdate = true;
    geo.setDrawRange(0, count * 6);
    uniforms.uColor.value.set(color);
    uniforms.uCore.value.set(core);
    uniforms.uWidth.value = width;
    len0 = length;
    dur = duration;
    t = 0;
    active = count > 0;
    mesh.visible = active;
  }

  function update(dt) {
    if (!active) return;
    t += dt;
    uniforms.uT.value = t;
    const grow = Math.min(1, t / 0.22);
    uniforms.uLen.value = len0 * (0.25 + 0.75 * (1 - Math.pow(1 - grow, 3)));
    const fadeIn = Math.min(1, t / 0.08);
    const fadeOut = t < dur * 0.35 ? 1 : Math.max(0, 1 - (t - dur * 0.35) / (dur * 0.65));
    uniforms.uAlpha.value = fadeIn * fadeOut * fadeOut * 1.6;
    if (t >= dur) { active = false; mesh.visible = false; }
  }

  return { fire, update, mesh, get active() { return active; } };
}
