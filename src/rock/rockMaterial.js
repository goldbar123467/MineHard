// BEDROCK VAULT — the giant rock's surface shader. OWNER: agent 2 (rock & rewards).
// MeshStandardMaterial + onBeforeCompile: strata/speckle/columns per style, AO from vertex data, mineral flecks,
// 4 emissive veins (aVein distances), a progressive 3D-voronoi crack network driven by uDamage and by crack
// "seeds" planted at hit points, the main split fracture (aSplit), hit flashes + shock rings, golden weak-spot
// fault glow, chipped craters (aFresh), the split cap interior (aCap) and the crystal core's inner light.

import * as THREE from 'three';

export const MAX_HITS = 8;
export const MAX_SEEDS = 12;
export const MAX_WEAK = 6;

const NOISE = /* glsl */ `
vec3 bv_mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 bv_mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 bv_perm(vec4 x){ return bv_mod289(((x * 34.0) + 10.0) * x); }
vec4 bv_tis(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float bv_snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = bv_mod289(i);
  vec4 p = bv_perm(bv_perm(bv_perm(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = bv_tis(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
float bv_hash13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3 bv_hash33(vec3 p3){ p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
// distance to the nearest voronoi cell border + a hash shared by the two cells on either side of it
float bv_voronoiEdge(vec3 x, out float pairHash){
  vec3 p = floor(x); vec3 f = fract(x);
  vec3 mb = vec3(0.0); vec3 mr = vec3(0.0); float md = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 b = vec3(float(i), float(j), float(k));
    vec3 r = b + bv_hash33(p + b) * 0.85 + 0.075 - f;
    float d = dot(r, r);
    if (d < md) { md = d; mr = r; mb = b; }
  }
  md = 8.0; vec3 mb2 = mb;
#ifdef BV_LOW
  // low tier: only the 2x2x2 neighbours on the side the shading point lies (relative to its nearest feature point)
  vec3 sd = step(0.0, -mr) * 2.0 - 1.0;
  for (int k = 0; k <= 1; k++) for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
    vec3 b = mb + vec3(float(i), float(j), float(k)) * sd;
#else
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 b = mb + vec3(float(i), float(j), float(k));
#endif
    vec3 r = b + bv_hash33(p + b) * 0.85 + 0.075 - f;
    vec3 dr = r - mr;
    if (dot(dr, dr) > 0.00001) {
      float d = dot(0.5 * (mr + r), normalize(dr));
      if (d < md) { md = d; mb2 = b; }
    }
  }
  pairHash = bv_hash13((p + mb) + (p + mb2) + vec3(0.37, 1.91, 4.13));
  return md;
}
vec3 bv_perturb(vec3 surfPos, vec3 n, float h){
  vec3 sS = dFdx(surfPos); vec3 sT = dFdy(surfPos);
  vec3 r1 = cross(sT, n); vec3 r2 = cross(n, sS);
  float det = dot(sS, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - grad);
}
`;

const FRAG_HEAD = /* glsl */ `
uniform float uTime, uDamage, uStyle, uSplitGlow, uCapGlow, uRadius, uChestZ, uBump, uFlashAll, uFacet, uHeat;
uniform vec3 uColRock, uColDark, uColVein, uColGlow, uNoiseOff;
uniform vec4 uVeinAlive, uVeinFlash;
uniform vec4 uHits[${MAX_HITS}];
uniform vec4 uHitP[${MAX_HITS}];
uniform vec4 uSeeds[${MAX_SEEDS}];
uniform vec4 uWeak[${MAX_WEAK}];
varying float vAO; varying vec4 vVein; varying float vSplit; varying float vFresh; varying float vCap;
varying vec3 vObjP; varying vec3 vWP;
${NOISE}
`;

/** Set by rock.js from the graphics tier: low = cheap variant (fewer noise taps, same gameplay feedback). */
export const ROCK_SHADER = { low: false, plain: false };

