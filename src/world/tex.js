// BEDROCK VAULT — procedural textures shared by the world modules (rock walls, gravel, wood, metal, signs,
// hazard stripes, soft sprites). Everything is generated once at startup on small canvases / typed arrays and
// cached, so the build stays offline and file-free. OWNER: agent 5.

import * as THREE from 'three';

const cache = new Map();
function cached(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }

/** Deterministic PRNG (LCG). */
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Tileable value noise on a size×size grid with `cells` lattice cells. Returns Float32Array in [0,1]. */
function valueNoise(size, cells, rand) {
  const lat = new Float32Array(cells * cells);
  for (let i = 0; i < lat.length; i++) lat[i] = rand();
  const out = new Float32Array(size * size);
  const sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells; const y0 = Math.floor(fy); const ty = sm(fy - y0);
    const r0 = (y0 % cells) * cells, r1 = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells; const x0 = Math.floor(fx); const tx = sm(fx - x0);
      const c0 = x0 % cells, c1 = (x0 + 1) % cells;
      const a = lat[r0 + c0] + (lat[r0 + c1] - lat[r0 + c0]) * tx;
      const b = lat[r1 + c0] + (lat[r1 + c1] - lat[r1 + c0]) * tx;
      out[y * size + x] = a + (b - a) * ty;
    }
  }
  return out;
}

