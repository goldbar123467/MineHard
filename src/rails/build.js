// BEDROCK VAULT — rails: build mode (B). OWNER: rails agent.
//
// Ghost tile under the crosshair (raycast to the y = 0 floor, snapped to the TOWN grid) previewing the auto-connected
// shape: green = placeable, red = blocked / no gold, amber outline = existing track (remove). Click = place, hold +
// drag = paint a straight line, right-click (or Q) = remove (+ drag). A faded grid patch follows the cursor and the
// station platforms' track cells glow so you know where to connect. Small HUD at the bottom with costs + controls.

import * as THREE from 'three';
import { RAILS } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';
import { SHAPES, worldCell, cellWorld, inBounds, key } from './grid.js';

const CSS = `
#bv-rails-hud { position: absolute; left: 50%; bottom: 22px; transform: translate(-50%, 10px); opacity: 0; transition: opacity .18s, transform .18s;
  display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; }
#bv-rails-hud.on { opacity: 1; transform: translate(-50%, 0); }
#bv-rails-hud .card { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 7px 16px 8px; background: rgba(20,16,13,0.86);
  border: 1px solid rgba(255,179,71,0.35); border-top: 2px solid var(--bv-amber); border-radius: 6px; box-shadow: 0 6px 22px rgba(0,0,0,0.45); }
#bv-rails-hud .row { display: flex; align-items: baseline; gap: 14px; }
#bv-rails-hud .ttl { white-space: nowrap; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: var(--bv-amber); font-size: 13px; }
#bv-rails-hud .stat { font-size: 13px; color: var(--bv-text); white-space: nowrap; }
#bv-rails-hud .stat b { color: var(--bv-gold); }
#bv-rails-hud .keys { display: flex; gap: 12px; font-size: 12px; color: var(--bv-muted); }
#bv-rails-hud .keys span { white-space: nowrap; }
#bv-rails-hud .kc { display: inline-block; min-width: 14px; padding: 0 5px; margin-right: 4px; border: 1px solid rgba(255,255,255,0.32); border-bottom-width: 2px;
  border-radius: 3px; font-size: 11px; color: var(--bv-text); text-align: center; }
#bv-rails-hud .hint { font-size: 13px; padding: 3px 12px; border-radius: 12px; background: rgba(12,10,8,0.75); color: var(--bv-muted); white-space: nowrap; }
#bv-rails-hud .hint.ok { color: var(--bv-good); } #bv-rails-hud .hint.bad { color: var(--bv-bad); } #bv-rails-hud .hint.rm { color: var(--bv-amber); }
#bv-rails-hud .hint.st { color: #ffe3b0; }
`;

const GHOST_OK = new THREE.Color('#6ee39a'), GHOST_BAD = new THREE.Color('#ff6b5a'), GHOST_RM = new THREE.Color('#ffb347');
const REACH = 22;

