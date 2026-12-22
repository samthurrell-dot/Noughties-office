// src/os/packs.js
// Band packages: a song written to show off a style of band, with the rig (amp, bass, tuning) that
// goes with it. The rig's amp is also a choice on the drum pad for any song ("Guitar amp").
//
// "Twin-lead metal" (15 Dec 2026): in the style of melodic metal bands with two lead guitarists
// (Avenged Sevenfold is the model Sam named): galloping rhythm guitar, two lead guitars playing the
// same line a third apart (one left, one right), quick arpeggio sweeps in the solo, and a breakdown
// where the bass leads and the guitars mostly drop out. Every part here is new, written for the pad;
// no riff or tune is taken from any band's songs.
import { M, D } from './songs.js';

const P = (name, sig, ...tracks) => ({ name, sig, tracks: tracks.flat(Infinity) });
function song(tempo, pats, form) {
  const at = (n) => { const i = pats.findIndex((p) => p.name === n); if (i < 0) throw new Error('No pattern ' + n); return i; };
  if (pats.length > 16) throw new Error('More than 16 patterns');
  return { tempo, swing: 0, slots: pats, song: form.map(([name, p, n]) => ({ name, p: p.map(at), n })) };
}
// the kit's tighter snare, a kick with more beater click, and a brighter crash (Sam, 15 Dec 2026)
const KK = 'avl/kick-metal', SN = 'avl/snare-tight', HH = 'avl/hat', HO = 'avl/hat-half', T1 = 'avl/tom-hi', T2 = 'avl/tom-mid', T3 = 'avl/tom-floor',
  CR = 'avl/crash-bright', RD = 'avl/ride', RB = 'avl/ride-bell';

// ---- harmony: a second lead line a set number of scale steps from the first (2 = a third above,
// -2 = a third below), in the scale given, so the interval is major or minor as the key wants
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const name = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
// scales as steps above E, lowest first
export const E_MINOR = [0, 2, 3, 5, 7, 8, 10];        // E F# G A B C D
export const E_HARMONIC = [0, 2, 3, 5, 7, 8, 11];     // with D#, over the B major chord
const TONIC = 4;   // E
export function harm(str, scale, by) {
  return str.trim().split(/\s+/).map((tok) => {
    const m = /^(.*?)(?::(\d+))?$/.exec(tok);
    let sym = m[1]; const soft = sym.endsWith('_'); if (soft) sym = sym.slice(0, -1);
    if (!/^[A-G]/.test(sym)) return tok;   // a rest or a repeat
    const n = midi(sym), rel = (((n - TONIC) % 12) + 12) % 12, i = scale.indexOf(rel);
    if (i < 0) throw new Error(`${sym} is not in the scale`);
    const j = i + by, out = n - rel + 12 * Math.floor(j / 7) + scale[((j % 7) + 7) % 7];
    return name(out) + (soft ? '_' : '') + (m[2] ? ':' + m[2] : '');
  }).join(' ');
}

