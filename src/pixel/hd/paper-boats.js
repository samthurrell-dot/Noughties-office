// src/pixel/hd/paper-boats.js
// "Paper Boats", the detailed version (384x216). A boat folded from a page of newspaper floats down a
// rainy street of brick terraces (windows light with the piano), the clouds break in the pre-chorus,
// the chorus is a sunny river through a park (gulls on the tune, spray and a rainbow on the crash),
// the half-time bridge is dusk with the lamps coming on, the solo is white water between rocks, and
// the end is the open sea at sunset. Everything above the water is mirrored in it.
import { rng } from '../pixel.js';
import { W, H, SIZE, R, INK, WHITE, hd } from './kit.js';
export { SIZE };

const SKY = {
  street: [R.stone[3], R.stone[4], R.stone[4], R.stone[5], R.stone[5]],
  rise: [R.day[1], R.day[2], R.day[3], R.stone[5], R.stone[6]],
  river: [R.day[0], R.day[1], R.day[2], R.day[3], R.day[4], R.day[5]],
  dusk: [R.night[2], R.dusk[1], R.dusk[2], R.dusk[3], R.dusk[5], R.dusk[6]],
  rapids: [R.day[1], R.day[2], R.day[3], R.day[4], R.day[5]],
  sea: [R.dusk[0], R.dusk[2], R.dusk[3], R.dusk[4], R.dusk[5], R.dusk[6], R.dusk[7]],
};
const ZONE = { Intro: 'street', Verse: 'street', Hook: 'street', 'Pre-chorus': 'rise', Chorus: 'river', Bridge: 'dusk', Solo: 'rapids', Outro: 'sea', End: 'sea' };
const WY = 150;   // the water line

