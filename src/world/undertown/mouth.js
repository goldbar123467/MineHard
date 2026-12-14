// BEDROCK VAULT — the Undertown tunnel mouth in the MINE (angle 0, right behind the spawn): a timber portal (GLB
// 'tunnel_arch'), a warm golden rock tube with a rail line running into it, two little town street lamps, bunting,
// flower planters and the "Undertown" board (sign atlas). Built from the cavern's shared materials (M.*) so the
// cavern's static batch absorbs it; only the sign face (focus glow), the lantern glass and the tube rails are their
// own draw calls. Also builds Undertown's exit tunnel back to the mine (same parts, Undertown side).
// OWNER: undertown agent.

import * as THREE from 'three';
import { makeTunnelArch, makeBunting } from '../rooms/models.js';
import { buildTunnel } from '../rooms/tunnel.js';
import { makeLantern, merge } from '../props.js';
import { M as CM } from '../mats.js';
import { atlasPlane } from './textures.js';

const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };

/** A small street lamp made of cavern materials: iron post + crook arm + a hanging lantern (glass shared). */
function streetLamp(glass) {
  const g = new THREE.Group(); g.name = 'town-lamp';
  const iron = merge([
    [new THREE.CylinderGeometry(0.18, 0.22, 0.26, 8), T(0, 0.13, 0)],
    [new THREE.CylinderGeometry(0.05, 0.07, 2.9, 8), T(0, 1.6, 0)],
    [new THREE.CylinderGeometry(0.09, 0.06, 0.1, 8), T(0, 3.07, 0)],
    [new THREE.TorusGeometry(0.28, 0.025, 5, 12, Math.PI), T(0.28, 3.1, 0, 0, 0, 0)],
    [new THREE.CylinderGeometry(0.02, 0.02, 0.16, 4), T(0.56, 3.02, 0)],
  ]);
  g.add(mesh(iron, CM.darkIron()));
  const lan = makeLantern();
  lan.group.position.set(0.56, 2.94, 0);
  lan.group.traverse((o) => { if (o.isMesh && o.name === 'glass') o.material = glass; });
  g.add(lan.group);
  return g;
}

/** Flower planter (cavern plank + paint colours, all plain → baked on the Lambert tiers). */
function flowerBox() {
  const g = new THREE.Group(); g.name = 'planter';
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.4, 0.45).translate(0, 0.2, 0), CM.plank()));
  const parts = [], parts2 = [];
  for (let i = 0; i < 6; i++) {
    parts.push([new THREE.SphereGeometry(0.09, 6, 4), T(-0.33 + i * 0.13, 0.45 + (i % 2) * 0.04, (i % 3 - 1) * 0.08)]);
    if (i % 2) parts2.push([new THREE.SphereGeometry(0.08, 6, 4), T(-0.3 + i * 0.12, 0.5, 0.1)]);
  }
  g.add(mesh(merge(parts), CM.paintRed(), false), mesh(merge(parts2), CM.hazard(), false));
  return g;
}

/**
 * Build a tunnel (arch + tube + sign) at a frame. opts: { ctx, M (town mats), key (atlas slot), glow, lantern, ambient,
 * rails, dish: { material, colorAt }, detail, sprites, statik, live, swap }.
 * Returns { arch, tun, signMat, signFace (mesh), glass }.
 */
