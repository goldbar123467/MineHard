// BEDROCK VAULT — The Deep: monster rounds (Call-of-Duty-Zombies style). OWNER: arena agent.
//
// Walk in (zone:enter 'arena') → "Round 1 starts in 3…" → each round ARENA.count(round) monsters climb out of the
// spawn holes (mix ARENA.mix, stats × ARENA.hpScale / damageScale, at most ARENA.maxAlive[tier] alive, trickling in)
// → round cleared: ARENA.roundBonusGold + banner, ARENA.roundBreak s, next round. Every ARENA.weaponDropEvery rounds a
// weapon drops (rarer the deeper you go). Leave any time through the exit tunnel (zone:leave ends the run; loot is
// kept). Die → ctx.actions.arenaDeath() (DEATH_PENALTY) → "You fell" screen → back in the mine, HP reset.
//
//   ctx.arena.playerAttack(eye, dir) → { hit, kills, damage, crit }   (the pickaxe/weapon swing's impact in the arena;
//                                       crit is set on kills so the swing gets the heavier hit-stop / FOV punch)
//   ctx.arena.state()               → { phase, round, alive, toSpawn, left, hp, maxHp, best, kills, maxAlive }
//   ctx.arena.monsters()            → [{ type, x, z, hp, maxHp, state }] (tests aim with this)
//   ctx.arena.debugKillAll()        kill every monster (with rewards) and cancel the round's pending spawns
//   ctx.arena.debugSetHp(n), ctx.arena.debugSkip() (skip the countdown / break), ctx.arena.debugSpawn(type, x, z)
// Events: arena:round {round}, arena:kill {monster, round, gold, shards}, arena:hurt {damage, hp, monster},
//         arena:death {round, lost}, arena:cleared {round}.
// Pauses while the player isn't in control (pause menu, a panel): the monsters wait for you.

import * as THREE from 'three';
import { ARENA, WEAPONS, GEMS, ZONES, RARITIES, gemsOfRarity } from '../core/data.js';
import { TUNING } from './tuning.js';
import { createModels, HEIGHTS } from './models.js';
import { createMonsters } from './monsters.js';
import { createOverlays } from './overlays.js';
import { createArenaHud } from './hud.js';

const MONSTER_TYPES = ['crawler', 'brute', 'wraith'];
const COLORS = {
  crawler: { body: '#6a3a5c', glow: '#a6ff3c' },
  brute: { body: '#8a7a69', glow: '#ff7a1e' },
  wraith: { body: '#34406a', glow: '#9ff6ff' },
};

function pickWeighted(weights) {
  let total = 0;
  for (const k in weights) total += Math.max(0, weights[k] || 0);
  let r = Math.random() * total;
  for (const k in weights) { r -= Math.max(0, weights[k] || 0); if (r <= 0 && weights[k] > 0) return k; }
  for (const k in weights) if (weights[k] > 0) return k;
  return null;
}

