// src/pixel/hd/kit.js
// Shared bits for the detailed pixel scenes: a canvas twice the size of the first ones (384x216, so
// five times to 1920x1080), a bigger set of colours in ramps (dark to light) for shading, and a few
// helpers: a sky in smooth dithered steps down a ramp, soft glows, reflections copied from the scene.
export const W = 384, H = 216, SIZE = [W, H];

// ramps, dark to light; each step is a colour a scene can shade between with a dither
export const R = {
  night: ['#07060f', '#0d0e22', '#141838', '#1d2552', '#29346e', '#3a4a8e', '#5266ad'],
  dusk:  ['#2a1f4a', '#4a2c63', '#76376f', '#a8456f', '#d6606a', '#f08a62', '#ffb86b', '#ffe09a'],
  day:   ['#2f5fa8', '#4378c4', '#5d93db', '#80b0ea', '#a8cdf4', '#d2e6fa', '#f2f8ff'],
  warm:  ['#3a1f12', '#6b3519', '#a3501e', '#d9772a', '#f2a541', '#ffcf6b', '#fff0b8'],
  green: ['#0f2418', '#1c3d24', '#2c5a2f', '#3f7a38', '#5f9d43', '#8cc05a', '#c2e07e'],
  stone: ['#16151e', '#26242f', '#3a3745', '#54505f', '#736e7d', '#9a95a2', '#c6c1cb', '#eeeaf0'],
  red:   ['#2b0d14', '#541522', '#85202f', '#b8343c', '#de5a4e', '#f58b6e'],
  teal:  ['#0b2226', '#123a3e', '#1c5a5a', '#2a7d76', '#3fa296', '#72c7b2'],
  skin:  ['#4a2a1c', '#7a4a32', '#b0714c', '#d89a6a', '#f0c094'],
  wood:  ['#24160e', '#3e2616', '#5e3b20', '#83552d', '#a8733f', '#c99a5e'],
  pink:  ['#4a1a3a', '#7a2a5a', '#b04a82', '#e06fa0', '#f7a8c8'],
};
export const INK = '#07060f', WHITE = '#fbf8f0';

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
// extra drawing for the detailed scenes, added onto the painter from pixel.js
export function hd(P) {
  const ctx = P.ctx;
  // the same gradient drawn once into a picture and reused every frame (skies that do not move)
  const cache = new Map();
  P.sky = (key, x, y, w, h, cols) => {
    let c = cache.get(key);
    if (!c) {
      c = new OffscreenCanvas(w, h); const q = c.getContext('2d');
      for (let j = 0; j < h; j++) {
        const u = (j / Math.max(1, h - 1)) * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(u)), f = u - i, row = BAYER[(y + j) & 3];
        for (let px = 0; px < w; px++) { q.fillStyle = row[(x + px) & 3] / 16 < f ? cols[i + 1] : cols[i]; q.fillRect(px, j, 1, 1); }
      }
      cache.set(key, c);
    }
    ctx.drawImage(c, x, y);
  };
  // a soft round glow: see-through rings, then dots at the edge (lamps, bulbs, the moon)
  P.soft = (cx, cy, r, c, a = 0.5) => {
    ctx.fillStyle = c;
    for (let k = 3; k >= 1; k--) { ctx.globalAlpha = a * 0.22 * (4 - k); const rr = Math.round(r * k / 3); for (let y = -rr; y <= rr; y++) { const w = Math.floor(Math.sqrt(rr * rr - y * y)); ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); } }
    ctx.globalAlpha = 1;
  };
  // copy the rows above a water line into the water, upside down, each row nudged by a wave
  P.reflect = (wl, depth, t, amp = 1.5, x0 = 0, w = P.w) => {
    for (let d = 0; d < depth; d++) {
      const off = Math.round(Math.sin(t * 2.2 + d * 0.3) * amp * (0.3 + d / depth));
      ctx.drawImage(ctx.canvas, x0, wl - 1 - Math.round(d * 1.2), w, 1, x0 + off, wl + d, w, 1);
    }
  };
  // a quaver for tunes floating up out of things, with a light spot on its head
  P.quaver = (x, y, c, big = false) => {
    x = Math.round(x); y = Math.round(y); const k = big ? 4 : 3;
    P.circle(x + 2, y + 10, k, c); P.rect(x + 2 + k, y - 2, 2, 12, c); P.rect(x + 4 + k, y - 2, 3, 2, c); P.rect(x + 6 + k, y, 2, 3, c); P.px(x + 1, y + 9, WHITE);
  };
  P.alpha = (a, fn) => { ctx.globalAlpha = a; fn(); ctx.globalAlpha = 1; };
  return P;
}
