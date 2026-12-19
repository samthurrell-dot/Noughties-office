// src/pixel/harbour-lights.js
// "Harbour Lights" as a pixel animation: a small harbour on a warm night. A string of bulbs hangs
// over the quay and each note of the guitar tune lights one (low notes left, high right), with its
// reflection breaking on the water. The boats bob on the bass, the rim clicks ring the water, the
// lighthouse sweeps once a bar, sky lanterns rise with the strings in the bridge, the piano solo sets
// floating candles on the water, and at the end every bulb is lit.
import { W, H, PAL, rng } from './pixel.js';

export function create() {
  const r = rng(47);
  let t = 0, zone = 'Intro', beam = 0, bob = 0, moon = 0, endAt = -1, all = 0;
  const N = 17, bulbs = Array.from({ length: N }, (_, i) => ({ x: 6 + i * 11, y: 0, on: 0, c: [PAL.gold, PAL.amber, PAL.pink, PAL.teal, PAL.orange][i % 5] }));
  for (const b of bulbs) { const u = (b.x - 96) / 92; b.y = 16 + Math.round((1 - u * u) * 14); }
  const stars = Array.from({ length: 50 }, () => ({ x: r() * W, y: r() * 44, tw: 0, b: r() < 0.3 }));
  const town = Array.from({ length: 28 }, () => ({ x: 4 + r() * 60, y: 46 + r() * 14, on: r() < 0.6 }));
  const boats = [{ x: 40, ph: 0, c: PAL.red }, { x: 98, ph: 1.7, c: PAL.teal }, { x: 146, ph: 3.1, c: PAL.white }];
  const ripples = [], lanterns = [], candles = [];
  const SEA = 62, QUAY = 94;

  return {
    title: 'Harbour Lights',
    song: 'Harbour Lights',
    onStep(ev) {
      zone = ev.section;
      if (zone === 'End' && endAt < 0) endAt = t;
      if (ev.k === 0) beam = 1;
      if (ev.bass != null) bob = 1;
      if (ev.snare) ripples.push({ x: 10 + r() * (W - 20), y: SEA + 6 + r() * (QUAY - SEA - 10), w: 0, life: 1 });
      if (ev.hat) { const s = stars[r() * stars.length | 0]; s.tw = 1; }
      for (const n of ev.notes) {
        if (n.kind === 'N:') { const i = Math.max(0, Math.min(N - 1, Math.round((n.ms[0] - 64) / 24 * (N - 1)))); bulbs[i].on = 1; }
        if (n.kind === 'G:' && ev.k % 4 === 0) { const w = town[r() * town.length | 0]; w.on = !w.on; }
        if (n.kind === 'V:' && ev.k % 8 === 0 && lanterns.length < 24) lanterns.push({ x: 20 + r() * 150, y: QUAY - 4, ph: r() * 6, life: 1 });
        if (n.kind === 'E:' && zone === 'Piano solo' && ev.k % 2 === 0) candles.push({ x: Math.max(8, Math.min(W - 8, (n.ms[0] - 60) / 30 * W + r() * 8)), y: SEA + 8 + r() * 20, life: 1, ph: r() * 6 });
      }
    },
    draw(P, dt) {
      t += dt;
      beam = Math.max(0, beam - dt * 0.5); bob = Math.max(0, bob - dt * 3);
      moon += (((zone === 'Bridge' || zone === 'Piano solo' || zone === 'End' || zone === 'A again') ? 1 : 0.4) - moon) * Math.min(1, dt * 0.3);
      if (endAt >= 0) all = Math.min(1, all + dt * 0.8);

      // the night sky, with stars and the moon climbing
      P.dither(0, 0, W, 22, PAL.ink, PAL.night, 0.5); P.dither(0, 22, W, 22, PAL.night, PAL.deep, 0.5); P.dither(0, 44, W, SEA - 44, PAL.deep, PAL.dusk, 0.4);
      for (const s of stars) { s.tw = Math.max(0, s.tw - dt * 3); P.px(s.x, s.y, s.tw > 0.2 ? PAL.white : s.b ? PAL.pale : PAL.grey); }
      const my = 40 - moon * 26;
      P.circle(122, my, 6, PAL.pale); P.circle(124, my - 1, 5, PAL.white); P.px(120, my + 1, PAL.stone); P.px(122, my - 2, PAL.stone);
      // the town on the hill to the left, the headland and lighthouse to the right
      for (let x = 0; x < 76; x++) { const h = 18 - Math.abs(x - 30) * 0.35 + Math.sin(x * 0.4) * 1.5; P.rect(x, SEA - h, 1, h, PAL.night); }
      for (const w of town) if (w.on) P.px(w.x, w.y, PAL.amber);
      for (let x = 150; x < W; x++) { const h = 6 + (x - 150) * 0.35; P.rect(x, SEA - h, 1, h, PAL.night); }
      P.rect(166, SEA - 32, 6, 22, PAL.white); P.rect(166, SEA - 26, 6, 3, PAL.red); P.rect(166, SEA - 18, 6, 3, PAL.red); P.rect(165, SEA - 35, 8, 3, PAL.dark); P.rect(167, SEA - 34, 4, 2, PAL.gold);
      // the beam sweeps across once a bar
      const a = Math.PI + (1 - beam) * Math.PI * 1.1;
      if (beam > 0.05) { P.ctx.globalAlpha = 0.18; P.ctx.fillStyle = PAL.pale; for (let d = 6; d < 150; d += 1) { const s = d * 0.12; P.ctx.fillRect(Math.round(169 + Math.cos(a) * d), Math.round(SEA - 33 + Math.sin(a) * d * 0.35 - s / 2), 1, Math.max(1, Math.round(s))); } P.ctx.globalAlpha = 1; }

      // the sea, the moon's path on it, the reflections of the lit bulbs
      P.dither(0, SEA, W, QUAY - SEA, PAL.night, PAL.deep, 0.4);
      for (let i = 0; i < 12; i++) { const y = SEA + 2 + i * 2.6, w = 4 + i + Math.sin(t * 2.5 + i) * 2; P.rect(122 - w / 2 + Math.sin(t * 1.6 + i * 1.3) * 2, y, w, 1, moon > 0.6 ? PAL.pale : PAL.stone); }
      for (const b of bulbs) { const on = Math.max(b.on, all); if (on < 0.15) continue; for (let i = 0; i < 6; i++) { const y = QUAY - 3 - i * 4; P.rect(b.x - 1 + Math.round(Math.sin(t * 3 + i + b.x) * 1.5), y, 3 - (i > 3 ? 1 : 0), 1, on > 0.5 ? b.c : PAL.dusk); } }
      for (const p of ripples) { p.w += dt * 10; p.life -= dt * 0.8; if (p.life > 0) { const w = p.w | 0; P.rect(p.x - w, p.y, 2, 1, PAL.dusk); P.rect(p.x + w - 1, p.y, 2, 1, PAL.dusk); P.rect(p.x - w / 2, p.y + 1, w, 1, p.life > 0.5 ? PAL.blue : PAL.dusk); } }
      for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].life <= 0) ripples.splice(i, 1);
      for (const c of candles) { c.x -= dt * 3; c.life -= dt * 0.06; if (c.life <= 0) continue; P.rect(c.x - 1, c.y, 3, 1, PAL.stone); P.px(c.x, c.y - 1, Math.sin(t * 9 + c.ph) > -0.3 ? PAL.gold : PAL.orange); P.px(c.x, c.y + 2, PAL.amber); }
      for (let i = candles.length - 1; i >= 0; i--) if (candles[i].life <= 0) candles.splice(i, 1);

      // the boats, bobbing on the bass
      for (const b of boats) {
        const y = SEA + 14 + Math.round(Math.sin(t * 1.4 + b.ph) * 1 + (bob > 0.6 ? 1 : 0)), x = b.x + Math.sin(t * 0.3 + b.ph) * 2;
        P.rect(x - 10, y, 20, 3, b.c); P.rect(x - 8, y + 3, 16, 1, PAL.dark); P.rect(x - 10, y, 20, 1, PAL.white);
        P.rect(x - 4, y - 4, 7, 4, PAL.stone); P.rect(x - 3, y - 3, 2, 2, PAL.gold); P.rect(x + 3, y - 15, 1, 15, PAL.grey); P.line(x + 3, y - 15, x - 9, y - 1, PAL.dark);
        P.rect(x - 10, y + 4, 20, 1, PAL.dusk);
      }
      // sky lanterns in the bridge
      for (const l of lanterns) { l.y -= dt * 6; l.life -= dt * 0.05; const x = l.x + Math.sin(t * 0.8 + l.ph) * 3; if (l.life > 0 && l.y > -4) { P.rect(x, l.y, 2, 3, PAL.orange); P.px(x, l.y + 2, PAL.gold); } }
      for (let i = lanterns.length - 1; i >= 0; i--) if (lanterns[i].life <= 0 || lanterns[i].y < -4) lanterns.splice(i, 1);

      // the quay, two posts and the string of bulbs between them
      P.rect(0, QUAY, W, H - QUAY, PAL.grey); P.rect(0, QUAY, W, 1, PAL.stone);
      for (let x = 0; x < W; x += 12) P.rect(x + ((QUAY / 3 | 0) % 2) * 6, QUAY + 4, 1, 3, PAL.dark);
      for (let x = 0; x < W; x += 8) P.rect(x, QUAY + 8, 7, 1, PAL.dark);
      for (const x of [30, 160]) { P.rect(x, QUAY - 2, 4, 3, PAL.ink); P.rect(x - 1, QUAY - 3, 6, 1, PAL.ink); }   // bollards
      P.rect(2, 10, 2, QUAY - 10, PAL.ink); P.rect(W - 4, 10, 2, QUAY - 10, PAL.ink);
      for (let i = 0; i < N - 1; i++) P.line(bulbs[i].x, bulbs[i].y - 1, bulbs[i + 1].x, bulbs[i + 1].y - 1, PAL.dark);
      P.line(3, 12, bulbs[0].x, bulbs[0].y - 1, PAL.dark); P.line(W - 3, 12, bulbs[N - 1].x, bulbs[N - 1].y - 1, PAL.dark);
      for (const b of bulbs) {
        b.on = Math.max(0, b.on - dt * 0.35);
        const on = Math.max(b.on, all);
        if (on > 0.3) P.glow(b.x, b.y + 1, 5, b.c, on);
        P.rect(b.x - 1, b.y, 3, 3, on > 0.3 ? b.c : PAL.dark); if (on > 0.5) P.px(b.x, b.y + 1, PAL.white); P.px(b.x, b.y - 1, PAL.dark);
      }
    },
  };
}
