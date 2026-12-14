// BEDROCK VAULT — rails: station + Rail Shed interactables and their panels. OWNER: rails agent.
//
//   E at a station platform → "All aboard!" destination picker: a map of the network + every stop (connected ones
//     with their ride time, the rest greyed "no track yet"). Test hooks: ride-<stationId>.
//   E at the Rail Shed door → carts: buy (shed-buy-cart), per cart route (cart-from-<uid>, cart-to-<uid>,
//     cart-route-default-<uid>), upgrades (cart-upgrade-speed-<uid>, cart-upgrade-capacity-<uid>), hauler + bonus.
// Panel ids: 'rails-ride', 'shed'.

import * as THREE from 'three';
import { RAILS, ORES, TOWN, ZONES, CREW_RARITY, repLevel } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';
import { createMapCanvas, drawMap } from './map.js';

const CSS = `
.bv-rails .bvr-cols { display: flex; gap: 18px; align-items: flex-start; flex-wrap: wrap; }
.bv-rails .bvr-map { flex: none; display: flex; flex-direction: column; gap: 8px; }
.bv-rails .bvr-map canvas { border: 1px solid rgba(255,179,71,0.25); border-radius: 6px; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.6); }
.bv-rails .bvr-legend { font-size: 12px; color: var(--bv-muted); display: flex; gap: 12px; flex-wrap: wrap; }
.bv-rails .bvr-legend i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 5px; vertical-align: -1px; }
.bv-rails .bvr-list { flex: 1; min-width: 300px; display: flex; flex-direction: column; gap: 7px; }
.bv-rails .bvr-stop { display: flex; align-items: center; gap: 12px; padding: 9px 12px; border: 1px solid rgba(255,255,255,0.1); border-radius: 6px;
  background: rgba(255,255,255,0.03); cursor: pointer; font: inherit; color: var(--bv-text); text-align: left; transition: background .12s, border-color .12s, transform .08s; }
.bv-rails .bvr-stop:hover:not(:disabled) { background: rgba(255,179,71,0.12); border-color: rgba(255,179,71,0.5); }
.bv-rails .bvr-stop:active:not(:disabled) { transform: translateY(1px); }
.bv-rails .bvr-stop:disabled { cursor: default; opacity: 0.45; }
.bv-rails .bvr-stop .nm { flex: 1; font-size: 16px; font-weight: 700; letter-spacing: .03em; }
.bv-rails .bvr-stop .sub { display: block; font-size: 12px; font-weight: 400; color: var(--bv-muted); margin-top: 2px; letter-spacing: 0; }
.bv-rails .bvr-stop .tm { font-size: 13px; color: var(--bv-good); white-space: nowrap; }
.bv-rails .bvr-stop .no { font-size: 12px; color: var(--bv-muted); font-style: italic; white-space: nowrap; }
.bv-rails .bvr-stop.here { border-style: dashed; opacity: 0.6; cursor: default; }
.bv-rails .bvr-note { padding: 10px 12px; border-left: 3px solid var(--bv-amber); background: rgba(255,179,71,0.07); color: var(--bv-text); font-size: 14px; line-height: 1.45; }
.bv-rails .bvr-note b { color: var(--bv-amber); }
.bv-rails .bvr-top { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; flex-wrap: wrap; }
.bv-rails .bvr-top .big { font-size: 15px; } .bv-rails .bvr-top .big b { color: var(--bv-amber); font-size: 18px; }
.bv-rails .bvr-top .grow { flex: 1; }
.bv-rails .bvr-top .muted { color: var(--bv-muted); font-size: 13px; }
.bv-rails .bvr-cart { border: 1px solid rgba(255,255,255,0.1); border-left: 3px solid var(--cc, var(--bv-amber)); border-radius: 6px; padding: 10px 12px; background: rgba(255,255,255,0.03); display: flex; flex-direction: column; gap: 8px; }
.bv-rails .bvr-cart .hd { display: flex; align-items: baseline; gap: 10px; }
.bv-rails .bvr-cart .hd .nm { font-size: 17px; font-weight: 800; letter-spacing: .04em; }
.bv-rails .bvr-cart .hd .st { flex: 1; font-size: 13px; color: var(--bv-muted); }
.bv-rails .bvr-cart .hd .st.good { color: var(--bv-good); } .bv-rails .bvr-cart .hd .st.bad { color: var(--bv-bad); } .bv-rails .bvr-cart .hd .st.warn { color: var(--bv-gold); } .bv-rails .bvr-cart .hd .st.go { color: #cfe6ff; }
.bv-rails .bvr-cart .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; color: var(--bv-muted); }
.bv-rails .bvr-cart .row b { color: var(--bv-text); }
.bv-rails .bvr-cart select { font: inherit; font-size: 13px; background: #1c1814; color: var(--bv-text); border: 1px solid rgba(255,179,71,0.3); padding: 4px 6px; border-radius: 4px; }
.bv-rails .bvr-cart .loadbar { position: relative; flex: 1; min-width: 120px; height: 10px; border-radius: 5px; background: rgba(255,255,255,0.08); overflow: hidden; }
.bv-rails .bvr-cart .loadbar i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transform-origin: 0 50%; background: var(--oc, #c9c3b5); transition: transform .3s; }
.bv-rails .bvr-cart .bv-btn { font-size: 12px; padding: 5px 10px; }
.bv-rails .bvr-cart .lv { display: inline-flex; gap: 3px; margin-left: 2px; } .bv-rails .bvr-cart .lv i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,0.15); }
.bv-rails .bvr-cart .lv i.on { background: var(--bv-amber); }
.bv-rails .bvr-cart .crew { font-size: 13px; } .bv-rails .bvr-cart .crew b { color: var(--rc, var(--bv-good)); }
.bv-rails .bvr-empty { padding: 26px; text-align: center; color: var(--bv-muted); border: 1px dashed rgba(255,255,255,0.15); border-radius: 8px; }
`;

