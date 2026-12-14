// BEDROCK VAULT — gem logistics: procedural props. OWNER: logistics agent.
// Every prop is built from a few merged, vertex-coloured geometries that share 2–3 materials (wood / metal / glow),
// so a whole dock is ~3 draw calls and the static batcher can merge them further. Front = +Z, floor origin
// (docs/MODELS.md convention), so the Blender GLBs (cart_dock, gem_shelf) can replace them through assets.swapIn.
//
//   makeDockModel({ sign })   cart_dock: track stub (rails at x ±0.5, z −1.6…+1.6), hopper + chute at +Y over the
//                             parked cart (z = PARK_Z), buffer at −Z. → { group, hopper: Vector3 (local mouth) }
//   makeCart()                little gem minecart on gauge-1.0 wheels → { group, slots: [Vector3 local] }
//   buildTrack(curve, heightAt)  rails + ties along a curve (world space) → Group
//   makeShelf()               gem_shelf: 4 boards (BOARD_Y) × 5 slots (SLOT_X)
//   jarGeometry(), jarLids(positions), makeTray(), makePedestal(), makeLightCone(), makeVitrine(), makePortal(),
//   makeVaultShell(), signTexture(title, sub, color), signMaterial(tex)

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PARK_Z = -0.35;
export const HOPPER_Y = 1.55;
export const BOARD_Y = [0.12, 0.64, 1.16, 1.68];
export const SLOT_X = [-0.92, -0.46, 0, 0.46, 0.92];
export const TRAY_TILT = 0.42;

const tmpC = new THREE.Color();
export const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (rt, rb, h, s = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);

/** Merge [geometry, matrix, colour, intensity?] parts into one position + normal + colour geometry. */
export function colored(parts) {
  const geos = [];
  for (const [geo, m, color, k = 1] of parts) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (m) g.applyMatrix4(m);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    tmpC.set(color).multiplyScalar(k);
    for (let i = 0; i < n; i++) { arr[i * 3] = tmpC.r; arr[i * 3 + 1] = tmpC.g; arr[i * 3 + 2] = tmpC.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geos.push(g);
  }
  const out = mergeGeometries(geos, false);
  out.computeBoundingSphere();
  return out;
}

