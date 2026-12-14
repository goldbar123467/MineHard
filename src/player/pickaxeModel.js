// BEDROCK VAULT — procedural pickaxe + gloved hand for the first-person viewmodel. OWNER: agent 1.
//
// buildPickaxe(THREE, M, variant?) → { group, head, parts }
//   `group` follows docs/MODELS.md 'pickaxe': origin at the grip (bottom of the handle), handle along +Y
//   (0.9 m), head crosses the top at y≈0.8 along Z — sharp pick point toward +Z, flat chisel toward −Z,
//   head length 0.62. `head` is the steel head sub-group (scaled by the Heavy Head card).
//   variant: 'copper' | 'cobalt' | 'ember' | 'sunforged' (the gear rarities, GLB pickaxe_<variant>) — same layout,
//   own metal, arm lengths, ornaments and glow. Pass makeVariantMaterials(THREE, M, variant) as M.
// buildFist(THREE, M) → gloved fist around the grip · buildForearm(THREE, M, dir) → sleeve in camera space.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const STEEL_DARK = [0.36, 0.37, 0.4];
const STEEL_MID = [0.62, 0.64, 0.68];
const STEEL_EDGE = [0.93, 0.94, 0.96];

/** Shared canvas textures (built once). */
let woodTex = null, leatherTex = null;

function woodTexture(THREE) {
  if (woodTex) return woodTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, '#6e4527'); grad.addColorStop(0.5, '#8d5c35'); grad.addColorStop(1, '#6e4527');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 256);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 64, w = 0.5 + rnd() * 1.6, dark = rnd() < 0.7;
    g.strokeStyle = dark ? `rgba(55,30,14,${0.18 + rnd() * 0.35})` : `rgba(190,140,90,${0.1 + rnd() * 0.18})`;
    g.lineWidth = w;
    g.beginPath();
    let xx = x;
    g.moveTo(xx, 0);
    for (let y = 0; y <= 256; y += 16) { xx += (rnd() - 0.5) * 2.2; g.lineTo(xx, y); }
    g.stroke();
  }
  // a couple of knots
  for (let k = 0; k < 2; k++) {
    const kx = 10 + rnd() * 44, ky = 40 + rnd() * 170;
    for (let r = 7; r > 0; r -= 1.5) {
      g.strokeStyle = `rgba(50,26,12,${0.25 + (7 - r) * 0.06})`;
      g.lineWidth = 1;
      g.beginPath(); g.ellipse(kx, ky, r * 0.55, r * 1.6, 0, 0, Math.PI * 2); g.stroke();
    }
  }
  woodTex = new THREE.CanvasTexture(c);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.anisotropy = 4;
  return woodTex;
}

function leatherTexture(THREE) {
  if (leatherTex) return leatherTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  let seed = 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 500; i++) {
    const v = 200 + rnd() * 55;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  leatherTex = new THREE.CanvasTexture(c);
  leatherTex.colorSpace = THREE.SRGBColorSpace;
  leatherTex.wrapS = leatherTex.wrapT = THREE.RepeatWrapping;
  return leatherTex;
}

/**
 * Sweep an octagonal (chamfered-rectangle) profile along a curve in the YZ plane.
 * center(t) → [y, z]; size(t) → [w (x extent), h (thickness across the curve)].
 * Each side gets its own vertices: smooth along the length, crisp forged edges across.
 */
