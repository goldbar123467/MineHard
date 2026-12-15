// BEDROCK VAULT — Rich Seam: a short-lived golden seam that cracks open on the rock face now and then. OWNER: lead.
//
// Every SEAM.every (± jitter) seconds of mining (in the mine, rock intact, after the first layer) a jagged gold seam
// glows on the side of the rock you're on, ringing a chime. Land a pickaxe blow on it within SEAM.life seconds for a
// burst: ore shards worth SEAM.minutes of your machines' output (at least SEAM.minShards per depth) and a guaranteed
// raw gem; it sprays gold and the rock rings. Left alone it fades. Gives idle mining a reason to look up now and then.
//   ctx.seam.active()  → { point, left } | null     ctx.seam.spawn()  (debug) open one now
// Events: seam:open { point }, seam:struck { shards, gem }, seam:faded.

import * as THREE from 'three';
import { SEAM, depthOf, pickSkillMods } from '../core/data.js';
import { softSprite } from '../world/tex.js';

export function create(ctx) {
  const { events, state } = ctx;
  const group = new THREE.Group(); group.name = 'rich-seam'; group.visible = false;
  ctx.scene.add(group);
  const gold = new THREE.Color('#ffcf4a');
  const crackMat = new THREE.MeshBasicMaterial({ name: 'Emissive_Seam', color: gold.clone().multiplyScalar(3), toneMapped: false });
  // a jagged zig-zag crack (thin boxes) + small gold nuggets along it, all in the seam's local XY plane (normal = +Z)
  const crack = new THREE.Group();
  {
    let x = -0.42, y = (Math.random() - 0.5) * 0.1;
    const box = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 7; i++) {
      const nx = x + 0.12 + Math.random() * 0.03, ny = (i % 2 ? 0.07 : -0.07) + (Math.random() - 0.5) * 0.05;
      const len = Math.hypot(nx - x, ny - y);
      const seg = new THREE.Mesh(box, crackMat);
      seg.position.set((x + nx) / 2, (y + ny) / 2, 0.01);
      seg.rotation.z = Math.atan2(ny - y, nx - x);
      seg.scale.set(len, 0.035 - Math.abs(i - 3) * 0.003, 0.03);
      crack.add(seg);
      if (i % 2 === 0) {
        const nug = new THREE.Mesh(new THREE.OctahedronGeometry(0.035 + Math.random() * 0.02, 0), crackMat);
        nug.position.set(nx, ny + 0.02, 0.025); nug.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        crack.add(nug);
      }
      x = nx; y = ny;
    }
  }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite('glow'), color: gold.clone().multiplyScalar(1.4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
  halo.scale.set(1.5, 0.8, 1); halo.position.z = 0.08;
  group.add(crack, halo);

  let next = SEAM.first, seam = null, sparkT = 0;
  const tmpN = new THREE.Vector3(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const canRun = () => (ctx.zones?.current ?? 'mine') === 'mine' && state.rock.phase === 'intact' && !!ctx.rock?.isDamageable?.() && (state.stats.layersBroken || 0) >= 1;

  function spawn() {
    const p = ctx.player?.position;
    // on the player's side of the rock, a little off to one side, at chest-to-head height
    const a = (p ? Math.atan2(p.x, p.z) : Math.random() * 6.28) + (Math.random() - 0.5) * 0.9;
    const y = 1.0 + Math.random() * 1.1;
    let hit = null;
    try { hit = ctx.rock.surfacePointToward(new THREE.Vector3(Math.sin(a) * 9, y, Math.cos(a) * 9)); } catch { hit = null; }
    if (!hit?.point) return false;
    seam = { point: hit.point.clone(), normal: hit.normal.clone().normalize(), t: 0, life: SEAM.life };
    group.position.copy(seam.point).addScaledVector(seam.normal, 0.02);
    q.setFromUnitVectors(Z, seam.normal);
    group.quaternion.copy(q);
    group.rotateZ((Math.random() - 0.5) * 1.2);
    group.visible = true; group.scale.setScalar(0.01);
    try { ctx.audio?.play?.('seam', { pos: seam.point }); } catch { /* optional */ }
    ctx.ui?.toast?.('A rich seam glitters on the rock — hit it before it fades!', 'gold', 3000);
    events.emit('seam:open', { point: seam.point.clone() });
    return true;
  }
  function close(kind) {
    group.visible = false;
    if (kind === 'faded') events.emit('seam:faded', {});
    seam = null;
    next = SEAM.every * (0.8 + Math.random() * 0.5) / ((pickSkillMods(state).mastery?.seamRate || 1) * (pickSkillMods(state).seamRate || 1));   // Seam Sense + Firefly Lantern
  }

  events.on('rock:hit', (e) => {
    if (!seam || e.source !== 'player' || !e.point) return;
    if (e.point.distanceTo(seam.point) > SEAM.radius) return;
    const at = seam.point.clone();
    const depth = depthOf(state.rock.tier, state.rock.layer);
    const perMin = ctx.idle?.rate?.()?.shardsPerMin || 0;
    const shards = Math.round(Math.max(SEAM.minShards * (1 + depth), perMin * SEAM.minutes) * (pickSkillMods(state).mastery?.seamPay || 1));
    ctx.actions.addShards(shards);
    let gem = null;
    try { gem = ctx.progression?.rollGem?.('seam', { chance: 1, luck: 0.5, point: at }); } catch { gem = null; }
    try {
      ctx.fx?.burst?.({ position: at, normal: seam.normal.clone(), color: '#ffd35a', count: 60, speed: 5, size: 0.08, gravity: 7, life: 1.3, kind: 'glint' });
      ctx.fx?.flashLight?.(at, '#ffcf4a', 30, 0.6);
      ctx.floaters?.show?.({ pos: at.clone().addScaledVector(seam.normal, 0.3), text: `+${shards.toLocaleString('en-US')} ◆`, label: 'Rich seam!', cls: 'weak', life: 1.8, rise: 80, pop: 2 });
      ctx.audio?.play?.('seamStruck', { pos: at });
      ctx.player?.shake?.(0.05, 0.3);
    } catch { /* optional */ }
    events.emit('seam:struck', { shards, gem });
    close('struck');
  });
  events.on('rock:break', () => { if (seam) close('faded'); });
  events.on('zone:enter', ({ id }) => { if (seam && id !== 'mine') close('faded'); });

  function update(dt) {
    if (!seam) {
      if (!canRun()) return;
      next -= dt;
      if (next <= 0 && !spawn()) next = 5;
      return;
    }
    seam.t += dt;
    const left = seam.life - seam.t;
    if (left <= 0) { close('faded'); return; }
    const appear = Math.min(1, seam.t / 0.5), fade = Math.min(1, left / 3);
    const s = (0.6 + 0.4 * (1 - (1 - appear) ** 3)) * (0.85 + 0.15 * fade);
    group.scale.setScalar(s);
    const pulse = 0.75 + 0.25 * Math.sin(seam.t * 5);
    crackMat.color.copy(gold).multiplyScalar(3 * pulse * (0.4 + 0.6 * fade));
    halo.material.opacity = (0.55 + 0.3 * Math.sin(seam.t * 3.3)) * fade;
    sparkT -= dt;
    if (sparkT <= 0) {
      sparkT = 0.35 + Math.random() * 0.3;
      try { ctx.fx?.burst?.({ position: seam.point.clone().addScaledVector(seam.normal, 0.05), normal: seam.normal.clone(), color: '#ffe08a', count: 3, speed: 1.2, size: 0.05, gravity: 1.5, life: 0.7, kind: 'glint' }); } catch { /* optional */ }
    }
  }

  return { update, spawn, active: () => (seam ? { point: seam.point.clone(), left: seam.life - seam.t } : null) };
}
