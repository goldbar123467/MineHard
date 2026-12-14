// BEDROCK VAULT — shared balance data and layout constants.
// OWNER: lead. Every module reads from here; nobody hard-codes balance numbers elsewhere.

export const SAVE_KEY = 'bedrock-vault-save-v1';
export const SAVE_VERSION = 1;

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
  pads: [                  // 4 machine pads around the rock, radius ~7.2 from its axis
    { x: 5.5, z: 4.65 },
    { x: 5.5, z: -4.65 },
    { x: -5.5, z: -4.65 },
    { x: -5.5, z: 4.65 },
  ],
  padRadius: 1.15,
};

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
export const TIER_HP_MULT = 5;

export const LAYERS = [
  {
    key: 'shale', name: 'Shale Crust', hp: 120, radius: 5.0, height: 7.2,
    colors: { rock: '#6b6660', rockDark: '#3a3632', vein: '#d9822b', glow: '#ff9a3c' },
    mineral: 'Copper',
    shardsPerHp: 1.2, breakShards: 80, chestGold: 20,
    drops: { common: 70, rare: 28, epic: 2, legendary: 0 },
  },
  {
    key: 'granite', name: 'Cobalt Granite', hp: 900, radius: 4.7, height: 6.8,
    colors: { rock: '#5d6470', rockDark: '#2e333c', vein: '#2f7bff', glow: '#5aa2ff' },
    mineral: 'Cobalt',
    shardsPerHp: 0.3, breakShards: 100, chestGold: 140,
    drops: { common: 58, rare: 36, epic: 6, legendary: 0 },
  },
  {
    key: 'basalt', name: 'Emerald Basalt', hp: 3500, radius: 4.4, height: 6.4,
    colors: { rock: '#3c4240', rockDark: '#1c201f', vein: '#1fd17a', glow: '#4dffa6' },
    mineral: 'Emerald',
    shardsPerHp: 0.12, breakShards: 200, chestGold: 330,
    drops: { common: 42, rare: 43, epic: 15, legendary: 0 },
  },
  {
    key: 'core', name: 'Crystal Core', hp: 12000, radius: 4.0, height: 6.0,
    colors: { rock: '#4a3a66', rockDark: '#22183a', vein: '#d46bff', glow: '#ff9cf5' },
    mineral: 'Aether Crystal',
    shardsPerHp: 0.035, breakShards: 400, chestGold: 500,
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
    hp: Math.round(base.hp * mult),
    shardsPerHp: base.shardsPerHp * R.shards,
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
    text: (v) => `Installed auto-miners cycle ${pct(v.machineSpeed)} faster.`,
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
    text: (v) => `Auto-miners deal +${pct(v.machineDamage)} damage.`,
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
    text: (v) => `Swings and auto-miners both deal +${pct(v.damageMult)} damage.`,
  },
  heart_of_vault: {
    name: 'Heart of the Vault', rarity: 'legendary', glyph: '❖', coreOnly: true,
    tagline: 'Pulled from the crystal core itself.',
    levels: [
      { damageMult: 2.0, machineSpeed: 1.4, weakSpots: 1, weakMult: 3 },
      { damageMult: 2.6, machineSpeed: 1.7, weakSpots: 1, weakMult: 4 },
      { damageMult: 3.5, machineSpeed: 2.0, weakSpots: 2, weakMult: 5 },
    ],
    text: (v) => `+${pct(v.damageMult)} swing damage, auto-miners ${pct(v.machineSpeed)} faster, ${v.weakSpots} extra weak spot${v.weakSpots > 1 ? 's' : ''} (×${v.weakMult}).`,
  },
};

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** The first chest is fixed: one immediately useful card, and resale value that makes the first machine a real choice. */
export const FIRST_CHEST = {
  cards: [{ id: 'heavy_head', level: 1 }, { id: 'fault_finder', level: 1 }, { id: 'overclock', level: 1 }],
  gold: 20,
};

export function cardDef(id) { return CARDS[id]; }
export function cardRarity(id) { return RARITIES[CARDS[id].rarity]; }
/** Text for a card at a level (1-based). */
export function cardText(id, level) { const d = CARDS[id]; return d.text(d.levels[level - 1]); }
/** Gold received when selling this card instance. */
export function cardSellValue(card) {
  return Math.round(cardRarity(card.id).value * LEVEL_VALUE_MULT[card.level - 1]);
}
/** Shards to go from card.level to card.level + 1, or null at max. */
export function cardUpgradeCost(card) {
  if (card.level >= MAX_CARD_LEVEL) return null;
  return cardRarity(card.id).upgradeCost[card.level - 1];
}

