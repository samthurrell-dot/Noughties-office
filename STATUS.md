# Status

Last updated: 15 Dec 2026

## Done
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

## In progress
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
- Loading takes about 30 s on this PC (five 2048² light PNGs, the props canvas): look at smaller or
  combined images, or show the room before every layer is in.
- Frame every close view at a few window sizes; check Tab tour and M list end to end.
- Snow/rain/night stills; tune the daylight exposure against the bake.
- A new still for `share/og.jpg` and the phone page.
- Map pins: Paris and Orlando visited (done). Wallhold, Undergrowth, Chivereen and Rufus have no
  public page yet (see docs/plan.md); add a link to the snapshot when one is published.
