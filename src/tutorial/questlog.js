// BEDROCK VAULT — the quest log (J): Foreman Larry's chapters, steps, rewards, skip / restart. OWNER: tutorial agent.
//
//   openQuestLog(ctx, engine, { onShowMe, onSkipAll, onRestart, onResume, onTalk, onGuide }, chapterId?)
// Panel id 'quests'. Test hooks: quest-chapter-<id>, quest-showme, quest-skip-step, quest-skip-all, quest-restart,
// quest-resume, quest-guide.

import { el, injectStyle } from '../ui/dom.js';
import { illustration, illustrationAccent, pipFace } from './art.js';

const CSS = `
.bv-ql { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 18px; min-height: 440px; }
.bv-ql-side { display: flex; flex-direction: column; gap: 6px; border-right: 1px solid var(--bv-line); padding-right: 14px; }
.bv-ql-who { display: flex; align-items: center; gap: 10px; padding: 4px 2px 10px; border-bottom: 1px solid rgba(255,255,255,0.06); margin-bottom: 4px; }
.bv-ql-who .bv-pipface { flex: none; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 2px #2a1a0c, 0 0 0 3.5px #d9a441; }
.bv-ql-who .bv-pipface svg, .bv-ql-who .bv-pipface img { width: 100%; height: 100%; display: block; object-fit: cover; }
.bv-ql-who .n { font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; font-size: 13px; color: var(--bv-amber); }
.bv-ql-who .s { font-size: 12px; color: var(--bv-muted); margin-top: 2px; }
.bv-ql-who .bar { height: 5px; border-radius: 3px; background: rgba(255,255,255,0.08); margin-top: 6px; overflow: hidden; }
.bv-ql-who .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ffb347, #ffd25e); border-radius: 3px; }
.bv-ql-ch { all: unset; cursor: pointer; display: grid; grid-template-columns: 30px 1fr auto; align-items: center; gap: 10px; padding: 7px 9px; border-radius: 9px;
  border: 1px solid transparent; color: var(--bv-text); }
.bv-ql-ch:hover { background: rgba(255,179,71,0.08); }
.bv-ql-ch.on { background: rgba(255,179,71,0.14); border-color: rgba(255,179,71,0.35); }
.bv-ql-ch .ic { width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 15px;
  background: color-mix(in srgb, var(--ca) 22%, rgba(0,0,0,0.4)); border: 1.5px solid color-mix(in srgb, var(--ca) 70%, transparent); }
.bv-ql-ch .tt { font-size: 14px; font-weight: 700; line-height: 1.2; }
.bv-ql-ch .tt small { display: block; font-size: 10.5px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--bv-muted); font-weight: 600; }
.bv-ql-ch .st { font-size: 12px; color: var(--bv-muted); font-variant-numeric: tabular-nums; }
.bv-ql-ch.done .st { color: var(--bv-good); font-weight: 800; }
.bv-ql-ch.locked { opacity: 0.55; }
.bv-ql-ch.cur .st { color: var(--bv-amber); font-weight: 700; }
.bv-ql-side .grow { flex: 1; }
.bv-ql-side .acts { display: flex; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.06); }
.bv-ql-side .acts .bv-btn { font-size: 13px; padding: 6px 10px; }
.bv-ql-side .acts .note { font-size: 11.5px; color: var(--bv-muted); line-height: 1.35; }
.bv-ql-main { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.bv-ql-hero { position: relative; border-radius: 12px; overflow: hidden; height: 168px; border: 1px solid rgba(255,255,255,0.08); }
.bv-ql-hero .bv-illus { position: absolute; inset: 0; }
.bv-ql-hero .cap { position: absolute; left: 0; right: 0; bottom: 0; padding: 30px 16px 12px; background: linear-gradient(0deg, rgba(10,7,5,0.92), rgba(10,7,5,0.55) 60%, transparent); }
.bv-ql-hero .k { font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: var(--ca); font-weight: 800; text-shadow: 0 1px 2px #000; }
.bv-ql-hero h3 { margin: 2px 0 0; font-size: 26px; color: #fff4e0; text-shadow: 0 2px 6px #000; }
.bv-ql-hero .b { font-size: 13.5px; color: #e0d3bf; margin-top: 3px; text-shadow: 0 1px 3px #000; max-width: 70ch; }
.bv-ql-steps { display: flex; flex-direction: column; gap: 6px; }
.bv-ql-step { display: grid; grid-template-columns: 26px 1fr auto; gap: 10px; align-items: start; padding: 8px 10px; border-radius: 9px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05); }
.bv-ql-step .ck { width: 22px; height: 22px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 900;
  border: 1.5px solid rgba(255,255,255,0.22); color: transparent; margin-top: 1px; }
.bv-ql-step.done .ck { background: var(--bv-good); border-color: var(--bv-good); color: #0f2a18; }
.bv-ql-step.skipped .ck { border-style: dashed; color: var(--bv-muted); }
.bv-ql-step.cur { background: rgba(255,179,71,0.1); border-color: rgba(255,179,71,0.45); }
.bv-ql-step.cur .ck { border-color: var(--bv-amber); box-shadow: 0 0 0 3px rgba(255,179,71,0.2); }
.bv-ql-step.cur .ck::after { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--bv-amber); }
.bv-ql-step .tx { font-size: 15px; font-weight: 600; line-height: 1.3; }
.bv-ql-step.done .tx, .bv-ql-step.skipped .tx { color: var(--bv-muted); font-weight: 500; }
.bv-ql-step.skipped .tx { text-decoration: line-through; }
.bv-ql-step.todo .tx { color: #c8bba8; font-weight: 500; }
.bv-ql-step.locked .tx { color: #8f8373; font-weight: 500; }
.bv-ql-step .hn { font-size: 13px; color: #d8cbb6; margin-top: 4px; line-height: 1.4; }
.bv-ql-step .row { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
.bv-ql-step .row .bv-btn { font-size: 12.5px; padding: 5px 11px; }
.bv-ql-step .ea { font-size: 11px; color: var(--bv-good); margin-left: 6px; font-weight: 700; letter-spacing: 0.04em; }
.bv-ql-rw { display: flex; gap: 5px; flex-wrap: wrap; justify-content: flex-end; }
.bv-qchip { display: inline-flex; align-items: center; gap: 3px; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 800; white-space: nowrap;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); font-variant-numeric: tabular-nums; }
.bv-qchip.gold { color: var(--bv-gold); border-color: rgba(255,210,94,0.35); }
.bv-qchip.shards { color: var(--bv-shard); border-color: rgba(127,212,255,0.35); }
.bv-qchip.tickets { color: #ffb6e1; border-color: rgba(255,150,210,0.35); }
.bv-ql-step.done .bv-qchip { opacity: 0.45; }
.bv-ql-chrew { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 9px; border: 1px dashed rgba(255,210,94,0.4); background: rgba(255,210,94,0.05); font-size: 13.5px; color: #e8dcc6; }
.bv-ql-chrew b { color: var(--bv-gold); }
.bv-ql-done { padding: 14px; border-radius: 10px; background: rgba(110,227,154,0.08); border: 1px solid rgba(110,227,154,0.35); color: #d6f5e0; font-size: 14px; line-height: 1.5; }
@media (max-width: 760px) { .bv-ql { grid-template-columns: 1fr; } .bv-ql-side { border-right: 0; padding-right: 0; } }
`;

