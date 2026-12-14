// BEDROCK VAULT — Gem Market NPCs: procedural stylized characters + idle / look-at / gesture animation.
// OWNER: gems agent.
//
//   createNpc(ctx, kind) → { root, model, parts, update(dt, t, lookTarget|null), gesture(kind), height }
//     kind: 'jeweler' | 'collector' | 'trader'. `root` stands on the floor, front +Z. The procedural model follows
//     docs/MODELS.md (child objects body, head, arm_l, arm_r — origins at their joints; the character's right arm is
//     on −X). The Blender model npc_<kind>.glb swaps in through ctx.assets.swapIn and the parts are re-found by name.
//   gesture('sell' | 'big' | 'wave') plays an arm gesture (selling, a big sale, greeting).

import * as THREE from 'three';
import { gemMaterial } from './gemArt.js';
import { collapseJoints } from './bake.js';

const JOINTS = ['body', 'head', 'arm_l', 'arm_r'];
const GEM_TINT = { jeweler: '#a45cff', collector: '#1fd17a', trader: '#ff2d4a' }; // gems worn / held (Emissive_Gem)

const matLib = new Map();
function mat(color, { rough = 0.8, metal = 0, emissive = null, ei = 1, name } = {}) {
  const key = `${color}|${rough}|${metal}|${emissive}|${ei}|${name || ''}`;
  if (!matLib.has(key)) {
    matLib.set(key, new THREE.MeshStandardMaterial({ name: name || 'NpcMat', color, roughness: rough, metalness: metal, ...(emissive ? { emissive, emissiveIntensity: ei } : {}) }));
  }
  return matLib.get(key);
}
function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true; o.receiveShadow = true;
  return o;
}
const sphere = (r, ws = 14, hs = 10) => new THREE.SphereGeometry(r, ws, hs);
const capsule = (r, len, cs = 4, rs = 10) => new THREE.CapsuleGeometry(r, len, cs, rs);
const cyl = (rt, rb, h, s = 14, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);

/** Shared humanoid rig: parts with origins at their joints. */
function rig({ shoulderY, shoulderX, neckY, armLen, armR, skin, sleeve, hand = skin }) {
  const body = new THREE.Group(); body.name = 'body';
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, neckY, 0);
  const arm = (side) => {
    const g = new THREE.Group(); g.name = side < 0 ? 'arm_r' : 'arm_l';
    g.position.set(side * shoulderX, shoulderY, 0);
    g.add(mesh(capsule(armR, armLen - armR * 2), sleeve, 0, -armLen / 2 + armR * 0.4, 0));
    g.add(mesh(sphere(armR * 0.95, 10, 8), hand, 0, -armLen - armR * 0.2, 0.01));
    g.userData.handY = -armLen - armR * 0.2;
    return g;
  };
  return { body, head, arm_l: arm(1), arm_r: arm(-1), skin };
}

/** Eyes, nose and brows on a head group (head-local, the face looks +Z). */
function face(head, { cy, r, skin, brow = '#3a2418', eyeY = 0.02, noseLen = 0.05 }) {
  const eyeM = mat('#120c0a', { rough: 0.3 });
  const shineM = mat('#ffffff', { rough: 0.2, emissive: '#ffffff', ei: 0.6 });
  for (const s of [-1, 1]) {
    head.add(mesh(sphere(r * 0.13, 8, 6), eyeM, s * r * 0.36, cy + eyeY, r * 0.86));
    head.add(mesh(sphere(r * 0.04, 6, 4), shineM, s * r * 0.36 + r * 0.04, cy + eyeY + r * 0.05, r * 0.97));
    const b = mesh(new THREE.BoxGeometry(r * 0.32, r * 0.07, r * 0.08), mat(brow), s * r * 0.36, cy + eyeY + r * 0.24, r * 0.86);
    b.rotation.z = s * -0.12;
    head.add(b);
  }
  const nose = mesh(new THREE.ConeGeometry(r * 0.13, noseLen, 8), mat(skin, { rough: 0.7 }), 0, cy - r * 0.08, r * 0.98);
  nose.rotation.x = Math.PI / 2;
  head.add(nose);
}

