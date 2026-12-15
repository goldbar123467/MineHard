// BEDROCK VAULT — the specialist auto-miners: Rock Crusher, Gem Sifter, Sonic Resonator. OWNER: lead.
// Same contract as machineModels.js builders: build*(I, H) → { root, base, head, headName, baseName, lv2, lv3, setLevel,
// update(dt, { progress, active, local, t }), strike() }. H = shared helpers handed over by machineModels.js (no
// circular import). Each machine has a small procedural fallback (safe mode / before the GLB lands) and a rig that
// takes over when the Blender GLB brings its named moving parts. Motion follows .claude/skills/bedrock-polish:
// one master value per machine, springs / smoothDamp, phase-event effects, zero allocations per frame.
//
//   crusher_base (+ crusher_head): `flywheel` (X axis) · `cleats` (conveyor cleats, slide along BELT) · `pile`
//     (ore heap in the rear bin, origin at its floor) · lv2..lv5;  head: `roll_l` / `roll_r` (Y axis, spiked rollers)
//   sifter_base (+ sifter_head): `sieve` (shakes along X) · `cam` (eccentric wheel, Z axis) · lv2..lv5;  head = rake
//   resonator_base (no head): `striker` (hinge, X axis) · `tine_l` / `tine_r` (fork tines, Z axis at their root) ·
//     `needle` (meter, X axis) · lv2..lv5; sound rings are procedural.

const ARM_Z = 0.58;                      // where the crusher / sifter arms leave the body (local z)
// conveyor on crusher_base: from the hopper lip (front) up to the bin (back); cleats repeat every CLEAT m
const BELT = { from: [-0.36, 0.62, 0.46], to: [-0.36, 1.06, -0.4] };
const CLEAT = 0.13;

function applyLevels(r, level) { if (r?.lv) r.lv.forEach((o, i) => { if (o) o.visible = level >= i + 2; }); }
function levelParts(base) { return [2, 3, 4, 5].map((k) => base.getObjectByName(`lv${k}`)); }

