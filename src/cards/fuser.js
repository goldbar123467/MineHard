// BEDROCK VAULT — the Card Fuser station: feed it 3 cards of one rarity, get 1 random card of the next rarity.
// OWNER: lead. Model + sign + interaction + panel live here; the rule is ctx.actions.fuseCards (core/actions.js).
//
//   ctx.fuser.open()     the Fuser panel (also: E at the station)
// Test hooks: fuser-tab-<rarity>, fuser-pick-<uid>, fuser-fill, fuser-fuse, fuser-equip, fuser-again.

import * as THREE from 'three';
import { el, injectStyle } from '../ui/dom.js';
import { LAYOUT, CARDS, RARITIES, FUSE_COUNT, FUSE_NEXT, fusePool } from '../core/data.js';
import { cardElement } from './cardArt.js';

const CSS = `
.bv-fz { display: flex; flex-direction: column; gap: 14px; }
.bv-fz-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
.bv-fz-tab { all: unset; cursor: pointer; padding: 8px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.12); font-size: 14px; color: var(--bv-muted); display: flex; gap: 8px; align-items: center; }
.bv-fz-tab b { color: var(--fc); } .bv-fz-tab .ar { color: var(--bv-muted); } .bv-fz-tab .tc { color: var(--tc); font-weight: 700; }
.bv-fz-tab.on { border-color: var(--bv-amber); background: rgba(255,179,71,0.12); color: var(--bv-text); }
.bv-fz-tab .cnt { font-size: 12px; padding: 1px 7px; border-radius: 9px; background: rgba(255,255,255,0.08); }
.bv-fz-tab .cnt.ok { background: rgba(110,227,154,0.2); color: var(--bv-good); }
.bv-fz-machine { display: flex; align-items: center; justify-content: center; gap: 14px; padding: 16px; border-radius: 12px; flex-wrap: wrap;
  background: radial-gradient(ellipse at 50% 40%, rgba(255,179,71,0.08), rgba(0,0,0,0.3)); border: 1px solid rgba(255,255,255,0.07); }
.bv-fz-slot { width: 128px; height: 178px; border-radius: 10px; border: 2px dashed rgba(255,255,255,0.22); display: flex; align-items: center; justify-content: center;
  color: var(--bv-muted); font-size: 13px; text-align: center; padding: 8px; box-sizing: border-box; cursor: pointer; position: relative; }
.bv-fz-slot.filled { border: none; padding: 0; } .bv-fz-slot.filled .bv-card { font-size: 8.4px; }
.bv-fz-slot.filled::after { content: '✕'; position: absolute; top: -8px; right: -8px; width: 22px; height: 22px; border-radius: 50%; background: #2a2420; border: 1px solid rgba(255,255,255,0.3);
  display: flex; align-items: center; justify-content: center; font-size: 12px; color: var(--bv-text); }
.bv-fz-plus { font-size: 24px; color: var(--bv-muted); font-weight: 800; } .bv-fz-arrow { font-size: 34px; color: var(--bv-amber); font-weight: 800; }
.bv-fz-out { width: 138px; height: 192px; border-radius: 12px; border: 2px solid var(--oc); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
  background: radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--oc) 35%, transparent), rgba(0,0,0,0.6)); box-shadow: 0 0 24px color-mix(in srgb, var(--oc) 40%, transparent); text-align: center; padding: 10px; box-sizing: border-box; }
.bv-fz-out .q { font-size: 54px; font-weight: 900; color: var(--oc); text-shadow: 0 0 20px var(--oc); line-height: 1; }
.bv-fz-out .r { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--oc); font-weight: 800; }
.bv-fz-out .p { font-size: 11px; color: var(--bv-muted); line-height: 1.3; }
.bv-fz-actions { display: flex; gap: 10px; justify-content: center; align-items: center; flex-wrap: wrap; }
.bv-fz-go { font-size: 18px; font-weight: 800; padding: 10px 34px; letter-spacing: 0.08em; }
.bv-fz-warn { text-align: center; font-size: 13px; color: #ffcf8a; min-height: 18px; }
.bv-fz-h { font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bv-fz-grid { display: flex; flex-wrap: wrap; gap: 10px; }
.bv-fz-pick { position: relative; cursor: pointer; border-radius: 10px; transition: transform 0.12s; }
.bv-fz-pick:hover { transform: translateY(-3px); } .bv-fz-pick .bv-card { font-size: 7.4px; }
.bv-fz-pick.sel { outline: 3px solid var(--bv-amber); outline-offset: 2px; opacity: 0.55; }
.bv-fz-pick .tagx { position: absolute; left: 6px; bottom: 6px; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 4px; background: rgba(0,0,0,0.75); color: var(--bv-amber); z-index: 9; }
.bv-fz-empty { color: var(--bv-muted); font-size: 14px; padding: 10px 0; }
.bv-fz-result { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 8px 0 4px; }
/* the fused card pops in face-on (no rotateY: it has no back, so a turn would show its face mirrored) */
.bv-fz-result .big { animation: bv-fz-pop 0.7s cubic-bezier(.2,1.4,.4,1); } .bv-fz-result .big .bv-card { font-size: 12px; }
.bv-fz-result .t { font-size: 22px; font-weight: 800; color: var(--oc); text-shadow: 0 0 18px var(--oc); }
@keyframes bv-fz-pop { 0% { transform: scale(0.2) rotate(-8deg); opacity: 0; filter: brightness(3); } 60% { filter: brightness(1.6); } 100% { transform: none; opacity: 1; filter: none; } }
`;

