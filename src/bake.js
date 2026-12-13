// src/bake.js
// Bakes the room's light into atlases, on the CPU (src/bakeworker.js, one worker per core): the
// GPU only draws the position and normal of every texel, which is cheap and safe on this PC's
// Intel chip; the tracing runs in JavaScript. Then: an edge-aware a-trous denoise guided by each
// texel's position and normal (direct light lightly, bounced light hard), a dilation so bilinear
// lookups never see empty texels, and an 8-bit encoding (sqrt of value / RANGE, dithered).
//
// Four layers come out, one image each, so the page can mix them live:
//   lamps  the floor lamp, the pendant, their shades, the LED strips (the light switch)
//   sky    a neutral sky through the window (tinted live for the hour and the weather)
//   sun    a low winter sun through the window (faded live with the real sun)
//   mon    the monitor (it flickers on)
//   lava   the lava lamp (baked white, tinted live to the colour picked)
import { createProgram } from '../engine/glkit.js';
import { BAKE_VS, GBUF_FS, RANGE } from './shaders.js';
import { primTexture } from './geometry.js';
import { LIGHTS, MONITOR, WINDOW, ROOM } from './room.js';

// the sky layer is baked this many times stronger than the neutral sky (see bakeworker skyL)
export const SKY_SCALE = 8;
export const LAYERS = ['lamps', 'sky', 'sun', 'mon', 'lava'];
export const LIGHT = { mon: [1.25, 1.4, 1.65], ground: 1.0 };

// a fingerprint of the room's layout: a bake only fits the geometry it was made for
export function layoutHash(geo) {
  let h = 2166136261 >>> 0;
  const mixIn = (x) => { h ^= Math.round(x * 1000) & 0xffffffff; h = Math.imul(h, 16777619) >>> 0; };
  mixIn(geo.atlasSize); mixIn(geo.charts); mixIn(geo.atlasUsedRows); mixIn(geo.vertexCount); mixIn(geo.prims.length);
  for (const p of geo.prims) { for (const q of p.c) mixIn(q); for (const q of p.s) mixIn(q); }
  for (let k = 0; k < (geo.propStart ?? geo.verts.length / 15) * 15; k += 97) mixIn(geo.verts[k]);   // the props are not baked
  return h.toString(16);
}

function floatTarget(gl, N, count) {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const texs = [];
  for (let k = 0; k < count; k++) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, t, 0);
    texs.push(t);
  }
  gl.drawBuffers(texs.map((_, k) => gl.COLOR_ATTACHMENT0 + k));
  return { fb, texs };
}
function readFloat(gl, fb, k, N) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.readBuffer(gl.COLOR_ATTACHMENT0 + k);
  const out = new Float32Array(N * N * 4);
  gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, out);
  return out;
}

export function lightSettings() {
  const M = MONITOR, W = WINDOW;
  return {
    bulbs: LIGHTS.bulbs.map((b) => ({ c: b.c, I: b.I, jitter: b.jitter })),
    shades: LIGHTS.shades.map((s) => ({ c: s.c, r: s.r, hh: s.hh, Le: [s.Le, s.Le * 0.72, s.Le * 0.45] })),
    leds: LIGHTS.leds.map((l) => ({ a: l.a, b: l.b, n: l.n, I: l.I })),
    sun: LIGHTS.sun, ground: LIGHT.ground,
    // the opening, just outside the frame (the reveals and the bars shade it)
    window: { x0: W.x0, x1: W.x1, y0: W.y0, y1: W.y1, z: ROOM.z0 - 0.125 },
    skyScale: SKY_SCALE,
    mon: { c: M.c, L: LIGHT.mon, size: [M.w * 0.98, M.h * 0.94] },
    lava: LIGHTS.lava,
  };
}

