// BEDROCK VAULT — the Gem Vault (Undertown building 'vault'): a gem shelf that physically shows every gem you own.
// OWNER: logistics agent.
//   Raw gems: one glass jar per gem type on the two lower boards (pile height = count, capped), dusty when empty.
//   Polished: velvet trays on the two upper boards (cut gems laid out, capped). Labels: name + count.
//   Legendaries also float on lit pedestals either side of the shelf. A little cart portal + dock at the left:
//   shipments from the mine roll in, and each gem hops into its jar.
// Placement: ctx.undertown.building('vault') (group transform) when the Undertown module provides it, else
// TOWN.buildings.vault (and a small procedural vault room is built as a stand-in). Layout (building frame, front = +Z):
// shelf against the back wall in the middle, both legendary pedestals on the left (the round vault door swings open
// in the front-left corner), the cart portal + unloading dock on the right. The building's raised plank floor is
// measured with a ray so nothing is buried in it.

import * as THREE from 'three';
import { GEMS, RARITIES, TOWN, ZONES } from '../core/data.js';
import { CUT_SHAPE, GemLayer } from './gemmesh.js';
import { Dock } from './docks.js';
import {
  makeShelf, jarGeometry, jarLidParts, trayParts, trayMatrix, makePedestal, makeLightCone, makePortal, makeVaultShell,
  signTexture, colored, mesh, PM, BOARD_Y, SLOT_X, T, rr,
} from './props.js';

const IDS = Object.keys(GEMS);                     // data order: commons → legendaries
const SHELF_Z = -2.58;                            // in front of the vault's panelled back wall (inner face ≈ −2.92)
const PEDESTALS = [{ id: 'diamond', x: -2.2, z: -2.45 }, { id: 'starstone', x: -3.3, z: -0.95 }];
const PORTAL_X = 2.95, PORTAL_Z = -2.75;          // back-right corner (inner side wall ≈ x 4.26)
const JAR_CAP = 14, TRAY_CAP = 8;
const RAW_S = 0.62, CUT_S = 0.82;

// pile layout inside a jar (local to the jar floor)
const PILE = [];
for (let i = 0; i < JAR_CAP; i++) {
  const layer = Math.floor(i / 4), k = i % 4;
  const a = k * (Math.PI / 2) + layer * 0.8;
  const r = layer === 3 ? 0.02 : 0.046;
  PILE.push(new THREE.Vector3(Math.cos(a) * r, 0.05 + layer * 0.052, Math.sin(a) * r));
}
const PILE_Q = PILE.map((_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler((i * 1.3) % 1 - 0.5, i * 2.1, (i * 0.7) % 0.8 - 0.4)));
const TRAY_SLOTS = [];
for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) TRAY_SLOTS.push(new THREE.Vector3(-0.135 + c * 0.09, 0.0, -0.05 + r * 0.1));

