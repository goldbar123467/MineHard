# Model part spec (Blender GLBs ↔ procedural fallbacks)

Every model exists twice: a procedural Three.js version (always works) and an optional GLB in
`assets/models/<name>.glb` that replaces it through `ctx.assets.swapIn(name, group)`. For that swap to keep
animations working, both versions follow this spec exactly.

**Convention (Three.js / glTF space):** meters, +Y up, the model's FRONT faces **+Z**. Origin = pivot listed below.
In Blender (Z up) model the front facing **−Y**; the glTF exporter (+Y up) turns Blender −Y into glTF +Z.
Keep each part < 5k triangles. PBR materials only (base color / metallic / roughness / emissive); glowing
surfaces use emission so bloom picks them up. Name glowing materials with an `Emissive_` prefix.

| GLB name | Who swaps it in (group) | Origin / pivot | Approx size W×H×D (m) | Animation in game |
|---|---|---|---|---|
| `pickaxe` | agent 1 — viewmodel holder | grip point at the bottom of the handle | handle along +Y, 0.9 long; head crosses the top (y≈0.8) along Z: sharp pick point toward +Z, flat chisel toward −Z, head length 0.62 | whole group swings |
| `chest_base` | agent 2 — `chest.base` | floor center of the chest | 1.3 × 0.75 × 0.9 | static |
| `chest_lid` | agent 2 — `chest.lid`, placed at (0, 0.75, −0.45) | the hinge line (back-top edge of the base) | lid spans z 0 → +0.9, y 0 → 0.35, x ±0.65 | rotates about X (negative = opens) |
| `forge` | agent 5 | floor center | 2.6 × 2.8 × 1.6 (furnace, chimney hood, anvil on the side) | static; coals use `Emissive_Coals` |
| `shop_counter` | agent 5 | floor center | 2.8 × 2.6 × 1.3 (counter top at y≈1.05, sign/awning above) | static |
| `pad` | agent 5 | floor center | radius 1.15, height 0.12 | static |
| `piston_base` | agent 5 — machine root | floor center | 1.2 × 1.6 × 1.3 | static |
| `piston_head` | agent 5 — head group at the end of a procedural shaft | back face center of the hammer head | 0.5 × 0.5 × 0.45, striking face toward +Z | slides along +Z to the rock |
| `drill_base` | agent 5 — machine root | floor center | 1.2 × 1.5 × 1.3 | static |
| `drill_bit` | agent 5 — bit group at the end of a procedural shaft | back of the bit (where it meets the shaft) | spiral cone along +Z, length 0.9, radius 0.28 | spins about Z |
| `laser_base` | agent 5 — machine root | floor center | 1.0 × 1.0 × 1.0 | static |
| `laser_head` | agent 5 — head group at (0, 1.25, 0) | the turret's pivot center | barrel along +Z, ~0.9 long | yaw/pitch to aim; beam is procedural |
| `lantern` | agent 5 | the hanging hook at the top | 0.25 × 0.45 × 0.25 (hangs down −Y) | static; glass `Emissive_Glass` |
| `crate` | agent 5 | floor center | 0.9 cube | static |
| `barrel` | agent 5 | floor center | 0.6 diameter × 0.9 | static |
| `support_beam` | agent 5 | floor center | timber frame: two posts + cross beam, 3.2 × 3.6 × 0.35 | static |
| `minecart` | agent 5 | floor center | 1.0 × 0.9 × 1.4 | static |
| `crystal_cluster` | agent 5 | base center | ~0.8 × 1.0 × 0.8, pale crystals with emission (tinted in game) | static |
| `fuser_base` | Card Fuser (src/cards/fuser.js) — `body` group | floor center | 2.2 × 2.6 × 2.2: octagonal plinth, 3 card cradles at the front (`Emissive_Slot`, tinted by rarity), column with an orb cup at (0, 1.5, −0.25), sign gantry at z −0.82 | static |
| `fuser_ring` | Card Fuser — gyroscope group at the orb | its center | ring radius ~0.53 | spins about Y |

Machines: the procedural shaft between `*_base` and the tool head stretches so the tool reaches the rock
(`target` from machines.js), because the rock shrinks layer by layer and the pads sit ~2.5–3.5 m from its surface.
The giant rock itself is always procedural (damage shader + splitting).

## Expansion models (gear, gems, characters, rooms)

Same conventions. Boxes/pivots are in `tools/blender/spec.py`. Notes per group:

- **Pickaxes** `pickaxe_copper|cobalt|ember|sunforged` — exactly the `pickaxe` convention (grip origin, handle +Y,
  head across the top along Z, pick tip +Z); the viewmodel swaps the model for the equipped pickaxe.
- **Weapons** `weapon_<id>` (ids in `data.js WEAPONS`) — origin at the grip (where the hand holds), blade / head
  along +Y, cutting edge facing +Z.
- **Gems** `gem_raw` (rough crystal) and `gem_cut_round|oval|pear|emerald|marquise` (polished, table facing +Y) —
  pale, the game tints them per gem; glowing faces use `Emissive_Gem`.
- **Characters** `monster_crawler|brute|wraith`, `npc_jeweler|collector|trader` — floor origin, front +Z, built
  from **separate child objects with these exact names, each with its origin at its joint** (the game rotates them):
  crawler `body, head, leg_fl, leg_fr, leg_bl, leg_br` · brute `body, head, arm_l, arm_r, leg_l, leg_r` ·
  wraith (floats) `body, head, arm_l, arm_r` · NPCs `body, head, arm_l, arm_r`. Eyes glow with `Emissive_Eyes`
  (wraith body: `Emissive_Wraith`). No rigging / skinning needed.
- **Rooms + props** `tunnel_arch` (opening faces +Z), `arena_pillar`, `arena_barricade`, `spawn_hole`
  (`Emissive_Burrow` glow), `brazier` (`Emissive_Coals`), `gem_polisher` (child `wheel`: the polishing wheel, origin
  on its axle, axle along X — the game spins it), `gem_workbench`, `gem_crate`, `market_stall` (counter top
  y ≈ 1.05), `gem_display`.
