// BEDROCK VAULT — tunnel interiors: a noise-displaced rock tube receding into the dark behind an arch, a rock "dish"
// that blends the tube into the surrounding wall, timber sets, a hanging lantern and a coloured glow from around the
// bend. OWNER: rooms agent.
//
// The tube is UNLIT (MeshBasicMaterial + baked vertex lighting): it stays dark and moody whatever the zone's lights
// do, costs nothing per light, and the warm lantern pool / end glow are painted into the vertex colours (values > 1
// bloom). Everything is built in world space from a tunnel frame (see mouths.js: +Z faces out of the tunnel).

import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { rockTextures, woodTextures, softSprite, rng } from '../tex.js';
import { M } from '../mats.js';
import { makeLantern } from '../props.js';
import { TUBE } from './mouths.js';

const simplex = new SimplexNoise({ random: rng(4242) });
export function fbm3(x, y, z, oct = 3) {
  let a = 1, f = 1, s = 0, t = 0;
  for (let i = 0; i < oct; i++) { s += simplex.noise3d(x * f, y * f, z * f) * a; t += a; a *= 0.5; f *= 2.03; }
  return s / t;
}

let tubeMat = null, timberMat = null;
/** Shared unlit materials (baked vertex lighting). */
function materials() {
  if (!tubeMat) {
    tubeMat = new THREE.MeshBasicMaterial({ name: 'TunnelRock', map: rockTextures().map, vertexColors: true, side: THREE.DoubleSide });
    timberMat = new THREE.MeshBasicMaterial({ name: 'TunnelTimber', map: woodTextures('timber').map, vertexColors: true });
  }
  return { tubeMat, timberMat };
}

/** Closed tunnel cross-section (local x, y) with inward normals. Starts at the right floor corner, goes up the
 *  right wall, over the crown, down the left wall and back along the floor. */
function profile(detail) {
  const { hw, wallH, crown } = TUBE;
  const pts = [];
  const push = (x, y, nx, ny, floor = false) => pts.push({ x, y, nx, ny, floor });
  const wallSeg = detail >= 1 ? 3 : 2;
  for (let i = 0; i < wallSeg; i++) push(hw, (i / wallSeg) * wallH, -1, 0);
  const arc = detail >= 1 ? 10 : 6;
  const ry = crown - wallH;
  for (let i = 0; i <= arc; i++) {
    const a = (i / arc) * Math.PI;
    const x = Math.cos(a) * hw, y = wallH + Math.sin(a) * ry;
    const n = new THREE.Vector2(-Math.cos(a) / hw, -Math.sin(a) / ry).normalize();
    push(x, y, n.x, n.y);
  }
  for (let i = wallSeg - 1; i >= 0; i--) push(-hw, (i / wallSeg) * wallH, 1, 0);
  const fl = detail >= 1 ? 4 : 2;
  for (let i = 1; i < fl; i++) push(-hw + (i / fl) * hw * 2, 0, 0, 1, true);
  push(hw, 0, -1, 0); // close the loop (duplicate of the first point, for the UV seam)
  return pts;
}

/**
 * Baked light at a local point: ambient from the mouth (fades with depth), the lantern pool and the end glow.
 * Returns a THREE.Color (linear, can exceed 1).
 */
function makeLighting({ ambient, lantern, glow, mouthFade = 2.8 }) {
  const out = new THREE.Color();
  const d = new THREE.Vector3();
  return (p, n, depth) => {
    const a = Math.exp(-Math.max(0, depth) / mouthFade) * 0.9 + 0.035;
    out.copy(ambient).multiplyScalar(a * (0.65 + 0.35 * Math.max(0, n.y + 0.5)));
    for (const L of [lantern, glow]) {
      if (!L) continue;
      d.copy(L.pos).sub(p);
      const dist = d.length();
      const ndl = Math.max(L.wrap ?? 0.15, n.dot(d.divideScalar(dist || 1)));
      const k = L.intensity / (1 + (dist / L.radius) ** 2) * ndl;
      out.r += L.color.r * k; out.g += L.color.g * k; out.b += L.color.b * k;
    }
    return out;
  };
}

