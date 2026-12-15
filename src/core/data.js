// BEDROCK VAULT — shared balance data and layout constants.
// OWNER: lead. Every module reads from here; nobody hard-codes balance numbers elsewhere.

import { MORE_CARDS } from './cardCatalog.js';

// The beta (v2) starts everyone fresh: a new key, so older saves are simply not read (and Save File refuses them).
export const SAVE_KEY = 'bedrock-vault-beta-1';
export const SAVE_VERSION = 2;

// ---------------------------------------------------------------------------
// Layout (world units = meters). Rock sits at the origin, player spawns at +z
// looking toward -z.
// ---------------------------------------------------------------------------
export const LAYOUT = {
  caveRadius: 16,          // circular cavern floor radius (walls beyond)
  walkRadius: 14.6,        // player center may not go beyond this
  ceilingHeight: 11,
  spawn: { x: 0, z: 11.5, yaw: 0, pitch: -0.08 }, // yaw 0 = looking toward -z
  rockCenter: { x: 0, y: 0, z: 0 },
  chestPos: { x: 0, y: 0, z: 2.6 },     // where the chest sits once the rock splits
  forge: { x: 10.2, z: 8.6, facing: -2.27 },  // facing = rotation.y so the front faces the rock
  shop: { x: -10.2, z: 8.6, facing: 2.27 },
  fuser: { x: 6.6, z: 10.6, facing: -2.585 },  // Card Fuser, between the spawn point and the forge
  workshop: { x: -6.6, z: 10.6, facing: 2.585 }, // Machine Workshop bench, between the spawn point and the Sell Counter
  buildBoard: { x: -2.9, z: 10.3, facing: 2.42 },   // Larry's Build Board (src/world/buildBoard.js): every station is commissioned here
  pond: { x: -12.8, z: 0, facing: Math.PI / 2 },    // Glimmer Pond (src/world/fishing.js): west wall, opposite the Ore Lift; the jetty faces the rock
  pads: [                  // machine pads around the rock, radius ~7.2 from its axis
    { x: 5.5, z: 4.65 },                                   // pad 1 comes with the Machine Workshop (beta)
    // build sites (beta: every other pad is built — stakes in the ground, E to build it once you can afford it)
    { x: 5.5, z: -4.65, cost: 150, unlockDepth: 0 },
    { x: -5.5, z: -4.65, cost: 400, unlockDepth: 1 },
    { x: -5.5, z: 4.65, cost: 700, unlockDepth: 1 },
    { x: 7.3, z: 0, cost: 1200, unlockDepth: 2 },
    { x: -7.3, z: 0, cost: 2400, unlockDepth: 2 },
    // behind the rock, either side of the path to The Deep (r 7.2 like the rest, so every machine still reaches)
    { x: 2.81, z: -6.63, cost: 5000, unlockDepth: 4 },
    { x: -2.81, z: -6.63, cost: 12000, unlockDepth: 6 },
  ],
  padRadius: 1.15,
};

/** Biscuit, the mine cat (src/world/cat.js): walks a ring of radius `ring` m around the rock at `speed` m/s; a pet
 *  after the cooldown starts a purr that adds `shardMult` to ore shards for `duration` s. */
/** Biscuit's wardrobe (Sell Counter → Decor): tiny Blender hats that sit on her head. */
/** STATIONS (beta, docs/COZY_TYCOON_REWORK.md §3.5): you start with nothing but the rock, Larry and his Build Board.
 *  Every station is commissioned there: pay its cost, Larry's crew builds it (real seconds, keeps going while you're
 *  away; one build at a time), and it appears where its construction site stood. Each one's materials come from the
 *  stations before it (shards → gold → ore money → gems → reputation).
 *    cost  { shards, gold, gems: { rarity, n } }   time  build seconds   needs  stations built first
 *    depth rock depth reached (0 = first layer)    rep   reputation level (Undertown)   gates  interact ids it unlocks
 *    site  where its construction site stands ({ layout } key or { x, z, facing }) + scale   optional  a side station */
export const STATIONS = [
  { id: 'shop', name: 'Sell Counter', glyph: '◎', blurb: 'Sell spare cards and gear for gold — the first coins of your mine.',
    cost: { shards: 40 }, time: 20, needs: [], gates: ['shop'], site: { layout: 'shop', scale: 1.25 } },
  { id: 'forge', name: 'Forge', glyph: '⚒', blurb: 'Turn ore shards into card levels.',
    cost: { shards: 150, gold: 30 }, time: 60, needs: ['shop'], gates: ['forge'], site: { layout: 'forge', scale: 1.25 } },
  { id: 'workshop', name: 'Machine Workshop', glyph: '⚙', blurb: 'Machines that mine for you: buy them, level them, tier them up. Comes with your first machine pad.',
    cost: { shards: 300, gold: 80 }, time: 90, needs: ['forge'], gates: ['workshop', 'pad-0'], site: { layout: 'workshop', scale: 1.0 } },
  { id: 'oreLift', name: 'Ore Lift', glyph: '⛓', blurb: 'A bucket elevator that carries your machines\' ore up to Undertown. Until it\'s built, the ore just piles up and goes nowhere.',
    cost: { gold: 400, shards: 200 }, time: 120, needs: ['workshop'], depth: 1, gates: ['ore-elevator'], site: { x: 14.05, z: 0, facing: -Math.PI / 2, scale: 1.0 } },
  { id: 'fuser', name: 'Card Fuser', glyph: '✦', blurb: 'Three cards of a rarity in, one of the next rarity out.',
    cost: { gold: 250, shards: 500 }, time: 90, needs: ['forge'], depth: 1, gates: ['fuser'], site: { layout: 'fuser', scale: 1.0 } },
  { id: 'polish', name: 'Polishing Works', glyph: '◇', blurb: 'Clear the rubble from the tunnel to the old Polishing Works: polished gems are worth 3 gem points.',
    cost: { gold: 600, shards: 400 }, time: 120, needs: ['workshop'], depth: 1, gates: ['tunnel-factory'], site: { tunnel: 'tunnel-factory' } },
  { id: 'market', name: 'Gem Market', glyph: '◆', blurb: 'Clear the tunnel to the Gem Market: three traders who pay well for gems.',
    cost: { gold: 1000, shards: 600 }, time: 150, needs: ['polish'], depth: 2, gates: ['tunnel-market'], site: { tunnel: 'tunnel-market' } },
  { id: 'town', name: 'Undertown', glyph: '⌂', blurb: 'Clear the tunnel to Undertown: the Ore Depot buys your ore, and the town opens up.',
    cost: { gold: 1500, shards: 800 }, time: 180, needs: ['oreLift'], depth: 2, gates: ['tunnel-undertown'], site: { tunnel: 'tunnel-undertown' } },
  { id: 'crew', name: 'Crew Quarters', glyph: '☺', blurb: 'Restore the Bunkhouse and the Hiring Hall: hire crew with Crew Tickets.',
    cost: { gold: 3000 }, time: 240, needs: ['town'], rep: 2, gates: ['hiring-hall', 'gacha-machine', 'bunkhouse'], site: { town: 'hall' } },
  { id: 'office', name: 'Company Office', glyph: '✎', blurb: 'Restore the Company Office: contracts, the ledger and your reputation.',
    cost: { gold: 4000 }, time: 240, needs: ['town'], rep: 3, gates: ['business-office'], site: { town: 'office' } },
  { id: 'vault', name: 'Gem Vault', glyph: '❖', blurb: 'Restore the Gem Vault: every gem you own on display.',
    cost: { gold: 2500, gems: { rarity: 'rare', n: 3 } }, time: 240, needs: ['town', 'market'], gates: ['gem-vault'], site: { town: 'vault' } },
  { id: 'deep', name: 'The Deep', glyph: '⚔', blurb: 'An optional side station: clear the tunnel to The Deep, where monsters come in rounds.',
    cost: { gold: 8000, shards: 3000 }, time: 300, needs: ['town'], depth: 4, gates: ['tunnel-arena'], site: { tunnel: 'tunnel-arena' }, optional: true },
];
export const STATION_BY_ID = Object.fromEntries(STATIONS.map((s) => [s.id, s]));
/** Which station unlocks an interact id (null = always usable). */
export const GATED_BY = Object.fromEntries(STATIONS.flatMap((s) => s.gates.map((g) => [g, s.id])));
export function stationBuilt(state, id) { return !!state?.stations?.[id]?.built; }
export function stationLevel(state, id) { const r = state?.stations?.[id]; return r?.built ? Math.max(1, r.level || 1) : 0; }

/** STATION LEVELS (beta phase 5): Larry's crew can raise these stations to level 2 and 3 from the Build Board.
 *  vals[level-1] is the station's effect at that level; ups[k] is the cost/time of reaching level k+2. */
export const STATION_UPS = {
  shop:     { perk: 'sell',      vals: [1, 1.2, 1.45],  text: (v) => `cards sell for +${Math.round((v - 1) * 100)}% gold`,
    ups: [{ cost: { gold: 900, shards: 700 }, time: 120 }, { cost: { gold: 6000, shards: 4000 }, time: 300 }] },
  forge:    { perk: 'forgeCost', vals: [1, 0.85, 0.7],  text: (v) => `card upgrades cost ${Math.round((1 - v) * 100)}% fewer shards`,
    ups: [{ cost: { gold: 1100, shards: 900 }, time: 120 }, { cost: { gold: 7000, shards: 4500 }, time: 300 }] },
  workshop: { perk: 'machine',   vals: [1, 1.08, 1.18], text: (v) => `every machine +${Math.round((v - 1) * 100)}% damage`,
    ups: [{ cost: { gold: 2200, shards: 1600 }, time: 180 }, { cost: { gold: 11000, shards: 6500 }, time: 420 }] },
  oreLift:  { perk: 'lift',      vals: [1, 1.6, 2.5],   text: (v) => `the Mine Lift holds ×${v} ore`,
    ups: [{ cost: { gold: 1600, shards: 900 }, time: 150 }, { cost: { gold: 7500, shards: 3500 }, time: 360 }] },
  polish:   { perk: 'polish',    vals: [1, 0.75, 0.55], text: (v) => `polishing takes ${Math.round((1 - v) * 100)}% less time`,
    ups: [{ cost: { gold: 2600, shards: 1600 }, time: 180 }, { cost: { gold: 9500, shards: 5000 }, time: 400 }] },
  market:   { perk: 'gems',      vals: [1, 1.15, 1.3],  text: (v) => `gems sell for +${Math.round((v - 1) * 100)}% gold`,
    ups: [{ cost: { gold: 3200, shards: 1600 }, time: 180 }, { cost: { gold: 12500, shards: 6000 }, time: 420 }] },
};
export const STATION_MAX_LEVEL = 3;

/** MINER RANK (account level, kept through a New Vein): XP from everything you do. Each rank adds a little to
 *  shards and gold for good. */
export const RANK = {
  xp: { layer: 20, perDepth: 12, core: 300, station: 60, stationUp: 90, machineLevel: 3, tierUp: 40, chest: 6, fish: 4, padBuilt: 30, newVein: 250 },
  need: (r) => Math.round(110 * Math.pow(r, 1.45)),   // XP to go from rank r to r + 1
  perRank: 0.01,                                      // +1% shards and card gold per rank above 1
  maxBonus: 0.6,
  titles: [[1, 'Pebble Picker'], [3, 'Tunnel Rat'], [6, 'Seam Seeker'], [10, 'Vein Chaser'], [15, 'Deep Delver'], [20, 'Core Breaker'], [30, 'Vault Legend'], [45, 'Bedrock Sage']],
};
export function rankTitle(rank) { let t = RANK.titles[0][1]; for (const [r, name] of RANK.titles) if (rank >= r) t = name; return t; }

/** NEW VEIN (rebirth): once you have broken a Crystal Core you can start a fresh vein. You keep your stations, pads,
 *  decor, charms, gear, gems, crew, the journal, the fish log and your Miner Rank, and earn VEIN STARS (permanent):
 *  each star = +10% ore shards, +10% machine damage, +10% card gold. The rock, machines and their levels, gold,
 *  shards and cards start over. */
export const NEW_VEIN = {
  perStar: { shards: 0.1, machine: 0.1, sell: 0.1 },
  goldPerStar: 2500,                     // stars = floor(sqrt(gold earned this vein / 2500)), at least 1
  starsFor: (runGold) => Math.max(1, Math.floor(Math.sqrt(Math.max(0, runGold) / 2500))),
};

/** Live multipliers from station levels, Vein Stars and Miner Rank. syncBonuses(state) recomputes them (on load,
 *  station level-ups, rank-ups and a new vein); the economy helpers below read them. */
