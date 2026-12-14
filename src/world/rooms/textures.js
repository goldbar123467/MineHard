// BEDROCK VAULT — canvas textures for the rooms: tunnel signs (name + blurb + icons, glowing letters), striped
// stall canopies, bazaar rugs, tattered banners. Generated once and cached. OWNER: rooms agent.

import * as THREE from 'three';
import { rng } from '../tex.js';

const cache = new Map();
const cached = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k); };
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const FONT = (w, px) => `${w} ${px}px "Bahnschrift","DIN Alternate","Arial Black","Segoe UI",system-ui,sans-serif`;

// ------------------------------------------------------------------------------------------------ icons
function icon(g, kind, cx, cy, s, color) {
  g.save(); g.translate(cx, cy); g.scale(s / 100, s / 100);
  g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'swords') {
    for (const sgn of [-1, 1]) {
      g.save(); g.rotate(sgn * Math.PI / 4);
      g.beginPath(); g.moveTo(0, -48); g.lineTo(7, -36); g.lineTo(7, 22); g.lineTo(-7, 22); g.lineTo(-7, -36); g.closePath(); g.fill();
      g.fillRect(-20, 22, 40, 8); g.fillRect(-4, 30, 8, 18); g.beginPath(); g.arc(0, 52, 6, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  } else if (kind === 'skull') {
    g.beginPath(); g.ellipse(0, -8, 34, 32, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(-20, 14, 40, 22);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.ellipse(-13, -6, 9, 11, 0, 0, Math.PI * 2); g.ellipse(13, -6, 9, 11, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(0, 6); g.lineTo(-5, 15); g.lineTo(5, 15); g.closePath(); g.fill();
    for (let i = -1; i <= 1; i++) g.fillRect(i * 10 - 2, 26, 4, 12);
    g.globalCompositeOperation = 'source-over';
  } else if (kind === 'gear') {
    const teeth = 9;
    g.beginPath();
    for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * Math.PI * 2; const r = i % 2 ? 34 : 44; g.lineTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r); g.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r); }
    g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'source-over';
  } else if (kind === 'gem') {
    g.beginPath(); g.moveTo(-40, -14); g.lineTo(-22, -36); g.lineTo(22, -36); g.lineTo(40, -14); g.lineTo(0, 40); g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-40, -14); g.lineTo(40, -14); g.moveTo(-22, -36); g.lineTo(-10, -14); g.lineTo(0, 40); g.lineTo(10, -14); g.lineTo(22, -36); g.stroke();
    g.globalCompositeOperation = 'source-over';
  } else if (kind === 'coin') {
    g.beginPath(); g.arc(0, 0, 38, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 29, 0, Math.PI * 2); g.stroke();
    g.font = FONT(900, 44); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 3);
    g.globalCompositeOperation = 'source-over';
  } else if (kind === 'pick') {
    g.lineWidth = 11; g.beginPath(); g.moveTo(-30, 40); g.lineTo(22, -14); g.stroke();
    g.beginPath(); g.moveTo(-26, -40); g.quadraticCurveTo(22, -34, 44, 4); g.lineTo(34, 8); g.quadraticCurveTo(18, -18, -22, -28); g.closePath(); g.fill();
  } else if (kind === 'arrow') {
    g.beginPath(); g.moveTo(0, -42); g.lineTo(34, 0); g.lineTo(12, 0); g.lineTo(12, 40); g.lineTo(-12, 40); g.lineTo(-12, 0); g.lineTo(-34, 0); g.closePath(); g.fill();
  }
  g.restore();
}

/**
 * Tunnel sign: dark carved board with an iron frame, a big name, a blurb line and an icon at both ends.
 * Returns { map, emissiveMap, aspect }. The emissive map holds only letters + icons (readable in the dark).
 */
