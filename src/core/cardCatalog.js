// BEDROCK VAULT — the card catalog beyond the original eleven (data.js CARDS merges these in).
// 100 cards in all: 45 common · 30 rare · 20 epic · 5 legendary. Every card has 3 levels; text is written from the
// numbers by cardAutoText (so a balance change can never leave a card saying the wrong thing).
//
// Entry: [id, name, rarity, glyph, tagline, levels]
// Modifier keys: see data.js (Cards). Two keys are new with the 100-card set:
//   gemChance   + chance per pickaxe hit to knock loose a raw gem (adds; capped at 10% in total)
//   chestGems   + raw gems in every vault chest (adds)
// Cards whose every level has only machineSpeed / machineDamage are Machine Parts (socketed per machine type in the
// Machine Workshop). Cards that have both kinds work in your own slots for the player stats, or as a part.
// Image prompts for each card live in scripts/card-scenes.mjs (npm run card-prompts → assets/cards/PROMPTS.md).

const pct = (m) => `${Math.round((m - 1) * 100)}%`;
const num = (n) => String(Math.round(n * 100) / 100);
const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

/** Card text from one level's numbers. */
export function cardAutoText(v) {
  const p = [];
  if (v.damageMult) p.push(`+${pct(v.damageMult)} swing damage`);
  if (v.swingSpeed) p.push(`swing ${pct(v.swingSpeed)} faster`);
  if (v.critChance) p.push(`${Math.round(v.critChance * 100)}% crit chance${v.critMult ? ` (crits ×${num(v.critMult)})` : ''}`);
  if (v.weakSpots) p.push(`${v.weakSpots} glowing weak spot${v.weakSpots > 1 ? 's' : ''}${v.weakMult ? ` (weak hits ×${num(v.weakMult)})` : ''}`);
  else if (v.weakMult) p.push(`weak-spot hits ×${num(v.weakMult)}`);
  if (v.veinShatter) p.push('a weak-spot hit on a half-cracked vein shatters the whole vein');
  if (v.echoEvery) p.push(`every ${ord(v.echoEvery)} swing hits twice${v.echoMult > 1 ? ` (echo +${pct(v.echoMult)})` : ''}`);
  if (v.shardMult) p.push(`+${pct(v.shardMult)} ore shards`);
  if (v.goldMult) p.push(`×${num(v.goldMult)} chest gold`);
  if (v.gemChance) p.push(`${num(v.gemChance * 100)}% chance per hit to knock loose a raw gem`);
  if (v.chestGems) p.push(`+${v.chestGems} raw gem${v.chestGems > 1 ? 's' : ''} in every chest`);
  const m = [];
  if (v.machineSpeed) m.push(`cycle ${pct(v.machineSpeed)} faster`);
  if (v.machineDamage) m.push(`deal +${pct(v.machineDamage)} damage`);
  const join = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!p.length) return `Machine Part: socket it into a machine type at the Workshop — those machines ${join(m)}.`;
  if (!m.length) return `${cap(join(p))}.`;
  return `${cap(join(p))} — or, as a Machine Part, one machine type ${join(m)}.`;
}

