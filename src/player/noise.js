// BEDROCK VAULT — tiny deterministic noise + spring helpers for camera / viewmodel feel. OWNER: agent 1.
// Allocation-free; safe to call many times per frame.

/** Integer hash → [-1, 1]. */
export function hash1(n) {
  n = Math.imul(n ^ 0x27d4eb2d, 0x165667b1);
  n ^= n >>> 15;
  n = Math.imul(n, 0x85ebca6b);
  n ^= n >>> 13;
  return ((n >>> 0) / 4294967295) * 2 - 1;
}

/** Smooth 1D value noise in [-1, 1]. `seed` picks an independent channel. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10); // quintic fade
  const o = seed * 7919;
  const a = hash1(i + o), b = hash1(i + 1 + o);
  return a + (b - a) * u;
}

/** Frame-rate independent exponential approach factor. */
export function damp(rate, dt) { return 1 - Math.exp(-rate * dt); }

/**
 * Damped spring for a scalar (semi-implicit Euler, sub-stepped for stability).
 * s = { x, v }. Returns s.x.
 */
export function springStep(s, target, stiffness, damping, dt) {
  const steps = dt > 1 / 120 ? Math.ceil(dt * 120) : 1;
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const a = (target - s.x) * stiffness - s.v * damping;
    s.v += a * h;
    s.x += s.v * h;
  }
  return s.x;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const easeOutCubic = (t) => 1 - (1 - t) ** 3;
export const easeInCubic = (t) => t * t * t;
export const easeInQuad = (t) => t * t;
export const easeOutBack = (t, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
export const easeInOutSine = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
