// BEDROCK VAULT — shared economy helpers: effective machine stats, stat tables, machine art, gold readout,
// coin-burst feedback and the CSS used by the Sell Counter (shop.js) and the machine pads (machines.js).
// OWNER: agent 4 (economy).

import { el, injectStyle } from '../ui/dom.js';
import {
  CARDS, MACHINES, LAYOUT, MAX_MACHINE_LEVEL, machineStats, layerDef, padBuilt, machineSkillMods,
  machineTypeLevel, machineTypeStats, partEffect, MACHINE_MAX_LEVEL, machineStage, machineSynergy,
  machineNeighbours, synergyPreview, synergyPairsFor, BONUS,
} from '../core/data.js';

// ----------------------------------------------------------------------------- numbers

/** Machine-related card modifiers currently equipped (defensive: cards module may be mid-rewrite). */
export function machineMods(ctx) {
  let m = null;
  try { m = ctx.cards?.getModifiers?.(); } catch { m = null; }
  const air = ctx.mineAir?.machineSpeedMult?.() ?? 1;   // Mine Services: dusty air clogs machines, fresh air helps
  const speed = (Number.isFinite(m?.machineSpeed) && m.machineSpeed > 0 ? m.machineSpeed : 1) * air;
  const damage = Number.isFinite(m?.machineDamage) && m.machineDamage > 0 ? m.machineDamage : 1;
  return { speed, damage };
}

/** A machine TYPE's real numbers at a type level (default: its current one): stage stats × the in-stage level bonus ×
 *  tier-up perks × its Machine Part × global modifiers (mine air, gear). Per-machine extras (crew on its pad, the
 *  resonators' hum) come from machineNumbers. */
export function effectiveStats(ctx, type, typeLevel = machineTypeLevel(ctx.state, type), mods = machineMods(ctx)) {
  const base = machineTypeStats(type, typeLevel);
  const sk = machineSkillMods(ctx.state, type);       // tier-up perks (Power / Tempo / Yield) + Mastery
  const part = partEffect(ctx.state, type);           // Machine Part socket
  const dmgMult = mods.damage * part.damage * (1 + sk.damage), speed = mods.speed * part.speed * (1 + sk.speed);
  const damage = base.damage * dmgMult * BONUS.machine;   // Workshop level + Vein Stars
  const cycle = base.cycle / speed;
  return { base, damage, cycle, dps: damage / cycle, speed, dmgMult, skills: sk, part, level: typeLevel, stage: base.stage };
}
/** One placed machine's full numbers: its type's effectiveStats × the crew Miner on its pad × the resonators' hum
 *  (resonators don't hum for themselves) × an active tune-up. Everything the HUD, Workshop and offline income show. */
export function machineNumbers(ctx, m, { boost = 0, syn = ctx.machines?.synergyOf?.(m) || machineSynergy(ctx.state, m) } = {}) {
  const e = effectiveStats(ctx, m.type);
  const crew = 1 + (ctx.actions?.crewBonus?.('pad', m.pad) || 0);
  const hum = 1 + (syn.hum || 0);                      // Resonators next door
  const pair = 1 + (syn.damage || 0);                  // neighbour pairings (Pre-cracked rock, …)
  const tune = boost > 0 ? 1 + 0.5 : 1;
  const damage = e.damage * crew * hum * pair;
  const cycle = e.cycle / tune / (1 + (syn.speed || 0));
  return { ...e, damage, cycle, dps: damage / cycle, crew: crew - 1, hum: hum - 1, pair: pair - 1, syn };
}
// ----------------------------------------------------------------------------- neighbour synergies (UI)

