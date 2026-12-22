# Studio MP3s with the guitars through real amp models (Neural Amp Modeler captures in nam/), the amp
# chosen by each song's rig (RIGS in songs.js, guitarAmp). The pad's own Studio button keeps the
# WebAudio amp; this is for the MP3s in share/songs/studio/.
# For each song:
#   - the song without guitars, rendered as usual (studio pass)
#   - each guitar group rendered with today's WebAudio amp, only to measure its level and left/right place
#   - each guitar group rendered "direct" (studio option guitarDI: no amp, rhythm takes hard left/right)
#   - each direct group through its capture (namrun.py), set to the measured level, given a little room
#     (and the lead its echo), then everything mixed and saved at the loudness of the other studio MP3s
# Usage (repo root, with `python3 -m http.server 8765` running): render_nam.py [song ...]
# RENDER_AMP=warm RENDER_SUFFIX=-warm render_nam.py "Long Way Round" tries another amp, saved under another name
import asyncio, base64, subprocess, sys, os
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
NAM = os.path.join(HERE, 'nam')
JVM_OD2 = 'Phillipe P JVM-OD2-RD-NoDrive-Cab-ESR0,006.nam'      # Marshall JVM, high gain: Sam's pick for rock
B6262 = 'Phillipe P Bug6262-Crunch-NoDrive-Cab-ESR0,004.nam'    # Bugera 6262 crunch: less gain, Sam's close second
JVM_CL = 'Phillipe P JVM-CL-GR-NoDrive-Cab-ESR0,007.nam'        # Marshall JVM clean channel
B333_CL = 'Phillipe P Bug333-Clean-Cab-ESR0,007.nam'           # Bugera 333 clean channel
# lead channels, for the twin-lead metal package (15 Dec 2026, not yet heard by Sam)
B1990_LD = 'Phillipe P Bug1990-Lead-NoDrive-Cab-ESR0,011.nam'   # Bugera 1990 lead channel (a 5150-style amp)
B6262_LD = 'Phillipe P Bugera6262-Lead-NoDrive-Cab-ESR0,009.nam'  # Bugera 6262 lead channel
OD808 = 'Phillipe P Maxon-OD808-Feather-ESR0,001.nam'
# clean amps tried for the spy guitar (22 Dec, Sam: still doesn't sound real), from the same NAM_models collection (GPL v3)
TWIN = 'Tim R Fender TwinVerb Norm Bright.nam'                  # Fender Twin Reverb, normal channel, bright on (Tim R)
AC15 = 'Phillipe P VOXAC15-TopBoost.nam'                         # Vox AC15, top boost channel
JCM_CL = 'Tim R JCM2000 Clean.nam'
# round two (22 Dec, Sam picked the Vox AC15 but found its drive a little too much): the Vox with less drive, two other
# Vox settings, and two gentle crunch amps
AC15_2, AC15_3 = 'Phillipe P VOXAC15-JonAr2.nam', 'Phillipe P VOXAC15-JonAr3.nam'
B333_CR = 'Phillipe P Bug333-Crunch-NoDrive-Cab-ESR0,005.nam'   # Bugera 333 crunch channel
JCM_CR = 'Tim R JCM2000 Crunch.nam'                              # Marshall JCM2000 crunch channel (Tim R)                               # Marshall JCM2000 clean channel (Tim R)            # a Maxon OD808 overdrive pedal (no amp), to go in front of an amp
# guitarAmp -> (drive capture for D:, clean capture for G:/g:/N:/C:, ffmpeg filter after the clean amp[, lead capture for R:])
# a capture can be a tuple: a pedal then an amp, run one after the other
COMP = 'acompressor=threshold=-24dB:ratio=4:attack=4:release=120:makeup=2'
AMPS = {
  'highgain': (JVM_OD2, JVM_CL, None),
  'crunchy': (JVM_OD2, B333_CR, None),                              # no clean amp: Seven Wrong Doors (22 Dec, Sam: the clean line sounded surf or Hawaiian)
  'british': (B6262, JVM_CL, None),
  'clean': (B6262, JVM_CL, COMP),                                   # a squashed clean, as math rock players use
  'funk': (B6262, B333_CL, 'highpass=f=150,' + COMP + ',equalizer=f=1400:t=q:w=1:g=3'),
  'jazz': (B6262, JVM_CL, 'lowshelf=f=140:g=2,lowpass=f=2600'),     # a dark, round jazz tone
  # Long Way Round (19 Dec, Sam: the picked guitar too twangy): a warm electric with no squash, and an
  # acoustic-style guitar, the direct signal with no amp shaped like a flat-top's body (no acoustic recordings yet)
  'warm': (B6262, JVM_CL, 'lowshelf=f=160:g=2,equalizer=f=2200:t=q:w=1:g=-3,lowpass=f=4200'),
  'acoustic': (B6262, None, 'highpass=f=90,equalizer=f=110:t=q:w=1.2:g=4,equalizer=f=230:t=q:w=1:g=2,equalizer=f=2500:t=q:w=1:g=-3,'
               'highshelf=f=7000:g=5,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=150:makeup=1.5'),
  'blues': (B6262, JVM_CL, None, B6262, JVM_OD2, 'lowshelf=f=160:g=2,lowpass=f=3500'),   # two lead players: left 6262 crunch, right a rounder Marshall (neck pickup)
  'twinlead': ((OD808, B6262_LD), JVM_CL, None, JVM_OD2),
  'fob': (JVM_OD2, JVM_CL, None, JVM_OD2),                          # pop-punk, thick and dark (Sam, 20 Dec: Applause too clean and bright)
  # spy-film guitar: Sam (20 Dec) found the first try too twangy, its slapback echo sitar-like; now no echo, rounder, top rolled off
  # round 19, Sam: still twangy. Now the neck pickup with the tone knob down: fuller lows, the 2-5 kHz bite cut hard, a gentle compressor softening the pick
  # candidates for Sam to pick from (22 Dec): each amp as it is, only a little room
  'spyTwin': (B6262, TWIN, 'lowpass=f=6000'), 'spyVox': (B6262, AC15, 'lowpass=f=6000'), 'spyJcm': (B6262, JCM_CL, 'lowpass=f=6000'),
  'spyPlain': (B6262, JVM_CL, None),
  'vox6': (B6262, AC15 + '@-6', 'lowpass=f=6000'), 'vox10': (B6262, AC15 + '@-10', 'lowpass=f=6000'),
  'voxJ2': (B6262, AC15_2, 'lowpass=f=6000'), 'voxJ3': (B6262, AC15_3, 'lowpass=f=6000'),
  'crunch333': (B6262, B333_CR + '@-6', 'lowpass=f=6000'), 'jcmCrunch': (B6262, JCM_CR + '@-6', 'lowpass=f=6000'),
  'spy': (B6262, JVM_CL, 'highpass=f=70,lowshelf=f=160:g=4,equalizer=f=500:t=q:w=1:g=2,equalizer=f=3000:t=q:w=1.5:g=-8,lowpass=f=2800,lowpass=f=3500,acompressor=threshold=-22dB:ratio=3:attack=2:release=120:makeup=2'),          # Sam's pick (15 Dec): rhythm through the OD808 into the 6262 lead channel; leads sounded alike, Marshall kept
}
# tone after the drive amp, for rhythm and lead, by guitarAmp: fob is darker and thicker, the top rolled off, the low mids up
DRIVE_FX = {'fob': 'equalizer=f=250:t=q:w=1:g=3,equalizer=f=700:t=q:w=1:g=2,equalizer=f=3200:t=q:w=1:g=-4,lowpass=f=5200,lowpass=f=6500'}
DRIVE, CLEAN = ['D:', 'R:'], ['G:', 'g:', 'N:', 'C:']
# the orchestra (drums.js ORCH and its drums): rendered dry and put in a concert hall here, not the small plate
ORCH = ['A:', 'I:', 'L:', 'i:', 'H:', 'n:', 'U:', 'W:', 'Q:', 'Y:', 'J:', 'Z:', 'orch/']
HALL_TOO = ['T:', 't:']   # in a song with an orchestra, the brass sits in the hall with it (round 19)
SKIP = ['Neon Rain (80s synthwave)']   # the synth version has no studio MP3
DI_PEAK_DB = -8   # the direct signal's loudest moment, about where a guitar with humbuckers sits
SR = 48000
TMP = os.environ.get('RENDER_TMP', '/tmp/render_nam'); os.makedirs(TMP, exist_ok=True)