// ---------------------------------------------------------------------------------------------
// "Harbour of Ashes" · E minor (with B major from the harmonic minor), 168 bpm, every pattern two bars
// Intro: a hint of the hook, then the pre-chorus builds into the verse. Verse: a palm-muted gallop on the open low E
// with chord stabs, bass doubling it. Pre-chorus and chorus: open power chords and strings, one lead
// guitar on the tune; each chorus opens with the twin-lead hook. Solo: the twin leads in thirds, then arpeggio sweeps, also in thirds. Then the
// breakdown: half-time drums, the bass playing the riff on its own with one guitar stab a bar, then
// the guitars joining it, palm-muted, under the bass. A last chorus and the intro tune to finish.
function harbourPats() {
  const drv = (s, o = {}) => M('D:', s, { vol: 0.62, pan: 0.4, verb: 0.1, ...o }, { low: 40 });
  const bass = (s, o = {}) => M('B:', s, { vol: 0.95, ...o });
  // the two lead players: left and right, the same level and room
  const leadL = (s, o = {}) => M('R:', s, { vol: 0.62, pan: -0.55, verb: 0.28, ...o });
  const leadR = (s, o = {}) => M('R:', s, { vol: 0.58, pan: 0.55, verb: 0.28, ...o });
  const twin = (bars, o = {}) => [leadL(bars.map(([s]) => s).join(' '), o), leadR(bars.map(([s, sc, by = 2]) => harm(s, sc, by)).join(' '), o)];
  const str = (s, o = {}) => M('V:', s, { vol: 0.7, pan: -0.15, verb: 0.45, ...o });
  const gal = (r, beats) => Array(beats).fill(`${r}:2 ${r} ${r}`).join(' ');   // an eighth and two sixteenths
  const two = (s) => s + s;
  // drums: the gallop (double kick on the gallop), a straight rock beat, half-time for the breakdown
  const gallop = (crash) => [D(KK, two('X.xxX.xxX.xxX.xx'), { vol: 1.1 }), D(SN, two('....X.......X...'), { vol: 0.9, verb: 0.05 }),
    D(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.38, pan: -0.3 }), crash ? D(CR, 'X...............X...............', { vol: 0.55 }) : D(CR, 'X...............................', { vol: 0.5 })];
  const rock = (crash) => [D(KK, two('X.x...x.X.x...x.'), { vol: 1.15 }), D(SN, two('....X.......X...'), { vol: 0.9, verb: 0.05 }),
    D(HO, two('x.x.x.x.x.x.x.x.'), { vol: 0.38, pan: 0.3 }), crash ? D(CR, 'X...............................', { vol: 0.6 }) : []];
  const half = (crash) => [D(KK, two('X..X....X.xX....'), { vol: 1.15 }), D(SN, two('........X.......'), { vol: 0.95, verb: 0.1 }),
    D(RB, two('x...x...x...x...'), { vol: 0.4, pan: -0.3 }), D(CR, crash ? 'X...............X...............' : 'X...............................', { vol: 0.6 })];
  const N = E_MINOR, H = E_HARMONIC;
  const pats = [
    // the opening: only a hint of the hook (its first notes, slow, one guitar) over the hook's chords, the
    // kit on toms and ride; then the pre-chorus builds into the verse (Sam: build towards the hook first)
    P('Intro', '4/4 two bars', D(KK, 'X.......X.......X.......X.....X.', { vol: 0.95 }), D(RD, two('x...x...x...x...'), { vol: 0.4, pan: -0.3 }),
      D(T3, '..x...x...x...x...x...x...xx.xxx', { vol: 0.6, pan: 0.4 }), D(CR, 'X...............................', { vol: 0.5 }),
      drv('E5:8 C5:8 D5:8 B5:8', { vol: 0.42 }), bass('E1:8 C2:8 D2:8 B1:8'), str('Em:8 C:8 D:8 B:8', { vol: 0.75 }),
      leadL('B4:4 E5:4 G5:8 F#5:8 D#5:8', { vol: 0.6, pan: -0.15, verb: 0.4 })),
    // the hook: the twin-lead tune (Em, C | D, B); it starts every chorus and ends the song
    P('Hook 1', '4/4 two bars', rock(true), drv('E5:6 x:2 x:8 C5:6 x:2 x:8'), bass(Array(8).fill('E1:2').join(' ') + ' ' + Array(8).fill('C2:2').join(' ')),   // straight: the gallop waits for Hook 2 (Sam: heaviness for emphasis)
      twin([['B4:4 E5:2 F#5:2 G5:4 F#5:2 E5:2', N], ['G5:3 A5:1 G5:2 E5:2 C5:6 D5:2', N]]), str('Em:16 C:16', { vol: 0.55 })),
    P('Hook 2', '4/4 two bars', gallop(false), drv('D5:6 x:2 x:8 B5:6 x:2 x:8'), bass(gal('D2', 4) + ' ' + gal('B1', 4)),
      twin([['A4:2 D5:2 F#5:2 A5:2 G5:4 F#5:2 E5:2', N], ['B4:4 D#5:2 F#5:2 A5:2 F#5:2 D#5:2 B4:2', H]]), str('D:16 B:16', { vol: 0.55 }),
      D(T1, '............................xx..', { vol: 0.75, pan: -0.4 }), D(T3, '..............................XX', { vol: 0.85, pan: 0.4 })),
    // verse: the gallop on the open low E, with a chord at the end of each half bar
    P('Verse', '4/4 two bars', gallop(false), drv('=E2:2 =E2 =E2 =E2:2 =E2 =E2 G5:2 =E2 =E2 F#5:2 =E2 =E2 =E2:2 =E2 =E2 =E2:2 =E2 =E2 D5:2 C5:2 B5:4'),
      bass('E1:2 E1 E1 E1:2 E1 E1 G1:2 E1 E1 F#1:2 E1 E1 E1:2 E1 E1 E1:2 E1 E1 D2:2 C2:2 B1:4'),
      D(T2, '..............................xx', { vol: 0.75 })),
    // pre-chorus: Am, C, D, B, the drums building
    P('Pre-chorus', '4/4 two bars', D(KK, 'X.X.X.X.X.X.X.X.XXXXXXXXXXXXXXXX', { vol: 0.95 }), D(SN, '....X.......X.......X...X.X.XXXX', { vol: 0.85, verb: 0.05 }),
      D(HO, 'x.x.x.x.x.x.x.x.x.x.x.x.........', { vol: 0.38, pan: 0.3 }), D(CR, 'X...............................', { vol: 0.55 }),
      drv('A5:8 C5:8 D5:8 B5:8'), bass('A1:2 A1:2 A1:2 A1:2 C2:2 C2:2 C2:2 C2:2 D2:2 D2:2 D2:2 D2:2 B1:2 B1:2 B1:2 B1:2'), str('Am:8 C:8 D:8 B:8')),
    // the chorus's second half (after the hook): C, G | Am, B climbing, then C, G | D, Em home; both leads,
    // the second written out below the first (Sam, 15 Dec: the intro tune felt like the chorus)
    P('Chorus 1', '4/4 two bars', rock(true), drv('C5:6 x:2 G5:6 x:2 D5:6 x:2 E5:6 x:2'),
      bass('C2:2 C2:2 C2:2 C2:2 G1:2 G1:2 G1:2 G1:2 D2:2 D2:2 D2:2 D2:2 E1:2 E1:2 E2:2 E1:2'), str('C:8 G:8 D:8 Em:8'),
      leadL('E5:4 D5:2 E5:2 G5:4 F#5:2 D5:2 F#5:4 E5:2 D5:2 E5:8', { vol: 0.64 }), leadR('C5:4 B4:2 C5:2 B4:4 A4:2 B4:2 A4:4 C5:2 B4:2 B4:8', { vol: 0.6 })),
    P('Chorus 2', '4/4 two bars', rock(false), drv('C5:6 x:2 G5:6 x:2 A5:6 x:2 B5:6 x:2'),
      bass('C2:2 C2:2 C2:2 C2:2 G1:2 G1:2 G1:2 G1:2 A1:2 A1:2 A1:2 A1:2 B1:2 B1:2 B2:2 B1:2'), str('C:8 G:8 Am:8 B:8'),
      leadL('E5:4 D5:2 E5:2 G5:4 A5:2 B5:2 C6:4 B5:2 A5:2 B5:8', { vol: 0.64 }), leadR('C5:4 B4:2 C5:2 D5:4 F#5:2 G5:2 A5:4 G5:2 E5:2 D#5:8', { vol: 0.6 })),
    // solo: the twin leads in thirds (Em, C | Am, B)
    P('Solo 1', '4/4 two bars', rock(true), drv('E5:6 x:2 x:8 C5:6 x:2 x:8', { vol: 0.5 }), bass(gal('E1', 4) + ' ' + gal('C2', 4)),
      twin([['G5:6 F#5:2 E5:4 B4:4', N], ['E5:3 F#5:1 G5:4 A5:6 G5:2', N]], { vol: 0.66 })),
    P('Solo 2', '4/4 two bars', rock(false), drv('A5:6 x:2 x:8 B5:6 x:2 x:8', { vol: 0.5 }), bass(gal('A1', 4) + ' ' + gal('B1', 4)),
      twin([['A5:6 G5:2 E5:4 C5:4', N], ['F#5:4 D#5:2 E5:2 F#5:8', H]], { vol: 0.66 }),
      D(T1, '............................xx..', { vol: 0.75, pan: -0.4 }), D(T3, '..............................XX', { vol: 0.85, pan: 0.4 })),
    // the second time round: the tune climbs to C, then falls to the leading note, the harmony now below
    P('Solo 3', '4/4 two bars', rock(false), drv('A5:6 x:2 x:8 B5:6 x:2 x:8', { vol: 0.5 }), bass(gal('A1', 4) + ' ' + gal('B1', 4)),
      twin([['A5:2 B5:2 C6:4 B5:4 A5:2 E5:2', N, -2], ['B5:2 A5:2 G5:2 F#5:2 D#5:8', H, -2]], { vol: 0.66 }),
      D(SN, '............................XXXX', { vol: 0.8 }), D(T3, '........................XX......', { vol: 0.85, pan: 0.4 })),
    // sweeps: each chord swept up six strings and back down two, both leads in thirds
    P('Sweeps 1', '4/4 two bars', D(KK, 'XxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXx', { vol: 0.85 }), D(SN, two('....X.......X...'), { vol: 0.9, verb: 0.05 }), D(CR, 'X...............X...............', { vol: 0.55 }),
      drv('E5:8 C5:8 D5:8 B5:8', { vol: 0.5 }), bass('E1:8 C2:8 D2:8 B1:8'),
      twin([['E4 G4 B4 E5 G5 B5 G5 E5 C4 E4 G4 C5 E5 G5 E5 C5', N], ['D4 F#4 A4 D5 F#5 A5 F#5 D5', N], ['B3 D#4 F#4 B4 D#5 F#5 D#5 B4', H]], { vol: 0.6, verb: 0.2 })),
    P('Sweeps 2', '4/4 two bars', D(KK, 'XxXxXxXxXxXxXxXxXxXxXxXxX.......', { vol: 0.85 }), D(SN, '....X.......X.......X.......X...', { vol: 0.9, verb: 0.05 }),
      D(CR, 'X...............X.......X.......', { vol: 0.55 }), drv('A5:8 E5:8 D5:8 B5:8', { vol: 0.5 }), bass('A1:8 E1:8 D2:8 B1:8'),
      twin([['A3 C4 E4 A4 C5 E5 C5 A4 B3 E4 G4 B4 E5 G5 E5 B4', N], ['D4 F#4 A4 D5 F#5 A5 F#5 D5', N], ['B4:8', H]], { vol: 0.6, verb: 0.2 })),
    // the breakdown: half time, the bass loud and leading, one guitar stab at the top of each bar
    P('Breakdown 1', '4/4 two bars', half(true), drv('=E2+B2:2 .:14 =E2+B2:2 .:14', { vol: 0.45 }),
      bass('E1:3 E1:1 G1:2 E1:2 A1:2 G1:2 E1:2 D2:2 E1:3 E1:1 G1:2 E1:2 A#1:4 A1:2 G1:2', { vol: 1.2 })),
    // then the guitars join the bass riff, palm-muted and under it
    P('Breakdown 2', '4/4 two bars', half(false), drv('=E2:3 =E2:1 =G2:2 =E2:2 =A2:2 =G2:2 =E2:2 =D3:2 =E2:3 =E2:1 =G2:2 =E2:2 =A#2:4 =A2:2 =G2:2', { vol: 0.42 }),
      bass('E1:3 E1:1 G1:2 E1:2 A1:2 G1:2 E1:2 D2:2 E1:3 E1:1 G1:2 E1:2 A#1:4 A1:2 G1:2', { vol: 1.15 }),
      D(T2, '............................xx..', { vol: 0.75 }), D(T3, '..............................XX', { vol: 0.85, pan: 0.4 })),
    // the heaviest pass: open chords on the riff, the kick on every note, crashes on one and three
    P('Breakdown 3', '4/4 two bars', D(KK, 'X..XX.X.X.X.X.X.X..XX.X.X...X.X.', { vol: 1.1 }), D(SN, two('........X.......'), { vol: 0.95, verb: 0.08 }),
      D(CR, 'X.......X.......X.......X.......', { vol: 0.6 }),
      drv('E5:3 E5:1 G5:2 E5:2 A5:2 G5:2 E5:2 D5:2 E5:3 E5:1 G5:2 E5:2 A#5:4 A5:2 G5:2', { vol: 0.5 }),
      bass('E1:3 E1:1 G1:2 E1:2 A1:2 G1:2 E1:2 D2:2 E1:3 E1:1 G1:2 E1:2 A#1:4 A1:2 G1:2', { vol: 1.15 })),
    P('End', '4/4', D(KK, 'X...............'), D(CR, 'X...............', { vol: 0.7, verb: 0.4 }), D(SN, 'X...............', { vol: 0.85, verb: 0.4 }),
      drv('E5:16'), bass('E1:16'), str('Em:16'), twin([['B4:16', N]])),
  ];
  // ---- the full-length version only (not on the pad, which holds 16 patterns): Sam, 19 Dec 2026, asked
  // for room around the solos and the breakdown
  pats.push(
    // the verse again, the twin leads answering at the end of its second bar
    P('Verse fill', '4/4 two bars', gallop(false), drv('=E2:2 =E2 =E2 =E2:2 =E2 =E2 G5:2 =E2 =E2 F#5:2 =E2 =E2 =E2:2 =E2 =E2 =E2:2 =E2 =E2 D5:2 C5:2 B5:4'),
      bass('E1:2 E1 E1 E1:2 E1 E1 G1:2 E1 E1 F#1:2 E1 E1 E1:2 E1 E1 E1:2 E1 E1 D2:2 C2:2 B1:4'),
      twin([['.:24 B4 D5 E5 F#5 G5:4', N]], { vol: 0.6 })),
    // the verse, lighter: a straight beat and eighth-note chugs; the gallop comes in the second half (Sam, 22 Dec:
    // drums and guitar need not be full speed all the time; go heavier for emphasis)
    P('Verse light', '4/4 two bars', D(KK, two('X.....X.X.......'), { vol: 1 }), D(SN, two('....X.......X...'), { vol: 0.85, verb: 0.05 }),
      D(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.35, pan: 0.3 }), D(CR, 'X...............................', { vol: 0.45 }),
      drv('=E2:2 =E2:2 =E2:2 =E2:2 G5:4 F#5:4 =E2:2 =E2:2 =E2:2 =E2:2 D5:2 C5:2 B5:4', { vol: 0.58 }),
      bass('E1:4 E1:4 G1:4 F#1:4 E1:4 E1:4 D2:2 C2:2 B1:4', { vol: 0.9 })),
    // a quiet bridge before the solos: half time, held chords and strings, one lead singing slowly (Am, C | D, B)
    P('Bridge 1', '4/4 two bars', D(KK, 'X.......X.......X.......X...X...', { vol: 0.9 }), D(SN, two('........X.......'), { vol: 0.75, verb: 0.3 }),
      D(RD, two('x...x...x...x...'), { vol: 0.35, pan: -0.3 }), D(CR, 'X...............................', { vol: 0.45 }),
      drv('A5:16 C5:16', { vol: 0.34, verb: 0.3 }),   // held chords, quiet (Sam: the picked clean guitar here sounded odd)
      bass('A1:16 C2:16', { vol: 0.85 }), str('Am:16 C:16', { vol: 0.6 }),
      leadL('E5:6 D5:2 C5:4 B4:4 C5:4 D5:4 E5:4 G5:4', { vol: 0.6, pan: -0.2, verb: 0.4 })),
    P('Bridge 2', '4/4 two bars', D(KK, 'X.......X.......X.......X.X.X.X.', { vol: 0.9 }), D(SN, '........X...............X...XXXX', { vol: 0.75, verb: 0.3 }),
      D(RD, two('x...x...x...x...'), { vol: 0.35, pan: -0.3 }),
      drv('D5:16 B5:16', { vol: 0.34, verb: 0.3 }),
      bass('D2:16 B1:16', { vol: 0.85 }), str('D:16 B:16', { vol: 0.6 }),
      leadL('F#5:8 E5:4 D5:4 D#5:16', { vol: 0.6, pan: -0.2, verb: 0.4 })),
    // traded solos: the left player (Em, C | D, B), then the right player answers (Am, C | D, B)
    P('Trade L1', '4/4 two bars', rock(true), drv('E5:6 x:2 x:8 C5:6 x:2 x:8', { vol: 0.5 }), bass(gal('E1', 4) + ' ' + gal('C2', 4)),
      leadL('B4:2 D5:1 E5:1 G5:2 E5:1 G5:1 A5:3 G5:1 E5:2 D5:2 E5:1 G5:1 C6:6 B5:2 G5:2 E5:4', { vol: 0.68 })),
    P('Trade L2', '4/4 two bars', rock(false), drv('D5:6 x:2 x:8 B5:6 x:2 x:8', { vol: 0.5 }), bass(gal('D2', 4) + ' ' + gal('B1', 4)),
      leadL('F#5:2 A5:2 D6:4 C6:2 A5:2 F#5:4 D#5:2 F#5:2 B5:8 A5:2 F#5:2', { vol: 0.68 })),
    P('Trade R1', '4/4 two bars', rock(true), drv('A5:6 x:2 x:8 C5:6 x:2 x:8', { vol: 0.5 }), bass(gal('A1', 4) + ' ' + gal('C2', 4)),
      leadR('A4:1 C5:1 E5:1 A5:1 G5:2 E5:2 C5:2 D5:2 E5:4 G5:3 E5:1 G5:2 A5:2 B5:4 C6:4', { vol: 0.66 })),
    P('Trade R2', '4/4 two bars', rock(false), drv('D5:6 x:2 x:8 B5:6 x:2 x:8', { vol: 0.5 }), bass(gal('D2', 4) + ' ' + gal('B1', 4)),
      leadR('D6:6 C6:1 B5:1 A5:4 F#5:4 A5:2 G5:2 F#5:2 D#5:2 B4:8', { vol: 0.66 }),
      D(T1, '............................xx..', { vol: 0.75, pan: -0.4 }), D(T3, '..............................XX', { vol: 0.85, pan: 0.4 })),
    // wider sweeps, the second guitar a sixth below (the third above, an octave down, so it stays on the neck)
    P('Sweeps 3', '4/4 two bars', D(KK, 'XxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXx', { vol: 0.9 }), D(SN, two('....X.......X...'), { vol: 0.9, verb: 0.05 }), D(CR, 'X...............X...............', { vol: 0.55 }),
      drv('A5:8 C5:8 D5:8 B5:8', { vol: 0.5 }), bass('A1:8 C2:8 D2:8 B1:8'),
      twin([['A3 C4 E4 A4 C5 E5 A5 E5 C4 E4 G4 C5 E5 G5 C6 G5 D4 F#4 A4 D5 F#5 A5 D6 A5', N, -5], ['B3 D#4 F#4 B4 D#5 F#5 B5 F#5', H, -5]], { vol: 0.6, verb: 0.2 })),
    P('Sweeps 4', '4/4 two bars', D(KK, 'XxXxXxXxXxXxXxXxXxXxXxXxX.......', { vol: 0.9 }), D(SN, '....X.......X.......X.......X...', { vol: 0.9, verb: 0.05 }),
      D(CR, 'X...............X.......X.......', { vol: 0.55 }), drv('C5:8 D5:8 E5:8 x:8', { vol: 0.5 }), bass('C2:8 D2:8 E1:16'),
      twin([['C4 E4 G4 C5 E5 G5 C6 G5 D4 F#4 A4 D5 F#5 A5 D6 A5 E4 G4 B4 E5 G5 B5 G5 E5 B4:8', N, -5]], { vol: 0.6, verb: 0.2 })),
    // a harmonised climb over B, falling home to E, into the turn
    P('Climb', '4/4 two bars', D(KK, 'XxXxXxXxXxXxXxXxXxXxXxXxX.......', { vol: 0.9 }), D(SN, '....X.......X.......X...X.X.XXXX', { vol: 0.9, verb: 0.05 }),
      D(CR, 'X.......................X.......', { vol: 0.6 }), drv('B5:8 x:8 B5:8 E5:8', { vol: 0.5 }), bass('B1:8 B1:8 B1:8 E1:8'),
      twin([['B4 C5 D#5 E5 F#5 G5 A5 B5 A5 G5 F#5 E5 D#5 E5 F#5 G5 A5 B5 C6 B5 A5 G5 F#5 D#5 E5:8', H, -2]], { vol: 0.62 })),
    // the way down from the solo into the breakdown (Sam, 19 Dec: slow down properly, then drums, then bass,
    // then guitar). First the climb's last chord rings, both leads holding E and G over it; then quieter
    // chords (C, B) as the drums thin out to kick, ride bell and floor tom
    P('Wind down 1', '4/4 two bars', D(KK, 'X.......X.......X...............', { vol: 1 }), D(SN, '........X.......................', { vol: 0.85, verb: 0.15 }),
      D(CR, 'X...............................', { vol: 0.65, verb: 0.3 }), D(RD, 'x...x...x...x...x...x...........', { vol: 0.35, pan: -0.3 }),
      drv('E5:32', { vol: 0.5, verb: 0.25 }), bass('E1:32'), str('Em:32', { vol: 0.6 }), twin([['E5:32', N]], { vol: 0.55, verb: 0.35 })),
    P('Wind down 2', '4/4 two bars', D(KK, 'X...............X...............', { vol: 0.85 }), D(RB, 'x.......x.......x.......x.......', { vol: 0.3, pan: -0.3 }),
      D(T3, '........................x...x.x.', { vol: 0.55, pan: 0.4, verb: 0.15 }),
      drv('C5:16 B5:16', { vol: 0.38, verb: 0.3 }), bass('C2:16 B1:16', { vol: 0.85 }), str('C:16 B:16', { vol: 0.55 })),
    // the drums alone in half time, a faint string chord holding underneath so the song does not fall away
    P('Drum groove', '4/4 two bars', D(KK, 'X.......X..X....X.......X..X....', { vol: 0.85 }), D('avl/sidestick', two('........x.......'), { vol: 0.55, pan: -0.2 }),
      D(T3, '...x......x...x....x......x.xx.x', { vol: 0.7, pan: 0.4, verb: 0.15 }), D(T2, '......x...............x.........', { vol: 0.55, verb: 0.15 }),
      D('avl/hat-pedal', two('x...x...x...x...'), { vol: 0.4, pan: 0.3 }), str('Em:32', { vol: 0.3 })),
    // the bass comes in on the song's own chords (E, C, D, B, as the sweeps), then plays the breakdown riff
    P('Bass in 1', '4/4 two bars', D(KK, 'X.......X..X....X.......X..X....', { vol: 0.85 }), D('avl/sidestick', two('........x.......'), { vol: 0.55, pan: -0.2 }),
      D(T3, '...x......x...x....x......x.xx.x', { vol: 0.7, pan: 0.4, verb: 0.15 }), D('avl/hat-pedal', two('x...x...x...x...'), { vol: 0.4, pan: 0.3 }),
      bass('E1:6 E1:2 C2:6 C2:2 D2:6 D2:2 B1:6 B1:2', { vol: 1 })),
    P('Bass in 2', '4/4 two bars', D(KK, 'X..X....X.xX....X..X....X.xX....', { vol: 0.95 }), D(SN, '........X...............X...X.XX', { vol: 0.85, verb: 0.1 }),
      D(T3, '...x......x...x.....x.....x.....', { vol: 0.7, pan: 0.4, verb: 0.15 }), D(RB, two('x...x...x...x...'), { vol: 0.35, pan: -0.3 }),
      bass('E1:3 E1:1 G1:2 E1:2 A1:2 G1:2 E1:2 D2:2 E1:3 E1:1 G1:2 E1:2 A#1:4 A1:2 G1:2', { vol: 1.1 })),
    // the end of the song grows out of the breakdown, not the chorus: its riff, heavy, with the twin
    // leads singing a slow tune over it in thirds, fading out (HARBOUR_FULL_FADE)
    P('Finale 1', '4/4 two bars', D(KK, 'X..XX.X.X.X.X.X.X..XX.X.X...X.X.', { vol: 1.1 }), D(SN, two('........X.......'), { vol: 0.95, verb: 0.08 }),
      D(CR, 'X.......X.......X.......X.......', { vol: 0.6 }),
      drv('E5:3 E5:1 G5:2 E5:2 A5:2 G5:2 E5:2 D5:2 E5:3 E5:1 G5:2 E5:2 A#5:4 A5:2 G5:2', { vol: 0.5 }),
      bass('E1:3 E1:1 G1:2 E1:2 A1:2 G1:2 E1:2 D2:2 E1:3 E1:1 G1:2 E1:2 A#1:4 A1:2 G1:2', { vol: 1.15 }),
      twin([['B4:8 C5:4 D5:4 E5:8 D5:4 B4:4', N]], { vol: 0.62 })),
    P('Finale 2', '4/4 two bars', D(KK, 'X..XX.X.X.X.X.X.X..XX.X.XxXxXxXx', { vol: 1.1 }), D(SN, '........X...............X...XXXX', { vol: 0.95, verb: 0.08 }),
      D(CR, 'X.......X.......X.......X.......', { vol: 0.6 }),
      drv('E5:3 E5:1 G5:2 E5:2 A5:2 G5:2 E5:2 D5:2 E5:3 E5:1 G5:2 E5:2 A#5:4 A5:2 G5:2', { vol: 0.5 }),
      bass('E1:3 E1:1 G1:2 E1:2 A1:2 G1:2 E1:2 D2:2 E1:3 E1:1 G1:2 E1:2 A#1:4 A1:2 G1:2', { vol: 1.15 }),
      twin([['G5:8 F#5:4 E5:4 D5:4 E5:4 F#5:4 B4:4', N]], { vol: 0.62 })),
  );
  return pats;
}

