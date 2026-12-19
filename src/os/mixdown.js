// src/os/mixdown.js
// The mixer's export: the song (or one section) rendered on the studio pass with the mixer's settings,
// and, with "real amp models" on, every guitar track played through a Neural Amp Modeler capture of a
// real amp (nam.js, in Web Workers), the same way tools/studio/render_nam.py makes the studio MP3s:
//   - the song without those guitar tracks, rendered as usual
//   - each guitar track rendered with the WebAudio amp, only to measure its level and left/right place
//   - each guitar track rendered "direct" (studio option guitarDI: no amp, double-tracked takes hard
//     left and right), each channel through its capture, its after-amp effects, set to the measured
//     level, a small room (and on leads an echo), then mixed back
//   - the whole brought to about the loudness of the studio MP3s, with a limiter so it never clips
// Saved as an MP3 (lamejs, LGPL, src/vendor/) or a WAV if that cannot load.

import { AMP_CHOICES, CAPTURES, NAM_DIR, FX, ampFor, GUITAR_KINDS } from './amps.js';
import { MIX_DEFAULT, toWav } from './drums.js';

const RATE = 48000;            // the captures' own rate
const DI_PEAK_DB = -8;         // the direct signal's loudest moment, about where a guitar with humbuckers sits
const MONO = ['R:', 'N:'];     // single-note lines: one player, one channel through the amp, then placed

const rms = (chs) => { let s = 0, n = 0; for (const c of chs) { for (let i = 0; i < c.length; i++) s += c[i] * c[i]; n += c.length; } return Math.sqrt(s / Math.max(1, n)) + 1e-12; };
const peak = (chs) => { let p = 0; for (const c of chs) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; } return p; };
const chans = (buf) => [buf.getChannelData(0), buf.getChannelData(buf.numberOfChannels > 1 ? 1 : 0)];

// the groups that play under a mix, with solo worked out, and each one's mix settings
function playing(m) {
  const mix = m.state.mix || {}, anySolo = Object.values(mix).some((g) => g.solo);
  return m.mixGroups().map((g) => ({ ...g, set: { ...MIX_DEFAULT, ...(mix[g.key] || {}) } }))
    .filter((g) => (anySolo ? g.set.solo : !g.set.mute));
}
// a mix where only these groups play (keys), each with its own settings
function only(m, keys) {
  const mix = m.state.mix || {}, out = {};
  for (const g of m.mixGroups()) out[g.key] = { ...MIX_DEFAULT, ...(mix[g.key] || {}), solo: false, mute: !keys.includes(g.key) };
  return out;
}

// ---- the amp models, in a pool of workers
const capCache = new Map();
const capText = (file) => {
  if (!capCache.has(file)) capCache.set(file, fetch(NAM_DIR + encodeURIComponent(file)).then((r) => { if (!r.ok) throw new Error('amp model ' + file); return r.text(); }));
  return capCache.get(file);
};
function pool(size) {
  const workers = Array.from({ length: size }, () => new Worker(new URL('./nam.js', import.meta.url), { type: 'module' }));
  let id = 0;
  const free = [...workers], waiting = [];
  const run = (w, job) => new Promise((res, rej) => {
    const my = ++id;
    w.onmessage = (e) => { if (e.data.id !== my) return; if (e.data.p != null) job.onP?.(e.data.p); else if (e.data.err) rej(new Error(e.data.err)); else res(e.data.y); };
    w.onerror = (e) => rej(new Error(e.message || 'amp worker failed'));
    w.postMessage({ id: my, url: job.url, nam: job.nam, x: job.x }, [job.x.buffer]);
  });
  return {
    async go(job) {
      const w = free.pop() || await new Promise((r) => waiting.push(r));
      try { return await run(w, job); } finally { const next = waiting.shift(); if (next) next(w); else free.push(w); }
    },
    close() { workers.forEach((w) => w.terminate()); },
  };
}

