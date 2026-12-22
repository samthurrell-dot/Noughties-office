# Harbour of Ashes: a mix in the style of each main Avenged Sevenfold album

Made 22 Dec 2026 for Sam. The first versions were based on album credits, interviews and general metal
mixing advice. Later the same day Sam uploaded CD rips, so five mixes are now matched to measurements of the
real songs (see "Measured from the records" below). Hail to the King and The Stage are still guesses, because
there were no rips of those albums. Nobody has heard any of these mixes yet. The settings are in
`tools/studio/mix_styles.py`, and the separate tracks (stems) come from `tools/studio/render_long.py`.

## How to read the settings
- **Stems:** kick, snare, kit (cymbals, hats, toms), bass, rhythm guitars (two takes, panned left and right),
  lead left, lead right, strings.
- **"+4 dB at 4 kHz":** a bell-shaped EQ boost or cut centred on that frequency. Its width is about one octave
  either side unless a narrower one is noted.
- **High shelf / low shelf:** lifts or lowers everything above (or below) that frequency.
- **High-pass / low-pass:** removes everything below (or above) that frequency.
- **Level:** the stem's volume change in the mix, in dB. Plus 1 dB is just noticeable; plus 3 dB is clearly louder.
- **Room:** how much short room reverb is added (0 = none, 0.35 = a lot). The dry level is kept, so more room
  sounds further away rather than louder.
- **Width:** how wide the rhythm guitars sit. 1.0 = as recorded, below 1 = narrower, above 1 = wider. This
  works by turning the left-minus-right (side) signal up or down.
- **Bus compressor:** squeezes the whole mix together. Threshold is where it starts; ratio is how hard it
  squeezes (1.5:1 gentle, 4:1 firm); attack is how quickly it reacts (slow lets drum hits punch through);
  release is how quickly it lets go.
- **Loudness (LUFS):** the overall loudness target. Higher (closer to 0) is louder and more squashed. Streaming
  services play at about -14. -8 is "loudness war" level.
- **LRA:** how much the loudness varies through the song. Bigger = more ups and downs.

## What every mix shares (from Sound On Sound's "Mixing Metal")
| Part | Usual settings | What you hear |
|---|---|---|
| Kick | High-pass at 50 to 80 Hz, cut 250 to 450 Hz, boost 4 to 8 kHz | Less boom and boxiness, more click so it cuts through fast double kick |
| Snare | Body around 200 Hz, crack at 5 to 7 kHz, short plate reverb | Fat but snappy, a bit of tail |
| Bass | Clean low end, growl around 800 Hz to 3 kHz | Felt underneath, heard through the guitars |
| Rhythm guitars | Two takes hard left and right; cut very low end; roll off above about 12 kHz | Wide wall of guitars without fizz or mud |
| Master | Gentle bus compression, then a limiter (-1.5 dB ceiling) and loudness setting (peaks below -1.3 dB) | Glued together, no clipping |

The plain mix (v5) uses only the shared settings, at -11 LUFS.

## Measured from the records (22 Dec, Sam's CD rips)
Measured with `tools/studio/measure.py`. Tone is the share of energy in each band, taken from the loudest half
of each song so quiet intros don't skew it. Width is the side level against the mid level in dB: closer to 0
means wider. The averages per album are in `tools/studio/album_targets.json` (numbers only; no audio goes in
the repo). The rips are 128 to 260 kbps MP3s, so the top band (8 to 16 kHz) is a little less reliable.

| Album | Songs measured | Loudness | Loudness range |
|---|---|---|---|
| Sounding the Seventh Trumpet | The Art of Subconscious Illusion, Turn the Other Way | -6.4 LUFS | 2.8 |
| Waking the Fallen | Chapter Four, Unholy Confessions, Second Heartbeat | -7.2 | 2.0 |
| City of Evil | Trashed and Scattered, Blinded in Chains, Beast and the Harlot, Bat Country | about -6.7 * | 3.1 |
| Avenged Sevenfold (2007) | Almost Easy, Critical Acclaim | not reliable * | 1.7 |
| Nightmare | Welcome to the Family | -7.6 | 1.5 |
| My plain mix (v5), for comparison | | -11.3 | 6.7 |

\* Bat Country, Almost Easy and Critical Acclaim measured 6 to 8 dB quieter than the rest, with the same
peak-to-average ratio. That points to the volume being turned down when they were ripped, not a different
master. So City of Evil uses the three loud songs, and the 2007 mix is set to -8 LUFS as a guess.

