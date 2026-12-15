// BEDROCK VAULT — UI spotlight: when a quest step needs a click inside a panel, dim the rest of the screen, ring the
// button (found by data-test) with a pulsing outline and put a short pointer bubble next to it. OWNER: tutorial agent.
//
//   const spot = createSpotlight(ctx)
//   spot.set({ key, panel: RegExp | string | null, sel: () => [css], text } | null)
//   spot.update(dt)
// The bubble is placed where it covers no button; clicking the target clears it (it comes back on the next button if
// the step still isn't done).
// FORCED (beta default; spec.force !== false): the dim stays on, and while the target is ringed a click anywhere else in
// the panel — or on the backdrop — is swallowed: the ring shakes and the bubble says what to press. Esc still closes the
// panel, so nobody is ever stuck. Tests (debug forceInput) are never blocked.

import { el, injectStyle } from '../ui/dom.js';
import { pipFace } from './art.js';

const CSS = `
#bv-spot { position: absolute; inset: 0; pointer-events: none; }
#bv-spot .hole { position: absolute; left: 0; top: 0; width: 10px; height: 10px; border-radius: 10px; opacity: 0;
  box-shadow: 0 0 0 200vmax rgba(5,3,2,0.5); transition: opacity 0.3s, box-shadow 0.9s; }
#bv-spot.on .hole { opacity: 1; }
#bv-spot.soft .hole { box-shadow: 0 0 0 200vmax rgba(5,3,2,0); }
#bv-spot .ring { position: absolute; left: 0; top: 0; width: 10px; height: 10px; border-radius: 10px; opacity: 0; transition: opacity 0.3s;
  border: 2.5px solid #ffd25e; box-shadow: 0 0 14px rgba(255,210,94,0.8), inset 0 0 8px rgba(255,210,94,0.35); }
#bv-spot .ring::after { content: ''; position: absolute; inset: -3px; border-radius: inherit; border: 2px solid #ffd25e;
  animation: bv-spot-ping 1.3s cubic-bezier(.2,.7,.3,1) infinite; }
@keyframes bv-spot-ping { 0% { transform: scale(1); opacity: 0.9; } 100% { transform: scale(1.35); opacity: 0; } }
#bv-spot.on .ring { opacity: 1; }
#bv-spot .tip { position: absolute; left: 0; top: 0; max-width: 250px; display: flex; align-items: center; gap: 8px; padding: 6px 12px 6px 6px; border-radius: 12px;
  background: linear-gradient(180deg, rgba(46,33,20,0.98), rgba(26,19,13,0.98)); border: 1.5px solid rgba(255,195,90,0.7); color: #f6ebd9;
  font: 600 13.5px/1.3 var(--bv-font); box-shadow: 0 8px 22px rgba(0,0,0,0.55); opacity: 0; transition: opacity 0.25s; }
#bv-spot.on .tip.ok { opacity: 1; }
#bv-spot .tip .bv-pipface { flex: none; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 2px #d9a441; }
#bv-spot .tip::before { content: ''; position: absolute; width: 10px; height: 10px; background: inherit; border: inherit; transform: rotate(45deg); }
#bv-spot .tip.r::before { left: -6px; top: calc(50% - 5px); border-width: 0 0 1.5px 1.5px; }
#bv-spot .tip.l::before { right: -6px; top: calc(50% - 5px); border-width: 1.5px 1.5px 0 0; }
#bv-spot .tip.a::before { bottom: -6px; left: calc(50% - 5px); border-width: 0 1.5px 1.5px 0; }
#bv-spot .tip.b::before { top: -6px; left: calc(50% - 5px); border-width: 1.5px 0 0 1.5px; }
html.bv-q-low #bv-spot .ring::after, html.bv-q-safe #bv-spot .ring::after { animation-iteration-count: 4; }
#bv-spot .ring.nudge { animation: bv-spot-shake 0.45s; }
@keyframes bv-spot-shake { 0%,100% { margin-left: 0; } 20% { margin-left: -7px; } 40% { margin-left: 7px; } 60% { margin-left: -5px; } 80% { margin-left: 5px; } }
#bv-spot .tip.nudge { border-color: #ffd25e; box-shadow: 0 0 18px rgba(255,210,94,0.6), 0 8px 22px rgba(0,0,0,0.55); }
`;

const intersects = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const visible = (n) => {
  if (!n || !n.isConnected) return false;
  const r = n.getBoundingClientRect();
  return r.width > 2 && r.height > 2 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
};

