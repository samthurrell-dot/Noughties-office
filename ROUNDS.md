# 05 – the studio: rounds

A studio at dusk you can visit: a desk with a wide curved monitor and a laptop, a key light, a
microphone arm, shelves with one object for each build in this repo (a click opens its card), a
floor lamp, plants, a window over a lake and hills. A moment after load the monitor flickers on
like a tube. A click on it flies the camera into the screen, into Studio OS: a boot, a desktop,
a dock and windows that drag, resize and stack (notes, terminal, paint, drum pad, a patch-cable
puzzle, videos of the builds, settings with wallpapers).

## v1 (5–6 Dec 2026)
The room, Studio OS and the live renderer were built first with flat light (`?flat=1`). The light
bake on the graphics chip lost the WebGL context on this PC, so the bake moved to the CPU: a path
tracer in Web Workers against the room's own primitives, per atlas texel, direct light from the
lamp, the LEDs, the monitor and the dusk sky, and bounces.

Fixed during v1, each seen in a still: the first bakes were speckled. The edge-aware filter
weighted neighbours by straight-line distance with a fixed width, so coarse charts were never
smoothed. It now weights by distance off the texel's plane (and a wide distance limit), with
four light samples at each first hit. Shipped bake: 32 passes, 24 minutes on this PC's CPU.

## Round 1 (6 Dec 2026)
No words from Sam yet on this build.

**Three weakest things**
1. The mini-OS never left its boot screen: `#os .boot { display: grid }` undid the `hidden`
   attribute, so the boot covered the desktop for ever and nothing in the OS could be clicked.
2. Speckled light in the room (above).
3. No share pictures, notes or home card.

**What changed:** a page-wide `[hidden] { display: none !important }`; the new bake; share images.

**How it was checked** (headless Edge, Intel UHD 615)
- First minute, fresh profile, 1280×720: picture 0.4 s after the page was ready, no black spans,
  no stills over 0.5 s, no frame gaps over 100 ms, no errors.
- 1920×1080: 45 fps, adaptive resolution settled at 0.86.
- Real clicks: the monitor at 2.5 s flies in and shows the desktop by 4.5 s; the dock's terminal
  opens and `help` lists the commands; all seven programs open from the dock, with no page errors;
  a drag in Paint leaves a stroke.

**Not done or not confirmed**
- Phone at 390 px; the card on each shelf object; flying back out; the drum pad and synth by ear.
- The desk view looks at the back of the chair; the key light's box stands in front of the window;
  the keyboard is two plain blocks.

## Round 2: the walkable room (13 Dec 2026, branch `wip/room`)
The studio became the noughties office from Sam's notes: four walls of things, walked round in
first person, each thing with a close view and a panel, filled from a dated snapshot of his Notion
(`data/snapshot-2026-12-07.json`, private things left out).
- **Weakest before:** one fixed view; the only things to do were the shelf cards and the computer;
  the light was frozen at dusk.
- **What changed:** walking and close views; 25 things with panels (ledger, calendar, the Daily Wada,
  bar with "mix me something", bookcase, sill and the garden this month, idea board, postcards, map,
  games, arcade, art drawers with a colour wheel, plaque with other snapshots, door, guestbook, visitor
  counter, dust sheet); props from the snapshot lit by the bake; five light layers mixed live; a lava
  lamp you can recolour, whose light on the walls changes with it; the sky, sun and weather for the
  real hour in Stockport; frost, rain and snow; a window feeder with local birds; a phone page.
- **Three weakest now:** the light still needs its full bake checked by eye; the close views have
  not all been framed at several window sizes; the birds are flat silhouettes.

## Round 3: the drum pad (13 Dec 2026)
Sam found the drum pad's sequencer could only switch the four fixed rows' steps on and off.
- **Weakest before:** four fixed rows; no way to add, change or remove a track; one coded kit.
- **What changed:** tracks you add, remove, copy, move and edit (sound, level, pan, tuning, mute,
  solo); loud steps; drag-painting; four patterns that switch on the bar; swing; five grooves; a
  steadier clock; two public-domain sampled drum machines (LinnDrum LM-2, CR-78) beside the coded kit,
  also on the pads.
- **Checked:** in the browser with real clicks: editor, add, remove, random, pattern copy and queued
  switch, Space to stop, the samples loading; drag-painting with scripted pointer moves.
- **Three weakest now:** one bar of 16 steps only (no longer patterns or song mode); no way to save
  a groove as a sound file; not heard by Sam yet.

## Round 4: the drum machine on the desk (13 Dec 2026)
Sam asked for the drum pad to open from the desk as well as from Studio OS, and for the music to
carry on after leaving it, with a good control to switch that on or off.
- **What changed:** a drum machine prop on the desk that opens the drum pad in a panel; one shared
  drum machine behind both views; a "Keep playing when I leave" switch; a player in the corner while
  the beat plays on (Stop/Play, Open, ×); the laptop shows the pattern playing.
- **Checked:** with real clicks: the desk machine opens the panel; leaving with the switch off stops
  the beat, with it on the beat and the player carry on round the room and into the computer; the
  player's Stop, Play, Open and × work; W plays a pad rather than walking; Esc closes from the switch.
- **Three weakest now:** the desk machine's pads do not light up in time; still one bar of 16 steps;
  not heard by Sam yet.

