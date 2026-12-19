// src/light.js
// What the baked light is made of, shared by the page and the baker (tools/bake).
//
// The page never works out bounced light: the baker does it once, and stores how much light lands
// on every bit of the room, one picture per kind of light, so the page can mix them live:
//   lamps   the floor lamp, the pendant, their shades, the LED strips (the light switch)
//   sky     a neutral sky through the window (tinted for the hour and the weather)
//   mon     the screens: the monitor, the laptop, the arcade cabinet (they flicker on)
//   lava    the lava lamp (baked white, tinted to the colour picked)
//   sun0-3  only the BOUNCED light of the sun, from four places in the sky (SUNS below). The sun's
//           own patch is drawn live with a shadow map, so it crosses the room as the day goes by;
//           the page blends the four for where the sun really is.
import { LIGHTS, MONITOR, WINDOW, ROOM, LAVA, LAMP, PENDANT, LAPTOP_SCREEN, ARCADE_SCREEN, ARCADE } from './room.js';

export const FULL = ['lamps', 'sky', 'mon', 'lava'];
export const SUN_LAYERS = ['sun0', 'sun1', 'sun2', 'sun3'];
export const LAYERS = [...FULL, ...SUN_LAYERS];
// the four suns: degrees round from south (minus is morning) and degrees up
export const SUNS = [{ az: -48, el: 11 }, { az: 0, el: 13 }, { az: 48, el: 11 }, { az: 10, el: 48 }];
export const SUN_I = [3.4, 2.75, 1.95];   // how strong the sun is, before the hour's tint

const rad = Math.PI / 180;
// the way to the sun, in the room's space: the window (the back wall, -z) faces south
export const sunDir = (az, el) => [Math.sin(az * rad) * Math.cos(el * rad), Math.sin(el * rad), -Math.cos(az * rad) * Math.cos(el * rad)];

// how much of each baked sun to mix for a sun at (az, el): by compass first, then by height
export function sunWeights(az, el) {
  if (el <= 0 || Math.abs(az) >= 88) return [0, 0, 0, 0];
  const a = Math.max(-48, Math.min(48, az)), high = Math.max(0, Math.min(1, (el - 13) / 35));
  const w = [Math.max(0, -a / 48), 1 - Math.abs(a) / 48, Math.max(0, a / 48)].map((x) => x * (1 - high));
  // a sun further round than 48 degrees comes in thinner: the window turns its edge to it
  const thin = Math.abs(az) > 48 ? Math.cos(az * rad) / Math.cos(48 * rad) : 1;
  return [...w, high].map((x) => x * thin);
}

// fingerprints: a bake only fits the shapes it was made for. `room` covers the walls and furniture,
// `props` the things from the snapshot (if only those differ, the page lights them the simpler way)
export function layoutHash(geo) {
  const mk = () => { let h = 2166136261 >>> 0; return { add(x) { h ^= Math.round(x * 1000) & 0xffffffff; h = Math.imul(h, 16777619) >>> 0; }, get hex() { return h.toString(16); } }; };
  const a = mk(), b = mk(), P = geo.propStart * 15;
  for (const x of [geo.atlasSize, geo.charts, geo.atlasUsedRows, geo.vertexCount]) a.add(x);
  for (let k = 0; k < P; k += 31) a.add(geo.verts[k]);
  for (const q of geo.chartRects) for (const x of q) a.add(x);
  b.add(geo.verts.length);
  for (let k = P; k < geo.verts.length; k += 15) for (let j = 0; j < 3; j++) b.add(geo.verts[k + j]);
  return { room: a.hex, props: b.hex };
}

// everything that shines, for the baker
export function lightSettings() {
  const tint = (l) => [l.Le, l.Le * 0.72, l.Le * 0.45], W = WINDOW;
  return {
    bulbs: LIGHTS.bulbs, shades: LIGHTS.shades.map((s) => ({ ...s, Le: tint(s) })), leds: LIGHTS.leds,
    window: { x0: W.x0, x1: W.x1, y0: W.y0, y1: W.y1, z: ROOM.z0 - 0.125 },
    ground: 0.3,
    mon: { ...MONITOR, L: [1.25, 1.4, 1.65] },
    panels: [
      { c: LAPTOP_SCREEN.c, w: LAPTOP_SCREEN.w, h: LAPTOP_SCREEN.h, tilt: LAPTOP_SCREEN.tilt, rot: LAPTOP_SCREEN.rotY, out: 0.004, L: [0.16, 0.19, 0.24] },
      { c: ARCADE_SCREEN.c, w: ARCADE_SCREEN.w, h: ARCADE_SCREEN.h, tilt: 0, rot: ARCADE_SCREEN.rotY, out: 0.057, L: [0.3, 0.26, 0.5] },
      // the arcade's lit sign
      { c: marqueeC(), w: 0.6, h: 0.16, tilt: 0, rot: ARCADE.rot, out: 0.034, L: [1.5, 0.75, 0.3] },
    ],
    lava: LIGHTS.lava, suns: SUNS.map((s) => sunDir(s.az, s.el)),
  };
}
function marqueeC() { const a = ARCADE.rot, c = Math.cos(a), s = Math.sin(a), o = [0, 1.66, 0.12]; return [ARCADE.c[0] + c * o[0] + s * o[2], ARCADE.c[1] + o[1], ARCADE.c[2] - s * o[0] + c * o[2]]; }
void LAVA; void LAMP; void PENDANT;
