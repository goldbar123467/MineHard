// BEDROCK VAULT — auto-miner 3D models + animation. OWNER: agent 5.
//
//   ctx.machineModels.create(type, level) → {
//     object3D,        // origin at pad center on the floor; FRONT faces local +Z (toward the rock) — see docs/MODELS.md
//     toolHeight,      // local y (m) of the tool axis; machines.js aims a horizontal line at the rock from this height
//     update(dt, { progress, active, target }),
//                      // progress 0..1 through the current cycle — damage lands when progress wraps 1 → 0
//                      // active   false when there is no damageable rock (idle / spin down)
//                      // target   world-space Vector3 on the rock surface this machine hits (reach/aim/beam end)
//     strike(),        // called the instant a hit lands (impact flash, steam puff, recoil)
//     setLevel(level), // visual upgrade (L2 reinforced, L3 glowing accents)
//   }
// machines.js (agent 4) positions object3D on the pad and sets rotation.y = atan2(-x, -z) so local +Z faces the rock axis.
//
// Part groups follow docs/MODELS.md and are swappable: piston_base/piston_head, drill_base/drill_bit,
// laser_base/laser_head. The shaft between base and tool is procedural and telescopes so the tool always reaches
// `target` (the rock shrinks every layer). Strike flashes, drill heat and the laser's impact glow borrow lights from
// ctx.fx's fixed pool (fx.requestLight / fx.flashLight) so the scene's light count never changes.

import * as THREE from 'three';
import { M } from './mats.js';
import { merge } from './props.js';
import { hazardTexture, softSprite } from './tex.js';
import { volumeMaterial } from './shaders.js';
import { spring, smoothDamp, damp, noise1, ease as motionEase } from '../core/motion.js';
import { buildCrusher, buildSifter, buildResonator, buildBlaster, buildMagnet } from './machineModels2.js';

const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const STYLE = {
  piston: { paint: '#a8541f', accent: '#ffb347', toolHeight: 1.0 },
  drill: { paint: '#24578f', accent: '#5ad1ff', toolHeight: 0.95 },
  laser: { paint: '#4a2266', accent: '#ff4ae0', toolHeight: 1.25 },
  crusher: { paint: '#c98f2a', accent: '#ffd25e', toolHeight: 0.85 },
  sifter: { paint: '#3f8f86', accent: '#9fefff', toolHeight: 0.45 },
  resonator: { paint: '#6b4a2c', accent: '#7fffd0', toolHeight: 1.0 },
  blaster: { paint: '#5a3a22', accent: '#ff6a3d', toolHeight: 0.9 },
  magnet: { paint: '#3f6f8f', accent: '#6fd0ff', toolHeight: 1.1 },
};
const geo = new Map();
function G(key, fn) { if (!geo.has(key)) geo.set(key, fn()); return geo.get(key); }
const paints = {};
function paint(type) {
  if (!paints[type]) { const t = M.iron(); paints[type] = new THREE.MeshStandardMaterial({ name: `Paint_${type}`, color: STYLE[type].paint, metalness: 0.45, roughness: 0.5, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) }); }
  return paints[type];
}
let hazardMat = null;
function hazard() { return hazardMat || (hazardMat = new THREE.MeshStandardMaterial({ name: 'HazardPlate', map: hazardTexture(), roughness: 0.6, metalness: 0.3 })); }
function mesh(g, m, cast = true) { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; return x; }
/** Unit cylinder along +Z from z=0 to z=1 (scale.z = length). */
function zCyl(r, segs = 14) { const c = new THREE.CylinderGeometry(r, r, 1, segs, 1, false); c.rotateX(Math.PI / 2); c.translate(0, 0, 0.5); return c; }
const ease = { outCubic: (t) => 1 - Math.pow(1 - t, 3), inCubic: (t) => t * t * t, smooth: (t) => t * t * (3 - 2 * t) };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const fxv = new THREE.Vector3(), fxd = new THREE.Vector3();   // scratch for fx/light calls (they copy what they get)

