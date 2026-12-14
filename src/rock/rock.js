// BEDROCK VAULT — the giant rock. OWNER: agent 2 (rock & rewards).
//
// Interface used by other modules:
//   rock.raycast(origin: Vector3, dir: Vector3, maxDist) → { point, normal, distance, weakSpot: index|null } | null
//   rock.isDamageable()            false while broken / during the rise animation
//   rock.surfacePointToward(pos)   → { point, normal }: first rock-surface point on the HORIZONTAL line from world point
//                                  `pos` toward the rock's vertical axis (x=0,z=0) at height pos.y. Machines aim here.
//                                  Exact against the live (dented) mesh via a uniform grid — cheap enough per frame.
//   rock.relocateWeakSpot(i)       move weak spot i after it was hit (pop + re-grow elsewhere)
//   rock.getWeakSpots()            → [Vector3] world positions of the active weak spots
//   rock.getRadius()               current collider radius
//   rock.getDamage()               0..1 smoothed visual damage (1 - hp/maxHp)
//   rock.object3D
// Reacts to events: rock:hit, rock:vein, rock:break, rock:layerStart, cards:changed.
//
// Look: per-layer procedural boulder (strata shale / faceted granite / columnar basalt / crystal core) with
// crevice AO, flecks, 4 glowing veins (+ embedded crystals), a crack network that grows with damage and
// spreads from the hit points, the future split line forming across the face, local flashes, chip craters,
// tremble + dust that grow as hp drops. On break the displaced mesh is cut into two closed jagged halves that
// grind apart; next layer the halves sink and the new rock rises out of the floor.

import * as THREE from 'three';
import { layerDef, depthOf, VEINS_PER_LAYER, LAYOUT, LAYERS } from '../core/data.js';
import { generateRockJob, splitGeometry, crystalGeometry, refreshNormals, STYLE_INDEX, ROCK_DETAIL } from './rockShape.js';
import { createRockMaterial, createCrystalMaterial, MAX_HITS, MAX_SEEDS, MAX_WEAK, ROCK_SHADER } from './rockMaterial.js';
import { triGridJob } from './rockGrid.js';
import { createParticles, createDebris } from './rockFx.js';
import { createWeakSpots } from './weakSpots.js';

const SPLIT_DUR = 1.5;
const SINK_DUR = 1.05;
const RISE_DELAY = 0.3;
const RISE_DUR = 1.45;
const MAX_DENT = 0.3;

