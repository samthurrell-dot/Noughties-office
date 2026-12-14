// src/pixel/tapping-on-glass.js
// "Tapping on Glass" as a pixel animation: a rainy window at night from inside a room. Every tapped
// guitar note lands as a raindrop on the glass (low notes to the left, high to the right), the clean
// guitar tune runs down it, the bass pulses the city lights outside, a cat on the sill flicks its
// tail on the snare. The stops freeze the rain; the build pours; at the end the rain stops.
import { W, H, PAL, rng } from './pixel.js';

export function create() {
  const r = rng(5);
  const drops = [], streaks = [], bokeh = [];
  let rain = 0.4, pulse = 0, shake = 0, flash = 0, tail = 0, frozen = 0, t = 0, end = false, moon = 0, zone = '';
  for (let i = 0; i < 22; i++) bokeh.push({ x: 20 + r() * 150, y: 24 + r() * 40, r: 2 + (r() * 3 | 0), c: [PAL.amber, PAL.gold, PAL.red, PAL.teal, PAL.pale][r() * 5 | 0], ph: r() * 6 });
  for (let i = 0; i < 70; i++) streaks.push({ x: r() * W, y: r() * H, s: 60 + r() * 60 });
  // the window: glass from x 14 to 178, y 6 to 84, with a cross bar
  const G = { x0: 16, x1: 176, y0: 8, y1: 82 };
  const xOf = (m) => G.x0 + 4 + Math.max(0, Math.min(1, (m - 60) / 28)) * (G.x1 - G.x0 - 8);   // low notes left, high right
  function drop(m, size, runs) {
    const x = Math.max(G.x0 + 2, Math.min(G.x1 - 3, xOf(m) + (r() * 10 - 5)));
    drops.push({ x, y: G.y0 + 4 + r() * 40, s: size, vy: runs ? 18 + r() * 14 : 0, run: runs, life: 1, trail: [] });
    if (drops.length > 90) drops.shift();
  }
  return {
    title: 'Tapping on Glass',
    song: 'Tapping on Glass',
    onStep(ev) {
      zone = ev.section;
      rain = { Intro: 0.35, Verse: 0.5, Nine: 0.6, Loud: 1, Stops: 0.2, Build: 1.3, Outro: 0.3, End: 0 }[ev.section] ?? rain;
      if (ev.section === 'End') end = true;
      if (ev.section === 'Stops' && ev.kick) { frozen = 0.25; flash = 0.8; }
      if (ev.bass != null) pulse = 1;
      if (ev.kick) shake = ev.section === 'Loud' || ev.section === 'Build' ? 1 : 0.4;
      if (ev.snare) tail = 1;
      for (const n of ev.notes) {
        if (n.kind === 'g:') { const ms = [...n.ms, n.ms[0] + 12]; drop(ms[ev.k % ms.length] + 12, n.lv > 0.9 ? 2 : 1, false); }
        if (n.kind === 'N:') drop(n.ms[0], 3, true);
        if (n.kind === 'D:' && ev.k % 2 === 0) drop(n.ms[0] + 24, 2, true);
      }
    },
    draw(P, dt) {
      t += dt;
      pulse = Math.max(0, pulse - dt * 3); shake = Math.max(0, shake - dt * 8); flash = Math.max(0, flash - dt * 4); tail = Math.max(0, tail - dt * 4); frozen = Math.max(0, frozen - dt);
      if (end) { rain = Math.max(0, rain - dt * 0.3); moon = Math.min(1, moon + dt * 0.4); }
      const sx = shake > 0.5 ? 1 : 0, still = frozen > 0;
      // the room around the window
      P.rect(0, 0, W, H, PAL.dark);
      // outside: night, blurred city lights that pulse with the bass, the rain falling past
      P.dither(G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0, PAL.ink, PAL.night, 0.5);
      if (moon > 0) P.circle(140, 22, 6, moon > 0.5 ? PAL.pale : PAL.grey);
      for (const b of bokeh) {
        const a = 0.35 + 0.25 * Math.sin(t * 0.7 + b.ph) + pulse * 0.3;
        P.ctx.globalAlpha = Math.max(0, Math.min(1, a)); P.circle(b.x + sx, b.y, b.r, b.c); P.ctx.globalAlpha = 1;
      }
      if (!still) for (const s of streaks) { s.y += s.s * dt * (0.6 + rain); s.x -= s.s * dt * 0.15; if (s.y > G.y1) { s.y = G.y0; s.x = G.x0 + r() * (G.x1 - G.x0 + 20); } }
      for (let i = 0; i < streaks.length * Math.min(1, rain); i++) { const s = streaks[i]; if (s.x > G.x0 && s.x < G.x1) P.line(s.x + sx, s.y, s.x + sx - 1, s.y + 3, PAL.dusk); }
      // drops on the glass
      for (const d of drops) {
        if (!still && d.run) { d.y += d.vy * dt; d.trail.push(d.y); if (d.trail.length > 30) d.trail.shift(); d.x += Math.sin(t * 5 + d.y) * 0.05; }
        if (!still) d.life -= dt * (d.run ? 0.15 : 0.05);
        if (d.y > G.y1 - 2) d.life = 0;
        for (const ty of d.trail) P.px(d.x + sx, ty - 1, PAL.dusk);
        P.rect(d.x + sx, d.y, d.s, d.s, d.life > 0.5 ? PAL.sky : PAL.blue); P.px(d.x + sx, d.y, PAL.pale);
      }
      for (let i = drops.length - 1; i >= 0; i--) if (drops[i].life <= 0) drops.splice(i, 1);
      if (flash > 0) { P.ctx.globalAlpha = flash * 0.5; P.rect(G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0, PAL.pale); P.ctx.globalAlpha = 1; }
      // the frame and cross bar
      P.rect(G.x0 - 4 + sx, G.y0 - 4, G.x1 - G.x0 + 8, 4, PAL.grey); P.rect(G.x0 - 4 + sx, G.y0 - 4, 4, G.y1 - G.y0 + 8, PAL.grey); P.rect(G.x1 + sx, G.y0 - 4, 4, G.y1 - G.y0 + 8, PAL.grey);
      P.rect((G.x0 + G.x1) / 2 - 1 + sx, G.y0, 3, G.y1 - G.y0, PAL.grey); P.rect(G.x0 + sx, (G.y0 + G.y1) / 2 - 1, G.x1 - G.x0, 2, PAL.grey);
      // the sill, a lamp's glow, a plant, a mug with steam, and a cat looking out
      P.rect(0, G.y1, W, 6, PAL.stone); P.rect(0, G.y1, W, 1, PAL.pale); P.rect(0, G.y1 + 6, W, H, PAL.ink);
      P.ctx.globalAlpha = 0.12; P.circle(10, 96, 22, PAL.amber); P.ctx.globalAlpha = 1;
      P.rect(24, G.y1 - 6, 8, 6, PAL.orange); for (let i = 0; i < 4; i++) P.line(28, G.y1 - 6, 24 + i * 3, G.y1 - 14 + (i % 2) * 2, PAL.green);
      P.rect(150, G.y1 - 5, 6, 5, PAL.white); P.rect(156, G.y1 - 4, 2, 2, PAL.white);
      for (let i = 0; i < 3; i++) P.px(152 + Math.sin(t * 2 + i) * 1.5, G.y1 - 7 - i * 2 - (t * 6 % 2), PAL.grey);
      const cx = 96, cy = G.y1;   // the cat, from behind: body, head, ears, and its tail
      P.rect(cx - 6, cy - 9, 12, 9, PAL.ink); P.rect(cx - 4, cy - 15, 8, 6, PAL.ink); P.px(cx - 4, cy - 16, PAL.ink); P.px(cx + 3, cy - 16, PAL.ink);
      P.rect(cx - 4, cy - 15, 8, 1, PAL.grey); P.px(cx - 4, cy - 16, PAL.grey); P.px(cx + 3, cy - 16, PAL.grey); P.px(cx - 6, cy - 9, PAL.grey); P.px(cx + 5, cy - 9, PAL.grey);   // city light on its outline
      const sw = tail > 0.3 ? 4 : Math.sin(t * 1.5) * 1.5;
      P.line(cx + 6, cy - 1, cx + 11, cy - 3 - sw, PAL.ink); P.line(cx + 11, cy - 3 - sw, cx + 13, cy - 7 - sw, PAL.ink);
    },
  };
}
