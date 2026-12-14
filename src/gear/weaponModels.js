// BEDROCK VAULT — procedural weapon viewmodels for The Deep (fallbacks for assets/models/weapon_<id>.glb).
// OWNER: gear agent.
//
// buildWeapon(THREE, id, M) → { group, glintMats, tip, mid, type, trail, scale, twist }
//   `group` follows docs/MODELS.md weapons: origin at the grip (where the hand holds), blade / head along +Y,
//   cutting edge facing +Z. tip / mid: two points (group space) the swing ribbon follows. scale: viewmodel size
//   tweak. twist: rotation about the handle so a hammer's faces point forward / back at rest (it smashes downward).
//   M = the viewmodel's shared materials (wood / leather textures are reused).

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WEAPON_LOOK } from './gearLook.js';

/** Extrude a flat outline drawn in the (z, y) plane into a thin plate centered on x = 0 with chamfered edges. */
function plate(THREE, shapeOrPts, thick, chamfer = 0.006) {
  const shape = Array.isArray(shapeOrPts) ? new THREE.Shape(shapeOrPts.map(([z, y]) => new THREE.Vector2(z, y))) : shapeOrPts;
  const bevel = Math.min(thick * 0.45, 0.012);
  const depth = Math.max(0.0005, thick - 2 * bevel);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: chamfer, bevelOffset: -chamfer, bevelSegments: 1, curveSegments: 10,
  });
  geo.rotateY(-Math.PI / 2); // shape x → +z, extrusion → −x
  geo.translate(depth / 2, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function mesh(THREE, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }

function makeMats(THREE, M, look, id) {
  const rusty = id === 'rusty_shortsword';
  const blade = new THREE.MeshStandardMaterial({ color: look.blade[1], roughness: rusty ? 0.55 : look.glow ? 0.24 : 0.3, metalness: rusty ? 0.7 : 0.92 });
  if (rusty) blade.color.set('#8c8178');
  if (id === 'ember_axe') { blade.color.set('#2e2826'); blade.roughness = 0.42; blade.metalness = 0.85; }
  if (id === 'void_hammer') { blade.color.set('#3a2a58'); blade.roughness = 0.35; }
  if (id === 'sunforged_greatsword') blade.color.set('#ffcf5a');
  if (id === 'cobalt_blade') blade.color.set('#2f6fd8');
  const edge = new THREE.MeshStandardMaterial({ color: look.blade[0], roughness: 0.18, metalness: 0.95 });
  if (rusty) edge.color.set('#d6d0c8');
  const guard = new THREE.MeshStandardMaterial({ color: look.band, roughness: 0.3, metalness: 1.0 });
  const grip = M.leather.clone(); grip.color.set(look.handle);
  const wood = M.wood.clone(); wood.color.set(look.handle === '#9a6638' ? '#e2bf96' : look.handle);
  const iron = new THREE.MeshStandardMaterial({ color: '#5a5f66', roughness: 0.42, metalness: 0.85 });
  const glow = look.glow ? new THREE.MeshStandardMaterial({ color: '#000000', emissive: look.glow, emissiveIntensity: 2.6, roughness: 0.3 }) : null;
  return { blade, edge, guard, grip, wood, iron, glow };
}

function wrapRings(THREE, g, mat, y0, y1, r, n) {
  const geo = new THREE.TorusGeometry(r, 0.0045, 6, 16);
  for (let i = 0; i <= n; i++) {
    const t = new THREE.Mesh(geo, mat);
    t.rotation.x = Math.PI / 2;
    t.position.y = y0 + ((y1 - y0) * i) / n;
    g.add(t);
  }
}

// ------------------------------------------------------------------------------------------------ swords
function sword(THREE, g, m, o) {
  const { from, tip, w, wTip, thick, gripFrom, gripTo, guardW, swept } = o;
  // blade: bright honed edges (outer plate) around a darker, slightly raised core
  const shoulder = tip - w * 1.7;
  g.add(mesh(THREE, plate(THREE, [[-w / 2, from], [w / 2, from], [wTip / 2, shoulder], [0, tip], [-wTip / 2, shoulder]], thick, o.chamfer ?? 0.008), m.edge));
  const iw = w * 0.62, iwt = wTip * 0.6;
  g.add(mesh(THREE, plate(THREE, [[-iw / 2, from], [iw / 2, from], [iwt / 2, shoulder - w * 0.2], [0, tip - w * 0.9], [-iwt / 2, shoulder - w * 0.2]], thick * 1.25, 0.004), m.blade));
  if (o.glowLine && m.glow) {
    const line = mesh(THREE, new THREE.BoxGeometry(thick * 1.45, (shoulder - from) * 0.8, w * 0.13), m.glow, 0, from + (shoulder - from) * 0.45, 0);
    g.add(line);
  }
  if (o.rust) {
    for (const [z, y, s] of [[-0.01, 0.24, 0.016], [0.012, 0.37, 0.012], [-0.006, 0.5, 0.014], [0.01, 0.6, 0.01]]) {
      const spot = mesh(THREE, new THREE.CylinderGeometry(s, s, thick * 1.4, 8), o.rust, 0, y, z);
      spot.rotation.z = Math.PI / 2;
      g.add(spot);
    }
  }
  // guard (in the blade plane: spans Z)
  if (swept) {
    const b = from;
    const s = new THREE.Shape();
    s.moveTo(-guardW, b + 0.032);
    s.quadraticCurveTo(-guardW * 0.5, b - 0.018, 0, b - 0.02);
    s.quadraticCurveTo(guardW * 0.5, b - 0.018, guardW, b + 0.032);
    s.lineTo(guardW * 0.9, b + 0.046);
    s.quadraticCurveTo(guardW * 0.45, b + 0.006, 0, b + 0.01);
    s.quadraticCurveTo(-guardW * 0.45, b + 0.006, -guardW * 0.9, b + 0.046);
    s.closePath();
    g.add(mesh(THREE, plate(THREE, s, 0.034, 0.006), m.guard));
  } else {
    g.add(mesh(THREE, new RoundedBoxGeometry(0.034, 0.03, guardW * 2, 2, 0.008), m.guard, 0, from - 0.005, 0));
  }
  if (o.gem && m.glow) {
    for (const sx of [1, -1]) {
      const gem = mesh(THREE, new THREE.OctahedronGeometry(0.016, 0), m.glow, sx * 0.016, from + 0.004, 0);
      gem.scale.set(0.6, 1.2, 1);
      g.add(gem);
    }
  }
  // grip + pommel
  const gripGeo = new THREE.CylinderGeometry(0.023, 0.024, gripTo - gripFrom, 14);
  g.add(mesh(THREE, gripGeo, m.grip, 0, (gripFrom + gripTo) / 2, 0));
  wrapRings(THREE, g, m.grip, gripFrom + 0.02, gripTo - 0.02, 0.0245, Math.round((gripTo - gripFrom) / 0.03));
  if (o.disc) {
    const d = mesh(THREE, new THREE.CylinderGeometry(0.048, 0.048, 0.022, 22), m.guard, 0, gripFrom - 0.035, 0);
    d.rotation.z = Math.PI / 2;
    g.add(d);
    if (m.glow) { const c = mesh(THREE, new THREE.CylinderGeometry(0.026, 0.026, 0.026, 18), m.glow, 0, gripFrom - 0.035, 0); c.rotation.z = Math.PI / 2; g.add(c); }
  } else {
    g.add(mesh(THREE, new THREE.SphereGeometry(o.pommel || 0.032, 14, 10), m.guard, 0, gripFrom - 0.022, 0));
  }
  return { tip: new THREE.Vector3(0, tip * 0.97, 0), mid: new THREE.Vector3(0, from + (tip - from) * 0.58, 0) };
}

// ------------------------------------------------------------------------------------------------ axes
function axe(THREE, g, m, o) {
  const { haftTo, headY, reach, h, thick } = o;
  // haft
  const haftGeo = new THREE.CylinderGeometry(0.021, 0.025, haftTo + 0.1, 14);
  g.add(mesh(THREE, haftGeo, m.wood, 0, (haftTo - 0.1) / 2, 0));
  g.add(mesh(THREE, new THREE.SphereGeometry(0.028, 12, 8), m.iron, 0, -0.1, 0));
  if (o.wrap) wrapRings(THREE, g, m.grip, -0.07, 0.12, 0.0255, 6);
  // eye
  g.add(mesh(THREE, new RoundedBoxGeometry(0.05, h * 0.62, 0.07, 2, 0.008), m.iron, 0, headY, 0));
  // crescent blade toward +Z
  const s = new THREE.Shape();
  s.moveTo(0.02, headY + 0.04);
  s.lineTo(reach * 0.42, headY + 0.03);
  s.quadraticCurveTo(reach * 0.8, headY + h * 0.42, reach, headY + h * 0.62);
  s.quadraticCurveTo(reach * 1.13, headY, reach, headY - h * 0.62);
  s.quadraticCurveTo(reach * 0.8, headY - h * 0.42, reach * 0.42, headY - 0.03);
  s.lineTo(0.02, headY - 0.04);
  s.closePath();
  g.add(mesh(THREE, plate(THREE, s, thick, 0.009), m.blade));
  if (o.rune && m.glow) { // glowing cracks through the blackened head
    g.add(mesh(THREE, plate(THREE, [[reach * 0.36, headY + 0.012], [reach * 0.78, headY + h * 0.2], [reach * 0.74, headY + h * 0.17], [reach * 0.4, headY - 0.002]], thick * 1.3, 0.001), m.glow));
    g.add(mesh(THREE, plate(THREE, [[reach * 0.5, headY - 0.01], [reach * 0.8, headY - h * 0.24], [reach * 0.76, headY - h * 0.26], [reach * 0.47, headY - 0.022]], thick * 1.3, 0.001), m.glow));
  }
  // edge strip (glowing on the Ember Axe, bright steel otherwise)
  const e = new THREE.Shape();
  e.moveTo(reach, headY + h * 0.62);
  e.quadraticCurveTo(reach * 1.13, headY, reach, headY - h * 0.62);
  e.lineTo(reach - 0.016, headY - h * 0.56);
  e.quadraticCurveTo(reach * 1.13 - 0.024, headY, reach - 0.016, headY + h * 0.56);
  e.closePath();
  g.add(mesh(THREE, plate(THREE, e, thick * 0.7, 0.003), m.glow || m.edge));
  // back: a poll (hatchet) or a spike (ember)
  if (o.spike) {
    g.add(mesh(THREE, plate(THREE, [[-0.02, headY + 0.035], [-o.spike, headY + 0.005], [-o.spike, headY - 0.005], [-0.02, headY - 0.035]], thick * 1.2, 0.004), m.blade));
  } else {
    g.add(mesh(THREE, new RoundedBoxGeometry(0.044, 0.056, 0.05, 2, 0.006), m.iron, 0, headY, -0.055));
  }
  // bands under the head
  for (const yy of [headY - h * 0.42, headY - h * 0.42 - 0.03]) {
    const band = mesh(THREE, new THREE.TorusGeometry(0.0255, 0.0045, 6, 16), m.guard, 0, yy, 0);
    band.rotation.x = Math.PI / 2;
    g.add(band);
  }
  return { tip: new THREE.Vector3(0, headY, reach * 1.02), mid: new THREE.Vector3(0, headY * 0.72, reach * 0.3) };
}

// ------------------------------------------------------------------------------------------------ hammer
function hammer(THREE, g, m) {
  const hy = 0.82;
  g.add(mesh(THREE, new THREE.CylinderGeometry(0.022, 0.027, 0.86, 14), m.grip, 0, 0.32, 0));
  wrapRings(THREE, g, m.guard, -0.08, 0.16, 0.027, 7);
  g.add(mesh(THREE, new THREE.SphereGeometry(0.032, 12, 8), m.guard, 0, -0.1, 0));
  // head: a heavy block crossing the top along Z, faces at ±Z
  g.add(mesh(THREE, new RoundedBoxGeometry(0.2, 0.17, 0.26, 2, 0.022), m.blade, 0, hy, 0));
  for (const sz of [1, -1]) {
    const face = mesh(THREE, new THREE.CylinderGeometry(0.088, 0.094, 0.032, 20), m.edge, 0, hy, sz * 0.143);
    face.rotation.x = Math.PI / 2;
    g.add(face);
    g.add(mesh(THREE, new THREE.BoxGeometry(0.212, 0.182, 0.018), m.guard, 0, hy, sz * 0.068));
  }
  if (m.glow) {
    for (const sx of [1, -1]) {
      const core = mesh(THREE, new THREE.SphereGeometry(0.036, 16, 10), m.glow, sx * 0.095, hy, 0);
      core.scale.set(0.5, 1, 1);
      g.add(core);
    }
  }
  const spike = mesh(THREE, new THREE.ConeGeometry(0.03, 0.075, 8), m.guard, 0, hy + 0.12, 0);
  g.add(spike);
  return { tip: new THREE.Vector3(0, hy, 0.16), mid: new THREE.Vector3(0, hy - 0.2, 0.08) };
}

export function buildWeapon(THREE, id, M) {
  const look = WEAPON_LOOK[id] || WEAPON_LOOK.rusty_shortsword;
  const group = new THREE.Group();
  group.name = `weapon_${id}`;
  const m = makeMats(THREE, M, look, id);
  let pts, scale = 1, twist = 0;
  switch (id) {
    case 'rusty_shortsword': {
      const rust = new THREE.MeshStandardMaterial({ color: '#6a3418', roughness: 0.95, metalness: 0.2 });
      pts = sword(THREE, group, m, { from: 0.12, tip: 0.74, w: 0.056, wTip: 0.05, thick: 0.012, gripFrom: -0.09, gripTo: 0.1, guardW: 0.085, rust, pommel: 0.03 });
      scale = 0.95;
      break;
    }
    case 'cobalt_blade':
      pts = sword(THREE, group, m, { from: 0.13, tip: 0.94, w: 0.048, wTip: 0.04, thick: 0.01, gripFrom: -0.1, gripTo: 0.11, guardW: 0.1, swept: true, glowLine: true, gem: true, chamfer: 0.007 });
      break;
    case 'sunforged_greatsword':
      pts = sword(THREE, group, m, { from: 0.2, tip: 1.34, w: 0.088, wTip: 0.074, thick: 0.015, gripFrom: -0.2, gripTo: 0.18, guardW: 0.155, swept: true, glowLine: true, gem: true, disc: true, chamfer: 0.012 });
      scale = 0.86;
      break;
    case 'miner_hatchet':
      pts = axe(THREE, group, m, { haftTo: 0.66, headY: 0.56, reach: 0.2, h: 0.2, thick: 0.016 });
      scale = 0.9;
      break;
    case 'ember_axe':
      pts = axe(THREE, group, m, { haftTo: 0.9, headY: 0.8, reach: 0.29, h: 0.3, thick: 0.02, spike: 0.12, wrap: true, rune: true });
      scale = 0.84;
      break;
    case 'void_hammer':
      pts = hammer(THREE, group, m);
      twist = Math.PI / 2;
      scale = 0.78;
      break;
    default:
      pts = sword(THREE, group, m, { from: 0.12, tip: 0.74, w: 0.056, wTip: 0.05, thick: 0.012, gripFrom: -0.09, gripTo: 0.1, guardW: 0.085 });
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { group, glintMats: [m.blade, m.edge], tip: pts.tip, mid: pts.mid, type: look.type, trail: look.trail, scale, twist };
}
