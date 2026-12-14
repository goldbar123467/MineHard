// BEDROCK VAULT — Undertown canvas textures: ONE sign atlas (every painted name board in the town + the mine mouth
// share it → all signs batch into one draw call), the yard floor (packed earth with a faint 2 m surveyor's grid),
// cobbles for the square, roof shingles, fountain water. Generated once, cached. OWNER: undertown agent.

import * as THREE from 'three';
import { rng } from '../tex.js';

const cache = new Map();
const cached = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k); };
function canvasTex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
const SERIF = (w, px) => `${w} ${px}px "Rockwell","Roboto Slab","Noto Serif","Georgia","DejaVu Serif",serif`;
const SANS = (w, px) => `${w} ${px}px "Bahnschrift","DIN Alternate","Segoe UI","Roboto","DejaVu Sans",system-ui,sans-serif`;

// =====================================================================================================================
// Sign atlas: 2048 × 2048, slots of 1024 × 200 (2 columns × 10 rows). Big pieces take several slots.
// =====================================================================================================================
const AW = 2048, AH = 2048, SW = 1024, SH = 200;
/** key → [col, row, cols, rows] */
const SLOTS = {
  lift: [0, 0, 1, 1], depot: [0, 1, 1, 1], shed: [0, 2, 1, 1], bunkhouse: [0, 3, 1, 1], hall: [0, 4, 1, 1],
  vault: [0, 5, 1, 1], office: [0, 6, 1, 1], tunnel: [0, 7, 1, 1], exit: [0, 8, 1, 1], mouth: [0, 9, 1, 1],
  welcome: [1, 0, 1, 2], welcomeBack: [1, 2, 1, 1],
  clock: [1, 3, 0.4, 2], notices: [1.4, 3, 0.6, 2],
  poster: [1, 5, 0.4, 2], open: [1.4, 5, 0.6, 1], vaultPlate: [1.4, 6, 0.6, 1],
  crest: [1, 7, 0.4, 2],
};
/** Board palette per sign: board colour, letter colour, accent (trim / icons). */
export const SIGN_STYLE = {
  lift:      { board: '#2c3a46', ink: '#ffe2a0', trim: '#c99a4a', icon: 'lift' },
  depot:     { board: '#6a2418', ink: '#ffe7c2', trim: '#e0b060', icon: 'ore' },
  shed:      { board: '#24402e', ink: '#f6e6c0', trim: '#d0a050', icon: 'cart' },
  bunkhouse: { board: '#4a2c1a', ink: '#ffd58a', trim: '#e8b860', icon: 'bed' },
  hall:      { board: '#2a5a5a', ink: '#fff0c8', trim: '#ffc85a', icon: 'star' },
  vault:     { board: '#2a2230', ink: '#e6d4ff', trim: '#c9a0ff', icon: 'gem' },
  office:    { board: '#1f2e48', ink: '#f2e2b8', trim: '#d8b468', icon: 'quill' },
  tunnel:    { board: '#3a2414', ink: '#ffcf7a', trim: '#c08848', icon: 'pick' },
  exit:      { board: '#3a2414', ink: '#ffcf7a', trim: '#c08848', icon: 'pick' },
  mouth:     { board: '#3a2414', ink: '#ffd78a', trim: '#e0a850', icon: 'house' },
};

