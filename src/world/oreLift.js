// BEDROCK VAULT — the Mine Lift's bucket elevator, standing against the east wall of the mine. OWNER: lead.
//
// Makes the machines' income visible: while machines send ore up (ore:produced by 'machine'), the chain runs —
// buckets (one InstancedMesh) climb the right leg heaped with the current layer's ore, tip over the head pulley and
// come back down empty; the head / boot pulleys turn with the chain. Faster ore → faster chain; a full Mine Lift
// stops it and its lantern glows red. The boot's gauge needle shows how full the lift is. E opens the Lift panel.
// Model: assets/models/ore_elevator.glb (children head_pulley, boot_pulley, needle); a simple stand-in until it loads.
//   ctx.oreLift.speed()  chain speed m/s (debug / tests)

import * as THREE from 'three';
import { LAYOUT, ORES, ROCK_ORE, layerDef, stationBuilt } from '../core/data.js';
import { clamp, damp } from '../player/noise.js';

const ANGLE = 90;          // degrees around the cave (same convention as the tunnels: 0 = behind the spawn)
const RADIUS = 14.05;
const HEAD = new THREE.Vector2(0, 5.55), BOOT = new THREE.Vector2(0, 0.95), PR = 0.3;
const N = 16;              // buckets on the loop
const BZ = 0.17;           // buckets hang in front of the chain

