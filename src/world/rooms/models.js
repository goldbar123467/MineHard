// BEDROCK VAULT — procedural room props (fallbacks for the Blender GLBs in docs/MODELS.md, same origin / size /
// front +Z): tunnel_arch, brazier, spawn_hole, arena_pillar, arena_barricade, gem_workbench, gem_crate, market_stall,
// gem_display — plus room dressing that has no GLB (signs, conveyor, pipes, lamp hoods, bunting, rugs, banners…).
// Every builder returns a THREE.Group; geometry is merged per material and cached so repeats are cheap.
// OWNER: rooms agent.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { merge } from '../props.js';
import { M } from '../mats.js';
import { rng, softSprite } from '../tex.js';
import { flameMaterial } from '../shaders.js';
import { GEMS } from '../../core/data.js';
import { stripeTexture, rugTexture, bannerTexture } from './textures.js';

const geoCache = new Map();
const cg = (k, fn) => { if (!geoCache.has(k)) geoCache.set(k, fn()); return geoCache.get(k); };
export const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
export const TS = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
export function mesh(geo, mat, cast = true, receive = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; }

/** Lumpy low-poly rock (dodecahedron / icosahedron with jittered vertices). */
export function lumpGeo(seed, r = 1, detail = 0, squash = 1) {
  const g = detail ? new THREE.IcosahedronGeometry(r, detail) : new THREE.DodecahedronGeometry(r, 0);
  const p = g.attributes.position; const rand = rng(seed * 31 + 7); const v = new THREE.Vector3();
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!map.has(key)) map.set(key, 0.78 + rand() * 0.4);
    const k = map.get(key);
    p.setXYZ(i, v.x * k, v.y * k * squash, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------------------------------------ materials
const matCache = new Map();
const mc = (k, fn) => { if (!matCache.has(k)) matCache.set(k, fn()); return matCache.get(k); };
/** Glowing gem material per colour (shared). */
export function gemMat(color) {
  return mc(`gem-${color}`, () => new THREE.MeshStandardMaterial({ name: 'Emissive_Gem', color: new THREE.Color(color).multiplyScalar(0.35), emissive: color, emissiveIntensity: 1.1, roughness: 0.18, metalness: 0.1, flatShading: true }));
}
export const GEM_COLORS = Object.values(GEMS).map((g) => g.color);
const velvet = (color) => mc(`velvet-${color}`, () => new THREE.MeshStandardMaterial({ name: 'Velvet', color, roughness: 1 }));
const clothMat = (color) => mc(`cloth-${color}`, () => new THREE.MeshStandardMaterial({ name: 'Cloth', color, roughness: 0.95, side: THREE.DoubleSide }));
const glassMat = () => mc('caseGlass', () => new THREE.MeshStandardMaterial({ name: 'CaseGlass', color: '#b8d8e8', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }));
export const coalsMat = () => mc('coals', () => new THREE.MeshStandardMaterial({ name: 'Emissive_Coals', color: '#1a0e08', emissive: '#ff5a14', emissiveIntensity: 2.6, roughness: 0.9, flatShading: true }));
export const burrowMat = () => mc('burrow', () => new THREE.MeshStandardMaterial({ name: 'Emissive_Burrow', color: '#120404', emissive: '#ff3a10', emissiveIntensity: 1.6, roughness: 0.9, flatShading: true }));
const voidMat = () => mc('void', () => new THREE.MeshBasicMaterial({ name: 'BurrowVoid', color: '#020101' }));
const bulbMat = (color) => mc(`bulb-${color}`, () => new THREE.MeshStandardMaterial({ name: 'Emissive_Bulb', color: '#fff0d0', emissive: color, emissiveIntensity: 2.6, roughness: 0.3 }));
const strawMat = () => mc('straw', () => new THREE.MeshStandardMaterial({ name: 'Straw', color: '#a8873e', roughness: 1 }));
const boneMat = () => mc('bone', () => new THREE.MeshStandardMaterial({ name: 'Bone', color: '#cdbf9e', roughness: 0.8 }));

// ------------------------------------------------------------------------------------------------ tunnel arch
/** Mine portal: two timber sets (front + back), roof + side lagging, knee braces, stone footings, iron plates.
 *  3.4 × 3.8 × 1.6, floor origin, opening (2.6 × 3.25) faces +Z. */
export function makeTunnelArch() {
  const g = new THREE.Group(); g.name = 'tunnel_arch';
  const timber = cg('arch-timber', () => {
    const p = [];
    for (const z of [0.6, -0.6]) {
      for (const sx of [-1, 1]) p.push([B(0.32, 3.3, 0.32), T(sx * 1.46, 1.65, z, 0, 0, sx * 0.018)]);
      p.push([B(3.4, 0.38, 0.36), T(0, 3.47, z)]);
    }
    for (const sx of [-1, 1]) {
      p.push([B(0.17, 0.95, 0.2), T(sx * 1.08, 2.92, 0.62, 0, 0, sx * 0.78)]);
      p.push([B(0.2, 0.24, 1.0), T(sx * 1.46, 3.0, 0, 0, 0, 0)]); // spreader between the sets
    }
    return merge(p);
  });
  const lagging = cg('arch-lagging', () => {
    const p = []; const r = rng(17);
    for (let i = 0; i < 8; i++) p.push([B(0.4, 0.07, 1.62), T(-1.4 + i * 0.4, 3.71 + r() * 0.02, (r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.05, (r() - 0.5) * 0.04)]);
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) p.push([B(0.06, 0.3, 1.46), T(sx * 1.66, 0.38 + i * 0.52, (r() - 0.5) * 0.08, (r() - 0.5) * 0.03, 0, 0)]);
    return merge(p);
  });
  const iron = cg('arch-iron', () => {
    const p = [];
    for (const sx of [-1, 1]) {
      p.push([B(0.4, 0.42, 0.025), T(sx * 1.46, 3.3, 0.79)]);
      for (const [dx, dy] of [[-0.12, 0.1], [0.12, 0.1], [-0.12, -0.12], [0.12, -0.12]]) p.push([C(0.03, 0.03, 0.05, 6), T(sx * 1.46 + dx, 3.3 + dy, 0.81, Math.PI / 2)]);
      p.push([B(0.36, 0.06, 0.36), T(sx * 1.46, 0.9, 0.6)]);
    }
    p.push([B(0.08, 0.16, 0.08), T(0.0, 3.21, 0.72)]); // lantern hook
    return merge(p);
  });
  const stone = cg('arch-stone', () => merge([[-1, 1].flatMap((sx) => [0.6, -0.6].map((z) => [lumpGeo(sx * 3 + z * 7 + 11, 0.3, 0, 0.55), T(sx * 1.46, 0.08, z)]))].flat()));
  g.add(mesh(timber, M.timber()), mesh(lagging, M.darkWood()), mesh(iron, M.darkIron(), false), mesh(stone, M.boulder(), false));
  return g;
}

/** Hanging/standing sign board with the given texture set (tunnelSignTextures). Returns { group, mat }. */
export function makeSign({ map, emissiveMap }, width = 2.9, color = '#ffcf7a') {
  const g = new THREE.Group(); g.name = 'sign';
  const h = width / (1024 / 300);
  const mat = new THREE.MeshStandardMaterial({ name: 'SignBoard', map, emissiveMap, emissive: color, emissiveIntensity: 0.75, roughness: 0.75 });
  // a wooden box + the painted face as its own quad: 2 draw calls instead of 6 (a box with 6 face materials)
  const board = new THREE.Mesh(new THREE.BoxGeometry(width, h, 0.07), M.darkWood());
  board.position.y = h / 2;
  g.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, h), mat);
  face.position.set(0, h / 2, 0.0355);
  face.userData.noBatch = true;
  g.add(face);
  const iron = merge([
    [B(0.05, h + 0.2, 0.05), T(-width * 0.38, h / 2 - 0.1, -0.06)], [B(0.05, h + 0.2, 0.05), T(width * 0.38, h / 2 - 0.1, -0.06)],
  ]);
  g.add(mesh(iron, M.darkIron(), false));
  return { group: g, mat, height: h };
}