export const BONUS = { sell: 1, forgeCost: 1, machine: 1, lift: 1, polish: 1, gems: 1, shards: 1 };
export function syncBonuses(state) {
  const lv = (id) => Math.max(1, Math.min(STATION_MAX_LEVEL, stationLevel(state, id) || 1));
  const up = (id) => STATION_UPS[id].vals[lv(id) - 1];
  const stars = Math.max(0, state?.rebirth?.stars || 0);
  const rank = Math.max(1, state?.rank?.level || 1);
  const rk = Math.min(RANK.maxBonus, (rank - 1) * RANK.perRank);
  BONUS.sell = up('shop') * (1 + stars * NEW_VEIN.perStar.sell) * (1 + rk);
  BONUS.forgeCost = up('forge');
  BONUS.machine = up('workshop') * (1 + stars * NEW_VEIN.perStar.machine);
  BONUS.lift = up('oreLift');
  BONUS.polish = up('polish');
  BONUS.gems = up('market');
  BONUS.shards = (1 + stars * NEW_VEIN.perStar.shards) * (1 + rk);
  return BONUS;
}

/** Glimmer Pond (src/world/fishing.js): what bites. weight = how often (lanternjaw bites more at night), value = gold
 *  at layer 1 (×(1 + 0.25 per layer dug)), size = cm range (bigger pays more), pull = how hard it fights (0..1),
 *  dash = how often it bolts. Model: cave_fish.glb (joint = id). */
export const FISH = {
  glowfin:    { name: 'Glowfin Minnow', rarity: 'common',    weight: 38, value: 30,  size: [9, 15],  pull: 0.25, dash: 0.05, color: '#7ff4ff', blurb: 'Its fins glow so it can find its friends.' },
  pebble:     { name: 'Pebble Carp',    rarity: 'common',    weight: 28, value: 55,  size: [24, 42], pull: 0.45, dash: 0.12, color: '#b9ab96', blurb: 'Eats pebbles. Nobody knows why.' },
  boot:       { name: 'Old Boot',       rarity: 'junk',      weight: 10, value: 6,   size: [26, 31], pull: 0.12, dash: 0.0,  color: '#9a7a5a', blurb: 'Somebody\'s been looking for this.' },
  lanternjaw: { name: 'Lanternjaw',     rarity: 'rare',      weight: 9,  value: 160, size: [18, 34], pull: 0.7,  dash: 0.3,  color: '#ffd25a', blurb: 'Lures little fish with its lamp. Lured you too.', night: 2.2 },
  crystal:    { name: 'Crystal Trout',  rarity: 'rare',      weight: 8,  value: 210, size: [28, 46], pull: 0.65, dash: 0.25, color: '#d8a8ff', blurb: 'Grows gems in its scales, slowly.' },
  koi:        { name: 'Golden Koi',     rarity: 'epic',      weight: 2.5, value: 750, size: [36, 58], pull: 0.9,  dash: 0.4,  color: '#ffc23a', blurb: 'The old miners say it brings a rich seam.' },
};
export const FISH_ORDER = ['glowfin', 'pebble', 'boot', 'lanternjaw', 'crystal', 'koi'];

/** Undertown townsfolk (src/world/townsfolk.js). Mabel sells warm buns (Well Fed: more swing damage for a while);
 *  the mine kids share a lucky pebble now and then when you join their game of tag. */
export const TOWNSFOLK = {
  bun: { cost: 60, perLayer: 25, damageMult: 1.15, duration: 180 },
  pebble: { cooldown: 300, gold: 80, perLayer: 30 },
};
export const CAT_HATS = [
  { id: 'helmet', name: 'Miner’s Hard Hat', glyph: '⛑', cost: 300, model: 'cat_helmet', at: [0, 0.135, 0.045], scale: 0.9, blurb: 'A tiny yellow hard hat with a glowing headlamp. Safety first!' },
  { id: 'flowers', name: 'Flower Crown', glyph: '🌼', cost: 600, model: 'cat_flowers', at: [0, 0.118, 0.05], scale: 1.0, blurb: 'Daisies and buttercups from the Undertown flower boxes.' },
  { id: 'crown', name: 'Little Gold Crown', glyph: '👑', cost: 2500, model: 'cat_crown', at: [0, 0.122, 0.048], scale: 0.95, blurb: 'She runs the place. Everyone knows it.' },
];
export const CAT = { name: 'Biscuit', scale: 1.3, ring: 10.3, speed: 0.75, purr: { shardMult: 0.1, duration: 90, cooldown: 180 } };

/** Mine Decor (src/world/decor.js, Sell Counter → Decor): cozy pieces at fixed spots on the cave's outer ring
 *  (angle in degrees like the tunnels, 0 = behind the spawn; r metres). Every piece owned adds DECOR_COZY to ore shards. */
export const DECOR_COZY = 0.015;
/** Miner's Rest: sit at least `after` s → Well Rested: swing speed +swing for `duration` s. */
export const DECOR_REST = { after: 20, swing: 0.1, duration: 180 };
/** Wishing Fountain: toss `cost` ore shards, once every `cooldown` s, for a small random blessing. */
export const DECOR_WISH = { cost: 25, cooldown: 240 };
export const DECOR = [
  { id: 'bunting', name: 'Bunting', glyph: '🎏', cost: 250, model: 'bunting', blurb: 'Strings of bright pennants across the cave.',
    strings: [[-38, 38, 5.6], [100, 158, 5.1], [-100, -158, 5.1]] },
  { id: 'bench', name: 'Miner’s Rest', glyph: '🪑', cost: 400, model: 'town_bench', collide: 0.7, blurb: 'A bench on the east side to sit and watch the machines work.',
    spots: [{ angle: 70, r: 12.3 }] },
  { id: 'mushrooms', name: 'Glowshroom Patch', glyph: '🍄', cost: 700, model: 'decor_mushrooms', collide: 0.7, blurb: 'A mossy mound of softly glowing cave mushrooms.',
    spots: [{ angle: -70, r: 12.6 }] },
  { id: 'lamps', name: 'Lamplit Path', glyph: '🏮', cost: 1100, model: 'lamp_post', collide: 0.25, blurb: 'Two lamp posts with flower baskets lighting the way to The Deep.',
    spots: [{ angle: 160, r: 12.0, yaw: 0.0 }, { angle: -160, r: 12.0, yaw: Math.PI }] },
  { id: 'crystals', name: 'Crystal Garden', glyph: '💎', cost: 1600, model: 'crystal_cluster', scale: 1.25, collide: 0.45, blurb: 'Three glittering crystal clusters by the Polishing Works tunnel.',
    spots: [{ angle: 125, r: 12.7 }, { angle: 132, r: 13.1, yaw: 1.2 }, { angle: 128, r: 13.6, yaw: 2.4 }] },
  { id: 'fountain', name: 'Wishing Fountain', glyph: '⛲', cost: 2500, model: 'town_fountain', scale: 0.55, collide: 1.4, blurb: 'A little fountain by the Gem Market tunnel. Toss a shard, make a wish.',
    spots: [{ angle: -130, r: 12.0 }] },
];

/** Rich seams (src/rock/richSeam.js): every `every` s of mining (first after `first` s) a gold seam opens on the rock for
 *  `life` s; a pickaxe hit within `radius` m of it pays shards worth `minutes` of the machines' output (at least
 *  `minShards` × (depth + 1)) and a guaranteed raw gem. */
export const SEAM = { first: 70, every: 190, life: 25, radius: 0.55, minutes: 1.5, minShards: 60 };

/** Percussive maintenance: whack a working machine with your pickaxe → it runs faster for a while (per machine). */
export const TUNEUP = { speed: 0.5, duration: 12, cooldown: 40 };

export const PLAYER = {
  eyeHeight: 1.7,
  radius: 0.4,
  walkSpeed: 4.6,
  sprintSpeed: 7.2,
  reach: 3.4,              // max distance from the eye to the rock surface for a swing to land
  baseDamage: 5,           // starting pickaxe — always works, no card needed
  swingInterval: 0.5,      // seconds between swings while holding the mouse
  impactDelay: 0.16,       // seconds from swing start to impact
  interactRange: 3.2,
};

// ---------------------------------------------------------------------------
// Rock layers. One "tier" = these 4 layers ending in the Crystal Core. After
// the core, the next tier repeats the layers with scaled HP and better drops.
// ---------------------------------------------------------------------------
export const VEINS_PER_LAYER = 4; // HP is split into 4 veins; each vein = maxHp / 4
/** Vein shatter triggers on a weak-spot hit when the current vein has at most this share of its HP left. */
export const VEIN_SHATTER_THRESHOLD = 0.5;
export const TIER_HP_MULT = 6;
/** Test pace (?pace=quick in the URL — automated tests only): the rock has a tenth of its HP (shards per HP ×10, so a
 *  layer still pays the same), and Larry's crew builds 20× faster. Players never see this. */
export const PACE_HP = (typeof location !== 'undefined' && /[?&]pace=quick\b/.test(location.search || '')) ? 0.1 : 1;

/** Until the first machine goes on a pad, no rock has more HP than this, so the pickaxe alone can always break it.
 *  Crystal Cores are never capped. A layer keeps the HP it started with: placing a machine mid-layer doesn't raise
 *  it. Once a machine has been placed (stats.firstMachineAt, kept through a New Vein) the cap is gone for good. */
export const NO_MACHINE_HP_CAP = 3000;
/** HP of a layer that starts now (L = layerDef(...)): capped until the first machine is placed. */
export function layerStartHp(state, L) {
  const hadMachine = (state?.machines?.length || 0) > 0 || state?.stats?.firstMachineAt != null;
  return hadMachine || L.isCore ? L.hp : Math.min(L.hp, Math.round(NO_MACHINE_HP_CAP * PACE_HP));
}

export const LAYERS = [
  {
    key: 'shale', name: 'Shale Crust', hp: 120, radius: 5.0, height: 7.2,
    colors: { rock: '#6b6660', rockDark: '#3a3632', vein: '#d9822b', glow: '#ff9a3c' },
    mineral: 'Copper',
    shardsPerHp: 1.2, breakShards: 80, chestGold: 20,
    drops: { common: 70, rare: 28, epic: 2, legendary: 0 },
  },
  {
    key: 'granite', name: 'Cobalt Granite', hp: 7000, radius: 4.7, height: 6.8,
    colors: { rock: '#5d6470', rockDark: '#2e333c', vein: '#2f7bff', glow: '#5aa2ff' },
    mineral: 'Cobalt',
    shardsPerHp: 0.09, breakShards: 150, chestGold: 320,
    drops: { common: 58, rare: 36, epic: 6, legendary: 0 },
  },
  {
    key: 'basalt', name: 'Emerald Basalt', hp: 55000, radius: 4.4, height: 6.4,
    colors: { rock: '#3c4240', rockDark: '#1c201f', vein: '#1fd17a', glow: '#4dffa6' },
    mineral: 'Emerald',
    shardsPerHp: 0.016, breakShards: 300, chestGold: 1500,
    drops: { common: 42, rare: 43, epic: 15, legendary: 0 },
  },
  {
    key: 'core', name: 'Crystal Core', hp: 340000, radius: 4.0, height: 6.0,
    colors: { rock: '#4a3a66', rockDark: '#22183a', vein: '#d46bff', glow: '#ff9cf5' },
    mineral: 'Aether Crystal',
    shardsPerHp: 0.0035, breakShards: 600, chestGold: 2500,
    drops: { common: 25, rare: 45, epic: 30, legendary: 0 },
    isCore: true,
  },
];

// ---------------------------------------------------------------------------
// Rock types. Every rock that rises rolls a random type: the rarer the type, the less often it appears and the
// more it pays (gold, shards, card odds). HP depends only on depth (LAYERS slots), so mining speed is unchanged.
// Slots 1-3 of a tier roll a stone type; the tier's last slot (isCore) rolls a crystal core type.
// The roll is deterministic per save (state.seed → setRunSeed), so a reload shows the same rock.
// ---------------------------------------------------------------------------
export const ROCK_RARITY = {
  common:    { name: 'Common',    color: '#a9b4bf', weight: 62,  gold: 1,   shards: 1,   luck: 0 },
  rare:      { name: 'Rare',      color: '#3fa7ff', weight: 27,  gold: 1.4, shards: 1.3, luck: 1 },
  epic:      { name: 'Epic',      color: '#c061ff', weight: 9,   gold: 2,   shards: 1.7, luck: 2 },
  legendary: { name: 'Legendary', color: '#ffb52e', weight: 2,   gold: 3,   shards: 2.5, luck: 3 },
};

