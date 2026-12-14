// Rendering benchmark for low-end / no-GPU machines. Chromium in this harness renders with SwiftShader (CPU),
// which is the worst case a school Chromebook or a blocklisted iGPU can fall back to — so lower is better here
// and improvements carry over to weak GPUs (fill rate + shader cost + draw calls).
//
//   node tests/perf-bench.mjs [--url http://localhost:5173/] [--size 1366x768] [--quality auto|low|medium|high] [--frames 20]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i === -1 ? d : process.argv[i + 1]; };
const [w, h] = arg('size', '1366x768').split('x').map(Number);
const frames = Number(arg('frames', 20));
const quality = arg('quality', null);
const scale = arg('scale', null);
let url = arg('url', null);
let server = null;
if (!url) {
  const port = 5191;
  server = spawn(process.execPath, [path.join(root, 'server.mjs'), String(port)], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 600));
  url = `http://localhost:${port}/`;
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const q = new URLSearchParams({ fresh: '' });
if (quality) q.set('quality', quality);
if (scale) q.set('scale', scale);
await page.goto(`${url}?${q.toString().replace('fresh=', 'fresh')}`);
await page.waitForFunction(() => window.__bv, null, { timeout: 120000 });

const scenes = await page.evaluate(async (frames) => {
  const { debug, ctx, state } = window.__bv;
  await ctx.assets?.ready; await ctx.world?.batched;
  debug.start();
  debug.step(0.5);
  const out = {};
  debug.teleport(0, 11.5); debug.look(0, -0.08); debug.step(0.2);
  out.spawn = debug.bench(frames);
  // busy scene: Crystal Core with 4 machines working, player at the rock swinging
  debug.give({ gold: 5000, shards: 0 });
  for (let i = 0; i < 3; i++) { ctx.progression.breakLayer(); ctx.progression.openChest(); ctx.ui.closePanel(); debug.step(2.5); }
  ['piston', 'drill', 'laser', 'piston'].forEach((t, i) => ctx.actions.buyAndPlace(t, i));
  debug.step(3);
  debug.teleport(0, 6.8); debug.aimAt(0, 1.8, 0); debug.step(0.3);
  for (let i = 0; i < 4; i++) { debug.swing(); debug.step(0.25); }
  out.core_busy = debug.bench(frames);
  out.layer = state.rock.layer;
  return out;
}, frames);

console.log(`viewport ${w}x${h} · quality ${quality || 'default'}${scale ? ` · scale ${scale}` : ''} · ${frames} frames per scene (median ms)`);
console.table({ spawn: scenes.spawn, core_busy: scenes.core_busy });
if (errors.length) console.log('errors:\n' + errors.join('\n'));
await browser.close();
server?.kill();
