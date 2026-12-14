#!/usr/bin/env node
// BEDROCK VAULT — statistical self-test of the Crew Capsule odds + pity. OWNER: gacha agent.
//   node src/gacha/roll.test.mjs [--n 10000] [--seed 12345]
// Exit code 1 if any check fails. Pure logic only (src/gacha/roll.js + src/core/data.js), no browser.

import { CREW, GACHA, featuredCrew } from '../core/data.js';
import {
  RARITY_ORDER, nextOdds, rollRarity, pullMany, applyPity, crewRates, consolidated, legendaryChance, pityStatus, ticketPrice,
} from './roll.js';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? Number(argv[i + 1]) : d; };
const N = opt('n', 10000);
const SEED = opt('seed', 12345);

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ok ' : 'FAIL '} ${msg}`); if (!cond) fails++; };
const pct = (x) => `${(x * 100).toFixed(2)}%`;
/** |observed − expected| within z standard errors of a binomial proportion. */
const within = (obs, p, n, z = 4) => Math.abs(obs - p) <= z * Math.sqrt(Math.max(p * (1 - p), 1e-9) / n) + 1e-9;

// ------------------------------------------------------------------------------------------------ 1. base odds
console.log(`\n1) ${N} single pulls, pity reset each time (= GACHA.odds)`);
{
  const rng = mulberry32(SEED);
  const cnt = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (let i = 0; i < N; i++) cnt[rollRarity({ sinceEpic: 0, sinceLegendary: 0 }, rng).rarity]++;
  for (const r of RARITY_ORDER) {
    const obs = cnt[r] / N;
    ok(within(obs, GACHA.odds[r], N), `${r.padEnd(9)} observed ${pct(obs).padStart(7)} expected ${pct(GACHA.odds[r]).padStart(7)} (${cnt[r]})`);
  }
  const sum = RARITY_ORDER.reduce((a, r) => a + GACHA.odds[r], 0);
  ok(Math.abs(sum - 1) < 1e-9, `GACHA.odds sum to 1 (${sum})`);
}

// ------------------------------------------------------------------------------------------------ 2. pity chain
console.log(`\n2) ${N} consecutive pulls with pity (standard banner)`);
{
  const rng = mulberry32(SEED + 1);
  const pity = { sinceEpic: 0, sinceLegendary: 0 };
  const res = pullMany(N, { pity, banner: 'standard', rng });
  const cnt = { common: 0, rare: 0, epic: 0, legendary: 0 };
  let gapE = 0, gapL = 0, maxE = 0, maxL = 0, hard = 0, epicForced = 0, soft = 0;
  for (const r of res) {
    cnt[r.rarity]++;
    gapE++; gapL++;
    if (r.rarity === 'epic' || r.rarity === 'legendary') { maxE = Math.max(maxE, gapE); gapE = 0; }
    if (r.rarity === 'legendary') { maxL = Math.max(maxL, gapL); gapL = 0; }
    if (r.reason === 'legendary') hard++; else if (r.reason === 'epic') epicForced++; else if (r.reason === 'soft') soft++;
  }
  ok(maxE <= GACHA.pity.epicEvery, `epic-or-better at least every ${GACHA.pity.epicEvery} pulls (longest wait ${maxE})`);
  ok(maxL <= GACHA.pity.legendaryAt, `legendary by pull ${GACHA.pity.legendaryAt} (longest wait ${maxL})`);
  const C = consolidated();
  for (const r of RARITY_ORDER) {
    const obs = cnt[r] / N;
    ok(within(obs, C.rates[r], N, 4.5), `${r.padEnd(9)} observed ${pct(obs).padStart(7)} long-run with pity ${pct(C.rates[r]).padStart(7)}`);
  }
  console.log(`     forced: ${epicForced} epic-guarantee pulls, ${hard} hard-pity legendaries, ${soft} soft-pity legendaries`);
  console.log(`     about 1 legendary per ${C.pullsPerLegendary.toFixed(1)} pulls · 1 epic-or-better per ${C.pullsPerEpicPlus.toFixed(2)} pulls`);
  ok(C.pullsPerLegendary < 1 / GACHA.odds.legendary, 'pity makes legendaries more frequent than the base rate');
}

// ------------------------------------------------------------------------------------------------ 3. many short runs (hard pity hit often)
console.log('\n3) 2000 players × 70 pulls each: every one gets a legendary by pull 60 and an epic+ in every 10');
{
  const rng = mulberry32(SEED + 2);
  let worstL = 0, worstE = 0, legInFirst60 = 0;
  for (let p = 0; p < 2000; p++) {
    const res = pullMany(70, { pity: { sinceEpic: 0, sinceLegendary: 0 }, rng });
    const firstL = res.findIndex((r) => r.rarity === 'legendary');
    if (firstL >= 0 && firstL < GACHA.pity.legendaryAt) legInFirst60++;
    worstL = Math.max(worstL, firstL < 0 ? 999 : firstL + 1);
    let gap = 0;
    for (const r of res) { gap++; if (r.rarity === 'epic' || r.rarity === 'legendary') { worstE = Math.max(worstE, gap); gap = 0; } }
    for (let i = 0; i + 10 <= res.length; i++) if (!res.slice(i, i + 10).some((r) => r.rarity === 'epic' || r.rarity === 'legendary')) worstE = 99;
  }
  ok(legInFirst60 === 2000, `${legInFirst60}/2000 got a legendary within ${GACHA.pity.legendaryAt} pulls (worst: pull ${worstL})`);
  ok(worstE <= GACHA.pity.epicEvery, `every 10 consecutive pulls held an epic-or-better (worst gap ${worstE})`);
}

