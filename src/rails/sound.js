// BEDROCK VAULT — rails: small synthesized sounds (clickety-clack, creak, rolling rumble, bell). OWNER: rails agent.
// Uses the game's AudioContext (ctx.audio.context, created on the first gesture) with its own gentle bus scaled by
// the volume setting. Everything is cheap: a few short buffer sources per clack, one looping rumble while riding.

export function createRailSound(ctx) {
  let ac = null, bus = null, noiseBuf = null, brownBuf = null;
  let rumble = null; // { src, gain, lp }
  const vol = () => { const v = Number(ctx.state.settings?.volume); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8; };

  function ensure() {
    const a = ctx.audio?.context;
    if (!a || a.state !== 'running') return false;
    if (ac === a) return true;
    ac = a;
    bus = ac.createGain(); bus.gain.value = vol() * 0.7;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    bus.connect(comp); comp.connect(ac.destination);
    const sr = ac.sampleRate;
    noiseBuf = ac.createBuffer(1, sr, sr);
    { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    brownBuf = ac.createBuffer(1, sr * 2, sr);
    { const d = brownBuf.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } }
    return true;
  }
  ctx.events.on('settings:changed', () => { if (bus) bus.gain.setTargetAtTime(vol() * 0.7, ac.currentTime, 0.05); });

  function out(gain, pan) {
    const g = ac.createGain(); g.gain.value = gain;
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.9, Math.min(0.9, pan)); g.connect(p); p.connect(bus); setTimeout(() => { try { p.disconnect(); } catch { /* gone */ } }, 1500); }
    else g.connect(bus);
    setTimeout(() => { try { g.disconnect(); } catch { /* gone */ } }, 1500);
    return g;
  }
  function burst(t, dur, f, q, gain, dest, type = 'bandpass') {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
    const g = ac.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.8, dur + 0.02);
    s.onended = () => { try { s.disconnect(); b.disconnect(); g.disconnect(); } catch { /* gone */ } };
  }
  function thump(t, f, dur, gain, dest) {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch { /* gone */ } };
  }

  return {
    /** One wheel-over-joint "clack" (call twice, a bogie apart, for the classic clickety-clack). */
    clack(gain = 1, pan = 0) {
      if (!ensure() || gain < 0.02) return;
      const t = ac.currentTime + 0.005, d = out(gain, pan);
      burst(t, 0.035, 2400 + Math.random() * 900, 3, 0.22, d);
      burst(t, 0.06, 700, 1.2, 0.18, d);
      thump(t, 150 + Math.random() * 20, 0.08, 0.28, d);
    },
    /** Wooden-iron creak (curves). */
    creak(gain = 1) {
      if (!ensure() || gain < 0.02) return;
      const t = ac.currentTime + 0.01, d = out(gain * 0.5, 0);
      const o = ac.createOscillator(); o.type = 'sawtooth';
      const f = 210 + Math.random() * 90;
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (0.8 + Math.random() * 0.5), t + 0.4);
      const tr = ac.createOscillator(); tr.frequency.value = 26 + Math.random() * 10; const tg = ac.createGain(); tg.gain.value = f * 0.06; tr.connect(tg); tg.connect(o.frequency);
      const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 900; b.Q.value = 2.5;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(b); b.connect(g); g.connect(d);
      o.start(t); tr.start(t); o.stop(t + 0.5); tr.stop(t + 0.5);
      o.onended = () => { try { o.disconnect(); tr.disconnect(); tg.disconnect(); b.disconnect(); g.disconnect(); } catch { /* gone */ } };
    },
    /** A cosy two-tone bell (arrivals, cart departures). */
    bell(gain = 1, pan = 0) {
      if (!ensure() || gain < 0.02) return;
      const t = ac.currentTime + 0.01, d = out(gain, pan);
      for (const [f, dt] of [[1318.5, 0], [987.8, 0.16]]) {
        for (const [r, gg] of [[1, 0.12], [2.76, 0.035], [5.4, 0.012]]) {
          const o = ac.createOscillator(); o.frequency.value = f * r;
          const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t + dt); g.gain.linearRampToValueAtTime(gg, t + dt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 1.1 / r);
          o.connect(g); g.connect(d); o.start(t + dt); o.stop(t + dt + 1.2);
          o.onended = () => { try { o.disconnect(); g.disconnect(); } catch { /* gone */ } };
        }
      }
    },
    /** Soft "thunk" when a tile lands (on top of the game's clunk). */
    tick(gain = 1) {
      if (!ensure()) return;
      const t = ac.currentTime + 0.005, d = out(gain, 0);
      burst(t, 0.05, 1800, 2, 0.12, d);
      thump(t, 110, 0.12, 0.3, d);
    },
    /** Continuous rolling rumble while riding: speed01 0..1 (0 stops it). */
    rumble(speed01) {
      if (!ensure()) return;
      if (!rumble && speed01 > 0.01) {
        const src = ac.createBufferSource(); src.buffer = brownBuf; src.loop = true;
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
        const gain = ac.createGain(); gain.gain.value = 0;
        src.connect(lp); lp.connect(gain); gain.connect(bus); src.start();
        rumble = { src, gain, lp };
      }
      if (!rumble) return;
      const t = ac.currentTime;
      rumble.gain.gain.setTargetAtTime(Math.min(1, speed01) * 0.55, t, 0.15);
      rumble.lp.frequency.setTargetAtTime(180 + speed01 * 500, t, 0.2);
      if (speed01 <= 0.01) {
        const r = rumble; rumble = null;
        setTimeout(() => { try { r.src.stop(); r.src.disconnect(); r.lp.disconnect(); r.gain.disconnect(); } catch { /* gone */ } }, 900);
      }
    },
  };
}