// ------------------------------------------------------------------------------------------------ Rock Crusher
export function buildCrusher(I, H) {
  const { THREE, M, mesh, G, T, paint, merge, spring, smoothDamp, noise1, clamp01, fxv, fxd } = H;
  const p = paint('crusher');
  const base = new THREE.Group(); base.name = 'crusher_base';
  base.add(mesh(G('cr-body', () => merge([
    [new THREE.BoxGeometry(1.05, 0.26, 1.2), T(0, 0.34, 0)],
    [new THREE.BoxGeometry(0.66, 0.55, 0.56), T(0.12, 0.74, -0.28)],
    [new THREE.BoxGeometry(0.5, 0.3, 0.4), T(0, 0.85, 0.4)],
  ])), p));
  base.add(mesh(G('cr-wheels', () => merge([-1, 1].flatMap((sx) => [-0.38, 0.38].map((z) => [new THREE.CylinderGeometry(0.2, 0.2, 0.16, 14), T(sx * 0.56, 0.2, z, 0, 0, Math.PI / 2)])))), M.rubber()));
  const lv2 = new THREE.Group(), lv3 = new THREE.Group();
  // telescoping arm: two beams + a hydraulic ram from the body to the jaw head
  const arm = new THREE.Group(); arm.position.set(0, 0.85, ARM_Z);
  const beams = mesh(G('cr-beams', () => { const b = new THREE.BoxGeometry(0.08, 0.08, 1); b.translate(0, 0, 0.5); return merge([[b, T(-0.15, 0, 0)], [b.clone(), T(0.15, 0, 0)]]); }), M.darkIron());
  const ram = mesh(G('cr-ram', () => H.zCyl(0.045)), M.chrome());
  ram.position.y = 0.09;
  arm.add(beams, ram);
  // head: jaw housing + two spiked rollers (replaced by crusher_head.glb)
  const head = new THREE.Group(); head.name = 'crusher_head';
  head.add(mesh(G('cr-house', () => merge([[new THREE.BoxGeometry(0.62, 0.36, 0.22), T(0, 0, 0.11)]])), p));
  const rollGeo = G('cr-roll', () => {
    const parts = [[new THREE.CylinderGeometry(0.13, 0.13, 0.42, 12)]];
    for (let k = 0; k < 8; k++) for (const y of [-0.12, 0, 0.12]) { const a = (k / 8) * Math.PI * 2 + y; const c = new THREE.ConeGeometry(0.035, 0.08, 5); c.rotateZ(-Math.PI / 2); parts.push([c, T(Math.cos(a) * 0.16, y, Math.sin(a) * 0.16, 0, -a, 0)]); }
    return merge(parts);
  });
  const rollL = mesh(rollGeo, M.steel()); rollL.position.set(-0.15, 0, 0.36); rollL.name = 'roll_l';
  const rollR = mesh(rollGeo, M.steel()); rollR.position.set(0.15, 0, 0.36); rollR.name = 'roll_r';
  head.add(rollL, rollR);
  head.position.set(0, 0.85, 1.4);
  const root = new THREE.Group();
  root.add(base, lv2, lv3, arm, head);

  const W = 9;
  const spin = { x: 0, v: 0 }, feed = { x: 1.4, v: 0 }, thrust = { x: 0, v: 0 }, pileS = { x: 0.15, v: 0 };
  const beltDir = new THREE.Vector3().fromArray(BELT.to).sub(new THREE.Vector3().fromArray(BELT.from)).normalize();
  let ang = 0, belt = 0, pile = 0.15, dumpT = 0, rig = null, hrig = null, level = 1, lastBase = null, lastHead = null;
  function findRig() {
    const fly = base.getObjectByName('flywheel');
    if (!fly) return null;
    lv2.visible = lv3.visible = false;
    const r = { fly, cleats: base.getObjectByName('cleats'), pile: base.getObjectByName('pile'), lv: levelParts(base) };
    if (r.cleats) r.cleats.userData.rest = r.cleats.position.clone();
    applyLevels(r, level);
    return r;
  }
  function findHead() {
    const l = head.getObjectByName('roll_l'), r = head.getObjectByName('roll_r');
    return l && r ? { l, r } : null;
  }
  return {
    root, base, head, headName: 'crusher_head', baseName: 'crusher_base', lv2, lv3,
    setLevel(l) { level = l; if (rig) lv2.visible = lv3.visible = false; applyLevels(rig, level); },
    update(dt, { active, local, t }) {
      if (!rig && base.children[0] !== lastBase) { lastBase = base.children[0]; rig = findRig(); }
      if (head.children[0] !== lastHead) { lastHead = head.children[0]; hrig = findHead(); }
      // master: roller speed (spring: heavy flywheel spool-up, slow coast)
      if (active) spring(spin, W, 5, 0.85, dt); else spring(spin, 0.8, 1.2, 1, dt);
      if (spin.x < 0) { spin.x = 0; spin.v = 0; }
      const wn = clamp01(spin.x / W);
      ang += spin.x * dt;
      const rl = hrig ? hrig.l : rollL, rr = hrig ? hrig.r : rollR;
      rl.rotation.y = ang; rr.rotation.y = -ang;
      // press the jaws onto the rock face; strikes kick the head forward (spring), rumble while chewing
      const D = local ? local.z : 2.4;
      const contact = Math.max(1.1, D - 0.5);
      smoothDamp(feed, active ? contact : contact - 0.35, active ? 0.3 : 0.9, dt);
      spring(thrust, 0, 140, 0.4, dt);
      head.position.z = feed.x + thrust.x;
      head.position.y = (local ? THREE.MathUtils.clamp(local.y, 0.55, 1.3) : 0.85) + noise1(t * 37) * 0.004 * wn;
      head.position.x = noise1(t * 31 + 5) * 0.005 * wn;
      const len = Math.max(0.05, head.position.z - ARM_Z);
      beams.scale.z = len; ram.scale.z = len * 0.92;
      arm.position.y = head.position.y;
      base.position.y = noise1(t * 23) * 0.002 * wn;
      if (rig) {
        rig.fly.rotation.x = -ang * 0.55;
        if (rig.cleats) {   // conveyor: the cleat row slides one spacing along the belt, then wraps — reads as endless
          belt = (belt + dt * 0.45 * wn) % CLEAT;
          rig.cleats.position.copy(rig.cleats.userData.rest).addScaledVector(beltDir, belt);
        }
        // the ore heap grows with every blow and gets tipped away when the bin is full
        if (dumpT > 0) { dumpT -= dt; if (dumpT <= 0) pile = 0.15; }
        smoothDamp(pileS, pile, 0.4, dt);
        if (rig.pile) rig.pile.scale.set(1, Math.max(0.05, pileS.x), 1);
      }
      if (active && wn > 0.3) I.light(fxv.set(0, head.position.y + 0.1, head.position.z + 0.5), '#ffcf7a', 2 + 2 * wn);
    },
    strike() {
      thrust.v += 2.2;
      spin.v -= 3;                                   // the bite bogs the rollers for a moment
      I.fx('chip', fxv.set(0, head.position.y, head.position.z + 0.5), { color: '#c9a27a', count: 5, speed: 2.6, size: 0.06, life: 0.9, dir: fxd.set(0, 0.8, -1) });
      I.fx('puff', fxv.set(0, head.position.y - 0.1, head.position.z + 0.45), { color: '#b8aa98', count: 3, speed: 0.8, size: 0.22, life: 1.0 });
      I.shake?.(0.022, 0.18);
      I.accentPulse(0.6);
      pile = Math.min(1, pile + 0.07);
      if (pile >= 1 && dumpT <= 0) dumpT = 1.2;
    },
  };
}

