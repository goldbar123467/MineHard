// BEDROCK VAULT — procedural title logo (canvas 2D, drawn once). OWNER: title agent.
//
// "BEDROCK VAULT" in chunky chiselled stone letters with brass rims, a block extrusion, glowing ore veins (the same
// orange veins as the giant rock), a pickaxe crossing the V and a few crystal shards. The letters are hand-made
// polygons (no web font needed, so it looks identical offline on every machine, Chromebooks included).
//
//   drawLogo({ scale = 1 }) → <canvas> (LOGO_W × LOGO_H at scale 1; display it at any CSS width)

export const LOGO_W = 1000;
export const LOGO_H = 470;

// Letters on a 10-unit-tall grid, y down. Each letter = outer contour + holes (filled with 'evenodd').
const GLYPHS = {
  B: { w: 8, c: [[[0, 0], [6.4, 0], [8, 1.6], [8, 3.7], [7.1, 5], [8, 6.3], [8, 8.4], [6.4, 10], [0, 10]], [[3, 2.5], [5, 2.5], [5, 3.9], [3, 3.9]], [[3, 6.1], [5, 6.1], [5, 7.5], [3, 7.5]]] },
  E: { w: 7.2, c: [[[0, 0], [7.2, 0], [7.2, 2.6], [3, 2.6], [3, 3.8], [6.2, 3.8], [6.2, 6.2], [3, 6.2], [3, 7.4], [7.2, 7.4], [7.2, 10], [0, 10]]] },
  D: { w: 8, c: [[[0, 0], [5.6, 0], [8, 2.4], [8, 7.6], [5.6, 10], [0, 10]], [[3, 2.6], [4.6, 2.6], [5, 3], [5, 7], [4.6, 7.4], [3, 7.4]]] },
  R: { w: 8.4, c: [[[0, 0], [6.4, 0], [8, 1.6], [8, 4.6], [6.9, 5.8], [8.4, 10], [5.2, 10], [4.1, 6.7], [3, 6.7], [3, 10], [0, 10]], [[3, 2.4], [5, 2.4], [5, 4.3], [3, 4.3]]] },
  O: { w: 8.2, c: [[[2.1, 0], [6.1, 0], [8.2, 2.1], [8.2, 7.9], [6.1, 10], [2.1, 10], [0, 7.9], [0, 2.1]], [[3.1, 2.8], [5.1, 2.8], [5.1, 7.2], [3.1, 7.2]]] },
  C: { w: 7.6, c: [[[2.1, 0], [7.6, 0], [7.6, 2.7], [3.6, 2.7], [3, 3.3], [3, 6.7], [3.6, 7.3], [7.6, 7.3], [7.6, 10], [2.1, 10], [0, 7.9], [0, 2.1]]] },
  K: { w: 8.4, c: [[[0, 0], [3, 0], [3, 3.7], [5.3, 0], [8.4, 0], [5.4, 5], [8.4, 10], [5.2, 10], [3, 6.4], [3, 10], [0, 10]]] },
  V: { w: 9.2, c: [[[0, 0], [3.1, 0], [4.6, 6.1], [6.1, 0], [9.2, 0], [6.3, 10], [2.9, 10]]] },
  A: { w: 9.2, c: [[[2.9, 0], [6.3, 0], [9.2, 10], [6.1, 10], [5.7, 8.3], [3.5, 8.3], [3.1, 10], [0, 10]], [[4.6, 2.9], [5.3, 5.7], [3.9, 5.7]]] },
  U: { w: 8.2, c: [[[0, 0], [3, 0], [3, 6.9], [3.5, 7.4], [4.7, 7.4], [5.2, 6.9], [5.2, 0], [8.2, 0], [8.2, 7.9], [6.1, 10], [2.1, 10], [0, 7.9]]] },
  L: { w: 7, c: [[[0, 0], [3, 0], [3, 7.3], [7, 7.3], [7, 10], [0, 10]]] },
  T: { w: 8.6, c: [[[0, 0], [8.6, 0], [8.6, 2.8], [5.8, 2.8], [5.8, 10], [2.8, 10], [2.8, 2.8], [0, 2.8]]] },
};

