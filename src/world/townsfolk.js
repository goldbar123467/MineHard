// BEDROCK VAULT — Undertown townsfolk: a few villagers who make the town feel lived in. OWNER: lead.
//
//   Mabel the baker   strolls between the shop fronts and the plaza benches, sits a while, waves when you come by,
//                     and sells you a warm bun (E) → Well Fed: more swing damage for a few minutes.
//   Old Tobias Wick   walks his round of the plaza lamps, tips his brass pole up to each one, then rests his legs.
//   Nib and Pebble    two mine kids playing tag round the fountain (then a flop on the bench, then tag again);
//                     join in (E) and now and then they share a lucky pebble.
//
// Models: tools/blender/models/townsfolk_{baker,lamplighter,kid}.py — thigh + shin joints so they really walk (see
// townsfolk_kit.py). Everything lives under ctx.undertown.root() (TOWN-local coords) and only updates while you are
// in Undertown. Low tier keeps two of them. API: ctx.townsfolk.damageMult() (combat), .fed() → seconds left,
// .actors() (debug / tests).

import * as THREE from 'three';
import { TOWNSFOLK, DAY, ZONES } from '../core/data.js';
import { SQUARE, BENCHES, PLAZA_LAMPS, WELCOME } from './undertown.js';
import { collapseJoints } from '../gems/bake.js';
import { el, injectStyle } from '../ui/dom.js';
import { clamp } from '../player/noise.js';

