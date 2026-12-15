// BEDROCK VAULT — title screen content: save summary, tips, Undertown Gazette news lines, small inline icons.
// OWNER: title agent. Everything reads ctx.state / ctx.data defensively (other modules may not exist yet).

export const VERSION = 'v0.7 beta · 100 Cards';
/** The title's "What's New" page: [section, [[key-or-glyph, title, line]]] */
export const WHATS_NEW = [
  ['100 cards, one at a time', [
    ['🂠', 'A hundred cards to find', '45 common, 30 rare, 20 epic and 5 legendary — new ones for damage, speed, crits, weak spots, echoes, shards, gold, machines and gems. Tab shows how many you\'ve found.'],
    ['◈', 'One card per chest', 'Every vault chest holds a single card, so each one counts. Chests lean toward cards you don\'t have yet.'],
    ['◇', 'Gem cards', 'Some cards make your hits knock loose raw gems, or tuck extra gems into every chest.'],
    ['⛏', 'Click once to mine', 'Click the rock once and you keep mining while you stay next to it — walk away to stop.'],
    ['⛰', 'A fair start', 'Until your first machine is on a pad, no rock (except a Crystal Core) has more than 3,000 HP.'],
  ]],
  ['Beta: start with nothing, build it all', [
    ['B', 'Larry\'s Build Board', 'Every station starts as stakes in the ground. Pay in shards and gold and Larry\'s crew builds it — one at a time, even while you\'re away.'],
    ['⏳', 'A longer, cozier dig', 'Rocks are much tougher now: the first Crystal Core is an hour or so of mining, building and planning.'],
    ['🔗', 'Machine neighbours', 'Machines on pads next to each other help out: Drill → Crusher, Crusher → Sifter, Laser → Piston… Resonators and Cranes only reach their neighbours, twice as strongly. Glowing lines show the links.'],
    ['⚠', 'What\'s holding you back', 'The Build Board lists what\'s slowing you down — a full Mine Lift, idle machines, dusty air, full pads.'],
    ['Ⅲ', 'Station levels', 'Raise the Sell Counter, Forge, Workshop, Ore Lift, Polishing Works and Gem Market to level 2 and 3.'],
    ['★', 'Miner Rank', 'Everything you do earns rank XP. Each rank adds a little to shards and card gold — and your rank is yours for good.'],
    ['✦', 'New Vein', 'Broke a Crystal Core? Start a fresh vein: new rocks, machines and cards start over, but you keep what you built and earn Vein Stars (+10% each, for good).'],
    ['☕', 'A calmer screen', 'Fewer pop-ups, no empty card slots, the day clock and lift meter only when they matter, and key hints that step aside.'],
  ]],
  ['One Workshop for every machine', [
    ['⚙', 'The Machine Workshop does it all', 'Buy, level and tier-up machines in one place (K, or M for the overview). Every machine of a type shares one level, 1–50.'],
    ['★', 'Tier-ups', 'Every 10th level costs gold + gems: the machines get rebuilt (more damage, faster, new parts) and you pick a perk — Power, Tempo or Yield. Level 50 is Mastery.'],
    ['⚙', 'Machine Parts', 'Cards with a machine effect (Overclock, Grease Can, Steam Valve, Thunder Core…) slot into a machine type from Lv 10 — their machine effect only works there.'],
    ['👉', 'Larry shows you every step', 'A "Do this now" banner, a glowing button to press and Larry nudging you along — the tour won\'t let you get lost.'],
    ['🆕', 'Fresh start', 'The beta starts everyone with a new vault (older saves can\'t be loaded).'],
  ]],
  ['Take it with you', [
    ['🎣', 'Glimmer Pond', 'A glowing fishing hole by the west wall: cast, wait for the plunge, reel carefully. Six catches to collect.'],
    ['💾', 'Save File', 'Download your vault, email it to yourself or copy a save code — then load it on another computer (school Chromebooks too).'],
    ['☺', 'Undertown townsfolk', 'Mabel the baker sells warm buns, Old Tobias lights the lamps, and two kids play tag round the fountain.'],
    ['✦', 'Pickaxe charms', 'Five little trinkets that swing under your pick head, each with a small perk. Workshop → Your Pickaxe.'],
  ]],
  ['Machines', [
    ['⊍', 'Lodestone Crane', 'A slewing electromagnet crane: it and its neighbours send more ore up the lift.'],
    ['✸', 'Blast Rig', 'A cart of dynamite with a plunger detonator — one huge BOOM every few seconds.'],
    ['⚒', 'Rock Crusher · Gem Sifter · Sonic Resonator', 'Triple ore, raw gems from the rubble, a hum that boosts its neighbours.'],
    ['K', 'Machine Workshop', 'Buy, level and tier up every machine — and your pickaxe. Golden masteries.'],
    ['⬡', 'Build sites', 'Four more pads around the rock (8 in all) as you dig deeper.'],
    ['🔧', 'Percussive maintenance', 'Whack a working machine with your pickaxe: +50% speed for a while.'],
    ['⏱', 'Earnings while away', 'Machines keep working (at half speed) while you’re gone — up to 8 hours.'],
  ]],
  ['The mine', [
    ['⛏', 'Click once to mine', 'Click the rock once and you keep mining while you stay next to it — walk away to stop.'],
    ['F', 'Auto-swing', 'Keeps swinging while you aim at the rock — no need to hold the mouse.'],
    ['V', 'Inspect your pickaxe', 'Five new forged pickaxes, rebuilt in Blender. Turn them over and admire them.'],
    ['✦', 'Rich seams', 'A glowing gold crack opens on the rock now and then — hit it fast.'],
    ['🐈', 'Biscuit, the mine cat', 'Naps by the Forge. Pet her for a purr and +10% shards — and buy her a little hat.'],
    ['⇡', 'Mine Lift elevator', 'Watch your machines’ ore ride up in buckets.'],
    ['🌀', 'Mine Services', 'Ventilation fans clear the dust; festoon lights find more shards; an Ore Railway of little carts round the rock.'],
    ['✧', 'Cave life', 'Glowworm colonies on the ceiling, bats, and a winter tree with a daily gift.'],
    ['⛲', 'Mine Decor', 'Bunting, a bench, glowshrooms, lamp posts, crystals and a fountain — each adds a little coziness.'],
  ]],
  ['Everything else', [
    ['L', 'Mining Journal', '26 milestones that each pay a little reward.'],
    ['P', 'Photo mode', 'Hide the HUD and your pickaxe for screenshots.'],
    ['☀', 'Undertown’s day', 'Dawn, noon, golden hour, dusk and a lamp-lit night shift.'],
    ['⚙', 'Polishing Works', 'A grand gem tumbler, a runner rug and displays.'],
    ['📖', 'Chapter 6', 'Foreman Larry’s Master Mechanic chapter walks you through it all.'],
  ]],
];

