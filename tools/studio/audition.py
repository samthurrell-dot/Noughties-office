import asyncio, base64, subprocess
from playwright.async_api import async_playwright
SECTION = [('A', {'kinds': ['S:']*4, 'drop2': False, 'shift': 0}, {'alto': 'sax', 'vib': 'all'}),
           ('B', {'kinds': ['S:']*4, 'drop2': False, 'shift': 0}, {'alto': 'saxc', 'vib': 'lead'}),
           ('C', {'kinds': ['S:', 'S:', 'X:', 'X:'], 'drop2': True, 'shift': 0}, {'alto': 'saxc', 'tenor': 'tenor', 'vib': 'lead'}),
           ('D', {'kinds': ['X:']*4, 'drop2': True, 'shift': -12}, {'tenor': 'tenor', 'vib': 'lead'})]
SOLO = [('1', 'S:', 0, {'alto': 'sax', 'vib': 'all'}), ('2', 'S:', 0, {'alto': 'saxc', 'vib': 'all'}),
        ('3', 'X:', -12, {'tenor': 'tenor', 'vib': 'all'}), ('4', 'X:', -12, {'tenor': 'tenorv', 'vib': 'all'})]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(500)
        async def clip(js, arg, name):
            b64 = await pg.evaluate(js, arg)
            open('/tmp/a.wav', 'wb').write(base64.b64decode(b64))
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/a.wav', '-af', 'afade=t=out:st=8.6:d=0.6', '-t', '9.2', '-b:a', '160k', f'share/audition/{name}.mp3'], check=True)
            print('made', name, flush=True)
        enc = "const bl = mod.toWav(buf); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);"
        for name, sec, opts in SECTION:
            await clip("""async ([sec, opts]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js'); const songs = await import('./src/os/songs.js');
              songs.setSection(sec); m.loadSong('Clocking In'); const x = m.state.song.find((y) => y.name === 'Tune');
              m.state.song = [{ ...x, p: x.p.slice(0, 4), n: 1 }]; const buf = await m.render({ studio: opts }); """ + enc + "}", [sec, opts], 'section-' + name)
        for name, kind, shift, opts in SOLO:
            await clip("""async ([kind, shift, opts]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
              m.loadSong('Seventeen Ways Home'); const x = m.state.song.find((y) => y.name === 'Tune');
              m.state.song = [{ ...x, p: x.p.slice(0, 4), n: 1 }];
              for (const P of m.state.slots) for (const t of P.tracks) if (t.id.startsWith('S:')) { t.id = kind + t.id.slice(2); t.pitch = shift; }
              const buf = await m.render({ studio: opts }); """ + enc + "}", [kind, shift, opts], 'solo-' + name)
        print('ERRORS', errs); await b.close()
asyncio.run(main())
