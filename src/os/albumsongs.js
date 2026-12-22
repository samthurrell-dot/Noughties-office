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

// =============================================================================================
// "Hymn for the Unburied": in the style of Waking the Fallen (2003). C minor, drop C, 188 bpm.
// Raw and fast: a held-chord opening, a tremolo-picked riff with both leads on top over a thrash
// beat, verses on stop-start chugs (with a tritone), a big melodic chorus, a half-time breakdown,
// solos, and a quiet ending on piano and strings that fades.
function unburied() {
  const k = kit(0);   // C
  const { drv, bass, leadL, leadR, str, piano, twin, dr } = k;
  const skank = (crash = 'X') => [dr(KK, two('X...X...X...X...'), { vol: 1 }), dr(SN, two('..X...X...X...X.'), { vol: 0.85, verb: 0.04 }),
    dr(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.3, pan: 0.3 }), dr(CR, crash.padEnd(32, '.'), { vol: 0.5 })];
  const trem = (a, b, c, d) => [a, b, c, d].map((ch) => ch + ' ' + rep('x', 7)).join(' ');   // tremolo picking, sixteenths
  const VB = '=C2 =C2 . =C2 =C2 . =C2 . =C2 =C2 . =C2 D#5:2 D5:2 =C2 =C2 . =C2 =C2 . =C2 . =C2 =C2 . =C2 F#5:4';
  const VBB = 'C1 C1 . C1 C1 . C1 . C1 C1 . C1 D#1:2 D1:2 C1 C1 . C1 C1 . C1 . C1 C1 . C1 F#1:4';
  const pats = [
    P('Intro 1', dr(KK, 'X...X...X...X...X...X...X...X...', { vol: 0.85 }), dr(T3, '..x...x...x...x...x...x...x...x.', { vol: 0.5, pan: 0.4 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.5 }),
      drv('C5:16 G#5:16', { vol: 0.42 }), bass('C1:16 G#1:16', { vol: 0.75 }), leadR('G5:8 G#5:4 G5:4 D#5:16', { vol: 0.55, pan: 0.3, verb: 0.4 })),
    P('Intro 2', dr(KK, 'X...X...X...X...X...X...XXXXXXXX', { vol: 0.85 }), dr(SN, '........................X.X.XXXX', { vol: 0.8 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.5 }),
      drv('A#5:16 G5:16', { vol: 0.45 }), bass('A#1:16 G1:16', { vol: 0.75 }), twin([['F5:8 D#5:4 F5:4', 0], ['D5:16', 1]], { vol: 0.55, verb: 0.4 })),
    // the riff: tremolo chords, both leads on the tune above, a thrash beat
    P('Riff 1', skank(), drv(trem('C5', 'G#5', 'A#5', 'G5'), { vol: 0.5 }), bass(trem('C2', 'G#1', 'A#1', 'G1')),
      twin([['C5:4 D5:4 D#5:4 F5:4 G5:8 F5:4 D#5:4', 0]], { vol: 0.56 })),
    P('Riff 2', skank(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv(trem('C5', 'G#5', 'A#5', 'G5'), { vol: 0.5 }), bass(trem('C2', 'G#1', 'A#1', 'G1')),
      twin([['D#5:4 F5:4 G5:4 G#5:4', 0], ['G5:8 F5:4 D5:4', 1]], { vol: 0.56 })),
    // verses: stop-start chugs, then the same with the double kick under it
    P('Verse 1', dr(KK, two('XX.XX.X.XX.X....'), { vol: 1 }), dr(SN, two('....X.......X...'), { vol: 0.85 }), dr(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.3, pan: 0.3 }),
      drv(VB, { vol: 0.52 }), bass(VBB), leadL('G4:4 G#4:4 G4:8 F4:4 D#4:4 D4:8', { vol: 0.48, pan: -0.2 })),
    P('Verse 2', dr(KK, two('XXXXXXXXXXXXXXXX'), { vol: 0.8 }), dr(SN, two('....X.......X...'), { vol: 0.85 }), dr(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.3, pan: -0.3 }),
      drv(VB, { vol: 0.55 }), bass(VBB), leadL('G4:4 G#4:4 A#4:8 C5:4 A#4:4 G4:8', { vol: 0.5, pan: -0.2 })),
    P('Pre 1', k.half('X'), drv('G#5:16 A#5:16', { vol: 0.45 }), bass(rep('G#1:2', 8) + ' ' + rep('A#1:2', 8)), leadL('C5:8 D5:8 D#5:16', { vol: 0.5, pan: -0.2 })),
    P('Pre 2', k.half(''), dr(SN, '........X...............X.X.XXXX', { vol: 0.9 }), drv('F5:16 G5:16', { vol: 0.47 }), bass(rep('F1:2', 8) + ' ' + rep('G1:2', 8)),
      leadL('D5:8 C5:8 B4:16', { vol: 0.5, pan: -0.2 })),
    P('Chorus 1', k.drive(), drv('C5:16 G#5:16', { vol: 0.46 }), str('Cm:16 Ab:16', { vol: 0.4 }), bass(rep('C2:2', 8) + ' ' + rep('G#1:2', 8)),
      twin([['G5:6 G#5:2 G5:4 D#5:4 C5:8 D5:4 D#5:4', 0]], { vol: 0.62 })),
    P('Chorus 2', k.drive(''), drv('D#5:16 A#5:16', { vol: 0.46 }), str('Eb:16 Bb:16', { vol: 0.4 }), bass(rep('D#2:2', 8) + ' ' + rep('A#1:2', 8)),
      twin([['D#5:6 F5:2 G5:4 A#5:4 G5:8 F5:4 D#5:4', 0]], { vol: 0.62 })),
    P('Chorus 3', k.drive('X'), drv('C5:16 G#5:16', { vol: 0.46 }), str('Cm:16 Ab:16', { vol: 0.4 }), bass(rep('C2:2', 8) + ' ' + rep('G#1:2', 8)),
      twin([['G5:6 G#5:2 G5:4 D#5:4 C5:6 D5:2 D#5:4 F5:4', 0]], { vol: 0.62 })),
    P('Chorus 4', k.gallop(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv('G5:32', { vol: 0.46 }), str('G:32', { vol: 0.4 }), bass(rep('G1:2', 16)),
      twin([['D5:16 C5:4 B4:4 G4:8', 1]], { vol: 0.62 })),
    // the breakdown: half time, syncopated chugs, then the leads ringing a dissonant pair over it
    P('Breakdown 1', dr(KK, two('X..X..X...X.X.X.'), { vol: 1.1 }), dr(SN, two('........X.......'), { vol: 0.95, verb: 0.1 }), dr(RB, two('x...x...x...x...'), { vol: 0.38 }),
      dr(CR, 'X...............X...............', { vol: 0.55 }),
      drv('=C2:3 =C2:3 =C2:2 .:2 =C2:2 =C2:2 F#5:2 =C2:3 =C2:3 =C2:2 G#5:4 G5:4', { vol: 0.58 }), bass('C1:3 C1:3 C1:2 .:2 C1:2 C1:2 F#1:2 C1:3 C1:3 C1:2 G#1:4 G1:4', { vol: 1.1 })),
    P('Breakdown 2', dr(KK, two('X..X..X...X.X.X.'), { vol: 1.1 }), dr(SN, two('........X.......'), { vol: 0.95, verb: 0.1 }), dr(CR, 'X.......X.......X.......X.......', { vol: 0.55 }),
      drv('=C2:3 =C2:3 =C2:2 .:2 =C2:2 =C2:2 F#5:2 =C2:3 =C2:3 =C2:2 G#5:4 G5:4', { vol: 0.58 }), bass('C1:3 C1:3 C1:2 .:2 C1:2 C1:2 F#1:2 C1:3 C1:3 C1:2 G#1:4 G1:4', { vol: 1.1 }),
      leadL('G5:16 G#5:16', { vol: 0.5 }), leadR('F#5:16 G5:16', { vol: 0.48 })),
    P('Solo 1', skank(), drv(trem('C5', 'G#5', 'A#5', 'G5'), { vol: 0.46 }), bass(trem('C2', 'G#1', 'A#1', 'G1')), leadL('C6:6 A#5:2 G5:4 G#5:4 G5:4 F5:4 D#5:8', { vol: 0.66 })),
    P('Solo 2', skank(''), drv(trem('C5', 'G#5', 'A#5', 'G5'), { vol: 0.46 }), bass(trem('C2', 'G#1', 'A#1', 'G1')), leadR('D#5:2 F5:2 G5:2 A#5:2 C6:8 D6:4 C6:4 A#5:8', { vol: 0.64 })),
    P('Twin 1', k.gallop('X'), drv(k.gal('C5', 4) + ' ' + k.gal('G#5', 4), { vol: 0.44 }), bass(k.gal('C2', 4) + ' ' + k.gal('G#1', 4)),
      twin([['G5:2 F5:2 D#5:2 D5:2 C5:8 D5:2 D#5:2 F5:4 G5:8', 0]], { vol: 0.62 })),
    P('Twin 2', k.gallop(''), dr(SN, '............................XXXX', { vol: 0.85 }), drv(k.gal('A#5', 4) + ' ' + k.gal('G5', 4), { vol: 0.44 }), bass(k.gal('A#1', 4) + ' ' + k.gal('G1', 4)),
      twin([['G#5:4 G5:4 F5:4 D#5:4', 0], ['D5:8 B4:8', 1]], { vol: 0.62 })),
    // the ending: piano and strings carry the chorus tune, softly, and fade
    P('Outro 1', piano('Cm:8 Cm:8 Ab:8 Ab:8', { vol: 0.6 }), str('=G4:6 =G#4:2 =G4:4 =D#4:4 =C4:8 =D4:4 =D#4:4', { vol: 0.5 }), bass('C2:16 G#1:16', { vol: 0.5 })),
    P('Outro 2', piano('Eb:8 Eb:8 G:8 G:8', { vol: 0.6 }), str('=D#4:6 =F4:2 =G4:4 =A#4:4 =G4:8 =B3:8', { vol: 0.5 }), bass('D#2:16 G1:16', { vol: 0.5 })),
  ];
  const V = ['Verse 1', 'Verse 1', 'Verse 2', 'Verse 2'], PR = ['Pre 1', 'Pre 2'], CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], RF = ['Riff 1', 'Riff 2'];
  const form = [
    ['Intro', ['Intro 1', 'Intro 2'], 2], ['Riff', RF, 2],
    ['Verse', V, 1], ['Pre-chorus', PR, 2], ['Chorus', CH, 2], ['Riff', RF, 1],
    ['Verse', V, 1], ['Pre-chorus', PR, 2], ['Chorus', CH, 2], ['Riff', RF, 1],
    ['Breakdown', ['Breakdown 1'], 2], ['Breakdown 2', ['Breakdown 2'], 2],
    ['Solo', ['Solo 1', 'Solo 2'], 2], ['Twin solo', ['Twin 1', 'Twin 2'], 2], ['Riff', RF, 1],
    ['Pre-chorus', PR, 1], ['Chorus', CH, 2], ['Outro', ['Outro 1', 'Outro 2'], 3],
  ];
  return parts(188, pats, form, { bassStyle: 'growl', bassTuning: 'standard', guitarAmp: 'twinlead', guitarTuning: 'dropC' });
}

