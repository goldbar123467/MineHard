// BEDROCK VAULT — tutorial: an illustrated How-to-Play guide + one-time contextual tips. OWNER: lead.
//
//   ctx.tutorial.openGuide(chapter?)   the guide panel (H key, title screen, pause menu)
//   ctx.tutorial.tip(id)               show a one-time tip (remembered in state.flags.tips)
// Every number in the guide is read from src/core/data.js, so the guide never goes out of date.

import { el, injectStyle } from './dom.js';
import {
  PLAYER, LAYERS, CARDS, RARITIES, MACHINES, MACHINE_ORDER, ROCK_RARITY, EQUIP_SLOTS, MAX_CARD_LEVEL, VEINS_PER_LAYER,
  cardText, cardUpgradeCost, machineStats, machineUnlockText, LEVEL_VALUE_MULT, layerDef, FUSE_COUNT, FUSE_NEXT,
  PICKAXES, WEAPONS, GEMS, MONSTERS, ARENA, DEATH_PENALTY, POLISH, MARKET,
} from '../core/data.js';
import { cardElement } from '../cards/cardArt.js';
import { kbd } from './ui.js';

const CSS = `
.bv-guide { display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 18px; min-height: 430px; }
.bv-guide-nav { display: flex; flex-direction: column; gap: 1px; border-right: 1px solid var(--bv-line); padding-right: 12px; max-height: calc(100vh - 190px); overflow-y: auto; scrollbar-width: thin; }
.bv-guide-nav button { all: unset; cursor: pointer; padding: 5px 10px; border-radius: 6px; color: var(--bv-muted); font-size: 13.5px; display: flex; gap: 10px; align-items: center; flex: none; }
.bv-guide-nav button .n { width: 20px; height: 20px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800;
  background: rgba(255,255,255,0.06); color: var(--bv-muted); flex: none; }
.bv-guide-nav button:hover { background: rgba(255,179,71,0.08); color: var(--bv-text); }
.bv-guide-nav button.on { background: rgba(255,179,71,0.16); color: var(--bv-amber); }
.bv-guide-nav button.on .n { background: var(--bv-amber); color: #1a1006; }
.bv-guide-page { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.bv-guide-page h3 { margin: 0; font-size: 26px; color: var(--bv-text); letter-spacing: 0.02em; }
.bv-guide-page .lead { margin: 0; color: #d8cdbd; font-size: 16px; line-height: 1.5; max-width: 62ch; }
.bv-guide-page ul { margin: 0; padding-left: 20px; color: var(--bv-text); line-height: 1.55; font-size: 15px; }
.bv-guide-page li b { color: var(--bv-amber); font-weight: 700; }
.bv-guide-fig { display: flex; gap: 12px; flex-wrap: wrap; align-items: stretch; padding: 14px; border-radius: 10px; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,255,255,0.06); }
.bv-guide-foot { display: flex; justify-content: space-between; align-items: center; margin-top: auto; padding-top: 8px; }
.bv-guide-foot .dots { display: flex; gap: 6px; } .bv-guide-foot .dots i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,0.18); }
.bv-guide-foot .dots i.on { background: var(--bv-amber); }
.bv-gkeys { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; align-items: center; font-size: 15px; }
.bv-gkeys .k { text-align: right; white-space: nowrap; }
.bv-gstat { flex: 1 1 140px; min-width: 130px; padding: 10px 12px; border-radius: 8px; background: rgba(255,255,255,0.04); border-left: 3px solid var(--c, var(--bv-amber)); }
.bv-gstat .t { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--c, var(--bv-amber)); font-weight: 700; }
.bv-gstat .v { font-size: 20px; font-weight: 800; margin-top: 2px; } .bv-gstat .s { font-size: 13px; color: var(--bv-muted); margin-top: 2px; line-height: 1.35; }
.bv-ghp { flex: 1 1 100%; } .bv-ghp .bar { display: grid; grid-template-columns: repeat(${VEINS_PER_LAYER}, 1fr); gap: 3px; height: 14px; margin-top: 6px; }
.bv-ghp .bar i { background: linear-gradient(90deg, #ff9a3c, #ffb347); border-radius: 2px; } .bv-ghp .bar i.gone { background: rgba(255,255,255,0.1); }
.bv-gcards { display: flex; gap: 12px; flex-wrap: wrap; } .bv-gcards .bv-card { font-size: 9px; }
.bv-gflow { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 14px; }
.bv-gflow .box { padding: 8px 12px; border-radius: 8px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08); }
.bv-gflow .ar { color: var(--bv-amber); font-weight: 800; }
.bv-gcmp { display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: center; flex: 1 1 100%; }
.bv-gcmp .side { padding: 10px 12px; border-radius: 8px; background: rgba(255,255,255,0.04); font-size: 14px; line-height: 1.4; }
.bv-gcmp .side.next { background: rgba(110,227,154,0.1); border: 1px solid rgba(110,227,154,0.35); }
.bv-gcmp .side .h { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--bv-muted); margin-bottom: 4px; }

#bv-tip { position: absolute; left: 50%; top: 96px; transform: translate(-50%, -8px); width: min(460px, 92vw); padding: 12px 16px 10px; border-radius: 10px;
  background: rgba(18,15,12,0.94); border: 1px solid rgba(255,179,71,0.45); box-shadow: 0 10px 30px rgba(0,0,0,0.55); pointer-events: none;
  opacity: 0; transition: opacity 0.35s, transform 0.35s; font-family: var(--bv-font); color: var(--bv-text); }
#bv-tip.show { opacity: 1; transform: translate(-50%, 0); }
#bv-tip.low { top: auto; bottom: 14px; } /* a panel is open: stay out of its way */
#bv-tip.away { visibility: hidden; } /* the guide itself is open: the tip would only cover it */
#bv-tip .tt { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 16px; color: var(--bv-amber); }
#bv-tip .tt .ic { width: 26px; height: 26px; border-radius: 50%; background: rgba(255,179,71,0.16); display: inline-flex; align-items: center; justify-content: center; font-size: 14px; }
#bv-tip .tx { margin-top: 6px; font-size: 14.5px; line-height: 1.45; color: #e2d7c6; }
#bv-tip .tf { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; font-size: 12px; color: var(--bv-muted); }
#bv-tip .tf button { all: unset; cursor: pointer; color: var(--bv-amber); font-weight: 700; padding: 2px 4px; pointer-events: auto; }
@media (max-width: 760px) { .bv-guide { grid-template-columns: 1fr; } .bv-guide-nav { flex-direction: row; flex-wrap: wrap; border-right: 0; border-bottom: 1px solid var(--bv-line); padding: 0 0 8px; } .bv-guide-nav button .l { display: none; } }
`;

