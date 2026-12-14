// Screenshots of tools/model-viewer.html for every model + assemblies (Playwright, software GL).
//   node server.mjs 5187 &   then   node tools/viewer-shots.cjs [outDir] [name ...]
// Default outDir: $TMPDIR/bv-viewer-shots. Names: model names, all, @chest, @piston, @drill, @laser.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');

const SPEC = ['pickaxe', 'chest_base', 'chest_lid', 'forge', 'shop_counter', 'pad', 'piston_base', 'piston_head', 'drill_base',
  'drill_bit', 'laser_base', 'laser_head', 'lantern', 'crate', 'barrel', 'support_beam', 'minecart', 'crystal_cluster'];
const args = process.argv.slice(2);
const outDir = args[0] && !args[0].startsWith('@') && !SPEC.includes(args[0]) && args[0] !== 'all' ? args.shift() : path.join(os.tmpdir(), 'bv-viewer-shots');
const names = args.length ? args : ['all', '@chest', '@piston', '@drill', '@laser', ...SPEC];
const base = process.env.BV_URL || 'http://localhost:5187';

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  for (const n of names) {
    const view = process.env.BV_VIEW || 'iso';
    const t = n === '@chest' || n === 'chest_lid' ? 1.6 : n.startsWith('@') || n === 'all' ? 0.9 : 0;
    await page.goto(`${base}/tools/model-viewer.html?m=${encodeURIComponent(n)}&view=${view}&t=${t}`);
    await page.waitForFunction(() => window.__viewer && window.__viewer.done, null, { timeout: 60000 });
    await page.waitForTimeout(300);
    const file = path.join(outDir, `${n.replace('@', 'asm_')}${view === 'iso' ? '' : '_' + view}.png`);
    await page.screenshot({ path: file });
    const r = await page.evaluate(() => window.__viewer.result);
    console.log(file, JSON.stringify(r));
  }
  if (errors.length) console.log('console:', errors.join('\n'));
  await browser.close();
})();
