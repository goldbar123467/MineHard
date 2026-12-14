# Third-party notices — `src/cards/`

## react-holo-card (holographic foil technique)

- Source: https://github.com/codeweb-dev/holo-card (npm `react-holo-card` 0.3.7), files `src/styles.ts` and
  `src/useHoloTilt.ts`
- License: MIT, Copyright (c) 2026 Allen
- Used in: `src/cards/holo.js`. Adapted from React/TypeScript to plain CSS + DOM:
  - the pointer → CSS custom property pattern (`--mx`, `--my`, plus a distance-from-center value; we call it `--hyp`),
    written once per animation frame and reset on pointer leave;
  - the `.holo-card__glare` layer (radial specular hotspot at `var(--mx) var(--my)`, `mix-blend-mode: screen`);
  - the `.holo-card__sparkle` layer (fine repeating-line grain over a rainbow gradient, the two backgrounds panned in
    opposite directions, `background-blend-mode: overlay`, `filter: brightness/contrast/saturate`,
    `mix-blend-mode: color-dodge`, opacity driven by pointer distance).
  BEDROCK VAULT changes: tighter repeating rainbow bands and per-rarity palettes, rarity intensity tiers, procedural
  glitter texture, legendary sunburst layer, idle sweep and idle drift (`@property`), text-plate masks, 3D tilt.
  The WebGL material `createHoloCardMaterial` is original work.

The react-holo-card README credits its foil effect as "inspired by react-holo-card-effect"
(https://github.com/van123helsing/react-holo-card-effect, MIT, Copyright (c) 2023 Nicolas Manzato). No code from
that project was read or used here; its license is reproduced below for completeness of the attribution chain.

No code from `simeydotme/pokemon-cards-css` (GPL-3.0) was used.

### MIT License — react-holo-card

```
MIT License

Copyright (c) 2026 Allen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### MIT License — react-holo-card-effect (credited upstream inspiration)

```
MIT License

Copyright (c) 2023 Nicolas Manzato

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
