// BEDROCK VAULT — station visuals: Forge, Sell Counter, machine pads, signage, focus highlights.
// Interaction is owned by agents 3/4; this builds models (docs/MODELS.md: forge, shop_counter, pad), colliders,
// lights and the animated bits (coals, flames, embers, pad rings). OWNER: agent 5.

import * as THREE from 'three';
import { LAYOUT, stationBuilt } from '../core/data.js';
import { M } from './mats.js';
import { merge } from './props.js';
import { rng, fieldstoneTextures, treadTextures, hazardTexture, signTextures, awningTexture, softSprite } from './tex.js';
import { flameMaterial, volumeMaterial } from './shaders.js';
import { ceilingAt } from './terrain.js';
import { mergeByMaterial } from '../gems/bake.js';

const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
function mesh(geo, mat, cast = true, receive = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; }

/** Rescale BoxGeometry UVs so textures tile in metres (scale = tiles per metre). */
function boxUV(geo, w, h, d, scale = 1) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] * scale, uv.getY(i) * dims[f][1] * scale); }
  return geo;
}

const brickMat = (() => { let m; return () => m || (m = (() => { const t = fieldstoneTextures(); return new THREE.MeshStandardMaterial({ name: 'ForgeStone', map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.9, color: '#d0c8c0' }); })()); })();
const blobShadowMat = new THREE.MeshBasicMaterial({ map: softSprite('shadow'), transparent: true, depthWrite: false, opacity: 0.85, name: 'BlobShadow', polygonOffset: true, polygonOffsetFactor: -2 });
/** Soft contact shadow decal on the floor. */
export function blobShadow(w, d, opacity = 0.8) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), blobShadowMat.clone());
  m.material.opacity = opacity;
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.renderOrder = -1;
  return m;
}

