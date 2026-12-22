# Bedrock Vault — tests

Two tools: a browser **playtest** that plays the real game like a player, and a pure-Node **balance sim**.
Both share the strategy and damage model in `tests/lib/model.mjs`.

Requirements: Node 18+, Playwright with Chromium (resolved via `createRequire`, so a global install works:
`npm i -g playwright && npx playwright install chromium`). The `--build` mode also needs the repo's devDependencies
(`npm install`, for esbuild). Output goes to `playtest-output/` (gitignored).

## Playtest — `node tests/playtest.mjs`

```
node tests/playtest.mjs                  # full run: required path + reloads + play on to the Crystal Core (~50 game-minutes; allow several minutes of wall time)
node tests/playtest.mjs --fast           # smaller viewport, only key screenshots, same game timings
node tests/playtest.mjs --headed         # watch it (renders every frame; slower)
node tests/playtest.mjs --build          # npm run build → open dist/bedrock-vault.html via file:// → boot, break layer 1, open chest
node tests/playtest.mjs --url http://localhost:5173/   # use a server you already run
```

Other flags: `--config tests/balance-proposal.json` (play with proposed numbers: `src/core/data.js` is rewritten as it is
served, so saves/reloads see them too), `--port 5186` (default; it starts `node server.mjs <port>` itself), `--seed N` (seeds `Math.random` in the
page, so drops/crits are reproducible), `--accuracy 0.85` (share of swings aimed at weak spots), `--efficiency 0.92`
(share of the max swing cadence), `--no-core` (stop after the first reload check — the quick way to test the start of the game), `--max-game-min 120`,
`--max-wall-min 25`, `--render-all` (render every simulation step instead of only screenshot frames), `--verbose`.

What it does, starting from `?fresh`:

1. mine layer 1 with the starter pickaxe → open the chest (walk there, `debug.interact()`) → watch the reveal
2. equip the best loadout (Tab → `equip-<uid>`; tries `chest-equip-<uid>` first) → press E where the Sell Counter will
   stand: it must open **Larry's Build Board** → `build-shop`
3. break layer 2 while the crew builds (asserts the Sell Counter got built; the Forge is commissioned as soon as it is
   affordable) → **reload** with the chest waiting and compare gold, shards, cards+levels, equipped, machines, stock, pads,
   stations (built or being built), rock tier/layer/hp/phase, chest, derived modifiers
4. keep playing with the sim's strategy: Build Board first (`build-<station>`: Sell Counter → Forge → Machine Workshop, one
   at a time; shards are saved for them after the first card upgrade), then best loadout, best upgrade per shard, sell
   duplicates and a first spare, buy pads at their stakes, the strongest affordable machine (`workshop-buy-<type>`) and
   levels by dps per gold (`workshop-levelup-<type>`); trips every 15 s of mining when something useful is affordable →
   a second **reload mid-layer** (partial HP) → breach the Crystal Core → open its chest (asserts Heart of the Vault) →
   tier 2 starts. At the end: all three stations built, a card upgraded, a spare sold, machines placed and doing damage

A station is never used before it is built. Larry's crew needs real seconds (`Date.now()`); the harness fast-forwards, so
`page-bot.mjs` puts the running build on the game clock: a 60 s build takes 60 game-seconds.

