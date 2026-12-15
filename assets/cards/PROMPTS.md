# Card pictures — file list, size and image-generation prompts

**100 cards** (5 legendary · 20 epic · 30 rare · 45 common) + the card back. **11 of 100** have a picture so far; every card without one shows a placeholder medallion until its picture is dropped in here.

This file is generated: edit the scenes in `scripts/card-scenes.mjs` and run `npm run card-prompts`. The same prompts are in `prompts.json` (one object per card: `id`, `file`, `name`, `rarity`, `hasImage`, `prompt`) for batch generation.

## Size and framing

- **Recommended: 1024 × 1434 px (5:7 portrait)**, or 768 × 1075; the shipped pictures are 640 × 896 `.webp`. 768 × 960 (4:5) also works; about 6% is trimmed from each side.
- File name = card id: `<id>.webp` (or `.png` / `.jpg`), e.g. `iron_knuckles.webp`. Card back: `_back.webp`.
- The picture is **full-bleed** inside the rarity frame and is cover-fitted: keep the subject inside the middle 90% of the width.
- **Top ~14%** sits under the card name banner: background only. **Bottom ~40%** sits under the dark text plate: ground or a calm, dark area.
- Subject in the band **12%–60% of the height**, centred. Add "subject in the upper half, empty dark ground below" if it drifts down.
- No text, letters, numbers, borders, frames or card templates. The game draws all of that.
- WebP at quality ~82 keeps the single-file build small (all pictures are inlined into it).

## Shared style guide (already included in every prompt below)

> Painterly digital fantasy illustration for a collectible card, cozy underground fantasy-industrial world, a deep mine cavern of rough stone, dramatic chiaroscuro, warm amber rim light from above, glowing embers and dust motes, rich saturated highlights against near-black shadows, single centred subject in the upper half of the image, empty dark rocky ground in the lower half, portrait 5:7, high detail, no text, no letters, no border, no frame, no card template, no watermark.

Accent per rarity: common — steel-grey light · rare — cobalt-blue glow · epic — violet glow · legendary — molten gold glow.

## Files

