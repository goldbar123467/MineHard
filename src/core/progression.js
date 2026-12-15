// BEDROCK VAULT — layer → chest → next layer flow. OWNER: lead.
//
//   breakLayer()   rock hp hit 0 (called by combat). Rolls the chest, grants break shards, phase → 'broken'.
//   openChest()    player pressed E on the chest. Grants cards + gold immediately (so a refresh can't lose
//                  them), phase → 'opened', emits chest:open { chest, cards }.
//   closeChest()   chest panel dismissed → advanceLayer().
//   advanceLayer() exposes the next (tougher) layer; after the Crystal Core the next tier begins.

import { LAYERS, layerDef, layerStartHp, depthOf, FIRST_CHEST, CARDS, ROCK_RARITY, VEIN_GEMS, GEMS, gemsOfRarity } from './data.js';

export function createProgression(ctx) {
  const { state, events } = ctx;

  function currentLayer() { return layerDef(state.rock.tier, state.rock.layer); }

  function breakLayer() {
    const rock = state.rock;
    if (rock.phase !== 'intact') return;
    const L = currentLayer();
    rock.hp = 0;
    rock.phase = 'broken';
    const isFirst = (state.run?.layers ?? state.stats.layersBroken) === 0 || state.stats.layersBroken === 0;   // a New Vein starts with the starter chest again
    state.chest = isFirst
      ? { cards: FIRST_CHEST.cards.map((c) => ({ ...c })), gold: FIRST_CHEST.gold, weapons: [...(FIRST_CHEST.weapons || [])], pickaxes: [], gems: (FIRST_CHEST.gems || []).map((g) => ({ ...g })) }
      : ctx.drops.rollChest({ tier: rock.tier, layer: rock.layer, depth: depthOf(rock.tier, rock.layer), isCore: !!L.isCore });
    state.stats.layersBroken++;
    ctx.actions.addShards(L.breakShards);
    events.emit('rock:break', { layerIndex: rock.layer, tier: rock.tier, chest: state.chest });
    if (L.isCore) {
      if (state.stats.tierCompleteAt == null) state.stats.tierCompleteAt = Math.round(state.stats.playTime);
      events.emit('tier:complete', { tier: rock.tier });
    }
    ctx.save.saveNow();
  }

  function openChest({ silent = false } = {}) {
    const rock = state.rock;
    if (rock.phase !== 'broken' || !state.chest) return null;
    const chest = state.chest;
    const mods = ctx.cards.getModifiers();
    const gold = Math.round(chest.gold * (mods.goldMult || 1));
    const cards = chest.cards.map((c) => ctx.actions.grantCard(c.id, c.level || 1));
    // new cards go straight into any empty equip slots, so they work right away
    const auto = ctx.actions.autoEquip(cards);
    if (auto.length) {
      const names = auto.map((c) => CARDS[c.id]?.name).join(' + ');
      setTimeout(() => ctx.ui?.toast?.(`Equipped ${names} — press Tab to swap cards`, 'good', 4200), 2300);
    }
    // expansion extras: gear + raw gems (granted now, shown by the chest reveal)
    const gear = [
      ...(chest.pickaxes || []).map((id) => ({ kind: 'pickaxe', item: ctx.actions.grantGear('pickaxe', id) })),
      ...(chest.weapons || []).map((id) => ({ kind: 'weapon', item: ctx.actions.grantGear('weapon', id) })),
    ].filter((g) => g.item);
    for (const g of chest.gems || []) ctx.actions.grantGems(g.id, g.n || 1);
    ctx.actions.addGold(gold, 'chests');
    rock.phase = 'opened';
    state.stats.chestsOpened++;
    if (state.stats.firstChestAt == null) state.stats.firstChestAt = Math.round(state.stats.playTime * 10) / 10;
    const opened = { ...chest, gold };
    events.emit('chest:open', { chest: opened, cards, gear, gems: chest.gems || [], silent });
    ctx.save.saveNow();
    return { chest: opened, cards, gear, gems: chest.gems || [] };
  }

  function closeChest() {
    if (state.rock.phase !== 'opened') return;
    events.emit('chest:closed', {});
    advanceLayer();
  }

  function advanceLayer() {
    const rock = state.rock;
    let { tier, layer } = rock;
    layer += 1;
    if (layer >= LAYERS.length) { layer = 0; tier += 1; }
    const L = layerDef(tier, layer);
    const hp = layerStartHp(state, L);   // capped at 3k until the first machine is on a pad
    Object.assign(rock, { tier, layer, hp, maxHp: hp, phase: 'intact' });
    state.chest = null;
    events.emit('rock:layerStart', { layerIndex: layer, tier, fromLoad: false });
    ctx.save.saveNow();
  }

  /** Called once after load so visuals can sync. A save taken mid-chest resumes on the next layer. */
  function resumeAfterLoad() {
    if (state.rock.phase === 'opened') advanceLayer();
    else events.emit('rock:layerStart', { layerIndex: state.rock.layer, tier: state.rock.tier, fromLoad: true });
  }

  // ---------------------------------------------------------------- gems from cracked ore veins
  // Every vein that cracks off (your swing or a machine's) rolls for a raw gem — mostly the two lowest rarities.
  // Emits gem:found { id, rarity, source: 'vein' | 'break', by: 'player' | 'machine', point } (logistics animates it).
  let lastHit = { point: null, source: 'player' };
  ctx.events.on('rock:hit', (e) => { if (e.point) lastHit = { point: e.point.clone ? e.point.clone() : e.point, source: e.source === 'machine' ? 'machine' : 'player' }; });
  function rollVeinGem(source, { chance = null, point = null, luck: extraLuck = 0 } = {}) {
    let L = null; try { L = layerDef(state.rock.tier, state.rock.layer); } catch { /* keep defaults */ }
    const luck = (ROCK_RARITY[L?.rockRarity]?.luck || 0) + extraLuck;
    if (Math.random() > (chance ?? VEIN_GEMS.chance) + luck * VEIN_GEMS.rockLuckBonus) return null;
    const w = { ...VEIN_GEMS.rarity };
    if (luck) { w.rare += 6 * luck; w.epic += 2 * luck; w.legendary += 0.5 * luck; }
    let total = 0; for (const k in w) total += w[k];
    let x = Math.random() * total, rarity = 'common';
    for (const k in w) { x -= w[k]; if (x <= 0) { rarity = k; break; } }
    const pool = gemsOfRarity(rarity);
    const id = pool[Math.floor(Math.random() * pool.length)];
    if (!id || !GEMS[id]) return null;
    ctx.actions.grantGems(id, 1);
    ctx.events.emit('gem:found', { id, rarity, source, by: source === 'sifter' || source === 'seams' ? 'machine' : lastHit.source, point: point || lastHit.point });
    return id;
  }
  ctx.events.on('rock:vein', () => rollVeinGem('vein'));
  ctx.events.on('rock:break', () => { for (let i = 0; i < VEIN_GEMS.breakBonus; i++) rollVeinGem('break'); });

  return { breakLayer, openChest, closeChest, advanceLayer, resumeAfterLoad, currentLayer, depth: () => depthOf(state.rock.tier, state.rock.layer),
    /** roll a raw gem like a cracked vein does (Gem Sifter: own chance per sift) → gem id or null */
    rollGem: (source, opts) => rollVeinGem(source, opts) };
}
