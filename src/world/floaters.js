// BEDROCK VAULT — floating combat text projected from 3D to screen. OWNER: agent 5.
// Pooled DOM nodes positioned with transforms (no layout thrash). Player hits pop big; weak spots / crits /
// echoes / vein shatters get labels; machine damage is aggregated per machine into small dim numbers;
// ore-shard gains show as "+N ◆" next to the hit.

import * as THREE from 'three';
import { el, injectStyle } from '../ui/dom.js';
import { layerDef } from '../core/data.js';

const CSS = `
.bv-fl { position: absolute; left: 0; top: 0; pointer-events: none; white-space: nowrap; will-change: transform, opacity;
  font-family: var(--bv-font, "Segoe UI", sans-serif); font-weight: 800; line-height: 1; text-align: center; opacity: 0;
  color: #fff4e6; text-shadow: 0 2px 0 rgba(0,0,0,0.9), 0 0 3px rgba(0,0,0,0.9), 0 0 14px rgba(255,170,80,0.35); }
.bv-fl .n { display: block; font-size: 30px; letter-spacing: 0.02em; font-variant-numeric: tabular-nums; }
.bv-fl .l { display: block; font-size: 12px; letter-spacing: 0.28em; margin-bottom: 3px; font-weight: 700; }
.bv-fl.weak { color: #ffe26b; text-shadow: 0 2px 0 #3a2500, 0 0 3px #000, 0 0 18px rgba(255,214,70,0.7); }
.bv-fl.weak .n { font-size: 38px; }
.bv-fl.crit { color: #ff8a52; text-shadow: 0 2px 0 #3a0e00, 0 0 3px #000, 0 0 20px rgba(255,110,40,0.8); }
.bv-fl.crit .n { font-size: 44px; font-style: italic; }
.bv-fl.tune { color: #ffc86a; text-shadow: 0 2px 0 #3a2200, 0 0 3px #000, 0 0 16px rgba(255,180,80,0.7); }
.bv-fl.tune .n { font-size: 30px; }
.bv-fl.tune.dim { color: #cfc6b6; text-shadow: 0 2px 0 #222, 0 0 3px #000; }
.bv-fl.tune.dim .n { font-size: 22px; }
.bv-fl.echo { color: #9fe0ff; text-shadow: 0 2px 0 #00243a, 0 0 3px #000, 0 0 16px rgba(110,200,255,0.7); }
.bv-fl.echo .n { font-size: 26px; }
.bv-fl.vein { color: var(--vein, #ff9cf5); text-shadow: 0 3px 0 rgba(0,0,0,0.9), 0 0 4px #000, 0 0 26px var(--vein, #ff9cf5); }
.bv-fl.vein .n { font-size: 46px; }
.bv-fl.vein .l { font-size: 20px; letter-spacing: 0.18em; }
.bv-fl.machine { font-weight: 700; color: var(--mc, #cfd6dc); text-shadow: 0 1px 0 #000, 0 0 3px #000; }
.bv-fl.machine .n { font-size: 17px; }
.bv-fl.shard { color: #7fd4ff; text-shadow: 0 2px 0 #002033, 0 0 3px #000, 0 0 12px rgba(127,212,255,0.6); }
.bv-fl.shard .n { font-size: 18px; }
.bv-fl.bigshard .n { font-size: 30px; }
`;

const MACHINE_COLORS = { piston: '#ffc98a', drill: '#9fdcff', laser: '#ffaef0' };

