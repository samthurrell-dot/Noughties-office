// src/pixel/hd/long-way-round.js
// "Long Way Round", the detailed version (384x216): an old pickup, with a dog in the back, takes the
// long road home through the countryside from a golden afternoon through sunset and a starry night to
// the next morning. Fence posts pass on the kick, wheat catches the light on the picked guitar, birds
// fly up on the piano tune by day and fireflies come out by night, a flock lifts on the crash, shooting
// stars cross on the guitar solo, and at the end the truck pulls up at a farmhouse with its porch light on.
import { rng } from '../pixel.js';
import { W, H, SIZE, R, INK, WHITE, hd } from './kit.js';
export { SIZE };

const SKIES = [
  [R.day[1], R.day[2], R.day[3], R.day[4], R.warm[5], R.warm[6]],           // 0 a golden afternoon
  [R.dusk[1], R.dusk[2], R.dusk[3], R.dusk[4], R.dusk[5], R.dusk[6], R.dusk[7]],   // 1 sunset
  [R.night[2], R.night[3], R.dusk[1], R.dusk[2], R.dusk[3], R.dusk[4]],     // 2 dusk
  [R.night[0], R.night[1], R.night[1], R.night[2], R.night[3], R.night[4]], // 3 night
  [R.night[3], R.dusk[1], R.dusk[2], R.dusk[4], R.dusk[5], R.dusk[6]],      // 4 dawn
  [R.day[0], R.day[1], R.day[2], R.day[3], R.day[4], R.day[5]],             // 5 morning
];
// hill layers (far, middle, near) and the field for each time of day
const LAND = [
  [R.day[3], R.green[4], R.green[3], R.warm[4]], [R.dusk[2], R.dusk[1], R.green[1], R.warm[2]], [R.night[3], R.night[2], R.night[1], R.night[2]],
  [R.night[2], R.night[1], R.night[0], R.night[1]], [R.dusk[2], R.night[2], R.green[0], R.warm[1]], [R.day[3], R.green[4], R.green[3], R.warm[4]],
];