const FRAG_MAIN = /* glsl */ `
  vec3 P = vObjP;
  vec3 Pn = P + uNoiseOff;
  float capM = clamp(vCap, 0.0, 1.0);
  float n1 = bv_snoise(Pn * 0.55);
  float n2 = bv_snoise(Pn * 2.3 + 11.0);
#ifdef BV_LOW
  float grain = n2;
#else
  float grain = bv_snoise(Pn * 9.0);
#endif
  float pH = grain * 0.006 + n2 * 0.012;
  float pRough = 0.88 - 0.08 * n2;
  float pMetal = 0.0;
  vec3 pEmis = vec3(0.0);
  vec3 col = mix(uColDark, uColRock, clamp(0.6 + 0.4 * n1 + 0.18 * n2, 0.0, 1.15));
  bool isCore = uStyle > 2.5;

  if (uStyle < 0.5) {               // shale strata
    float t = (P.y + P.x * 0.06) / 0.62 + 0.35 * n1;
    float band = fract(t);
    float bh = fract(sin(floor(t) * 91.7) * 437.5);
    col *= 0.8 + 0.34 * bh;
    float seam = 1.0 - smoothstep(0.0, 0.07, band);
    col = mix(col, uColDark * 0.55, seam * 0.75);
    pH -= seam * 0.02;
#ifndef BV_LOW
    col *= 0.94 + 0.12 * bv_snoise(vec3(P.x * 0.4, P.y * 9.0, P.z * 0.4));
#endif
  } else if (uStyle < 1.5) {        // granite speckle
    float sp = bv_snoise(Pn * 15.0);
    col = mix(col, col * 0.32, smoothstep(0.5, 0.68, sp));
    col = mix(col, vec3(0.62, 0.64, 0.7) * (0.25 + length(uColRock)), smoothstep(0.55, 0.72, -sp) * 0.55);
    pH += smoothstep(0.5, 0.7, -sp) * 0.004;
  } else if (!isCore) {             // basalt columns
    col *= 0.86 + 0.26 * n2;
#ifndef BV_LOW
    col *= 0.92 + 0.12 * bv_snoise(vec3(P.x * 2.0, P.y * 0.5, P.z * 2.0));
    // fine horizontal cooling fractures across the columns
    float cf = 1.0 - smoothstep(0.0, 0.05, abs(fract(P.y * 1.6 + bv_snoise(Pn * 0.9) * 0.6) - 0.5) - 0.44);
#else
    float cf = 1.0 - smoothstep(0.0, 0.05, abs(fract(P.y * 1.6 + n1 * 0.6) - 0.5) - 0.44);
#endif
    col = mix(col, uColDark * 0.4, cf * 0.35);
  } else {                          // crystal core body: per-facet tint (object-space facet normal hash)
    vec3 fo = normalize(cross(dFdx(vObjP), dFdy(vObjP)));
    float fh = bv_hash13(floor(fo * 5.0 + 0.5) + 7.0);
    col = mix(uColDark * 1.3, uColRock * 1.7, 0.35 + 0.65 * fh);
    col = mix(col, uColVein * 0.6, smoothstep(0.75, 1.0, fh) * 0.6);
    pRough = 0.06 + 0.05 * grain;
    pMetal = 0.5;
  }

  // mineral flecks (twinkle so bloom catches a glint now and then)
#ifndef BV_LOW
  float fl = smoothstep(0.74, 0.9, bv_snoise(Pn * 24.0 + 3.0)) * smoothstep(-0.2, 0.45, n2);
  col = mix(col, uColVein * 1.3, fl * 0.75);
  pRough = mix(pRough, 0.22, fl); pMetal = mix(pMetal, 0.85, fl);
  float tw = pow(max(0.0, sin(uTime * 2.3 + dot(P, vec3(17.0, 23.0, 31.0)))), 14.0);
  pEmis += uColGlow * fl * (0.12 + tw * 1.6);
#endif

  // chipped craters show fresh, paler stone
  col = mix(col, col * 1.3 + uColRock * 0.12, clamp(vFresh, 0.0, 1.0) * 0.65);
  pH += vFresh * grain * 0.01;

  // occlusion
  float ao = mix(vAO, 0.9, capM);
  col *= ao;

  // ---------------------------------------------------------------- veins
  float veinM = 0.0, scar = 0.0;
  for (int i = 0; i < 4; i++) {
    float alive = uVeinAlive[i];
#ifdef BV_LOW
    float d = abs(vVein[i]);
    float sw = 0.5 + 0.5 * sin(float(i) * 2.3 + n1 * 3.0 + n2);
#else
    float d = abs(vVein[i]) + bv_snoise(Pn * 6.5 + float(i) * 3.1) * 0.018;
    float sw = 0.5 + 0.5 * bv_snoise(Pn * 1.1 + float(i) * 7.3);
#endif
    float w = 0.11 * (0.45 + 0.8 * sw);
    float m = 1.0 - smoothstep(w * 0.6, w, d);
    float core = (1.0 - smoothstep(0.0, w * 0.28, d)) * smoothstep(0.15, 0.55, sw);
    veinM = max(veinM, m * alive);
    scar = max(scar, m * (1.0 - alive));
    float pulse = 0.7 + 0.3 * sin(uTime * 2.1 + float(i) * 1.7 + dot(P, vec3(0.8, 1.2, 0.6)));
    pEmis += uColGlow * (m * 0.06 + core * 1.1) * alive * pulse;
    pEmis += mix(vec3(1.0, 0.95, 0.85), uColGlow, 0.4) * m * uVeinFlash[i] * 5.0;
  }
  veinM *= 1.0 - capM; scar *= 1.0 - capM;
#ifdef BV_LOW
  float vfl = 0.5;
#else
  float vfl = smoothstep(0.3, 0.8, bv_snoise(Pn * 18.0 + 9.0));
#endif
  col = mix(col, mix(uColVein * 0.75, uColGlow * 0.9, vfl * 0.45), veinM);
  col = mix(col, uColDark * 0.22, scar * 0.9);
  pRough = mix(pRough, 0.28 + 0.2 * vfl, veinM); pMetal = mix(pMetal, 0.75, veinM);
  pH -= (veinM + scar) * 0.018;

  // ---------------------------------------------------------------- cracks
#ifdef BV_LOW
  vec3 cp = Pn * 0.95 + vec3(n1, n2, n1 * 0.7 - n2 * 0.5) * 0.3;
#else
  vec3 cp = Pn * 0.95 + vec3(bv_snoise(Pn * 0.7 + 5.0), bv_snoise(Pn * 0.7 + 19.0), bv_snoise(Pn * 0.7 + 33.0)) * 0.42;
#endif
  float pairH;
  float e = bv_voronoiEdge(cp, pairH);
  float seedInf = 0.0;
  for (int i = 0; i < ${MAX_SEEDS}; i++) {
    vec4 s = uSeeds[i];
    if (s.w > 0.0) { vec3 dv = P - s.xyz; seedInf += exp(-dot(dv, dv) / (s.w * s.w)); }
  }
  seedInf = min(seedInf, 1.6);
  float weakInf = 0.0;
  for (int i = 0; i < ${MAX_WEAK}; i++) {
    vec4 s = uWeak[i];
    if (s.w > 0.0) { vec3 dv = P - s.xyz; weakInf = max(weakInf, s.w * exp(-dot(dv, dv) / 0.16)); }
  }
  float reveal = 0.04 + uDamage * 0.78 + seedInf * 0.42 + weakInf * 0.9;
  float on = smoothstep(pairH - 0.03, pairH + 0.03, reveal);
#ifdef BV_LOW
  float wvar = 0.4 + 1.1 * (0.5 + 0.5 * n2);
#else
  float wvar = 0.4 + 1.1 * (0.5 + 0.5 * bv_snoise(Pn * 2.6 + 50.0));
#endif
  float wid = (0.006 + 0.02 * uDamage + 0.008 * min(seedInf, 1.0)) * wvar;
  float crack = on * (1.0 - smoothstep(wid * 0.45, wid, e));
  float crackCore = on * (1.0 - smoothstep(0.0, wid * 0.4, e));
  float rim = on * (1.0 - smoothstep(wid, wid * 2.8 + 0.01, e)) * (1.0 - crack);

#ifdef BV_LOW
  float fine = 0.0;
#else
  float rn = 1.0 - abs(bv_snoise(Pn * 3.1 + 40.0));
  float fineOn = smoothstep(0.22, 0.7, uDamage + seedInf * 0.35) * smoothstep(0.0, 0.45, bv_snoise(Pn * 0.8 + 70.0));
  float fine = fineOn * smoothstep(0.968, 0.986, rn);
#endif

  float order = length((P - vec3(0.0, 1.9, uRadius)) * vec3(1.0, 0.8, 1.0)) / (uRadius * 2.1);
  float sReveal = (uDamage - 0.3) * 1.8 + uSplitGlow * 2.0;
  float sOn = smoothstep(order - 0.06, order + 0.06, sReveal);
#ifdef BV_LOW
  float sw = (0.015 + 0.075 * smoothstep(0.3, 1.0, uDamage) + 0.08 * uSplitGlow) * (0.6 + 0.8 * (0.5 + 0.5 * n1));
  float sd = abs(vSplit) + n2 * 0.02;
#else
  float sw = (0.015 + 0.075 * smoothstep(0.3, 1.0, uDamage) + 0.08 * uSplitGlow) * (0.6 + 0.8 * (0.5 + 0.5 * bv_snoise(Pn * 1.7 + 80.0)));
  float sd = abs(vSplit) + bv_snoise(Pn * 5.0 + 3.0) * 0.02;
#endif
  float split = sOn * (1.0 - smoothstep(sw * 0.45, sw, sd));
  float allCrack = max(max(crack, fine * 0.85), split) * (1.0 - capM);
  rim *= 1.0 - capM;

  col = mix(col, col * 1.28 + 0.015, rim * 0.55);
  col = mix(col, uColDark * 0.05, allCrack);
  pH -= allCrack * 0.035;
  pRough = mix(pRough, 1.0, allCrack);
  float heat = smoothstep(0.45, 1.0, uDamage) * uHeat;
  float throb = 0.62 + 0.38 * sin(uTime * (4.0 + 6.0 * heat) + P.y * 1.7);
  float hotLine = max(crackCore, split * (1.0 - smoothstep(0.0, sw * 0.3, sd)));
  pEmis += uColGlow * (allCrack * 0.25 + hotLine * 1.6) * heat * heat * throb * (1.0 - capM);
  pEmis += uColGlow * split * (0.15 * smoothstep(0.3, 0.9, uDamage) + uSplitGlow * 10.0) * (1.0 - capM);
  pEmis += uColGlow * rim * heat * heat * 0.12 * throb;
  // golden fault lines around weak spots
  float wpulse = 0.7 + 0.3 * sin(uTime * 5.0);
  pEmis += vec3(1.0, 0.72, 0.18) * (crack * weakInf * 3.2 * wpulse + weakInf * 0.25 * wpulse);

  // ---------------------------------------------------------------- hit flashes
  for (int i = 0; i < ${MAX_HITS}; i++) {
    vec4 hp = uHits[i]; vec4 hq = uHitP[i];
    float age = uTime - hp.w;
    if (hq.x > 0.0 && age >= 0.0 && age < 0.9) {
      vec3 dv = P - hp.xyz;
      float d = length(dv);
      float r = hq.y;
      float flash = hq.x * exp(-d * d / (r * r)) * exp(-age * 8.0);
      float rr = age * (2.5 + 5.0 * r);
      float ring = hq.x * exp(-pow((d - rr) / (0.06 + 0.12 * r), 2.0)) * exp(-age * 5.5) * 0.7;
      vec3 c = hq.z > 0.5 && hq.z < 1.5 ? vec3(1.0, 0.78, 0.22) : mix(vec3(1.0, 0.88, 0.66), uColGlow, clamp(age * 7.0, 0.0, 1.0));
      pEmis += c * (flash * 2.4 + ring * (0.5 + allCrack * 2.0));
    }
  }
  pEmis += uColGlow * uFlashAll;

  // ---------------------------------------------------------------- split cap: the rock's insides
  if (capM > 0.001) {
#ifdef BV_LOW
    float on2 = n1;
    float ore = smoothstep(0.35, 0.65, on2), oreCore = smoothstep(0.6, 0.85, on2);
    vec3 inner = mix(uColDark * 0.75, uColRock * 0.62, 0.5 + 0.5 * n2);
    inner *= 0.8 + 0.35 * smoothstep(-0.5, 1.0, grain);
    float layers = 0.5 + 0.5 * sin(P.y * 9.0 + n1 * 3.0);
#else
    float on2 = bv_snoise(Pn * 1.05 + 120.0);
    float ore = smoothstep(0.35, 0.65, on2), oreCore = smoothstep(0.6, 0.85, on2);
    vec3 inner = mix(uColDark * 0.75, uColRock * 0.62, 0.5 + 0.5 * bv_snoise(Pn * 1.6 + 90.0));
    inner *= 0.8 + 0.35 * smoothstep(-0.5, 1.0, grain);
    float layers = 0.5 + 0.5 * sin(P.y * 9.0 + bv_snoise(Pn * 0.8) * 3.0);
#endif
    inner *= 0.88 + 0.18 * layers;
    float pd = length((P - vec3(0.0, 0.6, uChestZ)) * vec3(1.0, 0.9, 0.75));
    float pocket = 1.0 - smoothstep(0.6, 2.2, pd);
#ifdef BV_LOW
    float sp = smoothstep(0.84, 0.96, fract(dot(floor(Pn * 30.0), vec3(0.137, 0.271, 0.419)) * 43.7)) * max(ore, pocket * 0.6);
#else
    float sp = smoothstep(0.84, 0.96, bv_snoise(Pn * 30.0 + 5.0)) * max(ore, pocket * 0.6);
#endif
    inner = mix(inner, uColVein * 0.42, max(ore * 0.32, pocket * 0.1));
    inner = mix(inner, uColGlow * 0.8, sp * 0.6);
    col = mix(col, inner, capM);
    pRough = mix(pRough, 0.6 - sp * 0.4, capM);
    pMetal = mix(pMetal, 0.1 + sp * 0.6, capM);
    float capE = oreCore * 0.1 + pocket * pocket * 0.04 + sp * 0.45;
    pEmis = mix(pEmis, uColGlow * capE * (0.45 + uCapGlow * 1.6), capM);
    pH = mix(pH, grain * 0.012 - sp * 0.01 - ore * 0.01, capM);
  }
  diffuseColor.rgb = col;
`;

