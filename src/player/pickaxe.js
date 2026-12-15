// BEDROCK VAULT — pickaxe / weapon viewmodel + swing. OWNER: agent 1 (first-person gameplay); gear: gear agent.
//
//   ctx.pickaxe.swing()      start a swing if ready (click / hold calls this). Returns true if a swing started.
//   ctx.pickaxe.object3D     the viewmodel root (child of the camera)
//   ctx.pickaxe.isHolding()  mouse button held (auto-repeat)
//   ctx.pickaxe.model        the docs/MODELS.md 'pickaxe' group of the Iron Pickaxe (swapIn('pickaxe', …) target)
//   ctx.pickaxe.held()       { key, kind, id, group, style } — what is in the hand right now
// What is held follows the equipped gear: in the mine the equipped pickaxe (procedural rarity variant, then
// swapIn('pickaxe_<copper|cobalt|ember|sunforged>')), in The Deep the equipped weapon (procedural, then
// swapIn('weapon_<id>')) or the pickaxe when unarmed. Swaps on gear:changed / zone:enter (holsters, swaps, draws).
// Cadence: mine = PLAYER.swingInterval / modifiers.swingSpeed; The Deep = WEAPONS[id].cooldown (UNARMED when none).
// Swing styles: 'pick' (overhead pick), 'slash' (wide horizontal slash: blades + axes), 'smash' (overhead hammer).
// Anticipation → strike → impact (ctx.combat.swingImpact in the mine, ctx.arena.playerAttack in The Deep, exactly
// once per swing) → hit: hit-stop + recoil + camera kick scaled by damage, weak/crit/vein and how close the rock
// is to breaking; in The Deep only the playerAttack result { hit, kills, damage, crit } counts (light shake on a hit,
// heavier hit-stop on crit); miss: whiff follow-through. Emits player:swing in the mine (audio plays the pickaxe
// whoosh); in The Deep it plays audio 'slash' ({ heavy } for the hammer / ember axe / greatsword) as the strike starts
// and emits player:attack { swingIndex, weapon } instead, so the whoosh isn't doubled.
//
// Rendering: the viewmodel is drawn at 0.4 scale around the camera AND its depth is squeezed into the front 4% of
// the depth buffer (vertex shader), so it never clips into the rock or a station, while still self-occluding.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PLAYER, WEAPONS, UNARMED } from '../core/data.js';
import { buildPickaxe, buildFist, buildForearm, makeMaterials, makeVariantMaterials, PICK_VARIANTS } from './pickaxeModel.js';
import { buildWeapon } from '../gear/weaponModels.js';
import { pickVariant, weaponType, PICK_LOOK, WEAPON_LOOK } from '../gear/gearLook.js';
import { noise1, damp, springStep, clamp, lerp, easeOutCubic, easeInCubic, easeInOutSine } from './noise.js';
import { smoothDamp } from '../core/motion.js';
import { el, injectStyle } from '../ui/dom.js';

const VM_SCALE = 0.4;
const GRIP_Y = 0.15; // where the hand holds the handle (spec space, meters from the butt)

// Poses: [px, py, pz, sx, sy, sz]: hand offset (camera space, natural meters) + swing rotation in the pick's own
// frame (sx = about the cheek axis: negative drives the head toward the pick point; sy twists; sz rolls the handle).
const P_REST = [0, 0, 0, 0, 0, 0];
const P_WIND = [-0.199, 0.226, 0.268, 0.488, 0.242, -0.349];
const P_IMPACT = [-0.236, 0.153, 0.144, -0.713, -0.866, -0.509];
// every other pick swing winds up differently (higher, more over the shoulder, less twist) so steady mining isn't one
// loop; the impact pose is shared so the point still lands on the crosshair
const P_WIND_B = [-0.13, 0.27, 0.31, 0.64, 0.08, -0.2];
const windB = new Float64Array(6);
const P_FOLLOW = [-0.15, -0.034, -0.074, -0.94, -0.367, -0.421];
const P_HOLSTER = [0.12, -0.5, 0.12, 0.5, 0, -0.3];
const P_BOUNCE = [0.02, 0.05, 0.06, 0.34, 0.06, 0.08]; // recoil kick-back after a solid hit (scaled by power)
// Weapon poses: [px, py, pz, rx, ry, rz] — hand offset + a camera-space rotation about the hand (order YXZ:
// rx < 0 tips the blade forward, ry > 0 sweeps it to the left, rz > 0 rolls it counter-clockwise).
const S_REST = [0.03, -0.03, 0.03, -0.52, 0.14, 0.1]; // ready: blade angled forward into the scene
const S_WIND = [0.12, 0.14, 0.08, -1.2, -0.8, -0.3];
const S_IMPACT = [-0.12, 0.3, -0.12, -1.38, 0.18, 0.22];
const S_FOLLOW = [-0.5, 0.12, -0.04, -1.35, 1.05, 0.5];
const S_BOUNCE = [0.04, 0.03, 0.05, 0.1, -0.14, -0.06];
const H_REST = [0.04, -0.06, 0.05, -0.5, 0.12, 0.06];
const H_WIND = [-0.04, 0.22, 0.2, 0.45, 0.08, 0.1];
const H_IMPACT = [-0.12, 0.1, -0.16, -1.1, 0.08, 0.14];
const H_FOLLOW = [-0.14, -0.12, -0.1, -1.42, 0.05, 0.12];
const H_BOUNCE = [0.02, 0.06, 0.05, 0.3, 0, 0];
// Inspect (V, and a flourish after equipping a new pickaxe): keyframes [t, px, py, pz, rx, ry, rz, twirl] — hand
// offset + a camera-space wrist rotation about the grip (YXZ, like the weapon poses) + spin about the handle.
const INSPECT = [
  [0.00, 0, 0, 0, 0, 0, 0, 0],
  [0.55, -0.4, 0.2, 0.3, -0.42, -0.26, 0.16, 0],
  [1.45, -0.42, 0.22, 0.32, -0.5, 0.24, 0.12, 0],
  [2.05, -0.42, 0.22, 0.32, -0.5, 0.1, 0.12, Math.PI],
  [2.95, -0.4, 0.2, 0.3, -0.4, -0.28, 0.2, Math.PI],
  [3.5, 0, 0, 0, 0, 0, 0, Math.PI * 2],
];
const INSPECT_LEN = INSPECT[INSPECT.length - 1][0];
const HEAVY_WEAPONS = new Set(['void_hammer', 'ember_axe', 'sunforged_greatsword']);
const POSES = { P_REST, P_WIND, P_IMPACT, P_FOLLOW, P_HOLSTER, P_BOUNCE, S_REST, S_WIND, S_IMPACT, S_FOLLOW, S_BOUNCE, H_REST, H_WIND, H_IMPACT, H_FOLLOW, H_BOUNCE };
/** Per swing style: poses, where the swing rotation goes ('swing' = the pick's own frame, 'hand' = camera space),
 *  wind-up share of the time to impact, and trail strength. */