// the pad version: 16 patterns
const PAD_FORM = [
  ['Intro', ['Intro'], 2], ['Build', ['Pre-chorus'], 1], ['Verse', ['Verse'], 4], ['Pre-chorus', ['Pre-chorus'], 1], ['Chorus', ['Hook 1', 'Hook 2', 'Chorus 2', 'Chorus 1'], 1],
  ['Verse', ['Verse'], 4], ['Pre-chorus', ['Pre-chorus'], 1], ['Chorus', ['Hook 1', 'Hook 2', 'Chorus 2', 'Chorus 1'], 1],
  ['Solo', ['Solo 1', 'Solo 2', 'Solo 1', 'Solo 3'], 1], ['Sweeps', ['Sweeps 1', 'Sweeps 2'], 1],
  // the breakdown has room: the bass alone, the guitars joining, the heaviest pass, then the bass alone again
  ['Breakdown', ['Breakdown 1'], 2], ['Breakdown 2', ['Breakdown 2'], 2], ['Breakdown 3', ['Breakdown 3'], 2], ['Breakdown', ['Breakdown 1'], 1],
  ['Pre-chorus', ['Pre-chorus'], 1], ['Chorus', ['Hook 1', 'Hook 2', 'Chorus 2', 'Chorus 1'], 1], ['Outro', ['Hook 1', 'Hook 2'], 1], ['End', ['End'], 1],
];
function harbour() { const all = harbourPats(), use = new Set(PAD_FORM.flatMap((x) => x[1])); return song(168, all.filter((p) => use.has(p.name)), PAD_FORM); }

