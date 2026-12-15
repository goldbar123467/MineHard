// BEDROCK VAULT — damage resolution. OWNER: lead.
// The single place where card modifiers turn into rock damage.
//
//   ctx.combat.swingImpact(origin, dir, { reach? })  → called by the pickaxe at its impact frame (reach: click-once
//        mining reaches a little further than an aimed swing).
//        returns { hit, damage, weak, crit, echo, veinShatter, point, normal }
//   ctx.combat.machineHit(machine, baseDamage, point?, normal?) → called by machines.js each strike/tick.
//        returns damage dealt (0 if the rock isn't damageable).
//   ctx.combat.canDamage()  → is there an intact, damageable rock right now?

import * as THREE from 'three';
import { PLAYER, VEINS_PER_LAYER, VEIN_SHATTER_THRESHOLD, layerDef, machineSkillMods, pickSkillMods, BONUS } from './data.js';

export function createCombat(ctx) {
  const { state, events } = ctx;
  const pending = []; // delayed hits (echo)
  let swingCounter = 0;

  const mods = () => ctx.cards.getModifiers();

  /** HP left in the vein currently being mined (each vein = maxHp / VEINS_PER_LAYER). */
  function veinRemaining() {
    const veinHp = state.rock.maxHp / VEINS_PER_LAYER;
    const done = state.rock.maxHp - state.rock.hp;
    const into = done - Math.floor(done / veinHp + 1e-6) * veinHp;
    return Math.min(state.rock.hp, veinHp - into);
  }

  function canDamage() {
    return state.rock.phase === 'intact' && state.rock.hp > 0 && (ctx.rock?.isDamageable?.() ?? true);
  }

  /** Apply damage to the current layer. info: { source, point, normal, weak, crit, veinShatter, machine } */
  function applyDamage(amount, info = {}) {
    if (!canDamage() || !(amount > 0)) return 0;
    const rock = state.rock;
    const L = layerDef(rock.tier, rock.layer);
    const before = rock.hp;
    const dealt = Math.min(amount, rock.hp);
    rock.hp = Math.max(0, rock.hp - dealt);

    // ore shards from every point of damage
    // Machine Workshop: Shard Catcher boosts shards from that machine type's hits
    const skillShards = info.source === 'machine' && info.machine ? 1 + (machineSkillMods(state, info.machine.type).shards || 0) : 1;
    const shardGain = dealt * L.shardsPerHp * mods().shardMult * skillShards * (ctx.mineAir?.shardMult?.() ?? 1) * (ctx.cat?.shardMult?.() ?? 1) * (ctx.decor?.shardMult?.() ?? 1) * BONUS.shards;   // + Mine Services lighting, Biscuit's purr, Mine Decor, Vein Stars + rank
    state.shards += shardGain;
    state.stats.damageDealt += dealt;
    if (info.source === 'machine') state.stats.machineDamage += dealt;

    const point = info.point || new THREE.Vector3(0, 2, L.radius);
    const normal = info.normal || new THREE.Vector3(0, 0, 1);
    events.emit('rock:hit', {
      amount: dealt, point, normal,
      source: info.source || 'player', weak: !!info.weak, crit: !!info.crit, veinShatter: !!info.veinShatter,
      hpFrac: rock.hp / rock.maxHp, layerIndex: rock.layer, tier: rock.tier, machine: info.machine || null,
      shards: shardGain,
    });
    events.emit('shards:changed', { shards: state.shards, delta: shardGain });

    // vein boundaries crossed
    const veinHp = rock.maxHp / VEINS_PER_LAYER;
    const vBefore = Math.floor((rock.maxHp - before) / veinHp + 1e-6);
    const vAfter = Math.floor((rock.maxHp - rock.hp) / veinHp + 1e-6);
    for (let v = vBefore; v < Math.min(vAfter, VEINS_PER_LAYER); v++) {
      events.emit('rock:vein', { veinIndex: v, layerIndex: rock.layer });
    }

    ctx.save.save();
    if (rock.hp <= 0) ctx.progression.breakLayer();
    return dealt;
  }

  function swingImpact(origin, dir, { reach = PLAYER.reach } = {}) {
    state.stats.swings++;
    swingCounter++;
    const m = mods();
    if (!canDamage()) {
      events.emit('player:impact', { hit: false });
      return { hit: false };
    }
    const hit = ctx.rock.raycast(origin, dir, reach);
    if (!hit) {
      events.emit('rock:miss', {});
      events.emit('player:impact', { hit: false });
      return { hit: false };
    }
    state.stats.hits++;
    let dmg = PLAYER.baseDamage * m.damageMult * (ctx.townsfolk?.damageMult?.() ?? 1);   // Mabel's warm bun
    const crit = Math.random() < m.critChance;
    if (crit) dmg *= m.critMult;
    const weak = hit.weakSpot != null && m.weakSpots > 0;
    if (weak) dmg *= m.weakMult;
    const veinShatter = weak && m.veinShatter;
    const echo = m.echoEvery > 0 && swingCounter % m.echoEvery === 0;
    const point = hit.point.clone();
    const normal = hit.normal.clone();

    applyDamage(dmg, { source: 'player', point, normal, weak, crit });
    // Vein shatter (maxed Fault Finder): a weak-spot hit on a vein that is already cracked to half or less
    // shatters the rest of that vein in one blow.
    let shattered = false;
    if (veinShatter && canDamage()) {
      const rest = veinRemaining();
      if (rest > 0 && rest <= (state.rock.maxHp / VEINS_PER_LAYER) * VEIN_SHATTER_THRESHOLD) {
        applyDamage(rest, { source: 'vein', point, normal, weak: true, veinShatter: true });
        shattered = true;
      }
    }
    if (weak && state.rock.phase === 'intact') ctx.rock.relocateWeakSpot?.(hit.weakSpot);
    // Workshop pickaxe skill Gem Sense: a hit sometimes knocks loose a raw gem
    const gc = pickSkillMods(state).gemChance + (m.gemChance || 0);   // + cards (Gem Loupe, Jeweller's Glass…)
    if (gc > 0 && Math.random() < gc) { try { ctx.progression?.rollGem?.('pickaxe', { chance: 1, point }); } catch { /* optional */ } }
    if (echo) pending.push({ t: 0.14, amount: dmg * m.echoMult, point, normal });

    events.emit('player:impact', { hit: true, weak, crit, echo, veinShatter: shattered });
    return { hit: true, damage: dmg, weak, crit, echo, veinShatter: shattered, point, normal };
  }

  function machineHit(machine, baseDamage, point, normal) {
    const dmg = baseDamage * mods().machineDamage;
    const dealt = applyDamage(dmg, { source: 'machine', point, normal, machine });
    if (dealt > 0) events.emit('machine:strike', { machine, point, normal, amount: dealt });
    return dealt;
  }

  function update(dt) {
    for (let i = pending.length - 1; i >= 0; i--) {
      const p = pending[i];
      p.t -= dt;
      if (p.t <= 0) {
        pending.splice(i, 1);
        applyDamage(p.amount, { source: 'echo', point: p.point, normal: p.normal });
      }
    }
  }

  return { swingImpact, machineHit, applyDamage, canDamage, veinRemaining, update, get swingCounter() { return swingCounter; } };
}