const mName = (t) => MACHINES[t]?.name || t;
/** "Next door" block for a placed machine: who sits beside it, what they give it and what it gives them. */
export function synergyBlock(ctx, m) {
  const st = ctx.state;
  const nb = machineNeighbours(st, m);
  const mine = machineSynergy(st, m);
  const box = el('div.bve-syn', { dataset: { test: `synergy-${m.uid}` } });
  if (!nb.length) {
    box.append(el('div.bve-hint', 'No machine next door yet. Machines on neighbouring pads help each other — see the pairs below.'));
  }
  for (const o of nb) {
    const gets = mine.links.filter((l) => l.uid === o.uid);
    const gives = machineSynergy(st, o).links.filter((l) => l.uid === m.uid);
    const row = el(gets.length || gives.length ? 'div.bve-syn-row.on' : 'div.bve-syn-row',
      el('span.bve-syn-dot', { style: { background: machineColor(o.type) } }),
      el('b', `${padName(o.pad).split(' · ')[0]} · ${mName(o.type)}`),
      ...(gets.length ? gets.map((l) => el('span.bve-syn-tag.get', `◀ ${l.name}: ${l.text}`)) : []),
      ...(gives.length ? gives.map((l) => el('span.bve-syn-tag.give', `▶ gives ${l.name}: ${l.text}`)) : []),
      !gets.length && !gives.length ? el('span.bve-hint', ' no pairing') : null);
    box.append(row);
  }
  const pairs = synergyPairsFor(m.type);
  const want = [...new Set(pairs.filter((p) => p.dir === 'gets').map((p) => mName(p.other)))];
  const hum = m.type !== 'resonator' ? 'Sonic Resonator (hum)' : null;
  const crane = 'Lodestone Crane (ore)';
  box.append(el('div.bve-hint', { style: { marginTop: '4px' } }, `Good neighbours for a ${mName(m.type)}: ${[...want, hum, crane].filter(Boolean).join(', ')}.`));
  return box;
}
/** Preview of the links a `type` machine would make on `pad` (buy / place rows). Empty string = none. */
export function synergyPreviewText(state, type, pad) {
  if (pad == null || pad < 0) return '';
  const res = synergyPreview(state, type, pad);
  if (!res.length) return '';
  return res.map((r) => (r.gives ? `gives the ${mName(r.type)} ${r.name} (${r.text})` : `${r.name} from the ${mName(r.type)} (${r.text})`)).join(' · ');
}
/** Workshop: what this type pairs with → element. */
export function synergyPairsEl(type) {
  const pairs = synergyPairsFor(type);
  const kids = [];
  for (const p of pairs) {
    kids.push(el(p.dir === 'gets' ? 'span.bve-syn-tag.get' : 'span.bve-syn-tag.give',
      p.dir === 'gets' ? `${mName(p.other)} next door → ${p.name}: ${p.text}` : `next to a ${mName(p.other)} → it gets ${p.name}: ${p.text}`));
  }
  if (type !== 'resonator') kids.push(el('span.bve-syn-tag.get', `Sonic Resonator next door → hum: more damage`));
  if (type === 'resonator') kids.push(el('span.bve-syn-tag.give', `hums for the two machines next to it (not itself)`));
  if (type === 'magnet') kids.push(el('span.bve-syn-tag.give', `pulls ore for itself and the two machines next to it`));
  else kids.push(el('span.bve-syn-tag.get', `Lodestone Crane next door → more ore`));
  return el('div.bve-syn-pairs', ...kids);
}

/** "Lv 23" + stage pips. */
export function typeLevelTag(level) {
  const st = machineStage(level);
  return el('span.bve-lvl', `Lv ${level} `, el('i', '◆'.repeat(st) + '◇'.repeat(Math.max(0, MAX_MACHINE_LEVEL - st))));
}

/** Equipped cards that change auto-miners: [{ card, name, glyph, speed, damage }]. */
export function machineBonusCards(ctx) {
  const out = [];
  for (const uid of ctx.state.equipped || []) {
    if (uid == null) continue;
    const card = ctx.state.cards.find((c) => c.uid === uid);
    const def = card && CARDS[card.id];
    if (!def) continue;
    const v = def.levels[card.level - 1] || {};
    if (v.machineSpeed || v.machineDamage) {
      out.push({ card, name: def.name, glyph: def.glyph, speed: v.machineSpeed || 1, damage: v.machineDamage || 1 });
    }
  }
  return out;
}

const trim = (n, d) => String(Math.round(n * 10 ** d) / 10 ** d);
export const num = {
  dmg: (n) => (Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : trim(n, 1)),
  cycle: (s) => `${s >= 1 ? trim(s, 2) : trim(s, 3)}s`,
  dps: (n) => trim(n, 1),
  gold: (n) => `${Math.floor(n).toLocaleString('en-US')}g`,
  pctUp: (m) => `+${Math.round((m - 1) * 100)}%`,
};

/** Pad display name ("Pad 1 · front right"). Player spawns at +z looking toward −z, so +x is to the right. */
export function padName(i) {
  const p = LAYOUT.pads[i];
  if (!p) return `Pad ${i + 1}`;
  if (Math.abs(p.z) < 1) return `Pad ${i + 1} · ${p.x > 0 ? 'right' : 'left'} side`;
  if (Math.abs(p.x) < 3.5 && p.z < 0) return `Pad ${i + 1} · behind the rock, ${p.x > 0 ? 'right' : 'left'}`;
  return `Pad ${i + 1} · ${p.z > 0 ? 'front' : 'back'} ${p.x > 0 ? 'right' : 'left'}`;
}

// ----------------------------------------------------------------------------- CSS