// ------------------------------------------------------------------------------------------------ materials
const mats = {};
export const PM = {
  wood: () => (mats.wood ||= new THREE.MeshStandardMaterial({ name: 'LogiWood', vertexColors: true, roughness: 0.82, metalness: 0 })),
  metal: () => (mats.metal ||= new THREE.MeshStandardMaterial({ name: 'LogiMetal', vertexColors: true, roughness: 0.42, metalness: 0.55 })),
  glow: () => (mats.glow ||= new THREE.MeshBasicMaterial({ name: 'Emissive_LogiGlow', vertexColors: true })),
  glass: () => (mats.glass ||= new THREE.MeshStandardMaterial({ name: 'LogiGlass', color: '#cfe6ee', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false })),
  jar: () => (mats.jar ||= new THREE.MeshStandardMaterial({ name: 'LogiJarGlass', color: '#ffffff', roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })),
  void: () => (mats.void ||= new THREE.MeshBasicMaterial({ name: 'LogiVoid', color: '#040302' })),
};
export function mesh(geo, mat, { cast = false, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m;
}

// ------------------------------------------------------------------------------------------------ signs
/** Cozy hand-painted board: title + optional subtitle. */
export function signTexture(title, sub = '', color = '#ffcf7a', { w = 512, h = 128 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#2b1a10';
  rr(g, 4, 4, w - 8, h - 8, 18); g.fill();
  g.lineWidth = 5; g.strokeStyle = color; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2; rr(g, 14, 14, w - 28, h - 28, 12); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color;
  g.font = `800 ${sub ? Math.round(h * 0.38) : Math.round(h * 0.48)}px system-ui, sans-serif`;
  g.fillText(title, w / 2, sub ? h * 0.4 : h / 2, w - 40);
  if (sub) { g.fillStyle = '#e9dcc8'; g.font = `600 ${Math.round(h * 0.2)}px system-ui, sans-serif`; g.fillText(sub, w / 2, h * 0.74, w - 40); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2;
  return t;
}
export function signMaterial(tex) {
  return new THREE.MeshStandardMaterial({ name: 'LogiSign', map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.85 });
}
export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// ------------------------------------------------------------------------------------------------ cart dock
export function makeDockModel({ sign = null } = {}) {
  const group = new THREE.Group(); group.name = 'cart_dock';
  const body = new THREE.Group(); body.name = 'cart-dock-body'; // swapIn target (keeps the sign)
  group.add(body);
  const Z = PARK_Z, H = HOPPER_Y;
  const wood = [], metal = [], glow = [];
  for (let z = -1.42; z < 1.6; z += 0.38) wood.push([B(1.36, 0.06, 0.16), T(0, 0.03, z), '#5a3b24']);
  for (const x of [-0.5, 0.5]) metal.push([B(0.06, 0.07, 3.16), T(x, 0.095, 0.02), '#8d8780']);
  // buffer stop (painted red beam on two posts + brass pads)
  for (const x of [-0.45, 0.45]) wood.push([B(0.14, 0.52, 0.14), T(x, 0.26, -1.5), '#4a3020']);
  wood.push([B(1.26, 0.22, 0.18), T(0, 0.43, -1.47), '#8e3324']);
  for (const x of [-0.3, 0.3]) metal.push([Cy(0.085, 0.085, 0.08, 12), T(x, 0.43, -1.34, Math.PI / 2), '#d6b25e']);
  // hopper gantry
  for (const s of [-1, 1]) {
    wood.push([B(0.11, 1.98, 0.11), T(s * 0.74, 0.99, Z), '#6b4528']);
    wood.push([B(0.08, 0.7, 0.08), T(s * 0.74, 0.4, Z + 0.32, -0.55), '#5a3a22']);
    wood.push([B(0.08, 0.7, 0.08), T(s * 0.74, 0.4, Z - 0.32, 0.55), '#5a3a22']);
    metal.push([B(0.42, 0.05, 0.05), T(s * 0.55, H + 0.08, Z), '#6a5a48']);
  }
  wood.push([B(1.62, 0.12, 0.15), T(0, 1.94, Z), '#6b4528']);
  // funnel: four slanted copper plates + a brass rim + the spout
  const tilt = Math.atan2(0.24, 0.42);
  metal.push([B(0.58, 0.44, 0.03), T(0, H, Z + 0.24, -tilt), '#b8703e']);
  metal.push([B(0.58, 0.44, 0.03), T(0, H, Z - 0.24, tilt), '#a8643a']);
  metal.push([B(0.03, 0.44, 0.58), T(0.24, H, Z, 0, 0, tilt), '#b8703e']);
  metal.push([B(0.03, 0.44, 0.58), T(-0.24, H, Z, 0, 0, -tilt), '#a8643a']);
  for (const s of [-1, 1]) { metal.push([B(0.8, 0.04, 0.04), T(0, H + 0.22, Z + s * 0.38), '#d6b25e']); metal.push([B(0.04, 0.04, 0.8), T(s * 0.38, H + 0.22, Z), '#d6b25e']); }
  metal.push([B(0.2, 0.24, 0.2), T(0, H - 0.31, Z), '#7a4a2c']);
  metal.push([B(0.24, 0.04, 0.24), T(0, H - 0.43, Z), '#d6b25e']);
  // lamp on the left post
  metal.push([Cy(0.06, 0.08, 0.06, 8), T(-0.74, 2.02, Z), '#2e2a26']);
  glow.push([new THREE.SphereGeometry(0.065, 10, 8), T(-0.74, 2.1, Z), '#ffcf7a', 2.2]);
  metal.push([Cy(0.07, 0.04, 0.05, 8), T(-0.74, 2.19, Z), '#2e2a26']);
  body.add(mesh(colored(wood), PM.wood()), mesh(colored(metal), PM.metal()), mesh(colored(glow), PM.glow(), { receive: false }));
  // signs on both sides of the gantry (readable from either side of the track)
  if (sign) {
    const mat = signMaterial(sign);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.25), mat);
      p.position.set(s * 0.83, 1.76, Z); p.rotation.y = s * Math.PI / 2;
      group.add(p);
    }
  }
  return { group, body, hopper: new THREE.Vector3(0, H + 0.25, Z), spout: new THREE.Vector3(0, H - 0.46, Z) };
}