export function create(ctx) {
  injectStyle('floaters', CSS);
  const layer = ctx.ui?.layer ? ctx.ui.layer('floaters', 1) : document.body;
  const POOL = 48;
  const pool = [];
  for (let i = 0; i < POOL; i++) {
    const n = el('span.n'), l = el('span.l');
    const node = el('div.bv-fl', l, n);
    layer.appendChild(node);
    pool.push({ node, n, l, alive: false, p: new THREE.Vector3(), t: 0, life: 1, dx: 0, rise: 60, pop: 1.5, cls: '', born: 0 });
  }
  let cursor = 0;
  const v = new THREE.Vector3();

  function show({ pos, text, label = '', cls = '', life = 1.0, rise = 70, pop = 1.6, color = null, dx = (Math.random() - 0.5) * 50 }) {
    // prefer a free slot, else recycle the oldest
    let it = pool.find((x) => !x.alive);
    if (!it) { it = pool[cursor]; cursor = (cursor + 1) % POOL; }
    it.alive = true; it.p.copy(pos); it.t = 0; it.life = life; it.rise = rise; it.pop = pop; it.dx = dx;
    if (it.cls !== cls) { it.node.className = `bv-fl ${cls}`; it.cls = cls; }
    it.n.textContent = text;
    it.n.style.fontSize = '';
    it.l.textContent = label;
    it.l.style.display = label ? 'block' : 'none';
    if (color) { it.node.style.setProperty('--vein', color); it.node.style.setProperty('--mc', color); }
    return it;
  }

  const fmt = (x) => {
    if (x >= 1000) return Math.round(x).toLocaleString('en-US');
    if (x >= 10) return String(Math.round(x));
    return String(Math.round(x * 10) / 10);
  };
  const bigness = (amount) => THREE.MathUtils.clamp(0.85 + Math.log10(Math.max(1, amount)) * 0.18, 0.85, 1.45);

  // machine aggregation: uid → { sum, pos, t, type }
  const agg = new Map();
  // shard aggregation from player hits
  let shardSum = 0, shardT = 0;
  const shardPos = new THREE.Vector3();
  let hitSource = null;

  ctx.events.on('rock:hit', (e) => {
    if (!e?.point) return;
    hitSource = e.source || 'player';
    const amount = e.amount || 0;
    if (e.source === 'machine') {
      const key = e.machine?.uid ?? e.machine?.type ?? 'm';
      const a = agg.get(key) || { sum: 0, pos: new THREE.Vector3(), t: 0, type: e.machine?.type, n: 0 };
      a.sum += amount; a.pos.copy(e.point); a.n++;
      agg.set(key, a);
      return;
    }
    const pos = e.point.clone().addScaledVector(e.normal?.isVector3 ? e.normal : new THREE.Vector3(0, 0, 1), 0.3);
    pos.y += 0.15;
    if (e.source === 'vein' || e.veinShatter) {
      let col = '#ff9cf5';
      try { col = layerDef(e.tier, e.layerIndex).colors.glow; } catch { /* default */ }
      show({ pos: pos.clone().add(new THREE.Vector3(0, 0.4, 0)), text: fmt(amount), label: 'VEIN SHATTER!', cls: 'vein', life: 1.7, rise: 90, pop: 2.2, color: col, dx: 0 });
      return;
    }
    if (e.source === 'echo') { show({ pos, text: fmt(amount), label: 'ECHO', cls: 'echo', life: 0.9, rise: 55, pop: 1.4 }); return; }
    if (e.crit) { show({ pos, text: fmt(amount), label: e.weak ? 'WEAK SPOT · CRIT!' : 'CRIT!', cls: 'crit', life: 1.2, rise: 85, pop: 2.1 }); return; }
    if (e.weak) { show({ pos, text: fmt(amount), label: 'WEAK SPOT', cls: 'weak', life: 1.1, rise: 80, pop: 1.9 }); return; }
    const it = show({ pos, text: fmt(amount), cls: '', life: 0.9, rise: 65, pop: 1.5 });
    it.n.style.fontSize = `${Math.round(30 * bigness(amount))}px`;
  });

  ctx.events.on('shards:changed', ({ delta } = {}) => {
    if (!(delta > 0)) { hitSource = null; return; }
    const src = hitSource; hitSource = null;
    if (src === 'machine') return;
    if (src) {
      shardSum += delta; if (shardT <= 0) shardT = 0.35;
      return;
    }
    // not from a hit (layer break bonus, debug give, …): one big popup at the rock
    if (delta >= 1) {
      const R = ctx.rock?.getRadius?.() || 4.5;
      show({ pos: new THREE.Vector3(0, 3.2, R * 0.6), text: `+${Math.floor(delta)} ◆`, label: 'ORE SHARDS', cls: 'shard bigshard', life: 1.8, rise: 60, pop: 1.8, dx: 0 });
    }
  });
  ctx.events.on('rock:hit', (e) => { if (e?.point && e.source !== 'machine') shardPos.copy(e.point).addScaledVector(e.normal?.isVector3 ? e.normal : new THREE.Vector3(0, 0, 1), 0.4); });

  function project(it) {
    v.copy(it.p).project(ctx.camera);
    if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3) return null;
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }

  function update(dt) {
    // flush machine aggregates every ~0.6 s
    for (const [key, a] of agg) {
      a.t += dt;
      if (a.t >= 0.6) {
        if (a.sum > 0) show({ pos: a.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), text: `${fmt(a.sum)}`, cls: 'machine', life: 0.9, rise: 40, pop: 1.15, color: MACHINE_COLORS[a.type] || '#cfd6dc', dx: (Math.random() - 0.5) * 30 });
        agg.delete(key);
      }
    }
    if (shardT > 0) {
      shardT -= dt;
      if (shardT <= 0 && shardSum > 0) {
        const txt = shardSum >= 1 ? `+${Math.floor(shardSum)}` : `+${(Math.round(shardSum * 10) / 10)}`;
        show({ pos: shardPos.clone().add(new THREE.Vector3(0, -0.25, 0)), text: `${txt} ◆`, cls: 'shard', life: 1.0, rise: 45, pop: 1.2, dx: 60 + Math.random() * 20 });
        shardSum = 0;
      }
    }
    for (const it of pool) {
      if (!it.alive) continue;
      it.t += dt;
      const k = it.t / it.life;
      if (k >= 1) { it.alive = false; it.node.style.opacity = '0'; continue; }
      const s = project(it);
      if (!s) { it.node.style.opacity = '0'; continue; }
      const e = 1 - Math.pow(1 - k, 3);
      const popK = Math.min(1, it.t / 0.14);
      const scale = it.pop + (1 - it.pop) * (1 - Math.pow(1 - popK, 3)) - (k > 0.7 ? (k - 0.7) * 0.5 : 0);
      const x = s.x + it.dx * e, y = Math.max(96, s.y - it.rise * e); // stay clear of the top HUD bar
      const op = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
      it.node.style.opacity = op.toFixed(3);
      it.node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    }
  }

  return { update, show };
}
