# Listening test: a section with its rhythm guitar (D:) and lead guitar (R:) through real amp models,
# on their own and in the band. Each guitar part is rendered "direct" on its own (studio option
# guitarDI), run through the capture, set to the level today's WebAudio amp gives that part, and mixed
# back with the rest of the band (rendered as usual).
# Usage (repo root, with `python3 -m http.server 8765` running):
#   nam_band.py [folder with the .nam files, default tools/studio/nam] [song] [section] [repeats]
import asyncio, base64, subprocess, sys, os
import numpy as np, soundfile as sf
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
CAPS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'nam')
SONG = sys.argv[2] if len(sys.argv) > 2 else 'Seven Wrong Doors'
SEC = sys.argv[3] if len(sys.argv) > 3 else 'Riff and lead'
REPEATS = int(sys.argv[4]) if len(sys.argv) > 4 else 1
AMPS = [('NAM1', 'Phillipe P JVM-OD2-RD-NoDrive-Cab-ESR0,006.nam'), ('NAM2', 'Phillipe P Bug6262-Crunch-NoDrive-Cab-ESR0,004.nam')]
BAND = ['avl/', 'B:']   # drums and bass: what plays with the guitars in this section
DI_PEAK_DB = -8
SR = 48000

async def render_all(jobs):
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(500)
        for name, kinds, opts in jobs:
            r = await pg.evaluate("""async ([song, sec, n, kinds, opts]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
              m.loadSong(song); const x = m.state.song.find((y) => y.name === sec); m.state.song = [{ ...x, n }];
              for (const i of x.p) for (const t of m.state.slots[i].tracks) t.mute = !kinds.some((k) => t.id.startsWith(k));
              const buf = await m.render({ studio: opts });
              const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
              return [btoa(s), buf.duration - 3]; }""", [SONG, SEC, REPEATS, kinds, opts])
            f = f'/tmp/nb-{name}.wav'; open(f, 'wb').write(base64.b64decode(r[0]))
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f, '-af', f'aresample={SR}:resampler=soxr', '-c:a', 'pcm_f32le', f + '48.wav'], check=True)
            out[name] = sf.read(f + '48.wav', dtype='float32')[0]; out['dur'] = r[1]
        await b.close()
        if errs: print('PAGE ERRORS', errs)
    return out

def rms(x): return float(np.sqrt((x ** 2).mean()) + 1e-12)

def nam(cap, x):
    gdb = DI_PEAK_DB - 20 * np.log10(np.abs(x).max() + 1e-12)
    sf.write('/tmp/nb-in.wav', x, SR)
    subprocess.run([sys.executable, os.path.join(HERE, 'namrun.py'), os.path.join(CAPS, cap), '/tmp/nb-in.wav', '/tmp/nb-out.wav', f'{gdb:.2f}'], check=True, capture_output=True)
    return sf.read('/tmp/nb-out.wav', dtype='float32')[0]

def mp3(x, name, d):
    sf.write('/tmp/nb-mix.wav', x, SR)
    # each clip brought to the same loudness, so they can be compared fairly
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/nb-mix.wav', '-af', f'loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st={d + 0.6:.2f}:d=0.8', '-ar', '44100', '-t', f'{d + 1.4:.2f}', '-b:a', '192k', f'share/audition/{name}.mp3'], check=True)
    print(name, flush=True)

def main():
    R = asyncio.run(render_all([
        ('band', BAND, True), ('rhy', ['D:'], True), ('lead', ['R:'], True),
        ('rhyDI', ['D:'], {'guitarDI': True}), ('leadDI', ['R:'], {'guitarDI': True})]))
    d = R['dur']; n = min(len(R[k]) for k in ('band', 'rhy', 'lead', 'rhyDI', 'leadDI'))
    band, rhy, lead = R['band'][:n], R['rhy'][:n], R['lead'][:n]
    tag = SEC.lower().replace(' ', '-')
    mp3(rhy + lead, f'solo-gtr-NAM0-{tag}', d); mp3(band + rhy + lead, f'band-NAM0-{tag}', d)
    # the lead: one player, so one channel through the amp, then placed as the song places it
    lead_mono = R['leadDI'][:n].sum(1)
    pan = -0.25; gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for tagA, cap in AMPS:
        r2 = nam(cap, R['rhyDI'][:n])[:n]; r2 *= rms(rhy) / rms(r2)
        l1 = nam(cap, np.stack([lead_mono, lead_mono], 1))[:n, 0]
        # a little echo and room on the lead, as the WebAudio lead has (delay 0.33 s, darker each time)
        sf.write('/tmp/nb-l.wav', l1, SR)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/nb-l.wav', '-af', 'aecho=1:1:330|660:0.22|0.07,aecho=1:1:23|37|53:0.15|0.12|0.1', '-c:a', 'pcm_f32le', '/tmp/nb-l2.wav'], check=True)
        l2 = sf.read('/tmp/nb-l2.wav', dtype='float32')[0][:n]
        l2 = np.stack([l2 * gl, l2 * gr], 1); l2 *= rms(lead) / rms(l2)
        mp3(r2 + l2, f'solo-gtr-{tagA}-{tag}', d); mp3(band + r2 + l2, f'band-{tagA}-{tag}', d)

main()
