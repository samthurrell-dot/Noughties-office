# The drum pad for AI models

`drumpad.html` can be driven by a program or an AI model working in a browser (for example a model that
can run JavaScript in the page, or one that clicks and types). Everything below changes the same song the
screen shows, so what a model builds appears in the Build and Mix tabs, is kept in that browser, and plays
like any other song.

## Two ways in
1. **Commands** (best): run JavaScript in the page and call `window.drumpad`. Each building command
   returns the whole song as short text, so the model can read back what it made.
2. **The screen**: four tabs (Songs, Mix, Play live, Build), buttons with plain labels, pads named by
   sound. A model that clicks can use it as a person would; it is slower and less exact.

## Writing music
- A song is up to 16 **patterns** (A to P) played in **sections** (`Verse: AB ×2`). A pattern is one bar
  (16 steps in 4/4) or two (`4/4 two bars`, 32 steps); `drumpad.signatures()` lists the times.
- **Steps** are text, one character a step: `.` off, `x` on, `X` loud. Spaces and `|` are ignored, so
  `"X... x... X... x..."` is fine.
- **Sounds**: drums are ids such as `avl/kick`, `avl/snare`, `avl/hat`, `avl/hat-half`, `avl/crash`,
  `avl/ride`, `avl/tom-hi`, `avl/tom-floor` (the real kit). Notes and chords are `<kind>:<Hz,...>`:
  `B:` bass guitar, `K:` piano, `G:` guitar strum, `g:` guitar picking, `D:` drive guitar (power chords),
  `R:` lead guitar, `N:` clean guitar, `V:` strings, `T:` brass, `S:` alto sax, `O:` organ, `E:` electric
  piano, `t:` brass stabs (always short), plus synths (`b:` `p:` `a:` `l:` `M:` `c:`).
  **The orchestra** (20 Dec 2026), played as written: `A:` string section (chords), `I:` violins (a line),
  `L:` cellos with basses an octave below, `i:` short (spiccato) strings, `H:` horns, `n:` horn stabs,
  `U:` tuba, `W:` flute, `Q:` oboe, `Y:` clarinet, `J:` harp, `Z:` timpani (a long note is a roll); drums
  `orch/bassdrum`, `orch/cymbals`, `orch/swell`, `orch/snare`, `orch/roll`, `orch/gong` (and `-soft` ones).
  `drumpad.hz('A2')` gives the Hz. A note holds until the next note of the same kind in that pattern; a
  track `<kind>:stop` (for example `D:stop`) sounds nothing but ends the held note on its step, for stops
  and short hits.
- `drumpad.sounds()` lists every named sound; `drumpad.songs()` the library, which are good examples:
  `drumpad.open('Harbour Lights'); drumpad.describe()`.

## Commands
| Command | What it does |
| --- | --- |
| `help()` | a short list of these |
| `songs()`, `open(name)`, `describe()` | the library; open one; the song in the pad as text |
| `newSong({ tempo, swing, title })` | an empty song |
| `pattern('A', { sig, name, tracks: { 'avl/kick': 'X...X...', ... } })` | replace one pattern |
| `track('A', soundId, 'x...', { vol, pan, pitch, verb })` | add or change one track |
| `sections([{ name: 'Verse', patterns: 'AB', repeat: 2 }, ...])` | the song's order |
| `tempo(bpm)`, `swing(0-100)`, `studioSound({ guitarAmp, bassStyle, bassTuning, guitarTuning, guitarLead })` | feel and studio rig |
| `mixGroups()`, `mix(key, { mute, solo, vol, pan, verb, inst, oct, amp, drive, tone })` | the mixer (vol in dB) |
| `play({ studio })`, `stop()`, `hit(soundId)` | listen: live, or the studio version (recorded first) |
| `exportMaster({ section, realAmps })` | an MP3 with the real amp models; returns a link |

## Example
```js
const d = drumpad, hz = d.hz;
d.newSong({ tempo: 96, title: 'First go' });
d.pattern('A', { name: 'Groove', tracks: {
  'avl/kick': 'X.....x.X.......', 'avl/snare': '....X.......X...', 'avl/hat': 'x.x.x.x.x.x.x.x.',
  ['B:' + hz('A1')]: 'x.....x.........', ['K:' + [hz('A3'), hz('C4'), hz('E4')]]: 'x...............' } });
d.sections([{ name: 'Verse', patterns: 'A', repeat: 4 }]);
await d.play();
```

## Good habits (Sam's rules for songs)
- Do not open with the hook: hint at it, build, then give it in full.
- Avoid one-bar loops repeated for a whole section: use two-bar patterns and vary the last bar.
- Lead lines on real instruments (piano, guitar, two guitars) rather than a synth lead or sax as a singer.
