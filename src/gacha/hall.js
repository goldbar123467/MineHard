// BEDROCK VAULT — Hiring Hall panel: banners, tickets, pulls, odds + pity, collection book, history. OWNER: gacha agent.
//
//   renderHall(ctx, body, view) — view = { banner, tab, featured, setBanner(b), setTab(t), pull(banner, n), buy(n) }
//   Every number on screen comes from roll.js (the same functions the pull uses), so the odds shown are the odds rolled.
//   In-game currency only: Crew Tickets (earned in game) or gold. Nothing here links to real money.
//   Test hooks: hall-banner-standard|featured, hall-pull-1, hall-pull-10, hall-buy-1, hall-buy-10 (click twice:
//   the first click asks to confirm), hall-tab-odds|book|history.

import { CREW, CREW_ROLES, CREW_RARITY, CREW_MAX_STARS, GACHA, RARITIES } from '../core/data.js';
import { el, injectStyle, fmt } from '../ui/dom.js';
import { crewCard, crewChip, bannerURL, RARITY_LABEL, roleIcon } from './crewArt.js';
import { RARITY_ORDER, nextOdds, consolidated, crewRates, pityStatus, ticketPrice, featuredShareOf } from './roll.js';

export const TICKET_SVG = `<svg viewBox="0 0 40 26" aria-hidden="true"><path d="M3 3h34v6a4 4 0 0 0 0 8v6H3v-6a4 4 0 0 0 0-8z" fill="#ffb347" stroke="#7a4a12" stroke-width="2"/><path d="M27 4v18" stroke="#7a4a12" stroke-width="1.5" stroke-dasharray="2 2"/><circle cx="15" cy="13" r="5" fill="#fff3d6" stroke="#7a4a12" stroke-width="1.5"/><path d="M10 13h10" stroke="#7a4a12" stroke-width="1.2"/></svg>`;
export const ticketIcon = (size = 22) => el('span.bv-hh-tk', { html: TICKET_SVG, style: { width: `${size}px`, height: `${Math.round(size * 0.65)}px` } });

