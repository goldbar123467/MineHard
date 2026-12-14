# Meshy.ai prompts — Bedrock Vault models

Every model in this folder already has a Blender-built version (`tools/blender/`, regenerate with
`tools/blender/build_all.sh`). Use these prompts if you want to replace one with a Meshy.ai text-to-3D model.
The game swaps `assets/models/<name>.glb` in **without re-fitting**, so the file must match the spec below
(docs/MODELS.md): meters, +Y up, the model's FRONT facing **+Z**, origin at the listed pivot.

## Workflow

1. Meshy → **Text to 3D**. Paste the prompt, add the shared negative prompt, art style **Cartoon** (or
   Realistic with "stylized" in the prompt), topology **Triangle**, target polycount **≈ 5,000** (Meshy's lowest
   presets are fine; `fix_pivot.py --tris` decimates further). Generate, pick the best preview, then **Texture**
   with the same prompt. Download **GLB**.
2. Fix scale / orientation / pivot (Meshy has its own scale and random front direction):
   ```sh
   blender -b --factory-startup -noaudio --python tools/blender/fix_pivot.py -- ~/Downloads/meshy.glb <name> \
       --rot-y 0 --tris 4800 --max-tex 512
   ```
   `--rot-y 90/180/270` turns it until its front faces +Z. `--fit box` (default) scales it to fit inside the
   spec box; use `--fit height` when the height matters most (pickaxe, support_beam). `--pivot-frac fx,fy,fz`
   overrides the origin (fractions of the bounding box, 0 = min, 1 = max).
3. Check: `node tools/blender/check_glbs.mjs` (triangles, KB, bounds vs spec) and look at it in the viewer:
   `node server.mjs 5187` → http://localhost:5187/tools/model-viewer.html?m=<name> (green box = spec, red dot
   = pivot, blue arrow = +Z front; the assemblies `?m=@chest`, `@piston`, `@drill`, `@laser` show the parts
   moving the way the game moves them).
4. Glowing parts: rename their material to `Emissive_<Something>` in Blender (bloom and the game look for the
   prefix), e.g. `Emissive_Coals`, `Emissive_Glass`, `Emissive_Crystal`. Meshy textures don't emit, so for
   glowing parts it's usually better to split them off and give them a flat emissive material.
