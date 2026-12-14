import asyncio, base64, subprocess
from playwright.async_api import async_playwright
CLIPS = [  # file, song, section, repeats, kinds kept, rig changes (round 13: the Seven Wrong Doors riffs rewritten)
  ('solo-gtr-SW1', 'Seven Wrong Doors', 'Riff', 2, ['D:'], {}),
  ('solo-gtr-SW2', 'Seven Wrong Doors', 'Runs', 2, ['D:'], {}),
  ('solo-gtr-SW3', 'Seven Wrong Doors', 'Riff and lead', 1, ['D:', 'R:'], {}),
  ('solo-gtr-SW4', 'Seven Wrong Doors', 'Half-time', 2, ['D:', 'R:'], {}),
  ('band-SW5', 'Seven Wrong Doors', 'Riff and lead', 1, ['avl/', 'D:', 'R:', 'B:'], {}),
  # second try: lead an octave lower, runs as two-note fifths against the open E (Sam: single notes too high, synth-like)
  ('solo-gtr-SW6', 'Seven Wrong Doors', 'Runs', 2, ['D:'], {}),
  ('solo-gtr-SW7', 'Seven Wrong Doors', 'Riff and lead', 1, ['D:', 'R:'], {}),
  ('solo-gtr-SW8', 'Seven Wrong Doors', 'Half-time', 2, ['D:', 'R:'], {}),
  ('band-SW9', 'Seven Wrong Doors', 'Riff and lead', 1, ['avl/', 'D:', 'R:', 'B:'], {}),
]
import sys
ONLY = sys.argv[1:]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(500)
        for name, song, sec, n, kinds, rig in [c for c in CLIPS if not ONLY or c[0] in ONLY]:
            r = await pg.evaluate("""async ([song, sec, n, kinds, rig]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
              m.loadSong(song); const x = m.state.song.find((y) => y.name === sec); m.state.song = [{ ...x, p: x.p.slice(0, 4), n }];
              for (const i of x.p) for (const t of m.state.slots[i].tracks) t.mute = !kinds.some((k) => t.id.startsWith(k));
              const buf = await m.render({ studio: { rig: { ...m.state.rig, ...rig } } });
              const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
              return [btoa(s), buf.duration - 3]; }""", [song, sec, n, kinds, rig])
            open('/tmp/a.wav', 'wb').write(base64.b64decode(r[0])); d = r[1]
            # each clip brought to the same loudness, so they can be compared fairly
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/a.wav', '-af', f'loudnorm=I=-18:TP=-1.5:LRA=11,afade=t=out:st={d + 0.6:.2f}:d=0.8', '-ar', '44100', '-t', f'{d + 1.4:.2f}', '-b:a', '160k', f'share/audition/{name}.mp3'], check=True)
            print(name, round(d, 1), 's', flush=True)
        print('ERRORS', errs); await b.close()
asyncio.run(main())
