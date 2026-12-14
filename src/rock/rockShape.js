// BEDROCK VAULT — procedural rock geometry. OWNER: agent 2 (rock & rewards).
//
// generateRock(L, seed) builds one layer's giant rock as an indexed BufferGeometry in "rock space"
// (origin = floor center of the rock, +y up) plus the metadata the rest of the rock module needs:
//   geometry attributes: position, aAO (crevice occlusion), aVein (signed distance to the 4 vein surfaces),
//                        aSplit (signed distance to the future split surface), aFresh (freshly chipped rock),
//                        aCap (1 on the cut face of a split half)
//   veins[]      { normal, offset, crystals: [{ position, normal, scale }] }
//   radiusProfile(y)  max horizontal radius of the rock at height y (collider / rise sizing)
//   cutX(y, z)   the jagged split surface (x as a function of y, z)
//   style        'strata' | 'blocky' | 'columnar' | 'crystal'
//   spikes       crystal spikes for the core (array of { position, dir, length, radius })
// splitGeometry(geo, cutX, side) turns a (possibly dented) rock into a closed half by projecting the
// other side onto the jagged cut — the projected triangles become the cap.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

export function mulberry32(a) {
  return function rand() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STYLE_BY_LAYER = ['strata', 'blocky', 'columnar', 'crystal'];
/** Vein crust by rock rarity: extra crystal sites per vein and a size bump. */
const RARITY_CRUST = { rare: { extra: 2, scale: 1.08 }, epic: { extra: 4, scale: 1.16 }, legendary: { extra: 6, scale: 1.26 } };
export const STYLE_INDEX = { strata: 0, blocky: 1, columnar: 2, crystal: 3 };

/** Layer → visual style (tier 2+ repeat the styles with new seeds). */
/** Icosphere subdivision per style — set from the graphics tier (ctx.quality) by rock.js. */
export const ROCK_DETAIL = { rock: 46, crystal: 34 };

export function styleFor(L) { return L.style || (L.isCore ? 'crystal' : STYLE_BY_LAYER[L.index % 3]); }

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const sphereCache = new Map();
/** Merged unit icosphere, built once per detail level and cloned per layer. */
function baseSphere(detail) {
  if (!sphereCache.has(detail)) {
    let g = new THREE.IcosahedronGeometry(1, detail);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    g = mergeVertices(g, 1e-6);
    sphereCache.set(detail, g);
  }
  return sphereCache.get(detail).clone();
}

/** Synchronous build (runs the job to completion). */
export function generateRock(L, seed) {
  const it = generateRockJob(L, seed);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

/** Time-sliceable build: a generator that yields every few thousand vertices; returns the rock data. */
export function* generateRockJob(L, seed) {
  const rnd = mulberry32(seed);
  const sx = new SimplexNoise({ random: rnd });
  const style = styleFor(L);
  const R = L.radius, H = L.height;
  const yc = H * 0.43, ry = H * 0.57;
  const yBottom = -0.32;

  const geo = baseSphere(style === 'crystal' ? ROCK_DETAIL.crystal : ROCK_DETAIL.rock);
  yield;
  const pos = geo.attributes.position;
  const n = pos.count;
  const P = pos.array;

  const fbm = (x, y, z, oct = 3) => {
    let a = 0, amp = 1, f = 1, norm = 0;
    for (let o = 0; o < oct; o++) { a += amp * sx.noise3d(x * f, y * f, z * f); norm += amp; amp *= 0.5; f *= 2.03; }
    return a / norm;
  };

  // ---------------------------------------------------------------- plane cuts (facets)
  const cuts = [];
  const support = (nx, ny, nz) => Math.sqrt((R * nx) ** 2 + (ry * ny) ** 2 + (R * nz) ** 2);
  const addCut = (nx, ny, nz, depth, hard = 1) => {
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    cuts.push({ nx, ny, nz, k: support(nx, ny, nz) * (1 - depth), hard });
  };
  if (style === 'strata') {
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + rnd() * 0.5; addCut(Math.cos(a), (rnd() - 0.35) * 0.7, Math.sin(a), 0.09 + rnd() * 0.13, 0.95); }
    addCut(0.18, 1, -0.1, 0.12, 1); // tilted mesa top
    addCut(-0.5, 0.8, 0.3, 0.1, 1);
  } else if (style === 'blocky') {
    for (let i = 0; i < 17; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      addCut(Math.cos(a) * s, u * 0.8 + 0.15, Math.sin(a) * s, 0.06 + rnd() * 0.11, 1);
    }
  } else if (style === 'columnar') {
    const sides = 7;
    for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2 + rnd() * 0.3; addCut(Math.cos(a), (rnd() - 0.5) * 0.1, Math.sin(a), 0.1 + rnd() * 0.07, 1); }
    addCut(0.3, 1, 0.2, 0.06, 1);
  } else { // crystal gem
    for (let i = 0; i < 30; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      addCut(Math.cos(a) * s, u, Math.sin(a) * s, 0.05 + rnd() * 0.1, 1);
    }
  }

  // columnar basalt: jittered hex-ish columns in xz, each with its own top height
  const colCell = 1.15;
  const colOut = { top: 0, h: 0 };
  const colAt = (x, z) => {
    const gx = Math.floor(x / colCell), gz = Math.floor(z / colCell);
    let best = 1e9, bh = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const cx = gx + i, cz = gz + j;
      const h1 = hash2(cx, cz, seed), h2 = hash2(cz + 17, cx - 9, seed);
      const px = (cx + 0.15 + 0.7 * h1 + (cz & 1) * 0.5) * colCell, pz = (cz + 0.15 + 0.7 * h2) * colCell;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) { best = d; bh = hash2(cx * 3 + 1, cz * 7 - 2, seed); }
    }
    const rr = Math.hypot(x, z) / R;
    colOut.top = H * (1.0 - 0.3 * rr * rr) - bh * 0.8;
    colOut.h = bh;
    return colOut;
  };

  // ---------------------------------------------------------------- shape every vertex
  const lumpA = style === 'crystal' ? 0.04 : 0.11;
  const leanX = (rnd() - 0.5) * 0.14, leanZ = -0.04 - rnd() * 0.05;
  const strataTilt = (rnd() - 0.5) * 0.25;
  for (let i = 0; i < n; i++) {
    if ((i & 1023) === 1023) yield;
    const dx = P[i * 3], dy = P[i * 3 + 1], dz = P[i * 3 + 2];
    // superellipsoid-ish profile: squarer, heavier base, rounded top
    const yn = dy;
    const pw = yn < 0 ? 3.1 : 2.25;
    const f = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(yn), pw)), 1 / pw);
    const hl = Math.hypot(dx, dz);
    const hk = hl > 1e-6 ? f / hl : 0;
    const lump = 1 + lumpA * fbm(dx * 1.25 + 3.1, dy * 1.25, dz * 1.25 - 1.7, 3);
    let x = dx * hk * R * lump, z = dz * hk * R * lump;
    let y = yc + yn * ry * (1 + lumpA * 0.6 * sx.noise3d(dx * 0.9, dy * 0.9 + 5, dz * 0.9));

    // facets
    for (const c of cuts) {
      const s = x * c.nx + (y - yc) * c.ny + z * c.nz - c.k;
      if (s > 0) { const m = s * c.hard; x -= c.nx * m; y -= c.ny * m; z -= c.nz * m; }
    }

    if (style === 'strata') {
      // sedimentary ledges: horizontal bands that step in and out
      const t = ((y + x * strataTilt) / 0.74 + 0.55 * fbm(x * 0.22, y * 0.08, z * 0.22, 2)) * Math.PI * 2;
      const amp = Math.max(0, 0.15 + 1.1 * sx.noise3d(x * 0.3 + 9, y * 0.2, z * 0.3));
      const ledge = amp * (0.02 * Math.sin(t) + 0.011 * Math.sin(2.03 * t + 1.1) + 0.006 * Math.sin(3.1 * t + 0.4));
      const hr = Math.hypot(x, z);
      if (hr > 0.5) { const k = 1 + ledge * smooth(0.1, 1.0, y) * smooth(H, H - 0.9, y); x *= k; z *= k; }
    } else if (style === 'columnar') {
      // each column protrudes by its own amount → stepped vertical prisms; flat stepped tops
      const c = colAt(x * 0.93, z * 0.93);
      if (y > c.top) y = c.top + (y - c.top) * 0.04;
      const k = 1 + (c.h - 0.5) * 0.085 * smooth(-0.2, 0.6, y);
      x *= k; z *= k;
    }

    // lean the mass a little (rocks are never upright cylinders)
    if (style !== 'crystal') { const ly = Math.max(0, y) / H; x += leanX * ly * R; z += leanZ * ly * R; }

    // buried flat bottom
    if (y < yBottom) y = yBottom;

    // surface roughness
    if (style !== 'crystal') {
      const r1 = 0.05 * sx.noise3d(x * 0.9, y * 0.9, z * 0.9) + 0.014 * sx.noise3d(x * 2.6 + 7, y * 2.6, z * 2.6) + 0.004 * sx.noise3d(x * 6, y * 6, z * 6 + 3);
      const hr = Math.hypot(x, z) || 1;
      const up = y > H - 1 ? 0.6 : 0;
      x += (x / hr) * r1; z += (z / hr) * r1; y += r1 * up;
    }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
  }
  pos.needsUpdate = true;
  yield;
  geo.computeVertexNormals();
  yield;
  const N = geo.attributes.normal.array;

  // ---------------------------------------------------------------- adjacency → crevice AO
  const idx = geo.index.array;
  const sum = new Float32Array(n * 3), cnt = new Uint16Array(n);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    addN(a, b); addN(a, c); addN(b, a); addN(b, c); addN(c, a); addN(c, b);
  }
  function addN(i, j) { sum[i * 3] += P[j * 3]; sum[i * 3 + 1] += P[j * 3 + 1]; sum[i * 3 + 2] += P[j * 3 + 2]; cnt[i]++; }
  yield;
  let cav = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = cnt[i] || 1;
    const lx = sum[i * 3] / k - P[i * 3], ly = sum[i * 3 + 1] / k - P[i * 3 + 1], lz = sum[i * 3 + 2] / k - P[i * 3 + 2];
    cav[i] = (lx * N[i * 3] + ly * N[i * 3 + 1] + lz * N[i * 3 + 2]) * 12; // >0 concave
  }
  // blur the cavity over the mesh twice (wider, softer crevices)
  for (let pass = 0; pass < 3; pass++) {
    yield;
    const nb = new Float32Array(n), nc = new Uint16Array(n);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      nb[a] += cav[b] + cav[c]; nb[b] += cav[a] + cav[c]; nb[c] += cav[a] + cav[b];
      nc[a] += 2; nc[b] += 2; nc[c] += 2;
    }
    for (let i = 0; i < n; i++) nb[i] = (cav[i] + nb[i] / Math.max(1, nc[i])) * 0.5 + cav[i] * 0.15;
    cav = nb;
  }
  const ao = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const y = P[i * 3 + 1];
    let a = 1 - Math.min(0.75, Math.max(-0.25, cav[i] * 1.6));
    a *= 0.42 + 0.58 * smooth(-0.3, 1.4, y);           // ground contact
    a *= 0.85 + 0.15 * Math.max(0, N[i * 3 + 1]);        // up-facing catches more light
    if (N[i * 3 + 1] < -0.3) a *= 0.8;                   // undersides
    ao[i] = Math.max(0.12, Math.min(1.25, a));
  }
  geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));

  // ---------------------------------------------------------------- veins
  // Each vein is a warped plane through the rock, anchored at a point on the front face so every vein
  // crosses the side the player sees first. Index order = shatter order (lowest, most reachable first).
  const anchors = [
    { x: -1.2, y: 1.15, tilt: 0.22 },
    { x: 2.75, y: 2.3, tilt: -1.18 },
    { x: 0.6, y: 3.9, tilt: -0.3 },
    { x: -2.85, y: 2.6, tilt: 1.25 },
  ];
  const veins = anchors.map((a, i) => {
    const tilt = a.tilt + (rnd() - 0.5) * 0.3;
    const tw = (rnd() - 0.5) * 0.35;
    let nx = Math.sin(tilt), ny = Math.cos(tilt), nz = tw;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const ax = a.x * (R / 5) + (rnd() - 0.5) * 0.5, ay = a.y * (H / 7.2) + (rnd() - 0.5) * 0.3, az = R * 0.85;
    return { nx, ny, nz, o: ax * nx + ay * ny + az * nz, warp: 0.26 + rnd() * 0.14, wf: 0.3 + rnd() * 0.12, ph: i * 13.7 + rnd() * 5, crystals: [] };
  });
  const veinDist = (v, x, y, z) => x * v.nx + y * v.ny + z * v.nz - v.o + v.warp * fbm(x * v.wf + v.ph, y * v.wf, z * v.wf - v.ph, 2);
  const aVein = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    if ((i & 2047) === 2047) yield;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let v = 0; v < 4; v++) aVein[i * 4 + v] = veinDist(veins[v], x, y, z);
  }
  geo.setAttribute('aVein', new THREE.BufferAttribute(aVein, 4));

  // crystals embedded along each vein (front-weighted)
  for (let v = 0; v < 4; v++) {
    yield;
    const cands = [];
    for (let i = 0; i < n; i++) {
      const y = P[i * 3 + 1];
      if (Math.abs(aVein[i * 4 + v]) > 0.05 || y < 0.35 || y > H - 0.35) continue;
      if (N[i * 3 + 1] < -0.35) continue;
      const front = P[i * 3 + 2] / R; // -1 back .. 1 front
      if (rnd() > 0.35 + 0.65 * smooth(-0.6, 0.5, front)) continue;
      cands.push(i);
    }
    shuffle(cands, rnd);
    // rarer rocks: a thicker crust of bigger crystals along every vein (purely visual)
    const want = (style === 'crystal' ? 12 : 14) + (RARITY_CRUST[L.rockRarity]?.extra || 0);
    const picked = [];
    for (const i of cands) {
      if (picked.length >= want) break;
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (picked.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 < 0.5 * 0.5)) continue;
      picked.push({ x, y, z, i });
    }
    const vn = new THREE.Vector3(veins[v].nx, veins[v].ny, veins[v].nz);
    for (const p of picked) {
      const nrm = new THREE.Vector3(N[p.i * 3], N[p.i * 3 + 1], N[p.i * 3 + 2]).normalize();
      const along = new THREE.Vector3().crossVectors(nrm, vn).normalize(); // direction the seam runs
      const count = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < count; k++) {
        // crystals grow out of the seam, leaning along it (a crystal crust, not spikes)
        const lean = (rnd() - 0.5) * 2.2;
        const dir = nrm.clone().multiplyScalar(0.9).addScaledVector(along, lean).addScaledVector(vn, (rnd() - 0.5) * 0.5).normalize();
        const off = along.clone().multiplyScalar((rnd() - 0.5) * 0.3);
        veins[v].crystals.push({
          position: new THREE.Vector3(p.x, p.y, p.z).add(off).addScaledVector(dir, -0.05),
          dir, scale: ((k === 0 ? 0.75 : 0.4) + rnd() * 0.45) * (RARITY_CRUST[L.rockRarity]?.scale || 1), spin: rnd() * Math.PI,
        });
      }
    }
  }

  // ---------------------------------------------------------------- split surface (baked so the
  // intact rock can show the main fracture forming along exactly where it will break)
  const cutSeed = rnd() * 100;
  const cutX = (y, z) => {
    const zig = Math.abs(((y * 0.85 + z * 0.55 + sx.noise3d(y * 0.3, z * 0.3, cutSeed) * 0.8) % 2 + 2) % 2 - 1) - 0.5; // triangle wave
    return 0.24 * sx.noise3d(y * 0.32, z * 0.32, cutSeed + 3) + 0.16 * zig + 0.05 * sx.noise3d(y * 2.1, z * 2.1, cutSeed + 9);
  };
  const aSplit = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if ((i & 4095) === 4095) yield;
    aSplit[i] = P[i * 3] - cutX(P[i * 3 + 1], P[i * 3 + 2]);
  }
  geo.setAttribute('aSplit', new THREE.BufferAttribute(aSplit, 1));
  geo.setAttribute('aFresh', new THREE.BufferAttribute(new Float32Array(n), 1));
  geo.setAttribute('aCap', new THREE.BufferAttribute(new Float32Array(n), 1));

  // ---------------------------------------------------------------- radius profile (by height band)
  const bands = 48, y0 = yBottom, y1 = H + 0.4;
  const prof = new Float32Array(bands);
  for (let i = 0; i < n; i++) {
    const y = P[i * 3 + 1];
    const b = Math.min(bands - 1, Math.max(0, Math.floor(((y - y0) / (y1 - y0)) * bands)));
    const r = Math.hypot(P[i * 3], P[i * 3 + 2]);
    if (r > prof[b]) prof[b] = r;
  }
  for (let b = 1; b < bands; b++) if (prof[b] === 0) prof[b] = prof[b - 1];
  const radiusProfile = (y) => {
    const t = ((y - y0) / (y1 - y0)) * bands - 0.5;
    if (t <= 0) return prof[0];
    if (t >= bands - 1) return y > y1 ? 0 : prof[bands - 1];
    const b = Math.floor(t), f = t - b;
    return prof[b] * (1 - f) + prof[b + 1] * f;
  };
  let maxR = 0;
  for (let b = 0; b < bands; b++) maxR = Math.max(maxR, prof[b]);
  let bodyR = 0; // collider: widest part the player's body can touch
  for (let y = 0; y <= 2.0; y += 0.1) bodyR = Math.max(bodyR, radiusProfile(y));

  // ---------------------------------------------------------------- crystal spikes (core only)
  const spikes = [];
  if (style === 'crystal') {
    let tries = 0;
    while (spikes.length < 15 && tries++ < 400) {
      const i = Math.floor(rnd() * n);
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (y < 1.2) continue;
      const az = Math.atan2(x, z); // 0 = front
      if (Math.abs(az) < 1.0 && y < 3.6) continue; // keep the swing face clear
      if (spikes.some((s) => s.position.distanceToSquared(new THREE.Vector3(x, y, z)) < 1.6 * 1.6)) continue;
      const out = new THREE.Vector3(x, (y - yc) * 0.9, z).normalize();
      const dir = out.add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.6, rnd() - 0.5).multiplyScalar(0.7)).normalize();
      spikes.push({ position: new THREE.Vector3(x, y, z), dir, length: 1.1 + rnd() * 1.6, radius: 0.26 + rnd() * 0.3, spin: rnd() * 6 });
    }
  }

  yield;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  yield;
  return { geometry: geo, veins, cutX, style, radiusProfile, maxR, bodyR, spikes, yc, height: H, radius: R, yBottom, vertexFaces: vertexFaces(geo) };
}

