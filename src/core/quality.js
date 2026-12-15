// BEDROCK VAULT — graphics quality: GPU detection, tiers, adaptive render scale. OWNER: lead.
//
// Picked BEFORE the WebGL context exists (antialias can't change later):
//   ?quality=low|medium|high  >  saved setting (pause menu)  >  auto-detect.
// Auto-detect reads the unmasked GPU string (WEBGL_debug_renderer_info): software rasterizers (SwiftShader,
// llvmpipe, Microsoft Basic Render) and ChromeOS / ARM mobile GPUs → low; Intel/AMD integrated → medium;
// discrete NVIDIA/AMD, Apple silicon → high. A runtime monitor then scales the render resolution inside the tier
// (hysteresis, so it doesn't flip-flop) and, if even the minimum scale can't hold ~30 fps, remembers a lower tier
// for the next load.
//
//   ctx.quality = { level, tier (settings object below), software, gpu, setting, scale,
//                   pixelRatio(), monitor(dtSeconds), onScaleChange(fn) }
// Modules read ctx.quality.tier.<flag> once at create() time.

const KEY = 'bedrock-vault-quality-v1';

export const TIERS = {
  low: {
    label: 'Low', blurb: 'Chromebooks, integrated graphics, no GPU',
    antialias: false, maxDpr: 1, maxPixels: 1.2e6, scale: 0.75, minScale: 0.5, maxScale: 0.85,
    post: false, bloomScale: 0, msaa: 0, grade: false,
    shadows: false, shadowSize: 0, shadowEvery: 0,
    fill: false, accentLights: false, lanternLights: 0, stationLights: false, dynLights: 0, hemiBoost: 1.55,
    envMap: false, lambert: true,
    particles: 0.4, decor: 0.45, rockDetail: 22, crystalDetail: 18, geoScale: 0.5, rubble: 0.35,
    dust: false, shafts: false,
  },
  medium: {
    label: 'Medium', blurb: 'Most laptops',
    antialias: false, maxDpr: 1, maxPixels: 2.2e6, scale: 1, minScale: 0.6, maxScale: 1,
    post: true, bloomScale: 0.5, msaa: 0, grade: 'cheap',
    shadows: true, shadowSize: 1024, shadowEvery: 3,
    fill: true, accentLights: false, lanternLights: 0, stationLights: true, dynLights: 1, hemiBoost: 1.25,
    envMap: true, lambert: false, lambertTerrain: true,
    particles: 0.7, decor: 0.75, rockDetail: 32, crystalDetail: 26, geoScale: 0.75, rubble: 0.7,
    dust: true, shafts: true,
  },
  high: {
    label: 'High', blurb: 'Gaming PCs and dedicated GPUs',
    antialias: false, maxDpr: 1.5, maxPixels: 3.7e6, scale: 1, minScale: 0.7, maxScale: 1,
    post: true, bloomScale: 0.75, msaa: 4, grade: 'full',
    shadows: true, shadowSize: 2048, shadowEvery: 2,
    fill: true, accentLights: true, lanternLights: 4, stationLights: true, dynLights: 3, hemiBoost: 1,
    envMap: true, lambert: false,
    particles: 1, decor: 1, rockDetail: 46, crystalDetail: 34, geoScale: 1, rubble: 1,
    dust: true, shafts: true,
  },
};
// Safe: the fallback after a crash / lost GPU — Low plus no custom rock shader, no swapped-in models, lower resolution.
TIERS.safe = {
  ...TIERS.low, label: 'Safe', blurb: 'use if the game crashes',
  maxPixels: 0.8e6, scale: 0.6, minScale: 0.45, maxScale: 0.7, particles: 0.25, decor: 0.3, rockDetail: 18, crystalDetail: 14,
  geoScale: 0.4, rubble: 0.2, plainRock: true, models: false,
};
// Ultra: opt-in for strong GPUs — sharper (up to 2x pixel ratio), 4K shadow map, denser rock, more particles.
TIERS.ultra = {
  ...TIERS.high, label: 'Ultra', blurb: 'strong gaming PCs',
  maxDpr: 2, maxPixels: 8.4e6, bloomScale: 1, shadowEvery: 1, scale: 1, minScale: 0.75, maxScale: 1, shadowSize: 4096, rockDetail: 56, crystalDetail: 42, particles: 1.3,
  lanternLights: 6, dynLights: 4,
};
export const LEVELS = ['low', 'medium', 'high'];
export const SETTINGS = ['auto', 'safe', 'low', 'medium', 'high', 'ultra'];
const ALIVE_KEY = 'bedrock-vault-alive-v1';

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|mesa offscreen|lavapipe/i;
const MOBILE_GPU = /mali|adreno|powervr|vivante|videocore|immortalis|apple gpu|tegra/i;
const DISCRETE = /nvidia|geforce|quadro|rtx|gtx|radeon (rx|pro)|rx \d{3,4}|apple m\d|amd radeon\(tm\) rx/i;
const INTEGRATED = /intel|iris|uhd|hd graphics|radeon(\(tm\))? graphics|vega \d|amd radeon\(tm\) graphics/i;