## Round 5: time signatures, songs and "Neon Rain" (13 Dec 2026)
Sam asked for several time signatures, a way to move between patterns on their own to make a whole
song, and a sample song from the four-on-the-floor groove: 80s cyberpunk, between night-city
darksynth and Miami neon.
- **What changed:** a time signature per pattern (4/4, 3/4, 5/4, 6/8, 7/8); eight patterns with
  names; song mode with sections you name, fill with patterns, repeat, move, copy and jump to; loop
  or stop at the end; synth pads, arpeggios and leads; a reverb send per track; "Neon Rain", a 36-bar
  synthwave song; three grooves in odd times.
- **Checked:** in the browser, in the desk panel and the Studio OS window: the song plays through all
  six sections and loops (levels measured per section: chorus loudest, intro and outro about 10 dB
  under, nothing silent); jumping, looking at another pattern while the song plays, 7/8 (14 steps,
  beats at 4 and 8), repeats changing the length, the song stopping at its end with Loop off, and
  pattern mode unchanged.
- **Three weakest now:** not heard by ear (only measured); a song's patterns are one bar each, so a
  four-chord line takes two patterns; no WAV export yet.

## Round 6: the song as a file, and steadier playback (13 Dec 2026)
Sam found his PC struggled to play the song live and asked for it as an MP3.
- **What changed:** "Save as a sound file" renders the song faster than real time to a WAV;
  `share/neon-rain.mp3` (77 s, 192 kbps) made with Windows' own MP3 encoder; a limiter at the end of
  the sound chain (the song had peaked past full scale); the beat is planned 300 ms ahead, not 120;
  a slightly bigger audio buffer; pads use two voices, not three.
- **Checked:** the render (26-35 s for the 77 s song in a hidden browser pane), its peak (0.92, no
  sample over full scale), the MP3's frames (3230, 77.5 s); the button is there in the desk panel.
- **Three weakest now:** not yet heard by Sam; live playback not checked on his PC; the MP3 cannot be
  made from the page itself (WAV only).

## Round 7: real instruments (13 Dec 2026)
Sam liked the MP3 and asked how far the music could go towards real instruments rather than synths,
and what he could buy to go further.
- **What changed:** recorded bass guitar, piano, violins, electric guitar (strum and picking), brass
  and sax as sounds on the drum pad; a real drum kit with five strengths per hit; a recorded plate
  reverb and a gated reverb for the kit's snare and toms; "Neon Rain (real band)" and its MP3
  (`share/neon-rain-real-band.mp3`); files fetched six at a time. About 26 MB of recordings, all free
  licences with credits in `sounds/CREDITS.md`.
- **Checked:** the render (17 s; peak 0.94, nothing over full scale; verse and chorus 0.16 rms, intro
  0.06), every track's level soloed, 87 files loaded with no failures, the real kit on the pads, the
  song playing live in the desk panel without errors.
- **Then:** "Save as MIDI" for taking a song into a music program (see TECHNIQUES.md); both
  versions of Neon Rain saved in `share/` as .mid.
- **Three weakest now:** not heard by ear (only measured); the strings are one violin doubled, not a
  section, and the sax and guitar have one recording per note (no strengths or slides between
  notes); everything is sampled at one strength, so loud and soft notes differ only in level.


## Round 8: the drum pad page and a song library (14 Dec 2026)
Sam asked for the drum pad as a page of its own, outside the room, with more songs across genres:
prog rock, math rock, J-rock and complex jazz.
- **What changed:** `drumpad.html` (works on a phone): a song library by genre with Play, Open in the
  pad and MP3, the full pad, a player along the bottom. Eight new songs: "Cathedral of Gears" and
  "The Lantern Keeper" (prog rock), "Tapping on Glass" and "Seven Wrong Doors" (math rock), "Last
  Train Home" and "Summer Static" (J-rock), "Seventeen Ways Home" and "Lydian Clockwork" (complex
  jazz). To make them possible: 16 patterns and 32 tracks, 14 more times including 11/8, 13/8, 15/16
  and swing, two-bar patterns, any chord or note as a sound, drive and lead guitar, clean guitar,
  organ, electric piano and a big synth lead. A link to the page from the drum machine panel and from
  the phone page. MP3s of all eight in `share/songs/`.
- **Checked:** every pattern's length and track count; each song loaded on the page with nothing
  dropped and rendered with no errors (peaks 0.90-0.96, nothing over full scale); levels per sound per
  section; MIDI files read back (lengths match the pad, time signatures right); screenshots at phone
  and desktop size; the room still loads and opens the drum machine.
- **Three weakest now:** not heard by ear, only measured: the songs were written in notation and
  checked by numbers, so a wrong-sounding note or a clumsy part is possible; the drive guitar is a
  clean recording pushed through a clipper, so it is a fair crunch rather than a real amp; held
  notes cannot be stopped early (a rest lets the last note ring on), so staccato lines rely on the
  next note.

## Round 9: the studio pass (14 Dec 2026)
Sam: the guitars and wind sound synthetic, like early-2000s Guitar Pro or a pixel-art game; good for
that (keep it), but he wants a more realistic version, even if it is slower to make.
- **What changed:** "Studio version" button on the drum pad; `src/os/studio.js`; 18 MB of CC0
  recordings in `sounds/studio/`; studio MP3s of nine songs on the drum pad page.