| File | Card | Rarity | Picture |
|---|---|---|---|
| `heart_of_vault.webp` | Heart of the Vault | Legendary (gold `#ffb52e`) | ✓ |
| `sunforged_will.webp` | Sunforged Will | Legendary (gold `#ffb52e`) | needed |
| `mountains_heart.webp` | Heart of the Mountain | Legendary (gold `#ffb52e`) | needed |
| `crown_of_the_deep.webp` | Crown of the Deep | Legendary (gold `#ffb52e`) | needed |
| `eternal_engine.webp` | The Eternal Engine | Legendary (gold `#ffb52e`) | needed |
| `motherlode.webp` | Motherlode | Epic (violet `#c061ff`) | ✓ |
| `shockwave.webp` | Shockwave | Epic (violet `#c061ff`) | ✓ |
| `titan_grip.webp` | Titan Grip | Epic (violet `#c061ff`) | needed |
| `avalanche.webp` | Avalanche | Epic (violet `#c061ff`) | needed |
| `meteor_head.webp` | Meteor Head | Epic (violet `#c061ff`) | needed |
| `fracture_sight.webp` | Fracture Sight | Epic (violet `#c061ff`) | needed |
| `fault_whisperer.webp` | Fault Whisperer | Epic (violet `#c061ff`) | needed |
| `storm_tempo.webp` | Storm Tempo | Epic (violet `#c061ff`) | needed |
| `kings_luck.webp` | King's Luck | Epic (violet `#c061ff`) | needed |
| `echo_chamber.webp` | Echo Chamber | Epic (violet `#c061ff`) | needed |
| `crystal_lens.webp` | Crystal Lens | Epic (violet `#c061ff`) | needed |
| `dragons_hoard.webp` | Dragon's Hoard | Epic (violet `#c061ff`) | needed |
| `gem_rain.webp` | Gem Rain | Epic (violet `#c061ff`) | needed |
| `clockwork_heart.webp` | Clockwork Heart | Epic (violet `#c061ff`) | needed |
| `steam_titan.webp` | Steam Titan | Epic (violet `#c061ff`) | needed |
| `perpetual_engine.webp` | Perpetual Engine | Epic (violet `#c061ff`) | needed |
| `thunder_core.webp` | Thunder Core | Epic (violet `#c061ff`) | needed |
| `midas_touch.webp` | Midas Touch | Epic (violet `#c061ff`) | needed |
| `prism_eye.webp` | Prism Eye | Epic (violet `#c061ff`) | needed |
| `aurora_lantern.webp` | Aurora Lantern | Epic (violet `#c061ff`) | needed |
| `fault_finder.webp` | Fault Finder | Rare (blue `#3fa7ff`) | ✓ |
| `echo_strike.webp` | Echo Strike | Rare (blue `#3fa7ff`) | ✓ |
| `lucky_strike.webp` | Lucky Strike | Rare (blue `#3fa7ff`) | ✓ |
| `foreman.webp` | Foreman | Rare (blue `#3fa7ff`) | ✓ |
| `tungsten_tip.webp` | Tungsten Tip | Rare (blue `#3fa7ff`) | needed |
| `balanced_haft.webp` | Balanced Haft | Rare (blue `#3fa7ff`) | needed |
| `second_wind.webp` | Second Wind | Rare (blue `#3fa7ff`) | needed |
| `cobalt_edge.webp` | Cobalt Edge | Rare (blue `#3fa7ff`) | needed |
| `seismograph.webp` | Seismograph | Rare (blue `#3fa7ff`) | needed |
| `stress_map.webp` | Stress Map | Rare (blue `#3fa7ff`) | needed |
| `double_tap.webp` | Double Tap | Rare (blue `#3fa7ff`) | needed |
| `gamblers_coin.webp` | Gambler's Coin | Rare (blue `#3fa7ff`) | needed |
| `sharp_eye.webp` | Sharp Eye | Rare (blue `#3fa7ff`) | needed |
| `pocket_lodestone.webp` | Pocket Lodestone | Rare (blue `#3fa7ff`) | needed |
| `assay_kit.webp` | Assay Kit | Rare (blue `#3fa7ff`) | needed |
| `jewelers_glass.webp` | Jeweller's Glass | Rare (blue `#3fa7ff`) | needed |
| `collectors_satchel.webp` | Collector's Satchel | Rare (blue `#3fa7ff`) | needed |
| `golden_ledger.webp` | Golden Ledger | Rare (blue `#3fa7ff`) | needed |
| `tip_jar.webp` | Tip Jar | Rare (blue `#3fa7ff`) | needed |
| `steam_valve.webp` | Steam Valve | Rare (blue `#3fa7ff`) | needed |
| `reinforced_ram.webp` | Reinforced Ram | Rare (blue `#3fa7ff`) | needed |
| `foremans_whistle.webp` | Foreman's Whistle | Rare (blue `#3fa7ff`) | needed |
| `ignition_coil.webp` | Ignition Coil | Rare (blue `#3fa7ff`) | needed |
| `brass_gauge.webp` | Brass Pressure Gauge | Rare (blue `#3fa7ff`) | needed |
| `moonstone_lamp.webp` | Moonstone Lamp | Rare (blue `#3fa7ff`) | needed |
| `pathfinder_chalk.webp` | Pathfinder Chalk | Rare (blue `#3fa7ff`) | needed |
| `deep_breath.webp` | Deep Breath | Rare (blue `#3fa7ff`) | needed |
| `thunder_mallet.webp` | Thunder Mallet | Rare (blue `#3fa7ff`) | needed |
| `treasure_sense.webp` | Treasure Sense | Rare (blue `#3fa7ff`) | needed |
| `biscuits_blessing.webp` | Biscuit's Blessing | Rare (blue `#3fa7ff`) | needed |
| `heavy_head.webp` | Heavy Head | Common (steel grey `#a9b4bf`) | ✓ |
| `overclock.webp` | Overclock | Common (steel grey `#a9b4bf`) | ✓ |
| `quick_grip.webp` | Quick Grip | Common (steel grey `#a9b4bf`) | ✓ |
| `prospector.webp` | Prospector | Common (steel grey `#a9b4bf`) | ✓ |
| `iron_knuckles.webp` | Iron Knuckles | Common (steel grey `#a9b4bf`) | needed |
| `whetstone.webp` | Whetstone | Common (steel grey `#a9b4bf`) | needed |
| `steel_toecaps.webp` | Steel Toecaps | Common (steel grey `#a9b4bf`) | needed |
| `hearty_breakfast.webp` | Hearty Breakfast | Common (steel grey `#a9b4bf`) | needed |
| `chalk_bag.webp` | Chalk Bag | Common (steel grey `#a9b4bf`) | needed |
| `work_song.webp` | Work Song | Common (steel grey `#a9b4bf`) | needed |
| `lucky_pebble.webp` | Lucky Pebble | Common (steel grey `#a9b4bf`) | needed |
| `four_leaf_moss.webp` | Four-Leaf Moss | Common (steel grey `#a9b4bf`) | needed |
| `listening_cup.webp` | Listening Cup | Common (steel grey `#a9b4bf`) | needed |
| `chalk_line.webp` | Chalk Line | Common (steel grey `#a9b4bf`) | needed |
| `tin_bell.webp` | Tin Bell | Common (steel grey `#a9b4bf`) | needed |
| `ore_sack.webp` | Ore Sack | Common (steel grey `#a9b4bf`) | needed |
| `sieve_pan.webp` | Sieve Pan | Common (steel grey `#a9b4bf`) | needed |
| `copper_lantern.webp` | Copper Lantern | Common (steel grey `#a9b4bf`) | needed |
| `tin_coin_box.webp` | Tin Coin Box | Common (steel grey `#a9b4bf`) | needed |
| `tally_board.webp` | Tally Board | Common (steel grey `#a9b4bf`) | needed |
| `coin_purse.webp` | Coin Purse | Common (steel grey `#a9b4bf`) | needed |
| `grease_can.webp` | Grease Can | Common (steel grey `#a9b4bf`) | needed |
| `spare_bolts.webp` | Spare Bolts | Common (steel grey `#a9b4bf`) | needed |
| `oil_rag.webp` | Oily Rag | Common (steel grey `#a9b4bf`) | needed |
| `drive_belt.webp` | Fresh Drive Belt | Common (steel grey `#a9b4bf`) | needed |
| `torque_wrench.webp` | Torque Wrench | Common (steel grey `#a9b4bf`) | needed |
| `gem_loupe.webp` | Gem Loupe | Common (steel grey `#a9b4bf`) | needed |
| `magpie_feather.webp` | Magpie Feather | Common (steel grey `#a9b4bf`) | needed |
| `map_scrap.webp` | Map Scrap | Common (steel grey `#a9b4bf`) | needed |
| `gem_pouch.webp` | Gem Pouch | Common (steel grey `#a9b4bf`) | needed |
| `warm_mittens.webp` | Warm Mittens | Common (steel grey `#a9b4bf`) | needed |
| `cocoa_thermos.webp` | Thermos of Cocoa | Common (steel grey `#a9b4bf`) | needed |
| `cat_whisker.webp` | Cat Whisker | Common (steel grey `#a9b4bf`) | needed |
| `tin_whistle.webp` | Tin Whistle | Common (steel grey `#a9b4bf`) | needed |
| `sturdy_boots.webp` | Sturdy Boots | Common (steel grey `#a9b4bf`) | needed |
| `pocket_compass.webp` | Pocket Compass | Common (steel grey `#a9b4bf`) | needed |
| `dented_hard_hat.webp` | Dented Hard Hat | Common (steel grey `#a9b4bf`) | needed |
| `rope_coil.webp` | Rope Coil | Common (steel grey `#a9b4bf`) | needed |
| `candle_stub.webp` | Candle Stub | Common (steel grey `#a9b4bf`) | needed |
| `lunch_tin.webp` | Miner's Lunch Tin | Common (steel grey `#a9b4bf`) | needed |
| `glowworm_jar.webp` | Glowworm Jar | Common (steel grey `#a9b4bf`) | needed |
| `flint_striker.webp` | Flint Striker | Common (steel grey `#a9b4bf`) | needed |
| `ore_bucket.webp` | Ore Bucket | Common (steel grey `#a9b4bf`) | needed |
| `bent_nail.webp` | Bent Horseshoe Nail | Common (steel grey `#a9b4bf`) | needed |
| `dowsing_twig.webp` | Dowsing Twig | Common (steel grey `#a9b4bf`) | needed |
| `_back.webp` | card back (all cards, face down) | — | ✓ |