const CSS = `
.bve-coin-ic { display: inline-block; width: 1em; height: 1em; border-radius: 50%; vertical-align: -0.12em; flex: none;
  background: radial-gradient(circle at 34% 30%, #fff7cf 0 10%, #ffd860 28%, #d79a1c 70%, #87560b 100%);
  box-shadow: inset 0 0 0 0.1em rgba(110,66,6,0.75), 0 0 0.45em rgba(255,210,94,0.35); }
.bve-gold { display: inline-flex; align-items: center; gap: 10px; }
.bve-gold .bve-coin-ic { font-size: 26px; }
.bve-gold-num { font-size: 32px; font-weight: 800; color: var(--bv-gold); font-variant-numeric: tabular-nums; letter-spacing: 0.02em;
  line-height: 1; display: inline-block; transform-origin: left center; min-width: 2.4ch; }
.bve-gold-num::after { content: 'g'; font-size: 0.55em; margin-left: 2px; opacity: 0.75; }
.bve-gold.bump .bve-gold-num { animation: bve-bump 0.32s ease-out; }
.bve-gold.spend .bve-gold-num { animation: bve-spend 0.32s ease-out; }
@keyframes bve-bump { 35% { transform: scale(1.16); text-shadow: 0 0 18px rgba(255,210,94,0.9); } }
@keyframes bve-spend { 35% { transform: scale(0.92); color: #fff3cf; } }
.bve-gold-lbl { font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--bv-muted); }
.bve-gold-preview { font-size: 13px; color: var(--bv-good); height: 18px; line-height: 18px; margin-top: 4px; opacity: 0; transition: opacity 0.15s;
  font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bve-gold-preview.on { opacity: 1; }

.bve-coin { position: absolute; left: 0; top: 0; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; will-change: transform, opacity;
  background: radial-gradient(circle at 34% 30%, #fff7cf 0 10%, #ffd860 28%, #d79a1c 70%, #87560b 100%);
  box-shadow: inset 0 0 0 2px rgba(110,66,6,0.75), 0 0 10px rgba(255,200,80,0.7); }
.bve-coin.edge { width: 7px; border-radius: 40%; }
.bve-float { position: absolute; left: 0; top: 0; font-size: 22px; font-weight: 800; color: var(--bv-gold); white-space: nowrap;
  text-shadow: 0 2px 0 #3a2200, 0 0 14px rgba(255,190,60,0.7); pointer-events: none; will-change: transform, opacity; }
.bve-float.spend { color: #ffcf8a; font-size: 18px; }

.bve-chip { display: inline-flex; align-items: center; gap: 4px; padding: 1px 5px; font-size: 10px; font-weight: 700; letter-spacing: 0.08em;
  text-transform: uppercase; border: 1px solid currentColor; border-radius: 3px; white-space: nowrap; line-height: 1.5; }
.bve-chip.equipped { background: var(--bv-amber); border-color: var(--bv-amber); color: #1d1206; }
.bve-chip.dupe { color: var(--bv-gold); background: rgba(255,210,94,0.08); }
.bve-chip.last { color: #ff9d8f; background: rgba(255,107,90,0.08); }
.bve-chip.best { color: var(--bv-muted); }
.bve-chip.good { color: var(--bv-good); background: rgba(110,227,154,0.08); }
.bve-chip.cyan { color: var(--bv-shard); background: rgba(127,212,255,0.08); }

.bve-stats { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
.bve-stats td { padding: 4px 0; border-bottom: 1px solid rgba(255,255,255,0.06); }
.bve-stats tr:last-child td { border-bottom: none; }
.bve-stats td.k { color: var(--bv-muted); letter-spacing: 0.04em; }
.bve-stats td.v { text-align: right; color: var(--bv-text); font-weight: 600; white-space: nowrap; }
.bve-stats td.v small { color: var(--bv-muted); font-weight: 400; margin-left: 4px; }
.bve-stats td.v .boost { color: var(--bv-shard); font-weight: 600; }
.bve-stats td.arrow { width: 26px; text-align: center; color: var(--bv-muted); }
.bve-stats td.nx { text-align: right; color: var(--bv-good); font-weight: 700; white-space: nowrap; }
.bve-stats td.nx small { color: rgba(110,227,154,0.7); font-weight: 400; margin-left: 4px; }
.bve-stats th { font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--bv-muted); font-weight: 600; text-align: right; padding: 0 0 4px; }
.bve-stats th:first-child { text-align: left; }
.bve-stats tr.dps td { font-size: 15px; padding-top: 6px; }
.bve-stats tr.dps td.v, .bve-stats tr.dps td.nx { font-size: 17px; }

.bve-art { display: block; max-width: 100%; height: auto; margin: 0 auto; }
.bve-lvl { color: var(--bv-amber); letter-spacing: 0.08em; font-size: 12px; }
.bve-lvl i { font-style: normal; color: var(--bv-muted); }

.bve-need { font-size: 12px; color: #ffb3a8; }
.bve-syn { display: flex; flex-direction: column; gap: 4px; margin: 4px 0 2px; }
.bve-syn-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 12.5px; padding: 4px 8px; border-radius: 6px;
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); }
.bve-syn-row.on { border-color: rgba(127,212,255,0.35); background: rgba(127,212,255,0.06); }
.bve-syn-dot { width: 9px; height: 9px; border-radius: 50%; flex: none; box-shadow: 0 0 6px currentColor; }
.bve-syn-tag { font-size: 11.5px; padding: 1px 7px; border-radius: 10px; white-space: nowrap; }
.bve-syn-tag.get { color: #8fe8ff; background: rgba(127,212,255,0.1); }
.bve-syn-tag.give { color: #ffd27a; background: rgba(255,210,122,0.1); }
.bve-syn-pairs { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0; }
.bve-syn-prev { font-size: 11.5px; color: #8fe8ff; margin-top: 2px; }
.bve-lock { font-size: 12px; color: var(--bv-muted); }
.bve-hint { font-size: 12px; color: var(--bv-muted); line-height: 1.45; }
.bve-perk { font-size: 12px; color: #ffd27a; margin: 6px 0 4px; line-height: 1.4; } .bve-perk .nx { color: var(--bv-muted); }
.bve-btn-wide { width: 100%; padding: 10px 14px; font-size: 15px; }
.bve-btn-cost { font-weight: 800; margin-left: 6px; }
.bve-bar { height: 6px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden; }
.bve-bar { position: relative; }
.bve-bar > i { position: relative; display: block; height: 100%; width: 0; background: linear-gradient(90deg, var(--bv-amber-dim), var(--bv-gold)); border-radius: 3px; }
.bve-bar > b { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: rgba(110,227,154,0.45); border-radius: 3px; transition: width 0.2s ease-out; }
.bve-bar.cyan > i { background: linear-gradient(90deg, #2f6f99, var(--bv-shard)); }
.bve-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--bv-muted); vertical-align: 0; margin-right: 6px; flex: none; }
.bve-dot.on { background: var(--bv-good); box-shadow: 0 0 8px var(--bv-good); animation: bve-blink 1.2s ease-in-out infinite; }
.bve-dot.idle { background: var(--bv-amber); }
@keyframes bve-blink { 50% { opacity: 0.45; } }
.bve-map { display: block; }
.bve-empty { padding: 26px; text-align: center; color: var(--bv-muted); border: 1px dashed rgba(255,255,255,0.14); font-size: 14px; line-height: 1.6; }
.bve-empty b { color: var(--bv-text); font-weight: 600; }
`;

