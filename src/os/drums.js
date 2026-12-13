// src/os/drums.js
// The drum pad: sixteen pads to play by hand, and a step sequencer whose tracks you add, remove and
// edit (sound, level, pan, tuning, mute, solo), in four patterns A to D. One machine keeps time for
// the page; it shows in a Studio OS window and in a panel by the drum machine on the desk, and a
// small player in the corner when it plays on after you leave.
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

// ---- the machine: one per page, shared by every view of it (the Studio OS window, the panel by the
// drum machine on the desk, the now-playing chip). It keeps time, so the music can carry on when
// no view of it is open, if "Keep playing when I leave" is on.
export function createDrumMachine(S) {
  const state = loadState();
  if (state.keep === undefined) state.keep = false;
  const pat = () => state.slots[state.slot];
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* full or blocked */ } };
  const L = new Set();
  const emit = (type, ...a) => { for (const l of L) l[type]?.(...a); };
  const shown = new Set();
  let timer = null, nextT = 0, cur = 0, queued = null, now = -1;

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
  function toSlot(s) {
    if (!state.slots[s].tracks.length) state.slots[s].tracks = JSON.parse(JSON.stringify(pat().tracks));
    state.slot = s;
  }

  // hits are planned a little ahead on the audio clock, so timing holds steady
  const clock = () => S.time ?? performance.now() / 1000;
  const stepLen = () => 60 / state.tempo / 4;
  function tick() {
    const t0 = clock();
    while (nextT < t0 + 0.12) {
      const k = cur, at = nextT + (k % 2 ? (state.swing / 100) * stepLen() / 3 : 0);
      const tr = pat().tracks, solo = tr.some((t) => t.solo);
      for (const t of tr) {
        const v = t.steps[k];
        if (v && !t.mute && (!solo || t.solo)) play(t.id, { at, gain: t.vol * (v === 2 ? 1 : 0.62), pan: t.pan, pitch: t.pitch });
      }
      setTimeout(() => { if (timer) { now = k; emit('step', k); } }, Math.max(0, (at - t0) * 1000));
      nextT += stepLen(); cur = (cur + 1) % N;
      if (cur === 0 && queued !== null) {
        toSlot(queued); queued = null; save();
        setTimeout(() => { if (timer) emit('change', 'engine'); }, Math.max(0, (nextT - t0) * 1000 - 5));
      }
    }
  }
  function start() {
    if (timer) return;
    preload(); cur = 0; nextT = clock() + 0.06; tick(); timer = setInterval(tick, 25);
    emit('play', true);
  }
  function stop() {
    if (!timer) return;
    clearInterval(timer); timer = null; queued = null; now = -1;
    emit('step', -1); emit('play', false); emit('change', 'engine');
  }

  return {
    state, pat, play, preload, save,
    get playing() { return !!timer; },
    get queued() { return queued; },
    get now() { return now; },
    get shown() { return shown.size > 0; },
    start, stop, toggle: () => (timer ? stop() : start()),
    // a view changed the pattern: save it and tell the others (not the one that did it)
    changed(src) { save(); emit('change', src); },
    listen(l) { L.add(l); return () => L.delete(l); },
    pickSlot(s) {
      if (timer && s !== state.slot) queued = queued === s ? null : s;   // changes at the end of the bar
      else { queued = null; toSlot(s); }
    },
    setKeep(v) { state.keep = !!v; save(); emit('keep', state.keep); },
    // which views are on screen; when the last one goes and "keep playing" is off, the music stops
    shownIn(name, on) {
      if (on) shown.add(name); else shown.delete(name);
      if (!shown.size && timer && !state.keep) stop();
      emit('shown', shown.size > 0);
    },
    soundChanged(on) {
      preload();
      if (timer) { clearInterval(timer); timer = null; start(); }   // the clock changes from the page's to the audio's
      emit('sound', on);
    },
  };
}

