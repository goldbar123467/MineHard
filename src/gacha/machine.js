// BEDROCK VAULT — the Hiring Hall's capsule machine (cozy brass gachapon) + the capsule it drops. OWNER: gacha agent.
//
//   createCapsuleMachine(ctx) → { root, play(rarity, { onDrop, onDone }), skip(), update(dt, t), busy(),
//                                 focusPoint(target) (world point to aim the camera at), capsule }
//   Procedural model follows docs/MODELS.md: named children `globe` (glass + capsules), `crank` (spins about X, on the
//   machine's right side) and `chute` (the flap at the bottom front). ctx.assets.swapIn('capsule_machine') replaces
//   it; the parts are re-found by name. The dropped capsule is `capsule` (children capsule_top / capsule_bottom,
//   material Capsule_Shell tinted by rarity), swapIn('capsule').
//   Draw calls: static cabinet merged by material (~6) + globe 2 + crank 1-2 + chute 1 + capsule 2-3.
//   No lights are added: the bulbs and the glass glow are emissive (bloom picks them up on medium+).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RARITIES } from '../core/data.js';
import { mergeByMaterial } from '../gems/bake.js';

const CAPSULE_COLORS = ['#a9b4bf', '#3fa7ff', '#c061ff', '#ffb52e', '#ff7a6a', '#6ee39a', '#ffd25e', '#7fd4ff'];

