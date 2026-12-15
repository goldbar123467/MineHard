// BEDROCK VAULT — Foreman Larry in the world: a chunky procedural gnome foreman near the spawn (and at the Undertown
// entrance). OWNER: tutorial agent.
//
//   const npc = createPipNpc(ctx, { onTalk })
//   npc.update(dt, t) · npc.wave() · npc.cheer() · npc.point(worldX, worldZ) · npc.talking(on) · npc.root
// The model follows docs/MODELS.md (child objects body, head, arm_l, arm_r with origins at their joints, front +Z,
// floor origin, ~1.27 m). assets/models/npc_pip.glb swaps in through ctx.assets.swapIn. Each joint's meshes are
// collapsed into one vertex-coloured mesh (+ one glow mesh for the hat lamp) → ~5 draw calls. No lights.

import * as THREE from 'three';
import { collapseJoints } from '../gems/bake.js';
import { ZONES } from '../core/data.js';

const JOINTS = ['body', 'head', 'arm_l', 'arm_r'];

/** Where Larry stands. Mine: left of the walk from the spawn to the rock, facing the spawn. Undertown: by the entrance. */
export const PIP_SPOTS = {
  mine: { x: -2.15, z: 7.15, face: { x: 0, z: 11.5 } },   // inside the Ore Railway's ring (r 8.6), by the spawn path
  undertown: { x: ZONES.undertown.center.x - 3.2, z: ZONES.undertown.center.z + 17.2, face: { x: ZONES.undertown.entry.x, z: ZONES.undertown.entry.z } },
};

