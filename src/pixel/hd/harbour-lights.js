// src/pixel/hd/harbour-lights.js
// "Harbour Lights", the detailed version (384x216): the same reactive harbour at night, drawn with
// more pixels and shades. A string of bulbs over the quay lights up note by note with the guitar tune
// (low left, high right), the town and the moon are mirrored in the water, the fishing boats bob on the
// bass, rim clicks ring the water, the lighthouse sweeps once a bar, a couple sit on the quay and lean
// together in the bridge, sky lanterns rise with the strings, the piano solo floats candles on the
// water, and at the end every bulb is lit.
import { rng } from '../pixel.js';
import { W, H, SIZE, R, INK, WHITE, hd } from './kit.js';
export { SIZE };

const BULB = [R.warm[5], R.pink[3], R.teal[5], R.warm[4], R.red[5], R.day[4]];
export function create() {
  const r = rng(147);
  let t = 0, zone = 'Intro', beam = 0, bob = 0, nod = 0, moon = 0, endAt = -1, all = 0, lean = 0, ready = false;
  const WL = 124, QY = 186, N = 25;
  const bulbs = Array.from({ length: N }, (_, i) => { const x = 10 + i * 15.2, u = (x - 192) / 182; return { x: Math.round(x), y: Math.round(24 + (1 - u * u) * 30), on: 0, c: BULB[i % BULB.length] }; });
  const stars = Array.from({ length: 130 }, () => ({ x: r() * W, y: r() * (WL - 20), tw: 0, b: r() < 0.12, d: r() < 0.5 }));
  // the town on the hill: houses in rows up the slope, each with windows that can be lit
  const houses = [];
  for (let row = 0; row < 5; row++) for (let x = 2 + row * 9; x < 168 - row * 14; x += 12 + (r() * 6 | 0)) {
    const hill = (xx) => WL - 8 - Math.max(0, 46 - Math.abs(xx - 70) * 0.42);
    const base = Math.min(WL - 2, hill(x) + row * 7 + 10);
    houses.push({ x, y: base, w: 9 + (r() * 4 | 0), h: 7 + (r() * 5 | 0), win: [r() < 0.6, r() < 0.5, r() < 0.4], roof: r() < 0.5 });
  }
  houses.sort((a, b) => a.y - b.y);
  const boats = [{ x: 96, ph: 0, c: R.red, name: 0 }, { x: 196, ph: 1.7, c: R.teal, name: 1 }, { x: 292, ph: 3.1, c: R.stone, name: 2 }];
  const ripples = [], lanterns = [], candles = [], shimmer = Array.from({ length: 40 }, () => ({ x: r() * W, y: WL + 3 + r() * (QY - WL - 6), w: 3 + (r() * 8 | 0), s: 4 + r() * 6 }));

  function boat(P, x, y, c, flip) {
    // drawn from its waterline: hull (with a plank line), wheelhouse with a lit window, mast and rigging
    const s = flip ? -1 : 1, Y = (d) => y + s * d, dark = flip ? 1 : 0;
    const hull = [c[Math.max(0, 3 - dark * 2)], c[Math.max(0, 2 - dark * 2)], R.stone[1]];
    for (let j = 0; j < 7; j++) { const w = 34 - Math.max(0, j - 3) * 3; P.rect(x - w / 2 + (j > 4 ? 1 : 0), Y(-7 + j), w, 1, j === 0 ? (flip ? hull[1] : R.stone[6]) : j === 3 ? hull[2] : hull[j > 3 ? 1 : 0]); }
    P.rect(x + 14, Y(-9), 4, 2, hull[0]);   // the bow rises a little
    P.rect(x - 9, Y(-15), 11, 8, flip ? R.stone[2] : R.stone[5]); P.rect(x - 9, Y(-16), 12, 1, flip ? R.stone[1] : R.stone[3]);
    P.rect(x - 7, Y(-13), 3, 3, flip ? R.warm[2] : R.warm[5]); P.rect(x - 3, Y(-13), 3, 3, flip ? R.warm[2] : R.warm[4]);
    P.rect(x + 4, Y(-36), 1, 29, flip ? R.stone[1] : R.stone[3]); P.rect(x + 1, Y(-28), 7, 1, flip ? R.stone[1] : R.stone[3]);
    P.line(x + 4, Y(-36), x - 15, Y(-8), flip ? R.night[2] : R.stone[2]); P.line(x + 4, Y(-36), x + 17, Y(-9), flip ? R.night[2] : R.stone[2]);
    if (!flip) { P.rect(x + 5, Y(-36), 4, 2, c[4]); P.px(x + 4, Y(-37), R.warm[6]); }
  }

  return {
    title: 'Harbour Lights', song: 'Harbour Lights',
    onStep(ev) {
      zone = ev.section;
      if (zone === 'End' && endAt < 0) endAt = t;
      if (ev.k === 0) beam = 1;
      if (ev.k % 4 === 0) nod = 1;
      if (ev.bass != null) bob = 1;
      if (ev.snare) ripples.push({ x: 20 + r() * (W - 40), y: WL + 10 + r() * (QY - WL - 18), w: 0, life: 1 });
      if (ev.hat) for (let i = 0; i < 2; i++) stars[r() * stars.length | 0].tw = 1;
      for (const n of ev.notes) {
        if (n.kind === 'N:') { const i = Math.max(0, Math.min(N - 1, Math.round((n.ms[0] - 64) / 24 * (N - 1)))); bulbs[i].on = 1; }
        if (n.kind === 'G:' && ev.k % 4 === 0) { const h = houses[r() * houses.length | 0]; h.win[r() * 3 | 0] ^= true; }
        if (n.kind === 'V:' && ev.k % 8 === 0 && lanterns.length < 30) lanterns.push({ x: 30 + r() * 320, y: QY - 2, ph: r() * 6, life: 1 });
        if (n.kind === 'E:' && zone === 'Piano solo' && ev.k % 2 === 0) candles.push({ x: Math.max(14, Math.min(W - 14, (n.ms[0] - 60) / 30 * W + r() * 14)), y: WL + 14 + r() * 40, life: 1, ph: r() * 6 });
      }
    },
    draw(P, dt) {
      if (!ready) { hd(P); ready = true; }
      t += dt;
      beam = Math.max(0, beam - dt * 0.5); bob = Math.max(0, bob - dt * 3); nod = Math.max(0, nod - dt * 4);
      moon += (((zone === 'Intro' || zone === 'A') ? 0.35 : 1) - moon) * Math.min(1, dt * 0.25);
      lean += ((zone === 'Bridge' || endAt >= 0 ? 1 : 0) - lean) * Math.min(1, dt * 1.5);
      if (endAt >= 0) all = Math.min(1, all + dt * 0.8);

      // the sky: a dithered ramp from deep night to a purple glow over the town
      P.sky('sky', 0, 0, W, WL, [R.night[0], R.night[1], R.night[2], R.night[3], R.night[4], R.dusk[1], R.dusk[2]]);
      for (const s of stars) {
        s.tw = Math.max(0, s.tw - dt * 2.5);
        const c = s.tw > 0.3 ? WHITE : s.b ? R.stone[6] : s.d ? R.night[5] : R.stone[4];
        P.px(s.x, s.y, c);
        if (s.tw > 0.3 || (s.b && s.tw > 0.05)) { P.px(s.x - 1, s.y, R.night[6]); P.px(s.x + 1, s.y, R.night[6]); P.px(s.x, s.y - 1, R.night[6]); P.px(s.x, s.y + 1, R.night[6]); }
      }
      // thin clouds catching the moon
      for (let i = 0; i < 3; i++) { const x = ((i * 150 + t * 3) % (W + 120)) - 100, y = 30 + i * 18; P.alpha(0.35, () => { P.rect(x, y, 70, 2, R.night[5]); P.rect(x + 12, y - 1, 40, 1, R.night[6]); P.rect(x + 20, y + 2, 50, 1, R.night[4]); }); }
      const mx = 262, my = 96 - moon * 60;
      P.soft(mx, my, 26, R.night[6], 0.35);
      P.circle(mx, my, 10, R.stone[6]); P.circle(mx + 1, my - 1, 9, R.stone[7]);
      for (const [dx, dy, rr] of [[-3, 2, 2], [3, -3, 1], [4, 3, 1], [-1, -4, 1]]) P.circle(mx + dx, my + dy, rr, R.stone[5]);

      // the hill town on the left, a church spire, and the headland with its lighthouse on the right
      for (let x = 0; x < 176; x++) { const top = WL - 8 - Math.max(0, 46 - Math.abs(x - 70) * 0.42) + Math.sin(x * 0.3) * 1.2; P.rect(x, top, 1, WL - top, R.night[1]); P.px(x, top, R.night[3]); }
      P.rect(84, WL - 72, 6, 20, R.night[1]); for (let j = 0; j < 12; j++) P.rect(87 - j / 4, WL - 84 + j, 1 + j / 2, 1, R.night[1]); P.px(87, WL - 85, R.night[4]); P.rect(86, WL - 66, 2, 3, R.warm[3]);
      for (const h of houses) {
        P.rect(h.x, h.y - h.h, h.w, h.h, R.night[2]); P.rect(h.x, h.y - h.h, 1, h.h, R.night[3]);
        if (h.roof) for (let j = 0; j < 4; j++) P.rect(h.x + j, h.y - h.h - j - 1, h.w - j * 2, 1, j === 3 ? R.night[4] : R.night[1]);
        else P.rect(h.x - 1, h.y - h.h - 1, h.w + 2, 1, R.night[3]);
        for (let i = 0; i < 3; i++) if (h.win[i] && 2 + i * 3 < h.w - 1) P.rect(h.x + 2 + i * 3, h.y - h.h + 2, 2, 2, i % 2 ? R.warm[4] : R.warm[5]);
      }
      for (let x = 288; x < W; x++) { const top = WL - Math.min(30, (x - 288) * 0.5) + Math.sin(x * 0.2) * 1; P.rect(x, top, 1, WL - top, R.night[1]); P.px(x, top, R.night[3]); }
      const lx = 344, ly = WL - 26;
      for (let j = 0; j < 46; j++) { const w = 7 + Math.round(j * 0.12); const stripe = ((j / 8) | 0) % 2; P.rect(lx - w / 2, ly - 46 + j, w, 1, stripe ? R.red[3] : R.stone[6]); P.px(lx + w / 2 - 1, ly - 46 + j, stripe ? R.red[2] : R.stone[4]); }
      P.rect(lx - 7, ly - 48, 14, 2, R.stone[2]); P.rect(lx - 4, ly - 55, 8, 7, R.warm[5]); P.rect(lx - 4, ly - 55, 1, 7, R.stone[2]); P.rect(lx + 3, ly - 55, 1, 7, R.stone[2]); P.rect(lx - 5, ly - 57, 10, 2, R.stone[2]); P.px(lx, ly - 58, R.stone[3]);
      P.soft(lx, ly - 52, 9, R.warm[5], 0.5);
      // the beam: a long wedge that sweeps right to left once a bar
      const a = Math.PI * 0.9 + (1 - beam) * Math.PI * 1.25;
      if (beam > 0.03) P.alpha(0.16, () => { P.ctx.fillStyle = R.warm[6]; for (let d = 6; d < 320; d++) { const s = 1 + d * 0.1; P.ctx.fillRect(Math.round(lx + Math.cos(a) * d), Math.round(ly - 52 + Math.sin(a) * d * 0.28 - s / 2), 1, Math.max(1, Math.round(s))); } });

      // the water: everything above mirrored, darkened, then the moon's path and moving glints
      P.reflect(WL, QY - WL, t, 1.6);
      P.alpha(0.5, () => P.rect(0, WL, W, QY - WL, R.night[1]));
      P.rect(0, WL, W, 1, R.night[3]);
      for (const s of shimmer) { s.x -= s.s * dt; if (s.x < -10) s.x = W + 4; P.rect(s.x, s.y, s.w, 1, (s.y | 0) % 3 ? R.night[3] : R.night[4]); }
      for (let i = 0; i < 22; i++) { const y = WL + 3 + i * 2.6, w = 3 + i * 0.9 + Math.sin(t * 2.4 + i) * 2.5; P.rect(mx - w / 2 + Math.sin(t * 1.5 + i * 1.3) * 3, y, w, 1, moon > 0.6 ? R.stone[6] : R.stone[4]); }
      for (const b of bulbs) { const on = Math.max(b.on, all); if (on < 0.12) continue; for (let i = 0; i < 12; i++) { const y = QY - 4 - i * 4.5; P.rect(b.x - 1 + Math.round(Math.sin(t * 3 + i * 0.9 + b.x) * 2), y, 3 - (i > 7 ? 1 : 0), 1, on > 0.5 ? b.c : R.night[4]); } }
      for (const p of ripples) { p.w += dt * 16; p.life -= dt * 0.7; if (p.life <= 0) continue; const w = p.w | 0, hgt = Math.max(1, w / 5 | 0); P.alpha(p.life, () => { for (let i = -w; i <= w; i++) { const yy = Math.round(Math.sqrt(Math.max(0, 1 - (i / w) ** 2)) * hgt); P.px(p.x + i, p.y - yy, R.night[5]); P.px(p.x + i, p.y + yy, R.night[3]); } }); }
      for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].life <= 0) ripples.splice(i, 1);
      for (const c of candles) { c.x -= dt * 4; c.life -= dt * 0.05; if (c.life <= 0) continue; const f = Math.sin(t * 11 + c.ph) > -0.3; P.soft(c.x, c.y - 2, 5, R.warm[4], 0.35); P.rect(c.x - 2, c.y, 5, 2, R.stone[5]); P.px(c.x, c.y - 1, R.stone[7]); P.px(c.x, c.y - 2, f ? R.warm[6] : R.warm[4]); P.px(c.x, c.y + 3, R.warm[3]); P.px(c.x, c.y + 5, R.warm[2]); }
      for (let i = candles.length - 1; i >= 0; i--) if (candles[i].life <= 0) candles.splice(i, 1);

      // the boats and their reflections
      for (const b of boats) {
        const y = WL + 30 + b.name * 4 + Math.round(Math.sin(t * 1.3 + b.ph) * 1 + (bob > 0.6 ? 1 : 0)), x = Math.round(b.x + Math.sin(t * 0.25 + b.ph) * 3);
        P.alpha(0.6, () => boat(P, x + Math.round(Math.sin(t * 2 + b.ph)), y + 1, b.c, true));
        boat(P, x, y, b.c, false);
        P.rect(x - 18, y, 36, 1, R.night[4]);
      }
      // sky lanterns
      for (const l of lanterns) { l.y -= dt * 7; l.life -= dt * 0.045; const x = l.x + Math.sin(t * 0.7 + l.ph) * 4; if (l.life <= 0 || l.y < -6) continue; P.soft(x + 2, l.y + 3, 7, R.warm[4], 0.3); P.rect(x, l.y, 5, 6, R.warm[3]); P.rect(x + 1, l.y + 1, 3, 4, R.warm[5]); P.px(x + 2, l.y + 4, WHITE); }
      for (let i = lanterns.length - 1; i >= 0; i--) if (lanterns[i].life <= 0 || lanterns[i].y < -6) lanterns.splice(i, 1);

      // the quay: an edge of big stones, then cobbles; lobster pots, crates, bollards with rope, a lamp
      P.rect(0, QY, W, H - QY, R.stone[2]);
      for (let x = 0, i = 0; x < W; x += 16, i++) { P.rect(x, QY, 15, 6, R.stone[3]); P.rect(x, QY, 15, 1, R.stone[5]); P.rect(x + 15, QY, 1, 6, R.stone[1]); }
      for (let y = QY + 8, row = 0; y < H; y += 5, row++) for (let x = (row % 2) * 4; x < W; x += 8) { P.rect(x, y, 6, 3, row % 3 ? R.stone[3] : R.stone[4]); P.rect(x, y, 6, 1, R.stone[4]); }
      for (const [x, s] of [[24, 0], [38, 1], [30, 2]]) { const y = QY - 10 - (s === 2 ? 9 : 0); P.rect(x, y, 13, 10, R.wood[2]); for (let i = 0; i < 4; i++) P.rect(x + 1 + i * 3, y + 1, 1, 8, R.wood[4]); P.rect(x, y, 13, 1, R.wood[5]); }
      for (const x of [330, 344]) { P.rect(x, QY - 9, 12, 9, R.wood[3]); P.rect(x, QY - 9, 12, 1, R.wood[5]); P.line(x, QY - 9, x + 11, QY - 1, R.wood[1]); }
      for (const x of [120, 268]) { P.rect(x, QY - 6, 7, 7, INK); P.rect(x - 1, QY - 8, 9, 2, R.stone[1]); P.rect(x + 1, QY - 6, 1, 6, R.stone[3]); P.line(x + 7, QY - 4, x + 26, QY + 4, R.wood[4]); }
      P.rect(70, QY - 44, 2, 44, INK); P.rect(66, QY - 48, 10, 5, R.stone[1]); P.rect(68, QY - 46, 6, 2, R.warm[5]); P.soft(71, QY - 44, 14, R.warm[4], 0.45);
      // a couple on the quay edge, from behind: heads nod on the beat, they lean together in the bridge
      const cx = 196, cy = QY - 1, ln = Math.round(lean * 2);
      P.rect(cx - 8, cy - 12, 8, 12, R.teal[2]); P.rect(cx - 7, cy - 18, 6, 6, R.wood[1]); P.rect(cx - 7 + ln, cy - 18 + (nod > 0.6 ? 1 : 0), 6, 6, R.wood[1]); P.rect(cx - 8, cy - 12, 8, 1, R.teal[3]);
      P.rect(cx + 2, cy - 11, 8, 11, R.red[2]); P.rect(cx + 3 - ln, cy - 17 + (nod > 0.6 ? 1 : 0), 6, 6, R.warm[1]); P.rect(cx + 2, cy - 11, 8, 1, R.red[3]); P.rect(cx + 2 - ln, cy - 13, 3, 5, R.warm[1]);

      // the string of bulbs between two posts
      P.rect(3, 12, 3, QY - 12, INK); P.rect(W - 6, 12, 3, QY - 12, INK);
      for (let i = 0; i < N - 1; i++) P.line(bulbs[i].x, bulbs[i].y - 1, bulbs[i + 1].x, bulbs[i + 1].y - 1, R.stone[1]);
      P.line(5, 14, bulbs[0].x, bulbs[0].y - 1, R.stone[1]); P.line(W - 5, 14, bulbs[N - 1].x, bulbs[N - 1].y - 1, R.stone[1]);
      for (const b of bulbs) {
        b.on = Math.max(0, b.on - dt * 0.32);
        const on = Math.max(b.on, all);
        if (on > 0.25) P.soft(b.x, b.y + 2, 10, b.c, on * 0.7);
        P.rect(b.x - 1, b.y - 1, 3, 1, R.stone[1]);
        P.rect(b.x - 1, b.y, 3, 4, on > 0.25 ? b.c : R.stone[2]); P.px(b.x, b.y + 4, on > 0.25 ? b.c : R.stone[2]);
        if (on > 0.5) P.px(b.x - 1, b.y + 1, WHITE);
      }
    },
  };
}
