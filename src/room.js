// src/room.js
// The room, described once. Every part is a simple solid (box, sphere, cylinder, open tube, lathe)
// that gives both a mesh to draw and a primitive for the light baker to trace against, so what
// casts light and shadow in the bake is exactly what you see. Units are metres; y is up.
//
//   back wall  z = -2.2   the desk and the computer, the window, the trophy shelves
//   left wall  x = -2.4   two empty frames, the bookcase, the bar
//   right wall x =  2.4   the plan chest and the paint chips, the map, the games
//   front wall z =  2.6   the pinboard, the dust sheet, the plaque, the door, the guestbook, the arcade
//
// Things that come from the snapshot (bottles, books, plants, game boxes, postcards, paint chips)
// are not here: they are props (src/props.js), drawn on top and lit by the bake of the surface
// they stand on. So a new snapshot never needs a new bake.
//
// Boxes may carry `host: 'name'`: their faces are then recorded (geometry.hosts) so a prop can
// find the baked light of the spot it stands on.

export const MAT = {
  plaster: 0, wall: 1, floor: 2, ceiling: 3, walnut: 4, metal: 5, felt: 6, rug: 7, plastic: 8,
  shade: 9, leaf: 10, pot: 11, oak: 12, screen: 13, fabric: 14, tin: 15, clay: 16, celadon: 17,
  steel: 18, lcd: 19, paper: 20, concrete: 21, frame: 22, print: 23, book: 24, laptop: 25, glow: 26,
  cork: 27, brass: 28, sheet: 29, paint: 30, marquee: 31,
};

export const ROOM = { x0: -2.4, x1: 2.4, y0: 0, y1: 2.7, z0: -2.2, z1: 2.6 };
export const WINDOW = { x0: 0.85, x1: 2.1, y0: 0.85, y1: 2.25, z: -2.2 };
export const DOOR = { x0: -0.25, x1: 0.65, y1: 2.05, z: 2.6 };
export const MONITOR = { c: [-0.35, 1.135, -1.84], w: 0.82, h: 0.35, bend: 1.6 };   // bend: radius of the curve (m)
export const LAPTOP_SCREEN = { c: [0.36, 0.9, -1.62], w: 0.3, h: 0.19, tilt: -0.28, rotY: -0.45 };
export const LAMP = { c: [-1.95, 1.5, -0.45], bulb: 0.05 };
export const PENDANT = { c: [0.15, 2.16, 0.45], r: 0.21, hh: 0.11 };
// the arcade cabinet stands in the front right corner, turned to face the middle of the room
export const ARCADE = { c: [1.9, 0, 2.1], rot: -Math.PI * 0.75 };
// the lava lamp on the games cabinet: its glass is drawn live (src/lava.js); its light is baked
// white as a layer of its own and tinted on the page to the colour picked
export const LAVA = { c: [2.2, 0.544, 1.3], base: 0.15, glassH: 0.27, glassR: 0.062 };
LAVA.glassC = [LAVA.c[0], LAVA.c[1] + LAVA.base + LAVA.glassH / 2, LAVA.c[2]];
const arcadeAt = (o) => { const a = ARCADE.rot, c = Math.cos(a), s = Math.sin(a); return [ARCADE.c[0] + c * o[0] + s * o[2], ARCADE.c[1] + o[1], ARCADE.c[2] - s * o[0] + c * o[2]]; };
export const ARCADE_SCREEN = { c: arcadeAt([0, 1.27, 0.1]), w: 0.44, h: 0.34, tilt: -0.14, rotY: ARCADE.rot };

// every light in the room. The bake keeps four layers apart (lamps, sky, sun, monitor) so the
// page can mix them live for the time of day, the weather and the light switch.
export const LIGHTS = {
  bulbs: [
    { c: LAMP.c, I: [6.0, 3.6, 1.7], jitter: 0.08 },
    { c: PENDANT.c, I: [4.2, 2.6, 1.25], jitter: 0.06 },
  ],
  shades: [
    { c: LAMP.c, r: 0.2, hh: 0.15, Le: 1.6 },
    { c: PENDANT.c, r: PENDANT.r, hh: PENDANT.hh, Le: 1.2 },
  ],
  leds: [
    { a: [-2.32, 1.855, -2.04], b: [-1.4, 1.855, -2.04], n: [0, -1, 0], I: [0.9, 0.58, 0.3] },     // under the top trophy shelf
    { a: [-0.72, 1.0, -2.06], b: [0.02, 1.0, -2.06], n: [0, 0, -1], I: [0.9, 0.58, 0.3] },        // behind the monitor
    { a: [-2.25, 1.405, 1.45], b: [-2.25, 1.405, 2.2], n: [0, -1, 0], I: [1.1, 0.66, 0.32] },      // under the bar's wall shelf
  ],
  // the lava lamp's glass, as a glowing tube (its own layer)
  lava: { c: LAVA.glassC, r: LAVA.glassR * 0.85, hh: LAVA.glassH * 0.46, Le: 2.2 },
  // the low sun of a winter afternoon, coming in through the window (towards the sun)
  sun: { dir: [0.38, 0.33, -0.86], I: [3.4, 2.5, 1.6], spread: 0.012 },
};

// solid footprints on the floor (x0, z0, x1, z1) for walking; the walls are added by the walker
export const BLOCKS = [];

// the work on the trophy shelves: one object for each build in the test bed (a click opens its card)
export const WORKS = [
  { id: '01', title: 'Wind-up derby', href: 'https://samthurrell-dot.github.io/Fable-test/builds/01-wind-up-derby/', model: 'Opus 5.5', text: 'Four tin toys race three laps round a kitchen table. Hold to wind, let go to run, and a photo finish settles it.' },
  { id: '02', title: 'Clay stop-motion film', href: 'https://samthurrell-dot.github.io/Fable-test/builds/02-clay-film/', model: 'Opus 5.5', text: 'A fourteen-second plasticine film, ray marched live in the browser, with its posing script beside it.' },
  { id: '03', title: 'Kintsugi', href: 'https://samthurrell-dot.github.io/Fable-test/builds/03-kintsugi/', model: 'Opus 5.5', text: 'A celadon tea bowl breaks where you tap it, the fall runs backwards and gold flows along every seam.' },
  { id: '04', title: 'The thermostat', href: 'https://samthurrell-dot.github.io/Fable-test/builds/04-thermostat/', model: 'Opus 5.5', text: 'A round wall thermostat with a 1980s LCD face. Turn the ring and a little world of segments lives through the year.' },
  { id: '06', title: 'The lightbulb', href: 'https://samthurrell-dot.github.io/Fable-test/builds/06-lightbulb/', model: 'Opus 5.5', text: 'A filament bulb lit by a live path tracer, with a switch and a dimmer.' },
  { id: '07', title: 'The automaton', href: 'https://samthurrell-dot.github.io/Fable-test/builds/07-automaton/', model: 'Opus 5.5', text: 'A wooden automaton: turn the crank and solved cams make a whale dive through paper waves.' },
  { id: '13', title: 'A tree through the seasons', href: 'https://samthurrell-dot.github.io/Fable-test/builds/13-tree-seasons/', model: 'Fable 5.2', text: 'One tree, grown in code, through a whole year of leaves, blossom, snow and wind, with birds and a red squirrel.' },
  { id: '15', title: 'The pop-up book', href: 'https://samthurrell-dot.github.io/Fable-test/builds/15-popup-book/', model: 'Fable 5.2', text: '"Where the river goes": a paper pop-up book whose pages fold up into scenes as you turn them, with paper sounds and a music box.' },
  { id: '16', title: 'Bunker billionaire', href: 'https://samthurrell-dot.github.io/Fable-test/builds/16-bunker-billionaire/', model: 'Fable 5.2 and Opus 5.5', text: 'A management game about a billionaire and his bunker. Choices are funny, and evil is allowed.' },
];