5. Keep each GLB under ~300 KB and 5k triangles; no Draco compression (the game's loader has no DRACOLoader).

**Shared style line** (already inside every prompt): *stylized hand-painted game asset, chunky readable
shapes, bevelled edges, weathered wood, dark iron, brass and copper accents, underground mining-fantasy,
warm lantern lighting.*

**Shared negative prompt:** `text, logo, watermark, characters, people, floor, ground plane, background,
scene, multiple objects, thin wires, floating parts, photorealistic noise, blurry texture`

---

## pickaxe
- **Spec:** handle along +Y, 0.9 m long; origin = grip point at the bottom of the handle; head crosses the top
  (y ≈ 0.8) along Z, head length 0.62 — sharp pick point toward **+Z**, flat chisel toward −Z. ≤ 5k tris.
- **Prompt:** `A single mining pickaxe, stylized hand-painted game asset, chunky readable shapes, bevelled
  edges, straight wooden handle with a leather-wrapped grip and brass ferrules, heavy dark iron head with a
  long sharp curved pick on one side and a flat wide chisel blade on the other, polished steel edges,
  riveted iron collar, underground mining-fantasy, warm lantern lighting, isolated object, upright`
- **After:** `--fit height`; rotate so the pick point is toward +Z and the handle is vertical.

## chest_base
- **Spec:** 1.3 × 0.75 × 0.9 (W×H×D); origin = floor center; open top (the lid is a separate model);
  front (lock plate) toward +Z.
- **Prompt:** `The lower half of an open treasure chest without a lid, stylized hand-painted game asset,
  chunky readable shapes, bevelled edges, weathered oak planks, dark iron corner brackets and straps with
  rivets, brass lock plate with keyhole on the front, iron side handles, pile of glowing gold coins inside,
  underground mining-fantasy vault, warm lantern lighting, isolated object`
- **After:** `--fit box`. Rename the coin material to `Emissive_Gold` if you want it to glow.

## chest_lid
- **Spec:** origin = the hinge line (back-top edge of the base); spans x ±0.65, y 0 → 0.35, z 0 → +0.9.
  The game rotates it about X (negative = opens), so the hinge MUST be at the origin.
- **Prompt:** `A curved barrel-top treasure chest lid only, stylized hand-painted game asset, chunky readable
  shapes, bevelled edges, weathered oak planks following the arch, dark iron straps with rivets wrapping over
  the top, iron hinges on the back edge, brass hasp hanging from the front edge, brass medallion, underground
  mining-fantasy vault, isolated object`
- **After:** `--fit box` (default pivot = hinge: x center, bottom, back). The back edge must face −Z.

## forge
- **Spec:** 2.6 × 2.8 × 1.6; origin = floor center; furnace with chimney hood, anvil on the side; glowing coals
  use `Emissive_Coals`.
- **Prompt:** `A blacksmith forge station, stylized hand-painted game asset, chunky readable shapes,
  bevelled edges, stone brick hearth with a bed of glowing orange coals on top and a glowing ash-pit mouth with
  an iron grate in front, copper pyramid hood with riveted iron bands and a black iron chimney pipe above,
  iron anvil on a tree-stump beside it, small water bucket, underground mining-fantasy, warm firelight,
  isolated object`
- **After:** `--fit box --tris 4800 --max-tex 512`; split the coals into their own `Emissive_Coals` material.

## shop_counter
- **Spec:** 2.8 × 2.6 × 1.3; origin = floor center; customer side = +Z; counter top at y ≈ 1.05; sign / awning
  above.
- **Prompt:** `A merchant trading counter booth, stylized hand-painted game asset, chunky readable shapes,
  bevelled edges, wooden plank counter with brass coin emblems, red and cream striped canvas awning on two
  dark timber posts, wooden sign board with gold lettering "SELL" on top, brass balance scale and stacks of
  gold coins on the counter, shelves with glowing ore jars behind, underground mining-fantasy, warm lantern
  lighting, isolated object`
- **After:** `--fit box --tris 4800`; check the counter top is near y 1.05.

## pad
- **Spec:** radius 1.15, height 0.12; origin = floor center (a machine stands on it).
- **Prompt:** `A round industrial machine mounting pad, stylized hand-painted game asset, chunky readable
  shapes, bevelled edges, dark steel diamond tread plate disc with a ring of yellow and black hazard stripes
  around the rim, heavy hex bolts, brass center ring, four small amber guide lights, very flat, underground
  mining-fantasy, isolated object`
- **After:** `--fit width`; make sure it stays ≤ 0.12 high.

## piston_base
- **Spec:** 1.2 × 1.6 × 1.3; origin = floor center; front (+Z) faces the rock; the procedural shaft leaves a
  collar at about (0, 1.0, 0.6) — keep a round port there.
- **Prompt:** `A steam-powered piston hammer machine base without the hammer, stylized hand-painted game
  asset, chunky readable shapes, bevelled edges, orange painted iron A-frame on a riveted steel skid with
  yellow and black hazard stripes, big horizontal brass-flanged steam cylinder with a round output port on the
  front, small boiler tank, copper steam pipes, pressure gauge, amber warning lamp, underground mining
  machine, isolated object`
- **After:** `--fit box`; the output port should face +Z at y ≈ 1.0.

## piston_head
- **Spec:** 0.5 × 0.5 × 0.45; origin = back face center (where the shaft meets it); striking face toward **+Z**.
- **Prompt:** `A heavy square hammer head for a steam piston, stylized hand-painted game asset, chunky
  readable shapes, bevelled edges, orange painted iron block with a yellow and black hazard band, brass
  corner guards, bolted mounting plate with a socket on the back, polished hardened steel striking face on the
  front, underground mining machine part, isolated object`
- **After:** `--fit box` (default pivot = back center); the steel face must point +Z.

## drill_base
- **Spec:** 1.2 × 1.5 × 1.3; origin = floor center; front (+Z) faces the rock; shaft collar at about (0, 1.0, 0.6).
- **Prompt:** `A rotary rock drill machine base without the drill bit, stylized hand-painted game asset,
  chunky readable shapes, bevelled edges, steel-blue painted chassis on a riveted skid with hazard stripes,
  horizontal electric motor with cooling fins, iron gearbox with a round brass output collar on the front,
  two exhaust stacks, red fuel tank, amber lamps, underground mining machine, isolated object`
- **After:** `--fit box`; output collar toward +Z at y ≈ 1.0.

## drill_bit
- **Spec:** spiral cone along **+Z**, length 0.9, radius 0.28; origin = back of the bit (where it meets the
  shaft); spins about its own Z axis, so it must be centered on that axis.
- **Prompt:** `A large spiral auger drill bit, stylized hand-painted game asset, chunky readable shapes,
  conical steel bit with two deep helical flutes ending in a sharp point, brass mounting flange with bolts at
  the wide end, polished steel edges and dark grooves, underground mining machine part, isolated object`
- **After:** `--fit box`, rotate so the point is +Z (`--rot-x -90` if it was modelled point-up).

## laser_base
- **Spec:** 1.0 × 1.0 × 1.0; origin = floor center; laser_head sits on top at (0, 1.25, 0).
- **Prompt:** `A sci-fi mining laser turret pedestal without the turret, stylized hand-painted game asset,
  chunky readable shapes, bevelled edges, dark octagonal metal plinth with hazard stripes, tapered faceted
  column with glowing magenta energy conduits, copper capacitor cells, brass cradle ring on top,
  industrial-fantasy, isolated object`
- **After:** `--fit box`; rename the glow material `Emissive_Energy`.

## laser_head
- **Spec:** origin = the turret's pivot center (yaw + pitch happen there); barrel along **+Z**, ~0.9 long.
- **Prompt:** `A compact laser cannon turret head, stylized hand-painted game asset, chunky readable shapes,
  bevelled edges, dark armored ball housing with brass equator ring and side trunnions, long barrel with
  copper cooling coils, glowing magenta lens at the muzzle, heat-sink fins at the back, industrial-fantasy
  mining machine part, isolated object`
- **After:** `--fit box --pivot-frac 0.5,0.5,0.29` (ball center, not bbox center); lens material
  `Emissive_Lens`.

## lantern
- **Spec:** 0.25 × 0.45 × 0.25; origin = the hanging hook at the **top**; hangs down −Y; glass `Emissive_Glass`.
- **Prompt:** `A hanging mining oil lantern, stylized hand-painted game asset, chunky readable shapes,
  brass cap and base, black iron cage bars around warm glowing amber glass, hook ring on top, wire bail
  handle, underground mining-fantasy, isolated object`
- **After:** `--fit height` (default pivot = top center); split the glass into `Emissive_Glass`.

## crate
- **Spec:** 0.9 cube; origin = floor center.
- **Prompt:** `A wooden supply crate, stylized hand-painted game asset, chunky readable shapes, bevelled
  edges, weathered planks with dark wooden frame on every edge and diagonal braces, iron corner caps,
  nails, small brass tag, underground mining camp, isolated object`

## barrel
- **Spec:** 0.6 diameter × 0.9; origin = floor center.
- **Prompt:** `A wooden barrel, stylized hand-painted game asset, chunky readable shapes, bulged oak staves,
  four dark iron hoops with rivets, recessed lid, small brass tap on the front, underground mining camp,
  isolated object`

## support_beam
- **Spec:** 3.2 × 3.6 × 0.35 timber frame — two posts + cross beam; origin = floor center; thin in Z.
- **Prompt:** `A mine tunnel timber support frame, stylized hand-painted game asset, chunky readable shapes,
  bevelled edges, two thick vertical wooden posts and a heavy cross beam on top with diagonal knee braces,
  bolted iron joint plates, stone footings, a small iron hook under the beam, flat frame, isolated object`
- **After:** `--fit height`.

## minecart
- **Spec:** 1.0 × 0.9 × 1.4 (long axis = Z); origin = floor center (wheels touch y = 0).
- **Prompt:** `A mine cart full of ore, stylized hand-painted game asset, chunky readable shapes, bevelled
  edges, tapered riveted iron tub with rust, wooden chassis beams, four flanged iron wheels, bumpers and a
  coupling hook, heaped rocks with glowing cyan crystals on top, underground mining-fantasy, isolated object`
- **After:** `--fit box`; long axis along Z; crystals `Emissive_Ore`.

## crystal_cluster
- **Spec:** ~0.8 × 1.0 × 0.8; origin = base center; pale crystals with emission (tinted in game, so keep them
  close to white/pale blue and in ONE material named `Emissive_Crystal`).
- **Prompt:** `A cluster of large pale glowing quartz crystals growing from a dark rock base, stylized
  hand-painted game asset, chunky readable shapes, hexagonal pointed crystal prisms of different sizes
  leaning outward, one tall central crystal, faceted, soft inner glow, underground cave, isolated object`
- **After:** `--fit box`; merge all crystal materials into one `Emissive_Crystal`.