/** Make one closed half: vertices on the other side of the jagged cut are projected onto it (→ the cap). */
export function splitGeometry(src, cutX, side) {
  const g = src.clone();
  const P = g.attributes.position.array;
  const cap = g.attributes.aCap.array;
  const n = g.attributes.position.count;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const c = cutX(y, z);
    if (side * (x - c) < 0) { P[i * 3] = c; cap[i] = 1; } else cap[i] = 0;
  }
  g.attributes.position.needsUpdate = true;
  g.attributes.aCap.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** A hexagonal crystal prism with a pointed tip, base at the origin, pointing +Y (length 1, radius 1). */
export function crystalGeometry(sides = 6, tip = 0.32) {
  const g = new THREE.CylinderGeometry(1, 1, 1, sides, 2, false);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > 0.49) { p.setX(i, p.getX(i) * 0.16); p.setZ(i, p.getZ(i) * 0.16); p.setY(i, 0.5 + tip); }
    else if (y > -0.01) { p.setY(i, 0.28); }
    else { p.setX(i, p.getX(i) * 0.84); p.setZ(i, p.getZ(i) * 0.84); }
  }
  g.translate(0, 0.5, 0);
  g.scale(1, 1 / (1 + tip), 1);
  g.computeVertexNormals();
  return g;
}

