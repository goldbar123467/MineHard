// BEDROCK VAULT — Undertown: the mining company's town. A big warm cavern (68 × 52 m) with seven buildings around a
// yard where the player lays minecart track (rails module) on a 2 m grid. This module builds the place and answers
// "where is what"; the feature modules (business, rails, gacha, logistics) put their interactables at the building
// doors and station platforms it reports. OWNER: lead (round 3; parts in src/world/undertown/* by the undertown agent).
//
//   ctx.undertown.root()               → Group at the room centre (local = TOWN coords), NOT static-batched: add
//                                        animated / interactive things here
//   ctx.undertown.building(id)         → { group (building-local, not batched), front (world Vector3 at the door),
//                                        facing, sign (world Vector3) }
//   ctx.undertown.stationWorld(id)     → world Vector3 of a station cell (townStations())
//   ctx.undertown.cellBlocked(c, r)    → true where track may not go (buildings, platforms, decor, walls)
//   ctx.undertown.anchor(name)         → 'square' | 'fountain' | 'entry' | building id
//   ctx.undertown.mood                 → lighting mood (cavern.js borrows the mine's lights for it via ctx.rooms.mood)
//
// Performance: everything static is merged after the GLBs land (batchStatic; plain colours baked on Lambert tiers);
// the town adds no lights (it borrows the mine's, like the other rooms); only the current zone is drawn.

import * as THREE from 'three';
import { ZONES, TOWN, DAY, townStations, townCellOfLocal } from '../core/data.js';
import { townMats, Parts, HDR } from './undertown/kit.js';
import { buildBuilding } from './undertown/buildings.js';
import {
  lampPost, bench, fountain, townSign, platform, planter, mushrooms, crate, barrel, shoring, hangingLantern, crystals,
  festoon, bunting, signFace,
} from './undertown/props.js';
import { buildTownTunnel, buildMineMouth } from './undertown/mouth.js';
import { makeFrame, townMouthFrame } from './rooms/mouths.js';
import { buildRoomShell, roomMaterials } from './rooms/shell.js';
import { batchStatic, buildShadowProxy } from './batch.js';
import { createSimplifier } from './simplify.js';

const Z = ZONES.undertown;
const CX = Z.center.x, CZ = Z.center.z;

/** Warm sandstone + timber cavern. */
const PALETTE = {
  bands: ['#8c725a', '#6e5a48', '#9c7e62', '#5e4c3e', '#86684e'], rust: '#9a6a3a', ceil: '#2c241e', drip: '#6a5a4a', rubble: '#7a6450',
  floor: (lx, lz, c) => c.setRGB(0.58, 0.47, 0.37),
};
const EXIT_PATH = [[0, 0, 0.3], [0, 0, -2.4], [-0.3, 0.2, -5.0], [-1.3, 0.55, -7.8], [-3.0, 0.95, -9.9]];

// where things stand in the yard (local coords: relative to the room centre)
export const SQUARE = { x: 0, z: 4 };
export const BENCHES = [{ x: -4.3, z: 4, ry: Math.PI / 2 }, { x: 4.3, z: 4, ry: -Math.PI / 2 }, { x: 0, z: -0.4, ry: 0 }];
export const PLAZA_LAMPS = [[-6.6, -1.2], [6.6, -1.2], [-6.6, 9.2], [6.6, 9.2]];
const WALL_LAMPS = [[-31.6, 4], [31.6, 4], [-31.6, -13], [31.6, -13], [-31.6, 21], [31.6, 21], [-8.6, 24.2], [8.6, 24.2], [-24, -24.4], [24, -24.4]];
export const WELCOME = { x: -5.2, z: 15.8, ry: 0.18 };

