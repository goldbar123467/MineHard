// BEDROCK VAULT — procedural card illustrations (canvas 2D). OWNER: agent 3 (cards & forge).
// One hand-composed illustration per card id, painted in a 100-unit-wide space (height = 100 * h / w).
// Used when the player has not dropped a picture into assets/cards/<id>.png.
//
//   paintCardArt(g, id, w, h)   paint the full-bleed art for card `id` into (0,0,w,h)
//   paintCardBack(g, w, h)      the vault-door card back
//   ART_THEMES[id].accent       the illustration's key light color

import { CARDS, RARITIES } from '../core/data.js';

const TAU = Math.PI * 2;

// --------------------------------------------------------------------------- color + rng utils
export function hexRgb(hex) {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
export function rgba(hex, a = 1) { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; }
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const lighten = (c, t) => mix(c, '#ffffff', t);
const darken = (c, t) => mix(c, '#000000', t);

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// --------------------------------------------------------------------------- drawing helpers (unit space)
function glow(P, color, blur) { P.g.shadowColor = color; P.g.shadowBlur = blur * P.U; }
function noGlow(P) { P.g.shadowColor = 'transparent'; P.g.shadowBlur = 0; }

function radial(g, x, y, r, color, a, inner = 0) {
  const gr = g.createRadialGradient(x, y, inner, x, y, r);
  gr.addColorStop(0, rgba(color, a));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }

/** Irregular rock polygon around (x, y). */
function rockShape(R, x, y, rx, ry, n = 9, jag = 0.22) {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + (R() - 0.5) * 0.4;
    const f = 1 - jag / 2 + R() * jag;
    pts.push([x + Math.cos(a) * rx * f, y + Math.sin(a) * ry * f]);
  }
  return pts;
}

function fillRock(P, pts, base = '#4a423a', light = '#857766') {
  const { g } = P;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, light); gr.addColorStop(0.45, base); gr.addColorStop(1, darken(base, 0.6));
  poly(g, pts); g.fillStyle = gr; g.fill();
  // facets
  const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const m = [cx + (P.R() - 0.5) * 6, cy + (P.R() - 0.5) * 6];
    poly(g, [a, b, m]);
    const t = P.R();
    g.fillStyle = t > 0.5 ? `rgba(255,235,210,${0.03 + t * 0.06})` : `rgba(0,0,0,${0.08 + t * 0.15})`;
    g.fill();
  }
  poly(g, pts);
  g.lineWidth = 0.6; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.stroke();
  // rim light on the upper edges
  g.save(); poly(g, pts); g.clip();
  g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,214,160,0.18)';
  g.beginPath();
  pts.forEach(([x, y], i) => { if (y < cy) { if (i) g.lineTo(x, y); else g.moveTo(x, y); } else g.moveTo(x, y); });
  g.stroke();
  g.restore();
}

/** Branching glowing crack from (x, y) in direction a. */
function crack(P, x, y, a, len, color, width = 1, depth = 0) {
  const { g, R } = P;
  const pts = [[x, y]];
  let cx = x, cy = y;
  const steps = 4 + (R() * 3 | 0);
  for (let i = 0; i < steps; i++) {
    a += (R() - 0.5) * 0.9;
    cx += Math.cos(a) * (len / steps); cy += Math.sin(a) * (len / steps);
    pts.push([cx, cy]);
  }
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  glow(P, color, 3 + width * 2);
  g.strokeStyle = color; g.lineWidth = width;
  g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
  noGlow(P);
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = width * 0.35;
  g.stroke();
  g.restore();
  if (depth < 2) {
    const n = 1 + (R() * 2 | 0);
    for (let i = 0; i < n; i++) {
      const p = pts[1 + (R() * (pts.length - 1) | 0)];
      crack(P, p[0], p[1], a + (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.6), len * 0.5, color, width * 0.6, depth + 1);
    }
  }
}

function star4(g, x, y, r, ri = r * 0.18, rot = 0) {
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = rot + (i / 4) * TAU - Math.PI / 2;
    const a2 = a + TAU / 8;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    g.quadraticCurveTo(x + Math.cos(a2) * ri, y + Math.sin(a2) * ri, x + Math.cos(a + TAU / 4) * r, y + Math.sin(a + TAU / 4) * r);
  }
  g.closePath();
}

function sparkle(P, x, y, r, color = '#ffffff', a = 1) {
  const { g } = P;
  g.save();
  g.globalAlpha *= a;
  glow(P, color, r * 1.6);
  star4(g, x, y, r, r * 0.16);
  g.fillStyle = lighten(color, 0.6); g.fill();
  noGlow(P);
  g.restore();
}

function steelGradient(g, y0, y1, tint = null) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  const t = (c) => (tint ? mix(c, tint, 0.18) : c);
  gr.addColorStop(0, t('#f6f9fc')); gr.addColorStop(0.28, t('#bcc5cd')); gr.addColorStop(0.55, t('#6b747c')); gr.addColorStop(0.8, t('#3a4046')); gr.addColorStop(1, t('#22262a'));
  return gr;
}

function goldGradient(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#fff3b8'); gr.addColorStop(0.25, '#ffd24d'); gr.addColorStop(0.55, '#c98a12'); gr.addColorStop(0.8, '#8a5806'); gr.addColorStop(1, '#ffdd70');
  return gr;
}