// ------------------------------------------------------------------------------------------------ gem cart
export function makeCart() {
  const group = new THREE.Group(); group.name = 'gem-cart';
  const wood = [], metal = [];
  for (const x of [-0.3, 0.3]) metal.push([B(0.08, 0.08, 1.1), T(x, 0.27, 0), '#2e2a26']);
  for (const z of [-0.36, 0.36]) {
    metal.push([Cy(0.025, 0.025, 1.06, 6), T(0, 0.15, z, 0, 0, Math.PI / 2), '#2e2a26']);
    for (const x of [-0.5, 0.5]) {
      metal.push([Cy(0.15, 0.15, 0.06, 14), T(x, 0.15, z, 0, 0, Math.PI / 2), '#3d3833']);
      metal.push([Cy(0.055, 0.055, 0.075, 8), T(x, 0.15, z, 0, 0, Math.PI / 2), '#d6b25e']);
    }
  }
  wood.push([B(0.86, 0.05, 1.1), T(0, 0.345, 0), '#6e4128']);
  wood.push([B(0.78, 0.02, 1.02), T(0, 0.38, 0), '#3a1640']); // velvet lining
  for (const s of [-1, 1]) {
    wood.push([B(0.05, 0.42, 1.14), T(s * 0.43, 0.57, 0), '#94603a']);
    wood.push([B(0.86, 0.42, 0.05), T(0, 0.57, s * 0.565), '#8a5634']);
    for (const y of [0.44, 0.7]) {
      metal.push([B(0.03, 0.035, 1.18), T(s * 0.46, y, 0), '#c9a04a']);
      metal.push([B(0.95, 0.035, 0.03), T(0, y, s * 0.585), '#c9a04a']);
    }
    metal.push([B(0.05, 0.04, 1.18), T(s * 0.43, 0.8, 0), '#d6b25e']);
    metal.push([B(0.9, 0.04, 0.05), T(0, 0.8, s * 0.565), '#d6b25e']);
    metal.push([B(0.1, 0.06, 0.14), T(0, 0.27, s * 0.62), '#2e2a26']);
    for (const x of [-1, 1]) metal.push([B(0.065, 0.46, 0.065), T(x * 0.44, 0.58, s * 0.575), '#3d3833']);
  }
  metal.push([B(0.26, 0.13, 0.012), T(0, 0.57, 0.595), '#e0c070']); // number plate
  group.add(mesh(colored(wood), PM.wood()), mesh(colored(metal), PM.metal()));
  // gem slots (local, on the velvet): 6 on the floor, 4 on top
  const slots = [];
  for (const z of [-0.3, 0, 0.3]) for (const x of [-0.17, 0.17]) slots.push(new THREE.Vector3(x + (z === 0 ? 0.03 : 0), 0.46, z));
  for (const [x, z] of [[0, -0.16], [0, 0.17], [-0.1, 0.02], [0.12, -0.02]]) slots.push(new THREE.Vector3(x, 0.58, z));
  return { group, slots };
}

