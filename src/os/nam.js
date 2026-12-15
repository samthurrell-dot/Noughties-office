// src/os/nam.js
// A real amp in the browser: runs a Neural Amp Modeler capture (a .nam file, the "WaveNet" kind, file
// format 0.5) on a guitar signal recorded "direct". The same sums as tools/studio/namrun.py (PyTorch),
// written out by hand so the page needs nothing from outside the repo. Slower than real time on most
// machines, so it is used to render a whole part offline, never live.
//
// The network (as in neural-amp-modeler 0.10, models/wavenet.py): one or more "layer arrays". Each
// array changes the channel count (a 1x1 "rechannel"), then runs a stack of layers, each a dilated
// causal convolution (kernel 3) plus a 1x1 "input mixer" of the dry signal, a tanh, a 1x1 back into
// the running signal (a residual), and the tanh output summed into a "head". The head of one array is
// mixed down (1x1) and carried into the next; the last head, scaled, is the amp's output.
//
// Weights in the file, in order, per Conv1d: weight (out, in, kernel) flattened, then bias if it has one.

// tanh as a 7/6 rational function, within about 1e-6 of Math.tanh up to |x| 4.97, then held at +-1;
// about four times quicker than Math.tanh, which matters at 200+ calls per sample
function tanhFast(x) {
  if (x > 4.97) return 1; if (x < -4.97) return -1;
  const x2 = x * x;
  return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
}

export function loadNam(json) {
  const j = typeof json === 'string' ? JSON.parse(json) : json;
  if ((j.architecture || 'WaveNet') !== 'WaveNet') throw new Error('only WaveNet captures are handled');
  const c = j.config, w = Float32Array.from(j.weights);
  if (c.head) throw new Error('captures with a separate head are not handled');
  let i = 0;
  const take = (n) => { const a = w.subarray(i, i + n); i += n; return a; };
  const arrays = c.layers.map((L) => {
    if (L.gated) throw new Error('gated captures are not handled');
    if (L.kernel_size !== 3) throw new Error('kernel 3 only');
    const C = L.channels;
    const A = { C, inSize: L.input_size, head: L.head_size, rechannel: take(C * L.input_size), layers: [] };
    for (const d of L.dilations) {
      A.layers.push({ d, conv: take(C * C * 3), convB: take(C), mix: take(C * L.condition_size), w1: take(C * C), b1: take(C) });
    }
    A.headW = take(L.head_size * C);
    A.headB = L.head_bias ? take(L.head_size) : null;
    return A;
  });
  const headScale = c.head_scale;
  if (i !== w.length - 1) throw new Error(`weights: read ${i} of ${w.length - 1}`);
  const receptive = 1 + arrays.reduce((s, A) => s + A.layers.reduce((t, l) => t + 2 * l.d, 0), 0);
  return { arrays, headScale, receptive, sampleRate: j.sample_rate || 48000 };
}

// each channel's last H samples move to the front of its row, as the history for the next block
function shift(s, C, B) { const W = s.H + B; for (let o = 0; o < C; o++) s.buf.copyWithin(o * W, o * W + B, o * W + B + s.H); }

