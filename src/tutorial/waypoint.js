// BEDROCK VAULT — waypoint: a floating diamond + soft light beam over the current quest target, and an on-screen
// arrow with the distance when it is off-screen. OWNER: tutorial agent.
//
//   const wp = createWaypoint(ctx)
//   wp.set(target | null)   target = { zone, x, y, z, label } (already routed to the current zone)
//   wp.pulse()              "Show me": bounce the marker + flash the arrow for a few seconds
//   wp.update(dt, t)
// Two unlit meshes (no lights, no per-frame allocations); the arrow is one DOM element moved with transforms.

import * as THREE from 'three';
import { el, injectStyle } from '../ui/dom.js';

const CSS = `
#bv-wp { position: absolute; left: 0; top: 0; width: 0; height: 0; opacity: 0; transition: opacity 0.25s; pointer-events: none; will-change: transform; }
#bv-wp.on { opacity: 1; }
#bv-wp .ar { position: absolute; left: -17px; top: -17px; width: 34px; height: 34px; display: none; }
#bv-wp .ar svg { width: 34px; height: 34px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.8)); }
#bv-wp.off .ar { display: block; }
#bv-wp .lb { position: absolute; left: 0; top: 14px; transform: translateX(-50%); white-space: nowrap; padding: 2px 9px 3px; border-radius: 999px;
  background: rgba(20,14,9,0.82); border: 1px solid rgba(255,195,90,0.55); color: #ffe2b0; font: 600 12.5px/1.25 var(--bv-font); letter-spacing: 0.02em;
  text-shadow: 0 1px 2px #000; }
#bv-wp .lb b { color: var(--bv-gold); font-weight: 800; margin-left: 4px; }
#bv-wp.off .lb { top: 24px; }
#bv-wp.near .lb { opacity: 0; }
#bv-wp.pulse .lb { animation: bv-wp-pulse 0.55s ease-in-out 5; }
#bv-wp.pulse .ar { animation: bv-wp-pulse 0.55s ease-in-out 5; }
@keyframes bv-wp-pulse { 50% { transform: translateX(-50%) scale(1.18); } }
#bv-wp.pulse .ar { animation-name: bv-wp-pulse-ar; }
@keyframes bv-wp-pulse-ar { 50% { transform: scale(1.3); } }
`;

function gradientTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.85, 'rgba(255,255,255,0.9)');
  gr.addColorStop(1, 'rgba(255,255,255,0.25)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWaypoint(ctx) {
  injectStyle('tutorial-waypoint', CSS);
  const { THREE: _T, scene, camera } = ctx;
  void _T;

  // ------------------------------------------------------------------ 3D marker (2 draw calls, unlit)
  const group = new THREE.Group();
  group.name = 'quest-waypoint';
  group.visible = false;
  const diamondGeo = new THREE.OctahedronGeometry(0.34, 0);
  diamondGeo.scale(1, 1.45, 1);
  const diamondMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc861'), toneMapped: false, fog: false, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
  const diamond = new THREE.Mesh(diamondGeo, diamondMat);
  diamond.renderOrder = 20;
  const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb347'), map: gradientTexture(), transparent: true, opacity: 0.42, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const beamGeo = new THREE.CylinderGeometry(0.2, 0.42, 1, 14, 1, true);
  beamGeo.translate(0, 0.5, 0); // base at y = 0, grows up
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.renderOrder = 19;
  group.add(beam, diamond);
  scene.add(group);

  // ------------------------------------------------------------------ edge arrow (DOM)
  const lbText = document.createTextNode('');
  const lbDist = el('b');
  const node = el('div', { id: 'bv-wp' },
    el('div.ar', { html: '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="rgba(20,14,9,0.85)" stroke="#ffc861" stroke-width="2"/><path d="M11 17 L23 17 M18 11 L24 17 L18 23" stroke="#ffd98a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' }),
    el('div.lb', lbText, lbDist));
  const arrow = node.querySelector('.ar');
  ctx.ui.layer('hud', 2).appendChild(node);

  let target = null;
  let pulseT = 0;
  const v = new THREE.Vector3(), cam = new THREE.Vector3();
  const last = { x: NaN, y: NaN, a: NaN, on: false, off: false, near: false, dist: -1, label: '' };

  function set(t) {
    target = t || null;
    const lb = target ? String(target.label || '') : last.label;
    if (lb !== last.label) { last.label = lb; lbText.nodeValue = lb; }
  }
  function pulse() {
    pulseT = 3;
    node.classList.remove('pulse'); void node.offsetWidth; node.classList.add('pulse');
  }

  function hideAll() {
    if (group.visible) group.visible = false;
    if (last.on) { last.on = false; node.classList.remove('on'); }
  }

  function update(dt, t) {
    if (pulseT > 0) { pulseT -= dt; if (pulseT <= 0) node.classList.remove('pulse'); }
    const zone = ctx.zones?.current ?? 'mine';
    if (!target || target.zone !== zone || !ctx.ui.isStarted() || ctx.ui.isPanelOpen() || ctx.zones?.busy || ctx.title?.active) { hideAll(); return; } // ctx.title exposes `active` (was `.visible`, never set)
    const P = ctx.player?.position;
    const dist = P ? Math.hypot(target.x - P.x, target.z - P.z) : 99;
    const near = dist < 2.4;
    // 3D marker: bob + spin; bigger and bouncier while pulsing; hidden when you are right there
    group.visible = !near;
    if (!near) {
      const bob = Math.sin(t * 2.2) * 0.12;
      const pk = pulseT > 0 ? 1 + 0.35 * Math.abs(Math.sin(t * 6)) : 1;
      const far = Math.min(2.2, 1 + dist / 26); // stays readable far away
      diamond.position.set(0, bob, 0);
      diamond.rotation.y = t * 1.4;
      diamond.scale.setScalar(far * pk);
      group.position.set(target.x, target.y, target.z);
      const h = Math.max(1.2, target.y + 0.2);
      beam.position.y = -target.y + 0.02;
      beam.scale.set(far, h, far);
      diamondMat.opacity = 0.75 + 0.2 * Math.sin(t * 3.1);
    }
    // screen position
    v.set(target.x, target.y, target.z);
    cam.copy(v).applyMatrix4(camera.matrixWorldInverse);
    const behind = cam.z > -0.2;
    v.project(camera);
    const W = window.innerWidth, H = window.innerHeight;
    let sx, sy, off = false, ang = 0;
    if (!behind && Math.abs(v.x) < 0.9) {
      // in front of you: stay on it (just held inside the screen if it is above / below the view) — no arrow needed
      sx = (v.x * 0.5 + 0.5) * W; sy = Math.min(H - 170, Math.max(210, (-v.y * 0.5 + 0.5) * H));
    } else {
      off = true;
      let dx = cam.x, dy = -cam.y;
      if (behind) { dx = cam.x >= 0 ? 1 : -1; dy = 0.25; }
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const mx = W / 2 - 64, my = H / 2 - 90;
      const k = Math.min(mx / Math.max(1e-4, Math.abs(dx)), my / Math.max(1e-4, Math.abs(dy)));
      sx = W / 2 + dx * k; sy = H / 2 + dy * k;
      ang = Math.atan2(dy, dx);
    }
    if (!last.on) { last.on = true; node.classList.add('on'); }
    if (off !== last.off) { last.off = off; node.classList.toggle('off', off); }
    if (near !== last.near) { last.near = near; node.classList.toggle('near', near); }
    if (!(Math.abs(sx - last.x) <= 0.5 && Math.abs(sy - last.y) <= 0.5)) {   // (last starts NaN: move on the first frame)
      last.x = sx; last.y = sy;
      node.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    }
    if (off && Math.abs(ang - last.a) > 0.01) { last.a = ang; arrow.style.rotate = `${ang.toFixed(3)}rad`; }
    const d = Math.round(dist);
    if (d !== last.dist) { last.dist = d; lbDist.textContent = `${d} m`; }
  }

  return { set, pulse, update, get target() { return target; }, object3D: group };
}
