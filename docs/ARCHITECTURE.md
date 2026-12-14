# BEDROCK VAULT — architecture & swarm contract

First-person Three.js mining game. Plain ES modules, no framework, no build step needed for development.
`npm start` serves the repo at http://localhost:5173 (import map → `vendor/three`). `npm run build` bundles
everything into one offline file, `dist/bedrock-vault.html`.

## Core loop (must always work)

Spawn facing the giant rock → swing (click/hold) → rock cracks, chips, sounds heavier → rock splits → chest →
E opens it (mouse released) → three cards flip → equip (Tab) → upgrade at the Forge with ore shards → sell spares
at the Sell Counter → buy a Piston Hammer → place it on a pad → it helps break the next, tougher layer → …
→ Crystal Core (end of tier 1) → tier 2 repeats with scaled HP.

## Ownership (one owner per file — edit only files you own)

| Area | Owner | Files |
|---|---|---|
| Shared state, balance data, events, combat, progression, actions, UI shell, objectives, main loop, build | **lead** | `src/main.js`, `src/core/*`, `src/ui/ui.js`, `src/ui/dom.js`, `src/ui/objectives.js`, `index.html`, `server.mjs`, `scripts/*`, `package.json` |
| 1 · First-person gameplay | agent 1 | `src/player/controls.js`, `src/player/pickaxe.js`, `src/player/interact.js`, `src/ui/hud.js` |
| 2 · Rock & rewards | agent 2 | `src/rock/rock.js`, `src/rock/chest.js`, `src/rock/drops.js` (+ new files under `src/rock/`) |
| 3 · Cards & forge | agent 3 | `src/cards/*` |
| 4 · Economy & automation | agent 4 | `src/economy/*` |
| 5 · Cavern & feedback | agent 5 | `src/world/*` |
| 6 · Integration & playtest | agent 6 | `tests/*` |

You may add new files inside your own folder. Do not edit another owner's file — if you need something from
it, code against the documented interface and list the request in your final report.

## Module contract

Each module exports `create(ctx)` → object with optional `update(dt, t)` (every frame after start) and
`start()` (once, after every module exists). During `create()` use only: `ctx.THREE, scene, camera, renderer,
state, events, data, actions, ui, save, assets, addCollider, removeCollider, colliders`. Register interactables and
touch other modules inside `start()`, `update()` or event handlers.

The simulation never pauses after the title screen: machines keep working while panels are open.

## Shared context (`ctx`)

| key | what |
|---|---|
| `quality` | graphics tier (`src/core/quality.js`): `level`, `tier` flags read at create() (post, shadows, lights, lambert, particles, rockDetail, geoScale, decor…), `scale`, `fps`, `onScaleChange`, `onDowngradeSuggested`, `downgradeLive()` |
| `state` | the save tree (see `src/core/state.js` header). **Read freely; mutate only via actions/combat/progression.** |
| `events` | `on(name, fn) → off`, `once`, `emit`. Canonical event list in `src/core/events.js`. |
| `data` | `src/core/data.js` — LAYOUT, PLAYER, LAYERS, CARDS, RARITIES, MACHINES + helpers (`layerDef`, `cardText`, `cardSellValue`, `cardUpgradeCost`, `machineStats`, `machineUpgradeCost`, `machineUnlocked`, …). All balance numbers live here. |
| `actions` | `equipCard, unequipCard, upgradeCard, sellCard, sellDuplicates, duplicateCards, buyMachine, placeMachine, buyAndPlace, upgradeMachine, freePads, machineOnPad, canBuyMachine, grantCard, addGold, addShards, isEquipped, findCard` → `{ ok, reason? }` |
| `combat` | `swingImpact(origin, dir)`, `machineHit(machine, baseDamage, point, normal)`, `applyDamage`, `canDamage()` |
| `progression` | `breakLayer, openChest, closeChest, advanceLayer, currentLayer(), depth()` |
| `ui` | `openPanel({ id, title, subtitle, accent, wide, className, wrapClass, render, onClose, refreshOn, closeOnE })`, `closePanel()`, `isPanelOpen(id?)`, `inputActive()`, `toast(text, kind)`, `banner(title, sub, opts)`, `layer(name, z)` |
| `addCollider({x,z,r})` | circles the player can't walk into; mutate `.r/.enabled` |
| `assets.swapIn(name, group)` | optional GLB override from `assets/models/<name>.glb` (+ manifest.json) |
| `interact` | `register({ id, position, radius, prompt, onInteract, enabled?, priority? })`, `current()`, `trigger()` |
| `player` | `position, getEyePosition(target?), getLookDirection(target?), setPosition(x,z), setLook(yaw,pitch), getYaw/getPitch, shake(i, d), kick(), punchFov()` |
| `pickaxe` | `swing()`, `object3D` |
| `cards` | `getModifiers()`, `equippedCards()`, `openInventory()` · `src/cards/cardArt.js`: `cardElement`, `drawCardCanvas(card, { onUpdate })`, `createCardTexture`, `createHoloCardMesh`, `createHoloCardMaterial(texture, rarity)` · `effects.js`: `describeModifiers`, `compareCardLevels`, `cardStats` |
| `forge` | `open()` |
| `drops` | `rollChest({ tier, layer, depth, isCore })` |
| `rock` | `raycast(origin, dir, maxDist)`, `isDamageable()`, `surfacePointToward(pos)`, `relocateWeakSpot(i)`, `getWeakSpots()`, `getDamage()`, `getRadius()`, `fx`, `object3D` |
| `chest` | `object3D`, `base`, `lid`, `isRevealing()` |
| `shop` | `open()` |
| `machines` | `openPad(i)`, `list()`, `totalDps()`, `activeDps()` |
| `machineModels` | `create(type, level) → { object3D, update(dt, { progress, active }), setLevel(level) }` |
| `fx` | `burst({ position, normal, color, count, speed, size, gravity, life })`, `requestLight()`, `flashLight()` (fixed pool of 3 dynamic lights) |
| `audio` | event-driven; `play(name)`, `drip()` |
| `world` | `render()`, `resize(w, h)` (post-processing) |
| `floaters`, `hud`, `objectives` | event-driven, no required API |

