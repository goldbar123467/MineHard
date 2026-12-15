// BEDROCK VAULT — auto-miners on pads: placement, timing, damage, upgrades. OWNER: agent 4 (economy).
//
//   ctx.machines.openPad(i)      open the pad panel (empty pad → place/buy; occupied → upgrade)
//   ctx.machines.list()          → [{ uid, type, name, level, pad, damage, cycle, dps, active, deploying, progress, dealt }]
//                                  damage/cycle/dps are EFFECTIVE (equipped Overclock / Foreman etc. applied)
//   ctx.machines.totalDps()      → summed effective dmg/s of every installed machine (for the HUD)
//   ctx.machines.activeDps()     → same, counting only machines hitting the rock right now
//   ctx.machines.effectiveStats(type, level) → { damage, cycle, dps, base, speed, dmgMult }
//   ctx.machines.pick(eye, dir, reach)  → { uid, distance, point } nearest machine body the ray hits, or null
//   ctx.machines.whack(uid, point, dir) percussive maintenance (the pickaxe calls it): +TUNEUP.speed for
//                                  TUNEUP.duration s, then a cooldown; the machine wobbles either way. → 'tuned' | 'cooldown'
//
// For each state.machines entry this module creates a model via ctx.machineModels.create(type, level), puts it on its
// pad facing the rock (rotation.y = atan2(-x, -z); model front = +Z), runs a cycle timer (cycle / mods.machineSpeed)
// and on every wrap calls ctx.combat.machineHit(machine, damage, point, normal) at the rock surface facing the pad.
// Machines only work while ctx.combat.canDamage() (idle while the rock is broken or rising) and keep working while
// any panel is open. Emits machine:idle { machine, idle } on transitions and machine:landed { machine } when a newly
// placed machine touches down.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { el, injectStyle } from '../ui/dom.js';
import {
  LAYOUT, MACHINES, MACHINE_ORDER, machineStats, machineUnlocked, machineUnlockText, layerDef,
  padBuilt, padBuildable, machinePerk, machineSkillMods, TUNEUP, skillOwned, SKILL_MASTERY,
  machineTypeLevel, machineTypeStats, partEffect, MACHINE_MAX_LEVEL, machineSynergy, PAD_RING, BONUS,
} from '../core/data.js';
import {
  injectEconStyle, effectiveStats, machineMods, machineNumbers, machineArt, padMap, padName, typeLevelTag, num,
  createGoldCounter, machineColor, synergyBlock, synergyPreviewText,
} from './econ.js';

const DROP_TIME = 0.5;      // s falling from above
const SETTLE_TIME = 0.45;   // s of squash & settle after touchdown
const DROP_HEIGHT = 7;
const AIM_REFRESH = 0.25;   // s between surface re-aims (raycasts against the rock are not free)
const MACHINE_RADIUS = 0.9; // collider
const FIRST_CYCLE_HEAD_START = 0.55; // a freshly placed machine strikes after ~half a cycle — instant feedback
const CYAN = new THREE.Color('#7fd4ff');

const CSS = `
.bvm-pad { display: grid; grid-template-columns: 176px 1fr; gap: 22px; align-items: start; }
.bvm-side { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
.bvm-side .bvm-padname { font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-shard); }
.bvm-main h3 { margin: 0; font-size: 22px; letter-spacing: 0.04em; }
.bvm-name { margin-top: 6px; width: 220px; padding: 5px 9px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.05); color: var(--bv-text); font: inherit; font-size: 13px; }
.bvm-name:focus { outline: none; border-color: var(--bv-shard); }
.bvm-sec { font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: var(--bv-muted); margin: 16px 0 8px; display: flex; align-items: center; gap: 10px; }
.bvm-sec::after { content: ''; flex: 1; height: 1px; background: rgba(255,255,255,0.08); }
.bvm-head { display: grid; grid-template-columns: 200px 1fr; gap: 18px; align-items: center; }
.bvm-artbox { background: linear-gradient(180deg, rgba(255,255,255,0.03), rgba(0,0,0,0.25)); border: 1px solid rgba(255,255,255,0.06); padding: 6px 8px 0; }
.bvm-status { display: flex; align-items: center; font-size: 13px; margin: 8px 0 6px; color: var(--bv-text); }
.bvm-status.idle { color: var(--bv-amber); }
.bvm-cyclebar { height: 5px; background: rgba(255,255,255,0.08); overflow: hidden; border-radius: 3px; }
.bvm-cyclebar > i { display: block; height: 100%; width: 0%; background: linear-gradient(90deg, #2f6f99, var(--bv-shard)); }
.bvm-cyclebar.idle > i { background: rgba(255,179,71,0.4); }
.bvm-dealt { font-size: 12px; color: var(--bv-muted); margin-top: 6px; font-variant-numeric: tabular-nums; }
.bvm-up { display: flex; align-items: center; gap: 14px; margin-top: 14px; }
.bvm-up .bv-btn { padding: 11px 18px; font-size: 15px; }
.bvm-max { color: var(--bv-good); font-size: 14px; letter-spacing: 0.08em; }
.bvm-stock { display: flex; gap: 10px; flex-wrap: wrap; }
.bvm-stock .bv-btn { padding: 12px 18px; font-size: 15px; }
.bvm-row { display: grid; grid-template-columns: 112px 1fr auto; gap: 14px; align-items: center; padding: 8px 10px; margin-bottom: 8px;
  border: 1px solid rgba(255,255,255,0.07); background: rgba(255,255,255,0.02); }
.bvm-row.locked { opacity: 0.72; }
.bvm-row .nm { font-size: 16px; font-weight: 700; }
.bvm-row .sub { font-size: 12px; color: var(--bv-muted); margin-top: 2px; font-variant-numeric: tabular-nums; }
.bvm-row .sub b { color: var(--bv-text); font-weight: 600; }
.bvm-row .act { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; min-width: 170px; }
.bve-lock { font-size: 12px; color: var(--bv-muted); }
.bvm-note { margin-top: 12px; }
`;