const RARITY_COLOR = { common: '#c9c3b5', rare: '#5ea8ff', epic: '#c77dff', legendary: '#ffb347' };

export function createPanels(sys) {
  const { ctx, grid, STATIONS } = sys;
  injectStyle('rails-panels', CSS);
  const stationIds = Object.keys(STATIONS);

  // ---------------------------------------------------------------------------------- interactables
  const items = [];
  function registerInteractables() {
    if (!ctx.interact?.register) return;
    for (const id of stationIds) {
      const st = STATIONS[id];
      const pos = new THREE.Vector3(st.x, 0, st.z);
      const h = ctx.interact.register({
        id: `rail-station-${id}`, zone: 'undertown', position: pos, radius: 2.6,
        enabled: () => !sys.ride.active,
        prompt: () => (grid.has(st.c, st.r) ? `Ride from ${st.name} — pick a stop` : `${st.name} platform — lay track here (B) to ride`),
        onInteract: () => openRide(id),
      });
      items.push({ id, pos, h });
    }
    const shedPos = new THREE.Vector3();
    shedFront(shedPos);
    items.push({ id: 'shed', pos: shedPos, h: ctx.interact.register({
      id: 'rail-shed', zone: 'undertown', position: shedPos, radius: 3.4, priority: 1,
      enabled: () => !sys.ride.active,
      prompt: () => `Rail Shed — carts, routes & upgrades (${sys.haul.count} cart${sys.haul.count === 1 ? '' : 's'})`,
      onInteract: () => openShed(),
    }) });
    syncPositions();
  }
  function shedFront(out) {
    const f = ctx.undertown?.building?.('shed')?.front;
    if (f && Number.isFinite(f.x)) return out.set(f.x, 0, f.z);
    const b = TOWN.buildings.shed, Z = ZONES.undertown;
    return out.set(Z.center.x + b.pos.x + Math.sin(b.facing) * (b.size.d / 2 + 0.6), 0, Z.center.z + b.pos.z + Math.cos(b.facing) * (b.size.d / 2 + 0.6));
  }
  /** The Undertown world may finish building after us: follow its platform / door positions. */
  function syncPositions() {
    for (const it of items) {
      if (it.id === 'shed') shedFront(it.pos);
      else sys.stationWorld(it.id, it.pos);
    }
  }
  ctx.events.on('zone:enter', ({ id }) => { if (id === 'undertown') syncPositions(); });

  // ---------------------------------------------------------------------------------- ride picker
  function openRide(fromId) {
    const from = STATIONS[fromId];
    if (!from) return;
    if (sys.build?.on) sys.build.toggle(false);
    let hover = null;
    const canvas = createMapCanvas(1);
    const redraw = () => {
      const p = ctx.player?.position;
      const con = new Set(stationIds.filter((id) => id !== fromId && sys.connected(fromId, id)));
      drawMap(canvas, { grid, stations: STATIONS, from: fromId, hover, path: hover ? sys.path(fromId, hover) : null, connectedTo: con,
        carts: sys.haul.list(), player: p ? { x: p.x, z: p.z, yaw: ctx.player.getYaw() } : null });
    };
    ctx.ui.openPanel({
      id: 'rails-ride', title: 'All aboard!', subtitle: `${from.name} platform — where to?`, wrapClass: 'bv-rails', accent: '#ffb347',
      footer: `Ride speed ${RAILS.rideSpeed} m/s · E or Esc hops off mid-ride`,
      refreshOn: ['rails:placed', 'rails:removed'],
      render(body) {
        const hasTrack = grid.has(from.c, from.r);
        const list = el('div.bvr-list');
        if (!hasTrack) {
          list.appendChild(el('div.bvr-note', el('b', 'No track on this platform yet. '),
            'Press ', el('b', 'B'), ' to build: lay track on the glowing ring by this platform, then a line to another stop. Tracks connect by themselves — curves, junctions and buffers included.'));
        }
        let any = false;
        for (const id of stationIds) {
          const st = STATIONS[id];
          if (id === fromId) {
            list.appendChild(el('button.bvr-stop.here', { disabled: true }, el('span.nm', st.name, el('span.sub', 'You are here')), el('span.no', '📍')));
            continue;
          }
          const t = sys.rideTime(fromId, id);
          if (t != null) any = true;
          const btn = el('button.bvr-stop', {
            disabled: t == null, dataset: { test: `ride-${id}` },
            onmouseenter: () => { hover = id; redraw(); }, onmouseleave: () => { if (hover === id) { hover = null; redraw(); } },
            onclick: () => {
              ctx.ui.closePanel();
              const r = sys.ride.rideTo(id, fromId);
              if (!r.ok) ctx.ui.toast(r.reason, 'bad');
            },
          }, el('span.nm', st.name, el('span.sub', TOWN.buildings[id]?.blurb || 'Back to the mine tunnel')),
          t != null ? el('span.tm', `🚃 ${Math.max(1, Math.round(t))} s ride`) : el('span.no', 'no track yet'));
          list.appendChild(btn);
        }
        if (hasTrack && !any) list.insertBefore(el('div.bvr-note', 'This platform is not linked to any other stop yet. Build a line (', el('b', 'B'), ') to another glowing platform ring.'), list.firstChild);
        redraw();
        body.appendChild(el('div.bvr-cols',
          el('div.bvr-map', canvas, el('div.bvr-legend', el('span', el('i', { style: { background: '#ffb347' } }), 'you'), el('span', el('i', { style: { background: '#6ee39a' } }), 'linked stops'), el('span', el('i', { style: { background: '#5c5147' } }), 'no track'))),
          list));
      },
    });
  }

  // ---------------------------------------------------------------------------------- Rail Shed
  let shed = null; // { canvas, rows: Map(uid → { st, bar, txt }) }
  function openShed() {
    if (sys.build?.on) sys.build.toggle(false);
    ctx.ui.openPanel({
      id: 'shed', title: 'Rail Shed', subtitle: 'Haul carts take ore from the Mine Lift to the Ore Depot', wrapClass: 'bv-rails', accent: '#ffb347', wide: true,
      footer: `Upkeep ${RAILS.upkeep}g per cart per day · assign Haulers at the Bunkhouse`,
      refreshOn: ['cart:bought', 'cart:upgraded', 'cart:routed', 'crew:assigned', 'rails:placed', 'rails:removed', 'rep:level'],
      onClose: () => { shed = null; },
      render(body) {
        const H = sys.haul;
        const carts = H.list();
        const max = H.maxCarts();
        const cost = H.nextCost();
        const lvl = repLevel(ctx.state.business?.rep ?? 0);
        const canBuy = carts.length < max && cost != null;
        const buy = el('button.bv-btn.gold', {
          disabled: !canBuy || ctx.state.gold < cost, dataset: { test: 'shed-buy-cart' },
          onclick: () => { const r = H.buy(); if (!r.ok) ctx.ui.toast(r.reason, 'bad'); else ctx.ui.toast(`${r.cart.name} rolls out of the shed!`, 'good'); },
        }, canBuy ? `Buy a haul cart · ${cost}g` : carts.length >= 5 ? 'Shed full' : 'Max carts for your reputation');
        body.appendChild(el('div.bvr-top',
          el('div.big', 'Carts ', el('b', `${carts.length} / ${max}`)),
          el('div.muted', carts.length >= max && max < 5 ? `More carts at higher reputation (you are level ${lvl}) — fill contracts at the Company Office` : `${grid.count} track tiles laid · press B in Undertown to build`),
          el('div.grow'), buy));
        const canvas = createMapCanvas(1);
        const list = el('div.bvr-list');
        const rows = new Map();
        if (!carts.length) {
          list.appendChild(el('div.bvr-empty', 'No carts yet. Buy one, lay a line of track from the ', el('b', 'Mine Lift'), ' to the ', el('b', 'Ore Depot'), ' platform, and it will haul your ore by itself.'));
        }
        for (const c of carts) list.appendChild(cartCard(c, rows));
        shed = { canvas, rows };
        drawShedMap();
        body.appendChild(el('div.bvr-cols',
          el('div.bvr-map', canvas, el('div.bvr-legend', el('span', el('i', { style: { background: '#d9c7a8' } }), 'stops'), el('span', el('i', { style: { background: '#ff8a4a' } }), 'carts (ore colour)'), el('span', el('i', { style: { background: '#7fd4ff' } }), 'you'))),
          list));
      },
    });
  }
  function stationOptions(sel) {
    return stationIds.map((id) => el('option', { value: id, selected: id === sel }, STATIONS[id].name));
  }
  function cartCard(c, rows) {
    const H = sys.haul;
    const st = el('span.st', '');
    const bar = el('i');
    const txt = el('span', '');
    const from = el('select', { dataset: { test: `cart-from-${c.uid}` }, onchange: () => apply() }, ...stationOptions(c.route?.from ?? 'lift'));
    const to = el('select', { dataset: { test: `cart-to-${c.uid}` }, onchange: () => apply() }, ...stationOptions(c.route?.to ?? 'depot'));
    const apply = () => {
      if (from.value === to.value) { ctx.ui.toast('Pick two different stops', 'bad'); return; }
      const r = H.setRoute(c.uid, { from: from.value, to: to.value });
      if (!r.ok) ctx.ui.toast(r.reason, 'bad');
    };
    const linked = c.route && sys.connected(c.route.from, c.route.to);
    const up = (kind, label) => {
      const lv = kind === 'speed' ? c.speedLv : c.capLv;
      const cost = c.upgradeCost[kind];
      const max = RAILS.upgrades[kind].mult.length;
      return el('span', el('button.bv-btn', {
        disabled: cost == null || ctx.state.gold < cost, dataset: { test: `cart-upgrade-${kind}-${c.uid}` },
        onclick: () => { const r = H.upgrade(c.uid, kind); if (!r.ok) ctx.ui.toast(r.reason, 'bad'); },
      }, cost == null ? `${label} max` : `${label} +${Math.round((RAILS.upgrades[kind].mult[lv + 1] / RAILS.upgrades[kind].mult[lv] - 1) * 100)}% · ${cost}g`),
      el('span.lv', ...Array.from({ length: max }, (_, i) => el(`i${i <= lv ? '.on' : ''}`))));
    };
    const hauler = c.hauler
      ? el('span.crew', { style: { '--rc': RARITY_COLOR[c.hauler.rarity] || 'var(--bv-good)' } }, 'Hauler ', el('b', c.hauler.name), ` ${'★'.repeat(c.hauler.stars || 1)} · +${Math.round(c.bonus * 100)}% speed & load`)
      : el('span.crew', 'No hauler — hire one at the Hiring Hall, assign at the Bunkhouse (bonus speed & load)');
    const card = el('div.bvr-cart', { style: { '--cc': c.color } },
      el('div.hd', el('span.nm', c.name), st),
      el('div.row', 'Load', el('span.loadbar', bar), txt),
      el('div.row', 'Route', from, '→', to,
        !(c.route?.from === 'lift' && c.route?.to === 'depot') ? el('button.bv-btn', { dataset: { test: `cart-route-default-${c.uid}` }, onclick: () => H.setRoute(c.uid, { from: 'lift', to: 'depot' }) }, 'Lift → Depot') : null,
        c.route ? el('span', linked ? '✓ track connected' : '✗ no track between these stops yet') : null),
      el('div.row', up('speed', 'Speed'), up('capacity', 'Capacity'),
        el('span', `${c.speed.toFixed(1)} m/s · holds ${c.capacity} ore`)),
      el('div.row', hauler, el('span', { style: { marginLeft: 'auto' } }, `${c.trips} trips · ${c.delivered} ore delivered`)),
    );
    rows.set(c.uid, { st, bar, txt, card, last: '' });
    fillRow(c, rows.get(c.uid));
    return card;
  }
  function fillRow(c, row) {
    const H = sys.haul;
    const rt = H.rt(c.uid);
    if (!rt) return;
    const s = H.statusOf(rt);
    const n = Object.values(rt.cart.load).reduce((a, b) => a + b, 0);
    const cap = H.capacityOf(rt.cart);
    const key = `${s.text}|${n}|${cap}`;
    if (key === row.last) return;
    row.last = key;
    row.st.textContent = s.text;
    row.st.className = `st ${s.kind}`;
    row.bar.style.transform = `scaleX(${Math.min(1, n / Math.max(1, cap)).toFixed(3)})`;
    const top = Object.entries(rt.cart.load).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    row.bar.parentNode.style.setProperty('--oc', ORES[top[0]?.[0]]?.color || '#c9c3b5');
    row.txt.textContent = n > 0 ? `${n} / ${cap} · ${top.slice(0, 3).map(([k, v]) => `${v} ${ORES[k]?.name || k}`).join(', ')}` : `empty · holds ${cap}`;
  }
  function drawShedMap() {
    if (!shed) return;
    const p = ctx.player?.position;
    drawMap(shed.canvas, { grid, stations: STATIONS, carts: sys.haul.list(), player: p ? { x: p.x, z: p.z, yaw: ctx.player.getYaw() } : null,
      path: sys.path('lift', 'depot'), from: null });
  }

  // ---------------------------------------------------------------------------------- live refresh
  let t = 0;
  function update(dt) {
    if (!shed) return;
    if (!ctx.ui.isPanelOpen('shed')) { shed = null; return; }
    t -= dt;
    if (t > 0) return;
    t = 0.4;
    const list = sys.haul.list();
    for (const c of list) { const row = shed.rows.get(c.uid); if (row) fillRow(c, row); }
    drawShedMap();
  }

  return { registerInteractables, openRide, openShed, update, syncPositions };
}

export { CREW_RARITY };
