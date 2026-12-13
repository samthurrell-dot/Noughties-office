// src/os/drums.js
// The drum pad on Studio OS: sixteen pads to play by hand, and a step sequencer whose tracks you
// add, remove and edit (sound, level, pan, tuning, mute, solo), in four patterns A to D.
// Sounds: the coded kit in sound.js, and two public-domain sample kits in sounds/ (sounds/CREDITS.md).
// Everything is kept in localStorage, so a groove is still there next visit.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WORDS = { hihat: 'Hi-hat', cowb: 'Cowbell', tamb: 'Tambourine', stick: 'Sidestick', conga: 'Conga', tom: 'Tom', bongo: 'Bongo', guiro: 'Guiro', cymbal: 'Cymbal' };
const TAIL = { h: 'high', hh: 'higher', m: 'mid', l: 'low', ll: 'lower', lll: 'lowest', alt: '2' };
const nice = (n) => n.split('-').map((p, i) => (i ? TAIL[p] || p : WORDS[p] || p[0].toUpperCase() + p.slice(1))).join(' ');
const LM = ['kick', 'kick-alt', 'snare-h', 'snare-m', 'snare-l', 'clap', 'stick-h', 'stick-m', 'stick-l', 'hihat-closed', 'hihat-closed-short', 'hihat-closed-long', 'hihat-open', 'crash', 'ride',
  'tom-hh', 'tom-h', 'tom-m', 'tom-l', 'tom-ll', 'conga-hh', 'conga-h', 'conga-m', 'conga-l', 'conga-ll', 'conga-lll', 'cabasa', 'tamb', 'cowb'];
const CR = ['kick', 'kick-accent', 'snare', 'snare-accent', 'rim', 'hihat', 'hihat-accent', 'hihat-metal', 'cymbal', 'bongo-h', 'bongo-l', 'conga-l', 'cowbell', 'guiro-short', 'guiro-long', 'tamb-short', 'tamb-long'];

export const KITS = [
  { id: 'synth', name: 'Studio synth (made in code)', sounds: [['kick', 'Kick'], ['snare', 'Snare'], ['hat', 'Hat'], ['open_hat', 'Open hat'], ['clap', 'Clap'], ['tom_low', 'Low tom'], ['tom_high', 'High tom'], ['rim', 'Rim'], ['cowbell', 'Cowbell']] },
  { id: 'lm-2', name: 'LinnDrum LM-2 (samples)', sounds: LM.map((n) => ['lm-2/' + n, nice(n)]) },
  { id: 'cr-78', name: 'Roland CR-78 (samples)', sounds: CR.map((n) => ['cr-78/' + n, nice(n)]) },
  { id: 'keys', name: 'Bass and chords', sounds: [['b:55', 'Bass A'], ['b:65.41', 'Bass C'], ['b:73.42', 'Bass D'], ['b:82.41', 'Bass E'], ['b:98', 'Bass G'],
    ['c:220,277.18,329.63', 'A minor'], ['c:196,246.94,293.66', 'G'], ['c:174.61,220,261.63', 'F'], ['c:164.81,207.65,246.94', 'E']] },
];
const INFO = {};
for (const k of KITS) for (const [id, name] of k.sounds) INFO[id] = { name, kit: k.id };
const kitOf = (id) => INFO[id]?.kit || 'synth';
const SHORT = { synth: 'Synth', 'lm-2': 'Linn', 'cr-78': 'CR-78', keys: 'Keys' };

