// src/os/scores.js
// Four style pieces (20 Dec 2026), asked for by Sam: an instrumental in the style of Fall Out Boy's
// Folie à Deux era, a spy-film action theme in the style of the James Bond films, and two film cues in the
// style of John Williams: a fight scene and an operatic, emotional theme. Every tune, riff and chord
// pattern here is new, written for the drum pad; none is taken from any band's or composer's music.
// The style comes from the instruments, the shapes and the habits of each, not from their notes.
//
// The orchestral pieces use the orchestra added to the drum pad the same day (drums.js ORCH): string
// sections, horns, tuba, flute, oboe, clarinet, harp, timpani and orchestral drums, all CC0 recordings.
// "/" in a line stops the held note before it (songs.js), so short hits can be written.
import { M, D } from './songs.js';

const STEPS = { '4/4 two bars': 32, '4/4': 16, '6/4': 24 };
// a pattern; every track must fill it exactly, so a miscounted line is caught here, not heard later
function P(name, sig, ...tr) {
  const tracks = tr.flat(Infinity), n = STEPS[sig];
  for (const t of tracks) if (t.steps.length !== n) throw new Error(`${name}: ${t.id} has ${t.steps.length} steps, not ${n}`);
  return { name, sig, tracks };
}
function song(tempo, pats, form) {
  const at = (n) => { const i = pats.findIndex((p) => p.name === n); if (i < 0) throw new Error('No pattern ' + n); return i; };
  if (pats.length > 16) throw new Error('More than 16 patterns');
  return { tempo, swing: 0, slots: pats, song: form.map(([name, p, n]) => ({ name, p: p.map(at), n })) };
}
const two = (s) => s + ' ' + s;
// a line of single notes for a chord sound (horns): "D4:6" becomes "=D4:6", chords and "=" voicings unchanged
const line = (s) => s.trim().split(/\s+/).map((t) => (/^[A-G](#|b)?\d_?(:\d+)?$/.test(t) ? '=' + t : t)).join(' ');
// the same chord or note n times, each lasting len steps: rep('A5', 8) is eight eighth notes of A5
const rep = (tok, n, len = 2) => [`${tok}:${len}`, ...Array(n - 1).fill(`x:${len}`)].join(' ');

// the drum kit
const KK = 'avl/kick', SN = 'avl/snare', HH = 'avl/hat', HO = 'avl/hat-half', CR = 'avl/crash', RD = 'avl/ride', CL = 'avl/clap', TB = 'avl/tamb',
  T1 = 'avl/tom-hi', T2 = 'avl/tom-mid', T3 = 'avl/tom-floor', SS = 'avl/sidestick';
// the orchestra's drums
const BD = 'orch/bassdrum', BDs = 'orch/bassdrum-soft', CY = 'orch/cymbals', CYs = 'orch/cymbals-soft', SW = 'orch/swell', OS = 'orch/snare', OSs = 'orch/snare-soft',
  RL = 'orch/roll', GO = 'orch/gong';

// ---------------------------------------------------------------------------------------------
// "Applause for the Understudy" · A major, 160 bpm. Pop-punk with a showman's streak, as on Folie à Deux:
// a stomping glam riff with brass stabs on the off-beats, palm-muted verses, a pre-chorus that climbs, a
// big open chorus with piano pounding under it, a piano-and-strings bridge, a stop-start breakdown, and
// the F to G lift into the last chorus. The tune is on lead guitar (no synth or sax standing in for a singer).
function understudy() {
  // levels measured (20 Dec): the tune on top of the rhythm guitar, the brass stabs clear
  const drv = (s, o = {}) => M('D:', s, { vol: 0.5, pan: 0.3, verb: 0.08, ...o }, { low: 40 });
  const bass = (s, o = {}) => M('B:', s, { vol: 0.85, ...o });
  const lead = (s, o = {}) => M('R:', s, { vol: 0.9, pan: -0.1, verb: 0.25, ...o });
  const piano = (s, o = {}) => M('K:', s, { vol: 0.62, pan: -0.25, verb: 0.2, ...o });
  const stab = (s, o = {}) => M('t:', s, { vol: 1.05, pan: 0.2, verb: 0.22, ...o });
  const strings = (s, o = {}) => M('A:', s, { vol: 0.55, pan: -0.1, verb: 0.45, ...o });
  const vlns = (s, o = {}) => M('I:', s, { vol: 1.1, pan: -0.2, verb: 0.45, ...o });
  const cellos = (s, o = {}) => M('L:', s, { vol: 0.55, pan: 0.2, verb: 0.4, ...o });
  // drums: the glam stomp, the verse beat, the chorus drive
  const stomp = [D(KK, two('X...X...X...X...'), { vol: 1.05 }), D(CL, two('....X.......X...'), { vol: 0.6, pan: 0.2 }), D(SN, two('....X.......X...'), { vol: 0.85, verb: 0.08 }),
    D(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.35, pan: 0.3 }), D(TB, two('x.x.x.x.x.x.x.x.'), { vol: 0.25, pan: -0.4 }), D(CR, 'X...............................', { vol: 0.55 })];
  const verse = (fill) => [D(KK, 'X.....X.X.......X.....X.X.X.....', { vol: 1 }), D(SN, '....X.......X.......X.......X...', { vol: 0.85, verb: 0.08 }),
    D(HH, two('x.x.x.x.x.x.x.x.'), { vol: 0.38, pan: 0.3 }), fill ? D(T2, '............................xx..', { vol: 0.7 }) : [], fill ? D(T3, '..............................XX', { vol: 0.8, pan: 0.3 }) : []];
  const drive = (crash) => [D(KK, two('X.x...x.X.x...x.'), { vol: 1.1 }), D(SN, two('....X.......X...'), { vol: 0.92, verb: 0.08 }),
    D(HO, two('x.x.x.x.x.x.x.x.'), { vol: 0.36, pan: 0.3 }), crash ? D(CR, 'X...............................', { vol: 0.62 }) : []];
  const pats = [
    // the opening: piano alone, pumping eighths through the chorus chords (the tune is held back for the chorus)
    P('Intro', '4/4 two bars', piano(`${rep('A', 4)} ${rep('E/G#', 4)} ${rep('F#m', 4)} ${rep('D', 4)}`, { vol: 0.7 }),
      D(KK, two('X...X...X...X...'), { vol: 0.6 }), D(TB, two('....x.......x...'), { vol: 0.3, pan: -0.4 })),
    // the glam stomp: power chords and bass together, brass stabs answering on the off-beats
    P('Riff', '4/4 two bars', stomp, drv('A5:3 A5:1 x:2 x:2 C5:2 x:2 D5:4 A5:3 A5:1 x:2 x:2 G5:2 x:2 E5:4'),
      bass('A1:3 A1:1 A1:2 A1:2 C2:2 C2:2 D2:4 A1:3 A1:1 A1:2 A1:2 G1:2 G1:2 E1:4'),
      stab('.:8 C:2 .:2 D:2 .:2 .:8 G:2 .:2 E:2 .:2')),
    // verses: palm-muted eighths, the tune talking in short syncopated phrases, as a singer would
    P('Verse 1', '4/4 two bars', verse(false), drv(`${rep('F#5', 8)} ${rep('D5', 8)}`), bass(`${rep('F#1', 8)} ${rep('D2', 8)}`),
      lead('.:2 C#5:2 C#5:2 A4:2 B4:2 C#5:2 .:2 A4:2 F#4:2 A4:2 .:2 F#4:2 E4:4 D4:2 E4:2')),
    P('Verse 2', '4/4 two bars', verse(true), drv(`${rep('A5', 8)} ${rep('E5', 8)}`), bass(`${rep('A1', 8)} ${rep('E1', 8)}`),
      lead('.:2 E5:2 E5:2 C#5:2 D5:2 E5:2 .:2 C#5:2 B4:3 A4:1 G#4:4 .:4 E4:2 F#4:2'), piano('.:16 .:12 E:4', { vol: 0.5 })),
    // pre-chorus: the drums drop to half time, chords ring, the tune climbs, strings swell under it
    P('Pre 1', '4/4 two bars', D(KK, 'X.......X.......X.......X.......', { vol: 1 }), D(SN, '........X...............X.......', { vol: 0.9, verb: 0.12 }),
      D(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.35, pan: -0.3 }), drv('B5:8 x:8 D5:8 x:8'), bass(`${rep('B1', 4, 4)} ${rep('D2', 4, 4)}`),
      lead('D5:4 C#5:2 B4:2 .:2 B4:2 C#5:2 D5:2 F#5:4 E5:2 D5:2 E5:8'), strings('Bm:16 D:16', { vol: 0.42 })),
    P('Pre 2', '4/4 two bars', D(KK, 'X.......X.......X...X...X.X.X.X.', { vol: 1 }), D(SN, '........X.......X.X.X.X.XXXXXXXX', { vol: 0.85, verb: 0.08 }),
      D(RD, 'x.x.x.x.x.x.x.x.................', { vol: 0.35, pan: -0.3 }), drv('B5:8 x:8 E5:4 x:4 x:2 x:2 x:2 x:2'), bass(`${rep('B1', 4, 4)} ${rep('E1', 8)}`),
      lead('D5:4 C#5:2 B4:2 .:2 B4:2 C#5:2 D5:2 E5:4 F#5:4 G#5:8'), strings('Bm:16 Esus4:8 E:8', { vol: 0.5 }), stab('.:16 .:8 E:2 .:2 E:2 .:2')),
    // chorus: the hook, the band open, piano pounding quarters, brass punching each chord change early
    P('Chorus 1', '4/4 two bars', drive(true), drv('A5:4 x:4 x:4 x:2 x:2 E5:4 x:4 x:4 x:2 x:2'), bass(`${rep('A1', 8)} ${rep('E1', 8)}`),
      piano(`${rep('A', 4, 4)} ${rep('E', 4, 4)}`), lead('E5:4 C#5:2 E5:2 F#5:4 E5:2 C#5:2 B4:4 .:2 C#5:2 B4:2 A4:2 G#4:2 B4:2'), stab('.:14 E:2 .:14 F#m:2')),
    P('Chorus 2', '4/4 two bars', drive(false), drv('F#5:4 x:4 x:4 x:2 x:2 D5:4 x:4 x:4 x:2 x:2'), bass(`${rep('F#1', 8)} ${rep('D2', 8)}`),
      piano(`${rep('F#m', 4, 4)} ${rep('D', 4, 4)}`), lead('C#5:4 A4:2 C#5:2 E5:4 D5:2 C#5:2 D5:6 C#5:2 A4:8'), stab('.:14 D:2 .:14 A:2')),
    P('Chorus 3', '4/4 two bars', drive(false), drv('A5:4 x:4 x:4 x:2 x:2 E5:4 x:4 x:4 x:2 x:2'), bass(`${rep('A1', 8)} ${rep('E1', 8)}`),
      piano(`${rep('A', 4, 4)} ${rep('E', 4, 4)}`), lead('E5:4 C#5:2 E5:2 F#5:4 E5:2 C#5:2 B4:4 .:2 C#5:2 E5:4 F#5:2 G#5:2'), stab('.:14 E:2 .:14 D:2')),
    P('Chorus 4', '4/4 two bars', drive(false), drv('D5:4 x:4 x:4 x:2 x:2 E5:4 x:4 x:2 x:2 x:2 x:2'), bass(`${rep('D2', 8)} ${rep('E1', 8)}`),
      piano(`${rep('D', 4, 4)} ${rep('E', 4, 4)}`), lead('A5:6 F#5:2 E5:4 C#5:4 B4:8 .:4 E5:4'), stab('.:14 E:2 .:12 E:2 E:2'),
      D(T1, '........................xx......', { vol: 0.7, pan: -0.3 }), D(T3, '............................XXXX', { vol: 0.85, pan: 0.3 })),
    // bridge: the band drops out; piano, strings and the tune on violins, a sigh down each bar
    P('Bridge 1', '4/4 two bars', piano('D:8 A/C#:8 Bm:8 A:8', { vol: 0.5 }), strings('D:8 A/C#:8 Bm:8 A:8', { vol: 0.45 }), cellos('D3:8 C#3:8 B2:8 A2:8'),
      vlns('F#5:6 E5:2 E5:8 D5:6 C#5:2 C#5:8')),
    P('Bridge 2', '4/4 two bars', piano('G:8 D/F#:8 E:16', { vol: 0.5 }), strings('G:8 D/F#:8 E:16', { vol: 0.55 }), cellos('G2:8 F#2:8 E2:16'),
      vlns('B5:6 A5:2 A5:8 G#5:16'), D(KK, '................X...X...X...X...', { vol: 0.75 }), D(SN, '........................x.x.XXXX', { vol: 0.75 }), D(CR, '...............................X', { vol: 0.5 })),
    // the solo: long singing notes over the chorus chords
    P('Solo', '4/4 two bars', drive(true), drv('A5:4 x:4 E5:4 x:4 F#5:4 x:4 D5:4 x:4'), bass(`${rep('A1', 4)} ${rep('E1', 4)} ${rep('F#1', 4)} ${rep('D2', 4)}`),
      piano(`${rep('A', 2, 4)} ${rep('E', 2, 4)} ${rep('F#m', 2, 4)} ${rep('D', 2, 4)}`, { vol: 0.5 }), lead('C#6:6 B5:2 B5:4 G#5:2 E5:2 A5:6 C#6:2 D6:4 C#6:2 A5:2', { vol: 0.7 })),
    // stop-start: the band hits together and stops dead; claps keep time
    P('Stop', '4/4 two bars', drv('A5:2 /:14 A5:2 / A5:2 /:3 C5:2 D5:6'), bass('A1:2 /:14 A1:2 / A1:2 /:3 C2:2 D2:6'), stab('A:2 .:14 A:2 . A:2 .:3 C:2 D:2 .:4'),
      D(KK, 'X...............X..X.X......X...', { vol: 1 }), D(CR, 'X...............X...............', { vol: 0.6 }), D(CL, '....X.......X...................', { vol: 0.75 }),
      D(SN, '............................XXXX', { vol: 0.85 })),
    // the lift: F to G, a step up each bar, into the last chorus
    P('Lift', '4/4 two bars', drv('F5:8 x:4 x:4 G5:8 x:2 x:2 x:2 x:2'), bass('F1:8 F1:4 F1:4 G1:8 G1:2 G1:2 G1:2 G1:2'), stab('F:4 .:4 F:4 .:4 G:4 .:4 G:2 G:2 G:2 G:2'),
      lead('A5:8 C6:8 B5:8 D6:8'), piano(`${rep('F', 4, 4)} ${rep('G', 8)}`, { vol: 0.6 }),
      D(KK, 'X.......X.......X...X...X.X.X.X.', { vol: 1.05 }), D(SN, '....X.......X.......X.X.XXXXXXXX', { vol: 0.85 }), D(CR, 'X...............X...............', { vol: 0.55 })),
    P('End', '4/4', drv('A5:16'), bass('A1:16'), M('T:', 'A:16', { vol: 0.6, pan: 0.2, verb: 0.3 }), piano('A:16'), lead('E5:16'),
      D(KK, 'X...............'), D(CR, 'X...............', { vol: 0.7, verb: 0.4 }), D(SN, 'X...............', { vol: 0.8 })),
  ];
  return song(160, pats, [
    ['Intro', ['Intro'], 2], ['Riff', ['Riff'], 2], ['Verse', ['Verse 1', 'Verse 2'], 2], ['Pre-chorus', ['Pre 1', 'Pre 2'], 1],
    ['Chorus', ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], 1], ['Riff', ['Riff'], 1],
    ['Verse', ['Verse 1', 'Verse 2'], 2], ['Pre-chorus', ['Pre 1', 'Pre 2'], 1], ['Chorus', ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], 1],
    ['Bridge', ['Bridge 1', 'Bridge 2'], 1], ['Solo', ['Solo'], 2], ['Stop', ['Stop'], 1], ['Lift', ['Lift'], 1],
    ['Last chorus', ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], 2], ['Lift', ['Lift'], 1], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// "Black Tie, Cold Steel" · E minor, 138 bpm. A spy-film action theme in the manner of the Bond films:
// a twangy low guitar riff with a chromatic edge, the strings' inner line creeping up and back a
// semitone at a time over E, big brass with stabs that bite, a sweeping theme on trombones and trumpets
// in octaves, a chase with spiccato strings and timpani, and a last minor chord with the major seventh
// and ninth in it, left ringing on the guitar.
function blackTie() {
  // the kit's punchier kick and brighter crash (Sam, 22 Dec: kick too muffled, cymbals muted, next to the orchestra)
  const KK = 'avl/kick-metal', CR = 'avl/crash-bright';
  const twang = (s, o = {}) => M('N:', s, { vol: 0.85, pan: -0.15, verb: 0.3, ...o });
  const bass = (s, o = {}) => M('B:', s, { vol: 0.7, ...o });
  const stab = (s, o = {}) => M('t:', s, { vol: 1.1, pan: 0.15, verb: 0.45, ...o });
  // the theme on brass: T: plays an octave above as written, so '=B2+B3' is trombones on B3, trumpets on B4;
  // the horns double the trombones in the theme (Sam, 20 Dec: the brass sounded artificial; a section blends)
  const brass = (s, o = {}) => M('T:', s, { vol: 0.8, pan: 0.15, verb: 0.5, ...o });
  const horns = (s, o = {}) => M('H:', line(s), { vol: 0.6, pan: -0.3, verb: 0.45, ...o });
  const strings = (s, o = {}) => M('A:', s, { vol: 0.62, pan: -0.15, verb: 0.45, ...o });
  const spic = (s, o = {}) => M('i:', s, { vol: 0.7, pan: -0.35, verb: 0.3, ...o });
  const low = (s, o = {}) => M('L:', s, { vol: 0.62, pan: 0.25, verb: 0.35, ...o });
  const timp = (s, o = {}) => M('Z:', s, { vol: 0.8, pan: 0.1, verb: 0.35, ...o });
  // the kit: a straight, tight action beat on the ride, and the busier chase beat
  const beat = (crash) => [D(KK, two('X.....X...X.....'), { vol: 0.95 }), D(SN, two('....X.......X...'), { vol: 0.8, verb: 0.15 }), D(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.38, pan: -0.3 }),
    crash ? D(CR, 'X...............................', { vol: 0.55 }) : []];
  const creep = [D(SS, two('....x.......x...'), { vol: 0.55, pan: 0.2 }), D(RD, two('x.x.x.x.x.x.x.x.'), { vol: 0.3, pan: -0.3 }), D(KK, two('X.........X.....'), { vol: 0.75 })];
  // the creeping inner line: E minor, then the fifth rising to the sharp fifth, the sixth, and back
  const LINE = '=E4+G4+B4:8 =E4+G4+C5:8 =E4+G4+C#5:8 =E4+G4+C5:8';
  const riff1 = 'E3:2 E3:1 F#3:1 G3:2 F#3:2 E3:2 .:2 B2:2 D3:2 E3:2 E3:1 F#3:1 G3:2 A#3:2 B3:4 A#3:2 G3:2';
  const riff2 = 'G3:2 G3:1 A3:1 B3:2 A3:2 G3:2 .:2 E3:2 G3:2 F#3:2 G3:2 F#3:2 D#3:2 E3:8';
  const pats = [
    // cold open: a timpani roll and a cymbal swelling, low strings on E, then the brass hit
    P('Opening', '4/4 two bars', timp('E2:24 E2:2 /:6'), low('E2:24 E2:8', { vol: 0.5 }), D(SW, 'X...............................', { vol: 0.7 }),
      stab('.:24 =E3+G3+B3+D#4:2 .:6'), D(BD, '........................X.......', { vol: 0.9 }), D(CY, '........................X.......', { vol: 0.6 })),
    // the vamp: the inner line on strings, spiccato strings ticking, low E underneath
    P('Vamp', '4/4 two bars', strings(LINE, { vol: 0.5 }), low('E2:32'), spic(`${rep('E3', 8)} ${rep('E3', 8)}`, { vol: 0.55 }), creep,
      timp('E2:4 .:4 E2:2 E2:2 .:4 E2:4 .:4 B2:2 E2:2 .:4', { vol: 0.6 })),
    // the guitar riff, low and twangy, over the vamp
    P('Riff 1', '4/4 two bars', twang(riff1), strings(LINE, { vol: 0.42 }), low('E2:32', { vol: 0.5 }), bass('E1:6 E1:2 E1:8 E1:6 E1:2 E1:8'), creep),
    P('Riff 2', '4/4 two bars', twang(riff2), strings(LINE, { vol: 0.42 }), low('E2:32', { vol: 0.5 }), bass('E1:6 E1:2 E1:8 E1:6 B1:2 E1:8'), creep,
      D(SN, '............................x.XX', { vol: 0.7 })),
    // the brass bite: stabs on the minor chord with its major seventh, then C to B7
    P('Hits', '4/4 two bars', stab('=E3+G3+B3+D#4:2 .:1 x:1 .:4 x:2 .:2 x:2 .:2 =C3+E3+G3+B3:2 .:2 x:2 .:2 =B2+D#3+F#3+A3:4 .:4'),
      low('E2:2 /:6 E2:2 /:6 C2:2 /:2 C2:2 /:2 B1:4 /:4'), timp('E2:2 .:1 E2:1 .:4 E2:2 .:6 C3:4 B2:4 /:4 B2:4', { vol: 0.85 }),
      D(KK, 'X..X....X...X...X...X...X.......', { vol: 1 }), D(CR, 'X.......X.......X.......X.......', { vol: 0.55 }), D(SN, '...X........X...............XXXX', { vol: 0.85 })),
    // the theme: trombones and trumpets in octaves, horns holding the chords, strings ticking on the line
    P('Theme 1', '4/4 two bars', brass('=B2+B3:10 =E3+E4:2 =D#3+D#4:2 =E3+E4:2 =C3+C4:12 =B2+B3:2 =A2+A3:2'), horns('B3:10 E4:2 D#4:2 E4:2 C4:12 B3:2 A3:2', { vol: 0.9 }), strings(LINE, { vol: 0.45 }),
      spic(`${rep('B3', 8)} ${rep('C4', 8)}`), low('E2:32'), bass(`${rep('E1', 4, 4)} ${rep('E1', 4, 4)}`), beat(true), timp('E2:4 .:12 E2:4 .:12')),
    P('Theme 2', '4/4 two bars', brass('=C#3+C#4:10 =E3+E4:2 =D#3+D#4:2 =E3+E4:2 =C3+C4:8 =B2+B3:4 =G2+G3:4'), horns('C#4:10 E4:2 D#4:2 E4:2 C4:8 B3:4 G3:4', { vol: 0.9 }), strings(LINE, { vol: 0.45 }),
      spic(`${rep('C#4', 8)} ${rep('C4', 8)}`), low('E2:32'), bass(`${rep('E1', 4, 4)} ${rep('E1', 4, 4)}`), beat(false), timp('E2:4 .:12 E2:4 .:12')),
    P('Theme 3', '4/4 two bars', brass('=A2+A3:6 =C3+C4:2 =E3+E4:8 =D#3+D#4:6 =C3+C4:2 =B2+B3:8'), horns('A3:6 C4:2 E4:8 D#4:6 C4:2 B3:8', { vol: 0.9 }), strings('Am:16 B7:16', { vol: 0.48 }),
      spic(`${rep('A3', 8)} ${rep('B3', 8)}`), low('A2:16 B1:16'), bass(`${rep('A1', 4, 4)} ${rep('B1', 4, 4)}`), beat(false), timp('A2:4 .:12 B2:4 .:12')),
    P('Theme 4', '4/4 two bars', brass('=G3+G4:6 =F#3+F#4:2 =E3+E4:4 =B2+B3:4 =C3+C4:4 =B2+B3:4 =A2+A3:4 =D#3+D#4:4'), horns('G4:6 F#4:2 E4:4 B3:4 C4:4 B3:4 A3:4 D#4:4', { vol: 0.9 }),
      strings('Em:16 C:8 B7:8', { vol: 0.5 }), spic(`${rep('G3', 8)} ${rep('C4', 4)} ${rep('B3', 4)}`), low('E2:16 C2:8 B1:8'),
      bass(`${rep('E1', 4, 4)} ${rep('C2', 2, 4)} ${rep('B1', 2, 4)}`), beat(false), timp('E2:4 .:12 C3:4 .:4 B2:2 B2:2 B2:2 B2:2'),
      D(SN, '........................x.x.xxXX', { vol: 0.7 })),
    // the middle: horns sing long notes over C and B7, the guitar riff underneath, the tension growing
    P('Bridge 1', '4/4 two bars', horns('E4:16 D#4:16', { vol: 0.7 }), strings('Cmaj7:16 B7:16', { vol: 0.5 }), twang(riff1, { vol: 0.65 }), low('C2:16 B1:16'),
      bass(`${rep('C2', 4, 4)} ${rep('B1', 4, 4)}`), creep, timp('C3:16 B2:16', { vol: 0.55 })),
    P('Bridge 2', '4/4 two bars', horns('E4:16 F#4:16', { vol: 0.75 }), strings('Am:16 B7:16', { vol: 0.58 }), twang(riff2, { vol: 0.65 }), low('A1:16 B1:16'),
      bass(`${rep('A1', 4, 4)} ${rep('B1', 4, 4)}`), creep, timp('A2:16 B2:16', { vol: 0.65 }), D(RL, '................X...............', { vol: 0.55 }), D(SW, '................X...............', { vol: 0.55 })),
    // the chase: spiccato sixteenths, E minor against F (a semitone up, the danger), brass stabs off the beat
    P('Chase 1', '4/4 two bars', spic(two('E4 E4 G4 E4 B4 E4 G4 E4') + ' ' + two('F4 F4 A4 F4 C5 F4 A4 F4'), { vol: 0.62 }), low(`${rep('E2', 8)} ${rep('F2', 8)}`, { vol: 0.7 }),
      stab('.:2 Em:2 .:4 Em:2 .:6 .:2 F:2 .:4 F:2 .:2 F:2 .:2'), timp('E2:2 E2:2 .:4 E2:2 .:6 F2:2 F2:2 .:4 F2:2 .:6'),
      D(KK, two('X.X...X.X.X...X.'), { vol: 1 }), D(SN, two('....X..x....X...'), { vol: 0.85 }), D(HO, two('x.x.x.x.x.x.x.x.'), { vol: 0.35, pan: 0.3 }), D(CR, 'X...............................', { vol: 0.55 })),
    P('Chase 2', '4/4 two bars', spic(two('G4 G4 B4 G4 D5 G4 B4 G4') + ' ' + two('F#4 F#4 A4 F#4 D#5 F#4 A4 F#4'), { vol: 0.62 }), low(`${rep('G2', 8)} ${rep('B1', 8)}`, { vol: 0.7 }),
      stab('.:2 G:2 .:4 G:2 .:6 B7:2 .:2 B7:2 .:2 B7:2 .:2 B7:2 .:2'), brass('=G2+G3:16 =F#2+F#3:16', { vol: 0.55 }), timp('G2:2 G2:2 .:4 G2:2 .:6 B2:2 B2:2 B2:2 B2:2 B2:2 B2:2 B2:2 B2:2'),
      D(KK, two('X.X...X.X.X...X.'), { vol: 1 }), D(SN, '....X..x....X.......X...X.X.XXXX', { vol: 0.85 }), D(HO, two('x.x.x.x.x.x.x.x.'), { vol: 0.35, pan: 0.3 })),
    // the guitar alone with the bass, sneaking: the riff with only sidestick and ride
    P('Creep', '4/4 two bars', twang(riff1, { vol: 0.8 }), bass('E1:6 E1:2 E1:8 E1:6 E1:2 E1:8', { vol: 0.75 }), creep, strings('=E4+G4+B4:32', { vol: 0.3 })),
    // the last chord: E minor with the major seventh and the ninth, picked on the guitar, brass and strings holding it
    P('Last chord', '4/4', twang('E3:2 G3:2 B3:2 D#4:2 F#4:8'), brass('=E2+B2+D#3+F#3:16', { vol: 0.6 }), strings('=E4+G4+B4+D#5+F#5:16', { vol: 0.5 }), low('E2:16'),
      timp('E2:16', { vol: 0.6 }), D(BD, 'X...............', { vol: 0.85 }), D(CYs, 'X...............', { vol: 0.5 })),
  ];
  return song(138, pats, [
    ['Opening', ['Opening'], 1], ['Vamp', ['Vamp'], 2], ['Riff', ['Riff 1', 'Riff 2'], 2], ['Hits', ['Hits'], 1],
    ['Theme', ['Theme 1', 'Theme 2', 'Theme 3', 'Theme 4'], 1], ['Riff', ['Riff 1', 'Riff 2'], 1], ['Hits', ['Hits'], 1],
    ['Bridge', ['Bridge 1', 'Bridge 2'], 2], ['Chase', ['Chase 1', 'Chase 2'], 2], ['Creep', ['Creep'], 2], ['Riff', ['Riff 1', 'Riff 2'], 1],
    ['Theme', ['Theme 1', 'Theme 2', 'Theme 3', 'Theme 4'], 1], ['Hits', ['Hits'], 1], ['Last chord', ['Last chord'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// "Duel on the Bridge of Sparks" · D minor, 144 bpm. A fight-scene cue in the manner of John Williams: a
// galloping ostinato in the low strings, spiccato violins racing above it, a fanfare theme on horns and
// trombones built from fourths and fifths, major chords a third apart that turn the minor key heroic
// (B flat, C, D; E flat to F), tutti hits that catch the blows, a sudden breath on woodwinds, and a
// climb with snare rolls into the theme in full.
function duel() {
  const spic = (s, o = {}) => M('i:', s, { vol: 0.75, pan: -0.35, verb: 0.35, ...o });
  const gallop = (s, o = {}) => M('i:', s, { vol: 0.9, pan: 0.3, verb: 0.3, ...o });
  const horns = (s, o = {}) => M('H:', line(s), { vol: 1.1, pan: -0.25, verb: 0.45, ...o });
  const brass = (s, o = {}) => M('T:', s, { vol: 0.62, pan: 0.15, verb: 0.4, ...o });   // an octave above as written
  const hstab = (s, o = {}) => M('n:', s, { vol: 0.75, pan: -0.25, verb: 0.4, ...o });
  const stab = (s, o = {}) => M('t:', s, { vol: 0.8, pan: 0.15, verb: 0.35, ...o });
  const strings = (s, o = {}) => M('A:', s, { vol: 0.6, verb: 0.5, ...o });
  const vlns = (s, o = {}) => M('I:', s, { vol: 0.7, pan: -0.3, verb: 0.45, ...o });
  const low = (s, o = {}) => M('L:', s, { vol: 0.7, pan: 0.25, verb: 0.4, ...o });
  const tuba = (s, o = {}) => M('U:', s, { vol: 0.6, pan: 0.2, verb: 0.4, ...o });
  const flute = (s, o = {}) => M('W:', s, { vol: 0.65, pan: -0.15, verb: 0.5, ...o });
  const clar = (s, o = {}) => M('Y:', s, { vol: 0.6, pan: 0.15, verb: 0.5, ...o });
  const timp = (s, o = {}) => M('Z:', s, { vol: 0.6, verb: 0.4, ...o });
  // the gallop: da-da-DUM in sixteenths under everything
  const GAL = (n, m = n) => `${n}:2 ${n} ${n} ${n}:2 ${n} ${n} ${n}:2 ${n} ${n} ${m}:2 ${m}:2`;
  const run = (a, b) => two(a) + ' ' + two(b);   // sixteenths, a figure twice a bar
  const snare = (s, v = 0.6) => D(OS, s, { vol: v, verb: 0.3 });
  const pats = [
    // the threat: low strings and a timpani roll growing on D, a cymbal swelling, the horns' first call
    P('Ominous', '4/4 two bars', low('D2:32', { vol: 0.55 }), strings('=D3+A3:32', { vol: 0.35 }), timp('D3:28 D3:2 /:2', { vol: 0.7 }),
      D(SW, '................X...............', { vol: 0.6 }), horns('.:16 D4:6 A4:2 A4:8', { vol: 0.55 }), D(BD, '..............................X.', { vol: 0.85 })),
    // the gallop begins: low strings and timpani, the snare ticking
    P('Ostinato', '4/4 two bars', gallop(`${GAL('D3', 'F3')} ${GAL('D3', 'E3')}`), low('D2:16 Bb1:16', { vol: 0.5 }),
      timp('D3:2 .:6 A2:2 .:6 D3:2 .:6 A2:2 .:2 A2:2 A2:2'), snare(two('x...x...x...x.x.'), 0.45)),
    // the violins join, racing in sixteenths; horn stabs on the off-beats
    P('Ostinato 2', '4/4 two bars', gallop(`${GAL('D3', 'F3')} ${GAL('D3', 'E3')}`), spic(run('A4 D5 F5 D5 A4 D5 F5 D5', 'A4 D5 G5 D5 Bb4 D5 G5 D5')),
      low('D2:16 Bb1:16', { vol: 0.55 }), hstab('.:6 Dm:2 .:6 Dm:2 .:6 Gm/D:2 .:4 Gm/D:2 Gm/D:2'), timp('D3:2 .:6 A2:2 .:6 D3:2 .:6 A2:2 .:2 A2:2 A2:2'),
      snare(two('x.x.x...x.x.x.xx'), 0.5), D(BDs, 'X...............X...............', { vol: 0.7 })),
    // the fanfare theme: horns and trombones in unison, D up to A, falling back; then B flat to C
    P('Fanfare 1', '4/4 two bars', horns('D4:6 A4:2 G4:4 F4:2 E4:2 F4:6 G4:2 A4:8'), brass('=D2+D3:6 =A2+A3:2 =G2+G3:4 =F2+F3:2 =E2+E3:2 =F2+F3:6 =G2+G3:2 =A2+A3:8'),
      strings('Dm:16 Bb:8 C:8'), gallop(`${GAL('D3', 'F3')} ${GAL('Bb2', 'C3')}`), low('D2:16 Bb1:8 C2:8'), tuba('D2:16 Bb1:8 C2:8'),
      timp('D3:2 .:6 A2:2 .:6 D3:2 .:6 C3:4 C3:2 C3:2'), D(CY, 'X...............................', { vol: 0.6 }), D(BD, 'X.......X.......X.......X.......', { vol: 0.75 }), snare(two('x.x.x.x.x.x.x.x.'), 0.45)),
    // the answer, an octave up, then E flat to F (a third away), the brass in octaves
    P('Fanfare 2', '4/4 two bars', horns('D5:6 C5:2 A4:4 F4:2 G4:2 G4:6 Bb4:2 A4:8'), brass('=D3+D4:6 =C3+C4:2 =A2+A3:4 =F2+F3:2 =G2+G3:2 =G2+G3:6 =Bb2+Bb3:2 =A2+A3:8'),
      strings('Dm:16 Eb:8 F:8'), gallop(`${GAL('D3', 'F3')} ${GAL('Eb3', 'F3')}`), low('D2:16 Eb2:8 F2:8'), tuba('D2:16 Eb2:8 F2:8'),
      spic(run('A4 D5 F5 D5 A4 D5 F5 D5', 'G4 Bb4 Eb5 Bb4 A4 C5 F5 C5'), { vol: 0.5 }),
      timp('D3:2 .:6 A2:2 .:6 Eb3:4 .:4 F3:2 F3:2 F3:2 F3:2'), D(BD, 'X.......X.......X.......X.......', { vol: 0.75 }), snare('x.x.x.x.x.x.x.x.x.x.x.x.xxxxXXXX', 0.5)),
    // the clash: tutti hits in threes catching the blows, then the violins rush up two octaves and fall
    P('Clash', '4/4 two bars', stab('Dm:3 Dm:3 Dm:2 Bb:3 Bb:3 C:2 .:16'), hstab('Dm:3 Dm:3 Dm:2 Bb:3 Bb:3 C:2 .:16'), low('D2:3 D2:3 D2:2 Bb1:3 Bb1:3 C2:2 /:16'),
      timp('D3:3 D3:3 D3:2 Bb2:3 Bb2:3 C3:2 D3:2 D3:2 D3:2 D3:2 A2:2 A2:2 A2:2 A2:2'), vlns('.:16 D4 E4 F4 G4 A4 Bb4 C5 D5 E5 F5 G5 A5 Bb5 A5 F5 C#5'),
      D(CY, 'X.......X.......................', { vol: 0.6 }), D(BD, 'X..X..X.X..X..X.................', { vol: 0.85 }), snare('................x.x.x.x.x.xxXXXX', 0.55)),
    // the duel: the violins and the horns trade the line, a bar each, over the gallop
    P('Duel A', '4/4 two bars', vlns('A5:2 G5:2 F5:2 E5:2 D5:4 A4:4 .:16'), horns('.:16 Bb3:2 C4:2 D4:2 F4:2 E4:4 C4:4'), strings('Dm:16 Bb:8 C:8', { vol: 0.45 }),
      gallop(`${GAL('D3', 'F3')} ${GAL('Bb2', 'C3')}`), low('D2:16 Bb1:8 C2:8', { vol: 0.55 }), timp('D3:2 .:14 Bb2:2 .:6 C3:2 .:6', { vol: 0.65 }), snare(two('x...x...x...x.x.'), 0.45)),
    P('Duel B', '4/4 two bars', vlns('Bb5:2 A5:2 G5:2 F5:2 E5:4 C#5:4 .:16'), horns('.:16 D4:2 E4:2 F4:2 A4:2 G4:4 C#4:4'), strings('Gm:16 A7:16', { vol: 0.5 }),
      gallop(`${GAL('G2', 'Bb2')} ${GAL('A2', 'C#3')}`), low('G1:16 A1:16', { vol: 0.6 }), timp('G2:2 .:14 A2:2 .:6 A2:2 A2:2 A2:2 A2:2', { vol: 0.7 }), snare(two('x...x...x...x.x.'), 0.45)),
    // a breath: everything drops; flute and clarinet over held strings, the timpani beating softly
    P('Breath', '4/4 two bars', strings('Dm:16 Bbmaj7:16', { vol: 0.38 }), flute('A5:6 G5:2 F5:4 E5:4 D5:8 .:8'), clar('.:8 F4:8 F4:8 D4:8'), low('D2:16 Bb1:16', { vol: 0.4 }),
      timp('D3_:4 .:4 D3_:4 .:4 D3_:4 .:4 D3_:4 .:4', { vol: 0.5 })),
    // the climb: B flat, C, D major, the snare rolling, horns ripping upward
    P('Build', '4/4 two bars', strings('Bb:8 C:8 D:16'), horns('F4:8 G4:8 A4:8 D5:8'), brass('=Bb2+D3:8 =C3+E3:8 =D3+F#3:16', { vol: 0.5 }), low('Bb1:8 C2:8 D2:16'),
      spic(`${rep('Bb4', 8, 1)} ${rep('C5', 8, 1)} ${rep('D5', 16, 1)}`, { vol: 0.5 }), timp('Bb2:8 C3:8 D3:16'), D(RL, 'X...............X...............', { vol: 0.6 }),
      D(SW, '................X...............', { vol: 0.55 })),
    // the theme in full: the horns' tune now in octaves with trumpets, the heroic major chord a third up
    P('Climax 1', '4/4 two bars', horns('D4:6 A4:2 G4:4 F4:2 E4:2 F4:6 G4:2 A4:8', { vol: 1.15 }), brass('=D3+D4:6 =A3+A4:2 =G3+G4:4 =F3+F4:2 =E3+E4:2 =F3+F4:6 =G3+G4:2 =A3+A4:8', { vol: 0.7 }),
      strings('Dm:16 Bb:8 F:8', { vol: 0.65 }), vlns('D5:6 A5:2 G5:4 F5:2 E5:2 F5:6 G5:2 A5:8', { vol: 0.6 }), gallop(`${GAL('D3', 'F3')} ${GAL('Bb2', 'C3')}`),
      low('D2:16 Bb1:8 F2:8'), tuba('D2:16 Bb1:8 F1:8'), timp('D3:2 .:6 A2:2 .:6 Bb2:4 .:4 F2:4 .:4'), D(CY, 'X...............X...............', { vol: 0.65 }),
      D(BD, 'X.......X.......X.......X.......', { vol: 0.85 }), snare(two('x.x.x.x.x.x.x.x.'), 0.5)),
    P('Climax 2', '4/4 two bars', horns('D5:6 C5:2 A4:4 F4:2 G4:2 A4:6 C#5:2 D5:8', { vol: 1.15 }), brass('=D3+D4:6 =C3+C4:2 =A2+A3:4 =F2+F3:2 =G2+G3:2 =A2+A3:6 =C#3+C#4:2 =D3+D4:8', { vol: 0.7 }),
      strings('Dm:16 A7:8 D:8', { vol: 0.65 }), vlns('A5:6 E5:2 F5:4 A5:2 Bb5:2 C#6:6 E5:2 F#5:8', { vol: 0.6 }), gallop(`${GAL('D3', 'F3')} ${GAL('A2', 'C#3')}`),
      low('D2:16 A1:8 D2:8'), tuba('D2:16 A1:8 D2:8'), timp('D3:2 .:6 A2:2 .:6 A2:2 A2:2 A2:2 A2:2 D3:8'), D(CY, 'X.......................X.......', { vol: 0.65 }),
      D(BD, 'X.......X.......X.......X.......', { vol: 0.85 }), snare('x.x.x.x.x.x.x.x.x.x.x.x.xxxxXXXX', 0.55)),
    // the last blows: hits, timpani in threes, then the gong
    P('Final hits', '4/4 two bars', stab('Dm:2 .:4 Dm:2 .:4 Dm:2 .:2 Bb:3 Bb:3 C:2 Dm:4 .:4'), hstab('Dm:2 .:4 Dm:2 .:4 Dm:2 .:2 Bb:3 Bb:3 C:2 Dm:4 .:4'),
      low('D2:2 /:4 D2:2 /:4 D2:2 /:2 Bb1:3 Bb1:3 C2:2 D2:4 /:4'), timp('D3:2 .:4 D3:2 .:4 D3:2 .:2 Bb2:3 Bb2:3 C3:2 D3:2 D3:2 D3:2 D3:2'),
      D(BD, 'X.....X.....X...X..X..X.X.......', { vol: 0.9 }), D(CY, 'X...........X...........X.......', { vol: 0.62 }), snare('..............xx..............xx', 0.55)),
    P('End', '4/4', strings('Dm:16', { vol: 0.65 }), horns('=D3+A3+D4+F4:16', { vol: 0.8 }), brass('=D2+A2+D3:16', { vol: 0.65 }), low('D2:16'), tuba('D1:16'), timp('D3:16'),
      D(BD, 'X...............', { vol: 0.95 }), D(CY, 'X...............', { vol: 0.7 }), D(GO, 'X...............', { vol: 0.7 })),
  ];
  return song(144, pats, [
    ['Ominous', ['Ominous'], 1], ['Ostinato', ['Ostinato'], 2], ['Ostinato', ['Ostinato 2'], 2], ['Fanfare', ['Fanfare 1', 'Fanfare 2'], 1], ['Clash', ['Clash'], 1],
    ['Duel', ['Duel A', 'Duel B'], 2], ['Fanfare', ['Fanfare 1', 'Fanfare 2'], 1], ['Clash', ['Clash'], 1], ['Breath', ['Breath'], 2], ['Build', ['Build'], 2],
    ['Climax', ['Climax 1', 'Climax 2'], 2], ['Duel', ['Duel A', 'Duel B'], 1], ['Clash', ['Clash'], 1], ['Climax', ['Climax 1', 'Climax 2'], 1],
    ['Final hits', ['Final hits'], 1], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// "The Last Light of Aurelia" · G minor, 66 bpm. An emotional theme in the manner of John Williams's
// operatic love themes: harp and soft strings, then the tune sung by a solo oboe, as an aria opens; the
// strings swell and take the tune with the horns; it climbs through a chord from far away (A flat major)
// to its peak with brass, timpani and cymbals, and comes home to G major, the minor key opened out.
// (There are no free choir recordings, so the voices of an opera are left to the oboe and the violins.)
function aurelia() {
  const harp = (s, o = {}) => M('J:', s, { vol: 0.6, pan: -0.4, verb: 0.55, ...o });
  const strings = (s, o = {}) => M('A:', s, { vol: 0.5, verb: 0.6, ...o });
  const vlns = (s, o = {}) => M('I:', s, { vol: 0.95, pan: -0.25, verb: 0.55, ...o });
  const cellos = (s, o = {}) => M('L:', s, { vol: 0.6, pan: 0.25, verb: 0.5, ...o });
  const oboe = (s, o = {}) => M('Q:', s, { vol: 0.95, pan: 0.05, verb: 0.55, ...o });
  const flute = (s, o = {}) => M('W:', s, { vol: 0.55, pan: -0.1, verb: 0.6, ...o });
  const clar = (s, o = {}) => M('Y:', s, { vol: 0.5, pan: 0.15, verb: 0.55, ...o });
  const horns = (s, o = {}) => M('H:', line(s), { vol: 0.7, pan: -0.2, verb: 0.55, ...o });
  const brass = (s, o = {}) => M('T:', s, { vol: 0.5, pan: 0.15, verb: 0.5, ...o });
  const timp = (s, o = {}) => M('Z:', s, { vol: 0.55, verb: 0.5, ...o });
  // harp: a rising and falling arpeggio of each chord, eighth notes (two steps each)
  const arp = (a, b) => `${a.split(' ').map((n) => n + ':2').join(' ')} ${b.split(' ').map((n) => n + ':2').join(' ')}`;
  const AR = { Gm: 'G2 D3 G3 Bb3 D4 Bb3 G3 D3', Eb: 'Eb2 Bb2 Eb3 G3 Bb3 G3 Eb3 Bb2', Cm: 'C3 G3 C4 Eb4 G4 Eb4 C4 G3', D7: 'D3 A3 C4 F#4 A4 F#4 C4 A3',
    Bb: 'Bb2 F3 Bb3 D4 F4 D4 Bb3 F3', F: 'F2 C3 F3 A3 C4 A3 F3 C3', Ab: 'Ab2 Eb3 Ab3 C4 Eb4 C4 Ab3 Eb3', G: 'G2 D3 G3 B3 D4 B3 G3 D3' };
  const half = (a, b) => `${AR[a].split(' ').slice(0, 4).map((n) => n + ':2').join(' ')} ${AR[b].split(' ').slice(0, 4).map((n) => n + ':2').join(' ')}`;
  const pats = [
    // prelude: harp alone, then soft strings beneath (G minor, E flat)
    P('Prelude', '4/4 two bars', harp(arp(AR.Gm, AR.Eb)), strings('Gm:16 Eb:16', { vol: 0.32 }), cellos('G2:16 Eb2:16', { vol: 0.4 })),
    // the aria, first time: the solo oboe, harp and strings under it
    P('Aria 1', '4/4 two bars', oboe('D5:12 C5:2 Bb4:2 G5:8 F5:4 Eb5:4'), harp(arp(AR.Gm, AR.Eb), { vol: 0.5 }), strings('Gm:16 Eb:16', { vol: 0.34 }), cellos('G2:16 Eb2:16', { vol: 0.42 })),
    P('Aria 2', '4/4 two bars', oboe('Eb5:6 D5:2 C5:4 G4:4 A4:8 F#4:4 D5:4'), harp(arp(AR.Cm, AR.D7), { vol: 0.5 }), strings('Cm:16 D7:16', { vol: 0.36 }), cellos('C3:16 D2:16', { vol: 0.42 })),
    P('Aria 3', '4/4 two bars', oboe('D5:6 Eb5:2 F5:4 G5:4 Bb5:8 A5:4 G5:4'), harp(`${AR.Gm.split(' ').map((n) => n + ':2').join(' ')} ${half('Eb', 'F')}`, { vol: 0.5 }),
      strings('Gm:16 Eb:8 F:8', { vol: 0.38 }), cellos('G2:16 Eb2:8 F2:8', { vol: 0.44 }), clar('.:16 G4:8 A4:8')),
    P('Aria 4', '4/4 two bars', oboe('G5:6 F5:2 D5:4 Bb4:4 C5:6 Bb4:2 A4:8'), harp(`${half('Bb', 'Gm')} ${half('Cm', 'D7')}`, { vol: 0.5 }),
      strings('Bb:8 Gm:8 Cm:8 D7:8', { vol: 0.4 }), cellos('Bb2:8 G2:8 C3:8 D2:8', { vol: 0.46 }), clar('D4:8 D4:8 Eb4:8 F#4:8')),
    // the swell: the cellos take a counter-line, the horns enter, the strings grow towards the tune
    P('Swell 1', '4/4 two bars', cellos('Eb3:6 F3:2 G3:8 F3:6 Eb3:2 D3:8', { vol: 0.7 }), strings('Eb:16 Bb/D:16', { vol: 0.45 }), horns('=G3+Bb3:16 =F3+Bb3:16', { vol: 0.5 }),
      harp(arp(AR.Eb, AR.Bb), { vol: 0.45 }), timp('.:16 D3_:16', { vol: 0.4 })),
    P('Swell 2', '4/4 two bars', cellos('C3:6 D3:2 Eb3:8 D3:16', { vol: 0.72 }), strings('Cm:16 D7:16', { vol: 0.52 }), horns('=Eb3+G3:16 =D3+F#3+A3:16', { vol: 0.58 }),
      flute('.:16 A5:8 C6:8', { vol: 0.45 }), harp(arp(AR.Cm, AR.D7), { vol: 0.45 }), timp('.:16 D3:16', { vol: 0.55 }), D(SW, '................X...............', { vol: 0.45 })),
    // the aria again, on violins in full voice, horns beneath in thirds
    P('Full 1', '4/4 two bars', vlns('D5:12 C5:2 Bb4:2 G5:8 F5:4 Eb5:4'), horns('Bb3:12 A3:2 G3:2 Bb3:8 Ab3:8', { vol: 0.55 }), strings('Gm:16 Eb:16', { vol: 0.55 }),
      cellos('G2:16 Eb2:16'), harp(arp(AR.Gm, AR.Eb), { vol: 0.4 }), clar('G4:16 G4:16', { vol: 0.4 }), timp('G2:8 .:8 Eb3:8 .:8', { vol: 0.45 })),
    P('Full 2', '4/4 two bars', vlns('Eb5:6 D5:2 C5:4 G4:4 A4:8 F#4:4 D5:4'), horns('G3:6 F3:2 Eb3:8 F#3:8 A3:8', { vol: 0.58 }), strings('Cm:16 D7:16', { vol: 0.58 }),
      cellos('C3:16 D2:16'), harp(arp(AR.Cm, AR.D7), { vol: 0.4 }), timp('C3:8 .:8 D3:8 D3:4 D3:4', { vol: 0.5 })),
    // the second half: the tune climbs; A flat major, from far away, then a long way down to the dominant
    P('Rise 1', '4/4 two bars', vlns('D5:12 C5:2 Bb4:2 G5:8 Bb5:4 C6:4'), flute('.:16 G5:8 Bb5:4 C6:4', { vol: 0.42 }), horns('=Bb3+D4:16 =G3+Bb3:16', { vol: 0.6 }),
      strings('Gm:16 Eb:16', { vol: 0.6 }), cellos('G2:16 Eb2:16'), harp(arp(AR.Gm, AR.Eb), { vol: 0.4 }), timp('G2:8 .:8 Eb3:8 .:8', { vol: 0.5 })),
    P('Rise 2', '4/4 two bars', vlns('C6:8 Eb6:4 C6:4 Bb5:8 A5:4 F#5:4'), flute('C6:8 Eb6:4 C6:4 Bb5:8 A5:4 F#5:4', { vol: 0.42 }), horns('=Ab3+C4+Eb4:16 =Bb3+D4:8 =A3+C4+F#4:8', { vol: 0.65 }),
      strings('Ab:16 Bb:8 D7:8', { vol: 0.65 }), cellos('Ab2:16 Bb2:8 D3:8'), brass('=Ab2+C3:16 =Bb2+D3:8 =A2+D3:8', { vol: 0.42 }), timp('Ab2:8 .:8 Bb2:8 D3:8', { vol: 0.6 }),
      D(SW, '................X...............', { vol: 0.5 })),
    // the peak: brass and timpani, cymbals at the top of the phrase
    P('Peak 1', '4/4 two bars', vlns('G5:6 A5:2 Bb5:8 C6:6 Bb5:2 A5:8', { vol: 1.05 }), horns('=G3+D4+G4:6 =A3+D4+A4:2 =Bb3+Eb4+Bb4:8 =C4+Eb4+C5:6 =Bb3+F4+Bb4:2 =A3+F4+A4:8', { vol: 0.75 }),
      brass('=G2+Bb2+D3:16 =C3+Eb3+F3:8 =F2+A2+C3:8', { vol: 0.5 }), strings('Gm:8 Eb:8 Cm:8 F:8', { vol: 0.7 }), cellos('G2:8 Eb2:8 C3:8 F2:8', { vol: 0.75 }),
      timp('G2:8 Eb3:8 C3:8 F2:4 F2:4', { vol: 0.75 }), D(CY, 'X...............................', { vol: 0.6 }), D(BDs, 'X...............X...............', { vol: 0.7 })),
    // home: the last line, and the minor key turns to G major
    P('Peak 2', '4/4 two bars', vlns('D5:6 G5:2 F#5:8 G5:16', { vol: 1.0 }), horns('=Bb3+D4:6 =Bb3+D4:2 =A3+C4+F#4:8 =B3+D4+G4:16', { vol: 0.72 }),
      brass('=G2+D3:8 =F#2+A2+D3:8 =G2+B2+D3:16', { vol: 0.5 }), strings('Gm/D:8 D7:8 G:16', { vol: 0.7 }), cellos('D3:8 D2:8 G2:16', { vol: 0.75 }),
      harp(`.:16 ${AR.G.split(' ').map((n) => n + ':2').join(' ')}`, { vol: 0.5 }), timp('D3:8 D3:4 D3:4 G2:16', { vol: 0.75 }), D(CYs, '................X...............', { vol: 0.55 }),
      D(BDs, '................X...............', { vol: 0.6 })),
    // coda: the oboe remembers the opening in G major over the harp, the strings fade
    P('Coda', '4/4 two bars', oboe('D5:12 C5:2 B4:2 G5:8 F#5:4 E5:4', { vol: 0.6 }), harp(arp(AR.G, 'C3 G3 C4 E4 G4 E4 C4 G3'), { vol: 0.45 }), strings('G:16 C/G:16', { vol: 0.36 }),
      cellos('G2:32', { vol: 0.4 })),
    P('End', '4/4 two bars', oboe('D5:8 B4:8 G4:16', { vol: 0.55 }), flute('.:16 B5:16', { vol: 0.35 }), harp('G2:2 D3:2 G3:2 B3:2 D4:2 G4:2 B4:2 D5:2 G5:16', { vol: 0.45 }),
      strings('G:32', { vol: 0.32 }), cellos('G2:32', { vol: 0.36 }), horns('.:16 =G3+B3+D4:16', { vol: 0.35 })),
  ];
  return song(66, pats, [
    ['Prelude', ['Prelude'], 2], ['Aria', ['Aria 1', 'Aria 2', 'Aria 3', 'Aria 4'], 1], ['Swell', ['Swell 1', 'Swell 2'], 1],
    ['Full', ['Full 1', 'Full 2'], 1], ['Rise', ['Rise 1', 'Rise 2'], 1], ['Peak', ['Peak 1', 'Peak 2'], 1], ['Coda', ['Coda'], 1], ['End', ['End'], 1],
  ]);
}

// the rig for each piece (the orchestral ones have no guitar or bass guitar, so theirs is only a default)
export const SCORE_RIGS = {
  'Applause for the Understudy': { bassStyle: 'pick', bassTuning: 'standard', guitarAmp: 'fob', guitarTuning: 'standard' },
  'Black Tie, Cold Steel': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'spy', guitarTuning: 'standard' },
  'Duel on the Bridge of Sparks': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'british', guitarTuning: 'standard' },
  'The Last Light of Aurelia': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'british', guitarTuning: 'standard' },
};
export const SCORE_SONGS = [
  { name: 'Applause for the Understudy', genre: 'Pop-punk', make: understudy,
    about: 'In the style of Fall Out Boy around Folie à Deux: a glam stomp with brass stabs, palm-muted verses, a big chorus with piano, a piano-and-strings bridge and a lift into the last chorus.' },
  { name: 'Black Tie, Cold Steel', genre: 'Film score', make: blackTie,
    about: 'A spy-film action theme in the manner of the Bond films: twangy low guitar riff, creeping strings, big brass, a chase, and the minor chord with a major seventh at the end.' },
  { name: 'Duel on the Bridge of Sparks', genre: 'Film score', make: duel,
    about: 'A fight-scene cue in the manner of John Williams: galloping low strings, racing violins, a horn fanfare, tutti hits and a climb into the theme in full.' },
  { name: 'The Last Light of Aurelia', genre: 'Film score', make: aurelia,
    about: 'An emotional, operatic theme in the manner of John Williams: harp, a solo oboe aria, swelling strings and horns, a peak with brass, and home to G major.' },
];
for (const x of SCORE_SONGS) { const make = x.make; x.rig = SCORE_RIGS[x.name]; x.make = () => ({ ...make(), rig: SCORE_RIGS[x.name] }); }