async def render_song(page, song):
    rig = await page.evaluate("(song) => { const { m } = window.__pad; m.loadSong(song); return { ...m.state.rig }; }", song)
    # leads split by side: a twin-lead song has a player on each side, and each goes through the amp on
    # its own (two notes into one high-gain amp would distort into each other)
    has_orch = await page.evaluate("(kinds) => window.__pad.m.state.slots.some((P) => P.tracks.some((t) => kinds.some((k) => t.id.startsWith(k))))", ORCH)
    jobs = [('rest', DRIVE + CLEAN + (ORCH + HALL_TOO if has_orch else []), True, True, 0)] + ([('orch', ORCH + HALL_TOO, False, {'dry': True}, 0)] if has_orch else []) + [ ('rhy', ['D:'], False, True, 0), ('clean', CLEAN, False, True, 0),
            ('leadL', ['R:'], False, True, -1), ('leadR', ['R:'], False, True, 1),
            ('rhyDI', ['D:'], False, {'guitarDI': True}, 0), ('cleanDI', CLEAN, False, {'guitarDI': True}, 0),
            ('leadLDI', ['R:'], False, {'guitarDI': True}, -1), ('leadRDI', ['R:'], False, {'guitarDI': True}, 1)]
    return rig, await render_jobs(page, song, jobs)