export function create(ctx) {
  const { state, events } = ctx;
  injectEconStyle();
  injectStyle('econ-pad', CSS);

  const live = new Map();          // uid → rec
  const sessionDealt = new Map();  // uid → damage dealt since the page loaded
  const beacons = [];
  const gold = createGoldCounter(ctx);
  let panelLive = null;            // live DOM refs while a machine panel is open
  let modelErrorLogged = false;
  let combatErrorLogged = false;
  let started = false;
  let clock = 0;

  // ------------------------------------------------------------------------- models

  function fallbackModel(type) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.9), new THREE.MeshStandardMaterial({ color: machineColor(type), roughness: 0.6 }));
    body.position.y = 0.6; body.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.1), new THREE.MeshStandardMaterial({ color: '#9aa3ac', metalness: 0.8, roughness: 0.35 }));
    arm.position.set(0, 1.0, 0.55);
    g.add(body, arm);
    return {
      object3D: g, toolHeight: 1.0,
      update(dt, { progress, active }) { arm.position.z = 0.55 + (active ? Math.pow(progress, 6) * 0.8 : 0); },
      strike() {}, setLevel() {},
    };
  }

  function makeModel(type, level) {
    let model = null;
    try { model = ctx.machineModels?.create?.(type, level); } catch (err) {
      if (!modelErrorLogged) { modelErrorLogged = true; console.error('[machines] machineModels.create failed — using a fallback model', err); }
    }
    if (!model || !model.object3D) model = fallbackModel(type);
    return model;
  }

  // ------------------------------------------------------------------------- spawn / sync

  function padFacing(p) { return Math.atan2(-p.x, -p.z); }

  function spawn(machine, { animate = false } = {}) {
    const p = LAYOUT.pads[machine.pad];
    if (!p || live.has(machine.uid)) return live.get(machine.uid) || null;
    const model = makeModel(machine.type, machine.level);
    const o = model.object3D;
    o.position.set(p.x, animate ? DROP_HEIGHT : 0, p.z);
    o.rotation.order = 'YXZ'; // x / z = tilt in the machine's own frame (whack wobble), y = facing the rock
    o.rotation.y = padFacing(p);
    o.userData.machineUid = machine.uid;
    ctx.scene.add(o);
    let collider = null;
    try { collider = ctx.addCollider?.({ x: p.x, z: p.z, r: MACHINE_RADIUS }) || null; } catch { collider = null; }
    const rec = {
      machine, model, pad: machine.pad, level: machine.level, type: machine.type, collider,
      baseScale: o.scale.clone(),
      t: animate ? 0 : Math.random() * 0.6, // stagger saved machines so they don't all strike in unison
      deploy: animate ? 0 : -1, landed: !animate, pop: 0,
      aimT: 0, target: new THREE.Vector3(), normal: new THREE.Vector3(0, 0, 1),
      active: false, idleSent: null,
      boost: 0, boostCd: 0, wob: { x: 0, z: 0, vx: 0, vz: 0 }, sparkT: 0,
    };
    live.set(machine.uid, rec);
    aim(rec);
    syncHalo(rec);
    return rec;
  }

  function despawn(rec) {
    if (rec.halo) { ctx.scene.remove(rec.halo.group); rec.halo = null; }
    ctx.scene.remove(rec.model.object3D);
    if (rec.collider) { try { ctx.removeCollider?.(rec.collider); } catch { rec.collider.enabled = false; } }
    rec.model.dispose?.();
  }

  const valid = (m) => !!(m && MACHINES[m.type]?.levels[m.level - 1] && LAYOUT.pads[m.pad]);

  /** Make the 3D machines match state.machines (after load, or if anything drifted). */
  function sync() {
    flushSynergy();
    const want = new Map(state.machines.filter(valid).map((m) => [m.uid, m]));
    for (const [uid, rec] of live) {
      const m = want.get(uid);
      if (!m || m.pad !== rec.pad || m.type !== rec.type) { despawn(rec); live.delete(uid); }
    }
    for (const m of want.values()) {
      const rec = live.get(m.uid);
      if (!rec) { spawn(m); continue; }
      rec.machine = m;
      if (rec.level !== m.level) { rec.level = m.level; try { rec.model.setLevel?.(m.level); } catch (err) { console.error(err); } }
    }
  }

  function needsSync() {
    let n = 0;
    for (const m of state.machines) {
      if (!valid(m)) continue;
      n++;
      const rec = live.get(m.uid);
      if (!rec || rec.machine !== m || rec.level !== m.level || rec.pad !== m.pad) return true;
    }
    return n !== live.size;
  }

  // ------------------------------------------------------------------------- aiming

  const tmpFrom = new THREE.Vector3();
  function aim(rec) {
    const p = LAYOUT.pads[rec.pad];
    const h = Number.isFinite(rec.model.toolHeight) ? rec.model.toolHeight : 1.0;
    tmpFrom.set(p.x, h, p.z);
    let s = null;
    try { s = ctx.rock?.surfacePointToward?.(tmpFrom.clone()); } catch { s = null; }
    if (s?.point && Number.isFinite(s.point.x) && Number.isFinite(s.point.z)) {
      rec.target.copy(s.point);
      if (s.normal && Number.isFinite(s.normal.x)) rec.normal.copy(s.normal).normalize();
      else rec.normal.set(p.x, 0, p.z).normalize();
      return;
    }
    // fallback: a point on the layer's nominal radius
    let r = 5;
    try { r = layerDef(state.rock.tier, state.rock.layer).radius; } catch { /* default */ }
    const d = Math.hypot(p.x, p.z) || 1;
    rec.normal.set(p.x / d, 0, p.z / d);
    rec.target.set((p.x / d) * r, h, (p.z / d) * r);
  }

  // ------------------------------------------------------------------------- placement feedback

  function land(rec) {
    rec.landed = true;
    const p = LAYOUT.pads[rec.pad];
    const at = new THREE.Vector3(p.x, 0.15, p.z);
    try {
      ctx.fx?.burst?.({ position: at, normal: new THREE.Vector3(0, 1, 0), color: '#8d8276', count: 34, speed: 4.2, size: 0.16, gravity: 5, life: 1.0 });
      ctx.fx?.burst?.({ position: at.clone().setY(0.4), normal: new THREE.Vector3(0, 1, 0), color: machineColor(rec.type), count: 12, speed: 3, size: 0.06, gravity: 9, life: 0.6 });
    } catch { /* fx optional */ }
    try {
      const pp = ctx.player?.position;
      const d = pp ? Math.hypot(pp.x - p.x, pp.z - p.z) : 8;
      ctx.player?.shake?.(0.16 * Math.max(0.3, Math.min(1, 1 - d / 20)), 0.32);
    } catch { /* optional */ }
    const b = beacons[rec.pad];
    if (b) b.flash = 1;
    events.emit('machine:landed', { machine: rec.machine });
  }

  function animateDeploy(rec, dt) {
    const o = rec.model.object3D;
    rec.deploy += dt;
    const t = rec.deploy;
    if (t < DROP_TIME) {
      const k = t / DROP_TIME;
      o.position.y = DROP_HEIGHT * (1 - k * k);
      o.scale.set(rec.baseScale.x * 0.92, rec.baseScale.y * 1.08, rec.baseScale.z * 0.92);
      return;
    }
    if (!rec.landed) { o.position.y = 0; land(rec); }
    const s = (t - DROP_TIME) / SETTLE_TIME;
    if (s >= 1) {
      o.position.y = 0;
      o.scale.copy(rec.baseScale);
      rec.deploy = -1;
      rec.t = FIRST_CYCLE_HEAD_START;
      return;
    }
    const squash = Math.sin(s * Math.PI * 2.2) * Math.exp(-s * 4) * 0.2;
    o.position.y = 0;
    o.scale.set(rec.baseScale.x * (1 + squash * 0.5), rec.baseScale.y * (1 - squash), rec.baseScale.z * (1 + squash * 0.5));
  }

  function animatePop(rec, dt) {
    if (rec.pop <= 0 || rec.deploy >= 0) return;
    rec.pop = Math.max(0, rec.pop - dt);
    const k = 1 - rec.pop / 0.5;
    const s = 1 + Math.sin(k * Math.PI * 3) * (1 - k) * 0.1;
    rec.model.object3D.scale.set(rec.baseScale.x * s, rec.baseScale.y * s, rec.baseScale.z * s);
    if (rec.pop === 0) rec.model.object3D.scale.copy(rec.baseScale);
  }

  // ------------------------------------------------------------------------- synergy links
  // Machines that help each other (machineSynergy) are joined by a softly flowing line on the floor, following the
  // ring of pads round the rock: cyan for pairings, warm gold for a Resonator's hum / a Crane's pull. One merged mesh,
  // rebuilt only when the set of links changes.
  const LINK_VS = `attribute vec3 color; varying vec2 vUv; varying vec3 vCol;
    void main() { vUv = uv; vCol = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const LINK_FS = `uniform float uTime; varying vec2 vUv; varying vec3 vCol;
    void main() {
      float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
      float flow = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(vUv.x * 5.0 - uTime * 2.6), 3.0);
      gl_FragColor = vec4(vCol * 1.5, smoothstep(0.0, 0.6, edge) * flow * 0.8);
    }`;
  let linkMesh = null, linkMat = null, linkSig = null;
  function rebuildLinks() {
    const pairs = new Map();   // "a-b" → { a, b, warm }
    for (const m of state.machines) {
      if (!valid(m)) continue;
      for (const l of synergyOf(m).links) {
        const a = Math.min(m.pad, l.pad), b = Math.max(m.pad, l.pad);
        if (a === b) continue;
        const k = `${a}-${b}`;
        const warm = l.name === 'Hum' || l.name === 'Pull';
        const prev = pairs.get(k);
        pairs.set(k, { a, b, warm: prev ? prev.warm && warm : warm });
      }
    }
    const sig = [...pairs.entries()].map(([k, v]) => `${k}${v.warm ? 'w' : 'c'}`).sort().join('|');
    if (sig === linkSig) return;
    linkSig = sig;
    if (linkMesh) { linkMesh.geometry.dispose(); ctx.scene.remove(linkMesh); linkMesh = null; }
    if (!pairs.size) return;
    const pos = [], uv = [], col = [], idx = [];
    const W = 0.2, Y = 0.12, padR = (LAYOUT.padRadius || 1.15) * 0.92;
    const cool = new THREE.Color('#7fd4ff'), warmC = new THREE.Color('#ffc861');
    for (const { a, b, warm } of pairs.values()) {
      const A = LAYOUT.pads[a], B = LAYOUT.pads[b];
      const ra = Math.hypot(A.x, A.z), rb = Math.hypot(B.x, B.z);
      const ta = Math.atan2(A.z, A.x);
      // go round the ring the way the link was found: the side with no machine between a and b
      const occ = new Set(state.machines.filter(valid).map((m) => m.pad));
      const n = PAD_RING.length, ka = PAD_RING.indexOf(a);
      let up = false;
      for (let s2 = 1; s2 < n; s2++) { const j = PAD_RING[(ka + s2) % n]; if (occ.has(j)) { up = j === b; break; } }
      let d = Math.atan2(B.z, B.x) - ta;
      if (up) { while (d <= 0) d += Math.PI * 2; } else { while (d >= 0) d -= Math.PI * 2; }
      const t0 = padR / ra, t1 = Math.abs(d) - padR / rb;
      if (t1 <= t0) continue;
      const len = (t1 - t0) * (ra + rb) / 2;
      const segs = Math.max(4, Math.ceil(len / 0.22));
      const c = warm ? warmC : cool;
      const base = pos.length / 3;
      for (let k = 0; k <= segs; k++) {
        const f = k / segs, ang = ta + Math.sign(d) * (t0 + (t1 - t0) * f), r = ra + (rb - ra) * f;
        const cx = Math.cos(ang), cz = Math.sin(ang);
        pos.push(cx * (r - W / 2), Y, cz * (r - W / 2), cx * (r + W / 2), Y, cz * (r + W / 2));
        uv.push(f * len, 0, f * len, 1);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (k < segs) { const i = base + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
      }
    }
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    if (!linkMat) {
      linkMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } }, vertexShader: LINK_VS, fragmentShader: LINK_FS,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
    }
    linkMesh = new THREE.Mesh(g, linkMat);
    linkMesh.name = 'machine-synergy-links';
    linkMesh.renderOrder = 4;
    ctx.scene.add(linkMesh);
  }
  /** Which pads are linked now → ["0-4", …] (tests / debug). */
  const linkPairs = () => (linkSig ? linkSig.split('|').filter(Boolean).map((x) => x.slice(0, -1)) : []);

  // ------------------------------------------------------------------------- pad beacons ("glowing pads")

  const columnVS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const columnFS = `uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv;
    void main() {
      float fade = pow(1.0 - vUv.y, 2.2);
      float bands = 0.75 + 0.25 * sin(vUv.y * 22.0 - uTime * 4.0);
      gl_FragColor = vec4(uColor * 1.4, fade * bands * uOpacity);
    }`;

  function makeBeacon(i) {
    const p = LAYOUT.pads[i];
    const R = LAYOUT.padRadius || 1.15;
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.name = `pad-beacon-${i}`;
    const additive = { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide };
    const ringMat = new THREE.MeshBasicMaterial({ color: CYAN, ...additive });
    const ring = new THREE.Mesh(new THREE.RingGeometry(R * 0.8, R * 0.9, 64), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.14;
    const arcs = [];
    const N = 12;
    for (let k = 0; k < N; k++) arcs.push(new THREE.RingGeometry(R * 0.96, R * 1.06, 6, 1, (k / N) * Math.PI * 2, (Math.PI * 2 / N) * 0.55));
    const dashMat = new THREE.MeshBasicMaterial({ color: CYAN, ...additive });
    const dashes = new THREE.Mesh(mergeGeometries(arcs), dashMat);
    arcs.forEach((a) => a.dispose());
    dashes.rotation.x = -Math.PI / 2; dashes.position.y = 0.145;
    const colMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: CYAN.clone() }, uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: columnVS, fragmentShader: columnFS,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const column = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, 2.8, 40, 1, true), colMat);
    column.position.y = 1.4 + 0.14;
    const arrowMat = new THREE.MeshBasicMaterial({ color: CYAN, ...additive });
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 4), arrowMat);
    arrow.rotation.x = Math.PI;
    arrow.position.y = 3.1;
    for (const m of [ring, dashes, column, arrow]) { m.renderOrder = 5; m.frustumCulled = true; }
    g.add(ring, dashes, column, arrow);
    ctx.scene.add(g);
    return { group: g, ring, dashes, column, arrow, ringMat, dashMat, colMat, arrowMat, level: { ring: 0, dash: 0, col: 0, arrow: 0 }, flash: 0 };
  }

  function updateBeacons(dt) {
    if (!beacons.length) return;
    const stock = state.machineStock.length;
    let affordable = false;
    for (const t of MACHINE_ORDER) if (machineUnlocked(t, state) && state.gold >= MACHINES[t].cost) affordable = true;
    let focusId = null;
    try { focusId = ctx.interact?.current?.()?.id ?? null; } catch { focusId = null; }
    const pulse = 0.5 + 0.5 * Math.sin(clock * 4);
    beacons.forEach((b, i) => {
      if (!padBuilt(i, state)) { b.group && (b.group.visible = false); return; }
      if (b.group) b.group.visible = true;
      const occupied = state.machines.some((m) => m.pad === i);
      const focus = focusId === `pad-${i}`;
      let want;
      if (occupied) want = { ring: 0, dash: 0, col: 0, arrow: 0 };
      else if (stock > 0) want = { ring: 0.75 + pulse * 0.25, dash: 0.8, col: 0.5 + pulse * 0.15, arrow: 0.95 };
      else if (affordable) want = { ring: 0.32 + pulse * 0.12, dash: 0.28, col: 0.08, arrow: 0 };
      else want = { ring: 0.14, dash: 0.1, col: 0, arrow: 0 };
      if (focus && !occupied) { want.ring = Math.min(1, want.ring + 0.3); want.dash = Math.min(1, want.dash + 0.3); }
      const k = 1 - Math.exp(-dt * 6);
      for (const key of Object.keys(want)) b.level[key] += (want[key] - b.level[key]) * k;
      b.flash = Math.max(0, b.flash - dt * 1.6);
      b.ringMat.opacity = Math.min(1, b.level.ring + b.flash);
      b.dashMat.opacity = Math.min(1, b.level.dash + b.flash);
      b.colMat.uniforms.uOpacity.value = b.level.col + b.flash * 0.8;
      b.colMat.uniforms.uTime.value = clock;
      b.arrowMat.opacity = b.level.arrow;
      b.dashes.rotation.z += dt * (stock > 0 ? 0.9 : 0.25);
      b.arrow.position.y = 3.0 + Math.sin(clock * 3 + i) * 0.15;
      b.arrow.rotation.y += dt * 1.5;
      const anyVisible = b.ringMat.opacity > 0.01 || b.flash > 0.01;
      b.group.visible = anyVisible;
      b.column.visible = b.colMat.uniforms.uOpacity.value > 0.01;
      b.arrow.visible = b.arrowMat.opacity > 0.01;
    });
  }

  // ------------------------------------------------------------------------- simulation

  function update(dt) {
    clock += dt;
    if (needsSync()) sync();
    const mods = machineMods(ctx);
    let canHit = false;
    try { canHit = !!ctx.combat?.canDamage?.(); } catch { canHit = false; }
    synT -= dt;
    if (synT <= 0) { synT = 0.5; synCache.clear(); rebuildLinks(); }
    if (linkMat) linkMat.uniforms.uTime.value = clock;
    for (const rec of live.values()) {
      const m = rec.machine;
      const syn = synergyOf(m);                             // neighbour synergies (hum, pairings)
      if (rec.deploy >= 0) animateDeploy(rec, dt);
      animatePop(rec, dt);
      const deploying = rec.deploy >= 0;
      const active = canHit && !deploying;
      const st = machineTypeStats(m.type, machineTypeLevel(state, m.type));   // stage stats × in-stage level bonus
      const sk = machineSkillMods(state, m.type);          // tier-up perks + Mastery for this type
      const part = partEffect(state, m.type);              // Machine Part socket
      // percussive maintenance: a whacked machine runs faster for a while
      if (rec.boost > 0) rec.boost = Math.max(0, rec.boost - dt);
      if (rec.boostCd > 0) rec.boostCd = Math.max(0, rec.boostCd - dt);
      const cycle = st.cycle / mods.speed / part.speed / (1 + sk.speed) / (1 + syn.speed) / (rec.boost > 0 ? 1 + TUNEUP.speed : 1);
      // Mastery: Hot Bit (drill) — damage climbs while it cuts without a break
      if (sk.mastery?.heat) rec.heat = active ? Math.min(sk.mastery.heatMax, (rec.heat || 0) + sk.mastery.heat * dt) : 0;
      // Mastery: Aftershock (piston) — the echo of the last blow lands a moment later
      if (rec.echoT > 0) {
        rec.echoT -= dt;
        if (rec.echoT <= 0 && rec.echoDmg > 0 && ctx.combat.canDamage()) {
          try { ctx.combat.machineHit(m, rec.echoDmg, rec.target.clone(), rec.normal.clone()); rec.model.echo?.(); } catch { /* best effort */ }
          rec.echoDmg = 0;
        }
      }
      // Yield 3: Lucky Seams — a working machine now and then shakes a raw gem loose
      if (sk.gemsPerSec > 0 && active) {
        rec.gemAcc = (rec.gemAcc || 0) + dt * sk.gemsPerSec;
        if (rec.gemAcc >= 1) { rec.gemAcc -= 1; if (ctx.progression?.rollGem?.('seams', { chance: 1, point: rec.target.clone() })) rec.model.gemFound?.(); }
      }
      rec.aimT -= dt;
      if (rec.aimT <= 0 || (active && !rec.active)) { aim(rec); rec.aimT = AIM_REFRESH * (0.8 + Math.random() * 0.4); }
      if (active) {
        rec.t += dt / cycle;
        if (rec.t >= 1) {
          const hits = Math.floor(rec.t);
          rec.t -= hits;
          // re-check per machine: an earlier machine may have broken the layer this very frame
          let dealt = 0;
          try {
            // a Miner assigned to this pad (Bunkhouse) adds their bonus
            const crew = 1 + (ctx.actions.crewBonus?.('pad', m.pad) || 0);
            const hum = (1 + syn.hum) * (1 + syn.damage);               // neighbours: a Resonator's hum + pairings
            const skill = (1 + sk.damage) * (1 + (rec.heat || 0)) * part.damage * BONUS.machine;   // + Workshop level, Vein Stars
            if (ctx.combat.canDamage()) dealt = ctx.combat.machineHit(m, st.damage * hits * crew * hum * skill, rec.target.clone(), rec.normal.clone()) || 0;
            if (dealt > 0 && sk.mastery?.echo) { rec.echoT = 0.28; rec.echoDmg = dealt * sk.mastery.echo; }
            // Gem Sifter: every sift has its own chance to turn up a raw gem from the rubble (Gemologist: more + rarer)
            if (m.type === 'sifter' && st.gem > 0) {
              const ch = st.gem * (sk.mastery?.gemMult || 1) * (1 + syn.gem);   // Fresh gravel: a Crusher next door
              for (let k = 0; k < hits; k++) if (ctx.progression?.rollGem?.('sifter', { chance: ch, luck: sk.mastery?.luck || 0, point: rec.target.clone() })) rec.model.gemFound?.();
            }
          } catch (err) {
            if (!combatErrorLogged) { combatErrorLogged = true; console.error('[machines] combat.machineHit threw', err); }
          }
          if (dealt > 0) {
            sessionDealt.set(m.uid, (sessionDealt.get(m.uid) || 0) + dealt);
            try { rec.model.strike?.(); } catch (err) { logModelError(err); }
            if (state.rock.phase !== 'intact') announceMachineBreak(m);
          }
        }
      }
      if (!deploying && rec.idleSent !== !active) {
        const first = rec.idleSent === null;
        rec.idleSent = !active;
        if (!first || !active) events.emit('machine:idle', { machine: m, idle: !active });
      }
      rec.active = active;
      try {
        rec.model.update?.(dt, { progress: rec.t, active, target: rec.target, normal: rec.normal, cycle, level: m.level });
      } catch (err) { logModelError(err); }
      wobble(rec, dt);
      updateHalo(rec, dt);
    }
    updateBeacons(dt);
    updatePanelLive();
  }

  // ------------------------------------------------------------------------- mastery halo
  // A machine type with its Workshop Mastery wears it: a slow gold rune ring on its pad and a little gold star
  // turning above it (shared geometry/materials; unlit, so bloom picks it up).
  let haloKit = null;
  function getHaloKit() {
    if (haloKit) return haloKit;
    const R = LAYOUT.padRadius || 1.15;
    const arcs = [];
    const N = 16;
    for (let k = 0; k < N; k++) arcs.push(new THREE.RingGeometry(R * 1.1, R * 1.18, 4, 1, (k / N) * Math.PI * 2, (Math.PI * 2 / N) * 0.62));
    const ringGeo = mergeGeometries(arcs); arcs.forEach((a) => a.dispose());
    const inner = new THREE.RingGeometry(R * 1.23, R * 1.25, 48);
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.06 : 0.15;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1 });
    starGeo.center();
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc24a').multiplyScalar(1.6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const starMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd36a').multiplyScalar(2.2), toneMapped: false });
    haloKit = { ringGeo, inner, starGeo, ringMat, starMat };
    return haloKit;
  }
  function syncHalo(rec) {
    const on = !!SKILL_MASTERY[rec.type] && skillOwned(state, rec.type, 'mastery');
    if (!on === !rec.halo) return;
    if (!on) { ctx.scene.remove(rec.halo.group); rec.halo = null; return; }
    const K = getHaloKit();
    const p = LAYOUT.pads[rec.pad];
    const g = new THREE.Group(); g.name = `mastery-halo-${rec.pad}`;
    g.position.set(p.x, 0, p.z);
    const ring = new THREE.Mesh(K.ringGeo, K.ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.15; ring.renderOrder = 5;
    const inner = new THREE.Mesh(K.inner, K.ringMat); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.15; inner.renderOrder = 5;
    const star = new THREE.Mesh(K.starGeo, K.starMat);
    star.position.y = (STAR_Y[rec.type] || 2.2);
    g.add(ring, inner, star);
    ctx.scene.add(g);
    rec.halo = { group: g, ring, star, flash: 1 };
  }
  const STAR_Y = { piston: 2.35, drill: 2.0, laser: 2.2, crusher: 2.1, sifter: 1.9, resonator: 2.3 };
  function updateHalo(rec, dt) {
    const h = rec.halo;
    if (!h) return;
    h.flash = Math.max(0, h.flash - dt * 0.8);
    h.ring.rotation.z += dt * 0.35;
    h.star.rotation.y += dt * (1.2 + h.flash * 8);
    h.star.position.y = (STAR_Y[rec.type] || 2.2) + Math.sin(clock * 1.8 + rec.pad) * 0.06 + h.flash * 0.4;
    h.star.scale.setScalar(1 + h.flash * 0.6);
  }
  events.on('skill:learned', ({ type, id }) => {
    if (id !== 'mastery') return;
    for (const rec of live.values()) if (rec.type === type) {
      syncHalo(rec);
      const p = LAYOUT.pads[rec.pad];
      try { ctx.fx?.burst?.({ position: new THREE.Vector3(p.x, 1.6, p.z), normal: new THREE.Vector3(0, 1, 0), color: '#ffd36a', count: 40, speed: 4, size: 0.08, gravity: 4, life: 1.2, kind: 'glint' }); } catch { /* optional */ }
    }
  });

  // ------------------------------------------------------------------------- percussive maintenance
  const _o = new THREE.Vector3(), _d = new THREE.Vector3();
  const BODY_H = 1.9;
  /** Nearest machine body (an upright cylinder on its pad) that the ray hits within `reach`. */
  function pick(eye, dir, reach = 3.4) {
    let best = null;
    for (const rec of live.values()) {
      if (rec.deploy >= 0) continue;
      const p = LAYOUT.pads[rec.pad];
      const ox = eye.x - p.x, oz = eye.z - p.z;
      const a = dir.x * dir.x + dir.z * dir.z;
      if (a < 1e-6) continue;
      const b = ox * dir.x + oz * dir.z, c = ox * ox + oz * oz - MACHINE_RADIUS * MACHINE_RADIUS;
      const disc = b * b - a * c;
      if (disc < 0) continue;
      const tHit = (-b - Math.sqrt(disc)) / a;
      if (tHit < 0 || tHit > reach) continue;
      const y = eye.y + dir.y * tHit;
      if (y < 0.05 || y > BODY_H) continue;
      if (!best || tHit < best.distance) best = { uid: rec.machine.uid, distance: tHit, point: _o.copy(eye).addScaledVector(dir, tHit).clone() };
    }
    return best;
  }
  function whack(uid, point, dir) {
    const rec = live.get(uid);
    if (!rec) return null;
    // wobble away from the blow, in the machine's own frame
    const yaw = rec.model.object3D.rotation.y;
    _d.set(dir.x, 0, dir.z).normalize().applyAxisAngle(_o.set(0, 1, 0), -yaw);
    const tuned = rec.boostCd <= 0;
    const kick = tuned ? 1.1 : 0.6;
    rec.wob.vx += _d.z * kick; rec.wob.vz -= _d.x * kick;
    const pos = point || new THREE.Vector3(LAYOUT.pads[rec.pad].x, 1.2, LAYOUT.pads[rec.pad].z);
    try { ctx.fx?.burst?.({ position: pos, normal: _o.copy(dir).negate().clone(), color: tuned ? '#ffc86a' : '#c8c0b0', count: tuned ? 22 : 8, speed: 3.4, size: 0.05, gravity: 9, life: 0.5 }); } catch { /* optional */ }
    if (tuned) {
      rec.boost = TUNEUP.duration;
      rec.boostCd = TUNEUP.cooldown;
      rec.t = Math.max(rec.t, 0.6); // it jolts straight into its next stroke
      const b = beacons[rec.pad]; if (b) b.flash = 0.6;
      try { ctx.floaters?.show?.({ pos: pos.clone().setY(pos.y + 0.4), text: `+${Math.round(TUNEUP.speed * 100)}% speed`, label: 'Tuned up!', cls: 'tune', color: '#ffc86a', life: 1.5, rise: 60 }); } catch { /* optional */ }
      events.emit('machine:tuned', { machine: rec.machine, duration: TUNEUP.duration });
      try { ctx.audio?.play?.('clang', { pos }); } catch { /* optional */ }
      return 'tuned';
    }
    try { ctx.floaters?.show?.({ pos: pos.clone().setY(pos.y + 0.3), text: `${Math.ceil(rec.boostCd)}s`, label: rec.boost > 0 ? 'Already humming' : 'Still ringing', cls: 'tune dim', life: 1.0, rise: 40 }); } catch { /* optional */ }
    try { ctx.audio?.play?.('clonk', { pos }); } catch { /* optional */ }
    return 'cooldown';
  }
  function wobble(rec, dt) {
    const w = rec.wob;
    if (!w.vx && !w.vz && !w.x && !w.z && rec.boost <= 0) return;
    const h = Math.min(dt, 1 / 30) / 2;
    for (let i = 0; i < 2; i++) {
      w.vx += (-170 * w.x - 7 * w.vx) * h; w.x += w.vx * h;
      w.vz += (-170 * w.z - 7 * w.vz) * h; w.z += w.vz * h;
    }
    // a tuned-up machine thrums: a tiny fast shiver on top
    const thrum = rec.boost > 0 ? Math.sin(clock * 47 + rec.pad) * 0.004 * Math.min(1, rec.boost) : 0;
    const o = rec.model.object3D;
    o.rotation.x = w.x * 0.06 + thrum;
    o.rotation.z = w.z * 0.06 - thrum * 0.6;
    if (Math.abs(w.x) + Math.abs(w.z) + Math.abs(w.vx) + Math.abs(w.vz) < 1e-4) { w.x = w.z = w.vx = w.vz = 0; }
    if (rec.boost > 0 && rec.active) {
      rec.sparkT -= dt;
      if (rec.sparkT <= 0) {
        rec.sparkT = 0.45 + Math.random() * 0.3;
        const p = LAYOUT.pads[rec.pad];
        try { ctx.fx?.burst?.({ position: _o.set(p.x + (Math.random() - 0.5) * 0.6, 1.3 + Math.random() * 0.4, p.z + (Math.random() - 0.5) * 0.6).clone(), normal: _d.set(0, 1, 0).clone(), color: '#ffb347', count: 4, speed: 1.6, size: 0.04, gravity: 2, life: 0.6 }); } catch { /* optional */ }
      }
    } else if (rec.boost <= 0 && !w.vx && !w.vz) { o.rotation.x = 0; o.rotation.z = 0; }
  }

  /** A machine landed the final blow — tell the player (they may be in a menu or across the cavern). */
  function announceMachineBreak(m) {
    const name = MACHINES[m.type]?.name || 'Your machine';
    try { ctx.ui.toast(`${name} broke through — the vault chest is waiting!`, 'good', 3200); } catch { /* optional */ }
  }

  function logModelError(err) {
    if (modelErrorLogged) return;
    modelErrorLogged = true;
    console.error('[machines] machine model threw', err);
  }

  // ------------------------------------------------------------------------- queries

  function list() {
    return state.machines.filter(valid).map((m) => {
      const rec = live.get(m.uid);
      const e = machineNumbers(ctx, m, { boost: rec?.boost || 0, syn: synergyOf(m) });
      return {
        uid: m.uid, type: m.type, name: MACHINES[m.type]?.name || m.type, level: m.level, typeLevel: e.level, pad: m.pad,
        damage: e.damage, cycle: e.cycle, dps: e.dps, hum: e.hum, crew: e.crew, gem: e.base.gem || 0, syn: e.syn,
        active: !!rec?.active, deploying: !!rec && rec.deploy >= 0, progress: rec?.t ?? 0,
        dealt: sessionDealt.get(m.uid) || 0, boost: rec?.boost || 0, boostCd: rec?.boostCd || 0,
      };
    });
  }
  /** Neighbour synergies for one placed machine (cached for half a second; cleared when machines change). */
  const synCache = new Map();
  let synT = 0;
  function synergyOf(m) {
    if (!m) return machineSynergy(state, m);
    let v = synCache.get(m.uid);
    if (!v) { v = machineSynergy(state, m); synCache.set(m.uid, v); }
    return v;
  }
  const flushSynergy = () => { synCache.clear(); synT = 0; };
  /** Legacy: the old cave-wide hum. Resonators now hum only for their neighbours (machineSynergy). */
  function resonatorAura() { return 0; }
  /** Ore bonus for machine `m`'s ore: Cranes next door (and its own pull) + pairings. No machine → 0. */
  function magnetAura(m) { if (!m) return 0; const s = synergyOf(m); return s.pull + s.ore; }
  const totalDps = () => list().reduce((s, m) => s + m.dps, 0);
  const activeDps = () => list().reduce((s, m) => s + (m.active ? m.dps : 0), 0);

  // ------------------------------------------------------------------------- pad interaction

  const stockTypes = () => MACHINE_ORDER.filter((t) => state.machineStock.includes(t));
  const stockCount = (t) => state.machineStock.filter((x) => x === t).length;

  function placeFromStock(type, pad) {
    const r = ctx.actions.placeMachine(type, pad);
    if (r.ok) ctx.ui.toast(`${MACHINES[type].name} installed on ${padName(pad)}`, 'good');
    else ctx.ui.toast(r.reason || 'Could not place the machine', 'bad');
    return r;
  }

  function padPrompt(i) {
    if (!padBuilt(i, state)) {
      const chk = padBuildable(i, state);
      const cost = LAYOUT.pads[i].cost.toLocaleString('en-US');
      return chk.ok ? `Build a machine pad here — ${cost}g` : /^Need/.test(chk.reason) ? `Build a machine pad here — ${cost}g (you have ${Math.floor(state.gold).toLocaleString('en-US')}g)` : `Build site · ${chk.reason}`;
    }
    const m = ctx.actions.machineOnPad(i);
    if (m && !valid(m)) return 'Machine pad (blocked)';
    if (m) return `${MACHINES[m.type].name} · Lv ${machineTypeLevel(state, m.type)} — see how it's doing`;
    const types = stockTypes();
    if (types.length === 1) return `Place ${MACHINES[types[0]].name}`;
    if (types.length > 1) return `Place a machine (${state.machineStock.length} ready)`;
    return 'Empty pad — choose a machine';
  }

  function onPadInteract(i) {
    if (!padBuilt(i, state)) {
      const r = ctx.actions.buildPad(i);
      if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
      ctx.ui.toast(`New machine pad built on ${padName(i)} — room for one more machine!`, 'good', 3200);
      const p = LAYOUT.pads[i];
      try { ctx.fx?.burst?.({ position: new THREE.Vector3(p.x, 0.3, p.z), normal: new THREE.Vector3(0, 1, 0), color: '#d8c8a8', count: 26, speed: 2.4, size: 0.12, gravity: -0.3, life: 1.3, kind: 'puff' }); } catch { /* fx optional */ }
      try { ctx.fx?.flashLight?.(new THREE.Vector3(p.x, 1.4, p.z), '#7fd4ff', 16, 0.5); } catch { /* optional */ }
      if (beacons[i]) beacons[i].flash = 1;
      return;
    }
    const m = ctx.actions.machineOnPad(i);
    const types = stockTypes();
    // one kind of machine waiting in stock → no menu, just drop it in
    if (!m && types.length === 1) { placeFromStock(types[0], i); return; }
    openPad(i);
  }

  // ------------------------------------------------------------------------- pad panel

  function openPad(pad) {
    let m0 = ctx.actions.machineOnPad(pad);
    if (m0 && !valid(m0)) m0 = null;
    gold.snap();
    const h = ctx.ui.openPanel({
      id: 'pad',
      title: m0 ? MACHINES[m0.type].name : 'Machine Pad',
      subtitle: m0 ? `${padName(pad)} · auto-miner` : `${padName(pad)} · empty — auto-miners strike the rock on their own`,
      accent: '#7fd4ff',
      refreshOn: ['gold:changed', 'machine:bought', 'machine:placed', 'machine:leveled', 'part:socketed', 'cards:changed', 'rock:layerStart', 'rock:break'],
      render(body, panel) { renderPad(body, panel, pad); },
      onClose() { panelLive = null; },
    });
    // ui.js sets --bv-accent through Object.assign(style), which drops custom properties; set it properly here
    h?.el?.style?.setProperty?.('--bv-accent', '#7fd4ff');
  }

  function renderPad(body, panel, pad) {
    panelLive = null;
    const m = ctx.actions.machineOnPad(pad);
    const side = el('div.bvm-side',
      padMap(ctx, { highlight: pad, size: 168 }),
      el('div.bvm-padname', padName(pad)),
      gold.mount({ label: 'Your gold' }));
    const main = el('div.bvm-main');
    if (m && valid(m)) renderMachine(main, m);
    else if (m) main.appendChild(el('div.bve-empty', el('b', 'This pad is blocked.'), el('br'), 'It holds a machine this version of the vault doesn\'t recognise.'));
    else renderEmpty(main, pad, panel);
    body.appendChild(el('div.bvm-pad', side, main));
  }

  function statusEls() {
    const dot = el('span.bve-dot');
    const text = el('span', '');
    const status = el('div.bvm-status', dot, text);
    const bar = el('div.bvm-cyclebar', el('i'));
    return { status, dot, text, bar };
  }

  function renderMachine(main, m) {
    const def = MACHINES[m.type];
    const rec = live.get(m.uid);
    const n = machineNumbers(ctx, m, { boost: rec?.boost || 0, syn: synergyOf(m) });
    const L = machineTypeLevel(state, m.type);
    const s = statusEls();
    const dealt = el('div.bvm-dealt', '');
    const ready = ctx.actions.canLevelMachineType(m.type);
    const add = (...kids) => main.append(...kids.filter((k) => k != null && k !== false));   // native append would print "null"
    add(
      el('div.bvm-head',
        el('div.bvm-artbox', machineArt(m.type, { width: 184 })),
        el('div',
          el('h3', m.name ? `“${m.name}” · ${def.name}` : def.name, ' ', typeLevelTag(L)),
          el('input.bvm-name', { type: 'text', maxLength: 18, placeholder: 'Give it a name…', value: m.name || '', 'data-test': `machine-name-${m.uid}`,
            onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); },
            onchange: (e) => { const v = e.target.value.trim().slice(0, 18); m.name = v || undefined; events.emit('machine:renamed', { machine: m }); ctx.save?.save?.(); } }),
          el('div.bve-hint', { style: { marginTop: '4px' } }, def.blurb),
          s.status, s.bar, dealt)),
      el('div.bvm-sec', 'Right now'),
      el('div.bvm-now',
        el('span', 'Each hit ', el('b', num.dmg(n.damage))), ' · ', el('span', 'every ', el('b', num.cycle(n.cycle))), ' · ', el('span', el('b', num.dps(n.dps)), ' damage/s'),
        n.crew ? el('span.bve-hint', ` · crew +${Math.round(n.crew * 100)}%`) : null, n.hum ? el('span.bve-hint', ` · resonator hum +${Math.round(n.hum * 100)}%`) : null,
        n.pair ? el('span.bve-hint', ` · neighbours +${Math.round(n.pair * 100)}%`) : null),
      machinePerk(m.type, m.level) ? el('div.bve-perk', '★ ', machinePerk(m.type, m.level)) : null,
      el('div.bvm-sec', 'Next door'),
      synergyBlock(ctx, m),
      el('div.bvm-sec', 'Make it stronger'),
      el('div.bve-hint', `Levels, tier-ups and parts all live in the Machine Workshop. Every ${def.name} shares one level (Lv ${L} of ${MACHINE_MAX_LEVEL}).`),
      el('div', { style: { marginTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' } },
        el('button.bv-btn.good', { dataset: { test: `machine-workshop-${m.uid}` }, style: { fontSize: '15px', padding: '8px 16px' }, onclick: () => ctx.workshop?.open?.(m.type) },
          `⚙ Level up in the Machine Workshop`),
        ready.ok ? el('span.bve-hint', { style: { color: '#7fe39a' } }, ready.cost.tierUp ? '★ A tier-up is ready!' : `Lv ${L + 1} is affordable (${ready.cost.gold.toLocaleString('en-US')}g)`) : null),
    );
    panelLive = { uid: m.uid, ...s, dealt };
    updatePanelLive(true);
  }

  function renderEmpty(main, pad, panel) {
    const types = stockTypes();
    main.appendChild(el('h3', 'Empty pad'));
    main.appendChild(el('div.bve-hint', { style: { marginTop: '4px' } },
      'Machines strike the rock on their own — while you mine, forge or shop. You buy them, level them and tier them up at the Machine Workshop.'));
    if (types.length) {
      main.appendChild(el('div.bvm-sec', 'Ready to place'));
      main.appendChild(el('div.bvm-stock', ...types.map((t) => {
        const prev = synergyPreviewText(state, t, pad);
        return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } },
          el('button.bv-btn.good', {
            dataset: { test: `pad-place-${t}` },
            onclick: () => { const r = placeFromStock(t, pad); if (r.ok) panel.close(); },
          }, `Place ${MACHINES[t].name}`, stockCount(t) > 1 ? el('span.bve-btn-cost', `×${stockCount(t)}`) : null),
          prev ? el('div.bve-syn-prev', `🔗 ${prev}`) : null);
      })));
    }
    main.appendChild(el('div.bvm-sec', 'Choose a machine for this pad'));
    main.appendChild(el('button.bv-btn.good', { dataset: { test: `pad-open-workshop-${pad}` }, style: { fontSize: '15px', padding: '8px 16px' },
      onclick: () => ctx.workshop?.open?.(null, { pad }) }, `⚙ Open the Machine Workshop for ${padName(pad)}`));
  }

  function updatePanelLive(force = false) {
    gold.tick();
    const pl = panelLive;
    if (!pl || !pl.bar.isConnected) return;
    const rec = live.get(pl.uid);
    if (!rec) return;
    let text, cls;
    if (rec.deploy >= 0) { text = 'Installing…'; cls = 'idle'; }
    else if (rec.active && rec.boost > 0) { text = `Tuned up! Running ${Math.round(TUNEUP.speed * 100)}% faster — ${Math.ceil(rec.boost)} s left`; cls = 'on'; }
    else if (rec.active) { text = `Working — strikes every ${num.cycle(machineNumbers(ctx, rec.machine, { syn: synergyOf(rec.machine) }).cycle)}${rec.boostCd <= 0 ? ' · give it a whack for a burst' : ''}`; cls = 'on'; }
    else if (state.rock.phase !== 'intact') { text = 'Idle — rock broken, waiting for the next layer'; cls = 'idle'; }
    else { text = 'Idle — the next layer is rising'; cls = 'idle'; }
    if (force || pl.text.textContent !== text) {
      pl.text.textContent = text;
      pl.dot.className = `bve-dot ${cls}`;
      pl.status.classList.toggle('idle', cls !== 'on');
      pl.bar.classList.toggle('idle', cls !== 'on');
    }
    pl.bar.firstChild.style.width = `${Math.min(100, rec.t * 100).toFixed(1)}%`;
    const d = `Dealt ${Math.floor(sessionDealt.get(pl.uid) || 0).toLocaleString('en-US')} damage this session`;
    if (pl.dealt.textContent !== d) pl.dealt.textContent = d;
  }

  // ------------------------------------------------------------------------- lifecycle

  function start() {
    if (started) return;
    started = true;
    LAYOUT.pads.forEach((p, i) => {
      try { beacons[i] = makeBeacon(i); } catch (err) { console.error('[machines] pad beacon failed', err); }
      ctx.interact?.register?.({
        id: `pad-${i}`,
        position: new THREE.Vector3(p.x, 0.5, p.z),
        radius: 3.4,
        prompt: () => padPrompt(i),
        onInteract: () => onPadInteract(i),
      });
    });
    sync();
  }

  events.on('machine:placed', ({ machine }) => {
    if (!machine) return;
    const rec = live.get(machine.uid);
    if (rec) { despawn(rec); live.delete(machine.uid); }
    spawn(machine, { animate: true });
  });
  events.on('machine:upgraded', ({ machine }) => {
    const rec = machine && live.get(machine.uid);
    if (!rec) return;
    rec.machine = machine;
    rec.level = machine.level;
    try { rec.model.setLevel?.(machine.level); } catch (err) { logModelError(err); }
    rec.pop = 0.5;
    const p = LAYOUT.pads[rec.pad];
    try {
      ctx.fx?.burst?.({ position: new THREE.Vector3(p.x, 1.5, p.z), normal: new THREE.Vector3(0, 1, 0), color: '#ffd25e', count: 26, speed: 3.2, size: 0.07, gravity: 6, life: 0.9 });
    } catch { /* optional */ }
    const b = beacons[rec.pad];
    if (b) b.flash = 0.7;
  });
  events.on('save:loaded', () => sync());
  events.on('rock:layerStart', () => { for (const rec of live.values()) rec.aimT = 0; });

  return {
    start, update, openPad, list, totalDps, activeDps, resonatorAura, magnetAura, synergyOf, flushSynergy, linkPairs, pick, whack,
    effectiveStats: (type, level) => effectiveStats(ctx, type, level),
    padPrompt,
  };
}
