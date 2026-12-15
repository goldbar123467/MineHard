// BEDROCK VAULT — Glimmer Pond: a cozy fishing hole against the mine's west wall. OWNER: lead.
//
//   Walk up to the jetty and press E → your pickaxe goes away and the rod comes out.
//   Click to cast (the bobber lands where you look on the water) → wait → the bobber dips (little nibbles first) and
//   then plunges with a splash: click right away to hook it → REEL: hold the mouse button to reel in, let go when the
//   line strains (tension bar) — too much tension snaps the line, too much slack and it slips away. Big and rare fish
//   fight harder and bolt now and then. Land it and you hold it up for a look; it sells on the spot for gold
//   (rarer, bigger and deeper-in-the-mine pays more) and goes into your catch log (journal entries).
//   E again, walking away or leaving the mine puts the rod away.
//
// Models: fishing_pond.glb (baked), fishing_rod.glb (rod / tip / crank / bobber joints), cave_fish.glb (one joint per
// catch). The water is an animated shader over the pond's basin (shimmer, ripple rings from the bobber, fish
// shadows gliding underneath). The rod is a viewmodel like the pickaxe (same depth squeeze), the line a world line
// from its tip to the bobber.
//   ctx.fishing.active()   → true while the rod is out (the pickaxe holsters and won't swing)
//   ctx.fishing.state()    → { mode, tension, dist, fish } (debug / tests)

import * as THREE from 'three';
import { LAYOUT, FISH, FISH_ORDER, DAY, RARITIES } from '../core/data.js';
import { depthHack } from '../player/pickaxe.js';
import { el, injectStyle } from '../ui/dom.js';
import { clamp } from '../player/noise.js';

const WATER_Y = 0.2;
const RX = 1.75, RZ = 1.15;          // the water's half-axes (pond-local X / Z)
const SHORE = new THREE.Vector3(0, WATER_Y, 1.02);   // where a hooked fish is reeled to (the jetty's end)
const VM_SCALE = 0.4;
const ROD_TIP = new THREE.Vector3(0, 0.6, 0);         // in the 'tip' joint's space (tip-top ring)
const approach = (cur, to, rate, dt) => cur + (to - cur) * (1 - Math.exp(-rate * dt));
const ease = (t) => t * t * (3 - 2 * t);

