# Amp model captures (Neural Amp Modeler)

From github.com/pelennor2170/NAM_models, by Phillipe P, licensed GNU GPL v3 (see COPYING).
Full rigs (amp and cabinet), recorded at 48 kHz, read by `../namrun.py`.

- `JVM-OD2-RD`: Marshall JVM, OD2 channel, red mode. Sam's first choice for the rock rhythm and lead (14 Dec 2026).
- `Bug6262-Crunch`: Bugera 6262, crunch channel. A close second.

- `JVM-CL-GR`: Marshall JVM, clean channel. Clean, jazz and math-rock clean parts.
- `Bug333-Clean`: Bugera 333, clean channel. Funk (Summer Static).

- `Bug1990-Lead`: Bugera 1990, lead channel (a 5150-style amp). Twin-lead package candidate C.
- `Bugera6262-Lead`: Bugera 6262, lead channel. Twin-lead package candidate B.
- `Maxon-OD808`: an overdrive pedal only (no amp, no cabinet); goes in front of an amp (candidate D).

Which song uses which: `AMPS` in `../render_nam.py`.

Other captures tried (in that repo, not copied here): Bugera 333 crunch with a drive pedal (brighter, not picked).

Added 22 Dec 2026 as clean amps to try for the spy guitar (Black Tie, Cold Steel), same collection and licence:
- `Tim R Fender TwinVerb Norm Bright`: Fender Twin Reverb, normal channel, bright switch on (captured by Tim R).
- `Phillipe P VOXAC15-TopBoost`: Vox AC15, top boost channel.
- `Tim R JCM2000 Clean`: Marshall JCM2000, clean channel (captured by Tim R).

Round two for the spy guitar (22 Dec 2026; Sam picked the Vox AC15 but found its drive a bit much):
`Phillipe P VOXAC15-JonAr2/3` (other Vox settings), `Phillipe P Bug333-Crunch-NoDrive-Cab` (Bugera 333 crunch),
`Tim R JCM2000 Crunch` (Marshall JCM2000 crunch channel). render_nam.py can set a capture's drive with 'name.nam@-6'.
