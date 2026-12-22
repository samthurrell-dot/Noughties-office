# Credits, sources and licences

The drum pad sounds the way it does thanks to people who recorded real instruments, amps and rooms and gave the recordings away. Thank you to every one of them. If you like what you hear, please visit their pages, use their work, support them and credit them.

This page lists every recording library, amp capture and tool the drum pad uses: where each one comes from, who made it, and its licence. A file-by-file record of what was taken from each library, and how it was changed, is in [sounds/CREDITS.md](sounds/CREDITS.md).

## Instruments and drums in this repo

| What | Used for | By | Licence | Where to find it |
|---|---|---|---|---|
| **VSCO 2 Community Edition** | The orchestra (violins, violas, cellos, double bass, horns, tuba, flute, oboe, clarinet, timpani, orchestral drums and cymbals), and the studio trumpets and trombones | Versilian Studios (Sam Gossner) | CC0 (public domain) | [github.com/sgossner/VSCO-2-CE](https://github.com/sgossner/VSCO-2-CE), [versilian-studios.com](https://versilian-studios.com) |
| **Versilian Community Sample Library (VCSL)** | Steinway B grand piano (studio), concert harp, tenor sax (studio) | Versilian Studios and contributors | CC0 (public domain) | [github.com/sgossner/VCSL](https://github.com/sgossner/VCSL) |
| **University of Iowa Musical Instrument Samples** | Studio trumpet, trombone, horn, tuba, flute, oboe, clarinet, solo violin and viola, cello, double bass | University of Iowa Electronic Music Studios (Lawrence Fritts) | Free to download and use for any project, without restriction | [theremin.music.uiowa.edu/MIS.html](https://theremin.music.uiowa.edu/MIS.html) |
| **Emilyguitar** | Studio guitar (every guitar part, played through the amp models below) | Karoryfer Samples (D. Smolken) | CC0 (public domain) | [github.com/sfzinstruments/karoryfer.emilyguitar](https://github.com/sfzinstruments/karoryfer.emilyguitar), [karoryfer.com](https://www.karoryfer.com) |
| **Growlybass** | Studio bass guitar | Karoryfer Samples | CC0 (public domain) | [github.com/sfzinstruments/karoryfer.growlybass](https://github.com/sfzinstruments/karoryfer.growlybass) |
| **Meatbass** | Studio upright (double) bass | Karoryfer Samples | Open source, royalty free | [github.com/sfzinstruments/karoryfer.meatbass](https://github.com/sfzinstruments/karoryfer.meatbass) |
| **Weresax** | Studio alto sax | Karoryfer Samples | CC0 (public domain) | [github.com/sfzinstruments/karoryfer.weresax](https://github.com/sfzinstruments/karoryfer.weresax) |
| **tonejs-instruments** | Live sound: bass, guitar, piano, strings, trumpet and sax (drawn from Karoryfer Samples and VSCO 2) | Nicholaus P. Brosowsky | CC-BY 3.0 | [github.com/nbrosowsky/tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) |
| **AVL Drumkits 1.1, "Black Pearl" kit** | The real drum kit (Pearl drums, Sabian and Zildjian cymbals) | Glen MacArthur | CC-BY-SA 3.0, with the author's exception that music made with the kit may be licensed freely. The licence notice is kept beside the samples, in `sounds/avl/`. | [bandshed.net/avldrumkits](http://www.bandshed.net/avldrumkits/), via [oramics/sampled](https://github.com/oramics/sampled) |
| **LinnDrum LM-2 and Roland CR-78 samples** | The two drum machine kits | Collected by oramics/sampled from machines.hyperreal.org and boxedear.com | Public domain | [github.com/oramics/sampled](https://github.com/oramics/sampled) |
| **EMT 140 plate reverb impulse response** | The plate reverb | Greg Hopkins | Creative Commons Attribution | Via [oramics/sampled](https://github.com/oramics/sampled) (IR/EMT140-Plate) |

## Amps

| What | Used for | By | Licence | Where to find it |
|---|---|---|---|---|
| **NAM amp captures**: Marshall JVM (OD2 and clean), JCM2000 clean, Bugera 6262, 333 and 1990, Fender Twin Reverb, Vox AC15, Maxon OD808 | Every studio guitar tone | Phillipe P, Tim R | GNU GPL v3 (see `tools/studio/nam/COPYING`) | [github.com/pelennor2170/NAM_models](https://github.com/pelennor2170/NAM_models) |
| **Neural Amp Modeler** | The software that plays those captures | Steven Atkinson and contributors | MIT | [github.com/sdatkinson/neural-amp-modeler](https://github.com/sdatkinson/neural-amp-modeler), [neuralampmodeler.com](https://www.neuralampmodeler.com) |

## Used for private renders only

| What | Used for | By | Licence | Where to find it |
|---|---|---|---|---|
| **Philharmonia Orchestra sound samples** | Short wind, brass and string notes in the studio MP3s made for Sam | Philharmonia Orchestra, London | Free to use in your own music, but the recordings may not be shared or sold as they are. **For that reason they are not in this repo**: they are only used on a private copy, and the public page never plays them. | [philharmonia.co.uk](https://philharmonia.co.uk/) (mirror: [skratchdot/philharmonia-samples](https://github.com/skratchdot/philharmonia-samples)) |

## Made here

- The organ, electric piano, synth sounds, the guitar cabinet filter and the concert hall reverb are made in code for this repo, and are public domain.
- The songs were written for the drum pad in December 2026.

## Tools

The tools that prepare and render the sounds are:

- [FFmpeg](https://ffmpeg.org) (LGPL/GPL)
- [NumPy](https://numpy.org) and [SciPy](https://scipy.org) (BSD)
- [librosa](https://librosa.org) (ISC)
- [PyTorch](https://pytorch.org) (BSD)
- [Playwright](https://playwright.dev) (Apache 2.0)

They are not part of the page itself.
