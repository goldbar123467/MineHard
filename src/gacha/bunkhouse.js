// BEDROCK VAULT — Bunkhouse panel: crew roster + the job board (who works where), wages vs. benefit. OWNER: gacha agent.
//
//   renderBunkhouse(ctx, body, panel, view) — view = { filter, sort, pick, setFilter, setSort, openPick(p), closePick() }
//   Jobs (ctx.actions.assignCrew): pad 0..3 (miner) · cart <cartUid> (hauler) · bay 0..2 (cutter) · counter depot|market
//   (clerk) · deep 0 (guard). Assigning someone to a taken slot moves the previous worker to the bench.
//   Test hooks: bunk-slot-<kind>-<slot> (open the picker for a slot), bunk-pick-<uid> (choose in the picker),
//   bunk-unassign-<uid>, bunk-assign-<uid> (roster: open the slot picker for that member), bunk-to-<kind>-<slot>,
//   bunk-filter-<role|all>, bunk-sort-<rarity|stars|name|job>, bunk-pick-close.

import {
  CREW, CREW_ROLES, CREW_RARITY, MACHINES, LAYOUT, POLISH, DAY, ORES, ORE_ECON, ROCK_ORE, RARITIES, crewPerk, rockTypeKey,
} from '../core/data.js';
import { el, injectStyle, fmt } from '../ui/dom.js';
import { crewCard, crewChip, perkText, starsText, wageOf, RARITY_LABEL, JOB_LABEL } from './crewArt.js';
import { RANK } from './roll.js';

const ROLE_ORDER = ['miner', 'hauler', 'cutter', 'clerk', 'guard'];

