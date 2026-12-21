// BEDROCK VAULT — vistas: the big Blender sets that fill the upper half of every zone. OWNER: lead.
//
//   mine       The Old Workings: two storeys of timber galleries, cabins, a waterfall driving a waterwheel, ore buckets
//   undertown  Lantern Terraces: cliff houses above the town, rope bridges, a crystal sky and the mail airship
//   arena      The Wyrm's Rest: a colossal skeleton coiled round the arena, lava falls in the corners
//   factory    The Great Clockwork: a wall of meshing gears, line shafts, a lit rose window
//   market     The Geode: amethyst vault, guild balconies, paper lanterns
//
// Each is assets/models/vista_<zone>.glb (tools/blender/vistas.py): Cycles lighting baked into vertex colours, drawn
// UNLIT, so a whole set costs 4–8 draw calls of the cheapest pixels there are and hides PBR wall behind it. No lights,
// no colliders, no shadows, nothing here is gameplay.
//
// Wall glow: the lamps that lit the bake are exported too; at load their light is summed into a vertex attribute of the
// zone's OWN cave wall and added there as emitted light, so lanterns really light the rock behind them (one attribute,
// no real lights, on every tier). Crystals marked `accent` follow the mine's mood colour, rock glow included.
//
// Life: the waterwheel, ore buckets and clockwork run faster while your machines / polishing bays work; the wyrm's eyes
// flare when a round starts; the airship drifts round the town.
//   ctx.vistas.root(zone) → Group | undefined · ctx.vistas.ready(zone) → bool

import * as THREE from 'three';
import { ZONES } from '../core/data.js';
import { smoothDamp, spring } from '../core/motion.js';
import { softSprite } from './tex.js';

const NAMES = ['mine', 'undertown', 'arena', 'factory', 'market'];
/** Strength of the lamps on the cave wall, per zone (the bake's watts → emitted wall light). */
const WALL_GAIN = { mine: 0.05, undertown: 0.05, arena: 0.04, factory: 0.03, market: 0.05 };
/** Cable ends of the mine's ore buckets (angle°, angle°) — vistas.py mine(). */
const CABLES = { bucket_a: [140, 330], bucket_b: [218, 48] };
const CABLE_R = 13.3;
/** Gear pitch radii, in train order from the middle out — vistas.py factory(). */
const GEARS = [1.05, 0.68, 1.1, 0.58];

