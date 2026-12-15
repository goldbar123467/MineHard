// BEDROCK VAULT — every player-initiated state mutation. OWNER: lead.
// UI modules call these; they return { ok, reason?, ... } and emit events.
// `reason` is a short human-readable string suitable for a toast.

import {
  CARDS, MACHINES, EQUIP_SLOTS, MAX_CARD_LEVEL, LAYOUT, FUSE_COUNT, FUSE_NEXT, fusePool,
  PICKAXES, WEAPONS, UNARMED, GEMS, POLISH, DEATH_PENALTY, gearSellValue,
  CREW, CREW_ROLES, CREW_RARITY, CREW_MAX_STARS, crewPerk,
  cardSellValue, cardUpgradeCost, machineUnlocked, machineUnlockText, padBuilt, padBuildable,
  GEM_POINTS, gemsOfRarity, skillOwned, skillAvailable, skillCost, CHARMS,
  MACHINE_MAX_LEVEL, machineTypeLevel, machineStage, machineLevelCost, machineBranchRank, cardIsPart, PART_ONLY_CARDS, SKILL_NODES, MACHINE_ORDER, BONUS,
} from './data.js';

export function createActions(ctx) {
  const { state, events } = ctx;
  const save = () => ctx.save.save();

  const findCard = (uid) => state.cards.find((c) => c.uid === uid);
  const slotOf = (uid) => state.equipped.indexOf(uid);
  /** The machine type a card is socketed in as a Machine Part, or null. */
  const socketOf = (uid) => Object.keys(state.machineParts || {}).find((t) => state.machineParts[t] === uid) || null;

  /** Equip-priority nudge for cards without a hand-set one: hitting harder beats loot. */
  function autoBonus(id) {
    const l = CARDS[id]?.levels?.[0] || {};
    if ((l.damageMult || 1) >= 1.5 || l.weakSpots || l.veinShatter) return 2;
    if (l.damageMult || l.swingSpeed || l.critChance || l.echoEvery) return 1;
    return -1;   // shards / gold / gems only
  }
  function stamp(key) {
    if (state.stats[key] == null) state.stats[key] = Math.round(state.stats.playTime * 10) / 10;
  }

  const api = {
    // ---------------------------------------------------------------- resources
    /** source tags feed the Company Office ledger: chests, cards, gear, gems, deep, ore, contracts, crew, machines,
     *  polishing, track, carts, storage, wages, upkeep, tickets, other. */
    addGold(n, source = 'other') {
      if (!n) return;
      state.gold = Math.max(0, Math.round(state.gold + n));
      events.emit('gold:changed', { gold: state.gold, delta: n, source });
      save();
    },
    /** Spend gold if there is enough. → { ok, reason? } */
    spendGold(n, source = 'other') {
      n = Math.round(n);
      if (!(n > 0)) return { ok: true };
      if (state.gold < n) return { ok: false, reason: `Need ${n} gold (have ${state.gold})` };
      state.gold -= n;
      events.emit('gold:changed', { gold: state.gold, delta: -n, source });
      save();
      return { ok: true };
    },
    addTickets(n, source = 'other') {
      if (!n) return;
      state.tickets = Math.max(0, (state.tickets || 0) + n);
      events.emit('tickets:changed', { tickets: state.tickets, delta: n, source });
      save();
    },
    spendTickets(n) {
      if ((state.tickets || 0) < n) return { ok: false, reason: `Need ${n} Crew Ticket${n === 1 ? '' : 's'}` };
      state.tickets -= n;
      events.emit('tickets:changed', { tickets: state.tickets, delta: -n, source: 'pull' });
      save();
      return { ok: true };
    },
    addShards(n) {
      if (!n) return;
      state.shards = Math.max(0, state.shards + n);
      events.emit('shards:changed', { shards: state.shards, delta: n });
      save();
    },

    // ---------------------------------------------------------------- cards
    /** Create a card instance in the inventory. Returns the instance. */
    grantCard(id, level = 1) {
      if (!CARDS[id]) throw new Error(`unknown card ${id}`);
      const card = { uid: state.nextUid++, id, level };
      state.cards.push(card);
      events.emit('cards:changed', {});
      save();
      return card;
    },
    findCard,
    isEquipped(uid) { return slotOf(uid) !== -1; },
    /** Equip a card. slot optional: defaults to the first empty slot, else slot 0 is replaced. */
    equipCard(uid, slot) {
      const card = findCard(uid);
      if (!card) return { ok: false, reason: 'Card not found' };
      if (PART_ONLY_CARDS.includes(card.id)) return { ok: false, reason: `${CARDS[card.id].name} is a Machine Part — socket it in the Machine Workshop`, part: true };
      if (socketOf(uid)) return { ok: false, reason: `${CARDS[card.id].name} is socketed in your ${MACHINES[socketOf(uid)].name}s — take it out in the Workshop first` };
      if (slotOf(uid) !== -1 && slot == null) return { ok: true, slot: slotOf(uid) };
      const dupe = state.equipped.findIndex((u, i) => u != null && u !== uid && i !== slot && findCard(u)?.id === card.id);
      if (dupe !== -1) return { ok: false, reason: `${CARDS[card.id].name} is already equipped` };
      if (slot == null) {
        slot = state.equipped.indexOf(null);
        if (slot === -1) return { ok: false, reason: 'Both slots full — unequip a card first' };
      }
      if (slot < 0 || slot >= EQUIP_SLOTS) return { ok: false, reason: 'Bad slot' };
      const prevSlot = slotOf(uid);
      if (prevSlot !== -1) state.equipped[prevSlot] = null;
      const replaced = state.equipped[slot];
      state.equipped[slot] = uid;
      if (replaced != null && replaced !== uid) events.emit('card:unequipped', { uid: replaced, slot });
      stamp('firstEquipAt');
      events.emit('card:equipped', { uid, slot });
      events.emit('cards:changed', {});
      save();
      return { ok: true, slot };
    },
    /** How good a card is to have equipped right now (rarity, level, and whether its effect applies yet). */
    cardScore(card) {
      const rank = { common: 1, rare: 2, epic: 3, legendary: 4 }[CARDS[card.id]?.rarity] || 0;
      const bonus = { heavy_head: 3, fault_finder: 3, shockwave: 3, heart_of_vault: 5, lucky_strike: 2, echo_strike: 2, quick_grip: 1, motherlode: 0, prospector: -1 }[card.id] ?? autoBonus(card.id);
      if (PART_ONLY_CARDS.includes(card.id) || socketOf(card.uid)) return -100;   // Machine Parts never go in your own slots
      return rank * 10 + card.level * 4 + bonus;
    },
    /** The strongest loadout: up to EQUIP_SLOTS cards, never two copies of the same card. */
    bestLoadout() {
      const best = new Map();
      for (const c of state.cards) { const b = best.get(c.id); if (!b || api.cardScore(c) > api.cardScore(b)) best.set(c.id, c); }
      return [...best.values()].sort((a, b) => api.cardScore(b) - api.cardScore(a)).slice(0, EQUIP_SLOTS);
    },
    /** One click: equip the strongest loadout. Returns { ok, cards }. */
    equipBest() {
      const pick = api.bestLoadout();
      if (!pick.length) return { ok: false, reason: 'No cards yet — open a vault chest' };
      const keep = new Set(pick.map((c) => c.uid));
      for (let s = 0; s < EQUIP_SLOTS; s++) { const u = state.equipped[s]; if (u != null && !keep.has(u)) { state.equipped[s] = null; events.emit('card:unequipped', { uid: u, slot: s }); } }
      for (const c of pick) if (slotOf(c.uid) === -1) api.equipCard(c.uid);
      events.emit('cards:changed', {});
      save();
      return { ok: true, cards: pick };
    },
    /** New cards go straight into empty slots (best first). Returns the cards that were equipped. */
    autoEquip(cards) {
      const done = [];
      const sorted = [...cards].sort((a, b) => api.cardScore(b) - api.cardScore(a));
      for (const c of sorted) {
        if (state.equipped.indexOf(null) === -1) break;
        if (api.cardScore(c) < 0) continue; // e.g. Overclock before you own a machine
        if (state.equipped.some((u) => u != null && findCard(u)?.id === c.id)) continue;
        if (api.equipCard(c.uid).ok) done.push(c);
      }
      return done;
    },
    unequipCard(uid) {
      const slot = slotOf(uid);
      if (slot === -1) return { ok: false, reason: 'Not equipped' };
      state.equipped[slot] = null;
      events.emit('card:unequipped', { uid, slot });
      events.emit('cards:changed', {});
      save();
      return { ok: true, slot };
    },
    /** Spend shards to raise a card one level. */
    upgradeCard(uid) {
      const card = findCard(uid);
      if (!card) return { ok: false, reason: 'Card not found' };
      if (card.level >= MAX_CARD_LEVEL) return { ok: false, reason: 'Already at max level' };
      const cost = cardUpgradeCost(card);
      if (state.shards < cost) return { ok: false, reason: `Need ${cost} ore shards (have ${Math.floor(state.shards)})`, cost };
      state.shards -= cost;
      card.level += 1;
      state.stats.upgrades++;
      stamp('firstUpgradeAt');
      events.emit('shards:changed', { shards: state.shards, delta: -cost });
      events.emit('card:upgraded', { uid, id: card.id, level: card.level });
      events.emit('cards:changed', {});
      save();
      return { ok: true, cost, level: card.level };
    },
    /** Sell any card (equipped cards are unequipped first). */
    sellCard(uid) {
      const card = findCard(uid);
      if (!card) return { ok: false, reason: 'Card not found' };
      if (socketOf(uid)) return { ok: false, reason: `Take it out of the ${MACHINES[socketOf(uid)].name} first (Machine Workshop)` };
      const slot = slotOf(uid);
      if (slot !== -1) { state.equipped[slot] = null; events.emit('card:unequipped', { uid, slot }); }
      const gold = cardSellValue(card);
      state.cards.splice(state.cards.indexOf(card), 1);
      state.gold += gold;
      state.stats.cardsSold++;
      stamp('firstSellAt');
      events.emit('card:sold', { uid, id: card.id, gold });
      events.emit('gold:changed', { gold: state.gold, delta: gold, source: 'cards' });
      events.emit('cards:changed', {});
      save();
      return { ok: true, gold };
    },
    // ------------------------------------------------------------------ gear (pickaxes + weapons)
    /** Add a pickaxe or weapon to the inventory. kind: 'pickaxe' | 'weapon'. Returns the item. */
    grantGear(kind, id) {
      const table = kind === 'pickaxe' ? PICKAXES : WEAPONS;
      if (!table[id] || table[id].starter) return null;
      const item = { uid: state.nextUid++, id };
      state.gear[kind === 'pickaxe' ? 'pickaxes' : 'weapons'].push(item);
      events.emit('gear:changed', { kind, item, granted: true });
      save();
      return item;
    },
    findGear(kind, uid) { return state.gear[kind === 'pickaxe' ? 'pickaxes' : 'weapons'].find((g) => g.uid === uid) || null; },
    /** Equip a pickaxe / weapon by uid (null = starter pickaxe / unarmed). */
    equipGear(kind, uid) {
      if (uid != null && !api.findGear(kind, uid)) return { ok: false, reason: 'Not found' };
      state.gear[kind] = uid;
      events.emit('gear:changed', { kind, equipped: uid });
      events.emit('cards:changed', {}); // pickaxe mods feed the modifier cache
      save();
      return { ok: true };
    },
    sellGear(kind, uid) {
      const list = state.gear[kind === 'pickaxe' ? 'pickaxes' : 'weapons'];
      const item = list.find((g) => g.uid === uid);
      if (!item) return { ok: false, reason: 'Not found' };
      if (state.gear[kind] === uid) state.gear[kind] = null;
      list.splice(list.indexOf(item), 1);
      const gold = gearSellValue(kind, item.id);
      state.gold += gold;
      events.emit('gold:changed', { gold: state.gold, delta: gold, source: 'gear' });
      events.emit('gear:changed', { kind, sold: item, gold });
      events.emit('cards:changed', {});
      save();
      return { ok: true, gold };
    },
    /** Current pickaxe / weapon definitions ({ id, ...def }). */
    equippedPickaxe() { const g = state.gear.pickaxe != null ? api.findGear('pickaxe', state.gear.pickaxe) : null; const id = g?.id || 'iron_pick'; return { id, ...PICKAXES[id] }; },
    equippedWeapon() { const g = state.gear.weapon != null ? api.findGear('weapon', state.gear.weapon) : null; return g ? { id: g.id, ...WEAPONS[g.id] } : { id: null, ...UNARMED }; },

    // ------------------------------------------------------------------ gems
    gemCount(id, polished = false) { return state.gems[polished ? 'polished' : 'raw'][id] || 0; },
    grantGems(id, n = 1, polished = false) {
      if (!GEMS[id] || !(n > 0)) return;
      const bag = state.gems[polished ? 'polished' : 'raw'];
      bag[id] = (bag[id] || 0) + n;
      events.emit('gems:changed', { id, n, polished });
      save();
    },
    /** Remove gems: list = [{ id, n, polished }]. All-or-nothing. */
    takeGems(list) {
      for (const g of list) if (api.gemCount(g.id, g.polished) < g.n) return { ok: false, reason: `Not enough ${GEMS[g.id]?.name || g.id}` };
      for (const g of list) {
        const bag = state.gems[g.polished ? 'polished' : 'raw'];
        bag[g.id] -= g.n;
        if (bag[g.id] <= 0) delete bag[g.id];
      }
      events.emit('gems:changed', { taken: list });
      save();
      return { ok: true };
    },
    // ------------------------------------------------------------------ Machine Workshop (gem-paid skill trees)
    /** Gem points you hold of one rarity: raw gems count GEM_POINTS.raw, polished GEM_POINTS.polished. */
    gemPoints(rarity) {
      let p = 0;
      for (const id of gemsOfRarity(rarity)) p += (state.gems.raw[id] || 0) * GEM_POINTS.raw + (state.gems.polished[id] || 0) * GEM_POINTS.polished;
      return p;
    },
    /** Which gems paying `cost` would use: raw first (cheapest), then polished. → [{ id, n, polished }] or null */
    gemPayment(cost) {
      let need = cost.n;
      const take = [];
      for (const polished of [false, true]) {
        const per = polished ? GEM_POINTS.polished : GEM_POINTS.raw;
        const ids = gemsOfRarity(cost.rarity).sort((a, b) => (state.gems[polished ? 'polished' : 'raw'][b] || 0) - (state.gems[polished ? 'polished' : 'raw'][a] || 0));
        for (const id of ids) {
          if (need <= 0) break;
          const have = state.gems[polished ? 'polished' : 'raw'][id] || 0;
          const n = Math.min(have, Math.ceil(need / per));
          if (n > 0) { take.push({ id, n, polished }); need -= n * per; }
        }
      }
      return need <= 0 ? take : null;
    },
    // ------------------------------------------------------------------ pickaxe charms (Workshop → Pickaxe)
    /** Buy a charm with gem points (raw first) and wear it. */
    buyCharm(id) {
      const c = CHARMS.find((x) => x.id === id);
      if (!c) return { ok: false, reason: 'Unknown charm' };
      const st = state.charms || (state.charms = { owned: [], worn: null });
      if (st.owned.includes(id)) return api.wearCharm(id);
      if (api.gemPoints(c.cost.rarity) < c.cost.n) return { ok: false, reason: `Needs ${c.cost.n} ${c.cost.rarity} gem points (have ${api.gemPoints(c.cost.rarity)})` };
      const pay = api.gemPayment(c.cost);
      if (!pay) return { ok: false, reason: 'Not enough gems' };
      const r = api.takeGems(pay);
      if (!r.ok) return r;
      st.owned.push(id);
      events.emit('charm:bought', { id, paid: pay });
      return api.wearCharm(id);
    },
    /** Wear an owned charm (or null to take it off). */
    wearCharm(id) {
      const st = state.charms || (state.charms = { owned: [], worn: null });
      if (id && !st.owned.includes(id)) return { ok: false, reason: 'Not owned' };
      st.worn = id || null;
      events.emit('charm:worn', { id: st.worn });
      save();
      return { ok: true };
    },
    canBuySkill(type, id) {
      if (!MACHINES[type] && type !== 'pickaxe') return { ok: false, reason: 'Unknown machine' };
      if (type !== 'pickaxe') return { ok: false, reason: 'Machine perks come with tier-ups now (Machine Workshop → level up)' };
      if (skillOwned(state, type, id)) return { ok: false, reason: 'Already learned' };
      if (!skillAvailable(state, type, id)) return { ok: false, reason: id === 'mastery' ? 'Needs two tier-3 skills first' : 'Learn the skill above it first' };
      const cost = skillCost(id);
      if (api.gemPoints(cost.rarity) < cost.n) return { ok: false, reason: `Needs ${cost.n} ${cost.rarity} gem point${cost.n > 1 ? 's' : ''} (have ${api.gemPoints(cost.rarity)})` };
      return { ok: true, cost };
    },
    /** Learn a workshop skill for every machine of `type`, paying gem points. */
    buySkill(type, id) {
      const chk = api.canBuySkill(type, id);
      if (!chk.ok) return chk;
      const pay = api.gemPayment(chk.cost);
      if (!pay) return { ok: false, reason: 'Not enough gems' };
      const r = api.takeGems(pay);
      if (!r.ok) return r;
      (state.skills[type] || (state.skills[type] = [])).push(id);
      events.emit('skill:learned', { type, id, paid: pay });
      save();
      return { ok: true, paid: pay };
    },

    /** Sell gems for an agreed price (the market module computes prices / combos). */
    sellGems(list, gold, npc) {
      const r = api.takeGems(list);
      if (!r.ok) return r;
      // a Clerk at the Gem Market counter (Bunkhouse) adds their bonus on top of the posted price
      const bonusMult = api.crewBonus('counter', 'market');
      const bonus = Math.round(gold * bonusMult);
      gold = Math.round(gold) + bonus;
      state.gold += gold;
      events.emit('gold:changed', { gold: state.gold, delta: gold, source: 'gems' });
      events.emit('gems:sold', { list, gold, npc, bonus });
      if (bonus > 0) setTimeout(() => ctx.ui?.toast?.(`+${bonus}g clerk bonus at the Gem Market`, 'gold', 2600), 400);
      save();
      return { ok: true, gold, bonus };
    },
    // polishing bays
    startPolish(bay, gemId) {
      const P = state.polish;
      if (bay < 0 || bay >= P.unlocked) return { ok: false, reason: 'That bay is locked' };
      if (P.bays[bay]) return { ok: false, reason: 'Bay is busy' };
      const def = GEMS[gemId];
      if (!def) return { ok: false, reason: 'Unknown gem' };
      if (api.gemCount(gemId) < 1) return { ok: false, reason: `No raw ${def.name}` };
      if (state.shards < def.polishCost) return { ok: false, reason: `Need ${def.polishCost} ore shards` };
      state.shards -= def.polishCost;
      api.takeGems([{ id: gemId, n: 1, polished: false }]);
      const t = Math.max(1, Math.round(def.polishTime * BONUS.polish));   // Polishing Works level
      P.bays[bay] = { gem: gemId, left: t, total: t };
      events.emit('shards:changed', { shards: state.shards, delta: -def.polishCost });
      events.emit('polish:started', { bay, gem: gemId });
      save();
      return { ok: true };
    },
    /** Advance polishing timers (called every frame by the gems module, game time). */
    tickPolish(dt) {
      for (let i = 0; i < state.polish.bays.length; i++) {
        const b = state.polish.bays[i];
        // a Gem Cutter assigned to this bay polishes faster
        if (b && b.left > 0) { b.left = Math.max(0, b.left - dt * (1 + api.crewBonus('bay', i))); if (b.left === 0) { events.emit('polish:done', { bay: i, gem: b.gem }); save(); } }
      }
    },
    collectPolish(bay) {
      const b = state.polish.bays[bay];
      if (!b || b.left > 0) return { ok: false, reason: 'Not finished' };
      state.polish.bays[bay] = null;
      api.grantGems(b.gem, 1, true);
      events.emit('polish:collected', { bay, gem: b.gem });
      save();
      return { ok: true, gem: b.gem };
    },
    unlockBay() {
      const P = state.polish;
      if (P.unlocked >= POLISH.bays) return { ok: false, reason: 'All bays open' };
      if (state.gold < POLISH.bayCost) return { ok: false, reason: `Need ${POLISH.bayCost} gold` };
      state.gold -= POLISH.bayCost;
      P.unlocked++;
      events.emit('gold:changed', { gold: state.gold, delta: -POLISH.bayCost, source: 'polishing' });
      events.emit('polish:unlocked', { bays: P.unlocked });
      save();
      return { ok: true };
    },

    // ------------------------------------------------------------------ The Deep
    /** Loot from The Deep (kills, round bonuses). gems = [{ id, n }] raw. */
    arenaReward({ gold = 0, shards = 0, gems = [] } = {}) {
      if (gold) api.addGold(gold, 'deep');
      if (shards) api.addShards(shards);
      for (const g of gems) api.grantGems(g.id, g.n || 1);
    },
    /** Died in The Deep: lose DEATH_PENALTY of gold + shards. Returns what was lost. */
    arenaDeath() {
      const gold = Math.floor(state.gold * DEATH_PENALTY.gold);
      const shards = Math.floor(state.shards * DEATH_PENALTY.shards);
      state.gold -= gold;
      state.shards -= shards;
      state.arena.deaths++;
      events.emit('gold:changed', { gold: state.gold, delta: -gold, source: 'deep' });
      events.emit('shards:changed', { shards: state.shards, delta: -shards });
      events.emit('arena:penalty', { gold, shards });
      save();
      return { gold, shards };
    },

    /** Card Fuser: FUSE_COUNT unequipped cards of one rarity → 1 random card of the next rarity. */
    fuseCards(uids) {
      const cards = [...new Set(uids)].map(findCard);
      if (cards.length !== FUSE_COUNT || cards.some((c) => !c)) return { ok: false, reason: `Pick ${FUSE_COUNT} cards` };
      const rarity = CARDS[cards[0].id].rarity;
      if (cards.some((c) => CARDS[c.id].rarity !== rarity)) return { ok: false, reason: 'All three must be the same rarity' };
      const next = FUSE_NEXT[rarity];
      if (!next) return { ok: false, reason: 'Legendary cards are already the rarest' };
      if (cards.some((c) => slotOf(c.uid) !== -1)) return { ok: false, reason: 'Unequip a card before fusing it' };
      if (cards.some((c) => socketOf(c.uid))) return { ok: false, reason: 'Take Machine Parts out of their machines before fusing them' };
      for (const c of cards) state.cards.splice(state.cards.indexOf(c), 1);
      // prefer a card you don't own yet (2:1), otherwise any card of the next rarity
      const pool = fusePool(next);
      const fresh = pool.filter((id) => !state.cards.some((c) => c.id === id));
      const pickFrom = fresh.length && Math.random() < 0.67 ? fresh : pool;
      const id = pickFrom[Math.floor(Math.random() * pickFrom.length)];
      const result = { uid: state.nextUid++, id, level: 1 };
      state.cards.push(result);
      state.stats.fusions = (state.stats.fusions || 0) + 1;
      events.emit('cards:fused', { inputs: cards, result, rarity, next });
      events.emit('cards:changed', {});
      save();
      return { ok: true, card: result };
    },
    /** Cards that are spare copies: for each card id, every copy except the best (equipped first, then highest level). */
    duplicateCards() {
      const byId = new Map();
      for (const c of state.cards) {
        if (!byId.has(c.id)) byId.set(c.id, []);
        byId.get(c.id).push(c);
      }
      const dupes = [];
      for (const list of byId.values()) {
        if (list.length < 2) continue;
        list.sort((a, b) => (slotOf(b.uid) !== -1) - (slotOf(a.uid) !== -1) || b.level - a.level);
        for (const c of list.slice(1)) if (slotOf(c.uid) === -1) dupes.push(c);
      }
      return dupes;
    },
    sellDuplicates() {
      let total = 0, count = 0;
      for (const c of api.duplicateCards()) { const r = api.sellCard(c.uid); if (r.ok) { total += r.gold; count++; } }
      return { ok: count > 0, gold: total, count, reason: count ? undefined : 'No duplicates to sell' };
    },

    // ---------------------------------------------------------------- machines
    freePads() {
      const used = new Set(state.machines.map((m) => m.pad));
      return LAYOUT.pads.map((_, i) => i).filter((i) => !used.has(i) && padBuilt(i, state));
    },
    /** Pads that exist right now (built), occupied or not. */
    builtPads() { return LAYOUT.pads.map((_, i) => i).filter((i) => padBuilt(i, state)); },
    canBuildPad(pad) { return padBuildable(pad, state); },
    /** Buy a build site: a new machine pad appears there. */
    buildPad(pad) {
      const chk = padBuildable(pad, state);
      if (!chk.ok) return chk;
      const cost = LAYOUT.pads[pad].cost;
      state.gold -= cost;
      (state.padsBuilt || (state.padsBuilt = [])).push(pad);
      events.emit('gold:changed', { gold: state.gold, delta: -cost, source: 'machines' });
      events.emit('pad:built', { pad });
      save();
      return { ok: true, cost };
    },
    machineOnPad(pad) { return state.machines.find((m) => m.pad === pad) || null; },
    canBuyMachine(type) {
      const def = MACHINES[type];
      if (!def) return { ok: false, reason: 'Unknown machine' };
      if (!machineUnlocked(type, state)) return { ok: false, reason: machineUnlockText(type) };
      if (state.gold < def.cost) return { ok: false, reason: `Need ${def.cost} gold (have ${state.gold})` };
      return { ok: true };
    },
    /** Buy a machine into stock (to be placed on a pad). */
    buyMachine(type) {
      const chk = api.canBuyMachine(type);
      if (!chk.ok) return chk;
      const def = MACHINES[type];
      state.gold -= def.cost;
      state.machineStock.push(type);
      events.emit('gold:changed', { gold: state.gold, delta: -def.cost, source: 'machines' });
      events.emit('machine:bought', { type });
      save();
      return { ok: true, cost: def.cost };
    },
    /** Install a stocked machine on an empty pad. */
    placeMachine(type, pad) {
      const i = state.machineStock.indexOf(type);
      if (i === -1) return { ok: false, reason: `No ${MACHINES[type]?.name || type} in stock` };
      if (pad < 0 || pad >= LAYOUT.pads.length) return { ok: false, reason: 'Bad pad' };
      if (!padBuilt(pad, state)) return { ok: false, reason: 'Build this pad first' };
      if (api.machineOnPad(pad)) return { ok: false, reason: 'Pad already occupied' };
      state.machineStock.splice(i, 1);
      const machine = { uid: state.nextUid++, type, level: machineStage(machineTypeLevel(state, type)), pad };
      state.machines.push(machine);
      stamp('firstMachineAt');
      events.emit('machine:placed', { machine });
      save();
      return { ok: true, machine };
    },
    /** Buy and immediately install on a pad. */
    buyAndPlace(type, pad) {
      if (api.machineOnPad(pad)) return { ok: false, reason: 'Pad already occupied' };
      const r = api.buyMachine(type);
      if (!r.ok) return r;
      return api.placeMachine(type, pad);
    },
    /** Legacy: "upgrade this machine" now raises its whole TYPE one level (Machine Workshop). */
    upgradeMachine(uid, opts) {
      const m = state.machines.find((x) => x.uid === uid);
      if (!m) return { ok: false, reason: 'Machine not found' };
      return api.levelUpMachineType(m.type, opts);
    },

    // ---------------------------------------------------------------- machine levels (one per TYPE, 1–50)
    machineTypeLevel(type) { return machineTypeLevel(state, type); },
    /** Can the type go up one level right now? → { ok, reason, cost: machineLevelCost, needsPick } */
    canLevelMachineType(type) {
      if (!MACHINES[type]) return { ok: false, reason: 'Unknown machine' };
      if (!machineUnlocked(type, state)) return { ok: false, reason: machineUnlockText(type) };
      const L = machineTypeLevel(state, type);
      const cost = machineLevelCost(type, L);
      if (!cost) return { ok: false, reason: 'Already at the top level', max: true };
      if (state.gold < cost.gold) return { ok: false, reason: `Need ${cost.gold.toLocaleString('en-US')} gold (have ${state.gold.toLocaleString('en-US')})`, cost };
      if (cost.gems && api.gemPoints(cost.gems.rarity) < cost.gems.n) {
        return { ok: false, reason: `Tier-up needs ${cost.gems.n} ${cost.gems.rarity} gem point${cost.gems.n > 1 ? 's' : ''} (have ${api.gemPoints(cost.gems.rarity)})`, cost, gems: true };
      }
      return { ok: true, cost, needsPick: cost.tierUp };
    },
    /** Raise a machine TYPE one level (every machine of that type). A tier-up (to 10/20/30/40) needs opts.branch
     *  ('power' | 'tempo' | 'yield', rank < 3); level 50 is Mastery. → { ok, level, cost, tierUp, pick } */
    levelUpMachineType(type, opts = {}) {
      const chk = api.canLevelMachineType(type);
      if (!chk.ok) return chk;
      const cost = chk.cost;
      let node = null;
      if (cost.tierUp) {
        const branch = opts.branch;
        if (!['power', 'tempo', 'yield'].includes(branch)) return { ok: false, reason: 'Pick a perk for this tier-up', needsPick: true, cost };
        const rank = machineBranchRank(state, type, branch);
        if (rank >= 3) return { ok: false, reason: 'That perk is already at its top rank — pick another', needsPick: true, cost };
        node = `${branch}${rank + 1}`;
      }
      let paid = null;
      if (cost.gems) {
        paid = api.gemPayment(cost.gems);
        if (!paid) return { ok: false, reason: 'Not enough gems' };
        const r = api.takeGems(paid);
        if (!r.ok) return r;
      }
      state.gold -= cost.gold;
      const ml = state.machineLevels || (state.machineLevels = {});
      ml[type] = cost.to;
      const sk = state.skills[type] || (state.skills[type] = []);
      if (node) sk.push(node);
      if (cost.mastery && !sk.includes('mastery')) sk.push('mastery');
      const stage = machineStage(cost.to);
      let staged = false;
      for (const m of state.machines) if (m.type === type && m.level !== stage) { m.level = stage; staged = true; }
      events.emit('gold:changed', { gold: state.gold, delta: -cost.gold, source: 'machines' });
      events.emit('machine:leveled', { type, level: cost.to, tierUp: cost.tierUp, mastery: cost.mastery, pick: node, staged });
      for (const m of state.machines) if (m.type === type) events.emit('machine:upgraded', { machine: m, typeLevel: cost.to });
      if (node || cost.mastery) events.emit('skill:learned', { type, id: node || 'mastery', paid });
      save();
      return { ok: true, level: cost.to, cost, tierUp: cost.tierUp, mastery: cost.mastery, pick: node };
    },
    /** Level a type up as far as gold allows, stopping before the next tier-up (that one needs a pick). */
    levelUpMachineTypeMany(type, max = 10) {
      let n = 0, gold = 0;
      while (n < max) {
        const chk = api.canLevelMachineType(type);
        if (!chk.ok || chk.cost.tierUp || chk.cost.mastery) break;
        const r = api.levelUpMachineType(type);
        if (!r.ok) break;
        n++; gold += r.cost.gold;
      }
      return { ok: n > 0, levels: n, gold, level: machineTypeLevel(state, type) };
    },

    // ---------------------------------------------------------------- Machine Parts (one card socket per type)
    partSocketOpen(type) { return machineTypeLevel(state, type) >= 10; },
    socketOf(uid) { return socketOf(uid); },
    /** Put a card with an auto-miner effect into a machine type's part socket (unlocks at level 10). */
    socketPart(type, uid) {
      if (!MACHINES[type]) return { ok: false, reason: 'Unknown machine' };
      if (!api.partSocketOpen(type)) return { ok: false, reason: `The part socket opens at ${MACHINES[type].name} level 10` };
      const card = findCard(uid);
      if (!card) return { ok: false, reason: 'Card not found' };
      if (!cardIsPart(card.id)) return { ok: false, reason: `${CARDS[card.id].name} doesn't fit a machine (no auto-miner effect)` };
      const parts = state.machineParts || (state.machineParts = {});
      const prev = socketOf(uid);
      if (prev) delete parts[prev];
      const slot = slotOf(uid);
      if (slot !== -1) { state.equipped[slot] = null; events.emit('card:unequipped', { uid, slot }); }
      parts[type] = uid;
      events.emit('part:socketed', { type, uid });
      events.emit('cards:changed', {});
      save();
      return { ok: true };
    },
    unsocketPart(type) {
      const parts = state.machineParts || {};
      if (parts[type] == null) return { ok: false, reason: 'Nothing in that socket' };
      const uid = parts[type];
      delete parts[type];
      events.emit('part:socketed', { type, uid: null, removed: uid });
      events.emit('cards:changed', {});
      save();
      return { ok: true };
    },
  };
  // ---------------------------------------------------------------- crew (round 3)
  // Members: { uid, id, stars, job: { kind, slot } | null, hiredDay }. One member per id: duplicates add a star
  // (max CREW_MAX_STARS); past max a duplicate pays CREW_RARITY[r].dupeGold. Jobs: pad 0-3 (miner), cart <cartUid>
  // (hauler), bay 0-2 (cutter), counter 'depot'|'market' (clerk), deep 0 (guard).
  Object.assign(api, {
    crewMember(uid) { return state.crew.members.find((m) => m.uid === uid) || null; },
    crewById(id) { return state.crew.members.find((m) => m.id === id) || null; },
    /** Add a crew member (from a capsule). → { member, isNew, starUp, gold } */
    grantCrew(id) {
      const def = CREW[id];
      if (!def) throw new Error(`unknown crew ${id}`);
      let m = api.crewById(id);
      let isNew = false, starUp = false, gold = 0;
      if (!m) {
        m = { uid: state.nextUid++, id, stars: 1, job: null, hiredDay: state.day?.n ?? 1 };
        state.crew.members.push(m);
        isNew = true;
      } else if (m.stars < CREW_MAX_STARS) { m.stars++; starUp = true; }
      else { gold = CREW_RARITY[def.rarity].dupeGold; }
      if (gold) api.addGold(gold, 'crew');
      events.emit('crew:hired', { member: m, isNew, starUp, gold });
      save();
      return { member: m, isNew, starUp, gold };
    },
    /** Put a member on a job (or job = null to bench them). Bumps whoever had that slot. → { ok, reason?, bumped } */
    assignCrew(uid, job) {
      const m = api.crewMember(uid);
      if (!m) return { ok: false, reason: 'Crew member not found' };
      const role = CREW_ROLES[CREW[m.id].role];
      if (job) {
        if (job.kind !== role.job) return { ok: false, reason: `${CREW[m.id].name} is a ${role.name} — their job: ${role.jobName}` };
        const other = state.crew.members.find((o) => o !== m && o.job && o.job.kind === job.kind && o.job.slot === job.slot);
        if (other) other.job = null;
        m.job = { kind: job.kind, slot: job.slot };
        events.emit('crew:assigned', { member: m, job: m.job, bumped: other || null });
        save();
        return { ok: true, bumped: other || null };
      }
      m.job = null;
      events.emit('crew:assigned', { member: m, job: null });
      save();
      return { ok: true };
    },
    /** Total bonus from crew on a job: crewBonus('pad', 2) → 0.18 means +18%. */
    crewBonus(kind, slot) {
      let b = 0;
      for (const m of state.crew.members) if (m.job && m.job.kind === kind && (slot === undefined || m.job.slot === slot)) b += crewPerk(m.id, m.stars);
      return b;
    },
    /** Gold per day for everyone currently on a job. */
    crewWages() { return state.crew.members.reduce((a, m) => a + (m.job ? CREW_RARITY[CREW[m.id].rarity].wage : 0), 0); },
  });

  return api;
}