// ------------------------------------------------------------------------------------------------ brazier
/** Iron brazier on three legs with a coal bowl. Returns { group (swap target 'brazier'), flames: [ShaderMaterial],
 *  flameGroup (sibling, survives a GLB swap), top: local y of the coals }. */
export function makeBrazier(seed = 1, { flames = true } = {}) {
  const wrap = new THREE.Group(); wrap.name = 'brazier-wrap';
  const g = new THREE.Group(); g.name = 'brazier';
  const iron = cg('brazier-iron', () => {
    const p = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      p.push([B(0.05, 1.08, 0.05), T(Math.sin(a) * 0.17, 0.52, Math.cos(a) * 0.17, Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2)]);
      p.push([B(0.12, 0.03, 0.08), T(Math.sin(a) * 0.27, 0.015, Math.cos(a) * 0.27, 0, a, 0)]);
    }
    p.push([new THREE.TorusGeometry(0.15, 0.018, 6, 16), T(0, 0.55, 0, Math.PI / 2)]);
    const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.06 + Math.sin(t * Math.PI * 0.5) * 0.24, 0.98 + t * 0.26)); }
    const bowl = new THREE.LatheGeometry(pts, 14); p.push([bowl]);
    p.push([new THREE.TorusGeometry(0.3, 0.025, 6, 18), T(0, 1.24, 0, Math.PI / 2)]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; p.push([new THREE.ConeGeometry(0.025, 0.12, 4), T(Math.sin(a) * 0.3, 1.3, Math.cos(a) * 0.3)]); }
    return merge(p);
  });
  const coals = cg(`brazier-coals-${seed % 3}`, () => { const r = rng(seed * 5 + 2); const p = []; for (let i = 0; i < 12; i++) p.push([new THREE.DodecahedronGeometry(0.05 + r() * 0.05, 0), T((r() - 0.5) * 0.36, 1.18 + r() * 0.06, (r() - 0.5) * 0.36, r() * 3, r() * 3, r() * 3)]); return merge(p); });
  g.add(mesh(iron, M.darkIron()), mesh(coals, coalsMat(), false, false));
  wrap.add(g);
  const mats = [];
  if (flames) {
    const fg = new THREE.Group(); fg.name = 'flames';
    for (let i = 0; i < 2; i++) {
      const fm = flameMaterial({ color: '#ff5a12', core: '#ffd27a', intensity: 2.6 });
      const f = new THREE.Mesh(cg('flame-plane', () => { const pg = new THREE.PlaneGeometry(0.5, 0.75); pg.translate(0, 0.375, 0); return pg; }), fm);
      f.rotation.y = i * Math.PI / 2 + seed; f.position.y = 1.16;
      f.userData.noBatch = true; f.name = 'flame';
      fg.add(f); mats.push(fm);
    }
    wrap.add(fg);
  }
  return { group: wrap, body: g, flames: mats, top: 1.25 };
}

// ------------------------------------------------------------------------------------------------ spawn hole
/** Monster burrow: broken rock rim, a black pit, a glowing ember ring deep inside, cracks across the floor.
 *  1.6 × 0.3 × 1.6, floor origin. Glow uses Emissive_Burrow (shared → pulse it from the room update). */
