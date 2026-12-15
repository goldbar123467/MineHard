// BEDROCK VAULT — Polishing Works (zone 'factory'): 3 polishing machines at the room's bay0..bay2 anchors + the
// Polishing panel. OWNER: gems agent. Timers are ctx.actions.tickPolish (called by gems.js every frame, every zone).
//
//   createPolishing(ctx) → { build(), open(bay?), update(dt, t), bays, bayState(i), collect(i) }
// Test hooks: polish-start-<bay>-<gemId>, polish-collect-<bay>, polish-collect-all, polish-unlock.

import * as THREE from 'three';
import { GEMS, POLISH, RARITIES, BONUS } from '../core/data.js';
import { el, injectStyle, fmt } from '../ui/dom.js';
import { M } from '../world/mats.js';
import { gemIcon, rarityChip, createGemModel } from './gemArt.js';
import { sortIds } from './pricing.js';
import { mergeByMaterial, collapseJoints } from './bake.js';

const ACCENT = '#5ee0ff';
const MACHINE_YAW = [-0.5, -0.42, 0.5]; // turned so the wheel face (axle along X) reads from the entrance
const CSS = `
.bv-pw { display: flex; flex-direction: column; gap: 14px; }
.bv-pw-bays { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.bv-pw-bay { position: relative; border-radius: 10px; padding: 12px; min-height: 150px; display: flex; flex-direction: column; gap: 8px; box-sizing: border-box;
  background: linear-gradient(180deg, rgba(255,255,255,0.045), rgba(0,0,0,0.25)); border: 1px solid rgba(255,255,255,0.09); }
.bv-pw-bay .hd { display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--bv-muted); }
.bv-pw-bay .hd b { color: var(--bv-text); font-size: 13px; }
.bv-pw-bay.empty { border-style: dashed; border-color: rgba(94,224,255,0.3); }
.bv-pw-bay.empty .mid { flex: 1; display: flex; align-items: center; justify-content: center; text-align: center; color: var(--bv-muted); font-size: 13px; line-height: 1.4; }
.bv-pw-bay.busy { border-color: color-mix(in srgb, var(--gc) 45%, transparent); background: linear-gradient(180deg, color-mix(in srgb, var(--gc) 10%, transparent), rgba(0,0,0,0.3)); }
.bv-pw-bay.ready { border-color: var(--bv-good); box-shadow: 0 0 18px rgba(110,227,154,0.22), inset 0 0 22px color-mix(in srgb, var(--gc) 14%, transparent); }
.bv-pw-bay.locked { background: repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0 10px, transparent 10px 20px); border-color: rgba(255,255,255,0.08); }
.bv-pw-bay .row { display: flex; align-items: center; gap: 10px; }
.bv-pw-bay .arrow { color: var(--gc); font-size: 20px; font-weight: 800; }
.bv-pw-bay .nm { font-size: 15px; font-weight: 700; }
.bv-pw-bay .sub { font-size: 12px; color: var(--bv-muted); }
.bv-pw-bar { position: relative; height: 10px; border-radius: 5px; background: rgba(0,0,0,0.5); overflow: hidden; border: 1px solid rgba(255,255,255,0.1); }
.bv-pw-bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: linear-gradient(90deg, color-mix(in srgb, var(--gc) 55%, #000), var(--gc)); box-shadow: 0 0 8px var(--gc); }
.bv-pw-time { display: flex; justify-content: space-between; font-size: 12px; color: var(--bv-muted); font-variant-numeric: tabular-nums; }
.bv-pw-time b { color: var(--bv-text); }
.bv-pw-bay .ok { color: var(--bv-good); font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; font-size: 13px; }
.bv-pw-bay .bv-btn { width: 100%; margin-top: auto; }
.bv-pw-lock { font-size: 30px; text-align: center; color: var(--bv-muted); margin-top: 6px; }
.bv-pw-h { display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bv-pw-h span { letter-spacing: 0.04em; text-transform: none; }
.bv-pw-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 10px; }
.bv-pw-gem { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; padding: 10px 12px; border-radius: 10px; align-items: center;
  background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.08); border-left: 3px solid var(--rc); }
.bv-pw-gem .icons { display: flex; align-items: center; gap: 6px; grid-row: span 2; }
.bv-pw-gem .icons .to { color: var(--bv-muted); font-size: 14px; }
.bv-pw-gem .t1 { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 15px; }
.bv-pw-gem .vals { font-size: 13px; color: var(--bv-muted); display: flex; flex-wrap: wrap; gap: 4px 12px; }
.bv-pw-gem .vals b { color: var(--bv-gold); } .bv-pw-gem .vals .up { color: var(--bv-good); font-weight: 800; }
.bv-pw-gem .vals .cost b { color: var(--bv-shard); }
.bv-pw-gem .acts { grid-column: 1 / -1; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; font-size: 12px; color: var(--bv-muted); }
.bv-pw-gem .acts .bv-btn { padding: 6px 12px; font-size: 13px; }
.bv-pw-gem .acts .why { color: #ffcf8a; }
.bv-pw-empty { color: var(--bv-muted); font-size: 14px; padding: 14px; border-radius: 10px; border: 1px dashed rgba(255,255,255,0.15); text-align: center; line-height: 1.5; }
.bv-pw-foot { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 12px; border-radius: 10px; background: rgba(0,0,0,0.25); font-size: 13px; color: var(--bv-muted); }
.bv-pw-foot .gl { display: flex; gap: 8px; flex-wrap: wrap; }
.bv-pw-foot b { color: var(--bv-gold); }
`;