// ---------------------------------------------------------------------------
// Machines (auto-miners). Each placed machine strikes the rock every `cycle`
// seconds for `damage`. Overclock divides the cycle; Foreman multiplies damage.
// ---------------------------------------------------------------------------
export const MACHINES = {
  piston: {
    name: 'Piston Hammer', glyph: '⛏', cost: 60, unlockDepth: 0,
    blurb: 'A steam-driven ram that slams the rock on a steady beat.',
    levels: [{ damage: 14, cycle: 2.2 }, { damage: 22, cycle: 2.0 }, { damage: 36, cycle: 1.7 }],
    upgradeCost: [60, 140],
  },
  drill: {
    name: 'Core Drill', glyph: '⟴', cost: 120, unlockDepth: 1,
    blurb: 'A spinning bit that grinds constantly into the stone.',
    levels: [{ damage: 4, cycle: 0.3 }, { damage: 6, cycle: 0.27 }, { damage: 9, cycle: 0.25 }],
    upgradeCost: [120, 260],
  },
  laser: {
    name: 'Laser Cutter', glyph: '⌁', cost: 350, unlockDepth: 3,
    blurb: 'A focused beam that slices through anything, continuously.',
    levels: [{ damage: 3, cycle: 0.12 }, { damage: 5, cycle: 0.11 }, { damage: 8, cycle: 0.1 }],
    upgradeCost: [350, 700],
  },
};
export const MACHINE_ORDER = ['piston', 'drill', 'laser'];
export const MAX_MACHINE_LEVEL = 3;

export function machineStats(type, level) {
  const l = MACHINES[type].levels[level - 1];
  return { damage: l.damage, cycle: l.cycle, dps: l.damage / l.cycle };
}
export function machineUpgradeCost(machine) {
  if (machine.level >= MAX_MACHINE_LEVEL) return null;
  return MACHINES[machine.type].upgradeCost[machine.level - 1];
}
/** Has the player dug deep enough to buy this machine? */
export function machineUnlocked(type, state) {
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
};
/** Tunnel mouths in the mine's cavern wall (angle from +z, degrees; the mouth faces the cave center). */
export const TUNNELS = [
  { id: 'tunnel-arena', to: 'arena', angle: 180, label: 'The Deep', blurb: 'Monster rounds' },
  { id: 'tunnel-factory', to: 'factory', angle: 112, label: 'Polishing Works', blurb: 'Polish raw gems' },
  { id: 'tunnel-market', to: 'market', angle: -112, label: 'Gem Market', blurb: 'Sell gems to traders' },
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
  quartz:     { name: 'Quartz', rarity: 'common', color: '#e9e4dc', cut: 'round', raw: 6, polished: 22, polishTime: 20, polishCost: 20 },
  amber:      { name: 'Amber', rarity: 'common', color: '#ffb02e', cut: 'oval', raw: 7, polished: 25, polishTime: 20, polishCost: 20 },
  amethyst:   { name: 'Amethyst', rarity: 'rare', color: '#a45cff', cut: 'pear', raw: 18, polished: 65, polishTime: 40, polishCost: 50 },
  topaz:      { name: 'Topaz', rarity: 'rare', color: '#ffcf3a', cut: 'emerald', raw: 18, polished: 65, polishTime: 40, polishCost: 50 },
  aquamarine: { name: 'Aquamarine', rarity: 'rare', color: '#5ee0ff', cut: 'oval', raw: 20, polished: 70, polishTime: 40, polishCost: 50 },
  ruby:       { name: 'Ruby', rarity: 'epic', color: '#ff2d4a', cut: 'round', raw: 45, polished: 170, polishTime: 75, polishCost: 120 },
  sapphire:   { name: 'Sapphire', rarity: 'epic', color: '#2f6bff', cut: 'marquise', raw: 45, polished: 170, polishTime: 75, polishCost: 120 },
  emerald:    { name: 'Emerald', rarity: 'epic', color: '#1fd17a', cut: 'emerald', raw: 45, polished: 170, polishTime: 75, polishCost: 120 },
  diamond:    { name: 'Diamond', rarity: 'legendary', color: '#eafcff', cut: 'round', raw: 120, polished: 480, polishTime: 120, polishCost: 300 },
  starstone:  { name: 'Starstone', rarity: 'legendary', color: '#ff9cf5', cut: 'pear', raw: 130, polished: 520, polishTime: 120, polishCost: 300 },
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
  crawler: { name: 'Cave Crawler', hp: 22, damage: 6, speed: 3.4, attackRange: 1.3, attackCooldown: 0.9, radius: 0.45, gold: 3, shards: 4, fromRound: 1 },
  brute:   { name: 'Rock Brute', hp: 90, damage: 16, speed: 1.7, attackRange: 1.9, attackCooldown: 1.6, radius: 0.8, gold: 10, shards: 12, fromRound: 3 },
  wraith:  { name: 'Shaft Wraith', hp: 45, damage: 10, speed: 2.6, attackRange: 1.6, attackCooldown: 1.1, radius: 0.55, gold: 7, shards: 8, fromRound: 5, floats: true },
};
export const ARENA = {
  playerHp: 100,
  regenDelay: 4, regenPerSec: 4,
  roundBreak: 6,                         // seconds between rounds
  count: (round) => 4 + round * 2,       // monsters per round
  maxAlive: { low: 8, medium: 12, high: 16 },
  hpScale: (round) => 1 + 0.12 * (round - 1),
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
/** Extra chest contents on top of the 3 cards. Rarer rocks (ROCK_RARITY luck) improve item odds + gem rarity. */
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
