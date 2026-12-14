// BEDROCK VAULT — pickaxe viewmodel + swing. OWNER: agent 1 (first-person gameplay).
//
//   ctx.pickaxe.swing()      start a swing if ready (click / hold calls this). Returns true if a swing started.
//   ctx.pickaxe.object3D     the viewmodel root (child of the camera)
//   ctx.pickaxe.isHolding()  mouse button held (auto-repeat)
//   ctx.pickaxe.model        the docs/MODELS.md 'pickaxe' group (ctx.assets.swapIn('pickaxe', …) target)
// Cadence = PLAYER.swingInterval / modifiers.swingSpeed. Anticipation → strike → impact at PLAYER.impactDelay
// (ctx.combat.swingImpact(eye, lookDir), exactly once per swing) → hit: hit-stop + recoil + camera kick scaled by
// damage, weak/crit/vein and how close the rock is to breaking; miss: whiff follow-through. Emits player:swing.
//
// Rendering: the viewmodel is drawn at 0.4 scale around the camera AND its depth is squeezed into the front 4% of
// the depth buffer (vertex shader), so it never clips into the rock or a station, while still self-occluding.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PLAYER } from '../core/data.js';
import { buildPickaxe, buildFist, buildForearm, makeMaterials } from './pickaxeModel.js';
import { noise1, damp, springStep, clamp, lerp, easeOutCubic, easeInCubic, easeInOutSine } from './noise.js';

const VM_SCALE = 0.4;
const GRIP_Y = 0.15; // where the hand holds the handle (spec space, meters from the butt)

// Poses: [px, py, pz, sx, sy, sz]: hand offset (camera space, natural meters) + swing rotation in the pick's own
// frame (sx = about the cheek axis: negative drives the head toward the pick point; sy twists; sz rolls the handle).
const P_REST = [0, 0, 0, 0, 0, 0];
const P_WIND = [-0.199, 0.226, 0.268, 0.488, 0.242, -0.349];
const P_IMPACT = [-0.236, 0.153, 0.144, -0.713, -0.866, -0.509];
const P_FOLLOW = [-0.15, -0.034, -0.074, -0.94, -0.367, -0.421];
const P_HOLSTER = [0.12, -0.5, 0.12, 0.5, 0, -0.3];
const P_BOUNCE = [0.02, 0.05, 0.06, 0.34, 0.06, 0.08]; // recoil kick-back after a solid hit (scaled by power)
const POSES = { P_REST, P_WIND, P_IMPACT, P_FOLLOW, P_HOLSTER, P_BOUNCE };

/** Rest placement of the hand + how the pickaxe sits in it (tunable at runtime through ctx.pickaxe.tune). */
const TUNE = {
  hand: [0.694, -0.638, -0.851], // grip position in camera space (natural meters, before VM_SCALE)
  tilt: 0.245,                     // handle leans forward (rad)
  roll: 0.235,                     // handle leans toward screen center
  yaw: 1.553,                      // pick tip turned toward screen center (π/2 = pointing straight left)
  arm: [0.55, -0.55, 0.62],      // forearm direction (camera space)
};

