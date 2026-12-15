// BEDROCK VAULT — Machine Workshop: gem-paid skill trees, one per machine type. OWNER: lead.
//
// Three branches (Power / Tempo / Yield) of three tiers + a Mastery capstone per type (data.js SKILL_NODES /
// SKILL_MASTERY). Paid with GEM POINTS of a rarity: a raw gem = 1 point, a polished gem = 3 (so polishing pays off).
// Skills apply to every machine of that type. Opened from a machine's pad panel ("Workshop") or ctx.workshop.open(type).
//   ctx.workshop.open(type?)   panel; tabs for every machine type
// Events: skill:learned { type, id, paid } (actions.buySkill).
import { el, injectStyle } from '../ui/dom.js';
import { MACHINES, MACHINE_ORDER, SKILL_BRANCHES, SKILL_NODES, SKILL_MASTERY, RARITIES, GEMS, skillOwned, skillAvailable, skillCost, machineUnlocked } from '../core/data.js';
import { machineArt, machineColor } from './econ.js';

const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
const rarityColor = (r) => RARITIES[r]?.color || '#ccc';

const CSS = `
.bvw { display: flex; flex-direction: column; gap: 12px; }
.bvw-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.bvw-tab { padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.04); color: var(--bv-muted); cursor: pointer; font: inherit; font-size: 13px; }
.bvw-tab.on { color: #1a1410; background: var(--mc); border-color: var(--mc); font-weight: 700; }
.bvw-tab.locked { opacity: 0.45; }
.bvw-pts { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; font-size: 13px; color: var(--bv-muted); }
.bvw-pt { display: inline-flex; gap: 6px; align-items: center; padding: 4px 10px; border-radius: 8px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); }
.bvw-pt b { color: var(--rc); font-size: 15px; font-variant-numeric: tabular-nums; }
.bvw-head { display: flex; gap: 14px; align-items: center; }
.bvw-head .t { font-size: 13px; color: var(--bv-muted); line-height: 1.45; }
.bvw-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.bvw-col { display: flex; flex-direction: column; gap: 8px; }
.bvw-col h4 { margin: 0 0 2px; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--bc); }
.bvw-node { position: relative; padding: 10px 11px; border-radius: 10px; background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.1); display: flex; flex-direction: column; gap: 5px; }
.bvw-node.owned { border-color: var(--bc); background: color-mix(in srgb, var(--bc) 14%, transparent); }
.bvw-node.avail { border-color: rgba(255,255,255,0.32); }
.bvw-node.locked { opacity: 0.5; }
.bvw-node .nm { font-weight: 700; font-size: 14px; }
.bvw-node .tx { font-size: 12px; color: var(--bv-muted); line-height: 1.35; }
.bvw-node .ft { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 2px; }
.bvw-cost { font-size: 12px; color: var(--rc); font-weight: 700; }
.bvw-node .ok { color: var(--bc); font-weight: 700; font-size: 12px; }
.bvw-node button { padding: 4px 10px; font-size: 12px; }
.bvw-node::after { content: ''; position: absolute; left: 50%; bottom: -9px; width: 2px; height: 8px; background: rgba(255,255,255,0.18); }
.bvw-col .bvw-node:last-child::after { display: none; }
.bvw-mastery { --bc: #ffb52e; padding: 12px 14px; border-radius: 12px; border: 1px dashed rgba(255,181,46,0.5); background: rgba(255,181,46,0.06); display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.bvw-mastery.owned { border-style: solid; background: rgba(255,181,46,0.16); }
.bvw-mastery .nm { font-weight: 800; font-size: 15px; color: #ffd27a; }
.bvw-mastery .tx { font-size: 12px; color: var(--bv-muted); }
.bvw-note { font-size: 12px; color: var(--bv-muted); }
`;

