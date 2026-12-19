// src/os/padapi.js
// Commands for the drum pad page, so a program or an AI model in the browser can build and play songs
// without clicking: window.drumpad on drumpad.html. Every command changes the same state the screen
// shows, so what a model builds appears in the tabs, saves in this browser and plays like any song.
// The guide, with examples: docs/drumpad-for-models.md. drumpad.help() prints a short version.
//
// Steps are written as text, one character a step: "." off, "x" on, "X" loud (as in the song files).
// Sounds are ids: drums "avl/kick", "avl/snare", "avl/hat"...; notes and chords "<kind>:<Hz,Hz...>"
// such as "B:55" (bass A1) or "K:220,261.63,329.63" (piano A minor). drumpad.sounds() lists them.

import { KITS, LETTERS, SONG_LIST, MIX_DEFAULT, lenOf, fixSlot, fixSong, info, SIG_NAMES, WORD, RIG_CHOICES, toWav } from './drums.js';
import { AMP_CHOICES } from './amps.js';

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// "A2" or "F#3" or "Bb1" to Hz
export function hz(name) {
  const m = /^([A-Ga-g])([#b♯♭]?)(-?\d)$/.exec(String(name).trim()); if (!m) throw new Error(`not a note: ${name} (write it like A2, F#3, Bb1)`);
  const midi = 12 * (+m[3] + 1) + NOTE[m[1].toUpperCase()] + ({ '#': 1, '♯': 1, b: -1, '♭': -1 }[m[2]] || 0);
  return +(440 * Math.pow(2, (midi - 69) / 12)).toFixed(2);
}
const slotOf = (p) => { const i = typeof p === 'number' ? p : LETTERS.indexOf(String(p).toUpperCase()); if (i < 0 || i >= LETTERS.length) throw new Error(`pattern ${p}: use A to P`); return i; };
const stepsText = (steps) => steps.map((v) => '.xX'[v] || '.').join('');

export function createPadApi(m, page = {}) {
  const done = () => { m.changed('api'); page.redraw?.(); return api.describe(); };
  const api = {
    help() {
      return `drumpad commands (all return the song as text):
  songs() / open(name) / describe() / newSong({ tempo, swing })
  pattern(letter, { sig, name, tracks: { soundId: "x...x..." } })   replace one pattern's tracks
  track(letter, soundId, "x...", { vol, pan, pitch, verb })            add or change one track
  sections([{ name, patterns: "AB", repeat: 2 }, ...])                 the song's order
  tempo(bpm) / swing(0-100) / studioSound({ guitarAmp, bassStyle, ... })
  mixGroups() / mix(groupKey, { mute, solo, vol, pan, verb, inst, oct, amp, drive, tone })
  play({ studio }) / stop() / hit(soundId) / exportMaster({ section, realAmps })
  sounds(kind?) / hz("A2") / signatures()`;
    },
    songs: () => SONG_LIST.map((s) => `${s.name} (${s.genre})`),
    open(name) { if (!m.loadSong(name)) throw new Error(`no song called ${name}; see songs()`); page.opened?.(name); return api.describe(); },
    // everything about the song in the pad, short enough to read: sections, then each pattern's tracks
    describe() {
      const st = m.state, used = new Set(st.song.flatMap((x) => x.p));
      const lines = [`Song "${st.title || 'untitled'}": ${st.tempo} bpm, swing ${st.swing}, mode ${st.mode}`,
        'Sections: ' + st.song.map((x) => `${x.name || '?'} ${x.p.map((i) => LETTERS[i]).join('')}×${x.n}`).join(', ')];
      st.slots.forEach((P, i) => {
        if (!P.tracks.length && !used.has(i)) return;
        lines.push(`Pattern ${LETTERS[i]}${P.name ? ` "${P.name}"` : ''} (${P.sig}, ${lenOf(P.sig)} steps):`);
        for (const t of P.tracks) lines.push(`  ${t.id.padEnd(22)} ${stepsText(t.steps)}  ${info(t.id)?.name || ''}${t.vol !== 0.8 ? ` vol ${t.vol}` : ''}${t.pan ? ` pan ${t.pan}` : ''}`);
      });
      const mx = Object.entries(st.mix || {}); if (mx.length) lines.push('Mix: ' + mx.map(([k, g]) => `${k} ${JSON.stringify(g)}`).join('; '));
      return lines.join('\n');
    },
    newSong({ tempo = 110, swing = 0, title = 'New song' } = {}) {
      m.stop();
      Object.assign(m.state, { tempo, swing, mode: 'song', title, mix: {}, slots: LETTERS.split('').map(() => fixSlot({})), song: fixSong([{ name: 'Part 1', p: [0], n: 4 }]) });
      m.state.slot = 0; return done();
    },
    pattern(p, { sig, name, tracks } = {}) {
      const i = slotOf(p), P = m.state.slots[i], s = sig || P.sig, n = lenOf(s);
      const list = tracks ? Object.entries(tracks).map(([id, steps]) => (typeof steps === 'string' ? { id, steps } : { id, ...steps })) : P.tracks.map((t) => ({ ...t, steps: stepsText(t.steps) }));
      for (const t of list) if (!info(t.id)) throw new Error(`unknown sound ${t.id}; see sounds()`);
      m.state.slots[i] = fixSlot({ name: name ?? P.name, sig: s, tracks: list.map((t) => ({ vol: 0.8, ...t, steps: Array.from({ length: n }, (_, k) => ({ x: 1, X: 2 }[String(t.steps).replace(/[ |]/g, '')[k]] || 0)) })) });
      return done();
    },
    track(p, id, steps, o = {}) {
      const i = slotOf(p), P = m.state.slots[i];
      if (!info(id)) throw new Error(`unknown sound ${id}; see sounds()`);
      const keep = P.tracks.filter((t) => t.id !== id).map((t) => ({ ...t, steps: stepsText(t.steps) }));
      const old = P.tracks.find((t) => t.id === id) || {};
      return api.pattern(i, { tracks: Object.fromEntries([...keep.map((t) => [t.id, t]), [id, { ...old, ...o, steps: steps ?? stepsText(old.steps || []) }]]) });
    },
    sections(list) {
      m.state.song = fixSong(list.map((x) => ({ name: x.name || '', p: String(x.patterns || x.p || 'A').toUpperCase().split('').map(slotOf), n: x.repeat || x.n || 1 })));
      m.state.mode = 'song'; return done();
    },
    tempo(bpm) { m.state.tempo = Math.max(60, Math.min(240, +bpm || 110)); return done(); },
    swing(v) { m.state.swing = Math.max(0, Math.min(100, +v || 0)); return done(); },
    studioSound(r) { for (const [k, v] of Object.entries(r || {})) if (RIG_CHOICES[k] && RIG_CHOICES[k][v]) m.state.rig[k] = v; return done(); },
    mixGroups: () => m.mixGroups().map((g) => `${g.key}: ${g.name}`),
    mix(key, set) { m.setMix(key, set); page.redraw?.(); return api.describe(); },
    async play({ studio = false } = {}) { await page.play?.({ studio }); return 'playing'; },
    stop() { page.stop?.(); m.stop(); return 'stopped'; },
    hit(id) { page.sound?.(); m.play(id); return id; },
    async exportMaster({ section = null, realAmps = true } = {}) {
      const { exportMaster } = await import('./mixdown.js');
      const i = section == null ? -1 : m.state.song.findIndex((x) => x.name === section);
      const r = await exportMaster(m, { realAmps, bars: i >= 0 ? m.sectionBars(i) : undefined });
      return { url: URL.createObjectURL(r.blob), seconds: r.length, notes: r.notes };
    },
    // every sound by name: drums by id; notes and chords are any "<kind>:<Hz>" (see kinds)
    sounds(kind) {
      const kinds = Object.entries(WORD).map(([k, w]) => `${k}<Hz,...>  ${w}`);
      const named = KITS.flatMap((k) => k.sounds.map(([id, n]) => `${id}  ${n}`));
      return kind ? named.filter((x) => x.startsWith(kind)) : { kinds, drums: named.filter((x) => !/^[a-zA-Z]:/.test(x)), examples: named.filter((x) => /^[a-zA-Z]:/.test(x)).slice(0, 30) };
    },
    signatures: () => Object.entries(SIG_NAMES).map(([k, n]) => `${k}: ${n} (${lenOf(k)} steps)`),
    amps: () => Object.entries(AMP_CHOICES).map(([k, a]) => `${k}: ${a.name}`),
    hz,
    MIX_DEFAULT,
    toWav,
  };
  return api;
}
