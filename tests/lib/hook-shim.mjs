// BEDROCK VAULT — harness self-test. OWNER: agent 6.
// `node tests/playtest.mjs --shim-hooks` injects this as an init script: it tags the walking-skeleton's buttons with
// the documented data-test hooks (by panel id + button text + the .bv-card next to the button), so the playtest's
// real-click path can be exercised before the module owners add the hooks themselves. Not used in normal runs.

export function hookShim() {
  const nameToType = () => {
    const M = window.__bv?.data?.MACHINES || {};
    return Object.fromEntries(Object.entries(M).map(([k, v]) => [v.name, k]));
  };
  const tag = () => {
    const bv = window.__bv;
    const panel = bv?.ctx?.ui?.currentPanel?.();
    if (!panel || !panel.el) return;
    const types = nameToType();
    for (const b of panel.el.querySelectorAll('button')) {
      if (b.dataset.test || b.classList.contains('bv-back')) continue;
      const txt = b.textContent.trim();
      const uid = b.parentElement?.querySelector('.bv-card')?.dataset.uid;
      const rowText = b.parentElement?.textContent || '';
      const type = Object.keys(types).find((n) => rowText.includes(n));
      let t = null;
      if (panel.id === 'chest') t = /^Collect/.test(txt) ? 'chest-collect' : uid && /Equip/.test(txt) ? `chest-equip-${uid}` : null;
      else if (panel.id === 'cards') t = uid && /^Equip/.test(txt) ? `equip-${uid}` : uid && /^Unequip/.test(txt) ? `unequip-${uid}` : null;
      else if (panel.id === 'forge') t = uid && /^Forge/.test(txt) ? `forge-upgrade-${uid}` : null;
      else if (panel.id === 'shop') t = uid && /^Sell/.test(txt) ? `sell-${uid}` : type && /^Buy/.test(txt) ? `buy-${types[type]}` : null;
      else if (panel.id === 'pad') {
        if (type && /^Buy/.test(txt)) t = `pad-buy-${types[type]}`;
        else if (type && /^Place/.test(txt)) t = `pad-place-${types[type]}`;
        else if (/^Upgrade/.test(txt)) {
          const p = bv.ctx.player.position;
          const pads = bv.data.LAYOUT.pads;
          const m = [...bv.state.machines].sort((a, c) => Math.hypot(pads[a.pad].x - p.x, pads[a.pad].z - p.z) - Math.hypot(pads[c.pad].x - p.x, pads[c.pad].z - p.z))[0];
          if (m) t = `machine-upgrade-${m.uid}`;
        }
      }
      if (t) b.dataset.test = t;
    }
  };
  const start = () => new MutationObserver(tag).observe(document.body, { childList: true, subtree: true });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
}
