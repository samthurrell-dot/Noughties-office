// src/os/drums.js
// The drum pad: sixteen pads to play by hand, and a step sequencer whose tracks you add, remove and
// edit (sound, level, pan, tuning, reverb, mute, solo), in eight patterns A to H, each in its own
// time signature. Patterns loop one at a time, or play as a song: sections (Intro, Verse...) that
// each play a run of patterns a number of times. One machine keeps time for the page; it shows in a
// Studio OS window and in a panel by the drum machine on the desk, and a small player in the corner
// when it plays on after you leave.
// Sounds: the coded kit and synths in sound.js; two drum machines, a real drum kit and real
// instruments (bass, piano, strings, guitar, brass, sax) recorded as samples in sounds/ (sounds/CREDITS.md). Everything is kept in localStorage, so a groove is still there next visit.

import { createSound } from '../sound.js';
import { SONG_BOOK as BOOK, LABELS, buildLabels } from './songs.js';
import { PACK_SONGS } from './packs.js';
import { SCORE_SONGS } from './scores.js';
const SONG_BOOK = [...BOOK, ...PACK_SONGS, ...SCORE_SONGS];   // the library, the band packages' songs, the style pieces (20 Dec 2026)
import { createStudio } from './studio.js';
import { AMP_CHOICES } from './amps.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WORDS = { hihat: 'Hi-hat', cowb: 'Cowbell', tamb: 'Tambourine', stick: 'Sidestick', conga: 'Conga', tom: 'Tom', bongo: 'Bongo', guiro: 'Guiro', cymbal: 'Cymbal' };
const TAIL = { h: 'high', hh: 'higher', m: 'mid', l: 'low', ll: 'lower', lll: 'lowest', alt: '2' };
const nice = (n) => n.split('-').map((p, i) => (i ? TAIL[p] || p : WORDS[p] || p[0].toUpperCase() + p.slice(1))).join(' ');
const LM = ['kick', 'kick-alt', 'snare-h', 'snare-m', 'snare-l', 'clap', 'stick-h', 'stick-m', 'stick-l', 'hihat-closed', 'hihat-closed-short', 'hihat-closed-long', 'hihat-open', 'crash', 'ride',
  'tom-hh', 'tom-h', 'tom-m', 'tom-l', 'tom-ll', 'conga-hh', 'conga-h', 'conga-m', 'conga-l', 'conga-ll', 'conga-lll', 'cabasa', 'tamb', 'cowb'];
const CR = ['kick', 'kick-accent', 'snare', 'snare-accent', 'rim', 'hihat', 'hihat-accent', 'hihat-metal', 'cymbal', 'bongo-h', 'bongo-l', 'conga-l', 'cowbell', 'guiro-short', 'guiro-long', 'tamb-short', 'tamb-long'];

// a chord is the notes of one voicing (Hz): the same chord can be a stab, a held pad or an arpeggio
const CHORDS = [['Am', '220,261.63,329.63'], ['C', '196,261.63,329.63'], ['Dm', '220,293.66,349.23'], ['Em', '164.81,196,246.94'],
  ['E', '164.81,207.65,246.94'], ['F', '174.61,220,261.63'], ['G', '196,246.94,293.66']];
const CHORD_WORD = { Am: 'A minor', Dm: 'D minor', Em: 'E minor' };
const LEADS = [['A', 440], ['C', 523.25], ['D', 587.33], ['E', 659.25], ['G', 783.99], ['A high', 880]];
const CH = Object.fromEntries(CHORDS);

// the real drum kit (AVL Black Pearl): most sounds recorded at five strengths, soft (1) to hard (5)
const AVL = [['kick', 'Kick'], ['snare', 'Snare'], ['sidestick', 'Sidestick'], ['clap', 'Hand clap'], ['hat', 'Hi-hat closed'], ['hat-half', 'Hi-hat half open'], ['hat-pedal', 'Hi-hat pedal'],
  ['tom-hi', 'Tom high'], ['tom-mid', 'Tom mid'], ['tom-floor', 'Floor tom'], ['crash', 'Crash'], ['ride', 'Ride'], ['ride-bell', 'Ride bell'], ['tamb', 'Tambourine'], ['cowbell', 'Cowbell'],
  ['kick-metal', 'Kick, metal click'], ['snare-tight', 'Snare, tight'], ['crash-bright', 'Crash, bright']];   // from the same pack, for the twin-lead metal package
// the recordings are not all equally loud: these bring each drum to a level that sits in a mix
const TRIM = { kick: 0.55, 'tom-hi': 0.75, 'tom-mid': 0.75, 'tom-floor': 0.75, crash: 0.8, 'crash-bright': 0.75, 'snare-tight': 1.1, 'kick-metal': 0.52, hat: 1.5, 'hat-half': 1.2, sidestick: 1.6 };
const LAYERED = new Set(['kick', 'snare', 'hat', 'hat-half', 'tom-hi', 'tom-mid', 'tom-floor', 'crash', 'ride', 'kick-metal', 'snare-tight', 'crash-bright']);
// snare, toms and clap go to the gated plate, the big-then-gone 1980s drum sound
const GATED = /^avl\/(snare|tom|clap|sidestick)/;
// real instruments: the notes recorded for each (the rest are the nearest one, retuned)
const NOTES = { bass: 'E1 G1 As1 Cs2 E2 G2 As2 Cs3 E3 G3 As3 Cs4 E4 G4 As4 Cs5', piano: 'A1 C2 Ds2 Fs2 A2 C3 Ds3 Fs3 A3 C4 Ds4 Fs4 A4 C5 Ds5 Fs5 A5 C6 Ds6 Fs6 A6 C7',
  violin: 'G3 A3 C4 E4 G4 A4 C5 E5 G5 A5 C6 E6 G6 A6 C7', guitar: 'Cs2 E2 Fs2 A2 C3 Ds3 Fs3 A3 C4 Ds4 Fs4 A4 C5 Ds5 Fs5 A5 C6',
  sax: 'Cs3 E3 G3 As3 Cs4 E4 G4 As4 Cs5 E5 G5 A5', trumpet: 'F3 A3 C4 Ds4 F4 G4 As4 D5 F5 A5 C6',
  // the orchestra (20 Dec 2026, sounds/orch, made by tools/studio/prep_orch.py): string sections held and
  // short, horns held and short, tuba, flute, oboe, clarinet, harp and timpani (hits and rolls)
  'orch/vlns': 'G3 A3 B3 D4 Fs4 A4 C5 E5 G5 B5 D6', 'orch/vlnsS': 'G3 A3 B3 D4 Fs4 A4 C5 E5 G5 B5 D6', 'orch/vla': 'C3 D3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6',
  'orch/cello': 'C2 E2 G2 B2 D3 F3 A3 C4 E4 G4 B4 D5 F5', 'orch/celloS': 'C2 E2 G2 B2 D3 F3 A3 C4 E4 G4 B4 D5 F5', 'orch/cbass': 'Fs1 G1 As1 C2 D2 E2 Fs2 Gs2 A2 Cs3 E3 Gs3 B3',
  'orch/horn': 'A1 C2 Ds2 G2 As2 D3 F3 A3 C4 D5 F5', 'orch/hornS': 'A1 C2 Ds2 G2 As2 D3 F3 A3 C4 D5 F5', 'orch/tuba': 'F1 As1 Ds2 F2 As2 D3 F3 As3 D4',
  'orch/flute': 'C4 E4 A4 C5 E5 A5 C6 E6 A6 C7', 'orch/oboe': 'As3 D4 F4 As4 D5 F5 As5 D6 F6', 'orch/clar': 'D3 F3 As3 D4 F4 As4 D5 F5 As5 D6 Fs6',
  // soft players' recordings of the held sounds, for quiet notes (20 Dec)
  'orch/vlnsP': 'G3 A3 B3 D4 Fs4 A4 C5 E5 G5 B5 D6', 'orch/vlaP': 'C3 D3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6', 'orch/celloP': 'C2 E2 G2 B2 D3 F3 A3 C4 E4 G4 B4 D5 F5',
  'orch/cbassP': 'Fs1 G1 As1 C2 D2 E2 Fs2 Gs2 A2 Cs3 E3 Gs3 B3', 'orch/hornP': 'A1 C2 Ds2 G2 As2 D3 F3 A3 C4 D5 F5', 'orch/tubaP': 'F1 As1 Ds2 F2 As2 D3 F3 As3 D4',
  'orch/oboeP': 'As3 D4 F4 As4 D5 F5 As5 D6 F6', 'orch/clarP': 'D3 F3 As3 D4 F4 As4 D5 F5 As5 D6 Fs6',
  'orch/harp': 'B1 D2 F2 A2 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6 F6 A6 B6', 'orch/timp': 'F2 B2 Cs3 D3 F3', 'orch/timpR': 'Fs2 C3 D3 Ds3 F3' };
const SEMI = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 };
const SAMPLED = Object.fromEntries(Object.entries(NOTES).map(([k, v]) => [k, v.split(' ').map((n) => ({ n, m: 12 * (+n.slice(-1) + 1) + SEMI[n.slice(0, -1)] }))]));
const midiOf = (f) => 69 + 12 * Math.log2(f / 440);
const nearest = (inst, m) => SAMPLED[inst].reduce((a, b) => (Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a));
// the instrument and the notes (Hz) each real-instrument sound plays: bass, keys (piano), violins
// (strings), guitar strum, picked guitar, trumpets (brass), sax
const BAND = { 'B:': 'bass', 'K:': 'piano', 'V:': 'violin', 'G:': 'guitar', 'g:': 'guitar', 'T:': 'trumpet', 't:': 'trumpet', 'S:': 'sax', 'X:': 'sax', 'D:': 'guitar', 'R:': 'guitar', 'N:': 'guitar', 'C:': 'guitar' };
const REG = { 'V:': 2, 'T:': 2, 't:': 2, 'g:': 2 };   // strings, brass and picking sit an octave above the chord as written
// the orchestra's kinds, played as written (no octave shift). Held: A: strings (chords), I: violins (a line),
// L: cellos with basses an octave below (a line), H: horns, U: tuba, W: flute, Q: oboe, Y: clarinet,
// Z: timpani (a long note is a roll). Short: i: string spiccato (a line), n: horn stabs (chords). J: harp rings.
const ORCH = ['A:', 'I:', 'L:', 'i:', 'H:', 'n:', 'U:', 'W:', 'Q:', 'Y:', 'J:', 'Z:'];
const ORCH_ONE = ['I:', 'L:', 'i:', 'U:', 'W:', 'Q:', 'Y:', 'J:', 'Z:'];
// which recordings play a note (MIDI m) of an orchestra kind held for len seconds: [instrument, MIDI note, level]
function orchPick(kind, m, len) {
  const short = len != null && len < 0.22;
  switch (kind) {
    case 'A:': return [[m < 48 ? (short ? 'celloS' : 'cello') : m < 55 ? (short ? 'celloS' : 'vla') : short ? 'vlnsS' : 'vlns', m, 1]];
    case 'I:': return [[short ? 'vlnsS' : m < 55 ? 'vla' : 'vlns', m, 1]];
    case 'L:': return short || m - 12 < 30 ? [[short ? 'celloS' : 'cello', m, 1]] : [['cello', m, 1], ['cbass', m - 12, 0.7]];
    case 'i:': return [[m < 52 ? 'celloS' : 'vlnsS', m, 1]];
    case 'H:': return [[short ? 'hornS' : 'horn', m, 1]];
    case 'n:': return [['hornS', m, 1]];
    case 'U:': return [['tuba', m, 1]];
    case 'W:': return [['flute', m, 1]];
    case 'Q:': return [['oboe', m, 1]];
    case 'Y:': return [['clar', m, 1]];
    case 'J:': return [['harp', m, 1]];
    case 'Z:': return [[len != null && len >= 0.45 ? 'timpR' : 'timp', m, 1]];
  }
  return [];
}
// Better recordings for the studio pass (the Live sound never uses them), each folder: instrument ->
// ['<midi>-<p|m|f>-<length>', ...] plus '_tune' (cents out of tune, put right as they play):
// - sounds/iowa/ (round 20): University of Iowa recordings, free without restriction, in this repo
//   (tools/studio/prep_iowa.py). Long notes as really played; every other semitone; held versions only ('z').
// - sounds/private/ (round 19): Philharmonia Orchestra recordings, PRIVATE renders only. Their terms allow them
//   in music but not shared as they are, so the folder is never in git (tools/studio/prep_phil.py, phil_sustain.py).
//   Real short notes (lengths a-f) and held versions ('z'). Without the folder nothing changes.
// A held note plays the Iowa recording first (a real long note), a short one the Philharmonia's (a real short note).
// [recording, its level, level kept on the VSCO section under it, kinds it plays in (all if none)]
const PRIV_OF = { flute: ['flute', 1, 0], oboe: ['oboe', 1, 0], clar: ['clarinet', 1, 0], horn: ['horn', 1, 0.6], hornS: ['horn', 1, 0.6],
  cello: ['cello', 0.75, 0.6], celloS: ['cello', 0.75, 0.6], cbass: ['bass', 0.7, 0.5], tuba: ['tuba', 1, 0.35],
  vlns: ['violin', 0.6, 0.8, ['I:']], vla: ['viola', 0.6, 0.8, ['I:']] };   // a solo violin leading the violin section's line, not in its chords
