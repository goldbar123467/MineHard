// BEDROCK VAULT — the miners' winter tree. OWNER: lead.
//
// From 1 December to 6 January (the player's local date) a little decorated pine (assets/models/holiday_tree.glb:
// gem baubles, a spiral of warm bulbs, a gold star, gifts) stands by the spawn. Its bulbs twinkle and the star turns.
// E opens one gift per real day: gold and ore shards scaled to how deep you are, sometimes a raw gem, with confetti.
// Off with the pause-menu "Seasonal decorations" setting; ?season=winter forces it on, ?season=off hides it.
//   ctx.holiday.active() · ctx.holiday.openGift() → reward | null
// State: state.holiday { lastGift: 'YYYY-MM-DD', gifts }.

import * as THREE from 'three';
import { depthOf } from '../core/data.js';
import { mergeGemGlow } from './rooms/models.js';

const SPOT = { x: 3.3, z: 12.8 };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function inSeason(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  return m === 12 || (m === 1 && day <= 6);
}

export function create(ctx) {
  const { state, events } = ctx;
  const force = new URLSearchParams(location.search).get('season');
  const H = () => state.holiday || (state.holiday = { lastGift: '', gifts: 0 });
  const enabled = () => (force === 'winter' ? true : force === 'off' ? false : inSeason() && state.settings?.seasonal !== false);

  const root = new THREE.Group(); root.name = 'holiday-tree';
  root.position.set(SPOT.x, 0, SPOT.z);
  root.rotation.y = Math.atan2(-SPOT.x, -SPOT.z) + 0.4;
  const body = new THREE.Group(); body.name = 'holiday_tree';
  {
    const pine = new THREE.MeshStandardMaterial({ color: '#2f6b3f', roughness: 0.85 });
    for (const [y, r, h] of [[0.9, 0.8, 0.8], [1.4, 0.6, 0.7], [1.85, 0.4, 0.6]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), pine); c.position.y = y; body.add(c); }
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.42, 12), new THREE.MeshStandardMaterial({ color: '#8a6038' })); tub.position.y = 0.21; body.add(tub);
  }
  root.add(body);
  root.visible = false;
  ctx.scene.add(root);
  let collider = null, star = null, bulbs = [];
  let loaded = false;
  function load() {
    if (loaded) return;
    loaded = true;
    ctx.assets?.swapIn?.('holiday_tree', body)?.then?.((ok) => {
      if (!ok) return;
      star = body.getObjectByName('star');
      mergeGemGlow(body); // six bauble colours → one draw
      const seen = new Map();
      body.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        const m = o.material;
        if (m?.name?.startsWith?.('Emissive_Bulb') || m?.name?.startsWith?.('Emissive_Star')) {
          if (!seen.has(m)) { const c = m.clone(); c.userData.baseI = c.emissiveIntensity || 1; seen.set(m, c); bulbs.push(c); }
          o.material = seen.get(m);
        }
      });
    })?.catch?.(() => {});
  }
  function sync() {
    const on = enabled();
    root.visible = on && (ctx.zones?.current ?? 'mine') === 'mine';
    if (on) load();
    if (on && !collider) collider = ctx.addCollider?.({ x: SPOT.x, z: SPOT.z, r: 0.75 }) || null;
    if (!on && collider) { ctx.removeCollider?.(collider); collider = null; }
  }

  function openGift() {
    if (!enabled()) return null;
    const h = H();
    if (h.lastGift === today()) {
      ctx.ui?.toast?.('You opened today’s gift already — there’s another one tomorrow!', 'info', 2600);
      return null;
    }
    h.lastGift = today(); h.gifts = (h.gifts || 0) + 1;
    const depth = depthOf(state.rock.tier, state.rock.layer);
    const gold = Math.round(120 * (1 + depth) * (0.8 + Math.random() * 0.4));
    const shards = Math.round(200 * (1 + depth) * (0.8 + Math.random() * 0.4));
    state.gold += gold;
    events.emit('gold:changed', { gold: state.gold, delta: gold, source: 'gift' });
    ctx.actions.addShards(shards);
    const at = new THREE.Vector3(SPOT.x, 0.9, SPOT.z);
    let gem = null;
    if (Math.random() < 0.5) { try { gem = ctx.progression?.rollGem?.('gift', { chance: 1, luck: 1, point: at }); } catch { gem = null; } }
    try {
      for (const c of ['#e8433a', '#3fbf6a', '#ffd35a']) ctx.fx?.burst?.({ position: at, normal: new THREE.Vector3(0, 1, 0), color: c, count: 22, speed: 4.2, size: 0.07, gravity: 6, life: 1.4, kind: 'glint' });
      ctx.audio?.play?.('seamStruck', { pos: at });
    } catch { /* optional */ }
    ctx.ui?.toast?.(`A gift from the crew: +${gold.toLocaleString('en-US')} gold, +${shards.toLocaleString('en-US')} ore shards${gem ? ' and a raw gem!' : '!'}`, 'gold', 4200);
    events.emit('holiday:gift', { gold, shards, gem });
    ctx.save?.save?.();
    return { gold, shards, gem };
  }

  function start() {
    ctx.interact?.register?.({
      id: 'holiday-tree',
      position: new THREE.Vector3(SPOT.x, 0.6, SPOT.z),
      radius: 2.6,
      enabled: () => root.visible,
      prompt: () => (H().lastGift === today() ? 'Merry mining! (next gift tomorrow)' : 'Open today’s gift'),
      onInteract: openGift,
    });
    sync();
  }
  events.on('zone:enter', sync);
  events.on('settings:changed', sync);
  events.on('save:loaded', sync);

  let t = 0, syncT = 0;
  function update(dt) {
    syncT -= dt;
    if (syncT <= 0) { syncT = 2; sync(); }
    if (!root.visible) return;
    t += dt;
    if (star) star.rotation.y += dt * 0.8;
    bulbs.forEach((m, i) => { m.emissiveIntensity = m.userData.baseI * (0.75 + 0.35 * Math.sin(t * (1.6 + i * 0.7) + i)); });
  }

  return { start, update, openGift, active: enabled, object3D: root };
}