const STYLES = {
  pick:  { rest: P_REST, wind: P_WIND, impact: P_IMPACT, follow: P_FOLLOW, bounce: P_BOUNCE, rot: 'swing', windK: 0.56, trail: 0.42, trailDecay: 9 },
  slash: { rest: S_REST, wind: S_WIND, impact: S_IMPACT, follow: S_FOLLOW, bounce: S_BOUNCE, rot: 'hand', windK: 0.5, trail: 0.36, trailDecay: 7 },
  smash: { rest: H_REST, wind: H_WIND, impact: H_IMPACT, follow: H_FOLLOW, bounce: H_BOUNCE, rot: 'hand', windK: 0.64, trail: 0.34, trailDecay: 7 },
};

/** Rest placement of the hand + how the pickaxe sits in it (tunable at runtime through ctx.pickaxe.tune). */
const TUNE = {
  hand: [0.694, -0.638, -0.851], // grip position in camera space (natural meters, before VM_SCALE)
  tilt: 0.245,                     // handle leans forward (rad)
  roll: 0.235,                     // handle leans toward screen center
  yaw: 1.553,                      // pick tip turned toward screen center (π/2 = pointing straight left)
  arm: [0.55, -0.55, 0.62],      // forearm direction (camera space)
};

// Squeeze clip-space depth into the front of the range so the viewmodel draws over the world.
export function depthHack(material) {
  if (material.userData.bvViewmodel) return;
  material.userData.bvViewmodel = true;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n\tgl_Position.z = gl_Position.z * 0.04 - 0.96 * gl_Position.w;',
    );
  };
  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|bv-viewmodel`;
  material.needsUpdate = true;
}

export function create(ctx) {
  const { camera, events, state } = ctx;

  // ------------------------------------------------------------------ environment for believable steel
  let envMap = null;
  if (ctx.quality?.tier?.envMap !== false) try {
    const pmrem = new THREE.PMREMGenerator(ctx.renderer);
    const room = new RoomEnvironment();
    envMap = pmrem.fromScene(room, 0.04).texture;
    room.dispose?.();
    pmrem.dispose();
  } catch (err) { console.warn('[pickaxe] env map unavailable', err); }

  const M = makeMaterials(THREE);
  for (const m of Object.values(M)) {
    if (envMap) { m.envMap = envMap; m.envMapIntensity = m.metalness > 0.5 ? 0.55 : 0.22; }
  }

  // ------------------------------------------------------------------ hierarchy
  // camera → root (scale) → rig (rest + sway/bob) → pivot (hand position + holster) → [forearm,
  //   handRot (weapon swings, camera space) → pickRoot (rest orientation) → swingRot (pick swing)
  //   → inner (Ry π, grip offset) → [twirlG (spin about the handle) → [holder (twist / scale) → held item group
//   (swap target), extras], fist]]
  const root = new THREE.Group();
  root.name = 'viewmodel';
  root.scale.setScalar(VM_SCALE);
  camera.add(root);
  const rig = new THREE.Group();
  const pivot = new THREE.Group();
  const handRot = new THREE.Group();
  handRot.rotation.order = 'YXZ';
  const pickRoot = new THREE.Group();
  const swingRot = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = Math.PI;
  inner.position.y = -GRIP_Y;
  const holder = new THREE.Group();
  const twirlG = new THREE.Group(); // spins the tool in the hand about its handle (inspect flip, idle twirl)
  root.add(rig); rig.add(pivot); pivot.add(handRot); handRot.add(pickRoot); pickRoot.add(swingRot); swingRot.add(inner);
  inner.add(twirlG); twirlG.add(holder);

  const built = buildPickaxe(THREE, M);
  const model = built.group;
  holder.add(model);
  const fist = buildFist(THREE, M);
  fist.position.y = GRIP_Y;
  inner.add(fist);
  const armDir = new THREE.Vector3(...TUNE.arm).normalize();
  let forearm = buildForearm(THREE, M, armDir);
  pivot.add(forearm);

  // card adornments (outside the swap group so a GLB pickaxe keeps them)
  const extras = new THREE.Group();
  twirlG.add(extras);
  const lensMat = new THREE.MeshStandardMaterial({ color: '#2a1a05', emissive: '#ffb347', emissiveIntensity: 0, roughness: 0.15, metalness: 0.2 });
  const lensRimMat = M.brass;
  const lenses = [];
  for (const sx of [1, -1]) {
    const g = new THREE.Group();
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), lensMat);
    lens.rotation.z = -sx * Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0038, 6, 16), lensRimMat);
    rim.rotation.y = Math.PI / 2;
    g.add(lens, rim);
    g.position.set(sx * 0.039, 0.8, 0);
    g.visible = false;
    extras.add(g);
    lenses.push(g);
  }
  const echoMat = new THREE.MeshStandardMaterial({ color: '#0d2a33', emissive: '#5fe8ff', emissiveIntensity: 0, roughness: 0.3, metalness: 0.4 });
  const echoRing = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0045, 6, 20), echoMat);
  echoRing.rotation.x = Math.PI / 2;
  echoRing.scale.set(1.12, 0.92, 1);
  echoRing.position.y = 0.6;
  echoRing.visible = false;
  extras.add(echoRing);

  // the worn pickaxe charm (pickaxe_charms.glb, one joint per charm): tied to a little brass collar on the haft just
  // under the head, it hangs on a pendulum simulated in WORLD space (gravity scaled like the viewmodel), so swings,
  // turning, walking, the inspect flip and idle twirls all set it swinging. The bell jingles when it's jolted.
  const CHARM_AT = new THREE.Vector3(0.043, 0.7, 0.0);   // extras space (butt → head along +Y), just under the head
  const CHARM_SCALE = 2.2;                               // the GLB is authored life-size; a bit chunkier reads in hand
  const CHARM_LEN = 0.045 * CHARM_SCALE;                 // pivot → the charm's centre of mass (pickaxe space)
  const charmG = new THREE.Group(); charmG.name = 'charm'; charmG.position.copy(CHARM_AT); charmG.visible = false;
  const charmCollar = new THREE.Mesh(new THREE.TorusGeometry(0.0385, 0.0055, 6, 20), M.brass);
  charmCollar.rotation.x = Math.PI / 2; charmCollar.position.set(0, CHARM_AT.y, 0); charmCollar.visible = false;
  extras.add(charmG, charmCollar);
  const cs = { lib: null, id: null, obj: null, init: false, p: new THREE.Vector3(), v: new THREE.Vector3(), prevA: new THREE.Vector3(),
    spin: 0, spinV: 0, jingle: 0 };
  const cA = new THREE.Vector3(), cAi = new THREE.Vector3(), cD = new THREE.Vector3(), cS = new THREE.Vector3(), cQ = new THREE.Quaternion(), cQ2 = new THREE.Quaternion();
  const DOWN = new THREE.Vector3(0, -1, 0), UPY = new THREE.Vector3(0, 1, 0);
  function syncCharm() {
    const want = state.charms?.worn || null;
    if (want === cs.id && (cs.obj || !want)) return;
    if (cs.obj) { charmG.remove(cs.obj); cs.obj = null; }
    cs.id = want; cs.init = false;
    charmG.visible = charmCollar.visible = !!want;
    if (!want) return;
    const attach = () => {
      const src = cs.lib?.getObjectByName(want);
      if (!src || cs.id !== want || cs.obj) return;
      const o = src.clone(true);
      o.position.set(0, 0, 0);
      o.scale.setScalar(CHARM_SCALE);
      prepare(o);
      cs.obj = o; charmG.add(o);
    };
    if (cs.lib) attach();
    else ctx.assets?.model?.('pickaxe_charms')?.then?.((m) => { if (m) { cs.lib = m; attach(); } })?.catch?.(() => {});
  }
  function updateCharm(dt) {
    if (!cs.obj || !extras.visible || !root.visible) { cs.init = false; return; }
    charmG.updateWorldMatrix(true, false);
    cA.setFromMatrixPosition(charmG.matrixWorld);
    const ws = cS.setFromMatrixScale(charmG.matrixWorld).y;
    const L = CHARM_LEN * ws;
    if (!cs.init || cA.distanceTo(cs.prevA) > 0.5) { cs.p.copy(cA); cs.p.y -= L; cs.v.set(0, 0, 0); cs.prevA.copy(cA); cs.init = true; }
    const n = 3, h = Math.min(dt, 0.05) / n;
    let jolt = 0;
    for (let i = 1; i <= n; i++) {
      cAi.lerpVectors(cs.prevA, cA, i / n);
      cs.v.y -= 9.8 * ws * h;
      cs.v.multiplyScalar(Math.exp(-2.2 * h));        // air drag + a little friction at the knot
      cs.p.addScaledVector(cs.v, h);
      cD.subVectors(cs.p, cAi);
      const d = cD.length() || 1e-6;
      cD.multiplyScalar(1 / d);
      cs.p.copy(cAi).addScaledVector(cD, L);
      const radial = cs.v.dot(cD);
      jolt = Math.max(jolt, Math.abs(radial));
      cs.v.addScaledVector(cD, -radial);
    }
    cs.prevA.copy(cA);
    // point the charm's −Y down the cord, expressed in the collar's (extras') frame
    cD.subVectors(cs.p, cA).normalize();
    charmG.parent.getWorldQuaternion(cQ).invert();
    cD.applyQuaternion(cQ);
    cQ2.setFromUnitVectors(DOWN, cD);
    // a lazy twist about the cord, kicked by how fast it swings
    const sp = cs.v.length() / Math.max(ws, 1e-3);
    cs.spinV += (sp * 0.6 - cs.spin * 4) * dt;
    cs.spinV *= Math.exp(-1.5 * dt);
    cs.spin += cs.spinV * dt;
    charmG.quaternion.copy(cQ2).multiply(cQ.setFromAxisAngle(UPY, cs.spin));
    cs.jingle -= dt;
    if (cs.id === 'bell' && cs.jingle <= 0 && (sp > 1.6 || jolt / Math.max(ws, 1e-3) > 0.9)) {
      cs.jingle = 0.32;
      try { ctx.audio?.play?.('catBell'); } catch { /* optional */ }
    }
  }
  events.on('charm:worn', syncCharm);
  events.on('save:loaded', syncCharm);

  // swing trail ribbon (additive, fades) — tip path in root space
  const TRAIL_N = 24;
  const trailPos = new Float32Array(TRAIL_N * 2 * 3);
  const trailCol = new Float32Array(TRAIL_N * 2 * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3).setUsage(THREE.DynamicDrawUsage));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3).setUsage(THREE.DynamicDrawUsage));
  const tIdx = [];
  for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; tIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  trailGeo.setIndex(tIdx);
  const trailMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const trail = new THREE.Mesh(trailGeo, trailMat);
  trail.frustumCulled = false;
  trail.renderOrder = 10;
  root.add(trail);
  const trailHist = Array.from({ length: TRAIL_N }, () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), life: 0 }));
  let trailHead = 0;
  let trailEmit = 0;
  const tipLocal = new THREE.Vector3(0, 0.8 - 0.09, 0.33);  // pick point (spec space)
  const midLocal = new THREE.Vector3(0, 0.8 - 0.065, 0.285);
  const trailColor = new THREE.Color('#ffd9a0'); // follows the held item (rarity glow)

  function prepare(obj) {
    obj.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
      o.renderOrder = 5;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (envMap && m.isMeshStandardMaterial && !m.envMap) { m.envMap = envMap; m.envMapIntensity = m.metalness > 0.5 ? 0.55 : 0.22; }
        depthHack(m);
      }
    });
  }
  prepare(root);

  // ------------------------------------------------------------------ held items (pickaxes + weapons)
  // entry = { key, kind, id, group, head, glintMats, grip, tip, mid, style, trail, scale, twist, swapped }
  const entries = new Map();
  const ironEntry = { key: 'pickaxe:iron', kind: 'pickaxe', id: 'iron_pick', group: model, head: built.head, glintMats: [M.steel],
    grip: GRIP_Y, tip: tipLocal, mid: midLocal, style: 'pick', trail: PICK_LOOK.iron_pick.trail, scale: 1, twist: 0, swapped: false };
  entries.set(ironEntry.key, ironEntry);
  let cur = ironEntry;
  let pendingKey = null;

  function swapGLB(entry, name) {
    ctx.assets?.swapIn?.(name, entry.group).then((ok) => {
      if (!ok) return;
      entry.swapped = true;
      // safety net: a GLB sword modelled with its edges along X instead of Z (older spec) is turned so the edge
      // leads the slash. Measured in the item's own space, not through the viewmodel's rotations.
      const glb = entry.group.children[0];
      if (entry.kind === 'weapon' && weaponType(entry.id) === 'blade' && glb) {
        entry.group.updateWorldMatrix(true, true);
        const inv = entry.group.matrixWorld.clone().invert();
        const box = new THREE.Box3(), b = new THREE.Box3(), mtx = new THREE.Matrix4();
        glb.traverse((o) => {
          if (!o.isMesh || !o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          box.union(b.copy(o.geometry.boundingBox).applyMatrix4(mtx.multiplyMatrices(inv, o.matrixWorld)));
        });
        const size = box.getSize(new THREE.Vector3());
        if (size.x > size.z * 1.4) glb.rotation.y += Math.PI / 2;
      }
      prepare(entry.group);
      applyCards();
    }).catch(() => {});
  }
  // optional Blender GLB (docs/MODELS.md 'pickaxe')
  swapGLB(ironEntry, 'pickaxe');

  function entryFor(key) {
    if (entries.has(key)) return entries.get(key);
    const [kind, id] = key.split(':');
    let e;
    if (kind === 'pickaxe') {
      const VM = makeVariantMaterials(THREE, M, id);
      const b = buildPickaxe(THREE, VM, id);
      const pid = `${id}_pick`;
      e = { key, kind, id: pid, group: b.group, head: b.head, glintMats: [VM.steel], grip: GRIP_Y, tip: tipLocal, mid: midLocal, style: 'pick',
        trail: PICK_LOOK[pid]?.trail || '#ffd9a0', scale: 1, twist: 0, swapped: false, glbName: `pickaxe_${id}` };
    } else {
      const w = buildWeapon(THREE, id, M);
      e = { key, kind, id, group: w.group, head: null, glintMats: w.glintMats, grip: 0, tip: w.tip, mid: w.mid, style: w.type === 'hammer' ? 'smash' : 'slash',
        trail: w.trail || WEAPON_LOOK[id]?.trail || '#ffffff', scale: w.scale || 1, twist: w.twist || 0, swapped: false, glbName: `weapon_${id}` };
    }
    prepare(e.group);
    entries.set(key, e);
    swapGLB(e, e.glbName);
    return e;
  }

  /** What should be in the hand: the equipped weapon in The Deep, else the equipped pickaxe. */
  function desiredKey() {
    const zone = ctx.zones?.current ?? 'mine';
    if (zone === 'arena') {
      const w = weaponDef();
      if (w?.id && WEAPONS[w.id]) return `weapon:${w.id}`;
    }
    let pid = 'iron_pick';
    try { pid = ctx.actions.equippedPickaxe?.()?.id || 'iron_pick'; } catch { /* default */ }
    const v = pickVariant(pid);
    return v === 'iron' || !PICK_VARIANTS[v] ? ironEntry.key : `pickaxe:${v}`;
  }

  function resetGlint(e) {
    for (const m of e.glintMats) if (m.userData.baseEm) { m.emissive.copy(m.userData.baseEm); m.emissiveIntensity = m.userData.baseEI; }
  }

  function applyHeld(key) {
    let e;
    try { e = entryFor(key); } catch (err) { console.error('[pickaxe] could not build', key, err); e = ironEntry; }
    pendingKey = null;
    if (e === cur) return;
    resetGlint(cur);
    glint = 0;
    holder.remove(cur.group);
    holder.add(e.group);
    cur = e;
    holder.scale.setScalar(e.scale);
    holder.rotation.y = e.twist;
    inner.position.y = -e.grip * e.scale;
    fist.position.y = e.grip * e.scale;
    extras.visible = e.kind === 'pickaxe';
    trailColor.set(e.trail);
    for (const h of trailHist) h.life = 0;
    for (const m of e.glintMats) if (!m.userData.baseEm) { m.userData.baseEm = m.emissive.clone(); m.userData.baseEI = m.emissiveIntensity; }
  }

  /** Swap now when holstered (panel open, zone fade) or `instant`; otherwise holster → swap → draw. */
  function syncHeld(instant = false) {
    const k = desiredKey();
    if (k === cur.key) { pendingKey = null; return; }
    if (instant || !started || draw > 0.9) applyHeld(k);
    else pendingKey = k;
  }

  // ------------------------------------------------------------------ state
  let holding = false;
  let queued = false;
  let cooldown = 0;
  let swingIndex = 0;
  // current swing
  const sw = { active: false, t: 0, total: 0.5, impactT: 0.16, impactDone: false, hit: false, hitstop: 0, hsLeft: 0, power: 1, broke: false, style: 'pick', arena: false, sfx: false, alt: false, jit: new Float64Array(6) };
  let draw = 1; // 1 = holstered (below screen), 0 = ready
  let started = false;
  let time = 0;
  const swayYaw = { x: 0, v: 0 }, swayPitch = { x: 0, v: 0 };
  const recoil = { x: 0, v: 0 };
  let vibrate = 0;
  const pose = new Float64Array(6);
  // inspect + idle twirl layer
  const ins = { on: false, t: 0, w: { x: 0, v: 0 }, pose: new Float64Array(7) };
  const twirl = { x: 0, v: 0, target: 0 };
  let flourish = false;      // a freshly equipped pickaxe shows itself off once it is drawn
  let idleT = 0, nextFidget = 14;
  let echoFlash = 0;
  let heavyScale = 1;
  let glint = 0;
  let glintOn = false;
  const glintColor = new THREE.Color('#ff7a2a');

  events.on('game:start', () => { started = true; });
  let lastClose = -1e9;
  events.on('ui:panelClose', () => { lastClose = performance.now(); });
  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !ctx.ui.inputActive()) return;
    if (performance.now() - lastClose < 120) return; // the click that closed a panel isn't a swing
    holding = true;
    // click once by the rock → keep mining (see "click-once mining" below)
    if ((ctx.zones?.current ?? 'mine') === 'mine' && ctx.combat?.canDamage?.() && !clickAimsAtMachine()) {
      nearT = 0;
      if (clickAimsAtRock() || nearRock(1, PLAYER.reach + 0.4)) { setMining(true); nearT = 0; }
    }
    if (swing()) sw.auto = mining;
    else if (cooldown < 0.16) queued = true; // input buffer: a click just before ready still lands
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) holding = false; });
  window.addEventListener('blur', () => { holding = false; });

  // ---- auto-swing (setting, F toggles): keeps swinging while the crosshair is on damageable rock within reach —
  // hands-free mining, same cadence as holding the button; never swings at thin air while you walk around.
  const autoOn = () => !!state.settings?.autoSwing;
  function setAuto(on, { quiet = false } = {}) {
    state.settings.autoSwing = !!on;
    ctx.save?.save?.();
    events.emit('settings:changed', { autoSwing: !!on });
    if (!quiet) ctx.ui?.toast?.(on ? 'Auto-swing ON — just aim at the rock (F to turn off)' : 'Auto-swing off — click or hold to swing', 'info', 2200);
  }
  window.addEventListener('keydown', (e) => {
    if (e.repeat || !ctx.ui.inputActive()) return;
    if (e.code === 'KeyF') setAuto(!autoOn());
    else if (e.code === 'KeyV') { if (ins.on) stopInspect(); else inspect(); }
  });

  // ---- click-once mining: one click while you're next to the rock keeps the pickaxe going at the normal pace for as
  // long as you stay by it. Look around freely — a swing that isn't aimed at the rock lands on the nearest face.
  // Walking out of reach, the rock breaking, a zone change or the fishing rod coming out stops it.
  let mining = false;
  const AUTO_REACH = PLAYER.reach + 1;   // click-once mining keeps going (and its swings land) a step further out
  const nearEye = new THREE.Vector3();
  let nearT = 0, nearOk = false;
  /** Is the player standing next to the rock? (eye-height distance to its surface, toward the rock's axis) */
  function nearRock(dt = 1, range = AUTO_REACH) {
    nearT -= dt;
    if (nearT > 0) return nearOk;
    nearT = 0.12;
    nearOk = false;
    try {
      if ((ctx.zones?.current ?? 'mine') !== 'mine' || !ctx.combat?.canDamage?.() || ctx.fishing?.active?.() || ctx.player?.seated?.()) return false;
      ctx.player.getEyePosition(nearEye);
      const sp = ctx.rock?.surfacePointToward?.(nearEye);
      nearOk = !!sp && sp.point.distanceTo(nearEye) <= range;
    } catch { nearOk = false; }
    return nearOk;
  }
  /** Does the click aim straight at the rock (within normal reach)? */
  function clickAimsAtRock() {
    try {
      ctx.player.getEyePosition(eye);
      ctx.player.getLookDirection(dir);
      return !!ctx.rock?.raycast?.(eye, dir, PLAYER.reach);
    } catch { return false; }
  }
  /** Is the click aimed at a machine in front of the rock? (that's a whack to tune it, not "start mining") */
  function clickAimsAtMachine() {
    try {
      ctx.player.getEyePosition(eye);
      ctx.player.getLookDirection(dir);
      const mh = ctx.machines?.pick?.(eye, dir, PLAYER.reach);
      if (!mh) return false;
      const rh = ctx.rock?.raycast?.(eye, dir, PLAYER.reach);
      return !rh || rh.distance > mh.distance;
    } catch { return false; }
  }
  injectStyle('bv-automine', `
