# Card art (drop-in)

Put one illustration per card here — 100 cards (45 common · 30 rare · 20 epic · 5 legendary). Missing files fall back
to a procedural illustration (a rarity-coloured medallion for the newer cards), so add them one at a time.

- File names: `<cardId>.png` (or `.webp` / `.jpg`), e.g. `heavy_head.png`; card back: `_back.png`.
- Size: 5:7 portrait, 1024 × 1434 recommended (768 × 1075 or 768 × 960 also work). Full-bleed inside the frame; the
  top ~14% sits under the name banner and the bottom ~40% under the text plate.
- **[PROMPTS.md](PROMPTS.md)** has the exact file list (with which pictures are still needed), the framing guide, a
  shared style guide and a ready-to-paste image-generation prompt for every card; **prompts.json** has the same
  prompts for batch generation. Both are generated from `scripts/card-scenes.mjs` by `npm run card-prompts`.

The dev server picks new files up on reload; `npm run build` inlines them into the single-file build.
