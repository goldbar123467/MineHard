// BEDROCK VAULT — tutorial: Foreman Larry's guided tour + the illustrated How-to-Play guide + one-time tips. OWNER: tutorial agent.
//
//   ctx.tutorial.openGuide(chapter?)   the guide panel 'guide' (H key, title screen, pause menu); chapter = key or index
//   ctx.tutorial.openQuestLog(id?)     the quest log panel 'quests' (J key)
//   ctx.tutorial.tip(id)               a one-time tip (remembered in state.flags.tips)
//   ctx.tutorial.chapters              the guide's chapter keys
//   ctx.tutorial.quests                the quest engine (src/tutorial/engine.js) — src/ui/objectives.js reads it
//   ctx.tutorial.pip / .npc / .showMe() / .talk()
//
// The pieces (all in src/tutorial/): chain.js (the chapters + steps), engine.js (progress, rewards, quest:* events),
// pip.js (Larry's speech box: barks + conversations), pipModel.js (Larry in the world, mine spawn + Undertown entrance),
// waypoint.js (3D marker + edge arrow), spotlight.js (rings the button to press inside a panel), questlog.js (J),
// art.js (Larry's portrait + chapter pictures, assets/tutorial/<id>.* and assets/portraits/pip.* when present).
//
// Who talks when:
//   • The tour is on (not skipped, not finished): Larry speaks — chapter intros, each step's lines, praise when a step is
//     done. One-time tips the tour already covers are not shown (Larry says it his way when the step comes up); other tips
//     come from Larry too (a bark, or a one-line whisper beside an open panel). The tracker (#bv-objective, owned by
//     objectives.js) shows the quest step, the waypoint points at it and the spotlight rings the button to press.
//   • The tour is skipped or finished: the classic tip box (#bv-tip) shows the one-time tips, the tracker falls back to
//     objectives.js's free-play objectives, no waypoint / spotlight. Larry still chats when you press E on him.
// Every number in the guide is read from src/core/data.js, so the guide never goes out of date.

import { el, injectStyle } from './dom.js';
import {
  PLAYER, LAYERS, NO_MACHINE_HP_CAP, CARDS, RARITIES, MACHINES, MACHINE_ORDER, ROCK_RARITY, EQUIP_SLOTS, MAX_CARD_LEVEL, VEINS_PER_LAYER,
  cardText, cardUpgradeCost, machineStats, machineUnlockText, LEVEL_VALUE_MULT, layerDef, FUSE_COUNT, FUSE_NEXT,
  PICKAXES, WEAPONS, GEMS, MONSTERS, ARENA, DEATH_PENALTY, POLISH, MARKET,
  TOWN, ORES, ROCK_ORE, ROCK_TYPES, ORE_ECON, ORE_MARKET, RAILS, DAY, REPUTATION, CLIENTS, CONTRACTS, CREW_ROLES, CREW_RARITY,
  CREW_MAX_STARS, GACHA, MENTOR, TUNEUP, CAT, SEAM, MAX_MACHINE_LEVEL, SKILL_BRANCHES, GEM_POINTS, MINE_SERVICES, IDLE, LAYOUT,
} from '../core/data.js';
import { cardElement } from '../cards/cardArt.js';
import { kbd } from './ui.js';
import { createQuestEngine } from '../tutorial/engine.js';
import { createPipDialogue } from '../tutorial/pip.js';
import { createPipNpc } from '../tutorial/pipModel.js';
import { createWaypoint } from '../tutorial/waypoint.js';
import { createSpotlight } from '../tutorial/spotlight.js';
import { openQuestLog as renderQuestLog } from '../tutorial/questlog.js';
import { illustration } from '../tutorial/art.js';

const CSS = `
.bv-guide { display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 18px; min-height: 430px; }
.bv-guide-nav { display: flex; flex-direction: column; gap: 1px; border-right: 1px solid var(--bv-line); padding-right: 12px; max-height: calc(100vh - 190px); overflow-y: auto; scrollbar-width: thin; }
.bv-guide-nav button { all: unset; cursor: pointer; padding: 5px 10px; border-radius: 6px; color: var(--bv-muted); font-size: 13.5px; display: flex; gap: 10px; align-items: center; flex: none; }
.bv-guide-nav button .n { width: 20px; height: 20px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800;
  background: rgba(255,255,255,0.06); color: var(--bv-muted); flex: none; }
.bv-guide-nav button:hover { background: rgba(255,179,71,0.08); color: var(--bv-text); }
.bv-guide-nav button.on { background: rgba(255,179,71,0.16); color: var(--bv-amber); }
.bv-guide-nav button.on .n { background: var(--bv-amber); color: #1a1006; }
.bv-guide-nav .sec { flex: none; padding: 9px 10px 3px; font-size: 10.5px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--bv-muted); opacity: 0.75; }
.bv-guide-page { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.bv-guide-page h3 { margin: 0; font-size: 26px; color: var(--bv-text); letter-spacing: 0.02em; }
.bv-guide-page .lead { margin: 0; color: #d8cdbd; font-size: 16px; line-height: 1.5; max-width: 62ch; }
.bv-guide-page ul { margin: 0; padding-left: 20px; color: var(--bv-text); line-height: 1.55; font-size: 15px; }
.bv-guide-page li b { color: var(--bv-amber); font-weight: 700; }
.bv-guide-hero { position: relative; height: 118px; border-radius: 10px; overflow: hidden; border: 1px solid rgba(255,255,255,0.07); flex: none; }
.bv-guide-hero .bv-illus { position: absolute; inset: 0; }
.bv-guide-hero::after { content: ''; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(10,7,5,0.45), transparent 55%); pointer-events: none; }
.bv-guide-fig { display: flex; gap: 12px; flex-wrap: wrap; align-items: stretch; padding: 14px; border-radius: 10px; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,255,255,0.06); }
.bv-guide-foot { display: flex; justify-content: space-between; align-items: center; margin-top: auto; padding-top: 8px; }
.bv-guide-foot .dots { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; max-width: 60%; } .bv-guide-foot .dots i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,0.18); }
.bv-guide-foot .dots i.on { background: var(--bv-amber); }
.bv-gkeys { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; align-items: center; font-size: 15px; }
.bv-gkeys .k { text-align: right; white-space: nowrap; }
.bv-gstat { flex: 1 1 140px; min-width: 130px; padding: 10px 12px; border-radius: 8px; background: rgba(255,255,255,0.04); border-left: 3px solid var(--c, var(--bv-amber)); }
.bv-gstat .t { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--c, var(--bv-amber)); font-weight: 700; }
.bv-gstat .v { font-size: 20px; font-weight: 800; margin-top: 2px; } .bv-gstat .s { font-size: 13px; color: var(--bv-muted); margin-top: 2px; line-height: 1.35; }
.bv-gstat.sm { flex-basis: 120px; padding: 8px 10px; } .bv-gstat.sm .v { font-size: 17px; }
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
/* build mode and riding put their own HUD at the bottom centre: Larry's bark steps up above it */
#bv-pip.raise { bottom: 124px !important; }
@media (max-width: 760px) { .bv-guide { grid-template-columns: 1fr; } .bv-guide-nav { flex-direction: row; flex-wrap: wrap; border-right: 0; border-bottom: 1px solid var(--bv-line); padding: 0 0 8px; } .bv-guide-nav button .l, .bv-guide-nav .sec { display: none; } }
`;

const pct = (x) => `${Math.round(x * 100)}%`;
const hourText = (h) => (h === 12 ? '12:00 PM' : h > 12 ? `${h - 12}:00 PM` : `${h}:00 AM`);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Quest chapter (chain.js) → the How-to-Play chapter that explains it (quest log → "How to Play"). */
const QUEST_GUIDE = { mining: 'mine', deep: 'deep', gems: 'gems', undertown: 'undertown', business: 'contracts' };