// ------------------------------------------------------------------------------------------------ Gem Sifter
export function buildSifter(I, H) {
  const { THREE, M, mesh, G, T, paint, merge, spring, smoothDamp, noise1, clamp01, ease, fxv, fxd } = H;
  const p = paint('sifter');
  const base = new THREE.Group(); base.name = 'sifter_base';
  base.add(mesh(G('si-body', () => merge([
    [new THREE.BoxGeometry(1.0, 0.5, 1.1), T(0, 0.25, -0.05)],
    [new THREE.BoxGeometry(0.9, 0.06, 0.8), T(0, 0.86, -0.1)],
  ])), p));
  base.add(mesh(G('si-legs', () => merge([-1, 1].flatMap((sx) => [-1, 1].map((sz) => [new THREE.BoxGeometry(0.06, 0.4, 0.06), T(sx * 0.42, 0.68, -0.1 + sz * 0.34)])))), M.timber()));
  const lv2 = new THREE.Group(), lv3 = new THREE.Group();
  const arm = new THREE.Group(); arm.position.set(0, 0.45, ARM_Z);
  const beam = mesh(G('si-beam', () => { const b = new THREE.BoxGeometry(0.07, 0.07, 1); b.translate(0, 0, 0.5); return b; }), M.timber());
  arm.add(beam);
  const head = new THREE.Group(); head.name = 'sifter_head';
  head.add(mesh(G('si-rake', () => merge([
    [new THREE.BoxGeometry(0.6, 0.06, 0.06), T(0, 0.06, 0.06)],
    ...[-0.24, -0.12, 0, 0.12, 0.24].map((x) => [new THREE.BoxGeometry(0.025, 0.16, 0.025), T(x, -0.02, 0.1, 0.35, 0, 0)]),
  ])), M.steel()));
  head.position.set(0, 0.45, 1.3);
  const root = new THREE.Group();
  root.add(base, lv2, lv3, arm, head);

  const shake = { x: 0, v: 0 }, reach = { x: 1.3, v: 0 };
  let camAng = 0, glint = 0, rig = null, level = 1, lastBase = null;
  function findRig() {
    const sieve = base.getObjectByName('sieve');
    if (!sieve) return null;
    lv2.visible = lv3.visible = false;
    const r = { sieve, cam: base.getObjectByName('cam'), lv: levelParts(base), jar: [] };
    sieve.userData.rest = sieve.position.x;
    base.traverse((o) => { if (o.isMesh && o.material?.name === 'Emissive_GemJar') { if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; } r.jar.push(o.material); } });
    applyLevels(r, level);
    return r;
  }
  return {
    root, base, head, headName: 'sifter_head', baseName: 'sifter_base', lv2, lv3,
    setLevel(l) { level = l; if (rig) lv2.visible = lv3.visible = false; applyLevels(rig, level); },
    /** a gem turned up in the sieve (machines.js forwards gem:found from this machine) */
    gemFound() { glint = 1; I.fx('spark', fxv.set(0, 1.0, -0.1), { color: '#9fefff', count: 10, speed: 1.6, size: 0.03, life: 0.8, dir: fxd.set(0, 1, 0) }); I.accentPulse(1); },
    update(dt, { progress = 0, active, local, t }) {
      if (!rig && base.children[0] !== lastBase) { lastBase = base.children[0]; rig = findRig(); }
      // master: the cycle progress. Rake out (0–0.45) → drag the rubble back (0.45–0.9) → tip it on the sieve (0.9–1)
      const D = local ? local.z : 2.4;
      const out = Math.max(1.1, D - 0.28), back = Math.max(0.9, out - 0.75);
      let goal;
      if (!active) goal = back;
      else if (progress < 0.45) goal = back + (out - back) * ease.smooth(progress / 0.45);
      else if (progress < 0.9) goal = out - (out - back) * ease.inCubic((progress - 0.45) / 0.45);
      else goal = back;
      smoothDamp(reach, goal, active ? 0.08 : 0.6, dt);
      head.position.z = reach.x;
      head.position.y = 0.45 + (active && progress < 0.45 ? 0.05 * Math.sin((progress / 0.45) * Math.PI) : 0);
      head.rotation.x = active && progress >= 0.45 && progress < 0.9 ? 0.25 : 0; // tines dig in while dragging
      beam.scale.z = Math.max(0.05, head.position.z - ARM_Z);
      arm.position.y = head.position.y;
      // sieve: an eccentric cam shakes it — harder right after the rubble lands
      spring(shake, active ? 0.35 : 0.05, 4, 1, dt);
      camAng += dt * (8 + 14 * shake.x);
      if (rig) {
        if (rig.cam) rig.cam.rotation.z = camAng;
        rig.sieve.position.x = rig.sieve.userData.rest + Math.sin(camAng) * 0.025 * shake.x;
        glint = Math.max(0, glint - dt * 0.8);
        for (const m of rig.jar) m.emissiveIntensity = 0.7 + 2.2 * glint + 0.15 * noise1(t * 3);
      }
    },
    strike() {
      shake.v += 2.5;
      I.fx('puff', fxv.set(0, 0.95, -0.1), { color: '#b8aa98', count: 3, speed: 0.5, size: 0.16, life: 0.9 });
      I.fx('chip', fxv.set(0, 0.5, head.position.z + 0.1), { color: '#a89480', count: 3, speed: 1.6, size: 0.04, life: 0.6, dir: fxd.set(0, 0.6, -1) });
    },
  };
}

