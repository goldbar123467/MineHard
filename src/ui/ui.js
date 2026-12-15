// BEDROCK VAULT — UI shell: title screen, pause screen, panels, pointer lock, toasts, banners. OWNER: lead.
//
//   ctx.ui.openPanel({ id, title, subtitle, accent, wide, className, wrapClass, render(body, panel), onClose, refreshOn: [eventNames], closeOnE })
//        Releases the mouse, shows a panel with a "Back to Mining" button. Returns panel handle:
//        { id, el, body, rerender(), close() }. Only one panel at a time (opening another closes the first).
//   ctx.ui.closePanel()           closes the current panel and re-locks the mouse (call from a click/key handler)
//   ctx.ui.isPanelOpen(id?)       any panel (or that id) open?
//   ctx.ui.inputActive()          true when the player should respond to WASD/mouse (locked, no panel)
//   ctx.ui.toast(text, kind)      kind: 'info' | 'good' | 'bad' | 'gold' | 'shard'
//   ctx.ui.banner(title, sub, { color, duration })   big centered announcement
//   ctx.ui.layer(name)            returns a full-screen non-interactive layer div for HUD-ish modules

import { el, injectStyle } from './dom.js';

const CSS = `
:root { --bv-amber: #ffb347; --bv-amber-dim: #a8631d; --bv-panel: rgba(18, 16, 15, 0.94); --bv-line: rgba(255, 179, 71, 0.28);
  --bv-text: #efe6da; --bv-muted: #a89c8d; --bv-good: #6ee39a; --bv-bad: #ff6b5a; --bv-gold: #ffd25e; --bv-shard: #7fd4ff;
  --bv-font: "Bahnschrift", "DIN Alternate", "Segoe UI", system-ui, sans-serif; }
#bv-ui { position: fixed; inset: 0; pointer-events: none; font-family: var(--bv-font); color: var(--bv-text); z-index: 10; user-select: none; }
#bv-ui .bv-layer { position: absolute; inset: 0; pointer-events: none; }
.bv-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: auto;
  background: radial-gradient(ellipse at center, rgba(10,8,6,0.55), rgba(0,0,0,0.88)); }
.bv-title { text-align: center; max-width: 640px; padding: 24px; }
.bv-title h1 { font-size: clamp(44px, 8vw, 92px); letter-spacing: 0.12em; margin: 0; font-weight: 800; line-height: 0.95;
  background: linear-gradient(180deg, #ffe0a8 0%, #ffb347 45%, #a8631d 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 4px 0 #2a1606) drop-shadow(0 0 24px rgba(255,150,40,0.35)); }
.bv-title .bv-sub { color: var(--bv-muted); letter-spacing: 0.3em; text-transform: uppercase; font-size: 13px; margin-top: 10px; }
.bv-start { margin-top: 34px; display: inline-block; padding: 14px 34px; border: 2px solid var(--bv-amber); color: var(--bv-amber);
  font-size: 18px; letter-spacing: 0.2em; text-transform: uppercase; cursor: pointer; background: rgba(255,179,71,0.08); animation: bv-pulse 1.6s ease-in-out infinite; }
.bv-start:hover { background: rgba(255,179,71,0.2); }
@keyframes bv-pulse { 50% { box-shadow: 0 0 24px rgba(255,179,71,0.45); } }
.bv-keys { margin-top: 28px; display: grid; grid-template-columns: auto auto; gap: 6px 18px; justify-content: center; font-size: 14px; color: var(--bv-muted); text-align: left; }
.bv-keys b { color: var(--bv-text); font-weight: 600; text-align: right; }
.bv-kbd { display: inline-block; min-width: 1.6em; padding: 1px 6px; border: 1px solid rgba(255,255,255,0.3); border-bottom-width: 2px; border-radius: 4px;
  font-size: 0.85em; text-align: center; color: var(--bv-text); background: rgba(255,255,255,0.06); }
.bv-pause .bv-row { display: flex; align-items: center; gap: 12px; justify-content: center; margin-top: 14px; color: var(--bv-muted); font-size: 14px; }
.bv-pause input[type=range] { width: 180px; accent-color: var(--bv-amber); }
.bv-pause select { font: inherit; font-size: 14px; background: #1c1814; color: var(--bv-text); border: 1px solid var(--bv-line); padding: 5px 8px; }
.bv-pause input[type=checkbox] { accent-color: var(--bv-amber); width: 16px; height: 16px; }
.bv-title-gfx { margin-top: 18px; }
.bv-pause .bv-gfx-note { font-size: 12px; color: var(--bv-muted); margin-top: 4px; }
#bv-fps { position: fixed; right: 10px; top: 128px; z-index: 12; font: 12px/1.2 ui-monospace, Menlo, Consolas, monospace; color: #cfe8c8;
  background: rgba(0,0,0,0.55); padding: 3px 7px; border-radius: 4px; pointer-events: none; display: none; }
.bv-linkbtn { background: none; border: none; color: var(--bv-muted); text-decoration: underline; cursor: pointer; font: inherit; font-size: 13px; margin-top: 22px; }
.bv-linkbtn:hover { color: var(--bv-bad); }

.bv-panel-wrap { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: auto;
  background: radial-gradient(ellipse at center, rgba(0,0,0,0.25), rgba(0,0,0,0.65)); animation: bv-fade 0.18s ease-out; }
@keyframes bv-fade { from { opacity: 0; } }
.bv-panel { width: min(860px, 94vw); max-height: 88vh; display: flex; flex-direction: column; background: var(--bv-panel);
  border: 1px solid var(--bv-line); border-top: 3px solid var(--bv-accent, var(--bv-amber)); box-shadow: 0 20px 80px rgba(0,0,0,0.6);
  animation: bv-rise 0.22s cubic-bezier(.2,.9,.3,1.2); }
.bv-panel.wide { width: min(1120px, 96vw); }
@keyframes bv-rise { from { transform: translateY(18px) scale(0.98); opacity: 0; } }
.bv-panel-head { display: flex; align-items: center; gap: 16px; padding: 14px 18px; border-bottom: 1px solid var(--bv-line); }
.bv-panel-head h2 { margin: 0; font-size: 22px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--bv-accent, var(--bv-amber)); }
.bv-panel-head .bv-panel-sub { color: var(--bv-muted); font-size: 13px; flex: 1; }
.bv-back { pointer-events: auto; border: 1px solid var(--bv-amber); background: rgba(255,179,71,0.12); color: var(--bv-amber); font: inherit;
  font-size: 14px; letter-spacing: 0.08em; padding: 8px 14px; cursor: pointer; text-transform: uppercase; white-space: nowrap; }
.bv-back:hover { background: rgba(255,179,71,0.28); }
.bv-panel-body { padding: 16px 18px; overflow: auto; flex: 1; }
.bv-panel-foot { padding: 8px 18px; border-top: 1px solid var(--bv-line); color: var(--bv-muted); font-size: 12px; display: flex; justify-content: space-between; }

.bv-btn { pointer-events: auto; border: 1px solid var(--bv-amber); background: rgba(255,179,71,0.14); color: var(--bv-amber); font: inherit; font-size: 14px;
  padding: 8px 14px; cursor: pointer; letter-spacing: 0.04em; transition: background 0.12s, transform 0.08s; }
.bv-btn:hover:not(:disabled) { background: rgba(255,179,71,0.3); }
.bv-btn:active:not(:disabled) { transform: translateY(1px); }
.bv-btn:disabled { opacity: 0.4; cursor: not-allowed; filter: grayscale(0.6); }
.bv-btn.good { border-color: var(--bv-good); color: var(--bv-good); background: rgba(110,227,154,0.12); }
.bv-btn.good:hover:not(:disabled) { background: rgba(110,227,154,0.26); }
.bv-btn.gold { border-color: var(--bv-gold); color: var(--bv-gold); background: rgba(255,210,94,0.12); }
.bv-btn.gold:hover:not(:disabled) { background: rgba(255,210,94,0.26); }
.bv-btn.bad { border-color: var(--bv-bad); color: var(--bv-bad); background: rgba(255,107,90,0.1); }

#bv-toasts.top { bottom: auto; top: 8px; flex-direction: column; }
#bv-toasts { position: absolute; left: 50%; bottom: 150px; transform: translateX(-50%); display: flex; flex-direction: column-reverse; align-items: center; gap: 6px; }
.bv-toast { padding: 7px 16px; background: rgba(15,13,12,0.88); border-left: 3px solid var(--bv-amber); font-size: 15px; animation: bv-toast-in 0.2s ease-out;
  transition: opacity 0.4s, transform 0.4s; white-space: nowrap; }
.bv-toast.good { border-color: var(--bv-good); } .bv-toast.bad { border-color: var(--bv-bad); color: #ffd0c9; }
.bv-toast.gold { border-color: var(--bv-gold); color: var(--bv-gold); } .bv-toast.shard { border-color: var(--bv-shard); color: var(--bv-shard); }
.bv-toast.out { opacity: 0; transform: translateY(8px); }
@keyframes bv-toast-in { from { opacity: 0; transform: translateY(10px); } }
#bv-banner { position: absolute; left: 0; right: 0; top: 22%; text-align: center; pointer-events: none; }
.bv-banner-inner { display: inline-block; padding: 14px 48px; animation: bv-banner 3.2s ease-out forwards;
  background: linear-gradient(90deg, transparent, rgba(0,0,0,0.65) 20%, rgba(0,0,0,0.65) 80%, transparent); }
.bv-banner-inner .t { font-size: clamp(28px, 4.5vw, 54px); font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: var(--bv-banner, var(--bv-amber));
  text-shadow: 0 0 22px var(--bv-banner, var(--bv-amber)); }
.bv-banner-inner .s { font-size: 16px; letter-spacing: 0.3em; text-transform: uppercase; color: var(--bv-text); opacity: 0.85; margin-top: 4px; }
@keyframes bv-banner { 0% { opacity: 0; transform: scale(1.15); } 8% { opacity: 1; transform: scale(1); } 80% { opacity: 1; } 100% { opacity: 0; } }
`;

