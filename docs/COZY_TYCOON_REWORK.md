# BEDROCK VAULT: cozy tycoon rework (research and plan)

Status: research only. No game code has changed. Written December 2026 from:
- a full audit of the code (file:line references below),
- the balance simulator (`tests/balance-sim.mjs`),
- research into how idle, tycoon and cozy games pace progression (sources at the end).

**The ask:** start the player with nothing, make them grind and build each station, and make the game take time. Give machines one place to level up, keep station level-ups clearly separate from machine level-ups, and make the systems feed each other. The game should read as a **cozy tycoon mining game**.

---

## 1. What the game is today (diagnosis)

### 1.1 The pace is tuned for minutes, not hours

`tests/balance-sim.mjs --runs 200` (median, "keep" path):

| Milestone | Today |
|---|---|
| First rock layer broken | 14 s |
| First machine (Piston) affordable | about 60 s; the tutorial gets you one in about 1–2 min |
| Core Drill bought | 1 min 15 s |
| Laser Cutter bought | 2 min 33 s |
| **Tier-1 Crystal Core breached** | **4 min 21 s** |
| Tier-2 core breached | 7 min 36 s |

The simulator's own targets ask for this speed: "round 3: faster mining — core breach in ~4-5 min" (`tests/balance-sim.mjs:53-58`, same targets in `tests/playtest.mjs:1070`). A slower proposal (core in 12–16 min, `tests/balance-proposal.json`) was never applied.

The simulator also flags about 500 ore shards unspent at the core. Shards run out of uses once cards reach level 3. The only shard sinks are the Forge, polishing and the fountain (`actions.js:152,333`, `decor.js:99`).

### 1.2 The player starts with nothing, but every station already exists

`freshState()` gives 0 gold, 0 shards, no cards and no machines (`src/core/state.js:24-74`). But every station and room is created unconditionally (`src/main.js:225-279`), and every tunnel is open (`src/world/rooms.js:296-301`):

- Forge, Sell Counter (6 tabs), Card Fuser, Machine Workshop, Fleet (M)
- Ore Lift, Polishing Works, Gem Market, The Deep
- all 7 Undertown buildings

The only real gates are rock depth (machine types and the 4 build-site pads, `data.js:28-33, 571-588`) and gold. Larry's tutorial only guides; its "locked" status is display only (`src/tutorial/engine.js:50-56`). Nothing is ever built.

### 1.3 Nine ways to make a machine stronger, in five places

Machine gold level-ups can be bought from three screens: the pad panel (`machines.js:711-724`), the Sell Counter's Upgrades tab (`shop.js:587-646`) and the Fleet panel (`fleet.js:43-57`). Buying is also duplicated (`shop.js:536-573` and `machines.js:732-774`).

| # | What | Currency | Where |
|---|---|---|---|
| 1 | Per-machine level 1→5 | gold | pad panel / Sell Counter / Fleet |
| 2 | Workshop skill tree (Power/Tempo/Yield ×3) | gem points | Workshop (K) |
| 3 | Mastery | 1 legendary gem point | Workshop |
| 4 | Machine cards (Overclock, Foreman, Shockwave, Heart of the Vault) | chests, then shards | inventory: the **same 2 slots as the player's own cards** |
| 5 | Crew Miner on a pad | tickets + daily wages | Bunkhouse (Undertown) |
| 6 | Mine Services (ventilation, lighting, ore railway) | gold | Sell Counter tab |
| 7 | Tune-up (whack a machine) | none | in the world |
| 8 | Resonator / Crane auras | none | automatic, cave-wide |
| 9 | Decor, Biscuit, Lighting shard multipliers | various | various |

The DPS the UI shows leaves out crew, tune-ups, drill heat and echoes (`econ.js:23-30`), so the numbers can't be trusted either.

### 1.4 Currencies overlap

- Gold has about 18 sources. Shards have 3 sinks.
- Gold levels (per machine) and gem Power/Tempo (per type) do the same job: more damage, more speed.
- Cards are a quasi-currency, and machine cards cost the player power.
- "Lift" means three things (the mine bucket elevator, the Undertown Mine Lift building, the shared ore store). "Rail" means two (the mine Ore Railway service and the Undertown track and carts).

