// src/sky.js
// The hour and the weather outside, for Stockport (53.41 N, 2.16 W). The sun's position comes from
// the date and time (a short solar formula, good to a degree or so); the weather from Open-Meteo
// (no key; only the town's coordinates are sent), with a clear sky if it cannot be reached.
// Out come the tints for the baked sky and sun layers, and what the view outside needs.
//   ?hour=<0..24>   pretend it is this hour today (UK time)      ?weather=clear|cloud|rain|snow
const LAT = 53.41, LON = -2.16;
const q = new URLSearchParams(location.search);
const rad = Math.PI / 180;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

// the sun's elevation and azimuth (degrees; azimuth from north, clockwise) at a time
export function sunAt(date) {
  const d = (date.getTime() / 864e5) + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * rad, L = (280.459 + 0.98564736 * d) * rad;
  const lam = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = ((gmst * 15 + LON) * rad - ra);
  const el = Math.asin(Math.sin(LAT * rad) * Math.sin(dec) + Math.cos(LAT * rad) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(LAT * rad) - Math.sin(LAT * rad) * Math.cos(ha));
  return { el: el / rad, az: ((az / rad) + 360) % 360 };
}
// the UK clock (for the calendar and the panels)
export function ukTime(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date).map((x) => [x.type, x.value]));
  return { h: +p.hour, m: +p.minute };
}

export function createSky() {
  const st = { cloud: 0.35, rain: 0, snow: 0, code: null, temp: null, fetched: false, label: 'Clear' };
  const force = q.get('weather');
  if (force) Object.assign(st, { clear: { cloud: 0.05, label: 'Clear' }, cloud: { cloud: 0.9, label: 'Overcast' }, rain: { cloud: 0.95, rain: 1, label: 'Rain' }, snow: { cloud: 0.9, snow: 1, label: 'Snow' } }[force] || {});
  else {
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=weather_code,cloud_cover,precipitation,temperature_2m&timezone=Europe%2FLondon`)
      .then((r) => r.json()).then((j) => {
        const c = j.current || {}, w = c.weather_code ?? 0;
        st.code = w; st.temp = c.temperature_2m; st.fetched = true;
        st.cloud = (c.cloud_cover ?? 30) / 100;
        st.snow = [71, 73, 75, 77, 85, 86].includes(w) ? 1 : 0;
        st.rain = !st.snow && ((w >= 51 && w <= 67) || (w >= 80 && w <= 82) || w >= 95) ? Math.min(1, 0.5 + (c.precipitation || 0) * 0.5) : 0;
        st.label = w === 0 ? 'Clear' : w <= 2 ? 'Partly cloudy' : w === 3 ? 'Overcast' : w <= 48 ? 'Fog' : st.snow ? 'Snow' : st.rain ? (w >= 95 ? 'Thunder' : 'Rain') : 'Cloudy';
      }).catch(() => { /* stay clear */ });
  }
  // a date to use: now, or today at ?hour
  function when() {
    const now = new Date();
    if (!q.has('hour')) return now;
    const h = parseFloat(q.get('hour')), { h: uh, m: um } = ukTime(now);
    return new Date(now.getTime() + ((h - (uh + um / 60)) * 3600e3));
  }
  function state() {
    const date = when(), sun = sunAt(date), el = sun.el;
    const day = smooth(-6, 6, el);                   // civil twilight to daylight
    const golden = smooth(-4, 2, el) * (1 - smooth(4, 16, el));
    const cl = st.cloud;
    // the sky through the window, as a tint on the baked neutral sky
    const night = [0.02, 0.028, 0.06], dusk = [0.55, 0.36, 0.42], noon = [0.62, 0.74, 0.95], grey = [0.6, 0.62, 0.66];
    let sky = mix3(night, noon, day);
    sky = mix3(sky, dusk, golden * 0.7);
    sky = mix3(sky, grey.map((x) => x * (0.15 + 0.85 * day)), cl * 0.75);
    sky = sky.map((x) => x * (1 - 0.35 * cl * day) * (st.rain ? 0.75 : 1) * 1.35);
    // the sun's patch comes in only when the sun is up, low enough to reach in, and not hidden;
    // the bake's sun comes from the south-west: fade it as the real sun swings away from that
    const facing = Math.max(0, Math.cos((sun.az - 215) * rad));
    const sunK = smooth(0, 4, el) * (1 - smooth(30, 45, el)) * Math.pow(1 - cl, 1.6) * (0.35 + 0.65 * facing) * (st.rain ? 0.2 : 1);
    const sunCol = mix3([1.0, 0.55, 0.28], [1.0, 0.92, 0.82], smooth(4, 25, el)).map((x) => x * sunK);
    // the sun's direction in room space: the window (back wall, -z) faces south
    const az = (sun.az - 180) * rad, e = Math.max(el, -10) * rad;
    const dir = [Math.sin(az) * Math.cos(e), Math.sin(e), -Math.cos(az) * Math.cos(e)];
    const month = date.getMonth();
    return {
      date, el, az: sun.az, day, golden, cloud: cl, rain: st.rain, snow: st.snow, label: st.label, temp: st.temp, fetched: st.fetched, forced: !!force,
      skyC: sky, sunC: sunCol, sunDir: dir,
      // winter frost and snow on the glass in December to February; a hint of it on cold nights
      frost: (month === 11 || month <= 1 ? 0.55 : 0) * (st.temp == null ? 1 : st.temp < 3 ? 1 : 0.35) + 0.4 * st.snow,
      season: month,
      exposure: 1.25 + (1 - day) * 0.2,
    };
  }
  return { state, st };
}