async def render_jobs(page, song, jobs, section=None):
    # each job: name, kinds, drop, studio options, side (0 any, -1 panned left or centre, 1 panned right);
    # section: a list of [section name, which time it comes (0 = first)]: play only those, once each
    out = {}
    for name, kinds, drop, opts, side in jobs:
        # drop: play everything except these kinds; otherwise play only these kinds
        r = await page.evaluate("""async ([song, kinds, drop, opts, side, sec]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
          m.loadSong(song);
          if (sec) m.state.song = sec.map(([nm, i]) => ({ ...m.state.song.filter((y) => y.name === nm)[i || 0], n: 1 }));
          let any = false;
          for (const P of m.state.slots) for (const t of P.tracks) { let hit = kinds.some((k) => t.id.startsWith(k)); if (hit && side) hit = side < 0 ? t.pan <= 0 : t.pan > 0; t.mute = drop ? hit : !hit; if (!t.mute) any = true;
            if (opts && opts.dry && !t.mute) { t.wet = t.verb; t.verb = 0; } }
          if (!any) return null;
          const buf = await m.render({ studio: opts });
          const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
          return btoa(s); }""", [song, kinds, drop, opts, side, section])
        if r is None: continue
        f = f'{TMP}/{name}.wav'; open(f, 'wb').write(base64.b64decode(r))
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f, '-af', f'aresample={SR}:resampler=soxr', '-c:a', 'pcm_f32le', f + '48.wav'], check=True)
        out[name] = sf.read(f + '48.wav', dtype='float32')[0]
    return out

def rms(x): return float(np.sqrt((x ** 2).mean()) + 1e-12)

def amp(cap, x):
    if cap is None: return x   # no amp: the direct signal
    # the first capture gets the direct signal at a guitar's level; a pedal's output goes into the next as it is
    gdb = DI_PEAK_DB - 20 * np.log10(np.abs(x).max() + 1e-12)
    for c in (cap if isinstance(cap, tuple) else (cap,)):
        if '@' in c: c, trim = c.split('@'); gdb += float(trim)   # 'name.nam@-6': the guitar 6 dB quieter into the amp, less drive
        sf.write(f'{TMP}/in.wav', x, SR)
        subprocess.run([sys.executable, os.path.join(HERE, 'namrun.py'), os.path.join(NAM, c), f'{TMP}/in.wav', f'{TMP}/out.wav', f'{gdb:.2f}'], check=True, capture_output=True)
        x = sf.read(f'{TMP}/out.wav', dtype='float32')[0]; gdb = 0
    return x