What the records do that my first mixes didn't:
| What I measured | Records | My first mixes | What you hear |
|---|---|---|---|
| Loudness | -6 to -8 LUFS | -8 to -12 | The records are much louder and more squashed |
| Loudness range | 1.5 to 3 | 4 to 7 | The records hardly change level; everything stays in your face |
| Deep sub-bass (20 to 60 Hz) | -12 to -17 dB on the early albums, about -8.5 on the 2007 album and Nightmare | -8 to -9 | My mixes had too much rumble for the early-album styles |
| Low (60 to 120 Hz) | -4 to -7 | -8 to -9 | The records' weight sits in the kick and bass punch, not the rumble |
| Upper mids (1 to 2 kHz) | -8 to -12 | about -12.5 | My guitars were too scooped |
| Presence (2 to 4 kHz) | -7.4 to -11 | -5 to -8 | My mixes were harsher, the most consistent gap |
| Low-mid width (120 to 250 Hz) | -4 to -10 | -10 to -13 | The records' rhythm guitars sound wider and fuller lower down |
| Upper width | Waking the Fallen and Seventh Trumpet very wide (about -2); City of Evil narrower (about -5.5) | | The early records spread the guitars further apart |

### How the measured mixes are made
Each mix keeps its stem settings from the tables below, then `match()` in `mix_styles.py` bends the whole mix
towards that album's averages. It changes the mid (centre) signal's tone and the side signal's level in each
band, by up to 6 dB per band, with a smooth zero-phase EQ, three passes. Below 120 Hz the side is never turned
up, so the bass stays centred. Then a limiter (-1 dBFS ceiling) pushes the song to the album's loudness.

Result after matching: tone within about 1.5 dB of the album in most bands. Nightmare's top band is still
about 4 dB short, because its stem settings darken the top and the match stops at 6 dB. The loudness range is
3.6 to 4.7, still more than the records, partly because Harbour of Ashes has a long quiet section.

## Each album, setting by setting

### Sounding the Seventh Trumpet (2001): the first album
Uses the Waking the Fallen stem settings below, then is matched to the measurements (loudness -6.4 LUFS).

### Waking the Fallen (2003): raw and mid-heavy
Background: produced by Andrew Murdock on about a $30,000 budget. The band have said it isn't their best-produced record.
| Stem | Technical change | What you should hear |
|---|---|---|
| Kick | High-pass 50 Hz, +4 dB at 4 kHz | Thin and clicky, not much boom |
| Snare | +3 dB at 250 Hz, high shelf -1 dB from 6 kHz, room 0.25 | Woody, natural, a bit distant |
| Kit | +2 dB at 3 kHz, room 0.15 | Cymbals a bit harsh, roomy |
| Bass | Low-pass 3 kHz, level -2 dB | Bass tucked under, no growl |
| Rhythm | -2 dB at 120 Hz, +3 dB at 1 kHz (narrower), low-pass 9 kHz, level +0.5, width 0.8 | Honky, mid-forward, darker, guitars closer together |
| Leads | +2 dB at 1.5 kHz | Nasal, pushy leads |
| Strings | Level -3 dB | Strings in the background |
| Master | High-pass 40 Hz; compressor -18 dB threshold, 3:1, 10 ms attack, 150 ms release | Less sub, quite squashed |
| Result | First version -10.3 LUFS; measured version -7.6 LUFS, LRA 4.7 | Rough, boxy, less polished than the others |

### City of Evil (2005): bright, loud, leads up front
Background: produced by Mudrock and mixed by Andy Wallace. Long songs, traded solos, fast double kick, strings and choir.
| Stem | Technical change | What you should hear |
|---|---|---|
| Kick | +2 dB at 60 Hz, +6 dB at 5 kHz, level +1 | Very clicky, punches through the gallop |
| Snare | +2 dB at 200 Hz, +3 dB at 5 kHz, room 0.1 | Tight, bright crack |
| Kit | High shelf +2 dB from 8 kHz | Shiny cymbals |
| Bass | Level -1 dB | Slightly behind the guitars |
| Rhythm | +2 dB at 3 kHz, high shelf +1.5 dB from 6 kHz, low-pass 12 kHz | Bright, aggressive, sharp attack |
| Leads | Echo at 330 ms (15%), level +2.5 dB, room 0.1 | Big leads with a trail, clearly on top |
| Strings | Level +2 dB | Orchestral parts easy to hear |
| Master | Compressor -20 dB, 4:1, 5 ms attack, 100 ms release | Dense, pumping slightly, very loud |
| Result | First version -8.3 LUFS; measured version -7.0, LRA 4.3 | The loudest and brightest; exciting but tiring |

### Avenged Sevenfold (2007): polished and wide
Background: produced by the band, engineered by Fred Archambault and Dave Schiffman, mixed by Andy Wallace. Lots of strings and orchestration.
| Stem | Technical change | What you should hear |
|---|---|---|
| Kick | +3 dB at 60 Hz, +3 dB at 4 kHz, level +0.5 | Balanced thump and click |
| Snare | +3 dB at 200 Hz, +2 dB at 6 kHz, room 0.2 | Full snare with some space |
| Kit | High shelf +1.5 dB from 9 kHz, room 0.05 | Smooth, airy cymbals |
| Bass | +2 dB at 100 Hz, level +1 | Fuller low end |
| Rhythm | +1 dB at 100 Hz, -1 dB at 2.5 kHz, width 1.2 | Wider and smoother, less harsh |
| Leads | Level +1, room 0.05 | Clear, slightly forward |
| Strings | Level +3 dB, room 0.1 | Orchestra clearly part of the song |
| Master | Compressor -20 dB, 2.5:1, 10 ms attack, 150 ms release | Glued but not crushed |
| Result | First version -9.4 LUFS; measured version -8.2, LRA 4.2 | Big, wide, glossy |