const CSS = `
.bv-bk { display: flex; flex-direction: column; gap: 14px; }
.bv-bk-sum { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.bv-bk-stat { padding: 10px 12px; border-radius: 12px; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,255,255,0.07); }
.bv-bk-stat .k { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--bv-muted); }
.bv-bk-stat .v { font-size: 22px; font-weight: 900; margin-top: 2px; font-variant-numeric: tabular-nums; }
.bv-bk-stat .v.g { color: var(--bv-gold); } .bv-bk-stat .v.b { color: var(--bv-bad); } .bv-bk-stat .v.ok { color: var(--bv-good); }
.bv-bk-stat .s { font-size: 11.5px; color: var(--bv-muted); margin-top: 2px; line-height: 1.3; }
.bv-bk-h { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bv-bk-h span { letter-spacing: 0.02em; text-transform: none; }
.bv-bk-jobs { display: flex; flex-direction: column; gap: 10px; }
.bv-bk-role { display: grid; grid-template-columns: 170px 1fr; gap: 10px; align-items: stretch; }
.bv-bk-role .rl { padding: 10px; border-radius: 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); display: flex; flex-direction: column; gap: 4px; }
.bv-bk-role .rl .i { font-size: 22px; } .bv-bk-role .rl .n { font-weight: 800; font-size: 15px; } .bv-bk-role .rl .d { font-size: 12px; color: var(--bv-muted); line-height: 1.35; }
.bv-bk-slots { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; }
.bv-bk-slot { position: relative; padding: 9px 10px; border-radius: 12px; border: 1px dashed rgba(255,255,255,0.16); background: rgba(0,0,0,0.2); display: flex; flex-direction: column; gap: 6px; min-height: 96px; box-sizing: border-box; }
.bv-bk-slot.full { border-style: solid; border-color: color-mix(in srgb, var(--rc) 55%, transparent); background: linear-gradient(180deg, color-mix(in srgb, var(--rc) 10%, transparent), rgba(0,0,0,0.25)); }
.bv-bk-slot.locked { opacity: 0.55; }
.bv-bk-slot .t { display: flex; justify-content: space-between; align-items: baseline; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-muted); }
.bv-bk-slot .t b { color: var(--bv-text); font-size: 12.5px; letter-spacing: 0.06em; }
.bv-bk-slot .who { display: flex; align-items: center; gap: 9px; }
.bv-bk-slot .who .nm { font-weight: 800; font-size: 14px; line-height: 1.1; } .bv-bk-slot .who .st { color: #ffd25e; font-size: 12px; letter-spacing: 0.05em; }
.bv-bk-slot .pk { font-size: 12px; color: var(--bv-good); line-height: 1.3; }
.bv-bk-slot .ben { font-size: 11.5px; color: var(--bv-muted); }
.bv-bk-slot .ben b { color: var(--bv-gold); }
.bv-bk-slot .btns { display: flex; gap: 6px; margin-top: auto; } .bv-bk-slot .btns .bv-btn { flex: 1; padding: 5px 8px; font-size: 12.5px; }
.bv-bk-none { font-size: 12.5px; color: var(--bv-muted); padding: 10px; border-radius: 10px; border: 1px dashed rgba(255,255,255,0.12); line-height: 1.45; }
.bv-bk-tools { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.bv-bk-tools button.chip { all: unset; cursor: pointer; padding: 5px 11px; border-radius: 99px; font-size: 13px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); }
.bv-bk-tools button.chip.on { background: rgba(255,179,71,0.18); border-color: var(--bv-amber); color: var(--bv-amber); }
.bv-bk-tools .sp { flex: 1; }
.bv-bk-roster { display: flex; flex-wrap: wrap; gap: 16px 12px; }
.bv-bk-mem { display: flex; flex-direction: column; gap: 6px; align-items: stretch; width: 140px; }
.bv-bk-mem .bv-btn { padding: 5px 6px; font-size: 12px; }
.bv-bk-empty { color: var(--bv-muted); font-size: 14px; padding: 18px; border-radius: 12px; border: 1px dashed rgba(255,255,255,0.15); text-align: center; line-height: 1.6; }
.bv-bk-pick { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; background: rgba(6,5,4,0.72); animation: bv-fade 0.15s; }
.bv-bk-pick .box { width: min(640px, 92%); max-height: 80%; overflow: auto; padding: 14px 16px; border-radius: 14px; background: #1b1714; border: 1px solid var(--bv-line); box-shadow: 0 20px 60px rgba(0,0,0,0.6); display: flex; flex-direction: column; gap: 8px; }
.bv-bk-pick .hd { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.bv-bk-pick .hd b { font-size: 17px; letter-spacing: 0.06em; }
.bv-bk-pick .row { all: unset; box-sizing: border-box; cursor: pointer; display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; padding: 8px 10px; border-radius: 10px;
  background: rgba(255,255,255,0.04); border-left: 3px solid var(--rc); }
.bv-bk-pick .row:hover { background: rgba(255,179,71,0.12); }
.bv-bk-pick .row .nm { font-weight: 800; } .bv-bk-pick .row .st { color: #ffd25e; font-size: 12px; margin-left: 6px; }
.bv-bk-pick .row .pk { font-size: 12.5px; color: var(--bv-good); } .bv-bk-pick .row .jb { font-size: 12px; color: var(--bv-muted); text-align: right; }
.bv-bk-pick .row .jb b { color: var(--bv-gold); }
.bv-bk-pick .note { font-size: 12.5px; color: var(--bv-muted); }
`;

