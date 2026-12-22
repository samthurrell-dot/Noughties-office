# The noughties office: techniques

Raw WebGL2, no libraries. The room is made in code, its light is baked once into eight light pictures
(one per kind of light, and four for the sun) and mixed live, so the hour, the weather, the lights and the lava lamp's
colour change the room without baking again. Everything that comes from Sam's notes (books,
bottles, games, plants, postcards...) is a prop added after the bake, lit by the baked surface it
stands on, so a new snapshot never needs a new bake. Panels and Studio OS are plain DOM, so their
text is sharp.

## src/room.js – one description, two uses
Every part is a simple solid (box, sphere, cylinder, open tube, prism, lathe). Each gives a mesh to
draw and a primitive for the baker to trace, so what casts light and shadow in the bake is exactly
what you see. Each mesh face gets its own chart in one 2048² light atlas (texels per metre set per
part); small fiddly parts (leaves, cables) are lit per vertex, each vertex owning one atlas texel.
- Surfaces that props stand on are named (`host: 'bookshelf2'`, `'barTop'`, `'sill'`, `'map'`...).
  Shelf, bar and games-top extents are exported (`BOOKSHELVES`, `BAR`, `GAMES`) once `buildRoom()`
  has run, so build the room before the props.
- `BLOCKS` are the furniture footprints the walker cannot pass through.

## src/geometry.js – charts, hosts and props
`buildGeometry(room, 2048, propsFn)` packs the charts, then records every host face with its place in
the atlas, then calls `propsFn(hostAt)`. For each prop vertex `hostAt(host, point, normal)` projects
the point onto the host face whose normal is closest and returns that texel, plus how far off the
surface the point is; that distance becomes a contact shadow (stored negative in the sway slot, so
it can never sway). Props are not in the layout hash, so the bake stays valid.

## tools/bake and src/light.js – baking the light (round 14)
Done away from the browser by a small C++ path tracer, so it can be slow and exact. **It needs no
graphics card and not Sam's PC**: the whole bake took about 35 minutes on a two-core cloud machine.
- **Three steps:** `export.py` opens the page and saves the real triangles (books, bottles, leaves
  and all), `bake.cpp` (Embree 4, `apt install libembree-dev`) traces them, `finish.py` cleans and packs:
  `python3 tools/bake/export.py work/`, build and run as the top of `bake.cpp` says, then
  `python3 tools/bake/finish.py work/ bake/`. Run it again only if `src/room.js` changes; the page
  warns in the console when the room no longer matches the hash in `bake/layout.json`.
- **Detail:** about 128 light pixels a metre on every surface (it was 20 to 46), in a 2048² atlas. Direct
  light is traced at 4096². `?light=sharp` loads that size for the lamps, sky, monitor and lava (not
  tried on a real graphics chip yet).
- **Quality:** 128 bounced paths a light pixel, up to 9 bounces, 40 looks at each lamp. Passes: run with
  another `--seed` in another folder and average with `add.py`, so a crash only costs one pass.
- **Eight layers:** `lamps`, `sky`, `mon` (monitor, laptop, arcade), `lava`, and `sun0`-`sun3`. The last
  four hold only the sun's *bounced* light for four places of the sun; `sunWeights()` mixes the nearest.
- **The sun patch itself is live:** a 1536² shadow map covering just the window opening, with an edge
  that softens the further it falls from the frame. So it moves with the real sun.
- **Denoise:** Intel Open Image Denoise (`pip install pyoidn`), guided by normals and by a made-up colour
  for each chart, so light never smears from one surface to another. Light pixels buried inside
  furniture are thrown away and refilled from their neighbours.
- **Files:** 8-bit square root with a range for each layer, lossless WebP (lossy left blocks on dim
  walls). 5.9 MB for the normal set against 12 MB of PNGs before. `verts.bin` holds the light for
  each corner of the small things (leaves, cables, props), read in the shader by vertex number.
