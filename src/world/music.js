// BEDROCK VAULT — cozy generative background music (WebAudio, no files). OWNER: lead.
//
// Sparse, warm and slow: soft felt-piano notes over long pad chords, lots of reverb, and quiet gaps between
// pieces — the "calm sandbox" feel. Nothing is pre-recorded; every piece is composed on the fly from a few
// gentle progressions, so it never loops the same way twice.
//
//   const music = createMusic(ac, out, reverbSend)
//   music.start() / music.stop()          fade in / out
//   music.setMood({ root, bright, crystal })  per-layer colour: key, register, sparkle
//   music.chordTone(octave) → Hz          a note from the current chord (hits use it so mining sounds in tune)
//   music.update(dt)                      scheduler tick (called by the audio module)

const PROGRESSIONS = [
  // semitones from the key root; 7th / 9th voicings keep everything soft
  [[0, 4, 7, 11, 14], [5, 9, 12, 16, 19], [9, 12, 16, 19, 23], [7, 11, 14, 17, 21]], // Imaj9  IVmaj9  vi9  V9sus-ish
  [[5, 9, 12, 16, 19], [0, 4, 7, 11, 14], [2, 5, 9, 12, 16], [7, 11, 14, 19, 21]],   // IV  I  ii  V
  [[9, 12, 16, 19, 23], [5, 9, 12, 16, 19], [0, 4, 7, 11, 14], [7, 11, 14, 18, 21]],  // vi  IV  I  V
  [[0, 4, 7, 14, 16], [4, 7, 11, 14, 16], [5, 9, 12, 16, 19], [5, 8, 12, 15, 19]],   // I  iii  IV  iv (bittersweet)
];
const PENTA = [0, 2, 4, 7, 9]; // major pentatonic: no wrong notes over these chords
// The Deep: minor, a little tense but still soft (i  VI  iv  v / i  VII  VI  v)
const MINOR_PROGRESSIONS = [
  [[0, 3, 7, 10, 14], [-4, 0, 3, 7, 10], [5, 8, 12, 15, 19], [7, 10, 14, 17, 19]],
  [[0, 3, 7, 10, 14], [-2, 2, 5, 9, 12], [-4, 0, 3, 7, 10], [7, 10, 14, 15, 19]],
  [[0, 3, 7, 12, 14], [5, 8, 12, 15, 17], [0, 3, 7, 10, 14], [-5, -1, 2, 5, 7]],
];
const PENTA_MINOR = [0, 3, 5, 7, 10];

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rand = (a, b) => a + Math.random() * (b - a);