// ------------------------------------------------------------------------------------------------ forge
function buildForge() {
  const g = new THREE.Group(); g.name = 'forge';
  const stone = brickMat();
  const W = 1.7, H = 1.3, D = 1.15, cx = -0.25;
  // body (sides/back/top) behind a thick arched facade
  const body = boxUV(new THREE.BoxGeometry(W, H, D), W, H, D, 1); body.translate(cx, H / 2, -0.05 - D / 2 + 0.45);
  // facade with an arched mouth
  const sh = new THREE.Shape();
  sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H); sh.lineTo(-W / 2, 0);
  const hole = new THREE.Path();
  hole.moveTo(-0.42, 0.28); hole.lineTo(0.42, 0.28); hole.lineTo(0.42, 0.68); hole.absarc(0, 0.68, 0.42, 0, Math.PI, false); hole.lineTo(-0.42, 0.28);
  sh.holes.push(hole);
  const facade = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 14 });
  facade.translate(cx, 0, 0.42);
  const slab = boxUV(new THREE.BoxGeometry(W + 0.2, 0.12, D + 0.42), W + 0.2, 0.12, D + 0.42, 1); slab.translate(cx, H + 0.06, 0.12);
  g.add(mesh(merge([[body], [slab]]), stone), mesh(facade, stone));
  // soot-black firebox interior + glowing back wall
  const inner = new THREE.BoxGeometry(0.84, 0.9, 0.7); inner.translate(cx, 0.28 + 0.45, 0.25);
  const innerMesh = mesh(inner, M.soot().clone(), false, false); innerMesh.material.side = THREE.BackSide; g.add(innerMesh);
  const coalsMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Coals', color: '#1a0e08', emissive: '#ff5a14', emissiveIntensity: 3, roughness: 0.9, flatShading: true });
  const coalParts = []; const r = rng(31);
  for (let i = 0; i < 26; i++) { const d = new THREE.DodecahedronGeometry(0.05 + r() * 0.06, 0); coalParts.push([d, T(cx + (r() - 0.5) * 0.74, 0.31 + r() * 0.08, 0.05 + r() * 0.55, r() * 3, r() * 3, r() * 3)]); }
  const coals = mesh(merge(coalParts), coalsMat, false, false); g.add(coals);
  const backGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshBasicMaterial({ color: '#ff4a10', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  backGlow.position.set(cx, 0.55, -0.08); g.add(backGlow);
  const flames = [];
  for (let i = 0; i < 3; i++) {
    const fm = flameMaterial({ intensity: 2.6 });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.55), fm);
    f.position.set(cx + (i - 1) * 0.22, 0.6, 0.2 + i * 0.08);
    f.rotation.y = (i - 1) * 0.5;
    f.renderOrder = 2;
    g.add(f); flames.push(fm);
  }
  // hood + chimney collar
  const hood = new THREE.CylinderGeometry(0.33, 0.98, 0.72, 4, 1, true); hood.rotateY(Math.PI / 4); hood.scale(1, 1, 0.82); hood.translate(cx, 1.88, 0.06);
  const collar = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 16); collar.translate(cx, 2.36, 0.06);
  const hoodRim = new THREE.BoxGeometry(1.42, 0.06, 1.2); hoodRim.translate(cx, 1.53, 0.06);
  const hoodMat = M.copper().clone(); hoodMat.side = THREE.DoubleSide; hoodMat.color.set('#7a4a30'); hoodMat.roughness = 0.6;
  g.add(mesh(merge([[hood], [collar]]), hoodMat), mesh(hoodRim, M.darkIron()));
  const legs = merge([[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6), T(cx + sx * 0.66, 1.46, 0.06 + sz * 0.54)]))].flat());
  g.add(mesh(legs, M.darkIron(), false));
  // anvil on a stump
  const ax = 0.95, az = 0.4;
  const stump = new THREE.CylinderGeometry(0.22, 0.25, 0.52, 12); stump.translate(ax, 0.26, az);
  g.add(mesh(stump, M.timber()));
  const anvil = merge([
    [new THREE.BoxGeometry(0.34, 0.08, 0.22), T(ax, 0.56, az)],
    [new THREE.BoxGeometry(0.18, 0.16, 0.14), T(ax, 0.68, az)],
    [new THREE.BoxGeometry(0.46, 0.1, 0.2), T(ax - 0.03, 0.81, az)],
    [new THREE.ConeGeometry(0.09, 0.26, 10), T(ax + 0.32, 0.82, az, 0, 0, -Math.PI / 2)],
  ]);
  const anvilMat = M.steel().clone(); anvilMat.color.set('#55595e'); anvilMat.roughness = 0.38;
  g.add(mesh(anvil, anvilMat));
  // hammer resting on the anvil
  g.add(mesh(merge([[new THREE.BoxGeometry(0.06, 0.06, 0.13), T(ax - 0.1, 0.89, az - 0.02, 0, 0.4, 0)], [new THREE.CylinderGeometry(0.014, 0.014, 0.32, 6), T(ax - 0.02, 0.88, az + 0.1, Math.PI / 2, 0.4, 0)]]), M.darkIron(), false));
  // bellows on the left
  const bx = -1.32;
  const bellows = merge([
    [new THREE.BoxGeometry(0.42, 0.04, 0.7), T(bx, 0.62, 0.05, 0.12, 0, 0)],
    [new THREE.BoxGeometry(0.42, 0.04, 0.7), T(bx, 0.42, 0.05, -0.05, 0, 0)],
    [new THREE.BoxGeometry(0.05, 0.4, 0.05), T(bx - 0.15, 0.2, 0.25)], [new THREE.BoxGeometry(0.05, 0.4, 0.05), T(bx + 0.15, 0.2, 0.25)],
    [new THREE.BoxGeometry(0.05, 0.4, 0.05), T(bx - 0.15, 0.2, -0.15)], [new THREE.BoxGeometry(0.05, 0.4, 0.05), T(bx + 0.15, 0.2, -0.15)],
    [new THREE.BoxGeometry(0.06, 0.05, 0.35), T(bx, 0.68, 0.55, 0.12, 0, 0)],
  ]);
  g.add(mesh(bellows, M.darkWood()));
  const leather = new THREE.CylinderGeometry(0.2, 0.2, 0.62, 10, 1, true, 0, Math.PI); leather.rotateX(Math.PI / 2); leather.rotateZ(Math.PI / 2); leather.scale(1, 0.55, 1); leather.translate(bx, 0.52, 0.05);
  g.add(mesh(leather, M.leather()));
  const nozzle = new THREE.CylinderGeometry(0.04, 0.05, 0.4, 8); nozzle.rotateZ(Math.PI / 2); nozzle.translate(bx + 0.36, 0.5, -0.2);
  g.add(mesh(nozzle, M.brass(), false));
  // coal pile + bucket
  const cp = []; const r2 = rng(77);
  for (let i = 0; i < 22; i++) { const d = new THREE.DodecahedronGeometry(0.06 + r2() * 0.05, 0); const a = r2() * 6.28, rr = Math.sqrt(r2()) * 0.32; cp.push([d, T(-1.15 + Math.cos(a) * rr, 0.05 + (0.32 - rr) * 0.5 * r2(), 0.68 + Math.sin(a) * rr, r2() * 3, r2() * 3, 0)]); }
  const coalMat = new THREE.MeshStandardMaterial({ name: 'Coal', color: '#151312', roughness: 0.45, metalness: 0.2, flatShading: true });
  g.add(mesh(merge(cp), coalMat, false));
  // tongs leaning on the furnace
  g.add(mesh(merge([[new THREE.BoxGeometry(0.02, 0.85, 0.02), T(0.62, 0.42, 0.42, 0, 0, 0.18)], [new THREE.BoxGeometry(0.02, 0.85, 0.02), T(0.66, 0.42, 0.44, 0, 0, 0.12)]]), M.darkIron(), false));
  return { group: g, coalsMat, glbCoals: [], flames, backGlow, anvilTop: new THREE.Vector3(ax, 0.88, az), mouth: new THREE.Vector3(cx, 0.55, 0.7), chimneyTop: new THREE.Vector3(cx, 2.5, 0.06) };
}

