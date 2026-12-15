# BEDROCK VAULT: animation, lighting and perf guide (Three.js r170, low-end first)

Note: written from established knowledge of the cited sources. Links are canonical pages I know; I did not re-fetch them this session, so spot-check any that 404.

## 1. Procedural animation quality

### 1.1 Critically damped spring (the one smoothing primitive to use everywhere)
- What: a frame-rate-independent follow that never overshoots, is C1-continuous, and keeps velocity when the target changes. It replaces `lerp(a,b,0.1)`, which depends on frame rate and has no velocity.
- Why: it fixes jerky or robotic motion. One function covers sway, camera follow, head look-at, door and lid motion, and UI.
- Sketch (zero allocation, scalar state):
```js
// Game Programming Gems 4 "SmoothDamp"; Unity-style
export function smoothDamp(s, target, smoothTime, dt) { // s = {v:0,x:0}
  const w = 2 / Math.max(1e-4, smoothTime), x = w * dt;
  const e = 1 / (1 + x + 0.48*x*x + 0.235*x*x*x);
  const d = s.x - target, t = (s.v + w * d) * dt;
  s.v = (s.v - w * t) * e;
  s.x = target + (d + t) * e;
  return s.x;
}
// Underdamped spring (overshoot, "juicy"): semi-implicit Euler
export function spring(s, target, k, c, dt) { // k~120, c~2*sqrt(k)*zeta
  s.v += (-k*(s.x-target) - c*s.v) * dt; s.x += s.v * dt; return s.x;
}
```
- Cost: a few flops. Clamp dt to 1/30 and sub-step stiff springs (k > 300) to stay stable.
- Sources: Ryan Juckett, "Damped Springs" https://www.ryanjuckett.com/damped-springs/ ; Daniel Holden, "Spring-It-On" https://theorangeduck.com/page/spring-roll-call ; Freya Holmér, "Lerp smoothing is broken" (GDC/YouTube; use `lerp(a,b,1-exp(-k*dt))` if you want a cheap form).

### 1.2 Easing and curves
- Use a small table of named easings: easeOutCubic, easeOutBack (overshoot), easeInOutSine, easeOutElastic. Authoring tips:
  - Ease-out for reactions, because the response should be fast and then settle.
  - Ease-in for anticipation.
  - Asymmetric timing: fast attack and slow release, e.g. 0.06 s in and 0.25 s out.
- For multi-key motion use `THREE.CubicBezierCurve`/`SplineCurve.getPoint(t, target)`, or a baked 64-entry LUT so there are no allocations.
- Cost: negligible. Source: https://easings.net ; Disney "12 principles" (see 1.4).

### 1.3 First-person viewmodel (highest visible impact)
Layer these on one `viewmodel` group, all driven by springs:
1. **Sway/inertia**: target offset = -mouseDelta * k, clamped; spring it to 0. Add a small roll from the X delta.
2. **Bob**: phase advances with distance walked, not time. Position `y = sin(2φ)*a`, `x = sin(φ)*a*0.5`. Scale amplitude by speed, spring the amplitude, and use a smaller amplitude when aiming or mining.
3. **Land/step dip**: on land, kick the spring velocity (`s.v -= impact`) rather than setting the position.
4. **Swing (pickaxe)**: define 4 poses (idle, windup/anticipation, strike, recover) as position+Euler. Timing for a ~0.5 s swing:
   - windup 25% with easeInOut
   - strike 10% with easeIn (fast)
   - hold/hit-stop 2-4 frames at contact
   - follow-through overshoot 15%, via an underdamped spring that settles back to idle
   The strike is fast, the windup is slow, and the overshoot is where the "weight" is.