- **Eyes:** the picture opens up in a dim room and closes in a bright one over about a second, from the
  average of each layer (`means`), and a little more open by day. `?lampgain=` and `?skygain=` to try others.

## Reflections, glow and dust (round 14)
The room is drawn into a 128² six-sided picture from its middle, one side a frame, and shiny things
look it up with the walls' real distance allowed for. Glow goes down six sizes and back up with a soft
filter, so lamps no longer have square edges. Dust is lit only where the sunbeam is.

## The view: clouds and the viaduct (round 14)
- `tools/clouds/make.py` runs Cloud Lab (Lovis Odin, MIT licence, see `sky/CREDITS.md`) once and saves
  clouds as three things apart (lit by the sun, lit by the sky, how solid), coloured live for the hour.
- Stockport Viaduct is drawn from its real sizes: 22 main arches of 19.2 m, 33.8 m high, with its
  reflection in the (made-up) lake. Trains cross on a made-up timetable about as busy as the real
  line; `docs/trains.md` says how to use live times. `?train=1` shows one now.

## Simulated guitar string (`tools/studio/stringsim.c`, round 14)
A loop of delay for the string, with losses, stiffness, where it is picked and where the pickup sits,
then the same Marshall amp model as round 13. In tune to under a tenth of a cent. Clips Z1-Z4 in `listen.html`.

## Checks (`tools/checks`)
`use.py` uses the room as a visitor would (walks, opens all 22 things, lamps, computer, light options).
`steps.py` takes two pictures a tenth of a millimetre apart in 40 places; a difference is a flicker.
Both need a local server on 8614 and Playwright.

## src/props.js – the snapshot, made solid
Built from `data/snapshot-<date>.json`: books on the shelves (named ones with printed spines among
seeded filler, a short stack lying flat now and then, Echoes face out), bottles in six shapes with
labels and caps (open ones have a cork-coloured cap), glasses and a shaker, game boxes (prototypes
in shrink-wrap), five sill plants, postcards of shipped builds on the pinboard, sticky notes of
ideas, today's ten Wada colours as paint chips (the same ten as the quiz, from `src/vendor`), a world
map (Natural Earth land, Miller projection) with pins, and printed faces on the calendar, ledger,
newspaper, plaque, counter and guestbook. Everything with words or pictures is a quad into one
2048² canvas (a shelf packer hands out rectangles). Prop materials in the shader: 32 glass, 33
printed, 34 matte, 35 foliage; props shade by which way they face and darken near their foot.

## src/walk.js – walking
A person 1.62 m tall with a 25 cm radius, kept off the walls and `BLOCKS`, sliding along whatever is
in the way. Drag to look (no pointer lock, so the mouse stays free), WASD or arrows, Shift to hurry,
click the floor to walk there. Going to a thing glides to a close view (eased, 0.55 to 1.4 s); stepping
back puts you a pace back from it, facing it. A footstep sound every 62 cm. Before you touch
anything the view sways gently, so the room looks alive.

## src/panels.js – one panel per thing
Each thing has a close view (`VIEWS`) and a panel dressed like the thing (ruled ledger, newspaper,
plant label, bar menu, brass plaque, arcade, lava lamp, colour wheel...). The close view slides
sideways so the thing sits in the free space left of the panel. `M` lists everything; Tab goes from
thing to thing. Guestbook notes and the visit counter live in this browser's localStorage (no server).
The art drawers plot all the paints on a hue/lightness wheel; a tap finds the nearest Wada colour by
CIE Lab distance.

## src/lava.js – the lava lamp
The glass is ray-marched live: eight wax blobs on slow loops (rest, rise stretched, rest, sink) as a
metaball field, the march starting inside the glass so it sees the far wall too, liquid that glows
and absorbs, a fresnel edge. Switched on, the wax takes about 35 s to warm and start rising. Its light
on the room is the baked white `lava` layer tinted by a mix of the wax and liquid colours, breathing a
little with the wax. Colours and on/off are kept in localStorage.

