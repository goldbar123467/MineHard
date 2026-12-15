// BEDROCK VAULT — photo mode. OWNER: lead.
//
// P hides every overlay (HUD, toasts, prompts, Larry's box) and the pickaxe, leaving just the world — walk and look
// around as usual and take your screenshot. P again (or opening any panel / pausing) brings everything back.
//   ctx.photo.toggle(on?) · ctx.photo.active()

import { el, injectStyle } from './dom.js';

export function create(ctx) {
  const { events } = ctx;
  injectStyle('bv-photo', `
body.bv-photo > *:not(canvas):not(#bv-photo-hint) { opacity: 0 !important; pointer-events: none !important; }
#bv-photo-hint { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); padding: 7px 14px; border-radius: 999px;
  background: rgba(10,8,7,0.6); color: #f2e6d0; font: 13px var(--bv-font, system-ui, sans-serif); letter-spacing: 0.04em; pointer-events: none;
  opacity: 0; transition: opacity 0.6s; z-index: 50; }
#bv-photo-hint.on { opacity: 1; }`);
  const hint = el('div', { id: 'bv-photo-hint' }, 'Photo mode — P to bring the HUD back');
  document.body.appendChild(hint);
  let on = false, hideT = null;
  function toggle(want = !on) {
    if (want === on) return on;
    on = want;
    document.body.classList.toggle('bv-photo', on);
    if (ctx.pickaxe?.object3D) ctx.pickaxe.object3D.visible = !on;
    clearTimeout(hideT);
    hint.classList.toggle('on', on);
    if (on) hideT = setTimeout(() => hint.classList.remove('on'), 2200);
    events.emit('photo:mode', { on });
    return on;
  }
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyP' || e.repeat) return;
    if (!on && (!ctx.ui.inputActive() || ctx.ui.isPanelOpen?.())) return;
    toggle();
  });
  events.on('ui:panelOpen', () => toggle(false));
  events.on('ui:pause', () => toggle(false));
  events.on('zone:enter', () => { if (on && ctx.pickaxe?.object3D) ctx.pickaxe.object3D.visible = false; });
  // the pickaxe's own update may re-show itself (draw / holster): keep it hidden while photo mode is on
  function update() { if (on && ctx.pickaxe?.object3D?.visible) ctx.pickaxe.object3D.visible = false; }
  return { toggle, update, active: () => on };
}