export function makeSpawnHole(seed = 1) {
  const g = new THREE.Group(); g.name = 'spawn_hole';
  const rim = cg(`hole-rim-${seed % 3}`, () => {
    const r = rng(seed * 11 + 3); const p = [];
    const n = 13;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.2;
      const rad = 0.62 + r() * 0.1;
      const s = 0.14 + r() * 0.1;
      p.push([lumpGeo(seed * 13 + i, s, 0, 0.7), T(Math.sin(a) * rad, s * 0.35, Math.cos(a) * rad, r() * 3, r() * 3, r() * 3)]);
    }
    for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, rad = 0.85 + r() * 0.15; p.push([lumpGeo(seed * 17 + i, 0.05 + r() * 0.05, 0, 0.6), T(Math.sin(a) * rad, 0.02, Math.cos(a) * rad)]); }
    // the lip slopes down into the pit
    const lip = new THREE.CylinderGeometry(0.7, 0.4, 0.3, 16, 1, true); lip.translate(0, -0.1, 0);
    p.push([lip]);
    return merge(p);
  });
  const pit = cg('hole-pit', () => { const d = new THREE.CircleGeometry(0.42, 16); d.rotateX(-Math.PI / 2); d.translate(0, -0.07, 0); return d; });
  const glow = cg(`hole-glow-${seed % 3}`, () => {
    const r = rng(seed * 7 + 1); const p = [];
    p.push([new THREE.TorusGeometry(0.36, 0.05, 5, 18), T(0, -0.06, 0, Math.PI / 2)]);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.5, len = 0.28 + r() * 0.4;
      p.push([B(0.035, 0.01, len), T(Math.sin(a) * (0.7 + len / 2), 0.008, Math.cos(a) * (0.7 + len / 2), 0, a, 0)]);
    }
    return merge(p);
  });
  const rimMat = M.boulder();
  g.add(mesh(rim, rimMat, false), mesh(pit, voidMat(), false, false), mesh(glow, burrowMat(), false, false));
  return g;
}

// ------------------------------------------------------------------------------------------------ arena pillar
/** Rough-hewn stone column with iron bands and a capital, 1.2 × 4.0 × 1.2. */
export function makeArenaPillar(seed = 1) {
  const g = new THREE.Group(); g.name = 'arena_pillar';
  const stone = cg(`pillar-stone-${seed % 2}`, () => {
    const p = []; const r = rng(seed * 19 + 4);
    // carved drums: lathe profile with a slight bulge and chamfered edges, stacked with tiny offsets
    const drum = (rad, h) => {
      const c = 0.05;
      const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(rad - c, 0), new THREE.Vector2(rad, c), new THREE.Vector2(rad + 0.025, h * 0.5), new THREE.Vector2(rad, h - c), new THREE.Vector2(rad - c, h), new THREE.Vector2(0, h)];
      return new THREE.LatheGeometry(pts, 12);
    };
    p.push([B(1.15, 0.3, 1.15), T(0, 0.15, 0)], [B(1.0, 0.16, 1.0), T(0, 0.38, 0)]);
    let y = 0.46;
    while (y < 3.4) {
      const h = Math.min(0.55 + r() * 0.3, 3.45 - y + 0.2);
      p.push([drum(0.4 + r() * 0.03, h - 0.025), T((r() - 0.5) * 0.03, y, (r() - 0.5) * 0.03, 0, r() * 3, 0)]);
      y += h;
    }
    p.push([drum(0.47, 0.16), T(0, y, 0)], [B(1.0, 0.16, 1.0), T(0, y + 0.24, 0)], [B(1.15, 0.24, 1.15), T(0, y + 0.44, 0)]);
    return merge(p);
  });
  const iron = cg('pillar-iron', () => merge([
    [new THREE.CylinderGeometry(0.445, 0.445, 0.1, 12, 1, true), T(0, 1.25, 0)],
    [new THREE.CylinderGeometry(0.445, 0.445, 0.1, 12, 1, true), T(0, 2.85, 0)],
    [B(0.1, 0.32, 0.1), T(0, 2.25, 0.47)], [B(0.06, 0.06, 0.24), T(0, 2.4, 0.56)],
  ]));
  const ironMat = M.darkIron().clone(); ironMat.side = THREE.DoubleSide; ironMat.name = 'DarkIronDS';
  g.add(mesh(stone, mc('pillarStone', () => { const m = M.stone().clone(); m.name = 'PillarStone'; m.vertexColors = false; m.color.set('#9a8e82'); return m; })), mesh(iron, mc('ironDS', () => ironMat), false));
  return g;
}

// ------------------------------------------------------------------------------------------------ barricade
/** Timber barricade with sharpened stakes, 2.4 × 1.2 × 0.5. */
export function makeBarricade(seed = 1) {
  const g = new THREE.Group(); g.name = 'arena_barricade';
  const wood = cg(`barr-wood-${seed % 2}`, () => {
    const p = []; const r = rng(seed * 23 + 9);
    for (const sx of [-1, 1]) {
      p.push([B(0.14, 1.1, 0.14), T(sx * 1.05, 0.55, -0.12, 0.2, 0, 0)]);
      p.push([B(0.12, 1.0, 0.12), T(sx * 1.05, 0.48, 0.14, -0.35, 0, 0)]);
    }
    for (let i = 0; i < 4; i++) p.push([B(2.35, 0.2, 0.06), T((r() - 0.5) * 0.08, 0.22 + i * 0.25, 0.0, 0, 0, (r() - 0.5) * 0.06)]);
    p.push([B(2.2, 0.12, 0.08), T(0, 0.6, 0.05, 0, 0, 0.38)]);
    return merge(p);
  });
  const stakes = cg('barr-stakes', () => {
    const p = [];
    const a = 0.62, dy = Math.cos(a), dz = Math.sin(a);
    for (let i = 0; i < 6; i++) {
      const x = -0.95 + i * 0.38;
      p.push([C(0.035, 0.05, 0.6, 6), T(x, 0.72, -0.02, a, 0, 0)]);
      p.push([new THREE.ConeGeometry(0.035, 0.14, 6), T(x, 0.72 + dy * 0.37, -0.02 + dz * 0.37, a, 0, 0)]);
    }
    return merge(p);
  });
  g.add(mesh(wood, M.plank()), mesh(stakes, M.darkWood()));
  return g;
}