## src/sky.js and src/feeder.js – the window
The sun's elevation and azimuth for Stockport from the date and time (a short solar formula, good to a
degree), the weather from Open-Meteo (no key; only the town's coordinates are sent; clear if it
fails). Out come the sky and sun tints for the bake layers and what the view outside needs: a sky for
the hour (night, day, a golden band when the sun is low, grey with cloud, stars on clear nights),
clouds, hills white with snow, house lights after dark, rain streaks and ripples, falling snow, and
frost creeping in from the pane corners on cold winter days. Test with `?hour=0..24` and
`?weather=clear|cloud|rain|snow`.
A window feeder is stuck to the glass, drawn in the outside shader by intersecting each ray with its
plane. Up to three birds visit in daylight (more with seed out; the window panel puts seed out and
the birds slowly eat it), picked from the feeder birds most often recorded round Stockport, commoner
ones more often. Each is a painted silhouette: back, breast, cap, size, tail length, a wing bar for
finches, an orange beak for the blackbird; it flies in, pecks, and leaves.

## src/os – Studio OS
Click the monitor to sit down: the camera glides to the desk and flies into the screen. A boot, a
desktop with a clock, a dock, windows that drag, resize and stack (notes, terminal, paint, drum pad,
patch cable, videos, settings). Kept in localStorage.

### The drum pad (`src/os/drums.js`)
- One machine for the page (`createDrumMachine`) keeps the pattern and the time. Views of it
  (`mountDrums`) are the Studio OS window and a panel by the drum machine on the desk (a prop, back
  left, pick id `drums`); both change the same pattern and listen for each other's changes.
- "Keep playing when I leave": each view says when it is on screen (`shownIn`). When the last one
  goes, the beat stops unless the switch is on. While it plays with no view open, a small player sits
  bottom left (Stop/Play, Open, ×), in the room and on the computer; the laptop shows the pattern
  and the step it is on.
- In the room the pad keys are caught before the walking keys (capture phase), so Q W E R A S D F
  play pads while the panel is open.
- Sixteen pads (keys 1-4, Q-R, A-F, Z-V); the first nine follow the chosen kit, the last seven are
  bass notes and chords.
- A step sequencer with up to 32 tracks per pattern and 16 patterns, A to P (16 and eight before round 8). Each track has its
  sound, level, pan, tuning (±12 semitones), reverb, mute and solo. A step is off, on or loud; drag to paint.
  You can add, copy, move, randomise and remove tracks. Five grooves to start from. Switching
  pattern while playing waits for the end of the bar; an empty pattern starts as a copy.
- Time signatures, per pattern: 4/4, 3/4, 5/4, 6/8 and 7/8. A step is always a sixteenth note, so
  a bar is 16, 12, 20, 12 or 14 steps; the groups (`SIGS`) say where the beats fall (6/8 is 6+6,
  7/8 is 4+4+6) and the grid leaves a gap between them. Changing a pattern's time cuts or pads its
  rows. Grooves in 3/4, 6/8 and 7/8 show them off.
- Song mode ("Play the song"): a line of sections, each a run of patterns played a number of times
  (Intro = A then B, twice). The machine keeps its place (section, repeat, pattern) and moves on at
  each bar's end; it loops or stops at the end. The screen follows the song unless you pick
  another pattern to look at; the playing one has a green mark. "Play from here" jumps at the next
  bar. Loading a song replaces all eight patterns, with one Undo for 30 seconds.
- "Neon Rain" (the sample song, `neonRain()`): the Four on the floor groove grown into 80s night-drive
  synthwave at 116 bpm in A minor, Am F C G with two chords a bar, LinnDrum kit with reverb on the
  snare. Intro, Verse, Chorus (with a lead hook), Break (Dm Em, half time), Chorus, Outro: 36 bars,
  1:14.
