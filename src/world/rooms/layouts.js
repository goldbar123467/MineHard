// BEDROCK VAULT — room interiors: The Deep (arena), Polishing Works (factory), Gem Market (market).
// Each builder places static decor (world coordinates) into `out.group`, animated bits into `out.live`, adds
// colliders for its zone, and returns { mood, keepClear } — mood = fog / hemisphere / borrowed-light slots that
// cavern.js applies while the player is in the room. OWNER: rooms agent.

import * as THREE from 'three';
import { ARENA } from '../../core/data.js';
import { makeLantern, makeSupportBeam, makeCrate, makeBarrel } from '../props.js';
import { M } from '../mats.js';
import { rng, softSprite } from '../tex.js';
import {
  T, mesh, lumpGeo, gemMat, GEM_COLORS, makeBrazier, makeSpawnHole, makeArenaPillar, makeBarricade, makeWorkbench,
  makeGemCrate, makeLampHood, makeConveyor, makePipeRun, makeBoiler, makeMarketStall, makeGemDisplay, makeBunting,
  makeLightString, makeRug, makeDrape, makeBanner, makeChain, makeBones, burrowMat, mergeGemGlow,
} from './models.js';
import { bayNumberTexture } from './textures.js';
import { merge } from '../props.js';

/** Shared helpers handed to each room builder. */
export function roomKit(ctx, zone, Z, group, live, anim) {
  const cx = Z.center.x, cz = Z.center.z;
  const decor = ctx.quality?.tier?.decor ?? 1;
  const W = (lx, y, lz) => new THREE.Vector3(cx + lx, y, cz + lz);
  const place = (obj, lx, lz, ry = 0, y = obj.userData.y ?? 0, parent = group) => { obj.position.set(cx + lx, y, cz + lz); obj.rotation.y = ry; parent.add(obj); return obj; };
  const collide = (lx, lz, r, extra) => ctx.addCollider({ x: cx + lx, z: cz + lz, r, zone, ...extra });
  const swap = (name, g, onSwap) => {
    try { const p = ctx.assets?.swapIn?.(name, g); p?.then?.((ok) => { if (ok && onSwap) onSwap(g); })?.catch?.(() => {}); } catch { /* optional */ }
  };
  /** Hanging lantern at a world hook point; glass flickers (registered in anim). */
  const lantern = (hook, chainLen = 0.4, tint) => {
    const lan = makeLantern();
    if (tint) { lan.glass.emissive.set(tint); lan.glass.color.set(tint).lerp(new THREE.Color('#ffffff'), 0.5); }
    lan.group.position.copy(hook).add(new THREE.Vector3(0, -chainLen, 0));
    const ch = mesh(new THREE.CylinderGeometry(0.006, 0.006, chainLen, 4), M.darkIron(), false, false);
    ch.position.copy(hook).add(new THREE.Vector3(0, -chainLen / 2, 0));
    group.add(lan.group, ch);
    const entry = { glass: lan.glass, base: 2.6, phase: Math.random() * 10, glb: [] };
    swap('lantern', lan.group, (g) => { g.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.name?.startsWith?.('Emissive_') && !entry.glb.find((e) => e.m === m)) entry.glb.push({ m, base: m.emissiveIntensity || 1 }); }); });
    anim.lanterns.push(entry);
    return { pos: lan.group.position.clone().add(lan.lightOffset), group: lan.group };
  };
  /** Timber support frame against a wall (faces the room centre), optional lantern on its hook. */
  const support = (lx, lz, ry, withLantern = true, tint) => {
    const s = makeSupportBeam();
    place(s, lx, lz, ry);
    swap('support_beam', s);
    if (!withLantern) return null;
    const hook = new THREE.Vector3(0, 3.26, 0.12).applyEuler(s.rotation).add(s.position);
    return lantern(hook, 0.3 + Math.random() * 0.25, tint);
  };
  const lowTier = !!ctx.quality?.tier?.lambert;
  const glowSprite = (pos, color, scale, opacity, always = false) => {
    if (lowTier && !always) return null; // each sprite is a draw call: low tier relies on emissive glow only
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite('glow'), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.copy(pos); s.scale.setScalar(scale); s.userData.base = opacity;
    live.add(s); anim.sprites.push(s);
    return s;
  };
  const keep = (i) => decor >= 1 || ((i * 0.618034) % 1) < Math.max(0.35, decor);
  return { cx, cz, W, place, collide, swap, lantern, support, glowSprite, keep, decor };
}

