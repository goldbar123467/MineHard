// BEDROCK VAULT — the Mining Journal: cozy milestones with small rewards. OWNER: lead.
//
//   ctx.journal.open()   panel (L key) · ctx.journal.progress(id) → { have, need, done, claimed }
// Five chapters (Mining, Machines, Gems, Town, Cozy). Each entry reads a number (stats, state, or a journal counter fed
// by events) against a target; when it's reached the entry glows, a toast says so once, and "Claim" pays its reward
// (gold / ore shards / a raw gem of a rarity). A badge on the HUD counts unclaimed entries.
// State: state.journal { counts: { seams, tuneups, pets, gifts, inspects, gemsFound, polished, contracts, oreUp, cores, wishes, buns, pebbles, charms },
//                        claimed: { id: true }, seen: { id: true } }.

import { el, injectStyle } from './dom.js';
import { LAYOUT, GEMS, padBuilt, depthOf } from '../core/data.js';

const CHAPTERS = [
  { key: 'mining', name: 'Mining', glyph: '⛏', color: '#ffb347' },
  { key: 'machines', name: 'Machines', glyph: '⚙', color: '#7fd4ff' },
  { key: 'gems', name: 'Gems', glyph: '◆', color: '#c99bff' },
  { key: 'town', name: 'Town', glyph: '⌂', color: '#ffd25e' },
  { key: 'cozy', name: 'Cozy', glyph: '♥', color: '#ff9ab8' },
];

