// BEDROCK VAULT — The Deep: cheap 3D overlays for monsters. OWNER: arena agent.
// Two InstancedMeshes for every monster at once (2 draw calls total, nothing allocated per frame):
//   blob shadows  soft dark discs under each monster (grounds them on the low tier, which has no shadow maps)
//   HP bars       camera-facing bars over damaged monsters (dark back + coloured fill, left-anchored)
//
//   const ov = createOverlays(ctx, capacity)
//   ov.begin()                         once per frame before adding
//   ov.blob(x, z, radius, strength)    strength 0..1 scales the disc
//   ov.bar(x, y, z, frac, width)       frac 0..1
//   ov.end()

import * as THREE from 'three';

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createOverlays(ctx, capacity) {
  const blobGeo = new THREE.PlaneGeometry(1, 1);
  blobGeo.rotateX(-Math.PI / 2);
  const blobMat = new THREE.MeshBasicMaterial({ name: 'ArenaBlob', color: '#000000', map: blobTexture(), transparent: true, opacity: 0.6, depthWrite: false });
  const blobs = new THREE.InstancedMesh(blobGeo, blobMat, capacity);
  blobs.name = 'arena-blobs';
  blobs.frustumCulled = false;
  blobs.renderOrder = 1;
  blobs.count = 0;

  const barGeo = new THREE.PlaneGeometry(1, 1);
  const barMat = new THREE.MeshBasicMaterial({ name: 'ArenaHpBar', color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const bars = new THREE.InstancedMesh(barGeo, barMat, capacity * 2);
  bars.name = 'arena-hpbars';
  bars.frustumCulled = false;
  bars.renderOrder = 12;
  bars.count = 0;
  const BG = new THREE.Color('#1a0d0b'), HI = new THREE.Color('#ff4a2e'), LO = new THREE.Color('#ffcf3a'), tmpC = new THREE.Color();
  for (let i = 0; i < capacity * 2; i++) bars.setColorAt(i, BG); // creates instanceColor before the first compile
  ctx.scene.add(blobs, bars);

  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q0 = new THREE.Quaternion(), right = new THREE.Vector3();
  let nb = 0, nbar = 0;

  function begin() {
    nb = 0; nbar = 0;
    right.set(1, 0, 0).applyQuaternion(ctx.camera.quaternion);
  }
  function blob(x, z, r, k = 1) {
    if (nb >= capacity || k <= 0.01) return;
    const d = r * 2.6 * k;
    m4.compose(p.set(x, 0.025, z), q0, s.set(d, 1, d));
    blobs.setMatrixAt(nb++, m4);
  }
  function bar(x, y, z, frac, w = 0.8) {
    if (nbar + 2 > capacity * 2) return;
    const h = 0.085, f = Math.max(0, Math.min(1, frac));
    const cq = ctx.camera.quaternion;
    m4.compose(p.set(x, y, z), cq, s.set(w + 0.05, h + 0.045, 1));
    bars.setMatrixAt(nbar, m4); bars.setColorAt(nbar, BG); nbar++;
    if (f > 0.001) {
      const off = -(1 - f) * w * 0.5;
      m4.compose(p.set(x + right.x * off, y + right.y * off, z + right.z * off), cq, s.set(w * f, h, 1));
      tmpC.copy(LO).lerp(HI, Math.min(1, f * 1.6));
      bars.setMatrixAt(nbar, m4); bars.setColorAt(nbar, tmpC); nbar++;
    }
  }
  function end() {
    blobs.count = nb;
    bars.count = nbar;
    blobs.visible = nb > 0; // no empty draw calls in the other zones
    bars.visible = nbar > 0;
    if (nb) blobs.instanceMatrix.needsUpdate = true;
    if (nbar) { bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true; }
  }
  function clear() { blobs.count = 0; bars.count = 0; blobs.visible = false; bars.visible = false; }
  clear();

  return { begin, blob, bar, end, clear };
}
