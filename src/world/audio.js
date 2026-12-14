// BEDROCK VAULT — synthesized audio (WebAudio, no files). OWNER: agent 5.
// Purely event-driven: listens to rock:hit (heavier as hpFrac → 0), rock:miss, rock:break, chest:open,
// card:upgraded, card:sold, gold:changed, machine:strike, player:step, etc. AudioContext resumes on game:start.

export function create(ctx) {
  let ac = null, master = null;
  function ensure() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = ctx.state.settings.volume;
    master.connect(ac.destination);
  }
  function thump(freq, dur, vol) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, ac.currentTime); o.frequency.exponentialRampToValueAtTime(freq * 0.4, ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(master); o.start(); o.stop(ac.currentTime + dur);
  }
  ctx.events.on('game:start', () => { ensure(); ac?.resume(); });
  ctx.events.on('settings:changed', () => { if (master) master.gain.value = ctx.state.settings.volume; });
  ctx.events.on('rock:hit', ({ hpFrac, source }) => thump(source === 'machine' ? 120 : 220 - (1 - hpFrac) * 150, 0.2 + (1 - hpFrac) * 0.25, 0.5));
  ctx.events.on('rock:break', () => thump(60, 1.2, 0.9));
  ctx.events.on('chest:open', () => thump(440, 0.5, 0.3));
  ctx.events.on('card:upgraded', () => thump(660, 0.4, 0.3));
  ctx.events.on('card:sold', () => thump(880, 0.2, 0.2));
  return {};
}
