// src/pixel/sunday-kitchen.js
// "Sunday Kitchen" as a pixel animation: a kitchen on a Sunday morning. The radio plays the song:
// its speaker pumps on the kick and the sax tune floats out of it as notes (higher notes float
// higher), toast pops on the guitar chops, the utensils swing on the snare, the mugs hop on the
// tambourine, pancakes flip on the crash, the lamp glows with the brass. The breakdown dims the
// room to the radio, the sax solo fills the air with notes, and the sun crosses the window.
import { W, H, PAL, rng } from './pixel.js';

export function create() {
  const r = rng(31);
  let t = 0, zone = 'Intro', kick = 0, swing = 0, hop = 0, flip = 0, flipH = 0, lamp = 0, toast = 0, dim = 0, endAt = -1, flash = 0;
  const notes = [], steam = [], crumbs = [];
  const CY = 70;   // the worktop
  const noteCols = [PAL.amber, PAL.gold, PAL.pink, PAL.orange];

  function note(m, big) {
    notes.push({ x: 150 + r() * 6, y: 50, vy: -(10 + Math.max(0, m - 62) * 0.9), vx: -8 - r() * 10, ph: r() * 6, c: big ? noteCols[r() * 4 | 0] : PAL.amber, big, life: 1 });
    if (notes.length > 60) notes.shift();
  }

  return {
    title: 'Sunday Kitchen',
    song: 'Sunday Kitchen',
    onStep(ev) {
      zone = ev.section;
      if (zone === 'End' && endAt < 0) endAt = t;
      if (ev.kick) kick = ev.kick;
      if (ev.snare) swing = Math.max(swing, ev.snare);
      if (ev.hat > 0.6 || ev.notes.length === 0 && ev.hat) hop = Math.max(hop, ev.hat > 0.6 ? 1 : 0.4);
      if (ev.crash) { flip = 1; flipH = 0; flash = 0.4; }
      for (const n of ev.notes) {
        if (n.kind === 'S:' && ev.k % 2 === 0) note(n.ms[0], zone === 'Sax solo' || zone === 'Chorus');
        if (n.kind === 'C:' && toast <= 0.05) toast = 1;
        if (n.kind === 'T:') lamp = 1;
        if (n.kind === 'B:' && ev.k % 4 === 0) steam.push({ x: 26 + r() * 10, y: CY - 8, life: 1, ph: r() * 6 });
        if (n.kind === 'B:' && zone === 'Breakdown' && ev.k % 2 === 0) note(n.ms[0] + 24, false);
      }
      if (zone === 'Sax solo' && ev.k === 0) { flip = 1; flipH = 0; }
    },
    draw(P, dt) {
      t += dt;
      kick = Math.max(0, kick - dt * 6); swing = Math.max(0, swing - dt * 1.2); hop = Math.max(0, hop - dt * 6); lamp = Math.max(0, lamp - dt * 1.5); flash = Math.max(0, flash - dt * 3);
      toast = Math.max(0, toast - dt * 1.4);
      dim += ((zone === 'Breakdown' ? 1 : 0) - dim) * Math.min(1, dt * 2);
      if (flip > 0) { flipH += dt; if (flipH > 0.9) flip = 0; }
      const sun = Math.min(1, t / 150);   // the sun crosses the window over the song

      // the wall, the window with the garden, gingham curtains
      P.dither(0, 0, W, 48, PAL.white, PAL.pale, 0.5);
      P.rect(0, 46, W, CY - 46, PAL.pale);
      for (let y = 46; y < CY; y += 6) P.rect(0, y, W, 1, PAL.stone);
      for (let y = 46, row = 0; y < CY; y += 6, row++) for (let x = row % 2 * 4; x < W; x += 8) P.rect(x, y, 1, 6, PAL.stone);
      const wx0 = 58, wx1 = 122, wy0 = 8, wy1 = 42;
      P.dither(wx0, wy0, wx1 - wx0, wy1 - wy0, PAL.sky, PAL.pale, 0.3 + sun * 0.3);
      P.circle(wx0 + 8 + sun * 48, wy0 + 12 - Math.sin(sun * Math.PI) * 6, 4, PAL.gold);
      P.rect(wx0, wy1 - 12, wx1 - wx0, 12, PAL.green); for (let x = wx0; x < wx1; x += 3) P.px(x, wy1 - 13 - (x % 2), PAL.green);
      P.rect(wx0 + 40, wy1 - 22, 3, 10, PAL.dark); P.circle(wx0 + 41, wy1 - 24, 6, PAL.green);   // a tree in the garden
      for (let i = 0; i < 4; i++) { const x = (wx0 + 4 + ((i * 17 + t * 6) % 60)); P.px(x, wy0 + 6 + i * 3, PAL.white); }   // a few birds or petals passing
      P.rect(wx0 - 2, wy0 - 2, wx1 - wx0 + 4, 2, PAL.white); P.rect(wx0 - 2, wy1, wx1 - wx0 + 4, 3, PAL.white); P.rect((wx0 + wx1) / 2 - 1, wy0, 2, wy1 - wy0, PAL.white);
      for (const [x0, x1] of [[wx0 - 10, wx0 + 2], [wx1 - 2, wx1 + 10]]) P.dither(x0, wy0 - 4, x1 - x0, wy1 - wy0 + 10, PAL.red, PAL.white, 0.45);
      P.rect(wx0 - 12, wy0 - 5, wx1 - wx0 + 24, 2, PAL.dark);
      // plants on the sill
      for (const x of [wx0 + 6, wx1 - 12]) { P.rect(x, wy1 - 4, 6, 4, PAL.orange); for (let i = 0; i < 3; i++) P.line(x + 3, wy1 - 4, x + 1 + i * 2, wy1 - 9 - (i % 2) * 2 + Math.round(Math.sin(t * 2 + i + x) * 0.6), PAL.green); }

      // the pendant lamp
      P.rect(95, 0, 1, 4, PAL.dark); P.rect(91, 4, 9, 3, PAL.teal);
      if (lamp > 0.1) P.glow(95, 9, 12, PAL.gold, lamp);
      P.rect(93, 7, 5, 1, lamp > 0.3 ? PAL.white : PAL.gold);

      // a rail with utensils that swing on the snare
      P.rect(8, 14, 44, 1, PAL.grey);
      const sw = Math.sin(t * 10) * swing * 3;
      const tool = (x, len, end) => { const ex = x + sw * (len / 20); P.line(x, 15, ex, 15 + len, PAL.grey); end(ex, 15 + len); };
      tool(14, 18, (x, y) => P.circle(x, y + 2, 2, PAL.grey));                                     // ladle
      tool(26, 16, (x, y) => P.rect(x - 2, y, 5, 6, PAL.stone));                                    // spatula
      tool(38, 15, (x, y) => { P.rect(x - 2, y, 1, 6, PAL.stone); P.rect(x + 2, y, 1, 6, PAL.stone); P.rect(x - 1, y + 6, 3, 1, PAL.stone); });   // whisk
      // a shelf with mugs that hop on the tambourine
      P.rect(132, 26, 52, 2, PAL.orange);
      for (let i = 0; i < 4; i++) { const x = 136 + i * 12, y = 20 - (hop > 0.4 && (i % 2 === (t * 8 | 0) % 2) ? 1 : 0); P.rect(x, y, 6, 6, [PAL.red, PAL.teal, PAL.gold, PAL.blue][i]); P.rect(x + 6, y + 1, 2, 3, [PAL.red, PAL.teal, PAL.gold, PAL.blue][i]); P.rect(x + 1, y, 4, 1, PAL.white); }

      // the sunbeam across the worktop
      P.ctx.globalAlpha = 0.18 + sun * 0.1; P.ctx.fillStyle = PAL.gold;
      for (let y = wy1; y < CY; y++) { const s = (y - wy1) * (0.8 - sun * 1.6); P.ctx.fillRect(Math.round(wx0 + s), y, wx1 - wx0, 1); }
      P.ctx.globalAlpha = 1;

      // the worktop and cupboards
      P.rect(0, CY, W, 4, PAL.amber); P.rect(0, CY, W, 1, PAL.gold); P.rect(0, CY + 4, W, H - CY - 4, PAL.teal);
      for (let x = 2; x < W; x += 32) { P.rect(x, CY + 7, 29, H - CY - 7, PAL.teal); P.rect(x, CY + 7, 29, 1, PAL.sky); P.rect(x + 28, CY + 7, 1, H - CY - 7, PAL.deep); P.rect(x + 24, CY + 12, 2, 4, PAL.gold); }
      // the hob: a pan of pancakes, one flipping on the crash, with steam
      P.rect(8, CY - 2, 40, 2, PAL.dark); P.rect(12, CY - 6, 26, 4, PAL.ink); P.rect(38, CY - 5, 12, 2, PAL.ink);
      P.rect(15, CY - 7, 20, 1, PAL.gold);
      if (flip > 0) { const h = Math.sin(Math.min(1, flipH / 0.9) * Math.PI) * 22, a = flipH / 0.9; const w = Math.max(1, Math.round(Math.abs(Math.cos(a * Math.PI)) * 18)); P.rect(25 - w / 2, CY - 9 - h, w, 2, a > 0.5 ? PAL.orange : PAL.gold); }
      else P.rect(16, CY - 9, 18, 2, PAL.gold);
      for (const s of steam) { s.y -= dt * 10; s.life -= dt * 0.5; if (s.life > 0) P.px(s.x + Math.sin(t * 3 + s.ph + s.y * 0.3) * 2, s.y, s.life > 0.5 ? PAL.white : PAL.stone); }
      for (let i = steam.length - 1; i >= 0; i--) if (steam[i].life <= 0) steam.splice(i, 1);
      // the toaster: toast pops on the chops
      const ty = toast > 0.6 ? 8 : toast > 0.3 ? 5 : 2;
      P.rect(104, CY - 2 - ty - 4, 6, 6, PAL.amber); P.rect(112, CY - 2 - ty - 3, 6, 6, PAL.amber); P.rect(104, CY - 2 - ty - 4, 6, 1, PAL.orange); P.rect(112, CY - 2 - ty - 3, 6, 1, PAL.orange);
      P.rect(101, CY - 10, 20, 10, PAL.stone); P.rect(101, CY - 10, 20, 1, PAL.white); P.rect(118, CY - 7, 2, 4, PAL.dark);
      if (toast > 0.9) for (let i = 0; i < 2; i++) crumbs.push({ x: 106 + r() * 10, y: CY - 14, vx: (r() - 0.5) * 30, vy: -20, life: 1 });
      for (const c of crumbs) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 80 * dt; c.life -= dt; if (c.life > 0 && c.y < CY) P.px(c.x, c.y, PAL.orange); }
      for (let i = crumbs.length - 1; i >= 0; i--) if (crumbs[i].life <= 0 || crumbs[i].y >= CY) crumbs.splice(i, 1);
      // the radio: the speaker pumps on the kick, the dial glows
      const pump = kick > 0.5 ? 1 : 0;
      P.rect(140, CY - 18, 34, 18, PAL.red); P.rect(140, CY - 18, 34, 1, PAL.pink); P.rect(146, CY - 22, 1, 4, PAL.dark); P.line(146, CY - 22, 154, CY - 30, PAL.dark);
      P.circle(150, CY - 9, 5 + pump, PAL.dark); P.circle(150, CY - 9, 2, PAL.grey);
      P.rect(160, CY - 14, 11, 4, PAL.ink); P.rect(162 + (t * 0.3 % 7 | 0), CY - 14, 1, 4, PAL.orange); P.rect(160, CY - 7, 3, 3, PAL.gold); P.rect(166, CY - 7, 3, 3, PAL.gold);

      // the breakdown: everything but the radio goes dim
      if (dim > 0.05) { P.ctx.globalAlpha = dim * 0.55; P.rect(0, 0, W, H, PAL.ink); P.ctx.globalAlpha = 1; P.glow(157, CY - 9, 20, PAL.gold, dim * 0.8); }
      // the tune floating out of the radio
      for (const n of notes) {
        n.x += n.vx * dt; n.y += n.vy * dt; n.vy *= 1 - dt * 0.6; n.life -= dt * 0.28;
        if (n.life <= 0) continue;
        const x = n.x + Math.sin(t * 3 + n.ph) * 3, y = n.y, c = n.life > 0.3 ? n.c : PAL.stone;
        P.note(x, y, c, n.big);
      }
      for (let i = notes.length - 1; i >= 0; i--) if (notes[i].life <= 0 || notes[i].y < -6) notes.splice(i, 1);
      if (flash > 0) { P.ctx.globalAlpha = flash * 0.3; P.rect(0, 0, W, H, PAL.white); P.ctx.globalAlpha = 1; }
    },
  };
}
