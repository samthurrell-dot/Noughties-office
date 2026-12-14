import asyncio, base64, sys
from playwright.async_api import async_playwright
# solo_wav.py "Song" "Section" "K1,K2" out.wav  (studio render, only these sounds)
song, sec, kinds, out = sys.argv[1], sys.argv[2], sys.argv[3].split(','), sys.argv[4]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page()
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(500)
        b64 = await pg.evaluate("""async ([song, sec, kinds]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js');
          m.loadSong(song); const x = m.state.song.find((y) => y.name === sec); m.state.song = [{ ...x, n: 1 }];
          for (const i of x.p) for (const t of m.state.slots[i].tracks) t.mute = !kinds.some((k) => t.id.startsWith(k));
          const bl = mod.toWav(await m.render({ studio: true })); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }""", [song, sec, kinds])
        open(out, 'wb').write(base64.b64decode(b64)); await b.close()
asyncio.run(main())
