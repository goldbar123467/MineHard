// BEDROCK VAULT — crew characters: chunky cozy procedural models per role (+ Blender GLB swap). OWNER: gacha agent.
//
//   createCrewModel(ctx, id) → { root, model, parts, height, role, rarity, setPose(kind), update(dt, t, { working, look }) }
//     Follows docs/MODELS.md: child objects body / head / arm_l / arm_r with origins at their joints, front +Z, the
//     character's right arm on −X. The accent (scarf / sash / band) uses a material named 'Crew_Accent' tinted by the
//     member's rarity. ctx.assets.swapIn(`crew_${role}`) replaces the procedural model (the GLB's Crew_Accent is tinted
//     the same way). Each joint is collapsed into one vertex-coloured mesh (+ one glow mesh), so a crew member costs
//     ≤ 4-6 draw calls (src/gems/bake.js collapseJoints).
//   Poses: 'pad' (hammering at a machine) · 'bay' (polishing) · 'counter' (ledger work) · 'guard' (watchful) ·
//          'ride' (on a cart, waving) · 'lounge' (benched: chatting, stretching) · 'idle'.

import * as THREE from 'three';
import { CREW, RARITIES } from '../core/data.js';
import { collapseJoints } from '../gems/bake.js';

const JOINTS = ['body', 'head', 'arm_l', 'arm_r'];

const SKIN = {
  dusty_bram: '#f0c39c', tilly_twocarts: '#f4caa6', fen_chipper: '#e9c09a', mossy_pell: '#e6b58f', old_grub: '#d9a07c',
  rocco_steelarm: '#c98b62', wren_railwright: '#f1c7a3', opal_finch: '#f2d2b8', ledger_lou: '#e2b08a', brick_hartley: '#c88a64',
  magda_deepdelver: '#e8b898', cogsworth: '#e0a98a', sable_glint: '#d8b4a6', marigold_coin: '#f3cfae', ironheart_ida: '#d79c74',
  lantern_twins: '#f0c39c', saffron_star: '#c88f66', duke_copperpot: '#f0bca0', grimsby: '#b98262',
};
const HAIR = {
  dusty_bram: '#5a3a22', tilly_twocarts: '#c4622d', fen_chipper: '#3b2a1f', mossy_pell: '#5e7d3a', old_grub: '#9a9a96',
  rocco_steelarm: '#2a1a12', wren_railwright: '#7a3a1a', opal_finch: '#d8dde6', ledger_lou: '#2a2420', brick_hartley: '#4a2a1a',
  magda_deepdelver: '#f2efe8', cogsworth: '#cfcfcf', sable_glint: '#1a1424', marigold_coin: '#ff9a2a', ironheart_ida: '#3a1f14',
  lantern_twins: '#e0a030', saffron_star: '#2a1810', duke_copperpot: '#8a6a4a', grimsby: '#5a5a5a',
};