/** Seeded PRNG so the logo is the same on every load. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Cut every convex corner of a contour by `c` units (the chiselled look); concave corners stay sharp. */
function chamfer(pts, c) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = Math.sign(area);
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[(i - 1 + pts.length) % pts.length], v = pts[i], n = pts[(i + 1) % pts.length];
    const ax = v[0] - p[0], ay = v[1] - p[1], bx = n[0] - v[0], by = n[1] - v[1];
    const cross = ax * by - ay * bx;
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (Math.sign(cross) !== sgn || la < 1e-6 || lb < 1e-6) { out.push(v); continue; }
    const k = Math.min(c, la * 0.3, lb * 0.3);
    out.push([v[0] - (ax / la) * k, v[1] - (ay / la) * k], [v[0] + (bx / lb) * k, v[1] + (by / lb) * k]);
  }
  return out;
}

/** Lay out a word: → { path: Path2D, letters: [{ ch, x, w, contours }], k, y0, x0 } in pixels. */
function layoutWord(text, x0, y0, k, gap) {
  const path = new Path2D();
  const letters = [];
  let x = x0;
  for (const ch of text) {
    const G = GLYPHS[ch];
    if (!G) { x += 4 * k; continue; }
    const contours = G.c.map((c, i) => chamfer(c, i === 0 ? 0.55 : 0.28).map(([u, v]) => [x + u * k, y0 + v * k]));
    for (const c of contours) {
      path.moveTo(c[0][0], c[0][1]);
      for (let i = 1; i < c.length; i++) path.lineTo(c[i][0], c[i][1]);
      path.closePath();
    }
    letters.push({ ch, x, w: G.w * k, contours });
    x += (G.w + gap) * k;
  }
  return { path, letters, k, y0, x0 };
}

function wordWidth(text, gap) {
  let w = 0;
  for (const ch of text) w += (GLYPHS[ch]?.w ?? 4) + gap;
  return w - gap;
}

/** A warm grey stone texture (speckles, blotches, strata), drawn once. */
function stoneTexture(w, h, rand) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#a59a8c'); grad.addColorStop(0.45, '#7c7166'); grad.addColorStop(1, '#4a4038');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { // soft blotches
    const x = rand() * w, y = rand() * h, r = 20 + rand() * 70;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    const light = rand() < 0.5;
    rg.addColorStop(0, light ? 'rgba(255,240,220,0.09)' : 'rgba(20,12,6,0.14)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 9000; i++) { // speckles
    const x = rand() * w, y = rand() * h, s = rand() < 0.9 ? 1.4 : 2.6;
    g.fillStyle = rand() < 0.55 ? `rgba(20,12,8,${0.12 + rand() * 0.3})` : `rgba(255,244,228,${0.06 + rand() * 0.2})`;
    g.fillRect(x, y, s, s);
  }
  g.globalAlpha = 0.18; g.strokeStyle = '#2a1e16'; g.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) { // strata
    const y = rand() * h; g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= w; x += 40) g.lineTo(x, y + Math.sin(x * 0.013 + i) * 5 + (rand() - 0.5) * 3);
    g.stroke();
  }
  g.globalAlpha = 1;
  return c;
}

function brassGradient(g, y0, y1) {
  const b = g.createLinearGradient(0, y0, 0, y1);
  b.addColorStop(0, '#fff1bd'); b.addColorStop(0.18, '#f6c766'); b.addColorStop(0.46, '#b8761f');
  b.addColorStop(0.54, '#7d4a12'); b.addColorStop(0.78, '#d99a3a'); b.addColorStop(1, '#ffe39a');
  return b;
}