- **Checked:** each sound measured alone, live against studio, per section; spectrograms of the
  guitar, sax, brass and lead alone (no clicks, notes end cleanly, echo tails); every song renders
  with no errors and nothing clipping.
- **Three weakest now:** still not heard by ear, only measured; the cabinet is a made-up curve, not
  a recorded cabinet; sax slurs reuse the middle of a tongued note, which is close but not a real slur.
- Later the same day: "Clocking In", an original fast big-band swing blues (Sam asked for a cover
  of a film theme as the ultimate test; a cover would copy a copyrighted tune, so this is a new piece
  in the general big-band style instead). Four-part sax section, brass answers, four-to-the-bar
  guitar, walking bass, sax solo over brass backgrounds. Tracks per pattern raised to 64.

## Round 10: pixel animations (14 Dec 2026)
Sam: the live sound suits pixel art; make mini animations for the songs, starting with one or two.
- **What changed:** `pixel.html` with "Last Train Home" and "Tapping on Glass"; a Watch link on their
  song cards; `createDrumMachine(…, { keep: false })`.
- **Checked:** both played through in a headless phone-sized browser, jumping to each section and
  screenshotting it; no errors.
- **Three weakest now:** only two songs; the train is small on a phone held upright (better sideways
  or full screen); on a slow phone the live band sound can stutter, which the animation cannot hide.

## Round 11: a sax listening test (14 Dec 2026)
Sam: the saxes still sound artificial; in Clocking In the section sounds like a harmonica (four altos
close together, all with the same vibrato, is close to how a harmonica sounds). He offered to pick by ear.
- **What changed:** VCSL tenor sax (plain and with its own vibrato) and Weresax's condenser takes;
  a tenor sax sound (`X:`); studio options for which alto, which tenor, and vibrato for every player
  or the lead only (now the default: condenser alto, vibrato on the lead); `saxSection()` can mix
  altos and tenors and spread the chord ("drop 2"); MIDI channels now go only to the instruments a
  song uses. `sax-test.html`: four section clips (A-D) and four single-sax clips (1-4).
- **Sam's picks:** section C (two altos, two tenors, spread out, vibrato on the lead only); for one
  sax both 2 (alto, condenser mic) and 3 (tenor, vibrato added in code). Applied: Clocking In's section
  and its sax solo (now tenor), Lydian Clockwork on tenor, Seventeen Ways Home and Neon Rain (real
  band) on the condenser alto. Tenor recordings lifted about 4 dB to sit with the altos. Studio and
  live MP3s of those songs rendered again.

## Round 12: real basses, and a rig per song (14 Dec 2026)
Sam (a bassist): the bass now stands out as artificial, lacking low end and too strong in the middle
and top; guitars and bass should have styles and tunings to fit each song.
- **What changed:** Growlybass and Meatbass in `sounds/studio/`; a bass rig in the studio pass; the
  rig per song (bass style and tuning, guitar amp and tuning) with choices on the pad; `listen.html`
  with 13 clips (bass style, upright vs electric, guitar tuning, guitar amp).
- **Waiting on:** Sam's picks; then the studio MP3s get rendered again.
- **Weakest:** no slap (no free slap recordings found); bass slides and hammer-ons not done yet.
- Later: Sam's first picks: fingers good; pick good but a touch bright; muted good but too quiet;
  growl twangy; upright good, the electric under jazz still synthetic. He asked for each instrument on
  its own (in the mix the louder bass hid the guitars). Changed: pick less bright, muted louder, growl
  darker, bass about 2 dB lower. 15 solo clips added at the top of `listen.html`, all at one loudness.
- Sam on the solo guitar clips: all still clearly synthetic (SA3 best; all downstrokes obvious);
  tunings crushed and noisy; lead an octave too high; SC1 better than SC2; funk chops synthetic.
  Started on real amp models (Neural Amp Modeler, GPL captures). Handover: `docs/handover-studio-sound.md`.

## Round 13: guitar playing (14 Dec 2026)
Sam on the solo guitar clips: all downstrokes is obvious; tunings crushed and noisy; lead an octave too high.
- **What changed (studio pass only; the live sound is untouched):**
  - Strokes follow the strumming hand: in sixteenths, down on each eighth and up between; in a run of
    eighths, up on the "and"; in swing, up on the swung note. For drive guitar (`D:`) and clean strums (`G:`).
    An upstroke starts from the top string, often misses the bottom one, is lighter and quicker.
  - Emilyguitar's third take of every note and release added (`sounds/studio/guitar/*-3.mp3`, levelled as
    takes 1 and 2); takes are picked at random, never the same twice running; every stroke a little
    different in strength and spread.
  - A new stroke stops the strings still ringing from the last one.
  - Palm mutes: fast eighths (under 0.19 s) are muted too; muted power chords are root and fifth only; a
    muted note dies away to near nothing (it held at -15 dB, which the drive brought back up as a wall).
  - Lead lines (`R:`): if a song's lead goes above about D6 (a guitar's top fret), the whole song's lead is
    played an octave lower (Last Train Home, Summer Static). `studio.prepare()` sees the song first.
- **Found:** the three tuning clips ST1-3 were the same notes (correlation 1.0): the riff never goes
  below E, so the tuning made no difference. The "crushed" sound was the riff itself: open chords back to
  back through high gain, the quietest tenth of the clip only 4 dB under the loudest. Now 18 dB.
