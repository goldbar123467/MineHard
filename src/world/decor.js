// BEDROCK VAULT — Mine Decor: cozy things to buy for the cave. OWNER: lead.
//
// Sold at the Sell Counter (tab "Decor"). Each piece appears at its own spot around the cave's outer ring (out of the
// way of the pads, the stations, the tunnels and Biscuit's walk), drops in with a little bounce and a puff, and makes
// the mine a bit cozier: every piece adds DECOR_COZY to ore shards from everything (combat multiplies by shardMult()).
//   ctx.decor.buy(id) → { ok, reason? } · ctx.decor.owned(id) · ctx.decor.shardMult() · ctx.decor.render(onChange)
// Models: town_bench, decor_mushrooms, crystal_cluster, lamp_post, town_fountain (Blender GLBs) with small procedural
// stand-ins; the bunting is procedural. State: state.decor { owned: { id: true } }.

import * as THREE from 'three';
import { DECOR, DECOR_COZY } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';
import { makeBunting } from './rooms/models.js';

export function create(ctx) {
  const { state, events } = ctx;
  const D = () => state.decor || (state.decor = { owned: {} });
  const owned = (id) => !!D().owned?.[id];
  const count = () => DECOR.filter((d) => owned(d.id)).length;
  const shardMult = () => 1 + DECOR_COZY * count();
  const root = new THREE.Group(); root.name = 'mine-decor';
  ctx.scene.add(root);
  const placed = new Map();      // id → { group, pop: { t } }

  function standIn(d) {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#7a5232', roughness: 0.85 });
    const glow = (c) => new THREE.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: 2 });
    if (d.model === 'town_bench') { const s = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.45), wood); s.position.y = 0.45; g.add(s); }
    else if (d.model === 'decor_mushrooms') { for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glow('#3fe8c8')); c.position.set(i * 0.3 - 0.3, 0.5 - i * 0.1, 0); g.add(c); } }
    else if (d.model === 'crystal_cluster') { const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 6), glow('#c99bff')); c.position.y = 0.45; g.add(c); }
    else if (d.model === 'lamp_post') { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3, 8), wood); p.position.y = 1.5; g.add(p); }
    else if (d.model === 'town_fountain') { const b = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.5, 16), new THREE.MeshStandardMaterial({ color: '#8a8278' })); b.position.y = 0.25; g.add(b); }
    return g;
  }
  function spotOf(d, k = 0) {
    const a = ((d.spots[k]?.angle ?? 0) * Math.PI) / 180, r = d.spots[k]?.r ?? 12.4;
    return { x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: Math.atan2(-Math.sin(a), -Math.cos(a)) + (d.spots[k]?.yaw || 0) };
  }
  function place(d, { animate = false } = {}) {
    if (placed.has(d.id)) return;
    const group = new THREE.Group(); group.name = `decor-${d.id}`;
    if (d.model === 'bunting') {
      for (const [a0, a1, y] of d.strings) {
        const A = new THREE.Vector3(Math.sin(a0 * Math.PI / 180) * 13.6, y, Math.cos(a0 * Math.PI / 180) * 13.6);
        const B = new THREE.Vector3(Math.sin(a1 * Math.PI / 180) * 13.6, y, Math.cos(a1 * Math.PI / 180) * 13.6);
        group.add(makeBunting(A, B, { sag: 0.9 }));
      }
    } else {
      d.spots.forEach((_, k) => {
        const s = spotOf(d, k);
        const g = standIn(d);
        g.position.set(s.x, 0, s.z); g.rotation.y = s.yaw; g.scale.setScalar(d.scale || 1);
        group.add(g);
        ctx.assets?.swapIn?.(d.model, g)?.catch?.(() => {});
        if (d.collide) ctx.addCollider?.({ x: s.x, z: s.z, r: d.collide * (d.scale || 1) });
      });
    }
    group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(group);
    placed.set(d.id, { group, pop: animate ? 0 : 1 });
    if (animate) {
      const s = d.model === 'bunting' ? null : spotOf(d, 0);
      try { if (s) ctx.fx?.burst?.({ position: new THREE.Vector3(s.x, 0.4, s.z), normal: new THREE.Vector3(0, 1, 0), color: '#e8d8b8', count: 18, speed: 2.4, size: 0.12, gravity: 3, life: 1.0, kind: 'puff' }); } catch { /* optional */ }
    }
  }
  function sync() { for (const d of DECOR) if (owned(d.id)) place(d); }
  events.on('save:loaded', sync);
  setTimeout(sync, 0);

  function buy(id) {
    const d = DECOR.find((x) => x.id === id);
    if (!d) return { ok: false, reason: 'Unknown decoration' };
    if (owned(id)) return { ok: false, reason: 'Already in the mine' };
    if (state.gold < d.cost) return { ok: false, reason: `Need ${d.cost.toLocaleString('en-US')} gold (have ${Math.floor(state.gold).toLocaleString('en-US')})` };
    state.gold -= d.cost;
    events.emit('gold:changed', { gold: state.gold, delta: -d.cost, source: 'decor' });
    D().owned[id] = true;
    place(d, { animate: true });
    events.emit('decor:bought', { id });
    ctx.save?.save?.();
    return { ok: true };
  }

  injectStyle('bv-decor', `
.bvd { display: flex; flex-direction: column; gap: 12px; }
.bvd-sum { font-size: 13px; color: var(--bv-muted); } .bvd-sum b { color: #ffd27a; }
.bvd-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.bvd-card { padding: 12px 13px; border-radius: 12px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); display: flex; flex-direction: column; gap: 6px; }
.bvd-card.own { border-color: rgba(255,210,122,0.5); background: rgba(255,210,122,0.08); }
.bvd-card .g { font-size: 26px; line-height: 1; } .bvd-card h3 { margin: 0; font-size: 15px; } .bvd-card .bl { font-size: 12px; color: var(--bv-muted); line-height: 1.4; flex: 1; }
.bvd-card .ok { color: #ffd27a; font-size: 12.5px; font-weight: 700; }`);
  function render(onChange) {
    return el('div.bvd',
      el('div.bvd-sum', 'Make the mine a cozier place. Every piece adds ', el('b', `+${(DECOR_COZY * 100).toFixed(1)}% ore shards`), ` from everything · you have ${count()} of ${DECOR.length} (`, el('b', `+${((shardMult() - 1) * 100).toFixed(1)}%`), ')'),
      el('div.bvd-grid', ...DECOR.map((d) => {
        const own = owned(d.id);
        return el(`div.bvd-card${own ? '.own' : ''}`, { dataset: { test: `decor-${d.id}` } },
          el('div.g', d.glyph), el('h3', d.name), el('div.bl', d.blurb),
          own ? el('span.ok', '✓ in the mine') : el('button.bv-btn.good', { disabled: state.gold < d.cost, dataset: { test: `decor-buy-${d.id}` }, onclick: () => {
            const r = buy(d.id);
            if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
            ctx.ui.toast(`${d.name} added to the mine — a little cozier now`, 'good', 2600);
            onChange?.();
          } }, `Buy — ${d.cost.toLocaleString('en-US')}g`));
      })));
  }

  let t = 0;
  function update(dt) {
    t += dt;
    root.visible = (ctx.zones?.current ?? 'mine') === 'mine';
    for (const p of placed.values()) {
      if (p.pop >= 1) continue;
      p.pop = Math.min(1, p.pop + dt / 0.6);
      const k = p.pop, s = 1 + Math.sin(k * Math.PI) * 0.18 * (1 - k);
      p.group.scale.set(1, Math.min(1, k * 1.6) * s, 1);
    }
  }
  return { update, buy, owned, shardMult, render, count };
}