function icon(g, kind, cx, cy, s, color) {
  g.save(); g.translate(cx, cy); g.scale(s / 100, s / 100);
  g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  if (kind === 'lift') {
    g.lineWidth = 7; g.strokeRect(-26, -30, 52, 66);
    g.beginPath(); g.moveTo(0, -48); g.lineTo(0, -30); g.stroke();
    g.beginPath(); g.arc(0, -48, 9, 0, Math.PI * 2); g.stroke();
    for (const x of [-12, 0, 12]) { g.beginPath(); g.moveTo(x, -26); g.lineTo(x, 32); g.lineWidth = 3; g.stroke(); }
  } else if (kind === 'ore') {
    P([[-40, 30], [-28, -6], [-8, -18], [6, -30], [26, -14], [42, 30]]);
    g.globalCompositeOperation = 'destination-out';
    P([[-14, 6], [-4, -6], [6, 4], [-4, 14]]); P([[16, 10], [24, 2], [30, 14], [20, 20]]);
    g.globalCompositeOperation = 'source-over';
  } else if (kind === 'cart') {
    P([[-42, -22], [42, -22], [32, 18], [-32, 18]]);
    g.beginPath(); g.arc(-20, 28, 10, 0, Math.PI * 2); g.arc(20, 28, 10, 0, Math.PI * 2); g.fill();
    g.fillRect(-48, 38, 96, 5);
  } else if (kind === 'bed') {
    g.fillRect(-44, -4, 88, 22); g.fillRect(-46, -30, 10, 60); g.fillRect(36, -12, 10, 42);
    g.beginPath(); g.ellipse(-22, -12, 14, 9, 0, 0, Math.PI * 2); g.fill();
    g.font = SERIF(900, 30); g.textAlign = 'center'; g.fillText('z', 18, -24); g.font = SERIF(900, 20); g.fillText('z', 32, -40);
  } else if (kind === 'star') {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; const r = i % 2 ? 19 : 44; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
  } else if (kind === 'gem') {
    P([[-40, -14], [-22, -36], [22, -36], [40, -14], [0, 40]]);
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-40, -14); g.lineTo(40, -14); g.moveTo(-22, -36); g.lineTo(-10, -14); g.lineTo(0, 40); g.lineTo(10, -14); g.lineTo(22, -36); g.stroke();
    g.globalCompositeOperation = 'source-over';
  } else if (kind === 'quill') {
    g.beginPath(); g.moveTo(-36, 40); g.quadraticCurveTo(-6, -10, 40, -44); g.quadraticCurveTo(14, 4, -30, 36); g.closePath(); g.fill();
    g.lineWidth = 5; g.beginPath(); g.moveTo(-42, 44); g.lineTo(-20, 22); g.stroke();
  } else if (kind === 'pick') {
    g.lineWidth = 11; g.beginPath(); g.moveTo(-30, 40); g.lineTo(22, -14); g.stroke();
    g.beginPath(); g.moveTo(-26, -40); g.quadraticCurveTo(22, -34, 44, 4); g.lineTo(34, 8); g.quadraticCurveTo(18, -18, -22, -28); g.closePath(); g.fill();
  } else if (kind === 'house') {
    P([[-40, -4], [0, -40], [40, -4]]); g.fillRect(-30, -6, 60, 42);
    g.globalCompositeOperation = 'destination-out'; g.fillRect(-8, 12, 16, 24); g.fillRect(-24, 2, 10, 10); g.fillRect(14, 2, 10, 10);
    g.globalCompositeOperation = 'source-over';
  } else if (kind === 'arrow') {
    P([[-44, 0], [-6, -34], [-6, -14], [40, -14], [40, 14], [-6, 14], [-6, 34]]);
  }
  g.restore();
}

