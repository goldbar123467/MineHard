// BEDROCK VAULT — Mine Services: rock dust, ventilation and lighting in the mine. OWNER: lead.
//
// Dust: every point of damage to the rock puts dust in the air (DUST.perDamage); each second the air clears a share of
// it (DUST.clear + the fans' clear rate). Above DUST.slowFrom the machines clog (up to DUST.maxSlow slower at full dust)
// and the cave hazes over (fog thickens and tints, the dust motes grow). Bought at the Sell Counter (Mine Services):
//   Ventilation 1-4: wall fans appear (vent_fan.glb, blades spin), each level clears dust faster; with the air clean,
//     fresh air speeds machines up +2% per level.
//   Lighting 1-5: festoon strings of warm bulbs across the cave + a brighter fill (no new real lights, see the skill);
//     +4% ore shards per level (miners see the seams).
//   ctx.mineAir = { dust, machineSpeedMult(), shardMult(), buy(kind), renderServices(), level(kind) }
// Events: services:bought { kind, level }.
import * as THREE from 'three';
import { DUST, MINE_SERVICES } from '../core/data.js';
import { wallRadiusAt, ceilingAt } from './terrain.js';
import { volumeMaterial } from './shaders.js';
import { el, injectStyle } from '../ui/dom.js';

const FAN_ANGLES = [75, -75, 145, -145];          // degrees from +z, clear of tunnel mouths and stations
const FAN_Y = 2.7;