// ---- a view of the machine: pads, the sequencer and the track editor, in any element
// opts: { name: 'os' | 'room', toggleSound(), active() -> whether keys should reach it }
export function mountDrums(body, m, S, opts) {
  body.classList.add('drums');
  const state = m.state, pat = m.pat, me = {};
  let open = -1;

  body.innerHTML = `<p class="mute" ${S.on ? 'hidden' : ''}>Sound is off. <button class="small en">Enable sound</button></p>
    <div class="padbar"><span>Pads play</span><select class="padkit" aria-label="Kit for the pads">${Object.keys(PAD_KITS).map((k) => `<option value="${k}">${esc(KITS.find((x) => x.id === k).name)}</option>`).join('')}</select></div>
    <div class="pads">${PAD_KEYS.map((key, i) => `<button class="pad p${Math.floor(i / 4)}" data-i="${i}"><b></b><span>${key}</span></button>`).join('')}</div>
    <div class="seq">
      <div class="seqhead">
        <button class="small play">Play</button>
        <label>Tempo <input class="tempo" type="range" min="60" max="180" step="1"><output class="tempo-v"></output></label>
        <label>Swing <input class="swing" type="range" min="0" max="100" step="1"><output class="swing-v"></output></label>
      </div>
      <label class="keep"><input type="checkbox" role="switch" class="keepsw"><span class="sw" aria-hidden="true"></span><span><b>Keep playing when I leave</b>
        <small>The beat carries on round the room and on the computer, with a small player in the corner to stop it.</small></span></label>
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
  const changed = () => { drawTracks(); m.changed(me); };

  // ---- the pads
  function drawPads() {
    const ids = padIds(state.padKit);
    body.querySelectorAll('.pad').forEach((b, i) => { b.dataset.id = ids[i]; b.querySelector('b').textContent = INFO[ids[i]]?.name || ''; });
    $('.padkit').value = state.padKit;
  }
  const flash = (el) => { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); };
  const hitPad = (i) => { const el = body.querySelectorAll('.pad')[i]; flash(el); m.play(el.dataset.id); };
  body.querySelectorAll('.pad').forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); hitPad(i); }));
  $('.padkit').addEventListener('change', (e) => { state.padKit = e.target.value; drawPads(); m.changed(me); m.preload(); });
  $('.en').addEventListener('click', () => opts.toggleSound());

  // ---- the tracks
  function drawTracks() {
    const tr = pat().tracks, now = m.now;
    if (open >= tr.length) open = -1;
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
    drawSlots();
  }
  function drawSlots() {
    body.querySelectorAll('.slot').forEach((b, i) => {
      b.classList.toggle('on', i === state.slot); b.classList.toggle('queued', i === m.queued);
      b.classList.toggle('has', state.slots[i].tracks.some((t) => t.steps.some((v) => v)));
    });
  }
  function drawHead() {
    $('.tempo').value = state.tempo; $('.tempo-v').textContent = state.tempo + ' bpm';
    $('.swing').value = state.swing; $('.swing-v').textContent = state.swing + '%';
    $('.keepsw').checked = !!state.keep;
    $('.play').textContent = m.playing ? 'Stop' : 'Play'; $('.play').classList.toggle('on', m.playing);
  }
  const trackOf = (el) => { const d = el.closest('.trk'); return d ? +d.dataset.i : -1; };

  // painting steps: the first press picks the value, dragging over others gives them the same
  let paint = null;
  tracksEl.addEventListener('pointerdown', (e) => {
    const s = e.target.closest('.step'); if (!s) return;
    e.preventDefault();
    const i = trackOf(s), t = pat().tracks[i], k = +s.dataset.k;
    paint = (t.steps[k] + 1) % 3;
    setStep(i, k, paint, s);
    if (paint && !m.playing) m.play(t.id, { gain: t.vol * (paint === 2 ? 1 : 0.62), pan: t.pan, pitch: t.pitch });
  });
  // follow the pointer itself (touch keeps its events on the first step, so ask what is under it)
  const onMove = (e) => {
    if (paint === null || !body.isConnected) return;
    const s = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.step');
    if (!s || !tracksEl.contains(s)) return;
    const i = trackOf(s), k = +s.dataset.k;
    if (pat().tracks[i].steps[k] !== paint) setStep(i, k, paint, s);
  };
  const onUp = () => { if (paint !== null) { paint = null; m.changed(me); } };
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  function setStep(i, k, v, el) {
    pat().tracks[i].steps[k] = v;
    el.classList.remove('lv1', 'lv2'); if (v) el.classList.add('lv' + v);
    drawSlots();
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
      case 'hear': m.play(t.id, { gain: t.vol, pan: t.pan, pitch: t.pitch }); return;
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
    m.changed(me);
  });
  // let go of a slider and hear what it does now
  tracksEl.addEventListener('change', (e) => {
    const i = trackOf(e.target); if (i < 0) return;
    const t = pat().tracks[i];
    if (e.target.matches('.tsound')) { t.id = e.target.value; m.preload(); changed(); }
    if (!m.playing) m.play(t.id, { gain: t.vol, pan: t.pan, pitch: t.pitch });
  });

  $('.add').addEventListener('click', () => {
    const tr = pat().tracks; if (tr.length >= MAX_TRACKS) return;
    tr.push(T($('.addsel').value)); open = tr.length - 1; m.preload(); changed();
    tracksEl.lastElementChild?.scrollIntoView({ block: 'nearest' });
  });
  $('.addsel').addEventListener('change', (e) => m.play(e.target.value));
  $('.clear').addEventListener('click', () => { pat().tracks.forEach((t) => t.steps.fill(0)); changed(); });
  $('.preset').addEventListener('change', (e) => {
    const p = PRESETS[e.target.value]; e.target.value = ''; if (!p) return;
    pat().tracks = p.tracks(); open = -1;
    if (p.tempo) { state.tempo = p.tempo; state.swing = p.swing; drawHead(); }
    m.preload(); changed();
  });
  $('.tempo').addEventListener('input', (e) => { state.tempo = +e.target.value; drawHead(); m.changed(me); });
  $('.swing').addEventListener('input', (e) => { state.swing = +e.target.value; drawHead(); m.changed(me); });
  $('.keepsw').addEventListener('change', (e) => m.setKeep(e.target.checked));
  body.querySelectorAll('.slot').forEach((b) => b.addEventListener('click', () => { m.pickSlot(+b.dataset.s); open = -1; changed(); }));
  $('.play').addEventListener('click', () => m.toggle());

  function showNow(k) {
    body.querySelectorAll('.step.now').forEach((s) => s.classList.remove('now'));
    if (k >= 0) body.querySelectorAll(`.step[data-k="${k}"]`).forEach((s) => s.classList.add('now'));
  }
  const off = m.listen({
    step: showNow,
    play: () => drawHead(),
    keep: () => drawHead(),
    sound: (on) => { $('.mute').hidden = on; },
    change: (src) => { if (src !== me) { drawPads(); drawHead(); drawTracks(); } },
  });

  // keys: pads and Space, caught before the room's own keys (Q W E R A S D F would walk)
  const keyMap = {}; PAD_KEYS.forEach((k, i) => { keyMap[k.toLowerCase()] = i; });
  const onKey = (e) => {
    if (!body.isConnected || !opts.active() || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target.tagName;
    if ((tag === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) m.toggle(); return; }
    const i = keyMap[e.key.toLowerCase()];
    if (i !== undefined) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) hitPad(i); }
  };
  addEventListener('keydown', onKey, true);
  const onKeyUp = (e) => { if (body.isConnected && opts.active() && keyMap[e.key?.toLowerCase()] !== undefined) e.stopPropagation(); };
  addEventListener('keyup', onKeyUp, true);

  drawPads(); drawHead(); drawTracks(); m.preload();
  m.shownIn(opts.name, true);
  return {
    onSound: (on) => { $('.mute').hidden = on; },
    // the view went off screen (true) or came back (false)
    onVisible: (v) => m.shownIn(opts.name, v),
    onClose: () => {
      off(); removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true);
      removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp);
      m.shownIn(opts.name, false);
    },
    paintThumb(g, x, y, w, h) {
      // the pattern itself, as lit squares
      const tr = pat().tracks.slice(0, 8), rows = Math.max(4, tr.length), cw = (w - 20) / N, rh = Math.min(14, (h - 20) / rows);
      for (let r = 0; r < rows; r++) for (let k = 0; k < N; k++) {
        const v = tr[r]?.steps[k] || 0;
        g.fillStyle = v ? KIT_COLOURS[kitOf(tr[r].id)] : (k === m.now ? '#5a5664' : '#3a3742'); g.globalAlpha = v === 1 ? 0.7 : 1;
        g.fillRect(x + 10 + k * cw, y + 10 + r * rh, cw - 2, rh - 3);
      }
      g.globalAlpha = 1;
    },
  };
}
export const KIT_COLOURS = { synth: '#9b7be0', 'lm-2': '#e9a54c', 'cr-78': '#5fbf77', keys: '#5aa6e0' };
export { kitOf };

// ---- the small player in the corner: shown while the beat plays and no view of it is open
// opts: { open() goes to the drum pad }
export function createNowPlaying(m, opts) {
  const el = document.createElement('div');
  el.id = 'nowplaying'; el.hidden = true; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Drum machine player');
  el.innerHTML = `<span class="np-beat" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    <span class="np-t"><b>Drum machine</b><small></small></span>
    <button class="np-play" title="Play or stop (the beat)">Stop</button>
    <button class="np-open" title="Open the drum pad">Open</button>
    <button class="np-x" title="Stop and close the player" aria-label="Stop and close the player">×</button>`;
  document.body.appendChild(el);
  const $ = (q) => el.querySelector(q);
  let held = false;      // stopped from here: stay, so it can be started again
  function draw() {
    const show = (m.playing || held) && !m.shown;
    el.hidden = !show;
    el.classList.toggle('playing', m.playing);
    $('.np-play').textContent = m.playing ? 'Stop' : 'Play';
    $('.np-play').setAttribute('aria-label', m.playing ? 'Stop the beat' : 'Play the beat');
    $('small').textContent = `Pattern ${'ABCD'[m.state.slot]} · ${m.state.tempo} bpm${m.playing ? '' : ' · stopped'}`;
  }
  $('.np-play').addEventListener('click', () => { held = true; m.toggle(); draw(); });
  $('.np-open').addEventListener('click', () => { held = false; opts.open(); });
  $('.np-x').addEventListener('click', () => { held = false; m.stop(); draw(); });
  m.listen({
    play: draw, shown: (s) => { if (s) held = false; draw(); }, change: draw,
    step: (k) => { el.querySelectorAll('.np-beat i').forEach((d, i) => d.classList.toggle('on', k >= 0 && Math.floor(k / 4) === i)); },
  });
  draw();
  return { el };
}