5. **Recoil/impact kick**: on hit add an impulse to a spring (`s.v += 6`), not a position set. Rotate about the grip pivot (origin at the handle), so the head arcs naturally.
```js
// per-frame, no allocs
vm.position.set(swayX.x + bobX, swayY.x + bobY + landY.x, kick.x);
vm.rotation.set(kickRot.x + swayPitch.x, swayYaw.x, swayRoll.x);
```
- Cost: about 6 springs and a few trig calls per frame. Negligible.
- Sources: GDC 2014 "Juice it or lose it" (Jonasson/Purho) https://www.youtube.com/watch?v=Fy0aCDmgnxg ; "Vlambeer - The art of screenshake" (Nijman) https://www.youtube.com/watch?v=AJdEqssNZ-U ; Kevin Carr/"Viewmodel animation" blog posts and Valve "Half-Life 2 viewmodel bob" discussion; Unity "Procedural weapon sway" tutorials are directly portable.

### 1.4 Squash and stretch, anticipation, follow-through, overlap
- Squash and stretch: scale along the motion axis by `1+s`, and the perpendicular axes by `1/sqrt(1+s)` to preserve volume. On rigid parts, apply it to the part's own node with the origin at the joint or contact point. Keep it subtle for a cozy game (5-12%).
- Anticipation: a small movement opposite to the main action, 3-6 frames before it. Use it for arm raise before swing, machine "wind-up" before a stamp, and shop-door hesitation.
- Follow-through/overlap: child parts lag the parent. Drive a child with a spring toward the parent's value, e.g. head lags body, backpack or lantern swings, hat bobs. This is the cheapest "alive" trick for rigid parts.
```js
const k = 1 + amt; part.scale.set(1/Math.sqrt(k), k, 1/Math.sqrt(k));
```
- Sources: Disney's 12 principles (Johnston/Thomas, "The Illusion of Life"); Richard Williams, "The Animator's Survival Kit"; https://www.youtube.com/watch?v=uDqcIqNMjEQ (12 principles overview, Alan Becker).

### 1.5 Hit-stop and impact frames
- What: freeze or slow the game for 40-100 ms on a strong hit; the viewmodel, target and particles freeze while the camera can keep a tiny shake.
- Implementation: a global `timeScale` that eases back, applied to gameplay dt, not to UI or audio.
```js
let hitStop = 0; // seconds
function frame(dtReal){ const dt = hitStop>0 ? 0.02*dtReal : dtReal; hitStop=Math.max(0,hitStop-dtReal); update(dt); }
// on ore break: hitStop = 0.06 (pickaxe) / 0.12 (big rock)
```
- Add a 1-2 frame emissive or white flash on the hit material by setting `material.emissiveIntensity` via a pre-existing uniform, never by swapping or cloning a material at hit time.
- Cost: none. Source: Vlambeer talk above; https://gamedeveloper.com (search "hit stop"); Masahiro Sakurai on hit-stop in Smash.

### 1.6 Trauma-based camera shake
- What: a `trauma` in [0,1] that decays linearly; shake = `trauma^2 (or ^3)` times smooth noise. Offset position a little and rotation more (yaw/pitch/roll). Rotation reads better in first person.
- Why: stackable (add 0.3 per hit, clamp), self-limiting and tunable with one number.
```js
trauma = Math.max(0, trauma - dt*1.2);
const s = trauma*trauma, t = time*25;
cam.rotation.z = 0.05*s*noise1(t);         // roll
camShake.pitch = 0.04*s*noise1(t+100);     // add to look pitch, don't overwrite it
camShake.yaw   = 0.04*s*noise1(t+200);
```
- Use a cheap 1D value-noise (precomputed 256-entry smooth table) instead of Math.random, so it is smooth rather than jittery. Respect a "reduce motion" option (important for school use).
- Source: Squirrel Eiserloh, GDC 2016 "Math for Game Programmers: Juicing Your Cameras With Math" https://www.youtube.com/watch?v=tu-Qe66AvtY

### 1.7 Procedural walk cycle for rigid-part characters
- Drive a phase φ by distance traveled. Rules that make it read well:
  - Legs and arms: `rot = sin(φ)*A`, arms opposite to legs. Cozy characters can use small A (20-30 deg).
  - Body bob at 2φ: `y = |sin(φ)|*h` (a bounce that peaks mid-stride).
  - Body roll/sway: `sin(φ)*small`.
  - Idle: a slow breathing scale on the chest (`1+0.01*sin(t*2)`).
  - Blend idle to walk with a spring on a `speed01` weight, never a hard switch.
  - Head: counter-rotate against body yaw to keep the gaze stable, then add a spring-lag.