const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInCubic = (x) => x * x * x;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export function create(ctx) {
  const RQ = ctx.quality?.tier;
  ROCK_SHADER.low = !!RQ?.lambert; // the low tier also gets the cheap rock shader
  ROCK_SHADER.plain = !!RQ?.plainRock; // safe mode: no custom rock shader at all
  ctx.quality?.onDowngradeSuggested?.(() => { ROCK_SHADER.low = true; });
  if (RQ?.rockDetail) { ROCK_DETAIL.rock = RQ.rockDetail; ROCK_DETAIL.crystal = RQ.crystalDetail ?? Math.round(RQ.rockDetail * 0.75); }
  const { scene, state, events } = ctx;
  const root = new THREE.Group();
  root.name = 'rock';
  scene.add(root);
  const collider = ctx.addCollider({ x: 0, z: 0, r: 5 });
  const dust = createParticles(ctx, { max: 900 });
  const motes = createParticles(ctx, { max: 500, additive: true });
  const debris = createDebris(ctx);
  const weak = createWeakSpots(ctx);
  const crystalGeo = crystalGeometry(6, 0.42);
  // permanent lights (intensity 0 when idle — never add/remove lights at runtime, that recompiles every shader)
  // Lower graphics tiers don't own these lights: their intensity is routed through fx's shared light pool
  // (ctx.fx.requestLight), so the scene keeps a small fixed light count.
  const ownLights = (ctx.quality?.tier?.dynLights ?? 3) >= 3;
  const flashLight = new THREE.PointLight('#ffffff', 0, 22, 1.5);
  flashLight.position.set(0, 2.4, 3.2);
  const coreLight = new THREE.PointLight('#d46bff', 0, 16, 1.4);
  coreLight.position.set(0, 3.2, 0);
  if (ownLights) root.add(flashLight, coreLight);
  const lightTmp = new THREE.Vector3();

  let cur = null;                 // current layer visual
  const dying = [];               // previous layers sinking away
  let time = 0;
  let flash = { i: 0, color: new THREE.Color() };
  const tmpV = new THREE.Vector3();

  // ------------------------------------------------------------------ build / dispose
  // Geometry + ray grid for a layer is a time-sliced job. The NEXT layer is prebuilt in the background
  // (≈3 ms per frame) while the player mines, so a new layer appears without a hitch.
  const seedFor = (tier, layerIndex) => ((tier * 7919) ^ (layerIndex * 104729) ^ 0x5bd1e995 ^ ((state.seed || 0) * 2654435761)) >>> 0;
  function* layerJob(tier, layerIndex) {
    const L = layerDef(tier, layerIndex);
    const seed = seedFor(tier, layerIndex);
    const shape = yield* generateRockJob(L, seed);
    const grid = yield* triGridJob(shape.geometry, { cell: 0.5, pad: MAX_DENT + 0.02 });
    // the two split halves are cut here, in the background, so the moment the rock breaks costs (almost) nothing
    yield;
    const halfL = splitGeometry(shape.geometry, shape.cutX, -1);
    yield;
    const halfR = splitGeometry(shape.geometry, shape.cutX, 1);
    return { L, seed, shape, grid, preHalves: [halfL, halfR] };
  }
  let pre = null; // { key, it, result }
  function runSync(it) { let r = it.next(); while (!r.done) r = it.next(); return r.value; }
  function layerData(tier, layerIndex) {
    const key = `${tier}:${layerIndex}`;
    if (pre && pre.key === key) {
      const d = pre.result || runSync(pre.it);
      pre = null;
      return d;
    }
    if (pre) { pre.result?.shape.geometry.dispose(); pre.result?.preHalves?.forEach((g) => g.dispose()); pre = null; }
    return runSync(layerJob(tier, layerIndex));
  }
  function nextLayerKey() {
    let { tier, layer } = state.rock;
    layer += 1;
    if (layer >= LAYERS.length) { layer = 0; tier += 1; }
    return { tier, layer };
  }
  function pumpPrebuild() {
    if (!pre) {
      if (!cur || cur.state !== 'ready' || time - cur.readyAt < 1.2) return;
      const k = nextLayerKey();
      pre = { key: `${k.tier}:${k.layer}`, it: layerJob(k.tier, k.layer), result: null };
    }
    if (pre.result) return;
    const t0 = performance.now();
    do {
      const r = pre.it.next();
      if (r.done) { pre.result = r.value; break; }
    } while (performance.now() - t0 < 3);
  }

  function buildLayer(tier, layerIndex) {
    const { L, seed, shape, grid, preHalves } = layerData(tier, layerIndex);
    const { material, uniforms } = createRockMaterial(L, STYLE_INDEX[shape.style], seed);
    uniforms.uChestZ.value = LAYOUT.chestPos.z;
    const group = new THREE.Group();
    const shake = new THREE.Group();
    group.add(shake);
    root.add(group);
    const mesh = new THREE.Mesh(shape.geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'rock-body';
    shake.add(mesh);

    // vein crystals
    const crystal = createCrystalMaterial(new THREE.Color(L.colors.vein).lerp(new THREE.Color('#ffffff'), 0.25), L.colors.glow, { strength: L.isCore ? 1.2 : 0.85 });
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const veinMeshes = shape.veins.map((v) => {
      const im = new THREE.InstancedMesh(crystalGeo, crystal.material, Math.max(1, v.crystals.length));
      im.count = v.crystals.length;
      v.crystals.forEach((c, i) => {
        dummy.position.copy(c.position);
        dummy.quaternion.setFromUnitVectors(up, c.dir);
        dummy.rotateY(c.spin);
        dummy.scale.set(0.065 * c.scale, 0.24 * c.scale, 0.065 * c.scale);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.castShadow = true;
      shake.add(im);
      return im;
    });

    // crystal core spikes, pre-split into left/right so they leave with their half
    let spikeMat = null;
    const spikeMeshes = [];
    if (shape.spikes.length) {
      spikeMat = createCrystalMaterial(new THREE.Color(L.colors.rock).lerp(new THREE.Color(L.colors.vein), 0.45), new THREE.Color(L.colors.vein).lerp(new THREE.Color(L.colors.glow), 0.4), { strength: 0.9 });
      for (const side of [-1, 1]) {
        const list = shape.spikes.filter((s) => Math.sign(s.position.x || 1) === side);
        const im = new THREE.InstancedMesh(crystalGeo, spikeMat.material, Math.max(1, list.length));
        im.count = list.length;
        list.forEach((s, i) => {
          dummy.position.copy(s.position).addScaledVector(s.dir, -0.35);
          dummy.quaternion.setFromUnitVectors(up, s.dir);
          dummy.rotateY(s.spin);
          dummy.scale.set(s.radius, s.length, s.radius);
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
        });
        im.castShadow = true;
        im.userData.side = side;
        shake.add(im);
        spikeMeshes.push(im);
      }
    }

    // dust trickle source vertices (upper surface)
    const P = shape.geometry.attributes.position.array;
    const dustVerts = [];
    for (let i = 0; i < P.length / 3; i += 7) if (P[i * 3 + 1] > 1.4) dustVerts.push(i);

    return {
      L, tier, layerIndex, seed, shape, mesh, material, uniforms, grid, group, shake, veinMeshes, crystal, spikeMeshes, spikeMat, preHalves,
      dustVerts, state: 'ready', readyAt: time, t: 0, damage: 0, kick: new THREE.Vector3(), kickV: new THREE.Vector3(),
      veinAlive: [1, 1, 1, 1], veinFlash: [0, 0, 0, 0], hitSlot: 0, seeds: [], dentDirty: false,
      halves: null, halfColliders: [], shudderT: 2, dustAcc: 0, splitAt: -1,
      dentAccum: new Float32Array(shape.geometry.attributes.position.count),
    };
  }

  function disposeLayer(lay) {
    lay.group.removeFromParent();
    lay.shape.geometry.dispose();
    lay.halves?.forEach((h) => h.mesh.geometry.dispose());
    if (!lay.halves) lay.preHalves?.forEach((g) => g.dispose());
    lay.material.dispose();
    lay.crystal.material.dispose();
    lay.spikeMat?.material.dispose();
    lay.veinMeshes.forEach((m) => m.dispose());
    lay.spikeMeshes.forEach((m) => m.dispose());
    lay.halfColliders.forEach((c) => ctx.removeCollider(c));
    lay.halfColliders.length = 0;
  }

  // ------------------------------------------------------------------ helpers
  function meshOffset(lay, out = tmpV) {
    return out.set(lay.group.position.x + lay.shake.position.x, lay.group.position.y + lay.shake.position.y, lay.group.position.z + lay.shake.position.z);
  }
  function toLocal(lay, world) { return world.clone().sub(meshOffset(lay, new THREE.Vector3())); }
  function toWorld(lay, local) { return local.clone().add(meshOffset(lay, new THREE.Vector3())); }
  function dustColor(L) { return new THREE.Color(L.colors.rock).lerp(new THREE.Color('#c2b4a2'), 0.55); }
  const shake = (i, d) => { try { ctx.player?.shake?.(i, d); } catch { /* optional */ } };
  const fxBurst = (o) => { try { ctx.fx?.burst?.(o); } catch { /* optional */ } };

  function flashAt(color, intensity, pos) {
    flash.i = Math.max(flash.i, intensity);
    flash.color.set(color);
    if (pos) flashLight.position.copy(pos);
  }

  // ------------------------------------------------------------------ surface queries
  /** Local-space horizontal surface query toward the axis at local height y, azimuth from (x, z). */
  function surfaceLocal(lay, x, y, z) {
    let hx = x, hz = z;
    let hl = Math.hypot(hx, hz);
    if (hl < 1e-6) { hx = 0; hz = 1; hl = 1; }
    const dx = -hx / hl, dz = -hz / hl;
    const start = lay.shape.maxR + 0.6;
    const h = lay.grid.raycast(-dx * start, y, -dz * start, dx, 0, dz, start);
    if (!h) return null;
    return { point: new THREE.Vector3(-dx * (start - h.t), y, -dz * (start - h.t)), normal: new THREE.Vector3(h.nx, h.ny, h.nz) };
  }

  function surfacePointToward(pos) {
    const lay = cur;
    if (!lay) {
      const d = new THREE.Vector3(pos.x, 0, pos.z).normalize();
      return { point: new THREE.Vector3(d.x * 4.5, pos.y ?? 1.2, d.z * 4.5), normal: d };
    }
    const off = meshOffset(lay, new THREE.Vector3());
    const ly = (pos.y ?? 1.2) - off.y;
    const r = surfaceLocal(lay, pos.x - off.x, ly, pos.z - off.z);
    if (r) {
      // keep the normal facing back toward the machine (horizontal-ish), so effects spray outward
      const hz = new THREE.Vector3(pos.x, 0, pos.z).normalize();
      if (r.normal.dot(hz) < 0.2) r.normal.lerp(hz, 0.6).normalize();
      return { point: r.point.add(off), normal: r.normal };
    }
    const d = new THREE.Vector3(pos.x, 0, pos.z);
    if (d.lengthSq() < 1e-8) d.set(0, 0, 1);
    d.normalize();
    const rr = Math.max(0.5, lay.shape.radiusProfile(ly));
    return { point: new THREE.Vector3(d.x * rr + off.x, pos.y ?? 1.2, d.z * rr + off.z), normal: d };
  }

  function isDamageable() {
    return !!cur && cur.state === 'ready' && state.rock.phase === 'intact';
  }

  function raycast(origin, dir, maxDist = 3.4) {
    if (!isDamageable()) return null;
    const lay = cur;
    const d = dir.clone().normalize();
    const off = meshOffset(lay, new THREE.Vector3());
    const h = lay.grid.raycast(origin.x - off.x, origin.y - off.y, origin.z - off.z, d.x, d.y, d.z, maxDist);
    if (!h) return null;
    const point = origin.clone().addScaledVector(d, h.t);
    const normal = new THREE.Vector3(h.nx, h.ny, h.nz);
    let weakSpot = null, best = 0.5;
    const lp = point.clone().sub(off);
    weak.spots.forEach((s, i) => {
      if (!s.active || s.appear < 0.3) return;
      const dd = s.local.distanceTo(lp);
      if (dd < best) { best = dd; weakSpot = i; }
    });
    return { point, normal, distance: h.t, weakSpot };
  }

  // ------------------------------------------------------------------ weak spots
  function playerAzimuth() {
    const p = ctx.player?.position;
    if (p && Math.hypot(p.x, p.z) > 0.5) return Math.atan2(p.x, p.z);
    return 0;
  }

  function placeWeak(i, prevLocal) {
    const lay = cur;
    if (!lay) return null;
    const az0 = playerAzimuth();
    const others = weak.spots.filter((s, j) => j !== i && s.active).map((s) => s.local);
    for (let attempt = 0; attempt < 40; attempt++) {
      const spread = attempt < 25 ? 1.0 : 1.6;
      const az = az0 + (Math.random() - 0.5) * 2 * spread;
      const y = 0.8 + Math.random() * 1.8;
      const r = surfaceLocal(lay, Math.sin(az) * 10, y, Math.cos(az) * 10);
      if (!r) continue;
      if (Math.abs(r.normal.y) > 0.62) continue;
      if (prevLocal && r.point.distanceTo(prevLocal) < 1.1) continue;
      if (others.some((o) => o.distanceTo(r.point) < 0.95)) continue;
      // reachable from where the player can stand?
      const standR = lay.shape.bodyR + 0.55;
      const eye = new THREE.Vector3(Math.sin(az) * standR, 1.7, Math.cos(az) * standR);
      if (eye.distanceTo(r.point) > 3.0) continue;
      // keep clear of the machine pads' strike points
      if (LAYOUT.pads.some((p) => Math.hypot(p.x - r.point.x, p.z - r.point.z) < 2.6)) continue;
      return { local: r.point, normal: r.normal.clone() };
    }
    return null;
  }

  function relocateWeakSpot(i) {
    const lay = cur;
    if (!lay) return;
    const sp = weak.spots[i];
    if (sp?.active) {
      const w = toWorld(lay, sp.local);
      fxBurst({ position: w, normal: sp.normal, color: '#ffd24a', count: 18, speed: 4.5, size: 0.06, gravity: 6, life: 0.7, kind: 'glint' });
      for (let k = 0; k < 16; k++) motes.emit({ position: w, velocity: sp.normal.clone().multiplyScalar(1.6), spread: 1.6, color: '#ffcf4a', size: 0.09, sizeEnd: 0.02, alpha: 1, life: 0.7, gravity: 1.5, drag: 2 });
    }
    weak.relocate(i, lay.shake, placeWeak);
  }

  function getWeakSpots() {
    if (!cur) return [];
    return weak.spots.filter((s) => s.active).map((s) => toWorld(cur, s.local));
  }

  // ------------------------------------------------------------------ hit response
  function addHit(lay, local, strength, radius, kind) {
    const u = lay.uniforms;
    const i = lay.hitSlot++ % MAX_HITS;
    u.uHits.value[i].set(local.x, local.y, local.z, time);
    u.uHitP.value[i].set(strength, radius, kind, 0);
  }

  function addSeed(lay, local, radius) {
    const near = lay.seeds.find((s) => s.p.distanceTo(local) < 0.55);
    if (near) { near.r = Math.min(1.6, near.r + radius * 0.25); near.p.lerp(local, 0.2); }
    else {
      if (lay.seeds.length >= MAX_SEEDS) lay.seeds.shift();
      lay.seeds.push({ p: local.clone(), r: radius });
    }
    lay.seeds.forEach((s, k) => lay.uniforms.uSeeds.value[k].set(s.p.x, s.p.y, s.p.z, s.r));
  }

  function dent(lay, local, nrm, radius, depth) {
    const g = lay.shape.geometry;
    const P = g.attributes.position.array;
    const fresh = g.attributes.aFresh.array;
    const ao = g.attributes.aAO.array;
    const acc = lay.dentAccum;
    const r2 = radius * radius;
    const n = P.length / 3;
    const touched = [];
    for (let i = 0; i < n; i++) {
      const dx = P[i * 3] - local.x, dy = P[i * 3 + 1] - local.y, dz = P[i * 3 + 2] - local.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) continue;
      const w = 1 - d2 / r2;
      const prof = w * w * (0.7 + 0.6 * hashI(i));
      const room = MAX_DENT - acc[i];
      if (room <= 0) continue;
      const m = Math.min(room, depth * prof);
      acc[i] += m;
      P[i * 3] -= nrm.x * m; P[i * 3 + 1] -= nrm.y * m; P[i * 3 + 2] -= nrm.z * m;
      if (P[i * 3 + 1] < lay.shape.yBottom) P[i * 3 + 1] = lay.shape.yBottom;
      fresh[i] = Math.min(1, fresh[i] + prof * 0.9);
      ao[i] = Math.max(0.35, ao[i] * (1 - 0.08 * prof));
      touched.push(i);
    }
    if (touched.length) { refreshNormals(g, lay.shape.vertexFaces, touched); lay.dentDirty = true; }
  }

  function onHit(e) {
    const lay = cur;
    if (!lay || lay.state !== 'ready' || !e.point) return;
    const local = toLocal(lay, e.point);
    const nrm = (e.normal ? e.normal.clone() : local.clone().setY(0)).normalize();
    const src = e.source || 'player';
    let kind = 0, strength = 1.0, radius = 0.34, depth = 0.05, kickK = 0.03;
    if (src === 'machine') { strength = 0.45; radius = 0.2; depth = 0.012; kickK = 0.006; }
    else if (src === 'echo') { strength = 0.9; radius = 0.3; depth = 0.04; kickK = 0.025; }
    if (e.crit) { kind = 2; strength = 1.7; radius = 0.52; depth = 0.085; kickK = 0.05; }
    if (e.weak) { kind = 1; strength = 1.9; radius = 0.6; depth = 0.09; kickK = 0.055; }
    if (e.veinShatter) { kind = 3; strength = 3.6; radius = 1.5; depth = 0.16; kickK = 0.13; }
    addHit(lay, local, strength, radius, kind);
    if (src !== 'machine' || Math.random() < 0.18) addSeed(lay, local, radius * 1.6 + 0.25);
    dent(lay, local, nrm, radius * (src === 'machine' ? 1.1 : 1.25), depth);
    lay.kickV.addScaledVector(nrm, -kickK * 9);
    const dc = dustColor(lay.L);
    const puffN = src === 'machine' ? (Math.random() < 0.35 ? 2 : 0) : e.veinShatter ? 26 : 7;
    for (let k = 0; k < puffN; k++) {
      dust.emit({ position: e.point, velocity: nrm.clone().multiplyScalar(0.6 + Math.random() * 1.4), spread: 0.55, color: dc, size: 0.16, sizeEnd: 0.65, alpha: 0.42, life: 1.3, gravity: -0.12, drag: 2.2, jitter: 0.1 });
    }
    if (src !== 'machine' && (e.crit || e.weak || e.veinShatter || Math.random() < 0.45)) {
      const big = e.veinShatter ? 14 : e.crit || e.weak ? 5 : 1;
      debris.spawn({ kind: 'rock', position: e.point.clone().addScaledVector(nrm, 0.1), velocity: nrm.clone().multiplyScalar(3), spread: 2.4, up: 2.5, color: lay.L.colors.rock, size: e.veinShatter ? 0.3 : 0.16, count: big, life: 3.5 });
    }
    if (e.weak) {
      for (let k = 0; k < 14; k++) motes.emit({ position: e.point, velocity: nrm.clone().multiplyScalar(2.2), spread: 1.8, color: '#ffc94a', size: 0.08, sizeEnd: 0.02, alpha: 1, life: 0.6, gravity: 2, drag: 1.5 });
    }
    if (e.veinShatter) {
      flashAt(lay.L.colors.glow, 26, e.point.clone().addScaledVector(nrm, 0.8));
      shake(0.18, 0.45);
      debris.spawn({ kind: 'shard', position: e.point.clone().addScaledVector(nrm, 0.15), velocity: nrm.clone().multiplyScalar(4.5), spread: 4, up: 3, color: lay.L.colors.glow, size: 0.14, count: 14, life: 1.8 });
      for (let k = 0; k < 40; k++) motes.emit({ position: e.point, velocity: nrm.clone().multiplyScalar(3), spread: 3.2, color: lay.L.colors.glow, size: 0.12, sizeEnd: 0.03, alpha: 1, life: 0.9, gravity: 1, drag: 1.4, jitter: 0.4 });
      lay.uniforms.uFlashAll.value = 0.5;
    } else if (e.crit) {
      flashAt('#fff1c8', 7, e.point.clone().addScaledVector(nrm, 0.6));
    } else if (src === 'player' || src === 'echo') {
      flashAt(lay.L.colors.glow, 2.2 + 3 * lay.damage, e.point.clone().addScaledVector(nrm, 0.5));
    }
  }

  function shatterVein(lay, v, silent = false) {
    if (lay.veinAlive[v] <= 0 && !silent) return;
    lay.veinAlive[v] = 0;
    const im = lay.veinMeshes[v];
    if (silent) {
      lay.uniforms.uVeinAlive.value.setComponent(v, 0);
      if (im) im.visible = false;
      return;
    }
    lay.veinFlash[v] = 1;
    const L = lay.L;
    const crystals = lay.shape.veins[v]?.crystals || [];
    if (im) im.visible = false;
    const off = meshOffset(lay, new THREE.Vector3());
    crystals.forEach((c, k) => {
      const w = c.position.clone().add(off);
      debris.spawn({ kind: 'shard', position: w, velocity: c.dir.clone().multiplyScalar(3.5 + Math.random() * 2), spread: 2.5, up: 2.5, color: L.colors.glow, size: 0.09 * c.scale + 0.05, count: 1, life: 1.4 });
      if (k % 4 === 0) fxBurst({ position: w, normal: c.dir, color: L.colors.glow, count: 8, speed: 4, size: 0.07, gravity: 6, life: 0.8, kind: 'glint' });
      for (let j = 0; j < ((ctx.quality?.tier?.particles ?? 1) < 1 ? 1 : 4); j++) motes.emit({ position: w, velocity: c.dir.clone().multiplyScalar(2), spread: 1.8, color: L.colors.glow, size: 0.11, sizeEnd: 0.02, alpha: 1, life: 0.9, gravity: 0.8, drag: 1.6 });
    });
    // chunks spray from the vein seam on the front
    const front = crystals.filter((c) => c.position.z > 0);
    const src = front[Math.floor(front.length / 2)] || crystals[0];
    if (src) {
      const w = src.position.clone().add(off);
      debris.spawn({ kind: 'rock', position: w, velocity: src.dir.clone().multiplyScalar(3), spread: 3, up: 3, color: L.colors.rock, size: 0.22, count: 7, life: 4 });
      flashAt(L.colors.glow, 16, w.clone().addScaledVector(src.dir, 1));
    }
    lay.kickV.y -= 0.35;
    shake(0.1, 0.35);
  }

  // ------------------------------------------------------------------ split / sink / rise
  function startSplit(lay, instant = false) {
    if (lay.halves) return;
    lay.state = 'split';
    lay.group.position.y = 0; // (in case it broke mid-rise)
    lay.splitAt = time;
    weak.clear(lay.shake, !instant);
    const g = lay.shape.geometry;
    const R = lay.shape.radius;
    const pivotX = R * 0.82;
    lay.mesh.visible = false;
    lay.veinMeshes.forEach((m) => { m.visible = false; });
    lay.halves = [-1, 1].map((side) => {
      const hg = lay.preHalves ? lay.preHalves[side < 0 ? 0 : 1] : splitGeometry(g, lay.shape.cutX, side);
      const pivot = new THREE.Group();
      pivot.position.set(side * pivotX, 0, 0);
      const m = new THREE.Mesh(hg, lay.material);
      m.position.set(-side * pivotX, 0, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      pivot.add(m);
      lay.shake.add(pivot);
      for (const sm of lay.spikeMeshes) if (sm.userData.side === side) { sm.removeFromParent(); m.add(sm); }
      return { side, pivot, mesh: m, pivotX };
    });
    // colliders: three circles per half that follow it apart (the chest gap stays walkable)
    lay.halfColliders = [];
    for (const side of [-1, 1]) {
      for (const [lx, lz, lr] of [[0.5, 0, 0.5], [0.42, 0.52, 0.42], [0.42, -0.52, 0.42]]) {
        const c = ctx.addCollider({ x: side * lx * R, z: lz * R, r: lr * R });
        c.side = side; c.lx = lx * R; c.lz = lz * R;
        lay.halfColliders.push(c);
      }
    }
    collider.enabled = false;
    lay.uniforms.uDamage.value = 1;
    lay.damage = 1;
    lay.t = instant ? SPLIT_DUR + 1 : 0;
    if (instant) { lay.uniforms.uCapGlow.value = 0.22; updateSplit(lay, 0); return; }

    // the moment of breaking
    const L = lay.L;
    const H = lay.shape.height;
    lay.uniforms.uSplitGlow.value = 1;
    lay.uniforms.uCapGlow.value = 1.2;
    flashAt(L.colors.glow, 38, new THREE.Vector3(0, 2.5, R * 0.6));
    shake(L.isCore ? 0.42 : 0.3, L.isCore ? 1.3 : 0.95);
    const dc = dustColor(L);
    const PB = ctx.quality?.tier?.particles ?? 1; // low tier: fewer, cheaper bursts (fill rate on Chromebooks)
    for (let k = 0; k < Math.round(44 * PB); k++) {
      const y = 0.3 + Math.random() * (H - 0.5);
      const z = (Math.random() * 1.6 - 0.4) * lay.shape.radiusProfile(y);
      const side = Math.random() < 0.5 ? -1 : 1;
      debris.spawn({ kind: 'rock', position: new THREE.Vector3(lay.shape.cutX(y, z), y, z), velocity: new THREE.Vector3(side * 3, 1.5, 2.2), spread: 4, up: 3, color: L.colors.rock, size: 0.2 + Math.random() * 0.3, count: 1, life: 5 });
    }
    debris.spawn({ kind: 'shard', position: new THREE.Vector3(0, 1.4, R * 0.5), velocity: new THREE.Vector3(0, 3, 3), spread: 6, up: 4, color: L.colors.glow, size: 0.16, count: L.isCore ? 36 : 14, life: 2.2 });
    for (let k = 0; k < Math.round(140 * PB * PB); k++) {
      const a = Math.random() * Math.PI * 2, rr = lay.shape.radiusProfile(0.2) * (0.8 + Math.random() * 0.4);
      dust.emit({ position: new THREE.Vector3(Math.sin(a) * rr, 0.2 + Math.random() * 0.6, Math.cos(a) * rr), velocity: new THREE.Vector3(Math.sin(a) * 2.6, 0.5, Math.cos(a) * 2.6), spread: 0.8, color: dc, size: 0.6, sizeEnd: 2.2, alpha: 0.45, life: 2.8, drag: 1.4, gravity: -0.05, jitter: 0.5 });
    }
    for (let k = 0; k < Math.round(70 * PB * PB); k++) {
      const y = Math.random() * H;
      const z = (Math.random() * 2 - 1) * lay.shape.radiusProfile(y) * 0.9;
      dust.emit({ position: new THREE.Vector3(lay.shape.cutX(y, z), y, z), velocity: new THREE.Vector3((Math.random() - 0.5) * 2, 0.3, 1.2), spread: 0.6, color: dc, size: 0.4, sizeEnd: 1.6, alpha: 0.4, life: 2.2, drag: 1.8, gravity: 0.15 });
    }
    for (let k = 0; k < Math.round(80 * PB); k++) {
      motes.emit({ position: new THREE.Vector3((Math.random() - 0.5) * 2, 0.5 + Math.random() * H * 0.7, R * 0.3 + Math.random() * R * 0.4), velocity: new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, 1.5), spread: 1, color: L.colors.glow, size: 0.1, sizeEnd: 0.02, alpha: 1, life: 1.6, gravity: 0.4, drag: 1 });
    }
    fxBurst({ position: new THREE.Vector3(0, 1.8, R * 0.7), normal: new THREE.Vector3(0, 0.4, 1), color: L.colors.rock, count: 30, speed: 7, size: 0.14, gravity: 10, life: 1.4 });
    if (L.isCore) {
      lay.uniforms.uFlashAll.value = 1.2;
      flashAt('#ffffff', 90, new THREE.Vector3(0, 3, 2));
      for (let k = 0; k < Math.round(160 * PB); k++) {
        const a = Math.random() * Math.PI * 2;
        motes.emit({ position: new THREE.Vector3(Math.sin(a) * 1.5, 2 + Math.random() * 3, Math.cos(a) * 1.5), velocity: new THREE.Vector3(Math.sin(a) * 4, 2 + Math.random() * 4, Math.cos(a) * 4), spread: 1.5, color: Math.random() < 0.5 ? L.colors.glow : '#ffffff', size: 0.14, sizeEnd: 0.03, alpha: 1, life: 2.4, gravity: 1.2, drag: 0.8 });
      }
      try { ctx.ui?.banner?.('CRYSTAL CORE BREACHED', `Tier ${lay.tier} complete — the vault goes deeper`, { color: L.colors.glow, duration: 4200 }); } catch { /* optional */ }
    }
  }

  function updateSplit(lay, dt) {
    lay.t += dt;
    const R = lay.shape.radius;
    const k = easeOutCubic(clamp01(lay.t / (SPLIT_DUR - 0.2)));
    const sep = (R * 0.46 + 0.35) * k;
    const tilt = 0.17 * (k + 0.25 * Math.sin(k * Math.PI));
    const grind = lay.t < SPLIT_DUR ? 0.05 * (1 - k) : 0;
    for (const h of lay.halves) {
      h.pivot.position.set(h.side * (h.pivotX + sep) + (Math.random() - 0.5) * grind, -0.16 * k + (Math.random() - 0.5) * grind * 0.6, (Math.random() - 0.5) * grind);
      h.pivot.rotation.z = -h.side * tilt;
    }
    for (const c of lay.halfColliders) { c.x = c.side * (c.lx + sep); c.z = c.lz; }
    const u = lay.uniforms;
    u.uSplitGlow.value = Math.max(0, 1 - lay.t / 1.1);
    u.uCapGlow.value = 0.22 + Math.max(0, 1 - lay.t / 2.2) * 0.98;
    u.uHeat.value = 0.12 + 0.88 * Math.max(0, 1 - lay.t / 2.6);
    // grinding dust along the base while moving
    if (lay.t < SPLIT_DUR && dt > 0) {
      lay.dustAcc += dt * 60;
      const dc = dustColor(lay.L);
      while (lay.dustAcc > 1) {
        lay.dustAcc -= 1;
        const side = Math.random() < 0.5 ? -1 : 1;
        const z = (Math.random() * 2 - 1) * R * 0.8;
        dust.emit({ position: new THREE.Vector3(side * (sep + 0.2), 0.15, z), velocity: new THREE.Vector3(-side * 0.6, 0.4, 0.4), spread: 0.4, color: dc, size: 0.35, sizeEnd: 1.2, alpha: 0.35, life: 1.6, drag: 2 });
      }
    }
  }

  function startSink(lay) {
    lay.state = 'sinking';
    lay.t = 0;
    lay.halfColliders.forEach((c) => ctx.removeCollider(c));
    lay.halfColliders.length = 0;
    weak.clear(lay.shake, false);
    dying.push(lay);
  }

  function updateSink(lay, dt) {
    lay.t += dt;
    const p = clamp01(lay.t / SINK_DUR);
    const H = lay.shape.height;
    lay.group.position.y = -easeInCubic(p) * (H + 1.2);
    lay.shake.position.set((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08);
    if (lay.halves) for (const h of lay.halves) h.pivot.rotation.z += -h.side * dt * 0.12;
    if (p < 0.92) {
      const dc = dustColor(lay.L);
      const n = Math.floor(dt * 110 + Math.random());
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        const half = lay.halves ? lay.halves[Math.random() < 0.5 ? 0 : 1] : null;
        const cx = half ? half.pivot.position.x - half.side * half.pivotX * 0.5 : 0;
        const rr = lay.shape.radius * (half ? 0.62 : 1) * (0.85 + Math.random() * 0.25);
        dust.emit({ position: new THREE.Vector3(cx + Math.sin(a) * rr, 0.1, Math.cos(a) * rr), velocity: new THREE.Vector3(Math.sin(a) * 1.4, 0.9 + Math.random(), Math.cos(a) * 1.4), spread: 0.5, color: dc, size: 0.45, sizeEnd: 1.7, alpha: 0.4, life: 1.8, drag: 1.6 });
      }
      if (Math.random() < dt * 14) debris.spawn({ kind: 'rock', position: new THREE.Vector3((Math.random() - 0.5) * 6, 0.4, (Math.random() - 0.2) * 5), velocity: new THREE.Vector3(0, 1, 1), spread: 3, up: 2, color: lay.L.colors.rock, size: 0.2, count: 1, life: 2.5 });
    }
    return p >= 1;
  }

  function startRise(lay) {
    lay.state = 'rising';
    lay.t = -RISE_DELAY;
    lay.group.position.y = -(lay.shape.height + 0.8);
    collider.enabled = false;
    collider.r = 0.1;
  }

  function updateRise(lay, dt) {
    lay.t += dt;
    const H = lay.shape.height;
    const p = clamp01(lay.t / RISE_DUR);
    const e = easeOutCubic(p);
    const settle = p > 0.75 ? Math.sin(((p - 0.75) / 0.25) * Math.PI) * 0.05 : 0;
    lay.group.position.y = -(H + 0.8) * (1 - e) - settle;
    const jit = 0.06 * (1 - p) * (p > 0 ? 1 : 0.3);
    lay.shake.position.set((Math.random() - 0.5) * jit, 0, (Math.random() - 0.5) * jit);
    // ease the player out of the footprint before the stone shoves them (stays facing the rock)
    const pp = ctx.player?.position;
    if (pp && ctx.player.setPosition) {
      const pr = Math.hypot(pp.x, pp.z);
      const want = lay.shape.bodyR + 1.5;
      if (pr < want) {
        const step = Math.min(want - pr, dt * 7.5);
        const nx = pr > 1e-3 ? pp.x / pr : 0, nz = pr > 1e-3 ? pp.z / pr : 1;
        try { ctx.player.setPosition(pp.x + nx * step, pp.z + nz * step); } catch { /* optional */ }
      }
    }
    // collider follows the emerging cross-section at the player's body height
    const gy = lay.group.position.y;
    let r = 0;
    for (let y = 0.1; y <= 1.9; y += 0.3) r = Math.max(r, lay.shape.radiusProfile(y - gy));
    collider.r = Math.max(0.1, r + 0.1);
    collider.enabled = r > 0.3;
    if (lay.t > 0 && p < 1) {
      const dc = dustColor(lay.L);
      const rr0 = lay.shape.radiusProfile(-gy);
      const n = Math.floor(dt * 90 * (1 - p * 0.6) + Math.random());
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, rr = Math.max(0.6, rr0) * (0.95 + Math.random() * 0.2);
        dust.emit({ position: new THREE.Vector3(Math.sin(a) * rr, 0.1, Math.cos(a) * rr), velocity: new THREE.Vector3(Math.sin(a) * 1.8, 0.6 + Math.random() * 1.2, Math.cos(a) * 1.8), spread: 0.5, color: dc, size: 0.4, sizeEnd: 1.8, alpha: 0.42, life: 2, drag: 1.5 });
      }
      if (Math.random() < dt * 8) {
        const a = Math.random() * Math.PI * 2, rr = Math.max(0.6, rr0);
        debris.spawn({ kind: 'rock', position: new THREE.Vector3(Math.sin(a) * rr, 0.3, Math.cos(a) * rr), velocity: new THREE.Vector3(Math.sin(a) * 2, 2, Math.cos(a) * 2), spread: 1.5, up: 2, color: lay.L.colors.rockDark, size: 0.22, count: 2, life: 3 });
      }
    }
    if (p >= 1) {
      lay.state = 'ready';
      lay.readyAt = time;
      lay.group.position.y = 0;
      lay.shake.position.set(0, 0, 0);
      collider.r = lay.shape.bodyR + 0.1;
      collider.enabled = state.rock.phase === 'intact';
      shake(0.12, 0.3);
      lay.kickV.y -= 0.6;
      const dc = dustColor(lay.L);
      for (let k = 0; k < 60; k++) {
        const a = Math.random() * Math.PI * 2, rr = lay.shape.radiusProfile(0.1);
        dust.emit({ position: new THREE.Vector3(Math.sin(a) * rr, 0.15, Math.cos(a) * rr), velocity: new THREE.Vector3(Math.sin(a) * 3.2, 0.4, Math.cos(a) * 3.2), spread: 0.4, color: dc, size: 0.5, sizeEnd: 1.9, alpha: 0.4, life: 1.8, drag: 1.8 });
      }
    }
  }

  // ------------------------------------------------------------------ layer lifecycle
  function onLayerStart({ fromLoad }) {
    const rs = state.rock;
    if (cur) {
      if (fromLoad) { disposeLayer(cur); cur = null; }
      else startSink(cur);
    }
    weak.clear(null, false);
    cur = buildLayer(rs.tier, rs.layer);
    const L = cur.L;
    coreLight.color.set(L.colors.glow);
    if (fromLoad) {
      cur.state = 'ready';
      collider.r = cur.shape.bodyR + 0.1;
      collider.enabled = rs.phase === 'intact';
      const veinHp = rs.maxHp / VEINS_PER_LAYER;
      const broken = rs.phase !== 'intact' ? VEINS_PER_LAYER : Math.min(VEINS_PER_LAYER, Math.floor((rs.maxHp - rs.hp) / veinHp + 1e-6));
      for (let v = 0; v < broken; v++) shatterVein(cur, v, true);
      cur.damage = 1 - rs.hp / rs.maxHp;
      cur.uniforms.uDamage.value = cur.damage;
      if (rs.phase !== 'intact') startSplit(cur, true);
    } else {
      startRise(cur);
      shake(0.06, RISE_DELAY + RISE_DUR);
      const n = depthOf(rs.tier, rs.layer) + 1;
      const rare = L.rockRarity && L.rockRarity !== 'common';
      try { ctx.ui?.banner?.(`Layer ${n} — ${L.displayName}`, `${rare ? `${L.rarityName} rock · ` : ''}${L.mineral} veins · ${Math.round(rs.maxHp).toLocaleString('en-US')} HP`, { color: rare ? L.rarityColor : L.colors.glow }); } catch { /* optional */ }
      if (rare) {
        const R = { rare: 'better loot', epic: 'rich loot', legendary: 'huge loot' }[L.rockRarity];
        try { ctx.ui?.toast?.(`${L.rarityName} rock! ${L.name} — ${R}`, L.rockRarity === 'rare' ? 'info' : 'gold', 4200); } catch { /* optional */ }
      }
    }
  }

  events.on('rock:layerStart', onLayerStart);
  events.on('rock:hit', onHit);
  events.on('rock:vein', ({ veinIndex }) => { if (cur && cur.state === 'ready') shatterVein(cur, veinIndex); });
  events.on('rock:break', () => { if (cur && !cur.halves) startSplit(cur, false); });

  // ------------------------------------------------------------------ per frame
  function update(dt, t) {
    time += dt;
    if (!cur) onLayerStart({ fromLoad: true });
    const lay = cur;
    const rs = state.rock;

    for (let i = dying.length - 1; i >= 0; i--) {
      const d = dying[i];
      d.uniforms.uTime.value = time;
      d.crystal.uniforms.uTime.value = time;
      if (updateSink(d, dt)) { disposeLayer(d); dying.splice(i, 1); }
    }

    const u = lay.uniforms;
    u.uTime.value = time;
    lay.crystal.uniforms.uTime.value = time;
    if (lay.spikeMat) lay.spikeMat.uniforms.uTime.value = time;

    if (lay.state === 'rising') updateRise(lay, dt);
    else if (lay.state === 'split') updateSplit(lay, dt);

    // damage (smoothed so cracks visibly creep)
    const target = lay.halves ? 1 : clamp01(1 - rs.hp / Math.max(1, rs.maxHp));
    lay.damage += (target - lay.damage) * Math.min(1, dt * 5);
    u.uDamage.value = lay.damage;
    const dmg = lay.damage;

    // veins: flash then die
    for (let v = 0; v < 4; v++) {
      if (lay.veinFlash[v] > 0) lay.veinFlash[v] = Math.max(0, lay.veinFlash[v] - dt * 1.6);
      u.uVeinFlash.value.setComponent(v, lay.veinFlash[v]);
      const aliveNow = u.uVeinAlive.value.getComponent(v);
      const want = lay.veinAlive[v];
      if (aliveNow !== want) u.uVeinAlive.value.setComponent(v, want > aliveNow ? want : Math.max(want, aliveNow - dt * 3));
    }
    u.uFlashAll.value = Math.max(0, u.uFlashAll.value - dt * 1.8);

    // tremble + spring kick (only while standing)
    if (lay.state === 'ready') {
      lay.kickV.addScaledVector(lay.kick, -260 * dt);
      lay.kickV.multiplyScalar(Math.exp(-14 * dt));
      lay.kick.addScaledVector(lay.kickV, dt);
      const amp = 0.002 + 0.028 * Math.pow(dmg, 2.2);
      let shud = 0;
      if (dmg > 0.68 && rs.phase === 'intact') {
        lay.shudderT -= dt;
        if (lay.shudderT < 0) {
          lay.shudderT = 1.4 + Math.random() * 1.4;
          lay.shudder = 0.35;
          shake(0.02 + 0.03 * dmg, 0.3);
          const dc = dustColor(lay.L);
          for (let k = 0; k < 10; k++) {
            const vi = lay.dustVerts[Math.floor(Math.random() * lay.dustVerts.length)];
            const P = lay.shape.geometry.attributes.position.array;
            if (vi != null) dust.emit({ position: new THREE.Vector3(P[vi * 3], P[vi * 3 + 1], P[vi * 3 + 2]), velocity: new THREE.Vector3(0, -0.6, 0), spread: 0.3, color: dc, size: 0.14, sizeEnd: 0.5, alpha: 0.5, life: 1.8, gravity: 1.6, drag: 0.8 });
          }
        }
        if (lay.shudder > 0) { lay.shudder -= dt; shud = 0.035 * (lay.shudder / 0.35); }
      }
      const a = amp + shud;
      lay.shake.position.set(
        lay.kick.x + a * (Math.sin(time * 31.7) * 0.6 + Math.sin(time * 53.1 + 1.3) * 0.4),
        lay.kick.y + a * 0.35 * Math.sin(time * 41.3 + 0.7),
        lay.kick.z + a * (Math.sin(time * 37.9 + 2.1) * 0.6 + Math.sin(time * 61.7) * 0.4),
      );

      // dust trickle from the upper surface as it weakens
      if (rs.phase === 'intact') {
        lay.dustAcc += dt * 34 * Math.pow(Math.max(0, dmg - 0.22), 1.3);
        const P = lay.shape.geometry.attributes.position.array;
        const dc = dustColor(lay.L);
        while (lay.dustAcc > 1 && lay.dustVerts.length) {
          lay.dustAcc -= 1;
          const vi = lay.dustVerts[Math.floor(Math.random() * lay.dustVerts.length)];
          const p = new THREE.Vector3(P[vi * 3], P[vi * 3 + 1], P[vi * 3 + 2]).add(lay.shake.position);
          dust.emit({ position: p, velocity: new THREE.Vector3(p.x * 0.05, -0.4, p.z * 0.05), spread: 0.12, color: dc, size: 0.07, sizeEnd: 0.32, alpha: 0.45, life: 2.2, gravity: 1.3, drag: 0.6, jitter: 0.05 });
        }
      }
    }

    // dents → GPU (at most once per frame)
    if (lay.dentDirty) {
      lay.dentDirty = false;
      const g = lay.shape.geometry;
      g.attributes.position.needsUpdate = true;
      g.attributes.normal.needsUpdate = true;
      g.attributes.aFresh.needsUpdate = true;
      g.attributes.aAO.needsUpdate = true;
    }

    // weak spots
    const wantWeak = lay.state === 'ready' && rs.phase === 'intact'
      ? Math.max(0, Math.min(MAX_WEAK, Math.floor(ctx.cards?.getModifiers?.()?.weakSpots || 0))) : 0;
    if (wantWeak !== weak.spots.length) weak.sync(wantWeak, lay.shake, placeWeak);
    for (let i = 0; i < weak.spots.length; i++) if (!weak.spots[i].active && Math.random() < dt * 2) weak.relocate(i, lay.shake, placeWeak);
    weak.update(dt, time);
    for (let i = 0; i < MAX_WEAK; i++) {
      const s = weak.spots[i];
      if (s && s.active) u.uWeak.value[i].set(s.local.x, s.local.y, s.local.z, s.appear);
      else u.uWeak.value[i].w = 0;
    }

    // lights
    if (flash.i > 0.01) {
      flashLight.color.copy(flash.color);
      flashLight.intensity = flash.i;
      flash.i *= Math.exp(-dt * 7);
    } else flashLight.intensity = 0;
    if (lay.L.isCore && lay.state !== 'sinking') {
      const broken = lay.halves ? 1 : 0;
      coreLight.intensity = (6 + 3 * Math.sin(time * 1.7) + 6 * dmg) * (lay.state === 'rising' ? clamp01(lay.t / RISE_DUR) : 1) * (broken ? 1.4 : 1);
      coreLight.position.set(0, broken ? 1.6 : 3.2, broken ? 1.8 : 0);
    } else coreLight.intensity = Math.max(0, coreLight.intensity - dt * 10);
    if (!ownLights) {
      if (flashLight.intensity > 0.05) ctx.fx?.requestLight?.(root.localToWorld(lightTmp.copy(flashLight.position)).clone(), flashLight.color, flashLight.intensity);
      if (coreLight.intensity > 0.05) ctx.fx?.requestLight?.(root.localToWorld(lightTmp.copy(coreLight.position)).clone(), coreLight.color, coreLight.intensity);
    }

    // crystals glow harder while the rock is close to breaking
    lay.crystal.uniforms.uGlowBoost.value = dmg * 0.8;

    dust.update(dt);
    motes.update(dt);
    debris.update(dt);
    pumpPrebuild();
  }

  function start() {
    // nothing to register; the first rock:layerStart (resumeAfterLoad) builds the layer.
  }

  return {
    object3D: root,
    raycast,
    isDamageable,
    surfacePointToward,
    relocateWeakSpot,
    getWeakSpots,
    getRadius: () => (cur && cur.state === 'ready' ? collider.r : (cur ? cur.shape.bodyR + 0.1 : collider.r)),
    getDamage: () => (cur ? cur.damage : 0),
    update,
    start,
    /** Shared rock-space FX (used by the chest reveal). */
    fx: { dust, motes, debris },
  };
}

function hashI(i) { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); }
