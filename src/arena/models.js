// BEDROCK VAULT — The Deep: monster models. OWNER: arena agent.
//
// One template per monster type, built procedurally from named parts (docs/MODELS.md):
//   crawler  body, head, leg_fl, leg_fr, leg_bl, leg_br
//   brute    body, head, arm_l, arm_r, leg_l, leg_r
//   wraith   body, head, arm_l, arm_r            (floats; the game adds the hover)
// Floor origin, front +Z, left = +X, every part's origin at its joint. Then ctx.assets.swapIn('monster_<type>')
// may replace the template with the Blender GLB (same names), which is then collapsed to ≤ 2 meshes per joint (one
// vertex-coloured Lambert mesh baked from its textures + one merged 'Emissive*' mesh). Instances are clones of the template with their own
// material copies (hit flash / telegraph / death fade); templates keep a version so pooled instances rebuild after a
// swap. Every monster material is created transparent (opacity 1) so the death fade never compiles a new shader.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PARTS = {
  crawler: ['body', 'head', 'leg_fl', 'leg_fr', 'leg_bl', 'leg_br'],
  brute: ['body', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r'],
  wraith: ['body', 'head', 'arm_l', 'arm_r'],
};
/** Rough heights (m) used for emerge depth, HP-bar height, death dust. */
export const HEIGHTS = { crawler: 0.62, brute: 2.3, wraith: 1.9 };

// ------------------------------------------------------------------------------------------ geometry helpers
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return g;
}
function paint(g, color) {
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
/** A primitive placed in part-local space: position, euler rotation, scale. */
function P(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const g = prep(geo);
  _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), _s.set(s[0], s[1], s[2]));
  g.applyMatrix4(_m);
  return paint(g, color);
}
/** A tapered limb segment from a (radius r0) to b (radius r1). */
function seg(a, b, r0, r1, color, radial = 6) {
  _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]);
  _d.copy(_b).sub(_a);
  const len = _d.length();
  const g = prep(new THREE.CylinderGeometry(r1, r0, len, radial, 1));
  _q.setFromUnitVectors(UP, _d.normalize());
  _m.compose(_p.copy(_a).add(_b).multiplyScalar(0.5), _q, _s.set(1, 1, 1));
  g.applyMatrix4(_m);
  return paint(g, color);
}
const sph = (w = 8, h = 6) => new THREE.SphereGeometry(1, w, h);
const ico = (detail = 0) => new THREE.IcosahedronGeometry(1, detail);

function mesh(name, geos, mat, pos = [0, 0, 0]) {
  const m = new THREE.Mesh(mergeGeometries(geos), mat);
  for (const g of geos) g.dispose();
  m.name = name;
  m.position.set(pos[0], pos[1], pos[2]);
  return m;
}

// ------------------------------------------------------------------------------------------ procedural builds
// Each build returns a Group (floor origin, front +Z) whose named parts are Meshes in joint space.
// `mat` = vertex-coloured body material, `glow` = eyes / cracks material.

