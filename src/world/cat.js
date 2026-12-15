// BEDROCK VAULT — Biscuit, the mine cat. OWNER: lead.
//
// A ginger tabby (assets/models/npc_cat.glb, articulated: body, head, eyes, leg_fl/fr/bl/br, tail1..3; procedural
// stand-in with the same joints until it loads) who lives in the mine: strolls the ring between the machine pads
// and the stations, sits down to watch you (head follows you when you're close), naps in a loaf in front of the
// warm Forge, blinks, flicks her tail, and hops with a puffed tail when a layer breaks. Only drawn in the mine.
//
//   ctx.cat.shardMult()   1 + CAT.purr.shardMult while she's purring (combat multiplies ore shards by it)
//   ctx.cat.pet()         what E does next to her
//   ctx.cat.state()       { mode, x, z, purr, cd }
// Petting: hearts + a purr; the first pet after the cooldown starts the purr buff (CAT.purr). Events: cat:pet { buff }.

import * as THREE from 'three';
import { LAYOUT, CAT, CAT_HATS } from '../core/data.js';
import { collapseJoints } from '../gems/bake.js';
import { el, injectStyle } from '../ui/dom.js';
import { clamp, damp, lerp } from '../player/noise.js';

const JOINTS = ['body', 'head', 'eyes', 'leg_fl', 'leg_fr', 'leg_bl', 'leg_br', 'tail1', 'tail2', 'tail3'];
const PIVOTS = {
  body: [0, 0.2, 0], head: [0, 0.07, 0.17], eyes: [0, 0.052, 0.14],
  leg_fl: [0.062, -0.03, 0.12], leg_fr: [-0.062, -0.03, 0.12], leg_bl: [0.068, -0.03, -0.14], leg_br: [-0.068, -0.03, -0.14],
  tail1: [0, 0.04, -0.21], tail2: [0, 0.06, -0.08], tail3: [0, 0.09, -0.03],
};
const PARENT = { head: 'body', eyes: 'head', leg_fl: 'body', leg_fr: 'body', leg_bl: 'body', leg_br: 'body', tail1: 'body', tail2: 'tail1', tail3: 'tail2' };

/** Low-poly stand-in with the GLB's joint names and pivots (relative to the parent joint). */
function standIn() {
  const ginger = new THREE.MeshStandardMaterial({ color: '#d98a3e', roughness: 0.85 });
  const cream = new THREE.MeshStandardMaterial({ color: '#f4e4c6', roughness: 0.85 });
  const eye = new THREE.MeshStandardMaterial({ color: '#7fbf4a', roughness: 0.3 });
  const model = new THREE.Group(); model.name = 'npc_cat';
  const J = {};
  for (const n of JOINTS) { J[n] = new THREE.Group(); J[n].name = n; J[n].position.set(...PIVOTS[n]); }
  model.add(J.body);
  for (const [n, p] of Object.entries(PARENT)) J[p].add(J[n]);
  const ell = (m, sx, sy, sz, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); parent.add(o); };
  ell(ginger, 0.105, 0.095, 0.2, 0, 0, -0.01, J.body);
  ell(cream, 0.07, 0.075, 0.06, 0, -0.01, 0.15, J.body);
  ell(ginger, 0.1, 0.088, 0.09, 0, 0.04, 0.06, J.head);
  ell(cream, 0.05, 0.035, 0.034, 0, 0.013, 0.135, J.head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.075, 4), ginger); ear.position.set(s * 0.056, 0.13, 0.04); ear.rotation.z = -s * 0.28; J.head.add(ear);
    ell(eye, 0.026, 0.03, 0.015, s * 0.042, 0, -0.002, J.eyes);
  }
  for (const n of ['leg_fl', 'leg_fr', 'leg_bl', 'leg_br']) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.14, 7), ginger); l.position.y = -0.07; J[n].add(l);
    ell(cream, 0.036, 0.024, 0.045, 0, -0.145, 0.015, J[n]);
  }
  for (const [n, len] of [['tail1', 0.1], ['tail2', 0.1], ['tail3', 0.08]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, len, 6), n === 'tail3' ? cream : ginger);
    t.position.y = len / 2; J[n].add(t);
  }
  return model;
}