- Foot planting is not needed for rigid-part characters, but keep stride length proportional to speed to avoid skating.
- Cost: a few trig calls per character. Use distance LOD (1.8 below).
- Sources: David Rosen, "Animation Bootcamp: An Indie Approach to Procedural Animation" (GDC 2014, Overgrowth) https://www.youtube.com/watch?v=LNidsMesxSE ; Wolfire blog posts on the same.

### 1.8 IK-lite head look-at
- Compute yaw and pitch to the target in the body's local space, clamp (yaw +-70 deg, pitch +-35 deg), and critically damp the angles. Distribute: 70% head, 30% body for natural motion. Only look if the target is within range and inside the front cone. Otherwise damp back to 0.
```js
_v.copy(target).applyMatrix4(body.matrixWorldInverse? ...) // use a cached inverse
const yaw = Math.atan2(_v.x, _v.z), pitch = Math.atan2(-_v.y, Math.hypot(_v.x,_v.z));
head.rotation.y = smoothDamp(sy, clamp(yaw,-1.2,1.2), 0.15, dt);
```
- Add random micro-saccades (small gaze offset updated every 1-3 s) for life. Cost: negligible.

## 2. Machine animation that reads well
- **Pistons/hammers**: use asymmetric stroke, a slow wind-up (ease-in-out, 70% of the cycle) and a fast strike (ease-in, 15%), then dwell at the bottom for 1-2 frames and a quick spring recoil (10-15%). Contact frame triggers: dust puff, camera trauma proportional to distance, sound, and a point-light-free emissive flash.
- **Cams and crank-slider**: do not use sin for pistons. Crank: `x = r*cos(θ) + sqrt(l² - r²sin²θ)`. It is non-sinusoidal and looks mechanically right. Drive all linked parts from one master angle θ so gears, pistons and belts always agree.
- **Gears**: rotation `θ2 = -θ1 * (teeth1/teeth2)`, with a half-tooth phase offset for meshing. Use the same angular speed table across the whole machine.
- **Belts/conveyors**: do not move meshes; scroll the texture (`map.offset.x += v*dt`; repeat wrapping). Items on the belt are moved at the same v. Zero extra draw cost.
- **Drills**: spin at a high rate plus a small axial vibration (0.005 amp, 30 Hz noise) and a slow plunge. Add spool-up and spool-down ramps with a spring on angular speed, since an instant start looks cheap.
- **Overlapping action**: add a 1-2 frame lag between linked parts (e.g. hose and lid) via springs. Add a small settle jiggle after a stop.
- **Steam/particle and sound sync**: drive everything from phase events, not independent timers. Emit on `phase crosses 0.85`; play the sound on the same event, with the sound pitch/gain tied to the machine's speed (a spring-smoothed `power`). Vary the pitch +-5% per hit. Distance-gate emitters and sounds.
- Particles on low-end: one `THREE.Points` or an instanced-quad pool per machine type with a ring-buffer; update positions in the vertex shader from `(uTime - aBirth)` so the CPU does nothing per particle.
- Sources: Rosen talk above; "Mechanical animation" Blender Guru/Grant Abbitt tutorials for linkages; Bartosz Ciechanowski, "Mechanical Watch" https://ciechanow.ski/mechanical-watch/ (gear intuition).

## 3. Blender clips (glTF + AnimationMixer) vs procedural
| Use clips | Use procedural |
|---|---|
| Fixed one-shot, hero actions: character emote, door open, chest open, intro cutscenes, complex mining-machine start-up sequences | Anything continuous or reactive: walk blending with speed, look-at, sway, bob, fans, pistons driven by game state, impacts |
| Needs art direction (anticipation curves) | Needs parameterization (speed, load, power) |
| Cheap runtime: just sampling tracks | Cheap if allocation-free |