// ------------------------------------------------------------------------------------------------ factory
/** Gem-cutter's workbench 2.0 × 1.0 × 0.9: top, legs, shelf, back rail with tools, vise, lamp, gems. */
export function makeWorkbench(seed = 1) {
  const g = new THREE.Group(); g.name = 'gem_workbench';
  const wood = cg('wb-wood', () => merge([
    [B(2.0, 0.08, 0.86), T(0, 0.92, 0)],
    ...[[-0.92, -0.38], [0.92, -0.38], [-0.92, 0.38], [0.92, 0.38]].map(([x, z]) => [B(0.09, 0.88, 0.09), T(x, 0.44, z)]),
    [B(1.86, 0.05, 0.72), T(0, 0.25, 0)],
    [B(1.9, 0.07, 0.07), T(0, 0.6, -0.38)],
    [B(0.06, 0.55, 0.06), T(-0.9, 1.22, -0.4)], [B(0.06, 0.55, 0.06), T(0.9, 1.22, -0.4)], [B(1.9, 0.06, 0.06), T(0, 1.46, -0.4)],
  ]));
  const iron = cg('wb-iron', () => merge([
    [B(0.22, 0.12, 0.16), T(-0.72, 1.02, 0.28)], [B(0.06, 0.06, 0.3), T(-0.72, 1.0, 0.42)], [C(0.012, 0.012, 0.3, 5), T(-0.72, 1.02, 0.54, 0, 0, Math.PI / 2)],
    [C(0.025, 0.04, 0.3, 8), T(0.62, 1.1, -0.18, 0.3, 0, 0)], [C(0.012, 0.012, 0.42, 5), T(0.62, 1.32, -0.05, -0.9, 0, 0)],
    [C(0.09, 0.05, 0.1, 12, 1, true), T(0.62, 1.42, 0.12, -0.5, 0, 0)],
    ...[-0.5, -0.3, -0.1, 0.12, 0.34].map((x, i) => [B(0.03, 0.22 - (i % 2) * 0.06, 0.02), T(x, 1.3, -0.37)]),
    [C(0.05, 0.05, 0.02, 12), T(0.0, 0.97, 0.1)], // loupe
  ]));
  const lens = cg('wb-lens', () => { const d = new THREE.CircleGeometry(0.075, 12); d.rotateX(-Math.PI / 2 - 0.5); d.translate(0.62, 1.4, 0.13); return d; });
  g.add(mesh(wood, M.darkWood()), mesh(iron, M.iron(), false), mesh(lens, bulbMat('#ffd9a0'), false, false));
  // a few rough + cut gems on the top
  const r = rng(seed * 3 + 1);
  for (let i = 0; i < 5; i++) {
    const col = GEM_COLORS[(seed + i * 3) % GEM_COLORS.length];
    const gm = mesh(i % 2 ? new THREE.OctahedronGeometry(0.045, 0) : lumpGeo(i + seed, 0.05, 0), gemMat(col), false, false);
    gm.position.set(-0.3 + i * 0.16 + r() * 0.05, 0.99, 0.05 + r() * 0.2); gm.rotation.set(r() * 3, r() * 3, r() * 3);
    g.add(gm);
  }
  return g;
}

/** Open crate of rough gems on straw, 0.7 × 0.75 × 0.7. */
export function makeGemCrate(seed = 1) {
  const g = new THREE.Group(); g.name = 'gem_crate';
  const wood = cg('gcrate-wood', () => {
    const p = [];
    for (let i = 0; i < 3; i++) for (const [x, z, ry] of [[0, 0.32, 0], [0, -0.32, 0], [0.32, 0, Math.PI / 2], [-0.32, 0, Math.PI / 2]]) p.push([B(0.7, 0.2, 0.05), T(x, 0.13 + i * 0.22, z, 0, ry, 0)]);
    p.push([B(0.66, 0.04, 0.66), T(0, 0.04, 0)]);
    return merge(p);
  });
  const frame = cg('gcrate-frame', () => merge([[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [B(0.07, 0.74, 0.07), T(sx * 0.33, 0.37, sz * 0.33)]))].flat()));
  const straw = cg('gcrate-straw', () => { const d = lumpGeo(5, 0.36, 1, 0.25); d.scale(0.88, 1, 0.88); d.translate(0, 0.6, 0); return d; });
  g.add(mesh(wood, M.plank()), mesh(frame, M.darkWood()), mesh(straw, strawMat(), false));
  const r = rng(seed * 7 + 2);
  const byColor = new Map();
  for (let i = 0; i < 9; i++) {
    const col = GEM_COLORS[Math.floor(r() * GEM_COLORS.length)];
    if (!byColor.has(col)) byColor.set(col, []);
    byColor.get(col).push([lumpGeo(seed * 9 + i, 0.06 + r() * 0.04, 0), T((r() - 0.5) * 0.45, 0.66 + r() * 0.06, (r() - 0.5) * 0.45, r() * 3, r() * 3, r() * 3)]);
  }
  for (const [col, parts] of byColor) g.add(mesh(merge(parts), gemMat(col), false, false));
  return g;
}

