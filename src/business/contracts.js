// BEDROCK VAULT — Company Office contracts. OWNER: business agent.
//
// The board shows CONTRACTS.offers offers, refreshed every morning. Accept up to CONTRACTS.maxActive.
// Kinds (CONTRACTS doc in data.js):
//   ore     deliver N units of one ore (Depot warehouse first, then the Mine Lift) — Deliver button, partial OK
//   gems    hand over polished gems (ctx.actions.takeGems) — all at once
//   deep    reach round N in The Deep since accepting (arena:round)
//   layers  break N rock layers since accepting (rock:break)
//   haul    deliver N ore to the Depot by cart since accepting (cart:trip)
// Tracked kinds (deep / layers / haul) become `ready` when the target is reached; ready contracts never fail —
// collect the reward at the Office. Reward gold = CONTRACTS.rewardMult × value (× a small reputation bonus),
// paid with source 'contracts', plus CONTRACTS.rep / CONTRACTS.tickets by difficulty.
// A contract still open after the end of its due day fails gently: CONTRACTS.failRep, and ore already delivered is
// paid for at its base price. Events: contract:offered / accepted / completed / failed { contract }.

import { CLIENTS, CONTRACTS, ORES, GEMS, ARENA, LAYERS, DAY, layerDef, gemsOfRarity } from '../core/data.js';

/** Freight fee per unit for haul contracts (the ore itself stays yours). Overridable from data: CONTRACTS.haulFee. */
const HAUL_FEE = CONTRACTS.haulFee ?? 1;
/** Reward bonus per reputation level above 1. Overridable: CONTRACTS.levelBonus. */
const LEVEL_BONUS = CONTRACTS.levelBonus ?? 0.05;
/** Reputation level from which hard contracts appear on the board. Overridable: CONTRACTS.hardFromLevel. */
const HARD_FROM = CONTRACTS.hardFromLevel ?? 3;

export const KIND_NAMES = { ore: 'Ore order', gems: 'Gem commission', deep: 'Deep expedition', layers: 'Rock breaking', haul: 'Rail freight' };
export const DIFF_NAMES = { easy: 'Easy', normal: 'Standard', hard: 'Big job' };

const LINES = {
  mayor_bellwether: {
    ore: 'The street lamps need new fittings — {n} {ore} would light up the whole square!',
    layers: 'The town loves the sound of progress. Open up {n} more layer{s} of the big rock?',
  },
  hilda_smith: { ore: 'My forge is hungry! {n} {ore}, and the anvil sings again.' },
  quartermaster: {
    deep: 'The Guild pays for courage. Reach round {n} in The Deep and the purse is yours.',
    layers: 'The Guild wants samples from {n} fresh layer{s}. Dig deep, miner.',
  },
  lady_vex: { gems: 'I simply must have {gems}. Polished, naturally — I do not wear pebbles.' },
  baron_ashcombe: { haul: 'Nothing pleases me like a busy line! Run {n} ore to the Depot by cart.' },
  mara: {
    gems: 'A customer of mine wants {gems}, polished. Help an old friend out?',
    ore: 'I am setting stones in {ore} this week — {n} units would be lovely, dear.',
  },
};
const THANKS = {
  mayor_bellwether: 'Splendid! Undertown thanks you.',
  hilda_smith: 'Ha! Now THAT is good metal.',
  quartermaster: 'Well done. The Guild remembers.',
  lady_vex: 'Exquisite. You may go.',
  baron_ashcombe: 'Marvellous! Full steam ahead!',
  mara: 'Oh, you are a treasure!',
};

export function gemListText(gems) {
  return gems.map((g) => `${g.n} polished ${GEMS[g.id]?.name || g.id}`).join(' and ');
}
export function contractTitle(c) {
  if (c.kind === 'ore') return `Deliver ${c.n} ${ORES[c.ore]?.name || c.ore}`;
  if (c.kind === 'gems') return `Hand over ${gemListText(c.gems)}`;
  if (c.kind === 'deep') return `Reach round ${c.n} in The Deep`;
  if (c.kind === 'layers') return `Break ${c.n} rock layer${c.n > 1 ? 's' : ''}`;
  if (c.kind === 'haul') return `Haul ${c.n} ore to the Depot by cart`;
  return 'Contract';
}

