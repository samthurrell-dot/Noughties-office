// src/os/songs.js
// The song library for the drum pad, and the small notation the songs are written in.
//
// A song is up to 16 patterns (A to P) and the sections that play them. Each pattern is one bar
// (or two, in the "two bars" times) made of tracks; a track is one sound and its steps.
//
// Notation, so a tune can be written as notes rather than one track per pitch:
//   D(id, 'X..x x...')        a drum: X loud, x soft, anything else silent; spaces and | ignored
//   M(kind, 'E2:2 G2 . A2!:3', track options, voicing)
//      one token per step; ":n" makes it last n steps. A note name (E2, F#3, Bb1) for one-note
//      sounds (bass, sax, leads); a chord name (Dm9, G7alt, Bbmaj7#11, E5, C/G) or "=D3+F3+A3"
//      for chord sounds. "x" plays the last note or chord again; "." is a rest (a held sound keeps
//      ringing to its next note, as before); "/" stops the held note there (20 Dec 2026). A token ending
//      "_" is soft, otherwise full.
//      Each different note or chord becomes its own track, which is how the drum pad plays them.
//   voicing: { low: lowest note as a MIDI number (default 52, E3), root: true keeps the root at the
//      bottom (power chords always do), rootless: true leaves the root to the bass (jazz piano) }
//
// Kinds: B: bass guitar, K: piano, V: strings (an octave above as written), G: strummed guitar,
// g: picked guitar (an octave up), N: clean guitar notes, C: clean guitar chops, D: drive guitar,
// R: lead guitar, O: organ, E: electric piano, S: sax, T: brass (an octave up), M: big synth lead, b: synth bass,
// p: synth pad, a: synth arpeggio, l: synth lead, c: synth stab.
// t: brass stabs (always short). The orchestra (20 Dec 2026), all as written: A: strings (chords), I: violins, L: cellos and basses, i: short
// strings, H: horns, n: horn stabs, U: tuba, W: flute, Q: oboe, Y: clarinet, J: harp, Z: timpani (long = roll).
// Orchestral drums: orch/bassdrum, orch/cymbals, orch/swell, orch/snare, orch/roll, orch/gong (and -soft ones).
//
// All the songs here are new, written for the drum pad (14 Dec 2026).

export const LABELS = new Map();   // "146.83,174.61,220" -> "Dm", so the drum pad can name a chord

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const noteMidi = (n) => {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) throw new Error('Not a note: ' + n);
  return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
const hz = (m) => +(440 * 2 ** ((m - 69) / 12)).toFixed(2);

