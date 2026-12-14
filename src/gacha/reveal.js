// BEDROCK VAULT — the capsule reveal: full-screen DOM/CSS show for Crew Capsule pulls. OWNER: gacha agent.
//
//   createReveal(ctx) → { show(results, { banner }) → Promise (resolves when the player closes it), active() }
//   ×1: the capsule drops in, shakes (1 common · 2 rare · 3 epic · 4 legendary, a gold glint sweeps a legendary
//       before its last shake), cracks open with a rarity-coloured burst + sparks, and the crew CARD flips in with
//       NEW! / ★ UP! / +gold badges and a caption. ×10: ten capsules drop into a grid and open one by one (a
//       legendary gets its own golden moment); "Skip" reveals everything; any card can be clicked to see it big.
//   Keys while it plays: Space / Enter / E = next (fast-forward), Esc = skip / close. The rest of the game's keys are
//   swallowed (capture listener) so nothing behind it reacts. prefers-reduced-motion → no drop / shakes / turn: the
//   card shows its back, then swaps straight to its face.
//   Face-down until the turn: a crew card's face (and everything that names it: hover title, caption, New/★ chips,
//   the ×10 summary) only shows once its flip passes edge-on (90°) — see flipCard().
//   Test hooks: reveal-skip, reveal-continue, reveal-card-<i>.
//   Only DOM + CSS: no WebGL. The one per-frame job is posing a card while it turns (a requestAnimationFrame loop
//   that ends with the turn).

import { CREW, CREW_ROLES, RARITIES } from '../core/data.js';
import { el, injectStyle } from '../ui/dom.js';
import { crewCard, perkText, starsText, RARITY_LABEL } from './crewArt.js';
import { RANK } from './roll.js';

const SHAKES = { common: 1, rare: 2, epic: 3, legendary: 4 };
const FLIP_MS = 850;          // the card's turn-in (was the bv-gx-flipin CSS animation: same length + easing)
const FLIP_MS_REDUCED = 400;  // reduced motion: back for half of this, then the face — no turn
const PERSP = { lg: 900, sm: 600 };

