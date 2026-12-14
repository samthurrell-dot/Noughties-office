# Listening test for palm mutes through a real amp model. Usage (repo root, server on 8765):
# nam_chugs.py repo out_dir capture name song section repeats palm [...]: rhythm guitar (D:) rendered direct, through a NAM capture
import asyncio, base64, subprocess, sys, os, numpy as np, soundfile as sf
from playwright.async_api import async_playwright
REPO, OUT, CAP = sys.argv[1:4]; a = sys.argv[4:]; CLIPS = [a[i:i+5] for i in range(0, len(a), 5)]; SR = 48000
async def render(jobs):
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(800)
        for key, song, sec, n, opts in jobs:
            r = await pg.evaluate("""async ([song, sec, n, opts]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
              m.loadSong(song); const x = m.state.song.find((y) => y.name === sec); m.state.song = [{ ...x, p: x.p.slice(0, 4), n }];
              for (const i of x.p) for (const t of m.state.slots[i].tracks) t.mute = !t.id.startsWith('D:');
              const buf = await m.render({ studio: opts });
              const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
              return [btoa(s), buf.duration - 3]; }""", [song, sec, int(n), opts])
            f = f'/tmp/nc-{key}.wav'; open(f, 'wb').write(base64.b64decode(r[0]))
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f, '-af', f'aresample={SR}:resampler=soxr', '-c:a', 'pcm_f32le', f + '48.wav'], check=True)
            res[key] = (sf.read(f + '48.wav', dtype='float32')[0], r[1]); print('rendered', key, flush=True)
        print('ERRORS', errs); await b.close()
    return res
jobs = []
for name, song, sec, n, palm in CLIPS:
    jobs += [(name + '-amp', song, sec, n, {'palm': palm}), (name + '-di', song, sec, n, {'palm': palm, 'guitarDI': True})]
R = asyncio.run(render(jobs))
rms = lambda x: float(np.sqrt((x ** 2).mean()) + 1e-12)
for name, *_ in CLIPS:
    ref, d = R[name + '-amp']; di = R[name + '-di'][0]; n = min(len(ref), len(di))
    gdb = -8 - 20 * np.log10(np.abs(di).max() + 1e-12)
    sf.write('/tmp/nc-in.wav', di[:n], SR)
    subprocess.run([sys.executable, os.path.join(REPO, 'tools/studio/namrun.py'), CAP, '/tmp/nc-in.wav', '/tmp/nc-out.wav', f'{gdb:.2f}'], check=True, capture_output=True)
    y = sf.read('/tmp/nc-out.wav', dtype='float32')[0][:n]; y *= rms(ref[:n]) / rms(y)
    sf.write(f'{OUT}/{name}.wav', y, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{OUT}/{name}.wav', '-af', f'loudnorm=I=-18:TP=-1.5:LRA=11,afade=t=out:st={d + 0.6:.2f}:d=0.8', '-ar', '44100', '-t', f'{d + 1.4:.2f}', '-b:a', '192k', f'{OUT}/{name}.mp3'], check=True)
    print('done', name, flush=True)