export const TIPS = [
  'Polished gems sell for about 3.5× more than raw ones.',
  'Press B in Undertown to lay minecart track between buildings.',
  'Hit the glowing gold weak spots for big bonus damage.',
  'Machines keep mining while you shop, polish and explore.',
  'Three cards of one rarity fuse into one card of the next rarity.',
  'Ore prices drift through the day. Sell when they are high.',
  'Press H any time for the full How to Play guide.',
  'Rarer rocks hold richer chests: more gold, more shards, better cards.',
  'Miners in the Bunkhouse boost the machine on their pad.',
  'Contracts at the Company Office pay gold, reputation and Crew Tickets.',
  'You can leave The Deep any time through the tunnel behind you.',
  'Press G to see your pickaxes and weapons.',
  'Cracked ore veins sometimes hold raw gems. Keep an eye out for the sparkle.',
  'A haul cart on a good route earns while you sleep. Well, while you mine.',
];

const FRESH_NEWS = [
  'The old Bedrock Vault reopens. New digger wanted, no experience needed.',
  'Undertown lamps relit for the season. The bakery smells wonderful.',
  'Foreman Larry: “Bring your own pickaxe. Or don’t, we have a spare.”',
  'Gem prices steady at the Market. Mara the Jeweler is buying.',
  'Mayor Bellwether promises brighter streetlamps by spring.',
  'Rail Shed restocks track. Lay it in Undertown with B.',
];

/** Sum of a { id: n } map. */
const total = (m) => Object.values(m || {}).reduce((a, n) => a + (Number(n) || 0), 0);

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m) return `${m}m`;
  return `${s}s`;
}
const int = (n) => Math.floor(Number(n) || 0).toLocaleString('en-US');