/** Draw one word: glow, extrusion, brass rim, stone face, bevel, cracks + glowing veins. */
function drawWord(g, word, stone, rand, { depth, rim, veins }) {
  const { path, letters, k, y0 } = word;
  const H = 10 * k;
  // warm halo
  g.save();
  g.shadowColor = 'rgba(255,140,40,0.55)'; g.shadowBlur = 3.2 * k; g.fillStyle = 'rgba(40,20,6,1)';
  g.fill(path, 'evenodd');
  g.shadowColor = 'rgba(255,170,70,0.35)'; g.shadowBlur = 1.2 * k;
  g.fill(path, 'evenodd');
  g.restore();
  // block extrusion (down + a little right), darkening toward the back
  const steps = Math.max(4, Math.round(depth));
  for (let i = steps; i >= 1; i--) {
    const t = i / steps;
    g.save();
    g.translate(t * depth * 0.35, t * depth);
    g.lineJoin = 'round'; g.lineWidth = rim * 2;
    const shade = Math.round(52 - 34 * t);
    g.strokeStyle = g.fillStyle = `rgb(${shade + 22},${Math.round(shade * 0.62) + 8},${Math.round(shade * 0.3)})`;
    g.stroke(path); g.fill(path, 'evenodd');
    g.restore();
  }
  // brass rim (outer half of a centred stroke; the face is drawn over the inner half)
  g.save();
  g.lineJoin = 'round'; g.lineWidth = rim * 2;
  g.strokeStyle = brassGradient(g, y0 - rim, y0 + H + rim);
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = rim * 0.8; g.shadowOffsetY = rim * 0.35;
  g.stroke(path);
  g.restore();
  // thin dark line between brass and stone
  g.save();
  g.lineJoin = 'round';
  g.lineWidth = rim * 0.5; g.strokeStyle = 'rgba(60,30,8,0.85)'; g.stroke(path);
  g.restore();
  // stone face
  g.save();
  g.clip(path, 'evenodd');
  g.drawImage(stone, 0, 0);
  // light from the top: a warm sheen on the upper half of every letter
  const sheen = g.createLinearGradient(0, y0, 0, y0 + H);
  sheen.addColorStop(0, 'rgba(255,214,150,0.32)'); sheen.addColorStop(0.45, 'rgba(255,190,120,0.05)'); sheen.addColorStop(1, 'rgba(30,14,4,0.35)');
  g.fillStyle = sheen; g.fillRect(0, y0 - 2, g.canvas.width, H + 4);
  // cracks: dark chisel line with a light lip under it
  for (const L of letters) {
    const n = 1 + Math.floor(rand() * 2);
    for (let j = 0; j < n; j++) {
      let x = L.x + rand() * L.w, y = y0 + rand() * H * 0.3;
      const pts = [[x, y]];
      const segs = 3 + Math.floor(rand() * 3);
      for (let s = 0; s < segs; s++) { x += (rand() - 0.5) * k * 2.2; y += k * (0.8 + rand() * 1.4); pts.push([x, y]); }
      for (const [col, off, w] of [['rgba(255,236,210,0.28)', 1.2, 1.4], ['rgba(24,12,6,0.75)', 0, 1.6]]) {
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1] + off);
        for (const p of pts) g.lineTo(p[0], p[1] + off);
        g.strokeStyle = col; g.lineWidth = w; g.stroke();
      }
    }
  }
  // glowing ore veins in a few letters (like the giant rock)
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const idx of veins) {
    const L = letters[idx]; if (!L) continue;
    let x = L.x - k * 0.5, y = y0 + H * (0.25 + rand() * 0.5);
    g.beginPath(); g.moveTo(x, y);
    while (x < L.x + L.w + k * 0.5) { x += k * (0.6 + rand() * 0.9); y += (rand() - 0.5) * k * 1.6; g.lineTo(x, y); }
    g.shadowColor = '#ff7a1a'; g.shadowBlur = k * 0.9;
    g.strokeStyle = '#ff8a2a'; g.lineWidth = k * 0.26; g.stroke();
    g.shadowBlur = 0; g.strokeStyle = '#ffe0a0'; g.lineWidth = k * 0.09; g.stroke();
  }
  g.restore();
  // bevel: light top-left edges, dark bottom-right edges (mask minus shifted mask)
  const W = g.canvas.width, Hc = g.canvas.height;
  const m = document.createElement('canvas'); m.width = W; m.height = Hc;
  const mg = m.getContext('2d');
  const b = k * 0.42;
  for (const [dx, dy, col] of [[b, b, 'rgba(255,238,205,0.55)'], [-b, -b, 'rgba(18,8,2,0.6)']]) {
    mg.globalCompositeOperation = 'source-over';
    mg.clearRect(0, 0, W, Hc);
    mg.fillStyle = '#fff'; mg.fill(path, 'evenodd');
    mg.globalCompositeOperation = 'destination-out';
    mg.save(); mg.translate(dx, dy); mg.fill(path, 'evenodd'); mg.restore();
    mg.globalCompositeOperation = 'source-in';
    mg.fillStyle = col; mg.fillRect(0, 0, W, Hc);
    g.drawImage(m, 0, 0);
  }
}

