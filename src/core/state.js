// BEDROCK VAULT — shared game state + save/load. OWNER: lead.
//
// The state object is a plain JSON-serializable tree. Modules READ it freely.
// Modules MUTATE it only through ctx.actions / ctx.combat / ctx.progression so
// events fire and the save stays consistent.
//
// state = {
//   version, gold, shards (float; display Math.floor),
//   cards: [{ uid, id, level }],            // every card the player owns (spares included)
//   equipped: [uid|null, uid|null],         // EQUIP_SLOTS slots, hold card uids
//   machines: [{ uid, type, level, pad }],  // installed auto-miners (pad = index into LAYOUT.pads)
//   machineStock: ['piston', ...],          // bought but not yet placed
//   nextUid,
//   rock: { tier, layer, hp, maxHp, phase }, // phase: 'intact' | 'broken' | 'opened'
//   chest: null | { cards: [{id, level}], gold },   // rolled when the layer breaks; persists until opened
//   stats: { swings, hits, damageDealt, machineDamage, layersBroken, chestsOpened, cardsSold, upgrades,
//            playTime, firstChestAt, firstUpgradeAt, firstMachineAt, firstEquipAt, firstSellAt, tierCompleteAt },
//   flags: { tutorialDone },
//   settings: { sensitivity, volume },
// }

import { SAVE_KEY, SAVE_VERSION, EQUIP_SLOTS, layerDef, layerStartHp, syncBonuses } from './data.js';

export function freshState() {
  const L = layerDef(1, 0);
  return {
    version: SAVE_VERSION,
    seed: (Math.random() * 2 ** 31) >>> 0, // rolls this save's random rock types
    gold: 0,
    shards: 0,
    cards: [],
    equipped: new Array(EQUIP_SLOTS).fill(null),
    machines: [],
    machineStock: [],
    machineLevels: {},      // Machine Workshop: one level per machine TYPE (1–50), e.g. { piston: 12 }
    machineParts: {},       // Machine Parts: type → socketed card uid (cards with an auto-miner effect)
    nextUid: 1,
    rock: { tier: 1, layer: 0, hp: L.hp, maxHp: L.hp, phase: 'intact' },
    chest: null,
    // expansion: gear, gems, rooms
    gear: { pickaxes: [], weapons: [], pickaxe: null, weapon: null }, // pickaxe/weapon = equipped uid (null = iron starter / unarmed)
    gems: { raw: {}, polished: {} },                                 // gemId → count
    polish: { unlocked: 2, bays: [null, null, null] },               // bay = { gem, left, total } | null
    market: { requests: [], seed: 1 },                               // collector set requests (filled by the gems module)
    arena: { bestRound: 0, kills: 0, deaths: 0 },
    // round 3: Undertown business
    ore: { lift: {}, warehouse: {}, liftLevel: 0, warehouseLevel: 0 },        // oreId → units (business module)
    oreMarket: { trend: {}, sat: {}, history: {}, event: null, t: 0 },          // ore prices (business module)
    rails: { tiles: [], carts: [] },  // tiles: ['c,r'] (rails module) · carts: [{ uid, speedLv, capLv, route: { from, to } | null }]
    day: { n: 1, t: 0 },              // in-game day number + seconds into it (business module owns the clock)
    business: { rep: 0, offers: [], contracts: [], ledger: [], today: { income: {}, expense: {} }, totals: { income: {}, expense: {} } },
    tickets: 0,                       // Crew Tickets (Hiring Hall)
    crew: { members: [], pulls: 0, pity: { sinceEpic: 0, sinceLegendary: 0 } }, // members: [{ uid, id, stars, job: { kind, slot } | null, hiredDay }]
    tutorial: { quest: null, step: 0, done: {}, skipped: false, seen: {} },     // tutorial module
    stats: {
      swings: 0, hits: 0, damageDealt: 0, machineDamage: 0, layersBroken: 0, chestsOpened: 0,
      cardsSold: 0, upgrades: 0, playTime: 0,
      firstChestAt: null, firstUpgradeAt: null, firstMachineAt: null, firstEquipAt: null,
      firstSellAt: null, tierCompleteAt: null,
    },
    flags: { tutorialDone: false },
    settings: { sensitivity: 1, volume: 0.8, music: 0.6, showFps: false },
    lastSeen: 0,           // ms timestamp of the last save write (offline earnings)
    padsBuilt: [],         // build-site pads bought (indices into LAYOUT.pads with a cost)
    skills: {},            // Machine Workshop: machine type → [skill node ids] (bought with gem points)
    mine: { vent: 0, light: 0, rail: 0, dust: 0 },   // Mine Services: ventilation, lighting, ore railway levels; dust in the air 0..1
    idle: { awaySec: 0, shards: 0, gold: 0, ore: 0, reports: 0 },
    cat: { purr: 0, cd: 0, pets: 0 },
    holiday: { lastGift: '', gifts: 0 },
    townsfolk: { fed: 0, buns: 0, pebbleCd: 0, pebbles: 0 },   // Mabel's buns (Well Fed s left) + the kids' lucky pebbles
    stations: {},           // beta: { [stationId]: { built: true, level, at } } — commissioned at Larry's Build Board
    stationBuild: null,     // the build Larry's crew is on: { id, start, until } (ms timestamps — it finishes while you're away)
    fishing: { caught: {}, best: {}, total: 0 },   // Glimmer Pond: catches per kind, biggest (cm), total
    charms: { owned: [], worn: null },   // pickaxe charms bought in the Machine Workshop (CHARMS) + the one worn
    journal: { counts: {}, claimed: {}, seen: {} }, // Mining Journal milestones (src/ui/journal.js)
    decor: { owned: {} },
    rank: { level: 1, xp: 0, total: 0 },          // Miner Rank (kept through a New Vein)
    rebirth: { stars: 0, count: 0, history: [] }, // New Vein: Vein Stars earned (permanent bonuses)
    run: { start: 0, gold: 0, layers: 0, cores: 0 }, // this vein: gold earned, layers / cores broken (Vein Stars)                    // Mine Decor pieces bought (src/world/decor.js)     // the winter tree's daily gift (real local date)        // Biscuit the mine cat: purr buff seconds left, cooldown, times petted
  };
}