const CSS = `
.bv-hh { display: flex; flex-direction: column; gap: 12px; }
.bv-hh-tk { display: inline-block; vertical-align: -3px; } .bv-hh-tk svg { width: 100%; height: 100%; display: block; }
.bv-hh-bsel { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.bv-hh-bsel button { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.04); transition: background 0.15s, border-color 0.15s, transform 0.1s; }
.bv-hh-bsel button:hover { background: rgba(255,179,71,0.1); }
.bv-hh-bsel button.on { border-color: var(--bc); background: color-mix(in srgb, var(--bc) 14%, transparent); box-shadow: 0 0 0 1px var(--bc), 0 0 18px color-mix(in srgb, var(--bc) 25%, transparent); }
.bv-hh-bsel .th { width: 74px; height: 30px; border-radius: 6px; background: #1a120c center / cover; flex: none; box-shadow: 0 0 0 1px rgba(0,0,0,0.6); }
.bv-hh-bsel .t { font-weight: 800; font-size: 15px; letter-spacing: 0.04em; color: var(--bv-text); }
.bv-hh-bsel .s { font-size: 12px; color: var(--bv-muted); }
.bv-hh-bsel .new { margin-left: auto; font-size: 10px; font-weight: 900; letter-spacing: 0.14em; padding: 3px 8px; border-radius: 99px; background: linear-gradient(180deg, #ffe7a0, #ffb52e); color: #2a1503; }
.bv-hh-banner { position: relative; height: 210px; border-radius: 14px; overflow: hidden; background: #1a120c center / cover no-repeat; box-shadow: inset 0 0 0 1px rgba(255,210,140,0.25), 0 10px 30px rgba(0,0,0,0.45); }
.bv-hh-banner .txt { position: absolute; left: 20px; top: 16px; bottom: 16px; width: 46%; display: flex; flex-direction: column; gap: 6px; }
.bv-hh-banner .k { font-size: 11px; letter-spacing: 0.3em; text-transform: uppercase; color: #ffcf8a; font-weight: 800; }
.bv-hh-banner h3 { margin: 0; font-size: 30px; line-height: 1; letter-spacing: 0.04em; color: #fff4e0; text-shadow: 0 2px 0 #000, 0 0 22px rgba(255,170,60,0.4); }
.bv-hh-banner .bl { font-size: 13px; color: #e8dccb; line-height: 1.4; }
.bv-hh-banner .feat { display: flex; gap: 8px; align-items: center; margin-top: auto; flex-wrap: wrap; }
.bv-hh-banner .feat .f { display: flex; align-items: center; gap: 7px; padding: 4px 10px 4px 4px; border-radius: 99px; background: rgba(10,7,5,0.7); font-size: 12px; border: 1px solid var(--fc); }
.bv-hh-banner .feat .f b { color: var(--fc); font-size: 13px; }
.bv-hh-banner .rate { font-size: 12px; color: #ffd9a0; }
.bv-hh-banner .rate b { color: #fff; }
.bv-hh-wallet { position: absolute; right: 14px; top: 12px; display: flex; gap: 8px; }
.bv-hh-pill { display: flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 99px; background: rgba(10,7,5,0.78); border: 1px solid rgba(255,210,140,0.35); font-weight: 800; font-size: 16px; font-variant-numeric: tabular-nums; }
.bv-hh-pill.g { color: var(--bv-gold); }
.bv-hh-pill.bump { animation: bv-hh-bump 0.5s cubic-bezier(.2,1.6,.4,1); }
@keyframes bv-hh-bump { 40% { transform: scale(1.18); } }
.bv-hh-act { display: grid; grid-template-columns: 1fr 1fr 1.25fr; gap: 10px; align-items: stretch; }
.bv-hh-pull { all: unset; box-sizing: border-box; cursor: pointer; text-align: center; border-radius: 14px; padding: 10px 12px; display: flex; flex-direction: column; justify-content: center; gap: 3px;
  background: linear-gradient(180deg, #ffcf6a, #e8942a 55%, #b8661a); color: #2a1503; box-shadow: inset 0 2px 0 rgba(255,255,255,0.5), inset 0 -3px 0 rgba(0,0,0,0.25), 0 6px 16px rgba(232,148,42,0.3); transition: transform 0.08s, filter 0.15s; }
.bv-hh-pull:hover:not(.off) { filter: brightness(1.08); transform: translateY(-1px); }
.bv-hh-pull:active:not(.off) { transform: translateY(1px); }
.bv-hh-pull .a { font-size: 20px; font-weight: 900; letter-spacing: 0.08em; text-transform: uppercase; }
.bv-hh-pull .c { font-size: 13px; font-weight: 700; display: flex; justify-content: center; align-items: center; gap: 5px; }
.bv-hh-pull .x { font-size: 11px; opacity: 0.8; }
.bv-hh-pull.ten { background: linear-gradient(180deg, #e4b4ff, #a45cff 55%, #6a2ab8); color: #1c0630; box-shadow: inset 0 2px 0 rgba(255,255,255,0.45), inset 0 -3px 0 rgba(0,0,0,0.25), 0 6px 16px rgba(164,92,255,0.3); }
.bv-hh-pull.off { filter: grayscale(0.8) brightness(0.6); cursor: not-allowed; }
.bv-hh-buy { border-radius: 14px; padding: 8px 12px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); display: flex; flex-direction: column; gap: 6px; }
.bv-hh-buy .h { font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-muted); }
.bv-hh-buy .row { display: flex; gap: 6px; } .bv-hh-buy .bv-btn { flex: 1; padding: 6px 8px; font-size: 13px; display: flex; gap: 5px; align-items: center; justify-content: center; }
.bv-hh-buy .bv-btn.arm { background: rgba(255,210,94,0.3); animation: bv-hh-bump 0.4s; }
.bv-hh-buy .n { font-size: 11px; color: var(--bv-muted); }
.bv-hh-pity { display: grid; grid-template-columns: 1fr 1.4fr; gap: 10px; }
.bv-hh-meter { padding: 9px 12px; border-radius: 12px; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,255,255,0.07); display: flex; flex-direction: column; gap: 6px; }
.bv-hh-meter .l { font-size: 14px; } .bv-hh-meter .l b { color: var(--mc); }
.bv-hh-meter .s { font-size: 11.5px; color: var(--bv-muted); line-height: 1.35; }
.bv-hh-pips { display: flex; gap: 4px; } .bv-hh-pips i { flex: 1; height: 9px; border-radius: 3px; background: rgba(255,255,255,0.1); }
.bv-hh-pips i.on { background: linear-gradient(180deg, #e4b4ff, #a45cff); box-shadow: 0 0 6px rgba(192,97,255,0.6); }
.bv-hh-pips i.next { background: repeating-linear-gradient(135deg, rgba(192,97,255,0.6) 0 4px, rgba(192,97,255,0.2) 4px 8px); }
.bv-hh-bar { position: relative; height: 10px; border-radius: 5px; background: rgba(255,255,255,0.1); overflow: hidden; }
.bv-hh-bar .soft { position: absolute; top: 0; bottom: 0; right: 0; background: repeating-linear-gradient(135deg, rgba(255,181,46,0.35) 0 4px, rgba(255,181,46,0.12) 4px 8px); }
.bv-hh-bar .fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 5px; background: linear-gradient(90deg, #a8631d, #ffb52e, #fff0b0); box-shadow: 0 0 8px rgba(255,181,46,0.6); }
.bv-hh-sub { display: flex; gap: 4px; border-bottom: 1px solid var(--bv-line); }
.bv-hh-sub button { all: unset; cursor: pointer; padding: 7px 14px; font-size: 13px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--bv-muted); border-bottom: 2px solid transparent; margin-bottom: -1px; }
.bv-hh-sub button.on { color: var(--bv-amber); border-bottom-color: var(--bv-amber); }
.bv-hh-sub button:hover { color: var(--bv-text); }
.bv-hh-odds { width: 100%; border-collapse: collapse; font-size: 13.5px; }
.bv-hh-odds th { text-align: left; font-weight: 600; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-muted); padding: 4px 8px; }
.bv-hh-odds td { padding: 6px 8px; border-top: 1px solid rgba(255,255,255,0.06); font-variant-numeric: tabular-nums; }
.bv-hh-odds td.r { font-weight: 800; color: var(--rc); }
.bv-hh-odds td.up { color: var(--bv-good); font-weight: 800; }
.bv-hh-crew { display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); gap: 6px; margin-top: 8px; }
.bv-hh-crew > div { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 10px; background: rgba(255,255,255,0.035); border-left: 3px solid var(--rc); font-size: 13px; }
.bv-hh-crew .p { margin-left: auto; font-weight: 800; color: var(--bv-text); font-variant-numeric: tabular-nums; }
.bv-hh-crew .ft { font-size: 10px; font-weight: 900; letter-spacing: 0.1em; color: #ff9ad8; }
.bv-hh-rules { margin: 10px 0 0; padding-left: 18px; font-size: 13px; color: var(--bv-muted); line-height: 1.55; }
.bv-hh-rules b { color: var(--bv-text); }
.bv-hh-book-h { display: flex; align-items: center; gap: 12px; font-size: 14px; margin: 4px 0 8px; }
.bv-hh-book-h .bar { flex: 1; max-width: 260px; height: 8px; border-radius: 4px; background: rgba(255,255,255,0.1); overflow: hidden; }
.bv-hh-book-h .bar i { display: block; height: 100%; background: linear-gradient(90deg, #a8631d, #ffd25e); }
.bv-hh-book { display: flex; flex-wrap: wrap; gap: 14px 12px; }
.bv-hh-book .rh { width: 100%; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; font-weight: 800; color: var(--rc); margin-top: 6px; }
.bv-hh-hist { display: flex; flex-direction: column; gap: 4px; }
.bv-hh-hist > div { display: flex; align-items: center; gap: 10px; padding: 4px 8px; border-radius: 8px; background: rgba(255,255,255,0.03); font-size: 13px; border-left: 3px solid var(--rc); }
.bv-hh-hist .m { margin-left: auto; color: var(--bv-muted); font-size: 12px; }
.bv-hh-empty { color: var(--bv-muted); font-size: 14px; padding: 14px; border-radius: 10px; border: 1px dashed rgba(255,255,255,0.15); text-align: center; line-height: 1.5; }
.bv-hh-foot { font-size: 12px; color: var(--bv-muted); line-height: 1.5; }
`;

