# Card art (drop-in)

Put one illustration per card here. Missing files fall back to the procedural illustration for that card, so add
them one at a time.

- File names: `<cardId>.png` (or `.webp` / `.jpg`), e.g. `heavy_head.png`; card back: `_back.png`.
- Size: 5:7 portrait, 1024 × 1434 recommended (768 × 1075 or 768 × 960 also work). Full-bleed inside the frame; the
  top ~14% sits under the name banner and the bottom ~40% under the text plate.
- **[PROMPTS.md](PROMPTS.md)** has the exact file list, the framing guide, a shared style guide and a ready-to-paste
  image-generation prompt for every card.

The dev server picks new files up on reload; `npm run build` inlines them into the single-file build.