/** CSS cubic-bezier(x1, y1, x2, y2) as a function of time 0..1 (bisection on x; x1, x2 ∈ [0, 1] so x is monotonic). */
function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, s = x;
    for (let i = 0; i < 24; i++) { s = (lo + hi) / 2; if (((ax * s + bx) * s + cx) * s < x) lo = s; else hi = s; }
    return ((ay * s + by) * s + cy) * s;
  };
}
const FLIP_EASE = cubicBezier(0.2, 0.9, 0.25, 1.15); // overshoots a little past face-on, like before
const CSS = `
.bv-gx { position: absolute; inset: 0; pointer-events: auto; overflow: hidden; font-family: var(--bv-font); color: var(--bv-text); --rc: #ffb347;
  background: radial-gradient(ellipse at 50% 42%, rgba(70,42,16,0.9), rgba(10,7,5,0.97) 68%); animation: bv-gx-in 0.3s ease-out; cursor: pointer; user-select: none; }
.bv-gx.closing { animation: bv-gx-out 0.28s ease-in forwards; }
@keyframes bv-gx-in { from { opacity: 0; } } @keyframes bv-gx-out { to { opacity: 0; } }
.bv-gx-dust { position: absolute; inset: 0; pointer-events: none; opacity: 0.5;
  background-image: radial-gradient(circle at 20% 30%, rgba(255,210,140,0.25) 0 1.5px, transparent 2px), radial-gradient(circle at 70% 60%, rgba(255,210,140,0.2) 0 1px, transparent 1.6px),
    radial-gradient(circle at 40% 80%, rgba(255,210,140,0.2) 0 1.2px, transparent 1.8px), radial-gradient(circle at 85% 20%, rgba(255,210,140,0.25) 0 1.4px, transparent 2px);
  background-size: 220px 180px, 260px 210px, 300px 240px, 340px 260px; animation: bv-gx-dust 18s linear infinite; }
@keyframes bv-gx-dust { to { background-position: 0 -180px, 0 -210px, 0 -240px, 0 -260px; } }
.bv-gx-rays { position: absolute; left: 50%; top: var(--cy, 42%); width: 220vmax; height: 220vmax; margin: -110vmax 0 0 -110vmax; pointer-events: none; opacity: 0;
  background: repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--rc) 55%, transparent) 0deg 5deg, transparent 5deg 15deg);
  -webkit-mask-image: radial-gradient(circle, #000 0, rgba(0,0,0,0.5) 14%, transparent 34%); mask-image: radial-gradient(circle, #000 0, rgba(0,0,0,0.5) 14%, transparent 34%);
  transition: opacity 0.7s ease; animation: bv-gx-spin 28s linear infinite; }
.bv-gx.open .bv-gx-rays { opacity: var(--rays, 0.4); }
@keyframes bv-gx-spin { to { transform: rotate(360deg); } }
.bv-gx-glow { position: absolute; left: 50%; top: var(--cy, 42%); width: 70vmin; height: 70vmin; margin: -35vmin 0 0 -35vmin; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, color-mix(in srgb, var(--rc) 45%, transparent), transparent 62%); opacity: 0; transition: opacity 0.6s; }
.bv-gx.open .bv-gx-glow { opacity: 0.9; }
.bv-gx-stage { position: absolute; left: 50%; top: var(--cy, 42%); width: 0; height: 0; }

/* capsule */
.bv-gx-cap { --cs: 170px; --cc: #a9b4bf; position: absolute; left: calc(var(--cs) / -2); top: calc(var(--cs) / -2); width: var(--cs); height: var(--cs); }
.bv-gx-cap .aura { position: absolute; inset: -45%; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--cc) 70%, transparent), transparent 62%);
  opacity: var(--aura, 0.25); transition: opacity 0.3s; animation: bv-gx-pulse 1.1s ease-in-out infinite; }
@keyframes bv-gx-pulse { 50% { transform: scale(1.08); } }
.bv-gx-cap .body { position: absolute; inset: 0; }
.bv-gx-cap .top, .bv-gx-cap .bot { position: absolute; left: 0; right: 0; height: 50%; }
.bv-gx-cap .top { top: 0; border-radius: 999px 999px 0 0; background: radial-gradient(circle at 34% 38%, #fff 0, color-mix(in srgb, var(--cc) 55%, #fff) 14%, var(--cc) 42%, color-mix(in srgb, var(--cc) 55%, #000) 100%);
  box-shadow: inset 0 -0.06em 0.2em rgba(0,0,0,0.25); transform-origin: 20% 100%; }
.bv-gx-cap .bot { top: 50%; border-radius: 0 0 999px 999px; background: radial-gradient(circle at 34% -10%, #fff, #f3ead8 40%, #c9b89a 85%, #9a8a6c); transform-origin: 80% 0; }
.bv-gx-cap .band { position: absolute; left: -2%; right: -2%; top: 46%; height: 8%; border-radius: 99px; background: linear-gradient(#f2d48a, #b8862a 60%, #7a5a1a); box-shadow: 0 2px 4px rgba(0,0,0,0.4); }
.bv-gx-cap .hi { position: absolute; left: 20%; top: 12%; width: 26%; height: 14%; border-radius: 50%; background: rgba(255,255,255,0.65); filter: blur(1px); transform: rotate(-24deg); }
.bv-gx-cap .glint { position: absolute; inset: 0; border-radius: 50%; overflow: hidden; opacity: 0; }
.bv-gx-cap .glint::after { content: ''; position: absolute; top: -20%; bottom: -20%; width: 34%; left: -50%; transform: skewX(-20deg);
  background: linear-gradient(90deg, transparent, rgba(255,246,200,0.95), transparent); }
.bv-gx-cap.glinting .glint { opacity: 1; } .bv-gx-cap.glinting .glint::after { animation: bv-gx-glint 0.65s ease-in-out; }
@keyframes bv-gx-glint { to { left: 120%; } }
.bv-gx-cap.drop .body { animation: bv-gx-drop 0.7s cubic-bezier(.3,.7,.4,1) both; }
@keyframes bv-gx-drop { 0% { transform: translateY(-75vh) rotate(-40deg); } 62% { transform: translateY(0) rotate(8deg); } 76% { transform: translateY(-9%) rotate(-4deg); } 88% { transform: translateY(0) rotate(2deg); } 100% { transform: none; } }
.bv-gx-cap.shake .body { animation: bv-gx-shake var(--sd, 0.42s) ease-in-out; }
@keyframes bv-gx-shake { 0%,100% { transform: none; } 15% { transform: translateX(-7%) rotate(-14deg); } 35% { transform: translateX(6%) rotate(12deg); }
  55% { transform: translateX(-5%) rotate(-9deg); } 75% { transform: translateX(3%) rotate(6deg); } 90% { transform: translateY(-4%) rotate(-2deg); } }
.bv-gx-cap.crack .top { animation: bv-gx-top 0.6s cubic-bezier(.2,.8,.3,1) forwards; }
.bv-gx-cap.crack .bot { animation: bv-gx-bot 0.6s cubic-bezier(.2,.8,.3,1) forwards; }
.bv-gx-cap.crack .band, .bv-gx-cap.crack .hi, .bv-gx-cap.crack .aura { animation: bv-gx-fade 0.25s forwards; }
@keyframes bv-gx-top { to { transform: translate(-60%, -130%) rotate(-55deg); opacity: 0; } }
@keyframes bv-gx-bot { to { transform: translate(55%, 110%) rotate(40deg); opacity: 0; } }
@keyframes bv-gx-fade { to { opacity: 0; } }
.bv-gx-burst { position: absolute; left: -120px; top: -120px; width: 240px; height: 240px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, #fff 0, color-mix(in srgb, var(--rc) 80%, #fff) 22%, color-mix(in srgb, var(--rc) 50%, transparent) 46%, transparent 70%);
  animation: bv-gx-burst 0.9s ease-out forwards; }
@keyframes bv-gx-burst { 0% { transform: scale(0.1); opacity: 1; } 40% { opacity: 1; } 100% { transform: scale(4.2); opacity: 0; } }
.bv-gx-spark { position: absolute; left: -5px; top: -5px; width: 10px; height: 10px; border-radius: 2px; pointer-events: none; background: var(--sc, #fff);
  box-shadow: 0 0 8px var(--sc, #fff); animation: bv-gx-spark var(--sl, 1s) cubic-bezier(.15,.7,.3,1) forwards; }
@keyframes bv-gx-spark { from { transform: rotate(var(--a)) translateX(10px) scale(1); opacity: 1; } to { transform: rotate(var(--a)) translateX(var(--d)) translateY(var(--g, 0px)) scale(0.3) rotate(220deg); opacity: 0; } }

/* card — posed by flipCard() every frame (inline styles): the container only lifts / scales / fades in (2D), and each
   face turns on its own perspective() transform, so nothing depends on preserve-3d (which opacity / filter flatten,
   showing the face mirrored). The front face is visibility:hidden until .face-up, which flipCard() adds the frame the
   card passes edge-on (90°): the crew card never paints (or shows its hover title) while it is face-down. No CSS
   animation touches the flip's transform or opacity. */
.bv-gx-flip { position: absolute; }
.bv-gx-flip > .bv-gx-face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.bv-gx-flip > .bv-gx-face.front { visibility: hidden; pointer-events: none; transform: rotateY(180deg); }
.bv-gx-flip.face-up > .bv-gx-face.front { visibility: visible; pointer-events: auto; }
.bv-gx-flip.face-up > .bv-gx-face.bv-gx-back { visibility: hidden; }
.bv-gx-back { border-radius: 0.72em; font-size: 15.5px;
  background: radial-gradient(circle at 50% 42%, #ffd98a 0 9%, #b8862a 10% 13%, transparent 14%), repeating-linear-gradient(45deg, #5a3a1a 0 8px, #4a2e14 8px 16px);
  box-shadow: inset 0 0 0 0.45em #c8963a, inset 0 0 0 0.6em #3a2410, 0 0.6em 1.6em rgba(0,0,0,0.6); }
.bv-gx-one .bv-gx-flip { left: -108px; top: -152px; width: 217px; height: 304px; }

.bv-gx-cap-caption { position: absolute; left: 0; right: 0; text-align: center; pointer-events: none; }
.bv-gx-one .bv-gx-cap-caption { top: calc(var(--cy, 42%) + 168px); }
.bv-gx-cap-caption .hd { font-size: 15px; letter-spacing: 0.32em; text-transform: uppercase; font-weight: 800; color: var(--rc); text-shadow: 0 0 18px color-mix(in srgb, var(--rc) 60%, transparent); }
.bv-gx-cap-caption .nm { font-size: clamp(26px, 3.4vw, 40px); font-weight: 900; letter-spacing: 0.04em; margin-top: 2px; color: #fff7ec; text-shadow: 0 2px 0 #000, 0 0 24px color-mix(in srgb, var(--rc) 55%, transparent); }
.bv-gx-cap-caption .sub { font-size: 15px; color: var(--bv-muted); margin-top: 4px; }
.bv-gx-cap-caption .sub b { color: var(--bv-gold); }
.bv-gx-cap-caption .chips { display: flex; gap: 8px; justify-content: center; margin-top: 8px; flex-wrap: wrap; }
.bv-gx-chip { font-size: 13px; font-weight: 900; letter-spacing: 0.12em; text-transform: uppercase; padding: 4px 12px; border-radius: 99px; color: #1a1006; background: var(--bv-gold); box-shadow: 0 0 16px rgba(255,210,94,0.45); animation: bv-gx-pop 0.5s cubic-bezier(.2,1.6,.4,1) both; }
.bv-gx-chip.new { background: linear-gradient(180deg, #fff0b0, #ffb347); }
.bv-gx-chip.up { background: linear-gradient(180deg, #fff6c0, #ffc83a); }
.bv-gx-chip.gold { background: linear-gradient(180deg, #ffe9a0, #e0a63a); }
.bv-gx-chip.feat { background: linear-gradient(180deg, #ffd9f6, #ff7ac8); }
.bv-gx-chip.pity { background: linear-gradient(180deg, #d9f2ff, #5ec8ff); }
@keyframes bv-gx-pop { from { transform: scale(0.2); opacity: 0; } }
.bv-gx-fadein { animation: bv-gx-rise 0.45s ease-out both; }
@keyframes bv-gx-rise { from { transform: translateY(10px); opacity: 0; } }

.bv-gx-bar { position: absolute; left: 0; right: 0; bottom: 22px; display: flex; gap: 12px; justify-content: center; align-items: center; }
.bv-gx-bar .bv-btn { font-size: 16px; padding: 10px 26px; letter-spacing: 0.12em; text-transform: uppercase; }
.bv-gx-hint { position: absolute; left: 0; right: 0; bottom: 74px; text-align: center; font-size: 13px; letter-spacing: 0.2em; text-transform: uppercase; color: rgba(239,230,218,0.55); pointer-events: none; }
.bv-gx-skip { position: absolute; right: 22px; top: 18px; }

/* ×10 grid */
.bv-gx-ten .bv-gx-grid { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); display: grid; grid-template-columns: repeat(5, 140px); grid-auto-rows: 196px; gap: 16px 14px; }
.bv-gx-cell { position: relative; width: 140px; height: 196px; perspective: 800px; }
.bv-gx-cell .bv-gx-cap { --cs: 92px; left: calc(50% - 46px); top: calc(50% - 46px); }
.bv-gx-cell .bv-gx-flip { inset: 0; }
.bv-gx-cell .bv-gx-back { font-size: 10px; }
.bv-gx-cell .bv-gx-burst { left: calc(50% - 120px); top: calc(50% - 120px); }
.bv-gx-cell .bv-gx-stagelet { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
.bv-gx-cell.faced { cursor: zoom-in; }
.bv-gx-cell.faced:hover .bv-card { filter: brightness(1.08); }
.bv-gx-cell .tagrow { position: absolute; left: 0; right: 0; bottom: -14px; display: flex; justify-content: center; gap: 4px; z-index: 12; pointer-events: none; }
.bv-gx-cell .tagrow .bv-gx-chip { font-size: 10px; padding: 2px 8px; letter-spacing: 0.08em; }
.bv-gx-ten.goldmoment::after { content: ''; position: absolute; inset: 0; background: rgba(0,0,0,0.45); pointer-events: none; animation: bv-gx-in 0.3s; }
.bv-gx-cell.spot { z-index: 5; }
.bv-gx-sum { position: absolute; left: 0; right: 0; top: calc(46% + 222px); text-align: center; font-size: 15px; color: var(--bv-muted); }
.bv-gx-sum b { color: var(--bv-text); } .bv-gx-sum .g { color: var(--bv-gold); }
.bv-gx-title { position: absolute; left: 0; right: 0; top: 16px; text-align: center; font-size: 15px; letter-spacing: 0.34em; text-transform: uppercase; color: rgba(255,207,138,0.85); pointer-events: none; }
.bv-gx-zoom { position: absolute; inset: 0; background: rgba(6,4,3,0.78); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; animation: bv-gx-in 0.2s; z-index: 20; cursor: zoom-out; }
.bv-gx-zoom .bv-gx-cap-caption { position: static; }

@media (prefers-reduced-motion: reduce) {
  .bv-gx-rays, .bv-gx-dust, .bv-gx-cap .aura { animation: none; }
}
`;

