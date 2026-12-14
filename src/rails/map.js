// BEDROCK VAULT — rails: little top-down map of the Undertown track network (canvas 2D). OWNER: rails agent.
//
//   drawMap(canvas, { grid, stations, path, from, carts, player, connectedTo })
// Buildings from TOWN.buildings, every track tile with its auto-connected arms, stations (lit when connected to
// `from`), an optional highlighted path, cart dots and the player's arrow.

import { TOWN, ZONES } from '../core/data.js';
import { COLS, ROWS, DX, DZ, SHAPES, hasArm, cellWorld } from './grid.js';

export const MAP_PX = 9; // pixels per cell

export function createMapCanvas(scale = 1) {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1) * scale;
  c.width = Math.round(COLS * MAP_PX * dpr);
  c.height = Math.round(ROWS * MAP_PX * dpr);
  c.style.width = `${COLS * MAP_PX * scale}px`;
  c.style.height = `${ROWS * MAP_PX * scale}px`;
  c.dataset.dpr = String(dpr);
  return c;
}

const SHORT = { lift: 'Lift', depot: 'Depot', shed: 'Shed', bunkhouse: 'Bunks', hall: 'Hall', vault: 'Vault', office: 'Office', tunnel: 'Tunnel' };

export function drawMap(canvas, { grid, stations, path = null, from = null, carts = [], player = null, connectedTo = null, hover = null } = {}) {
  const g = canvas.getContext('2d');
  const dpr = Number(canvas.dataset.dpr) || 1;
  const P = MAP_PX * dpr;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  // floor
  const grad = g.createRadialGradient(canvas.width / 2, canvas.height / 2, 10, canvas.width / 2, canvas.height / 2, canvas.width * 0.7);
  grad.addColorStop(0, '#2a221b'); grad.addColorStop(1, '#17130f');
  g.fillStyle = grad; g.fillRect(0, 0, canvas.width, canvas.height);
  // grid dots
  g.fillStyle = 'rgba(255,220,170,0.08)';
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) g.fillRect(c * P - dpr * 0.5, r * P - dpr * 0.5, dpr, dpr);
  // buildings
  const Z = ZONES.undertown;
  g.font = `${Math.round(7.5 * dpr)}px system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [id, b] of Object.entries(TOWN.buildings)) {
    const side = Math.abs(Math.sin(b.facing)) > 0.5;
    const ex = (side ? b.size.d : b.size.w) / 2, ez = (side ? b.size.w : b.size.d) / 2;
    const x0 = ((b.pos.x - ex + Z.hw) / TOWN.cell) * P, y0 = ((b.pos.z - ez + Z.hd) / TOWN.cell) * P;
    const w = ((ex * 2) / TOWN.cell) * P, h = ((ez * 2) / TOWN.cell) * P;
    g.fillStyle = id === 'shed' ? '#4a3420' : '#3a2e24';
    roundRect(g, x0, y0, w, h, 3 * dpr); g.fill();
    g.strokeStyle = 'rgba(255,179,71,0.28)'; g.lineWidth = dpr; g.stroke();
    g.fillStyle = 'rgba(239,230,218,0.75)';
    g.fillText(SHORT[id] || id, x0 + w / 2, y0 + h / 2);
  }
  // track
  g.lineCap = 'round'; g.lineJoin = 'round';
  const cx = (c) => (c + 0.5) * P, cz = (r) => (r + 0.5) * P;
  const drawTile = (c, r) => {
    const m = grid.mask(c, r), { type } = SHAPES[m];
    const x = cx(c), y = cz(r), h = P / 2;
    const arms = []; for (let d = 0; d < 4; d++) if (hasArm(m, d)) arms.push(d);
    g.beginPath();
    if (type === 'curve') { g.moveTo(x + DX[arms[0]] * h, y + DZ[arms[0]] * h); g.quadraticCurveTo(x, y, x + DX[arms[1]] * h, y + DZ[arms[1]] * h); }
    else if (type === 'single') { g.moveTo(x - h * 0.6, y); g.lineTo(x + h * 0.6, y); }
    else for (const d of arms) { g.moveTo(x, y); g.lineTo(x + DX[d] * h, y + DZ[d] * h); }
    g.stroke();
  };
  g.strokeStyle = '#0d0b09'; g.lineWidth = 4.2 * dpr;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid.has(c, r)) drawTile(c, r);
  g.strokeStyle = '#b9a68c'; g.lineWidth = 2.2 * dpr;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid.has(c, r)) drawTile(c, r);
  // highlighted path
  if (path && path.length > 1) {
    g.strokeStyle = 'rgba(255,179,71,0.35)'; g.lineWidth = 7 * dpr;
    g.beginPath(); path.forEach((p, i) => (i ? g.lineTo(cx(p.c), cz(p.r)) : g.moveTo(cx(p.c), cz(p.r)))); g.stroke();
    g.strokeStyle = '#ffb347'; g.lineWidth = 2.6 * dpr;
    g.beginPath(); path.forEach((p, i) => (i ? g.lineTo(cx(p.c), cz(p.r)) : g.moveTo(cx(p.c), cz(p.r)))); g.stroke();
  }
  // stations
  g.font = `600 ${Math.round(8 * dpr)}px system-ui, sans-serif`;
  for (const s of Object.values(stations)) {
    const x = cx(s.c), y = cz(s.r);
    const has = grid.has(s.c, s.r);
    const lit = s.id === from || s.id === hover || (connectedTo && connectedTo.has(s.id));
    g.beginPath(); g.arc(x, y, (lit ? 4.4 : 3.6) * dpr, 0, Math.PI * 2);
    g.fillStyle = s.id === from ? '#ffb347' : lit ? '#6ee39a' : has ? '#d9c7a8' : '#5c5147';
    g.fill();
    g.lineWidth = 1.4 * dpr; g.strokeStyle = '#120f0c'; g.stroke();
    if (s.id === from || s.id === hover) {
      g.fillStyle = '#fff3dc';
      const ty = s.r < 3 ? y + 10 * dpr : y - 9 * dpr;
      g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 3 * dpr; g.strokeText(s.name, x, ty); g.fillText(s.name, x, ty);
    }
  }
  // carts
  for (const k of carts) {
    const x = ((k.x - (Z.center.x - Z.hw)) / TOWN.cell) * P, y = ((k.z - (Z.center.z - Z.hd)) / TOWN.cell) * P;
    g.beginPath(); g.arc(x, y, 3.2 * dpr, 0, Math.PI * 2);
    g.fillStyle = k.color || '#ff8a4a'; g.fill();
    g.strokeStyle = '#120f0c'; g.lineWidth = 1.2 * dpr; g.stroke();
  }
  // player
  if (player) {
    const x = ((player.x - (Z.center.x - Z.hw)) / TOWN.cell) * P, y = ((player.z - (Z.center.z - Z.hd)) / TOWN.cell) * P;
    g.save(); g.translate(x, y); g.rotate(-player.yaw);
    g.beginPath(); g.moveTo(0, -5.5 * dpr); g.lineTo(3.6 * dpr, 3.6 * dpr); g.lineTo(0, 1.8 * dpr); g.lineTo(-3.6 * dpr, 3.6 * dpr); g.closePath();
    g.fillStyle = '#7fd4ff'; g.fill(); g.strokeStyle = '#0b1a24'; g.lineWidth = 1 * dpr; g.stroke();
    g.restore();
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

/** Map pixel (css px) → cell, for clicks on the map. */
export function mapCellAt(px, py) { return { c: Math.floor(px / MAP_PX), r: Math.floor(py / MAP_PX) }; }
export { cellWorld };