/** Does this save hold real progress? (A save is written even if you only looked at the title.) */
export function hasProgress(state) {
  const st = state?.stats || {};
  return (st.playTime || 0) > 20 || (st.layersBroken || 0) > 0 || (state?.gold || 0) > 0 || (state?.cards?.length || 0) > 0 || (st.swings || 0) > 5;
}

/** Everything the save card shows. */
export function saveSummary(ctx) {
  const s = ctx.state || {};
  const D = ctx.data || {};
  let rock = { name: 'The Giant Rock', rarity: 'Common', color: '#c9bca9', layer: 1, layers: 4, tier: 1, broken: false, core: false };
  try {
    const L = D.layerDef(s.rock.tier, s.rock.layer);
    rock = {
      name: L.displayName || L.name, rarity: L.rarityName || '', color: L.rarityColor || '#c9bca9',
      layer: (s.rock.layer || 0) + 1, layers: D.LAYERS?.length || 4, tier: s.rock.tier || 1,
      broken: s.rock.phase === 'broken', core: !!L.isCore,
    };
  } catch { /* defaults */ }
  let repTitle = '';
  try { const lv = D.repLevel?.(s.business?.rep || 0) || 1; repTitle = D.REPUTATION?.titles?.[lv - 1] || ''; } catch { /* optional */ }
  return {
    day: s.day?.n || 1,
    rock,
    gold: s.gold || 0,
    shards: Math.floor(s.shards || 0),
    gems: total(s.gems?.raw) + total(s.gems?.polished),
    crew: s.crew?.members?.length || 0,
    deep: s.arena?.bestRound || 0,
    time: s.stats?.playTime || 0,
    tickets: s.tickets || 0,
    machines: s.machines?.length || 0,
    repTitle,
  };
}

/** A few Undertown Gazette lines about this save (or flavour lines for a brand-new vault). */
export function newsLines(ctx, fresh) {
  if (fresh) return FRESH_NEWS.slice();
  const s = ctx.state || {};
  const D = ctx.data || {};
  const day = s.day?.n || 1;
  const out = [];
  const ORES = D.ORES || {};
  // ore prices: the business module's live prices, else the saved trend
  let movers = [];
  try {
    const prices = ctx.business?.prices?.();
    if (prices && typeof prices === 'object') {
      movers = Object.keys(prices).filter((id) => ORES[id]?.base).map((id) => ({ id, k: prices[id] / ORES[id].base }));
    } else if (s.oreMarket?.trend && typeof s.oreMarket.trend === 'object') {
      movers = Object.keys(s.oreMarket.trend).filter((id) => ORES[id]).map((id) => ({ id, k: Number(s.oreMarket.trend[id]) || 1 }));
    }
  } catch { movers = []; }
  movers = movers.filter((m) => Number.isFinite(m.k)).sort((a, b) => b.k - a.k);
  const up = movers[0], down = movers[movers.length - 1];
  if (up && up.k > 1.06) out.push(`${ORES[up.id].name.replace(/ Ore$/, '')} prices up ${Math.round((up.k - 1) * 100)}% at the Depot today`);
  if (down && down !== up && down.k < 0.94) out.push(`${ORES[down.id].name.replace(/ Ore$/, '')} is cheap today, down ${Math.round((1 - down.k) * 100)}%`);
  const ev = s.oreMarket?.event;
  if (ev && typeof ev.text === 'string' && ev.text.length < 120) out.push(ev.text);
  if (s.rock?.phase === 'broken') out.push('A vault chest is waiting at the foot of the rock!');
  if ((s.polish?.bays || []).some((b) => b && b.left != null && b.left <= 0)) out.push('A freshly polished gem is ready at the Polishing Works');
  const crew = s.crew?.members?.length || 0;
  if (crew) out.push(`Your crew of ${crew} is waiting for the morning whistle`);
  else out.push('The Hiring Hall is taking applications. Ask about Crew Capsules!');
  try {
    const f = D.featuredCrew?.(s.seed, day);
    const name = f && D.CREW?.[f.legendary]?.name;
    if (name) out.push(`Featured at the Hiring Hall today: ${name}`);
  } catch { /* optional */ }
  const open = (s.business?.contracts || []).length;
  if (open) out.push(`${open} contract${open > 1 ? 's' : ''} open on the Company Office board`);
  if ((s.tickets || 0) > 0) out.push(`You have ${s.tickets} Crew Ticket${s.tickets > 1 ? 's' : ''} to spend`);
  if ((s.arena?.bestRound || 0) > 0) out.push(`Guild record: you reached round ${s.arena.bestRound} in The Deep`);
  if ((s.machines?.length || 0) > 0) out.push(`${s.machines.length} machine${s.machines.length > 1 ? 's' : ''} humming away on the pads`);
  if (out.length < 3) out.push('Undertown lamps are lit. The kettle is on.');
  return out.map((t) => `Day ${day} · ${t}`);
}

