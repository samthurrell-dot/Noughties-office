// src/sound.js
// Sounds made in code with WebAudio, plus the drum pad's public-domain samples (sounds/), and
// silent until "Enable sound". Short sounds tied to events (the monitor's thunk, a card, keys, drums,
// the game); nothing plays at rest.
// Real instruments (sounds/bass, piano...) play through sample(): the nearest recorded note, sped up or
// slowed to the note wanted, with its own attack, hold and release.
// opts.ctx: an OfflineAudioContext to render into (the drum pad's "Save as a sound file"); then it is on.
export function createSound(opts = {}) {
  let ctx = null, master = null, on = !!opts.ctx, noiseBuf = null, rev = null, gate = null, ready = Promise.resolve();
  // where the coded sounds go and how far they are tuned: hit() points these at a gain and panner
  let bus = null, pm = 1;
  const buffers = new Map();
  function init() {
    if (ctx) return;
    // "balanced" gives the audio a slightly bigger buffer than "interactive", so a busy page crackles less
    ctx = opts.ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' });
    master = ctx.createGain(); master.gain.value = 0.7;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    // then a hard limiter, so a full drum pad song (kick, snare and synths together) never clips
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.1;
    master.connect(comp).connect(lim).connect(ctx.destination);
    bus = master;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // one shared reverb (a big, dark room) that drum pad tracks can send to: noise dying away
    rev = ctx.createConvolver();
    const n = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const r = ir.getChannelData(c); for (let i = 0; i < n; i++) r[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    rev.buffer = ir;
    const dark = ctx.createBiquadFilter(); dark.type = 'lowpass'; dark.frequency.value = 4800;
    const back = ctx.createGain(); back.gain.value = 0.55;
    rev.connect(dark).connect(back).connect(master);
    // a recorded EMT 140 plate (sounds/ir) replaces the noise room once it loads; the same plate cut
    // short at 0.35 s is the gated reverb of 1980s snares and toms: big for a moment, then gone
    gate = ctx.createConvolver();
    const gl = ctx.createBiquadFilter(); gl.type = 'lowpass'; gl.frequency.value = 7000;
    const gb = ctx.createGain(); gb.gain.value = 0.75;
    gate.connect(gl).connect(gb).connect(master);
    ready = load('sounds/ir/emt140.wav').then((b) => {
      // a new node rather than a new buffer on the old one (some browsers refuse that); tails already
      // sent to the noise room finish there
      const plate = ctx.createConvolver(); plate.buffer = b; plate.connect(dark); rev = plate; dark.frequency.value = 6500;
      const n2 = Math.min(b.length, Math.floor(b.sampleRate * 0.42)), cut = b.sampleRate * 0.3, g2 = ctx.createBuffer(b.numberOfChannels, n2, b.sampleRate);
      for (let c = 0; c < b.numberOfChannels; c++) { const src = b.getChannelData(c), dst = g2.getChannelData(c); for (let i = 0; i < n2; i++) dst[i] = src[i] * (i < cut ? 1.6 : 1.6 * (1 - (i - cut) / (n2 - cut))); }
      gate.buffer = g2;
    }).catch(() => {});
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
  // a train going over the viaduct, through a shut window: a low rumble that swells and fades, with
  // the beat of wheels over the joints
  function rumble(secs) {
    if (!on || !ctx) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; lp.Q.value = 0.9;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + secs * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + secs);
    s.connect(lp).connect(g).connect(master); s.start(t); s.stop(t + secs + 0.1);
    for (let k = 4; k < secs - 4; k += 1.38) for (const d of [0, 0.15]) { const v = 0.05 * Math.sin((Math.PI * k) / secs); tone(t + k + d, 70, 0.09, { f2: 48, peak: v, a: 0.01, out: master }); }
  }
  // a strip for one hit: its own level, place left to right and how much goes to the reverb
  function strip(gain = 1, pan = 0, verb = 0, gated = false) {
    const g = ctx.createGain(); g.gain.value = gain;
    let out = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(master);
    if (verb > 0 && rev) { const s = ctx.createGain(); s.gain.value = verb; out.connect(s).connect(gated && gate.buffer ? gate : rev); }
    return g;
  }
  const at0 = (at) => (at == null ? ctx.currentTime + 0.005 : Math.max(at, ctx.currentTime));
  // at most six files on their way at once: a song with a real band asks for a hundred, and a small
  // server refuses some of a burst that size
  let busy = 0; const waiting = [];
  const inTurn = (job) => new Promise((res) => (busy < 6 ? (busy++, res()) : waiting.push(res)))
    .then(job).finally(() => { const next = waiting.shift(); if (next) next(); else busy--; });
  function load(url) {
    init();
    if (!buffers.has(url)) {
      buffers.set(url, inTurn(() => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }))
        .then((a) => ctx.decodeAudioData(a)).then((b) => { buffers.set(url, b); return b; })
        .catch((e) => { buffers.delete(url); throw e; }));
    }
    const b = buffers.get(url);
    return b instanceof AudioBuffer ? Promise.resolve(b) : b;
  }
  // where a recorded note really starts: MP3s begin with a few milliseconds of encoder silence
  const onsets = new WeakMap();
  function onset(b) {
    if (!onsets.has(b)) {
      const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate);
      let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
      let i = 0; while (i < n && Math.abs(d[i]) < Math.max(0.002, pk * 0.04)) i++;
      onsets.set(b, Math.max(0, i - b.sampleRate * 0.003) / b.sampleRate);
    }
    return onsets.get(b);
  }
  // a guitar amp: cut the lows that turn to mud, push into a tanh clipper (one curve per strength,
  // made once), then a cabinet: no fizz above about 5 kHz and a small bump in the upper mids
  const curves = new Map();
  function amp(src, drive) {
    const k = Math.round(drive);
    if (!curves.has(k)) { const c = new Float32Array(2048); for (let i = 0; i < c.length; i++) { const x = (i / 1023.5) - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } curves.set(k, c); }
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
    const sh = ctx.createWaveShaper(); sh.curve = curves.get(k); sh.oversample = '2x';
    const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1600; mid.Q.value = 0.9; mid.gain.value = 4;
    const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 4800; cab.Q.value = 0.7;
    const lvl = ctx.createGain(); lvl.gain.value = 0.32;
    src.connect(hp).connect(sh).connect(mid).connect(cab).connect(lvl);
    return lvl;
  }
  if (opts.ctx) init();
  return {
    rumble,
    get on() { return on; },
    // for the studio pass (src/os/studio.js), which builds its own instruments: the audio context, a
    // channel into the mix (level, pan, reverb send), a loaded recording, and where its sound starts
    get ctx() { return ctx; },
    strip: (gain, pan, verb) => strip(gain, pan, verb),
    buffer: (url) => { const b = buffers.get(url); return b instanceof AudioBuffer ? b : null; },
    onset,
    // the audio clock, for the sequencer to plan hits ahead (null until sound has been switched on)
    get time() { return ctx && on ? ctx.currentTime : null; },
    load,
    // resolves once the recorded reverb has loaded (or failed), so a file render has it from the start
    ready: () => ready,
    loaded: (url) => buffers.get(url) instanceof AudioBuffer,
    // one coded drum at a set time, level, pan and tuning (semitones)
    hit(name, { at = null, gain = 1, pan = 0, pitch = 0, verb = 0 } = {}) {
      if (!on || !ctx || !SOUNDS[name]) return;
      bus = strip(gain, pan, verb); pm = Math.pow(2, pitch / 12);
      try { SOUNDS[name](at0(at)); } finally { bus = master; pm = 1; }
    },
    // a sample from sounds/: plays now if it is loaded, else loads it for next time.
    // For a played note: rate (speed, so pitch), dur (held for, then released over r), a (fade in),
    // delay (a strum's later strings), detune and vib (cents), scoop (cents it slides up from, as a sax
    // player bends into a note), cut (a low-pass), trim (skip the silence at the start), gated reverb.
    // drive (1 to 40): the note pushed through a soft clipper and a speaker-cabinet filter, the
    // sound of an electric guitar through a distorted amp.
    sample(url, { at = null, gain = 1, pan = 0, pitch = 0, verb = 0, rate = null, dur = null, a = 0, r = 0.08, delay = 0, detune = 0, vib = 0, scoop = 0, cut = 0, trim = false, gated = false, drive = 0 } = {}) {
      if (!on || !ctx) return false;
      const b = buffers.get(url);
      if (!(b instanceof AudioBuffer)) { load(url).catch(() => {}); return false; }
      const t = at0(at) + delay, s = ctx.createBufferSource(); s.buffer = b;
      s.playbackRate.value = rate ?? Math.pow(2, pitch / 12);
      if (detune || scoop) { s.detune.setValueAtTime(detune + scoop, t); if (scoop) s.detune.linearRampToValueAtTime(detune, t + 0.07); }
      let head = s;
      if (drive) head = amp(head, drive);
      if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.5; head.connect(f); head = f; }
      const out = strip(gain, pan, verb, gated);
      const off = trim ? onset(b) : 0, whole = (b.duration - off) / s.playbackRate.value;
      if (dur != null && dur + r < whole) {
        const g = ctx.createGain(), end = t + Math.max(dur, a + 0.01);
        g.gain.setValueAtTime(a ? 0.0001 : 1, t); if (a) g.gain.linearRampToValueAtTime(1, t + a);
        g.gain.setValueAtTime(1, end); g.gain.exponentialRampToValueAtTime(0.0001, end + r);
        head.connect(g).connect(out); s.start(t, off); s.stop(end + r + 0.02);
        if (vib) { const lfo = ctx.createOscillator(), d = ctx.createGain(); lfo.frequency.value = 5.2; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(vib, t + Math.min(0.4, dur)); lfo.connect(d).connect(s.detune); lfo.start(t); lfo.stop(end + r + 0.02); }
      } else { head.connect(out); s.start(t, off); }
      return true;
    },
    toggle() { init(); on = !on; if (on) ctx.resume(); return on; },
    set(v) { init(); on = v; if (on) ctx.resume(); },
    play(name, when = 0) { if (!on || !ctx || !SOUNDS[name]) return; SOUNDS[name](ctx.currentTime + 0.005 + when); },
    // a plucked synth note for the pad's bass and chord keys
    note(freq, { dur = 0.5, type = 'sawtooth', peak = 0.12, cut = 1800, at = null, gain = 1, pan = 0, verb = 0 } = {}) {
      if (!on || !ctx) return;
      const t = at0(at);
      const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 6;
      fl.frequency.setValueAtTime(cut * 2.5, t); fl.frequency.exponentialRampToValueAtTime(cut * 0.3, t + dur);
      fl.connect(strip(gain, pan, verb));
      for (const d of [-7, 7]) tone(t, freq, dur, { type, peak: peak / 2, out: fl, detune: d });
    },
    // a held synth voice for pads, arpeggios and leads: rises over a, falls to s of its peak by dur,
    // then dies over r; the filter can sweep from cut to cut2, and vib (cents) adds a slow vibrato
    voice(freq, { at = null, dur = 0.4, a = 0.005, r = 0.1, s = 0.7, type = 'sawtooth', detune = [-7, 7], cut = 1800, cut2 = null, q = 2, peak = 0.1, gain = 1, pan = 0, verb = 0, vib = 0 } = {}) {
      if (!on || !ctx) return;
      const t = at0(at), end = t + Math.max(dur, a + 0.01), last = end + r + 0.05;
      const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = q;
      fl.frequency.setValueAtTime(cut, t); if (cut2) fl.frequency.exponentialRampToValueAtTime(cut2, end);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(Math.max(peak * s, 0.0001), end); g.gain.exponentialRampToValueAtTime(0.0001, end + r);
      fl.connect(g).connect(strip(gain, pan, verb));
      let depth = null;
      if (vib) {
        const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5; depth = ctx.createGain();
        depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(vib, t + 0.3);
        lfo.connect(depth); lfo.start(t); lfo.stop(last);
      }
      for (const d of detune) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = d;
        if (depth) depth.connect(o.detune);
        o.connect(fl); o.start(t); o.stop(last);
      }
    },
    // a tonewheel organ: sine drawbars at the note's harmonics (16', 8', 5 1/3', 4', 2'), a key click
    // and a slow wobble standing in for the rotating speaker. Held for dur, no decay while held.
    organ(freq, { at = null, dur = 0.4, gain = 1, pan = 0, verb = 0, bars = [0.5, 1, 0.6, 0.45, 0.25] } = {}) {
      if (!on || !ctx) return;
      const t = at0(at), end = t + Math.max(0.05, dur), last = end + 0.12;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.008);
      g.gain.setValueAtTime(0.2, end); g.gain.linearRampToValueAtTime(0.0001, end + 0.08);
      const out = strip(gain, pan, verb); g.connect(out);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 6.4; const dp = ctx.createGain(); dp.gain.value = 7; lfo.connect(dp); lfo.start(t); lfo.stop(last);
      [0.5, 1, 1.5, 2, 4].forEach((h, i) => {
        if (!bars[i] || freq * h > 9000) return;
        const o = ctx.createOscillator(); o.frequency.value = freq * h; dp.connect(o.detune);
        const lv = ctx.createGain(); lv.gain.value = bars[i];
        o.connect(lv).connect(g); o.start(t); o.stop(last);
      });
      noise(t, 0.012, { f: 2400, q: 1.5, peak: 0.1, out });
    },
    // an electric piano (a tine piano): a sine that fades, a bell-like overtone that goes quicker,
    // and a soft tremolo across the stereo
    epiano(freq, { at = null, dur = 0.8, gain = 1, pan = 0, verb = 0 } = {}) {
      if (!on || !ctx) return;
      const t = at0(at), end = t + Math.max(0.08, dur), last = end + 0.35;
      const out = strip(gain, pan, verb);
      const body = ctx.createGain(); body.gain.setValueAtTime(0.0001, t); body.gain.linearRampToValueAtTime(0.28, t + 0.004);
      body.gain.exponentialRampToValueAtTime(0.11, t + 1.2); body.gain.setValueAtTime(Math.max(0.0001, 0.28 * Math.exp(-(end - t) * 0.75)), end); body.gain.exponentialRampToValueAtTime(0.0001, end + 0.3);
      const bell = ctx.createGain(); bell.gain.setValueAtTime(0.0001, t); bell.gain.linearRampToValueAtTime(0.09, t + 0.002); bell.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      const trem = ctx.createGain(); trem.gain.value = 0.85; const lfo = ctx.createOscillator(); lfo.frequency.value = 4.2; const dp = ctx.createGain(); dp.gain.value = 0.15;
      lfo.connect(dp).connect(trem.gain); lfo.start(t); lfo.stop(last);
      body.connect(trem); bell.connect(trem); trem.connect(out);
      const o1 = ctx.createOscillator(); o1.frequency.value = freq; o1.connect(body);
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq; o2.detune.value = 4; const l2 = ctx.createGain(); l2.gain.value = 0.25; o2.connect(l2).connect(body);
      const o3 = ctx.createOscillator(); o3.frequency.value = freq * 7.02; o3.connect(bell);
      for (const o of [o1, o2, o3]) { o.start(t); o.stop(last); }
    },
  };
}
