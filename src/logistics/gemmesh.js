// BEDROCK VAULT — gem logistics: instanced gem meshes + a tiny sparkle pool. OWNER: logistics agent.
//
//   GemLayer(parent, { raw, cut, lambert, name })   one InstancedMesh per gem kind ('raw' crystal cluster, 'cut'
//        brilliant). Every gem the logistics module shows (flights, carts, jars, trays, cases, pedestals) is an instance:
//        2 draw calls per zone however many gems are on screen. Per-instance colour tints the diffuse AND the emissive
//        (tiny shader patch), so gems glow in their own colour without lights.
//        alloc(kind) → handle (int) | -1 · free(h) · set(h, pos, quat, scale) · color(h, hex|Color) · flush()
//   Sparkles(scene, n, ctx)   additive glow points (one draw call): spawn(x, y, z, vx, vy, vz, color, size, life, g)
// No per-frame allocations: callers pass their own Vector3 / Quaternion temporaries.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { softSprite } from '../world/tex.js';

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const WHITE = new THREE.Color(1, 1, 1);
const m4 = new THREE.Matrix4();
const tmpC = new THREE.Color();

/** Polished cut → instance scale (x, y, z) applied to the round brilliant (gives oval / pear / marquise shapes). */
export const CUT_SHAPE = {
  round: [1, 1, 1], oval: [0.8, 1, 1.18], pear: [0.82, 1, 1.24], emerald: [0.86, 0.86, 1.14], marquise: [0.66, 1, 1.38],
};

// ------------------------------------------------------------------------------------------------ geometry
function fixWinding(geo, center) {
  const p = geo.attributes.position;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(e.subVectors(a, b));
    m.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(center);
    if (n.dot(m) < 0) { p.setXYZ(i + 1, c.x, c.y, c.z); p.setXYZ(i + 2, b.x, b.y, b.z); }
  }
  p.needsUpdate = true;
}
function withColor(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  tmpC.set(color);
  for (let i = 0; i < n; i++) { arr[i * 3] = tmpC.r; arr[i * 3 + 1] = tmpC.g; arr[i * 3 + 2] = tmpC.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

let rawGeo = null, cutGeo = null;
/** Rough crystal cluster on a pebble of host rock (~0.14 m wide, pivot at its middle). Flat shaded, vertex-coloured. */
export function rawGemGeometry() {
  if (rawGeo) return rawGeo;
  const parts = [];
  const specs = [[0, 0, 0, 0.034, 0.085, 0.05, 0], [0.034, -0.008, 0.018, 0.025, 0.06, 0.5, -0.5], [-0.034, -0.01, -0.012, 0.023, 0.055, -0.45, 0.45], [0.004, -0.012, -0.036, 0.02, 0.045, 0.6, 0.15]];
  for (const [x, y, z, r, h, rx, rz] of specs) {
    const body = new THREE.CylinderGeometry(r * 0.9, r, h, 6, 1, true);
    const tip = new THREE.ConeGeometry(r * 0.9, r * 1.25, 6, 1, true);
    tip.translate(0, h / 2 + r * 0.62, 0);
    const g = mergeGeometries([withColor(body, '#ffffff'), withColor(tip, '#ffffff')]);
    g.translate(0, h / 2 - 0.03, 0);
    g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z);
    parts.push(g);
  }
  const rock = new THREE.DodecahedronGeometry(0.052, 0);
  rock.scale(1.25, 0.5, 1.1); rock.translate(0, -0.035, 0);
  parts.push(withColor(rock, '#463b33'));
  rawGeo = mergeGeometries(parts);
  rawGeo.computeVertexNormals(); // non-indexed → flat facets
  rawGeo.computeBoundingSphere();
  return rawGeo;
}

/** Round brilliant (table up, ~0.1 m across, pivot at the girdle centre). Flat shaded, vertex-coloured white. */
export function cutGemGeometry() {
  if (cutGeo) return cutGeo;
  const N = 10, R = 0.05;
  const ring = (r, y, off = 0) => Array.from({ length: N }, (_, i) => { const a = ((i + off) / N) * Math.PI * 2; return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r); });
  const table = ring(R * 0.54, R * 0.42, 0.5), gTop = ring(R, R * 0.06), gBot = ring(R, -R * 0.04), mid = ring(R * 0.55, -R * 0.42, 0.5);
  const tc = new THREE.Vector3(0, R * 0.42, 0), culet = new THREE.Vector3(0, -R * 0.86, 0);
  const pos = [];
  const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    tri(table[i], tc, table[j]);                       // table
    tri(gTop[i], table[i], gTop[j]);                   // star / bezel facets
    tri(table[i], table[j], gTop[j]);
    tri(gBot[i], gTop[i], gTop[j]); tri(gBot[i], gTop[j], gBot[j]); // girdle band
    tri(gBot[i], gBot[j], mid[i]);                     // pavilion
    tri(mid[i], gBot[j], mid[j]);
    tri(mid[i], mid[j], culet);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fixWinding(g, new THREE.Vector3(0, 0, 0));
  cutGeo = withColor(g, '#ffffff');
  cutGeo.computeVertexNormals();
  cutGeo.computeBoundingSphere();
  return cutGeo;
}