/** One-time tips the tour already teaches (tip id → the chain step that covers it). While the tour is on, these are not
 *  shown: Larry says the same thing when that step comes up. They stay unseen, so they can still show after a skip. */
const TOUR_COVERS = {
  welcome: 'mine', chest: 'chest', cards: 'equip', forge: 'upgrade', shop: 'sell', machine: 'place',
  tunnels: 'visit-deep-enter', gear: 'visit-deep-gear', arena: 'visit-deep-enter',
  gems: 'visit-gems-works', factory: 'visit-gems-polish', market: 'visit-gems-sell',
  undertown: 'visit-town-enter', build: 'visit-town-track', shed: 'visit-town-cart', depot: 'visit-town-sell',
  office: 'visit-biz-contract', dayEnd: 'visit-biz-ledger', hall: 'visit-biz-pull', bunkhouse: 'visit-biz-assign',
};

export function createTutorial(ctx) {
  injectStyle('tutorial', CSS);
  const { state } = ctx;
  if (!state.flags.tips) state.flags.tips = {};

  // ------------------------------------------------------------------ guide chapters
  const stat = (t, v, s, c) => el('div.bv-gstat', { style: c ? { '--c': c } : {} }, el('div.t', t), el('div.v', v), s ? el('div.s', s) : null);
  const tile = (t, s, c) => el('div.bv-gstat.sm', { style: c ? { '--c': c } : {} }, el('div.t', t), el('div.s', s));
  const card = (id, level = 1) => { try { return cardElement({ id, level }, { size: 'sm' }); } catch { return el('div', CARDS[id]?.name || id); } };

  // `art` = the chapter picture (docs/IMAGEGEN.md, assets/tutorial/<art>.*) · `sec` starts a group in the side bar
  const CHAPTERS = [
    {
      key: 'start', label: 'Welcome & controls', art: 'welcome', sec: 'The mine',
      render: () => [
        el('h3', 'Welcome to the Bedrock Vault'),
        el('p.lead', 'You are underground with a pickaxe and a giant rock. Break it, loot the vault chest inside, and use what you find to dig faster — layer after layer, down to the Crystal Core.'),
        el('div.bv-guide-fig', el('div.bv-gkeys',
          el('span.k', kbd('W'), kbd('A'), kbd('S'), kbd('D')), el('span', 'Walk · hold Shift to sprint · Space to hop'),
          el('span.k', 'Mouse'), el('span', 'Look around (click the game to capture the mouse)'),
          el('span.k', 'Click'), el('span', 'Click the rock once — you keep mining while you stay next to it; walk away to stop'),
          el('span.k', kbd('F')), el('span', 'Auto-swing on/off — keeps swinging while you aim at the rock'),
          el('span.k', kbd('V')), el('span', 'Inspect your pickaxe — turn it over and admire it'),
          el('span.k', kbd('K')), el('span', 'Machine Workshop — skill trees for your machines, paid with gems'),
          el('span.k', kbd('M')), el('span', 'Machine Fleet — every pad at a glance, upgrade all affordable'),
          el('span.k', kbd('L')), el('span', 'Mining Journal — milestones that pay a little reward when you claim them'),
          el('span.k', kbd('P')), el('span', 'Photo mode — hides the HUD and your pickaxe for screenshots'),
          el('span.k', kbd('E')), el('span', 'Use things: the chest, the Forge, the Sell Counter, machine pads, tunnels, Foreman Larry'),
          el('span.k', kbd('Tab')), el('span', 'Your cards and the two equip slots'),
          el('span.k', kbd('G')), el('span', 'Your gear: pickaxes, weapons and gems'),
          el('span.k', kbd('J')), el('span', 'Quest log: Foreman Larry\'s tour, step by step'),
          el('span.k', kbd('B')), el('span', 'Lay minecart track (in Undertown)'),
          el('span.k', kbd('H')), el('span', 'This guide, any time'),
          el('span.k', kbd('Esc')), el('span', 'Back to mining · pause menu (volume, music, graphics)'),
        )),
        el('ul',
          el('li', el('b', MENTOR.name), ' shows you around. He stands by the path from the spawn to the rock — walk up and press ', kbd('E'), ' to chat.'),
          el('li', 'Now and then a ', el('b', 'rich seam'), ` — a glowing gold crack — opens on the rock. Hit it within ${SEAM.life} s for a burst of shards and a raw gem.`),
          el('li', el('b', CAT.name), ', the mine cat, wanders around the rock and naps by the Forge. Pet her (', kbd('E'), ') and she purrs: ', el('b', `+${Math.round(CAT.purr.shardMult * 100)}% ore shards for ${CAT.purr.duration} s`), '.'),
          el('li', 'The ', el('b', 'quest box'), ' (top right) always tells you the next step, and a ', el('b', 'glowing marker'), ' shows where to go.'),
          el('li', 'Your progress ', el('b', 'saves automatically'), ' in this browser.')),
      ],
    },
    {
      key: 'mine', label: 'Mining the rock', art: 'mining',
      render: () => {
        const L1 = layerDef(1, 0);
        return [
          el('h3', 'Mining the rock'),
          el('p.lead', `Aim at the rock and swing. Your starting pickaxe deals ${PLAYER.baseDamage} damage per swing and always works — even with no cards at all.`),
          el('div.bv-guide-fig',
            el('div.bv-gstat.bv-ghp', el('div.t', `Rock HP — ${VEINS_PER_LAYER} veins`), el('div.bar', ...Array.from({ length: VEINS_PER_LAYER }, (_, i) => el(`i${i < 1 ? '.gone' : ''}`))), el('div.s', 'The HP bar is split into veins. Each vein you break bursts off the rock — and may drop a raw gem.')),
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
            el('li', 'A banner announces each new rock; rare ones also glow in the HP bar.'),
            el('li', 'Each rock type also yields its own ', el('b', 'ore'), ' for the Ore Depot in Undertown.')),
        ];
      },
    },
    {
      key: 'cards', label: 'Chests & cards', art: 'cards',
      render: () => [
        el('h3', 'Vault chests & cards'),
        el('p.lead', 'Every chest holds gold and one card — cards come one at a time, so each one counts. Cards change how you mine. Each card says exactly what it does.'),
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
      key: 'forge', label: 'The Forge', art: 'forge',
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
      key: 'machines', label: 'Auto-miners', art: 'machines',
      render: () => [
        el('h3', 'Build machines that mine for you'),
        el('p.lead', 'Buy auto-miners at the Machine Workshop (the bench with the blueprints, or press K) — they drop straight onto a pad around the rock and keep working while you mine, shop and nap.'),
        el('div.bv-guide-fig', ...MACHINE_ORDER.map((t) => { const m = MACHINES[t]; const s = machineStats(t, 1); return stat(m.name, `${m.cost}g`, `${s.dps.toFixed(1)} damage/sec · ${machineUnlockText(t)}`); })),
        el('ul',
          el('li', el('b', 'One place for machines:'), ' the Machine Workshop (', kbd('K'), '). Every machine of a type shares one level, 1–50 — gold for each level, and every 10th level is a ', el('b', 'tier-up'), ' (gold + gems) where you pick a perk.'),
          el('li', el('b', 'Percussive maintenance:'), ' give a working machine a whack with your pickaxe — it runs ', el('b', `${Math.round(TUNEUP.speed * 100)}% faster`), ` for ${TUNEUP.duration} s (each machine can be tuned again after ${TUNEUP.cooldown} s).`),
          el('li', 'More pads: ', el('b', 'build sites'), ' (stakes and rope around the rock) become new pads once you dig deep enough — press ', kbd('E'), ' on one.'),
          el('li', 'Machines keep earning while you’re away — about half speed, for up to ', el('b', `${IDLE.capHours} hours`), '. A card tells you what they made when you come back.'),
          el('li', el('b', 'Overclock'), ' makes machines cycle faster, ', el('b', 'Foreman'), ' makes them hit harder.'),
          el('li', 'Every hit also knocks loose ', el('b', 'ore'), ' — it rides up the Mine Lift to Undertown.'),
          el('li', 'When a machine breaks the rock, the chest waits for you.')),
      ],
    },
    {
      key: 'workshop', label: 'Workshop & Services',
      render: () => [
        el('h3', 'The Machine Workshop: levels, tier-ups and parts'),
        el('p.lead', 'The Machine Workshop is the tinker’s bench between the start and the Sell Counter (press ', kbd('K'), ', or ', kbd('M'), ' for the overview). It is the only place machines get stronger. Every machine type has one level, 1–50, shared by every machine of that type.'),
        el('div.bv-guide-fig', ...SKILL_BRANCHES.map((b) => tile(`${b.glyph} ${b.name}`, { power: 'Harder hits — more damage per strike.', tempo: 'Faster cycles — more strikes a minute.', yield: 'More shards, more ore and lucky gem finds.' }[b.id] || '', b.color))),
        el('ul',
          el('li', el('b', 'Levels'), ' cost gold (a little more each time). Every 10th level is a ', el('b', 'tier-up'), ': gold plus gems — the machines get rebuilt (more damage, a faster beat, new parts) and you pick one perk: Power, Tempo or Yield.'),
          el('li', 'A raw gem is worth ', el('b', `${GEM_POINTS.raw} point`), ', a polished one ', el('b', `${GEM_POINTS.polished}`), ' — tier-ups at Lv 10 / 20 / 30 / 40 take common / rare / epic / epic points. ', el('b', 'Lv 50 is Mastery'), ' (a legendary gem): each machine type gets its own special trick.'),
          el('li', el('b', 'Machine Parts'), ': from Lv 10 a type has a socket for one machine card (any card with a machine effect: Overclock, Grease Can, Steam Valve, Thunder Core…). Its machine effect works there — and only there.'),
          el('li', 'The first tab is ', el('b', 'your pickaxe'), ': harder hits, faster swings, more shards, crits and the odd gem — and its mastery makes rich seams come more often and pay double.'),
          el('li', 'The blueprint on the bench glows when you can afford a skill. Mastered machines wear a ', el('b', 'gold star'), ' and a gold ring on their pad.')),
        el('h3', 'Mine Services & Decor'),
        el('p', 'Sold at the Sell Counter. ', el('b', MINE_SERVICES.vent.name || 'Ventilation'), ' fans clear the dust your rock-breaking raises (thick dust slows machines down); ',
          el('b', MINE_SERVICES.light.name || 'Lighting'), ' strings warm bulbs across the cave and every hit finds a few more shards. ',
          'The ', el('b', 'Decor'), ' tab sells cozy pieces for the cave — bunting, a bench, glowing mushrooms, lamp posts, crystals, a fountain — each one a little more shards. Sit on the bench a while (E) to get up Well Rested (faster swings), and toss a few shards in the fountain for a small blessing.'),
      ],
    },
    {
      key: 'rooms', label: 'Tunnels & rooms', art: 'tunnels', sec: 'Beyond the mine',
      render: () => [
        el('h3', 'Four tunnels lead out of the mine'),
        el('p.lead', 'Look for the lantern-lit tunnel mouths in the cave wall. Walk up and press E to go through — and press E at the tunnel behind you to come back.'),
        el('div.bv-guide-fig',
          stat('The Deep', 'Behind the rock', 'Monster rounds. Earn gold, shards, gems and weapons.', '#ff6a3d'),
          stat('Polishing Works', 'Past the Forge', 'Polish raw gems into valuable cut gems.', '#ffb347'),
          stat('Gem Market', 'Past the Sell Counter', 'Three traders buy your gems, each in their own way.', '#5ee0ff'),
          stat('Undertown', 'Behind the spawn', 'The company town: rails, ore, contracts and your crew.', '#ffd25e')),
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
      key: 'deep', label: 'The Deep', art: 'deep',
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
      key: 'gems', label: 'Gems: polish & sell', art: 'gems',
      render: () => [
        el('h3', 'Raw gems → polished gems → gold'),
        el('p.lead', 'Cracked veins, chests and The Deep drop raw gems. Raw gems sell for a little. Polish them first and they are worth about 3–4 times as much.'),
        el('div.bv-guide-fig', ...['quartz', 'amethyst', 'ruby', 'diamond'].filter((id) => GEMS[id]).map((id) => { const g = GEMS[id]; return stat(g.name, `${g.raw}g → ${g.polished}g`, `${RARITIES[g.rarity].name} · polish ${g.polishTime}s · ${g.polishCost} shards`, g.color); })),
        el('ul',
          el('li', el('b', 'Polishing Works'), `: put a raw gem in a polishing bay. ${POLISH.freeBays} bays are free, the ${POLISH.bays === 3 ? 'third' : 'last'} costs ${POLISH.bayCost}g. Gems keep polishing while you mine.`),
          el('li', el('b', MARKET.npcs.jeweler.name), ' — ', MARKET.npcs.jeweler.role),
          el('li', el('b', MARKET.npcs.collector.name), ' — ', MARKET.npcs.collector.role),
          el('li', el('b', MARKET.npcs.trader.name), ' — ', MARKET.npcs.trader.role, ' ', MARKET.traderCombos.map((c) => `${c.name} ×${c.mult}`).join(' · '), '.'),
          el('li', 'Every gem you own is on display in the ', el('b', 'Gem Vault'), ' in Undertown.')),
      ],
    },
    // ------------------------------------------------------------------ Undertown (round 3)
    {
      key: 'undertown', label: 'Undertown', art: 'undertown', sec: 'Undertown',
      render: () => [
        el('h3', 'Undertown: the company town'),
        el('p.lead', 'Turn around at the spawn: the tunnel right behind you leads to Undertown. The ore your machines knock loose comes up here — this is where the mine becomes a business.'),
        el('div.bv-guide-fig', ...Object.values(TOWN.buildings).map((b) => tile(b.name, b.blurb))),
        el('ul',
          el('li', 'Walk up to a door and press ', kbd('E'), ' to go in. The tunnel behind the entrance takes you back to the mine.'),
          el('li', `A day lasts ${Math.round(DAY.length / 60)} minutes of play (${hourText(DAY.startHour)} → ${hourText(DAY.endHour)}) — the clock is at the top left. Days pass in every room, not just in town.`),
          el('li', 'When a day ends, crew ', el('b', 'wages'), ' and cart ', el('b', 'upkeep'), ' are paid, and you get ', el('b', plural(GACHA.freeTicketsPerDay, 'free Crew Ticket')), '.'),
          el('li', el('b', MENTOR.name), ' waits by the entrance — press ', kbd('E'), ' to chat, or ', kbd('J'), ' for your quest log.')),
      ],
    },
    {
      key: 'rails', label: 'Rails & haul carts', art: 'rails',
      render: () => {
        const up = RAILS.upgrades;
        const top = (k) => up[k].mult[up[k].mult.length - 1];
        return [
          el('h3', 'Lay track, ride it, haul with it'),
          el('p.lead', 'The yard between the buildings is a grid. Each building has a station platform in front of its door — lay minecart track between them, then ride the line or let haul carts do the work.'),
          el('div.bv-guide-fig', el('div.bv-gkeys',
            el('span.k', kbd('B')), el('span', 'Build mode on / off (only in Undertown)'),
            el('span.k', 'Click'), el('span', `Lay one tile of track — ${RAILS.tileCost}g · hold and drag for a straight line`),
            el('span.k', 'Right-click / ', kbd('Q')), el('span', 'Remove track — you get all the gold back'),
            el('span.k', kbd('E')), el('span', `At a platform: ride to any stop your track connects (${RAILS.rideSpeed} m/s) · E or Esc hops off`),
          )),
          el('div.bv-guide-fig',
            stat('Haul cart', `${RAILS.cartCost[0]}g`, `more carts: ${RAILS.cartCost.slice(1).map((c) => `${c}g`).join(' · ')}`),
            stat('Each cart', `${RAILS.cart.capacity} ore`, `${RAILS.cart.speed} m/s · upgrades up to ×${top('speed')} speed and ×${top('capacity')} load`),
            stat('Upkeep', `${RAILS.upkeep}g / day`, 'per cart, paid when the day ends'),
            stat('Carts allowed', `${RAILS.maxCarts(1)} to ${RAILS.maxCarts(99)}`, 'one more every 2 reputation levels'),
          ),
          el('ul',
            el('li', 'Track can’t go on buildings, the sides of platforms or decorations — the ghost tile turns ', el('b', 'red'), '.'),
            el('li', 'Buy a cart at the ', el('b', 'Rail Shed'), ' and give it a route: ', el('b', 'Mine Lift → Ore Depot'), '. It loads at the Lift, rolls along your track and unloads into the Depot on its own.'),
            el('li', 'A ', el('b', 'Hauler'), ' from your crew rides along: faster carts that carry more.')),
        ];
      },
    },
    {
      key: 'ore_market', label: 'Ore & the Depot', art: 'ore_market',
      render: () => {
        const rocksFor = (ore) => Object.entries(ROCK_ORE).filter(([, o]) => o === ore).map(([r]) => ROCK_TYPES[r]?.name).filter(Boolean);
        const S = ORE_ECON.storage;
        return [
          el('h3', 'Sell ore at the Ore Depot'),
          el('p.lead', `Every hit on the rock knocks ore loose — ${ORE_ECON.perMachineDamage} ore per point of machine damage, a little from your own swings. Each rock type gives its own ore. It piles up at the Mine Lift; the Ore Depot sells it at today's price.`),
          el('div.bv-guide-fig', el('div.bv-gflow',
            el('span.box', 'Machines mine'), el('span.ar', '→'), el('span.box', 'Mine Lift'), el('span.ar', '→'), el('span.box', 'Haul cart on your track'),
            el('span.ar', '→'), el('span.box', 'Depot warehouse'), el('span.ar', '→'), el('span.box', 'Sell'))),
          el('div.bv-guide-fig', ...Object.entries(ORES).map(([id, o]) => { const r = rocksFor(id); return el('div.bv-gstat.sm', { style: { '--c': o.color } }, el('div.t', o.name), el('div.v', `${o.base}g`), el('div.s', r.length > 2 ? 'Crystal Cores' : r.join(' · ') || 'base price')); })),
          el('ul',
            el('li', `Prices drift every ${ORE_MARKET.tick} seconds — the chalkboard shows which way. Sell on the `, el('b', 'green arrows'), '.'),
            el('li', `Selling a lot of one ore at once pushes its price down (${ORE_MARKET.demand} units halve it); it recovers over a few minutes.`),
            el('li', 'Most days bring market news: ', ...ORE_MARKET.events.flatMap((e, i) => [i ? ' · ' : '', el('b', e.name), ` ×${e.mult}`]), '.'),
            el('li', `No track yet? You can sell straight from the Mine Lift, but you only keep ${pct(ORE_ECON.handHaulKeep)}.`),
            el('li', `The Lift holds ${S.lift.cap[0]} ore and the warehouse ${S.warehouse.cap[0]} — upgrade them for more room. Set `, el('b', 'auto-sell'), ' prices per ore, and a ', el('b', 'Clerk'), ' at the Depot counter gets better prices.')),
        ];
      },
    },
    {
      key: 'contracts', label: 'Contracts & reputation', art: 'contracts',
      render: () => {
        const R = REPUTATION;
        return [
          el('h3', 'Contracts at the Company Office'),
          el('p.lead', `The Office board always shows ${CONTRACTS.offers} contracts. Accept up to ${CONTRACTS.maxActive} at a time and finish each within ${CONTRACTS.deadlineDays[0]}–${CONTRACTS.deadlineDays[1]} days.`),
          el('div.bv-guide-fig',
            tile('Ore', 'Deliver ore from the Depot warehouse'),
            tile('Gems', 'Hand over polished gems'),
            tile('The Deep', 'Reach a round in The Deep'),
            tile('Layers', 'Break rock layers'),
            tile('Haul', 'Deliver ore by cart before the deadline')),
          el('div.bv-guide-fig', ...['easy', 'normal', 'hard'].map((d, i) => stat(d[0].toUpperCase() + d.slice(1), `+${CONTRACTS.rep[d]} rep`,
            CONTRACTS.tickets[d] ? `+ ${plural(CONTRACTS.tickets[d], 'Crew Ticket')} and gold` : 'and gold', ['#6ee39a', '#ffd25e', '#ff8a5a'][i]))),
          el('ul',
            el('li', `Contracts pay about ${CONTRACTS.rewardMult}× the market value of what they ask. Miss a deadline and you lose ${-CONTRACTS.failRep} reputation.`),
            el('li', 'Reputation earns titles — ', el('b', R.titles.slice(1, 4).join(' → ')), ' → … ', `— and every new level gives ${R.ticketsPerLevel} Crew Tickets and room for more carts.`),
            el('li', 'The ', el('b', 'Ledger'), ' tab shows each day’s income and costs: wages, cart upkeep, storage and track.'),
            el('li', 'Clients: ', Object.values(CLIENTS).map((c) => c.name).join(', '), '.')),
        ];
      },
    },
    {
      key: 'crew', label: 'Your crew', art: 'crew',
      render: () => {
        const rar = ['common', 'rare', 'epic', 'legendary'];
        return [
          el('h3', 'Give your crew jobs'),
          el('p.lead', 'Crew members from the Hiring Hall work the jobs you give them in the Bunkhouse. Each one boosts a part of your business — and earns a wage every day they work.'),
          el('div.bv-guide-fig', ...Object.values(CREW_ROLES).map((r) => tile(`${r.icon} ${r.name}`, `${r.jobName}: ${r.perk}`))),
          el('div.bv-guide-fig', ...rar.map((k) => stat(RARITIES[k]?.name || k, `+${pct(CREW_RARITY[k].perk)}`, `wage ${CREW_RARITY[k].wage}g / day`, RARITIES[k]?.color))),
          el('ul',
            el('li', `A duplicate adds a star (up to ${CREW_MAX_STARS}); each star adds a fifth more to the bonus. At ${CREW_MAX_STARS} stars a duplicate pays gold instead (${CREW_RARITY.common.dupeGold}–${CREW_RARITY.legendary.dupeGold}g).`),
            el('li', el('b', 'Benched'), ' crew cost nothing — only crew with a job draw a wage.'),
            el('li', 'The Bunkhouse shows each job’s wage next to what it earns you.')),
        ];
      },
    },
    {
      key: 'capsules', label: 'Crew Capsules', art: 'capsules',
      render: () => {
        const G = GACHA;
        return [
          el('h3', 'Hire crew with Crew Capsules'),
          el('p.lead', `At the Hiring Hall, one Crew Ticket opens one capsule with one crew member inside. Tickets come from contracts, reputation levels and ${plural(G.freeTicketsPerDay, 'free ticket')} a day — or ${G.ticketGold}g each.`),
          el('div.bv-guide-fig', ...Object.entries(G.odds).map(([k, p]) => stat(RARITIES[k]?.name || k, pct(p), 'chance per capsule', RARITIES[k]?.color))),
          el('ul',
            el('li', el('b', 'Pity'), `: at least an epic every ${G.pity.epicEvery} pulls, and a legendary is guaranteed by pull ${G.pity.legendaryAt} (from pull ${G.pity.softFrom} the chance climbs ${pct(G.pity.softStep)} each pull).`),
            el('li', `Ten tickets at once cost ${Math.round(G.tenPullGoldDiscount * G.tenPullTickets)}× the price of one.`),
            el('li', el('b', G.banners.featured.name), ` — ${G.banners.featured.blurb} When you roll epic or legendary there, it is a featured crew member ${pct(G.featuredShare)} of the time.`),
            el('li', `${MENTOR.name} gives you ${G.startTickets} tickets on your first visit. Capsules only ever cost in-game tickets and gold.`)),
        ];
      },
    },
    {
      key: 'deeper', label: 'Digging deeper', sec: 'The long run',
      render: () => [
        el('h3', 'Down to the Crystal Core'),
        el('p.lead', `Each tier has ${LAYERS.length} layers, each tougher than the last. Breach the Crystal Core to finish the tier — then the vault goes deeper with tougher, richer rocks.`),
        el('div.bv-guide-fig', el('div.bv-gflow', ...LAYERS.flatMap((L, i) => [i ? el('span.ar', '→') : null, el('span.box', `Layer ${i + 1}${L.isCore ? ' · Core' : ''} · ${L.hp.toLocaleString('en-US')} HP`)]).filter(Boolean))),
        el('ul',
          el('li', 'A good rhythm: ', el('b', 'mine'), ' → ', el('b', 'open the chest'), ' → ', el('b', 'equip / upgrade'), ' → ', el('b', 'sell spares'), ' → ', el('b', 'add machines'), '.'),
          el('li', 'Until your first machine is on a pad, no rock (except a Crystal Core) has more than ', el('b', `${NO_MACHINE_HP_CAP.toLocaleString('en-US')} HP`), ' — your pickaxe can always get through.'),
          el('li', 'The first Crystal Core always holds a ', el('b', { style: { color: RARITIES.legendary.color } }, 'legendary card'), '.'),
          el('li', 'Game running slow? ', kbd('Esc'), ' → Graphics → Low (or Safe). Want it prettier? Try High or Ultra.')),
      ],
    },
  ];

  let page = 0;
  function openGuide(chapter) {
    if (typeof chapter === 'string') page = Math.max(0, CHAPTERS.findIndex((c) => c.key === chapter));
    else if (typeof chapter === 'number') page = Math.max(0, Math.min(CHAPTERS.length - 1, chapter));
    const fromTitle = !ctx.ui.isStarted();
    ctx.ui.openPanel({
      id: 'guide', title: 'How to Play', subtitle: 'Everything about the vault — and the town below it', wide: true, accent: '#ffb347',
      footer: 'H opens this guide any time · J opens the quest log',
      onClose: () => { if (fromTitle && !ctx.ui.isStarted()) ctx.ui.showTitle(); },
      render(body, panel) {
        const ch = CHAPTERS[page];
        const nav = el('div.bv-guide-nav', ...CHAPTERS.flatMap((c, i) => [
          c.sec ? el('div.sec', c.sec) : null,
          el(`button${i === page ? '.on' : ''}`, { 'data-test': `guide-${c.key}`, onclick: () => { page = i; panel.rerender(); } },
            el('span.n', String(i + 1)), el('span.l', c.label)),
        ]));
        const go = (d) => { page = Math.max(0, Math.min(CHAPTERS.length - 1, page + d)); panel.rerender(); };
        const foot = el('div.bv-guide-foot',
          el('button.bv-btn', { disabled: page === 0, onclick: () => go(-1) }, '← Back'),
          el('div.dots', ...CHAPTERS.map((_, i) => el(`i${i === page ? '.on' : ''}`))),
          page < CHAPTERS.length - 1
            ? el('button.bv-btn.gold', { onclick: () => go(1) }, 'Next →')
            : el('button.bv-btn.good', { onclick: () => panel.close() }, fromTitle ? 'Got it' : 'Back to mining'));
        let content;
        try { content = ch.render(); } catch (err) { console.error('[tutorial]', err); content = [el('h3', ch.label)]; }
        let hero = null;
        if (ch.art) { try { hero = el('div.bv-guide-hero', illustration(ctx, ch.art)); } catch { hero = null; } }
        body.appendChild(el('div.bv-guide', nav, el('div.bv-guide-page', hero, ...content, foot)));
      },
    });
  }

  // ------------------------------------------------------------------ the tour: engine, Larry, waypoint, spotlight
  // Each piece is optional: if one fails to build, the guide, the tips and the classic objectives still work.
  let acc = 1;          // seconds since the last tour refresh (set to 1 to refresh on the next frame)
  let lastStep = null;  // the step the waypoint / Larry last pointed at
  let raised = false;   // Larry's bark lifted above the rails build / ride HUD
  const safe = (label, fn) => { try { return fn(); } catch (err) { console.error(`[tutorial] ${label} failed`, err); return null; } };
  const quests = safe('quest engine', () => createQuestEngine(ctx, { onAdvance, onSkip, onRestart }));
  const pip = safe('Larry dialogue', () => createPipDialogue(ctx, { onShowMe: () => showMe(), onQuestLog: () => openQuestLog() }));
  const npc = safe('Larry model', () => createPipNpc(ctx));
  const wp = safe('waypoint', () => createWaypoint(ctx));
  const spot = safe('spotlight', () => createSpotlight(ctx));
  const tourOn = () => { try { return !!quests?.active(); } catch { return false; } };
  const curStep = () => { try { return tourOn() ? quests.current() : null; } catch { return null; } };
  const stillStep = (id) => () => curStep()?.s.id === id;

  // Larry in the world: E to chat (mine, by the path from the spawn; Undertown, by the entrance). Small radius, low
  // priority, so he never steals E from the chest, a pad or a station.
  if (npc && ctx.interact?.register) {
    for (const zone of ['mine', 'undertown']) {
      const p = npc.position(zone);
      if (!p) continue;
      safe('Larry interactable', () => {
        ctx.interact.register({
          id: `pip-${zone}`, zone, position: new ctx.THREE.Vector3(p.x, 0.4, p.z), radius: 2.1, priority: -1,
          prompt: () => `Talk to ${MENTOR.name}`, onInteract: () => talk(),
        });
        ctx.addCollider?.({ x: p.x, z: p.z, r: 0.42, zone });
      });
    }
  }

  /** The lines for a step that just came up (its `say`), the last one with "Show me" when there is something to show. */
  function stepLines(s) {
    const lines = (s.say && s.say.length ? s.say : [s.text]).map((t) => ({ text: t }));
    const showable = !!(s.show || s.target);
    if (showable) lines[lines.length - 1].showMe = true;
    for (const l of lines) l.still = stillStep(s.id);
    return lines;
  }

  function onAdvance({ finished, chapters, next, reason, cascade }) {
    acc = 1;
    if (!pip) return;
    const quiet = reason === 'restart' || reason === 'resume';
    const lines = [];
    const done = finished.filter((f) => !f.skipped);
    if (quiet) {
      if (done.length) lines.push(`You've already done ${plural(done.length, 'step')} of this — I ticked ${done.length === 1 ? 'it' : 'them'} off.`);
    } else if (done.length) {
      const last = done[done.length - 1];
      lines.push(cascade && done.length > 1 ? `${last.s.praise || 'Nicely done!'} (And ${done.length - 1} more already done!)` : (last.s.praise || 'Nicely done!'));
    }
    for (const c of chapters) {
      if (c.ch.outro) lines.push(c.ch.outro);
      const nextCh = quests.chapters[quests.chapters.indexOf(c.ch) + 1];
      if (nextCh && next?.ch === nextCh) lines.push(...(nextCh.intro || []));
    }
    if (chapters.length) npc?.cheer();
    if (!next && quests.state().complete) {
      state.flags.tutorialDone = true;
      lines.push('That\'s the whole tour. Press *J* any time to look back, or come and chat — I\'m always around.');
    }
    if (next) lines.push(...stepLines(next.s));
    // restart / resume: Larry's own lines (onRestart / resumeTour) come first — queue after them, don't cut them off
    if (lines.length) pip.say(lines, { interrupt: !quiet });
  }
  function onSkip() {
    pip?.hide();
    wp?.set(null);
    spot?.set(null);
    ctx.ui.toast?.('Tour skipped — press J any time to turn it back on', 'info', 3600);
  }
  function onRestart() {
    const cur = quests.current();
    if (cur && pip) pip.say([...(cur.ch.intro || []), ...stepLines(cur.s)], { interrupt: true });
    npc?.wave();
    acc = 1;
  }

  /** "Show me": the step's own demo (opens a panel) or a pulse on the waypoint, with Larry pointing at it. */
  function showMe() {
    const cur = quests?.current();
    if (!cur) return;
    if (ctx.ui.isPanelOpen('quests') || ctx.ui.isPanelOpen('pip')) ctx.ui.closePanel();
    const s = cur.s;
    if (s.show) { safe('show me', () => s.show(ctx)); return; }
    const tg = quests.target();
    if (tg && wp) {
      wp.set(tg);
      wp.pulse();
      if ((ctx.zones?.current ?? 'mine') === tg.zone) npc?.point(tg.x, tg.z);
      pip?.say({ text: tg.routeText || `Follow the marker: *${tg.label}*.`, still: stillStep(s.id) }, { key: 'showme', interrupt: true });
      return;
    }
    pip?.say({ text: quests.hint(s), still: stillStep(s.id) }, { key: 'showme', interrupt: true });
  }

  /** E on Larry: a short conversation about where you are in the tour. */
  /** A bit of cozy chatter that notices what's going on in your mine. */
  function chatLine() {
    const st = ctx.state;
    const hats = { helmet: 'hard hat', flowers: 'flower crown', crown: 'little crown' };
    const has = (t) => (st.machines || []).some((m) => m.type === t);
    const pool = [
      'Biscuit naps by the Forge most days. Warmest spot in the vault, that.',
      'Give a slow machine a whack. Works on most things. Not on cats.',
      'Polished gems count triple at the Workshop. Patience pays, lad.',
      'They say the Crystal Core hums if you put your ear to it. I tried. It doesn\'t.',
      'A cozy mine\'s a busy mine. Put some bunting up — the crew love it.',
      'Keep an eye out for gold seams on the rock. They don\'t hang about.',
      'Those glowworms on the ceiling? Been there longer than I have. And that\'s saying something.',
    ];
    const worn = st.cat?.hats?.worn;
    if (worn) pool.push(`Is that... Biscuit in a ${hats[worn] || 'hat'}? Don't tell her I laughed.`, `Biscuit's ${hats[worn] || 'hat'} suits her. She knows it, too.`);
    if ((st.mine?.rail || 0) > 0) pool.push('Saw Biscuit riding the ore carts again. Free ride, that one.', 'Those little carts go round and round all day. Same as me, really.');
    if (has('blaster')) pool.push('Mind your ears near that Blast Rig. My hearing\'s not been the same since \'82.');
    if (has('magnet')) pool.push('That crane\'s magnet pulled my belt buckle clean off yesterday.');
    if (has('resonator')) pool.push('The Resonator\'s hum puts me right to sleep. In a good way.');
    if (st.decor?.owned?.fountain) pool.push('Toss a shard in the fountain — my wish came true once. Well, half of it.');
    if (st.decor?.owned?.bench) pool.push('Have a sit on the bench now and then. Best seat in the house.');
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function talk() {
    if (!pip) return;
    npc?.wave();
    const more = () => pip.talk({ lines: [chatLine()], choices: [{ label: 'More!', test: 'pip-more', act: more }, { label: 'Bye!', kind: 'primary', test: 'pip-bye' }] });
    const chat = { label: 'Chat', test: 'pip-chat', act: more };
    const t = quests?.state();
    const guide = (label = 'How to Play') => ({ label, act: () => openGuide(guideKeyFor()), test: 'pip-guide' });
    const log = { label: 'Quest log', act: () => openQuestLog(), test: 'pip-questlog' };
    const bye = { label: 'Bye!', kind: 'primary', test: 'pip-bye' };
    if (!quests || !t) { pip.talk({ lines: [`I'm ${MENTOR.name}. Press *H* for the full guide any time!`], choices: [guide(), bye] }); return; }
    if (t.skipped) {
      pip.talk({
        lines: ['Doing it your own way, eh? Good on you.', 'If you want the tour back, just say the word — I\'ll pick up right where we left off.'],
        choices: [{ label: 'Turn the tour back on', kind: 'good', test: 'pip-resume', act: () => resumeTour() }, guide(), bye],
      });
      return;
    }
    const cur = curStep();
    if (!cur) {
      const o = ctx.objectives?.current?.();
      pip.talk({
        lines: ['You\'ve done the whole tour — you\'re the Foreman now!', o?.t ? `If you're stuck for ideas: *${o.t}*. ${o.h || ''}`.trim() : 'Dig deeper, take contracts, hire a crew. The vault is yours.'],
        choices: [chat, log, guide(), bye],
      });
      return;
    }
    const p = quests.progress(cur.ch.id);
    const tg = quests.target();
    pip.talk({
      lines: [`Chapter ${cur.ch.n}, *${cur.ch.title}* — ${p.done} of ${p.total} done.`, `Next up: *${cur.s.text}*. ${quests.hint(cur.s)}${tg?.routeText ? ` ${tg.routeText}` : ''}`],
      choices: [{ label: 'Show me', kind: 'primary', test: 'pip-showme', act: () => showMe() }, chat, log, guide(), { label: 'Bye!', test: 'pip-bye' }],
    });
  }

  function resumeTour() {
    if (!quests) return;
    quests.resume();
    const cur = curStep();
    if (cur) pip?.say([{ text: 'Right then, where were we…' }, ...stepLines(cur.s)], { interrupt: true });
    acc = 1;
  }
  function guideKeyFor() { const cur = quests?.current(); return (cur && QUEST_GUIDE[cur.ch.id]) || 'start'; }

  function openQuestLog(chapterId) {
    if (!quests) { openGuide(); return null; }
    return renderQuestLog(ctx, quests, {
      onShowMe: () => showMe(),
      onSkipAll: () => quests.skipAll(),
      onRestart: () => quests.restart(),
      onResume: () => resumeTour(),
      onTalk: () => talk(),
      onGuide: () => openGuide(guideKeyFor()),
    }, chapterId);
  }

  // ------------------------------------------------------------------ one-time tips
  const TIPS = {
    welcome: { icon: '⛏', title: 'Swing at the giant rock', text: 'Walk up and click the rock once — you keep mining while you stay next to it. Every hit mines ore shards. Press H any time for the full guide.' },
    chest: { icon: '◈', title: 'The rock split open!', text: 'Walk into the gap and press E on the vault chest to see your new card.' },
    cards: { icon: '🂠', title: 'Cards change how you mine', text: 'New cards jump straight into empty slots. Press Tab any time to swap them — or hit ⚡ Equip best.' },
    forge: { icon: '⚒', title: 'The Forge', text: 'Spend ore shards to raise a card one level. The exact upgrade is shown before you pay.' },
    fuser: { icon: '✦', title: 'The Card Fuser', text: `Put in ${FUSE_COUNT} cards of the same rarity and get 1 card of the next rarity. Auto-fill uses your spares first.` },
    workshop: { icon: '✦', title: 'The Machine Workshop', text: 'The one place machines get stronger: buy them, level them with gold, tier them up with gems every 10 levels. Every machine of a type shares its level.' },
    shop: { icon: '◎', title: 'The Sell Counter', text: 'See what each card is worth and sell spares and duplicates for gold. Machines are bought at the Machine Workshop (K).' },
    machine: { icon: '⚙', title: 'Place your machine', text: 'Walk to a glowing pad around the rock and press E. It mines while you do — even while you shop.' },
    weak: { icon: '✦', title: 'Weak spots', text: 'Fault Finder shows glowing gold spots on the rock. Hit them for big bonus damage.' },
    rarity: { icon: '★', title: 'A rare rock!', text: 'Rarer rocks show up less often, and their chests hold more gold, more shards and better cards.' },
    core: { icon: '❖', title: 'The Crystal Core', text: 'The heart of this tier. Breach it for a big reward — then the vault goes deeper.' },
    tunnels: { icon: '⛬', title: 'Tunnels in the cave wall', text: 'Lantern-lit tunnels lead to The Deep, the Polishing Works, the Gem Market and — right behind the spawn — Undertown. Walk up and press E.' },
    gear: { icon: '⚔', title: 'New gear!', text: 'Chests can drop pickaxes and weapons. Press G to see and equip your gear.' },
    gems: { icon: '◆', title: 'Raw gems', text: 'Polish raw gems at the Polishing Works, then sell them at the Gem Market for much more gold.' },
    arena: { icon: '☠', title: 'The Deep', text: 'Monsters come in rounds. Swing to fight, step back when they wind up. Leave any time through the tunnel behind you.' },
    factory: { icon: '⚙', title: 'Polishing Works', text: 'Press E on a polishing bay and pick a raw gem. It keeps polishing while you mine.' },
    market: { icon: '⚖', title: 'Gem Market', text: 'Mara buys anything, Brann pays big for gem sets, Quill pays extra for rarity combos.' },
    // Undertown
    undertown: { icon: '🏘', title: 'Undertown', text: 'The company town. Ore from your machines comes up the Mine Lift; press B to lay minecart track to the Ore Depot. E at a door goes in.' },
    build: { icon: '▦', title: 'Track build mode', text: `Click to lay track (${RAILS.tileCost}g a tile), hold and drag for a line, right-click or Q to remove it (full refund). Connect the platforms in front of the buildings. B again to stop.` },
    shed: { icon: '🛒', title: 'The Rail Shed', text: `Buy a haul cart (${RAILS.cartCost[0]}g) and route it Mine Lift → Ore Depot. It hauls ore on its own along your track.` },
    depot: { icon: '⚖', title: 'The Ore Depot', text: 'Prices move all day — sell on the green arrows. Selling a lot of one ore at once pushes its price down for a while.' },
    office: { icon: '📜', title: 'The Company Office', text: 'Accept contracts for gold, reputation and Crew Tickets. Finish them before the deadline!' },
    hall: { icon: '🎟', title: 'The Hiring Hall', text: `One Crew Ticket opens one capsule. The odds and pity are shown here — a legendary is guaranteed by pull ${GACHA.pity.legendaryAt}.` },
    bunkhouse: { icon: '🛏', title: 'The Bunkhouse', text: 'Give each crew member a job. Only crew with a job draw a wage.' },
    dayEnd: { icon: '📒', title: 'A day is done', text: 'Wages and cart upkeep were paid. The Ledger at the Company Office shows the day’s income and costs.' },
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
    if (tourOn() && pip) {
      // the tour is on: a covered tip waits (Larry teaches it with its step); any other tip comes from Larry himself
      const covers = TOUR_COVERS[id];
      if (covers && quests.stepStatus(covers) !== 'done' && quests.stepStatus(covers) !== 'skipped') return;
      if (covers) { state.flags.tips[id] = true; ctx.save.save(); return; } // already learned on the tour
      state.flags.tips[id] = true;
      ctx.save.save();
      const T = TIPS[id];
      const text = `*${T.title}.* ${T.text}`;
      if (!(ctx.ui.isPanelOpen() && pip.whisper(text))) pip.say({ text, still: STILL_TRUE[id] || null }, { key: `tip-${id}` });
      return;
    }
    state.flags.tips[id] = true;
    ctx.save.save();
    show(id);
  }

  const ev = ctx.events;
  // a panel opened: keep only a tip about that panel (moved low); any other tip would just cover the panel
  const TIP_PANEL = { cards: 'chest', gear: 'chest', gems: 'chest', forge: 'forge', shop: 'shop', fuser: 'fuser', workshop: 'workshop', shed: 'shed', depot: 'depot', office: 'office', hall: 'hall', bunkhouse: 'bunkhouse' };
  ev.on('ui:panelOpen', ({ id }) => {
    box.classList.add('low'); box.classList.toggle('away', id === 'guide');
    if (showing && box.classList.contains('show') && TIP_PANEL[showing] !== id) setTimeout(() => { if (TIP_PANEL[showing] !== id) hide(); }, 0);
  });
  ev.on('ui:panelClose', () => box.classList.remove('low', 'away'));
  ev.on('rock:break', () => tip('chest'));
  ev.on('chest:open', ({ gear, gems }) => {
    if (state.stats.chestsOpened <= 1) { tip('cards'); return; }
    if (gear?.length) tip('gear'); else if (gems?.length && !state.flags.tips.gems) tip('gems');
  });
  ev.on('ui:panelClose', ({ id }) => { if (id === 'chest' && state.stats.layersBroken >= 2 && (ctx.zones?.current ?? 'mine') === 'mine') setTimeout(() => tip('tunnels'), 600); });
  ev.on('zone:enter', ({ id }) => { if (id === 'arena' || id === 'factory' || id === 'market' || id === 'undertown') setTimeout(() => tip(id), 900); });
  const PANEL_TIPS = { forge: 'forge', shop: 'shop', fuser: 'fuser', workshop: 'workshop', shed: 'shed', depot: 'depot', office: 'office', hall: 'hall', bunkhouse: 'bunkhouse' };
  ev.on('ui:panelOpen', ({ id }) => { if (PANEL_TIPS[id]) tip(PANEL_TIPS[id]); });
  ev.on('machine:bought', () => tip('machine'));
  ev.on('card:equipped', ({ uid }) => { if (state.cards.find((c) => c.uid === uid)?.id === 'fault_finder') tip('weak'); });
  ev.on('rock:layerStart', ({ layerIndex, tier, fromLoad }) => {
    if (fromLoad) return;
    const L = layerDef(tier, layerIndex);
    if (L.isCore) tip('core'); else if (L.rockRarity !== 'common') tip('rarity');
  });
  ev.on('rails:build', ({ on }) => { if (on) tip('build'); });
  ev.on('day:end', () => setTimeout(() => tip('dayEnd'), 1500));

  // Crew Tickets for the first visit to the Hiring Hall (data.GACHA.startTickets — "given by the tutorial"): when the
  // tour's capsule step comes up, or the Hall opens for the first time (a skipped tour gets them too). Paid once, ever.
  function grantStartTickets() {
    if (!quests || !(GACHA.startTickets > 0)) return;
    const r = quests.grant({ tickets: GACHA.startTickets }, 'startTickets');
    if (r) { ctx.save?.save?.(); ctx.ui.toast?.(`${MENTOR.name} gave you ${GACHA.startTickets} Crew Tickets!`, 'good', 3200); }
  }
  ev.on('ui:panelOpen', ({ id }) => { if (id === 'hall') grantStartTickets(); });

  // ------------------------------------------------------------------ start / resume
  ev.on('game:start', () => {
    if (quests) safe('tour begin', () => quests.begin());
    acc = 1;
    setTimeout(() => {
      const t = quests?.state();
      const cur = curStep();
      if (!cur || !pip) {
        if (!t || t.skipped || t.complete) { if (state.stats.layersBroken === 0) tip('welcome'); }
        return;
      }
      npc?.wave();
      if (!t.seen.intro) {
        t.seen.intro = 1;
        ctx.save?.save?.();
        pip.say([...(cur.ci === 0 && cur.si === 0 ? cur.ch.intro || [] : ['Back to work! Let\'s pick up the tour.']), ...stepLines(cur.s)]);
      } else {
        pip.say([{ text: `Welcome back! Chapter ${cur.ch.n}, *${cur.ch.title}*.` }, ...stepLines(cur.s)]);
      }
    }, 1200);
  });

  // ------------------------------------------------------------------ "DO THIS NOW" banner + Larry's reminders (beta)
  // While the tour runs, a banner at the top always says exactly what to do next (chapter · step n of m, the step, and
  // how: which key / where / "click the glowing button"). If you stay on a step for a while, Larry says it again.
  injectStyle('bv-dothis', `
#bv-dothis { position: absolute; left: 50%; top: 112px; transform: translate(-50%, -6px); min-width: 340px; max-width: 620px; padding: 9px 18px 10px;
  border-radius: 14px; text-align: center; pointer-events: none; opacity: 0; transition: opacity .3s, transform .3s;
  background: linear-gradient(180deg, rgba(58,40,18,0.96), rgba(32,22,12,0.96)); border: 2px solid #ffc35a;
  box-shadow: 0 0 0 4px rgba(255,195,90,0.18), 0 10px 30px rgba(0,0,0,0.55); font-family: var(--bv-font, system-ui, sans-serif); color: #f6ebd9; }
#bv-dothis.on { opacity: 1; transform: translate(-50%, 0); animation: bv-dothis-glow 2.2s ease-in-out infinite; }
@keyframes bv-dothis-glow { 0%,100% { box-shadow: 0 0 0 4px rgba(255,195,90,0.18), 0 10px 30px rgba(0,0,0,0.55); } 50% { box-shadow: 0 0 0 7px rgba(255,195,90,0.32), 0 10px 30px rgba(0,0,0,0.55); } }
#bv-dothis .k { font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #ffc35a; }
#bv-dothis .t { font-size: 19px; font-weight: 800; margin-top: 2px; }
#bv-dothis .h { font-size: 13px; color: #e2d3bd; margin-top: 3px; }
#bv-dothis .h b { color: #ffd27a; }
#bv-dothis.inpanel { top: auto; bottom: 8px; min-width: 300px; padding: 6px 14px 7px; }
#bv-dothis.inpanel .t { font-size: 16px; }
body.bv-photo #bv-dothis { display: none; }
body.bv-guided #bv-objective { display: none !important; }`);
  const dt = { k: el('div.k'), t: el('div.t'), h: el('div.h') };
  const dothis = el('div', { id: 'bv-dothis', 'data-test': 'tour-dothis' }, dt.k, dt.t, dt.h);
  safe('banner', () => ctx.ui.layer('dothis', 27).appendChild(dothis));
  let dothisKey = '', stepT = 0, nagT = 0;
  function updateBanner(cur) {
    const on = !!cur && ctx.ui.isStarted?.() !== false && !document.querySelector('.bv-pause, .bvsf-wrap') && !ctx.photo?.active?.();
    dothis.classList.toggle('on', on);
    document.body.classList.toggle('bv-guided', on);   // cozy HUD: the quest card says the same thing — hide it meanwhile
    if (!on) { dothisKey = ''; return; }
    const panelOpen = !!ctx.ui.currentPanel?.();
    const ringing = !!spot?.active;
    let how = '';
    try { how = typeof cur.s.how === 'function' ? cur.s.how(ctx) : (cur.s.how || ''); } catch { how = ''; }
    if (!how) how = safe('hint', () => quests.hint?.(cur.s)) || (typeof cur.s.hint === 'string' ? cur.s.hint : '');
    if (ringing) how = '👉 Click the glowing button';
    const k = `Chapter ${cur.ch.n} · step ${cur.si + 1} of ${cur.ch.steps.length}`;
    const key = `${k}|${cur.s.text}|${how}|${panelOpen}`;
    if (key === dothisKey) return;
    dothisKey = key;
    dt.k.textContent = `Do this now · ${k}`;
    dt.t.textContent = `${cur.s.icon ? `${cur.s.icon} ` : ''}${cur.s.text}`;
    dt.h.textContent = how;
    dothis.classList.toggle('inpanel', panelOpen);
  }
  function nag(cur, dtS) {
    if (!cur || !pip) return;
    stepT += dtS; nagT -= dtS;
    if (stepT < 28 || nagT > 0 || pip.mode === 'talk' || ctx.ui.currentPanel?.()) return;
    nagT = 40;
    const lines = stepLines(cur.s);
    pip.say([{ ...lines[lines.length - 1], text: `Still need you to: ${cur.s.text.toLowerCase()}. ${lines[lines.length - 1].text}` }], { interrupt: false });
  }

  // ------------------------------------------------------------------ per frame
  // Idle cost: Larry's box, the spotlight and the waypoint all return early when they have nothing to show; the tour
  // state (waypoint target, spotlight spec, Larry's raise class) is refreshed 4×/s, with DOM writes only on change.
  function refresh() {
    const cur = curStep();
    const id = cur ? cur.s.id : null;
    if (id !== lastStep) {
      lastStep = id; stepT = 0; nagT = 0;
      if (id === 'visit-biz-pull') grantStartTickets();
      if (cur && npc && ctx.ui.isStarted()) {
        const tg = safe('target', () => quests.target());
        if (tg && tg.zone === (ctx.zones?.current ?? 'mine')) npc.point(tg.x, tg.z);
      }
    }
    if (wp) wp.set(cur ? safe('target', () => quests.target()) : null);
    if (spot) spot.set(cur?.s.spot ? { key: cur.s.id, ...cur.s.spot } : null);
    safe('banner', () => updateBanner(cur));
    safe('nag', () => nag(cur, 0.25));
    if (pip) {
      const want = !!(ctx.rails?.building || ctx.rails?.riding);
      if (want !== raised) { raised = want; pip.el.classList.toggle('raise', want); }
    }
  }
  function update(dt, t) {
    if (pip) { pip.update(dt); npc?.talking(pip.mode === 'talk'); }
    npc?.update(dt, t);
    acc += dt;
    if (acc >= 0.25) { acc = 0; safe('refresh', refresh); }
    spot?.update(dt);
    wp?.update(dt, t);
  }

  return {
    openGuide, openQuestLog, tip, update, showMe, talk,
    chapters: CHAPTERS.map((c) => c.key),
    quests, pip, npc, waypoint: wp, spotlight: spot,
  };
}