export function create(ctx) {
  const { events, state } = ctx;
  const a = (ANGLE * Math.PI) / 180;
  const root = new THREE.Group(); root.name = 'ore-elevator';
  root.position.set(Math.sin(a) * RADIUS, 0, Math.cos(a) * RADIUS);
  root.rotation.y = Math.atan2(-root.position.x, -root.position.z); // front (+Z) faces the rock
  const body = new THREE.Group(); body.name = 'ore_elevator';
  {
    const wood = new THREE.MeshStandardMaterial({ color: '#8a6038', roughness: 0.85 });
    for (const x of [-0.3, 0.3]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.2, 0.42), wood); leg.position.set(x, 3.15, 0); body.add(leg); }
    const boot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 0.95), wood); boot.position.y = 0.6; body.add(boot);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.7), wood); head.position.y = 5.65; body.add(head);
  }
  root.add(body);
  ctx.scene.add(root);
  ctx.addCollider?.({ x: root.position.x, z: root.position.z, r: 0.85 });

  let head = null, boot = null, needle = null, lampMats = [];
  ctx.assets?.swapIn?.('ore_elevator', body)?.then?.((ok) => {
    if (!ok) return;
    head = body.getObjectByName('head_pulley'); boot = body.getObjectByName('boot_pulley'); needle = body.getObjectByName('needle');
    const seen = new Map();
    body.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      if (o.material?.name?.startsWith?.('Emissive_Lamp')) {
        if (!seen.has(o.material)) { const c = o.material.clone(); c.userData.base = c.emissive.clone(); c.userData.baseI = c.emissiveIntensity; seen.set(o.material, c); lampMats.push(c); }
        o.material = seen.get(o.material);
      }
    });
  })?.catch?.(() => {});

  // ------------------------------------------------------------------ buckets + their ore (two instanced meshes)
  // a scoop: narrow at the bottom, flaring out to a wide lip at the top
  const bucketGeo = (() => {
    const g = new THREE.BoxGeometry(0.24, 0.14, 0.16, 1, 1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 1.12); p.setZ(i, p.getZ(i) * 1.5 + 0.03); }
    g.computeVertexNormals();
    return g;
  })();
  const bucketMat = new THREE.MeshStandardMaterial({ name: 'ElevatorBucket', color: '#c0602f', metalness: 0.25, roughness: 0.5, emissive: '#3a1406', emissiveIntensity: 0.6 });
  const buckets = new THREE.InstancedMesh(bucketGeo, bucketMat, N);
  buckets.name = 'elevator-buckets';
  const oreMat = new THREE.MeshStandardMaterial({ name: 'ElevatorOre', color: '#c9773a', roughness: 0.7, metalness: 0.2, flatShading: true });
  const ore = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 0), oreMat, N);
  ore.name = 'elevator-ore';
  buckets.castShadow = false; ore.castShadow = false;
  buckets.frustumCulled = false; ore.frustumCulled = false;
  root.add(buckets, ore);

  const UP = HEAD.y - BOOT.y;
  const ARC = Math.PI * PR;
  const LOOP = 2 * UP + 2 * ARC;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  /** Point on the chain loop at distance s → { x, y, rot (bucket roll), full (0..1 how much ore it still holds) }. */
  function along(s) {
    s = ((s % LOOP) + LOOP) % LOOP;
    if (s < UP) return { x: PR, y: BOOT.y + s, rot: 0, full: 1 };
    s -= UP;
    if (s < ARC) { const th = s / PR; return { x: PR * Math.cos(th), y: HEAD.y + PR * Math.sin(th), rot: th, full: th < 1.3 ? 1 : 0 }; }
    s -= ARC;
    if (s < UP) return { x: -PR, y: HEAD.y - s, rot: Math.PI, full: 0 };
    s -= UP;
    const th = Math.PI + s / PR;
    return { x: PR * Math.cos(th), y: BOOT.y + PR * Math.sin(th), rot: th, full: 0 };
  }

  // ------------------------------------------------------------------ ore flow → chain speed
  let rate = 0, inst = 0, flowT = 0;           // machine ore per second (smoothed)
  events.on('ore:produced', ({ n, by }) => { if (by === 'machine' && n > 0) inst += n; });
  let speed = 0, travel = 0, t = 0;
  const oreColor = new THREE.Color();
  let lastOre = '';
  const biz = () => ctx.business;
  function liftFill() {
    try { const c = biz()?.liftCap?.() || 0; return c > 0 ? clamp((biz()?.liftTotal?.() || 0) / c, 0, 1) : 0; } catch { return 0; }
  }

  function start() {
    ctx.interact?.register?.({
      id: 'ore-elevator',
      position: new THREE.Vector3(root.position.x, 0.6, root.position.z),
      radius: 2.6,
      prompt: () => {
        let tot = 0, cap = 0;
        try { tot = biz()?.liftTotal?.() || 0; cap = biz()?.liftCap?.() || 0; } catch { /* business not ready */ }
        return `Mine Lift — ${Math.floor(tot)} / ${cap} ore${tot >= cap && cap ? ' · FULL' : ''} (machines send their ore up here)`;
      },
      onInteract: () => biz()?.openLift?.(),
    });
  }

  function update(dt) {
    const inMine = (ctx.zones?.current ?? 'mine') === 'mine';
    root.visible = inMine && stationBuilt(state, 'oreLift');   // beta: built at Larry's Build Board
    t += dt;
    flowT += dt;
    if (flowT >= 1) { rate += (inst / flowT - rate) * (1 - Math.exp(-flowT / 6)); inst = 0; flowT = 0; }
    const fill = liftFill();
    const full = fill >= 0.999;
    let machinesOn = false;
    try { machinesOn = (ctx.machines?.activeDps?.() || 0) > 0; } catch { machinesOn = false; }
    const want = full ? 0 : (machinesOn || rate > 0.05) ? clamp(0.16 + rate * 0.06, 0.16, 0.85) : 0;
    speed += (want - speed) * damp(want > speed ? 1.2 : 2.5, dt);
    if (!inMine) return;
    travel += speed * dt;

    // ore colour follows the layer being mined
    const id = ROCK_ORE[layerDef(state.rock.tier, state.rock.layer)?.typeKey] || 'copper';
    if (id !== lastOre) { lastOre = id; oreColor.set(ORES[id]?.color || '#c9773a'); oreMat.color.copy(oreColor); oreMat.emissive.copy(oreColor).multiplyScalar(0.3); }

    for (let i = 0; i < N; i++) {
      const p = along(travel + (i / N) * LOOP);
      e.set(0, 0, p.rot); q.setFromEuler(e);
      pos.set(p.x * 1.0, p.y, BZ); scl.set(1, 1, 1);
      m4.compose(pos, q, scl); buckets.setMatrixAt(i, m4);
      // ore heaped in the climbing buckets (a little jiggle), gone once tipped over the head
      const k = p.full && rate + speed > 0.05 ? 1 : 0;
      pos.set(p.x - Math.sin(p.rot) * 0.06, p.y + Math.cos(p.rot) * 0.06, BZ);
      scl.setScalar(k ? 0.9 + 0.25 * Math.abs(Math.sin(i * 2.3)) : 0.0001);
      e.set(i, i * 0.7, i * 1.3); q.setFromEuler(e);
      m4.compose(pos, q, scl); ore.setMatrixAt(i, m4);
    }
    buckets.instanceMatrix.needsUpdate = true; ore.instanceMatrix.needsUpdate = true;
    const w = speed / PR;
    if (head) head.rotation.z += w * dt;
    if (boot) boot.rotation.z += w * dt;
    if (needle) needle.rotation.z = THREE.MathUtils.lerp(needle.rotation.z, -THREE.MathUtils.degToRad(-120 + 240 * fill), damp(3, dt));
    for (const m of lampMats) {
      if (full) { m.emissive.set('#ff3a20'); m.emissiveIntensity = m.userData.baseI * (0.8 + 0.6 * (0.5 + 0.5 * Math.sin(t * 5))); }
      else { m.emissive.copy(m.userData.base); m.emissiveIntensity = m.userData.baseI * (0.9 + 0.1 * Math.sin(t * 7.3)); }
    }
    // the whole frame shivers a touch while it runs
    body.position.x = speed > 0.05 ? Math.sin(t * 31) * 0.002 * speed : 0;
  }

  return { start, update, speed: () => speed, rate: () => rate, object3D: root };
}