function buildCrawler(mat, glow) {
  const g = new THREE.Group();
  const C = { shell: '#6a3a5c', dark: '#3a2236', belly: '#a8744a', leg: '#3a2838', bone: '#e2cfa0', horn: '#2a1626' };
  // body: abdomen + thorax + spine spikes, joint at the waist
  const body = mesh('body', [
    P(sph(10, 7), C.shell, [0, 0.03, -0.2], [0, 0, 0], [0.3, 0.2, 0.36]),
    P(sph(8, 6), C.belly, [0, -0.07, -0.14], [0, 0, 0], [0.24, 0.1, 0.3]),
    P(sph(8, 6), C.dark, [0, 0.03, 0.13], [0, 0, 0], [0.21, 0.15, 0.19]),
    P(new THREE.ConeGeometry(0.05, 0.17, 5), C.horn, [0, 0.21, -0.06], [-0.45, 0, 0]),
    P(new THREE.ConeGeometry(0.055, 0.2, 5), C.horn, [0, 0.22, -0.22], [-0.55, 0, 0]),
    P(new THREE.ConeGeometry(0.045, 0.15, 5), C.horn, [0, 0.17, -0.38], [-0.8, 0, 0]),
  ], mat, [0, 0.3, -0.02]);
  // glowing sac at the abdomen tip (readable from behind too)
  const sac = mesh('glow_sac', [P(sph(6, 5), '#ffffff', [0, 0.06, -0.5], [0, 0, 0], [0.09, 0.07, 0.06])], glow);
  body.add(sac);
  const head = mesh('head', [
    P(sph(8, 6), C.shell, [0, 0.02, 0.08], [0, 0, 0], [0.16, 0.13, 0.16]),
    P(new THREE.ConeGeometry(0.035, 0.2, 5), C.bone, [0.075, -0.06, 0.21], [Math.PI / 2, 0, -0.25]),
    P(new THREE.ConeGeometry(0.035, 0.2, 5), C.bone, [-0.075, -0.06, 0.21], [Math.PI / 2, 0, 0.25]),
    P(new THREE.ConeGeometry(0.03, 0.14, 4), C.horn, [0.08, 0.13, 0.02], [-0.7, 0, -0.3]),
    P(new THREE.ConeGeometry(0.03, 0.14, 4), C.horn, [-0.08, 0.13, 0.02], [-0.7, 0, 0.3]),
  ], mat, [0, 0.02, 0.3]);
  const eyes = mesh('eyes', [
    P(sph(6, 4), '#ffffff', [0.06, 0.07, 0.19], [0, 0, 0], [0.034, 0.034, 0.034]),
    P(sph(6, 4), '#ffffff', [-0.06, 0.07, 0.19], [0, 0, 0], [0.034, 0.034, 0.034]),
    P(sph(6, 4), '#ffffff', [0.115, 0.045, 0.15], [0, 0, 0], [0.024, 0.024, 0.024]),
    P(sph(6, 4), '#ffffff', [-0.115, 0.045, 0.15], [0, 0, 0], [0.024, 0.024, 0.024]),
  ], glow);
  head.add(eyes);
  body.add(head);
  g.add(body);
  // legs: hip joints on the model root (so the body bob doesn't drag the feet)
  for (const [name, side, fb] of [['leg_fl', 1, 1], ['leg_fr', -1, 1], ['leg_bl', 1, -1], ['leg_br', -1, -1]]) {
    const knee = [side * 0.2, 0.14, fb * 0.09], foot = [side * 0.3, -0.3, fb * 0.2];
    const leg = mesh(name, [
      seg([0, 0, 0], knee, 0.05, 0.036, C.leg),
      P(sph(6, 4), C.shell, knee, [0, 0, 0], [0.048, 0.048, 0.048]),
      seg(knee, foot, 0.036, 0.01, C.bone, 5),
    ], mat, [side * 0.15, 0.3, fb * 0.13 - 0.02]);
    g.add(leg);
  }
  return g;
}