function nameAll(root, prefix) { root.traverse((o) => { if (o.isMesh && !o.name) o.name = `${prefix}_mesh`; }); }

// ---------------------------------------------------------------------------------------------- Mara the Jeweler
function buildJeweler() {
  const skin = mat('#e8b896', { rough: 0.7 });
  const dress = mat('#2f7f86', { rough: 0.85 });
  const apron = mat('#7a4a2a', { rough: 0.7 });
  const hair = mat('#8a2f1c', { rough: 0.9 });
  const brass = mat('#d6a84e', { rough: 0.3, metal: 1 });
  const R = rig({ shoulderY: 1.24, shoulderX: 0.21, neckY: 1.3, armLen: 0.52, armR: 0.055, skin, sleeve: dress });
  // body: skirt, torso, apron, shoes
  const b = R.body;
  b.add(mesh(cyl(0.17, 0.3, 0.72, 16), dress, 0, 0.42, 0));
  b.add(mesh(capsule(0.16, 0.34), dress, 0, 1.0, 0));
  const ap = mesh(new THREE.BoxGeometry(0.34, 0.78, 0.03), apron, 0, 0.72, 0.19);
  ap.rotation.x = -0.12; b.add(ap);
  b.add(mesh(new THREE.BoxGeometry(0.22, 0.2, 0.03), apron, 0, 1.08, 0.165));
  for (const s of [-1, 1]) b.add(mesh(new THREE.BoxGeometry(0.02, 0.24, 0.02), apron, s * 0.1, 1.24, 0.12));
  b.add(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.05), apron, 0.08, 0.56, 0.22)); // apron pocket
  b.add(mesh(sphere(0.012, 6, 4), brass, 0.08, 0.6, 0.25));
  for (const s of [-1, 1]) b.add(mesh(new THREE.BoxGeometry(0.1, 0.06, 0.18), mat('#2a1a12'), s * 0.08, 0.03, 0.04));
  // head
  const h = R.head, hr = 0.13, cy = 0.15;
  h.add(mesh(cyl(0.045, 0.05, 0.08, 8), skin, 0, 0.02, 0));
  h.add(mesh(sphere(hr, 18, 14), skin, 0, cy, 0));
  const cap = mesh(new THREE.SphereGeometry(hr * 1.06, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, cy + 0.005, -0.012);
  cap.rotation.x = -0.25; h.add(cap);
  h.add(mesh(sphere(0.075, 12, 10), hair, 0, cy + 0.1, -0.11)); // bun
  h.add(mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16), brass, 0, cy + 0.1, -0.08)); // hair pin ring
  face(h, { cy, r: hr, skin: '#e8b896', brow: '#6a2414' });
  // the loupe over her right eye (−X), glowing lens
  const loupe = new THREE.Group(); loupe.name = 'loupe';
  const barrel = mesh(cyl(0.032, 0.026, 0.07, 12), mat('#1e1a18', { rough: 0.4, metal: 0.6 }), 0, 0, 0);
  barrel.rotation.x = Math.PI / 2; loupe.add(barrel);
  loupe.add(mesh(new THREE.CircleGeometry(0.026, 14), mat('#bfefff', { rough: 0.1, emissive: '#7fd4ff', ei: 0.7, name: 'Emissive_Lens' }), 0, 0, 0.036));
  const rim = mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14), brass, 0, 0, 0.036); loupe.add(rim);
  loupe.position.set(-hr * 0.36, cy + 0.02, hr * 0.98);
  h.add(loupe);
  const strap = mesh(new THREE.TorusGeometry(hr * 1.02, 0.008, 4, 24), mat('#2a1a12'), 0, cy + 0.03, 0);
  strap.rotation.set(Math.PI / 2, 0, 0.18); h.add(strap);
  // a polished gem she's inspecting, in her right hand
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), gemMaterial('amethyst', true));
  gem.position.set(0, R.arm_r.userData.handY - 0.03, 0.04);
  gem.name = 'held_gem';
  R.arm_r.add(gem);
  return { ...R, height: 1.6, color: '#ff7ac8', idle: 'inspect' };
}