- **Measured, not heard:** P1-P6 in `listen.html`. Lead pitch checked (F#6 now F#5).
- **Weakest:** funk chops (`C:`) unchanged; still the WebAudio amp (the amp-model work is separate).
- Sam on P1-P6: strums and especially the leads better than before; the chugs too muted, back to the
  blocky synthetic sound. Palm mutes now a studio option (`palm`: tight, mid, ring, light); muted notes
  keep all three strings, start bright at the pick and close down. Clips CA-CF. Default `mid` until Sam picks.
- Palm mutes again with the new riffs and the Marshall JVM capture (`tools/studio/nam_chugs.py`): clips MA-MF.
- Sam on MA-MF: C (ringing) and D (light) sound better. Default palm mute now `ring`; `light` stays an option.

## Round 14: a twin-lead metal band package (15 Dec 2026)
Sam asked for an amp or band package built around Avenged Sevenfold: sweeping, harmonised twin-guitar
solos and breakdowns with the bass up front. Style only; every part is new.
- **What changed (studio pass and MP3s; the live sound is untouched):**
  - New song "Harbour of Ashes" (`src/os/packs.js`), E minor, 168 bpm: twin-lead intro, galloping verse,
    chorus, solo with both leads a third apart (`harm()` works out the second line in the key, natural
    or harmonic minor), arpeggio sweeps in thirds, a half-time breakdown where the bass leads, then the
    guitars join it palm-muted. Leads kept at or below D6, so nothing is moved down an octave.
  - New amp choice `twinlead` ("Twin-lead metal") on the pad's rig menu; in the browser it is the
    high-gain amp. In `render_nam.py` an amp line can name its own lead capture, and a capture can be a
    pedal then an amp. Leads are now split by side (left or centre, right) and each goes through the
    amp on its own, so two leads never distort into each other. Older songs render as before.
  - Three more captures from the same GPL library: Bugera 1990 lead (a 5150-style amp), Bugera 6262
    lead, Maxon OD808 pedal.
- **Listening test (not yet heard):** `tools/studio/pack_audition.py`, clips in `share/audition/twin-lead/`.
  1: leads alone and rhythm alone through A Marshall JVM OD2, B Bugera 6262 lead, C Bugera 1990 lead,
  D OD808 into 6262 lead (all -16 LUFS). 2: band clips of intro, solo and sweeps, breakdown (Marshall),
  and the bass alone in the breakdown. Full song `share/songs/studio/harbour-of-ashes.mp3` (Marshall).
- **Weakest, before Sam's ears:** sweeps are sixteenths at 168 bpm (about 11 notes a second), slower
  than a real sweep; breakdown stab rings for the whole bar (held sounds last to the next note); no vocal line.
- **Sam on round 14 (15 Dec, full song on phone):** overall "really good"; the solo before the sweeps
  (a quick run) lost its emotional weight; crash should sound more like a crash, snare tighter, kick more
  prominent; wanted a longer version where the breakdown breathes. Amps: leads all alike; rhythm D
  (OD808 into the 6262 lead) more realistic.
- **What changed (round 14b):** solo rewritten with long, singing notes in thirds, a new Solo 3 that
  climbs to C and falls to D# into the sweeps (harmony below); kit for this song only: `crash-bright`
  (Sabian AAX 17), `snare-tight` (Pearl snare 2, short tail, less reverb), `kick-metal` (beater click lifted),
  kick louder; new Breakdown 3 (open chords, kick on every riff note); breakdown now 7 patterns (about 20 s);
  song about 2 minutes. `twinlead` amp: rhythm OD808 into Bugera 6262 lead, leads Marshall JVM OD2.
  Clips in `share/audition/twin-lead-2/`. Not yet heard.
- **Sam on 14b:** nice; crash needs more splash; the intro tune feels like the chorus, so make it a full
  chorus; breakdown and outro "really nice" (head-banging).
- **What changed (round 14c):** `crash-bright` now the AAX 17 crash with the pack's Zildjian A10 splash
  blended in (-3 dB) and +3 dB above 7 kHz. The intro tune is now "Hook 1/2" and starts every chorus: an
  eight-bar chorus of hook (Em C | D B), then the old chorus lines (C G | Am B, C G | D Em) with a second
  lead written out below. Clips in `share/audition/twin-lead-3/`. Not yet heard.
- **Sam on 14c:** don't open with the hook; build towards it, or hint at it first.
- **What changed (round 14d):** new "Intro" pattern: the hook's chords on strings and held power chords,
  one guitar playing only the hook's first notes slowly, kick, ride and floor tom; played twice, then the
  pre-chorus builds into the verse. The full twin-lead hook now first arrives in the first chorus. Verse 1
  and 2 folded into one "Verse" (the D-C-B ending and tom fill) to free the pattern slot. Song about 2 min.
  Clips in `share/audition/twin-lead-4/` (older 2 and 3 removed; copies stay in project files). Not yet heard.

## Round 14: light, and ideas from the Astra builds (16-17 Dec 2026)
Asked for: much better light, and as much as possible from the 17 builds in the Superposition video.
- **Changed:** a new baker outside the browser (real triangles, 9 bounces, about 128 light pixels a
  metre, 128 paths); a live sun patch that moves with the sun; live reflections; eyes that adjust; softer
  glow; dust in the sunbeam; real cloud shapes; Stockport Viaduct with trains; `P` copies a link to the
  exact view; new floor grain. The old browser baker is gone (it is in git history).
- **Where each idea came from:** tiny-step check (Afterlight), link to a spot, clouds (Cloud Lab), real
  building from its records, live-data window, simulated string. See `docs/trains.md` and TECHNIQUES.
- **Checked:** pictures by day, morning, night, cloud, rain and snow; `use.py` all pass (22 things,
  walking, lamps, computer); `steps.py` 40 places, no jumps; no page errors, no missing files.
- **Found on Sam's own chip:** it lost its graphics 36 s in, from the dust (see STATUS.md). Fixed, but the fix has not
  run on that chip yet, so this round waits in `next/`.
- **Not confirmed:** the fix, the speed and the look on Sam's own graphics chip; `?light=sharp` on a real chip; live train times
  (no key yet; sample data only); the four string clips and the faint train rumble are unheard.
- **Weakest:** the big plant's bare stems look like sticks; far corners are dim by day with the lamps off;
  arches shimmer a little at small sizes.

## Round 14 (drum pad): a mixer on the drum pad page (15 Dec 2026)
Sam asked for the studio songs back in the drum pad with a way to mute or solo tracks, change each
track's instrument, amp, settings and level, and export a new master to listen to.
- **What changed:**
  - `drumpad.html` has a **Mixer** above the pad. The song's tracks are gathered into groups (kick,
    snare, hi-hats, toms, cymbals, rhythm guitar, bass, lead guitar, piano...); single-line guitars
    with parts on both sides (twin leads) are two groups. Each group: mute, solo, level; under its
    name: instrument (another line, chord or bass instrument), octave, left/right, reverb, and for
    guitars the amp, drive and tone. Kept per song in this browser; named mixes; a "mix code" to copy.
  - Mute, solo, level, place, reverb, instrument and octave are heard live. An empty mix plays exactly
    as before (the live sound in `band()` is untouched).
  - **Real amp models in the browser** (`src/os/nam.js`): the Neural Amp Modeler WaveNet written out in
    JavaScript, run in Web Workers. Checked against `namrun.py` (PyTorch) on a test signal: the same
    output to about -75 dB. Silence is skipped exactly (the amp's resting state is put back).
  - **Export master** (`src/os/mixdown.js`): the render_nam.py method in the page: band without the
    guitars, each guitar group measured with the WebAudio amp, rendered direct, through its capture,
    its after-amp effects, set to the measured level, room and echo, then loudness and a limiter;
    saved as an MP3 (lamejs, LGPL, `src/vendor/`). "Quick listen" is the same without amp models.
  - `src/os/amps.js`: one table of amp choices (real capture + nearest WebAudio sound + effects).
- **Measured, not heard:** Seven Wrong Doors exported in the page with no mix changes against the
  studio MP3 from render_nam.py: within 1 dB in every octave band; -10 to -11 LUFS. Time for the
  whole 1-minute song with real amps: about 70 s on a 4-core machine (headless Chromium); a
  section takes 5-15 s. A phone will be slower.
- **Weakest:** amp, drive and tone are not heard in live play (studio only); the mixer works on whole
  groups, not single rows; the loudness step is a plain gated RMS, not a true loudness meter.

## Round 15: five new songs, less repetition (15 Dec 2026)
Sam on the ten studio songs: a lot of repetition in the melodies and rhythms; now the math rock and
complex jazz are proven, write songs that are easier on the ears.
- **Why the first set repeats:** most sections were one one-bar pattern (or two) played four to
  eight times, so an eight-bar verse was the same bar or two over and over. The pop songs had only
  12 to 16 different bars of music in them.
- **What changed:** five new songs in `src/os/songs.js`, in the song library on the drum pad and
  rendered to `share/songs/studio/` with `render_nam.py` (amp per rig). Each is written in two-bar
  patterns (one bar of 12/8 for the ballad), so an eight-bar section is four different phrases
  (question, answer, variation, ending) and a later verse can take a different ending. About 30
  different bars per song. No odd meters, no altered jazz chords.
  - Paper Boats: pop rock, G, 116 bpm. Rig british (Bugera 6262 crunch, Marshall JVM clean).
  - Sunday Kitchen: soul, F, 100 bpm, light swing; alto sax tune. Rig funk.
  - Harbour Lights: bossa nova, C, 128 bpm; clean guitar tune, electric piano solo. Rig jazz.
  - Long Way Round: country ballad, D, 12/8; piano tune, guitar solo. Rig clean.
  - Rusty Gate: twelve-bar blues shuffle, A, 100 bpm; tenor sax and lead guitar. Rig british.
- **Measured, not heard:** every track's length matches its bar; all render with no page errors;
  loudness -10.8 to -12.5 LUFS, 1:46 to 2:34 long. Live sound (drums.js) untouched.
- **Weakest (guesses until Sam listens):** the songs are short (under 2 minutes for three of them,
  because 16 patterns is the limit); the tune instruments (synth lead in Paper Boats, single guitar
  notes in Harbour Lights) may sound synthetic; rests do not stop a held note, so tunes ring on.
- Sam on the new songs (19 Dec): Paper Boats sounds good, but the synth lead is like old Guitar Pro, so make
  it instrumental with another lead; Sunday Kitchen works, but some supporting "sax" layers do not sit
  cleanly, and the faint guitar strum could be a bigger part. Changed: Paper Boats tune on piano (verse,
  pre-chorus, bridge) and lead guitar doubled by soft strings an octave up (chorus). Sunday Kitchen: the
  brass (trumpets and trombones, the likely "sax layers") cut to short plain triads in the chorus and
  intro, out of the bridge and solo; organ a little lower; a strummed soul rhythm guitar on the left
  throughout, chops louder on the right. Re-rendered, unheard.
- Sam (19 Dec): Harbour Lights a much better example. Long Way Round very good, but the guitar in the
  first part too twangy (the picked guitar through the squashed clean amp). Two trials, unheard, not yet
  the default: `warm` (Marshall JVM clean, no compressor, softer top) and `acoustic` (no amp, the direct
  signal shaped like a flat-top body; there are no acoustic guitar recordings in the repo). In
  `render_nam.py` as RENDER_AMP / RENDER_SUFFIX. Rusty Gate: the sax tune moved to a lead guitar on the
  left, a second lead guitar on the right answers and harmonises the turnaround (Sam: the sax as a
  stand-in singer does not work). Re-rendered, unheard.
- Sam (19 Dec): acoustic version of Long Way Round, definitely; others improved; in Rusty Gate the two
  lead guitars sound like one player. Changed: Long Way Round's rig is now `acoustic`. Rusty Gate has a
  new rig `blues`: left lead Bugera 6262 crunch (bright), right lead Marshall JVM OD2 with a rounder neck
  tone. Both are also in the mixer's export (`amps.js`: `acoustic`, `hgNeck`; `ampFor` takes the group,
  so the right-hand lead `R:R` can have its own amp). Export checked in headless Chrome for both songs.