export function injectEconStyle() { injectStyle('econ-shared', CSS); }

// ----------------------------------------------------------------------------- DOM building blocks

export function coinIcon() { return el('span.bve-coin-ic'); }

export function levelPips(level) {
  return el('span.bve-lvl', `L${level} `, el('i', '◆'.repeat(level) + '◇'.repeat(Math.max(0, MAX_MACHINE_LEVEL - level))));
}

/**
 * NOW → NEXT stat table (or a single column when `next` is null). Effective numbers include card bonuses;
 * the base value is shown small when a card changes it.
 */
export function statTable(now, next, { headers = true } = {}) {
  const boosted = now.dmgMult !== 1 || now.speed !== 1;
  const row = (cls, k, v, vSmall, nx, nxSmall) => el(`tr${cls ? '.' + cls : ''}`,
    el('td.k', k),
    el('td.v', v, vSmall ? el('small', vSmall) : null),
    next ? el('td.arrow', '→') : null,
    next ? el('td.nx', nx, nxSmall ? el('small', nxSmall) : null) : null);
  const delta = (a, b) => (b > a ? `+${Math.round((b / a - 1) * 100)}%` : `${Math.round((b / a - 1) * 100)}%`);
  return el('table.bve-stats',
    headers && next ? el('tr', el('th', ''), el('th', 'Now'), el('th', ''), el('th', 'Next')) : null,
    row('', 'Damage per hit', num.dmg(now.damage), boosted && now.dmgMult !== 1 ? `base ${num.dmg(now.base.damage)}` : '',
      next && num.dmg(next.damage), next && delta(now.damage, next.damage)),
    row('', 'Strikes every', num.cycle(now.cycle), boosted && now.speed !== 1 ? `base ${num.cycle(now.base.cycle)}` : '',
      next && num.cycle(next.cycle), next && (next.cycle < now.cycle ? `${Math.round((1 - next.cycle / now.cycle) * 100)}% faster` : '')),
    row('dps', 'Damage per second', num.dps(now.dps), '', next && num.dps(next.dps), next && delta(now.dps, next.dps)),
  );
}

/** Live "bonus from cards" line for the machine screens. */
export function bonusLine(ctx) {
  const cards = machineBonusCards(ctx);
  if (!cards.length) {
    return el('div.bve-hint', 'Tip: equip ', el('b', 'Overclock'), ' (faster cycles) or ', el('b', 'Foreman'), ' (more damage) to boost every auto-miner.');
  }
  return el('div.bve-hint', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' } },
    'Card bonuses active:',
    ...cards.map((b) => el('span.bve-chip.cyan', `${b.glyph} ${b.name} L${b.card.level}`,
      [b.speed !== 1 ? ` · ${num.pctUp(b.speed)} speed` : '', b.damage !== 1 ? ` · ${num.pctUp(b.damage)} dmg` : ''].join(''))));
}

