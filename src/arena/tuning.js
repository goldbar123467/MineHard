// BEDROCK VAULT — The Deep: feel / pacing constants that are not balance numbers. OWNER: arena agent.
// Balance (HP, damage, speeds, rewards, round sizes) lives in src/core/data.js (MONSTERS, ARENA, WEAPONS). These are
// animation timings and AI-steering knobs; the lead may move any of them into data.js ARENA later.

export const TUNING = {
  countdown: 3,               // s before round 1 after entering
  deathScreen: 2.2,           // s the "You fell" screen shows before the walk back to the mine
  emerge: 0.8,                // s a monster takes to climb out of its spawn hole
  spawnGap: (round) => Math.max(0.35, 1.15 - 0.06 * round), // s between spawns while trickling in
  firstSpawn: 0.6,            // s after the round starts until the first monster climbs out
  spawnMinPlayerDist: 6,      // prefer holes at least this far from the player
  rewardScale: (round) => 1 + 0.12 * (round - 1),  // kill gold/shards × this (same curve as ARENA.hpScale)
  // weapon drop rarity weights; k = rounds cleared / ARENA.weaponDropEvery (1 at round 5, 2 at round 10, …)
  weaponRarity: (k) => ({ common: Math.max(0, 62 - 24 * k), rare: 28 + 6 * k, epic: 8.5 + 7 * k, legendary: 1.5 + 2.5 * k }),
  // per monster type: wind-up telegraph (s), strike animation (s), stagger on hit (s), mass for knockback
  crawler: { windup: 0.42, strike: 0.22, stagger: 0.14, mass: 1, hitReach: 0.45, lunge: 0.55 },
  brute:   { windup: 0.8, strike: 0.3, stagger: 0, mass: 2.2, hitReach: 0.5, lunge: 0.15 },
  wraith:  { windup: 0.55, strike: 0.24, stagger: 0.1, mass: 1, hitReach: 0.45, lunge: 0.35 },
  hitKnock: 1.6,              // m/s shove every weapon hit gives (knockback weapons add WEAPONS.knockback × 2.2)
  knockDecay: 7,              // 1/s
  accel: 9,                   // 1/s steering response
  separation: 0.35,           // m extra spacing between monsters
  avoidLook: 1.6,             // m look-ahead around pillars / barricades
  wallMargin: 0.35,           // m kept from the room walls
};
