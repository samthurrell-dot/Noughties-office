// src/os/studio.js
// The studio pass: a slower, more lifelike render of guitar, sax and brass, used only when a song is
// saved as a "studio" sound file. Playing live keeps the lighter sounds in drums.js (the early-2000s
// Guitar Pro sound, kept on purpose).
//
// What makes it sound played rather than triggered:
// - Bigger recordings (sounds/studio, all CC0): Emilyguitar recorded straight from the guitar at four
//   strengths with release noises, Weresax alto sax at two strengths, VSCO 2 trumpet and trombone.
//   Two or more takes of every note, used in turn; the strength of a step picks the recording.
// - Guitar through an amp, as one instrument: every note of a part goes into the same amp (two
//   clipping stages, tone controls, a 4x12 cabinet response), so a chord distorts as a chord does.
//   Rhythm parts are played twice and panned hard left and right; strums go down on the beat and up
//   between, string by string; short hits are palm-muted; leads slide, hammer on, bend into long
//   notes and add vibrato, with a little delay behind them.
// - Sax: joined notes are slurred (no new tongue attack), breath before a phrase, vibrato that grows
//   on long notes and sits under the note, a scoop after a leap, long notes swell, timing a touch
//   behind the beat and never exactly the same twice.
// - Brass: each note of a chord is its own trumpet or trombone, a few milliseconds and cents apart;
//   long notes use the held recordings.
// Every random choice comes from one seeded generator, so a song renders the same every time.

import { AMP_CHOICES } from './amps.js';

const BASE = 'sounds/studio/';
// Iowa and Philharmonia brass are normalised louder than the studio recordings: [short notes, held notes] (measured 20 Dec)
const BETTER_GAIN = { trombone: [0.085, 0.085], trumpet: [0.18, 0.9] };
let indexP = null;
const getIndex = () => (indexP ||= fetch(BASE + 'index.json').then((r) => { if (!r.ok) throw new Error('studio index'); return r.json(); }));
const INST_OF = { 'B:': ['bass', 'upright'], 'G:': ['guitar'], 'g:': ['guitar'], 'N:': ['guitar'], 'C:': ['guitar'], 'D:': ['guitar'], 'R:': ['guitar'], 'S:': ['sax'], 'X:': ['tenor'], 'T:': ['trumpet', 'trombone'], 'K:': ['piano'] };
export const STUDIO_KINDS = Object.keys(INST_OF);
// options, for listening tests and choices: alto: 'sax' (Weresax, dynamic mic) or 'saxc' (condenser
// mic); tenor: 'tenor' (VCSL, plain, vibrato added) or 'tenorv' (VCSL with the player's own
// vibrato); vib: 'all' (every sax player) or 'lead' (the first sax heard; section players play straight)
const DEFAULTS = { alto: 'saxc', tenor: 'tenor', vib: 'lead', rig: {} };
const RIG = { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'british', guitarTuning: 'standard', guitarLead: 'slides' };
const LOWEST = { standard: 28, dropD: 26, five: 23 };   // the bass's lowest note (MIDI): E1, D1, B0
const G_LOWEST = { standard: 40, dropD: 38, dropC: 36 };   // the guitar's: E2, D2, C2
// palm mutes on drive guitar, for listening tests (option palm). under: notes shorter than this (s) are
// muted; two: root and fifth only; sus/tau: how far and fast a muted note dies; lp0 -> lp: the tone,
// bright at the pick, closing as the palm damps the string; g: level; dur: longest a muted note rings
const PALM = {
  tight: { under: 0.19, two: true, sus: 0.06, tau: 0.045, lp0: 900, lp: 900, sweep: 0.01, g: 0.9, dur: 0.13 },   // round 13: too muted, blocky
  mid: { under: 0.19, two: false, sus: 0.15, tau: 0.07, lp0: 4000, lp: 1200, sweep: 0.03, g: 1, dur: 0.16 },
  ring: { under: 0.19, two: false, sus: 0.3, tau: 0.09, lp0: 4500, lp: 1500, sweep: 0.035, g: 1, dur: 0.2 },
  light: { under: 0.19, two: false, sus: 0.45, tau: 0.12, lp0: 6000, lp: 2400, sweep: 0.05, g: 1, dur: 0.25 },
  mixed: { under: 0.12, two: false, sus: 0.3, tau: 0.09, lp0: 4500, lp: 1500, sweep: 0.035, g: 1, dur: 0.2 },   // only sixteenths muted; eighths ring open
};
const midiOf = (f) => 69 + 12 * Math.log2(f / 440);

