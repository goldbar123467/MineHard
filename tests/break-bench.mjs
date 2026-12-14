// Measures the hitch when the rock breaks: JS time of the break itself + the first frames rendered after it
// (shader compiles for things seen for the first time land there), against a normal frame.
//   node tests/break-bench.mjs [--quality low|medium|high] [--scale 0.75]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i === -1 ? d : process.argv[i + 1]; };
const port = 5192;
const server = spawn(process.execPath, [path.join(root, 'server.mjs'), String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const q = new URLSearchParams({ fresh: '1' });
if (arg('quality')) q.set('quality', arg('quality'));
if (arg('scale')) q.set('scale', arg('scale'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
await page.goto(`http://localhost:${port}/?${q}`);
await page.waitForFunction(() => window.__bv, null, { timeout: 120000 });
const r = await page.evaluate(async () => {
  const { ctx, debug, state } = window.__bv;
  await ctx.assets.ready; await ctx.world.batched;
  debug.start(); debug.teleport(0, 7.4); debug.aimAt(0, 1.8, 0); debug.step(1);
  const gl = ctx.renderer.getContext(); const px = new Uint8Array(4);
  const frame = () => { const t0 = performance.now(); debug.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t0; };
  for (let i = 0; i < 3; i++) frame();
  const normal = [frame(), frame(), frame()].sort((a, b) => a - b)[1];
  // knock it to 1 HP, then the killing blow
  state.rock.hp = 1;
  const t0 = performance.now();
  ctx.combat.applyDamage(5, {});
  const breakJs = performance.now() - t0;
  const after = [frame(), frame(), frame(), frame(), frame()];
  // open the chest: the 3D reveal cards appear
  debug.teleport(0, 5.2); debug.aimAt(0, 0.6, 2.6); frame();
  const t1 = performance.now(); ctx.progression.openChest(); const openJs = performance.now() - t1;
  const afterOpen = [frame(), frame(), frame(), frame()];
  return { phase: state.rock.phase, normal: +normal.toFixed(0), breakJs: +breakJs.toFixed(1), framesAfterBreak: after.map((x) => +x.toFixed(0)), openJs: +openJs.toFixed(1), framesAfterOpen: afterOpen.map((x) => +x.toFixed(0)), quality: ctx.quality.level };
});
console.log(JSON.stringify(r));
await browser.close();
server.kill();
