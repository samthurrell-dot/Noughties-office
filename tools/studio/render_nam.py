# Studio MP3s with the drive guitars through a real amp model (Neural Amp Modeler, the Marshall JVM
# that Sam picked). For the rock songs only; the pad's own Studio button keeps the WebAudio amp.
#   - the song without its rhythm (D:) and lead (R:) guitars, rendered as usual
#   - D: and R: rendered with today's amp, only to measure the level and place each part should have
#   - D: and R: rendered "direct" (studio option guitarDI): rhythm takes hard left and right
#   - each direct part through the capture (namrun.py), set to the measured level, the lead given its
#     echo and a little room, then all mixed and saved as share/songs/studio/<song>.mp3
# Usage (repo root, with `python3 -m http.server 8765` running): render_nam.py [song ...]
import asyncio, base64, subprocess, sys, os
import numpy as np, soundfile as sf
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
CAP = os.path.join(HERE, 'nam', 'Phillipe P JVM-OD2-RD-NoDrive-Cab-ESR0,006.nam')
SONGS = sys.argv[1:] or ['Seven Wrong Doors', 'Last Train Home']   # the songs with the high-gain rig
DRIVE = ['D:', 'R:']
DI_PEAK_DB = -8   # the direct signal's loudest moment, about where a guitar with humbuckers sits
SR = 48000
TMP = '/tmp/render_nam'; os.makedirs(TMP, exist_ok=True)

async def render_song(song):
    jobs = [('rest', DRIVE, True, True), ('rhy', ['D:'], False, True), ('lead', ['R:'], False, True),
            ('rhyDI', ['D:'], False, {'guitarDI': True}), ('leadDI', ['R:'], False, {'guitarDI': True})]
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(500)
        for name, kinds, drop, opts in jobs:
            # drop: play everything except these kinds; otherwise play only these kinds
            r = await pg.evaluate("""async ([song, kinds, drop, opts]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
              m.loadSong(song);
              for (const P of m.state.slots) for (const t of P.tracks) { const hit = kinds.some((k) => t.id.startsWith(k)); t.mute = drop ? hit : !hit; }
              const buf = await m.render({ studio: opts });
              const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
              return [btoa(s), buf.duration]; }""", [song, kinds, drop, opts])
            f = f'{TMP}/{name}.wav'; open(f, 'wb').write(base64.b64decode(r[0]))
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f, '-af', f'aresample={SR}:resampler=soxr', '-c:a', 'pcm_f32le', f + '48.wav'], check=True)
            out[name] = sf.read(f + '48.wav', dtype='float32')[0]
            print(f'  {name}: {r[1]:.1f}s', flush=True)
        await b.close()
    if errs: print('PAGE ERRORS', errs)
    return out

def rms(x): return float(np.sqrt((x ** 2).mean()) + 1e-12)

def amp(x):
    gdb = DI_PEAK_DB - 20 * np.log10(np.abs(x).max() + 1e-12)
    sf.write(f'{TMP}/in.wav', x, SR)
    subprocess.run([sys.executable, os.path.join(HERE, 'namrun.py'), CAP, f'{TMP}/in.wav', f'{TMP}/out.wav', f'{gdb:.2f}'], check=True, capture_output=True)
    return sf.read(f'{TMP}/out.wav', dtype='float32')[0]

def fx(x, af):
    sf.write(f'{TMP}/fx.wav', x, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/fx.wav', '-af', af, '-c:a', 'pcm_f32le', f'{TMP}/fx2.wav'], check=True)
    return sf.read(f'{TMP}/fx2.wav', dtype='float32')[0]

def main():
    for song in SONGS:
        print(song, flush=True)
        R = asyncio.run(render_song(song))
        n = min(len(v) for v in R.values())
        rest, rhy, lead = R['rest'][:n], R['rhy'][:n], R['lead'][:n]
        mix = rest.copy()
        if rms(rhy) > 1e-4:
            r2 = amp(R['rhyDI'][:n])[:n]; r2 *= rms(rhy) / rms(r2); mix += r2
        if rms(lead) > 1e-4:
            # one player: one channel through the amp, then placed left/right as today's lead is
            m = R['leadDI'][:n].sum(1); l1 = amp(np.stack([m, m], 1))[:n, 0]
            l1 = fx(l1, 'aecho=1:1:330|660:0.22|0.07,aecho=1:1:23|37|53:0.15|0.12|0.1')[:n]
            side = np.sqrt((lead ** 2).mean(0)); side = side / (np.sqrt((side ** 2).sum()) + 1e-12)
            l2 = np.stack([l1 * side[0], l1 * side[1]], 1); l2 *= rms(lead) / rms(l2); mix += l2
        sf.write(f'{TMP}/mix.wav', mix, SR)
        name = song.lower().replace(' ', '-')
        # the same loudness and ceiling as the other studio MP3s (about -11 LUFS, peaks at -1.3 dB)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/mix.wav', '-af', 'alimiter=limit=0.84:attack=3:release=60:level=false,loudnorm=I=-11:TP=-1.3:LRA=11', '-ar', '44100', '-b:a', '160k', f'share/songs/studio/{name}.mp3'], check=True)
        print('  saved', f'share/songs/studio/{name}.mp3', flush=True)

main()
