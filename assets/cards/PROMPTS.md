# Card pictures — file list, size and image-generation prompts

Every card already has a procedural illustration. A picture you drop in here replaces it for that card (in the
inventory, the forge, the chest reveal, the shop and on the 3D cards). Add them one at a time; reload the page.

## Files

One file per card, named by card id (`.png`, `.webp` or `.jpg`):

| File | Card | Rarity (accent colour) |
|---|---|---|
| `heavy_head.png` | Heavy Head | Common (steel grey `#a9b4bf`) |
| `fault_finder.png` | Fault Finder | Rare (blue `#3fa7ff`) |
| `echo_strike.png` | Echo Strike | Rare (blue `#3fa7ff`) |
| `overclock.png` | Overclock | Common (steel grey `#a9b4bf`) |
| `quick_grip.png` | Quick Grip | Common (steel grey `#a9b4bf`) |
| `prospector.png` | Prospector | Common (steel grey `#a9b4bf`) |
| `lucky_strike.png` | Lucky Strike | Rare (blue `#3fa7ff`) |
| `foreman.png` | Foreman | Rare (blue `#3fa7ff`) |
| `motherlode.png` | Motherlode | Epic (violet `#c061ff`) |
| `shockwave.png` | Shockwave | Epic (violet `#c061ff`) |
| `heart_of_vault.png` | Heart of the Vault | Legendary (gold `#ffb52e`) |
| `_back.png` | card back (all cards, face down) | — |

## Size and framing

- **Recommended: 1024 × 1434 px (5:7 portrait)**, or 768 × 1075. 768 × 960 (4:5) also works; about 6% is trimmed
  from each side.
- The picture is **full-bleed** inside the rarity frame and is cover-fitted: keep the subject inside the middle 90%
  of the width.
- **Top ~14%** sits under the card name banner (a dark gradient): keep it to background, no key detail.
- **Bottom ~40%** sits under the dark text plate (effect text): put the ground or a calm, dark area there.
- Put the subject in the band **12%–60% of the height**, centred. Image generators often want the subject centred in
  the whole image; add "subject in the upper half, empty dark ground below" if it drifts down.
- No text, letters, numbers, borders, frames or card templates in the picture. The game draws all of that.
- The foil effect is strongest on bright areas, so a few bright highlights (sparks, crystals, glints) make the holo
  pop on rare, epic and legendary cards.

## Shared style guide (paste in front of every prompt)

> Painterly digital fantasy illustration for a collectible card, dark underground fantasy-industrial world, a deep
> mine cavern of rough stone, dramatic chiaroscuro, warm amber rim light from above, glowing embers and dust motes,
> rich saturated highlights against near-black shadows, single centred subject in the upper half of the image, empty
> dark rocky ground in the lower half, portrait 5:7, high detail, no text, no letters, no border, no frame, no card
> template, no watermark.

Then add the card prompt and its accent: **common** cards keep a cool steel-grey accent, **rare** a cobalt-blue
glow, **epic** a violet glow, **legendary** a molten gold glow.

## Card prompts

**heavy_head** — Heavy Head (common, "A denser pick head.")
> A massive forged pickaxe with an oversized, ultra-dense iron head, riveted steel collar and leather-wrapped haft,
> its lower edge still glowing red-hot from the forge, mid-impact against a stone ledge; a burst of orange sparks and
> flying rock chips; molten amber cracks spreading through the rock; motion arcs above the head show its weight.
> Steel-grey accent light.

**fault_finder** — Fault Finder (rare, "Reads the stress lines in stone.")
> A huge boulder of dark granite in a cavern, its surface webbed with glowing cyan-blue fault lines that all converge
> on one brilliant weak point; concentric rings of blue light hover over the weak point like a targeting reticle
> carved from light; small rock flakes floating; cobalt-blue glow.

**echo_strike** — Echo Strike (rare, "The stone remembers every blow.")
> Two pickaxes striking the same point on a stone floor — one solid iron, one a translucent spectral cyan echo of the
> first, mirrored; concentric cyan sound-wave ripples ring outward from the impact and across the floor; faint
> after-images; cobalt and cyan glow.

**overclock** — Overclock (common, "Bypass the governor.")
> Interlocking brass and steel gears turning hard beside a round brass pressure gauge whose needle is pinned deep in
> the red zone; jets of steam venting, a red-hot glowing pipe, tiny sparks; industrial machine heart running past its
> limit; red-orange glow with a steel-grey accent.

**quick_grip** — Quick Grip (common, "Chalked hands, faster hands.")
> A pickaxe with a haft wrapped in chalk-white grip tape caught mid-swing, motion-blur after-images tracing a fast arc
> across the frame, speed streaks, a puff of white chalk dust hanging in the warm light; sense of speed; steel-grey
> accent.

**prospector** — Prospector (common, "Nothing goes to waste.")
> A battered copper mining pan overflowing with glowing ice-blue crystal ore shards — faceted hexagonal crystals
> rising out of it, loose shards scattered on the ground, sparkles in the air; cool blue light from the crystals
> against warm amber rim light.

**lucky_strike** — Lucky Strike (rare, "Sometimes the rock just gives.")
> A gleaming golden horseshoe, open end up, framing a radiant four-pointed star burst of golden-white light that
> erupts from a split rock below; rays of light, glittering sparkles; gold light with a cobalt-blue rim accent.

**foreman** — Foreman (rare, "Machines work harder when watched.")
> A battered yellow miner's hard hat resting on a rock ledge, its bright headlamp casting a warm cone of light across
> a steam-driven piston machine; a huge dark cogwheel looms behind; dust floating in the lamp beam; cobalt-blue accent.

**motherlode** — Motherlode (epic, "Follow the glitter.")
> A treasure heap of gold nuggets and gold coins spilling across a cavern floor, glittering gold veins branching
> through the rock wall behind, a jewelled golden crown floating above the heap with a violet gemstone at its centre;
> sparkles everywhere; rich gold light with a violet glow.

**shockwave** — Shockwave (epic, "Every hit rings through the rig.")
> A steel sledgehammer slamming into the cavern floor, releasing expanding rings of violet energy across the ground
> and forked purple lightning arcing outward; rock debris flying; a white-violet flash at the impact; violet glow.

**heart_of_vault** — Heart of the Vault (legendary, "Pulled from the crystal core itself.")
> A huge faceted magenta-pink crystal gem floating inside a glowing golden runic ring, radiant gold light rays
> bursting behind it, small crystal shards orbiting, the treasure at the very core of an ancient vault; molten gold
> and magenta glow, majestic and luminous.

**_back** — card back
> A circular riveted iron vault door seen straight on, perfectly symmetrical and centred, with a spoked wheel handle
> and an amber-glowing gem in the hub, brushed dark iron plate with a subtle diamond lattice engraving, amber inlay
> lines, ornate corner filigree, warm amber glow; no text.