export function createBuildMode(sys) {
  const { ctx, grid, STATIONS, stationAtCell, root } = sys;
  injectStyle('rails-build', CSS);
  let on = false;

  // ---------------------------------------------------------------------------------- 3D helpers (hidden until B)
  const helpers = new THREE.Group();
  helpers.name = 'rails-build';
  helpers.visible = false;
  root.add(helpers);

  // ghost piece (the shape the tile would take) + cell plate
  const ghostMat = new THREE.MeshBasicMaterial({ color: GHOST_OK, transparent: true, opacity: 0.5, depthWrite: false, fog: true });
  const ghost = new THREE.Mesh(sys.track.pieceGeometry('straight'), ghostMat);
  ghost.renderOrder = 3;
  const plateTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(4, 4, 56, 56);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(6, 6, 52, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex, color: GHOST_OK, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 1.96).rotateX(-Math.PI / 2), plateMat);
  plate.position.y = 0.05; plate.renderOrder = 4;
  const ghostRoot = new THREE.Group();
  ghostRoot.add(ghost, plate);
  helpers.add(ghostRoot);

  // faded grid patch around the cursor (additive lines; colours fade with distance — built once, only moved)
  const patch = (() => {
    const half = 9; // lines at odd offsets ±1..±9 around the hovered cell's centre
    const pos = [], col = [];
    const fade = (x, z) => Math.max(0, 1 - Math.hypot(x, z) / 7.5) ** 1.8 * 0.42;
    const seg = (x0, z0, x1, z1) => { pos.push(x0, 0.03, z0, x1, 0.03, z1); const a = fade(x0, z0), b = fade(x1, z1); col.push(a * 1, a * 0.8, a * 0.5, b * 1, b * 0.8, b * 0.5); };
    for (let k = -half; k <= half; k += 2) for (let s = -half; s < half; s += 2) { seg(k, s, k, s + 2); seg(s, k, s + 2, k); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.renderOrder = 2; m.frustumCulled = false;
    return m;
  })();
  helpers.add(patch);

  // station platform markers: glowing rings on each station's track cell
  const stationList = Object.values(STATIONS);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.62, 0.86, 28).rotateX(-Math.PI / 2), ringMat, stationList.length);
  rings.frustumCulled = false; rings.renderOrder = 2;
  rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(stationList.length * 3), 3);
  {
    const m4 = new THREE.Matrix4(), W = { x: 0, z: 0 };
    stationList.forEach((s, i) => { cellWorld(s.c, s.r, W); m4.makeTranslation(W.x, 0.06, W.z); rings.setMatrixAt(i, m4); });
  }
  helpers.add(rings);

  // ---------------------------------------------------------------------------------- HUD
  const L = ctx.ui.layer('rails', 3);
  const hint = el('div.hint', '');
  const statTiles = el('span.stat', '');
  const statGold = el('span.stat', '');
  const hud = el('div', { id: 'bv-rails-hud' },
    hint,
    el('div.card',
      el('div.row', el('span.ttl', 'Track builder'), statTiles, statGold),
      el('div.keys',
        el('span', el('span.kc', 'Click'), 'place · hold + drag for a line'),
        el('span', el('span.kc', 'Right-click'), el('span.kc', 'Q'), 'remove'),
        el('span', el('span.kc', 'B'), 'done'),
      ),
    ),
  );
  L.appendChild(hud);
  let hintText = '', hintCls = '';
  function setHint(text, cls) {
    if (text !== hintText) { hintText = text; hint.textContent = text; hint.style.display = text ? '' : 'none'; }
    if (cls !== hintCls) { hintCls = cls; hint.className = `hint ${cls}`; }
  }
  let lastTiles = -1, lastGold = -1;
  function refreshStats() {
    if (grid.count !== lastTiles) { lastTiles = grid.count; statTiles.textContent = `${grid.count} tile${grid.count === 1 ? '' : 's'} laid`; }
    const g = ctx.state.gold;
    if (g !== lastGold) { lastGold = g; statGold.innerHTML = `<b>${RAILS.tileCost}g</b> a tile · you have <b>${Math.floor(g)}g</b>`; }
  }

  // ---------------------------------------------------------------------------------- toggling
  function toggle(want) {
    const next = want ?? !on;
    if (next === on) return on;
    if (next) {
      if (!sys.inTown()) { ctx.ui.toast('Track building works in Undertown — take the tunnel behind the spawn', 'info', 3200); return false; }
      if (sys.ride?.active) return false;
    }
    on = next;
    helpers.visible = on;
    hud.classList.toggle('on', on);
    drag.active = false;
    lastTiles = -1; lastGold = -1;
    if (on) {
      refreshStats();
      if (!ctx.state.rails?.tiles?.length) ctx.ui.toast('Lay track between the glowing platform rings, then press E on a platform to ride', 'info', 4200);
    }
    ctx.events.emit('rails:build', { on });
    return on;
  }

  // ---------------------------------------------------------------------------------- aim
  const eye = new THREE.Vector3(), dir = new THREE.Vector3();
  const hover = { valid: false, c: 0, r: 0, x: 0, z: 0 };
  const CW = { c: 0, r: 0 }, W = { x: 0, z: 0 };
  function aim() {
    hover.valid = false;
    const p = ctx.player;
    if (!p?.getEyePosition) return;
    p.getEyePosition(eye); p.getLookDirection(dir);
    if (dir.y > -0.03) return;
    const t = -eye.y / dir.y;
    if (t > REACH) return;
    hover.x = eye.x + dir.x * t; hover.z = eye.z + dir.z * t;
    worldCell(hover.x, hover.z, CW);
    if (!inBounds(CW.c, CW.r)) { hover.valid = true; hover.c = CW.c; hover.r = CW.r; return; }
    hover.valid = true; hover.c = CW.c; hover.r = CW.r;
  }

  // ---------------------------------------------------------------------------------- drag painting
  // place: the first cell goes down on press; moving away locks an axis and the line grows tile by tile.
  const drag = { active: false, mode: 'place', c0: 0, r0: 0, axis: -1, placed: 0, blocked: 0, broke: false };
  function startDrag(mode) {
    aim();
    if (!hover.valid) return;
    drag.active = true; drag.mode = mode; drag.c0 = hover.c; drag.r0 = hover.r; drag.axis = -1; drag.placed = 0; drag.blocked = 0; drag.broke = false;
    applyCell(hover.c, hover.r, 0, true);
  }
  function applyCell(c, r, delay, first) {
    if (drag.mode === 'place') {
      if (grid.has(c, r)) return true;
      const res = sys.place(c, r, { delay });
      if (res.ok) { drag.placed++; return true; }
      if (res.gold) { if (!drag.broke) { drag.broke = true; ctx.ui.toast(res.reason, 'bad'); } drag.active = false; return false; }
      drag.blocked++;
      if (first && inBounds(c, r)) ctx.ui.toast(res.reason, 'bad', 1600);
      return true;
    }
    if (grid.has(c, r)) { sys.remove(c, r); drag.placed++; }
    return true;
  }
  function dragStep() {
    if (!drag.active || !hover.valid) return;
    const dc = hover.c - drag.c0, dr = hover.r - drag.r0;
    if (drag.axis < 0) {
      if (dc === 0 && dr === 0) return;
      drag.axis = Math.abs(dc) >= Math.abs(dr) ? 0 : 1;
    }
    const n = drag.axis === 0 ? dc : dr;
    const s = Math.sign(n);
    let order = 0;
    for (let k = 1; k <= Math.abs(n); k++) {
      const c = drag.c0 + (drag.axis === 0 ? s * k : 0), r = drag.r0 + (drag.axis === 1 ? s * k : 0);
      if (!inBounds(c, r)) break;
      if (drag.mode === 'place' && grid.has(c, r)) continue;
      if (drag.mode === 'remove' && !grid.has(c, r)) continue;
      if (!applyCell(c, r, order * 0.045, false)) break;
      order++;
      if (!drag.active) break;
    }
  }
  function endDrag() { drag.active = false; }

  window.addEventListener('mousedown', (e) => {
    if (!on || !ctx.ui.inputActive()) return;
    if (e.button === 0) startDrag('place');
    else if (e.button === 2) { e.preventDefault(); startDrag('remove'); }
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0 || e.button === 2) endDrag(); });
  window.addEventListener('blur', endDrag);
  window.addEventListener('contextmenu', (e) => { if (on) e.preventDefault(); });
  let qHeld = false;
  window.addEventListener('keydown', (e) => {
    if (!on || e.code !== 'KeyQ' || !ctx.ui.inputActive()) return;
    if (e.repeat) return;
    qHeld = true;
    startDrag('remove');
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'KeyQ' && qHeld) { qHeld = false; endDrag(); } });

  // ---------------------------------------------------------------------------------- per frame
  let pulse = 0;
  const ringCol = new THREE.Color();
  function update(dt) {
    if (!on) return;
    if (!sys.inTown()) { toggle(false); return; }
    refreshStats();
    const active = ctx.ui.inputActive();
    aim();
    if (active) dragStep();
    ghostRoot.visible = active && hover.valid;
    patch.visible = active && hover.valid;
    // station rings pulse; connected ones glow green-ish, empty ones amber
    pulse += dt;
    const k = 0.75 + 0.25 * Math.sin(pulse * 3.2);
    stationList.forEach((s, i) => {
      const has = grid.has(s.c, s.r);
      ringCol.set(has ? '#6ee39a' : '#ffb347').multiplyScalar(has ? 0.7 : k);
      rings.setColorAt(i, ringCol);
    });
    rings.instanceColor.needsUpdate = true;
    if (!hover.valid) { setHint(active ? 'Look at the floor to lay track' : '', ''); return; }

    cellWorld(hover.c, hover.r, W);
    ghostRoot.position.set(W.x, 0, W.z);
    patch.position.set(W.x, 0, W.z);
    const st = stationAtCell.get(key(hover.c, hover.r));
    if (grid.has(hover.c, hover.r)) {
      const sh = grid.shape(hover.c, hover.r);
      ghost.visible = false;
      plateMat.color.copy(GHOST_RM);
      setHint(`${st ? `${st.name} platform · ` : ''}Right-click or Q to remove (+${RAILS.tileCost}g)`, 'rm');
      void sh;
      return;
    }
    const why = sys.blockedReason(hover.c, hover.r);
    const sh = SHAPES[grid.mask(hover.c, hover.r)];
    ghost.visible = !why;
    if (ghost.visible) {
      const g = sys.track.pieceGeometry(sh.type);
      if (ghost.geometry !== g) ghost.geometry = g;
      ghost.rotation.y = sh.rot * (Math.PI / 2);
    }
    const poor = ctx.state.gold < RAILS.tileCost;
    const ok = !why && !poor;
    ghostMat.color.copy(ok ? GHOST_OK : GHOST_BAD);
    plateMat.color.copy(ok ? GHOST_OK : GHOST_BAD);
    if (why) setHint(why, 'bad');
    else if (poor) setHint(`Need ${RAILS.tileCost} gold for a tile`, 'bad');
    else if (st) setHint(`${st.name} platform — track here makes a stop · ${RAILS.tileCost}g`, 'st');
    else setHint(`Place ${sh.type === 'single' ? 'track' : sh.type} · ${RAILS.tileCost}g`, 'ok');
  }

  return {
    toggle, update,
    get on() { return on; },
    hover, drag,
    /** tests: simulate a press / drag / release at the current aim */
    press: (mode = 'place') => startDrag(mode),
    release: endDrag,
  };
}