export function sweepGeometry(THREE, { rings = 18, center, size, color }) {
  const K = 8, chamfer = 0.36;
  const prof = (a, b, out) => {
    const ca = a * (1 - chamfer), cb = b * (1 - chamfer);
    out[0] = a; out[1] = cb; out[2] = ca; out[3] = b; out[4] = -ca; out[5] = b; out[6] = -a; out[7] = cb;
    out[8] = -a; out[9] = -cb; out[10] = -ca; out[11] = -b; out[12] = ca; out[13] = -b; out[14] = a; out[15] = -cb;
  };
  const pos = [], col = [], idx = [], uvs = [];
  const P = new Float32Array(16);
  const ringData = [];
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const [cy, cz] = center(t);
    const e = 1e-3;
    const [ay, az] = center(Math.max(0, t - e));
    const [by, bz] = center(Math.min(1, t + e));
    let ty = by - ay, tz = bz - az;
    const tl = Math.hypot(ty, tz) || 1; ty /= tl; tz /= tl;
    // normal in the YZ plane, "up" relative to travel (perpendicular to the tangent)
    const ny = tz, nz = -ty;
    const [w, h] = size(t);
    prof(w / 2, h / 2, P);
    const c = color(t);
    const pts = [];
    for (let k = 0; k < K; k++) {
      const u = P[k * 2], v = P[k * 2 + 1];
      pts.push([u, cy + ny * v, cz + nz * v]);
    }
    ringData.push({ pts, c, t });
  }
  // flip handedness when travelling toward -Z so winding stays outward-facing
  for (let k = 0; k < K; k++) {
    const k2 = (k + 1) % K;
    const base = pos.length / 3;
    for (let i = 0; i < rings; i++) {
      const { pts, c, t } = ringData[i];
      pos.push(...pts[k], ...pts[k2]);
      col.push(...c, ...c);
      uvs.push(k / K, t, k2 / K, t);
    }
    for (let i = 0; i < rings - 1; i++) {
      const a = base + i * 2, b = a + 1, cI = a + 2, d = a + 3;
      idx.push(a, cI, b, b, cI, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // make sure faces point outward (compare a mid-ring normal with the radial direction)
  const n = geo.attributes.normal, p = geo.attributes.position;
  const mid = Math.floor(rings / 2) * 2;
  const [cy, cz] = center(Math.floor(rings / 2) / (rings - 1));
  const dot = n.getX(mid) * p.getX(mid) + n.getY(mid) * (p.getY(mid) - cy) + n.getZ(mid) * (p.getZ(mid) - cz);
  if (dot < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  return geo;
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function makeMaterials(THREE) {
  return {
    wood: new THREE.MeshStandardMaterial({ color: '#e2bf96', map: woodTexture(THREE), roughness: 0.64, metalness: 0.0 }),
    leather: new THREE.MeshStandardMaterial({ color: '#5a3520', map: leatherTexture(THREE), roughness: 0.82, metalness: 0.0 }),
    wrap: new THREE.MeshStandardMaterial({ color: '#3d2416', map: leatherTexture(THREE), roughness: 0.78, metalness: 0.0 }),
    steel: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.3, metalness: 0.92 }),
    iron: new THREE.MeshStandardMaterial({ color: '#767a82', roughness: 0.42, metalness: 0.85 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c99a45', roughness: 0.3, metalness: 1.0 }),
    glove: new THREE.MeshStandardMaterial({ color: '#6e4527', map: leatherTexture(THREE), roughness: 0.8, metalness: 0.0 }),
    gloveDark: new THREE.MeshStandardMaterial({ color: '#4e301c', map: leatherTexture(THREE), roughness: 0.9, metalness: 0.0 }),
    sleeve: new THREE.MeshStandardMaterial({ color: '#39404a', roughness: 0.95, metalness: 0.0 }),
    stitch: new THREE.MeshStandardMaterial({ color: '#d8c49a', roughness: 0.9 }),
  };
}

/** Gear-rarity pickaxe looks (steel ramps are linear RGB 0..1 multiplied into the steel material). */
export const PICK_VARIANTS = {
  copper: {
    dark: [0.34, 0.12, 0.04], mid: [0.78, 0.38, 0.17], edge: [1.0, 0.82, 0.64], roughness: 0.34, metalness: 0.95,
    iron: '#6e4428', brass: '#e8a15e', wood: '#f2cfa2', pickLen: 0.31, chiselLen: 0.29, thick: 1.1,
  },
  cobalt: {
    dark: [0.04, 0.1, 0.28], mid: [0.18, 0.4, 0.86], edge: [0.82, 0.92, 1.0], roughness: 0.22, metalness: 0.95,
    iron: '#28344e', brass: '#b8cce6', wood: '#9a7866', pickLen: 0.33, chiselLen: 0.3, thick: 0.9, gems: '#3f9bff',
  },
  ember: {
    dark: [0.06, 0.045, 0.04], mid: [0.17, 0.12, 0.1], edge: [0.95, 0.5, 0.26], roughness: 0.5, metalness: 0.75,
    iron: '#2a201c', brass: '#ff7a2a', wood: '#5e3c2a', pickLen: 0.34, chiselLen: 0.31, thick: 1.16,
    emissive: '#ff5418', emissiveIntensity: 2.4, glowTips: true, core: '#ff6a1a',
  },
  sunforged: {
    dark: [0.62, 0.38, 0.05], mid: [1.0, 0.76, 0.28], edge: [1.0, 0.97, 0.86], roughness: 0.2, metalness: 0.95,
    iron: '#d9b062', brass: '#ffe28a', wood: '#b9a27a', pickLen: 0.36, chiselLen: 0.33, thick: 1.12,
    emissive: '#ffb52e', emissiveIntensity: 0.55, glowTips: true, sun: '#ffc53d', glowIntensity: 1.5, plainWood: true,
  },
};

let glowRamp = null;
/** Vertical ramp (uv.y = position along an arm): dark at the eye, bright at the tips — for glowing edges. */
function glowRampTexture(THREE) {
  if (glowRamp) return glowRamp;
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#000000'); gr.addColorStop(0.45, '#000000'); gr.addColorStop(0.75, '#5a5a5a'); gr.addColorStop(1, '#ffffff');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  glowRamp = new THREE.CanvasTexture(c);
  glowRamp.flipY = false; // uv.y 0 = eye (top of the canvas), 1 = tip
  return glowRamp;
}

/** Materials for a rarity variant: own steel / iron / brass / wood (+ glow), the glove / sleeve / wrap shared with M. */
export function makeVariantMaterials(THREE, M, variant) {
  const V = PICK_VARIANTS[variant];
  if (!V) return M;
  const steel = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: V.roughness, metalness: V.metalness });
  if (V.emissive) {
    steel.emissive.set(V.emissive);
    steel.emissiveIntensity = V.emissiveIntensity;
    if (V.glowTips) steel.emissiveMap = glowRampTexture(THREE);
  }
  const iron = new THREE.MeshStandardMaterial({ color: V.iron, roughness: 0.4, metalness: 0.85 });
  const brass = new THREE.MeshStandardMaterial({ color: V.brass, roughness: 0.28, metalness: 1.0 });
  const wood = M.wood.clone();
  wood.color.set(V.wood);
  if (V.plainWood) { wood.map = null; wood.roughness = 0.62; } // pale ivory haft
  const glow = new THREE.MeshStandardMaterial({ color: '#000000', emissive: V.gems || V.core || V.sun || '#ffffff', emissiveIntensity: V.glowIntensity ?? 2.6, roughness: 0.25, metalness: 0.1 });
  return { ...M, steel, iron, brass, wood, glow };
}

export function buildPickaxe(THREE, M, variant = null) {
  const V = (variant && PICK_VARIANTS[variant]) || null;
  const group = new THREE.Group();
  group.name = V ? `pickaxe_${variant}` : 'pickaxe';

  // ---------------------------------------------------------------- handle (oval, tapered, flared butt)
  const prof = [
    [0.0, 0.0], [0.024, 0.0], [0.031, 0.008], [0.033, 0.022], [0.029, 0.038], [0.0245, 0.06],
    [0.024, 0.2], [0.0245, 0.4], [0.026, 0.6], [0.0275, 0.74], [0.028, 0.86], [0.024, 0.885], [0.0, 0.89],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const handleGeo = new THREE.LatheGeometry(prof, 16);
  handleGeo.scale(1.12, 1, 0.92);
  const handle = new THREE.Mesh(handleGeo, M.wood);
  handle.name = 'handle';
  group.add(handle);

  // ---------------------------------------------------------------- leather grip wrap (helix over an underlay)
  const y0 = 0.055, y1 = 0.36, turns = 12, wr = 0.0262;
  const under = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0255, y1 - y0, 14, 1, true), M.wrap);
  under.scale.set(1.12, 1, 0.92);
  under.position.y = (y0 + y1) / 2;
  group.add(under);
  class Helix extends THREE.Curve {
    getPoint(t, target = new THREE.Vector3()) {
      const a = t * turns * Math.PI * 2;
      return target.set(Math.cos(a) * wr * 1.12, y0 + (y1 - y0) * t, Math.sin(a) * wr * 0.92);
    }
  }
  const wrap = new THREE.Mesh(new THREE.TubeGeometry(new Helix(), turns * 16, 0.0068, 6, false), M.wrap);
  wrap.name = 'wrap';
  group.add(wrap);
  for (const yy of [y0, y1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0272, 0.0052, 6, 18), M.iron);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1.12, 0.92, 1);
    ring.position.y = yy;
    group.add(ring);
  }
  // butt cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.012, 14), M.iron);
  cap.scale.set(1.12, 1, 0.92);
  cap.position.y = 0.004;
  group.add(cap);

  // ---------------------------------------------------------------- iron langets running down from the head
  for (const sz of [1, -1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.006), M.iron);
    strap.position.set(0, 0.665, sz * 0.0262);
    group.add(strap);
    for (const ry of [0.61, 0.68]) {
      const rv = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.brass);
      rv.rotation.x = sz * Math.PI / 2;
      rv.position.set(0, ry, sz * 0.0292);
      group.add(rv);
    }
  }
  // ferrule band under the head
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.0318, 0.0305, 0.028, 16), M.brass);
  ferrule.scale.set(1.12, 1, 0.92);
  ferrule.position.y = 0.727;
  group.add(ferrule);

  // ---------------------------------------------------------------- steel head
  const head = new THREE.Group();
  head.name = 'head';
  head.position.y = 0.8;
  group.add(head);

  // collar / eye block
  const collarGeo = new RoundedBoxGeometry(0.074, 0.13, 0.1, 2, 0.009);
  const collar = new THREE.Mesh(collarGeo, M.iron);
  head.add(collar);
  // chamfer look: thin bevel plates top & bottom
  for (const sy of [1, -1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.008, 0.092), M.iron);
    plate.position.y = sy * 0.069;
    head.add(plate);
  }
  // wood + wedge visible on top of the eye
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 12), M.wood);
  top.scale.set(1.12, 1, 0.92);
  top.position.y = 0.074;
  head.add(top);
  const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.05), M.iron);
  wedge.position.y = 0.077;
  head.add(wedge);
  // rivets on the cheeks
  for (const sx of [1, -1]) {
    for (const [ry, rz] of [[0.035, 0.026], [0.035, -0.026], [-0.035, 0.026], [-0.035, -0.026]]) {
      const rv = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.brass);
      rv.rotation.z = -sx * Math.PI / 2;
      rv.position.set(sx * 0.037, ry, rz);
      rv.userData.rivet = true;
      head.add(rv);
    }
  }

  const SD = V ? V.dark : STEEL_DARK, SM = V ? V.mid : STEEL_MID, SE = V ? V.edge : STEEL_EDGE;
  const steelColor = (t, edgeBias) => {
    const c = t < 0.6 ? mix(SD, SM, t / 0.6) : mix(SM, SE, Math.min(1, (t - 0.6) / (0.4 * edgeBias)));
    return c;
  };
  const th = V ? V.thick : 1;

  // pick arm → +Z, droops down toward the point
  const pickLen = V ? V.pickLen : 0.34;
  const droop = variant === 'cobalt' ? 0.07 : variant === 'sunforged' ? 0.095 : 0.085;
  const pickGeo = sweepGeometry(THREE, {
    rings: 22,
    center: (t) => [-droop * t * t - 0.005 * t, 0.03 + (pickLen - 0.03) * t],
    size: (t) => { const k = 1 - t; return [(0.004 + 0.052 * Math.pow(k, 0.85)) * th, (0.004 + 0.07 * Math.pow(k, 0.8)) * th]; },
    color: (t) => steelColor(t, 1),
  });
  const pick = new THREE.Mesh(pickGeo, M.steel);
  pick.name = 'pick';
  head.add(pick);

  // chisel arm → −Z: flattens into a wide blade
  const chiselLen = V ? V.chiselLen : 0.28;
  const flare = variant === 'sunforged' ? 0.05 : variant === 'ember' ? 0.04 : 0.03;
  const chiselGeo = sweepGeometry(THREE, {
    rings: 18,
    center: (t) => [-0.05 * t * t, -(0.03 + (chiselLen - 0.03) * t)],
    size: (t) => [(0.054 + flare * t * t) * th, (0.006 + 0.066 * Math.pow(1 - t, 0.9)) * th],
    color: (t) => steelColor(t, 0.7),
  });
  const chisel = new THREE.Mesh(chiselGeo, M.steel);
  chisel.name = 'chisel';
  head.add(chisel);

  // forged reinforcing collars where the arms meet the eye
  for (const sz of [1, -1]) {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.012), M.iron);
    ring.position.z = sz * 0.054;
    head.add(ring);
  }

  if (V) addVariantOrnaments(THREE, M, variant, V, head, group);

  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { group, head, parts: { handle, wrap, collar, pick, chisel } };
}