// ---------------------------------------------------------------- inline icons (24×24, currentColor unless noted)
const svg = (body, cls = '') => `<svg class="bvt-ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
export const ICONS = {
  disk: svg('<path d="M4 4h12.5L20 7.5V20H4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M8 4v5h7V4M7.5 20v-6h9v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
  play: svg('<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>'),
  spark: svg('<path d="M12 2.5l2.3 6.6 6.7 2.4-6.7 2.4L12 20.5l-2.3-6.6L3 11.5l6.7-2.4z" fill="currentColor"/>'),
  book: svg('<path d="M3.5 5.5c2.8-1.4 5.6-1.4 8.5.4v14c-2.9-1.8-5.7-1.8-8.5-.4zM20.5 5.5c-2.8-1.4-5.6-1.4-8.5.4v14c2.9-1.8 5.7-1.8 8.5-.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.2" fill="currentColor"/><circle cx="12" cy="12" r="7.4" fill="none" stroke="currentColor" stroke-width="3.4" stroke-dasharray="2.9 2.9"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
  heart: svg('<path d="M12 20.5s-8-5.2-8-10.6A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8 2.6c0 5.4-8 10.6-8 10.6z" fill="currentColor"/>'),
  back: svg('<path d="M14.5 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'),
  coin: svg('<circle cx="12" cy="12" r="9" fill="#ffd25e"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#b07a1c" stroke-width="1.6"/><path d="M10 9.5h4M10 14.5h4" stroke="#b07a1c" stroke-width="1.6" stroke-linecap="round"/>'),
  shard: svg('<path d="M12 2l6.5 8.5L12 22 5.5 10.5z" fill="#7fd4ff"/><path d="M12 2l2 8.5L12 22z" fill="#d6f3ff" opacity=".7"/>'),
  gem: svg('<path d="M7 4h10l4.5 6L12 21 2.5 10z" fill="#c061ff"/><path d="M2.5 10h19M7 4l5 6 5-6M12 10v11" stroke="#f0d6ff" stroke-width="1.1" fill="none" opacity=".75"/>'),
  crew: svg('<circle cx="12" cy="7.5" r="4" fill="#ffb347"/><path d="M4 21c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5z" fill="#ffb347"/><path d="M7.6 6.2h8.8" stroke="#6a3c10" stroke-width="1.8"/>'),
  deep: svg('<path d="M12 2.5l8 3v6c0 4.9-3.4 8.7-8 10.5C7.4 20.2 4 16.4 4 11.5v-6z" fill="#ff6b5a"/><path d="M8.5 9.5l7 5M15.5 9.5l-7 5" stroke="#3a0f0a" stroke-width="2" stroke-linecap="round"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.6" fill="none" stroke="#a89c8d" stroke-width="2.2"/><path d="M12 7v5.2l3.4 2" stroke="#efe6da" stroke-width="2.2" fill="none" stroke-linecap="round"/>'),
  sun: svg('<circle cx="12" cy="12" r="4.4" fill="#ffd25e"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="#ffd25e" stroke-width="2" stroke-linecap="round"/>'),
  ticket: svg('<path d="M3 7.5h18v3a1.6 1.6 0 0 0 0 3v3H3v-3a1.6 1.6 0 0 0 0-3z" fill="#6ee39a"/><path d="M14.5 7.5v9" stroke="#1e5a36" stroke-width="1.4" stroke-dasharray="1.6 1.4"/>'),
  pick: svg('<path d="M4 20L14.5 9.5" stroke="#c98a4a" stroke-width="2.8" stroke-linecap="round"/><path d="M8.5 4.5c4.5-1.6 8.6-.6 11 3.6-3.2-1.7-6.4-2-9.4-.6z" fill="#dfe6ee"/>'),
};