function buildBrute(mat, glow) {
  const g = new THREE.Group();
  const C = { stone: '#8a7a69', dark: '#564a40', light: '#a8977f', moss: '#5c6a40' };
  for (const [name, side] of [['leg_l', 1], ['leg_r', -1]]) {
    g.add(mesh(name, [
      seg([0, 0, 0], [side * 0.03, -0.45, 0.04], 0.21, 0.17, C.stone, 7),
      P(ico(0), C.light, [side * 0.03, -0.44, 0.09], [0.3, 0.2, 0], [0.15, 0.15, 0.15]),
      seg([side * 0.03, -0.45, 0.04], [side * 0.02, -0.8, 0], 0.17, 0.2, C.dark, 7),
      P(new THREE.BoxGeometry(0.32, 0.15, 0.46), C.dark, [side * 0.02, -0.85, 0.08]),
    ], mat, [side * 0.27, 0.92, 0]));
  }
  const body = mesh('body', [
    P(ico(0), C.dark, [0, 0.05, 0], [0, 0.4, 0], [0.36, 0.2, 0.28]),
    P(ico(1), C.stone, [0, 0.56, 0.02], [0.1, 0.3, 0], [0.56, 0.48, 0.4]),
    P(new THREE.BoxGeometry(0.62, 0.4, 0.14), C.light, [0, 0.62, 0.34], [-0.15, 0, 0]),
    P(ico(0), C.light, [0.5, 0.88, 0], [0.4, 0.1, 0.3], [0.28, 0.25, 0.28]),
    P(ico(0), C.light, [-0.5, 0.88, 0], [0.2, 0.5, -0.3], [0.28, 0.25, 0.28]),
    P(ico(0), C.moss, [0, 0.96, -0.24], [0.5, 0.2, 0.1], [0.24, 0.18, 0.22]),
    P(ico(0), C.moss, [0.22, 0.84, -0.32], [0.1, 0.9, 0.2], [0.16, 0.14, 0.16]),
    P(ico(0), C.moss, [-0.2, 0.72, -0.36], [0.7, 0.2, 0.4], [0.14, 0.12, 0.14]),
  ], mat, [0, 0.92, 0]);
  // molten cracks across the chest
  body.add(mesh('cracks', [
    P(new THREE.BoxGeometry(0.05, 0.34, 0.03), '#ffffff', [0.08, 0.62, 0.42], [-0.15, 0, 0.3]),
    P(new THREE.BoxGeometry(0.04, 0.22, 0.03), '#ffffff', [-0.13, 0.57, 0.42], [-0.15, 0, -0.5]),
    P(new THREE.BoxGeometry(0.26, 0.04, 0.03), '#ffffff', [0, 0.46, 0.4], [-0.15, 0, 0.1]),
  ], glow));
  const head = mesh('head', [
    P(ico(0), C.stone, [0, 0.1, 0.04], [0.2, 0.3, 0], [0.24, 0.21, 0.23]),
    P(new THREE.BoxGeometry(0.38, 0.09, 0.13), C.dark, [0, 0.16, 0.2], [0.15, 0, 0]),
    P(new THREE.BoxGeometry(0.27, 0.11, 0.15), C.dark, [0, -0.03, 0.16]),
  ], mat, [0, 1.02, 0.12]);
  head.add(mesh('eyes', [
    P(new THREE.BoxGeometry(0.08, 0.04, 0.03), '#ffffff', [0.085, 0.1, 0.265]),
    P(new THREE.BoxGeometry(0.08, 0.04, 0.03), '#ffffff', [-0.085, 0.1, 0.265]),
  ], glow));
  body.add(head);
  for (const [name, side] of [['arm_l', 1], ['arm_r', -1]]) {
    body.add(mesh(name, [
      seg([0, 0, 0], [side * 0.06, -0.5, 0.04], 0.15, 0.13, C.stone, 7),
      seg([side * 0.06, -0.5, 0.04], [side * 0.08, -0.92, 0.1], 0.14, 0.18, C.dark, 7),
      P(ico(0), C.light, [side * 0.08, -1.02, 0.12], [0.3, 0.6, 0.2], [0.2, 0.18, 0.22]),
    ], mat, [side * 0.54, 0.86, 0]));
  }
  g.add(body);
  return g;
}