- Synths (`sound.js voice()`): pads (three detuned saws, slow rise, filter closing), arpeggios (a
  square pluck that steps up the chord one note per hit: root, third, fifth, octave) and a saw lead
  with vibrato. Bass, pads and leads each act as one synth: a note holds until the next note of its
  kind in the pattern, so a pad lasts its half bar. One shared reverb (a 2.2 s noise tail, darkened)
  that any track can send to.
- Timing: hits are planned 300 ms ahead on the audio clock (a 25 ms timer fills the window), so the
  beat holds steady even when the room is busy on a weak graphics chip; if the page stalls for longer
  than that, it picks up from now instead of firing a pile of late hits. The audio runs with
  `latencyHint: 'balanced'` (a slightly bigger buffer, fewer crackles). Swing delays the off-beat 16ths by up to a third of
  a step.
- Sounds: the coded kit in `sound.js` (now with level, pan and tuning per hit), plus two sampled drum
  machines in `sounds/`: LinnDrum LM-2 (29) and Roland CR-78 (17), public domain, 1.7 MB
  (`sounds/CREDITS.md`). Samples load when sound is on and a pattern or the pads need them.
- "Save as a sound file": the song (or the pattern on screen, four times) is rendered in an
  OfflineAudioContext with its own `createSound({ ctx })`, about twice as fast as real time here, then
  written as a 16-bit WAV at about -1 dB. Each bar's hits are added just before the render reaches it
  (`suspend()`/`resume()`): planning the whole song first left tens of thousands of waiting nodes that
  the renderer walked through on every block, and it hardly moved. `tools/tomp3.ps1` turns a WAV into
  an MP3 with Windows' own encoder; `share/neon-rain.mp3` was made that way.
- The sound chain ends in a hard limiter (-3 dB, ratio 20): a full song peaked at 1.22 after the
  compressor, so it clipped when played live.
- Saved in localStorage as `studio-drums-v3` (read from `v2` the first time, which becomes pattern
  A to D in 4/4).
- Real instruments (round 7). Recordings, one file per note, for bass guitar, piano, violins,
  electric guitar, trumpet and alto sax (`sounds/<instrument>/`, MP3), and a real drum kit (`sounds/avl/`,
  Pearl drums and Sabian cymbals, most hits recorded at five strengths). A note plays the nearest
  recorded one, sped up or slowed (`playbackRate`), never more than two semitones away. Each sound
  is played the way the instrument is: a strum goes low string to high 11 ms apart with the root an
  octave down; strings fade in over 0.22 s and are doubled with ±7 cents and 25 ms apart to sound like
  a section; the sax slides up 40 cents into each note and gains vibrato after 0.4 s; brass stabs are
  short and slightly spread in tune; bass, piano, strings, strum and sax hold until the next note of
  their kind, then release. Loud steps take drum layers 4-5, normal ones 2-3, alternating, so repeats
  never sound like one sample fired again. `TRIM` evens out the kit (the kick was recorded far hotter).
- MP3s start with a few ms of encoder silence; `onset()` finds where each note really starts (first
  sample over 4% of its peak, less 3 ms) and plays from there, or every note would drag.
- Reverb: a recorded EMT 140 plate (`sounds/ir/emt140.wav`) replaces the noise room once loaded, on a
  new ConvolverNode (some browsers refuse a second buffer on the same one). The same plate cut off at
  0.3-0.42 s is a gated reverb: the real kit's snare, toms, clap and sidestick send to it, the
  big-then-gone 1980s drum sound.
- "Neon Rain (real band)": the same song and sections for real drums, bass guitar, piano, strings,
  picked and strummed guitar, brass stabs and a sax on the tune (an octave down, warmer).
  `share/neon-rain-real-band.mp3`. Levels were set by soloing every track of the chorus and break
  and measuring it (the first mix drove the limiter at 0.2 rms with the kick and bass).