const MACHINE_COLORS = { piston: '#e09a3e', drill: '#5aa2ff', laser: '#e05ce0', crusher: '#e0b23a', sifter: '#4fc2b4', resonator: '#7fffd0', blaster: '#ff6a3d', magnet: '#6fd0ff' };
export function machineColor(type) { return MACHINE_COLORS[type] || '#ffb347'; }

/** Small inline SVG illustration of each auto-miner, aimed at a sliver of rock on the right. */
export function machineArt(type, { locked = false, width = 160 } = {}) {
  const c = machineColor(type);
  const steel = '#6f7780', dark = '#2a2724', hi = '#b9c0c7';
  const rock = `<path d="M150 8 L136 18 L141 30 L132 44 L139 58 L133 72 L146 82 L160 82 L160 8 Z" fill="#3b3631" stroke="#57504a" stroke-width="1"/>
    <path d="M139 30 L146 34 M136 58 L144 55" stroke="#211e1b" stroke-width="1.5"/>`;
  const base = `<rect x="10" y="64" width="62" height="12" rx="2" fill="${dark}" stroke="#4a443e"/>
    <rect x="14" y="76" width="54" height="4" fill="#1a1816"/>`;
  let body = '';
  if (type === 'piston') {
    body = `<rect x="18" y="26" width="38" height="38" rx="3" fill="${c}" stroke="#6b3e0c" stroke-width="1.5"/>
      <rect x="22" y="30" width="30" height="6" fill="rgba(0,0,0,0.25)"/>
      <circle cx="37" cy="48" r="8" fill="${dark}" stroke="${hi}" stroke-width="1.5"/>
      <rect x="56" y="43" width="58" height="10" fill="${steel}" stroke="${hi}" stroke-width="1"/>
      <rect x="56" y="45" width="58" height="2" fill="${hi}" opacity="0.6"/>
      <rect x="112" y="34" width="20" height="28" rx="2" fill="#4d545b" stroke="${hi}" stroke-width="1.5"/>
      <rect x="128" y="36" width="4" height="24" fill="${c}"/>
      <circle cx="30" cy="16" r="6" fill="#d8d2c8" opacity="0.35"/><circle cx="40" cy="10" r="4" fill="#d8d2c8" opacity="0.25"/>`;
  } else if (type === 'drill') {
    body = `<rect x="18" y="30" width="40" height="34" rx="3" fill="${c}" stroke="#1d3d66" stroke-width="1.5"/>
      <rect x="22" y="34" width="32" height="5" fill="rgba(0,0,0,0.25)"/>
      <rect x="26" y="20" width="10" height="10" fill="${steel}"/>
      <rect x="58" y="42" width="40" height="12" fill="${steel}" stroke="${hi}" stroke-width="1"/>
      <path d="M98 36 L98 60 L134 48 Z" fill="#9aa3ac" stroke="${hi}" stroke-width="1.5"/>
      <path d="M104 38 L110 58 M112 40 L118 55 M120 43 L125 52" stroke="#4d545b" stroke-width="2"/>
      <path d="M136 44 l5 -4 M136 52 l6 3 M137 48 l7 0" stroke="#d0c4b4" stroke-width="1.5" opacity="0.8"/>`;
  } else if (type === 'crusher') {
    body = `<rect x="14" y="40" width="48" height="24" rx="3" fill="${c}" stroke="#6b4e10" stroke-width="1.5"/>
      <rect x="20" y="26" width="22" height="16" rx="2" fill="${c}" stroke="#6b4e10" stroke-width="1.2"/>
      <path d="M16 44 L50 28" stroke="#3a3530" stroke-width="5"/><path d="M18 43 L48 29" stroke="#6b645c" stroke-width="1" stroke-dasharray="3 3"/>
      <rect x="62" y="44" width="50" height="7" fill="${dark}" stroke="${hi}" stroke-width="1"/>
      <circle cx="122" cy="40" r="9" fill="${steel}" stroke="${hi}" stroke-width="1.5"/><circle cx="122" cy="58" r="9" fill="${steel}" stroke="${hi}" stroke-width="1.5"/>
      <path d="M131 36 l4 -2 M131 44 l4 1 M131 54 l4 -2 M131 62 l4 1" stroke="${hi}" stroke-width="2"/>
      <circle cx="28" cy="58" r="4" fill="#d9822b"/><circle cx="36" cy="60" r="3" fill="#a8a39c"/>`;
  } else if (type === 'sifter') {
    body = `<rect x="14" y="48" width="50" height="16" rx="2" fill="${c}" stroke="#1f5650" stroke-width="1.5"/>
      <rect x="16" y="34" width="46" height="6" fill="#a8743f" stroke="#5e3c24" stroke-width="1"/>
      <path d="M18 37 h42" stroke="#2a2724" stroke-width="1" stroke-dasharray="2 2"/>
      <line x1="22" y1="40" x2="22" y2="48" stroke="#a8743f" stroke-width="3"/><line x1="56" y1="40" x2="56" y2="48" stroke="#a8743f" stroke-width="3"/>
      <rect x="64" y="58" width="56" height="5" fill="#a8743f"/>
      <path d="M120 54 L120 70 M124 54 L124 70 M128 54 L128 70 M132 54 L132 70" stroke="${hi}" stroke-width="2"/>
      <rect x="40" y="20" width="12" height="14" rx="3" fill="#9fefff" opacity="0.85" stroke="${hi}"/><circle cx="46" cy="27" r="3" fill="#ffffff"/>`;
  } else if (type === 'magnet') {
    body = `<ellipse cx="40" cy="66" rx="26" ry="5" fill="#26282b"/><rect x="26" y="44" width="30" height="20" rx="3" fill="#3f6f8f" stroke="#1e3a4c" stroke-width="1.5"/>
      <path d="M36 46 L92 14" stroke="#d9a21c" stroke-width="5"/><path d="M40 46 L92 18" stroke="#1e1e20" stroke-width="1.5" stroke-dasharray="4 3"/>
      <line x1="92" y1="16" x2="92" y2="40" stroke="#26282b" stroke-width="1.5"/>
      <rect x="80" y="40" width="24" height="9" rx="3" fill="#3f6f8f"/><rect x="82" y="48" width="20" height="3" fill="${c}"/>
      <path d="M104 52 Q118 50 130 44 M104 50 Q120 42 132 34" stroke="${c}" stroke-width="1.8" fill="none" opacity="0.8"/>
      <circle cx="118" cy="47" r="3" fill="#c9773a"/><circle cx="126" cy="40" r="2.5" fill="#a89a88"/>`;
  } else if (type === 'blaster') {
    body = `<path d="M16 46 L22 66 L62 66 L68 46 Z" fill="#5a3a22" stroke="#2e1d10" stroke-width="1.5"/>
      <circle cx="26" cy="68" r="6" fill="#2a2724" stroke="#6f7780" stroke-width="1.5"/><circle cx="58" cy="68" r="6" fill="#2a2724" stroke="#6f7780" stroke-width="1.5"/>
      <rect x="24" y="36" width="34" height="12" rx="2" fill="#8a6038"/>
      <path d="M28 36 V24 M34 36 V22 M40 36 V24 M46 36 V22 M52 36 V24" stroke="#c23a24" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="62" y="40" width="12" height="10" fill="#8a6038" stroke="#3a2418"/><path d="M68 40 V32 M63 32 H73" stroke="#9aa0a6" stroke-width="2.5"/>
      <path d="M74 46 Q100 60 134 44" stroke="#2a2724" stroke-width="1.5" fill="none" stroke-dasharray="3 2"/>
      <circle cx="136" cy="44" r="9" fill="${c}" opacity="0.35"/><path d="M130 40 l12 8 M130 48 l12 -8 M136 34 v20" stroke="#ffd35a" stroke-width="2"/>`;
  } else if (type === 'resonator') {
    body = `<rect x="14" y="44" width="46" height="20" rx="3" fill="#6b4a2c" stroke="#3a2818" stroke-width="1.5"/>
      <path d="M30 44 V20 M44 44 V20 M30 44 H44" stroke="#c99a4a" stroke-width="5" fill="none"/>
      <path d="M60 50 L90 38 L90 62 Z" fill="#c99a4a" stroke="#7a5a2a" stroke-width="1"/>
      <path d="M100 38 a14 14 0 0 1 0 24 M112 32 a22 22 0 0 1 0 36 M124 27 a30 30 0 0 1 0 46" stroke="${c}" stroke-width="2.5" fill="none" opacity="0.85"/>`;
  } else {
    body = `<path d="M22 64 L30 38 L58 38 L66 64 Z" fill="${dark}" stroke="#4a443e" stroke-width="1.5"/>
      <circle cx="44" cy="34" r="14" fill="${c}" stroke="#5c1a5c" stroke-width="1.5"/>
      <circle cx="44" cy="34" r="5" fill="#ffd6ff"/>
      <rect x="54" y="29" width="46" height="10" rx="2" fill="${steel}" stroke="${hi}" stroke-width="1"/>
      <rect x="98" y="27" width="8" height="14" fill="#4d545b"/>
      <line x1="106" y1="34" x2="137" y2="34" stroke="${c}" stroke-width="6" opacity="0.35"/>
      <line x1="106" y1="34" x2="137" y2="34" stroke="#ffe6ff" stroke-width="2"/>
      <circle cx="137" cy="34" r="5" fill="#ffe6ff" opacity="0.9"/>`;
  }
  const lockOverlay = locked
    ? `<rect x="0" y="0" width="160" height="88" fill="rgba(10,9,8,0.55)"/>
       <g transform="translate(66 24)"><rect x="0" y="16" width="28" height="22" rx="3" fill="#8b8177"/>
       <path d="M6 16 V10 a8 8 0 0 1 16 0 V16" fill="none" stroke="#8b8177" stroke-width="4"/></g>`
    : '';
  const svg = `<svg class="bve-art" viewBox="0 0 160 88" width="${width}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="0" y="80" width="160" height="8" fill="#1c1916"/>${rock}${base}${body}${lockOverlay}</svg>`;
  return el('div', { html: svg, style: locked ? { filter: 'grayscale(0.85)' } : {} });
}

