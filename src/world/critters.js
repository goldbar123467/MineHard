// BEDROCK VAULT — cave life in the mine: glowworms and bats. OWNER: lead.
//
// Glowworms: a few hundred soft blue-green specks clinging to the ceiling and the upper walls, each twinkling on its
// own slow rhythm, with silk threads hinted by a faint drop below some of them (one Points draw call, additive, no
// lights). Bats: a handful of little dark silhouettes (one InstancedMesh; the wings flap in the vertex shader) that
// loop lazily under the ceiling and scatter for a few seconds when a layer breaks. Both only draw in the mine and
// shrink with the quality tier. No gameplay — just company.

import * as THREE from 'three';
import { ceilingAt } from './terrain.js';
import { rng } from './tex.js';

const WORM_VS = /* glsl */`
  uniform float uTime, uSize, uPixelRatio;
  attribute vec3 seed;   // x: phase, y: speed, z: size
  varying float vB;
  void main() {
    float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (0.4 + seed.y) + seed.x * 6.283), 2.0);
    vB = tw;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * (0.6 + seed.z) * uPixelRatio * (10.0 / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }`;
const WORM_FS = /* glsl */`
  uniform vec3 uColor;
  varying float vB;
  void main() {
    vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0;
    float a = (exp(-r * 4.0) + 0.3 * smoothstep(0.2, 0.0, r)) * smoothstep(1.0, 0.55, r);
    gl_FragColor = vec4(uColor * a * vB, 1.0);
  }`;

export function create(ctx) {
  const { events } = ctx;
  const Q = ctx.quality?.tier || {};
  const low = !!Q.lambert;
  const root = new THREE.Group(); root.name = 'critters';
  ctx.scene.add(root);

  // ------------------------------------------------------------------ glowworms
  const NW = low ? 140 : 320;
  const r = rng(77);
  const wp = new Float32Array(NW * 3), ws = new Float32Array(NW * 3);
  for (let i = 0; i < NW; i++) {
    // clustered colonies: pick a colony centre, scatter around it
    const col = Math.floor(r() * 9);
    const ca = col * 2.399 + 0.6, cr = 5.5 + (col % 4) * 2.3;
    const a = ca + (r() - 0.5) * 0.55, rad = Math.min(14.2, cr + (r() - 0.5) * 2.6);
    const x = Math.sin(a) * rad, z = Math.cos(a) * rad;
    wp[i * 3] = x; wp[i * 3 + 1] = ceilingAt(x, z) - 0.12 - r() * 0.25; wp[i * 3 + 2] = z;
    ws[i * 3] = r(); ws[i * 3 + 1] = 0.2 + r() * 0.6; ws[i * 3 + 2] = r() * r();
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(wp, 3));
  wg.setAttribute('seed', new THREE.BufferAttribute(ws, 3));
  const wormMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: 9.5 }, uPixelRatio: { value: Math.min(2, ctx.renderer.getPixelRatio()) }, uColor: { value: new THREE.Color('#5fffd8').multiplyScalar(0.95) } },
    vertexShader: WORM_VS, fragmentShader: WORM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const worms = new THREE.Points(wg, wormMat);
  worms.name = 'glowworms'; worms.frustumCulled = false; worms.renderOrder = 3;
  root.add(worms);

  // ------------------------------------------------------------------ bats
  const NB = low ? 3 : 6;
  // body + two wings in one little mesh; wing vertices (|x| > 0.05) flap in the vertex shader by their distance out
  const bg = (() => {
    const v = [
      // body (a squashed diamond)
      0, 0.02, 0.07, -0.025, 0, 0, 0.025, 0, 0, 0, -0.015, -0.06,
      // left wing: shoulder, tip, trailing points
      -0.02, 0.005, 0.03, -0.17, 0.0, 0.0, -0.11, 0.0, -0.06, -0.05, 0.0, -0.05,
      // right wing
      0.02, 0.005, 0.03, 0.17, 0.0, 0.0, 0.11, 0.0, -0.06, 0.05, 0.0, -0.05,
      // ears
      -0.012, 0.04, 0.06, 0.012, 0.04, 0.06,
    ];
    const idx = [0, 1, 3, 0, 3, 2, 4, 5, 6, 4, 6, 7, 8, 10, 9, 8, 11, 10, 0, 14, 1, 0, 2, 15];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    return g;
  })();
  // unlit on purpose: the paper-thin wing triangles have no trustworthy normals (lit, a NaN would bloom across the frame)
  const batMat = new THREE.MeshBasicMaterial({ name: 'Bat', color: '#33261f', side: THREE.DoubleSide });
  const flap = { value: 0 };
  batMat.onBeforeCompile = (sh) => {
    sh.uniforms.uFlap = flap;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlap;\nattribute float aPhase;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float out_ = clamp((abs(transformed.x) - 0.03) / 0.14, 0.0, 1.0);
        float fl = sin(uFlap * 15.0 + aPhase * 6.283);
        transformed.y += fl * out_ * 0.09;
        transformed.x *= 1.0 - 0.18 * out_ * max(0.0, fl);`);
  };
  batMat.customProgramCacheKey = () => 'bat-flap';
  const phases = new Float32Array(NB);
  for (let i = 0; i < NB; i++) phases[i] = r();
  bg.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  const bats = new THREE.InstancedMesh(bg, batMat, NB);
  bats.name = 'bats'; bats.frustumCulled = false;
  root.add(bats);
  const flock = Array.from({ length: NB }, (_, i) => ({
    cx: (r() - 0.5) * 6, cz: (r() - 0.5) * 6, rx: 5 + r() * 5, rz: 4 + r() * 5, y: 6.2 + r() * 1.8,
    speed: (0.25 + r() * 0.2) * (r() < 0.5 ? -1 : 1), a: r() * 6.28, bob: r() * 6.28, rest: 0,
  }));
  let scatter = 0;
  events.on('rock:break', () => { scatter = 6; });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1.7, 1.7, 1.7); // a little larger than life (per instance)

  let t = 0;
  function update(dt) {
    const inMine = (ctx.zones?.current ?? 'mine') === 'mine';
    root.visible = inMine;
    if (!inMine) return;
    t += dt;
    wormMat.uniforms.uTime.value = t;
    scatter = Math.max(0, scatter - dt);
    const hurry = 1 + Math.min(1, scatter / 2) * 2.2;
    flap.value = t * (1 + (hurry - 1) * 0.6);
    for (let i = 0; i < NB; i++) {
      const b = flock[i];
      b.a += b.speed * dt * hurry * (0.8 + 0.4 * Math.sin(t * 0.3 + i));
      const x = b.cx + Math.sin(b.a) * b.rx, z = b.cz + Math.cos(b.a) * b.rz;
      const ceil = ceilingAt(x, z);
      const y = Math.min(ceil - 0.9, b.y + Math.sin(t * 0.7 + b.bob) * 0.6 - (scatter > 0 ? Math.sin(t * 3 + i) * 0.8 : 0));
      // heading along the circuit
      const dx = Math.cos(b.a) * b.rx * Math.sign(b.speed), dz = -Math.sin(b.a) * b.rz * Math.sign(b.speed);
      e.set(Math.sin(t * 2 + i) * 0.15, Math.atan2(dx, dz), Math.sin(t * 1.3 + i) * 0.25, 'YXZ');
      q.setFromEuler(e); p.set(x, y, z);
      m4.compose(p, q, s1); bats.setMatrixAt(i, m4);
    }
    bats.instanceMatrix.needsUpdate = true;
  }

  return { update, object3D: root };
}
