// src/panels.js
// What opens when you go up to a thing: a panel at the side, dressed like the thing itself (a
// ledger, a bar menu, a newspaper, a plant label...), filled from the snapshot. Also where each
// thing is looked at from (VIEWS), what it is called on hover, and the list of everything (M).
import { WORKS, ARCADE_SCREEN } from './room.js';
import { COLOURS, display, clueOf, enumOf } from './vendor/wada-game.js';
import { LAVA_COLOURS, mixLight } from './lava.js';
import { ukTime } from './sky.js';
import { mountDrums } from './os/drums.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const link = (href, text) => (href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>` : '');

// where each thing is seen from: eye, a point to look at, a field of view
const V = (eye, at, fov = 50, panel = 400) => ({ eye, at, fov, panel });
const VIEWS = {
  desk: V([-0.3, 1.38, -0.7], [-0.35, 0.95, -1.8], 52),
  ledger: V([-0.78, 1.15, -1.12], [-0.95, 0.74, -1.56], 46),
  calendar: V([-0.66, 1.02, -1.33], [-1.13, 0.79, -1.52], 40),
  paper: V([0.28, 1.12, -1.2], [0.31, 0.75, -1.6], 44),
  laptop: V([0.14, 1.12, -1.15], [0.36, 0.9, -1.62], 44),
  drums: V([-0.72, 1.2, -1.32], [-0.98, 0.76, -1.86], 46, 660),
  shelf: V([-1.55, 1.45, -0.95], [-1.82, 1.42, -2.1], 50),
  'work:13': V([-0.35, 1.72, -0.95], [-0.35, 1.84, -2.2], 44),
  window: V([1.45, 1.45, -0.95], [1.5, 1.35, -2.4], 56),
  sill: V([1.45, 1.25, -1.3], [1.45, 0.92, -2.15], 50),
  ideas: V([0.6, 1.6, -1.2], [0.6, 1.6, -2.2], 44),
  frames: V([-1.2, 1.55, -1.25], [-2.4, 1.52, -1.25], 52),
  books: V([-1.15, 1.35, 0.55], [-2.4, 1.05, 0.55], 54),
  bar: V([-1.2, 1.45, 1.82], [-2.4, 1.05, 1.82], 52),
  pinboard: V([-1.55, 1.5, 1.4], [-1.55, 1.5, 2.6], 52),
  sheet: V([-0.95, 1.5, 1.1], [-1.32, 0.55, 2.18], 52),
  plaque: V([-0.62, 1.52, 2.05], [-0.62, 1.48, 2.6], 40),
  door: V([0.2, 1.6, 1.45], [0.2, 1.15, 2.6], 60),
  guestbook: V([1.15, 1.45, 1.8], [1.15, 0.85, 2.42], 48),
  counter: V([1.15, 1.6, 2.1], [1.15, 1.6, 2.6], 36),
  arcade: V([1.3, 1.5, 1.45], ARCADE_SCREEN.c, 50),
  lava: V([1.6, 1.15, 1.05], [2.2, 0.84, 1.3], 44),
  games: V([1.4, 1.2, 0.62], [2.4, 0.68, 0.62], 50),
  map: V([1.2, 1.5, 0.8], [2.4, 1.45, 0.8], 56),
  chips: V([1.25, 1.6, -0.58], [2.4, 1.58, -0.58], 54),
  art: V([1.25, 1.35, -0.58], [2.4, 0.7, -0.58], 54),
};
const GROUP = { work: 'shelf', book: 'books', bottle: 'bar', game: 'games', plant: 'sill', card: 'pinboard' };
// the panel covers the right of the screen, so step back a little and slide right of the thing,
// which puts it in the free space on the left while keeping it nearly face-on
export function viewFor(id, withPanel = true) {
  const v = VIEWS[id] || VIEWS[GROUP[id.split(':')[0]]];
  if (!v || !withPanel) return v || null;
  const d = v.at.map((x, i) => x - v.eye[i]), l = Math.hypot(...d), f = d.map((x) => x / l);
  const right = [-f[2], 0, f[0]], rl = Math.hypot(...right) || 1;
  const back = 0.18, eye = v.eye.map((x, i) => x - f[i] * l * back);
  const half = Math.tan((v.fov * Math.PI) / 360) * l * (1 + back) * (innerWidth / innerHeight);
  const share = Math.min(0.62, (v.panel + 36) / innerWidth);
  const side = right.map((x) => (x / rl) * half * share);
  return { eye: eye.map((x, i) => x + side[i] * 0.8), at: v.at.map((x, i) => x + side[i]), fov: v.fov };
}

