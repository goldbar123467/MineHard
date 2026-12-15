// BEDROCK VAULT — Machine Workshop: gem-paid skill trees, one per machine type. OWNER: lead.
//
// Three branches (Power / Tempo / Yield) of three tiers + a Mastery capstone per type (data.js SKILL_NODES /
// SKILL_MASTERY). Paid with GEM POINTS of a rarity: a raw gem = 1 point, a polished gem = 3 (so polishing pays off).
// Skills apply to every machine of that type. Opened from a machine's pad panel ("Workshop") or ctx.workshop.open(type).
//   ctx.workshop.open(type?)   panel; tabs for every machine type
//   ctx.workshop.ready()        how many skills you could learn right now (machine types you own)
// In the mine: a Blender tinker's bench (workshop_bench) at LAYOUT.workshop — E opens the panel; its blueprint's
// gem nodes glow brighter while a skill is affordable and the amber mastery star pulses when a mastery is.
// Events: skill:learned { type, id, paid } (actions.buySkill).
import * as THREE from 'three';
import { el, injectStyle } from '../ui/dom.js';
import { MACHINES, MACHINE_ORDER, SKILL_BRANCHES, SKILL_NODES, SKILL_MASTERY, PICK_SKILLS, PICK_MASTERY, RARITIES, GEMS, LAYOUT, skillOwned, skillAvailable, skillCost, machineUnlocked } from '../core/data.js';
import { signTextures } from '../world/tex.js';
import { machineArt, machineColor } from './econ.js';