export function createUI(ctx) {
  injectStyle('ui-shell', CSS);
  const root = el('div', { id: 'bv-ui' });
  document.body.appendChild(root);
  const layers = {};
  const layer = (name, z = 1) => {
    if (!layers[name]) { layers[name] = el('div.bv-layer', { dataset: { layer: name }, style: { zIndex: z } }); root.appendChild(layers[name]); }
    return layers[name];
  };
  const toastBox = el('div', { id: 'bv-toasts' });
  const bannerBox = el('div', { id: 'bv-banner' });
  const modalLayer = layer('modal', 20);
  layer('feedback', 30).append(toastBox, bannerBox); // above panels so toasts are visible while shopping

  const canvas = ctx.renderer.domElement;
  let started = false;
  let panel = null;
  let overlay = null;
  let wantLock = false;
  const debug = { forceInput: false };

  const isLocked = () => document.pointerLockElement === canvas;

  function requestLock() {
    if (debug.forceInput) return;
    wantLock = true;
    try {
      const p = canvas.requestPointerLock?.({ unadjustedMovement: false });
      if (p && p.catch) p.catch(() => { showPause('Click to resume mining'); });
    } catch { /* ignore */ }
  }

  function clearOverlay() { if (overlay) { overlay.remove(); overlay = null; } }

  let lastHasSave = false;
  // The title screen lives in src/ui/title.js (ctx.title: live 3D fly-through + menu). The overlay below is only the
  // fallback if that module failed to load.
  function showTitle(hasSave = lastHasSave) {
    lastHasSave = hasSave;
    if (!started && ctx.title?.show) {
      try { clearOverlay(); ctx.title.show({ hasSave }); return; } catch (err) { console.error('[ui] title.show failed', err); }
    }
    clearOverlay();
    const keys = el('div.bv-keys',
      el('b', '', kbd('W'), kbd('A'), kbd('S'), kbd('D')), el('span', 'Move  (Shift to sprint)'),
      el('b', 'Mouse'), el('span', 'Look'),
      el('b', 'Click'), el('span', 'Click the rock once — you keep mining while you stay next to it'),
      el('b', '', kbd('F')), el('span', 'Auto-swing on/off (no need to hold)'),
      el('b', '', kbd('V')), el('span', 'Inspect your pickaxe'),
      el('b', '', kbd('B')), el('span', 'Larry\'s Build Board — build and improve stations, your Miner Rank'),
      el('b', '', kbd('K')), el('span', 'Machine Workshop — buy, level up and tier up machines'),
      el('b', '', kbd('L')), el('span', 'Mining Journal — milestones with rewards'),
      el('b', '', kbd('P')), el('span', 'Photo mode — hide the HUD and the pickaxe'),
      el('b', '', kbd('E')), el('span', 'Interact — chest, forge, counter, pads'),
      el('b', '', kbd('Tab')), el('span', 'Your cards & equip slots'),
      el('b', '', kbd('H')), el('span', 'How to play (the full guide)'),
      el('b', '', kbd('Esc')), el('span', 'Back to mining / pause'),
    );
    overlay = el('div.bv-overlay.bv-titlescreen',
      el('div.bv-title',
        el('h1', 'BEDROCK VAULT'),
        el('div.bv-sub', 'Break the rock · Open the vault · Build the machine'),
        el('div.bv-start', { onclick: start }, hasSave ? 'Continue digging' : 'Enter the vault'),
        el('div', { style: { marginTop: '14px' } }, el('button.bv-btn', { 'data-test': 'title-guide', onclick: (e) => { e.stopPropagation(); ctx.tutorial?.openGuide?.(); } }, 'How to play')),
        keys,
        el('div.bv-pause.bv-title-gfx', ...graphicsRows().slice(0, 2)),
      ),
    );
    overlay.addEventListener('click', (e) => { if (e.target === overlay) start(); });
    modalLayer.appendChild(overlay);
  }

  function start() {
    if (started) return;
    started = true;
    clearOverlay();
    try { ctx.title?.hide?.(); } catch (err) { console.error('[ui] title.hide failed', err); } // emits title:closed if the menu didn't
    ctx.events.emit('game:start', {});
    requestLock();
  }

  function showPause(msg = 'Paused') {
    ctx.events.emit('ui:pause', {});
    if (!started || panel || overlay) return;
    const st = ctx.state.settings;
    const sens = el('input', { type: 'range', min: '0.2', max: '3', step: '0.05', value: String(st.sensitivity),
      oninput: (e) => { st.sensitivity = parseFloat(e.target.value); ctx.save.save(); } });
    const vol = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(st.volume),
      oninput: (e) => { st.volume = parseFloat(e.target.value); ctx.events.emit('settings:changed', {}); ctx.save.save(); } });
    overlay = el('div.bv-overlay.bv-pause',
      el('div.bv-title',
        el('h1', { style: { fontSize: '56px' } }, 'PAUSED'),
        el('div.bv-sub', msg),
        el('div.bv-start', { onclick: resume }, 'Back to mining'),
        el('div', { style: { marginTop: '12px' } }, el('button.bv-btn', { onclick: (e) => { e.stopPropagation(); clearOverlay(); ctx.tutorial?.openGuide?.(); } }, 'How to play')),
        el('div.bv-row', el('input', { type: 'checkbox', checked: !!st.autoSwing, onclick: (e) => e.stopPropagation(),
          onchange: (e) => { if (ctx.pickaxe?.setAutoSwing) ctx.pickaxe.setAutoSwing(e.target.checked); else { st.autoSwing = e.target.checked; ctx.save.save(); } } }),
          'Auto-swing — keeps swinging while you aim at the rock (F)'),
        el('div.bv-row', el('input', { type: 'checkbox', checked: st.seasonal !== false, onclick: (e) => e.stopPropagation(),
          onchange: (e) => { st.seasonal = e.target.checked; ctx.events.emit('settings:changed', { seasonal: st.seasonal }); ctx.save.save(); } }),
          'Seasonal decorations (the winter tree by the spawn)'),
        el('div.bv-row', 'Mouse sensitivity', sens),
        el('div.bv-row', 'Field of view', el('input', { type: 'range', min: '55', max: '95', step: '1', value: String(st.fov ?? Math.round(ctx.camera?.fov || 70)),
          oninput: (e) => { st.fov = parseInt(e.target.value, 10); ctx.save.save(); } })),
        el('div.bv-row', 'Volume', vol),
        el('div.bv-row', 'Music', el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(st.music ?? 0.6),
          oninput: (e) => { st.music = parseFloat(e.target.value); ctx.events.emit('settings:changed', {}); ctx.save.save(); } })),
        ...graphicsRows(),
        el('div', { style: { marginTop: '10px' } }, el('button.bv-btn', { 'data-test': 'pause-savefile', onclick: (e) => { e.stopPropagation(); ctx.saveFile?.open?.(); } },
          '💾 Save file — download, email, or load on another computer')),
        el('button.bv-linkbtn', { onclick: (e) => {
          e.stopPropagation();
          const b = e.currentTarget;
          if (b.dataset.armed) { ctx.save.reset(); return; }
          b.dataset.armed = '1';
          b.textContent = 'Click again to erase your save and start over';
          setTimeout(() => { delete b.dataset.armed; b.textContent = 'Reset save'; }, 4000);
        } }, 'Reset save'),
      ),
    );
    overlay.addEventListener('click', (e) => { if (e.target === overlay) resume(); });
    modalLayer.appendChild(overlay);
  }

  function resume() { clearOverlay(); requestLock(); }

  // ---- graphics: quality tier (applies on reload) + optional FPS readout
  function graphicsRows() {
    const q = ctx.quality;
    if (!q) return [];
    const st = ctx.state.settings;
    const sel = el('select', {
      onclick: (e) => e.stopPropagation(),
      onchange: (e) => { q.choose(e.target.value); ctx.save.saveNow(); location.reload(); },
    }, ...['auto', 'safe', 'low', 'medium', 'high', 'ultra'].map((v) => el('option', { value: v, selected: v === q.setting },
      v === 'auto' ? `Auto (${q.labels[q.level]})` : `${q.labels[v]}${{ safe: ' — if the game crashes', low: ' — Chromebooks', medium: ' — laptops', high: ' — gaming PCs', ultra: ' — best looking' }[v] || ''}`)));
    const fps = el('input', { type: 'checkbox', checked: !!st.showFps, onclick: (e) => e.stopPropagation(),
      onchange: (e) => { st.showFps = e.target.checked; ctx.save.save(); } });
    return [
      el('div.bv-row', 'Graphics', sel),
      el('div.bv-gfx-note', `${q.labels[q.level]} · ${q.reason} · ${Math.round(q.scale * 100)}% resolution`),
      el('div.bv-row', fps, 'Show FPS'),
    ];
  }
  const fpsEl = el('div', { id: 'bv-fps' });
  document.body.appendChild(fpsEl);
  let fpsT = 0;
  function updateFps(dt) {
    const q = ctx.quality;
    const show = q && (ctx.state.settings.showFps || ctx.params?.has?.('fps'));
    fpsEl.style.display = show ? 'block' : 'none';
    if (!show) return;
    fpsT -= dt;
    if (fpsT > 0) return;
    fpsT = 0.5;
    fpsEl.textContent = `${q.fps} fps · ${q.labels[q.level]} · ${Math.round(q.scale * 100)}%`;
  }

  document.addEventListener('pointerlockchange', () => {
    if (isLocked()) { clearOverlay(); return; }
    wantLock = false;
    if (started && !panel) showPause();
  });
  document.addEventListener('pointerlockerror', () => { if (started && !panel) showPause('Click to resume mining'); });
  canvas.addEventListener('click', () => { if (started && !panel && !isLocked() && !overlay) requestLock(); });

  // ------------------------------------------------------------------ panels
  function openPanel(def) {
    if (panel) closePanel({ relock: false });
    clearOverlay();
    const back = el('button.bv-back', { onclick: () => closePanel() }, '⟵ Back to mining');
    const body = el('div.bv-panel-body');
    const box = el(`div.bv-panel${def.wide ? '.wide' : ''}`, { style: def.accent ? { '--bv-accent': def.accent } : {} },
      el('div.bv-panel-head', el('h2', def.title || ''), el('div.bv-panel-sub', def.subtitle || ''), back),
      body,
      el('div.bv-panel-foot', el('span', '', kbd('Esc'), ' or ', kbd('E'), ' back to mining'), el('span', def.footer || '')),
    );
    const wrap = el('div.bv-panel-wrap', box);
    if (def.wrapClass) wrap.classList.add(...String(def.wrapClass).split(/\s+/).filter(Boolean));
    if (def.className) box.classList.add(...String(def.className).split(/\s+/).filter(Boolean));
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closePanel(); });
    modalLayer.appendChild(wrap);
    const offs = [];
    const handle = {
      id: def.id, el: box, body,
      rerender() {
        const scroll = body.scrollTop;
        body.innerHTML = '';
        try { def.render?.(body, handle); } catch (err) { console.error(`[ui] panel ${def.id} render failed`, err); }
        body.scrollTop = scroll;
      },
      close: () => closePanel(),
      setSubtitle(t) { box.querySelector('.bv-panel-sub').textContent = t; },
      _def: def, _wrap: wrap, _offs: offs,
    };
    for (const ev of def.refreshOn || []) offs.push(ctx.events.on(ev, () => handle.rerender()));
    panel = handle;
    toastBox.classList.add('top'); // stay clear of panel buttons
    if (document.pointerLockElement) document.exitPointerLock();
    handle.rerender();
    ctx.events.emit('ui:panelOpen', { id: def.id });
    return handle;
  }

  function closePanel({ relock = true } = {}) {
    if (!panel) return;
    const p = panel;
    panel = null;
    p._offs.forEach((off) => off());
    p._wrap.remove();
    toastBox.classList.remove('top');
    try { p._def.onClose?.(); } catch (err) { console.error(err); }
    ctx.events.emit('ui:panelClose', { id: p.id });
    if (relock && started) requestLock();
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (!started && !panel) {
      if (ctx.title?.active) return; // the title module handles its own keys (↑/↓/Enter/Esc, press any key)
      if (e.code === 'Enter' || e.code === 'Space') start();
      else if (e.code === 'KeyH' && !e.repeat) ctx.tutorial?.openGuide?.();
      return;
    }
    if (panel) {
      if (e.code === 'Escape' || (e.code === 'KeyE' && panel._def.closeOnE !== false) || (e.code === 'Tab' && panel.id === 'cards') || (e.code === 'KeyH' && panel.id === 'guide') || (e.code === 'KeyG' && panel.id === 'gear') || (e.code === 'KeyJ' && panel.id === 'quests') || (e.code === 'KeyK' && panel.id === 'workshop') || (e.code === 'KeyM' && panel.id === 'workshop') || (e.code === 'KeyL' && panel.id === 'journal')) {
        e.preventDefault();
        e.stopImmediatePropagation(); // the same key must not also trigger an interaction / reopen the panel
        closePanel();
      }
      return;
    }
    if (overlay && (e.code === 'Escape' || e.code === 'Enter')) { resume(); return; }
    if (e.code === 'Tab' || e.code === 'KeyI') { if (!e.repeat) ctx.cards?.openInventory?.(); }
    else if (e.code === 'KeyH' && !e.repeat) ctx.tutorial?.openGuide?.();
    else if (e.code === 'KeyG' && !e.repeat) ctx.gear?.openGear?.();
    else if (e.code === 'KeyB' && !e.repeat) { if ((ctx.zones?.current ?? 'mine') === 'undertown') ctx.rails?.toggleBuild?.(); else ctx.stations?.open?.(); }   // track building (Undertown) · Larry's Build Board
    else if (e.code === 'KeyJ' && !e.repeat) ctx.tutorial?.openQuestLog?.(); // quest log
    else if (e.code === 'KeyK' && !e.repeat) ctx.workshop?.open?.('overview');   // Machine Workshop: the one place machines get stronger
  });

  // ------------------------------------------------------------------ feedback
  function toast(text, kind = 'info', duration = 2400) {
    // cozy: the same message twice just stays up a little longer; never more than 3 at once
    for (const o of toastBox.children) {
      if (o.textContent === String(text) && !o.classList.contains('out')) { clearTimeout(o._bvT); o._bvT = setTimeout(() => fade(o), duration); return; }
    }
    const t = el(`div.bv-toast.${kind}`, text);
    toastBox.appendChild(t);
    while (toastBox.children.length > (toastBox.classList.contains('top') ? 2 : 3)) toastBox.firstChild.remove();
    t._bvT = setTimeout(() => fade(t), duration);
  }
  function fade(t) { t.classList.add('out'); setTimeout(() => t.remove(), 400); }

  function banner(title, sub = '', { color, duration = 3200 } = {}) {
    bannerBox.innerHTML = '';
    const b = el('div.bv-banner-inner', { style: { animationDuration: `${duration}ms`, ...(color ? { '--bv-banner': color } : {}) } },
      el('div.t', title), sub ? el('div.s', sub) : null);
    bannerBox.appendChild(b);
  }

  return {
    root, layer, debug,
    showTitle, start, resume,
    graphicsRows, // [Graphics row (select), note, Show FPS row] — the pause menu and the title's Settings page
    openPanel, closePanel,
    isPanelOpen: (id) => (id ? panel?.id === id : !!panel),
    currentPanel: () => panel,
    isLocked,
    isStarted: () => started,
    inputActive: () => started && !panel && !overlay && (isLocked() || debug.forceInput),
    toast, banner,
    update: updateFps,
  };
}

export function kbd(k) { return el('span.bv-kbd', k); }
