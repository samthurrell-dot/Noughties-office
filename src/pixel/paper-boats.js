// src/pixel/paper-boats.js
// "Paper Boats" as a pixel animation: a paper boat made after the rain floats down the gutter
// stream of a street of terraced houses, the clouds break in the pre-chorus, the chorus is a sunny
// river through a park (gulls on the tune, spray and a rainbow on the crash), the half-time bridge
// is dusk with the street lamps coming on, the solo is white water, and the end is the sea at sunset.
import { W, H, PAL, rng } from './pixel.js';

// skies as four bands, top to bottom
const SKY = {
  street: [PAL.grey, PAL.stone, PAL.stone, PAL.pale],
  rise: [PAL.blue, PAL.sky, PAL.stone, PAL.pale],
  river: [PAL.blue, PAL.sky, PAL.sky, PAL.pale],
  dusk: [PAL.night, PAL.dusk, PAL.pink, PAL.orange],
  rapids: [PAL.blue, PAL.sky, PAL.pale, PAL.white],
  sea: [PAL.dusk, PAL.pink, PAL.orange, PAL.gold],
};
const ZONE = { Intro: 'street', Verse: 'street', Hook: 'street', 'Pre-chorus': 'rise', Chorus: 'river', Bridge: 'dusk', Solo: 'rapids', Outro: 'sea', End: 'sea' };

