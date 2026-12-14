// BEDROCK VAULT — holographic foil for cards: DOM (CSS layers + pointer tilt) and 3D (shader). OWNER: agent 3.
//
// DOM technique adapted from react-holo-card by Allen (codeweb-dev/holo-card, MIT — see
// src/cards/THIRD_PARTY_NOTICES.md): the pointer position over a card is written as CSS custom properties
// (--mx/--my/--hyp) once per animation frame; a radial specular glare layer (mix-blend-mode: screen) sits
// under the pointer and a fine-line + rainbow foil layer (mix-blend-mode: color-dodge) pans against it.
// BEDROCK VAULT additions: rarity tiers, rare/legendary foil patterns, glitter texture, sunburst, idle sweep,
// idle drift via @property, text-plate masking, 3D tilt, and the WebGL material below.
//
//   HOLO_CSS                                  stylesheet (injected by cardArt.js)
//   attachHolo(cardEl, { maxTilt })           pointer-tracked tilt + foil on one .bv-card element
//   glitterURL()                              data URL of the procedural glitter texture
//   createHoloCardMaterial(texture, rarity, { backTexture, intensity, side, transparent, toneMapped = false })
//        → THREE.ShaderMaterial with view-angle iridescence, glitter, specular glare and a rarity edge glow.
//          `texture` is the card face (e.g. new THREE.CanvasTexture(drawCardCanvas(card))); set its colorSpace to
//          THREE.SRGBColorSpace. Optional `backTexture` is shown on the back face (DoubleSide). uTime advances by
//          itself (material.onBeforeRender). Uniforms: map, backMap, hasBack, uTime, uIntensity, uTint, uOpacity.

import * as THREE from 'three';
import { RARITIES } from '../core/data.js';

export const HOLO_INTENSITY = { common: 0.16, rare: 0.5, epic: 0.75, legendary: 1 };
export const HOLO_TILT = { common: 7, rare: 11, epic: 13, legendary: 15 };

// --------------------------------------------------------------------------- DOM
let glitter = null;
export function glitterURL() {
  if (glitter) return glitter;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  let s = 1234567;
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 520; i++) {
    const x = R() * 256, y = R() * 256, r = 0.4 + R() * R() * 1.8;
    const hue = (R() * 360) | 0;
    g.fillStyle = R() < 0.55 ? `rgba(255,255,255,${0.35 + R() * 0.65})` : `hsla(${hue},100%,75%,${0.4 + R() * 0.6})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    if (r > 1.3) { g.fillRect(x - r * 2.5, y - 0.25, r * 5, 0.5); g.fillRect(x - 0.25, y - r * 2.5, 0.5, r * 5); }
  }
  glitter = c.toDataURL('image/png');
  return glitter;
}

export const HOLO_CSS = `
@property --mx { syntax: '<percentage>'; inherits: true; initial-value: 50%; }
@property --my { syntax: '<percentage>'; inherits: true; initial-value: 50%; }
@property --hyp { syntax: '<number>'; inherits: true; initial-value: 0; }
.bv-card { --mx: 50%; --my: 50%; --rx: 0deg; --ry: 0deg; --hyp: 0; --foil: 0; --glit: 0; --glare: 0.32; --idle: 0; }
.bv-card.r-rare { --foil: 0.5; --glit: 0.4; --glare: 0.5; }
.bv-card.r-epic { --foil: 0.62; --glit: 0.6; --glare: 0.58; --idle: 0.16; }
.bv-card.r-legendary { --foil: 0.72; --glit: 0.85; --glare: 0.66; --idle: 0.22; }

.bv-card .bv-holo { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; }
/* specular hotspot under the pointer (from react-holo-card, MIT) */
.bv-card .bv-holo-glare {
  background-image: radial-gradient(circle at var(--mx) var(--my), rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.18) 16%, rgba(255,255,255,0) 42%);
  mix-blend-mode: screen; opacity: 0; transition: opacity 0.4s ease; z-index: 6; }