const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
// the pickaxe's own tree sits in the first tab (pseudo-type 'pickaxe')
const PICK = { name: 'Your Pickaxe', glyph: '⛏', color: '#ffd27a' };
const typeName = (t) => (t === 'pickaxe' ? PICK.name : MACHINES[t]?.name || t);
const typeColor = (t) => (t === 'pickaxe' ? PICK.color : machineColor(t));
const nodeOf = (t, id) => (t === 'pickaxe' ? { ...SKILL_NODES[id], ...PICK_SKILLS[id] } : SKILL_NODES[id]);
const masteryOf = (t) => (t === 'pickaxe' ? PICK_MASTERY : SKILL_MASTERY[t]);
const PICK_ART = `<svg viewBox="0 0 160 88" width="150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g transform="translate(70 48) rotate(-30)">
<rect x="-4" y="-8" width="8" height="64" rx="3" fill="#8a5a32"/><rect x="-5" y="34" width="10" height="20" rx="2" fill="#5a3a22"/>
<path d="M-46 -4 C-24 -20 24 -20 46 -4 L40 2 C20 -10 -20 -10 -40 2 Z" fill="#9aa3ad" stroke="#5c646c" stroke-width="1.5"/>
<rect x="-7" y="-13" width="14" height="14" rx="2" fill="#6f7780"/><rect x="-9" y="-6" width="18" height="3" fill="#c99a4a"/></g>
<path d="M128 18 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4 Z" fill="#ffd27a" opacity="0.9"/></svg>`;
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
    const name = id === 'mastery' ? masteryOf(type)?.name : nodeOf(type, id)?.name;
    ctx.ui.toast(`${typeName(type)}: learned ${name}!`, 'good', 2600);
    ctx.audio?.play?.('upgrade');
    panel?.rerender();
  }

  function render(body, panel) {
    const type = current;
    const pick = type === 'pickaxe';
    const def = pick ? PICK : MACHINES[type];
    const owned = pick ? 1 : state.machines.filter((m) => m.type === type).length;
    const tabs = el('div.bvw-tabs', ...['pickaxe', ...MACHINE_ORDER].map((t) => el(`button.bvw-tab${t === type ? '.on' : ''}${machineUnlocked(t, state) ? '' : '.locked'}`, {
      style: { '--mc': typeColor(t) }, onclick: () => { current = t; panel.rerender(); panel.setSubtitle(subtitle()); },
    }, `${t === 'pickaxe' ? PICK.glyph : MACHINES[t].glyph} ${typeName(t)}`)));
    const pts = el('div.bvw-pts', 'Your gem points:',
      ...RARITY_ORDER.map((r) => el('span.bvw-pt', { style: { '--rc': rarityColor(r) } }, RARITIES[r]?.name || r, el('b', String(ctx.actions.gemPoints(r))))),
      el('span.bvw-note', '· raw gem = 1 point, polished = 3'));
    const head = pick
      ? el('div.bvw-head', el('div', { html: PICK_ART }),
        el('div.t', el('b', 'Your Pickaxe'), el('br'), 'Skills here make your own swings stronger, faster and luckier — whichever pickaxe you hold.'))
      : el('div.bvw-head', machineArt(type, { width: 150 }),
        el('div.t', el('b', def.name), owned ? ` · ${owned} installed` : ' · none installed yet', el('br'),
          'Skills you learn here apply to every ', def.name, ' you own — now and later.'));
    const grid = el('div.bvw-grid', ...SKILL_BRANCHES.map((b) => el('div.bvw-col', { style: { '--bc': b.color } },
      el('h4', `${b.glyph} ${b.name}`),
      ...[1, 2, 3].map((tier) => { const id = `${b.id}${tier}`; return nodeCard(type, id, nodeOf(type, id), b, panel); }))));
    const M = masteryOf(type);
    const mOwned = skillOwned(state, type, 'mastery');
    const mChk = ctx.actions.canBuySkill(type, 'mastery');
    const mastery = el(`div.bvw-mastery${mOwned ? '.owned' : ''}`, { dataset: { test: `skill-${type}-mastery` } },
      el('div', el('div.nm', `★ Mastery: ${M.name}`), el('div.tx', M.text, mOwned ? '' : ' · unlocks after any two tier-3 skills')),
      mOwned ? el('span.ok', '✓ mastered') : el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, costChip(skillCost('mastery')),
        el('button.bv-btn.good', { disabled: !mChk.ok, title: mChk.ok ? '' : mChk.reason, onclick: () => learn(type, 'mastery', panel) }, 'Master')));
    const gemsHint = el('div.bvw-note', 'Find raw gems in cracked ore veins (and with a Gem Sifter); polish them in the Polishing Works for 3 points each.');
    body.append(el('div.bvw', tabs, pts, head, grid, mastery, gemsHint));
  }

  const subtitle = () => (current === 'pickaxe' ? 'Your Pickaxe · gem-paid skills for your own swings' : `${MACHINES[current].name} · gem-paid skills for every ${MACHINES[current].name}`);
  function open(type) {
    current = MACHINES[type] || type === 'pickaxe' ? type : (state.machines[0]?.type || 'pickaxe');
    ctx.ui.openPanel({
      id: 'workshop', title: 'Machine Workshop', subtitle: subtitle(), accent: '#ffb52e', wide: true,
      refreshOn: ['gems:changed', 'skill:learned', 'machine:placed'],
      render,
    });
  }
  // the gem list in a skill's cost tooltip names real gems so it reads concretely
  void GEMS;

  // ------------------------------------------------------------------ the bench in the mine
  const W = LAYOUT.workshop;
  const group = new THREE.Group();
  group.name = 'machine-workshop';
  group.position.set(W.x, 0, W.z);
  group.rotation.y = W.facing;
  const body = new THREE.Group(); // procedural stand-in until the Blender bench loads
  {
    const wood = new THREE.MeshStandardMaterial({ color: '#7a5232', roughness: 0.8 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.09, 0.85), wood); top.position.y = 0.86;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.36, 0.04), wood); board.position.set(0, 1.66, -0.44);
    const bp = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.08), new THREE.MeshStandardMaterial({ color: '#1d5cb0', roughness: 0.8 }));
    bp.position.set(-0.44, 1.62, -0.415);
    body.add(top, board, bp);
    for (const x of [-0.92, 0.92]) for (const z of [-0.32, 0.32]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.82, 0.1), wood); l.position.set(x, 0.41, z); body.add(l); }
  }
  group.add(body);
  // painted sign standing on the gantry crossbar
  const st = signTextures('MACHINE WORKSHOP', { sub: 'skill trees · paid with gems', color: '#ffb52e', glyph: '✦' });
  const signW = 1.5, signH = signW / st.aspect;
  const signMat = new THREE.MeshStandardMaterial({ name: 'Sign', map: st.map, emissiveMap: st.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.85, roughness: 0.8 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.05), [signMat.clone(), signMat.clone(), signMat.clone(), signMat.clone(), signMat, signMat.clone()]);
  for (let i = 0; i < 6; i++) if (i !== 4) { sign.material[i].map = null; sign.material[i].emissiveMap = null; sign.material[i].color.set('#3a2213'); sign.material[i].emissiveIntensity = 0; }
  sign.position.set(0, 2.79 + signH / 2, -0.48);
  group.add(sign);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  sign.castShadow = false;
  ctx.scene.add(group);
  ctx.addCollider?.({ x: W.x + Math.sin(W.facing) * -0.05, z: W.z + Math.cos(W.facing) * -0.05, r: 1.05 });
  // the blueprint's gems: own copies of their glow materials so nothing else that shares them pulses too
  const glow = { nodes: [], star: [] };
  ctx.assets?.swapIn?.('workshop_bench', body)?.then?.((ok) => {
    if (!ok) return;
    const seen = new Map();
    body.traverse((o) => {
      if (!o.isMesh) return;
      const mats = [].concat(o.material);
      const next = mats.map((m) => {
        const n = m?.name || '';
        if (!/^Emissive_(Ruby|Sapphire|Emerald|Amber)/.test(n)) return m;
        if (!seen.has(m)) {
          const c = m.clone();
          c.userData.baseEI = c.emissiveIntensity ?? 1;
          seen.set(m, c);
          (n.startsWith('Emissive_Amber') ? glow.star : glow.nodes).push(c);
        }
        return seen.get(m);
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
  })?.catch?.(() => {});

  /** Skills you could buy right now, over the machine types you own (mastery counted separately). */
  function readiness() {
    const types = ['pickaxe', ...new Set(state.machines.map((m) => m.type))];
    let nodes = 0, mastery = 0;
    for (const t of types) {
      for (const id of Object.keys(SKILL_NODES)) if (ctx.actions.canBuySkill(t, id)?.ok) nodes++;
      if (ctx.actions.canBuySkill(t, 'mastery')?.ok) mastery++;
    }
    return { nodes, mastery, any: nodes + mastery };
  }
  let ready = { nodes: 0, mastery: 0, any: 0 };
  let readyT = 0, t = 0;

  function start() {
    ctx.interact.register({
      id: 'workshop',
      position: new THREE.Vector3(W.x, 1.0, W.z),
      radius: 3.0,
      prompt: () => (ready.any ? `Machine Workshop — ${ready.any} skill${ready.any > 1 ? 's' : ''} ready to learn` : 'Machine Workshop — skill trees for your machines'),
      onInteract: () => open(),
    });
  }

  function update(dt) {
    t += dt;
    readyT -= dt;
    if (readyT <= 0) { readyT = 0.5; try { ready = readiness(); } catch { /* actions not ready */ } }
    if ((ctx.zones?.current ?? 'mine') !== 'mine') return;
    const k = ready.nodes ? 0.5 + 0.5 * Math.sin(t * 3.0) : 0;
    for (const m of glow.nodes) m.emissiveIntensity = m.userData.baseEI * (0.75 + 0.9 * k);
    const ks = ready.mastery ? 0.5 + 0.5 * Math.sin(t * 4.2) : 0.25 + 0.1 * Math.sin(t * 1.3);
    for (const m of glow.star) m.emissiveIntensity = m.userData.baseEI * (0.6 + 1.6 * ks);
  }

  return { open, start, update, ready: () => ready.any, object3D: group };
}