function probeGpu() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return { gpu: 'none', webgl: false };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { gpu, webgl: true, maxTex };
  } catch {
    return { gpu: 'unknown', webgl: false };
  }
}

function readSaved() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function writeSaved(obj) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readSaved(), ...obj })); } catch { /* storage unavailable */ }
}

/** Classify the device. Returns { level, reason }. */
export function autoLevel(gpu) {
  const ua = navigator.userAgent || '';
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8; // Chrome only; caps at 8
  if (SOFTWARE.test(gpu)) return { level: 'low', reason: 'software rendering (no GPU)', software: true };
  if (/CrOS/.test(ua)) return { level: 'low', reason: 'ChromeOS device' };
  if (/Android|iPhone|iPad|Mobile/.test(ua) || MOBILE_GPU.test(gpu)) return { level: 'low', reason: 'mobile-class GPU' };
  if (cores <= 4 && mem <= 4) return { level: 'low', reason: 'low-memory device' };
  if (DISCRETE.test(gpu)) return { level: 'high', reason: 'dedicated GPU' };
  if (INTEGRATED.test(gpu)) return { level: 'medium', reason: 'integrated GPU' };
  return { level: 'medium', reason: 'unknown GPU' };
}

export function createQuality(params) {
  const probe = probeGpu();
  const saved = readSaved();
  const auto = autoLevel(probe.gpu);
  const forced = params.get('quality');
  const setting = SETTINGS.includes(forced) && forced !== 'auto' ? forced : SETTINGS.includes(saved.setting) ? saved.setting : 'auto';
  let level = setting === 'auto' ? auto.level : setting;
  // crash detection: a flag set while the game runs and cleared on a clean exit. Still set at boot → the last
  // session died (tab crash / GPU reset) → start in Safe until the player picks a graphics setting themselves.
  let crashed = false;
  try { crashed = !!localStorage.getItem(ALIVE_KEY); localStorage.setItem(ALIVE_KEY, String(Date.now())); } catch { /* storage unavailable */ }
  const clearAlive = () => { try { localStorage.removeItem(ALIVE_KEY); } catch { /* ignore */ } };
  window.addEventListener('pagehide', clearAlive);
  window.addEventListener('beforeunload', clearAlive);
  if (crashed && setting === 'auto' && !forced) writeSaved({ crashSafe: true });
  const safeMode = setting === 'auto' && !forced && (crashed || readSaved().crashSafe);
  if (safeMode) level = 'safe';
  // a previous session found the auto tier too slow even at minimum resolution → start lower
  if (setting === 'auto' && LEVELS.includes(saved.autoCap) && LEVELS.indexOf(saved.autoCap) < LEVELS.indexOf(level)) level = saved.autoCap;
  const tier = { ...TIERS[level] };
  const software = !!auto.software;
  if (software) { tier.scale = 0.55; tier.minScale = 0.4; tier.maxScale = 0.6; tier.rockDetail = 18; tier.crystalDetail = 14; tier.particles = 0.3; }

  // benchmarking: ?tier=msaa:0,bloomScale:0.5,shadows:false overrides single tier flags (numbers / true / false)
  for (const kv of (params.get('tier') || '').split(',').filter(Boolean)) {
    const [k, v] = kv.split(':');
    if (k in tier) tier[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
  }
  const forcedScale = parseFloat(params.get('scale'));
  if (forcedScale > 0.2 && forcedScale <= 2) { tier.scale = tier.minScale = tier.maxScale = forcedScale; }
  let scale = tier.scale;
  const listeners = new Set();

  // ---- adaptive render scale (hysteresis: separate thresholds + dwell times, flip-flop limit)
  let ema = 1 / 60, slowFor = 0, fastFor = 0, verySlowFor = 0, flips = 0, lastDir = 0, warmup = 3;
  const fixed = params.has('fixedres') || !!navigator.webdriver;
  function setScale(s) {
    const next = Math.round(Math.min(tier.maxScale, Math.max(tier.minScale, s)) * 100) / 100;
    if (next === scale) return;
    scale = next;
    for (const fn of listeners) fn(api.pixelRatio());
  }
  function monitor(dt) {
    if (fixed || document.hidden || !(dt > 0)) return;
    if (warmup > 0) { warmup -= dt; return; } // shader compiles / loading spikes
    ema += (Math.min(dt, 0.25) - ema) * 0.08;
    const fps = 1 / ema;
    if (fps < 45) { slowFor += dt; fastFor = 0; } else if (fps > 57) { fastFor += dt; slowFor = 0; } else { slowFor = 0; fastFor = 0; }
    if (slowFor > 2 && scale > tier.minScale) {
      setScale(scale - 0.1); slowFor = 0;
      if (lastDir === 1) flips++;
      lastDir = -1;
    }
    if (fastFor > 8 && scale < tier.maxScale && flips < 3) {
      setScale(scale + 0.05); fastFor = 0;
      if (lastDir === -1) flips++;
      lastDir = 1;
    }
    // even the minimum scale can't hold 30 fps → next load starts one tier lower
    if (fps < 30 && scale <= tier.minScale) {
      verySlowFor += dt;
      if (verySlowFor > 6 && setting === 'auto' && level !== 'low') {
        verySlowFor = -1e9; // once per session
        downgradeLive();
      }
    } else if (verySlowFor > 0) verySlowFor = 0;
  }
  const suggest = new Set();

  // Live downgrade to the low tier: flags that modules can apply at runtime switch over immediately
  // (post-processing, shadows, Lambert materials, light budget); geometry detail applies from the next load.
  function downgradeLive() {
    const lower = 'low';
    writeSaved({ autoCap: lower });
    const L = TIERS.low;
    for (const k of ['post', 'bloomScale', 'grade', 'shadows', 'shadowEvery', 'fill', 'accentLights', 'lanternLights', 'stationLights', 'lambert', 'hemiBoost', 'scale', 'minScale', 'maxScale']) tier[k] = L[k];
    level = lower;
    api.level = lower;
    api.downgradeSuggested = lower;
    api.reason = 'lowered automatically to keep it smooth';
    ema = 1 / 60; slowFor = fastFor = 0; warmup = 2;
    scale = -1; setScale(tier.scale);
    for (const fn of suggest) fn(lower);
  }

  const api = {
    level, tier, software, gpu: probe.gpu, setting, crashed: !!safeMode,
    reason: safeMode ? 'safe mode after a crash' : setting === 'auto' ? auto.reason : 'chosen in settings',
    /** Called when the GPU context is lost: next load starts in Safe mode. */
    markCrash() { writeSaved({ crashSafe: true }); },
    get scale() { return scale; },
    get fps() { return Math.round(1 / ema); },
    /** Drawing-buffer pixels per CSS pixel: device pixel ratio (capped per tier), then the tier's PIXEL BUDGET (a 4K
     *  desktop at 150 % scaling would otherwise shade 8+ million PBR pixels on High — console-style, render fewer
     *  and let the browser upscale), then the adaptive render scale on top. Re-read on every resize (monitor moves). */
    pixelRatio() {
      const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, tier.maxDpr);
      const budget = tier.maxPixels ? Math.sqrt(tier.maxPixels / (w * h)) : dpr;
      return Math.max(0.25, Math.min(dpr, budget) * scale);
    },
    monitor,
    onScaleChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    onDowngradeSuggested(fn) { suggest.add(fn); return () => suggest.delete(fn); },
    downgradeLive,
    downgradeSuggested: null,
    /** Persist a manual choice ('auto' | 'low' | 'medium' | 'high'); takes effect on reload. */
    choose(next) { writeSaved({ setting: next, autoCap: null, crashSafe: false }); },
    labels: Object.fromEntries([...LEVELS, 'safe', 'ultra'].map((l) => [l, TIERS[l].label])),
  };
  return api;
}
