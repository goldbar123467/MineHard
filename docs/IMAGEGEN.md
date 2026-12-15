# Image generation — everything the game can use (placeholders until you add them)

Every picture below is **optional**: the game draws a placeholder (gradient + silhouette + initials) until a file
with the exact name exists. Drop files in, reload — no code changes. `.png`, `.webp` or `.jpg` all work
(`.webp` keeps the build small). Card art keeps its own guide: `assets/cards/PROMPTS.md`.

| Folder | What | Size | Count |
|---|---|---|---|
| `assets/ui/` | title key art + logo | 1920×1080 / 1600×600 transparent | 2 |
| `assets/portraits/` | Foreman Larry, 19 crew, 6 contract clients | 768×768 square | 26 |
| `assets/banners/` | Hiring Hall capsule banners | 1600×640 (5:2) | 6 |
| `assets/tutorial/` | How-to-Play / quest chapter illustrations | 1280×720 (16:9) | 14 |

## Shared style (paste in front of every prompt)

> Cozy painterly fantasy illustration, a warm underground mining world of lantern light, timber beams, brass
> machines and glittering crystals in rough stone caverns; soft amber light with teal and violet crystal accents,
> gentle film grain, storybook warmth like a cozy farming-sim key art, rich detail, no text, no letters, no logo,
> no watermark, no border.

Rarity accents (crew portraits, banners): **common** steel grey `#a9b4bf`, **rare** cobalt blue `#3fa7ff`,
**epic** violet `#c061ff`, **legendary** molten gold `#ffb52e` — as a rim light / background glow.

---

## assets/ui/

**title_keyart** — 1920×1080. The title screen background (the menu sits on the left third, keep it calmer there).
> Wide establishing shot of a vast cozy mine cavern at night: a giant glowing boulder streaked with ore veins in the
> centre, a chest of gold half-buried at its foot, lantern-lit timber scaffolds, brass piston machines on stone pads,
> a minecart rolling on a curving track into a warm tunnel, distant lights of a little underground town with
> chimneys, floating dust motes and fireflies, crystals glowing teal and violet in the walls; left third darker and
> simpler for a menu; inviting, magical, safe.

**logo** — 1600×600, **transparent background** (PNG). Shown over the key art.
> Game logo lettering "BEDROCK VAULT" in chunky carved stone letters with riveted brass edges and warm lantern glow,
> a small pickaxe crossing the V, a few crystal shards and sparks around it, slight 3D bevel, centred, transparent
> background. (This one SHOULD contain the text "BEDROCK VAULT".)

---

## assets/portraits/  (768×768, bust portrait, character looking slightly toward the viewer, soft background)

Framing for all portraits: head and shoulders, face in the upper-middle, simple blurred cavern background in the
character's rarity colour, friendly expressive face, chunky stylized proportions (think cozy animated film).

**pip** — Foreman Larry, the tutorial mentor (shows in every tutorial dialogue).
> A cheerful stout gnome-like foreman with a bushy ginger beard braided with brass beads, round spectacles pushed up
> on a dented yellow hard hat with a small lantern, tool belt with a folded map and a pencil behind the ear, holding a
> clipboard, warm encouraging grin; amber lantern light.

### Crew (Hiring Hall pulls) — role + rarity in brackets