// geo: from buildGeometry; vao: a vertex array with the room's attributes bound.
// Returns { lamps, sky, sun, mon: ImageData, N, ms, samples, texels, hash }.
export async function bakeLightCPU(gl, geo, vao, { samples = 64, bounces = 3, onProgress = () => {}, onStage = () => {} } = {}) {
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('bake: float targets not supported');
  const N = geo.atlasSize, t0 = performance.now();
  const gprog = createProgram(gl, BAKE_VS, GBUF_FS, 'gbuffer');
  const G = floatTarget(gl, N, 2);
  gl.viewport(0, 0, N, N); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  gl.useProgram(gprog.program); gl.bindVertexArray(vao);
  gl.drawElements(gl.TRIANGLES, geo.chartIndexCount, gl.UNSIGNED_INT, 0);
  gl.drawArrays(gl.POINTS, geo.vertexStart, geo.vertexCount);
  const pos = readFloat(gl, G.fb, 0, N), nrm = readFloat(gl, G.fb, 1, N);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  for (const t of G.texs) gl.deleteTexture(t); gl.deleteFramebuffer(G.fb);
  const idx = [];
  for (let i = 0; i < N * N; i++) if (pos[i * 4 + 3] > 0) idx.push(i);
  const light = lightSettings();
  const pt = primTexture(geo.prims);
  const W = Math.max(1, Math.min(8, navigator.hardwareConcurrency || 4));
  // interleave texels across workers so each gets an even mix of easy and hard ones
  const parts = Array.from({ length: W }, () => []);
  idx.forEach((i, k) => parts[k % W].push(i));
  const prog = new Array(W).fill(0);
  const results = await Promise.all(parts.map((list, w) => new Promise((res, rej) => {
    const wk = new Worker(new URL('./bakeworker.js', import.meta.url));
    const tex = new Float32Array(list.length * 6);
    list.forEach((i, k) => { tex.set([pos[i * 4], pos[i * 4 + 1], pos[i * 4 + 2], nrm[i * 4], nrm[i * 4 + 1], nrm[i * 4 + 2]], k * 6); });
    wk.onmessage = (e) => {
      if (e.data.progress !== undefined) { prog[w] = e.data.progress; onProgress(prog.reduce((a, b) => a + b, 0) / W, performance.now() - t0); return; }
      wk.terminate(); res(e.data.out);
    };
    wk.onerror = (e) => { wk.terminate(); rej(new Error('bake worker: ' + e.message)); };
    wk.postMessage({ prims: pt.data, n: geo.prims.length, light, texels: tex, samples, bounces, seed: w + 1 }, [tex.buffer]);
  })));
  const vy0 = N - geo.vertexRows, yUsed = Math.min(vy0, geo.atlasUsedRows + 2), out = {};
  const gather = (off) => {
    const dst = new Float32Array(N * N * 4);
    parts.forEach((list, w) => { const r = results[w]; list.forEach((i, k) => { const o = k * 30 + off; dst[i * 4] = r[o]; dst[i * 4 + 1] = r[o + 1]; dst[i * 4 + 2] = r[o + 2]; dst[i * 4 + 3] = 1; }); });
    return dst;
  };
  const raw = {};
  for (let l = 0; l < LAYERS.length; l++) {
    const name = LAYERS[l];
    onStage('Smoothing the ' + name + ' light');
    await new Promise((r) => setTimeout(r, 0));
    // direct light: a light filter so shadows stay crisp; bounced light: a wide one (it is soft anyway)
    const dir = denoise(gather(l * 6), pos, nrm, N, vy0, [1, 2, 4], yUsed);
    const ind = denoise(gather(l * 6 + 3), pos, nrm, N, vy0, [1, 2, 4, 8, 16, 32], yUsed);
    for (let i = 0; i < dir.length; i++) dir[i] += ind[i];
    dilate(dir, pos, N, 6, yUsed, vy0);
    out[name] = encode(dir, N);
    if (typeof window !== 'undefined' && window.__keepRaw) raw[name] = dir;
  }
  return { ...out, N, ms: performance.now() - t0, samples, texels: idx.length, hash: layoutHash(geo), raw };
}