### 1.5 Systems that should feed each other mostly don't

The intended chain exists on paper:

> rock → ore shards / ore / raw gems → (Forge) cards, (Lift → Depot) gold, (Polishing) points → machines

But each link can be skipped or ignored:
- Machines stop at every broken layer until you open the chest by hand (`machines.js:342-350`), and offline play never advances the rock (`idle.js:5-6`).
- Online ore over the lift cap is thrown away (`business.js:117`), but offline it is auto-sold (`idle.js:41-45`).
- The resonator and crane boost the whole cave (`machines.js:581-591`), so where you place a machine never matters.

### 1.6 Small data and code mismatches

- The Ore Railway's `unlockDepth: 2` is never enforced (`data.js:830`).
- Crew Miner `slots: 4` is stale (`data.js:866`).
- The Workshop sells trees for machine types you haven't unlocked (`actions.js:287-294`).
- "From your swings" pickaxe perks also boost machines (`effects.js:49-50`).
- `docs/roblox/balance.json` and `docs/ROUND3_STATUS.md` are out of date.

---

## 2. What good games in this genre do (research summary)

Full sources at the end; the main points:

1. **Idle math (Pecorella, "The Math of Idle Games" I–III).**
   - Cost grows geometrically: `base × r^level`, with r of **1.07–1.15**. Production grows linearly.
   - **Milestone multipliers** (×2 at 10/25/50… owned) break the wall. That makes a sawtooth: waits slowly lengthen, then a milestone resets them.
   - Tune *time-to-next-purchase*, not the size of the numbers. Spikes in that wait are where players quit.
2. **Tycoon structure.**
   - Idle Miner Tycoon's loop is Mine → Transport → Sell → Upgrade on one screen. Players who reached their **second mine shaft** churned much less. Ore piling up shows the bottleneck.
   - Mr. Mine unlocks features at set depths.
   - Satisfactory starts you with only a workbench: hand-crafted HUB upgrades come first, and the first automatic miner arrives at upgrade 4.
3. **Building as progression (cozy games).**
   - Stardew's Robin and Clint take gold + materials + **2–3 in-game days**, and you can't rush them.
   - Animal Crossing builds overnight, and the home loans have **no interest and no deadline**.
   - Spiritfarer's shipyard is **one hub**, and each blueprint tier's materials come from buildings unlocked by the previous tier.
   - Moonlighter invests in new shops from one town board.
   - Pattern: **all construction goes through one NPC or board, and that board is also the to-do list.**
4. **Coziness (Project Horseshoe 2017, Lost Garden, Kitfox).**
   - Coziness is safety, abundance and softness.
   - Pressure mechanics break it: debt with interest, decay, deadlines, failure. So do hidden prices: Potion Craft players disliked gates whose cost wasn't shown upfront.
   - Gentle time-gating is good. Cozy Grove is designed for about 20 minutes a day.
5. **Synergy readability.**
   - Islanders previews a building's score *before* you place it, with neighbours visibly adding or subtracting.
   - Civ VI shows only one direction of an adjacency bonus, and players modded in the other. Show both.
   - Bonuses need a reason in the fiction to be learnable.