export function createReveal(ctx) {
  let active = null; // { root, fast, waiters, onKey, resolveClose }
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
  const play = (n, o) => { if (!active || active.fast) return; try { ctx.audio?.play?.(n, o); } catch { /* audio optional */ } };
  const playAlways = (n, o) => { try { ctx.audio?.play?.(n, o); } catch { /* audio optional */ } };

  function wait(ms) {
    const A = active;
    if (!A || A.fast || ms <= 0) return Promise.resolve();
    return new Promise((res) => {
      const t = setTimeout(() => { A.waiters.delete(done); res(); }, ms);
      const done = () => { clearTimeout(t); res(); };
      A.waiters.add(done);
    });
  }
  function fastForward() { const A = active; if (!A) return; A.fast = true; for (const w of [...A.waiters]) w(); A.waiters.clear(); }
  const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };

  function capsuleEl(rarity) {
    const c = el('div.bv-gx-cap', el('div.aura'), el('div.body', el('div.top'), el('div.bot'), el('div.band'), el('div.hi'), el('div.glint')));
    c.style.setProperty('--cc', RARITIES[rarity].color);
    return c;
  }
  function sparks(parent, rarity, n) {
    if (reduced()) return;
    const col = RARITIES[rarity].color;
    for (let i = 0; i < n; i++) {
      const s = el('div.bv-gx-spark');
      const big = rarity === 'legendary' || rarity === 'epic';
      s.style.setProperty('--a', `${(i / n) * 360 + Math.random() * 14}deg`);
      s.style.setProperty('--d', `${(big ? 190 : 120) + Math.random() * (big ? 160 : 90)}px`);
      s.style.setProperty('--g', `${Math.random() * 40}px`);
      s.style.setProperty('--sl', `${0.7 + Math.random() * 0.6}s`);
      s.style.setProperty('--sc', i % 3 === 0 ? '#fff4d0' : rarity === 'common' ? '#e8eef4' : col);
      if (i % 4 === 0) { s.style.borderRadius = '50%'; s.style.width = s.style.height = '6px'; }
      parent.appendChild(s);
      setTimeout(() => s.remove(), 1500);
    }
  }
  function burst(parent, rarity) {
    const b = el('div.bv-gx-burst');
    b.style.setProperty('--rc', RARITIES[rarity].color);
    parent.appendChild(b);
    setTimeout(() => b.remove(), 950);
  }
  function chips(r, { small = false } = {}) {
    const out = [];
    if (r.isNew) out.push(el('span.bv-gx-chip.new', small ? 'New' : 'New crew!'));
    if (r.starUp) out.push(el('span.bv-gx-chip.up', small ? `★${r.stars}` : `★ Star up! ${starsText(r.stars)}`));
    if (r.gold) out.push(el('span.bv-gx-chip.gold', `+${r.gold}g`));
    if (!small && r.featured) out.push(el('span.bv-gx-chip.feat', 'Featured'));
    if (!small && (r.reason === 'legendary' || r.reason === 'epic')) out.push(el('span.bv-gx-chip.pity', 'Pity guarantee'));
    return out;
  }
  function badges(r) {
    const b = [];
    if (r.isNew) b.push({ text: 'New!', kind: 'new' });
    if (r.starUp) b.push({ text: '★ Up!', kind: 'star' });
    if (r.gold) b.push({ text: `+${r.gold}g`, kind: 'gold' });
    return b;
  }
  function cardFlip(r, size = 'lg') {
    const card = crewCard({ id: r.id, stars: r.stars }, { size, badges: badges(r) });
    // the card's hover title names the crew while it is still face-down: it goes back on at the turn
    card.dataset.cardTitle = card.title || '';
    card.removeAttribute('title');
    const front = el('div.bv-gx-face.front', card), back = el('div.bv-gx-face.bv-gx-back');
    const f = el('div.bv-gx-flip', front, back);
    f._gx = { card, front, back, size, pose: {}, faceUp: false };
    return f;
  }

  function setPose(G, key, node, prop, value) {
    if (G.pose[key] === value) return;
    G.pose[key] = value;
    node.style[prop] = value;
  }
  /** Pose a flip at progress p (0..1). Returns true once the card has passed edge-on (its face should show). */
  function poseFlip(f, p, still) {
    const G = f._gx;
    const { front, back } = G;
    if (still) { // reduced motion: no turn and no mirrored frame — the back fades in, then the face replaces it
      setPose(G, 'op', f, 'opacity', p >= 0.4 ? '' : (p / 0.4).toFixed(3));
      setPose(G, 'front', front, 'transform', 'none');
      setPose(G, 'back', back, 'transform', 'none');
      return p >= 0.5;
    }
    const k = FLIP_EASE(p);
    const a = 180 * (1 - k); // the face's turn: 180° = facing away, 0° = face-on (overshoots slightly below 0)
    const P = PERSP[G.size] || PERSP.lg;
    setPose(G, 'op', f, 'opacity', p >= 0.25 ? '' : (p / 0.25).toFixed(3));
    setPose(G, 'box', f, 'transform', p >= 1 ? '' : `translateY(${(30 * (1 - k)).toFixed(2)}px) scale(${(0.35 + 0.65 * k).toFixed(4)})`);
    setPose(G, 'front', front, 'transform', p >= 1 ? 'none' : `perspective(${P}px) rotateY(${a.toFixed(2)}deg)`);
    setPose(G, 'back', back, 'transform', `perspective(${P}px) rotateY(${(a - 180).toFixed(2)}deg)`);
    return k >= 0.5;
  }
  /** Turn a card face-up. onFace runs the frame the face first shows; the returned promise resolves then too.
   *  Runs on wall-clock time (requestAnimationFrame), so a skip never jumps a turning card — cards that start
   *  together turn together, still face-down until they pass 90°. A timer finishes the turn if frames stall. */
  function flipCard(f, onFace) {
    const G = f._gx;
    const still = reduced();
    const dur = still ? FLIP_MS_REDUCED : FLIP_MS;
    const t0 = performance.now();
    let resolveFace;
    const faced = new Promise((res) => { resolveFace = res; });
    let done = false;
    const tick = (now) => {
      if (done) return;
      const p = Math.min(1, Math.max(0, ((now ?? performance.now()) - t0) / dur));
      const up = poseFlip(f, p, still);
      if (up && !G.faceUp) {
        G.faceUp = true;
        f.classList.add('face-up');
        if (G.card.dataset.cardTitle) G.card.title = G.card.dataset.cardTitle;
        try { onFace?.(); } catch (err) { console.error('[gacha] reveal face', err); }
        resolveFace();
      }
      if (p >= 1) { done = true; clearTimeout(safety); return; }
      requestAnimationFrame(tick);
    };
    const safety = setTimeout(() => tick(t0 + dur), dur + 150);
    tick(t0);
    return faced;
  }
  function caption(r) {
    const def = CREW[r.id];
    const role = CREW_ROLES[def.role];
    const hd = r.isNew ? `${RARITY_LABEL[def.rarity]} ${role.name} joins your crew!` : r.starUp ? `${RARITY_LABEL[def.rarity]} ${role.name} — star up!` : `${RARITY_LABEL[def.rarity]} ${role.name} — already at max stars`;
    const sub = r.gold ? el('div.sub', 'A max-star duplicate turns into ', el('b', `${r.gold} gold`), '.') : el('div.sub', perkText(r.id, r.stars), ' · assign them at the Bunkhouse');
    return el('div.bv-gx-cap-caption.bv-gx-fadein', { style: { '--rc': RARITIES[def.rarity].color } },
      el('div.hd', hd), el('div.nm', def.name), sub, el('div.chips', ...chips(r)));
  }

  /** Open the capsule in `stage` (capsule element already dropped). Resolves after the crack. */
  async function openCapsule(root, stage, cap, r, { big = true } = {}) {
    const n = reduced() ? 0 : SHAKES[r.rarity];
    for (let i = 0; i < n; i++) {
      if (r.rarity === 'legendary' && i === n - 1) {
        cap.classList.add('glinting'); play('rise');
        await wait(big ? 720 : 520);
      }
      cap.style.setProperty('--aura', String(0.25 + (i + 1) * 0.18));
      cap.style.setProperty('--sd', big ? `${0.36 + i * 0.05}s` : '0.3s');
      restart(cap, 'shake');
      play('ui');
      await wait(big ? 520 + i * 60 : 360);
    }
    root.style.setProperty('--rc', RARITIES[r.rarity].color);
    root.style.setProperty('--rays', r.rarity === 'legendary' ? '0.75' : r.rarity === 'epic' ? '0.55' : r.rarity === 'rare' ? '0.35' : '0.18');
    cap.classList.add('crack');
    if (!active?.fast || big) {
      burst(stage, r.rarity);
      sparks(stage, r.rarity, big ? (r.rarity === 'legendary' ? 40 : r.rarity === 'epic' ? 30 : 18) : (RANK[r.rarity] >= 2 ? 16 : 8));
    }
    if (big) root.classList.add('open');
    play('chest');
    if (RANK[r.rarity] >= 2) play('fanfare');
    await wait(big ? 240 : 150);
  }

  async function single(root, r) {
    root.classList.add('bv-gx-one');
    const stage = el('div.bv-gx-stage');
    root.appendChild(stage);
    const cap = capsuleEl(r.rarity);
    stage.appendChild(cap);
    if (!reduced()) { cap.classList.add('drop'); setTimeout(() => active && play('clunk'), 420); await wait(760); }
    await openCapsule(root, stage, cap, r);
    cap.remove();
    const f = cardFlip(r, 'lg');
    stage.appendChild(f);
    const faced = flipCard(f);
    play('flip');
    await wait(560);
    await faced; // a skip ends the wait early: the caption names the crew, so it still waits for the face
    if (active?.root !== root) return;
    root.appendChild(caption(r));
    if (r.gold) play('coins', { n: 6 });
  }

  async function ten(root, results, cells) {
    root.classList.add('bv-gx-ten');
    const grid = el('div.bv-gx-grid');
    root.appendChild(grid);
    const caps = [];
    results.forEach((r, i) => {
      const cell = el('div.bv-gx-cell', { 'data-test': `reveal-card-${i}` });
      const stagelet = el('div.bv-gx-stagelet');
      const cap = capsuleEl(r.rarity);
      cell.append(cap, stagelet);
      grid.appendChild(cell);
      cells.push(cell); caps.push(cap);
      if (!reduced()) { cap.style.animationDelay = `${i * 60}ms`; cap.querySelector('.body').style.animationDelay = `${i * 70}ms`; cap.classList.add('drop'); }
    });
    play('clunk');
    await wait(reduced() ? 0 : 900);
    for (let i = 0; i < results.length; i++) {
      const r = results[i], cell = cells[i], cap = caps[i];
      const gold = r.rarity === 'legendary' && !active?.fast;
      if (gold) { root.classList.add('goldmoment'); cell.classList.add('spot'); await wait(350); }
      await openCapsule(root, cell.querySelector('.bv-gx-stagelet'), cap, r, { big: gold });
      showCell(cell, cap, r, i);
      if (gold) { await wait(1100); root.classList.remove('goldmoment', 'open'); cell.classList.remove('spot'); }
      else await wait(RANK[r.rarity] >= 2 ? 420 : 160);
    }
  }
  const facedOf = new WeakMap(); // cell → promise that resolves once its card shows its face
  function showCell(cell, cap, r, i) {
    if (cell.classList.contains('shown')) return facedOf.get(cell);
    cap.remove();
    const f = cardFlip(r, 'sm');
    cell.appendChild(f);
    cell.classList.add('shown');
    // still face-down: a click falls through to the overlay (fast-forward); zoom + New/★ chips come with the face
    cell.onclick = (e) => { if (!cell.classList.contains('faced')) return; e.stopPropagation(); zoom(r); };
    const faced = flipCard(f, () => {
      cell.classList.add('faced');
      cell.appendChild(el('div.tagrow', ...chips(r, { small: true })));
    });
    facedOf.set(cell, faced);
    void i;
    play('flip');
    return faced;
  }
  function zoom(r) {
    const A = active; if (!A) return;
    const z = el('div.bv-gx-zoom', { onclick: (e) => { e.stopPropagation(); z.remove(); } },
      el('div', { style: { position: 'relative', width: '217px', height: '304px' } }, crewCard({ id: r.id, stars: r.stars }, { size: 'lg', badges: badges(r) })),
      caption(r));
    A.root.appendChild(z);
  }

  /** results: [{ id, rarity, isNew, starUp, gold, stars, featured, reason }] */
  function show(results, { banner = 'standard' } = {}) {
    if (active) close();
    injectStyle('gacha-reveal', CSS);
    const layer = ctx.ui?.layer?.('gacha', 26) || document.body;
    const root = el('div.bv-gx', el('div.bv-gx-dust'), el('div.bv-gx-glow'), el('div.bv-gx-rays'));
    root.style.setProperty('--cy', results.length > 1 ? '46%' : '40%');
    root.appendChild(el('div.bv-gx-title', `${banner === 'featured' ? 'Featured' : 'Standard'} Capsules · ×${results.length}`));
    layer.appendChild(root);
    const A = active = { root, fast: false, waiters: new Set(), phase: 'anim', resolveClose: null, onKey: null };
    const cells = [];
    const bar = el('div.bv-gx-bar');
    const hint = el('div.bv-gx-hint', results.length > 1 ? 'Click to open faster' : 'Click to open');
    const skip = el('button.bv-btn.bv-gx-skip', { 'data-test': 'reveal-skip', onclick: (e) => { e.stopPropagation(); fastForward(); } }, 'Skip ⏭');
    root.append(hint, bar);
    if (results.length > 1) root.appendChild(skip);
    root.addEventListener('click', () => { if (A.phase === 'anim') fastForward(); });

    // swallow the game's keys while the show is up
    A.onKey = (e) => {
      if (active !== A) return;
      e.stopImmediatePropagation();
      if (e.type !== 'keydown' || e.repeat) return;
      if (['Space', 'Enter', 'KeyE', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); if (A.phase === 'anim') fastForward(); else close(); }
      else if (e.code === 'Escape') { e.preventDefault(); if (A.phase === 'anim') fastForward(); else close(); }
    };
    window.addEventListener('keydown', A.onKey, true);
    window.addEventListener('keyup', A.onKey, true);

    const done = new Promise((res) => { A.resolveClose = res; });
    (async () => {
      try {
        if (results.length === 1) await single(root, results[0]);
        else await ten(root, results, cells);
      } catch (err) { console.error('[gacha] reveal failed', err); }
      if (active !== A) return;
      // make sure everything is shown (skip / fast-forward)
      if (results.length > 1) {
        const caps = cells.map((c) => c.querySelector('.bv-gx-cap'));
        results.forEach((r, i) => { if (!cells[i].classList.contains('shown')) showCell(cells[i], caps[i] || el('div'), r, i); });
        root.classList.remove('goldmoment');
        // the summary counts new crew / rarities: it waits until every card shows its face (a skip turns the rest together)
        await Promise.all(cells.map((c) => facedOf.get(c)));
        if (active !== A) return;
        const best = results.reduce((b, r) => (RANK[r.rarity] > RANK[b.rarity] ? r : b), results[0]);
        root.style.setProperty('--rc', RARITIES[best.rarity].color);
        root.classList.add('open');
        const nNew = results.filter((r) => r.isNew).length, nUp = results.filter((r) => r.starUp).length, g = results.reduce((a, r) => a + (r.gold || 0), 0);
        const count = (k) => results.filter((r) => r.rarity === k).length;
        root.appendChild(el('div.bv-gx-sum.bv-gx-fadein',
          el('b', `${nNew} new`), ` crew · `, el('b', `${nUp}`), ` star-up${nUp === 1 ? '' : 's'}`, g ? el('span', ' · ', el('span.g', `+${g}g`)) : '',
          el('br'), ['legendary', 'epic', 'rare', 'common'].filter((k) => count(k)).map((k) => `${count(k)} ${RARITY_LABEL[k]}`).join(' · '),
          ' — click a card to see it big'));
        if (A.fast) playAlways('flip');
      }
      skip.remove();
      A.phase = 'done';
      hint.textContent = results.length > 1 ? '' : 'Click to continue';
      bar.appendChild(el('button.bv-btn.gold', { 'data-test': 'reveal-continue', onclick: (e) => { e.stopPropagation(); close(); } }, 'Continue'));
      root.addEventListener('click', (e) => { if (A.phase === 'done' && results.length === 1 && e.target === root) close(); });
    })();
    return done;
  }

  function close() {
    const A = active;
    if (!A) return;
    A.fast = true;
    for (const w of [...A.waiters]) w();
    A.waiters.clear();
    active = null;
    window.removeEventListener('keydown', A.onKey, true);
    window.removeEventListener('keyup', A.onKey, true);
    A.root.classList.add('closing');
    setTimeout(() => A.root.remove(), 280);
    A.resolveClose?.();
  }

  return { show, close, active: () => !!active, fastForward };
}