// pads 1 to 9 come from the chosen kit; the last seven are always bass notes and chords
const PAD_KITS = {
  synth: ['kick', 'snare', 'hat', 'open_hat', 'clap', 'tom_low', 'tom_high', 'rim', 'cowbell'],
  'lm-2': ['lm-2/kick', 'lm-2/snare-m', 'lm-2/hihat-closed', 'lm-2/hihat-open', 'lm-2/clap', 'lm-2/tom-l', 'lm-2/tom-h', 'lm-2/stick-m', 'lm-2/cowb'],
  'cr-78': ['cr-78/kick', 'cr-78/snare', 'cr-78/hihat', 'cr-78/cymbal', 'cr-78/guiro-short', 'cr-78/bongo-l', 'cr-78/bongo-h', 'cr-78/rim', 'cr-78/cowbell'],
};
const PAD_KEYS = ['1', '2', '3', '4', 'Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];
const PAD_TAIL = ['b:55', 'b:65.41', 'b:73.42', 'c:220,277.18,329.63', 'c:196,246.94,293.66', 'c:174.61,220,261.63', 'c:164.81,207.65,246.94'];
const padIds = (kit) => [...(PAD_KITS[kit] || PAD_KITS.synth), ...PAD_TAIL];

const N = 16, MAX_TRACKS = 16;
const T = (id, s = '', o = {}) => ({ id, vol: 0.8, pan: 0, pitch: 0, mute: false, solo: false, ...o, steps: Array.from({ length: N }, (_, k) => ({ x: 1, X: 2 }[s.replace(/ /g, '')[k]] || 0)) });
const PRESETS = {
  'Starter groove': { tempo: 112, swing: 0, tracks: () => [T('kick', 'x.....x.x..x....'), T('snare', '....x.......x...'), T('hat', 'x.x.x.x.x.x.x.x.', { vol: 0.6 }), T('clap', '............x...', { vol: 0.6 })] },
  'LinnDrum funk': { tempo: 104, swing: 20, tracks: () => [T('lm-2/kick', 'X..x..x...X..x..'), T('lm-2/snare-m', '....X..x.x..X...'), T('lm-2/hihat-closed-short', 'xxXxxxXxxxXxxxXx', { vol: 0.55 }),
    T('lm-2/hihat-open', '..............x.', { vol: 0.5 }), T('lm-2/conga-m', '...x..x....x.x..', { vol: 0.55, pan: -0.4 }), T('lm-2/cabasa', 'x.x.x.x.x.x.x.x.', { vol: 0.45, pan: 0.5 })] },
  'CR-78 bossa nova': { tempo: 122, swing: 0, tracks: () => [T('cr-78/kick', 'x..xx..xx..xx..x'), T('cr-78/rim', 'x..x..x...x..x..', { vol: 0.7 }), T('cr-78/hihat', 'xxxxxxxxxxxxxxxx', { vol: 0.45 }),
    T('cr-78/bongo-h', '..x...x...x...x.', { vol: 0.55, pan: 0.4 }), T('cr-78/guiro-short', 'x...x...x...x...', { vol: 0.45, pan: -0.4 })] },
  'Four on the floor': { tempo: 124, swing: 0, tracks: () => [T('lm-2/kick', 'X...X...X...X...'), T('lm-2/clap', '....x.......x...', { vol: 0.7 }), T('lm-2/hihat-closed', 'xx.xxx.xxx.xxx.x', { vol: 0.45, pan: 0.2 }),
    T('lm-2/hihat-open', '..x...x...x...x.', { vol: 0.5, pan: 0.2 }), T('b:55', 'x..x..x...x..x..', { vol: 0.65 })] },
  'Boom bap': { tempo: 88, swing: 45, tracks: () => [T('kick', 'X.....x..xX.....'), T('snare', '....X.......X...'), T('lm-2/hihat-closed', 'x.x.x.x.x.x.x.x.', { vol: 0.55 }),
    T('cr-78/tamb-short', '....x.......x...', { vol: 0.4, pan: 0.3 }), T('c:220,277.18,329.63', 'x.........x.....', { vol: 0.45 })] },
  'Empty': { tracks: () => [] },
};
// how busy a random row is, by what the sound is
const busy = (id) => (/hat|hihat|cabasa|tamb|shaker|ride/.test(id) ? 0.55 : /kick/.test(id) ? 0.28 : /snare|clap/.test(id) ? 0.18 : 0.22);

const STORE = 'studio-drums-v2';
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && Array.isArray(s.slots) && s.slots.length === 4) {
      // drop any sound this version does not know
      for (const p of s.slots) p.tracks = (p.tracks || []).filter((t) => INFO[t.id] && Array.isArray(t.steps) && t.steps.length === N);
      return s;
    }
  } catch (e) { /* a fresh start */ }
  const st = PRESETS['Starter groove'];
  return { tempo: st.tempo, swing: st.swing, slot: 0, padKit: 'synth', slots: [{ tracks: st.tracks() }, { tracks: [] }, { tracks: [] }, { tracks: [] }] };
}

