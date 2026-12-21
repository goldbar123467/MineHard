// BEDROCK VAULT — the rooms off the mine + the tunnels to them. OWNER: world/rooms agent.
// Builds: 3 tunnel mouths in the mine's cavern wall (TUNNELS): a timber portal (GLB 'tunnel_arch'), a dark rock tube
// receding behind it with a lantern + a coloured glow from around the bend, a glowing sign (name + blurb) and an E
// prompt to travel; a cavern for each room zone (ZONES: arena / factory / market) with its own palette, decor,
// colliders, an exit tunnel back to the mine, and a lighting mood (cavern.js applies it, borrowing the mine's lights).
// Gameplay inside rooms is owned elsewhere: The Deep → src/arena/, Polishing Works + Gem Market → src/gems/.
//
//   ctx.rooms.root(zoneId)         THREE.Group positioned at the room centre (x, 0, z) — gameplay modules add their
//                                  objects here (local coordinates relative to the centre), or straight to the scene
//                                  with world coordinates from anchor()
//   ctx.rooms.anchor(zone, name)   → THREE.Vector3 (WORLD position, y = 0) of a named spot:
//                                  arena spawn0..5 (burrows) · factory bay0..2 (free floor plates for the polishers)
//                                  · market jeweler | collector | trader (NPC stands here, in front of its stall,
//                                  facing +z toward the entry)
//   ctx.rooms.mood(zone)           lighting mood for cavern.js (fog, hemisphere, key/fill spot, rim, point slots)
//   ctx.rooms.batched              Promise — static decor merged (after the GLB swaps landed)
// Constraint: never change the scene's light count at runtime. Rooms add NO lights: cavern.js moves the mine's own
// lights into the current room (they light nothing useful in the mine while you're away).

import * as THREE from 'three';
import { ZONES, TUNNELS, tunnelPos, ARENA } from '../core/data.js';
import { mouthFrames, makeFrame } from './rooms/mouths.js';
import { buildTunnel } from './rooms/tunnel.js';
import { makeTunnelArch, makeSign, makeBrazier, makeGemCrate, makeBunting, makeFloorGlow } from './rooms/models.js';
import { tunnelSignTextures } from './rooms/textures.js';
import { buildRoomShell, roomMaterials } from './rooms/shell.js';
import { buildDeep, buildFactory, buildMarket, ROOM_STYLE } from './rooms/layouts.js';
import { makeLantern, makeCrate } from './props.js';
import { M } from './mats.js';
import { batchStatic, buildShadowProxy } from './batch.js';
import { flameMaterial } from './shaders.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSimplifier } from './simplify.js';

/** Mine-side look of each tunnel (sign colour + icons, interior glow, tube path into the rock). */
const MOUTH_STYLE = {
  arena: {
    color: '#ff7a3c', icons: ['swords', 'skull'], board: '#2a1510', lantern: '#ff8a3c', glow: '#ff2a0a', glowI: 2.2, glowSprite: 0.45, ambient: '#3a2e2a', rails: true,
    path: [[0, 0, 0.3], [0, 0, -2.0], [0.1, -0.2, -4.2], [0.8, -0.65, -6.6], [2.2, -1.1, -8.7], [4.0, -1.6, -10.4]],
  },
  factory: {
    color: '#ffcf7a', icons: ['gear', 'gem'], board: '#3a2414', lantern: '#ffb060', glow: '#ffa040', glowI: 1.8, glowSprite: 0.4, ambient: '#40362e',
    path: [[0, 0, 0.3], [0, 0, -2.4], [-0.3, 0, -5.0], [-1.4, 0.05, -7.8], [-3.4, 0.1, -9.9]],
  },
  market: {
    color: '#8ff5dc', icons: ['gem', 'coin'], board: '#1f2629', lantern: '#ffb060', glow: '#35e0c0', glowI: 1.9, glowSprite: 0.42, ambient: '#3c3a3c',
    path: [[0, 0, 0.3], [0, 0, -2.4], [0.4, 0.05, -5.0], [1.6, 0.15, -7.6], [3.6, 0.3, -9.6]],
  },
};
const EXIT = {
  color: '#ffcf7a', icons: ['pick', 'arrow'], board: '#3a2414', lantern: '#ffb060', glow: '#ffb050', glowI: 1.9,
  path: [[0, 0, 0.3], [0, 0, -2.4], [0.3, 0.2, -5.0], [1.3, 0.55, -7.8], [3.0, 0.95, -9.9]],
  ambient: { arena: '#5a3a32', factory: '#7a6858', market: '#6e6060' },
};