const pct = (x, d = 1) => `${(x * 100).toFixed(x > 0 && x < 0.01 ? 2 : d)}%`;

export function renderHall(ctx, body, view) {
  injectStyle('gacha-hall', CSS);
  const { state } = ctx;
  const feat = view.featured;
  const B = view.banner;
  const tickets = state.tickets || 0;
  const gold = state.gold || 0;
  const pity = state.crew?.pity || { sinceEpic: 0, sinceLegendary: 0 };
  const ps = pityStatus(pity);
  const day = ctx.business?.day?.() ?? state.day?.n ?? 1;
  const root = el('div.bv-hh');

  // --- banner selector
  const sel = (id, title, sub, color, extra) => el(`button${B === id ? '.on' : ''}`, { 'data-test': `hall-banner-${id}`, style: { '--bc': color }, onclick: () => view.setBanner(id) },
    el('span.th', { style: { backgroundImage: `url("${bannerURL(id, feat)}")` } }), el('span', el('div.t', title), el('div.s', sub)), extra);
  root.appendChild(el('div.bv-hh-bsel',
    sel('standard', GACHA.banners.standard.name, 'Everyone in the crew pool', '#ffb347'),
    sel('featured', GACHA.banners.featured.name, `Today: ${CREW[feat.legendary]?.name}`, RARITIES.legendary.color, el('span.new', `DAY ${day}`))));

  // --- the banner
  const txt = el('div.txt');
  if (B === 'featured') {
    const L = feat.legendary;
    const shareL = featuredShareOf(L, 'featured', feat), shareE = featuredShareOf(feat.epics[0], 'featured', feat);
    txt.append(el('div.k', `Featured · Day ${day} · new spotlight every day`), el('h3', GACHA.banners.featured.name),
      el('div.bl', `${CREW[L].name} is in the spotlight! When you pull a Legendary here, ${pct(shareL, 0)} of the time it’s ${CREW[L].name.split(' ')[0]}.`),
      el('div.feat',
        el('span.f', { style: { '--fc': RARITIES.legendary.color } }, crewChip(L, { size: 30 }), el('span', el('b', CREW[L].name), el('br'), `Legendary ${CREW_ROLES[CREW[L].role].name}`)),
        ...feat.epics.map((e) => el('span.f', { style: { '--fc': RARITIES.epic.color } }, crewChip(e, { size: 26 }), el('span', el('b', CREW[e].name.split(' ').slice(-1)[0]), el('br'), 'Epic')))),
      el('div.rate', 'Rate-up: ', el('b', pct(GACHA.odds.legendary * shareL, 2)), ` per pull for ${CREW[L].name.split(' ')[0]} · `, el('b', pct(GACHA.odds.epic * shareE, 2)), ' for each featured Epic'));
  } else {
    txt.append(el('div.k', 'Always open'), el('h3', GACHA.banners.standard.name),
      el('div.bl', `${GACHA.banners.standard.blurb} Miners, haulers, gem cutters, clerks and guards — ${Object.keys(CREW).length} crew to collect.`),
      el('div.feat', ...['legendary', 'epic', 'rare', 'common'].map((r) => el('span.f', { style: { '--fc': RARITIES[r].color, paddingLeft: '10px' } }, el('b', RARITY_LABEL[r]), ` ${pct(GACHA.odds[r])}`))));
  }
  const tkPill = el('span.bv-hh-pill', ticketIcon(24), el('span', { 'data-ref': 'tickets' }, String(tickets)));
  const gPill = el('span.bv-hh-pill.g', el('span', { 'data-ref': 'gold' }, `${fmt.int(gold)}g`));
  root.appendChild(el('div.bv-hh-banner', { style: { backgroundImage: `url("${bannerURL(B, feat)}")` } }, txt, el('div.bv-hh-wallet', tkPill, gPill)));

  // --- pull + buy
  const pullBtn = (n) => {
    const cost = n === 1 ? 1 : GACHA.tenPullTickets;
    const can = tickets >= cost;
    return el(`button.bv-hh-pull${n > 1 ? '.ten' : ''}${can ? '' : '.off'}`, {
      'data-test': `hall-pull-${n}`, title: can ? '' : `Need ${cost} Crew Ticket${cost > 1 ? 's' : ''} — earn them from contracts, reputation and the daily gift, or buy them with gold`,
      onclick: () => { if (!can) { ctx.ui.toast(`Need ${cost} Crew Ticket${cost > 1 ? 's' : ''} — buy some with gold or earn them from contracts`, 'bad'); return; } view.pull(B, n); },
    }, el('span.a', `Pull ×${n}`), el('span.c', ticketIcon(18), `${cost} ticket${cost > 1 ? 's' : ''}`), el('span.x', n > 1 ? 'Epic or better guaranteed' : ps.epicIn === 1 ? 'Epic or better guaranteed!' : `${pct(nextOdds(pity).epic + nextOdds(pity).legendary)} Epic or better`));
  };
  const buyBtn = (n) => {
    const price = ticketPrice(n);
    const can = gold >= price;
    const b = el('button.bv-btn.gold', { 'data-test': `hall-buy-${n}`, disabled: !can, title: can ? '' : `Need ${fmt.int(price)} gold` }, '+', ticketIcon(16), `${n} · ${fmt.int(price)}g`);
    b.onclick = () => {
      if (!b.classList.contains('arm')) {
        b.classList.add('arm'); b.textContent = `Buy ${n} for ${fmt.int(price)}g?`;
        setTimeout(() => { if (b.isConnected && b.classList.contains('arm')) { b.classList.remove('arm'); b.replaceChildren('+', ticketIcon(16), `${n} · ${fmt.int(price)}g`); } }, 3500);
        return;
      }
      view.buy(n);
    };
    return b;
  };
  root.appendChild(el('div.bv-hh-act', pullBtn(1), pullBtn(10),
    el('div.bv-hh-buy', el('div.h', 'Buy Crew Tickets with gold'), el('div.row', buyBtn(1), buyBtn(10)),
      el('div.n', `10 at once costs 9× (save ${fmt.int(GACHA.ticketGold * 10 - ticketPrice(10))}g) · tickets also come from contracts, reputation and a daily gift`))));

  // --- pity meters
  const pips = el('div.bv-hh-pips');
  for (let i = 0; i < ps.epicEvery; i++) pips.appendChild(el(`i${i < ps.sinceEpic ? '.on' : i === ps.epicEvery - 1 ? '.next' : ''}`));
  const softPct = (1 - ps.softFrom / ps.legendaryAt) * 100;
  root.appendChild(el('div.bv-hh-pity',
    el('div.bv-hh-meter', { style: { '--mc': RARITIES.epic.color } },
      el('div.l', ps.epicIn === 1 ? el('span', el('b', 'Next pull: Epic or better guaranteed!')) : el('span', 'Epic or better guaranteed in ', el('b', `${ps.epicIn} pull${ps.epicIn > 1 ? 's' : ''}`))),
      pips,
      el('div.s', `At least one Epic or Legendary in every ${ps.epicEvery} pulls.`)),
    el('div.bv-hh-meter', { style: { '--mc': RARITIES.legendary.color } },
      el('div.l', 'Legendary guaranteed by pull ', el('b', String(ps.legendaryAt)), ' — ', el('b', `${ps.legendaryIn} to go`)),
      el('div.bv-hh-bar', el('div.soft', { style: { width: `${softPct}%` } }), el('div.fill', { style: { width: `${(ps.sinceLegendary / ps.legendaryAt) * 100}%` } })),
      el('div.s', ps.softActive
        ? el('span', 'Soft pity is on: your next pull has a ', el('b', { style: { color: RARITIES.legendary.color } }, pct(ps.chance)), ` Legendary chance (+${pct(GACHA.pity.softStep, 0)} each pull until you get one).`)
        : `${ps.sinceLegendary} pull${ps.sinceLegendary === 1 ? '' : 's'} since your last Legendary. Soft pity: from pull ${ps.softFrom + 1}, each pull adds +${pct(GACHA.pity.softStep, 0)} Legendary chance (striped part).`))));

  // --- sub tabs
  const owned = new Map((state.crew?.members || []).map((m) => [m.id, m]));
  const tabs = [['odds', 'Odds & rules'], ['book', `Collection ${owned.size}/${Object.keys(CREW).length}`], ['history', 'History']];
  root.appendChild(el('div.bv-hh-sub', ...tabs.map(([id, label]) => el(`button${view.tab === id ? '.on' : ''}`, { 'data-test': `hall-tab-${id}`, onclick: () => view.setTab(id) }, label))));
  const sec = el('div.bv-hh-sec');
  if (view.tab === 'book') renderBook(sec, owned);
  else if (view.tab === 'history') renderHistory(sec, state);
  else renderOdds(sec, B, feat, pity);
  root.appendChild(sec);
  root.appendChild(el('div.bv-hh-foot', 'Crew Capsules only use Crew Tickets — earned by playing, or bought with in-game gold. Odds are always shown here; what you see is exactly what the machine rolls.'));
  body.appendChild(root);
}