Recommendation: keep the rigid-part characters and machines procedural. Use clips only for a few authored one-shots (open/close, celebration), played on the rigid nodes via the mixer.

Three.js usage:
```js
const mixer = new THREE.AnimationMixer(gltf.scene);
const act = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations,'Open'));
act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
// each frame, only for visible/near objects: mixer.update(dt)
```
Gotchas:
- One mixer per animated object group, not per node. Node names must be unique, since tracks bind by name (`nodeName.position`).
- `clipAction` caches; do not recreate per play.
- `act.crossFadeTo(other, 0.2)` for blends.
- Do not run the mixer on far or offscreen objects.

Headless export (bpy):
- Animate the rigid parts as object-level actions (location/rotation/scale keyframes on each child object); no armature is needed. This is the smallest export.
- Export call:
```python
bpy.ops.export_scene.gltf(
  filepath=out, export_format='GLB',
  export_animations=True,
  export_animation_mode='ACTIONS',   # one clip per action; or 'NLA_TRACKS' to control which actions merge
  export_force_sampling=True,        # bake; handles drivers/constraints
  export_frame_step=2,               # halves size; fine for smooth motion
  export_optimize_animation_size=True,
  export_anim_single_armature=True,
  export_apply=True,                 # apply modifiers (not for shape keys)
  export_yup=True,
)
```
- Name actions exactly as the clip names you will look up (`Open`, `Idle`); also set `action.use_fake_user = True` so unassigned actions are not dropped from the export. In ACTIONS mode, only actions on the exported objects are written. Push actions to NLA tracks (`track = obj.animation_data.nla_tracks.new(); track.strips.new(name, start, action)`) if you need NLA_TRACKS.
- Set `scene.render.fps` to 24/30 to match your expected timing; set `frame_start`/`frame_end` per action (`action.frame_range`).
- Keep rotation mode consistent (quaternion or Euler per object), and keep pivots at joints (already your convention).
- Size: use few keys and linear/bezier interpolation. Use `gltf-transform` (`npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt`) or `resample` / `prune` in post. Use meshopt rather than Draco for faster decode on Chromebooks (needs `MeshoptDecoder` set on `GLTFLoader`).
- If you use armatures later: cap 4 bones per vertex, keep bone count under about 40, and note that skinned meshes cost CPU or vertex-shader work. The rigid approach is cheaper.
- Sources: Blender manual glTF exporter https://docs.blender.org/manual/en/latest/addons/import_export/scene_gltf2.html ; three.js manual "Animation system" https://threejs.org/docs/#manual/en/introduction/Animation-system ; three.js example `webgl_animation_keyframes`, `webgl_animation_multiple` ; glTF-Transform https://gltf-transform.dev

## 4. Cheap, beautiful lighting (fixed light count)

### 4.1 Baked lighting from Blender
- Bake AO and light into vertex colours (cheapest) or a lightmap on UV2, and store only the result. Headless:
```python
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT','INDIRECT'})  # Cycles, to a vertex-colour target (Blender 3.2+: bake target 'VERTEX_COLORS' / color attribute)
```
  Or bake to a 256-512 px image on UV1 and export `TEXCOORD_1`.
- Three.js: for vertex-colour AO, set `material.vertexColors = true` and the glTF COLOR_0 multiplies base colour. For a lightmap, `mat.lightMap = tex; mat.lightMapIntensity = 1.5;` (uses uv1; set `tex.channel = 1`).
- Why: you get GI-looking shading with zero runtime lights, which is ideal for Lambert on low tier. Dynamic lights (lanterns) then add on top.
- Cost: free at runtime; memory only. For a cave built from repeated modules, vertex AO per module (corners, crevices) works with instancing, while lightmaps need unique UVs.
- Sources: three.js example `webgl_materials_lightmap`; Blender manual "Baking" https://docs.blender.org/manual/en/latest/render/cycles/baking.html

