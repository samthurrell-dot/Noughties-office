# Listening test: the "Seven Wrong Doors" riff on its own, rhythm guitar only, through real amp models.
# 1. renders the riff twice in the browser: with today's WebAudio amp (for comparison) and "direct"
#    (studio option guitarDI: no amp, the two takes hard left and right)
# 2. runs the direct render through each Neural Amp Modeler capture (namrun.py), one take per channel
# 3. brings every clip to the same loudness and saves MP3s in share/audition/
# Usage (repo root, with `python3 -m http.server 8765` running):
#   nam_audition.py [folder with the .nam files, default tools/studio/nam]
import asyncio, base64, subprocess, sys, os
import numpy as np, soundfile as sf
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
SONG, SEC, REPEATS, KINDS = 'Seven Wrong Doors', 'Riff', 4, ['D:']
# clip name, capture file (None: today's WebAudio amp)
CLIPS = [
  ('solo-gtr-NAM0-webaudio', None),
  ('solo-gtr-NAM1-jvm-od2', 'Phillipe P JVM-OD2-RD-NoDrive-Cab-ESR0,006.nam'),
  ('solo-gtr-NAM2-bugera6262-crunch', 'Phillipe P Bug6262-Crunch-NoDrive-Cab-ESR0,004.nam'),
  ('solo-gtr-NAM3-bugera333-crunch-drive', 'Phillipe P Bug333-Crunch-DT-Cab-ESR0,014.nam'),
]
DI_PEAK_DB = -8   # the direct signal's loudest moment, about where a guitar with humbuckers sits

async def render(opts):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(500)
        r = await pg.evaluate("""async ([song, sec, n, kinds, opts]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
          m.loadSong(song); const x = m.state.song.find((y) => y.name === sec); m.state.song = [{ ...x, n }];
          for (const i of x.p) for (const t of m.state.slots[i].tracks) t.mute = !kinds.some((k) => t.id.startsWith(k));
          const buf = await m.render({ studio: opts });
          const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
          return [btoa(s), buf.duration - 3]; }""", [SONG, SEC, REPEATS, KINDS, opts])
        await b.close()
        if errs: print('PAGE ERRORS', errs)
        return base64.b64decode(r[0]), r[1]

def mp3(src, name, d):
    # each clip brought to the same loudness, so they can be compared fairly
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', src, '-af', f'loudnorm=I=-18:TP=-1.5:LRA=11,afade=t=out:st={d + 0.6:.2f}:d=0.8', '-ar', '44100', '-t', f'{d + 1.4:.2f}', '-b:a', '192k', f'share/audition/{name}.mp3'], check=True)
    print(name, flush=True)

def main():
    caps = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'nam')
    wav, d = asyncio.run(render(True)); open('/tmp/nam-amp.wav', 'wb').write(wav)
    wav, _ = asyncio.run(render({'guitarDI': True})); open('/tmp/nam-di.wav', 'wb').write(wav)
    # the captures run at 48 kHz; the pad renders at 44.1 kHz
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/nam-di.wav', '-af', 'aresample=48000:resampler=soxr', '-c:a', 'pcm_f32le', '/tmp/nam-di48.wav'], check=True)
    x, _ = sf.read('/tmp/nam-di48.wav', dtype='float32')
    gdb = DI_PEAK_DB - 20 * np.log10(np.abs(x).max())
    print(f'direct render: {d:.1f}s, gain into the amp {gdb:+.1f} dB')
    for name, cap in CLIPS:
        if cap is None: mp3('/tmp/nam-amp.wav', name, d); continue
        if not os.path.exists(os.path.join(caps, cap)): print('skipped, capture not here:', cap); continue
        out = f'/tmp/{name}.wav'
        subprocess.run([sys.executable, os.path.join(HERE, 'namrun.py'), os.path.join(caps, cap), '/tmp/nam-di48.wav', out, f'{gdb:.2f}'], check=True)
        mp3(out, name, d)
    mp3('/tmp/nam-di48.wav', 'solo-gtr-NAM-direct', d)

main()