// ------------------------------------------------------------------------------------------------ sell counter
function buildCounter() {
  const g = new THREE.Group(); g.name = 'shop_counter';
  const body = boxUV(new THREE.BoxGeometry(2.7, 0.94, 0.72), 2.7, 0.94, 0.72, 0.9); body.translate(0, 0.08 + 0.47, 0.05);
  const plinth = new THREE.BoxGeometry(2.78, 0.1, 0.8); plinth.translate(0, 0.05, 0.05);
  const top = boxUV(new THREE.BoxGeometry(2.9, 0.07, 0.95), 2.9, 0.07, 0.95, 0.8); top.translate(0, 1.05, 0.08);
  // front panel frame (raised battens)
  const battens = [];
  for (const x of [-1.35, -0.45, 0.45, 1.35]) battens.push([new THREE.BoxGeometry(0.08, 0.9, 0.04), T(x, 0.56, 0.43)]);
  battens.push([new THREE.BoxGeometry(2.78, 0.07, 0.05), T(0, 0.96, 0.43)], [new THREE.BoxGeometry(2.78, 0.07, 0.05), T(0, 0.14, 0.43)]);
  g.add(mesh(body, M.plank()), mesh(merge([[plinth], ...battens]), M.darkWood()), mesh(top, M.darkWood()));
  // posts, shelves and awning
  const posts = merge([
    [new THREE.BoxGeometry(0.14, 2.55, 0.14), T(-1.33, 1.275, -0.48)], [new THREE.BoxGeometry(0.14, 2.55, 0.14), T(1.33, 1.275, -0.48)],
    [new THREE.BoxGeometry(2.6, 0.05, 0.3), T(0, 1.5, -0.45)], [new THREE.BoxGeometry(2.6, 0.05, 0.3), T(0, 1.95, -0.45)],
    [new THREE.BoxGeometry(2.8, 0.1, 0.12), T(0, 2.5, -0.48)],
  ]);
  g.add(mesh(posts, M.timber()));
  const awn = new THREE.BoxGeometry(2.95, 0.04, 1.25); awn.translate(0, 0, 0.55); awn.rotateX(0.32); awn.translate(0, 2.55, -0.55);
  const awnMat = new THREE.MeshStandardMaterial({ name: 'Awning', map: awningTexture(), roughness: 0.95 });
  awnMat.map.repeat.set(1, 1);
  const val = new THREE.BoxGeometry(2.95, 0.22, 0.02); val.translate(0, 2.08, 0.6);
  g.add(mesh(merge([[awn], [val]]), awnMat));
  // brass scale
  const sx = -0.78, sy = 1.085, sz = 0.12;
  const scale = merge([
    [new THREE.CylinderGeometry(0.12, 0.15, 0.04, 16), T(sx, sy + 0.02, sz)],
    [new THREE.CylinderGeometry(0.018, 0.024, 0.45, 8), T(sx, sy + 0.25, sz)],
    [new THREE.BoxGeometry(0.62, 0.02, 0.025), T(sx, sy + 0.47, sz, 0, 0, 0.06)],
    [new THREE.ConeGeometry(0.03, 0.05, 8), T(sx, sy + 0.5, sz)],
    [new THREE.CylinderGeometry(0.13, 0.09, 0.03, 16), T(sx - 0.3, sy + 0.2, sz)],
    [new THREE.CylinderGeometry(0.13, 0.09, 0.03, 16), T(sx + 0.3, sy + 0.24, sz)],
    [new THREE.CylinderGeometry(0.004, 0.004, 0.27, 4), T(sx - 0.3, sy + 0.33, sz)],
    [new THREE.CylinderGeometry(0.004, 0.004, 0.24, 4), T(sx + 0.3, sy + 0.35, sz)],
  ]);
  g.add(mesh(scale, M.brass()));
  // coins: stacks + scattered
  const cr = rng(5); const coins = [];
  const stacks = [[0.25, 0.15, 9], [0.36, 0.05, 6], [0.48, 0.2, 12], [0.18, -0.05, 4], [0.6, 0.02, 7]];
  for (const [x, z, n] of stacks) for (let i = 0; i < n; i++) coins.push([new THREE.CylinderGeometry(0.042, 0.042, 0.012, 14), T(x + (cr() - 0.5) * 0.008, sy + 0.006 + i * 0.013, z + (cr() - 0.5) * 0.008)]);
  for (let i = 0; i < 14; i++) coins.push([new THREE.CylinderGeometry(0.042, 0.042, 0.012, 14), T(0.1 + cr() * 0.7, sy + 0.007, -0.2 + cr() * 0.45, (cr() - 0.5) * 0.3, 0, (cr() - 0.5) * 0.3)]);
  g.add(mesh(merge(coins), M.gold(), false));
  // ledger book
  g.add(mesh(merge([[new THREE.BoxGeometry(0.32, 0.05, 0.24), T(-0.2, sy + 0.025, 0.2, 0, 0.2, 0)]]), M.paintRed(), false));
  // oil lamp
  const lx = 1.12, lz = -0.12;
  g.add(mesh(merge([
    [new THREE.CylinderGeometry(0.07, 0.09, 0.05, 12), T(lx, sy + 0.025, lz)],
    [new THREE.CylinderGeometry(0.05, 0.07, 0.07, 12), T(lx, sy + 0.08, lz)],
    [new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12), T(lx, sy + 0.32, lz)],
    [new THREE.TorusGeometry(0.06, 0.008, 6, 12), T(lx, sy + 0.38, lz, 0, 0, 0)],
  ]), M.brass(), false));
  const lampGlass = new THREE.MeshStandardMaterial({ name: 'Emissive_Glass', color: '#ffe2b0', emissive: '#ffb35a', emissiveIntensity: 3.2, roughness: 0.2 });
  const lg = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), lampGlass); lg.scale.y = 1.7; lg.position.set(lx, sy + 0.2, lz); g.add(lg);
  // jars of ore on the shelves (little glowing specks)
  const jarCols = ['#ff9a3c', '#5aa2ff', '#4dffa6', '#ff9cf5', '#7fd4ff', '#ffd25e'];
  const jarMats = jarCols.map((c) => new THREE.MeshStandardMaterial({ name: 'Emissive_Ore', color: '#222', emissive: c, emissiveIntensity: 1.6, roughness: 0.3 }));
  const jarGlass = new THREE.MeshStandardMaterial({ name: 'JarGlass', color: '#9fb4c0', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.35, depthWrite: false });
  const jr = rng(9);
  for (const [y, n] of [[1.525, 7], [1.975, 6]]) {
    for (let i = 0; i < n; i++) {
      const x = -1.1 + (i / (n - 1)) * 2.2 + (jr() - 0.5) * 0.08;
      const h = 0.14 + jr() * 0.1;
      const content = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, h * 0.6, 8), jarMats[Math.floor(jr() * jarMats.length)]);
      content.position.set(x, y + h * 0.3, -0.45);
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, h, 10), jarGlass);
      jar.position.set(x, y + h / 2, -0.45);
      g.add(content, jar);
    }
  }
  // gold sack by the counter
  const sack = new THREE.SphereGeometry(0.24, 12, 10); sack.scale(1, 1.1, 1); sack.translate(1.6, 0.24, 0.35);
  const sackTie = new THREE.CylinderGeometry(0.06, 0.1, 0.12, 8); sackTie.translate(1.6, 0.52, 0.35);
  g.add(mesh(merge([[sack], [sackTie]]), new THREE.MeshStandardMaterial({ name: 'Burlap', color: '#7a6040', roughness: 1 })));
  return { group: g, lampGlass, lamp: new THREE.Vector3(lx, sy + 0.24, lz), coinsTop: new THREE.Vector3(0.4, sy + 0.12, 0.1) };
}