### Nightmare (2010): darker and thicker
Background: produced by Mike Elizondo and mixed by Andy Wallace. A dark, heavy record.
| Stem | Technical change | What you should hear |
|---|---|---|
| Kick | +3 dB at 55 Hz, +2 dB at 3 kHz, level +0.5 | Deeper, less clicky |
| Snare | +3 dB at 180 Hz, high shelf -2 dB from 8 kHz, room 0.25 | Fat, darker, roomier |
| Kit | High shelf -2 dB from 7 kHz, level -1, room 0.1 | Cymbals softer, less sizzle |
| Bass | +2 dB at 120 Hz, level +2 | Heavier low end |
| Rhythm | +1.5 dB at 400 Hz, high shelf -3 dB from 5 kHz, low-pass 9 kHz | Thick and chunky, rounded top |
| Leads | Low-pass 7 kHz, level +0.5, room 0.1 | Warmer, less piercing |
| Strings | Low-pass 6 kHz, level +2, room 0.15 | Dark, moody orchestra |
| Master | High shelf -2 dB from 8 kHz; compressor -20 dB, 3:1 | Darkest overall tone, dense |
| Result | First version -9.4 LUFS; measured version -7.9, LRA 4.2 | Heavy and brooding; the least variation in level |

### Hail to the King (2013): roomy, riff-led, classic rock drums
Background: produced by Mike Elizondo and mixed by Andy Wallace. Described as "bare bones" and riff-led, influenced by Black Sabbath and Led Zeppelin.
| Stem | Technical change | What you should hear |
|---|---|---|
| Kick | +2 dB at 70 Hz, +2 dB at 2.5 kHz, room 0.1 | Thump rather than click |
| Snare | +3 dB at 220 Hz, level +0.5, room 0.35 | Big, roomy, old-school snare |
| Kit | Level +1, room 0.2 | Drums sound like a kit in a room |
| Bass | +2 dB at 800 Hz, level +1.5 | Bass audible as a growling part |
| Rhythm | -1 dB at 120 Hz, +2.5 dB at 800 Hz (narrower), high shelf -1.5 dB from 6 kHz, room 0.05, width 0.95 | Mid-forward, chunky riffs, less fizz |
| Leads and strings | Room 0.1 | A bit of space around everything |
| Master | Compressor -18 dB, 2:1, 20 ms attack, 200 ms release | Drums punch through, more breathing room |
| Result | -10.3 LUFS, LRA 5.0 | Groovy and open, more 70s rock feel |

### The Stage (2016): wide, natural, least squashed
Background: produced by Joe Barresi and mixed by Andy Wallace and Josh Wilbur. Recorded in whole-song takes for a live feel, and praised for not being over-loud.
| Stem | Technical change | What you should hear |
|---|---|---|
| Kick | +2 dB at 60 Hz, +2 dB at 4 kHz, room 0.05 | Natural, balanced |
| Snare | +2 dB at 200 Hz, +2 dB at 7 kHz, room 0.2 | Open and lively |
| Kit | High shelf +2 dB from 10 kHz, room 0.15 | Airy cymbals, room sound |
| Bass | Level +0.5 | Even and supportive |
| Rhythm | +1 dB at 100 Hz, room 0.05, width 1.25 | The widest guitars |
| Leads | Level +1, room 0.2 | Leads in a real space |
| Strings | Level +1, room 0.15 | Blended in |
| Master | Compressor -16 dB, 1.5:1, 30 ms attack, 250 ms release | Barely compressed; hits keep their punch |
| Result | -12.3 LUFS, LRA 6.5 | The quietest file but the most dynamic; turn it up to compare fairly |

## Comparing them fairly
The mixes are set to different loudness levels on purpose, to copy each album's mastering. A louder file
always sounds "better" at first, so match the volume by ear before judging tone. The measured mixes are
about 3 to 5 dB louder than The Stage.

## What to tell me
For any mix, it helps to know which part is wrong (kick, snare, cymbals, bass, rhythm, leads, strings) and in
which direction: too boomy, muddy, boxy, harsh, fizzy, thin, dull, too dry or too roomy, too narrow or too wide,
too squashed. Rips of Hail to the King or The Stage would let me measure those two as well.

## Sources
- Wikipedia: Andy Wallace (producer); City of Evil; Hail to the King; The Stage; Nightmare (via Wikiwand)
- Louder: the story of Waking the Fallen
- Mix magazine (mixonline.com/?p=77485): recording the 2007 album
- Blabbermouth: M. Shadows on capturing a live feel on The Stage
- Sound On Sound: Mixing Metal
