// BEDROCK VAULT — bootstrap + game loop. OWNER: lead.
//
// Module contract: every module file exports `create(ctx)` returning an object that may have
//   update(dt, t)   called every frame (after the game has started)
//   start()         called once after ALL modules are created (safe place to touch other modules)
// During create(), only use ctx.THREE/scene/camera/renderer/state/events/data/actions/ui/save/assets/
// addCollider — other modules may not exist yet. Register interactables (ctx.interact.register) and touch
// any other ctx.<module> lazily: inside start(), update(), or event handlers.

import * as THREE from 'three';
import * as data from './core/data.js';
import { createEvents } from './core/events.js';
import { createState, createSaveSystem } from './core/state.js';
import { createActions } from './core/actions.js';
import { createCombat } from './core/combat.js';
import { createProgression } from './core/progression.js';
import { createAssets } from './core/assets.js';
import { createQuality } from './core/quality.js';
import { createHoloCardMesh } from './cards/cardArt.js';
import { createUI } from './ui/ui.js';
import { createObjectives } from './ui/objectives.js';
import { createTutorial } from './ui/tutorial.js';
import { createZones } from './core/zones.js';
import { create as createRooms } from './world/rooms.js';
import { create as createArena } from './arena/arena.js';
import { create as createGems } from './gems/gems.js';
import { create as createGear } from './gear/gear.js';
import { create as createUndertown } from './world/undertown.js';
import { create as createRails } from './rails/rails.js';
import { create as createBusiness } from './business/business.js';
import { create as createGacha } from './gacha/gacha.js';
import { create as createLogistics } from './logistics/logistics.js';
import { create as createTitle } from './ui/title.js';

import { create as createWorld } from './world/cavern.js';
import { create as createAudio } from './world/audio.js';
import { create as createFx } from './world/fx.js';
import { create as createFloaters } from './world/floaters.js';
import { create as createMachineModels } from './world/machineModels.js';
import { create as createInteract } from './player/interact.js';
import { create as createPlayer } from './player/controls.js';
import { create as createPickaxe } from './player/pickaxe.js';
import { create as createHud } from './ui/hud.js';
import { create as createCards } from './cards/cards.js';
import { create as createForge } from './cards/forge.js';
import { create as createFuser } from './cards/fuser.js';
import { create as createDrops } from './rock/drops.js';
import { create as createRock } from './rock/rock.js';
import { create as createChest } from './rock/chest.js';
import { create as createShop } from './economy/shop.js';
import { create as createIdle } from './economy/idle.js';
import { create as createWorkshop } from './economy/workshop.js';
import { create as createFleet } from './economy/fleet.js';
import { create as createJournal } from './ui/journal.js';
import { create as createPhoto } from './ui/photo.js';
import { create as createMineAir } from './world/mineAir.js';
import { create as createCat } from './world/cat.js';
import { create as createOreLift } from './world/oreLift.js';
import { create as createCritters } from './world/critters.js';
import { create as createSeam } from './rock/richSeam.js';
import { create as createHoliday } from './world/holiday.js';
import { create as createDecor } from './world/decor.js';
import { create as createOreRail } from './world/oreRail.js';
import { create as createTownsfolk } from './world/townsfolk.js';
import { create as createSaveTransfer } from './ui/saveTransfer.js';
import { create as createFishing } from './world/fishing.js';
import { create as createBuildBoard } from './world/buildBoard.js';
import { create as createVistas } from './world/vistas.js';
import { create as createRank } from './progress/rank.js';
import { create as createMachines } from './economy/machines.js';

const params = new URLSearchParams(location.search);
const errorsSeen = new Set();