/** Per-rarity details: cobalt gem insets, the ember's glowing core, the sunforged sun discs and wings. */
function addVariantOrnaments(THREE, M, variant, V, head, group) {
  const cheek = (fn) => { for (const sx of [1, -1]) fn(sx); };
  if (V.gems) {
    // the cheek rivets become small glowing cobalt gems
    for (const o of [...head.children]) if (o.userData.rivet) { o.material = M.brass; o.scale.setScalar(0.8); }
    cheek((sx) => {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), M.glow);
      gem.scale.set(0.55, 1.15, 1);
      gem.position.set(sx * 0.039, 0, 0);
      head.add(gem);
    });
  }
  if (V.core) {
    // a glowing slit through the eye: the head never cools
    cheek((sx) => {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.07, 0.016), M.glow);
      slit.position.set(sx * 0.0375, 0, 0);
      head.add(slit);
    });
    const ember = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.07), M.glow);
    ember.position.y = 0.072;
    head.add(ember);
  }
  if (V.sun) {
    // sun discs on the cheeks with rays (replacing the rivets), and small swept wings on the collar
    for (const o of head.children) if (o.userData.rivet) o.visible = false;
    cheek((sx) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 20), M.glow);
      disc.rotation.z = Math.PI / 2;
      disc.position.set(sx * 0.04, 0, 0);
      head.add(disc);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.004, 6, 24), M.brass);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(sx * 0.041, 0, 0);
      head.add(ring);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.02, 4), M.brass);
        ray.position.set(sx * 0.04, Math.sin(a) * 0.043, Math.cos(a) * 0.043);
        ray.rotation.x = -a + Math.PI / 2;
        head.add(ray);
      }
    });
    for (const sz of [1, -1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.09, 4), M.brass);
      wing.position.set(0, 0.075, sz * 0.045);
      wing.rotation.x = sz * 0.9;
      head.add(wing);
    }
    // gold bands down the handle
    for (const yy of [0.46, 0.56]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.0262, 0.004, 6, 18), M.brass);
      band.rotation.x = Math.PI / 2;
      band.scale.set(1.12, 0.92, 1);
      band.position.y = yy;
      group.add(band);
    }
  }
}

