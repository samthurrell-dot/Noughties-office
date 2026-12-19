# Listening test for the twin-lead metal package ("Harbour of Ashes"), 15 Dec 2026.
#   1. Amp test: the two lead guitars (solo and sweeps) and the rhythm guitar (verse gallop) on their own,
#      through each candidate amp model, every clip at the same loudness.
#   2. In the band, through the chosen amp: intro, solo and sweeps, the breakdown; and the bass on its
#      own in the breakdown.
# Each guitar part is rendered "direct" (studio option guitarDI), run through the capture, set to the level
# today's WebAudio amp gives that part, and mixed with the rest of the band, as render_nam.py does.
# Usage (repo root, with `python3 -m http.server 8765` running): pack_audition.py [out folder]
import asyncio, subprocess, sys, os
import numpy as np, soundfile as sf
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_nam import render_jobs, amp, room, rms, lead_through, TMP, SR, JVM_OD2, B6262_LD, B1990_LD, OD808, AMPS

SONG = 'Harbour of Ashes'
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'share/audition/twin-lead'
os.makedirs(OUT, exist_ok=True)
CANDIDATES = [('A-marshall-jvm', JVM_OD2), ('B-bugera6262-lead', B6262_LD), ('C-bugera1990-lead', B1990_LD), ('D-od808-into-6262-lead', (OD808, B6262_LD))]
RHY_AMP, LEAD_AMP = AMPS['twinlead'][0], AMPS['twinlead'][3]   # the package's amps, for the in-band clips
BAND_ONLY = '--band-only' in sys.argv   # skip the amp test
GROUPS = {
  'intro': [['Intro', 0], ['Build', 0], ['Verse', 0]],
  'chorus': [['Chorus', 0]],
  'verse': [['Verse', 0]],
  'solo-and-sweeps': [['Solo', 0], ['Sweeps', 0]],
  'breakdown-whole': [['Breakdown', 0], ['Breakdown 2', 0], ['Breakdown 3', 0], ['Breakdown', 1]],
  'breakdown': [['Breakdown', 0], ['Breakdown 2', 0]],
}
GTR = ['D:', 'R:']
JOBS = [('rest', GTR, True, True, 0), ('bass', ['B:'], False, True, 0), ('rhy', ['D:'], False, True, 0),
        ('leadL', ['R:'], False, True, -1), ('leadR', ['R:'], False, True, 1),
        ('rhyDI', ['D:'], False, {'guitarDI': True}, 0), ('leadLDI', ['R:'], False, {'guitarDI': True}, -1), ('leadRDI', ['R:'], False, {'guitarDI': True}, 1)]

def mp3(x, name):
    sf.write(f'{TMP}/clip.wav', x, SR)
    d = len(x) / SR - 2.2   # the render's tail is about 3 s: fade over its start
    # every clip at the same loudness, so they can be compared fairly
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/clip.wav', '-af', f'loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st={d:.2f}:d=1.2', '-ar', '44100', '-t', f'{d + 1.2:.2f}', '-b:a', '192k', f'{OUT}/{name}.mp3'], check=True)
    print(name, flush=True)

def rhythm(cap, R, n):
    g = amp(cap, R['rhyDI'][:n])[:n]; g *= rms(R['rhy'][:n]) / rms(g); return room(g, 0.12)

def leads(cap, R, n):
    return sum(lead_through(cap, R[s + 'DI'][:n], R[s][:n]) for s in ('leadL', 'leadR') if s in R and rms(R[s]) > 1e-4)

def main():
    async def go():
        out = {}
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8765/drumpad.html'); await pg.wait_for_timeout(800)
            for g, sec in GROUPS.items(): out[g] = await render_jobs(pg, SONG, JOBS, sec)
            await b.close()
            if errs: print('PAGE ERRORS', errs)
        return out
    S = asyncio.run(go())
    # 1. amp test
    for tag, cap in ([] if BAND_ONLY else CANDIDATES):
        R = S['solo-and-sweeps']; n = min(len(v) for v in R.values()); mp3(leads(cap, R, n), f'1-leads-alone-{tag}')
        R = S['verse']; n = min(len(v) for v in R.values()); mp3(rhythm(cap, R, n), f'1-rhythm-alone-{tag}')
    # 2. in the band
    for g in ('intro', 'chorus', 'solo-and-sweeps', 'breakdown-whole'):
        R = S[g]; n = min(len(v) for v in R.values())
        mp3(R['rest'][:n] + rhythm(RHY_AMP, R, n) + leads(LEAD_AMP, R, n), f'2-band-{g}')
    R = S['breakdown']; mp3(R['bass'], '2-bass-alone-breakdown')

main()