export const ROCK_TYPES = {
  // ---- stone (slots 1-3)
  copper_shale:  { name: 'Copper Shale',   rarity: 'common', style: 'strata',   mineral: 'Copper',      colors: { rock: '#6b6660', rockDark: '#3a3632', vein: '#d9822b', glow: '#ff9a3c' } },
  iron_slate:    { name: 'Iron Slate',     rarity: 'common', style: 'blocky',   mineral: 'Iron',        colors: { rock: '#5c5550', rockDark: '#2a2522', vein: '#c2603a', glow: '#ff7a4a' } },
  tin_basalt:    { name: 'Tin Basalt',     rarity: 'common', style: 'columnar', mineral: 'Tin',         colors: { rock: '#4c4e50', rockDark: '#202224', vein: '#aebdca', glow: '#e2f1ff' } },
  cobalt_granite:{ name: 'Cobalt Granite', rarity: 'rare',   style: 'blocky',   mineral: 'Cobalt',      colors: { rock: '#5d6470', rockDark: '#2e333c', vein: '#2f7bff', glow: '#5aa2ff' } },
  emerald_basalt:{ name: 'Emerald Basalt', rarity: 'rare',   style: 'columnar', mineral: 'Emerald',     colors: { rock: '#3c4240', rockDark: '#1c201f', vein: '#1fd17a', glow: '#4dffa6' } },
  frost_shale:   { name: 'Frost Shale',    rarity: 'rare',   style: 'strata',   mineral: 'Frost Quartz', colors: { rock: '#7a8590', rockDark: '#3a4048', vein: '#7fe6ff', glow: '#b8f6ff' } },
  ruby_magma:    { name: 'Ruby Magmarock', rarity: 'epic',   style: 'columnar', mineral: 'Ruby',        colors: { rock: '#3e2c2a', rockDark: '#1a0f0e', vein: '#ff2d3d', glow: '#ff6a5a' } },
  void_granite:  { name: 'Void Granite',   rarity: 'epic',   style: 'blocky',   mineral: 'Voidstone',   colors: { rock: '#3a3448', rockDark: '#1a1624', vein: '#a64dff', glow: '#c98bff' } },
  gold_lode:     { name: 'Sungold Lode', rarity: 'legendary', style: 'strata', mineral: 'Sun Gold', colors: { rock: '#5a4a32', rockDark: '#2a2014', vein: '#ffc531', glow: '#ffe28a' } },
  // ---- crystal cores (last slot of each tier)
  amethyst_core: { name: 'Amethyst Core',  rarity: 'common',    style: 'crystal', core: true, mineral: 'Aether Amethyst', colors: { rock: '#4a3a66', rockDark: '#22183a', vein: '#d46bff', glow: '#ff9cf5' } },
  sapphire_core: { name: 'Sapphire Core',  rarity: 'rare',      style: 'crystal', core: true, mineral: 'Star Sapphire',   colors: { rock: '#2c3c6a', rockDark: '#101a3a', vein: '#4d8bff', glow: '#a8caff' } },
  ruby_core:     { name: 'Ruby Core',      rarity: 'epic',      style: 'crystal', core: true, mineral: 'Heart Ruby',      colors: { rock: '#5a2030', rockDark: '#2a0c14', vein: '#ff3b5c', glow: '#ffa0b0' } },
  sunstone_core: { name: 'Sunstone Heart', rarity: 'legendary', style: 'crystal', core: true, mineral: 'Sunstone',        colors: { rock: '#6a4a20', rockDark: '#2e1c08', vein: '#ffb52e', glow: '#ffe7a0' } },
};
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];

let RUN_SEED = 1;
/** Set from state.seed after the save loads (main.js). */
export function setRunSeed(seed) { RUN_SEED = (seed >>> 0) || 1; }

function hash01(a, b, c, d) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647 + d * 1274126177) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}
function rawRockType(tier, layerIndex, salt = 0) {
  const isCore = !!LAYERS[layerIndex]?.isCore;
  let r = hash01(RUN_SEED, tier, layerIndex, 17 + salt) * RARITY_ORDER.reduce((a, k) => a + ROCK_RARITY[k].weight, 0);
  let rarity = 'common';
  for (const k of RARITY_ORDER) { if ((r -= ROCK_RARITY[k].weight) <= 0) { rarity = k; break; } }
  const pool = Object.keys(ROCK_TYPES).filter((k) => !!ROCK_TYPES[k].core === isCore && ROCK_TYPES[k].rarity === rarity);
  return pool[Math.floor(hash01(RUN_SEED, tier, layerIndex, 91 + salt) * pool.length)] || (isCore ? 'amethyst_core' : 'copper_shale');
}
/** The rock type key for a slot — never the same type twice in a row. */
export function rockTypeKey(tier, layerIndex) {
  let k = rawRockType(tier, layerIndex);
  const prev = layerIndex > 0 ? rawRockType(tier, layerIndex - 1) : tier > 1 ? rawRockType(tier - 1, LAYERS.length - 1) : null;
  for (let salt = 1; k === prev && salt < 6; salt++) k = rawRockType(tier, layerIndex, salt);
  return k;
}

/** Layer definition for a given tier (1-based) and layer index: depth slot (HP, rewards) + rolled rock type (look, rarity). */
export function layerDef(tier, layerIndex) {
  const base = LAYERS[layerIndex];
  const typeKey = rockTypeKey(tier, layerIndex);
  const type = ROCK_TYPES[typeKey];
  const R = ROCK_RARITY[type.rarity];
  const mult = Math.pow(TIER_HP_MULT, tier - 1);
  // rarer rocks shift card odds toward rare / epic
  const drops = { ...base.drops };
  if (R.luck) {
    drops.common = Math.max(5, drops.common * (1 - 0.18 * R.luck));
    drops.rare = drops.rare * (1 + 0.3 * R.luck);
    drops.epic = drops.epic * (1 + 0.9 * R.luck) + 2 * R.luck;
  }
  return {
    ...base,
    index: layerIndex,
    tier,
    typeKey,
    name: type.name,
    mineral: type.mineral,
    style: type.style,
    colors: type.colors,
    rockRarity: type.rarity,
    rarityName: R.name,
    rarityColor: R.color,
    drops,
    hp: Math.round(base.hp * mult * PACE_HP),
    shardsPerHp: (base.shardsPerHp * R.shards) / PACE_HP,
    chestGold: Math.round(base.chestGold * (1 + 0.8 * (tier - 1)) * R.gold),
    breakShards: Math.round(base.breakShards * (1 + 0.6 * (tier - 1)) * R.shards),
    displayName: tier > 1 ? `${type.name} ${roman(tier)}` : type.name,
  };
}

/** Global depth counter: 0 for the first layer, increments every layer broken. */
export function depthOf(tier, layerIndex) {
  return (tier - 1) * LAYERS.length + layerIndex;
}

export function roman(n) {
  return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || String(n);
}

// ---------------------------------------------------------------------------
// Cards. Each card has 3 levels; each level is a set of modifier values.
// Modifier keys (closed set — combat.js understands exactly these):
//   damageMult    multiply swing damage
//   swingSpeed    multiply swing rate (1.2 = 20% faster)
//   critChance    add chance (0..1) for a crit
//   critMult      crit damage multiplier (max of equipped)
//   weakSpots     add number of glowing weak spots on the rock
//   weakMult      weak-spot damage multiplier (max of equipped)
//   veinShatter   true → a weak-spot hit also shatters a whole vein (maxHp / VEINS_PER_LAYER)
//   echoEvery     every Nth swing hits twice (min of equipped; 0 = off)
//   echoMult      echo hit damage multiplier relative to the swing
//   machineSpeed  multiply auto-miner cycle rate (1.3 = cycles 30% faster)
//   machineDamage multiply auto-miner damage
//   shardMult     multiply ore shards gained from all damage
//   goldMult      multiply chest gold
//   gemChance     add chance (0..1) per pickaxe hit to knock loose a raw gem (total capped at 0.1)
//   chestGems     add raw gems to every vault chest
// ---------------------------------------------------------------------------
export const RARITIES = {
  common:    { name: 'Common',    color: '#a9b4bf', value: 20,  upgradeCost: [200, 600] },
  rare:      { name: 'Rare',      color: '#3fa7ff', value: 45,  upgradeCost: [300, 850] },
  epic:      { name: 'Epic',      color: '#c061ff', value: 110, upgradeCost: [450, 1300] },
  legendary: { name: 'Legendary', color: '#ffb52e', value: 300, upgradeCost: [800, 2200] },
};
export const LEVEL_VALUE_MULT = [1, 1.8, 3]; // sell value multiplier by level 1..3
/** Card Fuser: FUSE_COUNT cards of one rarity → 1 random card of the next rarity. */
export const FUSE_COUNT = 3;
export const FUSE_NEXT = { common: 'rare', rare: 'epic', epic: 'legendary' };
/** Cards a fusion can produce for a rarity (the Fuser can make the core-only legendary too). */
export function fusePool(rarity) { return Object.keys(CARDS).filter((id) => CARDS[id].rarity === rarity); }
export const MAX_CARD_LEVEL = 3;
export const EQUIP_SLOTS = 2;

const pct = (m) => `${Math.round((m - 1) * 100)}%`;

export const CARDS = {
  heavy_head: {
    name: 'Heavy Head', rarity: 'common', glyph: '⚒',
    tagline: 'A denser pick head.',
    levels: [{ damageMult: 1.6 }, { damageMult: 2.2 }, { damageMult: 3.0 }],
    text: (v) => `Every swing deals +${pct(v.damageMult)} damage.`,
  },
  fault_finder: {
    name: 'Fault Finder', rarity: 'rare', glyph: '◎',
    tagline: 'Reads the stress lines in stone.',
    levels: [
      { weakSpots: 1, weakMult: 3 },
      { weakSpots: 2, weakMult: 4 },
      { weakSpots: 3, weakMult: 5, veinShatter: true },
    ],
    text: (v) => `Reveals ${v.weakSpots} glowing weak spot${v.weakSpots > 1 ? 's' : ''}. Weak-spot hits deal ×${v.weakMult} damage${v.veinShatter ? '; on a vein cracked to half, they shatter the entire vein' : ''}.`,
  },
  echo_strike: {
    name: 'Echo Strike', rarity: 'rare', glyph: '≋',
    tagline: 'The stone remembers every blow.',
    levels: [{ echoEvery: 5, echoMult: 1 }, { echoEvery: 4, echoMult: 1 }, { echoEvery: 3, echoMult: 1.5 }],
    text: (v) => `Every ${ordinal(v.echoEvery)} swing hits twice${v.echoMult > 1 ? `; the echo deals +${pct(v.echoMult)}` : ''}.`,
  },
  overclock: {
    name: 'Overclock', rarity: 'common', glyph: '⚙',
    tagline: 'Bypass the governor.',
    levels: [{ machineSpeed: 1.3 }, { machineSpeed: 1.6 }, { machineSpeed: 2.0 }],
    text: (v) => `Machine Part: socket it into a machine type at the Workshop — those machines cycle ${pct(v.machineSpeed)} faster.`,
  },
  quick_grip: {
    name: 'Quick Grip', rarity: 'common', glyph: '✋',
    tagline: 'Chalked hands, faster hands.',
    levels: [{ swingSpeed: 1.2 }, { swingSpeed: 1.4 }, { swingSpeed: 1.65 }],
    text: (v) => `Swing ${pct(v.swingSpeed)} faster.`,
  },
  prospector: {
    name: 'Prospector', rarity: 'common', glyph: '◆',
    tagline: 'Nothing goes to waste.',
    levels: [{ shardMult: 1.5 }, { shardMult: 2.0 }, { shardMult: 3.0 }],
    text: (v) => `+${pct(v.shardMult)} ore shards from all mining.`,
  },
  lucky_strike: {
    name: 'Lucky Strike', rarity: 'rare', glyph: '✦',
    tagline: 'Sometimes the rock just gives.',
    levels: [{ critChance: 0.15, critMult: 2.5 }, { critChance: 0.22, critMult: 3 }, { critChance: 0.3, critMult: 3.5 }],
    text: (v) => `${Math.round(v.critChance * 100)}% chance for a crit that deals ×${v.critMult} damage.`,
  },
  foreman: {
    name: 'Foreman', rarity: 'rare', glyph: '♜',
    tagline: 'Machines work harder when watched.',
    levels: [{ machineDamage: 1.3 }, { machineDamage: 1.6 }, { machineDamage: 2.0 }],
    text: (v) => `Machine Part: socket it into a machine type at the Workshop — those machines deal +${pct(v.machineDamage)} damage.`,
  },
  motherlode: {
    name: 'Motherlode', rarity: 'epic', glyph: '♛',
    tagline: 'Follow the glitter.',
    levels: [{ goldMult: 2, shardMult: 1.25 }, { goldMult: 3, shardMult: 1.5 }, { goldMult: 4, shardMult: 2 }],
    text: (v) => `Chests hold ×${v.goldMult} gold. +${pct(v.shardMult)} ore shards.`,
  },
  shockwave: {
    name: 'Shockwave', rarity: 'epic', glyph: '✺',
    tagline: 'Every hit rings through the rig.',
    levels: [{ damageMult: 1.4, machineDamage: 1.4 }, { damageMult: 1.7, machineDamage: 1.7 }, { damageMult: 2.1, machineDamage: 2.1 }],
    text: (v) => `+${pct(v.damageMult)} swing damage — or, as a Machine Part, +${pct(v.machineDamage)} damage for one machine type.`,
  },
  heart_of_vault: {
    name: 'Heart of the Vault', rarity: 'legendary', glyph: '❖', coreOnly: true,
    tagline: 'Pulled from the crystal core itself.',
    levels: [
      { damageMult: 2.0, machineSpeed: 1.4, weakSpots: 1, weakMult: 3 },
      { damageMult: 2.6, machineSpeed: 1.7, weakSpots: 1, weakMult: 4 },
      { damageMult: 3.5, machineSpeed: 2.0, weakSpots: 2, weakMult: 5 },
    ],
    text: (v) => `+${pct(v.damageMult)} swing damage, ${v.weakSpots} extra weak spot${v.weakSpots > 1 ? 's' : ''} (×${v.weakMult}) — or, as a Machine Part, one machine type ${pct(v.machineSpeed)} faster.`,
  },
};
// …and the rest of the 100-card set (45 common · 30 rare · 20 epic · 5 legendary): src/core/cardCatalog.js
Object.assign(CARDS, MORE_CARDS);

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** The first chest is fixed: one immediately useful card (cards come one per chest). */
export const FIRST_CHEST = {
  cards: [{ id: 'heavy_head', level: 1 }],
  gold: 20,
};

