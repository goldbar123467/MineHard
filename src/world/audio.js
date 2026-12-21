// BEDROCK VAULT — synthesized audio (WebAudio, no files). OWNER: agent 5.
// Purely event-driven. Graph: voices → sfx bus ┬→ master → compressor → limiter → speakers
//                                              ├→ cave reverb (generated impulse) ┘
//                                              └→ slap echo (delay + lowpass feedback) ┘
// Rock hits get HEAVIER as the layer's hp → 0: lower pitch, more sub-bass, longer tail, rumble, more reverb.
// Continuous loops (drill grind, laser hum, forge roar, cave drone) fade with activity / distance.
// The context resumes on game:start (and any first gesture); master volume = state.settings.volume.
//
//   ctx.audio.drip(position?)   water drip plink (the cavern calls this when a visual drip lands)
//   ctx.audio.play(name, opts)  'swing' | 'hit' | 'weak' | 'crit' | 'vein' | 'break' | 'chest' | 'flip' | 'equip' |
//                               'anvil' | 'coins' | 'clunk' | 'step' | 'rise' | 'fanfare' | 'ui'   (debug/other modules)
//                               'rarityBreak' { rarity }  (the rock module, when a rare / epic / legendary rock splits)

import * as THREE from 'three';
import { LAYOUT, CARDS, layerDef } from '../core/data.js';
import { createMusic } from './music.js';

