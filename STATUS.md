# Status

Last updated: 22 Dec 2026

## Done
- [x] **Sheets and Cells XP brought back (22 Dec)**: the spreadsheet with an XP-style desktop made of cells is on the computer in both `main` and `next/`. Try `?view=os&app=sheets`. See ROUNDS.md.
- [x] **Round 14, NOT yet the main room**: it is on branch `wip/light2`, with a copy in `next/` on `main` for Sam to
  try. New light bake made outside the browser, live sun patch, reflections,
  clouds, Stockport Viaduct and trains, `P` for a link to a view. Checks in `tools/checks`. See ROUNDS.md.
- [x] Round 13 guitar playing: strokes down and up, three takes, palm mutes (default `ring`, Sam's pick
  with `light`), leads above D6 an octave lower. Clips in `listen.html`. See ROUNDS.md.
- [x] Copied build 05 ("The studio") from Fable-test (`main` here is that copy and runs).
- [x] Sam's notes in `docs/ideas.md`; the plan in `docs/plan.md`.
- [x] **Round 2, merged into `main`**: the walkable room. Four walls of things (`src/room.js`), five
  baked light layers, props from the snapshot (`src/props.js`), walking (`src/walk.js`), a panel for
  each thing (`src/panels.js`), the lava lamp with colours (`src/lava.js`), sky and weather for the
  hour (`src/sky.js`), the window feeder (`src/feeder.js`), a phone page (`phone.html`).
  Checked in the browser: every wall, the panels, the lava colours, the feeder, and the full
  16-sample bake by day (13:00) and at night (21:30).
- [x] Rebake with the sky stored 8× stronger (13 Dec, 16 samples, 9½ minutes with the PC to itself).
  Checked by day with the lamps off and at night. A `?bake=` page now skips the phone redirect,
  which had sent two headless bakes to `phone.html`.

- [x] Rounds 3-5: the drum pad. Editable tracks, sampled LinnDrum and CR-78 kits, a drum machine on
  the desk, keep playing when you leave; time signatures, song mode and the sample song "Neon Rain"
  (pick "Play the song", then "Load a song…"); "Save as a sound file" makes a WAV, and
  `share/neon-rain.mp3` is the song rendered.
- [x] Round 7: real instruments on the drum pad (bass guitar, piano, strings, guitar, brass, sax, a
  real drum kit, plate and gated reverb) and "Neon Rain (real band)", `share/neon-rain-real-band.mp3`;
  "Save as MIDI" (both songs are in `share/` as .mid).

- [x] Round 8: the drum pad on its own page (`drumpad.html`, phone and desktop) with a song library:
  eight new songs (prog rock, math rock, J-rock, complex jazz), MP3s in `share/songs/`; 16 patterns,
  32 tracks, more times (odd meters, swing, two-bar patterns), any chord as a sound, drive guitar,
  organ, electric piano. See ROUNDS.md.

- [x] Round 9: studio pass for guitar, sax and brass (`src/os/studio.js`, `sounds/studio/`), studio MP3s.

- [x] Round 10: pixel animations for Last Train Home and Tapping on Glass (`pixel.html`).

- [x] Round 11: sax listening test (`sax-test.html`), tenor sax added.

- [x] Round 14: a mixer on `drumpad.html` (mute, solo, level, instrument, octave, place, reverb; amp,
  drive and tone for guitars), mixes kept per song and by name, and "Export master" with the real amp
  models running in the page (`src/os/nam.js`, `mixdown.js`, `amps.js`, `mixer.js`). Unheard by Sam.

- [x] Round 16: `drumpad.html` in tabs (Songs, Mix, Play live, Build), Live / Studio switch on the player,
  pads with the song's own sounds and Record, and `window.drumpad` commands for AI models
  (`docs/drumpad-for-models.md`). Unheard by Sam.

- [x] Round 20 (20 Dec): held notes and tuning for every recording; Iowa recordings (`sounds/iowa/`, public) for
  trumpet, trombone, horn, tuba, winds, solo violin/viola, cello, bass in the studio pass. All 20 public studio MP3s in
  `share/songs/studio/` re-rendered 22 Dec without the private Philharmonia files; Sam's copies (with them) in
  project files `studio-versions-22dec/`. Black Tie guitar amp pick pending (clips A-E). Unheard by Sam. PR 11.