- "Save as MIDI" (`toMidi()`): the notes, not the sound, as a Standard MIDI File (type 1, 96 ticks a
  beat, a step is 24 ticks), so a song opens in any DAW and can be played on its instruments. One
  track per kind of sound with a General MIDI instrument (bass guitar 34, piano 1, strings 49, alto
  sax 66, and so on); drums on channel 10, each drum given its standard note from its name, whatever
  the kit; tempo, a time signature wherever it changes, section names as markers; swing, mute and
  solo kept. Notes are worked out as playback does: held sounds last to the next of their kind, a
  strum adds the root an octave down, picking walks up the chord. `share/neon-rain.mid` and
  `share/neon-rain-real-band.mid` were made this way. Checked by reading the files back: 36 bars,
  116 bpm, every note-on matched by a note-off, 7/8 written as 7/8.
- Loading: at most six files are fetched at once. A real-band song asks for about 90; Python's test
  server refused some of a burst that size and the render would have gone out missing a ride hit.
  The render also tries each file twice.

### The drum pad page and the song library (round 8, `drumpad.html`, `src/os/songs.js`)
- `drumpad.html` is the drum pad on a page of its own, outside the room, made for phones as well as
  computers: the song library (cards by genre, Play, Open in the pad, MP3), the full pad below
  (`mountDrums`, the same code as in the room), and a player along the bottom (play/stop, the
  section and pattern playing, how far through the song). Sound turns on with the first Play or pad
  tap (browsers only start audio after a tap). It uses the same localStorage as the room, so a
  groove made on one is on the other. `drumpad.html#song=Lydian%20Clockwork` opens a song. The step
  grid scrolls sideways when a bar is too long for the screen; track names stay put.
- 16 patterns (A to P, was 8) and up to 32 tracks a pattern (was 16). Tempo goes to 240.
- More times (`SIGS`): 2/4, 6/4, 7/4, 5/8, 9/8, 11/8, 13/8, 15/16, 12/8, "4/4, two bars" (a 32-step
  pattern, for lines that do not repeat each bar), and swing times (4/4, 3/4 and 5/4 swing, and 4/4
  swing two bars) where a beat is three steps, triplet eighths, so a swung note sits exactly on the
  third of the beat. `divOf(sig)` gives steps a beat (3 or 4) and everything that turns steps into
  seconds or MIDI ticks uses it per pattern; the swing slider only acts on sixteenth grids.
- Any note or chord is a sound: an id is the kind and its notes in Hz (`K:146.83,174.61,220,261.63`).
  `info(id)` checks one that is not in the lists and names it: by the chord name a song gave it
  (`LABELS`, filled by running the songs once) or by its notes. A track whose sound is not in the
  lists shows it under "From the song" in the sound picker.
- New sounds: drive guitar (`D:`, guitar samples through a tanh clipper and a speaker-cabinet filter
  in `sound.js amp()`; short hits are palm-muted), lead guitar (`R:`, more drive, slides into notes,
  vibrato on long ones), clean guitar notes (`N:`), clean guitar chops (`C:`, a chord cut at 90 ms),
  a tonewheel organ (`O:`, `sound.js organ()`: five sine drawbars, key click, a wobble for the
  rotating speaker), an electric piano (`E:`, `epiano()`: a sine that fades, a bell overtone at 7×,
  tremolo) and a big synth lead (`M:`, a brighter, louder saw lead that sits over a band). MIDI:
  overdriven and distortion guitar, drawbar organ, electric piano; the three clean guitars share one
  channel and the two synth leads another, so there are never more than 15 instrument channels.
