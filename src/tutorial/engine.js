// BEDROCK VAULT — quest engine: walks the chain in src/tutorial/chain.js. OWNER: tutorial agent.
//
//   const q = createQuestEngine(ctx, { onAdvance({ finished, chapters, next, cascade }) })
//   q.active() · q.current() → { ch, ci, s, si } | null · q.status(chId) · q.stepStatus(stepId) · q.progress(chId)
//   q.evaluate()          complete the current step if it is done (cascades; called on events + 4×/s)
//   q.skipStep() · q.skipAll() · q.restart() · q.resume() · q.hint(step) · q.target() (routed through tunnels)
// Persists in state.tutorial = { quest, step, done: { stepId: 1 | 's' }, skipped, seen, early, paid, complete }.
// Events: quest:started { quest, step } · quest:step { quest, step } · quest:done { quest, step }.
// Nothing completes before game:start (a save must load identically); rewards are paid once per step, ever.

import { CHAPTERS, STEP_INDEX, TUNNEL_WHERE, tunnelTarget, exitTarget } from './chain.js';
import { ZONES } from '../core/data.js';

export function createQuestEngine(ctx, hooks = {}) {
  const { state, events } = ctx;
  const save = () => ctx.save?.save?.();

  function T() {
    let t = state.tutorial;
    if (!t || typeof t !== 'object') t = state.tutorial = {};
    if (!t.done || typeof t.done !== 'object') t.done = {};
    if (!t.seen || typeof t.seen !== 'object') t.seen = {};
    if (!t.early || typeof t.early !== 'object') t.early = {};
    if (!t.paid || typeof t.paid !== 'object') t.paid = {};
    if (typeof t.step !== 'number' || !(t.step >= 0)) t.step = 0;
    if (t.quest != null && !CHAPTERS.some((c) => c.id === t.quest)) { t.quest = null; t.step = 0; }
    // a save that finished the chain before a newer chapter existed picks the new one up (not after a skip)
    if (t.complete && !t.skipped && t.done['ch:business']) {
      const next = CHAPTERS.find((c) => !t.done[`ch:${c.id}`]);
      if (next) { t.complete = false; t.quest = next.id; t.step = 0; }
    }
    return t;
  }
  T();

  let started = false;

  // ------------------------------------------------------------------ queries
  const chIndex = (id) => CHAPTERS.findIndex((c) => c.id === id);
  function current() {
    const t = T();
    if (t.complete || t.quest == null) return null;
    const ci = chIndex(t.quest);
    const ch = CHAPTERS[ci];
    if (!ch) return null;
    const si = Math.min(t.step, ch.steps.length - 1);
    return { ch, ci, s: ch.steps[si], si };
  }
  const active = () => started && !T().skipped && !T().complete && T().quest != null;
  function status(chId) {
    const t = T();
    if (t.done[`ch:${chId}`]) return 'done';
    const cur = current();
    if (cur && cur.ch.id === chId) return 'current';
    return 'locked';
  }
  function stepStatus(id) {
    const t = T();
    const v = t.done[id];
    if (v === 's') return 'skipped';
    if (v) return 'done';
    const cur = current();
    if (cur && cur.s.id === id) return 'current';
    if (t.early[id]) return 'early';
    return 'todo';
  }
  function progress(chId) {
    const ch = CHAPTERS[chIndex(chId)];
    if (!ch) return { done: 0, total: 0 };
    const t = T();
    return { done: ch.steps.filter((s) => t.done[s.id]).length, total: ch.steps.length };
  }
  function hint(s) {
    try { return typeof s.hint === 'function' ? s.hint(ctx) : (s.hint || ''); } catch { return ''; }
  }
  function nearOk(n) {
    if (!n || (ctx.zones?.current ?? 'mine') !== n.zone) return false;
    let p = null;
    try { p = n.at(ctx); } catch { p = null; }
    const pp = ctx.player?.position;
    return !!(p && pp && Math.hypot(p.x - pp.x, p.z - pp.z) <= (n.r || 3.5));
  }
  function isDone(s) {
    const t = T();
    if (t.done[s.id]) return true;
    if (t.early[s.id]) return true;
    try { if (s.check && s.check(ctx)) return true; } catch { /* a missing module: not done */ }
    return nearOk(s.near);
  }

  /** The current step's waypoint, routed through tunnels when it is in another zone. */
  function rawTarget(s) { try { return s?.target ? s.target(ctx) : null; } catch { return null; } }
  function route(t) {
    if (!t) return null;
    const zone = ctx.zones?.current ?? 'mine';
    if (t.zone === zone) return t;
    if (zone !== 'mine') {
      const e = exitTarget(zone);
      return e ? { ...e, final: t, routeText: `${ZONES[t.zone]?.name || 'It'} is back through the mine — take the tunnel behind you.` } : null;
    }
    const tt = tunnelTarget(t.zone);
    return tt ? { ...tt, final: t, routeText: `${ZONES[t.zone]?.name || 'It'} is through the tunnel ${TUNNEL_WHERE[t.zone] || 'in the cave wall'}.` } : null;
  }
  function target() {
    const cur = current();
    if (!cur || !active()) return null;
    return route(rawTarget(cur.s));
  }

  // ------------------------------------------------------------------ rewards
  function grant(r, key) {
    if (!r) return null;
    const t = T();
    if (key && t.paid[key]) return null;
    if (key) t.paid[key] = 1;
    const a = ctx.actions;
    try {
      if (r.gold) a.addGold(r.gold, 'other');
      if (r.shards) a.addShards(r.shards);
      if (r.tickets) a.addTickets?.(r.tickets, 'other');
    } catch (err) { console.warn('[tutorial] reward failed', err); }
    return r;
  }

  // ------------------------------------------------------------------ advancing
  function advanceFrom(cur, chapters) {
    const t = T();
    const { ch, ci, si } = cur;
    if (si + 1 < ch.steps.length) { t.step = si + 1; return; }
    t.done[`ch:${ch.id}`] = 1;
    const paid = grant(ch.reward, `ch:${ch.id}`);
    chapters.push({ ch, reward: paid });
    events.emit('quest:done', { quest: ch.id, step: cur.s.id });
    const next = CHAPTERS[ci + 1];
    if (next) {
      t.quest = next.id; t.step = 0;
      events.emit('quest:started', { quest: next.id, step: next.steps[0].id });
    } else { t.quest = null; t.step = 0; t.complete = true; }
  }

  function completeCurrent(finished, chapters, { skip = false } = {}) {
    const cur = current();
    if (!cur) return;
    const t = T();
    const wasEarly = !!t.early[cur.s.id];
    t.done[cur.s.id] = skip ? 's' : 1;
    delete t.early[cur.s.id];
    const paid = skip ? null : grant(cur.s.reward, cur.s.id);
    finished.push({ ...cur, reward: paid, early: wasEarly, skipped: skip });
    events.emit('quest:step', { quest: cur.ch.id, step: cur.s.id });
    advanceFrom(cur, chapters);
  }

  let evaluating = false;
  function evaluate(reason = 'tick') {
    if (!active() || evaluating) return false;
    evaluating = true;
    const finished = [], chapters = [];
    try {
      for (let guard = 0; guard < 64; guard++) {
        const cur = current();
        if (!cur || !isDone(cur.s)) break;
        completeCurrent(finished, chapters);
      }
    } finally { evaluating = false; }
    if (!finished.length) return false;
    save();
    try { hooks.onAdvance?.({ finished, chapters, next: current(), reason, cascade: finished.length > 1 }); } catch (err) { console.error('[tutorial] onAdvance', err); }
    return true;
  }

  // ------------------------------------------------------------------ events → steps
  const byEvent = new Map();
  for (const [, info] of STEP_INDEX) for (const name of Object.keys(info.s.on || {})) {
    if (!byEvent.has(name)) byEvent.set(name, []);
    byEvent.get(name).push(info);
  }
  function onEvent(name, payload) {
    const t = T();
    if (t.skipped || t.complete) return;
    const cur = current();
    const curCi = cur ? cur.ci : 0, curSi = cur ? cur.si : 0;
    let hitCurrent = false, changed = false;
    for (const info of byEvent.get(name) || []) {
      if (t.done[info.s.id]) continue;
      const pred = info.s.on[name];
      let ok = false;
      try { ok = pred === true ? true : !!pred(payload || {}, ctx); } catch { ok = false; }
      if (!ok) continue;
      const isCur = cur && info.ci === curCi && info.si === curSi;
      const future = !cur || info.ci > curCi || (info.ci === curCi && info.si > curSi);
      if (isCur) { t.early[info.s.id] = 1; hitCurrent = true; changed = true; }
      else if (future && info.s.early !== false) { if (!t.early[info.s.id]) { t.early[info.s.id] = 1; changed = true; } }
    }
    if (changed) save();
    if (hitCurrent && started) evaluate(name);
  }
  for (const name of byEvent.keys()) events.on(name, (p) => onEvent(name, p));
  events.on('day:end', () => { T().seen.dayEnd = 1; save(); });

  // ------------------------------------------------------------------ lifecycle
  function begin() {
    started = true;
    const t = T();
    if (t.skipped || t.complete) return;
    if (t.quest == null) {
      // first chapter not finished yet
      const first = CHAPTERS.find((c) => !t.done[`ch:${c.id}`]);
      if (!first) { t.complete = true; save(); return; }
      t.quest = first.id; t.step = first.steps.findIndex((s) => !t.done[s.id]); if (t.step < 0) t.step = 0;
      save();
      events.emit('quest:started', { quest: first.id, step: first.steps[t.step].id });
    }
  }

  function skipStep() {
    if (!active()) return false;
    const finished = [], chapters = [];
    completeCurrent(finished, chapters, { skip: true });
    save();
    try { hooks.onAdvance?.({ finished, chapters, next: current(), reason: 'skip', cascade: false }); } catch (err) { console.error(err); }
    evaluate('skip');
    return true;
  }
  function skipAll() {
    const t = T();
    t.skipped = true;
    save();
    hooks.onSkip?.();
  }
  /** Start the tour again from chapter 1. Steps you already did tick off again (no second reward). */
  function restart() {
    const t = T();
    t.skipped = false; t.complete = false; t.done = {}; t.early = {};
    t.quest = CHAPTERS[0].id; t.step = 0;
    save();
    events.emit('quest:started', { quest: t.quest, step: CHAPTERS[0].steps[0].id });
    hooks.onRestart?.();
    evaluate('restart');
  }
  /** Turn a skipped tutorial back on where it left off. */
  function resume() {
    const t = T();
    if (!t.skipped) return;
    t.skipped = false;
    if (t.quest == null && !t.complete) begin();
    save();
    evaluate('resume');
  }

  return {
    chapters: CHAPTERS,
    state: T,
    get started() { return started; },
    begin, active, current, status, stepStatus, progress, hint, target, route, rawTarget, isDone, evaluate,
    skipStep, skipAll, restart, resume, grant,
  };
}