/** All job slots with what's on them. */
export function jobSlots(ctx) {
  const { state } = ctx;
  const out = [];
  for (let i = 0; i < LAYOUT.pads.length; i++) {
    if (LAYOUT.pads[i].cost && !(state.padsBuilt || []).includes(i)) continue;   // build site, not a pad yet
    const m = state.machines.find((x) => x.pad === i);
    out.push({ kind: 'pad', slot: i, role: 'miner', title: `Pad ${i + 1}`, sub: m ? `${MACHINES[m.type]?.name || m.type} · Lv ${m.level}` : 'Empty pad — place a machine', machine: m || null });
  }
  const carts = Array.isArray(state.rails?.carts) ? state.rails.carts : [];
  carts.forEach((c, i) => out.push({ kind: 'cart', slot: c.uid, role: 'hauler', title: `Cart ${i + 1}`, sub: c.route ? `${c.route.from} → ${c.route.to}` : 'No route yet' }));
  for (let i = 0; i < POLISH.bays; i++) {
    const unlocked = i < (state.polish?.unlocked ?? POLISH.freeBays);
    const b = state.polish?.bays?.[i];
    out.push({ kind: 'bay', slot: i, role: 'cutter', title: `Bay ${i + 1}`, sub: !unlocked ? 'Locked — unlock it at the Polishing Works' : b ? `Polishing ${b.gem}` : 'Idle', locked: !unlocked });
  }
  out.push({ kind: 'counter', slot: 'depot', role: 'clerk', title: 'Ore Depot', sub: 'Better ore prices' });
  out.push({ kind: 'counter', slot: 'market', role: 'clerk', title: 'Gem Market', sub: 'Better gem prices' });
  out.push({ kind: 'deep', slot: 0, role: 'guard', title: 'The Deep', sub: 'Fights beside you' });
  return out;
}

const workerOf = (state, s) => state.crew.members.find((m) => m.job && m.job.kind === s.kind && m.job.slot === s.slot) || null;

/** Rough gold/day a member adds on a slot (null = not measurable in gold). */
export function estimateBenefit(ctx, s, member) {
  const { state } = ctx;
  const perk = crewPerk(member.id, member.stars);
  const days = Math.max(1, (state.day?.n ?? 1) - 1);
  const inc = state.business?.totals?.income || {};
  if (s.kind === 'pad') {
    if (!s.machine) return { gold: 0, text: 'No machine on this pad yet' };
    let dps = 0;
    try { dps = (ctx.machines?.list?.() || []).find((m) => m.pad === s.slot)?.dps || 0; } catch { dps = 0; }
    if (!dps) { const L = MACHINES[s.machine.type]?.levels?.[s.machine.level - 1]; dps = L ? L.damage / L.cycle : 0; }
    const ore = ROCK_ORE[rockTypeKey(state.rock.tier, state.rock.layer)] || 'copper';
    const price = ctx.business?.price?.(ore) ?? ORES[ore]?.base ?? 3;
    const extraOre = dps * perk * DAY.length * ORE_ECON.perMachineDamage;
    return { gold: extraOre * price, text: `≈ +${fmt.int(extraOre)} ${ORES[ore]?.name || 'ore'}/day` };
  }
  if (s.kind === 'counter') {
    const k = s.slot === 'depot' ? 'ore' : 'gems';
    const perDay = (inc[k] || 0) / days;
    return perDay > 0 ? { gold: perDay * perk, text: `on ≈ ${fmt.int(perDay)}g/day of ${k === 'ore' ? 'ore' : 'gem'} sales` } : { gold: 0, text: 'grows with your sales' };
  }
  if (s.kind === 'cart') {
    const perDay = (inc.ore || 0) / days;
    return perDay > 0 ? { gold: perDay * perk * 0.5, text: 'more ore hauled per trip' } : { gold: 0, text: 'more ore hauled per trip' };
  }
  if (s.kind === 'bay') {
    if (s.locked) return { gold: 0, text: 'bay locked' };
    const b = state.polish?.bays?.[s.slot];
    const g = b?.gem && ctx.data?.GEMS?.[b.gem];
    const val = g ? (g.polished - g.raw) / g.polishTime : 0.4;
    return { gold: val * perk * DAY.length * 0.5, text: 'while the bay is kept busy' };
  }
  return { gold: 0, text: 'keeps you alive in The Deep' };
}