6. **Starting from nothing.**
   - First upgrade inside a minute, then reveal systems slowly (A Dark Room).
   - Do it by hand first, then automate (Satisfactory, Factorio).
   - Make the first expansion a celebrated moment.
   - Stretch playtime by **adding new mechanics in stages** (Universal Paperclips' three stages last 3–10 hours), not by inflating numbers.

---

## 3. The target game

### 3.1 One sentence
*You arrive at an abandoned mine with a borrowed pickaxe. Chip the giant rock by hand, then build the place back up one station at a time with Larry's crew: a sell counter, a forge, a workshop, machines that mine while you nap, a lift, a town. Each station opens the next.*

### 3.2 Three loops

| Loop | Length | What the player does |
|---|---|---|
| Moment | seconds | swing, crack veins, whack a machine for a tune-up, pet Biscuit |
| Session | 10–30 min | save toward the next goal on the Build Board, level a machine type, start a build, come back when it's done |
| Long | days | rebuild every station, climb rock tiers, fill collections (gems, fish, journal, decor), master machine types |

### 3.3 Two hubs, each with exactly one job

This answers "the level up on the machines needs to be one space" and "better clarity between machine and station level-ups":

| Hub | In the world | What it does | What it does *not* do |
|---|---|---|---|
| **Larry's Build Board** (new: a corkboard by Larry's tent at spawn) | stations and places | build a station, upgrade a station (levels 1–3), clear a tunnel, buy pad sites, Mine Services, decor. **Always shows the next 3 goals, their full costs and progress bars.** | no machine stats |
| **Machine Workshop** (exists; becomes the only place machines get stronger) | machines | buy blueprints, level each machine type, tier-ups with gems, mastery, machine parts (today's machine cards) | no stations |

All other surfaces become **read-only views with a button into the hub**:
- the pad panel shows status plus "Open in Workshop"
- Fleet (M) becomes the Workshop's overview tab
- the Sell Counter loses its Auto-miners, Upgrades, Mine Services and Decor tabs (they move to the two hubs) and goes back to selling things

Placing a machine stays on the pad: walk up, choose a blueprint you own, place.

### 3.4 One track per machine type

Today: gold levels 1–5 per machine **plus** a gem tree per type **plus** mastery **plus** machine cards.

Proposed: **one level per machine type, 1–50, in the Workshop.**
- **Gold buys each level.** Cost = `base × 1.10^(L−1)`, which is in the 1.07–1.15 band. One level now gives +8% damage.
- **Every 10th level is a tier-up.** It costs gems on top of gold, doubles output, and lets you **pick one of three perks** (today's Power / Tempo / Yield nodes become these picks):

  | Tier-up at level | Gem cost |
  |---|---|
  | 10 | 4 common |
  | 20 | 3 rare |
  | 30 | 2 epic |
  | 40 | 4 epic |
  | 50 (Mastery) | 1 legendary; the gold halo already exists |

- **Levels belong to the type** ("Piston Lv 23"), so a newly placed Piston arrives at the type's level. That gives one number per machine and no repeated upgrading of eight pads.
- **Machine cards become Machine Parts.** Each type gets one part socket, unlocked at tier-up 10. They no longer compete with the player's two card slots, and the Forge still upgrades them with shards.
- **Shown DPS includes everything** (crew, auras, parts, services), and offline income uses the same number.

With r = 1.10, cost grows 2.6× per 10 levels. Each tier-up doubles output and the levels in between add about 1.7× more, so the gap between purchases slowly lengthens, then resets at each tier-up. That's the sawtooth from the research.

### 3.5 Start with nothing, build every station

New-save world: the rock, Larry's tent with the Build Board, the starter pickaxe, the chest rack, and **construction sites everywhere else**. Each site uses the existing "build site" look (stakes, a blueprint sign, a dust pile).

Each station's materials are the previous stations' output, Spiritfarer-style, so **the chain is the progression**:

| # | Station (exists today) | Build cost (starting numbers, need simulating) | Build time | Opens up |
|---|---|---|---|---|
| 0 | Larry's tent + Build Board | given | — | goals list |
| 1 | **Sell Counter** | 60 shards | 30 s | gold (sell cards and gear) |
| 2 | **Forge** | 250 shards + 80 g | 2 min | card upgrades; Biscuit arrives and naps by it |
| 3 | **Machine Workshop** | 400 g + 300 shards | 4 min | Piston blueprint, first pad |
| 4 | Pads 2–4 (one at a time) | gold, then gold + ore | 1–3 min | more machines |
| 5 | **Ore Lift** (bucket elevator) | 1,200 g + 200 ore *(ore piles up beside the rock until then: a visible reason to build it)* | 5 min | ore income |
| 6 | **Clear the Undertown tunnel** | 800 ore + 1,500 g | 8 min | Undertown, Ore Depot (selling ore), Rail Shed |
| 7 | **Polishing Works** (clear its tunnel, then bay 1) | raw gems + gold | 6 min | polished gems → tier-ups |
| 8 | **Gem Market** | polished gems + gold | 6 min | gem sales |
| 9 | **Card Fuser** | cards + shards | 4 min | fusing cards |
| 10 | Undertown buildings in order: Bunkhouse → Hiring Hall → Company Office → Gem Vault | ore + gold, gated by reputation | 10–20 min each | crew, contracts, gem display |
| 11 | Glimmer Pond, decor, Biscuit's hats | cozy side goals, cheap | 1–3 min | relaxation, collections |
| 12 | **The Deep** (lowest priority, as the owner asked) | late | — | combat side mode |

How building works:
- **The wait never blocks play.** Larry's crew builds while you mine, and a little scaffold animation plays at the site.
- Builds **finish offline**, with no interest, deadlines or rush fees (cozy rules).
- Finishing a build is a celebration: bunting, Larry's line and a journal entry.

**Station levels (1–3)** come from the Build Board and **only change the station**. The scattered upgrades that exist today become these levels:

| Station | Level 2 | Level 3 | Today |
|---|---|---|---|
| Sell Counter | better prices | Decor stall | — |
| Forge | card level cap 4 | cap 5 | — |
| Ore Lift | capacity | capacity | Lift capacity 150/400/1,000 g |
| Ore Depot | warehouse capacity | warehouse capacity | warehouse capacity 200/500/1,200 g |
| Polishing Works | bay 2 | bay 3 | third bay 250 g |
| Mine (the cave itself) | ventilation, lighting, railway | — | Mine Services |

This gives shards a lasting use (building) and gives gold a clear second home (stations), separate from machines.

### 3.6 Synergy: make placement and the chain matter

1. **Neighbour synergies on the pad ring.** The 8 pads already form a ring around the rock.
   - Make the Resonator and Crane auras **reach only the two neighbouring pads** instead of the whole cave.
   - Add a few pairings that make sense in the fiction:
     - Drill → Crusher: "the drill loosens, the crusher crushes": +20% Crusher damage.
     - Blast Rig → Lodestone Crane: the blast throws out ore, the crane catches it: +ore.
     - Sifter next to Crusher: more gems from the crushed rubble.
   - **Show synergies in both directions, before you place** (Islanders, and the Civ VI mod):
     - a glowing line between linked pads
     - the pad panel says "+20% from the Drill on your left"
     - while placing, a ghost preview shows what this machine gains and what it gives its neighbours
2. **Bottlenecks you can see** (Idle Miner Tycoon):
   - ore heaps up beside the rock when the lift is slow
   - lift buckets back up when the Depot is full
   - the Build Board's hint names the slowest link ("Your lift is full — upgrade it or haul ore")
3. **Every currency feeds the next station**, as in the table in 3.5:
   - shards build the first stations
   - ore builds the lift and the town
   - raw gems open the Polishing Works, polished gems open the Gem Market and tier-ups
   - reputation opens the town buildings
4. **The rock doesn't wait for you.**
   - A broken layer's chest goes onto a **chest rack** (up to 3) and the next layer rises on its own, so machines keep working.
   - Offline play can advance layers into the rack.
   - Coming back to "3 chests waiting" is a cozy reward instead of a stall.

### 3.7 Currencies, one job each

| Currency | Job | Main sources | Main sinks |
|---|---|---|---|
| Ore shards | **building material** + pickaxe cards | every hit, layer breaks | early stations, the Forge, polishing |
| Gold | machines (blueprints + levels) and station levels | Sell Counter, Ore Depot, contracts | Workshop levels, Build Board |
| Ore | the tycoon pipeline (→ gold, reputation) + town building material | machines | Depot sales, builds, contracts |
| Gems (raw / polished) | tier-ups, Machine Parts, charms, collection | veins, Sifter, polishing | Workshop tier-ups, charms, the Gem Market |
| Reputation | opens town buildings and contracts | ore sales, contracts | gates only (never spent) |
| Crew Tickets | crew | slower: 1 per in-game *day* is about 12 per hour today; aim for about 3 | Hiring Hall |

### 3.8 Pacing targets (the new design targets for the simulator)

Following the research cadence: first purchase within 30–45 s, purchases every 30–90 s through minute 10, then stations spaced about 1.5–2.5× further apart each.

| Milestone | Today | Target |
|---|---|---|
| First chest opened | ~20 s | ≤ 60 s |
| First station (Sell Counter) built | — | 2–3 min |
| Forge built | (exists) | 8–12 min |
| Workshop built + first Piston placed | 1–2 min | 15–25 min |
| Tier-1 Crystal Core breached | 4 min 21 s | 45–75 min |
| Ore Lift built | (exists) | about 60–90 min |
| Undertown opened | (open) | about 2–3 h |
| Polishing Works + Gem Market | (open) | about 3–5 h |
| All mine stations built, 8 pads | minutes | about 8–12 h |
| First machine Mastery | hours | 15–25 h |
| Typical gap between purchases | seconds | 30–90 s (minutes 0–10) → 2–5 min (hour 1) → 5–15 min (hours 2–10), filled by offline income and builds |

Levers in the code:
- layer HP and `TIER_HP_MULT` (`data.js:113-148`): `tests/balance-proposal.json` is a sensible start (120 / 2,600 / 14,000 / 44,000, ×8 per tier)
- `shardsPerHp`
- machine level curve: r = 1.10, 50 levels
- build costs and times (above)
- ticket rate
- the chest rack

**The simulator must model the new loop** before any number is final: builds, the Workshop track, ore and the lift, gems and tier-ups. Today it covers only cards and machine buy/level (`tests/lib/model.mjs:212-240`). Plot time-to-next-purchase across the whole run and flatten any spikes.

### 3.9 Cozy guardrails (things not to do)

- No failure, no decay, no deadlines, no interest. Contract failure and The Deep's −20% death penalty should go or become optional, since they break "safety".
- **No hidden prices.** Every goal on the Build Board shows its full cost and a progress bar before you commit.
- Waits run alongside play, never instead of it. There is always something to do while a build runs: mine, fish, polish, decorate, pet the cat.
- Offline income keeps flowing (it already does, capped at 8 h, `idle.js`).

---

## 4. Implementation plan (phased, each phase shippable)

| Phase | Goal | Main work | Files |
|---|---|---|---|
| **1. One machine hub** | machine levels only in the Workshop; clearer numbers | levels per type (1–50, r 1.10) with gem tier-ups every 10 that merge the skill trees; Machine Parts socket; pad panel, Fleet and Sell Counter become views; full DPS everywhere; migration (each type starts at the highest level of its machines ×5, plus learned skills mapped to tier picks) | `data.js` (MACHINES, SKILL_NODES, a new MACHINE_LEVELS), `actions.js`, `economy/workshop.js`, `machines.js`, `fleet.js`, `shop.js`, `econ.js`, `idle.js`, `cards/effects.js`, `state.js` (migration) |
| **2. Build Board + construction** | start with nothing; build each station | `state.stations {id: {level, buildingUntil}}`; Larry's tent + board (a Blender prop); a construction-site prop per station; stations hidden or replaced by sites until built; tunnels blocked by rubble until cleared; build timers that finish offline; celebration; tutorial chapters rewritten around the board; migration grandfathers stations for existing saves | new `src/world/buildBoard.js`, `forge.js`, `shop.js`, `fuser.js`, `workshop.js`, `oreLift.js`, `rooms.js` (tunnels), `undertown.js`, `tutorial/chain.js`, `objectives.js` |
| **3. Pacing retune** | the game takes hours | new targets in the simulator; HP / shards / costs / ticket rate; chest rack + rock advancing offline; extend the simulator to builds, ore and gems | `tests/balance-sim.mjs`, `tests/lib/model.mjs`, `data.js`, `progression.js`, `idle.js`, `playtest.mjs` PACING |
| **4. Synergy** | placement and the chain matter | neighbour auras + pairings; synergy lines and the placement preview; visible ore heaps and backlogs; a bottleneck hint on the board | `machines.js`, `machineModels*.js`, `business.js`, `oreLift.js`, `buildBoard.js` |
| **5. Station levels + rank + New Vein** | the long tail | station levels 1–3 replace the scattered upgrades; Undertown buildings built in order by reputation; optional "New Vein" prestige later (trigger at +50–200% gain, keeps stations and decor) | `buildBoard.js`, `business.js`, `undertown.js`, `gacha/*` |
| Quick wins (any time) | correctness | enforce the Ore Railway depth gate; Workshop ownership check; honest DPS; matching online/offline ore overflow; fix stale crew slots and docs | see §1.6 |

**Save migration is the main risk.** Every phase needs a `state.version` bump and a migration: existing players keep their machines and gold, and get their stations already built.

### Decisions (owner, December 2026)

1. Machine levels are **per type**.
2. Machine cards move to a **Machine Parts** socket.
3. **The Deep** becomes a late, optional station.
4. **All existing saves are wiped** for the beta release (new save key, so no migration code is needed). The Save File loader refuses pre-beta saves.
5. **Prestige / rebirth: yes.** Your **level rank is kept** through a rebirth. This is designed in Phase 5: a rebirth gives prestige currency at a +50–200% gain, and it keeps your account rank, stations and decor.

### Phase 1 status: shipped in the beta

- Per-type machine levels 1–50: gold ×1.10 per level, +6% damage per level within a stage.
- Gem tier-ups at levels 10, 20, 30 and 40, each with a Power / Tempo / Yield perk pick. Mastery at level 50.
- Machine Parts sockets.
- The Workshop is the only machine hub, with tabs for the Overview (M), the Pickaxe and each machine type. The pad panel and Sell Counter now point to the Workshop, and Fleet folded into the Overview.
- Shown DPS is complete: it includes crew, the resonator hum and parts.
- Forced tour guidance:
  - a "Do this now" banner
  - the glowing button, with off-target clicks swallowed (Esc always works)
  - Larry repeats the step if you idle
  - new tour steps: buy at the Workshop, then level up your Pistons
- The playtest bot and the balance simulator follow the new rules.

### Phases 2–5 status: shipped in the beta (v0.6 "Build It Up")

**Phase 2 — Build Board.** A fresh vault starts with nothing but the rock and Larry's Build Board (B, by the spawn; a
Blender prop). Every station starts as a construction site (stakes, rope, lumber; a scaffold while the crew works) and is
built for shards / gold / gems with a timer that also runs while you are away. One build at a time. Station
interactions and their hotkeys say "build me first" and open the board. Pads 2–4 are build sites; pad 1 comes with the
Workshop. Tutorial chapter 1 is rebuilt around the board (build the Sell Counter → sell → Forge → upgrade → Workshop →
buy → place). The Deep is the optional side station.

**Phase 3 — Pacing.** Layer HP ×6 per tier step, much tougher layers (Layer 1 120 HP → Core 340k) and fewer shards per
HP; the first Crystal Core takes about 45–75 minutes in the simulator. The rock's chest opens itself if your machines
broke it while you weren't looking. `?pace=quick` divides rock HP and build times for testing.

**Phase 4 — Synergy.** Machines help their neighbours round the ring of pads (nearest occupied pad each way, so building
a pad never breaks a link). Sonic Resonators and Lodestone Cranes only reach their two neighbours, at ×2 strength.
Eight pairings (Drill → Crusher +25% damage, Crusher → Sifter gems +50%, Blast Rig → Crane pull +50%, Laser → Piston,
Piston → Drill, Resonator → Laser, Sifter → Blast Rig ore, Crane → Resonator). Glowing lines on the floor show the
links (one merged mesh, rebuilt only when links change). The pad panel has a "Next door" section, placement buttons
and the Workshop buy row preview the links, and each Workshop machine page lists its good neighbours. The Build Board
lists "What's holding you back" (full lift, broken rock, machines waiting, dusty air, full pads, a station you can
afford, no synergy).

**Phase 5 — Station levels, Miner Rank, New Vein.**
- Station levels 2 and 3 on the Build Board (crew time + gold + shards): Sell Counter (card gold +20 / +45%), Forge
  (upgrade shards −15 / −30%), Workshop (machine damage +8 / +18%), Ore Lift (lift ×1.6 / ×2.5), Polishing Works
  (−25 / −45% time), Gem Market (gem prices +15 / +30%). They feed one live `BONUS` table in data.js.
- Miner Rank: XP from layers (more the deeper), cores, stations, levels, chests, pads and fish. +1% shards and card gold
  per rank (max +60%). Kept for good.
- New Vein (after a Crystal Core in this vein): earn Vein Stars = floor(√(gold this vein / 2500)), at least 1. Each
  star is +10% shards, machine damage and card gold for good. Keeps stations and levels, pads, decor, charms, gear,
  gems, crew, the business, the journal, the fish log and the rank; the rock (new seed), machines, machine levels,
  gold, shards and cards start over, with the starter chest again.

**Cozy HUD pass.** The quest card hides while the "Do this now" banner shows the same step; journal pages arrive as one
quiet note (none during a guided step); at most 3 toasts (2 over a panel) and no duplicates; no empty card slots (one
"Tab" pill when cards wait); the day clock only after the Undertown is restored, the lift meter only when it's half full;
status chips share one stack; key hints leave after 3 minutes and while Larry talks; common gems your machines find go
quietly into the bag; the rock bar no longer repeats the banner. Fixed: the waypoint label was stuck in the top-left
corner (its first position was NaN).

---

## Sources

**Idle maths**
- Pecorella, *The Math of Idle Games*: https://www.kongregate.com/en/pages/the-math-of-idle-games-part-i · https://www.gamedeveloper.com/game-platforms/the-math-of-idle-games-part-ii · https://www.gamedeveloper.com/design/the-math-of-idle-games-part-iii
- Pecorella's GDC talks: https://www.slideshare.net/AnthonyPecorella/quest-for-progress-gdc-europe-2016 · https://www.slideshare.net/AnthonyPecorella/idle-chatter-gdc-2016-59734260
- Cookie Clicker buildings: https://cookieclicker.wiki.gg/wiki/Buildings
- AdVenture Capitalist goals: https://adventure-capitalist.fandom.com/wiki/Goals
- Idle-game design overview: https://gamedesign.gg/articles/idle-and-incremental-game-design/
- Idle Idol balancing: https://www.gamedeveloper.com/design/balancing-tips-how-we-managed-math-on-idle-idol
- Universal Paperclips: https://en.wikipedia.org/wiki/Universal_Paperclips

**Tycoon games**
- Idle Miner Tycoon:
  - Kolibri's eight lessons: https://www.gameanalytics.com/blog/making-a-hit-idle-game-eight-lessons-from-kolibri-games
  - PlaytestCloud case study: https://blog.playtestcloud.com/kolibri-games-case-study
  - GDC 2019 deconstruction: https://mobilefreetoplay.com/gdc-2019-deconstructing-idle-miner-tycoon/
  - strategy guide (bottlenecks): https://www.appgamer.com/idle-miner-tycoon/strategy-guide/idle-miner-hints-and-tips
- Mr. Mine: https://blog.mrmine.com/?p=107
- Satisfactory: https://satisfactory.wiki.gg/wiki/Tier_0 · https://satisfactory.wiki.gg/wiki/Progression
- Factorio: https://wiki.factorio.com/Research · https://factorio.com/blog/post/fff-426

**Cozy building and upgrades**
- Stardew Valley: https://stardewvalleywiki.com/Carpenter's_Shop · https://stardewvalleywiki.com/Tools · https://stardewvalleywiki.com/Bundles
- Animal Crossing home loans: https://game8.co/games/Animal-Crossing-New-Horizons/archives/284588
- Spiritfarer's shipyard: https://guidestrats.com/spiritfarer-alberts-shipyard/
- Moonlighter town upgrades: https://www.gamersheroes.com/game-guides/moonlighter-town-upgrade-guide/

**Coziness**
- Project Horseshoe report: https://projecthorseshoe.com/reports/featured/ph17r3.htm
- Lost Garden, *Cozy games*: https://lostgarden.com/2018/01/24/cozy-games/
- Kitfox, *Designing for coziness*: https://medium.com/kitfox-games/designing-for-coziness-d33d2519a59e
- Potion Craft review: https://www.pcgamer.com/uk/potion-craft-has-finally-given-me-a-crafting-system-i-dont-hate/

**Showing synergies**
- Islanders: https://en.wikipedia.org/wiki/Islanders_(video_game)
- Civ VI adjacency mod: https://github.com/Tylloxd/civ6-enhanced-adjacency-bonus

Note: the research agent could only read search-engine excerpts of these pages, so check exact figures in the originals before hard-coding them. The pacing targets in §3.8 are starting points to tune in the simulator, not final numbers.