// =====================================================================================================================
// The Deep — ominous arena: scorched floor, glowing burrows, braziers, stone pillars, timber barricades.
// =====================================================================================================================
export function buildDeep(ctx, Z, group, live, anim) {
  const K = roomKit(ctx, 'arena', Z, group, live, anim);
  const { W, place, collide, swap } = K;
  const keepClear = [];

  // spawn holes (anchors spawn0..5)
  ARENA.spawnHoles.forEach(([x, z], i) => {
    const h = makeSpawnHole(i + 1);
    place(h, x, z, i * 1.3);
    swap('spawn_hole', h, (g) => anim.collectEmissive(g));
    K.glowSprite(W(x, 0.25, z), '#ff3a10', 2.0, 0.3);
    keepClear.push({ x, z, r: 1.3 });
  });

  // stone pillars (cover)
  const pillars = [[-5.5, -4], [5.5, -4], [-5.5, 4.5], [5.5, 4.5]];
  pillars.forEach(([x, z], i) => { const p = makeArenaPillar(i); place(p, x, z, i * 0.4); swap('arena_pillar', p); collide(x, z, 0.72); keepClear.push({ x, z, r: 1 }); });

  // timber barricades (cover)
  const barricades = [[0, -7.4, 0], [-9.3, -1.6, Math.PI / 2], [9.3, -1.6, -Math.PI / 2], [-3.3, 6.6, 0.18], [3.3, 6.6, -0.18]];
  barricades.forEach(([x, z, ry], i) => {
    const b = makeBarricade(i); place(b, x, z, ry); swap('arena_barricade', b);
    for (const o of [-0.8, 0, 0.8]) collide(x + Math.cos(ry) * o, z - Math.sin(ry) * o, 0.42, { low: true }); // wraiths float over
    keepClear.push({ x, z, r: 1.5 });
  });

  // braziers around the walls + flanking the exit
  const braziers = [[-12.1, -2.2], [12.1, -2.2], [-2.8, -12.2], [2.8, -12.2], [-8.6, 11.4], [8.6, 11.4]];
  const brazierPos = [];
  braziers.forEach(([x, z], i) => {
    const b = makeBrazier(i + 1);
    place(b.group, x, z, i);
    swap('brazier', b.body, (g) => anim.collectEmissive(g));
    anim.flames.push(...b.flames);
    collide(x, z, 0.38);
    brazierPos.push(W(x, 1.75, z));
    K.glowSprite(W(x, 1.45, z), '#ff6a20', 1.6, 0.45);
    keepClear.push({ x, z, r: 0.8 });
  });

  // central grate over a glowing pit (walkable)
  {
    const parts = [];
    parts.push([new THREE.TorusGeometry(1.25, 0.07, 6, 28), T(0, 0.04, 0, Math.PI / 2)], [new THREE.TorusGeometry(0.7, 0.04, 5, 22), T(0, 0.035, 0, Math.PI / 2)]);
    for (let i = -4; i <= 4; i++) { const L = 2 * Math.sqrt(Math.max(0, 1.25 ** 2 - (i * 0.27) ** 2)); parts.push([new THREE.BoxGeometry(0.05, 0.05, L), T(i * 0.27, 0.03, 0)]); }
    const grate = mesh(merge(parts), M.darkIron(), false); grate.position.set(K.cx, 0, K.cz); group.add(grate);
    const pit = mesh(new THREE.CircleGeometry(1.3, 24).rotateX(-Math.PI / 2), burrowMat(), false, false); pit.position.set(K.cx, -0.2, K.cz); group.add(pit);
    const rim = [];
    const r = rng(9);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; rim.push([lumpGeo(70 + i, 0.18 + r() * 0.08, 0, 0.5), T(Math.sin(a) * 1.42, 0.03, Math.cos(a) * 1.42, r(), r() * 3, r())]); }
    const rm = mesh(merge(rim), M.boulder(), false); rm.position.set(K.cx, 0, K.cz); group.add(rm);
    K.glowSprite(W(0, 0.4, 0), '#ff4a14', 3.2, 0.35);
    // glowing fissures radiating from the pit
    const cracks = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.4; let x = Math.sin(a) * 1.5, z = Math.cos(a) * 1.5;
      for (let s = 0; s < 4 + Math.floor(r() * 4); s++) {
        const len = 0.5 + r() * 0.7, aa = a + (r() - 0.5) * 0.9;
        const nx = x + Math.sin(aa) * len, nz = z + Math.cos(aa) * len;
        cracks.push([new THREE.BoxGeometry(0.025 + r() * 0.035, 0.012, len + 0.04), T((x + nx) / 2, 0.012, (z + nz) / 2, 0, aa, 0)]);
        x = nx; z = nz;
      }
    }
    const crackMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Crack', color: '#140404', emissive: '#ff4a14', emissiveIntensity: 0.85, roughness: 0.9 });
    const cm = mesh(merge(cracks), crackMat, false, false); cm.position.set(K.cx, 0, K.cz); group.add(cm);
    anim.emissive.push({ m: crackMat, base: 0.85, kind: 'pulse' });
  }

  // charred supports + banners, chains, bones
  const sup = [[-7, -13.6, 0], [7, -13.6, 0], [-13.6, -7.5, Math.PI / 2], [13.6, -7.5, -Math.PI / 2], [-13.6, 6, Math.PI / 2], [13.6, 6, -Math.PI / 2]];
  const lanterns = [];
  sup.forEach(([x, z, ry], i) => {
    const l = K.support(x, z, ry, i < 2 || K.decor >= 1, '#ff5a1a');
    if (l) lanterns.push(l.pos);
    if (i < 2 || K.keep(i)) {
      const b = makeBanner(1.0, 1.9, '#4a0c0c');
      const p = new THREE.Vector3(0, 3.18, 0.3).applyEuler(new THREE.Euler(0, ry, 0)).add(W(x, 0, z));
      b.position.copy(p); b.rotation.y = ry; group.add(b);
    }
  });
  const rc = rng(31);
  for (let i = 0; i < 10; i++) {
    if (!K.keep(i)) continue;
    const x = (rc() * 2 - 1) * 10, z = (rc() * 2 - 1) * 10;
    if (keepClear.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + 0.5)) continue;
    const c = makeChain(1.2 + rc() * 2.2, i); c.position.copy(W(x, Z.ceiling + 0.4, z)); group.add(c);
  }
  [[-11.8, -11.5], [11.6, -11.0], [-12.0, 9.0], [11.9, 8.4], [-3.5, -12.4]].forEach(([x, z], i) => { if (!K.keep(i)) return; const b = makeBones(i + 2); place(b, x, z, rc() * 6); });

  const C = (x, y, z) => W(x, y, z);
  return {
    keepClear,
    dents: [{ x: 0, z: 0, r: 1.6, depth: 0.32 }, ...ARENA.spawnHoles.map(([x, z]) => ({ x, z, r: 0.85, depth: 0.14 }))],
    mood: {
      fog: '#1c0806', density: 0.027, sky: '#8a5e52', ground: '#3a160c', hemi: 1.05, bloom: 0.95, tint: '#ff8a50', exposure: 1.2,
      rim: { color: '#ff8a5a', intensity: 1.2, from: C(-6, 9, 10), to: C(0, 0, -2) },
      key: { pos: C(0.5, 7.9, 3.0), target: C(0, 0, -1.5), color: '#ffcaa4', intensity: 330, angle: 1.1, penumbra: 0.8, distance: 32 },
      fill: { pos: C(0, 6.2, 12.2), target: C(0, 0.5, -6), color: '#ff9a6a', intensity: 110, angle: 0.95, penumbra: 1, distance: 32 },
      points: [
        { pos: C(0, 0.7, 0), color: '#ff4a14', intensity: 16, distance: 9, flicker: 0.6 },
        ...brazierPos.map((p) => ({ pos: p, color: '#ff7a2a', intensity: 13, distance: 10, flicker: 1 })),
        ...ARENA.spawnHoles.map(([x, z]) => ({ pos: C(x, 0.5, z), color: '#ff3010', intensity: 6, distance: 5, flicker: 0.4 })),
        ...lanterns.map((p) => ({ pos: p, color: '#ff6a28', intensity: 10, distance: 9, flicker: 1 })),
      ],
    },
  };
}

