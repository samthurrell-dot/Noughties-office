# Handover: the drum pad's realistic "studio" sound (14 Dec 2026)

For Claude Code (or any model) picking this up. Read `AGENTS.md`, `STATUS.md`, `ROUNDS.md` (rounds 8-12)
and `TECHNIQUES.md` first; this file is the story and the plan for the sound work.

## The aim
Sam (who used to play bass) wants the drum pad's songs to sound like real players, not "Guitar Pro in
2004". Two sounds, both kept:
- **Live sound** (`src/os/drums.js` `band()`): light, plays in real time in the browser. Sam likes it
  for pixel-art pieces. Do not change it without asking.
- **Studio sound** (`src/os/studio.js`): slower, offline, used by the pad's "Studio version" button
  and for the MP3s in `share/songs/studio/`. This is where realism work goes. It may take longer to
  render; it does not need to play live.

The judge is Sam's ears. Models cannot hear; measurements only catch levels, clipping and errors.

## Where things are
- `src/os/songs.js`: the song notation (`M()`, `D()`, chord names, `harmonise()`, `saxSection()`), the
  11 songs, and `RIGS` (each song's bass style/tuning and guitar amp/tuning).
- `src/os/studio.js`: the studio pass. Recordings per instrument, round-robin takes, strength layers,
  guitar amp model (WebAudio), bass rig, sax and brass players, seeded randomness.
- `src/os/drums.js`: the machine; `render({ studio })`; `state.rig` and the rig selects on the pad.
- `sounds/studio/`: about 40 MB of CC0/open recordings, `index.json` lists them as note-layer-take.
  Credits in `sounds/CREDITS.md`.
- `tools/studio/`: the scripts used this session (sample preparation, renders, solo-stem levels,
  listening-test clips, and `namrun.py`, the unfinished amp-model runner).
- Listening pages: `sax-test.html`, `listen.html`. Clips in `share/audition/`.
- `drumpad.html` (the pad on its own page, song library, phone friendly), `pixel.html` (pixel
  animations for two songs).

## What has been tried, and what Sam heard
| Area | What was done | Sam's verdict |
| --- | --- | --- |
| Songs | 8 new songs (prog, math rock, J-rock, complex jazz) + "Clocking In" (original big band) | "The musicality is really quite good"; "Tapping on Glass" a highlight. Riffs in "Seven Wrong Doors" not the strongest |
| Live guitar/wind | Tonejs-instruments samples | Synthetic, like early-2000s Guitar Pro; fine for pixel art |
| Studio guitar, round 9 | Emilyguitar (direct) through a WebAudio amp: two tanh stages, made-up 4x12 cabinet curve, double-tracked | "Definitely a lot better" in the mix |
| Sax, round 9 | Weresax alto, 4 altos in close harmony | Sounded like a harmonica |
| Sax, round 11 | Tenor (VCSL), condenser alto, drop-2 voicing, vibrato on lead only | Picked section C (2 altos + 2 tenors, spread); single sax 2 (condenser alto) and 3 (tenor) both good. Applied |
| Bass, round 12 | Growlybass (Jazz bass, direct) + Meatbass (double bass) through a bass rig | Fingers good; pick quite good (a bit bright, now toned down); muted good but quiet (raised); growl twangy (reworked, not re-heard); upright good; electric under jazz synthetic |
| Guitar alone, round 12 | Solo clips at one loudness | **All still clearly synthetic.** Amp clips SA1-3: SA3 (the original crunch) best; all downstrokes is obvious. Tunings ST1-3: crushed, noisy, "not in a good way". Lead SL1: an octave too high (beyond a real guitar), though pickup/string noise was nice. Clean tapping SC1 (bright) beats SC2 (jazz). Funk chops SF1 still synthetic |

### Measured but not judged by ear
Levels by soloing each instrument per section (`studio_stems.py`), against the live sound. Rules of
thumb found: browsers normalise a ConvolverNode by ~28 dB for a short response (`normalize = false`);
tenor recordings sit ~4 dB under the alto; electric bass about 1-4 dB above the old bass now.

## Next steps, in order
1. **Guitar: real amp models (in progress).** Plan: render each guitar part "direct" (no amp, one
   take per channel), run it through a Neural Amp Modeler capture of a real amp and cabinet, mix back.
   Captures: `github.com/pelennor2170/NAM_models` (GPL v3, fine for a public repo with COPYING);
   the "-Cab" full-rig ones by Phillipe P: Marshall JVM (clean CL-GR, high gain OD2-RD), Bugera 333
   (clean, crunch, lead), Bugera 6262 (crunch, lead). Status: `pip install neural-amp-modeler==0.10.0`
   works; the package's `__init__` imports tkinter (absent), so `namrun.py` loads `nam.models` only.
   0.10.0 has no `init_from_nam`; build `nam.models.wavenet.WaveNet(**config)` from the .nam file's
   `config` and call `import_weights(weights)` (check the 0.10 signature; newer 0.13 cannot read these
   0.5.0-format files). Then: add a `guitarDI` studio option that skips `amp()` and pans takes hard
   L/R, render, process each channel, mix. This works for MP3s only (Python); the pad's Studio button
   keeps the WebAudio amp. First make a proof on the "Seven Wrong Doors" riff and let Sam judge.
2. **Guitar playing.** Alternate down/up strokes on 8ths and 16ths for `D:` (up: strings high to low,
   lighter, shorter spread); use all three Emilyguitar takes; more variation per hit. Move lead
   guitar lines (`R:`) down an octave where they pass about D6 (Last Train Home, Summer Static).
   Funk chops: real muted strums (Emilyguitar `noises/muted*`), up/down, a compressor.
3. **Riff writing.** Rewrite the "Seven Wrong Doors" riffs (Sam: progression not the best).
4. **Re-render** all studio MP3s once guitar and bass picks are settled (`tools/studio/render_studio.py`).
5. **Pixel animations** for the other songs, if Sam likes the first two.

## How to work
- One change, then a listening test: solo clips of each instrument at one loudness (`loudnorm`), plus
  in-band clips. Sam asked for solo clips: in the mix the bass hid the guitars.
- Send Sam MP3s as files (he is on his phone), and keep a page with the clips in the repo.
- Never claim something sounds good: say what was measured, and that it is unheard.
- Licences: CC0, CC-BY or GPL recordings and models can go in the public repo; paid libraries
  cannot (their output, as MP3s, is fine). See `docs/better-sounds.md` for paid and plugin options
  (Modo Bass 2, SWAM Saxophones, Ample Sound, Spitfire LABS), which need a DAW on Sam's PC via the
  pad's "Save as MIDI".
- Testing: serve the repo (`python3 -m http.server 8765`), drive it with Playwright and Chrome;
  renders use OfflineAudioContext and take 10-30 s a song.

## "Other ears": models that can listen
Models that accept audio and can be asked about it (check current names and prices before use):
- **Google Gemini** (API and app): audio understanding, including music. Sam already uses Gemini,
  so he can drop an MP3 in and ask.
- **OpenAI** audio-capable models through the Responses or Chat Completions API.
- **Qwen3-Omni** (open weights; a "Captioner" variant describes any audio in detail) and Qwen3.5-Omni
  (Alibaba Cloud).
- **NVIDIA Music Flamingo**, a music-specialist audio-language model (non-commercial research licence).
Suggested use: give the model a solo clip plus a real recording of the same instrument, and ask
structured questions ("score realism 1-10; name the three things that give it away; is the
distortion fizzy, is the attack repetitive, is the low end thin?"). Treat answers as a second opinion,
not a verdict; check them against Sam's ears first (do they agree with his picks above?).
