// BEDROCK VAULT — shadow casters follow the zone. OWNER: lead.
//
// The one shadow-casting light (the cavern's key spot) moves into whichever room the player is in. A spot's shadow
// frustum is a pyramid, and in big rooms it is very wide (Undertown's is ~150° and tilted toward the mine), so far
// zones — the mine, the other rooms, their machines — fell inside it and were re-rendered into the shadow map every
// frame: 339 of 488 draw calls in Undertown on High. Here every mesh that casts is tagged with the zone it stands in
// and only the current zone's meshes keep casting. Rescanned on every zone change and every ~1.5 s (new machines,
// carts that roll between zones). Flipping castShadow changes no shader program, so it costs nothing to toggle.
//   Also: casters smaller than ~12 cm (bolts, rivets, tiny trims) stop casting — at the shadow map's texel size
//   their shadows are sub-pixel noise, but each one is a draw call in the shadow pass. Glowing parts (Emissive_* /
//   additive / merged gem glows) don't cast either: a lamp, a jar of gems or a blueprint node throws light, not shade.
import * as THREE from 'three';
import { ZONES } from '../core/data.js';

const ROOMS = Object.entries(ZONES).filter(([, z]) => z.kind === 'room');
/** Which zone a world position belongs to (rooms by their box + a margin for tunnels and walls; else the mine). */
export function zoneAt(x, z, pad = 14) {
  for (let i = 0; i < ROOMS.length; i++) {
    const Z = ROOMS[i][1];
    if (Math.abs(x - Z.center.x) <= Z.hw + pad && Math.abs(z - Z.center.z) <= Z.hd + pad) return ROOMS[i][0];
  }
  return 'mine';
}

const sph = new THREE.Sphere();
const MIN_RADIUS = 0.12;
function glowOnly(o) {
  const m = o.material;
  if (!m || Array.isArray(m)) return false;
  return /^Emissive_|^GemGlowMerged$/.test(m.name || '') || m.blending === THREE.AdditiveBlending || (o.name || '').endsWith('_glow');
}

export function createShadowZones(scene) {
  let zone = null, wait = 0, casting = 0;
  function visit(o) {
    if (!o.isMesh) return;                         // Mesh, InstancedMesh, SkinnedMesh
    const ud = o.userData;
    if (ud.castBase === undefined) ud.castBase = !!o.castShadow && !glowOnly(o);
    if (!ud.castBase) return;
    let bs;
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); bs = o.boundingSphere; } else {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      bs = o.geometry.boundingSphere;
    }
    sph.copy(bs).applyMatrix4(o.matrixWorld);
    o.castShadow = sph.radius >= MIN_RADIUS && zoneAt(sph.center.x, sph.center.z) === zone;
    if (o.castShadow) casting++;
  }
  return {
    /** call every frame with the current zone id; rescans on change and every 1.5 s */
    update(dt, current) {
      wait -= dt;
      if (current === zone && wait > 0) return;
      zone = current; wait = 1.5; casting = 0;
      scene.traverse(visit);
    },
    get casting() { return casting; },
  };
}
