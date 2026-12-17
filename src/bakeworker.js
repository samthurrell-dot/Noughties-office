// src/bakeworker.js
// The light bake on the CPU, one worker per core. The GPU version (BAKE_FS in shaders.js) lost
// the WebGL context on this PC's Intel chip inside its tracing loop, so the same path tracer runs
// here in plain JavaScript instead: the room is fewer than 128 boxes, spheres and cylinders, so a
// small bounding-volume tree over them makes each ray cost a dozen or so tests.
// Message in:  { prims: Float32Array (20 floats a primitive, as primTexture), n, light, texels:
//                Float32Array (px py pz nx ny nz per texel), samples, bounces, seed }
// Message out: { out: Float32Array, 30 per texel: for each layer (lamps, sky, sun, monitor, lava) the
//                direct rgb then the bounced rgb } and { progress }.

let P, NP, BV, L;           // primitives, count, tree, light settings
let rs = 1;
function rnd() { rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5; return (rs >>> 0) / 4294967296; }

// ---- per primitive: type, centre, size, alpha, axes, glow, colour, and a world box
function prep(data, n) {
  P = [];
  for (let i = 0; i < n; i++) {
    const o = i * 20, d = data;
    const X = [d[o + 8], d[o + 9], d[o + 10]], Y = [d[o + 12], d[o + 13], d[o + 14]];
    const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
    const type = Math.round(d[o]), c = [d[o + 1], d[o + 2], d[o + 3]], s = [d[o + 4], d[o + 5], d[o + 6]];
    const ls = type === 0 ? s : type === 1 ? [s[0], s[0], s[0]] : [s[0], s[1], s[0]];
    const ext = [0, 1, 2].map((k) => Math.abs(X[k]) * ls[0] + Math.abs(Y[k]) * ls[1] + Math.abs(Z[k]) * ls[2] + 1e-4);
    P.push({ type, c, s, alpha: d[o + 7], X, Y, Z, glow: d[o + 11], col: [d[o + 16], d[o + 17], d[o + 18]],
      lo: [c[0] - ext[0], c[1] - ext[1], c[2] - ext[2]], hi: [c[0] + ext[0], c[1] + ext[1], c[2] + ext[2]], id: i });
  }
  NP = n;
  BV = build(P.slice());
}
function build(list) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of list) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.lo[k]); hi[k] = Math.max(hi[k], p.hi[k]); }
  if (list.length <= 3) return { lo, hi, leaf: list };
  const ax = [0, 1, 2].reduce((a, k) => (hi[k] - lo[k] > hi[a] - lo[a] ? k : a), 0);
  list.sort((a, b) => (a.lo[ax] + a.hi[ax]) - (b.lo[ax] + b.hi[ax]));
  const m = list.length >> 1;
  return { lo, hi, a: build(list.slice(0, m)), b: build(list.slice(m)) };
}
function boxHit(lo, hi, o, inv, tmax) {
  let t0 = 0, t1 = tmax;
  for (let k = 0; k < 3; k++) {
    let a = (lo[k] - o[k]) * inv[k], b = (hi[k] - o[k]) * inv[k];
    if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a; if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  return true;
}
// one primitive in its own frame: returns t, sets HN (world normal before facing) or -1
const HN = [0, 0, 0];
function hitPrim(p, ro, rd) {
  const d0 = ro[0] - p.c[0], d1 = ro[1] - p.c[1], d2 = ro[2] - p.c[2];
  const X = p.X, Y = p.Y, Z = p.Z, b = p.s;
  const o = [d0 * X[0] + d1 * X[1] + d2 * X[2], d0 * Y[0] + d1 * Y[1] + d2 * Y[2], d0 * Z[0] + d1 * Z[1] + d2 * Z[2]];
  const r = [rd[0] * X[0] + rd[1] * X[1] + rd[2] * X[2], rd[0] * Y[0] + rd[1] * Y[1] + rd[2] * Y[2], rd[0] * Z[0] + rd[1] * Z[1] + rd[2] * Z[2]];
  let t = -1, nx = 0, ny = 0, nz = 0;
  if (p.type === 0) {
    let tn = -1e9, tf = 1e9, an = 0, af = 0;
    for (let k = 0; k < 3; k++) {
      const iv = 1 / r[k]; let a = (-b[k] - o[k]) * iv, c = (b[k] - o[k]) * iv;
      if (a > c) { const q = a; a = c; c = q; }
      if (a > tn) { tn = a; an = k; } if (c < tf) { tf = c; af = k; }
    }
    if (tn <= tf && tf > 1e-4) {
      const n = [0, 0, 0];
      if (tn > 1e-4) { t = tn; n[an] = -Math.sign(r[an]); } else { t = tf; n[af] = Math.sign(r[af]); }
      nx = n[0]; ny = n[1]; nz = n[2];
    }
  } else if (p.type === 1) {
    const bb = o[0] * r[0] + o[1] * r[1] + o[2] * r[2], c = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - b[0] * b[0];
    let h = bb * bb - c;
    if (h > 0) { h = Math.sqrt(h); let t0 = -bb - h; if (t0 < 1e-4) t0 = -bb + h; if (t0 > 1e-4) { t = t0; nx = (o[0] + r[0] * t) / b[0]; ny = (o[1] + r[1] * t) / b[0]; nz = (o[2] + r[2] * t) / b[0]; } }
  } else {
    const A = r[0] * r[0] + r[2] * r[2], B = o[0] * r[0] + o[2] * r[2], C = o[0] * o[0] + o[2] * o[2] - b[0] * b[0];
    let h = B * B - A * C;
    if (h > 0 && A > 1e-9) {
      h = Math.sqrt(h);
      for (let s = 0; s < 2; s++) {
        const tc = (-B + (s === 0 ? -h : h)) / A;
        if (tc > 1e-4 && Math.abs(o[1] + r[1] * tc) < b[1]) { t = tc; nx = (o[0] + r[0] * tc) / b[0]; ny = 0; nz = (o[2] + r[2] * tc) / b[0]; break; }
      }
    }
    if (p.type === 2 && Math.abs(r[1]) > 1e-9) {
      for (let s = 0; s < 2; s++) {
        const yy = s === 0 ? -b[1] : b[1], tc = (yy - o[1]) / r[1];
        const qx = o[0] + r[0] * tc, qz = o[2] + r[2] * tc;
        if (tc > 1e-4 && (t < 0 || tc < t) && qx * qx + qz * qz < b[0] * b[0]) { t = tc; nx = 0; ny = Math.sign(yy); nz = 0; }
      }
    }
  }
  if (t < 0) return -1;
  HN[0] = X[0] * nx + Y[0] * ny + Z[0] * nz; HN[1] = X[1] * nx + Y[1] * ny + Z[1] * nz; HN[2] = X[2] * nx + Y[2] * ny + Z[2] * nz;
  return t;
}
// closest hit (or any hit when any is true); returns { t, id, n }
const HIT = { t: 0, id: -1, n: [0, 0, 0] };
const STACK = [];
function trace(ro, rd, tmax, any) {
  HIT.t = tmax; HIT.id = -1;
  const inv = [1 / rd[0], 1 / rd[1], 1 / rd[2]];
  STACK.length = 0; STACK.push(BV);
  while (STACK.length) {
    const nd = STACK.pop();
    if (!boxHit(nd.lo, nd.hi, ro, inv, HIT.t)) continue;
    if (nd.leaf) {
      for (const p of nd.leaf) {
        const t = hitPrim(p, ro, rd);
        if (t < 0 || t >= HIT.t) continue;
        if (p.alpha < 1 && rnd() > p.alpha) continue;   // see-through foliage stops only some rays
        HIT.t = t; HIT.id = p.id;
        const f = HN[0] * rd[0] + HN[1] * rd[1] + HN[2] * rd[2] > 0 ? -1 : 1;
        HIT.n[0] = HN[0] * f; HIT.n[1] = HN[1] * f; HIT.n[2] = HN[2] * f;
        if (any) return HIT;
      }
    } else { STACK.push(nd.a, nd.b); }
  }
  return HIT;
}
function visible(p, q) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], Ld = Math.hypot(d[0], d[1], d[2]);
  d[0] /= Ld; d[1] /= Ld; d[2] /= Ld;
  return trace(p, d, Ld - 2e-3, true).id < 0;
}
function cosineDir(n) {
  const u = rnd(), v = rnd(), r = Math.sqrt(u), a = 2 * Math.PI * v;
  let t = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]];
  const tl = Math.hypot(t[0], t[1], t[2]); t = [t[0] / tl, t[1] / tl, t[2] / tl];
  const bt = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  const ca = r * Math.cos(a), sa = r * Math.sin(a), cz = Math.sqrt(Math.max(0, 1 - u));
  const d = [t[0] * ca + bt[0] * sa + n[0] * cz, t[1] * ca + bt[1] * sa + n[1] * cz, t[2] * ca + bt[2] * sa + n[2] * cz];
  const l = Math.hypot(d[0], d[1], d[2]); return [d[0] / l, d[1] / l, d[2] / l];
}
// Direct light at p with normal n, as irradiance / pi, into four layers:
//   out[0..2] lamps (bulbs, glowing shades, LED strips)   out[3..5] sky through the window
//   out[6..8] the sun through the window                  out[9..11] the monitor
//   out[12..14] the lava lamp
// The sky and the sun are sampled through the window opening itself, so they arrive with no
// luck involved (a path that escapes through the window adds nothing: that light is counted here).
function lightAt(po, q, n, I, area, ceN, out, o) {
  const d = [q[0] - po[0], q[1] - po[1], q[2] - po[2]], L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], il = 1 / Math.sqrt(L2);
  const c = (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) * il;
  if (c <= 0) return;
  const ce = ceN ? -(ceN[0] * d[0] + ceN[1] * d[1] + ceN[2] * d[2]) * il : 1;
  if (ce <= 0 || !visible(po, q)) return;
  const f = area * c * ce / (Math.max(L2, 0.012) * Math.PI);
  out[o] += I[0] * f; out[o + 1] += I[1] * f; out[o + 2] += I[2] * f;
}
// the neutral sky the bake uses (the page tints it for the hour and the weather): brighter
// overhead, like an overcast sky, and a dim ground below the horizon
// (stored SKY_SCALE times stronger, so the 8-bit layer keeps its detail; the page divides it back)
function skyL(dy) { return (dy > 0 ? (1 + 2 * dy) / 3 : 0.3 * L.ground) * L.skyScale; }
// The room's lamps (bulbs, shades, LED strips) are many lights: each call picks one of them,
// more often the stronger ones, and divides by the chance it had (one shadow ray, not seven).
let LAMPS, LCDF;
function prepLamps() {
  LAMPS = [];
  for (const B of L.bulbs) LAMPS.push({ k: 0, B, w: B.I[0] + B.I[1] + B.I[2] });
  for (const S of L.leds) { S.len = Math.hypot(S.b[0] - S.a[0], S.b[1] - S.a[1], S.b[2] - S.a[2]); LAMPS.push({ k: 1, S, w: (S.I[0] + S.I[1] + S.I[2]) * S.len * 0.6 }); }
  for (const S of L.shades) LAMPS.push({ k: 2, S, w: (S.Le[0] + S.Le[1] + S.Le[2]) * 2 * Math.PI * S.r * 2 * S.hh * 0.5 });
  const tot = LAMPS.reduce((a, l) => a + l.w, 0);
  let c = 0; LCDF = LAMPS.map((l) => { l.pdf = l.w / tot; c += l.pdf; return c; });
}
const ONE = [0, 0, 0], LV = [0, 0, 0];
function direct(p, n, out) {
  out.fill(0);
  const po = [p[0] + n[0] * 2e-3, p[1] + n[1] * 2e-3, p[2] + n[2] * 2e-3];
  {
    const u = rnd(); let i = 0; while (i < LAMPS.length - 1 && u > LCDF[i]) i++;
    const l = LAMPS[i], w = 1 / l.pdf;
    if (l.k === 0) {
      const B = l.B, j = B.jitter, q = [B.c[0] + (rnd() - 0.5) * j, B.c[1] + (rnd() - 0.5) * j, B.c[2] + (rnd() - 0.5) * j];
      lightAt(po, q, n, B.I, w, null, out, 0);
    } else if (l.k === 1) {
      const S = l.S, uu = rnd(), N = S.n;
      const q = [S.a[0] + (S.b[0] - S.a[0]) * uu + N[0] * 0.004, S.a[1] + (S.b[1] - S.a[1]) * uu + N[1] * 0.004, S.a[2] + (S.b[2] - S.a[2]) * uu + N[2] * 0.004];
      lightAt(po, q, n, S.I, S.len * w, N, out, 0);
    } else {
      // a glowing fabric shade: sampled as a light (an open tube), never found by luck;
      // the outside of the tube faces out, (ca, 0, sa), and light leaves that way
      const S = l.S, a = rnd() * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), hy = (rnd() * 2 - 1) * S.hh;
      const q = [S.c[0] + ca * (S.r + 0.004), S.c[1] + hy, S.c[2] + sa * (S.r + 0.004)];
      ONE[0] = ca; ONE[2] = sa;
      lightAt(po, q, n, S.Le, 2 * Math.PI * S.r * 2 * S.hh * w, ONE, out, 0);
    }
  }
  // the window: one point on the opening for the sky, one ray towards the sun
  {
    const W = L.window, q = [W.x0 + rnd() * (W.x1 - W.x0), W.y0 + rnd() * (W.y1 - W.y0), W.z];
    const d = [q[0] - po[0], q[1] - po[1], q[2] - po[2]], dl = Math.hypot(d[0], d[1], d[2]);
    const s = skyL(d[1] / dl);
    lightAt(po, q, n, [s, s, s], (W.x1 - W.x0) * (W.y1 - W.y0), [0, 0, 1], out, 3);
  }
  {
    const S = L.sun, sp = S.spread;
    const dir = [S.dir[0] + (rnd() - 0.5) * sp, S.dir[1] + (rnd() - 0.5) * sp, S.dir[2] + (rnd() - 0.5) * sp];
    const dl = Math.hypot(dir[0], dir[1], dir[2]); dir[0] /= dl; dir[1] /= dl; dir[2] /= dl;
    const c = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2];
    if (c > 0 && trace(po, dir, 1e9, true).id < 0) { out[6] += S.I[0] * c; out[7] += S.I[1] * c; out[8] += S.I[2] * c; }
  }
  {
    const M = L.mon, q = [M.c[0] + (rnd() - 0.5) * M.size[0], M.c[1] + (rnd() - 0.5) * M.size[1], M.c[2] + 0.012];
    lightAt(po, q, n, M.L, M.size[0] * M.size[1], [0, 0, 1], out, 9);
  }
  {
    // the lava lamp's glass, a glowing column (baked white, tinted on the page)
    const S = L.lava, a = rnd() * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), hy = (rnd() * 2 - 1) * S.hh;
    const q = [S.c[0] + ca * (S.r + 0.004), S.c[1] + hy, S.c[2] + sa * (S.r + 0.004)];
    LV[0] = ca; LV[2] = sa;
    lightAt(po, q, n, [S.Le, S.Le, S.Le], 2 * Math.PI * S.r * 2 * S.hh, LV, out, 12);
  }
}
const DIRECT_N = 3;   // light samples at the first hit
const NL = 5, E = new Float64Array(NL * 3), EJ = new Float64Array(NL * 3);
// acc: 30 numbers: per layer (lamps, sky, sun, mon, lava) direct rgb then bounced rgb
function sample(px, py, pz, nx, ny, nz, bounces, acc) {
  let p = [px, py, pz], n = [nx, ny, nz];
  const thr = [1, 1, 1];
  for (let bounce = 0; bounce < bounces; bounce++) {
    if (bounce === 0) {
      // the first hit takes several light samples: direct light is what the eye reads most
      E.fill(0);
      for (let j = 0; j < DIRECT_N; j++) { direct(p, n, EJ); for (let k = 0; k < NL * 3; k++) E[k] += EJ[k] / DIRECT_N; }
      for (let l = 0; l < NL; l++) for (let k = 0; k < 3; k++) acc[l * 6 + k] += E[l * 3 + k];
    } else {
      // light found after a bounce is clamped, so a lucky path leaves no bright speck
      direct(p, n, E);
      for (let l = 0; l < NL; l++) for (let k = 0; k < 3; k++) acc[l * 6 + 3 + k] += Math.min(1.5, thr[k] * E[l * 3 + k]);
    }
    if (bounce === bounces - 1) break;
    const rd = cosineDir(n);
    const o = [p[0] + n[0] * 2e-3, p[1] + n[1] * 2e-3, p[2] + n[2] * 2e-3];
    const h = trace(o, rd, 1e9, false);
    if (h.id < 0) break;                 // out of the window: already counted by the window samples
    const pr = P[h.id];
    if (pr.glow > 0) break;              // a glowing shade: sampled as a light, so the path ends
    for (let k = 0; k < 3; k++) thr[k] *= pr.col[k];
    p = [o[0] + rd[0] * h.t, o[1] + rd[1] * h.t, o[2] + rd[2] * h.t]; n = [h.n[0], h.n[1], h.n[2]];
  }
}

self.onmessage = (ev) => {
  const { prims, n, light, texels, samples, bounces, seed } = ev.data;
  prep(prims, n); L = light; rs = (seed * 2654435761) >>> 0 || 1;
  prepLamps();
  const count = texels.length / 6;
  const out = new Float32Array(count * NL * 6), acc = new Float64Array(NL * 6);
  let last = performance.now();
  for (let i = 0; i < count; i++) {
    acc.fill(0);
    const o = i * 6;
    for (let s = 0; s < samples; s++) sample(texels[o], texels[o + 1], texels[o + 2], texels[o + 3], texels[o + 4], texels[o + 5], bounces, acc);
    for (let k = 0; k < NL * 6; k++) out[i * NL * 6 + k] = acc[k] / samples;
    if ((i & 255) === 0 && performance.now() - last > 500) { last = performance.now(); self.postMessage({ progress: i / count }); }
  }
  self.postMessage({ out }, [out.buffer]);
};
