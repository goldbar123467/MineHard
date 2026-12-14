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
export const TIER_HP_MULT = 8;

export const LAYERS = [
  {
    key: 'shale', name: 'Shale Crust', hp: 120, radius: 5.0, height: 7.2,
    colors: { rock: '#6b6660', rockDark: '#3a3632', vein: '#d9822b', glow: '#ff9a3c' },
    mineral: 'Copper',
    shardsPerHp: 1.2, breakShards: 80, chestGold: 20,
    drops: { common: 70, rare: 28, epic: 2, legendary: 0 },
  },
  {
    key: 'granite', name: 'Cobalt Granite', hp: 2600, radius: 4.7, height: 6.8,
    colors: { rock: '#5d6470', rockDark: '#2e333c', vein: '#2f7bff', glow: '#5aa2ff' },
    mineral: 'Cobalt',
    shardsPerHp: 0.1, breakShards: 100, chestGold: 140,
    drops: { common: 58, rare: 36, epic: 6, legendary: 0 },
  },
  {
    key: 'basalt', name: 'Emerald Basalt', hp: 14000, radius: 4.4, height: 6.4,
    colors: { rock: '#3c4240', rockDark: '#1c201f', vein: '#1fd17a', glow: '#4dffa6' },
    mineral: 'Emerald',
    shardsPerHp: 0.03, breakShards: 200, chestGold: 330,
    drops: { common: 42, rare: 43, epic: 15, legendary: 0 },
  },
  {
    key: 'core', name: 'Crystal Core', hp: 44000, radius: 4.0, height: 6.0,
    colors: { rock: '#4a3a66', rockDark: '#22183a', vein: '#d46bff', glow: '#ff9cf5' },
    mineral: 'Aether Crystal',
    shardsPerHp: 0.01, breakShards: 400, chestGold: 500,
    drops: { common: 25, rare: 45, epic: 30, legendary: 0 },
    isCore: true,
  },
];

/** Layer definition for a given tier (1-based) and layer index, with HP scaled by tier. */
export function layerDef(tier, layerIndex) {
  const base = LAYERS[layerIndex];
  const mult = Math.pow(TIER_HP_MULT, tier - 1);
  return {
    ...base,
    index: layerIndex,
    tier,
    hp: Math.round(base.hp * mult),
    chestGold: Math.round(base.chestGold * (1 + 0.8 * (tier - 1))),
    breakShards: Math.round(base.breakShards * (1 + 0.6 * (tier - 1))),
    displayName: tier > 1 ? `${base.name} ${roman(tier)}` : base.name,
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
  return `Unlocks at ${LAYERS[d % LAYERS.length].name}`;
}
