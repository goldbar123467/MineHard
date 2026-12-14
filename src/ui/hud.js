// BEDROCK VAULT — HUD: crosshair, interact prompt, resources, rock HP, equipped cards. OWNER: agent 1.

import { el, injectStyle, fmt } from './dom.js';
import { layerDef, CARDS } from '../core/data.js';

const CSS = `
#bv-cross { position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px 0 0 -3px; border-radius: 50%; background: rgba(255,255,255,0.85); box-shadow: 0 0 4px #000; }
#bv-prompt { position: absolute; left: 50%; top: calc(50% + 40px); transform: translateX(-50%); font-size: 18px; text-shadow: 0 2px 4px #000; }
#bv-res { position: absolute; top: 18px; left: 18px; font-size: 20px; line-height: 1.5; text-shadow: 0 2px 4px #000; }
#bv-rockbar { position: absolute; top: 18px; left: 50%; transform: translateX(-50%); width: 420px; text-align: center; text-shadow: 0 2px 4px #000; }
#bv-rockbar .bar { height: 10px; background: rgba(0,0,0,0.6); margin-top: 4px; } #bv-rockbar .fill { height: 100%; background: var(--bv-amber); }
#bv-equip { position: absolute; left: 18px; bottom: 18px; font-size: 14px; text-shadow: 0 2px 4px #000; }
`;

export function create(ctx) {
  injectStyle('hud', CSS);
  const L = ctx.ui.layer('hud', 2);
  const cross = el('div', { id: 'bv-cross' });
  const prompt = el('div', { id: 'bv-prompt' });
  const res = el('div', { id: 'bv-res' });
  const rockbar = el('div', { id: 'bv-rockbar' }, el('div.name'), el('div.bar', el('div.fill')));
  const equip = el('div', { id: 'bv-equip' });
  L.append(cross, prompt, res, rockbar, equip);

  function update() {
    const s = ctx.state;
    const cur = ctx.interact.current();
    prompt.textContent = cur && ctx.ui.inputActive() ? `[E] ${cur.prompt()}` : '';
    res.innerHTML = `Gold ${fmt.int(s.gold)}<br>Ore shards ${fmt.int(s.shards)}`;
    const Ld = layerDef(s.rock.tier, s.rock.layer);
    rockbar.querySelector('.name').textContent = s.rock.phase === 'intact' ? `${Ld.displayName} — ${Math.ceil(s.rock.hp)} / ${s.rock.maxHp}` : `${Ld.displayName} broken`;
    rockbar.querySelector('.fill').style.width = `${(s.rock.hp / s.rock.maxHp) * 100}%`;
    equip.textContent = 'Equipped: ' + ctx.cards.equippedCards().map((c) => (c ? `${CARDS[c.id].name} L${c.level}` : '—')).join(' | ');
  }
  return { update };
}