export function create(ctx) {
  const { state, events, camera } = ctx;
  const P = LAYOUT.pond;
  const S = () => state.fishing || (state.fishing = { caught: {}, best: {}, total: 0 });

  // ------------------------------------------------------------------ the pond
  const pond = new THREE.Group();
  pond.name = 'glimmer-pond';
  pond.position.set(P.x, 0, P.z);
  pond.rotation.y = P.facing;
  ctx.scene.add(pond);
  ctx.assets?.model?.('fishing_pond')?.then?.((m) => {
    if (!m) return;
    m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    pond.add(m);
  })?.catch?.(() => {});
  // colliders: the water (three circles along its long axis) + the jetty
  const toWorld = (lx, lz) => new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), P.facing).add(pond.position);
  for (const [lx, r] of [[-1.15, 1.2], [0, 1.4], [1.15, 1.2]]) { const w = toWorld(lx, 0); ctx.addCollider?.({ x: w.x, z: w.z, r }); }
  { const w = toWorld(0, 1.7); ctx.addCollider?.({ x: w.x, z: w.z, r: 0.5 }); }

  // water: ellipse with a little shader (deep middle, shimmer, glints, up to 4 ripple rings)
  const rip = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0));
  let ripI = 0;
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uT: { value: 0 }, uRip: { value: rip },
      uDeep: { value: new THREE.Color('#0b2a30') }, uShallow: { value: new THREE.Color('#1f6f6a') }, uGlint: { value: new THREE.Color('#a8f6ff') },
    },
    vertexShader: `varying vec2 vP; varying vec2 vQ;
      void main() { vP = position.xy; vQ = position.xy * vec2(${RX.toFixed(3)}, ${RZ.toFixed(3)});
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * ${RX.toFixed(3)}, position.y * ${RZ.toFixed(3)}, 0.0, 1.0); }`,
    fragmentShader: `uniform float uT; uniform vec4 uRip[4]; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uGlint;
      varying vec2 vP; varying vec2 vQ;
      void main() {
        float r = length(vP);
        vec3 col = mix(uDeep, uShallow, smoothstep(0.3, 1.0, r));
        float w = sin(vQ.x * 5.0 + uT * 1.3) * sin(vQ.y * 6.0 - uT * 1.1) + 0.5 * sin((vQ.x + vQ.y) * 9.0 + uT * 2.1);
        float glint = smoothstep(0.95, 1.45, w) * 0.4;
        float ring = 0.0;
        for (int i = 0; i < 4; i++) {
          vec4 R = uRip[i]; float age = uT - R.z;
          if (age < 0.0 || age > 2.4 || R.w <= 0.0) continue;
          float d = length(vQ - R.xy); float rad = 0.05 + age * 0.5;
          ring += exp(-pow((d - rad) * 16.0, 2.0)) * (1.0 - age / 2.4) * R.w;
        }
        col += uGlint * (glint + ring * 0.9);
        float edge = smoothstep(1.0, 0.92, r);
        gl_FragColor = vec4(col, (mix(0.86, 0.6, smoothstep(0.0, 0.85, r)) + ring * 0.12) * edge);
      }`,
  });
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_Y;
  water.renderOrder = 3;
  pond.add(water);
  /** Ripple ring at a pond-local point (strength 0..1). */
  function ripple(lx, lz, strength = 1) {
    rip[ripI].set(lx, -lz, waterMat.uniforms.uT.value, strength);   // the circle lies in local XY: y = −z
    ripI = (ripI + 1) % rip.length;
  }
  // fish shadows gliding under the surface
  const shadowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vU; void main() { float d = length(vU * vec2(1.0, 2.6)); float a = smoothstep(1.0, 0.2, d) * 0.55; float tail = smoothstep(0.35, 0.0, abs(vU.y)) * smoothstep(-0.6, -1.0, vU.x) * 0.4; gl_FragColor = vec4(0.01, 0.04, 0.05, max(a, tail)); }',
  });
  const shadows = [0.9, 1.25, 0.7].map((s, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42 * s, 0.42 * s), shadowMat);
    m.rotation.x = -Math.PI / 2; m.position.y = WATER_Y - 0.06; m.renderOrder = 2;
    pond.add(m);
    return { m, ph: i * 2.1, sp: 0.18 + i * 0.05, s, target: null, lx: 0, lz: 0, yaw: 0 };
  });

  const showPond = (zone) => { pond.visible = (zone ?? 'mine') === 'mine'; };
  showPond(ctx.zones?.current);
  events.on('zone:enter', ({ id } = {}) => { showPond(id); if (active) stop('zone'); });

  // ------------------------------------------------------------------ the rod (viewmodel) + bobber + line
  const vm = new THREE.Group(); vm.name = 'fishing-viewmodel'; vm.scale.setScalar(VM_SCALE); vm.visible = false;
  camera.add(vm);
  const rodRoot = new THREE.Group();          // hand position + pose (camera space, natural metres ×VM_SCALE)
  vm.add(rodRoot);
  let rodJ = null, tipJ = null, crankJ = null;
  const bobber = new THREE.Group(); bobber.name = 'bobber'; bobber.visible = false; ctx.scene.add(bobber);
  const fishLib = { root: null };
  function prepVM(obj) {
    obj.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = 5;
      for (const m of [].concat(o.material)) depthHack(m);
    });
  }
  let rodLoaded = false;
  function loadRod() {
    if (rodLoaded) return;
    rodLoaded = true;
    ctx.assets?.model?.('fishing_rod')?.then?.((m) => {
      if (!m) return;
      const bob = m.getObjectByName('bobber');
      if (bob) {
        bob.removeFromParent();
        bob.position.set(0, 0, 0); bob.scale.setScalar(1.5);
        bob.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.position.y += 0.0; } });
        bobber.add(bob);
      }
      prepVM(m);
      rodRoot.add(m);
      rodJ = m.getObjectByName('rod'); tipJ = m.getObjectByName('tip'); crankJ = m.getObjectByName('crank');
    })?.catch?.(() => {});
    ctx.assets?.model?.('cave_fish')?.then?.((m) => { if (m) fishLib.root = m; })?.catch?.(() => {});
  }
  const lineGeo = new THREE.BufferGeometry();
  const LINE_N = 18;
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE_N * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#efe8d6', transparent: true, opacity: 0.75 }));
  line.frustumCulled = false; line.visible = false; line.renderOrder = 6;
  ctx.scene.add(line);

  // ------------------------------------------------------------------ UI: reel bar, catch card, hints
  injectStyle('bv-fishing', `
#bv-fish { position: absolute; left: 50%; top: 70%; transform: translateX(-50%); width: 300px; display: none; flex-direction: column; gap: 6px; align-items: stretch;
  font-family: var(--bv-font, system-ui, sans-serif); color: #f3ead8; text-shadow: 0 1px 3px #000; pointer-events: none; }
#bv-fish.on { display: flex; }
#bv-fish .hint { text-align: center; font-size: 13px; font-weight: 700; }
#bv-fish .bar { position: relative; height: 12px; border-radius: 7px; background: rgba(10,8,6,0.7); border: 1px solid rgba(255,255,255,0.25); overflow: hidden; }
#bv-fish .bar .f { position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: 7px; background: linear-gradient(90deg, #5fd38a, #ffd25a 65%, #ff5a4a); }
#bv-fish .bar .z { position: absolute; top: 0; bottom: 0; left: 82%; right: 0; background: rgba(255,60,50,0.22); }
#bv-fish .trk { position: relative; height: 18px; }
#bv-fish .trk .ln { position: absolute; left: 10px; right: 10px; top: 9px; height: 1px; background: rgba(255,255,255,0.35); }
#bv-fish .trk .you, #bv-fish .trk .fsh { position: absolute; top: 0; font-size: 15px; line-height: 18px; }
#bv-fish .trk .you { left: 0; }
#bv-fish .lbl { display: flex; justify-content: space-between; font-size: 11px; opacity: .8; }
#bv-fish-card { position: absolute; left: 50%; top: 16%; transform: translate(-50%, -8px); min-width: 280px; padding: 12px 18px; border-radius: 14px; text-align: center;
  background: rgba(18,14,11,0.86); border: 1px solid var(--fc, #ffd27a); box-shadow: 0 8px 30px rgba(0,0,0,0.5); color: #f3ead8;
  font-family: var(--bv-font, system-ui, sans-serif); opacity: 0; transition: opacity .3s, transform .3s; pointer-events: none; }
#bv-fish-card.on { opacity: 1; transform: translate(-50%, 0); }
#bv-fish-card .k { font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--fc, #ffd27a); font-weight: 800; }
#bv-fish-card .n { font-size: 22px; font-weight: 800; margin: 2px 0; }
#bv-fish-card .s { font-size: 13px; color: #d9cbb4; }
#bv-fish-card .b { font-size: 12px; color: #a89a86; font-style: italic; margin-top: 4px; }
#bv-fish-card .new { display: inline-block; margin-left: 6px; padding: 1px 7px; border-radius: 8px; background: #ffd25a; color: #2a1d0c; font-size: 11px; font-weight: 800; vertical-align: middle; }`);
  const ui = {
    root: el('div', { id: 'bv-fish' }), hint: el('div.hint'), fill: el('div.f'), fishIc: el('span.fsh', '🐟'),
    card: el('div', { id: 'bv-fish-card' }), cardT: 0,
  };
  ui.bar = el('div.bar', el('div.z'), ui.fill);
  ui.trk = el('div.trk', el('div.ln'), el('span.you', '🎣'), ui.fishIc);
  ui.root.append(ui.hint, ui.bar, el('div.lbl', el('span', 'slack'), el('span', 'line tension'), el('span', 'snap!')), ui.trk);
  const attach = () => {
    const hud = document.getElementById('bv-hud');
    if (!hud) return;
    if (ui.root.parentNode !== hud) hud.appendChild(ui.root);
    if (ui.card.parentNode !== hud) hud.appendChild(ui.card);
  };
  events.on('game:start', attach);
  setTimeout(attach, 0);
  function setHint(text, reel = false) {
    ui.hint.textContent = text;
    ui.root.classList.toggle('on', !!text);
    ui.bar.style.display = reel ? '' : 'none';
    ui.trk.style.display = reel ? '' : 'none';
    ui.root.querySelector('.lbl').style.display = reel ? '' : 'none';
  }
  function showCard(f, sizeCm, gold, isNew, best) {
    const R = RARITIES[f.rarity]?.color || f.color;
    ui.card.style.setProperty('--fc', f.rarity === 'junk' ? '#a89a86' : R);
    ui.card.innerHTML = '';
    ui.card.append(
      el('div.k', f.rarity === 'junk' ? 'Well, it\'s something' : `${RARITIES[f.rarity]?.name || f.rarity} catch`),
      el('div.n', f.name, isNew ? el('span.new', 'NEW') : null),
      el('div.s', `${sizeCm} cm · +${gold.toLocaleString('en-US')} gold${best ? ' · biggest yet!' : ''}`),
      el('div.b', f.blurb));
    ui.card.classList.add('on');
    ui.cardT = 3.6;
  }

  // ------------------------------------------------------------------ fishing state machine
  let active = false, mode = 'off', modeT = 0, holding = false;
  const startPos = new THREE.Vector3();
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const castFrom = new THREE.Vector3(), castTo = new THREE.Vector3();   // world
  const bobLocal = new THREE.Vector3(), hookLocal = new THREE.Vector3();
  let fish = null, fishId = null, sizeCm = 0, tension = 0, dist = 1, pull = 0, pullT = 0, slackT = 0, dash = 0, nibbles = 0, nibT = 0;
  let pose = { up: 0, whip: 0, jerk: 0 };
  let caughtObj = null, caughtT = 0;
  let tickT = 0;

  const hourNow = () => DAY.startHour + Math.min(1, (state.day?.t ?? 0) / DAY.length) * (DAY.endHour - DAY.startHour);
  function rollFish() {
    const night = hourNow() >= 18 || hourNow() < 8;
    const list = FISH_ORDER.map((id) => [id, FISH[id].weight * (night && FISH[id].night ? FISH[id].night : 1)]);
    let r = Math.random() * list.reduce((a, [, w]) => a + w, 0);
    for (const [id, w] of list) { if ((r -= w) <= 0) return id; }
    return 'glowfin';
  }

  function start() {
    if (active) return;
    loadRod();
    active = true; mode = 'ready'; modeT = 0; holding = false;
    ctx.player?.getEyePosition?.(startPos);
    vm.visible = true;
    pose = { up: -0.6, whip: 0, jerk: 0 };
    setHint('Click to cast — aim at the water');
    events.emit('fishing:start', {});
  }
  function stop(why = '') {
    if (!active) return;
    active = false; mode = 'off'; holding = false;
    vm.visible = false; bobber.visible = false; line.visible = false;
    setHint('');
    if (caughtObj) { caughtObj.removeFromParent(); caughtObj = null; }
    events.emit('fishing:stop', { why });
  }
  function toPondLocal(world, out) { return out.copy(world).sub(pond.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -P.facing); }
  function toPondWorld(local, out) { return out.copy(local).applyAxisAngle(new THREE.Vector3(0, 1, 0), P.facing).add(pond.position); }

  function cast() {
    ctx.player.getEyePosition(eye); ctx.player.getLookDirection(look);
    // where the look ray meets the water (clamped inside the pond, away from the rim)
    let hit = null;
    if (look.y < -0.03) { const t = (WATER_Y - eye.y) / look.y; hit = tmp.copy(eye).addScaledVector(look, t); }
    if (!hit) hit = toPondWorld(tmp2.set(0, WATER_Y, -0.2), tmp);
    toPondLocal(hit, bobLocal);
    const e = Math.hypot(bobLocal.x / (RX * 0.8), bobLocal.z / (RZ * 0.78));
    if (e > 1) { bobLocal.x /= e; bobLocal.z /= e; }
    if (bobLocal.z > 0.55) bobLocal.z = 0.55;      // never right under the jetty
    bobLocal.y = WATER_Y;
    mode = 'cast'; modeT = 0;
    tipWorld(castFrom);
    toPondWorld(bobLocal, castTo);
    bobber.visible = true; line.visible = true;
    setHint('');
    try { ctx.audio?.play?.('cast'); } catch { /* optional */ }
  }
  function tipWorld(out) {
    if (tipJ) { tipJ.updateWorldMatrix(true, false); return tipJ.localToWorld(out.copy(ROD_TIP)); }
    camera.updateWorldMatrix(true, false);
    return out.set(0.12, -0.05, -0.6).applyMatrix4(camera.matrixWorld);
  }
  function landed() {
    mode = 'wait'; modeT = 2.5 + Math.random() * 5.5; nibbles = Math.floor(Math.random() * 3); nibT = 0.8 + Math.random();
    ripple(bobLocal.x, bobLocal.z, 0.9);
    try { ctx.audio?.play?.('plop', { pos: castTo.clone() }); } catch { /* optional */ }
    setHint('Wait for the bobber to dip…');
    // a shadow wanders over to look
    const sh = shadows[Math.floor(Math.random() * shadows.length)];
    sh.target = bobLocal.clone();
  }
  function bite() {
    mode = 'bite'; modeT = 0.85;
    fishId = rollFish(); fish = FISH[fishId];
    ripple(bobLocal.x, bobLocal.z, 1.2);
    pose.jerk = 1;
    try { ctx.audio?.play?.('bite', { pos: toPondWorld(bobLocal, tmp).clone() }); } catch { /* optional */ }
    try { ctx.floaters?.show?.({ pos: toPondWorld(bobLocal, tmp).clone().setY(0.75), text: '!', cls: 'crit', life: 0.8, rise: 40, pop: 2.2, dx: 0 }); } catch { /* optional */ }
    setHint('Bite! Click now!');
  }
  function hook() {
    mode = 'reel'; tension = 0.3; dist = 1; pull = fish.pull * 0.6; pullT = 0.5; slackT = 0; dash = 0;
    sizeCm = Math.round(fish.size[0] + (fish.size[1] - fish.size[0]) * Math.pow(Math.random(), 1.6));
    hookLocal.copy(bobLocal);
    setHint(fish.pull > 0.6 ? 'A big one! Hold to reel — ease off when the line strains' : 'Hooked! Hold to reel — ease off when the line strains', true);
    try { ctx.audio?.play?.('plop', { pos: toPondWorld(bobLocal, tmp).clone() }); } catch { /* optional */ }
  }
  function lose(why) {
    mode = 'ready'; bobber.visible = false; line.visible = false; holding = false;
    const t = why === 'snap' ? 'Snap! The line broke — it got away.' : why === 'slack' ? 'The line went slack… it slipped away.' : why === 'early' ? 'Too soon! Wait for the bobber to plunge.' : 'Too slow — it stole the bait.';
    if (why === 'snap') try { ctx.audio?.play?.('snap'); } catch { /* optional */ }
    setHint(`${t} Click to cast again.`);
    ripple(bobLocal.x, bobLocal.z, 0.6);
    events.emit('fishing:lost', { why, fish: fishId });
  }
  function land() {
    const st = S();
    const depth = Math.max(0, ((state.rock?.tier || 1) - 1) * 4 + (state.rock?.layer || 0));
    const sizeK = 0.75 + 0.5 * (sizeCm - fish.size[0]) / Math.max(1, fish.size[1] - fish.size[0]);
    const gold = Math.max(1, Math.round(fish.value * (1 + 0.25 * depth) * sizeK));
    const isNew = !st.caught[fishId];
    const best = !isNew && sizeCm > (st.best[fishId] || 0);
    st.caught[fishId] = (st.caught[fishId] || 0) + 1;
    st.best[fishId] = Math.max(st.best[fishId] || 0, sizeCm);
    st.total = (st.total || 0) + 1;
    ctx.actions?.addGold?.(gold, 'fishing');
    showCard(fish, sizeCm, gold, isNew, best);
    try { ctx.audio?.play?.('catchFish'); } catch { /* optional */ }
    ripple(SHORE.x, SHORE.z - 0.1, 1.2);
    events.emit('fishing:caught', { id: fishId, size: sizeCm, gold, isNew });
    ctx.save?.save?.();
    // hold it up for a look
    mode = 'caught'; modeT = 2.6;
    bobber.visible = false; line.visible = false;
    setHint('');
    const src = fishLib.root?.getObjectByName(fishId);
    if (src) {
      const o = src.clone(true);
      o.position.set(0, 0, 0);
      // its own copies of the glowing materials, dimmed: right in front of the camera they'd bloom into blobs
      o.traverse((c) => {
        if (!c.isMesh) return;
        c.material = [].concat(c.material).map((m) => {
          if (!m?.emissive || !(m.emissiveIntensity > 0) || m.emissive.getHex() === 0) return m;
          const k = m.clone(); k.emissiveIntensity *= 0.3; return k;
        });
        if (c.material.length === 1) c.material = c.material[0];
      });
      prepVM(o);
      caughtObj = new THREE.Group();
      const spin = new THREE.Group();
      spin.rotation.y = Math.PI / 2;      // side-on: nose to the right
      spin.add(o);
      caughtObj.add(spin);
      // every catch is shown at the same size, centred on its own bounding box
      const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const sc = 0.15 / Math.max(0.05, size.x, size.y, size.z);
      o.position.copy(mid).multiplyScalar(-sc);
      o.scale.setScalar(sc);
      caughtObj.position.set(0.0, -0.05, -0.42);
      camera.add(caughtObj);
      caughtT = 0;
    }
  }

  // input: clicks drive the state machine; holding reels in
  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !active || !ctx.ui.inputActive()) return;
    holding = true;
    if (mode === 'ready') cast();
    else if (mode === 'wait') { lose('early'); }
    else if (mode === 'bite') hook();
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) holding = false; });
  window.addEventListener('blur', () => { holding = false; });

  // ------------------------------------------------------------------ interaction: the jetty
  const spot = toWorld(0, 2.6);
  function startInteract() {
    ctx.interact?.register?.({
      id: 'fishing',
      position: spot,
      radius: 3.4,
      priority: 1,
      enabled: () => {
        if ((ctx.zones?.current ?? 'mine') !== 'mine' || !ctx.player?.getEyePosition) return false;
        if (active) return true;
        ctx.player.getEyePosition(eye); ctx.player.getLookDirection(look);
        tmp.set(pond.position.x - eye.x, 0, pond.position.z - eye.z);
        const d = tmp.length();
        return d < 4.2 && (tmp.x * look.x + tmp.z * look.z) / (d * Math.hypot(look.x, look.z) || 1) > 0.55;
      },
      prompt: () => (active ? 'Put the rod away' : `Fish at Glimmer Pond${S().total ? ` · ${S().total} caught` : ''}`),
      onInteract: () => { if (active) stop('key'); else start(); },
    });
  }

  // ------------------------------------------------------------------ update
  let time = 0;
  const lineP = new THREE.Vector3(), lineA = new THREE.Vector3(), lineB = new THREE.Vector3();
  function update(dt) {
    dt = Math.min(dt, 0.1);
    time += dt;
    waterMat.uniforms.uT.value = time;
    if (ui.cardT > 0) { ui.cardT -= dt; if (ui.cardT <= 0) ui.card.classList.remove('on'); }
    // fish shadows (only worth animating when you can see the pond)
    if (pond.visible) {
      for (const s of shadows) {
        let tx, tz;
        if (s.target && active && (mode === 'wait' || mode === 'bite')) { tx = s.target.x - 0.18; tz = s.target.z + 0.05; }
        else { s.target = null; const a = time * s.sp + s.ph; tx = Math.sin(a) * RX * 0.55; tz = Math.sin(a * 1.7 + s.ph) * RZ * 0.5; }
        const dx = tx - s.lx, dz = tz - s.lz;
        s.lx += dx * Math.min(1, dt * 1.2); s.lz += dz * Math.min(1, dt * 1.2);
        if (Math.hypot(dx, dz) > 0.01) s.yaw = Math.atan2(dx, dz);
        s.m.position.x = s.lx; s.m.position.z = s.lz;
        s.m.rotation.z = s.yaw + Math.PI / 2;
        s.m.visible = !(active && mode === 'reel' && s === shadows[0]);
      }
    }
    if (!active) return;
    // walking away / a panel / another zone puts the rod away
    ctx.player.getEyePosition(eye);
    if (Math.hypot(eye.x - startPos.x, eye.z - startPos.z) > 2.2) { stop('walked'); return; }
    if (ctx.ui.isPanelOpen?.()) holding = false;

    modeT -= dt;
    let wantUp = -0.95, wantWhip = 0, bend = 0;
    if (mode === 'ready') { wantUp = -0.75; }
    else if (mode === 'cast') {
      const T = 0.75; const k = clamp(-modeT / T, 0, 1);   // modeT counts down from 0 → −T
      wantUp = k < 0.35 ? -0.1 : -1.25; wantWhip = k < 0.35 ? 0.0 : 0.25;
      if (k >= 0.35) {
        const f = ease(clamp((k - 0.35) / 0.65, 0, 1));
        bobber.position.lerpVectors(castFrom, castTo, f);
        bobber.position.y += Math.sin(f * Math.PI) * 1.6;
      } else bobber.position.copy(tipWorld(tmp));
      bobber.visible = k >= 0.4;          // world-sized: only once it has flown clear of the camera
      line.visible = k >= 0.35;
      if (k >= 1) landed();
    } else if (mode === 'wait') {
      if (modeT <= 0) bite();
      nibT -= dt;
      if (nibbles > 0 && nibT <= 0) { nibbles--; nibT = 0.9 + Math.random() * 1.2; pose.jerk = 0.35; ripple(bobLocal.x, bobLocal.z, 0.35); try { ctx.audio?.play?.('nibble', { pos: castTo.clone() }); } catch { /* optional */ } }
    } else if (mode === 'bite') {
      if (modeT <= 0) lose('slow');
    } else if (mode === 'reel') {
      // the fish's pull wanders; strong fish bolt now and then
      pullT -= dt;
      if (pullT <= 0) { pullT = 0.5 + Math.random() * 1.0; pull = fish.pull * (0.35 + Math.random() * 0.75); if (Math.random() < fish.dash) dash = 0.9; }
      dash = Math.max(0, dash - dt);
      const pNow = pull + (dash > 0 ? 0.55 : 0);   // balance (simulated): commons ~6–8 s, rares ~12 s, the koi ~20 s
      if (holding) {
        tension += (0.16 + pNow * 0.62) * dt;
        dist -= 0.24 * (1 - 0.4 * fish.pull) * dt;
      } else {
        tension -= (0.75 - pNow * 0.3) * dt;
        dist += pNow * 0.05 * dt;
      }
      tension = clamp(tension, 0, 1.05);
      slackT = tension < 0.04 ? slackT + dt : Math.max(0, slackT - dt * 2);
      if (tension >= 1) lose('snap');
      else if (slackT > 1.6 || dist > 1.2) lose('slack');
      else if (dist <= 0) land();
      if (mode === 'reel') {
        // the bobber is dragged toward the jetty, swerving as the fish fights
        const k = clamp(dist, 0, 1);
        bobLocal.lerpVectors(SHORE, hookLocal, k);
        bobLocal.x += Math.sin(time * 3.1) * 0.12 * pNow * k;
        tickT -= dt;
        if (holding && tickT <= 0) { tickT = 0.09; try { ctx.audio?.play?.('reelTick'); } catch { /* optional */ } }
        if (Math.random() < dt * (1.5 + pNow * 4)) ripple(bobLocal.x, bobLocal.z, 0.4 + pNow * 0.5);
        ui.fill.style.width = `${Math.round(clamp(tension, 0, 1) * 100)}%`;
        ui.fishIc.style.left = `${Math.round(18 + clamp(dist, 0, 1) * 262)}px`;
        bend = tension;
        wantUp = -0.7 - tension * 0.25;
      }
    } else if (mode === 'caught') {
      wantUp = -0.35;
      caughtT += dt;
      if (caughtObj) {
        const k = ease(clamp(caughtT / 0.35, 0, 1));
        caughtObj.position.set(0.15, -0.26 + 0.14 * k, -0.48);
        caughtObj.rotation.set(Math.sin(caughtT * 3) * 0.1, Math.sin(caughtT * 1.3) * 0.5, Math.sin(caughtT * 9) * 0.25 * Math.max(0, 1 - caughtT / 1.5));
      }
      if (modeT <= 0) {
        if (caughtObj) { caughtObj.removeFromParent(); caughtObj = null; }
        mode = 'ready';
        setHint('Click to cast again');
      }
    }
    // the bobber floats (bobbing, nibble dips, a plunge on the bite)
    if (mode === 'wait' || mode === 'bite' || mode === 'reel') {
      toPondWorld(bobLocal, bobber.position);
      const plunge = mode === 'bite' ? 0.07 + Math.sin(time * 30) * 0.015 : mode === 'reel' ? 0.03 + tension * 0.03 : 0;
      bobber.position.y = WATER_Y + 0.02 + Math.sin(time * 2.2) * 0.008 - pose.jerk * 0.05 - plunge;
    }
    // rod pose: springs toward the wanted angles; the tip bends under tension; the crank spins while reeling
    pose.up = approach(pose.up, wantUp, mode === 'cast' ? 16 : 7, dt);
    pose.whip = approach(pose.whip, wantWhip, 10, dt);
    pose.jerk = Math.max(0, pose.jerk - dt * 2.5);
    const m = ctx.player?.motion;
    const bob = m ? Math.sin(m.bobPhase || 0) * (m.bobAmount || 0) * 0.02 : 0;
    rodRoot.position.set(0.42, -0.62 + bob + pose.jerk * 0.03, -0.75);
    rodRoot.rotation.set(pose.up + pose.jerk * 0.18 + Math.sin(time * 1.1) * 0.015, 0.18 + pose.whip, -0.22 + Math.sin(time * 0.7) * 0.01, 'YXZ');
    if (tipJ) tipJ.rotation.x = -bend * 0.55 - pose.jerk * 0.25 + Math.sin(time * 9) * 0.03 * bend;
    if (crankJ && mode === 'reel' && holding) crankJ.rotation.x -= dt * 16;
    // the line: tip → bobber with a sag (slack) that tightens under tension
    if (line.visible) {
      tipWorld(lineA);
      lineB.copy(bobber.position).y += 0.04;
      const sag = mode === 'reel' ? 0.35 * (1 - tension) : mode === 'cast' ? 0.05 : 0.45;
      const arr = lineGeo.attributes.position.array;
      for (let i = 0; i < LINE_N; i++) {
        const t = i / (LINE_N - 1);
        lineP.lerpVectors(lineA, lineB, t);
        lineP.y -= Math.sin(t * Math.PI) * sag * Math.min(1, lineA.distanceTo(lineB) / 3);
        arr[i * 3] = lineP.x; arr[i * 3 + 1] = lineP.y; arr[i * 3 + 2] = lineP.z;
      }
      lineGeo.attributes.position.needsUpdate = true;
    }
  }

  return {
    start: startInteract, update,
    active: () => active,
    begin: start, end: stop,
    state: () => ({ mode, tension, dist, fish: fishId, holding }),
    // tests: drive the minigame without a mouse
    debug: { cast, bite: () => { if (mode === 'wait') bite(); }, hook: () => { if (mode === 'bite') hook(); }, hold: (v) => { holding = !!v; } },
  };
}