// the full-length version (19 Dec 2026): room for the solos and the breakdown, and the riff coming back
export const HARBOUR_FULL_FORM = [
  // more room everywhere (Sam, 22 Dec: still too rushed; the pad does not matter for this version)
  ['Intro', ['Intro'], 2], ['Build', ['Pre-chorus'], 1],
  ['Verse', ['Verse light', 'Verse light', 'Verse', 'Verse fill'], 1], ['Pre-chorus', ['Pre-chorus'], 2],
  ['Chorus', ['Hook 1', 'Hook 2', 'Chorus 2', 'Chorus 1'], 1], ['After chorus', ['Hook 1', 'Hook 2'], 1],
  ['Verse', ['Verse light', 'Verse light', 'Verse', 'Verse fill'], 1], ['Pre-chorus', ['Pre-chorus'], 2],
  ['Chorus', ['Hook 1', 'Hook 2', 'Chorus 2', 'Chorus 1'], 1], ['After chorus', ['Hook 1', 'Hook 2'], 1],
  ['Bridge', ['Bridge 1', 'Bridge 2'], 2],
  ['Trade', ['Trade L1', 'Trade L2', 'Trade R1', 'Trade R2'], 2],
  ['Solo', ['Solo 1', 'Solo 2', 'Solo 1', 'Solo 3'], 1],
  ['Sweeps', ['Sweeps 1', 'Sweeps 2', 'Sweeps 3', 'Sweeps 4'], 1], ['Sweeps again', ['Sweeps 3', 'Sweeps 4'], 1], ['Climb', ['Climb'], 1],
  // down from the solo, the drums alone, the bass in, then the guitars back one step at a time
  ['Wind down', ['Wind down 1'], 1], ['Wind down 2', ['Wind down 2'], 2], ['Drums', ['Drum groove'], 4],
  ['Bass in', ['Bass in 1'], 2], ['Bass riff', ['Bass in 2'], 2],
  ['Breakdown', ['Breakdown 1'], 2], ['Breakdown 2', ['Breakdown 2'], 2], ['Breakdown 3', ['Breakdown 3'], 2],
  // then the song stays on the breakdown's riff, the twin leads over it, and fades
  ['Finale', ['Finale 1', 'Finale 2'], 4],
];
// a song longer than the pad holds, as parts the pad can play one after another: each part at most 16
// patterns and 24 sections, cut only between sections, so the parts join on a bar line
// seconds of fade at the end of the full version (render_long.py), over the last finale
export const HARBOUR_FULL_FADE = 12;
export function harbourFull() {
  const all = harbourPats(), parts = [];
  let form = [], names = new Set();
  const flush = () => { if (form.length) parts.push({ ...song(168, all.filter((p) => names.has(p.name)), form), rig: PACK_RIGS['Harbour of Ashes'] }); form = []; names = new Set(); };
  for (const sec of HARBOUR_FULL_FORM) {
    const after = new Set([...names, ...sec[1]]);
    if (after.size > 16 || form.length >= 24) flush();
    form.push(sec); for (const n of sec[1]) names.add(n);
  }
  flush();
  return parts;
}

// the rig for each package's song (and the amp the package adds to the pad's "Guitar amp" choice)
export const PACK_RIGS = {
  'Harbour of Ashes': { bassStyle: 'growl', bassTuning: 'standard', guitarAmp: 'twinlead', guitarTuning: 'standard' },
};
export const PACK_SONGS = [
  { name: 'Harbour of Ashes', genre: 'Twin-lead metal', make: harbour,
    about: 'Melodic metal: galloping guitars, two lead guitars in harmony, arpeggio sweeps in the solo and a half-time breakdown led by the bass.' },
];
for (const x of PACK_SONGS) { const make = x.make; x.rig = PACK_RIGS[x.name]; x.make = () => ({ ...make(), rig: PACK_RIGS[x.name] }); }
