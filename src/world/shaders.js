// BEDROCK VAULT — small custom shader materials for glow effects (additive, no lighting, cheap).
// Every material exposes uniforms.uTime (seconds) — callers push time each frame. OWNER: agent 5.

import * as THREE from 'three';

const NOISE = /* glsl */`
  float h21(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += vnoise(p) * a; p *= 2.07; a *= 0.5; } return s; }
`;

/** Flickering flame sheet (plane, uv.y up). */
export function flameMaterial({ color = '#ff7a1a', core = '#ffe6a0', intensity = 3 } = {}) {
  return new THREE.ShaderMaterial({
    name: 'BV.flame',
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uCore: { value: new THREE.Color(core) }, uIntensity: { value: intensity }, uSeed: { value: Math.random() * 10 } },
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uIntensity, uSeed; uniform vec3 uColor, uCore; varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 uv = vUv;
        float n = fbm2(vec2(uv.x * 3.0 + uSeed, uv.y * 2.0 - uTime * 2.4));
        float x = (uv.x - 0.5) * 2.0;
        float w = (1.0 - uv.y) * (0.75 + 0.5 * n);
        float shape = smoothstep(w, w * 0.35, abs(x + (n - 0.5) * 0.5 * uv.y));
        shape *= smoothstep(1.0, 0.25, uv.y + n * 0.35) * smoothstep(0.0, 0.08, uv.y);
        vec3 col = mix(uColor, uCore, smoothstep(0.35, 0.95, shape * (1.0 - uv.y * 0.6)));
        gl_FragColor = vec4(col * shape * uIntensity, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: true,
  });
}

/**
 * Soft volumetric cone/cylinder (light shafts, pad beacons). Brightest where the surface faces the viewer,
 * fading toward the silhouette and along the height (uv.y: 0 bottom → 1 top).
 */
export function volumeMaterial({ color = '#b8c8ff', intensity = 0.6, top = 1, bottom = 0.15, streaks = 1 } = {}) {
  return new THREE.ShaderMaterial({
    name: 'BV.volume',
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uIntensity: { value: intensity }, uTop: { value: top }, uBottom: { value: bottom }, uStreaks: { value: streaks } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uIntensity, uTop, uBottom, uStreaks; uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      ${NOISE}
      void main() {
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float edge = pow(facing, 2.2);
        float h = mix(uBottom, uTop, vUv.y) * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float s = mix(1.0, 0.55 + 0.9 * fbm2(vec2(vUv.x * 18.0, vUv.y * 1.5 - uTime * 0.08)), uStreaks);
        gl_FragColor = vec4(uColor * edge * h * s * uIntensity, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

/** Animated ground ring (focus highlight): soft band with rotating dashes. RingGeometry/plane uv in 0..1. */
export function focusRingMaterial({ color = '#ffb347' } = {}) {
  return new THREE.ShaderMaterial({
    name: 'BV.focusRing',
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uAlpha; uniform vec3 uColor; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x);
        float band = smoothstep(0.86, 0.93, r) * smoothstep(1.0, 0.95, r);
        float dash = 0.55 + 0.45 * step(0.5, fract(a * 3.8197 + uTime * 0.35));
        float inner = smoothstep(0.93, 0.3, r) * 0.08;
        gl_FragColor = vec4(uColor * (band * dash + inner) * uAlpha, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

/** Push time into every ShaderMaterial with a uTime uniform under `root` (cheap: call on a small list). */
export function tickMaterials(list, t) { for (const m of list) if (m.uniforms?.uTime) m.uniforms.uTime.value = t; }