**dusty_bram** (Miner, common) — A dusty young miner with a soot-smudged face and a too-big helmet, cheerful gap-toothed smile, pickaxe over the shoulder.
**tilly_twocarts** (Hauler, common) — A freckled hauler girl with two braids and work gloves, pushing a little minecart, determined grin.
**fen_chipper** (Gem Cutter, common) — A thin gem cutter with a jeweler's loupe on a headband, holding a small rough quartz and a chisel, focused squint.
**mossy_pell** (Clerk, common) — A plump mossy-bearded clerk with an abacus and ink-stained fingers, small round glasses, friendly.
**old_grub** (Guard, common) — A grizzled old guard with an eyepatch and an enormous shovel used as a weapon, patched leather armor, gruff smile.
**rocco_steelarm** (Miner, rare) — A muscular miner with a riveted steel prosthetic arm ending in a drill bit, confident smirk, cobalt glow.
**wren_railwright** (Hauler, rare) — A wiry railway engineer with goggles, a wrench, and grease on her cheek, a coil of rail spikes on her belt, cobalt glow.
**opal_finch** (Gem Cutter, rare) — A calm gem cutter with silver hair in a bun, holding a glowing blue cut gem up to the light, cobalt glow.
**ledger_lou** (Clerk, rare) — A sharp-dressed clerk with a waistcoat, quill pen behind the ear and a thick ledger book, sly wink, cobalt glow.
**brick_hartley** (Guard, rare) — A huge friendly bruiser in a rivet-studded apron holding a sledgehammer, scar on the chin, cobalt glow.
**magda_deepdelver** (Miner, epic) — A legendary old miner woman with a white braid, a crystal-tipped pickaxe and a hard hat covered in badges, violet glow.
**cogsworth** (Hauler, epic) — A dapper steam-train captain with a brass mechanical eye, captain's hat and a whistle, violet glow and puffs of steam.
**sable_glint** (Gem Cutter, epic) — A mysterious elegant gem cutter in a dark velvet coat with gem-studded gloves, a star-shaped gem floating above her palm, violet glow.
**marigold_coin** (Clerk, epic) — A shrewd merchant with marigold-orange hair, a monocle and a coin flipping above her fingers, violet glow.
**ironheart_ida** (Miner, legendary) — A towering heroic miner in polished iron plate with a glowing furnace-heart in her chest, a giant golden pickaxe, molten gold glow.
**lantern_twins** (Hauler, legendary) — Two cheerful twin haulers back-to-back, one holding a big lantern, one singing, in a golden minecart, molten gold glow and fireflies.
**saffron_star** (Gem Cutter, legendary) — A radiant master gem cutter with saffron robes and a sunstone gem glowing like a small sun in her hands, molten gold glow.
**duke_copperpot** (Clerk, legendary) — A jolly rotund nobleman merchant in a copper-buttoned velvet coat with a top hat full of coins, gold glow.
**grimsby** (Guard, legendary) — A stoic armored veteran with a cracked ancient helm, a lantern-shield and scars, unbroken calm eyes, molten gold glow.

### Contract clients (Company Office)

**mayor_bellwether** — A kindly round mayor with a lamp-shaped chain of office, mutton-chop whiskers and a top hat.
**hilda_smith** — A burly blacksmith woman with soot-streaked arms, leather apron and a glowing horseshoe in tongs.
**quartermaster** — A strict guild quartermaster in a crisp military coat with a clipboard and a monster-tooth necklace.
**lady_vex** — An elegant aristocrat collector in a violet gown with a jeweled lorgnette, refined and a little smug.
**baron_ashcombe** — A railway baron with a coal-dusted waistcoat, pocket watch and big grey moustache, beaming.
**mara** — A dwarf jeweler with a loupe, a cozy apron full of tools and a warm smile (the Gem Market jeweler).

---

## assets/banners/  (1600×640 wide; the left 40% stays darker for text)

**standard** — Standard Capsules banner.
> A cozy brass gachapon capsule machine in a lantern-lit hall, colorful capsules tumbling out (grey, blue, violet,
> gold), silhouettes of a mixed mining crew cheering in the background, confetti sparks; left side dark and plain.

**featured_ironheart_ida**, **featured_lantern_twins**, **featured_saffron_star**, **featured_duke_copperpot**,
**featured_grimsby** — Featured banner for each legendary crew member (the daily rate-up).
> [Character description from the portrait list] striking a heroic pose on the right side of the banner, golden
> capsule cracking open with a burst of light behind them, gold sparkles; left 40% dark and plain for text.

---

## assets/tutorial/  (1280×720; shown at the top of each How-to-Play chapter and in the quest log)

| File | Scene |
|---|---|
| **welcome** | Foreman Larry waving the player into a warm mine cavern, a giant ore boulder behind him. |
| **mining** | A pickaxe striking a glowing ore boulder, cracks spreading, ore shards bursting out. |
| **cards** | An open vault chest with three glowing cards floating out of it in a fan. |
| **forge** | A roaring forge with an anvil and a card glowing on it, sparks flying. |
| **machines** | A brass piston hammer on a glowing stone pad pounding a boulder, steam puffing. |
| **tunnels** | Three lantern-lit tunnel mouths in a cave wall with hanging signs. |
| **deep** | A brave miner with a sword facing crawling crystal beetles in a red-lit cavern arena. |
| **gems** | A polishing wheel throwing sparks as a rough gem becomes a sparkling cut gem. |
| **undertown** | An underground town square with lamp posts, little buildings and a station platform. |
| **rails** | Hands laying a curved minecart rail on a grid of stone, a cart waiting nearby. |
| **ore_market** | An ore depot with bins of colored ore and a chalkboard of prices with arrows up and down. |
| **contracts** | A cork notice board covered in contract papers with wax seals, a lantern beside it. |
| **crew** | A cozy bunkhouse with a mixed crew relaxing — miner, hauler, gem cutter, clerk, guard. |
| **capsules** | A gachapon capsule cracking open with golden light, a crew card flying out. |