export function cardDef(id) { return CARDS[id]; }
export function cardRarity(id) { return RARITIES[CARDS[id].rarity]; }
/** Text for a card at a level (1-based). */
export function cardText(id, level) { const d = CARDS[id]; return d.text(d.levels[level - 1]); }
/** Gold received when selling this card instance. */
export function cardSellValue(card) {
  return Math.round(cardRarity(card.id).value * LEVEL_VALUE_MULT[card.level - 1] * BONUS.sell);   // Sell Counter level, Vein Stars, rank
}
/** Shards to go from card.level to card.level + 1, or null at max. */
export function cardUpgradeCost(card) {
  if (card.level >= MAX_CARD_LEVEL) return null;
  return Math.round(cardRarity(card.id).upgradeCost[card.level - 1] * BONUS.forgeCost);   // Forge level
}

// ---------------------------------------------------------------------------
// Machines (auto-miners). Each placed machine strikes the rock every `cycle`
// seconds for `damage`. Overclock divides the cycle; Foreman multiplies damage.
// ---------------------------------------------------------------------------
export const MACHINES = {
  piston: {
    name: 'Piston Hammer', glyph: '⛏', cost: 60, unlockDepth: 0,
    blurb: 'A steam-driven ram that slams the rock on a steady beat.',
    levels: [{ damage: 14, cycle: 2.2 }, { damage: 22, cycle: 2.0 }, { damage: 36, cycle: 1.7 }, { damage: 52, cycle: 1.55 }, { damage: 72, cycle: 1.4 }],
    upgradeCost: [60, 140, 480, 1250],
  },
  drill: {
    name: 'Core Drill', glyph: '⟴', cost: 120, unlockDepth: 1,
    blurb: 'A spinning bit that grinds constantly into the stone.',
    levels: [{ damage: 4, cycle: 0.3 }, { damage: 6, cycle: 0.27 }, { damage: 9, cycle: 0.25 }, { damage: 13, cycle: 0.23 }, { damage: 18, cycle: 0.21 }],
    upgradeCost: [120, 260, 800, 2000],
  },
  laser: {
    name: 'Laser Cutter', glyph: '⌁', cost: 350, unlockDepth: 3,
    blurb: 'A focused beam that slices through anything, continuously.',
    levels: [{ damage: 3, cycle: 0.12 }, { damage: 5, cycle: 0.11 }, { damage: 8, cycle: 0.1 }, { damage: 12, cycle: 0.095 }, { damage: 17, cycle: 0.09 }],
    upgradeCost: [350, 700, 2000, 4800],
  },
  // ---- specialists: each does something besides raw damage (see machinePerk)
  magnet: {
    name: 'Lodestone Crane', glyph: '⊍', cost: 2600, unlockDepth: 5,
    blurb: 'A little slewing crane with a big electromagnet. It tugs loose ore off the rock and drops it in its bin — every machine sends more ore up the Mine Lift while it works.',
    levels: [{ damage: 15, cycle: 3.0, ore: 0.15 }, { damage: 22, cycle: 2.8, ore: 0.22 }, { damage: 30, cycle: 2.6, ore: 0.3 }, { damage: 38, cycle: 2.4, ore: 0.4 }, { damage: 46, cycle: 2.2, ore: 0.5 }],
    upgradeCost: [2000, 4200, 8500, 15000],
  },
  blaster: {
    name: 'Blast Rig', glyph: '✸', cost: 3000, unlockDepth: 6,
    blurb: 'A mine cart of dynamite with a plunger detonator. It wires a charge to the rock and — BOOM. One huge blast every few seconds (and a lot of dust).',
    levels: [{ damage: 340, cycle: 7.5 }, { damage: 480, cycle: 7.1 }, { damage: 680, cycle: 6.8 }, { damage: 950, cycle: 6.5 }, { damage: 1300, cycle: 6.2 }],
    upgradeCost: [2400, 5000, 10000, 18000],
  },
  crusher: {
    name: 'Rock Crusher', glyph: '⚒', cost: 900, unlockDepth: 2,
    blurb: 'A cam-driven trip hammer. Slow, crushing blows — and every blow knocks loose triple ore for the Mine Lift.',
    oreMult: 3,
    levels: [{ damage: 60, cycle: 3.2 }, { damage: 90, cycle: 3.0 }, { damage: 135, cycle: 2.8 }, { damage: 190, cycle: 2.6 }, { damage: 260, cycle: 2.4 }],
    upgradeCost: [700, 1500, 3200, 6800],
  },
  sifter: {
    name: 'Gem Sifter', glyph: '◈', cost: 1400, unlockDepth: 4,
    blurb: 'A shaking sieve table that sorts the rubble at the rock\'s foot. Barely dents the stone — but it finds raw gems.',
    levels: [{ damage: 8, cycle: 2.5, gem: 0.06 }, { damage: 11, cycle: 2.4, gem: 0.08 }, { damage: 15, cycle: 2.3, gem: 0.1 }, { damage: 20, cycle: 2.2, gem: 0.13 }, { damage: 26, cycle: 2.0, gem: 0.16 }],
    upgradeCost: [1100, 2400, 5000, 9500],
  },
  resonator: {
    name: 'Sonic Resonator', glyph: '♒', cost: 2200, unlockDepth: 5,
    blurb: 'A giant brass tuning fork. Its hum shakes the whole rock loose: every other machine hits harder while it sings.',
    levels: [{ damage: 20, cycle: 1.6, aura: 0.1 }, { damage: 28, cycle: 1.5, aura: 0.14 }, { damage: 38, cycle: 1.4, aura: 0.18 }, { damage: 50, cycle: 1.3, aura: 0.23 }, { damage: 65, cycle: 1.2, aura: 0.3 }],
    upgradeCost: [1800, 3600, 7000, 13000],
  },
};
export const MACHINE_ORDER = ['piston', 'drill', 'laser', 'crusher', 'sifter', 'resonator', 'magnet', 'blaster'];
// ---------------------------------------------------------------------------
// Machine Workshop: a skill tree per machine type, paid with GEM POINTS of a rarity (a raw gem = 1 point, a polished
// gem = 3). Three branches of three tiers (a tier needs the one above it) + a Mastery capstone (any two tier-3s).
// ---------------------------------------------------------------------------
export const GEM_POINTS = { raw: 1, polished: 3 };
export const SKILL_BRANCHES = [
  { id: 'power', name: 'Power', glyph: '⚡', color: '#ff9a5a' },
  { id: 'tempo', name: 'Tempo', glyph: '⏱', color: '#7fd4ff' },
  { id: 'yield', name: 'Yield', glyph: '◆', color: '#ffd25e' },
];
export const SKILL_NODES = {
  power1: { branch: 'power', tier: 1, name: 'Tempered Parts', text: '+10% damage', cost: { rarity: 'common', n: 4 }, damage: 0.10 },
  power2: { branch: 'power', tier: 2, name: 'Heavy Hitter', text: '+15% damage', cost: { rarity: 'rare', n: 3 }, damage: 0.15 },
  power3: { branch: 'power', tier: 3, name: 'Masterwork', text: '+25% damage', cost: { rarity: 'epic', n: 2 }, damage: 0.25 },
  tempo1: { branch: 'tempo', tier: 1, name: 'Oiled Gears', text: '6% faster cycles', cost: { rarity: 'common', n: 4 }, speed: 0.06 },
  tempo2: { branch: 'tempo', tier: 2, name: 'Light Frame', text: '8% faster cycles', cost: { rarity: 'rare', n: 3 }, speed: 0.08 },
  tempo3: { branch: 'tempo', tier: 3, name: 'Clockwork Heart', text: '12% faster cycles', cost: { rarity: 'epic', n: 2 }, speed: 0.12 },
  yield1: { branch: 'yield', tier: 1, name: 'Shard Catcher', text: '+15% ore shards from its hits', cost: { rarity: 'common', n: 4 }, shards: 0.15 },
  yield2: { branch: 'yield', tier: 2, name: 'Ore Scoop', text: '+25% ore for the Mine Lift', cost: { rarity: 'rare', n: 3 }, ore: 0.25 },
  yield3: { branch: 'yield', tier: 3, name: 'Lucky Seams', text: 'strikes can shake loose raw gems', cost: { rarity: 'epic', n: 2 }, gemsPerSec: 0.012 },
};
/** Mastery: one capstone per machine type (legendary). */
export const SKILL_MASTERY = {
  piston:    { name: 'Aftershock', text: 'every blow echoes for +40% damage a moment later', echo: 0.4 },
  drill:     { name: 'Hot Bit', text: '+1.5% damage per second of steady cutting (up to +45%)', heat: 0.015, heatMax: 0.45 },
  laser:     { name: 'Focused Lens', text: '+30% damage', damage: 0.3 },
  crusher:   { name: 'Rock Grinder', text: 'ore ×4 instead of ×3, +15% damage', oreMult: 4, damage: 0.15 },
  sifter:    { name: 'Gemologist', text: 'finds gems 50% more often, and rarer ones', gemMult: 1.5, luck: 1 },
  resonator: { name: 'Perfect Pitch', text: 'its hum is 50% stronger', auraMult: 1.5 },
  magnet:    { name: 'Supercharged Coil', text: 'its pull is 50% stronger (more ore from every machine)', oreAuraMult: 1.5 },
  blaster:   { name: 'Chain Charge', text: 'a second charge goes off right after every blast for +60% damage', echo: 0.6 },
};
export const MASTERY_COST = { rarity: 'legendary', n: 1 };
/** The pickaxe's own skill tree in the Workshop (pseudo-type 'pickaxe'): same node ids / costs / tiers as the machine
 *  trees, its own names and effects (cards/effects.js applies them like an always-on card). */
export const PICK_SKILLS = {
  power1: { name: 'Honed Edge', text: '+10% pickaxe damage', damageMult: 1.10 },
  power2: { name: 'Heavier Head', text: '+15% pickaxe damage', damageMult: 1.15 },
  power3: { name: 'Mountain Breaker', text: '+25% pickaxe damage', damageMult: 1.25 },
  tempo1: { name: 'Leather Grip', text: '6% faster swings', swingSpeed: 1.06 },
  tempo2: { name: 'Balanced Haft', text: '8% faster swings', swingSpeed: 1.08 },
  tempo3: { name: 'Second Wind', text: '12% faster swings', swingSpeed: 1.12 },
  yield1: { name: 'Keen Eye', text: '+15% ore shards from your swings', shardMult: 1.15 },
  yield2: { name: 'Lucky Swing', text: '+5% critical hit chance', critChance: 0.05 },
  yield3: { name: 'Gem Sense', text: 'your hits sometimes knock loose a raw gem (1%)', gemChance: 0.01 },
};
export const PICK_MASTERY = { name: 'Seam Sense', text: 'rich seams open 40% more often and pay double', seamRate: 1 / 0.6, seamPay: 2 };
export const SKILL_TYPES = ['pickaxe', ...['piston', 'drill', 'laser', 'crusher', 'sifter', 'resonator', 'magnet', 'blaster']];
/** Pickaxe charms (Machine Workshop → Pickaxe): bought once with gem points, one worn at a time; it dangles under the
 *  pick head (src/player/pickaxe.js) and gives a small perk while worn. Model: pickaxe_charms.glb (joint = id). */
