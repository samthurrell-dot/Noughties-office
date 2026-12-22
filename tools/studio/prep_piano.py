# The studio piano (20 Dec 2026, round 19): VCSL "Grand Piano, Steinway B" (CC0), sustain pedal down, close mics,
# three strengths (vl2 soft, vl3 medium, vl4 hard; the library levels them all the same, so studio.js sets their
# loudness), a recording every whole tone. Saved as stereo MP3s sounds/studio/piano/<midi>-<p|m|f>-1.mp3 and
# added to sounds/studio/index.json.
# Usage: prep_piano.py <VCSL folder> <repo>
import os, re, sys, json, subprocess, numpy as np, soundfile as sf
VC, REPO = sys.argv[1], sys.argv[2]
SRC = f'{VC}/Chordophones/Zithers/Grand Piano, Steinway B/Sus'
OUT = f'{REPO}/sounds/studio/piano'; os.makedirs(OUT, exist_ok=True)
N = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
LAY = {'vl2': 'p', 'vl3': 'm', 'vl4': 'f'}
keys = []
for f in sorted(os.listdir(SRC)):
    m = re.match(r'JHPiano_Sus_Close_([A-G]#?)(\d)_(vl\d)_rr1\.wav', f)
    if not m: continue
    midi = 12 * (int(m.group(2)) + 1) + N[m.group(1)]
    x, sr = sf.read(f'{SRC}/{f}', always_2d=True)
    pk = np.abs(x).max(); a = max(0, int(np.argmax(np.abs(x).max(1) > 0.02 * pk)) - int(0.002 * sr))
    keep = 7.0 if midi < 48 else 5.0 if midi < 72 else 3.5
    x = x[a:a + int(keep * sr)]; n = int(1.0 * sr)
    if len(x) > n: x[-n:] *= (np.linspace(1, 0, n) ** 2)[:, None]
    sf.write('/tmp/pn.wav', (x / pk * 0.89).astype(np.float32), sr, subtype='PCM_16')
    k = f'{midi}-{LAY[m.group(3)]}-1'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/pn.wav', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '112k', f'{OUT}/{k}.mp3'], check=True)
    keys.append(k)
ip = f'{REPO}/sounds/studio/index.json'; idx = json.load(open(ip))
idx['piano'] = sorted(keys, key=lambda s: (int(s.split('-')[0]), s))
json.dump(idx, open(ip, 'w'), separators=(',', ':'))
print(len(keys), 'piano recordings')
