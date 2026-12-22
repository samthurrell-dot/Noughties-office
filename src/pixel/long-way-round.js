// src/pixel/long-way-round.js
// "Long Way Round" as a pixel animation: an old pickup takes the long road home through the
// countryside, from a golden afternoon through sunset and a starry night to the next morning.
// Fence posts pass on the kick, birds fly up on the piano tune by day and fireflies come out by
// night, a flock lifts on the crash, shooting stars cross on the guitar solo, and at the end the
// truck pulls up at a farmhouse with its porch light on.
import { W, H, PAL, rng } from './pixel.js';

const SKIES = [
  [PAL.sky, PAL.pale, PAL.gold, PAL.amber],      // 0 a golden afternoon
  [PAL.dusk, PAL.pink, PAL.orange, PAL.gold],    // 1 sunset
  [PAL.night, PAL.dusk, PAL.pink, PAL.orange],   // 2 dusk
  [PAL.ink, PAL.night, PAL.deep, PAL.dusk],      // 3 night
  [PAL.deep, PAL.dusk, PAL.pink, PAL.orange],    // 4 dawn
  [PAL.blue, PAL.sky, PAL.pale, PAL.gold],       // 5 morning
];
const HILLS = [[PAL.blue, PAL.green], [PAL.dusk, PAL.teal], [PAL.deep, PAL.dark], [PAL.night, PAL.ink], [PAL.dusk, PAL.dark], [PAL.blue, PAL.green]];