const matLib = new Map();
function mat(color, { name = 'CrewMat', emissive = null, ei = 1 } = {}) {
  const key = `${color}|${name}|${emissive}|${ei}`;
  if (!matLib.has(key)) matLib.set(key, new THREE.MeshStandardMaterial({ name, color, roughness: 0.8, ...(emissive ? { emissive, emissiveIntensity: ei } : {}) }));
  return matLib.get(key);
}
const accentMat = (rarity) => mat(RARITIES[rarity]?.color || '#a9b4bf', { name: 'Crew_Accent' });
function mesh(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; }
const sphere = (r, ws = 12, hs = 9) => new THREE.SphereGeometry(r, ws, hs);
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 10);
const cyl = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/** The chunky shared rig: short legs + round torso (body), big head, short arms. Origins at the joints. */
function rig(id) {
  const def = CREW[id];
  const role = def.role, rarity = def.rarity;
  const skin = mat(SKIN[id] || '#e8b896');
  const hairM = mat(HAIR[id] || '#4a3020');
  const acc = accentMat(rarity);
  const big = ['brick_hartley', 'ironheart_ida', 'duke_copperpot', 'mossy_pell'].includes(id);
  const W = big ? 1.18 : 1;
  const OUTFIT = { miner: '#4f6278', hauler: '#7a5a3a', cutter: '#5a6a4a', clerk: '#4a3a5a', guard: '#5a5550' };
  const cloth = mat(OUTFIT[role]);
  const dark = mat('#2a2018');
  const boot = mat('#3a2616');
  const body = new THREE.Group(); body.name = 'body';
  // legs + boots
  for (const s of [-1, 1]) {
    body.add(mesh(cyl(0.075, 0.07, 0.34, 10), dark, s * 0.1 * W, 0.24, 0));
    body.add(mesh(boxG(0.13, 0.09, 0.21), boot, s * 0.1 * W, 0.045, 0.03));
  }
  // torso: a round barrel
  const torso = mesh(sphere(0.25 * W, 16, 12), cloth, 0, 0.66, 0); torso.scale.set(1, 1.15, 0.85); body.add(torso);
  body.add(mesh(cyl(0.2 * W, 0.22 * W, 0.08, 16), mat('#3a2a1a'), 0, 0.5, 0)); // belt
  body.add(mesh(boxG(0.07, 0.06, 0.03), mat('#d6a84e'), 0, 0.5, 0.21 * W));      // buckle
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.96, 0);
  const hr = 0.19;
  head.add(mesh(sphere(hr, 16, 12), skin, 0, hr * 0.95, 0));
  // face: eyes with a shine, nose, cheeks
  const eyeM = mat('#1a120c'), shine = mat('#ffffff');
  for (const s of [-1, 1]) {
    head.add(mesh(sphere(0.026, 8, 6), eyeM, s * 0.07, hr * 1.0, hr * 0.88));
    head.add(mesh(sphere(0.009, 5, 4), shine, s * 0.07 + 0.008, hr * 1.04, hr * 0.98));
    head.add(mesh(sphere(0.03, 8, 6), mat('#ff8a7a'), s * 0.11, hr * 0.8, hr * 0.8));
  }
  head.add(mesh(sphere(0.03, 8, 6), mat(SKIN[id] || '#e8b896'), 0, hr * 0.86, hr * 0.98));
  // hair fringe at the back
  const back = mesh(sphere(hr * 1.03, 14, 10), hairM, 0, hr * 1.0, -0.025); back.scale.set(1, 0.95, 0.9); head.add(back);
  const arm = (side) => {
    const g = new THREE.Group(); g.name = side < 0 ? 'arm_r' : 'arm_l';
    g.position.set(side * 0.27 * W, 0.84, 0);
    g.add(mesh(capsule(0.06 * W, 0.22), cloth, 0, -0.15, 0));
    g.add(mesh(sphere(0.065 * W, 10, 8), mat(role === 'hauler' || role === 'guard' ? '#5a3a1e' : (SKIN[id] || '#e8b896')), 0, -0.33, 0.01));
    g.userData.handY = -0.33;
    return g;
  };
  return { body, head, arm_l: arm(1), arm_r: arm(-1), skin, hairM, acc, cloth, hr, W, role, rarity };
}