## Round 16: the drum pad page made easier to follow and to play (19 Dec 2026)
Sam, on a phone: the page was one long scroll with no word on what each part does; could the studio
version play in the pad; make live playing and song building more intuitive; let AI models build and play.
- **Changed (`drumpad.html`):** four tabs (Songs, Mix, Play live, Build), each with a line on what it is
  for; newest songs first. The player has a **Live / Studio** switch: Studio records the song with the
  mix (studio pass, WebAudio amps) and plays it back; kept until the song or mix changes.
  **Play live**: big pads, a kit "This song's own sounds" (the song's drums, then its most used notes and
  chords), and **Record**: loops the pattern and writes each tap on the nearest step, with Undo.
  **Commands for models**: `window.drumpad` (`src/os/padapi.js`, guide `docs/drumpad-for-models.md`):
  open, describe (the song as text), newSong, pattern, track, sections, tempo, mix, play, export.
- **Checked** (headless Chromium, phone size): every tab; Studio play of Harbour Lights recorded in 15 s
  here, plays, replays from memory, switching back to Live works; a recorded take lands in the pattern
  and Undo takes it out; a song built only with commands describes and plays; mixer flow unchanged. No page errors.
- **Weakest:** the Build tab is still the old sequencer layout (dense on a phone); Studio has no
  progress while it records; the room's drum machine panel has none of this (page only).