// ---------------------------------------------------------------------------- renderer
// quality tier is chosen before the context exists (antialias / shadow setup can't change later)
const quality = createQuality(params);
const Q = quality.tier;
document.documentElement.classList.add(`bv-q-${quality.level}`);
// low / safe: no always-running CSS effects (they repaint every frame on Chromebook GPUs)
if (Q.lambert) {
  const st = document.createElement('style');
  st.textContent = `
  .bv-card .bv-holo-sweep { display: none !important; }
  .bv-card.holo-idle:not(.holo-on) .bv-holo-foil, .bv-card.holo-idle:not(.holo-on) .bv-holo-glitter, .bv-card.holo-idle:not(.holo-on) .bv-holo-burst { opacity: 0 !important; }
  .bv-card.r-legendary .bv-card-face, .bv-card .bv-badge.new, .bv-cr-rays, .bv-cr-flip.up .face.front, .bve-dot.on { animation: none !important; }
  .bv-panel { box-shadow: 0 8px 24px rgba(0,0,0,0.55) !important; }`;
  document.head.appendChild(st);
}
const renderer = new THREE.WebGLRenderer({ antialias: Q.antialias, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(quality.pixelRatio());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !!Q.shadows;
renderer.shadowMap.type = Q.shadowSize >= 2048 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
// shadows re-render every Nth frame on mid tiers (the rock and machines move slowly)
renderer.shadowMap.autoUpdate = Q.shadowEvery <= 1;
renderer.domElement.id = 'bv-canvas';
document.body.appendChild(renderer.domElement);

// ---------------------------------------------------------------------------- resilience
// A message box for fatal problems (GPU reset, script errors) so a crash is never just a frozen screen.
function showFatal(title, detail) {
  if (document.getElementById('bv-fatal')) return;
  const box = document.createElement('div');
  box.id = 'bv-fatal';
  box.style.cssText = 'position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;background:rgba(5,4,3,0.86);font-family:system-ui,sans-serif;color:#efe6da;text-align:center;padding:24px';
  box.innerHTML = `<div style="max-width:520px"><div style="font-size:28px;font-weight:800;color:#ffb347;letter-spacing:0.08em">${title}</div>
    <div style="margin:12px 0 18px;color:#c9bca9;line-height:1.5">Your progress is saved. The game will restart in Safe graphics mode — you can raise it again in the pause menu (Esc → Graphics).</div>
    <button id="bv-fatal-reload" style="font:inherit;font-size:18px;padding:10px 26px;border:2px solid #ffb347;background:rgba(255,179,71,0.14);color:#ffb347;cursor:pointer">Reload</button>
    <div id="bv-fatal-detail" style="margin-top:16px;font:12px ui-monospace,monospace;color:#8a7d6c;word-break:break-word"></div></div>`;
  box.querySelector('#bv-fatal-detail').textContent = detail || '';
  box.querySelector('#bv-fatal-reload').onclick = () => location.reload();
  document.body.appendChild(box);
}
// the GPU dropped the WebGL context (driver crash / memory pressure, common on Chromebooks)
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  try { ctx.save?.saveNow?.(); } catch { /* ignore */ }
  quality.markCrash();
  showFatal('Graphics reset', 'The graphics driver stopped responding (WebGL context lost).');
});

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07060a');
scene.fog = new THREE.FogExp2('#0b0910', 0.028);
// far plane 90 m: the rooms sit 150 m from the mine, so only the current zone is ever drawn
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 90);
scene.add(camera); // the pickaxe viewmodel is a child of the camera

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(quality.pixelRatio());   // window size / monitor changed → pixel budget changes
  renderer.setSize(window.innerWidth, window.innerHeight);
  ctx.world?.resize?.(window.innerWidth, window.innerHeight);
});
/** world.render() (agent 5) owns post-processing; falls back to a plain render. */
function render() {
  if (ctx.world?.render) { try { ctx.world.render(); return; } catch (err) { if (!errorsSeen.has('render')) { errorsSeen.add('render'); console.error('[main] world.render threw', err); } } }
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------- shared context
const events = createEvents();
const state = createState();
const ctx = {
  THREE, renderer, scene, camera, events, state, data, quality,
  colliders: [],          // [{ x, z, r, enabled }] circles the player cannot enter
  time: { now: 0, dt: 0, timeScale: 1 },
  params,
};
/** Compile `object`'s shader programs and upload its textures BEFORE its first draw, for the render target the scene is
 *  really drawn into. With post-processing that is the HDR target, whose programs differ from the screen's (no tone
 *  mapping / sRGB baked in): compiling for the screen was wasted work, so every room, the town and the first machine
 *  compiled mid-game on first sight (up to 9 programs at once — a visible freeze on Windows/ANGLE). Uses
 *  KHR_parallel_shader_compile when present (compileAsync: the main thread doesn't wait). */
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'lightMap', 'specularMap', 'displacementMap', 'matcap', 'gradientMap'];
ctx.precompile = (object, targetScene = scene) => {
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(ctx.world?.post?.target ?? null);
  let done = null;
  try {
    if (renderer.extensions.has('KHR_parallel_shader_compile') && renderer.compileAsync) done = renderer.compileAsync(object, camera, targetScene).catch(() => {});
    else renderer.compile(object, camera, targetScene);
  } finally { renderer.setRenderTarget(prev); }
  const seen = new Set();
  object.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      for (const k of TEX_KEYS) if (m[k]?.isTexture && !m[k].isRenderTargetTexture) renderer.initTexture(m[k]);
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture && !u.value.isRenderTargetTexture) renderer.initTexture(u.value);
    }
  });
  return done;   // resolves when parallel compiles are finished (null: compiled synchronously)
};
/** Upload every geometry (vertex buffers go to the GPU on an object's first draw — 40–100 per room, the rest of the
 *  first-visit hitch): draw the whole scene once, culling off and shadows frozen, into a 1×1 target (or a 1×1 scissor
 *  on the canvas when there's no post-processing — the same programs the game will use). Vertex work only. */