## Layout (from `data.LAYOUT`)

Rock at origin (radius 5.0 → 4.0 as layers deepen). Player spawns at (0, 11.5) looking toward −z. Forge on the
right at (10.2, 8.6), Sell Counter on the left at (−10.2, 8.6), four machine pads at (±6.4, ±5.4), chest at
(0, 2.6). Cavern floor radius 16, walkable radius 14.6, ceiling 11.

## Debug / test API

`window.__bv = { ctx, state, THREE, data, debug }`; `debug.start()` begins play without pointer lock,
`debug.step(seconds)` advances the simulation synchronously, plus `teleport, look, aimAt, swing, interact,
setTimeScale, give, snapshot`. `?fresh` in the URL wipes the save on load.

## Style

Dark industrial cavern, warm amber light (#ffb347) as the UI accent. CSS lives in each module via
`injectStyle(id, css)`; use the CSS variables from `src/ui/ui.js` (`--bv-amber`, `--bv-panel`, `--bv-text`,
`--bv-muted`, `--bv-good`, `--bv-bad`, `--bv-gold`, `--bv-shard`) and the `.bv-btn` button classes.
All audio is synthesized with WebAudio and all models are procedural, so the build runs offline.

## Rendering hook

`main.js` calls `ctx.world.render()` each frame if it exists (agent 5 owns post-processing: EffectComposer,
bloom, output pass), else `renderer.render(scene, camera)`. On resize it calls `ctx.world.resize(w, h)`.
Vendored addons: loaders/GLTFLoader, utils/BufferGeometryUtils, geometries/{RoundedBox,Convex}Geometry,
math/{ConvexHull,ImprovedNoise,SimplexNoise}, postprocessing/{EffectComposer,RenderPass,UnrealBloomPass,
OutputPass,ShaderPass,Pass,MaskPass,SMAAPass}, shaders/{Copy,LuminosityHighPass,Output,SMAA,FXAA,Vignette}Shader,
environments/RoomEnvironment.

## Art assets

Optional files in `assets/` replace procedural art (see `src/core/assets.js`, `docs/MODELS.md`,
`assets/cards/README.md`). The dev server lists them live; `npm run build` inlines them.

## Test hooks (`data-test` attributes)

Agent 6's playtest clicks real UI. Put these attributes on the buttons:
`chest-collect`, `chest-equip-<uid>`; inventory `equip-<uid>`, `unequip-<uid>`; forge `forge-select-<uid>`,
`forge-upgrade` (upgrades the selected card; if the forge shows one button per card use `forge-upgrade-<uid>`);
shop `sell-<uid>`, `sell-dupes`, `buy-<type>`, `machine-upgrade-<uid>`; pad panel `pad-buy-<type>`,
`pad-place-<type>`, `machine-upgrade-<uid>`; any confirm dialog `confirm-yes`. Panel ids: `chest`, `cards`,
`forge`, `shop`, `pad`.

## Extra events added by the swarm

`machine:landed { machine }` (a placed machine touches down), `machine:idle { machine, idle }`, `card:flip { index, card }`,
`interact:focus { id }`.

## Expansion: rooms, gear, gems (swarm round 2)

| Area | Owner | Files |
|---|---|---|
| Zones core (travel, bounds), data, state, actions, ui/hud/tutorial glue | **lead** | `src/core/zones.js`, `src/core/*`, `src/main.js`, `src/ui/*` |
| Rooms + tunnels (mine tunnel mouths, room shells, lighting/mood per room, static decor, colliders, anchors) | rooms agent | `src/world/rooms.js` (+ `src/world/rooms/*`), `src/world/props.js`, `src/world/cavern.js` |
| The Deep (monster rounds, AI, player HP, weapon hits, death, rewards, arena HUD) | arena agent | `src/arena/*` |
| Gems (Polishing Works bays, Gem Market NPCs + sets + combos, gem bag UI) | gems agent | `src/gems/*` |
| Gear (pickaxe + weapon rarities: Gear panel, viewmodels, chest reveal extras, selling gear) | gear agent | `src/gear/*`, `src/player/pickaxe.js`, `src/player/pickaxeModel.js`, `src/rock/chestReveal.js`, `src/economy/shop.js` |
| Blender: characters (monsters + NPCs) | blender-characters agent | `tools/blender/models/{monster_*,npc_*}.py`, `assets/models/{monster_*,npc_*}.glb` |
| Blender: items + props (pickaxes, weapons, gems, tunnel arch, arena/factory/market props) | blender-props agent | the other new `tools/blender/models/*.py` + their `.glb` |

**Zones API** (`ctx.zones`): `current` ('mine' | 'arena' | 'factory' | 'market'), `travel(to)`, `is(id)`, `def(id)`,
`clamp(pos, vel)`. Rooms are far from the mine (`ZONES` centers ±150 m); the camera far plane (90 m) means only the
current zone is drawn. **Colliders and interactables take `zone`** (default `'mine'`); only the current zone's are
active. Never change the scene's light count at runtime; rooms add no lights on the low tier.

**Rooms API** (`ctx.rooms`): `root(zone)` → group to add room objects to, `anchor(zone, name)` → Vector3 for
`spawn0..5` (arena), `bay0..2` (factory), `jeweler|collector|trader` (market); `mood(zone)` → the room's fog /
hemisphere / light-slot mood; `mineStatic` (tunnel-mouth decor the cavern batches with its own props); `batched`
(Promise: room decor merged). **Lights:** rooms add none — `cavern.js` moves the mine's own lights into the current
room and applies its mood, so the light count never changes (4 low, 8 medium, 20 high).
**Draw calls on Lambert tiers (low / safe):** `batchStatic(..., { bakeColors: true })` writes plain (untextured,
non-glowing) material colours into vertex colours so all of them share one draw call; the polishers and NPCs are
collapsed per joint the same way (`src/gems/bake.js`); the first-person glove is one mesh.

**Gear / gems actions** (`ctx.actions`): `grantGear(kind, id)`, `equipGear(kind, uid|null)`, `sellGear(kind, uid)`,
`equippedPickaxe()`, `equippedWeapon()`, `findGear`, `gemCount(id, polished)`, `grantGems(id, n, polished)`,
`takeGems(list)`, `sellGems(list, gold, npc)`, `startPolish(bay, gemId)`, `tickPolish(dt)`, `collectPolish(bay)`,
`unlockBay()`, `arenaReward({ gold, shards, gems })`, `arenaDeath()`.

**Combat routing:** the swing impact goes to `ctx.combat.swingImpact` in the mine and to
`ctx.arena.playerAttack(eye, dir)` in The Deep; no swinging in the factory / market. The equipped pickaxe merges into
the card modifiers (`effects.js`).

**New events:** `zone:leave {id, to}`, `zone:enter {id, from}`, `gear:changed`, `gems:changed`, `gems:sold`,
`polish:started|done|collected|unlocked`, `arena:penalty`, and (arena module) `arena:round {round}`,
`arena:kill {monster}`, `arena:hurt {damage}`, `arena:death`, `arena:cleared {round}`.
`chest:open` now also carries `gear: [{kind, item}]` and `gems: [{id, n}]`.

**New test hooks:** `gear-equip-<uid>`, `gear-sell-<uid>`, `gear-equip-iron`, `gear-equip-unarmed`,
`gear-best-pickaxe|weapon`, `gear-sell-spares`, `shop-tab-gear`, `polish-start-<bay>-<gemId>`, `polish-collect-<bay>`,
`polish-collect-all`, `polish-unlock`, `npc-sell-<npc>`, `jeweler-sell-raw|polished`, `jeweler-sell1-<id>-<raw|polished>`,
`collector-fill-<requestId>`, `trader-combo-<comboId>`, `trader-auto|select|clear-<comboId>`, `trader-gem-<id>`, `arena-leave`.

**Module APIs (as built):**
- `ctx.gear`: `openGear()`, `iconURL(kind, id)`, `gemIconURL(id)`, `tile(...)`, `gemChip(...)`. `ctx.pickaxe.held()` /
  `setHeld()` — the held viewmodel follows the equipped pickaxe in the mine and the weapon in The Deep. Weapon swings
  emit `player:attack { swingIndex, weapon }` (plays `slash`) instead of `player:swing` (the pickaxe whoosh).
- `ctx.gems`: `renderBag(container, { compact, title })`, `gemIcon(id, { polished, size, count, dim })`,
  `createGemModel(id, { polished })`, `openPolish(bay)`, `openNpc('jeweler'|'collector'|'trader')`, `openBag()`, `requests()`.
- `ctx.arena`: `playerAttack(eye, dir)` → `{ hit, kills, damage, crit }`, `state()`, `monsters()`; debug:
  `debugKillAll()`, `debugSpawn(type, x, z)`, `debugSetHp(n)`, `debugSkip()`. Pacing knobs: `src/arena/tuning.js`.
- Articulated GLBs (monsters, NPCs, `gem_polisher`'s `wheel`) keep one node per joint; the arena and gems modules
  collapse each joint's meshes into one vertex-coloured mesh (+ one glow mesh) to keep draw calls low.