function drawPickaxe(g, x, y, len, ang, k) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = k * 0.8; g.shadowOffsetX = k * 0.25; g.shadowOffsetY = k * 0.45;
  // handle (wood) along +x
  const hw = k * 0.62;
  const wood = g.createLinearGradient(0, -hw, 0, hw);
  wood.addColorStop(0, '#d79a5a'); wood.addColorStop(0.5, '#9a5a2a'); wood.addColorStop(1, '#5c3316');
  g.fillStyle = wood;
  g.beginPath(); g.roundRect(0, -hw, len, hw * 2, hw * 0.9); g.fill();
  g.shadowColor = 'transparent';
  // grain + leather grip
  g.strokeStyle = 'rgba(60,30,10,0.45)'; g.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(k * 1, -hw * 0.5 + i * hw * 0.5); g.lineTo(len - k * 1.5, -hw * 0.45 + i * hw * 0.5); g.stroke(); }
  g.fillStyle = '#4a2a18';
  for (let i = 0; i < 5; i++) { g.save(); g.translate(k * (0.8 + i * 0.75), 0); g.rotate(0.35); g.fillRect(-k * 0.22, -hw * 1.05, k * 0.44, hw * 2.1); g.restore(); }
  // head: a curved double pick at the far end, perpendicular to the handle
  g.translate(len - k * 0.9, 0);
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = k * 0.7; g.shadowOffsetX = k * 0.2; g.shadowOffsetY = k * 0.4;
  const steel = g.createLinearGradient(-k * 1.5, 0, k * 1.5, 0);
  steel.addColorStop(0, '#f2f5f8'); steel.addColorStop(0.45, '#9aa4ae'); steel.addColorStop(1, '#4b535c');
  g.fillStyle = steel;
  g.beginPath();
  g.moveTo(-k * 0.2, -k * 6.4);                                   // upper tip
  g.quadraticCurveTo(k * 1.6, -k * 3.2, k * 1.15, 0);           // outer curve to centre
  g.quadraticCurveTo(k * 1.6, k * 3.2, -k * 0.2, k * 6.4);      // outer curve to lower tip
  g.quadraticCurveTo(k * 0.55, k * 2.6, -k * 1.0, k * 0.9);     // inner curve back
  g.lineTo(-k * 1.0, -k * 0.9);
  g.quadraticCurveTo(k * 0.55, -k * 2.6, -k * 0.2, -k * 6.4);
  g.closePath(); g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = k * 0.14;
  g.beginPath(); g.moveTo(-k * 0.05, -k * 6.0); g.quadraticCurveTo(k * 1.35, -k * 3.1, k * 0.95, -k * 0.4); g.stroke();
  // brass collar
  g.fillStyle = brassGradient(g, -k * 1.4, k * 1.4);
  g.beginPath(); g.roundRect(-k * 1.25, -k * 1.35, k * 1.6, k * 2.7, k * 0.35); g.fill();
  g.fillStyle = '#5a3410';
  for (const yy of [-0.7, 0.7]) { g.beginPath(); g.arc(-k * 0.45, k * yy, k * 0.2, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

function crystal(g, x, y, s, rot, colA, colB) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.shadowColor = colA; g.shadowBlur = s * 0.9;
  const grad = g.createLinearGradient(-s * 0.3, 0, s * 0.3, 0);
  grad.addColorStop(0, colB); grad.addColorStop(0.5, '#ffffff'); grad.addColorStop(1, colA);
  g.fillStyle = grad;
  g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.3, -s * 0.55); g.lineTo(s * 0.26, s * 0.2); g.lineTo(-s * 0.26, s * 0.2); g.lineTo(-s * 0.3, -s * 0.55); g.closePath(); g.fill();
  g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.45)';
  g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.06, -s * 0.5); g.lineTo(-s * 0.2, -s * 0.5); g.closePath(); g.fill();
  g.restore();
}