const matLib = new Map();
function mat(color, { rough = 0.8, metal = 0, emissive = null, ei = 1, name } = {}) {
  const key = `${color}|${rough}|${metal}|${emissive}|${ei}|${name || ''}`;
  if (!matLib.has(key)) {
    matLib.set(key, new THREE.MeshStandardMaterial({ name: name || 'PipMat', color, roughness: rough, metalness: metal, ...(emissive ? { emissive, emissiveIntensity: ei } : {}) }));
  }
  return matLib.get(key);
}
function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}
const sphere = (r, ws = 14, hs = 10) => new THREE.SphereGeometry(r, ws, hs);
const capsule = (r, len, cs = 4, rs = 10) => new THREE.CapsuleGeometry(r, len, cs, rs);
const cyl = (rt, rb, h, s = 14, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function buildPip() {
  const skin = mat('#f1bd94', { rough: 0.7 });
  const denim = mat('#3f6ca8', { rough: 0.85 });
  const shirt = mat('#c98a30', { rough: 0.85 });
  const beard = mat('#d9722a', { rough: 0.9 });
  const beardDark = mat('#b4501c', { rough: 0.9 });
  const hat = mat('#ffc53a', { rough: 0.45 });
  const brass = mat('#d9a441', { rough: 0.3, metal: 1 });
  const leather = mat('#6a4424', { rough: 0.7 });
  const boot = mat('#2e1f14', { rough: 0.6 });
  const dark = mat('#1a110b', { rough: 0.4 });

  // ---------------------------------------------------------------- body (floor origin)
  const body = new THREE.Group(); body.name = 'body';
  for (const s of [-1, 1]) {
    body.add(mesh(capsule(0.08, 0.14), mat('#4a3626', { rough: 0.9 }), s * 0.1, 0.2, 0));
    const b = mesh(box(0.15, 0.1, 0.24), boot, s * 0.1, 0.05, 0.04); body.add(b);
    body.add(mesh(sphere(0.075, 10, 8), boot, s * 0.1, 0.07, 0.13));
  }
  const belly = mesh(sphere(0.27, 18, 14), denim, 0, 0.5, 0.01); belly.scale.set(1, 0.92, 0.9); body.add(belly);
  body.add(mesh(capsule(0.2, 0.14), shirt, 0, 0.72, -0.01));
  body.add(mesh(box(0.26, 0.2, 0.05), denim, 0, 0.66, 0.2)); // overall bib
  for (const s of [-1, 1]) {
    const strap = mesh(box(0.05, 0.3, 0.03), denim, s * 0.1, 0.76, 0.16); strap.rotation.x = -0.25; body.add(strap);
    body.add(mesh(sphere(0.022, 8, 6), brass, s * 0.1, 0.73, 0.235));
  }
  body.add(mesh(box(0.11, 0.07, 0.02), mat('#2d5285', { rough: 0.85 }), 0, 0.63, 0.228)); // bib pocket
  body.add(mesh(cyl(0.006, 0.006, 0.12, 5), mat('#f2c14e', { rough: 0.6 }), 0.03, 0.68, 0.235)); // pencil
  const belt = mesh(new THREE.TorusGeometry(0.255, 0.035, 6, 22), leather, 0, 0.47, 0.01); belt.rotation.x = Math.PI / 2; body.add(belt);
  body.add(mesh(box(0.07, 0.06, 0.02), brass, 0, 0.47, 0.265)); // buckle
  body.add(mesh(box(0.09, 0.11, 0.07), leather, 0.2, 0.43, 0.12)); // tool pouch
  const hammer = new THREE.Group();
  hammer.add(mesh(cyl(0.012, 0.012, 0.22, 6), mat('#8a5a2a', { rough: 0.7 }), 0, -0.06, 0));
  hammer.add(mesh(box(0.11, 0.04, 0.04), mat('#8f979e', { rough: 0.4, metal: 0.8 }), 0, 0.05, 0));
  hammer.position.set(-0.25, 0.38, 0.05); hammer.rotation.z = 0.25; body.add(hammer);

  // ---------------------------------------------------------------- head (origin at the neck)
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.84, 0);
  const hr = 0.19, cy = 0.15;
  head.add(mesh(cyl(0.08, 0.09, 0.08, 10), skin, 0, 0.01, 0));
  head.add(mesh(sphere(hr, 20, 16), skin, 0, cy, 0));
  for (const s of [-1, 1]) head.add(mesh(sphere(0.045, 8, 6), skin, s * hr * 0.98, cy, -0.01)); // ears
  head.add(mesh(sphere(0.058, 12, 10), mat('#ec987c', { rough: 0.6 }), 0, cy - 0.01, hr * 0.98)); // nose
  const eyeM = mat('#120c0a', { rough: 0.3 });
  const shine = mat('#ffffff', { rough: 0.2, emissive: '#ffffff', ei: 0.5 });
  for (const s of [-1, 1]) {
    head.add(mesh(sphere(0.024, 8, 6), eyeM, s * 0.075, cy + 0.045, hr * 0.9));
    head.add(mesh(sphere(0.008, 6, 4), shine, s * 0.075 + 0.008, cy + 0.055, hr * 0.96));
    const brow = mesh(box(0.07, 0.016, 0.02), beardDark, s * 0.075, cy + 0.09, hr * 0.88); brow.rotation.z = s * -0.18; head.add(brow);
    head.add(mesh(sphere(0.035, 8, 6), mat('#f2a08a', { rough: 0.8 }), s * 0.11, cy - 0.005, hr * 0.8)); // cheeks
  }
  // the beard: a big ginger cone with a braid and brass beads
  const bd = mesh(new THREE.ConeGeometry(0.17, 0.36, 14), beard, 0, cy - 0.16, 0.09); bd.rotation.x = Math.PI + 0.32; head.add(bd);
  const bdb = mesh(sphere(0.15, 14, 10), beard, 0, cy - 0.06, 0.07); bdb.scale.set(1.1, 0.75, 0.75); head.add(bdb);
  head.add(mesh(sphere(0.036, 8, 6), beardDark, 0, cy - 0.34, 0.2));
  head.add(mesh(sphere(0.026, 8, 6), brass, 0, cy - 0.38, 0.215));
  head.add(mesh(sphere(0.028, 8, 6), beardDark, 0, cy - 0.42, 0.225));
  for (const s of [-1, 1]) { const m = mesh(sphere(0.055, 10, 8), mat('#c65e1c', { rough: 0.9 }), s * 0.045, cy - 0.045, hr * 0.92); m.scale.set(1.2, 0.55, 0.7); head.add(m); }
  // hard hat with a lamp + specs pushed up on it
  const dome = mesh(new THREE.SphereGeometry(hr * 1.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, cy + 0.07, -0.005); head.add(dome);
  head.add(mesh(cyl(hr * 1.42, hr * 1.42, 0.025, 22), hat, 0, cy + 0.07, 0.01));
  head.add(mesh(box(0.05, 0.035, hr * 2.15), mat('#f0b02c', { rough: 0.5 }), 0, cy + 0.07 + hr * 0.98, -0.005));
  const lampHousing = mesh(cyl(0.042, 0.048, 0.05, 12), brass, 0, cy + 0.17, hr * 0.98); lampHousing.rotation.x = Math.PI / 2; head.add(lampHousing);
  head.add(mesh(new THREE.CircleGeometry(0.036, 14), mat('#fff3c4', { rough: 0.2, emissive: '#ffe08a', ei: 1.4, name: 'Emissive_Lamp' }), 0, cy + 0.17, hr * 0.98 + 0.027));
  for (const s of [-1, 1]) {
    const ring = mesh(new THREE.TorusGeometry(0.034, 0.007, 6, 14), brass, s * 0.07, cy + 0.12, hr * 0.98); ring.rotation.x = -0.5; head.add(ring);
  }

  // ---------------------------------------------------------------- arms (origins at the shoulders; the character's right arm is −X)
  const arm = (side) => {
    const g = new THREE.Group(); g.name = side < 0 ? 'arm_r' : 'arm_l';
    g.position.set(side * 0.25, 0.78, 0);
    g.add(mesh(sphere(0.075, 10, 8), shirt, 0, -0.01, 0));
    g.add(mesh(capsule(0.065, 0.2), shirt, 0, -0.15, 0));
    g.add(mesh(sphere(0.062, 10, 8), skin, 0, -0.32, 0.01));
    g.userData.handY = -0.32;
    return g;
  };
  const arm_l = arm(1), arm_r = arm(-1);
  arm_l.rotation.z = 0.12; arm_r.rotation.z = -0.12;
  // clipboard in the left hand
  const clip = new THREE.Group();
  clip.add(mesh(box(0.17, 0.23, 0.012), mat('#8a5a2a', { rough: 0.7 })));
  clip.add(mesh(box(0.145, 0.19, 0.004), mat('#f4ecda', { rough: 0.95 }), 0, -0.01, 0.008));
  clip.add(mesh(box(0.06, 0.025, 0.02), brass, 0, 0.11, 0.01));
  for (let i = 0; i < 4; i++) clip.add(mesh(box(0.1, 0.006, 0.002), dark, -0.01, 0.05 - i * 0.035, 0.011));
  clip.position.set(-0.04, -0.33, 0.1); clip.rotation.set(-0.5, 0.35, 0.1);
  arm_l.add(clip);

  return { body, head, arm_l, arm_r, height: 1.27 };
}

export function createPipNpc(ctx) {
  const def = buildPip();
  const root = new THREE.Group(); root.name = 'foreman-pip';
  const model = new THREE.Group(); model.name = 'npc_pip';
  model.add(def.body, def.head, def.arm_l, def.arm_r);
  root.add(model);
  const shadows = !!ctx.quality?.tier?.shadows;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = true; } });
  ctx.scene.add(root);

  const parts = {}, base = {};
  function bind() {
    for (const n of JOINTS) {
      const p = model.getObjectByName(n);
      parts[n] = p || null;
      if (p) base[n] = { rx: p.rotation.x, ry: p.rotation.y, rz: p.rotation.z, py: p.position.y, sy: p.scale.y };
    }
    root.traverse((o) => { if (o.isMesh) { o.castShadow = shadows && !/glow/.test(o.name); o.receiveShadow = true; } });
  }
  try { collapseJoints(model, JOINTS, { dispose: true }); } catch (err) { console.warn('[tutorial] pip bake failed', err); }
  bind();
  try {
    ctx.assets?.swapIn?.('npc_pip', model)?.then?.((ok) => {
      if (!ok) return;
      try { collapseJoints(model, JOINTS); } catch (err) { console.warn('[tutorial] pip bake failed', err); }
      bind();
    })?.catch?.(() => {});
  } catch { /* procedural Larry stays */ }

  // ------------------------------------------------------------------ placement per zone
  let zone = null;
  let faceYaw = 0;
  function place(z) {
    zone = z;
    const spot = PIP_SPOTS[z];
    root.visible = !!spot;
    if (!spot) return;
    root.position.set(spot.x, 0, spot.z);
    faceYaw = Math.atan2(spot.face.x - spot.x, spot.face.z - spot.z);
    root.rotation.y = faceYaw;
    bodyYaw = 0;
  }

  // ------------------------------------------------------------------ animation
  const phase = Math.random() * 10;
  let yaw = 0, pitch = 0, bodyYaw = 0;
  let gest = null;           // { kind, t, dur, yaw }
  let idleT = 3, idleAnim = 0, idleKind = 0;
  let talkOn = false, talkAmt = 0;
  const tmp = new THREE.Vector3();
  const eye = new THREE.Vector3();

  function gesture(kind, dur, extra) { gest = { kind, t: 0, dur, ...extra }; }
  const wave = () => gesture('wave', 1.8);
  const cheer = () => gesture('cheer', 1.6);
  /** Point toward a world position (turns toward it, arm out). */
  function point(x, z) {
    const a = Math.atan2(x - root.position.x, z - root.position.z) - root.rotation.y;
    gesture('point', 2.4, { yaw: Math.atan2(Math.sin(a), Math.cos(a)) });
  }

  function update(dt, t) {
    const cur = ctx.zones?.current ?? 'mine';
    if (cur !== zone) place(cur);
    if (!root.visible) return;
    const T = t + phase;
    // look at the player when close (head first, then he turns his whole body a bit)
    let ty = Math.sin(T * 0.21) * 0.3, tp = 0, near = false;
    if (ctx.player?.getEyePosition) {
      ctx.player.getEyePosition(eye);
      tmp.copy(eye);
      root.worldToLocal(tmp);
      const dist = Math.hypot(tmp.x, tmp.z);
      if (dist < 9) {
        near = true;
        ty = Math.max(-2.2, Math.min(2.2, Math.atan2(tmp.x, tmp.z)));
        tp = Math.max(-0.4, Math.min(0.45, Math.atan2(tmp.y - 1.0, Math.max(0.6, dist))));
      }
    }
    let wantBody = near ? ty * 0.65 : 0;
    if (gest?.kind === 'point') wantBody = gest.yaw * 0.8;
    const k = 1 - Math.exp(-dt * 4);
    bodyYaw += (wantBody - bodyYaw) * k * 0.55;
    const headWant = Math.max(-1.0, Math.min(1.0, (gest?.kind === 'point' ? gest.yaw : ty) - bodyYaw));
    yaw += (headWant - yaw) * k;
    pitch += (tp - pitch) * k;
    model.rotation.y = bodyYaw;

    const { body, head, arm_l, arm_r } = parts;
    const br = Math.sin(T * 1.6);
    if (body && base.body) body.scale.y = base.body.sy * (1 + br * 0.01);
    talkAmt += ((talkOn ? 1 : 0) - talkAmt) * Math.min(1, dt * 3);
    if (head && base.head) {
      head.position.y = base.head.py + br * 0.006;
      head.rotation.y = base.head.ry + yaw;
      head.rotation.x = base.head.rx - pitch * 0.8 + Math.sin(T * 0.5) * 0.03 + talkAmt * Math.sin(T * 7) * 0.05;
      head.rotation.z = base.head.rz + Math.sin(T * 0.37) * 0.05;
    }
    // idle personality: check the clipboard / stroke the beard
    idleT -= dt;
    if (idleT <= 0 && !gest) { idleAnim = 1; idleKind = (idleKind + 1) % 2; idleT = 5 + Math.random() * 5; }
    if (idleAnim > 0) idleAnim = Math.max(0, idleAnim - dt / 2.4);
    const ia = idleAnim > 0 ? Math.sin((1 - idleAnim) * Math.PI) : 0;
    let lx = Math.sin(T * 0.9) * 0.05, lz = 0, rx = Math.sin(T * 0.9 + 1) * 0.05, rz = 0;
    if (idleKind === 0) { lx += -0.9 * ia; lz += 0.2 * ia; }                       // clipboard up
    else { rx += -1.9 * ia; rz += 0.55 * ia + Math.sin(T * 8) * 0.08 * ia; }        // beard stroke
    if (talkAmt > 0.01) { rx += -0.6 * talkAmt * (0.6 + 0.4 * Math.sin(T * 3.6)); rz += -0.2 * talkAmt; }
    let hop = 0;
    if (gest) {
      gest.t += dt;
      const p = gest.t / gest.dur;
      if (p >= 1) gest = null;
      else {
        const env = Math.sin(Math.min(1, p) * Math.PI);
        if (gest.kind === 'wave') { rx = -2.7 * env; rz = -0.5 * env + Math.sin(gest.t * 12) * 0.3 * env; }
        else if (gest.kind === 'cheer') { rx = -2.8 * env; lx = -2.6 * env; rz = -0.4 * env; lz = 0.4 * env; hop = Math.abs(Math.sin(gest.t * 8)) * 0.08 * env; }
        else if (gest.kind === 'point') { rx = -1.55 * Math.min(1, env * 1.6); rz = -0.1; }
      }
    }
    if (arm_l && base.arm_l) { arm_l.rotation.x = base.arm_l.rx + lx; arm_l.rotation.z = base.arm_l.rz + lz; }
    if (arm_r && base.arm_r) { arm_r.rotation.x = base.arm_r.rx + rx; arm_r.rotation.z = base.arm_r.rz + rz; }
    model.position.y = hop;
  }

  place(ctx.zones?.current ?? 'mine');
  return {
    root, model, parts, update, wave, cheer, point,
    talking(on) { talkOn = !!on; },
    position: (z = zone) => PIP_SPOTS[z] || null,
  };
}