function warmUpload() {
  const t0 = performance.now();
  const toggled = [], uncull = [];
  scene.traverse((o) => {
    if (!o.visible) { toggled.push(o); o.visible = true; }
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.frustumCulled) { uncull.push(o); o.frustumCulled = false; }
  });
  // the REAL target (same formats / MSAA samples as play, so drivers that specialise pipelines per state are warmed
  // too), clipped to one pixel; with no post-processing, one pixel of the canvas (redrawn next frame)
  const rt = ctx.world?.post?.target ?? null;
  const autoShadow = renderer.shadowMap.autoUpdate;
  const vp = renderer.getViewport(new THREE.Vector4()), sc = renderer.getScissor(new THREE.Vector4()), scOn = renderer.getScissorTest();
  const rtState = rt && { vp: rt.viewport.clone(), sc: rt.scissor.clone(), on: rt.scissorTest };
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
  try {
    if (rt) { rt.viewport.set(0, 0, 1, 1); rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true; }
    renderer.setRenderTarget(rt);
    if (!rt) { renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.setViewport(0, 0, 1, 1); }
    renderer.render(scene, camera);
  } catch (err) { console.warn('[prewarm] upload pass failed', err); } finally {
    if (rt) { rt.viewport.copy(rtState.vp); rt.scissor.copy(rtState.sc); rt.scissorTest = rtState.on; }
    renderer.setRenderTarget(null);
    renderer.setViewport(vp); renderer.setScissor(sc); renderer.setScissorTest(scOn);
    renderer.shadowMap.autoUpdate = autoShadow; renderer.shadowMap.needsUpdate = true;
    for (const o of uncull) o.frustumCulled = true;
    for (const o of toggled) o.visible = false;
  }
  if (params.has('bvprof')) console.log(`[prewarm] uploaded ${renderer.info.memory.geometries} geometries in ${(performance.now() - t0).toFixed(0)} ms`);
}
/** Add a circular collider on the XZ plane. Mutate the returned object (r, x, z, enabled) freely. */
ctx.addCollider = (c) => { const col = { enabled: true, ...c }; ctx.colliders.push(col); return col; };
ctx.removeCollider = (col) => { const i = ctx.colliders.indexOf(col); if (i !== -1) ctx.colliders.splice(i, 1); };

ctx.save = createSaveSystem(state, events);
let hadSave = false;
if (params.has('fresh')) { try { localStorage.removeItem(data.SAVE_KEY); } catch { /* storage unavailable */ } }
else hadSave = ctx.save.load();
data.setRunSeed(state.seed); // random rock types are rolled from the save's seed
ctx.actions = createActions(ctx);
ctx.combat = createCombat(ctx);
ctx.progression = createProgression(ctx);
ctx.assets = createAssets({ models: Q.models !== false });
ctx.ui = createUI(ctx);
ctx.zones = createZones(ctx);