export function createSpotlight(ctx) {
  injectStyle('tutorial-spotlight', CSS);
  const hole = el('div.hole');
  const ring = el('div.ring');
  const tipText = el('span');
  const tip = el('div.tip', pipFace(ctx, { size: 26 }), tipText);
  const root = el('div', { id: 'bv-spot' }, hole, ring, tip);
  ctx.ui.layer('spot', 26).appendChild(root);

  let spec = null;
  let targetEl = null;
  let acc = 0;
  let shownFor = 0;       // seconds the current target has been ringed (dim fades after a while)
  let snooze = 0;         // after a click on the target: wait a moment before looking for the next one
  const ringed = new WeakSet();
  let lastRect = null;

  function set(s) {
    if (s?.key && spec?.key === s.key) return;
    spec = s || null;
    targetEl = null; shownFor = 0; snooze = 0;
    if (!spec) clear();
    acc = 1;
  }
  function clear() {
    root.classList.remove('on', 'soft');
    tip.classList.remove('ok');
    targetEl = null; lastRect = null;
  }

  const forced = () => !!spec && spec.force !== false && !ctx.ui.debug?.forceInput;
  function nudge() {
    ring.classList.remove('nudge'); void ring.offsetWidth; ring.classList.add('nudge');
    tip.classList.add('nudge');
    tipText.textContent = spec?.text ? `First: ${spec.text}` : 'Click the glowing button first';
    root.classList.remove('soft');
    shownFor = 0;
    try { ctx.audio?.play?.('ui'); } catch { /* optional */ }
  }
  /** Swallow a pointer event aimed anywhere but the ringed target while a forced step is showing it. */
  function guard(e) {
    if (!targetEl || !forced()) return false;
    if (e.target === targetEl || targetEl.contains(e.target)) return false;
    const panel = panelMatches();
    const inPanel = panel?.el?.contains(e.target);
    const backdrop = !inPanel && e.target?.classList?.contains?.('bv-panel-wrap');
    if (!inPanel && !backdrop) return false;                          // the HUD, the game view: never blocked
    if (inPanel && e.target.closest?.('.bv-back, input, textarea, select')) return false;   // "Back to mining" + typing always work
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation?.();
    if (e.type === 'pointerdown' || e.type === 'mousedown') nudge();
    return true;
  }
  for (const type of ['pointerdown', 'mousedown', 'click']) document.addEventListener(type, guard, true);
  document.addEventListener('pointerdown', (e) => {
    if (targetEl && (e.target === targetEl || targetEl.contains(e.target))) { clear(); snooze = 1.2; tip.classList.remove('nudge'); }
  }, true);

  function panelMatches() {
    const p = ctx.ui.currentPanel?.();
    if (!p || !spec) return null;
    if (spec.panel == null) return p;
    const ok = spec.panel instanceof RegExp ? spec.panel.test(p.id || '') : p.id === spec.panel;
    return ok ? p : null;
  }
  function find(panel) {
    let sels = [];
    try { sels = spec.sel ? spec.sel(ctx) : []; } catch { sels = []; }
    for (const s of sels) {
      let list;
      try { list = panel.el.querySelectorAll(s); } catch { continue; }
      for (const n of list) if (visible(n) && !n.disabled) return n;
    }
    return null;
  }
  function placeTip(r, panel) {
    const tw = tip.offsetWidth || 200, th = tip.offsetHeight || 40, gap = 12, W = window.innerWidth, H = window.innerHeight;
    const pr = panel.el.getBoundingClientRect();
    const cands = [
      ['r', r.right + gap, r.top + r.height / 2 - th / 2],
      ['l', r.left - gap - tw, r.top + r.height / 2 - th / 2],
      ['a', r.left + r.width / 2 - tw / 2, r.top - gap - th],
      ['b', r.left + r.width / 2 - tw / 2, r.bottom + gap],
      // outside the panel, level with the target
      ['r', pr.right + gap, r.top + r.height / 2 - th / 2],
      ['l', pr.left - gap - tw, r.top + r.height / 2 - th / 2],
    ];
    const buttons = [...panel.el.querySelectorAll('button, [data-test], input, select, .bv-card')].filter((b) => b !== targetEl && !targetEl.contains(b) && !b.contains(targetEl)).map((b) => b.getBoundingClientRect());
    let best = null, bestScore = Infinity;
    for (const [side, x, y] of cands) {
      const box = { left: x, top: y, right: x + tw, bottom: y + th };
      if (box.left < 4 || box.top < 4 || box.right > W - 4 || box.bottom > H - 4) continue;
      if (intersects(box, r)) continue;
      let score = 0;
      for (const b of buttons) if (intersects(box, b)) score += 1;
      if (score < bestScore) { bestScore = score; best = { side, x, y }; }
      if (score === 0) break;
    }
    if (!best || bestScore > 0) { tip.classList.remove('ok'); return; } // nowhere free: the ring says enough
    tip.className = `tip ok ${best.side}`;
    tip.style.transform = `translate(${Math.round(best.x)}px, ${Math.round(best.y)}px)`;
  }

  function update(dt) {
    if (!spec) return;
    if (snooze > 0) { snooze -= dt; return; }
    acc += dt;
    if (root.classList.contains('on')) {
      shownFor += dt;
      if (shownFor > 4.5 && !forced() && !root.classList.contains('soft')) root.classList.add('soft');
    }
    if (acc < 0.1) return;
    acc = 0;
    const panel = panelMatches();
    if (!panel) { if (targetEl) clear(); return; }
    const n = find(panel);
    if (!n) { if (targetEl) clear(); return; }
    if (n !== targetEl) {
      targetEl = n; lastRect = null;
      if (!ringed.has(n)) { ringed.add(n); try { n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { /* old browsers */ } }
      tipText.textContent = spec.text || 'Click here';
    }
    const r = n.getBoundingClientRect();
    if (lastRect && Math.abs(r.left - lastRect.left) < 0.5 && Math.abs(r.top - lastRect.top) < 0.5 && Math.abs(r.width - lastRect.width) < 0.5 && Math.abs(r.height - lastRect.height) < 0.5) return;
    lastRect = r;
    const pad = 5;
    const radius = parseFloat(getComputedStyle(n).borderRadius) || 6;
    for (const o of [hole, ring]) {
      o.style.transform = `translate(${Math.round(r.left - pad)}px, ${Math.round(r.top - pad)}px)`;
      o.style.width = `${Math.round(r.width + pad * 2)}px`;
      o.style.height = `${Math.round(r.height + pad * 2)}px`;
      o.style.borderRadius = `${radius + pad}px`;
    }
    if (!root.classList.contains('on')) { root.classList.add('on'); shownFor = 0; root.classList.remove('soft'); }
    placeTip(r, panel);
  }

  return { set, clear, update, get active() { return !!targetEl; }, get spec() { return spec; } };
}
