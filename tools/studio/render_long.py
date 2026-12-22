# A song longer than the drum pad holds (16 patterns), rendered in parts and joined: the full-length
# "Harbour of Ashes" (harbourFull() in src/os/packs.js, 19-22 Dec 2026).
# Each part is a pad song cut between sections, so it starts on a bar line. Each is rendered as stems
# (kick, snare, kit, bass, other, and each guitar part direct, then through its amp model as
# render_nam.py does), and each stem laid at its exact place in time: every render starts 0.05 s in and
# carries 3 s of tail, so a part's tail plays on under the start of the next, as in one take. The song
# may fade out at the end (HARBOUR_FULL_FADE). Then:
#   - the plain mix (the stems summed, mastered as the other studio MP3s): OUT
#   - one mix in the style of each main Avenged Sevenfold album (mix_styles.py) in OUT's folder/mixes/
# The stems are kept in /tmp/render_nam/stems (not in git: large) so mixes can be redone without rendering.
# Usage (repo root, with `python3 -m http.server 8765` running): render_long.py [out.mp3] [--no-styles]
import asyncio, subprocess, sys, os
import numpy as np, soundfile as sf
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_nam import render_jobs, stems_of, TMP, SR
import mix_styles

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
# --song=<slug>: one of the album-style songs (src/os/albumsongs.js), mixed only in its album's style
SONG = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--song=')), None)
OUT = ARGS[0] if ARGS else (f'share/songs/studio/album-songs/{SONG}.mp3' if SONG else 'share/songs/studio/harbour-of-ashes-full.mp3')
NAME = SONG or 'Harbour of Ashes (full)'
STEM_DIR = f'{TMP}/stems' + (f'-{SONG}' if SONG else '')
# the song's parts, its fade and the album mix it is made for (none: the plain mix and every album style)
GET = ("const k = await import('./src/os/albumsongs.js'), s = k.ALBUM_SONGS[name]; const parts = s.parts(), fade = s.fade, style = s.style;" if SONG else
       "const k = await import('./src/os/packs.js'); const parts = k.harbourFull(), fade = k.HARBOUR_FULL_FADE || 0, style = null;")
STYLE = [None]
GTR = ['D:', 'R:', 'G:', 'g:', 'N:', 'C:']
JOBS = [('kick', ['avl/kick'], False, True, 0), ('snare', ['avl/snare', 'avl/sidestick'], False, True, 0),
        ('kit', ['avl/kick', 'avl/snare', 'avl/sidestick', 'B:', 'V:'] + GTR, True, True, 0),   # cymbals, toms, hats
        ('bass', ['B:'], False, True, 0), ('other', ['avl/', 'B:'] + GTR, True, True, 0),        # strings and the rest
        ('rhy', ['D:'], False, True, 0), ('clean', ['G:', 'g:', 'N:', 'C:'], False, True, 0),
        ('leadL', ['R:'], False, True, -1), ('leadR', ['R:'], False, True, 1),
        ('rhyDI', ['D:'], False, {'guitarDI': True}, 0), ('cleanDI', ['G:', 'g:', 'N:', 'C:'], False, {'guitarDI': True}, 0),
        ('leadLDI', ['R:'], False, {'guitarDI': True}, -1), ('leadRDI', ['R:'], False, {'guitarDI': True}, 1)]

def main():
    async def go():
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(800)
            # each part becomes a song the pad can load; its musical length (no lead-in, no tail) in seconds
            lens, fade, STYLE[0] = await pg.evaluate("""async (name) => { const d = await import('./src/os/drums.js'); """ + GET + """
              return [parts.map((pt, i) => { d.SONGS[`${name} ${i + 1}`] = () => pt;
                const st = 15 / pt.tempo;   // a sixteenth (every pattern here counts in sixteenths)
                return pt.song.reduce((a, x) => a + x.n * x.p.reduce((b, j) => b + d.lenOf(pt.slots[j].sig) * st, 0), 0); }), fade, style]; }""", NAME)
            stems, at = {}, 0.0
            for i, L in enumerate(lens):
                song = f'{NAME} {i + 1}'
                rig = await pg.evaluate("(song) => { const { m } = window.__pad; m.loadSong(song); return { ...m.state.rig }; }", song)
                R = await render_jobs(pg, song, JOBS)
                amped, used, n = stems_of(rig, R)
                part = {k: R[k][:n] for k in ('kick', 'snare', 'kit', 'bass', 'other') if k in R}; part.update(amped)
                o = int(round(at * SR))
                for k, x in part.items():
                    y = stems.get(k, np.zeros((0, 2), np.float32)); need = o + len(x)
                    if len(y) < need: y = np.concatenate([y, np.zeros((need - len(y), 2), np.float32)])
                    y[o:o + len(x)] += x; stems[k] = y
                print(f'part {i + 1}: {L:.1f} s at {at:.1f} s; ' + '; '.join(u.replace('Phillipe P ', '').split('-NoDrive')[0] for u in used), flush=True)
                at += L
            await b.close()
            if errs: print('PAGE ERRORS', errs)
            e = int(round(at * SR)) if fade else max(len(v) for v in stems.values())
            for k in stems:
                y = np.pad(stems[k], [(0, max(0, e - len(stems[k]))), (0, 0)])[:e]
                # the song fades out over its last bars instead of ending on a hit; the tail after is cut
                if fade: f = int(fade * SR); y[e - f:] *= (np.cos(np.linspace(0, np.pi / 2, f)) ** 2)[:, None].astype(np.float32)
                stems[k] = y
            return stems
    stems = asyncio.run(go())
    os.makedirs(STEM_DIR, exist_ok=True)
    for k, y in stems.items(): sf.write(f'{STEM_DIR}/{k}.wav', y, SR)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    if STYLE[0]:   # an album-style song: its album's mix only
        mix_styles.mix_style(stems, STYLE[0], OUT); return
    mix = sum(stems.values())
    mix_styles.master(mix, [], -11, OUT)
    print('->', OUT, f'{len(mix) / SR:.1f} s', flush=True)
    if '--no-styles' not in sys.argv:
        d = os.path.join(os.path.dirname(OUT), 'mixes'); os.makedirs(d, exist_ok=True)
        base = os.path.splitext(os.path.basename(OUT))[0]
        for s in mix_styles.STYLES: mix_styles.mix_style(stems, s, f'{d}/{base}-{s}.mp3')

main()