const MODULES = [
  ['interact', createInteract],
  ['world', createWorld],
  ['audio', createAudio],
  ['fx', createFx],
  ['floaters', createFloaters],
  ['machineModels', createMachineModels],
  ['player', createPlayer],
  ['pickaxe', createPickaxe],
  ['cards', createCards],
  ['forge', createForge],
  ['fuser', createFuser],
  ['drops', createDrops],
  ['rock', createRock],
  ['chest', createChest],
  ['shop', createShop],
  ['idle', createIdle],
  ['workshop', createWorkshop],
  ['fleet', createFleet],
  ['journal', createJournal],
  ['photo', createPhoto],
  ['mineAir', createMineAir],
  ['cat', createCat],
  ['oreLift', createOreLift],
  ['critters', createCritters],
  ['seam', createSeam],
  ['holiday', createHoliday],
  ['decor', createDecor],
  ['oreRail', createOreRail],
  ['fishing', createFishing],
  ['stations', createBuildBoard],
  ['rank', createRank],
  ['rooms', createRooms],
  ['vistas', createVistas],
  ['arena', createArena],
  ['gems', createGems],
  ['gear', createGear],
  ['undertown', createUndertown],
  ['townsfolk', createTownsfolk],
  ['saveFile', createSaveTransfer],
  ['business', createBusiness],
  ['rails', createRails],
  ['gacha', createGacha],
  ['logistics', createLogistics],
  ['machines', createMachines],
  ['hud', createHud],
  ['title', createTitle],
];

const updaters = [];
for (const [name, create] of MODULES) {
  try {
    ctx[name] = create(ctx) || {};
  } catch (err) {
    console.error(`[main] module "${name}" failed to create`, err);
    ctx[name] = {};
  }
}
ctx.objectives = createObjectives(ctx);
try { ctx.tutorial = createTutorial(ctx); } catch (err) { console.error('[main] tutorial failed', err); }

for (const [name] of MODULES) {
  try { ctx[name].start?.(); } catch (err) { console.error(`[main] module "${name}" failed to start`, err); }
}

// update order matters a little: input → combat → machines → visuals → HUD
const ORDER = ['player', 'pickaxe', 'interact', 'combat', 'machines', 'rock', 'chest', 'world', 'mineAir', 'cat', 'oreLift', 'critters', 'seam', 'holiday', 'decor', 'oreRail', 'fishing', 'stations', 'machineModels', 'fx', 'floaters', 'audio', 'cards', 'forge', 'fuser', 'workshop', 'shop', 'drops', 'rooms', 'vistas', 'arena', 'gems', 'gear', 'undertown', 'townsfolk', 'business', 'rails', 'gacha', 'logistics', 'hud', 'objectives', 'journal', 'tutorial', 'title', 'ui', 'photo'];
for (const name of ORDER) {
  const m = ctx[name];
  if (m && typeof m.update === 'function') updaters.push([name, m]);
}

ctx.progression.resumeAfterLoad();
events.emit('save:loaded', { fresh: !hadSave });

// ---------------------------------------------------------------------------- loop
let started = false;
events.on('game:start', () => { started = true; });
function tick(dt) {
  ctx.time.dt = dt;
  ctx.time.now += dt;
  if (started) state.stats.playTime += dt;
  for (const [name, m] of updaters) {
    // nothing mines while the title screen is up (machines / echo hits start with the game, not with the page)
    if (!started && (name === 'machines' || name === 'combat')) continue;
    try { m.update(dt, ctx.time.now); } catch (err) {
      if (!errorsSeen.has(name)) { errorsSeen.add(name); console.error(`[main] ${name}.update threw`, err); }
    }
  }
}

quality.onScaleChange((pr) => {
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  ctx.world?.resize?.(window.innerWidth, window.innerHeight);
});
// script errors: keep playing if possible, but tell the player (and give them the message to report)
let fatalShown = 0;
window.addEventListener('error', (e) => {
  if (fatalShown++ > 0 || !e.message) return;
  console.error('[bv] uncaught', e.error || e.message);
  ctx.ui?.toast?.(`Something went wrong: ${String(e.message).slice(0, 120)} — press Esc → Reload if the game stops`, 'bad', 9000);
});
events.on('game:start', () => {
  if (quality.crashed) ctx.ui?.toast?.('The last session ended unexpectedly — running in Safe graphics. Change it in Esc → Graphics.', 'info', 7000);
});
let shadowFrame = 0;
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const realDt = (now - last) / 1000;
  quality.monitor(realDt);
  if (Q.shadowEvery > 1 && (shadowFrame++ % Q.shadowEvery) === 0) renderer.shadowMap.needsUpdate = true;
  let dt = Math.min(0.05, realDt);
  last = now;
  dt *= ctx.time.timeScale;
  // keep big time-scaled steps stable
  const steps = Math.max(1, Math.ceil(dt / 0.05));
  for (let i = 0; i < steps; i++) tick(dt / steps);
  render();
}
requestAnimationFrame(frame);

ctx.ui.showTitle(hadSave);