export function createContracts(ctx, deps) {
  const { state, events } = ctx;
  const B = () => state.business;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const round5 = (x) => Math.max(5, Math.round(x / 5) * 5);

  function weighted(entries) { // [[value, weight], ...]
    let t = 0; for (const [, w] of entries) t += Math.max(0, w);
    if (t <= 0) return entries[0]?.[0];
    let x = Math.random() * t;
    for (const [v, w] of entries) { x -= Math.max(0, w); if (x <= 0) return v; }
    return entries[entries.length - 1][0];
  }

  function info() {
    const level = deps.repLevel();
    const carts = ctx.rails?.carts?.() || state.rails?.carts || [];
    return {
      level,
      bonus: 1 + LEVEL_BONUS * (level - 1),
      hasCarts: carts.length > 0,
      dps: (ctx.machines?.totalDps?.() || 0) + 12, // + a relaxed player
      bestRound: state.arena?.bestRound || 0,
    };
  }

  function chooseOre() {
    const entries = [];
    const cur = deps.currentOre();
    for (const id of Object.keys(ORES)) {
      let w = 0;
      if (id === cur) w += 6;
      if (state.ore.seen?.[id]) w += 2;
      const stock = (state.ore.warehouse[id] || 0) + (state.ore.lift[id] || 0);
      if (stock > 0) w += 2 + Math.min(6, stock / 25);
      if (w > 0) entries.push([id, w]);
    }
    return entries.length ? weighted(entries) : cur || 'copper';
  }

  function chooseGem(rarity) {
    const pool = gemsOfRarity(rarity);
    const owned = pool.filter((id) => (state.gems.raw[id] || 0) + (state.gems.polished[id] || 0) > 0);
    return pick(owned.length && Math.random() < 0.75 ? owned : pool);
  }

  /** HP still to break for the next n layers (the current one counts what is left of it). */
  function hpForLayers(n) {
    let { tier, layer } = state.rock;
    let hp = state.rock.phase === 'intact' ? state.rock.hp : 0;
    let cnt = state.rock.phase === 'intact' ? 1 : 0;
    let gold = state.rock.phase === 'intact' ? layerDef(tier, layer).chestGold : 0;
    while (cnt < n) {
      layer++; if (layer >= LAYERS.length) { layer = 0; tier++; }
      const L = layerDef(tier, layer);
      hp += L.hp; gold += L.chestGold; cnt++;
    }
    return { hp, gold };
  }

  function makeOffer() {
    const I = info();
    const diffW = I.level >= 6 ? { easy: 20, normal: 45, hard: 35 } : I.level >= HARD_FROM ? { easy: 30, normal: 45, hard: 25 } : { easy: 55, normal: 45, hard: 0 };
    const diff = weighted(Object.entries(diffW));
    // a client whose favourite kind is possible right now
    const clients = Object.keys(CLIENTS).filter((id) => !B().offers.some((o) => o.client === id) && !B().contracts.some((c) => c.client === id));
    const pool = (clients.length ? clients : Object.keys(CLIENTS)).flatMap((id) => CLIENTS[id].likes.filter((k) => k !== 'haul' || I.hasCarts).map((k) => [id, k]));
    const [client, kind] = pool.length ? pick(pool) : ['hilda_smith', 'ore'];
    const days = diff === 'hard' ? CONTRACTS.deadlineDays[1] : Math.round(rnd(CONTRACTS.deadlineDays[0], CONTRACTS.deadlineDays[1]));
    const lv = I.level - 1;
    const c = { id: `k${B().nextId++}`, client, kind, diff, days, n: 0, value: 0, offeredDay: state.day.n };
    if (kind === 'ore') {
      c.ore = chooseOre();
      c.n = round5({ easy: 25, normal: 60, hard: 140 }[diff] * (1 + 0.3 * lv) * rnd(0.85, 1.15));
      c.value = c.n * ORES[c.ore].base;
    } else if (kind === 'gems') {
      const spec = diff === 'easy' ? ['common', 1] : diff === 'normal' ? (Math.random() < 0.5 ? ['common', 2] : ['rare', 1]) : (Math.random() < 0.5 ? ['rare', 2] : ['epic', 1]);
      c.gems = [{ id: chooseGem(spec[0]), n: spec[1] }];
      c.n = spec[1];
      c.value = c.gems.reduce((a, g) => a + GEMS[g.id].polished * g.n, 0);
    } else if (kind === 'deep') {
      const b = I.bestRound;
      c.n = diff === 'easy' ? Math.max(3, Math.ceil(b * 0.5)) : diff === 'normal' ? Math.max(5, Math.min(b, 12)) : Math.max(8, Math.min(b + 2, 16));
      for (let r = 1; r <= c.n; r++) c.value += ARENA.roundBonusGold(r);
    } else if (kind === 'layers') {
      let n = { easy: 1, normal: 2, hard: 3 }[diff];
      const time = days * DAY.length * 0.55;
      let need = hpForLayers(n);
      while (n > 1 && need.hp / I.dps > time) { n--; need = hpForLayers(n); }
      c.n = n;
      c.value = Math.max(40, need.gold);
    } else if (kind === 'haul') {
      c.n = round5({ easy: 40, normal: 100, hard: 220 }[diff] * (1 + 0.2 * lv));
      c.value = c.n * HAUL_FEE;
    }
    c.reward = {
      gold: Math.max(25, Math.round(CONTRACTS.rewardMult * c.value * I.bonus)),
      rep: CONTRACTS.rep[diff],
      tickets: CONTRACTS.tickets[diff],
    };
    const line = LINES[client]?.[kind] || 'I have a job for a reliable mine. Interested?';
    c.text = line.replace('{n}', c.n).replace('{s}', c.n > 1 ? 's' : '').replace('{ore}', ORES[c.ore]?.name || '').replace('{gems}', c.gems ? gemListText(c.gems) : '');
    return c;
  }

  /** New morning, new board (offers you did not take are withdrawn). */
  function refreshOffers() {
    B().offers = [];
    for (let i = 0; i < CONTRACTS.offers; i++) {
      const o = makeOffer();
      B().offers.push(o);
      events.emit('contract:offered', { contract: o });
    }
    deps.save();
  }

  function accept(id) {
    const o = B().offers.find((x) => x.id === id);
    if (!o) return { ok: false, reason: 'That offer is gone' };
    if (B().contracts.length >= CONTRACTS.maxActive) return { ok: false, reason: `You can run ${CONTRACTS.maxActive} contracts at once — finish one first` };
    B().offers.splice(B().offers.indexOf(o), 1);
    o.acceptedDay = state.day.n;
    o.dueDay = state.day.n + o.days;
    o.progress = 0;
    o.ready = false;
    B().contracts.push(o);
    events.emit('contract:accepted', { contract: o });
    deps.save();
    return { ok: true, contract: o };
  }

  function find(id) { return B().contracts.find((c) => c.id === id) || null; }

  /** How far along a contract is: { have, need, frac } (gems: polished gems in the bag right now). */
  function status(c) {
    if (c.kind === 'gems') {
      let have = 0;
      for (const g of c.gems) have += Math.min(g.n, state.gems.polished[g.id] || 0);
      return { have, need: c.n, frac: have / c.n, canDeliver: have >= c.n };
    }
    if (c.kind === 'ore') {
      const stock = deps.oreStock(c.ore);
      return { have: c.progress || 0, need: c.n, frac: (c.progress || 0) / c.n, stock, canDeliver: stock > 0 && (c.progress || 0) < c.n };
    }
    const have = Math.min(c.n, c.progress || 0);
    return { have, need: c.n, frac: have / c.n, canDeliver: false };
  }

  function complete(c) {
    const i = B().contracts.indexOf(c);
    if (i === -1) return { ok: false, reason: 'Contract not found' };
    B().contracts.splice(i, 1);
    c.completedDay = state.day.n;
    ctx.actions.addGold(c.reward.gold, 'contracts');
    if (c.reward.tickets) ctx.actions.addTickets?.(c.reward.tickets, 'contracts');
    deps.addRep(c.reward.rep, 'contract');
    B().stats.contractsDone = (B().stats.contractsDone || 0) + 1;
    events.emit('contract:completed', { contract: c });
    deps.cheer?.(c, THANKS[c.client] || 'Thank you!');
    deps.save();
    return { ok: true, gold: c.reward.gold, contract: c };
  }

  /** Deliver ore (warehouse first, then lift) or hand over gems. Completes the contract when the target is met. */
  function deliver(id) {
    const c = find(id);
    if (!c) return { ok: false, reason: 'Contract not found' };
    if (c.kind === 'ore') {
      const want = c.n - (c.progress || 0);
      const got = deps.takeOre(c.ore, want);
      if (!got) return { ok: false, reason: `No ${ORES[c.ore].name} in the Depot or the Mine Lift yet` };
      c.progress = (c.progress || 0) + got;
      deps.save();
      if (c.progress >= c.n) return { ...complete(c), delivered: got };
      events.emit('contract:progress', { contract: c });
      return { ok: true, delivered: got, partial: true };
    }
    if (c.kind === 'gems') {
      const r = ctx.actions.takeGems(c.gems.map((g) => ({ id: g.id, n: g.n, polished: true })));
      if (!r.ok) return { ok: false, reason: `You need ${gemListText(c.gems)} — polish them at the Polishing Works` };
      c.progress = c.n;
      return complete(c);
    }
    if (c.ready) return complete(c);
    return { ok: false, reason: 'Not finished yet' };
  }

  function bump(kind, amount, absolute = false) {
    let changed = false;
    for (const c of B().contracts) {
      if (c.kind !== kind || c.ready) continue;
      const before = c.progress || 0;
      c.progress = absolute ? Math.max(before, amount) : before + amount;
      if (c.progress !== before) changed = true;
      if (c.progress >= c.n) {
        c.ready = true;
        events.emit('contract:ready', { contract: c });
        deps.readyNote?.(c);
      } else if (c.progress !== before) events.emit('contract:progress', { contract: c });
    }
    if (changed) deps.save();
  }
  events.on('rock:break', () => bump('layers', 1));
  events.on('arena:round', (e) => bump('deep', e?.round || 0, true));
  events.on('cart:trip', (e) => {
    let n = 0; const load = e?.load || {};
    for (const k in load) n += load[k] || 0;
    if (n > 0) bump('haul', n);
  });

  /** End of `day`: contracts due today that are not done fail (gently). Returns the failed contracts. */
  function dayEnd(day) {
    const failed = [];
    for (const c of [...B().contracts]) {
      if (c.ready || c.dueDay > day) continue;
      B().contracts.splice(B().contracts.indexOf(c), 1);
      let paid = 0;
      if (c.kind === 'ore' && c.progress > 0) {
        paid = Math.round(c.progress * ORES[c.ore].base);
        ctx.actions.addGold(paid, 'contracts');
      }
      c.failedDay = day; c.partialPay = paid;
      deps.addRep(CONTRACTS.failRep, 'failed');
      B().stats.contractsFailed = (B().stats.contractsFailed || 0) + 1;
      events.emit('contract:failed', { contract: c });
      failed.push(c);
    }
    if (failed.length) deps.save();
    return failed;
  }

  /** Contracts you could hand in right now (tracked ones done, gems in the bag, enough ore in stock). */
  function readyCount() {
    let n = 0;
    for (const c of B().contracts) {
      if (c.ready) n++;
      else if (c.kind === 'gems' && status(c).canDeliver) n++;
      else if (c.kind === 'ore' && deps.oreStock(c.ore) >= c.n - (c.progress || 0)) n++;
    }
    return n;
  }

  return { refreshOffers, makeOffer, accept, deliver, complete, status, dayEnd, find, readyCount };
}