/** Wooden board background with a carved border inside the rect (x, y, w, h). */
function board(g, x, y, w, h, style, rand, { rounded = 18 } = {}) {
  const base = new THREE.Color(style.board);
  const sh = (k) => `#${base.clone().multiplyScalar(k).getHexString()}`;
  g.save();
  g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, rounded); g.clip();
  const grd = g.createLinearGradient(0, y, 0, y + h);
  grd.addColorStop(0, sh(1.3)); grd.addColorStop(0.55, sh(1)); grd.addColorStop(1, sh(0.72));
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  // grain
  for (let i = 0; i < Math.round(w * h / 1400); i++) {
    g.strokeStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,235,200'},${0.04 + rand() * 0.08})`;
    g.lineWidth = 1 + rand() * 2;
    const yy = y + rand() * h;
    g.beginPath(); g.moveTo(x, yy);
    for (let xx = x; xx <= x + w; xx += 40) g.lineTo(xx, yy + Math.sin(xx * 0.02 + i) * 2 + (rand() - 0.5) * 1.5);
    g.stroke();
  }
  // plank seams
  const seams = Math.max(1, Math.round(h / 90));
  for (let i = 1; i < seams + 1; i++) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x, y + (h * i) / (seams + 1), w, 2); }
  g.restore();
  // painted border (trim colour) + shadow line
  g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.roundRect(x + 15, y + 16, w - 30, h - 30, rounded * 0.6); g.stroke();
  g.lineWidth = 5; g.strokeStyle = style.trim; g.beginPath(); g.roundRect(x + 14, y + 14, w - 28, h - 28, rounded * 0.6); g.stroke();
  // corner nails
  for (const [nx, ny] of [[x + 26, y + 26], [x + w - 26, y + 26], [x + 26, y + h - 26], [x + w - 26, y + h - 26]]) {
    g.fillStyle = '#1a1410'; g.beginPath(); g.arc(nx, ny, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b8a070'; g.beginPath(); g.arc(nx - 1.2, ny - 1.2, 2.4, 0, Math.PI * 2); g.fill();
  }
}

function fitFont(g, text, font, size, maxW, min = 24) {
  g.font = font(size);
  while (g.measureText(text).width > maxW && size > min) { size -= 3; g.font = font(size); }
  return size;
}
function inkText(g, text, x, y, color, shadow = 'rgba(10,5,2,0.85)') {
  g.fillStyle = shadow; g.fillText(text, x + 3, y + 5);
  g.fillStyle = color; g.fillText(text, x, y);
}

function nameBoard(g, x, y, w, h, title, sub, style, rand) {
  board(g, x, y, w, h, style, rand);
  const iconSz = h * 0.5;
  icon(g, style.icon, x + 78 + 2, y + h / 2 + 3, iconSz, 'rgba(0,0,0,0.6)');
  icon(g, style.icon, x + 78, y + h / 2, iconSz, style.trim);
  icon(g, style.icon, x + w - 78 + 2, y + h / 2 + 3, iconSz, 'rgba(0,0,0,0.6)');
  icon(g, style.icon, x + w - 78, y + h / 2, iconSz, style.trim);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const maxW = w - 2 * 150;
  if (sub) {
    fitFont(g, title, (s) => SERIF(900, s), 92, maxW);
    inkText(g, title, x + w / 2, y + h * 0.42, style.ink);
    fitFont(g, sub.toUpperCase(), (s) => SANS(700, s), 34, maxW + 60);
    g.fillStyle = 'rgba(255,240,215,0.85)'; g.fillText(sub.toUpperCase(), x + w / 2, y + h * 0.77);
  } else {
    fitFont(g, title, (s) => SERIF(900, s), 108, maxW);
    inkText(g, title, x + w / 2, y + h * 0.54, style.ink);
  }
}

function drawClock(g, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2 - 10;
  g.fillStyle = '#3a2a14'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c99a4a'; g.beginPath(); g.arc(cx, cy, r - 8, 0, Math.PI * 2); g.fill();
  const grd = g.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
  grd.addColorStop(0, '#fff8e6'); grd.addColorStop(1, '#e8d6b0');
  g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, r - 20, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a1e12'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = SERIF(700, 30);
  const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; g.fillText(roman[i], cx + Math.cos(a) * (r - 48), cy + Math.sin(a) * (r - 48)); }
  // hands at ten past ten
  g.strokeStyle = '#1a120a'; g.lineCap = 'round';
  g.lineWidth = 9; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(-2.6) * r * 0.42, cy + Math.sin(-2.6) * r * 0.42); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(-0.52) * r * 0.62, cy + Math.sin(-0.52) * r * 0.62); g.stroke();
  g.fillStyle = '#c99a4a'; g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fill();
}