// read(ctx) → number; need; reward { gold, shards, gem: rarity }
const ENTRIES = [
  { id: 'first_break', ch: 'mining', name: 'First crack', text: 'Break your first layer of rock.', need: 1, read: (c) => c.state.stats.layersBroken, reward: { gold: 60 } },
  { id: 'layers_10', ch: 'mining', name: 'Digging in', text: 'Break 10 layers.', need: 10, read: (c) => c.state.stats.layersBroken, reward: { gold: 600 } },
  { id: 'layers_40', ch: 'mining', name: 'Deep vault', text: 'Break 40 layers.', need: 40, read: (c) => c.state.stats.layersBroken, reward: { gold: 4000, gem: 'rare' } },
  { id: 'core_1', ch: 'mining', name: 'Heart of the rock', text: 'Breach a Crystal Core.', need: 1, read: (c) => J(c).counts.cores, reward: { gold: 800, gem: 'rare' } },
  { id: 'swings_1k', ch: 'mining', name: 'Sore shoulders', text: 'Swing your pickaxe 1,000 times.', need: 1000, read: (c) => c.state.stats.swings, reward: { shards: 400 } },
  { id: 'damage_100k', ch: 'mining', name: 'Rockbreaker', text: 'Deal 100,000 damage to the rock (you + machines).', need: 100000, read: (c) => c.state.stats.damageDealt, reward: { shards: 2500 } },
  { id: 'seams_5', ch: 'mining', name: 'Gold fever', text: 'Strike 5 rich seams before they fade.', need: 5, read: (c) => J(c).counts.seams, reward: { gem: 'epic' } },
  { id: 'build_3', ch: 'town', name: 'Hard hats on', text: 'Build 3 stations at Larry\'s Build Board.', need: 3, read: (c) => Object.values(c.state.stations || {}).filter((x) => x.built).length, reward: { gold: 200 } },
  { id: 'build_8', ch: 'town', name: 'Master builder', text: 'Build 8 stations at Larry\'s Build Board.', need: 8, read: (c) => Object.values(c.state.stations || {}).filter((x) => x.built).length, reward: { gold: 2500, gem: 'rare' } },
  { id: 'machine_1', ch: 'machines', name: 'Helping hands', text: 'Place your first machine on a pad.', need: 1, read: (c) => c.state.machines.length, reward: { gold: 100 } },
  { id: 'machines_4', ch: 'machines', name: 'A busy pit', text: 'Run 4 machines at once.', need: 4, read: (c) => c.state.machines.length, reward: { gold: 800 } },
  { id: 'pad_built', ch: 'machines', name: 'Breaking ground', text: 'Build a new machine pad at a build site.', need: 1, read: (c) => (c.state.padsBuilt || []).length, reward: { shards: 600 } },
  { id: 'machines_8', ch: 'machines', name: 'Full house', text: 'Fill all 8 pads with machines.', need: 8, read: (c) => c.state.machines.length, reward: { gold: 8000, gem: 'epic' } },
  { id: 'level_10', ch: 'machines', name: 'First tier-up', text: 'Raise a machine type to level 10 at the Machine Workshop.', need: 10, read: (c) => Math.max(1, ...Object.values(c.state.machineLevels || {})), reward: { gold: 600 } },
  { id: 'level_max', ch: 'machines', name: 'Top of the line', text: 'Raise a machine type to level 30.', need: 30, read: (c) => Math.max(1, ...Object.values(c.state.machineLevels || {})), reward: { gold: 4000, gem: 'epic' } },
  { id: 'tuneups_25', ch: 'machines', name: 'Percussive maintenance', text: 'Give machines 25 tune-ups with your pickaxe.', need: 25, read: (c) => J(c).counts.tuneups, reward: { shards: 1500 } },
  { id: 'skill_1', ch: 'machines', name: 'Tinkerer', text: 'Pick a tier-up perk (or a pickaxe skill) at the Machine Workshop.', need: 1, read: (c) => skillCount(c), reward: { gold: 300 } },
  { id: 'mastery_1', ch: 'machines', name: 'Master mechanic', text: 'Learn a machine Mastery.', need: 1, read: (c) => masteryCount(c), reward: { gem: 'legendary' } },
  { id: 'blaster_1', ch: 'machines', name: 'Fire in the hole!', text: 'Place a Blast Rig.', need: 1, read: (c) => c.state.machines.filter((m) => m.type === 'blaster').length, reward: { shards: 2000 } },
  { id: 'magnet_1', ch: 'machines', name: 'Magnetic personality', text: 'Place a Lodestone Crane.', need: 1, read: (c) => c.state.machines.filter((m) => m.type === 'magnet').length, reward: { gold: 1200 } },
  { id: 'rail_1', ch: 'machines', name: 'All aboard', text: 'Build the Ore Railway (Mine Services).', need: 1, read: (c) => c.state.mine?.rail || 0, reward: { gold: 500 } },
  { id: 'gems_10', ch: 'gems', name: 'Sparkle', text: 'Find 10 raw gems.', need: 10, read: (c) => J(c).counts.gemsFound, reward: { gold: 300 } },
  { id: 'gems_50', ch: 'gems', name: 'Magpie', text: 'Find 50 raw gems.', need: 50, read: (c) => J(c).counts.gemsFound, reward: { gem: 'rare' } },
  { id: 'polish_5', ch: 'gems', name: 'Polish and shine', text: 'Polish 5 gems at the Polishing Works.', need: 5, read: (c) => J(c).counts.polished, reward: { gold: 500 } },
  { id: 'ore_1k', ch: 'town', name: 'Going up', text: 'Send 1,000 ore up the Mine Lift.', need: 1000, read: (c) => J(c).counts.oreUp, reward: { gold: 700 } },
  { id: 'ore_25k', ch: 'town', name: 'Ore baron', text: 'Send 25,000 ore up the Mine Lift.', need: 25000, read: (c) => J(c).counts.oreUp, reward: { gold: 6000 } },
  { id: 'contracts_3', ch: 'town', name: 'Good for business', text: 'Complete 3 contracts for the townsfolk.', need: 3, read: (c) => J(c).counts.contracts, reward: { gold: 900 } },
  { id: 'pet_1', ch: 'cozy', name: 'New friend', text: 'Pet Biscuit, the mine cat.', need: 1, read: (c) => J(c).counts.pets, reward: { shards: 100 } },
  { id: 'pet_50', ch: 'cozy', name: 'Best friends', text: 'Pet Biscuit 50 times.', need: 50, read: (c) => J(c).counts.pets, reward: { gem: 'rare' } },
  { id: 'inspect_1', ch: 'cozy', name: 'Admire the shine', text: 'Inspect your pickaxe (V).', need: 1, read: (c) => J(c).counts.inspects, reward: { shards: 50 } },
  { id: 'gift_1', ch: 'cozy', name: 'Season’s greetings', text: 'Open a gift under the winter tree.', need: 1, read: (c) => J(c).counts.gifts, reward: { shards: 200 } },
  { id: 'decor_3', ch: 'cozy', name: 'Home sweet mine', text: 'Put 3 pieces of decor in the mine.', need: 3, read: (c) => Object.keys(c.state.decor?.owned || {}).length, reward: { shards: 300 } },
  { id: 'decor_6', ch: 'cozy', name: 'Coziest mine in the world', text: 'Own every piece of Mine Decor.', need: 6, read: (c) => Object.keys(c.state.decor?.owned || {}).length, reward: { gem: 'epic' } },
  { id: 'hat_1', ch: 'cozy', name: 'Dressed for work', text: 'Buy Biscuit a hat.', need: 1, read: (c) => Object.keys(c.state.cat?.hats?.owned || {}).length, reward: { shards: 150 } },
  { id: 'wish_3', ch: 'cozy', name: 'Make a wish', text: 'Toss shards in the Wishing Fountain 3 times.', need: 3, read: (c) => J(c).counts.wishes, reward: { gold: 300 } },
  { id: 'bun_1', ch: 'town', name: 'Fresh from the oven', text: 'Buy a warm bun from Mabel the baker in Undertown.', need: 1, read: (c) => J(c).counts.buns, reward: { gold: 150 } },
  { id: 'pebble_3', ch: 'town', name: 'You\u2019re it!', text: 'Play tag with the Undertown kids and get 3 lucky pebbles.', need: 3, read: (c) => J(c).counts.pebbles, reward: { gem: 'rare' } },
  { id: 'charm_1', ch: 'cozy', name: 'Lucky charm', text: 'Tie a charm onto your pickaxe (Machine Workshop → Your Pickaxe).', need: 1, read: (c) => J(c).counts.charms, reward: { gold: 250 } },
  { id: 'fish_1', ch: 'cozy', name: 'Gone fishing', text: 'Catch something at Glimmer Pond (west wall of the mine).', need: 1, read: (c) => c.state.fishing?.total || 0, reward: { gold: 150 } },
  { id: 'fish_25', ch: 'cozy', name: 'Angler', text: 'Land 25 catches at Glimmer Pond.', need: 25, read: (c) => c.state.fishing?.total || 0, reward: { gem: 'rare' } },
  { id: 'fish_all', ch: 'cozy', name: 'Full creel', text: 'Catch every kind of fish in the pond (yes, the boot counts).', need: 6, read: (c) => Object.keys(c.state.fishing?.caught || {}).length, reward: { gem: 'epic' } },
  { id: 'fish_koi', ch: 'cozy', name: 'Golden scales', text: 'Land a Golden Koi.', need: 1, read: (c) => c.state.fishing?.caught?.koi || 0, reward: { gold: 1200 } },
  { id: 'away_1', ch: 'cozy', name: 'Nice to be back', text: 'Come back to what your machines earned while you were away.', need: 1, read: (c) => c.state.idle?.reports || 0, reward: { gold: 200 } },
];
const BY_ID = Object.fromEntries(ENTRIES.map((e) => [e.id, e]));