- **Build tab on a phone (same round, 19 Dec):** the step grid hid most of a two-bar pattern off the side and
  cut names short. Now (`mountDrums` option `compact`, phone widths only): rows grouped under their
  instrument (Drums, Clean guitar, Bass guitar...) and named by note or drum; a long pattern shows Bar 1 /
  Bar 2 (or the half nearest its middle beat); mute, solo and remove are in the row's menu, so steps fill
  the width. Desktop and the room's panel unchanged. Checked: bar 2 edits land on steps 17-32; no errors.


## Sheets and Cells XP brought back (22 Dec 2026, Opus 5.5)
The spreadsheet program from Fable-test build 05 (added there on 9 Dec, after this room was copied)
was missing here. `src/os/sheets.js` copied into both `src/os/` and `next/src/os/`, registered in
`apps.js` (dock, Terminal `open sheets`), its styles added to both `index.html` files, and
`?view=os&app=sheets` opens it straight away. Wording inside changed from "the studio" to "the office".
Checked in headless Chrome (flat light): opens in both rooms, Minesweeper and Notepad open, no page
errors. Not checked: walking up to the desk and clicking the monitor on a real GPU.

## Round 18: four style pieces and an orchestra (20 Dec 2026)
Sam asked for an instrumental in the style of Fall Out Boy that would fit on Folie à Deux, a Bond-style
action theme, and two John Williams-style cues: a fight scene and an operatic, emotional track. Every
tune, riff and chord pattern is new (`src/os/scores.js`); the style comes from instruments and habits.
- **Added an orchestra** (`sounds/orch/`, CC0 recordings from VSCO 2 CE and VCSL, made by
  `tools/studio/prep_orch.py`, 10 MB): new kinds `A:` strings, `I:` violins, `L:` cellos and basses,
  `i:` short strings, `H:` horns, `n:` horn stabs, `U:` tuba, `W:` flute, `Q:` oboe, `Y:` clarinet, `J:` harp,
  `Z:` timpani (long notes roll), drums `orch/bassdrum`, `cymbals`, `swell`, `snare`, `roll`, `gong`.
  They play the same in Live and Studio, are in the mixer, the MIDI export and a new pad kit "Orchestra".
  Levels were measured per kind and set to sit together. `t:` is brass that is always short.
