// BEDROCK VAULT — the Ore Railway (a Mine Service): a ring of track around the rock where little mine carts collect
// the machines' ore and tip it onto a conveyor up to the Mine Lift's bucket elevator. OWNER: lead.
//
// Track: two steel rails + instanced sleepers on a circle of RAIL.r between the machine pads and Biscuit's walk; a
// short conveyor at the east (90°) runs from the ring to the elevator's hopper. Carts (one InstancedMesh, the rails'
// minecart geometry; heaps another) roll round at RAIL.speed; each heap grows as the cart passes the pads and empties
// with a tumble of chunks at the conveyor. The number of carts = the service level (Sell Counter → Mine Services);
// every level also adds MINE_SERVICES.rail.ore to the ore every machine sends up the lift (business.js).
// Built when the first level is bought; only drawn in the mine. No colliders on the track (you walk over it).
//   ctx.oreRail.level() · ctx.oreRail.oreMult() · ctx.oreRail.carts() → [{ x, y, z, yaw }] (the carts right now; Biscuit rides)

import * as THREE from 'three';
import { MINE_SERVICES, ORES, ROCK_ORE, layerDef } from '../core/data.js';
import { createCartModels } from '../rails/cartModel.js';
import { bakeModel } from '../rails/pieces.js';
import { makeConveyor } from './rooms/models.js';
import { M } from './mats.js';

const R = 8.62, GAUGE = 0.45, SPEED = 1.25, UNLOAD = Math.PI / 2;