const JOINTS = ['body', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r', 'shin_l', 'shin_r'];
const TAU = Math.PI * 2;
/** Frame-rate independent ease of `cur` toward `to`. */
const approach = (cur, to, rate, dt) => cur + (to - cur) * (1 - Math.exp(-rate * dt));
const RING = 3.05;
const ROUND = [0, 1, 3, 2];   // Tobias's lamp round (PLAZA_LAMPS indices: round the plaza, not across it)            // the kids' tag circle round the fountain
const OBST = [                // plaza obstacles as circles (TOWN-local)
  { x: SQUARE.x, z: SQUARE.z, r: 2.25 },
  ...BENCHES.map((b) => ({ x: b.x, z: b.z, r: 1.0, bench: b })),
  ...PLAZA_LAMPS.map(([x, z]) => ({ x, z, r: 0.45 })),
  { x: -8.2, z: 4, r: 0.65 }, { x: 8.2, z: 4, r: 0.65 }, { x: -2.6, z: 18.4, r: 0.65 }, { x: 2.6, z: 18.4, r: 0.65 },
  { x: WELCOME.x, z: WELCOME.z, r: 0.95 },
];
// where Mabel likes to stop and chat (TOWN-local, all on open ground)
const STOPS = [
  { x: 0, z: -10.6, face: Math.PI }, { x: 13.5, z: -10.6, face: Math.PI }, { x: -13.5, z: -10.6, face: Math.PI },
  { x: 16.4, z: 11.2, face: Math.PI / 2 }, { x: -3.4, z: 14.2, face: -2.6 }, { x: 9.5, z: 4, face: -Math.PI / 2 },
  { x: -9.5, z: 4.6, face: Math.PI / 2 },
];
const SEATS = BENCHES.flatMap((b, bi) => [-1, 1].map((k) => {
  const ox = k * 0.42, c = Math.cos(b.ry), s = Math.sin(b.ry);
  const x = b.x + c * ox + s * 0.04, z = b.z - s * ox + c * 0.04;
  return { bench: bi, x, z, ry: b.ry, ax: x + s * 0.62, az: z + c * 0.62, who: null };
}));

const PEOPLE = [
  { id: 'mabel', name: 'Mabel', model: 'townsfolk_baker', hip: 0.58, walk: 0.95, swingL: 0.12, swingR: 0.5, low: true },
  { id: 'tobias', name: 'Old Tobias', model: 'townsfolk_lamplighter', hip: 0.7, walk: 0.85, swingL: 0.45, swingR: 0.1, accent: '#b8463a', low: true },
  { id: 'nib', name: 'Nib', model: 'townsfolk_kid', hip: 0.4, walk: 1.2, swingL: 0.6, swingR: 0.55, accent: '#d24a3c' },
  { id: 'pebble', name: 'Pebble', model: 'townsfolk_kid', hip: 0.4, walk: 1.2, swingL: 0.6, swingR: 0.55, accent: '#3f86d6', scale: 0.93 },
];

const LINES = {
  mabel: {
    morning: ['Mornin\', dear! Buns are still warm.', 'Up with the lamps, are we?', 'First batch of the day — smell that!'],
    day: ['Busy down the mine today? I can hear it from here.', 'Mind the carts, love.', 'Have you eaten? You look peaky.'],
    evening: ['Last buns of the day, going cheap. Well — not cheap.', 'Tobias is lighting up. Time for a sit.', 'Long day? Off you pop to the bench.'],
  },
  tobias: {
    morning: ['Lamps out soon. The rock keeps its own sun.', 'Morning. Forty years I\'ve walked this round.'],
    day: ['A lamp is only as good as its wick, I always say.', 'Ah, the plaza. Best lamps in the whole deep.', 'Mind my pole, now.'],
    evening: ['Evening. Every lamp in this town, lit by these hands.', 'There we are — warm light for tired miners.'],
  },
  nib: { any: ['Tag! You\'re it!', 'Can\'t catch me!', 'I\'m gonna be a miner like you!'] },
  pebble: { any: ['No fair, you\'re taller!', 'Wanna see my rock? It\'s a good rock.', 'Hee hee!'] },
};

export function create(ctx) {
  const { state, events } = ctx;
  const Q = ctx.quality?.tier || {};
  const lowTier = !!Q.lambert;
  const shadows = !!Q.shadows;
  const CX = ZONES.undertown.center.x, CZ = ZONES.undertown.center.z;
  const T = () => state.townsfolk || (state.townsfolk = { fed: 0, buns: 0, pebbleCd: 0, pebbles: 0 });

  const actors = [];
  let built = false, time = 0;
  const here = () => (ctx.zones?.current ?? 'mine') === 'undertown';
  const eyeV = new THREE.Vector3(), lookV = new THREE.Vector3(), toV = new THREE.Vector3(), pl = { x: 0, z: 0, near: false };

  // ------------------------------------------------------------------ models
  function tintAccent(model, color) {
    if (!color) return;
    const c = new THREE.Color(color), copies = new Map();
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = [].concat(o.material).map((m) => {
        if (!/^Town_Accent/i.test(m?.name || '')) return m;
        if (!copies.has(m)) { const k = m.clone(); k.color?.copy(c); copies.set(m, k); }
        return copies.get(m);
      });
      o.material = Array.isArray(o.material) ? mats : mats[0];
    });
  }
  function makeActor(def) {
    const root = new THREE.Group(); root.name = `folk-${def.id}`;
    const a = {
      def, root, model: null, J: {}, pos: new THREE.Vector3(), yaw: 0, speed: 0, amp: 0, phase: Math.random() * TAU,
      path: [], mode: 'idle', modeT: 1 + Math.random() * 2, sitK: 0, seat: null, wave: 0, waveCd: 4, look: 0, lookK: 0,
      armR: 0, armRK: 0, lean: 0, headUp: 0, hop: 0, run: 0, greetCd: 3, hit: new THREE.Vector3(), lampI: 0, ang: 0,
    };
    if (def.scale) root.scale.setScalar(def.scale);
    ctx.assets?.model?.(def.model)?.then?.((m) => {
      if (!m) return;
      tintAccent(m, def.accent);
      try { collapseJoints(m, JOINTS); } catch (err) { console.warn('[townsfolk] bake failed', err); }
      m.traverse((o) => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = true; } });
      a.model = m; root.add(m);
      for (const n of JOINTS) a.J[n] = m.getObjectByName(n) || null;
    })?.catch?.(() => {});
    return a;
  }

  function build() {
    const parent = ctx.undertown?.root?.();
    if (!parent) return false;
    for (const def of PEOPLE) {
      if (lowTier && !def.low) continue;
      const a = makeActor(def);
      parent.add(a.root);
      actors.push(a);
    }
    const by = (id) => actors.find((a) => a.def.id === id);
    const m = by('mabel'); if (m) { m.pos.set(-3.4, 0, 12.6); m.yaw = Math.PI; }
    const t = by('tobias'); if (t) { t.pos.set(5.8, 0, -2.6); t.yaw = 0; t.lampI = 1; }
    const kids = actors.filter((a) => a.def.model === 'townsfolk_kid');
    kids.forEach((k, i) => { k.ang = i * 1.3; k.mode = 'tag'; k.modeT = 14; k.pos.set(Math.sin(k.ang) * RING, 0, SQUARE.z + Math.cos(k.ang) * RING); });
    built = true;
    return true;
  }

  // ------------------------------------------------------------------ paths (straight lines round the plaza obstacles)
  function blocker(ax, az, bx, bz, skip) {
    let best = null, bestT = 2;
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    for (const o of OBST) {
      if (o === skip || o.bench === skip) continue;
      if (Math.hypot(ax - o.x, az - o.z) < o.r + 0.05 || Math.hypot(bx - o.x, bz - o.z) < o.r + 0.05) continue;
      const t = clamp(((o.x - ax) * dx + (o.z - az) * dz) / L2, 0, 1);
      const cx = ax + dx * t, cz = az + dz * t;
      if (Math.hypot(cx - o.x, cz - o.z) < o.r + 0.3 && t < bestT) { best = { o, cx, cz }; bestT = t; }
    }
    return best;
  }
  function route(ax, az, bx, bz, skip = null, depth = 0) {
    const b = depth < 4 ? blocker(ax, az, bx, bz, skip) : null;
    if (!b) return [new THREE.Vector3(bx, 0, bz)];
    let nx = b.cx - b.o.x, nz = b.cz - b.o.z;
    let n = Math.hypot(nx, nz);
    if (n < 1e-3) { nx = -(bz - az); nz = bx - ax; n = Math.hypot(nx, nz) || 1; }
    const k = (b.o.r + 0.55) / n;
    const px = b.o.x + nx * k, pz = b.o.z + nz * k;
    return [...route(ax, az, px, pz, skip, depth + 1), ...route(px, pz, bx, bz, skip, depth + 1)];
  }
  function goTo(a, x, z, skip = null) { a.path = route(a.pos.x, a.pos.z, x, z, skip); }

  // ------------------------------------------------------------------ seats
  function takeSeat(a, prefer = null) {
    const free = SEATS.filter((s) => !s.who && (prefer == null || s.bench === prefer));
    if (!free.length) return null;
    free.sort((p, q) => Math.hypot(p.x - a.pos.x, p.z - a.pos.z) - Math.hypot(q.x - a.pos.x, q.z - a.pos.z));
    const s = free[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * free.length)];
    s.who = a.def.id; a.seat = s;
    goTo(a, s.ax, s.az, BENCHES[s.bench]);
    return s;
  }
  function leaveSeat(a) { if (a.seat) { a.seat.who = null; a.seat = null; } }

  // ------------------------------------------------------------------ movement
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  /** Walk along a.path; returns true once arrived. */
  function walk(a, dt, speed) {
    const tgt = a.path[0];
    if (!tgt) { a.speed = approach(a.speed, 0, 8, dt); return true; }
    const dx = tgt.x - a.pos.x, dz = tgt.z - a.pos.z, d = Math.hypot(dx, dz);
    if (d < (a.path.length > 1 ? 0.35 : 0.12)) { a.path.shift(); return a.path.length === 0 && (a.speed = approach(a.speed, 0, 8, dt), true); }
    const want = Math.atan2(dx, dz);
    const turn = angDiff(a.yaw, want);
    a.yaw += clamp(turn, -dt * 4, dt * 4);
    // the player in the way: stop politely and look at them
    let block = 1;
    if (pl.near) {
      const px = pl.x - a.pos.x, pz = pl.z - a.pos.z, pd = Math.hypot(px, pz);
      if (pd < 1.15 && (px * Math.sin(a.yaw) + pz * Math.cos(a.yaw)) / (pd || 1) > 0.35) block = 0;
    }
    const target = speed * Math.max(0, Math.cos(turn)) * block * Math.min(1, d / 0.5 + 0.35);
    a.speed = approach(a.speed, target, 5, dt);
    a.pos.x += Math.sin(a.yaw) * a.speed * dt;
    a.pos.z += Math.cos(a.yaw) * a.speed * dt;
    return false;
  }
  function faceTo(a, yaw, dt) { a.yaw += clamp(angDiff(a.yaw, yaw), -dt * 3, dt * 3); }

  // ------------------------------------------------------------------ brains
  function hour() { const t = state.day?.t ?? 0; return DAY.startHour + Math.min(1, t / DAY.length) * (DAY.endHour - DAY.startHour); }

  function mabel(a, dt) {
    a.modeT -= dt;
    switch (a.mode) {
      case 'idle':
        a.speed = approach(a.speed, 0, 8, dt);
        if (a.stop) faceTo(a, a.stop.face, dt);
        if (a.modeT <= 0) {
          if (Math.random() < 0.4 && takeSeat(a)) { a.mode = 'toSeat'; break; }
          const opts = STOPS.filter((s) => s !== a.stop);
          a.stop = opts[Math.floor(Math.random() * opts.length)];
          goTo(a, a.stop.x, a.stop.z); a.mode = 'walk';
        }
        break;
      case 'walk':
        if (walk(a, dt, a.def.walk)) { a.mode = 'idle'; a.modeT = 4 + Math.random() * 4; }
        break;
      default: seatModes(a, dt, 10 + Math.random() * 10);
    }
  }

  function tobias(a, dt) {
    a.modeT -= dt;
    switch (a.mode) {
      case 'idle':
        a.speed = approach(a.speed, 0, 8, dt);
        if (a.modeT <= 0) {
          const [lx, lz] = PLAZA_LAMPS[ROUND[a.lampI]];
          // stand on the plaza side of the post, a pole's reach away
          const dx = SQUARE.x - lx, dz = SQUARE.z - lz, n = Math.hypot(dx, dz);
          a.lamp = { x: lx, z: lz, sx: lx + dx / n * 1.0, sz: lz + dz / n * 1.0 };
          goTo(a, a.lamp.sx, a.lamp.sz); a.mode = 'walk';
        }
        break;
      case 'walk':
        if (walk(a, dt, a.def.walk)) { a.mode = 'light'; a.modeT = 3.2; a.lit = false; }
        break;
      case 'light': {
        a.speed = approach(a.speed, 0, 8, dt);
        faceTo(a, Math.atan2(a.lamp.x - a.pos.x, a.lamp.z - a.pos.z), dt);
        const k = a.modeT > 2.6 ? (3.2 - a.modeT) / 0.6 : a.modeT < 0.7 ? a.modeT / 0.7 : 1;
        a.armR = -0.62 * k; a.armRK = 1; a.lean = -0.06 * k; a.headUp = -0.4 * k;
        if (!a.lit && a.modeT < 1.8) {
          a.lit = true;
          const p = new THREE.Vector3(CX + a.lamp.x, 2.85, CZ + a.lamp.z);
          try { ctx.floaters?.show?.({ pos: p, text: '✦', cls: 'tune', life: 1.1, rise: 26, pop: 1.2 }); } catch { /* optional */ }
          try { ctx.audio?.play?.('clink', { pos: p }); } catch { /* optional */ }
        }
        if (a.modeT <= 0) {
          a.armRK = 0; a.lean = 0; a.headUp = 0;
          a.lampI = (a.lampI + 1) % ROUND.length;
          if (a.lampI === 0 && takeSeat(a)) { a.mode = 'toSeat'; break; }
          a.mode = 'idle'; a.modeT = 0.8;
        }
        break;
      }
      default: seatModes(a, dt, 16 + Math.random() * 8);
    }
  }

  /** toSeat → sitDown → sit → standUp → idle (shared). */
  function seatModes(a, dt, sitFor) {
    const s = a.seat;
    if (!s) { a.mode = 'idle'; a.modeT = 1; return; }
    if (a.mode === 'toSeat') {
      if (walk(a, dt, a.def.walk * (a.run ? 1.6 : 1))) { a.mode = 'sitDown'; a.modeT = 0.8; }
    } else if (a.mode === 'sitDown') {
      faceTo(a, s.ry, dt * 2);
      const k = 1 - Math.max(0, a.modeT) / 0.8;
      a.sitK = k * k * (3 - 2 * k);
      a.pos.x = s.ax + (s.x - s.ax) * a.sitK; a.pos.z = s.az + (s.z - s.az) * a.sitK;
      if (a.modeT <= 0) { a.mode = 'sit'; a.modeT = sitFor; a.yaw = s.ry; }
    } else if (a.mode === 'sit') {
      if (a.modeT <= 0) { a.mode = 'standUp'; a.modeT = 0.8; }
    } else if (a.mode === 'standUp') {
      const k = Math.max(0, a.modeT) / 0.8;
      a.sitK = k * k * (3 - 2 * k);
      a.pos.x = s.ax + (s.x - s.ax) * a.sitK; a.pos.z = s.az + (s.z - s.az) * a.sitK;
      if (a.modeT <= 0) { a.sitK = 0; leaveSeat(a); a.mode = a.def.model === 'townsfolk_kid' ? 'tag' : 'idle'; a.modeT = a.mode === 'tag' ? 12 + Math.random() * 6 : 1.5; }
    }
  }

  let tagDir = 1, tagSpin = 0, kidRests = 0;
  function kids(dt) {
    const ks = actors.filter((a) => a.def.model === 'townsfolk_kid');
    if (!ks.length) return;
    const lead = ks[0];
    for (const k of ks) k.modeT -= dt;
    const tagging = ks.every((k) => k.mode === 'tag' || k.mode === 'caught');
    if (tagging) {
      if (lead.mode === 'tag' && lead.modeT <= 0) {
        // the chaser catches up: a stop, a squeal, swap direction
        for (const k of ks) { k.mode = 'caught'; k.modeT = 1.5; k.hop = 1; }
        try { ctx.audio?.play?.('giggle', { pos: new THREE.Vector3(CX + lead.pos.x, 1, CZ + lead.pos.z) }); } catch { /* optional */ }
      } else if (lead.mode === 'caught' && lead.modeT <= 0) {
        tagDir = -tagDir; kidRests++;
        if (kidRests % 3 === 0 && SEATS.filter((s) => !s.who && s.bench === 2).length >= ks.length) {
          for (const k of ks) { k.run = 1; takeSeat(k, 2); k.mode = 'toSeat'; }
        } else for (const k of ks) { k.mode = 'tag'; k.modeT = 12 + Math.random() * 6; }
      }
      // circle the fountain: the leader runs, the chaser gains on it; swerve round the player if they stand in the way
      const sp = lead.mode === 'tag' ? 2.25 : 0;
      tagSpin = approach(tagSpin, sp, lead.mode === 'tag' ? 2 : 6, dt);
      ks.forEach((k, i) => {
        if (k.mode !== 'tag' && k.mode !== 'caught') return;
        const gap = i === 0 ? 0 : -tagDir * (0.55 + Math.max(0, lead.modeT) * 0.06);
        const want = (lead.ang + gap);
        if (i === 0) k.ang += tagDir * tagSpin / RING * dt;
        else k.ang += angDiff(k.ang, want) * Math.min(1, dt * 3);
        let r = RING;
        if (pl.near) {
          const pa = Math.atan2(pl.x - SQUARE.x, pl.z - SQUARE.z), pr = Math.hypot(pl.x - SQUARE.x, pl.z - SQUARE.z);
          if (Math.abs(pr - RING) < 0.9 && Math.abs(angDiff(k.ang, pa)) < 0.75) r = pr < RING ? RING + 0.75 : RING - 0.45;
        }
        k.r = approach(k.r ?? RING, r, 4, dt);
        const nx = SQUARE.x + Math.sin(k.ang) * k.r, nz = SQUARE.z + Math.cos(k.ang) * k.r;
        const dx = nx - k.pos.x, dz = nz - k.pos.z, d = Math.hypot(dx, dz);
        const step = Math.min(d, 3.2 * dt);   // never teleport (e.g. coming back from the bench)
        if (d > 1e-4) { k.pos.x += dx / d * step; k.pos.z += dz / d * step; }
        const v = step / Math.max(dt, 1e-3);
        if (v > 0.1) k.yaw += clamp(angDiff(k.yaw, Math.atan2(dx, dz)), -dt * 8, dt * 8);
        k.speed = approach(k.speed, v, 8, dt);
        k.run = 1;
      });
    } else {
      for (const k of ks) {
        if (k.mode === 'tag' || k.mode === 'caught') { k.speed = approach(k.speed, 0, 8, dt); continue; }
        seatModes(k, dt, 7 + Math.random() * 3);
        if (k.mode === 'sit') k.run = 0;
      }
      if (ks.every((k) => k.mode === 'tag') && lead) {
        lead.ang = Math.atan2(lead.pos.x - SQUARE.x, lead.pos.z - SQUARE.z);
        ks.slice(1).forEach((k) => { k.ang = Math.atan2(k.pos.x - SQUARE.x, k.pos.z - SQUARE.z); });
      }
    }
  }

  // ------------------------------------------------------------------ pose (gait + sit + gestures)
  function pose(a, dt) {
    const J = a.J;
    a.root.position.set(a.pos.x, 0, a.pos.z);
    a.root.rotation.y = a.yaw;
    if (!J.body || !a.model) return;
    const hip = a.def.hip;
    const run = clamp(a.speed / a.def.walk - 1, 0, 1.2) * (a.run ? 1 : 0.4);
    const wantAmp = clamp(a.speed / a.def.walk, 0, 1.25);
    a.amp = approach(a.amp, wantAmp, 8, dt);
    const cycle = hip * (2.3 + run * 0.9);
    a.phase += (a.speed / cycle) * TAU * dt;
    const w = a.amp * (1 - a.sitK);
    const sK = a.sitK;
    const thighA = (0.42 + run * 0.22) * w, kneeA = (0.7 + run * 0.5) * w;
    const sn = Math.sin(a.phase);
    for (const [side, off] of [['l', 0], ['r', Math.PI]]) {
      const ph = a.phase + off, s = Math.sin(ph), c = Math.cos(ph);
      let th = -s * thighA, kn = Math.max(0, c) * kneeA + 0.06 * w;
      const dangle = a.def.model === 'townsfolk_kid' ? Math.sin(time * 3.1 + off * 0.7) * 0.32 : Math.sin(time * 0.9 + off) * 0.05;
      th = th * (1 - sK) + -1.48 * sK;
      kn = kn * (1 - sK) + (1.42 + dangle) * sK;
      J[`leg_${side}`].rotation.x = th;
      J[`shin_${side}`].rotation.x = kn;
    }
    // hips dip when the legs spread (feet stay planted), a hop on a squeal, seated lift onto the bench
    const thMax = Math.abs(sn) * thighA;
    a.hop = Math.max(0, a.hop - dt * 1.6);
    const hopY = a.hop > 0 ? Math.sin(Math.PI * (1 - a.hop)) * 0.12 : 0;
    const walkY = -hip * (1 - Math.cos(thMax)) + run * 0.04 * Math.abs(Math.cos(a.phase));
    const seatY = 0.53 - hip;
    a.model.position.y = walkY * (1 - sK) + seatY * sK + hopY;
    a.model.position.z = -0.1 * sK;
    // body: lean into the walk, sway, settle back when seated
    J.body.rotation.x = (0.05 + run * 0.12) * w + a.lean - 0.06 * sK;
    J.body.rotation.y = sn * 0.09 * w;
    J.body.rotation.z = sn * 0.035 * w + Math.sin(time * 1.3) * 0.008;
    // arms: swing opposite the legs, plus gestures (wave on arm_r for most; Tobias waves with his free left hand)
    if (a.wave > (a.waveLen || 0)) a.waveLen = a.wave;
    a.wave = Math.max(0, a.wave - dt);
    if (a.wave <= 0) a.waveLen = 0;
    const waveK = a.wave > 0 ? clamp(Math.min(a.wave, a.waveLen - a.wave) / 0.3, 0, 1) : 0;
    const wv = Math.sin(time * 11) * 0.28;
    const waveArm = a.def.id === 'tobias' ? 'arm_l' : 'arm_r';
    const restL = sK * -0.35, restR = sK * -0.35;
    let lx = sn * a.def.swingL * w + restL, rx = -sn * a.def.swingR * w + restR;
    let lz = 0, rz = 0;
    a.armK = approach(a.armK || 0, a.armRK, 6, dt);
    rx = rx * (1 - a.armK) + a.armR * a.armK;
    if (waveArm === 'arm_r') { rx = rx * (1 - waveK) + -2.5 * waveK; rz = (-0.35 + wv) * waveK; }
    else { lx = lx * (1 - waveK) + -2.5 * waveK; lz = (0.35 - wv) * waveK; }
    J.arm_l.rotation.x = lx; J.arm_l.rotation.z = lz + 0.05 * run;
    J.arm_r.rotation.x = rx; J.arm_r.rotation.z = rz - 0.05 * run;
    // head: bob with the step, look at the player when close, look up at a lamp
    a.lookK = approach(a.lookK, pl.near && a.lookAt ? 1 : 0, 4, dt);
    J.head.rotation.y = a.look * a.lookK + Math.sin(time * 0.4 + a.phase * 0.1) * 0.12 * (1 - a.lookK);
    J.head.rotation.x = a.headUp + Math.cos(a.phase * 2) * 0.03 * w;
  }

  // ------------------------------------------------------------------ talking + the player
  injectStyle('bv-folk', `
#bv-folk-say { position: absolute; left: 0; top: 0; transform: translate(-50%, -100%); max-width: 240px; padding: 7px 11px; border-radius: 12px;
  background: rgba(252,244,226,0.95); color: #3a2a1c; font: 600 13px/1.35 var(--bv-font, system-ui, sans-serif); text-align: center;
  box-shadow: 0 3px 12px rgba(0,0,0,0.35); pointer-events: none; opacity: 0; transition: opacity .25s; z-index: 5; }
#bv-folk-say.on { opacity: 1; }
#bv-folk-say::after { content: ''; position: absolute; left: 50%; bottom: -7px; margin-left: -7px; border: 7px solid transparent; border-bottom: 0; border-top-color: rgba(252,244,226,0.95); }
#bv-folk-say b { color: #8a4a1e; display: block; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; }
#bv-fed { position: absolute; left: 16px; bottom: 200px; display: none; align-items: center; gap: 8px; padding: 5px 12px 5px 8px; font-size: 13px;
  font-family: var(--bv-font, system-ui, sans-serif); background: rgba(12,10,9,0.72); border-left: 2px solid #e8a456; text-shadow: 0 1px 3px #000;
  color: var(--bv-text, #eee); pointer-events: none; }
#bv-fed.on { display: flex; } #bv-fed .m { color: #ffc98a; font-variant-numeric: tabular-nums; }`);
  const bubble = el('div', { id: 'bv-folk-say' });
  const chip = el('div', { id: 'bv-fed' });
  const attach = () => {
    const hud = document.getElementById('bv-hud');
    const stack = document.getElementById('bv-status') || hud;
    if (stack && chip.parentNode !== stack) stack.appendChild(chip);   // cozy HUD: one status stack
    if (hud && bubble.parentNode !== hud) hud.appendChild(bubble);
  };
  events.on('game:start', attach);
  setTimeout(attach, 0);
  let sayer = null, sayT = 0;
  const lastLine = {};
  function say(a, text) {
    if (!text) return;
    sayer = a; sayT = Math.max(2.6, text.length * 0.065);
    bubble.innerHTML = '';
    bubble.append(el('b', a.def.name), document.createTextNode(text));
    bubble.classList.add('on');
  }
  function pickLine(a) {
    const L = LINES[a.def.id] || {};
    const h = hour();
    const pool = L.any || (h < 10 ? L.morning : h >= 18 ? L.evening : L.day) || [];
    if (!pool.length) return '';
    let i = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && i === lastLine[a.def.id]) i = (i + 1) % pool.length;
    lastLine[a.def.id] = i;
    return pool[i];
  }
  const scr = new THREE.Vector3();
  function placeBubble() {
    if (!sayer) return;
    if (sayT <= 0 || !here()) { bubble.classList.remove('on'); sayer = null; return; }
    const cam = ctx.camera;
    if (!cam) return;
    const top = sayer.def.model === 'townsfolk_kid' ? 1.35 : sayer.def.id === 'tobias' ? 1.95 : 1.75;
    scr.set(CX + sayer.pos.x, top + (sayer.sitK ? -0.45 * sayer.sitK : 0), CZ + sayer.pos.z).project(cam);
    if (scr.z > 1 || Math.abs(scr.x) > 1.2 || Math.abs(scr.y) > 1.2) { bubble.style.opacity = '0'; return; }
    bubble.style.opacity = '';
    const W = window.innerWidth, H = window.innerHeight;
    bubble.style.left = `${((scr.x + 1) / 2) * W}px`;
    bubble.style.top = `${((1 - scr.y) / 2) * H - 6}px`;
  }

  function fedLeft() { return Math.max(0, T().fed || 0); }
  function bunCost() { return Math.round(TOWNSFOLK.bun.cost + TOWNSFOLK.bun.perLayer * (state.rock?.layer || 0)); }
  function buyBun(a) {
    const cost = bunCost();
    const r = ctx.actions?.spendGold?.(cost, 'townsfolk');
    if (!r?.ok) { say(a, `That\'s ${cost} gold, love. Come back when the mine\'s paid you.`); return; }
    const t = T();
    t.fed = TOWNSFOLK.bun.duration; t.buns = (t.buns || 0) + 1;
    say(a, ['Fresh from the oven — mind, it\'s hot!', 'There you go. Eat it while it\'s warm!', 'A miner can\'t swing on an empty belly.'][t.buns % 3]);
    try { ctx.audio?.play?.('coins'); } catch { /* optional */ }
    ctx.ui?.toast?.(`Well Fed — +${Math.round((TOWNSFOLK.bun.damageMult - 1) * 100)}% swing damage for ${Math.round(TOWNSFOLK.bun.duration / 60)} min`, 'gold', 3200);
    a.wave = 1.6;
    events.emit('townsfolk:bun', { cost });
    ctx.save?.save?.();
  }
  function playTag(a) {
    const t = T();
    a.hop = 1;
    if ((t.pebbleCd || 0) > 0) { say(a, pickLine(a)); return; }
    const gold = Math.round(TOWNSFOLK.pebble.gold + TOWNSFOLK.pebble.perLayer * (state.rock?.layer || 0));
    t.pebbleCd = TOWNSFOLK.pebble.cooldown; t.pebbles = (t.pebbles || 0) + 1;
    ctx.actions?.addGold?.(gold, 'townsfolk');
    say(a, `You found us! Here — a lucky pebble. It's got gold in it! (+${gold} gold)`);
    try { ctx.audio?.play?.('coins'); } catch { /* optional */ }
    events.emit('townsfolk:pebble', { gold });
    ctx.save?.save?.();
  }
  function talk(a) {
    if (a.def.id === 'mabel') return buyBun(a);
    if (a.def.model === 'townsfolk_kid') return playTag(a);
    a.wave = 1.8;
    say(a, pickLine(a));
  }

  const hits = Object.fromEntries(PEOPLE.map((d) => [d.id, new THREE.Vector3()]));
  function start() {
    for (const def of PEOPLE) {
      const get = () => actors.find((a) => a.def.id === def.id);
      ctx.interact?.register?.({
        id: `folk-${def.id}`,
        zone: 'undertown',
        position: hits[def.id],
        radius: 2.6,
        enabled: () => {
          const a = get();
          if (!a?.model || !here() || !ctx.player?.getEyePosition) return false;
          ctx.player.getEyePosition(eyeV); ctx.player.getLookDirection(lookV);
          toV.set(CX + a.pos.x - eyeV.x, (a.def.model === 'townsfolk_kid' ? 0.8 : 1.2) - eyeV.y, CZ + a.pos.z - eyeV.z);
          const d = toV.length();
          return d < 3.2 && toV.dot(lookV) / d > Math.cos(Math.min(0.45, 0.16 + 0.3 / Math.max(0.5, d)));
        },
        prompt: () => {
          if (def.id === 'mabel') return fedLeft() > 0 ? `Buy another bun from Mabel — ${bunCost()} gold (Well Fed · ${Math.ceil(fedLeft())} s)` : `Buy a warm bun from Mabel — ${bunCost()} gold`;
          if (def.model === 'townsfolk_kid') return (T().pebbleCd || 0) > 0 ? `Play tag with ${def.name}` : `Play tag with ${def.name} ✦`;
          return `Chat with ${def.name}`;
        },
        onInteract: () => { const a = get(); if (a) talk(a); },
      });
    }
  }

  // ------------------------------------------------------------------ update
  let chipKey = '';
  function update(dt) {
    dt = Math.min(dt, 0.1);
    const t = T();
    if (t.fed > 0) t.fed = Math.max(0, t.fed - dt);
    if (t.pebbleCd > 0) t.pebbleCd = Math.max(0, t.pebbleCd - dt);
    const key = t.fed > 0 ? `${Math.ceil(t.fed)}` : '';
    if (key !== chipKey) {
      chipKey = key;
      chip.classList.toggle('on', !!key);
      if (key) { chip.innerHTML = ''; chip.append(el('span', '🥐'), el('span', 'Well Fed'), el('span.m', `+${Math.round((TOWNSFOLK.bun.damageMult - 1) * 100)}% · ${key}s`)); }
    }
    if (!here()) { if (sayer) placeBubble(); return; }
    if (!built && !build()) return;
    time += dt;
    sayT -= dt;
    // where the player is (TOWN-local)
    if (ctx.player?.getEyePosition) {
      ctx.player.getEyePosition(eyeV);
      pl.x = eyeV.x - CX; pl.z = eyeV.z - CZ; pl.near = true;
    } else pl.near = false;
    for (const a of actors) {
      if (a.def.id === 'mabel') mabel(a, dt);
      else if (a.def.id === 'tobias') tobias(a, dt);
    }
    kids(dt);
    for (const a of actors) {
      // greet: turn the head to you when you're close, wave the first time you come by
      const dx = pl.x - a.pos.x, dz = pl.z - a.pos.z, d = Math.hypot(dx, dz);
      a.lookAt = d < 4.5;
      a.look = clamp(angDiff(a.yaw, Math.atan2(dx, dz)), -1.1, 1.1);
      a.greetCd -= dt;
      if (d < 3.4 && a.greetCd <= 0 && a.mode !== 'light' && a.mode !== 'tag') {
        a.greetCd = 45 + Math.random() * 30;
        a.wave = 1.6;
        if (!sayer || sayT < 0.5) say(a, pickLine(a));
      }
      pose(a, dt);
      hits[a.def.id].set(CX + a.pos.x, 0, CZ + a.pos.z);
    }
    placeBubble();
  }

  return {
    start, update,
    damageMult: () => (fedLeft() > 0 ? TOWNSFOLK.bun.damageMult : 1),
    fed: fedLeft,
    actors: () => actors.map((a) => ({ id: a.def.id, x: a.pos.x, z: a.pos.z, mode: a.mode, sit: a.sitK, speed: a.speed, loaded: !!a.model })),
    talk: (id) => { const a = actors.find((x) => x.def.id === id); if (a) talk(a); },
  };
}