/**
 * Build one tunnel behind an arch. opts:
 *   frame          tunnel frame (mouths.js makeFrame)
 *   path           local points [[x, y, z], ...] from the mouth (z ≈ +0.3) into the rock (z negative)
 *   lanternColor, glowColor, glowIntensity, ambient (colours)
 *   dish           { material, colorAt(worldPos) → Color }  rock collar blending the tube into the wall (optional)
 *   rails          bool — mine rails down the middle
 *   detail         Q.geoScale (0.4 … 1)
 * Returns { group (static, batchable), glow (animated: sprites + lantern glass), lanternGlass, sprites[] }
 */
export function buildTunnel(opts) {
  const { frame, detail = 1 } = opts;
  const { tubeMat: tm, timberMat: wm } = materials();
  const group = new THREE.Group(); group.name = 'tunnel';
  const live = new THREE.Group(); live.name = 'tunnel-live';
  const curve = new THREE.CatmullRomCurve3(opts.path.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
  const length = curve.getLength();
  const step = detail >= 1 ? 0.45 : detail >= 0.7 ? 0.6 : 0.85;
  const rings = Math.max(8, Math.ceil(length / step));
  const prof = profile(detail);
  const P = prof.length;

  // ---- ring frames along the path (walls stay vertical on slopes)
  const up = new THREE.Vector3(0, 1, 0);
  const ringF = [];
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    const c = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const f = t.clone().negate(); f.y = 0; f.normalize(); // forward = out of the tunnel
    const side = new THREE.Vector3().crossVectors(up, f).normalize();
    ringF.push({ c, f, side, depth: u * length });
  }
  const lampDepth = Math.min(length * 0.42, 4.2);
  const lampRing = ringF[Math.round((lampDepth / length) * rings)];
  const lampLocal = lampRing.c.clone().addScaledVector(lampRing.side, 0.35).add(new THREE.Vector3(0, 2.0, 0));
  const endRing = ringF[rings];
  const glowLocal = endRing.c.clone().addScaledVector(endRing.f, 1.6).add(new THREE.Vector3(0, 1.3, 0));
  const light = makeLighting({
    ambient: new THREE.Color(opts.ambient ?? '#6a5a4c'),
    lantern: { pos: lampLocal, color: new THREE.Color(opts.lanternColor ?? '#ff9a48'), intensity: opts.lanternIntensity ?? 1.7, radius: 1.05 },
    glow: { pos: glowLocal, color: new THREE.Color(opts.glowColor ?? '#ff6a20'), intensity: opts.glowIntensity ?? 2.0, radius: 2.0, wrap: 0.2 },
    mouthFade: 1.9,
  });

  // ---- tube
  const pos = new Float32Array((rings + 1) * P * 3);
  const col = new Float32Array((rings + 1) * P * 3);
  const uv = new Float32Array((rings + 1) * P * 2);
  const lp = new THREE.Vector3(), ln = new THREE.Vector3(), wp = new THREE.Vector3();
  const albedo = new THREE.Color(), lit = new THREE.Color();
  const seed = frame.origin.x * 0.37 + frame.origin.z * 0.11;
  // cumulative profile length for u
  const plen = [0];
  for (let j = 1; j < P; j++) plen.push(plen[j - 1] + Math.hypot(prof[j].x - prof[j - 1].x, prof[j].y - prof[j - 1].y));
  let k = 0;
  for (let i = 0; i <= rings; i++) {
    const R = ringF[i];
    const closing = i >= rings - 1 ? (i === rings ? 0.15 : 0.6) : 1; // pinch the far end shut
    for (let j = 0; j < P; j++) {
      const q = prof[j === P - 1 ? 0 : j];
      let x = q.x, y = q.y;
      if (!q.floor) {
        // outward displacement (never inward past the arch opening), lumpier deeper in
        const n = fbm3(x * 0.7 + seed, y * 0.7 + R.depth * 0.45, R.depth * 0.31 + seed, 3);
        const disp = (0.08 + 0.2 * (n * 0.5 + 0.5)) * (i === 0 ? 0.6 : 1);
        x -= q.nx * disp; y -= q.ny * disp;
        x *= closing; y = (y - 0.0) * (closing < 1 ? 0.5 + closing * 0.5 : 1);
      } else {
        y = 0.01 + Math.max(0, fbm3(x * 2 + seed, 0, R.depth * 1.3, 2)) * 0.03;
        x *= closing;
      }
      lp.copy(R.c).addScaledVector(R.side, x).add(wp.set(0, y, 0));
      ln.copy(R.side).multiplyScalar(q.nx); ln.y = q.ny; ln.normalize();
      // albedo: warm grey rock with mottling; dark gravel floor
      const m = fbm3(lp.x * 0.9, lp.y * 0.9, lp.z * 0.9, 2);
      if (q.floor) albedo.setRGB(0.42, 0.36, 0.3).multiplyScalar(0.85 + m * 0.2);
      else albedo.setRGB(0.62, 0.55, 0.48).multiplyScalar(0.8 + m * 0.35);
      lit.copy(light(lp, ln, R.depth)).multiply(albedo);
      if (i >= rings - 1) lit.multiplyScalar(0.4);
      frame.toWorld(lp.x, lp.y, lp.z, wp);
      pos[k * 3] = wp.x; pos[k * 3 + 1] = wp.y; pos[k * 3 + 2] = wp.z;
      col[k * 3] = lit.r; col[k * 3 + 1] = lit.g; col[k * 3 + 2] = lit.b;
      uv[k * 2] = plen[j] / 1.8; uv[k * 2 + 1] = R.depth / 1.8;
      k++;
    }
  }
  const idx = [];
  for (let i = 0; i < rings; i++) for (let j = 0; j < P - 1; j++) {
    const a = i * P + j, b = a + 1, c = a + P, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  tg.setIndex(idx);
  tg.computeVertexNormals();
  tg.computeBoundingSphere();
  const tube = new THREE.Mesh(tg, tm);
  tube.name = 'tunnel-tube';
  tube.receiveShadow = false; tube.castShadow = false;
  group.add(tube);

  // ---- timber sets (posts + cap) receding into the dark, baked like the tube
  const sets = [];
  for (let d = 1.5; d < length - 2.2; d += detail >= 1 ? 2.1 : 2.8) sets.push(d);
  if (sets.length) {
    const parts = [];
    const hw = TUBE.hw - 0.1;
    const box = (w, h, dd, x, y, z, rz = 0) => { const g = new THREE.BoxGeometry(w, h, dd); g.rotateZ(rz); g.translate(x, y, z); return g; };
    const tmpl = [
      box(0.24, 2.5, 0.24, -hw + 0.1, 1.25, 0, 0.03), box(0.24, 2.5, 0.24, hw - 0.1, 1.25, 0, -0.03),
      box(hw * 2 + 0.1, 0.28, 0.27, 0, 2.58, 0),
      box(0.14, 0.7, 0.14, -hw + 0.42, 2.3, 0, -0.75), box(0.14, 0.7, 0.14, hw - 0.42, 2.3, 0, 0.75),
    ];
    const r = rng(Math.round(seed * 100) + 5);
    for (const d of sets) {
      const u = d / length;
      const c = curve.getPointAt(u); const t = curve.getTangentAt(u);
      const yaw = Math.atan2(-t.x, -t.z);
      const m = new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, (r() - 0.5) * 0.04)), new THREE.Vector3(1, 1, 1));
      for (const g0 of tmpl) {
        const g = g0.clone().applyMatrix4(m).toNonIndexed();
        // bake: the timbers get the same light as the rock around them
        const p = g.attributes.position, n = g.attributes.normal;
        const cc = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          lp.fromBufferAttribute(p, i); ln.fromBufferAttribute(n, i);
          lit.copy(light(lp, ln, d)).multiply(albedo.setRGB(0.75, 0.6, 0.45));
          cc[i * 3] = lit.r; cc[i * 3 + 1] = lit.g; cc[i * 3 + 2] = lit.b;
          frame.toWorld(lp.x, lp.y, lp.z, wp); p.setXYZ(i, wp.x, wp.y, wp.z);
        }
        g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
        parts.push(g);
      }
    }
    const merged = mergeList(parts);
    const tim = new THREE.Mesh(merged, wm); tim.name = 'tunnel-timber';
    group.add(tim);
  }

  // ---- rails down the middle (baked steel strips + sleepers)
  if (opts.rails) {
    const parts = [];
    const N = Math.ceil(length / 0.3);
    const railCol = new THREE.Color();
    for (const sx of [-0.45, 0.45]) {
      const rp = [], rc = [], ri = [];
      for (let i = 0; i <= N - 2; i++) {
        const u = i / N;
        const c = curve.getPointAt(u), t = curve.getTangentAt(u);
        const s = new THREE.Vector3().crossVectors(up, t.clone().negate().setY(0).normalize()).normalize();
        const base = c.clone().addScaledVector(s, sx);
        for (const [ox, oy] of [[-0.035, 0.02], [-0.035, 0.09], [0.035, 0.09], [0.035, 0.02]]) {
          lp.copy(base).addScaledVector(s, ox); lp.y += oy;
          railCol.copy(light(lp, ln.set(0, 1, 0), u * length)).multiplyScalar(oy > 0.05 ? 1.6 : 0.6);
          frame.toWorld(lp.x, lp.y, lp.z, wp);
          rp.push(wp.x, wp.y, wp.z); rc.push(railCol.r, railCol.g, railCol.b);
        }
      }
      const rings2 = rp.length / 12;
      for (let i = 0; i < rings2 - 1; i++) {
        const a = i * 4, b = a + 4;
        for (let f = 0; f < 3; f++) ri.push(a + f, b + f, a + f + 1, a + f + 1, b + f, b + f + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(rp.length / 3 * 2), 2));
      g.setIndex(ri);
      parts.push(g.toNonIndexed());
    }
    const railMesh = new THREE.Mesh(mergeList(parts), new THREE.MeshBasicMaterial({ name: 'TunnelRail', color: '#9aa0a8', vertexColors: true }));
    railMesh.name = 'tunnel-rails';
    group.add(railMesh);
    const sl = [];
    for (let d = 0.35; d < length - 1.2; d += 0.62) {
      const u = d / length;
      const c = curve.getPointAt(u), t = curve.getTangentAt(u);
      const g = new THREE.BoxGeometry(1.25, 0.07, 0.2).toNonIndexed();
      g.rotateY(Math.atan2(-t.x, -t.z)); g.translate(c.x, c.y + 0.035, c.z);
      const p = g.attributes.position, cc = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        lp.fromBufferAttribute(p, i);
        lit.copy(light(lp, ln.set(0, 1, 0), d)).multiply(albedo.setRGB(0.5, 0.4, 0.3));
        cc.set([lit.r, lit.g, lit.b], i * 3);
        frame.toWorld(lp.x, lp.y, lp.z, wp); p.setXYZ(i, wp.x, wp.y, wp.z);
      }
      g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      sl.push(g);
    }
    if (sl.length) { const sm = new THREE.Mesh(mergeList(sl), wm); sm.name = 'tunnel-sleepers'; group.add(sm); }
  }

  // ---- dish: rock collar from the tube mouth out to (and behind) the surrounding wall
  if (opts.dish) group.add(buildDish(frame, prof, opts.dish, detail, seed));

  // ---- hanging lantern + glow sprites (animated: kept out of the static batch)
  const lan = makeLantern();
  const hook = lampLocal.clone().add(new THREE.Vector3(0, 0.3, 0));
  frame.toWorld(hook.x, hook.y, hook.z, lan.group.position);
  lan.group.rotation.y = frame.yaw;
  group.add(lan.group); // static (flicker is per material) → batches with the other lanterns
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 4), M.darkIron());
  chain.position.copy(lan.group.position).add(new THREE.Vector3(0, 0.16, 0));
  group.add(chain);
  const sprites = [];
  const sprite = (color, scale, local, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite('glow'), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
    frame.toWorld(local.x, local.y, local.z, s.position);
    s.scale.setScalar(scale);
    s.userData.base = opacity;
    live.add(s); sprites.push(s);
    return s;
  };
  // glow sprites cost a draw call each: medium / high only (the baked vertex light carries the look on low)
  if (opts.sprites !== false) {
    sprite(opts.lanternColor ?? '#ff9a48', 1.7, lampLocal.clone().add(new THREE.Vector3(0, -0.28, 0)), 0.55);
    const gl = endRing.c.clone().addScaledVector(endRing.f, 2.6).add(new THREE.Vector3(0, 1.2, 0));
    sprite(opts.glowColor ?? '#ff6a20', 4.2, gl, opts.glowSprite ?? 0.35);
  }

  return { group, live, lanternGlass: lan.glass, lantern: lan.group, sprites, curve, length };
}