/** Industrial lamp: cable + enamel shade + glowing bulb, origin at the ceiling hook. Returns { group, bulb }. */
export function makeLampHood(drop = 1.4, color = '#ffc070') {
  const g = new THREE.Group(); g.name = 'lamp_hood';
  const iron = merge([[C(0.008, 0.008, drop, 4), T(0, -drop / 2, 0)], [C(0.05, 0.05, 0.08, 8), T(0, -drop - 0.02, 0)]]);
  const shade = cg('hood-shade', () => { const c = new THREE.CylinderGeometry(0.07, 0.36, 0.22, 16, 1, true); return c; });
  const sm = mesh(shade, mc('enamel', () => new THREE.MeshStandardMaterial({ name: 'Enamel', color: '#2f4a3a', roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide })), false);
  sm.position.y = -drop - 0.14;
  const bulb = mesh(cg('hood-bulb', () => new THREE.SphereGeometry(0.08, 10, 8)), bulbMat(color), false, false);
  bulb.position.y = -drop - 0.22;
  g.add(mesh(iron, M.darkIron(), false), sm, bulb);
  return { group: g, bulb };
}

/** Conveyor running along X (length L), belt top at y 0.82, with rollers, legs and gems riding on it.
 *  Returns { group, belt (material with a map to scroll) }. */
export function makeConveyor(L = 8, seed = 1) {
  const g = new THREE.Group(); g.name = 'conveyor';
  const frame = merge([
    [B(L, 0.1, 0.08), T(0, 0.74, 0.36)], [B(L, 0.1, 0.08), T(0, 0.74, -0.36)],
    ...Array.from({ length: Math.ceil(L / 1.6) + 1 }, (_, i) => -L / 2 + i * (L / Math.ceil(L / 1.6))).flatMap((x) => [[B(0.07, 0.72, 0.07), T(x, 0.36, 0.34)], [B(0.07, 0.72, 0.07), T(x, 0.36, -0.34)], [B(0.07, 0.07, 0.7), T(x, 0.2, 0)]]),
  ]);
  const rollers = merge(Array.from({ length: Math.floor(L / 0.5) }, (_, i) => [C(0.05, 0.05, 0.7, 8), T(-L / 2 + 0.25 + i * 0.5, 0.75, 0, Math.PI / 2)]));
  const beltTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 32;
    const x = c.getContext('2d'); x.fillStyle = '#1b1916'; x.fillRect(0, 0, 256, 32);
    for (let i = 0; i < 256; i += 16) { x.fillStyle = '#2a2724'; x.fillRect(i, 0, 4, 32); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(L / 1.2, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const beltMat = new THREE.MeshStandardMaterial({ name: 'Belt', map: beltTex, roughness: 0.9 });
  const belt = new THREE.Mesh(new THREE.BoxGeometry(L, 0.03, 0.62), beltMat);
  belt.position.y = 0.81; belt.receiveShadow = true; belt.userData.noBatch = true;
  g.add(mesh(frame, M.hazard()), mesh(rollers, M.steel(), false), belt);
  const r = rng(seed);
  for (let i = 0; i < Math.floor(L / 1.1); i++) {
    const gm = mesh(lumpGeo(i + 40, 0.07, 0), gemMat(GEM_COLORS[Math.floor(r() * GEM_COLORS.length)]), false, false);
    gm.position.set(-L / 2 + 0.6 + i * 1.1 + r() * 0.3, 0.88, (r() - 0.5) * 0.3); gm.rotation.set(r() * 3, r() * 3, r() * 3);
    g.add(gm);
  }
  return { group: g, beltTex };
}

/** Copper pipe run along local X with flanges + a valve wheel; L long, at height y, radius r. */
export function makePipeRun(L = 10, { y = 4.2, r = 0.09, valves = 2, drops = [] } = {}) {
  const parts = [[C(r, r, L, 10), T(0, y, 0, 0, 0, Math.PI / 2)]];
  for (let x = -L / 2 + 0.6; x < L / 2; x += 1.6) parts.push([C(r * 1.45, r * 1.45, 0.06, 10), T(x, y, 0, 0, 0, Math.PI / 2)]);
  for (const d of drops) {
    parts.push([C(r * 0.8, r * 0.8, y - d.to, 8), T(d.x, (y + d.to) / 2, 0)]);
    parts.push([new THREE.SphereGeometry(r * 1.2, 8, 6), T(d.x, y, 0)]);
  }
  const iron = [];
  for (let i = 0; i < valves; i++) {
    const x = -L / 2 + (i + 1) * (L / (valves + 1));
    iron.push([new THREE.TorusGeometry(0.13, 0.018, 6, 14), T(x, y, r + 0.12)], [B(0.26, 0.02, 0.02), T(x, y, r + 0.12)], [B(0.02, 0.26, 0.02), T(x, y, r + 0.12)], [C(0.02, 0.02, 0.14, 6), T(x, y, r + 0.05, Math.PI / 2)]);
  }
  for (let x = -L / 2 + 1; x < L / 2; x += 2.4) iron.push([B(0.05, 0.5, 0.05), T(x, y + 0.3, -0.06)]);
  const g = new THREE.Group(); g.name = 'pipes';
  g.add(mesh(merge(parts), M.copper(), false), mesh(merge(iron), M.darkIron(), false));
  return g;
}

/** Riveted boiler / annealing furnace for the polishing works. Returns { group, fireMat }. */
export function makeBoiler() {
  const g = new THREE.Group(); g.name = 'boiler';
  const tank = merge([
    [C(0.75, 0.75, 2.2, 18), T(0, 1.55, 0)], [new THREE.SphereGeometry(0.75, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), T(0, 2.65, 0)],
    [C(0.16, 0.16, 2.6, 10), T(0.2, 4.0, -0.2)],
  ]);
  const base = merge([[B(1.7, 0.45, 1.7), T(0, 0.22, 0)], [B(0.7, 0.5, 0.2), T(0, 0.7, 0.72)]]);
  const rivets = merge([0.7, 1.3, 1.9, 2.5].flatMap((y) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [new THREE.SphereGeometry(0.03, 5, 4), T(Math.sin(a) * 0.76, y, Math.cos(a) * 0.76)]; })));
  const fireMat = coalsMat();
  const fire = mesh(cg('boiler-fire', () => { const p = new THREE.PlaneGeometry(0.5, 0.32); p.translate(0, 0.72, 0.83); return p; }), fireMat, false, false);
  const gauge = merge([[C(0.12, 0.12, 0.06, 14), T(0.35, 1.9, 0.74, Math.PI / 2)]]);
  g.add(mesh(tank, M.copper()), mesh(base, M.stone ? M.boulder() : M.boulder()), mesh(rivets, M.brass(), false), fire, mesh(gauge, M.brass(), false));
  return { group: g, fireMat };
}