def fx(x, af):
    if not af: return x
    sf.write(f'{TMP}/fx.wav', x, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/fx.wav', '-af', af, '-c:a', 'pcm_f32le', f'{TMP}/fx2.wav'], check=True)
    y = sf.read(f'{TMP}/fx2.wav', dtype='float32')[0]
    return y[:len(x)] if len(y) >= len(x) else np.pad(y, [(0, len(x) - len(y))] + [(0, 0)] * (y.ndim - 1))

# a small room: two decaying noise tails, one per side, darker as they fade (seeded, so renders repeat)
_rng = np.random.default_rng(7); _t = np.arange(int(SR * 1.4)) / SR
ROOM = np.stack([_rng.standard_normal(len(_t)) * np.exp(-_t * 4.5) for _ in range(2)], 1).astype(np.float32)
ROOM = fx(ROOM, 'lowpass=f=5000,lowpass=f=5000'); ROOM /= np.sqrt((ROOM ** 2).sum(0)).mean()
HALL = None   # made on first use (fx_mono needs fx)
def room(x, wet):
    w = np.stack([fftconvolve(x[:, c], ROOM[:, c])[:len(x)] for c in range(2)], 1).astype(np.float32)
    return x + w * (wet * rms(x) / rms(w))

# a concert hall: early reflections from the walls, then a long tail (about 2.3 s) that darkens as it dies,
# a little different left and right; the wet level follows how much reverb each part asked for
def _hall():
    rng = np.random.default_rng(11); n = int(SR * 3.2); t = np.arange(n) / SR; ir = np.zeros((n, 2), np.float32)
    for c in range(2):
        for d, g in zip(rng.uniform(0.012, 0.09, 14), rng.uniform(0.25, 0.6, 14)): ir[int(d * SR), c] += g * rng.choice([-1, 1])
        lo, mid, hi = (rng.standard_normal(n) for _ in range(3))
        tail = np.exp(-t * 6.9 / 2.6) * lo + np.exp(-t * 6.9 / 2.1) * mid * 0.8 + np.exp(-t * 6.9 / 1.1) * hi * 0.5
        tail *= np.clip((t - 0.02) / 0.06, 0, 1)
        ir[:, c] += (tail * 0.08).astype(np.float32)
    ir[:, 0] = fx_mono(ir[:, 0], 'lowpass=f=6000,highpass=f=120'); ir[:, 1] = fx_mono(ir[:, 1], 'lowpass=f=6000,highpass=f=120')
    return ir / np.sqrt((ir ** 2).sum(0)).mean()
def fx_mono(x, af):
    return fx(np.stack([x, x], 1), af)[:, 0]
def hall(x, wet):
    w = np.stack([fftconvolve(x[:, c], HALL[:, c])[:len(x)] for c in range(2)], 1).astype(np.float32)
    return x + w * (wet * rms(x) / rms(w))

def placed(mono, like):
    # mono through stereo, with the left/right balance the WebAudio part has
    side = np.sqrt((like ** 2).mean(0)); side = side / (np.sqrt((side ** 2).sum()) + 1e-12)
    return np.stack([mono * side[0], mono * side[1]], 1)

def lead_through(cap, di, like, tone=None):
    # one player: the direct take summed to one channel, through the amp, an echo, placed and set to the
    # level the WebAudio lead has, then a little room
    m = di.sum(1); g = amp(cap, np.stack([m, m], 1))[:len(di), 0]
    g = fx(g, (tone + ',' if tone else '') + 'aecho=1:1:330|660:0.22|0.07'); g = placed(g, like); g *= rms(like) / rms(g); return room(g, 0.2)

def main():
    async def go():
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(800)
            names = sys.argv[1:] or [n for n in await pg.evaluate("import('./src/os/drums.js').then(m => m.SONG_LIST.map(s => s.name))") if n not in SKIP]
            for song in names:
                rig, R = await render_song(pg, song)
                if os.environ.get('RENDER_AMP'): rig['guitarAmp'] = os.environ['RENDER_AMP']   # try another amp for a listening test
                drive, clean, cfx, *ld = AMPS.get(rig.get('guitarAmp'), AMPS['british']); ldcap = ld[0] if ld else drive
                ldR, ldRfx = (ld[1], ld[2]) if len(ld) > 2 else (ldcap, None)   # the right-hand lead player, if different
                n = min(len(v) for v in R.values()); mix = R['rest'][:n].copy() if 'rest' in R else np.zeros_like(next(iter(R.values()))[:n]); used = []
                if 'orch' in R:
                    global HALL
                    if HALL is None: HALL = _hall()
                    mix += hall(R['orch'][:n], 0.55); used.append('orchestra in the hall')
                if 'rhy' in R and rms(R['rhy']) > 1e-4:
                    g = fx(amp(drive, R['rhyDI'][:n])[:n], DRIVE_FX.get(rig.get('guitarAmp'))); g *= rms(R['rhy'][:n]) / rms(g); mix += room(g, 0.12); used.append('rhythm: ' + str(drive))
                for side in ('leadL', 'leadR'):
                    if side in R and rms(R[side]) > 1e-4:
                        cap = ldR if side == 'leadR' else ldcap
                        mix += lead_through(cap, R[side + 'DI'][:n], R[side][:n], ldRfx if side == 'leadR' else DRIVE_FX.get(rig.get('guitarAmp'))); used.append(side + ': ' + str(cap))
                if 'clean' in R and rms(R['clean']) > 1e-4:
                    # clean amps barely distort, so the clean parts share one amp, each side on its own
                    g = fx(amp(clean, R['cleanDI'][:n])[:n], cfx); g *= rms(R['clean'][:n]) / rms(g); mix += room(g, 0.3); used.append('clean: ' + str(clean))
                sf.write(f'{TMP}/mix.wav', mix, SR)
                fn = song.lower().replace('(', '').replace(')', '').replace(',', '').strip().replace(' ', '-') + os.environ.get('RENDER_SUFFIX', '')
                # the loudness and ceiling of the earlier studio MP3s (about -11 LUFS, peaks near -1.3 dB)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/mix.wav', '-af', 'alimiter=limit=0.84:attack=3:release=60:level=false,loudnorm=I=-11:TP=-1.3:LRA=11', '-ar', '44100', '-b:a', '160k', f'share/songs/studio/{fn}.mp3'], check=True)
                print(f'{song} [{rig.get("guitarAmp")}] -> share/songs/studio/{fn}.mp3; ' + ('; '.join(u.replace('Phillipe P ', '').split('-NoDrive')[0].split('-Cab')[0] for u in used) or 'no guitar'), flush=True)
            await b.close()
            if errs: print('PAGE ERRORS', errs)
    asyncio.run(go())

if __name__ == '__main__': main()
