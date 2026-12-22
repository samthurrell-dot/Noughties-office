// src/os/albumsongs.js
// New songs, one in the style of each main Avenged Sevenfold album (Sam, 22 Dec 2026: "an entirely new
// song in each of the album styles using these mixes ... clearly Avenged Sevenfold ... clearly your own").
// Every riff and tune here is new. Each song is longer than the drum pad holds, so it is cut into parts
// the pad can play (parts()), rendered by tools/studio/render_long.py --song <slug>, and mixed with
// that album's style from tools/studio/mix_styles.py.
//
// Notation as in songs.js. Every pattern here is '4/4 two bars' (32 sixteenths) and every track is
// checked to fill it exactly. Lead guitar notes are kept at or below D6 (studio.js drops all leads an
// octave if any goes higher), and the second lead of a twin line is a third above or below in the key.
import { M, D } from './songs.js';

const P = (name, ...tracks) => ({ name, sig: '4/4 two bars', tracks: tracks.flat(Infinity) });
const KK = 'avl/kick-metal', SN = 'avl/snare-tight', HH = 'avl/hat', HO = 'avl/hat-half', T1 = 'avl/tom-hi', T2 = 'avl/tom-mid', T3 = 'avl/tom-floor',
  CR = 'avl/crash-bright', RD = 'avl/ride', RB = 'avl/ride-bell';

// ---- notes and keys
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const midi = (n) => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); if (!m) throw new Error('Not a note: ' + n); return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const nm = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const MINOR = [0, 2, 3, 5, 7, 8, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11];
// a line moved `by` scale steps in a key (tonic as a pitch class, 0 = C): 2 = a third above, -2 a third below
function harm(str, tonic, scale, by) {
  return str.trim().split(/\s+/).map((tok) => {
    const m = /^(.*?)(?::(\d+))?$/.exec(tok); let sym = m[1]; const soft = sym.endsWith('_'); if (soft) sym = sym.slice(0, -1);
    if (!/^[A-G]/.test(sym)) return tok;
    const n = midi(sym), rel = (((n - tonic) % 12) + 12) % 12, i = scale.indexOf(rel);
    if (i < 0) throw new Error(`${sym} is not in the scale`);
    const j = i + by;
    return nm(n - rel + 12 * Math.floor(j / 7) + scale[((j % 7) + 7) % 7]) + (soft ? '_' : '') + (m[2] ? ':' + m[2] : '');
  }).join(' ');
}
// steps a line lasts, so every track can be checked to fill its two bars
const steps = (s) => s.trim().split(/\s+/).filter((t) => t !== '|').reduce((a, t) => a + (+(/:(\d+)$/.exec(t) || [0, 1])[1]), 0);
const rep = (tok, n) => Array(n).fill(tok).join(' ');
const two = (s) => s + s;          // a one-bar drum line, twice
const twice = (s) => s + ' ' + s;  // a line of notes, twice