#bv-mining { display: none; align-items: center; gap: 8px; padding: 5px 12px 5px 8px; font-size: 13px; pointer-events: none;
  font-family: var(--bv-font, system-ui, sans-serif); background: rgba(12,10,9,0.72); border-left: 2px solid #ffb44a; text-shadow: 0 1px 3px #000;
  color: var(--bv-text, #eee); }
#bv-mining.on { display: flex; } #bv-mining .m { color: #c9b9a4; }`);
  const miningChip = el('div', { id: 'bv-mining' }, el('span', '⛏'), el('span', 'Mining'), el('span.m', 'walk away to stop'));
  const attachChip = () => { const hud = document.getElementById('bv-status') || document.getElementById('bv-hud'); if (hud && miningChip.parentNode !== hud) hud.appendChild(miningChip); };
  events.on('game:start', attachChip);
  setTimeout(attachChip, 0);
  function setMining(on) {
    if (mining === !!on) return;
    mining = !!on;
    miningChip.classList.toggle('on', mining);
    events.emit('player:autoMine', { on: mining });
  }
  events.on('zone:enter', () => setMining(false));
  events.on('rock:break', () => setMining(false));

  /** Bring the tool up to the face, turn it over, flip it in the hand and put it back. Cancelled by a swing. */
  function inspect() {
    if (sw.active || draw > 0.5 || !started) return false;
    ins.on = true; ins.t = 0; idleT = 0;
    twirl.target = Math.round(twirl.target / (Math.PI * 2)) * Math.PI * 2;
    events.emit('player:inspect', { id: cur.id });
    return true;
  }
  function stopInspect() {
    if (!ins.on) return;
    ins.on = false;
    // finish the flip the short way round so the head ends up where it started
    twirl.target = Math.round(twirl.x / (Math.PI * 2)) * Math.PI * 2;
  }
  function inspectPose(t) {
    let i = 1;
    while (i < INSPECT.length - 1 && t > INSPECT[i][0]) i++;
    const a = INSPECT[i - 1], b = INSPECT[i];
    const k = easeInOutSine(clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
    for (let j = 0; j < 7; j++) ins.pose[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * k;
  }
  let aimCheckT = 0, aimOnRock = false;
  function aimingAtRock(dt) {
    aimCheckT -= dt;
    if (aimCheckT > 0) return aimOnRock;
    aimCheckT = 0.1;                       // ~10 rock raycasts a second at most
    try {
      if (!ctx.combat?.canDamage?.()) { aimOnRock = false; return false; }
      ctx.player.getEyePosition(eye);
      ctx.player.getLookDirection(dir);
      aimOnRock = !!ctx.rock?.raycast?.(eye, dir, PLAYER.reach);
    } catch { aimOnRock = false; }
    return aimOnRock;
  }

  const mods = () => ctx.cards?.getModifiers?.() || { swingSpeed: 1 };
  function weaponDef() { try { return ctx.actions.equippedWeapon?.() || UNARMED; } catch { return UNARMED; } }
  const inArena = () => (ctx.zones?.current ?? 'mine') === 'arena';
  function interval() {
    if (inArena()) return Math.max(0.15, weaponDef().cooldown || UNARMED.cooldown);
    return PLAYER.swingInterval / Math.max(0.1, (mods().swingSpeed || 1) * (ctx.decor?.restMult?.() ?? 1));   // + Well Rested
  }

  function swing() {
    const zz = ctx.zones?.current ?? 'mine';
    if (zz !== 'mine' && zz !== 'arena') return false; // no swinging in the factory / market
    if (ctx.fishing?.active?.()) return false;          // the rod is out at Glimmer Pond
    if (cooldown > 0) return false;
    stopInspect();
    idleT = 0;
    const total = interval();
    cooldown = total;
    queued = false;
    sw.active = true;
    sw.t = 0;
    sw.total = total;
    sw.style = cur.style;
    sw.impactT = sw.style === 'smash' ? clamp(total * 0.36, 0.2, 0.36)
      : sw.style === 'slash' ? clamp(total * 0.32, 0.14, 0.28)
        : Math.min(PLAYER.impactDelay, total * 0.45);
    sw.impactDone = false;
    sw.auto = false;   // set by the caller when click-once mining started this swing
    sw.hit = false;
    sw.hitstop = 0;
    sw.hsLeft = 0;
    sw.broke = false;
    sw.arena = inArena();
    sw.sfx = false;
    sw.alt = swingIndex % 2 === 1;
    for (let i = 0; i < 6; i++) sw.jit[i] = (Math.random() - 0.5) * (i < 3 ? 0.03 : 0.08);
    trailEmit = 0;
    if (sw.arena) events.emit('player:attack', { swingIndex: swingIndex++, weapon: weaponDef()?.id ?? null });
    else events.emit('player:swing', { swingIndex: swingIndex++ });
    return true;
  }

  const eye = new THREE.Vector3(), dir = new THREE.Vector3();
  function impact() {
    sw.impactDone = true;
    const p = ctx.player;
    p.getEyePosition(eye);
    p.getLookDirection(dir);
    let r;
    const zone = ctx.zones?.current ?? 'mine';
    // percussive maintenance: a machine between you and the rock takes the blow instead
    if (zone === 'mine') {
      let mh = null;
      try { mh = ctx.machines?.pick?.(eye, dir, PLAYER.reach); } catch { mh = null; }
      if (mh) {
        let rh = null;
        try { rh = ctx.rock?.raycast?.(eye, dir, PLAYER.reach); } catch { rh = null; }
        if (!rh || rh.distance > mh.distance) { machineFeel(ctx.machines.whack(mh.uid, mh.point, dir), p); return; }
      }
      // click-once mining: a swing that isn't aimed at the rock still lands on its nearest face
      if (sw.auto) {
        let rh = null;
        try { rh = ctx.rock?.raycast?.(eye, dir, AUTO_REACH); } catch { rh = null; }
        if (!rh) {
          let sp = null;
          try { sp = ctx.rock?.surfacePointToward?.(eye); } catch { sp = null; }
          if (sp) dir.copy(sp.point).sub(eye).normalize();
        }
      }
    }
    try {
      if (zone === 'arena') r = ctx.arena?.playerAttack?.(eye, dir) || { hit: false };
      else r = ctx.combat.swingImpact(eye, dir, sw.auto ? { reach: AUTO_REACH } : undefined) || { hit: false };
    } catch (err) { console.error('[pickaxe] impact threw', err); r = { hit: false }; }
    sw.hit = !!r.hit;
    if (!r.hit) {
      p.kick?.(-0.012, 0.006, 0.01);
      return;
    }
    if (zone === 'arena') { arenaFeel(r, p); return; }
    // ---- how heavy did that feel?
    const rock = state.rock;
    const broke = rock.phase !== 'intact';
    const close = broke ? 1 : clamp(1 - rock.hp / Math.max(1, rock.maxHp), 0, 1);
    const dmgF = 1 + 0.22 * Math.log2(Math.max(1, (r.damage || PLAYER.baseDamage) / PLAYER.baseDamage));
    const typeF = (r.veinShatter ? 1.9 : r.weak ? 1.4 : 1) * (r.crit ? 1.35 : 1) * (r.echo ? 1.08 : 1);
    const closeF = 1 + 0.85 * Math.pow(close, 1.5);
    const power = dmgF * typeF * closeF * (broke ? 1.4 : 1);
    sw.power = power;
    sw.broke = broke;
    sw.hitstop = clamp(0.036 + 0.012 * power, 0.04, 0.075);
    sw.hitstop = Math.min(sw.hitstop, (sw.total - sw.impactT) * 0.4);
    sw.hsLeft = sw.hitstop;
    vibrate = 1;
    p.shake?.(clamp(0.016 * power, 0.012, 0.11), 0.12 + 0.05 * Math.min(power, 3));
    if (broke) p.shake?.(0.09, 0.5);
    if (r.crit || r.veinShatter || broke) p.punchFov?.(r.veinShatter || broke ? -2.6 : -1.6);
    glint = r.veinShatter ? 1 : r.crit ? 0.85 : r.weak ? 0.6 : 0;
    glintColor.set(r.veinShatter ? '#ffe680' : r.crit ? '#ff7a2a' : '#ffc040');
    const kp = clamp(0.016 * power, 0.01, 0.07);
    p.kick?.(-kp, (Math.random() - 0.5) * kp * 0.6, (Math.random() < 0.5 ? -1 : 1) * kp * 0.35);
    recoil.v += 5 + 3 * Math.min(power, 3);
  }

  /** Clanging a machine: a solid metal hit (short hit-stop, bright glint when it tunes up, a duller knock if not). */
  function machineFeel(res, p) {
    const tuned = res === 'tuned';
    sw.hit = true; sw.power = tuned ? 1.3 : 0.8; sw.broke = false;
    sw.hitstop = Math.min(tuned ? 0.06 : 0.04, (sw.total - sw.impactT) * 0.4);
    sw.hsLeft = sw.hitstop;
    vibrate = tuned ? 1 : 0.5;
    p.shake?.(tuned ? 0.03 : 0.015, 0.14);
    glint = tuned ? 0.8 : 0.25; glintColor.set('#ffc86a');
    p.kick?.(-0.014, (Math.random() - 0.5) * 0.008, 0.006);
    recoil.v += tuned ? 7 : 4;
  }

  /** Hit feel in The Deep: only the playerAttack result { hit, kills, damage, crit } — never the mine rock's state.
   *  Light shake on a hit; crit (set on kills) gets the heavier hit-stop + FOV punch; the hammer lands a bit heavier. */
  function arenaFeel(r, p) {
    const heavy = sw.style === 'smash' || HEAVY_WEAPONS.has(cur.id);
    const crit = !!r.crit;
    const power = (crit ? 1.6 : 1) * (heavy ? 1.3 : 1);
    sw.power = power;
    sw.broke = false;
    sw.hitstop = crit ? (heavy ? 0.085 : 0.072) : (heavy ? 0.05 : 0.04);
    sw.hitstop = Math.min(sw.hitstop, (sw.total - sw.impactT) * 0.4);
    sw.hsLeft = sw.hitstop;
    vibrate = crit ? 1 : 0.6;
    p.shake?.((crit ? 0.026 : 0.012) * (heavy ? 1.35 : 1), crit ? 0.2 : 0.12);
    if (crit) p.punchFov?.(heavy ? -1.8 : -1.3);
    glint = crit ? 0.95 : 0.5;
    glintColor.set(crit ? '#ff7a2a' : cur.trail);
    const kp = (crit ? 0.022 : 0.012) * (heavy ? 1.25 : 1);
    p.kick?.(-kp, (Math.random() - 0.5) * kp * 0.6, (Math.random() < 0.5 ? -1 : 1) * kp * 0.35);
    recoil.v += crit ? 7 : 4;
  }

  // ------------------------------------------------------------------ cards → looks
  function applyCards() {
    const eq = ctx.cards?.equippedCards?.() || [];
    const lv = {};
    for (const c of eq) if (c) lv[c.id] = Math.max(lv[c.id] || 0, c.level);
    heavyScale = lv.heavy_head ? 1 + 0.09 * lv.heavy_head : 1;
    const lens = lv.fault_finder || lv.heart_of_vault;
    lenses.forEach((g) => { g.visible = !!lens; });
    lensMat.emissive.set(lv.heart_of_vault && !lv.fault_finder ? '#ff8cf2' : '#ffc85a');
    echoRing.visible = !!lv.echo_strike;
    M.wrap.color.set(lv.quick_grip ? '#d9d2c2' : '#3d2416');
    M.brass.color.set(lv.lucky_strike ? '#ffd35a' : '#c99a45');
    M.brass.emissive.set(lv.lucky_strike ? '#5a3a00' : '#000000');
    M.steel.color.set(lv.heavy_head ? '#c9ced8' : '#ffffff');
  }
  events.on('cards:changed', applyCards);
  events.on('save:loaded', () => { applyCards(); syncHeld(true); });
  events.on('gear:changed', (e) => {
    const before = cur.key;
    syncHeld(false);
    if (started && e?.kind === 'pickaxe' && e.equipped !== undefined && (pendingKey || cur.key) !== before) flourish = true;
  });
  events.on('zone:enter', () => syncHeld(true));
  events.on('rock:hit', (e) => { if (e.source === 'echo') { echoFlash = 1; ctx.player?.kick?.(-0.01, 0, 0.012); ctx.player?.shake?.(0.02, 0.12); } });

  // ------------------------------------------------------------------ animation
  function setPose(a, b, k) { for (let i = 0; i < 6; i++) pose[i] = a[i] + (b[i] - a[i]) * k; }

  function swingPose(dt) {
    const S = STYLES[sw.active ? sw.style : cur.style] || STYLES.pick;
    if (!sw.active) { setPose(S.rest, S.rest, 0); return; }
    // hit-stop: the pose freezes (time doesn't advance for the animation) while the cooldown keeps ticking
    if (sw.hsLeft > 0) {
      sw.hsLeft -= dt;
      setPose(S.impact, S.impact, 0);
      return;
    }
    sw.t += dt;
    const t = sw.t, I = sw.impactT, D = sw.total;
    const W = I * S.windK;
    if (sw.arena && !sw.sfx && t >= W * 0.85) {
      // The Deep: the weapon's slash sound as the strike starts (instead of the pickaxe whoosh)
      sw.sfx = true;
      const wid = weaponDef()?.id ?? null;
      try { ctx.audio?.play?.('slash', { heavy: HEAVY_WEAPONS.has(wid) }); } catch { /* audio is optional */ }
    }
    // this swing's wind-up: alternate pick swings use the B pose; every swing gets a small organic jitter
    let wind = S.wind;
    if (sw.style === 'pick') {
      const src = sw.alt ? P_WIND_B : P_WIND;
      for (let i = 0; i < 6; i++) windB[i] = src[i] + sw.jit[i];
      wind = windB;
    }
    if (t < W) {
      setPose(S.rest, wind, easeOutCubic(t / W));
    } else if (t < I) {
      setPose(wind, S.impact, easeInCubic((t - W) / (I - W)));
    } else {
      if (!sw.impactDone) { impact(); if (sw.hsLeft > 0) { setPose(S.impact, S.impact, 0); return; } }
      const rest = Math.max(0.05, D - I - sw.hitstop);
      const k = clamp((t - I) / rest, 0, 1);
      if (sw.hit && sw.style === 'pick') {
        setPose(S.impact, S.rest, easeOutCubic(k));
        const b = Math.sin(Math.min(1, k / 0.55) * Math.PI) * clamp(0.55 + 0.25 * sw.power, 0.6, 1.4);
        for (let i = 0; i < 6; i++) pose[i] += S.bounce[i] * b;
      } else {
        // weapons carry through the target even on a hit (a slash cuts through; the hammer follows into the ground)
        const F = sw.style === 'pick' ? 0.38 : sw.hit ? 0.3 : 0.42;
        if (k < F) setPose(S.impact, S.follow, easeOutCubic(k / F));
        else setPose(S.follow, S.rest, easeInOutSine((k - F) / (1 - F)));
        if (sw.hit) { const b = Math.sin(Math.min(1, k / 0.4) * Math.PI) * 0.6; for (let i = 0; i < 6; i++) pose[i] += S.bounce[i] * b; }
      }
      if (k >= 1) sw.active = false;
    }
  }

  function updateInspect(dt) {
    const m = ctx.player?.motion;
    if (ins.on) {
      ins.t += dt;
      if (ins.t >= INSPECT_LEN || draw > 0.5 || (m && m.sprint01 > 0.5)) stopInspect();
      else {
        inspectPose(ins.t);
        twirl.target = ins.pose[6] + Math.round((twirl.target - ins.pose[6]) / (Math.PI * 2)) * Math.PI * 2;
      }
    }
    smoothDamp(ins.w, ins.on ? 1 : 0, ins.on ? 0.06 : 0.12, dt);
    if (ins.w.x < 0.001 && !ins.on) ins.w.x = 0;
    // a freshly equipped pickaxe: once it's drawn, show it off
    if (flourish && !pendingKey && draw < 0.06 && !sw.active) { flourish = false; inspect(); }
    // idle fidget: standing about with nothing to do → twirl the tool once in the hand
    const still = !sw.active && !ins.on && draw < 0.1 && (!m || (m.bobAmount < 0.05 && m.sprint01 < 0.05));
    idleT = still ? idleT + dt : 0;
    if (idleT > nextFidget && !state.settings?.reduceMotion) {
      idleT = 0; nextFidget = 11 + Math.random() * 9;
      twirl.target += Math.PI * 2;
      flick.v += 2.2;
      events.emit('player:fidget', {});
    }
    springStep(twirl, twirl.target, 140, 15, dt);
    springStep(flick, 0, 120, 11, dt);
    // keep the angle small forever (whole turns look identical)
    if (!ins.on && Math.abs(twirl.x - twirl.target) < 0.002 && Math.abs(twirl.v) < 0.01 && Math.abs(twirl.target) > 6) {
      const wrap = Math.round(twirl.target / (Math.PI * 2)) * Math.PI * 2;
      twirl.x -= wrap; twirl.target -= wrap;
    }
  }
  const flick = { x: 0, v: 0 }; // a wrist flick that kicks off the idle twirl

  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function updateTrail(dt) {
    const S = STYLES[sw.style] || STYLES.pick;
    const weapon = sw.style !== 'pick';
    const from = sw.impactT * (weapon ? 0.68 : 0.72);
    const until = sw.impactT + (weapon ? (sw.hit ? 0.07 : 0.12) : (sw.hit ? 0.02 : 0.12));
    const emitting = sw.active && sw.t > from && sw.t < until && sw.hsLeft <= 0;
    for (const h of trailHist) h.life = Math.max(0, h.life - dt * S.trailDecay);
    if (emitting) {
      root.updateMatrixWorld(true);
      tmpA.copy(cur.tip); cur.group.localToWorld(tmpA); root.worldToLocal(tmpA);
      tmpB.copy(cur.mid); cur.group.localToWorld(tmpB); root.worldToLocal(tmpB);
      if (trailEmit === 0) for (const e of trailHist) { e.a.copy(tmpA); e.b.copy(tmpB); e.life = 0; }
      const h = trailHist[trailHead];
      h.a.copy(tmpA); h.b.copy(tmpB); h.life = 1;
      trailHead = (trailHead + 1) % TRAIL_N;
      trailEmit++;
    }
    let any = false;
    for (let i = 0; i < TRAIL_N; i++) {
      const h = trailHist[(trailHead + i) % TRAIL_N]; // oldest → newest
      const o = i * 6;
      trailPos[o] = h.a.x; trailPos[o + 1] = h.a.y; trailPos[o + 2] = h.a.z;
      trailPos[o + 3] = h.b.x; trailPos[o + 4] = h.b.y; trailPos[o + 5] = h.b.z;
      const l = h.life * h.life * h.life * S.trail;
      if (l > 0.001) any = true;
      trailCol[o] = trailColor.r * l; trailCol[o + 1] = trailColor.g * l; trailCol[o + 2] = trailColor.b * l;
      trailCol[o + 3] = 0; trailCol[o + 4] = 0; trailCol[o + 5] = 0;
    }
    trail.visible = any;
    if (any) { trailGeo.attributes.position.needsUpdate = true; trailGeo.attributes.color.needsUpdate = true; }
  }

  function update(dt) {
    time += dt;
    cooldown -= dt;
    const active = ctx.ui.inputActive();
    if (!active && !ctx.ui.debug?.forceInput) holding = false;
    if (mining && !nearRock(dt)) setMining(false);   // walked away (or the rock broke / rod out): stop
    if (active && (holding || queued) && cooldown <= 0) { if (swing()) sw.auto = mining; }
    else if (!active) queued = false;
    else if (active && mining && cooldown <= 0) { if (swing()) sw.auto = true; }   // click-once mining
    else if (active && autoOn() && cooldown <= 0 && (ctx.zones?.current ?? 'mine') === 'mine' && aimingAtRock(dt)) swing();

    swingPose(dt);
    updateInspect(dt);

    // ---- holster while a panel/overlay is up (or while swapping what's in the hand), draw on start
    // holstered while a panel is up, while swapping, while sitting on a bench, and in photo mode
    const wantDraw = started && !ctx.ui.isPanelOpen?.() && !pendingKey && !ctx.player?.seated?.() && !ctx.photo?.active?.() && !ctx.fishing?.active?.() ? 0 : 1;
    draw += (wantDraw - draw) * damp(wantDraw ? (pendingKey ? 14 : 9) : 7, dt);
    if (pendingKey && draw > 0.9) applyHeld(pendingKey);

    // ---- feel layers on the rig
    const m = ctx.player?.motion;
    const bob = m ? m.bobAmount : 0, ph = m ? m.bobPhase : 0, spr = m ? m.sprint01 : 0;
    const swingK = sw.active ? 1 : 0;
    springStep(swayYaw, clamp((m?.yawVel || 0) * 0.018, -0.14, 0.14), 90, 13, dt);
    springStep(swayPitch, clamp((m?.pitchVel || 0) * 0.014, -0.1, 0.1), 90, 13, dt);
    springStep(recoil, 0, 260, 18, dt);
    vibrate = Math.max(0, vibrate - dt * 9);
    echoFlash = Math.max(0, echoFlash - dt * 3);
    if (glint > 0 || glintOn) {
      glint = Math.max(0, glint - dt * 3.2);
      const g2 = glint * glint;
      for (const m of cur.glintMats) {
        if (!m.userData.baseEm) { m.userData.baseEm = m.emissive.clone(); m.userData.baseEI = m.emissiveIntensity; }
        const base = m.userData.baseEm;
        const dark = base.r + base.g + base.b < 0.01;
        m.emissive.copy(base).lerp(glintColor, dark ? 1 : Math.min(1, g2 * 1.5));
        m.emissiveIntensity = dark ? g2 * 1.4 : m.userData.baseEI + g2 * 1.4;
      }
      glintOn = glint > 0;
    }

    const breathe = Math.sin(time * 1.7);
    const sprintPose = spr * (1 - swingK * 0.8);
    const vib = vibrate * vibrate * 0.012;
    const hs = (sw.hsLeft > 0 ? 1 : 0) * vib;

    rig.position.set(
      TUNE.hand[0] + Math.sin(ph) * 0.02 * bob + swayYaw.x * 0.22 + noise1(time * 60, 11) * hs + sprintPose * 0.03,
      TUNE.hand[1] + breathe * 0.005 - Math.abs(Math.cos(ph)) * 0.024 * bob - swayPitch.x * 0.18 + (m?.land || 0) * 0.16 - sprintPose * 0.035 + noise1(time * 60, 12) * hs,
      TUNE.hand[2] + sprintPose * 0.03,
    );
    rig.rotation.set(
      -swayPitch.x * 0.9 + breathe * 0.008 + sprintPose * 0.16 + recoil.x * 0.012,   // lag: look up → tool dips
      -swayYaw.x + Math.sin(ph) * 0.02 * bob,                                         // lag: turn right → tool trails left
      swayYaw.x * 0.5 + Math.sin(ph) * 0.03 * bob - sprintPose * 0.12,
    );

    // swing + holster offsets on the pivot
    const dk = easeInOutSine(clamp(draw, 0, 1));
    const iw = ins.w.x, ip = ins.pose;
    pivot.position.set(
      pose[0] + P_HOLSTER[0] * dk + ip[0] * iw,
      pose[1] + P_HOLSTER[1] * dk + ip[1] * iw + flick.x * 0.02,
      pose[2] + P_HOLSTER[2] * dk + ip[2] * iw,
    );
    pivot.rotation.set(P_HOLSTER[3] * dk, P_HOLSTER[4] * dk, P_HOLSTER[5] * dk);
    const S = STYLES[sw.active ? sw.style : cur.style] || STYLES.pick;
    if (S.rot === 'swing') {
      handRot.rotation.set(ip[3] * iw, ip[4] * iw, ip[5] * iw + flick.x * 0.05);
      swingRot.rotation.set(pose[3] + recoil.x * 0.03, pose[4], pose[5]);
    } else {
      handRot.rotation.set(pose[3] + recoil.x * 0.02 + ip[3] * iw, pose[4] + ip[4] * iw, pose[5] + ip[5] * iw + flick.x * 0.05);
      swingRot.rotation.set(0, 0, 0);
    }
    twirlG.rotation.y = twirl.x;
    pickRoot.rotation.set(-TUNE.tilt, TUNE.yaw, TUNE.roll, 'YZX');
    root.visible = draw < 0.98;

    // ---- card looks that animate
    if (cur.head && !cur.swapped) cur.head.scale.setScalar(lerp(cur.head.scale.x, heavyScale, damp(10, dt)));
    if (lenses[0].visible) lensMat.emissiveIntensity = 1.6 + 0.9 * Math.sin(time * 4.2);
    if (echoRing.visible) {
      const every = mods().echoEvery || 0;
      const charge = every ? ((ctx.combat?.swingCounter || 0) % every) / Math.max(1, every - 1) : 0;
      echoMat.emissiveIntensity = 0.3 + 1.6 * charge + 4 * echoFlash;
    }

    updateTrail(dt);
    updateCharm(dt);
  }

  syncHeld(true);
  syncCharm();

  return {
    swing, update,
    object3D: root,
    model,
    held: () => ({ key: cur.key, kind: cur.kind, id: cur.id, group: cur.group, style: cur.style, swapped: cur.swapped }),
    setHeld: (key) => applyHeld(key), // debug: force an item into the hand ('pickaxe:cobalt', 'weapon:void_hammer')
    isHolding: () => holding,
    /** auto-swing setting (F): swings by itself while aiming at the rock */
    get autoSwing() { return autoOn(); },
    /** click-once mining is running (one click by the rock; walk away to stop) */
    get mining() { return mining; },
    stopMining() { setMining(false); },
    setAutoSwing: (on) => setAuto(on, { quiet: true }),
    isSwinging: () => sw.active,
    /** V: show the tool off (raise, turn, flip in the hand, put back). Returns false if busy. */
    inspect,
    isInspecting: () => ins.on,
    /** debug: freeze the inspect at time t (seconds) for screenshots */
    inspectAt(t) { ins.on = true; ins.t = t; ins.w.x = 1; ins.w.v = 0; inspectPose(t); twirl.x = twirl.target = ins.pose[6]; twirl.v = 0; },
    inspectKeys: INSPECT,
    tune: TUNE,
    poses: POSES,
    rebuildArm() {
      pivot.remove(forearm);
      armDir.set(...TUNE.arm).normalize();
      forearm = buildForearm(THREE, M, armDir);
      prepare(forearm);
      pivot.add(forearm);
    },
  };
}
