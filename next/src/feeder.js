// src/feeder.js
// The window feeder: which birds come, when, and for how long. Visitors are drawn from the birds
// most often recorded round Stockport that come to feeders (data/snapshot: birds.feeder), the
// commoner ones more often. Only in daylight; more often with seed out, which they slowly eat.
// Each bird is a little painted silhouette in the outside shader: back, breast, cap, size, tail.
const lin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
// back (a: 1 for a yellow wing bar, -1 for an orange beak), breast (a: tail length), cap (a: size)
const SPECIES = {
  'Robin': ['#6b5434', '#d0582a', '#6b5434', 1.0, 0.026, 0],
  'Blue tit': ['#7d8f4a', '#e8d23a', '#2f62c4', 0.85, 0.026, 0],
  'Great tit': ['#62773c', '#e3cf38', '#141414', 1.0, 0.03, 0],
  'Goldfinch': ['#8a7458', '#d9c8aa', '#c41818', 0.9, 0.024, 1],
  'Long-tailed tit': ['#4a3c3c', '#ecd8d8', '#f0eeee', 0.75, 0.065, 0],
  'Dunnock': ['#6a5440', '#7a7a80', '#6e6e76', 0.95, 0.028, 0],
  'House sparrow': ['#7a5a3a', '#9a9a96', '#808084', 1.0, 0.028, 0],
  'Coal tit': ['#6a6e76', '#cfb898', '#151515', 0.8, 0.022, 0],
  'Nuthatch': ['#6a7c96', '#d8955a', '#6a7c96', 1.0, 0.014, 0],
  'Bullfinch': ['#7a7e86', '#e06a64', '#121212', 1.05, 0.028, 0],
  'Greenfinch': ['#6a7e38', '#95a848', '#6a7e38', 1.0, 0.026, 1],
  'Chaffinch': ['#7a5e44', '#c88a70', '#6a7a96', 1.0, 0.03, 0],
  'Blackbird': ['#141414', '#161616', '#141414', 1.45, 0.05, -1],
  'Wren': ['#7a5634', '#9a7650', '#7a5634', 0.72, 0.022, 0],
  'Great spotted woodpecker': ['#1a1a1a', '#e8e4de', '#1a1a1a', 1.35, 0.035, 0],
};
const SLOTS = [1.7, 1.79, 1.87];

export function createFeeder(snap) {
  const list = (snap.birds.feeder || []).filter((n) => SPECIES[n]);
  const rank = (n) => { const i = snap.birds.top.findIndex((b) => b.name === n); return i < 0 ? 40 : i; };
  const weights = list.map((n) => 1 / (3 + rank(n)));
  const total = weights.reduce((a, b) => a + b, 0);
  const pick = () => { let r = Math.random() * total; for (let i = 0; i < list.length; i++) { r -= weights[i]; if (r <= 0) return list[i]; } return list[0]; };
  let seed = 0;
  try { const s = JSON.parse(localStorage.getItem('room.seed') || 'null'); if (s) seed = Math.max(0, 1 - (Date.now() - s) / (6 * 3600e3)); } catch (e) { /* none */ }
  const slots = SLOTS.map((x) => ({ x, name: null, pres: 0, target: 0, until: 0, face: 1, next: 2 + Math.random() * 6 }));
  addEventListener('room:seed', () => { seed = 1; try { localStorage.setItem('room.seed', JSON.stringify(Date.now())); } catch (e) { /* private */ } });
  let clock = 0;
  return {
    get seed() { return seed; },
    visitors: () => slots.filter((s) => s.name && s.target > 0).map((s) => s.name),
    step(dt, day) {
      clock += dt;
      seed = Math.max(0, seed - dt * slots.filter((s) => s.pres > 0.9).length / (6 * 3600));
      for (const s of slots) {
        s.pres += Math.sign(s.target - s.pres) * Math.min(Math.abs(s.target - s.pres), dt / 0.7);
        if (s.name && s.target > 0 && clock > s.until) s.target = 0;
        if (s.name && s.target === 0 && s.pres <= 0) s.name = null;
        if (!s.name && clock > s.next) {
          const rate = day < 0.35 ? 0 : seed > 0.02 ? 0.65 : 0.12;
          s.next = clock + 3 + Math.random() * 8;
          if (Math.random() < rate) {
            s.name = pick(); s.target = 1; s.pres = 0; s.face = Math.random() < 0.5 ? -1 : 1;
            s.until = clock + 4 + Math.random() * (seed > 0.02 ? 14 : 5);
          }
        }
      }
    },
    uniforms() {
      const u = {};
      slots.forEach((s, i) => {
        const sp = SPECIES[s.name] || SPECIES.Robin;
        u['uB' + i] = [s.x, 1.166, s.name ? s.pres : 0, s.face];   // standing on the lip
        u['uB' + i + 'b'] = [...lin(sp[0]), sp[5]];
        u['uB' + i + 'c'] = [...lin(sp[1]), sp[4]];
        u['uB' + i + 'h'] = [...lin(sp[2]), sp[3]];
      });
      u.uSeed = seed;
      return u;
    },
  };
}
