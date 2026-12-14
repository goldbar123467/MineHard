// BEDROCK VAULT — The Deep: arena HUD (round counter, monsters left, HP bar, weapon, exit hint, countdown,
// damage vignette + hit direction, death screen, floating damage numbers). OWNER: arena agent.
// Lives in ctx.ui.layer('hud', 2), visible only in the arena. Every DOM write is change-driven; the per-frame
// path only moves the few live damage numbers and the vignette while it is fading.

import * as THREE from 'three';
import { el, injectStyle, fmt } from '../ui/dom.js';
import { RARITIES } from '../core/data.js';

const CSS = `
#bva { position: absolute; inset: 0; pointer-events: none; display: none; font-family: var(--bv-font); color: var(--bv-text); }
#bva.on { display: block; }
#bva .tnum { font-variant-numeric: tabular-nums; }
#bva-vig { position: absolute; inset: 0; opacity: 0;
  background: radial-gradient(ellipse at center, rgba(120,0,0,0) 42%, rgba(170,8,0,0.5) 76%, rgba(80,0,0,0.92) 100%); }
#bva-dirs { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
#bva-dirs .d { position: absolute; left: 0; top: 0; width: 0; height: 0; opacity: 0; }
#bva-dirs .d i { position: absolute; left: -80px; top: -215px; width: 160px; height: 46px; border-radius: 50%;
  background: radial-gradient(ellipse at 50% 70%, rgba(255,50,24,0.95), rgba(255,40,20,0) 68%); }

/* round counter (top centre) */
#bva .top { position: absolute; top: 10px; left: 50%; transform: translateX(-50%); text-align: center; white-space: nowrap; }
#bva .round { display: flex; align-items: center; justify-content: center; gap: 12px; height: 52px; }
#bva .round .lab { font-size: 13px; font-weight: 700; letter-spacing: 0.34em; color: #f0d2b8; text-shadow: 0 1px 2px #000; }
#bva .round .num { font-size: 48px; font-weight: 800; line-height: 1; color: #ff3b26;
  text-shadow: 0 0 18px rgba(255,40,16,0.6), 0 3px 0 #3a0600, 0 0 2px #000; }
#bva .tally { position: relative; display: none; gap: 7px; height: 40px; padding: 0 3px; }
#bva .tally i { display: block; width: 6px; height: 100%; background: #ff3b26; border-radius: 3px; transform: skewX(-7deg);
  box-shadow: 0 0 10px rgba(255,40,16,0.55), 0 2px 0 #3a0600; }
#bva .tally i.x { position: absolute; left: -6px; right: -6px; top: 50%; width: auto; height: 6px; margin-top: -3px; transform: rotate(-24deg); }
#bva .round.tallied .tally { display: flex; }
#bva .round.tallied .num { display: none; }
#bva .left { margin-top: 2px; font-size: 15px; letter-spacing: 0.08em; text-shadow: 0 1px 2px #000, 0 0 6px #000; }
#bva .left b { color: #ffd9c4; font-size: 18px; margin-right: 2px; }
#bva .left .best { color: var(--bv-muted); margin-left: 10px; font-size: 13px; }
#bva .exit { margin: 0 -240px 9px; text-align: center; font-size: 13px; letter-spacing: 0.04em; color: #c9bca9; text-shadow: 0 1px 2px #000, 0 0 6px #000; white-space: nowrap; transition: color 0.3s; }
#bva .exit.strong { color: #f3e4cf; font-size: 14px; }
#bva .exit .k { display: inline-block; padding: 0 5px; margin: 0 1px; border: 1px solid rgba(255,255,255,0.35); border-bottom-width: 2px;
  border-radius: 3px; font-size: 11px; color: var(--bv-text); }

/* centre message: countdown / break */
#bva .center { position: absolute; left: 0; right: 0; top: 56%; text-align: center; opacity: 0; transition: opacity 0.25s; }
#bva .center.on { opacity: 1; }
#bva .center .big { font-size: clamp(26px, 3.8vw, 46px); font-weight: 800; letter-spacing: 0.06em; color: #ffe6cc;
  text-shadow: 0 0 22px rgba(255,70,30,0.55), 0 3px 0 #000; }
#bva .center .big b { color: #ff4a2e; }
#bva .center .sub { margin-top: 8px; font-size: 14px; letter-spacing: 0.22em; text-transform: uppercase; color: #d8c8b4; text-shadow: 0 1px 2px #000; }

/* vitals: HP bar + weapon (bottom centre) */
#bva .vit { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); width: clamp(260px, 30vw, 400px); }
#bva .vit .row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 5px; text-shadow: 0 1px 2px #000, 0 0 5px #000; }
#bva .vit .wpn { font-size: 15px; font-weight: 700; letter-spacing: 0.03em; color: var(--rc, #ddd); }
#bva .vit .wpn small { font-size: 12px; font-weight: 600; color: var(--bv-muted); margin-left: 6px; letter-spacing: 0.04em; }
#bva .vit .hpn { font-size: 15px; font-weight: 800; }
#bva .vit .hpn span { color: var(--bv-muted); font-weight: 600; font-size: 12px; margin-left: 4px; letter-spacing: 0.1em; }
#bva .bar { position: relative; height: 14px; background: rgba(12,6,6,0.78); border: 1px solid rgba(255,96,72,0.5); border-radius: 3px; overflow: hidden;
  box-shadow: 0 2px 8px rgba(0,0,0,0.5); }
#bva .bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transform-origin: 0 50%; }
#bva .bar .trail { background: #ffd8b0; }
#bva .bar .fill { background: linear-gradient(180deg, #ff7055, #c8200e); }
#bva .bar.low { border-color: #ff3b26; }
#bva .bar.low .fill { background: linear-gradient(180deg, #ff3b26, #8e0c04); }

/* death screen */
#bva-death { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  background: radial-gradient(ellipse at center, rgba(52,4,2,0.84), rgba(8,0,0,0.97)); opacity: 0; visibility: hidden; transition: opacity 0.35s, visibility 0s linear 0.35s; }
#bva-death.on { opacity: 1; visibility: visible; transition: opacity 0.35s; }
#bva-death .t { font-size: clamp(30px, 5vw, 62px); font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #ff4a36;
  text-shadow: 0 0 30px rgba(255,40,16,0.6), 0 4px 0 #2a0400; }
#bva-death .s { margin-top: 14px; font-size: 19px; color: #f3e2d0; }
#bva-death .s b.g { color: var(--bv-gold); } #bva-death .s b.sh { color: var(--bv-shard); }
#bva-death .r { margin-top: 8px; font-size: 14px; color: var(--bv-muted); }
#bva-death .w { margin-top: 26px; font-size: 13px; letter-spacing: 0.3em; text-transform: uppercase; color: #b8a690; }

/* floating numbers */
.bva-num { position: absolute; left: 0; top: 0; white-space: nowrap; text-align: center; line-height: 1; opacity: 0; will-change: transform, opacity;
  font-family: var(--bv-font); font-weight: 800; font-size: 26px; color: #fff3e8; text-shadow: 0 2px 0 rgba(0,0,0,0.9), 0 0 3px #000, 0 0 12px rgba(255,90,40,0.4); }
.bva-num .r { display: block; margin-top: 3px; font-size: 14px; font-weight: 700; letter-spacing: 0.06em; color: var(--bv-gold); }
.bva-num .r em { font-style: normal; color: var(--bv-shard); margin-left: 6px; }
.bva-num.kill { font-size: 32px; color: #ffd36a; text-shadow: 0 2px 0 #3a1800, 0 0 3px #000, 0 0 18px rgba(255,170,40,0.7); }
.bva-num.gem { font-size: 17px; color: var(--gc, #fff); text-shadow: 0 2px 0 #000, 0 0 3px #000, 0 0 14px var(--gc, #fff); }
`;