export function createMusic(ac, out, reverbSend) {
  const bus = ac.createGain();
  bus.gain.value = 0;
  // gentle tone shaping: a warm low-pass and a touch of chorus-like width via two short delays
  const warm = ac.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 2600; warm.Q.value = 0.4;
  bus.connect(warm);
  warm.connect(out);
  const send = ac.createGain(); send.gain.value = 0.85; warm.connect(send); send.connect(reverbSend);
  const dL = ac.createDelay(0.1); dL.delayTime.value = 0.019;
  const dG = ac.createGain(); dG.gain.value = 0.18;
  warm.connect(dL); dL.connect(dG); dG.connect(out);

  let playing = false;
  let mood = { root: 57, bright: 0, crystal: false, dark: false }; // A3-ish root: warm
  let piece = null;          // { prog, root, chordDur, bars, startAt }
  let nextPieceAt = 0;       // ac time
  let scheduledUntil = 0;
  let chordIdx = 0, chord = PROGRESSIONS[0][0];
  let lastMel = 3;

  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }

  /** Felt-piano-ish note: soft attack, a few sine partials, gentle decay. */
  function piano(t, midi, vel = 1) {
    const f = mtof(midi);
    const g = ac.createGain();
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400 + vel * 900; lp.Q.value = 0.3;
    g.connect(lp); lp.connect(bus);
    const dur = 3.2 + Math.random() * 1.6;
    env(g, t, 0.012, 0.055 * vel, 0.05, dur);
    for (const [r, k, det] of [[1, 1, 0], [2, 0.32, 3], [3, 0.1, -4], [4.02, 0.04, 0]]) {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * r; o.detune.value = det + rand(-3, 3);
      const og = ac.createGain(); og.gain.value = k;
      o.connect(og); og.connect(g);
      o.start(t); o.stop(t + dur + 0.3);
    }
    setTimeout(() => { try { g.disconnect(); lp.disconnect(); } catch { /* gone */ } }, (t - ac.currentTime + dur + 0.6) * 1000);
  }

  /** Warm pad chord: detuned triangles under a slow low-pass swell. */
  function pad(t, midis, dur) {
    const g = ac.createGain();
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(380, t); lp.frequency.linearRampToValueAtTime(900 + mood.bright * 500, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(420, t + dur + 2.5);
    g.connect(lp); lp.connect(bus);
    env(g, t, 2.4, 0.028, Math.max(0.2, dur - 2.4), 3.2);
    for (const m of midis) {
      for (const det of [-6, 6]) {
        const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m); o.detune.value = det;
        o.connect(g); o.start(t); o.stop(t + dur + 6);
      }
    }
    setTimeout(() => { try { g.disconnect(); lp.disconnect(); } catch { /* gone */ } }, (t - ac.currentTime + dur + 6.5) * 1000);
  }

  /** Soft sine bass at each chord change. */
  function bass(t, midi, dur) {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(midi);
    const g = ac.createGain(); g.connect(bus);
    env(g, t, 0.6, 0.06, dur * 0.4, dur * 0.6);
    o.connect(g); o.start(t); o.stop(t + dur + 0.5);
  }

  /** Soft low drum (The Deep): a felt-mallet tom, more heartbeat than war drum. */
  function drum(t, accent) {
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(accent ? 82 : 68, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    const g = ac.createGain(); g.connect(bus);
    env(g, t, 0.004, accent ? 0.16 : 0.09, 0.02, 0.35);
    o.connect(g); o.start(t); o.stop(t + 0.5);
  }

  /** High music-box sparkle (crystal layers). */
  function sparkle(t, midi) {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(midi);
    const g = ac.createGain(); g.connect(bus);
    env(g, t, 0.004, 0.022, 0.01, 1.8);
    o.connect(g); o.start(t); o.stop(t + 2);
  }

  function newPiece(t) {
    piece = {
      prog: pick(mood.dark ? MINOR_PROGRESSIONS : PROGRESSIONS),
      dark: !!mood.dark,
      root: mood.root + pick([0, 0, 2, -3, 5]),
      chordDur: rand(5.5, 7.2),
      cycles: 2 + Math.floor(Math.random() * 2),
      startAt: t,
    };
    chordIdx = 0;
  }

  /** Schedule one chord's worth of music starting at t. */
  function scheduleChord(t) {
    const p = piece;
    chord = p.prog[chordIdx % p.prog.length];
    const dur = p.chordDur;
    const root = p.root;
    pad(t, chord.slice(0, 4).map((s) => root + s), dur);
    bass(t, root + chord[0] - 12, dur);
    // melody: a few pentatonic notes on a slow eighth-note grid, random-walk contour, plenty of rests
    const step = 60 / 72 / 2; // 72 bpm eighths
    const slots = Math.floor(dur / step);
    const density = (p.dark ? 0.12 : 0.18) + 0.1 * Math.random();
    const scale = p.dark ? PENTA_MINOR : PENTA;
    if (p.dark) for (let b = 0; b < slots; b += 2) if (b % 8 === 0 || b % 8 === 3 * 2 || Math.random() < 0.12) drum(t + b * step, b % 8 === 0);
    for (let i = 1; i < slots - 1; i++) {
      if (Math.random() > density) continue;
      lastMel = Math.max(0, Math.min(9, lastMel + pick([-2, -1, -1, 1, 1, 2, 0])));
      const oct = Math.floor(lastMel / 5), deg = lastMel % 5;
      const midi = p.root + 12 + oct * 12 + scale[deg] + (mood.bright > 0.5 ? 12 : 0);
      piano(t + i * step + rand(-0.02, 0.03), midi, rand(0.55, 1));
      if (Math.random() < 0.15) piano(t + i * step + step * 0.5, midi + pick([-5, -3, 4, 7]), rand(0.35, 0.6));
    }
    if (mood.crystal) for (let i = 0; i < 3; i++) if (Math.random() < 0.6) sparkle(t + rand(0.5, dur - 0.5), p.root + 36 + pick(PENTA));
    chordIdx++;
    return dur;
  }

  function update() {
    if (!playing) return;
    const now = ac.currentTime;
    const horizon = now + 1.5;
    while (scheduledUntil < horizon) {
      if (!piece) {
        if (scheduledUntil < nextPieceAt) { scheduledUntil = Math.min(nextPieceAt, horizon + 0.01); continue; }
        newPiece(Math.max(scheduledUntil, now + 0.05));
        scheduledUntil = piece.startAt;
      }
      const total = piece.prog.length * piece.cycles;
      if (chordIdx >= total) {
        // the piece rests: a quiet gap, then a new piece (sparse, like a calm sandbox soundtrack)
        nextPieceAt = scheduledUntil + (piece.dark ? rand(3, 8) : rand(22, 55));
        piece = null;
        continue;
      }
      scheduledUntil += scheduleChord(scheduledUntil);
    }
  }

  return {
    start() {
      if (playing) return;
      playing = true;
      const t = ac.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(1, t + 6);
      nextPieceAt = t + 3; // a moment of cave ambience first
      scheduledUntil = t;
      piece = null;
    },
    stop() {
      playing = false;
      const t = ac.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(0, t + 2);
    },
    setMood(m) {
      const wasDark = !!mood.dark;
      mood = { ...mood, ...m };
      // switching into / out of The Deep: end the current piece and start the new mood soon
      if (playing && !!mood.dark !== wasDark) {
        const t = ac.currentTime;
        piece = null; nextPieceAt = t + 1.2; scheduledUntil = Math.max(t, Math.min(scheduledUntil, t + 1.2));
      }
    },
    chordTone(octave = 1) {
      const root = piece?.root ?? mood.root;
      const c = chord || [0, 4, 7];
      return mtof(root + 12 * octave + pick(PENTA.filter((p) => c.some((s) => (s - p) % 12 === 0)).concat([0, 7])));
    },
    update,
    get playing() { return playing; },
  };
}