// ------------------------------------------------------------------------------------------------ 4. soft pity curve
console.log('\n4) soft pity: legendary chance per pull');
{
  const P = GACHA.pity;
  const row = [];
  for (const s of [0, P.softFrom - 1, P.softFrom, P.softFrom + 1, P.softFrom + 5, P.legendaryAt - 2, P.legendaryAt - 1]) {
    row.push(`pull ${s + 1}: ${pct(legendaryChance({ sinceLegendary: s }))}`);
  }
  console.log(`     ${row.join(' · ')}`);
  ok(legendaryChance({ sinceLegendary: P.softFrom - 1 }) === GACHA.odds.legendary, `no bonus before pull ${P.softFrom + 1}`);
  ok(Math.abs(legendaryChance({ sinceLegendary: P.softFrom }) - (GACHA.odds.legendary + P.softStep)) < 1e-12, `pull ${P.softFrom + 1} gets +${pct(P.softStep)}`);
  ok(legendaryChance({ sinceLegendary: P.legendaryAt - 1 }) === 1, `pull ${P.legendaryAt} is a guaranteed legendary`);
  for (let s = 0; s < P.legendaryAt; s++) for (let e = 0; e < P.epicEvery; e++) {
    const o = nextOdds({ sinceEpic: e, sinceLegendary: s });
    const sum = RARITY_ORDER.reduce((a, r) => a + o[r], 0);
    if (Math.abs(sum - 1) > 1e-9 || RARITY_ORDER.some((r) => o[r] < 0)) { ok(false, `odds broken at sinceEpic ${e} sinceLegendary ${s}: ${JSON.stringify(o)}`); break; }
  }
  ok(true, 'next-pull odds are a valid distribution in all 600 pity states');
  const st = pityStatus({ sinceEpic: 6, sinceLegendary: 37 });
  ok(st.epicIn === 4 && st.legendaryIn === 23, `pity text: "Epic or better guaranteed in ${st.epicIn} pulls", "Legendary guaranteed by pull ${st.legendaryAt} — ${st.legendaryIn} to go"`);
}

// ------------------------------------------------------------------------------------------------ 5. featured banner
console.log('\n5) featured banner: rate-up share among epics / legendaries');
{
  const M = Math.max(N * 20, 200000);
  const feat = featuredCrew(424242, 3);
  console.log(`     featured today: ${CREW[feat.legendary].name} + ${feat.epics.map((e) => CREW[e].name).join(', ')}`);
  const rng = mulberry32(SEED + 3);
  const res = pullMany(M, { pity: { sinceEpic: 0, sinceLegendary: 0 }, banner: 'featured', featured: feat, rng });
  const legs = res.filter((r) => r.rarity === 'legendary'), epics = res.filter((r) => r.rarity === 'epic');
  const nLegs = Object.keys(CREW).filter((k) => CREW[k].rarity === 'legendary').length;
  const nEp = Object.keys(CREW).filter((k) => CREW[k].rarity === 'epic').length;
  const expL = GACHA.featuredShare + (1 - GACHA.featuredShare) / nLegs;
  const expE = GACHA.featuredShare + (1 - GACHA.featuredShare) * 2 / nEp;
  const obsL = legs.filter((r) => r.id === feat.legendary).length / legs.length;
  const obsE = epics.filter((r) => feat.epics.includes(r.id)).length / epics.length;
  ok(within(obsL, expL, legs.length), `featured legendary: ${pct(obsL)} of ${legs.length} legendaries (expected ${pct(expL)})`);
  ok(within(obsE, expE, epics.length), `featured epics: ${pct(obsE)} of ${epics.length} epics (expected ${pct(expE)})`);
  ok(res.every((r) => r.featured === ((r.rarity === 'legendary' && r.id === feat.legendary) || (r.rarity === 'epic' && feat.epics.includes(r.id)))), 'results flag featured crew correctly');
  const rates = crewRates('featured', feat);
  const sum = Object.values(rates).reduce((a, b) => a + b, 0);
  ok(Math.abs(sum - 1) < 1e-9, `per-crew rates shown in the Hall sum to 100% (${pct(sum)})`);
  const std = crewRates('standard');
  ok(Math.abs(Object.values(std).reduce((a, b) => a + b, 0) - 1) < 1e-9, 'standard banner per-crew rates sum to 100%');
  // every crew member can drop on the standard banner
  const seen = new Set(pullMany(M, { rng: mulberry32(SEED + 4) }).map((r) => r.id));
  ok(seen.size === Object.keys(CREW).length, `all ${Object.keys(CREW).length} crew appear on the standard banner (${seen.size} seen)`);
}

// ------------------------------------------------------------------------------------------------ 6. misc
console.log('\n6) misc');
{
  ok(ticketPrice(1) === GACHA.ticketGold, `1 ticket = ${ticketPrice(1)}g`);
  ok(ticketPrice(10) === Math.round(GACHA.ticketGold * 10 * GACHA.tenPullGoldDiscount), `10 tickets = ${ticketPrice(10)}g (9×)`);
  const p = { sinceEpic: 3, sinceLegendary: 20 };
  applyPity(p, 'epic'); ok(p.sinceEpic === 0 && p.sinceLegendary === 21, 'an epic resets the epic counter only');
  applyPity(p, 'legendary'); ok(p.sinceEpic === 0 && p.sinceLegendary === 0, 'a legendary resets both counters');
  // with Math.random too (not just the seeded generator)
  const cnt = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (let i = 0; i < N; i++) cnt[rollRarity({ sinceEpic: 0, sinceLegendary: 0 }).rarity]++;
  ok(RARITY_ORDER.every((r) => within(cnt[r] / N, GACHA.odds[r], N, 4.5)), `Math.random: ${RARITY_ORDER.map((r) => `${r} ${pct(cnt[r] / N)}`).join(', ')}`);
}

console.log(fails ? `\n${fails} check(s) FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