/** Merge a loaded object onto a fresh state so missing keys get defaults. */
function hydrate(raw) {
  const s = freshState();
  if (!raw || typeof raw !== 'object') return s;
  for (const k of Object.keys(s)) {
    if (raw[k] === undefined) continue;
    if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && raw[k] && typeof raw[k] === 'object') {
      s[k] = { ...s[k], ...raw[k] };
    } else {
      s[k] = raw[k];
    }
  }
  // sanity
  if (!Array.isArray(s.equipped)) s.equipped = new Array(EQUIP_SLOTS).fill(null);
  while (s.equipped.length < EQUIP_SLOTS) s.equipped.push(null);
  const uids = new Set(s.cards.map((c) => c.uid));
  s.equipped = s.equipped.map((u) => (u != null && uids.has(u) ? u : null));
  if (!['intact', 'broken', 'opened'].includes(s.rock.phase)) s.rock.phase = 'intact';
  if (!(s.seed > 0)) s.seed = (Math.random() * 2 ** 31) >>> 0;
  const L = layerDef(s.rock.tier, s.rock.layer);
  // keep the HP the layer started with (it may be capped — see layerStartHp); with no machine yet, cap it now
  const startHp = layerStartHp(s, L);
  s.rock.maxHp = s.rock.maxHp > 0 && s.rock.maxHp <= L.hp ? Math.min(s.rock.maxHp, s.machines?.length ? L.hp : startHp) : startHp;
  if (!(s.rock.hp >= 0) || s.rock.hp > s.rock.maxHp) s.rock.hp = s.rock.maxHp;
  if (s.rock.phase === 'broken' && !s.chest) s.rock.phase = 'intact', s.rock.hp = s.rock.maxHp;
  s.version = SAVE_VERSION;
  return s;
}

export function createSaveSystem(state, events) {
  let dirty = false;
  let timer = null;
  let disabled = false;

  function writeNow() {
    if (disabled) return;
    try {
      state.lastSeen = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      dirty = false;
    } catch (err) {
      console.warn('[save] failed', err);
    }
  }

  const api = {
    /** Mark state changed; it will be written within ~400ms. */
    save() {
      dirty = true;
      if (timer) return;
      timer = setTimeout(() => { timer = null; writeNow(); }, 400);
    },
    saveNow() { if (timer) { clearTimeout(timer); timer = null; } writeNow(); },
    /** Returns true if a save existed. Mutates `state` in place. */
    load() {
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { raw = null; }
      const next = hydrate(raw);
      for (const k of Object.keys(state)) delete state[k];
      Object.assign(state, next);
      syncBonuses(state);   // station levels, Vein Stars, Miner Rank → live economy multipliers
      return !!raw;
    },
    hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } },
    /** Stop writing for good (another save is being installed and the page is about to reload). */
    suspend() { disabled = true; if (timer) { clearTimeout(timer); timer = null; } },
    /** Wipe the save and reload the page. */
    reset() {
      disabled = true;
      try { localStorage.removeItem(SAVE_KEY); } catch {}
      events?.emit('save:reset', {});
      location.reload();
    },
    get dirty() { return dirty; },
  };

  // periodic + unload saves
  setInterval(() => { if (dirty) writeNow(); }, 5000);
  window.addEventListener('beforeunload', () => { if (!disabled) writeNow(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !disabled) writeNow(); });
  return api;
}

export function createState() {
  return freshState();
}
