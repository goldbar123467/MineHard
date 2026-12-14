// BEDROCK VAULT — crew in the world: each hired crew member stands at their job. OWNER: gacha agent.
//
//   createCrewWorld(ctx, { front }) → { update(dt, t), refresh(), actors, placementFor(member) }
//     front(buildingId) → { pos: Vector3, facing } (Undertown door, from ctx.undertown or data.TOWN)
//   Miners beside their machine pad in the mine (facing the machine, swinging while it runs) · cutters beside their
//   polishing bay (polishing while it works) · clerks at the Ore Depot / Gem Market · the guard by The Deep's tunnel
//   in the mine · haulers ride their cart (if ctx.rails exposes cart objects; else wait at the Rail Shed) · benched
//   crew lounge on the Bunkhouse porch. One model per member, created the first time their zone is visited; only the
//   current zone's crew are visible. A name tag shows when you are near or aim at them. No per-frame allocations.

import * as THREE from 'three';
import { CREW, CREW_ROLES, LAYOUT, ZONES, TUNNELS, RARITIES, tunnelPos } from '../core/data.js';
import { createCrewModel } from './crewModels.js';
import { starsText } from './crewArt.js';

const BENCH_SLOTS = [-1.7, 1.7, -2.6, 2.6, -3.5, 3.5, -4.3, 4.3];
const MAX_BENCH_SHOWN = 8;
const TAG_NEAR = 4.6, TAG_AIM = 11;

