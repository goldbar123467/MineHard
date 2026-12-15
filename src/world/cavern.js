// BEDROCK VAULT — the cavern: shell, props, stations, lighting rig, per-layer mood and post-processing.
// OWNER: agent 5. Station INTERACTION is owned elsewhere (forge → agent 3, counter + pads → agent 4); this module
// builds the visuals + colliders at the LAYOUT positions and reacts to events for ambience.
//
//   ctx.world.render()          post-processed frame (EffectComposer: HDR + MSAA → bloom → ACES output → grade)
//   ctx.world.resize(w, h)
//   ctx.world.anchors           world positions other visuals use: { anvil, forgeMouth, counterCoins, pads[] }
//   ctx.world.flash(color, k)   brief screen flash (used by fx on crits / breaks)
//   ctx.world.mood              current mood colours (accent, glow) — fx/machine models may read them
//
// Lighting: hemisphere fill (cool sky / warm ground) + one shadow-casting warm key spot on the rock + cool rim
// from the ceiling crack + flickering lanterns + forge / counter lamps + a damage-driven vein glow under the rock
// + layer accent lights near the wall crystals (+ fx's pool of 3 dynamic lights). Light COUNT never changes at
// runtime (no shader recompiles) — lights fade via intensity.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LAYOUT, LAYERS, layerDef } from '../core/data.js';
import { buildTerrain } from './terrain.js';
import { placeProps, oreMat, crystalMat, makeCrystalCluster } from './props.js';
import { wallRadiusAt, floorY, ceilingAt } from './terrain.js';
import { buildStations } from './stations.js';
import { buildAmbient } from './ambient.js';
import { createPost } from './post.js';
import { batchStatic, buildShadowProxy } from './batch.js';
import { createSimplifier } from './simplify.js';
import { focusRingMaterial } from './shaders.js';
import { createShadowZones } from './shadowZones.js';
import { carveTerrain, nearMouth } from './rooms/mouths.js';

const SPAWN_FOCUS = new THREE.Vector3(0, 2, 6);

// Per-layer mood. accent = crystals / accent lights / vein glow, rim = top-back light, fog + hemi tint the air.
const MOODS = {
  shale:   { accent: '#4fc8ff', rim: '#8ea6ff', fog: '#0b0a0a', sky: '#8a94a4', ground: '#3a2a1e', shaft: '#b9c9ff', tint: '#ff8a2c', density: 0.024, bloom: 0.75, accentI: 1.0, lantern: 1.0, hemi: 1 },
  granite: { accent: '#5aa2ff', rim: '#7fa6ff', fog: '#080a10', sky: '#6f86c4', ground: '#2a2a30', shaft: '#a9c6ff', tint: '#3a7aff', density: 0.025, bloom: 0.8, accentI: 1.15, lantern: 0.95, hemi: 1 },
  basalt:  { accent: '#38f0a0', rim: '#86d0ff', fog: '#070b0a', sky: '#6a9a98', ground: '#1e2a24', shaft: '#b4ffe6', tint: '#20d080', density: 0.026, bloom: 0.85, accentI: 1.2, lantern: 0.9, hemi: 0.95 },
  core:    { accent: '#ff5ae8', rim: '#b070ff', fog: '#10061a', sky: '#6a40a8', ground: '#2a0f30', shaft: '#ff9cf0', tint: '#c040ff', density: 0.026, bloom: 1.15, accentI: 2.2, lantern: 0.6, core: 1, hemi: 0.62 },
};

function makeEnvironment(renderer) {
  // A dark room lit by a few warm "lantern" cards and a cool skylight — gives metals cave-appropriate
  // reflections instead of a white studio. Built from RoomEnvironment's geometry idea but re-lit.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: '#16110d', side: THREE.BackSide }));
  room.position.y = 4;
  env.add(room);
  const card = (color, k, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 2, 0); env.add(m);
  };
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; card('#ff9a48', 6, 1.2, 1.6, Math.sin(a) * 9, 3, Math.cos(a) * 9); }
  card('#ff6020', 10, 2.5, 1.5, 8, 1.5, 6);
  card('#9ab4ff', 3, 6, 6, 0, 9.5, -2);
  let tex;
  try { tex = pmrem.fromScene(env, 0.04).texture; } catch { tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; }
  pmrem.dispose();
  return tex;
}