// Run the capture over a whole signal (Float32Array, the model's sample rate). onProgress(0..1) is
// called now and then.
export function runNam(model, input0, onProgress, B = 2048) {
  // silence first, long enough to fill every layer's history as the amp would be at rest (biases make
  // its resting state not zero), then dropped
  const P = Math.ceil(model.receptive / B) * B, input = new Float32Array(P + input0.length);
  input.set(input0, P);
  const n = input.length, out = new Float32Array(n);
  // per layer: its input, with the history the dilated convolution needs in front
  const state = model.arrays.map((A) => A.layers.map((l) => ({ H: 2 * l.d, buf: new Float32Array(A.C * (2 * l.d + B)) })));
  const z = new Float32Array(B);
  const act = model.arrays.map((A) => new Float32Array(A.C * B));
  const heads = model.arrays.map((A) => new Float32Array(A.C * B));   // the head sum before its 1x1, per array
  const carry = model.arrays.map((A) => new Float32Array(A.head * B)); // the head after its 1x1, into the next
  const resid = model.arrays.map((A) => new Float32Array(A.C * B));    // the last layer's running signal
  const cond = new Float32Array(B);
  // silence is skipped: once a part has been quiet for longer than the amp's memory, the amp is at
  // rest, exactly as after the silence at the start, so that state is put back and its resting output
  // written, with no sums (most parts rest for whole sections)
  const nb = Math.ceil(n / B), loud = new Uint8Array(nb), back = Math.ceil(model.receptive / B);
  for (let b = 0; b < nb; b++) { const e = Math.min(n, (b + 1) * B); for (let i = b * B; i < e; i++) if (input[i] > 1e-6 || input[i] < -1e-6) { loud[b] = 1; break; } }
  let rest = null, atRest = false;
  for (let s0 = 0; s0 < n; s0 += B) {
    const m = Math.min(B, n - s0), bi = s0 / B;
    if (s0 === P) rest = { bufs: state.map((A) => A.map((l) => l.buf.slice())), y: out[P - 1] };
    if (rest && s0 >= P) {
      let quiet = true; for (let b = Math.max(0, bi - back); b <= bi; b++) if (loud[b]) { quiet = false; break; }
      if (quiet) {
        if (!atRest) { state.forEach((A, a) => A.forEach((l, i) => l.buf.set(rest.bufs[a][i]))); atRest = true; }
        out.fill(rest.y, s0, s0 + m);
        if (onProgress && bi % 16 === 0) onProgress(s0 / n);
        continue;
      }
      atRest = false;
    }
    cond.fill(0); cond.set(input.subarray(s0, s0 + m));
    let prev = null, prevC = 1;   // the input to this array: the dry signal, then the last array's residual
    for (let a = 0; a < model.arrays.length; a++) {
      const A = model.arrays[a], C = A.C, St = state[a], head = heads[a];
      head.fill(0);
      // the rechannel straight into the first layer's buffer (after its history)
      {
        const s = St[0], W = s.H + B, x = s.buf;
        shift(s, C, B);   // keep the last H samples as history
        for (let o = 0; o < C; o++) {
          const base = o * W + s.H;
          if (!prev) { const r = A.rechannel[o]; for (let t = 0; t < B; t++) x[base + t] = r * cond[t]; }
          else {
            for (let t = 0; t < B; t++) x[base + t] = 0;
            for (let q = 0; q < prevC; q++) { const r = A.rechannel[o * prevC + q], pb = q * B; for (let t = 0; t < B; t++) x[base + t] += r * prev[pb + t]; }
          }
        }
      }
      for (let li = 0; li < A.layers.length; li++) {
        const L = A.layers[li], s = St[li], W = s.H + B, x = s.buf, d = L.d, ac = act[a];
        for (let o = 0; o < C; o++) {
          const bo = L.convB[o], mo = L.mix[o];
          for (let t = 0; t < B; t++) z[t] = bo + mo * cond[t];
          for (let q = 0; q < C; q++) {
            const k = (o * C + q) * 3, w0 = L.conv[k], w1 = L.conv[k + 1], w2 = L.conv[k + 2];
            const b2 = q * W + s.H, b1 = b2 - d, b0 = b2 - 2 * d;
            for (let t = 0; t < B; t++) z[t] += w0 * x[b0 + t] + w1 * x[b1 + t] + w2 * x[b2 + t];
          }
          const ab = o * B;
          for (let t = 0; t < B; t++) { const v = tanhFast(z[t]); ac[ab + t] = v; head[ab + t] += v; }
        }
        // the residual: into the next layer's buffer, or kept as this array's output
        let dst, dW, dH;
        if (li + 1 < A.layers.length) { const ns = St[li + 1]; shift(ns, C, B); dst = ns.buf; dW = ns.H + B; dH = ns.H; }
        else { dst = resid[a]; dW = B; dH = 0; }
        for (let o = 0; o < C; o++) {
          const db = o * dW + dH, xb = o * W + s.H, bo = L.b1[o];
          for (let t = 0; t < B; t++) dst[db + t] = x[xb + t] + bo;
          for (let q = 0; q < C; q++) { const wv = L.w1[o * C + q], qb = q * B; for (let t = 0; t < B; t++) dst[db + t] += wv * ac[qb + t]; }
        }
      }
      // the head: 1x1 down to head_size, plus what the last array carried
      const hc = carry[a], hs = A.head;
      for (let o = 0; o < hs; o++) {
        const ob = o * B, hb = A.headB ? A.headB[o] : 0;
        for (let t = 0; t < B; t++) hc[ob + t] = hb;
        for (let q = 0; q < C; q++) { const wv = A.headW[o * C + q], qb = q * B; for (let t = 0; t < B; t++) hc[ob + t] += wv * head[qb + t]; }
      }
      if (a > 0) {
        // the previous array's head (already mixed down) joins this array's head sum before its 1x1;
        // done here by linearity: W*(h_prev + h) = W*h_prev + W*h
        const pc = carry[a - 1];
        for (let o = 0; o < hs; o++) {
          const ob = o * B;
          for (let q = 0; q < C; q++) { const wv = A.headW[o * C + q], qb = q * B; for (let t = 0; t < B; t++) hc[ob + t] += wv * pc[qb + t]; }
        }
      }
      prev = resid[a]; prevC = C;
    }
    const last = carry[model.arrays.length - 1];
    for (let t = 0; t < m; t++) out[s0 + t] = model.headScale * last[t];
    if (onProgress && bi % 16 === 0) onProgress(s0 / n);
  }
  if (onProgress) onProgress(1);
  return out.slice(P);
}

// as a worker: post { nam: <the .nam JSON or text>, x: Float32Array }, get back { y } (and { p } on the way)
if (typeof self !== 'undefined' && typeof window === 'undefined' && typeof self.postMessage === 'function') {
  const cache = new Map();
  self.onmessage = (e) => {
    const { id, nam, url, x } = e.data;
    try {
      let model = cache.get(url);
      if (!model) { model = loadNam(nam); if (url) cache.set(url, model); }
      const y = runNam(model, x, (p) => self.postMessage({ id, p }));
      self.postMessage({ id, y }, [y.buffer]);
    } catch (err) { self.postMessage({ id, err: String(err && err.message || err) }); }
  };
}