// ------------------------------------------------------------------------------------------------ market
const STALL_STYLES = {
  jeweler:   { a: '#5a2a78', b: '#e9d6a8', trim: '#d9a441', lamp: '#ffcf7a' },
  collector: { a: '#1f5f63', b: '#efe2c4', trim: '#b5893a', lamp: '#bff5ff' },
  trader:    { a: '#8c2a1e', b: '#e9d6a8', trim: '#d9a441', lamp: '#ffb36a' },
};
/** Bazaar stall 2.6 × 2.8 × 1.4: counter (top y ≈ 1.05) at the front, posts, sloped striped canopy with a valance,
 *  goods shelf at the back, a hanging lamp. style: jeweler | collector | trader. Returns the group (+ userData.lamp). */
export function makeMarketStall(style = 'jeweler', seed = 1) {
  const S = STALL_STYLES[style] || STALL_STYLES.jeweler;
  const g = new THREE.Group(); g.name = 'market_stall';
  const wood = cg('stall-wood', () => merge([
    [B(2.5, 0.08, 0.72), T(0, 1.03, 0.3)],                         // counter top
    [B(2.4, 0.95, 0.06), T(0, 0.5, 0.62)],                         // front panel
    [B(0.06, 0.95, 0.66), T(-1.2, 0.5, 0.3)], [B(0.06, 0.95, 0.66), T(1.2, 0.5, 0.3)],
    ...[[-1.22, 0.66], [1.22, 0.66]].map(([x, z]) => [B(0.1, 2.5, 0.1), T(x, 1.25, z)]),
    ...[[-1.22, -0.62], [1.22, -0.62]].map(([x, z]) => [B(0.1, 2.75, 0.1), T(x, 1.37, z)]),
    [B(2.3, 0.05, 0.36), T(0, 1.45, -0.45)], [B(2.3, 0.05, 0.36), T(0, 1.9, -0.45)],      // back shelves
    [B(2.44, 0.1, 0.1), T(0, 2.5, 0.66)], [B(2.44, 0.1, 0.1), T(0, 2.75, -0.62)],
  ]));
  const trim = cg('stall-trim', () => merge([[B(2.52, 0.05, 0.05), T(0, 1.075, 0.66)], [B(2.4, 0.04, 0.03), T(0, 0.82, 0.655)], [B(2.4, 0.04, 0.03), T(0, 0.2, 0.655)]]));
  // canopy: sloped plane from the back beam (2.78) down to the front beam (2.52) + valance
  const canopyMat = mc(`canopy-${style}`, () => { const t = stripeTexture(S.a, S.b, 8); return new THREE.MeshStandardMaterial({ name: `Canopy_${style}`, map: t, roughness: 0.95, side: THREE.DoubleSide }); });
  const canopy = cg('stall-canopy', () => {
    const pg = new THREE.PlaneGeometry(2.7, 1.5, 8, 4);
    const p = pg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -Math.sin(((x + 1.35) / 2.7) * Math.PI * 4) * 0.025 - (1 - (y / 0.75) ** 2) * 0.06); }
    pg.rotateX(-Math.PI / 2 + 0.18); pg.translate(0, 2.68, 0.02); pg.computeVertexNormals();
    // valance (scalloped strip hanging at the front)
    const v = new THREE.PlaneGeometry(2.7, 0.24, 18, 1);
    const vp = v.attributes.position;
    for (let i = 0; i < vp.count; i++) { if (vp.getY(i) < 0) { const x = vp.getX(i); vp.setY(i, -0.12 + Math.abs(Math.sin(((x + 1.35) / 2.7) * Math.PI * 9)) * -0.09); } }
    v.translate(0, 2.44, 0.76);
    return merge([[pg], [v]]);
  });
  g.add(mesh(wood, M.darkWood()), mesh(trim, mc(`trim-${S.trim}`, () => new THREE.MeshStandardMaterial({ name: 'StallTrim', color: S.trim, metalness: 0.7, roughness: 0.35 })), false), mesh(canopy, canopyMat));
  // velvet tray on the counter + wares on the shelves
  const tray = mesh(cg('stall-tray', () => B(1.4, 0.03, 0.44)), velvet(style === 'collector' ? '#173a3e' : '#2a0f30'), false);
  tray.position.set(0.15, 1.085, 0.3); g.add(tray);
  const r = rng(seed * 41 + style.length);
  const byColor = new Map();
  const add = (col, geo, m) => { if (!byColor.has(col)) byColor.set(col, []); byColor.get(col).push([geo, m]); };
  for (let i = 0; i < 6; i++) add(GEM_COLORS[(i * 3 + seed) % GEM_COLORS.length], new THREE.OctahedronGeometry(0.05, 0), T(-0.4 + i * 0.22, 1.13, 0.22 + (i % 2) * 0.14, 0.4, r() * 3, 0, 1));
  for (const y of [1.5, 1.95]) for (let i = 0; i < 5; i++) add(GEM_COLORS[Math.floor(r() * GEM_COLORS.length)], lumpGeo(i + seed * 7, 0.07, 0), T(-0.9 + i * 0.45 + r() * 0.1, y + 0.06, -0.45, r() * 3, r() * 3, r() * 3));
  for (const [col, parts] of byColor) g.add(mesh(merge(parts), gemMat(col), false, false));
  // jars / boxes on the shelves for silhouette
  const boxes = cg('stall-boxes', () => merge([[B(0.3, 0.22, 0.26), T(-0.85, 1.58, -0.45)], [B(0.22, 0.16, 0.2), T(0.75, 2.0, -0.45)], [C(0.09, 0.09, 0.26, 10), T(0.95, 1.6, -0.42)], [C(0.07, 0.08, 0.2, 10), T(-0.55, 2.03, -0.42)]]));
  g.add(mesh(boxes, M.plank(), false));
  return g;
}

