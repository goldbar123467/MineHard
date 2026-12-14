# Bedrock Vault — tests

Two tools: a browser **playtest** that plays the real game like a player, and a pure-Node **balance sim**.
Both share the strategy and damage model in `tests/lib/model.mjs`.

Requirements: Node 18+, Playwright with Chromium (resolved via `createRequire`, so a global install works:
`npm i -g playwright && npx playwright install chromium`). The `--build` mode also needs the repo's devDependencies
(`npm install`, for esbuild). Output goes to `playtest-output/` (gitignored).

## Playtest — `node tests/playtest.mjs`

```
node tests/playtest.mjs                  # full run: required path + reloads + play on to the Crystal Core (~45 s wall)
node tests/playtest.mjs --fast           # smaller viewport, only key screenshots (~20 s wall), same game timings
node tests/playtest.mjs --headed         # watch it (renders every frame; slower)
node tests/playtest.mjs --build          # npm run build → open dist/bedrock-vault.html via file:// → boot, break layer 1, open chest
node tests/playtest.mjs --url http://localhost:5173/   # use a server you already run
```

Other flags: `--port 5186` (default; it starts `node server.mjs <port>` itself), `--seed N` (seeds `Math.random` in the
page, so drops/crits are reproducible), `--accuracy 0.85` (share of swings aimed at weak spots), `--efficiency 0.92`
(share of the max swing cadence), `--no-core` (stop after the first reload check), `--max-game-min 60`,
`--max-wall-min 25`, `--render-all` (render every simulation step instead of only screenshot frames), `--verbose`.

What it does, starting from `?fresh`:

1. mine layer 1 with the starter pickaxe → open the chest (walk there, `debug.interact()`) → watch the reveal
2. equip the best loadout (Tab → `equip-<uid>`; tries `chest-equip-<uid>` first) → forge upgrade (`forge-upgrade-<uid>` or
   `forge-select-<uid>` + `forge-upgrade`) → sell a spare (`sell-<uid>`/`sell-dupes`) → buy a Piston (`buy-piston`) →
   place it (E on the nearest pad; `pad-place-<type>` if a pad panel opens)
3. break layer 2 with the machine helping (asserts it struck and dealt damage) → **reload** with the chest waiting and
   compare gold, shards, cards+levels, equipped, machines, stock, rock tier/layer/hp/phase, chest, derived modifiers
4. keep playing with the same strategy as the sim (best loadout, best upgrade per shard, sell duplicates, buy/upgrade the
   best machine per gold via `pad-buy-<type>` / `machine-upgrade-<uid>`) → a second **reload mid-layer** (partial HP) →
   breach the Crystal Core → open its chest (asserts Heart of the Vault) → tier 2 starts

Every UI step clicks the documented `data-test` hook; if it is missing (or the click doesn't change state) it falls back
to `ctx.actions` and records a finding. Panels are awaited via `ctx.ui.currentPanel()?.id` with timeouts.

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
(title, spawn, mid-damage, split + chest, card reveal, inventory, forge, shop, machine placed/working, each layer,
reload title screens, Crystal Core, core chest, tier 2). `--build` writes `report-build.*`.

## Balance sim — `node tests/balance-sim.mjs`

```
node tests/balance-sim.mjs                    # 400 Monte-Carlo runs + what-ifs + flags + tuned data.js suggestions (~20 s)
node tests/balance-sim.mjs --quick            # fewer runs (~10 s)
node tests/balance-sim.mjs --no-suggest --set LAYERS.1.hp=5500 --set FIRST_CHEST.gold=40   # try numbers without editing data.js
node tests/balance-sim.mjs --accuracy 0.5 --efficiency 0.8 --weak-walk 0.6                  # a different player
```

Imports `src/core/data.js` and `src/cards/effects.js` (cross-checked against the mirror in `lib/model.mjs`; a mismatch
prints a WARNING), re-implements combat (crit, weak spots, vein shatter, echo), machine cycles, shard/gold income and
chest drops (rarity weights from `LAYERS[].drops`, fixed `FIRST_CHEST`, tier-1 core guarantees `heart_of_vault`).
The player follows the playtest bot's strategy and pays walking/menu time while machines keep working.

Prints p10/median/p90 for: first swing, first break, first chest, three cards flipped, first equip, first upgrade
affordable/done, first machine affordable (gold only / incl. selling spares) and placed, every layer break, core breach;
per-layer duration, swings, machines, player vs machine dps and machine/vein share; unspent gold/shards when the core
breaks; core time without machines / without upgrades / for a sloppy and a perfect player. Flags pacing problems against
the targets (first chest + 3 cards ≤ 60 s, first upgrade and machine shortly after, Crystal Core in 15–25 min with an
upgraded card and machines helping), then **tunes** `data.js` (per-layer HP for 2.5 / 5.5 / 9.5 min layers — change with
`--layer-targets` — shard yield held per layer, chest gold until machines carry ~25–50% of the core, first-chest gold so
the first Piston is affordable) and prints the result plus a ready-to-run `--set` command line. `SIM_VEIN_SWING_MULT`
is a sim-only knob that models the proposed vein-shatter fix. JSON: `playtest-output/balance.json`.