- [x] Round 19 (20 Dec): studio piano is VCSL's Steinway B (3 strengths), studio brass plays as a two-player section,
  spy guitar darker, brass in the hall with the orchestra. Other songs' studio MP3s not yet re-rendered with the new
  piano/brass. Unheard by Sam. Same branch, PR 11.
  Then Philharmonia recordings for PRIVATE renders only (`sounds/private/`, never committed; rebuild with
  `tools/studio/prep_phil.py` from github.com/skratchdot/philharmonia-samples, or unpack Sam's project-files copy).
- [x] Round 18 (20 Dec): an orchestra on the drum pad (`sounds/orch/`, new kinds, `/` stop mark) and four style
  pieces in `src/os/scores.js`: Applause for the Understudy (Fall Out Boy style), Black Tie, Cold Steel (Bond
  style), Duel on the Bridge of Sparks and The Last Light of Aurelia (John Williams style). Studio MP3s in
  `share/songs/studio/`. Unheard by Sam. Branch `claude/project-thread-yuage0`. See ROUNDS.md.

## In progress
- Round 21 (22 Dec), branch `claude/project-thread-hh8gv5`, on top of PR 11: Seven Wrong Doors and Lydian Clockwork
  rewritten in 4/4 with clear tunes, Seventeen Ways Home given pauses. Second versions after Sam's first listen (21b). Waiting for Sam's ears. See ROUNDS.md.
- Round 14, twin-lead metal package (branch `claude/project-thread-ffq22r`): song "Harbour of Ashes"
  (`src/os/packs.js`), amp choice `twinlead`, clips in `share/audition/twin-lead/` and `twin-lead-4/`. Sam picked rhythm amp D
  (OD808 into 6262 lead); round 14d (an intro that hints at the hook, then builds); Sam: "the song sounds good" (19 Dec). See ROUNDS.md.
- Round 15 (songs): five new, easier songs (Paper Boats, Sunday Kitchen, Harbour Lights, Long Way Round,
  Rusty Gate) written in two-bar phrases so sections do not loop one bar. In the song library;
  studio MP3s in `share/songs/studio/`. Sam liked the second versions (19 Dec); see ROUNDS.md.
- 17 Dec: Sam reports about 50 frames a second on his tablet. The laptop that crashed is a different machine and is still
  to be checked (an ordinary browser will do; the Claude app's own browser there still has its graphics off).
- **Round 14 needs one look on a real computer before it becomes the main room.** On Sam's PC (Intel UHD, in the
  Claude app's browser) the first version lost its graphics 36 s in. Traced to the glass-and-dust stage; the glass
  was unchanged, so almost certainly the dust reading the shadow map in its vertex shader. That read has moved to the
  fragment shader, and if the graphics ever stop, the next visit is plainer (`?plain=0` undoes it). The fix has not run on
  that chip: the crashes turned the app's graphics off until it restarts. To check: open `next/?fps=1` for a few minutes.
  If good, merge `wip/light2` into `main` and delete `next/` and `blank.html`. If not, time each stage with `?hold=1`
  and `R.onStep` (see `draw` in `src/render.js`). Measured there at 320x240: walls 3 ms, view outside 0.2 ms, six reflection
  faces 15-20 ms (normally one at a time).
- Studio guitar realism (see `docs/handover-studio-sound.md`): Sam judged every guitar clip still synthetic.
  Real amp models now work (round 13): `tools/studio/namrun.py` runs a guitar through a Neural Amp
  Modeler capture (needs `pip install torch neural-amp-modeler==0.10.0 "setuptools<81"`); studio option
  `guitarDI` renders guitars with no amp, takes hard left/right; `nam_audition.py` (solo clips) and
  `nam_band.py` (each guitar part through the amp, matched in level, mixed with the band). Captures in
  `tools/studio/nam/` (GPL v3). Sam's ears: the Marshall JVM OD2 just edges the Bugera 6262; both work
  for the rock chords and leads. MP3 path only; the pad's Studio button keeps the WebAudio amp.
  `tools/studio/render_nam.py` makes every studio MP3 (15 Dec, all latest changes) with each guitar
  part through an amp model chosen by the song's rig: high gain (Seven Wrong Doors, Last Train Home)
  Marshall JVM OD2; other drive parts Bugera 6262 crunch; clean parts Marshall JVM clean (with a
  compressor for "clean", darker for "jazz"), funk Bugera 333 clean. Not yet heard by Sam.
- Round 13 (merged into `main`): Seven Wrong Doors riffs rewritten (riff with a
  different last chord each bar, pedal-note runs as fifths, new half-time, lead an octave lower),
  guitar now in standard tuning. Clips `share/audition/solo-gtr-SW1..8`, `band-SW5`, `band-SW9`
  (`tools/studio/audition4.py`). Sam: chords much better; single notes still synth-like (an amp/tone matter).
- (Sax picks applied: section C, solo alto 2 / tenor 3.)
- Nothing half-done. `wip/room` is merged into `main`.

## Next
- Sam to try the mixer and export masters; his ears decide the defaults. A mix code pasted into chat
  can be loaded with "Use code" in Saved mixes.
- Pixel animations for the other songs, if Sam likes the first two.
- Drum pad page: Sam to listen to the eight new songs (MP3s in `share/songs/`) and say which parts
  sound wrong; a way to stop a held note (a rest that silences); more songs in other genres.
- Drum pad: Sam to listen to "Neon Rain (real band)" (`share/neon-rain-real-band.mp3`) and say what
  to change; check live playback on his PC (the real band loads about 20 MB the first time); patterns longer than a bar; light the desk machine's pads in time.
- Time the load again on Sam's PC (it was about 30 s; the light files are half the size now).
- Sam to judge string clips Z1-Z4 in `listen.html`: is the simulated string better than the sampled one?
- Live trains, if wanted: Sam's own free key, put in Netlify (docs/trains.md). Never in the repo.
- Round the big plant's bare stems off, or give them leaves.
- Frame every close view at a few window sizes; check Tab tour and M list end to end.
- Map pins: Paris and Orlando visited (done). Wallhold, Undergrowth, Chivereen and Rufus have no
  public page yet (see docs/plan.md); add a link to the snapshot when one is published.
