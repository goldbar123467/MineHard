// BEDROCK VAULT — the giant rock. OWNER: agent 2 (rock & rewards).
//
// Interface used by other modules:
//   rock.raycast(origin: Vector3, dir: Vector3, maxDist) → { point, normal, distance, weakSpot: index|null } | null
//   rock.isDamageable()            false while broken / during the rise animation
//   rock.surfacePointToward(pos)   → { point, normal }: first rock-surface point on the HORIZONTAL line from world point
//                                  `pos` toward the rock's vertical axis (x=0,z=0) at height pos.y. Machines aim here.
//   rock.relocateWeakSpot(i)       move weak spot i after it was hit
//   rock.getRadius()               current collider radius
//   rock.object3D
// Reacts to events: rock:hit, rock:break, rock:layerStart. Reads ctx.state.rock every frame for hp → damage stage.

import * as THREE from 'three';
import { layerDef } from '../core/data.js';

export function create(ctx) {
  const { scene, state } = ctx;
  const group = new THREE.Group();
  scene.add(group);
  let mesh = null;
  let rising = 0;
  const collider = ctx.addCollider({ x: 0, z: 0, r: 5 });
  const weak = [];
  const raycaster = new THREE.Raycaster();

  function build() {
    if (mesh) { group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    const L = layerDef(state.rock.tier, state.rock.layer);
    const geo = new THREE.IcosahedronGeometry(1, 3);
    geo.scale(L.radius, L.height / 2, L.radius);
    geo.translate(0, L.height / 2 - 0.3, 0);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: L.colors.rock, roughness: 0.9, flatShading: true }));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    collider.r = L.radius + 0.1;
  }

  function syncPhase() {
    const broken = state.rock.phase !== 'intact';
    group.visible = !broken;
    collider.enabled = !broken;
  }

  function surfacePointToward(pos) {
    const L = layerDef(state.rock.tier, state.rock.layer);
    const target = new THREE.Vector3(0, pos.y ?? L.height * 0.4, 0);
    const dir = new THREE.Vector3(pos.x, target.y, pos.z).sub(target).normalize();
    raycaster.set(target.clone().addScaledVector(dir, L.radius * 3), dir.clone().negate());
    const hit = mesh && raycaster.intersectObject(mesh, false)[0];
    if (hit) return { point: hit.point.clone(), normal: dir.clone() };
    return { point: target.addScaledVector(dir, L.radius), normal: dir };
  }

  function randomSurfacePoint() {
    const L = layerDef(state.rock.tier, state.rock.layer);
    const a = (Math.random() - 0.5) * Math.PI * 1.2; // front-facing half
    const y = 1.0 + Math.random() * 2.2;
    const p = new THREE.Vector3(Math.sin(a) * 10, y, Math.cos(a) * 10);
    return surfacePointToward(p);
  }

  function syncWeakSpots() {
    const want = state.rock.phase === 'intact' ? ctx.cards.getModifiers().weakSpots : 0;
    while (weak.length < want) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe26b' }));
      scene.add(m); weak.push(m); place(weak.length - 1);
    }
    while (weak.length > want) { const m = weak.pop(); scene.remove(m); }
  }
  function place(i) { const s = randomSurfacePoint(); weak[i].position.copy(s.point); }

  function raycast(origin, dir, maxDist) {
    if (!mesh || !isDamageable()) return null;
    raycaster.set(origin, dir); raycaster.far = maxDist;
    const hit = raycaster.intersectObject(mesh, false)[0];
    if (!hit) return null;
    const normal = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
    let weakSpot = null;
    weak.forEach((m, i) => { if (m.position.distanceTo(hit.point) < 0.55) weakSpot = i; });
    return { point: hit.point.clone(), normal, distance: hit.distance, weakSpot };
  }

  function isDamageable() { return state.rock.phase === 'intact' && rising <= 0; }

  ctx.events.on('rock:layerStart', ({ fromLoad }) => { build(); syncPhase(); rising = fromLoad ? 0 : 0.8; weak.forEach((_, i) => place(i)); });
  ctx.events.on('rock:break', () => { syncPhase(); syncWeakSpots(); });
  ctx.events.on('cards:changed', () => syncWeakSpots());

  function update(dt) {
    if (rising > 0) { rising -= dt; group.position.y = -Math.max(0, rising) * 4; }
    if (mesh) {
      const frac = state.rock.hp / state.rock.maxHp;
      mesh.material.color.set(layerDef(state.rock.tier, state.rock.layer).colors.rock).multiplyScalar(0.55 + 0.45 * frac);
    }
    syncWeakSpots();
  }

  return { object3D: group, raycast, isDamageable, surfacePointToward, relocateWeakSpot: place, getRadius: () => collider.r, update };
}
