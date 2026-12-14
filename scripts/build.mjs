// Bundle the game.
//   dist/bedrock-vault.html  ONE self-contained file (double-click to play, works offline): every asset inlined
//   dist/index.html          what Vercel / any static host serves: the same code, but card art and models load as
//                            separate cached files from dist/assets/ (the title screen appears much sooner)
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanAssets } from './assets-manifest.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const result = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, format: 'esm', minify: true, write: false, target: 'es2020', legalComments: 'none',
  alias: { three: path.join(root, 'vendor/three/three.module.js') },
  plugins: [{
    name: 'three-addons',
    setup(b) { b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(root, 'vendor/three/addons', a.path.slice('three/addons/'.length)) })); },
  }],
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
// inline optional art assets (card pictures, GLB models) so the single file works offline
const found = scanAssets();
const mime = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', glb: 'model/gltf-binary' };
const inline = {};
let assetBytes = 0;
for (const [kind, files] of Object.entries(found)) {
  inline[kind] = {};
  for (const f of files) {
    const buf = fs.readFileSync(path.join(root, 'assets', kind, f));
    assetBytes += buf.length;
    inline[kind][f] = `data:${mime[f.split('.').pop().toLowerCase()]};base64,${buf.toString('base64')}`;
  }
}
const assetTag = `<script>window.__BV_INLINE_ASSETS = ${JSON.stringify(inline)};</script>\n`;
const page = html;
html = page.replace(/<script type="module" src="\.\/src\/main\.js"><\/script>/, () => `${assetTag}<script type="module">\n${js}\n</script>`);
const hosted = page.replace(/<script type="module" src="\.\/src\/main\.js"><\/script>/, () => `<script type="module">\n${js}\n</script>`);
console.log(`inlined ${found.cards.length} card images + ${found.models.length} models (${(assetBytes / 1024).toFixed(0)} KB)`);
// keep third-party license notices (three.js MIT, holo foil MIT) in the minified single file
const notices = [path.join(root, 'vendor/three/LICENSE'), path.join(root, 'src/cards/THIRD_PARTY_NOTICES.md')]
  .filter((f) => fs.existsSync(f))
  .map((f) => `=== ${path.relative(root, f)} ===\n${fs.readFileSync(f, 'utf8').replace(/--/g, '- -')}`)
  .join('\n\n');
const withNotices = (h) => h.replace('<!DOCTYPE html>', () => `<!DOCTYPE html>\n<!--\nBEDROCK VAULT — third-party notices\n\n${notices}\n-->`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.rmSync(path.join(root, 'dist/assets'), { recursive: true, force: true });
for (const [kind, files] of Object.entries(found)) {
  fs.mkdirSync(path.join(root, 'dist/assets', kind), { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(root, 'assets', kind, f), path.join(root, 'dist/assets', kind, f));
}
fs.writeFileSync(path.join(root, 'dist/assets/manifest.json'), JSON.stringify(found));
for (const [name, h] of [['bedrock-vault.html', withNotices(html)], ['index.html', withNotices(hosted)]]) {
  const out = path.join(root, 'dist', name);
  fs.writeFileSync(out, h);
  console.log(`built ${path.relative(root, out)} (${(h.length / 1024).toFixed(0)} KB)${name === 'index.html' ? ' + dist/assets/' : ''}`);
}