// the notes of a chord above its root (semitones), from its name
function intervals(q) {
  if (q === '5') return [0, 7, 12];
  let third = 4, fifth = 7, sev = null;
  const ext = [];
  let s = q;
  const take = (re) => { const m = re.exec(s); if (m) s = s.slice(m[0].length); return !!m; };
  if (take(/^(maj|M|Δ)(?=7|9|11|13)/)) sev = 11;
  else if (take(/^m(?!aj)/) || take(/^-/)) third = 3;
  else if (take(/^dim/) || take(/^o/)) { third = 3; fifth = 6; if (take(/^7/)) sev = 9; }
  else if (take(/^ø/)) { third = 3; fifth = 6; sev = 10; }
  else if (take(/^(aug|\+)/)) fifth = 8;
  if (take(/^maj(?=7|9|11|13)/)) sev = 11;   // m(maj7)
  if (take(/^69/)) ext.push(9, 14);
  else if (take(/^6/)) ext.push(9);
  else if (take(/^13/)) { sev = sev ?? 10; ext.push(14, 21); }
  else if (take(/^11/)) { sev = sev ?? 10; ext.push(14, 17); }
  else if (take(/^9/)) { sev = sev ?? 10; ext.push(14); }
  else if (take(/^7/)) sev = sev ?? 10;
  while (s.length) {
    if (take(/^sus4/) || take(/^sus(?!2)/)) third = 5;
    else if (take(/^sus2/)) third = 2;
    else if (take(/^add9/)) ext.push(14);
    else if (take(/^add11/)) ext.push(17);
    else if (take(/^b5/)) fifth = 6;
    else if (take(/^#5/)) fifth = 8;
    else if (take(/^b9/)) ext.push(13);
    else if (take(/^#9/)) ext.push(15);
    else if (take(/^#11/)) ext.push(18);
    else if (take(/^b13/)) ext.push(20);
    else if (take(/^alt/)) { fifth = null; ext.push(15, 20); sev = sev ?? 10; }
    else if (take(/^\(|^\)|^,/)) { /* skip */ }
    else throw new Error('Unknown chord: ' + q);
  }
  // a ninth replaces a ninth: b9 or #9 with a 9 drops the plain 9; a b13 drops the 13
  let all = [0, third, fifth, sev, ...ext].filter((x) => x != null);
  if (all.includes(13) || all.includes(15)) all = all.filter((x) => x !== 14);
  if (all.includes(20)) all = all.filter((x) => x !== 21);
  if (all.includes(18)) all = all.filter((x) => x !== 17);
  return [...new Set(all)].sort((a, b) => a - b);
}
function chordMidis(sym, v = {}) {
  if (sym.startsWith('=')) return sym.slice(1).split('+').map(noteMidi);
  const m = /^([A-G])(#|b)?(.*)$/.exec(sym);
  if (!m) throw new Error('Not a chord: ' + sym);
  const root = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const q = m[3].split('/')[0];
  let iv = intervals(q);
  const low = v.low ?? 52;
  if (q === '5' || v.root) {   // root position from the lowest root at or above low
    const r = low + ((root - low) % 12 + 12) % 12;
    return iv.map((i) => r + i);
  }
  if (v.rootless && iv.length >= 4) {
    iv = iv.filter((i) => i !== 0);
    if (iv.length >= 5) iv = iv.filter((i) => i !== 7);
  }
  // close voicing: the pitch classes stacked upward from a chosen bottom note at or above low. A
  // rootless (jazz) chord starts on its 3rd or 7th; any other starts on its root, 3rd or 5th,
  // whichever sits lowest, so the chord is a plain inversion rather than a cluster
  const pcs = [...new Set(iv.map((i) => (root + i) % 12))];
  const up = (pc) => low + ((pc - low) % 12 + 12) % 12;
  const want = v.rootless ? iv.filter((i) => [3, 4, 5, 10, 11, 9].includes(i)) : iv.filter((i) => [0, 2, 3, 4, 5, 7, 6, 8].includes(i));
  const first = Math.min(...(want.length ? want : iv).map((i) => up((root + i) % 12)));
  const order = pcs.map((p) => ((p - first) % 12 + 12) % 12).sort((a, b) => a - b);
  return order.map((d) => first + d);
}

const ONE = ['b:', 'l:', 'M:', 'B:', 'S:', 'X:', 'R:', 'N:', 'I:', 'L:', 'i:', 'U:', 'W:', 'Q:', 'Y:', 'J:', 'Z:'];   // one note at a time
const track = (id, steps, o = {}) => ({ id, vol: 0.8, pan: 0, pitch: 0, verb: 0, mute: false, solo: false, ...o, steps });
export const D = (id, s, o = {}) => track(id, [...s.replace(/[ |]/g, '')].map((c) => ({ x: 1, X: 2 }[c] || 0)), o);
export function M(kind, str, o = {}, v = {}) {
  const toks = [];
  for (const raw of str.trim().split(/\s+/)) {
    if (raw === '|') continue;
    const m = /^(.*?)(?::(\d+))?$/.exec(raw);
    let sym = m[1], lv = 2;
    if (sym.endsWith('_')) { lv = 1; sym = sym.slice(0, -1); }
    toks.push(sym === '.' || sym === '-' ? null : sym === '/' ? { stop: true } : { sym, lv });
    for (let k = 1; k < (+m[2] || 1); k++) toks.push(null);
  }
  const map = new Map();
  let last = null;
  toks.forEach((t, k) => {
    if (!t) return;
    // "/" ends the note before it here, without a new one (a rest only leaves it ringing): the stop is a
    // silent track of the part, which the drum pad counts as the part's next note
    if (t.stop) { const id = kind + 'stop'; if (!map.has(id)) map.set(id, new Array(toks.length).fill(0)); map.get(id)[k] = 2; return; }
    let id = last;
    if (t.sym !== 'x') {
      if (ONE.includes(kind)) id = kind + hz(noteMidi(t.sym));
      else {
        const fs = chordMidis(t.sym, v).map(hz).join(',');
        if (!t.sym.startsWith('=')) LABELS.set(fs, t.sym.replace(/b(?=\d|5|9|13)/g, '♭').replace(/#/g, '♯').replace(/^([A-G])♭/, '$1♭'));
        id = kind + fs;
      }
    }
    if (!id) throw new Error('"x" with nothing before it in ' + str);
    last = id;
    if (!map.has(id)) map.set(id, new Array(toks.length).fill(0));
    map.get(id)[k] = t.lv;
  });
  return [...map].map(([id, steps]) => track(id, steps, o));
}
// a pattern: its name, time signature and tracks (arrays are flattened)
const P = (name, sig, ...tracks) => ({ name, sig, tracks: tracks.flat(Infinity) });
// a song from named patterns and sections [name, [pattern names], repeats]
function song(tempo, pats, form, swing = 0) {
  const at = (n) => { const i = pats.findIndex((p) => p.name === n); if (i < 0) throw new Error('No pattern ' + n); return i; };
  if (pats.length > 16) throw new Error('More than 16 patterns');
  return { tempo, swing, slots: pats, song: form.map(([name, p, n]) => ({ name, p: p.map(at), n })) };
}

// the real drum kit
const KK = 'avl/kick', SN = 'avl/snare', SS = 'avl/sidestick', HH = 'avl/hat', HO = 'avl/hat-half', HP = 'avl/hat-pedal',
  T1 = 'avl/tom-hi', T2 = 'avl/tom-mid', T3 = 'avl/tom-floor', CR = 'avl/crash', RD = 'avl/ride', RB = 'avl/ride-bell', TB = 'avl/tamb';
const L = -0.4, Rt = 0.4;   // pan left and right

// ---------------------------------------------------------------------------------------------
// PROG ROCK 1 · "Cathedral of Gears" · E minor, 126 bpm
// An organ-and-strings opening, a riff in 7/8 doubled by bass, drive guitar and organ, a Moog-style
// lead on top, a theme in 4/4 moving through A Dorian, an organ solo in 11/8, a half-time finale
// that ends on E major.
function cathedral() {
  const org = (s, o = {}) => M('O:', s, { vol: 0.75, pan: -0.2, verb: 0.35, ...o });
  const str = (s, v = {}) => M('V:', s, { vol: 0.55, pan: 0.2, verb: 0.5 }, v);
  const bass = (s) => M('B:', s, { vol: 0.9 });
  const lead = (s, o = {}) => M('M:', s, { vol: 0.8, pan: 0.1, verb: 0.4, ...o });
  const drv = (s, o = {}) => M('D:', s, { vol: 0.7, pan: Rt, verb: 0.15, ...o }, { low: 40 });
  const rock = () => [D(KK, 'X... ..x. X... ....', { vol: 0.95 }), D(SN, '.... X... .... X...', { vol: 0.85, verb: 0.15 }), D(HH, 'x.x. x.x. x.x. x.x.', { vol: 0.5, pan: 0.3 })];
  const r7 = (b) => [D(KK, b ? 'X... .... X.x.x.' : 'X... .... X.x...', { vol: 0.95 }), D(SN, b ? '.... X... ....XX' : '.... X... ....X.', { vol: 0.85, verb: 0.15 }), D(HH, 'x.x. x.x. x.x.x.', { vol: 0.5, pan: 0.3 })];
  const riffA = (withLead) => P(withLead ? 'Riff A + lead' : 'Riff A', '7/8', r7(false), D(CR, withLead ? '..............' : 'X.............', { vol: 0.6 }),
    bass('E2:2 E3:2 D3:2 B2:2 G2:2 A2:2 B2:2'), drv('E5:4 D5:2 B5:2 G5:2 A5:2 B5:2'), org('=E4:2 =E5:2 =D5:2 =B4:2 =G4:2 =A4:2 =B4:2', { vol: 0.5 }),
    withLead ? lead('E5:4 F#5:2 G5:4 B5:4') : []);
  const riffB = (withLead) => P(withLead ? 'Riff B + lead' : 'Riff B', '7/8', r7(true),
    bass('E2:2 E3:2 D3:2 B2:2 C3:2 D3:2 F#3:2'), drv('E5:4 D5:2 B5:2 C5:2 D5:2 F#5:2'), org('=E4:2 =E5:2 =D5:2 =B4:2 =C5:2 =D5:2 =F#5:2', { vol: 0.5 }),
    withLead ? lead('A5:4 G5:2 F#5:4 D5:4') : [], D(T1, withLead ? '..........xx..' : '..............', { vol: 0.7, pan: L }), D(T3, withLead ? '............XX' : '..............', { vol: 0.8, pan: Rt }));
  const odd = (name, b, s, o) => P(name, '11/8', D(KK, 'X..... X..... X..... X...', { vol: 0.9 }), D(SN, '....x. ....x. ....X. ..X.', { vol: 0.75 }), D(RD, 'x.x.x. x.x.x. x.x.x. x.x.', { vol: 0.5, pan: -0.3 }),
    D(HP, '..x... ..x... ..x... ....', { vol: 0.4 }), bass(b), str(s, { low: 48 }), org(o, { vol: 0.85, pan: 0.15 }));
  const fin = (name, d, v, b, l, crash) => P(name, '4/4', D(KK, 'X....... X.x.....', { vol: 1 }), D(SN, '........ X.......', { vol: 0.9, verb: 0.3 }), D(HH, 'x.x.x.x. x.x.x.x.', { vol: 0.45, pan: 0.3 }),
    crash ? D(CR, 'X............... ', { vol: 0.65 }) : [], drv(d), str(v, { vol: 0.7 }), org(v, { vol: 0.55 }), bass(b), lead(l, { vol: 0.85 }));
  const pats = [
    P('Intro 1', '4/4', D(KK, 'X....... ........', { vol: 0.7 }), D(CR, 'X....... ........', { vol: 0.45, verb: 0.3 }), D(T3, '........ ....x.xx', { vol: 0.55, verb: 0.3 }),
      org('Em:8 Cmaj7:8'), str('Em:8 Cmaj7:8'), bass('E2:8 C2:8')),
    P('Intro 2', '4/4', D(KK, 'X....... X.......', { vol: 0.7 }), D(T2, '........ ..x.x...', { vol: 0.55 }), D(T3, '........ ......XX', { vol: 0.65 }),
      org('Am7:8 B7sus4:4 B7:4'), str('Am7:8 B7sus4:4 B7:4'), bass('A1:8 B1:8'), lead('E5:4 D5:2 B4:2 C5:4 D#5:4', { vol: 0.65 })),
    riffA(false), riffB(false), riffA(true), riffB(true),
    P('Theme 1', '4/4', rock(), org('Am7:8 D:8'), bass('A1:3 A2:3 G2:2 D2:3 D3:3 F#2:2'), lead('E5:3 D5:1 C5:2 B4:2 A4:4 F#4:2 A4:2')),
    P('Theme 2', '4/4', rock(), org('Em:8 Cmaj7:8'), bass('E2:3 E3:3 D3:2 C2:3 C3:3 B2:2'), lead('G5:6 F#5:2 E5:4 B4:4'), str('Em:8 Cmaj7:8', { vol: 0.35 })),
    P('Theme 3', '4/4', rock(), D(T1, '.... .... .... xx..', { vol: 0.7 }), D(T3, '.... .... .... ..XX', { vol: 0.8 }),
      org('Am7:8 B7:8'), bass('A1:3 A2:3 C3:2 B1:3 B2:3 D#3:2'), lead('C6:3 B5:1 A5:2 G5:2 F#5:4 D#5:4'), str('Am7:8 B7:8', { vol: 0.35 })),
    odd('Organ solo 1', 'D2:2 A2:2 D3:2 C3:2 A2:2 F2:2 G2:2 A2:2 C3:2 D3:2 E3:2', 'Dm9:22', '=A4:3 =C5:3 =D5:2 =E5:4 =F5:2 =E5:2 =D5:2 =C5:2 =A4:2'),
    odd('Organ solo 2', 'Bb1:2 F2:2 Bb2:2 A2:2 F2:2 D2:2 C2:2 G2:2 C3:2 E3:2 G2:2', 'Bbmaj7#11:12 C6:10', '=D5:2 =E5:2 =F5:2 =A5:4 =G5:2 =E5:3 =C5:3 =D5:4'),
    P('Fill', '2/4', D(T1, 'XxX.....', { vol: 0.8, pan: L }), D(T2, '...Xx...', { vol: 0.8 }), D(T3, '.....XXX', { vol: 0.9, pan: Rt }), D(KK, 'X...X..X', { vol: 0.9 }), bass('E2:8'), drv('E5:8')),
    fin('Finale 1', 'E5:8 C5:8', 'Em:8 C:8', 'E2:8 C2:8', 'B5:6 A5:2 G5:8', true),
    fin('Finale 2', 'G5:8 D5:8', 'G:8 D/F#:8', 'G2:8 F#2:8', 'D6:6 C6:2 B5:8', false),
    fin('Finale 3', 'A5:8 B5:8', 'Am7:8 B7:8', 'A2:8 B2:8', 'C6:6 B5:2 A5:4 F#5:4', false),
    P('End', '4/4', D(KK, 'X............... '), D(CR, 'X...............', { vol: 0.7, verb: 0.4 }), D(T3, '........ ........'),
      drv('E5:16'), str('E:16', { vol: 0.75 }), org('E:16'), bass('E2:16'), lead('G#5:16')),
  ];
  return song(126, pats, [
    ['Intro', ['Intro 1', 'Intro 2'], 2], ['Riff', ['Riff A', 'Riff B'], 2], ['Riff and lead', ['Riff A + lead', 'Riff B + lead'], 2],
    ['Theme', ['Theme 1', 'Theme 2', 'Theme 1', 'Theme 3'], 2], ['Organ solo', ['Organ solo 1', 'Organ solo 2'], 2], ['Fill', ['Fill'], 1],
    ['Riff and lead', ['Riff A + lead', 'Riff B + lead'], 1], ['Finale', ['Finale 1', 'Finale 2', 'Finale 3'], 2], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// PROG ROCK 2 · "The Lantern Keeper" · D major and B minor, 96 bpm
// Pastoral picked guitar in 6/8, a heavy section in 7/4, a synth solo in 5/4 over electric piano,
// and the opening tune again with the whole band.
function lantern() {
  const pick = (s) => M('g:', s, { vol: 0.7, pan: -0.3, verb: 0.35 }, { low: 50 });
  const str = (s, o = {}) => M('V:', s, { vol: 0.45, pan: 0.25, verb: 0.55, ...o });
  const bass = (s) => M('B:', s, { vol: 0.9 });
  const lead = (s, o = {}) => M('M:', s, { vol: 0.8, verb: 0.45, ...o });
  const drv = (s, o = {}) => M('D:', s, { vol: 0.7, pan: 0.35, verb: 0.15, ...o }, { low: 40 });
  const ep = (s) => M('E:', s, { vol: 0.8, pan: -0.2, verb: 0.3 }, { rootless: true, low: 50 });
  const six = (big) => [D(KK, big ? 'X..... X.....' : 'X..... ......', { vol: big ? 0.95 : 0.6 }), D(SN, big ? '...... X.....' : '...... x.....', { vol: big ? 0.85 : 0.5, verb: 0.2 }),
    D(big ? RD : HH, 'x.x.x. x.x.x.', { vol: big ? 0.45 : 0.3, pan: 0.3 })];
  const past = (name, chords, mel, big) => P(name, '6/8', six(big), pick(chords[0]), str(chords[1], big ? { vol: 0.65 } : {}),
    mel ? lead(mel) : [], big ? [bass(chords[2]), drv(chords[3]), D(CR, big === 2 ? 'X...........' : '............', { vol: 0.6 })] : []);
  const seven = (b) => [D(KK, b ? 'X... .... X.x. .... X... ..x. ....' : 'X... .... X.x. .... X... ..x. ..x.', { vol: 1 }),
    D(SN, b ? '.... X... .... X... .... X... X.XX' : '.... X... .... X... .... X... X.X.', { vol: 0.9, verb: 0.15 }), D(HH, 'x.x. x.x. x.x. x.x. x.x. x.x. x.x.', { vol: 0.45, pan: 0.3 })];
  const five = [D(KK, 'X... ..x. X... ..x. ....', { vol: 0.85 }), D(SN, '.... X... .... X... X.x.', { vol: 0.75 }), D(HH, 'x.xx x.xx x.xx x.xx x.x.', { vol: 0.35, pan: 0.3 })];
  const pats = [
    past('Pastoral 1', ['D:2 x:2 x:2 Gadd9/D:2 x:2 x:2', 'D:6 Gadd9:6'], null, 0),
    past('Pastoral 2', ['Bm7:2 x:2 x:2 Asus4:2 x:2 A:2', 'Bm7:6 Asus4:4 A:2'], null, 0),
    past('Song 1', ['D:2 x:2 x:2 Gadd9/D:2 x:2 x:2', 'D:6 Gadd9:6'], 'F#5:4 E5:2 D5:4 B4:2', 0),
    past('Song 2', ['Bm7:2 x:2 x:2 Asus4:2 x:2 A:2', 'Bm7:6 Asus4:4 A:2'], 'D5:4 C#5:2 B4:4 A4:2', 0),
    P('Heavy 1', '7/4', seven(false), D(CR, 'X... .... .... .... .... .... ....', { vol: 0.6 }),
      bass('B1:4 B1:2 D2:2 E2:4 F#2:2 A2:2 B2:4 A2:2 F#2:2 E2:4'), drv('B5:4 x:2 D5:2 E5:4 F#5:2 A5:2 B5:4 A5:2 F#5:2 E5:4'),
      M('O:', 'Bm:16 Em7:12', { vol: 0.6, pan: -0.3, verb: 0.3 })),
    P('Heavy 2', '7/4', seven(true), bass('G1:4 G1:2 B1:2 D2:4 G2:2 F#2:2 F#1:4 A#1:2 C#2:2 F#2:4'), drv('G5:4 x:2 B5:2 D5:4 G5:2 F#5:2 F#5:4 x:2 C#5:2 F#5:4'),
      M('O:', 'Gmaj7:16 F#7:12', { vol: 0.6, pan: -0.3, verb: 0.3 }), lead('D6:8 C#6:4 B5:4 A#5:12', { vol: 0.6 })),
    P('Synth solo 1', '5/4', five, ep('Em9:3 x:5 A13:4 x:8'), bass('E2:3 E2:3 B2:2 E3:2 A1:3 A1:3 E2:2 G2:2'), lead('E5:1 F#5:1 G5:1 A5:1 B5:2 A5:2 G5:2 F#5:2 E5:4 D5:2 C#5:2')),
    P('Synth solo 2', '5/4', five, ep('Gmaj9:3 x:5 F#7#9:4 x:8'), bass('G2:3 G2:3 D3:2 G2:2 F#2:3 F#2:3 C#3:2 F#2:2'), lead('D6:2 C#6:1 B5:1 A5:2 G5:2 F#5:2 A5:2 C#6:4 A#5:4')),
    past('Grand 1', ['D:2 x:2 x:2 Gadd9/D:2 x:2 x:2', 'D:6 Gadd9:6', 'D2:4 A2:2 G2:4 D2:2', 'D5:6 G5:6'], 'F#5:4 E5:2 D5:4 B4:2', 2),
    past('Grand 2', ['Bm7:2 x:2 x:2 Asus4:2 x:2 A:2', 'Bm7:6 Asus4:4 A:2', 'B1:4 F#2:2 A1:4 E2:2', 'B5:6 A5:6'], 'D5:4 C#5:2 B4:4 A4:2', 1),
    P('End', '6/8', D(KK, 'X..... ......'), D(CR, 'X..... ......', { vol: 0.7, verb: 0.4 }), pick('D:2 x:2 x:2 x:2 x:2 x:2'), str('D:12', { vol: 0.7 }), bass('D2:12'), drv('D5:12'), lead('D5:12')),
  ];
  return song(96, pats, [
    ['Pastoral', ['Pastoral 1', 'Pastoral 2'], 2], ['Song', ['Song 1', 'Song 2'], 2], ['Heavy', ['Heavy 1', 'Heavy 2'], 2],
    ['Synth solo', ['Synth solo 1', 'Synth solo 2'], 2], ['Heavy', ['Heavy 1', 'Heavy 2'], 1], ['Grand', ['Grand 1', 'Grand 2'], 2], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// MATH ROCK 1 · "Tapping on Glass" · F major / D minor, 148 bpm
// Clean tapped guitar arpeggios on every sixteenth, a clean guitar tune on top, a busy kit with
// soft ghost notes, bars of 7/8, 9/8, 4/4, 5/8 and 13/8.
function tapping() {
  const tap = (s, o = {}) => M('g:', s, { vol: 0.62, pan: -0.25, verb: 0.3, ...o }, { low: 52 });
  const tune = (s) => M('N:', s, { vol: 0.7, pan: 0.3, verb: 0.35 });
  const bass = (s) => M('B:', s, { vol: 0.9, pan: 0.05 });
  const drv = (s) => M('D:', s, { vol: 0.6, pan: 0.4, verb: 0.15 }, { low: 40 });
  const run = (a, n) => [a, ...Array(n - 1).fill('x')].join(' ');
  const g7a = [D(KK, 'X..x ..X. ..x...', { vol: 0.9 }), D(SN, '.... X..x ..X..x', { vol: 0.8, verb: 0.1 }), D(HH, 'x.xx x.x. xx.x.x', { vol: 0.42, pan: 0.3 })];
  const g7b = [D(KK, 'X.x. ..X. x.....', { vol: 0.9 }), D(SN, '..x. X... ..X.XX', { vol: 0.8, verb: 0.1 }), D(HH, 'x.x. x.xx x.x.x.', { vol: 0.42, pan: 0.3 })];
  const verse = (name, chords, t, b, full, drums) => P(name, '7/8', tap(chords), tune(t), full ? [bass(b), drums] : []);
  const A = run('Fmaj7', 8) + ' ' + run('Em7', 6), B = run('Dm9', 8) + ' ' + run('Bbmaj7#11', 6);
  const pats = [
    verse('Taps A', A, 'C5:3 A4:3 G4:2 E4:6', '', false),
    verse('Taps B', B, 'D5:2 E5:2 F5:3 A5:3 G5:4', '', false),
    verse('Verse A', A, 'C5:3 A4:3 G4:2 E4:6', 'F2:3 C3:3 F3:2 E2:3 B2:3', true, g7a),
    verse('Verse B', B, 'D5:2 E5:2 F5:3 A5:3 G5:4', 'D2:3 A2:3 D3:2 Bb1:3 F2:3', true, g7b),
    P('Nine', '9/8', tap(run('Gm11', 10) + ' ' + run('C7sus4', 8)), tune('Bb4:4 C5:4 D5:2 F5:4 E5:4'), bass('G2:4 D3:4 Bb2:2 C2:4 G2:4'),
      D(KK, 'X... ..X. X... X.....', { vol: 0.9 }), D(SN, '..x. X... ..x. ...X.x', { vol: 0.8 }), D(HH, 'x.x. x.x. x.x. x.x.x.', { vol: 0.4, pan: 0.3 })),
    P('Loud 1', '4/4', tap(run('Bbmaj9', 6) + ' ' + run('C6add9', 6) + ' ' + run('Dm9', 4), { vol: 0.55 }), drv('Bb5:6 C5:6 D5:4'), tune('F5:6 G5:6 A5:4'), bass('Bb1:6 C2:6 D2:4'),
      D(KK, 'X.....X.....X...', { vol: 1 }), D(SN, '....X.......X..x', { vol: 0.9, verb: 0.15 }), D(CR, 'X.....X.....X...', { vol: 0.55 }), D(HH, '..x.x...x.x...x.', { vol: 0.4, pan: 0.3 })),
    P('Loud 2', '4/4', tap(run('Gm9', 6) + ' ' + run('A7sus4', 6) + ' ' + run('A7#9', 4), { vol: 0.55 }), drv('G5:6 A5:10'), tune('D5:6 E5:6 C#5:4'), bass('G1:6 A1:6 A2:4'),
      D(KK, 'X.....X.....X.X.', { vol: 1 }), D(SN, '....X.......XXXX', { vol: 0.9, verb: 0.15 }), D(CR, 'X.....X.........', { vol: 0.55 }), D(HH, '..x.x...x.x.....', { vol: 0.4, pan: 0.3 })),
    P('Stops', '5/8', drv('D5:3 x:3 F5:2 G5:2'), bass('D2:3 D2:3 F2:2 G2:2'), tap(run('Dm9', 6) + ' . . . .'),
      D(KK, 'X..X..X.X.', { vol: 1 }), D(SN, 'X..X..X.X.', { vol: 0.7 }), D(CR, 'X.........', { vol: 0.6 })),
    P('Build', '13/8', tap(run('Dm9', 6) + ' ' + run('Fmaj7', 6) + ' ' + run('Gm9', 6) + ' ' + run('A7sus4', 4) + ' ' + run('A7', 4)), tune('A5:6 C6:6 Bb5:6 A5:4 G5:4'),
      bass('D2:6 F2:6 G2:6 A2:4 A1:4'), D(KK, 'X..... X..... X..... X... X.X.', { vol: 0.95 }), D(SN, '...x.. ...x.. ...X.. ..X. .XXX', { vol: 0.85 }), D(HH, 'x.x.x. x.x.x. x.x.x. x.x. ....', { vol: 0.4, pan: 0.3 })),
    P('End', '4/4', tap(run('Fmaj9', 8) + ' . . . . . . . .'), tune('C6:16'), bass('F1:16'), D(KK, 'X...............'), D(CR, 'X...............', { vol: 0.6, verb: 0.4 }), drv('F5:16')),
  ];
  return song(148, pats, [
    ['Intro', ['Taps A', 'Taps B'], 2], ['Verse', ['Verse A', 'Verse B'], 4], ['Nine', ['Nine'], 4], ['Loud', ['Loud 1', 'Loud 2'], 2],
    ['Verse', ['Verse A', 'Verse B'], 1], ['Stops', ['Stops'], 3], ['Build', ['Build'], 2], ['Loud', ['Loud 1', 'Loud 2'], 2], ['Outro', ['Taps A', 'Taps B'], 1], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// MELODIC ROCK · "Seven Wrong Doors" · E minor, 160 bpm, 4/4 throughout, guitar in standard tuning
// Rewritten 22 Dec 2026 (round 21). The first version was math rock in 15/16, 11/8, 5/4 and 7/8; Sam
// had seen how far that could go and asked for normal time, easier to listen to, with a tune to remember.
// Kept: the riff climbing E, G, A, B to a "door" chord. New: a tune built on two knocks (the same note
// twice, then a leap). The chorus tries seven chords that are not home (C G D Am C G B7) and the
// eighth is E minor. The intro is the riff alone; the knocks come in the verse, the full tune in the chorus.
function doors() {
  const drv = (s, o = {}) => M('D:', s, { vol: 0.62, pan: 0.4, verb: 0.12, ...o }, { low: 40 });
  const strum = (s) => M('G:', s, { vol: 0.42, pan: -0.4, verb: 0.15 }, { low: 47 });
  const bass = (s, vol = 0.68) => M('B:', s, { vol });   // under the guitars, not over them (Sam, 22 Dec)
  const lead = (s, vol = 0.8) => M('R:', s, { vol, pan: -0.12, verb: 0.18 });
  // the verse line: the tune with itself an octave lower, as a rock guitarist plays octaves, on a crunchy amp and nearly
  // dry (22 Dec, second version: one clean line with reverb and slides sounded like surf or Hawaiian guitar to Sam)
  const down = (x) => x.replace(/([A-G][#b]?)(\d)/g, (_, n, o) => n + (o - 1));
  const cln = (s) => [M('N:', s, { vol: 0.75, pan: -0.15, verb: 0.08 }), M('N:', down(s), { vol: 0.95, pan: -0.2, verb: 0.08 })];
  const str = (s, vol = 0.3) => M('V:', s, { vol, pan: 0.2, verb: 0.5 }, { low: 52 });
  const chugs = (a, b) => drv(`${arp(a, 8)} ${arp(b, 8)}`, { vol: 0.42 });   // short enough to be palm-muted
  const eighths = (a, b) => `${arp(a, 8)} ${arp(b, 8)}`;
  const kit = (hat, fill, crash) => [D(KK, 'X.....x.X....... X.....x.X.x.....', { vol: 0.95 }), D(SN, fill ? '....X.......X... ....X.......X.XX' : '....X.......X... ....X.......X...', { vol: 0.85, verb: 0.15 }),
    D(hat, 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.', { vol: 0.34, pan: 0.3 }), crash ? D(CR, 'X............... ................', { vol: 0.55 }) : []];
  const riff = (name, end, bEnd, crash, fill) => P(name, '4/4 two bars', kit(HO, fill, crash),
    drv(`E5:4 =E2:2 x:2 G5:4 =E2:2 A5:4 =E2:2 B5:4 ${end}`), bass(`E1:8 G1:6 A1:4 E1:2 B1:4 ${bEnd}`));
  const verse = (name, a, b, ba, bb, mel, fill) => P(name, '4/4 two bars', kit(HH, fill), chugs(a, b), bass(eighths(ba, bb)), cln(mel));
  const chorus = (name, [a, b], [ca, cb], [ba, bb], mel, fill, crash) => P(name, '4/4 two bars', kit(HO, fill, crash), drv(`${a}:6 x:2 x:4 x:4 ${b}:6 x:2 x:4 x:4`),
    strum(eighths(ca, cb)), str(`${ca}:16 ${cb}:16`), bass(eighths(ba, bb)), lead(mel, 0.88));
  const pats = [
    riff('Riff 1', 'C5:8', 'C2:8', true), riff('Riff 2', 'D5:4 B5:4', 'D2:4 B1:4', false, true),
    verse('Verse 1', 'E5', 'C5', 'E1', 'C2', '.:4 B4:2 B4:2 A4:2 G4:2 E4:4 .:4 G4:2 A4:2 G4:8'),
    verse('Verse 2', 'G5', 'D5', 'G1', 'D2', '.:4 B4:2 B4:2 D5:4 B4:4 A4:12 .:4'),
    verse('Verse 3', 'E5', 'C5', 'E1', 'C2', '.:4 E5:2 E5:2 D5:2 B4:2 G4:4 .:4 A4:2 B4:2 C5:4 B4:4'),
    verse('Verse 4', 'A5', 'D5', 'A1', 'D2', 'A4:4 C5:4 E5:4 C5:4 D5:12 .:4', true),
    P('Pre 1', '4/4 two bars', D(KK, 'X.......X....... X.......X.......', { vol: 0.9 }), D(SN, '........X....... ........X.......', { vol: 0.85, verb: 0.3 }), D(RD, 'x...x...x...x... x...x...x...x...', { vol: 0.4, pan: -0.3 }),
      drv('E5:16 D5:16'), bass('E1:12 E1:4 D2:12 D2:4'), str('Em:16 D:16'), lead('G4:6 A4:2 B4:8 A4:6 B4:2 D5:8')),
    P('Pre 2', '4/4 two bars', D(KK, 'X.......X....... X...X...X.X.X...', { vol: 0.9 }), D(SN, '........X....... ....X...X.X.XXXX', { vol: 0.85, verb: 0.2 }), D(RD, 'x...x...x...x... x...x...x.......', { vol: 0.4, pan: -0.3 }),
      drv('A5:16 B5:8 x:4 x:4'), bass(`A1:12 A1:4 ${arp('B1', 8)}`), str('Am:16 B:16', 0.4), lead('C5:6 D5:2 E5:8 F#5:8 D#5:4 F#5:4')),
    chorus('Chorus 1', ['C5', 'G5'], ['C', 'G'], ['C2', 'G1'], 'E5:2 E5:2 G5:8 E5:4 D5:12 B4:4', false, true),
    chorus('Chorus 2', ['D5', 'A5'], ['D', 'Am'], ['D2', 'A1'], 'D5:2 D5:2 F#5:8 D5:4 C5:12 A4:4', true),
    chorus('Chorus 3', ['C5', 'G5'], ['C', 'G'], ['C2', 'G1'], 'E5:2 E5:2 G5:4 A5:4 G5:4 B5:8 A5:4 G5:4', false, true),
    chorus('Chorus 4', ['B5', 'E5'], ['B7', 'Em'], ['B1', 'E1'], 'F#5:2 F#5:2 A5:4 F#5:4 D#5:4 E5:12 .:4', true),
    P('Quiet 1', '4/4 two bars', D(KK, 'X............... X...............', { vol: 0.6 }), D(SS, '........x....... ........x.......', { vol: 0.5 }), cln('E5:8 C5:4 D5:4 E5:8 G5:8'),
      strum('Am:16 C:16'), str('Am:16 C:16', 0.35), bass('A1:16 C2:16', 0.6)),
    P('Quiet 2', '4/4 two bars', D(KK, 'X............... X.........x.....', { vol: 0.6 }), D(SS, '........x....... ........x.......', { vol: 0.5 }), cln('D5:8 B4:4 C5:4 A4:16'),
      strum('G:16 D:16'), str('G:16 D:16', 0.35), bass('G1:16 D2:16', 0.6)),
    P('Quiet build', '4/4 two bars', D(KK, 'X...X...X...X... X...X...X.X.X.X.', { vol: 0.85 }), D(SN, '................ ....x...x.x.xXXX', { vol: 0.8, verb: 0.2 }), D(RD, 'x...x...x...x... x...x...x...x...', { vol: 0.4, pan: -0.3 }),
      drv('C5:16 B5:8 x:4 x:4'), bass(eighths('C2', 'B1')), str('C:16 B:16', 0.45), lead('E5:8 G5:8 F#5:8 B5:8')),
    P('End', '4/4', D(KK, 'X...............'), D(CR, 'X...............', { vol: 0.65, verb: 0.4 }), drv('E5:16'), strum('Em:16'), str('Em:16', 0.35), bass('E1:16'), lead('E5:2 E5:2 B4:12')),
  ];
  const V = ['Verse 1', 'Verse 2', 'Verse 3', 'Verse 4'], PRE = ['Pre 1', 'Pre 2'], CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], RF = ['Riff 1', 'Riff 2'];
  return song(160, pats, [
    ['Riff', RF, 2], ['Verse', V, 1], ['Pre-chorus', PRE, 1], ['Chorus', CH, 1], ['Riff', RF, 1], ['Verse', V, 1], ['Pre-chorus', PRE, 1], ['Chorus', CH, 1],
    ['Quiet', ['Quiet 1', 'Quiet 2', 'Quiet 1', 'Quiet build'], 1], ['Chorus', CH, 1], ['Last line', ['Chorus 3', 'Chorus 4'], 1], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// J-ROCK 1 · "Last Train Home" · D major, 180 bpm
// A fast anime-opening song: lead guitar hook, a half-time verse (A melody), a building pre-chorus
// (B melody), a chorus on the IV-V-iii-vi "royal road" chords, a guitar solo, and a last chorus
// a semitone higher. The sung tune is played by a synth lead.
function lastTrain() {
  const drv = (s, o = {}) => M('D:', s, { vol: 0.66, pan: 0.4, verb: 0.12, ...o }, { low: 40 });
  const drv2 = (s, o = {}) => M('D:', s, { vol: 0.55, pan: -0.4, verb: 0.12, ...o }, { low: 40 });
  const bass = (s, o = {}) => M('B:', s, { vol: 0.95, ...o });
  const lead = (s, o = {}) => M('R:', s, { vol: 0.62, pan: -0.15, verb: 0.3, ...o });
  const voice = (s, o = {}) => M('M:', s, { vol: 0.85, verb: 0.35, ...o });
  const str = (s, o = {}) => M('V:', s, { vol: 1, pan: 0.2, verb: 0.45, ...o });
  const pno = (s, o = {}) => M('K:', s, { vol: 0.55, pan: -0.2, verb: 0.25, ...o });
  const eights = (a, b) => [a, 'x', 'x', 'x', b, 'x', 'x', 'x'].map((t) => t + ':2').join(' ');
  const root8 = (a, b) => [a, a, a, a, b, b, b, b].map((t) => t + ':2').join(' ');
  const full = (crash) => [D(KK, 'X.x...x.X.x...x.', { vol: 1 }), D(SN, '....X.......X...', { vol: 0.9, verb: 0.15 }), D(HO, 'x.x.x.x.x.x.x.x.', { vol: 0.38, pan: 0.3 }),
    crash ? D(CR, 'X...............', { vol: 0.6 }) : []];
  const pats = [];
  const add = (p) => { pats.push(p); return p; };
  add(P('Intro 1', '4/4', full(true), drv(eights('G5', 'A5')), bass(root8('G1', 'A1')), lead('F#5:2 A5:2 B5:3 A5:1 F#5:2 E5:2 D5:4')));
  add(P('Intro 2', '4/4', full(false), drv(eights('F#5', 'B5')), bass(root8('F#1', 'B1')), lead('A5:2 C#6:2 E6:3 D6:1 C#6:2 A5:2 B5:4'),
    D(T1, '............xx..', { vol: 0.75, pan: L }), D(T3, '..............XX', { vol: 0.85, pan: Rt })));
  const half = [D(KK, 'X.....x...x.....', { vol: 0.95 }), D(SN, '........X.......', { vol: 0.85, verb: 0.2 }), D(HH, 'x.x.x.x.x.x.x.x.', { vol: 0.4, pan: 0.3 })];
  add(P('Verse 1', '4/4', half, drv(eights('D5', 'A5'), { vol: 0.42 }), bass(root8('D2', 'C#2')), voice('F#5:3 E5:1 D5:2 E5:2 F#5:4 E5:2 C#5:2'), pno('D:8 A/C#:8', { vol: 0.4 })));
  add(P('Verse 2', '4/4', half, drv(eights('B5', 'G5'), { vol: 0.42 }), bass(root8('B1', 'G1')), voice('D5:3 C#5:1 B4:2 C#5:2 D5:4 B4:2 A4:2'), pno('Bm:8 G:8', { vol: 0.4 })));
  add(P('Pre 1', '4/4', D(KK, 'X...X...X...X...', { vol: 0.95 }), D(SN, '....X.......X...', { vol: 0.85, verb: 0.15 }), D(HO, '..x...x...x...x.', { vol: 0.4, pan: 0.3 }),
    pno(eights('Em7', 'F#7'), { vol: 0.6 }), bass(root8('E2', 'F#2')), voice('G5:4 F#5:4 E5:4 A#5:4'), str('Em7:8 F#7:8')));
  add(P('Pre 2', '4/4', D(KK, 'X...X...X...X...', { vol: 0.95 }), D(SN, '....X...X.X.XXXX', { vol: 0.85, verb: 0.15 }), D(HO, '..x...x...x.....', { vol: 0.4, pan: 0.3 }),
    pno(eights('G', 'A'), { vol: 0.6 }), drv('G5:8 A5:8', { vol: 0.5 }), bass(root8('G2', 'A2')), voice('B5:4 A5:4 G5:2 F#5:2 E5:4'), str('G:8 A:8')));
  const chorus = (i, up) => {
    const o = { pitch: up ? 1 : 0 };
    const C = [['G5', 'A5', 'G', 'A', 'G1', 'A1', 'D6:3 C#6:3 B5:2 A5:4 B5:2 C#6:2'], ['F#5', 'B5', 'F#m', 'Bm', 'F#1', 'B1', 'A5:3 F#5:3 E5:2 F#5:8'],
      ['G5', 'A5', 'G', 'A', 'G1', 'A1', 'D6:3 C#6:3 B5:2 A5:2 B5:2 C#6:2 D6:2'], ['E5', 'A5', 'Em7', 'A7sus4:4 A7:4', 'E2', 'A1', 'E6:4 D6:4 C#6:4 D6:4']][i];
    return add(P(`Chorus ${i + 1}${up ? ' up' : ''}`, '4/4', full(i % 2 === 0), drv(eights(C[0], C[1]), o), drv2(`${C[0]}:8 ${C[1]}:8`, o),
      bass(root8(C[4], C[5]), o), voice(C[6], o), str(`${C[2]}:8 ${C[3].includes(':') ? C[3] : C[3] + ':8'}`, o)));
  };
  for (let i = 0; i < 4; i++) chorus(i, false);
  add(P('Solo', '4/4', full(true), drv(eights('G5', 'A5'), { vol: 0.5 }), bass(root8('G1', 'A1')), lead('B5:1 C#6:1 D6:1 E6:1 F#6:2 E6:1 D6:1 C#6:2 B5:2 A5:2 F#5:2', { vol: 0.75 })));
  for (let i = 0; i < 4; i++) chorus(i, true);
  add(P('End', '4/4', D(KK, 'X...............'), D(CR, 'X...............', { vol: 0.7, verb: 0.4 }), D(SN, 'X...............', { vol: 0.85, verb: 0.4 }),
    drv('D5:16', { pitch: 1 }), drv2('D5:16', { pitch: 1 }), bass('D2:16', { pitch: 1 }), str('D:16', { pitch: 1 }), voice('D6:16', { pitch: 1 })));
  const CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], UP = CH.map((c) => c + ' up');
  return song(180, pats, [
    ['Intro', ['Intro 1', 'Intro 2'], 2], ['Verse', ['Verse 1', 'Verse 2'], 2], ['Pre-chorus', ['Pre 1', 'Pre 2'], 1], ['Chorus', CH, 1],
    ['Verse', ['Verse 1', 'Verse 2'], 1], ['Pre-chorus', ['Pre 1', 'Pre 2'], 1], ['Chorus', CH, 1], ['Solo', ['Solo', 'Intro 2'], 2],
    ['Pre-chorus', ['Pre 1', 'Pre 2'], 1], ['Key change', UP, 2], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// J-ROCK 2 · "Summer Static" · A major / F# minor, 152 bpm
// City-pop chords (major sevenths, a falling IVmaj7-III7-vi run) with rock guitars: electric
// piano, funky sixteenth-note bass, clean guitar chops, brass hits, and a 7/8 bar before each chorus.
function summer() {
  const ep = (s, o = {}) => M('E:', s, { vol: 0.8, pan: -0.25, verb: 0.3, ...o }, { rootless: true, low: 52 });
  const chop = (s) => M('C:', s, { vol: 0.6, pan: 0.45, verb: 0.15 }, { low: 55 });
  const bass = (s) => M('B:', s, { vol: 0.95 });
  const voice = (s, o = {}) => M('M:', s, { vol: 0.8, verb: 0.35, ...o });
  const drv = (s, o = {}) => M('D:', s, { vol: 0.6, pan: 0.4, verb: 0.12, ...o }, { low: 40 });
  const brass = (s) => M('T:', s, { vol: 0.35, pan: -0.35, verb: 0.3 }, { low: 52 });
  const lead = (s) => M('R:', s, { vol: 0.65, pan: -0.15, verb: 0.3 });
  const funk = [D(KK, 'X..x..X...X..x..', { vol: 0.95 }), D(SN, '....X..x....X...', { vol: 0.85, verb: 0.15 }), D(HH, 'xxXxxxXxxxXxxxXx', { vol: 0.32, pan: 0.3 }), D(HO, '..............x.', { vol: 0.35, pan: 0.3 })];
  const rock = (c) => [D(KK, 'X.x...x.X.x...x.', { vol: 1 }), D(SN, '....X.......X...', { vol: 0.9, verb: 0.15 }), D(HO, 'x.x.x.x.x.x.x.x.', { vol: 0.36, pan: 0.3 }), c ? D(CR, 'X...............', { vol: 0.6 }) : []];
  const groove1 = ['Dmaj9:3 x:3 x:2 C#7#9:3 x:3 x:2', 'D2:2 D3:1 D2:1 A2:2 D2:2 C#2:2 C#3:1 C#2:1 G#2:2 C#2:2', '. . Dmaj7 . . . x . . . C#7 . . . x .'];
  const groove2 = ['F#m9:3 x:3 x:2 Em9:4 A13:4', 'F#2:2 F#3:1 F#2:1 C#3:2 F#2:2 E2:2 E3:2 A1:2 A2:2', '. . F#m7 . . . x . . . Em7 . . . A7 .'];
  const groove = (name, g, top) => P(name, '4/4', funk, ep(g[0]), bass(g[1]), chop(g[2]), top);
  const pats = [
    groove('Intro 1', groove1, brass('Dmaj7:3 x:3 .:10')),
    groove('Intro 2', groove2, [brass('.:10 Em7:3 A7:3'), lead('C#6:3 B5:3 A5:2 E5:8')]),
    groove('Verse 1', groove1, voice('A5:3 F#5:3 E5:2 C#5:2 E5:2 F#5:4')),
    groove('Verse 2', groove2, voice('A5:3 G#5:1 F#5:2 E5:2 C#5:4 B4:2 A4:2')),
    P('Turn', '7/8', D(KK, 'X..x ..X. X.X.X.', { vol: 1 }), D(SN, '.... X..x ..XXXX', { vol: 0.85 }), D(CR, 'X... .... ......', { vol: 0.5 }),
      ep('Bm9:8 E7sus4:3 E7:3'), bass('B1:2 B2:1 B1:1 F#2:2 B1:2 E2:3 E2:3'), brass('Bm7:4 .:4 E7:3 x:3'), voice('D6:4 C#6:2 B5:2 G#5:6')),
    P('Chorus 1', '4/4', rock(true), drv('D5:6 C#5:10'), ep('Dmaj9:8 C#7#9:8', { vol: 0.6 }), bass('D2:2 D2:2 D3:2 D2:2 C#2:2 C#2:2 C#3:2 C#2:2'), voice('F#5:2 A5:2 C#6:4 B5:2 A5:2 G#5:4'),
      brass('.:14 C#7:2')),
    P('Chorus 2', '4/4', rock(false), drv('F#5:6 E5:4 A5:6'), ep('F#m9:8 Em9:4 A13:4', { vol: 0.6 }), bass('F#2:2 F#2:2 F#3:2 F#2:2 E2:2 E2:2 A1:2 A2:2'), voice('A5:3 F#5:3 E5:2 F#5:8')),
    P('Chorus 3', '4/4', rock(true), drv('B5:6 C#5:10'), ep('Bm9:8 C#7#9:8', { vol: 0.6 }), bass('B1:2 B1:2 B2:2 B1:2 C#2:2 C#2:2 C#3:2 C#2:2'), voice('D6:2 C#6:2 B5:4 A5:2 B5:2 C#6:4'),
      brass('Bm7:3 x:3 .:2 C#7#9:3 x:3 .:2')),
    P('Chorus 4', '4/4', rock(false), D(T1, '............xx..', { vol: 0.75, pan: L }), D(T3, '..............XX', { vol: 0.85, pan: Rt }),
      drv('D5:4 E5:4 F#5:8'), ep('Dmaj9:4 E6:4 F#m9:8', { vol: 0.6 }), bass('D2:2 D3:2 E2:2 E3:2 F#2:2 F#2:2 F#3:2 E3:2'), voice('E6:4 D6:4 C#6:8')),
    P('Solo 1', '4/4', rock(true), drv('D5:6 C#5:10', { vol: 0.45 }), ep('Dmaj9:8 C#7#9:8', { vol: 0.5 }), bass('D2:2 D2:2 D3:2 D2:2 C#2:2 C#2:2 C#3:2 C#2:2'),
      lead('A5:1 B5:1 C#6:1 E6:1 F#6:4 E6:1 C#6:1 B5:2 G#5:2 E#5:2')),
    P('Solo 2', '4/4', rock(false), drv('F#5:6 E5:4 A5:6', { vol: 0.45 }), ep('F#m9:8 Em9:4 A13:4', { vol: 0.5 }), bass('F#2:2 F#2:2 F#3:2 F#2:2 E2:2 E2:2 A1:2 A2:2'),
      lead('C#6:2 B5:1 A5:1 F#5:2 E5:2 G5:2 A5:2 C#6:2 E6:2')),
    P('End', '4/4', D(KK, 'X...............'), D(CR, 'X...............', { vol: 0.7, verb: 0.4 }), ep('Dmaj9:16'), drv('D5:16'), bass('D2:16'), brass('Dmaj7:16'), voice('C#6:16')),
  ];
  return song(152, pats, [
    ['Intro', ['Intro 1', 'Intro 2'], 2], ['Verse', ['Verse 1', 'Verse 2'], 2], ['Turn', ['Turn'], 1], ['Chorus', ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], 1],
    ['Verse', ['Verse 1', 'Verse 2'], 1], ['Turn', ['Turn'], 1], ['Chorus', ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], 1], ['Solo', ['Solo 1', 'Solo 2'], 2],
    ['Turn', ['Turn'], 1], ['Chorus', ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'], 2], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// COMPLEX JAZZ 1 · "Seventeen Ways Home" · C minor, swing at 208 bpm
// A 16-bar tune that moves through several keys: ii-V-I chains, half-diminished and altered
// chords, tritone substitutes. Walking bass, piano with rootless voicings, ride-cymbal swing, sax
// on the tune; then a sax solo, a drum break, the tune again and an ending.
// 22 Dec 2026 (round 21, Sam: no pauses or held notes, a bit robotic): held notes at the ends of
// phrases, and one short breath ("/") every eight bars and in the solo. A first try with a gap every two bars was
// too much: it sounded like a player stopping to remember the next note.
function seventeen() {
  const walk = (s) => M('B:', s, { vol: 0.95 });
  const pno = (s) => M('K:', s, { vol: 0.7, pan: -0.25, verb: 0.2 }, { rootless: true, low: 50 });
  const sax = (s) => M('S:', s, { vol: 0.8, pan: 0.15, verb: 0.3 });
  const swing = (comp) => [D(RD, 'x..X.xx..X.x x..X.xx..X.x', { vol: 1, pan: 0.3 }), D(HP, '...x.....x.. ...x.....x..', { vol: 0.75 }),
    D(KK, 'x..x..x..x.. x..x..x..x..', { vol: 0.3 }), D(SN, comp, { vol: 0.6 })];
  const pats = [];
  const head = [
    ['Cm9 F13', 'C2:3 D2:3 Eb2:3 E2:3 F2:3 A2:3 C3:3 B2:3', '.:2 Cm9:4 x:6 .:5 F13:7', '/:3 G4:2 Bb4:1 D5:2 C5:1 Bb4:2 G4:1 A4:5 Eb5:1 D5:3 C5:3', '.....x...... .......x....'],
    ['Bbmaj9 Ebmaj7#11', 'Bb1:3 C2:3 D2:3 F2:3 Eb2:3 G2:3 Bb2:3 A2:3', 'Bbmaj9:5 x:7 .:2 Ebmaj7#11:10', 'D5:6 C5:2 Bb4:1 A4:3 G4:3 A4:2 Bb4:1 D5:6', '........x... .....x....x.'],
    ['Am7b5 D7alt', 'A1:3 C2:3 Eb2:3 G2:3 D2:3 Eb2:3 F#2:3 Ab2:3', 'Am7b5:5 x:7 D7alt:2 x:10', 'Eb5:5 C5:1 A4:3 G4:3 F#4:2 Bb4:1 Eb5:2 C5:1 Bb4:3 F#4:3', '.....x...... ..x.....x..x'],
    ['Gm9 Gb7#11', 'G1:3 Bb1:3 D2:3 F2:3 Gb2:3 Bb1:3 Db2:3 E2:3', 'Gm9:5 x:7 .:2 Gb7#11:10', 'G4:8 D5:1 F5:2 A5:1 Ab5:12', '........x..x .....x...xxX'],
    ['Fm9 Bb13', 'F1:3 G1:3 Ab1:3 A1:3 Bb1:3 D2:3 F2:3 E2:3', '.:2 Fm9:4 x:6 .:5 Bb13:7', '/:2 Bb4:1 C5:2 Eb5:1 G5:2 F5:1 Eb5:2 C5:1 D5:5 Ab5:1 G5:3 F5:3', '.....x...... .......x....'],
    ['Ebmaj9 Abmaj7#11', 'Eb2:3 F2:3 G2:3 Bb2:3 Ab2:3 C3:3 Eb3:3 D3:3', 'Ebmaj9:5 x:7 .:2 Abmaj7#11:10', 'G5:6 F5:2 Eb5:1 D5:3 C5:3 D5:2 Eb5:1 G5:6', '........x... .....x....x.'],
    ['Dm7b5 G7alt Cm9 F13', 'D2:3 F2:3 G2:3 B1:3 C2:3 Eb2:3 F2:3 A1:3', 'Dm7b5:5 G7alt:7 Cm9:5 F13:7', 'C5:2 Ab4:1 F4:3 B4:2 Ab4:1 Eb5:3 D5:3 Eb5:2 G5:1 A5:6', '..x..x...... .....x..x...'],
    ['Fm9 Bb13 Dm7b5 G7alt', 'F2:3 Ab2:3 Bb1:3 D2:3 D2:3 Ab1:3 G1:3 Db2:3', 'Fm9:5 Bb13:7 Dm7b5:5 G7alt:7', 'C5:2 Ab4:1 G4:2 F4:1 D5:3 Ab4:3 F4:2 Ab4:1 C5:2 Eb5:1 B4:6', '.....x...... ..x..x..xxXx'],
  ];
  head.forEach(([, b, k, s, c], i) => pats.push(P(`Tune ${i + 1}`, '4/4 swing two bars', swing(c), walk(b), pno(k), sax(s))));
  const solo = [
    'C5:2 D5:1 Eb5:2 F5:1 G5:2 Bb5:1 A5:3 G5:3 F5:2 Eb5:1 C5:2 A4:1 C5:3',
    'D5:2 C5:1 Bb4:2 A4:1 F4:2 A4:1 C5:3 D5:2 F5:1 G5:9',
    '/:2 G4:1 C5:2 Eb5:1 G5:2 Eb5:1 C5:2 A4:1 F#4:2 Bb4:1 Eb5:2 F5:1 F#5:3 Eb5:2 C5:1',
    'Bb4:2 D5:1 F5:2 A5:1 G5:3 F5:2 D5:1 E5:2 C5:1 Bb4:2 Ab4:1 F4:6',
  ];
  solo.forEach((s, i) => pats.push(P(`Sax solo ${i + 1}`, '4/4 swing two bars', swing('..x..x..x..x ..x..x.x.xxX'), walk(head[i][1]), pno(head[i][2]), sax(s))));
  pats.push(P('Drums 1', '4/4 swing two bars', D(SN, 'X.xx.xX.xx.x ..x..xX.x..x', { vol: 0.75 }), D(T1, '............ .xx.....x...', { vol: 0.7, pan: L }), D(T3, '...... ...... ......xx..xx', { vol: 0.8, pan: Rt }),
    D(KK, 'X.....X..... X.....X.....', { vol: 0.7 }), D(HP, '...x.....x.. ...x.....x..', { vol: 0.4 }), D(CR, 'X........... ............', { vol: 0.5 })));
  pats.push(P('Drums 2', '4/4 swing two bars', D(SN, '..xX.x..xX.x xx.xx.xx.xx.', { vol: 0.75 }), D(T2, 'x.....x..... ............', { vol: 0.7 }), D(T3, '..........X. ..........XX', { vol: 0.85, pan: Rt }),
    D(KK, 'X..x..X..x.. X.....X.....', { vol: 0.7 }), D(RB, '...x.....x.. ............', { vol: 0.45, pan: 0.3 }), D(CR, '............ X...........', { vol: 0.55 })));
  pats.push(P('Intro', '4/4 swing two bars', swing('.....x...... ..x.....x...'), walk('C2:3 G2:3 C2:3 G2:3 D2:3 Ab1:3 G1:3 B1:3'), pno('Cm9:5 x:7 Dm7b5:5 G7alt:7')));
  pats.push(P('End', '4/4 swing', D(KK, 'X...........', { vol: 0.8 }), D(CR, 'X...........', { vol: 0.6, verb: 0.3 }), D(SN, 'X......xxxxX', { vol: 0.6 }), D(RD, '.xx.xx.xx...', { vol: 0.4 }),
    walk('C2:12'), M('K:', 'Cm69:12', { vol: 0.75, verb: 0.3 }, { low: 48 }), sax('G5:12')));
  const T = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `Tune ${a + i}`);
  return song(208, pats, [
    ['Intro', ['Intro'], 2], ['Tune', T(1, 4), 1], ['Tune (B)', T(5, 8), 1], ['Sax solo', ['Sax solo 1', 'Sax solo 2', 'Sax solo 3', 'Sax solo 4'], 2],
    ['Drum break', ['Drums 1', 'Drums 2'], 1], ['Tune', T(1, 4), 1], ['Tune (B)', T(5, 8), 1], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// JAZZ · "Lydian Clockwork" · D minor, swing at 152 bpm, 4/4 throughout
// Third version, 22 Dec 2026 (round 21b). The first was in 5/4, 7/8 and 3/4 and hard to follow; the second was plain
// 4/4 and Sam found it too basic. This one stays in 4/4 but the interest is back inside the bar: the clock ticks in
// threes across the four beats, the first version's stacked-fourth chords and bass figure return, D minor slips up to
// E flat Lydian in the second bar, the middle section moves through A flat, G and F, and the piano takes a solo.
function lydian() {
  const notes = (s) => s.replace(/([A-G][#b]?\d)/g, '=$1');
  const pno = (s, o = {}) => M('K:', notes(s), { vol: 1.2, pan: 0.05, verb: 0.25, ...o });
  const gtr = (s, vol = 0.68) => M('N:', s, { vol, pan: -0.25, verb: 0.2 });
  const ep = (s, vol = 0.26) => M('E:', s, { vol, pan: 0.3, verb: 0.2 }, { rootless: true, low: 50 });
  const str = (s) => M('V:', s, { vol: 0.18, pan: 0.2, verb: 0.55 }, { low: 52 });
  const bass = (s) => M('B:', s, { vol: 0.62 });
  const Dq = '=E3+A3+D4+G4+B4', Eq = '=F3+Bb3+Eb4+A4+D5';   // stacked fourths, from the first version
  const FIG = 'D2:5 A2:1 C3:3 D3:3 Eb2:5 Bb2:1 D3:3 Eb3:3';   // its bass figure, squared up to four beats
  // rim clicks every three beats against the hi-hat on two and four: the clock across the bar
  const clock = [D(SS, 'X........X.. ......X.....', { vol: 0.5, pan: -0.2 }), D(HP, '...x.....x.. ...x.....x..', { vol: 0.65 }), D(RD, 'x..x.xx..x.x x..x.xx..x.x', { vol: 0.6, pan: 0.3 }), D(KK, 'x....x...... x....x......', { vol: 0.4 })];
  const swing = (comp, o = {}) => [D(RD, 'x..X.xx..X.x x..X.xx..X.x', { vol: 0.85, pan: 0.3 }), D(HP, '...x.....x.. ...x.....x..', { vol: 0.7 }), D(KK, o.kick || 'x..x..x..x.. x..x..x..x..', { vol: o.kick ? 0.5 : 0.28 }),
    D(SN, comp, { vol: 0.5 }), o.crash ? D(CR, 'X........... ............', { vol: 0.4 }) : []];
  const S = '4/4 swing two bars';
  const T1 = 'A4:3 F4:2 A4:3 F4:1 D5:3 C5:2 D5:1 A4:9', T2 = 'A4:3 F4:2 A4:3 F4:1 F5:3 Eb5:2 C5:1 F#4:2 Bb4:5 /:2';
  const W = { a: 'D2:3 F2:3 A2:3 C3:3 Eb2:3 G2:3 Bb2:3 A2:3', b: 'D2:3 F2:3 A2:3 Bb2:3 A2:3 Eb2:3 D2:3 F#2:3', c: 'G1:3 Bb1:3 D2:3 Db2:3 C2:3 E2:3 G2:3 Gb2:3' };
  const pats = [
    P('Clock', S, clock, pno('A5_:3 F5_:3 D5_:3 A5_:3 G5_:3 D5_:3 A5_:3 G5_:3', { vol: 0.7, verb: 0.4 }), ep(`${Dq}:9 x:3 ${Eq}:6 x:6`), bass(FIG)),
    P('Tune 1', S, clock, pno(T1), ep(`${Dq}:5 x:7 ${Eq}:5 x:7`), bass(FIG)),
    P('Tune 2', S, swing('.....x...... ..x.....x...'), pno(T2), ep(`${Dq}:5 x:7 Am7b5:5 D7alt:7`), bass(W.b)),
    P('Tune 3', S, swing('..x..x...... .....x....x.'), pno('Bb4:3 D5:2 F5:3 A5:4 G5:2 E5:1 D5:2 E5:7'), ep('.:2 Gm9:6 x:4 .:2 C13:6 x:4'), bass(W.c)),
    P('Tune 4 (open)', S, swing('.....x...... ..x..x..xxX.'), pno('.:2 C5:1 A4:2 C5:1 E5:3 D5:3 Bb4:2 G4:1 Bb4:2 C#5:4 /:3'), ep('Fmaj9:5 Bbmaj7#11:7 Em7b5:5 A7alt:7'), bass('F2:3 A2:3 Bb2:3 F2:3 E2:3 Bb1:3 A1:3 C#2:3')),
    P('Tune 4 (home)', S, swing('..x..x...... .....x..x..x'), pno('A5:3 G5:2 F5:1 E5:2 C#5:1 F5:3 D5:9 /:3'), ep(`Ebmaj7#11:5 A7alt:7 ${Dq}:5 x:7`), bass('Eb2:3 Bb2:3 A2:3 C#2:3 D2:3 A2:3 F2:3 E2:3')),
    // the tune with the band behind it: octaves on the piano, the guitar in harmony below, strings
    P('Full 1', S, swing('.....x...... ..x..x..x...', { crash: true }), pno(T1), pno(up12(T1), { vol: 0.6 }), gtr('F4:3 D4:2 F4:3 D4:1 A4:3 A4:2 Bb4:1 F4:9', 0.36), ep(`${Dq}:5 x:7 ${Eq}:5 x:7`), str('Dm:12 Ebmaj7:12'), bass(W.a)),
    P('Full 2', S, swing('..x..x...... .....x..x...'), pno(T2), pno(up12(T2), { vol: 0.6 }), gtr('F4:3 D4:2 F4:3 D4:1 A4:3 C5:2 A4:1 D4:2 F#4:5 /:2', 0.36), ep(`${Dq}:5 x:7 Am7b5:5 D7alt:7`), str('Dm:12 Am7b5:6 D7:6'), bass(W.b)),
    P('Middle 1', S, swing('.....x...... ..x.....x...'), gtr('F5:3 Db5:2 F5:1 Ab5:3 G5:3 Eb5:5 C5:1 Eb5:6'), ep('Bbm9:5 Eb13:7 Abmaj9:5 x:7'), str('Bbm:6 Eb7:6 Ab:12'), bass('Bb1:3 Db2:3 Eb2:3 G2:3 Ab2:3 G2:3 F2:3 Eb2:3')),
    P('Middle 2', S, swing('.....x...... .....x....x.'), gtr('E5:3 C5:2 E5:1 G5:3 F#5:3 D5:5 B4:1 D5:4 /:2'), ep('Am9:5 D13:7 Gmaj9:5 x:7'), str('Am:6 D7:6 G:12'), bass('A1:3 C2:3 D2:3 F#2:3 G2:3 F#2:3 E2:3 D2:3')),
    P('Middle 3', S, swing('..x..x...... ..x.....x...'), gtr('D5:2 Bb4:1 D5:2 F5:4 E5:3 C5:2 E5:1 G5:5 A5:4'), ep('Gm9:5 C13:7 Fmaj9:5 x:7'), str('Gm:6 C7:6 F:12'), bass('G1:3 Bb1:3 C2:3 E2:3 F2:3 A2:3 C3:3 D3:3')),
    P('Middle 4', S, swing('X....X...... ..x..x..xxXX', { kick: 'X....X...... ...........X' }), gtr('A5:3 G5:3 D5:3 F5:3 F5:2 Eb5:1 C#5:7 /:2'), ep('Ebmaj7#11:5 x:7 A7alt:5 x:7'), str('Ebmaj7:12 A7:12'), bass('Eb2:5 Eb2:1 Bb2:3 G2:3 A2:3 G2:3 E2:3 C#2:3')),
    P('Solo 1', S, swing('..x..x...... .....x..x..x', { crash: true }), pno('/:2 D5:1 E5:2 F5:1 A5:2 G5:1 F5:2 D5:1 Eb5:2 G5:1 Bb5:2 A5:4 G5:3'), ep(`.:2 ${Dq}:7 x:3 .:2 ${Eq}:10`), bass(W.a)),
    P('Solo 2', S, swing('.....x..x... ..x..x......'), pno('F5:3 D5:2 C5:1 A4:6 .:2 Eb5:1 C5:2 A4:1 F#4:2 Bb4:1 Eb5:3'), ep(`${Dq}:5 x:7 Am7b5:5 D7alt:7`), bass(W.b)),
    P('Solo 3', S, swing('..x..x..x... .....x..xxX.'), pno('D5:2 F5:1 A5:2 Bb5:1 C6:6 Bb5:2 A5:1 G5:2 E5:1 D5:6'), ep('.:2 Gm9:7 x:3 .:2 C13:10'), bass(W.c)),
    P('End', S, clock, D(CR, '............ X...........', { vol: 0.35, verb: 0.4 }), pno('A5:3 F5:3 D5:3 A5:3 E5:12'), ep(`${Eq}:12 ${Dq}:12`), gtr('.:12 D4:12', 0.4), str('Ebmaj7:12 Dm:12'), bass('Eb2:12 D2:12')),
  ];
  const A = ['Tune 1', 'Tune 2', 'Tune 3'], FULL = ['Full 1', 'Full 2', 'Tune 3'], OPEN = 'Tune 4 (open)', HOME = 'Tune 4 (home)', MID = ['Middle 1', 'Middle 2', 'Middle 3', 'Middle 4'];
  return song(152, pats, [
    ['Clock', ['Clock'], 2], ['Tune', [...A, OPEN], 1], ['Tune again', [...A, HOME], 1], ['Middle', MID, 1], ['Full tune', [...FULL, HOME], 1],
    ['Piano solo', ['Solo 1', 'Solo 2', 'Solo 3', OPEN], 1], ['Clock', ['Clock'], 1], ['Middle', MID, 1], ['Full tune', [...FULL, OPEN], 1], ['Last line', ['Tune 3', HOME], 1], ['End', ['End'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// A sax section from one written line: under each note of the lead, the next chord tones down
// (root, 3rd, 5th or 6th, 7th of the chord sounding at that step), close together, and the lead again
// an octave down: the four-saxes-in-close-harmony sound of a swing band. Returns four lines of tokens.
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOf = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
export function harmonise(lead, chords, { drop2 = false } = {}) {
  const notes = []; let k = 0;
  for (const raw of lead.trim().split(/\s+/)) {
    if (raw === '|') continue;
    const m = /^(.*?)(?::(\d+))?$/.exec(raw), d = +m[2] || 1;
    if (m[1] !== '.' && m[1] !== '-') notes.push({ k, d, m: noteMidi(m[1]) });
    k += d;
  }
  const chordAt = (step) => { let t = 0; for (const [sym, n] of chords) { if (step < t + n) return sym; t += n; } return chords[chords.length - 1][0]; };
  const pcsOf = (sym) => { const r = /^([A-G])(#|b)?(.*)$/.exec(sym), root = SEMI[r[1]] + (r[2] === '#' ? 1 : r[2] === 'b' ? -1 : 0);
    return intervals(r[3].split('/')[0]).filter((i) => i < 12).map((i) => (root + i) % 12); };
  const below = (pcs, top) => { for (let n = top - 2; n > top - 12; n--) if (pcs.includes(((n % 12) + 12) % 12)) return n; return top - 3; };
  const lines = [[], [], [], []];
  let at = 0;
  const pad = (line, n) => { if (n > 0) line.push(`.:${n}`); };
  for (const x of notes) {
    const pcs = pcsOf(chordAt(x.k)), v2 = below(pcs, x.m), v3 = below(pcs, v2), v4 = x.m - 12 >= 49 ? x.m - 12 : x.m;
    // drop 2: the second voice an octave down, so the chord spreads across the section
    const vs = drop2 ? [x.m, v3, v2 - 12, x.m - 12] : [x.m, v2, v3, v4];
    vs.map((m) => Math.max(44, m)).forEach((m, i) => { pad(lines[i], x.k - at); lines[i].push(`${nameOf(m)}:${x.d}`); });
    at = x.k + x.d;
  }
  lines.forEach((l) => pad(l, k - at));   // rest to the end of the pattern
  return lines.map((l) => l.join(' '));
}

// a sax section as tracks: each player's kind (S: alto, X: tenor), pan and level; drop2 spreads it
const PLAYERS = [[0.1, 0.85], [-0.3, 0.62], [0.35, 0.6], [-0.12, 0.55]];
// Sam's pick from the listening test (14 Dec 2026, clip C): two altos on top, two tenors under, spread
export let SECTION = { kinds: ['S:', 'S:', 'X:', 'X:'], drop2: true, shift: 0 };
export function setSection(x) { SECTION = { ...SECTION, ...x }; }   // for listening tests
export function saxSection(lead, chords, { kinds = ['S:', 'S:', 'S:', 'S:'], drop2 = false, shift = 0 } = {}) {
  return harmonise(lead, chords, { drop2 }).map((l, i) => M(kinds[i], l, { vol: PLAYERS[i][1], pan: PLAYERS[i][0], verb: 0.25, pitch: shift }));
}

// ---------------------------------------------------------------------------------------------
// BIG BAND · "Clocking In" · B-flat, swing at 220 bpm
// An original riff blues for a swing band: four saxes in close harmony on the tune, trumpets and
// trombones answering, walking bass, piano, a busy kit (rhythm guitar and two saxes taken out 22 Dec); a sax
// solo over held brass, the tune again and a big last chord. Made to test the studio pass.
function clockingIn() {
  // Sam (22 Dec): four saxes all on the tune together did not sound right, and the guitar strumming every beat
  // (a single chord clinking away) added nothing. Now the tune is the lead alto with one tenor under it
  // (the third voice of the four, quieter); the guitar is gone
  const saxes = (lead, chords) => saxSection(lead, chords, SECTION).filter((_, i) => i === 0 || i === 2).map((tr, i) => (i ? tr.map((t) => ({ ...t, vol: +(t.vol * 0.75).toFixed(3) })) : tr));
  const brass = (s, vol = 0.6) => M('T:', s, { vol, pan: 0.2, verb: 0.3 }, { rootless: true, low: 44 });
  const walk = (s) => M('B:', s, { vol: 0.95 });
  const pno = (s) => M('K:', s, { vol: 0.55, pan: -0.3, verb: 0.2 }, { rootless: true, low: 50 });
  const four = () => [];   // the rhythm guitar, taken out (see above)
  const kit = (comp, crash, fill) => [D(RD, 'x..X.xx..X.x x..X.xx..X.x', { vol: 1, pan: 0.3 }), D(HP, '...x.....x.. ...x.....x..', { vol: 0.75 }),
    D(KK, 'x..x..x..x.. x..x..x..x..', { vol: 0.32 }), D(SN, comp, { vol: 0.62 }), crash ? D(CR, 'X........... ............', { vol: 0.55 }) : [],
    fill ? [D(T1, '............ ......xx....', { vol: 0.7, pan: L }), D(T3, '............ ........xxX.', { vol: 0.8, pan: Rt }), D(KK, '............ ...........X', { vol: 0.9 })] : []];
  // the twelve bars as six two-bar pieces: chords (with how many steps each), walking bass, piano,
  // guitar, the tune, the brass answers, the solo and the brass behind it
  const C = [
    { ch: [['Bb7', 12], ['Eb7', 12]], walk: 'Bb1:3 D2:3 F2:3 E2:3 Eb2:3 G2:3 Bb1:3 A1:3', pno: 'Bb13:5 x:7 .:2 Eb9:10', gtr: ['Bb7', 'Eb7'],
      tune: '.:2 F4:1 Bb4:2 D5:1 F5:3 G5:2 F5:1 G5:3 F5:2 Eb5:1 Db5:3 .:3', hits: '.:20 Eb9:1 x:3',
      solo: 'F4:2 G4:1 Ab4:2 A4:1 Bb4:2 D5:1 F5:2 Ab5:1 G5:2 Eb5:1 Db5:2 Bb4:1 G4:2 Bb4:1 Db5:3', bg: 'Bb7:12 Eb9:12', comp: '.....x...... .......x....' },
    { ch: [['Bb7', 12], ['Fm7', 6], ['Bb7', 6]], walk: 'Bb1:3 C2:3 D2:3 F2:3 F2:3 Ab2:3 Bb2:3 D2:3', pno: 'Bb13:5 x:7 Fm9:5 Bb13:7', gtr: ['Bb7', 'Fm7'],
      tune: '.:2 F4:1 Bb4:2 D5:1 F5:3 G5:2 F5:1 Ab5:2 F5:1 Eb5:2 D5:1 C5:2 Bb4:1 Ab4:3', hits: '.:5 Bb7#9:1 .:18',
      solo: 'D5:3 .:2 F5:1 E5:2 F5:1 D5:3 C5:2 Ab4:1 F4:2 Eb4:1 D4:2 F4:1 Ab4:3', bg: 'Bb7:12 Fm9:6 Bb13:6', comp: '..x......x.. .....x....x.' },
    { ch: [['Eb7', 12], ['Edim7', 12]], walk: 'Eb2:3 G2:3 Bb2:3 Db3:3 E2:3 G2:3 Db2:3 E2:3', pno: '.:2 Eb9:10 Edim7:5 x:7', gtr: ['Eb7', 'Edim7'],
      tune: '.:2 Bb4:1 Eb5:2 G5:1 Bb5:3 Ab5:2 G5:1 Bb5:3 G5:2 E5:1 Db5:3 .:3', hits: '.:20 Edim7:1 x:3',
      solo: 'G4:2 Bb4:1 Db5:2 Eb5:1 F5:2 G5:1 Bb5:3 G5:2 E5:1 Db5:2 Bb4:1 G4:3 E4:3', bg: 'Eb9:12 Edim7:12', comp: '.....x...... ..x.....x...' },
    { ch: [['Bb7', 12], ['G7alt', 12]], walk: 'F2:3 D2:3 Bb1:3 D2:3 G1:3 B1:3 D2:3 Db2:3', pno: 'Bb13:5 x:7 G7alt:2 x:10', gtr: ['Bb7', 'G7'],
      tune: 'F5:3 D5:2 Bb4:1 F5:2 D5:1 Bb4:3 Ab5:2 F5:1 Eb5:2 B4:1 Ab4:3 .:3', hits: '.:20 G7alt:1 x:3',
      solo: 'F4:3 Bb4:2 D5:1 F5:2 D5:1 Bb4:3 Ab4:2 B4:1 Eb5:2 F5:1 Ab5:3 .:3', bg: 'Bb7:12 G7alt:12', comp: '........x... .....x..xxX.' },
    { ch: [['Cm7', 12], ['F7', 12]], walk: 'C2:3 D2:3 Eb2:3 E2:3 F2:3 A2:3 C3:3 B2:3', pno: '.:2 Cm9:10 F13:5 x:7', gtr: ['Cm7', 'F7'],
      tune: 'G4:2 C5:1 Eb5:2 G5:1 Bb5:3 A5:3 A5:3 F5:2 Eb5:1 C5:2 A4:1 F4:3', hits: '.:5 Cm9:1 .:12 F13:6',
      solo: 'G5:2 F5:1 Eb5:2 D5:1 C5:2 Bb4:1 A4:2 C5:1 Eb5:2 F5:1 A5:3 F5:2 Eb5:1 C5:3', bg: 'Cm9:12 F13:12', comp: '..x..x...... .......x....' },
    { ch: [['Bb7', 6], ['G7', 6], ['Cm7', 6], ['F7', 6]], walk: 'Bb2:3 Ab2:3 G2:3 B1:3 C2:3 Eb2:3 F2:3 A1:3', pno: 'Bb13:3 G7alt:9 Cm9:3 F13:9', gtr: ['Bb7', 'Cm7'],
      tune: 'Bb4:2 D5:1 F5:3 F5:2 D5:1 B4:3 C5:3 Eb5:2 G5:1 A5:2 F5:1 Eb5:3', hits: '.:6 G7alt:1 .:11 F7#9:1 x:2 x:3',
      solo: 'D5:2 F5:1 Bb5:3 B4:2 D5:1 F5:3 Eb5:2 G5:1 C5:3 A4:2 C5:1 Eb5:3', bg: 'Bb7:6 G7alt:6 Cm9:6 F13:6', comp: '..x..x..xX.x xx.x.xx.x.xX' },
  ];
  const pats = [];
  C.forEach((c, i) => pats.push(P(`Tune ${i + 1}`, '4/4 swing two bars', kit(c.comp, i === 0, i === 5), walk(c.walk), pno(c.pno), four(...c.gtr), saxes(c.tune, c.ch), brass(c.hits, 0.7))));
  C.forEach((c, i) => pats.push(P(`Solo ${i + 1}`, '4/4 swing two bars', kit(c.comp, i === 0, i === 5), walk(c.walk), pno(c.pno), four(...c.gtr),
    M('X:', c.solo, { vol: 1.25, pan: 0, verb: 0.3, pitch: -12 }), brass(c.bg, 0.3))));   // a tenor solo, an octave down
  pats.push(P('Intro 1', '4/4 swing two bars', D(KK, 'X....x...... ............', { vol: 0.9 }), D(CR, 'X....x...... ............', { vol: 0.6 }),
    D(SN, '............ x.xx.xX.xx.X', { vol: 0.75 }), D(T2, '............ ......x.x...', { vol: 0.7 }), D(T3, '............ .........xx.', { vol: 0.8, pan: Rt }),
    brass('Bb13:5 x:19', 0.8), walk('Bb1:5 Bb1:19'), pno('Bb13:5 x:19'), saxes('F5:5 F5:7 .:12', [['Bb7', 24]])));
  pats.push(P('Intro 2', '4/4 swing two bars', kit('.....x...... ..x..x..xxXx', false, false), walk('Bb1:3 D2:3 F2:3 A2:3 G2:3 F2:3 Eb2:3 A1:3'), pno('Bb13:5 x:7 F13:5 x:7'), four('Bb7', 'F7'),
    saxes('Bb4:3 C5:2 D5:1 F5:2 G5:1 Ab5:3 G5:2 F5:1 D5:2 Bb4:1 A4:3 F4:3', [['Bb7', 12], ['F7', 12]])));
  pats.push(P('Last chord', '4/4 swing', D(KK, 'X...........', { vol: 0.9 }), D(CR, 'X...........', { vol: 0.7, verb: 0.4 }), D(SN, 'X..xxxxxxxxX', { vol: 0.55 }), D(T3, '...........X', { vol: 0.9 }),
    walk('Bb1:12'), pno('Bb69:12'), M('T:', 'Bb69:12', { vol: 0.8, pan: 0.2, verb: 0.4 }, { low: 44 }), saxes('D5:12', [['Bb69', 12]])));
  const T = (w) => [1, 2, 3, 4, 5, 6].map((i) => `${w} ${i}`);
  return song(220, pats, [
    ['Intro', ['Intro 1', 'Intro 2'], 1], ['Tune', T('Tune'), 2], ['Sax solo', T('Solo'), 1], ['Tune', T('Tune'), 1], ['End', ['Last chord'], 1],
  ]);
}

// ---------------------------------------------------------------------------------------------
// The second set (15 Dec 2026). Sam heard too much repetition in the first set: most sections were
// one bar played four or eight times over. These are easier on the ear (no odd meters, no busy
// jazz chords) and are written in two-bar patterns, so a section of eight bars has four different
// phrases (a question, an answer, a variation, an ending) rather than one bar on a loop. Each song
// has its own key, speed, feel and lead instrument.
const arp = (ch, n, d = 2) => [`${ch}:${d}`, ...Array(n - 1).fill(`x:${d}`)].join(' ');   // n notes of a chord, each d steps
const up12 = (s) => s.replace(/([A-G][#b]?)(-?\d)/g, (_, n, o) => n + (+o + 1));            // a line an octave higher

// POP ROCK · "Paper Boats" · G major, 116 bpm
// An indie guitar song: a clean guitar hook, a quiet verse with picked guitar and side-stick, a
// pre-chorus that climbs, a big chorus (drive guitars, strings, crash) on C-G-D-Em, a half-time
// bridge in E minor, a short guitar solo, the last chorus and the hook to finish.
function paperBoats() {
  // no synth lead (Sam: it sounds like old Guitar Pro): the tune is on piano in the verse, and on lead
  // guitar doubled softly by strings an octave up in the chorus
  const notes = (s) => s.replace(/([A-G][#b]?\d)/g, '=$1');
  const keys = (s) => M('K:', notes(s), { vol: 0.78, pan: 0.05, verb: 0.35 });
  const tuneG = (s) => [M('R:', s, { vol: 0.72, pan: -0.1, verb: 0.3 }), M('V:', notes(s), { vol: 0.26, pan: 0.2, verb: 0.5 })];
  const hook = (s) => M('N:', s, { vol: 0.72, pan: 0.3, verb: 0.35 });
  const pick = (s) => M('g:', s, { vol: 0.6, pan: -0.3, verb: 0.3 }, { low: 50 });
  const strum = (s, o = {}) => M('G:', s, { vol: 0.5, pan: -0.4, verb: 0.15, ...o }, { low: 47 });
  const drv = (s, o = {}) => M('D:', s, { vol: 0.62, pan: 0.4, verb: 0.12, ...o }, { low: 40 });
  const bass = (s) => M('B:', s, { vol: 0.92 });
  const pno = (s, o = {}) => M('K:', s, { vol: 0.5, pan: -0.15, verb: 0.3, ...o }, { low: 52 });
  const str = (s, o = {}) => M('V:', s, { vol: 0.5, pan: 0.2, verb: 0.5, ...o }, { low: 52 });
  const lead = (s) => M('R:', s, { vol: 0.7, pan: -0.15, verb: 0.3 });
  const verseKit = (end) => [D(KK, 'X.....x...x..... X.....x.......x.', { vol: 0.75 }), D(SS, '....x.......x... ....x.......x...', { vol: 0.6 }),
    D(HH, 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.', { vol: 0.32, pan: 0.3 }), end ? D(T2, '................ ............x.x.', { vol: 0.6 }) : []];
  const preKit = (build) => [D(KK, 'X...X...X...X... X...X...X...X...', { vol: 0.85 }), D(SN, build ? '....X.......X... ....X...X.X.XXXX' : '....X.......X... ....X.......X...', { vol: 0.8, verb: 0.15 }),
    D(HO, '..x...x...x...x. ..x...x...x...x.', { vol: 0.35, pan: 0.3 })];
  const big = (crash, fill) => [D(KK, 'X.x...x.X.....x. X.x...x.X.......', { vol: 1 }), D(SN, fill ? '....X.......X... ....X.......X.XX' : '....X.......X... ....X.......X...', { vol: 0.9, verb: 0.15 }),
    D(HO, 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x...', { vol: 0.36, pan: 0.3 }), crash ? D(CR, 'X............... ................', { vol: 0.6 }) : []];
  const halfKit = (build) => [D(KK, 'X............... X.........x.....', { vol: 0.85 }), D(SN, build ? '........X....... ........X...x.xx' : '........X....... ........X.......', { vol: 0.8, verb: 0.35 }),
    D(RD, 'x...x...x...x... x...x...x...x...', { vol: 0.4, pan: -0.3 })];
  // the chorus: two chords a pattern, bass in eighths, drive guitar ringing on the beat, strummed guitar
  const chorus = (name, [da, db], [ra, rb], [ba, bb], mel, crash, fill) => P(name, '4/4 two bars', big(crash, fill), tuneG(mel),
    drv(`${da}:4 x:4 x:4 x:4 ${db}:4 x:4 x:4 x:2 x:2`), strum(`${arp(ra, 8)} ${arp(rb, 8)}`), str(`${ra}:16 ${rb}:16`, { vol: 0.4 }), bass(`${arp(ba, 8)} ${arp(bb, 8)}`));
  const pats = [
    P('Intro', '4/4 two bars', D(KK, 'X.......X....... X.......X.....x.', { vol: 0.8 }), D(SN, '....x.......x... ....x.......x...', { vol: 0.65 }), D(HH, 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.', { vol: 0.32 }),
      hook('D5:2 B4:2 G4:2 B4:2 A4:3 F#4:3 D5:2 B4:2 G4:2 E4:2 G4:2 E5:6 D5:2'), strum(`${arp('G', 4)} ${arp('D', 4)} ${arp('Em', 4)} ${arp('C', 4)}`), bass('G1:8 D2:8 E2:8 C2:8')),
    P('Verse 1', '4/4 two bars', verseKit(false), keys('.:2 B4:2 B4:2 A4:2 G4:2 A4:2 B4:4 .:2 C5:2 B4:2 A4:2 G4:4 E4:4'), pick(`${arp('G', 8)} ${arp('Cadd9', 8)}`), bass('G1:6 G1:2 .:8 C2:6 C2:2 .:8')),
    P('Verse 2', '4/4 two bars', verseKit(false), keys('.:2 B4:2 B4:2 D5:2 D5:2 B4:2 A4:4 .:2 G4:2 A4:2 B4:2 A4:6 .:2'), pick(`${arp('G', 8)} ${arp('Cadd9', 8)}`), bass('G1:6 G1:2 .:8 C2:6 C2:2 B1:4 A1:4')),
    P('Verse 3', '4/4 two bars', verseKit(false), keys('.:2 E5:2 E5:2 D5:2 B4:3 A4:1 G4:4 .:2 F#4:2 G4:2 A4:2 D4:6 .:2'), pick(`${arp('Em', 8)} ${arp('D', 8)}`), bass('E2:6 E2:2 .:8 D2:6 D2:2 .:8')),
    P('Verse 4', '4/4 two bars', verseKit(true), keys('.:2 E4:2 G4:2 A4:2 B4:2 C5:2 B4:2 A4:2 A4:8 .:8'), pick(`${arp('C', 8)} ${arp('D', 8)}`), bass('C2:6 C2:2 .:8 D2:6 D2:2 D2:4 F#2:4')),
    P('Pre 1', '4/4 two bars', preKit(false), keys('A4:4 C5:4 E5:4 D5:2 C5:2 C5:6 B4:2 G4:8'), pno(`${arp('Am7', 8)} ${arp('C', 8)}`), bass(`${arp('A1', 8)} ${arp('C2', 8)}`),
      str('Am:16 C:16', { vol: 0.3 })),
    P('Pre 2', '4/4 two bars', preKit(true), keys('B4:4 D5:4 G5:4 F#5:2 E5:2 D5:4 E5:4 F#5:8'), pno(`${arp('Em', 8)} ${arp('Dsus4', 4)} ${arp('D', 4)}`), bass(`${arp('E2', 8)} ${arp('D2', 8)}`),
      str('Em:16 Dsus4:8 D:8', { vol: 0.4 })),
    chorus('Chorus 1', ['C5', 'G5'], ['Cadd9', 'G'], ['C2', 'G1'], 'G5:6 E5:2 E5:4 D5:4 D5:6 B4:2 B4:4 G4:4', true),
    chorus('Chorus 2', ['D5', 'E5'], ['D', 'Em'], ['D2', 'E2'], 'A4:2 B4:2 D5:4 F#5:4 E5:4 E5:12 .:4'),
    chorus('Chorus 3', ['C5', 'G5'], ['Cadd9', 'G'], ['C2', 'G1'], 'G5:6 E5:2 E5:4 D5:4 D5:4 G5:4 A5:4 B5:4', true),
    chorus('Chorus 4', ['D5', 'G5'], ['D', 'G'], ['D2', 'G1'], 'A5:6 G5:2 F#5:4 E5:2 D5:2 G5:12 .:4', false, true),
    P('Bridge 1', '4/4 two bars', halfKit(false), keys('E5:8 D5:4 C5:4 B4:8 A4:4 F#4:4'), pno('Em:8 C:8 G:8 D/F#:8'), str('Em:8 C:8 G:8 D/F#:8', { vol: 0.45 }),
      bass('E2:8 C2:8 G1:8 F#1:8')),
    P('Bridge 2', '4/4 two bars', halfKit(true), keys('F#5:4 D5:4 B4:8 C5:4 E5:4 F#5:8'), pno('Bm:16 C:8 D:8'), str('Bm:16 C:8 D:8', { vol: 0.5 }), bass('B1:16 C2:8 D2:8'),
      drv('.:16 .:8 D5:4 x:2 x:2', { vol: 0.5 })),
    P('Solo 1', '4/4 two bars', big(true), lead('G4:2 A4:2 B4:2 D5:6 E5:2 D5:2 B4:2 D5:2 B4:2 A4:2 G4:6 E4:2'), drv('C5:4 x:4 x:4 x:4 G5:4 x:4 x:4 x:4', { vol: 0.5 }),
      strum(`${arp('Cadd9', 8)} ${arp('G', 8)}`), bass(`${arp('C2', 8)} ${arp('G1', 8)}`)),
    P('Solo 2', '4/4 two bars', big(false, true), lead('F#4:2 A4:2 D5:2 F#5:6 E5:2 D5:2 B4:2 G4:4 B4:2 E5:6 D5:2'), drv('D5:4 x:4 x:4 x:4 E5:4 x:4 x:4 x:2 x:2', { vol: 0.5 }),
      strum(`${arp('D', 8)} ${arp('Em', 8)}`), bass(`${arp('D2', 8)} ${arp('E2', 8)}`)),
    P('End', '4/4', D(KK, 'X...............'), D(CR, 'X...............', { vol: 0.7, verb: 0.4 }), hook('G4:16'), strum('G:16'), drv('G5:16'), str('G:16', { vol: 0.5 }), bass('G1:16')),
  ];
  const CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'];
  return song(116, pats, [
    ['Intro', ['Intro'], 2], ['Verse', ['Verse 1', 'Verse 2', 'Verse 3', 'Verse 4'], 1], ['Pre-chorus', ['Pre 1', 'Pre 2'], 1], ['Chorus', CH, 1], ['Hook', ['Intro'], 1],
    ['Verse', ['Verse 2', 'Verse 3', 'Verse 4'], 1], ['Pre-chorus', ['Pre 1', 'Pre 2'], 1], ['Chorus', CH, 1], ['Bridge', ['Bridge 1', 'Bridge 2'], 1],
    ['Solo', ['Solo 1', 'Solo 2'], 1], ['Pre-chorus', ['Pre 1', 'Pre 2'], 1], ['Chorus', CH, 1], ['Outro', ['Intro'], 1], ['End', ['End'], 1],
  ]);
}

// SOUL · "Sunday Kitchen" · F major, 100 bpm, a little swing
// A warm soul groove: alto sax sings the tune, organ underneath, electric piano and clean guitar
// chops on the off-beats, a finger bass that moves, a brass section answering in the chorus, a
// tambourine on two and four. A breakdown to bass and drums, a sax solo, the chorus twice to end.
function sundayKitchen() {
  const sax = (s, o = {}) => M('S:', s, { vol: 0.85, pan: 0.1, verb: 0.3, ...o });
  const org = (s, o = {}) => M('O:', s, { vol: 0.35, pan: -0.25, verb: 0.3, ...o }, { low: 50 });
  const ep = (s) => M('E:', s, { vol: 0.55, pan: -0.1, verb: 0.25 }, { rootless: true, low: 52 });
  const chop = (s) => M('C:', s, { vol: 0.62, pan: 0.45, verb: 0.15 }, { low: 55 });
  const bass = (s) => M('B:', s, { vol: 0.95 });
  const brass = (s, vol = 0.3) => M('T:', s, { vol, pan: 0.25, verb: 0.35 }, { low: 53 });   // short answers only, plain triads
  // a soul rhythm guitar (Sam heard the odd strum and wanted more): on the beat, ghosted up-strums between
  const rhy = (a, b) => M('G:', [a, b].map((c) => `${c}:3 x_:1 .:2 x:2 x_:2 x:2 .:2 x_:2`).join(' '), { vol: 0.5, pan: -0.45, verb: 0.15 }, { low: 52 });
  // chops on the "and" of two and four; the electric piano pushes the next chord a sixteenth early
  const chops = (a, b) => `.:4 ${a}:2 .:6 ${a}:2 .:2 .:4 ${b}:2 .:6 ${b}:2 .:2`;
  const groove = (open, fill) => [D(KK, 'X.....x...X..... X.....x..x.X....', { vol: 0.9 }), D(SN, fill ? '....X.......X... ....X..x.x..XxXX' : '....X.......X... ....X.......X..x', { vol: 0.85, verb: 0.12 }),
    D(HH, 'x.xxx.x.x.xxx.x. x.xxx.x.x.xxx.x.', { vol: 0.3, pan: 0.3 }), open ? D(HO, '..............x. ..............x.', { vol: 0.35, pan: 0.3 }) : [],
    open ? D(TB, '....x.......x... ....x.......x...', { vol: 0.45, pan: -0.4 }) : []];
  const verse = (name, a, b, bl, mel, fill) => P(name, '4/4 two bars', groove(false, fill), sax(mel), org(`${a}:16 ${b}:16`), chop(chops(a, b)), rhy(a, b), bass(bl));
  const chorus = (name, a, b, bl, mel, horns, crash) => P(name, '4/4 two bars', groove(true), crash ? D(CR, 'X............... ................', { vol: 0.5 }) : [], sax(mel),
    org(`${a}:16 ${b}:16`, { vol: 0.5 }), ep(`${a}:6 x:10 ${b}:6 x:10`), chop(chops(a, b)), rhy(a, b), bass(bl), horns ? brass(horns) : []);
  const pats = [
    P('Intro', '4/4 two bars', D(KK, 'X.....x...X..... X.....x..x......', { vol: 0.9 }), D(SN, '....X.......X... ....X.......XxXX', { vol: 0.8 }), D(HH, 'x.xxx.x.x.xxx.x. x.xxx.x.x.xxx...', { vol: 0.3 }),
      brass('F:3 x:3 .:4 x:2 .:4 Bb:3 x:3 .:2 Bb:2 .:6', 0.4), org('Fmaj7:16 Bb9:16'), bass('F1:6 F2:2 .:2 C2:2 Eb2:2 E2:2 Bb1:6 Bb2:2 .:2 C2:2 D2:2 E2:2')),
    verse('Verse 1', 'Fmaj7', 'Bb9', 'F1:6 F2:2 .:2 C2:2 A1:2 C2:2 Bb1:6 Bb2:2 .:2 F2:2 G2:2 A2:2', '.:4 C5:2 A4:2 C5:2 D5:2 C5:4 .:2 F5:2 D5:2 C5:2 A4:6 .:2'),
    verse('Verse 2', 'Fmaj7', 'Bb9', 'F1:6 F2:2 .:2 C2:2 A1:2 C2:2 Bb1:6 Bb2:2 .:2 Bb1:2 B1:2 C2:2', '.:4 C5:2 A4:2 G4:2 F4:2 G4:4 A4:3 C5:3 Bb4:2 A4:2 G4:6'),
    verse('Verse 3', 'Am7', 'Dm7', 'A1:6 A2:2 .:2 E2:2 G2:2 A2:2 D2:6 D3:2 .:2 A2:2 C3:2 D3:2', '.:2 E5:2 E5:2 C5:2 E5:2 G5:4 E5:2 D5:4 C5:2 A4:2 F4:8'),
    verse('Verse 4', 'Gm7', 'C7sus4', 'G1:6 G2:2 .:2 D2:2 F2:2 G2:2 C2:6 C3:2 .:2 C2:2 D2:2 E2:2', '.:2 Bb4:2 D5:2 F5:2 E5:4 D5:4 C5:4 Bb4:2 G4:2 E4:8', true),
    chorus('Chorus 1', 'Bbmaj7', 'C', 'Bb1:4 Bb2:2 Bb1:2 .:2 F2:2 A2:2 Bb2:2 C2:4 C3:2 C2:2 .:2 G2:2 Bb2:2 C3:2', 'F5:6 F5:2 D5:4 F5:4 G5:6 E5:2 C5:8', '.:28 C:2 x:2', true),
    chorus('Chorus 2', 'Am7', 'Dm7', 'A1:4 A2:2 A1:2 .:2 E2:2 G2:2 A2:2 D2:4 D3:2 D2:2 .:2 A2:2 C3:2 D3:2', 'E5:4 G5:4 A5:4 G5:2 E5:2 F5:6 D5:2 A4:8', '.:24 Dm:2 .:2 x:2 x:2'),
    chorus('Chorus 3', 'Gm7', 'C7', 'G1:4 G2:2 G1:2 .:2 D2:2 F2:2 G2:2 C2:4 C3:2 C2:2 .:2 G2:2 Bb2:2 C3:2', 'D5:4 F5:4 Bb5:4 A5:2 G5:2 G5:4 F5:2 E5:2 C5:8', '.:24 C:3 x:3 .:2'),
    chorus('Chorus 4', 'F', 'F7', 'F1:4 F2:2 F1:2 .:2 C2:2 D2:2 F2:2 F1:4 F2:2 Eb2:2 .:2 C2:2 A1:2 C2:2', 'F5:6 A4:2 C5:4 F5:4 Eb5:6 D5:2 C5:8', 'F:3 x:3 .:10 F:3 x:3 .:2 x:2 x:2 .:4'),
    P('Bridge 1', '4/4 two bars', groove(true), sax('A4:8 C5:4 D5:4 E5:8 C5:8', { vol: 0.75 }), rhy('Dm7', 'Am7'), org('Dm7:16 Am7:16', { vol: 0.55 }),
      ep('Dm7:6 x:10 Am7:6 x:10'), bass('D2:6 D2:2 .:4 A1:4 A1:6 A1:2 .:4 E2:4')),
    P('Bridge 2', '4/4 two bars', groove(true, true), sax('D5:8 F5:4 G5:4 E5:4 F5:4 G5:8', { vol: 0.8 }), rhy('Bbmaj7', 'C7'), org('Bbmaj7:16 C7sus4:8 C7:8', { vol: 0.55 }),
      ep('Bbmaj7:6 x:10 C7sus4:6 C7:10'), bass('Bb1:6 Bb1:2 .:4 F2:4 C2:6 C2:2 C2:2 D2:2 E2:4')),
    P('Breakdown', '4/4 two bars', D(KK, 'X.....x...X..... X.....x..x.X....', { vol: 0.9 }), D(SN, '....X.......X... ....X.......X...', { vol: 0.75 }), D(HH, 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.', { vol: 0.28 }),
      bass('F1:6 F2:2 .:2 C2:2 A1:2 C2:2 Bb1:6 Bb2:2 .:2 F2:2 G2:2 A2:2'), chop(chops('Fmaj7', 'Bb9'))),
    P('Sax solo 1', '4/4 two bars', groove(true), sax('C5:2 D5:2 F5:4 G5:2 A5:2 G5:2 F5:2 D5:2 F5:2 D5:2 C5:2 A4:4 G4:4', { vol: 0.9 }), org('Fmaj7:16 Bb9:16', { vol: 0.5 }),
      chop(chops('Fmaj7', 'Bb9')), rhy('Fmaj7', 'Bb9'), bass('F1:6 F2:2 .:2 C2:2 A1:2 C2:2 Bb1:6 Bb2:2 .:2 F2:2 G2:2 A2:2')),
    P('Sax solo 2', '4/4 two bars', groove(true, true), sax('A5:4 G5:2 E5:2 G5:4 E5:2 C5:2 D5:6 F5:2 A5:4 C6:4', { vol: 0.9 }), org('Am7:16 Dm7:16', { vol: 0.5 }),
      chop(chops('Am7', 'Dm7')), bass('A1:6 A2:2 .:2 E2:2 G2:2 A2:2 D2:6 D3:2 .:2 A2:2 C3:2 D3:2'), rhy('Am7', 'Dm7')),
    P('End', '4/4', D(KK, 'X...............'), D(CR, 'X...............', { vol: 0.65, verb: 0.4 }), sax('F5:16'), org('Fmaj9:16'), ep('Fmaj9:16'), M('G:', 'Fmaj7:16', { vol: 0.5, pan: -0.45, verb: 0.3 }, { low: 52 }), bass('F1:16')),
  ];
  const V = ['Verse 1', 'Verse 2', 'Verse 3', 'Verse 4'], CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'];
  return song(100, pats, [
    ['Intro', ['Intro'], 2], ['Verse', V, 1], ['Chorus', CH, 1], ['Verse', V, 1], ['Chorus', CH, 1], ['Bridge', ['Bridge 1', 'Bridge 2'], 1],
    ['Breakdown', ['Breakdown'], 1], ['Sax solo', ['Sax solo 1', 'Sax solo 2'], 1], ['Chorus', CH, 2], ['End', ['End'], 1],
  ], 18);
}

// BOSSA NOVA · "Harbour Lights" · C major, 128 bpm
// A gentle bossa: the tune on a clean guitar, a second guitar playing the bossa rhythm (it reaches
// for the next chord half a beat early), bass on the root and fifth, a rim click on the clave,
// brushes of hi-hat, strings under the bridge and an electric piano solo.
function harbourLights() {
  const tune = (s) => M('N:', s, { vol: 0.75, pan: 0.15, verb: 0.35 });
  const gtr = (s) => M('G:', s, { vol: 0.42, pan: -0.35, verb: 0.2 }, { low: 48 });
  const bass = (s) => M('B:', s, { vol: 0.85 });
  const ep = (s, o = {}) => M('E:', s, { vol: 0.6, pan: 0.3, verb: 0.3, ...o }, { low: 52 });
  const str = (s) => M('V:', s, { vol: 0.32, pan: 0.25, verb: 0.55 }, { low: 52 });
  // the bossa rhythm over two bars; the hit at the end of the first bar is already the second chord
  const comp = (a, b) => `${a}_:4 ${a}:6 ${a}_:4 ${b}:4 ${b}_:6 ${b}:4 ${b}_:4`;
  const comp4 = (a, b, c, d) => `${a}_:4 ${a}:4 ${b}_:4 ${b}:4 ${c}_:4 ${c}:4 ${d}_:4 ${d}:4`;
  const kit = (open) => [D(KK, 'x..xx..xx..xx..x x..xx..xx..xx..x', { vol: 0.55 }), D(SS, 'x.....x.....x... ....x.....x.....', { vol: 0.55, pan: -0.2 }),
    D(HH, open ? 'xxxxxxxxxxxxxxxx xxxxxxxxxxxxxxxx' : 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.', { vol: open ? 0.2 : 0.24, pan: 0.3 })];
  const A = (name, a, b, ba, bb, mel, o = {}) => P(name, '4/4 two bars', kit(o.open), tune(mel), gtr(o.four ? comp4(...o.four) : comp(a, b)), bass(o.bass || `${ba}:6 ${o.fifths[0]}:2 ${o.fifths[0]}:8 ${bb}:6 ${o.fifths[1]}:2 ${o.fifths[1]}:8`),
    o.pad ? str(o.pad) : []);
  const pats = [
    P('Intro', '4/4 two bars', kit(false), gtr(comp('Cmaj7', 'Fmaj7')), bass('C2:6 G2:2 G2:8 F1:6 C2:2 C2:8'), ep('Cmaj9:16 Fmaj7:16', { vol: 0.35 })),
    A('A 1', 'Cmaj7', 'A7', 'C2', 'A1', 'E5:6 D5:2 E5:4 G5:4 E5:2 C#5:4 A4:2 G4:8', { fifths: ['G2', 'E2'] }),
    A('A 2', 'Dm9', 'G13', 'D2', 'G1', 'F5:6 E5:2 F5:4 A5:4 F5:2 D5:4 B4:2 A4:8', { fifths: ['A2', 'D2'] }),
    A('A 3', 'Em7', 'A7', 'E2', 'A1', 'G5:4 F#5:2 E5:2 D5:4 B4:4 C#5:6 E5:2 G5:8', { fifths: ['B2', 'E2'] }),
    A('A 4', '', '', '', '', 'F5:2 E5:2 D5:4 D5:2 C5:2 B4:4 C5:12 .:4', { four: ['Dm7', 'G7', 'Cmaj7', 'C6'], bass: 'D2:6 A2:2 G1:6 D2:2 C2:6 G2:2 G2:8' }),
    A('A 5', 'Cmaj7', 'C7', 'C2', 'C2', 'E5:6 D5:2 E5:4 G5:4 Bb5:6 A5:2 G5:8', { fifths: ['G2', 'G2'] }),
    A('A 6', 'Fmaj7', 'Fm6', 'F1', 'F1', 'A5:6 G5:2 F5:4 E5:4 Ab5:6 G5:2 F5:8', { fifths: ['C2', 'C2'] }),
    A('A 7', '', '', '', '', 'E5:4 G5:4 C#5:4 E5:4 D5:4 F5:4 B4:4 D5:4', { four: ['Em7', 'A7', 'Dm7', 'G7'], bass: 'E2:6 B1:2 A1:6 E2:2 D2:6 A1:2 G1:6 D2:2' }),
    A('Bridge 1', 'Fmaj7', 'Bb7', 'F1', 'Bb1', 'C6:6 A5:2 F5:8 D5:6 Ab5:2 F5:8', { fifths: ['C2', 'F2'], open: true, pad: 'Fmaj7:16 Bb7:16' }),
    A('Bridge 2', 'Em7', 'A7', 'E2', 'A1', 'B5:6 G5:2 E5:8 C#5:6 G5:2 E5:8', { fifths: ['B2', 'E2'], open: true, pad: 'Em7:16 A7:16' }),
    A('Bridge 3', 'Dm7', 'G7', 'D2', 'G1', 'A5:4 F5:4 D5:4 F5:4 G5:4 F5:4 D5:4 B4:4', { fifths: ['A2', 'D2'], open: true, pad: 'Dm7:16 G7sus4:8 G7:8' }),
    ...[['Cmaj7', 'A7', 'C2 G2 A1 E2', '.:2 E5:2 G5:2 B5:2 A5:4 G5:2 E5:2 G5:4 E5:2 C#5:2 A4:8'],
      ['Dm9', 'G13', 'D2 A2 G1 D2', 'F5:2 A5:2 C6:4 A5:2 F5:2 E5:4 D5:6 B4:2 G4:4 A4:4'],
      ['Em7', 'A7', 'E2 B2 A1 E2', '.:4 B5:2 G5:2 E5:4 D5:4 C#5:4 E5:2 G5:2 Bb5:4 A5:4'],
      ['Dm7', 'G7', 'D2 A2 G1 D2', 'F5:4 E5:2 D5:2 A4:8 B4:2 D5:2 F5:4 E5:8']]
      .map(([a, b, bl, sol], i) => { const [r1, f1, r2, f2] = bl.split(' ');
        return P(`Solo ${i + 1}`, '4/4 two bars', kit(true), ep(sol.replace(/([A-G][#b]?\d)/g, '=$1'), { vol: 0.75, pan: 0.1 }), gtr(comp(a, b)), bass(`${r1}:6 ${f1}:2 ${f1}:8 ${r2}:6 ${f2}:2 ${f2}:8`)); }),
    P('End', '4/4', D(SS, 'x...............', { vol: 0.5 }), tune('C5:16'), gtr('Cmaj9:16'), ep('C69:16', { vol: 0.5 }), str('Cmaj7:16'), bass('C2:16')),
  ];
  const A1 = ['A 1', 'A 2', 'A 3', 'A 4'], A2 = ['A 5', 'A 6', 'A 7', 'A 4'], B = ['Bridge 1', 'Bridge 2', 'Bridge 3', 'A 4'];
  return song(128, pats, [
    ['Intro', ['Intro'], 2], ['A', A1, 1], ['A again', A2, 1], ['Bridge', B, 1], ['A again', A2, 1], ['Piano solo', ['Solo 1', 'Solo 2', 'Solo 3', 'Solo 4'], 1],
    ['Bridge', B, 1], ['A again', A2, 1], ['End', ['End'], 1],
  ]);
}

// COUNTRY BALLAD · "Long Way Round" · D major, 12/8 at 64 beats a minute
// A slow folk-country song in a rolling 12/8: the tune on piano, strummed and picked guitars,
// strings in the chorus, a soft kit with cross-stick in the verse, a bridge that goes to B minor,
// a lead guitar solo over the chorus chords, and the last line of the chorus sung twice to end.
function longWayRound() {
  const tune = (s, o = {}) => M('K:', up12(s).replace(/([A-G][#b]?\d)/g, '=$1'), { vol: 0.7, pan: 0.1, verb: 0.35, ...o });
  const pno = (s) => M('K:', s, { vol: 0.35, pan: -0.1, verb: 0.35 }, { low: 45 });
  const strum = (a, b) => M('G:', `${a}:2 x_:2 x_:2 x:2 x_:2 x_:2 ${b}:2 x_:2 x_:2 x:2 x_:2 x_:2`, { vol: 0.45, pan: -0.4, verb: 0.2 }, { low: 47 });
  const pick = (a, b) => M('g:', `${arp(a, 6)} ${arp(b, 6)}`, { vol: 0.5, pan: 0.4, verb: 0.3 }, { low: 50 });
  const str = (s, vol = 0.45) => M('V:', s, { vol, pan: 0.2, verb: 0.55 }, { low: 50 });
  const bass = (s) => M('B:', s, { vol: 0.85 });
  const lead = (s) => M('R:', s, { vol: 0.72, pan: -0.15, verb: 0.35 });
  const soft = [D(KK, 'X...........X...........', { vol: 0.7 }), D(SS, '......x...........x.....', { vol: 0.55 }), D(HH, 'x.x.x.x.x.x.x.x.x.x.x.x.', { vol: 0.25, pan: 0.3 })];
  const full = (crash, fill) => [D(KK, 'X...x.......X...x.......', { vol: 0.85 }), D(SN, fill ? '......X...........X.x.xx' : '......X...........X.....', { vol: 0.8, verb: 0.3 }),
    D(RD, 'x.x.x.x.x.x.x.x.x.x.x.x.', { vol: 0.32, pan: -0.3 }), crash ? D(CR, 'X.......................', { vol: 0.5, verb: 0.3 }) : []];
  // a verse bar: chords a and b, bass on each chord's root then its fifth
  const verse = (name, a, b, bl, mel, end) => P(name, '12/8', soft, end ? D(T2, '....................x.x.', { vol: 0.5 }) : [], tune(mel), pick(a, b), bass(bl));
  const chorus = (name, a, b, bl, mel, crash, fill) => P(name, '12/8', full(crash, fill), tune(mel), strum(a, b), str(`${a}:12 ${b}:12`), bass(bl), pno(`${a}:12 ${b}:12`));
  const pats = [
    P('Intro', '12/8', D(RD, 'x.x.x.x.x.x.x.x.x.x.x.x.', { vol: 0.22 }), tune('A4:4 F#4:2 D4:6 G4:4 B4:2 D5:6'), pick('D', 'G'), bass('D2:12 G1:12')),
    verse('Verse 1', 'D', 'G', 'D2:8 A2:4 G1:8 D2:4', 'F#4:4 A4:2 A4:4 F#4:2 G4:4 B4:2 D5:6'),
    verse('Verse 2', 'D', 'A', 'D2:8 A2:4 A1:8 E2:4', 'D5:4 C#5:2 B4:4 A4:2 A4:12'),
    verse('Verse 3', 'Bm', 'G', 'B1:8 F#2:4 G1:8 D2:4', 'B4:4 B4:2 D5:4 B4:2 A4:4 G4:2 E4:6'),
    P('Verse 4', '12/8', soft, D(T2, '....................x.x.', { vol: 0.5 }), tune('G4:4 F#4:2 E4:4 D4:2 E4:12'), M('g:', `${arp('Em7', 6)} ${arp('A7sus4', 3)} ${arp('A', 3)}`, { vol: 0.5, pan: 0.4, verb: 0.3 }, { low: 50 }),
      bass('E2:8 B1:4 A1:8 C#2:4')),
    verse('Verse 5', 'G', 'D/F#', 'G1:8 D2:4 F#1:8 A1:4', 'B4:4 A4:2 G4:4 F#4:2 E4:4 F#4:2 A4:6'),
    P('Verse 6', '12/8', soft, D(T2, '....................x.x.', { vol: 0.5 }), tune('G4:6 F#4:2 E4:2 D4:2 E4:6 C#4:6'), M('g:', `${arp('Em7', 6)} ${arp('A7sus4', 3)} ${arp('A', 3)}`, { vol: 0.5, pan: 0.4, verb: 0.3 }, { low: 50 }),
      bass('E2:8 B1:4 A1:8 C#2:4')),
    chorus('Chorus 1', 'G', 'D', 'G1:8 D2:4 D2:8 A1:4', 'B4:4 D5:2 G5:6 F#5:4 E5:2 D5:6', true),
    chorus('Chorus 2', 'Em', 'A', 'E2:8 B1:4 A1:8 E2:4', 'E5:4 F#5:2 G5:4 F#5:2 E5:12'),
    chorus('Chorus 3', 'G', 'D/F#', 'G1:8 D2:4 F#1:8 A1:4', 'B4:4 D5:2 G5:6 A5:4 G5:2 F#5:6'),
    P('Chorus 4', '12/8', full(false, true), tune('G5:4 F#5:2 E5:4 C#5:2 D5:12'), M('G:', 'Em7:2 x_:2 x_:2 A:2 x_:2 x_:2 D:2 x_:2 x_:2 x:2 x_:2 x_:2', { vol: 0.45, pan: -0.4, verb: 0.2 }, { low: 47 }),
      str('Em7:6 A:6 D:12'), bass('E2:6 A1:6 D2:8 A1:4'), pno('Em7:6 A:6 D:12')),
    P('Bridge 1', '12/8', full(true), tune('D5:4 C#5:2 B4:6 C#5:4 B4:2 A4:6'), strum('Bm', 'F#m'), str('Bm:12 F#m:12', 0.55), bass('B1:8 F#2:4 F#1:8 C#2:4'), pno('Bm:12 F#m:12')),
    P('Bridge 2', '12/8', full(false, true), tune('B4:4 C#5:2 D5:6 E5:6 A4:6'), strum('G', 'A'), str('G:12 A:12', 0.55), bass('G1:8 D2:4 A1:8 E2:4'), pno('G:12 A:12')),
    P('Solo 1', '12/8', full(true), lead('D5:2 E5:2 G5:2 A5:4 G5:2 F#5:4 E5:2 D5:6'), strum('G', 'D'), str('G:12 D:12', 0.35), bass('G1:8 D2:4 D2:8 A1:4')),
    P('Solo 2', '12/8', full(false, true), lead('E5:2 G5:2 B5:4 A5:2 G5:2 A5:12'), strum('Em', 'A'), str('Em:12 A:12', 0.35), bass('E2:8 B1:4 A1:8 E2:4')),
    P('End', '12/8', D(KK, 'X.......................', { vol: 0.6 }), D(CR, 'X.......................', { vol: 0.5, verb: 0.4 }), tune('D5:24'), M('G:', 'D:24', { vol: 0.45, pan: -0.4, verb: 0.3 }), str('D:24', 0.5), bass('D2:24')),
  ];
  const CH = ['Chorus 1', 'Chorus 2', 'Chorus 3', 'Chorus 4'];
  return song(96, pats, [
    ['Intro', ['Intro'], 2], ['Verse', ['Verse 1', 'Verse 2', 'Verse 3', 'Verse 4'], 1], ['Chorus', CH, 1], ['Turn', ['Intro'], 1],
    ['Verse', ['Verse 1', 'Verse 2', 'Verse 5', 'Verse 6'], 1], ['Chorus', CH, 1], ['Bridge', ['Bridge 1', 'Bridge 2'], 1], ['Solo', ['Solo 1', 'Solo 2'], 1],
    ['Chorus', CH, 1], ['Last line', ['Chorus 3', 'Chorus 4'], 1], ['End', ['End'], 1],
  ]);
}

// BLUES · "Rusty Gate" · A, a shuffle at 100 bpm
// A twelve-bar blues: a boogie guitar figure doubled by a walking bass, organ holding the chords,
// a shuffle on the ride, the tune on tenor sax with the lead guitar answering it, a guitar solo
// chorus, a last chorus that starts in stop time (the band hits once a bar), and a tag ending.
function rustyGate() {
  // 19 Dec (Sam: the sax as a stand-in singer does not work, the guitar sounds great): the tune is on a
  // lead guitar on the left, a second lead guitar on the right answers it and harmonises the turnaround
  const sax = (s) => M('R:', s, { vol: 0.75, pan: -0.35, verb: 0.3 });
  const lead = (s, vol = 0.65) => M('R:', s, { vol, pan: 0.35, verb: 0.3 });
  const org = (s, vol = 0.38) => M('O:', s, { vol, pan: 0.3, verb: 0.3 }, { low: 52 });
  const bass = (s) => M('B:', s, { vol: 0.9 });
  const BOOG = { A: ['=A2+E3', '=A2+F#3'], D: ['=D3+A3', '=D3+B3'], E: ['=E2+B2', '=E2+C#3'] };
  const SEV = { A: 'G3', D: 'C4', E: 'D3' };   // the seventh on top of a stop-time hit
  const WALK = { A: 'A1:3 C#2:3 E2:3 F#2:3', D: 'D2:3 F#2:3 A2:3 B2:3', E: 'E2:3 G#2:3 B2:3 C#3:3' };
  const boog = (r) => { const [f, s] = BOOG[r]; return `${f}:2 ${f}_:1 ${s}:2 ${s}_:1 ${f}:2 ${f}_:1 ${s}:2 ${s}_:1`; };
  const gtr = (a, b) => M('D:', `${boog(a)} ${boog(b)}`, { vol: 0.55, pan: 0.4, verb: 0.12 });
  const kit = (fill, crash) => [D(RD, 'x.xx.xx.xx.x x.xx.xx.xx.x', { vol: 0.5, pan: -0.3 }), D(KK, 'X.....X..... X.....X.....', { vol: 0.8 }),
    D(SN, fill ? '...X.....X.. ...X..x.xX.X' : '...X.....X.. ...X.....X..', { vol: 0.75, verb: 0.15 }), D(HP, '...x.....x.. ...x.....x..', { vol: 0.4 }),
    crash ? D(CR, 'X........... ............', { vol: 0.5 }) : []];
  const ch7 = (r) => r + '7';
  // one two-bar piece of the twelve: chords, then the tune and the guitar's answer (or the solo)
  const twelve = [['A', 'D'], ['A', 'A'], ['D', 'D'], ['A', 'A'], ['E', 'D'], ['A', 'E']];
  const piece = (name, i, top, o = {}) => { const [a, b] = twelve[i];
    return P(name, '4/4 swing two bars', kit(i === 5, i === 0 && o.crash), gtr(a, b), bass(`${WALK[a]} ${WALK[b]}`), org(`${ch7(a)}:12 ${ch7(b)}:12`), top); };
  const head = [
    ['.:3 E4:2 G4:1 A4:3 C5:2 A4:1 A4:6 .:6', '.:12 .:6 C5:2 D5:1 A4:3'],
    ['.:3 E4:2 G4:1 A4:2 C5:1 D5:2 C5:1 A4:3 G4:3 E4:6', '.:12 .:6 E5:2 C5:1 A4:3'],
    ['.:3 F#4:2 A4:1 C5:3 D5:2 C5:1 A4:6 .:6', '.:12 .:6 F#5:2 D5:1 A4:3'],
    ['.:3 E4:2 G4:1 A4:3 C#5:3 A4:12', '.:12 .:3 E5:3 C5:2 A4:1 C5:3'],
    ['B4:6 G#4:3 E4:3 A4:3 F#4:3 D4:6', 'D5:6 B4:3 G#4:3 C#5:3 A4:3 F#4:6'],
    ['E4:3 G4:2 A4:7 .:12', '.:12 E5:2 D5:1 C5:2 B4:1 G#4:6'],
  ];
  const solo = [
    '.:3 C5:2 D5:1 E5:3 G5:2 A5:1 A5:6 G5:2 E5:1 D5:3', 'C5:2 C#5:1 E5:3 A4:2 C5:1 E5:3 G5:2 E5:1 D5:2 C5:1 A4:6',
    'D5:3 F#5:3 A5:2 C6:1 A5:3 F#5:2 E5:1 D5:2 C5:1 A4:6', 'E5:2 G5:1 A5:2 G5:1 E5:2 D5:1 C5:3 A4:2 C5:1 D5:2 Eb5:1 E5:6',
    'B4:2 D5:1 E5:3 G#5:2 B5:1 G#5:3 A5:2 F#5:1 D5:3 C5:6', 'A4:2 C5:1 C#5:2 E5:1 A5:6 G#5:2 E5:1 D5:2 B4:1 G#4:6',
  ];
  const stop = (name, a, b, mel) => P(name, '4/4 swing two bars', D(KK, 'X........... X...........', { vol: 0.85 }), D(CR, 'X........... X...........', { vol: 0.45 }), D(SN, 'X........... X...........', { vol: 0.6 }),
    M('D:', `${BOOG[a][0]}+${SEV[a]}:3 .:9 ${BOOG[b][0]}+${SEV[b]}:3 .:9`, { vol: 0.6, pan: 0.4, verb: 0.2 }), bass(`${WALK[a].split(' ')[0].split(':')[0]}:3 .:9 ${WALK[b].split(' ')[0].split(':')[0]}:3 .:9`),
    org(`${ch7(a)}:3 .:9 ${ch7(b)}:3 .:9`, 0.5), sax(mel));
  const pats = [
    P('Intro', '4/4 swing two bars', kit(true), gtr('A', 'E'), bass(`${WALK.A} ${WALK.E}`), org('A7:12 E7:12'), lead('.:12 E5:2 D5:1 C5:2 B4:1 A4:2 G#4:1 E4:3', 0.75)),
    ...head.map(([s, g], i) => piece(`Tune ${i + 1}`, i, [sax(s), lead(g)], { crash: true })),
    ...solo.map((s, i) => piece(`Solo ${i + 1}`, i, M('R:', s, { vol: 0.8, pan: -0.2, verb: 0.3 }), { crash: true })),
    stop('Stops 1', 'A', 'D', '.:3 A4:2 C5:1 E5:3 C5:2 A4:1 D5:3 C5:2 A4:1 F#4:6'),
    stop('Stops 2', 'A', 'A', '.:3 E4:2 G4:1 A4:2 C5:1 D5:2 Eb5:1 E5:6 .:6'),
    P('End', '4/4 swing', D(KK, 'X...........', { vol: 0.8 }), D(CR, 'X...........', { vol: 0.6, verb: 0.4 }), D(SN, 'X..xxxxxxxxX', { vol: 0.5 }),
      M('D:', '=A2+E3+G3+C#4:12', { vol: 0.6, pan: 0.4, verb: 0.3 }), org('A9:12', 0.5), bass('A1:12'), sax('A4:12'), lead('.:3 C5:1 C#5:2 E5:6', 0.7)),
  ];
  const T = (w, a = 1) => [a, a + 1, a + 2, a + 3, a + 4, a + 5].filter((i) => i <= 6).map((i) => `${w} ${i}`);
  return song(100, pats, [
    ['Intro', ['Intro'], 1], ['Tune', T('Tune'), 1], ['Guitar solo', T('Solo'), 1], ['Stop time', ['Stops 1', 'Stops 2', 'Tune 3', 'Tune 4', 'Tune 5', 'Tune 6'], 1],
    ['Tag', ['Tune 5', 'Tune 6'], 1], ['End', ['End'], 1],
  ]);
}

// each song's rig for the studio version: how its bass and guitar are played (changeable on the pad)
const RIGS = {
  'Cathedral of Gears': { bassStyle: 'pick', bassTuning: 'standard', guitarAmp: 'british', guitarTuning: 'standard' },
  'The Lantern Keeper': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'british', guitarTuning: 'standard' },
  'Tapping on Glass': { bassStyle: 'pick', bassTuning: 'standard', guitarAmp: 'clean', guitarTuning: 'standard' },
  'Seven Wrong Doors': { bassStyle: 'pick', bassTuning: 'standard', guitarAmp: 'crunchy', guitarTuning: 'standard', guitarLead: 'picked' },
  'Last Train Home': { bassStyle: 'pick', bassTuning: 'standard', guitarAmp: 'highgain', guitarTuning: 'standard' },
  'Summer Static': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'funk', guitarTuning: 'standard' },
  'Seventeen Ways Home': { bassStyle: 'upright', bassTuning: 'standard', guitarAmp: 'jazz', guitarTuning: 'standard' },
  'Lydian Clockwork': { bassStyle: 'upright', bassTuning: 'standard', guitarAmp: 'jazz', guitarTuning: 'standard', guitarLead: 'picked' },
  'Clocking In': { bassStyle: 'upright', bassTuning: 'standard', guitarAmp: 'jazz', guitarTuning: 'standard' },
  'Paper Boats': { bassStyle: 'pick', bassTuning: 'standard', guitarAmp: 'british', guitarTuning: 'standard' },
  'Sunday Kitchen': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'funk', guitarTuning: 'standard' },
  'Harbour Lights': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'jazz', guitarTuning: 'standard' },
  'Long Way Round': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'acoustic', guitarTuning: 'standard' },
  'Rusty Gate': { bassStyle: 'finger', bassTuning: 'standard', guitarAmp: 'blues', guitarTuning: 'standard' },
};
export const SONG_BOOK = [
  { name: 'Cathedral of Gears', genre: 'Prog rock', make: cathedral, about: 'Organ, strings and a Moog-style lead; a riff in 7/8, a theme in 4/4, an organ solo in 11/8, and a half-time finale that ends in E major.' },
  { name: 'The Lantern Keeper', genre: 'Prog rock', make: lantern, about: 'Picked guitar in 6/8, a heavy section in 7/4, a synth solo in 5/4 over electric piano, then the opening tune with the whole band.' },
  { name: 'Tapping on Glass', genre: 'Math rock', make: tapping, about: 'Clean tapped guitar on every sixteenth, ghost-note drums, and bars of 7/8, 9/8, 5/8 and 13/8.' },
  { name: 'Seven Wrong Doors', genre: 'Melodic rock', make: doors, about: 'Rock in E minor, 4/4 all the way: a climbing riff, a crunchy guitar verse in octaves and a big lead guitar chorus that tries seven chords before it finds home.' },
  { name: 'Last Train Home', genre: 'J-rock', make: lastTrain, about: 'A fast anime-opening song at 180 bpm: guitar hook, half-time verse, building pre-chorus, "royal road" chorus, solo and a key change.' },
  { name: 'Summer Static', genre: 'J-rock', make: summer, about: 'City-pop chords with rock guitars: electric piano, funky bass, brass hits and a 7/8 bar before every chorus.' },
  { name: 'Seventeen Ways Home', genre: 'Complex jazz', make: seventeen, about: 'Fast swing through several keys: altered chords, tritone substitutes, walking bass, rootless piano, a sax solo and a drum break.' },
  { name: 'Clocking In', genre: 'Big band', make: clockingIn, about: 'A fast swing blues for a full band: four saxes in close harmony, brass answering, rhythm guitar on every beat, a sax solo and a big last chord.' },
  { name: 'Paper Boats', genre: 'Pop rock', make: paperBoats, about: 'An indie guitar song in G: a clean guitar hook, a quiet verse, a pre-chorus that climbs, a big chorus, a half-time bridge and a short solo.' },
  { name: 'Sunday Kitchen', genre: 'Soul', make: sundayKitchen, about: 'A warm soul groove in F: alto sax on the tune, organ, guitar chops, a moving finger bass, brass answers, a breakdown and a sax solo.' },
  { name: 'Harbour Lights', genre: 'Bossa nova', make: harbourLights, about: 'A gentle bossa in C: the tune on clean guitar over the bossa rhythm, a rim click on the clave, strings in the bridge, an electric piano solo.' },
  { name: 'Long Way Round', genre: 'Country ballad', make: longWayRound, about: 'A slow 12/8 ballad in D: the tune on piano, strummed and picked guitars, strings in the chorus, a bridge in B minor and a guitar solo.' },
  { name: 'Rusty Gate', genre: 'Blues', make: rustyGate, about: 'A twelve-bar shuffle in A: boogie guitar and walking bass, two lead guitars answering each other, a guitar solo and a stop-time last chorus.' },
  { name: 'Lydian Clockwork', genre: 'Jazz', make: lydian, about: 'Swing in D minor, all in 4/4: a tune that ticks in threes across the beat, stacked-fourth chords, a middle section through three keys on jazz guitar, and a piano solo.' },
];
for (const x of SONG_BOOK) { const make = x.make; x.rig = RIGS[x.name]; x.make = () => ({ ...make(), rig: RIGS[x.name] }); }
// every chord name the songs use, so the drum pad can name a chord saved from an earlier visit
export function buildLabels() { for (const s of SONG_BOOK) { try { s.make(); } catch (e) { /* named by its notes instead */ } } }