/** Caged industrial floodlight hanging from a cable, aimed at `aim`. */
function makeFloodlight(pos, aim) {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#2a2622', metalness: 0.8, roughness: 0.5 });
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.42, 14, 1, true), iron);
  housing.material.side = THREE.DoubleSide;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14), iron);
  back.position.y = -0.21;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1d6').multiplyScalar(1.3) }));
  lens.rotation.x = -Math.PI / 2; lens.position.y = 0.19;
  const head = new THREE.Group(); head.add(housing, back, lens);
  // head axis = +Y → aim it
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim.clone().sub(pos).normalize());
  head.position.copy(pos);
  const top = ceilingAt(pos.x, pos.z) + 0.3;
  const len = Math.max(0.5, top - pos.y);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), iron);
  cable.position.copy(pos).add(new THREE.Vector3(0, len / 2 + 0.1, 0));
  g.add(head, cable);
  return g;
}

export function create(ctx) {
  const { scene, renderer, camera, state } = ctx;
  const Q = ctx.quality?.tier || {};
  const root = new THREE.Group(); root.name = 'cavern';
  scene.add(root);

  const prof = ctx.params?.has?.('bvprof'); let pt = performance.now();
  const mark = (label) => { if (prof) { const n = performance.now(); console.log(`[cavern] ${label} ${(n - pt).toFixed(0)}ms`); pt = n; } };
  renderer.toneMappingExposure = 1.12;
  scene.background = new THREE.Color('#050406');
  if (!(scene.fog instanceof THREE.FogExp2)) scene.fog = new THREE.FogExp2('#0c0a0b', 0.024);
  if (Q.envMap !== false) { try { scene.environment = makeEnvironment(renderer); scene.environmentIntensity = 0.8; } catch (e) { console.warn('[cavern] env map failed', e); } }

  mark('env');
  // ------------------------------------------------------------------------------------------ geometry
  const terrain = buildTerrain(ctx);
  // tunnel mouths (rooms.js builds the portals): open the wall behind each arch, flatten the corridor floor
  try { const st = carveTerrain(terrain); if (prof) console.log('[cavern] tunnel carve', st); } catch (e) { console.warn('[cavern] tunnel carve failed', e); }
  // medium tier: the cave shell + floor fill most of the screen → Lambert (normal map kept) instead of full PBR
  if (Q.lambertTerrain && !Q.lambert) createSimplifier(terrain.group, { keepNormalMap: true });
  mark('terrain');
  const lights = { lanterns: [], forge: null, counter: null };
  const props = placeProps(ctx, root);
  mark('props');
  // low tier: station lamps stay emissive only (every real light costs every lit pixel)
  const stations = buildStations(ctx, root, (kind, light) => {
    if (Q.stationLights === false) { light.removeFromParent(); lights[kind] = null; return; }
    lights[kind] = light;
  });
  mark('stations');
  // everything placed so far is static scenery (props, stations, pads) except the swinging lanterns → batch it
  const batchRoots = [...root.children];
  const ambient = buildAmbient(ctx, root, { tips: terrain.stalactiteTips, forge: stations.forge });
  mark('ambient');

  // ---- crystal-core payoff: pink clusters that grow out of the walls / floor edge while the core is exposed
  const coreMat = crystalMat.clone(); coreMat.emissive.set('#ff5ae8'); coreMat.color.set('#3a1240');
  const coreCrystals = [];
  for (let i = 0; i < 18; i++) {
    let a = (i / 18) * Math.PI * 2 + 0.17 * Math.sin(i * 7.1);
    // keep the tunnel mouths clear
    for (let k = 0; k < 4 && nearMouth(THREE.MathUtils.radToDeg(a), 13); k++) a += THREE.MathUtils.degToRad(9);
    const onFloor = i % 3 !== 0;
    const y = onFloor ? 0 : 1.2 + (i % 5) * 0.9;
    const r = onFloor ? 14.4 + (i % 4) * 0.35 : wallRadiusAt(y, a) - 0.2;
    const c = makeCrystalCluster(40 + i);
    c.traverse((o) => { if (o.isMesh && o.material === crystalMat) o.material = coreMat; });
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    c.position.set(x, onFloor ? floorY(x, z) - 0.05 : y, z);
    const out = new THREE.Vector3(-Math.sin(a), onFloor ? 2.5 : 0.5, -Math.cos(a)).normalize();
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out);
    c.userData.size = onFloor ? 1.1 + (i % 3) * 0.35 : 0.8 + (i % 2) * 0.4;
    c.userData.delay = (i % 6) * 0.12;
    c.visible = false;
    root.add(c);
    coreCrystals.push(c);
  }
  let coreK = 0, coreT = 0;

  // ------------------------------------------------------------------------------------------ lights
  // fewer real lights on cheaper tiers → a brighter hemisphere keeps the cave readable
  let hemiBoost = Q.hemiBoost ?? 1;
  const hemi = new THREE.HemisphereLight('#8a94a4', '#3a2a1e', 2.4 * hemiBoost);
  scene.add(hemi);

  // key: warm-white spot high above the spawn side, aimed at the rock — the only real shadow caster
  const key = new THREE.SpotLight('#ffd9b0', 420, 40, 0.78, 0.8, 2);
  key.position.set(5.8, 8.7, 10.6);
  key.target.position.set(0, 2.1, 0);
  key.castShadow = Q.shadows !== false;
  key.shadow.mapSize.set(Q.shadowSize || 2048, Q.shadowSize || 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = (Q.shadowSize || 2048) >= 2048 ? 4 : 2;
  key.shadow.camera.near = 4; key.shadow.camera.far = 32;
  scene.add(key, key.target);

  // fill: softer, wider, no shadows — lights the work floor between spawn, pads and rock
  const fill = new THREE.SpotLight('#ffe6c8', 170, 34, 0.95, 1.0, 2);
  fill.position.set(-6.2, 9.4, 8.6);
  fill.target.position.set(0.5, 0, 3.5);
  if (Q.fill !== false) scene.add(fill, fill.target);
  else key.intensity *= 1.25; // the key covers the work floor on its own
  // visible floodlight housings that motivate the key + fill
  for (const L of [key, fill]) { const fl = makeFloodlight(L.position, L.target.position); root.add(fl); batchRoots.push(fl); }

  // rim / skylight: cool light falling through the ceiling crack behind the rock
  const rim = new THREE.DirectionalLight('#8ea6ff', 1.6);
  rim.position.copy(ambient.crack).add(new THREE.Vector3(-2, 2, -6));
  rim.target.position.set(0.5, 1.5, 2);
  scene.add(rim, rim.target);

  // vein glow: coloured light hugging the rock's front, grows as the rock is damaged
  const veinGlow = new THREE.PointLight('#ff9a3c', 0, 9, 2);
  veinGlow.position.set(0, 1.0, 6.0);
  scene.add(veinGlow);

  // accent lights near wall crystal clusters (layer colour)
  const accents = Q.accentLights === false ? [] : [new THREE.PointLight('#ff9a3c', 8, 12, 2), new THREE.PointLight('#ff9a3c', 8, 12, 2)];
  if (accents.length) {
    accents[0].position.set(-9.5, 2.2, -10.5);
    accents[1].position.set(11.5, 2.8, -7.5);
    scene.add(...accents);
  }


  // lanterns: every lantern's glass flickers, but only a FIXED POOL of real point lights exists (Q.lanternLights per
  // tier). Every 0.3 s the pool picks the lanterns nearest the camera and cross-fades onto them, so nothing pops and
  // the shaders never loop over a dozen far-away lights. (The pool size never changes → no shader recompiles.)
  for (const l of props.lanterns) lights.lanterns.push({ glass: l.glass, phase: l.phase, base: 26, group: l.group, src: l });
  const byNearness = lights.lanterns.slice().sort((a, b) => a.src.anchor.distanceTo(SPAWN_FOCUS) - b.src.anchor.distanceTo(SPAWN_FOCUS));
  const lanternPool = [];
  for (let i = 0; i < Math.min(lights.lanterns.length, Q.lanternLights ?? 0); i++) {
    const pl = new THREE.PointLight('#ff9a48', 0, 13, 2);
    pl.position.copy(byNearness[i].src.anchor);
    root.add(pl);
    lanternPool.push({ light: pl, owner: byNearness[i], w: 1 });
  }
  const wanted = [], camPos = new THREE.Vector3();
  let poolT = 0;
  function updateLanternPool(dt, t) {
    if (!lanternPool.length) return;
    poolT -= dt;
    if (poolT <= 0) {       // the N lanterns nearest the camera (insertion into a tiny sorted list — no allocations)
      poolT = 0.3;
      ctx.camera?.getWorldPosition(camPos);
      wanted.length = 0;
      for (const l of lights.lanterns) {
        l.d2 = l.src.anchor.distanceToSquared(camPos);
        let i = wanted.length;
        while (i > 0 && wanted[i - 1].d2 > l.d2) i--;
        if (i < lanternPool.length) { wanted.splice(i, 0, l); if (wanted.length > lanternPool.length) wanted.length = lanternPool.length; }
      }
    }
    for (const p of lanternPool) {
      const want = wanted.includes(p.owner);
      p.w = want ? Math.min(1, p.w + dt * 2.5) : Math.max(0, p.w - dt * 3.5);
      if (!want && p.w === 0) {    // faded out: hand this light to a wanted lantern nobody holds yet
        for (const l of wanted) if (!lanternPool.some((q) => q.owner === l)) { p.owner = l; p.light.position.copy(l.src.anchor); break; }
      }
      p.light.intensity = p.owner.base * flick(t, p.owner.phase) * mood.lantern * p.w;
    }
  }

  // ------------------------------------------------------------------------------------------ focus highlight
  const focusRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), focusRingMaterial({ color: '#ffb347' }));
  focusRing.rotation.x = -Math.PI / 2; focusRing.position.y = 0.03; focusRing.renderOrder = 4;
  root.add(focusRing);
  let focusId = null, focusFromEvent = null, focusK = 0;
  ctx.events.on('interact:focus', ({ id } = {}) => { focusFromEvent = id ?? null; });
  function focusTarget(id) {
    if (!id) return null;
    if (id === 'forge') return { x: LAYOUT.forge.x, z: LAYOUT.forge.z, r: 2.1, color: '#ff8a3c' };
    if (id === 'shop') return { x: LAYOUT.shop.x, z: LAYOUT.shop.z, r: 2.1, color: '#ffd25e' };
    if (id === 'fuser' && LAYOUT.fuser) return { x: LAYOUT.fuser.x, z: LAYOUT.fuser.z, r: 1.6, color: '#c061ff' };
    if (id === 'workshop' && LAYOUT.workshop) return { x: LAYOUT.workshop.x, z: LAYOUT.workshop.z, r: 1.6, color: '#ffb52e' };
    if (id === 'chest') return { x: LAYOUT.chestPos.x, z: LAYOUT.chestPos.z, r: 1.3, color: '#ffd25e' };
    const m = /^pad-(\d)$/.exec(id);
    if (m) { const p = LAYOUT.pads[+m[1]]; if (p) return { x: p.x, z: p.z, r: LAYOUT.padRadius * 1.45, color: '#3fd8ff' }; }
    return null;
  }

  // ------------------------------------------------------------------------------------------ mood
  const mood = {
    accent: new THREE.Color(MOODS.shale.accent), rim: new THREE.Color(MOODS.shale.rim), fog: new THREE.Color(MOODS.shale.fog),
    sky: new THREE.Color(MOODS.shale.sky), ground: new THREE.Color(MOODS.shale.ground), shaft: new THREE.Color(MOODS.shale.shaft),
    tint: new THREE.Color(MOODS.shale.tint), density: MOODS.shale.density, bloom: MOODS.shale.bloom, accentI: 1, lantern: 1, core: 0, hemi: 1,
    glow: new THREE.Color(LAYERS[0].colors.glow),
  };
  let target = MOODS.shale;
  let targetGlow = new THREE.Color(LAYERS[0].colors.glow);
  let surge = 0; // brief brightening when a new layer rises / the core is breached
  // mood follows the rolled rock type: base mood by style, accent / tint / glow from the type's own colours
  const STYLE_MOOD = { strata: 'shale', blocky: 'granite', columnar: 'basalt', crystal: 'core' };
  function setLayer(layerIndex, instant, tier = state.rock?.tier ?? 1) {
    const L = layerDef(tier, layerIndex);
    const base = MOODS[STYLE_MOOD[L.style]] || MOODS[L.key] || MOODS.shale;
    target = L.style === 'crystal' || L.rockRarity !== 'common'
      ? { ...base, accent: L.colors.glow, tint: L.colors.vein, shaft: base.shaft }
      : base;
    targetGlow = new THREE.Color(L.colors.glow);
    if (L.style === 'crystal') { coreMat.emissive.set(L.colors.vein); coreMat.color.set(L.colors.rockDark); }
    if (instant) blendMood(1);
  }
  const tmpC = new THREE.Color();
  function blendMood(k) {
    for (const key of ['accent', 'rim', 'fog', 'sky', 'ground', 'shaft', 'tint']) mood[key].lerp(tmpC.set(target[key]), k);
    mood.glow.lerp(targetGlow, k);
    mood.density += (target.density - mood.density) * k;
    mood.bloom += (target.bloom - mood.bloom) * k;
    mood.accentI += (target.accentI - mood.accentI) * k;
    mood.lantern += (target.lantern - mood.lantern) * k;
    mood.core += ((target.core || 0) - mood.core) * k;
    mood.hemi += ((target.hemi ?? 1) - mood.hemi) * k;
  }
  ctx.events.on('rock:layerStart', ({ layerIndex, tier, fromLoad }) => { setLayer(layerIndex, !!fromLoad, tier); if (!fromLoad) surge = 1; });
  ctx.events.on('tier:complete', () => { surge = 1.6; });
  setLayer(state.rock?.layer ?? 0, true);

  // forge flare on upgrades
  let forgeFlare = 0;
  ctx.events.on('card:upgraded', () => { forgeFlare = 1; ambient.boostEmbers(1.5); });
  let counterFlare = 0;
  ctx.events.on('card:sold', () => { counterFlare = 1; });

  // ------------------------------------------------------------------------------------------ static batching
  // once the Blender GLBs have replaced the procedural props, merge unmoving meshes by material (draw calls ~180 → ~40)
  let batchStats = null;
  const batched = (ctx.assets?.settled?.() ?? Promise.resolve()).then(() => {
    try {
      // lower tiers freeze the lantern sway so the lanterns batch too (their glass still flickers per material)
      const swing = (Q.decor ?? 1) >= 1;
      // + the tunnel portals' static decor (rooms.js) — it shares most materials with the cave props
      const extra = ctx.rooms?.mineStatic ? [ctx.rooms.mineStatic] : [];
      // build-site pads toggle between the site and the real pad, so they stay out of the merge
      const sites = stations.pads.filter((p) => p.buildSite).flatMap((p) => [p.holder, p.site]);
      batchStats = batchStatic([...batchRoots, ...extra], root, { exclude: [...(swing ? props.lanterns.map((l) => l.group) : []), ...sites], bakeColors: !!ctx.quality?.tier?.lambert });
      if (Q.shadows !== false) buildShadowProxy(root);   // the static batch casts as one mesh (shadow pass: ~56 draws → 1)
      if (ctx.params?.has?.('bvprof')) console.log('[cavern] static batch', batchStats);
    } catch (err) { console.warn('[cavern] static batching skipped', err); }
  }).then(() => ctx.rooms?.batched);

  // ------------------------------------------------------------------------------------------ post
  let post = null;
  if (Q.post !== false) { try { post = createPost(ctx); } catch (e) { console.warn('[cavern] post-processing unavailable, plain render', e); } }
  // without post-processing: vignette + screen flashes as cheap CSS overlays (composited, no GPU pass)
  let cssFlash = null;
  function cssOverlays() {
    if (cssFlash) return;
    const vig = document.createElement('div');
    vig.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse 75% 70% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)';
    cssFlash = document.createElement('div');
    cssFlash.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;mix-blend-mode:screen;transition:opacity 0.35s ease-out';
    document.body.append(vig, cssFlash);
  }
  if (!post) cssOverlays();

  // the quality monitor found this machine too slow for its tier → switch to the low tier live
  ctx.quality?.onDowngradeSuggested?.(() => {
    if (post) { try { post.dispose(); } catch { /* ignore */ } post = null; }
    cssOverlays();
    renderer.shadowMap.enabled = false;
    key.castShadow = false;
    if (fill.parent) { fill.removeFromParent(); fill.target.removeFromParent(); key.intensity *= 1.25; }
    for (const kind of ['forge', 'counter']) { lights[kind]?.removeFromParent(); lights[kind] = null; }
    for (const p of lanternPool) p.light.removeFromParent();
    lanternPool.length = 0;
    for (const a of accents) a.removeFromParent();
    accents.length = 0;
    hemiBoost = Q.hemiBoost ?? 1.55;
    scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; });
    ctx.ui?.toast?.('Graphics lowered to keep the game smooth — change it in the pause menu', 'info', 4200);
  });
  function domFlash(color, k = 0.25) {
    if (!cssFlash) return;
    cssFlash.style.transition = 'none';
    cssFlash.style.background = `radial-gradient(ellipse at center, transparent 30%, ${color} 140%)`;
    cssFlash.style.opacity = String(Math.min(0.85, k * 2.2));
    void cssFlash.offsetWidth;
    cssFlash.style.transition = 'opacity 0.35s ease-out';
    cssFlash.style.opacity = '0';
  }
  const clock = { t: 0 };

  // ------------------------------------------------------------------------------------------ update
  const flick = (t, ph) => 0.82 + 0.1 * Math.sin(t * 7.1 + ph) + 0.06 * Math.sin(t * 13.3 + ph * 2.3) + 0.05 * Math.sin(t * 23.7 + ph * 0.7);
  function padOccupied(i) {
    try { if (ctx.actions?.machineOnPad) return !!ctx.actions.machineOnPad(i); } catch { /* fallthrough */ }
    return (state.machines || []).some((m) => m.pad === i);
  }

  // ------------------------------------------------------------------------------------------ rooms (zones)
  // While the player is in a room (ctx.zones.current !== 'mine'), the mine's own lights move there and take the
  // room's mood (ctx.rooms.mood(zone)): the key spot (+ its shadows) and fill become the room's top light, the rim
  // directional tints it, and the point lights (vein glow, forge / counter lamps, accents, lantern lights — whatever
  // this tier has) become the room's braziers / lamps. The light COUNT never changes, so no shader recompiles, and the
  // rooms add no lights of their own (low tier: key + vein glow + hemisphere only).
  let roomZone = null;
  let roomMood = null;
  const saved = new Map();
  const roomPoints = () => [veinGlow, lights.forge, lights.counter, ...accents, ...lanternPool.map((p) => p.light)].filter((l) => l && l.parent);
  const remember = (L) => {
    if (saved.has(L)) return;
    saved.set(L, { pos: L.position.clone(), target: L.target?.position?.clone(), distance: L.distance, decay: L.decay, angle: L.angle, penumbra: L.penumbra, near: L.shadow?.camera?.near });
  };
  const toLocal = (L, p) => (L.parent && L.parent !== scene ? L.parent.worldToLocal(p.clone()) : p);
  function aimSpot(L, def) {
    if (!def || !L.parent) { L.intensity = 0; return; }
    L.position.copy(toLocal(L, def.pos));
    L.target.position.copy(def.target);
    L.color.set(def.color);
    L.angle = def.angle ?? L.angle; L.penumbra = def.penumbra ?? L.penumbra; L.distance = def.distance ?? L.distance;
    if (L.shadow?.camera) { L.shadow.camera.near = 0.6; L.shadow.camera.updateProjectionMatrix(); }
  }
  function enterRoom(zone) {
    roomMood = ctx.rooms?.mood?.(zone) || null;
    roomZone = zone;
    if (!roomMood) return;
    for (const L of [key, fill, rim, ...roomPoints()]) remember(L);
    aimSpot(key, roomMood.key);
    aimSpot(fill, roomMood.fill);
    rim.position.copy(roomMood.rim?.from ?? rim.position); rim.target.position.copy(roomMood.rim?.to ?? rim.target.position);
    const pts = roomPoints();
    pts.forEach((L, i) => {
      const slot = roomMood.points?.[i];
      L.userData.roomSlot = slot || null;
      if (!slot) { L.intensity = 0; return; }
      L.position.copy(toLocal(L, slot.pos)); L.color.set(slot.color); L.distance = slot.distance ?? 9; L.decay = 2;
    });
    focusRing.visible = false;
    renderer.toneMappingExposure = roomMood.exposure ?? 1.12;
  }
  function leaveRoom() {
    for (const [L, s] of saved) {
      L.position.copy(s.pos);
      if (s.target && L.target) L.target.position.copy(s.target);
      if (s.distance !== undefined) L.distance = s.distance;
      if (s.decay !== undefined) L.decay = s.decay;
      if (s.angle !== undefined) L.angle = s.angle;
      if (s.penumbra !== undefined) L.penumbra = s.penumbra;
      if (s.near !== undefined && L.shadow?.camera) { L.shadow.camera.near = s.near; L.shadow.camera.updateProjectionMatrix(); }
      L.userData.roomSlot = null;
    }
    saved.clear();
    key.color.set('#ffd9b0'); key.intensity = Q.fill !== false ? 420 : 420 * 1.25;
    fill.color.set('#ffe6c8'); fill.intensity = 170;
    renderer.toneMappingExposure = 1.12;
    roomZone = null; roomMood = null;
  }
  const tmpFog = new THREE.Color();
  function updateRoom(dt, t) {
    const R = roomMood;
    if (!R) return;
    if (scene.fog?.isFogExp2) { scene.fog.color.set(R.fog); scene.fog.density = R.density; }
    scene.background?.copy?.(tmpFog.set(R.fog)).multiplyScalar(0.5);
    hemi.color.set(R.sky); hemi.groundColor.set(R.ground);
    hemi.intensity = 2.4 * (R.hemi ?? 1) * hemiBoost;
    rim.color.set(R.rim?.color ?? '#000000'); rim.intensity = R.rim?.intensity ?? 0;
    const slow = 0.92 + 0.08 * Math.sin(t * 0.9);
    if (R.key) { key.intensity = R.key.intensity * (Q.fill !== false ? 1 : 1.25) * (R.key.flicker ? flick(t * 0.7, 3.3) : slow); if (R.key.color) key.color.set(R.key.color); }
    if (R.fill && fill.parent) fill.intensity = R.fill.intensity * slow;
    for (const L of roomPoints()) {
      const s = L.userData.roomSlot;
      if (!s) { L.intensity = 0; continue; }
      const f = s.flicker ? 1 - s.flicker + s.flicker * flick(t * 1.15, L.id * 1.7) : 1;
      L.intensity = s.intensity * f;
    }
    if (post) { post.bloom.strength = R.bloom ?? 0.8; post.grade.uniforms.uTint.value.set(R.tint ?? '#ffffff'); }
  }

  let lightBoost = 1;          // Mine Services lighting level (mineAir.js) — scales the hemisphere + fill, no new lights
  // only the current zone's meshes cast into the key spot's shadow map (see shadowZones.js)
  const shadowZones = createShadowZones(scene);

  // low tier: Lambert everywhere except custom shaders (created lazily so every module's materials exist)
  let simplifier = null;

  function update(dt, t) {
    clock.t = t;
    if (Q.lambert) { if (!simplifier) simplifier = createSimplifier(scene); simplifier.update(dt); }
    const zone = ctx.zones?.current ?? 'mine';
    if (key.castShadow) shadowZones.update(dt, zone);
    if (zone !== (roomZone ?? 'mine')) { if (roomZone) leaveRoom(); if (zone !== 'mine') enterRoom(zone); }
    if (roomZone) { updateRoom(dt, t); return; }
    blendMood(1 - Math.exp(-dt * 1.4));
    surge = Math.max(0, surge - dt * 0.5);

    // fog + hemisphere + rim follow the mood
    if (scene.fog?.isFogExp2) { scene.fog.color.copy(mood.fog); scene.fog.density = mood.density; }
    scene.background?.copy?.(mood.fog).multiplyScalar(0.5);
    hemi.color.copy(mood.sky); hemi.groundColor.copy(mood.ground);
    hemi.intensity = (2.4 * mood.hemi + surge * 0.8) * hemiBoost * lightBoost;
    if (fill.parent) fill.intensity = 170 * lightBoost;          // Mine Services lighting brightens the work floor
    rim.color.copy(mood.rim);
    rim.intensity = 1.6 + surge * 1.2;
    ambient.setShaftColor(mood.shaft);

    // accent lights + crystals + ore in the minecart glow with the layer
    const breathe = 0.85 + 0.15 * Math.sin(t * 1.3);
    for (let i = 0; i < accents.length; i++) { accents[i].color.copy(mood.accent); accents[i].intensity = 9 * mood.accentI * (breathe + 0.1 * Math.sin(t * 2.1 + i)) * (1 + surge); }
    crystalMat.emissive.copy(mood.accent);
    crystalMat.emissiveIntensity = (2.0 + 0.4 * Math.sin(t * 1.1)) * (0.8 + mood.accentI * 0.4) * (1 + surge * 0.8);
    oreMat.emissive.copy(mood.glow);

    // crystal core: clusters grow in, everything breathes on a slow heartbeat
    coreK = mood.core;
    if (coreK > 0.01) coreT += dt; else coreT = 0;
    const beat = Math.pow(Math.max(0, Math.sin(t * 2.2)), 8) + 0.6 * Math.pow(Math.max(0, Math.sin(t * 2.2 - 0.5)), 8);
    for (const c of coreCrystals) {
      const g = THREE.MathUtils.clamp((coreT - c.userData.delay) / 1.6, 0, 1) * coreK;
      c.visible = g > 0.01;
      if (c.visible) c.scale.setScalar(c.userData.size * (1 - Math.pow(1 - g, 3)));
    }
    coreMat.emissiveIntensity = (2.2 + beat * 2.5) * coreK;
    if (coreK > 0.01) for (const a of accents) a.intensity *= 1 + beat * 0.8 * coreK;

    // vein glow under the rock grows with damage
    const hpFrac = state.rock?.maxHp ? state.rock.hp / state.rock.maxHp : 1;
    const intact = state.rock?.phase === 'intact';
    const dmg = intact ? 1 - hpFrac : 0;
    veinGlow.color.copy(mood.glow);
    veinGlow.intensity = (intact ? 1.5 + dmg * 16 : 6 + 2 * Math.sin(t * 3)) * (0.9 + 0.1 * Math.sin(t * 5.3)) * (1 + surge) * (1 + coreK * (0.8 + beat));

    // lanterns
    updateLanternPool(dt, t);
    for (const l of lights.lanterns) {
      const f = flick(t, l.phase);
      l.glass.emissiveIntensity = 2.6 * f;
      if ((Q.decor ?? 1) >= 1) l.group.rotation.z = Math.sin(t * 0.7 + l.phase) * 0.03;
      for (const g of l.src.glb) g.m.emissiveIntensity = g.base * f;
    }
    for (const m of props.glbCrystalMats) { m.emissive?.copy?.(mood.accent); }

    // forge: flickering coals + flames, flare on upgrade
    forgeFlare = Math.max(0, forgeFlare - dt * 1.1);
    const fz = stations.forge;
    if (fz) {
      const f = flick(t * 1.3, 1.7);
      if (lights.forge) lights.forge.intensity = 15 * f * (1 + forgeFlare * 3.5) + (focusId === 'forge' ? 8 : 0);
      fz.coalsMat.emissiveIntensity = 2.4 * f * (1 + forgeFlare * 1.5);
      for (const m of fz.glbCoals) m.emissiveIntensity = 2.4 * f * (1 + forgeFlare * 1.5);
      fz.backGlow.material.opacity = 0.6 + 0.25 * f;
      for (const m of fz.flames) { m.uniforms.uTime.value = t; m.uniforms.uIntensity.value = 2.4 * (1 + forgeFlare * 1.2); }
      fz.sign.mat.emissiveIntensity = 0.6 + (focusId === 'forge' ? 0.3 * focusK : 0) + forgeFlare * 0.3;
    }
    counterFlare = Math.max(0, counterFlare - dt * 1.5);
    const cz = stations.counter;
    if (cz) {
      const f = flick(t * 0.6, 4.2);
      if (lights.counter) lights.counter.intensity = 9 * (0.92 + 0.08 * f) * (1 + counterFlare * 0.8) + (focusId === 'shop' ? 5 : 0);
      cz.lampGlass.emissiveIntensity = 3 * (0.92 + 0.08 * f);
      cz.sign.mat.emissiveIntensity = 0.6 + (focusId === 'shop' ? 0.3 * focusK : 0) + counterFlare * 0.25;
    }

    // focus: prefer the event, fall back to polling the interact module
    let fid = focusFromEvent;
    if (fid == null) { try { fid = ctx.interact?.current?.()?.id ?? null; } catch { fid = null; } }
    if (fid !== focusId) { focusId = fid; focusK = 0; }
    focusK = Math.min(1, focusK + dt * 5);
    const ft = focusTarget(focusId);
    const fm = focusRing.material.uniforms;
    fm.uTime.value = t;
    if (ft) {
      focusRing.visible = true;
      focusRing.position.set(ft.x, 0.03, ft.z);
      focusRing.scale.setScalar(ft.r * 2);
      fm.uColor.value.set(ft.color);
      fm.uAlpha.value = focusK * (0.42 + 0.08 * Math.sin(t * 5));
    } else {
      fm.uAlpha.value = Math.max(0, fm.uAlpha.value - dt * 4);
      focusRing.visible = fm.uAlpha.value > 0.01;
    }

    // pads: pulse when a machine is waiting in stock and the pad is empty; dim when occupied
    const stock = (state.machineStock || []).length > 0;
    for (const p of stations.pads) {
      if (p.buildSite && !p.holder.visible) continue;
      const occ = padOccupied(p.index);
      const want = stock && !occ;
      const foc = focusId === `pad-${p.index}` ? 1 : 0;
      p.focus += (foc - p.focus) * Math.min(1, dt * 8);
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.2 + p.index * 0.6);
      const goal = occ ? 0.35 : want ? 1.2 + pulse * 2.4 : 0.9;
      p.level += (goal - p.level) * Math.min(1, dt * 6);
      p.glowMat.emissiveIntensity = p.level + p.focus * 1.8;
      p.beaconMat.uniforms.uTime.value = t;
      p.beaconMat.uniforms.uIntensity.value = (want ? 0.25 + pulse * 0.35 : 0) + p.focus * (occ ? 0.05 : 0.3);
      p.beacon.visible = p.beaconMat.uniforms.uIntensity.value > 0.005;
    }

    ambient.update(dt, t);
    if (post) {
      post.bloom.strength = mood.bloom * (1 + surge * 0.35);
      post.grade.uniforms.uTint.value.copy(mood.tint);
    }
  }

  function render() {
    if (!post) { renderer.render(scene, camera); return; }
    post.render(clock.t);
  }
  function resize(w, h) { post?.resize(w, h); }

  const anchors = {
    get anvil() { return stations.forge?.anvilWorld?.clone() ?? new THREE.Vector3(LAYOUT.forge.x, 0.9, LAYOUT.forge.z); },
    get forgeMouth() { return stations.forge?.mouthWorld?.clone() ?? new THREE.Vector3(LAYOUT.forge.x, 0.6, LAYOUT.forge.z); },
    get counterCoins() { return stations.counter?.coinsWorld?.clone() ?? new THREE.Vector3(LAYOUT.shop.x, 1.1, LAYOUT.shop.z); },
    pads: LAYOUT.pads.map((p) => new THREE.Vector3(p.x, 0.1, p.z)),
  };

  return {
    update, render, resize, anchors, mood, ambient,
    setLightBoost(k) { lightBoost = Math.max(0.5, Math.min(2, k || 1)); },
    flash: (color, k) => (post ? post.flash(color, k) : domFlash(color, k)),
    lights: { key, fill, rim, hemi, veinGlow, accents },
    get post() { return post; },
    batched, get batchStats() { return batchStats; },
    terrain,
  };
}