/**
 * Top-down map of the rock and the four pads. `highlight` = pad index to mark; machines drawn on their pads.
 * The view is from the spawn side (+z at the bottom), so left/right match what the player sees.
 */
export function padMap(ctx, { highlight = -1, size = 150 } = {}) {
  const s = ctx.state;
  let rockR = 5;
  try { rockR = layerDef(s.rock.tier, s.rock.layer).radius; } catch { /* keep default */ }
  const intact = s.rock.phase === 'intact';
  const parts = [];
  parts.push(`<circle cx="0" cy="0" r="11.6" fill="#141210" stroke="#2d2925" stroke-width="0.25"/>`);
  parts.push(`<circle cx="0" cy="0" r="${rockR}" fill="${intact ? '#3e3933' : 'none'}" stroke="#6b645c" stroke-width="0.3" stroke-dasharray="${intact ? '' : '0.8 0.6'}"/>`);
  LAYOUT.pads.forEach((p, i) => {
    if (!padBuilt(i, s)) {   // build site: dashed outline + price
      parts.push(`<circle cx="${p.x}" cy="${p.z}" r="1.25" fill="none" stroke="#5d6b77" stroke-width="0.18" stroke-dasharray="0.5 0.4"/>`);
      parts.push(`<text x="${p.x}" y="${p.z + 0.45}" font-size="1.2" text-anchor="middle" fill="#7d8b97">+${Math.round(p.cost / 100) / 10}k</text>`);
      return;
    }
    const m = s.machines.find((x) => x.pad === i);
    const on = i === highlight;
    const col = m ? machineColor(m.type) : (on ? '#7fd4ff' : '#4b5a66');
    parts.push(`<circle cx="${p.x}" cy="${p.z}" r="1.25" fill="${m ? col : 'rgba(127,212,255,0.08)'}" fill-opacity="${m ? 0.9 : 1}" stroke="${on ? '#7fd4ff' : '#5d6b77'}" stroke-width="${on ? 0.45 : 0.2}"/>`);
    if (on) parts.push(`<circle cx="${p.x}" cy="${p.z}" r="2.0" fill="none" stroke="#7fd4ff" stroke-width="0.18" opacity="0.7"/>`);
    parts.push(`<text x="${p.x}" y="${p.z + 0.5}" font-size="1.5" text-anchor="middle" fill="${m ? '#140f0a' : '#9fb3c2'}" font-weight="700">${i + 1}</text>`);
  });
  const st = (x, z, label) => `<text x="${x}" y="${z}" font-size="1.25" text-anchor="middle" fill="#8b8177" letter-spacing="0.1">${label}</text>`;
  const lab = (pos, label) => {
    const a = Math.atan2(pos.z, pos.x);
    return st(Math.cos(a) * 9.6, Math.sin(a) * 9.6 + 1.6, label);
  };
  parts.push(lab(LAYOUT.forge, 'FORGE'));
  parts.push(lab(LAYOUT.shop, 'COUNTER'));
  parts.push(`<text x="0" y="${rockR * 0.25}" font-size="1.3" text-anchor="middle" fill="#a89c8d">ROCK</text>`);
  const svg = `<svg class="bve-map" viewBox="-12 -12 24 24" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${parts.join('')}</svg>`;
  return el('div', { html: svg });
}