// =============================================================================================
// "Lanterns for the Lost": in the style of Nightmare (2010). G minor, 112 bpm.
// Dark and heavy: a low piano and strings opening, a chromatic riff (the flat second and the
// tritone), sparse verses that thicken, a slow huge chorus, a dark half-time bridge, slow singing
// solos, the riff to finish.
function lanterns() {
  const k = kit(7);   // G
  const { drv, bass, leadL, leadR, str, piano, twin, dr } = k;
  const heavy = (crash = 'X') => [dr(KK, two('X.XX..X.XX..X.XX'), { vol: 1.05 }), dr(SN, two('....X.......X...'), { vol: 0.95, verb: 0.08 }),
    dr(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.32, pan: -0.3 }), dr(CR, crash.padEnd(32, '.'), { vol: 0.55 })];
  const RA = '=G2:2 =G2 =G2 G#5:2 =G2:2 A5:2 =G2 =G2 A#5:4', RAB = 'G1:2 G1 G1 G#1:2 G1:2 A1:2 G1 G1 A#1:4';
  const pats = [
    P('Intro 1', piano('Gm:16 Eb:16', { vol: 0.6 }), str('Gm:16 Eb:16', { vol: 0.55 }), bass('G1:16 D#2:16', { vol: 0.6 }),
      dr(T3, 'X...............X...............', { vol: 0.6 }), leadR('D5:8 D#5:8 D5:8 A#4:8', { vol: 0.5, pan: 0.3, verb: 0.5 })),
    P('Intro 2', piano('Cm:16 D:16', { vol: 0.6 }), str('Cm:16 D:16', { vol: 0.55 }), bass('C2:16 D2:16', { vol: 0.6 }),
      dr(T3, 'X...............X.......X.X.XXXX', { vol: 0.65 }), dr(SN, '........................x.x.XXXX', { vol: 0.75 }), leadR('C5:8 A#4:8 A4:16', { vol: 0.5, pan: 0.3, verb: 0.5 })),
    P('Riff 1', heavy(), drv(RA + ' =G2:2 =G2 =G2 G#5:2 =G2:2 D#5:4 D5:4', { vol: 0.58 }), bass(RAB + ' G1:2 G1 G1 G#1:2 G1:2 D#2:4 D2:4', { vol: 1.05 })),
    P('Riff 2', heavy(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv(RA + ' =G2:2 =G2 =G2 G#5:2 =G2:2 C#5:4 D5:4', { vol: 0.58 }),
      bass(RAB + ' G1:2 G1 G1 G#1:2 G1:2 C#2:4 D2:4', { vol: 1.05 }), leadL('.:16 G5:4 G#5:4 A5:8', { vol: 0.5 })),
    // verses: sparse first (held chords, kick and snare), then on the riff's chugs
    P('Verse 1', dr(KK, two('X.......X.X.....'), { vol: 0.95 }), dr(SN, two('....X.......X...'), { vol: 0.8 }), dr(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.28, pan: 0.3 }),
      drv('G5:16 G#5:8 F5:8', { vol: 0.36 }), bass('G1:16 G#1:8 F1:8'), leadL('G4:6 A#4:2 A4:8 G4:4 F4:4 D4:8', { vol: 0.5, pan: -0.2 })),
    P('Verse 2', heavy(''), drv(RA + ' =G2:2 =G2 =G2 G#5:2 =G2:2 D#5:4 D5:4', { vol: 0.5 }), bass(RAB + ' G1:2 G1 G1 G#1:2 G1:2 D#2:4 D2:4'),
      leadL('G4:6 A#4:2 C5:8 D5:4 C5:4 A#4:8', { vol: 0.52, pan: -0.2 })),
    P('Pre 1', k.half('X'), drv('D#5:16 F5:16', { vol: 0.44 }), str('Eb:16 F:16'), bass(rep('D#2:2', 8) + ' ' + rep('F1:2', 8)), leadL('A#4:8 C5:8 D5:16', { vol: 0.52, pan: -0.2 })),
    P('Pre 2', k.half(''), dr(SN, '........X...............X.X.XXXX', { vol: 0.9 }), drv('C5:16 D5:16', { vol: 0.46 }), str('Cm:16 D:16'), bass(rep('C2:2', 8) + ' ' + rep('D2:2', 8)),
      leadL('D#5:8 D5:8 C5:8 A4:8', { vol: 0.52, pan: -0.2 })),
    P('Chorus 1', k.drive(), drv('G5:16 D#5:16', { vol: 0.46 }), str('Gm:16 Eb:16'), bass(rep('G1:2', 8) + ' ' + rep('D#2:2', 8)),
      twin([['D5:6 D#5:2 D5:4 A#4:4 G5:8 F5:4 D#5:4', 0]], { vol: 0.62 })),
    P('Chorus 2', k.drive(''), drv('A#5:16 F5:16', { vol: 0.46 }), str('Bb:16 F:16'), bass(rep('A#1:2', 8) + ' ' + rep('F1:2', 8)),
      twin([['A#4:6 C5:2 D5:4 F5:4 D5:8 C5:8', 0]], { vol: 0.62 })),
    P('Chorus 3', k.drive('X'), drv('G5:16 D#5:16', { vol: 0.46 }), str('Gm:16 Eb:16'), bass(rep('G1:2', 8) + ' ' + rep('D#2:2', 8)),
      twin([['D5:6 D#5:2 D5:4 A#4:4 G5:6 A5:2 A#5:8', 0]], { vol: 0.62 })),
    P('Chorus 4', heavy(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv('C5:16 D5:16', { vol: 0.46 }), str('Cm:16 D:16'), bass(rep('C2:2', 8) + ' ' + rep('D2:2', 8)),
      twin([['A#5:8 A5:8', 0, -2], ['F#5:16', 1, -2]], { vol: 0.62 })),
    P('Bridge 1', k.half('X'), drv('C5:16 D5:16', { vol: 0.38 }), str('Cm:16 D:16', { vol: 0.75 }), bass('C2:16 D2:16'), leadR('G5:12 F#5:4 D5:16', { vol: 0.56, pan: 0.3, verb: 0.45 })),
    P('Bridge 2', k.half(''), dr(T3, '........................x.x.xxxx', { vol: 0.7 }), drv('D#5:16 D5:16', { vol: 0.38 }), str('Eb:16 D:16', { vol: 0.75 }), bass('D#2:16 D2:16'),
      leadR('G5:8 A#5:8 A5:16', { vol: 0.56, pan: 0.3, verb: 0.45 })),
    P('Solo 1', k.drive('X'), drv('G5:16 D#5:16', { vol: 0.42 }), bass(rep('G1:2', 8) + ' ' + rep('D#2:2', 8)), leadL('G5:8 A#5:4 A5:2 G5:2 F5:8 D5:8', { vol: 0.66 })),
    P('Solo 2', k.drive(''), drv('A#5:16 F5:16', { vol: 0.42 }), bass(rep('A#1:2', 8) + ' ' + rep('F1:2', 8)), leadR('F5:6 G5:2 A#5:8 C6:4 A#5:4 A5:8', { vol: 0.64 })),
    P('Twin 1', k.drive(''), drv('C5:16 D5:16', { vol: 0.42 }), str('Cm:16 D:16', { vol: 0.5 }), bass(rep('C2:2', 8) + ' ' + rep('D2:2', 8)),
      twin([['D5:4 D#5:4 F5:4 G5:4', 0], ['A5:8 F#5:8', 1]], { vol: 0.62 })),
    P('Twin 2', heavy(''), dr(SN, '............................XXXX', { vol: 0.85 }), drv('G5:16 D#5:16', { vol: 0.42 }), str('Gm:16 Eb:16', { vol: 0.5 }), bass(rep('G1:2', 8) + ' ' + rep('D#2:2', 8)),
      twin([['A#5:8 A5:4 G5:4 D#5:8 D5:8', 0, -2]], { vol: 0.62 })),
    P('End', dr(KK, 'X' + '.'.repeat(31), { vol: 1.1 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.7 }), dr(SN, 'X' + '.'.repeat(31), { vol: 0.9 }),
      drv('G5:32', { vol: 0.5 }), bass('G1:32'), str('Gm:32', { vol: 0.6 }), piano('Gm:32', { vol: 0.5 })),
  ];
  const V = ['Verse 1', 'Verse 1', 'Verse 2', 'Verse 2'], PR = ['Pre 1', 'Pre 2'], CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], RF = ['Riff 1', 'Riff 2'];
  const form = [
    ['Intro', ['Intro 1', 'Intro 2'], 2], ['Riff', RF, 2],
    ['Verse', V, 1], ['Pre-chorus', PR, 1], ['Chorus', CH, 1], ['Riff', RF, 1],
    ['Verse', V, 1], ['Pre-chorus', PR, 1], ['Chorus', CH, 1], ['Riff', RF, 1],
    ['Bridge', ['Bridge 1', 'Bridge 2'], 2], ['Solo', ['Solo 1', 'Solo 2'], 1], ['Twin solo', ['Twin 1', 'Twin 2'], 1],
    ['Pre-chorus', PR, 1], ['Chorus', CH, 2], ['Riff', RF, 2], ['End', ['End'], 1],
  ];
  return parts(112, pats, form, { bassStyle: 'growl', bassTuning: 'standard', guitarAmp: 'twinlead', guitarTuning: 'standard' });
}