/* eslint-disable max-len */
const LIST = [
  // ------------------------------------------------------------------------------------------------ common (41 new)
  ['iron_knuckles', 'Iron Knuckles', 'common', '✊', 'Knuckles wrapped, ready to work.', [{ damageMult: 1.3 }, { damageMult: 1.55 }, { damageMult: 1.9 }]],
  ['whetstone', 'Whetstone', 'common', '◭', 'Ten strokes a side, every morning.', [{ damageMult: 1.2, critChance: 0.04, critMult: 2 }, { damageMult: 1.4, critChance: 0.06, critMult: 2 }, { damageMult: 1.7, critChance: 0.08, critMult: 2.2 }]],
  ['steel_toecaps', 'Steel Toecaps', 'common', '▰', 'Plant your feet. Swing from the hips.', [{ damageMult: 1.15, swingSpeed: 1.08 }, { damageMult: 1.3, swingSpeed: 1.15 }, { damageMult: 1.5, swingSpeed: 1.25 }]],
  ['hearty_breakfast', 'Hearty Breakfast', 'common', '☕', 'Eggs, beans and a mug of something hot.', [{ swingSpeed: 1.15 }, { swingSpeed: 1.3 }, { swingSpeed: 1.5 }]],
  ['chalk_bag', 'Chalk Bag', 'common', '◌', 'Dry hands never slip.', [{ swingSpeed: 1.12, critChance: 0.03, critMult: 2 }, { swingSpeed: 1.25, critChance: 0.05, critMult: 2 }, { swingSpeed: 1.4, critChance: 0.07, critMult: 2.2 }]],
  ['work_song', 'Work Song', 'common', '♪', 'Hum it low, swing on the beat.', [{ swingSpeed: 1.1, echoEvery: 8, echoMult: 1 }, { swingSpeed: 1.2, echoEvery: 7, echoMult: 1 }, { swingSpeed: 1.35, echoEvery: 6, echoMult: 1 }]],
  ['lucky_pebble', 'Lucky Pebble', 'common', '●', 'Worn smooth by a hundred thumbs.', [{ critChance: 0.08, critMult: 2 }, { critChance: 0.12, critMult: 2.2 }, { critChance: 0.16, critMult: 2.5 }]],
  ['four_leaf_moss', 'Four-Leaf Moss', 'common', '☘', 'It only grows where the luck runs deep.', [{ critChance: 0.06, critMult: 2, shardMult: 1.1 }, { critChance: 0.1, critMult: 2, shardMult: 1.2 }, { critChance: 0.14, critMult: 2.2, shardMult: 1.3 }]],
  ['listening_cup', 'Listening Cup', 'common', '◔', 'Press it to the stone. Hear where it\'s hollow.', [{ weakSpots: 1, weakMult: 2 }, { weakSpots: 1, weakMult: 2.5 }, { weakSpots: 1, weakMult: 3 }]],
  ['chalk_line', 'Chalk Line', 'common', '┆', 'Snap a line, strike along it.', [{ weakSpots: 1, weakMult: 1.8 }, { weakSpots: 1, weakMult: 2.2 }, { weakSpots: 2, weakMult: 2.6 }]],
  ['tin_bell', 'Tin Bell', 'common', '♫', 'Ring once, the rock rings back.', [{ echoEvery: 7, echoMult: 1 }, { echoEvery: 6, echoMult: 1 }, { echoEvery: 5, echoMult: 1 }]],
  ['ore_sack', 'Ore Sack', 'common', '◒', 'Room for one more shard. Always.', [{ shardMult: 1.3 }, { shardMult: 1.6 }, { shardMult: 2.0 }]],
  ['sieve_pan', 'Sieve Pan', 'common', '◍', 'Shake, swirl, and see what sparkles.', [{ shardMult: 1.2, gemChance: 0.005 }, { shardMult: 1.45, gemChance: 0.008 }, { shardMult: 1.8, gemChance: 0.01 }]],
  ['copper_lantern', 'Copper Lantern', 'common', '☼', 'More light, fewer shards left behind.', [{ shardMult: 1.25 }, { shardMult: 1.5 }, { shardMult: 1.85 }]],
  ['tin_coin_box', 'Tin Coin Box', 'common', '▣', 'Rattles nicely when it\'s full.', [{ goldMult: 1.3 }, { goldMult: 1.6 }, { goldMult: 2.0 }]],
  ['tally_board', 'Tally Board', 'common', '☷', 'Count every coin, waste no shard.', [{ goldMult: 1.2, shardMult: 1.1 }, { goldMult: 1.45, shardMult: 1.15 }, { goldMult: 1.8, shardMult: 1.25 }]],
  ['coin_purse', 'Coin Purse', 'common', '◉', 'Stitched tight. Nothing falls out.', [{ goldMult: 1.4 }, { goldMult: 1.75 }, { goldMult: 2.2 }]],
  ['grease_can', 'Grease Can', 'common', '⛽', 'A dab on every joint.', [{ machineSpeed: 1.15 }, { machineSpeed: 1.3 }, { machineSpeed: 1.5 }]],
  ['spare_bolts', 'Spare Bolts', 'common', '⚙', 'Tighter frame, harder hits.', [{ machineDamage: 1.15 }, { machineDamage: 1.3 }, { machineDamage: 1.5 }]],
  ['oil_rag', 'Oily Rag', 'common', '≈', 'Wipe it down, it runs sweeter.', [{ machineSpeed: 1.1, machineDamage: 1.05 }, { machineSpeed: 1.2, machineDamage: 1.1 }, { machineSpeed: 1.35, machineDamage: 1.2 }]],
  ['drive_belt', 'Fresh Drive Belt', 'common', '∞', 'No slipping, no squealing.', [{ machineSpeed: 1.2 }, { machineSpeed: 1.35 }, { machineSpeed: 1.55 }]],
  ['torque_wrench', 'Torque Wrench', 'common', '⚒', 'Every bolt to spec — and a quarter turn more.', [{ machineDamage: 1.2 }, { machineDamage: 1.35 }, { machineDamage: 1.6 }]],
  ['gem_loupe', 'Gem Loupe', 'common', '⊙', 'Tiny lens, big finds.', [{ gemChance: 0.01 }, { gemChance: 0.015 }, { gemChance: 0.02 }]],
  ['magpie_feather', 'Magpie Feather', 'common', '⟋', 'Magpies always know where the shiny things are.', [{ gemChance: 0.006, goldMult: 1.1 }, { gemChance: 0.01, goldMult: 1.2 }, { gemChance: 0.014, goldMult: 1.3 }]],
  ['map_scrap', 'Map Scrap', 'common', '⌖', 'Half a map is still half a treasure.', [{ chestGems: 1, goldMult: 1.1 }, { chestGems: 1, goldMult: 1.2 }, { chestGems: 2, goldMult: 1.35 }]],
  ['gem_pouch', 'Gem Pouch', 'common', '◈', 'Velvet-lined, never empty for long.', [{ chestGems: 1 }, { chestGems: 2 }, { chestGems: 3 }]],
  ['warm_mittens', 'Warm Mittens', 'common', '✋', 'Knitted by someone who cares.', [{ swingSpeed: 1.1, damageMult: 1.1 }, { swingSpeed: 1.2, damageMult: 1.2 }, { swingSpeed: 1.3, damageMult: 1.3 }]],
  ['cocoa_thermos', 'Thermos of Cocoa', 'common', '♨', 'Still warm three layers down.', [{ swingSpeed: 1.18 }, { swingSpeed: 1.35 }, { swingSpeed: 1.55 }]],
  ['cat_whisker', 'Cat Whisker', 'common', '≀', 'Biscuit left it on the bench. Surely it\'s lucky.', [{ critChance: 0.05, critMult: 2, gemChance: 0.004 }, { critChance: 0.08, critMult: 2, gemChance: 0.007 }, { critChance: 0.12, critMult: 2.2, gemChance: 0.01 }]],
  ['tin_whistle', 'Tin Whistle', 'common', '♩', 'One sharp note and the stone answers.', [{ echoEvery: 6, echoMult: 1 }, { echoEvery: 5, echoMult: 1 }, { echoEvery: 5, echoMult: 1.2 }]],
  ['sturdy_boots', 'Sturdy Boots', 'common', '▙', 'Good boots, long shifts.', [{ shardMult: 1.15, swingSpeed: 1.05 }, { shardMult: 1.3, swingSpeed: 1.1 }, { shardMult: 1.5, swingSpeed: 1.15 }]],
  ['pocket_compass', 'Pocket Compass', 'common', '✣', 'The needle dips toward the weak seams.', [{ weakSpots: 1, weakMult: 1.5, critChance: 0.02, critMult: 2 }, { weakSpots: 1, weakMult: 2, critChance: 0.04, critMult: 2 }, { weakSpots: 1, weakMult: 2.5, critChance: 0.06, critMult: 2 }]],
  ['dented_hard_hat', 'Dented Hard Hat', 'common', '◓', 'Every dent is a story.', [{ damageMult: 1.2, shardMult: 1.05 }, { damageMult: 1.4, shardMult: 1.1 }, { damageMult: 1.65, shardMult: 1.15 }]],
  ['rope_coil', 'Rope Coil', 'common', '◎', 'Tie it down, haul it up, keep it moving.', [{ machineDamage: 1.1, machineSpeed: 1.1 }, { machineDamage: 1.2, machineSpeed: 1.15 }, { machineDamage: 1.35, machineSpeed: 1.25 }]],
  ['candle_stub', 'Candle Stub', 'common', '♠', 'A little light goes a long way.', [{ shardMult: 1.15, critChance: 0.03, critMult: 2 }, { shardMult: 1.35, critChance: 0.05, critMult: 2 }, { shardMult: 1.6, critChance: 0.07, critMult: 2 }]],
  ['lunch_tin', 'Miner\'s Lunch Tin', 'common', '▤', 'Pasty on the left, pie on the right.', [{ swingSpeed: 1.12, shardMult: 1.05 }, { swingSpeed: 1.25, shardMult: 1.1 }, { swingSpeed: 1.42, shardMult: 1.15 }]],
  ['glowworm_jar', 'Glowworm Jar', 'common', '✧', 'Borrowed from the ceiling. They don\'t mind.', [{ shardMult: 1.2, gemChance: 0.004 }, { shardMult: 1.4, gemChance: 0.007 }, { shardMult: 1.7, gemChance: 0.01 }]],
  ['flint_striker', 'Flint Striker', 'common', '⚡', 'Strike it right and sparks fly.', [{ critChance: 0.07, critMult: 2.2 }, { critChance: 0.11, critMult: 2.4 }, { critChance: 0.15, critMult: 2.6 }]],
  ['ore_bucket', 'Ore Bucket', 'common', '⊔', 'Fill it up, tip it out, do it again.', [{ goldMult: 1.25 }, { goldMult: 1.5 }, { goldMult: 1.8 }]],
  ['bent_nail', 'Bent Horseshoe Nail', 'common', '⌐', 'Found it in the dark. Kept it for luck.', [{ critChance: 0.05, critMult: 2, damageMult: 1.1 }, { critChance: 0.08, critMult: 2, damageMult: 1.15 }, { critChance: 0.11, critMult: 2.2, damageMult: 1.2 }]],
  ['dowsing_twig', 'Dowsing Twig', 'common', '⑂', 'It twitches over the good stuff.', [{ weakSpots: 1, weakMult: 1.6, gemChance: 0.004 }, { weakSpots: 1, weakMult: 2, gemChance: 0.006 }, { weakSpots: 1, weakMult: 2.4, gemChance: 0.008 }]],

  // -------------------------------------------------------------------------------------------------- rare (26 new)
  ['tungsten_tip', 'Tungsten Tip', 'rare', '▲', 'Harder than the stone it bites.', [{ damageMult: 1.6 }, { damageMult: 2.0 }, { damageMult: 2.5 }]],
  ['balanced_haft', 'Balanced Haft', 'rare', '⟊', 'The swing finishes itself.', [{ damageMult: 1.3, swingSpeed: 1.15 }, { damageMult: 1.5, swingSpeed: 1.25 }, { damageMult: 1.8, swingSpeed: 1.4 }]],
  ['second_wind', 'Second Wind', 'rare', '≋', 'Just when your arms ache, they don\'t.', [{ swingSpeed: 1.3 }, { swingSpeed: 1.5 }, { swingSpeed: 1.8 }]],
  ['cobalt_edge', 'Cobalt Edge', 'rare', '◆', 'Blue-steel bite with a lucky streak.', [{ damageMult: 1.4, critChance: 0.06, critMult: 2.2 }, { damageMult: 1.7, critChance: 0.09, critMult: 2.5 }, { damageMult: 2.1, critChance: 0.12, critMult: 2.8 }]],
  ['seismograph', 'Seismograph', 'rare', '〰', 'Every tremor drawn in ink.', [{ weakSpots: 1, weakMult: 2.5 }, { weakSpots: 2, weakMult: 3 }, { weakSpots: 2, weakMult: 3.8 }]],
  ['stress_map', 'Stress Map', 'rare', '▦', 'Where the mountain is tired, it gives.', [{ weakSpots: 2, weakMult: 2 }, { weakSpots: 2, weakMult: 2.5 }, { weakSpots: 3, weakMult: 3 }]],
  ['double_tap', 'Double Tap', 'rare', '⁑', 'Hit it, then hit it again.', [{ echoEvery: 4, echoMult: 1 }, { echoEvery: 4, echoMult: 1.2 }, { echoEvery: 3, echoMult: 1.3 }]],
  ['gamblers_coin', 'Gambler\'s Coin', 'rare', '◐', 'Heads you win. Tails you win bigger.', [{ critChance: 0.12, critMult: 3 }, { critChance: 0.18, critMult: 3.3 }, { critChance: 0.24, critMult: 3.6 }]],
  ['sharp_eye', 'Sharp Eye', 'rare', '◬', 'Spot the seam, split it clean.', [{ critChance: 0.1, critMult: 2.2, weakSpots: 1, weakMult: 2 }, { critChance: 0.14, critMult: 2.4, weakSpots: 1, weakMult: 2.5 }, { critChance: 0.18, critMult: 2.6, weakSpots: 1, weakMult: 3 }]],
  ['pocket_lodestone', 'Pocket Lodestone', 'rare', '⊕', 'Shards just seem to follow you home.', [{ shardMult: 1.6 }, { shardMult: 2.1 }, { shardMult: 2.8 }]],
  ['assay_kit', 'Assay Kit', 'rare', '⚗', 'Test it, weigh it, keep the good bits.', [{ shardMult: 1.4, gemChance: 0.01 }, { shardMult: 1.7, gemChance: 0.015 }, { shardMult: 2.1, gemChance: 0.02 }]],
  ['jewelers_glass', 'Jeweller\'s Glass', 'rare', '◇', 'Mara swears by it.', [{ gemChance: 0.02 }, { gemChance: 0.03 }, { gemChance: 0.04 }]],
  ['collectors_satchel', 'Collector\'s Satchel', 'rare', '▥', 'A pocket for every kind of sparkle.', [{ chestGems: 2, gemChance: 0.005 }, { chestGems: 3, gemChance: 0.008 }, { chestGems: 4, gemChance: 0.01 }]],
  ['golden_ledger', 'Golden Ledger', 'rare', '▧', 'The numbers always add up — upward.', [{ goldMult: 1.8 }, { goldMult: 2.4 }, { goldMult: 3.0 }]],
  ['tip_jar', 'Tip Jar', 'rare', '⊌', 'The townsfolk are generous to hard workers.', [{ goldMult: 1.5, shardMult: 1.15 }, { goldMult: 1.9, shardMult: 1.25 }, { goldMult: 2.4, shardMult: 1.4 }]],
  ['steam_valve', 'Steam Valve', 'rare', '⊛', 'Open it a turn. Then another.', [{ machineSpeed: 1.3 }, { machineSpeed: 1.55 }, { machineSpeed: 1.9 }]],
  ['reinforced_ram', 'Reinforced Ram', 'rare', '▮', 'Banded iron, double-riveted.', [{ machineDamage: 1.35 }, { machineDamage: 1.65 }, { machineDamage: 2.0 }]],
  ['foremans_whistle', 'Foreman\'s Whistle', 'rare', '⊸', 'One blast and the whole rig picks up.', [{ machineSpeed: 1.2, machineDamage: 1.2 }, { machineSpeed: 1.35, machineDamage: 1.35 }, { machineSpeed: 1.55, machineDamage: 1.55 }]],
  ['ignition_coil', 'Ignition Coil', 'rare', '↯', 'A spark that never quite goes out.', [{ swingSpeed: 1.1, machineSpeed: 1.25 }, { swingSpeed: 1.15, machineSpeed: 1.45 }, { swingSpeed: 1.2, machineSpeed: 1.7 }]],
  ['brass_gauge', 'Brass Pressure Gauge', 'rare', '◷', 'Keep the needle in the green — mostly.', [{ damageMult: 1.15, machineDamage: 1.25 }, { damageMult: 1.25, machineDamage: 1.5 }, { damageMult: 1.4, machineDamage: 1.8 }]],
  ['moonstone_lamp', 'Moonstone Lamp', 'rare', '☾', 'Soft blue light that finds every shard.', [{ shardMult: 1.35, critChance: 0.05, critMult: 2 }, { shardMult: 1.6, critChance: 0.07, critMult: 2.2 }, { shardMult: 1.95, critChance: 0.1, critMult: 2.4 }]],
  ['pathfinder_chalk', 'Pathfinder Chalk', 'rare', '✗', 'X marks the weak spot.', [{ weakSpots: 1, weakMult: 3 }, { weakSpots: 1, weakMult: 3.5 }, { weakSpots: 2, weakMult: 4 }]],
  ['deep_breath', 'Deep Breath', 'rare', '◯', 'In through the nose, swing through the stone.', [{ swingSpeed: 1.25, damageMult: 1.1 }, { swingSpeed: 1.4, damageMult: 1.2 }, { swingSpeed: 1.6, damageMult: 1.3 }]],
  ['thunder_mallet', 'Thunder Mallet', 'rare', '⚡', 'The echo hits harder than the blow.', [{ echoEvery: 5, echoMult: 1.3, damageMult: 1.1 }, { echoEvery: 4, echoMult: 1.5, damageMult: 1.15 }, { echoEvery: 4, echoMult: 1.8, damageMult: 1.2 }]],
  ['treasure_sense', 'Treasure Sense', 'rare', '✵', 'A tingle in the fingertips near gold.', [{ goldMult: 1.4, chestGems: 1, gemChance: 0.005 }, { goldMult: 1.7, chestGems: 1, gemChance: 0.008 }, { goldMult: 2.0, chestGems: 2, gemChance: 0.01 }]],
  ['biscuits_blessing', 'Biscuit\'s Blessing', 'rare', '❀', 'A slow blink from the mine cat. You feel lucky.', [{ critChance: 0.08, critMult: 2.2, shardMult: 1.2 }, { critChance: 0.12, critMult: 2.4, shardMult: 1.3 }, { critChance: 0.16, critMult: 2.6, shardMult: 1.45 }]],

  // -------------------------------------------------------------------------------------------------- epic (18 new)
  ['titan_grip', 'Titan Grip', 'epic', '✊', 'Hands like a rockslide.', [{ damageMult: 2.0, swingSpeed: 1.1 }, { damageMult: 2.6, swingSpeed: 1.15 }, { damageMult: 3.4, swingSpeed: 1.2 }]],
  ['avalanche', 'Avalanche', 'epic', '⛰', 'Once it starts, it doesn\'t stop.', [{ damageMult: 1.7, echoEvery: 4, echoMult: 1 }, { damageMult: 2.1, echoEvery: 3, echoMult: 1.2 }, { damageMult: 2.6, echoEvery: 3, echoMult: 1.5 }]],
  ['meteor_head', 'Meteor Head', 'epic', '☄', 'Forged from a star that fell into the mine.', [{ damageMult: 1.8, critChance: 0.08, critMult: 3 }, { damageMult: 2.3, critChance: 0.12, critMult: 3 }, { damageMult: 2.9, critChance: 0.16, critMult: 3.2 }]],
  ['fracture_sight', 'Fracture Sight', 'epic', '✳', 'You see the cracks before they happen.', [{ weakSpots: 2, weakMult: 4 }, { weakSpots: 3, weakMult: 5 }, { weakSpots: 3, weakMult: 6 }]],
  ['fault_whisperer', 'Fault Whisperer', 'epic', '◎', 'The mountain tells you where to strike.', [{ weakSpots: 1, weakMult: 3.5 }, { weakSpots: 2, weakMult: 4.5 }, { weakSpots: 2, weakMult: 5.5, veinShatter: true }]],
  ['storm_tempo', 'Storm Tempo', 'epic', '⚡', 'Swing like rain on a tin roof.', [{ swingSpeed: 1.5 }, { swingSpeed: 1.8 }, { swingSpeed: 2.2 }]],
  ['kings_luck', 'King\'s Luck', 'epic', '♚', 'Fortune bows to you.', [{ critChance: 0.18, critMult: 3.5 }, { critChance: 0.25, critMult: 4 }, { critChance: 0.32, critMult: 4.5 }]],
  ['echo_chamber', 'Echo Chamber', 'epic', '◉', 'Every blow comes back twice as proud.', [{ echoEvery: 3, echoMult: 1.2 }, { echoEvery: 3, echoMult: 1.5 }, { echoEvery: 2, echoMult: 1.5 }]],
  ['crystal_lens', 'Crystal Lens', 'epic', '◈', 'Light bends toward the treasure.', [{ shardMult: 2.0, gemChance: 0.015 }, { shardMult: 2.6, gemChance: 0.02 }, { shardMult: 3.4, gemChance: 0.03 }]],
  ['dragons_hoard', 'Dragon\'s Hoard', 'epic', '♦', 'Nobody asks where it came from.', [{ goldMult: 2.5, chestGems: 2 }, { goldMult: 3.2, chestGems: 3 }, { goldMult: 4.0, chestGems: 4 }]],
  ['gem_rain', 'Gem Rain', 'epic', '✦', 'Sometimes the ceiling sparkles back.', [{ gemChance: 0.03, chestGems: 2 }, { gemChance: 0.045, chestGems: 3 }, { gemChance: 0.06, chestGems: 4 }]],
  ['clockwork_heart', 'Clockwork Heart', 'epic', '❂', 'Tick, tick, faster, faster.', [{ machineSpeed: 1.5 }, { machineSpeed: 1.8 }, { machineSpeed: 2.2 }]],
  ['steam_titan', 'Steam Titan', 'epic', '♜', 'Twice the boiler, twice the blow.', [{ machineDamage: 1.6 }, { machineDamage: 2.0 }, { machineDamage: 2.5 }]],
  ['perpetual_engine', 'Perpetual Engine', 'epic', '⛭', 'It shouldn\'t work. It does.', [{ machineSpeed: 1.35, machineDamage: 1.35 }, { machineSpeed: 1.6, machineDamage: 1.6 }, { machineSpeed: 1.9, machineDamage: 1.9 }]],
  ['thunder_core', 'Thunder Core', 'epic', '✺', 'Bottled lightning, shared with the rig.', [{ damageMult: 1.5, machineSpeed: 1.5 }, { damageMult: 1.8, machineSpeed: 1.8 }, { damageMult: 2.2, machineSpeed: 2.2 }]],
  ['midas_touch', 'Midas Touch', 'epic', '♛', 'Even the dust looks golden.', [{ goldMult: 2, shardMult: 1.3, critChance: 0.05, critMult: 2.5 }, { goldMult: 2.5, shardMult: 1.5, critChance: 0.08, critMult: 2.5 }, { goldMult: 3, shardMult: 1.8, critChance: 0.1, critMult: 2.8 }]],
  ['prism_eye', 'Prism Eye', 'epic', '◬', 'Split the light, find the flaw.', [{ weakSpots: 2, weakMult: 3, critChance: 0.08, critMult: 2.5 }, { weakSpots: 2, weakMult: 3.5, critChance: 0.1, critMult: 2.8 }, { weakSpots: 3, weakMult: 4, critChance: 0.14, critMult: 3 }]],
  ['aurora_lantern', 'Aurora Lantern', 'epic', '☼', 'Green and violet light, like the sky above.', [{ shardMult: 1.7, swingSpeed: 1.15 }, { shardMult: 2.2, swingSpeed: 1.25 }, { shardMult: 2.8, swingSpeed: 1.35 }]],

  // --------------------------------------------------------------------------------------------- legendary (4 new)
  ['sunforged_will', 'Sunforged Will', 'legendary', '☀', 'Forged in the heart of the deepest furnace.', [
    { damageMult: 2.6, swingSpeed: 1.2, critChance: 0.1, critMult: 3 },
    { damageMult: 3.4, swingSpeed: 1.3, critChance: 0.14, critMult: 3.5 },
    { damageMult: 4.5, swingSpeed: 1.45, critChance: 0.18, critMult: 4 }]],
  ['mountains_heart', 'Heart of the Mountain', 'legendary', '⛰', 'The whole mountain trusts you now.', [
    { weakSpots: 2, weakMult: 5, veinShatter: true },
    { weakSpots: 3, weakMult: 6, veinShatter: true },
    { weakSpots: 4, weakMult: 7, veinShatter: true }]],
  ['crown_of_the_deep', 'Crown of the Deep', 'legendary', '♔', 'Every treasure in the vault bows to its wearer.', [
    { goldMult: 3, shardMult: 2, gemChance: 0.03, chestGems: 2 },
    { goldMult: 4, shardMult: 2.6, gemChance: 0.04, chestGems: 3 },
    { goldMult: 5, shardMult: 3.4, gemChance: 0.05, chestGems: 4 }]],
  ['eternal_engine', 'The Eternal Engine', 'legendary', '⛭', 'It has been running since before the mine was dug.', [
    { damageMult: 1.5, machineSpeed: 1.8, machineDamage: 1.8 },
    { damageMult: 1.8, machineSpeed: 2.2, machineDamage: 2.2 },
    { damageMult: 2.2, machineSpeed: 2.8, machineDamage: 2.8 }]],
];

/** id → card definition, in the same shape as data.js CARDS. */
export const MORE_CARDS = Object.fromEntries(LIST.map(([id, name, rarity, glyph, tagline, levels]) => [id, {
  name, rarity, glyph, tagline, levels, text: cardAutoText,
}]));