// ----------------------------------------------------------------------------- gold readout + coins

/**
 * A gold readout that counts toward state.gold instead of jumping. Call tick() every frame; hold(ms) delays the
 * count-up until flying coins arrive. One instance per module; mount() returns a fresh element (panels rerender).
 */
export function createGoldCounter(ctx) {
  let shown = ctx.state.gold;
  let holdUntil = 0;
  let last = performance.now();
  let node = null, numEl = null, previewEl = null;
  return {
    mount({ label = 'Your gold' } = {}) {
      numEl = el('span.bve-gold-num', Math.floor(shown).toLocaleString('en-US'));
      previewEl = el('div.bve-gold-preview');
      node = el('div.bve-goldbox', el('div.bve-gold-lbl', label), el('div.bve-gold', coinIcon(), numEl), previewEl);
      return node;
    },
    /** Snap to the real value (e.g. when a panel opens). */
    snap() { shown = ctx.state.gold; holdUntil = 0; if (numEl) numEl.textContent = Math.floor(shown).toLocaleString('en-US'); },
    hold(ms) { holdUntil = Math.max(holdUntil, performance.now() + ms); },
    bump(kind = 'bump') {
      const g = numEl?.parentElement;
      if (!g) return;
      g.classList.remove('bump', 'spend'); void g.offsetWidth; g.classList.add(kind);
    },
    preview(text) {
      if (!previewEl?.isConnected) return;
      previewEl.textContent = text || '';
      previewEl.classList.toggle('on', !!text);
    },
    target() { return numEl?.isConnected ? numEl : null; },
    tick() {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const goal = ctx.state.gold;
      if (now < holdUntil && goal > shown) return;
      if (shown !== goal) {
        const diff = goal - shown;
        const step = Math.sign(diff) * Math.max(Math.abs(diff) * (1 - Math.exp(-dt * 7)), dt * 40);
        shown = Math.abs(step) >= Math.abs(diff) ? goal : shown + step;
      }
      if (numEl?.isConnected) {
        const t = Math.floor(shown).toLocaleString('en-US');
        if (numEl.textContent !== t) numEl.textContent = t;
      }
    },
  };
}