// ------------------------------------------------------------------------------------------------ track
/** Narrow-gauge track (rails at ±0.5) along a world-space curve. heightAt(x, z) = floor height. */
export function buildTrack(curve, heightAt = () => 0, { from = 0, to = 1 } = {}) {
  const g = new THREE.Group(); g.name = 'gem-track';
  const L = curve.getLength() * (to - from);
  const N = Math.max(2, Math.ceil(L / 0.25));
  const pos = [], nor = [], col = [];
  const up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3();
  tmpC.set('#8d8780');
  const rails = [];
  for (const side of [-1, 1]) {
    const ring = [];
    for (let i = 0; i <= N; i++) {
      const u = from + (to - from) * (i / N);
      curve.getPointAt(u, p); curve.getTangentAt(u, t);
      n.crossVectors(up, t).normalize();
      c.copy(p).addScaledVector(n, side * 0.5);
      const y0 = heightAt(c.x, c.z) + 0.06;
      ring.push([c.clone().addScaledVector(n, -0.03).setY(y0), c.clone().addScaledVector(n, -0.03).setY(y0 + 0.07), c.clone().addScaledVector(n, 0.03).setY(y0 + 0.07), c.clone().addScaledVector(n, 0.03).setY(y0), n.clone()]);
    }
    rails.push(ring);
  }
  for (const ring of rails) {
    for (let i = 0; i < N; i++) {
      const a = ring[i], b = ring[i + 1];
      // three visible faces: inner side, top, outer side
      for (let f = 0; f < 3; f++) {
        const q = [a[f], b[f], b[f + 1], a[f + 1]];
        const fn = f === 1 ? up : (f === 0 ? a[4].clone().negate() : a[4]);
        for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k].x, q[k].y, q[k].z); nor.push(fn.x, fn.y, fn.z); col.push(tmpC.r, tmpC.g, tmpC.b); }
      }
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  rg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // winding: make every quad face its normal
  {
    const P = rg.attributes.position, Nn = rg.attributes.normal;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3(), fn = new THREE.Vector3(), e = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); cc.fromBufferAttribute(P, i + 2);
      fn.subVectors(cc, b).cross(e.subVectors(a, b)); nn.fromBufferAttribute(Nn, i);
      if (fn.dot(nn) < 0) { P.setXYZ(i + 1, cc.x, cc.y, cc.z); P.setXYZ(i + 2, b.x, b.y, b.z); }
    }
  }
  rg.computeBoundingSphere();
  g.add(mesh(rg, PM.metal()));
  const ties = [];
  const S = Math.max(1, Math.floor(L / 0.42));
  for (let i = 0; i < S; i++) {
    const u = from + (to - from) * ((i + 0.5) / S);
    curve.getPointAt(u, p); curve.getTangentAt(u, t);
    ties.push([B(1.34, 0.06, 0.15), T(p.x, heightAt(p.x, p.z) + 0.03, p.z, 0, Math.atan2(t.x, t.z) + (i % 3 - 1) * 0.04), i % 2 ? '#5a3b24' : '#4e3320']);
  }
  g.add(mesh(colored(ties), PM.wood()));
  return g;
}

// ------------------------------------------------------------------------------------------------ vault shelf + jars + trays
export function makeShelf() {
  const group = new THREE.Group(); group.name = 'gem_shelf';
  const wood = [], metal = [], glow = [];
  for (const s of [-1, 1]) wood.push([B(0.07, 2.24, 0.58), T(s * 1.17, 1.12, 0), '#5e3a22']);
  wood.push([B(2.34, 2.16, 0.03), T(0, 1.1, -0.275), '#2b1633']);
  wood.push([B(2.42, 0.1, 0.6), T(0, 0.05, 0), '#4a2c18']);
  for (const y of BOARD_Y) {
    wood.push([B(2.3, 0.04, 0.54), T(0, y, 0), '#6e4628']);
    metal.push([B(2.3, 0.1, 0.02), T(0, y - 0.03, 0.275), '#a88444']);
  }
  wood.push([B(2.52, 0.09, 0.64), T(0, 2.24, 0), '#5e3a22']);
  wood.push([B(2.3, 0.16, 0.04), T(0, 2.13, 0.27), '#4a2c18']);
  metal.push([B(0.36, 0.2, 0.03), T(0, 2.34, 0.2), '#c9a04a']);
  glow.push([new THREE.OctahedronGeometry(0.075, 0), T(0, 2.34, 0.23, 0, 0, 0, 1, 1.3, 0.5), '#ff9cf5', 1.6]);
  group.add(mesh(colored(wood), PM.wood()), mesh(colored(metal), PM.metal()), mesh(colored(glow), PM.glow(), { receive: false }));
  return group;
}
let jarGeo = null;
/** Jar glass (instanced; floor origin; 0.2 wide × 0.3 tall). */
export function jarGeometry() {
  if (jarGeo) return jarGeo;
  const body = Cy(0.1, 0.1, 0.26, 16, true); body.translate(0, 0.14, 0);
  const shoulder = Cy(0.072, 0.1, 0.035, 16, true); shoulder.translate(0, 0.2875, 0);
  const bottom = new THREE.CircleGeometry(0.1, 16); bottom.rotateX(-Math.PI / 2); bottom.translate(0, 0.012, 0);
  const strip = (g) => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k); return x; };
  jarGeo = mergeGeometries([strip(body), strip(shoulder), strip(bottom)]);
  jarGeo.computeBoundingSphere();
  return jarGeo;
}
/** Lids + label-free parts for jars at local positions (floor of each jar). */
export function jarLidParts(positions, out) {
  for (const p of positions) {
    out.push([Cy(0.078, 0.078, 0.045, 14), T(p.x, p.y + 0.325, p.z), '#a8743e']);
    out.push([Cy(0.03, 0.03, 0.03, 8), T(p.x, p.y + 0.36, p.z), '#d6b25e']);
  }
  return out;
}
/** Velvet display tray (tilted toward +Z). Local origin = tray centre on the board. */
export function trayParts(p, out) {
  const m = T(p.x, p.y + 0.09, p.z + 0.02, TRAY_TILT);
  const add = (geo, local, color) => out.push([geo, new THREE.Matrix4().multiplyMatrices(m, local), color]);
  add(B(0.4, 0.035, 0.27), T(0, 0, 0), '#5a3520');
  add(B(0.36, 0.012, 0.23), T(0, 0.022, 0), '#4a1030');
  out.push([B(0.34, 0.16, 0.02), T(p.x, p.y + 0.08, p.z - 0.1), '#4a2c18']);
  return out;
}
/** Tray-local → shelf-local matrix of the tray surface (gems sit on it). */
export function trayMatrix(p, out = new THREE.Matrix4()) {
  return out.copy(T(p.x, p.y + 0.09, p.z + 0.02, TRAY_TILT)).multiply(T(0, 0.03, 0));
}