// =====================================================================================================================
// Polishing Works — warm workshop: 3 bay plates (left free for the polishers), conveyor + pipes, benches, gem crates.
// =====================================================================================================================
export function buildFactory(ctx, Z, group, live, anim, bays) {
  const K = roomKit(ctx, 'factory', Z, group, live, anim);
  const { W, place, collide, swap } = K;
  const keepClear = bays.map((b) => ({ x: b.x, z: b.z, r: 1.6 }));

  // bay floor plates: tread steel with a hazard edge + painted number (the polishers stand on them)
  bays.forEach((b, i) => {
    const plate = mesh(new THREE.BoxGeometry(2.0, 0.026, 1.6), M.iron(), false);
    plate.position.copy(W(b.x, 0.013, b.z)); group.add(plate);
    const edge = mesh(merge([[new THREE.BoxGeometry(2.1, 0.03, 0.08), T(0, 0, 0.82)], [new THREE.BoxGeometry(2.1, 0.03, 0.08), T(0, 0, -0.82)], [new THREE.BoxGeometry(0.08, 0.03, 1.7), T(1.05, 0, 0)], [new THREE.BoxGeometry(0.08, 0.03, 1.7), T(-1.05, 0, 0)]]), M.hazard(), false);
    edge.position.copy(W(b.x, 0.016, b.z)); group.add(edge);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ name: 'BayNumber', map: bayNumberTexture(i + 1), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    num.rotation.x = -Math.PI / 2; num.position.copy(W(b.x, 0.025, b.z + 1.15)); group.add(num);
    // industrial lamp over each bay
    const lamp = makeLampHood(Z.ceiling - 3.3, '#ffcf8a');
    lamp.group.position.copy(W(b.x, Z.ceiling + 0.2, b.z - 0.1)); group.add(lamp.group);
    K.glowSprite(W(b.x, 2.75, b.z - 0.1), '#ffcf8a', 1.2, 0.45);
  });

  // conveyor along the back wall (outside the walkable area) + copper pipes above it
  const conv = makeConveyor(15, 3);
  place(conv.group, 0, -8.35);
  anim.belts.push(conv.beltTex);
  const pipes = makePipeRun(17, { y: 3.6, r: 0.1, valves: 3, drops: bays.map((b) => ({ x: b.x, to: 1.5 })) });
  place(pipes, 0, -8.45);
  const pipes2 = makePipeRun(13, { y: 3.4, r: 0.07, valves: 1 });
  place(pipes2, 0, 0, Math.PI / 2); pipes2.position.x = W(-10.4, 0, 0).x;

  // boiler in the back-right corner
  const boiler = makeBoiler();
  place(boiler.group, 8.5, -6.4, -0.6);
  collide(8.5, -6.4, 1.05);
  keepClear.push({ x: 8.5, z: -6.4, r: 1.4 });
  K.glowSprite(W(8.05, 0.75, -5.75), '#ff6a20', 1.3, 0.4);

  // workbenches along the side walls
  const benches = [[-9.35, -1.2, Math.PI / 2], [-9.35, 2.6, Math.PI / 2], [9.35, 0.8, -Math.PI / 2]];
  benches.forEach(([x, z, ry], i) => {
    const b = makeWorkbench(i + 1); place(b, x, z, ry); swap('gem_workbench', b);
    collide(x, z - 0.55, 0.5); collide(x, z + 0.55, 0.5);
    keepClear.push({ x, z, r: 1.3 });
  });

  // crates of rough gems + regular crates and barrels
  const gemCrates = [[-8.4, 6.3, 0.2], [-7.6, 6.9, -0.3], [8.7, 5.4, 0.1], [7.9, 6.5, 0.5], [-8.9, -6.8, 0.3], [5.9, -7.0, -0.2]];
  gemCrates.forEach(([x, z, ry], i) => {
    if (i > 3 && !K.keep(i)) return;
    const c = makeGemCrate(i + 1); place(c, x, z, ry); swap('gem_crate', c);
    collide(x, z, 0.42); keepClear.push({ x, z, r: 0.7 });
  });
  [[-9.3, 5.2, 'crate'], [9.4, 3.6, 'barrel'], [9.1, 4.3, 'barrel'], [-6.4, -7.3, 'barrel']].forEach(([x, z, kind], i) => {
    if (!K.keep(i + 2)) return;
    const o = kind === 'crate' ? makeCrate(i + 7) : makeBarrel(); place(o, x, z, i); swap(kind, o);
    collide(x, z, kind === 'crate' ? 0.55 : 0.36); keepClear.push({ x, z, r: 0.8 });
  });

  // timber supports with lanterns
  const lanterns = [];
  [[-10.5, -4.6, Math.PI / 2], [10.5, -4.2, -Math.PI / 2], [-10.5, 4.6, Math.PI / 2], [10.5, 5.2, -Math.PI / 2]].forEach(([x, z, ry], i) => {
    const l = K.support(x, z, ry, true); if (l) lanterns.push(l.pos);
  });
  // tool shelf on the left wall
  {
    const parts = [[new THREE.BoxGeometry(0.4, 0.05, 2.4), T(0, 1.7, 0)], [new THREE.BoxGeometry(0.4, 0.05, 2.4), T(0, 2.3, 0)], [new THREE.BoxGeometry(0.05, 1.0, 0.05), T(0.18, 1.9, -1.15)], [new THREE.BoxGeometry(0.05, 1.0, 0.05), T(0.18, 1.9, 1.15)]];
    const sh = mesh(merge(parts), M.darkWood(), false); sh.position.copy(W(-10.35, 0, 0.7)); group.add(sh);
    const jars = []; const r = rng(4);
    for (let i = 0; i < 6; i++) jars.push([new THREE.CylinderGeometry(0.07, 0.08, 0.2, 8), T(0, 1.83 + (i % 2) * 0.6, -0.9 + i * 0.36 + r() * 0.05)]);
    const jm = mesh(merge(jars), M.brass(), false); jm.position.copy(W(-10.3, 0, 0.7)); group.add(jm);
  }

  // ---- centrepiece: the Grand Tumbler (Blender, baked) in the empty front-left of the hall; its drum and the steam
  // engine's flywheel turn (anim.wheels). Procedural stand-in: a drum on two trestles.
  {
    const g = new THREE.Group(); g.name = 'grand_tumbler';
    const drum = new THREE.Group(); drum.name = 'drum'; drum.position.set(0, 1.35, 0);
    const barrel = mesh(new THREE.CylinderGeometry(0.64, 0.64, 1.6, 8), M.darkWood(), true); barrel.rotation.z = Math.PI / 2; drum.add(barrel);
    for (const x of [-0.55, 0, 0.55]) { const h = mesh(new THREE.CylinderGeometry(0.665, 0.665, 0.07, 8), M.brass(), false); h.rotation.z = Math.PI / 2; h.position.x = x; drum.add(h); }
    const fly = new THREE.Group(); fly.name = 'flywheel'; fly.position.set(1.62, 0.62, 0.5);
    const rim = mesh(new THREE.TorusGeometry(0.34, 0.035, 5, 20), M.darkIron(), false); rim.rotation.y = Math.PI / 2; fly.add(rim);
    const legs = mesh(merge([[new THREE.BoxGeometry(0.12, 1.3, 1.2), T(-1, 0.65, 0)], [new THREE.BoxGeometry(0.12, 1.3, 1.2), T(1, 0.65, 0)]]), M.darkIron(), true);
    g.add(drum, fly, legs);
    const TX = -4.4, TZ = 1.3, TRY = 0.42;
    place(g, TX, TZ, TRY);
    // the frame, engine and trough join the room's static batch; only the drum and the flywheel stay their own meshes
    const bind = () => {
      const d = g.getObjectByName('drum'), f = g.getObjectByName('flywheel');
      for (const o of [d, f]) o?.traverse((m) => { m.userData.noBatch = true; });
      mergeGemGlow(g);
      anim.wheels = (anim.wheels || []).filter((w) => w.root !== g);
      // it turns lazily, and hard (×3) while any polishing bay is busy
      const busy = () => (ctx.state?.polish?.bays || []).some((b) => b && b.left > 0) ? 3 : 1;
      if (d) anim.wheels.push({ root: g, obj: d, axis: 'x', speed: 0.55, boost: busy });
      if (f) anim.wheels.push({ root: g, obj: f, axis: 'x', speed: 2.9, boost: busy });
    };
    bind();
    swap('grand_tumbler', g, bind);
    // colliders along its footprint (local x −1.25..2.1) and the trough in front
    for (const [lx, lz, r] of [[-0.75, 0, 0.75], [0.45, 0, 0.75], [1.62, 0.05, 0.62], [0, 1.0, 0.5], [-0.6, 1.0, 0.45], [0.6, 1.0, 0.45]]) {
      const c = Math.cos(TRY), s = Math.sin(TRY);
      collide(TX + lx * c + lz * s, TZ - lx * s + lz * c, r);
    }
    keepClear.push({ x: TX + 0.4, z: TZ + 0.2, r: 2.4 });
    K.glowSprite(W(TX + 0.15, 0.55, TZ + 1.0), '#ffd0a0', 1.4, 0.28);
    K.glowSprite(W(TX + 1.55 * Math.cos(TRY) - 0.05, 0.4, TZ - 1.55 * Math.sin(TRY) - 0.05), '#ff6a20', 0.9, 0.35);
  }
  // ---- two gem display cases on the right, a long runner rug from the entrance down to the bays
  [[6.6, 2.4, -Math.PI / 2 - 0.35], [6.9, -0.4, -Math.PI / 2 + 0.1]].forEach(([x, z, ry], i) => {
    if (i && !K.keep(5)) return;
    const d = makeGemDisplay(i + 7); place(d, x, z, ry); swap('gem_display', d);
    collide(x, z, 0.62); keepClear.push({ x, z, r: 1.1 });
  });
  place(makeRug(1.6, 8.6, ['#5a2a1a', '#d9a441', '#2f4a3a', '#e8d6b0']), 0, 0.9, 0);

  const C = (x, y, z) => W(x, y, z);
  return {
    keepClear,
    mood: {
      fog: '#130e0a', density: 0.026, sky: '#b8a490', ground: '#4a3424', hemi: 0.95, bloom: 0.85, tint: '#ffa050', exposure: 1.15,
      rim: { color: '#ffc890', intensity: 0.6, from: C(4, 9, 8), to: C(0, 0, -3) },
      key: { pos: C(0, 6.6, 1.6), target: C(0, 0, -3.6), color: '#ffe0b8', intensity: 230, angle: 1.1, penumbra: 0.8, distance: 26 },
      fill: { pos: C(-2, 5.4, 6.8), target: C(1, 0.5, -3), color: '#ffc890', intensity: 80, angle: 1.0, penumbra: 1, distance: 24 },
      points: [
        { pos: C(8.0, 0.9, -5.7), color: '#ff6a20', intensity: 10, distance: 8, flicker: 1 },
        ...bays.map((b) => ({ pos: C(b.x, 2.6, b.z), color: '#ffd29a', intensity: 9, distance: 7, flicker: 0.1 })),
        ...lanterns.map((p) => ({ pos: p, color: '#ff9a48', intensity: 14, distance: 10, flicker: 1 })),
      ],
    },
  };
}