## Prompts (style guide + scene + accent — paste as is)

### Legendary (5)

**heart_of_vault** — Heart of the Vault ✓ · _"Pulled from the crystal core itself."_
> A huge faceted magenta-pink crystal gem floating inside a glowing golden runic ring, radiant gold light rays bursting behind it, small crystal shards orbiting, the treasure at the very core of an ancient vault; majestic and luminous. Molten gold glow, majestic and luminous.

**sunforged_will** — Sunforged Will · _"Forged in the heart of the deepest furnace."_
> A radiant pickaxe forged from molten sunlight, its head blazing white-gold like the sun, held high in a dark cavern with rays of golden light bursting in every direction. Molten gold glow, majestic and luminous.

**mountains_heart** — Heart of the Mountain · _"The whole mountain trusts you now."_
> A colossal mountain of rock with a great glowing golden heart-shaped crystal at its centre, golden veins pulsing outward through the stone like roots. Molten gold glow, majestic and luminous.

**crown_of_the_deep** — Crown of the Deep · _"Every treasure in the vault bows to its wearer."_
> An ornate golden crown set with every colour of gemstone floating above a pedestal in a vault, gold coins and gems spiralling around it in a golden whirl. Molten gold glow, majestic and luminous.

**eternal_engine** — The Eternal Engine · _"It has been running since before the mine was dug."_
> An ancient colossal golden machine of gears, pistons and glowing runes still turning deep underground, golden steam rising, its core shining like a small sun. Molten gold glow, majestic and luminous.