// ------------------------------------------------------------------------------------------------ pedestal + light cone
export function makePedestal() {
  const g = new THREE.Group(); g.name = 'gem-pedestal';
  const stone = [], metal = [];
  stone.push([B(0.64, 0.12, 0.64), T(0, 0.06, 0), '#5b524a']);
  stone.push([Cy(0.17, 0.22, 0.84, 8), T(0, 0.54, 0), '#70665c']);
  stone.push([B(0.54, 0.08, 0.54), T(0, 0.99, 0), '#5b524a']);
  stone.push([B(0.34, 0.07, 0.34), T(0, 1.065, 0), '#5a1530']);
  for (const s of [-1, 1]) { metal.push([B(0.56, 0.025, 0.025), T(0, 1.035, s * 0.27), '#d6b25e']); metal.push([B(0.025, 0.025, 0.56), T(s * 0.27, 1.035, 0), '#d6b25e']); }
  metal.push([Cy(0.235, 0.235, 0.04, 8), T(0, 0.14, 0), '#c9a04a']);
  g.add(mesh(colored(stone), PM.wood()), mesh(colored(metal), PM.metal()));
  return g;
}
export function makeLightCone(color = '#ffe2a8', top = 3.0, bottom = 1.05) {
  const h = top - bottom;
  const geo = new THREE.CylinderGeometry(0.1, 0.62, h, 20, 4, true);
  geo.translate(0, bottom + h / 2, 0);
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  tmpC.set(color);
  for (let i = 0; i < p.count; i++) { const k = Math.pow((p.getY(i) - bottom) / h, 1.6) * 0.8 + 0.05; c[i * 3] = tmpC.r * k; c[i * 3 + 1] = tmpC.g * k; c[i * 3 + 2] = tmpC.b * k; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ name: 'LogiLightCone', vertexColors: true, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = 3;
  return m;
}

// ------------------------------------------------------------------------------------------------ market vitrine
export const VITRINE_TOP = 0.885;
export function makeVitrine() {
  const g = new THREE.Group(); g.name = 'gem-vitrine';
  const wood = [], metal = [];
  wood.push([B(2.26, 0.08, 0.62), T(0, 0.04, 0), '#3e2416']);
  wood.push([B(2.2, 0.78, 0.56), T(0, 0.45, 0), '#5a3520']);
  wood.push([B(2.26, 0.05, 0.62), T(0, 0.85, 0), '#4a2c18']);
  wood.push([B(2.14, 0.02, 0.52), T(0, 0.875, 0), '#3a0f2a']);
  for (const x of [-0.54, 0.54]) wood.push([B(0.92, 0.46, 0.02), T(x, 0.42, 0.285), '#4a1030']);
  for (const x of [-0.54, 0.54]) for (const s of [-1, 1]) metal.push([B(0.95, 0.025, 0.012), T(x, 0.42 + s * 0.24, 0.292), '#c9a04a']);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) metal.push([B(0.03, 0.3, 0.03), T(sx * 1.07, 1.03, sz * 0.26), '#d6b25e']);
  for (const sz of [-1, 1]) metal.push([B(2.17, 0.03, 0.03), T(0, 1.18, sz * 0.26), '#d6b25e']);
  for (const sx of [-1, 1]) metal.push([B(0.03, 0.03, 0.55), T(sx * 1.07, 1.18, 0), '#d6b25e']);
  g.add(mesh(colored(wood), PM.wood()), mesh(colored(metal), PM.metal()));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.3, 0.5), PM.glass());
  glass.position.set(0, 1.03, 0); glass.renderOrder = 2;
  g.add(glass);
  return g;
}