export const CHARMS = [
  { id: 'horseshoe', name: 'Lucky Horseshoe', text: '+3% critical hit chance', cost: { rarity: 'common', n: 6 }, critChance: 0.03 },
  { id: 'bell', name: "Biscuit's Bell", text: '+8% ore shards from your swings — and it jingles', cost: { rarity: 'common', n: 12 }, shardMult: 1.08 },
  { id: 'lantern', name: 'Firefly Lantern', text: 'rich seams open 25% more often', cost: { rarity: 'rare', n: 5 }, seamRate: 1.25 },
  { id: 'heart', name: 'Crystal Heart', text: 'your hits sometimes knock loose a raw gem (+0.5%)', cost: { rarity: 'rare', n: 10 }, gemChance: 0.005 },
  { id: 'star', name: 'Fallen Star', text: '6% faster swings', cost: { rarity: 'epic', n: 5 }, swingSpeed: 1.06 },
];
export const charmWorn = (state) => CHARMS.find((c) => c.id === state?.charms?.worn) || null;
/** Pickaxe skills learned → { damageMult, swingSpeed, shardMult, critChance, gemChance, mastery } */
export function pickSkillMods(state) {
  const out = { damageMult: 1, swingSpeed: 1, shardMult: 1, critChance: 0, gemChance: 0, seamRate: 1, mastery: null };
  for (const id of state?.skills?.pickaxe || []) {
    if (id === 'mastery') { out.mastery = PICK_MASTERY; continue; }
    const n = PICK_SKILLS[id];
    if (!n) continue;
    out.damageMult *= n.damageMult || 1; out.swingSpeed *= n.swingSpeed || 1; out.shardMult *= n.shardMult || 1;
    out.critChance += n.critChance || 0; out.gemChance += n.gemChance || 0;
  }
  const c = charmWorn(state);   // the worn charm's perk rides along with the pickaxe skills
  if (c) {
    out.swingSpeed *= c.swingSpeed || 1; out.shardMult *= c.shardMult || 1;
    out.critChance += c.critChance || 0; out.gemChance += c.gemChance || 0; out.seamRate = c.seamRate || 1;
  }
  return out;
}
/** Is a skill node unlocked / available? (state.skills[type] = [nodeIds]) */
export function skillOwned(state, type, id) { return !!state?.skills?.[type]?.includes(id); }
export function skillAvailable(state, type, id) {
  if (skillOwned(state, type, id)) return false;
  if (id === 'mastery') return ['power3', 'tempo3', 'yield3'].filter((n) => skillOwned(state, type, n)).length >= 2;
  const node = SKILL_NODES[id];
  if (!node) return false;
  return node.tier === 1 || skillOwned(state, type, `${node.branch}${node.tier - 1}`);
}
export function skillCost(id) { return id === 'mastery' ? MASTERY_COST : SKILL_NODES[id]?.cost; }
/** Summed workshop bonuses for one machine type → { damage, speed, shards, ore, gemsPerSec, mastery } (all additive). */
export function machineSkillMods(state, type) {
  const out = { damage: 0, speed: 0, shards: 0, ore: 0, gemsPerSec: 0, mastery: null };
  for (const id of state?.skills?.[type] || []) {
    if (id === 'mastery') { out.mastery = SKILL_MASTERY[type] || null; continue; }
    const n = SKILL_NODES[id];
    if (!n) continue;
    out.damage += n.damage || 0; out.speed += n.speed || 0; out.shards += n.shards || 0; out.ore += n.ore || 0; out.gemsPerSec += n.gemsPerSec || 0;
  }
  if (out.mastery?.damage) out.damage += out.mastery.damage;
  return out;
}

/** What a machine does besides damage at this level → short text or '' (shop / pad panel / HUD). */
export function machinePerk(type, level = 1) {
  const l = MACHINES[type]?.levels[Math.max(0, Math.min(MACHINES[type].levels.length, level) - 1)];
  if (!l) return '';
  if (type === 'crusher') return `Every blow knocks loose ×${MACHINES.crusher.oreMult} ore for the Mine Lift`;
  if (type === 'sifter') return `${Math.round(l.gem * 100)}% chance per sift to find a raw gem`;
  if (type === 'resonator') return `Hum: the machines next to it +${Math.round(l.aura * SYNERGY.humMult * 100)}% damage`;
  if (type === 'magnet') return `Pull: it and the machines next to it send +${Math.round(l.ore * SYNERGY.pullMult * 100)}% ore up the lift`;
  if (type === 'blaster') return `One ${l.damage.toLocaleString('en-US')}-damage blast every ${l.cycle} s — kicks up a lot of dust`;
  return '';
}
// ---------------------------------------------------------------------------------------------------------------
// MACHINE LEVELS (beta): one level per machine TYPE, 1–50, bought only in the Machine Workshop. Every machine of a
// type shares it ("Piston Lv 23"). Within a stage each level adds +6% damage; every 10th level is a TIER-UP (gold +
// gems + pick a Power / Tempo / Yield perk) that moves the machine to its next STAGE: the next row of MACHINES[t].levels
// (more damage, a faster cycle, a stronger special) and the next set of Blender parts on the model. Level 50 is
// Mastery (1 legendary gem). Gold per level grows ×1.10 (anchored to the old per-stage upgrade costs ×1.6).
//   machine.level on a placed machine = its STAGE (1–5): models and base stats read it; actions keep it in sync.
// ---------------------------------------------------------------------------------------------------------------
export const MACHINE_MAX_LEVEL = 50;
export const MACHINE_STAGES = 5;
export const MAX_MACHINE_LEVEL = MACHINE_STAGES;   // legacy name: the number of model stages
export const MACHINE_LEVEL_STEP = 0.06;            // +6% damage per level inside a stage
export const MACHINE_LEVEL_GROWTH = 1.10;          // gold cost growth per level
export const MACHINE_TIERUPS = {                   // the gem part of a tier-up (level reached → cost)
  10: { rarity: 'common', n: 4 }, 20: { rarity: 'rare', n: 3 }, 30: { rarity: 'epic', n: 2 }, 40: { rarity: 'epic', n: 4 },
  50: { rarity: 'legendary', n: 1 },
};
/** A type's level (1–50). */
export function machineTypeLevel(state, type) { return Math.max(1, Math.min(MACHINE_MAX_LEVEL, Math.floor(state?.machineLevels?.[type] || 1))); }
/** Model / base-stat stage (1–5) for a type level. */
export function machineStage(level) { return 1 + Math.min(MACHINE_STAGES - 1, Math.floor(level / 10)); }
/** Damage multiplier from the levels inside the current stage (1.0 at each tier-up, up to ×1.54; ×1.6 at 50). */
export function machineLevelMult(level) {
  const s = Math.min(MACHINE_STAGES - 1, Math.floor(level / 10));
  const k = s === 0 ? level - 1 : level - 10 * s;
  return 1 + MACHINE_LEVEL_STEP * k;
}
/** What going from `level` to level + 1 costs → { gold, gems, tierUp, mastery, to } or null at the top. */
export function machineLevelCost(type, level) {
  if (!MACHINES[type] || level >= MACHINE_MAX_LEVEL) return null;
  const to = level + 1;
  const gold = Math.max(5, Math.round(MACHINES[type].upgradeCost[0] * 0.118 * MACHINE_LEVEL_GROWTH ** (level - 1)));
  return { gold, gems: MACHINE_TIERUPS[to] || null, tierUp: to % 10 === 0 && to < MACHINE_MAX_LEVEL, mastery: to === MACHINE_MAX_LEVEL, to };
}
/** Total gold to raise a type from `from` to `to` (gold only; tier-up gems not included). */
export function machineLevelGoldTo(type, from, to) {
  let g = 0;
  for (let l = from; l < to; l++) g += machineLevelCost(type, l)?.gold || 0;
  return g;
}
export function machineStats(type, level) {
  const l = MACHINES[type].levels[Math.max(1, Math.min(MACHINE_STAGES, level)) - 1];
  return { damage: l.damage, cycle: l.cycle, dps: l.damage / l.cycle, gem: l.gem || 0, aura: l.aura || 0, ore: l.ore || 0 };
}
/** Base numbers for a machine TYPE at its type level (stage stats × the in-stage level multiplier). */
export function machineTypeStats(type, typeLevel) {
  const st = machineStats(type, machineStage(typeLevel));
  const mult = machineLevelMult(typeLevel);
  return { ...st, damage: st.damage * mult, dps: (st.damage * mult) / st.cycle, levelMult: mult, stage: machineStage(typeLevel) };
}
/** Cards that work ONLY as Machine Parts: every level has nothing but auto-miner keys (Overclock, Foreman, Grease Can…). */
export const PART_ONLY_CARDS = Object.keys(CARDS).filter((id) => CARDS[id].levels.every((l) => Object.keys(l).every((k) => k === 'machineSpeed' || k === 'machineDamage')));
export function cardIsPart(id) { const L = CARDS[id]?.levels?.[0]; return !!L && (L.machineSpeed != null || L.machineDamage != null); }
/** A socketed part's effect on its machine type → { speed, damage } (1 = none). */
export function partEffect(state, type) {
  const uid = state?.machineParts?.[type];
  if (uid == null) return { speed: 1, damage: 1, card: null };
  const card = (state.cards || []).find((c) => c.uid === uid);
  const def = card && CARDS[card.id];
  if (!def) return { speed: 1, damage: 1, card: null };
  const v = def.levels[Math.max(0, Math.min(def.levels.length, card.level) - 1)] || {};
  return { speed: v.machineSpeed || 1, damage: v.machineDamage || 1, card };
}
/** Machine Workshop tier-up perks: rank in each branch = how many tier-ups picked it (state.skills[type] node ids). */
export function machineBranchRank(state, type, branch) { return (state?.skills?.[type] || []).filter((id) => SKILL_NODES[id]?.branch === branch).length; }
/** Is machine pad i usable? The first four always are; build sites (cost > 0) once bought (state.padsBuilt). */
export function padBuilt(i, state) {
  const p = LAYOUT.pads[i];
  return !!p && (!p.cost || (state?.padsBuilt || []).includes(i));
}
/** Can build site i be bought now? → { ok, reason } */
export function padBuildable(i, state) {
  const p = LAYOUT.pads[i];
  if (!p || !p.cost) return { ok: false, reason: 'Not a build site' };
  if (padBuilt(i, state)) return { ok: false, reason: 'Already built' };
  if (depthOf(state.rock.tier, state.rock.layer) < (p.unlockDepth || 0)) return { ok: false, reason: `Unlocks at layer ${(p.unlockDepth || 0) + 1}` };
  if (state.gold < p.cost) return { ok: false, reason: `Need ${p.cost} gold (have ${state.gold})` };
  return { ok: true };
}
// ---------------------------------------------------------------------------------------------------------------
// NEIGHBOUR SYNERGIES (beta phase 4): machines on pads that sit next to each other around the rock help each other.
// "Next to" = the nearest OCCUPIED pad either way round the ring (empty pads are skipped, so building a new pad never
// breaks a link). Sonic Resonators and Lodestone Cranes only reach their two neighbours now, but twice as strongly.
// ---------------------------------------------------------------------------------------------------------------
export const SYNERGY = {
  humMult: 2,     // a Resonator's hum: ×2, neighbours only (it never hums for itself)
  pullMult: 2,    // a Crane's pull: ×2, neighbours' ore only (and its own)
  pairs: [        // `to` gets the bonus when a `from` machine is next door
    { from: 'drill', to: 'crusher', stat: 'damage', amt: 0.25, name: 'Pre-cracked rock', text: '+25% damage' },
    { from: 'crusher', to: 'sifter', stat: 'gem', amt: 0.5, name: 'Fresh gravel', text: 'finds gems 50% more often' },
    { from: 'blaster', to: 'magnet', stat: 'pull', amt: 0.5, name: 'Loose ore', text: 'pull +50%' },
    { from: 'laser', to: 'piston', stat: 'damage', amt: 0.2, name: 'Heat-scored seams', text: '+20% damage' },
    { from: 'piston', to: 'drill', stat: 'speed', amt: 0.15, name: 'Shaken loose', text: '+15% speed' },
    { from: 'resonator', to: 'laser', stat: 'speed', amt: 0.1, name: 'Tuned crystal', text: '+10% speed' },
    { from: 'sifter', to: 'blaster', stat: 'ore', amt: 0.3, name: 'Nothing wasted', text: '+30% ore' },
    { from: 'magnet', to: 'resonator', stat: 'damage', amt: 0.2, name: 'Steady field', text: '+20% damage' },
  ],
};
/** Pad indices in order round the rock (by angle). */
export const PAD_RING = LAYOUT.pads.map((p, i) => ({ i, a: Math.atan2(p.z, p.x) })).sort((a, b) => a.a - b.a).map((o) => o.i);
/** The placed machines next to `m` (nearest occupied pad each way round the ring) → [machine] (0–2, no repeats). */
export function machineNeighbours(state, m) {
  const placed = new Map();
  for (const x of state?.machines || []) if (x && MACHINES[x.type] && LAYOUT.pads[x.pad] && !placed.has(x.pad)) placed.set(x.pad, x);
  const k = PAD_RING.indexOf(m?.pad), n = PAD_RING.length, out = [];
  if (k < 0) return out;
  for (const dir of [-1, 1]) {
    for (let s = 1; s < n; s++) {
      const o = placed.get(PAD_RING[(((k + dir * s) % n) + n) % n]);
      if (!o) continue;
      if (o !== m && !out.includes(o)) out.push(o);
      break;
    }
  }
  return out;
}
/** Every bonus machine `m` gets from its neighbours → { damage, speed, ore, gem, hum, pull, links: [{ uid, pad, type, name, text }] }.
 *  hum: the neighbouring Resonators' damage bonus. pull: the ore bonus from Cranes next door (and m's own pull if a crane). */
