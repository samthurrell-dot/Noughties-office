// src/pixel/hd/sunday-kitchen.js
// "Sunday Kitchen", the detailed version (384x216): a kitchen on a Sunday morning. The old radio plays
// the song: its speaker pumps on the kick and the sax tune floats out as notes (higher notes float
// higher), toast pops on the guitar chops, the utensils swing on the snare, the mugs hop on the
// tambourine, a pancake flips on the crash, the lamp glows with the brass, the gas flame breathes with
// the bass. The breakdown dims the room to the radio, the sax solo fills the air with coloured notes,
// and the sun crosses the garden window through the song.
import { rng } from '../pixel.js';
import { W, H, SIZE, R, INK, WHITE, hd } from './kit.js';
export { SIZE };

export function create() {
  const r = rng(331);
  let ready = false, t = 0, zone = 'Intro', kick = 0, swing = 0, hop = 0, flip = 0, flipH = 0, lamp = 0, toast = 0, dim = 0, flash = 0, flame = 0, bird = 0;
  const notes = [], steam = [], crumbs = [], coffee = [];
  const CY = 140;   // the worktop
  const NOTE = [R.warm[5], R.pink[3], R.teal[5], R.warm[4], R.red[4], R.day[3]];
  let wall = null;

  function makeWall() {
    // everything that never moves, drawn once: wall, tiles, window frame, curtains, cupboards
    const cv = new OffscreenCanvas(W, H), q = cv.getContext('2d'), f = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
    for (let y = 0; y < 100; y++) for (let x = 0; x < W; x++) f(x, y, 1, 1, (x * 13 + y * 7) % 23 === 0 ? R.warm[5] : (x + y) % 2 ? '#f6ecd2' : '#f1e4c6');
    f(0, 98, W, 2, R.wood[4]);
    for (let y = 100, row = 0; y < CY; y += 7, row++) for (let x = -(row % 2) * 7; x < W; x += 14) { f(x, y, 13, 6, WHITE); f(x, y, 13, 1, '#ffffff'); f(x, y + 5, 13, 1, R.stone[6]); f(x + 12, y, 1, 6, R.stone[6]); }
    for (let y = 100; y < CY; y += 7) f(0, y + 6, W, 1, R.stone[5]);
    // the window frame and sash bars (the garden behind is drawn live)
    q.clearRect(122, 20, 126, 70);
    f(118, 16, 134, 4, WHITE); f(118, 90, 134, 6, WHITE); f(118, 96, 134, 2, R.stone[5]); f(118, 16, 4, 76, WHITE); f(248, 16, 4, 76, WHITE); f(183, 20, 4, 70, WHITE); f(122, 53, 126, 3, WHITE);
    // gingham curtains with folds, and the pole
    for (const [x0, w] of [[100, 26], [244, 26]]) for (let y = 12; y < 104; y++) for (let x = 0; x < w; x++) {
      const check = ((x >> 2) + (y >> 2)) % 2, fold = Math.sin((x + (y > 80 ? (y - 80) * 0.3 : 0)) * 0.7) > 0.6;
      f(x0 + x, y, 1, 1, fold ? (check ? R.red[2] : '#d9c3b8') : check ? R.red[3] : WHITE);
    }
    f(94, 10, 182, 3, R.wood[2]); f(92, 9, 4, 5, R.wood[3]); f(274, 9, 4, 5, R.wood[3]);
    // the worktop with grain, and the cupboards
    f(0, CY, W, 6, R.wood[4]); f(0, CY, W, 1, R.wood[5]); for (let x = 0; x < W; x += 3) if ((x * 7) % 11 < 3) f(x, CY + 2 + (x % 3), 6, 1, R.wood[3]);
    f(0, CY + 6, W, H - CY - 6, R.teal[2]);
    for (let x = 4; x < W; x += 64) { f(x, CY + 10, 60, H - CY - 10, R.teal[3]); f(x + 4, CY + 14, 52, H - CY - 18, R.teal[2]); f(x + 5, CY + 15, 50, 1, R.teal[1]); f(x, CY + 10, 60, 1, R.teal[4]); f(x + 59, CY + 10, 1, H - CY - 10, R.teal[1]); f(x + 50, CY + 30, 3, 10, R.warm[4]); f(x + 50, CY + 30, 1, 10, R.warm[6]); }
    f(0, CY + 6, W, 2, R.teal[1]);
    // the shelf on the right and its jars
    f(290, 56, 94, 4, R.wood[3]); f(290, 56, 94, 1, R.wood[5]); f(292, 60, 3, 6, R.wood[2]); f(378, 60, 3, 6, R.wood[2]);
    for (const [x, c] of [[344, R.warm[3]], [356, R.red[3]], [368, R.green[4]]]) { f(x, 40, 10, 16, '#dfe9ee'); f(x + 1, 44, 8, 11, c); f(x, 38, 10, 3, R.stone[3]); f(x + 2, 46, 6, 4, WHITE); f(x + 1, 41, 1, 14, '#ffffff'); }
    // the rail for the utensils
    f(16, 30, 84, 2, R.stone[4]); f(16, 30, 84, 1, R.stone[6]); f(14, 28, 3, 6, R.stone[3]); f(99, 28, 3, 6, R.stone[3]);
    return cv;
  }
  function note(m, big) {
    notes.push({ x: 318 + r() * 10, y: 104, vy: -(18 + Math.max(0, m - 62) * 1.6), vx: -14 - r() * 18, ph: r() * 6, c: big ? NOTE[r() * NOTE.length | 0] : R.warm[4], big, life: 1 });
    if (notes.length > 70) notes.shift();
  }
  function bigNote(P, x, y, c, big) {
    // a quaver drawn at twice the size of the small scenes' one, with a light edge
    x = Math.round(x); y = Math.round(y); const s = big ? 1.4 : 1;
    P.circle(x + 2, y + 10, Math.round(3 * s), c); P.rect(x + 2 + Math.round(3 * s), y - 2, 2, 12, c);
    P.rect(x + 4 + Math.round(3 * s), y - 2, 3, 2, c); P.rect(x + 6 + Math.round(3 * s), y, 2, 3, c); P.px(x + 1, y + 9, WHITE);
  }

  return {
    title: 'Sunday Kitchen', song: 'Sunday Kitchen',
    onStep(ev) {
      zone = ev.section;
      if (ev.kick) kick = ev.kick;
      if (ev.snare) swing = Math.max(swing, ev.snare);
      if (ev.hat > 0.6) hop = 1;
      if (ev.crash) { flip = 1; flipH = 0; flash = 0.3; }
      for (const n of ev.notes) {
        if (n.kind === 'S:' && ev.k % 2 === 0) note(n.ms[0], zone === 'Sax solo' || zone === 'Chorus');
        if (n.kind === 'C:' && toast <= 0.05) toast = 1;
        if (n.kind === 'T:') lamp = 1;
        if (n.kind === 'B:') flame = 1;
        if (n.kind === 'B:' && ev.k % 4 === 0) steam.push({ x: 50 + r() * 26, y: CY - 16, life: 1, ph: r() * 6 });
        if (n.kind === 'B:' && zone === 'Breakdown' && ev.k % 2 === 0) note(n.ms[0] + 24, false);
        if (n.kind === 'O:' && ev.k === 0) coffee.push({ x: 262, y: CY - 22, life: 1, ph: r() * 6 });
      }
      if (zone === 'Sax solo' && ev.k === 0) { flip = 1; flipH = 0; }
      if (ev.k === 0 && r() < 0.3) bird = 1;
    },
    draw(P, dt) {
      if (!ready) { hd(P); wall = makeWall(); ready = true; }
      t += dt;
      kick = Math.max(0, kick - dt * 6); swing = Math.max(0, swing - dt * 1.1); hop = Math.max(0, hop - dt * 6); lamp = Math.max(0, lamp - dt * 1.4); flash = Math.max(0, flash - dt * 3);
      toast = Math.max(0, toast - dt * 1.3); flame = Math.max(0, flame - dt * 4); bird = Math.max(0, bird - dt * 0.3);
      dim += ((zone === 'Breakdown' ? 1 : 0) - dim) * Math.min(1, dt * 2);
      if (flip > 0) { flipH += dt; if (flipH > 1) flip = 0; }
      const sun = Math.min(1, t / 154);

      // the garden through the window: sky, the sun crossing, a tree, a fence, flowers, a bird
      P.sky('garden', 122, 20, 126, 70, [R.day[1], R.day[2], R.day[3], R.day[4], R.day[5]]);
      const sx = 132 + sun * 106, sy = 40 - Math.sin(sun * Math.PI) * 14;
      P.soft(sx, sy, 16, R.warm[6], 0.5); P.circle(sx, sy, 6, R.warm[6]); P.circle(sx, sy, 4, WHITE);
      for (let i = 0; i < 3; i++) { const x = 122 + ((i * 50 + t * 3) % 150) - 10; P.circle(x, 30 + i * 6, 4, WHITE); P.circle(x + 5, 29 + i * 6, 5, WHITE); P.circle(x + 10, 31 + i * 6, 3, WHITE); }
      P.rect(122, 66, 126, 24, R.green[4]); for (let x = 122; x < 248; x += 2) P.px(x, 65 - (x % 3 ? 0 : 1), R.green[5]);
      for (let x = 124; x < 248; x += 7) { P.rect(x, 58, 5, 14, R.wood[4]); P.px(x + 2, 57, R.wood[4]); P.rect(x, 58, 1, 14, R.wood[5]); }
      P.rect(122, 62, 126, 2, R.wood[3]);
      P.rect(212, 40, 4, 32, R.wood[1]); P.circle(214, 36, 14, R.green[2]); P.circle(210, 32, 10, R.green[3]); P.circle(207, 29, 6, R.green[4]); P.px(205, 27, R.green[5]);
      for (let i = 0; i < 18; i++) { const x = 126 + i * 7 + (i * 3 % 4), y = 78 + (i * 5 % 9); P.px(x, y, [R.red[4], R.warm[5], R.pink[3], WHITE][i % 4]); P.px(x, y + 1, R.green[2]); }
      const bx = 150 + (bird > 0.5 ? 0 : 0), by = 55 - (bird > 0.8 ? 2 : 0); P.rect(bx, by, 4, 3, R.wood[2]); P.px(bx + 4, by, R.wood[2]); P.px(bx + 5, by, R.warm[4]); P.px(bx + 1, by + 1, R.red[4]);
      P.ctx.drawImage(wall, 0, 0);
      // herbs on the sill
      for (const [x, c] of [[132, R.green[4]], [226, R.green[5]]]) { P.rect(x, 82, 12, 8, R.warm[2]); P.rect(x, 82, 12, 1, R.warm[3]); for (let i = 0; i < 6; i++) { const lx = x + 1 + i * 2, top = 70 + (i % 3) * 3 + Math.round(Math.sin(t * 2 + i + x) * 0.6); P.rect(lx, top, 1, 82 - top, R.green[2]); P.rect(lx - 1, top, 3, 2, c); } }

      // the pendant lamp
      P.rect(185, 0, 1, 8, R.stone[2]); for (let j = 0; j < 7; j++) P.rect(178 - j, 8 + j, 15 + j * 2, 1, j < 2 ? R.teal[4] : R.teal[3]);
      P.rect(172, 15, 27, 1, R.teal[1]);
      if (lamp > 0.08) P.soft(185, 20, 34, R.warm[5], lamp * 0.5);
      P.rect(181, 16, 9, 2, lamp > 0.3 ? WHITE : R.warm[5]);

      // the utensils on the rail, swinging on the snare
      const sw = Math.sin(t * 10) * swing * 4;
      const tool = (x, len, end) => { const ex = x + sw * (len / 30); P.line(x, 32, ex, 32 + len, R.stone[3]); P.line(x + 1, 32, ex + 1, 32 + len, R.stone[5]); end(Math.round(ex), 32 + len); };
      tool(26, 30, (x, y) => { P.circle(x, y + 4, 5, R.stone[4]); P.circle(x - 1, y + 3, 3, R.stone[5]); P.px(x - 2, y + 2, WHITE); });
      tool(44, 26, (x, y) => { P.rect(x - 4, y, 9, 12, INK); P.rect(x - 3, y + 2, 1, 8, R.stone[2]); P.rect(x + 1, y + 2, 1, 8, R.stone[2]); });
      tool(60, 24, (x, y) => { for (let i = 0; i < 4; i++) P.rect(x - 4 + i * 3, y, 1, 12 - Math.abs(i - 1.5) * 2, R.stone[6]); P.rect(x - 3, y + 11, 8, 1, R.stone[5]); });
      tool(82, 20, (x, y) => { P.circle(x, y + 9, 9, R.stone[1]); P.circle(x, y + 9, 7, R.stone[2]); P.rect(x - 1, y, 2, 2, R.stone[1]); P.px(x - 4, y + 5, R.stone[5]); });
      // the mugs on the shelf, hopping on the tambourine
      for (let i = 0; i < 4; i++) { const x = 296 + i * 12, y = 44 - (hop > 0.4 && (i % 2 === (t * 8 | 0) % 2) ? 2 : 0), c = [R.red, R.teal, R.warm, R.day][i]; P.rect(x, y, 9, 12, c[3]); P.rect(x, y, 2, 12, c[4]); P.rect(x + 9, y + 2, 3, 6, c[3]); P.rect(x + 10, y + 4, 1, 2, '#f6ecd2'); P.rect(x, y, 9, 1, WHITE); }
      // the sunbeam from the window across the tiles and worktop
      P.alpha(0.14 + sun * 0.08, () => { P.ctx.fillStyle = R.warm[6]; for (let y = 98; y < CY + 6; y++) { const s = (y - 98) * (1.2 - sun * 2.4); P.ctx.fillRect(Math.round(124 + s), y, 124, 1); } });

      // the hob, the pan of pancakes, a flame that breathes with the bass, steam
      P.rect(24, CY - 4, 84, 4, R.stone[1]); P.rect(24, CY - 4, 84, 1, R.stone[3]);
      const fl = 2 + Math.round(flame * 3 + Math.sin(t * 20) * 0.6);
      for (let i = 0; i < 9; i++) { P.rect(42 + i * 4, CY - 4 - fl, 2, fl, i % 2 ? R.day[2] : R.day[3]); P.px(42 + i * 4, CY - 4 - fl, R.warm[4]); }
      P.rect(36, CY - 12, 48, 7, INK); P.rect(36, CY - 12, 48, 1, R.stone[3]); P.rect(84, CY - 10, 22, 3, INK); P.rect(37, CY - 6, 46, 1, R.stone[2]);
      if (flip > 0) { const a = flipH, h = Math.sin(Math.min(1, a) * Math.PI) * 50, w = Math.max(2, Math.round(Math.abs(Math.cos(a * Math.PI)) * 34)); P.rect(60 - w / 2, CY - 16 - h, w, 4, a > 0.5 ? R.warm[3] : R.warm[4]); P.rect(60 - w / 2, CY - 16 - h, w, 1, R.warm[5]); }
      else { P.rect(43, CY - 16, 34, 4, R.warm[4]); P.rect(43, CY - 16, 34, 1, R.warm[5]); P.px(50, CY - 15, R.warm[2]); P.px(64, CY - 14, R.warm[2]); }
      for (const s of steam) { s.y -= dt * 14; s.life -= dt * 0.4; if (s.life > 0) { const x = s.x + Math.sin(t * 3 + s.ph + s.y * 0.2) * 3; P.alpha(s.life * 0.8, () => { P.rect(x, s.y, 2, 2, WHITE); P.px(x + 2, s.y + 1, R.stone[6]); }); } }
      for (let i = steam.length - 1; i >= 0; i--) if (steam[i].life <= 0) steam.splice(i, 1);
      // the toaster: chrome, with toast that pops on the chops
      const ty = toast > 0.6 ? 18 : toast > 0.3 ? 10 : 3;
      for (const [x, d] of [[192, 0], [206, 2]]) { P.rect(x, CY - 20 - ty + d, 12, 12, R.warm[4]); P.rect(x, CY - 20 - ty + d, 12, 2, R.warm[2]); P.rect(x + 1, CY - 17 - ty + d, 10, 8, R.warm[5]); }
      P.rect(186, CY - 20, 38, 20, R.stone[5]); P.rect(186, CY - 20, 38, 2, WHITE); P.rect(188, CY - 16, 4, 14, R.stone[6]); P.rect(196, CY - 14, 20, 1, R.stone[4]); P.rect(186, CY - 2, 38, 2, R.stone[3]); P.rect(220, CY - 13 + (toast > 0.3 ? -4 : 0), 6, 3, INK);
      if (toast > 0.92) for (let i = 0; i < 3; i++) crumbs.push({ x: 196 + r() * 20, y: CY - 30, vx: (r() - 0.5) * 50, vy: -30, life: 1 });
      for (const c of crumbs) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 140 * dt; c.life -= dt; if (c.life > 0 && c.y < CY) P.px(c.x, c.y, R.warm[3]); }
      for (let i = crumbs.length - 1; i >= 0; i--) if (crumbs[i].life <= 0 || crumbs[i].y >= CY) crumbs.splice(i, 1);
      // a coffee pot with steam on the organ, and a fruit bowl
      P.rect(256, CY - 22, 14, 22, R.stone[2]); P.rect(258, CY - 26, 10, 4, R.stone[1]); P.rect(256, CY - 22, 2, 22, R.stone[4]); P.rect(270, CY - 18, 4, 10, R.stone[1]); P.rect(250, CY - 16, 6, 2, R.stone[2]);
      for (const c of coffee) { c.y -= dt * 8; c.life -= dt * 0.35; if (c.life > 0) P.alpha(c.life * 0.7, () => P.rect(c.x + Math.sin(t * 2 + c.ph + c.y * 0.3) * 2, c.y, 2, 2, WHITE)); }
      for (let i = coffee.length - 1; i >= 0; i--) if (coffee[i].life <= 0) coffee.splice(i, 1);
      P.rect(136, CY - 7, 30, 7, R.stone[6]); P.rect(138, CY - 1, 26, 1, R.stone[4]);
      for (const [x, y, c] of [[142, 12, R.warm[4]], [150, 13, R.red[4]], [158, 12, R.green[5]], [146, 17, R.warm[5]], [154, 17, R.red[3]]]) { P.circle(x, CY - y + 4, 3, c); P.px(x - 1, CY - y + 3, WHITE); }
      // the radio: speaker pumps on the kick, dial glows, aerial
      const pump = kick > 0.5 ? 1 : 0;
      P.rect(296, CY - 36, 64, 36, R.red[3]); P.rect(296, CY - 36, 64, 2, R.red[5]); P.rect(296, CY - 3, 64, 3, R.red[1]); P.rect(296, CY - 36, 2, 36, R.red[4]);
      P.line(300, CY - 36, 284, CY - 62, R.stone[4]); P.px(284, CY - 63, R.stone[6]);
      P.circle(316, CY - 18, 12 + pump, R.wood[1]); for (let y = -10; y <= 10; y += 3) for (let x = -10; x <= 10; x += 3) if (x * x + y * y < 100) P.px(316 + x, CY - 18 + y, pump ? R.wood[3] : R.wood[2]);
      P.circle(316, CY - 18, 3, R.stone[3]);
      P.rect(334, CY - 30, 20, 9, R.warm[5]); P.rect(335, CY - 29, 18, 7, R.warm[6]); for (let x = 337; x < 352; x += 3) P.rect(x, CY - 28, 1, 2, R.wood[2]); P.rect(338 + (t * 0.4 % 13 | 0), CY - 30, 1, 9, R.red[3]);
      P.circle(338, CY - 11, 4, R.stone[6]); P.circle(350, CY - 11, 4, R.stone[6]); P.px(337, CY - 13, WHITE); P.px(349, CY - 13, WHITE);

      if (dim > 0.04) { P.alpha(dim * 0.6, () => P.rect(0, 0, W, H, R.night[1])); P.soft(326, CY - 18, 50, R.warm[5], dim * 0.55); }
      // the tune floating out of the radio
      for (const n of notes) {
        n.x += n.vx * dt; n.y += n.vy * dt; n.vy *= 1 - dt * 0.6; n.life -= dt * 0.25;
        if (n.life <= 0) continue;
        bigNote(P, n.x + Math.sin(t * 3 + n.ph) * 5, n.y, n.life > 0.3 ? n.c : R.stone[5], n.big);
      }
      for (let i = notes.length - 1; i >= 0; i--) if (notes[i].life <= 0 || notes[i].y < -14) notes.splice(i, 1);
      if (flash > 0) P.alpha(flash * 0.25, () => P.rect(0, 0, W, H, WHITE));
    },
  };
}