/* fine foil grain over a soft rainbow, panned in opposite directions (from react-holo-card, MIT;
   BEDROCK VAULT: the rainbow repeats in tighter bands so several hues show at once on dark art) */
.bv-card .bv-holo-foil {
  background-image:
    repeating-linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.09) 1.2%, rgba(255,255,255,0) 2.6%),
    repeating-linear-gradient(115deg, rgba(255,110,150,0.42) 0%, rgba(255,220,120,0.42) 6%, rgba(120,255,190,0.42) 12%, rgba(120,190,255,0.42) 18%, rgba(200,130,255,0.42) 24%, rgba(255,110,150,0.42) 30%);
  background-size: 160% 160%, 230% 230%;
  background-position: var(--mx) var(--my), calc(100% - var(--mx)) calc(100% - var(--my));
  background-blend-mode: overlay;
  filter: brightness(0.95) contrast(1.25) saturate(1.5);
  mix-blend-mode: color-dodge; opacity: 0; transition: opacity 0.4s ease; z-index: 4;
  -webkit-mask-image: linear-gradient(to bottom, #000 0 46%, rgba(0,0,0,0.22) 60%, rgba(0,0,0,0.08) 100%);
  mask-image: linear-gradient(to bottom, #000 0 46%, rgba(0,0,0,0.22) 60%, rgba(0,0,0,0.08) 100%); }
/* rare: cool reverse-holo stripes */
.bv-card.r-rare .bv-holo-foil {
  background-image:
    repeating-linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(170,225,255,0.2) 0.9%, rgba(255,255,255,0) 2.1%),
    repeating-linear-gradient(115deg, rgba(70,160,255,0.45) 0%, rgba(110,255,230,0.38) 8%, rgba(170,130,255,0.45) 16%, rgba(70,160,255,0.45) 24%); }
/* legendary: gold-leaning spectrum */
.bv-card.r-legendary .bv-holo-foil {
  background-image:
    repeating-linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,240,200,0.12) 1.1%, rgba(255,255,255,0) 2.4%),
    repeating-linear-gradient(115deg, rgba(255,190,80,0.45) 0%, rgba(255,120,170,0.4) 6%, rgba(255,230,120,0.45) 12%, rgba(120,255,200,0.36) 18%, rgba(200,130,255,0.4) 24%, rgba(255,190,80,0.45) 30%); }
