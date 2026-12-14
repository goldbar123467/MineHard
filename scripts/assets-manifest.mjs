// Lists the optional art assets. Used by server.mjs (live), scripts/build.mjs (inline) and `npm run manifest`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMG = /\.(png|webp|jpe?g)$/i;
// cards: card art · models: GLBs · ui: title key art + logo · portraits: mentor / crew / clients · banners: Hiring Hall
// banner art · tutorial: chapter illustrations (see docs/IMAGEGEN.md)
const KINDS = { cards: IMG, models: /\.glb$/i, ui: IMG, portraits: IMG, banners: IMG, tutorial: IMG };

export function scanAssets() {
  const out = {};
  for (const [kind, re] of Object.entries(KINDS)) {
    const dir = path.join(root, 'assets', kind);
    out[kind] = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => re.test(f)).sort() : [];
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const m = scanAssets();
  fs.writeFileSync(path.join(root, 'assets/manifest.json'), JSON.stringify(m, null, 2) + '\n');
  console.log(`assets/manifest.json: ${m.cards.length} card images, ${m.models.length} models`);
}