/** Rock collar: 3 rings of the tube profile (walls + crown only) widening and sinking back into the wall. */
function buildDish(frame, prof, { material, colorAt }, detail, seed) {
  const open = prof.filter((q) => !q.floor).slice(0, -1); // drop the floor + the duplicated closing point
  const rings = [
    { s: 1.02, z: -0.5, n: 0.05 },
    { s: 1.32, z: -0.85, n: 0.18 },
    { s: 1.75, z: -1.45, n: 0.32 },
    { s: 2.35, z: -2.7, n: 0.45 },
  ];
  if (detail < 0.7) rings.splice(1, 1);
  const P = open.length;
  const pos = [], col = [], uv = [], idx = [];
  const wp = new THREE.Vector3();
  const c = new THREE.Color();
  rings.forEach((R, i) => {
    for (let j = 0; j < P; j++) {
      const q = open[j];
      let x = q.x * R.s, y = q.y * R.s;
      const n = fbm3(x * 0.6 + seed, y * 0.6, i * 1.7 + seed, 3);
      x -= q.nx * n * R.n * 1.4; y -= q.ny * Math.abs(n) * R.n;
      if (i > 0 && q.y < 0.3) y = -0.35 - i * 0.25; // the bottom edge sinks under the floor
      const z = R.z + n * R.n * 0.8;
      frame.toWorld(x, y, z, wp);
      pos.push(wp.x, wp.y, wp.z);
      c.copy(colorAt ? colorAt(wp) : new THREE.Color('#5a5048'));
      c.multiplyScalar(i === 0 ? 0.35 : i === 1 ? 0.62 : i === 2 ? 0.85 : 1);
      col.push(c.r, c.g, c.b);
      uv.push((j / P) * 6, i * 0.9);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < P - 1; j++) {
    const a = i * P + j, b = a + 1, cc = a + P, d = cc + 1;
    idx.push(a, cc, b, b, cc, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.name = 'tunnel-dish';
  m.receiveShadow = true;
  return m;
}

function mergeList(list) {
  // all parts are non-indexed with position / normal? / uv / color — normalise attributes before merging
  const out = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.normal) n.computeVertexNormals();
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) n.deleteAttribute(k);
    return n;
  });
  const total = out.reduce((a, g) => a + g.attributes.position.count, 0);
  const merged = new THREE.BufferGeometry();
  for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    if (!out.every((g) => g.attributes[k])) continue;
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const g of out) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    merged.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  merged.computeBoundingSphere();
  return merged;
}
export { mergeList };
