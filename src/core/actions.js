// BEDROCK VAULT — every player-initiated state mutation. OWNER: lead.
// UI modules call these; they return { ok, reason?, ... } and emit events.
// `reason` is a short human-readable string suitable for a toast.

import {
  CARDS, MACHINES, EQUIP_SLOTS, MAX_CARD_LEVEL, LAYOUT, FUSE_COUNT, FUSE_NEXT, fusePool,
  cardSellValue, cardUpgradeCost, machineUpgradeCost, machineUnlocked, machineUnlockText,
} from './data.js';

export function createActions(ctx) {
  const { state, events } = ctx;
  const save = () => ctx.save.save();

  const findCard = (uid) => state.cards.find((c) => c.uid === uid);
  const slotOf = (uid) => state.equipped.indexOf(uid);

  function stamp(key) {
    if (state.stats[key] == null) state.stats[key] = Math.round(state.stats.playTime * 10) / 10;
  }

  const api = {
    // ---------------------------------------------------------------- resources
    addGold(n) {
      if (!n) return;
      state.gold = Math.max(0, Math.round(state.gold + n));
      events.emit('gold:changed', { gold: state.gold, delta: n });
      save();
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
      const bonus = { heavy_head: 3, fault_finder: 3, shockwave: 3, heart_of_vault: 5, lucky_strike: 2, echo_strike: 2, quick_grip: 1, motherlode: 0, prospector: -1 }[card.id] ?? 0;
      const machineCard = card.id === 'overclock' || card.id === 'foreman';
      const machines = state.machines.length + state.machineStock.length;
      return rank * 10 + card.level * 4 + bonus + (machineCard ? (machines ? 2 : -30) : 0);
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
      const slot = slotOf(uid);
      if (slot !== -1) { state.equipped[slot] = null; events.emit('card:unequipped', { uid, slot }); }
      const gold = cardSellValue(card);
      state.cards.splice(state.cards.indexOf(card), 1);
      state.gold += gold;
      state.stats.cardsSold++;
      stamp('firstSellAt');
      events.emit('card:sold', { uid, id: card.id, gold });
      events.emit('gold:changed', { gold: state.gold, delta: gold });
      events.emit('cards:changed', {});
      save();
      return { ok: true, gold };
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
      return LAYOUT.pads.map((_, i) => i).filter((i) => !used.has(i));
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
      events.emit('gold:changed', { gold: state.gold, delta: -def.cost });
      events.emit('machine:bought', { type });
      save();
      return { ok: true, cost: def.cost };
    },
    /** Install a stocked machine on an empty pad. */
    placeMachine(type, pad) {
      const i = state.machineStock.indexOf(type);
      if (i === -1) return { ok: false, reason: `No ${MACHINES[type]?.name || type} in stock` };
      if (pad < 0 || pad >= LAYOUT.pads.length) return { ok: false, reason: 'Bad pad' };
      if (api.machineOnPad(pad)) return { ok: false, reason: 'Pad already occupied' };
      state.machineStock.splice(i, 1);
      const machine = { uid: state.nextUid++, type, level: 1, pad };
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
    upgradeMachine(uid) {
      const m = state.machines.find((x) => x.uid === uid);
      if (!m) return { ok: false, reason: 'Machine not found' };
      const cost = machineUpgradeCost(m);
      if (cost == null) return { ok: false, reason: 'Already at max level' };
      if (state.gold < cost) return { ok: false, reason: `Need ${cost} gold (have ${state.gold})`, cost };
      state.gold -= cost;
      m.level += 1;
      events.emit('gold:changed', { gold: state.gold, delta: -cost });
      events.emit('machine:upgraded', { machine: m });
      save();
      return { ok: true, cost, level: m.level };
    },
  };
  return api;
}