export function create() {
  const r = rng(223);
  let ready = false, zone = 'street', from = 'street', fade = 1, t = 0, scroll = 0, speed = 0.6, bounce = 0, tilt = 0, flash = 0, rainbow = 0, endAt = -1;
  const ripples = [], gulls = [], spray = [], glints = [], lamps = [], rocks = [], foam = [];
  const rain = Array.from({ length: 140 }, () => ({ x: r() * W, y: r() * H, s: 150 + r() * 90 }));
  const clouds = Array.from({ length: 7 }, (_, i) => ({ x: i * 70 + r() * 30, y: 14 + r() * 40, w: 40 + r() * 40 }));
  let terrace = null, park = null;
  const wins = [];   // every window in the terrace strip: where it is and how lit it is

  // the terrace, drawn once into a strip two screens wide: brick fronts, bay windows, slate roofs, chimneys
  function makeTerrace() {
    const cv = new OffscreenCanvas(W * 2, WY); const q = cv.getContext('2d'); const f = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
    for (let x = 0, n = 0; x < W * 2; x += 48, n++) {
      const top = 64, door = [R.red[3], R.teal[3], R.day[1], R.green[3], '#2a2d55'][n % 5];
      for (let y = top; y < WY - 6; y++) for (let i = 0; i < 48; i++) f(x + i, y, 1, 1, ((y % 4 === 0) || ((i + (y >> 2) * 3) % 8 === 0)) ? R.red[1] : (i * 7 + y * 3) % 11 === 0 ? R.red[3] : R.red[2]);
      for (let j = 0; j < 14; j++) f(x - 2 + j, top - j, 52 - j * 2, 1, j % 3 === 0 ? R.stone[2] : R.stone[3]);   // the slate roof
      f(x + 34, top - 24, 8, 14, R.red[1]); f(x + 33, top - 25, 10, 2, R.stone[2]); f(x + 35, top - 29, 2, 4, R.warm[2]); f(x + 39, top - 28, 2, 3, R.warm[2]);
      f(x + 47, top, 1, WY - 6 - top, R.red[0]);
      // upstairs: two sash windows; downstairs: a bay window and the door with its step and fanlight
      for (const wx of [x + 6, x + 28]) { f(wx - 1, top + 9, 13, 18, R.stone[7]); wins.push({ x: wx, y: top + 10, w: 11, h: 16, on: 0 }); f(wx - 2, top + 27, 15, 2, R.stone[6]); }
      f(x + 4, top + 40, 20, 3, R.stone[6]); f(x + 5, top + 43, 18, 28, R.stone[7]); wins.push({ x: x + 6, y: top + 44, w: 16, h: 18, on: 0 }); f(x + 4, top + 71, 20, 3, R.stone[5]);
      f(x + 30, top + 44, 12, 30, door); f(x + 29, top + 41, 14, 3, R.stone[7]); f(x + 31, top + 42, 10, 2, R.warm[4]); f(x + 39, top + 58, 1, 2, R.warm[5]); f(x + 28, top + 74, 16, 3, R.stone[5]);
    }
    return cv;
  }
  function makePark() {
    const cv = new OffscreenCanvas(W * 2, WY); const q = cv.getContext('2d'); const f = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
    const disc = (cx, cy, rr, c) => { q.fillStyle = c; for (let y = -rr; y <= rr; y++) { const w = Math.floor(Math.sqrt(rr * rr - y * y)); q.fillRect(cx - w, cy + y, w * 2 + 1, 1); } };
    for (let x = 0; x < W * 2; x++) { const h = 22 + Math.sin(x * 0.02) * 8 + Math.sin(x * 0.07) * 3; f(x, WY - 30 - h, 1, h, R.day[3]); }   // far hills in haze
    for (let x = 0; x < W * 2; x += 9) { const h = 8 + (x * 13 % 17); f(x, WY - 34 - h, 7, h, R.day[2]); f(x + 1, WY - 32 - h, 1, 1, R.day[4]); }   // a far town
    for (let x = 0; x < W * 2; x++) f(x, WY - 30, 1, 30, x % 3 ? R.green[4] : R.green[3]);
    for (let x = 12; x < W * 2; x += 34 + (x * 7 % 23)) {
      const h = 22 + (x * 11 % 14), rr = 12 + (x * 5 % 7);
      f(x - 1, WY - 8 - h, 4, h, R.wood[1]);
      disc(x + 1, WY - 10 - h, rr, R.green[2]); disc(x - 2, WY - 13 - h, rr - 3, R.green[3]); disc(x - 4, WY - 16 - h, rr - 7, R.green[4]); disc(x - 5, WY - 18 - h, Math.max(2, rr - 10), R.green[5]);
    }
    for (let x = 0; x < W * 2; x += 2) f(x, WY - 6 - (x * 7 % 3), 1, 6, R.green[5]);
    f(0, WY - 3, W * 2, 3, R.green[2]);
    return cv;
  }

  function setZone(section) {
    const z = ZONE[section];
    if (z && z !== zone) { from = zone; zone = z; fade = 0; }
    if (section === 'End' && endAt < 0) endAt = t;
  }
  const ring = (x, big) => ripples.push({ x, y: WY + 6 + r() * (H - WY - 12), w: 1, max: big ? 26 : 14, life: 1 });

  return {
    title: 'Paper Boats', song: 'Paper Boats',
    onStep(ev) {
      setZone(ev.section);
      if (ev.kick) bounce = ev.kick;
      if (ev.snare) { ring(30 + r() * (W - 60), ev.snare > 0.9); if (zone === 'street' || zone === 'dusk') wins[r() * wins.length | 0].on = 1; }
      if (ev.hat && (zone === 'river' || zone === 'rapids' || zone === 'sea')) for (let i = 0; i < 2; i++) glints.push({ x: r() * W, y: WY + 3 + r() * (H - WY - 6), life: 1 });
      if (ev.crash) { flash = 0.4; for (let i = 0; i < 30; i++) spray.push({ x: 180 + r() * 24, y: WY - 4, vx: (r() - 0.5) * 100, vy: -60 - r() * 70, life: 1 }); if (zone === 'river') rainbow = Math.max(rainbow, 0.01); }
      for (const n of ev.notes) {
        if (n.kind === 'K:' && (zone === 'street' || zone === 'rise')) wins[(n.ms[0] * 7 + ev.k) % wins.length].on = 1;
        if (n.kind === 'g:') ring(40 + ((n.ms[0] - 50) / 30) * (W - 80) + r() * 20, false);
        if (n.kind === 'R:' && (zone === 'river' || zone === 'sea') && ev.k % 2 === 0) gulls.push({ x: W + 8, y: 14 + Math.max(0, 82 - n.ms[0]) * 4, ph: r() * 6, s: 40 + r() * 20 });
        if (n.kind === 'R:' && zone === 'rapids') for (let i = 0; i < 6; i++) foam.push({ x: 80 + r() * 280, y: WY - 2, vx: -80 - r() * 60, vy: -40 - r() * 50, life: 1 });
      }
      if (zone === 'dusk' && ev.k === 0) lamps.push({ x: W + 10, on: 0 });
      if (zone === 'rapids' && ev.kick) rocks.push({ x: W + 16, w: 14 + (r() * 16 | 0), h: 6 + (r() * 6 | 0) });
    },
    draw(P, dt) {
      if (!ready) { hd(P); terrace = makeTerrace(); park = makePark(); ready = true; }
      t += dt;
      fade = Math.min(1, fade + dt * 0.5);
      const target = zone === 'rapids' ? 2.6 : zone === 'river' ? 1.3 : zone === 'sea' ? (endAt >= 0 ? Math.max(0, 0.7 - (t - endAt) * 0.3) : 0.7) : zone === 'rise' ? 1 : 0.6;
      speed += (target - speed) * Math.min(1, dt * 1.5);
      scroll += speed * 60 * dt;
      bounce = Math.max(0, bounce - dt * 5); flash = Math.max(0, flash - dt * 3);
      tilt += ((zone === 'rapids' ? Math.sin(t * 6) * 3 : 0) - tilt) * Math.min(1, dt * 5);
      if (rainbow > 0) rainbow = zone === 'river' ? Math.min(1, rainbow + dt * 0.5) : Math.max(0, rainbow - dt * 0.4);
      const dusk = zone === 'dusk', sea = zone === 'sea';

      // the sky, crossfading from the last part's
      P.sky(from, 0, 0, W, WY, SKY[from]);
      if (fade < 1) P.alpha(fade, () => P.sky(zone, 0, 0, W, WY, SKY[zone])); else P.sky(zone, 0, 0, W, WY, SKY[zone]);
      if (zone === 'river' || zone === 'rise' || zone === 'rapids') { P.soft(300, 34, 30, R.warm[6], 0.45); P.circle(300, 34, 11, R.warm[6]); P.circle(300, 34, 9, WHITE); }
      if (sea) { const y = 120 + (endAt >= 0 ? Math.min(14, (t - endAt) * 2) : 0); P.soft(192, y, 50, R.dusk[6], 0.5); P.circle(192, y, 20, R.dusk[6]); P.circle(192, y, 16, R.dusk[7]); }
      // clouds: heavy grey in the street, breaking up in the pre-chorus, white puffs over the river
      for (const c of clouds) {
        c.x -= dt * (zone === 'street' ? 4 : 7); if (c.x < -c.w - 20) c.x = W + 20;
        const col = zone === 'street' ? [R.stone[4], R.stone[5]] : dusk || sea ? [R.dusk[2], R.dusk[4]] : [R.day[5], WHITE];
        P.alpha(zone === 'street' ? 1 : 0.92, () => { for (let i = 0; i < 4; i++) P.circle(c.x + i * c.w / 4, c.y - (i % 2) * 4, 7 + (i % 2) * 3, col[0]); for (let i = 0; i < 3; i++) P.circle(c.x + 4 + i * c.w / 4, c.y - 3 - (i % 2) * 4, 5 + (i % 2) * 3, col[1]); });
      }
      if (rainbow > 0) {
        const cols = [R.red[4], R.warm[4], R.warm[5], R.green[5], R.day[2], R.pink[3]];
        P.alpha(0.55 * rainbow, () => { for (let c = 0; c < cols.length; c++) for (let a = 0; a <= 360; a++) { const an = Math.PI + (a / 360) * Math.PI, y = 150 + Math.sin(an) * (110 - c * 2); if (y > WY - 30) continue; P.rect(150 + Math.cos(an) * (130 - c * 2), y, 2, 2, cols[c]); } });
      }

      // the bank: the terrace in the street and at dusk, the park on the river and the rapids
      if (zone === 'street' || zone === 'rise' || dusk) {
        const off = -((scroll * 0.5) % (W * 2));
        P.ctx.drawImage(terrace, Math.round(off), 0); P.ctx.drawImage(terrace, Math.round(off + W * 2), 0);
        for (const w of wins) {
          const x = Math.round(w.x + off) % (W * 2) + (w.x + off < -W ? W * 2 : 0);
          for (const xx of [x, x + W * 2]) {
            if (xx < -20 || xx > W) continue;
            const lit = Math.max(w.on, dusk ? 0.8 : 0);
            P.rect(xx, w.y, w.w, w.h, lit > 0.2 ? R.warm[lit > 0.6 ? 5 : 4] : R.night[2]);
            P.rect(xx + (w.w >> 1), w.y, 1, w.h, R.stone[7]); P.rect(xx, w.y + (w.h >> 1), w.w, 1, R.stone[7]);
            if (lit > 0.2) P.rect(xx + 1, w.y + 1, 2, w.h - 2, R.warm[6]); else P.rect(xx + 1, w.y + 1, 2, 3, R.night[4]);
          }
          w.on = Math.max(0, w.on - dt * 0.35);
        }
        if (dusk) P.alpha(0.45 * fade, () => P.rect(0, 40, W, WY - 40, R.night[1]));
        P.rect(0, WY - 6, W, 6, R.stone[4]); P.rect(0, WY - 6, W, 1, R.stone[6]); P.rect(0, WY - 1, W, 1, R.stone[2]);
      } else if (zone === 'river' || zone === 'rapids') {
        const off = -((scroll * 0.6) % (W * 2));
        P.ctx.drawImage(park, Math.round(off), 0); P.ctx.drawImage(park, Math.round(off + W * 2), 0);
      } else if (sea) {
        P.rect(0, WY - 1, W, 1, R.dusk[3]);
        for (let x = 300; x < W; x++) { const h = Math.max(0, (x - 300) * 0.4 + Math.sin(x * 0.2) * 2); P.rect(x, WY - h, 1, h, R.dusk[0]); }
      }
      for (const l of lamps) {
        l.x -= speed * 30 * dt; l.on = Math.min(1, l.on + dt * 2);
        P.rect(l.x, 92, 3, WY - 98, INK); P.rect(l.x - 4, 88, 11, 2, INK); P.rect(l.x - 2, 90, 7, 5, R.stone[1]);
        if (l.on > 0.3) { P.soft(l.x + 1, 93, 18, R.warm[5], l.on * 0.6); P.rect(l.x - 1, 91, 5, 3, R.warm[6]); }
      }
      for (let i = lamps.length - 1; i >= 0; i--) if (lamps[i].x < -20) lamps.splice(i, 1);

      // the water: the scene above mirrored, then tinted for the time of day, with moving light on it
      P.reflect(WY, H - WY, t, zone === 'rapids' ? 3 : 1.2);
      const tint = dusk ? R.night[1] : sea ? R.dusk[1] : zone === 'street' ? R.stone[2] : R.day[0];
      P.alpha(zone === 'rapids' ? 0.6 : 0.45, () => P.rect(0, WY, W, H - WY, tint));
      for (let i = 0; i < 18; i++) { const y = WY + 3 + i * 3.6, x = ((i * 53 - scroll * (1 + i * 0.12)) % (W + 40) + W + 40) % (W + 40) - 20; P.rect(x, y, 10 + (i % 4) * 6, 1, dusk ? R.night[4] : sea ? R.dusk[5] : zone === 'street' ? R.stone[5] : R.day[4]); }
      if (sea) for (let i = 0; i < 22; i++) { const y = WY + 2 + i * 3, w = 5 + i * 2.2 + Math.sin(t * 3 + i) * 3; P.rect(192 - w / 2 + Math.sin(t * 2 + i) * 3, y, w, 1, i % 2 ? R.dusk[6] : R.dusk[7]); }
      for (const g of glints) { g.life -= dt * 2; if (g.life > 0) { P.px(g.x, g.y, WHITE); if (g.life > 0.6) { P.px(g.x - 1, g.y, R.day[5]); P.px(g.x + 1, g.y, R.day[5]); } } }
      for (let i = glints.length - 1; i >= 0; i--) if (glints[i].life <= 0) glints.splice(i, 1);
      for (const p of ripples) {
        p.w += dt * 22; p.life -= dt * 0.8; if (p.life <= 0) continue;
        const w = Math.min(p.max, p.w) | 0, h = Math.max(1, w / 5 | 0);
        P.alpha(p.life, () => { for (let i = -w; i <= w; i++) { const yy = Math.round(Math.sqrt(Math.max(0, 1 - (i / w) ** 2)) * h); P.px(p.x + i, p.y - yy, WHITE); P.px(p.x + i, p.y + yy, tint); } });
      }
      for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].life <= 0) ripples.splice(i, 1);
      for (const k of rocks) { k.x -= speed * 70 * dt; P.circle(k.x, WY, k.h, R.stone[2]); P.circle(k.x - 2, WY - 2, k.h - 2, R.stone[4]); P.circle(k.x - 3, WY - 3, Math.max(1, k.h - 5), R.stone[5]); P.rect(k.x - k.w, WY + 1, k.w * 2, 2, WHITE); P.rect(k.x + k.h, WY - 1, 10, 1, R.day[5]); }
      for (let i = rocks.length - 1; i >= 0; i--) if (rocks[i].x < -40) rocks.splice(i, 1);
      if (zone === 'rapids') for (let i = 0; i < 40; i++) P.rect(((i * 37 - scroll * 3.4) % W + W) % W, WY + (i * 7 % 9), 3, 1, WHITE);
      for (const f of foam.concat(spray)) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 180 * dt; f.life -= dt * 1.2; if (f.life > 0 && f.y < WY + 3) P.rect(f.x, f.y, 2, 2, f.life > 0.5 ? WHITE : R.day[5]); }
      for (const arr of [foam, spray]) for (let i = arr.length - 1; i >= 0; i--) if (arr[i].life <= 0) arr.splice(i, 1);

      // the paper boat, folded from newspaper: hull in three shades, the sail with its fold, print lines
      const bx = 190, by = WY - 1 + Math.round(Math.sin(t * 2.2) * 1) - (bounce > 0.5 ? 1 : 0), lean = Math.round(tilt);
      const boatAt = (yy, flip) => {
        const s = flip ? -1 : 1, c = flip ? [R.stone[3], R.stone[2], R.stone[2]] : [WHITE, R.stone[6], R.stone[5]];
        for (let j = 0; j < 11; j++) { const w = 52 - j * 3; P.rect(bx - w / 2, yy + s * (-10 + j), w / 2, 1, c[0]); P.rect(bx, yy + s * (-10 + j), w / 2, 1, c[1]); }
        if (!flip) { for (let j = 0; j < 3; j++) P.rect(bx - 18 + j * 2, yy - 7 + j * 2, 14, 1, R.stone[4]); P.rect(bx + 6, yy - 6, 12, 1, R.stone[4]); P.rect(bx - 24, yy - 10, 48, 1, WHITE); }
        for (let j = 0; j < 24; j++) { const w = Math.round(j * 0.8) + 1, sx = Math.round(lean * (1 - j / 24)), y = yy + s * (-34 + j); P.rect(bx - w + sx, y, w, 1, c[0]); P.rect(bx + sx, y, w, 1, c[1]); }
        if (!flip) { P.rect(bx + Math.round(lean * 0.5), yy - 33, 1, 23, c[2]); for (let j = 0; j < 4; j++) P.rect(bx - 12 + j, yy - 20 + j * 3, 9 - j, 1, R.stone[4]); P.rect(bx + 3, yy - 16, 7, 1, R.stone[4]); P.rect(bx + 3, yy - 13, 9, 1, R.stone[4]); }
      };
      P.alpha(0.5, () => boatAt(by + 2, true));
      boatAt(by, false);
      P.rect(bx - 28, by + 1, 56, 1, WHITE); P.alpha(0.6, () => P.rect(bx - 20, by + 2, 40, 1, tint));

      for (const g of gulls) {
        g.x -= g.s * dt; const f = Math.sin(t * 8 + g.ph) > 0 ? 2 : 0;
        P.rect(g.x - 1, g.y, 3, 2, WHITE); P.line(g.x - 7, g.y - f, g.x - 1, g.y, WHITE); P.line(g.x + 1, g.y, g.x + 7, g.y - f, WHITE); P.px(g.x + 2, g.y, R.warm[5]);
      }
      for (let i = gulls.length - 1; i >= 0; i--) if (gulls[i].x < -10) gulls.splice(i, 1);
      if (zone === 'street') for (const d of rain) { d.y += d.s * dt; d.x -= d.s * dt * 0.12; if (d.y > H) { d.y = -6; d.x = r() * (W + 20); } P.px(d.x, d.y, R.stone[7]); P.px(d.x + 0.3, d.y - 1, R.stone[6]); P.px(d.x + 0.6, d.y - 2, R.stone[5]); }
      if (flash > 0) P.alpha(flash * 0.25, () => P.rect(0, 0, W, H, WHITE));
    },
  };
}
