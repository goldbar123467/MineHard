// BEDROCK VAULT — tiny event bus. OWNER: lead.
//
// Canonical events (payloads are plain objects):
//   game:start          {}                                   first click on the title screen
//   player:swing        { swingIndex }                       swing animation begins (pickaxe, in the mine)
//   player:attack       { swingIndex, weapon }               weapon swing begins (The Deep; plays 'slash', not the whoosh)
//   player:impact       { hit, weak, crit, echo }            swing reached its impact frame (emitted by combat)
//   player:step         { sprint }                           footstep
//   rock:hit            { amount, point, normal, source, weak, crit, veinShatter, hpFrac, layerIndex, tier, machine }
//                         source: 'player' | 'echo' | 'vein' | 'machine'   (point/normal are THREE.Vector3)
//   rock:miss           { point? }                           swing landed on nothing / cave wall
//   rock:vein           { veinIndex, layerIndex }            hp crossed a vein boundary (veins broken so far = veinIndex+1)
//   rock:break          { layerIndex, tier, chest }          layer hp hit 0; chest now waiting
//   rock:layerStart     { layerIndex, tier, fromLoad }        a new layer is exposed (also on load)
//   chest:open          { chest, cards }                     rewards granted; cards = new card instances
//   chest:closed        {}                                   chest panel dismissed (next layer follows)
//   cards:changed       {}                                   inventory or equip slots changed
//   card:equipped       { uid, slot }
//   card:unequipped     { uid, slot }
//   card:upgraded       { uid, id, level }
//   card:sold           { uid, id, gold }
//   gold:changed        { gold, delta, source }              source: chests|cards|gear|gems|deep|ore|contracts|crew|machines|…
//   (round 3 events — tickets, gems, crew, ore, market, day, rep, contracts, rails, carts, quests: docs/ARCHITECTURE.md)
//   shards:changed      { shards, delta }
//   machine:bought      { type }
//   machine:placed      { machine }
//   machine:upgraded    { machine, typeLevel }   (each machine of a type that just levelled; visuals)
//   machine:leveled     { type, level, tierUp, mastery, pick, staged }   (Machine Workshop: a TYPE went up a level)
//   part:socketed       { type, uid }   (Machine Part socket changed)
//   machine:strike      { machine, point, normal, amount }   an auto-miner dealt damage
//   tier:complete       { tier }                             crystal core breached
//   interact:focus      { id }                               the aimed-at interactable changed (id null = none) — emitted by agent 1
//   card:flip           { index, card }                      a revealed chest card flipped face-up (emitted by the chest reveal) — audio hook
//   machine:idle        { machine, idle }                    an auto-miner started/stopped working (no damageable rock) — optional
//   ui:panelOpen        { id }
//   ui:panelClose       { id }
//   save:loaded         { fresh }
//   save:reset          {}

export function createEvents() {
  const map = new Map();
  return {
    on(name, fn) {
      if (!map.has(name)) map.set(name, new Set());
      map.get(name).add(fn);
      return () => map.get(name)?.delete(fn);
    },
    once(name, fn) {
      const off = this.on(name, (p) => { off(); fn(p); });
      return off;
    },
    emit(name, payload = {}) {
      const set = map.get(name);
      if (!set) return;
      for (const fn of [...set]) {
        try { fn(payload); } catch (err) { console.error(`[events] handler for "${name}" threw`, err); }
      }
    },
  };
}