const LOCK_SVG = '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="#a89c8d" stroke-width="2.2"/><rect x="4.5" y="10" width="15" height="11" rx="2" fill="#a89c8d"/><circle cx="12" cy="15" r="1.8" fill="#1a1512"/></svg>';
const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60); return m ? `${m}:${String(s % 60).padStart(2, '0')}` : `${s}s`; };
export { fmtTime };

export function createPolishing(ctx) {
  injectStyle('gems-polish', CSS);
  const { state } = ctx;
  const bays = [];
  const tmpV = new THREE.Vector3();

  // ------------------------------------------------------------------ machine model (front +Z, floor origin)
  function buildMachine(i) {
    const root = new THREE.Group(); root.name = `gem-polisher-${i}`;
    const body = new THREE.Group(); body.name = 'polisher-body';
    const iron = M.darkIron(), steel = M.steel(), brass = M.brass();
    const glowMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Glow', color: '#000000', emissive: '#ffb347', emissiveIntensity: 0.6, roughness: 1 });
    const lampMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Lamp', color: '#111111', emissive: '#ffb347', emissiveIntensity: 1, roughness: 0.4 });
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
    body.add(box(1.2, 0.78, 0.8, iron, 0, 0.43, 0));
    for (const sx of [-0.52, 0.52]) for (const sz of [-0.32, 0.32]) body.add(box(0.12, 0.06, 0.12, M.rubber(), sx, 0.03, sz));
    body.add(box(1.3, 0.06, 0.9, steel, 0, 0.85, 0));
    body.add(box(0.9, 0.42, 0.02, M.iron(), 0, 0.42, 0.41)); // front panel
    body.add(box(0.86, 0.05, 0.025, glowMat, 0, 0.7, 0.42));  // glow strip (tinted by the gem)
    for (const sx of [-0.3, 0, 0.3]) body.add(box(0.2, 0.025, 0.02, M.darkIron(), sx, 0.3, 0.425)); // vents
    // motor + axle
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 16), M.iron());
    motor.rotation.z = Math.PI / 2; motor.position.set(0.42, 1.08, -0.08); body.add(motor);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16), brass);
    cap.rotation.z = Math.PI / 2; cap.position.set(0.62, 1.08, -0.08); body.add(cap);
    body.add(box(0.36, 0.2, 0.3, iron, 0.42, 0.95, -0.08));
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 10), steel);
    axle.rotation.z = Math.PI / 2; axle.position.set(0.12, 1.15, 0); body.add(axle);
    // the polishing wheel (origin on its axle, axle along X — spins about X)
    const wheel = new THREE.Group(); wheel.name = 'wheel';
    wheel.position.set(0, 1.15, 0);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 28), new THREE.MeshStandardMaterial({ name: 'Felt', color: '#d9ccb0', roughness: 1 }));
    disc.rotation.z = Math.PI / 2; wheel.add(disc);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14), brass);
    hub.rotation.z = Math.PI / 2; wheel.add(hub);
    for (let k = 0; k < 4; k++) { // marks so the spin reads
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.4, 0.03), M.darkIron());
      m.rotation.x = (k * Math.PI) / 4; wheel.add(m);
    }
    body.add(wheel);
    // splash guard over the back half of the wheel
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.16, 20, 1, true, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ name: 'Guard', color: '#3a3530', metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide }));
    guard.rotation.z = Math.PI / 2; guard.position.set(0, 1.15, 0); body.add(guard);
    // gem rest arm (the gem sits against the wheel's front)
    body.add(box(0.06, 0.3, 0.06, steel, 0, 0.98, 0.42));
    body.add(box(0.16, 0.04, 0.1, brass, 0, 1.11, 0.42));
    // status lamp
    body.add(box(0.03, 0.4, 0.03, steel, -0.52, 1.08, 0.3));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), lampMat);
    lamp.position.set(-0.52, 1.32, 0.3); body.add(lamp);
    root.add(body);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    try { mergeByMaterial(body, { skip: [wheel] }); mergeByMaterial(wheel); } catch (err) { console.warn('[gems] polisher merge failed', err); } // ~25 → ~10 draw calls

    // the gem being worked (survives the GLB swap: not inside body)
    const gemHolder = new THREE.Group(); gemHolder.name = 'gem-slot';
    gemHolder.position.set(0, 1.2, 0.42);
    root.add(gemHolder);
    // status sign above the machine
    const sc = document.createElement('canvas'); sc.width = 320; sc.height = 128;
    const tex = new THREE.CanvasTexture(sc); tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    sign.scale.set(1.2, 0.48, 1); sign.position.set(0, 2.05, 0.1);
    root.add(sign);

    const bay = { i, root, body, wheel, glowMats: [glowMat], lampMats: [lampMat], gemHolder, sign, sc, tex, spin: 0, key: null, signKey: null, sparkT: 0, doneFx: 0, gemObj: null };
    ctx.assets?.swapIn?.('gem_polisher', body)?.then?.((ok) => {
      if (!ok) return;
      bay.wheel = body.getObjectByName('wheel') || null;
      const glows = new Set();
      body.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.name?.startsWith?.('Emissive_')) glows.add(m); });
      // own copies so bays can glow different colors
      const owned = new Map();
      body.traverse((o) => {
        if (!o.isMesh) return;
        const sw = (m) => { if (!glows.has(m)) return m; if (!owned.has(m)) owned.set(m, m.clone()); return owned.get(m); };
        o.material = Array.isArray(o.material) ? o.material.map(sw) : sw(o.material);
      });
      bay.glowMats = [...owned.values()];
      // Lambert tiers: bake the plain materials into vertex colours (one mesh for the body, one for the wheel; ~24 → ~6
      // draw calls per machine); the glowing parts keep their per-bay tinted materials
      if (ctx.quality?.tier?.lambert) { try { collapseJoints(body, ['polisher-body', 'wheel'], { keepGlow: true }); } catch (err) { console.warn('[gems] polisher bake failed', err); } }
      try { mergeByMaterial(body, { skip: [bay.wheel] }); } catch (err) { console.warn('[gems] polisher merge failed', err); }
      bay.lampMats = [];
      bay.key = null; // re-apply colors
    })?.catch?.(() => {});
    return bay;
  }

  function bayState(i) {
    if (i >= state.polish.unlocked) return { kind: 'locked' };
    const b = state.polish.bays[i];
    if (!b) return { kind: 'empty' };
    if (b.left > 0) return { kind: 'busy', gem: b.gem, left: b.left, total: b.total || GEMS[b.gem].polishTime, p: 1 - b.left / (b.total || 1) };
    return { kind: 'ready', gem: b.gem };
  }

  function drawSign(bay, st) {
    const p = st.kind === 'busy' ? Math.floor(st.p * 50) : -1;
    const key = `${st.kind}|${st.gem || ''}|${p}|${st.kind === 'busy' ? Math.ceil(st.left) : ''}`;
    if (key === bay.signKey) return;
    bay.signKey = key;
    const g = bay.sc.getContext('2d');
    const W = bay.sc.width, H = bay.sc.height;
    g.clearRect(0, 0, W, H);
    const col = st.gem ? GEMS[st.gem].color : st.kind === 'locked' ? '#ff6b5a' : ACCENT;
    g.fillStyle = 'rgba(10,9,8,0.82)';
    roundRect(g, 4, 4, W - 8, H - 8, 16); g.fill();
    g.lineWidth = 4; g.strokeStyle = st.kind === 'ready' ? '#6ee39a' : col; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#a89c8d'; g.font = 'bold 24px system-ui, sans-serif';
    g.fillText(`BAY ${bay.i + 1}`, W / 2, 28);
    g.font = 'bold 34px system-ui, sans-serif';
    if (st.kind === 'locked') { g.fillStyle = '#ff9a8a'; g.fillText(`LOCKED · ${POLISH.bayCost}g`, W / 2, 74); }
    else if (st.kind === 'empty') { g.fillStyle = '#efe6da'; g.fillText('EMPTY', W / 2, 74); }
    else if (st.kind === 'ready') { g.fillStyle = '#6ee39a'; g.fillText(`${GEMS[st.gem].name} ✓`, W / 2, 74); }
    else {
      g.fillStyle = '#efe6da'; g.fillText(`${GEMS[st.gem].name} ${fmtTime(st.left)}`, W / 2, 66);
      g.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(g, 30, 96, W - 60, 14, 7); g.fill();
      g.fillStyle = col; roundRect(g, 30, 96, Math.max(14, (W - 60) * st.p), 14, 7); g.fill();
    }
    bay.tex.needsUpdate = true;
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function applyLook(bay, st) {
    const key = `${st.kind}|${st.gem || ''}`;
    if (key === bay.key) return;
    bay.key = key;
    // the gem on the rest: raw while polishing, polished when ready
    if (bay.gemObj) { bay.gemHolder.remove(bay.gemObj); bay.gemObj = null; }
    if (st.gem) {
      const obj = createGemModel(ctx, st.gem, { polished: st.kind === 'ready' });
      obj.scale.setScalar(st.kind === 'ready' ? 2.2 : 1.8);
      bay.gemHolder.add(obj);
      bay.gemObj = obj;
    }
    const c = st.gem ? GEMS[st.gem].color : st.kind === 'locked' ? '#ff4a3a' : '#ffb347';
    for (const m of bay.glowMats) m.emissive?.set?.(c);
    for (const m of bay.lampMats) m.emissive?.set?.(st.kind === 'ready' ? '#6ee39a' : c);
  }

  function build() {
    const root = ctx.rooms?.root?.('factory') || ctx.scene;
    root.updateMatrixWorld?.(true);
    for (let i = 0; i < POLISH.bays; i++) {
      const a = ctx.rooms?.anchor?.('factory', `bay${i}`);
      if (!a) continue;
      const bay = buildMachine(i);
      const local = root === ctx.scene ? a.clone() : root.worldToLocal(a.clone());
      bay.root.position.copy(local);
      bay.root.position.y += 0.026; // sit on the bay plate (rooms: 2.6 cm tall)
      bay.root.rotation.y = MACHINE_YAW[i] ?? -0.5; // 3/4 view: the wheel's face shows from the entrance
      root.add(bay.root);
      bay.world = a.clone();
      ctx.addCollider({ x: a.x, z: a.z, r: 0.78, zone: 'factory' });
      ctx.interact.register({
        id: `polish-bay-${i}`, zone: 'factory', position: new THREE.Vector3(a.x, 0.5, a.z), radius: 2.9,
        prompt: () => prompt(i), onInteract: () => open(i),
      });
      bays.push(bay);
      applyLook(bay, bayState(i));
      drawSign(bay, bayState(i));
    }
  }

  function prompt(i) {
    const st = bayState(i);
    if (st.kind === 'locked') return `Bay ${i + 1} is locked — unlock for ${POLISH.bayCost} gold`;
    if (st.kind === 'ready') return `Collect polished ${GEMS[st.gem].name}`;
    if (st.kind === 'busy') return `Polishing ${GEMS[st.gem].name} — ${fmtTime(st.left)} left`;
    const raw = Object.keys(state.gems.raw).length;
    return raw ? `Polish a raw gem (Bay ${i + 1})` : `Polishing bay ${i + 1} — no raw gems yet`;
  }

  // ------------------------------------------------------------------ panel
  let panelRefs = [];
  let shardsLabel = null, shownShards = -1, affordKey = '';
  /** What the panel's enabled buttons depend on (besides the events it listens to). */
  function affordability() {
    let k = state.gold >= POLISH.bayCost ? 'G' : 'g';
    for (const id in state.gems.raw) if (GEMS[id]) k += state.shards >= GEMS[id].polishCost ? '1' : '0';
    return k;
  }
  let panel = null;

  function open(focus = null) {
    panel = ctx.ui.openPanel({
      id: 'polish', title: 'Polishing Works', accent: ACCENT, wide: true,
      subtitle: 'Polish raw gems with ore shards — polished gems sell for about 3.5× more at the Gem Market',
      // gold / shards change many times a second while auto-miners work: re-render only when affordability flips
      refreshOn: ['polish:started', 'polish:done', 'polish:collected', 'polish:unlocked', 'gems:changed'],
      onClose: () => { panel = null; panelRefs = []; },
      render: (body, p) => render(body, p, focus),
    });
    return panel;
  }

  function collect(i) {
    const st = bayState(i);
    const r = ctx.actions.collectPolish(i);
    if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
    ctx.ui.toast(`Collected polished ${GEMS[r.gem].name} — worth ${GEMS[r.gem].polished}g`, 'good');
    ctx.audio?.play?.('equip', { up: true });
    const bay = bays[i];
    if (bay && ctx.zones?.current === 'factory') {
      const p = bay.gemHolder.getWorldPosition(tmpV).clone();
      ctx.fx?.burst?.({ position: p, normal: new THREE.Vector3(0, 1, 0), color: GEMS[st.gem || r.gem].color, count: 18, speed: 2.4, size: 0.08, gravity: 1, life: 0.9, kind: 'glint', spread: 1 });
    }
  }

  function render(body, p, focus) {
    panelRefs = [];
    affordKey = affordability();
    shownShards = state.shards;
    const root = el('div.bv-pw');
    const readyBays = [];
    for (let i = 0; i < POLISH.bays; i++) if (bayState(i).kind === 'ready') readyBays.push(i);
    // --- bays
    const baysEl = el('div.bv-pw-bays');
    for (let i = 0; i < POLISH.bays; i++) {
      const st = bayState(i);
      const hd = el('div.hd', el('b', `Bay ${i + 1}`), el('span', { busy: 'Polishing', empty: 'Empty', ready: 'Ready', locked: 'Locked' }[st.kind]));
      if (st.kind === 'locked') {
        const can = state.gold >= POLISH.bayCost;
        baysEl.appendChild(el('div.bv-pw-bay.locked', hd,
          el('div.bv-pw-lock', { html: LOCK_SVG }),
          el('div.sub', { style: { textAlign: 'center' } }, 'A third machine — polish more gems at once'),
          el('button.bv-btn.gold', { 'data-test': 'polish-unlock', disabled: !can || i !== state.polish.unlocked, onclick: () => {
            const r = ctx.actions.unlockBay();
            if (r.ok) { ctx.ui.toast(`Bay ${i + 1} unlocked!`, 'gold'); ctx.audio?.play?.('anvil', { level: 2 }); } else ctx.ui.toast(r.reason, 'bad');
          } }, can ? `Unlock · ${POLISH.bayCost}g` : `Unlock · ${POLISH.bayCost}g (need ${fmt.int(POLISH.bayCost - state.gold)} more)`)));
        continue;
      }
      if (st.kind === 'empty') {
        baysEl.appendChild(el('div.bv-pw-bay.empty', hd, el('div.mid', 'Empty — pick a raw gem below', el('br'), 'and choose this bay')));
        continue;
      }
      const g = GEMS[st.gem];
      if (st.kind === 'busy') {
        const fill = el('i');
        const left = el('b', fmtTime(st.left));
        const pct = el('span', `${Math.floor(st.p * 100)}%`);
        panelRefs.push({ i, fill, left, pct });
        fill.style.width = `${st.p * 100}%`;
        baysEl.appendChild(el('div.bv-pw-bay.busy', { style: { '--gc': g.color } }, hd,
          el('div.row', gemIcon(st.gem, { size: 44 }), el('span.arrow', '→'), gemIcon(st.gem, { polished: true, size: 44, dim: true }),
            el('div', el('div.nm', g.name), el('div.sub', `→ worth ${g.polished}g`))),
          el('div.bv-pw-bar', fill),
          el('div.bv-pw-time', pct, el('span', left, ' left'))));
        continue;
      }
      baysEl.appendChild(el('div.bv-pw-bay.ready', { style: { '--gc': g.color } }, hd,
        el('div.row', gemIcon(st.gem, { polished: true, size: 56 }), el('div', el('div.nm', `Polished ${g.name}`), el('div.ok', 'Ready ✓'), el('div.sub', `Worth ${g.polished}g · was ${g.raw}g raw`))),
        el('button.bv-btn.good', { 'data-test': `polish-collect-${i}`, onclick: () => collect(i) }, 'Collect')));
    }
    if (readyBays.length > 1) {
      root.appendChild(el('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
        el('button.bv-btn.good', { 'data-test': 'polish-collect-all', onclick: () => { for (const i of readyBays) collect(i); } }, `Collect all (${readyBays.length})`)));
    }
    root.appendChild(baysEl);

    // --- raw gems to polish
    const free = [];
    for (let i = 0; i < state.polish.unlocked; i++) if (!state.polish.bays[i]) free.push(i);
    const pref = focus != null && free.includes(focus) ? focus : free[0];
    const raws = sortIds(Object.keys(state.gems.raw).filter((id) => GEMS[id] && state.gems.raw[id] > 0));
    shardsLabel = el('span', `Ore shards: ${fmt.int(state.shards)} ◆`);
    root.appendChild(el('div.bv-pw-h', 'Raw gems in your bag', shardsLabel));
    if (!raws.length) {
      root.appendChild(el('div.bv-pw-empty', 'No raw gems yet. Every chest in the mine holds 1–2 raw gems (rarer rocks give more), and monsters in The Deep drop them too.'));
    } else {
      const list = el('div.bv-pw-list');
      for (const id of raws) {
        const g = GEMS[id];
        const n = state.gems.raw[id];
        const canPay = state.shards >= g.polishCost;
        const acts = el('div.acts');
        if (!state.polish.unlocked || !free.length) acts.appendChild(el('span.why', 'All bays are busy — wait or collect'));
        else if (!canPay) acts.appendChild(el('span.why', `Need ${g.polishCost - state.shards} more ore shards`));
        else acts.appendChild(el('span', 'Polish in:'));
        for (const b of free) {
          acts.appendChild(el(`button.bv-btn${b === pref ? '.good' : ''}`, { 'data-test': `polish-start-${b}-${id}`, disabled: !canPay, onclick: () => {
            const r = ctx.actions.startPolish(b, id);
            if (r.ok) ctx.ui.toast(`Bay ${b + 1}: polishing ${g.name} (${fmtTime(Math.round(g.polishTime * BONUS.polish))})`, 'good'); // sound: audio 'polishStart'
            else ctx.ui.toast(r.reason, 'bad');
          } }, `Bay ${b + 1}`));
        }
        list.appendChild(el('div.bv-pw-gem', { style: { '--rc': RARITIES[g.rarity].color } },
          el('div.icons', gemIcon(id, { size: 46, count: n }), el('span.to', '→'), gemIcon(id, { polished: true, size: 46 })),
          el('div.t1', g.name, rarityChip(g.rarity), el('span', { style: { color: 'var(--bv-muted)', fontWeight: 400, fontSize: '13px' } }, `×${n}`)),
          el('div.vals',
            el('span', 'Value ', el('b', `${g.raw}g`), ' → ', el('b', `${g.polished}g`), ' ', el('span.up', `+${g.polished - g.raw}g`)),
            el('span.cost', 'Cost ', el('b', `${g.polishCost} ◆`), ` · ${fmtTime(Math.round(g.polishTime * BONUS.polish))}`)),
          acts));
      }
      root.appendChild(list);
    }

    // --- polished summary
    const pol = sortIds(Object.keys(state.gems.polished).filter((id) => state.gems.polished[id] > 0));
    const worth = pol.reduce((a, id) => a + GEMS[id].polished * state.gems.polished[id], 0);
    root.appendChild(el('div.bv-pw-foot',
      pol.length ? el('div.gl', ...pol.map((id) => gemIcon(id, { polished: true, size: 30, count: state.gems.polished[id] }))) : null,
      pol.length ? el('span', 'Polished gems worth ', el('b', `${fmt.int(worth)}g`), ' — sell them at the Gem Market (Mara, Old Brann and Quill).')
        : el('span', 'Polishing keeps running while you mine — come back when the bays glow green.')));
    body.appendChild(root);
  }

  // ------------------------------------------------------------------ events + animation
  ctx.events.on('polish:done', ({ bay }) => {
    const b = bays[bay];
    const id = state.polish.bays[bay]?.gem;
    if (b && id && ctx.zones?.current === 'factory') {
      b.doneFx = 1.2;
      const p = b.gemHolder.getWorldPosition(new THREE.Vector3());
      ctx.fx?.burst?.({ position: p, normal: new THREE.Vector3(0, 1, 0), color: GEMS[id].color, count: 34, speed: 3, size: 0.1, gravity: 1.2, life: 1.2, kind: 'glint', spread: 1 });
      ctx.fx?.burst?.({ position: p, normal: new THREE.Vector3(0, 1, 0), color: '#ffffff', count: 14, speed: 5, life: 0.5, kind: 'spark', spread: 0.9 });
      ctx.fx?.flashLight?.(p, GEMS[id].color, 18, 0.5);
    }
    if (id) {
      const where = ctx.zones?.current === 'factory' ? `Bay ${bay + 1}` : 'the Polishing Works';
      ctx.ui.toast(`✦ ${GEMS[id].name} polished! Collect it at ${where}`, 'good', 3200); // sound: audio 'polishDone'
    }
  });

  // the fx light pool keeps a reference to the position: one stable vector per bay
  function lightPos(bay) { if (!bay.lightPos) { bay.lightPos = bay.gemHolder.getWorldPosition(new THREE.Vector3()); bay.lightPos.y += 0.25; bay.lightPos.z += 0.35; } return bay.lightPos; }

  function update(dt, t) {
    // live progress bars in the open panel
    if (panel && ctx.ui.isPanelOpen('polish')) {
      if (affordability() !== affordKey) { panel.rerender(); }
      else if (shardsLabel && shownShards !== state.shards) { shownShards = state.shards; shardsLabel.textContent = `Ore shards: ${fmt.int(state.shards)} ◆`; }
      for (const r of panelRefs) {
        const st = bayState(r.i);
        if (st.kind !== 'busy') continue;
        r.fill.style.width = `${(st.p * 100).toFixed(1)}%`;
        r.left.textContent = fmtTime(st.left);
        r.pct.textContent = `${Math.floor(st.p * 100)}%`;
      }
    }
    if (ctx.zones?.current !== 'factory') return;
    for (const bay of bays) {
      const st = bayState(bay.i);
      applyLook(bay, st);
      drawSign(bay, st);
      const working = st.kind === 'busy';
      bay.spin += ((working ? 16 : bay.doneFx > 0 ? 6 : 0) - bay.spin) * (1 - Math.exp(-dt * 2.2));
      if (bay.wheel) bay.wheel.rotation.x -= bay.spin * dt;
      bay.doneFx = Math.max(0, bay.doneFx - dt);
      const pulse = 0.5 + 0.5 * Math.sin(t * (st.kind === 'ready' ? 4 : 2.2) + bay.i);
      const gi = st.kind === 'locked' ? 0.2 : st.kind === 'empty' ? 0.25 + 0.1 * pulse : st.kind === 'busy' ? 0.55 + 0.3 * pulse : 0.6 + 0.55 * pulse;
      for (const m of bay.glowMats) m.emissiveIntensity = gi + bay.doneFx * 1.5;
      for (const m of bay.lampMats) m.emissiveIntensity = st.kind === 'ready' ? 0.3 + 0.9 * pulse : st.kind === 'busy' ? 0.8 : 0.35;
      if (bay.gemObj) {
        if (st.kind === 'ready') { bay.gemObj.rotation.y += dt * 1.4; bay.gemObj.rotation.x = 0.5; bay.gemObj.position.set(0, 0.16 + Math.sin(t * 2.4 + bay.i) * 0.03, 0.06); }
        else { bay.gemObj.rotation.y += dt * 0.5; bay.gemObj.position.set(Math.sin(t * 25) * 0.003, 0, 0); }
      }
      if (working) {
        bay.sparkT -= dt;
        if (bay.sparkT <= 0) {
          bay.sparkT = 0.12 + Math.random() * 0.12;
          const p = bay.gemHolder.getWorldPosition(tmpV);
          p.z -= 0.04; p.y += 0.02;
          ctx.fx?.burst?.({ position: p, normal: new THREE.Vector3(0, 0.6, 1).normalize(), color: GEMS[st.gem].color, count: 3, speed: 1.8, size: 0.05, gravity: 3, life: 0.45, kind: 'glint', spread: 0.6 });
        }
        ctx.fx?.requestLight?.(lightPos(bay), GEMS[st.gem].color, 2.2 + pulse);
      } else if (st.kind === 'ready') {
        ctx.fx?.requestLight?.(lightPos(bay), GEMS[st.gem].color, 1.0 + 0.8 * pulse);
      }
    }
  }

  return { build, open, update, bays, bayState, collect };
}
