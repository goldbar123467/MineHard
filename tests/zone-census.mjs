// Draw-call census per zone and quality tier — finds where frames go (main pass vs shadow pass, per object).
// Places a Piston, Core Drill and Laser Cutter so the mine is in its busy state, then for every zone: bench
// (render ms in SwiftShader, calls, triangles, lights) + the top draw-call owners of one frame, split by pass.
// This is how the "shadow pass re-renders other zones" waste was found (src/world/shadowZones.js).
//
//   node tests/zone-census.mjs [--url http://localhost:5173/] [--tiers low,medium,high] [--zones mine,undertown,factory,market,arena] [--top 12]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i === -1 ? d : process.argv[i + 1]; };
const tiers = arg('tiers', 'low,medium,high').split(',');
const zones = arg('zones', 'mine,undertown,factory,market,arena').split(',');
const top = Number(arg('top', 12));
let url = arg('url', null);
let server = null;
if (!url) {
  const port = 5192;
  server = spawn(process.execPath, [path.join(root, 'server.mjs'), String(port)], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 600));
  url = `http://localhost:${port}/`;
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const q of tiers) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`${url}?fresh&quality=${q}&scale=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__bv, null, { timeout: 30000 });
    await page.evaluate(async () => { await window.__bv.ctx.assets.settled(); await window.__bv.ctx.world?.batched; });
    await page.evaluate(() => {
      const { debug, state, ctx } = window.__bv;
      debug.start(); debug.step(0.3); debug.give({ gold: 1e7 });
      const layer = state.rock.layer; state.rock.layer = 3;          // unlock all three machine types for the census
      for (const [t, p] of [['piston', 0], ['drill', 1], ['laser', 3]]) ctx.actions.buyAndPlace(t, p);
      state.rock.layer = layer;
    });
    await page.evaluate(async () => { await window.__bv.ctx.assets.settled(); const { debug, state } = window.__bv; state.rock.hp = state.rock.maxHp = 1e7; debug.step(1.5); });
    for (const z of zones) {
      const r = await page.evaluate(({ z, top }) => {
        const { debug, ctx } = window.__bv;
        if (ctx.zones.current !== z) ctx.zones.travel(z, { instant: true });
        debug.step(0.6);
        if (z === 'mine') { debug.teleport(3, 9.5); debug.aimAt(0, 1.6, 0); debug.step(0.2); }
        const b = debug.bench(10);
        // one frame with the shadow map forced to update, every draw tallied by (pass, owner)
        const R = ctx.renderer, tally = new Map(); let shadow = 0, main = 0;
        const name = (o) => { const p = []; for (let x = o; x && p.length < 2; x = x.parent) if (x.name) p.push(x.name); return p.join(' < ') || `(${o.type})`; };
        const orig = R.renderBufferDirect.bind(R);
        R.renderBufferDirect = (cam, scene, geo, mat, obj, group) => {
          const sh = mat.isMeshDepthMaterial || mat.isMeshDistanceMaterial;
          if (sh) shadow++; else main++;
          const k = `${sh ? 'shadow' : 'main  '} ${name(obj)} [${mat.type.replace('Material', '')}${mat.name ? ':' + mat.name : ''}]`;
          tally.set(k, (tally.get(k) || 0) + 1);
          return orig(cam, scene, geo, mat, obj, group);
        };
        R.shadowMap.needsUpdate = true;
        try { debug.step(1 / 60); } finally { R.renderBufferDirect = orig; }
        const rows = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => `      ${String(v).padStart(3)}  ${k}`);
        return { b, main, shadow, rows };
      }, { z, top });
      console.log(`${q.padEnd(6)} ${z.padEnd(9)} render ${String(r.b.renderMs).padStart(6)} ms  calls ${String(r.b.calls).padStart(4)} (frame with shadows: ${r.main} main + ${r.shadow} shadow)  tris ${r.b.triangles}  lights ${r.b.lights}  buf ${r.b.buffer}`);
      if (top > 0) console.log(r.rows.join('\n'));
    }
    if (errors.length) console.log('  errors:', errors.slice(0, 4).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  server?.kill();
}
