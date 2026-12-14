import asyncio, base64, subprocess
from playwright.async_api import async_playwright
CLIPS = [  # name, song, section, repeats, rig changes, extra studio options
  ('bass-B0', 'Summer Static', 'Verse', 2, {}, {'oldBass': True}),
  ('bass-B1', 'Summer Static', 'Verse', 2, {'bassStyle': 'finger'}, {}),
  ('bass-B2', 'Summer Static', 'Verse', 2, {'bassStyle': 'pick'}, {}),
  ('bass-B3', 'Summer Static', 'Verse', 2, {'bassStyle': 'muted'}, {}),
  ('bass-B4', 'Summer Static', 'Verse', 2, {'bassStyle': 'growl'}, {}),
  ('bass-U1', 'Seventeen Ways Home', 'Tune', 1, {'bassStyle': 'upright'}, {}),
  ('bass-U2', 'Seventeen Ways Home', 'Tune', 1, {'bassStyle': 'finger'}, {}),
  ('gtr-T1', 'Seven Wrong Doors', 'Riff', 4, {'guitarTuning': 'standard'}, {}),
  ('gtr-T2', 'Seven Wrong Doors', 'Riff', 4, {'guitarTuning': 'dropD'}, {}),
  ('gtr-T3', 'Seven Wrong Doors', 'Riff', 4, {'guitarTuning': 'dropC'}, {}),
  ('gtr-A1', 'Last Train Home', 'Chorus', 1, {'guitarAmp': 'highgain'}, {}),
  ('gtr-A2', 'Last Train Home', 'Chorus', 1, {'guitarAmp': 'british'}, {}),
  ('gtr-A3', 'Last Train Home', 'Chorus', 1, {'guitarAmp': 'clean'}, {}),
]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(500)
        for name, song, sec, n, rig, extra in CLIPS:
            r = await pg.evaluate("""async ([song, sec, n, rig, extra]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
              m.loadSong(song); const x = m.state.song.find((y) => y.name === sec); m.state.song = [{ ...x, p: x.p.slice(0, 4), n }];
              const buf = await m.render({ studio: { ...extra, rig: { ...m.state.rig, ...rig } } });
              const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
              return [btoa(s), buf.duration - 3]; }""", [song, sec, n, rig, extra])
            open('/tmp/a.wav', 'wb').write(base64.b64decode(r[0])); d = r[1]
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/a.wav', '-af', f'afade=t=out:st={d + 0.4:.2f}:d=0.8', '-t', f'{d + 1.2:.2f}', '-b:a', '160k', f'share/audition/{name}.mp3'], check=True)
            print(name, round(d, 1), 's', flush=True)
        print('ERRORS', errs); await b.close()
asyncio.run(main())