export function createVault(ctx, { scene, sparkles, flights, lowTier, staticRoot, liveRoot }) {
  const { state } = ctx;
  // ------------------------------------------------------------------ placement (building frame)
  const Z = ZONES.undertown, BV = TOWN.buildings.vault;
  const frame = new THREE.Group(); frame.name = 'vault-frame';
  let building = null;
  try { building = ctx.undertown?.building?.('vault') || null; } catch { building = null; }
  const expected = new THREE.Vector3(Z.center.x + BV.pos.x, 0, Z.center.z + BV.pos.z);
  let placed = false;
  if (building?.group?.isObject3D) {
    building.group.updateWorldMatrix(true, false);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    building.group.matrixWorld.decompose(p, q, s);
    // the group must be the building itself (origin = footprint centre), not a wrapper somewhere else
    if (Math.hypot(p.x - expected.x, p.z - expected.z) < 5) { frame.position.copy(p); frame.quaternion.copy(q); placed = true; }
  }
  if (!placed) {
    frame.position.copy(expected);
    frame.rotation.y = BV.facing || 0;
  }
  staticRoot.add(frame);
  frame.updateMatrixWorld(true);
  // the vault building has a raised plank floor: measure it (or take what the Undertown module tells us)
  let floorH = 0;
  if (building?.group?.isObject3D) {
    const given = Number(building.floor ?? building.floorY);
    floorH = Number.isFinite(given) ? given : measureFloor(building.group, frame);
    frame.position.y += floorH;
    frame.updateMatrixWorld(true);
  }
  const floorWorldY = frame.position.y;
  const W = (x, y, z, out = new THREE.Vector3()) => out.set(x, y, z).applyMatrix4(frame.matrixWorld);
  const frameQ = frame.getWorldQuaternion(new THREE.Quaternion());
  const frameYaw = new THREE.Euler().setFromQuaternion(frameQ, 'YXZ').y;

  if (!building) {
    frame.add(makeVaultShell(signTexture('GEM VAULT', 'Every gem you own, on display', '#c79bff', { w: 768, h: 192 })));
  }

  // ------------------------------------------------------------------ shelf + jars + trays (static parts)
  const shelf = makeShelf();
  shelf.position.set(0, 0, SHELF_Z);
  frame.add(shelf);
  const shelfM = new THREE.Matrix4().makeTranslation(0, 0, SHELF_Z);
  const contents = new THREE.Group(); contents.name = 'vault-shelf-contents';
  frame.add(contents);
  let boards = BOARD_Y.slice();
  const jars = [], trays = [];  // per gem: { id, base: Vector3 (vault-local floor of jar / tray centre) }

  // instanced jar glass (one draw call, colour = clear / dusty)
  const jarMesh = new THREE.InstancedMesh(jarGeometry(), PM.jar(), IDS.length);
  jarMesh.name = 'vault-jars';
  jarMesh.renderOrder = 2; jarMesh.frustumCulled = false;
  for (let i = 0; i < IDS.length; i++) jarMesh.setColorAt(i, new THREE.Color('#ffffff'));
  frame.add(jarMesh);

  function buildContents() {
    contents.clear();
    jars.length = 0; trays.length = 0;
    const lids = [], tray = [];
    IDS.forEach((id, i) => {
      const c = i % 5, row = i < 5 ? 0 : 1;
      const jarBase = new THREE.Vector3(SLOT_X[c], boards[row] + 0.02, 0.02);
      jars.push({ id, base: jarBase.clone().applyMatrix4(shelfM) });
      const trayBase = new THREE.Vector3(SLOT_X[c], boards[row + 2] + 0.02, 0.0);
      trays.push({ id, base: trayBase.clone(), m: trayMatrix(trayBase, new THREE.Matrix4()).premultiply(shelfM) });
      trayParts(trayBase, tray);
    });
    jarLidParts(jars.map((j) => j.base.clone().sub(new THREE.Vector3(0, 0, SHELF_Z))), lids);
    const lm = mesh(colored(lids), PM.metal()); lm.position.z = SHELF_Z; contents.add(lm);
    const tm = mesh(colored(tray), PM.wood()); tm.position.z = SHELF_Z; contents.add(tm);
    const m4 = new THREE.Matrix4();
    jars.forEach((j, i) => jarMesh.setMatrixAt(i, m4.makeTranslation(j.base.x, j.base.y, j.base.z)));
    jarMesh.instanceMatrix.needsUpdate = true;
    buildLabels();
    dirty = true;
  }

  // ------------------------------------------------------------------ pedestals (legendaries) + light cones
  const peds = PEDESTALS.map(({ id, x, z }) => {
    const g = makePedestal(); g.position.set(x, 0, z); frame.add(g);
    const cone = lowTier ? null : makeLightCone(GEMS[id].color);
    if (cone) { cone.position.set(x, 0, z); cone.visible = false; frame.add(cone); }
    ctx.addCollider?.({ ...xz(W(x, 0, z)), r: 0.42, zone: 'undertown' });
    return { id, x, z, cone, h: -1, kind: null, float: W(x, 1.36, z) };
  });
  function xz(v) { return { x: v.x, z: v.z }; }
  ctx.addCollider?.({ ...xz(W(-0.6, 0, SHELF_Z)), r: 0.6, zone: 'undertown' });
  ctx.addCollider?.({ ...xz(W(0.6, 0, SHELF_Z)), r: 0.6, zone: 'undertown' });

  // ------------------------------------------------------------------ labels (one atlas canvas, one mesh)
  const LW = 256, LH = 46, NL = IDS.length * 2 + peds.length;
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512;
  const g2 = canvas.getContext('2d');
  const labelTex = new THREE.CanvasTexture(canvas); labelTex.colorSpace = THREE.SRGBColorSpace; labelTex.anisotropy = 4;
  const labelMat = new THREE.MeshBasicMaterial({ name: 'VaultLabels', map: labelTex });
  let labelMesh = null;
  const cell = (i) => ({ x: (i % 2) * LW, y: Math.floor(i / 2) * LH });
  function buildLabels() {
    if (labelMesh) { labelMesh.removeFromParent(); labelMesh.geometry.dispose(); }
    const geos = [];
    const place = (i, m) => {
      const pg = new THREE.PlaneGeometry(0.42, 0.42 * LH / LW);
      const { x, y } = cell(i);
      const uv = pg.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (x + uv.getX(k) * LW) / 512, 1 - (y + (1 - uv.getY(k)) * LH) / 512);
      pg.applyMatrix4(m);
      geos.push(pg);
    };
    IDS.forEach((id, i) => {
      const c = i % 5, row = i < 5 ? 0 : 1;
      place(i, T(SLOT_X[c], boards[row] - 0.03, SHELF_Z + 0.287));
      place(IDS.length + i, T(SLOT_X[c], boards[row + 2] - 0.03, SHELF_Z + 0.287));
    });
    peds.forEach((p, k) => place(IDS.length * 2 + k, T(p.x, 0.99, p.z + 0.273)));
    const merged = mergeGeos(geos);
    labelMesh = new THREE.Mesh(merged, labelMat); labelMesh.name = 'vault-labels';
    contents.add(labelMesh);
  }
  function mergeGeos(geos) {
    let n = 0; for (const g of geos) n += g.index ? g.index.count : g.attributes.position.count;
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Float32Array(n * 3);
    let o = 0;
    for (const g0 of geos) {
      const g = g0.index ? g0.toNonIndexed() : g0;
      pos.set(g.attributes.position.array, o * 3); uv.set(g.attributes.uv.array, o * 2); nor.set(g.attributes.normal.array, o * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  }
  function drawLabel(i, name, count, color, polished, note) {
    const { x, y } = cell(i);
    g2.clearRect(x, y, LW, LH);
    g2.fillStyle = '#2a1a10'; rr(g2, x + 2, y + 3, LW - 4, LH - 6, 8); g2.fill();
    g2.strokeStyle = count > 0 ? '#c9a04a' : '#6a5440'; g2.lineWidth = 2; g2.stroke();
    g2.fillStyle = color; g2.beginPath(); g2.arc(x + 20, y + LH / 2, 7, 0, Math.PI * 2); g2.fill();
    g2.textBaseline = 'middle'; g2.textAlign = 'left';
    g2.fillStyle = count > 0 ? '#f3e6cf' : '#8a7a68';
    g2.font = `700 ${polished ? 19 : 20}px system-ui, sans-serif`;
    g2.fillText(polished ? `✦ ${name}` : name, x + 34, y + LH / 2 + 1, LW - 110);
    g2.textAlign = 'right';
    g2.fillStyle = count > 0 ? '#ffd25e' : '#7a6a58';
    g2.font = `800 ${note ? 15 : 21}px system-ui, sans-serif`;
    g2.fillText(note || (count > 0 ? `×${count}` : '—'), x + LW - 12, y + LH / 2 + 1);
  }

  // ------------------------------------------------------------------ live layer: gems in jars / on trays / pedestals
  const layer = new GemLayer(liveRoot, { raw: IDS.length * JAR_CAP + 16, cut: IDS.length * TRAY_CAP + 16, lambert: lowTier, name: 'vault' });
  const handles = { raw: IDS.map(() => []), cut: IDS.map(() => []) };
  const inTransit = {};           // raw gems riding the arriving cart (not on the shelf yet)
  const glintPts = new Float32Array(260 * 3); const glintCol = []; let glintN = 0;
  let dirty = true;
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), m4 = new THREE.Matrix4(), tq = new THREE.Quaternion(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  const shown = (id, polished) => Math.max(0, (state.gems[polished ? 'polished' : 'raw'][id] || 0) - (polished ? 0 : (inTransit[id] || 0)));

  function layout() {
    glintN = 0; glintCol.length = 0;
    IDS.forEach((id, i) => {
      const color = GEMS[id].color;
      // raw jar
      const nRaw = shown(id, false);
      const want = Math.min(JAR_CAP, nRaw);
      const hs = handles.raw[i];
      while (hs.length < want) { const h = layer.alloc('raw'); if (h < 0) break; layer.color(h, color); hs.push(h); }
      while (hs.length > want) layer.free(hs.pop());
      const base = jars[i].base;
      for (let k = 0; k < hs.length; k++) {
        W(base.x + PILE[k].x, base.y + PILE[k].y, base.z + PILE[k].z, v);
        q.copy(frameQ).multiply(PILE_Q[k]);
        layer.set(hs[k], v, q, RAW_S);
        if (glintN < 260) { glintPts.set([v.x, v.y, v.z], glintN * 3); glintCol.push(color); glintN++; }
      }
      jarMesh.setColorAt(i, tmpCol.set(nRaw > 0 ? '#eaf6ff' : '#7a6a58'));
      // polished tray
      const nPol = shown(id, true);
      const wantC = Math.min(TRAY_CAP, nPol);
      const hc = handles.cut[i];
      while (hc.length < wantC) { const h = layer.alloc('cut'); if (h < 0) break; layer.color(h, color); hc.push(h); }
      while (hc.length > wantC) layer.free(hc.pop());
      const sh = CUT_SHAPE[GEMS[id].cut] || CUT_SHAPE.round;
      sv.set(CUT_S * sh[0], CUT_S * sh[1], CUT_S * sh[2]);
      m4.multiplyMatrices(frame.matrixWorld, trays[i].m);
      m4.decompose(tp, tq, ts);
      for (let k = 0; k < hc.length; k++) {
        v.copy(TRAY_SLOTS[k]).applyMatrix4(m4);
        v.y += 0.012;
        q.copy(tq);
        layer.set(hc[k], v, q, sv);
        if (glintN < 260) { glintPts.set([v.x, v.y, v.z], glintN * 3); glintCol.push(color); glintN++; }
      }
      const R = RARITIES[GEMS[id].rarity].color;
      drawLabel(i, GEMS[id].name, nRaw, R, false);
      drawLabel(IDS.length + i, GEMS[id].name, nPol, R, true);
    });
    if (jarMesh.instanceColor) jarMesh.instanceColor.needsUpdate = true;
    // pedestals: the best form you own floats there
    peds.forEach((p, k) => {
      const nP = state.gems.polished[p.id] || 0, nR = shown(p.id, false);
      const kind = nP > 0 ? 'cut' : nR > 0 ? 'raw' : null;
      if (kind !== p.kind) {
        if (p.h >= 0) layer.free(p.h);
        p.h = kind ? layer.alloc(kind) : -1;
        if (p.h >= 0) layer.color(p.h, GEMS[p.id].color);
        p.kind = kind;
      }
      if (p.cone) p.cone.visible = !!kind;
      const R = RARITIES.legendary.color;
      drawLabel(IDS.length * 2 + k, GEMS[p.id].name, nP + nR, R, false, kind ? (nP ? `✦ ×${nP}` : `×${nR} raw`) : 'not found yet');
    });
    labelTex.needsUpdate = true;
    dirty = false;
  }
  const tmpCol = new THREE.Color();

  // ------------------------------------------------------------------ the vault's cart portal + dock (shipments arrive here)
  const portalLocal = new THREE.Vector3(PORTAL_X, 0, PORTAL_Z);
  const portal = makePortal(); portal.position.copy(portalLocal); frame.add(portal);
  frame.updateMatrixWorld(true);
  const dockLayer = new GemLayer(liveRoot, { raw: 12, cut: 12, lambert: lowTier, name: 'vault-dock' });
  const dock = new Dock(ctx, {
    id: 'vault', zone: 'undertown', staticRoot, liveRoot, layer: dockLayer,
    origin: W(PORTAL_X, 0, 0.3), yaw: frameYaw + Math.PI,
    path: [W(PORTAL_X, 0, -2.2), W(PORTAL_X, 0, PORTAL_Z - 0.1), W(PORTAL_X, 0, -3.4)],
    heightAt: () => floorWorldY, trackEnd: W(PORTAL_X, 0, PORTAL_Z), hideAt: 0.995, startHidden: true,
    sign: { title: 'FROM THE MINE', sub: 'gem carts unload here', color: '#8ff5dc' },
  });

  // queued arrivals (each a manifest of raw gems)
  const queue = [];
  let unloading = null;
  function arrive(manifest) {
    queue.push(manifest);
  }
  function startNext() {
    if (!queue.length || dock.state !== 'hidden' || unloading) return;
    const man = queue.shift();
    for (const g of man) if (!g.polished) inTransit[g.id] = (inTransit[g.id] || 0) + g.n;
    dirty = true;
    dock.arrive(man, () => {
      unloading = { t: 0, list: dock.load.slice(), i: 0, man };
      ctx.audio?.play?.('equip', { up: true });
    });
  }
  function hopNext() {
    const u = unloading;
    if (!u) return;
    // gems beyond the cart's visible slots land straight away
    while (u.i < u.list.length && u.list[u.i].h < 0) land(u.list[u.i++]);
    if (u.i >= u.list.length) {
      unloading = null;
      dock.load.length = 0;
      dock.depart(null, { returnAfter: false });
      return;
    }
    const g = u.list[u.i++];
    const idx = IDS.indexOf(g.id);
    const from = dock.slotWorld(u.i - 1, new THREE.Vector3());
    const to = idx >= 0 ? jarTarget(idx, g.polished, new THREE.Vector3()) : from.clone();
    const h = g.h; g.h = -1;
    flights.launch({
      layer: dockLayer, h, color: GEMS[g.id]?.color, from, to, height: 0.9 + Math.random() * 0.4, dur: 0.75, scale0: 1.3, scale1: g.polished ? CUT_S : RAW_S,
      shape: g.polished ? (CUT_SHAPE[GEMS[g.id]?.cut] || CUT_SHAPE.round) : undefined, tag: 'vault',
      onLand: () => land(g),
    });
    dock.dirty = true;
  }
  function land(g) {
    if (!g.polished && inTransit[g.id] > 0) inTransit[g.id]--;
    dirty = true;
    const idx = IDS.indexOf(g.id);
    if (idx >= 0 && ctx.zones?.current === 'undertown') {
      const p = jarTarget(idx, g.polished, new THREE.Vector3());
      sparkles.burst(p.x, p.y + 0.05, p.z, GEMS[g.id].color, 7, 1.1, 0.1, 0.6, 1);
    }
  }
  /** Top of a jar's pile / next tray slot (world). */
  function jarTarget(i, polished, out) {
    if (polished) {
      m4.multiplyMatrices(frame.matrixWorld, trays[i].m);
      const n = Math.min(TRAY_CAP - 1, shown(IDS[i], true));
      return out.copy(TRAY_SLOTS[n]).applyMatrix4(m4);
    }
    const n = Math.min(JAR_CAP - 1, shown(IDS[i], false));
    const b = jars[i].base;
    return W(b.x + PILE[n].x, b.y + PILE[n].y + 0.04, b.z + PILE[n].z, out);
  }
  /** Leaving Undertown: finish everything at once. */
  function settle() {
    flights.finish('vault');
    if (unloading) {
      // gems still sitting in the cart: give their instances back (they are on the shelf already in state)
      for (let k = unloading.i; k < unloading.list.length; k++) { const g = unloading.list[k]; if (g.h >= 0) { dockLayer.free(g.h); g.h = -1; } }
      unloading = null;
      dock.load.length = 0;
    }
    for (const k in inTransit) inTransit[k] = 0;
    queue.length = 0;
    if (dock.state !== 'hidden') { dock.clearLoad(); dock.state = 'hidden'; dock.cart.visible = false; dock.u = 1; dock.onArrived = null; dock.onAway = null; }
    dirty = true;
  }

  // ------------------------------------------------------------------ GLB shelf: measure its boards
  try {
    ctx.assets?.swapIn?.('gem_shelf', shelf)?.then?.((ok) => {
      if (!ok) return;
      const found = measureBoards(shelf);
      if (found) { boards = found; buildContents(); }
    })?.catch?.(() => {});
  } catch { /* optional */ }
  function measureBoards(obj) {
    obj.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
    const ys = [];
    for (const x of [SLOT_X[1], SLOT_X[3]]) {
      const o = new THREE.Vector3(x, 2.6, 0.05).applyMatrix4(obj.matrixWorld);
      rc.set(o, new THREE.Vector3(0, -1, 0).transformDirection(obj.matrixWorld));
      for (const h of rc.intersectObject(obj, true)) {
        const n = h.face?.normal?.clone().transformDirection(h.object.matrixWorld);
        if (n && n.y > 0.7) ys.push(h.point.clone().applyMatrix4(inv).y);
      }
    }
    ys.sort((a, b) => a - b);
    const uniq = [];
    for (const y of ys) if (y > 0.05 && y < 2.05 && (!uniq.length || y - uniq[uniq.length - 1] > 0.18)) uniq.push(y);
    if (uniq.length < 4) return null;
    return uniq.slice(0, 4).map((y) => y - 0.02);
  }

  buildContents();
  layout();

  // ------------------------------------------------------------------ update
  let glintT = 0, hopT = 0, t0 = 0;
  function update(dt, t, active) {
    t0 = t;
    if (active && !unloading) startNext();
    // safety: nothing left in transit once the cart is gone and no gem is in the air
    if (!unloading && dock.state === 'hidden' && !flights.count('vault')) for (const k in inTransit) if (inTransit[k]) { inTransit[k] = 0; dirty = true; }
    if (unloading) {
      hopT -= dt;
      if (hopT <= 0) { hopT = 0.2; hopNext(); }
    }
    dock.update(dt, t, active);
    if (!active) return;
    if (dirty) layout();
    // legendary gems float + spin on their pedestals
    for (const p of peds) {
      if (p.h < 0) continue;
      v.copy(p.float); v.y += Math.sin(t * 1.4 + p.x) * 0.05;
      q.setFromAxisAngle(UPV, t * 0.7 + p.x);
      if (p.kind === 'cut') { const sh = CUT_SHAPE[GEMS[p.id].cut] || CUT_SHAPE.round; sv.set(3.2 * sh[0], 3.2 * sh[1], 3.2 * sh[2]); q.multiply(TILT_Q); }
      else sv.setScalar(2.4);
      layer.set(p.h, v, q, sv);
    }
    // ambient glints on the shelf
    glintT -= dt;
    if (glintT <= 0 && glintN) {
      glintT = 0.22 + Math.random() * 0.3;
      const k = Math.floor(Math.random() * glintN);
      sparkles.spawn(glintPts[k * 3], glintPts[k * 3 + 1] + 0.03, glintPts[k * 3 + 2], 0, 0.15, 0, glintCol[k], 0.09, 0.6, 0);
    }
    for (const p of peds) if (p.h >= 0 && Math.random() < dt * 3) sparkles.spawn(p.float.x + (Math.random() - 0.5) * 0.4, p.float.y + (Math.random() - 0.5) * 0.4, p.float.z + (Math.random() - 0.5) * 0.4, 0, 0.2, 0, GEMS[p.id].color, 0.13, 0.9, 0);
    layer.flush(); dockLayer.flush();
  }
  void t0;

  const f = building?.front;
  const interactPos = f && Number.isFinite(f.x) && Number.isFinite(f.z) ? new THREE.Vector3(f.x, 0, f.z) : W(0, 0, 3.6);
  interactPos.y = 0;
  return {
    frame, contents, layer, dockLayer, dock, update, arrive, settle, floorWorldY,
    markDirty: () => { dirty = true; },
    interactPos, building: !!building,
    get busy() { return !!unloading || queue.length > 0 || dock.state !== 'hidden'; },
    get inTransit() { return inTransit; },
  };
}
const UPV = new THREE.Vector3(0, 1, 0);
const TILT_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0));

/** Height of the building's floor (frame-local) under the shelf area: first upward-facing hit of a few down rays. */
function measureFloor(group, frame) {
  try {
    group.updateWorldMatrix(true, true);
    const rc = new THREE.Raycaster();
    rc.far = 2.6;
    const down = new THREE.Vector3(0, -1, 0);
    let best = null;
    for (const [x, z] of [[0, -1.3], [-1.1, 0.4], [1.2, -0.6]]) {
      const o = new THREE.Vector3(x, 2.4, z).applyMatrix4(frame.matrixWorld);
      rc.set(o, down);
      for (const h of rc.intersectObject(group, true)) {
        const n = h.face?.normal?.clone().transformDirection(h.object.matrixWorld);
        if (n && n.y < 0.6) continue;
        const y = h.point.y - frame.position.y;
        if (y > -0.05 && y < 0.9) best = Math.max(best ?? -1, y);
        break;
      }
    }
    return best ?? 0;
  } catch { return 0; }
}