.bv-card .bv-holo-glitter {
  background-size: 9em 9em; background-repeat: repeat;
  background-position: calc(var(--mx) * 0.35) calc(var(--my) * 0.35);
  mix-blend-mode: color-dodge; opacity: 0; transition: opacity 0.4s ease; z-index: 5;
  -webkit-mask-image: radial-gradient(circle at var(--mx) var(--my), #000 0%, rgba(0,0,0,0.55) 30%, rgba(0,0,0,0) 68%);
  mask-image: radial-gradient(circle at var(--mx) var(--my), #000 0%, rgba(0,0,0,0.55) 30%, rgba(0,0,0,0) 68%); }
.bv-card .bv-holo-burst { display: none; }
.bv-card.r-legendary .bv-holo-burst { display: block; z-index: 4;
  background-image: repeating-conic-gradient(from 0deg at var(--mx) var(--my), rgba(255,215,120,0) 0deg, rgba(255,232,160,0.32) 3.5deg, rgba(255,215,120,0) 8deg);
  mix-blend-mode: color-dodge; opacity: 0; transition: opacity 0.4s ease;
  -webkit-mask-image: linear-gradient(to bottom, #000 0 50%, rgba(0,0,0,0.15) 66%);
  mask-image: linear-gradient(to bottom, #000 0 50%, rgba(0,0,0,0.15) 66%); }
.bv-card .bv-holo-sweep { display: none; }
.bv-card.r-epic .bv-holo-sweep, .bv-card.r-legendary .bv-holo-sweep { display: block; z-index: 5;
  background: linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.16) 46%, rgba(255,246,220,0.34) 50%, rgba(255,255,255,0.16) 54%, transparent 62%);
  background-size: 320% 100%; background-repeat: no-repeat; mix-blend-mode: screen;
  animation: bv-holo-sweep 5.5s ease-in-out infinite; }
.bv-card.r-epic .bv-holo-sweep { animation-duration: 7.5s; opacity: 0.7; }
@keyframes bv-holo-sweep { 0% { background-position: 130% 0; } 55%, 100% { background-position: -30% 0; } }

/* idle foil: epic + legendary shimmer a little even when nobody is touching them */
.bv-card.holo-idle:not(.holo-on) { animation: bv-holo-drift 8s ease-in-out infinite; }
.bv-card.holo-idle:not(.holo-on) .bv-holo-foil { opacity: var(--idle); }
.bv-card.holo-idle:not(.holo-on) .bv-holo-glitter { opacity: calc(var(--idle) * 0.8); }
.bv-card.holo-idle:not(.holo-on) .bv-holo-burst { opacity: calc(var(--idle) * 0.6); }
@keyframes bv-holo-drift { 0%, 100% { --mx: 30%; --my: 28%; --hyp: 0.4; } 50% { --mx: 72%; --my: 64%; --hyp: 0.7; } }

/* pointer active */
.bv-card.holo-on .bv-holo-glare { opacity: var(--glare); }
.bv-card.holo-on .bv-holo-foil { opacity: calc(var(--foil) * (0.55 + var(--hyp) * 0.45)); }
.bv-card.holo-on .bv-holo-glitter { opacity: var(--glit); }
.bv-card.holo-on .bv-holo-burst { opacity: calc(0.35 + var(--hyp) * 0.4); }

/* 3D tilt */
.bv-card .bv-card-rot { transform: rotateX(var(--rx)) rotateY(var(--ry)); transition: transform 0.55s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.3s; }
.bv-card.holo-on .bv-card-rot { transform: rotateX(var(--rx)) rotateY(var(--ry)) scale(1.035); transition: transform 0.1s linear, box-shadow 0.3s; }
@media (prefers-reduced-motion: reduce) {
  .bv-card .bv-holo-sweep, .bv-card.holo-idle:not(.holo-on) { animation: none; }
  .bv-card.holo-on .bv-card-rot { transform: none; }
}
`;

/** Pointer-tracked tilt + foil for one card element. The element's own (untransformed) box is the reference. */
export function attachHolo(cardEl, { maxTilt = 10 } = {}) {
  let raf = 0, px = 0.5, py = 0.5;
  const write = () => {
    raf = 0;
    const st = cardEl.style;
    const dx = (px - 0.5) * 2, dy = (py - 0.5) * 2;
    st.setProperty('--mx', `${(px * 100).toFixed(2)}%`);
    st.setProperty('--my', `${(py * 100).toFixed(2)}%`);
    st.setProperty('--rx', `${((0.5 - py) * maxTilt * 2).toFixed(2)}deg`);
    st.setProperty('--ry', `${((px - 0.5) * maxTilt * 2).toFixed(2)}deg`);
    st.setProperty('--hyp', Math.min(1, Math.hypot(dx, dy)).toFixed(3));
  };
  const move = (e) => {
    const r = cardEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    cardEl.classList.add('holo-on');
    if (!raf) raf = requestAnimationFrame(write);
  };
  const leave = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    cardEl.classList.remove('holo-on');
    const st = cardEl.style;
    for (const k of ['--mx', '--my', '--rx', '--ry', '--hyp']) st.removeProperty(k);
  };
  cardEl.addEventListener('pointerenter', move);
  cardEl.addEventListener('pointermove', move);
  cardEl.addEventListener('pointerleave', leave);
  cardEl.addEventListener('pointercancel', leave);
  return { leave };
}

// --------------------------------------------------------------------------- 3D
const VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform sampler2D backMap;
uniform float hasBack;
uniform float uTime;
uniform float uIntensity;
uniform vec3 uTint;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 spectrum(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }

void main() {
  bool front = gl_FrontFacing;
  vec3 N = normalize(vN);
  if (!front) N = -N;
  vec3 V = normalize(vV);
  vec2 uv = vUv;
  bool showBack = !front && hasBack > 0.5;
  if (!front) uv.x = 1.0 - uv.x;
  vec4 base = showBack ? texture2D(backMap, uv) : texture2D(map, uv);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  // the view-dependent term: changes as the card turns or the camera moves
  vec2 tilt = N.xy - V.xy;
  float phase = dot(tilt, vec2(1.35, 0.95)) + (uv.x * 0.85 - uv.y * 0.6) + uTime * 0.035;
  vec3 rainbow = spectrum(phase);
  // the foil lights up in bands that sweep across the card as the viewing angle changes
  float band = 0.5 + 0.5 * sin(6.28318 * (dot(tilt, vec2(1.1, 0.8)) * 1.4 + (uv.x - uv.y) * 0.9 + uTime * 0.05));
  band = band * band;
  float lines = 0.5 + 0.5 * sin((uv.x * 0.55 + uv.y) * 150.0 + tilt.x * 42.0);
  float lum = dot(base.rgb, vec3(0.299, 0.587, 0.114));
  float fres = pow(1.0 - ndv, 2.0);
  // strongest on the art (upper part of the face) and on bright pixels; dark areas and the text plate stay clean
  float artMask = smoothstep(0.30, 0.48, uv.y);
  float foil = uIntensity * (0.12 + 0.88 * band) * (0.65 + 0.35 * lines) * (0.03 + lum * 1.4) * mix(0.3, 1.0, artMask)
             + uIntensity * fres * 0.3 * (0.05 + lum);
  vec3 col = base.rgb + rainbow * foil * 0.9;
  // colour-dodge style lift where the band passes over bright foil
  col = mix(col, base.rgb / max(vec3(0.1), 1.0 - rainbow * min(foil, 0.9) * 0.6), 0.3 * uIntensity * band);
  // glitter that twinkles with angle
  vec2 cell = floor(uv * vec2(72.0, 100.0));
  float h = hash12(cell);
  float tw = pow(max(0.0, sin(uTime * 2.2 + h * 40.0 + dot(tilt, vec2(34.0, 26.0)))), 14.0);
  col += step(0.93, h) * tw * uIntensity * 0.9 * mix(vec3(1.0), spectrum(h + phase), 0.6) * mix(0.25, 1.0, artMask) * (0.35 + 0.65 * band);
  // specular glare from a virtual key light
  vec3 L = normalize(vec3(0.35, 0.65, 1.0));
  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 28.0);
  col += spec * (0.12 + 0.35 * uIntensity) * (0.3 + lum);
  // rarity frame glow
  float edge = 1.0 - smoothstep(0.0, 0.04, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
  col += uTint * edge * uIntensity * (0.35 + 0.25 * sin(uTime * 2.4));
  if (showBack) col = mix(base.rgb, col, 0.2);
  gl_FragColor = vec4(col, base.a * uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createHoloCardMaterial(texture, rarity = 'rare', { backTexture = null, intensity, side = THREE.DoubleSide, transparent = false, toneMapped = false } = {}) {
  const I = intensity ?? HOLO_INTENSITY[rarity] ?? 0.5;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: texture },
      backMap: { value: backTexture || texture },
      hasBack: { value: backTexture ? 1 : 0 },
      uTime: { value: 0 },
      uIntensity: { value: I },
      uTint: { value: new THREE.Color(RARITIES[rarity]?.color || '#ffffff') },
      uOpacity: { value: 1 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side,
    transparent,
    toneMapped,
  });
  mat.onBeforeRender = () => { mat.uniforms.uTime.value = performance.now() / 1000; };
  mat.userData.holo = true;
  return mat;
}