// ------------------------------------------------------------------------------------------------ Sonic Resonator
export function buildResonator(I, H) {
  const { THREE, M, mesh, G, T, paint, merge, spring, noise1, clamp01, ease, fxv } = H;
  const p = paint('resonator');
  const base = new THREE.Group(); base.name = 'resonator_base';
  base.add(mesh(G('re-cab', () => merge([
    [new THREE.BoxGeometry(0.9, 0.62, 0.8), T(0, 0.31, -0.05)],
    [new THREE.CylinderGeometry(0.06, 0.08, 0.5, 10), T(0, 0.87, -0.1)],
  ])), p));
  const forkMat = M.brass();
  const fork = mesh(G('re-fork', () => merge([
    [new THREE.BoxGeometry(0.34, 0.08, 0.08), T(0, 1.14, -0.1)],
    [new THREE.BoxGeometry(0.07, 0.62, 0.07), T(-0.14, 1.47, -0.1)],
    [new THREE.BoxGeometry(0.07, 0.62, 0.07), T(0.14, 1.47, -0.1)],
  ])), forkMat);
  base.add(fork);
  base.add(mesh(G('re-horn', () => { const h = new THREE.CylinderGeometry(0.26, 0.05, 0.6, 18, 1, true); h.rotateX(Math.PI / 2); h.translate(0, 0.95, 0.42); return h; }), M.brass()));
  const lv2 = new THREE.Group(), lv3 = new THREE.Group();
  const head = new THREE.Group(); head.name = 'resonator_head';   // no head model: the sound is the tool
  // sound rings: a small pool of additive tori flying from the horn mouth to the rock
  const ringGeo = G('re-ring', () => new THREE.TorusGeometry(1, 0.03, 6, 40));
  const rings = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#7fffd0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.visible = false; m.renderOrder = 6; m.frustumCulled = false;
    rings.push({ m, t: 1 });
  }
  const root = new THREE.Group();
  root.add(base, lv2, lv3, head, ...rings.map((r) => r.m));
  const MOUTH = { y: 0.98, z: 0.76 };          // resonator_base.glb horn mouth

  const amp = { x: 0, v: 0 }, swing = { x: -0.2, v: 0 };
  let ringI = 0, rig = null, level = 1, lastBase = null, D = 2.4;
  function findRig() {
    const striker = base.getObjectByName('striker');
    if (!striker) return null;
    lv2.visible = lv3.visible = false;
    fork.visible = false;
    const r = { striker, tl: base.getObjectByName('tine_l'), tr: base.getObjectByName('tine_r'), needle: base.getObjectByName('needle'), lv: levelParts(base), glow: [] };
    base.traverse((o) => { if (o.isMesh && o.material?.name === 'Emissive_Sonic') { if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; } r.glow.push(o.material); } });
    applyLevels(r, level);
    return r;
  }
  return {
    root, base, head, headName: null, baseName: 'resonator_base', lv2, lv3,
    setLevel(l) { level = l; if (rig) lv2.visible = lv3.visible = false; applyLevels(rig, level); },
    update(dt, { progress = 0, active, local, t }) {
      if (!rig && base.children[0] !== lastBase) { lastBase = base.children[0]; rig = findRig(); }
      if (local) D = local.z;
      // master: the cycle. The felt striker draws back slowly (0–0.85) and swings into the fork (0.85–1);
      // the fork rings with a decaying amplitude after every blow (strike → amp kick)
      const back = -0.85;
      const goal = !active ? -0.25 : progress < 0.85 ? back * ease.inOutSine(progress / 0.85) : back * (1 - ease.inCubic((progress - 0.85) / 0.15));
      spring(swing, goal, active ? 260 : 40, active ? 0.9 : 1, dt);
      amp.x *= Math.exp(-dt * 2.4);
      const vib = Math.sin(t * Math.PI * 2 * 18) * amp.x;
      if (rig) {
        rig.striker.rotation.z = swing.x;          // hinge along Z: negative = drawn back off the right tine
        if (rig.tl) rig.tl.rotation.z = vib * 0.05;
        if (rig.tr) rig.tr.rotation.z = -vib * 0.05;
        if (rig.needle) rig.needle.rotation.z = 1.05 - 2.1 * clamp01(amp.x);   // seen from behind: sweeps left → right
        for (const m of rig.glow) m.emissiveIntensity = 0.5 + 2.5 * amp.x + 0.1 * noise1(t * 2);
      } else {
        fork.scale.x = 1 + vib * 0.04;
      }
      // rings fly to the rock face, widening and fading
      for (const r of rings) {
        if (r.t >= 1) { r.m.visible = false; continue; }
        r.t = Math.min(1, r.t + dt / 0.55);
        const k = ease.outCubic(r.t);
        r.m.visible = true;
        r.m.position.set(0, MOUTH.y + (1.0 - MOUTH.y) * k, MOUTH.z + (Math.max(MOUTH.z + 0.3, D - 0.1) - MOUTH.z) * k);
        r.m.scale.setScalar(0.2 + 0.75 * k);
        r.m.material.opacity = (1 - r.t) * 0.8;
      }
      if (amp.x > 0.05) I.light(fxv.set(0, MOUTH.y, MOUTH.z + 0.4), '#7fffd0', 5 * amp.x);
    },
    strike() {
      amp.x = Math.min(1.2, amp.x + 1);
      swing.v -= 2;                                  // the striker bounces off the fork
      const r = rings[ringI++ % rings.length];
      r.t = 0;
      I.accentPulse(0.8);
      I.shake?.(0.008, 0.25);
    },
  };
}