/** Tileable fractal noise. ridged → crack-like creases. */
export function fbm(size, baseCells, octaves, seed, { gain = 0.5, ridged = false } = {}) {
  const rand = rng(seed);
  const out = new Float32Array(size * size);
  let amp = 1, total = 0, cells = baseCells;
  for (let o = 0; o < octaves; o++) {
    const n = valueNoise(size, Math.min(cells, size), rand);
    for (let i = 0; i < out.length; i++) {
      let v = n[i];
      if (ridged) v = 1 - Math.abs(v * 2 - 1);
      out[i] += v * amp;
    }
    total += amp; amp *= gain; cells *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

function dataTex(data, size, { srgb = false, repeat = 1 } = {}) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}

/** Normal map (tangent space) from a tileable height field. */
export function normalFromHeight(h, size, strength = 2) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = ((y - 1 + size) % size) * size, yp = ((y + 1) % size) * size, yc = y * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size, xp = (x + 1) % size;
      const dx = (h[yc + xp] - h[yc + xm]) * strength;
      const dy = (h[yp + x] - h[ym + x]) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (yc + x) * 4;
      d[i] = (-dx * inv * 0.5 + 0.5) * 255;
      d[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      d[i + 2] = (inv * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  return d;
}

function grayTex(v, size, lo, hi, opts) {
  const d = new Uint8Array(size * size * 4);
  for (let i = 0; i < v.length; i++) { const g = (lo + (hi - lo) * v[i]) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g; d[i * 4 + 3] = 255; }
  return dataTex(d, size, opts);
}

/** Rock surface detail for walls: { map (grey albedo modulation, sRGB), normalMap, roughnessMap }. */
export function rockTextures() {
  return cached('rock', () => {
    const S = 256;
    const base = fbm(S, 4, 5, 11);
    const cracks = fbm(S, 6, 3, 23, { ridged: true });
    const h = new Float32Array(S * S);
    const albedo = new Float32Array(S * S);
    const rough = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) {
      const c = Math.pow(cracks[i], 6);
      h[i] = base[i] * 0.8 - c * 0.5;
      albedo[i] = Math.min(1, 0.62 + base[i] * 0.5 - c * 0.45);
      rough[i] = 0.75 + base[i] * 0.25 - c * 0.2;
    }
    return {
      map: grayTex(albedo, S, 0.35, 1.0, { srgb: true }),
      normalMap: dataTex(normalFromHeight(h, S, 5), S),
      roughnessMap: grayTex(rough, S, 0.55, 1.0),
    };
  });
}

/** Gravel / packed dirt for the floor: colour + normal. Pebbles drawn with wrapping so it tiles. */
export function gravelTextures() {
  return cached('gravel', () => {
    const S = 512;
    const rand = rng(77);
    const n = fbm(S, 8, 5, 5);
    const h = new Float32Array(S * S);
    const col = new Float32Array(S * S * 3);
    const damp = fbm(S, 3, 3, 6);
    for (let i = 0; i < h.length; i++) {
      h[i] = n[i] * 0.35;
      const v = (0.25 + n[i] * 0.2) * (0.8 + damp[i] * 0.35);
      col[i * 3] = v * 1.1; col[i * 3 + 1] = v * 0.92; col[i * 3 + 2] = v * 0.74;
    }
    // pebbles: mostly tiny grit, a few larger stones, shaded relative to the dirt so nothing pops
    for (let p = 0; p < 2600; p++) {
      const cx = rand() * S, cy = rand() * S;
      const r = 1.2 + Math.pow(rand(), 4) * 7;
      const ar = 0.6 + rand() * 0.6, rot = rand() * Math.PI;
      const shade = 0.75 + rand() * 0.6;
      const warm = rand() * 0.03;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const R = Math.ceil(r + 1);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const lx = (dx * cr + dy * sr) / r, ly = (-dx * sr + dy * cr) / (r * ar);
        const q = lx * lx + ly * ly;
        if (q > 1) continue;
        const x = ((Math.floor(cx + dx) % S) + S) % S, y = ((Math.floor(cy + dy) % S) + S) % S;
        const i = y * S + x;
        const dome = Math.sqrt(1 - q);
        const hh = 0.35 + dome * (0.25 + r * 0.03);
        if (hh > h[i]) {
          h[i] = hh;
          const base = 0.25 + n[i] * 0.2;
          const lit = base * shade * (0.8 + 0.3 * dome);
          col[i * 3] = lit * 1.04 + warm; col[i * 3 + 1] = lit * 0.95; col[i * 3 + 2] = lit * 0.85;
        }
      }
    }
    const d = new Uint8Array(S * S * 4);
    for (let i = 0; i < S * S; i++) {
      d[i * 4] = Math.min(255, col[i * 3] * 255); d[i * 4 + 1] = Math.min(255, col[i * 3 + 1] * 255); d[i * 4 + 2] = Math.min(255, col[i * 3 + 2] * 255); d[i * 4 + 3] = 255;
    }
    const map = dataTex(d, S, { srgb: true });
    const normalMap = dataTex(normalFromHeight(h, S, 6), S);
    map.anisotropy = normalMap.anisotropy = 8;
    return { map, normalMap };
  });
}

/** Wood planks/grain (tileable along v). tone: 'timber' | 'plank' | 'dark' */
export function woodTextures(tone = 'timber') {
  return cached(`wood-${tone}`, () => {
    const S = 256;
    const rand = rng(tone === 'timber' ? 3 : tone === 'plank' ? 9 : 15);
    const base = { timber: [0.34, 0.25, 0.17], plank: [0.42, 0.33, 0.24], dark: [0.24, 0.16, 0.11] }[tone];
    const grain = fbm(S, 4, 4, tone.length * 7 + 1);
    const d = new Uint8Array(S * S * 4);
    const h = new Float32Array(S * S);
    const planks = tone === 'plank' ? 4 : 1;
    const plankShade = Array.from({ length: planks }, () => 0.8 + rand() * 0.35);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const pk = Math.floor((x / S) * planks);
      const px = ((x / S) * planks) % 1;
      // stretched noise along v = grain lines
      const g = grain[((y >> 3) * S + x) % (S * S)];
      const lines = 0.5 + 0.5 * Math.sin(x * 0.9 + g * 14 + Math.sin(y * 0.02) * 2);
      let v = (0.7 + 0.3 * lines) * (0.8 + 0.4 * g) * plankShade[pk];
      let hh = lines * 0.3 + g * 0.3;
      if (planks > 1 && (px < 0.025 || px > 0.975)) { v *= 0.35; hh = 0; }
      const knot = 0;
      v -= knot;
      d[i * 4] = Math.min(255, base[0] * v * 255 * 1.5);
      d[i * 4 + 1] = Math.min(255, base[1] * v * 255 * 1.5);
      d[i * 4 + 2] = Math.min(255, base[2] * v * 255 * 1.5);
      d[i * 4 + 3] = 255;
      h[i] = hh;
    }
    return { map: dataTex(d, S, { srgb: true }), normalMap: dataTex(normalFromHeight(h, S, 2.5), S) };
  });
}

