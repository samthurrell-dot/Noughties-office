# Drum samples

Both kits come from the oramics/sampled collection (https://github.com/oramics/sampled), served at
https://oramics.github.io/sampled/DM/. Each kit's metadata there gives its licence as "Public Domain".
Downloaded 13 Dec 2026, unchanged (44.1 kHz mono WAV, 1.7 MB in all).

- `lm-2/` LinnDrum LM-2, 29 sounds. Source named by the collection: machines.hyperreal.org (Linn LinnDrum).
- `cr-78/` Roland CompuRhythm CR-78, 17 sounds. Source named by the collection: boxedear.com/free.html.

The drum pad (src/os/drums.js) plays them through WebAudio with level, pan and tuning per track.

# Real instruments, kit and reverb (added 13 Dec 2026, round 7)

Downloaded 13 Dec 2026 with Sam's go-ahead. Files are unchanged apart from new names and leaving out notes not used.

- `bass/`, `guitar/`, `sax/`, `piano/`, `trumpet/`, `violin/`: from tonejs-instruments by Nicholaus P. Brosowsky
  (https://github.com/nbrosowsky/tonejs-instruments), samples released under **CC-BY 3.0**. The collection names
  its sources: bass, electric guitar and sax from Karoryfer Samples; piano, trumpet and violin from the
  Versilian Studios Chamber Orchestra 2 (VSCO 2). MP3, one file per note.
- `avl/`: AVL Drumkits 1.1 by Glen MacArthur, "Black Pearl" kit (Pearl drums, Sabian cymbals), via oramics/sampled
  (https://github.com/oramics/sampled, DRUMS/avl-drumkits-1.1), licensed **CC-BY-SA 3.0** with the author's
  exception that music made with them can be licensed freely. Created by Glen MacArthur 2015,
  http://www.bandshed.net/avldrumkits/ . The licence notice is kept beside the samples
  (`avl/AVL-Drumkits CC-BY-SA 3.0 License.pdf`), as its attribution terms ask. `kick-1` to `kick-5` and the
  like are its five strengths, soft to hard.
  Added 15 Dec 2026 from the same pack, for the twin-lead metal package: `crash-bright-*` (57-SabianAAX17Crash with 55-ZildjianA10Splash blended in at -3 dB, +3 dB above 7 kHz),
  `snare-tight-*` (38-PearlSnare2, faded out after 0.35 s) and `kick-metal-*` (36-Pearl22Kick with the low mids cut
  and a +10 dB lift at 3.8 kHz for the beater click, faded after 0.35 s). Changed versions, same CC-BY-SA 3.0 licence.
- `ir/emt140.wav`: EMT 140 plate reverb impulse response by Greg Hopkins (emt_140_medium_2), via oramics/sampled
  (IR/EMT140-Plate), licensed **Creative Commons Attribution**.

## Studio pass (`sounds/studio/`, used only for "Studio version" renders) – 14 Dec 2026
- `guitar/`: **Emilyguitar** by Karoryfer Samples (D. Smolken), an Epiphone guitar recorded direct.
  CC0 (public domain). Notes at four strengths, three takes each, release noises, string-mute noise.
  https://github.com/sfzinstruments/karoryfer.emilyguitar
- `sax/`: **Weresax** by Karoryfer Samples, alto sax, dynamic mic, two strengths, two takes. CC0.
  https://github.com/sfzinstruments/karoryfer.weresax
- `trumpet/`, `trombone/`: **VSCO 2 Community Edition** by Versilian Studios (Sam Gossner), short notes
  at three or four strengths and held notes. CC0. https://github.com/sgossner/VSCO-2-CE
- `ir/cab-4x12.wav`: a guitar speaker cabinet response made in code for this repo (a 4x12-shaped
  curve turned into a short filter); public domain.
All trimmed to their start, cut to a few seconds, levelled per instrument and saved as mono MP3s.
- `saxc/`: **Weresax** alto again, its condenser-microphone takes (fuller than the dynamic ones). CC0.
- `tenor/`, `tenorv/`: **VCSL** (Versilian Community Sample Library) tenor sax played by Brett, plain at
  two strengths and with the player's own vibrato. CC0. https://github.com/sgossner/VCSL
- `bass/`: **Growlybass** by Karoryfer Samples, a Squier Jazz Bass recorded direct; four strengths, two
  takes, muted notes, release noises, pick scrapes. CC0. https://github.com/sfzinstruments/karoryfer.growlybass
- `upright/`: **Meatbass** by Karoryfer Samples, a 1958 double bass, plucked at four strengths, two
  takes, with knocks. Open source, royalty free. https://github.com/sfzinstruments/karoryfer.meatbass

## The orchestra (`sounds/orch/`) – 20 Dec 2026
Made by `tools/studio/prep_orch.py`: trimmed to their start, cut to a few seconds, each instrument's notes set
to one loudness, saved as mono MP3s (one recording per note) and WAV for the drums.
- From **VSCO 2 Community Edition** by Versilian Studios (Sam Gossner), **CC0**, https://github.com/sgossner/VSCO-2-CE :
  violin section (held with vibrato, and spiccato), viola section, cello section (held and spiccato), solo
  double bass, F horn (held and staccato), tuba, flute, oboe, clarinet, timpani (hits and rolls, five drums),
  concert bass drum, clash cymbals, suspended cymbal swell, concert snare and roll, gong.
- `harp/`: **Concert Harp** from the **Versilian Community Sample Library (VCSL)**, **CC0**, https://github.com/sgossner/VCSL
VSCO 2 names its notes an octave low; the files here are named by the note that sounds.
- `studio/piano/` (round 19, 20 Dec 2026): **Grand Piano, Steinway B** from the **Versilian Community Sample Library (VCSL)**,
  **CC0**, https://github.com/sgossner/VCSL . Sustain pedal down, close mics, three strengths, a note every whole tone,
  stereo MP3s cut to a few seconds (`tools/studio/prep_piano.py`).

## sounds/iowa/ (round 20, 20 Dec 2026)
University of Iowa Electronic Music Studios, Musical Instrument Samples (theremin.music.uiowa.edu/MIS.html):
trumpet, tenor trombone, horn, tuba, flute, oboe, B-flat clarinet, violin, viola, cello and double bass, bowed
and sustained, at pp, mf and ff. The studios state the recordings may be downloaded and used for any projects
without restriction. Cut into single notes, every other semitone, by tools/studio/prep_iowa.py.

## Not in this repo: Philharmonia Orchestra sound samples (round 19, 20 Dec 2026)
Used only on a private copy for the studio MP3s made for Sam, never on the public page. Their terms allow them in
music but not shared as they are. Source: philharmonia.co.uk, via github.com/skratchdot/philharmonia-samples.
Prepared by tools/studio/prep_phil.py and phil_sustain.py into sounds/private/ (ignored by git).

Amp captures (tools/studio/nam/): see tools/studio/nam/README.md. Full list of every source: ../CREDITS.md.