// ------------------------------------------------------------------------------------------------ machine pad
function ringGeometryPolar(r0, r1, segs, repeat = 1) {
  const g = new THREE.RingGeometry(r0, r1, segs, 1);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    let a = Math.atan2(y, x) / (Math.PI * 2); if (a < 0) a += 1;
    uv.setXY(i, a * repeat, (Math.hypot(x, y) - r0) / (r1 - r0));
  }
  // fix seam: duplicate vertices exist at angle 0 and 2π (RingGeometry repeats the first column)
  for (let i = 0; i < p.count; i++) { const col = i % (segs + 1); if (col === segs) uv.setX(i, repeat); }
  g.rotateX(-Math.PI / 2);
  return g;
}
const padGeos = {};
function buildPad(index) {
  const g = new THREE.Group(); g.name = 'pad';
  const R = LAYOUT.padRadius;
  if (!padGeos.plate) {
    padGeos.plate = new THREE.CylinderGeometry(R - 0.04, R, 0.1, 56); padGeos.plate.translate(0, 0.05, 0);
    const uv = padGeos.plate.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 4);
    padGeos.rim = new THREE.CylinderGeometry(R + 0.03, R + 0.06, 0.07, 56, 1, true); padGeos.rim.translate(0, 0.035, 0);
    padGeos.hazard = ringGeometryPolar(R - 0.27, R - 0.07, 96, 1); padGeos.hazard.translate(0, 0.103, 0);
    padGeos.glow = ringGeometryPolar(R - 0.38, R - 0.31, 96, 1); padGeos.glow.translate(0, 0.104, 0);
    const bolts = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; bolts.push([new THREE.CylinderGeometry(0.025, 0.03, 0.03, 6), T(Math.cos(a) * (R - 0.17), 0.11, Math.sin(a) * (R - 0.17))]); }
    const mount = new THREE.BoxGeometry(0.85, 0.03, 0.85); mount.rotateY(Math.PI / 4); mount.translate(0, 0.112, 0);
    padGeos.mount = merge([[mount], ...bolts]);
    padGeos.beacon = new THREE.CylinderGeometry(R - 0.34, R - 0.3, 2.4, 40, 1, true); padGeos.beacon.translate(0, 1.2 + 0.1, 0);
    const t = treadTextures();
    padGeos.plateMat = new THREE.MeshStandardMaterial({ name: 'TreadPlate', color: '#5b5f63', metalness: 0.85, roughness: 0.45, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.9, 0.9), roughnessMap: M.steel().roughnessMap });
    padGeos.hazardMat = new THREE.MeshStandardMaterial({ name: 'Hazard', map: hazardTexture(), roughness: 0.65, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -1 });
  }
  g.add(mesh(padGeos.plate, padGeos.plateMat, false, true), mesh(padGeos.rim, M.darkIron(), false, true), mesh(padGeos.hazard, padGeos.hazardMat, false, true), mesh(padGeos.mount, M.darkIron(), false, true));
  // the glowing status ring lives outside the swappable group so a GLB pad still pulses
  const glowMat = new THREE.MeshStandardMaterial({ name: 'Emissive_PadRing', color: '#000000', emissive: '#3fd8ff', emissiveIntensity: 1, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
  const glow = mesh(padGeos.glow, glowMat, false, false);
  const beaconMat = volumeMaterial({ color: '#3fd8ff', intensity: 0, top: 0.0, bottom: 1.0, streaks: 0.6 });
  const beacon = new THREE.Mesh(padGeos.beacon, beaconMat); beacon.renderOrder = 3;
  const sh = blobShadow(R * 2.6, R * 2.6, 0.55);
  return { group: g, glow, glowMat, beaconMat, beacon, shadow: sh, index };
}

// ------------------------------------------------------------------------------------------------ pad build sites
/** A pad you still have to buy (LAYOUT.pads[i].cost): surveyor's stakes, a rope ring, a chalk circle, a crate of
 *  bolts, a stack of tread plates and a little sign with the price. The real pad appears when it's built. */
function buildSite(i) {
  const p = LAYOUT.pads[i], R = LAYOUT.padRadius;
  const g = new THREE.Group(); g.name = `pad-site-${i}`;
  const rope = new THREE.MeshStandardMaterial({ name: 'Rope', color: '#b89a6a', roughness: 1 });
  const chalk = new THREE.MeshStandardMaterial({ name: 'Chalk', color: '#e8dfc8', roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 });
  const parts = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const st = new THREE.BoxGeometry(0.07, 0.56, 0.07);
    parts.push([st, T(Math.cos(a) * (R + 0.08), 0.26, Math.sin(a) * (R + 0.08), Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08)]);
    const tip = new THREE.BoxGeometry(0.09, 0.05, 0.09);
    parts.push([tip, T(Math.cos(a) * (R + 0.08), 0.56, Math.sin(a) * (R + 0.08))]);
  }
  g.add(mesh(merge(parts), M.timber(), true, true));
  const ring = new THREE.TorusGeometry(R + 0.08, 0.013, 4, 48); ring.rotateX(Math.PI / 2); ring.translate(0, 0.44, 0);
  g.add(mesh(ring, rope, false, false));
  const circle = ringGeometryPolar(R * 0.86, R * 0.92, 64, 1); circle.translate(0, 0.012, 0);
  g.add(mesh(circle, chalk, false, true));
  const cross = merge([[new THREE.BoxGeometry(R * 0.9, 0.004, 0.035), T(0, 0.012, 0, 0, Math.PI / 4)], [new THREE.BoxGeometry(R * 0.9, 0.004, 0.035), T(0, 0.012, 0, 0, -Math.PI / 4)]]);
  g.add(mesh(cross, chalk, false, true));
  // supplies: a crate and a stack of tread plates waiting to be laid
  const crate = mesh(new THREE.BoxGeometry(0.38, 0.32, 0.38), M.plank(), true, true); crate.position.set(-R * 0.35, 0.16, -R * 0.4); crate.rotation.y = 0.4;
  const plates = mesh(merge([0, 1, 2, 3].map((k) => [new THREE.BoxGeometry(0.62, 0.035, 0.44), T(R * 0.35, 0.02 + k * 0.038, -R * 0.3, 0, 0.2 + k * 0.08)])), M.steel(), true, true);
  g.add(crate, plates);
  // price sign facing away from the rock (the player walks up from outside the ring): a plain dark board + one
  // painted face (two draws, not the six of a per-face multi-material box)
  const st = signTextures('BUILD SITE', { glyph: '⚒', sub: `NEW MACHINE PAD · ${p.cost.toLocaleString('en-US')} GOLD`, color: '#7fd4ff' });
  const sw = 1.1, sh = sw / st.aspect;
  const board = mesh(new THREE.BoxGeometry(sw, sh, 0.06), M.darkWood(), false, true);
  board.position.set(0, 1.0, R + 0.4);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(sw * 0.98, sh * 0.96), new THREE.MeshStandardMaterial({ name: 'Sign', map: st.map, emissiveMap: st.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.85, roughness: 0.8 }));
  face.position.set(0, 1.0, R + 0.4 - 0.031); face.rotation.y = Math.PI; // local +Z points at the rock: face outward
  const post = mesh(new THREE.BoxGeometry(0.07, 1.1, 0.07), M.timber(), true, true); post.position.set(0, 0.55, R + 0.35);
  g.add(post, board, face);
  mergeByMaterial(g); // stakes + post, chalk circle + cross → one mesh each
  return g;
}

