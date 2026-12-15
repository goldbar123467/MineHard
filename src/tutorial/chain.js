// BEDROCK VAULT — Foreman Larry's quest chain: every system in the game, chapter by chapter. OWNER: tutorial agent.
//
// CHAPTERS = [{ id, n, title, art, blurb, intro: [lines], outro, reward, steps: [step] }]
// step = {
//   id            unique; also the tracker key (Ch1 keeps the classic keys tests/playtest.mjs checks: mine, chest, equip,
//                 upgrade, sell, buy, place, layer2 · later chapters are exploring rooms → keys start with 'visit-')
//   text, hint    tracker title + help (hint may be a function (ctx) → string)
//   target(ctx)   → { zone, x, y, z, label } | null  — the waypoint (the engine routes through tunnels to other zones)
//   check(ctx)    state predicate: true → the step is done (also checked when the step becomes current)
//   on            { eventName: true | (payload, ctx) → bool }  — event predicates; a match before the step is current is
//                 remembered (state.tutorial.early) and completes it the moment it comes up
//   near          { zone, at(ctx) → {x,z}, r }  — standing this close counts as done (visiting a building)
//   reward        { gold, shards, tickets }
//   say           Larry's lines when the step comes up · praise: his line when it is done
//   spot          { panel: RegExp, sel: (ctx) → [css selectors], text }  — UI spotlight inside that panel
//   show(ctx)     what "Show me" does (open a panel …); default: pulse the waypoint
// }
// Rewards are small and never gold before the first chest is collected (the playtest checks the first chest's gold).

import {
  LAYOUT, TUNNELS, ZONES, TOWN, MACHINES, RAILS, GACHA, POLISH, GEMS, DAY, tunnelPos, STATION_BY_ID,
} from '../core/data.js';

// ------------------------------------------------------------------------------------------------ positions
export const TUNNEL_WHERE = { undertown: 'right behind the spawn', arena: 'behind the rock', factory: 'past the Forge', market: 'past the Sell Counter' };

export function tunnelTarget(zone) {
  const t = TUNNELS.find((x) => x.to === zone);
  if (!t) return null;
  const p = tunnelPos(t);
  const r = Math.hypot(p.x, p.z) || 1;
  const k = (r - 0.6) / r;
  return { zone: 'mine', x: p.x * k, y: 3.1, z: p.z * k, label: `${t.label} tunnel`, tunnel: zone };
}
export function exitTarget(zone) {
  const Z = ZONES[zone];
  if (!Z?.exit) return null;
  return { zone, x: Z.exit.x, y: 2.6, z: Z.exit.z - 0.4, label: 'Tunnel to the mine', exit: true };
}
const mine = (x, y, z, label) => ({ zone: 'mine', x, y, z, label });

// ---- beta: "build the X" steps (Larry's Build Board, src/world/buildBoard.js)
const fmtLeft = (s) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60); return m ? `${m}:${String(s % 60).padStart(2, '0')}` : `${s}s`; };
function siteTarget(sid) {
  const st = STATION_BY_ID[sid]?.site || {};
  if (st.layout && LAYOUT[st.layout]) return mine(LAYOUT[st.layout].x, 2.6, LAYOUT[st.layout].z, `${STATION_BY_ID[sid].name} (building)`);
  if (st.tunnel) { const t = TUNNELS.find((x) => x.id === st.tunnel); if (t) { const p = tunnelPos(t); return mine(p.x * 0.86, 2.6, p.z * 0.86, `${STATION_BY_ID[sid].name} (clearing)`); } }
  if (st.x != null) return mine(st.x, 2.6, st.z, `${STATION_BY_ID[sid].name} (building)`);
  return null;
}
const boardTarget = () => mine(LAYOUT.buildBoard.x, 2.6, LAYOUT.buildBoard.z, 'Larry\'s Build Board');
function buildStep(sid, { say, praise, reward = { shards: 20 } } = {}) {
  const def = STATION_BY_ID[sid];
  return {
    id: `build-${sid}`, text: `Build the ${def.name}`, icon: '🔨',
    hint: `Larry's Build Board is by the path from the spawn. ${def.blurb}`,
    how: (ctx) => {
      const S = ctx.stations;
      if (!S) return '';
      if (S.status(sid) === 'building') return `Larry's crew is building it — ${fmtLeft(S.building()?.left || 0)} left. Keep mining while you wait!`;
      const miss = S.missing(sid);
      if (miss.length) return `${miss[0]} — then come back to the Build Board`;
      const c = S.canBuild(sid);
      if (!c.ok) return `${c.reason} — keep mining, then press Build`;
      return ctx.ui.currentPanel?.()?.id === 'buildboard' ? `Press Build on the ${def.name}` : 'Walk to Larry\'s Build Board (by the path) and press E';
    },
    target: (ctx) => (ctx.stations?.status(sid) === 'building' ? siteTarget(sid) : boardTarget()),
    check: (ctx) => !!ctx.stations?.isBuilt?.(sid),
    on: { 'station:built': (p) => p?.id === sid },
    reward,
    say: [say || `Next we need a ${def.name}. Go to my Build Board — by the path from the spawn — and commission it. My crew does the rest.`],
    praise: praise || `There she stands — the ${def.name}!`,
    spot: { panel: /^buildboard$/, sel: () => [`[data-test="build-${sid}"]:not(:disabled)`], text: `Build the ${def.name}` },
    show: (ctx) => ctx.stations?.open?.(sid),
  };
}