### Epic (20)

**motherlode** — Motherlode ✓ · _"Follow the glitter."_
> A treasure heap of gold nuggets and gold coins spilling across a cavern floor, glittering gold veins branching through the rock wall behind, a jewelled golden crown floating above the heap with a violet gemstone at its centre; sparkles everywhere. Violet glow.

**shockwave** — Shockwave ✓ · _"Every hit rings through the rig."_
> A steel sledgehammer slamming into the cavern floor, releasing expanding rings of violet energy across the ground and forked purple lightning arcing outward; rock debris flying; a white-violet flash at the impact. Violet glow.

**titan_grip** — Titan Grip · _"Hands like a rockslide."_
> A giant stone-skinned hand gripping a huge pickaxe, cracks of violet light along its knuckles, rock crumbling under its grip. Violet glow.

**avalanche** — Avalanche · _"Once it starts, it doesn't stop."_
> A cascade of boulders and rock pouring down a tunnel in a rolling wave of dust, violet light flashing through the gaps. Violet glow.

**meteor_head** — Meteor Head · _"Forged from a star that fell into the mine."_
> A pickaxe whose head is a glowing chunk of meteorite trailing violet and orange fire, streaking down onto a rock like a falling star. Violet glow.

**fracture_sight** — Fracture Sight · _"You see the cracks before they happen."_
> A boulder seen through a violet glowing lens, every hidden fracture inside it lit up like a web of light, three bright weak points. Violet glow.

**fault_whisperer** — Fault Whisperer · _"The mountain tells you where to strike."_
> A hooded miner with an ear pressed to a vast cliff of rock, glowing violet runes and cracks spreading from where they listen. Violet glow.

**storm_tempo** — Storm Tempo · _"Swing like rain on a tin roof."_
> A pickaxe swinging so fast it leaves a ring of violet lightning trails around a miner, storm clouds of dust swirling. Violet glow.

**kings_luck** — King's Luck · _"Fortune bows to you."_
> A golden king chess piece standing on a rock with a crown of violet light, golden coins and sparks raining down around it. Violet glow.

**echo_chamber** — Echo Chamber · _"Every blow comes back twice as proud."_
> A round stone chamber with violet rings of sound bouncing between its walls, a single pickaxe impact repeating as glowing echoes. Violet glow.

**crystal_lens** — Crystal Lens · _"Light bends toward the treasure."_
> A large floating crystal lens bending a beam of light into a rainbow that falls on a pile of glittering shards and gems. Violet glow.

**dragons_hoard** — Dragon's Hoard · _"Nobody asks where it came from."_
> A sleeping small dragon curled around a mountain of gold coins and gems in a cave, violet glow from its scales, sparkles everywhere. Violet glow.

**gem_rain** — Gem Rain · _"Sometimes the ceiling sparkles back."_
> Gems of many colours falling like rain from a crystal-studded cave ceiling, bouncing on the rocky floor, violet and rainbow sparkle. Violet glow.

**clockwork_heart** — Clockwork Heart · _"Tick, tick, faster, faster."_
> A heart-shaped clockwork mechanism of brass gears and springs, ticking furiously, violet energy pulsing at its core. Violet glow.

**steam_titan** — Steam Titan · _"Twice the boiler, twice the blow."_
> A towering steam-powered mining machine with twin boilers and a giant hammer arm, venting steam, violet light from its furnace. Violet glow.

**perpetual_engine** — Perpetual Engine · _"It shouldn't work. It does."_
> An impossible brass engine of wheels and spheres spinning in an endless loop, glowing violet runes along its frame, no fuel in sight. Violet glow.

**thunder_core** — Thunder Core · _"Bottled lightning, shared with the rig."_
> A glass sphere holding a swirling ball of violet lightning, mounted on a brass machine stand, arcs reaching out to nearby gears. Violet glow.

**midas_touch** — Midas Touch · _"Even the dust looks golden."_
> A golden-gloved hand touching a rock that turns to solid gold where the fingers rest, golden glitter spreading across the stone. Violet glow.

**prism_eye** — Prism Eye · _"Split the light, find the flaw."_
> A crystal prism floating in front of a boulder, splitting a beam of light into violet and rainbow rays that pinpoint glowing cracks. Violet glow.

**aurora_lantern** — Aurora Lantern · _"Green and violet light, like the sky above."_
> A tall lantern glowing with swirling green and violet aurora light, the colours dancing across the cave walls and glittering ore. Violet glow.

### Rare (30)

**fault_finder** — Fault Finder ✓ · _"Reads the stress lines in stone."_
> A huge boulder of dark granite in a cavern, its surface webbed with glowing cyan-blue fault lines that all converge on one brilliant weak point; concentric rings of blue light hover over the weak point like a targeting reticle carved from light; small rock flakes floating. Cobalt-blue glow.