### 4.2 Fake dynamic lanterns without extra lights
- Keep the fixed rig (e.g. 1 directional or hemisphere + N point lights). For many lanterns, do not add lights. Instead:
  - Emissive lantern mesh (emissive colour * intensity > 1 so bloom picks it up; with `toneMapped` on).
  - **Additive glow sprite or quad** (radial gradient texture, `depthWrite=false`, `blending=AdditiveBlending`), billboarded in the vertex shader. Same texture for all, so it batches via InstancedMesh.
  - **Light-decal quads**: an additive soft circle on the floor/wall under each lantern, faking its pool of light. Cost is a quad.
  - A small pool of real PointLights (e.g. 2-4) re-positioned each frame to the nearest lanterns. This keeps the count constant (the shader never recompiles); set unused ones to `intensity 0` and place far away.
- Flicker: `intensity = base * (0.9 + 0.1*noise(t*8 + id))`, applied to the emissive intensity, the sprite scale and the pooled light, all from one value.
- Cost: sprites are cheap in fill-rate if small; limit overdraw (Chromebooks are fill-bound). Use `alphaTest`-style tight quads rather than huge ones.

### 4.3 Emissive + bloom
- Make bloom selective via values, not layers: set bloom threshold about 1.0 on a HDR buffer so only emissive > 1 blooms; no second render pass. Keep `UnrealBloomPass` at half resolution and mip count 3-4, or use a cheap dual-filter bloom. Disable on low tier (already planned); compensate there with sprite glow halos (above).
- Source: three.js example `webgl_postprocessing_unreal_bloom_selective`; pmndrs/postprocessing `SelectiveBloomEffect` https://github.com/pmndrs/postprocessing

### 4.4 Fake volumetric light shafts
- Cone or cards: an open cone mesh (or 2-3 crossed quads) with an additive, `depthWrite=false`, `side: DoubleSide` material, a gradient texture or shader alpha fading along its length and with fresnel at the edges, plus slow UV scroll of a noise texture for dust shimmer. Fade by camera distance and view angle to hide the card edges.
```js
const mat = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  uniforms:{uTime:{value:0}, uColor:{value:new THREE.Color(1.0,0.8,0.5)}},
  vertexShader:`varying vec2 vUv; varying float vF; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); vF=pow(abs(dot(n,normalize(-mv.xyz))),2.); gl_Position=projectionMatrix*mv; }`,
  fragmentShader:`uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying float vF;
    void main(){ float a=pow(1.-vUv.y,2.)*vF*(0.6+0.4*sin(vUv.x*20.+uTime)); gl_FragColor=vec4(uColor*a,a); }`});
```
- Use for: skylight shafts through ceiling holes, lantern halos, ventilation shaft beams.
- Cost: low (a few quads); overdraw is the risk, so keep them thin and few.
- Source: three.js forum "volumetric light cone" threads; Codrops/Maxime Heckel "Volumetric lighting with post-processing" (for the high tier only) https://blog.maximeheckel.com/posts/real-time-dreamy-cloudscapes-with-volumetric-raymarching/ ; Ben Golus, soft particle/cone shaders.

### 4.5 Hemisphere, probes, fog
- `HemisphereLight` (sky warm-grey, ground deep brown) at about 0.4-0.6 gives free ambient with a vertical gradient, and it is one light. It beats AmbientLight for form readability.
- Low tier: Lambert plus hemi plus baked vertex AO looks nearly as good as Standard.
- Light probes (`LightProbe`, SH): bake an SH from a captured cube once, then use it as the ambient term. It costs one fixed light; use it only if you drop the hemisphere. Mostly unnecessary here.
- Fog: `scene.fog = new THREE.FogExp2(0x0b0906, 0.035)`. In a mine, fog is the most effective depth cue and hides far-plane pop-in and draw distance cost, so you can use a short camera far. Colour the fog warmer near lanterns by tinting (a coloured fog is a global colour), or fake it with light shaft cards. Match the clear colour to the fog colour.
- Lantern warmth versus cool ambient: warm (2700 K-ish `0xffb060`) lanterns against cool blue-grey fill gives the cozy contrast.

