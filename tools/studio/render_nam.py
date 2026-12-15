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
# guitarAmp -> (drive capture for D:/R:, clean capture for G:/g:/N:/C:, ffmpeg filter after the clean amp)
COMP = 'acompressor=threshold=-24dB:ratio=4:attack=4:release=120:makeup=2'
AMPS = {
  'highgain': (JVM_OD2, JVM_CL, None),
  'british': (B6262, JVM_CL, None),
  'clean': (B6262, JVM_CL, COMP),                                   # a squashed clean, as math rock players use
  'funk': (B6262, B333_CL, 'highpass=f=150,' + COMP + ',equalizer=f=1400:t=q:w=1:g=3'),
  'jazz': (B6262, JVM_CL, 'lowshelf=f=140:g=2,lowpass=f=2600'),     # a dark, round jazz tone
}
DRIVE, CLEAN = ['D:', 'R:'], ['G:', 'g:', 'N:', 'C:']
SKIP = ['Neon Rain (80s synthwave)']   # the synth version has no studio MP3
DI_PEAK_DB = -8   # the direct signal's loudest moment, about where a guitar with humbuckers sits
SR = 48000
TMP = '/tmp/render_nam'; os.makedirs(TMP, exist_ok=True)

async def render_song(page, song):
    rig = await page.evaluate("(song) => { const { m } = window.__pad; m.loadSong(song); return { ...m.state.rig }; }", song)
    jobs = [('rest', DRIVE + CLEAN, True, True), ('rhy', ['D:'], False, True), ('lead', ['R:'], False, True), ('clean', CLEAN, False, True),
            ('rhyDI', ['D:'], False, {'guitarDI': True}), ('leadDI', ['R:'], False, {'guitarDI': True}), ('cleanDI', CLEAN, False, {'guitarDI': True})]
    out = {}
    for name, kinds, drop, opts in jobs:
        # drop: play everything except these kinds; otherwise play only these kinds
        r = await page.evaluate("""async ([song, kinds, drop, opts]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
          m.loadSong(song);
          let any = false;
          for (const P of m.state.slots) for (const t of P.tracks) { const hit = kinds.some((k) => t.id.startsWith(k)); t.mute = drop ? hit : !hit; if (!t.mute) any = true; }
          if (!any) return null;
          const buf = await m.render({ studio: opts });
          const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
          return btoa(s); }""", [song, kinds, drop, opts])
        if r is None: continue
        f = f'{TMP}/{name}.wav'; open(f, 'wb').write(base64.b64decode(r))
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f, '-af', f'aresample={SR}:resampler=soxr', '-c:a', 'pcm_f32le', f + '48.wav'], check=True)
        out[name] = sf.read(f + '48.wav', dtype='float32')[0]
    return rig, out

def rms(x): return float(np.sqrt((x ** 2).mean()) + 1e-12)

def amp(cap, x):
    gdb = DI_PEAK_DB - 20 * np.log10(np.abs(x).max() + 1e-12)
    sf.write(f'{TMP}/in.wav', x, SR)
    subprocess.run([sys.executable, os.path.join(HERE, 'namrun.py'), os.path.join(NAM, cap), f'{TMP}/in.wav', f'{TMP}/out.wav', f'{gdb:.2f}'], check=True, capture_output=True)
    return sf.read(f'{TMP}/out.wav', dtype='float32')[0]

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
def room(x, wet):
    w = np.stack([fftconvolve(x[:, c], ROOM[:, c])[:len(x)] for c in range(2)], 1).astype(np.float32)
    return x + w * (wet * rms(x) / rms(w))

def placed(mono, like):
    # mono through stereo, with the left/right balance the WebAudio part has
    side = np.sqrt((like ** 2).mean(0)); side = side / (np.sqrt((side ** 2).sum()) + 1e-12)
    return np.stack([mono * side[0], mono * side[1]], 1)

def main():
    async def go():
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(800)
            names = sys.argv[1:] or [n for n in await pg.evaluate("import('./src/os/drums.js').then(m => m.SONG_LIST.map(s => s.name))") if n not in SKIP]
            for song in names:
                rig, R = await render_song(pg, song)
                drive, clean, cfx = AMPS.get(rig.get('guitarAmp'), AMPS['british'])
                n = min(len(v) for v in R.values()); mix = R['rest'][:n].copy(); used = []
                if 'rhy' in R and rms(R['rhy']) > 1e-4:
                    g = amp(drive, R['rhyDI'][:n])[:n]; g *= rms(R['rhy'][:n]) / rms(g); mix += room(g, 0.12); used.append('rhythm: ' + drive)
                if 'lead' in R and rms(R['lead']) > 1e-4:
                    m = R['leadDI'][:n].sum(1); g = amp(drive, np.stack([m, m], 1))[:n, 0]
                    g = fx(g, 'aecho=1:1:330|660:0.22|0.07'); g = placed(g, R['lead'][:n]); g *= rms(R['lead'][:n]) / rms(g); mix += room(g, 0.2); used.append('lead: ' + drive)
                if 'clean' in R and rms(R['clean']) > 1e-4:
                    # clean amps barely distort, so the clean parts share one amp, each side on its own
                    g = fx(amp(clean, R['cleanDI'][:n])[:n], cfx); g *= rms(R['clean'][:n]) / rms(g); mix += room(g, 0.3); used.append('clean: ' + clean)
                sf.write(f'{TMP}/mix.wav', mix, SR)
                fn = song.lower().replace('(', '').replace(')', '').strip().replace(' ', '-')
                # the loudness and ceiling of the earlier studio MP3s (about -11 LUFS, peaks near -1.3 dB)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/mix.wav', '-af', 'alimiter=limit=0.84:attack=3:release=60:level=false,loudnorm=I=-11:TP=-1.3:LRA=11', '-ar', '44100', '-b:a', '160k', f'share/songs/studio/{fn}.mp3'], check=True)
                print(f'{song} [{rig.get("guitarAmp")}] -> share/songs/studio/{fn}.mp3; ' + ('; '.join(u.replace('Phillipe P ', '').split('-NoDrive')[0].split('-Cab')[0] for u in used) or 'no guitar'), flush=True)
            await b.close()
            if errs: print('PAGE ERRORS', errs)
    asyncio.run(go())

main()
