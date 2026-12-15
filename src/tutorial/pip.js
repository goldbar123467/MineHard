// BEDROCK VAULT — Foreman Larry's speech box. OWNER: tutorial agent.
//
//   const pip = createPipDialogue(ctx, { onShowMe, onQuestLog })
//   pip.say(lines, { key, interrupt, still, showMe })   a "bark": typewriter lines at the bottom of the screen that never
//                                                       block movement; they read themselves out and fade.
//                                                       E (when nothing else is in reach) or Enter skips / next.
//   pip.talk({ lines, choices, onClose })               a conversation (asks something): releases the mouse (panel 'pip');
//                                                       click / E / Space / Enter = next, Esc closes.
//   pip.whisper(text)                                   a one-line note beside an open panel (never covers its buttons)
//   pip.hide() · pip.clear() · pip.busy() · pip.update(dt)
// Line text: *bold* and [E] (a key cap). A line is a string or { text, showMe, choices }.

import { el, injectStyle } from '../ui/dom.js';
import { MENTOR } from '../core/data.js';
import { pipFace } from './art.js';

const CSS = `
#bv-pip { position: absolute; left: 50%; bottom: 14px; width: min(560px, calc(100vw - 780px)); min-width: 440px; transform: translate(-50%, 18px);
  display: flex; align-items: flex-end; gap: 0; opacity: 0; visibility: hidden; transition: opacity 0.28s ease, transform 0.32s cubic-bezier(.2,.9,.3,1.2), visibility 0s linear 0.3s;
  pointer-events: none; font-family: var(--bv-font); color: var(--bv-text); z-index: 1; }
#bv-pip.show { opacity: 1; visibility: visible; transform: translate(-50%, 0); transition: opacity 0.28s ease, transform 0.32s cubic-bezier(.2,.9,.3,1.2), visibility 0s; }
#bv-pip .bv-pipface { flex: none; margin-right: -22px; margin-bottom: 6px; z-index: 2; border-radius: 50%; overflow: hidden; position: relative;
  box-shadow: 0 0 0 3px #2a1a0c, 0 0 0 5px #d9a441, 0 8px 22px rgba(0,0,0,0.6); background: #2a1a0c; }
#bv-pip .bv-pipface svg, .bv-pipface img { width: 100%; height: 100%; display: block; object-fit: cover; }
#bv-pip .bp-card { position: relative; flex: 1; min-width: 0; padding: 18px 16px 10px 36px; border-radius: 16px;
  background: linear-gradient(180deg, rgba(46,33,20,0.97), rgba(24,18,13,0.97)); border: 1.5px solid rgba(255,179,71,0.55);
  box-shadow: 0 14px 36px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,230,180,0.12); }
#bv-pip .bp-name { position: absolute; left: 30px; top: -13px; display: flex; align-items: baseline; gap: 8px; padding: 3px 12px 4px; border-radius: 999px;
  background: linear-gradient(180deg, #ffcf6e, #f0a83a); color: #2a1606; box-shadow: 0 3px 8px rgba(0,0,0,0.45); white-space: nowrap; }
#bv-pip .bp-name b { font-size: 13.5px; letter-spacing: 0.08em; text-transform: uppercase; }
#bv-pip .bp-name span { font-size: 11px; opacity: 0.75; }
#bv-pip .bp-text { font-size: 16.5px; line-height: 1.45; min-height: 48px; color: #f6ebd9; text-shadow: 0 1px 2px rgba(0,0,0,0.5); }
#bv-pip .bp-text b { color: var(--bv-gold); font-weight: 700; }
#bv-pip .bp-text .rest { visibility: hidden; }
#bv-pip .bp-text .bv-kbd { font-size: 0.8em; padding: 0 5px; margin: 0 1px; color: var(--bv-amber); border-color: rgba(255,179,71,0.6); }
#bv-pip .bp-text .bv-kbd.hid { visibility: hidden; }
#bv-pip .bp-foot { display: flex; align-items: center; gap: 8px; margin-top: 8px; min-height: 26px; }
#bv-pip .bp-keys { flex: 1; font-size: 11.5px; color: var(--bv-muted); display: flex; gap: 10px; align-items: center; white-space: nowrap; overflow: hidden; }
#bv-pip .bp-keys .bv-kbd { font-size: 10px; }
#bv-pip .bp-btns { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
#bv-pip .bp-btn { pointer-events: auto; cursor: pointer; font: inherit; font-size: 13px; font-weight: 700; letter-spacing: 0.03em; padding: 5px 13px; border-radius: 999px;
  border: 1.5px solid rgba(255,179,71,0.7); background: rgba(255,179,71,0.12); color: var(--bv-amber); transition: background 0.12s, transform 0.08s; }
#bv-pip .bp-btn:hover { background: rgba(255,179,71,0.3); }
#bv-pip .bp-btn:active { transform: translateY(1px); }
#bv-pip .bp-btn.primary { background: linear-gradient(180deg, #ffcf6e, #f0a83a); color: #2a1606; border-color: #ffd98a; }
#bv-pip .bp-btn.primary:hover { filter: brightness(1.08); }
#bv-pip .bp-btn.good { border-color: var(--bv-good); color: var(--bv-good); background: rgba(110,227,154,0.12); }
#bv-pip .bp-btn.link { border-color: transparent; background: none; color: var(--bv-muted); font-weight: 600; text-decoration: underline; padding: 5px 6px; }
#bv-pip .bp-btn.link:hover { color: var(--bv-text); background: none; }
#bv-pip .bp-more { position: absolute; right: 14px; bottom: 8px; color: var(--bv-amber); font-size: 12px; opacity: 0; }
#bv-pip.typed .bp-more { opacity: 0.9; animation: bv-pip-bob 0.9s ease-in-out infinite; }
#bv-pip .bp-timer { position: absolute; left: 34px; right: 16px; bottom: 4px; height: 2px; border-radius: 2px; background: rgba(255,179,71,0.12); overflow: hidden; }
#bv-pip .bp-timer i { position: absolute; inset: 0; background: rgba(255,179,71,0.55); transform-origin: 0 50%; transform: scaleX(1); }
#bv-pip.talking .bp-timer { display: none; }
@keyframes bv-pip-bob { 50% { transform: translateY(3px); } }
#bv-pip.pop .bv-pipface { animation: bv-pip-hop 0.5s cubic-bezier(.2,.9,.3,1.4); }
@keyframes bv-pip-hop { 30% { transform: translateY(-8px) rotate(-4deg); } 60% { transform: translateY(0) rotate(2deg); } }
/* not enough room between the card dock (left) and the key hints (right): sit bottom-right above the key hints */
@media (max-width: 1259px) { #bv-pip { left: auto; right: 14px; bottom: 46px; width: min(470px, 58vw); min-width: 0; transform: translate(0, 18px); }
  #bv-pip.show { transform: translate(0, 0); } #bv-pip .bp-text { font-size: 15.5px; } }
body[data-zone="arena"] #bv-pip { left: auto; right: 14px; bottom: 46px; width: min(470px, 40vw); min-width: 360px; transform: translate(0, 18px); }
body[data-zone="arena"] #bv-pip.show { transform: translate(0, 0); }
/* conversation: Larry's box inside a panel that only dims the bottom of the screen */
.bv-panel-wrap.bv-pip-wrap { align-items: flex-end; padding-bottom: 42px; box-sizing: border-box; background: linear-gradient(0deg, rgba(0,0,0,0.62), rgba(0,0,0,0.12) 55%, rgba(0,0,0,0) 100%); }
.bv-panel.bv-pip-panel { width: min(640px, 94vw); background: none; border: 0; box-shadow: none; max-height: none; overflow: visible; }
.bv-panel.bv-pip-panel .bv-panel-head, .bv-panel.bv-pip-panel .bv-panel-foot { display: none; }
.bv-panel.bv-pip-panel .bv-panel-body { padding: 18px 0 0; overflow: visible; }
.bv-pip-panel #bv-pip { position: relative; left: 0; bottom: 0; width: 100%; min-width: 0; transform: none; opacity: 1; visibility: visible; }
.bv-pip-panel #bv-pip .bv-pipface { width: 112px !important; height: 112px !important; }
.bv-pip-panel #bv-pip .bp-text { font-size: 17.5px; min-height: 76px; }
/* a one-line note beside an open panel */
#bv-pipw { position: absolute; left: 50%; bottom: 6px; transform: translate(-50%, 8px); display: flex; align-items: center; gap: 9px; max-width: min(720px, 92vw);
  padding: 4px 14px 4px 4px; border-radius: 999px; background: rgba(30,22,14,0.95); border: 1px solid rgba(255,179,71,0.45); box-shadow: 0 6px 18px rgba(0,0,0,0.5);
  font-family: var(--bv-font); font-size: 13.5px; color: #f0e4d0; opacity: 0; transition: opacity 0.3s, transform 0.3s; pointer-events: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#bv-pipw.show { opacity: 1; transform: translate(-50%, 0); }
#bv-pipw.top { bottom: auto; top: 6px; }
#bv-pipw .bv-pipface { flex: none; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 2px #d9a441; }
#bv-pipw b { color: var(--bv-amber); }
html.bv-q-low #bv-pip.typed .bp-more, html.bv-q-safe #bv-pip.typed .bp-more { animation: none; }
`;