// ------------------------------------------------------------------------------------------------ signage
function buildSign(text, opts) {
  const t = signTextures(text, opts);
  const w = opts.width || 2.4, h = w / t.aspect;
  const mat = new THREE.MeshStandardMaterial({ name: 'Sign', map: t.map, emissiveMap: t.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.85, roughness: 0.8 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [M.darkWood(), M.darkWood(), M.darkWood(), M.darkWood(), mat, M.darkWood()]);
  board.castShadow = false;
  const g = new THREE.Group();
  g.add(board);
  // hanging chains/brackets above the board
  for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), M.darkIron());
    c.position.set(sx * w * 0.4, h / 2 + 0.25, 0); g.add(c);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.06, 0.06), M.darkIron()); bar.position.y = h / 2 + 0.5; g.add(bar);
  return { group: g, mat, height: h };
}

// ------------------------------------------------------------------------------------------------ public
/**
 * Build every station at its LAYOUT position. Returns handles for animation (lights are created by the caller
 * through `addLight(kind, light)` so the lighting rig can flicker/tint them).
 */
export { buildSign };
export function buildStations(ctx, root, addLight) {
  const swap = (name, group) => { try { const p = ctx.assets?.swapIn?.(name, group); p?.catch?.(() => {}); return p; } catch { return null; } };
  const out = { pads: [], ticking: [] };

  // beta: a station that isn't built yet starts hidden (so it stays out of the static batch and can appear later);
  // its construction site is drawn by src/world/buildBoard.js. Lights stay outside (the light count never changes).
  const holderFor = (id) => {
    const h = new THREE.Group(); h.name = `station-${id}`;
    h.visible = stationBuilt(ctx.state, id);
    return h;
  };

  // ---- forge
  {
    const L = LAYOUT.forge;
    const holder = holderFor('forge');
    root.add(holder);
    const base = new THREE.Group(); base.position.set(L.x, 0, L.z); base.rotation.y = L.facing;
    const f = buildForge();
    base.add(f.group);
    base.add(blobShadow(3.6, 2.6, 0.7));
    holder.add(base);
    const fswap = swap('forge', f.group);
    fswap?.then?.((ok) => { if (!ok) return; f.group.traverse((o) => { if (o.isMesh && o.material?.name?.startsWith?.('Emissive_')) f.glbCoals.push(o.material); }); });
    base.updateMatrixWorld(true);
    // chimney pipe up into the ceiling (separate from the swappable model)
    const top = f.chimneyTop.clone().applyMatrix4(base.matrixWorld);
    const ceil = ceilingAt(top.x, top.z) + 0.4;
    const len = Math.max(1, ceil - top.y);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, len, 14, 1, true), M.darkIron());
    pipe.position.set(top.x, top.y + len / 2, top.z); holder.add(pipe);
    const bands = []; for (let y = 1.2; y < len; y += 1.6) bands.push([new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14), T(0, -len / 2 + y, 0)]);
    if (bands.length) { const b = new THREE.Mesh(merge(bands), M.rust()); b.position.copy(pipe.position); holder.add(b); }
    // sign hanging in front of the chimney pipe from an iron bracket
    const sign = buildSign('FORGE', { glyph: '⚒', sub: 'UPGRADE CARDS WITH ORE SHARDS', color: '#ffb066', width: 2.5 });
    const signAt = new THREE.Vector3(-0.25, 3.32, 0.34).applyMatrix4(base.matrixWorld);
    sign.group.position.copy(signAt);
    sign.group.rotation.y = L.facing + 0.3;
    holder.add(sign.group);
    const brk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), M.darkIron());
    brk.position.set((top.x + signAt.x) / 2, 3.32 + sign.height / 2 + 0.5, (top.z + signAt.z) / 2); brk.lookAt(top.x, brk.position.y, top.z);
    brk.scale.z = Math.max(0.5, top.distanceTo(new THREE.Vector3(signAt.x, top.y, signAt.z)) / 0.4);
    holder.add(brk);
    const light = new THREE.PointLight('#ff7a30', 15, 11, 2);
    light.position.copy(f.mouth.clone().add(new THREE.Vector3(0, 0.35, 1.1)).applyMatrix4(base.matrixWorld));
    root.add(light);
    addLight('forge', light);
    out.forge = { ...f, base, holder, light, sign, anvilWorld: f.anvilTop.clone().applyMatrix4(base.matrixWorld), mouthWorld: f.mouth.clone().applyMatrix4(base.matrixWorld), chimneyWorld: top };
    ctx.addCollider({ x: L.x, z: L.z, r: 1.45 });
    const off = new THREE.Vector3(-1.2, 0, 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), L.facing);
    ctx.addCollider({ x: L.x + off.x, z: L.z + off.z, r: 0.5 });
  }

  // ---- sell counter
  {
    const L = LAYOUT.shop;
    const holder = holderFor('shop');
    root.add(holder);
    const base = new THREE.Group(); base.position.set(L.x, 0, L.z); base.rotation.y = L.facing;
    const c = buildCounter();
    base.add(c.group, blobShadow(3.6, 1.9, 0.75));
    holder.add(base);
    swap('shop_counter', c.group);
    base.updateMatrixWorld(true);
    const sign = buildSign('SELL COUNTER', { glyph: '◆', sub: 'CARDS → GOLD', color: '#ffd25e', width: 2.6 });
    holder.add(sign.group);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), M.timber());
      p.position.copy(new THREE.Vector3(sx * 1.33, 3.2, -0.48).applyMatrix4(base.matrixWorld)); p.rotation.y = L.facing; holder.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.08), M.darkIron());
    bar.position.copy(new THREE.Vector3(0, 3.92, -0.48).applyMatrix4(base.matrixWorld)); bar.rotation.y = L.facing; holder.add(bar);
    sign.group.position.copy(new THREE.Vector3(0, 3.92 - sign.height / 2 - 0.5, -0.4).applyMatrix4(base.matrixWorld));
    sign.group.rotation.set(0, L.facing - 0.3, 0);
    const light = new THREE.PointLight('#ffb766', 9, 9, 2);
    light.position.copy(c.lamp.clone().add(new THREE.Vector3(0, 0.2, 0.3)).applyMatrix4(base.matrixWorld));
    root.add(light);
    addLight('counter', light);
    out.counter = { ...c, base, holder, light, sign, coinsWorld: c.coinsTop.clone().applyMatrix4(base.matrixWorld) };
    ctx.addCollider({ x: L.x, z: L.z, r: 1.45 });
  }
  // ---- machine pads
  LAYOUT.pads.forEach((p, i) => {
    const pad = buildPad(i);
    const holder = new THREE.Group(); holder.position.set(p.x, 0, p.z); holder.rotation.y = Math.atan2(-p.x, -p.z);
    holder.add(pad.group, pad.glow, pad.beacon, pad.shadow);
    root.add(holder);
    swap('pad', pad.group);
    // build sites: the pad stays hidden behind a roped-off site until it's bought (kept out of the static batch)
    let site = null;
    if (p.cost) {
      site = buildSite(i);
      site.position.copy(holder.position); site.rotation.y = holder.rotation.y;
      root.add(site);
      const sync = () => { const built = (ctx.state?.padsBuilt || []).includes(i); holder.visible = built; site.visible = !built; };
      sync();
      ctx.events?.on?.('pad:built', sync);
      ctx.events?.on?.('save:loaded', sync);
    }
    out.pads.push({ ...pad, holder, site, buildSite: !!p.cost, level: 0, focus: 0 });
  });
  return out;
}