export function create(ctx) {
  const { scene, events, state } = ctx;
  const Q = ctx.quality?.tier || {};
  const low = !!Q.lambert;
  const sets = {};

  // ------------------------------------------------------------------------------------------------ materials
  const uTime = { value: 0 }, uAccent = { value: new THREE.Color('#ffffff') };
  const uEyes = { value: 1 };
  const setMat = new THREE.MeshBasicMaterial({ name: 'Vista', vertexColors: true, side: THREE.DoubleSide });
  // windows and lamps: HDR so bloom catches them; each island flickers on its own phase (hashed from its position)
  const glowMat = new THREE.MeshBasicMaterial({ name: 'VistaGlow', vertexColors: true, side: THREE.DoubleSide });
  glowMat.color.setScalar(low ? 1.25 : 1.9);
  glowMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime; s.uniforms.uEyes = uEyes;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uEyes;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        { float h = fract(sin(dot(floor(position * 1.1), vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 6.2831;
          vColor.rgb *= (0.9 + 0.07 * sin(uTime * (1.3 + h * 0.2) + h) + 0.05 * sin(uTime * 6.7 + h * 3.0)) * uEyes; }`);
  };
  const accentMat = new THREE.MeshBasicMaterial({ name: 'VistaAccent', vertexColors: true, side: THREE.DoubleSide });
  /** Falling water / lava: streaks running down the ribbon (uv.y = metres downstream), ragged see-through edges. */
  const flowMat = (lava) => new THREE.ShaderMaterial({
    name: lava ? 'VistaLava' : 'VistaWater', side: THREE.DoubleSide, transparent: !lava, depthWrite: !!lava, fog: true, vertexColors: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uGain: { value: 1 } }]),
    vertexShader: `varying vec2 vUv; varying vec3 vCol;
      #include <fog_pars_vertex>
      void main() { vUv = uv; vCol = color.rgb; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime, uGain; varying vec2 vUv; varying vec3 vCol;
      #include <common>
      #include <fog_pars_fragment>
      float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float edge = min(vUv.x, 1.0 - vUv.x);
        ${lava ? `
        float d = -vUv.y * 0.9 + uTime * 0.42;
        float n = n2(vec2(vUv.x * 5.0, d * 1.6)) * 0.62 + n2(vec2(vUv.x * 13.0 + 4.0, d * 3.6)) * 0.38;
        float hot = smoothstep(0.3, 0.72, n + edge * 0.45);
        if (edge + n * 0.12 < 0.07) discard;
        vec3 col = mix(vec3(0.10, 0.012, 0.004), vCol * 1.5, hot) + vec3(1.0, 0.55, 0.14) * smoothstep(0.68, 0.95, n + edge * 0.25) * 1.5;
        gl_FragColor = vec4(col * uGain, 1.0);` : `
        float y = -vUv.y;
        float s = n2(vec2(vUv.x * 9.0, y * 0.55 + uTime * 3.1)) * 0.55 + n2(vec2(vUv.x * 24.0 + 7.0, y * 1.1 + uTime * 5.0)) * 0.45;
        float foam = smoothstep(0.5, 0.85, s) + smoothstep(6.5, 9.4, vUv.y) * 0.35 * s;
        vec3 col = mix(vCol * vec3(0.16, 0.34, 0.42), vCol * 1.15, foam);
        float a = smoothstep(0.0, 0.05, edge) * smoothstep(0.0, 0.16, edge + (s - 0.5) * 0.12) * (0.5 + 0.5 * foam);
        gl_FragColor = vec4(col * uGain, a);`}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const flows = [];

  // ------------------------------------------------------------------------------------------------ wall glow
  function lightWall(mesh, lamps, cx, cz, gain) {
    const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal;
    if (!P || !N) return;
    const out = new Float32Array(P.count * 4);
    mesh.updateWorldMatrix(true, false);
    const m = mesh.matrixWorld, v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); v.x -= cx; v.z -= cz;
      n.fromBufferAttribute(N, i).transformDirection(m);
      if (n.x * v.x + n.y * (v.y - 3) + n.z * v.z > 0) n.negate();          // always the side facing into the cave
      for (let k = 0; k < lamps.length; k++) {
        const l = lamps[k], reach = l.r * 1.35;
        const dx = l.p[0] - v.x, dy = l.p[1] - v.y, dz = l.p[2] - v.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > reach * reach) continue;
        const d = Math.sqrt(d2) + 1e-4;
        const c = Math.max(0, (n.x * dx + n.y * dy + n.z * dz) / d * 0.75 + 0.25);
        const w = 1 - d2 / (reach * reach), e = gain * l.w * c * w * w / (d2 + 1.1);
        if (l.a) out[i * 4 + 3] += e;
        else { out[i * 4] += e * l.c[0]; out[i * 4 + 1] += e * l.c[1]; out[i * 4 + 2] += e * l.c[2]; }
      }
    }
    g.setAttribute('vistaGlow', new THREE.BufferAttribute(out, 4));
    // its own material (the shared one also draws meshes without the attribute). Lambert tiers: make the Lambert here,
    // because simplify.js leaves patched materials alone.
    const src = mesh.material;
    const mat = low && src.isMeshStandardMaterial
      ? new THREE.MeshLambertMaterial({ name: src.name, color: src.color, map: src.map, vertexColors: true, side: src.side })
      : src.clone();
    mat.name = `${src.name}Lit`;
    mat.onBeforeCompile = (s) => {
      s.uniforms.uVistaAccent = uAccent;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 vistaGlow; varying vec4 vVistaGlow;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nvVistaGlow = vistaGlow;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vVistaGlow; uniform vec3 uVistaAccent;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (vVistaGlow.rgb + uVistaAccent * vVistaGlow.a) * diffuseColor.rgb;');
    };
    mat.customProgramCacheKey = () => 'vista-wall';
    mesh.material = mat;
  }

  /** One Points cloud of soft halos, one per visible lantern (a single draw call). */
  function halos(lamps) {
    const L = lamps.filter((l) => l.h);
    if (!L.length || low) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap((l) => l.p), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(L.flatMap((l) => l.c), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({
      name: 'VistaHalo', map: softSprite('glow'), vertexColors: true, size: 2.6, sizeAttenuation: true, transparent: true, opacity: 0.2,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    p.name = 'vista-halos'; p.renderOrder = 4;
    return p;
  }

  /** Rising mist (water) or embers (lava) at the foot of the falls. at: [[x, y, z]…] */
  function spray(at, lava) {
    const per = Math.max(6, Math.round((lava ? 16 : 46) * (Q.particles ?? 1))), n = per * at.length;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = at[(i / per) | 0]; pos.set(a, i * 3); seed.set([Math.random(), Math.random(), Math.random()], i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
    const m = new THREE.ShaderMaterial({
      name: 'VistaSpray', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime, uPx: { value: Math.min(ctx.renderer.getPixelRatio(), 1.5) * window.innerHeight / 720 }, uCol: { value: new THREE.Color(lava ? '#ff7a28' : '#a8dcec').multiplyScalar(lava ? 2.0 : 0.075) } },
      vertexShader: `uniform float uTime, uPx; attribute vec3 seed; varying float vA;
        void main() { float a = fract(uTime * (${lava ? '0.16' : '0.3'} + seed.x * 0.16) + seed.y); vec3 p = position; float t = seed.z * 6.2831;
          p.x += cos(t) * (0.35 + a * ${lava ? '0.8' : '1.3'}) + sin(uTime * 0.7 + t) * 0.2 * a; p.z += sin(t) * (0.35 + a * ${lava ? '0.8' : '1.3'});
          p.y += ${lava ? 'a * (2.2 + seed.x * 2.4)' : 'a * (0.9 + seed.x)'};
          vA = smoothstep(0.0, 0.12, a) * (1.0 - a); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = uPx * ${lava ? '(16.0 + seed.x * 14.0)' : '(420.0 + a * 460.0)'} / max(1.0, -mv.z); }`,
      fragmentShader: `uniform vec3 uCol; varying float vA; void main() { vec2 c = gl_PointCoord - 0.5; float r = 1.0 - dot(c, c) * 4.0; if (r <= 0.0) discard; gl_FragColor = vec4(uCol * r * r * vA, 1.0); }`,
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.name = 'vista-spray'; p.renderOrder = 6;
    return p;
  }

  // ------------------------------------------------------------------------------------------------ load
  const wallOf = (zone) => {
    if (zone === 'mine') return ctx.world?.terrain?.shell ?? null;
    const c = ZONES[zone].center; let hit = null;
    scene.traverse((o) => {
      if (hit || o.name !== 'room-wall') return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const b = o.geometry.boundingSphere.center;
      if (Math.hypot(b.x - c.x, b.z - c.z) < 25) hit = o;
    });
    return hit;
  };
  function adopt(zone, holder) {
    let lamps = [];
    const parts = {};
    holder.traverse((o) => {
      if (o.userData?.lamps) { try { lamps = JSON.parse(o.userData.lamps); } catch { /* no wall glow */ } }
      if (o.name) parts[o.name] = o;
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = false;
      const n = o.material?.name || '';
      if (n === 'Glow_Vista') o.material = glowMat;
      else if (n === 'Glow_Accent') o.material = accentMat;
      else if (n === 'Flow') { o.material = flowMat(zone === 'arena'); o.renderOrder = 2; flows.push(o.material); }
      else o.material = setMat;
      o.userData.noBatch = true;
    });
    const c = ZONES[zone].center;
    const wall = wallOf(zone);
    if (wall && lamps.length) lightWall(wall, lamps, c.x, c.z, WALL_GAIN[zone]);
    const h = halos(lamps); if (h) holder.add(h);
    if (zone === 'mine') holder.add(spray([[-14.2, 0.3, 0], [-14.0, 0.3, 0.5], [-14.0, 0.3, -0.5]], false));
    if (zone === 'arena') holder.add(spray([[-10.0, 0.3, -11.8], [10.0, 0.3, -11.8], [-12.2, 0.3, 9.3], [12.2, 0.3, 9.3]], true));
    sets[zone] = { root: holder, parts };
  }

  function start() {
    for (const zone of NAMES) {
      const g = new THREE.Group(); g.name = `vista-${zone}`;
      const c = ZONES[zone].center;
      g.position.set(c.x, 0, c.z);
      g.visible = (ctx.zones?.current ?? 'mine') === zone;
      scene.add(g);
      ctx.assets?.swapIn?.(`vista_${zone}`, g)?.then?.((ok) => {
        if (!ok) { g.removeFromParent(); return; }
        try { adopt(zone, g); } catch (err) { console.warn(`[vistas] ${zone}`, err); g.removeFromParent(); }
      })?.catch?.(() => {});
    }
  }

  // ------------------------------------------------------------------------------------------------ life
  const work = { x: 1, v: 0 }, polish = { x: 1, v: 0 }, eyes = { x: 1, v: 0 };
  events.on('arena:round', () => { eyes.v += 14; });
  let wheelA = 0, bucketT = 0, gearA = 0, shipT = 2.2;
  const cable = {};
  for (const [k, [a0, a1]] of Object.entries(CABLES)) {
    const p = (d) => { const a = d * Math.PI / 180; return [Math.sin(a) * CABLE_R, Math.cos(a) * CABLE_R]; };
    const A = p(a0), B = p(a1), dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz);
    cable[k] = { mx: (A[0] + B[0]) / 2, mz: (A[1] + B[1]) / 2, ux: dx / L, uz: dz / L, half: L / 2 - 1.5 };
  }
  const axle = new THREE.Vector3();

  function lifeMine(s, dt, t) {
    const busy = (ctx.machines?.activeDps?.() || 0) > 0;
    smoothDamp(work, busy ? 2.1 : 1, 1.6, dt);
    const w = s.parts.waterwheel;
    if (w) {
      wheelA += dt * 0.42 * work.x * (1 + 0.05 * Math.sin(wheelA * 20));   // each paddle takes the water with a tiny surge
      if (!s.axle) s.axle = axle.set(w.position.x, 0, w.position.z).normalize().clone();
      w.quaternion.setFromAxisAngle(s.axle, wheelA);
    }
    bucketT += dt * 0.075 * work.x;
    let i = 0;
    for (const k in cable) {
      const b = s.parts[k], c = cable[k];
      const ph = bucketT + i++ * 2.4;
      if (!b) continue;
      const u = Math.sin(ph), x = u * Math.min(1, 1.25 - 0.25 * Math.abs(u));
      b.position.set(c.mx + c.ux * c.half * x, 9.3 - 0.25 * (1 - x * x) - 0.12, c.mz + c.uz * c.half * x);
      // the bucket hangs back when the cable pulls away and swings on a little by itself
      const swing = u * 0.1 * work.x + Math.sin(t * 1.7 + i) * 0.025;
      b.rotation.set(c.uz * swing, 0, -c.ux * swing);
    }
    const m = ctx.world?.mood;
    if (m) {
      const k = (1.1 + 0.2 * Math.sin(t * 1.1)) * (0.75 + 0.35 * m.accentI);
      accentMat.color.copy(m.accent).multiplyScalar(low ? 0.95 : k * 0.85);
      uAccent.value.copy(m.accent).multiplyScalar(k);
    }
  }
  function lifeTown(s, dt, t) {
    const a = s.parts.airship, p = s.parts.propeller, g = s.parts.airship_glow;
    if (!a) return;
    if (g && g.parent !== a) { a.add(g); g.position.set(0, 0, 0); }
    if (p && p.parent !== a) { p.position.sub(a.position); a.add(p); }
    shipT += dt * 0.052;
    const x = Math.sin(shipT) * 17, z = 2 + Math.cos(shipT) * 11;
    a.position.set(x, 10.7 + Math.sin(t * 0.45) * 0.22, z);
    a.rotation.set(Math.sin(t * 0.45 + 1.4) * 0.02, Math.atan2(Math.cos(shipT) * 17, -Math.sin(shipT) * 11), -0.05 + Math.sin(t * 0.6) * 0.02, 'YXZ');
    if (p) p.rotation.z -= dt * 9;
  }
  function lifeWorks(s, dt) {
    let busy = false;
    const bays = state.polish?.bays || state.polish || [];
    for (let i = 0; i < (bays.length || 0); i++) if (bays[i]?.left > 0) { busy = true; break; }
    smoothDamp(polish, busy ? 2.4 : 1, 1.2, dt);
    gearA += dt * 0.32 * polish.x;
    for (let i = 0; i < 8; i++) {
      const g = s.parts[GEAR_NAMES[i]]; if (!g) continue;
      const k = i % 4;
      g.rotation.z = (k % 2 ? -1 : 1) * (i < 4 ? 1 : -1) * gearA * GEARS[0] / GEARS[k];
    }
    if (s.parts.shaft_l) s.parts.shaft_l.rotation.z = gearA * 1.6;
    if (s.parts.shaft_r) s.parts.shaft_r.rotation.z = -gearA * 1.6;
  }

  function update(dt, t) {
    const zone = ctx.zones?.current ?? 'mine';
    for (let i = 0; i < NAMES.length; i++) { const s = sets[NAMES[i]]; if (s) s.root.visible = NAMES[i] === zone; }
    const s = sets[zone];
    if (!s) return;
    uTime.value = t % 1000;
    for (let i = 0; i < flows.length; i++) flows[i].uniforms.uTime.value = t % 1000;
    uEyes.value = zone === 'arena' ? Math.max(0.6, spring(eyes, 1, 18, 0.55, dt)) : 1;
    if (zone === 'mine') lifeMine(s, dt, t);
    else if (zone === 'undertown') lifeTown(s, dt, t);
    else if (zone === 'factory') lifeWorks(s, dt);
  }

  return { start, update, root: (z) => sets[z]?.root, ready: (z) => !!sets[z] };
}
const GEAR_NAMES = Array.from({ length: 8 }, (_, i) => `gear_${i}`);