export async function createStudio(S, options = {}, seed = 7) {
  const ctx = S.ctx, idx = await getIndex(), opt = { ...DEFAULTS, ...options }, rig = { ...RIG, ...(opt.rig || {}) };
  const libOf = (kind) => (kind === 'S:' ? [opt.alto] : kind === 'X:' ? [opt.tenor] : kind === 'B:' ? [rig.bassStyle === 'upright' ? 'upright' : 'bass'] : INST_OF[kind] || []);
  let saxParts = 0;
  // the recordings: note -> layer -> takes; release noises by note; other noises by name
  const lib = {};
  for (const [inst, keys] of Object.entries(idx)) {
    const L = (lib[inst] = { notes: new Map(), rel: new Map(), noise: {} });
    for (const k of keys) {
      const [a, b] = k.split('-');
      if (!/^\d+$/.test(a)) { (L.noise[a] ||= []).push(k); continue; }
      const m = +a;
      if (b === 'rel') { if (!L.rel.has(m)) L.rel.set(m, []); L.rel.get(m).push(k); continue; }
      if (!L.notes.has(m)) L.notes.set(m, {});
      (L.notes.get(m)[b] ||= []).push(k);
    }
  }
  // Better brass recordings (see drums.js): Iowa trumpet and trombone (round 20, in this repo, held notes only, 'z')
  // and the Philharmonia trombone (round 19, PRIVATE renders only, sounds/private/ when it is there). Their layers
  // are strength + length, such as 'fz' (loud, held) or 'ma' (medium, a quarter second)
  // how far each recording is out of tune, in cents (tools/studio/orch_tune.py), put right as it plays (note())
  const TUNE = { ...(await fetch(BASE + 'tune.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))) };
  for (const name of ['iowa', 'private']) {
    const x = await fetch(`sounds/${name}/index.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null); if (!x) continue;
    for (const [k, c] of Object.entries(x._tune || {})) TUNE[`${BASE}../${name}/${k}.mp3`] = c;
    for (const inst of ['trumpet', 'trombone']) {
      if (!x[inst]) continue;
      const key = `../${name}/${inst}`, L = (lib[key] = { notes: new Map(), rel: new Map(), noise: {} });
      for (const k of x[inst]) { const [a, b, c] = k.split('-'); if (!L.notes.has(+a)) L.notes.set(+a, {}); (L.notes.get(+a)[b + c] ||= []).push(k); }
      idx[key] = x[inst];
    }
  }
  const url = (inst, k) => `${BASE}${inst}/${k}.mp3`;
  // a seeded random number generator (mulberry32)
  let st = seed >>> 0;
  const rnd = () => { st = (st + 0x6d2b79f5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const jit = (ms) => (rnd() * 2 - 1) * ms / 1000;   // seconds, up to ms either way
  const cents = (c) => (rnd() * 2 - 1) * c;
  // which take of a recording: any of them (three for the guitar), but never the same one twice running
  const turns = new Map();
  const take = (list, key) => {
    if (list.length < 2) return list[0];
    const last = turns.get(key); let i = Math.floor(rnd() * list.length);
    if (i === last) i = (i + 1 + Math.floor(rnd() * (list.length - 1))) % list.length;
    turns.set(key, i); return list[i];
  };
  // the nearest recorded note with this layer (or the nearest layer it has), and how far to retune it
  function pick(inst, m, layers) {
    const L = lib[inst]; let best = null;
    for (const [n, ls] of L.notes) {
      const lay = layers.find((x) => ls[x]); if (!lay) continue;
      const d = Math.abs(n - m) + (lay === layers[0] ? 0 : 0.25);
      if (!best || d < best.d) best = { d, n, lay };
    }
    if (!best) return null;
    const k = take(L.notes.get(best.n)[best.lay], `${inst}${best.n}${best.lay}`);
    return { url: url(inst, k), rate: 2 ** ((m - best.n) / 12), n: best.n };
  }
  const noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; return b; })();
  const biq = (type, f, q = 0.7, g = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = g; return n; };
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const chain = (...ns) => { for (let i = 1; i < ns.length; i++) ns[i - 1].connect(ns[i].input || ns[i]); return ns[ns.length - 1]; };
  // soft clipping, a little lopsided as valves are (that is what gives the even harmonics)
  const curves = new Map();
  function shaper(k, bias = 0.12) {
    const key = `${k}/${bias}`;
    if (!curves.has(key)) {
      const c = new Float32Array(4096), off = Math.tanh(k * bias), top = Math.max(Math.abs(Math.tanh(k * (1 + bias)) - off), Math.abs(Math.tanh(k * (-1 + bias)) - off));
      for (let i = 0; i < c.length; i++) { const x = i / 2047.5 - 1; c[i] = (Math.tanh(k * (x + bias)) - off) / top; }
      curves.set(key, c);
    }
    const w = ctx.createWaveShaper(); w.curve = curves.get(key); w.oversample = '4x'; return w;
  }
  // the cabinet: the recorded-style response in sounds/studio/ir, at its own level (a browser's
  // "normalize" turns a short response like this one down by nearly 30 dB)
  const cab = () => {
    const b = S.buffer(BASE + 'ir/cab-4x12.wav'); if (!b) return biq('lowpass', 4800);
    const c = ctx.createConvolver(); c.normalize = false; c.buffer = b; const g = gain(4); c.connect(g);
    return { connect: (n) => g.connect(n), input: c };
  };

  // ---- parts: one amp (or one player's channel) per track sound, level, pan and reverb
  const parts = new Map();
  // lead lines written above a guitar's top fret (about D6) are played an octave lower, the whole song
  // at once so a line never jumps octaves between sections; set by prepare()
  let leadShift = 0;
  function part(key, make) { if (!parts.has(key)) parts.set(key, { ...make(), last: null }); return parts.get(key); }
  // a guitar amp. clean: barely breaking up; crunch: rhythm drive, tight lows, scooped mids;
  // lead: more gain, more middle, and a delay
  // ov: the mixer's amp for this part ({ choice, drive, tone }): the nearest WebAudio sound of the real
  // amp it names (amps.js), drive in dB into the amp, tone a tilt in dB (bright up, dark down)
  function amp(style, vol, pan, verb, ov = null) {
    const input = gain(1);
    // guitarDI: no amp, no reverb; double-tracked parts go hard left and right, so each channel holds
    // one take to run through a real amp model afterwards (tools/studio/namrun.py; MP3s only)
    if (opt.guitarDI) { input.connect(S.strip(vol, Math.abs(pan) >= 0.8 ? Math.sign(pan) : pan, 0)); return { input }; }
    // the song's amp (rig.guitarAmp) sets the clean and rhythm sounds; leads keep their own voice
    const pv = ov && AMP_CHOICES[ov.choice] && AMP_CHOICES[ov.choice].preview;
    if (pv && pv.clean) style = 'clean';
    const A = (pv && pv.A) || rig.guitarAmp;
    const cleanSet = { clean: { hp: 90, pre: 1.3, k1: 1.6, k2: 0, lo: 0, mid: [500, -1], hi: [2600, 3], post: 0.42, comp: true },
      funk: { hp: 160, pre: 1.4, k1: 1.8, k2: 0, lo: -3, mid: [1400, 4], hi: [3000, 2], post: 0.6, comp: true },
      jazz: { hp: 70, pre: 1.1, k1: 1.3, k2: 0, lo: 2, mid: [600, 1], hi: [2200, -6], post: 1.0, lp: 2600 },
      british: { hp: 70, pre: 1.2, k1: 1.4, k2: 0, lo: 1, mid: [500, 0], hi: [2200, 1], post: 0.9 },
      highgain: { hp: 80, pre: 1.2, k1: 1.5, k2: 0, lo: 0, mid: [500, 0], hi: [2400, 2], post: 0.9 },
      crunchy: { hp: 110, pre: 2.0, k1: 7, k2: 2, lo: 1, mid: [700, 2], hi: [1900, 1], post: 0.36 } }[A === 'twinlead' ? 'highgain' : A === 'blues' ? 'british' : A];
    const set0 = { clean: cleanSet,
      crunch: A === 'highgain' || A === 'crunchy' || A === 'twinlead' ? { hp: 140, pre: 2.6, k1: 14, k2: 3, lo: 3, mid: [450, -5], hi: [2200, 2], post: 0.4 }
        : A === 'british' || A === 'blues' ? { hp: 110, pre: 2.0, k1: 7, k2: 2, lo: 1, mid: [700, 2], hi: [1900, 2], post: 0.36 }
        : { hp: 130, pre: 2.2, k1: 9, k2: 2.5, lo: 2, mid: [450, -4], hi: [2000, 2], post: 0.34 },
      lead: { hp: 220, pre: 2.6, k1: 16, k2: 3, lo: 0, mid: [800, 3], hi: [1800, 3], post: 0.21 } }[style] || {};
    const set = { hp: 80, pre: 1.2, k1: 1.4, k2: 0, lo: 0, mid: [500, 0], hi: [2200, 1], post: 0.9, ...set0 };   // an amp setting not in the lists plays as a plain clean
    const dr = ov && ov.drive ? Math.pow(10, ov.drive / 20) : 1;
    const nodes = [input, biq('highpass', set.hp), gain(set.pre * dr)];
    if (style !== 'clean') nodes.push(biq('peaking', 720, 0.8, 5));   // the mid push of a drive pedal in front
    nodes.push(shaper(set.k1));
    if (set.k2) nodes.push(biq('lowpass', 6500), shaper(set.k2, 0.05));
    nodes.push(biq('lowshelf', 140, 0.7, set.lo), biq('peaking', set.mid[0], 0.8, set.mid[1]), biq('peaking', set.hi[0], 1, set.hi[1]), cab(), biq('highpass', 75), biq('lowpass', set.lp || 9500));
    if (ov && ov.tone) nodes.push(biq('lowshelf', 250, 0.7, -ov.tone / 2), biq('highshelf', 2800, 0.7, ov.tone));
    if (set.comp) { const c = ctx.createDynamicsCompressor(); c.threshold.value = -24; c.ratio.value = 4; c.attack.value = 0.004; c.release.value = 0.12; nodes.push(c, gain(1.0)); }   // a squashed clean, as funk and math rock players use
    nodes.push(gain(set.post / Math.sqrt(dr)));   // more drive is a little louder, as on a real amp, but not much
    const end = chain(...nodes), out = S.strip(vol, pan, verb);
    end.connect(out);
    if (style === 'lead') {   // a dotted-eighth-ish echo, darker each time round
      const d = ctx.createDelay(1); d.delayTime.value = 0.33; const fb = gain(0.3), lp = biq('lowpass', 2600), wet = gain(0.22);
      end.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(wet).connect(out);
    }
    return { input };
  }
  // a horn player's channel: a gentle compressor and a little air
  function horn(vol, pan, verb, kind) {
    const input = gain(1), comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    chain(input, biq('highpass', kind === 'sax' ? 110 : 80), comp, biq('peaking', kind === 'sax' ? 2800 : 3200, 0.9, 2), gain(kind === 'sax' ? 0.5 : 0.8)).connect(S.strip(vol, pan, verb));
    return { input };
  }

  // ---- one recorded note into a part
  // at: start; dur: held for; rel: release; off: start this far into the recording (past the attack,
  // for a slur); a: fade in; det: cents; glide: [cents to start from, seconds]; vib: [cents, rate,
  // delay, under the note?]; swell: long notes grow; mute: palm mute; g: level
  function note(dest, smp, at0, { dur = 1, rel = 0.08, off = 0, a = 0, det = 0, glide = null, vib = null, swell = false, mute = false, g = 1 } = {}) {
    const b = S.buffer(smp.url); if (!b) return;
    const at = Math.max(ctx.currentTime, at0);
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = smp.rate;
    const start = S.onset(b) + off, whole = (b.duration - start) / smp.rate;
    const end = at + Math.min(dur, Math.max(0.03, whole - rel));
    det -= TUNE[smp.url] || 0;   // each recording put back in tune (measured, sounds/studio/tune.json)
    s.detune.setValueAtTime(det + (glide ? glide[0] : 0), at);
    if (glide) s.detune.setTargetAtTime(det, at + 0.005, glide[1] / 3);
    if (vib && dur > vib[2] + 0.1) {
      const lfo = ctx.createOscillator(), dp = gain(0); lfo.frequency.value = vib[1] * (0.94 + rnd() * 0.12);
      dp.gain.setValueAtTime(0, at + vib[2]); dp.gain.linearRampToValueAtTime(vib[0], Math.min(end, at + vib[2] + 0.45));
      lfo.connect(dp).connect(s.detune); lfo.start(at); lfo.stop(end + rel + 0.05);
      // a guitar's vibrato only bends upward; a sax's sits under the note
      const c = ctx.createConstantSource(); c.offset.setValueAtTime(0, at + vib[2]); c.offset.linearRampToValueAtTime(vib[3] ? -vib[0] * 0.5 : vib[0], Math.min(end, at + vib[2] + 0.45));
      c.connect(s.detune); c.start(at); c.stop(end + rel + 0.05);
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(a ? 0.0001 : g, at);
    if (a) env.gain.exponentialRampToValueAtTime(g, at + a);
    if (swell && end - at > 0.6) { env.gain.setValueAtTime(g * 0.86, at + Math.max(a, 0.05)); env.gain.linearRampToValueAtTime(g * 1.08, at + (end - at) * 0.65); env.gain.linearRampToValueAtTime(g * 0.95, end); }
    // mute: true for the bass's and chops' damped notes; for a guitar palm mute, an object: how far the
    // note dies away (sus) and how fast (tau), and the tone, bright at the pick (lp0) closing to lp
    const M = mute === true ? { sus: 0.18, tau: 0.06, lp0: 900, lp: 900, sweep: 0.01 } : mute;
    if (mute) { env.gain.setTargetAtTime(g * M.sus, at + 0.012, M.tau); }
    if (env.gain.cancelAndHoldAtTime) env.gain.cancelAndHoldAtTime(end); else env.gain.setValueAtTime(mute ? g * M.sus : g, end);   // hold wherever it has got to
    env.gain.setTargetAtTime(0.0001, end, rel / 3);
    let head = s;
    if (mute) { const lp = biq('lowpass', M.lp0, 0.9); if (M.lp0 !== M.lp) { lp.frequency.setValueAtTime(M.lp0, at); lp.frequency.setTargetAtTime(M.lp, at + 0.004, M.sweep); } s.connect(lp); head = lp; }
    head.connect(env).connect(dest);
    s.start(at, start); s.stop(end + rel + 0.05);
    return { s, env, at, stop: end + rel + 0.05 };
  }
  // a new stroke stops the strings still ringing from the last one: a string can only sound once
  function choke(rings, t) {
    for (const r of rings || []) {
      if (r.stop <= t || r.at >= t) continue;
      const g = r.env.gain;
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { g.cancelScheduledValues(t); }
      g.setTargetAtTime(0.0001, t, 0.006);
      try { r.s.stop(t + 0.05); } catch (e) { /* already stopping sooner */ }
    }
  }
  // which way the pick goes. The strumming hand keeps swinging down and up in time: in sixteenths,
  // down on each eighth and up on the sixteenth between; in a run of eighths, down on the beat and up
  // on the "and"; in swing, down on the beat and up on the swung note.
  const hands = new Map();
  function stroke(id, o, at, len) {
    const k = o.k ?? 0, h = hands.get(id);
    let up;
    if (o.div === 3) up = o.sub !== 0;
    else if (k % 2 === 1) up = true;
    else if (k % 4 === 2) {
      // an "and": up if the beat before it was played down an eighth ago and the next hit is not a
      // sixteenth away (then the hand is moving in sixteenths, and this is a down)
      const step = h ? (at - h.at) / 2 : 0;
      up = !!h && h.k === k - 2 && !h.up && step > 0 && !(len != null && len < step * 1.5);
    } else up = false;
    hands.set(id, { k, up, at }); return up;
  }
  function noiseHit(dest, at, { f = 1800, q = 0.8, peak = 0.02, a = 0.05, d = 0.15 } = {}) {
    at = Math.max(ctx.currentTime, at);   // never before now (a breath before the first note of a song)
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + a + d);
    chain(s, biq('bandpass', f, q), g).connect(dest); s.start(at, rnd() * 0.5); s.stop(at + a + d + 0.05);
  }
  function relNoise(dest, m, at, g) {
    const L = lib.guitar; let best = null;
    for (const n of L.rel.keys()) if (best == null || Math.abs(n - m) < Math.abs(best - m)) best = n;
    if (best == null) return;
    note(dest, { url: url('guitar', take(L.rel.get(best), 'rel' + best)), rate: 1 }, at, { dur: 0.6, rel: 0.1, g });
  }
  const gLayer = (lvl, hard) => (lvl > 0.95 ? (hard ? ['f', 'mf'] : ['mf', 'f']) : lvl > 0.7 ? ['mf', 'mp'] : lvl > 0.5 ? ['mp', 'p'] : ['p', 'mp']);

  // ---- each kind of sound
  function guitar(kind, ms0, o, at, lvl, len) {
    let ms = ms0;
    const ov = o.amp || null, ak = ov ? `|${ov.choice}|${ov.drive}|${ov.tone}` : '';
    const key = (style) => `${style}|${o.vol}|${o.pan}|${o.verb}${ak}`;
    const clean = () => part(key('clean'), () => amp('clean', o.vol * 1.0, o.pan, o.verb, ov));
    switch (kind) {
      case 'D:': {   // rhythm: two takes, hard left and right, every note of the chord into one amp
        // fast eighths and anything shorter are chugged with the palm on the strings, as rock and metal players do
        const PM = PALM[opt.palm] || PALM.ring, palm = len != null && len < PM.under, low = G_LOWEST[rig.guitarTuning] || 40;
        // a power chord (root, fifth, octave) sits as low as the tuning allows, as a player would play it
        const power = ms.length === 3 && Math.round(ms[1] - ms[0]) === 7 && Math.round(ms[2] - ms[0]) === 12;
        if (power) { let r = ms[0]; while (r - 12 >= low - 0.01) r -= 12; while (r < low - 0.01) r += 12; ms = [r, r + 7, r + 12]; }
        else ms = ms.map((m) => (m < low - 0.01 ? m + 12 : m));
        // palm-muted chugs are root and fifth only: the octave adds fizz, not weight
        if (palm && power && PM.two) ms = ms.slice(0, 2);
        const up = stroke(`D|${o.vol}|${o.pan}`, o, at, len);
        // an upstroke starts from the top string and usually catches only the top two or three strings,
        // lighter and quicker than a downstroke
        let ns = ms;
        if (up) { ns = [...ms].reverse(); if (ns.length > 2 && rnd() < 0.6) ns = ns.slice(0, ns.length - 1); }
        const hit = (up ? 0.78 : 1) * (0.92 + rnd() * 0.16);   // no two hits quite the same strength
        const dur = palm ? Math.min(PM.dur, Math.max(0.06, len * 0.95)) : Math.max(0.1, (len ?? 0.6) - 0.02);
        for (const side of [-0.8, 0.8]) {
          const p = part(key('crunch' + side), () => amp('crunch', o.vol * 0.8, side, o.verb, ov));
          const t0 = at + (side > 0 ? 0.009 : 0) + jit(4), gap = (up ? 0.004 : 0.006) * (0.7 + rnd() * 0.6);
          choke(p.rings, t0);
          p.rings = [];
          ns.forEach((m, i) => {
            const smp = pick('guitar', m, palm ? ['mp', 'mf'] : gLayer(lvl * hit, !up)); if (!smp) return;
            const r = note(p.input, smp, t0 + i * gap + jit(1.5), { dur, rel: palm ? 0.03 : 0.06, mute: palm ? PM : false, det: cents(4), g: (palm ? PM.g : 1) * hit });
            if (r) p.rings.push(r);
          });
        }
        return;
      }
      case 'G:': {   // a strum: down on the beat, up between (higher strings only), string by string
        // down on the beat (and on the eighth between, in sixteenths); up on the swung or sixteenth off-beat
        const up = stroke(`G|${o.vol}|${o.pan}`, o, at, len), p = clean();
        let ns = [ms[0] - 12, ...ms];
        if (up) ns = ns.slice(2).reverse();
        const gap = (lvl > 0.9 ? 0.008 : 0.013) * (0.85 + rnd() * 0.3), short = len != null && len < 0.15;
        ns.forEach((m, i) => { const smp = pick('guitar', m, gLayer(lvl * (up ? 0.8 : 1), false)); if (smp) note(p.input, smp, at + jit(3) + i * gap, { dur: Math.max(0.08, (len ?? 0.5) * 0.92), rel: short ? 0.03 : 0.08, mute: short, g: up ? 0.32 : 0.43 }); });
        if (len && len > 0.3) relNoise(p.input, ms[0], at + len - 0.02, 0.25);
        return;
      }
      case 'g:': {   // picking: one string a step, each left ringing under the next
        const p = clean(), ns = [...ms, ms[0] + 12], m = ns[(o.idx || 0) % ns.length];
        const smp = pick('guitar', m, gLayer(lvl * (0.9 + rnd() * 0.15), false)); if (smp) note(p.input, smp, at + jit(4), { dur: 0.9, rel: 0.35, g: 0.55 });
        return;
      }
      case 'C:': {   // a chop: a fast muted down-strum
        const p = clean();
        ms.forEach((m, i) => { const smp = pick('guitar', m, gLayer(lvl, false)); if (smp) note(p.input, smp, at + jit(2) + i * 0.005, { dur: 0.07, rel: 0.03, mute: true, g: 1.1 }); });
        if (lib.guitar.noise.muted1) note(p.input, { url: url('guitar', take(lib.guitar.noise.muted1, 'mute')), rate: 1 }, at, { dur: 0.1, rel: 0.05, g: 0.5 });
        return;
      }
      case 'N:': case 'R:': {   // a single-note line: slides, hammer-ons, bends and vibrato
        const p = kind === 'R:' ? part(key('lead'), () => amp('lead', o.vol, o.pan, o.verb, ov)) : clean();
        const m = ms[0] + (kind === 'R:' ? leadShift : 0), last = p.last, legato = last && last.end >= at - 0.02 && at - last.start < 3, step = last ? m - last.m : 0;
        const dur = Math.max(0.08, (len ?? 0.5) - 0.01), t0 = at + jit(5);
        const smp = pick('guitar', m, gLayer(lvl, kind === 'R:')); if (!smp) return;
        let glide = null, off = 0, a = 0, vib = dur > 0.35 ? [kind === 'R:' ? 32 : 18, 5.6, 0.2, false] : null;
        // picked straight: every note struck, no slide between neighbours or scoop up into long ones (on a slow tune
        // those sound like a Hawaiian guitar), and only long notes get a slow, narrow vibrato near their end
        if (rig.guitarLead === 'picked') vib = dur > 0.7 ? [kind === 'R:' ? 16 : 8, 4.9, 0.45, false] : null;
        else if (legato && Math.abs(step) <= 2) { glide = [-step * 100, 0.06]; off = 0.03; a = 0.012; }   // a slide
        else if (legato && Math.abs(step) <= 5) { off = 0.025; a = 0.008; }   // a hammer-on or pull-off
        else if (dur > 0.55 && rnd() < 0.4) glide = [-(rnd() < 0.5 ? 100 : 200), 0.14];   // bent up into the note
        note(p.input, smp, t0, { dur, rel: 0.08, off, a, glide, vib, g: kind === 'R:' ? 1 : 1.25 });
        if (kind === 'N:' && dur > 0.3) relNoise(p.input, m, t0 + dur, 0.15);
        p.last = { start: t0, end: t0 + dur, m };
        return;
      }
    }
  }
  function sax(kind, ms, o, at, lvl, len) {
    const inst = libOf(kind)[0], ownVib = inst === 'tenorv';
    const p = part(`${kind}|${o.vol}|${o.pan}|${o.verb}`, () => ({ ...horn(o.vol, o.pan, o.verb, 'sax'), n: saxParts++ }));
    const vib = !ownVib && (opt.vib === 'all' || p.n === 0);
    const m = ms[0], last = p.last, legato = last && last.end >= at - 0.03, leap = last ? Math.abs(m - last.m) : 0;
    const t0 = at + 0.004 + jit(7), dur = Math.max(0.09, (len ?? 0.5) - 0.015);
    const smp = pick(inst, m, lvl * (0.92 + rnd() * 0.16) > 0.8 ? ['f', 'p'] : ['p', 'f']); if (!smp) return;
    if (!legato && (!last || at - last.end > 0.2)) noiseHit(p.input, t0 - 0.11, { f: 1600 + rnd() * 600, peak: 0.012 * lvl, a: 0.08, d: 0.12 });   // a breath
    note(p.input, smp, t0, {
      dur, rel: 0.11, off: legato ? 0.07 : 0, a: legato ? 0.03 : 0.008, det: cents(6),
      glide: legato ? [-(m - last.m) * 100 * 0.3, 0.03] : leap >= 5 ? [-70, 0.09] : null,
      vib: vib && dur > 0.45 ? [20, 5.1, 0.28, true] : null, swell: true, g: (lvl < 0.7 ? 0.8 : 1) * (inst.startsWith('tenor') ? 1.6 : 1),   // the tenor recordings sit about 4 dB lower
    });
    p.last = { start: t0, end: t0 + dur, m };
  }
  // ---- the bass: Growlybass (a Jazz bass, direct) or Meatbass (a double bass, plucked), through a
  // bass rig: a compressor, then the tone for the style. Fuller lows, a dip in the middle where a bass
  // honks, and the top rolled off, the way a bass sits in a band. Notes lower than the tuning's
  // lowest string go up an octave.
  function bassRig(vol, pan, verb) {
    const st = rig.bassStyle, input = gain(1), out = S.strip(vol, pan, Math.min(verb, 0.08));
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = st === 'upright' ? -20 : -24; comp.ratio.value = st === 'pick' ? 5 : 4; comp.attack.value = st === 'pick' ? 0.003 : 0.012; comp.release.value = 0.15;
    const eq = {
      finger: [['lowshelf', 90, 0.7, 6], ['peaking', 220, 1, 1.5], ['peaking', 750, 0.9, -5], ['peaking', 2300, 1, -4], ['lowpass', 2200, 0.6]],
      pick: [['lowshelf', 90, 0.7, 5], ['peaking', 650, 0.9, -5], ['peaking', 1800, 1.2, 0.5], ['highshelf', 2500, 0.7, -2], ['lowpass', 3800, 0.6]],
      muted: [['lowshelf', 100, 0.7, 7], ['peaking', 700, 0.9, -4], ['lowpass', 1400, 0.7], ['gain', 0, 0, 0]],
      growl: [['lowshelf', 90, 0.7, 6], ['peaking', 750, 0.9, -5], ['lowpass', 2000, 0.6]],
      upright: [['highpass', 35, 0.7], ['lowshelf', 85, 0.7, 4], ['peaking', 280, 1, 2], ['peaking', 1000, 0.9, -4], ['lowpass', 3200, 0.6]],
    }[st];
    // levels: Sam found the bass masking the guitars, so about 2 dB under the first setting; muted notes are short, so higher
    const nodes = [input, biq('highpass', 30, 0.7), comp, ...eq.filter((e) => e[0] !== 'gain').map(([t, f, q, g = 0]) => biq(t, f, q, g)), gain(st === 'upright' ? 0.33 : st === 'growl' ? 0.7 : st === 'muted' ? 1.9 : 1.07)];
    chain(...nodes).connect(out);
    if (st === 'growl') {   // the driven top half, blended over the clean low end
      const top = [biq('highpass', 250, 0.7), gain(1.8), shaper(4, 0.08), biq('peaking', 1300, 1, -2), biq('lowpass', 2200, 0.7), cab(), gain(0.18)];   // gentler and darker: the first try was twangy
      comp.connect(top[0]); chain(...top).connect(out);
    }
    return { input };
  }
  function bass(ms, o, at, lvl, len) {
    const st = rig.bassStyle, up = st === 'upright', inst = up ? 'upright' : 'bass';
    const p = part(`bass|${o.vol}|${o.pan}|${o.verb}`, () => bassRig(o.vol, o.pan, o.verb));
    let m = ms[0]; const low = LOWEST[rig.bassTuning] || 28; while (m < low - 0.01) m += 12;
    const muted = st === 'muted', dur = Math.max(0.06, (len ?? 0.5) - 0.012), t0 = at + jit(4);
    const v = lvl * (0.93 + rnd() * 0.14);
    const layers = up ? (v > 0.9 ? ['v4', 'v3'] : v > 0.75 ? ['v3', 'v2'] : v > 0.55 ? ['v2', 'v1'] : ['v1', 'v2'])
      : muted ? ['st', 'p'] : (v > 0.92 ? (st === 'pick' ? ['ff', 'f'] : ['f', 'ff']) : v > 0.7 ? ['f', 'p'] : v > 0.5 ? ['p', 'pp'] : ['pp', 'p']);
    const smp = pick(inst, m, layers); if (!smp) return;
    note(p.input, smp, t0, { dur: muted ? Math.min(dur, 0.22) : dur, rel: up ? 0.12 : 0.06, mute: muted, det: cents(3), g: up ? 1 : 0.95 });
    // the finger lifting off the string (electric), or the wood of the double bass now and then
    if (!up && !muted && dur > 0.22 && lib.bass.rel.size) relNoise2(p.input, m, t0 + dur, 0.3);
    if (up && rnd() < 0.25 && lib.upright.noise) { const ks = Object.keys(lib.upright.noise).filter((k) => k.startsWith('perc')); if (ks.length) { const k = ks[rnd() * ks.length | 0]; note(p.input, { url: url('upright', take(lib.upright.noise[k], k)), rate: 1 }, t0, { dur: 0.3, rel: 0.1, g: 0.25 }); } }
  }
  function relNoise2(dest, m, at, g) {
    const L = lib.bass; let best = null;
    for (const n of L.rel.keys()) if (best == null || Math.abs(n - m) < Math.abs(best - m)) best = n;
    if (best == null) return;
    note(dest, { url: url('bass', take(L.rel.get(best), 'brel' + best)), rate: 2 ** ((m - best) / 12) }, at, { dur: 0.5, rel: 0.1, g });
  }
  // brass: a section, not one player per note (round 19, Sam: the brass sounded artificial). Each note is two
  // players a few cents and milliseconds apart, on different takes, one a little left of the other; held notes
  // swell and the first player adds a slow vibrato late in the note; quiet tracks use the softer recordings
  function brass(ms, o, at, lvl, len) {
    const long = len != null && len >= 0.55, quiet = (o.gain ?? 1) < 0.5;
    ms.forEach((m) => {
      const inst = m >= 58 ? 'trumpet' : 'trombone';
      for (let k = 0; k < 2; k++) {
        const pan = Math.max(-1, Math.min(1, (o.pan || 0) + (k ? 0.18 : -0.12)));
        const p = part(`brass|${o.vol}|${pan}|${o.verb}`, () => horn(o.vol, pan, o.verb, 'brass'));
        // the first player is a real long note from Iowa when held, a real short one from the Philharmonia when not
        // (when those are here); the second keeps the studio recordings, so the two never sound alike
        const tier = quiet ? 'p' : lvl > 0.9 ? 'f' : 'm', lens = long ? ['z', 'e', 'f', 'd', 'c'] : ['a', 'b', 'c', 'z'];
        const better = k === 0 ? (long ? ['iowa', 'private'] : ['private', 'iowa']).map((n) => `../${n}/${inst}`).find((key) => lib[key] && [...lib[key].notes.keys()].some((n) => Math.abs(n - m) <= 2)) : null;
        const smp = better ? pick(better, m, [tier, ...'fmp'.replace(tier, '')].flatMap((t) => lens.map((l) => t + l)))
          : pick(inst, m, long ? ['sus', 'v3', 'v4'] : quiet ? ['v1', 'v2'] : lvl > 0.9 ? ['v3', 'v4', 'v2'] : ['v2', 'v1', 'v3']); if (!smp) continue;
        // those recordings are much louder than the studio ones: matched to the layer they stand in for (measured)
        const bg = better ? BETTER_GAIN[inst][long ? 1 : 0] * { f: 1, m: 2.2, p: 3 }[smp.url.split('-').at(-2)[0]] : 1;
        note(p.input, smp, at + jit(k ? 14 : 6), { dur: long ? len - 0.03 : 0.35, rel: long ? 0.22 : 0.12, a: long ? (quiet ? 0.12 : 0.03) : 0, det: (k ? 7 : -4) + cents(4), swell: long,
          vib: long && k === 0 && len > 0.9 && !better ? [9, 5, Math.min(0.5, len * 0.4), true] : null, g: (inst === 'trombone' ? 0.85 : 0.75) * 0.62 * (quiet && long ? 0.8 : 1) * bg });
      }
    });
  }
  // ---- the piano: VCSL's Steinway B (round 19), sustain pedal down, three strengths. The strength of the
  // step and the track's level choose the recording (a soft note is a softer, darker sound, not a loud one
  // turned down); notes of a chord land a few milliseconds apart, the hand never quite together
  function piano(ms, o, at, len) {
    const p = part(`piano|${o.vol}|${o.pan}|${o.verb}`, () => { const input = gain(1); chain(input, biq('highpass', 30), gain(0.55)).connect(S.strip(o.vol, o.pan, o.verb)); return { input }; });
    const v = o.gain ?? 0.8, lay = v > 0.62 ? ['f', 'm'] : v > 0.38 ? ['m', 'f'] : ['p', 'm'], g = { f: 1, m: 0.78, p: 0.6 }[lay[0]];
    [...ms].sort((a, b) => a - b).forEach((m, i) => {
      const smp = pick('piano', m, lay); if (!smp) return;
      note(p.input, smp, at + i * 0.006 + jit(4), { dur: Math.max(0.15, (len ?? 1.2) - 0.02), rel: 0.35, det: cents(2), g: g / Math.max(1, v) });
    });
  }

  return {
    // every sound the song uses (track ids such as 'R:880'), before it plays
    prepare(ids) {
      const top = Math.max(-Infinity, ...ids.filter((id) => id.startsWith('R:')).map((id) => midiOf(+id.slice(2).split(',')[0])));
      leadShift = top > 86.5 ? -12 : 0;
    },
    takes: (kind) => !!INST_OF[kind] && !(kind === 'B:' && opt.oldBass),
    // every file the studio pass may use for these kinds of sound, to load before the render
    urls(kinds) {
      const out = new Set([BASE + 'ir/cab-4x12.wav']);
      for (const k of kinds) for (const inst of [...libOf(k), ...(k === 'T:' ? Object.keys(lib).filter((x) => x.startsWith('../')) : [])]) for (const key of idx[inst] || []) out.add(url(inst, key));
      return [...out];
    },
    // fs: the notes in Hz, already at the register the sound plays in
    play(kind, fs, o) {
      const ms = fs.map(midiOf), lvl = o.vol ? Math.min(1, o.gain / o.vol) : 1, at = o.at ?? ctx.currentTime;
      if (kind === 'S:' || kind === 'X:') sax(kind, ms, o, at, lvl, o.len);
      else if (kind === 'T:') brass(ms, o, at, lvl, o.len);
      else if (kind === 'B:') bass(ms, o, at, lvl, o.len);
      else if (kind === 'K:') piano(ms, o, at, o.len);
      else guitar(kind, ms, o, at, lvl, o.len);
    },
  };
}