const soundOptions = (sel) => KITS.map((k) => `<optgroup label="${esc(k.name)}">${k.sounds.map(([id, name]) => `<option value="${esc(id)}"${id === sel ? ' selected' : ''}>${esc(name)}</option>`).join('')}</optgroup>`).join('');

export function createDrums(body, os) {
  body.classList.add('drums');
  const S = os.sound;
  const state = loadState();
  const pat = () => state.slots[state.slot];
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* full or blocked */ } };
  let open = -1, queued = null, now = -1;

  body.innerHTML = `<p class="mute" ${S.on ? 'hidden' : ''}>Sound is off. <button class="small en">Enable sound</button></p>
    <div class="padbar"><span>Pads play</span><select class="padkit" aria-label="Kit for the pads">${Object.keys(PAD_KITS).map((k) => `<option value="${k}">${esc(KITS.find((x) => x.id === k).name)}</option>`).join('')}</select></div>
    <div class="pads">${PAD_KEYS.map((key, i) => `<button class="pad p${Math.floor(i / 4)}" data-i="${i}"><b></b><span>${key}</span></button>`).join('')}</div>
    <div class="seq">
      <div class="seqhead">
        <button class="small play">Play</button>
        <label>Tempo <input class="tempo" type="range" min="60" max="180" step="1"><output class="tempo-v"></output></label>
        <label>Swing <input class="swing" type="range" min="0" max="100" step="1"><output class="swing-v"></output></label>
      </div>
      <div class="seqhead">
        <span class="slots">Pattern ${'ABCD'.split('').map((l, i) => `<button class="slot" data-s="${i}" aria-label="Pattern ${l}">${l}</button>`).join('')}</span>
        <select class="preset" aria-label="Load a groove"><option value="">Load a groove…</option>${Object.keys(PRESETS).map((n) => `<option>${esc(n)}</option>`).join('')}</select>
        <button class="small clear">Clear steps</button>
      </div>
      <div class="tracks"></div>
      <div class="addrow"><select class="addsel" aria-label="Sound for a new track">${soundOptions('lm-2/ride')}</select><button class="small add">Add track</button></div>
      <p class="hint">Click a step for on, again for loud, again for off; drag to paint. Click a track's name to change its sound, level, pan or tuning. An empty pattern starts as a copy of the one you were on. Space plays and stops.</p>
      <p class="credit">LinnDrum LM-2 and Roland CR-78 samples: public domain, from the oramics/sampled collection.</p>
    </div>`;
  const $ = (q) => body.querySelector(q);
  const tracksEl = $('.tracks');

  // ---- making a sound
  function play(id, o = {}) {
    if (!S.on) return;
    const semis = Math.pow(2, (o.pitch || 0) / 12);
    if (id.startsWith('b:')) S.note(+id.slice(2) * semis, { dur: 0.45, type: 'sawtooth', cut: 500, peak: 0.35, at: o.at, gain: o.gain, pan: o.pan });
    else if (id.startsWith('c:')) id.slice(2).split(',').forEach((f) => S.note(+f * semis, { dur: 0.6, type: 'sawtooth', cut: 1600, peak: 0.12, at: o.at, gain: o.gain, pan: o.pan }));
    else if (id.includes('/')) {
      const url = `sounds/${id}.wav`;
      // a pad pressed before its sample has loaded still sounds, a moment late
      if (!S.sample(url, o) && o.at == null) S.load(url).then(() => S.sample(url, o)).catch(() => {});
    } else S.hit(id, o);
  }
  function preload() {
    if (!S.on) return;
    const ids = new Set(padIds(state.padKit));
    for (const p of state.slots) for (const t of p.tracks) ids.add(t.id);
    for (const id of ids) if (id.includes('/')) S.load(`sounds/${id}.wav`).catch(() => {});
  }

  // ---- the pads
  function drawPads() {
    const ids = padIds(state.padKit);
    body.querySelectorAll('.pad').forEach((b, i) => { b.dataset.id = ids[i]; b.querySelector('b').textContent = INFO[ids[i]]?.name || ''; });
    $('.padkit').value = state.padKit;
  }
  const flash = (el) => { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); };
  const hitPad = (i) => { const el = body.querySelectorAll('.pad')[i]; flash(el); play(el.dataset.id); };
  body.querySelectorAll('.pad').forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); hitPad(i); }));
  $('.padkit').addEventListener('change', (e) => { state.padKit = e.target.value; drawPads(); save(); preload(); });
  $('.en').addEventListener('click', () => os.toggleSound());

  // ---- the tracks
  function drawTracks() {
    const tr = pat().tracks;
    tracksEl.innerHTML = tr.length ? tr.map((t, i) => {
      const kit = kitOf(t.id);
      const steps = t.steps.map((v, k) => `<button class="step${k % 4 === 0 ? ' beat' : ''}${k && k % 4 === 0 ? ' grp' : ''}${v ? ' lv' + v : ''}${k === now ? ' now' : ''}" data-k="${k}" aria-label="${esc(INFO[t.id].name)} step ${k + 1}"></button>`).join('');
      const edit = open === i ? `<div class="tedit">
          <label class="wide">Sound <select class="tsound">${soundOptions(t.id)}</select></label>
          <label>Level <input class="tvol" type="range" min="0" max="1.25" step="0.05" value="${t.vol}"></label>
          <label>Pan <input class="tpan" type="range" min="-1" max="1" step="0.1" value="${t.pan}"></label>
          <label>Tune <input class="tpitch" type="range" min="-12" max="12" step="1" value="${t.pitch}"><output>${t.pitch > 0 ? '+' : ''}${t.pitch}</output></label>
          <div class="tbtns"><button class="small" data-a="hear">Hear it</button><button class="small" data-a="rand">Random steps</button><button class="small" data-a="wipe">Clear row</button>
            <button class="small" data-a="dup">Copy track</button><button class="small" data-a="up" ${i ? '' : 'disabled'}>Move up</button><button class="small" data-a="down" ${i < tr.length - 1 ? '' : 'disabled'}>Move down</button><button class="small" data-a="done">Done</button></div>
        </div>` : '';
      return `<div class="trk${open === i ? ' open' : ''}${t.mute ? ' muted' : ''}" data-i="${i}"><div class="trow">
          <button class="tname k-${kit}" data-a="edit" title="Change this track"><small>${SHORT[kit]}</small>${esc(INFO[t.id].name)}</button>
          <button class="tm${t.mute ? ' on' : ''}" data-a="mute" title="Mute" aria-pressed="${t.mute}">M</button>
          <button class="ts${t.solo ? ' on' : ''}" data-a="solo" title="Solo" aria-pressed="${t.solo}">S</button>
          ${steps}
          <button class="tx" data-a="remove" title="Remove this track" aria-label="Remove ${esc(INFO[t.id].name)}">×</button>
        </div>${edit}</div>`;
    }).join('') : '<p class="empty">No tracks in this pattern. Load a groove or add a track below.</p>';
    $('.add').disabled = tr.length >= MAX_TRACKS;
    body.querySelectorAll('.slot').forEach((b, i) => {
      b.classList.toggle('on', i === state.slot); b.classList.toggle('queued', i === queued);
      b.classList.toggle('has', state.slots[i].tracks.some((t) => t.steps.some((v) => v)));
    });
  }
  function drawHead() {
    $('.tempo').value = state.tempo; $('.tempo-v').textContent = state.tempo + ' bpm';
    $('.swing').value = state.swing; $('.swing-v').textContent = state.swing + '%';
  }
  const changed = () => { drawTracks(); save(); };
  const trackOf = (el) => { const d = el.closest('.trk'); return d ? +d.dataset.i : -1; };

  // painting steps: the first press picks the value, dragging over others gives them the same
  let paint = null;
  tracksEl.addEventListener('pointerdown', (e) => {
    const s = e.target.closest('.step'); if (!s) return;
    e.preventDefault();
    const i = trackOf(s), t = pat().tracks[i], k = +s.dataset.k;
    paint = (t.steps[k] + 1) % 3;
    setStep(i, k, paint, s);
    if (paint && !timer) play(t.id, { gain: t.vol * (paint === 2 ? 1 : 0.62), pan: t.pan, pitch: t.pitch });
  });
  // follow the pointer itself (touch keeps its events on the first step, so ask what is under it)
  addEventListener('pointermove', (e) => {
    if (paint === null || !body.isConnected) return;
    const s = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.step');
    if (!s || !tracksEl.contains(s)) return;
    const i = trackOf(s), k = +s.dataset.k;
    if (pat().tracks[i].steps[k] !== paint) setStep(i, k, paint, s);
  });
  addEventListener('pointerup', () => { if (paint !== null) { paint = null; save(); } });
  function setStep(i, k, v, el) {
    pat().tracks[i].steps[k] = v;
    el.classList.remove('lv1', 'lv2'); if (v) el.classList.add('lv' + v);
    body.querySelectorAll('.slot')[state.slot].classList.toggle('has', pat().tracks.some((t) => t.steps.some((x) => x)));
  }

  tracksEl.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = trackOf(b), tr = pat().tracks, t = tr[i];
    switch (b.dataset.a) {
      case 'edit': open = open === i ? -1 : i; break;
      case 'done': open = -1; break;
      case 'mute': t.mute = !t.mute; break;
      case 'solo': t.solo = !t.solo; break;
      case 'remove': tr.splice(i, 1); open = open === i ? -1 : open > i ? open - 1 : open; break;
      case 'hear': play(t.id, { gain: t.vol, pan: t.pan, pitch: t.pitch }); return;
      case 'rand': { const p = busy(t.id); t.steps = t.steps.map((_, k) => (Math.random() < p * (k % 4 === 0 ? 1.6 : 1) ? (Math.random() < 0.2 ? 2 : 1) : 0)); break; }
      case 'wipe': t.steps.fill(0); break;
      case 'dup': if (tr.length < MAX_TRACKS) { tr.splice(i + 1, 0, JSON.parse(JSON.stringify(t))); open = i + 1; } break;
      case 'up': [tr[i - 1], tr[i]] = [tr[i], tr[i - 1]]; open = i - 1; break;
      case 'down': [tr[i + 1], tr[i]] = [tr[i], tr[i + 1]]; open = i + 1; break;
    }
    changed();
  });
  tracksEl.addEventListener('input', (e) => {
    const i = trackOf(e.target); if (i < 0) return;
    const t = pat().tracks[i], v = +e.target.value;
    if (e.target.matches('.tvol')) t.vol = v;
    else if (e.target.matches('.tpan')) t.pan = v;
    else if (e.target.matches('.tpitch')) { t.pitch = v; e.target.nextElementSibling.textContent = (v > 0 ? '+' : '') + v; }
    save();
  });
  // let go of a slider and hear what it does now
  tracksEl.addEventListener('change', (e) => {
    const i = trackOf(e.target); if (i < 0) return;
    const t = pat().tracks[i];
    if (e.target.matches('.tsound')) { t.id = e.target.value; preload(); changed(); }
    if (!timer) play(t.id, { gain: t.vol, pan: t.pan, pitch: t.pitch });
  });

  $('.add').addEventListener('click', () => {
    const tr = pat().tracks; if (tr.length >= MAX_TRACKS) return;
    tr.push(T($('.addsel').value)); open = tr.length - 1; preload(); changed();
    tracksEl.lastElementChild?.scrollIntoView({ block: 'nearest' });
  });
  $('.addsel').addEventListener('change', (e) => play(e.target.value));
  $('.clear').addEventListener('click', () => { pat().tracks.forEach((t) => t.steps.fill(0)); changed(); });
  $('.preset').addEventListener('change', (e) => {
    const p = PRESETS[e.target.value]; e.target.value = ''; if (!p) return;
    pat().tracks = p.tracks(); open = -1;
    if (p.tempo) { state.tempo = p.tempo; state.swing = p.swing; drawHead(); }
    preload(); changed();
  });
  $('.tempo').addEventListener('input', (e) => { state.tempo = +e.target.value; drawHead(); save(); });
  $('.swing').addEventListener('input', (e) => { state.swing = +e.target.value; drawHead(); save(); });
  function toSlot(s) {
    if (!state.slots[s].tracks.length) state.slots[s].tracks = JSON.parse(JSON.stringify(pat().tracks));
    state.slot = s; open = -1;
  }
  body.querySelectorAll('.slot').forEach((b) => b.addEventListener('click', () => {
    const s = +b.dataset.s;
    if (timer && s !== state.slot) queued = queued === s ? null : s; // changes at the end of the bar
    else { queued = null; toSlot(s); }
    changed();
  }));

  // ---- the sequencer: hits are planned a little ahead on the audio clock, so timing holds steady
  let timer = null, nextT = 0, cur = 0;
  const clock = () => S.time ?? performance.now() / 1000;
  const stepLen = () => 60 / state.tempo / 4;
  function showNow(k) {
    now = k;
    body.querySelectorAll('.step.now').forEach((s) => s.classList.remove('now'));
    if (k >= 0) body.querySelectorAll(`.step[data-k="${k}"]`).forEach((s) => s.classList.add('now'));
  }
  function tick() {
    const t0 = clock();
    while (nextT < t0 + 0.12) {
      const k = cur, at = nextT + (k % 2 ? (state.swing / 100) * stepLen() / 3 : 0);
      const tr = pat().tracks, solo = tr.some((t) => t.solo);
      for (const t of tr) {
        const v = t.steps[k];
        if (v && !t.mute && (!solo || t.solo)) play(t.id, { at, gain: t.vol * (v === 2 ? 1 : 0.62), pan: t.pan, pitch: t.pitch });
      }
      setTimeout(() => { if (timer) showNow(k); }, Math.max(0, (at - t0) * 1000));
      nextT += stepLen(); cur = (cur + 1) % N;
      if (cur === 0 && queued !== null) { toSlot(queued); queued = null; save(); setTimeout(() => { if (timer) drawTracks(); }, Math.max(0, (nextT - t0) * 1000 - 5)); }
    }
  }
  function start() { preload(); cur = 0; nextT = clock() + 0.06; tick(); timer = setInterval(tick, 25); $('.play').textContent = 'Stop'; $('.play').classList.add('on'); }
  function stop() { clearInterval(timer); timer = null; queued = null; showNow(-1); $('.play').textContent = 'Play'; $('.play').classList.remove('on'); drawTracks(); }
  $('.play').addEventListener('click', () => (timer ? stop() : start()));

  const keyMap = {}; PAD_KEYS.forEach((k, i) => { keyMap[k.toLowerCase()] = i; });
  const onKey = (e) => {
    if (!body.isConnected || e.repeat || !body.closest('.win')?.classList.contains('front')) return;
    const tag = e.target.tagName;
    if ((tag === 'INPUT' && e.target.type !== 'range') || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Space') { e.preventDefault(); timer ? stop() : start(); return; }
    const i = keyMap[e.key.toLowerCase()]; if (i !== undefined) hitPad(i);
  };
  addEventListener('keydown', onKey);

  drawPads(); drawHead(); drawTracks(); preload();
  return {
    onSound: (on) => {
      $('.mute').hidden = on; preload();
      if (timer) { stop(); start(); } // the clock changes from the page's to the audio's
    },
    onClose: () => { if (timer) clearInterval(timer); removeEventListener('keydown', onKey); },
    paintThumb(g, x, y, w, h) {
      // the pattern itself, as lit squares
      const tr = pat().tracks.slice(0, 8), rows = Math.max(4, tr.length), cw = (w - 20) / N, rh = Math.min(14, (h - 20) / rows);
      const cs = { synth: '#9b7be0', 'lm-2': '#e9a54c', 'cr-78': '#5fbf77', keys: '#5aa6e0' };
      for (let r = 0; r < rows; r++) for (let k = 0; k < N; k++) {
        const v = tr[r]?.steps[k] || 0;
        g.fillStyle = v ? cs[kitOf(tr[r].id)] : '#3a3742'; g.globalAlpha = v === 1 ? 0.7 : 1;
        g.fillRect(x + 10 + k * cw, y + 10 + r * rh, cw - 2, rh - 3);
      }
      g.globalAlpha = 1;
    },
  };
}