const PRIV_GAIN = { flute: 1.9, oboe: 1.55, clarinet: 1.7, horn: 1.65, cello: 1.5, bass: 1.65, tuba: 2.3, violin: 0.86, viola: 1.6 };   // each loud recording matched to the VSCO level (measured 20 Dec)
const TIER_GAIN = { f: 1, m: 2.2, p: 3 };   // the step's own level already sets how loud: the softer recordings bring their tone, not a second drop
let ORCH_TUNE = {};
// how far each VSCO recording is out of tune, in cents (measured by tools/studio/orch_tune.py), put right as it plays
const orchTuneReady = fetch('sounds/orch/tune.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((t) => (ORCH_TUNE = t));
const LIBS = { iowa: null, private: null };
const libLoad = (name) => fetch(`sounds/${name}/index.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((ix) => {
  if (!ix) return null;
  const lib = { tune: ix._tune || {}, by: {} };
  for (const [inst, keys] of Object.entries(ix)) {
    if (inst.startsWith('_')) continue;
    const by = (lib.by[inst] = new Map());
    for (const k of keys) { const [m, t, l] = k.split('-'); const e = by.get(+m) || by.set(+m, {}).get(+m); (e[t] ||= []).push(l); }
  }
  return (LIBS[name] = lib);
});
const privReady = Promise.all([libLoad('iowa'), libLoad('private')]).then((ls) => ls.some(Boolean));
const LENS = 'abcdef';
// the file for MIDI m played at strength tier ('p', 'm', 'f') for len seconds (null: short), or null.
// A held note (len Infinity) plays a held version ('z'): the player's own start and a steady tone for as long
// as it needs, never a short note fading away (Sam: the oboe sounded plucked)
function libFile(name, inst, m, tier, len) {
  const by = LIBS[name]?.by[inst]; if (!by) return null;
  let best = null;
  for (const mm of by.keys()) if (Math.abs(mm - m) <= 2 && (best == null || Math.abs(mm - m) < Math.abs(best - m))) best = mm;
  if (best == null) return null;
  const e = by.get(best), t = e[tier] ? tier : e.m ? 'm' : Object.keys(e)[0], ls = e[t];
  const at = (l) => ({ url: `sounds/${name}/${inst}/${best}-${t}-${l}.mp3`, m: best, tune: LIBS[name].tune[`${inst}/${best}-${t}-${l}`] || 0 });
  if (len === Infinity && ls.includes('z')) return at('z');
  const want = len == null || len < 0.35 ? 0 : len < 0.75 ? 1 : len < 1.25 ? 2 : len < 2 ? 3 : 4;
  return at(ls.filter((x) => LENS.indexOf(x) >= want).sort()[0] || ls.slice().sort().pop());
}
const privFile = (inst, m, tier, len) => (len === Infinity ? ['iowa', 'private'] : ['private', 'iowa']).reduce((f, n) => f || libFile(n, inst, m, tier, len), null);
function privUrls(id, pitch = 0) {
  const kind = id.slice(0, 2); if (!ORCH.includes(kind) || id.endsWith('stop')) return [];
  const semis = Math.pow(2, pitch / 12), out = new Set();
  for (const f of id.slice(2).split(',')) for (const len of [1, 0.1]) for (const [inst, mm] of orchPick(kind, midiOf(+f * semis), len)) {
    const pv = PRIV_OF[inst]; if (!pv || (pv[3] && !pv[3].includes(kind))) continue;
    for (const tier of 'pmf') for (const l of [null, 0.5, 1, 1.5, 3, Infinity]) { const x = privFile(pv[0], Math.round(mm), tier, l); if (x) out.add(x.url); }
  }
  return [...out];
}
const ORCH_FEEL = {   // fade in, release, level for each kind
  'A:': [0.06, 0.45, 0.55], 'I:': [0.03, 0.35, 0.85], 'L:': [0.03, 0.35, 0.7], 'i:': [0, 0.08, 0.35], 'H:': [0.02, 0.3, 0.42], 'n:': [0, 0.1, 0.6],
  'U:': [0.02, 0.25, 0.5], 'W:': [0.03, 0.25, 0.45], 'Q:': [0.03, 0.25, 0.6], 'Y:': [0.03, 0.25, 0.45], 'J:': [0, 0.6, 0.95], 'Z:': [0, 0.6, 0.75] };   // levels measured to sit together (20 Dec)

export const KITS = [
  { id: 'synth', name: 'Studio synth (made in code)', sounds: [['kick', 'Kick'], ['snare', 'Snare'], ['hat', 'Hat'], ['open_hat', 'Open hat'], ['clap', 'Clap'], ['tom_low', 'Low tom'], ['tom_high', 'High tom'], ['rim', 'Rim'], ['cowbell', 'Cowbell']] },
  { id: 'lm-2', name: 'LinnDrum LM-2 (samples)', sounds: LM.map((n) => ['lm-2/' + n, nice(n)]) },
  { id: 'cr-78', name: 'Roland CR-78 (samples)', sounds: CR.map((n) => ['cr-78/' + n, nice(n)]) },
  { id: 'keys', name: 'Bass and chord stabs (made in code)', sounds: [['b:55', 'Bass A'], ['b:65.41', 'Bass C'], ['b:73.42', 'Bass D'], ['b:82.41', 'Bass E'], ['b:87.31', 'Bass F'], ['b:98', 'Bass G'],
    ...CHORDS.map(([n, f]) => ['c:' + f, CHORD_WORD[n] || n]), ['c:220,277.18,329.63', 'A major']] },
  { id: 'neon', name: 'Pads, arpeggios and leads (made in code)', sounds: [...CHORDS.map(([n, f]) => ['p:' + f, 'Pad ' + n]), ...CHORDS.map(([n, f]) => ['a:' + f, 'Arp ' + n]),
    ...LEADS.map(([n, f]) => ['l:' + f, 'Lead ' + n]), ...LEADS.map(([n, f]) => ['M:' + f, 'Big lead ' + n])] },
  { id: 'avl', name: 'Real drum kit: Pearl drums, Sabian cymbals (samples)', sounds: AVL.map(([n, name]) => ['avl/' + n, name]) },
  { id: 'band', name: 'Real instruments (samples)', sounds: [['B:55', 'Bass guitar A'], ['B:65.41', 'Bass guitar C'], ['B:73.42', 'Bass guitar D'], ['B:82.41', 'Bass guitar E'], ['B:87.31', 'Bass guitar F'], ['B:98', 'Bass guitar G'],
    ...[['K:', 'Piano'], ['V:', 'Strings'], ['G:', 'Guitar strum'], ['g:', 'Guitar picking'], ['T:', 'Brass stab']].flatMap(([k, w]) => CHORDS.map(([n, f]) => [k + f, `${w} ${n}`])),
    ...LEADS.map(([n, f]) => ['S:' + f, 'Sax ' + n])] },
  { id: 'rock', name: 'Drive guitar, organ and electric piano', sounds: [
    ...[['E', 82.41], ['G', 98], ['A', 110], ['B', 123.47], ['C', 130.81], ['D', 146.83]].map(([n, f]) => ['D:' + [f, f * 1.5, f * 2].map((x) => +x.toFixed(2)).join(','), 'Drive guitar ' + n + '5']),
    ...LEADS.map(([n, f]) => ['R:' + f, 'Lead guitar ' + n]),
    ...LEADS.map(([n, f]) => ['N:' + f / 2, 'Clean guitar ' + n]),
    ...CHORDS.map(([n, f]) => ['C:' + f, 'Guitar chop ' + n]), ...CHORDS.map(([n, f]) => ['O:' + f, 'Organ ' + n]), ...CHORDS.map(([n, f]) => ['E:' + f, 'Electric piano ' + n])] },
  { id: 'orch', name: 'Orchestra: strings, horns, winds, harp, timpani (samples)', sounds: [
    ['orch/bassdrum', 'Bass drum'], ['orch/bassdrum-soft', 'Bass drum, soft'], ['orch/cymbals', 'Clash cymbals'], ['orch/cymbals-soft', 'Clash cymbals, soft'], ['orch/swell', 'Cymbal swell'],
    ['orch/snare', 'Concert snare'], ['orch/snare-soft', 'Concert snare, soft'], ['orch/roll', 'Snare roll'], ['orch/gong', 'Gong'],
    ...[['D', 73.42], ['E', 82.41], ['G', 98], ['A', 110], ['B', 123.47]].map(([n, f]) => ['Z:' + f, 'Timpani ' + n]),
    ...CHORDS.map(([n, f]) => ['A:' + f, 'Orchestra strings ' + n]), ...CHORDS.map(([n, f]) => ['H:' + f, 'Horns ' + n]), ...CHORDS.map(([n, f]) => ['n:' + f, 'Horn stab ' + n]),
    ...LEADS.map(([n, f]) => ['I:' + f, 'Violins ' + n]), ...LEADS.map(([n, f]) => ['W:' + f, 'Flute ' + n]), ...LEADS.map(([n, f]) => ['Q:' + f, 'Oboe ' + n])] },
];
const INFO = {};
for (const k of KITS) for (const [id, name] of k.sounds) INFO[id] = { name, kit: k.id };
const IN_KITS = new Set(Object.keys(INFO));
// any note or chord can be a sound, not only those in the lists: "K:146.83,174.61,220,261.63" is a
// piano chord (D F A C). The songs name the chords they use (Dm7); others are named by their notes.
const WORD = { 'b:': 'Synth bass', 'c:': 'Stab', 'p:': 'Pad', 'a:': 'Arp', 'l:': 'Lead', 'B:': 'Bass guitar', 'K:': 'Piano', 'V:': 'Strings', 'G:': 'Guitar strum', 'g:': 'Guitar picking',
  'T:': 'Brass', 'S:': 'Sax', 'X:': 'Tenor sax', 'M:': 'Big lead', 'D:': 'Drive guitar', 'R:': 'Lead guitar', 'N:': 'Clean guitar', 'C:': 'Guitar chop', 'O:': 'Organ', 'E:': 'Electric piano',
  't:': 'Brass stab', 'A:': 'Orchestra strings', 'I:': 'Violins', 'L:': 'Cellos and basses', 'i:': 'Strings, short', 'H:': 'Horns', 'n:': 'Horn stabs', 'U:': 'Tuba', 'W:': 'Flute', 'Q:': 'Oboe', 'Y:': 'Clarinet', 'J:': 'Harp', 'Z:': 'Timpani' };
const KIT_OF_KIND = { 'b:': 'keys', 'c:': 'keys', 'p:': 'neon', 'a:': 'neon', 'l:': 'neon', 'M:': 'neon', 'D:': 'rock', 'R:': 'rock', 'N:': 'rock', 'C:': 'rock', 'O:': 'rock', 'E:': 'rock',
  ...Object.fromEntries(ORCH.map((k) => [k, 'orch'])) };
const NOTE_NAME = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const noteName = (f) => { const m = Math.round(69 + 12 * Math.log2(f / 440)); return NOTE_NAME[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); };
let labelled = false;
function info(id) {
  if (INFO[id]) return INFO[id];
  if (typeof id !== 'string') return null;
  const kind = id.slice(0, 2), fs = id.slice(2).split(',').map(Number);
  if (id.slice(2) === 'stop' && WORD[kind]) return (INFO[id] = { name: `${WORD[kind]}: stop`, kit: KIT_OF_KIND[kind] || 'band' });
  if (!WORD[kind] || !fs.length || fs.length > 7 || fs.some((f) => !Number.isFinite(f) || f < 20 || f > 4200)) return null;
  if (!labelled) { labelled = true; buildLabels(); }
  const name = `${WORD[kind]} ${LABELS.get(id.slice(2)) || fs.map(noteName).join(' ')}`;
  return (INFO[id] = { name, kit: KIT_OF_KIND[kind] || 'band' });
}
const kitOf = (id) => info(id)?.kit || 'synth';
const SHORT = { synth: 'Synth', 'lm-2': 'Linn', 'cr-78': 'CR-78', keys: 'Keys', neon: 'Neon', avl: 'Kit', band: 'Band', rock: 'Rock', orch: 'Orch' };
// these hold until the next note of their kind in the pattern (one player each), not for a fixed time
const HELD = ['b:', 'p:', 'l:', 'M:', 'B:', 'K:', 'V:', 'G:', 'S:', 'X:', 'D:', 'R:', 'N:', 'O:', 'E:', 'A:', 'I:', 'L:', 'H:', 'U:', 'W:', 'Q:', 'Y:', 'Z:'];
const PICKED = ['a:', 'g:'];   // one note of the chord per step, in turn

// pads 1 to 9 come from the chosen kit; the last seven are always bass notes and chords
const PAD_KITS = {
  synth: ['kick', 'snare', 'hat', 'open_hat', 'clap', 'tom_low', 'tom_high', 'rim', 'cowbell'],
  'lm-2': ['lm-2/kick', 'lm-2/snare-m', 'lm-2/hihat-closed', 'lm-2/hihat-open', 'lm-2/clap', 'lm-2/tom-l', 'lm-2/tom-h', 'lm-2/stick-m', 'lm-2/cowb'],
  avl: ['avl/kick', 'avl/snare', 'avl/hat', 'avl/hat-half', 'avl/clap', 'avl/tom-floor', 'avl/tom-hi', 'avl/sidestick', 'avl/cowbell'],
  'cr-78': ['cr-78/kick', 'cr-78/snare', 'cr-78/hihat', 'cr-78/cymbal', 'cr-78/guiro-short', 'cr-78/bongo-l', 'cr-78/bongo-h', 'cr-78/rim', 'cr-78/cowbell'],
};
const PAD_KEYS = ['1', '2', '3', '4', 'Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];
const PAD_TAIL = ['b:55', 'b:65.41', 'b:73.42', 'c:' + CH.Am, 'c:' + CH.G, 'c:' + CH.F, 'c:' + CH.E];
// "This song's sounds": the song's drums (up to 8, most used first), then its notes and chords
// (most used first), so the pads play along in the song's own sounds
function songPads(state) {
  const count = new Map();
  for (const P of state.slots) for (const t of P.tracks) { const n = t.steps.filter((v) => v).length; if (n) count.set(t.id, (count.get(t.id) || 0) + n); }
  const by = (f) => [...count.entries()].filter(([id]) => f(id)).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const drums = by((id) => !/^[a-zA-Z]:/.test(id)).slice(0, 8), notes = by((id) => /^[a-zA-Z]:/.test(id) && !id.endsWith('stop'));
  const out = [...drums, ...notes].slice(0, 16);
  for (const id of padIds('synth')) { if (out.length >= 16) break; if (!out.includes(id)) out.push(id); }
  return out;
}
const padIds = (kit, state = null) => (kit === 'song' && state ? songPads(state) : [...(PAD_KITS[kit] || PAD_KITS.synth), ...PAD_TAIL]);
const PAD_KIT_NAMES = { song: "This song's own sounds" };

// time signatures: a step is a sixteenth note; the groups are where the bar's beats fall
// "swing" bars split each beat in three (triplet eighths), so swung notes sit exactly; "two bars"
// patterns hold two bars of 4/4, for lines that do not repeat every bar
const SIGS = { '4/4': [4, 4, 4, 4], '3/4': [4, 4, 4], '5/4': [4, 4, 4, 4, 4], '6/8': [6, 6], '7/8': [4, 4, 6],
  '2/4': [4, 4], '6/4': [4, 4, 4, 4, 4, 4], '7/4': [4, 4, 4, 4, 4, 4, 4], '5/8': [6, 4], '9/8': [4, 4, 4, 6], '11/8': [6, 6, 6, 4], '13/8': [6, 6, 6, 4, 4],
  '15/16': [4, 4, 4, 3], '12/8': [6, 6, 6, 6], '4/4 two bars': [4, 4, 4, 4, 4, 4, 4, 4],
  '4/4 swing': [3, 3, 3, 3], '3/4 swing': [3, 3, 3], '5/4 swing': [3, 3, 3, 3, 3], '4/4 swing two bars': [3, 3, 3, 3, 3, 3, 3, 3] };
const SIG_NAMES = { '4/4': '4/4', '3/4': '3/4 waltz', '5/4': '5/4', '6/8': '6/8 lilt', '7/8': '7/8 odd', '2/4': '2/4 short bar', '6/4': '6/4', '7/4': '7/4',
  '5/8': '5/8', '9/8': '9/8', '11/8': '11/8', '13/8': '13/8', '15/16': '15/16', '12/8': '12/8', '4/4 two bars': '4/4, two bars',
  '4/4 swing': '4/4 swing', '3/4 swing': '3/4 jazz waltz', '5/4 swing': '5/4 swing', '4/4 swing two bars': '4/4 swing, two bars' };
const lenOf = (sig) => (SIGS[sig] || SIGS['4/4']).reduce((a, b) => a + b, 0);
const startsOf = (sig) => { const s = new Set(); let k = 0; for (const g of SIGS[sig] || SIGS['4/4']) { s.add(k); k += g; } return s; };
// steps to a beat: four (sixteenths) or three (swing); the time signature written in a MIDI file
const divOf = (sig) => (/swing/.test(sig) ? 3 : 4);
const midiSig = (sig) => { const [nu, de] = sig.split(' ')[0].split('/').map(Number); return [nu, de]; };

export const LETTERS = 'ABCDEFGHIJKLMNOP';
const NS = LETTERS.length, MAX_TRACKS = 64, MAX_SECS = 24;
const clamp = (v, a, b, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d);
const T = (id, s = '', o = {}) => {
  const c = s.replace(/ /g, '');
  return { id, vol: 0.8, pan: 0, pitch: 0, verb: 0, mute: false, solo: false, ...o, steps: Array.from({ length: c.length || 16 }, (_, k) => ({ x: 1, X: 2 }[c[k]] || 0)) };
};
const PRESETS = {
  'Starter groove': { tempo: 112, swing: 0, tracks: () => [T('kick', 'x.....x.x..x....'), T('snare', '....x.......x...'), T('hat', 'x.x.x.x.x.x.x.x.', { vol: 0.6 }), T('clap', '............x...', { vol: 0.6 })] },
  'LinnDrum funk': { tempo: 104, swing: 20, tracks: () => [T('lm-2/kick', 'X..x..x...X..x..'), T('lm-2/snare-m', '....X..x.x..X...'), T('lm-2/hihat-closed-short', 'xxXxxxXxxxXxxxXx', { vol: 0.55 }),
    T('lm-2/hihat-open', '..............x.', { vol: 0.5 }), T('lm-2/conga-m', '...x..x....x.x..', { vol: 0.55, pan: -0.4 }), T('lm-2/cabasa', 'x.x.x.x.x.x.x.x.', { vol: 0.45, pan: 0.5 })] },
  'CR-78 bossa nova': { tempo: 122, swing: 0, tracks: () => [T('cr-78/kick', 'x..xx..xx..xx..x'), T('cr-78/rim', 'x..x..x...x..x..', { vol: 0.7 }), T('cr-78/hihat', 'xxxxxxxxxxxxxxxx', { vol: 0.45 }),
    T('cr-78/bongo-h', '..x...x...x...x.', { vol: 0.55, pan: 0.4 }), T('cr-78/guiro-short', 'x...x...x...x...', { vol: 0.45, pan: -0.4 })] },
  'Four on the floor': { tempo: 124, swing: 0, tracks: () => [T('lm-2/kick', 'X...X...X...X...'), T('lm-2/clap', '....x.......x...', { vol: 0.7 }), T('lm-2/hihat-closed', 'xx.xxx.xxx.xxx.x', { vol: 0.45, pan: 0.2 }),
    T('lm-2/hihat-open', '..x...x...x...x.', { vol: 0.5, pan: 0.2 }), T('b:55', 'x..x..x...x..x..', { vol: 0.65 })] },
  'Boom bap': { tempo: 88, swing: 45, tracks: () => [T('kick', 'X.....x..xX.....'), T('snare', '....X.......X...'), T('lm-2/hihat-closed', 'x.x.x.x.x.x.x.x.', { vol: 0.55 }),
    T('cr-78/tamb-short', '....x.......x...', { vol: 0.4, pan: 0.3 }), T('c:' + CH.Am, 'x.........x.....', { vol: 0.45 })] },
  'Waltz (3/4)': { tempo: 132, swing: 0, sig: '3/4', tracks: () => [T('lm-2/kick', 'X...........'), T('lm-2/hihat-closed', '....x...x...', { vol: 0.5 }), T('b:55', 'x...........', { vol: 0.7 }),
    T('c:' + CH.Am, '....x...x...', { vol: 0.4 }), T('lm-2/tamb', '....x...x...', { vol: 0.3, pan: 0.4 })] },
  '6/8 shuffle': { tempo: 92, swing: 0, sig: '6/8', tracks: () => [T('lm-2/kick', 'X.....x...x.'), T('lm-2/snare-m', '......X.....', { verb: 0.3 }), T('lm-2/hihat-closed', 'x.x.x.x.x.x.', { vol: 0.5, pan: 0.2 }),
    T('lm-2/ride', 'x.....x.....', { vol: 0.35, pan: -0.3 })] },
  '7/8 odd one': { tempo: 118, swing: 0, sig: '7/8', tracks: () => [T('lm-2/kick', 'X.......X.....'), T('lm-2/snare-m', '....X......X..'), T('lm-2/hihat-closed', 'x.x.x.x.x.x.x.', { vol: 0.5 }),
    T('cr-78/cowbell', 'x...x...x.....', { vol: 0.3, pan: 0.4 })] },
  'Empty': { tracks: () => [] },
};
// how busy a random row is, by what the sound is
const busy = (id) => (/hat|hihat|cabasa|tamb|shaker|ride/.test(id) ? 0.55 : /kick/.test(id) ? 0.28 : /snare|clap/.test(id) ? 0.18 : /^[ag]:/.test(id) ? 0.6 : 0.22);

// ---- songs: all eight patterns and the sections that play them
const BASS = { Am: ['b:55', 12], F: ['b:87.31', 0], C: ['b:65.41', 12], G: ['b:98', 0], Dm: ['b:73.42', 0], Em: ['b:82.41', 0], E: ['b:82.41', 0] };
const LEAD = Object.fromEntries(LEADS.map(([n, f]) => [n, 'l:' + f]));
// two chords to a bar: x is eight steps for the first half, then the same for the second
const halves = (a, b, x, mk) => [mk(a, x + '........'), mk(b, '........' + x)];
// "Neon Rain": the four-on-the-floor groove grown into night-drive synthwave, A minor, Am F C G
function neonRain() {
  const pad = (v) => (c, s) => T('p:' + CH[c], s, { vol: v, verb: 0.5 });
  const arp = (v) => (c, s) => T('a:' + CH[c], s, { vol: v, pan: 0.2, verb: 0.35 });
  const bass = (c, s) => T(BASS[c][0], s, { vol: 0.75, pitch: BASS[c][1] });
  const lead = ([n, s]) => T(LEAD[n], s, { vol: 0.55, pan: -0.1, verb: 0.45 });
  const kick = (s = 'X...X...X...X...', vol = 1) => T('lm-2/kick', s, { vol });
  const hats = () => [T('lm-2/hihat-closed', 'xx.xxx.xxx.xxx.x', { vol: 0.4, pan: 0.25 }), T('lm-2/hihat-open', '..x...x...x...x.', { vol: 0.38, pan: 0.25 })];
  const clap = () => T('lm-2/clap', '....x.......x...', { vol: 0.5, verb: 0.3 });
  const intro = (a, b) => [kick('x.......x.......', 0.55), T('lm-2/hihat-closed-short', 'x.x.x.x.x.x.x.x.', { vol: 0.3, pan: 0.3 }),
    ...halves(a, b, 'x.......', pad(0.85)), ...halves(a, b, 'xxxxxxxx', arp(0.4))];
  const verse = (a, b, fill) => [kick(), clap(), ...hats(), ...halves(a, b, 'x.x.x.x.', bass), ...halves(a, b, 'x.......', pad(0.5)),
    ...(fill ? [T('lm-2/tom-h', '............xx..', { vol: 0.7, pan: -0.3, verb: 0.4 }), T('lm-2/tom-m', '..............x.', { vol: 0.7, verb: 0.4 }), T('lm-2/tom-l', '...............x', { vol: 0.75, pan: 0.3, verb: 0.4 })] : [])];
  const chorus = (a, b, crash, tune) => [kick(), T('lm-2/snare-m', '....X.......X...', { vol: 0.75, verb: 0.55 }), clap(), ...hats(),
    ...(crash ? [T('lm-2/crash', 'X...............', { vol: 0.5, verb: 0.3 })] : []),
    ...halves(a, b, 'xxXxxxXx', bass), ...halves(a, b, 'x.......', pad(0.7)), ...halves(a, b, 'xxxxxxxx', arp(0.42)), ...tune.map(lead)];
  const slots = [
    ['Intro 1', intro('Am', 'F')], ['Intro 2', intro('C', 'G')],
    ['Verse 1', verse('Am', 'F')], ['Verse 2', verse('C', 'G', true)],
    ['Chorus 1', chorus('Am', 'F', true, [['E', 'X.x.............'], ['D', '...x............'], ['C', '......x.....x...'], ['A', '..........x.....']])],
    ['Chorus 2', chorus('C', 'G', false, [['G', 'X.x.............'], ['E', '...x............'], ['D', '......x.......x.'], ['C', '..........x.....']])],
    ['Break', [kick('X.......X.......', 0.9), T('lm-2/snare-m', '........X.......', { vol: 0.75, verb: 0.75 }),
      ...halves('Dm', 'Em', 'x..x..x.', bass), ...halves('Dm', 'Em', 'x.......', pad(0.7)), ...halves('Dm', 'Em', 'xxxxxxxx', arp(0.38))]],
    ['Build', [kick(), T('lm-2/snare-m', '....x...x.x.xXXX', { vol: 0.7, verb: 0.5 }), T('lm-2/hihat-closed', 'x.x.x.x.xxxxxxxx', { vol: 0.35, pan: 0.25 }),
      ...halves('Dm', 'E', 'x.x.x.x.', bass), ...halves('Dm', 'E', 'x.......', pad(0.7)), ...halves('Dm', 'E', 'xxxxxxxx', arp(0.42))]],
  ].map(([name, tracks]) => ({ name, sig: '4/4', tracks }));
  const song = [['Intro', [0, 1], 2], ['Verse', [2, 3], 4], ['Chorus', [4, 5], 4], ['Break', [6, 7], 2], ['Chorus', [4, 5], 4], ['Outro', [0, 1], 2]]
    .map(([name, p, n]) => ({ name, p, n }));
  return { tempo: 116, swing: 0, slots, song };
}
// the same song for a band: real drums with gated reverb on the snare, bass guitar, piano, strings,
// picked and strummed electric guitar, brass stabs and a sax on the tune
function neonRainBand() {
  const C = (k, v, o = {}) => (c, s) => T(k + CH[c], s, { vol: v, ...o });
  const strings = (v) => C('V:', v, { verb: 0.45, pan: -0.15 });
  const pick = (v) => C('g:', v, { verb: 0.4, pan: 0.35 });
  const piano = (v) => C('K:', v, { verb: 0.3, pan: -0.25 });
  const strum = (v) => C('G:', v, { verb: 0.2, pan: 0.4 });
  const brass = (v) => C('T:', v, { verb: 0.35, pan: -0.3 });
  const bass = (c, s) => T('B:' + BASS[c][0].slice(2), s, { vol: 0.85, pitch: BASS[c][1] });
  const sax = ([n, s]) => T('S:' + LEADS.find((l) => l[0] === n)[1], s, { vol: 0.7, pitch: -12, pan: 0.05, verb: 0.4 });
  const kick = (s = 'X...X...X...X...', vol = 0.95) => T('avl/kick', s, { vol });
  const snare = (s = '....X.......X...', vol = 0.8) => T('avl/snare', s, { vol, verb: 0.55 });
  const hat = (s = 'x.x.x.x.x.x.x.x.', vol = 0.45) => T('avl/hat', s, { vol, pan: 0.3 });
  const fill = () => [T('avl/tom-hi', '............Xx..', { vol: 0.75, pan: -0.3, verb: 0.45 }), T('avl/tom-mid', '..............X.', { vol: 0.75, verb: 0.45 }), T('avl/tom-floor', '...............X', { vol: 0.8, pan: 0.3, verb: 0.45 })];
  const intro = (a, b) => [kick('x.......x.......', 0.6), T('avl/ride', 'x.x.x.x.x.x.x.x.', { vol: 0.35, pan: -0.35 }),
    ...halves(a, b, 'x.......', strings(0.8)), ...halves(a, b, 'xxxxxxxx', pick(0.55))];
  const verse = (a, b, f) => [kick(), snare(), hat('x.xxx.xxx.xxx.xx'), T('avl/hat-half', '..x.......x.....', { vol: 0.35, pan: 0.3 }),
    ...halves(a, b, 'x.x.x.x.', bass), ...halves(a, b, 'x..x..x.', piano(0.6)), ...halves(a, b, 'x.......', strings(0.45)), ...(f ? fill() : [])];
  const chorus = (a, b, crash, tune) => [kick(), snare('....X.......X...', 0.9), hat('xxXxxxXxxxXxxxXx', 0.4),
    ...(crash ? [T('avl/crash', 'X...............', { vol: 0.6, verb: 0.3 })] : [T('avl/hat-half', '..x...x...x...x.', { vol: 0.3, pan: 0.3 })]),
    ...halves(a, b, 'xxXxxxXx', bass), ...halves(a, b, 'x.......', strings(0.6)), ...halves(a, b, 'x.x.x.xx', strum(0.6)), ...halves(a, b, '...x..x.', brass(0.5)), ...tune.map(sax)];
  const slots = [
    ['Intro 1', intro('Am', 'F')], ['Intro 2', intro('C', 'G')],
    ['Verse 1', verse('Am', 'F')], ['Verse 2', verse('C', 'G', true)],
    ['Chorus 1', chorus('Am', 'F', true, [['E', 'X.x.............'], ['D', '...x............'], ['C', '......x.....x...'], ['A', '..........x.....']])],
    ['Chorus 2', chorus('C', 'G', false, [['G', 'X.x.............'], ['E', '...x............'], ['D', '......x.......x.'], ['C', '..........x.....']])],
    ['Break', [kick('X.......X.......', 0.85), snare('........X.......', 0.9), T('avl/sidestick', '....x.......x.x.', { vol: 0.4, pan: -0.2 }),
      ...halves('Dm', 'Em', 'x..x..x.', bass), ...halves('Dm', 'Em', 'x.......', strings(0.7)), ...halves('Dm', 'Em', 'xxxxxxxx', pick(0.5)), ...halves('Dm', 'Em', 'x.......', piano(0.5))]],
    ['Build', [kick(), snare('....x...x.x.xXXX', 0.75), hat('x.x.x.x.xxxxxxxx', 0.4), T('avl/crash', '...............X', { vol: 0.45 }),
      ...halves('Dm', 'E', 'x.x.x.x.', bass), ...halves('Dm', 'E', 'x.......', strings(0.75)), ...halves('Dm', 'E', 'x.x.x.x.', strum(0.5)), ...halves('Dm', 'E', 'x.....x.', brass(0.45))]],
  ].map(([name, tracks]) => ({ name, sig: '4/4', tracks }));
  return { tempo: 116, swing: 0, slots, song: neonRain().song.map((x) => ({ ...x })) };
}
const SONGS = { 'Neon Rain (80s synthwave)': neonRain, 'Neon Rain (real band)': () => ({ ...neonRainBand(), rig: { bassStyle: 'pick', bassTuning: 'standard', guitarAmp: 'clean', guitarTuning: 'standard' } }) };
// the bass guitar brought down in the guitar-led songs (Sam, 22 Dec: he likes a loud bass, but in Last Train Home
// and the other rock songs it was too far forward for the song). Measured bass against the whole studio mix:
// Last Train Home -4.4 dB, Cathedral -5.5, Paper Boats -3.8, Rusty Gate -4.0, Harbour of Ashes -2.5 (bass-led
// by design, so only a little). Seven Wrong Doors and Lydian Clockwork are being rewritten and set their own.
const BASS_TRIM = { 'Last Train Home': 0.6, 'Cathedral of Gears': 0.75, 'The Lantern Keeper': 0.75, 'Tapping on Glass': 0.8, 'Paper Boats': 0.7,
  'Rusty Gate': 0.7, 'Summer Static': 0.85, 'Neon Rain (real band)': 0.8, 'Harbour of Ashes': 0.85, 'Applause for the Understudy': 0.75 };
for (const s of SONG_BOOK) {
  const k = BASS_TRIM[s.name], make = s.make;
  SONGS[s.name] = !k ? make : () => { const x = make(); for (const P of x.slots) for (const t of P.tracks) if (t.id.startsWith('B:')) t.vol = +((t.vol ?? 1) * k).toFixed(3); return x; };
}
// every song with its genre and a line about it, for the song library on the drum pad page
export const SONG_LIST = [
  { name: 'Neon Rain (80s synthwave)', genre: 'Synthwave', about: 'The first song: a night drive in A minor, all synths and a LinnDrum.' },
  { name: 'Neon Rain (real band)', genre: 'Synthwave', about: 'The same song for a real band: drums with gated reverb, bass guitar, strings and sax.' },
  ...SONG_BOOK.map(({ name, genre, about }) => ({ name, genre, about })),
];

// ---- what is kept between visits
const STORE = 'studio-drums-v3', OLD = 'studio-drums-v2';
const fixTrack = (t, n) => ({ id: t.id, vol: clamp(t.vol, 0, 1.25, 0.8), pan: clamp(t.pan, -1, 1, 0), pitch: clamp(t.pitch, -12, 12, 0), verb: clamp(t.verb, 0, 1, 0),
  mute: !!t.mute, solo: !!t.solo, steps: Array.from({ length: n }, (_, k) => ([1, 2].includes(t.steps[k]) ? t.steps[k] : 0)) });
function fixSlot(p) {
  const sig = SIGS[p?.sig] ? p.sig : '4/4', n = lenOf(sig);
  return { name: typeof p?.name === 'string' ? p.name.slice(0, 20) : '', sig,
    tracks: (Array.isArray(p?.tracks) ? p.tracks : []).filter((t) => t && info(t.id) && Array.isArray(t.steps)).slice(0, MAX_TRACKS).map((t) => fixTrack(t, n)) };
}
// how the bass and guitar are played on the studio pass ("the rig"): each song sets one; you can change it
export const RIG_CHOICES = {
  bassStyle: { finger: 'Fingers', pick: 'Pick', muted: 'Muted', growl: 'Growl (driven)', upright: 'Upright (double bass)' },
  bassTuning: { standard: 'Standard (E A D G)', dropD: 'Drop D', five: 'Five-string (low B)' },
  guitarAmp: { british: 'British crunch', highgain: 'High gain', clean: 'Bright clean', funk: 'Funk clean', jazz: 'Jazz (warm clean)', acoustic: 'Acoustic style', blues: 'Blues, two lead players', twinlead: 'Twin-lead metal', spy: 'Spy guitar (clean, round)', fob: 'Pop-punk (thick, dark drive)', crunchy: 'High gain, crunchy second amp' },
  guitarTuning: { standard: 'Standard (E)', dropD: 'Drop D', dropC: 'Drop C' },
  guitarLead: { slides: 'Slides and bends', picked: 'Picked straight' },
};
const RIG_DEFAULT = { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'british', guitarTuning: 'standard', guitarLead: 'slides' };
const fixRig = (r) => Object.fromEntries(Object.keys(RIG_DEFAULT).map((k) => [k, r && RIG_CHOICES[k][r[k]] ? r[k] : RIG_DEFAULT[k]]));
function fixSong(sg) {
  const out = (Array.isArray(sg) ? sg : []).filter((x) => x && Array.isArray(x.p)).slice(0, MAX_SECS)
    .map((x) => ({ name: typeof x.name === 'string' ? x.name.slice(0, 16) : '', p: x.p.map((s) => s | 0).filter((s) => s >= 0 && s < NS).slice(0, 8), n: clamp(x.n | 0, 1, 16, 1) }))
    .filter((x) => x.p.length);
  return out.length ? out : [{ name: '', p: [0], n: 4 }];
}
// each song's mix, kept by song title, so opening a song again brings its mix back
const MIXES = 'drumpad-mixes-v1';
const songTitle = (name) => name.replace(' (80s synthwave)', '').replace(/ \((.*)\)/, ' - $1');
export function readMixes() { try { return JSON.parse(localStorage.getItem(MIXES)) || {}; } catch (e) { return {}; } }
export function writeMixes(all) { try { localStorage.setItem(MIXES, JSON.stringify(all)); } catch (e) { /* full or blocked */ } }
function savedMix(name) { const e = readMixes()[songTitle(name)]; return fixMix(e && e.current); }
function storeMix(title, mix) { if (!title) return; const all = readMixes(); all[title] = { ...(all[title] || {}), current: mix }; writeMixes(all); }
function loadState(read = true) {
  let s = null;
  if (read) try { s = JSON.parse(localStorage.getItem(STORE)) || JSON.parse(localStorage.getItem(OLD)); } catch (e) { /* a fresh start */ }
  if (s && Array.isArray(s.slots)) {
    return { tempo: clamp(s.tempo, 60, 240, 112), swing: clamp(s.swing, 0, 100, 0), slot: clamp(s.slot | 0, 0, NS - 1, 0), padKit: PAD_KITS[s.padKit] || s.padKit === 'song' ? s.padKit : 'synth',
      keep: !!s.keep, mode: s.mode === 'song' ? 'song' : 'pattern', loop: s.loop !== false, title: typeof s.title === 'string' ? s.title.slice(0, 40) : '', slots: Array.from({ length: NS }, (_, i) => fixSlot(s.slots[i])), song: fixSong(s.song), rig: fixRig(s.rig), mix: fixMix(s.mix) };
  }
  const st = PRESETS['Starter groove'], slots = Array.from({ length: NS }, () => fixSlot({}));
  slots[0] = fixSlot({ tracks: st.tracks() });
  return { tempo: st.tempo, swing: st.swing, slot: 0, padKit: 'synth', keep: false, mode: 'pattern', loop: true, slots, song: fixSong(), rig: fixRig(), mix: {} };
}

// ---- playing a sound, and every hit of one step of a pattern, on a sound engine (the page's, or
// an offline one rendering a file)
function sound(S, id, o = {}) {
  if (!S.on) return;
  if (id.endsWith('stop')) return;   // a stop sounds nothing: it only ends the part's note before it
  // brass stabs: the brass, always short (a held T: note rings on to the next one, rests and all)
  if (id.startsWith('t:')) { sound(S, 'T:' + id.slice(2), { ...o, len: 0.12 }); return; }
  const semis = Math.pow(2, (o.pitch || 0) / 12), fs = id.slice(2).split(',').map((f) => +f * semis);
  const base = { at: o.at, gain: o.gain, pan: o.pan, verb: o.verb || 0 };
  switch (id.slice(0, 2)) {
    case 'b:': S.note(fs[0], { dur: o.len ? Math.min(0.45, o.len * 0.95) : 0.45, type: 'sawtooth', cut: 500, peak: 0.35, ...base }); return;
    case 'c:': fs.forEach((f) => S.note(f, { dur: 0.6, type: 'sawtooth', cut: 1600, peak: 0.12, ...base })); return;
    case 'p:': fs.forEach((f) => S.voice(f, { dur: Math.max(0.2, (o.len || 1.6) - 0.04), a: 0.12, r: 0.5, s: 0.7, type: 'sawtooth', detune: [-10, 10], cut: 1400, cut2: 750, q: 0.8, peak: 0.08, ...base })); return;
    case 'a:': { const ns = [...fs, fs[0] * 2]; S.voice(ns[(o.idx || 0) % ns.length] * 2, { dur: 0.12, a: 0.003, r: 0.1, s: 0.25, type: 'square', detune: [0, 8], cut: 3600, cut2: 700, q: 6, peak: 0.07, ...base }); return; }
    case 'l:': S.voice(fs[0], { dur: o.len ? Math.min(1.4, o.len * 0.92) : 0.4, a: 0.012, r: 0.22, s: 0.75, type: 'sawtooth', detune: [-8, 8], cut: 2800, cut2: 1700, q: 2, peak: 0.075, vib: 12, ...base }); return;
    // a bigger, brighter lead that sits on top of a band: the prog-rock Moog, the sung line in J-rock
    case 'M:': S.voice(fs[0], { dur: o.len ? Math.min(2.4, o.len * 0.95) : 0.5, a: 0.008, r: 0.18, s: 0.85, type: 'sawtooth', detune: [-7, 7], cut: 3400, cut2: 2300, q: 3, peak: 0.24, vib: o.len > 0.3 ? 16 : 0, ...base }); return;
    case 'O:': fs.forEach((f) => S.organ(f, { dur: o.len ? o.len * 0.97 : 0.8, ...base, gain: (o.gain ?? 1) * 0.55 })); return;
    case 'E:': fs.forEach((f, i) => S.epiano(f, { dur: o.len ? Math.max(0.1, o.len - 0.02) : 1.2, ...base, at: o.at == null ? o.at : o.at + i * 0.003, gain: (o.gain ?? 1) * 0.6 })); return;
  }
  const kind = id.slice(0, 2);
  // a studio render plays guitar, sax and brass on its own, fuller instruments (studio.js)
  if (S.studio && S.studio.takes(kind)) { S.studio.play(kind, fs.map((f) => f * (REG[kind] || 1)), o); return; }
  if (BAND[kind]) { band(S, kind, fs, o, base); return; }
  if (ORCH.includes(kind)) { orch(S, kind, fs, o, base); return; }
  if (id.includes('/')) {
    const url = sampleUrl(id, o);
    // a pad pressed before its sample has loaded still sounds, a moment late
    const x = { ...o, gated: GATED.test(id), gain: (o.gain ?? 1) * (TRIM[id.slice(4)] && id.startsWith('avl/') ? TRIM[id.slice(4)] : 1) };
    if (!S.sample(url, x) && o.at == null) S.load(url).then(() => S.sample(url, x)).catch(() => {});
  } else S.hit(id, o);
}
// which recording of a drum: loud steps take the hardest two, normal ones the middle two, taking turns
// so a run of hits never sounds like one sample fired again and again
let turn = 0;
function sampleUrl(id, o) {
  const n = id.slice(4);
  if (!id.startsWith('avl/') || !LAYERED.has(n)) return `sounds/${id}.wav`;
  const hard = o.gain == null || o.gain >= 0.9 * (o.vol ?? 1);
  turn ^= 1;
  return `sounds/avl/${n}-${(hard ? 4 : 2) + turn}.wav`;
}
// every file a sound can use, to load before it plays
function urlsFor(id, pitch = 0) {
  const kind = id.slice(0, 2);
  if (id.endsWith('stop')) return [];
  if (ORCH.includes(kind)) {
    const semis = Math.pow(2, pitch / 12), ms = id.slice(2).split(',').map((f) => midiOf(+f * semis)), out = new Set();
    for (const m of ms) for (const len of [1, 0.1]) for (const [inst, mm] of orchPick(kind, m, len)) for (const x of [inst, inst + 'P']) if (SAMPLED['orch/' + x]) out.add(`sounds/orch/${x}/${nearest('orch/' + x, mm).n}.mp3`);
    return [...out];
  }
  if (BAND[kind]) {
    const semis = Math.pow(2, pitch / 12), fs = id.slice(2).split(',').map((f) => +f * semis * (REG[kind] || 1));
    if (kind === 'g:') fs.push(fs[0] * 2);
    if (kind === 'G:') fs.push(fs[0] / 2);
    return [...new Set(fs.map((f) => `sounds/${BAND[kind]}/${nearest(BAND[kind], midiOf(f)).n}.mp3`))];
  }
  if (id.startsWith('avl/') && LAYERED.has(id.slice(4))) return [1, 2, 3, 4, 5].map((v) => `sounds/${id}-${v}.wav`);
  return id.includes('/') ? [`sounds/${id}.wav`] : [];
}
// one note or chord on a real instrument: the nearest recorded note, retuned, played the way that
// instrument is played (a strum is low string to high, strings fade in, a sax slides into its note)
function band(S, kind, fs, o, base) {
  const inst = BAND[kind], g0 = o.gain ?? 1, len = o.len;
  const play = (f, x) => {
    const m = midiOf(f * (REG[kind] || 1)), smp = nearest(inst, m), url = `sounds/${inst}/${smp.n}.mp3`;
    const opts = { ...base, trim: true, rate: Math.pow(2, (m - smp.m) / 12), ...x, gain: g0 * (x.g || 1) };
    if (!S.sample(url, opts) && o.at == null) S.load(url).then(() => S.sample(url, opts)).catch(() => {});
  };
  switch (kind) {
    case 'B:': play(fs[0], { dur: len ? Math.max(0.08, len * 0.9) : 0.5, r: 0.05, cut: 2400, g: 0.7 }); return;
    case 'K:': fs.forEach((f, i) => play(f, { dur: len ? Math.max(0.15, len - 0.03) : 1.2, r: 0.2, delay: i * 0.004, g: 0.5 })); return;
    case 'V:': fs.forEach((f, i) => [[-6, 0], [7, 0.025]].forEach(([dt, dd]) => play(f, { dur: len ? len : 1.6, a: 0.22, r: 0.7, detune: dt, delay: dd + i * 0.01, g: 0.3 }))); return;
    case 'G:': [fs[0] / 2, ...fs].forEach((f, i) => play(f, { dur: len ? Math.min(1.6, Math.max(0.09, len * 0.85)) : 0.4, r: 0.05, delay: i * 0.011, cut: 3800, g: 0.55 })); return;
    case 'g:': { const ns = [...fs, fs[0] * 2]; play(ns[(o.idx || 0) % ns.length], { dur: 0.32, r: 0.25, g: 0.75 }); return; }
    case 'T:': fs.forEach((f, i) => play(f, { dur: 0.2, r: 0.12, delay: i * 0.006, detune: (i - 1) * 4, g: 0.42 })); return;
    case 'S:': play(fs[0], { dur: len ? Math.min(1.8, len * 0.94) : 0.5, a: 0.012, r: 0.12, scoop: -40, vib: 14, g: 0.85 }); return;
    case 'X:': play(fs[0], { dur: len ? Math.min(1.8, len * 0.94) : 0.5, a: 0.012, r: 0.12, scoop: -40, vib: 12, cut: 2600, g: 0.85 }); return;   // tenor: the alto recordings, darker
    // through a distorted amp: power chords (short hits are palm-muted chugs), and a singing lead
    case 'D:': fs.forEach((f, i) => play(f, { dur: len ? Math.min(2.4, Math.max(0.06, len * 0.92)) : 0.6, r: 0.05, delay: i * 0.004, drive: 14, cut: len && len < 0.16 ? 1800 : 0, g: 0.75 })); return;
    case 'R:': play(fs[0], { dur: len ? Math.min(2.4, len * 0.95) : 0.6, r: 0.1, scoop: -25, vib: len > 0.4 ? 22 : 0, drive: 24, g: 0.8 }); return;
    case 'N:': play(fs[0], { dur: len ? Math.min(2, len * 0.95) : 0.5, r: 0.2, g: 1.6 }); return;
    // a clean chord cut short: the funk and city-pop guitar on the off-beats
    case 'C:': fs.forEach((f, i) => play(f, { dur: 0.09, r: 0.04, delay: i * 0.006, cut: 4500, g: 1.3 })); return;
  }
}
// one note or chord on the orchestra: each note on its section's nearest recording, retuned; held notes
// hold to the next note of their part, short ones and the harp ring out as recorded
function orch(S, kind, fs, o, base) {
  const g0 = o.gain ?? 1, len = o.len, [a, r, lv] = ORCH_FEEL[kind], held = len != null && len >= 0.22 && kind !== 'i:' && kind !== 'n:' && kind !== 'J:';
  const roll = kind === 'Z:' && len != null && len >= 0.45, at = o.at ?? null;
  // played, not triggered (20 Dec; Sam: the orchestra sounded like old game music):
  // - quiet notes (a soft step or a low track level) use the soft player's recording, with its darker tone
  // - a held line's next note, joined to the last, is slurred: it starts past its attack and fades in
  // - each player is a few milliseconds off the beat, never the same twice; long notes swell in
  const soft = g0 < 0.5 && held;
  const st = (S._orch ||= { ends: new Map(), n: 0 });
  const part = `${kind}|${base.pan}`, start = at ?? 0, slur = held && at != null && ORCH_ONE.includes(kind) && Math.abs((st.ends.get(part) ?? -9) - start) < 0.03;
  if (held && at != null) st.ends.set(part, start + len);
  fs.forEach((f, i) => {
    for (const [inst0, m, g] of orchPick(kind, midiOf(f), len)) {
      const inst = soft && SAMPLED['orch/' + inst0 + 'P'] ? inst0 + 'P' : inst0;
      const key = 'orch/' + inst, smp = nearest(key, m), url = `sounds/${key}/${smp.n}.mp3`;
      st.n = (st.n * 1103515245 + 12345) % 2147483648; const jit = (st.n / 2147483648) * (kind === 'Z:' ? 0.004 : 0.014);
      const fadeIn = !held ? 0 : slur ? 0.06 : len > 1.2 && kind !== 'Z:' ? Math.min(0.35, a + len * 0.12) : a;
      const opts = { ...base, trim: true, rate: Math.pow(2, (m - smp.m) / 12), delay: i * 0.008 + jit, detune: (fs.length > 1 ? (i - 1) * 3 : 0) - (S._tuned ? ORCH_TUNE[url] || 0 : 0), a: fadeIn, r, skip: slur ? 0.09 : 0,
        dur: kind === 'Z:' ? (roll ? len : null) : held ? len : null, gain: g0 * lv * g * (fs.length > 2 ? 0.8 : 1) * (inst !== inst0 ? 1.25 : 1) };
      const tier = soft || g0 < 0.5 ? 'p' : g0 < 0.8 ? 'm' : 'f';
      const pv = S._priv && PRIV_OF[inst0] && (!PRIV_OF[inst0][3] || PRIV_OF[inst0][3].includes(kind)) ? PRIV_OF[inst0] : null, pf = pv && privFile(pv[0], Math.round(m), tier, held ? Infinity : kind === 'n:' || kind === 'i:' ? 0.1 : 1);
      if (pf) {   // the Philharmonia player, and the VSCO section kept under it (none for the winds)
        const po = { ...opts, rate: Math.pow(2, (m - pf.m) / 12), detune: (fs.length > 1 ? (i - 1) * 3 : 0) - pf.tune, gain: g0 * lv * g * pv[1] * PRIV_GAIN[pv[0]] * TIER_GAIN[pf.url.split('-').at(-2)] * (fs.length > 2 ? 0.8 : 1) };
        const bd = S.buffer?.(pf.url)?.duration ?? 9;
        if (held && bd < len + 0.15) {   // recording shorter than the note: it fades out as the VSCO section swells in under it
          po.dur = Math.max(0.2, bd - 0.25); po.r = 0.35;
          opts.a = Math.max(opts.a, bd * 0.55);
        } else if (!pv[2]) { S.sample(pf.url, po); continue; }
        else opts.gain *= pv[2];
        S.sample(pf.url, po);
      }
      if (!S.sample(url, opts) && o.at == null) S.load(url).then(() => S.sample(url, opts)).catch(() => {});
    }
  });
}
// ---- the mixer: a song's tracks gathered into groups (all the rhythm guitar, the bass, the kick...),
// each with its own mute, solo, level, place, reverb, instrument, octave and amp. It sits over the
// patterns without changing them; an empty mix plays exactly as before.
const DRUM_GROUPS = [['kick', 'Kick', /kick/], ['snare', 'Snare and claps', /snare|sidestick|clap|stick|rim/], ['hats', 'Hi-hats', /hat/],
  ['toms', 'Toms', /tom|conga|bongo/], ['cymbals', 'Cymbals', /crash|ride|cymbal/], ['perc', 'Percussion', /./]];
export const MIX_NAMES = { 'D:': 'Rhythm guitar', 'R:': 'Lead guitar', 'N:': 'Clean guitar line', 'G:': 'Strummed guitar', 'g:': 'Picked guitar', 'C:': 'Guitar chops',
  'B:': 'Bass guitar', 'b:': 'Synth bass', 'K:': 'Piano', 'V:': 'Strings', 'T:': 'Brass', 'S:': 'Alto sax', 'X:': 'Tenor sax', 'O:': 'Organ', 'E:': 'Electric piano',
  'p:': 'Synth pad', 'a:': 'Arpeggio', 'l:': 'Synth lead', 'M:': 'Big synth lead', 'c:': 'Synth stabs',
  't:': 'Brass stabs', 'A:': 'Orchestra strings', 'I:': 'Violins', 'L:': 'Cellos and basses', 'i:': 'Short strings', 'H:': 'Horns', 'n:': 'Horn stabs', 'U:': 'Tuba', 'W:': 'Flute', 'Q:': 'Oboe', 'Y:': 'Clarinet', 'J:': 'Harp', 'Z:': 'Timpani' };
// what each group can be played on instead: a line, chords, or bass
const LINE = ['R:', 'N:', 'S:', 'X:', 'M:', 'l:', 'I:', 'i:', 'W:', 'Q:', 'Y:', 'J:'], BASSES = ['B:', 'b:', 'L:', 'U:'];
export const SWAPS = { line: ['R:', 'N:', 'S:', 'X:', 'T:', 'K:', 'E:', 'O:', 'V:', 'M:', 'l:', 'I:', 'H:', 'W:', 'Q:', 'Y:', 'J:'], chord: ['D:', 'G:', 'g:', 'C:', 'K:', 'E:', 'O:', 'V:', 'T:', 'p:', 'a:', 'c:', 't:', 'A:', 'H:', 'n:'], bass: BASSES };
export const swapsFor = (kind) => (BASSES.includes(kind) ? SWAPS.bass : LINE.includes(kind) ? SWAPS.line : SWAPS.chord);
const SIDED = ['R:', 'N:'];   // single-line guitars split by side, so twin leads are two tracks
const sidesOf = (slots) => { const s = {}; for (const P of slots) for (const t of P.tracks) { const k = t.id.slice(0, 2); if (SIDED.includes(k) && Math.abs(t.pan) > 0.15) (s[k] ||= new Set()).add(Math.sign(t.pan)); } return new Set(Object.keys(s).filter((k) => s[k].size > 1)); };
function groupOf(t, sided) {
  if (!/^[a-zA-Z]:/.test(t.id)) { const n = t.id.split('/').pop(); return 'dr:' + DRUM_GROUPS.find((g) => g[2].test(n))[0]; }
  const k = t.id.slice(0, 2);
  return sided.has(k) ? k + (t.pan < -0.15 ? 'L' : t.pan > 0.15 ? 'R' : 'C') : k;
}
// every group in these patterns, in the order they first appear, drums first
export function mixGroups(slots) {
  const sided = sidesOf(slots), seen = new Map();
  for (const P of slots) for (const t of P.tracks) {
    const key = groupOf(t, sided); if (seen.has(key)) { seen.get(key).pats.add(P); continue; }
    const drum = key.startsWith('dr:'), kind = drum ? null : t.id.slice(0, 2), side = !drum && key.length > 2 ? { L: ' (left)', R: ' (right)', C: ' (centre)' }[key[2]] : '';
    seen.set(key, { key, kind, drum, pats: new Set([P]), name: drum ? DRUM_GROUPS.find((g) => 'dr:' + g[0] === key)[1] : (MIX_NAMES[kind] || WORD[kind] || kind) + side });
  }
  // n: how many patterns the group plays in
  return [...seen.values()].map(({ pats, ...g }) => ({ ...g, n: pats.size })).sort((a, b) => b.drum - a.drum);
}
export const MIX_DEFAULT = { mute: false, solo: false, vol: 0, pan: 0, verb: 0, inst: '', oct: 0, amp: 'song', drive: 0, tone: 0 };
export function fixMix(x) {
  const out = {};
  if (x && typeof x === 'object') for (const [k, g] of Object.entries(x)) {
    if (typeof k !== 'string' || k.length > 12 || !g || typeof g !== 'object') continue;
    out[k] = { mute: !!g.mute, solo: !!g.solo, vol: clamp(g.vol, -40, 12, 0), pan: clamp(g.pan, -2, 2, 0), verb: clamp(g.verb, -1, 1, 0),
      inst: typeof g.inst === 'string' && WORD[g.inst] ? g.inst : '', oct: clamp(g.oct | 0, -2, 2, 0), amp: AMP_CHOICES[g.amp] ? g.amp : 'song', drive: clamp(g.drive, -18, 18, 0), tone: clamp(g.tone, -9, 9, 0) };
  }
  return out;
}
// how one track sounds under the mix: null when the mix silences it
function mixed(t, mix, sided, anySolo) {
  const g = mix && mix[groupOf(t, sided)];
  if (anySolo ? !(g && g.solo) : g && g.mute) return null;
  if (!g) return { id: t.id, mul: 1, pan: t.pan, verb: t.verb, pitch: t.pitch, amp: null };
  const inst = g.inst && g.inst !== t.id.slice(0, 2) && !t.id.includes('/') ? g.inst : '';
  return { id: inst ? inst + t.id.slice(2) : t.id, mul: Math.pow(10, g.vol / 20), pan: Math.max(-1, Math.min(1, t.pan + g.pan)), verb: Math.max(0, Math.min(1, t.verb + g.verb)),
    pitch: t.pitch + 12 * g.oct, amp: g.amp !== 'song' || g.drive || g.tone ? { choice: g.amp, drive: g.drive, tone: g.tone } : null };
}
const mixAnySolo = (mix) => !!mix && Object.values(mix).some((g) => g.solo);
function hitStep(S, P, k, at, sl, mix = null, sided = null) {
  const n = lenOf(P.sig), solo = P.tracks.some((t) => t.solo), live = P.tracks.filter((t) => !t.mute && (!solo || t.solo));
  const anySolo = mixAnySolo(mix);
  if (mix && !sided) sided = sidesOf([P]);
  for (const t of live) {
    const v = t.steps[k];
    if (!v) continue;
    const x = mix ? mixed(t, mix, sided, anySolo) : null;
    if (mix && !x) continue;
    const vol = t.vol * (x ? x.mul : 1);
    const div = divOf(P.sig), o = { at, gain: vol * (v === 2 ? 1 : 0.62), vol, pan: x ? x.pan : t.pan, pitch: x ? x.pitch : t.pitch, verb: x ? x.verb : t.verb, k, sub: k % div, div };
    if (x && x.amp) o.amp = x.amp;
    const kind = t.id.slice(0, 2), kind2 = x ? x.id.slice(0, 2) : kind;
    // a note holds until the next note of its own part (the part as written, whatever it is played on)
    if (HELD.includes(kind) || kind === 'T:' || HELD.includes(kind2) || kind2 === 'T:') { let e = k + 1; while (e < n && !live.some((u) => u.id.startsWith(kind) && u.steps[e])) e++; o.len = (e - k) * sl; }
    if (PICKED.includes(kind) || PICKED.includes(kind2)) { let c = 0; for (let q = 0; q < k; q++) if (t.steps[q]) c++; o.idx = c; }
    sound(S, x ? x.id : t.id, o);
  }
}
// a rendered song as a 16-bit WAV file, brought up to about -1 dB at its loudest
export function toWav(buf) {
  const ch = [buf.getChannelData(0), buf.getChannelData(buf.numberOfChannels > 1 ? 1 : 0)], n = buf.length;
  let pk = 0; for (const c of ch) for (let i = 0; i < n; i++) { const a = Math.abs(c[i]); if (a > pk) pk = a; }
  const g = pk > 0 ? Math.min(4, 0.89 / pk) : 1, dv = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, buf.sampleRate, true); dv.setUint32(28, buf.sampleRate * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++) for (const c of ch) { dv.setInt16(o, Math.max(-1, Math.min(1, c[i] * g)) * 32767, true); o += 2; }
  return new Blob([dv], { type: 'audio/wav' });
}

// ---- the song as a MIDI file: the notes, not the sound, for any music program (a DAW) to play on
// its own instruments. One track per kind of sound, each with a General MIDI instrument; drums on
// channel 10 with the standard drum notes; tempo, time signatures and section names as markers.
const GM = { 'b:': [38, 'Synth bass'], 'c:': [62, 'Synth stabs'], 'p:': [89, 'Synth pad'], 'a:': [80, 'Synth arpeggio'], 'l:': [81, 'Synth lead'], 'M:': [81, 'Big lead'],
  'B:': [33, 'Bass guitar'], 'K:': [0, 'Piano'], 'V:': [48, 'Strings'], 'G:': [27, 'Guitar strum'], 'g:': [27, 'Guitar picking'], 'T:': [61, 'Brass'], 'S:': [65, 'Sax'], 'X:': [66, 'Tenor sax'],
  'D:': [29, 'Drive guitar'], 'R:': [30, 'Lead guitar'], 'N:': [27, 'Clean guitar'], 'C:': [27, 'Guitar chop'], 'O:': [16, 'Organ'], 'E:': [4, 'Electric piano'],
  't:': [61, 'Brass stabs'], 'A:': [48, 'Orchestra strings'], 'I:': [40, 'Violins'], 'L:': [42, 'Cellos and basses'], 'i:': [45, 'Short strings'], 'H:': [60, 'Horns'], 'n:': [60, 'Horn stabs'],
  'U:': [58, 'Tuba'], 'W:': [73, 'Flute'], 'Q:': [68, 'Oboe'], 'Y:': [71, 'Clarinet'], 'J:': [46, 'Harp'], 'Z:': [47, 'Timpani'] };
// a drum's General MIDI note, from its name (any kit)
const DRUM_NOTES = [[/bassdrum/, 35], [/gong/, 52], [/swell/, 55], [/roll/, 38], [/kick/, 36], [/side|stick|rim/, 37], [/snare/, 38], [/clap/, 39], [/pedal/, 44], [/open|half/, 46], [/cabasa/, 69], [/guiro-long/, 74], [/guiro/, 73], [/hat/, 42],
  [/tom.*(floor|ll|l$|low)/, 43], [/tom.*(mid|m$)/, 47], [/tom/, 50], [/crash|cymbal/, 49], [/cow/, 56], [/bell/, 53], [/ride/, 51], [/tamb/, 54],
  [/bongo-h/, 60], [/bongo/, 61], [/conga-(hh|h)/, 62], [/conga/, 64], [/shaker|maraca/, 70]];
const drumNote = (id) => { const n = id.replace(/^.*\//, '').replace('open_hat', 'open'); for (const [re, k] of DRUM_NOTES) if (re.test(n)) return k; return 37; };
export function toMidi(state, bars, marks = []) {
  const PPQ = 96;   // a sixteenth is 24 ticks, a triplet eighth 32
  const ev = new Map();   // track key -> [[tick, order, bytes]]
  const put = (key, tick, ord, bytes) => { if (!ev.has(key)) ev.set(key, []); ev.get(key).push([Math.round(tick), ord, bytes]); };
  // one channel per instrument (the three clean guitars share one), skipping channel 10, the drums
  // (only the instruments this song uses get one, so there are always enough)
  const usedKinds = new Set(); for (const s of bars) for (const t of state.slots[s].tracks) usedKinds.add(t.id.slice(0, 2));
  const keys = Object.keys(GM), progs = [...new Set(keys.filter((k) => usedKinds.has(k)).map((k) => GM[k][0]))], chan = (kind) => { const i = Math.min(14, progs.indexOf(GM[kind][0])); return i < 9 ? i : i + 1; };
  const note = (key, ch, n, vel, t0, t1) => { if (n < 0 || n > 127) return; put(key, t0, 1, [0x90 | ch, n, vel]); put(key, Math.max(t0 + 2, t1), 0, [0x80 | ch, n, 0]); };
  const meta = [];   // conductor track: tempo, time signatures, markers
  meta.push([0, 0, [0xff, 0x51, 3, ...[16, 8, 0].map((b) => ((60000000 / state.tempo) >> b) & 255)]]);
  let t = 0, lastSig = '';
  bars.forEach((s, b) => {
    const P = state.slots[s], n = lenOf(P.sig);
    const SIX = PPQ / divOf(P.sig);   // ticks to a step: a sixteenth, or a triplet eighth in swing
    if (P.sig !== lastSig) { const [nu, de] = midiSig(P.sig); meta.push([t, 0, [0xff, 0x58, 4, nu, Math.log2(de), 24, 8]]); lastSig = P.sig; }
    for (const [at, name] of marks) if (at === b) meta.push([t, 1, [0xff, 0x06, ...vlq(utf8(name).length), ...utf8(name)]]);
    const solo = P.tracks.some((x) => x.solo), live = P.tracks.filter((x) => !x.mute && (!solo || x.solo));
    const at = (k) => t + k * SIX + (k % 2 && divOf(P.sig) === 4 ? (state.swing / 100) * SIX / 3 : 0);
    for (const tr of live) {
      const kind = tr.id.slice(0, 2), semis = Math.pow(2, tr.pitch / 12);
      for (let k = 0; k < n; k++) {
        const v = tr.steps[k]; if (!v) continue;
        const vel = Math.max(1, Math.min(127, Math.round((v === 2 ? 112 : 80) * Math.min(1.15, tr.vol / 0.8))));
        if (tr.id.endsWith('stop')) continue;   // it ends the note before it (below), nothing more
        if (!GM[kind]) { const dn = drumNote(tr.id); put('drums', at(k), 1, [0x99, dn, vel]); put('drums', at(k) + 12, 0, [0x89, dn, 0]); continue; }
        let e = k + 1;
        if (HELD.includes(kind)) while (e < n && !live.some((u) => u.id.startsWith(kind) && u.steps[e])) e++;
        const end = HELD.includes(kind) ? at(e) - 3 : at(k) + (kind === 'c:' ? 6 : kind === 'T:' ? 2 : kind === 'J:' ? 8 : 1) * SIX - 3;
        let fs = tr.id.slice(2).split(',').map((f) => +f * semis * (REG[kind] || 1));
        if (PICKED.includes(kind)) { let c = 0; for (let x = 0; x < k; x++) if (tr.steps[x]) c++; const ns = [...fs, fs[0] * 2]; fs = [ns[c % ns.length] * (kind === 'a:' ? 2 : 1)]; }
        else if (['b:', 'B:', 'l:', 'M:', 'S:', 'X:', 'R:', 'N:', ...ORCH_ONE].includes(kind)) fs = [fs[0]];
        else if (kind === 'G:') fs = [fs[0] / 2, ...fs];
        for (const f of fs) note(kind, chan(kind), Math.round(midiOf(f)), vel, at(k), end);
      }
    }
    t += n * SIX;
  });
  const chunk = (id, bytes) => [...utf8(id), ...[24, 16, 8, 0].map((b) => (bytes.length >> b) & 255), ...bytes];
  const track = (name, list, head = []) => {
    list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = [0, 0xff, 0x03, ...vlq(utf8(name).length), ...utf8(name), ...head];
    let last = 0;
    for (const [tk, , bytes] of list) { out.push(...vlq(Math.max(0, tk - last)), ...bytes); last = Math.max(last, tk); }
    out.push(...vlq(Math.max(0, t - last)), 0xff, 0x2f, 0);
    return chunk('MTrk', out);
  };
  const tracks = [track(state.title || 'Drum pad', meta)];
  if (ev.has('drums')) tracks.push(track('Drums', ev.get('drums')));
  for (const k of keys) if (ev.has(k)) tracks.push(track(GM[k][1], ev.get(k), [0, 0xc0 | chan(k), GM[k][0]]));
  return new Blob([new Uint8Array([...chunk('MThd', [0, 1, 0, tracks.length, 0, PPQ]), ...tracks.flat()])], { type: 'audio/midi' });
}
function vlq(n) { const b = [n & 127]; while ((n >>= 7) > 0) b.unshift((n & 127) | 128); return b; }
const utf8 = (s) => [...new TextEncoder().encode(s)];

const soundOptions = (sel) => (sel && !IN_KITS.has(sel) && info(sel) ? `<optgroup label="From the song"><option value="${esc(sel)}" selected>${esc(info(sel).name)}</option></optgroup>` : '') + KITS.map((k) => `<optgroup label="${esc(k.name)}">${k.sounds.map(([id, name]) => `<option value="${esc(id)}"${id === sel ? ' selected' : ''}>${esc(name)}</option>`).join('')}</optgroup>`).join('');

// ---- the machine: one per page, shared by every view of it (the Studio OS window, the panel by the
// drum machine on the desk, the now-playing chip). It keeps time, so the music can carry on when
// no view of it is open, if "Keep playing when I leave" is on.
// state.slot is the pattern on screen; ps is the one playing. They are the same except in a song,
// where the screen follows the song until you pick another pattern to look at.
// keep: false gives a machine that neither reads nor saves the groove kept in this browser (the
// pixel animations play songs on one without touching what you made)
export function createDrumMachine(S, { keep = true } = {}) {
  const state = loadState(keep);
  const pat = () => state.slots[state.slot];
  const save = () => { if (!keep) return; try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* full or blocked */ } };
  const L = new Set();
  const emit = (type, ...a) => { for (const l of L) l[type]?.(...a); };
  const shown = new Set();
  let timer = null, nextT = 0, cur = 0, queued = null, now = -1, nowSlot = -1, ps = state.slot, endAt = null, follow = true, undo = null;
  let pos = { i: 0, r: 0, j: 0 };   // in a song: the section, its repeat, and the pattern within it
  const songOn = () => state.mode === 'song' && state.song.length > 0;
  const slotAt = (p) => { const x = state.song[p.i] || state.song[0]; return x.p[p.j] ?? x.p[0]; };

  const play = (id, o = {}) => sound(S, id, o);
  // the sounds the mix swaps in (another instrument, another octave), to load as well
  function mixedIds(mix, slots = state.slots) {
    if (!mix || !Object.keys(mix).length) return [];
    const sided = sidesOf(state.slots), out = [];
    for (const p of slots) for (const t of p.tracks) { const x = mixed(t, mix, sided, false); if (x && (x.id !== t.id || x.pitch !== t.pitch)) out.push(x); }
    return out;
  }
  function preload() {
    if (!S.on) return;
    const urls = new Set();
    for (const id of padIds(state.padKit, state)) for (const u of urlsFor(id)) urls.add(u);
    for (const p of state.slots) for (const t of p.tracks) for (const u of urlsFor(t.id, t.pitch)) urls.add(u);
    for (const id of mixedIds(state.mix)) for (const u of urlsFor(id.id, id.pitch)) urls.add(u);
    // resolves when every file has loaded or failed, for a page that wants to wait before playing
    return Promise.all([...urls].map((u) => S.load(u).catch(() => {})));
  }
  // a pattern picked for the first time starts as a copy of the one you were on
  function toSlot(s) {
    if (!state.slots[s].tracks.length && pat().tracks.length) { state.slots[s].sig = pat().sig; state.slots[s].tracks = JSON.parse(JSON.stringify(pat().tracks)); }
    state.slot = s;
  }

  // hits are planned a little ahead on the audio clock, so timing holds steady
  const clock = () => S.time ?? performance.now() / 1000;
  const stepLen = (P = pat()) => 60 / state.tempo / divOf(P.sig);
  // where a step falls: swing pushes every second sixteenth late (swing bars are already in threes)
  const offAt = (P, k, sl) => (k % 2 && divOf(P.sig) === 4 ? (state.swing / 100) * sl / 3 : 0);
  // 0.3 s ahead: enough that a slow frame in the room (a weak graphics chip) does not starve the music
  const AHEAD = 0.3;
  function tick() {
    const t0 = clock();
    if (endAt !== null) { if (t0 >= endAt) stop(); return; }
    // the page stalled for longer than the plan ahead: pick up from now rather than firing a pile of late hits
    if (nextT < t0 - 0.05) nextT = t0 + 0.02;
    while (nextT < t0 + AHEAD) {
      const P = state.slots[ps], n = lenOf(P.sig);
      if (cur >= n) cur = 0;   // the bar was made shorter while it played
      const k = cur, sl = stepLen(P), at = nextT + offAt(P, k, sl);
      hitStep(S, P, k, at, sl, state.mix, sidesOf(state.slots));
      const slotNow = ps;
      setTimeout(() => { if (timer) { now = k; nowSlot = slotNow; emit('step', k, slotNow); } }, Math.max(0, (at - t0) * 1000));
      nextT += sl; cur++;
      if (cur >= n) { cur = 0; if (barEnd(t0)) { endAt = nextT; return; } }
    }
  }
  // the end of a bar: move on in the song, or to a pattern that was asked for. True when the song is over.
  function barEnd(t0) {
    const before = state.slot;
    if (songOn()) {
      if (queued !== null) { pos = { i: Math.min(queued, state.song.length - 1), r: 0, j: 0 }; queued = null; }
      else {
        if (!state.song[pos.i]) pos = { i: 0, r: 0, j: -1 };
        const x = state.song[pos.i];
        if (++pos.j >= x.p.length) { pos.j = 0; if (++pos.r >= x.n) { pos.r = 0; if (++pos.i >= state.song.length) { pos.i = 0; if (!state.loop) return true; } } }
      }
      ps = slotAt(pos);
      if (follow) state.slot = ps;
    } else if (queued !== null) { toSlot(queued); ps = state.slot; queued = null; save(); }
    const changed = state.slot !== before;
    setTimeout(() => { if (timer) { emit('bar'); if (changed) emit('change', 'engine'); } }, Math.max(0, (nextT - t0) * 1000 - 5));
    return false;
  }
  function start(from = 0) {
    if (timer) return;
    preload(); cur = 0; endAt = null; queued = null;
    if (songOn()) {
      pos = { i: Math.min(from, state.song.length - 1), r: 0, j: 0 }; ps = slotAt(pos); follow = true;
      if (state.slot !== ps) { state.slot = ps; emit('change', 'engine'); }
    } else ps = state.slot;
    nextT = clock() + 0.06; tick(); timer = setInterval(tick, 25);
    emit('play', true); emit('bar');
  }
  function stop() {
    if (!timer) return;
    clearInterval(timer); timer = null; queued = null; endAt = null; now = -1; nowSlot = -1;
    emit('step', -1, -1); emit('play', false); emit('bar'); emit('change', 'engine');
  }
  // every bar the song plays, in order (or the pattern on screen, four times)
  const barList = () => { const bars = []; if (songOn()) { for (const x of state.song) for (let r = 0; r < x.n; r++) bars.push(...x.p); } else bars.push(state.slot, state.slot, state.slot, state.slot); return bars; };
  const snapshot = () => JSON.stringify({ tempo: state.tempo, swing: state.swing, slot: state.slot, mode: state.mode, slots: state.slots, song: state.song, mix: state.mix });

  return {
    state, pat, play, preload, save,
    playPat: () => state.slots[ps],
    get playing() { return !!timer; },
    get queued() { return queued; },
    get now() { return now; },
    get nowSlot() { return nowSlot; },
    get ps() { return ps; },
    // where the song is, while one plays
    get pos() { return timer && songOn() ? pos : null; },
    get shown() { return shown.size > 0; },
    get canUndo() { return !!undo; },
    // the song (or the pattern on screen, four times) worked out as sound, faster than real time
    // the song as notes in a MIDI file (or the pattern on screen, four times)
    midi() {
      const bars = barList(), marks = [];
      if (songOn()) { let b = 0; for (const x of state.song) { marks.push([b, x.name || 'Section']); b += x.n * x.p.length; } }
      return toMidi(state, bars, marks);
    },
    // studio: true plays guitar, sax and brass on the studio pass (studio.js): slower, more lifelike
    // studio may also be an object of studio.js options (which sax recordings, vibrato), for listening tests
    // rate: samples a second; mix: a mix to use instead of the song's own (the export renders one group
    // at a time); bars: which patterns to play, in order (default: the song, or this pattern four times)
    // cache: a Map of decoded recordings to share between renders at this rate
    async render({ studio = false, rate = 44100, mix = state.mix, bars = barList(), cache = null } = {}) {
      const sided = sidesOf(state.slots);
      const secs = bars.reduce((a, s) => a + lenOf(state.slots[s].sig) * stepLen(state.slots[s]), 0) + 3;
      const off = new OfflineAudioContext(2, Math.ceil(secs * rate), rate), R = createSound({ ctx: off, cache });
      const urls = new Set(), kinds = new Set();
      for (const s of bars) for (const t of state.slots[s].tracks) { kinds.add(t.id.slice(0, 2)); for (const u of urlsFor(t.id, t.pitch)) urls.add(u); }
      for (const x of mixedIds(mix, [...new Set(bars)].map((s) => state.slots[s]))) { kinds.add(x.id.slice(0, 2)); for (const u of urlsFor(x.id, x.pitch)) urls.add(u); }
      if (kinds.has('t:')) kinds.add('T:');
      if (studio) { await orchTuneReady; R._tuned = true; }   // studio pass only: the Live sound stays as it was
      if (studio && (await privReady)) { R._priv = true; for (const s of bars) for (const t of state.slots[s].tracks) for (const u of privUrls(t.id, t.pitch)) urls.add(u); for (const x of mixedIds(mix, [...new Set(bars)].map((s) => state.slots[s]))) for (const u of privUrls(x.id, x.pitch)) urls.add(u); }
      if (studio) { R.studio = await createStudio(R, { rig: state.rig, ...(typeof studio === 'object' ? studio : {}) }); for (const u of R.studio.urls(kinds)) urls.add(u); R.studio.prepare(state.slots.flatMap((p) => p.tracks.map((t) => (mix ? mixed(t, mix, sided, false)?.id : null) || t.id))); }
      // tried twice: a busy server can refuse one of a burst of requests, and a file without it is a file missing a sound
      await Promise.all([...urls].map((u) => R.load(u).catch(() => R.load(u)).catch(() => {})).concat(R.ready()));
      // each bar's hits are added just before it, while the render waits: planning the whole song up
      // front would leave thousands of silent nodes for the renderer to walk through on every block
      const planBar = (s, t) => { const P = state.slots[s], n = lenOf(P.sig), sl = stepLen(P); for (let k = 0; k < n; k++) hitStep(R, P, k, t + k * sl + offAt(P, k, sl), sl, mix, sided); };
      let t = 0.05;
      bars.forEach((s, b) => {
        const at = t;
        if (b === 0) planBar(s, at);
        else off.suspend(Math.floor((at - 0.1) * rate / 128) * 128 / rate).then(() => { planBar(s, at); off.resume(); });
        t += lenOf(state.slots[s].sig) * stepLen(state.slots[s]);
      });
      return off.startRendering();
    },
    get title() { return state.mode === 'song' ? state.title || 'song' : `pattern ${LETTERS[state.slot]}`; },
    dropUndo() { undo = null; },
    start, stop, toggle: () => (timer ? stop() : start()),
    // a view changed the pattern: save it and tell the others (not the one that did it)
    changed(src) { save(); emit('change', src); },
    listen(l) { L.add(l); return () => L.delete(l); },
    pickSlot(s) {
      if (timer && songOn()) { if (s !== state.slot) toSlot(s); follow = s === ps; return; }   // look at another pattern; the song plays on
      if (timer && s !== state.slot) queued = queued === s ? null : s;   // changes at the end of the bar
      else { queued = null; toSlot(s); ps = state.slot; }
    },
    setSig(sig) {
      const p = pat(), n = lenOf(sig);
      p.sig = SIGS[sig] ? sig : '4/4';
      for (const t of p.tracks) t.steps = Array.from({ length: n }, (_, k) => t.steps[k] || 0);
    },
    // "loop one pattern" or "play the song"; while playing, the song starts from the top at the bar's end
    setMode(md) {
      if (md === state.mode) return;
      state.mode = md; queued = null; follow = true;
      if (timer && songOn()) queued = 0;
      else if (timer) { state.slot = ps; }
      save(); emit('change', 'engine'); emit('bar');
    },
    playFrom(i) {
      if (state.mode !== 'song') this.setMode('song');
      if (timer) { queued = i; follow = true; emit('bar'); } else start(i);
    },
    songSeconds: () => state.song.reduce((a, x) => a + x.n * x.p.reduce((b, s) => b + lenOf(state.slots[s].sig) * stepLen(state.slots[s]), 0), 0),
    // a whole song replaces all eight patterns and the sections; one step of undo
    loadSong(name) {
      const f = SONGS[name]; if (!f) return false;
      const was = !!timer; if (was) stop();
      undo = snapshot();
      const s = f();
      Object.assign(state, { tempo: s.tempo, swing: s.swing, mode: 'song', slots: Array.from({ length: NS }, (_, i) => fixSlot(s.slots[i])), song: fixSong(s.song), rig: fixRig(s.rig), title: name.replace(' (80s synthwave)', '').replace(/ \((.*)\)/, ' - $1'), mix: savedMix(name) });
      state.slot = ps = state.song[0].p[0];
      save(); preload(); emit('change', 'engine');
      if (was) start(0);
      return true;
    },
    undoLoad() {
      if (!undo) return;
      const was = !!timer; if (was) stop();
      const u = JSON.parse(undo); undo = null;
      Object.assign(state, { tempo: u.tempo, swing: u.swing, slot: u.slot, mode: u.mode, slots: Array.from({ length: NS }, (_, i) => fixSlot(u.slots[i])), song: fixSong(u.song), mix: fixMix(u.mix) });
      ps = state.slot; save(); preload(); emit('change', 'engine');
      if (was) start(0);
    },
    setKeep(v) { state.keep = !!v; save(); emit('keep', state.keep); },
    // the mixer: the groups of the song in the pad, and changes to one group (a patch of MIX_DEFAULT's keys)
    mixGroups: () => mixGroups(state.slots),
    // the groups with any notes in these bars
    groupsIn(bars) { const sided = sidesOf(state.slots), out = new Set(); for (const s of new Set(bars || barList())) for (const t of state.slots[s].tracks) if (t.steps.some((v) => v)) out.add(groupOf(t, sided)); return out; },
    setMix(key, patch) {
      const g = { ...MIX_DEFAULT, ...(state.mix[key] || {}), ...patch };
      state.mix = fixMix({ ...state.mix, [key]: g });
      // a group back at every default is dropped, so an untouched mix stays empty
      if (Object.keys(MIX_DEFAULT).every((k) => state.mix[key][k] === MIX_DEFAULT[k])) delete state.mix[key];
      storeMix(state.title, state.mix); save(); preload(); emit('mix', key);
    },
    replaceMix(mix) { state.mix = fixMix(mix); storeMix(state.title, state.mix); save(); preload(); emit('mix', null); },
    // the bars of one section of the song, played once (for a quick listen to the mix)
    sectionBars(i) { const x = state.song[i]; return x ? Array.from({ length: x.n }, () => x.p).flat() : barList(); },
    // which views are on screen; when the last one goes and "keep playing" is off, the music stops
    shownIn(name, on) {
      if (on) shown.add(name); else shown.delete(name);
      if (!shown.size && timer && !state.keep) stop();
      emit('shown', shown.size > 0);
    },
    soundChanged(on) {
      preload();
      if (timer) { clearInterval(timer); timer = null; nextT = clock() + 0.06; tick(); timer = setInterval(tick, 25); }   // the clock changes from the page's to the audio's
      emit('sound', on);
    },
  };
}

// ---- a view of the machine: pads, the song, the sequencer and the track editor, in any element
// opts: { name: 'os' | 'room', toggleSound(), active() -> whether keys should reach it }
export function mountDrums(body, m, S, opts) {
  body.classList.add('drums');
  const state = m.state, pat = m.pat, me = {};
  let open = -1, sel = -1, drawn = -1;

  body.innerHTML = `<p class="mute" ${S.on ? 'hidden' : ''}>Sound is off. <button class="small en">Enable sound</button></p>
    <div class="padbar"><span>Pads play</span><select class="padkit" aria-label="Kit for the pads">${['song', ...Object.keys(PAD_KITS)].map((k) => `<option value="${k}">${esc(PAD_KIT_NAMES[k] || KITS.find((x) => x.id === k).name)}</option>`).join('')}</select></div>
    <div class="pads">${PAD_KEYS.map((key, i) => `<button class="pad p${Math.floor(i / 4)}" data-i="${i}"><b></b><span>${key}</span></button>`).join('')}</div>
    <div class="seq">
      <div class="seqhead">
        <button class="small play">Play</button>
        <label>Tempo <input class="tempo" type="range" min="60" max="240" step="1"><output class="tempo-v"></output></label>
        <label>Swing <input class="swing" type="range" min="0" max="100" step="1"><output class="swing-v"></output></label>
        <button class="small wav" title="Save the song, or this pattern four times, as a WAV file">Save as a sound file</button><button class="small wav studio" title="Slower: guitar through an amp, real sax and brass players, played rather than triggered">Save studio version</button>
        <button class="small mid" title="Save the notes as a MIDI file, to open in a music program (a DAW) and play on its instruments">Save as MIDI</button>
      </div>
      <label class="keep"><input type="checkbox" role="switch" class="keepsw"><span class="sw" aria-hidden="true"></span><span><b>Keep playing when I leave</b>
        <small>The beat carries on round the room and on the computer, with a small player in the corner to stop it.</small></span></label>
      <div class="modes" role="group" aria-label="What Play plays"><button class="mode" data-m="pattern">Loop one pattern</button><button class="mode" data-m="song">Play the song</button></div>
      <div class="songbox">
        <div class="songhead"><span class="songlen"></span>
          <select class="songsel" aria-label="Load a song"><option value="">Load a song…</option>${[...new Set(SONG_LIST.map((x) => x.genre))].map((g) => `<optgroup label="${esc(g)}">${SONG_LIST.filter((x) => x.genre === g).map((x) => `<option>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select>
          <label class="loopl"><input type="checkbox" class="loop"> Loop the song</label>
          <span class="undo" hidden>Your patterns were replaced. <button class="small undob">Undo</button></span>
        </div>
        <div class="timeline"></div>
        <div class="secedit" hidden></div>
        <div class="rig" title="How the bass and guitar are played on the studio version">
          <span class="riglabel">Studio version:</span>${Object.entries({ bassStyle: 'Bass', bassTuning: 'Bass tuning', guitarAmp: 'Guitar amp', guitarTuning: 'Guitar tuning', guitarLead: 'Lead guitar' }).map(([k, label]) =>
            `<label>${label} <select class="rigsel" data-k="${k}">${Object.entries(RIG_CHOICES[k]).map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}</select></label>`).join('')}
        </div>
      </div>
      <div class="seqhead">
        <span class="slots">Pattern ${LETTERS.split('').map((l, i) => `<button class="slot" data-s="${i}" aria-label="Pattern ${l}">${l}</button>`).join('')}</span>
        <label>Time <select class="sig" aria-label="Time signature of this pattern">${Object.entries(SIG_NAMES).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>
        <input class="pname" maxlength="20" placeholder="Name it" aria-label="Name of this pattern">
      </div>
      <div class="seqhead">
        <select class="preset" aria-label="Load a groove into this pattern"><option value="">Load a groove…</option>${Object.keys(PRESETS).map((n) => `<option>${esc(n)}</option>`).join('')}</select>
        <button class="small clear">Clear steps</button>
      </div>
      <div class="tracks"></div>
      <div class="addrow"><select class="addsel" aria-label="Sound for a new track">${soundOptions('lm-2/ride')}</select><button class="small add">Add track</button></div>
      <p class="hint">Click a step for on, again for loud, again for off; drag to paint. Click a track's name to change its sound, level, pan, tuning or reverb. Each pattern has its own time. "Play the song" plays sections in order: pick one to change its patterns and repeats. The real kit and instruments are recordings, so the first play loads them for a moment. Space plays and stops.</p>
      <p class="credit">LinnDrum LM-2 and Roland CR-78 samples: public domain, from the oramics/sampled collection.</p>
    </div>`;
  const $ = (q) => body.querySelector(q);
  const tracksEl = $('.tracks'), lineEl = $('.timeline'), edEl = $('.secedit');
  const changed = () => { drawTracks(); m.changed(me); };
  const songChanged = () => { drawSong(); m.changed(me); };

  // ---- the pads
  function drawPads() {
    const ids = padIds(state.padKit, state);
    body.querySelectorAll('.pad').forEach((b, i) => { b.dataset.id = ids[i]; b.querySelector('b').textContent = info(ids[i])?.name || ''; });
    $('.padkit').value = state.padKit;
  }
  const flash = (el) => { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); };
  const hitPad = (i) => { const el = body.querySelectorAll('.pad')[i]; flash(el); m.play(el.dataset.id); };
  body.querySelectorAll('.pad').forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); hitPad(i); }));
  $('.padkit').addEventListener('change', (e) => { state.padKit = e.target.value; drawPads(); m.changed(me); m.preload(); });
  $('.en').addEventListener('click', () => opts.toggleSound());

  // ---- the tracks
  // opts.compact (the drum pad page on a phone): rows grouped under their instrument, each named by
  // its note or drum; a long pattern shown one bar (or half) at a time; mute, solo and remove move
  // into the row's menu, so the steps get the width
  let page = 0;
  const compactNow = () => !!opts.compact && matchMedia('(max-width: 560px)').matches;
  const groupWord = (id) => (/^[a-zA-Z]:/.test(id) ? WORD[id.slice(0, 2)] || 'Notes' : 'Drums and percussion');
  const shortName = (id) => { const nm = info(id)?.name || id, w = /^[a-zA-Z]:/.test(id) ? WORD[id.slice(0, 2)] : ''; return w && nm.startsWith(w + ' ') ? nm.slice(w.length + 1) : nm; };
  // where a long pattern splits in two: the beat nearest its middle
  const splitOf = (sig) => { const n = lenOf(sig); if (n <= 16) return 0; let best = 0; for (const k of startsOf(sig)) if (Math.abs(k - n / 2) < Math.abs(best - n / 2)) best = k; return best; };
  const pagerEl = document.createElement('div'); pagerEl.className = 'pager'; pagerEl.hidden = true;
  tracksEl.before(pagerEl);
  if (opts.compact) matchMedia('(max-width: 560px)').addEventListener?.('change', () => drawTracks());
  pagerEl.addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (!b) return; page = +b.dataset.p; drawTracks(); });
  function drawTracks() {
    const P = pat(), tr = P.tracks, n = lenOf(P.sig), starts = startsOf(P.sig), lit = m.nowSlot === state.slot ? m.now : -1;
    if (drawn !== state.slot) { open = -1; page = 0; }
    drawn = state.slot;
    if (open >= tr.length) open = -1;
    const compact = compactNow(), cut = compact ? splitOf(P.sig) : 0;
    if (!cut) page = 0;
    const k0 = cut && page ? cut : 0, k1 = cut && !page ? cut : n;
    pagerEl.hidden = !cut;
    if (cut) pagerEl.innerHTML = `<span>Showing</span>${[[0, `steps 1-${cut}`], [1, `steps ${cut + 1}-${n}`]].map(([p, t]) => `<button data-p="${p}" class="${page === p ? 'on' : ''}">${/two bars/.test(P.sig) ? (p ? 'Bar 2' : 'Bar 1') : t}</button>`).join('')}`;
    tracksEl.classList.toggle('compact', compact);
    tracksEl.style.setProperty('--n', k1 - k0);
    let lastGroup = '';
    tracksEl.innerHTML = tr.length ? tr.map((t, i) => {
      const kit = kitOf(t.id);
      const g = compact ? groupWord(t.id) : '', head = compact && g !== lastGroup ? `<div class="tgroup">${esc(g)}</div>` : '';
      lastGroup = g;
      const steps = t.steps.map((v, k) => (k < k0 || k >= k1 ? '' : `<button class="step${starts.has(k) ? ' beat' : ''}${k && starts.has(k) ? ' grp' : ''}${v ? ' lv' + v : ''}${k === lit ? ' now' : ''}" data-k="${k}" aria-label="${esc(info(t.id).name)} step ${k + 1}"></button>`)).join('');
      const edit = open === i ? `<div class="tedit">
          <label class="wide">Sound <select class="tsound">${soundOptions(t.id)}</select></label>
          <label>Level <input class="tvol" type="range" min="0" max="1.25" step="0.05" value="${t.vol}"></label>
          <label>Pan <input class="tpan" type="range" min="-1" max="1" step="0.1" value="${t.pan}"></label>
          <label>Tune <input class="tpitch" type="range" min="-12" max="12" step="1" value="${t.pitch}"><output>${t.pitch > 0 ? '+' : ''}${t.pitch}</output></label>
          <label>Reverb <input class="tverb" type="range" min="0" max="1" step="0.05" value="${t.verb || 0}"></label>
          <div class="tbtns">${compact ? `<button class="small${t.mute ? ' on' : ''}" data-a="mute">${t.mute ? 'Muted' : 'Mute'}</button><button class="small${t.solo ? ' on' : ''}" data-a="solo">${t.solo ? 'Solo on' : 'Solo'}</button><button class="small" data-a="remove">Remove track</button>` : ''}<button class="small" data-a="hear">Hear it</button><button class="small" data-a="rand">Random steps</button><button class="small" data-a="wipe">Clear row</button>
            <button class="small" data-a="dup">Copy track</button><button class="small" data-a="up" ${i ? '' : 'disabled'}>Move up</button><button class="small" data-a="down" ${i < tr.length - 1 ? '' : 'disabled'}>Move down</button><button class="small" data-a="done">Done</button></div>
        </div>` : '';
      return `${head}<div class="trk${open === i ? ' open' : ''}${t.mute ? ' muted' : ''}${t.solo ? ' soloed' : ''}" data-i="${i}"><div class="trow">
          <button class="tname k-${kit}" data-a="edit" title="Change this track"><small>${SHORT[kit]}</small>${esc(compact ? shortName(t.id) : info(t.id).name)}</button>
          <button class="tm${t.mute ? ' on' : ''}" data-a="mute" title="Mute" aria-pressed="${t.mute}">M</button>
          <button class="ts${t.solo ? ' on' : ''}" data-a="solo" title="Solo" aria-pressed="${t.solo}">S</button>
          ${steps}
          <button class="tx" data-a="remove" title="Remove this track" aria-label="Remove ${esc(info(t.id).name)}">×</button>
        </div>${edit}</div>`;
    }).join('') : '<p class="empty">No tracks in this pattern. Load a groove or add a track below.</p>';
    $('.add').disabled = tr.length >= MAX_TRACKS;
    drawSlots();
  }
  function drawSlots() {
    body.querySelectorAll('.slot').forEach((b, i) => {
      const p = state.slots[i];
      b.classList.toggle('on', i === state.slot); b.classList.toggle('queued', state.mode === 'pattern' && i === m.queued);
      b.classList.toggle('playing', m.playing && i === m.ps && (state.mode === 'song' || i !== state.slot));
      b.classList.toggle('has', p.tracks.some((t) => t.steps.some((v) => v)));
      b.title = `Pattern ${LETTERS[i]}${p.name ? ': ' + p.name : ''}${p.sig !== '4/4' ? ' (' + p.sig + ')' : ''}`;
    });
    $('.sig').value = pat().sig;
    if (document.activeElement !== $('.pname')) $('.pname').value = pat().name;
  }
  function drawHead() {
    $('.tempo').value = state.tempo; $('.tempo-v').textContent = state.tempo + ' bpm';
    $('.swing').value = state.swing; $('.swing-v').textContent = state.swing + '%';
    $('.keepsw').checked = !!state.keep;
    const song = state.mode === 'song';
    $('.play').textContent = m.playing ? 'Stop' : song ? 'Play the song' : 'Play'; $('.play').classList.toggle('on', m.playing);
  }

  // ---- the song: a line of sections, and the one picked opened up to change
  const clock = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function drawSong() {
    const on = state.mode === 'song';
    body.querySelectorAll('.mode').forEach((b) => { const a = b.dataset.m === state.mode; b.classList.toggle('on', a); b.setAttribute('aria-pressed', a); });
    $('.songbox').hidden = !on;
    $('.undo').hidden = !m.canUndo;
    if (!on) return;
    body.querySelectorAll('.rigsel').forEach((x) => { x.value = state.rig[x.dataset.k]; });
    const sg = state.song;
    if (sel >= sg.length) sel = -1;
    $('.loop').checked = state.loop;
    const bars = sg.reduce((a, x) => a + x.p.length * x.n, 0);
    $('.songlen').textContent = `Song · ${bars} bar${bars === 1 ? '' : 's'} · ${clock(m.songSeconds())}`;
    lineEl.innerHTML = sg.map((x, i) => `<button class="sec${i === sel ? ' sel' : ''}" data-i="${i}" style="flex-grow:${x.p.length * x.n}" aria-pressed="${i === sel}"
        title="${esc(x.name || 'Part ' + (i + 1))}: ${x.p.map((s) => LETTERS[s]).join(' then ')}, ${x.n} time${x.n > 1 ? 's' : ''}"><b>${esc(x.name || 'Part ' + (i + 1))}</b><span>${x.p.map((s) => LETTERS[s]).join(' ')}${x.n > 1 ? ' ×' + x.n : ''}</span></button>`).join('')
      + (sg.length < MAX_SECS ? '<button class="secadd" title="Add a section after the one picked">+ Section</button>' : '');
    showPos();
    drawSecEdit();
  }
  // the section playing, and how far through it
  function showPos() {
    const p = m.pos;
    lineEl.querySelectorAll('.sec').forEach((b, i) => {
      const x = state.song[i], on = !!p && p.i === i;
      b.classList.toggle('now', on);
      if (on) b.style.setProperty('--p', Math.round(100 * (p.r * x.p.length + p.j + 1) / (x.p.length * x.n)) + '%');
    });
  }
  function drawSecEdit() {
    const x = state.song[sel];
    edEl.hidden = !x;
    if (!x) { edEl.innerHTML = ''; return; }
    const opt = (v) => LETTERS.split('').map((l, s) => `<option value="${s}"${s === v ? ' selected' : ''}>${l}${state.slots[s].name ? ' · ' + esc(state.slots[s].name) : ''}</option>`).join('');
    edEl.innerHTML = `<label>Section <input class="secname" maxlength="16" value="${esc(x.name)}" placeholder="Part ${sel + 1}" aria-label="Section name"></label>
      <span class="secpats">Plays ${x.p.map((s, j) => `<span class="sp"><select data-j="${j}" aria-label="Pattern ${j + 1} of this section">${opt(s)}</select>${x.p.length > 1 ? `<button class="spx" data-j="${j}" title="Take this pattern out" aria-label="Take pattern ${j + 1} out">×</button>` : ''}</span>`).join('<span class="then">then</span>')}
        ${x.p.length < 8 ? '<button class="small" data-a="addp">+ Pattern</button>' : ''}</span>
      <span class="rep">Repeat <button class="small" data-a="less" ${x.n > 1 ? '' : 'disabled'} aria-label="Fewer times">−</button><output>×${x.n}</output><button class="small" data-a="more" ${x.n < 16 ? '' : 'disabled'} aria-label="More times">+</button></span>
      <div class="tbtns"><button class="small" data-a="from">Play from here</button><button class="small" data-a="left" ${sel ? '' : 'disabled'}>Move earlier</button><button class="small" data-a="right" ${sel < state.song.length - 1 ? '' : 'disabled'}>Move later</button>
        <button class="small" data-a="copy" ${state.song.length < MAX_SECS ? '' : 'disabled'}>Copy</button><button class="small" data-a="del" ${state.song.length > 1 ? '' : 'disabled'}>Remove</button><button class="small" data-a="done">Done</button></div>`;
  }
  lineEl.addEventListener('click', (e) => {
    if (e.target.closest('.secadd')) {
      const at = sel >= 0 ? sel + 1 : state.song.length;
      state.song.splice(at, 0, { name: '', p: [state.slot], n: 2 }); sel = at; songChanged(); return;
    }
    const b = e.target.closest('.sec'); if (!b) return;
    sel = sel === +b.dataset.i ? -1 : +b.dataset.i; drawSong();
  });
  edEl.addEventListener('click', (e) => {
    const x = state.song[sel]; if (!x) return;
    const sp = e.target.closest('.spx');
    if (sp) { x.p.splice(+sp.dataset.j, 1); songChanged(); return; }
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const sg = state.song;
    switch (b.dataset.a) {
      case 'addp': x.p.push(x.p[x.p.length - 1]); break;
      case 'less': x.n = Math.max(1, x.n - 1); break;
      case 'more': x.n = Math.min(16, x.n + 1); break;
      case 'left': [sg[sel - 1], sg[sel]] = [sg[sel], sg[sel - 1]]; sel--; break;
      case 'right': [sg[sel + 1], sg[sel]] = [sg[sel], sg[sel + 1]]; sel++; break;
      case 'copy': sg.splice(sel + 1, 0, JSON.parse(JSON.stringify(x))); sel++; break;
      case 'del': sg.splice(sel, 1); sel = Math.min(sel, sg.length - 1); break;
      case 'done': sel = -1; drawSong(); return;
      case 'from': m.playFrom(sel); drawHead(); return;
    }
    songChanged();
  });
  edEl.addEventListener('change', (e) => {
    const x = state.song[sel]; if (!x || !e.target.matches('select[data-j]')) return;
    x.p[+e.target.dataset.j] = +e.target.value; songChanged();
  });
  edEl.addEventListener('input', (e) => {
    const x = state.song[sel]; if (!x || !e.target.matches('.secname')) return;
    x.name = e.target.value;
    const b = lineEl.querySelector(`.sec[data-i="${sel}"] b`); if (b) b.textContent = x.name || 'Part ' + (sel + 1);
    m.changed(me);
  });
  body.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => { m.setMode(b.dataset.m); drawSong(); drawHead(); drawTracks(); }));
  $('.loop').addEventListener('change', (e) => { state.loop = e.target.checked; m.changed(me); });
  $('.songsel').addEventListener('change', (e) => {
    const name = e.target.value; e.target.value = '';
    if (name && m.loadSong(name)) { sel = -1; drawAll(); clearTimeout(undoT); undoT = setTimeout(() => { m.dropUndo(); if (body.isConnected) $('.undo').hidden = true; }, 30000); }
  });
  let undoT = 0;
  $('.undob').addEventListener('click', () => { m.undoLoad(); sel = -1; drawAll(); });

  const trackOf = (el) => { const d = el.closest('.trk'); return d ? +d.dataset.i : -1; };

  // painting steps: the first press picks the value, dragging over others gives them the same
  let paint = null;
  tracksEl.addEventListener('pointerdown', (e) => {
    const s = e.target.closest('.step'); if (!s) return;
    e.preventDefault();
    const i = trackOf(s), t = pat().tracks[i], k = +s.dataset.k;
    paint = (t.steps[k] + 1) % 3;
    setStep(i, k, paint, s);
    if (paint && !m.playing) m.play(t.id, { gain: t.vol * (paint === 2 ? 1 : 0.62), pan: t.pan, pitch: t.pitch, verb: t.verb });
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
      case 'hear': m.play(t.id, { gain: t.vol, pan: t.pan, pitch: t.pitch, verb: t.verb }); return;
      case 'rand': { const p = busy(t.id), st = startsOf(pat().sig); t.steps = t.steps.map((_, k) => (Math.random() < p * (st.has(k) ? 1.6 : 1) ? (Math.random() < 0.2 ? 2 : 1) : 0)); break; }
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
    else if (e.target.matches('.tverb')) t.verb = v;
    else if (e.target.matches('.tpitch')) { t.pitch = v; e.target.nextElementSibling.textContent = (v > 0 ? '+' : '') + v; }
    m.changed(me);
  });
  // let go of a slider and hear what it does now
  tracksEl.addEventListener('change', (e) => {
    const i = trackOf(e.target); if (i < 0) return;
    const t = pat().tracks[i];
    if (e.target.matches('.tsound')) { t.id = e.target.value; m.preload(); changed(); }
    if (!m.playing) m.play(t.id, { gain: t.vol, pan: t.pan, pitch: t.pitch, verb: t.verb });
  });

  $('.add').addEventListener('click', () => {
    const tr = pat().tracks; if (tr.length >= MAX_TRACKS) return;
    tr.push(fixTrack(T($('.addsel').value), lenOf(pat().sig))); open = tr.length - 1; m.preload(); changed();
    tracksEl.lastElementChild?.scrollIntoView({ block: 'nearest' });
  });
  $('.addsel').addEventListener('change', (e) => m.play(e.target.value));
  $('.clear').addEventListener('click', () => { pat().tracks.forEach((t) => t.steps.fill(0)); changed(); });
  $('.preset').addEventListener('change', (e) => {
    const p = PRESETS[e.target.value]; e.target.value = ''; if (!p) return;
    const sig = p.sig || '4/4';
    pat().sig = sig; pat().tracks = p.tracks().map((t) => fixTrack(t, lenOf(sig))); open = -1;
    if (p.tempo) { state.tempo = p.tempo; state.swing = p.swing; drawHead(); }
    m.preload(); changed(); drawSong();
  });
  $('.sig').addEventListener('change', (e) => { m.setSig(e.target.value); changed(); drawSong(); });
  $('.pname').addEventListener('input', (e) => { pat().name = e.target.value.slice(0, 20); drawSlots(); m.changed(me); });
  $('.tempo').addEventListener('input', (e) => { state.tempo = +e.target.value; drawHead(); drawSong(); m.changed(me); });
  $('.swing').addEventListener('input', (e) => { state.swing = +e.target.value; drawHead(); m.changed(me); });
  $('.keepsw').addEventListener('change', (e) => m.setKeep(e.target.checked));
  body.querySelectorAll('.slot').forEach((b) => b.addEventListener('click', () => { m.pickSlot(+b.dataset.s); changed(); }));
  $('.play').addEventListener('click', () => m.toggle());
  $('.mid').addEventListener('click', () => {
    const url = URL.createObjectURL(m.midi());
    const a = document.createElement('a'); a.href = url; a.download = m.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.mid';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  });
  body.querySelectorAll('.rigsel').forEach((x) => x.addEventListener('change', () => { state.rig[x.dataset.k] = x.value; m.changed('rig'); }));
  body.querySelectorAll('.wav').forEach((btn) => btn.addEventListener('click', async (e) => {
    const b = e.currentTarget, studio = b.classList.contains('studio'), label = b.textContent; if (b.disabled) return;
    b.disabled = true; b.textContent = studio ? 'Recording in the studio…' : 'Making the file…';
    try {
      const url = URL.createObjectURL(toWav(await m.render({ studio })));
      const a = document.createElement('a'); a.href = url; a.download = m.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + (studio ? '-studio' : '') + '.wav';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) { console.error(err); }
    b.disabled = false; b.textContent = label;
  }));

  function showNow(k, slot) {
    body.querySelectorAll('.step.now').forEach((s) => s.classList.remove('now'));
    if (k >= 0 && slot === state.slot) body.querySelectorAll(`.step[data-k="${k}"]`).forEach((s) => s.classList.add('now'));
  }
  const drawAll = () => { drawPads(); drawHead(); drawSong(); drawTracks(); };
  const off = m.listen({
    step: showNow,
    play: () => { drawHead(); drawSlots(); },
    keep: () => drawHead(),
    sound: (on) => { $('.mute').hidden = on; },
    // each bar: where the song is; the pattern on screen changes with it while it follows the song
    bar: () => { showPos(); drawSlots(); if (drawn !== state.slot) drawTracks(); },
    change: (src) => { if (src !== me) drawAll(); },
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

  drawAll(); m.preload();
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
      const tr = pat().tracks.slice(0, 8), n = lenOf(pat().sig), rows = Math.max(4, tr.length), cw = (w - 20) / n, rh = Math.min(14, (h - 20) / rows);
      for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) {
        const v = tr[r]?.steps[k] || 0;
        g.fillStyle = v ? KIT_COLOURS[kitOf(tr[r].id)] : (k === m.now && m.nowSlot === state.slot ? '#5a5664' : '#3a3742'); g.globalAlpha = v === 1 ? 0.7 : 1;
        g.fillRect(x + 10 + k * cw, y + 10 + r * rh, cw - 2, rh - 3);
      }
      g.globalAlpha = 1;
    },
  };
}
export const KIT_COLOURS = { synth: '#9b7be0', 'lm-2': '#e9a54c', 'cr-78': '#5fbf77', keys: '#5aa6e0', neon: '#e05aa6', avl: '#d8d2c4', band: '#e0c45a', rock: '#e0645a' };
export { kitOf, SONGS, lenOf, divOf, fixSlot, fixSong, info, SIG_NAMES, WORD };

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
    const show = (m.playing || held) && !m.shown, st = m.state, p = m.pos;
    el.hidden = !show;
    el.classList.toggle('playing', m.playing);
    $('.np-play').textContent = m.playing ? 'Stop' : 'Play';
    $('.np-play').setAttribute('aria-label', m.playing ? 'Stop the beat' : 'Play the beat');
    $('b').textContent = st.mode === 'song' ? 'Drum machine · song' : 'Drum machine';
    $('small').textContent = p ? `${st.song[p.i]?.name || 'Part ' + (p.i + 1)} · ${LETTERS[m.ps]} · ${st.tempo} bpm`
      : `${st.mode === 'song' ? 'Song' : 'Pattern ' + LETTERS[st.slot]} · ${st.tempo} bpm${m.playing ? '' : ' · stopped'}`;
  }
  $('.np-play').addEventListener('click', () => { held = true; m.toggle(); draw(); });
  $('.np-open').addEventListener('click', () => { held = false; opts.open(); });
  $('.np-x').addEventListener('click', () => { held = false; m.stop(); draw(); });
  m.listen({
    play: draw, shown: (s) => { if (s) held = false; draw(); }, change: draw, bar: draw,
    step: (k) => { const n = lenOf(m.playPat().sig); el.querySelectorAll('.np-beat i').forEach((d, i) => d.classList.toggle('on', k >= 0 && Math.floor((k / n) * 4) === i)); },
  });
  draw();
  return { el };
}