export function create() {
  const r = rng(23);
  let zone = 'street', from = 'street', fade = 1, t = 0, scroll = 0, speed = 0.6, bounce = 0, tilt = 0, flash = 0, rainbow = 0, endAt = -1, chorusN = 0;
  const ripples = [], gulls = [], spray = [], glints = [], lamps = [], rocks = [], foam = [];
  const rain = Array.from({ length: 60 }, () => ({ x: r() * W, y: r() * H, s: 70 + r() * 50 }));
  // a terrace of houses, repeating across a strip twice the screen wide
  const houses = []; for (let x = 0; x < W * 2; x += 24) houses.push({ x, door: [PAL.red, PAL.teal, PAL.blue, PAL.green][r() * 4 | 0], win: [0, 0, 0, 0, 0], tall: r() < 0.3 ? 4 : 0 });
  const trees = []; for (let x = 0; x < W * 2; x += 14 + (r() * 18 | 0)) trees.push({ x, h: 10 + (r() * 10 | 0), r: 5 + (r() * 4 | 0) });
  const WY = 76;   // the water line

  function setZone(section) {
    const z = ZONE[section];
    if (z && z !== zone) { from = zone; zone = z; fade = 0; if (z === 'river') chorusN++; }
    if (section === 'End' && endAt < 0) endAt = t;
  }
  function ring(x, big) { ripples.push({ x, y: WY + 2 + r() * (H - WY - 6), w: 1, max: big ? 14 : 7, life: 1 }); }

  function sky(P) {
    const a = SKY[from], b = SKY[zone];
    for (let i = 0; i < 4; i++) { P.dither(0, i * 16, W, 16, a[i], b[i], fade); P.dither(0, i * 16 + 12, W, 4, b[i], b[Math.min(3, i + 1)], 0.25 * fade); }
    P.rect(0, 64, W, WY - 64, SKY[zone][3]);
  }

  return {
    title: 'Paper Boats',
    song: 'Paper Boats',
    onStep(ev) {
      setZone(ev.section);
      if (ev.kick) bounce = ev.kick;
      if (ev.snare) { ring(20 + r() * (W - 40), ev.snare > 0.9); if (zone === 'street') { const h = houses[r() * houses.length | 0]; h.win[r() * 5 | 0] = 1; } }
      if (ev.hat && zone !== 'street' && zone !== 'dusk') glints.push({ x: r() * W, y: WY + 2 + r() * (H - WY - 4), life: 1 });
      if (ev.crash) { flash = 0.5; for (let i = 0; i < 16; i++) spray.push({ x: 84 + r() * 8, y: WY - 2, vx: (r() - 0.5) * 50, vy: -30 - r() * 40, life: 1 }); if (zone === 'river') rainbow = Math.max(rainbow, 0.01); }
      for (const n of ev.notes) {
        if (n.kind === 'K:' && zone === 'street') { const h = houses[(n.ms[0] * 7) % houses.length]; h.win[n.ms[0] % 5] = 1; }
        if (n.kind === 'g:') ring(20 + ((n.ms[0] - 50) / 30) * (W - 40) + r() * 10, false);
        if (n.kind === 'R:' && (zone === 'river' || zone === 'sea') && ev.k % 2 === 0) gulls.push({ x: W + 4, y: 8 + Math.max(0, 80 - n.ms[0]) * 2.2, ph: r() * 6 });
        if (n.kind === 'R:' && zone === 'rapids') for (let i = 0; i < 4; i++) foam.push({ x: 40 + r() * 140, y: WY - 1, vx: -40 - r() * 30, vy: -20 - r() * 25, life: 1 });
      }
      if (zone === 'dusk' && ev.k === 0) lamps.push({ x: W + 6, on: 0 });
      if (zone === 'rapids' && ev.kick) rocks.push({ x: W + 8, w: 6 + (r() * 8 | 0) });
    },
    draw(P, dt) {
      t += dt;
      fade = Math.min(1, fade + dt * 0.6);
      const target = zone === 'rapids' ? 2.4 : zone === 'river' ? 1.3 : zone === 'sea' ? (endAt >= 0 ? Math.max(0, 0.7 - (t - endAt) * 0.3) : 0.7) : zone === 'rise' ? 1 : 0.6;
      speed += (target - speed) * Math.min(1, dt * 1.5);
      scroll += speed * 30 * dt;
      bounce = Math.max(0, bounce - dt * 5); flash = Math.max(0, flash - dt * 3);
      tilt += ((zone === 'rapids' ? Math.sin(t * 6) * 2 : 0) - tilt) * Math.min(1, dt * 5);
      if (rainbow > 0) rainbow = zone === 'river' ? Math.min(1, rainbow + dt * 0.5) : Math.max(0, rainbow - dt * 0.4);

      sky(P);
      // the sun: hidden behind cloud in the street, out over the river, low and red at the end
      if (zone === 'river' || zone === 'rise' || zone === 'rapids') P.circle(150, 18, 7, PAL.gold);
      if (zone === 'sea') { const y = 58 + (endAt >= 0 ? Math.min(8, (t - endAt) * 1.5) : 0); P.circle(96, y, 11, PAL.gold); P.circle(96, y, 8, PAL.white); }
      if (zone === 'street' || zone === 'rise') {   // clouds that thin out as the pre-chorus climbs
        const thin = zone === 'rise' ? fade : 0;
        for (let i = 0; i < 6; i++) { const x = ((i * 47 - t * 4) % (W + 60) + W + 60) % (W + 60) - 30; P.dither(x, 6 + (i % 3) * 9, 40, 7, SKY[zone][1], PAL.white, 0.5 - thin * 0.4); }
      }
      if (rainbow > 0) {
        const cols = [PAL.red, PAL.orange, PAL.gold, PAL.green, PAL.blue, PAL.pink];
        for (let c = 0; c < cols.length; c++) for (let a = 0; a < 120 * rainbow; a++) { const an = Math.PI + (a / 120) * Math.PI; if ((a + c) % 2 && rainbow < 0.7) continue; const ry = 70 + Math.sin(an) * (46 - c); if (ry > WY - 6) continue; P.px(70 + Math.cos(an) * (52 - c), ry, cols[c]); }
      }

      // the bank: houses in the street, trees in the park, nothing at sea
      if (zone === 'street' || zone === 'rise' || (zone === 'dusk' && fade < 1) || zone === 'dusk') {
        const dusk = zone === 'dusk';
        for (const h of houses) {
          const x = ((h.x - scroll * 0.5) % (W * 2) + W * 2) % (W * 2) - 24;
          if (x > W || x < -26) continue;
          const top = 44 - h.tall;
          P.rect(x, top, 23, WY - 4 - top, dusk ? PAL.dark : PAL.grey); P.rect(x + 22, top, 1, WY - 4 - top, PAL.dark);
          for (let j = 0; j < 6; j++) P.rect(x + j, top - j, 23 - j * 2, 1, PAL.dark);   // the roof
          P.rect(x + 16, top - 9, 3, 6, PAL.dark);   // the chimney
          for (let w = 0; w < 2; w++) { const lit = h.win[w] > 0.2 || dusk; P.rect(x + 3 + w * 10, top + 4, 6, 6, lit ? PAL.gold : PAL.ink); P.rect(x + 5 + w * 10, top + 4, 1, 6, PAL.dark); }
          P.rect(x + 3, top + 15, 5, 13 - (h.tall ? 0 : 0), h.door); P.rect(x + 12, top + 16, 7, 6, h.win[2] > 0.2 || dusk ? PAL.amber : PAL.ink);
          for (let w = 0; w < 5; w++) h.win[w] = Math.max(0, h.win[w] - dt * 0.4);
        }
        P.rect(0, WY - 4, W, 4, PAL.stone); P.rect(0, WY - 4, W, 1, PAL.pale);   // the kerb
      } else if (zone === 'river' || zone === 'rapids') {
        P.dither(0, 52, W, 12, SKY[zone][3], PAL.green, 0.3);
        for (const tr of trees) {
          const x = ((tr.x - scroll * 0.6) % (W * 2) + W * 2) % (W * 2) - 16;
          if (x > W + 10 || x < -16) continue;
          P.rect(x, WY - 4 - tr.h, 2, tr.h, PAL.dark); P.circle(x + 1, WY - 6 - tr.h, tr.r, PAL.green); P.px(x - 1, WY - 8 - tr.h - tr.r + 2, PAL.gold); P.px(x - 2, WY - 6 - tr.h - tr.r + 3, PAL.gold);
        }
        P.rect(0, WY - 4, W, 4, PAL.green); P.rect(0, WY - 4, W, 1, PAL.gold);
      }
      // street lamps at dusk, coming on as they pass
      for (const l of lamps) {
        l.x -= speed * 15 * dt; l.on = Math.min(1, l.on + dt * 2);
        P.rect(l.x, 40, 2, WY - 44, PAL.ink); P.rect(l.x - 3, 38, 8, 2, PAL.ink);
        if (l.on > 0.3) { P.glow(l.x + 1, 43, 8, PAL.gold, l.on * 0.8); P.rect(l.x - 1, 40, 4, 1, PAL.gold); }
      }
      for (let i = lamps.length - 1; i >= 0; i--) if (lamps[i].x < -10) lamps.splice(i, 1);

      // the water
      const deep = zone === 'dusk' ? PAL.night : zone === 'sea' ? PAL.deep : zone === 'street' ? PAL.dusk : PAL.blue;
      const top = zone === 'dusk' ? PAL.dusk : zone === 'sea' ? PAL.dusk : zone === 'street' ? PAL.grey : PAL.sky;
      P.dither(0, WY, W, H - WY, deep, top, 0.35);
      for (let i = 0; i < 9; i++) { const y = WY + 2 + i * 3, x = ((i * 37 - scroll * (1 + i * 0.1)) % (W + 30) + W + 30) % (W + 30) - 15; P.rect(x, y, 8 + (i % 3) * 4, 1, top); }
      if (zone === 'sea') for (let i = 0; i < 12; i++) { const y = WY + 1 + i * 2.5, w = 3 + i * 1.5 + Math.sin(t * 3 + i) * 2; P.rect(96 - w / 2 + Math.sin(t * 2 + i) * 2, y, w, 1, PAL.gold); }
      for (const g of glints) { g.life -= dt * 2; if (g.life > 0) P.px(g.x, g.y, PAL.white); }
      for (let i = glints.length - 1; i >= 0; i--) if (glints[i].life <= 0) glints.splice(i, 1);
      for (const p of ripples) {
        p.w += dt * 14; p.life -= dt * 0.9;
        if (p.life > 0) { const w = Math.min(p.max, p.w) | 0; P.rect(p.x - w, p.y, w * 2 + 1, 1, p.life > 0.5 ? PAL.pale : top); P.rect(p.x - w + 2, p.y - 1, Math.max(1, w * 2 - 3), 1, deep); }
      }
      for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].life <= 0) ripples.splice(i, 1);
      // rapids: rocks and white water
      for (const k of rocks) { k.x -= speed * 40 * dt; P.rect(k.x, WY - 3, k.w, 5, PAL.grey); P.rect(k.x + 1, WY - 4, k.w - 2, 1, PAL.stone); P.rect(k.x - 3, WY + 1, k.w + 6, 1, PAL.white); }
      for (let i = rocks.length - 1; i >= 0; i--) if (rocks[i].x < -20) rocks.splice(i, 1);
      if (zone === 'rapids') for (let i = 0; i < 16; i++) P.px(((i * 29 - scroll * 3) % W + W) % W, WY + (i * 7 % 5), PAL.white);
      for (const f of foam.concat(spray)) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 90 * dt; f.life -= dt * 1.3; if (f.life > 0 && f.y < WY + 2) P.px(f.x, f.y, PAL.white); }
      for (const arr of [foam, spray]) for (let i = arr.length - 1; i >= 0; i--) if (arr[i].life <= 0) arr.splice(i, 1);

      // the paper boat: a folded hull with a fold line, and the peak in the middle, lit from the left
      const bx = 88, by = WY - 1 + Math.round(Math.sin(t * 2.2) * 0.8) - (bounce > 0.5 ? 1 : 0), lean = Math.round(tilt);
      for (let j = 0; j < 6; j++) { const w = 28 - j * 2; P.rect(bx - w / 2, by - 5 + j, w / 2, 1, PAL.white); P.rect(bx, by - 5 + j, w / 2, 1, PAL.pale); }
      P.rect(bx - 13, by - 5, 26, 1, PAL.white); P.rect(bx - 9, by - 3, 18, 1, PAL.stone);
      for (let j = 0; j < 13; j++) { const w = Math.round(j * 0.75) + 1, y = by - 18 + j, sx = Math.round(lean * (1 - j / 13)); P.rect(bx - w + sx, y, w, 1, PAL.white); P.rect(bx + sx, y, w, 1, PAL.pale); }
      P.rect(bx, by - 17 + 0, 1, 12, PAL.stone);
      P.rect(bx - 14, by + 1, 28, 1, top); P.rect(bx - 10, by + 2, 20, 1, deep);   // the water round the hull, and its shadow
      // gulls on the tune
      for (const g of gulls) { g.x -= 26 * dt; const f = Math.sin(t * 8 + g.ph) > 0 ? 1 : 0; P.px(g.x, g.y, PAL.white); P.line(g.x - 3, g.y - f, g.x - 1, g.y, PAL.white); P.line(g.x + 1, g.y, g.x + 3, g.y - f, PAL.white); }
      for (let i = gulls.length - 1; i >= 0; i--) if (gulls[i].x < -6) gulls.splice(i, 1);
      // light rain in the street
      if (zone === 'street') for (const d of rain) { d.y += d.s * dt; d.x -= d.s * dt * 0.1; if (d.y > WY) { d.y = -4; d.x = r() * (W + 10); } P.px(d.x, d.y, PAL.pale); P.px(d.x, d.y - 1, PAL.stone); }
      if (flash > 0) { P.ctx.globalAlpha = flash * 0.3; P.rect(0, 0, W, H, PAL.white); P.ctx.globalAlpha = 1; }
    },
  };
}
