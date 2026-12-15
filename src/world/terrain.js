// BEDROCK VAULT — cavern shell: strata walls + domed ceiling (one noise-displaced lathe), gravel floor,
// stalactites / stalagmites (instanced), rubble + boulders (instanced). OWNER: agent 5.

import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { LAYOUT, DECOR } from '../core/data.js';
import { rockTextures, gravelTextures, rng } from './tex.js';
import { M } from './mats.js';

const simplex = new SimplexNoise({ random: rng(1234) });
function fbm3(x, y, z, oct = 4) {
  let a = 1, f = 1, s = 0, t = 0;
  for (let i = 0; i < oct; i++) { s += simplex.noise3d(x * f, y * f, z * f) * a; t += a; a *= 0.5; f *= 2.03; }
  return s / t;
}

// profile of the cave shell (radius, height) from below the floor edge up the wall and across the ceiling
const PROFILE = [
  [17.4, -0.8], [16.9, 0.0], [17.0, 1.5], [17.2, 3.5], [16.9, 6.0], [16.0, 8.4], [14.2, 10.2],
  [11.5, 11.3], [8.0, 12.0], [4.0, 12.4], [0.0, 12.6],
];

/** Approximate ceiling height (before noise) at radius r. */
export function ceilingY(r) {
  for (let i = PROFILE.length - 1; i > 0; i--) {
    const [r0, y0] = PROFILE[i], [r1, y1] = PROFILE[i - 1];
    if (r >= r0 && r <= r1) return y0 + ((r - r0) / (r1 - r0)) * (y1 - y0);
  }
  return 12.6;
}

/** Approximate inner wall radius at height y (used to embed crystals / place props against the wall). */
export function wallRadiusAt(y, theta = 0) {
  let r = 16.9;
  for (let i = 1; i < 6; i++) { const [r0, y0] = PROFILE[i], [r1, y1] = PROFILE[i + 1]; if (y >= y0 && y <= y1) { r = r0 + ((y - y0) / (y1 - y0)) * (r1 - r0); break; } }
  return r - wallDisplacement(r * Math.sin(theta), y, r * Math.cos(theta), y);
}

function wallDisplacement(x, y, z, h) {
  const n = fbm3(x * 0.11, y * 0.11, z * 0.11, 4);
  const strata = Math.pow(((h * 0.62 + n * 0.9 + 10) % 1), 2.2);
  const wallW = THREE.MathUtils.smoothstep(h, -0.5, 1.0) * (1 - THREE.MathUtils.smoothstep(h, 8.5, 11));
  return n * 0.9 + strata * 0.45 * wallW + (fbm3(x * 0.5, y * 0.5, z * 0.5, 2)) * 0.18;
}