const TABS = Object.keys(FUSE_NEXT); // common, rare, epic

export function create(ctx) {
  injectStyle('fuser', CSS);
  const { state } = ctx;
  const L = LAYOUT.fuser;

  // ------------------------------------------------------------------ model
  const group = new THREE.Group();
  group.name = 'card-fuser';
  group.position.set(L.x, 0, L.z);
  group.rotation.y = L.facing;
  const iron = new THREE.MeshStandardMaterial({ color: '#2c2724', metalness: 0.75, roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: '#b5893a', metalness: 0.85, roughness: 0.35 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.36, 24), iron);
  base.position.y = 0.18;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 8, 40), brass);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.36;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.95, 12), iron);
  pillar.position.y = 0.8;
  const orbMat = new THREE.MeshStandardMaterial({ color: '#1a1410', emissive: new THREE.Color(RARITIES.rare.color), emissiveIntensity: 1.6, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 });
  // the Blender model (fuser_base / fuser_ring GLBs) puts the orb in a claw cup at the back: y 1.5, z -0.25
  const ORB = new THREE.Vector3(0, 1.5, -0.25);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), orbMat);
  orb.position.copy(ORB);
  const ring = new THREE.Group();
  ring.position.copy(ORB);
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.028, 8, 40), brass));
  const slotMats = [];
  const slots = [];
  for (let i = 0; i < FUSE_COUNT; i++) {
    const a = (i / FUSE_COUNT) * Math.PI * 2 + Math.PI / 6;
    const m = new THREE.MeshStandardMaterial({ color: '#141110', emissive: new THREE.Color(RARITIES.common.color), emissiveIntensity: 0.4 });
    slotMats.push(m);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.04), m);
    s.position.set(Math.sin(a) * 0.68, 0.62, Math.cos(a) * 0.68);
    s.rotation.y = a; s.rotation.x = -0.35;
    slots.push(s);
  }
  // sign
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128;
  const g = sc.getContext('2d');
  g.fillStyle = '#2a1b10'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#b5893a'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#ffcf7a'; g.font = 'bold 62px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('CARD FUSER', 256, 68);
  const signTex = new THREE.CanvasTexture(sc); signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
  sign.position.set(0, 2.18, -0.78); // hangs from the gantry crossbar
  const body = new THREE.Group(); // procedural fallback — replaced by the Blender model when it loads
  body.add(base, rim, pillar, ...slots);
  group.add(body, orb, ring, sign);
  group.traverse((o) => { if (o.isMesh && o !== sign) { o.castShadow = true; o.receiveShadow = true; } });
  // Blender model: base + spinning gyroscope; its glowing card slots (Emissive_Slot) are tinted per rarity
  let glbSlotMats = [];
  ctx.assets?.swapIn?.('fuser_base', body)?.then?.((ok) => {
    if (!ok) return;
    const found = new Set();
    body.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.name?.startsWith?.('Emissive_Slot')) found.add(m); });
    glbSlotMats = [...found];
    setOrbColor();
  })?.catch?.(() => {});
  ctx.assets?.swapIn?.('fuser_ring', ring)?.catch?.(() => {});
  ctx.scene.add(group);
  ctx.addCollider({ x: L.x, z: L.z, r: 1.15 });

  // ------------------------------------------------------------------ panel state
  let tab = null;
  let picked = [];
  let lastResult = null;
  let fuseFx = 0;

  const eligible = (r) => state.cards.filter((c) => CARDS[c.id]?.rarity === r && !ctx.actions.isEquipped(c.uid));
  const copies = (id) => state.cards.filter((c) => c.id === id).length;
  function defaultTab() { return TABS.find((r) => eligible(r).length >= FUSE_COUNT) || TABS.find((r) => eligible(r).length) || 'common'; }

  /** Spares first (duplicates), then the lowest-level, least useful cards. */
  function autoFill() {
    const score = (c) => ctx.actions.cardScore?.(c) ?? c.level;
    // 1) spare copies only — always leave your best copy of every card
    const spares = [];
    const byId = new Map();
    for (const c of state.cards) { if (!byId.has(c.id)) byId.set(c.id, []); byId.get(c.id).push(c); }
    for (const list of byId.values()) {
      if (CARDS[list[0].id]?.rarity !== tab) continue;
      list.sort((a, b) => ctx.actions.isEquipped(b.uid) - ctx.actions.isEquipped(a.uid) || score(b) - score(a));
      for (const c of list.slice(1)) if (!ctx.actions.isEquipped(c.uid) && !picked.includes(c.uid)) spares.push(c);
    }
    spares.sort((a, b) => score(a) - score(b));
    for (const c of spares) { if (picked.length >= FUSE_COUNT) return; picked.push(c.uid); }
    // 2) then your least useful single copies
    const rest = eligible(tab).filter((c) => !picked.includes(c.uid)).sort((a, b) => score(a) - score(b));
    for (const c of rest) { if (picked.length >= FUSE_COUNT) return; picked.push(c.uid); }
  }

  function setOrbColor() {
    const next = FUSE_NEXT[tab] || 'rare';
    orbMat.emissive.set(RARITIES[next].color);
    slotMats.forEach((m, i) => { m.emissive.set(RARITIES[tab || 'common'].color); m.emissiveIntensity = i < picked.length ? 1.6 : 0.35; });
    for (const m of glbSlotMats) { m.emissive?.set?.(RARITIES[tab || 'common'].color); m.emissiveIntensity = 0.6 + picked.length * 0.45; }
  }

  function open() {
    tab = defaultTab();
    picked = [];
    lastResult = null;
    ctx.ui.openPanel({
      id: 'fuser', title: 'Card Fuser', accent: '#c061ff', wide: true,
      subtitle: `Fuse ${FUSE_COUNT} cards of the same rarity into 1 random card of the next rarity`,
      refreshOn: ['cards:changed'],
      onClose: () => { picked = []; setOrbColor(); },
      render,
    });
  }

  function render(body, panel) {
    picked = picked.filter((u) => eligible(tab).some((c) => c.uid === u));
    setOrbColor();
    const root = el('div.bv-fz');
    if (lastResult) { root.appendChild(resultView(panel)); body.appendChild(root); return; }
    const next = FUSE_NEXT[tab];
    const nc = RARITIES[next].color;

    root.appendChild(el('div.bv-fz-tabs', ...TABS.map((r) => {
      const n = eligible(r).length;
      return el(`button.bv-fz-tab${r === tab ? '.on' : ''}`, { 'data-test': `fuser-tab-${r}`, style: { '--fc': RARITIES[r].color, '--tc': RARITIES[FUSE_NEXT[r]].color },
        onclick: () => { tab = r; picked = []; panel.rerender(); } },
      el('b', RARITIES[r].name), el('span.ar', '→'), el('span.tc', RARITIES[FUSE_NEXT[r]].name), el(`span.cnt${n >= FUSE_COUNT ? '.ok' : ''}`, String(n)));
    })));

    // the machine: 3 inputs → output
    const machine = el('div.bv-fz-machine');
    for (let i = 0; i < FUSE_COUNT; i++) {
      if (i) machine.appendChild(el('span.bv-fz-plus', '+'));
      const c = state.cards.find((x) => x.uid === picked[i]);
      machine.appendChild(c
        ? el('div.bv-fz-slot.filled', { title: 'Remove', onclick: () => { picked.splice(i, 1); panel.rerender(); } }, cardElement(c, { size: 'sm' }))
        : el('div.bv-fz-slot', `Pick a ${RARITIES[tab].name.toLowerCase()} card below`));
    }
    machine.appendChild(el('span.bv-fz-arrow', '→'));
    const possible = fusePool(next).map((id) => CARDS[id].name);
    machine.appendChild(el('div.bv-fz-out', { style: { '--oc': nc } }, el('div.q', '?'), el('div.r', `1 ${RARITIES[next].name} card`),
      el('div.p', possible.length > 4 ? `${possible.slice(0, 4).join(', ')} …` : possible.join(', '))));
    root.appendChild(machine);

    // warnings + buttons
    const sel = picked.map((u) => state.cards.find((c) => c.uid === u)).filter(Boolean);
    const warns = [];
    const lastCopies = sel.filter((c) => copies(c.id) - sel.filter((x) => x.id === c.id).length < 1);
    if (lastCopies.length) warns.push(`You'll lose your only ${[...new Set(lastCopies.map((c) => CARDS[c.id].name))].join(', ')}`);
    if (sel.some((c) => c.level > 1)) warns.push('Upgraded cards lose their levels');
    root.appendChild(el('div.bv-fz-warn', warns.join(' · ')));
    root.appendChild(el('div.bv-fz-actions',
      el('button.bv-btn', { 'data-test': 'fuser-fill', disabled: picked.length >= FUSE_COUNT || eligible(tab).length <= picked.length, onclick: () => { autoFill(); panel.rerender(); } }, 'Auto-fill (spares first)'),
      el('button.bv-btn.gold.bv-fz-go', { 'data-test': 'fuser-fuse', disabled: picked.length !== FUSE_COUNT, onclick: () => fuse(panel) }, picked.length === FUSE_COUNT ? '✦ FUSE' : `FUSE (${picked.length}/${FUSE_COUNT})`),
    ));

    // the cards you can feed in
    const list = eligible(tab).slice().sort((a, b) => (copies(b.id) > 1) - (copies(a.id) > 1) || a.id.localeCompare(b.id) || a.level - b.level);
    root.appendChild(el('div.bv-fz-h', `Your ${RARITIES[tab].name.toLowerCase()} cards (equipped cards are kept safe)`));
    if (!list.length) root.appendChild(el('div.bv-fz-empty', `No unequipped ${RARITIES[tab].name.toLowerCase()} cards yet — open more chests.`));
    else root.appendChild(el('div.bv-fz-grid', ...list.map((c) => {
      const on = picked.includes(c.uid);
      const n = copies(c.id);
      return el(`div.bv-fz-pick${on ? '.sel' : ''}`, { 'data-test': `fuser-pick-${c.uid}`, onclick: () => {
        if (on) picked = picked.filter((u) => u !== c.uid); else if (picked.length < FUSE_COUNT) picked.push(c.uid);
        panel.rerender();
      } }, cardElement(c, { size: 'sm' }), n > 1 ? el('span.tagx', `spare · ×${n}`) : null);
    })));
    body.appendChild(root);
  }

  function resultView(panel) {
    const c = lastResult;
    const oc = RARITIES[CARDS[c.id].rarity].color;
    const owned = state.cards.find((x) => x.uid === c.uid);
    const equipped = owned && ctx.actions.isEquipped(c.uid);
    return el('div.bv-fz-result', { style: { '--oc': oc } },
      el('div.t', `${RARITIES[CARDS[c.id].rarity].name} card!`),
      el('div.big', cardElement(c, { size: 'lg', badge: 'NEW' })),
      el('div.bv-fz-actions',
        owned ? el('button.bv-btn.good', { 'data-test': 'fuser-equip', disabled: equipped, onclick: () => {
          let r = ctx.actions.equipCard(c.uid);
          if (!r.ok && state.equipped.every((u) => u != null)) r = ctx.actions.equipCard(c.uid, 0);
          ctx.ui.toast(r.ok ? `Equipped ${CARDS[c.id].name}` : r.reason, r.ok ? 'good' : 'bad');
          panel.rerender();
        } }, equipped ? 'Equipped ✓' : 'Equip it') : null,
        el('button.bv-btn.gold', { 'data-test': 'fuser-again', onclick: () => { lastResult = null; tab = defaultTab(); picked = []; panel.rerender(); } }, 'Fuse more')));
  }

  function fuse(panel) {
    const res = ctx.actions.fuseCards(picked);
    if (!res.ok) { ctx.ui.toast(res.reason, 'bad'); return; }
    picked = [];
    lastResult = res.card;
    fuseFx = 1.4;
    const rar = CARDS[res.card.id].rarity;
    orbMat.emissive.set(RARITIES[rar].color);
    try {
      const p = orb.getWorldPosition(new THREE.Vector3());
      ctx.fx?.burst?.({ position: p, normal: new THREE.Vector3(0, 1, 0), color: RARITIES[rar].color, count: 40, speed: 4, size: 0.12, gravity: 2, life: 1.4, kind: 'glint', spread: 1 });
      ctx.fx?.flashLight?.(p, RARITIES[rar].color, 40, 0.8);
      ctx.audio?.play?.('chest'); ctx.audio?.play?.('flip', { index: 1, rarity: rar });
    } catch { /* optional */ }
    ctx.ui.toast(`Fused into ${CARDS[res.card.id].name}!`, 'gold', 3200);
    panel.rerender();
  }

  // ------------------------------------------------------------------ interaction + animation
  function start() {
    ctx.interact.register({
      id: 'fuser',
      position: new THREE.Vector3(L.x, 1.0, L.z),
      radius: 3.4,
      prompt: () => {
        const ready = TABS.filter((r) => eligible(r).length >= FUSE_COUNT);
        return ready.length ? `Use the Card Fuser — ${RARITIES[ready[0]].name} ×${FUSE_COUNT} ready` : 'Use the Card Fuser';
      },
      onInteract: open,
    });
    setOrbColor();
  }

  let t = 0;
  function update(dt) {
    t += dt;
    fuseFx = Math.max(0, fuseFx - dt);
    const ready = TABS.some((r) => eligible(r).length >= FUSE_COUNT);
    ring.rotation.x = Math.sin(t * 0.7) * 0.35;
    ring.rotation.y += dt * (0.6 + fuseFx * 9);
    ring.rotation.z = Math.cos(t * 0.5) * 0.25;
    const pulse = 0.5 + 0.5 * Math.sin(t * (ready ? 3.2 : 1.4));
    orbMat.emissiveIntensity = 1.1 + pulse * (ready ? 1.2 : 0.4) + fuseFx * 3;
    orb.scale.setScalar(1 + fuseFx * 0.25 + pulse * 0.03);
  }

  return { open, start, update, object3D: group };
}