- **Added a stop mark**: `/` in a line ends the held note before it (a rest only lets it ring). It is a
  silent `<kind>:stop` track, so it works for every held sound, old songs unchanged.
- **The pieces**: *Applause for the Understudy* (pop-punk, 160 bpm, A major: glam stomp riff with brass
  stabs, palm-muted verses, big chorus with piano, piano-and-strings bridge, stop-start, F-G lift);
  *Black Tie, Cold Steel* (spy action, 138 bpm, E minor: twangy low guitar riff, strings creeping
  E-C-C#-C, brass theme in octaves, chase, minor chord with major 7th and 9th to end; new amp choice
  `spy`); *Duel on the Bridge of Sparks* (fight cue, 144 bpm, D minor: galloping low strings, racing
  spiccato, horn fanfare, tutti hits, woodwind breath, climb into the theme); *The Last Light of Aurelia*
  (66 bpm, G minor to G major: harp, oboe aria, swelling strings and horns, A flat major turn, brass peak).
- **Checked**: every song renders in the page with no errors or missing files; group levels measured
  (the tune 3-6 dB over its backing). Studio MP3s in `share/songs/studio/`. All unheard by Sam.
- **Weakest:** no choir (no free recordings found), so "operatic" rests on the oboe and violins; the
  orchestra has one strength of recording per note, so loud and soft differ by level, not tone; the
  16-pattern limit keeps the cues short (1:40 to 2:05).
- **Sam's first listen (20 Dec):** Applause "pretty good, but a bit too clean and bright to be Fall Out Boy":
  new amp choice `fob` (Marshall JVM OD2, more gain, low mids up, top rolled off; render_nam DRIVE_FX, mixer
  `hgDark`); share of the mix above 3 kHz fell from 20% to 14%. Black Tie "very much like a Bond song" in
  the writing, but brass and winds artificial and the guitar too twangy, its echo sitar-like: `spy` now has
  no echo, a rounder tone with the top cut; the horns double the trombones in the theme (a section, not
  one bright line), brass quieter with more room. Both re-rendered (v2), unheard.
- **Sam (20 Dec) on the two John Williams pieces:** the writing fits, but the sound "reminds me of RuneScape
  music"; also wants the same for Black Tie and built into the engine. Changed in `drums.js` `orch()` for every
  song: soft players' recordings for quiet notes (VSCO soft layers, `orch/*P`, +6 MB); a held line's joined
  note is slurred (starts past its attack, fades in; `sound.js` sample `skip`); each note a few ms off the
  beat; long notes swell in. `render_nam.py` renders the orchestra dry and puts it in a generated concert
  hall (early reflections, ~2.3 s tail darkening as it dies) instead of the plate. Re-rendered, unheard.
  Sam wants brass, winds and piano polished as carefully as the guitar was: next round.

## Round 19: better recordings and polish for piano, brass and the spy guitar (20 Dec 2026)
Sam: the orchestra changes "definitely improved things"; go ahead with new recordings and anything that
obviously improves quality; the Bond guitar is still a bit twangy.
- **Looked for better free recordings** reachable here (CC0/CC-BY, on GitHub): the clear win is VCSL's
  Steinway B concert grand (CC0, three strengths). No better free brass, winds or strings than VSCO 2 CE
  turned up (Sonatina is CC Sampling Plus, outside Sam's licence rule; the good free trumpets are on hosts
  this workspace cannot reach). Karoryfer's War Tuba (CC0) is a candidate for later.
- **Piano** (studio pass only; the Live sound keeps its piano): `K:` now plays the Steinway, the step's
  strength and track level choosing soft, medium or hard recordings, chord notes a few ms apart.
- **Brass** (studio): every note is two players on different takes, a few cents and ms apart and spread a
  little left and right; held notes swell, the first player adds a slow late vibrato; quiet parts use the
  soft recordings. In songs with an orchestra the brass goes in the concert hall with it.
- **Spy guitar** (`spy`): a neck-pickup sound with the tone down: fuller lows, 2-5 kHz cut hard, a gentle
  compressor taking the edge off the pick.