// =============================================================================================
// "Iron Psalm": in the style of Hail to the King (2013). A minor, 98 bpm.
// Bare bones and riff-led, classic metal and blues rock: one big single-note riff doubled by the
// bass, thumping roomy drums, a chanting chorus, a half-time bridge, bluesy solos left and right.
function psalm() {
  const k = kit(9);   // A
  const { drv, bass, leadL, leadR, str, twin, dr } = k;
  const stomp = (crash = 'X') => [dr(KK, two('X.....X.X.X.....'), { vol: 1.1 }), dr(SN, two('....X.......X...'), { vol: 1, verb: 0.12 }),
    dr(HO, two('x.x.x.x.x.x.x.x.'), { vol: 0.36, pan: 0.3 }), dr(CR, crash.padEnd(32, '.'), { vol: 0.55 })];
  const RI = '=A2:2 =A2 =C3 =A2:2 =D3:2 =D#3 =E3:3 =G3:2 =E3:2', RIB = 'A1:2 A1 C2 A1:2 D2:2 D#2 E2:3 G2:2 E2:2';
  const R1 = RI + ' =A2:2 =A2 =C3 =A2:2 =G2:2 =E2:4 G5:2 A5:2', R1B = RIB + ' A1:2 A1 C2 A1:2 G1:2 E1:4 G1:2 A1:2';
  const R2 = RI + ' =A2:2 =A2 =C3 =A2:2 =G2:2 F5:4 E5:4', R2B = RIB + ' A1:2 A1 C2 A1:2 G1:2 F1:4 E1:4';
  const pats = [
    P('Intro 1', dr(KK, 'X.......X.......X.......X.......', { vol: 0.9 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.5 }),
      drv('A5:16 F5:16', { vol: 0.4 }), leadL('E5:8 D5:4 C5:4 D5:16', { vol: 0.55, pan: -0.2, verb: 0.45 })),
    P('Intro 2', dr(KK, 'X.......X.......X.......X.X.XXXX', { vol: 0.9 }), dr(SN, '........................X.X.XXXX', { vol: 0.8 }),
      drv('C5:16 E5:16', { vol: 0.42 }), twin([['C5:8 B4:4 A4:4', 0], ['G#4:16', 1]], { vol: 0.55, verb: 0.45 })),
    P('Riff 1', stomp(), drv(R1, { vol: 0.58 }), bass(R1B, { vol: 1.05 })),
    P('Riff 2', stomp(''), dr(T3, '............................XXXX', { vol: 0.85 }), drv(R2, { vol: 0.58 }), bass(R2B, { vol: 1.05 })),
    P('Verse 1', [dr(KK, two('X.......X.X.....'), { vol: 1 }), dr(SN, two('....X.......X...'), { vol: 0.9, verb: 0.12 }), dr(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.3, pan: 0.3 })],
      bass(R1B, { vol: 1.05 }), drv('A5:32', { vol: 0.3 }), leadL('E5:4 D5:4 C5:4 A4:4 C5:8 A4:8', { vol: 0.5, pan: -0.2 })),
    P('Verse 2', stomp(''), drv(R2, { vol: 0.5 }), bass(R2B, { vol: 1.05 }), leadL('E5:4 D5:4 C5:4 D5:4 E5:8 G5:8', { vol: 0.52, pan: -0.2 })),
    P('Pre 1', k.half('X'), drv('F5:16 G5:16', { vol: 0.46 }), bass(rep('F1:2', 8) + ' ' + rep('G1:2', 8)), leadL('A4:8 C5:8 D5:16', { vol: 0.52, pan: -0.2 })),
    P('Pre 2', k.half(''), dr(SN, '........X...............X.X.XXXX', { vol: 0.95 }), drv('D5:16 E5:16', { vol: 0.48 }), bass(rep('D2:2', 8) + ' ' + rep('E2:2', 8)),
      leadL('F5:8 E5:8 D5:8 B4:8', { vol: 0.52, pan: -0.2 })),
    P('Chorus 1', stomp('X'), drv('A5:16 F5:16', { vol: 0.48 }), str('Am:16 F:16', { vol: 0.4 }), bass(rep('A1:2', 8) + ' ' + rep('F1:2', 8)),
      twin([['E5:6 D5:2 C5:4 D5:4 E5:8 G5:4 E5:4', 0]], { vol: 0.62 })),
    P('Chorus 2', stomp(''), drv('C5:16 G5:16', { vol: 0.48 }), str('C:16 G:16', { vol: 0.4 }), bass(rep('C2:2', 8) + ' ' + rep('G1:2', 8)),
      twin([['C5:6 D5:2 E5:4 G5:4 A5:16', 0]], { vol: 0.62 })),
    P('Chorus 3', stomp('X'), drv('A5:16 F5:16', { vol: 0.48 }), str('Am:16 F:16', { vol: 0.4 }), bass(rep('A1:2', 8) + ' ' + rep('F1:2', 8)),
      twin([['E5:6 D5:2 C5:4 D5:4 E5:4 G5:4 A5:8', 0]], { vol: 0.62 })),
    P('Chorus 4', stomp(''), dr(T3, '............................XXXX', { vol: 0.85 }), drv('D5:16 E5:16', { vol: 0.48 }), str('Dm:16 E:16', { vol: 0.4 }),
      bass(rep('D2:2', 8) + ' ' + rep('E2:2', 8)), twin([['D5:8 C5:8', 0], ['B4:16', 1]], { vol: 0.62 })),
    P('Bridge 1', k.half('X'), drv('D5:16 F5:16', { vol: 0.42 }), bass('D2:16 F1:16'), str('Dm:16 F:16', { vol: 0.5 }), leadR('A5:12 G5:4 E5:16', { vol: 0.56, pan: 0.3, verb: 0.4 })),
    P('Bridge 2', k.half(''), dr(T3, '........................x.x.xxxx', { vol: 0.75 }), drv('G5:16 E5:16', { vol: 0.42 }), bass('G1:16 E1:16'), str('G:16 E:16', { vol: 0.5 }),
      leadR('G5:8 D5:8 E5:16', { vol: 0.56, pan: 0.3, verb: 0.4 })),
    P('Solo 1', stomp(), drv(R1, { vol: 0.5 }), bass(R1B, { vol: 1.05 }), leadL('A5:4 C6:4 A5:2 G5:2 E5:4 G5:6 A5:2 C6:8', { vol: 0.66 })),
    P('Solo 2', stomp(''), drv(R2, { vol: 0.5 }), bass(R2B, { vol: 1.05 }), leadR('E5:2 G5:2 A5:2 C6:2 D6:8 C6:4 A5:4 G5:8', { vol: 0.64 })),
    P('Twin 1', stomp('X'), drv('F5:16 G5:16', { vol: 0.44 }), bass(rep('F1:2', 8) + ' ' + rep('G1:2', 8)), twin([['C5:4 D5:4 E5:4 F5:4 G5:8 E5:8', 0]], { vol: 0.62 })),
    P('Twin 2', stomp(''), dr(SN, '............................XXXX', { vol: 0.9 }), drv('A5:16 E5:16', { vol: 0.44 }), bass(rep('A1:2', 8) + ' ' + rep('E1:2', 8)),
      twin([['A5:8 G5:8', 0, -2], ['E5:16', 1, -2]], { vol: 0.62 })),
    P('End', dr(KK, 'X' + '.'.repeat(31), { vol: 1.1 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.7 }), dr(SN, 'X' + '.'.repeat(31), { vol: 0.9 }),
      drv('A5:32', { vol: 0.5 }), bass('A1:32'), twin([['A4:32', 0]], { vol: 0.5 })),
  ];
  const V = ['Verse 1', 'Verse 1', 'Verse 2', 'Verse 2'], PR = ['Pre 1', 'Pre 2'], CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], RF = ['Riff 1', 'Riff 2'];
  const form = [
    ['Intro', ['Intro 1', 'Intro 2'], 1], ['Riff', RF, 2],
    ['Verse', V, 1], ['Pre-chorus', PR, 1], ['Chorus', CH, 1], ['Riff', RF, 1],
    ['Verse', V, 1], ['Pre-chorus', PR, 1], ['Chorus', CH, 1], ['Riff', RF, 1],
    ['Bridge', ['Bridge 1', 'Bridge 2'], 2], ['Solo', ['Solo 1', 'Solo 2'], 1], ['Twin solo', ['Twin 1', 'Twin 2'], 1],
    ['Chorus', CH, 2], ['Riff', RF, 1], ['End', ['End'], 1],
  ];
  return parts(98, pats, form, { bassStyle: 'growl', bassTuning: 'standard', guitarAmp: 'twinlead', guitarTuning: 'standard' });
}