// names on hover and in the list
export const OBJECTS = {
  desk: 'The desk', monitor: 'Use the computer', laptop: 'The laptop', drums: 'The drum machine', ledger: 'The build ledger', calendar: 'The desk calendar', paper: 'The Daily Wada',
  shelf: 'Fable test builds', window: 'The window', sill: 'The window sill', ideas: 'The idea board', frames: 'Two empty frames', books: 'The bookcase', bar: 'The bar',
  pinboard: 'Postcards of shipped builds', sheet: 'Under the dust sheet', plaque: 'The plaque', door: 'The door to other rooms', guestbook: 'The guestbook', counter: 'The visitor counter',
  arcade: 'The arcade cabinet', lava: 'The lava lamp', games: 'The games shelf', map: 'The map', chips: 'Today\'s Wada colours', art: 'The plan chest of art supplies',
  switch: 'The light switch', lamp: 'The floor lamp',
};
export function titleFor(id, index, light) {
  if (id === 'switch' || id === 'lamp') return light && light.lampTarget > 0.5 ? 'Turn the lights off' : 'Turn the lights on';
  const [k, n] = id.split(':');
  if (k === 'work') { const w = WORKS.find((x) => x.id === n); return w ? w.title : 'A build'; }
  if (index[id]) return index[id].name;
  return OBJECTS[id] || null;
}

