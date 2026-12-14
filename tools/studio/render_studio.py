import asyncio, json, sys, base64, os
from playwright.async_api import async_playwright
OUT = '/home/claude/renders/studio'; os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page()
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(800)
        names = await pg.evaluate("import('./src/os/drums.js').then(m => m.SONG_LIST.map(s => s.name))")
        names = [n for n in names if n != 'Neon Rain (80s synthwave)' and (len(sys.argv) < 2 or n in sys.argv[1:])]
        for n in names:
            r = await pg.evaluate("""async (name) => {
              const { m } = window.__pad; const mod = await import('./src/os/drums.js');
              const made = mod.SONGS[name](); m.loadSong(name);
              const lost = made.slots.map((p, i) => p.tracks.length - m.state.slots[i].tracks.length).reduce((a, b) => a + b, 0);
              const buf = await m.render({ studio: true }); const blob = mod.toWav(buf);
              const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
              const d0 = buf.getChannelData(0); let pk = 0; for (let i = 0; i < d0.length; i++) pk = Math.max(pk, Math.abs(d0[i]));
              return { lost, dur: buf.duration, peak: pk, b64: btoa(s) };
            }""", n)
            fn = OUT + '/' + n.lower().replace(' ', '-') + '.wav'
            open(fn, 'wb').write(base64.b64decode(r['b64']))
            print(n, 'lost', r['lost'], 'dur', round(r['dur'], 1), 'peak', round(r['peak'], 3), flush=True)
        print('ERRORS', errs[:10])
        await b.close()
asyncio.run(main())