Every UI step clicks the documented `data-test` hook; if it is missing (or the click doesn't change state) it falls back
to `ctx.actions` and records a finding (the Build Board steps fail the run instead). Panels are awaited via `ctx.ui.currentPanel()?.id` with timeouts.

Timing model: background time scale is 0, so game time only advances through `debug.step()` — swings at the pickaxe
cadence (÷ efficiency, ±6% jitter), walking at 4.6 m/s (around the rock), menu reading (1.5 s) and clicks (0.8 s). All
milestones are **game-seconds** (`state.stats.playTime`) and deterministic for a given seed; wall time is the harness'.
GPU draws are skipped between screenshots (SwiftShader is slow); scene matrices still update so raycasts are exact, and
every screenshot is a freshly rendered frame. Weak spots come from `ctx.rock.getWeakSpots()` if present, otherwise the bot
finds them by ray-scanning the rock (`raycast().weakSpot`), like a player looking for the glow; it walks to one only when
the bonus is worth the walk.

Checks: assertions on every step's state change, no NaN/Infinity in state or camera, HUD text never shows
`NaN`/`undefined`/`[object Object]`, objective tracker progression, console errors / page errors (GL driver noise is
ignored), 4xx responses. Exit code: 0 pass, 1 failed assertion, 2 crash.

Report: `playtest-output/report.md` (timeline, per-layer table with machine share, reload diffs, findings, hook
coverage, console, screenshots) + `report.json` (everything, including the raw event timeline) + numbered PNGs
(title, spawn, mid-damage, split + chest, card reveal, inventory, build board, forge, shop, pad panel, each layer,
reload title screens, Crystal Core, core chest, tier 2). `--build` writes `report-build.*`.

## Balance sim — `node tests/balance-sim.mjs`

```
node tests/balance-sim.mjs                                       # current data.js: both first-Piston paths, 400 runs each (~3 s)
node tests/balance-sim.mjs --config tests/balance-proposal.json  # a proposal file deep-merged over data.js
node tests/balance-sim.mjs --set LAYERS.1.hp=3000 --set MACHINES.piston.cost=50   # one-off overrides
node tests/balance-sim.mjs --path keep --tiers 2                 # one path; simulate into tier 2
node tests/balance-sim.mjs --accuracy 0.5 --efficiency 0.8 --weak-walk 0.6        # a different player
```

Imports `src/core/data.js` and `src/cards/effects.js` (cross-checked against the mirror in `lib/model.mjs`; a mismatch
prints a WARNING), re-implements combat (crit, weak spots, echo, bounded vein shatter: a weak hit finishes the current
vein only once it is cracked to ≤ `VEIN_SHATTER_THRESHOLD`), machine cycles (0.95 s deploy, first strike at 45% of a
cycle), shard/gold income and chest drops (rarity weights from `LAYERS[].drops`, fixed `FIRST_CHEST`, tier-1 core
guarantees `heart_of_vault`). The player follows the playtest bot's strategy (incl. mid-layer trips) and pays
walking/menu time while machines keep working. Pads are permanent, so the strategy caps lower-tier machines at 2 and
never gives them the last pad.

Two first-Piston paths are simulated: **keep** (keep Heavy Head + Fault Finder, buy the Piston when gold allows) and
**sell** (follow the objective: sell a useful card right after the first chest to buy it at once — this is what the
playtest bot does). Output: p10/median/p90 milestones (first chest/flip/equip/upgrade, Piston, Drill/Laser unlock →
affordable → bought, every layer break, core breach) vs the design targets; per-layer duration, swings, shatters,
machines, player/machine/total dps, machine and vein share; unspent shards/gold at the core breach; core time without
machines / without upgrades / for a sloppy and a sharp player; flags; one-pass per-layer HP hints. Targets live in
`TARGETS` at the top of the file (and `PACING` in playtest.mjs). JSON: `playtest-output/balance.json`.

`tests/balance-proposal.json` holds the current tuning proposal (round 2); check it in the real game with
`node tests/playtest.mjs --config tests/balance-proposal.json`.

## Rendering benchmark — `node tests/perf-bench.mjs`

```
node tests/perf-bench.mjs                              # auto tier, 1366x768
node tests/perf-bench.mjs --quality medium --scale 1   # a specific tier / render scale
```

Renders the spawn view and a busy Crystal Core scene (4 machines, swinging) with forced GPU sync and prints median
ms per frame plus `renderer.info` (draw calls, triangles, programs), light count and drawing-buffer size. Chromium here
renders with SwiftShader (no GPU) — the worst case a Chromebook can fall back to — so improvements carry over to
weak integrated GPUs.