// ---- a few helpers for the panels
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// the months a phrase like "June–September" or "Late spring–summer" covers (0..11), or []
function monthsOf(s) {
  if (!s) return [];
  const t = s.toLowerCase().replace(/early|late|mid|–|-/g, (m) => (m === '–' || m === '-' ? ' to ' : ''));
  const season = { spring: [2, 4], summer: [5, 7], autumn: [8, 10], winter: [11, 1] };
  const found = [];
  t.replace(/[a-z]+/g, (w) => { const m = MONTHS.indexOf(w.slice(0, 3)); if (m >= 0 && w.length >= 3 && !['mar'].includes(w) | true) found.push(season[w] ? null : m); if (season[w]) found.push(...season[w]); return w; });
  const ms = found.filter((x) => x !== null && x >= 0);
  if (!ms.length) return [];
  if (/through|to/.test(t) && ms.length >= 2) { const out = []; for (let m = ms[0]; ; m = (m + 1) % 12) { out.push(m); if (m === ms[ms.length - 1] || out.length > 12) break; } return out; }
  return ms;
}
// hex to CIE Lab (D65), for the nearest Wada colour
function lab(hex) {
  const c = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  const X = (c[0] * 0.4124 + c[1] * 0.3576 + c[2] * 0.1805) / 0.95047, Y = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, Z = (c[0] * 0.0193 + c[1] * 0.1192 + c[2] * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
function nearestWada(hex) {
  const a = lab(hex); let best = 0, bd = 1e9;
  COLOURS.forEach(([, , L], i) => { const d = (a[0] - L[0]) ** 2 + (a[1] - L[1]) ** 2 + (a[2] - L[2]) ** 2; if (d < bd) { bd = d; best = i; } });
  return { c: COLOURS[best], dE: Math.sqrt(bd) };
}
function hueOf(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, l: (mx + mn) / 2 };
}

export function createPanels({ snap, index, snapshots, snapDate, sound, lava, sky, feeder, trains, visits, onClose, enterOS, drums, toggleSound }) {
  const el = document.getElementById('panel'), listEl = document.getElementById('list');
  let openId = null, pickCb = () => {}, cleanup = null;
  function show(cls, html, after) {
    if (cleanup) { cleanup(); cleanup = null; }
    el.className = 'panel ' + cls;
    el.innerHTML = `<button class="x" aria-label="Step back">Step back <kbd>Esc</kbd></button>${html}`;
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('in'));
    el.querySelector('.x').addEventListener('click', () => close());
    el.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => pickCb(b.dataset.go)));
    if (after) { const c = after(el); if (typeof c === 'function') cleanup = c; }
    sound.play('card');
  }
  function close(quiet = false) {
    if (!openId && el.hidden) { if (!quiet) onClose(); return; }
    openId = null;
    if (cleanup) { cleanup(); cleanup = null; }
    el.classList.remove('in');
    setTimeout(() => { if (!openId) el.hidden = true; }, 220);
    if (!quiet) { sound.play('close'); onClose(); }
  }
  const builds = snap.builds;
  const statusStamp = (s) => `<span class="stamp s-${esc(s).replace(/\s/g, '')}">${esc(s)}</span>`;

  const P = {
    desk() {
      return ['desk', `<h2>The desk</h2><p>The computer runs Studio OS. Click the screen to sit down and use it.</p><button class="act" id="useos">Use the computer</button>
        <p class="small">On the desk: <button class="lk" data-go="ledger">the build ledger</button>, <button class="lk" data-go="calendar">the calendar</button>, <button class="lk" data-go="paper">today's paper</button>, <button class="lk" data-go="laptop">the laptop</button> and <button class="lk" data-go="drums">the drum machine</button>.</p>`,
      (e) => e.querySelector('#useos').addEventListener('click', enterOS)];
    },
    laptop() { return ['card', `<h2>The laptop</h2><p>A session in a sound editor, the play head creeping along. Each build's sounds start here: paper, clicks, a music box, never a drone.</p><p>When the <button class="lk" data-go="drums">drum machine</button> plays, the laptop shows its pattern.</p>`]; },
    drums() {
      return ['drumpanel', `<h2>The drum machine</h2><p class="small">The same drum pad as on the computer: what you make here is there too. It also has <a href="drumpad.html" target="_blank" rel="noopener">a page of its own</a>, with the song library (works on a phone).</p><div class="drumhost"></div>`, (box) => {
        const host = box.querySelector('.drumhost');
        const v = mountDrums(host, drums, sound, { name: 'room', toggleSound, active: () => openId === 'drums' });
        return () => v.onClose();
      }];
    },
    ledger() {
      // one page per week, newest first
      const weeks = [...new Set(builds.map((b) => b.week))].sort().reverse();
      let page = 0;
      const render = (e) => {
        const wk = weeks[page], d = new Date(wk + 'T12:00:00');
        const list = builds.filter((b) => b.week === wk);
        e.querySelector('.pages').innerHTML = `<div class="wk">Week of ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</div>` +
          list.map((b) => `<div class="entry"><div class="nm">${b.n}. ${esc(b.name)} ${statusStamp(b.status)}</div><div class="sm">${esc(b.summary)}</div>
          <div class="meta">${esc(b.kind || '')}${b.models.length ? ' · ' + esc(b.models.join(', ')) : ''} ${link(b.link, 'Open')}</div></div>`).join('');
        e.querySelector('.pg').textContent = `Page ${page + 1} of ${weeks.length}`;
      };
      return ['ledger', `<h2>The build ledger</h2><p class="small">One page for each week: everything made, shipped, started or dreamt up.</p><div class="pages"></div>
        <div class="turn"><button class="act prev">← Older</button><span class="pg"></span><button class="act next">Newer →</button></div>`, (e) => {
        e.querySelector('.prev').addEventListener('click', () => { if (page < weeks.length - 1) { page++; render(e); sound.play('page'); } });
        e.querySelector('.next').addEventListener('click', () => { if (page > 0) { page--; render(e); sound.play('page'); } });
        render(e);
      }];
    },
    calendar() {
      const now = new Date(), fri = new Date(now); fri.setDate(now.getDate() + ((5 - now.getDay() + 7) % 7));
      const doing = builds.filter((b) => b.status === 'In progress').slice(-5).reverse();
      return ['calendar', `<div class="cal-top">${now.toLocaleDateString('en-GB', { month: 'long' })}</div><div class="cal-day">${now.getDate()}</div><div class="cal-wd">${now.toLocaleDateString('en-GB', { weekday: 'long' })}</div>
        <h3>Build check-in</h3><p>Every Friday. The next one is ${fri.toDateString() === now.toDateString() ? '<b>today</b>' : fri.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.</p>
        <h3>On the go</h3><ul>${doing.map((b) => `<li>${esc(b.name)}</li>`).join('')}</ul>
        <h3>Next up</h3><p>${esc(snap.next.name)}: ${esc(snap.next.note)}</p>`];
    },
    paper() {
      const w = index.wada;
      return ['paper', `<div class="mast">The Daily Wada</div><div class="dateline">No. ${w.day} · ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        <p class="small">Today's ten colours from Sanzo Wada's <i>Dictionary of Color Combinations</i>, each with its cryptic clue. Tap a colour to see its name.</p>
        <ol class="clues">${w.colours.map(([nm, hex], i) => { const ci = COLOURS.findIndex((c) => c[0] === nm); const [clue] = clueOf(ci); return `<li><button class="sw" style="background:${hex}" aria-label="Show the answer"></button><span class="cl">${esc(clue)} <span class="en">${esc(enumOf(ci))}</span></span><span class="ans" hidden>${esc(display(nm))}</span></li>`; }).join('')}</ol>
        <p>${link('https://wada-quiz.netlify.app/', 'Play today\'s quiz for real')}</p>`, (e) => {
        e.querySelectorAll('.clues li').forEach((li) => li.querySelector('.sw').addEventListener('click', () => { li.querySelector('.ans').hidden = false; sound.play('page'); }));
      }];
    },
    shelf() {
      return ['card', `<h2>Fable test builds</h2><p class="small">One object for each build in the test bed. Most were made by Claude in one long run, then improved in rounds.</p>
        <ul class="works">${WORKS.map((w) => `<li><b>${esc(w.title)}</b> <span class="by">${esc(w.model)}</span><br><span class="small">${esc(w.text)}</span> ${link(w.href, 'Open')}</li>`).join('')}</ul>`];
    },
    work(n) {
      const w = WORKS.find((x) => x.id === n);
      return ['card', `<h2>${esc(w.title)}</h2><p>${esc(w.text)}</p><p class="small">Made with ${esc(w.model)}.</p>${link(w.href, 'Open it')}`];
    },
    window() {
      const S = sky.state(), { h, m } = ukTime(S.date);
      const B = snap.birds, next = trains.next(), hm = (ms) => { const u = ukTime(new Date(ms)); return `${String(u.h).padStart(2, '0')}:${String(u.m).padStart(2, '0')}`; };
      return ['window', `<h2>Out of the window</h2><p class="big">${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} in Stockport · ${esc(S.label)}${S.temp != null ? ', ' + Math.round(S.temp) + '°C' : ''}</p>
        <p class="small">${S.forced ? 'The weather is set in the address.' : S.fetched ? 'The weather is live, from Open-Meteo.' : 'The weather service did not answer, so the sky stays clear.'} The light in the room follows the sun.</p>
        <h3>The viaduct</h3><p>${next.length ? 'Next over: ' + next.map((x) => `<b>${hm(x.at)}</b> ${esc(x.operator)} ${x.dir > 0 ? 'to Manchester' : 'from Manchester'}`).join(' · ') : 'No trains due for a while.'}</p>
        <p class="small">${trains.live ? 'Live from National Rail: times are when each train should cross.' : 'A made-up timetable, about as busy as the real line.'} 27 arches and around eleven million bricks, finished in 1840.</p>
        <h3>The bird feeder</h3><p>${S.day < 0.35 ? 'The birds are roosting: come back in daylight.' : feeder.visitors().length ? 'At the feeder now: <b>' + feeder.visitors().map(esc).join(', ') + '</b>.' : 'Nobody at the feeder just now.'} ${feeder.seed > 0.02 ? 'There is seed out.' : 'The feeder is empty.'}</p>
        <p class="small">Visitors come from the birds most often recorded within about 10 km, 2023 to 2026, the commoner ones more often.</p>
        <button class="act" id="seed">${feeder.seed > 0.02 ? 'Top up the seed' : 'Put seed out'}</button>
        <ol class="birds">${B.top.map((b) => `<li>${esc(b.name)}${b.records ? ` <span class="small">${b.records.toLocaleString('en-GB')}</span>` : ''}</li>`).join('')}</ol><p class="small">${esc(B.source)} (GBIF).</p>`,
      (e) => e.querySelector('#seed').addEventListener('click', () => { window.dispatchEvent(new CustomEvent('room:seed')); sound.play('seed'); e.querySelector('#seed').textContent = 'Seed is out'; })];
    },
    sill() { return P.plant(null); },
    plant(i) {
      const m = new Date().getMonth();
      const now = snap.plants.all.filter((p) => monthsOf(p.bloom).includes(m) || monthsOf(p.harvest).includes(m));
      const p = i !== null && i !== undefined ? index['plant:' + i] : null;
      return ['label', `${p ? `<h2>${esc(p.name)}</h2><dl>${p.type ? `<dt>Type</dt><dd>${esc(p.type)}</dd>` : ''}${p.bloom ? `<dt>Flowers</dt><dd>${esc(p.bloom)}</dd>` : ''}${p.harvest ? `<dt>Harvest</dt><dd>${esc(p.harvest)}</dd>` : ''}${p.light ? `<dt>Likes</dt><dd>${esc(p.light)}</dd>` : ''}</dl>` : '<h2>The window sill</h2><p>Herbs and bedding plants in pots. Each is in the garden plant list too.</p>'}
        <h3>In the garden this month</h3>${now.length ? `<ul>${now.map((x) => `<li>${esc(x.name)}</li>`).join('')}</ul>` : '<p>Nothing in flower or ready to pick: the garden is resting.</p>'}
        <p class="small">${snap.plants.all.length} plants in the garden list.</p>`];
    },
    ideas() { return ['cork', `<h2>The idea board</h2><p class="small">Ideas waiting their turn.</p><ul class="notes">${snap.ideas.map((t, k) => `<li style="--r:${((k * 37) % 7) - 3}deg">${esc(t)}</li>`).join('')}</ul>`]; },
    frames() { return ['card', `<h2>Two empty frames</h2><p>Kept for paintings from the wish list: Rukiye Garip's water paintings. Her work is not copied here; the frames wait for the real thing.</p>`]; },
    books() { return P.book(null); },
    book(i) {
      const b = i !== null && i !== undefined ? index['book:' + i] : null;
      return ['book', `${b ? `<h2>${esc(b.name)}</h2><p>${esc(b.kind)}</p>${link(b.link, 'Open it')}<hr>` : ''}<h3>On the shelves</h3>
        <ul class="spines">${snap.books.map((x, k) => `<li><button class="lk" data-go="book:${k}"><span class="spine" style="background:${esc(x.colour)}"></span>${esc(x.name)}</button> <span class="small">${esc(x.kind)}</span></li>`).join('')}</ul>`];
    },
    bar() { return P.bottle(null); },
    bottle(i) {
      const b = i !== null && i !== undefined ? index['bottle:' + i] : null;
      const groups = {};
      snap.bar.bottles.forEach((x) => (groups[x.type] ||= []).push(x));
      const untried = snap.bar.cocktails.filter((c) => !c.tried);
      return ['bar', `${b ? `<h2>${esc(b.name)}</h2><p>${esc(b.type)}${b.open ? ', open' : ', not yet opened'}.${b.note ? ' ' + esc(b.note) + '.' : ''}</p><hr>` : '<h2>The bar</h2>'}
        <button class="act" id="mix">Mix me something</button><div id="mixed"></div>
        <h3>The menu</h3><ul class="menu">${snap.bar.cocktails.map((c) => `<li class="${c.tried ? 'tried' : ''}">${esc(c.name)} <span class="small">${esc(c.style)} · ${esc(c.difficulty)}</span></li>`).join('')}</ul>
        <p class="small">Ticked: tried so far (${snap.bar.cocktails.filter((c) => c.tried).length} of ${snap.bar.cocktails.length}).</p>
        <h3>On the shelf</h3>${Object.entries(groups).map(([k, v]) => `<p><b>${esc(k)}</b>: ${v.map((x) => esc(x.name)).join(', ')}</p>`).join('')}`, (e) => {
        e.querySelector('#mix').addEventListener('click', () => {
          const c = untried[Math.floor(Math.random() * untried.length)];
          e.querySelector('#mixed').innerHTML = `<p class="big">${esc(c.name)}</p><p class="small">${esc(c.style)}, ${esc(c.difficulty.toLowerCase())}. Not tried yet.</p>`;
          sound.play('clink');
        });
      }];
    },
    pinboard() { return P.card(null); },
    card(i) {
      const b = i !== null && i !== undefined ? index['card:' + i] : null;
      const cards = builds.filter((x) => x.status === 'Shipped' || x.link);
      return ['card', `${b ? `<h2>${esc(b.name)}</h2><p>${esc(b.summary)}</p><p class="small">${esc(b.status)}${b.models.length ? ' · ' + esc(b.models.join(', ')) : ''}</p>${link(b.link, 'Open it')}<hr>` : '<h2>Postcards</h2><p class="small">One for each thing shipped or out in the open.</p>'}
        <ul>${cards.map((x) => `<li><button class="lk" data-go="card:${builds.indexOf(x)}">${esc(x.name)}</button> ${statusStamp(x.status)}</li>`).join('')}</ul>`];
    },
    sheet() { return ['card', `<h2>Under the dust sheet</h2><p>The next build, not ready to show: <b>${esc(snap.next.name)}</b>.</p><p>${esc(snap.next.note)}</p><p class="small">Lift the sheet another day.</p>`]; },
    plaque() {
      return ['plaque', `<h2>This room as it was on ${new Date(snapDate + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</h2><p>${esc(snap.about)}</p>
        <h3>Other times</h3><ul>${snapshots.map((s) => `<li>${s.date === snapDate ? '<b>' : `<a href="?snapshot=${s.date}">`}${new Date(s.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}${s.date === snapDate ? ' (here now)</b>' : '</a>'} <span class="small">${esc(s.note)}</span></li>`).join('')}</ul>`];
    },
    door() {
      const rooms = [['The Fable test bed', 'https://samthurrell-dot.github.io/Fable-test/'], ['Wada you know about colour?', 'https://wada-quiz.netlify.app/'], ['Echoes Among the Stars', 'https://samthurrell-dot.github.io/Echoes-among-stars/'], ['Sam on GitHub', 'https://github.com/samthurrell-dot']];
      return ['card', `<h2>The door</h2><p>Other rooms nearby. Each opens in a new tab.</p><ul class="ring">${rooms.map(([t, h]) => `<li>${link(h, t)}</li>`).join('')}</ul>`];
    },
    guestbook() {
      let notes = []; try { notes = JSON.parse(localStorage.getItem('room.guestbook') || '[]'); } catch (e) { /* none */ }
      const draw = (e) => { e.querySelector('.gb').innerHTML = notes.length ? notes.slice().reverse().map((n) => `<li><span class="small">${esc(n.d)}</span> ${esc(n.t)}</li>`).join('') : '<li class="small">Nobody yet. Be the first.</li>'; };
      return ['ledger', `<h2>The guestbook</h2><p class="small">Notes stay on this computer for now: a shared book needs a small server, which can come later.</p>
        <form id="gbf"><textarea maxlength="240" rows="3" placeholder="Say hello"></textarea><button class="act">Sign</button></form><ul class="gb"></ul>`, (e) => {
        draw(e);
        e.querySelector('#gbf').addEventListener('submit', (ev) => {
          ev.preventDefault(); const t = e.querySelector('textarea').value.trim(); if (!t) return;
          notes.push({ t, d: new Date().toLocaleDateString('en-GB') }); try { localStorage.setItem('room.guestbook', JSON.stringify(notes.slice(-50))); } catch (x) { /* full */ }
          e.querySelector('textarea').value = ''; draw(e); sound.play('page');
        });
      }];
    },
    counter() { return ['plaque', `<h2>${String(visits).padStart(6, '0')}</h2><p>Your visits to this room, counted on this computer. Every homepage had one.</p>`]; },
    arcade() {
      const games = [['Bunker Billionaire', 'https://samthurrell-dot.github.io/Fable-test/builds/16-bunker-billionaire/'], ['Wada you know about colour?', 'https://wada-quiz.netlify.app/'], ['Echoes Among the Stars', 'https://samthurrell-dot.github.io/Echoes-among-stars/'], ['More or less?', 'https://samthurrell-dot.github.io/uk-specimens/'], ['Wind-up derby', 'https://samthurrell-dot.github.io/Fable-test/builds/01-wind-up-derby/']];
      return ['arcade', `<h2>INSERT COIN</h2><p>Games you can play now. Each opens in a new tab.</p><ul class="ring">${games.map(([t, h]) => `<li>${link(h, t)}</li>`).join('')}</ul><p class="small">A full MAME cabinet is on the idea board.</p>`];
    },
    lava() {
      const st = lava.state;
      return ['lava', `<h2>The lava lamp</h2><p class="small">Pick a colour: the wax, the liquid and the light it throws on the room change with it.</p>
        <div class="swatches">${LAVA_COLOURS.map((c, k) => `<button data-k="${k}" title="${esc(c.name)}" style="background:linear-gradient(${c.liquid} 0 35%, ${c.wax} 35% 70%, ${c.liquid} 70%)"><span>${esc(c.name)}</span></button>`).join('')}</div>
        <label>Wax <input type="color" id="wax" value="${st.wax}"></label> <label>Liquid <input type="color" id="liq" value="${st.liquid}"></label>
        <p><button class="act" id="lv">${st.on ? 'Switch it off' : 'Switch it on'}</button></p><p class="small">Switched on, the wax takes a while to warm up and start rising, like the real thing.</p>`, (e) => {
        const set = (w, l) => { lava.setColour(w, l); e.querySelector('#wax').value = w; e.querySelector('#liq').value = l; sound.play('click'); };
        e.querySelectorAll('.swatches button').forEach((b) => b.addEventListener('click', () => { const c = LAVA_COLOURS[+b.dataset.k]; set(c.wax, c.liquid); }));
        e.querySelector('#wax').addEventListener('input', (ev) => set(ev.target.value, lava.state.liquid));
        e.querySelector('#liq').addEventListener('input', (ev) => set(lava.state.wax, ev.target.value));
        e.querySelector('#lv').addEventListener('click', (ev) => { const on = lava.toggle(); ev.target.textContent = on ? 'Switch it off' : 'Switch it on'; sound.play('switch'); });
        void mixLight;
      }];
    },
    games() { return P.game(null); },
    game(i) {
      const g = i !== null && i !== undefined ? index['game:' + i] : null;
      return ['card', `${g ? `<h2>${esc(g.name)}</h2><p>${esc(g.kind)}. ${esc(g.state)}.</p>${link(g.link, 'Open it')}${g.sealed ? '<p class="small">Still in its shrink-wrap: a prototype for later.</p>' : ''}<hr>` : '<h2>The games shelf</h2>'}
        <ul>${snap.games.map((x, k) => `<li><button class="lk" data-go="game:${k}">${esc(x.name)}</button> <span class="small">${esc(x.state)}</span></li>`).join('')}</ul>`];
    },
    map() {
      const M = snap.map;
      return ['map', `<h2>Places</h2><h3>Disney parks</h3><ul>${M.parks.map((p) => `<li>${p.visited ? '✓' : '○'} ${esc(p.name)} <span class="small">${esc(p.where)}</span></li>`).join('')}</ul>
        <p class="small">${M.parks.filter((p) => p.visited).length} of ${M.parks.length} visited: green pins on the map, red for the ones still to go.</p><h3>Trips</h3><ul>${M.trips.map((t) => `<li>${esc(t.name)}, ${esc(t.where)} <span class="small">${esc(t.note)}</span></li>`).join('')}</ul>`];
    },
    chips() {
      const w = index.wada;
      return ['chips', `<h2>Today's Wada colours</h2><p class="small">Puzzle No. ${w.day}. The same ten as the quiz.</p>
        <ul class="chiplist">${w.colours.map(([nm, hex]) => `<li><span class="chip" style="background:${hex}"></span>${esc(display(nm))} <span class="small">${hex}</span></li>`).join('')}</ul>
        <h3>A combination for today</h3><div class="combo">${w.combo.map(([nm, hex]) => `<span style="background:${hex}" title="${esc(display(nm))}"></span>`).join('')}</div><p class="small">${w.combo.map(([nm]) => esc(display(nm))).join(' · ')}</p>
        <p>${link('https://wada-quiz.netlify.app/', 'Play the quiz')}</p>`];
    },
    art() {
      return ['art', `<h2>The art drawers</h2><p class="small">All ${snap.paints.length} paints and pastels on a colour wheel: round the wheel by hue, in towards the middle as they get paler. Tap one for its nearest Wada colour.</p>
        <canvas id="wheel" width="560" height="560"></canvas><div id="near"><p class="small">Tap a paint.</p></div>`, (e) => {
        const cv = e.querySelector('#wheel'), g = cv.getContext('2d'), C = 280, pts = [];
        g.fillStyle = '#f6f1e6'; g.fillRect(0, 0, 560, 560);
        for (let r = 60; r <= 260; r += 50) { g.strokeStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.arc(C, C, r, 0, 7); g.stroke(); }
        const shapes = { watercolour: 0, acrylic: 1, pastel: 2 };
        snap.paints.forEach((p) => {
          const { h, s, l } = hueOf(p.hex), a = (h - 90) * Math.PI / 180, r = 40 + 220 * (1 - l) * (0.4 + 0.6 * s) + (shapes[p.set] * 8);
          const x = C + Math.cos(a) * r, y = C + Math.sin(a) * r;
          pts.push({ x, y, p });
          g.fillStyle = p.hex; g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath();
          if (p.set === 'acrylic') g.rect(x - 9, y - 9, 18, 18); else if (p.set === 'pastel') { g.moveTo(x, y - 11); g.lineTo(x + 10, y + 8); g.lineTo(x - 10, y + 8); g.closePath(); } else g.arc(x, y, 10, 0, 7);
          g.fill(); g.stroke();
        });
        g.fillStyle = '#5a5246'; g.font = '13px Georgia'; g.fillText('● watercolour   ■ acrylic   ▲ pastel', 16, 548);
        cv.addEventListener('click', (ev) => {
          const b = cv.getBoundingClientRect(), x = (ev.clientX - b.left) * 560 / b.width, y = (ev.clientY - b.top) * 560 / b.height;
          let best = null, bd = 400; for (const q of pts) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = q; } }
          if (!best) return;
          const n = nearestWada(best.p.hex);
          e.querySelector('#near').innerHTML = `<p><span class="chip" style="background:${best.p.hex}"></span><b>${esc(best.p.name)}</b> <span class="small">${esc(best.p.set)}</span></p>
            <p>Nearest Wada colour: <span class="chip" style="background:${n.c[1]}"></span><b>${esc(display(n.c[0]))}</b> <span class="small">${n.dE < 6 ? 'very close' : n.dE < 12 ? 'close' : 'the nearest there is'}</span></p>`;
          sound.play('drawer');
        });
      }];
    },
  };

  function open(id) {
    const [k, n] = id.split(':');
    const f = P[id] || P[k];
    if (!f) return;
    openId = id;
    const [cls, html, after] = n !== undefined && P[k] && !P[id] ? P[k](n) : f();
    show(cls, html, after);
  }
  function list(toggle = true) {
    if (!toggle || !listEl.hidden) { listEl.hidden = true; return; }
    const ids = Object.keys(VIEWS).filter((k) => k !== 'work:13');
    listEl.innerHTML = `<h2>Everything in the room</h2><ul>${ids.concat(['monitor', 'switch']).map((k) => `<li><button data-go="${k}">${esc(OBJECTS[k] || k)}</button></li>`).join('')}</ul><p class="small">Drag to look round, WASD or the arrow keys to walk, click a thing to go to it, click the floor to walk there. Tab goes from thing to thing.</p><button class="close-list">Close</button>`;
    listEl.hidden = false;
    listEl.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { listEl.hidden = true; pickCb(b.dataset.go); }));
    listEl.querySelector('.close-list').addEventListener('click', () => { listEl.hidden = true; });
  }
  return { open, close, list, isOpen: () => !!openId, onPick(f) { pickCb = f; } };
}