// edge-aware a-trous filter: 5x5 B3-spline taps at steps 1, 2, 4, 8, weighted by normal and position
function denoise(src, pos, nrm, N, vy0, steps = [1, 2, 4], yUsed = vy0) {
  const k = [1 / 16, 1 / 4, 3 / 8, 1 / 4, 1 / 16];
  let a = src, b = new Float32Array(src.length);
  for (const step of steps) {
    const sigP = 0.01 + 0.004 * step, sigFar = 0.6 + 0.08 * step;   // metres: off the plane, and along it
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4;
        if ((y >= yUsed && y < vy0) || pos[i + 3] === 0 || y >= vy0) { b[i] = a[i]; b[i + 1] = a[i + 1]; b[i + 2] = a[i + 2]; b[i + 3] = a[i + 3]; continue; }
        let r = 0, g = 0, bl = 0, ws = 0;
        const px = pos[i], py = pos[i + 1], pz = pos[i + 2], nx = nrm[i], ny = nrm[i + 1], nz = nrm[i + 2];
        for (let dy = -2; dy <= 2; dy++) {
          const yy = y + dy * step; if (yy < 0 || yy >= vy0) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const xx = x + dx * step; if (xx < 0 || xx >= N) continue;
            const j = (yy * N + xx) * 4;
            if (pos[j + 3] === 0) continue;
            const dn = nx * nrm[j] + ny * nrm[j + 1] + nz * nrm[j + 2];
            if (dn < 0.8) continue;
            // distance off this texel's plane, not straight-line distance: on a flat wall every
            // texel lies on the plane (weight 1, however coarse the chart); across an edge or onto
            // another object the distance is large. (Straight-line distance against a fixed sigma
            // left coarse charts like the side walls almost unfiltered: speckle.)
            const ddx = pos[j] - px, ddy = pos[j + 1] - py, ddz = pos[j + 2] - pz;
            const dp = ddx * nx + ddy * ny + ddz * nz, far = ddx * ddx + ddy * ddy + ddz * ddz;
            const w = k[dx + 2] * k[dy + 2] * Math.exp(-(dp * dp) / (sigP * sigP)) * Math.exp(-far / (sigFar * sigFar)) * dn * dn * dn * dn;
            r += a[j] * w; g += a[j + 1] * w; bl += a[j + 2] * w; ws += w;
          }
        }
        if (ws > 0) { b[i] = r / ws; b[i + 1] = g / ws; b[i + 2] = bl / ws; } else { b[i] = a[i]; b[i + 1] = a[i + 1]; b[i + 2] = a[i + 2]; }
        b[i + 3] = 1;
      }
    }
    [a, b] = [b, a === src ? new Float32Array(src.length) : a];
  }
  return a;
}
// fill empty texels from written neighbours, a ring at a time
function dilate(buf, pos, N, rings, yUsed = N, vy0 = N) {
  const filled = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) filled[i] = pos[i * 4 + 3] > 0 ? 1 : 0;
  for (let r = 0; r < rings; r++) {
    const add = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (y > yUsed + rings && y < vy0) { x = N; continue; }
      const i = y * N + x; if (filled[i]) continue;
      let s0 = 0, s1 = 0, s2 = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const j = yy * N + xx; if (!filled[j]) continue;
        s0 += buf[j * 4]; s1 += buf[j * 4 + 1]; s2 += buf[j * 4 + 2]; c++;
      }
      if (c) add.push(i, s0 / c, s1 / c, s2 / c);
    }
    for (let k = 0; k < add.length; k += 4) { const i = add[k]; buf[i * 4] = add[k + 1]; buf[i * 4 + 1] = add[k + 2]; buf[i * 4 + 2] = add[k + 3]; filled[i] = 1; }
  }
}
function encode(buf, N) {
  const img = new ImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, o = i;   // row 0 is v = 0 (uploaded without a flip)
    for (let c = 0; c < 3; c++) {
      const e = Math.sqrt(Math.max(0, buf[i + c]) / RANGE) * 255 + (Math.random() - 0.5);
      img.data[o + c] = Math.max(0, Math.min(255, Math.round(e)));
    }
    img.data[o + 3] = 255;
  }
  return img;
}
export function imageToDataURL(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d').putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}
