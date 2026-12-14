// BEDROCK VAULT — Fault Finder weak spots: pulsing golden targets embedded in the rock face. OWNER: agent 2.
// Each spot = a gold crystal core, a star glint, a soft halo and a sonar ring that pings outward, plus
// golden fault lines drawn by the rock shader (uWeak). Spots live in rock-local space so they ride the
// rock's tremble/rise. Placement is supplied by rock.js (place(prevLocal) → { local, normal } | null).

import * as THREE from 'three';

const GOLD = new THREE.Color('#ffc93c');

function glowTexture(star) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (star) {
    g.translate(64, 64);
    for (let k = 0; k < 4; k++) {
      g.rotate(Math.PI / 4 * (k === 0 ? 0 : 1) + (k > 1 ? Math.PI / 4 : 0));
      const len = k % 2 ? 36 : 62;
      const gr = g.createLinearGradient(-len, 0, len, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-len, 0); g.lineTo(0, -3.2); g.lineTo(len, 0); g.lineTo(0, 3.2); g.closePath(); g.fill();
    }
  } else {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWeakSpots(ctx) {
  const haloTex = glowTexture(false), starTex = glowTexture(true);
  const coreGeo = new THREE.OctahedronGeometry(0.1, 0);
  coreGeo.scale(1, 1, 0.7);
  const ringGeo = new THREE.RingGeometry(0.17, 0.215, 48);
  const shardGeo = new THREE.TetrahedronGeometry(0.035, 0);
  const coreMat = new THREE.MeshBasicMaterial({ color: GOLD.clone().multiplyScalar(2.6), toneMapped: false });
  coreMat.name = 'Emissive_WeakSpot';
  const spots = [];
  const pops = [];

  function makeVisual() {
    const group = new THREE.Group();
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.z = 0.05;
    const ringMat = new THREE.MeshBasicMaterial({ color: GOLD.clone().multiplyScalar(2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.03;
    const ring2 = new THREE.Mesh(ringGeo, ringMat.clone());
    ring2.position.z = 0.03;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: GOLD.clone().multiplyScalar(1.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    halo.position.z = 0.1;
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: new THREE.Color('#fff2c0').multiplyScalar(1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    star.position.z = 0.12;
    const orbit = new THREE.Group();
    orbit.position.z = 0.06;
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(shardGeo, coreMat);
      const a = (i / 3) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0);
      orbit.add(s);
    }
    for (const m of [core, ring, ring2, halo, star]) m.renderOrder = 7;
    group.add(core, ring, ring2, halo, star, orbit);
    return { group, core, ring, ring2, halo, star, orbit };
  }

  /** Spawn a short-lived golden pop where a spot used to be. */
  function pop(parent, local, normal) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: GOLD.clone().multiplyScalar(3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: GOLD.clone().multiplyScalar(2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    s.position.copy(local).addScaledVector(normal, 0.12);
    h.position.copy(s.position);
    s.renderOrder = h.renderOrder = 8;
    parent.add(s, h);
    pops.push({ s, h, t: 0, spin: (Math.random() - 0.5) * 3 });
  }

  /**
   * Sync to `want` spots under `parent`. place(i, prevLocal) → { local, normal } | null.
   */
  function sync(want, parent, place) {
    while (spots.length > want) {
      const sp = spots.pop();
      sp.vis.group.removeFromParent();
      disposeVis(sp.vis);
    }
    while (spots.length < want) {
      const vis = makeVisual();
      const sp = { vis, local: new THREE.Vector3(), normal: new THREE.Vector3(0, 0, 1), appear: 0, phase: Math.random() * 6, active: false, parent: null };
      spots.push(sp);
      if (!placeSpot(spots.length - 1, parent, place)) sp.active = false;
    }
    for (const sp of spots) if (sp.parent !== parent && parent) { parent.add(sp.vis.group); sp.parent = parent; }
  }

  function placeSpot(i, parent, place) {
    const sp = spots[i];
    const r = place(i, sp.active ? sp.local : null);
    if (!r) { sp.active = false; sp.vis.group.visible = false; return false; }
    sp.local.copy(r.local);
    sp.normal.copy(r.normal);
    sp.vis.group.position.copy(r.local);
    sp.vis.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), r.normal); // +z = surface normal
    sp.appear = 0;
    sp.active = true;
    sp.vis.group.visible = true;
    if (parent && sp.parent !== parent) { parent.add(sp.vis.group); sp.parent = parent; }
    return true;
  }

  function relocate(i, parent, place) {
    const sp = spots[i];
    if (!sp) return;
    if (sp.active && parent) pop(parent, sp.local, sp.normal);
    placeSpot(i, parent, place);
  }

  function clear(parent, withPop = false) {
    for (const sp of spots) {
      if (withPop && sp.active && sp.parent) pop(sp.parent, sp.local, sp.normal);
      sp.vis.group.removeFromParent();
      disposeVis(sp.vis);
    }
    spots.length = 0;
  }

  function disposeVis(v) {
    v.ring.material.dispose(); v.ring2.material.dispose(); v.halo.material.dispose(); v.star.material.dispose();
  }

  function update(dt, t) {
    for (const sp of spots) {
      if (!sp.active) continue;
      sp.appear = Math.min(1, sp.appear + dt / 0.45);
      const a = sp.appear;
      const el = a >= 1 ? 1 : 1 - Math.pow(2, -9 * a) * Math.cos(a * 11); // elastic pop-in
      const v = sp.vis;
      const beat = 0.5 + 0.5 * Math.sin(t * 5.2 + sp.phase);
      v.group.scale.setScalar(Math.max(0.001, el));
      v.core.rotation.z = t * 1.6 + sp.phase;
      v.core.scale.setScalar(0.9 + 0.25 * beat);
      v.halo.scale.setScalar(0.75 + 0.35 * beat);
      v.halo.material.opacity = 0.55 + 0.35 * beat;
      v.star.scale.setScalar(0.55 + 0.25 * beat);
      v.star.material.rotation = t * 0.7 + sp.phase;
      v.orbit.rotation.z = -t * 2.4;
      const p1 = ((t + sp.phase) % 1.25) / 1.25, p2 = ((t + sp.phase + 0.62) % 1.25) / 1.25;
      v.ring.scale.setScalar(1 + p1 * 2.2); v.ring.material.opacity = 0.9 * (1 - p1) * (1 - p1);
      v.ring2.scale.setScalar(1 + p2 * 2.2); v.ring2.material.opacity = 0.9 * (1 - p2) * (1 - p2);
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t += dt;
      const k = p.t / 0.42;
      if (k >= 1) { p.s.removeFromParent(); p.h.removeFromParent(); p.s.material.dispose(); p.h.material.dispose(); pops.splice(i, 1); continue; }
      p.s.scale.setScalar(0.4 + k * 2.4); p.s.material.opacity = 1 - k; p.s.material.rotation = p.spin * k;
      p.h.scale.setScalar(0.5 + k * 2.0); p.h.material.opacity = (1 - k) * 0.8;
    }
  }

  return {
    spots, sync, relocate, clear, update,
    /** Active spots as [{ index, local, normal, appear }] */
    active: () => spots.map((s, index) => ({ index, local: s.local, normal: s.normal, appear: s.appear, active: s.active })).filter((s) => s.active),
  };
}