export function rewardChips(r, { dim = false } = {}) {
  if (!r) return [];
  const out = [];
  if (r.gold) out.push(el(`span.bv-qchip.gold${dim ? '.dim' : ''}`, `+${r.gold}g`));
  if (r.shards) out.push(el('span.bv-qchip.shards', `+${r.shards} ◆`));
  if (r.tickets) out.push(el('span.bv-qchip.tickets', `+${r.tickets} 🎟`));
  return out;
}

export function openQuestLog(ctx, q, cb = {}, chapterId) {
  injectStyle('tutorial-questlog', CSS);
  const cur = q.current();
  let sel = chapterId || cur?.ch.id || q.chapters[0].id;
  const T = q.state();
  return ctx.ui.openPanel({
    id: 'quests', title: 'Quest Log', subtitle: 'Foreman Larry\'s tour of the vault', wide: true, accent: '#ffb347',
    footer: 'J opens the quest log any time · E on Foreman Larry to chat',
    refreshOn: ['quest:step', 'quest:done', 'quest:started'],
    render(body, panel) {
      const t = q.state();
      const curNow = q.current();
      const totalSteps = q.chapters.reduce((a, c) => a + c.steps.length, 0);
      const doneSteps = q.chapters.reduce((a, c) => a + c.steps.filter((s) => t.done[s.id]).length, 0);
      // ---- side: chapters
      const side = el('div.bv-ql-side',
        el('div.bv-ql-who', pipFace(ctx, { size: 46 }), el('div', { style: { flex: '1', minWidth: '0' } },
          el('div.n', 'Foreman Larry\'s tour'),
          el('div.s', t.complete ? 'Complete — well done, Foreman!' : t.skipped ? 'Tour skipped' : `${doneSteps} of ${totalSteps} steps`),
          el('div.bar', el('i', { style: { width: `${Math.round((doneSteps / totalSteps) * 100)}%` } })))),
        ...q.chapters.map((c) => {
          const st = q.status(c.id);
          const p = q.progress(c.id);
          return el(`button.bv-ql-ch.${st === 'done' ? 'done' : st === 'current' ? 'cur' : 'locked'}${c.id === sel ? '.on' : ''}`,
            { 'data-test': `quest-chapter-${c.id}`, style: { '--ca': illustrationAccent(c.art) }, onclick: () => { sel = c.id; panel.rerender(); } },
            el('span.ic', c.icon), el('span.tt', el('small', `Chapter ${c.n}`), c.title),
            el('span.st', st === 'done' ? '✓' : st === 'locked' ? (p.done ? `${p.done}/${p.total}` : '🔒') : `${p.done}/${p.total}`));
        }),
        el('div.grow'),
        el('div.acts',
          t.skipped
            ? el('button.bv-btn.good', { 'data-test': 'quest-resume', onclick: () => { cb.onResume?.(); panel.rerender(); } }, 'Turn the tour back on')
            : null,
          !t.skipped && !t.complete
            ? el('button.bv-btn', { 'data-test': 'quest-skip-all', onclick: (e) => {
              const b = e.currentTarget;
              if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Sure? Click again to skip'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Skip the tutorial'; } }, 4000); return; }
              cb.onSkipAll?.(); panel.rerender();
            } }, 'Skip the tutorial')
            : null,
          el('button.bv-btn', { 'data-test': 'quest-restart', onclick: (e) => {
            const b = e.currentTarget;
            if (!b.dataset.armed && doneSteps > 0) { b.dataset.armed = '1'; b.textContent = 'Click again to restart'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Restart the tutorial'; } }, 4000); return; }
            cb.onRestart?.(); sel = q.chapters[0].id; panel.rerender();
          } }, 'Restart the tutorial'),
          el('button.bv-btn', { 'data-test': 'quest-guide', onclick: () => cb.onGuide?.() }, 'How to Play (H)'),
          el('div.note', 'Steps you already did tick off by themselves. Rewards are paid once.')));

      // ---- main: the selected chapter
      const ch = q.chapters.find((c) => c.id === sel) || q.chapters[0];
      const chSt = q.status(ch.id);
      const p = q.progress(ch.id);
      const hero = el('div.bv-ql-hero', { style: { '--ca': illustrationAccent(ch.art) } }, illustration(ctx, ch.art),
        el('div.cap', el('div.k', `Chapter ${ch.n} · ${chSt === 'done' ? 'complete ✓' : chSt === 'current' ? `${p.done} of ${p.total} done` : 'coming up'}`),
          el('h3', ch.title), el('div.b', ch.blurb)));
      const steps = el('div.bv-ql-steps', ...ch.steps.map((s) => {
        const ss = q.stepStatus(s.id);
        const isCur = ss === 'current' && !t.skipped;
        const cls = ss === 'done' ? 'done' : ss === 'skipped' ? 'skipped' : isCur ? 'cur' : chSt === 'locked' ? 'locked' : 'todo';
        const main = el('div', el('div.tx', s.text, ss === 'early' ? el('span.ea', 'already done ✓') : null));
        if (isCur) {
          const rt = q.target();
          main.appendChild(el('div.hn', rt?.routeText ? `${q.hint(s)} ${rt.routeText}` : q.hint(s)));
          main.appendChild(el('div.row',
            el('button.bv-btn.gold', { 'data-test': 'quest-showme', onclick: () => cb.onShowMe?.() }, 'Show me'),
            el('button.bv-btn', { 'data-test': 'quest-skip-step', onclick: (e) => {
              const b = e.currentTarget;
              if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Skip this step?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Skip step'; } }, 3500); return; }
              q.skipStep(); panel.rerender();
            } }, 'Skip step')));
        }
        return el(`div.bv-ql-step.${cls}`, el('span.ck', ss === 'done' ? '✓' : ss === 'skipped' ? '–' : ''), main, el('div.bv-ql-rw', ...rewardChips(s.reward)));
      }));
      const chReward = ch.reward ? el('div.bv-ql-chrew', el('span', chSt === 'done' ? '🏅' : '🎁'), el('span', chSt === 'done' ? 'Chapter reward collected: ' : 'Finish the chapter for a bonus: ', el('b', ...rewardChips(ch.reward)))) : null;
      const main = el('div.bv-ql-main', hero,
        t.complete && ch.n === q.chapters.length ? el('div.bv-ql-done', '🎉 You finished Foreman Larry\'s whole tour! Talk to Larry any time for a reminder, or restart the tour from here.') : null,
        steps, chReward);
      body.appendChild(el('div.bv-ql', side, main));
    },
  });
  void T;
}