// ---------------------------------------------------------------------------------------------- Old Brann the Collector
function buildCollector() {
  const skin = mat('#d9a582', { rough: 0.7 });
  const coat = mat('#2c4a32', { rough: 0.85 });
  const vest = mat('#6e1f2a', { rough: 0.75 });
  const white = mat('#ece8e0', { rough: 0.95 });
  const gold = mat('#e0b450', { rough: 0.25, metal: 1 });
  const R = rig({ shoulderY: 1.38, shoulderX: 0.24, neckY: 1.44, armLen: 0.6, armR: 0.065, skin, sleeve: coat });
  const b = R.body;
  // trousers + long coat
  for (const s of [-1, 1]) {
    b.add(mesh(cyl(0.06, 0.055, 0.45, 10), mat('#2a2622'), s * 0.09, 0.24, 0));
    b.add(mesh(new THREE.BoxGeometry(0.11, 0.07, 0.22), mat('#1a1410', { rough: 0.4 }), s * 0.09, 0.035, 0.04));
  }
  b.add(mesh(cyl(0.2, 0.28, 0.78, 16, true), coat, 0, 0.8, 0)); // coat skirt
  b.add(mesh(capsule(0.19, 0.38), coat, 0, 1.13, -0.01));
  b.add(mesh(new THREE.BoxGeometry(0.2, 0.42, 0.04), vest, 0, 1.12, 0.17));
  for (let i = 0; i < 4; i++) b.add(mesh(sphere(0.014, 6, 4), gold, 0, 0.98 + i * 0.08, 0.195));
  for (const s of [-1, 1]) { // lapels
    const l = mesh(new THREE.BoxGeometry(0.07, 0.3, 0.03), mat('#1f3524'), s * 0.12, 1.2, 0.17);
    l.rotation.z = s * 0.25; b.add(l);
  }
  // pocket watch chain
  const chain = mesh(new THREE.TorusGeometry(0.06, 0.005, 4, 16, Math.PI), gold, 0.05, 1.04, 0.2);
  chain.rotation.z = Math.PI; b.add(chain);
  b.rotation.x = 0.04; // a slight stoop
  // head: bald, white fringe, big beard, monocle
  const h = R.head, hr = 0.135, cy = 0.15;
  h.add(mesh(cyl(0.05, 0.055, 0.08, 8), skin, 0, 0.02, 0));
  h.add(mesh(sphere(hr, 18, 14), skin, 0, cy, 0));
  for (const s of [-1, 1]) h.add(mesh(sphere(0.06, 10, 8), white, s * hr * 0.85, cy + 0.01, -0.03));
  h.add(mesh(sphere(0.08, 10, 8), white, 0, cy + 0.0, -0.1));
  const beard = mesh(new THREE.ConeGeometry(0.11, 0.24, 10), white, 0, cy - 0.15, 0.07);
  beard.rotation.x = Math.PI + 0.25; h.add(beard);
  const stache = mesh(new THREE.TorusGeometry(0.05, 0.022, 6, 14, Math.PI), white, 0, cy - 0.05, hr * 0.9);
  stache.rotation.z = Math.PI; h.add(stache);
  face(h, { cy, r: hr, skin: '#d9a582', brow: '#ece8e0' });
  const mono = new THREE.Group(); mono.name = 'monocle';
  mono.add(mesh(new THREE.TorusGeometry(0.038, 0.007, 6, 18), gold));
  mono.add(mesh(new THREE.CircleGeometry(0.036, 16), mat('#dff4ff', { rough: 0.05, emissive: '#bfe8ff', ei: 0.12, name: 'Emissive_Lens' })));
  mono.position.set(-hr * 0.36, cy + 0.02, hr * 0.99);
  h.add(mono);
  const cord = mesh(cyl(0.003, 0.003, 0.22, 4), gold, -hr * 0.5, cy - 0.09, hr * 0.85);
  cord.rotation.z = -0.3; h.add(cord);
  // cane in the left hand
  const cane = new THREE.Group(); cane.name = 'cane';
  cane.add(mesh(cyl(0.014, 0.014, 0.82, 8), mat('#3a2414', { rough: 0.5 }), 0, -0.41, 0));
  const knob = mesh(sphere(0.03, 10, 8), gold, 0, 0.01, 0); cane.add(knob);
  cane.position.set(0, R.arm_l.userData.handY, 0.03);
  R.arm_l.add(cane);
  return { ...R, height: 1.75, color: '#ffd25e', idle: 'cane' };
}