function J(c) {
  const s = c.state;
  if (!s.journal) s.journal = {};
  const j = s.journal;
  j.counts ||= {}; j.claimed ||= {}; j.seen ||= {};
  for (const k of ['seams', 'tuneups', 'pets', 'gifts', 'inspects', 'gemsFound', 'polished', 'contracts', 'oreUp', 'cores', 'wishes', 'buns', 'pebbles', 'charms']) j.counts[k] ||= 0;
  return j;
}
const skillCount = (c) => Object.values(c.state.skills || {}).reduce((a, ids) => a + (ids || []).filter((k) => k !== 'mastery').length, 0);
const masteryCount = (c) => Object.values(c.state.skills || {}).filter((ids) => (ids || []).includes('mastery')).length;

const CSS = `
.bvj { display: flex; flex-direction: column; gap: 12px; }
.bvj-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.bvj-tab { padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.04); color: var(--bv-muted); cursor: pointer; font: inherit; font-size: 13px; display: inline-flex; gap: 6px; align-items: center; }
.bvj-tab.on { color: #1a1410; background: var(--cc); border-color: var(--cc); font-weight: 700; }
.bvj-tab .n { font-size: 11px; padding: 0 6px; border-radius: 999px; background: #ff6a3d; color: #fff; font-weight: 800; }
.bvj-sum { font-size: 13px; color: var(--bv-muted); }
.bvj-list { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.bvj-e { padding: 11px 13px; border-radius: 12px; background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.08); display: flex; flex-direction: column; gap: 6px; }
.bvj-e.done { border-color: var(--cc); background: color-mix(in srgb, var(--cc) 12%, transparent); }
.bvj-e.claimed { opacity: 0.6; }
.bvj-e .nm { font-weight: 800; font-size: 15px; display: flex; justify-content: space-between; gap: 8px; }
.bvj-e .tx { font-size: 12.5px; color: var(--bv-muted); }
.bvj-bar { height: 6px; border-radius: 3px; background: rgba(255,255,255,0.1); overflow: hidden; } .bvj-bar i { display: block; height: 100%; background: var(--cc); }
.bvj-e .ft { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--bv-muted); gap: 8px; }
.bvj-e .rw { color: #ffd27a; }
.bvj-e .bv-btn { padding: 4px 12px; font-size: 12.5px; }
#bv-journal-badge { position: absolute; left: 16px; top: 168px; display: none; gap: 6px; align-items: center; padding: 4px 10px; font-size: 12.5px;
  font-family: var(--bv-font, system-ui, sans-serif); background: rgba(12,10,9,0.72); border-left: 2px solid #ffd27a; color: #ffe2a8; text-shadow: 0 1px 3px #000; pointer-events: none; }
#bv-journal-badge.on { display: flex; }
#bv-res #bv-journal-badge { position: static; width: max-content; }
#bv-journal-badge .k { font-size: 10px; font-weight: 800; padding: 0 5px; border: 1px solid rgba(255,226,168,0.45); border-bottom-width: 2px; border-radius: 3px; }
`;

