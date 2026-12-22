// src/pixel/hd/rusty-gate.js
// "Rusty Gate", the detailed version (384x216): a farmyard at sundown. The old gate swings on the
// shuffle, two players sit out in the yard (the left one on a hay bale, the right one on a crate) and
// each one's notes rise over his head when his guitar plays, so you can see the tune passed between
// them. The wind pump turns, a hen and her chicks peck on the snare, the hayloft glows with the organ,
// a lantern on the fence comes on as it gets dark, fireflies come out on the ride, stop time freezes
// the yard on each hit, and the gate bangs shut at the end.
import { rng } from '../pixel.js';
import { W, H, SIZE, R, INK, WHITE, hd } from './kit.js';
export { SIZE };

export function create() {
  const r = rng(567);
  let ready = false, t = 0, zone = 'Intro', open = 0.5, push = 0, peck = 0, glow = 0, still = 0, flash = 0, endAt = -1, tapL = 0, tapR = 0, strumL = 0, strumR = 0, blades = 0, spin = 0.6;
  const notes = [], flies = [], sparks = [];
  const stars = Array.from({ length: 110 }, () => ({ x: r() * W, y: r() * 90, b: r() < 0.12 }));
  const GY = 158;   // the ground line at the fence
  const NOTE = [R.warm[5], R.pink[3], R.warm[6], WHITE, R.teal[5]];
  let barn = null, barnDark = null;

  function makeBarn() {
    const cv = new OffscreenCanvas(110, 110), q = cv.getContext('2d'), f = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
    // a red plank barn with a pitched roof, white trim, a cross-braced door and a hayloft window; a silo beside it
    f(78, 20, 24, 90, R.stone[4]); for (let y = 24; y < 110; y += 6) f(78, y, 24, 1, R.stone[3]); f(78, 20, 3, 90, R.stone[5]); for (let j = 0; j < 10; j++) f(78 + j * 0.5, 20 - j, 24 - j, 1, R.stone[3]);
    f(4, 46, 74, 64, R.red[3]); for (let x = 4; x < 78; x += 5) f(x, 46, 1, 64, R.red[2]); f(4, 46, 3, 64, R.red[4]);
    for (let j = 0; j < 30; j++) { const w = 82 - j * 2.6; f(41 - w / 2, 46 - j, w, 1, j % 5 === 0 ? R.stone[2] : R.stone[3]); }
    for (let j = 0; j < 30; j++) { const w = 82 - j * 2.6; f(41 - w / 2, 46 - j, 2, 1, WHITE); f(41 + w / 2 - 2, 46 - j, 2, 1, WHITE); }
    f(22, 74, 38, 36, R.red[2]); f(22, 74, 38, 2, WHITE); f(22, 74, 2, 36, WHITE); f(58, 74, 2, 36, WHITE); f(40, 74, 2, 36, WHITE);
    for (let i = 0; i < 36; i++) { f(23 + i * 0.5, 75 + i, 2, 1, WHITE); f(58 - i * 0.5, 75 + i, 2, 1, WHITE); }
    f(34, 52, 14, 12, WHITE); f(36, 54, 10, 8, INK);
    return cv;
  }
  function noteAt(x, m, big) { notes.push({ x: x + r() * 8 - 4, y: 106, vy: -(16 + Math.max(0, m - 60) * 1.2), ph: r() * 6, big, c: big ? NOTE[r() * NOTE.length | 0] : R.warm[5], life: 1 }); if (notes.length > 60) notes.shift(); }

  return {
    title: 'Rusty Gate', song: 'Rusty Gate',
    onStep(ev) {
      zone = ev.section;
      if (zone === 'End' && endAt < 0) endAt = t;
      const bang = () => { flash = 0.6; for (let i = 0; i < 14; i++) sparks.push({ x: 160, y: GY - 28 + r() * 24, vx: (r() - 0.5) * 120, vy: -r() * 80, life: 1 }); };
      if (zone === 'Stop time' && ev.crash) { still = 2.2; bang(); }
      if (zone === 'End' && ev.crash) bang();
      if (ev.kick) { push = Math.max(push, ev.kick); tapL = 1; tapR = 1; spin = Math.min(2.5, spin + 0.3); }
      if (ev.snare) peck = 1;
      if (ev.ride && flies.length < 50 && t > 30) flies.push({ x: r() * W, y: 100 + r() * 80, life: 1, ph: r() * 6 });
      for (const n of ev.notes) {
        if (n.kind === 'O:') glow = Math.max(glow, 0.7);
        if (n.kind === 'R:') {
          const left = n.pan < 0, big = zone === 'Guitar solo';
          if (left) { strumL = 1; if (ev.k % 2 === 0 || big) noteAt(66, n.ms[0], big); } else { strumR = 1; if (ev.k % 2 === 0) noteAt(316, n.ms[0], false); }
        }
      }
    },
    draw(P, dt) {
      if (!ready) {
        hd(P); barn = makeBarn();
        // the same barn in night shade: darkened only where the barn is (no box around it)
        barnDark = new OffscreenCanvas(110, 110); const q = barnDark.getContext('2d'); q.drawImage(barn, 0, 0); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = 0.7; q.fillStyle = R.night[1]; q.fillRect(0, 0, 110, 110);
        ready = true;
      }
      t += dt;
      const night = Math.min(1, t / 95);
      push = Math.max(0, push - dt * 3); peck = Math.max(0, peck - dt * 6); glow = Math.max(0.2, glow - dt * 0.35); flash = Math.max(0, flash - dt * 3);
      tapL = Math.max(0, tapL - dt * 6); tapR = Math.max(0, tapR - dt * 6); strumL = Math.max(0, strumL - dt * 5); strumR = Math.max(0, strumR - dt * 5);
      spin += (0.6 - spin) * Math.min(1, dt * 0.8);
      if (still > 0) still -= dt;
      const frozen = still > 0 && zone === 'Stop time';
      if (!frozen) blades += spin * dt;
      const shut = endAt >= 0 || frozen;
      const want = shut ? 0 : 0.35 + Math.sin(t * Math.PI * 100 / 60) * 0.2 + push * 0.25;
      open += (want - open) * Math.min(1, dt * (shut ? 14 : 4));

      // the sky from sunset to night, the sun going down, stars and the moon coming out
      P.sky('dusk', 0, 0, W, GY, [R.dusk[1], R.dusk[2], R.dusk[3], R.dusk[4], R.dusk[5], R.dusk[6], R.dusk[7]]);
      P.alpha(night, () => P.sky('night', 0, 0, W, GY, [R.night[0], R.night[1], R.night[2], R.night[3], R.dusk[1], R.dusk[2], R.dusk[3]]));
      if (night > 0.4) P.alpha((night - 0.4) / 0.6, () => { for (const s of stars) { P.px(s.x, s.y, s.b ? WHITE : R.stone[5]); if (s.b && (s.x * 7 + (t * 2 | 0)) % 13 < 1) { P.px(s.x - 1, s.y, R.night[5]); P.px(s.x + 1, s.y, R.night[5]); } } });
      const sunY = 112 + night * 60;
      P.soft(250, sunY, 46, R.dusk[6], 0.5 * (1 - night * 0.7)); P.circle(250, sunY, 17, night < 0.6 ? R.dusk[6] : R.red[4]); P.circle(250, sunY, 13, night < 0.6 ? R.dusk[7] : R.dusk[5]);
      if (night > 0.5) { P.soft(60, 30, 20, R.night[5], (night - 0.5) * 0.8); P.circle(60, 30, 8, R.stone[6]); P.circle(61, 29, 7, R.stone[7]); P.px(58, 31, R.stone[5]); }
      // far fields in rows, the wind pump, the barn, the oak
      const fieldA = night > 0.6 ? R.night[1] : R.dusk[0], fieldB = night > 0.6 ? R.night[2] : R.dusk[1];
      for (let x = 0; x < W; x++) { const top = 126 - Math.sin(x * 0.012 + 1) * 6 - Math.sin(x * 0.04) * 2; P.rect(x, top, 1, GY - top, fieldA); }
      for (let y = 130; y < GY; y += 4) P.rect(0, y, W, 1, fieldB);
      const wx = 300, wy = 126;
      for (let j = 0; j < 46; j++) { const w = 1 + j * 0.2; P.rect(wx - w, wy - 46 + j, 1, 1, INK); P.rect(wx + w, wy - 46 + j, 1, 1, INK); if (j % 9 === 0) P.rect(wx - w, wy - 46 + j, w * 2, 1, INK); }
      for (let i = 0; i < 12; i++) { const a = blades + i * Math.PI / 6; P.line(wx, wy - 48, wx + Math.cos(a) * 12, wy - 48 + Math.sin(a) * 12, INK); }
      P.rect(wx - 1, wy - 49, 3, 3, INK); P.rect(wx + 2, wy - 49, 12, 1, INK); P.rect(wx + 12, wy - 52, 2, 7, INK);
      P.ctx.drawImage(barn, 6, GY - 110);
      if (night > 0.3) P.alpha(Math.min(1, (night - 0.3) * 1.6), () => P.ctx.drawImage(barnDark, 6, GY - 110));
      P.rect(42, GY - 56, 10, 8, glow > 0.4 ? R.warm[6] : R.warm[4]); P.soft(47, GY - 52, 18, R.warm[5], glow * 0.6); P.rect(46, GY - 56, 1, 8, INK); P.rect(42, GY - 53, 10, 1, INK);
      P.rect(348, 70, 6, GY - 70, INK); for (const [dx, dy, rr] of [[0, -6, 22], [-18, 4, 14], [20, 2, 16], [-8, -20, 14], [12, -18, 13], [30, 12, 10], [-28, 14, 9]]) P.circle(351 + dx, 70 + dy, rr, INK);
      P.line(351, 92, 330, 80, INK); P.line(352, 96, 374, 86, INK);

      // the fence, the rusty gate between two posts, a lantern on the right post
      const rail = night > 0.6 ? R.wood[2] : R.wood[3], railHi = night > 0.6 ? R.wood[3] : R.wood[5];
      for (const [a, b] of [[0, 146], [212, W]]) { P.rect(a, GY - 28, b - a, 4, rail); P.rect(a, GY - 28, b - a, 1, railHi); P.rect(a, GY - 14, b - a, 4, rail); P.rect(a, GY - 14, b - a, 1, railHi); }
      for (let x = 6; x < W; x += 30) if (x < 140 || x > 214) { P.rect(x, GY - 34, 6, 34, R.wood[1]); P.rect(x, GY - 34, 2, 34, R.wood[2]); }
      P.rect(146, GY - 40, 8, 40, R.wood[1]); P.rect(146, GY - 40, 3, 40, R.wood[2]); P.rect(206, GY - 40, 8, 40, R.wood[1]); P.rect(206, GY - 40, 3, 40, R.wood[2]);
      const gw = Math.max(3, Math.round(52 * Math.cos(open * Math.PI / 2))), gx = 154, top = GY - 34, rust = [R.warm[2], R.red[2], R.warm[3]];
      for (const y of [top, top + 10, top + 20, top + 29]) { P.rect(gx, y, gw, 3, R.stone[4]); P.rect(gx, y, gw, 1, R.stone[6]); }
      for (let i = 0; i < 5; i++) P.rect(gx + Math.round(gw * i / 4) - (i === 4 ? 2 : 0), top, 2, 32, R.stone[4]);
      P.line(gx, top + 31, gx + gw - 1, top, R.stone[5]); P.line(gx + 1, top + 31, gx + gw, top, R.stone[3]);
      for (let i = 0; i < 18; i++) P.px(gx + ((i * 17) % Math.max(1, gw)), top + (i * 7) % 32, rust[i % 3]);
      P.rect(gx - 2, top + 2, 4, 4, R.stone[2]); P.rect(gx - 2, top + 25, 4, 4, R.stone[2]);
      const lantern = Math.max(0, (night - 0.35) / 0.4);
      P.rect(216, GY - 46, 1, 6, INK); P.rect(213, GY - 40, 7, 9, R.stone[2]); P.rect(214, GY - 39, 5, 7, lantern > 0.1 ? R.warm[5] : R.stone[3]);
      if (lantern > 0.05) P.soft(216, GY - 36, 50, R.warm[5], Math.min(1, lantern) * 0.35);
      for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 160 * dt; s.life -= dt * 1.8; if (s.life > 0) P.rect(s.x, s.y, 2, 1, s.life > 0.5 ? R.warm[6] : R.warm[4]); }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);

      // the yard: dirt with straw
      P.rect(0, GY, W, H - GY, night > 0.6 ? R.wood[0] : R.wood[1]);
      for (let i = 0; i < 160; i++) { const x = (i * 97) % W, y = GY + 2 + (i * 31) % (H - GY - 2); P.rect(x, y, 3, 1, i % 4 ? (night > 0.6 ? R.wood[1] : R.wood[2]) : (night > 0.6 ? R.warm[1] : R.warm[3])); }
      if (zone === 'Guitar solo') P.alpha(0.16, () => { P.ctx.fillStyle = R.stone[7]; for (let y = 0; y < 206; y++) P.ctx.fillRect(Math.round(60 - 8 - y * 0.16), y, Math.round(16 + y * 0.32), 1); });

      // a seated player facing the middle (dir 1 faces right): seat, legs and a tapping boot, shirt with
      // a shadow side, face with an eye and a beard, hat with a band, the guitar across his lap
      const player = (x, dir, seat, tap, strum, shirt, hat) => {
        const Rr = (dx, y, w, h, c) => P.rect(dir > 0 ? x + dx : x - dx - w + 1, y, w, h, c), y0 = GY + 8;
        if (seat === 'hay') { Rr(-22, y0 + 16, 44, 22, R.warm[4]); for (let i = 0; i < 9; i++) Rr(-21 + i * 5, y0 + 17, 1, 20, R.warm[3]); Rr(-22, y0 + 16, 44, 2, R.warm[6]); Rr(-22, y0 + 24, 44, 1, R.wood[2]); Rr(-22, y0 + 31, 44, 1, R.wood[2]); }
        else { Rr(-18, y0 + 16, 36, 22, R.wood[3]); Rr(-18, y0 + 16, 36, 2, R.wood[5]); for (const yy of [23, 30]) Rr(-18, y0 + yy, 36, 1, R.wood[1]); Rr(-18, y0 + 16, 2, 22, R.wood[2]); Rr(16, y0 + 16, 2, 22, R.wood[2]); }
        const lift = tap > 0.5 ? 2 : 0;
        Rr(-4, y0 + 9, 22, 7, R.night[3]); Rr(14, y0 + 13 - lift, 7, 24, R.night[3]); Rr(14, y0 + 13 - lift, 2, 24, R.night[4]); Rr(13, y0 + 35 - lift, 11, 4, INK);
        Rr(-8, y0 + 32, 7, 6, R.night[3]); Rr(-9, y0 + 36, 10, 3, INK);
        Rr(-8, y0 - 20, 16, 30, shirt[2]); Rr(-8, y0 - 20, 5, 30, shirt[1]); Rr(-8, y0 - 20, 16, 2, shirt[3]);
        Rr(-5, y0 - 34, 12, 14, R.skin[3]); Rr(-5, y0 - 34, 4, 14, R.skin[2]); Rr(4, y0 - 29, 2, 2, INK); Rr(-4, y0 - 24, 11, 5, R.wood[2]); Rr(6, y0 - 26, 2, 1, R.skin[1]);
        Rr(-11, y0 - 35, 24, 3, hat[1]); Rr(-6, y0 - 44, 14, 9, hat[2]); Rr(-6, y0 - 37, 14, 2, R.red[3]); Rr(-6, y0 - 44, 14, 1, hat[3]);
        // the guitar: body with a waist and sound hole, neck to the left of the body as he faces
        const gx = dir > 0 ? x + 6 : x - 6;
        P.circle(gx, y0 + 4, 9, R.warm[3]); P.circle(gx + (dir > 0 ? 6 : -6), y0 - 1, 6, R.warm[3]); P.circle(gx, y0 + 4, 3, INK); P.circle(gx + (dir > 0 ? -2 : 2), y0 + 2, 6, R.warm[4]); P.circle(gx, y0 + 4, 3, INK);
        Rr(14, y0 - 9, 26, 3, R.wood[1]); Rr(40, y0 - 11, 7, 5, R.wood[0]); Rr(14, y0 - 8, 26, 1, R.stone[5]);
        P.line(dir > 0 ? x + 2 : x - 2, y0 - 16, dir > 0 ? x + 30 : x - 30, y0 - 10, shirt[1]); Rr(28, y0 - 12, 4, 4, R.skin[3]);   // the fretting arm and hand
        Rr(-2, y0 - 2 + (strum > 0.5 ? 4 : 0), 6, 4, R.skin[3]); Rr(-6, y0 - 12, 5, 12 + (strum > 0.5 ? 4 : 0), shirt[2]);   // the picking arm moves when he plays
      };
      const fz = frozen ? 0 : 1;
      player(60, 1, 'hay', tapL * fz, strumL * fz, R.day, [0, R.wood[1], R.wood[2], R.wood[3]]);
      player(322, -1, 'crate', tapR * fz, strumR * fz, R.red, [0, INK, R.stone[1], R.stone[2]]);
      // the hen and two chicks, pecking on the snare
      const hen = (hx, hy, s, down) => {
        P.circle(hx, hy - 6 * s, Math.round(6 * s), WHITE); P.rect(hx - 8 * s, hy - 9 * s, 4 * s, 5 * s, WHITE); P.rect(hx - 3 * s, hy - 4 * s, 6 * s, 2 * s, R.stone[6]);
        P.rect(hx - 2, hy - 1, 1, 3, R.warm[4]); P.rect(hx + 2, hy - 1, 1, 3, R.warm[4]);
        if (down) { P.rect(hx + 5 * s, hy - 5 * s, 4 * s, 4 * s, WHITE); P.rect(hx + 9 * s, hy - 3 * s, 2, 1, R.warm[4]); P.px(hx + 7 * s, hy - 6 * s, R.red[4]); }
        else { P.rect(hx + 4 * s, hy - 14 * s, 5 * s, 6 * s, WHITE); P.rect(hx + 9 * s, hy - 12 * s, 2, 1, R.warm[4]); P.rect(hx + 5 * s, hy - 16 * s, 3, 2, R.red[4]); P.px(hx + 7 * s, hy - 12 * s, INK); P.px(hx + 7 * s, hy - 9 * s, R.red[3]); }
      };
      const down = !frozen && peck > 0.4;
      hen(208, 196, 1, down);
      for (const [cx, ph] of [[236, 0], [248, 1]]) { const d = !frozen && peck > 0.4 && ph === ((t * 3 | 0) % 2); P.circle(cx, 194, 3, R.warm[5]); P.rect(cx + (d ? 2 : 1), d ? 194 : 189, 3, 3, R.warm[5]); P.px(cx + (d ? 5 : 4), d ? 195 : 190, R.warm[3]); P.px(cx + 2, d ? 194 : 190, INK); }

      // the notes rising over each player
      for (const n of notes) {
        if (!frozen) { n.y += n.vy * dt; n.vy *= 1 - dt * 0.5; n.life -= dt * 0.32; }
        if (n.life <= 0) continue;
        P.quaver(n.x + Math.sin(t * 2.5 + n.ph) * 4, n.y, n.life > 0.35 ? n.c : R.stone[4], n.big);
      }
      for (let i = notes.length - 1; i >= 0; i--) if (notes[i].life <= 0 || notes[i].y < -14) notes.splice(i, 1);
      for (const f of flies) { if (!frozen) { f.life -= dt * 0.14; f.x += Math.sin(t + f.ph) * dt * 8; f.y += Math.cos(t * 1.2 + f.ph) * dt * 5; } if (f.life > 0 && Math.sin(t * 3 + f.ph) > 0) { P.soft(f.x, f.y, 4, R.warm[6], 0.5); P.px(f.x, f.y, R.warm[6]); } }
      for (let i = flies.length - 1; i >= 0; i--) if (flies[i].life <= 0) flies.splice(i, 1);
      if (flash > 0) P.alpha(flash * 0.3, () => P.rect(0, 0, W, H, WHITE));
    },
  };
}