### 4.6 Ventilation visuals
- **Fans**: a single `rotation.z += speed*dt` per fan, or better, a vertex-shader rotation so thousands of fans share one InstancedMesh with a `aSpeed`/`aPhase` attribute and one `uTime` uniform. Add a slight motion-blur cheat: at high speed, cross-fade the blades to a semi-transparent disc texture. Spool-up with a spring.
- **Airflow**: scrolling streak texture on a duct-shaped additive tube, or small `Points` that follow the duct axis in the vertex shader (`pos = start + dir * fract(uTime*speed + aPhase) * len`). Dust and lantern flames lean in the flow direction (apply a small offset on the sprite).
- **Dust motes**: one `THREE.Points` (about 300-800) in the camera's local volume, positions wrapped in the vertex shader with `mod()` around the camera so the cloud follows the player; drift = `sin` per particle; size attenuation; twinkle when they cross light cones (modulate alpha with a noise or the cone's mask). Zero CPU per frame except one uniform.
```glsl
vec3 p = position + vec3(sin(uTime*.2+aSeed*6.), uTime*.03, cos(uTime*.17+aSeed*9.))*.5;
p = mod(p - uCamPos + uBox*.5, uBox) - uBox*.5 + uCamPos; // wrap around camera
```
- **Ventilation in the story**: tie the visuals to gameplay (fan power gates air quality). Make the fog density and the dust speed a function of `airQuality` (spring-smoothed), so ventilation upgrades visibly clear the haze. Flames and cloth (banners/curtains) sway with airflow (vertex-shader sine, below).

## 5. Performance rules for low-end devices
1. **No per-frame allocations**: preallocate Vector3/Quaternion/Euler/Matrix4 scratch objects at module scope; never `new` or spread in update loops; no closures or array `map/filter` in hot paths; use `for` loops. Check with Chrome DevTools Memory "allocation timeline" to find GC sawtooth.
2. **Update throttling by distance/visibility**: tiers: near (<15 m, every frame), mid (15-40 m, every 2nd-3rd frame with accumulated dt), far (>40 m or frustum-culled, skip, or run on an analytic function of time so state is correct on return). Use `object.visible`/frustum test with a cached `Frustum`. Stagger by `(frame + id) % n`.
3. **Analytic animation**: make machine pose a pure function of `(time, state)` rather than integrated state, so skipping frames costs nothing and there is no drift.
4. **Instancing**: repeated animated parts (fans, gears, lanterns, crates, conveyor rollers) in an `InstancedMesh`; update `setMatrixAt` only for near and active ones and set `instanceMatrix.needsUpdate` once per frame. Better, animate in the vertex shader using per-instance `aPhase`/`aSpeed`, and have zero matrix uploads.
5. **GPU vertex animation** (fans, foliage, cloth, flames, dust):
```js
mat.onBeforeCompile = s => { s.uniforms.uTime = U.time;
  s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>',
  `vec3 transformed = position; transformed.x += sin(uTime*2. + position.y*3.)*0.03*position.y;`); };
```
   `onBeforeCompile` keeps built-in fog and lighting. One shared uniform object means a single update.
6. **Share materials and geometry**: avoid cloning materials per machine; per-instance variation goes through instance attributes or `userData`-driven uniforms on a shared `time` object. Do not toggle `material.needsUpdate`, light count, shadow flags, or `fog` at runtime (recompiles stall Chromebooks).
7. **matrixAutoUpdate**: set `matrixAutoUpdate=false` on static objects and call `updateMatrix()` once; keep animated hierarchies shallow (rigid parts have 4-6 nodes, which is fine). For static baked map chunks, merge geometry by material.
8. **Draw calls and fill rate** matter more than JS for Chromebooks: keep draw calls under about 200 to 300, minimize transparent overdraw (glow sprites, shafts, fog cards), use `renderer.setPixelRatio(Math.min(dpr, 1.5))` and a dynamic resolution scale (drop to 0.75 if the frame time over 30 frames exceeds 24 ms).
9. **Fixed timestep for springs**, with `dt = Math.min(dt, 1/30)`; this also prevents the spiral after tab-switching.
10. **Pools**: particles, decals, sound voices and hit effects come from ring buffers; cap sounds (e.g. 8 voices) and drop the farthest.
- Sources: three.js manual "How to dispose", "Optimize lots of objects" https://threejs.org/manual/#en/optimize-lots-of-objects ; three.js examples `webgl_instancing_dynamic`, `webgl_buffergeometry_instancing`; Discover three.js "Performance tips" https://discoverthreejs.com/tips-and-tricks/ ; Chrome DevTools GC docs.

