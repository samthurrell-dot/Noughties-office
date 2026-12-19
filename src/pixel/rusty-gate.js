// src/pixel/rusty-gate.js
// "Rusty Gate" as a pixel animation: a farmyard at sundown. The old gate swings on the shuffle, two
// players sit out in the yard (the left one on a hay bale, the right one on a crate) and each one's
// notes rise over his head when his guitar plays, so you can see the tune being passed between them.
// A hen pecks on the snare, the barn window glows with the organ, fireflies come out on the ride as
// it gets dark, stop time freezes the yard on each hit, and the gate bangs shut at the end.
import { W, H, PAL, rng } from './pixel.js';

export function create() {
  const r = rng(67);
  let t = 0, zone = 'Intro', open = 0.5, push = 0, peck = 0, glow = 0, still = 0, flash = 0, endAt = -1, tapL = 0, tapR = 0, strumL = 0, strumR = 0, clang = 0;
  const notes = [], flies = [], sparks = [];
  const stars = Array.from({ length: 40 }, () => ({ x: r() * W, y: r() * 40 }));
  const GY = 80;   // the ground line at the fence

  function noteAt(x, m, big) { notes.push({ x: x + r() * 4 - 2, y: 56, vy: -(8 + Math.max(0, m - 60) * 0.6), ph: r() * 6, big, c: big ? [PAL.gold, PAL.pink, PAL.amber, PAL.white][r() * 4 | 0] : PAL.gold, life: 1 }); if (notes.length > 50) notes.shift(); }

  return {
    title: 'Rusty Gate',
    song: 'Rusty Gate',
    onStep(ev) {
      zone = ev.section;
      if (zone === 'End' && endAt < 0) { endAt = t; }
      if (zone === 'Stop time' && ev.crash) { still = 2.2; flash = 0.7; clang = 1; for (let i = 0; i < 8; i++) sparks.push({ x: 82, y: 70 + r() * 8, vx: (r() - 0.5) * 60, vy: -r() * 40, life: 1 }); }
      if (zone === 'End' && ev.crash) { flash = 0.6; clang = 1; for (let i = 0; i < 10; i++) sparks.push({ x: 82, y: 70 + r() * 8, vx: (r() - 0.5) * 60, vy: -r() * 40, life: 1 }); }
      if (ev.kick) { push = Math.max(push, ev.kick); tapL = 1; tapR = 1; }
      if (ev.snare) peck = 1;
      if (ev.ride && flies.length < 40 && t > 30) flies.push({ x: r() * W, y: 50 + r() * 40, life: 1, ph: r() * 6 });
      for (const n of ev.notes) {
        if (n.kind === 'O:') glow = Math.max(glow, 0.6);
        if (n.kind === 'R:') {
          const left = n.pan < 0, big = zone === 'Guitar solo';
          if (left) { strumL = 1; if (ev.k % 2 === 0 || big) noteAt(32, n.ms[0], big); } else { strumR = 1; if (ev.k % 2 === 0) noteAt(158, n.ms[0], false); }
        }
      }
    },
    draw(P, dt) {
      t += dt;
      const night = Math.min(1, t / 95);
      push = Math.max(0, push - dt * 3); peck = Math.max(0, peck - dt * 6); glow = Math.max(0.15, glow - dt * 0.4); flash = Math.max(0, flash - dt * 3); clang = Math.max(0, clang - dt * 2);
      tapL = Math.max(0, tapL - dt * 6); tapR = Math.max(0, tapR - dt * 6); strumL = Math.max(0, strumL - dt * 5); strumR = Math.max(0, strumR - dt * 5);
      if (still > 0) still -= dt;
      const frozen = still > 0 && zone === 'Stop time';
      // the gate: swings with the shuffle, bangs shut in stop time and at the end
      const shut = endAt >= 0 || frozen;
      const want = shut ? 0 : 0.35 + Math.sin(t * Math.PI * 100 / 60) * 0.18 + push * 0.25;
      open += (want - open) * Math.min(1, dt * (shut ? 14 : 4));

      // the sky from sunset to night
      const bands = night < 0.5 ? [PAL.dusk, PAL.pink, PAL.orange, PAL.gold] : [PAL.ink, PAL.night, PAL.dusk, PAL.pink];
      const nb = night < 0.5 ? [PAL.night, PAL.dusk, PAL.pink, PAL.orange] : [PAL.ink, PAL.night, PAL.deep, PAL.dusk];
      const k = night < 0.5 ? night * 2 : (night - 0.5) * 2;
      for (let i = 0; i < 4; i++) P.dither(0, i * 15, W, 15, bands[i], nb[i], k);
      if (night > 0.5) for (const s of stars) P.px(s.x, s.y, (s.x * 7 + (t * 2 | 0)) % 9 < 1 ? PAL.white : PAL.grey);
      P.circle(120, 46 + night * 30, 9, night < 0.6 ? PAL.orange : PAL.red);
      if (night > 0.6) P.circle(30, 18, 5, PAL.pale);
      // far fields and a tree, the barn with its window glowing on the organ
      P.rect(0, 58, W, GY - 58, night > 0.6 ? PAL.night : PAL.dark);
      for (let x = 0; x < W; x++) P.px(x, 58 - (Math.sin(x * 0.07) * 2 + 1 | 0), night > 0.6 ? PAL.night : PAL.dark);
      P.rect(150, 36, 3, 24, PAL.ink); P.circle(151, 32, 10, PAL.ink); P.circle(144, 36, 6, PAL.ink); P.circle(159, 36, 6, PAL.ink);
      P.rect(10, 40, 40, 30, PAL.red); for (let j = 0; j < 12; j++) P.rect(8 + j, 40 - j, 44 - j * 2, 1, PAL.dark);
      P.rect(10, 40, 40, 1, PAL.orange); P.rect(24, 54, 12, 16, PAL.dark); P.line(24, 54, 35, 69, PAL.red); P.line(35, 54, 24, 69, PAL.red);
      P.rect(27, 32, 6, 5, glow > 0.35 ? PAL.gold : PAL.amber); P.glow(30, 34, 8, PAL.gold, glow * 0.7); P.rect(29, 32, 1, 5, PAL.dark);

      // the fence and the rusty gate between two posts
      P.rect(0, GY - 12, 80, 2, PAL.orange); P.rect(0, GY - 6, 80, 2, PAL.orange); P.rect(114, GY - 12, W - 114, 2, PAL.orange); P.rect(114, GY - 6, W - 114, 2, PAL.orange);
      for (let x = 4; x < W; x += 16) if (x < 76 || x > 116) P.rect(x, GY - 15, 3, 15, PAL.dark);
      P.rect(78, GY - 18, 4, 18, PAL.dark); P.rect(112, GY - 18, 4, 18, PAL.dark);
      const gw = Math.max(2, Math.round(30 * Math.cos(open * Math.PI / 2))), gx = 82, top = GY - 16;
      P.rect(gx, top, gw, 2, PAL.stone); P.rect(gx, top + 6, gw, 1, PAL.stone); P.rect(gx, top + 12, gw, 2, PAL.stone);
      P.rect(gx + gw - 2, top, 2, 14, PAL.stone); P.line(gx, top + 13, gx + gw - 1, top, PAL.stone);
      for (let i = 0; i < 6; i++) P.px(gx + ((i * 11) % Math.max(1, gw)), top + (i * 5) % 14, PAL.orange);   // rust
      P.rect(gx - 1, top + 1, 2, 2, PAL.grey); P.rect(gx - 1, top + 11, 2, 2, PAL.grey);
      for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 80 * dt; s.life -= dt * 2; if (s.life > 0) P.px(s.x, s.y, PAL.gold); }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);

      // the yard
      P.dither(0, GY, W, H - GY, PAL.dark, night > 0.6 ? PAL.ink : PAL.orange, night > 0.6 ? 0.3 : 0.18);
      // the left player on a hay bale, the right player on a crate
      // a seated player facing the middle (dir 1 faces right, -1 left): seat, legs with a tapping foot,
      // shirt, face, hat, the guitar across his lap, the fretting arm and the picking hand
      const player = (x, dir, seat, tap, strum, shirt) => {
        const R = (dx, y, w, h, c) => P.rect(dir > 0 ? x + dx : x - dx - w + 1, y, w, h, c);
        if (seat === 'hay') { R(-12, 92, 24, 12, PAL.gold); for (let i = 0; i < 5; i++) R(-11 + i * 5, 93, 1, 10, PAL.amber); R(-12, 92, 24, 1, PAL.white); }
        else { R(-10, 92, 20, 12, PAL.orange); R(-10, 96, 20, 1, PAL.dark); R(-10, 100, 20, 1, PAL.dark); R(-10, 92, 20, 1, PAL.amber); }
        R(-2, 88, 12, 4, PAL.deep); R(8, 90 - (tap > 0.5 ? 1 : 0), 4, 13, PAL.deep); R(8, 102 - (tap > 0.5 ? 1 : 0), 6, 2, PAL.ink);   // thigh, shin, boot
        R(-4, 74, 9, 16, shirt); R(-4, 74, 9, 1, PAL.white);
        R(-3, 66, 7, 8, PAL.amber); R(2, 68, 1, 1, PAL.ink); R(-3, 72, 7, 1, PAL.orange);   // face, eye, chin shadow
        R(-6, 66, 13, 2, PAL.dark); R(-3, 61, 7, 5, PAL.dark); R(-3, 64, 7, 1, PAL.red);   // hat with a band
        P.circle(dir > 0 ? x + 3 : x - 3, 87, 4, PAL.orange); P.px(dir > 0 ? x + 4 : x - 4, 86, PAL.dark);
        R(6, 84, 13, 2, PAL.amber); R(19, 83, 3, 3, PAL.dark);   // the neck and the head of the guitar
        P.line(dir > 0 ? x + 3 : x - 3, 77, dir > 0 ? x + 15 : x - 15, 84, shirt);   // the fretting arm
        R(0, 85 + (strum > 0.5 ? 2 : 0), 3, 2, PAL.amber);   // the picking hand moves when he plays
      };
      if (zone === 'Guitar solo') { P.ctx.globalAlpha = 0.18; P.ctx.fillStyle = PAL.pale; for (let y = 0; y < 100; y++) P.ctx.fillRect(Math.round(30 - 4 - y * 0.12), y, Math.round(8 + y * 0.24), 1); P.ctx.globalAlpha = 1; }
      player(30, 1, 'hay', tapL, frozen ? 0 : strumL, PAL.blue);
      player(162, -1, 'crate', tapR, frozen ? 0 : strumR, PAL.red);
      // the hen, pecking on the snare
      const hx = 120, hy = 100, down = !frozen && peck > 0.4;
      P.rect(hx, hy - 5, 8, 5, PAL.white); P.rect(hx - 1, hy - 4, 1, 2, PAL.white); P.rect(hx + 1, hy, 1, 2, PAL.gold); P.rect(hx + 5, hy, 1, 2, PAL.gold);
      if (down) { P.rect(hx + 8, hy - 3, 3, 3, PAL.white); P.px(hx + 11, hy - 1, PAL.gold); P.px(hx + 9, hy - 4, PAL.red); }
      else { P.rect(hx + 7, hy - 8, 3, 4, PAL.white); P.px(hx + 10, hy - 7, PAL.gold); P.px(hx + 8, hy - 9, PAL.red); P.px(hx + 8, hy - 7, PAL.ink); }

      // the notes rising over each player
      for (const n of notes) {
        if (!frozen) { n.y += n.vy * dt; n.vy *= 1 - dt * 0.5; n.life -= dt * 0.35; }
        if (n.life <= 0) continue;
        const x = n.x + Math.sin(t * 2.5 + n.ph) * 2, c = n.life > 0.35 ? n.c : PAL.grey;
        P.note(x, n.y, c, n.big);
      }
      for (let i = notes.length - 1; i >= 0; i--) if (notes[i].life <= 0 || notes[i].y < -6) notes.splice(i, 1);
      // fireflies after dark
      for (const f of flies) { if (!frozen) { f.life -= dt * 0.15; f.x += Math.sin(t + f.ph) * dt * 5; f.y += Math.cos(t * 1.2 + f.ph) * dt * 3; } if (f.life > 0 && Math.sin(t * 3 + f.ph) > 0) P.px(f.x, f.y, PAL.gold); }
      for (let i = flies.length - 1; i >= 0; i--) if (flies[i].life <= 0) flies.splice(i, 1);
      if (flash > 0) { P.ctx.globalAlpha = flash * 0.35; P.rect(0, 0, W, H, PAL.white); P.ctx.globalAlpha = 1; }
    },
  };
}
