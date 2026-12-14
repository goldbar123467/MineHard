// BEDROCK VAULT — floating damage numbers projected from 3D to screen. OWNER: agent 5.

import { el, injectStyle } from '../ui/dom.js';

export function create(ctx) {
  injectStyle('floaters', `.bv-float { position: absolute; font-weight: 800; font-size: 20px; text-shadow: 0 2px 3px #000; pointer-events: none; }`);
  const layer = ctx.ui.layer('floaters', 1);
  const items = [];
  ctx.events.on('rock:hit', ({ amount, point, source, weak, crit }) => {
    if (source === 'machine') return;
    const n = el('div.bv-float', { style: { color: weak ? '#ffe26b' : crit ? '#ff7a5a' : '#fff' } }, String(Math.round(amount)));
    layer.appendChild(n);
    items.push({ n, p: point.clone(), t: 0 });
  });
  function update(dt) {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.t += dt;
      it.p.y += dt * 0.8;
      const v = it.p.clone().project(ctx.camera);
      it.n.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
      it.n.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
      it.n.style.opacity = String(1 - it.t);
      if (it.t > 1 || v.z > 1) { it.n.remove(); items.splice(i, 1); }
    }
  }
  return { update };
}
