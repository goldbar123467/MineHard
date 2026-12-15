// BEDROCK VAULT — Mine Decor: cozy things to buy for the cave. OWNER: lead.
//
// Sold at the Sell Counter (tab "Decor"). Each piece appears at its own spot around the cave's outer ring (out of the
// way of the pads, the stations, the tunnels and Biscuit's walk), drops in with a little bounce and a puff, and makes
// the mine a bit cozier: every piece adds DECOR_COZY to ore shards from everything (combat multiplies by shardMult()).
//   ctx.decor.buy(id) → { ok, reason? } · ctx.decor.owned(id) · ctx.decor.shardMult() · ctx.decor.render(onChange)
// Two pieces do something: sit on the Miner's Rest (E) — the eye sinks, the HUD and the pickaxe fade away and you just
// watch the machines; rest 20 s and you get up Well Rested (+DECOR_REST.swing swing speed for DECOR_REST.duration s).
// Toss DECOR_WISH.cost shards in the Wishing Fountain (E, once every DECOR_WISH.cooldown s) for a small random blessing.
// Models: town_bench, decor_mushrooms, crystal_cluster, lamp_post, town_fountain (Blender GLBs) with small procedural
// stand-ins; the bunting is procedural. State: state.decor { owned: { id: true } }.

import * as THREE from 'three';
import { DECOR, DECOR_COZY, DECOR_REST, DECOR_WISH, GEMS, CAT, CAT_HATS, depthOf } from '../core/data.js';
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

  // ------------------------------------------------------------------ the bench: sit and watch
  const spot = (id, k = 0) => { const d = DECOR.find((x) => x.id === id); return d ? spotOf(d, k) : null; };
  let restT = 0, resting = false;
  const R = () => D().rest || (D().rest = { left: 0 });
  const restMult = () => (R().left > 0 ? 1 + DECOR_REST.swing : 1);
  function sit() {
    const b = spot('bench');
    if (!b) return;
    // sit on the bench, facing the rock (the bench faces the cave centre)
    ctx.player?.sit?.({ x: b.x + Math.sin(b.yaw) * 0.35, z: b.z + Math.cos(b.yaw) * 0.35, yaw: Math.atan2(b.x, b.z) });
  }
  events.on('player:sit', ({ on }) => {
    resting = on; document.body.classList.toggle('bv-resting', on);
    if (on) { restT = 0; ctx.ui?.toast?.('Resting on the bench — move to get up', 'info', 2400); }
    else if (restT >= DECOR_REST.after) {
      R().left = DECOR_REST.duration;
      ctx.ui?.toast?.(`Well rested: +${Math.round(DECOR_REST.swing * 100)}% swing speed for ${Math.round(DECOR_REST.duration / 60)} min`, 'gold', 3000);
      events.emit('cards:changed', {});   // swing speed lives in the modifiers
      ctx.save?.save?.();
    }
  });
  // ------------------------------------------------------------------ the fountain: toss a shard, make a wish
  const W = () => D().wish || (D().wish = { cd: 0 });
  function wish() {
    const w = W();
    if (w.cd > 0) { ctx.ui?.toast?.(`The water is still settling — try again in ${Math.ceil(w.cd / 60)} min`, 'info', 2200); return; }
    if (state.shards < DECOR_WISH.cost) { ctx.ui?.toast?.(`You need ${DECOR_WISH.cost} ore shards to toss in`, 'bad', 2200); return; }
    ctx.actions.addShards(-DECOR_WISH.cost);
    w.cd = DECOR_WISH.cooldown;
    const f = spot('fountain');
    const at = f ? new THREE.Vector3(f.x, 0.8, f.z) : null;
    try { if (at) ctx.fx?.burst?.({ position: at, normal: new THREE.Vector3(0, 1, 0), color: '#9fe6ff', count: 20, speed: 2.2, size: 0.07, gravity: 4, life: 1.1, kind: 'glint' }); ctx.audio?.play?.('catBell', { pos: at }); } catch { /* optional */ }
    const depth = depthOf(state.rock.tier, state.rock.layer);
    const roll = Math.random();
    let text;
    if (roll < 0.3) { const g = Math.round(60 * (1 + depth)); state.gold += g; events.emit('gold:changed', { gold: state.gold, delta: g, source: 'wish' }); text = `A coin bobs up: +${g} gold`; }
    else if (roll < 0.55) { const pool = Object.keys(GEMS).filter((k) => GEMS[k].rarity === (Math.random() < 0.25 ? 'rare' : 'common')); const g = pool[Math.floor(Math.random() * pool.length)]; if (g) ctx.actions.grantGems(g, 1, false); text = `Something glitters at the bottom: a raw ${GEMS[g]?.name || 'gem'}!`; }
    else if (roll < 0.75 && ctx.seam?.spawn && !ctx.seam.active?.()) { ctx.seam.spawn(); text = 'Your wish comes true — a rich seam glints on the rock!'; }
    else if (roll < 0.9) { const n = DECOR_WISH.cost * 3; ctx.actions.addShards(n); text = `The fountain gives back threefold: +${n} ore shards`; }
    else text = 'The water ripples, and you feel a little luckier. (Nothing happened. Probably.)';
    ctx.ui?.toast?.(text, 'gold', 3400);
    events.emit('decor:wish', { text });
    ctx.save?.save?.();
  }
  function start() {
    const b = spot('bench'), f = spot('fountain');
    if (b) ctx.interact?.register?.({ id: 'decor-bench', position: new THREE.Vector3(b.x, 0.5, b.z), radius: 2.0, enabled: () => owned('bench') && !resting && root.visible,
      prompt: () => 'Sit on the bench and watch the machines', onInteract: sit });
    if (f) ctx.interact?.register?.({ id: 'decor-fountain', position: new THREE.Vector3(f.x, 0.5, f.z), radius: 2.4, enabled: () => owned('fountain') && root.visible,
      prompt: () => (W().cd > 0 ? `Wishing Fountain (settling · ${Math.ceil(W().cd / 60)} min)` : `Toss ${DECOR_WISH.cost} shards in the Wishing Fountain`), onInteract: wish });
  }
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
  // ---- Biscuit's wardrobe
  const H = () => { const c = state.cat || (state.cat = { purr: 0, cd: 0, pets: 0 }); return c.hats || (c.hats = { owned: {}, worn: null }); };
  function hatAction(h, onChange) {
    const w = H();
    if (!w.owned[h.id]) {
      if (state.gold < h.cost) { ctx.ui.toast(`Need ${h.cost.toLocaleString('en-US')} gold`, 'bad'); return; }
      state.gold -= h.cost; events.emit('gold:changed', { gold: state.gold, delta: -h.cost, source: 'decor' });
      w.owned[h.id] = true; w.worn = h.id;
      ctx.ui.toast(`${CAT.name} is wearing her ${h.name}!`, 'good', 2600);
    } else w.worn = w.worn === h.id ? null : h.id;
    events.emit('cat:wardrobe', { worn: w.worn });
    ctx.save?.save?.();
    onChange?.();
  }
  function render(onChange) {
    const w = H();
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
      })),
      el('div.bvd-sum', el('b', `${CAT.name}’s wardrobe`), ' — little hats for the mine cat (just for looks).'),
      el('div.bvd-grid', ...CAT_HATS.map((h) => {
        const own = !!w.owned[h.id], worn = w.worn === h.id;
        return el(`div.bvd-card${worn ? '.own' : ''}`, { dataset: { test: `cathat-${h.id}` } },
          el('div.g', h.glyph), el('h3', h.name), el('div.bl', h.blurb),
          el('button.bv-btn.good', { disabled: !own && state.gold < h.cost, dataset: { test: `cathat-btn-${h.id}` }, onclick: () => hatAction(h, onChange) },
            !own ? `Buy — ${h.cost.toLocaleString('en-US')}g` : worn ? 'Take it off' : 'Put it on'));
      })));
  }

  injectStyle('bv-rest', `body.bv-resting #bv-hud { opacity: 0.18 !important; transition: opacity 1.2s; }`);
  let t = 0;
  function update(dt) {
    t += dt;
    if (resting) restT += dt;
    const r = R();
    if (r.left > 0) { r.left = Math.max(0, r.left - dt); if (r.left === 0) events.emit('cards:changed', {}); }
    const w = W();
    if (w.cd > 0) w.cd = Math.max(0, w.cd - dt);
    root.visible = (ctx.zones?.current ?? 'mine') === 'mine';
    for (const p of placed.values()) {
      if (p.pop >= 1) continue;
      p.pop = Math.min(1, p.pop + dt / 0.6);
      const k = p.pop, s = 1 + Math.sin(k * Math.PI) * 0.18 * (1 - k);
      p.group.scale.set(1, Math.min(1, k * 1.6) * s, 1);
    }
  }
  return { start, update, buy, owned, shardMult, restMult, render, count, wish, sit };
}