// ------------------------------------------------------------------------------------------------ piston
function buildPiston(I) {
  const p = paint('piston');
  const base = new THREE.Group(); base.name = 'piston_base';
  base.add(mesh(G('pi-skid', () => merge([
    [new THREE.BoxGeometry(1.2, 0.12, 1.3), T(0, 0.06, 0)],
    [new THREE.BoxGeometry(0.12, 0.1, 1.3), T(-0.5, 0.17, 0)], [new THREE.BoxGeometry(0.12, 0.1, 1.3), T(0.5, 0.17, 0)],
  ])), M.darkIron()));
  base.add(mesh(G('pi-boiler', () => merge([
    [new THREE.CylinderGeometry(0.34, 0.36, 1.0, 20), T(0, 0.72, -0.32)],
    [new THREE.SphereGeometry(0.34, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), T(0, 1.22, -0.32)],
  ])), p));
  base.add(mesh(G('pi-brass', () => merge([
    ...[0.32, 0.72, 1.12].map((y) => [new THREE.TorusGeometry(0.355, 0.018, 6, 24), T(0, y, -0.32, Math.PI / 2)]),
    [new THREE.CylinderGeometry(0.21, 0.21, 0.08, 18), T(0, 1.0, 0.52, Math.PI / 2)], // cylinder front cap
    [new THREE.CylinderGeometry(0.21, 0.21, 0.08, 18), T(0, 1.0, -0.12, Math.PI / 2)], // back cap
    [new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), T(0, 1.55, -0.32)], // whistle pipe
    [new THREE.ConeGeometry(0.06, 0.1, 10), T(0, 1.83, -0.32)],
    [new THREE.TorusGeometry(0.11, 0.015, 6, 16), T(0.37, 0.75, -0.32, 0, Math.PI / 2, 0)], // valve wheel
    [new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14), T(-0.36, 0.95, -0.2, 0, 0, Math.PI / 2)], // gauge rim
  ])), M.brass()));
  base.add(mesh(G('pi-cyl', () => merge([
    [new THREE.CylinderGeometry(0.19, 0.19, 0.58, 18), T(0, 1.0, 0.2, Math.PI / 2)],
    [new THREE.BoxGeometry(0.5, 0.75, 0.12), T(0, 0.5, 0.05)], [new THREE.BoxGeometry(0.5, 0.75, 0.12), T(0, 0.5, 0.38)], // cradle plates
    [new THREE.TorusGeometry(0.2, 0.03, 8, 12, Math.PI / 2), T(0, 1.0, -0.2, 0, Math.PI / 2, 0)],
    [new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), T(0.16, 1.15, -0.05, Math.PI / 2.4)],
  ])), M.darkIron()));
  base.add(mesh(G('pi-hz', () => merge([[new THREE.BoxGeometry(1.21, 0.1, 0.1), T(0, 0.08, 0.61)]])), hazard(), false));
  const gaugeFace = new THREE.Mesh(G('pi-gauge', () => { const c = new THREE.CircleGeometry(0.05, 14); c.rotateY(-Math.PI / 2); c.translate(-0.39, 0.95, -0.2); return c; }), I.glowMat(1.2));
  base.add(gaugeFace);
  // level parts
  const lv2 = new THREE.Group(); lv2.add(mesh(G('pi-l2', () => merge([
    [new THREE.BoxGeometry(0.06, 0.5, 0.9), T(-0.62, 0.45, 0)], [new THREE.BoxGeometry(0.06, 0.5, 0.9), T(0.62, 0.45, 0)],
    [new THREE.TorusGeometry(0.205, 0.025, 6, 20), T(0, 1.0, 0.12)], [new THREE.TorusGeometry(0.205, 0.025, 6, 20), T(0, 1.0, 0.32)],
  ])), M.steel()));
  const lv3 = new THREE.Group(); lv3.add(mesh(G('pi-l3', () => merge([
    [new THREE.BoxGeometry(0.02, 0.06, 0.8), T(-0.655, 0.55, 0)], [new THREE.BoxGeometry(0.02, 0.06, 0.8), T(0.655, 0.55, 0)],
    [new THREE.TorusGeometry(0.36, 0.012, 6, 24), T(0, 0.92, -0.32, Math.PI / 2)],
  ])), I.accentMat, false));
  // shaft (3 telescoping stages) + head
  const shaft = new THREE.Group();
  const s1 = mesh(G('pi-s1', () => zCyl(0.11)), M.darkIron()); const s2 = mesh(G('pi-s2', () => zCyl(0.08)), M.steel()); const s3 = mesh(G('pi-s3', () => zCyl(0.06)), M.chrome());
  shaft.add(s1, s2, s3);
  shaft.position.set(0, 1.0, 0.56);
  const head = new THREE.Group(); head.name = 'piston_head';
  head.add(mesh(G('pi-head', () => merge([
    [new THREE.BoxGeometry(0.42, 0.42, 0.34), T(0, 0, 0.19)],
    [new THREE.CylinderGeometry(0.13, 0.15, 0.06, 14), T(0, 0, 0.03, Math.PI / 2)],
  ])), M.darkIron()));
  head.add(mesh(G('pi-face', () => merge([[new THREE.BoxGeometry(0.48, 0.48, 0.09), T(0, 0, 0.405)]])), M.steel()));
  const headGlow = mesh(G('pi-hglow', () => merge([[new THREE.BoxGeometry(0.43, 0.05, 0.3), T(0, 0.16, 0.19)], [new THREE.BoxGeometry(0.43, 0.05, 0.3), T(0, -0.16, 0.19)]])), I.accentMat, false);
  lv3.add(headGlow); // reparented in update
  const root = new THREE.Group();
  root.add(base, lv2, lv3, shaft, head);
  head.position.set(0, 1.0, 1.4);
  let z = 1.4, kick = 0, steamT = 0;
  // ---- Blender v2 rig (piston_base.glb): flywheel + crosshead + connecting rod driven by ONE master angle, exact
  // crank-slider geometry (see .claude/skills/bedrock-polish §3); level parts lv2..lv5 shown by level
  const CRANK = { fy: 0.62, fz: -0.12, r: 0.12, y: 1.0, rod: 0.5, cx: 0.6 };
  const pinY = (phi) => CRANK.fy - CRANK.r * Math.sin(phi);
  const pinZ = (phi) => CRANK.fz + CRANK.r * Math.cos(phi);
  const crossZ = (phi) => { const dy = CRANK.y - pinY(phi); return pinZ(phi) + Math.sqrt(Math.max(0, CRANK.rod * CRANK.rod - dy * dy)); };
  // where the crosshead is furthest forward (= the ram fully out) and its travel range
  let phiStrike = 0, zMax = -1e9, zMin = 1e9;
  for (let i = 0; i < 360; i++) { const ph = (i / 360) * Math.PI * 2, zc = crossZ(ph); if (zc > zMax) { zMax = zc; phiStrike = ph; } if (zc < zMin) zMin = zc; }
  let rig = null, level = 1;
  function findRig() {
    const fw = base.getObjectByName('flywheel');
    if (!fw) return null;
    const r = { fw, ch: base.getObjectByName('crosshead'), cr: base.getObjectByName('conrod'), lv: [2, 3, 4, 5].map((k) => base.getObjectByName(`lv${k}`)) };
    lv2.visible = lv3.visible = false;      // the GLB brings its own level parts
    headGlow.visible = false;
    applyLevel(r);
    return r;
  }
  function applyLevel(r) { if (r) r.lv.forEach((o, i) => { if (o) o.visible = level >= i + 2; }); }
  /** master angle θ (0 = ram fully out) from the cycle progress: recoil → slow retract → pressure creep → fast strike */
  function theta(p, active) {
    if (!active) return Math.PI;
    if (p < 0.08) return ease.outCubic(p / 0.08) * 0.5;
    if (p < 0.7) return 0.5 + (Math.PI - 0.5) * ease.smooth((p - 0.08) / 0.62);
    if (p < 0.92) return Math.PI + 0.35 * ((p - 0.7) / 0.22);
    return Math.PI + 0.35 + (Math.PI - 0.35) * ease.inCubic((p - 0.92) / 0.08);
  }
  return {
    root, base, head, headName: 'piston_head', baseName: 'piston_base', lv2, lv3,
    setLevel(l) { level = l; if (rig) lv2.visible = lv3.visible = false; applyLevel(rig); },
    update(dt, { progress = 0, active, local, t }) {
      if (!rig) rig = findRig();
      const D = local ? local.z : 2.6;
      const contact = Math.max(1.3, D - 0.44);
      const rest = Math.max(0.95, contact - 0.8);
      const p = progress;
      let goal;
      if (rig) {
        // the crank decides where the ram is: s = how far out (0 rest … 1 contact), straight from the geometry
        const phi = phiStrike + theta(p, active);
        const zc = crossZ(phi);
        const s = (zc - zMin) / Math.max(1e-4, zMax - zMin);
        goal = rest + (contact - rest) * s;
        rig.fw.rotation.x = phi;
        if (rig.ch) rig.ch.position.z = zc;
        if (rig.cr) {
          const py = pinY(phi), pz = pinZ(phi);
          rig.cr.position.set(CRANK.cx, py, pz);
          rig.cr.rotation.set(Math.atan2(-(CRANK.y - py), zc - pz), 0, 0);
        }
        if (active && p > 0.7 && p < 0.92) goal += Math.sin(t * 70) * 0.004 * ((p - 0.7) / 0.22); // pressure shiver
      } else if (!active) goal = rest;
      else if (p < 0.08) goal = contact - ease.outCubic(p / 0.08) * 0.14;
      else if (p < 0.7) goal = THREE.MathUtils.lerp(contact - 0.14, rest, ease.smooth((p - 0.08) / 0.62));
      else if (p < 0.92) goal = rest + Math.sin(t * 70) * 0.006 * ((p - 0.7) / 0.22);
      else goal = THREE.MathUtils.lerp(rest, contact, ease.inCubic((p - 0.92) / 0.08));
      z = active ? goal : z + (goal - z) * Math.min(1, dt * 3);
      head.position.z = z;
      if (local) head.position.y = THREE.MathUtils.clamp(local.y, 0.6, 1.6);
      // telescoping shaft from the cylinder (z 0.56) to the head's back face
      const len = Math.max(0.05, z - 0.56);
      const a = Math.min(0.4, len), s2s = a * 0.6, s2l = Math.max(0.01, (len - s2s) * 0.62), s3s = s2s + s2l * 0.75;
      s1.scale.z = a; s2.position.z = s2s; s2.scale.z = s2l; s3.position.z = s3s; s3.scale.z = Math.max(0.01, len - s3s);
      shaft.position.y = head.position.y;
      headGlow.position.copy(head.position);
      // recoil
      kick = Math.max(0, kick - dt * 5);
      base.position.z = -kick * 0.05; base.rotation.x = -kick * 0.03;
      lv2.position.z = lv3.position.z = base.position.z;
      // pressure build-up: chimney + whistle puffs
      if (active && p > 0.72 && p < 0.92) { steamT -= dt; if (steamT <= 0) { steamT = 0.12; I.fx('puff', new THREE.Vector3(rig ? -0.1 : 0.2, rig ? 1.72 : 1.88, -0.42), { color: '#cfd6dc', count: 1, speed: 0.6, size: 0.18, life: 0.9 }); } }
    },
    strike() {
      kick = 1;
      I.fx('puff', new THREE.Vector3(0.22, 1.0, 0.25), { color: '#d8dde2', count: 5, speed: 1.4, size: 0.32, life: 1.1, dir: new THREE.Vector3(1, 0.4, 0) });
      I.fx('puff', new THREE.Vector3(-0.22, 1.0, 0.25), { color: '#d8dde2', count: 5, speed: 1.4, size: 0.32, life: 1.1, dir: new THREE.Vector3(-1, 0.4, 0) });
      I.flash(new THREE.Vector3(0, head.position.y, head.position.z + 0.5), '#ffd9a0', 14, 0.16);
      I.accentPulse(1);
      I.shake?.(0.028, 0.2);
    },
  };
}