/** A pickaxe: head centered at (x, y), handle along local +y. */
function pickaxe(P, { x, y, angle = 0, scale = 1, handleLen = 60, heavy = false, hot = false, wrap = 'leather', alpha = 1, tint = null }) {
  const { g } = P;
  g.save();
  g.translate(x, y); g.rotate(angle); g.scale(scale, scale);
  g.globalAlpha *= alpha;
  const hw = heavy ? 3 : 2.5;
  // handle
  let gr = g.createLinearGradient(-hw, 0, hw, 0);
  gr.addColorStop(0, '#2e1a0b'); gr.addColorStop(0.35, '#94622f'); gr.addColorStop(0.62, '#6c4320'); gr.addColorStop(1, '#25150a');
  g.fillStyle = gr; roundRect(g, -hw, -2, hw * 2, handleLen, hw); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 0.5; g.stroke();
  g.strokeStyle = 'rgba(25,12,4,0.45)'; g.lineWidth = 0.3;
  for (let i = 0; i < 3; i++) {
    const gx = -hw + 1.2 + i * hw * 0.6;
    g.beginPath(); g.moveTo(gx, 5); g.bezierCurveTo(gx + 0.5, handleLen * 0.3, gx - 0.5, handleLen * 0.5, gx + 0.2, handleLen * 0.62); g.stroke();
  }
  // grip wrap
  const wy0 = handleLen * 0.6, wy1 = handleLen * 0.93;
  g.fillStyle = wrap === 'chalk' ? '#d9d4c8' : '#2c1d13';
  roundRect(g, -hw - 0.5, wy0, hw * 2 + 1, wy1 - wy0, 1); g.fill();
  g.strokeStyle = wrap === 'chalk' ? 'rgba(120,110,95,0.75)' : 'rgba(190,140,95,0.5)'; g.lineWidth = 0.55;
  for (let yy = wy0 + 1.6; yy < wy1 + 1; yy += 2.4) { g.beginPath(); g.moveTo(-hw - 0.5, yy); g.lineTo(hw + 0.5, yy - 1.8); g.stroke(); }
  // pommel
  g.fillStyle = steelGradient(g, handleLen - 3, handleLen + 1); roundRect(g, -hw - 0.8, handleLen - 3, hw * 2 + 1.6, 3.6, 1.2); g.fill();
  // head
  const uy = heavy ? -23 : -15, ly = heavy ? 4 : -3, tipX = heavy ? 31 : 33;
  g.beginPath();
  g.moveTo(-tipX, 9); g.quadraticCurveTo(0, uy, tipX, 9); g.quadraticCurveTo(0, ly, -tipX, 9); g.closePath();
  g.fillStyle = steelGradient(g, uy * 0.55, 9, tint); g.fill();
  g.lineWidth = 0.9; g.strokeStyle = '#121518'; g.stroke();
  // top-edge highlight
  g.beginPath(); g.moveTo(-tipX + 3, 6.4); g.quadraticCurveTo(0, uy + 2.2, tipX - 3, 6.4);
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.6; g.stroke();
  if (hot) {
    g.save();
    glow(P, '#ff7a1a', 6);
    g.beginPath(); g.moveTo(-tipX, 9); g.quadraticCurveTo(0, ly, tipX, 9);
    g.strokeStyle = '#ffb04a'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = '#fff1c4'; g.lineWidth = 0.5; g.stroke();
    noGlow(P);
    g.restore();
  }
  // collar
  const cw = heavy ? 7 : 5.2, ch = heavy ? 16 : 12;
  gr = g.createLinearGradient(-cw, 0, cw, 0);
  gr.addColorStop(0, '#1b1e21'); gr.addColorStop(0.45, '#7d868e'); gr.addColorStop(1, '#202428');
  g.fillStyle = gr; roundRect(g, -cw, -ch * 0.55, cw * 2, ch, 1.6); g.fill();
  g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.6; g.stroke();
  for (const ry of [-ch * 0.3, ch * 0.25]) {
    for (const rx of heavy ? [-cw * 0.55, cw * 0.55] : [0]) {
      g.beginPath(); g.arc(rx, ry, heavy ? 1.3 : 1, 0, TAU);
      g.fillStyle = '#c9d1d8'; g.fill(); g.strokeStyle = '#2a2e33'; g.lineWidth = 0.35; g.stroke();
    }
  }
  g.restore();
}

function gear(P, x, y, r, teeth, rot, colA, colB, { depth = r * 0.16, hole = r * 0.22, spokes = 5 } = {}) {
  const { g } = P;
  g.save();
  g.translate(x, y); g.rotate(rot);
  const step = TAU / teeth;
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const b = i * step;
    const P1 = (rr, a) => [Math.cos(a) * rr, Math.sin(a) * rr];
    const pts = [P1(r - depth, b), P1(r, b + step * 0.12), P1(r, b + step * 0.4), P1(r - depth, b + step * 0.52)];
    pts.forEach(([px, py], k) => (i === 0 && k === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
    g.arc(0, 0, r - depth, b + step * 0.52, b + step, false);
  }
  g.closePath();
  // spoke windows (even-odd cut)
  const inner = r * 0.62;
  for (let s = 0; s < spokes; s++) {
    const a0 = (s / spokes) * TAU + 0.18, a1 = ((s + 1) / spokes) * TAU - 0.18;
    g.moveTo(Math.cos(a0) * hole * 1.6, Math.sin(a0) * hole * 1.6);
    g.arc(0, 0, inner, a0, a1, false);
    g.arc(0, 0, hole * 1.6, a1, a0, true);
    g.closePath();
  }
  g.moveTo(hole, 0); g.arc(0, 0, hole, 0, TAU, true);
  const gr = g.createLinearGradient(-r, -r, r, r);
  gr.addColorStop(0, lighten(colA, 0.35)); gr.addColorStop(0.45, colA); gr.addColorStop(1, colB);
  g.fillStyle = gr; g.fill('evenodd');
  g.lineWidth = 0.7; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke();
  // rim bevel
  g.beginPath(); g.arc(0, 0, r - depth - 1.2, 0, TAU); g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 0.8; g.stroke();
  g.beginPath(); g.arc(0, 0, hole * 1.6, 0, TAU); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.8; g.stroke();
  g.restore();
}

function crystal(P, x, y, len, wid, angle, color) {
  const { g } = P;
  g.save();
  g.translate(x, y); g.rotate(angle);
  const sh = -len + wid * 1.4;
  glow(P, color, 5);
  poly(g, [[0, -len], [-wid, sh], [-wid, 0], [0, wid * 0.45]]);
  g.fillStyle = darken(color, 0.35); g.fill();
  noGlow(P);
  poly(g, [[0, -len], [wid, sh], [wid, 0], [0, wid * 0.45]]);
  const gr = g.createLinearGradient(0, -len, wid, 0);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, lighten(color, 0.45)); gr.addColorStop(1, color);
  g.fillStyle = gr; g.fill();
  poly(g, [[0, -len], [-wid, sh], [0, sh + wid * 0.5], [wid, sh]]);
  g.fillStyle = rgba('#ffffff', 0.35); g.fill();
  g.beginPath(); g.moveTo(0, -len); g.lineTo(0, wid * 0.45);
  g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 0.35; g.stroke();
  poly(g, [[0, -len], [-wid, sh], [-wid, 0], [0, wid * 0.45], [wid, 0], [wid, sh]]);
  g.strokeStyle = rgba(darken(color, 0.6), 0.9); g.lineWidth = 0.4; g.stroke();
  g.restore();
}

function bolt(P, x1, y1, x2, y2, color, width = 1.2, segs = 7, jit = 4) {
  const { g, R } = P;
  const pts = [[x1, y1]];
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  for (let i = 1; i < segs; i++) {
    const t = i / segs, o = (R() - 0.5) * 2 * jit * (1 - Math.abs(t - 0.5));
    pts.push([x1 + dx * t + nx * o, y1 + dy * t + ny * o]);
  }
  pts.push([x2, y2]);
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  glow(P, color, 6);
  g.strokeStyle = color; g.lineWidth = width * 2;
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  noGlow(P);
  g.strokeStyle = '#ffffff'; g.lineWidth = width * 0.6; g.stroke();
  g.restore();
}