// ---------------------------------------------------------------------------------------------- Quill the Trader
function buildTrader() {
  const skin = mat('#b9805a', { rough: 0.7 });
  const vest = mat('#5a2a7a', { rough: 0.8 });
  const shirt = mat('#efe0c4', { rough: 0.9 });
  const pants = mat('#1f2f5a', { rough: 0.9 });
  const sash = mat('#e07a2a', { rough: 0.85 });
  const turban = mat('#e8a33a', { rough: 0.85 });
  const scarfA = mat('#1aa29a', { rough: 0.9 }), scarfB = mat('#c42d4a', { rough: 0.9 });
  const gold = mat('#e0b450', { rough: 0.25, metal: 1 });
  const R = rig({ shoulderY: 1.07, shoulderX: 0.22, neckY: 1.12, armLen: 0.46, armR: 0.06, skin, sleeve: shirt });
  const b = R.body;
  // puffy trousers + curled shoes
  for (const s of [-1, 1]) {
    const leg = mesh(sphere(0.12, 12, 10), pants, s * 0.09, 0.3, 0); leg.scale.set(1, 1.7, 1); b.add(leg);
    const shoe = mesh(new THREE.ConeGeometry(0.05, 0.2, 8), mat('#a8361e', { rough: 0.6 }), s * 0.09, 0.04, 0.08);
    shoe.rotation.x = Math.PI / 2; b.add(shoe);
  }
  b.add(mesh(capsule(0.2, 0.22), shirt, 0, 0.78, 0));
  b.add(mesh(cyl(0.215, 0.23, 0.36, 16, true), vest, 0, 0.82, 0));
  b.add(mesh(cyl(0.225, 0.225, 0.1, 16), sash, 0, 0.62, 0));
  const knot = mesh(sphere(0.05, 8, 6), sash, 0.12, 0.6, 0.18); b.add(knot);
  // striped scarf around the neck, tails hanging down the front
  for (let i = 0; i < 3; i++) {
    const t = mesh(new THREE.TorusGeometry(0.13 - i * 0.01, 0.035, 8, 18), i % 2 ? scarfB : scarfA, 0, 1.02 + i * 0.045, 0);
    t.rotation.x = Math.PI / 2; b.add(t);
  }
  for (const [x, m] of [[0.05, scarfA], [0.1, scarfB]]) { const tail = mesh(new THREE.BoxGeometry(0.05, 0.3, 0.02), m, x, 0.86, 0.2); tail.rotation.z = -0.15; b.add(tail); }
  // coin purse
  b.add(mesh(sphere(0.06, 10, 8), mat('#6a3a1a'), -0.2, 0.56, 0.08));
  // head + turban + moustache
  const h = R.head, hr = 0.13, cy = 0.15;
  h.add(mesh(cyl(0.045, 0.05, 0.08, 8), skin, 0, 0.02, 0));
  h.add(mesh(sphere(hr, 18, 14), skin, 0, cy, 0));
  for (let i = 0; i < 3; i++) {
    const t = mesh(new THREE.TorusGeometry(hr * (0.92 - i * 0.12), 0.05 - i * 0.006, 8, 20), turban, 0, cy + 0.07 + i * 0.055, -0.01);
    t.rotation.x = Math.PI / 2 + 0.12; h.add(t);
  }
  h.add(mesh(sphere(hr * 0.75, 14, 10), turban, 0, cy + 0.12, -0.01));
  const jewel = mesh(new THREE.OctahedronGeometry(0.026, 0), gemMaterial('ruby', true), 0, cy + 0.1, hr * 1.0);
  jewel.name = 'turban_jewel'; h.add(jewel);
  h.add(mesh(cyl(0.004, 0.004, 0.06, 4), gold, 0, cy + 0.15, hr * 0.98));
  for (const s of [-1, 1]) {
    const m = mesh(new THREE.TorusGeometry(0.035, 0.011, 6, 10, Math.PI * 0.9), mat('#1a100a'), s * 0.035, cy - 0.055, hr * 0.92);
    m.rotation.z = s > 0 ? Math.PI * 1.05 : Math.PI * 0.05 + Math.PI; m.scale.x = s; h.add(m);
  }
  face(h, { cy, r: hr, skin: '#b9805a', brow: '#1a100a' });
  for (const s of [-1, 1]) h.add(mesh(new THREE.TorusGeometry(0.014, 0.004, 4, 10), gold, s * hr * 0.98, cy - 0.04, 0)); // earrings
  // rings + a gem between his fingers
  const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), gemMaterial('aquamarine', true));
  g.position.set(0, R.arm_l.userData.handY - 0.02, 0.05); g.name = 'held_gem';
  R.arm_l.add(g);
  return { ...R, height: 1.45, color: '#6ee3c4', idle: 'talk' };
}