export function create() {
  const r = rng(59);
  let t = 0, stage = 0, from = 0, fade = 1, choruses = 0, verses = 0, last = '', scroll = 0, speed = 1, bump = 0, endAt = -1;
  const posts = [], poles = [], birds = [], flies = [], shoot = [], dust = [];
  const stars = Array.from({ length: 60 }, () => ({ x: r() * W, y: r() * 50, tw: 0, b: r() < 0.3 }));
  const wheat = Array.from({ length: 48 }, (_, i) => ({ x: i * 4 + (r() * 3 | 0), h: 3 + (r() * 3 | 0), lit: 0 }));
  const ROAD = 86;
  function go(s) { if (s !== stage) { from = stage; stage = s; fade = 0; } }
  function setSection(name) {
    if (name === last) return;
    last = name;
    if (name === 'Chorus') { choruses++; go([1, 3, 4][choruses - 1] ?? 4); }
    if (name === 'Verse') { verses++; if (verses === 2) go(2); }
    if (name === 'Last line') go(5);
    if (name === 'End' && endAt < 0) endAt = t;
  }
  const night = () => stage === 3 || (stage === 2 && fade > 0.5);

  return {
    title: 'Long Way Round',
    song: 'Long Way Round',
    onStep(ev) {
      setSection(ev.section);
      if (ev.kick) { bump = 1; posts.push({ x: W + 4 }); if (!night()) dust.push({ x: 66, y: ROAD - 2, life: 1 }); }
      if (ev.k === 0) poles.push({ x: W + 10 });
      if (ev.crash) { if (night()) shoot.push({ x: 40 + r() * 140, y: 4 + r() * 20, life: 1 }); else for (let i = 0; i < 9; i++) birds.push({ x: 120 + r() * 50, y: 56 + r() * 8, vx: -14 - r() * 10, vy: -12 - r() * 8, ph: r() * 6 }); }
      for (const n of ev.notes) {
        if (n.kind === 'K:' && n.ms[0] > 64 && ev.k % 6 === 0) { if (night()) flies.push({ x: r() * W, y: 60 + r() * 20, life: 1, ph: r() * 6 }); else birds.push({ x: W + 4, y: 10 + Math.max(0, 90 - n.ms[0]) * 1.6, vx: -18, vy: 0, ph: r() * 6 }); }
        if (n.kind === 'g:') wheat[(n.ms[0] * 5 + ev.k) % wheat.length].lit = 1;
        if (n.kind === 'R:' && ev.k % 3 === 0) shoot.push({ x: 60 + r() * 130, y: 2 + r() * 24, life: 1 });
      }
    },
    draw(P, dt) {
      t += dt;
      fade = Math.min(1, fade + dt * 0.25);
      const target = endAt >= 0 ? Math.max(0, 1 - (t - endAt) / 3) : 1;
      speed += (target - speed) * Math.min(1, dt * 2);
      scroll += speed * 40 * dt; bump = Math.max(0, bump - dt * 6);
      const A = SKIES[from], B = SKIES[stage], dark = night();

      // the sky in four bands, crossfading with a dither between times of day
      for (let i = 0; i < 4; i++) { P.dither(0, i * 15, W, 15, A[i], B[i], fade); P.dither(0, i * 15 + 11, W, 4, B[i], B[Math.min(3, i + 1)], 0.3 * fade); }
      P.rect(0, 60, W, 10, B[3]);
      if (stage === 3 || stage === 2 || stage === 4) for (const s of stars) { s.tw = Math.max(0, s.tw - dt * 3); if (stage === 3 || (r() < 0.5 && s.y < 30)) P.px(s.x, s.y, s.tw > 0.2 || s.b ? PAL.white : PAL.grey); }
      // the sun or the moon for the time of day
      const sunY = [22, 46, 70, 70, 54, 28][stage], sunX = [140, 150, 150, 40, 30, 40][stage];
      if (stage !== 3) P.circle(sunX, sunY, 7, stage === 1 || stage === 4 ? PAL.orange : PAL.gold);
      else { P.circle(150, 16, 5, PAL.pale); P.circle(152, 15, 4, PAL.night); }
      for (const s of shoot) { s.x -= dt * 120; s.y += dt * 40; s.life -= dt * 1.8; if (s.life > 0) for (let i = 0; i < 8; i++) P.px(s.x + i * 3, s.y - i, i < 2 ? PAL.white : i < 5 ? PAL.pale : PAL.grey); }
      for (let i = shoot.length - 1; i >= 0; i--) if (shoot[i].life <= 0) shoot.splice(i, 1);

      // far hills and near hills, slower than the road
      const [far, near] = HILLS[stage];
      for (let x = 0; x < W; x++) { const u = x + scroll * 0.1; const h = 12 + Math.sin(u * 0.03) * 6 + Math.sin(u * 0.071) * 3; P.rect(x, 64 - h, 1, h + 6, far); }
      for (let x = 0; x < W; x++) { const u = x + scroll * 0.3; const h = 6 + Math.sin(u * 0.05 + 1) * 4 + Math.sin(u * 0.13) * 1.5; P.rect(x, 72 - h, 1, h, near); }
      // the field, wheat catching the light on the picked guitar
      P.dither(0, 70, W, ROAD - 70, dark ? PAL.ink : near, dark ? PAL.night : PAL.amber, dark ? 0.2 : 0.35);
      for (const w of wheat) { w.lit = Math.max(0, w.lit - dt * 1.5); const x = ((w.x - scroll * 0.8) % W + W) % W; P.rect(x, ROAD - 3 - w.h, 1, w.h, dark ? PAL.dark : w.lit > 0.3 ? PAL.white : PAL.gold); }
      // telegraph poles and their wires, once a bar
      for (const p of poles) { p.x -= speed * 40 * dt * 1.4; P.rect(p.x, 34, 2, ROAD - 34, dark ? PAL.ink : PAL.dark); P.rect(p.x - 4, 36, 10, 1, dark ? PAL.ink : PAL.dark); }
      for (let i = 0; i < poles.length; i++) { const a = poles[i], b = poles[i + 1]; if (b) for (let x = a.x; x < b.x; x += 2) { const u = (x - a.x) / (b.x - a.x); P.px(x, 37 + Math.sin(u * Math.PI) * 4, dark ? PAL.night : PAL.dark); } }
      for (let i = poles.length - 1; i >= 0; i--) if (poles[i].x < -60) poles.splice(i, 1);

      // the farmhouse at the end, sliding in and stopping
      if (endAt >= 0) {
        const x = W - Math.min(80, (t - endAt) * 30);
        P.rect(x, ROAD - 26, 40, 24, PAL.stone); for (let j = 0; j < 10; j++) P.rect(x - 2 + j, ROAD - 27 - j, 44 - j * 2, 1, PAL.red);
        P.rect(x + 6, ROAD - 18, 6, 6, PAL.gold); P.rect(x + 26, ROAD - 18, 6, 6, PAL.gold); P.rect(x + 17, ROAD - 14, 6, 12, PAL.dark);
        P.glow(x + 20, ROAD - 17, 9, PAL.gold, 0.8); P.px(x + 20, ROAD - 17, PAL.white);
      }
      // the road
      P.rect(0, ROAD, W, H - ROAD, dark ? PAL.ink : PAL.dark); P.rect(0, ROAD, W, 1, PAL.grey);
      for (let x = -(scroll * 2 % 20); x < W; x += 20) P.rect(x, ROAD + 9, 9, 1, dark ? PAL.grey : PAL.gold);
      P.rect(0, ROAD + 16, W, H, dark ? PAL.ink : PAL.grey);
      for (const f of posts) { f.x -= speed * 40 * dt * 2.2; P.rect(f.x, ROAD + 12, 2, 8, dark ? PAL.dark : PAL.orange); }
      for (let i = posts.length - 1; i >= 0; i--) if (posts[i].x < -6) posts.splice(i, 1);
      P.rect(0, ROAD + 14, W, 1, dark ? PAL.dark : PAL.orange);

      // dust behind the truck by day
      for (const d of dust) { d.x -= speed * 50 * dt; d.y -= dt * 4; d.life -= dt * 1.2; if (d.life > 0) P.dither(d.x - 3, d.y - 2, 6, 3, PAL.stone, PAL.pale, 0.5 * d.life); }
      for (let i = dust.length - 1; i >= 0; i--) if (dust[i].life <= 0) dust.splice(i, 1);
      // the pickup: bed, cab, wheels that turn, headlights at night
      const tx = 70, ty = ROAD + 4 - (bump > 0.5 ? 1 : 0);
      if (dark || stage === 2) { P.ctx.globalAlpha = 0.25; P.ctx.fillStyle = PAL.gold; for (let i = 0; i < 50; i++) P.ctx.fillRect(tx + 37 + i, ty - 8 - i * 0.12, 1, 2 + i * 0.24); P.ctx.globalAlpha = 1; }
      P.rect(tx, ty - 10, 22, 6, PAL.teal); P.rect(tx, ty - 10, 22, 1, PAL.sky); P.rect(tx + 1, ty - 13, 1, 3, PAL.teal);
      P.rect(tx + 22, ty - 17, 11, 13, PAL.teal); P.rect(tx + 33, ty - 10, 5, 6, PAL.teal); P.rect(tx + 22, ty - 17, 11, 1, PAL.sky);
      P.rect(tx + 25, ty - 15, 7, 5, dark ? PAL.night : PAL.pale); P.px(tx + 27, ty - 13, PAL.dark); P.rect(tx + 26, ty - 12, 3, 2, PAL.dark);   // window and driver
      P.rect(tx, ty - 4, 38, 1, PAL.dark); P.rect(tx + 37, ty - 9, 1, 2, dark || stage === 2 ? PAL.white : PAL.gold); P.rect(tx, ty - 9, 1, 2, PAL.red);
      for (const wx of [tx + 7, tx + 30]) { P.circle(wx, ty - 2, 3, PAL.ink); const a = scroll * 0.3; P.px(wx + Math.round(Math.cos(a) * 1.5), ty - 2 + Math.round(Math.sin(a) * 1.5), PAL.grey); }
      // birds by day, fireflies by night
      for (const b of birds) { b.x += b.vx * dt; b.y += b.vy * dt; const f = Math.sin(t * 9 + b.ph) > 0 ? 1 : 0; const c = dark ? PAL.grey : PAL.ink; P.px(b.x, b.y, c); P.px(b.x - 1, b.y - f, c); P.px(b.x + 1, b.y - f, c); }
      for (let i = birds.length - 1; i >= 0; i--) if (birds[i].x < -6 || birds[i].y < -6) birds.splice(i, 1);
      for (const f of flies) { f.life -= dt * 0.3; f.x += Math.sin(t + f.ph) * dt * 6; f.y += Math.cos(t * 1.3 + f.ph) * dt * 4; if (f.life > 0 && Math.sin(t * 4 + f.ph) > -0.2) P.px(f.x, f.y, PAL.gold); }
      for (let i = flies.length - 1; i >= 0; i--) if (flies[i].life <= 0) flies.splice(i, 1);
    },
  };
}