function buildWraith(mat, glow) {
  const g = new THREE.Group();
  const C = { robe: '#34406a', dark: '#1c2238', pale: '#c4eef2', claw: '#eefcff' };
  const body = mesh('body', [
    P(new THREE.ConeGeometry(0.34, 0.95, 8), C.robe, [0, -0.42, 0], [Math.PI, 0, 0]),
    P(new THREE.ConeGeometry(0.07, 0.42, 4), C.dark, [0.15, -0.76, 0.05], [Math.PI + 0.15, 0, -0.2]),
    P(new THREE.ConeGeometry(0.07, 0.46, 4), C.dark, [-0.14, -0.78, 0.03], [Math.PI - 0.1, 0, 0.2]),
    P(new THREE.ConeGeometry(0.08, 0.5, 4), C.dark, [0, -0.82, -0.12], [Math.PI - 0.25, 0, 0]),
    P(sph(8, 6), C.dark, [0, 0.2, 0], [0, 0, 0], [0.3, 0.24, 0.22]),
    P(new THREE.BoxGeometry(0.22, 0.03, 0.03), C.pale, [0, 0.07, 0.19]),
    P(new THREE.BoxGeometry(0.2, 0.03, 0.03), C.pale, [0, 0.15, 0.2]),
    P(new THREE.BoxGeometry(0.16, 0.03, 0.03), C.pale, [0, 0.23, 0.2]),
  ], mat, [0, 1.0, 0]);
  body.add(mesh('heart', [P(sph(6, 5), '#ffffff', [0, 0.13, 0.15], [0, 0, 0], [0.07, 0.07, 0.07])], glow));
  const head = mesh('head', [
    P(new THREE.ConeGeometry(0.25, 0.52, 8), C.dark, [0, 0.2, -0.05], [-0.25, 0, 0]),
    P(sph(8, 6), C.robe, [0, 0.08, -0.05], [0, 0, 0], [0.23, 0.22, 0.22]),
    P(sph(8, 6), C.pale, [0, 0.07, 0.1], [0, 0, 0], [0.13, 0.15, 0.1]),
  ], mat, [0, 0.42, 0.02]);
  head.add(mesh('eyes', [
    P(sph(6, 4), '#ffffff', [0.05, 0.1, 0.185], [0, 0, 0], [0.036, 0.03, 0.03]),
    P(sph(6, 4), '#ffffff', [-0.05, 0.1, 0.185], [0, 0, 0], [0.036, 0.03, 0.03]),
  ], glow));
  body.add(head);
  for (const [name, side] of [['arm_l', 1], ['arm_r', -1]]) {
    const wrist = [side * 0.08, -0.62, 0.12];
    body.add(mesh(name, [
      seg([0, 0, 0], [side * 0.06, -0.38, 0.06], 0.06, 0.11, C.robe, 6),
      seg([side * 0.06, -0.38, 0.06], wrist, 0.035, 0.03, C.pale, 5),
      seg(wrist, [side * 0.05, -0.8, 0.2], 0.022, 0.004, C.claw, 4),
      seg(wrist, [side * 0.1, -0.81, 0.17], 0.022, 0.004, C.claw, 4),
      seg(wrist, [side * 0.13, -0.78, 0.12], 0.022, 0.004, C.claw, 4),
    ], mat, [side * 0.3, 0.25, 0]));
  }
  g.add(body);
  return g;
}

const LOOK = {
  crawler: { build: buildCrawler, glow: '#a6ff3c', emissive: '#1c0a18', roughness: 0.55 },
  brute: { build: buildBrute, glow: '#ff7a1e', emissive: '#120a06', roughness: 0.9 },
  wraith: { build: buildWraith, glow: '#9ff6ff', emissive: '#0c2436', roughness: 0.7 },
};