/** CSR map vertex → incident triangle indices (for incremental normal updates after dents). */
export function vertexFaces(geo) {
  const idx = geo.index.array;
  const n = geo.attributes.position.count;
  const off = new Uint32Array(n + 1);
  for (let k = 0; k < idx.length; k++) off[idx[k] + 1]++;
  for (let i = 0; i < n; i++) off[i + 1] += off[i];
  const fill = off.slice(0, n);
  const faces = new Uint32Array(idx.length);
  for (let k = 0; k < idx.length; k++) faces[fill[idx[k]]++] = (k / 3) | 0;
  return { off, faces };
}

/** Recompute smooth normals for every vertex touching a face that touches one of `verts`. */
export function refreshNormals(geo, vf, verts) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.index.array;
  const affected = new Set();
  for (const v of verts) for (let k = vf.off[v]; k < vf.off[v + 1]; k++) { const f = vf.faces[k]; affected.add(I[f * 3]); affected.add(I[f * 3 + 1]); affected.add(I[f * 3 + 2]); }
  for (const v of affected) {
    let nx = 0, ny = 0, nz = 0;
    for (let k = vf.off[v]; k < vf.off[v + 1]; k++) {
      const f = vf.faces[k];
      const a = I[f * 3] * 3, b = I[f * 3 + 1] * 3, c = I[f * 3 + 2] * 3;
      const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2];
      const e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
      nx += e1y * e2z - e1z * e2y; ny += e1z * e2x - e1x * e2z; nz += e1x * e2y - e1y * e2x;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    N[v * 3] = nx / l; N[v * 3 + 1] = ny / l; N[v * 3 + 2] = nz / l;
  }
}
function hash2(i, j, seed) { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 0.0173) * 43758.5453; return s - Math.floor(s); }
function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
