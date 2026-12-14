// BEDROCK VAULT — motion toolbox (see .claude/skills/bedrock-polish). OWNER: lead.
// Frame-rate-independent smoothing, springs, easing, smooth 1D noise and trauma-based shake. Everything is
// allocation-free in use: state objects are created once ({ x, v }) and mutated.
//
//   smoothDamp(s, target, smoothTime, dt)  critically damped follow (no overshoot), s = { x, v }
//   spring(s, target, k, zeta, dt)         damped spring with overshoot (zeta < 1 = bouncy)
//   damp(current, target, lambda, dt)      exponential smoothing for scalars without velocity
//   ease.*                                  named easings t ∈ [0,1]
//   noise1(t)                               smooth value noise in [-1, 1] (256-entry table, wraps)
//   createTrauma({ decay, max })            { add(n), update(dt), shake(t, seed) → [-1..1]·trauma², value }

export const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Critically damped follow toward `target` (Game Programming Gems 4 "SmoothDamp"). Returns the new x. */
export function smoothDamp(s, target, smoothTime, dt) {
  dt = Math.min(dt, 1 / 30);
  const w = 2 / Math.max(1e-4, smoothTime), x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const d = s.x - target, t = (s.v + w * d) * dt;
  s.v = (s.v - w * t) * e;
  s.x = target + (d + t) * e;
  return s.x;
}

/** Damped spring (semi-implicit Euler, sub-stepped for stiffness). k ≈ 60–400, zeta 0.35 bouncy … 1 critical. */
export function spring(s, target, k, zeta, dt) {
  dt = Math.min(dt, 1 / 30);
  const c = 2 * Math.sqrt(k) * zeta;
  const n = k > 300 ? 3 : 1, h = dt / n;
  for (let i = 0; i < n; i++) { s.v += (-k * (s.x - target) - c * s.v) * h; s.x += s.v * h; }
  return s.x;
}

/** Exponential smoothing that behaves the same at any frame rate (use where no velocity is needed). */
export const damp = (current, target, lambda, dt) => target + (current - target) * Math.exp(-lambda * dt);

export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => t * (2 - t),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  smooth: (t) => t * t * (3 - 2 * t),
};

// smooth 1D value noise: 256 random values, cosine-interpolated, wraps every 256 units
const TABLE = new Float32Array(256);
{ let s = 1234567; for (let i = 0; i < 256; i++) { s = (s * 16807) % 2147483647; TABLE[i] = (s / 2147483647) * 2 - 1; } }
export function noise1(t) {
  const i = Math.floor(t), f = t - i;
  const a = TABLE[i & 255], b = TABLE[(i + 1) & 255];
  const u = f * f * (3 - 2 * f);
  return a + (b - a) * u;
}

/** Trauma-based shake (Eiserloh, GDC 2016): add trauma on events; shake amplitude = trauma². */
export function createTrauma({ decay = 1.4, max = 1 } = {}) {
  const T = {
    value: 0,
    add(n) { T.value = Math.min(max, T.value + n); },
    update(dt) { T.value = Math.max(0, T.value - decay * dt); },
    /** smooth shake sample for channel `seed` at time t, already scaled by trauma² */
    shake(t, seed = 0) { const s = T.value * T.value; return s === 0 ? 0 : s * noise1(t * 22 + seed * 37.1); },
  };
  return T;
}
