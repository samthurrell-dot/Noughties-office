// src/trains.js
// Trains on the viaduct outside the window. With a live feed (data/trains.json says where; see
// netlify/functions/trains.mjs) a train crosses when a real one is due over Stockport Viaduct.
// Without one it runs a made-up timetable, about as busy as the real line, and the window's panel
// says so. ?train=1 sends one across straight away.
const q = new URLSearchParams(location.search);
const D = 380, SPEED = 17, EDGE = 330;      // metres: how far off, how fast (about 40 mph), where they come in and out of sight
const LIVERY = { northern: 0, avanti: 1, crosscountry: 2 };
const liveryOf = (op) => { const k = Object.keys(LIVERY).find((n) => (op || '').toLowerCase().replace(/\s/g, '').includes(n)); return k ? LIVERY[k] : 3; };
const ukHour = (d) => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' }).format(d);

// the made-up timetable: the same for everyone in any given few minutes, none in the small hours
function madeUp(from, to) {
  const out = [], SLOT = 150e3;
  for (let k = Math.floor(from / SLOT); k * SLOT < to; k++) {
    const h = (n) => { const x = Math.sin(k * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
    const at = k * SLOT + h(1) * SLOT * 0.8, hour = ukHour(new Date(at));
    if (at < from || at > to || h(2) > (hour < 5 ? 0 : hour < 6 || hour >= 23 ? 0.25 : hour >= 20 ? 0.5 : 0.75)) continue;
    const r = h(3), op = r < 0.5 ? 'Northern' : r < 0.75 ? 'Avanti West Coast' : r < 0.88 ? 'CrossCountry' : 'TransPennine Express';
    out.push({ at, dir: h(4) < 0.5 ? 1 : -1, operator: op, cars: op === 'Northern' ? 3 : op === 'Avanti West Coast' ? 9 : 5 });
  }
  return out;
}

export function createTrains({ onTrain = () => {} } = {}) {
  let live = null, list = [], listAt = 0, clock0 = 0;
  const heard = new Set();
  async function refresh() {
    try {
      const cfg = live === null ? await (await fetch('data/trains.json')).json() : { url: live };
      live = cfg.url || '';
      if (!live) return;
      const r = await (await fetch(live)).json();
      if (Array.isArray(r.trains)) { list = r.trains.map((x) => ({ ...x, at: Date.parse(x.at) })); listAt = Date.now(); }
    } catch (e) { /* no feed just now: the made-up timetable fills in */ }
  }
  refresh(); setInterval(() => { if (live) refresh(); }, 60e3);
  const isLive = () => !!live && Date.now() - listAt < 5 * 60e3;
  const test = q.get('train');
  const near = (now) => (isLive() ? list.filter((t) => Math.abs(t.at - now) < 2 * 60e3) : madeUp(now - 120e3, now + 120e3));
  return {
    get live() { return isLive(); },
    next(now = Date.now()) { return (isLive() ? list : madeUp(now, now + 40 * 60e3)).filter((t) => t.at > now).sort((a, b) => a.at - b.at).slice(0, 3); },
    // where the trains are now, for the shader: one for each track
    uniforms(t) {
      const now = Date.now(), u = { uTrainA: [0, 0, 0, 0], uTrainB: [0, 0, 0, 0] };
      if (!clock0) clock0 = now - t * 1000;
      const all = near(now);
      if (test) all.push({ at: clock0 + 6000 + (+test - 1) * 1000, dir: 1, operator: 'Avanti West Coast', cars: 9 });
      for (const tr of all) {
        const len = (tr.cars || 4) * 23.5, s = (test ? t * 1000 + clock0 - tr.at : now - tr.at) / 1000 * SPEED;   // metres past the middle
        if (Math.abs(s) > EDGE + len) continue;
        // towards Manchester (dir 1) is to the right on the near track, away to the left on the far one
        u[tr.dir > 0 ? 'uTrainA' : 'uTrainB'] = [s * tr.dir, len, tr.dir, liveryOf(tr.operator)];
        const id = Math.round(tr.at / 1000); if (!heard.has(id)) { heard.add(id); onTrain(tr, (len + EDGE * 2) / SPEED); }
      }
      return u;
    },
  };
}
void D;
