// BEDROCK VAULT — title screen camera: a slow cinematic loop through the real mine + the swoop into the player's eye.
// OWNER: title agent.
//
//   const cam = createTitleCamera(ctx, { still })
//   cam.update(dt)                 drive ctx.camera (call AFTER the player module has placed it this frame)
//   cam.setCompose(shift)          0 = subject centred · 0.15 = subject at ~65% of the width (menu on the left)
//   cam.swoop(seconds, onDone)     fly into the player's eye (getEyePosition / getLookDirection), then onDone()
//   cam.cut()                      jump straight to the player's eye (reduced motion)
//   cam.setU(u) / cam.u            path position 0..1 (tests / screenshots)
//
// The path is built from data.js (LAYOUT + TUNNELS): an orbit around the giant rock that drifts past the forge glow,
// the machine pads and each tunnel mouth's lanterns; positions and look targets are CatmullRom-smoothed and loop
// seamlessly. A little handheld drift + breathing keeps it alive. No allocations per frame.

import { LAYOUT, TUNNELS, tunnelPos } from '../../core/data.js';

const SPEED = 0.62;        // m/s along the path (~2 minutes per loop)
const FOV = 54;            // a slightly longer lens than the player's 72° reads as "cinematic"
const ROCK_Y = 2.8;