// ------------------------------------------------------------------------------------------------ drill
function drillBitGeometry() {
  // spiral flutes around a cone, along +Z (back at z=0, tip at z=0.9)
  const L = 0.9;
  const core = new THREE.ConeGeometry(0.2, L * 0.98, 16, 1, false); core.rotateX(Math.PI / 2); core.translate(0, 0, L * 0.49);
  const parts = [[core]];
  for (const off of [0, Math.PI]) {
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const u = i / 80; const r = 0.27 * (1 - u) + 0.02; const a = off + u * Math.PI * 7;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, u * L * 0.95));
    }
    parts.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.032, 6, false)]);
  }
  return merge(parts);
}
function buildDrill(I) {
  const p = paint('drill');
  const base = new THREE.Group(); base.name = 'drill_base';
  base.add(mesh(G('dr-tracks', () => {
    const parts = [];
    for (const sx of [-1, 1]) {
      const tr = new THREE.CapsuleGeometry(0.14, 0.95, 4, 10); tr.rotateX(Math.PI / 2); tr.scale(0.9, 1, 1); tr.translate(sx * 0.46, 0.15, 0);
      parts.push([tr]);
    }
    return merge(parts);
  }), M.rubber()));
  base.add(mesh(G('dr-wheels', () => merge([-1, 1].flatMap((sx) => [-0.4, 0, 0.4].map((z) => [new THREE.CylinderGeometry(0.1, 0.1, 0.22, 12), T(sx * 0.46, 0.15, z, 0, 0, Math.PI / 2)])))), M.darkIron(), false));
  base.add(mesh(G('dr-body', () => merge([
    [new THREE.BoxGeometry(0.78, 0.5, 0.86), T(0, 0.55, -0.12)],
    [new THREE.BoxGeometry(0.6, 0.18, 0.6), T(0, 0.88, -0.2)],
    [new THREE.CylinderGeometry(0.26, 0.26, 0.36, 18), T(0, 0.95, 0.2, Math.PI / 2)], // gearbox
  ])), p));
  base.add(mesh(G('dr-iron', () => merge([
    ...[-0.2, -0.1, 0, 0.1].map((z) => [new THREE.BoxGeometry(0.62, 0.06, 0.03), T(0, 1.0, z - 0.2)]), // fins
    [new THREE.CylinderGeometry(0.05, 0.05, 0.6, 10), T(0.3, 1.05, -0.5)], // exhaust
    [new THREE.CylinderGeometry(0.07, 0.05, 0.08, 10), T(0.3, 1.38, -0.5)],
    [new THREE.BoxGeometry(0.06, 0.4, 0.06), T(-0.3, 0.75, 0.25, -0.5, 0, 0)], [new THREE.BoxGeometry(0.06, 0.4, 0.06), T(0.3, 0.75, 0.25, -0.5, 0, 0)], // hydraulic struts
    [new THREE.TorusGeometry(0.27, 0.03, 6, 24), T(0, 0.95, 0.38)],
  ])), M.darkIron()));
  base.add(mesh(G('dr-hz', () => merge([[new THREE.BoxGeometry(0.8, 0.12, 0.02), T(0, 0.38, 0.32)]])), hazard(), false));
  const gear = mesh(G('dr-gear', () => { const parts = [[new THREE.CylinderGeometry(0.18, 0.18, 0.06, 16), T(0, 0, 0, Math.PI / 2)]]; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; parts.push([new THREE.BoxGeometry(0.05, 0.05, 0.06), T(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0, 0, 0, a)]); } return merge(parts); }), M.brass(), false);
  gear.position.set(-0.4, 0.95, 0.15); gear.rotation.y = Math.PI / 2;
  base.add(gear);
  const lv2 = new THREE.Group(); lv2.add(mesh(G('dr-l2', () => merge([
    [new THREE.BoxGeometry(0.05, 0.36, 0.7), T(-0.415, 0.58, -0.1)], [new THREE.BoxGeometry(0.05, 0.36, 0.7), T(0.415, 0.58, -0.1)],
    [new THREE.BoxGeometry(0.82, 0.04, 0.3), T(0, 0.82, 0.15)],
  ])), M.steel()));
  const lv3 = new THREE.Group(); lv3.add(mesh(G('dr-l3', () => merge([
    [new THREE.BoxGeometry(0.02, 0.05, 0.75), T(-0.445, 0.62, -0.1)], [new THREE.BoxGeometry(0.02, 0.05, 0.75), T(0.445, 0.62, -0.1)],
    [new THREE.TorusGeometry(0.27, 0.012, 6, 24), T(0, 0.95, 0.025)],
  ])), I.accentMat, false));
  // telescoping shaft: dark outer sleeve + chrome inner rod with a brass key stripe (the stripe makes the spin readable)
  const shaft = new THREE.Group();
  const s1 = mesh(G('dr-s1b', () => zCyl(0.07)), M.darkIron());
  const spinRod = new THREE.Group();
  const s2 = mesh(G('dr-s2b', () => zCyl(0.05)), M.chrome());
  const key = mesh(G('dr-key', () => { const b = new THREE.BoxGeometry(0.022, 0.014, 1); b.translate(0, 0.05, 0.5); return b; }), M.brass(), false);
  const collars = mesh(G('dr-colb', () => merge([0.15, 0.45, 0.75].map((z) => [new THREE.TorusGeometry(0.058, 0.012, 6, 14), T(0, 0, z)]))), M.brass(), false);
  spinRod.add(s2, key, collars);
  shaft.add(s1, spinRod);
  shaft.position.set(0, 0.95, 0.4);
  const head = new THREE.Group(); head.name = 'drill_bit';
  const bitMat = M.steel().clone(); bitMat.emissive = new THREE.Color('#ff4a10'); bitMat.emissiveIntensity = 0; bitMat.color.set('#9aa0a8');
  const bit = mesh(G('dr-bit', drillBitGeometry), bitMat);
  const collar = mesh(G('dr-bcol', () => merge([[new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14), T(0, 0, 0.0, Math.PI / 2)]])), M.darkIron());
  const spinner = new THREE.Group(); spinner.add(bit, collar);
  head.add(spinner);
  const root = new THREE.Group();
  root.add(base, lv2, lv3, shaft, head);
  head.position.set(0, 0.95, 1.3);

  // ---- ONE master: the spin speed ω (a spring — quick spool-up with a little overshoot, slow coast-down to a lazy
  // idle). Its angle turns the bit, the gear train (exact 2:1 mesh), the fan, the governor; the governor's spread and
  // the tach needle follow ω through their own bouncy springs (secondary motion); exhaust puffs + the rain-cap rattle,
  // chips/sparks and coolant mist fire on phase events of the same angle (see .claude/skills/bedrock-polish §3).
  const W_MAX = 30, W_IDLE = 2.2;
  const spin = { x: 0, v: 0 }, gov = { x: 0, v: 0 }, ndl = { x: 2.09, v: 0 }, feed = { x: 1.3, v: 0 }, flap = { x: 0, v: 0 };
  let angle = 0, heat = 0, kick = 0, rig = null, level = 1, heatMats = null, lastHead = null, lastBase = null;
  let nextPuff = 0, nextChip = 0, nextMist = 0;
  function findRig() {
    const g = base.getObjectByName('gear');
    if (!g || g === gear) return null;
    const r = {
      gear: g, pin: base.getObjectByName('pinion'), fan: base.getObjectByName('fan'), gov: base.getObjectByName('governor'),
      ga: base.getObjectByName('gova'), gb: base.getObjectByName('govb'), needle: base.getObjectByName('needle'),
      flap: base.getObjectByName('flap'), lv: [2, 3, 4, 5].map((k) => base.getObjectByName(`lv${k}`)),
    };
    if (r.ga) r.ga.rotation.order = 'YXZ';
    if (r.gb) r.gb.rotation.order = 'YXZ';
    lv2.visible = lv3.visible = false;     // the GLB brings its own level parts
    shaft.position.z = NOSE;
    applyLevel(r);
    return r;
  }
  const NOSE = 0.6;                         // v2 gearbox nose (drill_base.glb)
  function applyLevel(r) { if (r) r.lv.forEach((o, i) => { if (o) o.visible = level >= i + 2; }); }
  /** the GLB bit's carbide tip glows with heat: one material clone per drill so drills heat up independently */
  function findHeat() {
    const out = [];
    head.traverse((o) => {
      if (!o.isMesh || o.material?.name !== 'Emissive_Heat') return;
      if (!o.userData.ownHeat) { o.material = o.material.clone(); o.material.emissive.set('#ff5a1a'); o.userData.ownHeat = true; }
      out.push(o.material);
    });
    return out;
  }
  return {
    root, base, head, headName: 'drill_bit', baseName: 'drill_base', lv2, lv3,
    setLevel(l) { level = l; if (rig) lv2.visible = lv3.visible = false; applyLevel(rig); },
    update(dt, { progress = 0, active, local, t }) {
      if (!rig && base.children[0] !== lastBase) { lastBase = base.children[0]; rig = findRig(); }
      if (head.children[0] !== lastHead) { lastHead = head.children[0]; heatMats = findHeat(); }
      const D = local ? local.z : 2.5;
      // master speed: fast attack, slow release, never backwards
      if (active) spring(spin, W_MAX, 9, 0.55, dt); else spring(spin, W_IDLE, 1.4, 1, dt);
      if (spin.x < 0) { spin.x = 0; spin.v = 0; }
      const w = spin.x, wn = clamp01(w / W_MAX);
      angle += w * dt;
      const spinObj = head.children.length === 1 && head.children[0] === spinner ? spinner : head.children[0];
      if (spinObj) spinObj.rotation.z = angle;
      spinRod.rotation.z = angle;
      // heat: builds slowly while cutting, cools a little faster
      heat = damp(heat, active ? 1 : 0, active ? 0.4 : 0.6, dt);
      kick = Math.max(0, kick - dt * 6);
      const glow = heat * (1.3 + 0.25 * noise1(t * 7)) + kick * 1.2;
      bitMat.emissiveIntensity = glow * 0.45;
      if (heatMats) for (let i = 0; i < heatMats.length; i++) heatMats[i].emissiveIntensity = glow;
      // feed the bit into the rock (critically damped), axial chatter from the master angle (2 flutes → 2 per rev)
      const press = active ? 0.06 + 0.03 * (1 - progress) : -0.25;
      const goalZ = Math.max(1.0, D - 0.9 + press);
      smoothDamp(feed, goalZ, active ? 0.12 : 0.7, dt);
      head.position.z = feed.x + Math.sin(angle * 2) * 0.004 * wn * (active ? 1 : 0.25) - kick * 0.035;
      head.position.y = (local ? THREE.MathUtils.clamp(local.y, 0.6, 1.5) : 0.95) + noise1(t * 41 + 3) * 0.0025 * wn;
      head.position.x = noise1(t * 47) * 0.0025 * wn;
      // telescoping shaft from the nose to the bit's back
      const len = Math.max(0.05, head.position.z - shaft.position.z);
      s1.scale.z = Math.min(len, 0.3); s2.scale.z = key.scale.z = len; collars.scale.z = len;
      shaft.position.y = head.position.y;
      // engine rumble on the chassis
      base.position.y = noise1(t * 33) * 0.0018 * wn;
      base.position.x = noise1(t * 29 + 7) * 0.0015 * wn;
      if (rig) {
        rig.gear.rotation.x = angle * 0.5;                // big gear at half the bit speed …
        if (rig.pin) rig.pin.rotation.x = -angle;         // … pinion 16:8 → twice the gear, the other way
        if (rig.fan) rig.fan.rotation.z = -angle * 1.6;
        const gy = angle * 0.35;
        if (rig.gov) rig.gov.rotation.y = gy;
        spring(gov, 0.85 * wn * wn, 30, 0.32, dt);        // flyballs swing out with speed (and bob)
        if (rig.ga) rig.ga.rotation.set(0, gy, gov.x);
        if (rig.gb) rig.gb.rotation.set(0, gy, -gov.x);
        spring(ndl, 2.09 - 4.18 * wn + (active ? noise1(t * 9) * 0.06 : 0), 70, 0.38, dt);   // clockwise as seen from +X
        if (rig.needle) rig.needle.rotation.x = ndl.x;
        // exhaust: a puff every 3 motor turns (motor = 1.6 × bit); each one pops the rain cap, which rattles shut
        const motor = angle * 1.6;
        if (motor >= nextPuff) {
          if (nextPuff > 0 && wn > 0.05) {          // (an idling engine still puffs now and then)
            I.fx('puff', fxv.set(0.24, 1.6, -0.42), { color: '#8d8781', count: 1, speed: 0.5 + wn * 0.6, size: 0.1 + 0.08 * wn, life: 0.9 });
            flap.v += 5 + 7 * wn;
          }
          nextPuff = (Math.floor(motor / (Math.PI * 6)) + 1) * Math.PI * 6;
        }
        spring(flap, 0, 160, 0.25, dt);
        if (flap.x < 0) { flap.x = 0; flap.v = -flap.v * 0.35; }
        if (rig.flap) rig.flap.rotation.x = -Math.min(1.1, flap.x);
        // coolant mist at the nozzle (level 3+) while cutting hot
        if (level >= 3 && active && heat > 0.25 && angle >= nextMist) {
          I.fx('puff', fxv.set(0.1, 1.04, 0.7), { color: '#d8eef2', count: 1, speed: 0.9, size: 0.07, life: 0.5, dir: fxd.set(-0.4, -0.3, 1) });
          nextMist = angle + Math.PI * 1.5;
        } else if (angle > nextMist + Math.PI * 3) nextMist = angle;
      }
      // chips + sparks: every quarter turn of the bit while it bites
      if (active && wn > 0.4) {
        if (angle >= nextChip) {
          I.fx('spark', fxv.set(0, head.position.y, head.position.z + 0.9), { color: '#ffb35a', count: 2, speed: 3.5, size: 0.02, life: 0.35, dir: fxd.set(0, 0.4, -1) });
          nextChip = angle + Math.PI / 2;
        }
        I.light(fxv.set(0, head.position.y + 0.1, head.position.z + 0.6), '#ff9a40', 3 + heat * 4 + kick * 6);
      } else nextChip = angle;
    },
    strike() {
      kick = 1;
      spin.v -= 14;                                       // the bit bites and bogs down: needle dips, flyballs drop
      I.fx('chip', fxv.set(0, head.position.y, head.position.z + 0.92), { count: 3, speed: 2.5, size: 0.05, life: 0.8, dir: fxd.set(0, 0.6, -1) });
      I.accentPulse(0.4);
      I.shake?.(0.012, 0.14);
    },
  };
}
// ------------------------------------------------------------------------------------------------ laser
function buildLaser(I) {
  const p = paint('laser');
  const base = new THREE.Group(); base.name = 'laser_base';
  base.add(mesh(G('la-ped', () => merge([
    [new THREE.CylinderGeometry(0.46, 0.5, 0.22, 8), T(0, 0.11, 0)],
    [new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), T(0, 1.06, 0)],
    ...[0, 1, 2].map((i) => [new THREE.BoxGeometry(0.05, 0.75, 0.08), T(Math.cos(i * 2.094) * 0.31, 0.6, Math.sin(i * 2.094) * 0.31, 0, -i * 2.094, 0)]),
  ])), M.darkIron()));
  base.add(mesh(G('la-col', () => merge([
    [new THREE.CylinderGeometry(0.2, 0.28, 0.82, 8), T(0, 0.62, 0)],
    [new THREE.CylinderGeometry(0.3, 0.3, 0.06, 8), T(0, 0.36, 0)],
  ])), p));
  base.add(mesh(G('la-fins', () => merge([0.55, 0.66, 0.77, 0.88].map((y) => [new THREE.CylinderGeometry(0.27, 0.27, 0.025, 12), T(0, y, 0)]))), M.steel(), false));
  // power cells (glass tubes with glowing cores)
  const cellMat = I.glowMat(2.2);
  base.add(mesh(G('la-cells', () => merge([0, 1, 2].map((i) => [new THREE.CylinderGeometry(0.035, 0.035, 0.5, 10), T(Math.cos(i * 2.094 + 1.047) * 0.36, 0.58, Math.sin(i * 2.094 + 1.047) * 0.36)]))), cellMat, false));
  base.add(mesh(G('la-yoke', () => merge([
    [new THREE.BoxGeometry(0.06, 0.34, 0.16), T(-0.24, 1.2, 0)], [new THREE.BoxGeometry(0.06, 0.34, 0.16), T(0.24, 1.2, 0)],
    [new THREE.BoxGeometry(0.54, 0.06, 0.18), T(0, 1.06, 0)],
  ])), M.darkIron()));
  const lv2 = new THREE.Group(); lv2.add(mesh(G('la-l2', () => merge([0, 1, 2, 3].map((i) => [new THREE.BoxGeometry(0.26, 0.3, 0.04), T(Math.cos(i * 1.5708 + 0.785) * 0.33, 0.25, Math.sin(i * 1.5708 + 0.785) * 0.33, 0, -(i * 1.5708 + 0.785) + Math.PI / 2, 0)]))), M.steel()));
  const lv3 = new THREE.Group(); lv3.add(mesh(G('la-l3', () => merge([[new THREE.TorusGeometry(0.29, 0.014, 6, 24), T(0, 0.36, 0, Math.PI / 2)], [new THREE.TorusGeometry(0.47, 0.014, 6, 24), T(0, 0.225, 0, Math.PI / 2)]])), I.accentMat, false));
  const head = new THREE.Group(); head.name = 'laser_head';
  head.position.set(0, 1.25, 0);
  head.add(mesh(G('la-house', () => merge([
    [new THREE.BoxGeometry(0.4, 0.3, 0.46), T(0, 0, -0.02)],
    ...[-0.1, 0, 0.1].map((y) => [new THREE.BoxGeometry(0.46, 0.025, 0.3), T(0, y, -0.06)]),
  ])), p));
  head.add(mesh(G('la-barrel', () => merge([
    [new THREE.CylinderGeometry(0.075, 0.09, 0.62, 14), T(0, 0, 0.5, Math.PI / 2)],
    ...[0.3, 0.45, 0.6].map((z) => [new THREE.TorusGeometry(0.09, 0.016, 6, 14), T(0, 0, z)]),
    [new THREE.CylinderGeometry(0.1, 0.075, 0.08, 14), T(0, 0, 0.82, Math.PI / 2)],
    [new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), T(-0.24, 0, 0, 0, 0, Math.PI / 2)], [new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), T(0.24, 0, 0, 0, 0, Math.PI / 2)],
  ])), M.darkIron()));
  const lensMat = I.glowMat(2.5);
  head.add(mesh(G('la-lens', () => { const c = new THREE.CircleGeometry(0.06, 14); c.translate(0, 0, 0.865); return c; }), lensMat, false));
  const headAccent = mesh(G('la-hacc', () => merge([[new THREE.BoxGeometry(0.41, 0.02, 0.2), T(0, 0.155, 0)], [new THREE.BoxGeometry(0.02, 0.2, 0.47), T(0.205, 0, -0.02)], [new THREE.BoxGeometry(0.02, 0.2, 0.47), T(-0.205, 0, -0.02)]])), I.accentMat, false);
  lv3.add(headAccent);
  // beam: core + glow + haze, along +Y of the beam group (unit height, scaled to length)
  const beam = new THREE.Group();
  const beamGeo = G('la-beamGeo', () => { const c = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true); c.translate(0, 0.5, 0); return c; });
  const coreMat = volumeMaterial({ color: '#ffe6ff', intensity: 4, top: 1, bottom: 1, streaks: 0.4 });
  const glowM = volumeMaterial({ color: STYLE.laser.accent, intensity: 1.6, top: 1, bottom: 1, streaks: 0.8 });
  const hazeM = volumeMaterial({ color: STYLE.laser.accent, intensity: 0.35, top: 1, bottom: 1, streaks: 1 });
  const bCore = new THREE.Mesh(beamGeo, coreMat), bGlow = new THREE.Mesh(beamGeo, glowM), bHaze = new THREE.Mesh(beamGeo, hazeM);
  bCore.scale.set(0.014, 1, 0.014); bGlow.scale.set(0.05, 1, 0.05); bHaze.scale.set(0.13, 1, 0.13);
  for (const b of [bCore, bGlow, bHaze]) { b.renderOrder = 7; b.frustumCulled = false; }
  beam.add(bHaze, bGlow, bCore);
  beam.visible = false;
  const spotMat = new THREE.SpriteMaterial({ map: softSprite('glow'), color: new THREE.Color(STYLE.laser.accent).multiplyScalar(3), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true });
  const spotCoreMat = new THREE.SpriteMaterial({ map: softSprite('glow'), color: new THREE.Color('#fff2e0').multiplyScalar(4), blending: THREE.AdditiveBlending, depthWrite: false });
  const spot = new THREE.Sprite(spotMat), spotCore = new THREE.Sprite(spotCoreMat);
  spot.visible = spotCore.visible = false;
  spot.renderOrder = spotCore.renderOrder = 8;
  const root = new THREE.Group();
  root.add(base, lv2, lv3, head, beam, spot, spotCore);
  const tmp = new THREE.Vector3(), tip = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3(), end = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);

  // ---- ONE master: the charge c (0..1). Starting up, it climbs over ~1.1 s (rings spin up, the meter fills, the lever
  // is pulled, the glow builds); at c = 1 the beam IGNITES (flash, kick, spark burst — a phase event), then cuts
  // continuously with a sweep, heat building into periodic vent breaths; stopping, it drains in ~0.35 s and the
  // rings coast down. Aim follows through critically damped springs (see .claude/skills/bedrock-polish §1, §3).
  const yawS = { x: 0, v: 0 }, pitchS = { x: 0.12, v: 0 }, ringS = { x: 0.6, v: 0 }, leverS = { x: 0.25, v: 0 };
  let charge = 0, fired = false, sparkT = 0, pulse = 0, ringAng = 0, heat = 0, nextZap = 0;
  let rig = null, headRig = null, level = 1, lastBase = null, lastHead = null;
  /** per-instance clones of the GLB glow materials, so each laser charges on its own */
  function ownGlow(root_, names) {
    const out = [];
    root_.traverse((o) => {
      if (!o.isMesh || !names.includes(o.material?.name)) return;
      if (!o.userData.ownGlow) { o.material = o.material.clone(); o.userData.ownGlow = true; o.material.userData.base = o.material.emissiveIntensity; }
      if (!out.includes(o.material)) out.push(o.material);
    });
    return out;
  }
  function findRig() {
    const yoke = base.getObjectByName('yoke');
    if (!yoke) return null;
    const r = {
      yoke, ringA: base.getObjectByName('ring_a'), ringB: base.getObjectByName('ring_b'), meter: base.getObjectByName('meter'),
      lever: base.getObjectByName('lever'), lv: [2, 3, 4, 5].map((k) => base.getObjectByName(`lv${k}`)),
      energy: ownGlow(base, ['Emissive_Energy']),
    };
    if (r.ringB) r.ringB.rotation.order = 'YXZ';
    lv2.visible = lv3.visible = false;      // the GLB brings its own level parts
    applyLevel(r);
    return r;
  }
  function findHeadRig() {
    const coils = head.getObjectByName('coils');
    if (!coils) return null;
    return { coils, energy: ownGlow(head, ['Emissive_Energy']), lens: ownGlow(head, ['Emissive_Lens']) };
  }
  function applyLevel(r) { if (r) r.lv.forEach((o, i) => { if (o) o.visible = level >= i + 2; }); }
  return {
    root, base, head, headName: 'laser_head', baseName: 'laser_base', lv2, lv3,
    setLevel(l) { level = l; if (rig) lv2.visible = lv3.visible = false; applyLevel(rig); },
    update(dt, { active, local, t }) {
      if (!rig && base.children[0] !== lastBase) { lastBase = base.children[0]; rig = findRig(); }
      if (head.children[0] !== lastHead) { lastHead = head.children[0]; headRig = findHeadRig(); }
      // charge timeline
      if (active) charge = Math.min(1, charge + dt / 1.1); else charge = Math.max(0, charge - dt / 0.35);
      const cVis = ease.smooth(charge);
      if (active && !fired && charge >= 1) {       // ignition: the one big moment
        fired = true; pulse = 1.4;
        I.flash(fxv.set(0, 1.25, 0.95), STYLE.laser.accent, 18, 0.22);
        I.fx('spark', fxv.set(0, 1.25, 0.9), { color: '#ffb0f0', count: 8, speed: 2.6, size: 0.025, life: 0.45, dir: fxd.set(0, 0.3, 1) });
        I.accentPulse(1);
        I.shake?.(0.014, 0.16);
      }
      if (charge < 0.5) fired = false;
      const on = fired && active;
      // aim with a slow cutting sweep across the surface
      if (local) {
        aim.copy(local);
        aim.x += Math.sin(t * 1.3) * 0.28 + Math.sin(t * 3.1) * 0.05;
        aim.y += Math.sin(t * 0.9 + 1) * 0.16;
        aim.z -= Math.abs(Math.sin(t * 1.3)) * 0.05; // stay on the (round) surface while sweeping
      } else aim.set(Math.sin(t * 0.4) * 0.6, 1.1, 2.5);
      tmp.copy(aim).sub(head.position);
      const gy = active ? Math.atan2(tmp.x, tmp.z) : Math.sin(t * 0.35) * 0.5;
      const gp = active ? -Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)) : 0.12 + Math.sin(t * 0.5) * 0.05;
      smoothDamp(yawS, gy, active ? 0.09 : 0.9, dt);
      smoothDamp(pitchS, gp, active ? 0.09 : 0.9, dt);
      head.rotation.set(pitchS.x, yawS.x, 0, 'YXZ');
      // charge-driven rig: gimbal rings, coil cage, meter, lever, glows
      spring(ringS, on ? 16 : active ? 2 + 12 * cVis : 0.6, 6, 0.9, dt);
      ringAng += ringS.x * dt;
      pulse = Math.max(0, pulse - dt * 4);
      const flick = on ? 0.86 + 0.14 * noise1(t * 23) + pulse * 0.4 : 1;
      if (rig) {
        rig.yoke.rotation.y = yawS.x;
        if (rig.ringA) rig.ringA.rotation.y = ringAng;
        if (rig.ringB) rig.ringB.rotation.set(Math.sin(t * 1.3) * 0.4 * cVis, -ringAng * 1.37, 0);
        if (rig.meter) rig.meter.scale.y = Math.max(0.03, cVis * (on ? 0.94 + 0.06 * noise1(t * 17) : 1));
        spring(leverS, active ? -0.6 : 0.25, 140, 0.32, dt);
        if (rig.lever) rig.lever.rotation.x = leverS.x;
        const e = 0.35 + 1.5 * cVis * flick;
        for (let i = 0; i < rig.energy.length; i++) rig.energy[i].emissiveIntensity = e;
        // Tesla spire (level 4+): a zap from its ball every ring turn while charging or cutting
        if (level >= 4 && active && ringAng >= nextZap) {
          I.fx('spark', fxv.set(0, 1.1, -0.43), { color: '#ffc8f6', count: 2, speed: 1.6, size: 0.018, life: 0.25, dir: fxd.set(0, 1, 0) });
          nextZap = ringAng + Math.PI * 2;
        } else if (!active) nextZap = ringAng;
      }
      if (headRig) {
        headRig.coils.rotation.z = ringAng * 1.8;
        const e = 0.3 + 1.7 * cVis * flick;
        for (let i = 0; i < headRig.energy.length; i++) headRig.energy[i].emissiveIntensity = e;
        for (let i = 0; i < headRig.lens.length; i++) headRig.lens[i].emissiveIntensity = 0.8 + 3 * cVis * flick;
      }
      lensMat.emissiveIntensity = 1 + charge * 4 * flick;
      cellMat.emissiveIntensity = 0.8 + charge * (1.6 + 0.6 * Math.sin(t * 9));
      // heat → vent breaths from the rear heat sink (a phase event of the heat cycle)
      if (on) {
        heat += dt / 3.2;
        if (heat >= 1) {
          heat = 0.25;
          head.updateMatrix();
          I.fx('puff', fxv.set(0, 0, -0.32).applyMatrix4(head.matrix), { color: '#e6d8ec', count: 3, speed: 0.7, size: 0.16, life: 0.9, dir: fxd.set(0, 0.6, -1) });
        }
      } else heat = Math.max(0, heat - dt * 0.5);
      beam.visible = spot.visible = spotCore.visible = on;
      if (!on) return;
      head.updateMatrix();
      tip.set(0, 0, 0.87).applyMatrix4(head.matrix);
      // beam end = where the head is actually pointing, at the aim distance
      dir.copy(FWD).applyQuaternion(head.quaternion);
      const L = Math.max(0.3, tmp.copy(aim).sub(tip).length());
      end.copy(tip).addScaledVector(dir, L);
      beam.position.copy(tip);
      beam.quaternion.setFromUnitVectors(UP, dir);
      const w = flick;
      beam.scale.set(w, L, w);
      coreMat.uniforms.uIntensity.value = 4; glowM.uniforms.uIntensity.value = 1.4 * flick; hazeM.uniforms.uIntensity.value = 0.2;
      coreMat.uniforms.uTime.value = glowM.uniforms.uTime.value = hazeM.uniforms.uTime.value = t;
      spot.position.copy(end).addScaledVector(dir, -0.06); spotCore.position.copy(spot.position);
      spot.scale.setScalar((0.7 + 0.25 * Math.sin(t * 37)) * (1 + pulse * 0.3));
      spotCore.scale.setScalar(0.25 + 0.08 * Math.sin(t * 53));
      I.light(tmp.copy(end).addScaledVector(dir, -0.35), STYLE.laser.accent, 7 * flick);
      sparkT -= dt;
      if (sparkT <= 0) { sparkT = 0.06; I.fx('spark', end, { color: '#ffb0f0', count: 2, speed: 3, size: 0.02, life: 0.4, dir: fxd.copy(dir).negate() }); }
    },
    strike() { pulse = Math.max(pulse, 0.6); I.accentPulse(0.25); },
  };
}