// ---------------------------------------------------------------------------- shader prewarm
// Compile every program the game will need while the title screen is up — including objects that only appear later
// (the chest, its light shaft, particle bursts, the 3D reveal cards). Otherwise the first rock break / chest open
// compiles them mid-game, which is the big hitch on Chromebooks. One synchronous compile() with everything briefly
// visible, then visibility is restored before any frame is drawn.
function prewarmShaders() {
  const t0 = performance.now();
  const hidden = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  const extras = [];
  try {
    for (const id of ['heavy_head', 'fault_finder', 'motherlode', 'heart_of_vault']) {
      const m = createHoloCardMesh({ id, level: 1 });
      m.position.set(0, -50, 0);
      scene.add(m); extras.push(m);
    }
    // the chest reveal's flying cards: transparent unlit textured planes
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    const basic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true }));
    basic.position.set(0, -50, 0);
    basic.userData.dispose = () => { basic.geometry.dispose(); basic.material.dispose(); tex.dispose(); };
    scene.add(basic); extras.push(basic);
  } catch (err) { console.warn('[prewarm] reveal cards', err); }
  let compiled = null;
  try { compiled = ctx.precompile(scene); } catch (err) { console.warn('[prewarm] compile failed', err); }
  for (const m of extras) {
    m.removeFromParent();
    if (m.userData.dispose) m.userData.dispose(); else { m.geometry?.dispose(); m.material?.dispose?.(); }
  }
  for (const o of hidden) o.visible = false;
  if (params.has('bvprof')) console.log(`[prewarm] ${renderer.info.programs?.length} programs in ${(performance.now() - t0).toFixed(0)} ms`);
  // once the programs are ready (parallel compile), push every vertex buffer to the GPU
  Promise.resolve(compiled).then(() => warmUpload()).catch(() => {});
}
// after the GLBs land and the static batch is built (materials final), but before the player can start
Promise.resolve(ctx.world?.batched).then(() => prewarmShaders()).catch(() => {});

// ---------------------------------------------------------------------------- debug / test API
// Used by tests/playtest.mjs. Harmless in normal play.
window.__bv = {
  ctx, state, THREE, data,
  debug: {
    /** Start the game without pointer lock (headless tests). */
    start() { ctx.ui.debug.forceInput = true; ctx.ui.start(); },
    teleport(x, z) { ctx.player.setPosition(x, z); },
    look(yaw, pitch) { ctx.player.setLook(yaw, pitch); },
    /** Point the camera at a world position. */
    aimAt(x, y, z) {
      const eye = ctx.player.getEyePosition();
      const d = new THREE.Vector3(x, y, z).sub(eye);
      const yaw = Math.atan2(-d.x, -d.z);
      const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      ctx.player.setLook(yaw, pitch);
    },
    swing() { return ctx.pickaxe.swing(); },
    interact() { return ctx.interact.trigger(); },
    /** Advance the simulation synchronously by `seconds` (fixed 1/60 steps). */
    step(seconds) { const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) tick(1 / 60); render(); },
    setTimeScale(s) { ctx.time.timeScale = s; },
    give({ gold = 0, shards = 0 } = {}) { ctx.actions.addGold(gold); ctx.actions.addShards(shards); },
    snapshot() { return JSON.parse(JSON.stringify(state)); },
    /** Benchmark: tick + render `frames` frames, forcing GPU sync, and report averages + renderer.info for one frame. */
    bench(frames = 30) {
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      const ticks = [], renders = [];
      renderer.info.autoReset = false;
      let info = null;
      for (let i = 0; i < frames + 3; i++) {
        renderer.info.reset();
        const t0 = performance.now();
        tick(1 / 60);
        const t1 = performance.now();
        render();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const t2 = performance.now();
        if (i >= 3) { ticks.push(t1 - t0); renders.push(t2 - t1); }
        if (i === frames + 2) info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      }
      renderer.info.autoReset = true;
      const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
      let lights = 0, shadowLights = 0;
      scene.traverse((o) => { if (o.isLight && o.visible && !o.isAmbientLight) { lights++; if (o.castShadow) shadowLights++; } });
      const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
      return {
        tickMs: +med(ticks).toFixed(2), renderMs: +med(renders).toFixed(1), ...info,
        programs: renderer.info.programs?.length, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries,
        lights, shadowLights, buffer: `${buf.x}x${buf.y}`, quality: ctx.quality?.level ?? null,
      };
    },
  },
};