/** Scratched / grimy metal: roughness + subtle normal. */
export function metalTextures() {
  return cached('metal', () => {
    const S = 256;
    const n = fbm(S, 8, 5, 41);
    const scr = fbm(S, 32, 2, 43, { ridged: true });
    const r = new Float32Array(S * S);
    const h = new Float32Array(S * S);
    for (let i = 0; i < r.length; i++) { const s = Math.pow(scr[i], 10); r[i] = 0.35 + n[i] * 0.5 - s * 0.25; h[i] = n[i] * 0.2 - s * 0.2; }
    return { roughnessMap: grayTex(r, S, 0.25, 1.0), normalMap: dataTex(normalFromHeight(h, S, 1.5), S) };
  });
}

/** Diamond tread plate for machine pads (normal map). */
export function treadTextures() {
  return cached('tread', () => {
    const S = 128;
    const h = new Float32Array(S * S);
    const cell = 16;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const cx = x % cell, cy = y % cell;
      const alt = Math.floor(x / cell) + Math.floor(y / cell);
      // elongated diamonds alternating direction
      const u = (cx - cell / 2) / (cell / 2), v = (cy - cell / 2) / (cell / 2);
      const a = alt % 2 ? (u + v) : (u - v), b = alt % 2 ? (u - v) : (u + v);
      const q = (a * a) / 1.4 + (b * b) / 0.08;
      h[y * S + x] = q < 1 ? Math.sqrt(1 - q) : 0;
    }
    return { normalMap: dataTex(normalFromHeight(h, S, 3), S) };
  });
}