/**
 * Gloved right fist wrapped around the handle (local origin = grip center, handle along +Y, pick tip +Z,
 * back of the hand toward −X — the player's right once the pickaxe faces forward).
 */
export function buildFist(THREE, M) {
  const fist = new THREE.Group();
  fist.name = 'fist';
  const R = 0.026;
  const back = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M.glove);
  back.scale.set(0.04, 0.062, 0.052);
  back.position.set(-0.034, -0.004, 0.006);
  fist.add(back);
  // four curled fingers: each wraps from the back of the hand (−X) round the pick side (+Z) to the near side (+X),
  // ending in a rounded fingertip that faces the camera
  const ARC = Math.PI * 1.18, START = -Math.PI * 0.18, RR = R + 0.012;
  const fingerGeo = new THREE.TorusGeometry(RR, 0.0148, 8, 14, ARC);
  const tipGeo = new THREE.SphereGeometry(0.0146, 10, 8);
  const knuckleGeo = new THREE.SphereGeometry(0.0155, 8, 6);
  for (let i = 0; i < 4; i++) {
    const y = 0.034 - i * 0.0225;
    const sc = 1 - i * 0.035;
    const f = new THREE.Mesh(fingerGeo, M.glove);
    f.rotation.x = Math.PI / 2;
    f.rotation.z = START;
    f.position.y = y;
    f.scale.set(1.1 * sc, 0.95 * sc, 1);
    fist.add(f);
    const tip = new THREE.Mesh(tipGeo, M.glove);
    tip.position.set(Math.cos(START) * RR * 1.1 * sc, y, Math.sin(START) * RR * 0.95 * sc);
    tip.scale.set(1, 0.95, 1.05);
    fist.add(tip);
    const k = new THREE.Mesh(knuckleGeo, M.glove);
    k.position.set(-0.03, y, 0.026);
    fist.add(k);
  }
  // stitched seam across the knuckles
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.09, 0.004), M.stitch);
  seam.position.set(-0.042, 0.0, 0.03);
  fist.add(seam);
  // thumb: from the heel of the palm across the near side, pressing over the index + middle fingers
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0138, 0.042, 4, 10), M.glove);
  thumb.position.set(0.039, 0.036, -0.024);
  thumb.rotation.set(-1.05, 0.0, 0.42);
  fist.add(thumb);
  const thumbBase = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), M.glove);
  thumbBase.scale.set(0.9, 1.25, 1);
  thumbBase.position.set(0.026, 0.012, -0.044);
  fist.add(thumbBase);
  // 15 glove parts → ONE draw call (the fist is always on screen: worth it on Chromebooks)
  try {
    const parts = fist.children.filter((o) => o.isMesh && o.material === M.glove);
    const geos = parts.map((o) => { o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); g.applyMatrix4(o.matrix); return g; });
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (merged) {
      for (const o of parts) fist.remove(o);
      const glove = new THREE.Mesh(merged, M.glove);
      glove.name = 'glove';
      fist.add(glove);
    }
  } catch { /* keep the separate parts */ }
  fist.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return fist;
}

/** Forearm in camera-aligned space: from the grip (origin) back toward `dir` (unit Vector3, camera space). */
export function buildForearm(THREE, M, dir) {
  const arm = new THREE.Group();
  arm.name = 'forearm';
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.085, 14), M.gloveDark);
  cuff.quaternion.copy(q);
  cuff.position.copy(dir).multiplyScalar(0.085);
  arm.add(cuff);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.074, 0.6, 14), M.sleeve);
  sleeve.quaternion.copy(q);
  sleeve.position.copy(dir).multiplyScalar(0.43);
  arm.add(sleeve);
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.014, 6, 16), M.sleeve);
  roll.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  roll.position.copy(dir).multiplyScalar(0.14);
  arm.add(roll);
  arm.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return arm;
}