function spark(g, x, y, r, col) {
  g.save();
  const rg = g.createRadialGradient(x, y, 0, x, y, r);
  rg.addColorStop(0, 'rgba(255,255,240,1)'); rg.addColorStop(0.25, col); rg.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  g.strokeStyle = 'rgba(255,240,200,0.8)'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(x - r * 0.9, y); g.lineTo(x + r * 0.9, y); g.moveTo(x, y - r * 0.9); g.lineTo(x, y + r * 0.9); g.stroke();
  g.restore();
}

/** Render the logo once → canvas. */
export function drawLogo({ scale = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.round(LOGO_W * scale); c.height = Math.round(LOGO_H * scale);
  c.className = 'bvt-logo-img';
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(scale, scale);
  const rand = rng(1337);
  const stone = stoneTexture(LOGO_W, LOGO_H, rng(77));

  // BEDROCK on top, VAULT (bigger, letter-spaced) under it, both centred
  const gap1 = 0.85, gap2 = 2.3;
  const k1 = 13.6, k2 = 17.4;
  const w1 = wordWidth('BEDROCK', gap1) * k1, w2 = wordWidth('VAULT', gap2) * k2;
  const top = 40;
  const word1 = layoutWord('BEDROCK', (LOGO_W - w1) / 2, top, k1, gap1);
  const y2 = top + 10 * k1 + 34;
  const word2 = layoutWord('VAULT', (LOGO_W - w2) / 2, y2, k2, gap2);

  // brass rule between the lines
  const ry = top + 10 * k1 + 17;
  g.save();
  g.fillStyle = brassGradient(g, ry - 3, ry + 3);
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
  g.fillRect((LOGO_W - w2) / 2 + 20, ry - 2.5, w2 - 40, 5);
  g.restore();

  drawWord(g, word1, stone, rand, { depth: 0.85 * k1, rim: 0.5 * k1, veins: [1, 4] });
  drawWord(g, word2, stone, rand, { depth: 0.85 * k2, rim: 0.5 * k2, veins: [2] });

  // gem on the rule
  crystal(g, LOGO_W / 2, ry + 9, 22, 0, '#ffb347', '#ffd98a');

  // the pickaxe crossing the V: handle from under its left foot up across it, head over its right arm
  const V = word2.letters[0], T = word2.letters[4], K = word1.letters[6];
  const px = V.x + k2 * 0.6, py = y2 + 10 * k2 + k2 * 1.3, ang = -1.08, len = k2 * 12.6;
  drawPickaxe(g, px, py, len, ang, k2 * 0.74);

  // crystal shards + sparks
  crystal(g, K.x + K.w + 16, top + 10 * k1 - 4, 44, 0.3, '#4fd8ff', '#2a7bd0');
  crystal(g, K.x + K.w + 36, top + 10 * k1 + 10, 26, 0.8, '#4fd8ff', '#2a7bd0');
  crystal(g, T.x + T.w - 6, y2 + 10 * k2 + 2, 48, 0.25, '#c061ff', '#7a2ad0');
  crystal(g, T.x + T.w + 18, y2 + 10 * k2 + 12, 28, 0.75, '#c061ff', '#7a2ad0');
  crystal(g, word1.x0 - 18, top + 10 * k1 - 2, 32, -0.35, '#c061ff', '#7a2ad0');
  const hx = px + Math.cos(ang) * len, hy = py + Math.sin(ang) * len;
  spark(g, hx + k2 * 2.6, hy - k2 * 2.2, 18, 'rgba(255,200,90,0.9)');
  spark(g, hx + k2 * 3.8, hy - k2 * 0.4, 10, 'rgba(255,170,60,0.9)');
  spark(g, word1.letters[0].x - 6, top + 4, 11, 'rgba(255,200,90,0.9)');
  spark(g, T.x + T.w - 2, y2 - 10, 13, 'rgba(255,200,90,0.9)');
  return c;
}
