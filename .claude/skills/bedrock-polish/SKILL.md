---
name: bedrock-polish
description: House rules for making BEDROCK VAULT look and feel high quality — procedural animation (springs, easing, viewmodel layering, hit-stop, trauma shake, machine phase timing), cheap lighting (Blender-baked vertex lighting, fake lantern glow, fog, light shafts, dust), Blender asset + bake pipeline, and Chromebook performance guardrails. Use whenever you animate anything, add or change lighting, build or bake a Blender model/scene, add a machine, or touch the viewmodel, camera or a room in this repo.
---

# BEDROCK VAULT polish rules

A cozy first-person mining sim in Three.js r170 that must look lovely on a gaming PC **and** run on school
Chromebooks. Every change follows these rules. The research behind them (with code sketches and sources):
[reference.md](reference.md).

## 1. Motion: one toolbox, used everywhere — `src/core/motion.js`
- **Never** smooth with `x += (t - x) * k` (frame-rate dependent, no velocity). Use `smoothDamp(state, target,
  smoothTime, dt)` (critically damped, no overshoot) or `spring(state, target, k, zeta, dt)` (juicy overshoot).
  State objects `{ x, v }` are allocated once.
- Clamp `dt` to 1/30 for springs; sub-step stiff springs.
- Easing: `ease.outCubic` for reactions, `ease.inCubic` for anticipation, `ease.outBack` for a cozy pop. Timing is
  asymmetric: fast attack, slow release.
- Impacts kick a spring's **velocity** (`s.v += impulse`), never snap a position.
- Shake = **trauma** (`motion.trauma`): add 0.2–0.5 per event, decays linearly, shake = trauma² × smooth noise,
  applied mostly as rotation. Respect `state.settings.reduceMotion` (no shake, no bob, minimal sway).
- Hit-stop: 40–100 ms on strong hits (pickaxe ore break 0.06 s, big break 0.12 s) via the existing time scale —
  gameplay dt only, never UI or audio.
- Secondary motion is the cheapest "alive" trick for rigid-part models: child parts (head, lantern, hat, hose)
  follow their parent through a spring with a little lag.
- Squash & stretch only subtly (5–12 %), volume-preserving: `scale.set(1/√k, k, 1/√k)`.

## 2. First-person viewmodel (src/player/pickaxe.js)
Layered on one group, each layer a spring: sway (mouse delta), bob (phase by distance walked, not time), land dip
(velocity kick), swing, recoil. Pickaxe swing = 4 poses: slow wind-up (≈25 %, ease-in-out) → fast strike (≈10 %,
ease-in) → hit-stop 2–4 frames on contact → overshoot settle (underdamped spring). Rotate about the grip.

## 3. Machines (src/economy/machines.js, src/world/machineModels.js)
- Every part of a machine is driven from **one master phase** θ (pure function of time + state → analytic, no drift,
  skippable when far/off-screen).
- Pistons: crank-slider curve, not `sin`; hammers: asymmetric stroke (slow lift ≈70 %, fast strike ≈15 %, dwell,
  recoil). Drills: spool up/down with a spring on angular speed + tiny axial vibration. Gears: ratio + half-tooth
  phase. Belts: scroll the texture offset, never move meshes.
- Steam, dust, sound, camera trauma (distance-scaled) and the emissive flash fire on **phase events** (e.g. θ crossing
  the contact angle), not separate timers. Sound pitch ±5 % per hit.

## 4. Lighting: beautiful but fixed-cost
- **The light count never changes at runtime** (shader recompiles stall Chromebooks). Rooms borrow the mine's lights
  through a mood (`ctx.rooms.mood(zone)`; see src/world/cavern.js). Unused pooled lights go to intensity 0.
- **Bake static lighting in Blender** (Cycles → colour attribute / vertex colours) for static sets: buildings, room
  dressing, Undertown. In game the baked colour multiplies the base colour; dynamic lights add on top for moving
  things. Vertex density must support the light pools (floor ≈ 0.5–1 m grid).
- Lanterns: emissive mesh (HDR > 1 so bloom catches it) + soft additive glow sprite + floor light decal, flicker from
  one noise value. Real lights only from the fixed pool (`Q.lanternLights`: High 4, Ultra 6), which cross-fades onto
  the lanterns nearest the camera every 0.3 s (cavern.js `updateLanternPool`) — every point light is looped over by
  every lit pixel, so a light nobody is near is pure cost.
- Only Ultra lets the rock / chest own their flash lights; below that they borrow `ctx.fx.requestLight` (idle lights at
  intensity 0 still cost per pixel).
- Warm lanterns (≈2700 K, `#ffb060`) against a cool blue-grey fill = cozy contrast. Hemisphere light for ambient.
- FogExp2, dark and warm, matched to the clear colour; light-shaft cones/cards (additive, depthWrite off) for vents
  and skylights; a camera-wrapped dust `Points` cloud in the vertex shader.