function coin(P, x, y, r, tilt = 0.45) {
  const { g } = P;
  const ry = r * tilt;
  g.save();
  g.beginPath(); g.ellipse(x, y + 1.1, r, ry, 0, 0, TAU); g.fillStyle = '#6b4304'; g.fill();
  g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fillStyle = goldGradient(g, x - r, y - ry, x + r, y + ry); g.fill();
  g.lineWidth = 0.4; g.strokeStyle = '#5a3a05'; g.stroke();
  g.beginPath(); g.ellipse(x, y, r * 0.72, ry * 0.72, 0, 0, TAU); g.strokeStyle = 'rgba(120,70,0,0.7)'; g.lineWidth = 0.45; g.stroke();
  g.beginPath(); g.ellipse(x - r * 0.25, y - ry * 0.3, r * 0.3, ry * 0.25, 0, 0, TAU); g.fillStyle = 'rgba(255,255,230,0.45)'; g.fill();
  g.restore();
}

function nugget(P, x, y, r) {
  const { g, R } = P;
  const pts = rockShape(R, x, y, r, r * 0.75, 8, 0.45);
  poly(g, pts);
  g.fillStyle = goldGradient(g, x - r, y - r, x + r, y + r); g.fill();
  g.strokeStyle = '#5c3a05'; g.lineWidth = 0.4; g.stroke();
  g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.25, 0, TAU); g.fillStyle = 'rgba(255,255,220,0.55)'; g.fill();
}

// --------------------------------------------------------------------------- backdrop + finish
function backdrop(P, th) {
  const { g, R, H } = P;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, th.sky || '#1d1712'); gr.addColorStop(0.5, '#100d0a'); gr.addColorStop(1, '#070605');
  g.fillStyle = gr; g.fillRect(0, 0, 100, H);
  // cavern wall facets
  for (let i = 0; i < 34; i++) {
    const pts = rockShape(R, R() * 110 - 5, R() * H, 8 + R() * 16, 7 + R() * 12, 6, 0.5);
    poly(g, pts);
    const t = R();
    g.fillStyle = `rgba(${(58 + t * 34) | 0},${(50 + t * 26) | 0},${(43 + t * 20) | 0},${0.12 + R() * 0.16})`;
    g.fill();
    g.strokeStyle = `rgba(255,205,150,${0.025 + R() * 0.05})`; g.lineWidth = 0.4; g.stroke();
  }
  // strata lines
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 0.5;
  for (let i = 0; i < 7; i++) {
    let y = 8 + i * (H / 7) + R() * 6;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 100; x += 6) { y += (R() - 0.5) * 2.4; g.lineTo(x, y); }
    g.stroke();
  }
  // key light behind the emblem
  radial(g, P.cx, P.cy, 62, th.accent, 0.42);
  radial(g, P.cx, P.cy, 30, lighten(th.accent, 0.35), 0.32);
  // light shafts from above
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const x = 18 + R() * 64, w = 3 + R() * 7, lean = (x - 50) * 0.5;
    const lg = g.createLinearGradient(0, 0, 0, H * 0.75);
    lg.addColorStop(0, rgba(th.accent, 0.09)); lg.addColorStop(1, rgba(th.accent, 0));
    g.fillStyle = lg;
    poly(g, [[x - w / 2, 0], [x + w / 2, 0], [x + w * 2 + lean, H * 0.75], [x - w * 2 + lean, H * 0.75]]);
    g.fill();
  }
  g.restore();
}

function finish(P, th) {
  const { g, R, H } = P;
  // floating motes / embers
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const x = R() * 100, y = R() * H * 0.85, r = 0.15 + R() * 0.55;
    const c = R() < 0.6 ? th.accent : '#ffcf8a';
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    g.fillStyle = rgba(lighten(c, 0.3), 0.25 + R() * 0.6);
    glow(P, c, 2);
    g.fill();
  }
  noGlow(P);
  g.restore();
  // vignette
  const v = g.createRadialGradient(50, P.cy, 18, 50, P.cy, 100);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.7, 'rgba(0,0,0,0.35)'); v.addColorStop(1, 'rgba(0,0,0,0.8)');
  g.fillStyle = v; g.fillRect(0, 0, 100, H);
  // film grain
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
    g.fillRect(R() * 100, R() * H, 0.35, 0.35);
  }
}

function ledge(P, y, color = '#3b342d') {
  const { R, H } = P;
  const pts = [[-5, H + 5], [-5, y + 4]];
  for (let x = -5; x <= 105; x += 7) pts.push([x, y + (R() - 0.5) * 5]);
  pts.push([105, H + 5]);
  fillRock(P, pts, color, lighten(color, 0.3));
}