export function tunnelSignTextures({ title, sub = '', color = '#ffcf7a', icons = ['gem', 'gem'], board = '#3a2414', wide = false }) {
  return cached(`tsign-${title}-${sub}-${color}-${wide}`, () => {
    // wide: the Blender arch's built-in sign face (≈ 2.0 × 0.4 m)
    const W = wide ? 1280 : 1024, H = wide ? 256 : 300;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const e = document.createElement('canvas'); e.width = W; e.height = H;
    const g = c.getContext('2d'), ge = e.getContext('2d');
    const rand = rng(title.length * 97 + 3);
    const grd = g.createLinearGradient(0, 0, 0, H);
    const base = new THREE.Color(board);
    const sh = (k) => `#${base.clone().multiplyScalar(k).getHexString()}`;
    grd.addColorStop(0, sh(1.25)); grd.addColorStop(0.5, sh(1)); grd.addColorStop(1, sh(0.7));
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = `rgba(${rand() < 0.5 ? '12,6,2' : '120,80,44'},${0.1 + rand() * 0.18})`;
      g.lineWidth = 1 + rand() * 2.2;
      const y = rand() * H;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= W; x += 48) g.lineTo(x, y + Math.sin(x * 0.012 + i) * 3 + (rand() - 0.5) * 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(10,5,2,0.65)'; g.fillRect(0, H * 0.5 - 2, W, 3);
    // iron frame + rivets
    g.strokeStyle = '#1b1714'; g.lineWidth = 20; g.strokeRect(10, 10, W - 20, H - 20);
    g.strokeStyle = 'rgba(150,140,128,0.45)'; g.lineWidth = 2; g.strokeRect(20, 20, W - 40, H - 40);
    for (let x = 40; x < W; x += 118) for (const y of [10, H - 10]) {
      g.fillStyle = '#0e0c0a'; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7d756a'; g.beginPath(); g.arc(x - 1.5, y - 1.5, 3, 0, Math.PI * 2); g.fill();
    }
    ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
    // icons
    const iy = wide ? H * 0.5 : sub ? H * 0.45 : H * 0.5;
    const isz = wide ? 150 : 120;
    for (const [i, kind] of icons.entries()) {
      const x = i === 0 ? (wide ? 120 : 112) : W - (wide ? 120 : 112);
      icon(g, kind, x + 3, iy + 4, isz, 'rgba(8,4,2,0.85)');
      icon(g, kind, x, iy, isz, color);
      icon(ge, kind, x, iy, isz, color);
    }
    // name
    let size = wide ? 132 : sub ? 128 : 150;
    const fit = W - 2 * (wide ? 230 : 210);
    g.font = FONT(800, size);
    while (g.measureText(title).width > fit && size > 40) { size -= 4; g.font = FONT(800, size); }
    for (const x of [g, ge]) { x.font = FONT(800, size); x.textAlign = 'center'; x.textBaseline = 'middle'; }
    const ty = wide ? (sub ? H * 0.4 : H * 0.53) : sub ? H * 0.42 : H * 0.53;
    g.fillStyle = 'rgba(8,4,2,0.9)'; g.fillText(title, W / 2 + 4, ty + 6);
    g.fillStyle = color; g.fillText(title, W / 2, ty);
    ge.fillStyle = color; ge.fillText(title, W / 2, ty);
    if (sub) {
      let s2 = wide ? 50 : 52; const f2 = () => FONT(700, s2);
      g.font = f2(); while (g.measureText(sub.toUpperCase()).width > fit + 120 && s2 > 24) { s2 -= 2; g.font = f2(); }
      for (const x of [g, ge]) { x.font = f2(); x.letterSpacing = '6px'; }
      const sy = wide ? H * 0.8 : H * 0.77;
      g.fillStyle = 'rgba(245,228,200,0.92)'; g.fillText(sub.toUpperCase(), W / 2, sy);
      ge.fillStyle = 'rgba(150,132,104,1)'; ge.fillText(sub.toUpperCase(), W / 2, sy);
    }
    // wear
    for (let i = 0; i < 600; i++) {
      const x = rand() * W, y = rand() * H, s = 1 + rand() * 3;
      g.fillStyle = `rgba(40,24,12,${rand() * 0.5})`; g.fillRect(x, y, s, s);
      ge.fillStyle = 'rgba(0,0,0,0.7)'; ge.fillRect(x, y, s, s);
    }
    return { map: tex(c), emissiveMap: tex(e), aspect: W / H };
  });
}