export function machineSynergy(state, m) {
  const out = { damage: 0, speed: 0, ore: 0, gem: 0, hum: 0, pull: 0, links: [] };
  if (!m || !MACHINES[m.type]) return out;
  const nb = machineNeighbours(state, m);
  const typeStat = (t) => machineTypeStats(t, machineTypeLevel(state, t));
  const cranePull = (c) => {   // one crane's pull, with its own Loose-ore pairing
    const loose = machineNeighbours(state, c).some((x) => x.type === 'blaster') ? SYNERGY.pairs.find((p) => p.to === 'magnet' && p.stat === 'pull')?.amt || 0 : 0;
    return (typeStat('magnet').ore || 0) * SYNERGY.pullMult * (machineSkillMods(state, 'magnet').mastery?.oreAuraMult || 1) * (1 + loose);
  };
  for (const o of nb) {
    if (o.type === 'resonator' && m.type !== 'resonator') {
      const h = (typeStat('resonator').aura || 0) * SYNERGY.humMult * (machineSkillMods(state, 'resonator').mastery?.auraMult || 1);
      out.hum += h;
      out.links.push({ uid: o.uid, pad: o.pad, type: o.type, name: 'Hum', text: `+${Math.round(h * 100)}% damage` });
    }
    if (o.type === 'magnet') {
      const p = cranePull(o);
      out.pull += p;
      out.links.push({ uid: o.uid, pad: o.pad, type: o.type, name: 'Pull', text: `+${Math.round(p * 100)}% ore` });
    }
    for (const p of SYNERGY.pairs) {
      if (p.to !== m.type || p.from !== o.type) continue;
      if (p.stat === 'pull') continue;            // folded into the crane's pull for its neighbours (below)
      out[p.stat] += p.amt;
      out.links.push({ uid: o.uid, pad: o.pad, type: o.type, name: p.name, text: p.text });
    }
  }
  if (m.type === 'magnet') {                      // a crane pulls its own ore too
    const own = cranePull(m);
    out.pull += own;
    if (nb.some((x) => x.type === 'blaster')) {
      const p = SYNERGY.pairs.find((q) => q.to === 'magnet' && q.stat === 'pull');
      const b = nb.find((x) => x.type === 'blaster');
      out.links.push({ uid: b.uid, pad: b.pad, type: 'blaster', name: p.name, text: p.text });
    }
  }
  return out;
}
/** What placing a `type` machine on pad `pad` would link to → [{ pad, type, name, text, gives }] (for the buy/place previews). */
export function synergyPreview(state, type, pad) {
  const probe = { uid: '__probe', type, pad, level: 1 };
  const ghost = { ...state, machines: [...(state?.machines || []).filter((x) => x.pad !== pad), probe] };
  const res = [];
  for (const o of machineNeighbours(ghost, probe)) {
    const mine = machineSynergy(ghost, probe).links.filter((l) => l.uid === o.uid);
    for (const l of mine) res.push({ pad: o.pad, type: o.type, name: l.name, text: l.text, gives: false });
    for (const l of machineSynergy(ghost, o).links.filter((x) => x.uid === '__probe')) res.push({ pad: o.pad, type: o.type, name: l.name, text: l.text, gives: true });
  }
  return res;
}
/** Short helper text for a type's pairings (Workshop): [{ dir: 'gets'|'gives', other, name, text }]. */
export function synergyPairsFor(type) {
  const out = [];
  for (const p of SYNERGY.pairs) {
    if (p.to === type) out.push({ dir: 'gets', other: p.from, name: p.name, text: p.text });
    if (p.from === type) out.push({ dir: 'gives', other: p.to, name: p.name, text: p.text });
  }
  return out;
}

/** Has the player dug deep enough to buy this machine? */
export function machineUnlocked(type, state) {
  if (type === 'pickaxe') return true;
  return depthOf(state.rock.tier, state.rock.layer) >= MACHINES[type].unlockDepth;
}
export function machineUnlockText(type) {
  const d = MACHINES[type].unlockDepth;
  if (d === 0) return 'Available';
  return LAYERS[d % LAYERS.length].isCore ? 'Unlocks at the Crystal Core' : `Unlocks at layer ${d + 1}`;
}

// ===========================================================================================================
// EXPANSION: rooms off the mine (The Deep monster rounds · Polishing Works · Gem Market), gear (pickaxes +
// weapons with rarities), gems. OWNER: lead. Same rule as above: every number lives here.
// ===========================================================================================================

/** Zones. The mine is the cavern at the origin; each room is a separate area far away (fog + camera far plane
 *  keep them from rendering together). Rooms are rectangles: center (x, z), half-width hw (x), half-depth hd (z).
 *  Every room is entered at its +z side facing -z (yaw 0); its exit tunnel is behind the entry point. */
export const ZONES = {
  mine:    { name: 'The Mine', kind: 'mine', center: { x: 0, z: 0 } },
  arena:   { name: 'The Deep', kind: 'room', center: { x: 0, z: -150 }, hw: 13, hd: 13, ceiling: 8, entry: { x: 0, z: -150 + 10.5, yaw: 0 }, exit: { x: 0, z: -150 + 12.6 } },
  factory: { name: 'Polishing Works', kind: 'room', center: { x: 150, z: 0 }, hw: 10, hd: 8, ceiling: 6.5, entry: { x: 150, z: 6.0, yaw: 0 }, exit: { x: 150, z: 7.6 } },
  market:  { name: 'Gem Market', kind: 'room', center: { x: -150, z: 0 }, hw: 11, hd: 8, ceiling: 7, entry: { x: -150, z: 6.0, yaw: 0 }, exit: { x: -150, z: 7.6 } },
  // Undertown: the company town — a big flat cavern with buildings around a yard where you lay minecart track (TOWN)
  undertown: { name: 'Undertown', kind: 'room', center: { x: 0, z: 170 }, hw: 34, hd: 26, ceiling: 14, entry: { x: 0, z: 170 + 21, yaw: 0 }, exit: { x: 0, z: 170 + 24.4 } },
};
/** Tunnel mouths in the mine's cavern wall (angle from +z, degrees; the mouth faces the cave center). */
export const TUNNELS = [
  { id: 'tunnel-arena', to: 'arena', angle: 180, label: 'The Deep', blurb: 'Monster rounds' },
  { id: 'tunnel-factory', to: 'factory', angle: 112, label: 'Polishing Works', blurb: 'Polish raw gems' },
  { id: 'tunnel-market', to: 'market', angle: -112, label: 'Gem Market', blurb: 'Sell gems to traders' },
  { id: 'tunnel-undertown', to: 'undertown', angle: 0, label: 'Undertown', blurb: 'Town · rails · business' }, // right behind the spawn
];
export const TUNNEL_RADIUS = 14.9; // mouth position radius in the mine (just inside the walkable edge)
export function tunnelPos(t) { const a = (t.angle * Math.PI) / 180; return { x: Math.sin(a) * TUNNEL_RADIUS, z: Math.cos(a) * TUNNEL_RADIUS }; }

// ---------------------------------------------------------------- gear: pickaxes (mining) and weapons (The Deep)
/** Pickaxes merge into the card modifiers like an always-on card (same keys as CARDS levels). iron_pick is the
 *  starter everyone always has (it is not an item). */
export const PICKAXES = {
  iron_pick:      { name: 'Iron Pickaxe', rarity: 'common', starter: true, mods: {}, blurb: 'Your trusty starter.' },
  copper_pick:    { name: 'Copper Pickaxe', rarity: 'common', mods: { damageMult: 1.25 }, blurb: 'A little heavier, a lot shinier.' },
  cobalt_pick:    { name: 'Cobalt Pickaxe', rarity: 'rare', mods: { damageMult: 1.6, swingSpeed: 1.1 }, blurb: 'Light, blue and mean.' },
  ember_pick:     { name: 'Ember Pickaxe', rarity: 'epic', mods: { damageMult: 2.1, critChance: 0.1, critMult: 2.5 }, blurb: 'The head never cools.' },
  sunforged_pick: { name: 'Sunforged Pickaxe', rarity: 'legendary', mods: { damageMult: 2.8, swingSpeed: 1.2, shardMult: 1.25 }, blurb: 'Forged in the light of the Sunstone.' },
};
/** Weapons (used in The Deep). cooldown s · range m · arc degrees (hits every monster inside it) */
export const WEAPONS = {
  rusty_shortsword:     { name: 'Rusty Shortsword', rarity: 'common', damage: 12, cooldown: 0.6, range: 2.4, arc: 70, blurb: 'Better than a pickaxe. Barely.' },
  miner_hatchet:        { name: "Miner's Hatchet", rarity: 'common', damage: 16, cooldown: 0.78, range: 2.2, arc: 60, blurb: 'Chops timber, chops crawlers.' },
  cobalt_blade:         { name: 'Cobalt Blade', rarity: 'rare', damage: 24, cooldown: 0.55, range: 2.6, arc: 80, blurb: 'Quick, cold, precise.' },
  ember_axe:            { name: 'Ember Axe', rarity: 'epic', damage: 42, cooldown: 0.85, range: 2.6, arc: 110, blurb: 'Wide burning arcs.' },
  void_hammer:          { name: 'Void Hammer', rarity: 'epic', damage: 58, cooldown: 1.1, range: 2.4, arc: 90, knockback: 4, blurb: 'Sends brutes flying.' },
  sunforged_greatsword: { name: 'Sunforged Greatsword', rarity: 'legendary', damage: 75, cooldown: 0.8, range: 3.2, arc: 120, blurb: 'The vault’s last secret.' },
};
/** Fighting with no weapon equipped: the pickaxe. */
export const UNARMED = { name: 'Pickaxe', damage: 7, cooldown: 0.5, range: 2.2, arc: 60 };
/** Gold when selling gear, by rarity. */
export const GEAR_SELL = { common: 30, rare: 80, epic: 200, legendary: 500 };