export function create(ctx) {
  const { state, events, scene } = ctx;
  const M = () => state.mine || (state.mine = { vent: 0, light: 0, dust: 0 });
  const level = (kind) => Math.max(0, Math.min(MINE_SERVICES[kind].maxLevel, M()[kind] | 0));

  // ------------------------------------------------------------------------------------------ dust simulation
  let inflow = 0;
  events.on('rock:hit', (e) => { if (e.amount > 0) inflow += e.amount * DUST.perDamage; });
  const clearRate = () => DUST.clear + (MINE_SERVICES.vent.clear[level('vent')] || 0);
  function machineSpeedMult() {
    const d = M().dust || 0;
    const slow = d > DUST.slowFrom ? DUST.maxSlow * Math.min(1, (d - DUST.slowFrom) / (1 - DUST.slowFrom)) : 0;
    const fresh = d < 0.2 ? MINE_SERVICES.vent.fresh * level('vent') : 0;
    return (1 - slow) * (1 + fresh);
  }
  const shardMult = () => 1 + MINE_SERVICES.light.shards * level('light');

  // ------------------------------------------------------------------------------------------ fans
  const root = new THREE.Group(); root.name = 'mine-services';
  scene.add(root);
  const fans = FAN_ANGLES.map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const r = wallRadiusAt(FAN_Y, a) - 0.45;
    const g = new THREE.Group(); g.name = `vent-fan-${i}`;
    g.position.set(Math.sin(a) * r, FAN_Y, Math.cos(a) * r);
    g.rotation.y = Math.atan2(-g.position.x, -g.position.z);       // local +Z faces the cave centre
    // procedural fallback (replaced by vent_fan.glb): iron ring + four blades
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 6, 24), new THREE.MeshStandardMaterial({ color: '#2a2622', metalness: 0.7, roughness: 0.6 }));
    const blades = new THREE.Group(); blades.name = 'blades';
    const bm = new THREE.MeshStandardMaterial({ color: '#8d949b', metalness: 0.6, roughness: 0.4 });
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.02), bm); b.position.y = 0.2; const p = new THREE.Group(); p.rotation.z = (k / 4) * Math.PI * 2; b.rotation.y = 0.4; p.add(b); blades.add(p); }
    const body = new THREE.Group(); body.add(ring, blades);
    g.add(body);
    try { ctx.assets?.swapIn?.('vent_fan', body)?.catch?.(() => {}); } catch { /* optional */ }
    // dust drawn into the fan: a soft streaky cone from the cave toward the vent
    const cone = new THREE.CylinderGeometry(0.4, 0.9, 1.8, 18, 1, true); cone.rotateX(-Math.PI / 2); cone.translate(0, 0, 1.0);
    const mat = volumeMaterial({ color: '#d8c8a8', intensity: 0, top: 0.2, bottom: 1, streaks: 1.4 });
    const stream = new THREE.Mesh(cone, mat); stream.renderOrder = 3; stream.frustumCulled = true;
    g.add(stream);
    g.visible = false;
    root.add(g);
    return { g, body, mat, stream, spin: 0, blades: null, lastChild: null };
  });

  // ------------------------------------------------------------------------------------------ festoon lighting
  // five strings of warm bulbs strung under the ceiling, one per lighting level (instanced bulbs + a cable each)
  const bulbGeo = new THREE.SphereGeometry(0.06, 8, 6);
  const bulbMat = new THREE.MeshStandardMaterial({ name: 'Emissive_Festoon', color: '#000000', emissive: '#ffc070', emissiveIntensity: 2.4, roughness: 0.6 });
  const cableMat = new THREE.MeshStandardMaterial({ color: '#1c1916', roughness: 0.9 });
  const STRINGS = [[-60, 40], [60, -40], [-130, 130], [20, 160], [-20, -160]];
  const strings = STRINGS.map(([a0, a1], i) => {
    const p = (deg, k) => { const a = (deg * Math.PI) / 180, r = 9.5; const x = Math.sin(a) * r, z = Math.cos(a) * r; return new THREE.Vector3(x, Math.min(ceilingAt(x, z) - 0.6, 6.4), z); };
    const A = p(a0), B = p(a1);
    const pts = [];
    const N = 22;
    for (let k = 0; k <= N; k++) { const t = k / N; const q = A.clone().lerp(B, t); q.y -= Math.sin(t * Math.PI) * 1.1; pts.push(q); }
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 4, false), cableMat);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, N - 1);
    const m4 = new THREE.Matrix4();
    for (let k = 1; k < N; k++) bulbs.setMatrixAt(k - 1, m4.makeTranslation(pts[k].x, pts[k].y - 0.07, pts[k].z));
    bulbs.instanceMatrix.needsUpdate = true; bulbs.computeBoundingSphere();
    const g = new THREE.Group(); g.name = `festoon-${i}`; g.add(cable, bulbs); g.visible = false;
    root.add(g);
    return g;
  });

  function applyLevels() {
    const v = level('vent'), l = level('light');
    fans.forEach((f, i) => { f.g.visible = i < v; });
    strings.forEach((s, i) => { s.visible = i < l; });
    ctx.world?.setLightBoost?.(1 + MINE_SERVICES.light.boost * l);
  }
  applyLevels();
  events.on('save:loaded', applyLevels);

  // ------------------------------------------------------------------------------------------ HUD chip
  injectStyle('bv-mineair', `
#bv-air { position: absolute; left: 16px; bottom: 136px; display: none; align-items: center; gap: 8px; padding: 5px 12px 5px 8px; font-size: 13px; font-family: var(--bv-font, system-ui, sans-serif);
  background: rgba(12,10,9,0.72); border-left: 2px solid #d8c8a8; text-shadow: 0 1px 3px #000; color: var(--bv-text, #eee); pointer-events: none; }
#bv-air.on { display: flex; }
#bv-air .bar { width: 64px; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.12); overflow: hidden; }
#bv-air .bar i { display: block; height: 100%; background: linear-gradient(90deg, #c9b48a, #e08a4a); }
#bv-air .m { color: #b8ada0; }
.bvms { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.bvms-card { padding: 14px; border-radius: 12px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); display: flex; flex-direction: column; gap: 8px; }
.bvms-card h3 { margin: 0; font-size: 17px; }
.bvms-card .bl { font-size: 12px; color: var(--bv-muted); line-height: 1.45; }
.bvms-pips { display: flex; gap: 4px; } .bvms-pips i { width: 18px; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.12); } .bvms-pips i.on { background: #ffd27a; }
.bvms-eff { font-size: 13px; color: #ffd27a; }
.bvms-dust { grid-column: 1 / -1; display: flex; gap: 12px; align-items: center; font-size: 13px; color: var(--bv-muted); }
.bvms-dust .bar { flex: 1; height: 8px; border-radius: 4px; background: rgba(255,255,255,0.1); overflow: hidden; } .bvms-dust .bar i { display: block; height: 100%; background: linear-gradient(90deg, #c9b48a, #e08a4a); }
`);
  const chip = el('div', { id: 'bv-air' });
  // the HUD is created after this module: attach once it exists (inherits the UI font + hides with the HUD)
  const attach = () => { const hud = document.getElementById('bv-status') || document.getElementById('bv-hud'); if (hud && chip.parentNode !== hud) hud.appendChild(chip); };   // cozy HUD: one status stack
  events.on('game:start', attach);
  setTimeout(attach, 0);
  let chipKey = '';
  function updateChip() {
    const d = M().dust || 0;
    const show = (ctx.zones?.current ?? 'mine') === 'mine' && d > 0.22;
    const slow = Math.round((1 - Math.min(1, machineSpeedMult())) * 100);
    const key = `${show}|${Math.round(d * 20)}|${slow}`;
    if (key === chipKey) return;
    chipKey = key;
    chip.classList.toggle('on', show);
    if (!show) return;
    chip.replaceChildren(el('span', '🌫'), el('span', 'Dusty air'), el('span.bar', el('i', { style: { width: `${Math.round(d * 100)}%` } })),
      slow > 0 ? el('span.m', `machines −${slow}%`) : el('span.m', 'settling'), level('vent') < MINE_SERVICES.vent.maxLevel ? el('span.m', '· Ventilation at the Sell Counter') : '');
  }

  // ------------------------------------------------------------------------------------------ frame
  const fogTint = new THREE.Color('#6a5a46');
  let t = 0;
  function update(dt) {
    t += dt;
    const S = M();
    // dust: inflow from damage, proportional clearing
    S.dust = Math.max(0, Math.min(1, (S.dust || 0) + inflow - (S.dust || 0) * clearRate() * dt));
    inflow = 0;
    const inMine = (ctx.zones?.current ?? 'mine') === 'mine';
    if (inMine) {
      // haze: thicker, dustier fog + bigger motes (cavern sets the base fog every frame before this runs)
      const k = S.dust;
      if (scene.fog?.isFogExp2 && k > 0.01) { scene.fog.density *= 1 + 1.1 * k; scene.fog.color.lerp(fogTint, 0.28 * k); }
      const mm = ctx.world?.ambient?.moteMat;
      if (mm) mm.uniforms.uSize.value = 2.2 * (1 + 0.8 * k);
    }
    // fans: blades spin with their level, the dust stream shows how much they're pulling
    const v = level('vent');
    for (let i = 0; i < fans.length; i++) {
      const f = fans[i];
      if (!f.g.visible) continue;
      if (f.body.children[0] !== f.lastChild) { f.lastChild = f.body.children[0]; f.blades = f.body.getObjectByName('blades'); }
      f.spin += dt * (5 + 2.5 * v);
      if (f.blades) f.blades.rotation.z = f.spin;
      f.mat.uniforms.uTime.value = t;
      f.mat.uniforms.uIntensity.value = 0.02 + 0.2 * S.dust;    // a soft dusty draught, not a spotlight
      f.stream.visible = S.dust > 0.06;
    }
    bulbMat.emissiveIntensity = 2.2 + 0.25 * Math.sin(t * 1.3);
    updateChip();
  }

  // ------------------------------------------------------------------------------------------ buying + shop section
  function buy(kind) {
    const def = MINE_SERVICES[kind];
    const lv = level(kind);
    if (lv >= def.maxLevel) return { ok: false, reason: 'Already at max level' };
    const cost = def.costs[lv];
    const r = ctx.actions.spendGold(cost, 'storage');
    if (!r.ok) return r;
    M()[kind] = lv + 1;
    applyLevels();
    events.emit('services:bought', { kind, level: lv + 1 });
    ctx.save?.save?.();
    return { ok: true, level: lv + 1, cost };
  }
  function effectText(kind, lv) {
    if (kind === 'vent') return lv ? `Fans clear dust ${Math.round((1 + MINE_SERVICES.vent.clear[lv] / DUST.clear) * 100) / 100}× as fast · fresh air +${Math.round(MINE_SERVICES.vent.fresh * lv * 100)}% machine speed` : 'No fans yet — the dust only settles slowly';
    if (kind === 'rail') return lv ? `${lv} cart${lv > 1 ? 's' : ''} on the ring · +${Math.round(MINE_SERVICES.rail.ore[lv] * 100)}% ore up the lift from every machine` : 'No railway yet — ore goes up the lift as it is';
    return lv ? `+${Math.round(MINE_SERVICES.light.shards * lv * 100)}% ore shards · ${lv} string${lv > 1 ? 's' : ''} of lamps` : 'Just the old lanterns';
  }
  function renderServices(onChange) {
    const card = (kind) => {
      const def = MINE_SERVICES[kind], lv = level(kind), max = lv >= def.maxLevel, cost = def.costs[lv];
      return el('div.bvms-card', { dataset: { test: `services-${kind}` } },
        el('h3', `${def.glyph} ${def.name}`), el('div.bvms-pips', ...Array.from({ length: def.maxLevel }, (_, i) => el(`i${i < lv ? '.on' : ''}`))),
        el('div.bl', def.blurb),
        el('div.bvms-eff', effectText(kind, lv)),
        max ? el('div.bvms-eff', '✓ fully installed') : el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
          el('button.bv-btn.good', { disabled: state.gold < cost, dataset: { test: `services-buy-${kind}` }, onclick: () => {
            const r = buy(kind);
            if (!r.ok) { ctx.ui.toast(r.reason, 'bad'); return; }
            ctx.ui.toast(`${def.name} level ${r.level} installed!`, 'good');
            onChange?.();
          } }, `Install level ${lv + 1} — ${cost.toLocaleString('en-US')}g`),
          el('span.bl', `next: ${effectText(kind, lv + 1)}`)));
    };
    const d = M().dust || 0;
    return el('div.bvms',
      el('div.bvms-dust', '🌫 Dust in the air', el('span.bar', el('i', { style: { width: `${Math.round(d * 100)}%` } })), `${Math.round(d * 100)}%`,
        machineSpeedMult() < 1 ? ` · machines ${Math.round((1 - machineSpeedMult()) * 100)}% slower` : ''),
      card('vent'), card('light'), card('rail'));
  }

  return { update, buy, level, machineSpeedMult, shardMult, renderServices, get dust() { return M().dust || 0; }, debug: { setDust: (v) => { M().dust = v; } } };
}
