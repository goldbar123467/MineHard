// BEDROCK VAULT — title screen: live 3D fly-through of the real mine, logo, menu, save card, settings, credits.
// OWNER: title agent (this file + src/ui/title/*; the title/start glue in src/ui/ui.js).
//
//   ctx.title.show({ hasSave? })   show the title (ctx.ui.showTitle() calls this; the How-to-Play guide returns here)
//   ctx.title.hide()               hide it now (ctx.ui.start() calls this; emits 'title:closed' if nobody did yet)
//   ctx.title.active               true while the title owns the screen + camera (including the swoop)
//   ctx.title.mode                 'splash' (press any key) | 'menu'
// Events: 'title:closed' { action: 'continue' | 'new' } — always before 'game:start'.
//
// Flow: splash ("press any key" — the first gesture starts the audio + music) → menu (Continue with a save card,
// New Game, How to Play, Settings, Credits; mouse or ↑/↓/Enter/Esc) → Continue / New → a 1–1.5 s camera swoop into
// the player's eye → ctx.ui.start() (game:start + pointer lock, exactly as before).
// New Game over an existing save asks first, then wipes it (ctx.save.reset → reload) and starts the fresh game on the
// next gesture. While the title is up this module drives ctx.camera (it updates after the player module), hides the
// HUD layers (html.bv-title-on) and draws a DOM vignette / warm grade (no extra render passes).
// Low tier: no blend-mode grade, motes at 30 fps; prefers-reduced-motion (or ?still): no camera motion, no particles.

import { el, injectStyle, fmt } from './dom.js';
import { kbd } from './ui.js';
import { TITLE_CSS } from './title/style.js';
import { drawLogo } from './title/logo.js';
import { createTitleCamera } from './title/camera.js';
import { createMotes } from './title/motes.js';
import { TIPS, VERSION, ICONS, WHATS_NEW, saveSummary, newsLines, hasProgress, fmtTime } from './title/content.js';

const AUTOSTART_KEY = 'bv-title-autostart';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const icon = (name) => { const s = document.createElement('span'); s.style.display = 'contents'; s.innerHTML = ICONS[name] || ''; return s; };

