// BEDROCK VAULT — gems: Polishing Works (bays) + Gem Market (NPC buyers, sets, rarity combos) + gem bag / HUD.
// OWNER: gems agent. Files: gemArt.js (icons + 3D gems), pricing.js (rules), polishing.js (factory), npcs.js +
// market.js (market), bag.js (bag view + HUD).
//
//   ctx.gems.renderBag(container, { compact, title })  gem bag list (raw + polished, counts, values) — Gear panel
//   ctx.gems.gemIcon(id, { polished, size, count, dim, tag })  DOM gem icon (chest reveal, other panels)
//   ctx.gems.createGemModel(id, { polished })  THREE.Group gem (procedural; Blender GLB swapped in + tinted)
//   ctx.gems.openPolish(bay?)  the Polishing panel ·  ctx.gems.openNpc('jeweler' | 'collector' | 'trader')
//   ctx.gems.openBag()  a small panel with the gem bag
//   ctx.gems.requests()  Old Brann's current set requests (state.market.requests, generated when missing)
//   ctx.gems.value(id, polished)  Mara's posted price
// Polishing timers: ctx.actions.tickPolish(dt) every frame once the game has started, in every zone.
// Sounds: the audio module plays 'polishStart' / 'polishDone' on polish:started / polish:done; sales play 'coins'.

import { renderBag, createGemHud } from './bag.js';
import { gemIcon, createGemModel, ensureGemStyle } from './gemArt.js';
import { createPolishing, fmtTime } from './polishing.js';
import { createMarket } from './market.js';
import { gemValue } from './pricing.js';

export function create(ctx) {
  ensureGemStyle();
  let polishing = null, market = null, hud = null;

  function start() {
    polishing = createPolishing(ctx);
    market = createMarket(ctx);
    try { polishing.build(); } catch (err) { console.error('[gems] polishing works failed to build', err); }
    try { market.build(); } catch (err) { console.error('[gems] market failed to build', err); }
    market.ensureRequests();
    hud = createGemHud(ctx, { bayState: polishing.bayState, fmtTime });
  }

  function update(dt, t) {
    // polishing runs on game time in every zone (not on the title screen)
    if (ctx.ui?.isStarted?.()) ctx.actions.tickPolish?.(dt);
    try { polishing?.update(dt, t); } catch (err) { if (!update.e1) { update.e1 = true; console.error('[gems] polishing update', err); } }
    try { market?.update(dt, t); } catch (err) { if (!update.e2) { update.e2 = true; console.error('[gems] market update', err); } }
    hud?.update(dt);
  }

  function openBag() {
    return ctx.ui.openPanel({ id: 'gembag', title: 'Gem Bag', accent: '#c061ff', subtitle: 'Polish at the Polishing Works · sell at the Gem Market',
      refreshOn: ['gems:changed'], render: (body) => renderBag(body, { state: ctx.state }) });
  }

  return {
    start, update,
    renderBag: (container, opts = {}) => renderBag(container, { ...opts, state: ctx.state }),
    gemIcon: (id, opts) => gemIcon(id, opts),
    createGemModel: (id, opts) => createGemModel(ctx, id, opts),
    openPolish: (bay) => polishing?.open(bay),
    openNpc: (npc) => market?.open(npc),
    openBag,
    requests: () => market?.ensureRequests() || [],
    value: gemValue,
    get polishing() { return polishing; },
    get market() { return market; },
  };
}