// ------------------------------------------------------------------------------------------------ module
const shakeTmp = new THREE.Vector3();
export function create(ctx) {
  function makeInstance(type, level) {
    const style = STYLE[type] || STYLE.piston;
    const object3D = new THREE.Group(); object3D.name = `machine-${type}`;
    const accentMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Accent', color: '#000000', emissive: style.accent, emissiveIntensity: 2.2, roughness: 0.6 });
    const glowMats = [];
    const local = new THREE.Vector3();
    let accentPulse = 0;
    const I = {
      accentMat,
      glowMat(intensity) { const m = new THREE.MeshStandardMaterial({ name: 'Emissive_Glow', color: '#000000', emissive: style.accent, emissiveIntensity: intensity, roughness: 0.5 }); glowMats.push(m); return m; },
      fx(kind, localPos, opts = {}) {
        const fx = ctx.fx; if (!fx?.burst || prewarming) return;
        const pos = object3D.localToWorld(localPos.clone());
        const dir = opts.dir ? opts.dir.clone().transformDirection(object3D.matrixWorld) : new THREE.Vector3(0, 1, 0);
        try { fx.burst({ position: pos, normal: dir, color: opts.color || style.accent, count: opts.count ?? 4, speed: opts.speed ?? 2, size: opts.size ?? 0.05, gravity: kind === 'puff' ? -0.4 : 9, life: opts.life ?? 0.6, kind }); } catch { /* fx optional */ }
      },
      light(localPos, color, intensity) { if (intensity > 0.05 && !prewarming) ctx.fx?.requestLight?.(object3D.localToWorld(localPos.clone()), color, intensity); },
      flash(localPos, color, intensity, dur) { if (!prewarming) ctx.fx?.flashLight?.(object3D.localToWorld(localPos.clone()), color, intensity, dur); },
      accentPulse(k) { accentPulse = Math.max(accentPulse, k); },
      sound(name, localPos, opts = {}) { if (!prewarming) try { ctx.audio?.play?.(name, { ...opts, pos: object3D.localToWorld(localPos.clone()) }); } catch { /* audio optional */ } },
      /** camera shake on a strike, fading with distance (none past 7 m, none with reduce motion) */
      shake(amount, dur) {
        if (prewarming || ctx.state?.settings?.reduceMotion || (ctx.zones?.current ?? 'mine') !== 'mine') return;
        const cam = ctx.camera?.position; if (!cam) return;
        const d = object3D.getWorldPosition(shakeTmp).distanceTo(cam);
        if (d < 7) ctx.player?.shake?.(amount * (1 - d / 7), dur);
      },
    };
    const H = { THREE, M, mesh, G, T, paint, merge, zCyl, ease: motionEase, clamp01, spring, smoothDamp, damp, noise1, fxv, fxd };
    const parts = type === 'drill' ? buildDrill(I) : type === 'laser' ? buildLaser(I) : type === 'crusher' ? buildCrusher(I, H)
      : type === 'sifter' ? buildSifter(I, H) : type === 'resonator' ? buildResonator(I, H) : type === 'blaster' ? buildBlaster(I, H) : type === 'magnet' ? buildMagnet(I, H) : buildPiston(I);
    object3D.add(parts.root);
    // contact shadow
    const sh = new THREE.Mesh(G('blob', () => { const p = new THREE.PlaneGeometry(1.7, 1.7); p.rotateX(-Math.PI / 2); p.translate(0, 0.125, 0); return p; }),
      G('blobMat', () => new THREE.MeshBasicMaterial({ map: softSprite('shadow'), transparent: true, depthWrite: false, opacity: 0.7 })));
    sh.renderOrder = -1;
    object3D.add(sh);
    try { ctx.assets?.swapIn?.(parts.baseName, parts.base)?.catch?.(() => {}); if (parts.headName) ctx.assets?.swapIn?.(parts.headName, parts.head)?.catch?.(() => {}); } catch { /* optional */ }

    let lv = 1, upFlash = 0;
    function setLevel(l) {
      const prev = lv;
      lv = Math.max(1, Math.min(5, l | 0 || 1));
      parts.lv2.visible = lv >= 2;
      parts.lv3.visible = lv >= 3;
      parts.setLevel?.(lv);
      // GLB parts: scale Emissive_* materials with the level
      parts.base.traverse((o) => { if (o.isMesh && o.material?.name?.startsWith?.('Emissive_') && o.material.userData.bvBase == null) o.material.userData.bvBase = o.material.emissiveIntensity; });
      if (lv > prev) upFlash = 1;
    }
    setLevel(level);
    const t0 = Math.random() * 10;
    let time = t0;
    return {
      object3D,
      toolHeight: style.toolHeight,
      update(dt, { progress = 0, active = false, target = null } = {}) {
        time += dt;
        object3D.updateMatrixWorld(true);
        let loc = null;
        if (target && target.isVector3) { local.copy(target); object3D.worldToLocal(local); loc = local; if (!(loc.z > 0.8 && loc.z < 8)) loc = null; }
        accentPulse = Math.max(0, accentPulse - dt * 3);
        upFlash = Math.max(0, upFlash - dt * 0.8);
        const lvBoost = lv >= 3 ? 1.4 : 1;
        accentMat.emissiveIntensity = (2 + 0.5 * Math.sin(time * 2.4)) * lvBoost * (active ? 1 : 0.55) + accentPulse * 2.5 + upFlash * 4;
        for (const m of glowMats) m.emissiveIntensity = Math.max(m.emissiveIntensity * 0.9, (active ? 1.4 : 0.6) + accentPulse * 1.5);
        if (upFlash > 0) I.light(new THREE.Vector3(0, 1.2, 0.3), style.accent, upFlash * 18);
        try { parts.update(dt, { progress, active, local: loc, t: time }); } catch (e) { if (!this._warned) { this._warned = true; console.warn('[machineModels] update failed', e); } }
      },
      strike() { try { parts.strike(); } catch { /* visual only */ } },
      gemFound() { try { parts.gemFound?.(); } catch { /* visual only */ } },
      echo() { try { parts.echo?.(); } catch { /* visual only */ } },
      setLevel,
      get level() { return lv; },
    };
  }

  /** Pre-compile every machine's shader programs against the real scene lights, so placing the first
   *  machine of a type doesn't hitch. Runs once after all modules exist. */
  let prewarming = false;
  function start() {
    prewarming = true;
    try {
      const temp = new THREE.Scene();
      for (const type of ['piston', 'drill', 'laser', 'crusher', 'sifter', 'resonator', 'blaster', 'magnet']) {
        const m = makeInstance(type, 3);
        m.update(0.016, { progress: 0.5, active: true, target: new THREE.Vector3(0, 1, 2.5) });
        temp.add(m.object3D);
      }
      // compile EVERY part, including the ones that only show mid-cycle (a blast charge, its wire, a fuse spark)
      temp.traverse((o) => { o.visible = true; });
      const compile = () => {
        if (ctx.precompile) { ctx.precompile(temp, ctx.scene); return; }
        const r = ctx.renderer;
        if (r.extensions?.has?.('KHR_parallel_shader_compile') && r.compileAsync) r.compileAsync(temp, ctx.camera, ctx.scene).catch(() => {});
        else r.compile(temp, ctx.camera, ctx.scene);
      };
      compile();
      // again once the Blender GLBs have replaced the procedural parts (their baked / emissive materials are new)
      Promise.resolve(ctx.assets?.settled?.()).then(() => { prewarming = true; try { compile(); } finally { prewarming = false; } }).catch(() => {});
    } catch (e) { console.warn('[machineModels] prewarm failed', e); }
    prewarming = false;
  }

  return { create: makeInstance, start };
}