// Squeeze clip-space depth into the front of the range so the viewmodel draws over the world.
function depthHack(material) {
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
  // camera → root (scale) → rig (rest + sway/bob) → pivot (swing) → pickRoot (rest orientation)
  //   → inner (Ry π, grip offset) → [model (swap target), extras, fist]
  const root = new THREE.Group();
  root.name = 'viewmodel';
  root.scale.setScalar(VM_SCALE);
  camera.add(root);
  const rig = new THREE.Group();
  const pivot = new THREE.Group();
  const pickRoot = new THREE.Group();
  const swingRot = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = Math.PI;
  inner.position.y = -GRIP_Y;
  root.add(rig); rig.add(pivot); pivot.add(pickRoot); pickRoot.add(swingRot); swingRot.add(inner);

  const built = buildPickaxe(THREE, M);
  const model = built.group;
  inner.add(model);
  const fist = buildFist(THREE, M);
  fist.position.y = GRIP_Y;
  inner.add(fist);
  const armDir = new THREE.Vector3(...TUNE.arm).normalize();
  let forearm = buildForearm(THREE, M, armDir);
  pivot.add(forearm);

  // card adornments (outside the swap group so a GLB pickaxe keeps them)
  const extras = new THREE.Group();
  inner.add(extras);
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
  const trailColor = new THREE.Color('#ffd9a0');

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

  // optional Blender GLB (docs/MODELS.md 'pickaxe')
  let swapped = false;
  ctx.assets?.swapIn?.('pickaxe', model).then((ok) => {
    if (!ok) return;
    swapped = true;
    prepare(model);
    applyCards();
  }).catch(() => {});

  // ------------------------------------------------------------------ state
  let holding = false;
  let queued = false;
  let cooldown = 0;
  let swingIndex = 0;
  // current swing
  const sw = { active: false, t: 0, total: 0.5, impactT: 0.16, impactDone: false, hit: false, hitstop: 0, hsLeft: 0, power: 1, broke: false };
  let draw = 1; // 1 = holstered (below screen), 0 = ready
  let started = false;
  let time = 0;
  const swayYaw = { x: 0, v: 0 }, swayPitch = { x: 0, v: 0 };
  const recoil = { x: 0, v: 0 };
  let vibrate = 0;
  const pose = new Float64Array(6);
  let echoFlash = 0;
  let heavyScale = 1;
  let glint = 0;
  const glintColor = new THREE.Color('#ff7a2a');

  events.on('game:start', () => { started = true; });
  let lastClose = -1e9;
  events.on('ui:panelClose', () => { lastClose = performance.now(); });
  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !ctx.ui.inputActive()) return;
    if (performance.now() - lastClose < 120) return; // the click that closed a panel isn't a swing
    holding = true;
    if (!swing() && cooldown < 0.16) queued = true; // input buffer: a click just before ready still lands
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) holding = false; });
  window.addEventListener('blur', () => { holding = false; });

  const mods = () => ctx.cards?.getModifiers?.() || { swingSpeed: 1 };
  function interval() { return PLAYER.swingInterval / Math.max(0.1, mods().swingSpeed || 1); }

  function swing() {
    const zz = ctx.zones?.current ?? 'mine';
    if (zz !== 'mine' && zz !== 'arena') return false; // no swinging in the factory / market
    if (cooldown > 0) return false;
    const total = interval();
    cooldown = total;
    queued = false;
    sw.active = true;
    sw.t = 0;
    sw.total = total;
    sw.impactT = Math.min(PLAYER.impactDelay, total * 0.45);
    sw.impactDone = false;
    sw.hit = false;
    sw.hitstop = 0;
    sw.hsLeft = 0;
    sw.broke = false;
    trailEmit = 0;
    events.emit('player:swing', { swingIndex: swingIndex++ });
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
    try {
      if (zone === 'arena') r = ctx.arena?.playerAttack?.(eye, dir) || { hit: false };
      else r = ctx.combat.swingImpact(eye, dir) || { hit: false };
    } catch (err) { console.error('[pickaxe] impact threw', err); r = { hit: false }; }
    sw.hit = !!r.hit;
    if (!r.hit) {
      p.kick?.(-0.012, 0.006, 0.01);
      return;
    }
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
  events.on('save:loaded', applyCards);
  events.on('rock:hit', (e) => { if (e.source === 'echo') { echoFlash = 1; ctx.player?.kick?.(-0.01, 0, 0.012); ctx.player?.shake?.(0.02, 0.12); } });

  // ------------------------------------------------------------------ animation
  function setPose(a, b, k) { for (let i = 0; i < 6; i++) pose[i] = a[i] + (b[i] - a[i]) * k; }

  function swingPose(dt) {
    if (!sw.active) { setPose(P_REST, P_REST, 0); return; }
    // hit-stop: the pose freezes (time doesn't advance for the animation) while the cooldown keeps ticking
    if (sw.hsLeft > 0) {
      sw.hsLeft -= dt;
      setPose(P_IMPACT, P_IMPACT, 0);
      return;
    }
    sw.t += dt;
    const t = sw.t, I = sw.impactT, D = sw.total;
    const W = I * 0.56;
    if (t < W) {
      setPose(P_REST, P_WIND, easeOutCubic(t / W));
    } else if (t < I) {
      setPose(P_WIND, P_IMPACT, easeInCubic((t - W) / (I - W)));
    } else {
      if (!sw.impactDone) { impact(); if (sw.hsLeft > 0) { setPose(P_IMPACT, P_IMPACT, 0); return; } }
      const rest = Math.max(0.05, D - I - sw.hitstop);
      const k = clamp((t - I) / rest, 0, 1);
      if (sw.hit) {
        setPose(P_IMPACT, P_REST, easeOutCubic(k));
        const b = Math.sin(Math.min(1, k / 0.55) * Math.PI) * clamp(0.55 + 0.25 * sw.power, 0.6, 1.4);
        for (let i = 0; i < 6; i++) pose[i] += P_BOUNCE[i] * b;
      } else {
        const F = 0.38;
        if (k < F) setPose(P_IMPACT, P_FOLLOW, easeOutCubic(k / F));
        else setPose(P_FOLLOW, P_REST, easeInOutSine((k - F) / (1 - F)));
      }
      if (k >= 1) sw.active = false;
    }
  }

  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function updateTrail(dt) {
    const emitting = sw.active && sw.t > sw.impactT * 0.72 && sw.t < sw.impactT + (sw.hit ? 0.02 : 0.12) && sw.hsLeft <= 0;
    for (const h of trailHist) h.life = Math.max(0, h.life - dt * 9);
    if (emitting) {
      root.updateMatrixWorld(true);
      tmpA.copy(tipLocal); model.localToWorld(tmpA); root.worldToLocal(tmpA);
      tmpB.copy(midLocal); model.localToWorld(tmpB); root.worldToLocal(tmpB);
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
      const l = h.life * h.life * h.life * 0.42;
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
    if (active && (holding || queued) && cooldown <= 0) swing();
    else if (!active) queued = false;

    swingPose(dt);

    // ---- holster while a panel/overlay is up, draw on start
    const wantDraw = started && !ctx.ui.isPanelOpen?.() ? 0 : 1;
    draw += (wantDraw - draw) * damp(wantDraw ? 9 : 7, dt);

    // ---- feel layers on the rig
    const m = ctx.player?.motion;
    const bob = m ? m.bobAmount : 0, ph = m ? m.bobPhase : 0, spr = m ? m.sprint01 : 0;
    const swingK = sw.active ? 1 : 0;
    springStep(swayYaw, clamp((m?.yawVel || 0) * 0.018, -0.14, 0.14), 90, 13, dt);
    springStep(swayPitch, clamp((m?.pitchVel || 0) * 0.014, -0.1, 0.1), 90, 13, dt);
    springStep(recoil, 0, 260, 18, dt);
    vibrate = Math.max(0, vibrate - dt * 9);
    echoFlash = Math.max(0, echoFlash - dt * 3);
    if (glint > 0 || M.steel.emissiveIntensity > 0) {
      glint = Math.max(0, glint - dt * 3.2);
      M.steel.emissive.copy(glintColor);
      M.steel.emissiveIntensity = glint * glint * 1.4;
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
    pivot.position.set(
      pose[0] + P_HOLSTER[0] * dk,
      pose[1] + P_HOLSTER[1] * dk,
      pose[2] + P_HOLSTER[2] * dk,
    );
    pivot.rotation.set(P_HOLSTER[3] * dk, P_HOLSTER[4] * dk, P_HOLSTER[5] * dk);
    swingRot.rotation.set(pose[3] + recoil.x * 0.03, pose[4], pose[5]);
    pickRoot.rotation.set(-TUNE.tilt, TUNE.yaw, TUNE.roll, 'YZX');
    root.visible = draw < 0.98;

    // ---- card looks that animate
    if (!swapped) built.head.scale.setScalar(lerp(built.head.scale.x, heavyScale, damp(10, dt)));
    if (lenses[0].visible) lensMat.emissiveIntensity = 1.6 + 0.9 * Math.sin(time * 4.2);
    if (echoRing.visible) {
      const every = mods().echoEvery || 0;
      const charge = every ? ((ctx.combat?.swingCounter || 0) % every) / Math.max(1, every - 1) : 0;
      echoMat.emissiveIntensity = 0.3 + 1.6 * charge + 4 * echoFlash;
    }

    updateTrail(dt);
  }

  return {
    swing, update,
    object3D: root,
    model,
    isHolding: () => holding,
    isSwinging: () => sw.active,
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