// --------------------------------------------------------------------------- per-card illustrations
export const ART_THEMES = {
  heavy_head: {
    accent: '#ff8a2a', sky: '#21150c',
    paint(P) {
      const { g, R } = P;
      ledge(P, 70, '#3d352d');
      // impact crater + cracks under the tip
      radial(g, 76, 66, 16, '#ff7a1a', 0.55);
      for (let i = 0; i < 6; i++) crack(P, 76, 66, -Math.PI + (i / 5) * Math.PI * 1.1 + (R() - 0.5) * 0.3, 10 + R() * 10, '#ff9a3c', 0.9);
      // swing arcs
      g.save(); g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.arc(30, 80, 46 + i * 5, -1.45, -0.55);
        g.strokeStyle = `rgba(255,236,210,${0.22 - i * 0.06})`; g.lineWidth = 1.6 - i * 0.4; g.stroke();
      }
      g.restore();
      pickaxe(P, { x: 52, y: 42, angle: 0.62, scale: 1.02, handleLen: 58, heavy: true, hot: true });
      // sparks
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI * (0.1 + R() * 0.85), l = 3 + R() * 12, d = 2 + R() * 6;
        const sx = 76 + Math.cos(a) * d, sy = 65 + Math.sin(a) * d;
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l);
        g.strokeStyle = R() < 0.5 ? '#ffd27a' : '#ff8a2a'; g.lineWidth = 0.3 + R() * 0.5; glow(P, '#ff8a2a', 3); g.stroke();
      }
      noGlow(P); g.restore();
      // flying chips
      for (let i = 0; i < 7; i++) fillRock(P, rockShape(R, 62 + R() * 30, 46 + R() * 16, 1 + R() * 1.6, 0.8 + R() * 1.2, 5, 0.6), '#4f463c', '#9d8a73');
    },
  },
  fault_finder: {
    accent: '#3fa7ff', sky: '#0f1622',
    paint(P) {
      const { g, R } = P;
      ledge(P, 78, '#2e3136');
      const pts = rockShape(R, 50, 50, 36, 31, 11, 0.2);
      fillRock(P, pts, '#4c525a', '#8a929c');
      g.save(); poly(g, pts); g.clip();
      // fault network
      for (let i = 0; i < 5; i++) crack(P, 58, 46, (i / 5) * TAU + R() * 0.5, 20 + R() * 14, '#5cc8ff', 1.05);
      g.restore();
      // weak spot reticle
      const x = 58, y = 46;
      radial(g, x, y, 15, '#7fd4ff', 0.75);
      g.save();
      glow(P, '#5cc8ff', 5);
      g.strokeStyle = '#bfeaff';
      for (const [r, w, a] of [[4.2, 1.2, 1], [8.5, 0.8, 0.85], [13, 0.6, 0.6]]) {
        g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      }
      g.globalAlpha = 1;
      g.setLineDash([2.2, 2.2]); g.lineWidth = 0.6;
      g.beginPath(); g.arc(x, y, 17.5, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.lineWidth = 0.9;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.PI / 4;
        g.beginPath(); g.moveTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); g.lineTo(x + Math.cos(a) * 21, y + Math.sin(a) * 21); g.stroke();
      }
      g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fillStyle = '#ffffff'; g.fill();
      noGlow(P);
      g.restore();
      for (let i = 0; i < 5; i++) sparkle(P, 20 + R() * 60, 22 + R() * 50, 0.8 + R() * 1.3, '#7fd4ff', 0.8);
    },
  },
  echo_strike: {
    accent: '#36e0ff', sky: '#0c1a1e',
    paint(P) {
      const { g, R } = P;
      ledge(P, 72, '#30393b');
      const x = 50, y = 71;
      // sound-wave ripples
      g.save(); g.lineCap = 'round';
      glow(P, '#36e0ff', 4);
      for (let i = 0; i < 6; i++) {
        const r = 8 + i * 8;
        g.beginPath(); g.arc(x, y, r, Math.PI * 1.08, Math.PI * 1.92);
        g.strokeStyle = rgba('#9ff3ff', 0.85 - i * 0.13); g.lineWidth = 1.6 - i * 0.18; g.stroke();
      }
      noGlow(P);
      for (let i = 0; i < 4; i++) {
        g.beginPath(); g.ellipse(x, y + 1, 10 + i * 9, 2 + i * 1.6, 0, 0, TAU);
        g.strokeStyle = rgba('#36e0ff', 0.5 - i * 0.11); g.lineWidth = 0.7; g.stroke();
      }
      g.restore();
      radial(g, x, y, 12, '#bff8ff', 0.8);
      // the echo (ghost) and the strike
      pickaxe(P, { x: 66, y: 36, angle: -0.62, scale: 0.86, handleLen: 54, alpha: 0.38, tint: '#36e0ff' });
      pickaxe(P, { x: 33, y: 37, angle: 0.62, scale: 0.86, handleLen: 54 });
      // ghost glow outline
      radial(g, 66, 36, 18, '#36e0ff', 0.25);
      for (let i = 0; i < 6; i++) sparkle(P, 25 + R() * 50, 40 + R() * 26, 0.6 + R(), '#9ff3ff', 0.9);
    },
  },
  overclock: {
    accent: '#ff5232', sky: '#1f100c',
    paint(P) {
      const { g, R } = P;
      ledge(P, 80, '#3a2f2a');
      gear(P, 37, 46, 25, 14, 0.12, '#c9902f', '#5c3a0d', { spokes: 5 });
      gear(P, 70, 28, 15, 10, 0.35, '#9aa4ad', '#2f353b', { spokes: 4 });
      // steam
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) radial(g, 78 + R() * 16, 50 - i * 5 + R() * 4, 5 + i * 1.2, '#ffffff', 0.08);
      g.restore();
      // pipe
      g.fillStyle = steelGradient(g, 58, 66); roundRect(g, 62, 58, 38, 7, 2); g.fill();
      radial(g, 70, 62, 9, '#ff5232', 0.45);
      // gauge
      const x = 60, y = 61, r = 14;
      radial(g, x, y, 26, '#ff3a1a', 0.5);
      g.beginPath(); g.arc(x, y, r + 2.2, 0, TAU); g.fillStyle = goldGradient(g, x - r, y - r, x + r, y + r); g.fill();
      g.beginPath(); g.arc(x, y, r, 0, TAU);
      const face = g.createRadialGradient(x - 3, y - 4, 1, x, y, r); face.addColorStop(0, '#fff6e6'); face.addColorStop(1, '#cdbf9f');
      g.fillStyle = face; g.fill();
      // red zone
      g.beginPath(); g.arc(x, y, r * 0.78, -0.35, 0.75); g.strokeStyle = '#e8321a'; g.lineWidth = 3; g.stroke();
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
        g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); g.lineTo(x + Math.cos(a) * r * (i % 5 ? 0.8 : 0.7), y + Math.sin(a) * r * (i % 5 ? 0.8 : 0.7));
        g.strokeStyle = '#2a2018'; g.lineWidth = i % 5 ? 0.4 : 0.8; g.stroke();
      }
      // needle pinned in the red
      const na = 0.55;
      g.save(); glow(P, '#ff3a1a', 3);
      g.beginPath(); g.moveTo(x - Math.cos(na) * 2.5, y - Math.sin(na) * 2.5); g.lineTo(x + Math.cos(na) * r * 0.88, y + Math.sin(na) * r * 0.88);
      g.strokeStyle = '#c4140a'; g.lineWidth = 1.1; g.lineCap = 'round'; g.stroke();
      noGlow(P); g.restore();
      g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fillStyle = '#1b1612'; g.fill();
      // glass glint
      g.beginPath(); g.ellipse(x - 5, y - 6, 6, 2.6, -0.6, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill();
      for (let i = 0; i < 10; i++) sparkle(P, 40 + R() * 40, 40 + R() * 36, 0.5 + R() * 0.8, '#ff9a5a', 0.9);
    },
  },
  quick_grip: {
    accent: '#ffcf5a', sky: '#1e1810',
    paint(P) {
      const { g, R } = P;
      ledge(P, 80, '#3b342c');
      // swing trail
      g.save();
      for (let i = 0; i < 14; i++) {
        g.beginPath(); g.arc(46, 86, 40 + i * 1.1, -2.6, -0.45);
        g.strokeStyle = rgba('#fff2cf', 0.05 + (i / 14) * 0.07); g.lineWidth = 1.2; g.stroke();
      }
      g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = -2.4 + i * 0.32, r0 = 30 + R() * 6;
        g.beginPath(); g.moveTo(46 + Math.cos(a) * r0, 86 + Math.sin(a) * r0); g.lineTo(46 + Math.cos(a) * (r0 + 20), 86 + Math.sin(a) * (r0 + 20));
        g.strokeStyle = 'rgba(255,240,210,0.12)'; g.lineWidth = 0.6; g.stroke();
      }
      g.restore();
      // after-images along the arc
      for (const [a, al] of [[-1.15, 0.12], [-0.72, 0.22], [-0.3, 0.38]]) {
        pickaxe(P, { x: 46 + Math.cos(a - Math.PI / 2) * 46, y: 86 + Math.sin(a - Math.PI / 2) * 46, angle: a, scale: 0.8, handleLen: 54, wrap: 'chalk', alpha: al });
      }
      pickaxe(P, { x: 68, y: 46, angle: 0.25, scale: 0.86, handleLen: 54, wrap: 'chalk' });
      // chalk puff around the grip
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 20; i++) radial(g, 57 + R() * 14, 78 + R() * 12, 2 + R() * 5, '#ffffff', 0.09);
      g.restore();
      for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(50 + R() * 26, 70 + R() * 22, 0.2 + R() * 0.5, 0, TAU); g.fillStyle = `rgba(255,255,255,${0.25 + R() * 0.5})`; g.fill(); }
      sparkle(P, 88, 30, 2.4, '#ffe9a8');
    },
  },
  prospector: {
    accent: '#5ccaff', sky: '#0e161c',
    paint(P) {
      const { g, R } = P;
      ledge(P, 76, '#33302c');
      // pan back rim
      const x = 50, y = 68;
      g.beginPath(); g.ellipse(x, y, 32, 10, 0, Math.PI, TAU); g.fillStyle = '#5a3312'; g.fill();
      // crystals rising from the pan
      const cr = [[-16, 4, 20, 3.2, -0.5], [-6, 2, 30, 4.2, -0.15], [6, 3, 36, 5, 0.08], [16, 4, 24, 3.6, 0.42], [-24, 6, 13, 2.4, -0.9], [24, 6, 14, 2.6, 0.95], [0, 6, 16, 3, -0.4]];
      for (const [dx, dy, len, wid, a] of cr) crystal(P, x + dx, y + dy - 2, len, wid, a, '#47b6ff');
      radial(g, x, y - 16, 26, '#7fd4ff', 0.35);
      // pan front
      g.beginPath(); g.ellipse(x, y, 32, 10, 0, 0, Math.PI);
      g.lineTo(x - 32, y);
      const pg = g.createLinearGradient(0, y - 10, 0, y + 12); pg.addColorStop(0, '#e59a5a'); pg.addColorStop(0.5, '#a8602a'); pg.addColorStop(1, '#4a250b');
      g.fillStyle = pg; g.fill();
      g.beginPath(); g.ellipse(x, y, 32, 10, 0, 0, TAU); g.strokeStyle = '#ffcf9a'; g.lineWidth = 0.9; g.stroke();
      g.beginPath(); g.ellipse(x, y + 2, 26, 7, 0, 0.15, Math.PI - 0.15); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.6; g.stroke();
      // loose shards on the ground
      for (let i = 0; i < 6; i++) crystal(P, 14 + R() * 72, 80 + R() * 4, 4 + R() * 4, 1 + R() * 0.8, (R() - 0.5) * 2.4, '#47b6ff');
      for (let i = 0; i < 9; i++) sparkle(P, 20 + R() * 60, 22 + R() * 40, 0.8 + R() * 1.6, '#bfeaff', 0.95);
    },
  },
  lucky_strike: {
    accent: '#ffd25e', sky: '#1c170c',
    paint(P) {
      const { g, R } = P;
      ledge(P, 82, '#3a332a');
      // cracked rock with gold pouring out
      const rp = rockShape(R, 50, 74, 26, 11, 9, 0.25);
      fillRock(P, rp, '#4a4239', '#8f7f69');
      g.save(); poly(g, rp); g.clip();
      for (let i = 0; i < 4; i++) crack(P, 50, 70, -Math.PI / 2 + (i - 1.5) * 0.6, 12, '#ffd25e', 1);
      g.restore();
      // horseshoe (open end up — keeps the luck in)
      g.save();
      g.lineCap = 'butt';
      g.beginPath(); g.arc(50, 40, 24, 0.12 * Math.PI, 0.88 * Math.PI, true);
      g.strokeStyle = '#2c2006'; g.lineWidth = 9.5; g.stroke();
      g.strokeStyle = goldGradient(g, 26, 16, 74, 64); g.lineWidth = 8; g.stroke();
      g.beginPath(); g.arc(50, 40, 27, 0.14 * Math.PI, 0.86 * Math.PI, true); g.strokeStyle = 'rgba(255,255,220,0.45)'; g.lineWidth = 0.6; g.stroke();
      for (let i = 0; i < 7; i++) {
        const a = 0.2 * Math.PI - (i / 6) * 1.4 * Math.PI;
        g.beginPath(); g.arc(50 + Math.cos(a) * 24, 40 + Math.sin(a) * 24, 0.9, 0, TAU); g.fillStyle = '#3d2a05'; g.fill();
      }
      g.restore();
      // crit burst
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + R() * 0.1, l = i % 2 ? 22 : 34;
        g.beginPath(); g.moveTo(50, 44);
        g.lineTo(50 + Math.cos(a - 0.04) * l, 44 + Math.sin(a - 0.04) * l); g.lineTo(50 + Math.cos(a + 0.04) * l, 44 + Math.sin(a + 0.04) * l);
        g.closePath(); g.fillStyle = rgba('#ffe08a', 0.22); g.fill();
      }
      g.restore();
      radial(g, 50, 44, 20, '#fff2b0', 0.7);
      sparkle(P, 50, 44, 15, '#fff2b0');
      sparkle(P, 50, 44, 7, '#ffffff');
      for (let i = 0; i < 9; i++) sparkle(P, 18 + R() * 64, 18 + R() * 52, 0.8 + R() * 2.2, '#ffe08a', 0.95);
    },
  },
  foreman: {
    accent: '#ffb02e', sky: '#1b140b',
    paint(P) {
      const { g, R } = P;
      gear(P, 66, 30, 26, 16, 0.2, '#3a3026', '#18130e', { spokes: 6 });
      ledge(P, 70, '#3b332b');
      // piston in the lamp beam
      g.fillStyle = steelGradient(g, 50, 76); roundRect(g, 80, 50, 12, 22, 1.5); g.fill();
      g.fillStyle = '#2a2e33'; roundRect(g, 83.5, 40, 5, 12, 1); g.fill();
      g.fillStyle = '#6b737b'; roundRect(g, 78, 70, 16, 4, 1); g.fill();
      // lamp beam
      g.save(); g.globalCompositeOperation = 'lighter';
      const bg = g.createLinearGradient(44, 44, 96, 72); bg.addColorStop(0, rgba('#ffe2a0', 0.55)); bg.addColorStop(1, rgba('#ffb02e', 0));
      g.fillStyle = bg;
      poly(g, [[44, 42], [104, 34], [104, 92]]); g.fill();
      g.restore();
      // helmet
      const x = 40, y = 58;
      g.beginPath(); g.ellipse(x, y + 1, 32, 6, 0, 0, TAU); g.fillStyle = '#7a5208'; g.fill();
      const hg = g.createLinearGradient(x - 22, y - 24, x + 22, y);
      hg.addColorStop(0, '#fff0a8'); hg.addColorStop(0.35, '#ffcc33'); hg.addColorStop(0.75, '#c78a0c'); hg.addColorStop(1, '#6e4703');
      g.beginPath(); g.ellipse(x, y, 23, 24, 0, Math.PI, TAU); g.closePath(); g.fillStyle = hg; g.fill();
      g.strokeStyle = '#4a3002'; g.lineWidth = 0.6; g.stroke();
      g.beginPath(); g.ellipse(x, y - 0.5, 31, 5, 0, 0, TAU);
      const brim = g.createLinearGradient(0, y - 5, 0, y + 5); brim.addColorStop(0, '#ffd75a'); brim.addColorStop(1, '#8a5c05');
      g.fillStyle = brim; g.fill(); g.strokeStyle = '#4a3002'; g.stroke();
      // ridge
      g.beginPath(); g.ellipse(x, y - 1, 4, 25, 0, Math.PI, TAU); g.fillStyle = 'rgba(255,250,210,0.35)'; g.fill();
      // lamp
      g.fillStyle = '#2b2b2b'; roundRect(g, x + 7, y - 19, 9, 8, 2); g.fill();
      radial(g, x + 13, y - 15, 10, '#fff3c4', 0.9);
      g.beginPath(); g.arc(x + 13, y - 15, 3, 0, TAU); g.fillStyle = '#fffbe8'; g.fill();
      for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(56 + R() * 40, 40 + R() * 30, 0.2 + R() * 0.4, 0, TAU); g.fillStyle = 'rgba(255,240,200,0.6)'; g.fill(); }
    },
  },
  motherlode: {
    accent: '#ffc21a', sky: '#1d1509',
    paint(P) {
      const { g, R } = P;
      // gold veins in the wall
      for (let i = 0; i < 5; i++) crack(P, R() * 100, 10 + R() * 50, R() * TAU, 22 + R() * 18, '#ffc93a', 0.8);
      ledge(P, 76, '#3a3126');
      radial(g, 50, 70, 34, '#ffb01a', 0.5);
      // heap of coins and nuggets
      const items = [];
      for (let i = 0; i < 26; i++) {
        const t = R();
        const x = 50 + (R() - 0.5) * 60 * (1 - t * 0.6), y = 78 - t * 16 + R() * 4;
        items.push([x, y, R() < 0.55 ? 'coin' : 'nugget', 2.4 + R() * 2.6]);
      }
      items.sort((a, b) => a[1] - b[1]);
      for (const [x, y, k, r] of items) (k === 'coin' ? coin(P, x, y, r) : nugget(P, x, y, r * 0.8));
      // crown
      const cx = 50, cy = 36;
      radial(g, cx, cy, 26, '#ffe27a', 0.55);
      g.save();
      glow(P, '#ffc21a', 6);
      poly(g, [[cx - 19, cy + 10], [cx - 21, cy - 10], [cx - 10, cy - 1], [cx, cy - 16], [cx + 10, cy - 1], [cx + 21, cy - 10], [cx + 19, cy + 10]]);
      g.fillStyle = goldGradient(g, cx - 20, cy - 16, cx + 20, cy + 10); g.fill();
      noGlow(P);
      g.strokeStyle = '#6b4304'; g.lineWidth = 0.6; g.stroke();
      g.fillStyle = goldGradient(g, cx - 20, cy + 8, cx + 20, cy + 14); roundRect(g, cx - 20, cy + 7, 40, 6, 1.5); g.fill(); g.stroke();
      for (const [jx, jy, c, r] of [[cx, cy + 10, '#c061ff', 2.2], [cx - 11, cy + 10, '#ff3b5c', 1.5], [cx + 11, cy + 10, '#3fa7ff', 1.5], [cx, cy - 16, '#ffffff', 1.6], [cx - 21, cy - 10, '#ffffff', 1.2], [cx + 21, cy - 10, '#ffffff', 1.2]]) {
        glow(P, c, 3); g.beginPath(); g.arc(jx, jy, r, 0, TAU); g.fillStyle = c; g.fill(); noGlow(P);
        g.beginPath(); g.arc(jx - r * 0.3, jy - r * 0.3, r * 0.35, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill();
      }
      g.restore();
      for (let i = 0; i < 12; i++) sparkle(P, 14 + R() * 72, 16 + R() * 62, 0.7 + R() * 1.8, '#ffe9a0', 0.95);
    },
  },
  shockwave: {
    accent: '#b45cff', sky: '#150d20',
    paint(P) {
      const { g, R } = P;
      ledge(P, 70, '#2f2a36');
      const x = 50, y = 68;
      // shock rings on the floor
      g.save();
      for (let i = 0; i < 5; i++) {
        glow(P, '#c061ff', 5);
        g.beginPath(); g.ellipse(x, y, 10 + i * 10, 2.6 + i * 2.6, 0, 0, TAU);
        g.strokeStyle = rgba(i < 2 ? '#f2d6ff' : '#c061ff', 0.95 - i * 0.16); g.lineWidth = 1.6 - i * 0.2; g.stroke();
      }
      noGlow(P);
      g.restore();
      // bolts
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + (i / 6) * Math.PI + (R() - 0.5) * 0.3, l = 26 + R() * 18;
        bolt(P, x, y - 2, x + Math.cos(a) * l * 1.2, y + Math.sin(a) * l, '#c061ff', 0.7 + R() * 0.5, 6, 5);
      }
      radial(g, x, y - 2, 22, '#f0d0ff', 0.85);
      radial(g, x, y - 2, 8, '#ffffff', 1);
      // sledge striking down
      g.save();
      g.translate(x, y - 12);
      const hg = g.createLinearGradient(-14, 0, 14, 0); hg.addColorStop(0, '#2c3036'); hg.addColorStop(0.4, '#c2cbd3'); hg.addColorStop(1, '#30353b');
      g.fillStyle = '#6c4320'; roundRect(g, -2.4, -46, 4.8, 36, 2); g.fill();
      g.fillStyle = hg; roundRect(g, -13, -14, 26, 13, 2); g.fill();
      g.strokeStyle = '#0e1013'; g.lineWidth = 0.7; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-12, -13, 24, 1.2);
      g.restore();
      // debris
      for (let i = 0; i < 12; i++) {
        const a = -Math.PI * (0.05 + R() * 0.9), d = 14 + R() * 28;
        fillRock(P, rockShape(R, x + Math.cos(a) * d * 1.3, y - 4 + Math.sin(a) * d, 1 + R() * 2, 0.8 + R() * 1.6, 5, 0.6), '#3b3542', '#8a7aa0');
      }
    },
  },
  heart_of_vault: {
    accent: '#ff5fd2', sky: '#1a0d1c',
    paint(P) {
      const { g, R } = P;
      const x = 50, y = 48;
      // radiant rays (gold)
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU, l = i % 2 ? 46 : 60;
        g.beginPath(); g.moveTo(x, y);
        g.lineTo(x + Math.cos(a - 0.05) * l, y + Math.sin(a - 0.05) * l); g.lineTo(x + Math.cos(a + 0.05) * l, y + Math.sin(a + 0.05) * l);
        g.closePath();
        const rg = g.createRadialGradient(x, y, 0, x, y, l); rg.addColorStop(0, rgba('#ffd36b', 0.35)); rg.addColorStop(1, rgba('#ffb52e', 0));
        g.fillStyle = rg; g.fill();
      }
      g.restore();
      ledge(P, 84, '#2e2433');
      // runic ring
      g.save();
      glow(P, '#ffb52e', 4);
      g.strokeStyle = '#ffd36b'; g.lineWidth = 0.9;
      g.beginPath(); g.arc(x, y, 31, 0, TAU); g.stroke();
      g.lineWidth = 0.5; g.beginPath(); g.arc(x, y, 27.5, 0, TAU); g.stroke();
      noGlow(P);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        g.save(); g.translate(x + Math.cos(a) * 29.2, y + Math.sin(a) * 29.2); g.rotate(a + Math.PI / 2);
        g.fillStyle = '#ffe3a0';
        if (i % 3 === 0) { poly(g, [[0, -1.6], [1, 0], [0, 1.6], [-1, 0]]); g.fill(); }
        else { g.fillRect(-0.25, -1, 0.5, 2); if (i % 3 === 1) g.fillRect(-0.9, -0.25, 1.8, 0.5); }
        g.restore();
      }
      g.restore();
      // the gem
      radial(g, x, y, 30, '#ff5fd2', 0.75);
      const W = 19, top = y - 20, crown = y - 10, bot = y + 25, tw = 10;
      const facets = [
        [[x - tw, top], [x + tw, top], [x, crown + 2]],
        [[x - tw, top], [x - W, crown], [x, crown + 2]],
        [[x + tw, top], [x + W, crown], [x, crown + 2]],
        [[x - W, crown], [x - W * 0.45, crown], [x, bot]],
        [[x - W * 0.45, crown], [x, crown + 2], [x, bot]],
        [[x, crown + 2], [x + W * 0.45, crown], [x, bot]],
        [[x + W * 0.45, crown], [x + W, crown], [x, bot]],
        [[x - W, crown], [x, crown + 2], [x - W * 0.45, crown]],
        [[x + W, crown], [x, crown + 2], [x + W * 0.45, crown]],
      ];
      const shades = [0.55, 0.25, 0.4, -0.35, 0.05, 0.3, -0.2, 0.15, 0.45];
      g.save(); glow(P, '#ff5fd2', 10);
      poly(g, [[x - tw, top], [x + tw, top], [x + W, crown], [x, bot], [x - W, crown]]); g.fillStyle = '#c0309a'; g.fill();
      noGlow(P); g.restore();
      facets.forEach((f, i) => {
        poly(g, f);
        const s = shades[i];
        g.fillStyle = s >= 0 ? mix('#e04cc0', '#ffe6fb', s) : mix('#e04cc0', '#3a0a35', -s);
        g.fill();
        g.strokeStyle = 'rgba(255,230,250,0.55)'; g.lineWidth = 0.35; g.stroke();
      });
      radial(g, x, crown + 4, 10, '#ffffff', 0.55);
      poly(g, [[x - tw, top], [x + tw, top], [x + W, crown], [x, bot], [x - W, crown]]);
      g.strokeStyle = goldGradient(g, x - W, top, x + W, bot); g.lineWidth = 1.2; g.stroke();
      sparkle(P, x - 6, top + 3, 5, '#ffffff');
      // orbiting shards
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.4, d = 36 + R() * 4;
        crystal(P, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + 3, 5 + R() * 3, 1.3, a + Math.PI / 2, '#ff7ae0');
      }
      for (let i = 0; i < 10; i++) sparkle(P, 12 + R() * 76, 12 + R() * 66, 0.7 + R() * 1.8, i % 2 ? '#ffd36b' : '#ffb0ee', 0.95);
    },
  },
};

