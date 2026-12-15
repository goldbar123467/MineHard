// BEDROCK VAULT — Machine Fleet → folded into the Machine Workshop (beta: one place for everything machines).
//
//   ctx.fleet.open()   opens the Workshop's ⚙ Overview tab (also the M key; M or K closes it again)
// The old fleet page (per-pad upgrade buttons, "upgrade all") is gone: machines level per TYPE in the Workshop now.

export function create(ctx) {
  function open() { ctx.workshop?.open?.('overview'); }
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || ctx.ui.isPanelOpen?.() || !ctx.ui.inputActive()) return;
    open();
  });
  return { open };
}