// the instruments of one song, in its key
function kit(tonic) {
  const chk = (s, who) => { if (steps(s) !== 32) throw new Error(`${who}: ${steps(s)} steps, not 32: ${s}`); return s; };
  const lead = (s) => { for (const t of s.trim().split(/\s+/)) { const m = /^([A-G][#b]?-?\d)/.exec(t); if (m && midi(m[1]) > 86) throw new Error('Lead above D6: ' + t); } return s; };
  const k = {
    drv: (s, o = {}) => M('D:', chk(s, 'rhythm'), { vol: 0.6, pan: 0.4, verb: 0.1, ...o }, { low: 38 }),
    bass: (s, o = {}) => M('B:', chk(s, 'bass'), { vol: 0.95, ...o }),
    leadL: (s, o = {}) => M('R:', lead(chk(s, 'lead')), { vol: 0.6, pan: -0.55, verb: 0.28, ...o }),
    leadR: (s, o = {}) => M('R:', lead(chk(s, 'lead')), { vol: 0.57, pan: 0.55, verb: 0.28, ...o }),
    str: (s, o = {}) => M('V:', chk(s, 'strings'), { vol: 0.65, pan: -0.15, verb: 0.45, ...o }),
    brass: (s, o = {}) => M('T:', chk(s, 'brass').replace(/(^|\s)([A-G][#b]?\d)/g, '$1=$2'),   // single notes, as exact-note chords
      { vol: 0.5, pan: 0.2, verb: 0.35, ...o }),
    piano: (s, o = {}) => M('K:', chk(s, 'piano'), { vol: 0.55, pan: 0.1, verb: 0.35, ...o }),
    dr: (id, s, o = {}) => { const t = s.replace(/[ |]/g, ''); if (t.length !== 32) throw new Error(`${id}: ${t.length} steps, not 32: ${s}`); return D(id, t, o); },
    // two lead players on one line, the right a third away (segments: [line, harmonic minor?, steps away])
    twin: (segs, o = {}) => [k.leadL(segs.map(([s]) => s).join(' '), o),
      k.leadR(segs.map(([s, h, by = 2]) => harm(s, tonic, h ? HARMONIC : MINOR, by)).join(' '), o)],
    gal: (r, beats) => rep(`${r}:2 ${r} ${r}`, beats),   // an eighth and two sixteenths
  };
  // drum grooves
  k.gallop = (crash = 'X') => [k.dr(KK, two('X.xxX.xxX.xxX.xx'), { vol: 1.05 }), k.dr(SN, two('....X.......X...'), { vol: 0.9, verb: 0.05 }),
    k.dr(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.36, pan: -0.3 }), k.dr(CR, crash.padEnd(32, '.'), { vol: 0.55 })];
  k.drive = (crash = 'X') => [k.dr(KK, two('X.X.X.X.X.X.X.X.'), { vol: 1.05 }), k.dr(SN, two('....X.......X...'), { vol: 0.9, verb: 0.05 }),
    k.dr(CR, crash.padEnd(32, '.'), { vol: 0.5 }), k.dr(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.3, pan: -0.3 })];
  k.rock = (crash = '') => [k.dr(KK, two('X.....X.X.......'), { vol: 1 }), k.dr(SN, two('....X.......X...'), { vol: 0.85, verb: 0.05 }),
    k.dr(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.35, pan: 0.3 }), crash ? k.dr(CR, crash.padEnd(32, '.'), { vol: 0.45 }) : []];
  k.half = (crash = 'X') => [k.dr(KK, two('X..X....X.xX....'), { vol: 1.1 }), k.dr(SN, two('........X.......'), { vol: 0.95, verb: 0.1 }),
    k.dr(RB, two('x...x...x...x...'), { vol: 0.38, pan: -0.3 }), k.dr(CR, crash.padEnd(32, '.'), { vol: 0.55 })];
  return k;
}

// a long song as parts the pad can play one after another: each at most 16 patterns and 24 sections,
// cut only between sections, so the parts join on a bar line
function parts(tempo, pats, form, rig) {
  const out = []; let f = [], names = new Set();
  const at = (sel, n) => { const i = sel.findIndex((p) => p.name === n); if (i < 0) throw new Error('No pattern ' + n); return i; };
  const flush = () => {
    if (!f.length) return; const sel = pats.filter((p) => names.has(p.name));
    out.push({ tempo, swing: 0, slots: sel, song: f.map(([name, p, n]) => ({ name, p: p.map((x) => at(sel, x)), n })), rig }); f = []; names = new Set();
  };
  for (const sec of form) { if (new Set([...names, ...sec[1]]).size > 16 || f.length >= 24) flush(); f.push(sec); for (const n of sec[1]) names.add(n); }
  flush();
  return out;
}

// =============================================================================================
// "Crown of Cinders": in the style of City of Evil (2005). F sharp minor, 176 bpm.
// Long and epic: a slow twin-lead opening over strings, a harmonised galloping riff, verses that start
// light and gallop in their second half, a chorus with the tune on two guitars over strings, an eerie
// half-time bridge in the exotic (Phrygian dominant) colour, traded solos left and right, a harmonised
// solo, sweeps, a last double chorus and the riff to finish.
function cinders() {
  const k = kit(6);   // F#
  const { drv, bass, leadL, leadR, str, twin, gal, dr } = k;
  const pats = [
    P('Intro 1', dr(KK, 'X...............X...............', { vol: 0.9 }), dr(T3, '..x...x...x...x...x...x...x...x.', { vol: 0.55, pan: 0.4 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.45 }),
      str('F#m:16 D:16', { vol: 0.75 }), bass('F#1:16 D2:16', { vol: 0.7 }), leadL('C#5:8 D5:4 C#5:4 B4:8 A4:8', { vol: 0.58, pan: -0.2, verb: 0.45 })),
    P('Intro 2', dr(KK, 'X...............X.......X.X.X.X.', { vol: 0.9 }), dr(T3, '..x...x...x...x...x...x...xx.xxx', { vol: 0.6, pan: 0.4 }), dr(SN, '........................X.X.XXXX', { vol: 0.7 }),
      str('E:16 C#:16', { vol: 0.75 }), bass('E2:16 C#2:16', { vol: 0.7 }),
      twin([['B4:8 C#5:4 D5:4', 0], ['C#5:16', 1]], { vol: 0.58, verb: 0.45 })),
    // the main riff: both leads play it in thirds over the gallop
    P('Riff 1', k.gallop('X...............X'), drv(gal('=F#2', 8), { vol: 0.5 }), bass(gal('F#1', 8)),
      twin([['F#4:2 C#5:2 A4:2 F#4:2 G#4:2 A4:2 B4:2 C#5:2 D5:4 C#5:2 B4:2 A4:2 G#4:2 A4:2 B4:2', 0]], { vol: 0.55 })),
    P('Riff 2', k.gallop(), dr(T2, '............................xx..', { vol: 0.7 }), dr(T3, '..............................XX', { vol: 0.8 }),
      drv(gal('=F#2', 4) + ' D5:4 E5:4 C#5:8', { vol: 0.52 }), bass(gal('F#1', 4) + ' D2:4 E2:4 C#2:8'),
      twin([['F#4:2 C#5:2 A4:2 F#4:2 G#4:2 A4:2 B4:2 C#5:2 D5:4 E5:4', 0], ['C#5:8', 1]], { vol: 0.55 })),
    // verses: straight beat and eighth chugs first, the gallop in the second half (light and shade)
    P('Verse 1', k.rock('X'), drv('=F#2:2 =F#2:2 =F#2:2 =F#2:2 D5:4 E5:4 =F#2:2 =F#2:2 =F#2:2 =F#2:2 B5:4 C#5:4', { vol: 0.5 }),
      bass('F#1:8 D2:4 E2:4 F#1:8 B1:4 C#2:4'), leadL('A4:4 B4:4 C#5:8 B4:4 A4:4 F#4:8', { vol: 0.45, pan: -0.2 })),
    P('Verse 2', k.rock(), drv('=F#2:2 =F#2:2 =F#2:2 =F#2:2 D5:4 E5:4 =F#2:2 =F#2:2 =F#2:2 =F#2:2 B5:4 C#5:4', { vol: 0.5 }),
      bass('F#1:8 D2:4 E2:4 F#1:8 B1:4 C#2:4'), leadL('A4:4 B4:4 C#5:8 E5:4 D5:4 C#5:8', { vol: 0.45, pan: -0.2 })),
    P('Verse 3', k.gallop(), drv(gal('=F#2', 2) + ' D5:4 E5:4 ' + gal('=F#2', 2) + ' B5:4 C#5:4', { vol: 0.55 }),
      bass(gal('F#1', 2) + ' D2:4 E2:4 ' + gal('F#1', 2) + ' B1:4 C#2:4'), leadL('A4:4 B4:4 C#5:8 B4:4 A4:4 F#4:8', { vol: 0.5, pan: -0.2 })),
    P('Verse 4', k.gallop(''), dr(SN, '..........................XXxXXX', { vol: 0.8 }), drv(gal('=F#2', 2) + ' D5:4 E5:4 ' + gal('=F#2', 2) + ' B5:4 C#5:4', { vol: 0.55 }),
      bass(gal('F#1', 2) + ' D2:4 E2:4 ' + gal('F#1', 2) + ' B1:4 C#2:4'), leadL('A4:4 B4:4 C#5:8 E5:4 F#5:4 E5:8', { vol: 0.5, pan: -0.2 })),
    P('Pre 1', k.half('X'), drv('D5:16 E5:16', { vol: 0.42 }), str('D:16 E:16'), bass(rep('D2:4', 4) + ' ' + rep('E2:4', 4)),
      leadL('F#5:8 E5:4 D5:4 E5:16', { vol: 0.5, pan: -0.2 })),
    P('Pre 2', k.half(''), dr(SN, '........X...............X.X.XXXX', { vol: 0.9 }), drv('B5:16 C#5:16', { vol: 0.45 }), str('Bm:16 C#:16'),
      bass(rep('B1:4', 4) + ' ' + rep('C#2:4', 4)), leadL('D5:8 C#5:4 B4:4 C#5:16', { vol: 0.5, pan: -0.2 })),
    // the chorus: the tune on both guitars in thirds over open chords and strings
    P('Chorus 1', k.drive(), drv('F#5:16 D5:16', { vol: 0.45 }), str('F#m:16 D:16'), bass(rep('F#1:2', 8) + ' ' + rep('D2:2', 8)),
      twin([['C#5:6 D5:2 C#5:4 A4:4 F#5:8 E5:4 D5:4', 0]], { vol: 0.62 })),
    P('Chorus 2', k.drive(''), drv('A5:16 E5:16', { vol: 0.45 }), str('A:16 E:16'), bass(rep('A1:2', 8) + ' ' + rep('E2:2', 8)),
      twin([['E5:6 F#5:2 E5:4 C#5:4 A4:8 B4:8', 0]], { vol: 0.62 })),
    P('Chorus 3', k.drive('X'), drv('B5:16 D5:16', { vol: 0.45 }), str('Bm:16 D:16'), bass(rep('B1:2', 8) + ' ' + rep('D2:2', 8)),
      twin([['D5:6 E5:2 D5:4 B4:4 F#5:8 E5:4 D5:4', 0]], { vol: 0.62 })),
    P('Chorus 4', k.gallop(''), dr(T1, '........................xx......', { vol: 0.7 }), dr(T3, '............................XXXX', { vol: 0.8 }),
      drv('C#5:32', { vol: 0.45 }), str('C#:32'), bass(rep('C#2:2', 16)), twin([['C#5:16 B4:4 A4:4 G#4:8', 1]], { vol: 0.62 })),
    // the bridge: half time, the exotic colour of C# major over D (F# harmonic minor), one lead singing
    P('Bridge 1', k.half('X'), drv('C#5:16 D5:16', { vol: 0.4 }), str('C#:16 D:16', { vol: 0.75 }), bass('C#2:16 D2:16'),
      leadR('C#5:4 D5:4 F5:8 F#5:4 F5:4 D5:8', { vol: 0.58, pan: 0.3, verb: 0.4 })),
    P('Bridge 2', k.half(''), dr(T3, '........................x.x.xxxx', { vol: 0.7 }), drv('C#5:16 D5:8 C#5:8', { vol: 0.4 }), str('C#:16 D:8 C#:8', { vol: 0.75 }),
      bass('C#2:16 D2:8 C#2:8'), leadR('D5:4 C#5:4 B4:8 C#5:16', { vol: 0.58, pan: 0.3, verb: 0.4 })),
    // traded solos: left, then right, each answering; long singing notes
    P('Trade L1', k.gallop(), drv(gal('F#5', 4) + ' ' + gal('D5', 4), { vol: 0.42 }), bass(gal('F#1', 4) + ' ' + gal('D2', 4)),
      leadL('F#5:6 E5:2 C#5:4 A4:4 B4:4 C#5:4 D5:8', { vol: 0.66 })),
    P('Trade R1', k.gallop(''), drv(gal('A5', 4) + ' ' + gal('E5', 4), { vol: 0.42 }), bass(gal('A1', 4) + ' ' + gal('E2', 4)),
      leadR('A5:6 G#5:2 F#5:4 E5:4 D5:4 E5:4 C#5:8', { vol: 0.64 })),
    P('Trade L2', k.gallop(''), drv(gal('B5', 4) + ' ' + gal('D5', 4), { vol: 0.42 }), bass(gal('B1', 4) + ' ' + gal('D2', 4)),
      leadL('B4:2 C#5:2 D5:2 E5:2 F#5:8 E5:4 D5:4 C#5:8', { vol: 0.66 })),
    P('Trade R2', k.gallop(''), dr(SN, '............................XXXX', { vol: 0.85 }), drv(gal('E5', 4) + ' ' + gal('C#5', 4), { vol: 0.42 }), bass(gal('E2', 4) + ' ' + gal('C#2', 4)),
      leadR('D5:2 E5:2 F#5:2 A5:2 B5:8 A5:4 G#5:4 F5:8', { vol: 0.64 })),
    // then together, in thirds, and the sweeps
    P('Twin 1', k.drive('X'), drv('F#5:16 D5:16', { vol: 0.42 }), str('F#m:16 D:16', { vol: 0.55 }), bass(rep('F#1:2', 8) + ' ' + rep('D2:2', 8)),
      twin([['C#5:4 D5:2 E5:2 F#5:8 E5:2 D5:2 C#5:4 D5:4 B4:4', 0]], { vol: 0.62 })),
    P('Twin 2', k.drive(''), drv('E5:16 C#5:16', { vol: 0.42 }), str('E:16 C#:16', { vol: 0.55 }), bass(rep('E2:2', 8) + ' ' + rep('C#2:2', 8)),
      twin([['B4:4 C#5:2 D5:2 E5:8', 0], ['D5:2 C#5:2 B4:4 C#5:8', 1]], { vol: 0.62 })),
    P('Sweeps 1', k.gallop('X'), drv('F#5:16 D5:16', { vol: 0.4 }), bass(gal('F#1', 4) + ' ' + gal('D2', 4)),
      twin([[twice('F#4 A4 C#5 F#5 A5 F#5 C#5 A4') + ' ' + twice('D4 F#4 A4 D5 F#5 D5 A4 F#4'), 0]], { vol: 0.55 })),
    P('Sweeps 2', k.gallop(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv('E5:16 C#5:16', { vol: 0.4 }), bass(gal('E2', 4) + ' ' + gal('C#2', 4)),
      twin([[twice('E4 G#4 B4 E5 G#5 E5 B4 G#4'), 0], [twice('C#4 F4 G#4 C#5 F5 C#5 G#4 F4'), 1]], { vol: 0.55 })),
    P('End', dr(KK, 'X' + '.'.repeat(31), { vol: 1.1 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.7 }), dr(SN, 'X' + '.'.repeat(31), { vol: 0.9 }),
      drv('F#5:32', { vol: 0.5 }), bass('F#1:32'), str('F#m:32', { vol: 0.6 }), twin([['F#5:32', 0, -2]], { vol: 0.5 })),
  ];
  const V = ['Verse 1', 'Verse 2', 'Verse 3', 'Verse 4'], PR = ['Pre 1', 'Pre 2'], CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], RF = ['Riff 1', 'Riff 2'];
  const form = [
    ['Intro', ['Intro 1', 'Intro 2'], 2], ['Riff', RF, 2],
    ['Verse', V, 1], ['Pre-chorus', PR, 2], ['Chorus', CH, 2], ['Riff', RF, 2],
    ['Verse', V, 2], ['Pre-chorus', PR, 2], ['Chorus', CH, 2], ['Riff', RF, 1],
    ['Bridge', ['Bridge 1', 'Bridge 2'], 2],
    ['Trade', ['Trade L1', 'Trade R1', 'Trade L2', 'Trade R2'], 2],
    ['Twin solo', ['Twin 1', 'Twin 2'], 2], ['Sweeps', ['Sweeps 1', 'Sweeps 2'], 2],
    ['Pre-chorus', PR, 1], ['Chorus', CH, 2], ['Riff', RF, 2], ['End', ['End'], 1],
  ];
  return parts(176, pats, form, { bassStyle: 'growl', bassTuning: 'standard', guitarAmp: 'twinlead', guitarTuning: 'standard' });
}

// =============================================================================================
// "Velvet Gallows": in the style of the 2007 self-titled album. D minor, drop D, 132 bpm.
// Swagger: a syncopated drop D riff with chromatic power chords, verses on chugs and bass with the
// tune on one guitar, a huge chorus with strings and brass doubling the tune, a quiet piano and
// strings bridge, bluesy solos left and right, a harmonised solo, a half-time breakdown, a last
// double chorus.
function gallows() {
  const k = kit(2);   // D
  const { drv, bass, leadL, leadR, str, brass, piano, twin, dr } = k;
  const groove = (crash = 'X') => [dr(KK, two('X..X..X...X.X...'), { vol: 1.05 }), dr(SN, two('....X.......X...'), { vol: 0.92, verb: 0.06 }),
    dr(HO, two('x.x.x.x.x.x.x.x.'), { vol: 0.36, pan: 0.3 }), dr(CR, crash.padEnd(32, '.'), { vol: 0.5 })];
  const R1 = '=D2:2 =D2 . =D2 . =D2:2 F5:3 =D2 G5:2 F5:2';
  const pats = [
    P('Intro 1', dr(T3, 'X.......x.......X.......x.......', { vol: 0.8, pan: 0.3 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.4 }),
      str('Dm:16 Bb:16', { vol: 0.8 }), bass('D1:16 A#1:16', { vol: 0.7 }), leadL('A4:8 A#4:4 A4:4 F4:8 G4:8', { vol: 0.55, pan: -0.2, verb: 0.45 })),
    P('Intro 2', dr(T3, 'X.......x.......X.......x.x.xxxx', { vol: 0.85, pan: 0.3 }), dr(SN, '........................X.X.XXXX', { vol: 0.75 }),
      str('Gm:16 A:16', { vol: 0.8 }), brass('G3:16 A3:16', { vol: 0.4 }), bass('G1:16 A1:16', { vol: 0.7 }),
      twin([['G4:8 A4:4 A#4:4', 0], ['A4:16', 1, -2]], { vol: 0.55, verb: 0.45 })),
    P('Riff 1', groove(), drv(R1 + ' =D2:2 =D2 . =D2 . =D2:2 C5:3 =D2 A#5:4', { vol: 0.56 }),
      bass('D1:2 D1 . D1 . D1:2 F1:3 D1 G1:2 F1:2 D1:2 D1 . D1 . D1:2 C2:3 D1 A#1:4')),
    P('Riff 2', groove(''), dr(T2, '..........................xx....', { vol: 0.7 }), dr(T3, '..............................XX', { vol: 0.8 }),
      drv(R1 + ' =D2:2 =D2 . =D2 . A5:4 G#5:2 G5:2 F5:2', { vol: 0.56 }),
      bass('D1:2 D1 . D1 . D1:2 F1:3 D1 G1:2 F1:2 D1:2 D1 . D1 . A1:4 G#1:2 G1:2 F1:2'),
      leadL('.:16 D5:4 F5:4 G5:4 G#5:2 A5:2', { vol: 0.5 })),
    // verses: chugs and bass, the tune on one guitar
    P('Verse 1', k.rock('X'), drv(rep('=D2:2', 6) + ' F5:2 G5:2 ' + rep('=D2:2', 4) + ' A#5:4 A5:4', { vol: 0.48 }),
      bass('D1:8 D1:4 F1:2 G1:2 D1:8 A#1:4 A1:4'), leadL('D5:3 D5:1 F5:4 E5:4 D5:4 A4:16', { vol: 0.48, pan: -0.2 })),
    P('Verse 2', k.rock(), drv(rep('=D2:2', 6) + ' F5:2 G5:2 ' + rep('=D2:2', 4) + ' A#5:4 A5:4', { vol: 0.48 }),
      bass('D1:8 D1:4 F1:2 G1:2 D1:8 A#1:4 A1:4'), leadL('D5:3 D5:1 F5:4 G5:4 A5:4 G5:8 F5:8', { vol: 0.48, pan: -0.2 })),
    P('Verse 3', groove(''), drv(rep('=D2:2', 6) + ' F5:2 G5:2 ' + rep('=D2:2', 4) + ' A#5:4 A5:4', { vol: 0.52 }),
      bass('D1:8 D1:4 F1:2 G1:2 D1:8 A#1:4 A1:4'), leadL('D5:3 D5:1 F5:4 E5:4 D5:4 A4:16', { vol: 0.5, pan: -0.2 })),
    P('Verse 4', groove(''), dr(SN, '..........................X.XXXX', { vol: 0.8 }), drv(rep('=D2:2', 6) + ' F5:2 G5:2 ' + rep('=D2:2', 4) + ' A#5:4 A5:4', { vol: 0.52 }),
      bass('D1:8 D1:4 F1:2 G1:2 D1:8 A#1:4 A1:4'), leadL('D5:3 D5:1 F5:4 G5:4 A5:4 C6:8 A5:8', { vol: 0.5, pan: -0.2 })),
    P('Pre 1', k.half('X'), drv('A#5:16 C5:16', { vol: 0.42 }), str('Bb:16 C:16'), bass(rep('A#1:2', 8) + ' ' + rep('C2:2', 8)),
      leadL('F5:8 G5:8 A5:12 G5:4', { vol: 0.5, pan: -0.2 })),
    P('Pre 2', k.half(''), dr(SN, '........X...............X.X.XXXX', { vol: 0.9 }), drv('G5:16 A5:16', { vol: 0.45 }), str('Gm:16 A:16'), brass('G3:16 A3:16', { vol: 0.35 }),
      bass(rep('G1:2', 8) + ' ' + rep('A1:2', 8)), leadL('A#5:8 A5:8 G5:4 F5:4 E5:8', { vol: 0.5, pan: -0.2 })),
    // the chorus: tune on two guitars in thirds, brass doubling it, strings under
    P('Chorus 1', k.drive(), drv('D5:16 A#5:16', { vol: 0.45 }), str('Dm:16 Bb:16'), bass(rep('D2:2', 8) + ' ' + rep('A#1:2', 8)),
      twin([['A5:6 G5:2 F5:4 D5:4 F5:8 G5:4 A5:4', 0, -2]], { vol: 0.62 }), brass('A3:6 G3:2 F3:4 D3:4 F3:8 G3:4 A3:4', { vol: 0.42 })),
    P('Chorus 2', k.drive(''), drv('F5:16 C5:16', { vol: 0.45 }), str('F:16 C:16'), bass(rep('F1:2', 8) + ' ' + rep('C2:2', 8)),
      twin([['C6:6 A#5:2 A5:4 F5:4 G5:16', 0, -2]], { vol: 0.62 }), brass('C4:6 A#3:2 A3:4 F3:4 G3:16', { vol: 0.42 })),
    P('Chorus 3', k.drive('X'), drv('D5:16 A#5:16', { vol: 0.45 }), str('Dm:16 Bb:16'), bass(rep('D2:2', 8) + ' ' + rep('A#1:2', 8)),
      twin([['A5:6 G5:2 F5:4 D5:4 F5:4 G5:4 A5:4 A#5:4', 0, -2]], { vol: 0.62 }), brass('A3:6 G3:2 F3:4 D3:4 F3:4 G3:4 A3:4 A#3:4', { vol: 0.42 })),
    P('Chorus 4', k.drive(''), dr(T1, '........................xx......', { vol: 0.7 }), dr(T3, '............................XXXX', { vol: 0.8 }),
      drv('G5:16 A5:16', { vol: 0.45 }), str('Gm:16 A:16'), bass(rep('G1:2', 8) + ' ' + rep('A1:2', 8)),
      twin([['A5:12 G5:2 F5:2', 0, -2], ['E5:16', 1, -2]], { vol: 0.62 }), brass('A3:12 G3:2 F3:2 E3:16', { vol: 0.42 })),
    // the bridge: quiet, piano and strings, the other player singing
    P('Bridge 1', dr(KK, 'X.......X.......X.......X.......', { vol: 0.7 }), dr(RD, two('x...x...x...x...'), { vol: 0.3, pan: -0.3 }),
      piano('Dm:8 Dm:8 Bb:8 Bb:8'), str('Dm:16 Bb:16', { vol: 0.5 }), bass('D2:16 A#1:16', { vol: 0.75 }),
      leadR('F5:8 E5:4 D5:4 C5:8 A4:8', { vol: 0.52, pan: 0.3, verb: 0.45 })),
    P('Bridge 2', dr(KK, 'X.......X.......X.......X.......', { vol: 0.7 }), dr(RD, two('x...x...x...x...'), { vol: 0.3, pan: -0.3 }), dr(SN, '........................x.x.xxXX', { vol: 0.7 }),
      piano('Gm:8 Gm:8 A:8 A:8'), str('Gm:16 A:16', { vol: 0.5 }), bass('G1:16 A1:16', { vol: 0.75 }),
      leadR('D5:8 E5:4 F5:4 E5:16', { vol: 0.52, pan: 0.3, verb: 0.45 })),
    // bluesy solos over the riff, left then right
    P('Solo 1', groove(), drv(R1 + ' =D2:2 =D2 . =D2 . =D2:2 C5:3 =D2 A#5:4', { vol: 0.5 }),
      bass('D1:2 D1 . D1 . D1:2 F1:3 D1 G1:2 F1:2 D1:2 D1 . D1 . D1:2 C2:3 D1 A#1:4'), leadL('A5:4 C6:2 A5:2 G5:4 F5:2 D5:2 F5:8 G#5:2 A5:6', { vol: 0.66 })),
    P('Solo 2', groove(''), drv(R1 + ' =D2:2 =D2 . =D2 . A5:4 G#5:2 G5:2 F5:2', { vol: 0.5 }),
      bass('D1:2 D1 . D1 . D1:2 F1:3 D1 G1:2 F1:2 D1:2 D1 . D1 . A1:4 G#1:2 G1:2 F1:2'), leadR('D6:8 C6:4 A5:4 G5:2 A5:2 G5:2 F5:2 D5:8', { vol: 0.64 })),
    P('Twin 1', k.drive('X'), drv('D5:16 A#5:16', { vol: 0.42 }), str('Dm:16 Bb:16', { vol: 0.55 }), bass(rep('D2:2', 8) + ' ' + rep('A#1:2', 8)),
      twin([['D5:2 E5:2 F5:2 G5:2 A5:8 A#5:4 A5:4 G5:4 F5:4', 0]], { vol: 0.62 })),
    P('Twin 2', k.drive(''), drv('G5:16 A5:16', { vol: 0.42 }), str('Gm:16 A:16', { vol: 0.55 }), bass(rep('G1:2', 8) + ' ' + rep('A1:2', 8)),
      twin([['G5:2 A5:2 A#5:2 C6:2 D6:8', 0, -2], ['C#6:4 A#5:4 A5:8', 1, -2]], { vol: 0.62 })),
    // the breakdown: half time, the riff slowed into chugs
    P('Breakdown', k.half('X'), drv('=D2:3 =D2:3 =D2:2 =D2:2 F5:2 E5:2 =D2:2 =D2:3 =D2:3 =D2:2 A#5:4 A5:4', { vol: 0.56 }),
      bass('D1:3 D1:3 D1:2 D1:2 F1:2 E1:2 D1:2 D1:3 D1:3 D1:2 A#1:4 A1:4', { vol: 1.1 })),
    P('End', dr(KK, 'X' + '.'.repeat(31), { vol: 1.1 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.7 }), dr(SN, 'X' + '.'.repeat(31), { vol: 0.9 }),
      drv('D5:32', { vol: 0.5 }), bass('D1:32'), str('Dm:32', { vol: 0.6 }), brass('D3:32', { vol: 0.4 }), twin([['D5:32', 0]], { vol: 0.5 })),
  ];
  const V = ['Verse 1', 'Verse 2', 'Verse 3', 'Verse 4'], PR = ['Pre 1', 'Pre 2'], CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], RF = ['Riff 1', 'Riff 2'];
  const form = [
    ['Intro', ['Intro 1', 'Intro 2'], 2], ['Riff', RF, 2],
    ['Verse', V, 1], ['Pre-chorus', PR, 1], ['Chorus', CH, 1], ['Riff', RF, 1],
    ['Verse', V, 1], ['Pre-chorus', PR, 1], ['Chorus', CH, 1], ['Riff', RF, 1],
    ['Bridge', ['Bridge 1', 'Bridge 2'], 2],
    ['Solo', ['Solo 1', 'Solo 2'], 2], ['Twin solo', ['Twin 1', 'Twin 2'], 2],
    ['Breakdown', ['Breakdown'], 4],
    ['Pre-chorus', PR, 1], ['Chorus', CH, 2], ['Riff', RF, 1], ['End', ['End'], 1],
  ];
  return parts(132, pats, form, { bassStyle: 'growl', bassTuning: 'dropD', guitarAmp: 'twinlead', guitarTuning: 'dropD' });
}

// slug -> the song, the album mix it is made for, seconds of fade at the end (0 = ends on its last hit)
export const ALBUM_SONGS = {
  'crown-of-cinders': { title: 'Crown of Cinders', album: 'City of Evil', style: 'city-of-evil', parts: cinders, fade: 0 },
  'velvet-gallows': { title: 'Velvet Gallows', album: 'Avenged Sevenfold (2007)', style: 'avenged-sevenfold-2007', parts: gallows, fade: 0 },
};