**echo_strike** — Echo Strike ✓ · _"The stone remembers every blow."_
> Two pickaxes striking the same point on a stone floor — one solid iron, one a translucent spectral cyan echo of the first, mirrored; concentric cyan sound-wave ripples ring outward from the impact and across the floor; faint after-images. Cobalt-blue glow.

**lucky_strike** — Lucky Strike ✓ · _"Sometimes the rock just gives."_
> A gleaming golden horseshoe, open end up, framing a radiant four-pointed star burst of golden-white light that erupts from a split rock below; rays of light, glittering sparkles. Cobalt-blue glow.

**foreman** — Foreman ✓ · _"Machines work harder when watched."_
> A battered yellow miner's hard hat resting on a rock ledge, its bright headlamp casting a warm cone of light across a steam-driven piston machine; a huge dark cogwheel looms behind; dust floating in the lamp beam. Cobalt-blue glow.

**tungsten_tip** — Tungsten Tip · _"Harder than the stone it bites."_
> A pickaxe with a gleaming silver-grey tungsten point biting deep into dark stone, cracks radiating out with cobalt-blue light leaking through them. Cobalt-blue glow.

**balanced_haft** — Balanced Haft · _"The swing finishes itself."_
> A beautifully crafted pickaxe balanced perfectly on a single fingertip, its polished wooden haft glowing with a faint blue inlay, frozen in mid-air. Cobalt-blue glow.

**second_wind** — Second Wind · _"Just when your arms ache, they don't."_
> A swirl of cool blue wind curling around a miner's raised pickaxe, dust and loose leaves of light lifting in a spiral, fresh energy. Cobalt-blue glow.

**cobalt_edge** — Cobalt Edge · _"Blue-steel bite with a lucky streak."_
> A pickaxe with a deep blue cobalt-steel head shimmering with a sharp electric-blue edge, a few lucky golden sparks flying from its tip. Cobalt-blue glow.

**seismograph** — Seismograph · _"Every tremor drawn in ink."_
> An antique brass seismograph with a needle drawing jagged ink lines on a paper drum, the lines glowing blue where a tremor spikes; a cracked boulder in the background. Cobalt-blue glow.

**stress_map** — Stress Map · _"Where the mountain is tired, it gives."_
> A large parchment map of a boulder's cross-section pinned to a wooden board, red and blue stress lines spreading across it with two glowing circled weak points. Cobalt-blue glow.

**double_tap** — Double Tap · _"Hit it, then hit it again."_
> Two identical glowing blue impact marks side by side on a stone wall, a pickaxe pulling back after the second strike, twin rings of light. Cobalt-blue glow.

**gamblers_coin** — Gambler's Coin · _"Heads you win. Tails you win bigger."_
> A gold coin spinning on its edge on a dark rock, half of it flashing heads and half tails, a burst of golden light at the moment it falls. Cobalt-blue glow.

**sharp_eye** — Sharp Eye · _"Spot the seam, split it clean."_
> A close-up of a miner's eye reflected in polished goggles, the lens showing a targeting glint on a glowing weak spot in the rock. Cobalt-blue glow.

**pocket_lodestone** — Pocket Lodestone · _"Shards just seem to follow you home."_
> A small dark lodestone in an open palm pulling a swirl of glowing ore shards toward it through the air. Cobalt-blue glow.

**assay_kit** — Assay Kit · _"Test it, weigh it, keep the good bits."_
> A wooden assay kit open on a bench — tiny brass scales, a crucible, glass vials — weighing a glowing ore sample, with a single gem on the tray. Cobalt-blue glow.

**jewelers_glass** — Jeweller's Glass · _"Mara swears by it."_
> A jeweller's magnifying glass on a brass stand over a velvet tray of rough gems, the lens filled with a bright sparkling blue gem facet. Cobalt-blue glow.

**collectors_satchel** — Collector's Satchel · _"A pocket for every kind of sparkle."_
> A leather satchel with many little pockets, each holding a different glowing gemstone, laid open on a rock. Cobalt-blue glow.

**golden_ledger** — Golden Ledger · _"The numbers always add up — upward."_
> A thick leather ledger lying open with neat columns of figures, gold leaf glowing from the pages and coins stacked beside it. Cobalt-blue glow.

**tip_jar** — Tip Jar · _"The townsfolk are generous to hard workers."_
> A glass tip jar on a wooden counter brimming with gold coins and a few ore shards, a hand-written thank-you tag tied with string. Cobalt-blue glow.

**steam_valve** — Steam Valve · _"Open it a turn. Then another."_
> A big red iron valve wheel on a brass pipe being turned open, a jet of white steam shooting out, gauges trembling. Cobalt-blue glow.

