// BEDROCK VAULT — post-processing chain. OWNER: agent 5 (lean rewrite: lead).
//   scene → ONE HDR target (half-float; the only multisampled buffer) → bloom mip chain reads its resolved texture
//   → ONE full-screen "finish" pass to the screen: scene + bloom → ACES tone mapping → sRGB → grade (vignette, film
//   grain, edge aberration, shadow tint, lift, flashes).
// Why not EffectComposer: it clones the MSAA target for its ping-pong buffer, so every pass after the scene wrote
// into a multisampled buffer and paid a resolve; bloom's own "blend back" was another full-screen pass into it; and
// OutputPass + the grade were two separate full-screen passes. This chain is the same image with one HDR buffer,
// one resolve and one final pass (see .claude/skills/bedrock-polish §4 and the desktop perf notes).
// Resolution follows renderer.getPixelRatio() (ctx.quality: tier pixel budget × adaptive render scale).

import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const FinishShader = {
  name: 'BVFinish',
  uniforms: {
    tScene: { value: null },
    tBloom: { value: null },
    uBloom: { value: 1 },
    toneMappingExposure: { value: 1 },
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
    precision highp float;
    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;
    attribute vec3 position;
    attribute vec2 uv;
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D tScene;
    uniform sampler2D tBloom;
    uniform float uBloom, uTime, uVignette, uGrain, uAberration, uTintAmt, uFlash;
    uniform vec2 uRes;
    uniform vec3 uTint, uFlashColor, uLift;
    varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    vec3 hdr(vec2 uv) { return texture2D(tScene, uv).rgb + texture2D(tBloom, uv).rgb * uBloom; }
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec3 col;
      #ifdef CHEAP
      col = hdr(vUv);
      #else
      vec2 off = d * r2 * uAberration * 4.0;
      col = vec3(hdr(vUv + off).r, hdr(vUv).g, hdr(vUv - off).b);
      #endif
      // tone mapping + output transfer (what OutputPass did), then the grade in display space (what BVGrade did)
      col = ACESFilmicToneMapping(col);
      col = sRGBTransferOETF(vec4(col, 1.0)).rgb;
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // lift the deepest blacks very slightly toward a cool tone, tint the shadows toward the layer mood
      col = max(col, uLift * (1.0 - lum * 4.0));
      col += uTint * uTintAmt * (1.0 - smoothstep(0.0, 0.45, lum)) * 0.6;
      // vignette (elliptical)
      float v = smoothstep(0.92, 0.28, length(d * vec2(1.0, 0.82)) * 1.08);
      col *= mix(1.0 - uVignette, 1.0, v);
      // flash (crit / break) — strongest at the edges so the centre stays readable
      col += uFlashColor * uFlash * (0.35 + r2 * 1.6);
      #ifndef CHEAP
      // film grain (luma-weighted so blacks stay clean)
      float g = hash(vUv * uRes + fract(uTime * 7.31) * 100.0) - 0.5;
      col += g * uGrain * (0.35 + lum);
      #endif
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(ctx) {
  const { renderer, scene, camera } = ctx;
  const Q = ctx.quality?.tier || {};
  let pr = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  const samples = Q.msaa ?? 0;
  const sceneRT = new THREE.WebGLRenderTarget(Math.round(size.x * pr), Math.round(size.y * pr), { type: THREE.HalfFloatType, samples, depthBuffer: true });
  sceneRT.texture.name = 'BV.hdr';

  // bloom: UnrealBloomPass's mip chain + materials, driven directly (no composite back into the big buffer)
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.75, 0.55, 0.82);
  const bloomScale = Q.bloomScale ?? 1;   // mip chain at a fraction of the frame (it blurs anyway)
  const sizeBloom = (w, h) => bloom.setSize(Math.max(64, Math.round(w * bloomScale)), Math.max(64, Math.round(h * bloomScale)));
  // one NaN / Inf pixel (a degenerate normal somewhere, a divide by zero in a shader) would be blurred across the whole
  // mip chain and black out the frame: the bright pass drops non-finite texels and clamps the rest
  {
    const hp = bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(
      'vec4 texel = texture2D( tDiffuse, vUv );',
      'vec4 texel = texture2D( tDiffuse, vUv );\n\t\t\tif ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );\n\t\t\ttexel = clamp( texel, 0.0, 64.0 );');
    hp.needsUpdate = true;
  }
  sizeBloom(sceneRT.width, sceneRT.height);
  const clearColor = new THREE.Color();
  function renderBloom(input) {
    const B = bloom, q = B.fsQuad;
    renderer.getClearColor(clearColor);
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    B.highPassUniforms.tDiffuse.value = input;
    B.highPassUniforms.luminosityThreshold.value = B.threshold;
    q.material = B.materialHighPassFilter;
    renderer.setRenderTarget(B.renderTargetBright); renderer.clear(); q.render(renderer);
    let src = B.renderTargetBright;
    for (let i = 0; i < B.nMips; i++) {
      const m = B.separableBlurMaterials[i];
      q.material = m;
      m.uniforms.colorTexture.value = src.texture;
      m.uniforms.direction.value = UnrealBloomPass.BlurDirectionX;
      renderer.setRenderTarget(B.renderTargetsHorizontal[i]); renderer.clear(); q.render(renderer);
      m.uniforms.colorTexture.value = B.renderTargetsHorizontal[i].texture;
      m.uniforms.direction.value = UnrealBloomPass.BlurDirectionY;
      renderer.setRenderTarget(B.renderTargetsVertical[i]); renderer.clear(); q.render(renderer);
      src = B.renderTargetsVertical[i];
    }
    q.material = B.compositeMaterial;
    B.compositeMaterial.uniforms.bloomStrength.value = B.strength;
    B.compositeMaterial.uniforms.bloomRadius.value = B.radius;
    B.compositeMaterial.uniforms.bloomTintColors.value = B.bloomTintColors;
    renderer.setRenderTarget(B.renderTargetsHorizontal[0]); renderer.clear(); q.render(renderer);
    renderer.setClearColor(clearColor, alpha);
    return B.renderTargetsHorizontal[0].texture;
  }

  const finishMat = new THREE.RawShaderMaterial({
    name: FinishShader.name,
    uniforms: THREE.UniformsUtils.clone(FinishShader.uniforms),
    vertexShader: FinishShader.vertexShader,
    fragmentShader: FinishShader.fragmentShader,
    defines: { ACES_FILMIC_TONE_MAPPING: '', SRGB_TRANSFER: '', ...(Q.grade === 'cheap' ? { CHEAP: 1 } : {}) },
    depthTest: false, depthWrite: false,
  });
  const finish = new FullScreenQuad(finishMat);
  const U = finishMat.uniforms;
  U.tScene.value = sceneRT.texture;
  U.uRes.value.set(size.x, size.y);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;

  let flash = 0;
  const api = {
    bloom,
    /** the finish pass (grade uniforms live here; same names as the old BVGrade pass) */
    grade: { uniforms: U },
    render(time) {
      renderer.setRenderTarget(sceneRT);
      renderer.clear();
      renderer.render(scene, camera);
      const bloomOn = bloom.strength > 0.001;
      U.tBloom.value = bloomOn ? renderBloom(sceneRT.texture) : black;
      U.uBloom.value = bloomOn ? 1 : 0;
      U.toneMappingExposure.value = renderer.toneMappingExposure;
      U.uTime.value = time;
      flash *= 0.86;
      U.uFlash.value = flash;
      renderer.setRenderTarget(null);
      finish.render(renderer);
    },
    resize(w, h) {
      pr = renderer.getPixelRatio();
      sceneRT.setSize(Math.round(w * pr), Math.round(h * pr));
      sizeBloom(sceneRT.width, sceneRT.height);
      U.uRes.value.set(w, h);
    },
    /** Brief full-screen flash (break / crit). */
    flash(color, amount = 0.25) { U.uFlashColor.value.set(color); flash = Math.max(flash, amount); },
    dispose() { sceneRT.dispose(); bloom.dispose(); finish.dispose(); finishMat.dispose(); },
    get pixelRatio() { return pr; },
    /** the HDR target the scene is drawn into (shader programs are compiled for it — see ctx.precompile) */
    get target() { return sceneRT; },
  };
  return api;
}