export function create(ctx) {
  const { state, events } = ctx;
  injectStyle('bv-workshop', CSS);
  let current = null;

  function costChip(cost) {
    return el('span.bvw-cost', { style: { '--rc': rarityColor(cost.rarity) } }, `${cost.n} ${RARITIES[cost.rarity]?.name || cost.rarity} ◆`);
  }

  function nodeCard(type, id, node, branch, panel) {
    const owned = skillOwned(state, type, id), avail = skillAvailable(state, type, id);
    const chk = ctx.actions.canBuySkill(type, id);
    const cls = owned ? '.owned' : avail ? '.avail' : '.locked';
    return el(`div.bvw-node${cls}`, { style: { '--bc': branch.color }, dataset: { test: `skill-${type}-${id}` } },
      el('div.nm', `${branch.glyph} ${node.name}`),
      el('div.tx', node.text),
      el('div.ft',
        owned ? el('span.ok', '✓ learned') : costChip(node.cost),
        owned ? null : el('button.bv-btn.good', {
          disabled: !chk.ok, title: chk.ok ? '' : chk.reason,
          onclick: () => learn(type, id, panel),
        }, avail ? 'Learn' : '🔒')));
  }

  function learn(type, id, panel) {
    const r = ctx.actions.buySkill(type, id);
    if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
    const name = id === 'mastery' ? SKILL_MASTERY[type]?.name : SKILL_NODES[id]?.name;
    ctx.ui.toast(`${MACHINES[type].name}: learned ${name}!`, 'good', 2600);
    ctx.audio?.play?.('upgrade');
    panel?.rerender();
  }

  function render(body, panel) {
    const type = current;
    const def = MACHINES[type];
    const owned = state.machines.filter((m) => m.type === type).length;
    const tabs = el('div.bvw-tabs', ...MACHINE_ORDER.map((t) => el(`button.bvw-tab${t === type ? '.on' : ''}${machineUnlocked(t, state) ? '' : '.locked'}`, {
      style: { '--mc': machineColor(t) }, onclick: () => { current = t; panel.rerender(); panel.setSubtitle(subtitle()); },
    }, `${MACHINES[t].glyph} ${MACHINES[t].name}`)));
    const pts = el('div.bvw-pts', 'Your gem points:',
      ...RARITY_ORDER.map((r) => el('span.bvw-pt', { style: { '--rc': rarityColor(r) } }, RARITIES[r]?.name || r, el('b', String(ctx.actions.gemPoints(r))))),
      el('span.bvw-note', '· raw gem = 1 point, polished = 3'));
    const head = el('div.bvw-head', machineArt(type, { width: 150 }),
      el('div.t', el('b', def.name), owned ? ` · ${owned} installed` : ' · none installed yet', el('br'),
        'Skills you learn here apply to every ', def.name, ' you own — now and later.'));
    const grid = el('div.bvw-grid', ...SKILL_BRANCHES.map((b) => el('div.bvw-col', { style: { '--bc': b.color } },
      el('h4', `${b.glyph} ${b.name}`),
      ...[1, 2, 3].map((tier) => { const id = `${b.id}${tier}`; return nodeCard(type, id, SKILL_NODES[id], b, panel); }))));
    const M = SKILL_MASTERY[type];
    const mOwned = skillOwned(state, type, 'mastery');
    const mChk = ctx.actions.canBuySkill(type, 'mastery');
    const mastery = el(`div.bvw-mastery${mOwned ? '.owned' : ''}`, { dataset: { test: `skill-${type}-mastery` } },
      el('div', el('div.nm', `★ Mastery: ${M.name}`), el('div.tx', M.text, mOwned ? '' : ' · unlocks after any two tier-3 skills')),
      mOwned ? el('span.ok', '✓ mastered') : el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, costChip(skillCost('mastery')),
        el('button.bv-btn.good', { disabled: !mChk.ok, title: mChk.ok ? '' : mChk.reason, onclick: () => learn(type, 'mastery', panel) }, 'Master')));
    const gemsHint = el('div.bvw-note', 'Find raw gems in cracked ore veins (and with a Gem Sifter); polish them in the Polishing Works for 3 points each.');
    body.append(el('div.bvw', tabs, pts, head, grid, mastery, gemsHint));
  }

  const subtitle = () => `${MACHINES[current].name} · gem-paid skills for every ${MACHINES[current].name}`;
  function open(type) {
    current = MACHINES[type] ? type : (state.machines[0]?.type || 'piston');
    ctx.ui.openPanel({
      id: 'workshop', title: 'Machine Workshop', subtitle: subtitle(), accent: '#ffb52e', wide: true,
      refreshOn: ['gems:changed', 'skill:learned', 'machine:placed'],
      render,
    });
  }
  // the gem list in a skill's cost tooltip names real gems so it reads concretely
  void GEMS;
  return { open };
}