export function create(ctx) {
  const { events, state } = ctx;
  const Z = ZONES.arena;
  const lvl = ctx.quality?.level || 'medium';
  const tier = lvl === 'low' || lvl === 'safe' ? 'low' : lvl === 'medium' ? 'medium' : 'high';
  const maxAlive = ARENA.maxAlive[tier] ?? 8;
  let MAX_HP = ARENA.playerHp; // + a Guard's bonus (Bunkhouse), recomputed each run
  let guardMult = 1;

  const models = createModels(ctx);
  const overlays = createOverlays(ctx, maxAlive * 2 + 4);
  const hud = createArenaHud(ctx);
  const mon = createMonsters(ctx, models, overlays, { onStrike, onWhiff, onWindup });
  // a GLB that lands later: rebuild the idle pooled instances so nothing is cloned mid-fight
  models.ready.then(() => mon.refresh()).catch(() => {});

  const run = { phase: 'idle', round: 0, timer: 0, toSpawn: 0, spawnT: 0, hp: MAX_HP, sinceHurt: 99, lastHole: -1, travelled: false, shownInt: -1 };
  let holes = [];
  let weapon = null;
  const hitList = [];
  const tmp = new THREE.Vector3();
  const loot = { gold: 0, shards: 0, gems: [] };

  // ---------------------------------------------------------------------------------------- run lifecycle
  function spawnHoles() {
    const list = [];
    for (let i = 0; i < ARENA.spawnHoles.length; i++) {
      const a = ctx.rooms?.anchor?.('arena', `spawn${i}`);
      if (a) list.push(a);
      else { const [x, z] = ARENA.spawnHoles[i]; list.push(new THREE.Vector3(Z.center.x + x, 0, Z.center.z + z)); }
    }
    return list;
  }

  function beginRun() {
    weapon = ctx.actions.equippedWeapon();
    guardMult = 1 + (ctx.actions.crewBonus?.('deep', 0) || 0);
    MAX_HP = Math.round(ARENA.playerHp * guardMult);
    holes = spawnHoles();
    mon.setStatics(ctx.colliders.filter((c) => c && c.zone === 'arena' && !c.monster));
    mon.warm({ crawler: maxAlive, brute: Math.ceil(maxAlive * 0.6), wraith: Math.ceil(maxAlive * 0.6) });
    Object.assign(run, { phase: 'countdown', round: 0, timer: TUNING.countdown, toSpawn: 0, spawnT: 0, hp: MAX_HP, sinceHurt: 99, lastHole: -1, travelled: false, shownInt: -1 });
    hud.hideDeath();
    hud.show(true);
    hud.setRound(0);
    hud.setWeapon(weapon);
    hud.setHp(MAX_HP, MAX_HP);
    hud.setLeft(ARENA.count(1), state.arena.bestRound || 0);
    hud.setExitHint(true);
    if (weapon.id == null) setTimeout(() => { if (run.phase !== 'idle') ctx.ui.toast('No weapon equipped — you are fighting with your pickaxe. Weapons drop from vault chests.', 'info', 5000); }, 900);
  }

  /** Leaving (or dying and walking back) ends the run cleanly: monsters gone, round reset, loot kept. */
  function endRun() {
    mon.clear();
    run.phase = 'idle';
    run.round = 0;
    run.toSpawn = 0;
    run.hp = MAX_HP;
    hud.setCenter('');
    hud.hideDeath();
    hud.show(false);
  }

  function startRound(n) {
    run.round = n;
    run.phase = 'fighting';
    run.toSpawn = ARENA.count(n);
    run.spawnT = TUNING.firstSpawn;
    run.shownInt = -1;
    if (n > (state.arena.bestRound || 0)) { state.arena.bestRound = n; ctx.save.save(); }
    hud.setRound(n);
    hud.setCenter('');
    hud.setExitHint(false);
    ctx.ui.banner(`Round ${n}`, n === 1 ? 'Here they come' : `${run.toSpawn} monsters`, { color: '#ff4a2e', duration: 2300 });
    events.emit('arena:round', { round: n });
  }

  function roundCleared() {
    const r = run.round;
    const bonus = ARENA.roundBonusGold(r);
    ctx.actions.arenaReward({ gold: bonus });
    events.emit('arena:cleared', { round: r });
    ctx.ui.banner(`Round ${r} cleared`, `+${bonus} gold`, { color: '#6ee39a', duration: 2600 });
    if (r % ARENA.weaponDropEvery === 0) dropWeapon(r);
    run.phase = 'break';
    run.timer = ARENA.roundBreak;
    run.shownInt = -1;
  }

  function dropWeapon(r) {
    const rarity = pickWeighted(TUNING.weaponRarity(r / ARENA.weaponDropEvery)) || 'common';
    let pool = Object.keys(WEAPONS).filter((id) => WEAPONS[id].rarity === rarity);
    if (!pool.length) pool = Object.keys(WEAPONS);
    const owned = new Set(state.gear.weapons.map((g) => g.id));
    const fresh = pool.filter((id) => !owned.has(id));
    const from = fresh.length ? fresh : pool;
    const id = from[Math.floor(Math.random() * from.length)];
    const item = ctx.actions.grantGear('weapon', id);
    if (!item) return;
    let equipped = false;
    if (state.gear.weapon == null) { equipped = !!ctx.actions.equipGear('weapon', item.uid)?.ok; }
    const def = WEAPONS[id];
    ctx.ui.toast(`Round ${r} reward: ${def.name} (${RARITIES[def.rarity]?.name || def.rarity})${equipped ? ' — equipped!' : ' — equip it from your Gear'}`, 'good', 5500);
  }

  function pickHole(px, pz) {
    let best = -1, bestScore = -1e9, far = 0, farD = -1;
    for (let i = 0; i < holes.length; i++) {
      const h = holes[i];
      const d = Math.hypot(h.x - px, h.z - pz);
      if (d > farD) { farD = d; far = i; }
      if (d < TUNING.spawnMinPlayerDist) continue;
      const score = Math.random() * 10 - (i === run.lastHole ? 6 : 0);
      if (score > bestScore) { bestScore = score; best = i; }
    }
    const i = best === -1 ? far : best;
    run.lastHole = i;
    return holes[i];
  }

  // ---------------------------------------------------------------------------------------- player HP
  // round start / clear, hurt and death sounds are played by the audio module from the arena:* events
  function onWindup(m) { ctx.audio?.play?.('growl', { pos: m.root.position, kind: m.type }); }
  function onStrike(m) { ctx.audio?.play?.('slash', { heavy: m.type === 'brute' }); hurt(m.damage, m); }
  function onWhiff(m) { ctx.audio?.play?.('slash', { heavy: m.type === 'brute' }); }

  function hurt(amount, m) {
    if (run.phase === 'dead' || run.phase === 'idle') return;
    run.hp -= amount;
    run.sinceHurt = 0;
    const p = ctx.player.position;
    let rel = null;
    if (m) {
      const yaw = ctx.player.getYaw?.() ?? 0;
      const a = Math.atan2(-(m.x - p.x), -(m.z - p.z)); // same convention as yaw (0 = toward -z)
      rel = a - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
    }
    hud.hurt(amount, rel);
    const heavy = m?.type === 'brute';
    ctx.player.shake?.(0.03 + amount * 0.0035 + (heavy ? 0.04 : 0), heavy ? 0.4 : 0.25);
    ctx.player.kick?.(heavy ? 0.05 : 0.025, rel != null ? -Math.sign(rel) * 0.02 : 0, (Math.random() - 0.5) * 0.03);
    events.emit('arena:hurt', { damage: amount, hp: Math.max(0, run.hp), monster: m?.type ?? null });
    if (run.hp <= 0) die();
  }

  function die() {
    run.hp = 0;
    run.phase = 'dead';
    run.timer = TUNING.deathScreen;
    run.travelled = false;
    const lost = ctx.actions.arenaDeath() || { gold: 0, shards: 0 };
    events.emit('arena:death', { round: run.round, lost });
    hud.setCenter('');
    hud.showDeath(lost, run.round);
    ctx.player.shake?.(0.12, 0.6);
  }

  // ---------------------------------------------------------------------------------------- combat
  /** Rewards for one kill, added to `loot` (paid once per swing). */
  function addKillLoot(m) {
    const f = TUNING.rewardScale(Math.max(1, run.round));
    const gold = Math.max(1, Math.round(m.def.gold * f));
    const shards = Math.max(1, Math.round(m.def.shards * f));
    loot.gold += gold;
    loot.shards += shards;
    let gem = null;
    if (Math.random() < ARENA.gemDropChance) {
      const rarity = pickWeighted(ARENA.gemRarity(Math.max(1, run.round)));
      const ids = rarity ? gemsOfRarity(rarity) : [];
      if (ids.length) { gem = ids[Math.floor(Math.random() * ids.length)]; loot.gems.push({ id: gem, n: 1 }); }
    }
    state.arena.kills = (state.arena.kills || 0) + 1;
    events.emit('arena:kill', { monster: m.type, round: run.round, gold, shards, gem });
    return { gold, shards, gem };
  }

  function payLoot() {
    if (!loot.gold && !loot.shards && !loot.gems.length) return;
    ctx.actions.arenaReward({ gold: loot.gold, shards: loot.shards, gems: loot.gems });
    for (const g of loot.gems) ctx.ui.toast(`Found a raw ${GEMS[g.id].name}!`, 'good', 3200);
    loot.gold = 0; loot.shards = 0; loot.gems = [];
    ctx.save.save();
  }

  function headPos(m, out) {
    return out.set(m.x, m.height * (m.type === 'crawler' ? 1.1 : 0.85) + (m.def.floats ? 0.2 : 0), m.z);
  }

  function playerAttack(eye, dir) {
    if (run.phase === 'dead' || run.phase === 'idle' || !ctx.zones?.is?.('arena')) return { hit: false };
    const w = weapon || (weapon = ctx.actions.equippedWeapon());
    let lx = dir.x, lz = dir.z, l = Math.hypot(lx, lz);
    if (l < 0.2) { const yaw = ctx.player.getYaw?.() ?? 0; lx = -Math.sin(yaw); lz = -Math.cos(yaw); l = 1; }
    lx /= l; lz /= l;
    const n = mon.hitArc(eye.x, eye.z, lx, lz, w.range, ((w.arc || 60) * Math.PI) / 360, hitList);
    if (!n) { events.emit('player:impact', { hit: false }); return { hit: false }; }
    let kills = 0;
    for (let i = 0; i < n; i++) {
      const m = hitList[i];
      hitList[i] = null;
      let dx = m.x - eye.x, dz = m.z - eye.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      const died = mon.damage(m, w.damage * guardMult, dx, dz, w.knockback || 0);
      const C = COLORS[m.type];
      tmp.set(m.x - dx * m.radius * 0.8, Math.min(1.4, m.height * 0.55) + (m.def.floats ? 0.2 : 0), m.z - dz * m.radius * 0.8);
      ctx.fx?.burst?.({ position: tmp, color: C.body, count: died ? 9 : 5, speed: 3.2, size: 0.07, life: 0.6 });
      ctx.fx?.burst?.({ position: tmp, color: C.glow, count: died ? 8 : 4, speed: 2.6, size: 0.1, life: 0.45, gravity: 2, kind: 'glint' });
      headPos(m, tmp);
      if (died) {
        kills++;
        const r = addKillLoot(m);
        hud.number(tmp, String(Math.round(w.damage * guardMult)), { cls: 'kill', reward: r, life: 1.25, rise: 80, pop: 1.9 });
        if (r.gem) { tmp.y += 0.5; hud.number(tmp, `◆ ${GEMS[r.gem].name}`, { cls: 'gem', color: GEMS[r.gem].color, life: 1.7, rise: 55, pop: 1.4 }); }
      } else {
        hud.number(tmp, String(Math.round(w.damage * guardMult)), { life: 0.85, rise: 62, pop: 1.5 });
      }
      ctx.audio?.play?.(died ? 'monsterDie' : 'monsterHit', { pos: m.root.position, big: m.type === 'brute' });
    }
    payLoot();
    events.emit('player:impact', { hit: true, crit: kills > 0 });
    return { hit: true, kills, damage: w.damage * guardMult, crit: kills > 0, kill: kills > 0 };
  }

  // ---------------------------------------------------------------------------------------- frame
  function countdownText(kind, secs) {
    const s = Math.max(1, Math.ceil(secs));
    if (s === run.shownInt) return;
    run.shownInt = s;
    const next = run.round + 1;
    if (kind === 'countdown') hud.setCenter(`Round <b>${next}</b> starts in ${s}…`, 'Leave any time through the tunnel behind you');
    else hud.setCenter(`Round <b>${next}</b> in ${s}…`, `${ARENA.count(next)} monsters incoming`);
  }

  function update(dt, t) {
    if (run.phase === 'idle') return;
    if (!ctx.zones?.is?.('arena')) { endRun(); return; }
    hud.update(dt, t);
    if (!ctx.ui.inputActive()) return; // paused (Esc / a panel): the monsters wait
    const p = ctx.player.position;
    switch (run.phase) {
      case 'countdown':
        run.timer -= dt;
        countdownText('countdown', run.timer);
        if (run.timer <= 0) startRound(1);
        break;
      case 'fighting': {
        run.spawnT -= dt;
        if (run.toSpawn > 0 && run.spawnT <= 0 && mon.alive() < maxAlive) {
          const type = pickWeighted(ARENA.mix(run.round)) || 'crawler';
          mon.spawn(type, pickHole(p.x, p.z), run.round);
          run.toSpawn--;
          run.spawnT = TUNING.spawnGap(run.round);
        }
        if (run.toSpawn === 0 && mon.alive() === 0) roundCleared();
        break;
      }
      case 'break':
        run.timer -= dt;
        countdownText('break', run.timer);
        if (run.timer <= 0) startRound(run.round + 1);
        break;
      case 'dead':
        run.timer -= dt;
        if (run.timer <= 0 && !run.travelled) run.travelled = !!ctx.zones.travel('mine', { label: 'Back to the mine' });
        break;
    }
    if (run.phase === 'idle') return; // ended inside the switch
    // regen after a quiet spell
    if (run.phase !== 'dead') {
      run.sinceHurt += dt;
      if (run.sinceHurt > ARENA.regenDelay && run.hp < MAX_HP) run.hp = Math.min(MAX_HP, run.hp + ARENA.regenPerSec * dt);
    }
    mon.update(dt, t, p.x, p.z, run.phase !== 'dead');
    hud.setHp(run.hp, MAX_HP);
    hud.setLeft(run.phase === 'countdown' ? ARENA.count(1) : run.phase === 'break' ? ARENA.count(run.round + 1) : run.toSpawn + mon.alive(), state.arena.bestRound || 0);
  }

  // ---------------------------------------------------------------------------------------- wiring
  events.on('zone:enter', ({ id }) => { if (id === 'arena') beginRun(); });
  events.on('zone:leave', ({ id }) => { if (id === 'arena') endRun(); });
  events.on('gear:changed', () => {
    weapon = ctx.actions.equippedWeapon();
    if (run.phase !== 'idle') hud.setWeapon(weapon);
  });

  function snapshot() {
    const alive = mon.alive();
    return { phase: run.phase, round: run.round, alive, toSpawn: run.toSpawn, left: run.toSpawn + alive, hp: Math.max(0, run.hp), maxHp: MAX_HP,
      best: state.arena.bestRound || 0, kills: state.arena.kills || 0, maxAlive };
  }

  return {
    update,
    playerAttack,
    state: snapshot,
    monsters: () => mon.active.map((m) => ({ type: m.type, x: m.x, z: m.z, hp: m.hp, maxHp: m.maxHp, state: m.state, height: HEIGHTS[m.type], windup: m.tele, striking: m.strikeT > 0 })),
    debugKillAll() {
      for (const m of mon.active) {
        if (m.state === 'dying') continue;
        mon.kill(m);
        addKillLoot(m);
      }
      payLoot();
      run.toSpawn = 0;
    },
    debugSetHp(n) { run.hp = Math.max(1, Math.min(MAX_HP, n)); run.sinceHurt = 0; },
    debugSkip() { if (run.phase === 'countdown' || run.phase === 'break') run.timer = 0; },
    /** Spawn one monster at (x, z) (tests / screenshots). Counts as part of the current round. */
    debugSpawn(type, x, z) {
      if (run.phase === 'idle' || !MONSTER_TYPES.includes(type)) return false;
      tmp.set(x, 0, z);
      mon.spawn(type, tmp, Math.max(1, run.round));
      return true;
    },
  };
}