// ---------------------------------------------------------------- gems
/** cut = polished shape (Blender model gem_cut_<cut>). polishTime s · polishCost ore shards. */
export const GEMS = {
  quartz:     { name: 'Quartz', rarity: 'common', color: '#e9e4dc', cut: 'round', raw: 6, polished: 22, polishTime: 20, polishCost: 10 },
  amber:      { name: 'Amber', rarity: 'common', color: '#ffb02e', cut: 'oval', raw: 7, polished: 25, polishTime: 20, polishCost: 10 },
  amethyst:   { name: 'Amethyst', rarity: 'rare', color: '#a45cff', cut: 'pear', raw: 18, polished: 65, polishTime: 40, polishCost: 30 },
  topaz:      { name: 'Topaz', rarity: 'rare', color: '#ffcf3a', cut: 'emerald', raw: 18, polished: 65, polishTime: 40, polishCost: 30 },
  aquamarine: { name: 'Aquamarine', rarity: 'rare', color: '#5ee0ff', cut: 'oval', raw: 20, polished: 70, polishTime: 40, polishCost: 30 },
  ruby:       { name: 'Ruby', rarity: 'epic', color: '#ff2d4a', cut: 'round', raw: 45, polished: 170, polishTime: 75, polishCost: 80 },
  sapphire:   { name: 'Sapphire', rarity: 'epic', color: '#2f6bff', cut: 'marquise', raw: 45, polished: 170, polishTime: 75, polishCost: 80 },
  emerald:    { name: 'Emerald', rarity: 'epic', color: '#1fd17a', cut: 'emerald', raw: 45, polished: 170, polishTime: 75, polishCost: 80 },
  diamond:    { name: 'Diamond', rarity: 'legendary', color: '#eafcff', cut: 'round', raw: 120, polished: 480, polishTime: 120, polishCost: 200 },
  starstone:  { name: 'Starstone', rarity: 'legendary', color: '#ff9cf5', cut: 'pear', raw: 130, polished: 520, polishTime: 120, polishCost: 200 },
};
export const GEM_CUTS = ['round', 'oval', 'pear', 'emerald', 'marquise'];
export function gemsOfRarity(r) { return Object.keys(GEMS).filter((id) => GEMS[id].rarity === r); }

/** Polishing Works: 3 bays (2 open, the 3rd costs gold). Timers run on game time while you play anywhere. */
export const POLISH = { bays: 3, freeBays: 2, bayCost: 250 };

/** Gem Market NPC buyers. */
export const MARKET = {
  npcs: {
    jeweler:   { name: 'Mara the Jeweler', role: 'Buys any gem at the posted price — raw or polished.' },
    collector: { name: 'Old Brann the Collector', role: 'Wants specific gem SETS. Fill one for a big multiplier.' },
    trader:    { name: 'Quill the Trader', role: 'Pays extra for RARITY COMBOS of polished gems.' },
  },
  // the collector always shows 3 set requests; a filled request is replaced by a new one
  collectorRequests: 3,
  collectorSetSize: [2, 4],        // gems per set (polished)
  collectorMult: [2.2, 3.5],       // payout multiplier vs the gems' polished values (bigger sets → higher)
  // the trader's standing rarity combos (polished gems)
  traderCombos: [
    { id: 'same3', name: 'Triple Match', desc: '3 polished gems of the same rarity', kind: 'sameRarity', count: 3, mult: 1.7 },
    { id: 'pair', name: 'Twin Gems', desc: '2 of the same polished gem', kind: 'sameGem', count: 2, mult: 1.5 },
    { id: 'rainbow', name: 'Full Spectrum', desc: 'One polished gem of each rarity (common, rare, epic, legendary)', kind: 'eachRarity', count: 4, mult: 3.2 },
  ],
};

// ---------------------------------------------------------------- The Deep: monster rounds
export const MONSTERS = {
  crawler: { name: 'Cave Crawler', hp: 20, damage: 6, speed: 3.4, attackRange: 1.3, attackCooldown: 0.9, radius: 0.45, gold: 3, shards: 4, fromRound: 1 },
  brute:   { name: 'Rock Brute', hp: 90, damage: 16, speed: 1.7, attackRange: 1.9, attackCooldown: 1.6, radius: 0.8, gold: 10, shards: 12, fromRound: 3 },
  wraith:  { name: 'Shaft Wraith', hp: 45, damage: 10, speed: 2.6, attackRange: 1.6, attackCooldown: 1.1, radius: 0.55, gold: 7, shards: 8, fromRound: 5, floats: true },
};
export const ARENA = {
  playerHp: 100,
  regenDelay: 4, regenPerSec: 4,
  roundBreak: 6,                         // seconds between rounds
  count: (round) => 4 + round * 2,       // monsters per round
  maxAlive: { low: 8, medium: 12, high: 16 },
  hpScale: (round) => 1 + 0.1 * (round - 1),
  damageScale: (round) => 1 + 0.06 * (round - 1),
  mix: (round) => ({ crawler: 1, brute: round >= 3 ? 0.25 + 0.03 * round : 0, wraith: round >= 5 ? 0.2 + 0.02 * round : 0 }),
  roundBonusGold: (round) => 15 * round,
  gemDropChance: 0.08,                   // per kill; rarity weights below
  gemRarity: (round) => ({ common: 70, rare: 24 + round, epic: 5 + round * 0.6, legendary: 0.6 + round * 0.12 }),
  weaponDropEvery: 5,                    // every 5th round cleared drops a weapon (rarity improves with rounds)
  spawnHoles: [[-11, -8], [11, -8], [-11, 4], [11, 4], [-6, -11.5], [6, -11.5]], // relative to the arena center
};
/** Dying in The Deep: respawn in the mine and lose this share of gold and ore shards. */
export const DEATH_PENALTY = { gold: 0.2, shards: 0.2 };

// ---------------------------------------------------------------- chest additions (gems + gear)
/** Extra chest contents on top of the chest's card. Rarer rocks (ROCK_RARITY luck) improve item odds + gem rarity. */
export const CHEST_EXTRAS = {
  gems: { count: [1, 2], bonusPerLuck: 1 },          // raw gems per chest (+1 per rock luck level)
  pickaxeChance: 0.16, weaponChance: 0.22,           // per chest (+0.06 each per luck level)
  itemRarity: { common: 62, rare: 28, epic: 8.5, legendary: 1.5 },
};
/** First chest extras: a weapon so The Deep is playable early, and two raw gems to try the Polishing Works. */
FIRST_CHEST.weapons = ['rusty_shortsword'];
FIRST_CHEST.gems = [{ id: 'quartz', n: 1 }, { id: 'amber', n: 1 }];

export function gearDef(kind, id) { return kind === 'pickaxe' ? PICKAXES[id] : WEAPONS[id]; }
export function gearSellValue(kind, id) { return GEAR_SELL[gearDef(kind, id)?.rarity] ?? 0; }

// ===========================================================================================================
// Round 3 — Undertown (company town), ore business, minecart rails, day cycle, contracts, crew + Hiring Hall
// ===========================================================================================================

// ---------------------------------------------------------------- Undertown layout (grid + buildings + stations)
/** Track is laid on a grid of `cell`-meter cells covering the whole room: cell (c, r) has its center at
 *  local x = -hw + (c + 0.5) * cell, local z = -hd + (r + 0.5) * cell (local = relative to ZONES.undertown.center),
 *  so cell centers sit on ODD local coordinates. Buildings stand around the yard; `pos` = footprint center (local),
 *  `facing` = rotation.y so the model's front (+Z) faces the yard, `size` = footprint (w along the model's X, d along
 *  its Z), `station` = the platform cell in front of the door (local, odd coords) where track connects and carts stop. */
export const TOWN = {
  cell: 2, cols: 34, rows: 26,
  buildings: {
    lift:      { name: 'Mine Lift',      blurb: 'Ore from your machines comes up here',     pos: { x: -25, z: 13 },  facing: Math.PI / 2,  size: { w: 8, d: 7 },  station: { x: -19, z: 13 } },
    depot:     { name: 'Ore Depot',      blurb: 'Store ore and sell it at market price',    pos: { x: 25, z: 13 },   facing: -Math.PI / 2, size: { w: 9, d: 7 },  station: { x: 19, z: 13 } },
    shed:      { name: 'Rail Shed',      blurb: 'Buy track and carts, upgrade carts',      pos: { x: -25, z: -5 },  facing: Math.PI / 2,  size: { w: 9, d: 7 },  station: { x: -19, z: -5 } },
    bunkhouse: { name: 'Bunkhouse',      blurb: 'Your crew: roster and job assignments',   pos: { x: 25, z: -5 },   facing: -Math.PI / 2, size: { w: 9, d: 7 },  station: { x: 19, z: -5 } },
    hall:      { name: 'Hiring Hall',    blurb: 'Crew Capsules — hire new crew',           pos: { x: -16, z: -19 }, facing: 0,            size: { w: 9, d: 7 },  station: { x: -15, z: -13 } },
    vault:     { name: 'Gem Vault',      blurb: 'Every gem you own, on display',           pos: { x: 0, z: -19 },   facing: 0,            size: { w: 10, d: 7 }, station: { x: 1, z: -13 } },
    office:    { name: 'Company Office', blurb: 'Contracts, the ledger and your reputation', pos: { x: 16, z: -19 }, facing: 0,           size: { w: 9, d: 7 },  station: { x: 15, z: -13 } },
  },
  /** extra platform next to the tunnel back to the mine (no building) */
  stations: { tunnel: { name: 'Mine Tunnel', x: 5, z: 19 } },
};
/** Every station: building platforms + extra platforms → { id: { name, x, z } } (local coords). */
export function townStations() {
  const out = {};
  for (const [id, b] of Object.entries(TOWN.buildings)) out[id] = { name: b.name, x: b.station.x, z: b.station.z };
  for (const [id, s] of Object.entries(TOWN.stations)) out[id] = { name: s.name, x: s.x, z: s.z };
  return out;
}
export function townCellCenter(c, r) {
  const Z = ZONES.undertown;
  return { x: Z.center.x - Z.hw + (c + 0.5) * TOWN.cell, z: Z.center.z - Z.hd + (r + 0.5) * TOWN.cell };
}
export function townCellAt(x, z) {
  const Z = ZONES.undertown;
  return { c: Math.floor((x - (Z.center.x - Z.hw)) / TOWN.cell), r: Math.floor((z - (Z.center.z - Z.hd)) / TOWN.cell) };
}
/** Local (relative to the room center) → cell. */
export function townCellOfLocal(lx, lz) { return { c: Math.floor((lx + ZONES.undertown.hw) / TOWN.cell), r: Math.floor((lz + ZONES.undertown.hd) / TOWN.cell) }; }

// ---------------------------------------------------------------- ore (machines produce it; carts haul it; the Depot sells it)
export const ORES = {
  tin:       { name: 'Tin Ore',        color: '#c9c3b5', base: 2 },
  copper:    { name: 'Copper Ore',     color: '#d9822b', base: 3 },
  iron:      { name: 'Iron Ore',       color: '#a8a39c', base: 3 },
  cobalt:    { name: 'Cobalt Ore',     color: '#3f7bff', base: 5 },
  emerald:   { name: 'Emerald Ore',    color: '#2fd17a', base: 6 },
  frost:     { name: 'Frost Quartz',   color: '#9fefff', base: 6 },
  magmite:   { name: 'Magmite',        color: '#ff4a2a', base: 8 },
  voidstone: { name: 'Voidstone',      color: '#8a5cff', base: 9 },
  sungold:   { name: 'Sun Gold',       color: '#ffc83a', base: 13 },
  aether:    { name: 'Aether Crystal', color: '#c99bff', base: 15 },
};
/** Which ore each rock type yields. */
export const ROCK_ORE = {
  copper_shale: 'copper', iron_slate: 'iron', tin_basalt: 'tin', cobalt_granite: 'cobalt', emerald_basalt: 'emerald',
  frost_shale: 'frost', ruby_magma: 'magmite', void_granite: 'voidstone', gold_lode: 'sungold',
  amethyst_core: 'aether', sapphire_core: 'aether', ruby_core: 'aether', sunstone_core: 'aether',
};
export const ORE_ECON = {
  perMachineDamage: 0.03,   // ore units per point of machine damage (goes to the Mine Lift)
  perPlayerDamage: 0.01,    // a little from your own swings too
  storage: {                // capacity by upgrade level, and the gold to reach the next level
    lift: { cap: [200, 400, 800, 1600], cost: [150, 400, 1000] },
    warehouse: { cap: [500, 1000, 2000, 4000], cost: [200, 500, 1200] },
  },
  handHaulKeep: 0.6,        // selling straight from the lift (no cart route): you keep 60%
};
/** Ore prices: price = base × trend × event × saturation. */
export const ORE_MARKET = {
  tick: 20,                 // seconds between price moves
  volatility: 0.07,         // random-walk step
  revert: 0.12,             // pull of the trend back toward 1 per tick
  range: [0.55, 1.8],       // trend clamp
  demand: 250,              // units sold that halve the price (saturation = 1 / (1 + sold / demand))
  recoverPerMin: 0.35,      // share of the saturation that wears off per minute
  history: 36,              // price samples kept per ore (sparkline)
  eventChance: 0.6,         // chance each new day brings a market event
  events: [
    { id: 'boom', name: 'Boom', mult: 1.5, weight: 5, text: '{ore} boom! Prices up 50% today.' },
    { id: 'slump', name: 'Slump', mult: 0.7, weight: 4, text: 'Too much {ore} around — prices down 30% today.' },
    { id: 'rush', name: 'Rush Order', mult: 2.0, weight: 1, text: 'The Guild needs {ore} NOW — double prices today!' },
  ],
};

