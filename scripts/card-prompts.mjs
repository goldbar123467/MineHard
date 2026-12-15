#!/usr/bin/env node
// Writes assets/cards/PROMPTS.md (file list, framing, style guide and a ready-to-paste prompt for every card) and
// assets/cards/prompts.json ([{ id, file, name, rarity, hasImage, prompt }] for batch image generation) from data.js
// CARDS + scripts/card-scenes.mjs.   Usage: npm run card-prompts
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS, RARITIES } from '../src/core/data.js';
import { SCENES } from './card-scenes.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'assets/cards');
const have = new Set(fs.readdirSync(dir).filter((f) => /\.(png|webp|jpe?g)$/i.test(f)).map((f) => f.replace(/\.[^.]+$/, '')));

const STYLE = 'Painterly digital fantasy illustration for a collectible card, cozy underground fantasy-industrial world, a deep mine cavern of rough stone, dramatic chiaroscuro, warm amber rim light from above, glowing embers and dust motes, rich saturated highlights against near-black shadows, single centred subject in the upper half of the image, empty dark rocky ground in the lower half, portrait 5:7, high detail, no text, no letters, no border, no frame, no card template, no watermark.';
const ACCENT = {
  common: 'Steel-grey accent light.',
  rare: 'Cobalt-blue glow.',
  epic: 'Violet glow.',
  legendary: 'Molten gold glow, majestic and luminous.',
};
const COLOR_NAME = { common: 'steel grey', rare: 'blue', epic: 'violet', legendary: 'gold' };
const ORDER = ['legendary', 'epic', 'rare', 'common'];

const ids = Object.keys(CARDS);
const missingScene = ids.filter((id) => !SCENES[id]);
if (missingScene.length) { console.error(`no scene in scripts/card-scenes.mjs for: ${missingScene.join(', ')}`); process.exit(1); }
const byRarity = (r) => ids.filter((id) => CARDS[id].rarity === r);
const prompt = (id) => `${STYLE} ${SCENES[id]} ${id === '_back' ? '' : ACCENT[CARDS[id].rarity]}`.trim();

const counts = ORDER.map((r) => `${byRarity(r).length} ${RARITIES[r].name.toLowerCase()}`).join(' · ');
const done = ids.filter((id) => have.has(id)).length;
const md = [];
md.push('# Card pictures — file list, size and image-generation prompts', '');
md.push(`**${ids.length} cards** (${counts}) + the card back. **${done} of ${ids.length}** have a picture so far; every card without one shows a placeholder medallion until its picture is dropped in here.`, '');
md.push('This file is generated: edit the scenes in `scripts/card-scenes.mjs` and run `npm run card-prompts`. The same prompts are in `prompts.json` (one object per card: `id`, `file`, `name`, `rarity`, `hasImage`, `prompt`) for batch generation.', '');
md.push('## Size and framing', '');
md.push('- **Recommended: 1024 × 1434 px (5:7 portrait)**, or 768 × 1075; the shipped pictures are 640 × 896 `.webp`. 768 × 960 (4:5) also works; about 6% is trimmed from each side.');
md.push('- File name = card id: `<id>.webp` (or `.png` / `.jpg`), e.g. `iron_knuckles.webp`. Card back: `_back.webp`.');
md.push('- The picture is **full-bleed** inside the rarity frame and is cover-fitted: keep the subject inside the middle 90% of the width.');
md.push('- **Top ~14%** sits under the card name banner: background only. **Bottom ~40%** sits under the dark text plate: ground or a calm, dark area.');
md.push('- Subject in the band **12%–60% of the height**, centred. Add "subject in the upper half, empty dark ground below" if it drifts down.');
md.push('- No text, letters, numbers, borders, frames or card templates. The game draws all of that.');
md.push('- WebP at quality ~82 keeps the single-file build small (all pictures are inlined into it).', '');
md.push('## Shared style guide (already included in every prompt below)', '', `> ${STYLE}`, '');
md.push('Accent per rarity: common — steel-grey light · rare — cobalt-blue glow · epic — violet glow · legendary — molten gold glow.', '');
md.push('## Files', '', '| File | Card | Rarity | Picture |', '|---|---|---|---|');
for (const r of ORDER) for (const id of byRarity(r)) md.push(`| \`${id}.webp\` | ${CARDS[id].name} | ${RARITIES[r].name} (${COLOR_NAME[r]} \`${RARITIES[r].color}\`) | ${have.has(id) ? '✓' : 'needed'} |`);
md.push(`| \`_back.webp\` | card back (all cards, face down) | — | ${have.has('_back') ? '✓' : 'needed'} |`, '');
md.push('## Prompts (style guide + scene + accent — paste as is)', '');
for (const r of ORDER) {
  md.push(`### ${RARITIES[r].name} (${byRarity(r).length})`, '');
  for (const id of byRarity(r)) {
    const d = CARDS[id];
    md.push(`**${id}** — ${d.name}${have.has(id) ? ' ✓' : ''} · _"${d.tagline}"_`, `> ${SCENES[id]} ${ACCENT[r]}`, '');
  }
}
md.push('### Card back', '', `> ${SCENES._back}`, '');
fs.writeFileSync(path.join(dir, 'PROMPTS.md'), md.join('\n'));

const json = [...ORDER.flatMap((r) => byRarity(r)), '_back'].map((id) => ({
  id, file: `${id}.webp`, name: id === '_back' ? 'Card back' : CARDS[id].name, rarity: id === '_back' ? null : CARDS[id].rarity,
  hasImage: have.has(id), prompt: prompt(id),
}));
fs.writeFileSync(path.join(dir, 'prompts.json'), JSON.stringify(json, null, 2) + '\n');
console.log(`assets/cards/PROMPTS.md + prompts.json: ${ids.length} cards (${counts}), ${done} with pictures, ${ids.length - done} needed`);