export function create() {
  const r = rng(459);
  let ready = false, t = 0, stage = 0, from = 0, fade = 1, choruses = 0, verses = 0, last = '', scroll = 0, speed = 1, bump = 0, endAt = -1, ears = 0;
  const posts = [], poles = [], birds = [], flies = [], shoot = [], dust = [];
  const stars = Array.from({ length: 160 }, () => ({ x: r() * W, y: r() * 110, tw: 0, b: r() < 0.1 }));
  const milky = Array.from({ length: 260 }, () => { const u = r(); return { x: u * W, y: 10 + u * 60 + (r() - 0.5) * 22 }; });
  const wheat = Array.from({ length: 150 }, (_, i) => ({ x: i * 2.6 + r() * 2, h: 6 + (r() * 6 | 0), lit: 0, ph: r() * 6 }));
  const trees = Array.from({ length: 12 }, (_, i) => ({ x: i * 64 + r() * 40, s: 8 + r() * 8 }));
  const ROAD = 172;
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
  const lerpLand = (i) => (fade < 0.5 ? LAND[from][i] : LAND[stage][i]);

  return {
    title: 'Long Way Round', song: 'Long Way Round',
    onStep(ev) {
      setSection(ev.section);
      if (ev.kick) { bump = 1; ears = 1; posts.push({ x: W + 6 }); if (!night()) dust.push({ x: 140, y: ROAD + 4, life: 1, s: 4 + r() * 3 }); }
      if (ev.k === 0) poles.push({ x: W + 20 });
      if (ev.crash) { if (night()) shoot.push({ x: 120 + r() * 240, y: 6 + r() * 40, life: 1 }); else for (let i = 0; i < 14; i++) birds.push({ x: 240 + r() * 100, y: 112 + r() * 14, vx: -26 - r() * 20, vy: -22 - r() * 16, ph: r() * 6 }); }
      for (const n of ev.notes) {
        if (n.kind === 'K:' && n.ms[0] > 64 && ev.k % 6 === 0) { if (night()) flies.push({ x: r() * W, y: 120 + r() * 44, life: 1, ph: r() * 6 }); else birds.push({ x: W + 6, y: 16 + Math.max(0, 90 - n.ms[0]) * 3.4, vx: -32, vy: 0, ph: r() * 6 }); }
        if (n.kind === 'g:') for (let i = 0; i < 3; i++) wheat[(n.ms[0] * 7 + ev.k * 13 + i * 31) % wheat.length].lit = 1;
        if (n.kind === 'R:' && ev.k % 3 === 0) shoot.push({ x: 140 + r() * 240, y: 4 + r() * 50, life: 1 });
      }
    },
    draw(P, dt) {
      if (!ready) { hd(P); ready = true; }
      t += dt;
      fade = Math.min(1, fade + dt * 0.22);
      const target = endAt >= 0 ? Math.max(0, 1 - (t - endAt) / 3) : 1;
      speed += (target - speed) * Math.min(1, dt * 2);
      scroll += speed * 80 * dt; bump = Math.max(0, bump - dt * 6); ears = Math.max(0, ears - dt * 4);
      const dark = night();

      // the sky, crossfading between times of day; stars and the Milky Way at night
      P.sky('s' + from, 0, 0, W, 140, SKIES[from]);
      if (fade < 1) P.alpha(fade, () => P.sky('s' + stage, 0, 0, W, 140, SKIES[stage]));
      const starA = stage === 3 ? fade : from === 3 ? 1 - fade : stage === 2 || stage === 4 ? 0.35 : 0;
      if (starA > 0.02) P.alpha(starA, () => {
        for (const m of milky) P.px(m.x, m.y, R.night[4]);
        for (const s of stars) { s.tw = Math.max(0, s.tw - dt * 3); P.px(s.x, s.y, s.b || s.tw > 0.3 ? WHITE : R.stone[5]); if (s.b) { P.px(s.x - 1, s.y, R.night[5]); P.px(s.x + 1, s.y, R.night[5]); } }
      });
      const sunX = [290, 300, 300, 80, 60, 80][stage], sunY = [44, 92, 150, 150, 108, 52][stage];
      if (stage === 3) { P.soft(300, 30, 22, R.night[5], 0.4); P.circle(300, 30, 9, R.stone[6]); P.circle(304, 28, 8, SKIES[3][1]); }
      else if (stage !== 2) { P.soft(sunX, sunY, 40, stage === 1 || stage === 4 ? R.dusk[6] : R.warm[6], 0.45); P.circle(sunX, sunY, 13, stage === 1 || stage === 4 ? R.dusk[6] : R.warm[6]); P.circle(sunX, sunY, 10, stage === 1 || stage === 4 ? R.dusk[7] : WHITE); }
      for (const s of shoot) { s.x -= dt * 220; s.y += dt * 70; s.life -= dt * 1.6; if (s.life > 0) for (let i = 0; i < 16; i++) P.px(s.x + i * 3, s.y - i, i < 3 ? WHITE : i < 8 ? R.stone[6] : R.night[5]); }
      for (let i = shoot.length - 1; i >= 0; i--) if (shoot[i].life <= 0) shoot.splice(i, 1);

      // hills in three layers, slower the further away; trees along the middle ridge
      for (let x = 0; x < W; x++) { const u = x + scroll * 0.08; const h = 26 + Math.sin(u * 0.018) * 12 + Math.sin(u * 0.047) * 5; P.rect(x, 136 - h, 1, h + 4, lerpLand(0)); }
      for (let x = 0; x < W; x++) { const u = x + scroll * 0.22; const h = 14 + Math.sin(u * 0.03 + 1) * 8 + Math.sin(u * 0.09) * 2; P.rect(x, 144 - h, 1, h, lerpLand(1)); }
      for (const tr of trees) { const x = ((tr.x - scroll * 0.22) % (W + 80) + W + 80) % (W + 80) - 40, u = x + scroll * 0.22, top = 144 - (14 + Math.sin(u * 0.03 + 1) * 8 + Math.sin(u * 0.09) * 2); P.rect(x, top - tr.s, 2, tr.s, lerpLand(2)); P.circle(x + 1, top - tr.s - 3, Math.round(tr.s * 0.6), lerpLand(2)); }
      for (let x = 0; x < W; x++) { const u = x + scroll * 0.4; const h = 6 + Math.sin(u * 0.05 + 2) * 4; P.rect(x, 150 - h, 1, h, lerpLand(2)); }
      // the wheat field, swaying, catching the light on the picked guitar
      P.rect(0, 148, W, ROAD - 148, lerpLand(3)); P.alpha(0.35, () => { for (let y = 150; y < ROAD; y += 3) P.rect(0, y, W, 1, dark ? R.night[0] : R.warm[2]); });
      for (const w of wheat) {
        w.lit = Math.max(0, w.lit - dt * 1.3);
        const x = ((w.x - scroll * 0.75) % W + W) % W, sway = Math.round(Math.sin(t * 1.6 + w.ph + x * 0.02) * 1.2), top = ROAD - 4 - w.h;
        P.line(x, ROAD - 4, x + sway, top, dark ? R.night[2] : stage === 1 || stage === 4 ? R.warm[2] : R.warm[3]);
        P.rect(x + sway - 1, top - 2, 2, 3, dark ? R.night[3] : w.lit > 0.3 ? WHITE : stage === 1 || stage === 4 ? R.dusk[5] : R.warm[5]);
      }
      // telegraph poles and their sagging wires, once a bar
      for (const p of poles) { p.x -= speed * 80 * dt * 1.5; P.rect(p.x, 70, 3, ROAD - 70, dark ? INK : R.wood[1]); P.rect(p.x - 8, 74, 19, 2, dark ? INK : R.wood[1]); for (const dx of [-7, 0, 8]) P.px(p.x + dx + 1, 73, R.stone[5]); }
      for (let i = 0; i < poles.length - 1; i++) { const a = poles[i], b = poles[i + 1]; for (const dx of [-7, 8]) for (let x = a.x; x < b.x; x++) { const u = (x - a.x) / (b.x - a.x); P.px(x + dx + 1, 74 + Math.sin(u * Math.PI) * 8, dark ? R.night[2] : R.stone[1]); } }
      for (let i = poles.length - 1; i >= 0; i--) if (poles[i].x < -120) poles.splice(i, 1);

      // the farmhouse at the end, sliding in and stopping, porch light on
      if (endAt >= 0) {
        const x = W - Math.min(150, (t - endAt) * 55), y = ROAD - 2;
        P.rect(x, y - 48, 84, 46, R.stone[6]); for (let j = 0; j < 22; j++) P.rect(x - 4 + j, y - 49 - j, 92 - j * 2, 1, j % 4 ? R.red[2] : R.red[1]);
        P.rect(x + 64, y - 78, 8, 14, R.red[1]);
        for (const wx of [x + 8, x + 56]) { P.rect(wx, y - 40, 14, 14, R.warm[5]); P.rect(wx + 6, y - 40, 1, 14, WHITE); P.rect(wx, y - 34, 14, 1, WHITE); P.rect(wx - 2, y - 41, 18, 1, WHITE); }
        P.rect(x + 34, y - 30, 14, 28, R.wood[2]); P.rect(x + 26, y - 34, 32, 3, R.stone[7]); P.rect(x + 28, y - 31, 2, 29, WHITE); P.rect(x + 54, y - 31, 2, 29, WHITE);
        P.soft(x + 41, y - 36, 22, R.warm[5], 0.55); P.rect(x + 40, y - 37, 3, 3, R.warm[6]);
        for (let px = x - 30; px < x + 120; px += 6) { P.rect(px, y - 10, 3, 10, WHITE); P.px(px + 1, y - 11, WHITE); } P.rect(x - 30, y - 7, 150, 1, WHITE);
      }
      // the road and its verge
      P.rect(0, ROAD, W, 2, dark ? R.green[0] : R.green[3]);
      P.rect(0, ROAD + 2, W, H - ROAD - 2, dark ? R.stone[0] : R.stone[2]);
      for (let i = 0; i < 60; i++) P.px(((i * 61 - scroll * 2) % W + W) % W, ROAD + 6 + (i * 7 % 26), dark ? R.stone[1] : R.stone[3]);
      for (let x = -(scroll * 2 % 40); x < W; x += 40) P.rect(x, ROAD + 20, 18, 2, dark ? R.stone[3] : R.warm[5]);
      P.rect(0, ROAD + 34, W, 1, dark ? R.stone[1] : R.stone[4]);
      // dust behind the truck by day
      for (const d of dust) { d.x -= speed * 100 * dt; d.y -= dt * 6; d.s += dt * 6; d.life -= dt * 1.1; if (d.life > 0) P.alpha(d.life * 0.5, () => P.circle(d.x, d.y, Math.round(d.s), stage === 1 || stage === 4 ? R.dusk[5] : R.warm[5])); }
      for (let i = dust.length - 1; i >= 0; i--) if (dust[i].life <= 0) dust.splice(i, 1);

      // the pickup: shaded body, chrome bumpers, the driver, a dog in the back, turning wheels, lights
      const tx = 150, ty = ROAD + 14 - (bump > 0.5 ? 1 : 0), lights = dark || stage === 2 || stage === 4;
      if (lights) { P.ctx.fillStyle = R.warm[6]; for (let i = 0; i < 120; i++) { P.ctx.globalAlpha = 0.3 * (1 - i / 120); P.ctx.fillRect(tx + 78 + i, Math.round(ty - 16 - i * 0.08), 1, Math.round(3 + i * 0.22)); } P.ctx.globalAlpha = 1; }
      const body = [R.teal[1], R.teal[2], R.teal[3], R.teal[4], R.teal[5]];
      P.rect(tx, ty - 20, 44, 12, body[2]); P.rect(tx, ty - 20, 44, 2, body[4]); P.rect(tx, ty - 10, 44, 2, body[1]); P.rect(tx + 2, ty - 26, 2, 6, body[2]); P.rect(tx + 2, ty - 26, 40, 2, body[3]);
      // the dog in the bed: head over the side, ears flapping on the kick
      const dy = ears > 0.5 ? -1 : 0;
      P.rect(tx + 22, ty - 30 + dy, 12, 8, R.wood[4]); P.rect(tx + 32, ty - 34 + dy, 8, 8, R.wood[4]); P.rect(tx + 38, ty - 31 + dy, 4, 3, R.wood[3]); P.px(tx + 41, ty - 31 + dy, INK); P.px(tx + 36, ty - 32 + dy, INK);
      P.rect(tx + 32, ty - 35 + dy + (ears > 0.5 ? -2 : 0), 3, 4, R.wood[2]); P.rect(tx + 20, ty - 32 + dy, 3, 3, R.wood[4]);
      P.rect(tx + 44, ty - 34, 22, 26, body[2]); P.rect(tx + 44, ty - 34, 22, 2, body[4]); P.rect(tx + 66, ty - 20, 14, 12, body[2]); P.rect(tx + 66, ty - 20, 14, 2, body[4]); P.rect(tx + 44, ty - 10, 36, 2, body[1]);
      P.rect(tx + 48, ty - 31, 15, 10, dark ? R.night[3] : R.day[4]); P.rect(tx + 48, ty - 31, 3, 10, dark ? R.night[4] : R.day[5]);
      P.rect(tx + 54, ty - 28, 6, 7, INK); P.rect(tx + 55, ty - 30, 5, 3, INK); P.rect(tx + 50, ty - 18, 3, 1, body[0]);
      P.rect(tx - 2, ty - 10, 6, 3, R.stone[6]); P.rect(tx + 76, ty - 10, 6, 3, R.stone[6]); P.rect(tx + 77, ty - 18, 3, 4, lights ? WHITE : R.warm[5]); P.rect(tx, ty - 18, 2, 3, R.red[4]);
      if (lights) { P.soft(tx + 79, ty - 16, 8, R.warm[6], 0.6); P.soft(tx + 1, ty - 16, 5, R.red[4], 0.5); }
      for (const wx of [tx + 14, tx + 62]) { P.circle(wx, ty - 6, 7, INK); P.circle(wx, ty - 6, 4, R.stone[4]); P.circle(wx, ty - 6, 2, R.stone[2]); const a = scroll * 0.25; P.px(wx + Math.round(Math.cos(a) * 3), ty - 6 + Math.round(Math.sin(a) * 3), R.stone[6]); P.px(wx - Math.round(Math.cos(a) * 3), ty - 6 - Math.round(Math.sin(a) * 3), R.stone[6]); }
      // fence posts close to us, on the kick
      for (const f of posts) { f.x -= speed * 80 * dt * 2.6; P.rect(f.x, ROAD + 24, 4, 20, dark ? R.wood[0] : R.wood[2]); P.rect(f.x, ROAD + 24, 4, 1, dark ? R.wood[1] : R.wood[4]); }
      for (let i = posts.length - 1; i >= 0; i--) if (posts[i].x < -10) posts.splice(i, 1);
      P.rect(0, ROAD + 28, W, 1, dark ? R.stone[1] : R.stone[3]);
      // birds by day, fireflies by night
      for (const b of birds) { b.x += b.vx * dt; b.y += b.vy * dt; const f = Math.sin(t * 9 + b.ph) > 0 ? 2 : 0, c = dark ? R.stone[3] : R.night[1]; P.rect(b.x - 1, b.y, 2, 2, c); P.line(b.x - 5, b.y - f, b.x - 1, b.y, c); P.line(b.x + 1, b.y, b.x + 5, b.y - f, c); }
      for (let i = birds.length - 1; i >= 0; i--) if (birds[i].x < -10 || birds[i].y < -10) birds.splice(i, 1);
      for (const f of flies) { f.life -= dt * 0.28; f.x += Math.sin(t + f.ph) * dt * 10; f.y += Math.cos(t * 1.3 + f.ph) * dt * 6; if (f.life > 0 && Math.sin(t * 4 + f.ph) > -0.2) { P.soft(f.x, f.y, 4, R.warm[6], 0.5); P.px(f.x, f.y, R.warm[6]); } }
      for (let i = flies.length - 1; i >= 0; i--) if (flies[i].life <= 0) flies.splice(i, 1);
    },
  };
}