export function buildTownTunnel(f, opts) {
  const { M, key, statik, live, swap } = opts;
  const arch = makeTunnelArch();
  arch.position.copy(f.origin); arch.rotation.y = f.yaw;
  statik.add(arch);
  const tun = buildTunnel({
    frame: f, path: opts.path, detail: opts.detail, rails: !!opts.rails, dish: opts.dish, sprites: opts.sprites,
    lanternColor: opts.lantern ?? '#ffb060', glowColor: opts.glow ?? '#ffc060', glowIntensity: opts.glowI ?? 2.2, glowSprite: 0.42,
    ambient: opts.ambient ?? '#7a6250',
  });
  statik.add(tun.group); live.add(tun.live);
  // the board above the portal (wood box + atlas face), tilted toward the player
  const signMat = M.sign.clone(); signMat.name = 'TownSignFocus';
  signMat.emissiveIntensity = 0.5;
  const boardW = 3.1, aspect = M.atlas.uv(key).aspect, boardH = boardW / aspect;
  // board + iron posts batch with the static decor; the face is its own mesh (focus glow), same transform
  const sign = new THREE.Group(); sign.name = 'town-tunnel-sign';
  sign.add(mesh(new THREE.BoxGeometry(boardW + 0.16, boardH + 0.16, 0.08).translate(0, boardH / 2, 0), CM.darkWood(), false));
  sign.add(mesh(merge([[new THREE.BoxGeometry(0.05, boardH + 0.4, 0.05), T(-boardW * 0.38, boardH / 2 - 0.15, -0.06)], [new THREE.BoxGeometry(0.05, boardH + 0.4, 0.05), T(boardW * 0.38, boardH / 2 - 0.15, -0.06)]]), CM.darkIron(), false));
  f.toWorld(0, 3.74, 0.52, sign.position);
  sign.rotation.set(0.16, f.yaw, 0, 'YXZ');
  statik.add(sign);
  const face = new THREE.Mesh(atlasPlane(M.atlas, key, boardW, boardH), signMat);
  face.name = 'town-tunnel-sign-face';
  face.position.copy(sign.position); face.rotation.copy(sign.rotation);
  face.translateY(boardH / 2); face.translateZ(0.045);
  live.add(face);
  const out = { arch, tun, signMat, sign, glass: tun.lanternGlass };
  // Blender arch: open its dark back wall and paint the name onto its built-in board
  swap?.('tunnel_arch', arch, (g) => {
    arch.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(arch.matrixWorld).invert();
    g.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const names = [].concat(o.material).map((m) => m?.name || '').join('|');
      if (/Soot|Black|Dark/i.test(names) && b.max.z < -0.55 && b.max.y - b.min.y > 1.5 && Math.abs(b.max.x - b.min.x) < 2.6) o.visible = false;
    });
    const gf = new THREE.Mesh(atlasPlane(M.atlas, key, 1.96, 1.96 / aspect), signMat);
    gf.position.set(0, 3.5, 0.746); gf.userData.noBatch = true;
    arch.add(gf);
    sign.visible = false; face.visible = false;
  });
  return out;
}

/** The mine-side Undertown mouth. `frame` from mouths.js townMouthFrame(). Returns { statik, live, signMat, glass }. */
export function buildMineMouth(ctx, M, frame, { detail = 1, lowTier = false, swap, dish }) {
  const statik = new THREE.Group(); statik.name = 'undertown-mouth';
  const live = new THREE.Group(); live.name = 'undertown-mouth-live';
  const f = frame;
  const t = buildTownTunnel(f, {
    M, key: 'mouth', statik, live, swap, detail, sprites: !lowTier, rails: true, dish,
    lantern: '#ffb868', glow: '#ffc46a', glowI: 2.4, ambient: '#806650',
    path: [[0, 0, 0.3], [0, 0, -2.4], [0.2, 0.05, -5.0], [1.1, 0.2, -7.8], [2.8, 0.45, -10.0]],
  });
  const glass = t.glass; // one shared emissive glass for every lantern at this mouth
  const L = (x, y, z) => f.toWorld(x, y, z);
  // street lamps flanking the portal, arms leaning over the path
  for (const s of [-1, 1]) {
    const lamp = streetLamp(glass);
    lamp.position.copy(L(s * 2.45, 0, 0.95));
    lamp.rotation.y = f.yaw + (s < 0 ? 0 : Math.PI);
    statik.add(lamp);
    const p = L(s * 2.45, 0, 0.95); ctx.addCollider({ x: p.x, z: p.z, r: 0.22 });
  }
  // bunting across the top of the portal + flower planters at its feet
  statik.add(makeBunting(L(-1.7, 3.25, 0.9), L(1.7, 3.25, 0.9), { sag: 0.38, spacing: 0.34, colors: ['#e8b931', '#c0392b', '#efe2c4', '#2a8c82'] }));
  for (const s of [-1, 1]) {
    const pb = flowerBox();
    pb.position.copy(L(s * 2.05, 0, 0.35)); pb.rotation.y = f.yaw;
    statik.add(pb);
  }
  return { statik, live, signMat: t.signMat, glass, tun: t.tun };
}