const rectCenter = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/**
 * Coins burst out of `from` (element or DOMRect) and fly into `to` (element). Calls onArrive once, when the first
 * coin lands. Pure DOM (Web Animations), drawn above panels.
 */
export function coinBurst(ctx, from, to, amount, { onArrive, label } = {}) {
  const layer = ctx.ui?.layer?.('econ-fx', 40);
  if (!layer || !from) { onArrive?.(); return; }
  const fr = from.getBoundingClientRect ? from.getBoundingClientRect() : from;
  const a = rectCenter(fr);
  const tRect = to?.isConnected ? to.getBoundingClientRect() : null;
  const b = tRect ? rectCenter(tRect) : { x: a.x, y: a.y - 140 };
  const n = Math.max(5, Math.min(18, Math.round(4 + Math.sqrt(Math.max(0, amount)) * 1.1)));
  let arrived = false;
  const arrive = () => { if (!arrived) { arrived = true; onArrive?.(); } };
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  for (let i = 0; i < n; i++) {
    const coin = el(`div.bve-coin${i % 3 === 1 ? '.edge' : ''}`);
    layer.appendChild(coin);
    const ang = Math.random() * Math.PI * 2;
    const spread = 30 + Math.random() * 46;
    const p1 = { x: a.x + Math.cos(ang) * spread, y: a.y + Math.sin(ang) * spread * 0.7 - 30 - Math.random() * 30 };
    const mid = { x: (p1.x + b.x) / 2 + (Math.random() - 0.5) * 60, y: Math.min(p1.y, b.y) - 50 - Math.random() * 50 };
    const delay = reduced ? 0 : i * 28;
    const dur = reduced ? 200 : 620 + Math.random() * 180;
    const spin = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360);
    const anim = coin.animate([
      { transform: `translate(${a.x}px, ${a.y}px) scale(0.4) rotate(0deg)`, opacity: 0 },
      { transform: `translate(${p1.x}px, ${p1.y}px) scale(1.15) rotate(${spin * 0.3}deg)`, opacity: 1, offset: 0.28 },
      { transform: `translate(${mid.x}px, ${mid.y}px) scale(1) rotate(${spin * 0.65}deg)`, opacity: 1, offset: 0.62 },
      { transform: `translate(${b.x}px, ${b.y}px) scale(0.55) rotate(${spin}deg)`, opacity: 0.9 },
    ], { duration: dur, delay, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'both' });
    anim.onfinish = () => { coin.remove(); arrive(); };
    anim.oncancel = () => coin.remove();
  }
  // floating "+45g" over the source
  const f = el('div.bve-float', label || `+${Math.round(amount)}g`);
  layer.appendChild(f);
  f.animate([
    { transform: `translate(${a.x}px, ${a.y - 6}px) translate(-50%, -50%) scale(0.7)`, opacity: 0 },
    { transform: `translate(${a.x}px, ${a.y - 26}px) translate(-50%, -50%) scale(1.1)`, opacity: 1, offset: 0.2 },
    { transform: `translate(${a.x}px, ${a.y - 70}px) translate(-50%, -50%) scale(1)`, opacity: 0 },
  ], { duration: 1100, easing: 'ease-out', fill: 'both' }).onfinish = () => f.remove();
  // safety: if animations never finish (hidden tab), still resolve
  setTimeout(arrive, 1400);
}

/** "-60g" that drops from the gold readout toward the thing bought. */
export function spendFloat(ctx, at, amount) {
  const layer = ctx.ui?.layer?.('econ-fx', 40);
  if (!layer || !at) return;
  const a = rectCenter(at.getBoundingClientRect ? at.getBoundingClientRect() : at);
  const f = el('div.bve-float.spend', `−${Math.round(amount)}g`);
  layer.appendChild(f);
  f.animate([
    { transform: `translate(${a.x}px, ${a.y}px) translate(-50%, -50%)`, opacity: 0 },
    { transform: `translate(${a.x}px, ${a.y - 18}px) translate(-50%, -50%)`, opacity: 1, offset: 0.2 },
    { transform: `translate(${a.x}px, ${a.y - 46}px) translate(-50%, -50%)`, opacity: 0 },
  ], { duration: 900, easing: 'ease-out', fill: 'both' }).onfinish = () => f.remove();
}

export { MACHINES };