- **Checked**: before/after solo clips of piano and brass; all four style pieces re-rendered; no page errors. Unheard.
- **Philharmonia recordings, private renders only** (Sam's OK, 20 Dec). The Philharmonia Orchestra's free
  samples may be used in music but not shared as they are, so they never go in this public repo:
  `tools/studio/prep_phil.py` builds them into `sounds/private/` (ignored by git; a prepared copy is kept in
  Sam's project files, `private-samples/`). When that folder is there, the studio pass plays flute, oboe and
  clarinet on them, a solo horn and a solo cello over the VSCO sections, double basses, and the first trombone
  player. Notes longer than a recording hand over to the VSCO section as it fades. Without the folder (the
  public page, anyone else's copy) nothing changes; the Live sound never uses them. Pitch of the files checked
  (horn A2 = 110 Hz). Before/after clips per instrument. Unheard.

## Round 20: held notes and tuning for winds and brass (20 Dec 2026)
Sam on the Philharmonia versions: some instruments sound real, the strings especially, but together they still
sound artificial, and the oboe sounds plucked, "like a string being plucked".
- **Plucked oboe**: the Philharmonia's longest oboe notes last about 1.5 s, so a long note was a short note
  fading away. `tools/studio/phil_sustain.py` makes a held version of every note and strength (8 s: the
  player's own start, the steady middle repeated with joins lined up on the waveform, the player's own end).
  Held notes now always use it; short stabs keep the short recordings.
- **Out of tune together**: measured every recording (`tools/studio/tuning.py`). Philharmonia horns were about
  15 cents sharp, trombones 13 sharp, clarinet 6 flat; some VSCO notes and studio trumpets 5-17 cents out. The
  studio pass now puts each recording back in tune as it plays (`sounds/orch/tune.json`,
  `sounds/studio/tune.json`, made by `tools/studio/orch_tune.py`; Philharmonia in its private index). Live sound unchanged.
- Clips and re-renders in project files `style-pieces-20dec/philharmonia/v2/`. Unheard.
- **Iowa recordings** (`sounds/iowa/`, in this repo; free without restriction): Sam fetched them on his PC.
  `tools/studio/prep_iowa.py` cuts each run of notes into single notes, names each by its measured pitch and
  drops any note two pitch checks disagree on (109 of 680). Studio pass only: held notes play Iowa's real long
  notes first (Philharmonia's for short notes when that private folder is there); first trumpet player is the
  Iowa trumpet; a solo violin leads the violin section's lines; Iowa tuba under the VSCO tuba. Unheard.

## Round 20b: Sam's listening notes, 22 Dec 2026
Sam: Duel "pretty incredible... like a live performance"; Black Tie "much more like a live performance"; Aurelia
lovely but a low swell sometimes comes in unexpectedly; Black Tie's kick too muffled, cymbals muted, guitar not real.
- **Aurelia swell**: many Iowa double bass and cello notes were cut with the quiet before the note, so the note
  arrived 0.5-1.5 s late as a swell. `prep_iowa.py` now starts each note at the note, and drops any held note
  that only gets loud after half a second (Iowa and Philharmonia). Low end at those moments 14 dB lower.
- **Black Tie drums**: the kit's punchier kick (`kick-metal`) and brighter crash (`crash-bright`), as on Harbour of Ashes.
- **Black Tie guitar**: four more amps to choose from (`spyTwin`, `spyVox`, `spyJcm`, `spyPlain` in render_nam.py;
  Fender Twin, Vox AC15 and JCM2000 captures added to tools/studio/nam). Clips in project files
  style-pieces-20dec/fixes-22dec/guitar-clips. Waiting for Sam's pick.

## Round 21: two songs made easier, one given room to breathe (22 Dec 2026)
Sam: rewrite Lydian Clockwork and Seven Wrong Doors in more standard time, "easy to listen to, a bit more
recognisable and melodic". And Seventeen Ways Home has "very little in the way of pauses or held notes", a bit robotic.
- **Seven Wrong Doors** (was 15/16, 11/8, 5/4, 7/8, 6/8): 4/4 at 160 bpm, E minor. Keeps the climbing E-G-A-B riff.
  Tune built on two knocks and a leap; the chorus goes through seven chords that are not home, then E minor. Clean guitar
  has the verse, lead guitar the chorus. Now "Melodic rock"; bass picked, standard tuning.
- **Lydian Clockwork** (was 5/4, 7/8, 3/4): 4/4 swing at 138 bpm, D minor. A tick-tock piano tune over a circle of
  fifths, one E flat Lydian chord under the top note, a middle section and solo on jazz guitar. No sax lead. Now "Jazz".
- **Seventeen Ways Home**: same chords, tune and speed; phrases end on held notes then a real gap (`/`), at uneven places.
- **Bass** (Sam: too prominent in the rock songs): in Seven Wrong Doors it sits about 4 dB under the rhythm guitar; in Last
  Train Home it is about 1 dB under. Measured with every track turned down, as the master compressor hides differences.
- **Three weakest:** choruses of Seven Wrong Doors are the same each time and there is no guitar solo (16-pattern limit);
  Seventeen Ways Home's sax solo still plays the same eight bars twice; all unheard by Sam.
- The first versions are in git before this round, and their MP3s in project files `studio-versions-22dec/`.

### Round 21b: Sam's first listen (22 Dec 2026)
Sam: Lydian Clockwork now "too basic, gone too far the other way"; the guitar in Seven Wrong Doors like a Hawaiian or surf
guitar, "twangy artificial"; Seventeen Ways Home has too many gaps, too long, as if stopping to remember the next note.
- **Guitar:** the studio player slid between neighbouring notes, scooped up into long ones and put vibrato on nearly
  everything, on a clean amp with reverb. New rig setting `guitarLead`: `slides` (default, other songs unchanged) or `picked`
  (every note struck, slow light vibrato on long notes only). New amp `crunchy`: no clean channel (Bugera 333 crunch). The
  verse tune is now played in octaves, nearly dry.
- **Lydian Clockwork:** still 4/4, 152 bpm. Rim clicks and piano tick in threes across the four beats; the first version's
  stacked-fourth chords and bass figure are back; middle section through A flat, G and F; a piano solo.
- **Seventeen Ways Home:** the long lines are back; held notes for emphasis, one short breath about every eight bars.
- Unheard by Sam.