/** Glass-topped display case 1.2 × 1.1 × 0.6 with gems on velvet. */
export function makeGemDisplay(seed = 1) {
  const g = new THREE.Group(); g.name = 'gem_display';
  const wood = cg('disp-wood', () => merge([
    [B(1.2, 0.72, 0.6), T(0, 0.38, 0)], [B(1.24, 0.05, 0.64), T(0, 0.76, 0)], [B(1.24, 0.06, 0.64), T(0, 0.03, 0)],
    ...[[-0.58, -0.28], [0.58, -0.28], [-0.58, 0.28], [0.58, 0.28]].map(([x, z]) => [B(0.04, 0.32, 0.04), T(x, 0.94, z)]),
    [B(1.2, 0.04, 0.6), T(0, 1.1, 0)],
  ]));
  const brass = cg('disp-brass', () => merge([[B(1.22, 0.025, 0.025), T(0, 0.79, 0.31)], [B(1.22, 0.025, 0.025), T(0, 1.08, 0.31)], [C(0.025, 0.025, 0.05, 8), T(0, 0.55, 0.31, Math.PI / 2)]]));
  const glass = cg('disp-glass', () => { const b = new THREE.BoxGeometry(1.14, 0.3, 0.54); b.translate(0, 0.94, 0); return b; });
  g.add(mesh(wood, M.darkWood()), mesh(brass, M.brass(), false));
  const vel = mesh(cg('disp-velvet', () => { const b = B(1.12, 0.02, 0.52); b.translate(0, 0.795, 0); return b; }), velvet('#3a0f22'), false);
  g.add(vel);
  const r = rng(seed * 5 + 3);
  const cols = new Map();
  for (let i = 0; i < 7; i++) {
    const col = GEM_COLORS[(seed * 3 + i * 2) % GEM_COLORS.length];
    if (!cols.has(col)) cols.set(col, []);
    cols.get(col).push([new THREE.OctahedronGeometry(0.045 + r() * 0.02, 0), T(-0.45 + i * 0.15, 0.84, (r() - 0.5) * 0.3, 0.3, r() * 3, 0)]);
  }
  for (const [col, parts] of cols) g.add(mesh(merge(parts), gemMat(col), false, false));
  const gl = mesh(glass, glassMat(), false, false); gl.renderOrder = 2; g.add(gl);
  return g;
}

/** Bunting: pennants on a sagging rope between a and b (world Vector3s). */
export function makeBunting(a, b, { sag = 0.5, colors = ['#c0392b', '#e8b931', '#2a8c82', '#efe2c4', '#7b3fa0'], spacing = 0.42 } = {}) {
  const g = new THREE.Group(); g.name = 'bunting';
  const len = a.distanceTo(b);
  const n = Math.max(2, Math.floor(len / spacing));
  const pt = (t) => new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0));
  const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => pt(i / 8))), 16, 0.008, 4, false);
  g.add(mesh(rope, M.darkWood(), false, false));
  const dir = new THREE.Vector3().subVectors(b, a).setY(0).normalize();
  // all pennants in one mesh: per-flag colour in vertex colours, one shared material (1 draw call)
  const pos = [], col = [], uv = [];
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = pt(t);
    const w = 0.15, h = 0.28;
    const l = p.clone().addScaledVector(dir, -w), r = p.clone().addScaledVector(dir, w), d = p.clone().add(new THREE.Vector3(0, -h, 0)).addScaledVector(dir, 0.02 * Math.sin(i));
    pos.push(l.x, l.y, l.z, r.x, r.y, r.z, d.x, d.y, d.z);
    uv.push(0, 1, 1, 1, 0.5, 0);
    c.set(colors[i % colors.length]);
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  fg.computeVertexNormals();
  g.add(mesh(fg, mc('bunting', () => new THREE.MeshStandardMaterial({ name: 'Bunting', vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })), false, false));
  return g;
}

/** String of small glowing bulbs (fairy lights) between a and b. Returns { group, mat }. */
export function makeLightString(a, b, { sag = 0.6, count = 14, color = '#ffcf7a' } = {}) {
  const g = new THREE.Group(); g.name = 'light-string';
  const pt = (t) => new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0));
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => pt(i / 8))), 16, 0.006, 3, false), M.darkIron(), false, false));
  const parts = [];
  for (let i = 0; i < count; i++) { const p = pt((i + 0.5) / count); parts.push([new THREE.SphereGeometry(0.035, 6, 5), T(p.x, p.y - 0.04, p.z)]); }
  const mat = bulbMat(color);
  g.add(mesh(merge(parts), mat, false, false));
  return { group: g, mat };
}