// ---- after the amp: effects as WebAudio nodes, offline
async function offline(chs, build) {
  const n = chs[0].length, ctx = new OfflineAudioContext(2, n, RATE), b = ctx.createBuffer(2, n, RATE);
  b.copyToChannel(chs[0], 0); b.copyToChannel(chs[1] || chs[0], 1);
  const src = ctx.createBufferSource(); src.buffer = b;
  build(ctx, src).connect(ctx.destination); src.start();
  return chans(await ctx.startRendering()).map((c) => c.slice());
}
function fxChain(ctx, src, fxName, tone) {
  let at = src;
  const add = (node) => { at.connect(node); at = node; return node; };
  const biq = (type, f, q, g) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q != null) x.Q.value = q; if (g != null) x.gain.value = g; return add(x); };
  for (const f of FX[fxName] || []) {
    if (f.comp) { const [th, ra, a, r, mk] = f.comp, c = ctx.createDynamicsCompressor(); c.threshold.value = th; c.ratio.value = ra; c.attack.value = a; c.release.value = r; c.knee.value = 6; add(c); const g = ctx.createGain(); g.gain.value = Math.pow(10, mk / 20); add(g); }
    if (f.highpass) biq('highpass', f.highpass);
    if (f.lowpass) biq('lowpass', f.lowpass);
    if (f.lowshelf) biq('lowshelf', f.lowshelf[0], null, f.lowshelf[1]);
    if (f.peak) biq('peaking', f.peak[0], f.peak[1], f.peak[2]);
    if (f.highshelf) biq('highshelf', f.highshelf[0], null, f.highshelf[1]);
  }
  if (tone) { biq('lowshelf', 250, null, -tone / 2); biq('highshelf', 2800, null, tone); }
  return at;
}
// a small room: two decaying noise tails, one per side, darker as they fade (seeded, so renders repeat)
let ROOM = null;
function roomIR() {
  if (ROOM) return ROOM;
  let st = 7; const rnd = () => { st = (st + 0x6d2b79f5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; };
  const n = Math.round(RATE * 1.4), a = Math.exp(-2 * Math.PI * 5000 / RATE);
  ROOM = [0, 1].map(() => { const c = new Float32Array(n); let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const x = rnd() * Math.exp(-i / RATE * 4.5); y1 = (1 - a) * x + a * y1; y2 = (1 - a) * y1 + a * y2; c[i] = y2; } return c; });
  return ROOM;
}
async function room(chs, wet) {
  const ir = roomIR();
  const w = await offline(chs, (ctx, src) => { const cv = ctx.createConvolver(); cv.normalize = false; const b = ctx.createBuffer(2, ir[0].length, RATE); b.copyToChannel(ir[0], 0); b.copyToChannel(ir[1], 1); cv.buffer = b; src.connect(cv); return cv; });
  const g = wet * rms(chs) / rms(w);
  return chs.map((c, k) => { const o = new Float32Array(c.length); for (let i = 0; i < c.length; i++) o[i] = c[i] + w[k][i] * g; return o; });
}
// a dotted-eighth-ish echo on leads, as the WebAudio lead has (0.33 s, then 0.66 s, quieter)
function echo(x) { const a = Math.round(0.33 * RATE), b = Math.round(0.66 * RATE), y = Float32Array.from(x); for (let i = a; i < x.length; i++) y[i] += 0.22 * x[i - a] + (i >= b ? 0.07 * x[i - b] : 0); return y; }