const NORMAL_MAIN = /* glsl */ `
  {
    vec3 bvFlat = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    if (dot(bvFlat, normal) < 0.0) bvFlat = -bvFlat;
    normal = normalize(mix(normal, bvFlat, uFacet));
  }
  normal = bv_perturb(-vViewPosition, normal, pH * uBump);
  if (isCore) {
    vec3 Vw = normalize(cameraPosition - vWP);
    float ndv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    // march the view ray into the crystal: a luminous heart + drifting light filaments seen through the facets
    vec3 ctr = vec3(0.0, 2.7, 0.0);
    float heart = 0.0, fil = 0.0;
#ifdef BV_LOW
    { vec3 dq = P - Vw * 1.5 - ctr; heart = exp(-dot(dq, dq) / (uRadius * uRadius * 0.35)); fil = pow(0.5 + 0.5 * n1, 6.0) * 0.5; }
    float spark = 0.0;
#else
    for (int k = 1; k <= 4; k++) {
      vec3 q = P - Vw * 0.75 * float(k);
      vec3 dq = q - ctr;
      heart += exp(-dot(dq, dq) / (uRadius * uRadius * 0.35)) * (0.75 + 0.25 * bv_snoise(q * 0.7 + vec3(0.0, uTime * 0.15, 0.0)));
      float f = 1.0 - abs(bv_snoise(q * 0.5 + uNoiseOff + vec3(0.0, uTime * 0.05, 0.0)));
      fil += pow(f, 16.0);
    }
    heart *= 0.25; fil *= 0.25;
    float spark = smoothstep(0.86, 0.96, bv_snoise(Pn * 11.0 + vec3(0.0, 0.0, floor(uTime * 3.0) * 0.37)));
#endif
    vec3 deep = mix(uColVein, uColGlow, 0.3);
    vec3 coreEm = deep * heart * (0.25 + 0.75 * ndv) * 0.9 + uColGlow * fil * 0.35 + deep * pow(1.0 - ndv, 4.0) * 0.5 + uColDark * 0.4;
    pEmis += (coreEm + vec3(1.0, 0.92, 1.0) * spark * 2.2) * (1.0 - capM);
  }
`;

