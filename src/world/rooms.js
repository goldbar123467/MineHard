// BEDROCK VAULT — the rooms off the mine + the tunnels to them. OWNER: world/rooms agent.
// Builds: 3 tunnel mouths in the mine's cavern wall (TUNNELS) with signs + an E prompt to travel; a room shell for
// each room zone (ZONES: arena / factory / market) with its exit tunnel back to the mine; per-room lighting & mood.
// Gameplay inside rooms is owned elsewhere: The Deep → src/arena/, Polishing Works + Gem Market → src/gems/.
//
//   ctx.rooms.root(zoneId)     THREE.Group for that room's contents (gameplay modules add their objects here)
//   ctx.rooms.anchor(zoneId, name) → THREE.Vector3   named spots (see ANCHORS) for stations / NPCs / spawn holes
// Constraint: never change the scene's light count at runtime (shader recompiles). Low tier: no extra lights.

import * as THREE from 'three';
import { ZONES, TUNNELS, tunnelPos, ARENA } from '../core/data.js';

export function create(ctx) {
  const roots = {};
  const anchors = {};
  for (const [id, Z] of Object.entries(ZONES)) {
    if (Z.kind !== 'room') continue;
    const g = new THREE.Group(); g.name = `room-${id}`;
    g.position.set(Z.center.x, 0, Z.center.z);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(Z.hw * 2, 0.2, Z.hd * 2), new THREE.MeshStandardMaterial({ color: id === 'arena' ? '#3a302a' : '#4a4038', roughness: 0.95 }));
    floor.position.y = -0.1; floor.receiveShadow = true;
    const wallMat = new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 1, side: THREE.BackSide });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(Z.hw * 2, Z.ceiling, Z.hd * 2), wallMat);
    shell.position.y = Z.ceiling / 2;
    g.add(floor, shell);
    ctx.scene.add(g);
    roots[id] = g;
    anchors[id] = {};
    // exit tunnel back to the mine
    const ex = Z.exit;
    const arch = new THREE.Mesh(new THREE.BoxGeometry(3, 3.2, 0.4), new THREE.MeshStandardMaterial({ color: '#5a3a20', emissive: '#2a1206' }));
    arch.position.set(ex.x, 1.6, ex.z + 0.4);
    ctx.scene.add(arch);
  }
  // named anchors gameplay modules use (relative to the room center)
  const A = (zone, name, x, z, y = 0) => { anchors[zone][name] = new THREE.Vector3(ZONES[zone].center.x + x, y, ZONES[zone].center.z + z); };
  ARENA.spawnHoles.forEach(([x, z], i) => A('arena', `spawn${i}`, x, z));
  A('factory', 'bay0', -5, -5); A('factory', 'bay1', 0, -5); A('factory', 'bay2', 5, -5);
  A('market', 'jeweler', -6, -4.5); A('market', 'collector', 0, -4.5); A('market', 'trader', 6, -4.5);

  // tunnel mouths in the mine
  for (const t of TUNNELS) {
    const p = tunnelPos(t);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(3, 3.2, 0.6), new THREE.MeshStandardMaterial({ color: '#4a3020', emissive: '#180a04' }));
    mouth.position.set(p.x, 1.6, p.z);
    mouth.rotation.y = Math.atan2(-p.x, -p.z);
    ctx.scene.add(mouth);
  }

  function start() {
    for (const t of TUNNELS) {
      const p = tunnelPos(t);
      ctx.interact.register({ id: t.id, zone: 'mine', position: new THREE.Vector3(p.x, 1, p.z), radius: 3.2,
        prompt: () => `Enter ${t.label} — ${t.blurb}`, onInteract: () => ctx.zones.travel(t.to) });
    }
    for (const [id, Z] of Object.entries(ZONES)) {
      if (Z.kind !== 'room') continue;
      ctx.interact.register({ id: `exit-${id}`, zone: id, position: new THREE.Vector3(Z.exit.x, 1, Z.exit.z), radius: 3,
        prompt: () => 'Back to the mine', onInteract: () => ctx.zones.travel('mine') });
    }
  }

  return { start, root: (id) => roots[id], anchor: (zone, name) => anchors[zone]?.[name]?.clone() };
}