export function create(ctx) {
  const { state } = ctx;
  let ac = null, master, sfx, revIn, echoIn, amb, analyser = null;
  let noiseBuf = null, brownBuf = null;
  let music = null, musicVol = null;
  const musicLevel = () => { const v = Number(state.settings?.music); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.6; };
  let voices = 0;
  const MAX_VOICES = 90;
  const loops = {};
  const rand = (a, b) => a + Math.random() * (b - a);
  const vol = () => { const v = Number(state.settings?.volume); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8; };

  function ensure() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC({ latencyHint: 'interactive' }); } catch { try { ac = new AC(); } catch { return false; } }
    master = ac.createGain(); master.gain.value = vol() * 0.9;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -2.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    master.connect(comp); comp.connect(lim); lim.connect(ac.destination);
    analyser = ac.createAnalyser(); analyser.fftSize = 2048; lim.connect(analyser);
    sfx = ac.createGain(); sfx.gain.value = 1; sfx.connect(master);
    amb = ac.createGain(); amb.gain.value = 1; amb.connect(master);
    // buffers
    const sr = ac.sampleRate;
    noiseBuf = ac.createBuffer(1, sr * 2, sr);
    { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    brownBuf = ac.createBuffer(1, sr * 4, sr);
    { const d = brownBuf.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } }
    // cave reverb: stereo decaying noise, darker tail
    const len = Math.floor(sr * 3.2);
    const ir = ac.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.pow(1 - i / len, 2.2) * Math.exp(-t * 1.6);
        lp += 0.35 * ((Math.random() * 2 - 1) - lp);
        d[i] = (i < sr * 0.012 ? 0 : 1) * lp * env * (t < 0.08 ? 0.6 + Math.random() * 0.6 : 1);
      }
    }
    const conv = ac.createConvolver(); conv.buffer = ir;
    revIn = ac.createGain(); revIn.gain.value = 1;
    const revOut = ac.createGain(); revOut.gain.value = 0.55;
    const revHP = ac.createBiquadFilter(); revHP.type = 'highpass'; revHP.frequency.value = 90;
    revIn.connect(revHP); revHP.connect(conv); conv.connect(revOut); revOut.connect(master);
    // slap echo off the far wall
    echoIn = ac.createGain(); echoIn.gain.value = 1;
    const dl = ac.createDelay(1.5); dl.delayTime.value = 0.29;
    const fb = ac.createGain(); fb.gain.value = 0.3;
    const elp = ac.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 1900;
    const eOut = ac.createGain(); eOut.gain.value = 0.32;
    echoIn.connect(dl); dl.connect(elp); elp.connect(fb); fb.connect(dl); elp.connect(eOut); eOut.connect(master);
    // cozy background music: its own volume, shares the cave reverb
    musicVol = ac.createGain(); musicVol.gain.value = musicLevel() * 0.9; musicVol.connect(master);
    music = createMusic(ac, musicVol, revIn);
    setMusicMood(state.rock?.tier ?? 1, state.rock?.layer ?? 0);
    buildLoops();
    return true;
  }
  const running = () => ac && ac.state === 'running';
  function resume() { if (!ensure()) return; if (ac.state !== 'running') ac.resume?.().catch?.(() => {}); }

  // ------------------------------------------------------------------------------------------ primitives
  /** A channel into the sfx bus with optional pan and reverb/echo sends. Returns the input node. */
  function chan({ gain = 1, pan = 0, rev = 0.15, echo = 0, dest = null, life = 3 } = {}) {
    const g = ac.createGain(); g.gain.value = gain;
    let tail = g;
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); tail = p; }
    tail.connect(dest || sfx);
    if (rev > 0) { const s = ac.createGain(); s.gain.value = rev; tail.connect(s); s.connect(revIn); }
    if (echo > 0) { const s = ac.createGain(); s.gain.value = echo; tail.connect(s); s.connect(echoIn); }
    setTimeout(() => { try { g.disconnect(); tail.disconnect(); } catch { /* gone */ } }, (life + 0.5) * 1000);
    return g;
  }
  function track(src, dur) { voices++; src.onended = () => { voices--; try { src.disconnect(); } catch { /* gone */ } }; void dur; }
  function envGain(t0, a, peak, d, dest, curve = 'exp') {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    else g.gain.linearRampToValueAtTime(0.0001, t0 + a + d);
    g.connect(dest);
    return g;
  }
  /** Filtered noise burst. filters: [{ type, f, f2?, q }] */
  function noise(t0, dur, { gain = 0.3, a = 0.002, filters = [], dest, brown = false, rate = 1 } = {}) {
    if (voices > MAX_VOICES) return;
    const src = ac.createBufferSource(); src.buffer = brown ? brownBuf : noiseBuf; src.playbackRate.value = rate;
    let node = src;
    for (const f of filters) {
      const b = ac.createBiquadFilter(); b.type = f.type; b.Q.value = f.q ?? 0.8;
      b.frequency.setValueAtTime(f.f, t0);
      if (f.f2) b.frequency.exponentialRampToValueAtTime(Math.max(20, f.f2), t0 + dur);
      node.connect(b); node = b;
    }
    node.connect(envGain(t0, a, gain, Math.max(0.005, dur - a), dest));
    const off = Math.random() * ((brown ? 4 : 2) - dur - 0.1);
    src.start(t0, Math.max(0, off), dur + 0.05);
    track(src, dur);
  }
  /** Oscillator with pitch glide. */
  function tone(t0, dur, { type = 'sine', f = 440, f2 = null, gain = 0.2, a = 0.004, dest, detune = 0, curve = 'exp', lp = null } = {}) {
    if (voices > MAX_VOICES) return;
    const o = ac.createOscillator(); o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(10, f2), t0 + dur);
    let node = o;
    if (lp) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; o.connect(b); node = b; }
    node.connect(envGain(t0, a, gain, Math.max(0.005, dur - a), dest, curve));
    o.start(t0); o.stop(t0 + dur + 0.05);
    track(o, dur);
  }
  /** Bell / metal: inharmonic partials with individual decays. */
  function bell(t0, f0, { ratios = [1, 2.76, 5.4, 8.93], gains = [1, 0.5, 0.25, 0.12], decay = 1.2, gain = 0.15, dest, type = 'sine' } = {}) {
    ratios.forEach((r, i) => tone(t0, decay * (1 - i * 0.12), { type, f: f0 * r, gain: gain * (gains[i] ?? 0.1), a: 0.002, dest }));
  }

  // spatial helper: pan + distance attenuation relative to the camera
  const camRight = new THREE.Vector3(), tmp = new THREE.Vector3();
  function spatial(pos, falloff = 0.12) {
    if (!pos) return { pan: 0, gain: 1 };
    const cam = ctx.camera;
    tmp.copy(pos).sub(cam.position);
    const d = tmp.length();
    camRight.set(1, 0, 0).applyQuaternion(cam.quaternion);
    const pan = d > 0.01 ? THREE.MathUtils.clamp(tmp.normalize().dot(camRight) * 0.85, -0.85, 0.85) : 0;
    return { pan, gain: 1 / (1 + d * falloff), d };
  }

  // ------------------------------------------------------------------------------------------ sounds
  const S = {};
  S.swing = ({ index = 0 } = {}) => {
    const t = ac.currentTime, p = rand(0.9, 1.1);
    const c = chan({ gain: 0.9, pan: 0.15, rev: 0.06 });
    noise(t, 0.24, { gain: 0.16, a: 0.06, filters: [{ type: 'bandpass', f: 500 * p, f2: 2600 * p, q: 1.6 }], dest: c });
    noise(t + 0.02, 0.18, { gain: 0.1, a: 0.04, filters: [{ type: 'lowpass', f: 380 }], dest: c });
    void index;
  };

  // inspect (V): grip creak as it comes up, an airy flip at 1.45 s with a bright metal ring, a soft catch at 2.05 s
  S.inspect = () => {
    const t = ac.currentTime;
    const c = chan({ gain: 0.7, pan: 0.1, rev: 0.12 });
    noise(t + 0.05, 0.22, { gain: 0.05, a: 0.05, filters: [{ type: 'bandpass', f: 380, f2: 260, q: 4 }], dest: c });
    noise(t + 1.45, 0.5, { gain: 0.07, a: 0.12, filters: [{ type: 'bandpass', f: 700, f2: 2200, q: 1.4 }], dest: c });
    bell(t + 1.5, 1180 * rand(0.97, 1.03), { ratios: [1, 2.4, 4.1], gains: [1, 0.4, 0.18], decay: 0.9, gain: 0.035, dest: c });
    noise(t + 2.05, 0.06, { gain: 0.1, filters: [{ type: 'lowpass', f: 520 }], dest: c });
    tone(t + 2.05, 0.08, { f: 210, f2: 120, gain: 0.08, dest: c });
  };
  // percussive maintenance: a bright iron clang + the machine's thump (tuned) / a dull knock (still on cooldown)
  S.clang = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.1);
    const c = chan({ gain: 0.9 * sp.gain, pan: sp.pan, rev: 0.22, echo: 0.12 });
    const f0 = 330 * rand(0.95, 1.05);
    noise(t, 0.03, { gain: 0.35, filters: [{ type: 'highpass', f: 1800 }], dest: c });
    bell(t, f0, { ratios: [1, 2.42, 3.98, 5.6], gains: [1, 0.6, 0.35, 0.2], decay: 1.1, gain: 0.14, dest: c });
    tone(t, 0.16, { f: 120, f2: 60, gain: 0.45, dest: c });
    tone(t + 0.12, 0.5, { type: 'sawtooth', f: 90, f2: 140, gain: 0.05, lp: 600, dest: c }); // the motor revving up
  };
  S.clonk = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.1);
    const c = chan({ gain: 0.7 * sp.gain, pan: sp.pan, rev: 0.1 });
    noise(t, 0.05, { gain: 0.25, filters: [{ type: 'bandpass', f: 700, q: 1.2 }], dest: c });
    tone(t, 0.12, { f: 160, f2: 90, gain: 0.35, dest: c });
    bell(t, 260 * rand(0.95, 1.05), { ratios: [1, 2.7], gains: [1, 0.3], decay: 0.25, gain: 0.05, dest: c });
  };
  // Biscuit: a soft purr (rumbling noise, amplitude-modulated ~24 Hz) and a little meow (two-formant sweep)
  S.purr = ({ pos, long = false } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.25), dur = long ? 3.2 : 1.8;
    const c = chan({ gain: 0.8 * sp.gain, pan: sp.pan, rev: 0.05 });
    const am = ac.createGain(); am.gain.value = 0.5; am.connect(c);
    const lfo = ac.createOscillator(); lfo.frequency.value = 24; const lg = ac.createGain(); lg.gain.value = 0.45;
    lfo.connect(lg); lg.connect(am.gain); lfo.start(t); lfo.stop(t + dur + 0.1); track(lfo, dur);
    noise(t, dur, { gain: 0.5, a: 0.25, brown: true, filters: [{ type: 'lowpass', f: 210 }, { type: 'highpass', f: 45 }], dest: am });
    setTimeout(() => { try { am.disconnect(); lg.disconnect(); } catch { /* gone */ } }, (dur + 1) * 1000);
  };
  S.catBell = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.35);
    const c = chan({ gain: 0.5 * sp.gain, pan: sp.pan, rev: 0.08 });
    bell(t, 2650 * rand(0.97, 1.03), { ratios: [1, 1.52, 2.4], gains: [1, 0.5, 0.25], decay: 0.35, gain: 0.025, dest: c });
  };
  S.meow = ({ pos, startled = false } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.2), p = rand(0.92, 1.1) * (startled ? 1.25 : 1);
    const c = chan({ gain: 0.55 * sp.gain, pan: sp.pan, rev: 0.12 });
    const d = startled ? 0.22 : 0.48;
    tone(t, d, { type: 'sawtooth', f: 520 * p, f2: 760 * p, gain: 0.05, a: 0.03, lp: 1800, dest: c });
    tone(t + d * 0.45, d * 0.7, { type: 'sawtooth', f: 760 * p, f2: 480 * p, gain: 0.045, a: 0.02, lp: 1500, dest: c });
    tone(t, d * 1.1, { type: 'triangle', f: 1040 * p, f2: 1380 * p, gain: 0.02, a: 0.03, dest: c });
  };
  // Undertown townsfolk: the lamplighter's wick catching (a soft brass tick + a breathy whoomph of flame) and the
  // kids' giggle (quick bouncing two-formant chirps)
  S.clink = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.25);
    const c = chan({ gain: 0.6 * sp.gain, pan: sp.pan, rev: 0.15 });
    bell(t, 1960 * rand(0.97, 1.03), { ratios: [1, 2.3], gains: [1, 0.3], decay: 0.3, gain: 0.03, dest: c });
    noise(t + 0.05, 0.4, { gain: 0.06, a: 0.06, filters: [{ type: 'bandpass', f: 600, f2: 1400, q: 0.8 }], dest: c });
  };
  S.giggle = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.2), p = rand(0.95, 1.12);
    const c = chan({ gain: 0.5 * sp.gain, pan: sp.pan, rev: 0.12 });
    for (let i = 0; i < 4; i++) {
      const tt = t + i * 0.11 + rand(0, 0.02), f = (620 - i * 25) * p;
      tone(tt, 0.08, { type: 'sawtooth', f: f * 1.1, f2: f * 0.85, gain: 0.03, a: 0.01, lp: 2200, dest: c });
      tone(tt, 0.08, { type: 'triangle', f: f * 2.1, f2: f * 1.8, gain: 0.014, a: 0.01, dest: c });
    }
  };
  // Glimmer Pond: the cast (rod whoosh + line zipping off the reel), the bobber's plop, nibbles, the bite's splash,
  // the reel's ratchet, a snapped line, and a landed fish (splash + a happy little chime)
  S.cast = () => {
    const t = ac.currentTime;
    const c = chan({ gain: 0.7, pan: 0.15, rev: 0.06 });
    noise(t + 0.18, 0.28, { gain: 0.14, a: 0.05, filters: [{ type: 'bandpass', f: 600, f2: 2400, q: 1.4 }], dest: c });
    noise(t + 0.3, 0.55, { gain: 0.05, a: 0.02, filters: [{ type: 'bandpass', f: 3800, f2: 2600, q: 6 }], dest: c });
  };
  S.plop = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.12);
    const c = chan({ gain: 0.8 * sp.gain, pan: sp.pan, rev: 0.25 });
    tone(t, 0.12, { type: 'sine', f: 260, f2: 820, gain: 0.12, a: 0.002, dest: c });
    noise(t, 0.18, { gain: 0.08, filters: [{ type: 'bandpass', f: 1400, q: 1.2 }], dest: c });
  };
  S.nibble = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.12);
    const c = chan({ gain: 0.5 * sp.gain, pan: sp.pan, rev: 0.2 });
    tone(t, 0.06, { type: 'sine', f: 420, f2: 900, gain: 0.05, a: 0.002, dest: c });
  };
  S.bite = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.1);
    const c = chan({ gain: 1.0 * sp.gain, pan: sp.pan, rev: 0.3 });
    tone(t, 0.16, { type: 'sine', f: 180, f2: 640, gain: 0.18, a: 0.002, dest: c });
    noise(t, 0.4, { gain: 0.16, a: 0.005, filters: [{ type: 'bandpass', f: 1100, f2: 500, q: 0.9 }], dest: c });
  };
  S.reelTick = () => {
    const t = ac.currentTime;
    const c = chan({ gain: 0.35, pan: 0.2, rev: 0.02 });
    noise(t, 0.018, { gain: 0.12, filters: [{ type: 'bandpass', f: 3200 * rand(0.92, 1.08), q: 3 }], dest: c });
  };
  S.snap = () => {
    const t = ac.currentTime;
    const c = chan({ gain: 0.8, pan: 0.1, rev: 0.15 });
    tone(t, 0.35, { type: 'triangle', f: 1300, f2: 300, gain: 0.08, a: 0.001, dest: c });
    noise(t, 0.05, { gain: 0.2, filters: [{ type: 'highpass', f: 2500 }], dest: c });
  };
  S.catchFish = () => {
    const t = ac.currentTime;
    const c = chan({ gain: 0.8, pan: 0, rev: 0.25 });
    noise(t, 0.5, { gain: 0.14, a: 0.005, filters: [{ type: 'bandpass', f: 900, f2: 400, q: 0.8 }], dest: c });
    [784, 988, 1175].forEach((f, i) => bell(t + 0.12 + i * 0.09, f, { ratios: [1, 2.0], gains: [1, 0.3], decay: 0.6, gain: 0.05, dest: c }));
  };
  // Blast Rig: a deep thump + rumbling crack + falling grit (smaller for the Chain Charge echo)
  S.boom = ({ pos, small = false } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.07), k = small ? 0.55 : 1;
    const c = chan({ gain: 1.0 * sp.gain * k, pan: sp.pan, rev: 0.35, echo: 0.3 });
    tone(t, 0.9 * k, { f: 70, f2: 28, gain: 0.95, a: 0.003, dest: c });
    noise(t, 0.08, { gain: 0.45, filters: [{ type: 'lowpass', f: 2200 }], dest: c });
    noise(t, 1.4 * k, { gain: 0.6, a: 0.01, brown: true, filters: [{ type: 'lowpass', f: 900, f2: 120, q: 0.6 }], dest: c });
    noise(t + 0.25, 1.2 * k, { gain: 0.08, a: 0.2, filters: [{ type: 'highpass', f: 2600 }], dest: c });
  };
  // rich seam: a glassy two-note chime when it opens, a bright cascade when you strike it
  S.seam = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.06);
    const c = chan({ gain: 0.8 * sp.gain, pan: sp.pan, rev: 0.35, echo: 0.25 });
    bell(t, 1320, { ratios: [1, 2.01, 3.0], gains: [1, 0.4, 0.2], decay: 1.3, gain: 0.07, dest: c });
    bell(t + 0.16, 1760, { ratios: [1, 2.01], gains: [1, 0.35], decay: 1.5, gain: 0.06, dest: c });
  };
  S.seamStruck = ({ pos } = {}) => {
    const t = ac.currentTime, sp = spatial(pos, 0.06);
    const c = chan({ gain: 0.9 * sp.gain, pan: sp.pan, rev: 0.3, echo: 0.2 });
    [1046, 1318, 1568, 2093].forEach((f, i) => bell(t + i * 0.07, f, { ratios: [1, 2.0, 3.01], gains: [1, 0.35, 0.18], decay: 1.1, gain: 0.07, dest: c }));
    noise(t, 0.5, { gain: 0.08, a: 0.01, filters: [{ type: 'highpass', f: 4000 }], dest: c });
  };
  // idle twirl: a quick whoosh round the hand and a leathery catch
  S.twirl = () => {
    const t = ac.currentTime, p = rand(0.92, 1.08);
    const c = chan({ gain: 0.55, pan: 0.2, rev: 0.08 });
    noise(t + 0.04, 0.32, { gain: 0.07, a: 0.1, filters: [{ type: 'bandpass', f: 600 * p, f2: 1900 * p, q: 1.5 }], dest: c });
    noise(t + 0.38, 0.05, { gain: 0.09, filters: [{ type: 'lowpass', f: 480 }], dest: c });
  };

  S.hit = ({ hpFrac = 1, layer = 0, source = 'player', weak = false, crit = false } = {}) => {
    const t = ac.currentTime;
    const h = THREE.MathUtils.clamp(1 - hpFrac, 0, 1);
    const echo = source === 'echo';
    const pm = (1 - 0.42 * h) * (1 - 0.06 * layer) * rand(0.94, 1.06) * (echo ? 1.08 : 1);
    let dest = sfx;
    if (echo) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(sfx); dest = lp; setTimeout(() => lp.disconnect(), 3500); }
    const c = chan({ gain: echo ? 0.55 : 1, rev: 0.14 + 0.38 * h + (echo ? 0.3 : 0), echo: echo ? 0.5 : 0.1 + 0.15 * h, dest, life: 3 });
    // crack transient
    noise(t, 0.03 + 0.03 * h, { gain: 0.2 * (1 - 0.35 * h) * (crit ? 1.5 : 1), filters: [{ type: 'bandpass', f: 1300 * pm, q: 0.7 }, { type: 'lowpass', f: 2600 }], dest: c });
    // stone body
    noise(t, 0.12 + 0.22 * h, { gain: 0.5, filters: [{ type: 'bandpass', f: 760 * pm, f2: 380 * pm, q: 1.3 }], dest: c });
    // low thump → heavier with damage
    tone(t, 0.14 + 0.3 * h, { f: 150 * pm, f2: 46 * pm, gain: 0.5 + 0.45 * h, dest: c });
    if (h > 0.25) tone(t, 0.3 + 0.8 * h, { f: 62 * pm, f2: 30, gain: 0.55 * h, a: 0.01, dest: c });
    // rumble tail
    if (h > 0.35) noise(t + 0.02, 0.5 + 1.3 * h, { gain: 0.3 * h * h, a: 0.04, brown: true, filters: [{ type: 'lowpass', f: 160 + 80 * h, q: 0.6 }], dest: c });
    // cozy: a soft wooden 'tok' tuned to the music's current chord, so mining plays along with the soundtrack
    if (!echo && music) {
      const f = music.chordTone(source === 'machine' ? 0 : 1);
      tone(t, 0.45, { f, gain: 0.07, a: 0.003, dest: c });
      tone(t, 0.18, { f: f * 3.99, gain: 0.012, a: 0.002, dest: c });
    }
    // stone ticks / debris patter
    const ticks = 1 + Math.round(Math.random() * 2 + h * 2);
    for (let i = 0; i < ticks; i++) {
      const tt = t + rand(0.02, 0.14 + 0.35 * h);
      noise(tt, rand(0.004, 0.012), { gain: rand(0.03, 0.07) * (1 - 0.3 * h), filters: [{ type: 'bandpass', f: rand(1200, 2800) * (1 - 0.25 * h), q: 2.5 }], dest: c });
    }
    // crystal core: glassy shimmer on every hit
    if (layer === 3) bell(t + 0.005, rand(1500, 1900), { ratios: [1, 1.51, 2.24, 3.1], gains: [0.5, 0.35, 0.25, 0.15], decay: 0.55, gain: 0.08, dest: c });
    if (crit) { tone(t, 0.09, { type: 'square', f: 1100, f2: 120, gain: 0.08, dest: c, lp: 3000 }); noise(t, 0.02, { gain: 0.5, filters: [{ type: 'highpass', f: 3500 }], dest: c }); }
    if (weak) S.weak();
  };

  S.weak = () => {
    const t = ac.currentTime;
    const c = chan({ gain: 0.9, rev: 0.4, echo: 0.35 });
    const f0 = rand(1720, 1800);
    bell(t, f0, { ratios: [1, 2.01, 2.76, 4.07, 5.4], gains: [1, 0.45, 0.35, 0.2, 0.1], decay: 1.1, gain: 0.16, dest: c });
    bell(t + 0.11, f0 * 1.5, { ratios: [1, 2.76], gains: [1, 0.3], decay: 0.7, gain: 0.08, dest: c });
  };

  S.vein = ({ layer = 0 } = {}) => {
    const t = ac.currentTime;
    const c = chan({ gain: 1, rev: 0.45, echo: 0.2, life: 4 });
    for (let i = 0; i < 16; i++) {
      const tt = t + Math.pow(i / 16, 1.6) * 0.5;
      noise(tt, rand(0.008, 0.03), { gain: rand(0.12, 0.3), filters: [{ type: 'bandpass', f: rand(1200, 4200), q: 1.8 }], dest: c });
    }
    tone(t, 0.7, { type: 'sawtooth', f: 74, f2: 42, gain: 0.22, lp: 280, dest: c });
    tone(t, 0.5, { f: 120, f2: 40, gain: 0.6, dest: c });
    noise(t, 0.9, { gain: 0.25, brown: true, filters: [{ type: 'lowpass', f: 220 }], dest: c });
    const f = [440, 392, 349, 523][layer % 4];
    bell(t + 0.05, f * 2, { ratios: [1, 1.5, 2, 3.01], gains: [0.7, 0.4, 0.3, 0.15], decay: 1.4, gain: 0.09, dest: c });
  };

  S.break = ({ layer = 0 } = {}) => {
    const t = ac.currentTime;
    const c = chan({ gain: 1, rev: 0.6, echo: 0.25, life: 6 });
    tone(t, 2.0, { f: 78, f2: 26, gain: 0.95, a: 0.005, dest: c });
    tone(t, 1.2, { f: 160, f2: 50, gain: 0.4, dest: c });
    noise(t, 1.4, { gain: 0.65, filters: [{ type: 'lowpass', f: 1400, f2: 180, q: 0.5 }], dest: c });
    noise(t, 0.06, { gain: 0.25, filters: [{ type: 'bandpass', f: 1200, q: 0.6 }], dest: c });
    noise(t + 0.05, 3.2, { gain: 0.5, a: 0.1, brown: true, filters: [{ type: 'lowpass', f: 140, q: 0.7 }], dest: c });
    for (let i = 0; i < 30; i++) {
      const tt = t + 0.05 + Math.pow(Math.random(), 1.8) * 2.4;
      const big = Math.random() < 0.3;
      noise(tt, big ? rand(0.04, 0.09) : rand(0.006, 0.03), { gain: big ? rand(0.1, 0.2) : rand(0.03, 0.08), filters: [{ type: 'bandpass', f: big ? rand(250, 900) : rand(1000, 2600), q: 1.4 }], dest: c });
    }
    // reward swell: a soft major chord blooming out of the rumble
    if (music) [0, 4, 7, 11, 14].forEach((s, i) => tone(t + 0.35 + i * 0.09, 3.2, { type: 'triangle', f: music.chordTone(1) * Math.pow(2, s / 12) / 2, gain: 0.035, a: 0.6, lp: 1600, dest: c }));
    if (layer === 3) {
      for (let i = 0; i < 14; i++) bell(t + 0.05 + i * 0.045 + Math.random() * 0.04, rand(1200, 3800), { ratios: [1, 2.76], gains: [1, 0.4], decay: rand(0.6, 1.4), gain: 0.06, dest: c });
    }
  };

  S.chest = () => {
    const t = ac.currentTime;
    const c = chan({ gain: 1, rev: 0.3 });
    // latch + creak
    noise(t, 0.05, { gain: 0.3, filters: [{ type: 'lowpass', f: 900 }], dest: c });
    if (voices < MAX_VOICES) {
      const o = ac.createOscillator(); o.type = 'sawtooth';
      const lfo = ac.createOscillator(); lfo.frequency.value = 11; const lg = ac.createGain(); lg.gain.value = 22;
      lfo.connect(lg); lg.connect(o.frequency);
      o.frequency.setValueAtTime(120, t + 0.05); o.frequency.linearRampToValueAtTime(85, t + 0.75);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 5;
      o.connect(bp); bp.connect(envGain(t + 0.05, 0.08, 0.1, 0.7, c, 'lin'));
      o.start(t + 0.05); o.stop(t + 0.9); lfo.start(t + 0.05); lfo.stop(t + 0.9);
      track(o, 0.9); track(lfo, 0.9);
    }
    // chime arpeggio
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(t + 0.38 + i * 0.085, f, { ratios: [1, 2, 3.01], gains: [1, 0.3, 0.12], decay: 1.4, gain: 0.11, dest: c }));
    for (let i = 0; i < 8; i++) tone(t + 0.6 + i * 0.05, 0.25, { f: rand(3000, 5200), gain: 0.025, dest: c });
  };

  S.flip = ({ index = 0, rarity = 'common' } = {}) => {
    const t = ac.currentTime, p = 1 + index * 0.09;
    const c = chan({ gain: 1, pan: (index - 1) * 0.4, rev: 0.15 });
    noise(t, 0.16, { gain: 0.16, a: 0.03, filters: [{ type: 'bandpass', f: 900 * p, f2: 4200 * p, q: 1.2 }], dest: c });
    noise(t + 0.14, 0.012, { gain: 0.12, filters: [{ type: 'highpass', f: 2500 }], dest: c });
    const r = { rare: [784, 988], epic: [784, 988, 1175], legendary: [784, 988, 1175, 1568] }[rarity];
    if (r) r.forEach((f, i) => bell(t + 0.16 + i * 0.07, f * 2, { ratios: [1, 2.01], gains: [1, 0.3], decay: 0.9, gain: rarity === 'legendary' ? 0.1 : 0.07, dest: c }));
  };

  S.equip = ({ up = true } = {}) => {
    const t = ac.currentTime;
    const c = chan({ gain: 1, rev: 0.08 });
    tone(t, 0.03, { type: 'square', f: up ? 1700 : 1200, gain: 0.05, lp: 4000, dest: c });
    tone(t + 0.045, 0.03, { type: 'square', f: up ? 2300 : 900, gain: 0.05, lp: 4000, dest: c });
    noise(t, 0.04, { gain: 0.15, filters: [{ type: 'bandpass', f: 600, q: 2 }], dest: c });
  };

  S.anvil = ({ level = 2, pos = null } = {}) => {
    const t = ac.currentTime;
    const sp = spatial(pos, 0.05);
    const c = chan({ gain: Math.max(0.55, sp.gain), pan: sp.pan, rev: 0.4, echo: 0.25, life: 4 });
    const f0 = 540 * rand(0.98, 1.02);
    noise(t, 0.02, { gain: 0.5, filters: [{ type: 'highpass', f: 3000 }], dest: c });
    bell(t, f0, { ratios: [1, 2.32, 3.86, 5.1, 6.7, 8.3], gains: [1, 0.7, 0.5, 0.35, 0.25, 0.15], decay: 1.8, gain: 0.16, dest: c, type: 'sine' });
    bell(t + 0.2, f0, { ratios: [1, 2.32, 3.86], gains: [1, 0.6, 0.4], decay: 1.0, gain: 0.08, dest: c });
    // shimmer
    const top = 1200 + level * 300;
    for (let i = 0; i < 9; i++) tone(t + 0.3 + i * 0.055, 0.5, { f: top * Math.pow(1.122, i), gain: 0.04, dest: c });
  };

  let lastCoin = 0;
  S.coins = ({ n = 6, pos = null } = {}) => {
    const now = performance.now(); if (now - lastCoin < 90) return; lastCoin = now;
    const t = ac.currentTime;
    const sp = spatial(pos, 0.04);
    const c = chan({ gain: Math.max(0.6, sp.gain), pan: sp.pan, rev: 0.2 });
    for (let i = 0; i < n; i++) {
      const tt = t + rand(0, 0.26), f = rand(2300, 4200);
      tone(tt, rand(0.12, 0.28), { f, gain: rand(0.04, 0.08), dest: c });
      tone(tt, rand(0.08, 0.16), { f: f * 2.7, gain: 0.025, dest: c });
    }
  };
  S.spend = () => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.15 });
    tone(t, 0.18, { type: 'triangle', f: 1400, gain: 0.06, dest: c }); tone(t + 0.07, 0.22, { type: 'triangle', f: 1050, gain: 0.06, dest: c });
    noise(t, 0.05, { gain: 0.1, filters: [{ type: 'bandpass', f: 2500, q: 2 }], dest: c });
  };

  S.clunk = ({ pos = null, steam = false } = {}) => {
    const t = ac.currentTime;
    const sp = spatial(pos, 0.06);
    const c = chan({ gain: Math.max(0.5, sp.gain), pan: sp.pan, rev: 0.3 });
    tone(t, 0.3, { f: 95, f2: 45, gain: 0.6, dest: c });
    noise(t, 0.1, { gain: 0.4, filters: [{ type: 'lowpass', f: 600 }], dest: c });
    bell(t + 0.01, 320, { ratios: [1, 2.7, 4.2], gains: [1, 0.5, 0.3], decay: 0.5, gain: 0.12, dest: c });
    if (steam) noise(t + 0.15, 0.6, { gain: 0.12, a: 0.03, filters: [{ type: 'highpass', f: 2800 }], dest: c });
  };
  S.upgradeMachine = ({ pos = null } = {}) => {
    const t = ac.currentTime; const sp = spatial(pos, 0.05);
    const c = chan({ gain: Math.max(0.55, sp.gain), pan: sp.pan, rev: 0.25 });
    for (let i = 0; i < 6; i++) noise(t + i * 0.05, 0.012, { gain: 0.18, filters: [{ type: 'bandpass', f: 2200, q: 3 }], dest: c });
    tone(t + 0.25, 0.45, { type: 'sawtooth', f: 180, f2: 720, gain: 0.06, lp: 2000, dest: c });
    bell(t + 0.62, 880, { ratios: [1, 2, 3], gains: [1, 0.4, 0.2], decay: 0.8, gain: 0.08, dest: c });
  };

  S.piston = ({ pos = null } = {}) => {
    const t = ac.currentTime;
    const sp = spatial(pos, 0.09);
    const c = chan({ gain: sp.gain * 0.9, pan: sp.pan, rev: 0.3, echo: 0.12 });
    tone(t, 0.32, { f: 110, f2: 40, gain: 0.55, dest: c });
    noise(t, 0.08, { gain: 0.35, filters: [{ type: 'bandpass', f: 900, q: 1.2 }], dest: c });
    bell(t, 220, { ratios: [1, 2.4, 3.9], gains: [1, 0.4, 0.2], decay: 0.35, gain: 0.08, dest: c });
    noise(t + 0.03, 0.45, { gain: 0.11, a: 0.02, filters: [{ type: 'highpass', f: 3200 }], dest: c });
    for (let i = 0; i < 3; i++) noise(t + rand(0.03, 0.2), 0.008, { gain: 0.08, filters: [{ type: 'bandpass', f: rand(2500, 4500), q: 2 }], dest: c });
  };

  S.step = ({ sprint = false } = {}) => {
    const t = ac.currentTime;
    stepSide = -stepSide;
    const c = chan({ gain: sprint ? 1.2 : 0.9, pan: stepSide * 0.12, rev: 0.05 });
    noise(t, 0.05, { gain: 0.12, filters: [{ type: 'lowpass', f: 260 }], dest: c });
    const n = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) noise(t + rand(0, 0.07), rand(0.006, 0.02), { gain: rand(0.03, 0.08), filters: [{ type: 'bandpass', f: rand(1400, 4800), q: 1.5 }], dest: c });
  };
  let stepSide = 1;

  S.rise = ({ layer = 0 } = {}) => {
    const t = ac.currentTime;
    const c = chan({ gain: 1, rev: 0.45, life: 5 });
    noise(t, 2.6, { gain: 0.55, a: 0.4, brown: true, filters: [{ type: 'lowpass', f: 90, f2: 220, q: 0.8 }], dest: c });
    noise(t, 2.2, { gain: 0.12, a: 0.3, filters: [{ type: 'bandpass', f: 350, f2: 180, q: 2 }], dest: c });
    tone(t, 2.4, { f: 42, f2: 55, gain: 0.35, a: 0.5, dest: c });
    for (let i = 0; i < 18; i++) noise(t + rand(0.2, 2.2), rand(0.01, 0.03), { gain: rand(0.04, 0.1), filters: [{ type: 'bandpass', f: rand(800, 3000), q: 1.5 }], dest: c });
    const chord = [[220, 277, 330], [196, 247, 294], [174.6, 220, 262], [233, 294, 349, 466]][layer % 4];
    chord.forEach((f, i) => tone(t + 1.9 + i * 0.06, 1.6, { type: 'triangle', f: f * 2, gain: 0.04, a: 0.15, dest: c }));
  };

  S.fanfare = () => {
    const t = ac.currentTime;
    const c = chan({ gain: 1, rev: 0.4, echo: 0.15, life: 6 });
    const seq = [[0, [261.6, 329.6, 392]], [0.42, [349.2, 440, 523.3]], [0.84, [392, 493.9, 587.3]], [1.26, [523.3, 659.3, 784, 1046.5]]];
    for (const [dt, notes] of seq) {
      const len = dt > 1 ? 1.8 : 0.5;
      for (const f of notes) for (const det of [-7, 7]) {
        if (voices > MAX_VOICES) break;
        const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(500, t + dt); lp.frequency.linearRampToValueAtTime(3200, t + dt + 0.06); lp.frequency.exponentialRampToValueAtTime(1200, t + dt + len);
        o.connect(lp); lp.connect(envGain(t + dt, 0.03, 0.035, len, c));
        o.start(t + dt); o.stop(t + dt + len + 0.1); track(o, len);
      }
      tone(t + dt, 0.5, { f: 90, f2: 55, gain: 0.4, dest: c });
      noise(t + dt, 0.2, { gain: 0.15, filters: [{ type: 'lowpass', f: 400 }], dest: c });
    }
    for (let i = 0; i < 16; i++) tone(t + 1.3 + i * 0.06, 0.6, { f: 1046.5 * Math.pow(2, (i % 8) / 8 + Math.floor(i / 8)), gain: 0.03, dest: c });
  };

  // rarer rock splitting: a sting on top of 'break' — rare: a bright chime run · epic: + a shimmering swell ·
  // legendary: a rising fanfare arpeggio over a filtered pad with a cascade of tinkles
  S.rarityBreak = ({ rarity = 'rare' } = {}) => {
    const tier = { rare: 1, epic: 2, legendary: 3 }[rarity] || 0;
    if (!tier) return;
    const t = ac.currentTime;
    const c = chan({ gain: 1, rev: 0.5, echo: 0.22, life: 5 });
    const root = [0, 659.3, 587.3, 523.3][tier];
    const steps = [[0, 4, 7, 12], [0, 4, 7, 11, 14], [0, 4, 7, 12, 16, 19]][tier - 1];
    steps.forEach((s, i) => bell(t + 0.06 + i * (0.075 - tier * 0.008), root * Math.pow(2, s / 12), { ratios: [1, 2.01, 3.02], gains: [1, 0.35, 0.12], decay: 1.1 + tier * 0.25, gain: 0.07 + 0.015 * tier, dest: c }));
    // airy whoosh up
    noise(t, 0.55, { gain: 0.08 + 0.03 * tier, a: 0.25, filters: [{ type: 'bandpass', f: 900, f2: 7000, q: 1.1 }], dest: c });
    if (tier >= 2) {
      // shimmering swell: detuned triangles that open up
      [0, 7, 12].forEach((s) => [-9, 9].forEach((det) => tone(t + 0.05, 1.8 + tier * 0.4, { type: 'triangle', f: root / 2 * Math.pow(2, s / 12), detune: det, gain: 0.03, a: 0.35, lp: 2400, dest: c })));
      tone(t, 0.9, { f: 110, f2: 55, gain: 0.35, dest: c });
    }
    if (tier >= 3) {
      // fanfare pad (filtered saws) + a cascade of high tinkles
      [0, 4, 7, 12].forEach((s) => {
        if (voices > MAX_VOICES) return;
        const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = root / 2 * Math.pow(2, s / 12);
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(400, t + 0.3); lp.frequency.linearRampToValueAtTime(2800, t + 0.9); lp.frequency.exponentialRampToValueAtTime(900, t + 2.6);
        o.connect(lp); lp.connect(envGain(t + 0.3, 0.25, 0.03, 2.3, c));
        o.start(t + 0.3); o.stop(t + 2.8); track(o, 2.5);
      });
      for (let i = 0; i < 18; i++) tone(t + 0.45 + i * 0.07 + Math.random() * 0.03, 0.5, { f: rand(2200, 5200), gain: 0.02, dest: c });
    }
  };

  S.ui = ({ open = true } = {}) => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.05 });
    tone(t, 0.07, { f: open ? 620 : 900, f2: open ? 920 : 600, gain: 0.04, dest: c });
  };
  S.miss = () => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.1 });
    noise(t, 0.06, { gain: 0.09, filters: [{ type: 'bandpass', f: 1200, q: 1 }], dest: c });
  };
  S.focus = () => { const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.03 }); tone(t, 0.03, { f: 2400, gain: 0.012, dest: c }); };

  // ---- The Deep (monster rounds), gems, tunnels
  S.slash = ({ heavy = false, pos = null } = {}) => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.12 });
    const p = heavy ? 0.6 : rand(0.9, 1.15);
    noise(t, heavy ? 0.34 : 0.2, { gain: heavy ? 0.3 : 0.24, a: 0.03, filters: [{ type: 'bandpass', f: 900 * p, f2: 3600 * p, q: 1.4 }], dest: c });
    if (!heavy) tone(t + 0.05, 0.25, { type: 'triangle', f: 2600 * p, f2: 2400 * p, gain: 0.012, dest: c });
    void pos;
  };
  S.monsterHit = ({ pos = null, big = false } = {}) => {
    const t = ac.currentTime; const sp = spatial(pos, 0.08); const c = chan({ gain: sp.gain, pan: sp.pan, rev: 0.15 });
    tone(t, 0.18, { f: big ? 120 : 190, f2: big ? 55 : 80, gain: 0.5, dest: c });
    noise(t, 0.09, { gain: 0.35, filters: [{ type: 'bandpass', f: big ? 600 : 1100, q: 0.9 }, { type: 'lowpass', f: 2400 }], dest: c });
    noise(t, 0.012, { gain: 0.2, filters: [{ type: 'highpass', f: 2500 }], dest: c });
  };
  S.monsterDie = ({ pos = null, big = false } = {}) => {
    const t = ac.currentTime; const sp = spatial(pos, 0.07); const c = chan({ gain: sp.gain, pan: sp.pan, rev: 0.35, life: 4 });
    tone(t, 0.7, { type: 'sawtooth', f: big ? 150 : 260, f2: big ? 45 : 70, gain: 0.07, lp: 900, dest: c });
    noise(t + 0.05, big ? 1.0 : 0.6, { gain: 0.3, brown: true, filters: [{ type: 'lowpass', f: 500, f2: 120 }], dest: c });
    for (let i = 0; i < (big ? 7 : 4); i++) noise(t + 0.15 + rand(0, 0.5), rand(0.01, 0.03), { gain: rand(0.05, 0.12), filters: [{ type: 'bandpass', f: rand(900, 2600), q: 1.5 }], dest: c });
  };
  S.growl = ({ pos = null, kind = 'crawler' } = {}) => {
    const t = ac.currentTime; const sp = spatial(pos, 0.1); if (sp.gain < 0.1) return;
    const c = chan({ gain: sp.gain, pan: sp.pan, rev: 0.3 });
    const f = kind === 'brute' ? 70 : kind === 'wraith' ? 420 : 160;
    if (kind === 'wraith') { tone(t, 0.6, { type: 'sine', f, f2: f * 0.7, gain: 0.05, a: 0.15, dest: c }); tone(t, 0.6, { type: 'sine', f: f * 1.5, f2: f * 1.02, gain: 0.03, a: 0.2, dest: c }); return; }
    tone(t, 0.45, { type: 'sawtooth', f, f2: f * 1.3, gain: 0.06, a: 0.08, lp: 700, dest: c });
    noise(t, 0.45, { gain: 0.14, a: 0.08, brown: true, filters: [{ type: 'bandpass', f: f * 3, q: 2 }], dest: c });
  };
  S.hurt = () => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.05 });
    tone(t, 0.25, { f: 110, f2: 50, gain: 0.55, dest: c });
    noise(t, 0.16, { gain: 0.3, filters: [{ type: 'lowpass', f: 700 }], dest: c });
  };
  S.roundStart = ({ round = 1 } = {}) => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.7, echo: 0.25, life: 6 });
    tone(t, 2.6, { f: 55, f2: 52, gain: 0.5, a: 0.02, dest: c });
    bell(t, 98, { ratios: [1, 2.4, 3.9, 5.2], gains: [1, 0.5, 0.3, 0.15], decay: 2.6, gain: 0.12, dest: c });
    if (round % 5 === 0) bell(t + 0.4, 147, { ratios: [1, 2.4, 3.9], gains: [1, 0.4, 0.2], decay: 2, gain: 0.08, dest: c });
  };
  S.roundClear = () => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.5 });
    [523, 659, 784, 1047].forEach((f, i) => bell(t + i * 0.11, f, { ratios: [1, 2, 3], gains: [1, 0.3, 0.12], decay: 1.1, gain: 0.07, dest: c }));
  };
  S.death = () => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.8, life: 6 });
    tone(t, 2.4, { f: 196, f2: 49, gain: 0.12, type: 'triangle', dest: c });
    tone(t, 2.8, { f: 65, f2: 30, gain: 0.5, dest: c });
    noise(t, 2.5, { gain: 0.3, a: 0.3, brown: true, filters: [{ type: 'lowpass', f: 200 }], dest: c });
  };
  S.polishDone = ({ pos = null } = {}) => {
    const t = ac.currentTime; const sp = spatial(pos, 0.05); const c = chan({ gain: Math.max(0.5, sp.gain), pan: sp.pan, rev: 0.5 });
    [1319, 1568, 2093].forEach((f, i) => bell(t + i * 0.08, f, { ratios: [1, 2.01, 3.2], gains: [1, 0.3, 0.15], decay: 1.4, gain: 0.05, dest: c }));
  };
  S.polishStart = ({ pos = null } = {}) => {
    const t = ac.currentTime; const sp = spatial(pos, 0.08); const c = chan({ gain: sp.gain, pan: sp.pan, rev: 0.2 });
    tone(t, 0.6, { type: 'sawtooth', f: 180, f2: 620, gain: 0.04, lp: 1500, dest: c });
    noise(t + 0.1, 0.5, { gain: 0.08, filters: [{ type: 'bandpass', f: 3000, q: 1.5 }], dest: c });
  };
  S.travel = () => {
    const t = ac.currentTime; const c = chan({ gain: 1, rev: 0.6, echo: 0.3, life: 4 });
    noise(t, 0.9, { gain: 0.16, a: 0.25, filters: [{ type: 'bandpass', f: 300, f2: 900, q: 0.8 }], dest: c });
  };

  function drip(pos) {
    if (!running()) return;
    const t = ac.currentTime;
    const sp = spatial(pos, 0.08);
    if (sp.gain < 0.08) return;
    const c = chan({ gain: sp.gain, pan: sp.pan, rev: 0.7, echo: 0.3 });
    const f = rand(1100, 2300);
    tone(t, 0.12, { f, f2: f * 0.55, gain: 0.07, a: 0.001, dest: c });
    tone(t + 0.03, 0.08, { f: f * 1.5, f2: f * 0.9, gain: 0.025, dest: c });
  }

  function play(name, opts) { if (!running() || !S[name]) return; try { S[name](opts || {}); } catch (e) { if (!play.warned) { play.warned = true; console.warn('[audio]', name, e); } } }

  // ------------------------------------------------------------------------------------------ loops
  function loopNoise(brown) { const s = ac.createBufferSource(); s.buffer = brown ? brownBuf : noiseBuf; s.loop = true; s.start(); return s; }
  function buildLoops() {
    // cave drone + air
    {
      const g = ac.createGain(); g.gain.value = 0; g.connect(amb);
      const air = loopNoise(true); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.Q.value = 0.5;
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.05; const lg = ac.createGain(); lg.gain.value = 70; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      air.connect(lp); lp.connect(g);
      const o1 = ac.createOscillator(); o1.frequency.value = 55; const o2 = ac.createOscillator(); o2.frequency.value = 82.6; o2.detune.value = 6;
      const og = ac.createGain(); og.gain.value = 0.05; o1.connect(og); o2.connect(og); og.connect(g); o1.start(); o2.start();
      const wind = loopNoise(false); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 4;
      const lfo2 = ac.createOscillator(); lfo2.frequency.value = 0.031; const lg2 = ac.createGain(); lg2.gain.value = 300; lfo2.connect(lg2); lg2.connect(bp.frequency); lfo2.start();
      const wg = ac.createGain(); wg.gain.value = 0.012; wind.connect(bp); bp.connect(wg); wg.connect(g);
      loops.drone = { g, level: 0.14 };
    }
    // forge roar (distance-based)
    {
      const g = ac.createGain(); g.gain.value = 0; g.connect(sfx);
      const n = loopNoise(true); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 260; bp.Q.value = 0.7;
      n.connect(bp); bp.connect(g);
      loops.forge = { g, pan: null };
      if (ac.createStereoPanner) { const p = ac.createStereoPanner(); g.disconnect(); g.connect(p); p.connect(sfx); loops.forge.pan = p; }
    }
    // the falls: the mine's waterfall (hiss over a body of water) / The Deep's lava (a slow, low rumble) — see vistas.js
    {
      const g = ac.createGain(); g.gain.value = 0;
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      if (pan) { g.connect(pan); pan.connect(amb); } else g.connect(amb);
      const body = loopNoise(true); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; body.connect(lp); lp.connect(g);
      const hiss = loopNoise(false); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 0.5;
      const hg = ac.createGain(); hg.gain.value = 0.1; hiss.connect(bp); bp.connect(hg); hg.connect(g);
      loops.falls = { g, pan, lp, hg };
    }
    // drill grind
    {
      const g = ac.createGain(); g.gain.value = 0;
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      if (pan) { g.connect(pan); pan.connect(sfx); } else g.connect(sfx);
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 58;
      const o2 = ac.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 116.7;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 800; bp.Q.value = 1.4;
      const lfo = ac.createOscillator(); lfo.frequency.value = 13; const lg = ac.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(bp.frequency);
      const og = ac.createGain(); og.gain.value = 0.35;
      o.connect(bp); o2.connect(bp); bp.connect(og); og.connect(g);
      const n = loopNoise(false); const nb = ac.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 2600; nb.Q.value = 1.2;
      const am = ac.createGain(); am.gain.value = 0.25; const amL = ac.createOscillator(); amL.frequency.value = 23; const amG = ac.createGain(); amG.gain.value = 0.2; amL.connect(amG); amG.connect(am.gain);
      n.connect(nb); nb.connect(am); am.connect(g);
      for (const x of [o, o2, lfo, amL]) x.start();
      loops.drill = { g, pan, osc: [o, o2], last: -10, pos: null };
    }
    // laser hum
    {
      const g = ac.createGain(); g.gain.value = 0;
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      if (pan) { g.connect(pan); pan.connect(sfx); } else g.connect(sfx);
      const o = ac.createOscillator(); o.frequency.value = 180;
      const o2 = ac.createOscillator(); o2.frequency.value = 360.7;
      const o3 = ac.createOscillator(); o3.type = 'sawtooth'; o3.frequency.value = 90;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      const trem = ac.createGain(); trem.gain.value = 0.7; const tl = ac.createOscillator(); tl.frequency.value = 31; const tg = ac.createGain(); tg.gain.value = 0.25; tl.connect(tg); tg.connect(trem.gain);
      const og = ac.createGain(); og.gain.value = 0.22;
      o.connect(og); o2.connect(og); o3.connect(lp); lp.connect(og); og.connect(trem); trem.connect(g);
      const n = loopNoise(false); const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5500; const ng = ac.createGain(); ng.gain.value = 0.18;
      n.connect(hp); hp.connect(ng); ng.connect(g);
      for (const x of [o, o2, o3, tl]) x.start();
      loops.laser = { g, pan, last: -10, pos: null };
    }
  }

  // ------------------------------------------------------------------------------------------ events
  const on = (name, fn) => ctx.events.on(name, (p) => { try { fn(p || {}); } catch (e) { if (!on.warned) { on.warned = true; console.warn('[audio] handler', name, e); } } });
  on('game:start', () => { resume(); music?.start(); });
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { if (ac && ac.state !== 'running') ac.resume?.().catch?.(() => {}); }, { passive: true });
  on('settings:changed', () => { if (master) master.gain.setTargetAtTime(vol() * 0.9, ac.currentTime, 0.05); if (musicVol) musicVol.gain.setTargetAtTime(musicLevel() * 0.9, ac.currentTime, 0.2); });
  on('player:swing', (e) => play('swing', { index: e.swingIndex }));
  on('player:inspect', () => play('inspect'));
  on('player:fidget', () => play('twirl'));
  on('rock:hit', (e) => {
    if (e.source === 'machine') return; // machines have their own voices
    if (e.source === 'vein') return;   // vein shatter plays the vein crack
    play('hit', { hpFrac: e.hpFrac ?? 1, layer: e.layerIndex ?? 0, source: e.source, weak: e.weak, crit: e.crit });
  });
  on('rock:miss', () => play('miss'));
  on('rock:vein', (e) => play('vein', { layer: e.layerIndex ?? 0 }));
  on('rock:break', (e) => play('break', { layer: e.layerIndex ?? 0 }));
  on('chest:open', () => play('chest'));
  on('card:flip', (e) => { let rarity = 'common'; try { rarity = CARDS[e.card?.id]?.rarity || 'common'; } catch { /* default */ } play('flip', { index: e.index ?? 0, rarity }); });
  on('card:equipped', () => play('equip', { up: true }));
  on('card:unequipped', () => play('equip', { up: false }));
  on('card:upgraded', (e) => play('anvil', { level: e.level ?? 2, pos: ctx.world?.anchors?.anvil }));
  on('card:sold', () => play('coins', { n: 8, pos: ctx.world?.anchors?.counterCoins }));
  on('gold:changed', (e) => { if (e.delta > 0) play('coins', { n: Math.min(10, 4 + Math.floor(Math.log2(e.delta + 1))) }); else if (e.delta < 0) play('spend'); });
  const padPos = (m) => { const p = LAYOUT.pads[m?.pad]; return p ? new THREE.Vector3(p.x, 1, p.z) : null; };
  on('machine:placed', (e) => play('clunk', { pos: padPos(e.machine), steam: e.machine?.type === 'piston' }));
  // one sound per level-up of a TYPE (every machine of it pops, but they share one clank)
  on('machine:leveled', (e) => { const m = state.machines.find((x) => x.type === e.type); play(e.tierUp || e.mastery ? 'fanfare' : 'upgradeMachine', { pos: m ? padPos(m) : undefined }); });
  on('machine:strike', (e) => {
    const type = e.machine?.type;
    if (type === 'piston') play('piston', { pos: e.point || padPos(e.machine) });
    else if (type === 'drill' || type === 'laser') {
      const L = loops[type]; if (!L) return;
      L.last = performance.now();
      const p = e.point || padPos(e.machine);
      // track the nearest active machine of this type for pan / distance
      if (p && (!L.pos || L.posT < performance.now() - 300 || (ctx.camera && p.distanceTo(ctx.camera.position) < L.pos.distanceTo(ctx.camera.position)))) { L.pos = p.clone(); L.posT = performance.now(); }
      if (type === 'drill' && Math.random() < 0.25) { const t = ac?.currentTime; if (running()) { const sp = spatial(p, 0.1); const c = chan({ gain: sp.gain, pan: sp.pan, rev: 0.1 }); noise(t, 0.03, { gain: 0.12, filters: [{ type: 'bandpass', f: rand(600, 1400), q: 2 }], dest: c }); } }
    }
  });
  on('machine:idle', (e) => { const L = loops[e.machine?.type]; if (L && e.idle) L.last = -10; });
  on('player:step', (e) => play('step', { sprint: !!e.sprint }));
  on('rock:layerStart', (e) => {
    if ((ctx.zones?.current ?? 'mine') !== 'mine') return; // the rock is far away: no mood change, no rumble
    setMusicMood(e.tier ?? state.rock?.tier ?? 1, e.layerIndex ?? 0); if (!e.fromLoad) play('rise', { layer: e.layerIndex ?? 0 });
  });
  // every room has its own music colour; The Deep gets a minor key and a soft drum pulse
  const ZONE_MOOD = { arena: { root: 50, bright: 0, crystal: false, dark: true }, factory: { root: 57, bright: 0.4, crystal: false, dark: false }, market: { root: 60, bright: 1, crystal: true, dark: false } };
  on('zone:leave', () => play('travel'));
  on('zone:enter', (e) => {
    if (!music) return;
    if (ZONE_MOOD[e.id]) music.setMood(ZONE_MOOD[e.id]);
    else { music.setMood({ dark: false }); setMusicMood(state.rock?.tier ?? 1, state.rock?.layer ?? 0); }
  });
  on('arena:round', (e) => play('roundStart', { round: e.round ?? 1 }));
  on('arena:cleared', () => play('roundClear'));
  on('arena:hurt', () => play('hurt'));
  on('arena:death', () => play('death'));
  const bayPos = (bay) => { try { const a = ctx.rooms?.anchor?.('factory', `bay${bay}`); return a ? new THREE.Vector3(a.x, 1, a.z) : null; } catch { return null; } };
  // polishing finishes anywhere: near the bay it rings in place, elsewhere it is a soft chime
  on('polish:done', (e) => play('polishDone', { pos: ctx.zones?.current === 'factory' ? bayPos(e.bay) : null }));
  on('polish:started', (e) => play('polishStart', { pos: bayPos(e.bay) }));
  on('tier:complete', () => setTimeout(() => play('fanfare'), 900));
  on('ui:panelOpen', () => play('ui', { open: true }));
  on('ui:panelClose', () => play('ui', { open: false }));
  let lastFocus = null;
  on('interact:focus', (e) => { if (e.id && e.id !== lastFocus) play('focus'); lastFocus = e.id ?? null; });

  // ------------------------------------------------------------------------------------------ update (loops, ambience)
  let nextDrip = 3, nextRumble = 25, crackle = 0;
  const fallsPos = new THREE.Vector3(-14.5, 1.5, 0);
  const forgePos = new THREE.Vector3(LAYOUT.forge.x, 0.8, LAYOUT.forge.z);
  // each rock type gives the music its own key + colour; crystal cores add music-box sparkle
  const TYPE_ROOT = { copper_shale: 57, iron_slate: 55, tin_basalt: 52, cobalt_granite: 54, emerald_basalt: 59, frost_shale: 61,
    ruby_magma: 53, void_granite: 56, gold_lode: 60, amethyst_core: 58, sapphire_core: 54, ruby_core: 56, sunstone_core: 60 };
  function setMusicMood(tier, layer) {
    if (!music) return;
    try {
      const L = layerDef(tier, layer);
      music.setMood({ root: TYPE_ROOT[L.typeKey] ?? 57, bright: L.rockRarity === 'common' ? 0 : L.rockRarity === 'rare' ? 0.4 : 1, crystal: L.style === 'crystal' });
    } catch { /* optional */ }
  }

  function update(dt) {
    music?.update(dt);
    if (!running()) return;
    const t = ac.currentTime;
    const now = performance.now();
    loops.drone.g.gain.setTargetAtTime(loops.drone.level, t, 1.5);
    // forge roar + crackles by distance
    const fs = spatial(ctx.world?.anchors?.forgeMouth || forgePos, 0.35);
    loops.forge.g.gain.setTargetAtTime(0.12 * fs.gain, t, 0.3);
    loops.forge.pan?.pan.setTargetAtTime(fs.pan, t, 0.2);
    crackle -= dt;
    if (crackle <= 0) {
      crackle = rand(0.06, 0.3);
      if (fs.gain > 0.15) { const c = chan({ gain: fs.gain, pan: fs.pan, rev: 0.1 }); noise(t, rand(0.004, 0.015), { gain: rand(0.05, 0.16), filters: [{ type: 'bandpass', f: rand(1500, 5000), q: 1.2 }], dest: c }); }
    }
    {
      const zone = ctx.zones?.current ?? 'mine', F = loops.falls, lava = zone === 'arena';
      const on = (zone === 'mine' || lava) && !!ctx.vistas?.ready?.(zone);
      const sp = spatial(fallsPos, 0.3);
      F.g.gain.setTargetAtTime(!on ? 0 : lava ? 0.16 : 0.42 * sp.gain, t, 0.5);
      F.pan?.pan.setTargetAtTime(lava ? 0 : sp.pan, t, 0.2);
      F.lp.frequency.setTargetAtTime(lava ? 130 : 620, t, 0.5);
      F.hg.gain.setTargetAtTime(lava ? 0 : 0.1, t, 0.5);
    }
    for (const k of ['drill', 'laser']) {
      const L = loops[k];
      const activeNow = now - L.last < 600;
      const sp = spatial(L.pos, 0.12);
      L.g.gain.setTargetAtTime(activeNow ? (k === 'drill' ? 0.45 : 0.32) * Math.max(0.25, sp.gain * 1.4) : 0, t, activeNow ? 0.08 : 0.35);
      L.pan?.pan.setTargetAtTime(sp.pan, t, 0.2);
      if (k === 'drill') for (const o of L.osc) o.detune.setTargetAtTime(activeNow ? 0 : -900, t, 0.4);
    }
    // random ambience
    nextDrip -= dt;
    if (nextDrip <= 0) {
      nextDrip = rand(4, 11); const a = Math.random() * 6.28;
      const inMine = (ctx.zones?.current ?? 'mine') === 'mine', cp = ctx.camera.position, r = inMine ? 14 : rand(4, 9);
      drip(new THREE.Vector3((inMine ? 0 : cp.x) + Math.cos(a) * r, inMine ? 6 : 4.5, (inMine ? 0 : cp.z) + Math.sin(a) * r));
    }
    nextRumble -= dt;
    if (nextRumble <= 0) {
      nextRumble = rand(28, 55);
      const c = chan({ gain: 1, pan: rand(-0.6, 0.6), rev: 0.6, life: 5 });
      noise(t, 3.2, { gain: 0.22, a: 1.2, brown: true, filters: [{ type: 'lowpass', f: 95 }], dest: c });
      for (let i = 0; i < 6; i++) noise(t + rand(1, 2.8), rand(0.006, 0.02), { gain: rand(0.015, 0.04), filters: [{ type: 'bandpass', f: rand(1500, 4000), q: 1.5 }], dest: c });
    }
  }

  /** Peak / RMS of the current output block (debug + tests). */
  function meter() {
    if (!analyser) return { peak: 0, rms: 0 };
    const buf = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(buf);
    let peak = 0, sum = 0; for (const v of buf) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
    return { peak, rms: Math.sqrt(sum / buf.length) };
  }

  return { update, drip, play, resume, meter, get context() { return ac; }, get music() { return music; } };
}