**reinforced_ram** — Reinforced Ram · _"Banded iron, double-riveted."_
> The massive iron head of a mining ram banded with thick riveted steel straps, slamming into rock with a cobalt-blue flash. Cobalt-blue glow.

**foremans_whistle** — Foreman's Whistle · _"One blast and the whole rig picks up."_
> A brass foreman's whistle on a chain mid-blast, a visible ring of sound sweeping over a row of busy mining machines in the background. Cobalt-blue glow.

**ignition_coil** — Ignition Coil · _"A spark that never quite goes out."_
> A copper ignition coil crackling with blue electric arcs between its terminals, sparks dancing in the dark. Cobalt-blue glow.

**brass_gauge** — Brass Pressure Gauge · _"Keep the needle in the green — mostly."_
> A large polished brass pressure gauge with a glass face, the needle trembling at the edge of the green zone, steam curling around the pipe. Cobalt-blue glow.

**moonstone_lamp** — Moonstone Lamp · _"Soft blue light that finds every shard."_
> A lantern with a glowing pale-blue moonstone in place of a flame, its soft blue light revealing hundreds of tiny shards glittering in the rock. Cobalt-blue glow.

**pathfinder_chalk** — Pathfinder Chalk · _"X marks the weak spot."_
> A big white chalk X drawn on a boulder, glowing blue at its centre where the rock is weakest, a stick of chalk on the ground. Cobalt-blue glow.

**deep_breath** — Deep Breath · _"In through the nose, swing through the stone."_
> A miner standing calmly with eyes closed, a pickaxe resting on one shoulder, a soft blue swirl of breath in the cold air of the cave. Cobalt-blue glow.

**thunder_mallet** — Thunder Mallet · _"The echo hits harder than the blow."_
> A heavy mallet striking stone with a crack of blue lightning, a second ghostly echo of the mallet striking a moment later. Cobalt-blue glow.

**treasure_sense** — Treasure Sense · _"A tingle in the fingertips near gold."_
> A hand hovering over a rock wall, fingertips glowing gold, faint golden outlines of hidden coins and gems shimmering inside the stone. Cobalt-blue glow.

**biscuits_blessing** — Biscuit's Blessing · _"A slow blink from the mine cat. You feel lucky."_
> A fluffy ginger mine cat sitting on a crate giving a slow blink, a gentle golden glow around her and lucky sparkles drifting down. Cobalt-blue glow.

### Common (45)

**heavy_head** — Heavy Head ✓ · _"A denser pick head."_
> A massive forged pickaxe with an oversized, ultra-dense iron head, riveted steel collar and leather-wrapped haft, its lower edge still glowing red-hot from the forge, mid-impact against a stone ledge; a burst of orange sparks and flying rock chips; molten amber cracks spreading through the rock; motion arcs above the head show its weight. Steel-grey accent light.

**overclock** — Overclock ✓ · _"Bypass the governor."_
> Interlocking brass and steel gears turning hard beside a round brass pressure gauge whose needle is pinned deep in the red zone; jets of steam venting, a red-hot glowing pipe, tiny sparks; an industrial machine heart running past its limit. Steel-grey accent light.

**quick_grip** — Quick Grip ✓ · _"Chalked hands, faster hands."_
> A pickaxe with a haft wrapped in chalk-white grip tape caught mid-swing, motion-blur after-images tracing a fast arc across the frame, speed streaks, a puff of white chalk dust hanging in the warm light; sense of speed. Steel-grey accent light.

**prospector** — Prospector ✓ · _"Nothing goes to waste."_
> A battered copper mining pan overflowing with glowing ice-blue crystal ore shards — faceted hexagonal crystals rising out of it, loose shards scattered on the ground, sparkles in the air; cool blue light from the crystals against warm amber rim light. Steel-grey accent light.

**iron_knuckles** — Iron Knuckles · _"Knuckles wrapped, ready to work."_
> A miner's leather work glove with riveted iron knuckle guards, clenched tight around a pickaxe haft, close-up; flecks of rock dust on the iron, a faint glow of heat on the rivets. Steel-grey accent light.

**whetstone** — Whetstone · _"Ten strokes a side, every morning."_
> A grey whetstone on a wooden bench with a pickaxe point being drawn across it, a fan of tiny bright sparks and a gleaming freshly honed edge; a small oil tin beside it. Steel-grey accent light.

**steel_toecaps** — Steel Toecaps · _"Plant your feet. Swing from the hips."_
> A pair of sturdy brown leather mining boots with shiny steel toecaps planted wide on a rocky floor, laces tight, pebbles scattered, a pickaxe resting against one boot. Steel-grey accent light.

**hearty_breakfast** — Hearty Breakfast · _"Eggs, beans and a mug of something hot."_
> A cosy miner's breakfast on an upturned crate — a cast-iron pan of eggs and beans, thick toast and a steaming enamel mug — lit by a warm lantern in a cave nook; steam curling up. Steel-grey accent light.