export function create(ctx) {
  const { state, events } = ctx;
  const level = () => Math.max(0, Math.min(MINE_SERVICES.rail.maxLevel, state.mine?.rail || 0));
  const oreMult = () => 1 + (MINE_SERVICES.rail.ore[level()] || 0);
  const root = new THREE.Group(); root.name = 'ore-railway'; root.visible = false;
  ctx.scene.add(root);
  let built = false, carts = null, heaps = null, belt = null, models = null;
  const N = MINE_SERVICES.rail.maxLevel;

  function build() {
    if (built) return;
    built = true;
    // rails: two thin rings
    const railGeo = (() => {
      const a = new THREE.TorusGeometry(R + GAUGE, 0.028, 4, 180); a.rotateX(Math.PI / 2);
      const b = new THREE.TorusGeometry(R - GAUGE, 0.028, 4, 180); b.rotateX(Math.PI / 2);
      const g = new THREE.BufferGeometry();
      const merge = (geos) => { const pos = [], nrm = [], idx = []; let off = 0; for (const x of geos) { const p = x.attributes.position, n = x.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nrm.push(n.getX(i), n.getY(i), n.getZ(i)); } for (let i = 0; i < x.index.count; i++) idx.push(x.index.getX(i) + off); off += p.count; } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx); };
      merge([a, b]); a.dispose(); b.dispose();
      g.translate(0, 0.1, 0);
      return g;
    })();
    const rails = new THREE.Mesh(railGeo, M.steel()); rails.name = 'rail-ring'; rails.receiveShadow = true;
    // sleepers
    const n = Math.round((2 * Math.PI * R) / 0.6);
    const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.06, 1.18), M.darkWood(), n);
    sleepers.name = 'rail-sleepers'; sleepers.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      e.set(0, a, 0); q.setFromEuler(e); p.set(Math.sin(a) * R, 0.04, Math.cos(a) * R);
      m4.compose(p, q, s); sleepers.setMatrixAt(i, m4);
    }
    // conveyor from the ring (east) to the elevator's hopper
    const conv = makeConveyor(3.6, 7);
    conv.group.scale.set(1, 0.72, 1);
    conv.group.position.set(Math.sin(UNLOAD) * (R + 2.35), 0, Math.cos(UNLOAD) * (R + 2.35));
    conv.group.rotation.y = UNLOAD + Math.PI / 2;   // its length (local X) runs outward
    belt = conv.beltTex;
    for (const d of [1.0, 2.0, 3.0]) ctx.addCollider?.({ x: Math.sin(UNLOAD) * (R + 0.6 + d), z: Math.cos(UNLOAD) * (R + 0.6 + d), r: 0.42 });
    // carts + heaps (instanced; the minecart GLB swaps in through the rails' cart models)
    models = createCartModels(ctx, { bakeModel });
    carts = new THREE.InstancedMesh(models.cartGeo, models.cartMat, N);
    heaps = new THREE.InstancedMesh(models.heapGeo, models.heapMat, N);
    carts.name = 'rail-carts'; heaps.name = 'rail-heaps';
    carts.castShadow = true; carts.receiveShadow = true; heaps.castShadow = false;
    carts.frustumCulled = false; heaps.frustumCulled = false;
    for (let i = 0; i < N; i++) { heaps.setColorAt(i, new THREE.Color('#c9773a')); carts.setColorAt(i, new THREE.Color(['#9a5a34', '#6f7a52', '#7a4e6a'][i % 3])); }
    models.onSwap((md) => { carts.geometry = md.cartGeo; heaps.geometry = md.heapGeo; });
    models.loadGLBs?.();
    root.add(rails, sleepers, conv.group, carts, heaps);
  }

  let t = Math.random() * 100, lastOre = '';
  const oreCol = new THREE.Color();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const prevA = new Float32Array(N).fill(-1);
  const cartPos = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, yaw: 0 }));
  let nActive = 0;
  function update(dt) {
    const lv = level();
    if (lv > 0 && !built) build();
    const inMine = (ctx.zones?.current ?? 'mine') === 'mine';
    root.visible = built && inMine;
    if (!root.visible) return;
    t += dt;
    if (belt) belt.offset.x = (belt.offset.x - dt * 0.5) % 1;
    const flowing = (ctx.machines?.activeDps?.() || 0) > 0;
    const id = ROCK_ORE[layerDef(state.rock.tier, state.rock.layer)?.typeKey] || 'copper';
    if (id !== lastOre) { lastOre = id; oreCol.set(ORES[id]?.color || '#c9773a'); for (let i = 0; i < N; i++) heaps.setColorAt(i, oreCol); if (heaps.instanceColor) heaps.instanceColor.needsUpdate = true; }
    const w = SPEED / R;
    nActive = lv;
    for (let i = 0; i < N; i++) {
      if (i >= lv) { m4.makeScale(0, 0, 0); carts.setMatrixAt(i, m4); heaps.setMatrixAt(i, m4); continue; }
      const a = (t * w + (i / lv) * Math.PI * 2) % (Math.PI * 2);
      const yaw = Math.atan2(Math.cos(a), -Math.sin(a));
      const rock = Math.sin(t * 9 + i) * 0.012;
      e.set(0, yaw, rock, 'YXZ'); q.setFromEuler(e);
      p.set(Math.sin(a) * R, 0.13 + Math.abs(Math.sin(t * 7 + i * 2)) * 0.006, Math.cos(a) * R);
      m4.compose(p, q, one); carts.setMatrixAt(i, m4);
      const cp = cartPos[i]; cp.x = p.x; cp.y = p.y; cp.z = p.z; cp.yaw = yaw;
      // the heap: fills over the lap since the last unload, empties at the conveyor
      const since = ((a - UNLOAD) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const fill = (flowing ? 1 : 0.4) * Math.min(1, since / (Math.PI * 1.7));
      sc.set(1, Math.max(0.001, fill), 1);
      p.y += (models.heapBase || 0.55) * 0.85;
      m4.compose(p, q, sc); heaps.setMatrixAt(i, m4);
      // passing the unload point: a tumble of chunks onto the conveyor
      if (prevA[i] >= 0 && prevA[i] < UNLOAD && a >= UNLOAD && flowing) {
        try { ctx.fx?.burst?.({ position: new THREE.Vector3(Math.sin(UNLOAD) * (R + 0.7), 0.8, Math.cos(UNLOAD) * (R + 0.7)), normal: new THREE.Vector3(Math.sin(UNLOAD), 0.6, Math.cos(UNLOAD)), color: `#${oreCol.getHexString()}`, count: 10, speed: 2.2, size: 0.07, gravity: 9, life: 0.7, kind: 'chip' }); } catch { /* optional */ }
      }
      prevA[i] = a;
    }
    carts.instanceMatrix.needsUpdate = true; heaps.instanceMatrix.needsUpdate = true;
  }
  events.on('services:bought', ({ kind }) => { if (kind === 'rail') build(); });
  return { update, level, oreMult, carts: () => (root.visible ? cartPos.slice(0, nActive) : []), object3D: root };
}
