# BEDROCK VAULT

A first-person mining game in the browser (Three.js). You wake up underground with a pickaxe, facing a giant
rock. Crack it open, loot the vault chest, equip cards that change how you mine, forge them stronger, sell spares
for gold, build auto-miners, and dig layer by layer down to the Crystal Core.

## Play

**Deploy on Vercel:** import this GitHub repo at https://vercel.com/new and press Deploy — no settings to change.
`vercel.json` tells Vercel to run `npm install` + `npm run build` and serve `dist/`, where the build writes
`index.html` (game code + three.js in one file) and `dist/assets/` (card art and Blender models, loaded as separate
cached files so the title screen appears quickly). No environment variables.

**Single file:** after `npm install` and `npm run build`, open `dist/bedrock-vault.html` in Chrome, Edge or Firefox
(double-click it). It is one self-contained file and works offline.

**From source (dev server):**

```bash
npm start
```

Then open http://localhost:5173. Node 18+ is the only requirement; the dev server has no dependencies.

To rebuild the single-file version after changing code or adding art:

```bash
npm install
```

```bash
npm run build
```

### Controls

| Input | Action |
|---|---|
| Mouse | Look (click the game to capture the mouse) |
| W A S D | Move · Shift sprints |
| Left click / hold | Swing the pickaxe |
| E | Interact: chest, forge, sell counter, machine pads |
| Tab | Your cards and the two equip slots |
| Esc | Close a panel and return to mining (or pause) |

Chests, the forge, the counter and machine pads release the mouse while open; press **Back to mining**, Esc or E
to return. Progress saves automatically to your browser (localStorage). Add `?fresh` to the URL to start over, or
use **Reset save** on the pause screen.

## Graphics and low-end devices (Chromebooks, no-GPU PCs)

The game picks a graphics tier on startup from the GPU the browser reports:

| Tier | Picked for | What it does |
|---|---|---|
| **Low** | ChromeOS, phones/ARM GPUs, software rendering (no GPU), low-memory devices | 75% render resolution (55% with no GPU), no post-processing or shadows, 4 lights, simple Lambert materials, a cheaper rock shader, lighter cave geometry and fewer props/particles |
| **Medium** | Intel / AMD integrated graphics (most laptops) | Full resolution, half-resolution bloom, light shadows, 8 lights |
| **High** | Dedicated GPUs, Apple silicon | Everything on: full bloom with MSAA, soft shadows, every lantern lit |

While you play, the render resolution adapts to hold 45–60 fps. If a machine still can't hold 30 fps at the lowest
resolution, the game switches to Low on the spot and remembers it.

- Change it any time: **Esc → Graphics** (Auto / Low / Medium / High; the page reloads, progress is kept).
- **Esc → Show FPS** shows frame rate, tier and resolution.
- URL options for testing: `?quality=low|medium|high`, `?scale=0.6` (render resolution), `?fps`.

## The loop

1. Mine the giant rock. Every hit chips it, deepens the cracks and sounds heavier as it nears breaking.
2. It splits and reveals a vault chest. Open it: three cards flip over.
3. Equip up to two cards (Tab). Heavy Head, Fault Finder (glowing weak spots), Echo Strike, Overclock, and more.
4. Upgrade cards at the **Forge** (right side) with ore shards you mine. Three levels per card; the exact upgrade is
   shown before you spend.
5. Sell spare cards at the **Sell Counter** (left side) and buy auto-miners: Piston Hammer → Core Drill →
   Laser Cutter. Place them on the glowing pads around the rock; they keep working while you shop.
6. Each chest exposes a tougher layer: Shale Crust → Cobalt Granite → Emerald Basalt → **Crystal Core**.
   Breaching the core completes tier 1; deeper tiers follow.

## Custom art (optional)

- **Card pictures:** drop `<cardId>.png` files into `assets/cards/` — see `assets/cards/PROMPTS.md` for the file
  list and ready-made image-generation prompts.
- **3D models:** `assets/models/*.glb` replace the procedural models — see `docs/MODELS.md` (part names, pivots,
  sizes) and `assets/models/MESHY_PROMPTS.md`. Blender sources live in `tools/blender/`.

The dev server picks new files up on reload; `npm run build` inlines them into the single file.

## Where it's headed

The end goal — an 8-player game with a shared hub, one mine room per player, extra unlockable rooms and a monster
open world — is described in [docs/VISION.md](docs/VISION.md) (with the rough sketch). Not built yet. The next step is a port to
Roblox: [docs/ROBLOX_PORT.md](docs/ROBLOX_PORT.md) is the build plan, with every balance number in
[docs/roblox/balance.json](docs/roblox/balance.json) (`node scripts/export-balance.mjs`).

## Project layout

See `docs/ARCHITECTURE.md`. Short version: `src/core` (shared state, balance data, combat, progression, save),
`src/player`, `src/rock`, `src/cards`, `src/economy`, `src/world`, `src/ui`. Tests and the automated playtest
live in `tests/` (`npm run playtest`; `node tests/perf-bench.mjs` benchmarks rendering).