const CPS = 58; // typewriter characters per second

function parse(text) {
  const out = [];
  const re = /\*([^*]+)\*|\[([A-Za-z]{1,5})\]/g;
  let i = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > i) out.push({ t: 'txt', s: text.slice(i, m.index) });
    out.push(m[1] != null ? { t: 'b', s: m[1] } : { t: 'k', s: m[2] });
    i = re.lastIndex;
  }
  if (i < text.length) out.push({ t: 'txt', s: text.slice(i) });
  return out;
}
const plain = (text) => String(text || '').replace(/\*([^*]+)\*/g, '$1').replace(/\[([A-Za-z]{1,5})\]/g, '$1');

export function createPipDialogue(ctx, { onShowMe, onQuestLog } = {}) {
  injectStyle('pip-dialogue', CSS);
  const layer = ctx.ui.layer('pip', 6);

  const face = pipFace(ctx, { size: 92 });
  const textEl = el('div.bp-text');
  const keysEl = el('div.bp-keys');
  const btnsEl = el('div.bp-btns');
  const timerBar = el('i');
  const card = el('div.bp-card',
    el('div.bp-name', el('b', MENTOR.name), el('span', MENTOR.title)),
    textEl,
    el('div.bp-foot', keysEl, btnsEl),
    el('div.bp-more', '▼'),
    el('div.bp-timer', timerBar));
  const box = el('div', { id: 'bv-pip', 'data-test': 'pip-box', onclick: (e) => { if (e.target.closest('.bp-btn')) return; advance(); } }, face, card);
  layer.appendChild(box);

  const whisperEl = el('div', { id: 'bv-pipw' });
  ctx.ui.layer('spot', 26).appendChild(whisperEl);

  // ------------------------------------------------------------------ state
  let mode = 'idle';   // 'idle' | 'bark' | 'talk'
  let queue = [];      // bark lines waiting: { text, showMe, key, still }
  let line = null;     // the line on screen
  let segs = [];       // typewriter segments { t, s, shown, rest, node }
  let total = 0, shownN = 0, typeAcc = 0;
  let typed = false;
  let hold = 0;        // seconds left before a finished bark line moves on
  let paused = false;
  let talkDef = null, talkIdx = 0, talkPanel = null, talkGen = 0, switching = false;

  function renderText(text) {
    textEl.innerHTML = '';
    segs = parse(text).map((sg) => {
      if (sg.t === 'k') {
        const k = el('span.bv-kbd.hid', sg.s);
        textEl.appendChild(k);
        return { ...sg, len: 1, node: k };
      }
      const host = sg.t === 'b' ? el('b') : textEl;
      const shown = document.createTextNode('');
      const rest = el('span.rest', sg.s);
      host.append(shown, rest);
      if (host !== textEl) textEl.appendChild(host);
      return { ...sg, len: sg.s.length, shown, rest };
    });
    total = segs.reduce((a, s) => a + s.len, 0);
    shownN = 0; typeAcc = 0; typed = false;
    box.classList.remove('typed');
  }
  function reveal(n) {
    let left = n;
    for (const sg of segs) {
      if (sg.t === 'k') { sg.node.classList.toggle('hid', left < 1); left -= 1; continue; }
      const k = Math.max(0, Math.min(sg.len, left));
      if (sg.shownK !== k) { sg.shownK = k; sg.shown.nodeValue = sg.s.slice(0, k); sg.rest.firstChild && (sg.rest.firstChild.nodeValue = sg.s.slice(k)); }
      left -= sg.len;
    }
  }
  function charAt(n) {
    let left = n;
    for (const sg of segs) { if (left < sg.len) return sg.t === 'k' ? ' ' : sg.s[left]; left -= sg.len; }
    return '';
  }
  function finishTyping() {
    shownN = total; reveal(total); typed = true;
    box.classList.add('typed');
    if (mode === 'bark') startHold();
  }
  function startHold() {
    const len = plain(line?.text).length;
    hold = Math.max(3.6, Math.min(9.5, 2.4 + len * 0.042));
    timerBar.style.transition = 'none';
    timerBar.style.transform = 'scaleX(1)';
    void timerBar.offsetWidth;
    timerBar.style.transition = `transform ${hold}s linear`;
    timerBar.style.transform = 'scaleX(0)';
  }

  function keyHint() {
    keysEl.innerHTML = '';
    if (mode === 'talk') { keysEl.append(el('span', el('span.bv-kbd', 'E'), ' next'), el('span', el('span.bv-kbd', 'Esc'), ' close')); return; }
    keysEl.append(el('span', el('span.bv-kbd', ctx.interact?.current?.() ? 'Enter' : 'E'), ' next'), el('span', el('span.bv-kbd', 'J'), ' quest log'));
  }

  function button(label, cls, onclick, test) {
    return el(`button.bp-btn${cls ? `.${cls}` : ''}`, { 'data-test': test || null, onclick: (e) => { e.stopPropagation(); onclick(); } }, label);
  }

  function showLine(l) {
    line = l;
    renderText(l.text);
    btnsEl.innerHTML = '';
    if (mode === 'bark') {
      if (l.showMe && onShowMe) btnsEl.appendChild(button('Show me', '', () => onShowMe(), 'pip-showme'));
      btnsEl.appendChild(button(queue.length ? 'Next ›' : 'Got it', 'primary', () => advance(true), 'pip-next'));
    } else if (mode === 'talk') {
      const last = talkIdx >= talkDef.lines.length - 1;
      if (!last) btnsEl.appendChild(button('Next ›', 'primary', () => advance(true), 'pip-next'));
      else for (const c of talkDef.choices || []) btnsEl.appendChild(button(c.label, c.kind || '', () => choose(c), c.test));
    }
    keyHint();
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    timerBar.style.transition = 'none'; timerBar.style.transform = 'scaleX(1)';
  }

  // ------------------------------------------------------------------ barks
  function normalize(l, opts) {
    const o = typeof l === 'string' ? { text: l } : { ...l };
    o.key = o.key ?? opts.key ?? null;
    o.still = o.still ?? opts.still ?? null;
    o.showMe = o.showMe ?? opts.showMe ?? false;
    return o;
  }
  function say(lines, opts = {}) {
    const list = (Array.isArray(lines) ? lines : [lines]).filter(Boolean).map((l) => normalize(l, opts));
    if (!list.length) return;
    if (mode === 'talk') { queue.push(...list); return; }
    if (opts.interrupt) queue = [];
    if (opts.key) queue = queue.filter((q) => q.key !== opts.key);
    if (opts.interrupt && mode === 'bark') { queue.unshift(...list); nextBark(); return; }
    queue.push(...list);
    if (queue.length > 6) queue.splice(0, queue.length - 6);
    if (mode === 'idle') nextBark();
    else if (line) { btnsEl.querySelector('[data-test="pip-next"]')?.replaceChildren(document.createTextNode('Next ›')); }
  }
  function nextBark() {
    while (queue.length) {
      const l = queue.shift();
      let ok = true;
      try { ok = !l.still || l.still(); } catch { ok = false; }
      if (!ok) continue;
      mode = 'bark';
      showLine(l);
      // a bark that starts while a panel is open (or mid zone fade) waits hidden; update() shows it later.
      // (Before: 'show' was always added here, so a stale `paused` left a new line covering the open panel.)
      paused = !!(ctx.ui.isPanelOpen() || ctx.zones?.busy);
      box.classList.toggle('show', !paused);
      return;
    }
    mode = 'idle'; line = null;
    box.classList.remove('show', 'typed');
  }

  // ------------------------------------------------------------------ talk (blocking conversation)
  function talk(def) {
    talkGen++;
    // a conversation that leads to another: swap the content, keep the panel feel
    if (talkPanel && ctx.ui.isPanelOpen('pip')) { switching = true; try { ctx.ui.closePanel({ relock: false }); } finally { switching = false; } }
    const myDef = { lines: [], choices: [{ label: 'Bye!', kind: 'primary' }], ...def };
    talkDef = myDef;
    talkIdx = 0;
    const resumeQueue = line && mode === 'bark' ? [line, ...queue] : queue;
    queue = [];
    mode = 'talk';
    box.classList.add('talking', 'show');
    const panel = ctx.ui.openPanel({
      id: 'pip', title: MENTOR.name, className: 'bv-pip-panel', wrapClass: 'bv-pip-wrap', closeOnE: false,
      render(body) { body.appendChild(box); },
      onClose: () => {
        if (talkPanel === panel) talkPanel = null;
        if (switching) return; // the next conversation takes over
        layer.appendChild(box);
        box.classList.remove('talking', 'show', 'typed');
        mode = 'idle'; line = null;
        if (talkDef === myDef) talkDef = null;
        try { myDef.onClose?.(); } catch (err) { console.error(err); }
        // anything said meanwhile (newest first) or interrupted that still matters gets its turn afterwards
        const live = (l) => { try { return !l.still || l.still(); } catch { return false; } };
        queue = [...queue.filter(live), ...resumeQueue.filter(live)].slice(0, 3);
        if (queue.length) setTimeout(() => { if (mode === 'idle') nextBark(); }, 600);
      },
    });
    talkPanel = panel;
    showLine({ text: myDef.lines[0] || '…' });
  }
  function choose(c) {
    const gen = talkGen;
    try { c.act?.(); } catch (err) { console.error('[pip] choice failed', err); }
    if (c.keepOpen || gen !== talkGen) return; // stays, or a new conversation started
    // the choice may have opened another panel (that already closed this one)
    if (talkPanel && ctx.ui.isPanelOpen('pip')) ctx.ui.closePanel();
  }

  function advance(fromButton = false) {
    if (!line) return;
    if (!typed) { finishTyping(); return; }
    if (mode === 'talk') {
      if (talkIdx < talkDef.lines.length - 1) { talkIdx++; showLine({ text: talkDef.lines[talkIdx] }); return; }
      if (fromButton) return;
      const primary = (talkDef.choices || []).find((c) => c.kind === 'primary') || talkDef.choices?.[talkDef.choices.length - 1];
      choose(primary || {});
      return;
    }
    nextBark();
  }

  // keyboard: capture phase, before the interact / jump handlers
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (mode === 'talk' && ctx.ui.isPanelOpen('pip')) {
      if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault(); e.stopImmediatePropagation(); advance();
      }
      return;
    }
    if (mode !== 'bark' || ctx.ui.isPanelOpen() || !ctx.ui.isStarted()) return;
    const enter = e.code === 'Enter' || e.code === 'NumpadEnter';
    const freeE = e.code === 'KeyE' && !ctx.interact?.current?.() && ctx.ui.inputActive();
    if (enter || freeE) { e.preventDefault(); e.stopImmediatePropagation(); advance(); }
  }, true);

  // ------------------------------------------------------------------ whisper (beside a panel)
  let whisperT = 0;
  function whisper(text) {
    const p = ctx.ui.currentPanel?.();
    if (!p?.el) return false;
    const r = p.el.getBoundingClientRect();
    const roomBelow = window.innerHeight - r.bottom, roomAbove = r.top;
    if (roomBelow < 40 && roomAbove < 40) return false;
    whisperEl.innerHTML = '';
    whisperEl.append(pipFace(ctx, { size: 28 }), el('span', el('b', 'Larry: '), plain(text)));
    whisperEl.classList.toggle('top', roomBelow < 40);
    whisperEl.classList.add('show');
    whisperT = 7.5;
    return true;
  }

  // ------------------------------------------------------------------ per frame
  let keyT = 0;
  function update(dt) {
    if (whisperT > 0) { whisperT -= dt; if (whisperT <= 0 || !ctx.ui.isPanelOpen()) { whisperT = 0; whisperEl.classList.remove('show'); } }
    if (mode === 'idle' || !line) return;
    // barks wait while a panel is open (they'd only cover it) or the screen is fading between zones
    const hidden = mode === 'bark' && (ctx.ui.isPanelOpen() || ctx.zones?.busy);
    if (hidden !== paused) {
      paused = hidden;
      box.classList.toggle('show', !hidden);
      if (!hidden) {
        let ok = true;
        try { ok = !line.still || line.still(); } catch { ok = false; }
        if (!ok) { nextBark(); return; }
        if (typed) startHold();
      }
    }
    if (paused) return;
    if (!typed) {
      typeAcc += dt;
      let guard = 0;
      while (shownN < total && guard++ < 12) {
        const ch = charAt(shownN);
        const need = (ch === '.' || ch === '!' || ch === '?') ? 0.2 : ch === ',' ? 0.08 : 1 / CPS;
        if (typeAcc < need) break;
        typeAcc -= need;
        shownN++;
      }
      reveal(shownN);
      if (shownN >= total) finishTyping();
      return;
    }
    if (mode === 'bark') {
      keyT -= dt;
      if (keyT <= 0) { keyT = 0.5; const want = ctx.interact?.current?.() ? 'Enter' : 'E'; const k = keysEl.querySelector('.bv-kbd'); if (k && k.textContent !== want) k.textContent = want; }
      hold -= dt;
      if (hold <= 0) nextBark();
    }
  }

  function clear() { queue = []; if (mode === 'bark') nextBark(); }
  function hide() { queue = []; if (mode === 'bark') { mode = 'idle'; line = null; box.classList.remove('show', 'typed'); } }

  return {
    say, talk, whisper, update, clear, hide, advance,
    busy: () => mode !== 'idle',
    get mode() { return mode; },
    get line() { return line ? plain(line.text) : null; },
    el: box,
  };
}
