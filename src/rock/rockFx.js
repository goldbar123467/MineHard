// BEDROCK VAULT — rock-specific particles: dust (soft puffs), glow motes (additive), and physical debris
// (rock chunks + crystal shards that bounce on the floor). OWNER: agent 2 (rock & rewards).
// Generic hit chips belong to agent 5's ctx.fx; these are the rock's own dust trickle, dust clouds when it
// splits / sinks / rises, and real chunks that tumble off it.

import * as THREE from 'three';
import { crystalGeometry } from './rockShape.js';

function puffTexture(soft = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (soft) {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  } else {
    for (let i = 0; i < 9; i++) {
      const x = 32 + (Math.random() - 0.5) * 22, y = 32 + (Math.random() - 0.5) * 22, r = 10 + Math.random() * 12;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Point-sprite particle pool with per-particle size/alpha/color, sizes in meters. */
export function createParticles(ctx, { max = 600, additive = false, soft = false } = {}) {
  const geo = new THREE.BufferGeometry();
  const aPos = new Float32Array(max * 3), aCol = new Float32Array(max * 3), aSize = new Float32Array(max), aAlpha = new Float32Array(max);
  geo.setAttribute('position', new THREE.BufferAttribute(aPos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(aCol, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(aAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: puffTexture(soft || additive) }, uScale: { value: 400 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
      varying vec3 vC; varying float vA;
      uniform float uScale;
      void main() {
        vC = aColor; vA = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uScale / max(0.05, -mv.z), 0.0, 256.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying vec3 vC; varying float vA;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        float a = t.a * vA;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vC * ${additive ? 'a' : '1.0'}, ${additive ? '1.0' : 'a'});
      }`,
    transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = additive ? 6 : 5;
  ctx.scene.add(points);

  // simulation arrays
  const P = new Float32Array(max * 3), V = new Float32Array(max * 3), C = new Float32Array(max * 3);
  const life = new Float32Array(max), maxLife = new Float32Array(max), s0 = new Float32Array(max), s1 = new Float32Array(max);
  const a0 = new Float32Array(max), grav = new Float32Array(max), drag = new Float32Array(max), fadeIn = new Float32Array(max);
  let count = 0;
  const tmpC = new THREE.Color();

  function emit({ position, velocity, spread = 0.3, color = '#888', size = 0.3, sizeEnd, alpha = 0.6, life: lf = 1.2, gravity = 0, drag: dr = 1.2, jitter = 0.2, fade = 0.15 }) {
    if (count >= max) return;
    const i = count++;
    P[i * 3] = position.x + (Math.random() - 0.5) * jitter;
    P[i * 3 + 1] = position.y + (Math.random() - 0.5) * jitter;
    P[i * 3 + 2] = position.z + (Math.random() - 0.5) * jitter;
    const vx = velocity ? velocity.x : 0, vy = velocity ? velocity.y : 0, vz = velocity ? velocity.z : 0;
    V[i * 3] = vx + (Math.random() - 0.5) * spread * 2;
    V[i * 3 + 1] = vy + (Math.random() - 0.5) * spread * 2;
    V[i * 3 + 2] = vz + (Math.random() - 0.5) * spread * 2;
    tmpC.set(color);
    C[i * 3] = tmpC.r; C[i * 3 + 1] = tmpC.g; C[i * 3 + 2] = tmpC.b;
    life[i] = 0; maxLife[i] = lf * (0.7 + Math.random() * 0.6);
    s0[i] = size * (0.7 + Math.random() * 0.6); s1[i] = sizeEnd != null ? sizeEnd * (0.7 + Math.random() * 0.6) : s0[i] * 2.2;
    a0[i] = alpha; grav[i] = gravity; drag[i] = dr; fadeIn[i] = fade;
  }

  function kill(i) {
    const j = --count;
    if (i === j) return;
    for (let k = 0; k < 3; k++) { P[i * 3 + k] = P[j * 3 + k]; V[i * 3 + k] = V[j * 3 + k]; C[i * 3 + k] = C[j * 3 + k]; }
    life[i] = life[j]; maxLife[i] = maxLife[j]; s0[i] = s0[j]; s1[i] = s1[j]; a0[i] = a0[j]; grav[i] = grav[j]; drag[i] = drag[j]; fadeIn[i] = fadeIn[j];
  }

  function update(dt) {
    const h = ctx.renderer.domElement.height || 720;
    mat.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad((ctx.camera.fov || 70) / 2)));
    for (let i = count - 1; i >= 0; i--) {
      life[i] += dt;
      if (life[i] >= maxLife[i]) { kill(i); continue; }
      const k = Math.exp(-drag[i] * dt);
      V[i * 3] *= k; V[i * 3 + 1] = V[i * 3 + 1] * k - grav[i] * dt; V[i * 3 + 2] *= k;
      P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
      if (P[i * 3 + 1] < 0.02) { P[i * 3 + 1] = 0.02; V[i * 3 + 1] = Math.abs(V[i * 3 + 1]) * 0.1; }
    }
    for (let i = 0; i < count; i++) {
      const t = life[i] / maxLife[i];
      aPos[i * 3] = P[i * 3]; aPos[i * 3 + 1] = P[i * 3 + 1]; aPos[i * 3 + 2] = P[i * 3 + 2];
      aCol[i * 3] = C[i * 3]; aCol[i * 3 + 1] = C[i * 3 + 1]; aCol[i * 3 + 2] = C[i * 3 + 2];
      aSize[i] = s0[i] + (s1[i] - s0[i]) * Math.sqrt(t);
      const fi = fadeIn[i] > 0 ? Math.min(1, t / fadeIn[i]) : 1;
      aAlpha[i] = a0[i] * fi * (1 - t) * (1 - t * 0.3);
    }
    geo.setDrawRange(0, count);
    for (const k of ['position', 'aColor', 'aSize', 'aAlpha']) {
      const at = geo.attributes[k];
      at.clearUpdateRanges?.();
      at.addUpdateRange?.(0, count * at.itemSize);
      at.needsUpdate = true;
    }
  }

  return { emit, update, get count() { return count; }, points };
}

/**
 * Physical debris: instanced rock chunks (lit) + glowing crystal shards (unlit, bloom-friendly) + ore pieces from the
 * Blender ore models (oreModels.js): `ore` = a lump of host rock with a crust of crystals, `cluster` = a big crystal
 * druse (the jackpot piece of rarer rocks). Ore pieces are two instanced meshes sharing one transform list: the rock
 * body (lit, tinted `color`) and its crystals (lit + self-glowing, tinted `glow`).
 * spawn({ kind: 'rock'|'shard'|'ore'|'cluster', position, velocity, spread, color, glow, size, count, life, up,
 *         sparkle (0..1: trail of glints while flying, twinkles at rest), spin })
 * opts: { ore (createOreModels result), sparkle(position, color, strength) — emits one glint, land(item) on impact }
 */
export function createDebris(ctx, { maxRocks = 150, maxShards = 120, maxOre = 48, maxClusters = 12, ore = null, sparkle = null, land = null } = {}) {
  const dummy = new THREE.Object3D();
  const rockGeos = [0, 1, 2].map((v) => {
    const g = new THREE.DodecahedronGeometry(0.5, v === 2 ? 1 : 0);
    const p = g.attributes.position;
    const sc = [new THREE.Vector3(1.3, 0.75, 1), new THREE.Vector3(1, 1, 0.8), new THREE.Vector3(1.15, 0.9, 1.2)][v];
    const jit = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!jit.has(key)) jit.set(key, 0.75 + Math.random() * 0.45);
      const j = jit.get(key);
      p.setXYZ(i, p.getX(i) * j * sc.x, p.getY(i) * j * sc.y, p.getZ(i) * j * sc.z);
    }
    g.computeVertexNormals();
    return g;
  });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, flatShading: true });
  const shardMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  shardMat.name = 'Emissive_Shard';
  const oreGlowMat = createOreGlowMaterial();
  const pools = [];
  const perRock = Math.ceil(maxRocks / 3);
  rockGeos.forEach((g) => pools.push(makePool([[g, rockMat, 'c']], perRock, 'rock')));
  const shardGeo = ore ? ore.crystal : crystalGeometry(6, 0.5);
  pools.push(makePool([[shardGeo, shardMat, 'c']], maxShards, 'shard'));
  const orePool = ore ? makePool([[ore.chunk.body, rockMat, 'c'], [ore.chunk.glow, oreGlowMat.material, 'g']], maxOre, 'ore') : null;
  const clusterPool = ore ? makePool([[ore.cluster.body, rockMat, 'c'], [ore.cluster.glow, oreGlowMat.material, 'g']], maxClusters, 'cluster') : null;
  if (orePool) pools.push(orePool);
  if (clusterPool) pools.push(clusterPool);
  // the Blender GLBs arrive after the first frames: move the pools over to them
  ore?.onChange?.((o) => {
    pools[3].meshes[0].mesh.geometry = o.crystal;
    if (orePool) { orePool.meshes[0].mesh.geometry = o.chunk.body; orePool.meshes[1].mesh.geometry = o.chunk.glow; }
    if (clusterPool) { clusterPool.meshes[0].mesh.geometry = o.cluster.body; clusterPool.meshes[1].mesh.geometry = o.cluster.glow; }
  });

  function makePool(parts, max, kind) {
    const meshes = parts.map(([geometry, material, key]) => {
      const mesh = new THREE.InstancedMesh(geometry, material, max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false; // (no draw call while the pool is empty; main.js prewarms hidden objects too)
      mesh.castShadow = kind !== 'shard' && key === 'c';
      mesh.receiveShadow = kind !== 'shard';
      mesh.frustumCulled = false;
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      ctx.scene.add(mesh);
      return { mesh, key };
    });
    return { meshes, max, items: [], kind };
  }

  const tmpColor = new THREE.Color();
  function spawn({ kind = 'rock', position, velocity = new THREE.Vector3(), spread = 2, color = '#777', glow = null, size = 0.25, count = 6, life = 4, up = 2.5, colorJitter = 0.18, sparkle: sp = 0, spin = 14 }) {
    for (let n = 0; n < count; n++) {
      const pool = kind === 'shard' ? pools[3] : kind === 'ore' ? (orePool || pools[n % 3]) : kind === 'cluster' ? (clusterPool || orePool || pools[2]) : pools[Math.floor(Math.random() * 3)];
      if (pool.items.length >= pool.max) pool.items.shift();
      const s = size * (kind === 'cluster' ? 0.8 + Math.random() * 0.4 : kind === 'ore' ? 0.7 + Math.random() * 0.6 : 0.45 + Math.random() * 0.9);
      tmpColor.set(color);
      if (kind === 'shard') tmpColor.multiplyScalar(1.4 + Math.random() * 1.2);
      else tmpColor.multiplyScalar(1 - colorJitter + Math.random() * colorJitter * 2);
      const c2 = new THREE.Color(glow || color);
      const shape = kind === 'shard' ? new THREE.Vector3(s * 0.35, s, s * 0.35)
        : kind === 'ore' ? new THREE.Vector3(s * (0.9 + Math.random() * 0.25), s * (0.85 + Math.random() * 0.3), s * (0.9 + Math.random() * 0.25))
          : new THREE.Vector3(s, s, s);
      pool.items.push({
        p: position.clone().add(new THREE.Vector3((Math.random() - 0.5) * size, (Math.random() - 0.5) * size, (Math.random() - 0.5) * size)),
        v: velocity.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * up, (Math.random() - 0.5) * spread)),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
        w: new THREE.Vector3((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin),
        s: shape,
        c: tmpColor.clone(), c2, age: 0, life: life * (0.75 + Math.random() * 0.5), rest: false,
        sparkle: sp, sAcc: Math.random(), landed: false, kind,
      });
    }
  }

  const dq = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const tw = new THREE.Vector3();
  const black = new THREE.Color(0, 0, 0);
  const dim = new THREE.Color();
  function update(dt) {
    for (const pool of pools) {
      const { items, meshes, kind } = pool;
      const radiusK = kind === 'ore' ? 0.42 : kind === 'cluster' ? 0.47 : 0.5;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.age += dt;
        if (it.age > it.life + 0.8) { items.splice(i, 1); continue; }
        const r = it.s.y * radiusK;
        if (!it.rest) {
          it.v.y -= 15 * dt;
          it.p.addScaledVector(it.v, dt);
          if (it.p.y < r) {
            it.p.y = r;
            if (!it.landed && it.v.y < -2) { it.landed = true; if (land && it.sparkle > 0) land(it); }
            if (Math.abs(it.v.y) < 1.2) { it.v.y = 0; it.v.x *= 0.5; it.v.z *= 0.5; if (it.v.lengthSq() < 0.05) it.rest = true; }
            else { it.v.y = -it.v.y * (kind === 'cluster' ? 0.38 : 0.32); it.v.x *= 0.62; it.v.z *= 0.62; it.w.multiplyScalar(0.6); }
          }
          const wl = it.w.length();
          if (wl > 1e-3) { axis.copy(it.w).divideScalar(wl); dq.setFromAxisAngle(axis, wl * dt); it.q.premultiply(dq); }
          if (it.p.y <= r + 1e-3) it.w.multiplyScalar(Math.exp(-3 * dt));
        }
        if (it.age > it.life) it.p.y -= dt * 0.5; // sink into the floor at the end
        // sparkle: a trail of glints while it flies, a slow twinkle once it rests
        if (sparkle && it.sparkle > 0 && it.age < it.life) {
          it.sAcc += dt * it.sparkle * (it.rest ? 2.5 : 26) * (kind === 'cluster' ? 1.6 : 1);
          while (it.sAcc > 1) {
            it.sAcc -= 1;
            tw.set((Math.random() - 0.5) * it.s.x, (Math.random() - 0.1) * it.s.y * 0.7, (Math.random() - 0.5) * it.s.z).applyQuaternion(it.q).add(it.p);
            sparkle(tw, it.c2, it.rest ? 0.6 : 1);
          }
        }
      }
      const n = Math.min(items.length, pool.max);
      for (let i = 0; i < n; i++) {
        const it = items[i];
        const shrink = it.age > it.life ? Math.max(0.01, 1 - (it.age - it.life) / 0.8) : Math.min(1, it.age * 12 + 0.3);
        dummy.position.copy(it.p);
        dummy.quaternion.copy(it.q);
        dummy.scale.copy(it.s).multiplyScalar(shrink);
        dummy.updateMatrix();
        for (const m of meshes) {
          m.mesh.setMatrixAt(i, dummy.matrix);
          if (m.key === 'g') {
            // the crystals glow hottest right after they burst free, then settle to a steady glow and fade as they sink
            const heat = 1 + 1.6 * Math.max(0, 1 - it.age / 1.2);
            const fade = it.age > it.life ? Math.max(0, 1 - (it.age - it.life) / 0.8) : 1;
            dim.copy(it.c2).multiplyScalar(heat * fade);
            m.mesh.setColorAt(i, fade > 0 ? dim : black);
          } else m.mesh.setColorAt(i, it.c);
        }
      }
      for (const m of meshes) {
        m.mesh.count = n;
        m.mesh.visible = n > 0;
        m.mesh.instanceMatrix.needsUpdate = true;
        if (m.mesh.instanceColor) m.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  return { spawn, update };
}

/** Lit crystal material whose glow comes from the instance colour (so one draw tints every piece per mineral),
 *  with a fresnel rim so the facets flash as the piece tumbles. */
export function createOreGlowMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.15, flatShading: true });
  mat.name = 'Emissive_Ore';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      #ifdef USE_COLOR
        float bvNdv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
        totalEmissiveRadiance += vColor.rgb * (0.38 + 0.75 * pow(1.0 - bvNdv, 1.6));
      #endif`,
    );
  };
  mat.customProgramCacheKey = () => 'bv-ore-glow-v1';
  return { material: mat };
}