// =====================================================================================================================
// Gem Market — cozy bazaar: 3 stalls (NPCs stand in front at the anchors), gem cases, rugs, bunting, fairy lights.
// =====================================================================================================================
export function buildMarket(ctx, Z, group, live, anim, npcs) {
  const K = roomKit(ctx, 'market', Z, group, live, anim);
  const { W, place, collide, swap } = K;
  const keepClear = npcs.map((n) => ({ x: n.x, z: n.z, r: 1.2 }));
  const stallPos = [];

  // stalls behind the NPC anchors (counter front 0.5 m behind the NPC)
  npcs.forEach((n, i) => {
    const s = makeMarketStall(n.name, i + 1);
    const sz = n.z - 1.2;
    place(s, n.x, sz, 0);
    swap('market_stall', s);
    for (const o of [-0.85, 0, 0.85]) collide(n.x + o, sz - 0.05, 0.5);
    keepClear.push({ x: n.x, z: sz, r: 1.6 });
    stallPos.push(W(n.x, 2.2, sz + 1.9)); // in front of the counter: lights the trader, no hotspot on the awning
    // a lantern hanging under the canopy front
    K.lantern(W(n.x + 0.9, 2.5, sz + 0.62), 0.22, n.name === 'collector' ? '#9ff0ff' : undefined);
  });

  // display cases along the side walls (facing the middle)
  [[-10.25, -1.6, Math.PI / 2], [-10.25, 2.4, Math.PI / 2], [10.25, -1.6, -Math.PI / 2], [10.25, 2.4, -Math.PI / 2]].forEach(([x, z, ry], i) => {
    const d = makeGemDisplay(i + 1); place(d, x, z, ry); swap('gem_display', d);
    collide(x, z, 0.62); keepClear.push({ x, z, r: 1 });
  });

  // centrepiece: a gem chandelier hanging over the middle (keeps the sight lines to the stalls clear)
  {
    const top = W(0, Z.ceiling + 0.6, 0.6);
    const hang = W(0, 4.3, 0.6);
    const ch = mesh(new THREE.CylinderGeometry(0.012, 0.012, top.y - hang.y, 4), M.darkIron(), false, false);
    ch.position.copy(hang).add(new THREE.Vector3(0, (top.y - hang.y) / 2, 0)); group.add(ch);
    const rig = new THREE.Group(); rig.position.copy(hang); rig.userData.noBatch = true;
    const iron = [[new THREE.TorusGeometry(0.85, 0.03, 6, 28), T(0, 0, 0, Math.PI / 2)], [new THREE.TorusGeometry(0.45, 0.025, 6, 20), T(0, -0.35, 0, Math.PI / 2)]];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; iron.push([new THREE.CylinderGeometry(0.012, 0.012, 0.95, 4), T(Math.sin(a) * 0.42, 0.42, Math.cos(a) * 0.42, Math.cos(a) * 1.08, 0, -Math.sin(a) * 1.08)]); }
    rig.add(mesh(merge(iron), M.brass(), false, false));
    const byCol = new Map();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, rr = i % 2 ? 0.85 : 0.45, yy = i % 2 ? -0.18 : -0.55;
      const col = GEM_COLORS[(i * 5) % GEM_COLORS.length];
      if (!byCol.has(col)) byCol.set(col, []);
      byCol.get(col).push([new THREE.OctahedronGeometry(0.07, 0), new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * rr, yy, Math.cos(a) * rr), new THREE.Quaternion(), new THREE.Vector3(1, 1.6, 1))]);
      byCol.get(col).push([new THREE.CylinderGeometry(0.004, 0.004, 0.16, 3), T(Math.sin(a) * rr, yy + 0.15, Math.cos(a) * rr)]);
    }
    for (const [col, parts] of byCol) rig.add(mesh(merge(parts), gemMat(col), false, false));
    const big = mesh(new THREE.OctahedronGeometry(0.24, 0), gemMat('#ff9cf5'), false, false);
    big.scale.set(1, 1.5, 1); big.position.y = -0.85; rig.add(big);
    live.add(rig); anim.spinners.push(rig);
    K.glowSprite(W(0, 3.45, 0.6), '#ff9cf5', 1.4, 0.4);
  }

  // rugs
  place(makeRug(3.2, 5.2, ['#7a1e22', '#d9a441', '#1f4f5a', '#e8d6b0']), 0, 1.6, Math.PI / 2 * 0);
  if (K.keep(1)) place(makeRug(2.2, 3.4, ['#2a3f6a', '#d9a441', '#7a1e22', '#e8d6b0']), -6.5, 1.6, 0.12);
  if (K.keep(2)) place(makeRug(2.2, 3.4, ['#4a2a5a', '#e8b931', '#1f5f63', '#efe2c4']), 6.5, 1.8, -0.1);

  // cloth drapes on the back wall between the stalls + side walls
  [[-3, '#6a2a3a'], [3, '#1f4f5a'], [-9.2, '#7a5a1a'], [9.2, '#5a2a6a']].forEach(([x, color], i) => {
    if (i > 1 && !K.keep(i)) return;
    const d = makeDrape(2.0, 2.6, color); d.position.copy(W(x, 3.6, -8.55)); group.add(d);
  });
  // cloth swags on the side walls, between the display cases
  [[-11.05, Math.PI / 2, '#5a2a6a'], [11.05, -Math.PI / 2, '#7a3a1a']].forEach(([x, ry, color], i) => {
    if (!K.keep(i + 4)) return;
    const d = makeDrape(2.2, 2.4, color); d.position.copy(W(x, 3.7, 0.4)); d.rotation.y = ry; group.add(d);
  });

  // bunting + fairy lights criss-crossing under the vault
  const spans = [[[-10.5, 5.2, -7.8], [10.5, 5.0, -7.8]], [[-10.8, 4.9, -2.5], [10.8, 5.1, 3.5]], [[-10.8, 5.0, 4.0], [10.8, 4.8, -3.0]], [[-6, 5.6, -8.4], [-6, 5.0, 7.6]], [[6, 5.6, -8.4], [6, 5.0, 7.6]]];
  spans.forEach(([a, b], i) => { if (i > 2 && !K.keep(i)) return; group.add(makeBunting(W(...a), W(...b), { sag: 0.7 })); });
  const strings = [[[-10.5, 4.4, 6.5], [10.5, 4.4, 6.5]], [[-10.5, 4.6, -5.0], [10.5, 4.6, -5.0]], [[0, 5.8, -8.2], [0, 5.4, 7.4]]];
  const bulbMats = [];
  strings.forEach(([a, b], i) => { if (i > 1 && !K.keep(i)) return; const s = makeLightString(W(...a), W(...b), { sag: 0.8, count: 18, color: i % 2 ? '#ffd27a' : '#ffb35a' }); group.add(s.group); bulbMats.push(s.mat); });
  anim.bulbs.push(...new Set(bulbMats));

  // timber supports with lanterns (corners) + crates, barrels, sacks
  const lanterns = [];
  [[-11.5, -5.5, Math.PI / 2], [11.5, -5.5, -Math.PI / 2], [-11.5, 5.0, Math.PI / 2], [11.5, 5.0, -Math.PI / 2]].forEach(([x, z, ry]) => { const l = K.support(x, z, ry, true); if (l) lanterns.push(l.pos); });
  [[-10.2, 6.6, 'crate'], [-9.4, 7.1, 'barrel'], [10.1, 6.7, 'barrel'], [9.3, 7.2, 'crate'], [-10.3, -6.9, 'barrel'], [10.3, -7.0, 'crate']].forEach(([x, z, kind], i) => {
    if (i > 3 && !K.keep(i)) return;
    const o = kind === 'crate' ? makeCrate(i + 11) : makeBarrel(); place(o, x, z, i * 0.7); swap(kind, o);
    collide(x, z, kind === 'crate' ? 0.55 : 0.36); keepClear.push({ x, z, r: 0.8 });
  });
  // glowing cave mushrooms in the corners (cozy)
  const shroomMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Shroom', color: '#1a3a3a', emissive: '#3ff0d0', emissiveIntensity: 1.4, roughness: 0.6 });
  const stemMat = M.leather();
  const r = rng(12);
  [[-10.6, 7.3], [10.7, -7.6], [-10.7, -7.5], [10.6, 7.6], [-4.5, -7.9], [4.6, -7.9]].forEach(([x, z], i) => {
    if (!K.keep(i)) return;
    const caps = [], stems = [];
    for (let j = 0; j < 5; j++) {
      const h = 0.12 + r() * 0.25, s = 0.06 + r() * 0.1, ox = (r() - 0.5) * 0.6, oz = (r() - 0.5) * 0.6;
      stems.push([new THREE.CylinderGeometry(0.018, 0.026, h, 5), T(ox, h / 2, oz)]);
      const cap = new THREE.SphereGeometry(s, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); caps.push([cap, T(ox, h, oz)]);
    }
    const g = new THREE.Group(); g.add(mesh(merge(stems), stemMat, false), mesh(merge(caps), shroomMat, false, false));
    place(g, x, z, r() * 6);
  });

  const C = (x, y, z) => W(x, y, z);
  return {
    keepClear,
    mood: {
      fog: '#110b10', density: 0.024, sky: '#a898b4', ground: '#4a3428', hemi: 0.95, bloom: 0.95, tint: '#ffb060', exposure: 1.15,
      rim: { color: '#c890ff', intensity: 0.5, from: C(-5, 9, 8), to: C(0, 0, -3) },
      key: { pos: C(0, 7.2, 2.0), target: C(0, 0, -3.2), color: '#ffdcb0', intensity: 220, angle: 1.15, penumbra: 0.85, distance: 26 },
      fill: { pos: C(2, 5.6, 7.0), target: C(-1, 0.6, -4), color: '#ffc8a0', intensity: 70, angle: 1.0, penumbra: 1, distance: 24 },
      points: [
        { pos: C(0, 3.3, 0.6), color: '#ffb8f0', intensity: 9, distance: 9, flicker: 0.1 },
        ...stallPos.map((p, i) => ({ pos: p, color: ['#ffcf7a', '#bff5ff', '#ffb36a'][i] ?? '#ffcf7a', intensity: 7, distance: 7, flicker: 0.5 })),
        ...lanterns.map((p) => ({ pos: p, color: '#ff9a48', intensity: 12, distance: 9, flicker: 1 })),
      ],
    },
  };
}


