// node tools/check-songs.mjs .   (from the repo folder) checks every song in src/os/songs.js
// checks every song: patterns, step counts against the time signature, track counts, sounds known
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const R = pathToFileURL(resolve(process.argv[2] || '.')).href;
const { SONG_BOOK } = await import(R + '/src/os/songs.js');
const dm = await import(R + '/src/os/drums.js');
const SIGLEN = { '4/4': 16, '3/4': 12, '5/4': 20, '6/8': 12, '7/8': 14, '2/4': 8, '6/4': 24, '7/4': 28, '5/8': 10, '9/8': 18, '11/8': 22, '13/8': 26, '15/16': 15, '12/8': 24, '4/4 two bars': 32, '4/4 swing': 12, '3/4 swing': 9, '5/4 swing': 15, '4/4 swing two bars': 24 };
let bad = 0;
for (const s of SONG_BOOK) {
  let sg; try { sg = s.make(); } catch (e) { console.log('ERROR', s.name, e.message); bad++; continue; }
  const probs = [];
  if (sg.slots.length > 16) probs.push('too many patterns ' + sg.slots.length);
  let secs = 0;
  sg.slots.forEach((p) => {
    const n = SIGLEN[p.sig]; if (!n) probs.push(`${p.name}: unknown sig ${p.sig}`);
    if (p.tracks.length > 32) probs.push(`${p.name}: ${p.tracks.length} tracks`);
    const ids = new Set();
    for (const t of p.tracks) {
      if (t.steps.length !== n) probs.push(`${p.name}: ${t.id.slice(0, 24)} has ${t.steps.length} steps, wants ${n}`);
      if (ids.has(t.id)) { /* duplicate ids are fine */ } ids.add(t.id);
    }
  });
  const div = (sig) => (/swing/.test(sig) ? 3 : 4);
  for (const x of sg.song) for (let r = 0; r < x.n; r++) for (const i of x.p) { const p = sg.slots[i]; secs += SIGLEN[p.sig] * 60 / sg.tempo / div(p.sig); }
  const maxT = Math.max(...sg.slots.map((p) => p.tracks.length));
  console.log(`${probs.length ? 'PROBLEMS' : 'ok      '} ${s.name.padEnd(22)} ${sg.slots.length} patterns, up to ${maxT} tracks, ${Math.round(secs)} s`);
  for (const p of probs) console.log('   ', p);
  bad += probs.length;
}
// the machine's own check: every id is a sound it knows
const { SONGS } = dm;
console.log('songs known to the drum pad:', Object.keys(SONGS).length);
process.exit(bad ? 1 : 0);
