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

## Round 3 models (Undertown)

Exact boxes + pivots: `tools/blender/spec.py` (round 3 section). Style: **cozy** — warm timber, soft rounded stone,
brass and copper trim, little flags/plants/lanterns, chunky readable silhouettes, glowing windows (`Emissive_Window`).
Keep flat-colour materials (few textures) so the low tier can bake them into vertex colours. Budgets: 5k triangles
(buildings 9k), 300 KB (buildings 450 KB). Front = +Z, floor origin unless noted.

**Characters** (articulated exactly like the NPCs: child objects `body`, `head`, `arm_l`, `arm_r`, origin at each
joint; use `tools/blender/models/character_common.py`): `npc_pip` (Foreman Larry, the tutorial mentor: stout gnome-like
foreman, ginger braided beard, yellow hard hat with a lamp, clipboard, ~1.25 m), `crew_miner`, `crew_hauler`,
`crew_cutter`, `crew_clerk`, `crew_guard` (one per crew role; the game tints an accent material named `Crew_Accent`
by rarity — give each a visible accent: scarf, band, sash or trim).

**Rails** (one 2 m grid cell; floor origin at the cell centre; gauge 1.0 m; wooden ties + steel rails; rail tops
y ≈ 0.12): `rail_straight` (along Z), `rail_curve` (quarter arc from the +Z edge midpoint to the +X edge midpoint,
centred on the cell corner (+1, +1), radius 1), `rail_tee` (straight along Z + branch to +X), `rail_cross`,
`rail_end` (half straight from z = +1 to the centre + buffer stop). `station_platform` (wooden platform 2 × 1.2 m that
sits BESIDE a track cell, with a lamp post and a blank sign board). `ore_load` (a heap of ore chunks that fits the
existing `minecart` tub, material `Ore` is tinted per ore). `cart_dock` (gem loading dock: short track stub, a
chute/hopper at +Y, buffer at −Z).

**Business props:** `capsule_machine` (cozy brass gachapon: glass `globe` full of capsules, a `crank` child that
spins about X on the front, a `chute` child at the bottom front — keep these three as separate named child objects),
`capsule` (sphere split into `capsule_top` / `capsule_bottom` children at y = 0; material `Capsule_Shell` is tinted by
rarity), `contract_board`, `ledger_desk`, `ore_bin` (child `ore_fill` = the heap, origin at its base, scaled in Y by
stock; material `Ore`), `depot_scale`, `gem_shelf` (4 shelves × 5 slots for jars), `gem_jar` (contents use
`Emissive_Gem`), `lamp_post`, `town_bench`, `town_fountain` (cozy centrepiece), `town_sign` (blank board).

**Buildings** (`building_lift`, `_depot`, `_shed`, `_bunkhouse`, `_hall`, `_vault`, `_office`): facades with a shallow
interior, door + counter at the front centre, a blank sign board at the top of the front (the game paints the name
there — keep it flat and facing +Z), cozy timber + stone + brass, chimneys/pipes, warm windows. `building_lift` is a
headframe over a shaft with a child `cage` (the lift cage, moves in Y). `building_shed` has an open cart bay;
`building_vault` an open front showing an inner room (shelves are placed by the game).

## Vistas (whole-zone background sets)

`vista_mine|undertown|arena|factory|market` fill the upper half of each zone: timber galleries and a waterfall, cliff
houses and an airship, the wyrm's skeleton, the great clockwork, the geode. Drawn by `src/world/vistas.js`; scenery only
(no colliders, no shadows, no real lights).

```
<python with bpy 5.x> tools/blender/vistas.py [zones…] [--samples 160] [--preview DIR]
node tools/blender/check_glbs.mjs
```

- `vistas.py` holds the five scenes, `vistakit.py` the kit (houses, decks, bridges, gears, crystals, lamps) and the
  bake. `vista_shells.npz` is the game's own cave wall per zone (High tier, centimetres), so sets can be placed by ray-cast
  against the real rock. **If a room's shell changes shape, dump it again**, or sets will float or sink into the wall.
- Space: metres, y up, origin = zone centre on the floor (the same numbers as in game).
- Lighting: Cycles direct + indirect diffuse baked to vertex colours (`COLOR_0`), shown unlit.
- Material names decide the shader: `Baked_Vista` (baked, unlit), `Glow_Vista` (lit windows and lamps, flickers),
  `Glow_Accent` (crystals that follow the mine's mood colour), `Flow` (water / lava, `uv.y` = metres downstream).
- Moving parts are separate nodes with their origin on the axle: `waterwheel`, `bucket_a|b`, `airship`, `airship_glow`,
  `propeller`, `gear_0..7`, `shaft_l|r`.
- The lamps ship as JSON in the root node's extras (`lamps`): the game sums them into the cave wall's vertices at load.
- Budget: 50k triangles, 2300 KB, about 12 draw calls.