/** Per-room rock palette (wall strata bands, rust, ceiling, dripstone, rubble) + floor colouring (local x, z). */
export const ROOM_STYLE = {
  arena: {
    bands: ['#6a5248', '#4e3c34', '#6c5040', '#44342c', '#7a5a48'], rust: '#8a3420', ceil: '#2a1c1a', drip: '#5a4840', rubble: '#6a544a',
    floor: (lx, lz, c) => {
      const r = Math.hypot(lx, lz);
      const n = fbmLite(lx * 0.35, lz * 0.35);
      const scorch = Math.max(0, 1 - r / 5.5) * 0.65 + Math.max(0, n - 0.15) * 0.6;
      c.setRGB(0.62, 0.5, 0.42).multiplyScalar(0.9 - scorch * 0.6);
      if (r < 3.2) c.lerp(new THREE.Color(0.55, 0.22, 0.12), (1 - r / 3.2) * 0.35);
      return c;
    },
  },
  factory: {
    bands: ['#7a6656', '#5c4c40', '#6e5a48', '#4c4038', '#7c6650'], rust: '#8a5430', ceil: '#2e2826', drip: '#5e5248', rubble: '#6e6052',
    floor: (lx, lz, c) => {
      const n = fbmLite(lx * 0.3 + 40, lz * 0.3);
      const worn = Math.exp(-((lz + 1.5) ** 2) / 10) * 0.15 + Math.exp(-(lx * lx) / 6) * 0.1;
      c.setRGB(0.85, 0.74, 0.6).multiplyScalar(0.82 + worn - Math.max(0, n) * 0.35);
      return c;
    },
  },
  market: {
    bands: ['#6e5e58', '#54463f', '#6a564c', '#463c38', '#76604f'], rust: '#7a4a38', ceil: '#2a2428', drip: '#5a4e4a', rubble: '#6a5a50',
    floor: (lx, lz, c) => {
      const n = fbmLite(lx * 0.3 - 20, lz * 0.3 + 7);
      const worn = Math.exp(-((lz + 2) ** 2) / 12) * 0.12;
      c.setRGB(0.88, 0.74, 0.62).multiplyScalar(0.84 + worn - Math.max(0, n) * 0.3);
      return c;
    },
  },
};

// cheap 2D value-ish noise for floor colouring
function fbmLite(x, z) {
  const s = (a, b) => Math.sin(a * 1.7 + b * 2.3) * Math.cos(a * 0.9 - b * 1.3);
  return (s(x, z) * 0.6 + s(x * 2.1 + 3, z * 2.1 - 1) * 0.3 + s(x * 4.3, z * 4.3 + 5) * 0.1);
}
export { GEM_COLORS };