/** Striped canvas (stall canopies). Scalloped bottom edge is cut with alpha. */
export function stripeTexture(a, b, n = 8) {
  return cached(`stripe-${a}-${b}-${n}`, () => {
    const W = 512, H = 256;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect((i * W) / n, 0, W / n + 1, H); }
    const rand = rng(n * 13 + a.length);
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(30,16,6,${rand() * 0.16})`; g.fillRect(rand() * W, rand() * H, 2 + rand() * 8, 1 + rand() * 2); }
    // fold shading along u
    for (let x = 0; x < W; x++) { const k = 0.5 + 0.5 * Math.sin((x / W) * Math.PI * 2 * n * 0.5); g.fillStyle = `rgba(0,0,0,${0.12 * k})`; g.fillRect(x, 0, 1, H); }
    const t = tex(c); t.wrapS = THREE.RepeatWrapping;
    return t;
  });
}

/** Bazaar rug: border bands + diamond medallions. */
export function rugTexture(palette = ['#7a1e22', '#d9a441', '#1f4f5a', '#e8d6b0']) {
  return cached(`rug-${palette.join()}`, () => {
    const W = 512, H = 768;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const [base, gold, teal, cream] = palette;
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const band = (inset, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(inset, inset, W - inset * 2, H - inset * 2); };
    band(18, 22, teal); band(42, 8, gold); band(60, 14, cream); band(76, 6, gold);
    // zigzag border
    g.strokeStyle = gold; g.lineWidth = 5; g.beginPath();
    for (let y = 100; y < H - 100; y += 24) { g.lineTo(98, y); g.lineTo(112, y + 12); }
    g.stroke(); g.beginPath();
    for (let y = 100; y < H - 100; y += 24) { g.lineTo(W - 98, y); g.lineTo(W - 112, y + 12); }
    g.stroke();
    // medallions
    const dia = (cx, cy, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - ry); g.lineTo(cx + rx, cy); g.lineTo(cx, cy + ry); g.lineTo(cx - rx, cy); g.closePath(); g.fill(); };
    for (const cy of [H * 0.27, H * 0.5, H * 0.73]) { dia(W / 2, cy, 120, 100, teal); dia(W / 2, cy, 90, 74, gold); dia(W / 2, cy, 60, 50, base); dia(W / 2, cy, 26, 22, cream); }
    for (const [x, y] of [[160, 150], [W - 160, 150], [160, H - 150], [W - 160, H - 150]]) dia(x, y, 26, 26, cream);
    // fringe + wear
    const rand = rng(palette.join().length);
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,240,220'},${rand() * 0.07})`; g.fillRect(rand() * W, rand() * H, 2, 2); }
    return tex(c);
  });
}

/** Tattered banner for The Deep: dark red cloth, a pale emblem, ragged bottom (alpha). */
export function bannerTexture(color = '#5a0d0d', emblem = 'skull') {
  return cached(`banner-${color}-${emblem}`, () => {
    const W = 256, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rand = rng(77);
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(0,0,0,${rand() * 0.2})`; g.fillRect(rand() * W, rand() * H, 1 + rand() * 3, 2 + rand() * 6); }
    g.strokeStyle = '#b08a3c'; g.lineWidth = 6; g.strokeRect(16, 10, W - 32, H - 90);
    icon(g, emblem, W / 2, H * 0.36, 130, '#d8c8a8');
    // ragged bottom
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, H - 30 - rand() * 60);
    g.lineTo(W, H); g.closePath(); g.fill();
    for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(rand() * W, H * 0.2 + rand() * H * 0.6, 4 + rand() * 9, 6 + rand() * 14, rand(), 0, Math.PI * 2); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    return tex(c);
  });
}

/** Small painted floor number for the polishing bays. */
export function bayNumberTexture(n) {
  return cached(`bay-${n}`, () => {
    const S = 128;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.font = FONT(900, 96); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(232,178,31,0.9)'; g.fillText(String(n), S / 2, S / 2 + 6);
    return tex(c);
  });
}