function buildShell(f = 1) {
  // resample the profile with Catmull-Rom for a smooth curve
  const curve = new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)));
  const SP = Math.max(24, Math.round(72 * f)), ST = Math.max(48, Math.round(176 * f));
  const prof = curve.getSpacedPoints(SP - 1);
  const pos = new Float32Array(SP * (ST + 1) * 3);
  const col = new Float32Array(SP * (ST + 1) * 3);
  const uv = new Float32Array(SP * (ST + 1) * 2);
  const strataCols = [new THREE.Color('#6d6157'), new THREE.Color('#4c433c'), new THREE.Color('#5d4e43'), new THREE.Color('#3f3833'), new THREE.Color('#6a5a4a')];
  const tmp = new THREE.Color();
  const rust = new THREE.Color('#7a4a30');
  const ceil = new THREE.Color('#2e2a2a');
  let k = 0;
  for (let j = 0; j < SP; j++) {
    const p = prof[j];
    // inward normal of the profile (toward the axis / downward on the ceiling)
    const p0 = prof[Math.max(0, j - 1)], p1 = prof[Math.min(SP - 1, j + 1)];
    const tx = p1.x - p0.x, ty = p1.y - p0.y;
    const tl = Math.hypot(tx, ty) || 1;
    let nr = ty / tl, ny = -tx / tl; // rotate tangent
    if (nr > 0) { nr = -nr; ny = -ny; }
    for (let i = 0; i <= ST; i++) {
      const th = (i / ST) * Math.PI * 2;
      const s = Math.sin(th), c = Math.cos(th);
      const bx = p.x * s, bz = p.x * c;
      const disp = p.x < 0.5 ? 0 : wallDisplacement(bx, p.y, bz, p.y);
      const rr = Math.max(0, p.x + nr * disp);
      const yy = p.y + ny * disp;
      pos[k * 3] = rr * s; pos[k * 3 + 1] = yy; pos[k * 3 + 2] = rr * c;
      // colours: strata bands + rust streaks + darker ceiling + contact darkening at the floor
      const band = Math.floor(p.y * 0.62 + fbm3(bx * 0.11, p.y * 0.11, bz * 0.11, 3) * 0.9 + 10);
      tmp.copy(strataCols[((band % strataCols.length) + strataCols.length) % strataCols.length]);
      const streak = Math.max(0, fbm3(bx * 0.3, p.y * 0.05, bz * 0.3, 3)) * 1.4;
      tmp.lerp(rust, Math.min(0.55, streak * streak));
      const ceilW = THREE.MathUtils.smoothstep(p.y, 8, 12);
      tmp.lerp(ceil, ceilW * 0.6);
      const jut = THREE.MathUtils.clamp(disp * 0.6 + 0.6, 0.35, 1.15);
      const floorAO = 0.55 + 0.45 * THREE.MathUtils.smoothstep(p.y, -0.2, 1.4);
      tmp.multiplyScalar(jut * floorAO);
      col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
      uv[k * 2] = (i / ST) * 56; uv[k * 2 + 1] = (j / SP) * 16;
      k++;
    }
  }
  const idx = [];
  for (let j = 0; j < SP - 1; j++) for (let i = 0; i < ST; i++) {
    const a = j * (ST + 1) + i, b = a + 1, c = a + ST + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const t = rockTextures();
  const mat = new THREE.MeshStandardMaterial({
    name: 'CaveWall', vertexColors: true, map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: t.roughnessMap, roughness: 1, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.name = 'cave-shell';
  return mesh;
}

function buildFloor(f = 1) {
  const R = 17.4;
  const rings = Math.max(14, Math.round(44 * f)), segs = Math.max(40, Math.round(140 * f));
  const pos = [], uv = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const dirt = new THREE.Color('#ffffff');
  for (let j = 0; j <= rings; j++) {
    const r = Math.pow(j / rings, 0.8) * R;
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const x = Math.sin(th) * r, z = Math.cos(th) * r;
      const y = floorY(x, z);
      pos.push(x, y, z);
      uv.push(x / 2.2, z / 2.2);
      // darker toward the walls, lighter worn ring where people walk, damp dark patches
      const worn = Math.exp(-Math.pow((r - 9) / 3.2, 2)) * 0.18;
      const damp = Math.max(0, fbm3(x * 0.12, 5, z * 0.12, 3)) * 0.7;
      const around = 1 - 0.45 * THREE.MathUtils.smoothstep(r, 12, 16.5);
      const v = (0.82 + worn - damp * 0.4) * around;
      tmp.copy(dirt).multiplyScalar(v);
      col.push(tmp.r, tmp.g * 0.98, tmp.b * 0.95);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) {
    const a = j * (segs + 1) + i, b = a + 1, c = a + segs + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const t = gravelTextures();
  const mat = new THREE.MeshStandardMaterial({ name: 'CaveFloor', map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.93, vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'cave-floor';
  return mesh;
}

/** Floor height at (x, z): flat in the walkable area, rising into a rubble slope at the walls. */
export function floorY(x, z) {
  const r = Math.hypot(x, z);
  let y = fbm3(x * 0.25, 0, z * 0.25, 3) * 0.03;
  const edge = THREE.MathUtils.smoothstep(r, LAYOUT.walkRadius + 0.2, 17.4);
  return y + edge * (0.9 + fbm3(x * 0.3, 1, z * 0.3, 3) * 0.6);
}

/** Ceiling height at (x, z) including the noise displacement. */
export function ceilingAt(x, z) {
  const r = Math.hypot(x, z);
  const cy = ceilingY(r);
  return cy - wallDisplacement(x, cy, z, cy);
}

/** Noise-jittered open cone: base ring at y = 0, tip at y = -1, unit radius. */
function spikeGeometry(seed) {
  const g = new THREE.ConeGeometry(1, 1, 8, 6, true);
  g.rotateX(Math.PI);
  g.translate(0, -0.5, 0);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm3(v.x * 1.3 + seed, v.y * 3, v.z * 1.3, 2);
    const k = (1 + n * 0.35) * (1 + 0.1 * Math.sin(v.y * 17 + seed));
    p.setXYZ(i, v.x * k, v.y, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function buildTerrain(ctx) {
  const group = new THREE.Group();
  group.name = 'terrain';
  const Q = ctx.quality?.tier || {};
  const shell = buildShell(Q.geoScale ?? 1);
  const floor = buildFloor(Q.geoScale ?? 1);
  group.add(shell, floor);

  const rand = rng(99);
  const stoneMat = M.boulder().clone();
  stoneMat.name = 'Dripstone';
  stoneMat.color.set('#5a5048');
  stoneMat.flatShading = false;
  stoneMat.roughness = 0.75;

  // ---- stalactites (ceiling)
  const stalGeo = spikeGeometry(3.1);
  const NS = Math.round(90 * (Q.rubble ?? 1));
  const stal = new THREE.InstancedMesh(stalGeo, stoneMat, NS);
  const tips = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  for (let i = 0; i < NS; i++) {
    const r = 2.5 + Math.sqrt(rand()) * 12.2;
    const th = rand() * Math.PI * 2;
    const x = Math.sin(th) * r, z = Math.cos(th) * r;
    const big = rand() < 0.2;
    const rad = big ? 0.35 + rand() * 0.45 : 0.08 + rand() * 0.25;
    const len = rad * (3 + rand() * 4) * (big ? 1.2 : 1);
    const y = ceilingAt(x, z) + 0.3;
    p.set(x, y, z);
    e.set((rand() - 0.5) * 0.15, rand() * 6.28, (rand() - 0.5) * 0.15);
    q.setFromEuler(e);
    s.set(rad, len, rad);
    m4.compose(p, q, s);
    stal.setMatrixAt(i, m4);
    tips.push(new THREE.Vector3(x, y - len, z));
  }
  stal.instanceMatrix.needsUpdate = true;
  stal.name = 'stalactites';
  group.add(stal);

  // ---- stalagmites (floor, outside the walkable radius)
  const NG = Math.round(34 * (Q.rubble ?? 1));
  const stagGeo = stalGeo.clone();
  stagGeo.rotateX(Math.PI); // tip up, base at y = 0
  const stag = new THREE.InstancedMesh(stagGeo, stoneMat, NG);
  for (let i = 0; i < NG; i++) {
    const th = rand() * Math.PI * 2;
    const r = LAYOUT.walkRadius + 0.7 + rand() * 1.6;
    const rad = 0.18 + rand() * 0.5;
    const gx = Math.sin(th) * r, gz = Math.cos(th) * r;
    p.set(gx, floorY(gx, gz) - 0.1, gz);
    q.setFromEuler(e.set((rand() - 0.5) * 0.2, rand() * 6.28, (rand() - 0.5) * 0.2));
    s.set(rad, rad * (2 + rand() * 4), rad);
    stag.setMatrixAt(i, m4.compose(p, q, s));
  }
  stag.instanceMatrix.needsUpdate = true;
  stag.castShadow = false;
  group.add(stag);

  // ---- rubble (small, scattered over the floor, avoiding pads / stations / the rock / the chest lane)
  const rubGeo = new THREE.IcosahedronGeometry(1, 1);
  {
    const pp = rubGeo.attributes.position; const v = new THREE.Vector3();
    for (let i = 0; i < pp.count; i++) {
      v.fromBufferAttribute(pp, i);
      const k = 1 + fbm3(v.x * 1.7, v.y * 1.7, v.z * 1.7, 2) * 0.45;
      pp.setXYZ(i, v.x * k, v.y * k * 0.62, v.z * k);
    }
    rubGeo.computeVertexNormals();
  }
  const keepClear = [
    { x: 0, z: 0, r: 5.9 }, { x: 0, z: 11.5, r: 1.5 },
    { x: LAYOUT.forge.x, z: LAYOUT.forge.z, r: 2.6 }, { x: LAYOUT.shop.x, z: LAYOUT.shop.z, r: 2.6 },
    { x: LAYOUT.fuser.x, z: LAYOUT.fuser.z, r: 1.7 }, { x: LAYOUT.workshop.x, z: LAYOUT.workshop.z, r: 1.7 },
    { x: 14.05, z: 0, r: 1.6 }, // the Mine Lift's bucket elevator (src/world/oreLift.js)
    { x: LAYOUT.pond.x, z: LAYOUT.pond.z, r: 3.0 }, // Glimmer Pond (src/world/fishing.js)
    { x: LAYOUT.buildBoard.x, z: LAYOUT.buildBoard.z, r: 1.5 }, // Larry's Build Board (src/world/buildBoard.js)
    { x: 3.3, z: 12.8, r: 1.2 },  // the seasonal tree (src/world/holiday.js)
    ...DECOR.filter((d) => d.spots).flatMap((d) => d.spots.map((s) => ({ x: Math.sin(s.angle * Math.PI / 180) * s.r, z: Math.cos(s.angle * Math.PI / 180) * s.r, r: 1.0 + (d.collide || 0.5) * (d.scale || 1) }))), // Mine Decor
    ...LAYOUT.pads.map((pd) => ({ x: pd.x, z: pd.z, r: LAYOUT.padRadius + 0.5 })),
  ];
  const clear = (x, z, pad = 0) => keepClear.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + pad);
  const NR = Math.round(420 * (Q.rubble ?? 1));
  const rubMat = M.boulder().clone(); rubMat.flatShading = false; rubMat.color.set('#ffffff'); rubMat.roughness = 0.9;
  const rub = new THREE.InstancedMesh(rubGeo, rubMat, NR);
  const rcol = new THREE.Color();
  let n = 0;
  for (let tries = 0; n < NR && tries < 4000; tries++) {
    const edgeBias = rand() < 0.55;
    const r = edgeBias ? 12.5 + rand() * 4 : 5.5 + rand() * 9;
    const th = rand() * Math.PI * 2;
    const x = Math.sin(th) * r, z = Math.cos(th) * r;
    if (!clear(x, z)) continue;
    const big = r > LAYOUT.walkRadius + 0.3 ? rand() < 0.5 : false;
    const sz = big ? 0.25 + rand() * 0.6 : 0.03 + Math.pow(rand(), 2.5) * 0.16;
    p.set(x, floorY(x, z) + sz * 0.25, z);
    q.setFromEuler(e.set(rand() * 6, rand() * 6, rand() * 6));
    s.set(sz, sz, sz);
    rub.setMatrixAt(n, m4.compose(p, q, s));
    rub.setColorAt(n, rcol.setHSL(0.06 + rand() * 0.03, 0.16, 0.2 + rand() * 0.16, THREE.SRGBColorSpace));
    n++;
  }
  rub.count = n;
  rub.instanceMatrix.needsUpdate = true;
  if (rub.instanceColor) rub.instanceColor.needsUpdate = true;
  rub.receiveShadow = true;
  rub.name = 'rubble';
  group.add(rub);

  ctx.scene.add(group);
  return { group, shell, floor, stalactiteTips: tips, keepClear };
}