// ---- the master: loudness about that of the studio MP3s, then a limiter so peaks stay under -1.5 dB
function master(chs) {
  const n = chs[0].length, blk = Math.round(RATE * 0.4), hop = Math.round(RATE * 0.1), lv = [];
  for (let s = 0; s + blk <= n; s += hop) { let e = 0; for (const c of chs) for (let i = s; i < s + blk; i++) e += c[i] * c[i]; lv.push(e / (2 * blk)); }
  // the loudness of the parts that play (a gate, as loudness meters use), aiming at about -13 dB RMS (about -11 LUFS, as the studio MP3s)
  const abs = lv.filter((e) => e > 1e-8), mean0 = abs.reduce((a, b) => a + b, 0) / Math.max(1, abs.length);
  const rel = abs.filter((e) => e > mean0 * 0.1), mean = rel.reduce((a, b) => a + b, 0) / Math.max(1, rel.length);
  const gain = Math.min(8, Math.pow(10, -13 / 20) / Math.sqrt(mean || 1e-8));
  // a look-ahead limiter: 3 ms ahead, quick down, 80 ms back up
  const ceil = 0.84, look = Math.round(RATE * 0.003), relK = Math.exp(-1 / (RATE * 0.08));
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(chs[0][i]), Math.abs(chs[1][i])) * gain; need[i] = a > ceil ? ceil / a : 1; }
  // the smallest gain needed over the look-ahead window, then smoothed
  const out = [new Float32Array(n), new Float32Array(n)]; let g = 1;
  const q = []; // a monotonic queue for the window minimum
  for (let i = 0; i < n + look; i++) {
    if (i < n) { while (q.length && need[q[q.length - 1]] >= need[i]) q.pop(); q.push(i); }
    const j = i - look; if (j < 0) continue;
    while (q[0] < j) q.shift();
    const want = need[q[0]];
    g = want < g ? want : want + (g - want) * relK;
    for (let c = 0; c < 2; c++) out[c][j] = Math.max(-ceil, Math.min(ceil, chs[c][j] * gain * g));
  }
  return out;
}

// ---- files
let lameP = null;
const loadLame = () => (lameP ||= new Promise((res, rej) => {
  if (window.lamejs) return res(window.lamejs);
  const s = document.createElement('script'); s.src = new URL('../vendor/lame.min.js', import.meta.url).href;
  s.onload = () => (window.lamejs ? res(window.lamejs) : rej(new Error('no lamejs'))); s.onerror = () => rej(new Error('lamejs did not load'));
  document.head.appendChild(s);
}));
export async function toMp3(chs, rate = RATE, kbps = 192) {
  const lame = await loadLame(), enc = new lame.Mp3Encoder(2, rate, kbps), parts = [], B = 1152 * 8;
  const i16 = (c, s, e) => { const o = new Int16Array(e - s); for (let i = s; i < e; i++) { const v = Math.max(-1, Math.min(1, c[i])); o[i - s] = v < 0 ? v * 32768 : v * 32767; } return o; };
  for (let s = 0; s < chs[0].length; s += B) {
    const e = Math.min(chs[0].length, s + B), d = enc.encodeBuffer(i16(chs[0], s, e), i16(chs[1], s, e));
    if (d.length) parts.push(new Uint8Array(d));
    if ((s / B) % 40 === 0) await new Promise((r) => setTimeout(r, 0));   // let the page breathe
  }
  const end = enc.flush(); if (end.length) parts.push(new Uint8Array(end));
  return new Blob(parts, { type: 'audio/mpeg' });
}
function wavOf(chs) {
  const ctx = new OfflineAudioContext(2, chs[0].length, RATE), b = ctx.createBuffer(2, chs[0].length, RATE);
  b.copyToChannel(chs[0], 0); b.copyToChannel(chs[1], 1); return toWav(b);
}

