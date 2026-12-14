# BEDROCK VAULT → Roblox — port plan

> **For the implementing agent (Astra).** This is the build plan for moving Bedrock Vault from the browser
> (Three.js) to **Roblox**, using **Roblox Studio** for the place and **Blender** for models. The browser build in
> this repo is the **finished core gameplay loop** and is the **reference implementation**: when this plan and the
> JS code disagree, the code wins. All balance numbers are exported to **`docs/roblox/balance.json`**
> (regenerate with `node scripts/export-balance.mjs`) — never invent or retune numbers while porting.
> Long-term direction (hub, extra rooms, monsters, battle area): `docs/VISION.md`.
>
> **Start with §0 (Phase 1): the map, the 8-player claim and the mining loop only.** Everything else comes after,
> one iteration at a time.

---

## 0. BUILD THIS FIRST — Phase 1: map + 8-player claim + mining loop

**Only these three things, playable and working, before anything else.** Everything after Phase 1 is added by
iterating on a game that already runs.

| Build now (Phase 1) | Not yet (later iterations) |
|---|---|
| **Map:** hub in the middle, 8 tunnels (spokes), 8 mining spaces — greybox first, Blender models once it plays | Forge, Sell Counter, Card Fuser (the hub just has empty spots reserved for them) |
| **8-player claim:** 8-player servers, claim gate per space, one space per player, owner-only mining, leave/rejoin | Chests and cards, equip slots, upgrades |
| **Mining loop:** pickaxe swing → server-validated hits → rock HP bar with 4 veins → rock splits → next, tougher layer rises with a random rarity rock type → ore shards counted | Auto-miners and machine pads |
| **Minimal save:** rock tier/layer/HP + ore shards per player (DataStore, session lock), so rejoining continues where you left off | Tutorial, music/SFX polish, Crystal Core payoff, monsters, battle area, extra rooms |

**Phase 1 rules** (all from `balance.json` / the JS reference): pickaxe base damage, swing cadence and reach
(`player`), layer HP by depth + tier scaling (`layers`, `constants.TIER_HP_MULT`), 4 veins per layer, the
random rock-type roll per save seed (`rockTypes`, `rockRarity`, port of `rockTypeKey`), ore shards per HP and
break shards. **No cards yet** — so no damage multipliers: every swing deals the base damage (the starting
pickaxe "always works" rule).

**Phase 1 is done when** (test in Studio with Test → Clients and Servers, 8 players):
1. All 8 players spawn in the hub, see the 8 tunnels, and each can claim a **different** free space; a 9th join is
   impossible (server holds 8); claiming a taken space is refused.