export function renderBunkhouse(ctx, body, panel, view) {
  injectStyle('gacha-bunk', CSS);
  const { state } = ctx;
  const members = state.crew?.members || [];
  const slots = jobSlots(ctx);
  const root = el('div.bv-bk');
  const onJob = members.filter((m) => m.job);
  const wages = ctx.actions.crewWages?.() ?? onJob.reduce((a, m) => a + wageOf(m.id), 0);
  let ben = 0, deepBonus = 0;
  for (const s of slots) { const w = workerOf(state, s); if (!w) continue; if (s.kind === 'deep') deepBonus += crewPerk(w.id, w.stars); else ben += estimateBenefit(ctx, s, w).gold; }

  root.appendChild(el('div.bv-bk-sum',
    el('div.bv-bk-stat', el('div.k', 'Crew hired'), el('div.v', `${members.length}`), el('div.s', `${Object.keys(CREW).length - members.length} more to find at the Hiring Hall`)),
    el('div.bv-bk-stat', el('div.k', 'On the job'), el('div.v.ok', `${onJob.length}`), el('div.s', `${members.length - onJob.length} on the bench (no wage)`)),
    el('div.bv-bk-stat', el('div.k', 'Daily wages'), el('div.v.b', `${fmt.int(wages)}g`), el('div.s', 'Paid at the end of each day')),
    el('div.bv-bk-stat', el('div.k', 'Estimated benefit'), el('div.v.g', `≈ ${fmt.int(ben)}g`), el('div.s', deepBonus ? `per day · plus +${Math.round(deepBonus * 100)}% HP & damage in The Deep` : 'per day, from today’s prices (a rough guide)'))));

  // ---------------------------------------------------------------- job board
  root.appendChild(el('div.bv-bk-h', 'Job board', el('span', 'Click a slot to put someone on it — the one already there goes back to the bench')));
  const jobs = el('div.bv-bk-jobs');
  for (const role of ROLE_ORDER) {
    const R = CREW_ROLES[role];
    const rs = slots.filter((s) => s.role === role);
    const have = members.filter((m) => CREW[m.id].role === role);
    const box = el('div.bv-bk-slots');
    if (!rs.length) box.appendChild(el('div.bv-bk-none', role === 'hauler' ? 'No haul carts yet — buy one at the Rail Shed, then put a hauler on it.' : 'No slots yet.'));
    for (const s of rs) {
      const w = workerOf(state, s);
      const key = `${s.kind}-${s.slot}`;
      const card = el(`div.bv-bk-slot${w ? '.full' : ''}${s.locked ? '.locked' : ''}`, { style: w ? { '--rc': RARITIES[CREW[w.id].rarity].color } : {} },
        el('div.t', el('b', s.title), el('span', s.sub)));
      if (w) {
        const e = estimateBenefit(ctx, s, w);
        card.append(
          el('div.who', crewChip(w.id, { size: 38 }), el('div', el('div.nm', CREW[w.id].name), el('div.st', starsText(w.stars), ' ', el('span', { style: { color: 'var(--bv-muted)' } }, `· ${wageOf(w.id)}g/day`)))),
          el('div.pk', perkText(w.id, w.stars)),
          el('div.ben', e.gold > 0 ? el('span', el('b', `≈ +${fmt.int(e.gold)}g/day`), ` · ${e.text}`) : e.text),
          el('div.btns',
            el('button.bv-btn', { 'data-test': `bunk-slot-${key}`, disabled: have.length < 2, onclick: () => view.openPick({ slot: s }) }, 'Swap'),
            el('button.bv-btn.bad', { 'data-test': `bunk-unassign-${w.uid}`, onclick: () => assign(ctx, w.uid, null) }, 'Bench')));
      } else {
        card.append(el('div.bv-bk-none', { style: { border: 'none', padding: '2px 0' } }, have.length ? `Nobody here yet. ${R.name}s give ${R.perk}.` : `Hire a ${R.name} at the Hiring Hall.`),
          el('div.btns', el('button.bv-btn.good', { 'data-test': `bunk-slot-${key}`, disabled: !have.length || s.locked, onclick: () => view.openPick({ slot: s }) }, `+ Assign a ${R.name}`)));
      }
      box.appendChild(card);
    }
    jobs.appendChild(el('div.bv-bk-role', el('div.rl', el('span.i', R.icon), el('span.n', `${R.jobName}s`), el('span.d', `${R.name}s: ${R.perk}.`), el('span.d', `${have.length} hired`)), box));
  }
  root.appendChild(jobs);

  // ---------------------------------------------------------------- roster
  root.appendChild(el('div.bv-bk-h', `Roster · ${members.length}`, el('span', 'Wages are only paid while someone is on a job')));
  const tools = el('div.bv-bk-tools',
    ...['all', ...ROLE_ORDER].map((r) => el(`button.chip${view.filter === r ? '.on' : ''}`, { 'data-test': `bunk-filter-${r}`, onclick: () => view.setFilter(r) }, r === 'all' ? 'All' : `${CREW_ROLES[r].icon} ${CREW_ROLES[r].name}s`)),
    el('span.sp'),
    el('span', { style: { fontSize: '12px', color: 'var(--bv-muted)' } }, 'Sort:'),
    ...[['rarity', 'Rarity'], ['stars', 'Stars'], ['job', 'Job'], ['name', 'Name']].map(([k, l]) => el(`button.chip${view.sort === k ? '.on' : ''}`, { 'data-test': `bunk-sort-${k}`, onclick: () => view.setSort(k) }, l)));
  root.appendChild(tools);
  const list = members.filter((m) => view.filter === 'all' || CREW[m.id].role === view.filter);
  const cmp = {
    rarity: (a, b) => RANK[CREW[b.id].rarity] - RANK[CREW[a.id].rarity] || b.stars - a.stars,
    stars: (a, b) => b.stars - a.stars || RANK[CREW[b.id].rarity] - RANK[CREW[a.id].rarity],
    job: (a, b) => (!!b.job - !!a.job) || ROLE_ORDER.indexOf(CREW[a.id].role) - ROLE_ORDER.indexOf(CREW[b.id].role),
    name: (a, b) => CREW[a.id].name.localeCompare(CREW[b.id].name),
  }[view.sort] || (() => 0);
  if (!members.length) root.appendChild(el('div.bv-bk-empty', 'The bunks are empty! Open Crew Capsules at the ', el('b', 'Hiring Hall'), ' to hire miners, haulers, gem cutters, clerks and guards.', el('br'), 'Then come back here and give them a job.'));
  else if (!list.length) root.appendChild(el('div.bv-bk-empty', `No ${CREW_ROLES[view.filter]?.name || ''}s hired yet.`));
  else {
    root.appendChild(el('div.bv-bk-roster', ...list.sort(cmp).map((m) => el('div.bv-bk-mem',
      crewCard(m, { size: 'sm', job: m.job }),
      el('button.bv-btn', { 'data-test': `bunk-assign-${m.uid}`, onclick: () => view.openPick({ uid: m.uid }) }, m.job ? 'Move…' : 'Give a job…'),
      m.job ? el('button.bv-btn.bad', { 'data-test': `bunk-unassign-${m.uid}`, onclick: () => assign(ctx, m.uid, null) }, 'Bench') : null))));
  }
  body.appendChild(root);

  // ---------------------------------------------------------------- picker (modal inside the panel)
  panel.el.querySelector('.bv-bk-pick')?.remove();
  if (view.pick) {
    panel.el.style.position = 'relative';
    const box = el('div.box');
    const P = view.pick;
    if (P.slot) {
      const s = P.slot;
      const R = CREW_ROLES[s.role];
      const cur = workerOf(state, s);
      const cands = members.filter((m) => CREW[m.id].role === s.role && m !== cur).sort((a, b) => RANK[CREW[b.id].rarity] - RANK[CREW[a.id].rarity] || b.stars - a.stars);
      box.append(el('div.hd', el('b', `${R.icon} ${s.title} — pick a ${R.name}`), el('button.bv-btn', { 'data-test': 'bunk-pick-close', onclick: () => view.closePick() }, 'Cancel')));
      if (cur) box.append(el('div.note', `${CREW[cur.id].name} works here now and will go to the bench.`));
      if (!cands.length) box.append(el('div.note', `No other ${R.name}s hired yet.`));
      for (const m of cands) {
        const e = estimateBenefit(ctx, s, m);
        box.append(el('button.row', { 'data-test': `bunk-pick-${m.uid}`, style: { '--rc': RARITIES[CREW[m.id].rarity].color }, onclick: () => { assign(ctx, m.uid, { kind: s.kind, slot: s.slot }); view.closePick(); } },
          crewChip(m.id, { size: 40 }),
          el('div', el('div', el('span.nm', CREW[m.id].name), el('span.st', starsText(m.stars))), el('div.pk', perkText(m.id, m.stars)), e.gold > 0 ? el('div', { style: { fontSize: '12px', color: 'var(--bv-muted)' } }, `≈ +${fmt.int(e.gold)}g/day here`) : null),
          el('div.jb', m.job ? `now: ${JOB_LABEL(m.job)}` : 'on the bench', el('br'), el('b', `${wageOf(m.id)}g/day`))));
      }
    } else if (P.uid != null) {
      const m = ctx.actions.crewMember?.(P.uid) || members.find((x) => x.uid === P.uid);
      if (!m) { view.closePick(); return; }
      const role = CREW[m.id].role;
      const opts = slots.filter((s) => s.role === role);
      box.append(el('div.hd', el('b', `Where should ${CREW[m.id].name} work?`), el('button.bv-btn', { 'data-test': 'bunk-pick-close', onclick: () => view.closePick() }, 'Cancel')));
      box.append(el('div.note', `${RARITY_LABEL[CREW[m.id].rarity]} ${CREW_ROLES[role].name} · ${perkText(m.id, m.stars)} · wage ${wageOf(m.id)}g/day while working`));
      if (!opts.length) box.append(el('div.note', role === 'hauler' ? 'No haul carts yet — buy one at the Rail Shed first.' : 'No slots for this job yet.'));
      for (const s of opts) {
        const w = workerOf(state, s);
        const here = w === m;
        const e = estimateBenefit(ctx, s, m);
        box.append(el('button.row', { 'data-test': `bunk-to-${s.kind}-${s.slot}`, disabled: here || s.locked, style: { '--rc': w ? RARITIES[CREW[w.id].rarity].color : 'rgba(255,255,255,0.2)', opacity: here || s.locked ? 0.5 : 1 },
          onclick: () => { if (here || s.locked) return; assign(ctx, m.uid, { kind: s.kind, slot: s.slot }); view.closePick(); } },
          el('span', { style: { fontSize: '20px', width: '40px', textAlign: 'center' } }, CREW_ROLES[role].icon),
          el('div', el('div', el('span.nm', s.title), el('span', { style: { marginLeft: '8px', fontSize: '12px', color: 'var(--bv-muted)' } }, s.sub)), e.gold > 0 ? el('div.pk', `≈ +${fmt.int(e.gold)}g/day here`) : el('div', { style: { fontSize: '12px', color: 'var(--bv-muted)' } }, e.text)),
          el('div.jb', here ? 'working here' : w ? `replaces ${CREW[w.id].name}` : s.locked ? 'locked' : 'free')));
      }
    }
    panel.el.appendChild(el('div.bv-bk-pick', { onclick: (e) => { if (e.target === e.currentTarget) view.closePick(); } }, box));
  }
}

function assign(ctx, uid, job) {
  const r = ctx.actions.assignCrew(uid, job);
  if (!r?.ok) { ctx.ui.toast(r?.reason || 'Could not assign', 'bad'); return; }
  const m = ctx.actions.crewMember?.(uid);
  const name = m ? CREW[m.id].name : 'Crew';
  if (job) {
    ctx.ui.toast(`${name} → ${JOB_LABEL(job)}${r.bumped ? ` (${CREW[r.bumped.id].name} to the bench)` : ''}`, 'good');
    ctx.audio?.play?.('equip');
  } else {
    ctx.ui.toast(`${name} is relaxing on the bench`, 'info');
    ctx.audio?.play?.('ui');
  }
}