export function createCapsuleMachine(ctx) {
  const lambert = !!ctx.quality?.tier?.lambert;
  const M = (color, { rough = 0.7, metal = 0, name, emissive, ei = 1, transparent = false, opacity = 1, side } = {}) => {
    const o = { name: name || 'CapsuleMachine', color };
    if (emissive) { o.emissive = emissive; o.emissiveIntensity = ei; }
    if (transparent) { o.transparent = true; o.opacity = opacity; o.depthWrite = false; }
    if (side) o.side = side;
    return lambert ? new THREE.MeshLambertMaterial(o) : new THREE.MeshStandardMaterial({ ...o, roughness: rough, metalness: metal });
  };
  const brass = M('#d6a84e', { rough: 0.32, metal: 0.9, name: 'Brass' });
  const darkBrass = M('#8a6422', { rough: 0.45, metal: 0.8, name: 'DarkBrass' });
  const lacquer = M('#b8432f', { rough: 0.45, name: 'Lacquer' });
  const wood = M('#5a3820', { rough: 0.85, name: 'Wood' });
  const cream = M('#f1e4c8', { rough: 0.8, name: 'Cream' });
  const dark = M('#1a1210', { rough: 0.9, name: 'Dark' });
  const bulbs = M('#ffe7a8', { name: 'Emissive_Bulbs', emissive: '#ffc85a', ei: 1.2 });
  const glass = M('#cfe8ff', { rough: 0.05, metal: 0, name: 'Glass', transparent: true, opacity: lambert ? 0.18 : 0.22 });
  const glassRim = M('#fff6e0', { name: 'Emissive_GlassRim', emissive: '#ffd890', ei: 0.35, transparent: true, opacity: 0.25, side: THREE.BackSide });

  const root = new THREE.Group(); root.name = 'hall-capsule-machine';
  const model = new THREE.Group(); model.name = 'capsule_machine';
  root.add(model);
  const box = (w, h, d, m, x, y, z, r = 0.03) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m); o.position.set(x, y, z); return o; };
  const cyl = (rt, rb, h, m, x, y, z, seg = 20) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); return o; };

  // --- cabinet (static)
  const cab = new THREE.Group(); cab.name = 'cabinet';
  cab.add(box(0.96, 0.12, 0.8, wood, 0, 0.06, 0, 0.03));
  cab.add(box(0.82, 0.86, 0.66, lacquer, 0, 0.55, 0, 0.06));
  for (const y of [0.16, 0.96]) cab.add(box(0.86, 0.05, 0.7, brass, 0, y, 0, 0.02));
  for (const x of [-0.41, 0.41]) for (const z of [-0.33, 0.33]) cab.add(cyl(0.025, 0.025, 0.82, brass, x, 0.56, z, 8));
  // front panel with a painted sign
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 160;
  {
    const g = sc.getContext('2d');
    g.fillStyle = '#f1e4c8'; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = '#b8862a'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 144);
    g.fillStyle = '#7a2a1a'; g.font = '800 34px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('CREW', 128, 56);
    g.font = '800 26px system-ui, sans-serif'; g.fillText('CAPSULES', 128, 88);
    CAPSULE_COLORS.slice(0, 4).forEach((c, i) => {
      const x = 62 + i * 44, y = 122;
      g.beginPath(); g.arc(x, y, 15, Math.PI, 0); g.fillStyle = c; g.fill();
      g.beginPath(); g.arc(x, y, 15, 0, Math.PI); g.fillStyle = '#fffaf0'; g.fill();
      g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.stroke();
    });
  }
  const signTex = new THREE.CanvasTexture(sc); signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.35), lambert ? new THREE.MeshLambertMaterial({ map: signTex, name: 'Sign' }) : new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8, name: 'Sign' }));
  sign.position.set(0, 0.7, 0.335);
  cab.add(sign);
  // coin slot + chute opening + tray
  cab.add(box(0.2, 0.06, 0.03, brass, 0, 0.46, 0.335, 0.01));
  cab.add(box(0.1, 0.012, 0.02, dark, 0, 0.46, 0.35, 0.004));
  cab.add(box(0.3, 0.2, 0.06, darkBrass, 0, 0.3, 0.32, 0.02));
  cab.add(box(0.24, 0.15, 0.04, dark, 0, 0.3, 0.335, 0.015));
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.06, 20, 1, false, 0, Math.PI), brass);
  tray.rotation.y = -Math.PI / 2; tray.position.set(0, 0.2, 0.33); cab.add(tray);
  // collar where the globe sits + bulbs
  cab.add(cyl(0.36, 0.42, 0.1, brass, 0, 1.03, 0, 24));
  const bulbGeo = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const s = new THREE.SphereGeometry(0.03, 8, 6); s.translate(Math.sin(a) * 0.4, 1.03, Math.cos(a) * 0.4); bulbGeo.push(s);
  }
  for (const [x, z] of [[-0.43, 0.34], [0.43, 0.34]]) { const s = new THREE.SphereGeometry(0.035, 8, 6); s.translate(x, 0.99, z); bulbGeo.push(s); }
  const bulbMesh = new THREE.Mesh(mergeGeometries(bulbGeo), bulbs); bulbMesh.name = 'bulbs';
  bulbGeo.forEach((g) => g.dispose());
  cab.add(bulbMesh);
  model.add(cab);

  // --- globe (glass + capsule heap; shakes during a pull)
  const globe = new THREE.Group(); globe.name = 'globe'; globe.position.set(0, 1.44, 0);
  const glassMesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 20), glass); glassMesh.renderOrder = 2;
  globe.add(glassMesh);
  const rim = new THREE.Mesh(new THREE.SphereGeometry(0.405, 24, 16), glassRim); rim.renderOrder = 1;
  globe.add(rim);
  const heap = new THREE.Group(); heap.name = 'heap';
  {
    const parts = [];
    let s = 9137;
    const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const tmpC = new THREE.Color();
    for (let i = 0; i < 22; i++) {
      const r = 0.07;
      const geo = new THREE.SphereGeometry(r, 10, 8);
      const pos = geo.attributes.position;
      const col = new Float32Array(pos.count * 3);
      const top = new THREE.Color(CAPSULE_COLORS[i % CAPSULE_COLORS.length]);
      for (let v = 0; v < pos.count; v++) {
        const c = pos.getY(v) > 0.004 ? top : pos.getY(v) < -0.004 ? tmpC.set('#fbf4e6') : tmpC.set('#3a2a1a');
        col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      // a heap: fill the lower 2/3 of the globe
      const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * 0.26, y = -0.28 + Math.floor(i / 7) * 0.12 + R() * 0.05;
      const e = new THREE.Euler(R() * 6, R() * 6, R() * 6);
      geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(e));
      geo.translate(Math.sin(a) * rr, y, Math.cos(a) * rr);
      parts.push(geo);
    }
    const capMat = lambert ? new THREE.MeshLambertMaterial({ vertexColors: true, name: 'HeapCapsules' }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, name: 'HeapCapsules' });
    const heapMesh = new THREE.Mesh(mergeGeometries(parts), capMat);
    parts.forEach((g) => g.dispose());
    heap.add(heapMesh);
  }
  globe.add(heap);
  // brass cap + star finial
  const cap = new THREE.Group(); cap.name = 'globe_cap';
  cap.add(cyl(0.16, 0.2, 0.08, brass, 0, 0.4, 0, 18));
  const fin = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), bulbs); fin.position.set(0, 0.5, 0); cap.add(fin);
  globe.add(cap);
  model.add(globe);

  // --- crank (right side, axle along X, spins about X)
  const crank = new THREE.Group(); crank.name = 'crank'; crank.position.set(0.43, 0.66, 0.12);
  {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16), brass); hub.rotation.z = Math.PI / 2; hub.position.x = 0.03; crank.add(hub);
    const arm = box(0.03, 0.24, 0.04, brass, 0.06, 0.1, 0, 0.012); crank.add(arm);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.12, 12), lacquer); knob.rotation.z = Math.PI / 2; knob.position.set(0.12, 0.2, 0); crank.add(knob);
  }
  model.add(crank);

  // --- chute flap (hinged at its top edge)
  const chute = new THREE.Group(); chute.name = 'chute'; chute.position.set(0, 0.38, 0.36);
  { const flap = box(0.22, 0.14, 0.015, brass, 0, -0.07, 0, 0.006); chute.add(flap); }
  model.add(chute);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  try { mergeByMaterial(model, { skip: [globe, crank, chute, bulbMesh] }); } catch (err) { console.warn('[gacha] machine merge failed', err); }

  // --- the dropped capsule
  const capsule = new THREE.Group(); capsule.name = 'capsule-drop'; capsule.visible = false;
  const capModel = new THREE.Group(); capModel.name = 'capsule';
  const shellMat = M('#c061ff', { rough: 0.3, name: 'Capsule_Shell' });
  const baseMat = M('#fbf4e6', { rough: 0.4, name: 'Capsule_Base' });
  {
    const top = new THREE.Group(); top.name = 'capsule_top';
    top.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), shellMat));
    const bot = new THREE.Group(); bot.name = 'capsule_bottom';
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), baseMat); bot.add(b);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.012, 18, 1, true), darkBrass); bot.add(band);
    capModel.add(top, bot);
  }
  capsule.add(capModel);
  capsule.position.set(0, 0.3, 0.3);
  root.add(capsule);
  let shellMats = [shellMat];

  // --- parts (re-found after a GLB swap)
  const parts = { globe, crank, chute, heap, glows: [bulbs] };
  const base = {};
  function bind() {
    parts.globe = model.getObjectByName('globe') || globe;
    parts.crank = model.getObjectByName('crank') || null;
    parts.chute = model.getObjectByName('chute') || null;
    parts.heap = model.getObjectByName('heap') || null;
    for (const k of ['globe', 'crank', 'chute']) {
      const p = parts[k];
      if (p) base[k] = { rx: p.rotation.x, ry: p.rotation.y, rz: p.rotation.z, y: p.position.y };
    }
    const glows = new Set();
    model.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^Emissive/i.test(m?.name || '') && m.emissive) glows.add(m); });
    parts.glows = [...glows];
    for (const m of parts.glows) m.userData.baseEI ??= m.emissiveIntensity;
  }
  bind();
  ctx.assets?.swapIn?.('capsule_machine', model)?.then?.((ok) => {
    if (!ok) return;
    const skip = ['globe', 'crank', 'chute'].map((n) => model.getObjectByName(n)).filter(Boolean);
    try { mergeByMaterial(model, { skip }); } catch { /* keep as is */ }
    bind();
  })?.catch?.(() => {});
  ctx.assets?.swapIn?.('capsule', capModel)?.then?.((ok) => {
    if (!ok) return;
    const set = new Set();
    capModel.traverse((o) => {
      if (!o.isMesh) return;
      const mats = [].concat(o.material).map((m) => {
        if (!/^Capsule_Shell/i.test(m?.name || '')) return m;
        const c = m.clone(); set.add(c); return c; // the GLB's materials are shared by every clone: tint our own copy
      });
      o.material = Array.isArray(o.material) ? mats : mats[0];
    });
    if (set.size) shellMats = [...set];
  })?.catch?.(() => {});

  // --- animation
  let anim = null; // { t, rarity, onDrop, onDone, dropped }
  const DUR = { crank: 1.05, drop: 0.55, settle: 0.5 };
  const total = DUR.crank + DUR.drop + DUR.settle;
  const tint = new THREE.Color();
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

  function setShell(rarity) {
    tint.set(RARITIES[rarity]?.color || '#c061ff');
    for (const m of shellMats) {
      m.color.copy(tint);
      if (m.emissive) { m.emissive.copy(tint); m.emissiveIntensity = rarity === 'legendary' ? 0.55 : rarity === 'epic' ? 0.35 : 0.12; }
    }
  }

  function play(rarity, { onDrop, onDone, reduced = false } = {}) {
    anim = { t: reduced ? DUR.crank : 0, rarity, onDrop, onDone, dropped: false };
    setShell(rarity);
    capsule.visible = false;
    ctx.audio?.play?.('clunk');
  }
  function skip() {
    if (!anim) return;
    const a = anim; anim = null;
    reset();
    if (!a.dropped) a.onDrop?.();
    a.onDone?.();
  }
  function reset() {
    const { globe: G, crank: C, chute: H } = parts;
    if (G && base.globe) { G.rotation.set(base.globe.rx, base.globe.ry, base.globe.rz); G.position.y = base.globe.y; }
    if (C && base.crank) C.rotation.x = base.crank.rx;
    if (H && base.chute) H.rotation.x = base.chute.rx;
    for (const m of parts.glows) m.emissiveIntensity = m.userData.baseEI ?? 1;
  }

  function update(dt, t) {
    const { globe: G, crank: C, chute: H, heap } = parts;
    if (!anim) {
      // idle: the heap turns very slowly, bulbs breathe
      if (heap) heap.rotation.y += dt * 0.12;
      const k = 0.85 + 0.15 * Math.sin(t * 1.6);
      for (const m of parts.glows) m.emissiveIntensity = (m.userData.baseEI ?? 1) * k;
      if (capsule.visible) capsule.rotation.y += dt * 0.6;
      return;
    }
    const a = anim;
    a.t += dt;
    const T = a.t;
    // crank turns 1.5 revolutions, globe shakes, capsules tumble, bulbs chase
    if (T < DUR.crank) {
      const p = T / DUR.crank;
      if (C) C.rotation.x = (base.crank?.rx ?? 0) - ease(p) * Math.PI * 3;
      const sh = Math.sin(p * Math.PI);
      if (G) { G.rotation.z = (base.globe?.rz ?? 0) + Math.sin(T * 38) * 0.05 * sh; G.position.y = (base.globe?.y ?? 0) + Math.abs(Math.sin(T * 22)) * 0.015 * sh; }
      if (heap) { heap.rotation.y += dt * 9 * sh; heap.rotation.x = Math.sin(T * 17) * 0.25 * sh; }
      for (const m of parts.glows) m.emissiveIntensity = (m.userData.baseEI ?? 1) * (1.2 + 1.3 * (0.5 + 0.5 * Math.sin(T * 30)));
    } else {
      if (G) { G.rotation.z = base.globe?.rz ?? 0; G.position.y = base.globe?.y ?? 0; }
      if (heap) heap.rotation.x *= 0.85;
      const k = a.rarity === 'legendary' ? 2.6 : a.rarity === 'epic' ? 2 : 1.4;
      for (const m of parts.glows) m.emissiveIntensity = (m.userData.baseEI ?? 1) * k;
    }
    // drop: the flap opens, the capsule pops out onto the tray and rolls a little
    if (T >= DUR.crank) {
      const p = Math.min(1, (T - DUR.crank) / DUR.drop);
      if (H) H.rotation.x = (base.chute?.rx ?? 0) - Math.sin(Math.min(1, p * 1.4) * Math.PI) * 1.1;
      if (!a.dropped) { a.dropped = true; capsule.visible = true; ctx.audio?.play?.('clunk'); a.onDrop?.(); }
      const bounce = Math.abs(Math.sin(p * Math.PI * 2.2)) * (1 - p) * 0.08;
      capsule.position.set(Math.sin(p * 3) * 0.02, 0.27 + bounce, 0.28 + p * 0.1);
      capsule.rotation.set(p * 5, p * 2, 0);
      capsule.scale.setScalar(0.6 + 0.4 * Math.min(1, p * 2));
    }
    if (T >= total) { anim = null; reset(); a.onDone?.(); }
  }

  /** World point the camera should look at while the machine plays (between the globe and the chute). */
  function focusPoint(target = new THREE.Vector3()) { return root.localToWorld(target.set(0, 0.85, 0.2)); }
  function hideCapsule() { capsule.visible = false; }

  return { root, model, capsule, play, skip, update, busy: () => !!anim, focusPoint, hideCapsule, duration: total };
}
