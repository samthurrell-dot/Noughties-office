# A song longer than the drum pad holds (16 patterns), rendered in parts and joined: the full-length
# "Harbour of Ashes" (harbourFull() in src/os/packs.js, 19 Dec 2026).
# Each part is a pad song cut between sections, so it starts on a bar line. Each is rendered as
# render_nam.py renders a song (guitars direct, through the amp models, levelled), then laid at its exact
# place in time: every render starts 0.05 s in and carries 3 s of tail, so a part's tail (reverb, ringing
# cymbals, echoes) plays on under the start of the next, as it would in one take. Then the whole is
# mastered as the other studio MP3s are. A song may fade out at the end (HARBOUR_FULL_FADE).
# Usage (repo root, with `python3 -m http.server 8765` running): render_long.py [out.mp3]
import asyncio, subprocess, sys, os
import numpy as np, soundfile as sf
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_nam import render_song, mix_of, TMP, SR

OUT = sys.argv[1] if len(sys.argv) > 1 else 'share/songs/studio/harbour-of-ashes-full.mp3'
NAME = 'Harbour of Ashes (full)'

def main():
    async def go():
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(800)
            # each part becomes a song the pad can load; its musical length (no lead-in, no tail) in seconds
            lens = await pg.evaluate("""async (name) => { const d = await import('./src/os/drums.js'), k = await import('./src/os/packs.js');
              const parts = k.harbourFull(); window.__fade = k.HARBOUR_FULL_FADE || 0;
              return parts.map((pt, i) => { d.SONGS[`${name} ${i + 1}`] = () => pt;
                const st = 15 / pt.tempo;   // a sixteenth (every pattern here counts in sixteenths)
                return pt.song.reduce((a, x) => a + x.n * x.p.reduce((b, j) => b + d.lenOf(pt.slots[j].sig) * st, 0), 0); }); }""", NAME)
            out, at = None, 0.0
            for i, L in enumerate(lens):
                rig, R = await render_song(pg, f'{NAME} {i + 1}')
                mix, used = mix_of(rig, R)
                o = int(round(at * SR)); need = o + len(mix)
                if out is None: out = np.zeros((need, 2), np.float32)
                if len(out) < need: out = np.concatenate([out, np.zeros((need - len(out), 2), np.float32)])
                out[o:o + len(mix)] += mix
                print(f'part {i + 1}: {L:.1f} s at {at:.1f} s; ' + '; '.join(u.replace('Phillipe P ', '').split('-NoDrive')[0] for u in used), flush=True)
                at += L
            fade = await pg.evaluate('window.__fade')
            await b.close()
            if errs: print('PAGE ERRORS', errs)
            if fade:
                # the song fades out over its last bars instead of ending on a hit; the tail after is cut
                e = int(round(at * SR)); f = int(fade * SR)
                out = out[:e]; out[e - f:] *= (np.cos(np.linspace(0, np.pi / 2, f)) ** 2)[:, None].astype(np.float32)
                print(f'faded over the last {fade} s')
            return out
    mix = asyncio.run(go())
    sf.write(f'{TMP}/long.wav', mix, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/long.wav', '-af', 'alimiter=limit=0.84:attack=3:release=60:level=false,loudnorm=I=-11:TP=-1.3:LRA=11', '-ar', '44100', '-b:a', '160k', OUT], check=True)
    print('->', OUT, f'{len(mix) / SR:.1f} s')

main()