- Bloom: only values > 1 bloom; low tier has no post → fake halos with sprites.
- Exposure sanity: a room must never wash out — check screenshots for blown whites on the floor and in fog.

## 5. Blender (tools/blender/)
- Every asset is a script (`tools/blender/models/<name>.py`, run headless by `tools/blender/build_all.sh <names>
  --previews`), checked with `node tools/blender/check_glbs.mjs`, previewed in Cycles and **looked at** before use.
- Conventions: metres, front +Z (glTF), origin per tools/blender/spec.py, flat-colour materials (few textures),
  glowing materials named `Emissive_*`, joints as separate named child objects (character_common.py /
  propkit.keep_child) — origins at the joint, rest rotation 0.
- Baked scenes: bake to vertex colours with Cycles (`bake(type='DIFFUSE', pass_filter={'DIRECT','INDIRECT'},
  target='VERTEX_COLORS')` or COMBINED without specular), low samples + denoise, export COLOR_0.
- One-shot authored motions (doors, lids, celebrations) may ship as glTF actions (export_animation_mode='ACTIONS',
  force sampling, frame_step 2, action names = clip names). Continuous/reactive motion stays procedural.

## 6. Performance guardrails (non-negotiable)
- Zero allocations in update loops (module-scope scratch vectors; `for` loops; no closures/`map` in hot paths).
- Update by distance/visibility: near every frame, mid every 2–3 frames, far/off-screen skipped (analytic poses).
- Repeated animated parts → InstancedMesh, ideally animated in the vertex shader (`onBeforeCompile`, shared
  `uTime`).
- Static sets → merged per material (`src/world/batch.js`, `bakeColors` on Lambert tiers). Budgets on Low: ≤ ~130
  draw calls per zone, no new lights, small transparent overdraw.
- **Where the frame goes** (measured, desktop pass): opaque PBR (`MeshStandardMaterial`) pixels were ~90 % of render
  time — cost = pixels × lights × shadow taps. Transparent FX, sprites, particles and custom shaders were noise.
  So the big levers are pixel count, light count and shadow work; Blender-baked unlit (`Baked_*` → MeshBasic) assets
  are the cheapest pixels there are.
- **Pixel budget per tier** (`maxPixels` in quality.js: Low 1.2 MP, Medium 2.2, High 3.7 ≈ 1440p, Ultra 8.4 ≈ 4K):
  capped device pixel ratio, then the budget, then the adaptive render scale. Never shade a 4K HiDPI desktop at
  native resolution on High — render fewer pixels and let the browser upscale.
- **Shadow casters follow the zone** (`src/world/shadowZones.js`): a spot's shadow frustum is a pyramid; Undertown's is
  ~150° wide and used to re-render the mine + other rooms every frame (339 of 488 draws). Only the current zone's
  meshes cast; casters under ~12 cm don't cast at all. High updates shadows every 2nd frame, Ultra every frame.
- **Post chain = one HDR target + one final pass** (`src/world/post.js`): scene → half-float MSAA target (the only
  multisampled buffer) → bloom mips read its resolved texture → one finish shader (bloom add + ACES + sRGB + grade) to
  the screen. No EffectComposer (it clones the MSAA target, so every pass paid a resolve) and no separate OutputPass.
- **No first-sight hitches**: shader programs depend on the render target (the HDR target vs the screen bakes tone
  mapping / sRGB in or out), so precompile with `ctx.precompile(object)` (main.js) — it compiles for the target the
  scene is really drawn into, in parallel where `KHR_parallel_shader_compile` exists, and uploads textures. At boot
  `warmUpload()` then draws everything once into that target clipped to 1 px (culling off, shadows frozen) so every
  vertex buffer is on the GPU. Anything that appears later (machines, monsters) calls `ctx.precompile` once loaded.
  Check: first frame in every zone ≈ a steady frame, +0 programs (`renderer.info.programs`).
- Measure: `window.__bv.debug.bench(20)` (calls, triangles, ms) on `?quality=low` and `medium`;
  `node tests/zone-census.mjs --tiers low,high` for every zone with the top draw-call owners split main/shadow
  (`?tier=msaa:0,shadowEvery:2` overrides single tier flags for A/B runs). Screenshot every change and look at it.

## Checklist before calling something done
1. Motion uses motion.js (springs/easing/trauma), no lerp-smoothing, no per-frame `new`.
2. Light count unchanged; static lighting baked or faked; screenshots not washed out or muddy.
3. Blender asset built from a script, check_glbs ok, preview looked at, in-game screenshot looked at.
4. Draw calls measured on Low; no console errors; `node tests/playtest.mjs --fast` passes.