function dress(R, id) {
  const { body, head, arm_l, arm_r, acc, hr, W, role } = R;
  const brass = mat('#d6a84e');
  const steel = mat('#9aa3ae');
  const woodM = mat('#7a5230');
  if (role === 'miner') {
    // overall bib + accent scarf, hard hat with a glowing lamp, pickaxe in the right hand
    body.add(mesh(boxG(0.26 * W, 0.22, 0.04), mat('#3d4d60'), 0, 0.72, 0.2 * W));
    const scarf = mesh(new THREE.TorusGeometry(0.15 * W, 0.045, 8, 16), acc, 0, 0.88, 0); scarf.rotation.x = Math.PI / 2; body.add(scarf);
    body.add(mesh(boxG(0.07, 0.16, 0.03), acc, 0.07, 0.8, 0.17 * W));
    const hat = mesh(new THREE.SphereGeometry(hr * 1.1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f2c230'), 0, hr * 1.15, 0); head.add(hat);
    const brim = mesh(cyl(hr * 1.3, hr * 1.3, 0.025, 18), mat('#f2c230'), 0, hr * 1.15, 0.01); head.add(brim);
    head.add(mesh(cyl(0.045, 0.05, 0.05, 10), mat('#3a3020'), 0, hr * 1.55, hr * 0.95).rotateX(Math.PI / 2));
    head.add(mesh(new THREE.CircleGeometry(0.035, 12), mat('#fff3b0', { name: 'Emissive_Lamp', emissive: '#ffe08a', ei: 1.6 }), 0, hr * 1.55, hr * 0.95 + 0.026));
    const pick = new THREE.Group(); pick.name = 'tool';
    pick.add(mesh(cyl(0.016, 0.016, 0.62, 6), woodM, 0, 0.12, 0));
    const ph = mesh(boxG(0.05, 0.05, 0.36), steel, 0, 0.42, 0.04); pick.add(ph);
    pick.position.set(0, arm_r.userData.handY, 0.04); pick.rotation.x = 0.35;
    arm_r.add(pick);
  } else if (role === 'hauler') {
    // flat cap with goggles, accent neckerchief, work vest, gloves
    body.add(mesh(boxG(0.4 * W, 0.3, 0.05), mat('#5a3a22'), 0, 0.68, 0.17 * W));
    const kerch = mesh(new THREE.ConeGeometry(0.12, 0.16, 4), acc, 0, 0.8, 0.18 * W); kerch.rotation.x = Math.PI; kerch.rotation.y = Math.PI / 4; body.add(kerch);
    const knot = mesh(new THREE.TorusGeometry(0.14 * W, 0.035, 6, 14), acc, 0, 0.9, 0); knot.rotation.x = Math.PI / 2; body.add(knot);
    const cap = mesh(new THREE.SphereGeometry(hr * 1.06, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), mat('#4a5a6a'), 0, hr * 1.2, 0); head.add(cap);
    const bill = mesh(boxG(0.22, 0.02, 0.14), mat('#3a4a5a'), 0, hr * 1.38, hr * 0.95); bill.rotation.x = 0.15; head.add(bill);
    for (const s of [-1, 1]) {
      head.add(mesh(cyl(0.045, 0.045, 0.03, 10), brass, s * 0.07, hr * 1.58, hr * 0.72).rotateX(Math.PI / 2 - 0.4));
      head.add(mesh(new THREE.CircleGeometry(0.032, 10), mat('#9fd8ff', { name: 'Emissive_Goggles', emissive: '#5fb8ff', ei: 0.25 }), s * 0.07, hr * 1.6, hr * 0.74 + 0.01).rotateX(-0.4));
    }
  } else if (role === 'cutter') {
    // leather apron with accent trim, loupe headband, chisel
    const apron = mesh(boxG(0.36 * W, 0.5, 0.03), mat('#8a5a32'), 0, 0.56, 0.21 * W); apron.rotation.x = -0.08; body.add(apron);
    body.add(mesh(boxG(0.38 * W, 0.04, 0.035), acc, 0, 0.32, 0.23 * W));
    body.add(mesh(boxG(0.04, 0.3, 0.035), acc, 0.17 * W, 0.78, 0.17 * W));
    body.add(mesh(boxG(0.04, 0.3, 0.035), acc, -0.17 * W, 0.78, 0.17 * W));
    const band = mesh(new THREE.TorusGeometry(hr * 1.0, 0.018, 6, 24), mat('#5a3a22'), 0, hr * 1.25, 0); band.rotation.x = Math.PI / 2 - 0.15; head.add(band);
    const loupe = mesh(cyl(0.035, 0.03, 0.07, 10), mat('#2a2220'), -0.07, hr * 1.0, hr * 0.98); loupe.rotation.x = Math.PI / 2; head.add(loupe);
    head.add(mesh(new THREE.CircleGeometry(0.028, 12), mat('#bfefff', { name: 'Emissive_Lens', emissive: '#7fd4ff', ei: 0.8 }), -0.07, hr * 1.0, hr * 0.98 + 0.037));
    const chisel = mesh(cyl(0.012, 0.012, 0.18, 6), steel, 0, arm_r.userData.handY - 0.02, 0.06); chisel.rotation.x = Math.PI / 2.4; arm_r.add(chisel);
  } else if (role === 'clerk') {
    // waistcoat + accent bow tie, round glasses, ledger book
    body.add(mesh(boxG(0.34 * W, 0.34, 0.04), mat('#8a6a2a'), 0, 0.68, 0.2 * W));
    for (let i = 0; i < 3; i++) body.add(mesh(sphere(0.016, 6, 4), brass, 0, 0.58 + i * 0.08, 0.225 * W));
    for (const s of [-1, 1]) { const b = mesh(new THREE.ConeGeometry(0.05, 0.08, 4), acc, s * 0.04, 0.88, 0.19 * W); b.rotation.z = s * Math.PI / 2; body.add(b); }
    body.add(mesh(sphere(0.022, 6, 4), acc, 0, 0.88, 0.2 * W));
    for (const s of [-1, 1]) { const g = mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 14), mat('#3a2a1a'), s * 0.07, hr * 1.0, hr * 0.95); head.add(g); }
    if (R.id === 'duke_copperpot') { head.add(mesh(cyl(0.12, 0.12, 0.2, 14), mat('#2a1a14'), 0, hr * 2.15, 0)); head.add(mesh(cyl(0.18, 0.18, 0.02, 16), mat('#2a1a14'), 0, hr * 1.85, 0)); head.add(mesh(cyl(0.122, 0.122, 0.04, 14), acc, 0, hr * 1.9, 0)); }
    const book = mesh(boxG(0.14, 0.18, 0.04), mat('#6a2a1a'), 0, arm_l.userData.handY + 0.02, 0.08); book.rotation.x = -0.4; arm_l.add(book);
  } else if (role === 'guard') {
    // helmet + chest plate + accent sash, shield-lantern in the left hand, big shovel in the right
    const plate = mesh(sphere(0.22 * W, 14, 10), steel, 0, 0.72, 0.04); plate.scale.set(1.05, 1.0, 0.8); body.add(plate);
    const sash = mesh(boxG(0.08, 0.55, 0.03), acc, 0, 0.7, 0.215 * W); sash.rotation.z = 0.6; body.add(sash);
    for (const s of [-1, 1]) body.add(mesh(sphere(0.1, 10, 8), steel, s * 0.25 * W, 0.86, 0));
    const helm = mesh(new THREE.SphereGeometry(hr * 1.12, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.85), steel, 0, hr * 1.05, 0); head.add(helm);
    head.add(mesh(boxG(0.03, 0.12, 0.03), steel, 0, hr * 1.05, hr * 1.05));
    head.add(mesh(boxG(0.24, 0.025, 0.03), acc, 0, hr * 1.6, hr * 0.62));
    const shield = mesh(cyl(0.15, 0.15, 0.04, 14), mat('#7a5230'), 0.02, arm_l.userData.handY + 0.02, 0.1); shield.rotation.x = Math.PI / 2; arm_l.add(shield);
    arm_l.add(mesh(cyl(0.155, 0.155, 0.02, 14, 1).rotateX(Math.PI / 2), brass, 0.02, arm_l.userData.handY + 0.02, 0.125));
    arm_l.add(mesh(sphere(0.04, 8, 6), mat('#ffe7a8', { name: 'Emissive_ShieldLamp', emissive: '#ffc85a', ei: 1.2 }), 0.02, arm_l.userData.handY + 0.02, 0.15));
    const shovel = new THREE.Group(); shovel.name = 'tool';
    shovel.add(mesh(cyl(0.016, 0.016, 0.8, 6), woodM, 0, 0.1, 0));
    shovel.add(mesh(boxG(0.16, 0.2, 0.02), steel, 0, -0.38, 0));
    shovel.position.set(0, arm_r.userData.handY, 0.02);
    arm_r.add(shovel);
  }
  // character touches: beards, braids, buns, eye patch, brass eye
  if (['mossy_pell', 'cogsworth', 'duke_copperpot'].includes(R.id)) {
    const beard = mesh(sphere(0.13, 12, 9), R.hairM, 0, hr * 0.55, hr * 0.62); beard.scale.set(1.1, 0.9, 0.7); head.add(beard);
  }
  if (R.id === 'opal_finch' || R.id === 'saffron_star') head.add(mesh(sphere(0.08, 10, 8), R.hairM, 0, hr * 1.85, -0.08));
  if (R.id === 'tilly_twocarts') for (const s of [-1, 1]) head.add(mesh(capsule(0.035, 0.16), R.hairM, s * hr * 0.95, hr * 0.55, -0.04));
  if (R.id === 'magda_deepdelver') head.add(mesh(capsule(0.04, 0.28), R.hairM, 0.05, hr * 0.4, -hr * 0.85));
  if (R.id === 'old_grub') head.add(mesh(sphere(0.035, 8, 6), mat('#1a1410'), 0.07, hr * 1.0, hr * 0.92));
  if (R.id === 'cogsworth') head.add(mesh(sphere(0.034, 8, 6), mat('#c8932a', { name: 'Emissive_BrassEye', emissive: '#7fe0ff', ei: 0.6 }), -0.07, hr * 1.0, hr * 0.92));
  if (R.id === 'ironheart_ida') body.add(mesh(sphere(0.07, 10, 8), mat('#ffb04a', { name: 'Emissive_Heart', emissive: '#ff8a2a', ei: 1.8 }), 0, 0.74, 0.24 * W));
  if (R.id === 'sable_glint') arm_l.add(mesh(new THREE.OctahedronGeometry(0.045, 0), mat('#f0d6ff', { name: 'Emissive_Star', emissive: '#c99bff', ei: 1.6 }), 0, arm_l.userData.handY - 0.06, 0.08));
  if (R.id === 'marigold_coin') arm_l.add(mesh(cyl(0.035, 0.035, 0.008, 12), mat('#ffd25e', { name: 'Emissive_Coin', emissive: '#ffb52e', ei: 0.6 }), 0, arm_l.userData.handY - 0.07, 0.06));
}