**chalk_bag** — Chalk Bag · _"Dry hands never slip."_
> A small canvas chalk bag hanging from a belt, a hand dipped in it lifting out in a puff of white chalk dust that drifts through a warm beam of lamplight. Steel-grey accent light.

**work_song** — Work Song · _"Hum it low, swing on the beat."_
> A miner's songbook open on a rock beside a lantern, faint glowing golden musical notes drifting up from its pages and floating into the dark tunnel like fireflies. Steel-grey accent light.

**lucky_pebble** — Lucky Pebble · _"Worn smooth by a hundred thumbs."_
> A single smooth, rounded river pebble with a faint glowing white streak, resting in the palm of a dusty hand; soft halo of light around it, tiny sparkles. Steel-grey accent light.

**four_leaf_moss** — Four-Leaf Moss · _"It only grows where the luck runs deep."_
> A tuft of luminous green moss growing in a crack of dark rock, one perfect four-leaf sprig glowing brighter than the rest, droplets of water catching the light. Steel-grey accent light.

**listening_cup** — Listening Cup · _"Press it to the stone. Hear where it's hollow."_
> A brass listening cup pressed against a rock wall, faint rings of sound visible as soft light ripples spreading through the stone, revealing a hollow glowing pocket behind. Steel-grey accent light.

**chalk_line** — Chalk Line · _"Snap a line, strike along it."_
> A taut chalk line snapped across a boulder, leaving a crisp straight white line on the stone with a puff of chalk dust, the line ending at a faint glowing crack; a chalk reel on the ground. Steel-grey accent light.

**tin_bell** — Tin Bell · _"Ring once, the rock rings back."_
> A small dented tin bell hanging from a wooden mine beam by a twine loop, mid-ring, with soft visible rings of sound spreading into the dark tunnel. Steel-grey accent light.

**ore_sack** — Ore Sack · _"Room for one more shard. Always."_
> A bulging burlap sack tied with rope, overflowing with glowing amber ore shards, a few shards spilling onto the rocky floor; warm light from the shards. Steel-grey accent light.

**sieve_pan** — Sieve Pan · _"Shake, swirl, and see what sparkles."_
> A round metal sieve being shaken over a wooden tub, gravel falling through while a few bright coloured raw gems stay behind on the mesh; water droplets and sparkle. Steel-grey accent light.

**copper_lantern** — Copper Lantern · _"More light, fewer shards left behind."_
> An old copper mining lantern with a glass chimney hanging on a hook, its warm flame lighting up glittering ore shards embedded in the rock wall beside it. Steel-grey accent light.

**tin_coin_box** — Tin Coin Box · _"Rattles nicely when it's full."_
> A battered tin money box with a coin slot, its lid slightly open, stuffed with gold coins that glint in lantern light; a few coins on the crate beneath. Steel-grey accent light.

**tally_board** — Tally Board · _"Count every coin, waste no shard."_
> A small slate tally board hanging on a nail, chalk tally marks counting the day's ore, a stub of chalk on a string, a little pile of coins and shards on the ledge below. Steel-grey accent light.

**coin_purse** — Coin Purse · _"Stitched tight. Nothing falls out."_
> A plump drawstring leather coin purse sitting on a rock, its neck open with gold coins peeking out, a single coin balanced on its edge catching the light. Steel-grey accent light.

**grease_can** — Grease Can · _"A dab on every joint."_
> A long-spouted oil can dripping a single golden bead of grease onto a turning machine gear, the metal gleaming, faint steam in the background. Steel-grey accent light.

**spare_bolts** — Spare Bolts · _"Tighter frame, harder hits."_
> A wooden tray of shiny hex bolts, nuts and washers next to a heavy steel machine bracket on a workbench, warm workshop lamplight glinting off the metal. Steel-grey accent light.

**oil_rag** — Oily Rag · _"Wipe it down, it runs sweeter."_
> A greasy red rag draped over a polished brass machine pipe that shines where it has just been wiped, a drip of oil, soft steam. Steel-grey accent light.

**drive_belt** — Fresh Drive Belt · _"No slipping, no squealing."_
> A new black leather drive belt looped tight around two spinning brass pulleys, motion blur on the belt, a puff of dust flying off. Steel-grey accent light.

**torque_wrench** — Torque Wrench · _"Every bolt to spec — and a quarter turn more."_
> A heavy steel wrench clamped on a big hex bolt of a riveted iron machine, a gloved hand giving it a firm turn, a small spark at the bolt head. Steel-grey accent light.

**gem_loupe** — Gem Loupe · _"Tiny lens, big finds."_
> A jeweller's brass loupe lying on dark velvet next to a tiny raw gemstone, the lens magnifying a sparkling facet with a bright highlight. Steel-grey accent light.