// ------------------------------------------------------------------------------------------ templates + instances
export function createModels(ctx) {
  const Q = ctx.quality?.tier || {};
  const lambert = !!Q.lambert;
  const shadows = !!Q.shadows;
  const holder = new THREE.Group();
  holder.name = 'arena-monster-templates';
  holder.position.set(0, -60, 0);
  holder.visible = false; // the boot prewarm still compiles hidden objects
  ctx.scene.add(holder);

  const templates = {};
  /** Every monster material is transparent from the start (fade without a shader recompile). */
  function prepMaterial(m) {
    m.transparent = true;
    m.opacity = 1;
    m.forceSinglePass = true;
    m.needsUpdate = true;
    return m;
  }
  function prepTemplate(group) {
    group.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = shadows;
      o.receiveShadow = false;
      o.material = Array.isArray(o.material) ? o.material.map(prepMaterial) : prepMaterial(o.material);
    });
  }

  // ---------------------------------------------------------------- GLB → one baked mesh per joint
  // The Blender GLBs come with one mesh per material per node (15–31 draw calls a monster). Once, on the template:
  // every joint node's meshes are merged into ONE vertex-coloured mesh (texture colour sampled per vertex × base
  // colour) with a shared per-type material, plus ONE merged mesh for its glowing 'Emissive*' parts. ≤ 2 draws a joint.
  const texCache = new Map();
  const _tc = new THREE.Color(), _tm = new THREE.Matrix4(), _inv = new THREE.Matrix4();
  function texData(tex) {
    if (!tex || !tex.image) return null;
    if (texCache.has(tex)) return texCache.get(tex);
    let e = null;
    try {
      const img = tex.image;
      const w = img.width || img.videoWidth || 0, h = img.height || img.videoHeight || 0;
      if (w && h) {
        const k = Math.min(1, 48 / Math.max(w, h)); // a small copy: cheap + a slight blur for smooth vertex colours
        const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, W, H);
        const px = g.getImageData(0, 0, W, H).data;
        const lin = new Float32Array(W * H * 3);
        let r = 0, gg = 0, b = 0;
        for (let i = 0; i < W * H; i++) {
          _tc.setRGB(px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255, THREE.SRGBColorSpace);
          lin[i * 3] = _tc.r; lin[i * 3 + 1] = _tc.g; lin[i * 3 + 2] = _tc.b;
          r += _tc.r; gg += _tc.g; b += _tc.b;
        }
        const n = W * H;
        e = { W, H, lin, avg: [r / n, gg / n, b / n], flipY: !!tex.flipY };
      }
    } catch { e = null; }
    texCache.set(tex, e);
    return e;
  }
  function bakeColors(geo, mat, glow) {
    const n = geo.attributes.position.count;
    const out = new Float32Array(n * 3);
    if (glow) {
      // eyes stay over-bright (bloom makes them pop); big glowing surfaces (ghost body, crystals, embers) stay
      // under the bloom threshold (0.82) or a wraith turns into a white blob on medium/high
      const em = mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.01;
      _tc.copy(em ? mat.emissive : mat.color || _tc.setRGB(1, 1, 1));
      const eyes = /eye/i.test(mat.name || '');
      const peak = Math.max(_tc.r, _tc.g, _tc.b) || 1;
      _tc.multiplyScalar(eyes ? 1.7 / peak : 0.78 / peak);
      for (let i = 0; i < n; i++) { out[i * 3] = _tc.r; out[i * 3 + 1] = _tc.g; out[i * 3 + 2] = _tc.b; }
    } else {
      const base = mat.color || _tc.setRGB(1, 1, 1);
      const td = texData(mat.map);
      const uv = geo.attributes.uv;
      const vc = mat.vertexColors ? geo.attributes.color : null;
      for (let i = 0; i < n; i++) {
        let r = 1, g = 1, b = 1;
        if (td) {
          r = td.avg[0]; g = td.avg[1]; b = td.avg[2];
          if (uv) {
            let u = uv.getX(i), v = uv.getY(i);
            u -= Math.floor(u); v -= Math.floor(v);
            if (td.flipY) v = 1 - v;
            const x = Math.min(td.W - 1, Math.floor(u * td.W)), y = Math.min(td.H - 1, Math.floor(v * td.H));
            const o = (y * td.W + x) * 3;
            r += (td.lin[o] - r) * 0.6; g += (td.lin[o + 1] - g) * 0.6; b += (td.lin[o + 2] - b) * 0.6;
          }
        }
        if (vc) { r *= vc.getX(i); g *= vc.getY(i); b *= vc.getZ(i); }
        out[i * 3] = r * base.r; out[i * 3 + 1] = g * base.g; out[i * 3 + 2] = b * base.b;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  }
  function collapse(type, group) {
    const L = LOOK[type];
    const baseMat = new THREE.MeshLambertMaterial({ name: `Monster_${type}`, vertexColors: true, emissive: L.emissive });
    const glowMat = new THREE.MeshBasicMaterial({ name: `Emissive_${type}`, vertexColors: true, toneMapped: false });
    group.updateMatrixWorld(true);
    const joints = new Set();
    for (const n of PARTS[type]) { const j = group.getObjectByName(n); if (j) joints.add(j); }
    const ownerOf = (o) => { for (let j = o; j && j !== group; j = j.parent) if (joints.has(j)) return j; return null; };
    const worldOf = (j) => (j ? j.matrixWorld : group.matrixWorld);
    // rebuild the joint hierarchy as plain groups (transform relative to the nearest joint above)
    const root = new THREE.Group();
    root.name = `monster_${type}_baked`;
    const made = new Map();
    group.traverse((o) => {
      if (!joints.has(o)) return;
      const pj = ownerOf(o.parent);
      _tm.copy(_inv.copy(worldOf(pj)).invert()).multiply(o.matrixWorld);
      const g = new THREE.Group();
      g.name = o.name;
      _tm.decompose(g.position, g.quaternion, g.scale);
      (pj ? made.get(pj) : root).add(g);
      made.set(o, g);
    });
    // bucket every mesh into its joint (base / glow), geometry moved into that joint's space
    const buckets = new Map();
    group.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const glow = /^Emissive/i.test(mat?.name || '');
      const j = ownerOf(o);
      const geo = o.geometry.clone();
      bakeColors(geo, mat || {}, glow);
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') geo.deleteAttribute(k);
      geo.morphAttributes = {};
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.applyMatrix4(_tm.copy(_inv.copy(worldOf(j)).invert()).multiply(o.matrixWorld));
      const key = j || group;
      if (!buckets.has(key)) buckets.set(key, { base: [], glow: [] });
      buckets.get(key)[glow ? 'glow' : 'base'].push(geo);
    });
    for (const [key, b] of buckets) {
      const parent = key === group ? root : made.get(key);
      for (const [list, mat, suffix] of [[b.base, baseMat, ''], [b.glow, glowMat, '_glow']]) {
        if (!list.length) continue;
        const indexed = list.every((g) => g.index);
        const geos = indexed ? list : list.map((g) => (g.index ? g.toNonIndexed() : g));
        const merged = mergeGeometries(geos);
        for (const g of list) g.dispose();
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = `${parent.name}${suffix}_mesh`;
        parent.add(mesh);
      }
    }
    group.clear();
    group.add(root);
  }

  for (const type of Object.keys(LOOK)) {
    const L = LOOK[type];
    const M = lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
    const mat = new M({ name: `Monster_${type}`, vertexColors: true, flatShading: true, emissive: L.emissive });
    if (!lambert) { mat.roughness = L.roughness; mat.metalness = 0; }
    const glow = new THREE.MeshBasicMaterial({ name: 'Emissive_Eyes', color: new THREE.Color(L.glow).multiplyScalar(1.6), toneMapped: false });
    const group = new THREE.Group();
    group.name = `monster_${type}`;
    group.add(L.build(mat, glow));
    prepTemplate(group);
    holder.add(group);
    templates[type] = { group, version: 0, glb: false };
  }

  // Blender GLBs (same part names) replace the procedural look when they exist
  const swaps = Object.keys(templates).map((type) => {
    const t = templates[type];
    return ctx.assets?.swapIn?.(`monster_${type}`, t.group).then((ok) => {
      if (!ok) return;
      collapse(type, t.group);
      prepTemplate(t.group);
      t.glb = true;
      t.version++;
      try { if (ctx.precompile) ctx.precompile(t.group, ctx.scene); else ctx.renderer.compile(t.group, ctx.camera, ctx.scene); } catch { /* compiled lazily on first draw */ }
    }).catch((err) => console.warn(`[arena] monster_${type} swap failed`, err));
  });
  const ready = Promise.all(swaps);

  /** A fresh instance: clone of the template + its own material copies + part lookups + rest pose. */
  function instantiate(type) {
    const t = templates[type];
    const model = t.group.clone(true);
    model.position.set(0, 0, 0);
    model.visible = true;
    const mats = [];
    const own = new Map();
    const conv = (m) => {
      let c = own.get(m);
      if (!c) {
        c = m.clone();
        own.set(m, c);
        const glowy = /^Emissive_/i.test(c.name || '') || c.isMeshBasicMaterial;
        mats.push({ m: c, glow: glowy, color: c.color ? c.color.clone() : null, emissive: c.emissive ? c.emissive.clone() : null, ei: c.emissiveIntensity ?? 1 });
      }
      return c;
    };
    model.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material); });
    const parts = {};
    const rest = {};
    for (const n of PARTS[type]) {
      const p = model.getObjectByName(n) || null;
      parts[n] = p;
      if (p) rest[n] = { px: p.position.x, py: p.position.y, pz: p.position.z, rx: p.rotation.x, ry: p.rotation.y, rz: p.rotation.z };
    }
    // GLB parts may be siblings of the body instead of children: those get the body's bob added by hand
    const follow = [];
    if (parts.body) {
      for (const n of PARTS[type]) {
        if (n === 'body' || !parts[n] || n.startsWith('leg')) continue;
        let o = parts[n].parent, inside = false;
        while (o) { if (o === parts.body) { inside = true; break; } o = o.parent; }
        if (!inside) follow.push(n);
      }
    }
    return { model, parts, rest, follow, mats, version: t.version, glb: t.glb };
  }

  return {
    ready,
    instantiate,
    version: (type) => templates[type].version,
    isGlb: (type) => templates[type].glb,
    templates,
  };
}
