// src/pixel/last-train-home.js
// "Last Train Home" as a pixel animation: a night train crossing the city, through a tunnel, over a
// bridge by the sea with fireworks, into sunrise for the key change, and into a small station.
// Everything is drawn in code; the scene reacts to what the drum pad is playing.
import { W, H, PAL, rng } from './pixel.js';

export function create() {
  const r = rng(11);
  let zone = 'city', dawn = 0, speed = 1, stopAt = null, t = 0;
  let bounce = 0, spark = 0, flash = 0;
  const stars = Array.from({ length: 46 }, () => ({ x: r() * W, y: r() * 50, b: r() < 0.3 ? 1 : 0, tw: 0 }));
  // the far city: buildings across a strip twice the screen wide, windows lit at random
  const city = []; let cx = 0;
  while (cx < W * 2) { const w = 8 + (r() * 14 | 0), h = 14 + (r() * 34 | 0); city.push({ x: cx, w, h, win: Array.from({ length: 40 }, () => r() < 0.45), hue: r() < 0.2 ? 'pale' : 'amber' }); cx += w + (r() * 3 | 0); }
  const poles = [], fireworks = [], lights = [];
  let scroll = 0, far = 0, ties = 0;
  const train = { x: 52, y: 70, cars: 3 };

  function setZone(section) {
    const z = { Intro: 'city', Verse: 'city', 'Pre-chorus': 'tunnel', Chorus: 'sea', Solo: 'speed', 'Key change': 'sea', End: 'station' }[section];
    if (z && z !== zone) { zone = z; if (z === 'station') stopAt = t; }
    if (section === 'Key change' || section === 'End') dawn = Math.max(dawn, 0.01);
  }
  function burst(x, y, col) { for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2 + r() * 0.2, s = 18 + r() * 18; fireworks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, col }); } }

  return {
    title: 'Last Train Home',
    song: 'Last Train Home',
    onStep(ev) {
      setZone(ev.section);
      if (ev.kick) { bounce = 1; if (zone !== 'tunnel' && zone !== 'station') poles.push({ x: W + 4 }); }
      if (ev.snare) { spark = 1; for (let i = 0; i < 3; i++) { const b = city[r() * city.length | 0]; b.win[r() * b.win.length | 0] ^= true; } }
      if (ev.hat) { const s = stars[r() * stars.length | 0]; s.tw = 1; }
      if (ev.crash) { flash = 0.6; if (zone === 'sea' || zone === 'speed') burst(20 + r() * (W - 40), 14 + r() * 26, [PAL.pink, PAL.gold, PAL.teal, PAL.orange][r() * 4 | 0]); }
      if (zone === 'sea' && ev.snare && ev.k % 8 === 4 && r() < 0.5) burst(20 + r() * (W - 40), 12 + r() * 24, ev.chord && ev.chord[0] % 2 ? PAL.gold : PAL.pink);
      if (zone === 'tunnel' && ev.k % 2 === 0) lights.push({ x: W + 2 });
      if (ev.lead != null && zone === 'speed') lights.push({ x: W + 2, y: 20 + (90 - ev.lead) % 40 });
    },
    draw(P, dt) {
      t += dt;
      if (dawn > 0) dawn = Math.min(1, dawn + dt * 0.14);
      const target = zone === 'speed' ? 2.2 : zone === 'station' ? Math.max(0, 1 - (t - stopAt) / 2.5) : 1.3;
      speed += (target - speed) * Math.min(1, dt * 2);
      scroll += speed * 90 * dt; far += speed * 9 * dt; ties = scroll % 6;
      bounce = Math.max(0, bounce - dt * 8); spark = Math.max(0, spark - dt * 6); flash = Math.max(0, flash - dt * 3);
      const tunnel = zone === 'tunnel';

      // sky: night to dawn, in dithered bands
      const bands = dawn < 0.5 ? [PAL.ink, PAL.night, PAL.deep, PAL.dusk] : [PAL.dusk, PAL.blue, PAL.pink, PAL.orange];
      const mix = dawn < 0.5 ? dawn * 2 : (dawn - 0.5) * 2;
      for (let i = 0; i < 4; i++) P.dither(0, i * 16, W, 16, bands[i], bands[Math.min(3, i + 1)], dawn < 0.5 ? 0.15 + mix * 0.5 : mix * 0.6);
      P.rect(0, 64, W, H - 64, PAL.ink);
      if (!tunnel) {
        for (const s of stars) { if (dawn > 0.6) break; s.tw = Math.max(0, s.tw - dt * 3); P.px(s.x, s.y, s.tw > 0.2 ? PAL.white : s.b ? PAL.pale : PAL.grey); }
        // the moon goes down as the sun comes up
        if (dawn < 0.9) P.circle(156, 16 + dawn * 50, 6, dawn < 0.5 ? PAL.pale : PAL.gold);
        if (dawn > 0.3) P.circle(30, 64 - (dawn - 0.3) * 40, 8, PAL.gold);
        // far city
        for (const b of city) {
          const x = ((b.x - far) % (W * 2) + W * 2) % (W * 2) - 20;
          if (x > W || x + b.w < 0) continue;
          const top = 64 - b.h;
          P.rect(x, top, b.w, b.h, dawn > 0.6 ? PAL.dusk : PAL.dark);
          let n = 0;
          for (let wy = top + 3; wy < 60; wy += 4) for (let wx = x + 2; wx < x + b.w - 2; wx += 3) { if (b.win[n++ % b.win.length] && dawn < 0.8) P.rect(wx, wy, 1, 2, PAL[b.hue]); }
        }
      }
      if (zone === 'sea' || (zone === 'speed' && dawn === 0) || zone === 'station' && dawn > 0) {
        // water below the line, with the moon's (or the sun's) light broken on it
        P.dither(0, 76, W, H - 76, PAL.night, PAL.deep, 0.35 + dawn * 0.3);
        for (let i = 0; i < 14; i++) { const y = 80 + i * 2, w = 10 - i % 4 * 2 + Math.sin(t * 3 + i) * 2; P.rect((dawn > 0.3 ? 30 : 156) - w / 2 + Math.sin(t * 2 + i * 1.7) * 2, y, w, 1, dawn > 0.3 ? PAL.gold : PAL.pale); }
        // the bridge: a truss along the track
        for (let x = -(scroll % 24); x < W; x += 24) { P.line(x, 66, x + 12, 56, PAL.grey); P.line(x + 12, 56, x + 24, 66, PAL.grey); }
        P.rect(0, 55, W, 1, PAL.grey);
      }
      if (tunnel) {
        P.rect(0, 0, W, H, PAL.ink);
        P.rect(0, 44, W, 2, PAL.dark);
        for (const l of lights) { l.x -= speed * 160 * dt; P.rect(l.x, 46, 6, 1, PAL.amber); P.rect(l.x + 1, 47, 4, 1, PAL.orange); }
      }
      // fireworks
      for (const f of fireworks) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 22 * dt; f.life -= dt * 0.8; if (f.life > 0) P.px(f.x, f.y, f.life > 0.4 ? f.col : PAL.grey); }
      for (let i = fireworks.length - 1; i >= 0; i--) if (fireworks[i].life <= 0) fireworks.splice(i, 1);
      // speed: streaks of light (the solo)
      if (zone === 'speed') for (const l of lights) { l.x -= 300 * dt; P.rect(l.x, l.y ?? 30, 14, 1, PAL.pale); }
      for (let i = lights.length - 1; i >= 0; i--) if (lights[i].x < -20) lights.splice(i, 1);

      // the track
      P.rect(0, 78, W, 2, PAL.stone);
      for (let x = -ties; x < W; x += 6) P.rect(x, 80, 3, 2, PAL.dark);
      if (zone === 'station') {   // the platform slides in and stops
        const px = W - Math.min(W - 10, (t - stopAt) * 70);
        P.rect(px, 74, W, 4, PAL.stone); P.rect(px, 74, W, 1, PAL.pale);
        P.rect(px + 30, 46, 2, 28, PAL.grey); P.rect(px + 20, 44, 22, 3, PAL.grey); P.rect(px + 22, 45, 18, 1, PAL.gold);
      }
      // the train: three cars, warm windows, people inside, a pantograph that sparks on the snare
      const by = train.y - (bounce > 0.5 ? 1 : 0);
      for (let c = 0; c < train.cars; c++) {
        const x = train.x + c * 30;
        P.rect(x, by - 14, 28, 14, c === 0 ? PAL.red : PAL.pale); P.rect(x, by - 3, 28, 2, PAL.dark); P.rect(x, by - 14, 28, 1, PAL.white);
        for (let w = 0; w < 4; w++) { const wx = x + 3 + w * 6; P.rect(wx, by - 11, 4, 4, tunnel || dawn < 0.6 ? PAL.gold : PAL.sky); if ((c * 4 + w) % 3 !== 1) P.rect(wx + 1, by - 9, 2, 2, PAL.dark); }
        const wh = (scroll / 3 | 0) % 2;
        for (const wx of [x + 5, x + 21]) { P.rect(wx, by - 1, 4, 3, PAL.ink); P.px(wx + 1 + wh, by, PAL.grey); }
        if (c < train.cars - 1) P.rect(x + 28, by - 8, 2, 5, PAL.dark);
      }
      P.rect(train.x - 3, by - 8, 3, 6, PAL.red); P.rect(train.x - 4, by - 6, 1, 2, PAL.gold);   // the cab's nose and headlight
      if (!tunnel || true) { P.ctx.globalAlpha = 0.18; P.rect(0, by - 8, train.x - 4, 5, PAL.gold); P.ctx.globalAlpha = 1; }
      P.line(train.x + 40, by - 14, train.x + 46, by - 19, PAL.grey); P.line(train.x + 46, by - 19, train.x + 52, by - 19, PAL.grey);
      if (spark > 0.3) { P.px(train.x + 49, by - 20, PAL.white); P.px(train.x + 48 + (t * 40 | 0) % 3, by - 21, PAL.pale); }
      if (!tunnel) P.rect(0, by - 20, W, 1, PAL.dark);   // the overhead wire
      // telegraph poles, close and fast
      for (const p of poles) { p.x -= speed * 150 * dt; P.rect(p.x, 30, 2, 52, PAL.ink); P.rect(p.x - 4, 32, 10, 1, PAL.ink); }
      for (let i = poles.length - 1; i >= 0; i--) if (poles[i].x < -10) poles.splice(i, 1);
      if (flash > 0) { P.ctx.globalAlpha = flash * 0.35; P.rect(0, 0, W, H, PAL.white); P.ctx.globalAlpha = 1; }
    },
  };
}
