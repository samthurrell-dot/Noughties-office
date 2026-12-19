// src/os/mixer.js
// The mixer for the song in the pad: one strip per group of tracks (kick, bass, rhythm guitar, lead
// guitar left...), each with mute, solo and level, and under "More" its instrument, octave, place,
// reverb and, for guitars, the amp, drive and tone. Mute, solo, level, place, reverb, instrument and
// octave are heard straight away when the song plays; amp, drive and tone are studio settings, heard
// in "Listen in the studio" and in the exported master. Each song keeps its own mix in this browser,
// and mixes can be saved by name, or copied as a code to paste back in (or to send to Claude).

import { MIX_DEFAULT, MIX_NAMES, swapsFor, readMixes, writeMixes, fixMix } from './drums.js';
import { AMP_CHOICES, GUITAR_KINDS, ampFor } from './amps.js';
import { exportMaster } from './mixdown.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const db = (v) => (v > 0 ? '+' : '') + v + ' dB';
const INST_NAMES = { ...MIX_NAMES, 'D:': 'Drive guitar (chords)', 'R:': 'Lead guitar', 'N:': 'Clean guitar', 'B:': 'Bass guitar', 'l:': 'Synth lead' };

export function mountMixer(el, m, { ensureSound = () => {} } = {}) {
  let open = new Set(), sig = '', busy = false, lastUrl = null;
  const $ = (s) => el.querySelector(s);
  el.innerHTML = `<div class="mixer">
    <p class="mxsong"></p>
    <div class="mxlist"></div>
    <div class="mxout">
      <label>Listen to <select class="mxpart"></select></label>
      <label class="mxreal"><input type="checkbox" class="mxnam" checked> Real amp models <small>(slower: a few minutes for a whole song)</small></label>
      <div class="mxbtns"><button class="mxbtn mxprev">Quick listen</button><button class="mxbtn mxexp main">Export master</button></div>
      <div class="mxprog" hidden><div class="mxbar"><i></i></div><small class="mxstep"></small></div>
      <div class="mxres" hidden></div>
    </div>
    <details class="mxsaves"><summary>Saved mixes</summary>
      <div class="mxsrow"><select class="mxsaved"></select><button class="mxbtn mxload">Load</button><button class="mxbtn mxdel">Delete</button></div>
      <div class="mxsrow"><input class="mxname" maxlength="30" placeholder="Name this mix"><button class="mxbtn mxsave">Save mix</button></div>
      <div class="mxsrow"><button class="mxbtn mxreset">Reset every track</button><button class="mxbtn mxcopy">Copy mix code</button></div>
      <div class="mxsrow"><textarea class="mxcode" rows="2" placeholder="Paste a mix code here"></textarea><button class="mxbtn mxpaste">Use code</button></div>
    </details>
  </div>`;

  const title = () => m.state.title || 'song';
  const setOf = (key) => ({ ...MIX_DEFAULT, ...(m.state.mix[key] || {}) });
  const isGuitar = (g, s) => !g.drum && GUITAR_KINDS.includes(s.inst || g.kind);

  function strip(g) {
    const s = setOf(g.key), more = open.has(g.key), guitar = isGuitar(g, s);
    const swaps = g.drum ? [] : swapsFor(g.kind);
    const changed = Object.keys(MIX_DEFAULT).some((k) => !['mute', 'solo', 'vol'].includes(k) && s[k] !== MIX_DEFAULT[k]);
    return `<div class="mx${s.mute ? ' muted' : ''}${s.solo ? ' soloed' : ''}${more ? ' open' : ''}" data-k="${esc(g.key)}">
      <div class="mxrow">
        <button class="mxname2" data-a="more" aria-expanded="${more}"><b>${esc(g.name)}</b><small>${s.inst ? 'on ' + esc(INST_NAMES[s.inst] || s.inst) : 'in ' + g.n + (g.n === 1 ? ' pattern' : ' patterns')}${changed ? ' · changed' : ''}</small></button>
        <button class="mxm${s.mute ? ' on' : ''}" data-a="mute" title="Mute">M</button>
        <button class="mxs${s.solo ? ' on' : ''}" data-a="solo" title="Solo: hear only the soloed tracks">S</button>
        <input type="range" class="mxvol" data-a="vol" min="-24" max="6" step="1" value="${s.vol}" aria-label="${esc(g.name)} level">
        <output>${db(s.vol)}</output>
      </div>
      ${more ? `<div class="mxmore">
        ${swaps.length ? `<label>Instrument <select data-a="inst"><option value="">As written (${esc(INST_NAMES[g.kind] || g.kind)})</option>${swaps.filter((k) => k !== g.kind).map((k) => `<option value="${k}"${s.inst === k ? ' selected' : ''}>${esc(INST_NAMES[k] || k)}</option>`).join('')}</select></label>
        <label>Octave <select data-a="oct">${[-2, -1, 0, 1, 2].map((v) => `<option value="${v}"${s.oct === v ? ' selected' : ''}>${v === 0 ? 'As written' : (v > 0 ? '+' : '') + v}</option>`).join('')}</select></label>` : ''}
        <label>Left / right <input type="range" data-a="pan" min="-1" max="1" step="0.1" value="${s.pan}"><output>${s.pan === 0 ? 'as written' : (s.pan < 0 ? 'L ' : 'R ') + Math.abs(s.pan)}</output></label>
        <label>Reverb <input type="range" data-a="verb" min="-0.5" max="0.5" step="0.05" value="${s.verb}"><output>${s.verb === 0 ? 'as written' : (s.verb > 0 ? '+' : '') + s.verb}</output></label>
        ${guitar ? `<label class="wide">Amp <select data-a="amp">${Object.entries(AMP_CHOICES).map(([k, a]) => `<option value="${k}"${s.amp === k ? ' selected' : ''}>${esc(k === 'song' ? `${a.name} (${AMP_CHOICES[ampFor('song', s.inst || g.kind, m.state.rig.guitarAmp, g.key)].name.split(':')[0].toLowerCase()})` : a.name)}</option>`).join('')}</select></label>
        <label>Drive <input type="range" data-a="drive" min="-12" max="12" step="1" value="${s.drive}"><output>${db(s.drive)}</output></label>
        <label>Tone <input type="range" data-a="tone" min="-6" max="6" step="1" value="${s.tone}"><output>${s.tone === 0 ? 'flat' : s.tone > 0 ? 'brighter ' + s.tone : 'darker ' + -s.tone}</output></label>
        <p class="mxnote">Amp, drive and tone are heard in "Quick listen" and the export, not in live play.</p>` : ''}
        <button class="mxbtn" data-a="reset">Reset this track</button>
      </div>` : ''}
    </div>`;
  }
  function draw() {
    const groups = m.mixGroups();
    sig = title() + '|' + groups.map((g) => g.key).join(',');
    $('.mxsong').innerHTML = groups.length ? `Mixing <b>${esc(title())}</b>. Tap a track's name for its instrument, place and amp. Changes are kept for this song.` : 'Open a song in the pad to mix it.';
    $('.mxlist').innerHTML = groups.map(strip).join('');
    const parts = m.state.mode === 'song' ? m.state.song : [];
    const was = $('.mxpart').value;
    $('.mxpart').innerHTML = `<option value="-1">${m.state.mode === 'song' ? 'The whole song' : 'This pattern, four times'}</option>` + parts.map((x, i) => `<option value="${i}">${esc(x.name || 'Part ' + (i + 1))}</option>`).join('');
    if ([...$('.mxpart').options].some((o) => o.value === was)) $('.mxpart').value = was;
    drawSaves();
  }
  function drawSaves() {
    const e = readMixes()[title()] || {}, names = Object.keys(e.saved || {});
    $('.mxsaved').innerHTML = names.length ? names.map((n) => `<option>${esc(n)}</option>`).join('') : '<option value="">No saved mixes for this song</option>';
  }
  const redrawStrip = (key) => { const g = m.mixGroups().find((x) => x.key === key), d = el.querySelector(`.mx[data-k="${CSS.escape(key)}"]`); if (g && d) d.outerHTML = strip(g); };

  // ---- the strips
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'), row = e.target.closest('.mx'); if (!b || !row || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
    const key = row.dataset.k, s = setOf(key);
    switch (b.dataset.a) {
      case 'more': if (open.has(key)) open.delete(key); else open.add(key); redrawStrip(key); return;
      case 'mute': m.setMix(key, { mute: !s.mute }); break;
      case 'solo': m.setMix(key, { solo: !s.solo }); break;
      case 'reset': m.setMix(key, { ...MIX_DEFAULT, mute: s.mute, solo: s.solo }); break;
    }
    redrawStrip(key);
  });
  el.addEventListener('input', (e) => {
    const x = e.target, row = x.closest('.mx'); if (!row || x.tagName !== 'INPUT' || x.type !== 'range') return;
    const v = +x.value, a = x.dataset.a, out = x.nextElementSibling;
    if (out && out.tagName === 'OUTPUT') out.textContent = a === 'vol' || a === 'drive' ? db(v) : a === 'tone' ? (v === 0 ? 'flat' : v > 0 ? 'brighter ' + v : 'darker ' + -v) : v === 0 ? 'as written' : a === 'pan' ? (v < 0 ? 'L ' : 'R ') + Math.abs(v) : (v > 0 ? '+' : '') + v;
    m.setMix(row.dataset.k, { [a]: v });
  });
  el.addEventListener('change', (e) => {
    const x = e.target, row = x.closest('.mx'); if (!row || x.tagName !== 'SELECT') return;
    const a = x.dataset.a; m.setMix(row.dataset.k, { [a]: a === 'oct' ? +x.value : x.value });
    redrawStrip(row.dataset.k);
  });

  // ---- saved mixes and codes
  const note = (t) => { const r = $('.mxres'); r.hidden = false; r.innerHTML = `<p>${esc(t)}</p>`; };
  $('.mxsave').addEventListener('click', () => {
    const name = $('.mxname').value.trim() || `Mix ${new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
    const all = readMixes(), e = (all[title()] ||= {}); (e.saved ||= {})[name] = m.state.mix; writeMixes(all);
    $('.mxname').value = ''; drawSaves(); $('.mxsaved').value = name;
  });
  $('.mxload').addEventListener('click', () => { const e = readMixes()[title()], x = e && e.saved && e.saved[$('.mxsaved').value]; if (x) { m.replaceMix(x); draw(); } });
  $('.mxdel').addEventListener('click', () => { const all = readMixes(), e = all[title()]; if (e && e.saved) { delete e.saved[$('.mxsaved').value]; writeMixes(all); drawSaves(); } });
  $('.mxreset').addEventListener('click', () => { m.replaceMix({}); open.clear(); draw(); });
  $('.mxcopy').addEventListener('click', async () => {
    const code = JSON.stringify({ song: title(), mix: m.state.mix });
    $('.mxcode').value = code;
    try { await navigator.clipboard.writeText(code); $('.mxcopy').textContent = 'Copied'; } catch (e) { $('.mxcode').select(); $('.mxcopy').textContent = 'Select and copy the code'; }
    setTimeout(() => { $('.mxcopy').textContent = 'Copy mix code'; }, 2500);
  });
  $('.mxpaste').addEventListener('click', () => {
    try { const j = JSON.parse($('.mxcode').value); m.replaceMix(fixMix(j.mix || j)); draw(); } catch (e) { note('That code could not be read.'); }
  });

  // ---- listening and exporting
  async function make(real) {
    if (busy) return; busy = true; ensureSound();
    const part = +$('.mxpart').value, bars = part >= 0 ? m.sectionBars(part) : undefined, partName = part >= 0 ? (m.state.song[part]?.name || 'part ' + (part + 1)) : '';
    const was = m.playing; if (was) m.stop();
    el.querySelectorAll('.mxbtn').forEach((b) => { b.disabled = true; });
    $('.mxprog').hidden = false; $('.mxres').hidden = true;
    const step = (t, f) => { $('.mxstep').textContent = t; $('.mxbar i').style.width = Math.round(100 * f) + '%'; };
    try {
      const r = await exportMaster(m, { realAmps: real, bars, onStep: step });
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      const url = (lastUrl = URL.createObjectURL(r.blob));
      const name = `${slug(title())}${partName ? '-' + slug(partName) : ''}-${real ? 'master' : 'quick'}.${r.ext}`;
      const mins = (s) => (s >= 90 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`);
      $('.mxres').hidden = false;
      $('.mxres').innerHTML = `<audio controls src="${url}"></audio>
        <p><a class="mxbtn main" href="${url}" download="${esc(name)}">Save ${esc(name)}</a> <small>${(r.blob.size / 1048576).toFixed(1)} MB · ${mins(r.length)} long · made in ${mins(r.seconds)}</small></p>
        ${r.notes.length ? `<ul>${r.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
      $('.mxres audio').play().catch(() => {});
    } catch (err) {
      note('That did not work: ' + (err && err.message || err));
    } finally {
      busy = false; $('.mxprog').hidden = true;
      el.querySelectorAll('.mxbtn').forEach((b) => { b.disabled = false; });
    }
  }
  $('.mxprev').addEventListener('click', () => make(false));
  $('.mxexp').addEventListener('click', () => make($('.mxnam').checked));

  m.listen({
    change: () => { const groups = m.mixGroups(); if (title() + '|' + groups.map((g) => g.key).join(',') !== sig) { open.clear(); draw(); } },
    mix: (key) => { if (key == null) draw(); },
  });
  draw();
  return { draw };
}
