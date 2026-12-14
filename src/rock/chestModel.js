// BEDROCK VAULT — procedural vault chest, built to docs/MODELS.md:
//   chest_base: origin = floor center, 1.3 × 0.75 × 0.9 (W×H×D), front faces +Z
//   chest_lid:  origin = hinge line (back-top edge of the base), placed at (0, 0.75, −0.45);
//               spans z 0 → +0.9, y 0 → 0.35, x ±0.65; rotates about X (negative = opens)
// Wood planks (vertex-tinted), iron bands + rivets, gold trim, a gold lock plate with a glowing keyhole,
// a glowing seam where light leaks out, and a treasure heap inside. One merged mesh per material.
// OWNER: agent 2 (rock & rewards).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function prep(g, color) {
  let geo = g.index ? g.toNonIndexed() : g;
  geo.deleteAttribute('uv');
  if (color) {
    const c = new THREE.Color(color);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  return geo;
}
const box = (w, h, d, x, y, z, color) => prep(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

function merge(list) {
  const g = mergeGeometries(list, false);
  g.computeVertexNormals();
  return g;
}

function woodTint(rnd) {
  const base = new THREE.Color('#7a4a26');
  const hsl = {};
  base.getHSL(hsl);
  return new THREE.Color().setHSL(hsl.h + (rnd() - 0.5) * 0.02, hsl.s * (0.85 + rnd() * 0.25), hsl.l * (0.72 + rnd() * 0.45));
}

export function createChestMaterials() {
  const wood = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.78, metalness: 0, flatShading: true });
  wood.name = 'Wood';
  const iron = new THREE.MeshStandardMaterial({ color: '#34353c', roughness: 0.42, metalness: 0.85, flatShading: true });
  iron.name = 'Iron';
  const gold = new THREE.MeshStandardMaterial({ color: '#f0b54a', roughness: 0.26, metalness: 1, emissive: '#5a3300', emissiveIntensity: 0.55, flatShading: true });
  gold.name = 'Gold';
  const seam = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf7a').multiplyScalar(2.2), toneMapped: false });
  seam.name = 'Emissive_Seam';
  const gem = new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff9a3c', emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.2, flatShading: true });
  gem.name = 'Emissive_Gem';
  const interior = new THREE.MeshStandardMaterial({ color: '#2a170b', roughness: 0.95, metalness: 0 });
  interior.name = 'Interior';
  return { wood, iron, gold, seam, gem, interior };
}

