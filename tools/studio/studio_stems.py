import asyncio, json, sys
from playwright.async_api import async_playwright
song = sys.argv[1]; sec = sys.argv[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None)
        await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(600)
        r = await pg.evaluate("""async ([song, sec]) => {
          const { m } = window.__pad; const out = [];
          const rms = (buf) => { const a = buf.getChannelData(0), c = buf.getChannelData(1); let e = 0, pk = 0; for (let i = 0; i < a.length; i++) { e += a[i]*a[i] + c[i]*c[i]; pk = Math.max(pk, Math.abs(a[i])); } return [+(10*Math.log10(e/(2*a.length)+1e-12)).toFixed(1), +pk.toFixed(2)]; };
          m.loadSong(song); const x = m.state.song.find((y) => y.name === sec);
          const kinds = new Set(); for (const i of x.p) for (const t of m.state.slots[i].tracks) kinds.add(t.id.includes('/') ? 'drums' : t.id.slice(0, 2));
          for (const k of ['all', ...kinds]) { const row = [k];
            for (const studio of [false, true]) {
              m.loadSong(song); m.state.song = [{ ...x, n: 1 }];
              // mute everything else (mute, not solo, so a pattern without this sound is silent)
              if (k !== 'all') for (const i of x.p) for (const t of m.state.slots[i].tracks) t.mute = !(k === 'drums' ? t.id.includes('/') : t.id.startsWith(k));
              row.push(rms(await m.render({ studio })));
            } out.push(row); }
          return out; }""", [song, sec])
        print(f'{song} / {sec}: sound  live(rms dB, peak)  studio(rms dB, peak)')
        for row in r: print('  ', row[0].ljust(6), row[1], row[2])
        print('ERRORS', [e for e in errs if 'google' not in e][:8]); await b.close()
asyncio.run(main())
