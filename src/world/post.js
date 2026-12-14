// BEDROCK VAULT — post-processing chain. OWNER: agent 5.
//   RenderPass (HDR, MSAA) → UnrealBloom (only emissives / veins / crystals / forge exceed the threshold)
//   → OutputPass (ACES tone mapping + sRGB) → Grade (vignette, film grain, edge aberration, shadow tint, flashes).
// Adaptive resolution keeps the frame rate up on weak GPUs (disabled under automation so screenshots are stable).

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  name: 'BVGrade',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1280, 720) },
    uVignette: { value: 0.55 },
    uGrain: { value: 0.035 },
    uAberration: { value: 0.0035 },
    uTint: { value: new THREE.Color('#ff9a3c') },
    uTintAmt: { value: 0.05 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color('#ffffff') },
    uLift: { value: new THREE.Color('#0c0a10') },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uVignette, uGrain, uAberration, uTintAmt, uFlash;
    uniform vec2 uRes;
    uniform vec3 uTint, uFlashColor, uLift;
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec2 off = d * r2 * uAberration * 4.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // lift the deepest blacks very slightly toward a cool tone, tint the shadows toward the layer mood
      col = max(col, uLift * (1.0 - lum * 4.0));
      col += uTint * uTintAmt * (1.0 - smoothstep(0.0, 0.45, lum)) * 0.6;
      // vignette (elliptical)
      float v = smoothstep(0.92, 0.28, length(d * vec2(1.0, 0.82)) * 1.08);
      col *= mix(1.0 - uVignette, 1.0, v);
      // flash (crit / break) — strongest at the edges so the centre stays readable
      col += uFlashColor * uFlash * (0.35 + r2 * 1.6);
      // film grain (luma-weighted so blacks stay clean)
      float g = hash(vUv * uRes + fract(uTime * 7.31) * 100.0) - 0.5;
      col += g * uGrain * (0.35 + lum);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(ctx) {
  const { renderer, scene, camera } = ctx;
  const automated = !!navigator.webdriver;
  const maxPr = Math.min(renderer.getPixelRatio(), 1.5);
  let pr = maxPr;
  const size = renderer.getSize(new THREE.Vector2());
  const samples = maxPr > 1.25 ? 2 : 4;
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples });
  rt.texture.name = 'BV.hdr';
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(size.x, size.y);

  const renderPass = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.75, 0.55, 0.82);
  const output = new OutputPass();
  const grade = new ShaderPass(GradeShader);
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(output);
  composer.addPass(grade);
  grade.uniforms.uRes.value.set(size.x, size.y);

  // ---- adaptive resolution
  let lastNow = performance.now();
  let ema = 16;
  let slowFor = 0, fastFor = 0;
  function adapt() {
    const now = performance.now();
    const dt = Math.min(200, now - lastNow);
    lastNow = now;
    ema += (dt - ema) * 0.05;
    if (automated || ctx.params?.has?.('fixedres')) return;
    if (ema > 24) { slowFor += dt; fastFor = 0; } else if (ema < 13) { fastFor += dt; slowFor = 0; } else { slowFor = 0; fastFor = 0; }
    if (slowFor > 2500 && pr > 0.6) { pr = Math.max(0.6, pr - 0.2); applyPr(); slowFor = 0; }
    if (fastFor > 6000 && pr < maxPr) { pr = Math.min(maxPr, pr + 0.15); applyPr(); fastFor = 0; }
  }
  function applyPr() {
    const s = renderer.getSize(new THREE.Vector2());
    composer.setPixelRatio(pr);
    composer.setSize(s.x, s.y);
  }

  let flash = 0;
  return {
    composer, bloom, grade,
    render(time) {
      adapt();
      grade.uniforms.uTime.value = time;
      flash *= 0.86;
      grade.uniforms.uFlash.value = flash;
      composer.render();
    },
    resize(w, h) {
      composer.setSize(w, h);
      grade.uniforms.uRes.value.set(w, h);
    },
    /** Brief full-screen flash (break / crit). */
    flash(color, amount = 0.25) { grade.uniforms.uFlashColor.value.set(color); flash = Math.max(flash, amount); },
    get pixelRatio() { return pr; },
  };
}