const pct = (x) => `${Math.round(x * 100)}%`;

export function createTutorial(ctx) {
  injectStyle('tutorial', CSS);
  const { state } = ctx;
  if (!state.flags.tips) state.flags.tips = {};

  // ------------------------------------------------------------------ guide chapters
  const stat = (t, v, s, c) => el('div.bv-gstat', { style: c ? { '--c': c } : {} }, el('div.t', t), el('div.v', v), s ? el('div.s', s) : null);
  const card = (id, level = 1) => { try { return cardElement({ id, level }, { size: 'sm' }); } catch { return el('div', CARDS[id]?.name || id); } };

  const CHAPTERS = [
    {
      key: 'start', label: 'Welcome & controls',
      render: () => [
        el('h3', 'Welcome to the Bedrock Vault'),
        el('p.lead', 'You are underground with a pickaxe and a giant rock. Break it, loot the vault chest inside, and use what you find to dig faster — layer after layer, down to the Crystal Core.'),
        el('div.bv-guide-fig', el('div.bv-gkeys',
          el('span.k', kbd('W'), kbd('A'), kbd('S'), kbd('D')), el('span', 'Walk · hold Shift to sprint · Space to hop'),
          el('span.k', 'Mouse'), el('span', 'Look around (click the game to capture the mouse)'),
          el('span.k', 'Click / hold'), el('span', 'Swing the pickaxe — hold to keep swinging'),
          el('span.k', kbd('E')), el('span', 'Use things: the chest, the Forge, the Sell Counter, machine pads, tunnels'),
          el('span.k', kbd('Tab')), el('span', 'Your cards and the two equip slots'),
          el('span.k', kbd('G')), el('span', 'Your gear: pickaxes, weapons and gems'),
          el('span.k', kbd('H')), el('span', 'This guide, any time'),
          el('span.k', kbd('Esc')), el('span', 'Back to mining · pause menu (volume, music, graphics)'),
        )),
        el('ul', el('li', 'The ', el('b', 'Objective'), ' box (top right) always tells you the next step.'),
          el('li', 'Your progress ', el('b', 'saves automatically'), ' in this browser.')),
      ],
    },
    {
      key: 'mine', label: 'Mining the rock',
      render: () => {
        const L1 = layerDef(1, 0);
        return [
          el('h3', 'Mining the rock'),
          el('p.lead', `Aim at the rock and swing. Your starting pickaxe deals ${PLAYER.baseDamage} damage per swing and always works — even with no cards at all.`),
          el('div.bv-guide-fig',
            el('div.bv-gstat.bv-ghp', el('div.t', `Rock HP — ${VEINS_PER_LAYER} veins`), el('div.bar', ...Array.from({ length: VEINS_PER_LAYER }, (_, i) => el(`i${i < 1 ? '.gone' : ''}`))), el('div.s', 'The HP bar is split into veins. Each vein you break bursts off the rock.')),
            stat('Ore shards', `+${L1.shardsPerHp.toFixed(1)} per damage`, 'Every point of damage mines shards. Spend them at the Forge.', 'var(--bv-shard)'),
            stat('Reach', `${PLAYER.reach} m`, 'Walk up close — the crosshair brightens when you are in reach.'),
          ),
          el('ul',
            el('li', 'Cracks spread and the hits ', el('b', 'sound heavier'), ' as the rock gets close to breaking.'),
            el('li', 'When it hits 0 HP it ', el('b', 'splits open'), ' — walk into the gap and press ', kbd('E'), ' on the vault chest.'),
            el('li', 'Opening the chest exposes the ', el('b', 'next, tougher layer'), '.')),
        ];
      },
    },
    {
      key: 'rarity', label: 'Rock types & rarity',
      render: () => {
        const total = Object.values(ROCK_RARITY).reduce((a, r) => a + r.weight, 0);
        return [
          el('h3', 'Every rock is a surprise'),
          el('p.lead', 'Each new rock rolls a random type. The rarer the type, the less often it appears — and the more its chest pays out. Rarity never adds HP, so rare rocks are pure bonus.'),
          el('div.bv-guide-fig', ...Object.entries(ROCK_RARITY).map(([, r]) => stat(r.name, pct(r.weight / total), `Chest gold ×${r.gold} · shards ×${r.shards}${r.luck ? ' · better cards' : ''}`, r.color))),
          el('ul',
            el('li', 'Layers 1–3 are stone: Copper Shale, Cobalt Granite, Ruby Magmarock, Sungold Lode and more.'),
            el('li', `Layer ${LAYERS.length} is always a `, el('b', 'Crystal Core'), ' — Amethyst, Sapphire, Ruby or the legendary Sunstone Heart.'),
            el('li', 'A banner announces each new rock; rare ones also glow in the HP bar.')),
        ];
      },
    },
    {
      key: 'cards', label: 'Chests & cards',
      render: () => [
        el('h3', 'Vault chests & cards'),
        el('p.lead', 'Every chest holds gold and three cards. Cards change how you mine. Each card says exactly what it does.'),
        el('div.bv-guide-fig', el('div.bv-gcards', card('heavy_head'), card('fault_finder'), card('echo_strike'), card('overclock'))),
        el('ul',
          el('li', el('b', 'Heavy Head'), ' — every swing hits harder.'),
          el('li', el('b', 'Fault Finder'), ' — reveals glowing weak spots on the rock. Aim at one for big bonus damage.'),
          el('li', el('b', 'Echo Strike'), ' — every few swings hit twice.'),
          el('li', el('b', 'Overclock / Foreman'), ' — your auto-miners work faster / hit harder.'),
          el('li', 'Card rarity: ', ...Object.values(RARITIES).map((r, i) => el('span', { style: { color: r.color, fontWeight: 700 } }, `${i ? ' · ' : ''}${r.name}`)), '.')),
      ],
    },
    {
      key: 'equip', label: 'Equipping cards',
      render: () => [
        el('h3', `Two equip slots`),
        el('p.lead', `Press Tab to open your cards. You can equip ${EQUIP_SLOTS} at a time — only equipped cards do anything. Keep spares for later or sell them.`),
        el('div.bv-guide-fig', el('div.bv-gflow',
          el('span.box', 'Open chest'), el('span.ar', '→'), el('span.box', kbd('Tab'), ' Your Cards'), el('span.ar', '→'), el('span.box', 'Equip into slot 1 or 2'), el('span.ar', '→'), el('span.box', 'Mine with the bonus'))),
        el('ul',
          el('li', 'New cards from a chest go ', el('b', 'straight into empty slots'), ' automatically.'),
          el('li', 'In the cards panel, ', el('b', 'click any card'), ' to equip it, or press ', el('b', '⚡ Equip best'), ' to fill both slots.'),
          el('li', 'You can also hit ', el('b', 'Equip'), ' right on the chest screen.'),
          el('li', 'The same card can’t fill both slots — combine different effects.'),
          el('li', 'The panel shows your total bonus, e.g. how much damage each swing does now.')),
      ],
    },
    {
      key: 'forge', label: 'The Forge',
      render: () => {
        const c = { id: 'heavy_head', level: 1 };
        return [
          el('h3', 'Upgrade cards at the Forge'),
          el('p.lead', `The Forge (on your right) turns ore shards into card levels. Every card has ${MAX_CARD_LEVEL} levels, and you always see the exact upgrade before you pay.`),
          el('div.bv-guide-fig', el('div.bv-gcmp',
            el('div.side', el('div.h', 'Now · level 1'), cardText(c.id, 1)),
            el('span.ar', { style: { color: 'var(--bv-amber)', fontWeight: 800, fontSize: '22px' } }, '→'),
            el('div.side.next', el('div.h', `Next · level 2 · ${cardUpgradeCost(c)} shards`), cardText(c.id, 2)))),
          el('ul',
            el('li', 'Upgrades are big and easy to feel — a maxed ', el('b', 'Fault Finder'), ' can shatter a whole vein with one weak-spot hit.'),
            el('li', 'Rarer cards cost more shards to upgrade, but do more.'),
            el('li', 'Upgraded cards are also worth more gold if you sell them.')),
        ];
      },
    },
    {
      key: 'shop', label: 'Sell Counter & gold',
      render: () => [
        el('h3', 'Sell spares for gold'),
        el('p.lead', 'The Sell Counter (on your left) shows what every card is worth before you sell it. Gold buys and upgrades auto-miners.'),
        el('div.bv-guide-fig', ...Object.values(RARITIES).map((r) => stat(r.name, `${r.value}g`, `level 2: ${Math.round(r.value * LEVEL_VALUE_MULT[1])}g · level 3: ${Math.round(r.value * LEVEL_VALUE_MULT[2])}g`, r.color))),
        el('ul',
          el('li', el('b', 'Sell all duplicates'), ' clears spare copies in one click (your best copy is kept).'),
          el('li', 'Selling an equipped card or your last copy asks first.'),
          el('li', 'Tip: your first machine costs more gold than one spare card — choosing what to sell is part of the game.')),
      ],
    },
    {
      key: 'fuser', label: 'Card Fuser',
      render: () => [
        el('h3', 'Fuse spares into rarer cards'),
        el('p.lead', `The Card Fuser (between the start and the Forge) takes ${FUSE_COUNT} cards of the same rarity and turns them into 1 random card of the next rarity.`),
        el('div.bv-guide-fig', el('div.bv-gflow', ...Object.entries(FUSE_NEXT).flatMap(([r, n], i) => [i ? el('span', { style: { width: '14px' } }) : null,
          el('span.box', el('b', { style: { color: RARITIES[r].color } }, `${FUSE_COUNT}× ${RARITIES[r].name}`), ' → ', el('b', { style: { color: RARITIES[n].color } }, `1 ${RARITIES[n].name}`))]).filter(Boolean))),
        el('ul',
          el('li', 'Press ', el('b', 'Auto-fill'), ' — it picks your spare duplicates first.'),
          el('li', 'Equipped cards are never fused; upgraded cards lose their levels (you get a warning).'),
          el('li', 'It prefers cards you don’t own yet — a great way to turn junk into new effects.')),
      ],
    },
    {
      key: 'machines', label: 'Auto-miners',
      render: () => [
        el('h3', 'Build machines that mine for you'),
        el('p.lead', 'Buy auto-miners at the Sell Counter, then walk to a glowing pad around the rock and press E to place one. They keep working while you mine — and while you shop.'),
        el('div.bv-guide-fig', ...MACHINE_ORDER.map((t) => { const m = MACHINES[t]; const s = machineStats(t, 1); return stat(m.name, `${m.cost}g`, `${s.dps.toFixed(1)} damage/sec · ${machineUnlockText(t)}`); })),
        el('ul',
          el('li', 'Press ', kbd('E'), ' on a placed machine to ', el('b', 'upgrade'), ' it (3 levels; you see the numbers first).'),
          el('li', el('b', 'Overclock'), ' makes machines cycle faster, ', el('b', 'Foreman'), ' makes them hit harder.'),
          el('li', 'When a machine breaks the rock, the chest waits for you.')),
      ],
    },
    {
      key: 'rooms', label: 'Tunnels & rooms',
      render: () => [
        el('h3', 'Three tunnels lead out of the mine'),
        el('p.lead', 'Look for the lantern-lit tunnel mouths in the cave wall. Walk up and press E to go through — and press E at the tunnel behind you to come back.'),
        el('div.bv-guide-fig',
          stat('The Deep', 'Behind the rock', 'Monster rounds. Earn gold, shards, gems and weapons.', '#ff6a3d'),
          stat('Polishing Works', 'Past the Forge', 'Polish raw gems into valuable cut gems.', '#ffb347'),
          stat('Gem Market', 'Past the Sell Counter', 'Three traders buy your gems, each in their own way.', '#5ee0ff')),
        el('ul',
          el('li', 'Your ', el('b', 'machines keep mining'), ' and your gems keep polishing while you are away.'),
          el('li', 'A good loop: ', el('b', 'mine'), ' → ', el('b', 'polish the gems from your chests'), ' → ', el('b', 'sell them at the market'), ' → ', el('b', 'fight in The Deep'), ' for better gear.')),
      ],
    },
    {
      key: 'gear', label: 'Pickaxes & weapons',
      render: () => {
        const pm = (m) => [m.damageMult ? `×${m.damageMult} damage` : null, m.swingSpeed ? `${Math.round((m.swingSpeed - 1) * 100)}% faster` : null,
          m.critChance ? `${Math.round(m.critChance * 100)}% crits` : null, m.shardMult ? `×${m.shardMult} shards` : null].filter(Boolean).join(' · ') || 'The starter';
        return [
          el('h3', 'Gear: pickaxes and weapons'),
          el('p.lead', 'Chests can also drop pickaxes and weapons. Press G to see your gear and equip it. Rarer gear is much stronger.'),
          el('div.bv-guide-fig', ...Object.values(PICKAXES).map((p) => stat(p.name, RARITIES[p.rarity].name, pm(p.mods), RARITIES[p.rarity].color))),
          el('div.bv-guide-fig', ...Object.values(WEAPONS).map((w) => stat(w.name, `${w.damage} dmg`, `${(1 / w.cooldown).toFixed(1)} hits/s · ${w.range} m reach · ${w.arc}° swing`, RARITIES[w.rarity].color))),
          el('ul',
            el('li', 'Your ', el('b', 'pickaxe'), ' works like an extra card that is always on — it stacks with your cards.'),
            el('li', 'Your ', el('b', 'weapon'), ' is what you swing in The Deep. A wide swing hits every monster in front of you.'),
            el('li', 'Sell spare gear at the Sell Counter or right in the gear panel.')),
        ];
      },
    },
    {
      key: 'deep', label: 'The Deep',
      render: () => [
        el('h3', 'The Deep: survive the rounds'),
        el('p.lead', `Monsters crawl out of the burrows in waves. Every round has more of them. Clear a round for bonus gold, and every ${ARENA.weaponDropEvery} rounds you earn a new weapon.`),
        el('div.bv-guide-fig', ...Object.values(MONSTERS).map((m) => stat(m.name, `${m.hp} HP`, `from round ${m.fromRound} · ${m.speed >= 3 ? 'fast' : m.speed >= 2.2 ? 'quick' : 'slow but hits hard'}${m.floats ? ' · floats' : ''}`))),
        el('ul',
          el('li', 'You have ', el('b', `${ARENA.playerHp} HP`), '. Stay out of reach for a few seconds and it slowly comes back.'),
          el('li', 'Monsters ', el('b', 'wind up'), ' before they hit — step back when you see it.'),
          el('li', 'Kills drop gold, ore shards and sometimes a raw gem.'),
          el('li', el('b', 'Leave any time'), ' through the tunnel you came in by — you keep everything you earned.'),
          el('li', `If you fall, you wake up back in the mine and lose ${Math.round(DEATH_PENALTY.gold * 100)}% of your gold and ${Math.round(DEATH_PENALTY.shards * 100)}% of your ore shards.`)),
      ],
    },
    {
      key: 'gems', label: 'Gems: polish & sell',
      render: () => [
        el('h3', 'Raw gems → polished gems → gold'),
        el('p.lead', 'Chests and The Deep drop raw gems. Raw gems sell for a little. Polish them first and they are worth about 3–4 times as much.'),
        el('div.bv-guide-fig', ...['quartz', 'amethyst', 'ruby', 'diamond'].map((id) => { const g = GEMS[id]; return stat(g.name, `${g.raw}g → ${g.polished}g`, `${RARITIES[g.rarity].name} · polish ${g.polishTime}s · ${g.polishCost} shards`, g.color); })),
        el('ul',
          el('li', el('b', 'Polishing Works'), `: put a raw gem in a polishing bay. ${POLISH.freeBays} bays are free, the ${POLISH.bays === 3 ? 'third' : 'last'} costs ${POLISH.bayCost}g. Gems keep polishing while you mine.`),
          el('li', el('b', MARKET.npcs.jeweler.name), ' — ', MARKET.npcs.jeweler.role),
          el('li', el('b', MARKET.npcs.collector.name), ' — ', MARKET.npcs.collector.role),
          el('li', el('b', MARKET.npcs.trader.name), ' — ', MARKET.npcs.trader.role, ' ', MARKET.traderCombos.map((c) => `${c.name} ×${c.mult}`).join(' · '), '.')),
      ],
    },
    {
      key: 'deeper', label: 'Digging deeper',
      render: () => [
        el('h3', 'Down to the Crystal Core'),
        el('p.lead', `Each tier has ${LAYERS.length} layers, each tougher than the last. Breach the Crystal Core to finish the tier — then the vault goes deeper with tougher, richer rocks.`),
        el('div.bv-guide-fig', el('div.bv-gflow', ...LAYERS.flatMap((L, i) => [i ? el('span.ar', '→') : null, el('span.box', `Layer ${i + 1}${L.isCore ? ' · Core' : ''} · ${L.hp.toLocaleString('en-US')} HP`)]).filter(Boolean))),
        el('ul',
          el('li', 'A good rhythm: ', el('b', 'mine'), ' → ', el('b', 'open the chest'), ' → ', el('b', 'equip / upgrade'), ' → ', el('b', 'sell spares'), ' → ', el('b', 'add machines'), '.'),
          el('li', 'The first Crystal Core always holds a ', el('b', { style: { color: RARITIES.legendary.color } }, 'legendary card'), '.'),
          el('li', 'Game running slow? ', kbd('Esc'), ' → Graphics → Low (or Safe). Want it prettier? Try High or Ultra.')),
      ],
    },
  ];

  let page = 0;
  function openGuide(chapter) {
    if (typeof chapter === 'string') page = Math.max(0, CHAPTERS.findIndex((c) => c.key === chapter));
    else if (typeof chapter === 'number') page = chapter;
    const fromTitle = !ctx.ui.isStarted();
    ctx.ui.openPanel({
      id: 'guide', title: 'How to Play', subtitle: 'Everything about the vault in two minutes', wide: true, accent: '#ffb347',
      footer: 'H opens this guide any time',
      onClose: () => { if (fromTitle && !ctx.ui.isStarted()) ctx.ui.showTitle(); },
      render(body, panel) {
        const ch = CHAPTERS[page];
        const nav = el('div.bv-guide-nav', ...CHAPTERS.map((c, i) => el(`button${i === page ? '.on' : ''}`, { 'data-test': `guide-${c.key}`, onclick: () => { page = i; panel.rerender(); } },
          el('span.n', String(i + 1)), el('span.l', c.label))));
        const go = (d) => { page = Math.max(0, Math.min(CHAPTERS.length - 1, page + d)); panel.rerender(); };
        const foot = el('div.bv-guide-foot',
          el('button.bv-btn', { disabled: page === 0, onclick: () => go(-1) }, '← Back'),
          el('div.dots', ...CHAPTERS.map((_, i) => el(`i${i === page ? '.on' : ''}`))),
          page < CHAPTERS.length - 1
            ? el('button.bv-btn.gold', { onclick: () => go(1) }, 'Next →')
            : el('button.bv-btn.good', { onclick: () => panel.close() }, fromTitle ? 'Got it' : 'Back to mining'));
        let content;
        try { content = ch.render(); } catch (err) { console.error('[tutorial]', err); content = [el('h3', ch.label)]; }
        body.appendChild(el('div.bv-guide', nav, el('div.bv-guide-page', ...content, foot)));
      },
    });
  }

  // ------------------------------------------------------------------ one-time tips
  const TIPS = {
    welcome: { icon: '⛏', title: 'Swing at the giant rock', text: 'Click or hold to swing. Every hit mines ore shards. Press H any time for the full guide.' },
    chest: { icon: '◈', title: 'The rock split open!', text: 'Walk into the gap and press E on the vault chest to see your three cards.' },
    cards: { icon: '🂠', title: 'Cards change how you mine', text: 'New cards jump straight into empty slots. Press Tab any time to swap them — or hit ⚡ Equip best.' },
    forge: { icon: '⚒', title: 'The Forge', text: 'Spend ore shards to raise a card one level. The exact upgrade is shown before you pay.' },
    fuser: { icon: '✦', title: 'The Card Fuser', text: 'Put in 3 cards of the same rarity and get 1 card of the next rarity. Auto-fill uses your spares first.' },
    shop: { icon: '◎', title: 'The Sell Counter', text: 'See what each card is worth, sell spares and duplicates, and spend gold on auto-miners.' },
    machine: { icon: '⚙', title: 'Place your machine', text: 'Walk to a glowing pad around the rock and press E. It mines while you do — even while you shop.' },
    weak: { icon: '✦', title: 'Weak spots', text: 'Fault Finder shows glowing gold spots on the rock. Hit them for big bonus damage.' },
    rarity: { icon: '★', title: 'A rare rock!', text: 'Rarer rocks show up less often, and their chests hold more gold, more shards and better cards.' },
    core: { icon: '❖', title: 'The Crystal Core', text: 'The heart of this tier. Breach it for a big reward — then the vault goes deeper.' },
    tunnels: { icon: '⛬', title: 'Tunnels in the cave wall', text: 'Three lantern-lit tunnels lead to The Deep, the Polishing Works and the Gem Market. Walk up and press E.' },
    gear: { icon: '⚔', title: 'New gear!', text: 'Chests can drop pickaxes and weapons. Press G to see and equip your gear.' },
    gems: { icon: '◆', title: 'Raw gems', text: 'Polish raw gems at the Polishing Works, then sell them at the Gem Market for much more gold.' },
    arena: { icon: '☠', title: 'The Deep', text: 'Monsters come in rounds. Swing to fight, step back when they wind up. Leave any time through the tunnel behind you.' },
    factory: { icon: '⚙', title: 'Polishing Works', text: 'Press E on a polishing bay and pick a raw gem. It keeps polishing while you mine.' },
    market: { icon: '⚖', title: 'Gem Market', text: 'Mara buys anything, Brann pays big for gem sets, Quill pays extra for rarity combos.' },
  };
  const box = el('div', { id: 'bv-tip' });
  ctx.ui.layer('feedback', 30).appendChild(box);
  let hideT = null;
  const queue = [];
  let showing = null;
  function show(id) {
    const T = TIPS[id];
    showing = id;
    box.innerHTML = '';
    box.append(
      el('div.tt', el('span.ic', T.icon), T.title),
      el('div.tx', T.text),
      el('div.tf', el('span', '', kbd('H'), ' full guide'), el('button', { onclick: () => hide() }, 'Got it')),
    );
    box.classList.add('show');
    clearTimeout(hideT);
    hideT = setTimeout(hide, 11000);
  }
  // a tip only makes sense while its moment lasts — the newest tip replaces the current one
  const STILL_TRUE = { chest: () => state.rock.phase === 'broken', welcome: () => state.stats.layersBroken === 0 };
  function hide() {
    box.classList.remove('show');
    clearTimeout(hideT);
    while (queue.length) { const next = queue.shift(); if (!STILL_TRUE[next] || STILL_TRUE[next]()) { setTimeout(() => show(next), 450); break; } }
  }
  function tip(id) {
    if (!TIPS[id] || state.flags.tips[id]) return;
    if (STILL_TRUE[id] && !STILL_TRUE[id]()) return;
    state.flags.tips[id] = true;
    ctx.save.save();
    show(id);
  }

  const ev = ctx.events;
  // a panel opened: keep only a tip about that panel (moved low); any other tip would just cover the panel
  const TIP_PANEL = { cards: 'chest', gear: 'chest', gems: 'chest', forge: 'forge', shop: 'shop', fuser: 'fuser' };
  ev.on('ui:panelOpen', ({ id }) => {
    box.classList.add('low'); box.classList.toggle('away', id === 'guide');
    if (showing && box.classList.contains('show') && TIP_PANEL[showing] !== id) setTimeout(() => { if (TIP_PANEL[showing] !== id) hide(); }, 0);
  });
  ev.on('ui:panelClose', () => box.classList.remove('low', 'away'));
  ev.on('game:start', () => { if (state.stats.layersBroken === 0) setTimeout(() => tip('welcome'), 1200); });
  ev.on('rock:break', () => tip('chest'));
  ev.on('chest:open', ({ gear, gems }) => {
    if (state.stats.chestsOpened <= 1) { tip('cards'); return; }
    if (gear?.length) tip('gear'); else if (gems?.length && !state.flags.tips.gems) tip('gems');
  });
  ev.on('ui:panelClose', ({ id }) => { if (id === 'chest' && state.stats.layersBroken >= 2 && ctx.zones?.current === 'mine') setTimeout(() => tip('tunnels'), 600); });
  ev.on('zone:enter', ({ id }) => { if (id === 'arena' || id === 'factory' || id === 'market') setTimeout(() => tip(id), 900); });
  ev.on('ui:panelOpen', ({ id }) => { if (id === 'forge') tip('forge'); if (id === 'shop') tip('shop'); if (id === 'fuser') tip('fuser'); });
  ev.on('machine:bought', () => tip('machine'));
  ev.on('card:equipped', ({ uid }) => { if (state.cards.find((c) => c.uid === uid)?.id === 'fault_finder') tip('weak'); });
  ev.on('rock:layerStart', ({ layerIndex, tier, fromLoad }) => {
    if (fromLoad) return;
    const L = layerDef(tier, layerIndex);
    if (L.isCore) tip('core'); else if (L.rockRarity !== 'common') tip('rarity');
  });

  return { openGuide, tip, chapters: CHAPTERS.map((c) => c.key) };
}