function renderOdds(sec, B, feat, pity) {
  const next = nextOdds(pity);
  const C = consolidated();
  const t = el('table.bv-hh-odds', el('tr', el('th', 'Rarity'), el('th', 'Chance per pull'), el('th', 'Your next pull'), el('th', 'Long run, with pity'), el('th', 'Perk · wage')));
  for (const r of ['legendary', 'epic', 'rare', 'common']) {
    const up = next[r] > GACHA.odds[r] + 1e-9;
    t.appendChild(el('tr', { style: { '--rc': RARITIES[r].color } },
      el('td.r', RARITY_LABEL[r]), el('td', pct(GACHA.odds[r])), el(`td${up ? '.up' : ''}`, `${pct(next[r])}${up ? ' ▲' : ''}`), el('td', pct(C.rates[r])),
      el('td', `+${Math.round(CREW_RARITY[r].perk * 100)}% · ${CREW_RARITY[r].wage}g/day`)));
  }
  sec.appendChild(t);
  sec.appendChild(el('div', { style: { fontSize: '13px', color: 'var(--bv-muted)', marginTop: '6px' } },
    `With pity, players get about 1 Legendary every ${C.pullsPerLegendary.toFixed(0)} pulls and an Epic or better every ${C.pullsPerEpicPlus.toFixed(1)} pulls.`));
  const rates = crewRates(B, B === 'featured' ? feat : null);
  const ids = Object.keys(CREW).sort((a, b) => RARITY_ORDER.indexOf(CREW[b].rarity) - RARITY_ORDER.indexOf(CREW[a].rarity) || rates[b] - rates[a]);
  sec.appendChild(el('div.bv-hh-crew', ...ids.map((id) => {
    const isF = B === 'featured' && (feat.legendary === id || feat.epics.includes(id));
    return el('div', { style: { '--rc': RARITIES[CREW[id].rarity].color } }, crewChip(id, { size: 28 }),
      el('span', `${roleIcon(CREW[id].role)} ${CREW[id].name}`, isF ? el('span.ft', ' ★ FEATURED') : null), el('span.p', pct(rates[id], 2)));
  })));
  sec.appendChild(el('ul.bv-hh-rules',
    el('li', el('b', `Epic or better at least every ${GACHA.pity.epicEvery} pulls`), ' — so a ×10 pull always has one.'),
    el('li', el('b', `Legendary guaranteed by pull ${GACHA.pity.legendaryAt}.`), ` Soft pity: from pull ${GACHA.pity.softFrom + 1}, each pull without a Legendary adds +${pct(GACHA.pity.softStep, 0)} Legendary chance.`),
    el('li', 'Pity counts every pull on both banners and never resets by itself — only when you get an Epic / Legendary.'),
    el('li', el('b', 'Featured banner:'), ` when you pull an Epic or Legendary, ${pct(GACHA.featuredShare, 0)} of the time it is the featured crew (otherwise anyone of that rarity — featured crew included).`),
    el('li', el('b', 'Duplicates'), ` add a ★ (up to ${CREW_MAX_STARS}★; each ★ adds +20% to their perk). Past ${CREW_MAX_STARS}★ a duplicate pays gold: ${['common', 'rare', 'epic', 'legendary'].map((r) => `${CREW_RARITY[r].dupeGold}g ${RARITY_LABEL[r]}`).join(' · ')}.`),
    el('li', 'Crew only cost wages while they are on a job — benched crew relax for free.')));
}