**magpie_feather** — Magpie Feather · _"Magpies always know where the shiny things are."_
> A single glossy black-and-white magpie feather with iridescent blue-green sheen tucked into a crack in the rock, a small gold coin and a glittering gem beside it. Steel-grey accent light.

**map_scrap** — Map Scrap · _"Half a map is still half a treasure."_
> A torn scrap of an old treasure map pinned to a rock with a pickaxe point, a dotted path leading to a hand-drawn gem symbol that glows faintly. Steel-grey accent light.

**gem_pouch** — Gem Pouch · _"Velvet-lined, never empty for long."_
> A small velvet drawstring pouch spilling raw gemstones of several colours — amber, sapphire, emerald — onto a rocky ledge, each catching a glint of light. Steel-grey accent light.

**warm_mittens** — Warm Mittens · _"Knitted by someone who cares."_
> A pair of chunky hand-knitted wool mittens in warm red and cream, drying on a wooden peg by a small glowing stove in a cave hut. Steel-grey accent light.

**cocoa_thermos** — Thermos of Cocoa · _"Still warm three layers down."_
> A dented metal thermos with its cup lid full of steaming hot cocoa, sitting on a rock ledge in a dark mine tunnel, curls of steam glowing in lantern light. Steel-grey accent light.

**cat_whisker** — Cat Whisker · _"Biscuit left it on the bench. Surely it's lucky."_
> A single long white cat whisker lying on a wooden workbench beside a small sleeping ginger cat's paw, a soft magical sparkle along the whisker. Steel-grey accent light.

**tin_whistle** — Tin Whistle · _"One sharp note and the stone answers."_
> A small tin whistle on a cord lying on a rock, a visible ring of sound and a few drifting sparkles coming from its mouthpiece. Steel-grey accent light.

**sturdy_boots** — Sturdy Boots · _"Good boots, long shifts."_
> Well-worn hobnailed leather mining boots standing on a rocky path, laces tied, dust on the toes, a trail of footprints leading back into the tunnel. Steel-grey accent light.

**pocket_compass** — Pocket Compass · _"The needle dips toward the weak seams."_
> An open brass pocket compass in a dusty hand, its needle glowing and pointing toward a faintly glowing crack in the rock wall. Steel-grey accent light.

**dented_hard_hat** — Dented Hard Hat · _"Every dent is a story."_
> A well-loved dented yellow hard hat with a small headlamp, scratched and chipped, resting on a stack of ore crates; a warm beam from the lamp. Steel-grey accent light.

**rope_coil** — Rope Coil · _"Tie it down, haul it up, keep it moving."_
> A neat coil of thick hemp rope looped over an iron hook on a wooden beam, a pulley block beside it, dust motes drifting in the light. Steel-grey accent light.

**candle_stub** — Candle Stub · _"A little light goes a long way."_
> A short stub of a candle in a tin holder stuck to a rock ledge, its small flame lighting up glittering ore shards in the wall around it. Steel-grey accent light.

**lunch_tin** — Miner's Lunch Tin · _"Pasty on the left, pie on the right."_
> An open round miner's lunch tin with a golden pasty and a slice of pie inside, sitting on a crate next to an enamel mug, warm lantern light. Steel-grey accent light.

**glowworm_jar** — Glowworm Jar · _"Borrowed from the ceiling. They don't mind."_
> A glass jar with a cork lid full of softly glowing blue-green glowworms, its light spilling over a little heap of ore shards on a rock. Steel-grey accent light.

**flint_striker** — Flint Striker · _"Strike it right and sparks fly."_
> A piece of flint struck against a steel striker, a big shower of bright orange sparks flying across a dark rock face. Steel-grey accent light.

**ore_bucket** — Ore Bucket · _"Fill it up, tip it out, do it again."_
> A dented iron ore bucket on a rope tipping over, pouring glowing ore and gold flecks into a wooden cart. Steel-grey accent light.

**bent_nail** — Bent Horseshoe Nail · _"Found it in the dark. Kept it for luck."_
> A bent old horseshoe nail lying in a palm, rusty iron with one shining spot, a soft lucky glow and tiny sparkles. Steel-grey accent light.

**dowsing_twig** — Dowsing Twig · _"It twitches over the good stuff."_
> A forked hazel dowsing twig held in two hands, its tip bending down sharply toward a glowing vein in the rocky floor. Steel-grey accent light.

### Card back

> A circular riveted iron vault door seen straight on, perfectly symmetrical and centred, with a spoked wheel handle and an amber-glowing gem in the hub, brushed dark iron plate with a subtle diamond lattice engraving, amber inlay lines, ornate corner filigree, warm amber glow; no text.