// =============================================================================================
// "Ruin Choir": in the style of Sounding the Seventh Trumpet (2001). C sharp minor, drop C, 200 bpm.
// The rawest: a hardcore-fast riff on a thrash beat, chugging verses, a short melodic chorus, a heavy
// breakdown, one harmonised lead break, and straight back into the riff to end.
function ruin() {
  const k = kit(1);   // C#
  const { drv, bass, leadL, twin, dr } = k;
  const skank = (crash = 'X') => [dr(KK, two('X...X...X...X...'), { vol: 1 }), dr(SN, two('..X...X...X...X.'), { vol: 0.88 }),
    dr(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.3, pan: 0.3 }), dr(CR, crash.padEnd(32, '.'), { vol: 0.5 })];
  const RF1 = '=C#2 =C#2 =C#2 =C#2 E5:2 =C#2 =C#2 D#5:2 =C#2 =C#2 D5:4', RF1B = 'C#1 C#1 C#1 C#1 E1:2 C#1 C#1 D#1:2 C#1 C#1 D1:4';
  const pats = [
    P('Intro', dr(KK, 'X...X...X...X...X...X...XXXXXXXX', { vol: 0.9 }), dr(SN, '........................X.X.XXXX', { vol: 0.8 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.5 }),
      drv('C#5:16 A5:16', { vol: 0.45 }), bass('C#1:16 A1:16', { vol: 0.8 })),
    P('Riff 1', skank(), drv(RF1 + ' ' + RF1, { vol: 0.56 }), bass(RF1B + ' ' + RF1B)),
    P('Riff 2', skank(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv(RF1 + ' A5:4 G#5:4 G5:4 F#5:4', { vol: 0.56 }), bass(RF1B + ' A1:4 G#1:4 G1:4 F#1:4')),
    P('Verse 1', dr(KK, two('XX.XX.X.XX.X....'), { vol: 1 }), dr(SN, two('....X.......X...'), { vol: 0.88 }), dr(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.3 }),
      drv(rep('=C#2', 12) + ' E5:2 D#5:2 ' + rep('=C#2', 12) + ' G5:4', { vol: 0.54 }), bass(rep('C#1', 12) + ' E1:2 D#1:2 ' + rep('C#1', 12) + ' G1:4'),
      leadL('G#4:8 A4:4 G#4:4 E4:8 D#4:8', { vol: 0.45, pan: -0.2 })),
    P('Verse 2', dr(KK, two('XXXXXXXXXXXXXXXX'), { vol: 0.8 }), dr(SN, two('....X.......X...'), { vol: 0.88 }), dr(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.3, pan: -0.3 }),
      drv(rep('=C#2', 12) + ' E5:2 D#5:2 ' + rep('=C#2', 12) + ' G5:4', { vol: 0.56 }), bass(rep('C#1', 12) + ' E1:2 D#1:2 ' + rep('C#1', 12) + ' G1:4'),
      leadL('G#4:8 B4:4 C#5:4 E5:8 D#5:8', { vol: 0.47, pan: -0.2 })),
    P('Chorus 1', k.drive(), drv('A5:16 E5:16', { vol: 0.48 }), bass(rep('A1:2', 8) + ' ' + rep('E2:2', 8)), twin([['E5:6 F#5:2 E5:4 C#5:4 B4:8 C#5:8', 0]], { vol: 0.6 })),
    P('Chorus 2', k.drive(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv('B5:16 G#5:16', { vol: 0.48 }), bass(rep('B1:2', 8) + ' ' + rep('G#1:2', 8)),
      twin([['D#5:6 E5:2 F#5:4 E5:4', 0], ['D#5:8 C5:8', 1]], { vol: 0.6 })),
    P('Breakdown', dr(KK, two('X..X..X...X.X.X.'), { vol: 1.1 }), dr(SN, two('........X.......'), { vol: 0.95, verb: 0.1 }), dr(CR, 'X.......X.......X.......X.......', { vol: 0.55 }),
      drv('=C#2:3 =C#2:3 =C#2:2 .:2 =C#2:2 =C#2:2 G5:2 =C#2:3 =C#2:3 =C#2:2 A5:4 G#5:4', { vol: 0.6 }), bass('C#1:3 C#1:3 C#1:2 .:2 C#1:2 C#1:2 G1:2 C#1:3 C#1:3 C#1:2 A1:4 G#1:4', { vol: 1.1 })),
    P('Lead 1', skank('X'), drv(RF1 + ' ' + RF1, { vol: 0.5 }), bass(RF1B + ' ' + RF1B), twin([['C#5:2 D#5:2 E5:2 F#5:2 G#5:8 F#5:4 E5:4 D#5:8', 0]], { vol: 0.62 })),
    P('Lead 2', skank(''), dr(SN, '............................XXXX', { vol: 0.85 }), drv(RF1 + ' A5:4 G#5:4 G5:4 F#5:4', { vol: 0.5 }), bass(RF1B + ' A1:4 G#1:4 G1:4 F#1:4'),
      twin([['E5:4 D#5:4 C#5:4 B4:4 A4:8', 0], ['G#4:8', 1]], { vol: 0.62 })),
    P('End', dr(KK, 'X' + '.'.repeat(31), { vol: 1.1 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.7 }), dr(SN, 'X' + '.'.repeat(31), { vol: 0.9 }),
      drv('C#5:32', { vol: 0.5 }), bass('C#1:32')),
  ];
  const V = ['Verse 1', 'Verse 1', 'Verse 2', 'Verse 2'], CH = ['Chorus 1', 'Chorus 2'], RF = ['Riff 1', 'Riff 2'];
  const form = [
    ['Intro', ['Intro'], 2], ['Riff', RF, 2], ['Verse', V, 2], ['Chorus', CH, 2], ['Riff', RF, 2],
    ['Verse', V, 2], ['Chorus', CH, 2], ['Breakdown', ['Breakdown'], 8], ['Lead', ['Lead 1', 'Lead 2'], 4],
    ['Riff', RF, 1], ['Chorus', CH, 4], ['Riff', RF, 2], ['End', ['End'], 1],
  ];
  return parts(200, pats, form, { bassStyle: 'growl', bassTuning: 'standard', guitarAmp: 'twinlead', guitarTuning: 'dropC' });
}