export function createCrewWorld(ctx, { front }) {
  const { state } = ctx;
  const actors = new Map(); // uid → actor
  let dirty = true;
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  const padActive = [false, false, false, false];
  let padT = 0;

  const mark = () => { dirty = true; };
  for (const ev of ['crew:assigned', 'crew:hired', 'zone:enter', 'cart:bought', 'cart:routed', 'polish:unlocked', 'machine:placed', 'machine:landed', 'save:loaded']) ctx.events.on(ev, mark);

  function sideOf(pos, facing, right, fwd, out) {
    const cx = Math.cos(facing), sx = Math.sin(facing);
    return out.set(pos.x + cx * right + sx * fwd, 0, pos.z - sx * right + cx * fwd);
  }
  const yawTo = (fx, fz, tx, tz) => Math.atan2(tx - fx, tz - fz);

  /** Where a member works: { zone, x, z, yaw, pose, cart? } */
  function placementFor(m, benchIndex = 0) {
    const job = m.job;
    const v = new THREE.Vector3();
    if (!job) {
      const f = front('bunkhouse');
      if (!f || benchIndex >= MAX_BENCH_SHOWN) return null;
      sideOf(f.pos, f.facing, BENCH_SLOTS[benchIndex], 0.9 + (benchIndex >= 6 ? 0.6 : 0), v);
      return { zone: 'undertown', x: v.x, z: v.z, yaw: f.facing + (BENCH_SLOTS[benchIndex] < 0 ? 0.35 : -0.35), pose: 'lounge' };
    }
    if (job.kind === 'pad') {
      const p = LAYOUT.pads[job.slot]; if (!p) return null;
      const r = Math.hypot(p.x, p.z) || 1, ux = p.x / r, uz = p.z / r;
      const x = p.x - uz * 1.55 + ux * 0.25, z = p.z + ux * 1.55 + uz * 0.25;
      return { zone: 'mine', x, z, yaw: yawTo(x, z, p.x, p.z), pose: 'pad' };
    }
    if (job.kind === 'bay') {
      const a = ctx.rooms?.anchor?.('factory', `bay${job.slot}`) || tmp.set(ZONES.factory.center.x + [-5, 0, 5][job.slot], 0, ZONES.factory.center.z - 5);
      const side = job.slot === 2 ? -1 : 1;
      const x = a.x + side * 0.95, z = a.z + 0.72;
      return { zone: 'factory', x, z, yaw: yawTo(x, z, a.x, a.z + 0.2), pose: 'bay' };
    }
    if (job.kind === 'counter') {
      if (job.slot === 'market') {
        const c = ZONES.market.center;
        return { zone: 'market', x: c.x - 3, z: c.z - 4.2, yaw: 0, pose: 'counter' };
      }
      const f = front('depot'); if (!f) return null;
      sideOf(f.pos, f.facing, 2.0, 0.3, v);
      return { zone: 'undertown', x: v.x, z: v.z, yaw: f.facing, pose: 'counter' };
    }
    if (job.kind === 'deep') {
      const t = TUNNELS.find((x) => x.to === 'arena');
      const p = t ? tunnelPos(t) : { x: 0, z: -14.9 };
      const r = Math.hypot(p.x, p.z) || 1, ux = p.x / r, uz = p.z / r;
      const x = p.x * (13.1 / r) - uz * 1.9, z = p.z * (13.1 / r) + ux * 1.9;
      return { zone: 'mine', x, z, yaw: yawTo(x, z, 0, 0), pose: 'guard' };
    }
    if (job.kind === 'cart') {
      const f = front('shed'); if (!f) return null;
      sideOf(f.pos, f.facing, 2.3 + (benchIndex % 3) * 0.8, 0.5, v);
      return { zone: 'undertown', x: v.x, z: v.z, yaw: f.facing, pose: 'idle', cart: job.slot };
    }
    return null;
  }

  function cartObject(uid) {
    const list = ctx.rails?.carts?.();
    if (!Array.isArray(list)) return null;
    const c = list.find((k) => k && (k.uid === uid || k.id === uid || k.cart?.uid === uid));
    if (!c) return null;
    const o = c.object3D || c.group || c.root || c.mesh || (c.isObject3D ? c : null);
    if (o?.isObject3D) return o;
    if (c.position && typeof c.position.x === 'number') return c; // { position, yaw? }
    return null;
  }

  // ------------------------------------------------------------------ name tags
  function makeTag(a) {
    const id = a.member.id, def = CREW[id];
    const c = document.createElement('canvas'); c.width = 320; c.height = 92;
    const g = c.getContext('2d');
    const col = RARITIES[def.rarity].color;
    g.fillStyle = 'rgba(12,10,9,0.8)';
    g.beginPath(); g.roundRect ? g.roundRect(4, 4, 312, 84, 20) : g.rect(4, 4, 312, 84); g.fill();
    g.lineWidth = 3; g.strokeStyle = col; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = col; g.font = '800 30px system-ui, sans-serif'; g.fillText(def.name, 160, 32, 296);
    g.fillStyle = '#ffd25e'; g.font = '22px system-ui, sans-serif';
    g.fillText(`${CREW_ROLES[def.role].name} · ${starsText(a.member.stars)}`, 160, 66, 296);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
    s.scale.set(1.25, 0.36, 1);
    s.position.set(0, 1.78, 0);
    s.visible = false;
    s.userData.key = `${a.member.stars}`;
    s.userData.tex = tex;
    a.root.add(s);
    return s;
  }

  // ------------------------------------------------------------------ actors
  function ensureModel(a) {
    if (a.model) return;
    a.model = createCrewModel(ctx, a.member.id);
    a.root.add(a.model.root);
  }

  function refresh() {
    dirty = false;
    const zone = ctx.zones?.current || 'mine';
    const members = state.crew?.members || [];
    const seen = new Set();
    let bench = 0, carts = 0;
    for (const m of [...members].sort((x, y) => x.uid - y.uid)) {
      const pl = placementFor(m, m.job ? (m.job.kind === 'cart' ? carts++ : 0) : bench++);
      if (!pl) continue;
      seen.add(m.uid);
      let a = actors.get(m.uid);
      if (!a) {
        const root = new THREE.Group(); root.name = `crew-actor-${m.id}`;
        a = { member: m, root, model: null, tag: null, tagK: 0, pl: null, look: 0 };
        ctx.scene.add(root);
        actors.set(m.uid, a);
      }
      a.member = m;
      a.pl = pl;
      a.root.position.set(pl.x, 0, pl.z);
      a.root.rotation.y = pl.yaw;
      a.root.visible = pl.zone === zone;
      if (a.root.visible) ensureModel(a);
      a.model?.setPose(pl.pose);
      if (a.tag && a.tag.userData.key !== `${m.stars}`) { a.tag.removeFromParent(); a.tag.material.map.dispose(); a.tag.material.dispose(); a.tag = null; }
    }
    for (const [uid, a] of actors) {
      if (seen.has(uid)) continue;
      a.root.removeFromParent();
      actors.delete(uid);
    }
  }

  function update(dt, t) {
    if (dirty) refresh();
    const zone = ctx.zones?.current || 'mine';
    padT -= dt;
    if (padT <= 0 && zone === 'mine') {
      padT = 0.5;
      padActive.fill(false);
      try { for (const m of ctx.machines?.list?.() || []) if (m.pad >= 0 && m.pad < 4 && (m.active || m.dps > 0)) padActive[m.pad] = true; } catch { /* machines module missing */ }
    }
    if (!ctx.player?.getEyePosition) return;
    ctx.player.getEyePosition(eye);
    ctx.player.getLookDirection?.(look);
    for (const a of actors.values()) {
      if (!a.root.visible || !a.model) continue;
      const pl = a.pl;
      // haulers ride their cart when the rails module exposes it
      if (pl.cart != null) {
        const o = cartObject(pl.cart);
        if (o) {
          if (o.isObject3D) { o.getWorldPosition(tmp); o.getWorldQuaternion(tmpQ); a.root.position.set(tmp.x, tmp.y + 0.42, tmp.z); tmp.set(0, 0, 1).applyQuaternion(tmpQ); a.root.rotation.y = Math.atan2(tmp.x, tmp.z); }
          else { a.root.position.set(o.position.x, (o.position.y || 0) + 0.42, o.position.z); if (typeof o.yaw === 'number') a.root.rotation.y = o.yaw; }
          if (a.model) a.model.setPose('ride');
        }
      }
      const dx = eye.x - a.root.position.x, dz = eye.z - a.root.position.z;
      const d = Math.hypot(dx, dz);
      let lk = null;
      if (d < 5) { let r = Math.atan2(dx, dz) - a.root.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); lk = r; }
      let working = true;
      if (pl.pose === 'pad') working = padActive[a.member.job?.slot] ?? false;
      else if (pl.pose === 'bay') working = !!state.polish?.bays?.[a.member.job?.slot];
      a.model.update(dt, t, { working, look: lk });
      // name tag: near, or aimed at
      let want = d < TAG_NEAR;
      if (!want && d < TAG_AIM && look.lengthSq() > 0) {
        const tx = a.root.position.x - eye.x, ty = a.root.position.y + 1.2 - eye.y, tz = a.root.position.z - eye.z;
        const len = Math.hypot(tx, ty, tz) || 1;
        want = (tx * look.x + ty * look.y + tz * look.z) / len > 0.985;
      }
      if (want && !a.tag) a.tag = makeTag(a);
      if (a.tag) {
        a.tagK += ((want ? 1 : 0) - a.tagK) * Math.min(1, dt * 6);
        a.tag.material.opacity = a.tagK;
        a.tag.visible = a.tagK > 0.02;
      }
    }
  }

  return { update, refresh, actors, placementFor, markDirty: mark };
}