/** Build { base, lid } groups (lid already positioned at its hinge inside `root`). */
export function buildChest(mats, seed = 7) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const W = 1.3, H = 0.75, D = 0.9;
  const base = new THREE.Group();
  base.name = 'chest_base';
  const lid = new THREE.Group();
  lid.name = 'chest_lid';
  lid.position.set(0, H, -D / 2);

  // ------------------------------------------------------------------ base: wood planks
  const wood = [];
  const iw = W - 0.08, id = D - 0.08, wallT = 0.055, y0 = 0.06, wallH = H - y0 - 0.02;
  const planks = 4, ph = wallH / planks;
  for (let i = 0; i < planks; i++) {
    const y = y0 + ph * (i + 0.5);
    wood.push(box(iw, ph - 0.008, wallT, 0, y, id / 2 - wallT / 2, woodTint(rnd)));        // front
    wood.push(box(iw, ph - 0.008, wallT, 0, y, -id / 2 + wallT / 2, woodTint(rnd)));       // back
    wood.push(box(wallT, ph - 0.008, id - 2 * wallT, iw / 2 - wallT / 2, y, 0, woodTint(rnd)));  // right
    wood.push(box(wallT, ph - 0.008, id - 2 * wallT, -iw / 2 + wallT / 2, y, 0, woodTint(rnd))); // left
  }
  wood.push(box(iw, 0.05, id, 0, y0 + 0.025, 0, '#4a2c14'));                            // floor
  // dark backing behind the plank gaps
  wood.push(box(iw - 0.02, wallH, id - 0.02, 0, y0 + wallH / 2, 0, '#1c0f06'));
  base.add(new THREE.Mesh(merge(wood), mats.wood));

  // ------------------------------------------------------------------ base: iron
  const iron = [];
  iron.push(box(W, 0.07, D, 0, 0.035, 0));                                                // plinth
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) iron.push(box(0.14, 0.05, 0.14, sx * (W / 2 - 0.08), 0.02, sz * (D / 2 - 0.08))); // feet
  const strapX = [-0.38, 0.38];
  for (const x of strapX) {
    iron.push(box(0.1, H - 0.08, 0.025, x, (H - 0.08) / 2 + 0.06, id / 2 + 0.012));       // front straps
    iron.push(box(0.1, H - 0.08, 0.025, x, (H - 0.08) / 2 + 0.06, -id / 2 - 0.012));      // back straps
  }
  for (const x of [-1, 1]) iron.push(box(0.025, H - 0.08, 0.1, x * (iw / 2 + 0.012), (H - 0.08) / 2 + 0.06, 0)); // side straps
  // horizontal band near the bottom
  iron.push(box(iw + 0.05, 0.06, 0.02, 0, 0.16, id / 2 + 0.01));
  iron.push(box(iw + 0.05, 0.06, 0.02, 0, 0.16, -id / 2 - 0.01));
  iron.push(box(0.02, 0.06, id + 0.05, iw / 2 + 0.01, 0.16, 0));
  iron.push(box(0.02, 0.06, id + 0.05, -iw / 2 - 0.01, 0.16, 0));
  // rivets
  const rivet = new THREE.SphereGeometry(0.016, 6, 4);
  for (const x of strapX) for (let k = 0; k < 4; k++) {
    const y = 0.22 + k * 0.15;
    iron.push(prep(rivet.clone().translate(x - 0.025, y, id / 2 + 0.026)));
    iron.push(prep(rivet.clone().translate(x + 0.025, y, id / 2 + 0.026)));
  }
  // side handles
  for (const sx of [-1, 1]) {
    const handle = new THREE.TorusGeometry(0.08, 0.014, 6, 12, Math.PI);
    handle.rotateY(Math.PI / 2);
    handle.rotateX(Math.PI);
    iron.push(prep(handle.translate(sx * (iw / 2 + 0.045), 0.5, 0)));
    iron.push(box(0.03, 0.05, 0.05, sx * (iw / 2 + 0.03), 0.5, 0.08));
    iron.push(box(0.03, 0.05, 0.05, sx * (iw / 2 + 0.03), 0.5, -0.08));
  }
  base.add(new THREE.Mesh(merge(iron), mats.iron));

  // ------------------------------------------------------------------ base: gold trim + lock plate
  const gold = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    gold.push(box(0.06, H - 0.07, 0.025, sx * (iw / 2 - 0.02), (H - 0.07) / 2 + 0.07, sz * (id / 2 + 0.013)));
    gold.push(box(0.025, H - 0.07, 0.06, sx * (iw / 2 + 0.013), (H - 0.07) / 2 + 0.07, sz * (id / 2 - 0.02)));
    const cap = new THREE.OctahedronGeometry(0.045, 0);
    gold.push(prep(cap.translate(sx * (iw / 2 + 0.005), H - 0.01, sz * (id / 2 + 0.005))));
  }
  gold.push(box(iw + 0.06, 0.035, 0.03, 0, H - 0.03, id / 2 + 0.016));   // top rim
  gold.push(box(iw + 0.06, 0.035, 0.03, 0, H - 0.03, -id / 2 - 0.016));
  gold.push(box(0.03, 0.035, id + 0.06, iw / 2 + 0.016, H - 0.03, 0));
  gold.push(box(0.03, 0.035, id + 0.06, -iw / 2 - 0.016, H - 0.03, 0));
  // lock plate (shield) + bevel frame
  const shield = new THREE.Shape();
  shield.moveTo(-0.13, 0.13); shield.lineTo(0.13, 0.13); shield.lineTo(0.13, -0.03);
  shield.quadraticCurveTo(0.12, -0.12, 0, -0.17); shield.quadraticCurveTo(-0.12, -0.12, -0.13, -0.03); shield.closePath();
  const plate = new THREE.ExtrudeGeometry(shield, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 1, curveSegments: 6 });
  gold.push(prep(plate.translate(0, H - 0.2, id / 2 + 0.018)));
  base.add(new THREE.Mesh(merge(gold), mats.gold));

  // keyhole + leaking seam (glow)
  const glow = [];
  glow.push(prep(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 12).rotateX(Math.PI / 2).translate(0, H - 0.17, id / 2 + 0.056)));
  glow.push(box(0.016, 0.06, 0.01, 0, H - 0.21, id / 2 + 0.056));
  glow.push(box(iw - 0.04, 0.012, 0.008, 0, H - 0.006, id / 2 - 0.004));
  glow.push(box(0.008, 0.012, id - 0.06, iw / 2 - 0.004, H - 0.006, 0));
  glow.push(box(0.008, 0.012, id - 0.06, -iw / 2 + 0.004, H - 0.006, 0));
  const seamMesh = new THREE.Mesh(merge(glow), mats.seam);
  base.add(seamMesh);

  // ------------------------------------------------------------------ treasure inside
  const coins = [];
  const coin = new THREE.CylinderGeometry(0.042, 0.042, 0.012, 10);
  for (let k = 0; k < 70; k++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
    const x = Math.cos(a) * r * (iw / 2 - 0.12), z = Math.sin(a) * r * (id / 2 - 0.1);
    const heap = 1 - r * r;
    const c = coin.clone().rotateX((rnd() - 0.5) * 1.2).rotateZ((rnd() - 0.5) * 1.2).translate(x, 0.44 + heap * 0.2 + rnd() * 0.03, z);
    coins.push(prep(c));
  }
  coins.push(prep(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(iw * 0.92, 0.36, id * 0.9).translate(0, 0.4, 0)));
  base.add(new THREE.Mesh(merge(coins), mats.gold));
  const gems = [];
  for (let k = 0; k < 7; k++) {
    const g = new THREE.OctahedronGeometry(0.04 + rnd() * 0.03, 0).scale(1, 1.4, 1);
    g.rotateY(rnd() * 3).rotateZ((rnd() - 0.5) * 0.8);
    gems.push(prep(g.translate((rnd() - 0.5) * (iw - 0.35), 0.6 + rnd() * 0.05, (rnd() - 0.5) * (id - 0.3))));
  }
  base.add(new THREE.Mesh(merge(gems), mats.gem));

  // ------------------------------------------------------------------ lid (hinge-local)
  const R = D / 2, sy = 0.35 / R, LW = W - 0.04;
  const barrel = (r, len, x) => {
    const g = new THREE.CylinderGeometry(r, r, len, 10, 1, false, 0, Math.PI);
    g.rotateZ(Math.PI / 2);
    g.scale(1, sy, 1);
    g.translate(x, 0, R);
    return g;
  };
  const lwood = [];
  {
    const g = barrel(R, LW, 0).toNonIndexed();
    g.deleteAttribute('uv');
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const tints = Array.from({ length: 10 }, () => woodTint(rnd));
    for (let f = 0; f < pos.count / 3; f++) {
      let cy = 0, cz = 0;
      for (let k = 0; k < 3; k++) { cy += pos.getY(f * 3 + k); cz += pos.getZ(f * 3 + k); }
      const th = Math.atan2(cy / 3 / sy, cz / 3 - R);
      const c = tints[Math.max(0, Math.min(9, Math.floor((th / Math.PI) * 10)))];
      for (let k = 0; k < 3; k++) { col[(f * 3 + k) * 3] = c.r; col[(f * 3 + k) * 3 + 1] = c.g; col[(f * 3 + k) * 3 + 2] = c.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    lwood.push(g);
  }
  lwood.push(box(LW - 0.04, 0.02, D - 0.04, 0, 0.012, R, '#3a2210'));   // underside
  lid.add(new THREE.Mesh(merge(lwood), mats.wood));

  const liron = [];
  for (const x of strapX) liron.push(prep(barrel(R + 0.014, 0.1, x)));
  for (const x of strapX) for (let k = 0; k < 5; k++) {
    const th = (k + 0.5) / 5 * Math.PI;
    liron.push(prep(rivet.clone().translate(x, Math.sin(th) * (R + 0.024) * sy, R + Math.cos(th) * (R + 0.024))));
  }
  lid.add(new THREE.Mesh(merge(liron), mats.iron));

  const lgold = [];
  for (const sx of [-1, 1]) lgold.push(prep(barrel(R + 0.02, 0.035, sx * (LW / 2 - 0.0175))));
  lgold.push(box(W, 0.035, 0.035, 0, 0.018, D - 0.005));     // front edge
  lgold.push(box(W, 0.035, 0.035, 0, 0.018, 0.005));         // back edge
  lgold.push(box(0.12, 0.17, 0.028, 0, -0.035, D + 0.012));  // hasp
  lgold.push(prep(new THREE.TorusGeometry(0.03, 0.009, 6, 12).translate(0, -0.1, D + 0.03)));
  lgold.push(prep(new THREE.CylinderGeometry(0.075, 0.09, 0.03, 8).translate(0, 0.348, R)));  // crest seat
  lid.add(new THREE.Mesh(merge(lgold), mats.gold));
  const crest = new THREE.Mesh(prep(new THREE.OctahedronGeometry(0.075, 0).scale(1, 1.3, 1).translate(0, 0.42, R)), mats.gem);
  lid.add(crest);

  for (const g of [base, lid]) g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  seamMesh.castShadow = false;
  return { base, lid, seamMesh, crest };
}