// =============================================================================================
// "Orbit of Small Gods": in the style of The Stage (2016). F minor, drop C, 150 bpm.
// Progressive and wide: a long orchestral opening, a riff grouped 3+3+3+3+4 against the beat,
// verses that start light, a soaring chorus on the major chords of the key, a quiet piano and
// strings interlude, a long build with the leads trading, a big harmonised solo, and an
// orchestral fade.
function orbit() {
  const k = kit(5);   // F
  const { drv, bass, leadL, leadR, str, brass, piano, twin, dr } = k;
  const grouped = (crash = 'X') => [dr(KK, two('X..X..X..X..X...'), { vol: 1.05 }), dr(SN, two('....X.......X...'), { vol: 0.9, verb: 0.08 }),
    dr(RB, two('x..x..x..x..x...'), { vol: 0.34, pan: -0.3 }), dr(CR, crash.padEnd(32, '.'), { vol: 0.5 })];
  const GR = '=F2:3 =F2:3 G#5:3 =F2:3 A#5:4 =F2:3 =F2:3 C#5:3 =F2:3 C5:4', GRB = 'F1:3 F1:3 G#1:3 F1:3 A#1:4 F1:3 F1:3 C#2:3 F1:3 C2:4';
  const pats = [
    P('Intro 1', dr(T3, 'X...............X...............', { vol: 0.6 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.35 }),
      str('Fm:16 Db:16', { vol: 0.8 }), brass('F3:16 F3:16', { vol: 0.32 }), bass('F1:16 C#2:16', { vol: 0.6 }), leadR('C5:8 C#5:4 C5:4 G#4:16', { vol: 0.52, pan: 0.3, verb: 0.5 })),
    P('Intro 2', dr(T3, 'X...............X.......x.x.xxxx', { vol: 0.65 }), dr(SN, '........................x.x.XXXX', { vol: 0.7 }),
      str('Bbm:16 C:16', { vol: 0.8 }), brass('F3:16 E3:16', { vol: 0.32 }), bass('A#1:16 C2:16', { vol: 0.6 }), twin([['A#4:8 C5:4 C#5:4', 0], ['C5:16', 1]], { vol: 0.52, verb: 0.5 })),
    P('Riff 1', grouped(), drv(GR, { vol: 0.56 }), bass(GRB, { vol: 1.05 })),
    P('Riff 2', grouped(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv(GR, { vol: 0.56 }), bass(GRB, { vol: 1.05 }),
      twin([['F5:12 D#5:4 C5:16', 0, -2]], { vol: 0.55 })),
    P('Verse 1', [dr(KK, two('X.......X.X.....'), { vol: 0.95 }), dr(SN, two('....X.......X...'), { vol: 0.8 }), dr(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.28, pan: 0.3 })],
      drv('F5:16 C#5:16', { vol: 0.34 }), bass('F1:8 F1:8 C#2:8 C#2:8'), leadL('C5:4 C#5:4 C5:8 G#4:4 A#4:4 C5:8', { vol: 0.5, pan: -0.2 })),
    P('Verse 2', grouped(''), drv(GR, { vol: 0.5 }), bass(GRB), leadL('C5:4 C#5:4 D#5:8 F5:4 D#5:4 C5:8', { vol: 0.52, pan: -0.2 })),
    P('Pre 1', k.half('X'), drv('C#5:16 D#5:16', { vol: 0.44 }), str('Db:16 Eb:16'), bass(rep('C#2:2', 8) + ' ' + rep('D#2:2', 8)), leadL('F5:8 G5:8 G#5:16', { vol: 0.52, pan: -0.2 })),
    P('Pre 2', k.half(''), dr(SN, '........X...............X.X.XXXX', { vol: 0.9 }), drv('A#5:16 C5:16', { vol: 0.46 }), str('Bbm:16 C:16'), bass(rep('A#1:2', 8) + ' ' + rep('C2:2', 8)),
      leadL('G#5:8 G5:8 E5:16', { vol: 0.52, pan: -0.2 })),
    P('Chorus 1', k.drive(), drv('C#5:16 G#5:16', { vol: 0.46 }), str('Db:16 Ab:16'), bass(rep('C#2:2', 8) + ' ' + rep('G#1:2', 8)),
      twin([['F5:6 D#5:2 C#5:4 C5:4 C#5:8 D#5:4 C5:4', 0]], { vol: 0.62 })),
    P('Chorus 2', k.drive(''), drv('D#5:16 F5:16', { vol: 0.46 }), str('Eb:16 Fm:16'), bass(rep('D#2:2', 8) + ' ' + rep('F1:2', 8)),
      twin([['G5:6 G#5:2 G5:4 D#5:4 C5:16', 0]], { vol: 0.62 })),
    P('Chorus 3', k.drive('X'), drv('C#5:16 G#5:16', { vol: 0.46 }), str('Db:16 Ab:16'), bass(rep('C#2:2', 8) + ' ' + rep('G#1:2', 8)),
      twin([['F5:6 D#5:2 C#5:4 C5:4 C#5:4 D#5:4 F5:8', 0]], { vol: 0.62 }), brass('F3:6 D#3:2 C#3:4 C3:4 C#3:4 D#3:4 F3:8', { vol: 0.38 })),
    P('Chorus 4', k.drive(''), dr(T3, '............................XXXX', { vol: 0.8 }), drv('A#5:16 C5:16', { vol: 0.46 }), str('Bbm:16 C:16'), bass(rep('A#1:2', 8) + ' ' + rep('C2:2', 8)),
      twin([['G#5:8 G5:8', 0, -2], ['E5:16', 1, -2]], { vol: 0.62 }), brass('G#3:8 G3:8 E3:16', { vol: 0.38 })),
    // the interlude: quiet, piano, strings and soft brass, the ride only
    P('Interlude 1', dr(RD, two('x...x...x...x...'), { vol: 0.28, pan: -0.3 }), piano('Fm:8 Fm:8 Db:8 Db:8', { vol: 0.6 }), str('Fm:16 Db:16', { vol: 0.5 }),
      brass('C3:16 C#3:16', { vol: 0.25 }), bass('F1:16 C#2:16', { vol: 0.55 }), leadR('G#5:8 G5:4 F5:4 C#5:16', { vol: 0.46, pan: 0.35, verb: 0.55 })),
    P('Interlude 2', dr(RD, two('x...x...x...x...'), { vol: 0.28, pan: -0.3 }), dr(T3, '........................x.x.xxxx', { vol: 0.55 }), piano('Ab:8 Ab:8 Eb:8 Eb:8', { vol: 0.6 }),
      str('Ab:16 Eb:16', { vol: 0.5 }), brass('C3:16 A#2:16', { vol: 0.25 }), bass('G#1:16 D#2:16', { vol: 0.55 }), leadR('C6:8 A#5:4 G#5:4 G5:16', { vol: 0.46, pan: 0.35, verb: 0.55 })),
    // the build: the grouped riff again, the leads trading phrases
    P('Build L', grouped('X'), drv(GR, { vol: 0.48 }), bass(GRB), str('Fm:16 Db:16', { vol: 0.4 }), leadL('C5:4 F5:4 G5:4 G#5:4 G5:8 F5:8', { vol: 0.64 })),
    P('Build R', grouped(''), dr(SN, '............................XXXX', { vol: 0.85 }), drv(GR, { vol: 0.48 }), bass(GRB), str('Fm:16 Db:16', { vol: 0.4 }),
      leadR('D#5:4 G5:4 G#5:4 A#5:4 C6:16', { vol: 0.62 })),
    P('Twin 1', k.drive('X'), drv('C#5:16 G#5:16', { vol: 0.44 }), str('Db:16 Ab:16', { vol: 0.55 }), bass(rep('C#2:2', 8) + ' ' + rep('G#1:2', 8)),
      twin([['F5:2 G5:2 G#5:2 A#5:2 C6:8 A#5:4 G#5:4 G5:8', 0, -2]], { vol: 0.62 })),
    P('Twin 2', k.drive(''), drv('D#5:16 F5:16', { vol: 0.44 }), str('Eb:16 Fm:16', { vol: 0.55 }), bass(rep('D#2:2', 8) + ' ' + rep('F1:2', 8)),
      twin([['G5:4 G#5:4 A#5:8 G#5:4 G5:4 F5:8', 0, -2]], { vol: 0.62 })),
    P('Outro', dr(T3, 'X...............X...............', { vol: 0.55 }), dr(CR, 'X' + '.'.repeat(31), { vol: 0.4 }), str('Fm:16 Db:16', { vol: 0.8 }),
      brass('F3:16 F3:16', { vol: 0.35 }), piano('Fm:16 Db:16', { vol: 0.5 }), bass('F1:16 C#2:16', { vol: 0.6 }), twin([['C5:16 C#5:16', 0]], { vol: 0.5, verb: 0.5 })),
  ];
  const V = ['Verse 1', 'Verse 1', 'Verse 2', 'Verse 2'], PR = ['Pre 1', 'Pre 2'], CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], RF = ['Riff 1', 'Riff 2'];
  const form = [
    ['Intro', ['Intro 1', 'Intro 2'], 2], ['Riff', RF, 2],
    ['Verse', V, 1], ['Pre-chorus', PR, 1], ['Chorus', CH, 2], ['Riff', RF, 1],
    ['Verse', V, 2], ['Pre-chorus', PR, 1], ['Chorus', CH, 2],
    ['Interlude', ['Interlude 1', 'Interlude 2'], 2], ['Build', ['Build L', 'Build R'], 3], ['Twin solo', ['Twin 1', 'Twin 2'], 3], ['Riff', RF, 1],
    ['Pre-chorus', PR, 1], ['Chorus', CH, 2], ['Outro', ['Outro'], 4],
  ];
  return parts(150, pats, form, { bassStyle: 'growl', bassTuning: 'standard', guitarAmp: 'twinlead', guitarTuning: 'dropC' });
}