/** Rug on the floor (w × d), patterned. */
/** A Blender prop's many little glowing gems (one primitive per Emissive_<gem> material) → ONE unlit, vertex-coloured
 *  mesh per parent node: 7 draw calls become 1. Colour = the material's glow (emissive × intensity, a little base). */
const GEM_GLOW = /^Emissive_(Ruby|Sapphire|Emerald|Amethyst|Amber|Aqua|Topaz|Gem)/;
let gemGlowMat = null;
export function mergeGemGlow(root) {
  root.updateMatrixWorld(true);
  const byParent = new Map();
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !GEM_GLOW.test(o.material?.name || '') || o.userData.noBatch) return;
    if (!byParent.has(o.parent)) byParent.set(o.parent, []);
    byParent.get(o.parent).push(o);
  });
  gemGlowMat ||= new THREE.MeshBasicMaterial({ name: 'GemGlowMerged', vertexColors: true, toneMapped: false });
  const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (const [parent, list] of byParent) {
    if (list.length < 2) continue;
    inv.copy(parent.matrixWorld).invert();
    const geos = [];
    for (const o of list) {
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      const mat = o.material;
      c.copy(mat.emissive || mat.color).multiplyScalar(Math.min(2.4, 0.6 + (mat.emissiveIntensity ?? 1))).add(mat.color.clone().multiplyScalar(0.25));
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geos.push(g);
      o.removeFromParent();
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, gemGlowMat);
    mesh.name = 'gem_glow';
    parent.add(mesh);
  }
}

export function makeRug(w = 3, d = 4.5, palette) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mc(`rug-${palette}`, () => new THREE.MeshStandardMaterial({ name: 'Rug', map: rugTexture(palette), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.name = 'rug'; m.userData.y = 0.03;
  return m;
}

/** Cloth drape hanging from a rod (w wide, h tall), gentle folds. Front faces +Z. */
export function makeDrape(w = 2.4, h = 2.2, color = '#6a2a3a') {
  const g = new THREE.Group(); g.name = 'drape';
  const pg = new THREE.PlaneGeometry(w, h, 16, 4);
  const p = pg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const k = 0.5 + 0.5 * ((h / 2 - y) / h); p.setZ(i, Math.sin(x * 7.5) * 0.06 * (1.2 - k * 0.4)); p.setX(i, x * (0.92 + 0.08 * k)); }
  pg.translate(0, -h / 2, 0); pg.computeVertexNormals();
  g.add(mesh(pg, clothMat(color), false), mesh(new THREE.CylinderGeometry(0.025, 0.025, w + 0.3, 6).rotateZ(Math.PI / 2), M.brass(), false));
  return g;
}

/** Tattered banner hanging from a pole (The Deep). Front faces +Z. */
export function makeBanner(w = 1.0, h = 2.0, color = '#5a0d0d') {
  const g = new THREE.Group(); g.name = 'banner';
  const pg = new THREE.PlaneGeometry(w, h, 6, 6);
  const p = pg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 6 + y * 2) * 0.04); }
  pg.translate(0, -h / 2, 0); pg.computeVertexNormals();
  const mat = mc(`banner-${color}`, () => new THREE.MeshStandardMaterial({ name: 'Banner', map: bannerTexture(color), alphaTest: 0.5, roughness: 1, side: THREE.DoubleSide }));
  g.add(mesh(pg, mat, false), mesh(new THREE.CylinderGeometry(0.03, 0.03, w + 0.3, 6).rotateZ(Math.PI / 2), M.darkIron(), false));
  return g;
}

/** Hanging chain from (0,0,0) down `len` (links as alternating thin tori). */
export function makeChain(len = 2, seed = 1) {
  const parts = [];
  const n = Math.floor(len / 0.11);
  for (let i = 0; i < n; i++) parts.push([new THREE.TorusGeometry(0.04, 0.012, 4, 8), T(0, -i * 0.11 - 0.05, 0, 0, (i % 2) * Math.PI / 2 + seed, Math.PI / 2)]);
  const g = new THREE.Group(); g.name = 'chain';
  g.add(mesh(merge(parts), M.darkIron(), false, false));
  return g;
}

/** A small scatter of bones + a skull (The Deep floor dressing). */
export function makeBones(seed = 1) {
  const r = rng(seed * 29 + 1);
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const L = 0.25 + r() * 0.25;
    const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, ry = r() * 6;
    parts.push([C(0.018, 0.018, L, 5), T(x, 0.03, z, Math.PI / 2, 0, ry)]);
    for (const s of [-1, 1]) parts.push([new THREE.SphereGeometry(0.035, 6, 4), T(x + Math.sin(ry) * s * L / 2, 0.03, z + Math.cos(ry) * s * L / 2)]);
  }
  const skull = new THREE.SphereGeometry(0.11, 10, 8); skull.scale(1, 0.9, 1.15);
  parts.push([skull, T(0.1, 0.09, 0.05, 0.3, r() * 6, 0.2)]);
  const g = new THREE.Group(); g.name = 'bones';
  g.add(mesh(merge(parts), boneMat(), false));
  return g;
}

/** Glow decal on the floor (additive soft sprite), e.g. light spilling out of a tunnel. */
export function makeFloorGlow(w, d, color, opacity = 0.35) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: softSprite('glow'), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.renderOrder = 1; m.name = 'floor-glow';
  m.userData.noBatch = true;
  return m;
}
