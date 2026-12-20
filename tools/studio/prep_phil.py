# Philharmonia Orchestra recordings (round 19, 20 Dec 2026) for PRIVATE renders only: their terms let anyone use
# them in music but not share them "as is", so they live in sounds/private/ (ignored by git) and never go in the
# public repo. The drum pad uses them when they are there and falls back to VSCO 2 CE when they are not.
# Source: https://github.com/skratchdot/philharmonia-samples (a mirror of philharmonia.co.uk's sound samples).
# Keeps the plain ("normal") notes: per note three strengths (p, m, f) and the lengths recorded
# (a 0.25 s, b 0.5 s, c 1 s, d 1.5 s, e long, f very long). Out: sounds/private/<inst>/<midi>-<strength>-<length>.mp3
# and sounds/private/index.json.  Usage: prep_phil.py <philharmonia-samples/audio> <repo>
import os, re, sys, json, subprocess, numpy as np, soundfile as sf
SRC, REPO = sys.argv[1], sys.argv[2]; OUT = f'{REPO}/sounds/private'
INST = {'horn': 'french horn', 'trombone': 'trombone', 'flute': 'flute', 'oboe': 'oboe', 'clarinet': 'clarinet', 'bassoon': 'bassoon', 'cello': 'cello', 'bass': 'double bass'}
N = {'C': 0, 'Cs': 1, 'D': 2, 'Ds': 3, 'E': 4, 'F': 5, 'Fs': 6, 'G': 7, 'Gs': 8, 'A': 9, 'As': 10, 'B': 11}
RANK = {'pianissimo': 0, 'piano': 1, 'mezzo-piano': 2, 'mezzo-forte': 3, 'forte': 4, 'fortissimo': 5}
LEN = {'025': 'a', '05': 'b', '1': 'c', '15': 'd', 'long': 'e', 'very-long': 'f'}
LEVEL = {'p': -13, 'm': -7, 'f': 0}   # loudness of each strength (dB), set here as the files' own levels vary
def dec(p):
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, np.float32).copy()
index = {}
for inst, folder in INST.items():
    got = {}   # (midi, length) -> {rank: path}
    for f in os.listdir(f'{SRC}/{folder}'):
        m = re.match(r'.+?_([A-G]s?)(\d)_([0-9a-z-]+)_([a-z-]+)_(normal|arco-normal)\.mp3$', f)
        if not m or m.group(3) not in LEN or m.group(4) not in RANK: continue
        midi = 12 * (int(m.group(2)) + 1) + N[m.group(1)]
        got.setdefault((midi, LEN[m.group(3)]), {})[RANK[m.group(4)]] = f'{SRC}/{folder}/{f}'
    keys = []
    for (midi, ln), by in got.items():
        rs = sorted(by)
        pick = {'p': rs[0] if rs[0] <= 2 else None, 'f': rs[-1] if rs[-1] >= 4 else None, 'm': min(rs, key=lambda r: abs(r - 3))}
        for tier, r in pick.items():
            if r is None: continue
            x = dec(by[r]); pk = np.abs(x).max()
            if pk < 1e-4: continue
            a = max(0, int(np.argmax(np.abs(x) > 0.03 * pk)) - 100); x = x[a:a + 6 * 44100]
            n = min(len(x) // 4, 4410); x[-n:] *= np.linspace(1, 0, n) ** 2
            body = x[:min(len(x), 44100)]; rms = np.sqrt((body ** 2).mean()) + 1e-9
            x = x / rms * 10 ** ((LEVEL[tier] - 18) / 20); x = np.clip(x, -0.99, 0.99)
            d = f'{OUT}/{inst}'; os.makedirs(d, exist_ok=True); k = f'{midi}-{tier}-{ln}'
            sf.write('/tmp/ph.wav', x.astype(np.float32), 44100, subtype='PCM_16')
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/ph.wav', '-codec:a', 'libmp3lame', '-b:a', '96k', f'{d}/{k}.mp3'], check=True)
            keys.append(k)
    index[inst] = sorted(keys, key=lambda s: (int(s.split('-')[0]), s))
    print(inst, len(keys), 'notes', min(int(k.split('-')[0]) for k in keys), '-', max(int(k.split('-')[0]) for k in keys), flush=True)
json.dump(index, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