export function createTitleCamera(ctx, { still = false } = {}) {
  const { THREE, camera } = ctx;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rock = V(0, ROCK_Y, 0);
  const tun = (to) => { const t = TUNNELS.find((x) => x.to === to); return t ? tunnelPos(t) : null; };
  const polar = (deg, r, y) => { const a = (deg * Math.PI) / 180; return V(Math.sin(a) * r, y, Math.cos(a) * r); };
  const mix = (a, b, k) => a.clone().lerp(b, k);
  const F = LAYOUT.forge, S = LAYOUT.shop;
  const forge = V(F.x, 1.3, F.z), shop = V(S.x, 1.4, S.z);
  const tF = tun('factory'), tD = tun('arena'), tM = tun('market');
  const factory = tF ? V(tF.x, 1.7, tF.z) : V(13.8, 1.7, -5.6);
  const deep = tD ? V(tD.x, 1.8, tD.z) : V(0, 1.8, -14.9);
  const market = tM ? V(tM.x, 1.7, tM.z) : V(-13.8, 1.7, -5.6);
  const pad = (i) => { const p = LAYOUT.pads[i] || { x: 0, z: 0 }; return V(p.x, 0.5, p.z); };

  // keyframes: [position, look target]. Angles are measured from +z (the spawn side) like data.TUNNELS.
  const KEYS = [
    [polar(6, 11.2, 1.75), mix(rock, deep, 0.1)],                    // hero: low in front of the spawn, the rock looming
    [polar(30, 9.6, 2.3), mix(rock, forge, 0.42)],                  // drift right: the forge glow joins the frame
    [polar(58, 8.4, 2.9), mix(forge, pad(0), 0.55).setY(1.3)],     // close past the forge and the first machine pad
    [polar(88, 10.6, 3.2), mix(rock, factory, 0.35)],               // along the right wall
    [polar(118, 10.2, 2.4), mix(factory, deep, 0.3).setY(1.8)],    // the Polishing Works mouth and its lanterns
    [polar(152, 9.8, 3.8), mix(rock, pad(1), 0.25)],                // behind the rock, a little higher
    [polar(182, 9.4, 4.6), mix(rock, deep, -0.15)],                 // over The Deep's mouth, looking back at the rock
    [polar(214, 9.8, 3.4), mix(rock, pad(2), 0.3)],
    [polar(244, 10.2, 2.4), mix(market, rock, 0.45).setY(1.9)],    // the Gem Market mouth
    [polar(274, 10.4, 3.0), mix(rock, shop, 0.3)],
    [polar(304, 9.0, 2.5), mix(shop, pad(3), 0.4).setY(1.3)],      // past the Sell Counter
    [polar(334, 10.6, 2.1), mix(rock, shop, 0.12)],
  ];
  const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => k[0]), true, 'centripetal');
  const tgtCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => k[1]), true, 'centripetal');
  posCurve.arcLengthDivisions = 600;
  const length = posCurve.getLength();

  let u = 0;
  let time = 0;
  let compose = 0, composeTarget = 0;
  let fov = FOV;
  const pos = V(0, 0, 0), tgt = V(0, 0, 0);
  const eye = V(0, 0, 0), dir = V(0, 0, 0), end = V(0, 0, 0);
  let swoop = null; // { k, dur, p0, t0, fov0, c0, th0, dth, r0, r1, y0, y1, lift, straight, done }
  const sw = { p0: V(0, 0, 0), t0: V(0, 0, 0), p1: V(0, 0, 0), t1: V(0, 0, 0) };

  // slow multi-sine "handheld" noise: -1..1, no allocations
  const hand = (t, i) => Math.sin(t * (0.31 + i * 0.07) + i * 1.7) * 0.6 + Math.sin(t * (0.83 + i * 0.11) + i * 4.1) * 0.4;

  function sample(uu) {
    const t = posCurve.getUtoTmapping(uu);
    posCurve.getPoint(t, pos);
    tgtCurve.getPoint(t, tgt);
  }

  function apply(p, t, f, comp, roll) {
    camera.position.copy(p);
    camera.up.set(0, 1, 0);
    camera.lookAt(t);
    if (comp) {
      // turn left so the subject lands right of centre: tan(θ) = shift · 2 · tan(hfov / 2)
      const th = Math.atan(comp * 2 * Math.tan(THREE.MathUtils.degToRad(f) / 2) * camera.aspect);
      camera.rotateY(th);
    }
    if (roll) camera.rotateZ(roll);
    if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }
  }

  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const easeSine = (k) => -(Math.cos(Math.PI * k) - 1) / 2;

  function update(dt) {
    if (!(dt > 0)) dt = 0; // the first rAF timestamp can precede the loop's start time
    time += dt;
    const playerFov = camera.fov; // the player module re-applied its own FOV this frame
    if (swoop) {
      swoop.k = Math.min(1, swoop.k + dt / swoop.dur);
      const e = ease(swoop.k);
      ctx.player?.getEyePosition?.(sw.p1);
      ctx.player?.getLookDirection?.(dir);
      sw.t1.copy(sw.p1).addScaledVector(dir, 8);
      if (swoop.straight) pos.lerpVectors(sw.p0, sw.p1, e);
      else {
        // around the rock's axis (never through it), with a little lift in the middle
        const th = swoop.th0 + swoop.dth * e;
        const r = swoop.r0 + (Math.hypot(sw.p1.x, sw.p1.z) - swoop.r0) * e;
        pos.set(Math.sin(th) * r, swoop.y0 + (sw.p1.y - swoop.y0) * e + Math.sin(Math.PI * e) * swoop.lift, Math.cos(th) * r);
      }
      tgt.lerpVectors(sw.t0, sw.t1, easeSine(swoop.k));
      const f = swoop.fov0 + (playerFov - swoop.fov0) * e;
      if (swoop.k >= 1) {
        apply(sw.p1, sw.t1, playerFov, 0, 0);
        const done = swoop.done;
        swoop = null;
        done?.();
        return;
      }
      apply(pos, tgt, f, swoop.c0 * (1 - e), 0);
      return;
    }
    if (!still) { u += (dt * SPEED) / length; u -= Math.floor(u); }
    sample(u);
    let roll = 0;
    if (!still) {
      pos.x += hand(time, 0) * 0.04;
      pos.y += hand(time, 1) * 0.03 + Math.sin(time * 0.7) * 0.05; // breathing
      pos.z += hand(time, 2) * 0.04;
      tgt.x += hand(time, 3) * 0.06;
      tgt.y += hand(time, 4) * 0.05;
      roll = hand(time, 5) * 0.006;
    }
    compose += (composeTarget - compose) * (1 - Math.exp(-dt * (still ? 30 : 1.4)));
    fov += (FOV - fov) * (1 - Math.exp(-dt * 2));
    apply(pos, tgt, fov, compose, roll);
  }

  function swoopTo(seconds, done) {
    sw.p0.copy(camera.position);
    camera.getWorldDirection(dir);
    sw.t0.copy(camera.position).addScaledVector(dir, Math.max(4, camera.position.distanceTo(rock)));
    ctx.player?.getEyePosition?.(eye);
    const inMine = (ctx.zones?.current ?? 'mine') === 'mine';
    const th0 = Math.atan2(sw.p0.x, sw.p0.z), th1 = Math.atan2(eye.x, eye.z);
    let dth = th1 - th0;
    while (dth > Math.PI) dth -= Math.PI * 2;
    while (dth < -Math.PI) dth += Math.PI * 2;
    const straight = !inMine || Math.hypot(eye.x, eye.z) < 6 || eye.distanceTo(sw.p0) > 40;
    swoop = {
      k: 0, dur: Math.max(0.4, seconds * (straight ? 1 : 0.8 + 0.35 * Math.abs(dth) / Math.PI)),
      fov0: fov, c0: compose, th0, dth, r0: Math.hypot(sw.p0.x, sw.p0.z), y0: sw.p0.y,
      lift: 0.6 + Math.abs(dth) * 0.5, straight, done,
    };
    // compose is baked into the start direction: keep it out of the target so the first frame doesn't jump
    swoop.c0 = 0;
    return swoop.dur;
  }

  function cut() {
    swoop = null;
    ctx.player?.getEyePosition?.(end);
    ctx.player?.getLookDirection?.(dir);
    tgt.copy(end).addScaledVector(dir, 8);
    apply(end, tgt, camera.fov, 0, 0);
  }

  return {
    update,
    swoop: swoopTo,
    cut,
    get swooping() { return !!swoop; },
    setCompose(s) { composeTarget = s; },
    setU(x) { u = ((x % 1) + 1) % 1; },
    get u() { return u; },
    get length() { return length; },
  };
}
