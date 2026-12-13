// src/sound.js
// Sounds made in code with WebAudio, plus the drum pad's public-domain samples (sounds/), and
// silent until "Enable sound". Short sounds tied to events (the monitor's thunk, a card, keys, drums,
// the game); nothing plays at rest.
export function createSound() {
  let ctx = null, master = null, on = false, noiseBuf = null;
  // where the coded sounds go and how far they are tuned: hit() points these at a gain and panner
  let bus = null, pm = 1;
  const buffers = new Map();
  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.7;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    bus = master;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); };
  function noise(t, dur, { type = 'bandpass', f = 1000, q = 1, peak = 0.3, a = 0.002, out = bus, f2 = null } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(Math.min(f * pm, 20000), t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(Math.min(f2 * pm, 20000), t + dur);
    const g = ctx.createGain(); env(g, t, a, peak, dur);
    s.connect(fl).connect(g).connect(out); s.start(t); s.stop(t + a + dur + 0.05);
  }
  function tone(t, f, dur, { type = 'sine', peak = 0.2, a = 0.004, f2 = null, out = bus, detune = 0 } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f * pm, t); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(f2 * pm, t + dur);
    const g = ctx.createGain(); env(g, t, a, peak, dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + a + dur + 0.05);
  }
  const SOUNDS = {
    whoosh: (t) => noise(t, 0.7, { f: 300, f2: 2400, q: 0.8, peak: 0.12, a: 0.25 }),
    card: (t) => { noise(t, 0.08, { f: 3000, q: 0.7, peak: 0.08 }); tone(t, 880, 0.12, { peak: 0.04, type: 'triangle' }); },
    monitor: (t) => { tone(t, 55, 0.25, { peak: 0.25, f2: 40 }); noise(t, 0.25, { f: 4000, q: 0.5, peak: 0.06 }); tone(t + 0.05, 15600, 1.4, { peak: 0.012, a: 0.05 }); },
    key: (t) => noise(t, 0.03, { f: 2500 + Math.random() * 1500, q: 2, peak: 0.07 }),
    click: (t) => { noise(t, 0.025, { f: 1800, q: 3, peak: 0.08 }); },
    boot: (t) => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(t + i * 0.07, f, 0.9 - i * 0.1, { type: 'triangle', peak: 0.06 })); },
    open: (t) => tone(t, 620, 0.08, { type: 'sine', peak: 0.05, f2: 900 }),
    close: (t) => tone(t, 700, 0.08, { type: 'sine', peak: 0.05, f2: 420 }),
    // the drum pad
    kick: (t) => { tone(t, 150, 0.35, { f2: 42, peak: 0.9, a: 0.002 }); noise(t, 0.02, { f: 3000, peak: 0.1 }); },
    snare: (t) => { tone(t, 210, 0.12, { f2: 160, peak: 0.35, type: 'triangle' }); noise(t, 0.2, { f: 2400, q: 0.6, peak: 0.45 }); },
    hat: (t) => noise(t, 0.05, { type: 'highpass', f: 8000, peak: 0.25 }),
    open_hat: (t) => noise(t, 0.35, { type: 'highpass', f: 7000, peak: 0.2 }),
    clap: (t) => { for (let k = 0; k < 3; k++) noise(t + k * 0.012, 0.03, { f: 1500, q: 1.5, peak: 0.35 }); noise(t + 0.036, 0.18, { f: 1300, q: 1.2, peak: 0.25 }); },
    tom_low: (t) => tone(t, 120, 0.4, { f2: 80, peak: 0.6 }),
    tom_high: (t) => tone(t, 190, 0.3, { f2: 130, peak: 0.5 }),
    rim: (t) => { tone(t, 1700, 0.03, { peak: 0.2, type: 'square' }); noise(t, 0.02, { f: 3500, q: 4, peak: 0.2 }); },
    cowbell: (t) => { tone(t, 540, 0.3, { type: 'square', peak: 0.08 }); tone(t, 800, 0.3, { type: 'square', peak: 0.08 }); },
    // game
    blip: (t) => tone(t, 880, 0.06, { type: 'square', peak: 0.05 }),
    eat: (t) => { tone(t, 660, 0.06, { type: 'square', peak: 0.05 }); tone(t + 0.06, 990, 0.08, { type: 'square', peak: 0.05 }); },
    lose: (t) => tone(t, 300, 0.5, { type: 'sawtooth', peak: 0.06, f2: 80 }),
    // the room: soft footsteps on carpet, the switch, paper, glass, seed, a wooden drawer
    step: (t) => noise(t, 0.09, { type: 'lowpass', f: 380 + Math.random() * 120, q: 0.7, peak: 0.07, a: 0.01 }),
    switch: (t) => { noise(t, 0.015, { f: 2600, q: 5, peak: 0.12 }); tone(t, 1900, 0.02, { peak: 0.03, type: 'square' }); },
    page: (t) => noise(t, 0.22, { f: 2400, f2: 5200, q: 0.6, peak: 0.05, a: 0.03 }),
    clink: (t) => { tone(t, 2637, 0.6, { peak: 0.05 }); tone(t + 0.003, 3520, 0.4, { peak: 0.03 }); tone(t + 0.12, 2793, 0.45, { peak: 0.025 }); },
    seed: (t) => { for (let k = 0; k < 14; k++) noise(t + k * 0.018 + Math.random() * 0.01, 0.015, { f: 4000 + Math.random() * 3000, q: 3, peak: 0.03 }); },
    drawer: (t) => { noise(t, 0.28, { type: 'lowpass', f: 700, q: 1.2, peak: 0.08, a: 0.04 }); tone(t + 0.26, 140, 0.1, { peak: 0.08, f2: 90 }); },
  };
  // a strip for one hit: its own level and place left to right
  function strip(gain = 1, pan = 0) {
    const g = ctx.createGain(); g.gain.value = gain;
    if (!pan || !ctx.createStereoPanner) { g.connect(master); return g; }
    const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(master); return g;
  }
  const at0 = (at) => (at == null ? ctx.currentTime + 0.005 : Math.max(at, ctx.currentTime));
  function load(url) {
    init();
    if (!buffers.has(url)) {
      buffers.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); })
        .then((a) => ctx.decodeAudioData(a)).then((b) => { buffers.set(url, b); return b; })
        .catch((e) => { buffers.delete(url); throw e; }));
    }
    const b = buffers.get(url);
    return b instanceof AudioBuffer ? Promise.resolve(b) : b;
  }
  return {
    get on() { return on; },
    // the audio clock, for the sequencer to plan hits ahead (null until sound has been switched on)
    get time() { return ctx && on ? ctx.currentTime : null; },
    load,
    loaded: (url) => buffers.get(url) instanceof AudioBuffer,
    // one coded drum at a set time, level, pan and tuning (semitones)
    hit(name, { at = null, gain = 1, pan = 0, pitch = 0 } = {}) {
      if (!on || !ctx || !SOUNDS[name]) return;
      bus = strip(gain, pan); pm = Math.pow(2, pitch / 12);
      try { SOUNDS[name](at0(at)); } finally { bus = master; pm = 1; }
    },
    // a sample from sounds/: plays now if it is loaded, else loads it for next time
    sample(url, { at = null, gain = 1, pan = 0, pitch = 0 } = {}) {
      if (!on || !ctx) return false;
      const b = buffers.get(url);
      if (!(b instanceof AudioBuffer)) { load(url).catch(() => {}); return false; }
      const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = Math.pow(2, pitch / 12);
      s.connect(strip(gain, pan)); s.start(at0(at));
      return true;
    },
    toggle() { init(); on = !on; if (on) ctx.resume(); return on; },
    set(v) { init(); on = v; if (on) ctx.resume(); },
    play(name, when = 0) { if (!on || !ctx || !SOUNDS[name]) return; SOUNDS[name](ctx.currentTime + 0.005 + when); },
    // a plucked synth note for the pad's bass and chord keys
    note(freq, { dur = 0.5, type = 'sawtooth', peak = 0.12, cut = 1800, at = null, gain = 1, pan = 0 } = {}) {
      if (!on || !ctx) return;
      const t = at0(at);
      const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 6;
      fl.frequency.setValueAtTime(cut * 2.5, t); fl.frequency.exponentialRampToValueAtTime(cut * 0.3, t + dur);
      fl.connect(strip(gain, pan));
      for (const d of [-7, 7]) tone(t, freq, dur, { type, peak: peak / 2, out: fl, detune: d });
    },
  };
}