function canvasTex(canvas, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Radial soft sprite (for glows, dust puffs, blob shadows). */
export function softSprite(kind = 'glow') {
  return cached(`sprite-${kind}`, () => {
    const S = 128;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    if (kind === 'shadow') {
      grd.addColorStop(0, 'rgba(0,0,0,0.85)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (kind === 'puff') {
      grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.4, 'rgba(255,255,255,0.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.15, 'rgba(255,255,255,0.75)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.18)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    }
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    return canvasTex(c, kind !== 'shadow');
  });
}

/** Yellow/black hazard stripes laid out for a RingGeometry (u along the circumference after remap). */
export function hazardTexture() {
  return cached('hazard', () => {
    const W = 512, H = 64;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#e8b21f'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#16130f';
    const n = 24, w = W / n;
    for (let i = -1; i < n + 1; i++) {
      g.beginPath();
      g.moveTo(i * w, H); g.lineTo(i * w + w * 0.5, H); g.lineTo(i * w + w * 0.5 + H * 0.7, 0); g.lineTo(i * w + H * 0.7, 0); g.closePath(); g.fill();
    }
    // grime
    const rand = rng(5);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,22,12,${rand() * 0.25})`; g.fillRect(rand() * W, rand() * H, 1 + rand() * 4, 1 + rand() * 3); }
    const t = canvasTex(c);
    t.wrapS = THREE.RepeatWrapping;
    return t;
  });
}

/**
 * Carved wooden sign with painted lettering. Returns { map, emissiveMap, aspect }.
 * The emissive map holds only the letters, so the sign stays readable in the dark.
 */
export function signTextures(text, { sub = '', color = '#ffcf7a', glyph = '' } = {}) {
  return cached(`sign-${text}-${sub}`, () => {
    const W = 1024, H = 300;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const e = document.createElement('canvas'); e.width = W; e.height = H;
    const g = c.getContext('2d'), ge = e.getContext('2d');
    const rand = rng(text.length * 31 + 7);
    // board
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#5a3a22'); grd.addColorStop(0.5, '#4a2e1a'); grd.addColorStop(1, '#3a2213');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 140; i++) {
      g.strokeStyle = `rgba(${rand() < 0.5 ? '20,10,4' : '110,72,40'},${0.12 + rand() * 0.2})`;
      g.lineWidth = 1 + rand() * 2;
      const y = rand() * H;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= W; x += 64) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 3 + (rand() - 0.5) * 2);
      g.stroke();
    }
    // plank seams
    g.fillStyle = 'rgba(15,8,3,0.7)'; g.fillRect(0, H * 0.5 - 2, W, 4);
    // frame
    g.strokeStyle = '#2a1608'; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, H - 18);
    g.strokeStyle = 'rgba(160,110,60,0.35)'; g.lineWidth = 3; g.strokeRect(22, 22, W - 44, H - 44);
    // nails
    for (const [x, y] of [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]]) {
      g.fillStyle = '#1a1410'; g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8b8378'; g.beginPath(); g.arc(x - 2, y - 2, 5, 0, Math.PI * 2); g.fill();
    }
    // lettering
    const font = (px) => `800 ${px}px "Bahnschrift","DIN Alternate","Arial Black","Segoe UI",sans-serif`;
    let size = sub ? 150 : 175;
    g.font = font(size);
    const label = glyph ? `${glyph} ${text}` : text;
    while (g.measureText(label).width > W - 140 && size > 40) { size -= 6; g.font = font(size); }
    const ty = sub ? H * 0.47 : H * 0.56;
    for (const ctx2 of [g, ge]) { ctx2.font = font(size); ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle'; }
    // carved shadow
    g.fillStyle = 'rgba(10,5,2,0.85)'; g.fillText(label, W / 2 + 5, ty + 6);
    g.fillStyle = color; g.fillText(label, W / 2, ty);
    ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
    ge.fillStyle = color; ge.fillText(label, W / 2, ty);
    if (sub) {
      const f2 = font(46);
      g.font = f2; ge.font = f2;
      g.fillStyle = 'rgba(240,220,190,0.85)'; g.fillText(sub, W / 2, H * 0.8);
      ge.fillStyle = 'rgba(160,140,110,1)'; ge.fillText(sub, W / 2, H * 0.8);
    }
    // paint wear
    for (let i = 0; i < 500; i++) {
      const x = rand() * W, y = rand() * H, s = 1 + rand() * 3;
      g.fillStyle = `rgba(60,36,20,${rand() * 0.5})`; g.fillRect(x, y, s, s);
      ge.fillStyle = 'rgba(0,0,0,0.6)'; ge.fillRect(x, y, s, s);
    }
    return { map: canvasTex(c), emissiveMap: canvasTex(e), aspect: W / H };
  });
}

/** Rough-hewn stone blocks with recessed mortar (1 tile = 1 m): { map, normalMap }. */
export function brickTextures() {
  return cached('brick', () => {
    const S = 256, rows = 4;
    const rand = rng(61);
    const n = fbm(S, 8, 4, 62);
    const h = new Float32Array(S * S);
    const d = new Uint8Array(S * S * 4);
    const rh = S / rows;
    const shades = [];
    for (let r = 0; r < rows; r++) { const off = (r % 2) * 0.5 + rand() * 0.2; const cnt = 3; shades.push({ off, cnt, s: Array.from({ length: cnt + 1 }, () => 0.75 + rand() * 0.45) }); }
    for (let y = 0; y < S; y++) {
      const r = Math.floor(y / rh), fy = (y % rh) / rh;
      const row = shades[r];
      for (let x = 0; x < S; x++) {
        const fxAll = ((x / S) * row.cnt + row.off) % row.cnt;
        const b = Math.floor(fxAll), fx = fxAll - b;
        const ex = Math.min(fx, 1 - fx) * (S / row.cnt), ey = Math.min(fy, 1 - fy) * rh;
        const e = Math.min(ex, ey);
        const i = y * S + x;
        const bevel = THREE.MathUtils.smoothstep(e, 1.5, 7);
        h[i] = bevel * (0.75 + n[i] * 0.5);
        const v = (0.2 + n[i] * 0.16) * row.s[b] * (0.4 + 0.6 * bevel);
        d[i * 4] = Math.min(255, v * 255 * 1.0); d[i * 4 + 1] = Math.min(255, v * 255 * 0.95); d[i * 4 + 2] = Math.min(255, v * 255 * 0.9); d[i * 4 + 3] = 255;
      }
    }
    return { map: dataTex(d, S, { srgb: true }), normalMap: dataTex(normalFromHeight(h, S, 4), S) };
  });
}

/** Striped canvas for the sell-counter awning. */
export function awningTexture() {
  return cached('awning', () => {
    const W = 256, H = 64;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const n = 8;
    for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#d9c9a8' : '#8c2a1e'; g.fillRect((i * W) / n, 0, W / n, H); }
    const rand = rng(12);
    for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(20,12,6,${rand() * 0.18})`; g.fillRect(rand() * W, rand() * H, 2 + rand() * 6, 1 + rand() * 2); }
    const t = canvasTex(c); t.wrapS = THREE.RepeatWrapping;
    return t;
  });
}