export function create(ctx) {
  const { state, events } = ctx;
  injectStyle('bv-journal', CSS);
  let tab = 'mining';

  // ---- counters fed by events
  const bump = (k, n = 1) => { J(ctx).counts[k] += n; check(); };
  events.on('seam:struck', () => bump('seams'));
  events.on('machine:tuned', () => bump('tuneups'));
  events.on('cat:pet', () => bump('pets'));
  events.on('holiday:gift', () => bump('gifts'));
  events.on('player:inspect', () => bump('inspects'));
  events.on('decor:wish', () => bump('wishes'));
  events.on('townsfolk:bun', () => bump('buns'));
  events.on('townsfolk:pebble', () => bump('pebbles'));
  events.on('charm:bought', () => bump('charms'));
  events.on('decor:bought', () => check());
  events.on('fishing:caught', () => check());
  events.on('station:built', () => check());
  events.on('cat:wardrobe', () => check());
  events.on('services:bought', () => check());
  events.on('contract:completed', () => bump('contracts'));
  events.on('polish:done', () => bump('polished'));
  events.on('tier:complete', () => bump('cores'));
  events.on('gems:changed', (e) => { if (e && e.n > 0 && !e.polished && e.id) bump('gemsFound', e.n); });
  events.on('ore:produced', (e) => { if (e?.n > 0) { J(ctx).counts.oreUp += e.n; } });

  const progress = (id) => {
    const e = BY_ID[id]; const j = J(ctx);
    let have = 0; try { have = e.read(ctx) || 0; } catch { have = 0; }
    return { have, need: e.need, done: have >= e.need, claimed: !!j.claimed[id] };
  };
  const unclaimed = () => ENTRIES.filter((e) => { const p = progress(e.id); return p.done && !p.claimed; });

  // ---- completion toasts (once each) + HUD badge
  const badge = el('div', { id: 'bv-journal-badge' });
  const attach = () => { const host = document.getElementById('bv-res') || document.getElementById('bv-hud'); if (host && badge.parentNode !== host) host.appendChild(badge); };   // flows under gold / shards
  events.on('game:start', attach); setTimeout(attach, 0);
  let badgeN = -1, started = false;
  events.on('game:start', () => { started = true; for (const e of ENTRIES) if (progress(e.id).done) J(ctx).seen[e.id] = true; check(); });
  function check() {
    if (!started) return;
    const j = J(ctx);
    const fresh = [];
    for (const e of ENTRIES) {
      if (j.seen[e.id] || !progress(e.id).done) continue;
      j.seen[e.id] = true;
      fresh.push(e);
    }
    // cozy: one quiet note for a batch (and none while Larry is walking you through a step — the badge is enough)
    if (fresh.length && !document.body.classList.contains('bv-guided')) {
      ctx.ui?.toast?.(fresh.length === 1 ? `📖 Journal: “${fresh[0].name}” — claim it with L` : `📖 ${fresh.length} journal pages done — claim them with L`, 'gold', 3200);
    }
    if (fresh.length) { try { ctx.audio?.play?.('seam', {}); } catch { /* optional */ } }
    const n = unclaimed().length;
    if (n !== badgeN) {
      badgeN = n;
      badge.classList.toggle('on', n > 0);
      badge.replaceChildren(el('span', '📖'), el('span', `${n} to claim`), el('span.k', 'L'));
    }
  }

  function rewardText(r) {
    const parts = [];
    if (r.gold) parts.push(`${r.gold.toLocaleString('en-US')} gold`);
    if (r.shards) parts.push(`${r.shards.toLocaleString('en-US')} shards`);
    if (r.gem) parts.push(`a ${r.gem} gem`);
    return parts.join(' + ');
  }
  function claim(id) {
    const e = BY_ID[id]; const p = progress(id);
    if (!e || !p.done || p.claimed) return false;
    const j = J(ctx);
    j.claimed[id] = true;
    const r = e.reward;
    if (r.gold) { state.gold += r.gold; events.emit('gold:changed', { gold: state.gold, delta: r.gold, source: 'journal' }); }
    if (r.shards) ctx.actions.addShards(r.shards);
    if (r.gem) {
      const pool = Object.keys(GEMS).filter((k) => GEMS[k].rarity === r.gem);
      const g = pool[Math.floor(Math.random() * pool.length)];
      if (g) ctx.actions.grantGems(g, 1, false);
    }
    events.emit('journal:claimed', { id, reward: r });
    ctx.ui?.toast?.(`${e.name}: +${rewardText(r)}`, 'gold', 2800);
    ctx.save?.save?.();
    check();
    return true;
  }

  function render(body, panel) {
    const ch = CHAPTERS.find((c) => c.key === tab) || CHAPTERS[0];
    const total = ENTRIES.length, done = ENTRIES.filter((e) => progress(e.id).claimed).length;
    body.append(el('div.bvj',
      el('div.bvj-tabs', ...CHAPTERS.map((c) => {
        const n = ENTRIES.filter((e) => e.ch === c.key).filter((e) => { const p = progress(e.id); return p.done && !p.claimed; }).length;
        return el(`button.bvj-tab${c.key === tab ? '.on' : ''}`, { style: { '--cc': c.color }, onclick: () => { tab = c.key; panel.rerender(); } },
          `${c.glyph} ${c.name}`, n ? el('span.n', String(n)) : '');
      })),
      el('div.bvj-sum', `${done} of ${total} entries claimed`),
      el('div.bvj-list', ...ENTRIES.filter((e) => e.ch === ch.key).map((e) => {
        const p = progress(e.id);
        const frac = Math.min(1, p.have / p.need);
        return el(`div.bvj-e${p.done ? '.done' : ''}${p.claimed ? '.claimed' : ''}`, { style: { '--cc': ch.color }, 'data-test': `journal-${e.id}` },
          el('div.nm', el('span', e.name), el('span', p.claimed ? '✓' : '')),
          el('div.tx', e.text),
          el('div.bvj-bar', el('i', { style: { width: `${(frac * 100).toFixed(1)}%` } })),
          el('div.ft', el('span', `${Math.min(p.have, p.need).toLocaleString('en-US')} / ${p.need.toLocaleString('en-US')}`),
            p.claimed ? el('span.rw', rewardText(e.reward)) : p.done
              ? el('button.bv-btn.gold', { 'data-test': `journal-claim-${e.id}`, onclick: () => { claim(e.id); panel.rerender(); } }, `Claim ${rewardText(e.reward)}`)
              : el('span.rw', rewardText(e.reward))));
      }))));
  }
  function open(t) {
    if (t) tab = t;
    else { const first = CHAPTERS.find((c) => ENTRIES.some((e) => e.ch === c.key && progress(e.id).done && !progress(e.id).claimed)); if (first) tab = first.key; }
    ctx.ui.openPanel({ id: 'journal', title: 'Mining Journal', subtitle: 'Milestones from your time in the vault — each one pays a little something', accent: '#ffd27a', wide: true,
      refreshOn: ['journal:claimed'], render });
  }
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyL' || e.repeat || ctx.ui.isPanelOpen?.() || !ctx.ui.inputActive()) return;
    open();
  });

  let t = 0;
  function update(dt) { t += dt; if (t > 1.5) { t = 0; check(); } }
  void LAYOUT; void padBuilt; void depthOf;
  return { open, update, progress, claim, entries: ENTRIES };
}