## Top-10 checklist (impact per effort for BEDROCK VAULT)
1. **Add `smoothDamp`/spring util and replace every `lerp(a,b,k)` smoothing** (camera, viewmodel, heads, doors, UI). One hour, global quality boost.
2. **Viewmodel layering**: spring sway, distance-phased bob, landing dip, and a 4-pose pickaxe swing with a fast strike and an overshoot settle.
3. **Trauma camera shake** (rotation-based, noise table, `trauma^2`), fired on rock hits, machine stamps (distance-scaled), and cave-ins. Add a "reduce motion" toggle.
4. **Hit-stop (40-100 ms) plus a one-frame emissive flash** and a dust puff on every ore break.
5. **Drive all machine parts from one master phase**, with crank-slider piston curves, an asymmetric hammer stroke and spool-up/spool-down. Emit steam, sound and shake from phase events.
6. **Bake vertex-colour AO in Blender** (headless, Cycles bake to color attribute) for all cave and machine modules, plus a hemisphere light. This is the best Lambert-tier visual upgrade for free.
7. **Fake lantern light**: emissive meshes, additive glow sprites, floor light decals, flicker from a single noise value, and a fixed small pool of real point lights re-assigned to the nearest lanterns. Keep the count constant.
8. **Dark warm fog (`FogExp2`) plus a camera-following vertex-shader dust-mote `Points` cloud** and a few additive light-shaft cones for skylights and vents; tie fog density and dust speed to the ventilation/air-quality stat.
9. **Rigid-part character polish**: phase-by-distance walk with 2φ bob, an idle breathing scale, head look-at with clamps and spring lag, and secondary lag on carried items (lantern, backpack).
10. **Perf guardrails**: zero-allocation update loops, distance/visibility-tiered update rates, analytic (time-function) machine poses, and instanced vertex-shader fans and foliage. Use Blender clips (with `export_force_sampling`, `export_frame_step=2`, meshopt) only for a few authored one-shots.

Further reading: "Juice it or Lose it" (Jonasson/Purho, GDC 2012/ Nordic Game) https://www.youtube.com/watch?v=Fy0aCDmgnxg ; Freya Holmér, "Lerp smoothing is broken"/"The Beauty of Bézier Curves" (YouTube, acegikmo) ; Acerola, "Procedural animation" videos ; three.js forum https://discourse.threejs.org (search: "procedural animation", "light shafts", "onBeforeCompile instancing") ; Rosen, "Animation Bootcamp" (GDC 2014).

Outside performance sources (desktop pass, 2026-12): the community Claude skill `threejs-performance` from
https://github.com/cloudai-x/threejs-skills (MIT) — measure with `renderer.info` before optimizing, shadow passes count
in `info.render.calls`, freeze static shadow casters, `matrixAutoUpdate = false` for static scenery, `compileAsync`
behind the loading screen, narrow raycast lists, cap the pixel ratio (fill cost grows with its square), no per-frame
allocations; its `threejs-postprocessing` skill notes that a composer's buffers are only multisampled when you pass
`samples` — and then both ping-pong buffers are. Web summaries of the 2025–26 three.js perf guides (utsubo "100 tips",
threejsroadmap "Draw calls: the silent killer", Codrops "Building efficient three.js scenes") agree: draw calls under
~100–300, BatchedMesh/InstancedMesh for repeats, fixed (not FPS-driven feedback) pixel-ratio caps, KTX2 textures.