// ------------------------------------------------------------------------------------------------ vault cart portal
export function makePortal() {
  const g = new THREE.Group(); g.name = 'cart-portal';
  const wood = [], stone = [], glow = [];
  for (const s of [-1, 1]) { wood.push([B(0.2, 2.0, 0.22), T(s * 0.8, 1.0, 0), '#5e3a22']); stone.push([B(0.42, 2.2, 0.5), T(s * 1.06, 1.1, -0.12), '#4d443c']); }
  wood.push([B(1.96, 0.24, 0.26), T(0, 2.06, 0), '#6b4528']);
  stone.push([B(2.6, 0.5, 0.5), T(0, 2.42, -0.12), '#4d443c']);
  for (const s of [-1, 1]) glow.push([new THREE.SphereGeometry(0.06, 10, 8), T(s * 0.8, 2.3, 0.18), '#ffcf7a', 2.2]);
  g.add(mesh(colored(wood), PM.wood()), mesh(colored(stone), PM.wood()), mesh(colored(glow), PM.glow(), { receive: false }));
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.96), PM.void());
  hole.position.set(0, 0.98, -0.08);
  g.add(hole);
  return g;
}

// ------------------------------------------------------------------------------------------------ fallback vault building
/** Simple cozy stone-and-timber vault (only used when the Undertown module provides no 'vault' building). */
export function makeVaultShell(signTex) {
  const g = new THREE.Group(); g.name = 'vault-shell';
  const stone = [], wood = [], metal = [], glow = [];
  stone.push([B(10.4, 0.14, 7.6), T(0, -0.065, 0.1), '#4a4038']);
  stone.push([B(10.4, 5.2, 0.34), T(0, 2.6, -3.55), '#6a584a']);
  for (const s of [-1, 1]) stone.push([B(0.34, 5.2, 7.2), T(s * 5.05, 2.6, -0.1), '#655446']);
  stone.push([B(11.0, 0.34, 7.9), T(0, 5.3, 0), '#4f4036']);
  for (const s of [-1, 1]) { wood.push([B(0.5, 4.4, 0.5), T(s * 4.75, 2.2, 3.5), '#6b4528']); stone.push([B(0.7, 0.3, 0.7), T(s * 4.75, 0.15, 3.5), '#5b524a']); }
  wood.push([B(10.2, 0.5, 0.55), T(0, 4.55, 3.5), '#5e3a22']);
  wood.push([B(9.6, 1.2, 0.1), T(0, 2.4, -3.36), '#3a2418']); // wainscot behind the shelf
  wood.push([B(4.2, 0.012, 3.0), T(0, 0.012, -0.6), '#6a1c2a']);  // rug
  for (const s of [-1, 1]) {
    metal.push([Cy(0.07, 0.09, 0.2, 8), T(s * 3.2, 3.6, -3.32), '#2e2a26']);
    glow.push([new THREE.SphereGeometry(0.1, 10, 8), T(s * 3.2, 3.48, -3.25), '#ffcf7a', 2.4]);
  }
  g.add(mesh(colored(stone), PM.wood()), mesh(colored(wood), PM.wood()), mesh(colored(metal), PM.metal()), mesh(colored(glow), PM.glow(), { receive: false }));
  if (signTex) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), signMaterial(signTex));
    s.position.set(0, 4.55, 3.79);
    g.add(s);
  }
  return g;
}