export function create(ctx) {
  injectStyle('title', TITLE_CSS);
  const Q = ctx.quality?.tier || {};
  const lowfx = !!Q.lambert;
  let reduced = false;
  try { reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { /* old browser */ }
  if (ctx.params?.has?.('still')) reduced = true;

  let autoNew = false;
  try { autoNew = sessionStorage.getItem(AUTOSTART_KEY) === 'new'; sessionStorage.removeItem(AUTOSTART_KEY); } catch { /* storage off */ }

  const cam = createTitleCamera(ctx, { still: reduced });

  // ------------------------------------------------------------------ DOM skeleton
  const layer = ctx.ui.layer('title', 15);
  const root = el('div', { id: 'bv-title', className: `off is-splash${lowfx ? ' lowfx' : ''}${reduced ? ' still' : ''}` });
  const grade = el('div.bvt-grade');
  const tint = el('div.bvt-tint');
  const veil = el('div.bvt-veil');
  const scrim = el('div.bvt-scrim');
  const grain = el('div.bvt-grain');
  const motesCanvas = el('canvas.bvt-motes');
  const logoCanvas = drawLogo();
  const logoBox = el('div.bvt-logo', logoCanvas,
    el('div.bvt-tagline', 'Dig deep', el('b', ' · '), 'build a mining company', el('b', ' · '), 'light up Undertown'));
  const pressLine = el('div.bvt-press.bvt-pulse', { 'data-test': 'title-press' }, 'Press any key');
  const splashSub = el('div.bvt-sub');
  const splash = el('div.bvt-splash',
    el('div.bvt-loading', 'Lighting the lanterns ', el('i'), el('i'), el('i')),
    pressLine, splashSub);
  const col = el('div.bvt-col');
  const tipLine = el('span.bvt-line');
  const newsLine = el('span.bvt-line');
  const foot = el('div.bvt-foot',
    el('div.bvt-tip', el('span.bvt-badge', 'Tip'), tipLine),
    el('div.bvt-news', el('span.bvt-badge', 'Undertown Gazette'), newsLine));
  const ver = el('div.bvt-ver', VERSION, el('br'), `${ctx.quality?.labels?.[ctx.quality.level] || ''} graphics`);
  const fadeEl = el('div.bvt-fade');
  root.append(grade, tint, veil, scrim, grain, motesCanvas, logoBox, splash, col, foot, ver, fadeEl);
  layer.appendChild(root);

  // static film grain (drawn once)
  try {
    const g = document.createElement('canvas'); g.width = g.height = 160;
    const gc = g.getContext('2d'); const img = gc.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    gc.putImageData(img, 0, 0);
    grain.style.backgroundImage = `url(${g.toDataURL()})`;
  } catch { /* cosmetic */ }

  const motesOn = !reduced && (Q.particles ?? 1) > 0;
  const motes = motesOn ? createMotes(motesCanvas, lowfx
    ? { dust: 16, flies: 6, scale: 0.4, every: 2 }
    : { dust: 34, flies: 10, scale: 0.5, every: 1 }) : null;

  // ------------------------------------------------------------------ state
  let active = false;
  let built = false;
  let mode = 'splash';
  let leaving = false;
  let emitted = false;
  let gestured = false;
  let audioUnlocked = false;
  let rawSave = false;
  let hasSave = false;            // a save with real progress → Continue
  let guardUntil = 0;
  let composeShift = 0;
  let tips = [], tipI = 0, tipT = 0;
  let news = [], newsI = 0, newsT = 0;
  const pages = {};
  let cur = 'main';
  let sel = 0;
  let mainSel = 0;

  // ------------------------------------------------------------------ helpers
  const tick = () => { try { ctx.audio?.play?.('focus'); } catch { /* optional */ } };
  const blip = (open = true) => { try { ctx.audio?.play?.('ui', { open }); } catch { /* optional */ } };

  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try { ctx.audio?.resume?.(); ctx.audio?.music?.start?.(); } catch (err) { console.warn('[title] audio', err); }
  }

  function layout() {
    const ts = clamp(Math.min(innerHeight / 720, innerWidth / 1280), 0.6, 1.45);
    root.style.setProperty('--ts', ts.toFixed(3));
    const colRight = (40 + 440) * ts;
    composeShift = mode === 'menu' ? clamp((colRight / Math.max(1, innerWidth)) * 0.36, 0, 0.19) : 0;
    cam.setCompose(composeShift);
    motes?.resize();
  }
  window.addEventListener('resize', () => { if (active) layout(); });

  // ------------------------------------------------------------------ pages + items
  function page(name) {
    if (!pages[name]) { pages[name] = { el: el(`div.bvt-page.${name}`), items: [] }; col.appendChild(pages[name].el); }
    const p = pages[name];
    p.el.innerHTML = '';
    p.items = [];
    return p;
  }
  /** kind: 'btn' (act on click / Enter) · 'range' · 'check' · 'select' (native control `ctl` inside the row) */
  function addItem(name, node, kind, act, ctl) {
    const p = pages[name];
    const idx = p.items.length;
    p.items.push({ el: node, kind, act, ctl });
    node.addEventListener('pointerenter', () => { if (cur === name && !leaving) select(idx); });
    if (kind === 'btn') {
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        if (cur !== name || leaving || performance.now() < guardUntil) return;
        select(idx, { sound: false });
        activate(idx);
      });
    }
    return node;
  }
  const items = () => pages[cur]?.items || [];
  function select(i, { focus = false, sound = true } = {}) {
    const list = items();
    if (!list.length) return;
    i = ((i % list.length) + list.length) % list.length;
    if (i !== sel && sound) tick();
    list.forEach((it, j) => it.el.classList.toggle('on', j === i));
    sel = i;
    if (cur === 'main') mainSel = i;
    if (focus) { try { (list[i].ctl || list[i].el).focus({ preventScroll: true }); } catch { /* ignore */ } }
  }
  function activate(i = sel) {
    const it = items()[i];
    if (!it || leaving) return;
    if (it.kind === 'check') { it.ctl.click(); return; }
    if (it.kind === 'select') { it.ctl.focus(); try { it.ctl.showPicker?.(); } catch { /* needs a gesture */ } return; }
    if (it.kind === 'range') { it.ctl.focus(); return; }
    it.act?.();
  }
  function openPage(name, at = 0) {
    for (const [k, p] of Object.entries(pages)) p.el.classList.toggle('cur', k === name);
    cur = name;
    sel = -1;
    select(at, { focus: true, sound: false });
  }
  function back() {
    if (cur === 'main') return;
    blip(false);
    openPage('main', mainSel);
  }

  function menuItem(name, { test, ic, label, sub, act, danger }) {
    const b = el(`button.bvt-item${danger ? '.danger' : ''}`, { type: 'button', 'data-test': test }, icon(ic), el('span', label), sub ? el('span.sub', sub) : null);
    return addItem(name, b, 'btn', act);
  }

  // main menu --------------------------------------------------------
  function renderMain() {
    const p = page('main');
    const S = saveSummary(ctx);
    let plaque;
    if (hasSave) {
      const chip = (cls, ic, value, k) => el(`span.bvt-chip.${cls}`, icon(ic), el('b', value), k ? el('span.k', k) : null);
      const R = S.rock;
      plaque = el('button.bvt-plaque', { type: 'button', 'data-test': 'title-continue' },
        el('div.r1', el('span.go', icon('play')), el('span.big', 'Continue'), el('span.day', icon('sun'), `Day ${S.day}`)),
        el('div.rock', { style: { '--c': R.color } }, el('span.dot'), el('span', R.name), R.rarity ? el('span.rar', R.rarity) : null,
          el('span.lay', R.broken ? 'Chest waiting!' : `${R.tier > 1 ? `Tier ${R.tier} · ` : ''}Layer ${R.layer}/${R.layers}`)),
        el('div.bvt-chips',
          chip('gold', 'coin', fmt.int(S.gold), 'gold'),
          chip('shard', 'shard', fmt.int(S.shards), 'shards'),
          chip('gem', 'gem', fmt.int(S.gems), 'gems'),
          chip('crew', 'crew', String(S.crew), 'crew'),
          chip('deep', 'deep', S.deep ? `Rd ${S.deep}` : '—', 'best Deep'),
          chip('time', 'clock', fmtTime(S.time), 'played')));
      addItem('main', plaque, 'btn', () => begin('continue'));
    } else {
      plaque = el('button.bvt-plaque', { type: 'button', 'data-test': 'title-new' },
        el('div.r1', el('span.go', icon('play')), el('span.big', 'New Game'), el('span.day', icon('pick'), 'Fresh vault')),
        el('div.blurb', 'Take over the old Bedrock Vault. Foreman Larry will show you the ropes.'));
      addItem('main', plaque, 'btn', () => begin('new'));
    }
    const list = el('div.bvt-list');
    if (hasSave) list.append(menuItem('main', { test: 'title-new', ic: 'spark', label: 'New Game', sub: 'Start a fresh vault', act: () => { blip(); renderConfirm(); openPage('confirm', 0); } }));
    list.append(
      menuItem('main', { test: 'title-news', ic: 'spark', label: 'What’s New', sub: VERSION, act: () => { blip(); renderNews(); openPage('news', 0); } }),
      menuItem('main', { test: 'title-guide', ic: 'book', label: 'How to Play', sub: 'The full guide · H', act: openGuide }),
      menuItem('main', { test: 'title-savefile', ic: 'disk', label: 'Save File', sub: 'Download · email · load', act: () => { blip(); ctx.saveFile?.open?.(); } }),
      menuItem('main', { test: 'title-settings', ic: 'gear', label: 'Settings', sub: 'Graphics · sound · mouse', act: () => { blip(); renderSettings(); openPage('settings', 0); } }),
      menuItem('main', { test: 'title-credits', ic: 'heart', label: 'Credits', sub: 'Who made the vault', act: () => { blip(); renderCredits(); openPage('credits', 0); } }),
    );
    const keys = el('div.bvt-keys',
      el('span', kbd('↑'), kbd('↓'), 'choose'), el('span', kbd('Enter'), 'select'), el('span', kbd('Esc'), 'back'));
    p.el.append(plaque, list, keys);
  }

  function backItem(name) {
    return el('div.bvt-list', menuItem(name, { test: 'title-back', ic: 'back', label: 'Back', act: back }));
  }

  // settings ---------------------------------------------------------
  function renderSettings() {
    const p = page('settings');
    const st = ctx.state.settings;
    const card = el('div.bvt-card');
    const row = (label, ctl, kind, val) => {
      const r = el('div.bvt-set', el('label', label), ctl, val || null);
      card.appendChild(r);
      addItem('settings', r, kind, null, ctl);
      return r;
    };
    // graphics (the shell's own tier rows: the select reloads the game; the note shows the live resolution)
    let gfx = [];
    try { gfx = ctx.ui.graphicsRows?.() || []; } catch { gfx = []; }
    const gsel = gfx[0]?.querySelector?.('select');
    if (gsel) { gsel.dataset.test = 'title-gfx'; row('Graphics', gsel, 'select'); }
    if (gfx[1]) card.appendChild(el('div.bvt-note', gfx[1].textContent));
    const slider = (label, test, min, max, step, value, fmtV, onInput) => {
      const v = el('span.val', fmtV(value));
      const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value), 'data-test': test,
        oninput: (e) => { const x = parseFloat(e.target.value); v.textContent = fmtV(x); onInput(x); } });
      row(label, input, 'range', v);
    };
    const pct = (x) => `${Math.round(x * 100)}%`;
    let lastTick = 0;
    const save = () => { ctx.events.emit('settings:changed', {}); ctx.save?.save?.(); };
    slider('Volume', 'title-volume', 0, 1, 0.05, st.volume ?? 0.8, pct, (x) => {
      st.volume = x; save();
      if (performance.now() - lastTick > 120) { lastTick = performance.now(); unlockAudio(); tick(); }
    });
    slider('Music', 'title-music', 0, 1, 0.05, st.music ?? 0.6, pct, (x) => { st.music = x; unlockAudio(); save(); });
    slider('Mouse sensitivity', 'title-sens', 0.2, 3, 0.05, st.sensitivity ?? 1, (x) => `${x.toFixed(2)}×`, (x) => { st.sensitivity = x; ctx.save?.save?.(); });
    slider('Field of view', 'title-fov', 55, 95, 1, st.fov ?? Math.round(ctx.camera?.fov || 70), (x) => `${Math.round(x)}°`, (x) => { st.fov = Math.round(x); ctx.save?.save?.(); });
    const fpsBox = gfx[2]?.querySelector?.('input[type=checkbox]') || el('input', { type: 'checkbox', checked: !!st.showFps, onchange: (e) => { st.showFps = e.target.checked; ctx.save?.save?.(); } });
    fpsBox.dataset.test = 'title-fps';
    row('Show FPS counter', fpsBox, 'check');
    p.el.append(
      el('div.bvt-head', el('h3', 'Settings'), el('span', 'Saved automatically')),
      card,
      el('div.bvt-hint', 'Changing the graphics quality reloads the game. Your vault is saved first.'),
      backItem('settings'));
  }

  // credits ----------------------------------------------------------
  function renderNews() {
    const p = page('news');
    p.el.append(
      el('div.bvt-head', el('h3', 'What’s New')),
      el('div.bvt-card.bvt-news-card',
        ...WHATS_NEW.flatMap(([sec, items]) => [
          el('h4', sec),
          el('div.bvt-nl', ...items.map(([k, t, line]) => el('div.bvt-ni', el('span.k', k), el('div', el('b', t), el('span', line))))),
        ])),
      backItem('news'));
  }

  function renderCredits() {
    const p = page('credits');
    p.el.append(
      el('div.bvt-head', el('h3', 'Credits')),
      el('div.bvt-card.bvt-credits',
        el('p.lead', 'Bedrock Vault: a cozy mining company, deep under Undertown.'),
        el('ul',
          el('li', 'Made with three.js'),
          el('li', 'Blender models built from scripts'),
          el('li', 'Music generated live, and every sound synthesized in your browser'),
          el('li', 'Pictures drawn in code, with optional painted art')),
        el('h4', 'Third-party notices'),
        el('p.lic', el('b', 'three.js'), ', MIT License, © 2010–2024 three.js authors'),
        el('p.lic', el('b', 'Holographic card foil'), ' adapted from react-holo-card, MIT License, © 2026 Allen (inspired by react-holo-card-effect, MIT, © 2023 Nicolas Manzato). Full texts: src/cards/THIRD_PARTY_NOTICES.md')),
      backItem('credits'));
  }

  // confirm new game -------------------------------------------------
  function renderConfirm() {
    const p = page('confirm');
    const S = saveSummary(ctx);
    const keep = menuItem('confirm', { test: 'confirm-no', ic: 'back', label: 'Keep my vault', act: back });
    const wipe = menuItem('confirm', { test: 'confirm-yes', ic: 'spark', label: 'Erase & start over', danger: true, act: wipeAndRestart });
    p.el.append(
      el('div.bvt-head', el('h3', 'Start over?')),
      el('div.bvt-card.bvt-confirm',
        el('p.warn', 'This erases your current vault for good.'),
        el('p.lose', `Day ${S.day} · ${fmt.int(S.gold)} gold · ${fmt.int(S.shards)} ore shards · ${S.gems} gems · ${S.crew} crew · ${fmtTime(S.time)} played`),
        el('p', 'Your settings are kept.')),
      el('div.bvt-list', keep, wipe));
  }

  function wipeAndRestart() {
    if (leaving) return;
    leaving = true;
    blip(true);
    try { sessionStorage.setItem(AUTOSTART_KEY, 'new'); } catch { /* the next load just shows the title */ }
    // keep the player's settings across the wipe (sensitivity, volume, music, FPS)
    try { sessionStorage.setItem(`${AUTOSTART_KEY}-settings`, JSON.stringify(ctx.state.settings || {})); } catch { /* optional */ }
    fadeEl.style.transition = 'opacity 0.3s ease';
    fadeEl.style.opacity = '1';
    setTimeout(() => {
      if (ctx.save?.reset) ctx.save.reset();
      else { try { localStorage.removeItem(ctx.data.SAVE_KEY); } catch { /* ignore */ } location.reload(); }
    }, 320);
  }

  function openGuide() {
    if (!ctx.tutorial?.openGuide) { ctx.ui.toast?.('The guide is not available right now', 'info'); return; }
    ctx.tutorial.openGuide();
  }

  // ------------------------------------------------------------------ splash → menu → swoop → game
  function setSplashText() {
    splashSub.innerHTML = '';
    if (autoNew) {
      pressLine.textContent = 'Press any key to start digging';
      splashSub.append('A fresh vault is ready. ', el('b', 'Good luck down there!'));
    } else if (hasSave) {
      const S = saveSummary(ctx);
      pressLine.textContent = 'Press any key';
      splashSub.append('Welcome back · ', el('b', `Day ${S.day}`), ` · ${S.rock.name}`);
    } else {
      pressLine.textContent = 'Press any key';
      splashSub.append('or click anywhere');
    }
  }

  function gesture() {
    if (!active || mode !== 'splash' || leaving) return;
    gestured = true;
    unlockAudio();
    if (autoNew) { autoNew = false; begin('new'); return; }
    toMenu();
  }

  function toMenu() {
    mode = 'menu';
    root.classList.remove('is-splash');
    root.classList.add('is-menu');
    guardUntil = performance.now() + 450;
    layout();
    openPage('main', 0);
    blip(true);
    tipT = 1.2; newsT = 2.2;
    setTimeout(() => root.classList.add('settled'), 1500);
  }

  function begin(action) {
    if (leaving || !active) return;
    leaving = true;
    unlockAudio();
    root.classList.add('is-leaving');
    try { ctx.audio?.play?.('travel'); } catch { /* optional */ }
    if (reduced) {
      fadeEl.style.opacity = '1';
      setTimeout(() => { cam.cut(); finish(action); fadeEl.style.opacity = '0'; }, 360);
      return;
    }
    cam.swoop(1.25, () => finish(action));
  }

  function finish(action) {
    if (!emitted) { emitted = true; ctx.events.emit('title:closed', { action }); }
    ctx.ui.start(); // game:start + pointer lock (and calls hide())
  }

  // ------------------------------------------------------------------ show / hide
  function build() {
    built = true;
    renderMain();
    setSplashText();
    tips = TIPS.slice().sort(() => Math.random() - 0.5);
    news = newsLines(ctx, !hasSave);
    tipLine.textContent = tips[0]; tipI = 0;
    newsLine.textContent = news[0] || ''; newsI = 0;
  }

  function show({ hasSave: hs } = {}) {
    if (ctx.ui.isStarted?.()) return;
    if (typeof hs === 'boolean') {
      rawSave = hs;
      hasSave = hs && hasProgress(ctx.state);
      if (built) { renderMain(); setSplashText(); }
    }
    if (!built) build();
    if (!active) {
      active = true;
      leaving = false;
      root.classList.remove('off', 'gone', 'is-leaving');
      root.classList.add('on');
      document.documentElement.classList.add('bv-title-on');
      layout();
    }
    root.classList.remove('is-panel');
    if (mode === 'menu') {
      if (!pages[cur]?.el.classList.contains('cur')) openPage(cur, sel < 0 ? 0 : sel);
      else select(sel < 0 ? 0 : sel, { focus: true, sound: false });
    }
  }

  function hide() {
    if (!active) return;
    if (!emitted) { emitted = true; ctx.events.emit('title:closed', { action: hasSave ? 'continue' : 'new' }); }
    active = false;
    document.documentElement.classList.remove('bv-title-on');
    root.classList.remove('on');
    root.classList.add('gone');
    setTimeout(() => { if (!active) { root.classList.add('off'); motes?.clear(); } }, 500);
  }

  // ------------------------------------------------------------------ input
  const SPLASH_IGNORE = new Set(['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'Tab', 'CapsLock',
    'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12']);
  window.addEventListener('keydown', (e) => {
    if (!active || ctx.ui.isPanelOpen?.()) return;
    if (leaving) { if (!SPLASH_IGNORE.has(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    if (mode === 'splash') {
      if (SPLASH_IGNORE.has(e.code) || e.repeat || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); e.stopImmediatePropagation();
      gesture();
      return;
    }
    const t = e.target;
    const onRange = t?.type === 'range';
    switch (e.code) {
      case 'ArrowUp': case 'KeyW': select(sel - 1, { focus: true }); break;
      case 'ArrowDown': case 'KeyS': select(sel + 1, { focus: true }); break;
      case 'Enter': case 'NumpadEnter': case 'Space': if (!e.repeat) activate(); break;
      case 'Escape': case 'Backspace': back(); break;
      case 'KeyH': if (!e.repeat) openGuide(); break;
      case 'ArrowLeft': case 'ArrowRight': case 'KeyA': case 'KeyD':
        if (onRange) { // nudge the focused slider (native arrows only work when it has focus)
          const d = (e.code === 'ArrowLeft' || e.code === 'KeyA') ? -1 : 1;
          const step = parseFloat(t.step) || 0.05;
          t.value = String(clamp(parseFloat(t.value) + d * step, parseFloat(t.min), parseFloat(t.max)));
          t.dispatchEvent(new Event('input', { bubbles: true }));
          break;
        }
        if (cur !== 'main' && (e.code === 'ArrowLeft' || e.code === 'KeyA')) { back(); break; }
        return;
      default: return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  window.addEventListener('keyup', (e) => {
    if (active && mode === 'menu' && !ctx.ui.isPanelOpen?.() && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault(); // no native button click
  }, true);
  root.addEventListener('pointerdown', (e) => {
    if (!active || e.button > 0) return;
    if (mode === 'splash') { e.preventDefault(); gesture(); }
  });
  // How-to-Play (or any panel) over the title: hide the menu, keep the living backdrop
  ctx.events.on('ui:panelOpen', () => { if (active) root.classList.add('is-panel'); });
  ctx.events.on('ui:panelClose', () => { if (active && !leaving) setTimeout(() => { if (active && !ctx.ui.isPanelOpen?.()) show(); }, 0); });

  // ------------------------------------------------------------------ frame
  function cycle(line, list, i) {
    if (list.length < 2) return i;
    const n = (i + 1) % list.length;
    line.classList.add('swap');
    setTimeout(() => { line.textContent = list[n]; line.classList.remove('swap'); }, 450);
    return n;
  }

  function update(dt, t) {
    if (!active) return;
    cam.update(dt);
    if (motes && !leaving) motes.update(dt, t);
    if (mode === 'menu' && !leaving) {
      tipT -= dt; newsT -= dt;
      if (tipT <= 0) { tipT = 8; tipI = cycle(tipLine, tips, tipI); }
      if (newsT <= 0) { newsT = 6.5; newsI = cycle(newsLine, news, newsI); }
    }
  }

  function start() {
    // restore the settings carried over a "New Game" wipe
    try {
      const raw = sessionStorage.getItem(`${AUTOSTART_KEY}-settings`);
      if (raw) {
        sessionStorage.removeItem(`${AUTOSTART_KEY}-settings`);
        const s = JSON.parse(raw);
        if (s && typeof s === 'object') { Object.assign(ctx.state.settings, s); ctx.events.emit('settings:changed', {}); ctx.save?.save?.(); }
      }
    } catch { /* optional */ }
    // the scene is ready once the static batch is built (and the shader prewarm that follows it has run)
    const t0 = performance.now();
    const ready = Promise.race([Promise.resolve(ctx.world?.batched), new Promise((r) => setTimeout(r, 9000))]).catch(() => {});
    const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const readyFrames = ready.then(frames);
    readyFrames.then(() => root.classList.add('ready'));
    // optional painted key art: shown first, then it cross-fades into the live mine
    ctx.assets?.image?.('ui', 'title_keyart')?.then?.((img) => {
      if (!img || !active || leaving || performance.now() - t0 > 4000) return;
      const art = el('img.bvt-keyart', { src: img.src, alt: '' });
      root.insertBefore(art, scrim);
      Promise.all([readyFrames, new Promise((r) => setTimeout(r, 2200))]).then(() => {
        art.classList.add('gone');
        setTimeout(() => art.remove(), 3200);
      });
    }).catch?.(() => {});
    // optional painted logo replaces the drawn one
    ctx.assets?.image?.('ui', 'logo')?.then?.((img) => {
      if (!img) return;
      const im = el('img', { src: img.src, alt: 'Bedrock Vault' });
      logoCanvas.replaceWith(im);
    }).catch?.(() => {});
  }

  const api = {
    show, hide, update, start,
    get active() { return active; },
    get mode() { return mode; },
    /** tests / screenshots */
    debug: {
      camera: cam,
      toMenu: () => { gestured = true; if (mode === 'splash') toMenu(); },
      begin,
      page: (name) => { ({ settings: renderSettings, credits: renderCredits, confirm: renderConfirm, main: renderMain })[name]?.(); openPage(name, 0); },
      get current() { return cur; },
      get selected() { return sel; },
    },
  };
  return api;
}