export function create(ctx) {
  const { events, state } = ctx;
  const root = new THREE.Group(); root.name = 'mine-cat';
  root.scale.setScalar(CAT.scale || 1); // a touch larger than life so she reads from standing height
  let model = standIn();
  root.add(model);
  ctx.scene.add(root);
  const shadows = !!ctx.quality?.tier?.shadows;
  const J = {};
  function bind() {
    for (const n of JOINTS) J[n] = model.getObjectByName(n) || null;
    root.traverse((o) => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = true; } });
    wearHat();
  }
  // ---- her wardrobe: one hat at a time, parented to the head joint (re-attached whenever the model is re-bound)
  let hatObj = null, hatId = null;
  function wearHat() {
    const want = state.cat?.hats?.worn || null;
    const def = CAT_HATS.find((h) => h.id === want);
    if (hatObj && (hatId !== want || hatObj.parent !== J.head)) { hatObj.removeFromParent(); hatObj = null; hatId = null; }
    if (!def || !J.head || hatObj) return;
    hatId = want;
    const holder = new THREE.Group(); holder.name = `cat-hat-${def.id}`;
    holder.position.set(...def.at); holder.scale.setScalar(def.scale || 1);
    J.head.add(holder); hatObj = holder;
    ctx.assets?.model?.(def.model)?.then?.((m) => { if (m && hatObj === holder) { holder.add(m); m.traverse((o) => { if (o.isMesh) o.castShadow = false; }); } })?.catch?.(() => {});
  }
  try { collapseJoints(model, JOINTS, { dispose: true }); } catch { /* stand-in stays as is */ }
  bind();
  ctx.assets?.swapIn?.('npc_cat', model)?.then?.((ok) => {
    if (!ok) return;
    try { collapseJoints(model, JOINTS); } catch (err) { console.warn('[cat] bake failed', err); }
    bind();
  })?.catch?.(() => {});

  // ------------------------------------------------------------------ where she goes
  const F = LAYOUT.forge;
  // the warm spot beside the Forge's mouth (to one side, so she isn't underfoot while you use it)
  const NAP = { x: F.x + Math.sin(F.facing) * 1.25 + Math.cos(F.facing) * 1.55, z: F.z + Math.cos(F.facing) * 1.25 - Math.sin(F.facing) * 1.55 };
  const NAP_FACE = Math.atan2(F.x - NAP.x, F.z - NAP.z) + Math.PI * 0.55;              // side-on to the fire
  const R = CAT.ring;
  let ang = Math.atan2(NAP.x, NAP.z) - 0.5;
  const pos = new THREE.Vector3(Math.sin(ang) * R, 0, Math.cos(ang) * R);
  let heading = ang + Math.PI / 2;
  let path = [];
  let mode = 'sit', modeT = 3, napNext = 2; // napNext: walks until the next nap
  let gait = 0;

  function planTo(targetAng, endPoint = null) {
    path = [];
    const r0 = Math.hypot(pos.x, pos.z);
    const a0 = Math.atan2(pos.x, pos.z);
    if (Math.abs(r0 - R) > 0.4) path.push(new THREE.Vector3(Math.sin(a0) * R, 0, Math.cos(a0) * R));
    let d = targetAng - a0;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const steps = Math.max(1, Math.ceil(Math.abs(d) / 0.16));
    for (let i = 1; i <= steps; i++) {
      const a = a0 + (d * i) / steps;
      const rr = R + Math.sin(i * 1.7 + a0 * 3) * 0.35; // a lazy, wandering line
      path.push(new THREE.Vector3(Math.sin(a) * rr, 0, Math.cos(a) * rr));
    }
    if (endPoint) path.push(new THREE.Vector3(endPoint.x, 0, endPoint.z));
  }
  function chooseNext() {
    // with the Ore Railway running, now and then she waits by the track for a cart to hop into
    if ((ctx.oreRail?.level?.() || 0) > 0 && Math.random() < 0.3) {
      const a = Math.atan2(pos.x, pos.z) + (Math.random() - 0.5) * 0.6;
      path = [new THREE.Vector3(Math.sin(a) * 9.55, 0, Math.cos(a) * 9.55)];
      mode = 'walk'; walkGoal = 'wait';
      return;
    }
    if (napNext <= 0) {
      napNext = 1 + Math.floor(Math.random() * 3);
      planTo(Math.atan2(NAP.x, NAP.z), NAP);
      mode = 'walk'; walkGoal = 'nap';
      return;
    }
    napNext--;
    const a0 = Math.atan2(pos.x, pos.z);
    planTo(a0 + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.9));
    mode = 'walk'; walkGoal = 'sit';
  }
  let walkGoal = 'sit', rideI = 0;

  // ------------------------------------------------------------------ purr buff + petting
  const P = () => state.cat || (state.cat = { purr: 0, cd: 0, pets: 0 });
  const shardMult = () => (P().purr > 0 ? 1 + CAT.purr.shardMult : 1);
  let hearts = 0, startle = 0;
  const hop = { x: 0, v: 0 }, puff = { x: 0, v: 0 };
  function pet() {
    const s = P();
    s.pets = (s.pets || 0) + 1;
    hearts = 1.4;
    if (mode === 'walk') { mode = 'sit'; modeT = 6; path = []; }
    else if (mode === 'sit') modeT = Math.max(modeT, 5);
    const buff = s.cd <= 0;
    if (buff) {
      s.purr = CAT.purr.duration; s.cd = CAT.purr.cooldown;
      ctx.ui?.toast?.(`${CAT.name} is purring — +${Math.round(CAT.purr.shardMult * 100)}% ore shards for ${CAT.purr.duration} s`, 'gold', 3200);
    }
    const p = pos.clone().setY(0.45);
    try { ctx.fx?.burst?.({ position: p, normal: new THREE.Vector3(0, 1, 0), color: '#ff8fb0', count: buff ? 14 : 7, speed: 1.4, size: 0.07, gravity: -0.6, life: 1.3, kind: 'glint' }); } catch { /* optional */ }
    try { ctx.audio?.play?.('purr', { pos: p, long: buff }); if (Math.random() < 0.6 || buff) ctx.audio?.play?.('meow', { pos: p }); } catch { /* optional */ }
    events.emit('cat:pet', { buff });
    ctx.save?.save?.();
  }
  const hit = new THREE.Vector3();
  const eyeV = new THREE.Vector3(), lookV = new THREE.Vector3(), toV = new THREE.Vector3();
  function start() {
    ctx.interact.register({
      id: 'cat',
      position: hit,
      radius: 2.3,
      // only when you're actually looking at her — she must never steal the E meant for the Forge or a pad
      enabled: () => {
        if (!root.visible || !ctx.player?.getEyePosition) return false;
        ctx.player.getEyePosition(eyeV); ctx.player.getLookDirection(lookV);
        toV.set(pos.x - eyeV.x, 0.3 - eyeV.y, pos.z - eyeV.z);
        const d = toV.length();
        return d < 3 && toV.dot(lookV) / d > Math.cos(Math.min(0.5, 0.18 + 0.28 / Math.max(0.5, d)));
      },
      prompt: () => (P().purr > 0 ? `Pet ${CAT.name} (purring · ${Math.ceil(P().purr)} s)` : `Pet ${CAT.name}`),
      onInteract: pet,
    });
  }
  events.on('rock:break', () => {
    if (Math.hypot(pos.x, pos.z) > 14) return;
    startle = 0.9; hop.v += 2.6; puff.v += 9;
    try { ctx.audio?.play?.('meow', { pos: pos.clone().setY(0.4), startled: true }); } catch { /* optional */ }
    if (mode === 'nap') { mode = 'sit'; modeT = 2.5; }
  });

  // ------------------------------------------------------------------ HUD chip while purring
  injectStyle('bv-cat', `
#bv-purr { position: absolute; left: 16px; bottom: 168px; display: none; align-items: center; gap: 8px; padding: 5px 12px 5px 8px; font-size: 13px;
  font-family: var(--bv-font, system-ui, sans-serif); background: rgba(12,10,9,0.72); border-left: 2px solid #ff9ab8; text-shadow: 0 1px 3px #000;
  color: var(--bv-text, #eee); pointer-events: none; }
#bv-purr.on { display: flex; } #bv-purr .m { color: #ffb6c9; font-variant-numeric: tabular-nums; }`);
  const chip = el('div', { id: 'bv-purr' });
  const attach = () => { const hud = document.getElementById('bv-status') || document.getElementById('bv-hud'); if (hud && chip.parentNode !== hud) hud.appendChild(chip); };   // cozy HUD: one status stack
  events.on('game:start', attach);
  setTimeout(attach, 0);
  let chipKey = '';
  function updateChip() {
    const s = P();
    const show = s.purr > 0;
    const key = `${show}|${Math.ceil(s.purr)}`;
    if (key === chipKey) return;
    chipKey = key;
    chip.classList.toggle('on', show);
    if (show) chip.replaceChildren(el('span', '🐈'), el('span', `${CAT.name} is purring`), el('span.m', `+${Math.round(CAT.purr.shardMult * 100)}% shards · ${Math.ceil(s.purr)} s`));
  }

  // ------------------------------------------------------------------ animation
  const cur = { pitch: 0, y: 0, lf: 0, lb: 0, nap: 0, headX: 0, headY: 0, t1x: 0, t1y: 0, t2: 0, eyes: 1 };
  const tgt = { ...cur };
  let t = Math.random() * 10, blinkT = 3, blink = 0, lookYaw = 0, lookPitch = 0, tailFlick = 0;
  const tmp = new THREE.Vector3();

  function update(dt) {
    const s = P();
    if (s.purr > 0) s.purr = Math.max(0, s.purr - dt);
    if (s.cd > 0) s.cd = Math.max(0, s.cd - dt);
    updateChip();
    const inMine = (ctx.zones?.current ?? 'mine') === 'mine';
    root.visible = inMine;
    if (!inMine) return;
    t += dt;
    const player = ctx.player?.position;
    const pd = player ? Math.hypot(player.x - pos.x, player.z - pos.z) : 99;

    // ---- behaviour
    modeT -= dt;
    if (mode === 'walk') {
      const wp = path[0];
      if (!wp) { mode = walkGoal; modeT = walkGoal === 'nap' ? 40 + Math.random() * 40 : walkGoal === 'wait' ? 40 : 8 + Math.random() * 12; }
      else {
        const dx = wp.x - pos.x, dz = wp.z - pos.z, d = Math.hypot(dx, dz);
        // someone in the way: stop and look up at them
        const ahead = player && pd < 0.9 && ((player.x - pos.x) * Math.sin(heading) + (player.z - pos.z) * Math.cos(heading)) > 0;
        if (ahead) { mode = 'sit'; modeT = 3; }
        else if (d < 0.08) path.shift();
        else {
          const want = Math.atan2(dx, dz);
          let dh = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
          heading += clamp(dh, -dt * 4, dt * 4);
          const sp = CAT.speed * (1 - Math.min(0.7, Math.abs(dh)));
          const step = Math.min(d, sp * dt);
          pos.x += Math.sin(heading) * step; pos.z += Math.cos(heading) * step;
          const g0 = Math.floor(gait);
          gait += step / 0.21;
          // her collar bell: a soft jingle every other step when you're nearby
          if (Math.floor(gait) !== g0 && Math.floor(gait) % 2 === 0 && pd < 6) { try { ctx.audio?.play?.('catBell', { pos: tmp.set(pos.x, 0.3, pos.z) }); } catch { /* optional */ } }
        }
      }
    } else if (mode === 'sit') {
      if (modeT <= 0 && pd > 1.2) chooseNext();
      // turn toward a close player while sitting
      if (pd < 4 && player) {
        const want = Math.atan2(player.x - pos.x, player.z - pos.z);
        const dh = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
        if (Math.abs(dh) > 1.1) heading += clamp(dh, -dt * 1.5, dt * 1.5);
      }
    } else if (mode === 'wait') {
      // sitting by the track, watching for a cart; hop in when one rolls past
      const cs = ctx.oreRail?.carts?.() || [];
      for (let i = 0; i < cs.length; i++) {
        if (Math.hypot(cs[i].x - pos.x, cs[i].z - pos.z) < 1.15) { mode = 'ride'; rideI = i; modeT = 28 + Math.random() * 20; hop.v += 2.2; break; }
      }
      if (modeT <= 0 || !cs.length) { mode = 'sit'; modeT = 2; }
    } else if (mode === 'ride') {
      const c = (ctx.oreRail?.carts?.() || [])[rideI];
      if (!c || modeT <= 0) {
        // hop out beside the track
        const a = Math.atan2(pos.x, pos.z);
        pos.set(Math.sin(a) * 9.55, 0, Math.cos(a) * 9.55);
        hop.v += 1.8; mode = 'sit'; modeT = 3;
      } else { pos.set(c.x, 0, c.z); heading = c.yaw; }
    } else if (mode === 'nap') {
      const dh = Math.atan2(Math.sin(NAP_FACE - heading), Math.cos(NAP_FACE - heading));
      heading += clamp(dh, -dt * 1.2, dt * 1.2);
      if (modeT <= 0) { mode = 'sit'; modeT = 2; }
    }
    root.position.copy(pos);
    if (mode === 'ride') { const c = (ctx.oreRail?.carts?.() || [])[rideI]; root.position.y = (c?.y || 0.13) + 0.5; }
    root.rotation.y = heading;
    hit.set(pos.x, 0, pos.z);

    // ---- pose targets
    const walking = mode === 'walk' && path.length > 0;
    const napping = mode === 'nap';
    const sitting = mode === 'sit' || mode === 'wait' || mode === 'ride';
    tgt.pitch = sitting ? -0.48 : 0;
    tgt.y = sitting ? -0.02 : napping ? -0.105 : 0;
    tgt.lf = sitting ? 0.48 : napping ? 1.45 : 0;
    tgt.lb = sitting ? -1.25 : napping ? -1.45 : 0;
    tgt.nap = napping ? 1 : 0;
    // head: look at a close player, else idle glances
    let ly = Math.sin(t * 0.37) * 0.35, lp = 0;
    if (player && pd < 5 && !napping) {
      tmp.set(player.x - pos.x, 0, player.z - pos.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -heading);
      ly = clamp(Math.atan2(tmp.x, tmp.z), -1.0, 1.0);
      lp = -clamp(Math.atan2(1.45, Math.max(0.3, pd)), 0, 0.75);
    }
    lookYaw = lerp(lookYaw, ly, damp(5, dt));
    lookPitch = lerp(lookPitch, lp, damp(5, dt));
    tgt.headY = napping ? 0.55 : lookYaw;
    tgt.headX = napping ? 0.32 : sitting ? 0.48 + lookPitch : 0.05 + lookPitch * 0.6;
    tgt.t1x = napping ? -1.45 : sitting ? -1.25 : -0.1;
    tgt.t1y = napping ? 1.0 : sitting ? 0.85 : 0;
    tgt.t2 = napping ? 0.9 : sitting ? 0.7 : 0;
    // blink (and closed while napping / purring hard)
    blinkT -= dt;
    if (blinkT <= 0) { blink = 0.14; blinkT = 2.5 + Math.random() * 4; }
    blink = Math.max(0, blink - dt);
    tgt.eyes = napping ? 0.08 : (s.purr > CAT.purr.duration - 3 && hearts > 0) ? 0.25 : blink > 0 ? 0.12 : 1;
    const k = damp(6, dt);
    for (const key of Object.keys(tgt)) cur[key] = lerp(cur[key], tgt[key], key === 'eyes' ? damp(28, dt) : k);

    // springs: startle hop + puffed tail
    hop.v += (-140 * hop.x - 10 * hop.v) * Math.min(dt, 1 / 30); hop.x += hop.v * Math.min(dt, 1 / 30);
    puff.v += (-60 * puff.x - 8 * puff.v) * Math.min(dt, 1 / 30); puff.x += puff.v * Math.min(dt, 1 / 30);
    startle = Math.max(0, startle - dt);
    hearts = Math.max(0, hearts - dt);
    tailFlick = Math.max(0, tailFlick - dt);
    if (!walking && Math.random() < dt * 0.25) tailFlick = 0.6;

    // ---- apply
    const g = walking ? gait * Math.PI : 0;
    const stride = walking ? 0.55 : 0;
    const breathe = Math.sin(t * (napping ? 1.4 : 2.2)) * (napping ? 0.025 : 0.012);
    if (J.body) {
      J.body.position.y = 0.2 + cur.y + (walking ? Math.abs(Math.sin(g)) * 0.008 : 0) + Math.max(0, hop.x) * 0.06;
      J.body.rotation.x = cur.pitch + (walking ? Math.sin(g * 2) * 0.02 : 0);
      J.body.rotation.z = walking ? Math.sin(g) * 0.03 : 0;
      J.body.scale.set(1 + breathe * 0.5, 1 + breathe, 1);
    }
    if (J.leg_fl) J.leg_fl.rotation.x = cur.lf + Math.sin(g) * stride;
    if (J.leg_br) J.leg_br.rotation.x = cur.lb + Math.sin(g) * stride;
    if (J.leg_fr) J.leg_fr.rotation.x = cur.lf + Math.sin(g + Math.PI) * stride;
    if (J.leg_bl) J.leg_bl.rotation.x = cur.lb + Math.sin(g + Math.PI) * stride;
    if (J.head) {
      J.head.rotation.set(cur.headX + (walking ? Math.sin(g * 2) * 0.04 : 0), cur.headY, (hearts > 0 ? Math.sin(t * 3) * 0.12 : 0) + (napping ? 0.25 : 0), 'YXZ');
    }
    if (J.eyes) J.eyes.scale.y = cur.eyes;
    const sway = Math.sin(t * (walking ? 3.1 : 1.3)) * (walking ? 0.22 : 0.12) * (1 - cur.nap * 0.85) + (tailFlick > 0 ? Math.sin(tailFlick * 20) * 0.35 : 0);
    if (J.tail1) { J.tail1.rotation.set(cur.t1x - puff.x * 0.05, cur.t1y + sway * 0.6, 0, 'YXZ'); J.tail1.scale.setScalar(1 + clamp(puff.x * 0.03, 0, 0.45)); }
    if (J.tail2) J.tail2.rotation.set(walking ? -0.25 : 0.1, cur.t2 + sway, walking ? sway * 0.4 : 0, 'YXZ');
    if (J.tail3) J.tail3.rotation.set(walking ? -0.35 : 0.2, cur.t2 * 0.8 + sway * 1.2, 0, 'YXZ');
    // napping: a soft "z" now and then
    if (napping && Math.random() < dt * 0.35) {
      try { ctx.floaters?.show?.({ pos: tmp.set(pos.x, 0.42, pos.z).clone(), text: 'z', cls: 'tune dim', life: 1.6, rise: 30, pop: 1, dx: 10 }); } catch { /* optional */ }
    }
    if (hearts > 0 && Math.random() < dt * 3) {
      try { ctx.fx?.burst?.({ position: tmp.set(pos.x, 0.42, pos.z).clone(), normal: new THREE.Vector3(0, 1, 0), color: '#ff8fb0', count: 1, speed: 0.6, size: 0.06, gravity: -0.8, life: 1.0, kind: 'glint' }); } catch { /* optional */ }
    }
  }

  events.on('cat:wardrobe', wearHat);
  events.on('save:loaded', wearHat);
  return { start, update, pet, shardMult, wearHat, state: () => ({ mode, x: pos.x, z: pos.z, purr: P().purr, cd: P().cd }), object3D: root };
}