const BUILDERS = { jeweler: buildJeweler, collector: buildCollector, trader: buildTrader };

export function createNpc(ctx, kind) {
  const def = BUILDERS[kind]();
  const root = new THREE.Group(); root.name = `npc-${kind}`;
  const model = new THREE.Group(); model.name = `npc_${kind}`;
  model.add(def.body, def.head, def.arm_l, def.arm_r);
  nameAll(model, kind);
  root.add(model);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const parts = {};
  const base = {};
  function bind() {
    for (const n of ['body', 'head', 'arm_l', 'arm_r']) {
      const p = model.getObjectByName(n);
      parts[n] = p || null;
      if (p) base[n] = { rx: p.rotation.x, ry: p.rotation.y, rz: p.rotation.z, px: p.position.x, py: p.position.y, pz: p.position.z, sy: p.scale.y };
    }
  }
  // one mesh per joint (+ one for glowing bits): ~5 draw calls per NPC instead of ~25
  try { collapseJoints(model, JOINTS, { dispose: true }); } catch (err) { console.warn('[gems] npc bake failed', err); }
  bind();
  ctx.assets?.swapIn?.(`npc_${kind}`, model)?.then?.((ok) => {
    if (!ok) return;
    try { collapseJoints(model, JOINTS, { tint: { Emissive_Gem: GEM_TINT[kind] } }); } catch (err) { console.warn('[gems] npc bake failed', err); }
    bind();
  })?.catch?.(() => {});

  const phase = Math.random() * 10;
  let yaw = 0, pitch = 0, bodyYaw = 0;
  let gest = null; // { kind, t, dur }
  let idleT = 2 + Math.random() * 4, idleAnim = 0;
  const tmp = new THREE.Vector3();

  function gesture(k = 'sell') { gest = { kind: k, t: 0, dur: k === 'big' ? 2.2 : k === 'wave' ? 1.6 : 1.4 }; }

  /** lookTarget: world position of the player's eyes (or null when far / not in the room). */
  function update(dt, t, lookTarget) {
    const T = t + phase;
    // --- look at the player (head mostly, body a little)
    let ty = Math.sin(T * 0.23) * 0.25, tp = 0;
    if (lookTarget) {
      tmp.copy(lookTarget);
      root.worldToLocal(tmp);
      const headY = (base.head?.py ?? def.height - 0.2) + 0.15;
      const dist = Math.hypot(tmp.x, tmp.z);
      if (dist < 7.5 && tmp.z > -0.5) {
        ty = Math.max(-1.1, Math.min(1.1, Math.atan2(tmp.x, tmp.z)));
        tp = Math.max(-0.35, Math.min(0.35, Math.atan2(tmp.y - headY, Math.max(0.5, dist))));
      }
    }
    const k = 1 - Math.exp(-dt * 4);
    bodyYaw += (ty * 0.3 - bodyYaw) * k * 0.6;
    yaw += (ty - bodyYaw - yaw) * k;
    pitch += (tp - pitch) * k;
    model.rotation.y = bodyYaw;
    // --- breathing
    const br = Math.sin(T * 1.7);
    const { body, head, arm_l, arm_r } = parts;
    if (body) body.scale.y = (base.body.sy) * (1 + br * 0.008);
    if (head) {
      head.position.y = base.head.py + br * 0.005;
      head.rotation.y = base.head.ry + yaw;
      head.rotation.x = base.head.rx - pitch * 0.8 + Math.sin(T * 0.5) * 0.03;
      head.rotation.z = base.head.rz + Math.sin(T * 0.37) * 0.04;
    }
    // --- idle personality loop
    idleT -= dt;
    if (idleT <= 0 && !gest) { idleAnim = 1; idleT = 6 + Math.random() * 5; }
    if (idleAnim > 0) idleAnim = Math.max(0, idleAnim - dt / 2.6);
    const ia = idleAnim > 0 ? Math.sin((1 - idleAnim) * Math.PI) : 0; // 0 → 1 → 0
    let lx = Math.sin(T * 0.9) * 0.05, lz = 0.08, rx = Math.sin(T * 0.9 + 1) * 0.05, rz = -0.08;
    if (def.idle === 'inspect') { rx += -1.75 * ia; rz += 0.35 * ia; }              // lift the gem to the loupe
    else if (def.idle === 'cane') { lx += -0.18 * ia * (0.5 + 0.5 * Math.sin(T * 9)); } // tap the cane
    else if (def.idle === 'talk') { rx += -0.7 * ia * (0.6 + 0.4 * Math.sin(T * 4)); lx += -0.5 * ia * (0.6 + 0.4 * Math.cos(T * 4)); lz += 0.25 * ia; rz -= 0.25 * ia; }
    // --- sale gestures override
    let hop = 0;
    if (gest) {
      gest.t += dt;
      const p = gest.t / gest.dur;
      if (p >= 1) gest = null;
      else {
        const env = Math.sin(Math.min(1, p) * Math.PI);
        if (gest.kind === 'wave') { rx = -2.6 * env; rz = -0.4 * env + Math.sin(gest.t * 12) * 0.25 * env; }
        else if (gest.kind === 'big') { rx = -2.5 * env; lx = -2.5 * env; rz = -0.5 * env; lz = 0.5 * env; hop = Math.abs(Math.sin(gest.t * 7)) * 0.06 * env; }
        else { rx = -1.3 * env + Math.sin(gest.t * 10) * 0.12 * env; lx = -0.4 * env; }
      }
    }
    if (arm_l) { arm_l.rotation.x = base.arm_l.rx + lx; arm_l.rotation.z = base.arm_l.rz + lz; }
    if (arm_r) { arm_r.rotation.x = base.arm_r.rx + rx; arm_r.rotation.z = base.arm_r.rz + rz; }
    model.position.y = hop;
  }

  /** World position of the right hand (coin bursts). */
  function handPosition(target = new THREE.Vector3()) {
    const a = parts.arm_r || model;
    return a.localToWorld(target.set(0, -0.5, 0.1));
  }

  return { root, model, parts, update, gesture, handPosition, height: def.height, color: def.color, kind };
}