// ---------------------------------------------------------------- minecart rails (Undertown)
export const RAILS = {
  tileCost: 4,              // gold per track cell; removing refunds it all
  rideSpeed: 9,             // m/s when you ride as a passenger
  cartCost: [150, 250, 400, 650, 1000], // price of your 1st, 2nd, ... haul cart
  maxCarts: (repLevel) => Math.min(5, 1 + Math.floor(repLevel / 2)),
  cart: { speed: 5, capacity: 20, load: 2.0, unload: 2.0 }, // m/s · ore units · seconds
  upgrades: {
    speed: { mult: [1, 1.3, 1.6, 2.0], cost: [120, 300, 700] },
    capacity: { mult: [1, 1.5, 2.2, 3.0], cost: [150, 380, 900] },
  },
  upkeep: 4,                // gold per cart per day
};

// ---------------------------------------------------------------- day cycle, reputation, contracts
/** One in-game day = DAY.length seconds of play (in every zone). The clock shows startHour → endHour. */
export const DAY = { length: 300, startHour: 6, endHour: 22 };
/** Mine Services (Sell Counter → Mine Services): rock dust, ventilation fans and festoon lighting.
 *  Dust in the air: every point of damage adds `perDamage`, the air clears a share of it each second (`clear` + the
 *  fans' `vent.clear[level]`). Above `slowFrom` machines slow down (up to `maxSlow` at full dust). */
export const DUST = { perDamage: 0.00012, clear: 0.05, slowFrom: 0.35, maxSlow: 0.25 };
export const MINE_SERVICES = {
  vent: { name: 'Ventilation', glyph: '🌀', maxLevel: 4, costs: [300, 900, 2400, 6000], clear: [0, 0.04, 0.08, 0.13, 0.2], fresh: 0.02,
    blurb: 'Wall fans pull the rock dust out of the cave — dusty air slows your machines. Fresh air even speeds them up a little.' },
  light: { name: 'Lighting', glyph: '💡', maxLevel: 5, costs: [250, 700, 1800, 4500, 10000], shards: 0.04, boost: 0.06,
    blurb: 'Strings of warm lamps across the cave. Miners see the seams better: more ore shards from every hit.' },
  rail: { name: 'Ore Railway', glyph: '🛤', maxLevel: 3, costs: [1500, 4000, 9000], ore: [0, 0.06, 0.12, 0.18], unlockDepth: 2,
    blurb: 'A ring of track round the rock: little carts collect the machines’ ore and tip it onto a conveyor up to the Mine Lift. Each level adds a cart.' },
};
/** Machines keep working while you're away (page closed or tab hidden): their output for the time away is credited
 *  at `efficiency` up to `capHours`; ore that doesn't fit in the Mine Lift is sold at `overflowRate` × base price. */
export const IDLE = { efficiency: 0.5, capHours: 8, minAwaySec: 60, overflowRate: 0.6, maxGems: 40 };
export const REPUTATION = {
  levels: [0, 40, 120, 250, 450, 700, 1000, 1400, 1900, 2500], // rep needed for level 1..10
  titles: ['Nobody', 'Prospector', 'Foreman', 'Pit Boss', 'Mine Owner', 'Ore Baron', 'Rail Tycoon', 'Guild Master', 'Magnate', 'Legend of the Deep'],
  ticketsPerLevel: 3,
};
export function repLevel(rep) { let l = 1; REPUTATION.levels.forEach((need, i) => { if (rep >= need) l = i + 1; }); return l; }
/** Contract clients (portraits: assets/portraits/<id>.png). `likes` = contract kinds they post. */
export const CLIENTS = {
  mayor_bellwether: { name: 'Mayor Bellwether', blurb: 'Keeps the lamps of Undertown lit.', likes: ['ore', 'layers'] },
  hilda_smith:      { name: 'Hilda the Smith', blurb: 'Needs metal for the forge, always.', likes: ['ore'] },
  quartermaster:    { name: 'The Guild Quartermaster', blurb: 'Pays for proof of courage in The Deep.', likes: ['deep', 'layers'] },
  lady_vex:         { name: 'Lady Vex', blurb: 'Collects only the finest polished gems.', likes: ['gems'] },
  baron_ashcombe:   { name: 'Baron Ashcombe', blurb: 'A railway man. Loves a busy line.', likes: ['haul'] },
  mara:             { name: 'Mara the Jeweler', blurb: 'Your friend from the Gem Market.', likes: ['gems', 'ore'] },
};
/** Contract kinds: ore = deliver N ore from the Depot warehouse · gems = hand over polished gems · deep = reach
 *  round N in The Deep · layers = break N rock layers · haul = deliver N ore by cart within the deadline. */
export const CONTRACTS = {
  offers: 3,                // offers on the board
  maxActive: 3,
  deadlineDays: [2, 3],
  rewardMult: 1.6,          // gold reward vs the market value of what's asked
  rep: { easy: 10, normal: 20, hard: 35 },
  tickets: { easy: 0, normal: 1, hard: 2 },
  failRep: -10,
};

// ---------------------------------------------------------------- crew (hired at the Hiring Hall, assigned in the Bunkhouse)
/** Roles: what a crew member does on the job they're assigned to. */
export const CREW_ROLES = {
  miner:  { name: 'Miner',      icon: '⛏', job: 'pad',     jobName: 'Machine pad',   slots: 4,                    perk: 'more damage from the machine on their pad' },
  hauler: { name: 'Hauler',     icon: '🛒', job: 'cart',    jobName: 'Haul cart',     slots: 'carts',              perk: 'faster carts that carry more' },
  cutter: { name: 'Gem Cutter', icon: '✦', job: 'bay',     jobName: 'Polishing bay', slots: 3,                    perk: 'faster polishing in their bay' },
  clerk:  { name: 'Clerk',      icon: '⚖', job: 'counter', jobName: 'Sales counter', slots: ['depot', 'market'], perk: 'better prices at their counter' },
  guard:  { name: 'Guard',      icon: '🛡', job: 'deep',    jobName: 'The Deep',      slots: 1,                    perk: 'more HP and damage for you in The Deep' },
};
/** perk = base bonus (0.10 = +10%), each extra star adds 20% of base · wage = gold per day while assigned. */
export const CREW_RARITY = {
  common:    { perk: 0.10, wage: 12, dupeGold: 20 },
  rare:      { perk: 0.18, wage: 25, dupeGold: 50 },
  epic:      { perk: 0.30, wage: 50, dupeGold: 150 },
  legendary: { perk: 0.50, wage: 90, dupeGold: 500 },
};
export const CREW_MAX_STARS = 5;
/** The crew pool (portraits: assets/portraits/<id>.png). */
export const CREW = {
  dusty_bram:      { name: 'Dusty Bram',         role: 'miner',  rarity: 'common',    quote: 'Point me at a rock.' },
  tilly_twocarts:  { name: 'Tilly Two-Carts',    role: 'hauler', rarity: 'common',    quote: 'Two carts, no waiting.' },
  fen_chipper:     { name: 'Fen the Chipper',    role: 'cutter', rarity: 'common',    quote: 'Chip, chip, shine!' },
  mossy_pell:      { name: 'Mossy Pell',         role: 'clerk',  rarity: 'common',    quote: 'Every coin counts. Twice.' },
  old_grub:        { name: 'Old Grub',           role: 'guard',  rarity: 'common',    quote: 'I have a very big shovel.' },
  rocco_steelarm:  { name: 'Rocco Steelarm',     role: 'miner',  rarity: 'rare',      quote: 'The rock blinks first.' },
  wren_railwright: { name: 'Wren Railwright',    role: 'hauler', rarity: 'rare',      quote: 'I can hear a loose bolt a mile off.' },
  opal_finch:      { name: 'Opal Finch',         role: 'cutter', rarity: 'rare',      quote: 'Patience makes the sparkle.' },
  ledger_lou:      { name: 'Ledger Lou',         role: 'clerk',  rarity: 'rare',      quote: 'Buy low. Sell to Lady Vex.' },
  brick_hartley:   { name: 'Brick Hartley',      role: 'guard',  rarity: 'rare',      quote: 'Crawlers? Love crawlers.' },
  magda_deepdelver:{ name: 'Magda Deepdelver',   role: 'miner',  rarity: 'epic',      quote: 'Forty years down. Still digging.' },
  cogsworth:       { name: 'Captain Cogsworth',  role: 'hauler', rarity: 'epic',      quote: 'Full steam, full carts!' },
  sable_glint:     { name: 'Sable Glint',        role: 'cutter', rarity: 'epic',      quote: 'Every stone hides a star.' },
  marigold_coin:   { name: 'Marigold Coin',      role: 'clerk',  rarity: 'epic',      quote: 'I never lose a haggle.' },
  ironheart_ida:   { name: 'Ironheart Ida',      role: 'miner',  rarity: 'legendary', quote: 'Stand back. Further.' },
  lantern_twins:   { name: 'The Lantern Twins',  role: 'hauler', rarity: 'legendary', quote: 'One drives, one sings.' },
  saffron_star:    { name: 'Saffron Starcutter', role: 'cutter', rarity: 'legendary', quote: 'I cut the Sunstone. Once.' },
  duke_copperpot:  { name: 'Duke Copperpot',     role: 'clerk',  rarity: 'legendary', quote: 'Name your price. Then double it.' },
  grimsby:         { name: 'Grimsby the Unbroken', role: 'guard', rarity: 'legendary', quote: 'The Deep remembers me.' },
};
/** A crew member's bonus (0.1 = +10%) at `stars` (1..CREW_MAX_STARS). */
export function crewPerk(id, stars = 1) {
  const r = CREW_RARITY[CREW[id]?.rarity]; if (!r) return 0;
  return r.perk * (1 + 0.2 * (Math.max(1, Math.min(CREW_MAX_STARS, stars)) - 1));
}

// ---------------------------------------------------------------- Hiring Hall: Crew Capsules (gacha — in-game currency only)
/** Crew Tickets come from contracts, reputation levels, one free per day, and can be bought for gold here.
 *  Odds are shown in game. Pity: an epic-or-better at least every `epicEvery` pulls; a legendary is guaranteed by
 *  pull `legendaryAt`, and from `softFrom` each pull without one adds `softStep` to the legendary chance. */
export const GACHA = {
  ticketGold: 200,
  tenPullTickets: 10,
  tenPullGoldDiscount: 0.9, // buying 10 tickets at once costs 9×
  odds: { common: 0.60, rare: 0.30, epic: 0.085, legendary: 0.015 },
  pity: { epicEvery: 10, legendaryAt: 60, softFrom: 45, softStep: 0.05 },
  featuredShare: 0.5,       // when the featured banner rolls epic/legendary, it is the featured crew this often
  freeTicketsPerDay: 1,
  freeTicketEvery: 4,        // beta: the free ticket comes every 4th in-game day (≈ 3 an hour instead of 12) — and only once the Crew Quarters are built
  startTickets: 3,          // given by the tutorial when you first visit the Hiring Hall
  banners: {
    standard: { name: 'Standard Capsules', blurb: 'Everyone in the crew pool.' },
    featured: { name: 'Featured Capsules', blurb: 'A new legendary in the spotlight every day.' }, // rotates by day
  },
};
/** The featured banner on a given day: one legendary + two epics (deterministic per save seed + day). */
export function featuredCrew(seed, day) {
  const leg = Object.keys(CREW).filter((k) => CREW[k].rarity === 'legendary');
  const epi = Object.keys(CREW).filter((k) => CREW[k].rarity === 'epic');
  const h = (n) => Math.floor(hash01(seed >>> 0, day, n, 7) * 1e6);
  const L = leg[h(1) % leg.length];
  const e1 = epi[h(2) % epi.length];
  let e2 = epi[h(3) % epi.length]; if (e2 === e1) e2 = epi[(epi.indexOf(e1) + 1) % epi.length];
  return { legendary: L, epics: [e1, e2] };
}

// ---------------------------------------------------------------- gems from cracked ore veins
/** Every vein that cracks off the rock (yours or a machine's) rolls for a raw gem. Mostly the two lowest rarities. */
export const VEIN_GEMS = {
  chance: 0.6,
  rarity: { common: 66, rare: 28, epic: 5, legendary: 1 },
  rockLuckBonus: 0.08,      // + chance per rock-rarity luck level
  breakBonus: 1,            // extra raw gem rolls when the whole layer breaks
};

// ---------------------------------------------------------------- tutorial mentor
export const MENTOR = { id: 'pip', name: 'Foreman Larry', title: 'Your foreman', portrait: 'pip' };