// Export the song in the pad with its mix. opts: realAmps (true: the amp models; slower), bars (one
// section: m.sectionBars(i)), studio (true: the studio pass; false: the live sounds), onStep(text,
// fraction). Returns { blob, ext, seconds, notes }.
export async function exportMaster(m, { realAmps = true, bars, studio = true, onStep = () => {}, mp3 = true } = {}) {
  const t0 = performance.now(), notes = [];
  const rig = m.state.rig || {}, mix = m.state.mix || {};
  const effKind = (g) => g.set.inst || g.kind;
  const here = m.groupsIn(bars), groups = playing(m).filter((g) => here.has(g.key));
  const amped = realAmps && studio ? groups.filter((g) => !g.drum && GUITAR_KINDS.includes(effKind(g)) && ampFor(g.set.amp, effKind(g), rig.guitarAmp, g.key) !== 'none') : [];
  const cache = new Map();   // recordings decoded once for every render of this export
  const opts = (mixUse, di) => ({ studio: studio ? (di ? { guitarDI: true } : true) : false, rate: RATE, mix: mixUse, bars, cache });
  // 1. everything except the amped guitars
  onStep('Recording the band', 0.02);
  const restKeys = groups.filter((g) => !amped.includes(g)).map((g) => g.key);
  let sum = chans(await m.render(opts(only(m, restKeys)))).map((c) => c.slice());
  const n = sum[0].length;
  if (!amped.length) notes.push(studio ? 'Guitars through the studio amp (no amp models)' : 'Live sounds');
  // 2. each amped guitar track: measured, direct, through its amp
  const P = pool(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)));
  // each guitar track is recorded in turn; its trip through the amp runs in the workers while the
  // next one records
  const prog = new Map(), jobs = [];
  const tell = (t) => { let a = 0; for (const v of prog.values()) a += v; onStep(t, 0.08 + 0.87 * a / Math.max(1, amped.length)); };
  try {
    for (const g of amped) {
      const kind = effKind(g), choice = ampFor(g.set.amp, kind, rig.guitarAmp, g.key), A = AMP_CHOICES[choice], file = CAPTURES[A.cap], amp = A.name.split(': ').pop();
      prog.set(g.key, 0); tell(`${g.name}: recording`);
      const wet = chans(await m.render(opts(only(m, [g.key]), false))).map((c) => c.slice(0, n));
      if (rms(wet) < 1e-4) { prog.set(g.key, 1); continue; }
      const di = chans(await m.render(opts(only(m, [g.key]), true))).map((c) => c.slice(0, n));
      prog.set(g.key, 0.2); tell(`${g.name}: through the ${amp}`);
      jobs.push((async () => {
        const mono = MONO.includes(kind);
        const ins = mono ? [Float32Array.from(di[0], (v, i) => v + di[1][i])] : di;
        const gdb = DI_PEAK_DB + (g.set.drive || 0) - 20 * Math.log10(peak(ins) + 1e-12), k = Math.pow(10, gdb / 20);
        const nam = file ? await capText(file) : null, ps = ins.map(() => 0);
        let src = ins.map((x) => Float32Array.from(x, (v) => v * k));
        // a pedal in front (pre): its output goes into the amp as it comes out, as render_nam.py does
        if (A.pre) { const pf = CAPTURES[A.pre], pn = await capText(pf); src = await Promise.all(src.map((x) => P.go({ url: pf, nam: pn, x, onP: () => {} }))); }
        let outs = !file ? src : await Promise.all(src.map((x, c) => P.go({ url: file, nam, x,
          onP: (p) => { ps[c] = p; prog.set(g.key, 0.2 + 0.75 * ps.reduce((a, b) => a + b, 0) / ps.length); tell('Guitars through the amp models'); } })));
        if (mono) {
          // one player: the echo, then placed left to right as the WebAudio part was
          const y = echo(outs[0]), sl = rms([wet[0]]), sr = rms([wet[1]]), h = Math.hypot(sl, sr) || 1;
          outs = [Float32Array.from(y, (v) => v * sl / h), Float32Array.from(y, (v) => v * sr / h)];
        } else if (outs.length === 1) outs = [outs[0], outs[0]];
        if (A.fx || g.set.tone) outs = await offline(outs, (ctx, src) => fxChain(ctx, src, A.fx, g.set.tone));
        const lv = rms(wet) / rms(outs); outs = outs.map((c) => Float32Array.from(c, (v) => v * lv));
        outs = await room(outs, mono ? 0.2 : /clean|squash|funk|jazz|acoustic/.test(choice) ? 0.3 : 0.12);
        for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) sum[c][i] += outs[c][i] || 0;
        prog.set(g.key, 1);
        return `${g.name}: ${A.name}${g.set.drive ? `, drive ${g.set.drive > 0 ? '+' : ''}${g.set.drive} dB` : ''}${g.set.tone ? `, tone ${g.set.tone > 0 ? '+' : ''}${g.set.tone}` : ''}`;
      })());
    }
    tell('Guitars through their amps');
    notes.push(...await Promise.all(jobs));
  } finally { P.close(); }
  onStep('Mastering', 0.95);
  const out = master(sum);
  onStep('Saving the file', 0.97);
  let blob, ext = 'wav';
  if (mp3) try { blob = await toMp3(out); ext = 'mp3'; } catch (e) { notes.push('MP3 maker did not load, saved as WAV'); }
  if (!blob) blob = wavOf(out);
  onStep('Done', 1);
  return { blob, ext, seconds: (performance.now() - t0) / 1000, length: n / RATE, notes };
}