/** A building's door in Undertown (world): the undertown module's when it exists, else computed from TOWN. */
export function townFront(ctx, id) {
  try {
    const f = ctx.undertown?.building?.(id)?.front;
    if (f && Number.isFinite(f.x)) return { x: f.x, z: f.z };
  } catch { /* fall back */ }
  const b = TOWN.buildings[id];
  if (!b) return null;
  const C = ZONES.undertown.center;
  const d = b.size.d / 2 + 0.9;
  return { x: C.x + b.pos.x + Math.sin(b.facing) * d, z: C.z + b.pos.z + Math.cos(b.facing) * d };
}
/** A station platform's cell centre (world). */
export function townStation(ctx, id) {
  try {
    const s = ctx.undertown?.stationWorld?.(id);
    if (s && Number.isFinite(s.x)) return { x: s.x, z: s.z };
  } catch { /* fall back */ }
  const C = ZONES.undertown.center;
  const st = TOWN.buildings[id]?.station || TOWN.stations[id];
  return st ? { x: C.x + st.x, z: C.z + st.z } : null;
}
const town = (ctx, id, y = 4.2) => { const p = townFront(ctx, id); return p ? { zone: 'undertown', x: p.x, y, z: p.z, label: TOWN.buildings[id]?.name || id } : null; };
const station = (ctx, id, label) => { const p = townStation(ctx, id); return p ? { zone: 'undertown', x: p.x, y: 2.2, z: p.z, label: label || `${TOWN.buildings[id]?.name || id} platform` } : null; };
const roomAnchor = (ctx, zone, name, label, y = 2.4) => {
  let p = null;
  try { p = ctx.rooms?.anchor?.(zone, name) || null; } catch { p = null; }
  if (!p) { const Z = ZONES[zone]; p = { x: Z.center.x, z: Z.center.z }; }
  return { zone, x: p.x, y, z: p.z, label };
};

const sum = (o) => Object.values(o || {}).reduce((a, n) => a + (n || 0), 0);
const visited = (ctx, id) => !!ctx.state.flags?.visited?.[id];

