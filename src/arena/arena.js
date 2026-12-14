// BEDROCK VAULT — The Deep: monster rounds (Call-of-Duty-Zombies style). OWNER: arena agent.
//   ctx.arena.playerAttack(eye, dir) → { hit, kills }   called by the pickaxe/weapon swing while in the arena
// Rounds start when you enter, monsters come from the spawn holes, you can leave any time through the exit;
// dying → ctx.actions.arenaDeath() (gold/shard penalty) and back to the mine.
export function create(ctx) {
  return { playerAttack: () => ({ hit: false }), update() {} };
}
