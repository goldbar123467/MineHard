# Round 3 — status when the swarm was paused

The 10 agents were stopped mid-work; everything they had is committed. The game loads and plays: the full
regression run passes, with no console errors.

| Area | State | What's left |
|---|---|---|
| Groundwork (data, state, actions, Undertown zone + tunnel, gems from cracked veins, crew bonuses, image-gen placeholders) | **done, wired** | — |
| Title screen (`src/ui/title*`) | **wired, working** (logo, menu, save card, tips, gazette ticker, 3D camera) | camera path polish (some shots too close to the rock), test Continue/Settings/Credits |
| Tutorial (`src/tutorial/*`, `src/ui/objectives.js`) | engine, quest chain, Larry, waypoints, spotlight, quest log written; `src/ui/tutorial.js` not yet switched over | wire `createTutorial` to the new engine, guide chapters for Undertown, test |
| Undertown world (`src/world/undertown/*`, mouths, props) | buildings/props/textures written; `src/world/undertown.js` is still the stub | write the entry (`create`), test draw calls |
| Rails (`src/rails/*`) | build mode, grid, track, ride, haul, panels, sounds written + entry | test in Undertown once the world exists |
| Business (`src/business/*`) | market, contracts, ledger, HUD, panels, portraits + entry | test, balance pass |
| Crew + gacha (`src/gacha/*`) | roll + pity (with a test), hall, reveal, machine, bunkhouse, crew art/models/world + entry | test pulls + the Bunkhouse |
| Gem logistics (`src/logistics/*`) | docks, gem meshes, props, vault, UI written; `logistics.js` is still the stub | write the entry, test |
| Blender | 4 crew/Larry characters (miner, hauler, cutter, pip), 16 rails/business props, 4 buildings (bunkhouse, depot, hall, office) | crew_clerk, crew_guard; lamp_post, town_bench, town_fountain, town_sign; building_lift, _shed, _vault |

Contract for all of it: `docs/ARCHITECTURE.md` → "Round 3". Image-gen list: `docs/IMAGEGEN.md`.