// ------------------------------------------------------------------------------------------------ Blast Rig
//   blaster_base (no head): `plunger` (detonator T-handle, lifts along +Y) · `reel` (cable reel, X axis) · lv2..lv5;
//   glow Emissive_Warn (red lamp). The charge on the rock, the firing wire and the fuse spark are procedural.
// One master: the cycle. A charge is set on the rock (0.08), the plunger is drawn up slowly (0.15–0.74) while the reel
// pays out wire, slammed down (0.74–0.8), the fuse spark races down the wire (0.8–0.98) with the lamp flashing — and
// the blow (strike) is the BOOM: the charge vanishes in dust, chips and a flash, the cart rocks back.
export function buildBlaster(I, H) {
  const { THREE, M, mesh, G, T, paint, merge, spring, clamp01, ease, fxv } = H;
  const p = paint('blaster');
  const base = new THREE.Group(); base.name = 'blaster_base';
  base.add(mesh(G('bl-cart', () => merge([
    [new THREE.BoxGeometry(0.86, 0.42, 0.94), T(0, 0.52, 0)],
    [new THREE.BoxGeometry(0.6, 0.3, 0.5), T(0, 0.86, -0.12)],
    [new THREE.BoxGeometry(0.3, 0.24, 0.22), T(0, 0.62, 0.42)],
  ])), p));
  const lv2 = new THREE.Group(), lv3 = new THREE.Group();
  const head = new THREE.Group(); head.name = 'blaster_head';
  // the charge: three red sticks bound with a band and a little fuse
  const stickMat = G('bl-stickMat', () => new THREE.MeshStandardMaterial({ name: 'Dynamite', color: '#c23a24', roughness: 0.7 }));
  const charge = new THREE.Group(); charge.name = 'blast-charge';
  charge.add(mesh(G('bl-sticks', () => merge([-0.045, 0, 0.045].map((x, i) => [new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8), T(x, (i - 1) * 0.004, 0)]))), stickMat, false));
  charge.add(mesh(G('bl-band', () => new THREE.CylinderGeometry(0.085, 0.085, 0.04, 10)), M.leather(), false));
  // the firing wire: two stretched thin cylinders (terminal → floor → charge)
  const wireMat = G('bl-wireMat', () => new THREE.MeshStandardMaterial({ name: 'Wire', color: '#1b1916', roughness: 0.8 }));
  const wireGeo = G('bl-wire', () => { const g = new THREE.CylinderGeometry(0.008, 0.008, 1, 4, 1, true); g.translate(0, 0.5, 0); return g; });
  const wA = new THREE.Mesh(wireGeo, wireMat), wB = new THREE.Mesh(wireGeo, wireMat);
  const sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(3), toneMapped: false });
  const spark = new THREE.Mesh(G('bl-spark', () => new THREE.IcosahedronGeometry(0.035, 0)), sparkMat);
  spark.visible = false;
  const root = new THREE.Group();
  root.add(base, lv2, lv3, head, charge, wA, wB, spark);
  const TERM = new THREE.Vector3(0.1, 0.79, 0.49);
  const mid = new THREE.Vector3(), cpos = new THREE.Vector3(1e3, 0, 0), up = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3();
  function stretch(m, a, b) {
    dv.subVectors(b, a); const len = dv.length();
    m.position.copy(a); m.scale.set(1, Math.max(0.001, len), 1);
    m.quaternion.setFromUnitVectors(up, dv.multiplyScalar(1 / Math.max(1e-6, len)));
  }
  const lift = { x: 0, v: 0 }, rock = { x: 0, v: 0 }, chargeS = { x: 0, v: 0 };
  let rig = null, lastBase = null, level = 1, boomed = true, lampT = 0;
  function findRig() {
    const plunger = base.getObjectByName('plunger');
    if (!plunger) return null;
    lv2.visible = lv3.visible = false;
    const r = { plunger, py: plunger.position.y, reel: base.getObjectByName('reel'), lv: levelParts(base), warn: [] };
    base.traverse((o) => { if (o.isMesh && o.material?.name?.startsWith?.('Emissive_Warn')) { if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; } r.warn.push(o.material); } });
    applyLevels(r, level);
    return r;
  }
  return {
    root, base, head, headName: null, baseName: 'blaster_base', lv2, lv3,
    setLevel(l) { level = l; if (rig) lv2.visible = lv3.visible = false; applyLevels(rig, level); },
    update(dt, { progress = 0, active, local, t }) {
      if (!rig && base.children[0] !== lastBase) { lastBase = base.children[0]; rig = findRig(); }
      if (local) cpos.set(local.x, local.y, local.z - 0.07);
      const have = cpos.x < 100 && active;
      // charge: set on the rock early in the cycle, gone at the blast
      if (have && progress > 0.06 && progress < 0.99) boomed = false;
      spring(chargeS, have && !boomed ? 1 : 0, 220, 0.6, dt);
      charge.visible = chargeS.x > 0.02;
      if (charge.visible) { charge.position.copy(cpos); charge.scale.setScalar(Math.max(0.001, chargeS.x)); charge.rotation.set(Math.PI / 2, 0, 0.3); }
      // wire: terminal → a sag point on the floor → the charge
      const wire = have;
      wA.visible = wB.visible = wire;
      if (wire) { mid.set((TERM.x + cpos.x) * 0.5, 0.03, TERM.z + (cpos.z - TERM.z) * 0.45); stretch(wA, TERM, mid); stretch(wB, mid, cpos); }
      // plunger: up slowly, slam down
      const goal = !active ? 0 : progress < 0.15 ? 0 : progress < 0.74 ? 0.14 * ease.inOutSine((progress - 0.15) / 0.59) : progress < 0.8 ? 0.14 * (1 - ease.inCubic((progress - 0.74) / 0.06)) : 0;
      spring(lift, goal, progress >= 0.74 ? 900 : 120, 0.9, dt);
      spring(rock, 0, 140, 0.35, dt);
      root.rotation.x = rock.x * 0.05;
      if (rig) {
        rig.plunger.position.y = rig.py + lift.x;
        if (rig.reel && active && progress > 0.15 && progress < 0.74) rig.reel.rotation.x -= dt * 1.6;
      }
      // the fuse spark races down the wire, the lamp flashes
      const burning = wire && progress >= 0.8 && progress < 0.99 && !boomed;
      spark.visible = burning;
      if (burning) {
        const k = clamp01((progress - 0.8) / 0.18);
        if (k < 0.45) spark.position.lerpVectors(TERM, mid, k / 0.45); else spark.position.lerpVectors(mid, cpos, (k - 0.45) / 0.55);
        spark.scale.setScalar(0.8 + 0.5 * Math.sin(t * 60));
        I.light(spark.position, '#ffb347', 3);
        if (Math.random() < dt * 30) I.fx('spark', spark.position, { color: '#ffd27a', count: 2, speed: 1.5, size: 0.02, life: 0.3 });
      }
      lampT = burning ? lampT + dt : 0;
      const lamp = burning ? (Math.sin(lampT * 26) > 0 ? 3.5 : 0.4) : 0.6 + 0.2 * Math.sin(t * 2);
      if (rig) for (const m of rig.warn) m.emissiveIntensity = lamp;
    },
    strike() {
      if (cpos.x > 100) return;
      boomed = true; chargeS.x = 0; chargeS.v = 0;
      fxv.copy(cpos);
      I.fx('puff', fxv, { color: '#bfae96', count: 24, speed: 3.6, size: 0.22, life: 1.5 });
      I.fx('glint', fxv, { color: '#ffb347', count: 10, speed: 2.2, size: 0.3, life: 0.35 });
      I.fx('spark', fxv, { color: '#ffb347', count: 36, speed: 7, size: 0.045, life: 0.8, dir: new THREE.Vector3(0, 0.3, -1) });
      I.fx('chip', fxv, { color: '#6e6258', count: 14, speed: 5, size: 0.07, life: 1.0, dir: new THREE.Vector3(0, 0.5, -1) });
      I.flash(fxv, '#ffb070', 60, 0.3);
      I.shake?.(0.05, 0.5);
      I.accentPulse(1);
      rock.v -= 2.2;
      I.sound?.('boom', fxv);
    },
    echo() {
      if (cpos.x > 100) return;
      fxv.copy(cpos).add(new THREE.Vector3(0.25, 0.2, 0));
      I.fx('puff', fxv, { color: '#bfae96', count: 8, speed: 2.4, size: 0.12, life: 1.0 });
      I.fx('spark', fxv, { color: '#ffd27a', count: 14, speed: 5, size: 0.035, life: 0.5 });
      I.flash(fxv, '#ffc890', 25, 0.15);
      I.shake?.(0.025, 0.3);
      I.sound?.('boom', fxv, { small: true });
    },
  };
}