function buildModel(id) {
  const R = rig(id);
  R.id = id;
  dress(R, id);
  const model = new THREE.Group(); model.name = `crew_${R.role}`;
  model.add(R.body, R.head, R.arm_l, R.arm_r);
  if (id === 'rocco_steelarm') R.arm_r.traverse((o) => { if (o.isMesh && o.material !== R.acc) o.material = mat('#9aa3ae'); });
  return { model, role: R.role, rarity: R.rarity };
}

/** Tint a swapped-in GLB's Crew_Accent (our own copy: the GLB's materials are shared by every clone). */
function tintAccent(model, rarity) {
  const c = new THREE.Color(RARITIES[rarity]?.color || '#a9b4bf');
  const copies = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    const mats = [].concat(o.material).map((m) => {
      if (!/^Crew_Accent/i.test(m?.name || '')) return m;
      if (!copies.has(m)) { const k = m.clone(); k.color?.copy(c); copies.set(m, k); }
      return copies.get(m);
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  });
}

export function createCrewModel(ctx, id) {
  const def = CREW[id];
  const { model, role, rarity } = buildModel(id);
  const root = new THREE.Group(); root.name = `crew-${id}`;
  root.add(model);
  if (id === 'lantern_twins') model.scale.setScalar(0.92);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const parts = {}, base = {};
  function bind() {
    for (const n of JOINTS) {
      const p = model.getObjectByName(n);
      parts[n] = p || null;
      if (p) base[n] = { rx: p.rotation.x, ry: p.rotation.y, rz: p.rotation.z, py: p.position.y, sy: p.scale.y };
    }
  }
  try { collapseJoints(model, JOINTS, { dispose: true }); } catch (err) { console.warn('[gacha] crew bake failed', err); }
  bind();
  ctx.assets?.swapIn?.(`crew_${role}`, model)?.then?.((ok) => {
    if (!ok) return;
    tintAccent(model, rarity);
    try { collapseJoints(model, JOINTS); } catch (err) { console.warn('[gacha] crew bake failed', err); }
    bind();
  })?.catch?.(() => {});

  let pose = 'idle';
  const phase = (id.length * 1.37) % 6.28;
  let idleT = 2 + (id.length % 5), idleA = 0;
  function setPose(p) { pose = p; }

  /** look: yaw offset (rad) the head should turn toward (e.g. the player), or null. */
  function update(dt, t, { working = true, look = null } = {}) {
    const T = t + phase;
    const { body, head, arm_l, arm_r } = parts;
    if (!body || !base.body) return;
    const br = Math.sin(T * 1.8);
    body.scale.y = base.body.sy * (1 + br * 0.012);
    body.rotation.x = base.body.rx;
    body.rotation.z = base.body.rz;
    model.position.y = 0;
    let lx = Math.sin(T * 0.9) * 0.05, lz = 0.1, rx = Math.sin(T * 0.9 + 1) * 0.05, rz = -0.1;
    let hy = Math.sin(T * 0.31) * 0.25, hp = Math.sin(T * 0.5) * 0.04;
    idleT -= dt;
    if (idleT <= 0) { idleA = 1; idleT = 5 + ((T * 7) % 4); }
    if (idleA > 0) idleA = Math.max(0, idleA - dt / 2.2);
    const ia = idleA > 0 ? Math.sin((1 - idleA) * Math.PI) : 0;
    if (pose === 'pad') {
      if (working) { // swing the pickaxe / hammer in a steady rhythm
        const s = Math.sin(T * 5.2);
        rx = -1.4 + s * 0.9; lx = -0.5 + s * 0.25; body.rotation.x = base.body.rx + 0.06 + s * 0.05; hp = 0.15;
      } else { rx = -0.2 - ia * 2.2; rz = -0.1 - ia * 0.4; hp = -0.05; } // wipe the brow
    } else if (pose === 'bay') {
      if (working) { const s = Math.sin(T * 6), c = Math.cos(T * 6); rx = -1.1 + s * 0.15; lx = -1.0 + c * 0.12; rz = -0.25 + c * 0.1; lz = 0.25 + s * 0.1; hp = 0.32; body.rotation.x = base.body.rx + 0.1; }
      else { rx = -0.9 * ia; hp = 0.1; }
    } else if (pose === 'counter') {
      lx = -0.9; lz = 0.2; // ledger up
      rx = -0.8 + Math.sin(T * 7) * 0.08 * (0.4 + ia); rz = -0.35; hp = 0.2 - ia * 0.2;
    } else if (pose === 'guard') {
      lx = -0.6; lz = 0.15; rx = -0.15; hy = Math.sin(T * 0.4) * 0.6; hp = -0.04;
    } else if (pose === 'ride') {
      rx = -2.6 * ia; rz = -0.4 * ia + Math.sin(T * 12) * 0.2 * ia; lx = -0.6; lz = 0.2;
      model.position.y = Math.abs(Math.sin(T * 9)) * 0.01;
    } else if (pose === 'lounge') {
      body.rotation.x = base.body.rx - 0.05;
      lx = -0.3 + ia * -2.4; rx = -0.3 + ia * -2.4; lz = 0.35 - ia * 0.2; rz = -0.35 + ia * 0.2; // stretch
      hy = Math.sin(T * 0.37) * 0.7; hp = -0.1 * ia;
    }
    if (look != null && pose !== 'pad' && pose !== 'bay') hy = Math.max(-1, Math.min(1, look));
    if (head) {
      head.rotation.y = base.head.ry + hy;
      head.rotation.x = base.head.rx + hp;
      head.position.y = base.head.py + br * 0.004;
    }
    if (arm_l) { arm_l.rotation.x = base.arm_l.rx + lx; arm_l.rotation.z = base.arm_l.rz + lz; }
    if (arm_r) { arm_r.rotation.x = base.arm_r.rx + rx; arm_r.rotation.z = base.arm_r.rz + rz; }
  }

  return { root, model, parts, update, setPose, height: 1.45, role, rarity, id, name: def.name };
}