function drawNotices(g, x, y, w, h, rand) {
  // cork board with pinned papers
  g.fillStyle = '#8a5e36'; g.fillRect(x, y, w, h);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '40,24,10' : '200,150,90'},${rand() * 0.3})`; g.fillRect(x + rand() * w, y + rand() * h, 2, 2); }
  g.strokeStyle = '#3a2412'; g.lineWidth = 16; g.strokeRect(x + 8, y + 8, w - 16, h - 16);
  const papers = [[0.06, 0.1, 0.27, 0.48, '#f4ead2'], [0.37, 0.08, 0.26, 0.38, '#fff6dc'], [0.68, 0.12, 0.26, 0.52, '#efe0be'], [0.08, 0.56, 0.3, 0.36, '#ffeec8'], [0.42, 0.5, 0.24, 0.42, '#f8e8c8'], [0.7, 0.66, 0.24, 0.28, '#fdf0d4']];
  papers.forEach(([px, py, pw, ph, col], i) => {
    const X = x + px * w, Y = y + py * h, W = pw * w, H = ph * h;
    g.save(); g.translate(X + W / 2, Y + H / 2); g.rotate((rand() - 0.5) * 0.12);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-W / 2 + 4, -H / 2 + 5, W, H);
    g.fillStyle = col; g.fillRect(-W / 2, -H / 2, W, H);
    g.fillStyle = '#3a2a1a'; g.font = SERIF(900, Math.min(26, W * 0.16)); g.textAlign = 'center';
    g.fillText(['WANTED', 'CONTRACT', 'NOTICE', 'ORE PRICES', 'HIRING', 'RAIL CO.'][i], 0, -H / 2 + 30);
    for (let l = 0; l < 5; l++) { g.fillStyle = 'rgba(60,40,24,0.55)'; g.fillRect(-W / 2 + 14, -H / 2 + 50 + l * 16, W - 28 - rand() * 40, 5); }
    g.fillStyle = ['#c0392b', '#2a8c82', '#e8b931'][i % 3]; g.beginPath(); g.arc(0, -H / 2 + 8, 7, 0, Math.PI * 2); g.fill();
    g.restore();
  });
}

function drawPoster(g, x, y, w, h) {
  // "Crew Capsules" poster for the Hiring Hall window
  const grd = g.createLinearGradient(x, y, x, y + h);
  grd.addColorStop(0, '#3a1a4a'); grd.addColorStop(1, '#1a2a4a');
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  g.strokeStyle = '#ffc85a'; g.lineWidth = 10; g.strokeRect(x + 10, y + 10, w - 20, h - 20);
  const cols = ['#ff5a6a', '#ffd84a', '#5ae0ff', '#b48aff', '#7aff9a'];
  for (let i = 0; i < 9; i++) {
    const cx = x + w * (0.22 + (i % 3) * 0.28), cy = y + h * (0.34 + Math.floor(i / 3) * 0.17), r = w * 0.1;
    g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.fill();
    g.fillStyle = '#f4f0e8'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI); g.fill();
  }
  g.fillStyle = '#ffe9b0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = SERIF(900, w * 0.15); g.fillText('CREW', x + w / 2, y + h * 0.12);
  g.font = SERIF(900, w * 0.12); g.fillText('CAPSULES', x + w / 2, y + h * 0.88);
}

function drawOpen(g, x, y, w, h, rand) {
  board(g, x, y, w, h, { board: '#1e4a3a', trim: '#ffd27a' }, rand, { rounded: 30 });
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = SERIF(900, 104);
  inkText(g, 'OPEN', x + w / 2, y + h * 0.54, '#ffe6a6');
}
function drawVaultPlate(g, x, y, w, h) {
  const grd = g.createLinearGradient(x, y, x, y + h);
  grd.addColorStop(0, '#e0b868'); grd.addColorStop(0.5, '#b8873a'); grd.addColorStop(1, '#8a6024');
  g.fillStyle = grd; g.beginPath(); g.roundRect(x + 10, y + 10, w - 20, h - 20, 20); g.fill();
  g.strokeStyle = '#5a3a14'; g.lineWidth = 6; g.beginPath(); g.roundRect(x + 24, y + 24, w - 48, h - 48, 12); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = SERIF(900, 74);
  g.fillStyle = 'rgba(60,30,6,0.6)'; g.fillText('EST. 1887', x + w / 2 + 2, y + h / 2 + 4);
  g.fillStyle = '#3a2208'; g.fillText('EST. 1887', x + w / 2, y + h / 2);
}
function drawCrest(g, x, y, w, h) {
  // round company crest: crossed picks over a cart, gold ring
  const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2 - 8;
  g.fillStyle = '#c99a4a'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a1e14'; g.beginPath(); g.arc(cx, cy, r - 14, 0, Math.PI * 2); g.fill();
  icon(g, 'cart', cx, cy + r * 0.25, r * 0.9, '#e8c070');
  for (const s of [-1, 1]) { g.save(); g.translate(cx, cy - r * 0.15); g.scale(s, 1); icon(g, 'pick', 0, 0, r * 0.95, '#f0d8a0'); g.restore(); }
}

function welcomeBoard(g, x, y, w, h, rand) {
  const style = { board: '#4a2814', trim: '#ffc45a' };
  board(g, x, y, w, h, style, rand, { rounded: 40 });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = SERIF(700, 62); g.fillStyle = 'rgba(255,236,200,0.95)'; g.fillText('~ Welcome to ~', x + w / 2, y + h * 0.27);
  fitFont(g, 'UNDERTOWN', (s) => SERIF(900, s), 170, w - 220);
  inkText(g, 'UNDERTOWN', x + w / 2, y + h * 0.6, '#ffd36e');
  g.font = SANS(700, 32); g.fillStyle = 'rgba(255,230,190,0.8)';
  g.fillText('MINING CO. · RAILS · TRADE', x + w / 2, y + h * 0.86);
  for (const s of [-1, 1]) {
    icon(g, 'star', x + w / 2 + s * (w / 2 - 70), y + h * 0.5, 64, '#ffc45a');
  }
}

/**
 * The sign atlas. Returns { texture, uv(key) → { u0, v0, u1, v1, aspect } }.
 * Labels for the building slots come from `names` ({ id: 'Mine Lift', ... }).
 */
export function signAtlas(names = {}) {
  return cached('atlas', () => {
    const c = document.createElement('canvas'); c.width = AW; c.height = AH;
    const g = c.getContext('2d');
    const rand = rng(1887);
    g.fillStyle = '#20160e'; g.fillRect(0, 0, AW, AH);
    const R = (key) => { const [cx, cy, cw, ch] = SLOTS[key]; return [cx * SW, cy * SH, cw * SW, ch * SH]; };
    for (const id of ['lift', 'depot', 'shed', 'bunkhouse', 'hall', 'vault', 'office']) nameBoard(g, ...R(id), names[id] || id, '', SIGN_STYLE[id], rand);
    nameBoard(g, ...R('tunnel'), names.tunnel || 'Mine Tunnel', 'Station', SIGN_STYLE.tunnel, rand);
    nameBoard(g, ...R('exit'), 'The Mine', 'Back to the mine', SIGN_STYLE.exit, rand);
    nameBoard(g, ...R('mouth'), 'Undertown', 'Town · rails · business', SIGN_STYLE.mouth, rand);
    welcomeBoard(g, ...R('welcome'), rand);
    {
      const [x, y, w, h] = R('welcomeBack');
      board(g, x, y, w, h, { board: '#4a2814', trim: '#ffc45a' }, rand);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = SERIF(900, 80);
      inkText(g, 'Safe travels, miner!', x + w / 2 + 20, y + h * 0.54, '#ffd78a');
      icon(g, 'pick', x + 80, y + h / 2, 90, '#ffc45a');
    }
    drawClock(g, ...R('clock'));
    drawNotices(g, ...R('notices'), rand);
    drawPoster(g, ...R('poster'));
    drawOpen(g, ...R('open'), rand);
    drawVaultPlate(g, ...R('vaultPlate'));
    drawCrest(g, ...R('crest'));
    const texture = canvasTex(c, { aniso: 8 });
    texture.generateMipmaps = true;
    const uv = (key) => {
      const [x, y, w, h] = R(key);
      // small inset so mip bleeding from neighbours stays invisible
      const e = 3;
      return { u0: (x + e) / AW, u1: (x + w - e) / AW, v0: 1 - (y + h - e) / AH, v1: 1 - (y + e) / AH, aspect: w / h };
    };
    return { texture, uv };
  });
}

/** Plane geometry (w × h, facing +Z) mapped onto one atlas slot. */
export function atlasPlane(atlas, key, w, h) {
  const { u0, u1, v0, v1 } = atlas.uv(key);
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  return g;
}

// =====================================================================================================================
// Floor: packed earth, 8 × 8 m tile (4 × 4 track cells) with a faint surveyor's grid + survey pegs at the crossings.
// UV = (world − room corner) / 8, so tile edges = cell edges.
// =====================================================================================================================
export function yardTexture() {
  return cached('yard', () => {
    const S = 512, cells = 4, cs = S / cells;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const rand = rng(404);
    const img = g.createImageData(S, S);
    // tileable value noise (two octaves) for mottling
    const lat = (n, seed) => { const r = rng(seed); return Array.from({ length: n * n }, () => r()); };
    const L1 = lat(8, 1), L2 = lat(32, 2);
    const vn = (L, n, x, y) => {
      const fx = (x / S) * n, fy = (y / S) * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const s = (t) => t * t * (3 - 2 * t);
      const a = L[(y0 % n) * n + (x0 % n)], b = L[(y0 % n) * n + ((x0 + 1) % n)], cc = L[((y0 + 1) % n) * n + (x0 % n)], d = L[((y0 + 1) % n) * n + ((x0 + 1) % n)];
      return a + (b - a) * s(tx) + (cc - a + (d - cc - b + a) * s(tx)) * s(ty);
    };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = vn(L1, 8, x, y) * 0.6 + vn(L2, 32, x, y) * 0.4;
      const grit = rand();
      let v = 0.78 + n * 0.3 + (grit > 0.985 ? -0.25 : grit < 0.02 ? 0.12 : 0) + (rand() - 0.5) * 0.06;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, 255 * v * 0.86); img.data[i + 1] = Math.min(255, 255 * v * 0.74); img.data[i + 2] = Math.min(255, 255 * v * 0.58); img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // pebbles
    for (let i = 0; i < 520; i++) {
      const x = rand() * S, y = rand() * S, r = 1 + Math.pow(rand(), 3) * 5;
      g.fillStyle = `rgba(${rand() < 0.5 ? '70,52,36' : '190,160,120'},${0.35 + rand() * 0.4})`;
      g.beginPath(); g.ellipse(x, y, r, r * (0.6 + rand() * 0.4), rand() * 3, 0, Math.PI * 2); g.fill();
    }
    // cart ruts / boot scuffs
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(60,40,24,${0.05 + rand() * 0.06})`; g.lineWidth = 2 + rand() * 6;
      const x = rand() * S, y = rand() * S, a = rand() * Math.PI;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 60, y + Math.sin(a) * 60); g.stroke();
    }
    // surveyor's grid: chalk lines on the cell edges (drawn on both sides of each tile edge so it wraps cleanly)
    g.strokeStyle = 'rgba(255,236,200,0.20)'; g.lineWidth = 2;
    for (let k = 0; k <= cells; k++) {
      const p = k * cs;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke();
    }
    g.strokeStyle = 'rgba(40,24,12,0.18)'; g.lineWidth = 1;
    for (let k = 0; k <= cells; k++) {
      const p = k * cs + 2;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke();
    }
    // pegs at the crossings (quarters at the tile corners so they wrap)
    for (let a = 0; a <= cells; a++) for (let b = 0; b <= cells; b++) {
      const x = a * cs, y = b * cs;
      g.fillStyle = 'rgba(40,24,10,0.55)'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(230,190,120,0.7)'; g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    }
    const t = canvasTex(c, { repeat: true, aniso: 8 });
    return t;
  });
}