// slug -> the song, the album mix it is made for, seconds of fade at the end (0 = ends on its last hit)
export const ALBUM_SONGS = {
  'crown-of-cinders': { title: 'Crown of Cinders', album: 'City of Evil', style: 'city-of-evil', parts: cinders, fade: 0 },
  'velvet-gallows': { title: 'Velvet Gallows', album: 'Avenged Sevenfold (2007)', style: 'avenged-sevenfold-2007', parts: gallows, fade: 0 },
  'hymn-for-the-unburied': { title: 'Hymn for the Unburied', album: 'Waking the Fallen', style: 'waking-the-fallen', parts: unburied, fade: 10 },
  'lanterns-for-the-lost': { title: 'Lanterns for the Lost', album: 'Nightmare', style: 'nightmare', parts: lanterns, fade: 0 },
  'iron-psalm': { title: 'Iron Psalm', album: 'Hail to the King', style: 'hail-to-the-king', parts: psalm, fade: 0 },
  'ruin-choir': { title: 'Ruin Choir', album: 'Sounding the Seventh Trumpet', style: 'sounding-the-seventh-trumpet', parts: ruin, fade: 0 },
  'orbit-of-small-gods': { title: 'Orbit of Small Gods', album: 'The Stage', style: 'the-stage', parts: orbit, fade: 12 },
};