const VERT_HEAD = /* glsl */ `
attribute float aAO; attribute vec4 aVein; attribute float aSplit; attribute float aFresh; attribute float aCap;
varying float vAO; varying vec4 vVein; varying float vSplit; varying float vFresh; varying float vCap;
varying vec3 vObjP; varying vec3 vWP;
`;

const VERT_MAIN = /* glsl */ `
  vAO = aAO; vVein = aVein; vSplit = aSplit; vFresh = aFresh; vCap = aCap; vObjP = transformed;
  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

/** Build the rock material for a layer. `uniforms` is shared with rock.js which animates it. */
export function createRockMaterial(L, styleIndex, seed) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  const col = (c) => new THREE.Color(c);
  const uniforms = {
    uTime: { value: 0 },
    uDamage: { value: 0 },
    uStyle: { value: styleIndex },
    uSplitGlow: { value: 0 },
    uCapGlow: { value: 0 },
    uFlashAll: { value: 0 },
    uRadius: { value: L.radius },
    uChestZ: { value: 2.6 },
    uBump: { value: styleIndex === 3 ? 0.6 : 1.0 },
    uFacet: { value: [0.22, 0.55, 0.4, 0.9][styleIndex] ?? 0.4 },
    uHeat: { value: 1 },
    uColRock: { value: col(L.colors.rock) },
    uColDark: { value: col(L.colors.rockDark) },
    uColVein: { value: col(L.colors.vein) },
    uColGlow: { value: col(L.colors.glow) },
    uNoiseOff: { value: new THREE.Vector3((seed % 97) * 1.37, (seed % 53) * 0.71, (seed % 31) * 2.13) },
    uVeinAlive: { value: new THREE.Vector4(1, 1, 1, 1) },
    uVeinFlash: { value: new THREE.Vector4(0, 0, 0, 0) },
    uHits: { value: Array.from({ length: MAX_HITS }, () => new THREE.Vector4(0, 0, 0, -100)) },
    uHitP: { value: Array.from({ length: MAX_HITS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uSeeds: { value: Array.from({ length: MAX_SEEDS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uWeak: { value: Array.from({ length: MAX_WEAK }, () => new THREE.Vector4(0, 0, 0, 0)) },
  };
  if (ROCK_SHADER.plain) { mat.color.set(L.colors.rock); mat.flatShading = true; return { material: mat, uniforms }; } // safe mode
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = (ROCK_SHADER.low ? '#define BV_LOW\n' : '') + FRAG_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_MAIN}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(pRough, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = clamp(pMetal, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${NORMAL_MAIN}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += pEmis;');
  };
  mat.customProgramCacheKey = () => (ROCK_SHADER.low ? 'bv-rock-v1-low' : 'bv-rock-v1');
  return { material: mat, uniforms };
}

/** Glowing crystal material (vein crystals, core spikes): fresnel rim + slow inner shimmer. */
export function createCrystalMaterial(color, glow, { strength = 1.4, opacity = 1, sparkle = 0 } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color, emissive: glow, emissiveIntensity: strength, roughness: 0.16, metalness: 0.25, flatShading: true,
    transparent: opacity < 1, opacity,
  });
  mat.name = 'Emissive_Crystal';
  // uSparkle (0..1, rarer rocks): each instance throws a brief star-bright glint now and then (phase per instance, so
  // a vein twinkles instead of pulsing in unison). uCharge (0..1): the rock is about to burst — a fast throb.
  const uniforms = { uTime: { value: 0 }, uGlowBoost: { value: 0 }, uSparkle: { value: sparkle }, uCharge: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying float vTip;\nvarying float vSeed;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTip = clamp(position.y, 0.0, 1.0);
      #ifdef USE_INSTANCING
        vSeed = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      #else
        vSeed = 0.37;
      #endif`);
    shader.fragmentShader = 'uniform float uTime, uGlowBoost, uSparkle, uCharge;\nvarying float vTip;\nvarying float vSeed;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float bvNdv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
      float bvShim = 0.75 + 0.25 * sin(uTime * 2.4 + vTip * 4.0 + vViewPosition.x * 3.0);
      float bvTw = uSparkle * pow(max(0.0, sin(uTime * (1.3 + 2.2 * vSeed) + vSeed * 61.0)), 48.0) * (0.5 + vTip);
      float bvCh = uCharge * (0.6 + 0.4 * sin(uTime * (9.0 + 7.0 * uCharge) + vSeed * 6.0));
      totalEmissiveRadiance *= (0.35 + 0.7 * pow(1.0 - bvNdv, 1.5) + 0.25 * bvNdv) * bvShim * (1.0 + uGlowBoost + bvCh) * (0.35 + 1.3 * vTip * vTip);
      totalEmissiveRadiance += emissive * bvTw * 5.0;
      diffuseColor.rgb *= 0.55 + 0.6 * vTip;`,
    );
  };
  mat.customProgramCacheKey = () => 'bv-crystal-v2';
  return { material: mat, uniforms };
}