2. Each player mines **only their own** rock (other players' swings do nothing there); HP bar and veins update; the
   first rock (120 HP) breaks after ~24 swings; the split plays and the next layer rises with its rock type name.
3. Ore shards count up with every hit and on each break.
4. A player leaves → their space resets and becomes free; they rejoin, claim any space, and their rock layer, HP
   and shards are exactly as they left them.
5. No errors in the server or client output during a 10-minute 8-player session.

---

## 1. Scope of the port

**In scope (this plan):** the complete single-player core loop, multiplayer-ready, in an **8-player server where
each player claims one mining space** (their own mine room):

mine the giant rock → it splits → open the vault chest → 3 cards → equip (2 slots) → upgrade at the Forge with ore
shards → sell at the Sell Counter → buy / place / upgrade auto-miners on pads → deeper, tougher, random-rarity
rocks → Crystal Core → next tier · Card Fuser (3 same-rarity → 1 next-rarity) · saves · tutorial.

**Not in scope yet:** extra rooms per player, the monster open world, monsters, the battle area (see
`docs/VISION.md` — build the core so those can be added later).

**Definition of done:** 8 players can join one server, each claims a free mining space, plays the loop above with
the same numbers and pacing as the browser build (§11), leaves, rejoins later and finds their progress intact.

---

## 2. The claim feature (mining spaces)

- A server holds **max 8 players** (`Players.MaxPlayers = 8`) and **8 mining spaces** ("plots").
- **Layout:** a central **hub** with **8 tunnels (spokes)** leading out to the 8 mining spaces, matching the
  sketch in `docs/vision/hub-sketch.png`. The **Forge, Sell Counter and Card Fuser live in the hub**, shared by all
  players (each player's interaction is still with their own cards / gold).
- **Claiming:** a player spawns in the hub. Each unclaimed space has a **claim gate** at its tunnel mouth with a
  `ProximityPrompt` ("Claim this mine"). Claiming:
  1. Server checks the player owns no space yet and the space is free (first claim wins; no stealing).
  2. Space is assigned (`PlotService`), the owner's name + level shows on a sign above the tunnel.
  3. The player's saved progress (rock layer/HP/phase, chest, machines) is **loaded into that space**.
  4. The player is teleported into their space.
  Add a "Claim my mine" button in the HUD that claims the nearest free space automatically (for younger players),
  and a "Go to my mine" button once claimed.
- **One space per player.** Only the owner can mine the rock, open the chest and use the pads in their space;
  other players may walk in and watch (no griefing: their swings do nothing, prompts are hidden for them).
- **Leaving:** save, despawn the owner's machines/rock state, reset the space to its empty template, mark it free.
- **Rejoin:** the player claims any free space; their progress is per-player (not per-space), so any space works.

---

## 3. Tooling & project setup

| Tool | Use |
|---|---|
| **Roblox Studio** | The place: hub + 8 space templates, lighting, testing (Test → Clients and Servers, 8 players). |
| **Rojo** | Sync Luau source files from this repo into Studio, so the agent edits files, not the Studio UI. **Owns all code.** |
| **Roblox Studio MCP** (built into Studio: Assistant → Manage MCP Servers) | Lets the agent work in the live Studio session: read the game tree, insert / place models, run code, start/stop playtests, read console output. **Used for world building and testing only.** |
| **Luau** (`--!strict` where practical) | All game code. |
| **Wally** (optional) | Packages, e.g. **ProfileStore** for session-locked saves. |
| **Blender** + **Blender MCP** | Models. The agent drives Blender live through the Blender MCP (model, look at the viewport, export). This repo already builds 20 models from scripts: `tools/blender/` (`build_all.sh`). |
| **selene / StyLua** (optional) | Lint / format. |

### Workflow: Blender MCP for models, Rojo for code, Studio MCP for the world

Three tools, three jobs. Keep them apart so models, code and place edits never collide:

0. **The Blender MCP makes the models.** Use it to model and iterate with visual feedback (rock styles + split
   halves, crack/vein meshes, any new station or machine). Rules:
   - every model that ships must be **reproducible from a committed source**: either a Python script in
     `tools/blender/models/` (preferred — same style as the existing 20) or a committed `.blend` in
     `roblox/blender/`;
   - follow `docs/MODELS.md` (pivots, front = +Z, sizes) and stay well under Roblox's per-mesh triangle limit;
   - export **FBX (or GLB)** to `roblox/assets/models/` and commit the exports with the source.
   Then import them into Studio (3D Importer). If the Studio MCP can't import local files, import by hand once
   (or upload via Open Cloud) and let the MCP place and arrange them.

1. **Rojo owns every script.** All Luau lives in `roblox/src/` and syncs into `ServerScriptService`,
   `ReplicatedStorage` and `StarterPlayerScripts`. Every code change is a file diff in git.
2. **The Studio MCP builds and tests the world:** lay out the hub and the 8 claim spaces, import and place the
   Blender models, set up lighting, then start a playtest (8 players: Test → Clients and Servers), read the console
   output and fix bugs in the **Rojo files**.
3. **Rule: never write or edit game code through the MCP.** Its script edits live only inside the place file —
   not in git, easy to lose or overwrite on the next Rojo sync. If the MCP reveals a code bug, fix it in
   `roblox/src/`.
4. **Back up the world:** save the place as text (`roblox/place/BedrockVault.rbxlx`) and commit it at the end of
   each milestone, so the hub, spaces and placed models are versioned too.
5. Check current MCP tool names in Roblox's docs before relying on them; the built-in server replaced Roblox's
   older standalone `studio-rust-mcp-server`.

Suggested repo layout (new top-level folder, does not touch the browser build):

```
roblox/
  default.project.json          Rojo project
  src/
    shared/                     → ReplicatedStorage.Shared
      Balance.luau              generated from docs/roblox/balance.json (script below)
      Rules/Combat.luau          pure functions: damage, crits, weak spots, vein shatter, echo
      Rules/Modifiers.luau       card modifier merge (see balance.json "modifiers")
      Rules/RockTypes.luau       deterministic rock-type roll per save seed (port of data.js rockTypeKey)
      Rules/Drops.luau           chest roll (port of src/rock/drops.js)
      Types.luau, Remotes.luau
    server/                     → ServerScriptService
      DataService.luau           load/save per player (ProfileStore or DataStoreService + session lock)
      PlotService.luau           8 spaces, claim / release, ownership checks
      RockService.luau           per-space rock HP, phase, layer advance, chest state
      CombatService.luau         validates swings, applies damage (port of src/core/combat.js)
      CardService.luau           grant / equip / auto-equip / equip best / upgrade / sell / fuse (port of src/core/actions.js)
      MachineService.luau        machine cycles + damage per space (port of src/economy/machines.js timing)
      StationService.luau        Forge / Sell Counter / Fuser prompts in the hub
    client/                     → StarterPlayerScripts
      SwingController.luau       input, swing animation, aim ray → server
      CameraFX.luau              shake, FOV punch
      HUD/ (gold, shards, rock bar + 4 vein ticks, equipped cards, objective tracker, tips)
      Panels/ (Cards, Forge, Shop, Fuser, ChestReveal, Pad)
      Tutorial.luau              guide pages + one-time tips (text from src/ui/tutorial.js)
      AudioController.luau
  place/BedrockVault.rbxlx      the world (hub, 8 spaces, placed models, lighting) — saved from Studio, committed per milestone
  assets/                       exported FBX / textures for import (see §8)
tools/roblox/balance-to-luau.mjs  writes roblox/src/shared/Balance.luau from docs/roblox/balance.json
```

Units: the browser build uses **meters**. Roblox uses **studs (1 stud ≈ 0.28 m, so × ≈ 3.57)**. Convert every
distance in `balance.json` (`layout`, `player.reach`, radii) once in `balance-to-luau`, and sanity-check in
Studio against a default character (~5 studs tall). Speeds/reach should *feel* the same, not just convert.

---

## 4. Architecture rules (multiplayer from day one)

- **Server is authoritative.** Every state change happens on the server, mirroring `src/core/actions.js`,
  `combat.js` and `progression.js`. The client only sends **intents** and renders.
- **Remotes** (RemoteEvent / RemoteFunction), all validated server-side:
  `ClaimPlot`, `Swing(aimOrigin, aimDir)`, `OpenChest`, `CollectChest`, `EquipCard(uid, slot?)`, `UnequipCard`,
  `EquipBest`, `UpgradeCard(uid)`, `SellCard(uid)`, `SellDuplicates`, `FuseCards({uid,uid,uid})`,
  `BuyMachine(type)`, `PlaceMachine(type, pad)`, `BuyAndPlace(type, pad)`, `UpgradeMachine(uid)`.
  Server → client: `StateSync` (the player's state diff), `RockHit`, `RockVein`, `RockBreak`, `LayerStart`,
  `ChestOpened`, `CardUpgraded`, `CardSold`, `CardsFused`, `MachineStrike`, `Toast`.
- **Validation:** swing rate ≤ the player's cadence (`player.swingInterval / swingSpeed`, small tolerance); the
  server raycasts the swing against the rock in the player's **own** space and checks reach; equip/sell/upgrade
  check ownership, gold/shards, levels — exactly the checks in `actions.js` (return the same `reason` strings).
- **One state tree per player**, same shape as the browser save (`src/core/state.js` header), so the rules port
  1:1. Space-specific runtime objects (rock model, machine models) are views of that state.
- **Machines tick on the server** (`RunService.Heartbeat`), only while their owner is in the server and the
  rock is damageable; clients animate from `MachineStrike` events / attributes. Machines and echo hits **do not
  run while the owner is on a loading/title screen** (same rule as the browser build).

---

## 5. Rules to port exactly (source of truth → Luau)

| Rule | Port from | Notes |
|---|---|---|
| Damage per swing, crits, weak spots, **vein shatter** (weak hit on a vein ≤ 50% left shatters the rest), echo every Nth swing | `src/core/combat.js` | `swingImpact`, `applyDamage`, `veinRemaining` |
| Shards from damage, break shards, chest gold × `goldMult` | `combat.js`, `progression.js` | shards are fractional; display floor |
| Card modifiers merge | `src/cards/effects.js` | balance.json → `modifiers.merge` |
| Layer HP by depth, tier scaling, **random rock type by rarity** (deterministic per save `seed`, never the same type twice in a row), rarity → gold/shard/card-luck multipliers | `src/core/data.js` (`layerDef`, `rockTypeKey`, `hash01`) | port the hash bit-exactly so a save shows the same rocks |
| First chest is fixed | `data.js FIRST_CHEST` | Heavy Head, Fault Finder, Overclock + 20 gold |
| Chest roll | `src/rock/drops.js` | rarity weights, level rolls, no triples, core guarantees |
| Auto-equip new cards into empty slots, Equip best, card score | `src/core/actions.js` (`cardScore`, `bestLoadout`, `autoEquip`) | |
| Upgrade / sell values, duplicates | `actions.js`, `data.js` | |
| Card Fuser | `actions.js fuseCards`, `src/cards/fuser.js` (auto-fill = spares first, keep one of each) | |
| Machines: cost, unlock depth, cycle, damage, upgrades, Overclock / Foreman | `data.js MACHINES`, `src/economy/machines.js` | |
| Objective tracker steps | `src/ui/objectives.js` | |
| Tutorial pages + tips | `src/ui/tutorial.js` | reuse the text |

---

## 6. Visuals in Roblox (no custom shaders — how to get the same feedback)

The browser rock uses a custom shader (cracks, glowing veins). Roblox has no custom shaders, so rebuild the
feedback with meshes, materials and particles:

- **Rock body:** one Blender mesh per style (`strata`, `blocky`, `columnar`, `crystal`) — new Blender scripts
  (port the shapes from `src/rock/rockShape.js`), **plus pre-cut left/right halves** for the split. Tint per rock
  type with `MeshPart.Color` / `SurfaceAppearance` (colors in `balance.json rockTypes`).
- **Damage stages:** 4 crack overlays (decal sets or thin crack meshes) enabled at 25 / 50 / 75 % damage; cracks
  turn `Neon` in the type's glow color near the end; the rock trembles more as HP drops.
- **Veins:** 4 `Neon` vein meshes per style; when HP crosses a vein boundary (`RockVein`), that vein bursts
  (`ParticleEmitter` shards in the vein color) and goes dark.
- **Weak spots (Fault Finder):** small `Neon` gold spheres + pulsing `BillboardGui` on the front of the rock.
- **Hits:** `ParticleEmitter` chips in the rock color, a short `Highlight` flash, camera shake scaled by how close
  the rock is to breaking, floating damage numbers (`BillboardGui`).
- **Split + chest:** halves tween apart (TweenService), chest rises with a light beam; lid opens on a hinge tween.
- **Next layer:** halves sink, new rock rises with a rumble; banner "Layer N — Type (Rarity)".
- **Lighting:** `Future` lighting technology, `Atmosphere`, `Bloom` (subtle), warm `PointLight` lanterns
  (sparingly — mobile/Chromebook budget), per-rock-type accent tint like `src/world/cavern.js` moods.
- **Machines:** piston ram slams, drill bit spins, laser beam (`Beam` instance) to the rock surface — from the
  existing Blender parts (`piston_base`, `piston_head`, `drill_base`, `drill_bit`, `laser_base`, `laser_head`).

---

## 7. Saves (progress over time)

- **One key per player** in a DataStore (well under the 4 MB per-key limit), value = the browser save tree
  (`src/core/state.js`): `version, seed, gold, shards, cards[], equipped[2], machines[], machineStock[], nextUid,
  rock{tier, layer, hp, maxHp, phase}, chest, stats{…}, flags{tips…}, settings{…}`.
- **Session locking** so two servers can't overwrite each other (ProfileStore does this), autosave every ~60 s,
  save on leave and in `game:BindToClose`.
- `version` + migrations from day one (same idea as `SAVE_VERSION`).
- A save is per player, not per space: a player can claim a different space next time and continue.

---

## 8. Assets

| Asset | Source in this repo | Roblox step |
|---|---|---|
| 20 models (pickaxe, chest base/lid, forge, shop counter, pad, piston/drill/laser parts, lantern, crate, barrel, support beam, minecart, crystal cluster, **fuser base + ring**) | `tools/blender/models/*.py` → `tools/blender/build_all.sh` | Add an FBX (or GLB) export pass for Roblox, scaled to studs; import with the 3D Importer; keep each mesh under the importer's triangle limit (~20k; ours are ≤ 6k). Pivots/fronts: `docs/MODELS.md`. |
| Rock styles + split halves + crack/vein meshes | **new** Blender scripts (shapes from `src/rock/rockShape.js`) | as above |
| Card art (12 images incl. card back) | `assets/cards/*.webp` (originals: 1024×1434 PNG) | export PNG/JPG ≤ 1024 px tall, upload as Decal/Image, use in `ImageLabel`s; card frames as UI |
| Audio | browser audio is synthesized (`src/world/audio.js`, `src/world/music.js`) | record or source cozy ambient music + SFX (hit, heavier hit, break, chest, card flip, coin, anvil, machine loops), upload; vary hits with `PlaybackSpeed` / pitch as HP drops |
| Prompts for AI-generated models | `assets/models/MESHY_PROMPTS.md` | optional replacements |

---

## 9. Performance (Chromebooks, phones)

Roblox scales graphics with the player's own quality slider, but the content budget is ours:
- `StreamingEnabled` on; each space's details stream in only near its owner.
- Keep per-space part counts low; reuse meshes (`MeshPart` instances share assets); few `PointLight`s.
- Particles: short lifetimes, low rates; cap simultaneous emitters.
- Test on a low-end device (ChromeOS runs the Android Roblox app) before adding polish.

---

## 10. Milestones (each ends with a playable, testable build)

**Phase 1 — build first (see §0):**
1. **M0 Setup** — Rojo project, `Balance.luau` generated, Remotes module, empty place.
2. **M1 Map** — greybox hub + 8 tunnels + 8 identical mining spaces (one space template cloned 8×), spawn in the hub,
   reserved empty spots in the hub for the future stations.
3. **M2 8-player claim** — `MaxPlayers = 8`, claim gates + "Claim my mine" / "Go to my mine" buttons, ownership
   rules, owner name sign, leave → reset + free.
4. **M3 Mining loop** — swing (client) → server-validated hit on the owner's rock → HP bar + 4 veins → split → next
   layer rises with a random rarity rock type (deterministic per save seed) → ore shards.
5. **M4 Minimal save** — DataStore + session lock for rock tier/layer/HP/phase + shards + seed; rejoin restores it.
   → **Phase 1 acceptance test (§0). Stop and play it before going further.**

**Later iterations (in this order, each one playable):**
6. **M5 Chest & cards** — chest prompt, first fixed chest, drops, reveal UI, auto-equip, Cards panel, Equip best.
7. **M6 Hub stations** — Forge, Sell Counter, Card Fuser in the reserved hub spots.
8. **M7 Machines** — 4 pads per space, buy/place/upgrade, server cycles, Overclock/Foreman.
9. **M8 Rocks & feel** — Blender rock styles, damage stages, weak spots, hit/split FX, banners, lighting moods.
10. **M9 Onboarding & polish** — objective tracker, tutorial + tips, audio, Crystal Core payoff.

---

## 11. Acceptance checks (match the browser build)

From a fresh save (numbers from the browser playtest, `tests/playtest.mjs`):
- first rock breaks after **~24 swings (~14 s)**; three cards flipped by **~17 s**;
- first upgrade affordable right after the first chest (first chest gives 224 shards; Heavy Head L2 costs 200);
- first Piston (60 g) affordable only by selling a card (first chest: 20 g; Heavy Head 20 g, Fault Finder 45 g,
  Overclock 20 g) — a real choice;
- layer 2 (900 HP) ≈ **40–75 s**, Crystal Core breached ≈ **4–5 min** with an upgraded card and machines;
- reload / rejoin restores gold, shards, cards + levels, equipped slots, machines, rock tier/layer/HP/phase, chest;
- 8 players in one server: each claims a different space, nobody can mine or use another player's space.

---

## 12. Working notes for the agent

- Work milestone by milestone; keep each change small and testable in Studio.
- Code only through Rojo files; the Studio MCP is for world building, placing models and running playtests (§3).
- Read the JS source for each rule before writing its Luau port; keep function names recognizable
  (`swingImpact`, `applyDamage`, `rollChest`, `fuseCards`, …).
- Never hand-edit numbers in Luau: change `src/core/data.js`, re-run `node scripts/export-balance.mjs`, regenerate.
- Keep the browser build working; the Roblox port lives in `roblox/`.
