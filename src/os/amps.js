// src/os/amps.js
// The guitar amps the mixer offers, in one table, so a new amp is one line here.
// Each choice is a real amp model (a Neural Amp Modeler capture in tools/studio/nam/, GPL v3) used when
// a master is exported with "Real amp models", plus the nearest sound of the quicker WebAudio amp in
// studio.js (preview: A, the amp setting; clean: play every part through the clean channel), used for
// previews and when real amps are off. fx: what follows the amp, as in tools/studio/render_nam.py.
//
// To add an amp: put its .nam file in tools/studio/nam/ and add a line to AMP_CHOICES (pre: a pedal capture run first). To give a new
// song amp (RIG_CHOICES.guitarAmp in drums.js) its real amps, add a line to SONG_AMPS.

export const NAM_DIR = 'tools/studio/nam/';
export const CAPTURES = {
  jvmOd2: 'Phillipe P JVM-OD2-RD-NoDrive-Cab-ESR0,006.nam',     // Marshall JVM, high gain: Sam's pick for rock
  b6262: 'Phillipe P Bug6262-Crunch-NoDrive-Cab-ESR0,004.nam',   // Bugera 6262 crunch: Sam's close second
  jvmClean: 'Phillipe P JVM-CL-GR-NoDrive-Cab-ESR0,007.nam',     // Marshall JVM clean channel
  b333Clean: 'Phillipe P Bug333-Clean-Cab-ESR0,007.nam',         // Bugera 333 clean channel
  b333Crunch: 'Phillipe P Bug333-Crunch-NoDrive-Cab-ESR0,005.nam', // Bugera 333 crunch channel
  b6262Lead: 'Phillipe P Bugera6262-Lead-NoDrive-Cab-ESR0,009.nam',  // Bugera 6262 lead channel
  od808: 'Phillipe P Maxon-OD808-Feather-ESR0,001.nam',          // a Maxon OD808 overdrive pedal, no amp: goes before one (pre)
};
// after-amp effects, as WebAudio nodes are made in mixdown.js
const COMP = { comp: [-24, 4, 0.004, 0.12, 2] };   // threshold dB, ratio, attack s, release s, make-up dB
export const FX = {
  squash: [COMP],
  funk: [{ highpass: 150 }, COMP, { peak: [1400, 1, 3] }],
  jazz: [{ lowshelf: [140, 2] }, { lowpass: 2600 }],
  // no amp: the direct guitar shaped like a flat-top's body (there are no acoustic recordings yet)
  acoustic: [{ highpass: 90 }, { peak: [110, 1.2, 4] }, { peak: [230, 1, 2] }, { peak: [2500, 1, -3] }, { highshelf: [7000, 5] }, { comp: [-20, 2.5, 0.008, 0.15, 1.5] }],
  neck: [{ lowshelf: [160, 2] }, { lowpass: 3500 }],   // a neck pickup, rolled back: a second player's rounder lead
  dark: [{ peak: [250, 1, 3] }, { peak: [700, 1, 2] }, { peak: [3200, 1, -4] }, { lowpass: 5200 }],   // thick and dark pop-punk drive (20 Dec)
  spy: [{ highpass: 70 }, { lowshelf: [160, 4] }, { peak: [500, 1, 2] }, { peak: [3000, 1.5, -8] }, { lowpass: 2800 }, { comp: [-22, 3, 0.002, 0.12, 2] }],   // spy-film guitar, round, no echo (Sam, 20 Dec: less twang)
};

export const AMP_CHOICES = {
  song: { name: "The song's own amp" },
  hg: { name: 'High gain: Marshall JVM (OD2)', cap: 'jvmOd2', preview: { A: 'highgain' } },
  crunch: { name: 'Crunch: Bugera 6262', cap: 'b6262', preview: { A: 'british' } },
  crunch333: { name: 'Light crunch: Bugera 333', cap: 'b333Crunch', preview: { A: 'crunchy', clean: true } },
  clean: { name: 'Clean: Marshall JVM', cap: 'jvmClean', preview: { A: 'british', clean: true } },
  squash: { name: 'Squashed clean: JVM + compressor', cap: 'jvmClean', fx: 'squash', preview: { A: 'clean', clean: true } },
  funk: { name: 'Funk clean: Bugera 333', cap: 'b333Clean', fx: 'funk', preview: { A: 'funk', clean: true } },
  metal: { name: 'Metal rhythm: OD808 pedal into Bugera 6262 lead', pre: 'od808', cap: 'b6262Lead', preview: { A: 'twinlead' } },   // Sam's pick, 15 Dec
  jazz: { name: 'Warm jazz: JVM clean, dark', cap: 'jvmClean', fx: 'jazz', preview: { A: 'jazz', clean: true } },
  acoustic: { name: 'Acoustic style: no amp, body shaped', fx: 'acoustic', preview: { A: 'acoustic', clean: true } },   // Sam's pick for Long Way Round, 19 Dec
  hgNeck: { name: 'Neck lead: Marshall JVM (OD2), rounder', cap: 'jvmOd2', fx: 'neck', preview: { A: 'highgain' } },
  hgDark: { name: 'Thick drive: Marshall JVM (OD2), dark', cap: 'jvmOd2', fx: 'dark', preview: { A: 'highgain' } },
  spy: { name: 'Spy guitar: JVM clean, round', cap: 'jvmClean', fx: 'spy', preview: { A: 'british', clean: true } },
  none: { name: 'No amp model (the older studio amp)' },
};

// the song's own amp (its rig's guitarAmp) as real amps: [for drive parts (D:, R:), for clean parts, for leads (R:) if not the drive amp,
// for the right-hand lead player if not the same as the left]
export const SONG_AMPS = {
  highgain: ['hg', 'clean'],
  crunchy: ['hg', 'crunch333'],   // Seven Wrong Doors (22 Dec): a clean amp made the verse line sound like surf guitar
  british: ['crunch', 'clean'],
  clean: ['crunch', 'squash'],
  funk: ['crunch', 'funk'],
  jazz: ['crunch', 'jazz'],
  acoustic: ['crunch', 'acoustic'],
  blues: ['crunch', 'clean', 'crunch', 'hgNeck'],   // two lead players: left Bugera 6262 crunch, right a rounder Marshall (Sam, 19 Dec)
  twinlead: ['metal', 'clean', 'hg'],
  spy: ['crunch', 'spy'],
  fob: ['hgDark', 'clean'],   // Applause for the Understudy (20 Dec): Sam found the crunch too clean and bright   // Black Tie, Cold Steel (20 Dec): the low riff on a bright clean amp   // the twin-lead metal package: rhythm through the pedal and 6262 lead, leads Marshall
};
export const DRIVE_KINDS = ['D:', 'R:'], CLEAN_KINDS = ['G:', 'g:', 'N:', 'C:'];
export const GUITAR_KINDS = [...DRIVE_KINDS, ...CLEAN_KINDS];

// which AMP_CHOICES entry a guitar part ends up with
export function ampFor(choice, kind, rigAmp, key) {
  if (choice && choice !== 'song') return choice;
  const s = SONG_AMPS[rigAmp] || SONG_AMPS.british;
  if (kind === 'R:' && key === 'R:R' && s[3]) return s[3];
  return kind === 'R:' && s[2] ? s[2] : DRIVE_KINDS.includes(kind) ? s[0] : s[1];
}