const flick = (t, ph) => 0.82 + 0.1 * Math.sin(t * 7.1 + ph) + 0.06 * Math.sin(t * 13.3 + ph * 2.3) + 0.05 * Math.sin(t * 23.7 + ph * 0.7);

export function create(ctx) {
  const { scene } = ctx;
  const Q = ctx.quality?.tier || {};
  const detail = Q.geoScale ?? 1;
  const lowTier = !!Q.lambert; // low / safe: no glow sprites or floor decals (draw calls), emissive only
  const roots = {}, anchors = {}, moods = {}, statics = {}, lives = {}, anims = {};

  const swap = (name, g, onSwap) => {
    try { const p = ctx.assets?.swapIn?.(name, g); p?.then?.((ok) => { if (ok && onSwap) onSwap(g); })?.catch?.(() => {}); } catch { /* optional */ }
  };
  function makeAnim() {
    const a = { lanterns: [], sprites: [], flames: [], belts: [], spinners: [], wheels: [], bulbs: [], emissive: [], signs: [] };
    a.collectEmissive = (g) => g.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        if (!m?.name?.startsWith?.('Emissive_') || a.emissive.find((e) => e.m === m)) continue;
        a.emissive.push({ m, base: m.emissiveIntensity || 1, kind: /Burrow/.test(m.name) ? 'pulse' : /Coals|Glass/.test(m.name) ? 'flicker' : 'steady' });
      }
    });
    return a;
  }

  // =================================================================================================== mine mouths
  const mineStatic = new THREE.Group(); mineStatic.name = 'mine-mouths';
  const mineLive = new THREE.Group(); mineLive.name = 'mine-mouths-live';
  scene.add(mineStatic, mineLive);
  const mineAnim = anims.mine = makeAnim();
  statics.mine = mineStatic; lives.mine = mineLive;

  const terrain = ctx.world?.terrain;
  const shellMat = terrain?.shell?.material || roomMaterials().wallMat;
  /** nearest cave-shell vertex colour around a mouth (the rock collar blends into the wall's strata) */
  function shellColorSampler(origin) {
    const g = terrain?.shell?.geometry;
    if (!g?.attributes?.color) return () => new THREE.Color('#4c433c');
    const p = g.attributes.position, c = g.attributes.color;
    const near = [];
    for (let i = 0; i < p.count; i++) { const dx = p.getX(i) - origin.x, dz = p.getZ(i) - origin.z; if (dx * dx + dz * dz < 64 && p.getY(i) < 9) near.push(i); }
    return (wp) => {
      let best = 1e9, bi = -1;
      for (const i of near) { const dx = p.getX(i) - wp.x, dy = p.getY(i) - wp.y, dz = p.getZ(i) - wp.z; const d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; bi = i; } }
      return bi < 0 ? new THREE.Color('#4c433c') : new THREE.Color(c.getX(bi), c.getY(bi), c.getZ(bi));
    };
  }

  function addTunnel(f, style, { anim, statik, live, dish, signTitle, signSub }) {
    const arch = makeTunnelArch();
    arch.position.copy(f.origin); arch.rotation.y = f.yaw;
    statik.add(arch);
    const entry = { id: null, mat: null, k: 0 };
    // Blender arch: open its dark back wall (the tube behind is the tunnel) and paint the sign onto its board
    swap('tunnel_arch', arch, (g) => {
      arch.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(arch.matrixWorld).invert();
      g.traverse((o) => {
        if (!o.isMesh) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        const names = [].concat(o.material).map((m) => m?.name || '').join('|');
        if (/Soot|Black|Dark/i.test(names) && b.max.z < -0.55 && b.max.y - b.min.y > 1.5 && Math.abs(b.max.x - b.min.x) < 2.6) o.visible = false;
      });
      anim.collectEmissive(g);
      const wt = tunnelSignTextures({ title: signTitle, sub: signSub, color: style.color, icons: style.icons, board: style.board, wide: true });
      const fm = new THREE.MeshStandardMaterial({ name: 'SignFace', map: wt.map, emissiveMap: wt.emissiveMap, emissive: style.color, emissiveIntensity: 0.8, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.38), fm);
      face.position.set(0, 3.5, 0.745); face.userData.noBatch = true;
      arch.add(face);
      sign.group.visible = false;
      entry.mat = fm;
    });
    const tun = buildTunnel({
      frame: f, path: style.path, detail, rails: !!style.rails, dish, sprites: !lowTier,
      lanternColor: style.lantern, glowColor: style.glow, glowIntensity: style.glowI, glowSprite: style.glowSprite, ambient: style.ambient,
    });
    statik.add(tun.group); live.add(tun.live);
    const lan = { glass: tun.lanternGlass, base: 3.0, phase: Math.random() * 10, glb: [] };
    swap('lantern', tun.lantern, (g) => { g.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.name?.startsWith?.('Emissive_')) lan.glb.push({ m, base: m.emissiveIntensity || 1 }); }); });
    anim.lanterns.push(lan);
    anim.sprites.push(...tun.sprites);
    // sign on top of the portal, tilted down toward the player
    const tx = tunnelSignTextures({ title: signTitle, sub: signSub, color: style.color, icons: style.icons, board: style.board });
    const sign = makeSign(tx, 3.25, style.color);
    f.toWorld(0, 3.78, 0.5, sign.group.position);
    sign.group.rotation.set(0.16, f.yaw, 0, 'YXZ');
    live.add(sign.group);
    entry.mat = sign.mat;
    // light spilling out onto the floor
    if (!lowTier) {
      const fg = makeFloorGlow(3.6, 3.2, style.glow, 0.16);
      f.toWorld(0, 0.035, 1.5, fg.position); fg.rotation.z = f.yaw;
      live.add(fg);
    }
    return { tun, sign, arch, signEntry: entry, dish: tun.group.getObjectByName('tunnel-dish') };
  }

  const mouths = [];
  for (const m of mouthFrames()) {
    const S = MOUTH_STYLE[m.t.to] || MOUTH_STYLE.factory;
    const f = m.frame;
    const r = addTunnel(f, S, {
      anim: mineAnim, statik: mineStatic, live: mineLive,
      dish: { material: shellMat, colorAt: shellColorSampler(f.origin) },
      signTitle: m.t.label, signSub: m.t.blurb,
    });
    r.signEntry.id = m.t.id; mineAnim.signs.push(r.signEntry);
    // per-room dressing at the mouth
    const L = (x, y, z) => f.toWorld(x, y, z);
    if (m.t.to === 'arena') {
      for (const sx of [-1, 1]) {
        const b = makeBrazier(sx + 5);
        b.group.position.copy(L(sx * 2.35, 0, 1.0)); b.group.rotation.y = f.yaw;
        mineStatic.add(b.group);
        swap('brazier', b.body, (g) => mineAnim.collectEmissive(g));
        mineAnim.flames.push(...b.flames);
        const p = L(sx * 2.35, 0, 1.0); ctx.addCollider({ x: p.x, z: p.z, r: 0.38 });
        if (lowTier) continue;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: r.tun.sprites[0].material.map, color: '#ff6a20', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
        s.position.copy(L(sx * 2.35, 1.45, 1.0)); s.scale.setScalar(1.5); s.userData.base = 0.45;
        mineLive.add(s); mineAnim.sprites.push(s);
      }
    } else if (m.t.to === 'factory') {
      [[2.45, 0.95, 0.3], [-2.5, 0.7, -0.4], [2.35, 1.75, 0.9]].forEach(([x, z, ry], i) => {
        const c = i === 2 ? makeCrate(31) : makeGemCrate(i + 21);
        c.position.copy(L(x, 0, z)); c.rotation.y = f.yaw + ry;
        if (i === 2) c.scale.setScalar(0.8);
        mineStatic.add(c); swap(i === 2 ? 'crate' : 'gem_crate', c);
        const p = L(x, 0, z); ctx.addCollider({ x: p.x, z: p.z, r: i === 2 ? 0.45 : 0.42 });
      });
    } else if (m.t.to === 'market') {
      mineStatic.add(makeBunting(L(-1.62, 3.3, 0.86), L(1.62, 3.3, 0.86), { sag: 0.42, spacing: 0.36 }));
      for (const sx of [-1, 1]) {
        const lan = makeLantern();
        lan.glass.emissive.set(sx < 0 ? '#ff6ad5' : '#4ff0d0'); lan.glass.color.set(sx < 0 ? '#ffc0ea' : '#c0fff0');
        lan.group.position.copy(L(sx * 1.46, 2.95, 0.95));
        mineStatic.add(lan.group);
        mineAnim.lanterns.push({ glass: lan.glass, base: 2.4, phase: sx * 3, glb: [] });
      }
    }
    mouths.push({ t: m.t, frame: f, ...r });
  }

  // =================================================================================================== rooms
  const BUILD = { arena: buildDeep, factory: buildFactory, market: buildMarket };
  for (const [id, Z] of Object.entries(ZONES)) {
    if (Z.kind !== 'room' || !BUILD[id]) continue; // Undertown is built by src/world/undertown.js
    const root = new THREE.Group(); root.name = `room-${id}`;
    root.position.set(Z.center.x, 0, Z.center.z);
    scene.add(root);
    roots[id] = root;
    anchors[id] = {};
    const A = (name, x, z, y = 0) => { anchors[id][name] = new THREE.Vector3(Z.center.x + x, y, Z.center.z + z); };
    if (id === 'arena') ARENA.spawnHoles.forEach(([x, z], i) => A(`spawn${i}`, x, z));
    if (id === 'factory') { A('bay0', -5, -5); A('bay1', 0, -5); A('bay2', 5, -5); }
    if (id === 'market') { A('jeweler', -6, -4.5); A('collector', 0, -4.5); A('trader', 6, -4.5); }

    const statik = new THREE.Group(); statik.name = `room-${id}-static`;
    const live = new THREE.Group(); live.name = `room-${id}-live`;
    const terrainGroup = new THREE.Group(); terrainGroup.name = `room-${id}-terrain`;
    scene.add(statik, live, terrainGroup);
    statics[id] = statik; lives[id] = live;
    const anim = anims[id] = makeAnim();
    anim.terrain = terrainGroup;

    let res;
    try {
      if (id === 'factory') res = BUILD[id](ctx, Z, statik, live, anim, [-5, 0, 5].map((x) => ({ x, z: -5 })));
      else if (id === 'market') res = BUILD[id](ctx, Z, statik, live, anim, [{ name: 'jeweler', x: -6, z: -4.5 }, { name: 'collector', x: 0, z: -4.5 }, { name: 'trader', x: 6, z: -4.5 }]);
      else res = BUILD[id](ctx, Z, statik, live, anim);
    } catch (err) { console.error(`[rooms] ${id} decor failed`, err); res = { keepClear: [], mood: null }; }

    const exitFrame = makeFrame(new THREE.Vector3(Z.exit.x, 0, Z.exit.z + 0.85), Math.PI);
    const shell = buildRoomShell({
      id, Z, palette: ROOM_STYLE[id], detail, seed: Object.keys(ZONES).indexOf(id) * 17 + 3, exitFrame,
      rubble: Q.rubble ?? 1, keepClear: res.keepClear, dents: res.dents, stalactites: id === 'arena' ? 55 : 38,
      dripMax: id === 'factory' ? 0.8 : undefined,   // short ones only: long ones hang in front of the clockwork (vistas.js)
    });
    terrainGroup.add(shell.group);
    const ex = addTunnel(exitFrame, { ...EXIT, ambient: EXIT.ambient[id] }, {
      anim, statik, live, dish: { material: roomMaterials().wallMat, colorAt: shell.wallColorAt },
      signTitle: 'The Mine', signSub: 'Back to the mine',
    });
    ex.signEntry.id = `exit-${id}`; anim.signs.push(ex.signEntry);
    if (ex.dish) terrainGroup.add(ex.dish);
    // medium tier: the big rock surfaces shade with Lambert (normal map kept), like the mine's terrain
    if (Q.lambertTerrain && !Q.lambert) createSimplifier(terrainGroup, { keepNormalMap: true });
    moods[id] = res.mood;
  }

  // =================================================================================================== flames
  // every brazier flame plane in a zone → one merged mesh with one shared flame material (1 draw call per zone)
  function mergeFlames(zone) {
    const g = statics[zone], a = anims[zone];
    g.updateMatrixWorld(true);
    const parts = [];
    g.traverse((o) => { if (o.isMesh && o.name === 'flame') parts.push(o); });
    if (parts.length < 2) return;
    const geos = parts.map((o) => { const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); for (const k of Object.keys(geo.attributes)) if (!['position', 'uv'].includes(k)) geo.deleteAttribute(k); return geo; });
    const mergedGeo = mergeGeometries(geos, false);
    if (!mergedGeo) return;
    for (const o of parts) o.removeFromParent();
    const mat = flameMaterial({ color: '#ff5a12', core: '#ffd27a', intensity: 2.6 });
    const m = new THREE.Mesh(mergedGeo, mat); m.name = 'flames-merged'; m.frustumCulled = true; mergedGeo.computeBoundingSphere();
    lives[zone].add(m);
    a.flames.length = 0; a.flames.push(mat);
  }
  for (const zone of Object.keys(statics)) { try { mergeFlames(zone); } catch (err) { console.warn('[rooms] flame merge', err); } }

  // =================================================================================================== batching
  // (the mine-mouth decor is merged into the cavern's own static batch — same materials, fewer draw calls)
  const prof = ctx.params?.has?.('bvprof');
  const batchStats = {};
  const batched = (ctx.assets?.settled?.() ?? Promise.resolve()).then(() => {
    for (const [id, g] of Object.entries(statics)) {
      if (id === 'mine') continue;
      try {
        const vis = g.visible; g.visible = true;
        batchStats[id] = batchStatic([...g.children], g, { bakeColors: !!ctx.quality?.tier?.lambert });
        if (ctx.quality?.tier?.shadows !== false) buildShadowProxy(g);
        g.visible = vis;
      } catch (err) { console.warn(`[rooms] batching ${id} skipped`, err); }
    }
    if (prof) console.log('[rooms] static batch', batchStats);
  });

  // only the current zone's rooms are drawn (they're far apart anyway — this also skips their shadow passes)
  function showZone(zone) {
    for (const id of Object.keys(anims)) {
      if (id === 'mine') continue;
      const on = id === zone;
      statics[id].visible = on; lives[id].visible = on; anims[id].terrain.visible = on;
    }
  }
  showZone('mine');
  ctx.events.on('zone:enter', ({ id } = {}) => showZone(id ?? ctx.zones?.current ?? 'mine'));

  // =================================================================================================== interaction
  let focusId = null;
  ctx.events.on('interact:focus', ({ id } = {}) => { focusId = id ?? null; });
  function start() {
    for (const t of TUNNELS) {
      const p = tunnelPos(t);
      ctx.interact.register({
        id: t.id, zone: 'mine', position: new THREE.Vector3(p.x, 0.3, p.z), radius: 3.4,
        prompt: () => `Enter ${t.label} — ${t.blurb}`, onInteract: () => ctx.zones.travel(t.to),
      });
    }
    for (const [id, Z] of Object.entries(ZONES)) {
      if (Z.kind !== 'room') continue;
      ctx.interact.register({
        id: `exit-${id}`, zone: id, position: new THREE.Vector3(Z.exit.x, 0.3, Z.exit.z), radius: 3.2,
        prompt: () => 'Back to the mine', onInteract: () => ctx.zones.travel('mine'),
      });
    }
  }

  // =================================================================================================== update
  function update(dt, t) {
    const zone = ctx.zones?.current ?? 'mine';
    const a = anims[zone];
    if (!a) return;
    for (const l of a.lanterns) {
      const f = flick(t, l.phase);
      l.glass.emissiveIntensity = l.base * f;
      for (const g of l.glb) g.m.emissiveIntensity = g.base * f;
    }
    for (const s of a.sprites) s.material.opacity = s.userData.base * (0.82 + 0.18 * flick(t * 0.8, s.id));
    for (const m of a.flames) m.uniforms.uTime.value = t;
    for (const b of a.belts) b.offset.x = (b.offset.x - dt * 0.35) % 1;
    for (const s of a.spinners) s.rotation.y += dt * 0.35;
    for (const w of a.wheels) { const k = w.boost ? (w.kT = (w.kT ?? 1) + ((w.boost() || 1) - (w.kT ?? 1)) * Math.min(1, dt * 1.5)) : 1; w.obj.rotation[w.axis] += dt * w.speed * k; }
    for (const m of a.bulbs) m.emissiveIntensity = 2.3 + 0.35 * Math.sin(t * 2.1);
    for (const e of a.emissive) {
      if (e.kind === 'pulse') e.m.emissiveIntensity = e.base * (0.75 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.7), 2));
      else if (e.kind === 'flicker') e.m.emissiveIntensity = e.base * flick(t * 1.3, 2.2);
    }
    for (const s of a.signs) {
      s.k += ((focusId === s.id ? 1 : 0) - s.k) * Math.min(1, dt * 6);
      s.mat.emissiveIntensity = 0.75 + s.k * (0.7 + 0.15 * Math.sin(t * 5));
    }
  }

  return {
    start, update, batched, mouths, mineStatic,
    root: (id) => roots[id],
    anchor: (zone, name) => anchors[zone]?.[name]?.clone(),
    anchors: (zone) => Object.fromEntries(Object.entries(anchors[zone] || {}).map(([k, v]) => [k, v.clone()])),
    // Undertown builds itself (src/world/undertown.js) and brings its own mood
    mood: (zone) => moods[zone] || (zone === 'undertown' ? ctx.undertown?.mood ?? null : null),
    get batchStats() { return batchStats; },
  };
}