// ------------------------------------------------------------------------------------------------ the chain
export const CHAPTERS = [
  // ============================================================================================ 1 · the rock
  {
    id: 'mining', n: 1, title: 'The Rock', art: 'mining', icon: '⛏',
    blurb: 'Mining, chests, cards, the Forge, the Sell Counter and your first machine — the heart of the vault.',
    intro: ['Oi! You must be the new digger. I\'m Foreman Larry — I run this pit, and today I\'m showing you the ropes.'],
    outro: 'That\'s the whole core loop! Mine, loot, build, sell, level up. Next: getting the most out of your machines.',
    reward: { gold: 50, tickets: 1 },
    steps: [
      {
        id: 'mine', text: 'Break the giant rock', icon: '⛏',
        hint: 'Aim at the rock and click (or hold) to swing — or press F for auto-swing. Every hit mines ore shards.',
        how: 'Walk up to the rock and click it once — you keep mining while you stay next to it',
        target: (ctx) => { const r = ctx.rock?.getRadius?.() ?? 5; return mine(0, Math.min(8.6, r * 1.35 + 1.2), 0, 'The rock'); },
        check: (ctx) => ctx.state.stats.layersBroken >= 1 || ctx.state.rock.phase !== 'intact',
        on: { 'rock:break': true },
        reward: { shards: 15 },
        say: ['See that big boulder? Walk up close and click it once — you\'ll keep swinging for as long as you stay next to it.', 'The glowing lines are ore veins. Each one that cracks off might spit out a raw gem!'],
        praise: 'Crack! Listen to that. Lovely swinging.',
      },
      {
        id: 'chest', text: 'Open the vault chest', icon: '◈',
        hint: 'Walk into the split rock and press E on the chest.',
        how: 'Walk to the chest in the split rock and press E',
        target: () => mine(LAYOUT.chestPos.x, 1.6, LAYOUT.chestPos.z, 'Vault chest'),
        check: (ctx) => ctx.state.stats.chestsOpened >= 1,
        on: { 'chest:open': true },
        reward: { shards: 15 },
        say: ['There\'s always a vault chest inside! Hop into the gap and press E on it.'],
        praise: 'Ooh, a shiny new card! Every chest holds one.',
      },
      {
        id: 'equip', text: 'Equip a card', icon: '🂠',
        hint: 'Press Tab to open your cards and click one into an equip slot.',
        how: (ctx) => (ctx.ui.currentPanel?.()?.id === 'cards' ? 'Click Equip on a card' : 'Press Tab'),
        check: (ctx) => ctx.state.stats.firstEquipAt != null || ctx.state.equipped.some((u) => u != null),
        on: { 'card:equipped': true },
        reward: { shards: 10 },
        say: ['Cards change how you mine — but only the two you equip do anything. Press Tab to slot one in.'],
        praise: 'I popped your new card into a slot. Press Tab any time to swap cards!',
        spot: { panel: /^(chest|cards)$/, sel: () => ['[data-test^="chest-equip-"]:not(:disabled)', '[data-test="equip-best"]:not(:disabled)', '[data-test^="equip-"]:not(:disabled)'], text: 'Click to equip this card' },
        show: (ctx) => ctx.cards?.openInventory?.(),
      },
      buildStep('shop', { say: 'First things first: somewhere to sell what we find. Larry\'s Build Board is right by the path — commission a Sell Counter. It only costs ore shards, and you\'ve got plenty from that first layer.', reward: { gold: 10 } }),
      {
        id: 'sell', text: 'Visit the Sell Counter', icon: '◎',
        hint: 'The Sell Counter is on your left. Spare cards and gear turn into gold here.',
        how: 'Walk to the Sell Counter on your left and press E',
        target: () => mine(LAYOUT.shop.x, 2.9, LAYOUT.shop.z, 'Sell Counter'),
        check: (ctx) => ctx.state.stats.cardsSold >= 1,
        on: { 'card:sold': true, 'ui:panelOpen': (p) => p.id === 'shop' },
        reward: { gold: 10 },
        say: ['Cards come one at a time — one in every chest. When a chest gives you a card you already have, bring the spare here and sell it for gold.'],
        praise: 'That\'s the counter! Spares turn into gold here.',
        spot: { panel: /^shop$/, sel: () => ['[data-test="confirm-yes"]', '[data-test^="sell-"]:not([data-test="sell-dupes"]):not(:disabled)', '[data-test="sell-dupes"]:not(:disabled)', '[data-test="shop-tab-sell"]'], text: 'Sell a spare card for gold' },
        open: (ctx) => ctx.shop?.open?.('sell'),
      },
      buildStep('forge', { say: 'Gold and shards in hand? Back to the Build Board — a Forge next, so you can level your cards.', reward: { shards: 20 } }),
      {
        id: 'upgrade', text: 'Upgrade a card at the Forge', icon: '⚒',
        hint: (ctx) => `The Forge glows on your right. Upgrades cost ore shards — you have ${Math.floor(ctx.state.shards)}.`,
        how: (ctx) => (ctx.ui.currentPanel?.()?.id === 'forge' ? 'Pick a card, then press Upgrade' : 'Walk to the glowing Forge on your right and press E'),
        target: () => mine(LAYOUT.forge.x, 2.9, LAYOUT.forge.z, 'The Forge'),
        check: (ctx) => ctx.state.stats.upgrades >= 1,
        on: { 'card:upgraded': true },
        reward: { gold: 15 },
        say: ['See the Forge glowing over on the right? It turns ore shards into card levels. Go give a card a level!'],
        praise: 'Hear that hiss? That card is properly tempered now.',
        spot: { panel: /^forge$/, sel: () => ['[data-test="forge-upgrade"]:not(:disabled)', '[data-test^="forge-upgrade-"]:not(:disabled)', '[data-test^="forge-select-"]'], text: 'Pick a card, then press Upgrade' },
        open: (ctx) => ctx.forge?.open?.(),
      },
      buildStep('workshop', { say: 'Now the big one: the Machine Workshop. Machines that mine for you! Commission it at the Build Board — it comes with your first machine pad.', reward: { gold: 20 } }),
      {
        id: 'buy', text: 'Buy a Piston Hammer at the Machine Workshop', icon: '⚙',
        hint: (ctx) => `The Machine Workshop is the bench with the blue blueprint (or press K). ${ctx.state.gold}g / ${MACHINES.piston.cost}g`,
        how: (ctx) => (ctx.ui.currentPanel?.()?.id === 'workshop' ? 'Open the ⛏ Piston Hammer tab and press "Buy & place"'
          : ctx.state.gold < MACHINES.piston.cost ? `Break the next layer for its chest gold (${ctx.state.gold}g of ${MACHINES.piston.cost}g) — then press K`
            : 'Press K — or walk to the bench with the blue blueprint and press E'),
        target: () => mine(LAYOUT.workshop.x, 2.2, LAYOUT.workshop.z, 'Machine Workshop'),
        check: (ctx) => ctx.state.machines.length + ctx.state.machineStock.length >= 1,
        on: { 'machine:bought': true, 'machine:placed': true },
        reward: { shards: 20 },
        say: [`Now the fun part: machines that mine for you! Everything about machines happens at the Machine Workshop — that bench with the blue blueprint. Press K to open it, pick the Piston Hammer and buy one. ${MACHINES.piston.cost} gold.`],
        praise: 'A Piston Hammer! She\'s a beauty — and she\'s already on a pad, working.',
        spot: { panel: /^workshop$/, sel: () => ['[data-test="workshop-buy-piston"]:not(:disabled)', '[data-test="workshop-place-piston"]', '[data-test="workshop-tab-piston"]:not(.on)'], text: 'Buy your first Piston Hammer' },
        open: (ctx) => ctx.workshop?.open?.('piston'),
        show: (ctx) => ctx.workshop?.open?.('piston'),
      },
      {
        id: 'place', text: 'Place it on a machine pad', icon: '⬡',
        hint: 'Walk to a glowing pad around the rock and press E.',
        how: 'Walk to the glowing pad and press E',
        target: (ctx) => {
          const free = ctx.actions.freePads?.() || [0];
          const P = ctx.player?.position;
          let best = free[0] ?? 0, bd = Infinity;
          for (const i of free) { const p = LAYOUT.pads[i]; const d = P ? Math.hypot(p.x - P.x, p.z - P.z) : i; if (d < bd) { bd = d; best = i; } }
          const p = LAYOUT.pads[best];
          return mine(p.x, 1.7, p.z, 'Machine pad');
        },
        check: (ctx) => ctx.state.machines.length >= 1,
        on: { 'machine:placed': true },
        reward: { gold: 20 },
        say: ['Carry it to one of the glowing pads around the rock and press E to set it down.'],
        praise: 'Thump, thump, thump! It mines even while you shop.',
        spot: { panel: /^(pad|workshop)$/, sel: () => ['[data-test="pad-place-piston"]', '[data-test^="pad-place-"]', '[data-test="workshop-place-piston"]'], text: 'Place it here' },
      },
      {
        id: 'level', text: 'Level up your Pistons at the Workshop', icon: '⬆',
        hint: 'Every machine of a type shares one level. Each level costs a little gold — every 10th is a tier-up.',
        how: (ctx) => (ctx.ui.currentPanel?.()?.id === 'workshop' ? 'Press "Level up" on the ⛏ Piston Hammer tab' : 'Press K to open the Machine Workshop'),
        target: () => mine(LAYOUT.workshop.x, 2.2, LAYOUT.workshop.z, 'Machine Workshop'),
        check: (ctx) => (ctx.state.machineLevels?.piston || 1) >= 2,
        on: { 'machine:leveled': true },
        reward: { gold: 25 },
        say: ['Here\'s the trick to a good mine: keep your machines levelled. Back to the Workshop — press K — and give your Pistons a level. Every Piston you ever place shares it.'],
        praise: 'Lv 2! Ten levels to the first tier-up — that\'s where they really change.',
        spot: { panel: /^workshop$/, sel: () => ['[data-test="workshop-levelup-piston"]:not(:disabled)', '[data-test="workshop-tab-piston"]:not(.on)'], text: 'Level your Pistons up' },
        open: (ctx) => ctx.workshop?.open?.('piston'),
        show: (ctx) => ctx.workshop?.open?.('piston'),
      },
      {
        id: 'gem', text: 'Find a raw gem in a cracked vein', icon: '◆',
        hint: 'Every vein that cracks off the rock may drop a raw gem — yours or your machine\'s.',
        target: (ctx) => { const r = ctx.rock?.getRadius?.() ?? 5; return mine(0, Math.min(8.6, r * 1.35 + 1.2), 0, 'The rock'); },
        // owning a gem counts too (the first chest holds two, and a save from before this step existed has them):
        // without it a missed gem:found event kept the tracker on this step instead of 'layer2'
        check: (ctx) => sum(ctx.state.gems?.raw) + sum(ctx.state.gems?.polished) > 0 || (ctx.state.polish?.bays || []).some((b) => b),
        on: { 'gem:found': true },
        reward: { shards: 15 },
        say: ['Keep an eye on the veins: when one cracks off, sometimes a raw gem pops out. Polish them later for big gold!'],
        praise: 'A gem! Pocket it — the Polishing Works will make it sparkle.',
      },
      {
        id: 'layer2', text: 'Break the next layer together', icon: '⛰',
        hint: 'Each layer is tougher. Your machine keeps swinging while you work.',
        target: (ctx) => (ctx.state.rock.phase === 'intact' ? { ...mine(0, Math.min(8.6, (ctx.rock?.getRadius?.() ?? 5) * 1.35 + 1.2), 0, 'The rock') } : null),
        check: (ctx) => ctx.state.stats.layersBroken >= 2,
        reward: { gold: 25 },
        say: ['Now you and your machine work together. Break this tougher layer!'],
        praise: 'Teamwork! You and that hammer make a fine crew.',
      },
    ],
  },

  // ============================================================================================ 2 · gear & the deep,
  {
    id: 'mechanic', n: 2, title: 'Master Mechanic', art: 'machines', icon: '✦',
    blurb: 'Levels and tier-ups at the Machine Workshop, tune-ups, the Workshop overview, a furry friend and the Mining Journal.',
    intro: ['Now my favourite lesson: machines. Gold levels them, gems tier them up, a good whack makes them faster — and there\'s someone you should meet.'],
    outro: 'Your machines are in good hands. Next: gems, and the old Polishing Works.',
    reward: { gold: 300, tickets: 2 },
    steps: [
      {
        id: 'visit-mech-workshop', text: 'Visit the Machine Workshop', icon: '✦',
        hint: 'The tinker\'s bench between the spawn and the Sell Counter (or press K).',
        target: () => mine(LAYOUT.workshop.x, 2.2, LAYOUT.workshop.z, 'Machine Workshop'),
        near: { zone: 'mine', at: () => ({ x: LAYOUT.workshop.x, z: LAYOUT.workshop.z }), r: 3.0 },
        on: { 'ui:panelOpen': (p) => p.id === 'workshop' },
        reward: { gold: 30 },
        say: ['Back to the Machine Workshop — the one place your machines get stronger. Levels for gold, tier-ups for gems, and a socket for machine cards.'],
        praise: 'Lovely bench, isn\'t it? The blueprint glows when something\'s ready.',
      },
      {
        id: 'visit-mech-skill', text: 'Raise any machine type to Lv 5', icon: '⬆',
        hint: 'Gold buys levels. At Lv 10 comes the first tier-up: gold + 4 common gem points, and you pick a perk.',
        how: (ctx) => (ctx.ui.currentPanel?.()?.id === 'workshop' ? 'Press "Level up" (or "Level up ×N") on a machine tab' : 'Press K to open the Machine Workshop'),
        target: () => mine(LAYOUT.workshop.x, 2.2, LAYOUT.workshop.z, 'Machine Workshop'),
        check: (ctx) => Math.max(1, ...Object.values(ctx.state.machineLevels || {})) >= 5,
        on: { 'machine:leveled': true },
        reward: { shards: 150 },
        say: ['Get one of your machine types to level 5. Watch the bar: every 10th level is a tier-up — gems plus a perk: Power hits harder, Tempo runs faster, Yield finds more.'],
        praise: 'Every one of that type just got better. That\'s the beauty of it!',
        spot: { panel: /^workshop$/, sel: () => ['[data-test^="workshop-levelmany-"]:not(:disabled)', '[data-test^="workshop-levelup-"]:not(:disabled)', '[data-test^="workshop-quick-"]:not(:disabled)'], text: 'Level up a machine type' },
        show: (ctx) => ctx.workshop?.open?.(ctx.state.machines[0]?.type || 'overview'),
      },
      {
        id: 'visit-mech-tune', text: 'Give a working machine a whack', icon: '🔧',
        hint: 'Walk up to one of your machines and swing your pickaxe at it: +50% speed for a while (percussive maintenance).',
        target: (ctx) => { const m = ctx.state.machines?.[0]; const p = m ? LAYOUT.pads[m.pad] : null; return p ? mine(p.x, 1.6, p.z, 'Your machine') : null; },
        on: { 'machine:tuned': true },
        reward: { gold: 30 },
        say: ['Old miner\'s trick: when a machine\'s dragging its feet, give it a good whack with your pickaxe. Gentle, mind.'],
        praise: 'Hear that? Purring like a kitten. Speaking of which…',
      },
      {
        id: 'visit-mech-cat', text: 'Say hello to Biscuit', icon: '🐈',
        hint: 'Biscuit, the mine cat, wanders around the rock and naps by the Forge. Look at her and press E.',
        target: (ctx) => { const c = ctx.cat?.state?.(); return c ? mine(c.x, 0.9, c.z, 'Biscuit') : null; },
        on: { 'cat:pet': true },
        reward: { shards: 80 },
        say: ['That\'s Biscuit — she runs the place, really. Give her a scratch behind the ears; she purrs, and the rock seems to give up more shards.'],
        praise: 'She likes you! Don\'t tell her I said so.',
      },
      {
        id: 'visit-mech-fleet', text: 'Check the Workshop overview (M)', icon: '⚙',
        hint: 'Press M: every machine type at a glance — levels, how many, damage per second, empty pads.',
        how: 'Press M',
        on: { 'ui:panelOpen': (p) => p.id === 'workshop' },
        reward: { gold: 25 },
        say: ['Got a few machines now? Press M — the Workshop overview shows every machine type at once, and which ones can level up.'],
        praise: 'Now that\'s a foreman\'s view.',
        show: (ctx) => ctx.fleet?.open?.(),
      },
      {
        id: 'visit-mech-journal', text: 'Claim a reward in the Mining Journal (L)', icon: '📖',
        hint: 'Press L. Finished milestones glow — claim them for gold, shards or a gem.',
        on: { 'journal:claimed': true },
        reward: { gold: 25 },
        say: ['One last thing: your Mining Journal (L). It keeps track of your milestones — and every one pays a little something.'],
        praise: 'There. Write it all down, I always say.',
        show: (ctx) => ctx.journal?.open?.(),
      },
    ],
  },  {
    id: 'gems', n: 3, title: 'Gems', art: 'gems', icon: '◆',
    blurb: 'Polish raw gems at the Polishing Works and sell them at the Gem Market.',
    intro: ['Remember those raw gems? Raw ones sell for pebbles. Polished ones sell for a small fortune!'],
    outro: 'Look at you, a proper gem dealer! Sets and combos pay the most — keep an eye on what the traders want.',
    reward: { gold: 100, tickets: 1 },
    steps: [
      buildStep('polish', { say: 'Raw gems are good, polished ones are better — worth three gem points. The tunnel to the old Polishing Works is full of rubble: have my crew clear it (Build Board).' }),
      {
        id: 'visit-gems-works', text: 'Visit the Polishing Works', icon: '⚙',
        hint: 'The lantern-lit tunnel past the Forge. Press E at the tunnel.',
        target: () => tunnelTarget('factory'),
        check: (ctx) => visited(ctx, 'factory'),
        on: { 'zone:enter': (p) => p.id === 'factory' },
        reward: { gold: 10 },
        say: ['The Polishing Works is through the tunnel past the Forge. Let\'s go make something sparkle.'],
        praise: 'Smell that? Polish and hot stone.',
      },
      {
        id: 'visit-gems-polish', text: 'Polish a raw gem', icon: '✦',
        hint: `Press E on a polishing bay and pick a raw gem. ${POLISH.freeBays} bays are free.`,
        target: (ctx) => roomAnchor(ctx, 'factory', 'bay0', 'Polishing bay', 2.6),
        check: (ctx) => (ctx.state.polish?.bays || []).some((b) => b) || sum(ctx.state.gems?.polished) > 0,
        on: { 'polish:started': true },
        reward: { shards: 20 },
        say: [`Press E on a polishing bay and pick a raw gem. It keeps polishing while you're off mining.`],
        praise: 'The wheel\'s spinning. Patience makes the sparkle!',
        spot: { panel: /^polish$/, sel: () => ['[data-test^="polish-start-"]:not(:disabled)'], text: 'Pick a raw gem to polish' },
      },
      {
        id: 'visit-gems-collect', text: 'Collect your polished gem', icon: '💎',
        hint: (ctx) => {
          const b = (ctx.state.polish?.bays || []).find((x) => x);
          return b && b.left > 0 ? `Polishing… ${Math.ceil(b.left)}s left. Mine a bit, then come back and press E on the bay.` : 'It\'s done! Press E on the bay to collect it.';
        },
        target: (ctx) => roomAnchor(ctx, 'factory', 'bay0', 'Polishing bay', 2.6),
        check: (ctx) => sum(ctx.state.gems?.polished) > 0,
        on: { 'polish:collected': true },
        reward: { gold: 15 },
        say: [`Quartz takes ${GEMS.quartz.polishTime}s. Wander off if you like — come back and collect it when the bay glows.`],
        praise: 'Now THAT is a gem.',
        spot: { panel: /^polish$/, sel: () => ['[data-test="polish-collect-all"]:not(:disabled)', '[data-test^="polish-collect-"]:not(:disabled)'], text: 'Collect your polished gem' },
      },
      buildStep('market', { say: 'Three gem traders used to set up shop past the Sell Counter. Clear their tunnel and they\'ll be back.' }),
      {
        id: 'visit-gems-sell', text: 'Sell a gem at the Gem Market', icon: '⚖',
        hint: 'The Gem Market is past the Sell Counter. Mara the Jeweler buys anything.',
        target: (ctx) => roomAnchor(ctx, 'market', 'jeweler', 'Mara the Jeweler', 2.6),
        on: { 'gems:sold': true },
        reward: { gold: 15 },
        say: ['Take it to the Gem Market, past the Sell Counter. Mara the Jeweler will buy anything you bring her.'],
        praise: 'Mara drives a fair bargain, doesn\'t she?',
        spot: { panel: /^(jeweler|collector|trader)$/, sel: () => ['[data-test^="jeweler-sell1-"]:not(:disabled)', '[data-test="jeweler-sell-polished"]:not(:disabled)', '[data-test="jeweler-sell-raw"]:not(:disabled)'], text: 'Sell a gem to Mara' },
      },
      {
        id: 'visit-gems-set', text: 'Fill a collector set or a trader combo', icon: '★',
        hint: 'Old Brann pays big for gem SETS; Quill pays extra for RARITY COMBOS of polished gems. Takes a few gems!',
        target: (ctx) => roomAnchor(ctx, 'market', 'collector', 'Old Brann the Collector', 2.6),
        on: { 'gems:sold': (p) => p.npc === 'collector' || p.npc === 'trader' },
        reward: { gold: 60 },
        say: ['Here\'s the trick: Brann wants whole sets, Quill wants rarity combos. They pay double — or more! This one takes a few gems, no rush.'],
        praise: 'A full set! Old Brann nearly smiled.',
        spot: { panel: /^(collector|trader)$/, sel: () => ['[data-test^="collector-fill-"]:not(:disabled)', '[data-test^="trader-combo-"]:not(:disabled)', '[data-test^="trader-auto-"]:not(:disabled)'], text: 'Hand in the set' },
      },
    ],
  },

  // ============================================================================================ 4 · undertown & rails,
  {
    id: 'undertown', n: 4, title: 'Undertown & Rails', art: 'undertown', icon: '🏘',
    blurb: 'The company town: the Mine Lift, track building, minecarts, haul routes and the Ore Depot.',
    intro: ['Ready for the big leagues? Undertown is our company town — the tunnel is right behind where you started.'],
    outro: 'A working railway! Your ore now rolls to market on its own. You\'re running a real business now.',
    reward: { gold: 150, tickets: 2 },
    steps: [
      buildStep('oreLift', { say: 'All that ore your machines knock loose is crumbling away. An Ore Lift carries it up to Undertown — commission one at the Build Board.' }),
      buildStep('town', { say: 'And now the town itself: the tunnel behind the spawn leads to Undertown. Have my crew clear it.' }),
      {
        id: 'visit-town-enter', text: 'Visit Undertown', icon: '🏘',
        hint: 'Undertown is through the tunnel right behind the spawn. Press E at the tunnel.',
        target: () => tunnelTarget('undertown'),
        check: (ctx) => visited(ctx, 'undertown'),
        on: { 'zone:enter': (p) => p.id === 'undertown' },
        reward: { gold: 20 },
        say: ['Turn around! The tunnel right behind the spawn leads to Undertown. I\'ll meet you at the entrance.'],
        praise: 'Welcome to Undertown! Mind the chimney smoke.',
      },
      {
        id: 'visit-town-lift', text: 'Visit the Mine Lift', icon: '⇡',
        hint: 'Ore from your machines comes up the Mine Lift on the left side of town.',
        target: (ctx) => town(ctx, 'lift'),
        near: { zone: 'undertown', at: (ctx) => townFront(ctx, 'lift'), r: 4.2 },
        on: { 'ui:panelOpen': (p) => /lift/i.test(p.id || '') },
        reward: { gold: 10 },
        say: ['Every swing your machines make knocks loose some ore. It all comes up the Mine Lift — over on the left.'],
        praise: 'Look at all that ore piling up! Now, how to get it to market…',
      },
      {
        id: 'visit-town-build', text: 'Open build mode (B)', icon: '▦',
        hint: `Press B in Undertown to lay minecart track. Each tile costs ${RAILS.tileCost}g; removing one refunds it.`,
        check: (ctx) => !!ctx.rails?.building,
        on: { 'rails:build': (p) => !!p.on },
        reward: { gold: 20 },
        say: [`Press B to open build mode. Track costs ${RAILS.tileCost}g a tile, and you get it all back if you remove it.`],
        praise: 'There\'s the grid! Every cell is one piece of track.',
      },
      {
        id: 'visit-town-track', text: 'Lay track: Mine Lift → Ore Depot', icon: '═',
        hint: (ctx) => `Connect the Mine Lift platform to the Ore Depot platform across the yard. ${ctx.state.rails?.tiles?.length || 0} tiles laid.`,
        target: (ctx) => station(ctx, (ctx.state.rails?.tiles?.length || 0) > 0 ? 'depot' : 'lift'),
        check: (ctx) => { try { return !!ctx.rails?.connected?.('lift', 'depot'); } catch { return false; } },
        on: { 'rails:placed': (p, ctx) => { try { return !!ctx.rails?.connected?.('lift', 'depot'); } catch { return false; } } },
        reward: { gold: 40 },
        say: ['Start at the Mine Lift\'s platform and lay track all the way across to the Ore Depot\'s platform on the right.'],
        praise: 'Connected! A proper line, end to end.',
      },
      {
        id: 'visit-town-ride', text: 'Ride your line', icon: '🛤',
        hint: 'Press E on a station platform to hop in a cart and ride.',
        target: (ctx) => station(ctx, 'lift'),
        on: { 'rails:ride': true },
        reward: { gold: 15 },
        say: [`Hop on! Press E at a platform and ride — ${RAILS.rideSpeed} m/s of pure joy.`],
        praise: 'Wheee! Never gets old.',
      },
      {
        id: 'visit-town-cart', text: 'Buy a haul cart at the Rail Shed', icon: '🛒',
        hint: `Haul carts carry ore for you. The first one costs ${RAILS.cartCost[0]}g.`,
        target: (ctx) => town(ctx, 'shed'),
        check: (ctx) => (ctx.state.rails?.carts?.length || 0) > 0,
        on: { 'cart:bought': true },
        reward: { gold: 40 },
        say: [`Riding is fun, but hauling pays. Buy a haul cart at the Rail Shed — your first is ${RAILS.cartCost[0]}g.`],
        praise: 'Your very own haul cart! Give her a name. Or don\'t.',
        spot: { panel: /shed|rail|cart/i, sel: () => ['[data-test^="cart-buy"]:not(:disabled)', '[data-test^="shed-buy"]:not(:disabled)', '[data-test*="buy-cart"]:not(:disabled)', '[data-test*="cart-buy"]:not(:disabled)'], text: 'Buy a haul cart' },
      },
      {
        id: 'visit-town-route', text: 'Route the cart: Lift → Depot', icon: '⇄',
        hint: 'Give the cart a route from the Mine Lift to the Ore Depot. It loads, rolls and unloads on its own.',
        target: (ctx) => town(ctx, 'shed'),
        check: (ctx) => (ctx.state.rails?.carts || []).some((c) => c.route),
        on: { 'cart:routed': (p) => !!(p.route || p.cart?.route) },
        reward: { gold: 20 },
        say: ['Now give it a job: route it from the Mine Lift to the Ore Depot. It\'ll shuttle ore all day long.'],
        praise: 'Off she goes! Clickety-clack.',
        spot: { panel: /shed|rail|cart/i, sel: () => ['[data-test^="cart-route"]', '[data-test*="route"]'], text: 'Set the route Lift → Depot' },
      },
      {
        id: 'visit-town-sell', text: 'Sell ore at the Ore Depot', icon: '⚖',
        hint: 'Ore prices move all day — sell when the chalkboard shows green arrows.',
        target: (ctx) => town(ctx, 'depot'),
        on: { 'ore:sold': true },
        reward: { gold: 30 },
        say: ['Cart-hauled ore lands in the Depot warehouse. Sell it there — prices go up and down, so watch the board!'],
        praise: 'Sold! That\'s the ore business in a nutshell.',
        spot: { panel: /depot/i, sel: () => ['[data-test^="ore-sell"]:not(:disabled)', '[data-test^="depot-sell"]:not(:disabled)', '[data-test*="sell"]:not(:disabled)'], text: 'Sell some ore' },
      },
    ],
  },

  // ============================================================================================ 5 · business,
  {
    id: 'business', n: 5, title: 'Running the Business', art: 'contracts', icon: '📜',
    blurb: 'Contracts and the ledger at the Company Office, Crew Capsules, crew jobs and the Gem Vault.',
    intro: ['A real Foreman takes contracts, hires a crew and keeps the books. Let\'s get you set up — this takes a while, there\'s no rush.'],
    outro: 'That\'s the business side sorted. You\'re a real Foreman now! One last, optional thing: The Deep.',
    reward: { gold: 250, tickets: 3 },
    steps: [
      buildStep('office', { say: 'The Company Office needs fixing up before anyone will give us contracts. Build Board again — it wants a bit of reputation first, so sell ore at the Depot.' }),
      {
        id: 'visit-biz-contract', text: 'Accept a contract at the Company Office', icon: '📜',
        hint: 'Clients post jobs on the Office board. Finish them before the deadline for gold, reputation and tickets.',
        target: (ctx) => town(ctx, 'office'),
        check: (ctx) => (ctx.state.business?.contracts?.length || 0) > 0,
        on: { 'contract:accepted': true },
        reward: { gold: 20 },
        say: ['The Company Office has a board full of contracts. Pick one that suits you — they pay gold, reputation and tickets.'],
        praise: 'Signed and sealed! Don\'t miss the deadline.',
        spot: { panel: /office|contract/i, sel: () => ['[data-test^="contract-accept"]:not(:disabled)', '[data-test*="accept"]:not(:disabled)'], text: 'Accept a contract' },
      },
      {
        id: 'visit-biz-ledger', text: 'Check the ledger after a day ends', icon: '📒',
        hint: (ctx) => (ctx.state.tutorial?.seen?.dayEnd || (ctx.state.day?.n || 1) >= 2
          ? 'A day has ended — open the ledger at the Company Office to see your profit.'
          : `A day lasts ${Math.round(DAY.length / 60)} minutes (${DAY.startHour}:00 → ${DAY.endHour - 12}:00 PM). When it ends, check the ledger at the Office.`),
        target: (ctx) => town(ctx, 'office'),
        on: { 'ui:panelOpen': (p, ctx) => /office|ledger|day|summary/i.test(p.id || '') && (!!ctx.state.tutorial?.seen?.dayEnd || (ctx.state.day?.n || 1) >= 2) },
        reward: { gold: 20 },
        say: ['At the end of every day the ledger shows what came in and what went out. When the day ends, have a look at it in the Office.'],
        praise: 'Income up, costs down — that\'s the whole secret.',
        spot: { panel: /office|ledger/i, sel: () => ['[data-test*="ledger"]', '[data-test*="tab-ledger"]'], text: 'Open the ledger' },
      },
      buildStep('crew', { say: 'Time for a crew! Restore the Bunkhouse and the Hiring Hall at the Build Board.' }),
      {
        id: 'visit-biz-pull', text: 'Pull a Crew Capsule at the Hiring Hall', icon: '🎟',
        hint: `Crew Tickets open capsules. Odds and pity are shown in the Hall — a legendary is guaranteed by pull ${GACHA.pity.legendaryAt}.`,
        target: (ctx) => town(ctx, 'hall'),
        check: (ctx) => (ctx.state.crew?.pulls || 0) > 0 || (ctx.state.crew?.members?.length || 0) > 0,
        on: { 'crew:pulled': true },
        reward: { gold: 20 },
        say: [`Time to hire a crew! Here — ${GACHA.startTickets} Crew Tickets, on the house. Spend them at the Hiring Hall.`],
        praise: 'Welcome aboard, new crew!',
        spot: { panel: /hall|gacha|capsule/i, sel: () => ['[data-test="hall-pull-1"]:not(:disabled)', '[data-test^="hall-pull-"]:not(:disabled)'], text: 'Pull a capsule!' },
      },
      {
        id: 'visit-biz-assign', text: 'Give your crew a job in the Bunkhouse', icon: '🛏',
        hint: 'Miners boost a machine pad, haulers a cart, cutters a polishing bay, clerks a counter, guards help in The Deep.',
        target: (ctx) => town(ctx, 'bunkhouse'),
        check: (ctx) => (ctx.state.crew?.members || []).some((m) => m.job),
        on: { 'crew:assigned': (p) => !!(p.job || p.member?.job) },
        reward: { gold: 25 },
        say: ['A crew member with nothing to do is just a very expensive guest. Give them a job in the Bunkhouse!'],
        praise: 'Look at them go! Wages are paid daily, mind.',
        spot: { panel: /bunk|crew|roster/i, sel: () => ['[data-test^="bunk-to-"]:not(:disabled)', '[data-test^="bunk-pick-"]:not([data-test="bunk-pick-close"]):not(:disabled)', '[data-test^="bunk-assign-"]:not(:disabled)'], text: 'Give them a job' },
      },
      buildStep('vault', { say: 'One more: the Gem Vault, to show off every gem you own.' }),
      {
        id: 'visit-biz-vault', text: 'See your gems in the Gem Vault', icon: '🏛',
        hint: 'Every gem you own sits on display in the Gem Vault, at the top of the town square.',
        target: (ctx) => town(ctx, 'vault'),
        near: { zone: 'undertown', at: (ctx) => townFront(ctx, 'vault'), r: 3.6 },
        on: { 'ui:panelOpen': (p) => /vault/i.test(p.id || '') },
        reward: { gold: 25 },
        say: ['Last stop: the Gem Vault. Every gem you\'ve found sits on its shelves — have a look!'],
        praise: 'Quite the collection, eh?',
      },
    ],
  },
  // ============================================================================================ 6 · master mechanic,
  {
    id: 'deep', n: 6, title: 'Gear & The Deep', art: 'deep', icon: '⚔',
    blurb: 'Weapons and pickaxes, and the monster rounds in The Deep behind the rock.',
    intro: ['Your first chest had a sword in it, remember? When you\'re ready — and only if you fancy it — The Deep is behind the rock.'],
    outro: 'You came back in one piece! That\'s everything I know. Two things for later: my crew can raise stations to level 2 and 3 on the Build Board (B), and once you crack a Crystal Core you can start a New Vein for Vein Stars. You\'re the Foreman now!',
    reward: { gold: 80 },
    steps: [
      {
        id: 'visit-deep-gear', text: 'Equip a weapon (G)', icon: '⚔',
        hint: 'Press G to open your Gear and equip your sword.',
        check: (ctx) => ctx.state.gear?.weapon != null,
        on: { 'ui:panelOpen': (p, ctx) => p.id === 'gear' && !(ctx.state.gear?.weapons?.length) },
        reward: { shards: 15 },
        say: ['Press G to open your Gear bag. Pickaxes help you mine; weapons are for The Deep. Equip that sword!'],
        praise: 'Looking dangerous! In a friendly way.',
        spot: { panel: /^gear$/, sel: (ctx) => { const w = ctx.state.gear?.weapons?.[0]; return [...(w ? [`[data-test="gear-equip-${w.uid}"]:not(:disabled)`] : []), '[data-test="gear-best-weapon"]:not(:disabled)']; }, text: 'Equip your weapon' },
        show: (ctx) => ctx.gear?.openGear?.(),
      },
      buildStep('deep', { say: 'Feeling brave? The Deep is behind the rock — monsters in rounds, good loot. Its tunnel needs clearing first (Build Board). Entirely optional!' }),
      {
        id: 'visit-deep-enter', text: 'Enter The Deep', icon: '☠',
        hint: 'The tunnel behind the rock leads down to the monster rounds. Press E at the tunnel.',
        target: () => tunnelTarget('arena'),
        check: (ctx) => visited(ctx, 'arena'),
        on: { 'zone:enter': (p) => p.id === 'arena' },
        reward: { gold: 15 },
        say: ['The Deep is through the tunnel behind the rock. Crawlers come in rounds — swing, then step back when they wind up.'],
        praise: 'Brave! Mind the crawlers.',
      },
      {
        id: 'visit-deep-round2', text: 'Survive round 2', icon: '🛡',
        hint: 'Clear two rounds. Step back when a monster winds up — your health comes back when you rest.',
        check: (ctx) => (ctx.state.arena?.bestRound || 0) >= 3,
        on: { 'arena:cleared': (p) => (p.round || 0) >= 2 },
        reward: { gold: 40 },
        say: ['Clear two rounds! Swing, back off when they wind up, swing again. You\'ve got this.'],
        praise: 'Round two, done and dusted!',
      },
      {
        id: 'visit-deep-leave', text: 'Head back to the mine', icon: '⤺',
        hint: 'Leave any time through the tunnel you came in by — you keep everything you earned.',
        target: () => exitTarget('arena'),
        check: (ctx) => ctx.zones?.current !== 'arena' && visited(ctx, 'arena'),
        on: { 'zone:enter': (p) => p.id === 'mine' && p.from === 'arena' },
        reward: { shards: 30 },
        say: ['Good fighting! Head back out through the tunnel behind you — you keep all your loot.'],
        praise: 'Home sweet pit.',
      },
    ],
  },

  // ============================================================================================ 3 · gems
];

export const STEP_INDEX = (() => {
  const m = new Map();
  CHAPTERS.forEach((ch, ci) => ch.steps.forEach((s, si) => m.set(s.id, { ch, ci, s, si })));
  return m;
})();