- The notation (`songs.js`): `M(kind, 'E2:2 G2 . A2_:3')` is one token a step, `:n` for length, `_`
  for soft, `x` to play the last note again, `=D3+F3+A3` for an exact chord, and chord names
  (Dm9, G7alt, Bbmaj7#11, Cm69, E5, D/F#) worked out by `intervals()`. Each different note becomes its
  own track. Voicing: chords are stacked close above `low` from the root, 3rd or 5th (an inversion,
  not a cluster); `rootless` (jazz piano) drops the root, and the 5th if there are five notes, and
  starts on the 3rd or 7th; power chords and `root: true` keep the root at the bottom.
- Eight songs, two each of prog rock, math rock, J-rock and complex jazz (list in `SONG_BOOK`; MP3s
  in `share/songs/`). Checks used: every track's step count against its
  time, at most 16 patterns and 32 tracks, nothing dropped on loading, each song rendered with no
  errors and no sample over full scale, MIDI read back at the right length and time signatures.
  Levels set by soloing each kind of sound per section and measuring it against the mix (the first
  pass had the synth lead, organ and electric piano 12-17 dB too quiet, and the jazz ride 12 dB under).

### The studio pass (round 9, `src/os/studio.js`)
"Studio version" on the drum pad renders the song with guitar, sax and brass played by fuller
instruments; playing live, and "Save as a sound file", keep the lighter sounds on purpose (they suit
pixel-art games). `render({ studio: true })` builds `createStudio(R)`, and `sound()` hands it every
guitar (`G: g: N: C: D: R:`), sax (`S:`) and brass (`T:`) note.
- Recordings in `sounds/studio/` (18 MB, all CC0, `index.json` lists them as note-layer-take):
  Emilyguitar direct (no amp) at four strengths, Weresax alto at two, VSCO 2 trumpet and trombone.
  Takes are used in turn; the step's strength picks the layer. The libraries name octaves
  differently: Weresax and VSCO are an octave low, so each was checked by measuring its pitch.
- Guitar through an amp, one per part (track sound, level, pan, reverb): drive pedal mid push, two
  lopsided tanh stages (4x oversampled), tone controls, a 4x12-shaped cabinet response (a ConvolverNode
  with `normalize = false`: normalising a 1024-sample response turned it down by about 28 dB, so the
  first render had almost no guitar), lead parts get a darkening echo. Rhythm (`D:`) is played twice,
  hard left and right, 9 ms apart; hits under 0.17 s are palm-muted (low-passed, fast decay).
  Strums go down on even steps and up on odd ones (top strings only, softer), 8-13 ms a string.
  Lead lines: a slide for a step of up to 2 semitones held into, a hammer-on up to 5, sometimes a
  bend into long notes, upward-only vibrato after 0.2 s. Release noises after held clean notes.
- Sax: legato notes start 70 ms into the recording (no tongue), a breath before phrases, vibrato
  under the note after 0.28 s, a scoop after a leap, long notes swell, timing 4 ms late ±7 ms.
- Brass: each chord note its own trumpet (Bb3 and up) or trombone, ±8 ms and ±6 cents; notes of
  0.55 s or more use the held recordings. `T:` steps now get a length (`len`) in `hitStep`.
- Strums in swing time: down on the beat, up on the swung off-beat (`hitStep` passes `sub`, the step
  within the beat, and `div`), so four-to-the-bar rhythm guitar is all down-strokes.
- "Clocking In" (big band, an original swing blues) tests it hardest: `harmonise()` in songs.js
  turns one written sax line into four (the lead, the next two chord tones below it, and the lead an
  octave down), each its own player with its own pan, so each gets its own legato and breath. Up to
  64 tracks a pattern now (four saxes playing several notes each made 55).
- Saxes (round 11, from Sam's listening test): altos use Weresax's condenser takes, tenors (`X:`)
  VCSL's plain tenor with vibrato added; only the first sax part heard in a song gets vibrato (section
  players play straight). Big-band section: two altos over two tenors, "drop 2" voicing.
- Bass (round 12): Growlybass (a Jazz bass, direct; its file names are written an octave above how
  a bass sounds) or Meatbass (double bass, plucked) through a bass rig: compressor, then per style
  more lows, a dip around 700-750 Hz, the top rolled off (Sam, a bassist: the old bass lacked low end
  and was too strong in the middle and top). Styles: fingers, pick, muted (the library's muted notes),
  growl (a driven copy of the upper half blended in), upright. Release noises after held notes.
- The rig (round 12): each song sets bass style and tuning, guitar amp and tuning (`state.rig`, saved;
  four choices under the song on the pad). Tuning sets the lowest string: lower notes go up an octave,
  and drive-guitar power chords sit as low as the tuning allows. Guitar amps: British crunch, high
  gain, bright clean and funk clean (both compressed), jazz (warm, top rolled off).
- One seeded random generator, so a render is the same every time. A whole song renders in about
  20 s here. Studio MP3s in `share/songs/studio/`. Levels matched to the live sounds by measuring each
  sound alone in both versions (the first pass had the sax 9 dB and the strum 7 dB too loud).

### Pixel animations (round 10, `pixel.html`, `src/pixel/`)
Scenes drawn in code on a 192×108 canvas scaled up with `image-rendering: pixelated`, moving with a
song played live by the drum pad in its own (early-2000s) sound. The page runs its own drum machine
made with `createDrumMachine(sound, { keep: false })`, which never reads or saves the groove kept in
the browser. `preload()` now returns a promise, so the page waits for every recording first.
`stepEvent()` (pixel.js) turns each step the machine plays into what sounded (kick, snare, hats,
crash, bass note, lead note, chord, picked notes, the section) and the scene reacts to it.
- "Last Train Home": city, tunnel (pre-chorus), bridge by the sea with fireworks on crashes (chorus),
  light streaks (solo), sunrise (key change), a station (end). Poles on the kick, windows on the snare,
  stars on the hats, the pantograph sparks.
- "Tapping on Glass": rain on a window; each tapped note a drop (pitch sets how far across), the clean
  tune runs down the glass, bass pulses the city lights, the cat's tail on the snare, stops freeze it,
  the end stops the rain and shows the moon. 16-colour palette, Bayer dithering for shades.

### Pixel videos and labels (round 17, `src/pixel/film.js`, `tools/pixel_video.mjs`)
- The film does not play the song: it rebuilds the step times the drum pad's render uses (first step
  at 0.05 s, step = 60 / tempo / 4, or / 3 in swing bars, every second sixteenth pushed late by swing)
  and feeds the scene each step's events as the frame clock passes them, at 30 frames a second. The
  studio MP3 is then laid under it, so hits line up without any audio analysis. Length = steps + 3 s tail.
- Frames are 192x108 PNGs out of the page in batches of 300, scaled 10x with `flags=neighbor`
  (pixels stay square), x264 `-tune animation`, AAC 192k. About 4,300 frames for a 2.5 minute song.
- `labels()`: a 3x5 font (M, N and W wider), drawn at 2x for titles. Plates are solid with a coloured
  underline and a checker shadow, no see-through. `P.glow()` makes glows from Bayer dots instead of
  alpha (alpha circles turned muddy on the dark blues). `P.note()` draws a music note.
- Notes now carry their track's pan (`ev.notes[].pan`), so a scene can tell the left player from the right.

### Detailed pixel scenes (round 21, `src/pixel/hd/`)
- 384x216, scaled 5x. Colours come from ramps in `kit.js`; shades are dithered steps between ramp
  neighbours, see-through only for glows, light beams and fades between times of day.
- `P.sky(key, ...)` builds a dithered gradient once into an OffscreenCanvas and reuses it each frame;
  scenes crossfade two cached skies with alpha. Static parts (terraces, park, wall, barn) are cached too.
- `P.reflect(waterline, depth, t, amp)` copies rows above the waterline into the water, flipped, each row
  shifted by a slow sine (d * 0.3; faster turned windows into zigzags), then the water is tinted on top.
- Darkening a cached picture for night: copy it and fill with `source-atop`, or the darkening shows as a box.

## phone.html
On a phone (coarse pointer, small screen) `index.html` sends you to `phone.html`: a still of the room
and the list of what is in it from the same snapshot. `?desktop=1` skips that.

## Sound
WebAudio only, after "Enable sound", and only tied to events: footsteps, the switch, pages, a glass
clink, seed, a drawer, the monitor, the flight, the boot, the drum pad. Silent at rest. The drum
pad's two sampled kits are the only recorded sounds.

## The mixer and real amps in the page (round 14)
- `src/os/mixer.js` draws the mixer; `drums.js` holds the mix (`state.mix`, by group key: `dr:kick`,
  `D:`, `R:L`...). `hitStep()` reads it for every hit: a group's mute/solo, a level in dB on the
  track's level, pan and reverb added to the track's own, the sound's kind swapped (`R:440` -> `X:440`),
  12 semitones per octave, and `o.amp` ({ choice, drive, tone }) for the studio pass. An empty mix is
  the old path. `render({ rate, mix, bars, cache })`: the export renders one group at a time at 48 kHz
  and shares decoded recordings between renders (`createSound({ cache })`), which halved the time.
- `src/os/nam.js`: NAM WaveNet (file format 0.5, not gated, kernel 3, no separate head) by hand.
  Per layer: dilated causal conv + input mixer, tanh, 1x1 residual, tanh summed into the head; each
  layer array's head mixed down and carried into the next. Weights per Conv1d: weight (out, in, k)
  then bias. A 7/6 rational tanh (four times quicker than `Math.tanh`). Starts from rest: silence the
  length of the receptive field is run first and dropped (biases make rest not zero; without this the
  first 2000 samples were off). Silent blocks restore that rest state and write its output: exact.
  About 1.2x real time per channel in one core; the export runs channels in a pool of workers.
- `src/os/amps.js`: amp choices. To add one: its `.nam` into `tools/studio/nam/`, a line in
  `AMP_CHOICES`; for a new song amp setting, a line in `SONG_AMPS` (mirrors `AMPS` in render_nam.py).
- `src/os/mixdown.js`: the export, the same steps as render_nam.py; master = gated RMS to about -13 dB,
  then a 3 ms look-ahead limiter at -1.5 dB. MP3 by lamejs 1.2.1 (`src/vendor/lame.min.js`, LGPL 3).

## Mistakes fixed
- The dust read the sun's shadow map in its vertex shader. Fine in software, but Sam's Intel chip lost its graphics.
  Read shadow maps in fragment shaders only, and try a round on a real chip before it goes on `main`.
- The chord called "A minor" on the drum pad was A major (C sharp); it is named A major now, and a
  real A minor took its place on the pads.
- Headless Edge counts as a phone (coarse pointer), so two light bakes sat on `phone.html` for
  2½ hours each and saved nothing; a `?bake=` page now skips the phone redirect.
- The panel's width is content-box: 660 px plus padding ran off narrow windows; it is 628 px now.
- The room ignored every key from an `<input>`, so Esc did nothing with the keep-playing switch
  focused; only text fields are skipped now.
- A global `.bar` style (the OS top bar) took over every fourth drum step, which had a `bar` class
  for the gap between beats; it is `grp` now.
- `.mjs` was served as text/plain by Python's server on Windows, so the module failed: the vendored
  Wada game is now `wada-game.js`.
- The glide's finishing callback read the glide after clearing it, so panels never opened.
- The tent calendar's date was printed on the face turned away from the chair.
- The arcade's picture sat 5 cm behind its solid bezel: the screen quad can now sit apart from its
  lid (`screenOut`, `screenTilt`), which does not change the baked layout.
- An author `display` rule undid the `hidden` attribute: the page has `[hidden] { display: none !important }`.

## src/os/sheets.js – Sheets and Cells XP
A spreadsheet program on the computer, whose first sheet runs Cells XP: an XP-style desktop where
each pixel is a cell (72 x 46). One canvas draws everything, back to front: `fill()` paints blocks of
cells and records a formula for each cell, `text()` writes on top, gridlines go over the lot. Clicks
use the hit list from the last frame, topmost first. Minesweeper, Notepad (a letter per cell, typed
through a hidden textarea), Paint, My Computer (drives lead outwards), Control Panel. Other sheets:
system, apps, registry, budget ("Look busy"). Full notes in Fable-test `builds/05-studio/TECHNIQUES.md`.