/** Cobblestones for the town square, same 8 m tile + grid as the yard. */
export function cobbleTexture() {
  return cached('cobble', () => {
    const S = 512, cells = 4, cs = S / cells;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const rand = rng(77);
    g.fillStyle = '#4a3c30'; g.fillRect(0, 0, S, S);
    // rows of rounded stones (wrap horizontally by drawing at ±S)
    const rows = 22, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * rh * 0.6 - rh;
      while (x < S) {
        const w = rh * (0.8 + rand() * 0.7);
        const shade = 0.62 + rand() * 0.38;
        const col = `rgb(${Math.round(176 * shade)},${Math.round(156 * shade)},${Math.round(132 * shade)})`;
        for (const ox of [0, S, -S]) {
          const cx = x + w / 2 + ox, cy = r * rh + rh / 2;
          g.fillStyle = 'rgba(20,14,8,0.5)'; g.beginPath(); g.roundRect(cx - w / 2 + 1, cy - rh / 2 + 2, w - 2, rh - 2, rh * 0.35); g.fill();
          g.fillStyle = col; g.beginPath(); g.roundRect(cx - w / 2 + 1, cy - rh / 2 + 1, w - 3, rh - 3, rh * 0.35); g.fill();
          g.fillStyle = 'rgba(255,240,210,0.12)'; g.beginPath(); g.roundRect(cx - w / 2 + 3, cy - rh / 2 + 2, w - 8, rh * 0.3, rh * 0.15); g.fill();
        }
        x += w;
      }
    }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,240,220'},${rand() * 0.08})`; g.fillRect(rand() * S, rand() * S, 2, 2); }
    g.strokeStyle = 'rgba(255,236,200,0.22)'; g.lineWidth = 2;
    for (let k = 0; k <= cells; k++) {
      const p = k * cs;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke();
    }
    return canvasTex(c, { repeat: true });
  });
}