export function buildRoom() {
  const parts = [];      // { kind, ...geometry, col, mat, density, pick, host, vertexLit, prim: bool, glow }
  BLOCKS.length = 0;
  const add = (o) => { parts.push(Object.assign({ density: 70, prim: true, mesh: true }, o)); return o; };
  const box = (c, s, col, mat, o = {}) => add({ kind: 'box', c, s, rot: o.rot || 0, col, mat, ...o });
  const cyl = (c, r, h, col, mat, o = {}) => add({ kind: 'cyl', c, r, h, col, mat, ...o });
  const tube = (c, r, h, col, mat, o = {}) => add({ kind: 'tube', c, r, h, col, mat, ...o });
  const sph = (c, r, col, mat, o = {}) => add({ kind: 'sph', c, r, col, mat, ...o });
  const rod = (a, b, r, col, mat, o = {}) => add({ kind: 'rod', a, b, r, col, mat, ...o });
  const block = (x0, z0, x1, z1) => BLOCKS.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
  const R = ROOM, W = WINDOW, D = DOOR, T = 0.12;    // wall thickness
  const black = [0.035, 0.035, 0.04], oakC = [0.52, 0.37, 0.23], walnutC = [0.33, 0.2, 0.12];

  // ---------------------------------------------------------------- the shell
  const plaster = [0.68, 0.64, 0.58], back = [0.2, 0.27, 0.29];
  box([0, -T / 2, 0.2], [R.x1 - R.x0 + 2 * T, T, R.z1 - R.z0 + 2 * T], [0.48, 0.33, 0.21], MAT.floor, { density: 60, faces: 'top', host: 'floor' });
  box([0, R.y1 + T / 2, 0.2], [R.x1 - R.x0 + 2 * T, T, R.z1 - R.z0 + 2 * T], [0.78, 0.77, 0.75], MAT.ceiling, { density: 20, faces: 'bottom' });
  box([R.x0 - T / 2, R.y1 / 2, 0.2], [T, R.y1, R.z1 - R.z0], plaster, MAT.plaster, { density: 34, faces: '+x', host: 'wallL' });
  box([R.x1 + T / 2, R.y1 / 2, 0.2], [T, R.y1, R.z1 - R.z0], plaster, MAT.plaster, { density: 34, faces: '-x', host: 'wallR' });
  // the front wall in three pieces round the door
  const fz = R.z1 + T / 2;
  box([(R.x0 + D.x0) / 2, R.y1 / 2, fz], [D.x0 - R.x0, R.y1, T], plaster, MAT.plaster, { density: 34, faces: '-z', host: 'wallF' });
  box([(D.x1 + R.x1) / 2, R.y1 / 2, fz], [R.x1 - D.x1, R.y1, T], plaster, MAT.plaster, { density: 34, faces: '-z', host: 'wallF2' });
  box([(D.x0 + D.x1) / 2, (D.y1 + R.y1) / 2, fz], [D.x1 - D.x0, R.y1 - D.y1, T], plaster, MAT.plaster, { density: 34, faces: '-z' });
  // the back wall in four pieces round the window
  const bz = R.z0 - T / 2;
  box([(R.x0 + W.x0) / 2, R.y1 / 2, bz], [W.x0 - R.x0, R.y1, T], back, MAT.wall, { density: 46, faces: '+z', host: 'wallB' });
  box([(W.x1 + R.x1) / 2, R.y1 / 2, bz], [R.x1 - W.x1, R.y1, T], back, MAT.wall, { density: 46, faces: '+z' });
  box([(W.x0 + W.x1) / 2, W.y0 / 2, bz], [W.x1 - W.x0, W.y0, T], back, MAT.wall, { density: 46, faces: '+z' });
  box([(W.x0 + W.x1) / 2, (W.y1 + R.y1) / 2, bz], [W.x1 - W.x0, R.y1 - W.y1, T], back, MAT.wall, { density: 46, faces: '+z' });
  // the window: reveal, frame, a cross bar, a deep sill for the plants
  const wc = [(W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2], frame = [0.82, 0.81, 0.78];
  box([W.x0 + 0.025, wc[1], R.z0 - 0.06], [0.05, W.y1 - W.y0, 0.07], frame, MAT.frame, { density: 110, pick: 'window' });
  box([W.x1 - 0.025, wc[1], R.z0 - 0.06], [0.05, W.y1 - W.y0, 0.07], frame, MAT.frame, { density: 110, pick: 'window' });
  box([wc[0], W.y1 - 0.025, R.z0 - 0.06], [W.x1 - W.x0, 0.05, 0.07], frame, MAT.frame, { density: 110, pick: 'window' });
  box([wc[0], W.y0 + 0.025, R.z0 - 0.06], [W.x1 - W.x0, 0.05, 0.07], frame, MAT.frame, { density: 110, pick: 'window' });
  box([wc[0], wc[1] + 0.18, R.z0 - 0.06], [W.x1 - W.x0, 0.035, 0.05], frame, MAT.frame, { density: 110, pick: 'window' });
  box([wc[0], wc[1], R.z0 - 0.06], [0.035, W.y1 - W.y0, 0.05], frame, MAT.frame, { density: 110, pick: 'window' });
  box([wc[0], W.y0 - 0.02, R.z0 + 0.04], [W.x1 - W.x0 + 0.14, 0.04, 0.32], frame, MAT.frame, { density: 140, host: 'sill', pick: 'sill' });
  // reveal sides (the wall's thickness, seen in the opening)
  for (const [x, f] of [[W.x0 - 0.005, '+x'], [W.x1 + 0.005, '-x']]) box([x, wc[1], R.z0 - 0.06], [0.01, W.y1 - W.y0, 0.12], back, MAT.wall, { density: 60, faces: f });
  box([wc[0], W.y1 + 0.005, R.z0 - 0.06], [W.x1 - W.x0, 0.01, 0.12], back, MAT.wall, { density: 60, faces: '-y' });
  // a heavy curtain gathered at the left of the window
  box([W.x0 - 0.16, 1.3, R.z0 + 0.09], [0.26, 2.5, 0.12], [0.24, 0.2, 0.19], MAT.fabric, { density: 70 });
  // skirting all round
  box([0, 0.05, R.z0 + 0.008], [R.x1 - R.x0, 0.1, 0.016], [0.16, 0.2, 0.21], MAT.wall, { density: 50, faces: '+z +y' });
  box([R.x0 + 0.008, 0.05, 0.2], [0.016, 0.1, R.z1 - R.z0], [0.86, 0.84, 0.8], MAT.paint, { density: 50, faces: '+x +y' });
  box([R.x1 - 0.008, 0.05, 0.2], [0.016, 0.1, R.z1 - R.z0], [0.86, 0.84, 0.8], MAT.paint, { density: 50, faces: '-x +y' });
  box([(R.x0 + D.x0) / 2, 0.05, R.z1 - 0.008], [D.x0 - R.x0, 0.1, 0.016], [0.86, 0.84, 0.8], MAT.paint, { density: 50, faces: '-z +y' });
  box([(D.x1 + R.x1) / 2, 0.05, R.z1 - 0.008], [R.x1 - D.x1, 0.1, 0.016], [0.86, 0.84, 0.8], MAT.paint, { density: 50, faces: '-z +y' });

  // ---------------------------------------------------------------- the door (to other rooms)
  const dc = (D.x0 + D.x1) / 2, dw = D.x1 - D.x0, doorCol = [0.17, 0.25, 0.24];
  box([dc, D.y1 / 2, R.z1 + 0.04], [dw, D.y1, 0.04], doorCol, MAT.paint, { density: 90, faces: '-z', pick: 'door' });
  for (const [y, h] of [[0.55, 0.75], [1.5, 0.8]]) box([dc, y, R.z1 + 0.012], [dw - 0.24, h, 0.016], doorCol, MAT.paint, { density: 110, faces: '-z -x +x +y -y', pick: 'door' });
  // the frame round the opening, and its reveals
  const arch = [0.86, 0.84, 0.8];
  box([D.x0 - 0.035, D.y1 / 2 + 0.02, R.z1 - 0.01], [0.07, D.y1 + 0.04, 0.02], arch, MAT.paint, { density: 110, pick: 'door' });
  box([D.x1 + 0.035, D.y1 / 2 + 0.02, R.z1 - 0.01], [0.07, D.y1 + 0.04, 0.02], arch, MAT.paint, { density: 110, pick: 'door' });
  box([dc, D.y1 + 0.035, R.z1 - 0.01], [dw + 0.14, 0.07, 0.02], arch, MAT.paint, { density: 110, pick: 'door' });
  box([D.x0 + 0.005, D.y1 / 2, R.z1 + 0.02], [0.01, D.y1, 0.04], arch, MAT.paint, { density: 80, faces: '+x' });
  box([D.x1 - 0.005, D.y1 / 2, R.z1 + 0.02], [0.01, D.y1, 0.04], arch, MAT.paint, { density: 80, faces: '-x' });
  box([dc, D.y1 - 0.005, R.z1 + 0.02], [dw, 0.01, 0.04], arch, MAT.paint, { density: 80, faces: '-y' });
  // a brass handle
  cyl([D.x1 - 0.09, 1.02, R.z1 + 0.005], 0.028, 0.012, [0.62, 0.48, 0.24], MAT.brass, { density: 400, axis: 'z', pick: 'door' });
  rod([D.x1 - 0.09, 1.02, R.z1 - 0.0], [D.x1 - 0.09, 1.02, R.z1 - 0.055], 0.008, [0.62, 0.48, 0.24], MAT.brass, { pick: 'door' });
  rod([D.x1 - 0.09, 1.02, R.z1 - 0.055], [D.x1 - 0.2, 1.02, R.z1 - 0.055], 0.009, [0.62, 0.48, 0.24], MAT.brass, { pick: 'door' });
  // the light switch beside it
  box([D.x1 + 0.17, 1.2, R.z1 - 0.004], [0.086, 0.086, 0.008], [0.88, 0.87, 0.84], MAT.plastic, { density: 400, pick: 'switch' });
  box([D.x1 + 0.17, 1.2, R.z1 - 0.012], [0.02, 0.034, 0.01], [0.8, 0.79, 0.76], MAT.plastic, { density: 500, pick: 'switch' });

  // ---------------------------------------------------------------- the desk: walnut top on black steel legs
  const DX = -0.35, DZ = -1.72, DY = 0.74;
  box([DX, DY - 0.02, DZ], [1.75, 0.04, 0.78], walnutC, MAT.walnut, { density: 180, host: 'desk' });
  for (const sx of [-1, 1]) {
    box([DX + sx * 0.8, (DY - 0.04) / 2, DZ], [0.05, DY - 0.04, 0.68], black, MAT.metal, { density: 80 });
    box([DX + sx * 0.8, 0.015, DZ], [0.07, 0.03, 0.72], black, MAT.metal, { density: 80 });
  }
  box([DX, DY - 0.09, DZ - 0.3], [1.55, 0.05, 0.03], black, MAT.metal, { density: 80 });
  block(DX - 0.875, DZ - 0.39, DX + 0.875, DZ + 0.39);
  // desk mat, keyboard, mouse
  box([DX - 0.02, DY + 0.002, DZ + 0.12], [0.8, 0.004, 0.36], [0.07, 0.07, 0.08], MAT.felt, { density: 200, host: 'mat' });
  box([DX - 0.06, DY + 0.014, DZ + 0.12], [0.44, 0.022, 0.14], [0.16, 0.16, 0.17], MAT.plastic, { density: 240, key: true, pick: 'monitor' });
  box([DX + 0.27, DY + 0.016, DZ + 0.13], [0.06, 0.03, 0.1], [0.17, 0.17, 0.18], MAT.plastic, { density: 240 });
  // monitor: curved panel on a stand
  const M = MONITOR;
  add({ kind: 'curve', c: M.c, w: M.w, h: M.h, bend: M.bend, depth: 0.03, col: [0.03, 0.03, 0.035], mat: MAT.metal, density: 140, prim: false, screen: 'monitor' });
  box([M.c[0], M.c[1], M.c[2] - 0.045], [M.w * 0.96, M.h, 0.06], [0.03, 0.03, 0.035], MAT.metal, { mesh: false, pick: 'monitor' });   // its shadow
  box([M.c[0], M.c[1] - 0.05, M.c[2] - 0.11], [0.12, 0.22, 0.05], [0.05, 0.05, 0.055], MAT.metal, { density: 150 });
  box([M.c[0], DY + 0.16, M.c[2] - 0.12], [0.05, 0.32, 0.04], [0.06, 0.06, 0.065], MAT.steel, { density: 150 });
  box([M.c[0], DY + 0.008, M.c[2] - 0.06], [0.28, 0.016, 0.2], [0.06, 0.06, 0.065], MAT.steel, { density: 180 });
  // laptop, open, to the right
  const LS = LAPTOP_SCREEN;
  box([LS.c[0] + 0.05, DY + 0.01, LS.c[2] + 0.12], [0.32, 0.016, 0.22], [0.5, 0.51, 0.53], MAT.laptop, { density: 220, rot: LS.rotY, pick: 'laptop' });
  add({ kind: 'panel', c: LS.c, w: LS.w + 0.02, h: LS.h + 0.02, tilt: LS.tilt, rot: LS.rotY, col: [0.5, 0.51, 0.53], mat: MAT.laptop, density: 220, screen: 'laptop', pick: 'laptop' });
  // a mug
  cyl([DX + 0.5, DY + 0.05, DZ + 0.25], 0.042, 0.1, [0.78, 0.76, 0.72], MAT.plastic, { density: 280 });
  // the build ledger: a cloth-bound notebook, shut, by the keyboard
  box([DX - 0.6, DY + 0.012, DZ + 0.16], [0.17, 0.022, 0.23], [0.15, 0.24, 0.3], MAT.book, { density: 260, rot: 0.2, pick: 'ledger', host: 'ledger' });
  box([DX - 0.6, DY + 0.012, DZ + 0.16], [0.16, 0.018, 0.226], [0.9, 0.87, 0.8], MAT.paper, { density: 200, rot: 0.2, faces: '+x -x -z', pick: 'ledger', prim: false });
  // a little tent calendar at the front left of the desk (its face is a prop)
  add({ kind: 'prism', c: [DX - 0.78, DY, DZ + 0.2], w: 0.11, h: 0.09, d: 0.13, col: [0.92, 0.9, 0.85], mat: MAT.paper, density: 300, pick: 'calendar', rot: 0.5 });
  // the folded newspaper on the right, by the mug
  box([DX + 0.66, DY + 0.006, DZ + 0.12], [0.21, 0.01, 0.3], [0.86, 0.84, 0.78], MAT.paper, { density: 260, rot: -0.25, host: 'paper', pick: 'paper' });

  // ---- camera on an arm clamped to the desk's left back corner
  const camBase = [DX - 0.72, DY, DZ - 0.3];
  cyl([camBase[0], DY + 0.03, camBase[2]], 0.025, 0.06, [0.04, 0.04, 0.045], MAT.metal, { density: 200 });
  rod([camBase[0], DY + 0.05, camBase[2]], [camBase[0] + 0.05, DY + 0.42, camBase[2] + 0.1], 0.012, [0.05, 0.05, 0.055], MAT.metal);
  rod([camBase[0] + 0.05, DY + 0.42, camBase[2] + 0.1], [camBase[0] + 0.22, DY + 0.58, camBase[2] + 0.3], 0.011, [0.05, 0.05, 0.055], MAT.metal);
  box([camBase[0] + 0.24, DY + 0.64, camBase[2] + 0.3], [0.13, 0.085, 0.07], [0.05, 0.05, 0.055], MAT.plastic, { density: 280, rot: -0.5 });
  cyl([camBase[0] + 0.29, DY + 0.64, camBase[2] + 0.37], 0.03, 0.06, [0.03, 0.03, 0.035], MAT.metal, { density: 280, axis: 'z', rot: -0.5 });
  // ---- microphone on a boom arm from the desk's right back corner
  const micBase = [DX + 0.78, DY, DZ - 0.32];
  cyl([micBase[0], DY + 0.04, micBase[2]], 0.02, 0.08, [0.04, 0.04, 0.045], MAT.metal, { density: 200 });
  const elbow = [micBase[0] - 0.02, DY + 0.5, micBase[2] + 0.05], mic = [DX + 0.32, DY + 0.36, DZ + 0.28];
  rod([micBase[0], DY + 0.06, micBase[2]], elbow, 0.011, [0.05, 0.05, 0.055], MAT.metal);
  rod(elbow, [mic[0], mic[1] + 0.1, mic[2]], 0.011, [0.05, 0.05, 0.055], MAT.metal);
  cyl([mic[0], mic[1], mic[2]], 0.028, 0.17, [0.06, 0.06, 0.065], MAT.steel, { density: 300 });
  sph([mic[0], mic[1] + 0.085, mic[2]], 0.03, [0.12, 0.12, 0.13], MAT.steel, { density: 300 });

  // ---- the chair
  const CH = [DX + 0.05, 0, DZ + 0.95];
  cyl([CH[0], 0.27, CH[2]], 0.025, 0.42, [0.06, 0.06, 0.065], MAT.steel, { density: 120 });
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    rod([CH[0], 0.09, CH[2]], [CH[0] + Math.cos(a) * 0.32, 0.06, CH[2] + Math.sin(a) * 0.32], 0.018, [0.05, 0.05, 0.055], MAT.metal);
    sph([CH[0] + Math.cos(a) * 0.32, 0.03, CH[2] + Math.sin(a) * 0.32], 0.03, [0.04, 0.04, 0.045], MAT.plastic, { density: 180 });
  }
  box([CH[0], 0.5, CH[2]], [0.52, 0.09, 0.5], [0.13, 0.13, 0.14], MAT.fabric, { density: 130, round: 0.03 });
  box([CH[0], 0.92, CH[2] + 0.26], [0.5, 0.66, 0.08], [0.13, 0.13, 0.14], MAT.fabric, { density: 130, round: 0.035, rot: 0, tiltX: -0.12 });
  for (const sx of [-1, 1]) box([CH[0] + sx * 0.28, 0.66, CH[2] + 0.02], [0.05, 0.04, 0.34], [0.05, 0.05, 0.055], MAT.plastic, { density: 140 });
  block(CH[0] - 0.33, CH[2] - 0.33, CH[0] + 0.33, CH[2] + 0.36);
  // ---- rug under the desk and chair
  box([CH[0] + 0.1, 0.006, CH[2] - 0.2], [2.3, 0.012, 1.7], [0.52, 0.44, 0.36], MAT.rug, { density: 64, faces: '+y' });

  // ---------------------------------------------------------------- trophy shelves, back wall left
  const SX0 = -2.32, SX1 = -1.32, SHY = [1.08, 1.47, 1.86], SD = 0.26;
  SHY.forEach((y, k) => box([(SX0 + SX1) / 2, y, R.z0 + SD / 2], [SX1 - SX0, 0.035, SD], oakC, MAT.oak, { density: 190, host: 'trophy' + k }));
  // a low cabinet under the shelves
  box([(SX0 + SX1) / 2, 0.32, R.z0 + 0.22], [SX1 - SX0, 0.64, 0.44], [0.62, 0.6, 0.56], MAT.plastic, { density: 80, faces: '+x +z +y' });
  box([(SX0 + SX1) / 2, 0.645, R.z0 + 0.22], [SX1 - SX0 + 0.02, 0.025, 0.46], oakC, MAT.oak, { density: 150 });
  block(SX0 - 0.1, R.z0, SX1 + 0.01, R.z0 + 0.45);

  const shelf = (k) => SHY[k] + 0.0175;
  const z = R.z0 + 0.13;
  const pk = (id) => 'work:' + id;
  // 01 wind-up derby: a red tin car with a key
  box([-2.12, shelf(0) + 0.035, z], [0.17, 0.05, 0.08], [0.62, 0.07, 0.05], MAT.tin, { density: 400, round: 0.018, pick: pk('01') });
  box([-2.12, shelf(0) + 0.068, z], [0.08, 0.035, 0.07], [0.62, 0.07, 0.05], MAT.tin, { density: 400, round: 0.012, pick: pk('01') });
  for (const [dx, dz] of [[-0.055, -0.042], [0.055, -0.042], [-0.055, 0.042], [0.055, 0.042]]) cyl([-2.12 + dx, shelf(0) + 0.018, z + dz], 0.018, 0.012, [0.05, 0.05, 0.05], MAT.metal, { density: 380, axis: 'z', pick: pk('01') });
  rod([-2.12, shelf(0) + 0.085, z], [-2.12, shelf(0) + 0.11, z], 0.004, [0.6, 0.55, 0.4], MAT.steel, { pick: pk('01') });
  box([-2.12, shelf(0) + 0.115, z], [0.04, 0.012, 0.004], [0.6, 0.55, 0.4], MAT.steel, { density: 400, pick: pk('01') });
  // 02 clay film: a small plasticine figure
  sph([-1.86, shelf(0) + 0.045, z], 0.045, [0.78, 0.4, 0.13], MAT.clay, { density: 400, pick: pk('02') });
  sph([-1.86, shelf(0) + 0.115, z], 0.033, [0.78, 0.4, 0.13], MAT.clay, { density: 400, pick: pk('02') });
  sph([-1.872, shelf(0) + 0.12, z + 0.028], 0.007, [0.04, 0.04, 0.04], MAT.clay, { density: 400, pick: pk('02'), prim: false });
  sph([-1.848, shelf(0) + 0.12, z + 0.028], 0.007, [0.04, 0.04, 0.04], MAT.clay, { density: 400, pick: pk('02'), prim: false });
  // 03 kintsugi: a celadon bowl with gold seams
  add({ kind: 'bowl', c: [-1.58, shelf(0), z], r: 0.07, h: 0.06, col: [0.56, 0.68, 0.58], mat: MAT.celadon, density: 400, pick: pk('03') });
  // 04 thermostat: a round dial leaning on the wall
  cyl([-2.1, shelf(1) + 0.075, R.z0 + 0.05], 0.07, 0.03, [0.6, 0.61, 0.63], MAT.steel, { density: 400, axis: 'z', pick: pk('04'), tiltX: -0.12 });
  cyl([-2.1, shelf(1) + 0.075, R.z0 + 0.068], 0.048, 0.006, [0.5, 0.56, 0.42], MAT.lcd, { density: 480, axis: 'z', pick: pk('04'), tiltX: -0.12, prim: false });
  // 13 tree: a small autumn tree in a pot
  cyl([-1.82, shelf(1) + 0.035, z], 0.04, 0.07, [0.55, 0.3, 0.2], MAT.pot, { density: 380, pick: pk('13') });
  rod([-1.82, shelf(1) + 0.07, z], [-1.815, shelf(1) + 0.17, z], 0.008, [0.25, 0.17, 0.1], MAT.walnut, { pick: pk('13') });
  sph([-1.82, shelf(1) + 0.2, z], 0.06, [0.75, 0.36, 0.08], MAT.leaf, { density: 380, pick: pk('13') });
  sph([-1.78, shelf(1) + 0.17, z + 0.02], 0.04, [0.82, 0.5, 0.1], MAT.leaf, { density: 380, pick: pk('13') });
  // 15 pop-up book: an open book with a paper house standing up
  box([-1.52, shelf(1) + 0.006, z], [0.22, 0.012, 0.15], [0.55, 0.15, 0.12], MAT.book, { density: 400, pick: pk('15') });
  box([-1.575, shelf(1) + 0.014, z], [0.105, 0.004, 0.14], [0.88, 0.86, 0.8], MAT.paper, { density: 400, pick: pk('15'), tiltZ: 0.06 });
  box([-1.465, shelf(1) + 0.014, z], [0.105, 0.004, 0.14], [0.88, 0.86, 0.8], MAT.paper, { density: 400, pick: pk('15'), tiltZ: -0.06 });
  add({ kind: 'prism', c: [-1.52, shelf(1) + 0.016, z], w: 0.08, h: 0.075, d: 0.05, col: [0.9, 0.88, 0.82], mat: MAT.paper, density: 400, pick: pk('15') });
  // 16 bunker: a squat concrete block with a round hatch
  box([-2.12, shelf(2) + 0.04, z], [0.18, 0.08, 0.12], [0.5, 0.5, 0.48], MAT.concrete, { density: 380, round: 0.015, pick: pk('16') });
  cyl([-2.12, shelf(2) + 0.085, z], 0.03, 0.012, [0.3, 0.32, 0.3], MAT.steel, { density: 380, pick: pk('16') });
  // 06 lightbulb: a clear bulb on a little wooden base
  cyl([-1.84, shelf(2) + 0.015, z], 0.04, 0.03, walnutC, MAT.walnut, { density: 380, pick: pk('06') });
  cyl([-1.84, shelf(2) + 0.045, z], 0.016, 0.03, [0.62, 0.5, 0.3], MAT.brass, { density: 400, pick: pk('06') });
  sph([-1.84, shelf(2) + 0.1, z], 0.042, [0.85, 0.8, 0.7], MAT.glow, { density: 400, pick: pk('06'), alpha: 0.3 });
  // 07 automaton: a wooden box with a crank, a whale on a rod above paper waves
  box([-1.55, shelf(2) + 0.05, z], [0.16, 0.1, 0.11], [0.6, 0.44, 0.27], MAT.oak, { density: 380, pick: pk('07') });
  rod([-1.63, shelf(2) + 0.05, z], [-1.67, shelf(2) + 0.05, z], 0.004, [0.3, 0.3, 0.3], MAT.steel, { pick: pk('07') });
  rod([-1.67, shelf(2) + 0.05, z], [-1.67, shelf(2) + 0.08, z + 0.01], 0.006, walnutC, MAT.walnut, { pick: pk('07') });
  rod([-1.55, shelf(2) + 0.1, z], [-1.55, shelf(2) + 0.15, z], 0.003, [0.3, 0.3, 0.3], MAT.steel, { pick: pk('07') });
  box([-1.55, shelf(2) + 0.17, z], [0.09, 0.03, 0.03], [0.22, 0.3, 0.4], MAT.paint, { density: 400, round: 0.012, pick: pk('07') });
  box([-1.55, shelf(2) + 0.115, z + 0.03], [0.15, 0.03, 0.005], [0.85, 0.88, 0.9], MAT.paper, { density: 400, pick: pk('07') });

  // ---------------------------------------------------------------- the floor lamp, left: linen drum on a brass pole
  const L = LAMP;
  cyl([L.c[0], 0.012, L.c[2]], 0.16, 0.024, [0.06, 0.05, 0.04], MAT.metal, { density: 200, pick: 'lamp' });
  cyl([L.c[0], 0.75, L.c[2]], 0.012, 1.5, [0.55, 0.42, 0.22], MAT.brass, { density: 130, pick: 'lamp' });
  tube([L.c[0], L.c[1], L.c[2]], 0.2, 0.3, [0.86, 0.79, 0.66], MAT.shade, { density: 150, glow: 1, pick: 'lamp' });
  block(L.c[0] - 0.17, L.c[2] - 0.17, L.c[0] + 0.17, L.c[2] + 0.17);
  // ---- the pendant over the middle of the room
  const P = PENDANT;
  rod([P.c[0], R.y1, P.c[2]], [P.c[0], P.c[1] + P.hh, P.c[2]], 0.004, [0.1, 0.1, 0.1], MAT.plastic, { prim: false, vertexLit: true });
  cyl([P.c[0], R.y1 - 0.01, P.c[2]], 0.05, 0.02, [0.86, 0.85, 0.82], MAT.plastic, { density: 200 });
  tube(P.c, P.r, P.hh * 2, [0.86, 0.8, 0.68], MAT.shade, { density: 140, glow: 1, pick: 'switch' });

  // ---- the tall plant by the window, in a terracotta pot
  const TP = [2.08, 0, -1.6];
  cyl([TP[0], 0.2, TP[2]], 0.17, 0.4, [0.55, 0.3, 0.2], MAT.pot, { density: 150 });
  add({ kind: 'plant', c: [TP[0], 0.36, TP[2]], size: 1.25, col: [0.12, 0.26, 0.09], mat: MAT.leaf, vertexLit: true, prim: false });
  sph([TP[0] - 0.05, 1.05, TP[2]], 0.4, [0.12, 0.26, 0.09], MAT.leaf, { mesh: false, alpha: 0.45 });
  sph([TP[0] - 0.12, 1.5, TP[2] + 0.05], 0.28, [0.12, 0.26, 0.09], MAT.leaf, { mesh: false, alpha: 0.4 });
  block(TP[0] - 0.2, TP[2] - 0.2, TP[0] + 0.2, TP[2] + 0.2);
  // ---- a cable from the desk to the floor, and a power strip
  rod([DX + 0.6, DY - 0.05, DZ - 0.36], [DX + 0.65, 0.02, DZ - 0.3], 0.006, [0.03, 0.03, 0.03], MAT.plastic, { prim: false, vertexLit: true });
  box([DX + 0.5, 0.02, DZ - 0.22], [0.3, 0.035, 0.05], [0.75, 0.75, 0.72], MAT.plastic, { density: 180 });
  // ---- the framed print above the desk (a picture of the tree build)
  box([-0.35, 1.86, R.z0 + 0.015], [0.62, 0.42, 0.03], [0.05, 0.05, 0.05], MAT.frame, { density: 180, pick: 'work:13' });
  box([-0.35, 1.86, R.z0 + 0.0315], [0.54, 0.34, 0.002], [1, 1, 1], MAT.print, { density: 240, faces: '+z', print: 0, prim: false, pick: 'work:13' });
  // ---- the idea board between the desk and the window: cork, with sticky notes (props)
  box([0.6, 1.6, R.z0 + 0.012], [0.42, 0.56, 0.024], [0.58, 0.42, 0.28], MAT.cork, { density: 200, host: 'cork', pick: 'ideas' });
  box([0.6, 1.6, R.z0 + 0.012], [0.45, 0.59, 0.02], oakC, MAT.oak, { density: 160, faces: '+x -x +y -y', pick: 'ideas' });

  // ---------------------------------------------------------------- left wall: two frames waiting for paintings
  for (const [zc, w, h] of [[-1.55, 0.42, 0.54], [-0.96, 0.36, 0.46]]) {
    box([R.x0 + 0.015, 1.55, zc], [0.03, h, w], [0.12, 0.1, 0.08], MAT.frame, { density: 180, pick: 'frames' });
    box([R.x0 + 0.032, 1.55, zc], [0.004, h - 0.07, w - 0.07], [0.93, 0.91, 0.86], MAT.paper, { density: 200, faces: '+x', prim: false, host: zc < -1.2 ? 'frameA' : 'frameB', pick: 'frames' });
  }

  // ---- the bookcase on the left wall
  const BX0 = R.x0, BX1 = R.x0 + 0.34, BZ0 = 0.05, BZ1 = 1.05, BH = 2.0, bxc = (BX0 + BX1) / 2, bzc = (BZ0 + BZ1) / 2;
  const caseC = [0.24, 0.17, 0.12];
  for (const zz of [BZ0 + 0.01, BZ1 - 0.01]) box([bxc, BH / 2, zz], [BX1 - BX0, BH, 0.02], caseC, MAT.walnut, { density: 120, pick: 'books' });
  box([bxc, BH - 0.01, bzc], [BX1 - BX0, 0.02, BZ1 - BZ0], caseC, MAT.walnut, { density: 120, pick: 'books' });
  box([bxc, 0.05, bzc], [BX1 - BX0, 0.1, BZ1 - BZ0 - 0.04], caseC, MAT.walnut, { density: 120, faces: '+x +y', pick: 'books' });
  box([BX0 + 0.006, BH / 2, bzc], [0.012, BH, BZ1 - BZ0 - 0.04], [0.2, 0.15, 0.11], MAT.walnut, { density: 90, faces: '+x' });
  export_BOOKSHELVES.length = 0;
  for (const y of [0.1, 0.48, 0.86, 1.24, 1.62]) {
    const k = export_BOOKSHELVES.length;
    if (y > 0.11) box([bxc, y - 0.01, bzc], [BX1 - BX0 - 0.01, 0.02, BZ1 - BZ0 - 0.04], caseC, MAT.walnut, { density: 150, host: 'bookshelf' + k, pick: 'books' });
    else parts[parts.length - 2].host = 'bookshelf0';   // the plinth's top is the lowest shelf
    export_BOOKSHELVES.push({ host: 'bookshelf' + k, y, x0: BX0 + 0.02, x1: BX1 - 0.01, z0: BZ0 + 0.025, z1: BZ1 - 0.025 });
  }
  block(BX0, BZ0, BX1 + 0.02, BZ1);

  // ---- the bar: a low walnut cabinet, a shelf on the wall above with a warm strip light under it
  const AX0 = R.x0, AX1 = R.x0 + 0.46, AZ0 = 1.35, AZ1 = 2.3, AH = 0.9, axc = (AX0 + AX1) / 2, azc = (AZ0 + AZ1) / 2;
  box([axc, AH / 2 - 0.01, azc], [AX1 - AX0, AH - 0.02, AZ1 - AZ0], [0.2, 0.12, 0.07], MAT.walnut, { density: 110, faces: '+x +z -z', pick: 'bar' });
  box([axc + 0.005, AH - 0.012, azc], [AX1 - AX0 + 0.02, 0.025, AZ1 - AZ0 + 0.02], [0.13, 0.11, 0.1], MAT.steel, { density: 170, host: 'barTop', pick: 'bar' });
  for (const zz of [azc - 0.235, azc + 0.235]) {
    box([AX1 + 0.006, 0.46, zz], [0.012, 0.66, 0.44], [0.22, 0.13, 0.08], MAT.walnut, { density: 140, faces: '+x', pick: 'bar' });
    rod([AX1 + 0.025, 0.66, zz + (zz < azc ? 0.17 : -0.17)], [AX1 + 0.025, 0.5, zz + (zz < azc ? 0.17 : -0.17)], 0.006, [0.62, 0.48, 0.24], MAT.brass, { pick: 'bar' });
  }
  box([AX0 + 0.09, 1.4, azc], [0.18, 0.022, AZ1 - AZ0 - 0.05], [0.13, 0.11, 0.1], MAT.steel, { density: 170, host: 'barShelf', pick: 'bar' });
  for (const zz of [AZ0 + 0.06, AZ1 - 0.06]) box([AX0 + 0.06, 1.34, zz], [0.12, 0.1, 0.012], [0.08, 0.08, 0.08], MAT.metal, { density: 200, pick: 'bar' });
  block(AX0, AZ0, AX1 + 0.03, AZ1);
  export_BAR.top = { host: 'barTop', y: AH, x0: AX0 + 0.04, x1: AX1 - 0.03, z0: AZ0 + 0.04, z1: AZ1 - 0.04 };
  export_BAR.shelf = { host: 'barShelf', y: 1.411, x0: AX0 + 0.02, x1: AX0 + 0.17, z0: AZ0 + 0.06, z1: AZ1 - 0.06 };

  // ---------------------------------------------------------------- front wall: the pinboard, the dust sheet, the plaque
  box([-1.55, 1.5, R.z1 - 0.012], [1.1, 0.74, 0.024], [0.58, 0.42, 0.28], MAT.cork, { density: 160, host: 'pinboard', pick: 'pinboard' });
  box([-1.55, 1.5, R.z1 - 0.012], [1.13, 0.77, 0.02], oakC, MAT.oak, { density: 140, faces: '+x -x +y -y', pick: 'pinboard' });
  // under a dust sheet: the next build, not ready to show
  add({ kind: 'lathe', c: [-1.32, 0, 2.18], profile: [[0.34, 0], [0.33, 0.05], [0.3, 0.35], [0.27, 0.62], [0.24, 0.78], [0.17, 0.86], [0.08, 0.9], [0, 0.91]], wobble: 0.025, col: [0.84, 0.82, 0.77], mat: MAT.sheet, density: 110, pick: 'sheet', primR: 0.29, primH: 0.9 });
  block(-1.68, 1.82, -0.96, 2.6);
  // the plaque that dates the room
  box([-0.62, 1.48, R.z1 - 0.004], [0.24, 0.13, 0.008], [0.6, 0.47, 0.25], MAT.brass, { density: 400, host: 'plaque', pick: 'plaque' });

  // ---- by the door: the console table with the guestbook, the visitor counter above it
  const CX0 = 0.86, CX1 = 1.44, CZ0 = 2.24, CY = 0.8, cxc = (CX0 + CX1) / 2, czc = (CZ0 + R.z1) / 2;
  box([cxc, CY - 0.015, czc], [CX1 - CX0, 0.03, R.z1 - CZ0], oakC, MAT.oak, { density: 180, host: 'console', pick: 'guestbook' });
  for (const [lx, lz] of [[CX0 + 0.03, CZ0 + 0.03], [CX1 - 0.03, CZ0 + 0.03], [CX0 + 0.03, R.z1 - 0.03], [CX1 - 0.03, R.z1 - 0.03]]) box([lx, (CY - 0.03) / 2, lz], [0.03, CY - 0.03, 0.03], oakC, MAT.oak, { density: 120 });
  box([cxc, 0.25, czc], [CX1 - CX0 - 0.04, 0.02, R.z1 - CZ0 - 0.04], oakC, MAT.oak, { density: 140, faces: '+y' });
  // the guestbook lies open: two halves tipped up a little at the spine
  for (const s of [-1, 1]) box([cxc + s * 0.095, CY + 0.012, czc - 0.02], [0.18, 0.014, 0.24], [0.93, 0.91, 0.85], MAT.paper, { density: 320, tiltZ: s * -0.05, pick: 'guestbook', host: s < 0 ? 'gbL' : 'gbR' });
  box([cxc, CY + 0.004, czc - 0.02], [0.4, 0.008, 0.26], [0.35, 0.12, 0.1], MAT.book, { density: 260, pick: 'guestbook' });
  rod([cxc + 0.2, CY + 0.01, czc - 0.12], [cxc + 0.31, CY + 0.012, czc - 0.05], 0.005, [0.08, 0.08, 0.1], MAT.steel, { pick: 'guestbook' });
  block(CX0, CZ0, CX1, R.z1);
  // the counter: a little brass odometer on the wall (its digits are a prop)
  box([cxc, 1.6, R.z1 - 0.025], [0.3, 0.09, 0.05], [0.12, 0.1, 0.08], MAT.walnut, { density: 300, pick: 'counter' });
  box([cxc, 1.6, R.z1 - 0.052], [0.25, 0.06, 0.004], [0.6, 0.47, 0.25], MAT.brass, { density: 400, faces: '-z', host: 'counter', pick: 'counter', prim: false });

  // ---- the arcade cabinet in the corner
  const ar = (o, s, col, mat, opt = {}) => box(arcadeAt(o), s, col, mat, { rot: ARCADE.rot, density: 120, pick: 'arcade', ...opt });
  const cab = [0.13, 0.12, 0.16], cabSide = [0.58, 0.16, 0.12];
  ar([0, 0.47, 0], [0.62, 0.94, 0.66], cab, MAT.paint, { faces: '+z +x -x' });
  ar([0, 0.98, 0.17], [0.64, 0.06, 0.34], [0.07, 0.07, 0.08], MAT.plastic, { tiltX: 0.2, host: 'arcadeDeck' });
  ar([0, 1.3, -0.08], [0.62, 0.66, 0.5], cab, MAT.paint, { faces: '+x -x +y' });
  for (const sx of [-1, 1]) ar([sx * 0.32, 1.0, -0.02], [0.02, 1.96, 0.72], cabSide, MAT.paint, { faces: '+x -x +z +y' });
  ar([0, 1.66, 0.12], [0.62, 0.17, 0.06], [0.95, 0.8, 0.5], MAT.marquee, { glow: 0, host: 'marquee' });
  ar([0, 1.88, -0.02], [0.66, 0.06, 0.72], cab, MAT.paint, { faces: '+y +z' });
  ar([0, 1.27, 0.13], [0.6, 0.48, 0.04], [0.03, 0.03, 0.035], MAT.plastic, { faces: '+z', prim: false });
  add({ kind: 'panel', c: ARCADE_SCREEN.c, w: ARCADE_SCREEN.w + 0.02, h: ARCADE_SCREEN.h + 0.02, tilt: ARCADE_SCREEN.tilt, rot: ARCADE_SCREEN.rotY, col: [0.02, 0.02, 0.025], mat: MAT.plastic, density: 200, screen: 'arcade', pick: 'arcade', screenOut: 0.053, screenTilt: 0 });
  // a joystick and buttons on the deck
  rod(arcadeAt([-0.13, 1.0, 0.18]), arcadeAt([-0.13, 1.08, 0.2]), 0.007, [0.1, 0.1, 0.1], MAT.steel, { pick: 'arcade' });
  sph(arcadeAt([-0.13, 1.09, 0.2]), 0.02, [0.75, 0.12, 0.1], MAT.plastic, { density: 400, pick: 'arcade' });
  [[0.05, [0.9, 0.7, 0.1]], [0.12, [0.15, 0.5, 0.85]], [0.19, [0.2, 0.65, 0.3]]].forEach(([x, c]) => cyl(arcadeAt([x, 1.02, 0.2]), 0.016, 0.014, c, MAT.plastic, { density: 400, tiltX: 0.2, rot: ARCADE.rot, pick: 'arcade' }));
  BLOCKS.push([1.42, 1.62, 2.4, 2.6]);

  // ---------------------------------------------------------------- right wall: art, maps and games
  // the plan chest: five shallow drawers of art supplies
  const PX0 = R.x1 - 0.5, PZ0 = -1.08, PZ1 = -0.08, PH = 0.8, pxc = (PX0 + R.x1) / 2, pzc = (PZ0 + PZ1) / 2;
  box([pxc, PH / 2 - 0.02, pzc], [R.x1 - PX0, PH - 0.04, PZ1 - PZ0], [0.78, 0.76, 0.7], MAT.paint, { density: 100, faces: '-x +z -z', pick: 'art' });
  box([pxc - 0.01, PH - 0.015, pzc], [R.x1 - PX0 + 0.02, 0.03, PZ1 - PZ0 + 0.02], oakC, MAT.oak, { density: 170, host: 'chest', pick: 'art' });
  for (let k = 0; k < 5; k++) {
    const y = 0.1 + k * 0.13 + 0.06;
    box([PX0 - 0.008, y, pzc], [0.016, 0.115, PZ1 - PZ0 - 0.04], [0.8, 0.78, 0.72], MAT.paint, { density: 170, faces: '-x +y -y', pick: 'art', host: 'drawer' + k });
    box([PX0 - 0.025, y + 0.02, pzc], [0.02, 0.016, 0.16], [0.62, 0.48, 0.24], MAT.brass, { density: 400, pick: 'art' });
  }
  block(PX0 - 0.03, PZ0, R.x1, PZ1);
  // the paint-chip board above it (the chips themselves are props: today's colours)
  box([R.x1 - 0.008, 1.62, pzc], [0.016, 0.86, 0.94], [0.95, 0.94, 0.9], MAT.paper, { density: 150, host: 'chips', pick: 'chips' });
  // the map, pinned to a cork board
  box([R.x1 - 0.014, 1.45, 0.8], [0.028, 0.74, 1.14], [0.58, 0.42, 0.28], MAT.cork, { density: 150, host: 'map', pick: 'map' });
  box([R.x1 - 0.014, 1.45, 0.8], [0.024, 0.77, 1.17], oakC, MAT.oak, { density: 140, faces: '+z -z +y -y', pick: 'map' });
  // the games shelf under the map: a low cabinet, boxed games standing on it
  const GX0 = R.x1 - 0.4, GZ0 = 0.18, GZ1 = 1.42, GH = 0.52, gxc = (GX0 + R.x1) / 2, gzc = (GZ0 + GZ1) / 2;
  box([gxc, GH / 2, gzc], [R.x1 - GX0, GH, GZ1 - GZ0], [0.2, 0.22, 0.24], MAT.paint, { density: 110, faces: '-x +z -z', pick: 'games' });
  box([gxc - 0.005, GH + 0.012, gzc], [R.x1 - GX0 + 0.01, 0.024, GZ1 - GZ0 + 0.01], oakC, MAT.oak, { density: 170, host: 'gameTop', pick: 'games' });
  box([GX0 - 0.004, GH * 0.5, gzc], [0.008, GH - 0.08, GZ1 - GZ0 - 0.06], [0.16, 0.18, 0.2], MAT.paint, { density: 120, faces: '-x', pick: 'games' });
  block(GX0 - 0.02, GZ0, R.x1, GZ1);
  export_GAMES.top = { host: 'gameTop', y: GH + 0.024, x0: GX0 + 0.06, x1: R.x1 - 0.04, z0: GZ0 + 0.05, z1: GZ1 - 0.22 };
  // ---- the lava lamp: a chrome base and cap; the glass between is drawn live
  const LV = LAVA, chrome = [0.62, 0.63, 0.66];
  add({ kind: 'lathe', c: LV.c, profile: [[0, 0], [0.085, 0], [0.085, 0.008], [0.07, 0.05], [0.052, LV.base], [0.05, LV.base]], col: chrome, mat: MAT.steel, density: 300, pick: 'lava', primR: 0.075, primH: LV.base });
  add({ kind: 'lathe', c: [LV.c[0], LV.c[1] + LV.base + LV.glassH - 0.004, LV.c[2]], profile: [[0.034, 0], [0.032, 0.03], [0.022, 0.07], [0, 0.072]], col: chrome, mat: MAT.steel, density: 300, pick: 'lava', primR: 0.03, primH: 0.07 });
  // the glass as the baker sees it: a glowing column that ends any path that meets it
  cyl(LV.glassC, LV.glassR * 0.85, LV.glassH, [1, 1, 1], MAT.glow, { mesh: false, glow: 1, pick: 'lava' });
  // a cable down the back to the floor
  rod([LV.c[0] + 0.08, LV.c[1] + 0.02, LV.c[2]], [R.x1 - 0.01, LV.c[1] - 0.06, LV.c[2] + 0.05], 0.004, [0.05, 0.05, 0.05], MAT.plastic, { prim: false, vertexLit: true });

  return { parts, works: WORKS };
}

// where the snapshot's props go (filled in by buildRoom)
const export_BOOKSHELVES = [];
const export_BAR = {};
const export_GAMES = {};
export const BOOKSHELVES = export_BOOKSHELVES, BAR = export_BAR, GAMES = export_GAMES;
// the lava lamp's glass profile [r, y from the glass bottom]: a tapered rocket shape
export const LAVA_PROFILE = [[0.05, 0], [0.058, 0.04], [0.062, 0.09], [0.056, 0.16], [0.044, 0.23], [0.034, 0.27]];