export function create(ctx) {
  const scene = ctx.scene;
  const Q = ctx.quality?.tier || {};
  const lowTier = !!Q.lambert;
  const detail = Q.geoScale ?? 1;
  const names = Object.fromEntries(Object.entries(TOWN.buildings).map(([k, b]) => [k, b.name]));
  const M = townMats(names);

  const swap = (name, g, onSwap, keep) => {
    try { const p = ctx.assets?.swapIn?.(name, g, keep ? { keep } : undefined); p?.then?.((ok) => { if (ok && onSwap) onSwap(g); })?.catch?.(() => {}); } catch { /* optional */ }
  };
  /** Put a painted name face (atlas plane) onto the GLB's own blank `sign` board, in `space` coordinates. */
  function fitFaceToSign(face, space, glbRoot, key) {
    const board = glbRoot.getObjectByName('sign');
    if (!board) return false;
    space.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(space.matrixWorld).invert();
    const box = new THREE.Box3(), mtx = new THREE.Matrix4();
    board.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(mtx.multiplyMatrices(inv, o.matrixWorld)));
    });
    if (box.isEmpty()) return false;
    const size = box.getSize(new THREE.Vector3());
    const aspect = M.atlas.uv(key).aspect;
    let fw = size.x * 0.92, fh = fw / aspect;
    if (fh > size.y * 0.88) { fh = size.y * 0.88; fw = fh * aspect; }
    face.geometry.dispose();
    face.geometry = signFace(M, key, { w: fw, h: fh }).geometry;
    face.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.max.z + 0.012);
    face.quaternion.identity();
    face.visible = true;
    return true;
  }
  const W = (x, y, z) => new THREE.Vector3(CX + x, y, CZ + z);

  // ---------------------------------------------------------------------------------------------- groups
  // statik: merged into a few draw calls once the GLBs land · live: animated / per-object · terrain: the cave shell
  const statik = new THREE.Group(); statik.name = 'undertown-static';
  const live = new THREE.Group(); live.name = 'undertown-live';
  const terrain = new THREE.Group(); terrain.name = 'undertown-terrain';
  scene.add(statik, live, terrain);
  const layout = new THREE.Group(); layout.name = 'undertown-layout'; layout.position.set(CX, 0, CZ); statik.add(layout);
  const dynRoot = new THREE.Group(); dynRoot.name = 'undertown-root'; dynRoot.position.set(CX, 0, CZ); live.add(dynRoot);

  // ---------------------------------------------------------------------------------------------- track grid
  const blocked = new Uint8Array(TOWN.cols * TOWN.rows);
  const cellIndex = (c, r) => (c < 0 || r < 0 || c >= TOWN.cols || r >= TOWN.rows ? -1 : r * TOWN.cols + c);
  const cellCenterLocal = (c, r) => ({ x: -Z.hw + (c + 0.5) * TOWN.cell, z: -Z.hd + (r + 0.5) * TOWN.cell });
  /** Block every cell whose centre is inside an oriented rectangle (local coords) grown by `pad`. */
  function blockRect(x, z, hw, hd, yaw = 0, pad = 0.2) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    for (let r = 0; r < TOWN.rows; r++) for (let c = 0; c < TOWN.cols; c++) {
      const p = cellCenterLocal(c, r), wx = p.x - x, wz = p.z - z;
      const lx = wx * cs - wz * sn, lz = wx * sn + wz * cs;
      if (Math.abs(lx) <= hw + pad && Math.abs(lz) <= hd + pad) blocked[cellIndex(c, r)] = 1;
    }
  }
  function blockCircle(x, z, rad) {
    for (let r = 0; r < TOWN.rows; r++) for (let c = 0; c < TOWN.cols; c++) {
      const p = cellCenterLocal(c, r);
      if (Math.hypot(p.x - x, p.z - z) <= rad) blocked[cellIndex(c, r)] = 1;
    }
  }
  const collide = (c) => ctx.addCollider({ zone: 'undertown', ...c });
  const colliderAt = (x, z, r) => collide({ x: CX + x, z: CZ + z, r });
  const boxCollider = (x, z, hw, hd, yaw) => collide({ x: CX + x, z: CZ + z, hw, hd, yaw });

  // ---------------------------------------------------------------------------------------------- cave shell
  const exitFrame = makeFrame(new THREE.Vector3(Z.exit.x, 0, Z.exit.z + 0.85), Math.PI);
  const shell = buildRoomShell({
    id: 'undertown', Z, palette: PALETTE, detail, seed: 77, exitFrame,
    rubble: (Q.rubble ?? 1) * 0.4, keepClear: [{ x: 0, z: 0, r: 29 }], stalactites: 26, wallPad: 0.9, vaultRise: 1.6,
  });
  terrain.add(shell.group);
  if (Q.lambertTerrain && !Q.lambert) createSimplifier(terrain, { keepNormalMap: true });
  // the rounded corners of the shell: no track in the corner cells
  for (let r = 0; r < TOWN.rows; r++) for (let c = 0; c < TOWN.cols; c++) {
    const p = cellCenterLocal(c, r);
    const qx = Math.abs(p.x) - (Z.hw - 2.4), qz = Math.abs(p.z) - (Z.hd - 2.4);
    if (qx > 0 && qz > 0 && Math.hypot(qx, qz) > 1.6) blocked[cellIndex(c, r)] = 1;
  }

  // ---------------------------------------------------------------------------------------------- yard floor
  // packed earth with the faint 2 m surveyor's grid (UV = (local + half size) / 8 → texture tile edges = cell edges),
  // brighter in the middle of the yard, darker toward the walls; a cobbled square around the fountain
  {
    const sx = 34, sz = 26;
    const g = new THREE.PlaneGeometry(Z.hw * 2, Z.hd * 2, sx, sz);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      uv.setXY(i, (x + Z.hw) / 8, (z + Z.hd) / 8);
      const edge = Math.max(Math.abs(x) / Z.hw, Math.abs(z) / Z.hd);
      const k = 0.74 - 0.26 * THREE.MathUtils.smoothstep(edge, 0.55, 1.0);
      col[i * 3] = k; col[i * 3 + 1] = k * 0.98; col[i * 3 + 2] = k * 0.94;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const floor = new THREE.Mesh(g, M.yard);
    floor.name = 'undertown-yard'; floor.position.y = 0.03; floor.receiveShadow = true;
    layout.add(floor);
    const cg = new THREE.CircleGeometry(5.6, 40);
    cg.rotateX(-Math.PI / 2);
    const cp = cg.attributes.position, cuv = cg.attributes.uv;
    const cc = new Float32Array(cp.count * 3);
    for (let i = 0; i < cp.count; i++) {
      cuv.setXY(i, cp.getX(i) / 1.6, cp.getZ(i) / 1.6);
      const k = 0.8 - 0.1 * (Math.hypot(cp.getX(i), cp.getZ(i)) / 5.6);
      cc[i * 3] = k; cc[i * 3 + 1] = k; cc[i * 3 + 2] = k;
    }
    cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const square = new THREE.Mesh(cg, M.cobble);
    square.name = 'undertown-square'; square.position.set(SQUARE.x, 0.045, SQUARE.z); square.receiveShadow = true;
    layout.add(square);
  }

  // ---------------------------------------------------------------------------------------------- buildings
  const buildings = {};
  const glowSpots = []; // local positions of warm lamps (mood point-light slots)
  const tmpV = new THREE.Vector3();
  for (const [id, b] of Object.entries(TOWN.buildings)) {
    const wrap = new THREE.Group(); wrap.name = `building-${id}`;
    wrap.position.set(b.pos.x, 0, b.pos.z); wrap.rotation.y = b.facing;
    layout.add(wrap);
    const dyn = new THREE.Group(); dyn.name = `building-${id}-dyn`;
    dyn.position.copy(wrap.position); dyn.rotation.copy(wrap.rotation);
    dynRoot.add(dyn);
    let r = null;
    try { r = buildBuilding(id, M); } catch (err) { console.error('[undertown] building', id, err); }
    if (!r) continue;
    wrap.add(r.model);
    // painted name board (atlas face) on the procedural sign
    const boardH = r.sign.h ?? r.sign.w / M.atlas.uv(id).aspect;
    const face = signFace(M, id, { w: r.sign.w, h: boardH }, new THREE.Matrix4().makeTranslation(r.sign.x, r.sign.y, r.sign.z));
    wrap.add(face);
    // animated parts live outside the static batch (same world transform)
    wrap.updateMatrixWorld(true);
    if (r.cage) dyn.attach(r.cage);
    if (r.wheel) dyn.attach(r.wheel);
    for (const l of r.lamps || []) glowSpots.push(wrap.localToWorld(tmpV.set(l.x, l.y, l.z)).clone().sub(layout.position));
    const doorLocal = new THREE.Vector3(r.door?.x ?? 0, 0, (r.door?.z ?? b.size.d / 2 + 0.8));
    const info = {
      id, wrap, group: dyn, facing: b.facing, cage: r.cage || null, wheel: r.wheel || null, shelves: r.shelves || null,
      doorLocal, front: W(0, 0, 0), sign: W(0, 0, 0),
    };
    const refresh = () => {
      wrap.updateMatrixWorld(true);
      info.front.copy(wrap.localToWorld(tmpV.copy(info.doorLocal)));
      info.front.y = 0;
      info.sign.copy(face.getWorldPosition(tmpV));
    };
    refresh();
    buildings[id] = info;
    // Blender building: keep the painted name, now on the GLB's own `sign` board
    swap(`building_${id}`, r.model, (g) => {
      fitFaceToSign(face, wrap, g, id);
      // the Blender lift brings its own cage
      const cage = g.getObjectByName('cage');
      if (cage) { wrap.updateMatrixWorld(true); if (info.cage) info.cage.removeFromParent(); dyn.attach(cage); info.cage = cage; info.cageBase = cage.position.y; }
      refresh();
    });
    // footprint: collider + no track (open-fronted shed and vault: only the back and side walls block)
    const hw = b.size.w / 2, hd = b.size.d / 2;
    if (id === 'shed' || id === 'vault') {
      const back = 1.6;
      const fwdX = Math.sin(b.facing), fwdZ = Math.cos(b.facing), sideX = Math.cos(b.facing), sideZ = -Math.sin(b.facing);
      boxCollider(b.pos.x - fwdX * (hd - back / 2), b.pos.z - fwdZ * (hd - back / 2), hw - 0.1, back / 2, b.facing);
      for (const s of [-1, 1]) boxCollider(b.pos.x + sideX * s * (hw - 0.25), b.pos.z + sideZ * s * (hw - 0.25), 0.25, hd - 0.1, b.facing);
    } else {
      boxCollider(b.pos.x, b.pos.z, hw - 0.12, hd - 0.12, b.facing);
    }
    blockRect(b.pos.x, b.pos.z, hw, hd, b.facing, 0.3);
  }

  // ---------------------------------------------------------------------------------------------- station platforms
  const stations = townStations();
  const stationInfo = {};
  for (const [id, s] of Object.entries(stations)) {
    const b = TOWN.buildings[id];
    const facing = b ? b.facing : Math.PI; // the tunnel platform faces the yard (−Z)
    const fx = Math.sin(facing), fz = Math.cos(facing);
    // the deck sits between the building door and the track cell, its +Z (yellow safety line) toward the track
    const px = s.x - fx * 1.6, pz = s.z - fz * 1.6;
    const pl = platform(M);
    pl.group.position.set(px, 0, pz); pl.group.rotation.y = facing;
    layout.add(pl.group);
    const key = b ? id : 'tunnel';
    const face = signFace(M, key, { w: pl.face.w, h: pl.face.h }, new THREE.Matrix4().makeTranslation(pl.face.x, pl.face.y, pl.face.z));
    pl.group.add(face);
    const back = signFace(M, key, { w: pl.face.w, h: pl.face.h }, new THREE.Matrix4().compose(new THREE.Vector3(pl.face.x, pl.face.y, pl.face.z - 0.07), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), new THREE.Vector3(1, 1, 1)));
    pl.group.add(back);
    swap('station_platform', pl.group, (g) => { if (fitFaceToSign(face, pl.group, g, key)) back.visible = false; }, [face, back]);
    pl.group.updateMatrixWorld(true);
    const lamp = pl.group.localToWorld(pl.light.clone());
    colliderAt(lamp.x - CX, lamp.z - CZ, 0.16);
    glowSpots.push(lamp.clone().sub(layout.position));
    blockRect(px, pz, 1.0, 0.6, facing, 0.05);
    const cell = townCellOfLocal(s.x, s.z);
    stationInfo[id] = { ...s, cell, world: W(s.x, 0, s.z) };
  }

  // ---------------------------------------------------------------------------------------------- town decor
  const P = new Parts();
  // the square: fountain + benches + four lamps
  const fnt = fountain(M);
  fnt.group.position.set(SQUARE.x, 0.045, SQUARE.z);
  layout.add(fnt.group);
  swap('town_fountain', fnt.group);
  colliderAt(SQUARE.x, SQUARE.z, 1.45);
  blockCircle(SQUARE.x, SQUARE.z, 2.1);
  for (const bn of BENCHES) {
    const g = bench(M).group;
    g.position.set(bn.x, 0.045, bn.z); g.rotation.y = bn.ry;
    layout.add(g); swap('town_bench', g);
    boxCollider(bn.x, bn.z, 0.9, 0.32, bn.ry);
    blockRect(bn.x, bn.z, 0.9, 0.35, bn.ry, 0.1);
  }
  const lamps = [];
  for (const [x, z] of [...PLAZA_LAMPS, ...WALL_LAMPS]) {
    const lp = lampPost(M);
    lp.group.position.set(x, 0, z);
    layout.add(lp.group); swap('lamp_post', lp.group);
    colliderAt(x, z, 0.2);
    blockCircle(x, z, 0.4);
    lamps.push({ x, y: lp.light?.y ?? 3.0, z });
  }
  // the welcome sign near the entrance (front faces the player walking in)
  {
    const ts = townSign(M);
    ts.group.position.set(WELCOME.x, 0, WELCOME.z); ts.group.rotation.y = WELCOME.ry;
    layout.add(ts.group);
    const wface = signFace(M, 'welcome', { w: ts.face.w, h: ts.face.h }, new THREE.Matrix4().makeTranslation(ts.face.x, ts.face.y, ts.face.z));
    ts.group.add(wface);
    swap('town_sign', ts.group, (g) => fitFaceToSign(wface, ts.group, g, 'welcome'), [wface]);
    boxCollider(WELCOME.x, WELCOME.z, 1.45, 0.2, WELCOME.ry);
    blockRect(WELCOME.x, WELCOME.z, 1.5, 0.3, WELCOME.ry, 0.1);
  }
  // planters with glowing mushrooms along the plaza + by the entrance
  [[-8.2, 4, Math.PI / 2], [8.2, 4, -Math.PI / 2], [-2.6, 18.4, 0], [2.6, 18.4, 0]].forEach(([x, z, ry], i) => {
    planter(P, M, x, z, ry, 11 + i, { glow: i % 2 ? '#ffb45a' : '#5ff0c8' });
    blockCircle(x, z, 0.5); colliderAt(x, z, 0.45);
  });
  // crates, barrels and ore bins by the working buildings (against the walls, off the track lines)
  const clutter = [
    ['crate', -30.2, 18.6, 0.3], ['crate', -29.4, 19.9, -0.2, 0.8], ['barrel', -31.3, 17.2], ['barrel', -30.6, 16.4],
    ['crate', 30.4, 18.8, -0.4], ['barrel', 31.2, 17.4], ['barrel', 30.4, 16.6], ['crate', 29.6, 20.0, 0.1, 0.75],
    ['crate', -30.6, -10.6, 0.2], ['barrel', -31.2, -9.2], ['crate', 30.8, -10.4, -0.3], ['barrel', 31.3, -11.8],
    ['barrel', -22.2, -24.0], ['crate', 22.0, -24.0, 0.4], ['crate', -6.2, -24.2, -0.2, 0.8], ['barrel', 6.4, -24.0],
  ];
  for (const [kind, x, z, ry = 0, s = 1] of clutter) {
    if (kind === 'crate') crate(P, M, x, z, ry, s); else barrel(P, M, x, z);
    colliderAt(x, z, kind === 'crate' ? 0.48 * s : 0.34);
    blockCircle(x, z, 0.8);
  }
  mushrooms(P, M, -31.2, -2, 4, 7); mushrooms(P, M, 31.2, 8, 5, 7, '#ffb45a'); mushrooms(P, M, -12, -24.4, 6, 6);
  mushrooms(P, M, 12, -24.4, 7, 6, '#c99bff'); mushrooms(P, M, -31, 10, 8, 5); mushrooms(P, M, 31, -20, 9, 5, '#5ff0c8');
  // timber shoring along the walls; lanterns hang from them
  const shorings = [];
  const wallSpots = [];
  for (let x = -26; x <= 26; x += 13) if (Math.abs(x) > 4) wallSpots.push([x, Z.hd - 0.3, Math.PI]); // entrance wall (faces −Z)
  for (const z of [-16, 4, 21]) { wallSpots.push([-Z.hw + 0.3, z, Math.PI / 2]); wallSpots.push([Z.hw - 0.3, z, -Math.PI / 2]); }
  for (const x of [-30, -8, 8, 30]) wallSpots.push([x, -Z.hd + 0.3, 0]);
  for (const [x, z, ry] of wallSpots) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
    const hook = shoring(P, M, m, { w: 3.2, h: 4.8 });
    shorings.push(hook);
    if (hook) hangingLantern(P, M, hook, 0.6);
  }
  // high festoon strings across the yard + big lanterns hanging from the ceiling
  const H = Z.ceiling;
  festoon(P, M, new THREE.Vector3(-30, 9.2, 20), new THREE.Vector3(30, 9.2, -20), { sag: 1.6, spacing: 0.9 });
  festoon(P, M, new THREE.Vector3(30, 9.0, 20), new THREE.Vector3(-30, 9.0, -20), { sag: 1.6, spacing: 0.9 });
  festoon(P, M, new THREE.Vector3(-30, 8.4, 0), new THREE.Vector3(30, 8.4, 0), { sag: 1.2, spacing: 0.8, colors: ['#ffd88a', '#ff9a6a', '#9fe8ff', '#ffcf7a'] });
  bunting(P, M, new THREE.Vector3(-6.6, 3.15, -1.2), new THREE.Vector3(6.6, 3.15, -1.2), { sag: 0.5 });
  bunting(P, M, new THREE.Vector3(-6.6, 3.15, 9.2), new THREE.Vector3(6.6, 3.15, 9.2), { sag: 0.5 });
  for (const [x, z, len] of [[-14, 2, 2.2], [14, 2, 2.2], [0, -8, 2.6], [-20, 10, 2.0], [20, 10, 2.0], [0, 14, 2.4]]) {
    hangingLantern(P, M, new THREE.Vector3(x, H - 0.6, z), len, { big: true });
  }
  // glowing crystal clusters growing at the foot of the cavern walls (Blender 'crystal_cluster'; procedural fallback)
  const CRYSTAL_SPOTS = [[-32.0, -8, 1.9, '#7fe6ff'], [-32.2, 7.5, 1.4, '#c99bff'], [32.0, 6.5, 2.1, '#5ff0c8'], [32.2, -12.5, 1.5, '#7fe6ff'],
    [-6.6, -24.9, 1.6, '#c99bff'], [7.4, -24.9, 1.3, '#7fe6ff'], [-13.5, 24.8, 1.5, '#5ff0c8'], [13.8, 24.8, 1.8, '#c99bff']];
  CRYSTAL_SPOTS.forEach(([x, z, sc, color], i) => {
    const g = new THREE.Group(); g.name = 'crystal_cluster';
    const cp = new Parts();
    crystals(cp, M, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 60 + i, HDR(color, 1.1), 1.0);
    cp.build(g, { name: 'crystals' });
    g.position.set(x, 0, z); g.rotation.y = i * 1.7; g.scale.setScalar(sc);
    layout.add(g);
    swap('crystal_cluster', g);
    colliderAt(x, z, 0.45 * sc);
    blockCircle(x, z, 0.6 * sc + 0.4);
  });
  P.build(layout, { name: 'undertown-decor' });

  // ---------------------------------------------------------------------------------------------- tunnels
  // the exit tunnel back to the mine (interactable registered by the rooms module for every room exit)
  const exitT = buildTownTunnel(exitFrame, {
    M, key: 'exit', statik, live, swap, detail, sprites: !lowTier, rails: true, path: EXIT_PATH,
    dish: { material: roomMaterials().wallMat, colorAt: shell.wallColorAt }, lantern: '#ffb868', glow: '#ffc46a', glowI: 2.0, ambient: '#7a6250',
  });
  {
    const ef = exitFrame;
    for (const s of [-1, 1]) {
      const p = ef.toWorld(s * 2.6, 0, 0.9);
      colliderAt(p.x - CX, p.z - CZ, 0.2);
    }
  }
  // the mine-side mouth (right behind the spawn): its static parts merge into the mine's own static batch
  let mouth = null;
  try {
    const mf = townMouthFrame();
    if (mf) {
      const shellMat = ctx.world?.terrain?.shell?.material || roomMaterials().wallMat;
      mouth = buildMineMouth(ctx, M, mf.frame, { detail, lowTier, swap, dish: { material: shellMat, colorAt: mineShellSampler(ctx, mf.frame.origin) } });
      (ctx.rooms?.mineStatic || scene).add(mouth.statik);
      scene.add(mouth.live);
    }
  } catch (err) { console.error('[undertown] mine mouth', err); }

  // ---------------------------------------------------------------------------------------------- mood
  // golden-hour town: a big warm key from the ceiling over the square, a fill toward the back row, a cool rim from the
  // entrance, and the mine's point lights (as many as this tier has) on the plaza lamps + building porches
  const pointSlots = [
    { pos: W(SQUARE.x, 3.2, SQUARE.z), color: '#ffc27a', intensity: 30, distance: 16, flicker: 0.15 },
    ...['depot', 'lift', 'hall', 'office', 'vault', 'shed', 'bunkhouse'].map((id) => {
      const b = buildings[id];
      const p = b ? b.front.clone().add(new THREE.Vector3(Math.sin(b.facing) * 1.2, 3.0, Math.cos(b.facing) * 1.2)) : W(0, 3, 0);
      return { pos: p, color: '#ffb868', intensity: 16, distance: 11, flicker: 0.35 };
    }),
    ...PLAZA_LAMPS.map(([x, z]) => ({ pos: W(x, 3.0, z), color: '#ffcf8a', intensity: 9, distance: 9, flicker: 0.3 })),
  ];
  const mood = {
    fog: '#160f0a', density: 0.012, sky: '#c9a47c', ground: '#4a3426', hemi: 0.6, bloom: 0.38, tint: '#ffd8a8', exposure: 1.0,
    rim: { color: '#a8c8ff', intensity: 0.4, from: W(-16, 13, 26), to: W(4, 0, -10) },
    key: { pos: W(0, H - 1.2, 3), target: W(0, 0, -1), color: '#ffd2a0', intensity: 480, angle: 1.3, penumbra: 0.95, distance: 70 },
    fill: { pos: W(0, H - 2.5, 20), target: W(0, 2, -20), color: '#ffc994', intensity: 300, angle: 0.95, penumbra: 1, distance: 70 },
    points: pointSlots,
  };

  // ---------------------------------------------------------------------------------------------- zone visibility
  function showZone(zone) {
    const on = zone === 'undertown';
    statik.visible = on; live.visible = on; terrain.visible = on;
  }
  showZone(ctx.zones?.current ?? 'mine');
  ctx.events.on('zone:enter', ({ id } = {}) => showZone(id ?? ctx.zones?.current ?? 'mine'));

  // ---------------------------------------------------------------------------------------------- batching
  const batched = (ctx.assets?.settled?.() ?? Promise.resolve()).then(() => {
    try {
      const vis = statik.visible; statik.visible = true;
      const stats = batchStatic([...statik.children], statik, { bakeColors: lowTier });
      if (Q.shadows !== false) buildShadowProxy(statik);
      statik.visible = vis;
      if (ctx.params?.has?.('bvprof')) console.log('[undertown] static batch', stats);
    } catch (err) { console.warn('[undertown] batching skipped', err); }
  });

  // ---------------------------------------------------------------------------------------------- update
  // the lift cage makes a trip now and then (down into the shaft and back up with ore); the fountain water flows
  let cageT = 6, cagePhase = 0;
  const water = M.water?.map;
  // ---------------------------------------------------------------------------------------------- the town's day
  // The work day (DAY: 6 AM → 10 PM on the business clock) colours the town: a cool, clear morning; warm bright day;
  // golden afternoon; a rosy dusk when the windows and the lamps come up; a blue, lamp-lit night shift. Mutates the mood
  // that cavern.js reads every frame (key / fill / hemi / fog / tint / bloom / point-light slots) + the window glow.
  const DAYKEYS = [
    { h: 6, key: '#ffd0b8', ki: 360, fill: 220, sky: '#a8b4d0', ground: '#3a3030', hemi: 0.5, fog: '#141418', tint: '#e6ecff', bloom: 0.34, exp: 0.97, lamps: 0.55, win: 0.7, rim: 0.6 },
    { h: 10, key: '#fff0dc', ki: 520, fill: 320, sky: '#d8c4a4', ground: '#4a3828', hemi: 0.72, fog: '#18120e', tint: '#fff2e0', bloom: 0.34, exp: 1.04, lamps: 0.25, win: 0.35, rim: 0.4 },
    { h: 15, key: '#ffd2a0', ki: 480, fill: 300, sky: '#c9a47c', ground: '#4a3426', hemi: 0.6, fog: '#160f0a', tint: '#ffd8a8', bloom: 0.38, exp: 1.0, lamps: 0.45, win: 0.55, rim: 0.4 },
    { h: 19, key: '#ffa868', ki: 330, fill: 220, sky: '#94707a', ground: '#3e2a24', hemi: 0.5, fog: '#160c0e', tint: '#ffc2a0', bloom: 0.46, exp: 0.96, lamps: 1.25, win: 1.35, rim: 0.3 },
    { h: 22, key: '#a8b4ff', ki: 230, fill: 150, sky: '#4a4a6e', ground: '#2a2228', hemi: 0.42, fog: '#0c0a12', tint: '#c8d0ff', bloom: 0.5, exp: 0.92, lamps: 1.6, win: 1.8, rim: 0.2 },
  ];
  const baseSlot = pointSlots.map((s) => s.intensity);
  const winMats = [];
  batched.then?.(() => { statik.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.name?.startsWith?.('Emissive_Window') && !winMats.find((w) => w.m === m)) winMats.push({ m, base: m.emissiveIntensity || 1 }); }); });
  const cA = new THREE.Color(), cB = new THREE.Color();
  const mixHex = (a, b, k) => `#${cA.set(a).lerp(cB.set(b), k).getHexString()}`;
  let dayT = -1;
  function applyDay(hour) {
    let i = 0;
    while (i < DAYKEYS.length - 2 && hour > DAYKEYS[i + 1].h) i++;
    const A = DAYKEYS[i], B = DAYKEYS[i + 1];
    const k0 = Math.min(1, Math.max(0, (hour - A.h) / (B.h - A.h)));
    const k = k0 * k0 * (3 - 2 * k0);
    const n = (x, y) => x + (y - x) * k;
    mood.key.color = mixHex(A.key, B.key, k); mood.key.intensity = n(A.ki, B.ki);
    mood.fill.intensity = n(A.fill, B.fill);
    mood.sky = mixHex(A.sky, B.sky, k); mood.ground = mixHex(A.ground, B.ground, k); mood.hemi = n(A.hemi, B.hemi);
    mood.fog = mixHex(A.fog, B.fog, k); mood.tint = mixHex(A.tint, B.tint, k); mood.bloom = n(A.bloom, B.bloom); mood.exposure = n(A.exp, B.exp);
    mood.rim.intensity = n(A.rim, B.rim);
    const lamps = n(A.lamps, B.lamps);
    pointSlots.forEach((s, j) => { s.intensity = baseSlot[j] * (0.45 + 0.75 * lamps); });
    const win = n(A.win, B.win);
    for (const w of winMats) w.m.emissiveIntensity = w.base * win;
    if (ctx.renderer) ctx.renderer.toneMappingExposure = mood.exposure;
  }
  applyDay(15);

  function update(dt) {
    if ((ctx.zones?.current ?? 'mine') !== 'undertown') return;
    dayT -= dt;
    if (dayT <= 0) { dayT = 0.5; const t = ctx.state.day?.t ?? 0; applyDay(DAY.startHour + Math.min(1, t / DAY.length) * (DAY.endHour - DAY.startHour)); }
    if (water) water.offset.y = (water.offset.y - dt * 0.06) % 1;
    const lift = buildings.lift;
    if (lift?.cage) {
      cageT -= dt;
      if (cageT <= 0) { cagePhase = (cagePhase + 1) % 4; cageT = [9, 3.2, 2.5, 3.2][cagePhase]; }
      const base = lift.cageBase ?? 0.02;
      const k = cagePhase === 1 ? 1 - cageT / 3.2 : cagePhase === 2 ? 1 : cagePhase === 3 ? cageT / 3.2 : 0;
      lift.cage.position.y = base - 4.2 * (k * k * (3 - 2 * k));
    }
    if (lift?.wheel && (cagePhase === 1 || cagePhase === 3)) lift.wheel.rotation.x += dt * (cagePhase === 1 ? 2.4 : -2.4);
  }

  // ---------------------------------------------------------------------------------------------- API
  const anchors = { square: W(SQUARE.x, 0, SQUARE.z), fountain: W(SQUARE.x, 0, SQUARE.z), entry: W(Z.entry.x - CX, 0, Z.entry.z - CZ) };
  return {
    update, batched, mood, mouth,
    root: () => dynRoot,
    building(id) {
      const b = buildings[id];
      return b ? { group: b.group, front: b.front.clone(), facing: b.facing, sign: b.sign.clone(), cage: b.cage, shelves: b.shelves } : null;
    },
    stationWorld(id) { const s = stationInfo[id]; return s ? s.world.clone() : null; },
    stations: () => Object.fromEntries(Object.entries(stationInfo).map(([k, v]) => [k, { ...v, world: v.world.clone() }])),
    cellBlocked(c, r) {
      const i = cellIndex(c, r);
      if (i < 0) return true;
      for (const s of Object.values(stationInfo)) if (s.cell.c === c && s.cell.r === r) return false;
      return blocked[i] === 1;
    },
    anchor(name) {
      if (anchors[name]) return anchors[name].clone();
      const b = buildings[name];
      return b ? b.front.clone() : null;
    },
  };
}

/** Nearest cave-shell vertex colour around the mine-side mouth (the tunnel collar blends into the wall strata). */
function mineShellSampler(ctx, origin) {
  const g = ctx.world?.terrain?.shell?.geometry;
  if (!g?.attributes?.color) return () => new THREE.Color('#4c433c');
  const p = g.attributes.position, c = g.attributes.color;
  const near = [];
  for (let i = 0; i < p.count; i++) { const dx = p.getX(i) - origin.x, dz = p.getZ(i) - origin.z; if (dx * dx + dz * dz < 64 && p.getY(i) < 9) near.push(i); }
  return (wp) => {
    let best = 1e9, bi = -1;
    for (const i of near) { const dx = p.getX(i) - wp.x, dy = p.getY(i) - wp.y, dz = p.getZ(i) - wp.z; const d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; bi = i; } }
    return bi < 0 ? new THREE.Color('#4c433c') : new THREE.Color(c.getX(bi), c.getY(bi), c.getZ(bi));
  };
}
