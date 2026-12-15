// BEDROCK VAULT — the vault chest + card reveal. OWNER: agent 2 (rock & rewards).
// Visible while state.rock.phase is 'broken' or 'opened'. E opens it → ctx.progression.openChest() →
// chest:open → the lid bursts open with light, three cards fly out and flip face-up in the reveal panel
// (mouse released). Closing the panel ("Collect & dig deeper", Esc, Back) calls ctx.progression.closeChest().
//
//   chest.object3D   the chest root (at LAYOUT.chestPos, front +Z)
//   chest.base / chest.lid   model part groups (docs/MODELS.md: chest_base / chest_lid; GLB swap-in)
//   chest.isRevealing()      reveal panel up?
// Emits card:flip { index, card } as each revealed card turns face-up.

import * as THREE from 'three';
import { LAYOUT, layerDef } from '../core/data.js';
import { buildChest, createChestMaterials } from './chestModel.js';
import { createReveal } from './chestReveal.js';
import { createParticles } from './rockFx.js';

const SHAFT_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const SHAFT_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uTime, uAlpha, uPow, uStreak;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
float h(float x) { return fract(sin(x * 91.3) * 47453.5); }
void main() {
  float edge = pow(abs(dot(vN, vV)), 1.6);
  float fall = pow(1.0 - vUv.y, uPow) * smoothstep(0.0, 0.06, vUv.y);
  float a = vUv.x * 40.0;
  float st = mix(1.0, 0.55 + 0.45 * sin(a * 0.9 + uTime * 0.7) * sin(a * 0.37 - uTime * 0.45 + 1.3), uStreak);
  float al = edge * fall * st * uAlpha;
  gl_FragColor = vec4(uColor * al, 1.0);
}`;

const SEAM = new THREE.Color('#ffcf7a');
const WARM = new THREE.Color('#ffc062');

export function create(ctx) {
  const { state, events } = ctx;
  const root = new THREE.Group();
  root.name = 'chest';
  root.position.set(LAYOUT.chestPos.x, 0, LAYOUT.chestPos.z);
  root.visible = false;
  ctx.scene.add(root);

  const mats = createChestMaterials();
  const model = buildChest(mats);
  const holder = new THREE.Group(); // appear / hop / sink offset
  root.add(holder);
  const base = new THREE.Group();
  const lid = new THREE.Group();
  base.name = 'chest_base';
  lid.name = 'chest_lid';
  lid.position.set(0, 0.75, -0.45);
  for (const c of [...model.base.children]) base.add(c);
  for (const c of [...model.lid.children]) lid.add(c);
  holder.add(base, lid);
  try { ctx.assets?.swapIn?.('chest_base', base); ctx.assets?.swapIn?.('chest_lid', lid); } catch { /* optional */ }

  // ------------------------------------------------------------------ light & atmosphere
  const fx = new THREE.Group();
  root.add(fx);
  const mkShaft = (rTop, rBot, height, color, pow, streak) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, height, 40, 1, true);
    g.translate(0, height / 2, 0);
    const m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uAlpha: { value: 0 }, uPow: { value: pow }, uStreak: { value: streak } },
      vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    // uv.y runs bottom→top on a cylinder side: flip so the bright end is at the bottom
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    return mesh;
  };
  const shaft = mkShaft(1.15, 0.75, 10.5, '#ffcf7a', 1.25, 1); // god ray falling onto the chest
  shaft.position.y = 0;
  fx.add(shaft);
  const burstRays = mkShaft(1.3, 0.48, 3.2, '#ffe2a0', 1.6, 1);  // light pouring out of the open chest
  burstRays.position.y = 0.7;
  burstRays.scale.set(0.01, 0.01, 0.01);
  fx.add(burstRays);
  const pool = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: t, color: '#ffbf60', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.015;
    m.renderOrder = 3;
    return m;
  })();
  fx.add(pool);
  const innerGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: pool.material.map, color: new THREE.Color('#ffd27a').multiplyScalar(2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
  innerGlow.position.set(0, 0.85, 0);
  innerGlow.scale.set(1.8, 1.4, 1);
  innerGlow.renderOrder = 5;
  fx.add(innerGlow);
  const light = new THREE.PointLight('#ffc062', 0, 9, 1.6);
  light.position.set(0, 1.5, 0.7);
  const ownLight = (ctx.quality?.tier?.dynLights ?? 3) >= 4; // below Ultra: borrow fx's light pool instead
  if (ownLight) root.add(light);
  const lightWorld = new THREE.Vector3();
  const motes = createParticles(ctx, { max: 260, additive: true });

  const reveal = createReveal(ctx);
  // the chest body is solid (agent 1's interact ignores a collider that contains its own target for line of sight)
  const collider = ctx.addCollider({ x: LAYOUT.chestPos.x, z: LAYOUT.chestPos.z, r: 0.72, enabled: false });

  // ------------------------------------------------------------------ state
  let mode = 'hidden';   // hidden | appearing | waiting | open | sinking
  let t = 0, modeT = 0, lidAngle = 0, lidVel = 0, lidTarget = 0, rattleT = 2.4, moteAcc = 0, burst = 0;
  let gemColor = new THREE.Color('#ffb347');

  function setLayerColors() {
    const L = layerDef(state.rock.tier, state.rock.layer);
    gemColor = new THREE.Color(L.colors.glow);
    mats.gem.color.set(L.colors.vein);
    mats.gem.emissive.set(L.colors.glow);
  }

  function show(instant) {
    setLayerColors();
    root.visible = true;
    collider.enabled = true;
    mode = instant ? 'waiting' : 'appearing';
    modeT = instant ? 10 : 0;
    lidAngle = state.rock.phase === 'opened' ? -1.9 : 0;
    lidTarget = lidAngle;
    lidVel = 0;
    holder.position.y = instant ? 0 : -1.1;
    holder.rotation.set(0, 0, 0);
    burstRays.scale.setScalar(state.rock.phase === 'opened' ? 1 : 0.01);
  }

  function hide() {
    root.visible = false;
    collider.enabled = false;
    mode = 'hidden';
    light.intensity = 0;
  }

  function sync(fromLoad) {
    const phase = state.rock.phase;
    if (phase === 'intact') { if (mode !== 'sinking') hide(); return; }
    if (mode === 'hidden') show(fromLoad);
  }

  events.on('rock:break', () => { setLayerColors(); show(false); modeT = -0.35; });
  events.on('rock:layerStart', ({ fromLoad }) => {
    if (fromLoad) { reveal.close(true); hide(); sync(true); return; }
    if (root.visible) { mode = 'sinking'; modeT = 0; }
  });
  events.on('chest:open', ({ cards, chest, silent }) => {
    if (silent) return;   // set aside by Larry (machines kept working): no lid, no reveal — see autoCollect below
    mode = 'open';
    modeT = 0;
    lidTarget = -1.95;
    lidVel = -14;
    burst = 1;
    const origin = root.position.clone().add(new THREE.Vector3(0, 0.8, 0));
    try { ctx.player?.shake?.(0.05, 0.3); } catch { /* optional */ }
    try {
      ctx.fx?.burst?.({ position: origin.clone(), normal: new THREE.Vector3(0, 1, 0), color: '#ffd25e', count: 30, speed: 5.5, size: 0.06, gravity: 7, life: 1.1, kind: 'glint' });
      ctx.fx?.burst?.({ position: origin.clone(), normal: new THREE.Vector3(0, 1, 0), color: '#fff0c0', count: 20, speed: 7, life: 0.5, kind: 'spark' });
    } catch { /* optional */ }
    for (let k = 0; k < 90; k++) {
      const a = Math.random() * Math.PI * 2;
      motes.emit({ position: origin, velocity: new THREE.Vector3(Math.cos(a) * 1.2, 3 + Math.random() * 3.5, Math.sin(a) * 1.2), spread: 1.2, color: Math.random() < 0.3 ? '#ffffff' : '#ffc94a', size: 0.11, sizeEnd: 0.02, alpha: 1, life: 1.5, gravity: 2.5, drag: 0.9, jitter: 0.5 });
    }
    reveal.open({ cards, chest, origin });
  });

  // ------------------------------------------------------------------ per frame
  // ---- beta: machines never wait on you. Once you have machines, a chest left unopened for AUTO_AFTER s is set aside
  // (its gold, cards, gear and gems go straight to you, with a note) and the next layer rises.
  const AUTO_AFTER = 45;
  let brokenT = 0;
  function autoCollect(dt) {
    if (state.rock.phase !== 'broken' || !state.chest || !(state.machines?.length > 0) || ctx.ui.currentPanel?.()) { brokenT = 0; return; }
    brokenT += dt;
    if (brokenT < AUTO_AFTER) return;
    brokenT = 0;
    const r = ctx.progression.openChest({ silent: true });
    if (!r) return;
    const bits = [];
    if (r.chest.gold) bits.push(`${r.chest.gold.toLocaleString('en-US')} gold`);
    if (r.cards?.length) bits.push(`${r.cards.length} card${r.cards.length > 1 ? 's' : ''}`);
    if (r.gems?.length) bits.push(`${r.gems.reduce((a, g) => a + (g.n || 1), 0)} gem${r.gems.length > 1 ? 's' : ''}`);
    if (r.gear?.length) bits.push(`${r.gear.length} gear`);
    ctx.ui?.toast?.(`📦 Larry set the chest aside for you so the machines could keep working: ${bits.join(' · ') || 'nothing much'}`, 'gold', 4200);
    ctx.progression.closeChest();
  }

  function update(dt) {
    t += dt;
    modeT += dt;
    autoCollect(dt);
    reveal.update(dt);
    motes.update(dt);
    shaft.material.uniforms.uTime.value = t;
    burstRays.material.uniforms.uTime.value = t;
    if (!root.visible) return;

    // appear: rise out of the split rock with a bounce
    let targetAlpha = 0.55;
    if (mode === 'appearing') {
      const k = Math.max(0, modeT) / 0.6;
      if (k >= 1) { mode = 'waiting'; holder.position.y = 0; }
      else holder.position.y = -1.1 * Math.pow(1 - k, 3) + Math.sin(Math.min(1, k) * Math.PI) * 0.12;
      targetAlpha = Math.max(0, Math.min(1, modeT / 0.8)) * 0.55;
    } else if (mode === 'waiting') {
      // impatient lid rattle + a puff of light from the seam
      rattleT -= dt;
      if (rattleT < 0) {
        rattleT = 2.2 + Math.random() * 1.6;
        lidVel -= 2.6;
        holder.position.y = 0.035;
        for (let k = 0; k < 12; k++) motes.emit({ position: root.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.78, 0.46)), velocity: new THREE.Vector3(0, 0.9, 0.5), spread: 0.4, color: '#ffd27a', size: 0.06, sizeEnd: 0.015, alpha: 1, life: 0.9, gravity: -0.3, drag: 1.2 });
      }
      holder.position.y = Math.max(0, holder.position.y - dt * 0.25);
    } else if (mode === 'open') {
      targetAlpha = 0.75;
    } else if (mode === 'sinking') {
      const k = Math.min(1, modeT / 0.7);
      holder.position.y = -1.2 * k * k;
      collider.enabled = false;
      targetAlpha = 0.55 * (1 - k);
      if (k >= 1) { hide(); return; }
    }

    // lid spring (critically-ish damped, overshoots when it bursts open)
    lidVel += ((lidTarget - lidAngle) * 120 - lidVel * 11) * dt;
    lidAngle += lidVel * dt;
    if (mode !== 'open' && lidAngle > 0) { lidAngle = 0; lidVel = Math.min(0, -lidVel * 0.3); }
    lid.rotation.x = lidAngle;

    // light + atmosphere
    burst = Math.max(0, burst - dt * 1.4);
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.4);
    const sa = shaft.material.uniforms.uAlpha;
    sa.value += (targetAlpha * pulse - sa.value) * Math.min(1, dt * 3);
    pool.material.opacity = sa.value * 0.9 + burst * 0.6;
    const openK = mode === 'open' ? Math.min(1, modeT / 0.25) : 0;
    burstRays.scale.set(0.5 + 0.5 * openK, Math.max(0.01, openK), 0.5 + 0.5 * openK);
    burstRays.rotation.y = t * 0.25;
    burstRays.material.uniforms.uAlpha.value = openK * (0.5 + burst * 0.8);
    innerGlow.material.opacity = Math.min(1, openK * (0.5 + 0.4 * pulse) + burst * 0.45);
    innerGlow.scale.set(1.8 + burst * 1.1, 1.4 + burst * 1.3, 1);
    mats.seam.color.copy(SEAM).multiplyScalar(1.6 + 1.2 * pulse + (mode === 'waiting' && rattleT > 2.0 ? 2 : 0));
    mats.gem.emissiveIntensity = 1.6 + 0.8 * pulse;
    light.intensity = (mode === 'sinking' ? sa.value * 6 : 3 * pulse + (mode === 'open' ? 4 : 0)) + burst * 14;
    light.color.copy(gemColor).lerp(WARM, 0.7);
    if (!ownLight && light.intensity > 0.05 && root.visible) ctx.fx?.requestLight?.(root.localToWorld(lightWorld.copy(light.position)).clone(), light.color, light.intensity);

    // floating motes rising around the chest
    moteAcc += dt * (mode === 'open' ? 26 : 14);
    while (moteAcc > 1) {
      moteAcc -= 1;
      const a = Math.random() * Math.PI * 2, rr = 0.3 + Math.random() * 1.1;
      motes.emit({ position: root.position.clone().add(new THREE.Vector3(Math.cos(a) * rr, 0.2 + Math.random() * 0.6, Math.sin(a) * rr)), velocity: new THREE.Vector3(0, 0.35 + Math.random() * 0.5, 0), spread: 0.12, color: Math.random() < 0.25 ? gemColor : '#ffd27a', size: 0.05, sizeEnd: 0.015, alpha: 0.9, life: 2.6, gravity: -0.05, drag: 0.4, fade: 0.3 });
    }
  }

  function start() {
    ctx.interact?.register?.({
      id: 'chest',
      position: new THREE.Vector3(LAYOUT.chestPos.x, 0.6, LAYOUT.chestPos.z),
      radius: 3.4,
      enabled: () => state.rock.phase === 'broken' && root.visible && mode !== 'sinking',
      prompt: () => (layerDef(state.rock.tier, state.rock.layer).isCore ? 'Open the Crystal Core vault' : 'Open the vault chest'),
      onInteract: () => ctx.progression.openChest(),
      priority: 10,
    });
    sync(true);
  }

  return { object3D: root, base, lid, start, update, isRevealing: () => reveal.isOpen() };
}