/** Placeholder for cards that have no hand-made illustration yet (the 100-card set: drop a picture into
 *  assets/cards/<id>.webp to replace it): a rarity-coloured medallion with the card's glyph on a rock ledge. */
const FALLBACK = {
  accent: '#ffb347',
  paint(P, id) {
    const { g, R, cx, cy } = P;
    const def = CARDS[id];
    const c = P.rc;
    ledge(P, cy + 24);
    // rays
    g.save();
    g.globalCompositeOperation = 'lighter';
    const n = 10 + Math.floor(R() * 6), a0 = R() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU, w = 0.05 + R() * 0.06, len = 30 + R() * 16;
      g.beginPath(); g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a - w) * len, cy + Math.sin(a - w) * len);
      g.lineTo(cx + Math.cos(a + w) * len, cy + Math.sin(a + w) * len);
      g.closePath();
      const lg = g.createRadialGradient(cx, cy, 4, cx, cy, len);
      lg.addColorStop(0, rgba(lighten(c, 0.3), 0.32)); lg.addColorStop(1, rgba(c, 0));
      g.fillStyle = lg; g.fill();
    }
    g.restore();
    radial(g, cx, cy, 32, c, 0.5);
    // medallion
    g.beginPath(); g.arc(cx, cy, 18, 0, TAU);
    const mg = g.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, 18);
    mg.addColorStop(0, darken(c, 0.35)); mg.addColorStop(1, darken(c, 0.82));
    g.fillStyle = mg; g.fill();
    g.save(); glow(P, c, 5);
    g.lineWidth = 1.3; g.strokeStyle = rgba(lighten(c, 0.45), 0.95); g.stroke();
    g.beginPath(); g.arc(cx, cy, 14.8, 0, TAU); g.lineWidth = 0.45; g.strokeStyle = rgba(lighten(c, 0.2), 0.6); g.stroke();
    noGlow(P); g.restore();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.beginPath(); g.arc(cx + Math.cos(a) * 16.4, cy + Math.sin(a) * 16.4, 0.5, 0, TAU);
      g.fillStyle = rgba(lighten(c, 0.5), 0.8); g.fill();
    }
    // glyph
    g.font = '17px "Segoe UI Symbol", "Noto Sans Symbols 2", "Noto Sans Symbols", "DejaVu Sans", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); glow(P, c, 7);
    g.fillStyle = lighten(c, 0.75); g.fillText(def?.glyph || '?', cx, cy + 0.8);
    noGlow(P); g.restore();
    // a few crystals on the ledge
    for (let i = 0; i < 5; i++) {
      const x = 12 + R() * 76, y = cy + 23 + R() * 4, h = 3 + R() * 5, w = 1 + R() * 1.6;
      poly(g, [[x - w, y], [x, y - h], [x + w, y]]);
      g.fillStyle = rgba(lighten(c, 0.25 + R() * 0.3), 0.85); g.fill();
    }
  },
};