// ------------------------------------------------------------------------------------------------ material
const matCache = new Map();
/** Instanced gem material: diffuse × instance colour, emissive × instance colour (so each gem glows in its own hue). */
export function gemInstanceMaterial(kind, lambert) {
  const key = `${kind}|${lambert ? 1 : 0}`;
  if (matCache.has(key)) return matCache.get(key);
  const cut = kind === 'cut';
  const base = { name: 'GemInstanced', color: 0xffffff, vertexColors: true, emissive: 0xffffff, emissiveIntensity: cut ? 0.5 : 0.24, flatShading: true };
  const m = lambert ? new THREE.MeshLambertMaterial(base)
    : new THREE.MeshStandardMaterial({ ...base, roughness: cut ? 0.12 : 0.42, metalness: cut ? 0.3 : 0.06 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n\ttotalEmissiveRadiance *= vColor.rgb;\n#endif');
  };
  m.customProgramCacheKey = () => 'bv-gem-instanced';
  matCache.set(key, m);
  return m;
}

// ------------------------------------------------------------------------------------------------ GemLayer
const CUT_BIT = 1 << 16;
export class GemLayer {
  constructor(parent, { raw = 0, cut = 0, lambert = false, name = 'gems' } = {}) {
    this.group = new THREE.Group();
    this.group.name = `logistics-${name}`;
    parent.add(this.group);
    this.k = {};
    for (const [kind, cap] of [['raw', raw], ['cut', cut]]) {
      if (!cap) continue;
      const mesh = new THREE.InstancedMesh(kind === 'raw' ? rawGemGeometry() : cutGemGeometry(), gemInstanceMaterial(kind, lambert), cap);
      mesh.name = `${name}-${kind}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < cap; i++) { mesh.setMatrixAt(i, ZERO); mesh.setColorAt(i, WHITE); }
      mesh.frustumCulled = false;
      mesh.castShadow = false; mesh.receiveShadow = false;
      mesh.count = 0;
      this.group.add(mesh);
      this.k[kind] = { mesh, cap, top: 0, free: [], used: new Uint8Array(cap), mDirty: false, cDirty: false };
    }
  }
  has(kind) { return !!this.k[kind]; }
  alloc(kind) {
    const k = this.k[kind];
    if (!k) return -1;
    let i = k.free.length ? k.free.pop() : -1;
    if (i < 0) { if (k.top >= k.cap) return -1; i = k.top++; k.mesh.count = k.top; }
    k.used[i] = 1;
    return kind === 'cut' ? i | CUT_BIT : i;
  }
  free(h) {
    if (h == null || h < 0) return;
    const k = h & CUT_BIT ? this.k.cut : this.k.raw;
    const i = h & 0xffff;
    if (!k || !k.used[i]) return;
    k.used[i] = 0;
    k.mesh.setMatrixAt(i, ZERO); k.mDirty = true;
    k.free.push(i);
  }
  /** Write an instance transform. quat / scale may be null (identity / 1). scale: number or Vector3. */
  set(h, pos, quat, scale) {
    if (h == null || h < 0) return;
    const k = h & CUT_BIT ? this.k.cut : this.k.raw;
    const i = h & 0xffff;
    if (!k || !k.used[i]) return;
    _s.set(1, 1, 1);
    if (typeof scale === 'number') _s.setScalar(scale); else if (scale) _s.copy(scale);
    m4.compose(pos, quat || _q0, _s);
    k.mesh.setMatrixAt(i, m4); k.mDirty = true;
  }
  hide(h) {
    if (h == null || h < 0) return;
    const k = h & CUT_BIT ? this.k.cut : this.k.raw;
    if (!k) return;
    k.mesh.setMatrixAt(h & 0xffff, ZERO); k.mDirty = true;
  }
  color(h, c) {
    if (h == null || h < 0) return;
    const k = h & CUT_BIT ? this.k.cut : this.k.raw;
    if (!k) return;
    k.mesh.setColorAt(h & 0xffff, typeof c === 'string' ? tmpC.set(c) : c); k.cDirty = true;
  }
  flush() {
    for (const kind in this.k) {
      const k = this.k[kind];
      if (k.mDirty) { k.mesh.instanceMatrix.needsUpdate = true; k.mDirty = false; }
      if (k.cDirty && k.mesh.instanceColor) { k.mesh.instanceColor.needsUpdate = true; k.cDirty = false; }
    }
  }
  get visible() { return this.group.visible; }
  set visible(v) { this.group.visible = v; }
}
const _s = new THREE.Vector3();
const _q0 = new THREE.Quaternion();

// ------------------------------------------------------------------------------------------------ Sparkles
const VS = /* glsl */`
  attribute float size; attribute vec4 rgba;
  uniform float uScale;
  varying vec4 vC;
  void main() {
    vC = rgba;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uScale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const FS = /* glsl */`
  uniform sampler2D uMap;
  varying vec4 vC;
  void main() {
    vec4 t = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vC.rgb * t.a * vC.a, t.a * vC.a);
  }`;

export class Sparkles {
  constructor(scene, n, ctx) {
    this.ctx = ctx;
    this.n = n;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.size = new Float32Array(n); this.rgba = new Float32Array(n * 4);
    this.col = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.g = new Float32Array(n);
    this.s0 = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('rgba', new THREE.BufferAttribute(this.rgba, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 1);
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      name: 'LogiSparkles', vertexShader: VS, fragmentShader: FS,
      uniforms: { uMap: { value: softSprite('glow') }, uScale: { value: 600 } },
      transparent: true, depthWrite: false,
    });
    mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor;
    this.mat = mat;
    this.points = new THREE.Points(geo, mat);
    this.points.name = 'logistics-sparkles';
    this.points.frustumCulled = false;
    this.points.renderOrder = 11;
    scene.add(this.points);
    this.cursor = 0; this.high = 1;
  }
  spawn(x, y, z, vx, vy, vz, color, size = 0.12, life = 0.7, g = 0) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.n;
    const o = i * 3;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    this.vel[o] = vx; this.vel[o + 1] = vy; this.vel[o + 2] = vz;
    tmpC.set(color);
    this.col[o] = tmpC.r * 2.2; this.col[o + 1] = tmpC.g * 2.2; this.col[o + 2] = tmpC.b * 2.2;
    this.life[i] = 0; this.max[i] = life; this.g[i] = g; this.s0[i] = size;
    if (i + 1 > this.high) this.high = i + 1;
  }
  /** count sparkles bursting around (x, y, z). */
  burst(x, y, z, color, count = 8, speed = 1.6, size = 0.12, life = 0.7, g = 1.5) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u);
      const sp = speed * (0.4 + Math.random() * 0.8);
      this.spawn(x, y, z, Math.cos(a) * s * sp, Math.abs(u) * sp * 0.8 + speed * 0.3, Math.sin(a) * s * sp, color, size * (0.7 + Math.random() * 0.6), life * (0.7 + Math.random() * 0.6), g);
    }
  }
  update(dt) {
    const cam = this.ctx.camera;
    const pr = this.ctx.world?.post?.pixelRatio ?? this.ctx.renderer.getPixelRatio();
    this.mat.uniforms.uScale.value = (innerHeight * pr) * 0.5 / Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5));
    let high = 0;
    for (let i = 0; i < this.high; i++) {
      const o = i * 3, q = i * 4;
      if (this.max[i] <= 0) { this.rgba[q + 3] = 0; continue; }
      this.life[i] += dt;
      if (this.life[i] >= this.max[i]) { this.max[i] = 0; this.rgba[q + 3] = 0; continue; }
      high = i + 1;
      const k = this.life[i] / this.max[i];
      this.vel[o + 1] -= this.g[i] * dt;
      const drag = 1 - Math.min(1, dt * 1.6);
      this.vel[o] *= drag; this.vel[o + 1] *= drag; this.vel[o + 2] *= drag;
      this.pos[o] += this.vel[o] * dt; this.pos[o + 1] += this.vel[o + 1] * dt; this.pos[o + 2] += this.vel[o + 2] * dt;
      this.size[i] = this.s0[i] * (1 - k * 0.6);
      const a = (1 - k) * Math.min(1, k * 10) * (0.75 + 0.25 * Math.sin(this.life[i] * 40 + i));
      this.rgba[q] = this.col[o]; this.rgba[q + 1] = this.col[o + 1]; this.rgba[q + 2] = this.col[o + 2]; this.rgba[q + 3] = a;
    }
    this.high = Math.max(high, 1);
    this.geo.setDrawRange(0, this.high);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.size.needsUpdate = true; this.geo.attributes.rgba.needsUpdate = true;
  }
}