export function createArenaHud(ctx) {
  injectStyle('arena-hud', CSS);
  const layer = ctx.ui.layer('hud', 2);

  // ---------------------------------------------------------------- DOM
  const vig = el('div', { id: 'bva-vig' });
  const dirs = el('div', { id: 'bva-dirs' });
  const dirPool = [];
  for (let i = 0; i < 3; i++) { const d = el('div.d', el('i')); dirs.appendChild(d); dirPool.push({ node: d, t: 0, a: 0 }); }

  const roundNum = el('span.num.tnum', '1');
  const tally = el('span.tally');
  const roundBox = el('div.round', el('span.lab', 'ROUND'), roundNum, tally);
  const leftN = el('b.tnum', '0');
  const leftLab = el('span', ' monsters left');
  const best = el('span.best', '');
  const exit = el('div.exit', { dataset: { test: 'arena-leave' } }, '↩ Leave any time: the tunnel is behind you — walk in and press ', el('span.k', 'E'));
  const top = el('div.top', roundBox, el('div.left', leftN, leftLab, best));

  const centerBig = el('div.big', '');
  const centerSub = el('div.sub', '');
  const center = el('div.center', centerBig, centerSub);

  const wpn = el('span.wpn', '');
  const hpN = el('span.hpn.tnum', '100');
  const trail = el('i.trail'), fill = el('i.fill');
  const bar = el('div.bar', trail, fill);
  const vit = el('div.vit', exit, el('div.row', wpn, hpN), bar);

  const deathT = el('div.t', 'You fell in The Deep');
  const deathS = el('div.s', '');
  const deathR = el('div.r', '');
  const death = el('div', { id: 'bva-death' }, deathT, deathS, deathR, el('div.w', 'Waking up in the mine…'));

  const root = el('div', { id: 'bva' }, vig, dirs, top, center, vit, death);
  layer.appendChild(root);

  // floating numbers
  const NUM = 24;
  const nums = [];
  for (let i = 0; i < NUM; i++) {
    const main = document.createTextNode('');
    const rew = el('span.r');
    const node = el('div.bva-num', main, rew);
    root.appendChild(node);
    nums.push({ node, main, rew, alive: false, p: new THREE.Vector3(), t: 0, life: 1, dx: 0, rise: 60, pop: 1.5, cls: '' });
  }
  let numCursor = 0;
  const proj = new THREE.Vector3();

  // ---------------------------------------------------------------- state (change-driven writes)
  const shown = { on: false, round: -1, left: -1, best: -1, hp: -1, max: -1, wpn: '', center: '', sub: '', low: false };
  let hpFrac = 1, trailFrac = 1, trailHold = 0, fillShown = -1, trailShown = -1;
  let hurtPulse = 0, lowHp = false, vigLast = -1;

  function show(on) {
    if (shown.on === on) return;
    shown.on = on;
    root.classList.toggle('on', on);
    if (!on) { for (const n of nums) { n.alive = false; n.node.style.opacity = '0'; } hurtPulse = 0; setVig(0); }
  }

  function setRound(round) {
    if (shown.round === round) return;
    shown.round = round;
    // rounds 1–5 as red tally marks (the classic zombies look), then digits
    if (round >= 1 && round <= 5) {
      tally.textContent = '';
      for (let i = 0; i < Math.min(4, round); i++) tally.appendChild(el('i'));
      if (round === 5) tally.appendChild(el('i.x'));
      roundBox.classList.add('tallied');
    } else {
      roundNum.textContent = String(Math.max(0, round));
      roundBox.classList.remove('tallied');
    }
    roundBox.style.visibility = round >= 1 ? 'visible' : 'hidden';
  }
  function setLeft(n, best_) {
    if (shown.left !== n) { shown.left = n; leftN.textContent = String(n); leftLab.textContent = n === 1 ? ' monster left' : ' monsters left'; }
    if (shown.best !== best_) { shown.best = best_; best.textContent = best_ > 0 ? `Best: round ${best_}` : ''; }
  }
  function setHp(hp, max) {
    const h = Math.max(0, Math.ceil(hp));
    if (shown.hp !== h || shown.max !== max) {
      shown.hp = h; shown.max = max;
      hpN.innerHTML = `${h}<span>/ ${max} HP</span>`;
    }
    const f = Math.max(0, Math.min(1, hp / max));
    if (f < hpFrac - 0.001) trailHold = 0.45; // took damage: the pale trail lingers, then drains
    hpFrac = f;
    const low = f <= 0.3;
    if (low !== shown.low) { shown.low = low; bar.classList.toggle('low', low); }
    lowHp = low && f > 0;
  }
  function setWeapon(w) {
    const key = `${w.id}|${w.name}`;
    if (shown.wpn === key) return;
    shown.wpn = key;
    const r = RARITIES[w.rarity];
    wpn.style.setProperty('--rc', r ? r.color : '#d8d0c4');
    wpn.innerHTML = '';
    wpn.append(`⚔ ${w.name}`, el('small', `${w.damage} dmg`));
  }
  function setCenter(big, sub = '') {
    if (shown.center === big && shown.sub === sub) return;
    shown.center = big; shown.sub = sub;
    centerBig.innerHTML = big;
    centerSub.textContent = sub;
    center.classList.toggle('on', !!big);
  }
  function setExitHint(strong) { exit.classList.toggle('strong', !!strong); }

  function setVig(v) {
    const q = Math.round(v * 100) / 100;
    if (q === vigLast) return;
    vigLast = q;
    vig.style.opacity = String(q);
  }

  /** Took damage: red vignette pulse + an arrow toward the attacker (rel = angle from the view direction, + = left). */
  function hurt(amount, rel) {
    hurtPulse = Math.min(1, Math.max(hurtPulse, 0.35 + amount / 22));
    if (rel == null) return;
    let d = dirPool[0];
    for (const x of dirPool) if (x.t < d.t) d = x;
    d.t = 1; d.a = rel;
    d.node.style.transform = `rotate(${(-rel).toFixed(3)}rad)`;
  }

  function showDeath(lost, round) {
    deathS.innerHTML = '';
    deathS.append('Lost ', el('b.g', fmt.gold(lost.gold)), ' and ', el('b.sh', `${fmt.int(lost.shards)} ore shards`));
    deathR.textContent = round > 0 ? `You reached round ${round}` : '';
    death.classList.add('on');
  }
  function hideDeath() { death.classList.remove('on'); }

  /** Floating number at a world position. reward = { gold, shards } line under it. */
  function number(pos, text, { cls = '', reward = null, color = null, life = 0.9, rise = 70, pop = 1.5 } = {}) {
    let n = null;
    for (let i = 0; i < NUM; i++) if (!nums[i].alive) { n = nums[i]; break; }
    if (!n) { n = nums[numCursor]; numCursor = (numCursor + 1) % NUM; }
    n.alive = true; n.p.copy(pos); n.t = 0; n.life = life; n.rise = rise; n.pop = pop; n.dx = (Math.random() - 0.5) * 46;
    const c = `bva-num${cls ? ` ${cls}` : ''}`;
    if (n.cls !== c) { n.node.className = c; n.cls = c; }
    n.main.textContent = text;
    if (reward) {
      n.rew.style.display = 'block';
      n.rew.innerHTML = '';
      if (reward.gold) n.rew.append(`+${reward.gold}g`);
      if (reward.shards) n.rew.append(el('em', `+${reward.shards} ◆`));
    } else n.rew.style.display = 'none';
    if (color) n.node.style.setProperty('--gc', color);
    return n;
  }

  // ---------------------------------------------------------------- frame
  function update(dt, t) {
    if (!shown.on) return;
    // HP bar: fill snaps, the pale trail lingers then drains
    if (trailHold > 0) trailHold -= dt;
    else if (trailFrac > hpFrac) trailFrac = Math.max(hpFrac, trailFrac - dt * 0.9);
    if (trailFrac < hpFrac) trailFrac = hpFrac;
    const fq = Math.round(hpFrac * 400), tq = Math.round(trailFrac * 400);
    if (fq !== fillShown) { fillShown = fq; fill.style.transform = `scaleX(${fq / 400})`; }
    if (tq !== trailShown) { trailShown = tq; trail.style.transform = `scaleX(${tq / 400})`; }
    // vignette: hurt pulse + a slow heartbeat when low
    hurtPulse = Math.max(0, hurtPulse - dt * 1.5);
    const beat = lowHp ? 0.28 + 0.14 * Math.max(0, Math.sin(t * 5.2)) : 0;
    setVig(Math.min(1, Math.max(hurtPulse, beat)));
    for (let i = 0; i < dirPool.length; i++) {
      const d = dirPool[i];
      if (d.t <= 0) continue;
      d.t = Math.max(0, d.t - dt * 1.25);
      d.node.style.opacity = d.t > 0 ? d.t.toFixed(2) : '0';
    }
    // numbers
    for (let i = 0; i < NUM; i++) {
      const n = nums[i];
      if (!n.alive) continue;
      n.t += dt;
      const k = n.t / n.life;
      if (k >= 1) { n.alive = false; n.node.style.opacity = '0'; continue; }
      proj.copy(n.p).project(ctx.camera);
      if (proj.z > 1 || Math.abs(proj.x) > 1.2 || Math.abs(proj.y) > 1.2) { n.node.style.opacity = '0'; continue; }
      const e = 1 - (1 - k) * (1 - k) * (1 - k);
      const popK = Math.min(1, n.t / 0.13);
      const sc = n.pop + (1 - n.pop) * (1 - (1 - popK) * (1 - popK) * (1 - popK));
      const x = (proj.x * 0.5 + 0.5) * innerWidth + n.dx * e;
      const y = Math.max(110, (-proj.y * 0.5 + 0.5) * innerHeight - n.rise * e);
      n.node.style.opacity = (k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35).toFixed(3);
      n.node.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${sc.toFixed(3)})`;
    }
  }

  return { show, setRound, setLeft, setHp, setWeapon, setCenter, setExitHint, hurt, showDeath, hideDeath, number, update, get visible() { return shown.on; } };
}