/** Paint the full-bleed illustration for a card into (0, 0, w, h) of `g`. */
export function paintCardArt(g, id, w, h) {
  const def = CARDS[id];
  const th = ART_THEMES[id] || { ...FALLBACK, accent: RARITIES[def?.rarity || 'common'].color };
  const U = w / 100;
  const P = { g, R: rng(hashStr(id)), U, H: h / U, rc: RARITIES[def?.rarity || 'common'].color, cx: 50, cy: Math.min(50, (h / U) * 0.36) };
  g.save();
  g.scale(U, U);
  backdrop(P, th);
  g.save();
  th.paint(P, id);
  g.restore();
  noGlow(P);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  finish(P, th);
  g.restore();
}

/** The card back: an iron vault door with amber inlay. */
export function paintCardBack(g, w, h) {
  const U = w / 100, H = h / U;
  const P = { g, R: rng(0xBEDD0C), U, H, rc: '#ffb347', cx: 50, cy: H / 2 };
  const { R } = P;
  g.save();
  g.scale(U, U);
  // brushed iron
  let gr = g.createLinearGradient(0, 0, 100, H);
  gr.addColorStop(0, '#2b2622'); gr.addColorStop(0.5, '#171411'); gr.addColorStop(1, '#0c0a09');
  g.fillStyle = gr; g.fillRect(0, 0, 100, H);
  for (let i = 0; i < 220; i++) {
    const y = R() * H; g.fillStyle = `rgba(255,255,255,${0.012 + R() * 0.02})`; g.fillRect(0, y, 100, 0.25);
  }
  // diamond lattice
  g.strokeStyle = 'rgba(255,179,71,0.07)'; g.lineWidth = 0.4;
  for (let i = -H; i < 100 + H; i += 7) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke();
    g.beginPath(); g.moveTo(i, H); g.lineTo(i + H, 0); g.stroke();
  }
  const cx = 50, cy = H / 2;
  radial(g, cx, cy, 52, '#ff9a3c', 0.28);
  // vault door
  g.beginPath(); g.arc(cx, cy, 37, 0, TAU);
  gr = g.createLinearGradient(cx - 37, cy - 37, cx + 37, cy + 37);
  gr.addColorStop(0, '#5a524b'); gr.addColorStop(0.5, '#2a2622'); gr.addColorStop(1, '#141210');
  g.fillStyle = gr; g.fill();
  g.lineWidth = 1.4; g.strokeStyle = '#0b0a09'; g.stroke();
  g.beginPath(); g.arc(cx, cy, 34.5, 0, TAU); g.strokeStyle = '#c98a3a'; g.lineWidth = 0.7; g.stroke();
  g.beginPath(); g.arc(cx, cy, 25, 0, TAU); g.strokeStyle = 'rgba(255,179,71,0.55)'; g.lineWidth = 0.5; g.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const bx = cx + Math.cos(a) * 31, by = cy + Math.sin(a) * 31;
    g.beginPath(); g.arc(bx, by, 1.5, 0, TAU);
    const bg = g.createRadialGradient(bx - 0.5, by - 0.5, 0.1, bx, by, 1.5); bg.addColorStop(0, '#f3e1c4'); bg.addColorStop(1, '#5a4630');
    g.fillStyle = bg; g.fill();
  }
  // tick dial
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, r0 = i % 5 ? 22.5 : 21;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
    g.strokeStyle = 'rgba(255,200,130,0.5)'; g.lineWidth = i % 5 ? 0.25 : 0.5; g.stroke();
  }
  // wheel handle
  g.save();
  glow(P, '#ff9a3c', 5);
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17); g.lineTo(cx - Math.cos(a) * 17, cy - Math.sin(a) * 17);
    g.strokeStyle = '#d68a35'; g.lineWidth = 2.4; g.stroke();
  }
  noGlow(P);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    g.beginPath(); g.arc(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17, 2.2, 0, TAU); g.fillStyle = '#ffcf8a'; g.fill();
  }
  g.restore();
  g.beginPath(); g.arc(cx, cy, 7, 0, TAU);
  gr = g.createRadialGradient(cx - 2, cy - 2, 0.5, cx, cy, 7); gr.addColorStop(0, '#ffe6b0'); gr.addColorStop(0.5, '#d68a35'); gr.addColorStop(1, '#5a3510');
  g.fillStyle = gr; g.fill();
  // gem in the hub
  g.save(); glow(P, '#ffb347', 6);
  poly(g, [[cx, cy - 4], [cx + 3, cy], [cx, cy + 4], [cx - 3, cy]]); g.fillStyle = '#fff1d0'; g.fill();
  noGlow(P); g.restore();
  // title
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 7px "Bahnschrift", "DIN Alternate", "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#ffcf8a';
  glow(P, '#ff9a3c', 4);
  spaced(g, 'BEDROCK', cx, cy - 47, 1.6);
  spaced(g, 'VAULT', cx, cy + 47, 2.4);
  noGlow(P);
  // corner filigree
  g.strokeStyle = 'rgba(255,179,71,0.6)'; g.lineWidth = 0.6;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const ox = sx > 0 ? 6 : 94, oy = sy > 0 ? 6 : H - 6;
    g.beginPath(); g.moveTo(ox, oy + sy * 14); g.lineTo(ox, oy); g.lineTo(ox + sx * 14, oy); g.stroke();
    g.beginPath(); g.arc(ox + sx * 4, oy + sy * 4, 1.4, 0, TAU); g.fillStyle = '#ffb347'; g.fill();
  }
  g.restore();
}

function spaced(g, text, x, y, spacing) {
  const widths = [...text].map((c) => g.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let cx = x - total / 2;
  g.textAlign = 'left';
  [...text].forEach((c, i) => { g.fillText(c, cx, y); cx += widths[i] + spacing; });
  g.textAlign = 'center';
}