/** Irregular fieldstone masonry (jittered-grid Voronoi, tileable, 1 tile ≈ 1 m): { map, normalMap }. */
export function fieldstoneTextures() {
  return cached('fieldstone', () => {
    const S = 256, CX = 4, CY = 6;
    const rand = rng(91);
    const pts = [];
    for (let j = 0; j < CY; j++) for (let i = 0; i < CX; i++) pts.push({ x: (i + 0.15 + rand() * 0.7) / CX, y: (j + 0.15 + rand() * 0.7) / CY, s: 0.55 + rand() * 0.6, w: rand() });
    const n = fbm(S, 8, 4, 92);
    const h = new Float32Array(S * S);
    const d = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      let d1 = 9, d2 = 9, best = null;
      const ci = Math.floor(u * CX), cj = Math.floor(v * CY);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = ((ci + di) % CX + CX) % CX, jj = ((cj + dj) % CY + CY) % CY;
        const p = pts[jj * CX + ii];
        const px = p.x + Math.floor((ci + di) / CX) * 1 + (ci + di < 0 ? 0 : 0), py = p.y + Math.floor((cj + dj) / CY);
        const dx = (u - px) * 1.5, dy = (v - py);
        const dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < d1) { d2 = d1; d1 = dd; best = p; } else if (dd < d2) d2 = dd;
      }
      const edge = d2 - d1;
      const i = y * S + x;
      const stone = THREE.MathUtils.smoothstep(edge, 0.008, 0.045);
      h[i] = stone * (0.6 + n[i] * 0.6) + (1 - stone) * n[i] * 0.1;
      const base = (0.16 + n[i] * 0.14) * best.s;
      const v2 = stone > 0.02 ? base * (0.55 + 0.45 * stone) : 0.05 + n[i] * 0.04;
      const warm = best.w * 0.06;
      d[i * 4] = Math.min(255, (v2 + warm * v2) * 255); d[i * 4 + 1] = Math.min(255, v2 * 0.96 * 255); d[i * 4 + 2] = Math.min(255, v2 * (0.92 - warm) * 255); d[i * 4 + 3] = 255;
    }
    return { map: dataTex(d, S, { srgb: true }), normalMap: dataTex(normalFromHeight(h, S, 5), S) };
  });
}