/** Roof shingles (1 tile ≈ 2 m), greyscale-warm so vertex colours tint each roof. */
export function shingleTexture() {
  return cached('shingles', () => {
    const S = 256, rows = 8, rh = S / rows;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const rand = rng(33);
    g.fillStyle = '#3a3430'; g.fillRect(0, 0, S, S);
    for (let r = 0; r < rows; r++) {
      const n = 6, w = S / n, off = (r % 2) * w / 2;
      for (let i = -1; i <= n; i++) {
        const x = i * w + off, y = r * rh;
        const v = 0.7 + rand() * 0.3;
        const col = `rgb(${Math.round(230 * v)},${Math.round(222 * v)},${Math.round(210 * v)})`;
        g.fillStyle = col; g.beginPath(); g.roundRect(x + 1.5, y + 1, w - 3, rh + 6, [0, 0, 10, 10]); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x + 1.5, y + rh + 2, w - 3, 3);
        g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 4, y + 3, w - 8, 3);
      }
    }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${rand() * 0.12})`; g.fillRect(rand() * S, rand() * S, 2, 2); }
    return canvasTex(c, { repeat: true, aniso: 4 });
  });
}

/** Rippled water (scrolled in two directions by the animation). */
export function waterTexture() {
  return cached('water', () => {
    const S = 128;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const rand = rng(5);
    g.fillStyle = '#3a8a8a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 60; i++) {
      const x = rand() * S, y = rand() * S, r = 6 + rand() * 18;
      for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) {
        g.strokeStyle = `rgba(200,255,240,${0.12 + rand() * 0.2})`; g.lineWidth = 1.5 + rand() * 2;
        g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.55, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    return canvasTex(c, { repeat: true, aniso: 2 });
  });
}