// ------------------------------------------------------------------------------------------------ Lodestone Crane
//   magnet_base (no head): `turret` (slews about Y) · `magnet` (hangs from the boom tip; re-parented under the turret
//   here so it slews with it; swings about X/Z) · lv2..lv5; glow Emissive_Arc (coils + magnet face).
// One master: the cycle. The magnet hums up (0–0.5) and ore chunks tear off the rock face and fly to its face;
// the crane slews round over its bin (0.5–0.72), the magnet drops them (0.72–0.8) and slews back (0.8–1); the blow
// (strike) is the zap that pulls the next load. Flying chunks: a small pool of lumps, zero allocations per frame.
export function buildMagnet(I, H) {
  const { THREE, M, mesh, G, T, paint, merge, spring, clamp01, ease, fxv } = H;
  const p = paint('magnet');
  const base = new THREE.Group(); base.name = 'magnet_base';
  base.add(mesh(G('mg-base', () => merge([
    [new THREE.CylinderGeometry(0.6, 0.62, 0.3, 14), T(0, 0.15, -0.05)],
    [new THREE.BoxGeometry(0.48, 0.52, 0.44), T(-0.1, 0.72, -0.2)],
    [new THREE.BoxGeometry(0.08, 0.08, 1.4), T(0, 1.4, 0.5, 0.6, 0, 0)],
    [new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14), T(0, 1.3, 1.18)],
  ])), p));
  const lv2 = new THREE.Group(), lv3 = new THREE.Group();
  const head = new THREE.Group(); head.name = 'magnet_head';
  const chunkMat = G('mg-chunkMat', () => new THREE.MeshStandardMaterial({ name: 'OreChunk', color: '#a8927a', roughness: 0.8, flatShading: true }));
  const chunkGeo = G('mg-chunk', () => new THREE.IcosahedronGeometry(0.06, 0));
  const chunks = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(chunkGeo, chunkMat); m.visible = false; chunks.push({ m, from: new THREE.Vector3(), delay: i * 0.06, spin: Math.random() * 6 }); }
  const arcMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fe6ff').multiplyScalar(2.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const arc = new THREE.Mesh(G('mg-arc', () => { const g = new THREE.CylinderGeometry(0.012, 0.012, 1, 3, 1, true); g.translate(0, 0.5, 0); return g; }), arcMat);
  arc.frustumCulled = false;
  const root = new THREE.Group();
  root.add(base, lv2, lv3, head, arc, ...chunks.map((c) => c.m));
  const MAGP = new THREE.Vector3(0, 1.22, 1.18);     // the magnet face (rest, turret at 0)
  const BIN = new THREE.Vector3(0.5, 0.42, 0.45);
  const face = new THREE.Vector3(), tgt = new THREE.Vector3(1e3, 0, 0), up = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3(), tmp = new THREE.Vector3();
  const slew = { x: 0, v: 0 }, sway = { x: 0, v: 0 }, hum = { x: 0, v: 0 };
  let rig = null, lastBase = null, level = 1, prevP = 0;
  function findRig() {
    const turret = base.getObjectByName('turret');
    if (!turret) return null;
    lv2.visible = lv3.visible = false;
    const magnet = base.getObjectByName('magnet');
    if (magnet && magnet.parent !== turret) turret.attach(magnet);   // it must slew with the boom
    const r = { turret, magnet, lv: levelParts(base), glow: [] };
    base.traverse((o) => { if (o.isMesh && o.material?.name?.startsWith?.('Emissive_Arc')) { if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; } r.glow.push(o.material); } });
    applyLevels(r, level);
    return r;
  }
  // where the magnet face is now (turret slew applied), in machine space
  function faceNow(out) { out.copy(MAGP); out.applyAxisAngle(up, slew.x); out.y += 0; return out; }
  return {
    root, base, head, headName: null, baseName: 'magnet_base', lv2, lv3,
    setLevel(l) { level = l; if (rig) lv2.visible = lv3.visible = false; applyLevels(rig, level); },
    update(dt, { progress = 0, active, local, t }) {
      if (!rig && base.children[0] !== lastBase) { lastBase = base.children[0]; rig = findRig(); }
      if (local) tgt.set(local.x, local.y, local.z - 0.05);
      const have = active && tgt.x < 100;
      // master phases
      const slewGoal = !have ? 0 : progress < 0.5 ? 0 : progress < 0.72 ? 0.7 * ease.inOutSine((progress - 0.5) / 0.22) : progress < 0.8 ? 0.7 : 0.7 * (1 - ease.inOutSine((progress - 0.8) / 0.2));
      const prevSlew = slew.x;
      spring(slew, slewGoal, 60, 0.9, dt);
      // the magnet swings behind the slew (pendulum on the cable)
      spring(sway, -(slew.x - prevSlew) / Math.max(dt, 1e-3) * 0.08, 40, 0.25, dt);
      spring(hum, have && progress < 0.5 ? 1 : 0, 30, 1, dt);
      faceNow(face);
      if (rig) {
        rig.turret.rotation.y = slew.x;
        if (rig.magnet) { rig.magnet.rotation.z = sway.x; rig.magnet.rotation.x = Math.sin(t * 1.7) * 0.03 * hum.x; }
        for (const m of rig.glow) m.emissiveIntensity = 0.4 + 2.2 * hum.x * (0.8 + 0.2 * Math.sin(t * 40));
      }
      // the arc: crackles from the magnet face to the rock while it pulls
      const pulling = have && progress < 0.48;
      arc.visible = pulling && Math.sin(t * 23) > -0.2;
      if (arc.visible) {
        dv.subVectors(tgt, face); const len = dv.length();
        arc.position.copy(face); arc.scale.set(1, len, 1);
        arc.quaternion.setFromUnitVectors(up, dv.multiplyScalar(1 / Math.max(1e-6, len)));
        arcMat.opacity = 0.35 + 0.4 * Math.abs(Math.sin(t * 31));
        I.light(face, '#6fd0ff', 3 * hum.x);
      }
      // chunks: torn off the rock (0.05–0.45), riding on the magnet (until 0.74), dropped into the bin (0.74–0.86)
      if (progress < prevP) for (const c of chunks) c.from.copy(tgt).add(tmp.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.3) * 0.4, 0));
      prevP = progress;
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        const a = progress - 0.05 - c.delay;
        let vis = have && a > 0 && progress < 0.86;
        if (vis) {
          if (progress < 0.45) { const k = ease.inCubic(clamp01(a / 0.35)); c.m.position.lerpVectors(c.from, face, k); c.m.position.y -= 0.12 * Math.sin(k * Math.PI) * -1; }
          else if (progress < 0.74) { c.m.position.copy(face); c.m.position.x += (i - 1.5) * 0.06; c.m.position.y -= 0.07; }
          else { const k = ease.inCubic(clamp01((progress - 0.74) / 0.12)); faceNow(tmp); tmp.x += (i - 1.5) * 0.06; tmp.y -= 0.07; c.m.position.lerpVectors(tmp, BIN, k); }
          c.m.rotation.set(t * 3 + c.spin, t * 2 + i, 0);
        }
        c.m.visible = vis;
      }
    },
    strike() {
      if (tgt.x > 100) return;
      fxv.copy(tgt);
      I.fx('spark', fxv, { color: '#9fe6ff', count: 14, speed: 3.5, size: 0.03, life: 0.4 });
      I.fx('chip', fxv, { color: '#8a7a66', count: 5, speed: 2.5, size: 0.05, life: 0.6 });
      I.accentPulse(0.6);
      hum.v += 2;
    },
  };
}