function renderBook(sec, owned) {
  const total = Object.keys(CREW).length;
  const stars = [...owned.values()].reduce((a, m) => a + m.stars, 0);
  sec.appendChild(el('div.bv-hh-book-h', el('span', el('b', `${owned.size} / ${total}`), ' crew hired'), el('div.bar', el('i', { style: { width: `${(owned.size / total) * 100}%` } })),
    el('span', { style: { color: 'var(--bv-gold)' } }, `${stars} / ${total * CREW_MAX_STARS} ★`)));
  const book = el('div.bv-hh-book');
  for (const r of ['legendary', 'epic', 'rare', 'common']) {
    const ids = Object.keys(CREW).filter((id) => CREW[id].rarity === r);
    book.appendChild(el('div.rh', { style: { '--rc': RARITIES[r].color } }, `${RARITY_LABEL[r]} · ${ids.filter((id) => owned.has(id)).length}/${ids.length}`));
    for (const id of ids) {
      const m = owned.get(id);
      book.appendChild(m ? crewCard(m, { size: 'sm' }) : crewCard(id, { size: 'sm', locked: true }));
    }
  }
  sec.appendChild(book);
}

function renderHistory(sec, state) {
  const h = state.crew?.history || [];
  if (!h.length) { sec.appendChild(el('div.bv-hh-empty', 'No capsules opened yet. Your last 50 pulls will be listed here.')); return; }
  sec.appendChild(el('div.bv-hh-hist', ...h.slice().reverse().map((x) => el('div', { style: { '--rc': RARITIES[CREW[x.id]?.rarity]?.color || '#888' } },
    crewChip(x.id, { size: 26 }), el('b', CREW[x.id]?.name || x.id), el('span', { style: { color: RARITIES[CREW[x.id]?.rarity]?.color } }, RARITY_LABEL[CREW[x.id]?.rarity] || ''),
    x.isNew ? el('span', { style: { color: '#ffd25e', fontWeight: 800, fontSize: '11px' } }, 'NEW') : x.starUp ? el('span', { style: { color: '#ffd25e', fontSize: '11px' } }, '★ UP') : x.gold ? el('span', { style: { color: 'var(--bv-gold)', fontSize: '11px' } }, `+${x.gold}g`) : null,
    el('span.m', `${x.banner === 'featured' ? 'Featured' : 'Standard'} · day ${x.day}`)))));
}
